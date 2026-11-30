import {z} from 'zod';
import {buildLlmsBundle,estimateTokens} from './llms-bundle.mjs';
import {auditLlmsTxt} from './llms-txt.mjs';
import {auditLlmsBudget} from './llms-budget-audit.mjs';

export const llmsFromCrawlSchema=z.object({
 crawl:z.object({
  summary:z.object({}).passthrough().optional(),
  pages:z.array(z.object({}).passthrough())
 }).passthrough(),
 siteTitle:z.string().trim().min(1).max(160).optional(),
 summary:z.string().trim().min(1).max(600).optional(),
 maxUrls:z.number().int().min(1).max(200).default(80),
 maxFullTokens:z.number().int().min(500).max(200000).default(32000)
}).strict();

export const redirectPatchesSchema=z.object({
 crawl:z.object({}).passthrough().optional(),
 redirectChains:z.array(z.object({}).passthrough()).optional(),
 redirects:z.array(z.object({
  from:z.string().min(1).max(2048),
  to:z.string().min(1).max(2048),
  status:z.number().int().min(300).max(399).default(301)
 }).strict()).optional()
}).strict();

export const schemaStubsSchema=z.object({
 url:z.string().url().max(2048).optional(),
 title:z.string().max(300).optional(),
 description:z.string().max(600).optional(),
 h1:z.string().max(300).optional(),
 type:z.enum(['auto','Organization','BreadcrumbList','Article','FAQPage']).default('auto'),
 siteName:z.string().max(200).optional(),
 authorName:z.string().max(200).optional(),
 datePublished:z.string().max(40).optional(),
 faqs:z.array(z.object({
  question:z.string().min(1).max(300),
  answer:z.string().min(1).max(2000)
 }).strict()).max(30).optional(),
 crawl:z.object({
  pages:z.array(z.object({}).passthrough())
 }).passthrough().optional(),
 maxPages:z.number().int().min(1).max(50).default(10)
}).strict();

function normalizePageUrl(raw){
 try{
  const u=new URL(String(raw||'').trim());
  if(u.protocol!=='http:'&&u.protocol!=='https:')return null;
  u.hash='';
  return u;
 }catch{
  return null;
 }
}

function isHttp2xx(rawStatus){
 if(rawStatus===null||rawStatus===undefined||rawStatus==='')return false;
 const status=Number(rawStatus);
 return Number.isFinite(status)&&status>=200&&status<300;
}

function classifyLlmsSection(pathname){
 if(/^\/(?:docs|guide|guides|help|wiki|api|manual)(?:\/|$)/i.test(pathname))return 'Docs';
 if(/^\/(?:tools|calculator|checker|utilities)(?:\/|$)/i.test(pathname))return 'Tools';
 if(/^\/(?:blog|articles|news|posts|changelog)(?:\/|$)/i.test(pathname))return 'Blog';
 if(/^\/(?:product|products|pricing|features|solutions)(?:\/|$)/i.test(pathname))return 'Products';
 return 'Pages';
}

function cleanMarkdownLabel(text,maxLen=200){
 return String(text||'').replace(/[\r\n[\]()]+/g,' ').replace(/\s+/g,' ').trim().slice(0,maxLen);
}

