import {z} from 'zod';

export const dataForSeoByokSchema=z.object({
 action:z.enum(['volumes','serp']),
 keywords:z.array(z.string().min(1).max(200)).min(1).max(20),
 locationCode:z.number().int().min(1000).max(99999).default(2840),
 languageCode:z.string().min(2).max(10).default('en'),
 login:z.string().min(1).optional(),
 password:z.string().min(1).optional(),
 allowNetwork:z.literal(true),
 timeoutMs:z.number().int().min(1000).max(60000).default(30000)
}).strict();

function ensureSerpCacheTable(db){
 db.exec(`
  CREATE TABLE IF NOT EXISTS byok_serp_cache (
   cache_key TEXT PRIMARY KEY,
   action TEXT NOT NULL,
   keyword TEXT NOT NULL,
   location_code INTEGER NOT NULL,
   language_code TEXT NOT NULL,
   payload_json TEXT NOT NULL,
   fetched_at TEXT NOT NULL
  );
 `);
}

export function extractSerpFeaturesSummary(serpTask){
 const result=serpTask?.result?.[0];
 if(!result)return null;
 const items=Array.isArray(result.items)?result.items:[];
 const organic=items
  .filter(it=>it.type==='organic')
  .slice(0,10)
  .map(it=>({
   rank:it.rank_absolute??it.rank_group??null,
   domain:it.domain||null,
   url:it.url||null,
   title:it.title||''
  }));

 const hasAiOverview=items.some(it=>it.type==='ai_overview')||(Array.isArray(result.item_types)&&result.item_types.includes('ai_overview'));
 const hasFeaturedSnippet=items.some(it=>it.type==='featured_snippet')||(Array.isArray(result.item_types)&&result.item_types.includes('featured_snippet'));

 return {
  keyword:result.keyword||'',
  locationCode:result.location_code||null,
  languageCode:result.language_code||null,
  seResultsCount:result.se_results_count??null,
  hasAiOverview:Boolean(hasAiOverview),
  hasFeaturedSnippet:Boolean(hasFeaturedSnippet),
  top10:organic
 };
}

