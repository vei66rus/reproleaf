import {z} from 'zod';
import {analyzeSerpGap} from './serp-gap-analyzer.mjs';
import {generateContentBrief} from './content-brief-generator.mjs';
import {csvCell} from './csv-export.mjs';
import {collectKeywordSuggestTree} from './keyword-suggest.mjs';
import {assertSafePublicUrl,safeFetchPage} from './network-guard.mjs';
import {auditRedirectTraces,generateRedirectPlan} from './redirect-audit.mjs';

const REDIRECT_STATUSES=new Set([301,302,303,307,308]);

const TRANSACTIONAL_RE=/(?:^|[\s-])(?:buy|price|pricing|cost|hire|agency|order|download|template|coupon|discount|service|quote|купить|цена|стоимость|заказать|услуги|агентство|скачать|шаблон|тариф)(?:$|[\s-])/iu;
const COMMERCIAL_RE=/(?:^|[\s-])(?:best|top|vs|versus|review|compare|comparison|alternative|tool|software|platform|лучший|лучшие|топ|сравнение|отзывы|аналоги|сервис|инструмент|или)(?:$|[\s-])/iu;
const INFORMATIONAL_RE=/(?:^|[\s-])(?:how|what|why|when|where|who|guide|tutorial|checklist|example|meaning|definition|fix|error|как|что|почему|когда|где|гайд|инструкция|чек-лист|пример|ошибка|исправить)(?:$|[\s-])/iu;
const QUESTION_START_RE=/^(?:how|what|why|when|where|who|which|can|does|is|are|как|что|почему|зачем|когда|где|какой|можно ли)\b/iu;

const CLUSTER_STOPWORDS=new Set([
 'the','and','for','with','how','what','why','when','where','who','best','top','free','vs','into','from','that','this','your','are','can',
 'для','как','что','почему','когда','где','или','при','без','это','все','под','про','лучший','лучшие','топ','бесплатно'
]);

export function classifyKeywordIntent(keyword){
 const text=String(keyword||'').trim();
 if(!text)return 'navigational';
 if(TRANSACTIONAL_RE.test(text))return 'transactional';
 if(COMMERCIAL_RE.test(text))return 'commercial';
 if(INFORMATIONAL_RE.test(text)||text.includes('?'))return 'informational';
 return 'navigational';
}

function extractClusterLabel(keyword,seedTokens){
 const words=(String(keyword||'').toLowerCase().match(/[\p{L}\p{N}-]{3,}/gu)||[])
  .filter(w=>!CLUSTER_STOPWORDS.has(w)&&!seedTokens.has(w));
 return words[0]||'core';
}

export const keywordStudioSchema=z.object({
 seed:z.string().trim().min(1).max(160),
 provider:z.enum(['google','yandex']).default('google'),
 locale:z.enum(['ru','en']).default('en'),
 mode:z.enum(['questions','alphabet','both']).default('both'),
 maxRequests:z.number().int().min(1).max(50).default(24),
 useCache:z.boolean().default(true)
}).strict();

