import {parse} from 'parse5';
import {z} from 'zod';
import {analyzeArchiveHistory} from './history-cdx.mjs';
import {collectKeywordSuggestTree} from './keyword-suggest.mjs';
import {assertSafePublicUrl} from './network-guard.mjs';
import {runDataForSeoByok} from './dataforseo-connector.mjs';

export const INTEL_PROVIDER_IDS=['openpagerank','serper','brave','dataforseo','psi'];

export const OPEN_DATA_SOURCES=Object.freeze([
 {
  id:'duckduckgo',
  name:'DuckDuckGo Live Web SERP',
  auth:'Free (No Key)',
  capabilities:['Top-10 Organic SERP','Instant Answer Entity','No Proxy Required']
 },
 {
  id:'wikipedia',
  name:'Wikipedia OpenSearch Entities',
  auth:'Free (No Key)',
  capabilities:['Knowledge Card','Entity Disambiguation','RU / EN']
 },
 {
  id:'common_crawl',
  name:'Common Crawl CDX Index',
  auth:'Free (No Key)',
  capabilities:['Indexed URL Sample','HTTP Status Split','MIME Breakdown']
 },
 {
  id:'wayback_cdx',
  name:'Wayback Machine Archive CDX',
  auth:'Free (No Key)',
  capabilities:['Yearly Captures','Vanished Sections','Topic Continuity']
 },
 {
  id:'google_suggest',
  name:'Google / Yandex Autocomplete',
  auth:'Free (No Key)',
  capabilities:['People Also Ask Ideas','Long-Tail Expansion','Intent Mining']
 },
 {
  id:'bot_parity',
  name:'Live AI-Crawler Parity Diff',
  auth:'Free (No Key)',
  capabilities:['Browser vs Googlebot/GPTBot/ClaudeBot','WAF Block Check','Noindex Cloaking']
 },
 {
  id:'dns_rdap_ct',
  name:'DNS, RDAP & Certificate Transparency',
  auth:'Free (No Key)',
  capabilities:['SPF / DMARC / CAA','Domain Expiry RDAP','Shadow Subdomains (crt.sh)']
 },
 {
  id:'crux_history',
  name:'Google CrUX 25-Week Field History',
  auth:'Free Google API Key',
  capabilities:['40-Point Weekly Trends','LCP / INP / CLS Delta','Core Update CWV Diff']
 }
]);

export const BYOK_PROVIDER_CATALOG=Object.freeze([
 {
  id:'openpagerank',
  name:'OpenPageRank (DomCop)',
  tier:'Free API Key (100 domains/call)',
  authType:'apiKey',
  capabilities:['0-10 Domain Authority','Global Rank','SERP Enrichment'],
  docsUrl:'https://www.domcop.com/openpagerank/'
 },
 {
  id:'serper',
  name:'Serper.dev Google SERP',
  tier:'Free 2,500 Google Queries',
  authType:'apiKey',
  capabilities:['Live Google Top-10','People Also Ask','Knowledge Graph'],
  docsUrl:'https://serper.dev/'
 },
 {
  id:'brave',
  name:'Brave Search API',
  tier:'Free 2,000 Queries / Month',
  authType:'apiKey',
  capabilities:['Independent Web Index','Fast JSON SERP','FAQ Snippets'],
  docsUrl:'https://brave.com/search/api/'
 },
 {
  id:'dataforseo',
  name:'DataForSEO (Pay-As-You-Go)',
  tier:'Optional Pro BYOK ($0/mo base)',
  authType:'basic',
  capabilities:['Google Ads Volumes & CPC','Advanced Google SERP','Backlinks Summary'],
  docsUrl:'https://dataforseo.com/'
 },
 {
  id:'psi',
  name:'Google PageSpeed Insights / CrUX',
  tier:'Free Google Cloud API Key',
  authType:'apiKey',
  capabilities:['Higher PSI/CrUX Quota','Batch CWV Diagnostics'],
  docsUrl:'https://developers.google.com/speed/docs/insights/v5/get-started'
 }
]);