export async function runDataForSeoByok(rawInput,{fetchImpl=fetch,db=null}={}){
 const input=dataForSeoByokSchema.parse(rawInput);
 const login=input.login||process.env.DATAFORSEO_LOGIN;
 const password=input.password||process.env.DATAFORSEO_PASSWORD;
 if(!login||!password){
  throw Error('DataForSEO BYOK credentials required. Pass login/password or set DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD.');
 }
 const auth='Basic '+Buffer.from(`${login}:${password}`).toString('base64');

 if(db)ensureSerpCacheTable(db);

 if(input.action==='volumes'){
  const res=await fetchImpl('https://api.dataforseo.com/v3/keywords_data/google_ads/search_volume/live',{
   method:'POST',
   signal:AbortSignal.timeout(input.timeoutMs),
   headers:{Authorization:auth,'Content-Type':'application/json'},
   body:JSON.stringify([{
    keywords:input.keywords,
    location_code:input.locationCode,
    language_code:input.languageCode
   }])
  });
  if(!res.ok)throw Error(`DataForSEO search_volume HTTP ${res.status}`);
  const data=await res.json();
  const rows=[];
  for(const task of data.tasks||[]){
   for(const item of task.result||[]){
    rows.push({
     keyword:item.keyword,
     searchVolume:item.search_volume??0,
     cpc:item.cpc??null,
     competition:item.competition||null
    });
    if(db){
     db.prepare('INSERT OR REPLACE INTO byok_serp_cache (cache_key, action, keyword, location_code, language_code, payload_json, fetched_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(`vol:${input.locationCode}:${input.languageCode}:${String(item.keyword||'').toLowerCase()}`,'volumes',String(item.keyword||''),input.locationCode,input.languageCode,JSON.stringify(item),new Date().toISOString());
    }
   }
  }
  return {
   ok:true,
   action:'volumes',
   cost:data.cost??null,
   count:rows.length,
   results:rows
  };
 }

 const serpBody=input.keywords.slice(0,10).map(kw=>({
  keyword:kw,
  location_code:input.locationCode,
  language_code:input.languageCode,
  depth:10
 }));
 const res=await fetchImpl('https://api.dataforseo.com/v3/serp/google/organic/live/advanced',{
  method:'POST',
  signal:AbortSignal.timeout(input.timeoutMs),
  headers:{Authorization:auth,'Content-Type':'application/json'},
  body:JSON.stringify(serpBody)
 });
 if(!res.ok)throw Error(`DataForSEO SERP HTTP ${res.status}`);
 const data=await res.json();
 const summaries=[];
 for(const task of data.tasks||[]){
  const summary=extractSerpFeaturesSummary(task);
  if(!summary)continue;
  summaries.push(summary);
  if(db){
   db.prepare('INSERT OR REPLACE INTO byok_serp_cache (cache_key, action, keyword, location_code, language_code, payload_json, fetched_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(`serp:${input.locationCode}:${input.languageCode}:${summary.keyword.toLowerCase()}`,'serp',summary.keyword,input.locationCode,input.languageCode,JSON.stringify(summary),new Date().toISOString());
  }
 }
 return {
  ok:true,
  action:'serp',
  cost:data.cost??null,
  count:summaries.length,
  results:summaries
 };
}

function normalizeDfsDomain(raw){
 const text=String(raw||'').trim();
 if(!text)throw Error('Domain is required.');
 const candidate=/^https?:\/\//i.test(text)?text:`https://${text}`;
 let parsed;
 try{
  parsed=new URL(candidate);
 }catch{
  throw Error('Invalid domain format.');
 }
 const host=parsed.hostname.toLowerCase().replace(/\.$/,'').replace(/^www\./,'');
 if(!host||!host.includes('.')||host.length>253)throw Error('Provide a valid public domain such as example.com.');
 return host;
}

async function postDataForSeoLive(endpointPath,body,{login,password,timeoutMs=15000},{fetchImpl=fetch}={}){
 const user=String(login||'').trim();
 const pass=String(password||'').trim();
 if(!user||!pass)throw Error('DataForSEO credentials are required.');
 const auth='Basic '+Buffer.from(`${user}:${pass}`).toString('base64');
 const res=await fetchImpl(`https://api.dataforseo.com${endpointPath}`,{
  method:'POST',
  signal:AbortSignal.timeout(timeoutMs),
  headers:{Authorization:auth,'Content-Type':'application/json'},
  body:JSON.stringify(body)
 });
 if(!res.ok)throw Error(`DataForSEO ${endpointPath} HTTP ${res.status}`);
 const data=await res.json();
 const task=data?.tasks?.[0]||null;
 const taskResult=task?.result?.[0]??null;
 const statusCode=Number(task?.status_code||0);
 if(statusCode>=40000&&!taskResult){
  throw Error(String(task?.status_message||`DataForSEO task error ${statusCode}`));
 }
 const hasValidCost=data?.cost!==undefined&&data?.cost!==null&&data?.cost!==''&&Number.isFinite(Number(data.cost))&&Number(data.cost)>=0;
 return {
  data,
  result:taskResult,
  cost:hasValidCost?Number(data.cost):null
 };
}

function toFiniteNumber(val,fallback=0){
 if(val===null||val===undefined||val==='')return fallback;
 const n=Number(val);
 return Number.isFinite(n)?n:fallback;
}

function toNullableNumber(val){
 if(val===null||val===undefined||val==='')return null;
 const n=Number(val);
 return Number.isFinite(n)?n:null;
}

export async function fetchDataForSeoBacklinksSummaryLive(domain,{login,password,includeSubdomains=true,timeoutMs=15000},{fetchImpl=fetch}={}){
 const cleanDomain=normalizeDfsDomain(domain);
 const {result,cost}=await postDataForSeoLive('/v3/backlinks/summary/live',[{
  target:cleanDomain,
  include_subdomains:Boolean(includeSubdomains),
  backlinks_status_type:'live'
 }],{login,password,timeoutMs},{fetchImpl});
 if(!result)return null;
 const backlinks=toFiniteNumber(result.backlinks,0);
 const nofollowBacklinks=toFiniteNumber(result.backlinks_nofollow,0);
 const dofollowBacklinks=Math.max(0,backlinks-nofollowBacklinks);
 return {
  domain:cleanDomain,
  rank:toFiniteNumber(result.rank,0),
  backlinks,
  referringDomains:toFiniteNumber(result.referring_domains,0),
  referringMainDomains:toFiniteNumber(result.referring_main_domains,toFiniteNumber(result.referring_domains,0)),
  referringIps:toFiniteNumber(result.referring_ips,0),
  referringSubnets:toFiniteNumber(result.referring_subnets,0),
  referringPages:toFiniteNumber(result.referring_pages,0),
  brokenBacklinks:toFiniteNumber(result.broken_backlinks,0),
  brokenPages:toFiniteNumber(result.broken_pages,0),
  dofollowBacklinks,
  nofollowBacklinks,
  spamScore:toNullableNumber(result.backlinks_spam_score),
  cost
 };
}

export async function fetchDataForSeoReferringDomainsLive(domain,{login,password,limit=25,timeoutMs=15000},{fetchImpl=fetch}={}){
 const cleanDomain=normalizeDfsDomain(domain);
 const safeLimit=Math.max(1,Math.min(100,Math.trunc(Number(limit)||25)));
 const {result,cost}=await postDataForSeoLive('/v3/backlinks/referring_domains/live',[{
  target:cleanDomain,
  limit:safeLimit,
  order_by:['rank,desc'],
  exclude_internal_backlinks:true
 }],{login,password,timeoutMs},{fetchImpl});
 if(!result)return {domain:cleanDomain,totalCount:0,items:[],cost};
 const rawItems=Array.isArray(result.items)?result.items:[];
 const items=rawItems.slice(0,safeLimit).map(it=>{
  const bl=toFiniteNumber(it?.backlinks,0);
  const nf=toFiniteNumber(it?.backlinks_nofollow,0);
  return {
   domain:String(it?.domain||''),
   rank:toFiniteNumber(it?.rank,0),
   backlinks:bl,
   dofollowBacklinks:Math.max(0,bl-nf),
   nofollowBacklinks:nf,
   firstSeen:it?.first_seen?String(it.first_seen):'',
   spamScore:toNullableNumber(it?.backlinks_spam_score)
  };
 }).filter(it=>it.domain);
 return {
  domain:cleanDomain,
  totalCount:toFiniteNumber(result.total_count,items.length),
  items,
  cost
 };
}

export async function fetchDataForSeoAnchorsLive(domain,{login,password,limit=25,timeoutMs=15000},{fetchImpl=fetch}={}){
 const cleanDomain=normalizeDfsDomain(domain);
 const safeLimit=Math.max(1,Math.min(100,Math.trunc(Number(limit)||25)));
 const {result,cost}=await postDataForSeoLive('/v3/backlinks/anchors/live',[{
  target:cleanDomain,
  limit:safeLimit,
  order_by:['referring_domains,desc']
 }],{login,password,timeoutMs},{fetchImpl});
 if(!result)return {domain:cleanDomain,totalCount:0,items:[],cost};
 const rawItems=Array.isArray(result.items)?result.items:[];
 const items=rawItems.slice(0,safeLimit).map(it=>{
  const bl=toFiniteNumber(it?.backlinks,0);
  const nf=toFiniteNumber(it?.backlinks_nofollow,0);
  return {
   anchor:String(it?.anchor||'(empty / image)'),
   backlinks:bl,
   referringDomains:toFiniteNumber(it?.referring_domains,0),
   referringMainDomains:toFiniteNumber(it?.referring_main_domains,toFiniteNumber(it?.referring_domains,0)),
   dofollowBacklinks:Math.max(0,bl-nf),
   firstSeen:it?.first_seen?String(it.first_seen):''
  };
 });
 return {
  domain:cleanDomain,
  totalCount:toFiniteNumber(result.total_count,items.length),
  items,
  cost
 };
}

export async function fetchDataForSeoDomainRankOverviewLive(domain,{login,password,locationCode=2840,languageCode='en',timeoutMs=15000},{fetchImpl=fetch}={}){
 const cleanDomain=normalizeDfsDomain(domain);
 const loc=Math.trunc(Number(locationCode)||2840);
 const lang=String(languageCode||'en').trim()||'en';
 const {result,cost}=await postDataForSeoLive('/v3/dataforseo_labs/google/domain_rank_overview/live',[{
  target:cleanDomain,
  location_code:loc,
  language_code:lang
 }],{login,password,timeoutMs},{fetchImpl});
 if(!result)return null;
 const metrics=result.items?.[0]?.metrics||result.metrics||null;
 if(!metrics)return null;
 const org=metrics.organic||{};
 const paid=metrics.paid||{};
 return {
  domain:cleanDomain,
  locationCode:loc,
  languageCode:lang,
  organicTrafficEtv:toFiniteNumber(org.etv,0),
  organicKeywords:toFiniteNumber(org.count,0),
  organicTrafficValueUsd:toFiniteNumber(org.estimated_paid_traffic_cost,0),
  positions:{
   pos1:toFiniteNumber(org.pos_1,0),
   pos2_3:toFiniteNumber(org.pos_2_3,0),
   pos4_10:toFiniteNumber(org.pos_4_10,0),
   pos11_20:toFiniteNumber(org.pos_11_20,0),
   pos21_30:toFiniteNumber(org.pos_21_30,0),
   pos31_50:toFiniteNumber(org.pos_31_50,0),
   pos51_100:toFiniteNumber(org.pos_51_100,0)
  },
  changes:{
   isNew:toFiniteNumber(org.is_new,0),
   isUp:toFiniteNumber(org.is_up,0),
   isDown:toFiniteNumber(org.is_down,0),
   isLost:toFiniteNumber(org.is_lost,0)
  },
  paidTrafficEtv:toFiniteNumber(paid.etv,0),
  paidKeywords:toFiniteNumber(paid.count,0),
  cost
 };
}

export async function fetchDataForSeoRankedKeywordsLive(domain,{login,password,locationCode=2840,languageCode='en',limit=30,timeoutMs=15000},{fetchImpl=fetch}={}){
 const cleanDomain=normalizeDfsDomain(domain);
 const loc=Math.trunc(Number(locationCode)||2840);
 const lang=String(languageCode||'en').trim()||'en';
 const safeLimit=Math.max(1,Math.min(100,Math.trunc(Number(limit)||30)));
 const {result,cost}=await postDataForSeoLive('/v3/dataforseo_labs/google/ranked_keywords/live',[{
  target:cleanDomain,
  location_code:loc,
  language_code:lang,
  limit:safeLimit,
  order_by:['ranked_serp_element.serp_item.etv,desc']
 }],{login,password,timeoutMs},{fetchImpl});
 if(!result)return {domain:cleanDomain,totalCount:0,keywords:[],topPages:[],cost};
 const rawItems=Array.isArray(result.items)?result.items:[];
 const keywords=[];
 const pageMap=new Map();

 for(const item of rawItems.slice(0,safeLimit)){
  const kwData=item?.keyword_data||{};
  const kwInfo=kwData.keyword_info||{};
  const intentInfo=kwData.search_intent_info||{};
  const serpElem=item?.ranked_serp_element||{};
  const serpItem=serpElem.serp_item||{};
  const prevRank=serpItem?.rank_changes?.previous_rank_absolute;
  const keyword=String(kwData.keyword||'').trim();
  if(!keyword)continue;
  const position=toNullableNumber(serpItem.rank_group??serpItem.rank_absolute);
  const etv=toFiniteNumber(serpItem.etv,0);
  const searchVolume=toFiniteNumber(kwInfo.search_volume,0);
  const cpc=toNullableNumber(kwInfo.cpc);
  const url=String(serpItem.url||'').trim();
  const intent=String(intentInfo.main_intent||'').trim();
  const competitionLevel=String(kwInfo.competition_level||'').trim();

  keywords.push({
   keyword,
   position,
   previousPosition:toNullableNumber(prevRank),
   searchVolume,
   cpc,
   etv,
   url,
   intent,
   competitionLevel
  });

  if(url){
   let entry=pageMap.get(url);
   if(!entry){
    entry={
     url,
     etv:0,
     keywords:0,
     bestPosition:position,
     topKeyword:keyword,
     topKeywordVolume:searchVolume
    };
    pageMap.set(url,entry);
   }
   entry.etv=Number((entry.etv+etv).toFixed(2));
   entry.keywords+=1;
   if(position!==null&&(entry.bestPosition===null||position<entry.bestPosition)){
    entry.bestPosition=position;
   }
   if(searchVolume>entry.topKeywordVolume){
    entry.topKeyword=keyword;
    entry.topKeywordVolume=searchVolume;
   }
  }
 }

 const topPages=[...pageMap.values()]
  .sort((a,b)=>b.etv-a.etv||b.keywords-a.keywords)
  .slice(0,20)
  .map(({topKeywordVolume,...rest})=>rest);

 return {
  domain:cleanDomain,
  totalCount:toFiniteNumber(result.total_count,keywords.length),
  keywords,
  topPages,
  cost
 };
}

export async function fetchDataForSeoCompetitorsDomainLive(domain,{login,password,locationCode=2840,languageCode='en',limit=15,timeoutMs=15000},{fetchImpl=fetch}={}){
 const cleanDomain=normalizeDfsDomain(domain);
 const loc=Math.trunc(Number(locationCode)||2840);
 const lang=String(languageCode||'en').trim()||'en';
 const safeLimit=Math.max(1,Math.min(50,Math.trunc(Number(limit)||15)));
 const {result,cost}=await postDataForSeoLive('/v3/dataforseo_labs/google/competitors_domain/live',[{
  target:cleanDomain,
  location_code:loc,
  language_code:lang,
  limit:safeLimit,
  exclude_top_domains:true
 }],{login,password,timeoutMs},{fetchImpl});
 if(!result)return {domain:cleanDomain,totalCount:0,items:[],cost};
 const rawItems=Array.isArray(result.items)?result.items:[];
 const items=[];
 for(const item of rawItems){
  const compDom=String(item?.domain||'').trim().toLowerCase().replace(/^www\./,'');
  if(!compDom||compDom===cleanDomain)continue;
  const org=item?.metrics?.organic||item?.full_domain_metrics?.organic||{};
  items.push({
   domain:compDom,
   avgPosition:toNullableNumber(item?.avg_position),
   intersections:toFiniteNumber(item?.intersections,0),
   organicTrafficEtv:toFiniteNumber(org.etv,0),
   organicKeywords:toFiniteNumber(org.count,0)
  });
  if(items.length>=safeLimit)break;
 }
 return {
  domain:cleanDomain,
  totalCount:toFiniteNumber(result.total_count,items.length),
  items,
  cost
 };
}