export async function runKeywordResearchStudio(rawInput,{db=null,fetchImpl=fetch,waitImpl}={}){
 const input=keywordStudioSchema.parse(rawInput);
 const rawResult=await collectKeywordSuggestTree(
  {
   seed:input.seed,
   provider:input.provider,
   locale:input.locale,
   mode:input.mode,
   allowNetwork:true,
   maxRequests:input.maxRequests,
   delayMs:waitImpl?0:120,
   useCache:input.useCache
  },
  {
   db,
   fetchImpl,
   ...(waitImpl?{waitImpl}:{})
  }
 );

 const seedTokens=new Set((input.seed.toLowerCase().match(/[\p{L}\p{N}-]{3,}/gu)||[]));
 const clusterCounts=new Map();
 const keywords=(rawResult.keywords||[]).map(item=>{
  const kw=String(item.keyword||'').trim();
  const intent=classifyKeywordIntent(kw);
  const wordCount=kw?kw.split(/\s+/).filter(Boolean).length:0;
  const isQuestion=QUESTION_START_RE.test(kw)||kw.includes('?');
  const isLongTail=wordCount>=4;
  const cluster=extractClusterLabel(kw,seedTokens);
  clusterCounts.set(cluster,(clusterCounts.get(cluster)||0)+1);
  return {
   keyword:kw,
   modifier:(item.sources||[])[0]||'seed',
   sources:item.sources||[],
   queriesMatched:Number(item.queriesMatched||1),
   intent,
   wordCount,
   isQuestion,
   isLongTail,
   cluster
  };
 });

 const clusters=[...clusterCounts.entries()]
  .sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
  .slice(0,15)
  .map(([term,count])=>({term,count}));

 const summary={
  seed:input.seed,
  provider:input.provider,
  locale:input.locale,
  total:keywords.length,
  questions:keywords.filter(k=>k.isQuestion).length,
  commercial:keywords.filter(k=>k.intent==='commercial').length,
  transactional:keywords.filter(k=>k.intent==='transactional').length,
  informational:keywords.filter(k=>k.intent==='informational').length,
  navigational:keywords.filter(k=>k.intent==='navigational').length,
  longTail:keywords.filter(k=>k.isLongTail).length,
  clustersCount:clusters.length,
  cacheHits:rawResult.summary?.cacheHits??0,
  networkRequests:rawResult.summary?.networkRequests??0,
  errorCount:rawResult.summary?.errorCount??0
 };

 const csvHeader=['keyword','intent','cluster','word_count','question','long_tail','modifier','queries_matched'];
 const csvRows=keywords.map(k=>[
  k.keyword,
  k.intent,
  k.cluster,
  k.wordCount,
  k.isQuestion?'yes':'no',
  k.isLongTail?'yes':'no',
  k.modifier,
  k.queriesMatched
 ]);
 const csv=[csvHeader,...csvRows].map(r=>r.map(csvCell).join(',')).join('\n')+'\n';

 return {
  ok:Boolean(rawResult.ok),
  summary,
  clusters,
  keywords,
  errors:rawResult.errors||[],
  csv
 };
}

export const competitorGapStudioSchema=z.object({
 primaryQuery:z.string().trim().min(2).max(200),
 targetUrl:z.string().trim().max(2048).optional().or(z.literal('')),
 competitorUrls:z.array(z.string().trim().min(1).max(2048)).min(1).max(10),
 locale:z.enum(['en','ru']).default('en')
}).strict();

async function fetchPublicHtmlProfile(url,runtime){
 try{
  await assertSafePublicUrl(url,{...(runtime.lookupAll?{lookupAll:runtime.lookupAll}:{})});
  const res=await safeFetchPage(url,{
   fetchImpl:runtime.fetchImpl,
   lookupAll:runtime.lookupAll,
   timeoutMs:10000,
   maxBytes:1572864,
   maxRedirects:3
  });
  const ok=res.status>=200&&res.status<400&&Boolean((res.text||'').trim());
  return {
   url:res.finalUrl||url,
   inputUrl:url,
   ok,
   status:res.status,
   ttfbMs:res.ttfbMs??null,
   html:ok?res.text.slice(0,1048576):'',
   error:ok?null:`HTTP ${res.status}`
  };
 }catch(err){
  return {
   url,
   inputUrl:url,
   ok:false,
   status:0,
   ttfbMs:null,
   html:'',
   error:String(err?.message||'Fetch failed')
  };
 }
}