export function generateLlmsFromCrawl(rawInput){
 const input=llmsFromCrawlSchema.parse(rawInput);
 const rawPages=Array.isArray(input.crawl.pages)?input.crawl.pages:[];
 const seen=new Set();
 const candidates=[];

 for(const page of rawPages){
  if(!isHttp2xx(page?.status))continue;
  const robotsDirectives=`${page?.robotsMeta||''} ${page?.xRobotsTag||''}`;
  if(/\b(?:noindex|none)\b/i.test(robotsDirectives))continue;
  const parsed=normalizePageUrl(page?.finalUrl||page?.url);
  if(!parsed)continue;
  if(seen.has(parsed.href))continue;
  seen.add(parsed.href);
  candidates.push({page,parsed});
 }

 if(candidates.length===0){
  return {
   ok:false,
   siteTitle:input.siteTitle||'',
   includedCount:0,
   omittedCount:0,
   llmsTxt:'',
   llmsFullTxt:'',
   llmsTokens:0,
   fullTokens:0,
   audit:null,
   budget:null
  };
 }

 candidates.sort((a,b)=>{
  const prDiff=(Number(b.page?.pageRank??0))-(Number(a.page?.pageRank??0));
  if(Math.abs(prDiff)>1e-9)return prDiff;
  const depthDiff=(Number(a.page?.depth??99))-(Number(b.page?.depth??99));
  if(depthDiff!==0)return depthDiff;
  return (Number(b.page?.wordCount??0))-(Number(a.page?.wordCount??0));
 });

 const selected=candidates.slice(0,input.maxUrls);
 const rootCandidate=candidates.find(c=>c.parsed.pathname==='/')||selected[0];
 const origin=normalizePageUrl(input.crawl.summary?.origin)?.origin||rootCandidate.parsed.origin;
 const fallbackTitle=cleanMarkdownLabel(rootCandidate.page?.title||'',160)||rootCandidate.parsed.hostname;
 const siteTitle=(input.siteTitle||fallbackTitle).slice(0,160);
 const rawDesc=String(rootCandidate.page?.description||'').replace(/[\r\n]+/g,' ').trim();
 const summary=(input.summary||(rawDesc?rawDesc.slice(0,600):`Primary documentation and canonical pages for ${rootCandidate.parsed.hostname}.`)).slice(0,600);

 const bundlePages=selected.map(({page,parsed})=>{
  const h1Text=Array.isArray(page?.h1)?String(page.h1[0]||''):String(page?.h1||'');
  const title=cleanMarkdownLabel(page?.title||h1Text||parsed.pathname,200)||parsed.href;
  const desc=String(page?.description||'').replace(/[\r\n]+/g,' ').trim().slice(0,400);
  const mdLines=[`# ${title}`];
  if(h1Text&&h1Text.trim()&&h1Text.trim()!==title)mdLines.push('',`## ${cleanMarkdownLabel(h1Text,200)}`);
  if(desc)mdLines.push('',desc);
  if(page?.wordCount)mdLines.push('',`Word count: ${Number(page.wordCount)}`);
  return {
   url:parsed.href,
   title,
   section:classifyLlmsSection(parsed.pathname),
   ...(desc?{description:desc}:{}),
   markdown:mdLines.join('\n')
  };
 });

 const bundle=buildLlmsBundle({
  siteTitle,
  summary,
  maxFullTokens:input.maxFullTokens,
  pages:bundlePages
 });

 const audit=auditLlmsTxt({
  content:bundle.llmsTxt,
  ...(origin?{siteUrl:origin}:{})
 });
 const budget=auditLlmsBudget({
  llmsTxt:bundle.llmsTxt,
  targetContextTokens:Math.max(1000,Math.min(200000,input.maxFullTokens)),
  pages:bundlePages.map(p=>({url:p.url,markdown:p.markdown||p.description||p.title}))
 });

 return {
  ok:Boolean(bundle.ok&&audit.ok),
  siteTitle,
  includedCount:bundlePages.length,
  omittedCount:bundle.omittedUrls?.length??0,
  llmsTxt:bundle.llmsTxt,
  llmsFullTxt:bundle.llmsFullTxt,
  llmsTokens:estimateTokens(bundle.llmsTxt),
  fullTokens:estimateTokens(bundle.llmsFullTxt),
  audit,
  budget
 };
}