const COUNTRY_LOCATION_MAP=Object.freeze({
 us:2840,
 ru:2643,
 gb:2826,
 de:2276,
 fr:2250
});

export const providerSaveSchema=z.object({
 provider:z.enum(['openpagerank','serper','brave','dataforseo','psi']),
 apiKey:z.string().trim().max(512).optional(),
 login:z.string().trim().max(256).optional(),
 password:z.string().trim().max(512).optional()
}).strict().superRefine((val,ctx)=>{
 if(val.provider==='dataforseo'){
  if(!val.login||!val.password){
   ctx.addIssue({code:z.ZodIssueCode.custom,message:'DataForSEO requires both login and password.'});
  }
 }else if(!val.apiKey){
  ctx.addIssue({code:z.ZodIssueCode.custom,message:`${val.provider} requires a non-empty apiKey.`});
 }
});

export const liveSearchRequestSchema=z.object({
 query:z.string().trim().min(1).max(200),
 provider:z.enum(['auto','open','serper','brave','dataforseo']).default('auto'),
 locale:z.enum(['en','ru']).default('en'),
 country:z.enum(['us','ru','gb','de','fr']).default('us'),
 limit:z.number().int().min(1).max(10).default(10)
}).strict();

export const domainIntelRequestSchema=z.object({
 domain:z.string().trim().min(3).max(253),
 includeWayback:z.boolean().default(true),
 includeCommonCrawl:z.boolean().default(true),
 includeBacklinks:z.boolean().default(true),
 limit:z.number().int().min(5).max(100).default(40)
}).strict();

export const keywordVolumesRequestSchema=z.object({
 keywords:z.array(z.string().trim().min(1).max(200)).min(1).max(20),
 locationCode:z.number().int().min(1000).max(99999).default(2840),
 languageCode:z.string().min(2).max(10).default('en')
}).strict();

export function maskSecretValue(raw){
 const s=String(raw||'').trim();
 if(!s)return '';
 if(s.length<=6)return '****';
 return `${s.slice(0,2)}...${s.slice(-2)}`;
}