export async function runLiveCompetitorGapStudio(rawInput,{fetchImpl=fetch,lookupAll}={}){
 const input=competitorGapStudioSchema.parse(rawInput);
 const cleanTargetUrl=input.targetUrl?input.targetUrl.trim():'';
 const seen=new Set();
 const competitorUrls=[];
 for(const raw of input.competitorUrls){
  let u;
  try{
   u=await assertSafePublicUrl(raw,{...(lookupAll?{lookupAll}:{})});
  }catch(err){
   throw Error(`Invalid competitor URL "${raw}": ${err.message}`);
  }
  if(!seen.has(u.href)){
   seen.add(u.href);
   competitorUrls.push(u.href);
  }
 }
 if(competitorUrls.length===0){
  throw Error('Provide at least one valid public HTTP(S) competitor URL.');
 }
 let verifiedTargetUrl='';
 if(cleanTargetUrl){
  const tu=await assertSafePublicUrl(cleanTargetUrl,{...(lookupAll?{lookupAll}:{})});
  verifiedTargetUrl=tu.href;
 }

 const queue=verifiedTargetUrl?[verifiedTargetUrl,...competitorUrls]:[...competitorUrls];
 const fetchedAll=new Array(queue.length);
 let cursor=0;
 const worker=async()=>{
  while(true){
   const idx=cursor;
   cursor+=1;
   if(idx>=queue.length)return;
   fetchedAll[idx]=await fetchPublicHtmlProfile(queue[idx],{fetchImpl,lookupAll});
  }
 };
 await Promise.all(Array.from({length:Math.min(4,queue.length)},()=>worker()));

 const targetFetched=verifiedTargetUrl?fetchedAll[0]:null;
 const compFetched=verifiedTargetUrl?fetchedAll.slice(1):fetchedAll;
 const okCompetitors=compFetched.filter(item=>item.ok);

 if(okCompetitors.length===0){
  return {
   ok:false,
   error:'No competitor URLs returned readable HTML.',
   primaryQuery:input.primaryQuery,
   targetUrl:verifiedTargetUrl||null,
   locale:input.locale,
   fetched:fetchedAll.map(({html,...meta})=>meta),
   summary:null,
   competitors:[],
   target:null,
   topTerms:[],
   targetGaps:[],
   brief:null,
   briefMarkdown:''
  };
 }

 const gap=analyzeSerpGap({
  ...(targetFetched?.ok?{target:{url:targetFetched.url,html:targetFetched.html}}:{}),
  competitors:okCompetitors.map((c,i)=>({
   url:c.url,
   position:i+1,
   html:c.html
  })),
  locale:input.locale
 });

 const medianWordsRaw=gap.benchmarks?.words?.median;
 const medianH2Raw=gap.benchmarks?.medianH2Count;
 const compactGap={
  ...(typeof medianWordsRaw==='number'&&medianWordsRaw>=50?{
   minWordCount:Math.max(50,Math.min(50000,Math.round(medianWordsRaw*0.75))),
   targetWordCount:Math.max(100,Math.min(50000,Math.round(medianWordsRaw)))
  }:{}),
  ...(typeof medianH2Raw==='number'&&medianH2Raw>=1?{
   medianH2Count:Math.max(1,Math.min(100,Math.round(medianH2Raw)))
  }:{}),
  requiredTerms:(gap.benchmarks?.topSharedTerms||[]).slice(0,30).map(t=>t.term),
  recommendedSchemaTypes:(gap.benchmarks?.recommendedSchemaTypes||[]).slice(0,20).map(s=>s.type),
  needsTable:(gap.benchmarks?.adoption?.tableRatio??0)>=0.5,
  needsFaq:(gap.benchmarks?.adoption?.faqRatio??0)>=0.5,
  needsPricing:(gap.benchmarks?.adoption?.pricingRatio??0)>=0.5,
  competitorHeadings:(gap.benchmarks?.recurringHeadings||[]).slice(0,30).map(h=>h?.heading).filter(Boolean)
 };

 const briefOut=generateContentBrief({
  primaryQuery:input.primaryQuery,
  ...(verifiedTargetUrl?{targetUrl:verifiedTargetUrl}:{}),
  locale:input.locale,
  serpGap:compactGap
 });

 return {
  ok:true,
  primaryQuery:input.primaryQuery,
  targetUrl:verifiedTargetUrl||null,
  locale:input.locale,
  fetched:fetchedAll.map(({html,...meta})=>meta),
  summary:{
   competitorsFetched:okCompetitors.length,
   competitorsTotal:compFetched.length,
   medianWords:gap.benchmarks?.words?.median??null,
   targetWords:gap.targetComparison?.wordCount??null,
   medianH2Count:gap.benchmarks?.medianH2Count??null,
   adoption:gap.benchmarks?.adoption||{tableRatio:null,faqRatio:null,pricingRatio:null},
   recommendedSchemaTypes:gap.benchmarks?.recommendedSchemaTypes||[],
   recurringHeadings:gap.benchmarks?.recurringHeadings||[]
  },
  competitors:gap.competitors,
  target:gap.targetComparison,
  topTerms:gap.benchmarks?.topSharedTerms||[],
  targetGaps:gap.findings||[],
  brief:briefOut.brief,
  briefMarkdown:briefOut.markdown
 };
}

export const bulkRedirectStudioSchema=z.object({
 urls:z.array(z.string().trim().min(1).max(2048)).min(1).max(50),
 maxHops:z.number().int().min(1).max(12).default(8),
 timeoutMs:z.number().int().min(1000).max(15000).default(8000),
 planFormat:z.enum(['nginx','apache-root','cloudflare']).default('nginx'),
 planStatus:z.union([z.literal(301),z.literal(308)]).default(301)
}).strict();