const unsafeDirectiveRe=/[\x00-\x1f\x7f\s"'`;{}\$\\]/;

function isValidRawRedirectSource(rawFrom){
 if(typeof rawFrom!=='string'||rawFrom.length===0||rawFrom.length>2048||unsafeDirectiveRe.test(rawFrom))return false;
 if(rawFrom.startsWith('//'))return false;
 return rawFrom.startsWith('/')||/^https?:\/\//i.test(rawFrom);
}

function isValidRawRedirectTarget(rawTo){
 return typeof rawTo==='string'&&rawTo.length>0&&rawTo.length<=2048&&!unsafeDirectiveRe.test(rawTo)&&/^https?:\/\//i.test(rawTo);
}

function isSafeRedirectPath(rawPath){
 return typeof rawPath==='string'&&rawPath.startsWith('/')&&!rawPath.startsWith('//')&&rawPath.length<=2048&&!unsafeDirectiveRe.test(rawPath);
}

function isSafeRedirectTarget(rawTarget){
 if(typeof rawTarget!=='string'||rawTarget.length>2048||unsafeDirectiveRe.test(rawTarget))return false;
 try{
  const parsed=new URL(rawTarget);
  return parsed.protocol==='http:'||parsed.protocol==='https:';
 }catch{
  return false;
 }
}

function escapeRegexLiteral(text){
 return String(text||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
}

function normalizeSourcePath(rawUrl,fallbackOrigin=null){
 try{
  const parsed=rawUrl.startsWith('/')&&fallbackOrigin?new URL(rawUrl,fallbackOrigin):new URL(rawUrl);
  if(parsed.protocol!=='http:'&&parsed.protocol!=='https:')return null;
  return {
   origin:parsed.origin,
   path:`${parsed.pathname}${parsed.search}`
  };
 }catch{
  return null;
 }
}

export function generateRedirectPatches(rawInput){
 const input=redirectPatchesSchema.parse(rawInput);
 const rawPairs=[];

 const crawlOrigin=normalizePageUrl(input.crawl?.summary?.origin)?.origin||null;
 for(const r of input.redirects||[]){
  rawPairs.push({from:r.from,to:r.to,status:r.status,hops:1});
 }

 const chainSources=[
  ...(input.redirectChains||[]),
  ...(input.crawl?.profile?.redirectChains||[])
 ];
 for(const entry of chainSources){
  if(!entry?.url||!entry?.finalUrl)continue;
  const hops=Array.isArray(entry.chain)?entry.chain:[];
  rawPairs.push({from:entry.url,to:entry.finalUrl,status:301,hops:Math.max(1,hops.length)});
  for(const hop of hops){
   if(hop?.url&&hop.url!==entry.finalUrl){
    rawPairs.push({from:hop.url,to:entry.finalUrl,status:301,hops:Math.max(1,hops.length)});
   }
  }
 }

 for(const page of input.crawl?.pages||[]){
  const hops=Array.isArray(page?.redirectChain)?page.redirectChain:[];
  if(hops.length===0)continue;
  const target=page.finalUrl||hops[hops.length-1]?.location;
  if(!target)continue;
  if(page.url)rawPairs.push({from:page.url,to:target,status:301,hops:hops.length});
  for(const hop of hops){
   if(hop?.url&&hop.url!==target){
    rawPairs.push({from:hop.url,to:target,status:301,hops:hops.length});
   }
  }
 }

 const deduped=new Map();
 let collapsedHops=0;
 let skippedUnsafe=0;

 for(const pair of rawPairs){
  if(!isValidRawRedirectTarget(pair.to)||!isValidRawRedirectSource(pair.from)){
   skippedUnsafe+=1;
   continue;
  }
  const targetParsed=normalizePageUrl(pair.to);
  if(!targetParsed||!isSafeRedirectTarget(targetParsed.href)){
   skippedUnsafe+=1;
   continue;
  }
  const sourceParsed=normalizeSourcePath(pair.from,targetParsed.origin||crawlOrigin);
  if(!sourceParsed||!isSafeRedirectPath(sourceParsed.path)){
   skippedUnsafe+=1;
   continue;
  }
  const targetPath=`${targetParsed.pathname}${targetParsed.search}`;
  if(sourceParsed.origin===targetParsed.origin&&sourceParsed.path===targetPath){
   continue;
  }
  if(!deduped.has(sourceParsed.path)){
   deduped.set(sourceParsed.path,{
    fromPath:sourceParsed.path,
    toUrl:targetParsed.href,
    status:pair.status||301,
    hops:pair.hops||1
   });
   if((pair.hops||1)>1)collapsedHops+=1;
  }
 }

 const rules=[...deduped.values()];
 if(rules.length===0){
  return {
   ok:true,
   ruleCount:0,
   collapsedHops,
   skippedUnsafe,
   rules:[],
   nginx:'',
   htaccess:'',
   wordpressRedirection:JSON.stringify({redirects:[]},null,2)
  };
 }

 const rulesByStatus=new Map();
 for(const r of rules){
  const code=Number(r.status||301);
  if(!rulesByStatus.has(code))rulesByStatus.set(code,[]);
  rulesByStatus.get(code).push(r);
 }
 const sortedStatuses=[...rulesByStatus.keys()].sort((a,b)=>a-b);
 const nginxMaps=[];
 const nginxIfs=[];
 if(sortedStatuses.length===1){
  const code=sortedStatuses[0];
  const entries=rulesByStatus.get(code).map(r=>` '${r.fromPath}' '${r.toUrl}';`).join('\n');
  nginxMaps.push(`map $request_uri $reproleaf_redirect {\n default "";\n${entries}\n}`);
  nginxIfs.push(` if ($reproleaf_redirect != "") {\n  return ${code} $reproleaf_redirect;\n }`);
 }else{
  for(const code of sortedStatuses){
   const varName=`$reproleaf_redirect_${code}`;
   const entries=rulesByStatus.get(code).map(r=>` '${r.fromPath}' '${r.toUrl}';`).join('\n');
   nginxMaps.push(`map $request_uri ${varName} {\n default "";\n${entries}\n}`);
   nginxIfs.push(` if (${varName} != "") {\n  return ${code} ${varName};\n }`);
  }
 }
 const nginx=[...nginxMaps,`server {\n${nginxIfs.join('\n')}\n}`].join('\n\n')+'\n';

 const htaccessLines=['RewriteEngine On'];
 for(const r of rules){
  const qIdx=r.fromPath.indexOf('?');
  const rawPath=qIdx===-1?r.fromPath:r.fromPath.slice(0,qIdx);
  const rawQuery=qIdx===-1?'':r.fromPath.slice(qIdx+1);
  const strippedPath=rawPath.replace(/^\/+/,'');
  const pattern=strippedPath?`^${escapeRegexLiteral(strippedPath)}/?$`:'^$';
  if(rawQuery){
   htaccessLines.push(`RewriteCond %{QUERY_STRING} ^${escapeRegexLiteral(rawQuery)}$ [NC]`);
   htaccessLines.push(`RewriteRule ${pattern} ${r.toUrl} [R=${r.status},L,QSD]`);
  }else{
   htaccessLines.push(`RewriteRule ${pattern} ${r.toUrl} [R=${r.status},L]`);
  }
 }
 const htaccess=htaccessLines.join('\n')+'\n';

 const wordpressRedirection=JSON.stringify({
  redirects:rules.map(r=>({
   url:r.fromPath,
   action_type:'url',
   action_code:r.status,
   action_data:{url:r.toUrl},
   match_type:'url',
   regex:false
  }))
 },null,2);

 return {
  ok:true,
  ruleCount:rules.length,
  collapsedHops,
  skippedUnsafe,
  rules,
  nginx,
  htaccess,
  wordpressRedirection
 };
}

export function serializeJsonLdScript(jsonLdObj){
 const safeJson=JSON.stringify(jsonLdObj,null,2)
  .replace(/</g,'\\u003c')
  .replace(/>/g,'\\u003e')
  .replace(/&/g,'\\u0026')
  .replace(/\u2028/g,'\\u2028')
  .replace(/\u2029/g,'\\u2029');
 return `<script type="application/ld+json">\n${safeJson}\n</script>`;
}

function safeDecodeSegment(seg){
 try{return decodeURIComponent(seg);}catch{return seg;}
}

function buildBreadcrumbEntity(parsedUrl,rootName){
 const origin=parsedUrl.origin;
 const segments=parsedUrl.pathname.split('/').filter(Boolean);
 const itemListElement=[
  {
   '@type':'ListItem',
   position:1,
   name:rootName,
   item:`${origin}/`
  }
 ];
 let accPath='';
 segments.forEach((seg,idx)=>{
  accPath+=`/${seg}`;
  const label=safeDecodeSegment(seg).replace(/[-_]+/g,' ').trim()||seg;
  itemListElement.push({
   '@type':'ListItem',
   position:idx+2,
   name:label.slice(0,120),
   item:`${origin}${accPath}`
  });
 });
 return {
  '@type':'BreadcrumbList',
  itemListElement
 };
}

function buildStubForPage({url,title,description,h1,type,siteName,authorName,datePublished,faqs}){
 const parsed=new URL(url);
 const origin=parsed.origin;
 const cleanTitle=String(title||h1||parsed.hostname).trim()||parsed.hostname;
 const cleanDesc=String(description||'').trim();
 const resolvedSiteName=String(siteName||parsed.hostname).trim();
 const isRoot=parsed.pathname==='/'||/^\/[a-z]{2}\/?$/i.test(parsed.pathname);
 const isArticlePath=/^\/(?:[a-z]{2}\/)?(?:blog|article|articles|guide|guides|news|posts|case|cases)(?:\/|$)/i.test(parsed.pathname);

 const resolvedType=type==='auto'
  ?(Array.isArray(faqs)&&faqs.length>0?'FAQPage':(isRoot?'Organization':(isArticlePath?'Article':'BreadcrumbList')))
  :type;

 const graph=[];
 const types=[];

 if(resolvedType==='FAQPage'){
  const faqList=Array.isArray(faqs)&&faqs.length>0?faqs:[{question:`What is ${cleanTitle}?`,answer:cleanDesc||`Summary information for ${cleanTitle}.`}];
  graph.push({
   '@type':'FAQPage',
   mainEntity:faqList.map(item=>({
    '@type':'Question',
    name:item.question,
    acceptedAnswer:{
     '@type':'Answer',
     text:item.answer
    }
   }))
  });
  types.push('FAQPage');
 }else if(resolvedType==='Organization'){
  graph.push({
   '@type':'Organization',
   name:resolvedSiteName,
   url:`${origin}/`
  });
  graph.push({
   '@type':'WebSite',
   name:resolvedSiteName,
   url:`${origin}/`,
   ...(cleanDesc?{description:cleanDesc}:{})
  });
  types.push('Organization','WebSite');
 }else if(resolvedType==='Article'){
  graph.push({
   '@type':'Article',
   headline:cleanTitle.slice(0,110),
   url:parsed.href,
   ...(cleanDesc?{description:cleanDesc}:{}),
   author:{
    '@type':'Person',
    name:String(authorName||resolvedSiteName).trim()
   },
   publisher:{
    '@type':'Organization',
    name:resolvedSiteName,
    url:`${origin}/`
   },
   ...(datePublished?{datePublished}:{})
  });
  graph.push(buildBreadcrumbEntity(parsed,resolvedSiteName));
  types.push('Article','BreadcrumbList');
 }else{
  graph.push({
   '@type':'WebPage',
   name:cleanTitle,
   url:parsed.href,
   ...(cleanDesc?{description:cleanDesc}:{})
  });
  graph.push(buildBreadcrumbEntity(parsed,resolvedSiteName));
  types.push('WebPage','BreadcrumbList');
 }

 const jsonLd=graph.length===1
  ?{'@context':'https://schema.org',...graph[0]}
  :{'@context':'https://schema.org','@graph':graph};

 return {
  url:parsed.href,
  types,
  jsonLd,
  scriptTag:serializeJsonLdScript(jsonLd)
 };
}

export function generateSchemaStubs(rawInput){
 const input=schemaStubsSchema.parse(rawInput);
 const stubs=[];

 if(input.url){
  stubs.push(buildStubForPage({
   url:input.url,
   title:input.title,
   description:input.description,
   h1:input.h1,
   type:input.type,
   siteName:input.siteName,
   authorName:input.authorName,
   datePublished:input.datePublished,
   faqs:input.faqs
  }));
 }else if(input.crawl?.pages?.length){
  const seen=new Set();
  const candidates=input.crawl.pages
   .filter(p=>isHttp2xx(p?.status))
   .map(p=>({page:p,parsed:normalizePageUrl(p?.finalUrl||p?.url)}))
   .filter(x=>x.parsed&&!seen.has(x.parsed.href)&&(seen.add(x.parsed.href),true))
   .sort((a,b)=>(Number(a.page?.depth??99)-Number(b.page?.depth??99))||(Number(b.page?.pageRank??0)-Number(a.page?.pageRank??0)))
   .slice(0,input.maxPages);

  const rootCandidate=candidates.find(c=>c.parsed.pathname==='/')||candidates[0];
  const inferredSiteName=input.siteName||String(rootCandidate?.page?.title||rootCandidate?.parsed.hostname||'').trim();

  for(const {page,parsed} of candidates){
   const h1Text=Array.isArray(page?.h1)?String(page.h1[0]||''):String(page?.h1||'');
   stubs.push(buildStubForPage({
    url:parsed.href,
    title:page?.title,
    description:page?.description,
    h1:h1Text,
    type:input.type,
    siteName:inferredSiteName,
    authorName:input.authorName,
    datePublished:input.datePublished,
    faqs:input.faqs
   }));
  }
 }else{
  throw Error('Provide either url or crawl pages to generateSchemaStubs.');
 }

 return {
  ok:true,
  stubCount:stubs.length,
  stubs
 };
}

export function buildAllPatchesFromCrawl(crawl,{maxUrls=80,maxFullTokens=32000,maxSchemaPages=10}={}){
 const safeCrawl=crawl&&typeof crawl==='object'?crawl:{pages:[]};
 const pages=Array.isArray(safeCrawl.pages)?safeCrawl.pages:[];
 const llms=generateLlmsFromCrawl({crawl:{...safeCrawl,pages},maxUrls,maxFullTokens});
 const redirects=generateRedirectPatches({crawl:safeCrawl});
 const schema=pages.some(p=>isHttp2xx(p?.status))
  ?generateSchemaStubs({crawl:{pages},maxPages:maxSchemaPages})
  :{ok:true,stubCount:0,stubs:[]};
 return {llms,redirects,schema};
}
