import {parse} from 'parse5';
import {z} from 'zod';
import {analyzeArchiveHistory} from './history-cdx.mjs';
import {normalizeAuditDomain,runInfraAudit} from './infra-intel.mjs';
import {assertSafePublicUrl,readStreamWithLimit} from './network-guard.mjs';
import {fetchOpenPageRankBatch} from './open-intel.mjs';
import {runSiteExplorer} from './site-explorer.mjs';
import {getCachedDomainIntel,resolveManagedCredentials,setCachedDomainIntel} from './workspace-store.mjs';

const MAX_DONOR_BODY_BYTES=1048576;

const LINK_FARM_PATTERNS=[
 'write for us',
 'guest post',
 'submit guest post',
 'sponsored post',
 'advertise with us',
 'buy backlinks',
 'paid post',
 'link insertion',
 'guest blogging'
];

const TOXIC_PATTERNS=[
 'casino',
 'gambling',
 'betting',
 'slots',
 'poker',
 'cbd',
 'vape',
 'payday loan',
 'essay writing',
 'crypto casino',
 'escort',
 'porn',
 'adult'
];

const TRUST_PATH_RE=/^\/(?:about|about-us|contact|contact-us|privacy|privacy-policy|terms|editorial|team)\b/i;

export const donorVetSchema=z.object({
 url:z.string().trim().min(3).max(2048),
 targetNiche:z.string().trim().max(120).optional().default(''),
 includeWayback:z.boolean().default(true),
 includeInfra:z.boolean().default(true),
 includeOpenIntel:z.boolean().default(true),
 timeoutMs:z.number().int().min(1000).max(20000).default(10000),
 htmlOverride:z.string().max(1048576).optional(),
 cdxRowsOverride:z.array(z.array(z.string())).optional()
}).strict();

export const bulkDonorVetSchema=z.object({
 urls:z.array(z.string().trim().min(3).max(2048)).min(1).max(15),
 targetNiche:z.string().trim().max(120).optional().default(''),
 includeWayback:z.boolean().default(true),
 includeInfra:z.boolean().default(false),
 timeoutMs:z.number().int().min(1000).max(20000).default(10000)
}).strict();

export function normalizeDonorUrl(rawUrl){
 let text=String(rawUrl||'').trim();
 if(!/^https?:\/\//i.test(text))text=`https://${text}`;
 let parsed;
 try{
  parsed=new URL(text);
 }catch{
  throw Error(`Invalid URL "${String(rawUrl||'').slice(0,80)}".`);
 }
 if((parsed.protocol!=='http:'&&parsed.protocol!=='https:')||parsed.username||parsed.password){
  throw Error(`Unsafe URL protocol or credentials in "${String(rawUrl||'').slice(0,80)}".`);
 }
 const domain=normalizeAuditDomain(parsed.hostname);
 return {url:parsed.href,origin:parsed.origin,domain};
}

function getAttr(node,name){
 const attrs=Array.isArray(node?.attrs)?node.attrs:[];
 const found=attrs.find(a=>a.name===name);
 return found?String(found.value||''):'';
}

function collectTextIterative(rootNode){
 if(!rootNode)return '';
 const stack=[rootNode];
 const parts=[];
 while(stack.length>0){
  const node=stack.pop();
  if(!node)continue;
  const tag=String(node.tagName||'').toLowerCase();
  if(tag==='script'||tag==='style'||tag==='noscript')continue;
  if(node.nodeName==='#text'){
   const val=String(node.value||'');
   if(val)parts.push(val);
   continue;
  }
  const kids=Array.isArray(node.childNodes)?node.childNodes:null;
  if(kids){
   for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);
  }
 }
 return parts.join(' ').replace(/\s+/g,' ').trim();
}

function collectJsonLdTypes(rawJson,outSet){
 try{
  const parsed=JSON.parse(rawJson);
  const stack=[parsed];
  while(stack.length>0){
   const item=stack.pop();
   if(!item||typeof item!=='object')continue;
   if(Array.isArray(item)){
    for(const el of item)stack.push(el);
    continue;
   }
   const t=item['@type'];
   if(typeof t==='string')outSet.add(t);
   else if(Array.isArray(t))for(const x of t)if(typeof x==='string')outSet.add(x);
   if(Array.isArray(item['@graph']))stack.push(item['@graph']);
  }
 }catch{}
}