async function traceSingleUrl(startUrl,opts,runtime){
 const hops=[];
 const hopTimings=[];
 const visited=new Set();
 let current=startUrl;
 let error=null;

 for(let step=0;step<opts.maxHops;step+=1){
  try{
   const validated=await assertSafePublicUrl(current,{...(runtime.lookupAll?{lookupAll:runtime.lookupAll}:{})});
   current=validated.href;
  }catch(err){
   error=String(err?.message||'Unsafe redirect target');
   break;
  }
  const t0=Date.now();
  try{
   const res=await runtime.fetchImpl(current,{
    method:'GET',
    redirect:'manual',
    signal:AbortSignal.timeout(opts.timeoutMs)
   });
   const ttfbMs=Date.now()-t0;
   try{await res.body?.cancel?.();}catch{}
   const locationHeader=res.headers.get('location');
   let resolvedLocation;
   if(locationHeader){
    try{
     resolvedLocation=new URL(locationHeader,current).href;
    }catch{
     resolvedLocation=locationHeader;
    }
   }
   hops.push({
    url:current,
    status:res.status,
    ...(resolvedLocation?{location:resolvedLocation}:{})
   });
   hopTimings.push(ttfbMs);
   visited.add(current);
   if(!REDIRECT_STATUSES.has(res.status)||!resolvedLocation)break;
   if(visited.has(resolvedLocation))break;
   current=resolvedLocation;
  }catch(err){
   error=String(err?.message||'Request failed');
   break;
  }
 }

 return {
  startUrl,
  hops,
  totalTtfbMs:hopTimings.reduce((a,b)=>a+b,0),
  error
 };
}

export async function runBulkRedirectAuditStudio(rawInput,{fetchImpl=fetch,lookupAll}={}){
 const input=bulkRedirectStudioSchema.parse(rawInput);
 const uniqueUrls=[...new Set(input.urls.map(u=>u.trim()).filter(Boolean))].slice(0,50);
 const traced=new Array(uniqueUrls.length);
 let cursor=0;

 const worker=async()=>{
  while(true){
   const idx=cursor;
   cursor+=1;
   if(idx>=uniqueUrls.length)return;
   traced[idx]=await traceSingleUrl(uniqueUrls[idx],input,{fetchImpl,lookupAll});
  }
 };
 await Promise.all(Array.from({length:Math.min(6,uniqueUrls.length)},()=>worker()));

 const validTraces=traced.filter(t=>t.hops.length>0).map(t=>({startUrl:t.startUrl,hops:t.hops}));
 const audit=validTraces.length>0
  ?auditRedirectTraces({traces:validTraces})
  :{ok:false,summary:{totalTraces:0,errors:traced.length,warnings:0,chains:0,loops:0,brokenTargets:0,temporaryRedirects:0,incompleteTraces:0,inconsistentTraces:0,terminalTraces:0},traces:[],findings:[]};

 const auditByStart=new Map();
 for(const item of audit.traces||[]){
  auditByStart.set(item.startUrl,item);
 }

 const rows=traced.map(item=>{
  const sum=auditByStart.get(item.startUrl);
  const statuses=item.hops.map(h=>h.status);
  const chainText=statuses.length?statuses.join(' -> '):(item.error?'ERROR':'-');
  const lastHop=item.hops.at(-1);
  return {
   startUrl:item.startUrl,
   hopCount:item.hops.length,
   redirectCount:sum?.redirectCount??0,
   finalStatus:sum?.finalStatus??lastHop?.status??null,
   finalUrl:sum?.finalUrl??lastHop?.url??null,
   completion:item.error?'error':(sum?.completion||'partial'),
   hasLoop:Boolean(sum?.hasLoop),
   totalTtfbMs:item.totalTtfbMs,
   chainText,
   hops:item.hops,
   error:item.error
  };
 });

 let fixRulesText='# No same-origin permanent multi-hop chains (301/308) needing collapse.';
 let generatedRulesCount=0;
 if(validTraces.length>0){
  const planFormatForCore=input.planFormat==='cloudflare'?'nginx':input.planFormat;
  const plan=generateRedirectPlan({traces:validTraces},{format:planFormatForCore,status:input.planStatus});
  generatedRulesCount=plan.rules.length;
  if(plan.rules.length>0){
   if(input.planFormat==='cloudflare'){
    fixRulesText=plan.rules.map(r=>`${r.sourcePath}  ${r.targetUrl}  ${input.planStatus}`).join('\n')+'\n';
   }else{
    fixRulesText=plan.text;
   }
  }
 }

 const csvHeader=['start_url','hop_count','redirects','final_status','final_url','total_ttfb_ms','completion','chain','error'];
 const csvRows=rows.map(r=>[
  r.startUrl,
  r.hopCount,
  r.redirectCount,
  r.finalStatus??'',
  r.finalUrl||'',
  r.totalTtfbMs,
  r.completion,
  r.chainText,
  r.error||''
 ]);
 const csv=[csvHeader,...csvRows].map(r=>r.map(csvCell).join(',')).join('\n')+'\n';

 return {
  ok:Boolean(audit.ok)&&rows.every(r=>!r.error),
  summary:{
   totalUrls:rows.length,
   tracedOk:rows.filter(r=>!r.error&&r.finalStatus!==null&&r.finalStatus<400).length,
   chains:audit.summary?.chains??0,
   loops:audit.summary?.loops??0,
   brokenTargets:audit.summary?.brokenTargets??0,
   temporaryRedirects:audit.summary?.temporaryRedirects??0,
   errors:rows.filter(r=>Boolean(r.error)).length,
   generatedRules:generatedRulesCount
  },
  rows,
  findings:audit.findings||[],
  fixRulesText,
  planFormat:input.planFormat,
  planStatus:input.planStatus,
  csv
 };
}