export function normalizeDomainHost(raw){
 const text=String(raw||'').trim();
 if(!text)throw Error('Domain is required.');
 let candidate=text;
 if(!/^https?:\/\//i.test(candidate))candidate=`https://${candidate}`;
 let parsed;
 try{
  parsed=new URL(candidate);
 }catch{
  throw Error('Invalid domain format.');
 }
 const host=parsed.hostname.toLowerCase().replace(/\.$/,'');
 if(!host||!host.includes('.')||host.length>253){
  throw Error('Provide a valid public hostname such as example.com.');
 }
 return host.replace(/^www\./,'');
}

function safeHttpUrl(raw){
 try{
  const trimmed=String(raw||'').trim();
  if(!trimmed||trimmed.length>2048)return null;
  const parsed=new URL(trimmed);
  if((parsed.protocol==='http:'||parsed.protocol==='https:')&&!parsed.username&&!parsed.password){
   return parsed.href.length<=2048?parsed:null;
  }
 }catch{}
 return null;
}

function nodeAttr(node,name){
 const attr=(node?.attrs||[]).find(a=>a.name===name);
 return attr?String(attr.value||''):'';
}

function hasCssClass(node,target){
 const cls=nodeAttr(node,'class');
 if(!cls)return false;
 return cls.split(/\s+/).includes(target);
}

function nodeText(node){
 if(!node)return '';
 if(node.nodeName==='#text')return String(node.value||'');
 const parts=[];
 for(const child of node.childNodes||[]){
  parts.push(nodeText(child));
 }
 return parts.join(' ').replace(/\s+/g,' ').trim();
}

function findFirstMatch(node,predicate){
 if(!node||typeof node!=='object')return null;
 if(predicate(node))return node;
 for(const child of node.childNodes||[]){
  const found=findFirstMatch(child,predicate);
  if(found)return found;
 }
 return null;
}

function collectMatches(node,predicate,out=[]){
 if(!node||typeof node!=='object')return out;
 if(predicate(node))out.push(node);
 for(const child of node.childNodes||[]){
  collectMatches(child,predicate,out);
 }
 return out;
}

function isDuckDuckGoHost(hostname){
 const host=String(hostname||'').toLowerCase();
 return host==='duckduckgo.com'||host.endsWith('.duckduckgo.com');
}

function unwrapDuckDuckGoHref(rawHref){
 const text=String(rawHref||'').trim();
 if(!text)return null;
 try{
  const normalized=text.startsWith('//')?`https:${text}`:(text.startsWith('/')?`https://duckduckgo.com${text}`:text);
  const u=new URL(normalized);
  if(isDuckDuckGoHost(u.hostname)&&u.pathname.startsWith('/l/')){
   const uddg=u.searchParams.get('uddg');
   if(uddg)return safeHttpUrl(uddg);
  }
  return safeHttpUrl(u.href);
 }catch{
  return null;
 }
}

export function parseDuckDuckGoHtml(html,limit=10){
 const doc=parse(String(html||''));
 const blocks=collectMatches(doc,n=>n.nodeName==='div'&&hasCssClass(n,'result'));
 const anchors=blocks.length>0
  ?blocks.map(b=>({
    anchor:findFirstMatch(b,n=>n.nodeName==='a'&&hasCssClass(n,'result__a')),
    snippetNode:findFirstMatch(b,n=>hasCssClass(n,'result__snippet'))
   })).filter(pair=>pair.anchor)
  :collectMatches(doc,n=>n.nodeName==='a'&&hasCssClass(n,'result__a')).map(a=>({anchor:a,snippetNode:null}));

 const results=[];
 const seen=new Set();
 for(const {anchor,snippetNode} of anchors){
  const urlObj=unwrapDuckDuckGoHref(nodeAttr(anchor,'href'));
  if(!urlObj)continue;
  if(isDuckDuckGoHost(urlObj.hostname))continue;
  if(seen.has(urlObj.href))continue;
  seen.add(urlObj.href);
  results.push({
   position:results.length+1,
   title:nodeText(anchor)||urlObj.hostname,
   url:urlObj.href,
   domain:urlObj.hostname.replace(/^www\./,''),
   snippet:snippetNode?nodeText(snippetNode):''
  });
  if(results.length>=limit)break;
 }
 return results;
}

export async function fetchOpenPageRankBatch(domains,apiKey,{fetchImpl=fetch}={}){
 const key=String(apiKey||'').trim();
 if(!key)return {};
 const cleanDomains=[...new Set((domains||[]).map(d=>{
  try{return normalizeDomainHost(d);}catch{return null;}
 }).filter(Boolean))].slice(0,100);
 if(cleanDomains.length===0)return {};

 const params=new URLSearchParams();
 for(const d of cleanDomains)params.append('domains[]',d);
 const res=await fetchImpl(`https://openpagerank.com/api/v1.0/getPageRank?${params.toString()}`,{
  method:'GET',
  signal:AbortSignal.timeout(12000),
  headers:{'API-OPR':key,accept:'application/json'}
 });
 if(!res.ok)throw Error(`OpenPageRank HTTP ${res.status}`);
 const payload=await res.json();
 const map={};
 for(const row of payload?.response||[]){
  const dom=String(row?.domain||'').toLowerCase().replace(/^www\./,'');
  if(!dom)continue;
  const dec=row?.page_rank_decimal!==undefined&&row?.page_rank_decimal!==null?Number(row.page_rank_decimal):null;
  const intRank=row?.page_rank_integer!==undefined&&row?.page_rank_integer!==null?Number(row.page_rank_integer):null;
  const globRank=row?.rank!==undefined&&row?.rank!==null&&String(row.rank).trim()!==''?Number(row.rank):null;
  map[dom]={
   domain:dom,
   pageRankDecimal:Number.isFinite(dec)?dec:null,
   pageRankInteger:Number.isFinite(intRank)?intRank:null,
   globalRank:Number.isFinite(globRank)?globRank:null,
   statusCode:Number(row?.status_code||0)
  };
 }
 return map;
}

export async function fetchWikipediaEntity(query,locale='en',{fetchImpl=fetch}={}){
 const q=String(query||'').trim().slice(0,160);
 if(!q)return {matched:false,title:null,description:'',url:null,alternatives:[]};
 const lang=locale==='ru'?'ru':'en';
 const url=`https://${lang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=3&namespace=0&format=json`;
 const res=await fetchImpl(url,{
  method:'GET',
  signal:AbortSignal.timeout(10000),
  headers:{accept:'application/json','user-agent':'ReproleafIntel/3.0'}
 });
 if(!res.ok)throw Error(`Wikipedia API HTTP ${res.status}`);
 const data=await res.json();
 const titles=Array.isArray(data?.[1])?data[1]:[];
 const descs=Array.isArray(data?.[2])?data[2]:[];
 const urls=Array.isArray(data?.[3])?data[3]:[];
 const primaryUrl=safeHttpUrl(urls[0])?.href||null;
 if(!titles[0]||!primaryUrl){
  return {matched:false,title:null,description:'',url:null,alternatives:[]};
 }
 const alternatives=[];
 for(let i=1;i<titles.length;i+=1){
  const altUrl=safeHttpUrl(urls[i])?.href;
  if(titles[i]&&altUrl)alternatives.push({title:String(titles[i]),url:altUrl});
 }
 return {
  matched:true,
  title:String(titles[0]),
  description:String(descs[0]||''),
  url:primaryUrl,
  alternatives
 };
}

export async function fetchCommonCrawlDomain(domain,{fetchImpl=fetch,limit=40}={}){
 const cleanDomain=normalizeDomainHost(domain);
 let cdxEndpoint='https://index.commoncrawl.org/CC-MAIN-2025-05-index';
 let indexId='CC-MAIN-2025-05';
 try{
  const infoRes=await fetchImpl('https://index.commoncrawl.org/collinfo.json',{
   method:'GET',
   signal:AbortSignal.timeout(10000),
   headers:{accept:'application/json'}
  });
  if(infoRes.ok){
   const cols=await infoRes.json();
   const latest=Array.isArray(cols)?cols[0]:null;
   const apiCandidate=safeHttpUrl(latest?.['cdx-api']);
   if(apiCandidate&&apiCandidate.protocol==='https:'&&apiCandidate.hostname==='index.commoncrawl.org'){
    cdxEndpoint=apiCandidate.href;
    indexId=String(latest?.id||indexId);
   }
  }
 }catch{}

 const safeLimit=Math.min(100,Math.max(5,Number(limit)||40));
 const queryUrl=`${cdxEndpoint}?url=${encodeURIComponent(`${cleanDomain}/*`)}&output=json&limit=${safeLimit}`;
 const res=await fetchImpl(queryUrl,{
  method:'GET',
  signal:AbortSignal.timeout(12000),
  headers:{accept:'application/x-ndjson,application/json'}
 });
 if(res.status===404){
  return {indexId,domain:cleanDomain,totalSampled:0,statusCounts:{},mimeCounts:{},latestTimestamp:null,urls:[]};
 }
 if(!res.ok)throw Error(`Common Crawl CDX HTTP ${res.status}`);
 const text=await res.text();
 const statusCounts={};
 const mimeCounts={};
 const urls=[];
 let latestTimestamp=null;

 for(const line of text.split(/\r?\n/)){
  const trimmed=line.trim();
  if(!trimmed)continue;
  let row;
  try{row=JSON.parse(trimmed);}catch{continue;}
  const rowUrl=safeHttpUrl(row?.url)?.href;
  if(!rowUrl)continue;
  const st=String(row?.status||'unknown');
  const mime=String(row?.mime||'unknown');
  const ts=String(row?.timestamp||'');
  statusCounts[st]=(statusCounts[st]||0)+1;
  mimeCounts[mime]=(mimeCounts[mime]||0)+1;
  if(ts&&(!latestTimestamp||ts>latestTimestamp))latestTimestamp=ts;
  if(urls.length<safeLimit){
   urls.push({url:rowUrl,status:st,mime,timestamp:ts});
  }
 }
 return {
  indexId,
  domain:cleanDomain,
  totalSampled:urls.length,
  statusCounts,
  mimeCounts,
  latestTimestamp,
  urls
 };
}

export async function fetchDataForSeoBacklinksSummary(domain,{login,password},{fetchImpl=fetch}={}){
 const cleanDomain=normalizeDomainHost(domain);
 if(!login||!password)throw Error('DataForSEO credentials are required.');
 const auth='Basic '+Buffer.from(`${login}:${password}`).toString('base64');
 const res=await fetchImpl('https://api.dataforseo.com/v3/backlinks/summary/live',{
  method:'POST',
  signal:AbortSignal.timeout(15000),
  headers:{Authorization:auth,'Content-Type':'application/json'},
  body:JSON.stringify([{target:cleanDomain,include_subdomains:true}])
 });
 if(!res.ok)throw Error(`DataForSEO Backlinks HTTP ${res.status}`);
 const data=await res.json();
 const result=data?.tasks?.[0]?.result?.[0]||null;
 if(!result)return null;
 return {
  rank:Number(result.rank??0),
  backlinks:Number(result.backlinks??0),
  referringDomains:Number(result.referring_domains??0),
  referringMainDomains:Number(result.referring_main_domains??0),
  brokenBacklinks:Number(result.broken_backlinks??0),
  brokenPages:Number(result.broken_pages??0),
  dofollowBacklinks:Number(result.backlinks_nofollow!==undefined?Math.max(0,(result.backlinks||0)-result.backlinks_nofollow):0),
  nofollowBacklinks:Number(result.backlinks_nofollow??0),
  spamScore:result.backlinks_spam_score??null,
  cost:data.cost??null
 };
}

function resolveEffectiveSearchProvider(requested,credentials){
 const hasSerper=Boolean(credentials?.serper?.apiKey);
 const hasBrave=Boolean(credentials?.brave?.apiKey);
 const hasDfs=Boolean(credentials?.dataforseo?.login&&credentials?.dataforseo?.password);
 if(requested==='auto'){
  if(hasSerper)return 'serper';
  if(hasBrave)return 'brave';
  if(hasDfs)return 'dataforseo';
  return 'open';
 }
 if(requested==='serper'&&!hasSerper)throw Error('Save a Serper API key in BYOK Vault first, or switch provider to Auto / Free Open Search.');
 if(requested==='brave'&&!hasBrave)throw Error('Save a Brave Search API key in BYOK Vault first, or switch provider to Auto / Free Open Search.');
 if(requested==='dataforseo'&&!hasDfs)throw Error('Save DataForSEO login and password in BYOK Vault first, or switch provider to Auto / Free Open Search.');
 return requested;
}

export async function runLiveSearch(rawInput,{credentials={},db=null,fetchImpl=fetch,waitImpl}={}){
 const input=liveSearchRequestSchema.parse(rawInput);
 const providerUsed=resolveEffectiveSearchProvider(input.provider,credentials);
 const warnings=[];
 let organicResults=[];
 let peopleAlsoAsk=[];
 let relatedSearches=[];
 let knowledgeGraph=null;
 let serpMeta={};

 if(providerUsed==='serper'){
  const res=await fetchImpl('https://google.serper.dev/search',{
   method:'POST',
   signal:AbortSignal.timeout(12000),
   headers:{'X-API-KEY':credentials.serper.apiKey,'Content-Type':'application/json'},
   body:JSON.stringify({q:input.query,gl:input.country,hl:input.locale,num:input.limit})
  });
  if(!res.ok)throw Error(`Serper API HTTP ${res.status}`);
  const data=await res.json();
  for(const item of (data.organic||[]).slice(0,input.limit)){
   const u=safeHttpUrl(item?.link);
   if(!u)continue;
   organicResults.push({
    position:Number(item.position||organicResults.length+1),
    title:String(item.title||u.hostname),
    url:u.href,
    domain:u.hostname.replace(/^www\./,''),
    snippet:String(item.snippet||'')
   });
  }
  peopleAlsoAsk=(data.peopleAlsoAsk||[]).map(p=>String(p?.question||'').trim()).filter(Boolean).slice(0,8);
  relatedSearches=(data.relatedSearches||[]).map(r=>String(r?.query||'').trim()).filter(Boolean).slice(0,10);
  if(data.knowledgeGraph?.title){
   knowledgeGraph={
    title:String(data.knowledgeGraph.title),
    type:String(data.knowledgeGraph.type||''),
    description:String(data.knowledgeGraph.description||''),
    url:safeHttpUrl(data.knowledgeGraph.descriptionLink||data.knowledgeGraph.website)?.href||null
   };
  }
 }else if(providerUsed==='brave'){
  const params=new URLSearchParams({
   q:input.query,
   count:String(input.limit),
   country:input.country.toUpperCase(),
   search_lang:input.locale
  });
  const res=await fetchImpl(`https://api.search.brave.com/res/v1/web/search?${params.toString()}`,{
   method:'GET',
   signal:AbortSignal.timeout(12000),
   headers:{'X-Subscription-Token':credentials.brave.apiKey,Accept:'application/json'}
  });
  if(!res.ok)throw Error(`Brave Search API HTTP ${res.status}`);
  const data=await res.json();
  for(const item of (data?.web?.results||[]).slice(0,input.limit)){
   const u=safeHttpUrl(item?.url);
   if(!u)continue;
   organicResults.push({
    position:organicResults.length+1,
    title:String(item.title||u.hostname),
    url:u.href,
    domain:u.hostname.replace(/^www\./,''),
    snippet:String(item.description||'')
   });
  }
  peopleAlsoAsk=(data?.faq?.results||[]).map(f=>String(f?.question||'').trim()).filter(Boolean).slice(0,8);
  relatedSearches=(data?.query?.altered?[String(data.query.altered)]:[]);
 }else if(providerUsed==='dataforseo'){
  const dfs=await runDataForSeoByok({
   action:'serp',
   keywords:[input.query],
   locationCode:COUNTRY_LOCATION_MAP[input.country]||2840,
   languageCode:input.locale,
   login:credentials.dataforseo.login,
   password:credentials.dataforseo.password,
   allowNetwork:true
  },{fetchImpl,db});
  const first=dfs.results?.[0];
  serpMeta={hasAiOverview:Boolean(first?.hasAiOverview),hasFeaturedSnippet:Boolean(first?.hasFeaturedSnippet),cost:dfs.cost??null};
  for(const item of (first?.top10||[]).slice(0,input.limit)){
   const u=safeHttpUrl(item?.url);
   if(!u)continue;
   organicResults.push({
    position:Number(item.rank||organicResults.length+1),
    title:String(item.title||u.hostname),
    url:u.href,
    domain:u.hostname.replace(/^www\./,''),
    snippet:''
   });
  }
 }else{
  const kl=`${input.country}-${input.locale}`;
  const ddgUrl=`https://html.duckduckgo.com/html/?q=${encodeURIComponent(input.query)}&kl=${encodeURIComponent(kl)}`;
  const [ddgRes,wikiRes,suggestRes]=await Promise.allSettled([
   fetchImpl(ddgUrl,{
    method:'GET',
    signal:AbortSignal.timeout(12000),
    headers:{accept:'text/html','user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'}
   }).then(async r=>{
    if(!r.ok)throw Error(`DuckDuckGo HTTP ${r.status}`);
    return parseDuckDuckGoHtml(await r.text(),input.limit);
   }),
   fetchWikipediaEntity(input.query,input.locale,{fetchImpl}),
   collectKeywordSuggestTree({
    seed:input.query,
    provider:'google',
    locale:input.locale,
    mode:'questions',
    allowNetwork:true,
    maxRequests:6,
    delayMs:0,
    useCache:false
   },{db,fetchImpl,waitImpl:waitImpl||(async()=>{})})
  ]);

  if(ddgRes.status==='fulfilled'&&Array.isArray(ddgRes.value)&&ddgRes.value.length>0){
   organicResults=ddgRes.value;
  }else{
   if(ddgRes.status==='rejected')warnings.push(`DuckDuckGo HTML: ${ddgRes.reason?.message||'unavailable'}`);
   try{
    const iaRes=await fetchImpl(`https://api.duckduckgo.com/?q=${encodeURIComponent(input.query)}&format=json&no_html=1&skip_disambig=1`,{
     method:'GET',
     signal:AbortSignal.timeout(8000),
     headers:{accept:'application/json'}
    });
    if(iaRes.ok){
     const ia=await iaRes.json();
     const topics=[];
     if(ia.AbstractURL)topics.push({title:ia.Heading||input.query,url:ia.AbstractURL,snippet:ia.AbstractText||''});
     for(const rt of ia.RelatedTopics||[]){
      if(rt?.FirstURL)topics.push({title:rt.Text||'',url:rt.FirstURL,snippet:rt.Text||''});
     }
     for(const tp of topics.slice(0,input.limit)){
      const u=safeHttpUrl(tp.url);
      if(!u)continue;
      organicResults.push({
       position:organicResults.length+1,
       title:String(tp.title||u.hostname).slice(0,160),
       url:u.href,
       domain:u.hostname.replace(/^www\./,''),
       snippet:String(tp.snippet||'').slice(0,280)
      });
     }
    }
   }catch(err){
    warnings.push(`DuckDuckGo Instant Answer: ${err?.message||'unavailable'}`);
   }
  }

  if(wikiRes.status==='fulfilled'&&wikiRes.value?.matched){
   knowledgeGraph={
    title:wikiRes.value.title,
    type:'Wikipedia Entity',
    description:wikiRes.value.description,
    url:wikiRes.value.url
   };
  }
  if(suggestRes.status==='fulfilled'&&Array.isArray(suggestRes.value?.keywords)){
   const kws=suggestRes.value.keywords.map(k=>k.keyword).filter(Boolean);
   peopleAlsoAsk=kws.filter(k=>/\?$|^(how|what|why|when|where|who|which|can|does|is|are|как|что|почему|зачем)\b/i.test(k)).slice(0,8);
   relatedSearches=kws.slice(0,10);
  }else if(suggestRes.status==='rejected'){
   warnings.push(`Autocomplete: ${suggestRes.reason?.message||'unavailable'}`);
  }
 }

 if(!knowledgeGraph&&providerUsed!=='open'){
  try{
   const wiki=await fetchWikipediaEntity(input.query,input.locale,{fetchImpl});
   if(wiki.matched){
    knowledgeGraph={title:wiki.title,type:'Wikipedia Entity',description:wiki.description,url:wiki.url};
   }
  }catch{}
 }

 let domainAuthority={};
 if(credentials?.openpagerank?.apiKey&&organicResults.length>0){
  try{
   domainAuthority=await fetchOpenPageRankBatch(organicResults.map(r=>r.domain),credentials.openpagerank.apiKey,{fetchImpl});
   organicResults=organicResults.map(r=>({
    ...r,
    openPageRank:domainAuthority[r.domain]?.pageRankDecimal??null,
    globalRank:domainAuthority[r.domain]?.globalRank??null
   }));
  }catch(err){
   warnings.push(`OpenPageRank: ${err?.message||'lookup failed'}`);
  }
 }

 return {
  ok:true,
  providerUsed,
  query:input.query,
  locale:input.locale,
  country:input.country,
  knowledgeGraph,
  organicResults,
  peopleAlsoAsk,
  relatedSearches,
  domainAuthority,
  serpMeta,
  warnings
 };
}

export async function runDomainOpenIntel(rawInput,{credentials={},fetchImpl=fetch,lookupAll}={}){
 const input=domainIntelRequestSchema.parse(rawInput);
 const cleanDomain=normalizeDomainHost(input.domain);
 await assertSafePublicUrl(`https://${cleanDomain}/`,{...(lookupAll?{lookupAll}:{})});
 const brandToken=cleanDomain.split('.')[0]||cleanDomain;

 const tasks={};
 if(input.includeCommonCrawl)tasks.commonCrawl=fetchCommonCrawlDomain(cleanDomain,{fetchImpl,limit:input.limit});
 if(input.includeWayback)tasks.wayback=analyzeArchiveHistory({domain:cleanDomain,allowNetwork:true,limit:Math.min(500,input.limit*5)},{fetchImpl,lookupAll});
 tasks.wikipedia=fetchWikipediaEntity(brandToken,'en',{fetchImpl});
 if(credentials?.openpagerank?.apiKey)tasks.openPageRank=fetchOpenPageRankBatch([cleanDomain],credentials.openpagerank.apiKey,{fetchImpl});
 if(input.includeBacklinks&&credentials?.dataforseo?.login&&credentials?.dataforseo?.password){
  tasks.backlinksSummary=fetchDataForSeoBacklinksSummary(cleanDomain,credentials.dataforseo,{fetchImpl});
 }

 const keys=Object.keys(tasks);
 const settled=await Promise.allSettled(keys.map(k=>tasks[k]));
 const out={
  commonCrawl:null,
  wayback:null,
  wikipediaEntity:null,
  openPageRank:null,
  backlinksSummary:null
 };
 const sourcesUsed=[];
 const warnings=[];

 for(let i=0;i<keys.length;i+=1){
  const k=keys[i];
  const res=settled[i];
  if(res.status==='rejected'){
   warnings.push(`${k}: ${res.reason?.message||'request failed'}`);
   continue;
  }
  if(k==='commonCrawl'){
   out.commonCrawl=res.value;
   sourcesUsed.push('common_crawl');
  }else if(k==='wayback'){
   out.wayback=res.value;
   sourcesUsed.push('wayback_cdx');
  }else if(k==='wikipedia'){
   out.wikipediaEntity=res.value;
   if(res.value?.matched)sourcesUsed.push('wikipedia');
  }else if(k==='openPageRank'){
   out.openPageRank=res.value?.[cleanDomain]||null;
   if(out.openPageRank)sourcesUsed.push('openpagerank');
  }else if(k==='backlinksSummary'){
   out.backlinksSummary=res.value;
   if(out.backlinksSummary)sourcesUsed.push('dataforseo_backlinks');
  }
 }

 return {
  ok:true,
  domain:cleanDomain,
  ...out,
  sourcesUsed,
  warnings
 };
}

export async function runKeywordVolumesByok(rawInput,{credentials={},db=null,fetchImpl=fetch}={}){
 const input=keywordVolumesRequestSchema.parse(rawInput);
 const login=credentials?.dataforseo?.login;
 const password=credentials?.dataforseo?.password;
 if(!login||!password){
  return {
   ok:false,
   requiresByok:true,
   provider:'dataforseo',
   message:'Save optional DataForSEO login and password in the BYOK Vault to fetch live search volumes, CPC, and competition.'
  };
 }
 return runDataForSeoByok({
  action:'volumes',
  keywords:input.keywords,
  locationCode:input.locationCode,
  languageCode:input.languageCode,
  login,
  password,
  allowNetwork:true
 },{fetchImpl,db});
}