function findPatternMatches(text,patterns){
 const lower=String(text||'').toLowerCase();
 const hits=[];
 for(const p of patterns){
  const escaped=p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const re=new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`,'i');
  if(re.test(lower))hits.push(p);
 }
 return hits;
}

export function analyzeDonorHtml(html,baseUrl,domain,targetNiche=''){
 const doc=parse(String(html||''));
 let title='';
 let h1='';
 let canonical='';
 let metaRobots='';
 let hasAuthorSignal=false;
 const jsonLdTypes=new Set();
 let internalLinks=0;
 let externalLinks=0;
 const externalDomains=new Set();
 const externalDofollowDomains=new Set();
 const externalNofollowDomains=new Set();
 const trustPages=new Set();
 const outboundSignals=[];
 const headingAndNavText=[];

 const stack=[doc];
 while(stack.length>0){
  const node=stack.pop();
  if(!node||typeof node!=='object')continue;
  const tag=String(node.tagName||'').toLowerCase();
  if(tag==='title'&&!title){
   title=collectTextIterative(node).slice(0,220);
  }else if(tag==='h1'&&!h1){
   h1=collectTextIterative(node).slice(0,220);
  }else if(tag==='h2'||tag==='h3'||tag==='nav'||tag==='footer'){
   headingAndNavText.push(collectTextIterative(node).slice(0,300));
  }else if(tag==='link'){
   const rel=getAttr(node,'rel').toLowerCase().split(/\s+/);
   if(rel.includes('canonical')&&!canonical)canonical=getAttr(node,'href').trim();
  }else if(tag==='meta'){
   const name=getAttr(node,'name').toLowerCase().trim();
   if((name==='robots'||name==='googlebot')&&!metaRobots)metaRobots=getAttr(node,'content').toLowerCase().trim();
   if(name==='author'&&getAttr(node,'content').trim())hasAuthorSignal=true;
  }else if(tag==='script'&&getAttr(node,'type').toLowerCase().includes('ld+json')){
   const rawScript=(node.childNodes||[]).map(c=>c.nodeName==='#text'?String(c.value||''):'').join('');
   collectJsonLdTypes(rawScript,jsonLdTypes);
  }else if(tag==='a'){
   const href=getAttr(node,'href').trim();
   const rel=getAttr(node,'rel').toLowerCase();
   const anchorText=collectTextIterative(node).slice(0,160);
   if(rel.includes('author'))hasAuthorSignal=true;
   if(href&&!/^(?:#|mailto:|tel:|javascript:)/i.test(href)){
    try{
     const u=new URL(href,baseUrl);
     const linkHost=u.hostname.replace(/^www\./i,'').toLowerCase();
     if(linkHost===domain||linkHost.endsWith('.'+domain)){
      internalLinks+=1;
      if(TRUST_PATH_RE.test(u.pathname))trustPages.add(u.pathname.split('/')[1].toLowerCase());
      if(anchorText)headingAndNavText.push(anchorText);
     }else if(u.protocol==='http:'||u.protocol==='https:'){
      externalLinks+=1;
      externalDomains.add(linkHost);
      const isNofollow=/\b(?:nofollow|sponsored|ugc)\b/.test(rel);
      if(isNofollow)externalNofollowDomains.add(linkHost);
      else externalDofollowDomains.add(linkHost);
      outboundSignals.push(`${linkHost} ${u.pathname} ${anchorText}`);
     }
    }catch{}
   }
  }
  const kids=Array.isArray(node.childNodes)?node.childNodes:null;
  if(kids){
   for(let i=kids.length-1;i>=0;i--)stack.push(kids[i]);
  }
 }

 const visibleText=collectTextIterative(doc);
 const wordCount=visibleText?visibleText.split(/\s+/).filter(Boolean).length:0;
 const totalLinks=internalLinks+externalLinks;
 const externalRatio=totalLinks>0?Number((externalLinks/totalLinks).toFixed(2)):0;

 const linkFarmCorpus=`${title} ${h1} ${headingAndNavText.join(' ')}`;
 const linkFarmHits=findPatternMatches(linkFarmCorpus,LINK_FARM_PATTERNS);
 const toxicCorpus=`${outboundSignals.join(' ')} ${headingAndNavText.join(' ')}`;
 const toxicHits=findPatternMatches(toxicCorpus,TOXIC_PATTERNS);

 let canonicalDomainMismatch=false;
 if(canonical){
  try{
   const canHost=new URL(canonical,baseUrl).hostname.replace(/^www\./i,'').toLowerCase();
   if(canHost&&canHost!==domain)canonicalDomainMismatch=true;
  }catch{}
 }

 const nicheTokens=String(targetNiche||'').toLowerCase().split(/[^a-z0-9а-яё-]+/i).filter(t=>t.length>=3);
 let nicheMatchRatio=null;
 if(nicheTokens.length>0){
  const hay=`${title} ${h1} ${visibleText.slice(0,8000)}`.toLowerCase();
  const matched=nicheTokens.filter(t=>hay.includes(t)).length;
  nicheMatchRatio=Number((matched/nicheTokens.length).toFixed(2));
 }

 const schemaList=[...jsonLdTypes];
 const hasEntitySchema=schemaList.some(t=>/^(Organization|NewsMediaOrganization|Person|Article|BlogPosting|TechArticle)$/i.test(t));

 return {
  title,
  h1,
  canonical,
  canonicalDomainMismatch,
  metaRobots,
  wordCount,
  internalLinks,
  externalLinks,
  uniqueExternalDomains:externalDomains.size,
  externalDofollowDomains:externalDofollowDomains.size,
  externalNofollowDomains:externalNofollowDomains.size,
  externalRatio,
  linkFarmHits,
  toxicHits,
  trustPages:[...trustPages],
  hasAuthorSignal:hasAuthorSignal||schemaList.includes('Person'),
  hasEntitySchema,
  schemaTypes:schemaList,
  nicheMatchRatio
 };
}

async function fetchDonorPageSafe(startUrl,timeoutMs,{fetchImpl=fetch,lookupAll}={}){
 let currUrl=startUrl;
 const t0=Date.now();
 for(let hop=0;hop<=3;hop++){
  await assertSafePublicUrl(currUrl,{lookupAll});
  const res=await fetchImpl(currUrl,{
   method:'GET',
   headers:{
    'User-Agent':'Mozilla/5.0 (compatible; ReproleafDonorAudit/3.0)',
    Accept:'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
   },
   redirect:'manual',
   signal:AbortSignal.timeout(timeoutMs)
  });
  const status=Number(res.status||0);
  const loc=res.headers?.get?.('location')||'';
  if(status>=300&&status<400&&loc){
   await res.body?.cancel();
   if(hop===3)throw Error('Too many redirects (>3).');
   const resolved=new URL(loc,currUrl);
   if(resolved.protocol!=='http:'&&resolved.protocol!=='https:'){
    throw Error(`Unsafe redirect protocol: ${resolved.protocol}`);
   }
   currUrl=resolved.toString();
   continue;
  }
  const contentLength=Number(res.headers?.get?.('content-length'));
  if(Number.isFinite(contentLength)&&contentLength>MAX_DONOR_BODY_BYTES){
   await res.body?.cancel();
   throw Error(`Response exceeded ${MAX_DONOR_BODY_BYTES} bytes limit.`);
  }
  const buf=await readStreamWithLimit(res,MAX_DONOR_BODY_BYTES);
  return {
   finalUrl:currUrl,
   redirectHops:hop,
   status,
   ttfbMs:Math.max(1,Date.now()-t0),
   xRobotsTag:String(res.headers?.get?.('x-robots-tag')||'').toLowerCase().trim(),
   html:buf.toString('utf8')
  };
 }
 throw Error('Redirect resolution failed.');
}

function calcWaybackMaxGapYears(yearsObserved){
 const nums=(Array.isArray(yearsObserved)?yearsObserved:[])
  .map(y=>Number(y))
  .filter(n=>Number.isInteger(n)&&n>=1995&&n<=2100)
  .sort((a,b)=>a-b);
 let maxGap=0;
 for(let i=1;i<nums.length;i++){
  maxGap=Math.max(maxGap,nums[i]-nums[i-1]);
 }
 return maxGap;
}

export async function vetLinkDonor(rawInput,{db=null,fetchImpl=fetch,lookupAll,dnsImpl,credentials={},env=process.env,allowLivePaidIntel=true}={}){
 const input=donorVetSchema.parse(rawInput);
 const norm=normalizeDonorUrl(input.url);
 const resolvedCreds=resolveManagedCredentials(db,credentials,env);

 let page={
  finalUrl:norm.url,
  redirectHops:0,
  status:200,
  ttfbMs:0,
  xRobotsTag:'',
  html:input.htmlOverride||'',
  fetchError:null
 };
 if(!input.htmlOverride){
  try{
   page=await fetchDonorPageSafe(norm.url,input.timeoutMs,{fetchImpl,lookupAll});
  }catch(err){
   page.status=0;
   page.fetchError=String(err?.message||'Failed to fetch donor page.');
  }
 }

 const pageSignals=page.html?analyzeDonorHtml(page.html,page.finalUrl,norm.domain,input.targetNiche):null;

 let wayback=null;
 if(input.cdxRowsOverride||input.includeWayback){
  try{
   const hist=await analyzeArchiveHistory({
    domain:norm.domain,
    limit:250,
    timeoutMs:input.timeoutMs,
    ...(input.cdxRowsOverride?{cdxRows:input.cdxRowsOverride}:{allowNetwork:true})
   },{fetchImpl,lookupAll});
   const maxGapYears=calcWaybackMaxGapYears(hist.summary.yearsObserved);
   wayback={
    yearsCount:hist.summary.yearsObserved.length,
    firstYear:hist.summary.firstYear,
    latestYear:hist.summary.latestYear,
    continuityRatio:hist.summary.sectionContinuityRatio,
    maxGapYears,
    vanishedSections:hist.vanishedSections.slice(0,8)
   };
  }catch(err){
   wayback={error:String(err?.message||'Wayback archive check unavailable.')};
  }
 }

 let infra=null;
 if(input.includeInfra&&!input.htmlOverride){
  try{
   const inf=await runInfraAudit({
    domain:norm.domain,
    includeSubdomains:false,
    includeRdap:true
   },{fetchImpl,lookupAll,dnsImpl});
   const createdMs=inf.rdap?.createdAt?Date.parse(inf.rdap.createdAt):NaN;
   const domainAgeDays=Number.isFinite(createdMs)?Math.max(0,Math.floor((Date.now()-createdMs)/86400000)):null;
   infra={
    domainAgeDays,
    registrar:inf.rdap?.registrar||'',
    hasSpf:inf.dns.hasSpf,
    hasDmarc:inf.dns.hasDmarc,
    dmarcPolicy:inf.dns.dmarcPolicy,
    mxCount:inf.dns.mxCount,
    hsts:inf.headers.hsts,
    http3Supported:inf.headers.http3Supported
   };
  }catch(err){
   infra={error:String(err?.message||'Infra check unavailable.')};
  }
 }

 let openIntel=null;
 const hasOpr=Boolean(resolvedCreds?.openpagerank?.apiKey);
 const hasDfs=Boolean(resolvedCreds?.dataforseo?.login&&resolvedCreds?.dataforseo?.password);
 const hasCachedSiteIntel=db?Boolean(getCachedDomainIntel(db,`site_explorer_index:${norm.domain}`)):false;
 if(input.includeOpenIntel&&!input.htmlOverride&&(hasOpr||hasDfs||hasCachedSiteIntel)){
  try{
   const se=await runSiteExplorer({
    domain:norm.domain,
    includeBacklinks:true,
    includeReferringDomains:false,
    includeAnchors:true,
    includeTraffic:true,
    includeKeywords:false,
    includeCompetitors:false,
    includeOpenSources:false,
    limit:10
   },{
    db,
    credentials:resolvedCreds,
    allowNetwork:Boolean(allowLivePaidIntel),
    fetchImpl,
    lookupAll,
    env
   });
   openIntel={
    openPageRankDecimal:se.headline.openPageRankDecimal,
    globalRank:se.headline.openPageRankGlobalRank,
    domainRank:se.headline.dataforseoRank,
    authorityScore:se.headline.authorityScore,
    backlinks:se.headline.backlinks,
    referringDomains:se.backlinksSummary?.referringDomains??null,
    referringMainDomains:se.backlinksSummary?.referringMainDomains??se.headline.referringDomains??null,
    referringIps:se.headline.referringIps,
    referringSubnets:se.headline.referringSubnets,
    backlinkSpamScore:se.headline.spamScore,
    organicTrafficEtv:se.headline.organicTrafficEtv,
    organicKeywords:se.headline.organicKeywords,
    organicTrafficValueUsd:se.headline.organicTrafficValueUsd,
    topAnchors:Array.isArray(se.anchors?.items)?se.anchors.items.slice(0,5):[],
    cacheHits:se.cache?.hits??0,
    costUsd:se.cost?.requestCostUsd??0
   };
  }catch{}
 }

 const redFlags=[];
 const greenFlags=[];
 let score=78;

 const addRed=(code,severity,penalty,message)=>{
  score-=penalty;
  redFlags.push({code,severity,penalty,message});
 };
 const addGreen=(code,bonus,message)=>{
  score+=bonus;
  greenFlags.push({code,bonus,message});
 };

 const hasNoindex=page.xRobotsTag.includes('noindex')||Boolean(pageSignals?.metaRobots?.includes('noindex'));
 if(page.fetchError||page.status===0||page.status>=400){
  addRed('DONOR_HTTP_ERROR','error',45,`Target donor returned ${page.fetchError||`HTTP ${page.status}`}; links on dead/blocked URLs pass zero equity.`);
 }
 if(hasNoindex){
  addRed('DONOR_NOINDEX_TRAP','error',45,'Page sets noindex via meta robots or X-Robots-Tag — purchased links on non-indexed URLs will not count.');
 }
 if(pageSignals?.canonicalDomainMismatch){
  addRed('DONOR_CANONICAL_TRAP','error',30,`Canonical tag points to another domain (${pageSignals.canonical}) instead of ${norm.domain}.`);
 }
 if(pageSignals?.toxicHits?.length){
  addRed('DONOR_TOXIC_OUTBOUND','error',35,`Detected high-risk grey-hat/toxic anchor or nav footprints: ${pageSignals.toxicHits.slice(0,5).join(', ')}.`);
 }
 if(pageSignals?.linkFarmHits?.length){
  addRed('DONOR_LINK_FARM_FOOTPRINT','warning',22,`Detected overt paid-link / guest-post selling footprints (${pageSignals.linkFarmHits.slice(0,4).join(', ')}).`);
 }
 if(pageSignals&&pageSignals.externalDofollowDomains>=15){
  addRed('DONOR_EXCESSIVE_OUTBOUND_DOMAINS','warning',20,`Page links dofollow to ${pageSignals.externalDofollowDomains} external domains — diluted link equity typical of link farms.`);
 }
 if(pageSignals&&pageSignals.wordCount>0&&pageSignals.wordCount<150){
  addRed('DONOR_THIN_CONTENT','warning',10,`Thin editorial copy (${pageSignals.wordCount} words) provides weak contextual relevance.`);
 }
 if(pageSignals?.nicheMatchRatio===0){
  addRed('DONOR_OFF_TOPIC_NICHE','warning',14,`Target niche "${input.targetNiche}" keywords did not appear in donor title, H1, or body.`);
 }
 if(wayback&&!wayback.error){
  if(wayback.maxGapYears>=3){
   addRed('DONOR_EXPIRED_DROP_GAP','warning',22,`Wayback Machine shows a ${wayback.maxGapYears}-year archive gap (likely expired/dropped domain rebuild).`);
  }
  if(wayback.yearsCount>=2&&wayback.continuityRatio<0.35){
   addRed('DONOR_WAYBACK_TOPIC_PIVOT','warning',25,`Low Wayback section continuity (${Math.round(wayback.continuityRatio*100)}%) across ${wayback.firstYear}-${wayback.latestYear} indicates PBN topic repurposing.`);
  }
 }
 if(infra&&!infra.error){
  if(infra.domainAgeDays!==null&&infra.domainAgeDays<180){
   addRed('DONOR_FRESH_DOMAIN_AGE','warning',15,`Domain is only ${infra.domainAgeDays} days old according to RDAP.`);
  }
  if(infra.mxCount===0&&!infra.hasDmarc&&!infra.hasSpf){
   addRed('DONOR_NO_BUSINESS_EMAIL_DNS','warning',12,'Zero MX, SPF, and DMARC records — common fingerprint of throwaway PBN hosting.');
  }
 }
 if(openIntel&&typeof openIntel.backlinks==='number'&&openIntel.backlinks>=500){
  const refDomCount=Number(openIntel.referringMainDomains||openIntel.referringDomains||1);
  const ratio=openIntel.backlinks/Math.max(1,refDomCount);
  if(ratio>100){
   addRed('DONOR_SITEWIDE_BACKLINK_SPAM','warning',20,`Extreme backlinks-per-referring-domain ratio (${Math.round(ratio)}:1) indicates sitewide/footer spam links.`);
  }
 }
 if(openIntel){
  const hasTrafficNum=typeof openIntel.organicTrafficEtv==='number';
  const hasKwNum=typeof openIntel.organicKeywords==='number';
  const hasRefAuthority=(typeof openIntel.referringMainDomains==='number'&&openIntel.referringMainDomains>=15)
   ||(typeof openIntel.authorityScore==='number'&&openIntel.authorityScore>=20)
   ||(typeof openIntel.openPageRankDecimal==='number'&&openIntel.openPageRankDecimal>=3);
  if(hasTrafficNum&&openIntel.organicTrafficEtv<10&&(!hasKwNum||openIntel.organicKeywords<5)&&hasRefAuthority){
   addRed('DONOR_ZERO_ORGANIC_TRAFFIC','warning',18,'Domain has links/authority signals but near-zero organic Google traffic (<10/mo) — classic dead or penalized PBN profile.');
  }
  if(typeof openIntel.backlinkSpamScore==='number'){
   if(openIntel.backlinkSpamScore>=60){
    addRed('DONOR_HIGH_BACKLINK_SPAM_SCORE','error',28,`High backlink spam score (${Math.round(openIntel.backlinkSpamScore)}/100) indicates manipulative link neighborhood.`);
   }else if(openIntel.backlinkSpamScore>=35){
    addRed('DONOR_HIGH_BACKLINK_SPAM_SCORE','warning',15,`Elevated backlink spam score (${Math.round(openIntel.backlinkSpamScore)}/100) requires manual link-profile inspection.`);
   }
  }
  if(typeof openIntel.referringMainDomains==='number'&&openIntel.referringMainDomains>=15&&typeof openIntel.referringSubnets==='number'){
   const subnetDiversity=openIntel.referringSubnets/Math.max(1,openIntel.referringMainDomains);
   if(subnetDiversity<0.35){
    addRed('DONOR_SUBNET_CLUSTER_PBN','warning',18,`Low IP subnet diversity (${openIntel.referringSubnets} /24 subnets across ${openIntel.referringMainDomains} referring domains) suggests clustered PBN hosting.`);
   }
  }
 }

 if(wayback&&!wayback.error&&wayback.yearsCount>=3&&wayback.continuityRatio>=0.5&&wayback.maxGapYears<3){
  addGreen('CLEAN_ARCHIVE_HISTORY',8,`Consistent ${wayback.yearsCount}-year Wayback history (${wayback.firstYear}-${wayback.latestYear}, ${Math.round(wayback.continuityRatio*100)}% continuity).`);
 }
 if(infra&&!infra.error&&(infra.mxCount>0||infra.hasDmarc)&&infra.hsts){
  addGreen('REAL_BUSINESS_INFRA',6,'Active mail/DMARC DNS records + HSTS indicate real operating business infrastructure.');
 }
 if(pageSignals&&pageSignals.trustPages.length>=2&&pageSignals.hasEntitySchema){
  addGreen('REAL_EDITORIAL_TRUST',6,`Trust pages (${pageSignals.trustPages.join(', ')}) + Organization/Person JSON-LD schema present.`);
 }
 if(pageSignals&&pageSignals.externalDofollowDomains<=6&&pageSignals.toxicHits.length===0&&pageSignals.linkFarmHits.length===0&&pageSignals.wordCount>=250){
  addGreen('CLEAN_OUTBOUND_PROFILE',5,`Focused editorial copy (${pageSignals.wordCount} words) with clean outbound link profile (${pageSignals.externalDofollowDomains} dofollow domains).`);
 }
 if(typeof openIntel?.openPageRankDecimal==='number'&&openIntel.openPageRankDecimal>=4){
  addGreen('STRONG_OPEN_PAGERANK',7,`OpenPageRank domain authority score is ${openIntel.openPageRankDecimal}/10.`);
 }
 if(typeof openIntel?.organicTrafficEtv==='number'&&openIntel.organicTrafficEtv>=500&&typeof openIntel?.organicKeywords==='number'&&openIntel.organicKeywords>=50){
  addGreen('STRONG_ORGANIC_TRAFFIC',10,`Verified organic search demand (${Math.round(openIntel.organicTrafficEtv).toLocaleString()} est. monthly visits across ${openIntel.organicKeywords.toLocaleString()} ranking keywords).`);
 }
 if(typeof openIntel?.referringMainDomains==='number'&&openIntel.referringMainDomains>=50&&(openIntel.backlinkSpamScore===null||openIntel.backlinkSpamScore===undefined||openIntel.backlinkSpamScore<25)){
  addGreen('HEALTHY_REFERRING_DOMAINS',7,`Clean referring domain base (${openIntel.referringMainDomains} main domains, low backlink spam).`);
 }

 const finalScore=Math.max(0,Math.min(100,Math.round(score)));
 const hasErrorRed=redFlags.some(f=>f.severity==='error');
 const hasPivotAndDrop=redFlags.some(f=>f.code==='DONOR_WAYBACK_TOPIC_PIVOT')&&redFlags.some(f=>f.code==='DONOR_EXPIRED_DROP_GAP');
 const hasToxicAndFarm=redFlags.some(f=>f.code==='DONOR_TOXIC_OUTBOUND')&&redFlags.some(f=>f.code==='DONOR_LINK_FARM_FOOTPRINT');

 let verdict='CAUTION';
 if(finalScore<45||hasErrorRed||hasPivotAndDrop||hasToxicAndFarm){
  verdict='AVOID';
 }else if(finalScore>=72&&!hasErrorRed){
  verdict='BUY';
 }

 let pbnRiskLevel='LOW';
 if(hasPivotAndDrop||hasToxicAndFarm||finalScore<45||redFlags.some(f=>f.code==='DONOR_WAYBACK_TOPIC_PIVOT')){
  pbnRiskLevel='HIGH';
 }else if(finalScore<72||redFlags.length>=2){
  pbnRiskLevel='MEDIUM';
 }

 const verdictSummary=verdict==='BUY'
  ?`Safe editorial donor candidate (${finalScore}/100, ${pbnRiskLevel} PBN risk): clean outbound neighborhood and trustworthy signals.`
  :(verdict==='AVOID'
   ?`Do NOT buy links here (${finalScore}/100, ${pbnRiskLevel} PBN risk): detected critical ${redFlags[0]?.code||'PBN/spam'} risks.`
   :`Proceed only with strict manual review (${finalScore}/100, ${pbnRiskLevel} PBN risk): ${redFlags.length} caution signal(s) found.`);

 const buyerChecklist=[
  'Verify in Google Search ("site:'+norm.domain+'") that target article URLs actually index within days.',
  'Confirm placement is a permanent dofollow contextual link inside the main article body (not author bio/sidebar).',
  'Inspect vendor recent posts for 3+ unrelated client niches or sudden outbound anchor spikes.',
  'Require live URL delivery proof before releasing escrow payment.'
 ];

 return {
  ok:verdict!=='AVOID',
  url:page.finalUrl,
  domain:norm.domain,
  targetNiche:input.targetNiche,
  checkedAt:new Date().toISOString(),
  verdict,
  score:finalScore,
  pbnRiskLevel,
  verdictSummary,
  metrics:{
   httpStatus:page.status,
   ttfbMs:page.ttfbMs,
   wordCount:pageSignals?.wordCount??0,
   externalDofollowDomains:pageSignals?.externalDofollowDomains??0,
   externalNofollowDomains:pageSignals?.externalNofollowDomains??0,
   externalRatio:pageSignals?.externalRatio??0,
   waybackYears:wayback?.yearsCount??null,
   waybackContinuityPct:typeof wayback?.continuityRatio==='number'?Math.round(wayback.continuityRatio*100):null,
   domainAgeDays:infra?.domainAgeDays??null,
   openPageRank:openIntel?.openPageRankDecimal??null,
   authorityScore:openIntel?.authorityScore??null,
   referringMainDomains:openIntel?.referringMainDomains??null,
   referringSubnets:openIntel?.referringSubnets??null,
   backlinkSpamScore:openIntel?.backlinkSpamScore??null,
   organicTrafficEtv:openIntel?.organicTrafficEtv??null,
   organicKeywords:openIntel?.organicKeywords??null
  },
  pageSignals,
  wayback,
  infra,
  openIntel,
  redFlags,
  greenFlags,
  buyerChecklist
 };
}

const VERDICT_RANK={BUY:0,CAUTION:1,AVOID:2};

export async function vetLinkDonorBatch(rawInput,{db=null,fetchImpl=fetch,lookupAll,dnsImpl,credentials={},env=process.env}={}){
 const input=bulkDonorVetSchema.parse(rawInput);
 const resolvedCreds=resolveManagedCredentials(db,credentials,env);
 const oprKey=resolvedCreds?.openpagerank?.apiKey||'';
 const results=new Array(input.urls.length);

 if(oprKey){
  try{
   const uncachedDomains=[];
   for(const target of input.urls){
    try{
     const norm=normalizeDonorUrl(target);
     const cached=db?getCachedDomainIntel(db,`opr:${norm.domain}`):null;
     if(!cached&&!uncachedDomains.includes(norm.domain))uncachedDomains.push(norm.domain);
    }catch{}
   }
   if(uncachedDomains.length>0){
    const oprMap=await fetchOpenPageRankBatch(uncachedDomains,oprKey,{fetchImpl});
    for(const [dom,row] of Object.entries(oprMap||{})){
     if(db&&row){
      setCachedDomainIntel(db,{
       cacheKey:`opr:${dom}`,
       domain:dom,
       provider:'openpagerank',
       action:'open_pagerank',
       payload:row,
       costUsd:0,
       ttlDays:30
      });
     }
    }
   }
  }catch{}
 }

 let cursor=0;

 async function worker(){
  while(true){
   const idx=cursor++;
   if(idx>=input.urls.length)break;
   const target=input.urls[idx];
   try{
    let allowCachedSiteIntel=false;
    if(db){
     try{
      const norm=normalizeDonorUrl(target);
      allowCachedSiteIntel=Boolean(getCachedDomainIntel(db,`site_explorer_index:${norm.domain}`)||getCachedDomainIntel(db,`opr:${norm.domain}`));
     }catch{}
    }
    results[idx]=await vetLinkDonor({
     url:target,
     targetNiche:input.targetNiche,
     includeWayback:input.includeWayback,
     includeInfra:input.includeInfra,
     includeOpenIntel:allowCachedSiteIntel,
     timeoutMs:input.timeoutMs
    },{db,fetchImpl,lookupAll,dnsImpl,credentials:resolvedCreds,env,allowLivePaidIntel:false});
   }catch(err){
    results[idx]={
     ok:false,
     url:target,
     domain:target,
     targetNiche:input.targetNiche,
     checkedAt:new Date().toISOString(),
     verdict:'AVOID',
     score:0,
     pbnRiskLevel:'HIGH',
     verdictSummary:`Validation failed: ${String(err?.message||'Invalid URL')}`,
     metrics:{httpStatus:0,ttfbMs:0,wordCount:0,externalDofollowDomains:0,externalNofollowDomains:0,externalRatio:0},
     redFlags:[{code:'DONOR_INVALID_TARGET',severity:'error',penalty:100,message:String(err?.message||'Invalid donor URL')}],
     greenFlags:[],
     buyerChecklist:[]
    };
   }
  }
 }

 const workers=Math.min(3,Math.max(1,input.urls.length));
 await Promise.all(Array.from({length:workers},()=>worker()));

 results.sort((a,b)=>(VERDICT_RANK[a.verdict]??9)-(VERDICT_RANK[b.verdict]??9)||b.score-a.score);
 return {
  ok:true,
  total:results.length,
  buyCount:results.filter(r=>r.verdict==='BUY').length,
  cautionCount:results.filter(r=>r.verdict==='CAUTION').length,
  avoidCount:results.filter(r=>r.verdict==='AVOID').length,
  results
 };
}

function escapeCsvFormulaCell(raw){
 let str=String(raw??'');
 if(/^(?:\s*[=+\-@]|\s*[\u0000-\u001f\u007f])/.test(str))str=`'${str}`;
 return `"${str.replace(/"/g,'""')}"`;
}

export function formatDonorBatchCsv(results){
 const header=['URL','Domain','Verdict','Score','PBN Risk','HTTP','Ext Dofollow','Wayback Years','Org Traffic','Ref Domains','Top Red Flag','Summary'];
 const lines=[header.map(escapeCsvFormulaCell).join(',')];
 for(const r of (Array.isArray(results)?results:[])){
  const topFlag=r?.redFlags?.[0]?`${r.redFlags[0].code}: ${r.redFlags[0].message}`:'None';
  lines.push([
   r.url,
   r.domain,
   r.verdict,
   r.score,
   r.pbnRiskLevel,
   r.metrics?.httpStatus??0,
   r.metrics?.externalDofollowDomains??0,
   r.metrics?.waybackYears??'',
   r.metrics?.organicTrafficEtv??'',
   r.metrics?.referringMainDomains??'',
   topFlag,
   r.verdictSummary
  ].map(escapeCsvFormulaCell).join(','));
 }
 return lines.join('\r\n');
}