export function buildStudioApiCatalog(origin='http://127.0.0.1:4180'){
 const base=String(origin||'http://127.0.0.1:4180').replace(/\/+$/,'');
 const endpoints=[
  {
   id:'keywords',
   method:'POST',
   path:'/api/studio/keywords',
   title:'Keyword & Intent Autocomplete Tree',
   description:'Collects Google or Yandex live suggestions, classifies search intent (transactional, commercial, informational, navigational), clusters stems, and caches in SQLite.',
   body:{seed:'technical seo audit',provider:'google',locale:'en',mode:'both',maxRequests:20,useCache:true}
  },
  {
   id:'competitor-gap',
   method:'POST',
   path:'/api/studio/competitor-gap',
   title:'Live Competitor SERP Gap & Brief',
   description:'Fetches competitor URLs in parallel (SSRF guarded), extracts word count, H2 outline, JSON-LD types, tables/FAQ/pricing, shared terms, and compiles a Markdown Content Brief.',
   body:{primaryQuery:'technical seo audit',targetUrl:'https://example.com/seo',competitorUrls:['https://ahrefs.com/blog/technical-seo/','https://moz.com/learn/seo/technical-seo'],locale:'en'}
  },
  {
   id:'redirects',
   method:'POST',
   path:'/api/studio/redirects',
   title:'Bulk Redirect Chain Tracer & Fix Rules',
   description:'Traces multi-hop redirect chains hop-by-hop with SSRF guards, flags 302s/loops/404s, and emits copy-ready Nginx, Apache .htaccess, or Cloudflare _redirects rules.',
   body:{urls:['https://example.com/old-path','https://example.com/legacy'],maxHops:8,planFormat:'nginx',planStatus:301}
  },
  {
   id:'audit-start',
   method:'POST',
   path:'/api/audit/start',
   title:'Full Site Crawl (Up to 25,000 URLs)',
   description:'Starts a background SQLite WAL crawl with PageRank, link architecture, AI/GEO /llms.txt scoring, and optional Playwright JS rendering.',
   body:{startUrl:'https://example.com',maxPages:100,checkOutlinks:false,renderJs:false}
  },
  {
   id:'snapshots',
   method:'GET',
   path:'/api/snapshots',
   title:'List Stored Crawl Snapshots & Trends',
   description:'Returns saved site projects, historical scores, and snapshot IDs for programmatic monitoring and before/after diffs.',
   body:null
  },
  {
   id:'watch',
   method:'GET',
   path:'/api/watch/monitors',
   title:'List 24/7 Watch Monitors',
   description:'Returns active scheduled monitors tracking robots.txt, /llms.txt, canonicals, noindex regressions, and TTFB spikes.',
   body:null
  }
 ];

 return {
  origin:base,
  endpoints:endpoints.map(ep=>({
   ...ep,
   curl:ep.method==='GET'
    ?`curl -s "${base}${ep.path}"`
    :`curl -s -X POST "${base}${ep.path}" -H "Content-Type: application/json" -H "X-Reproleaf-UI: 1" -d '${JSON.stringify(ep.body)}'`
  }))
 };
}
