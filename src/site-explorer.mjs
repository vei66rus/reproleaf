import {z} from 'zod';
import {analyzeArchiveHistory} from './history-cdx.mjs';
import {assertSafePublicUrl} from './network-guard.mjs';
import {
 fetchCommonCrawlDomain,
 fetchOpenPageRankBatch,
 fetchWikipediaEntity,
 normalizeDomainHost
} from './open-intel.mjs';
import {
 fetchDataForSeoAnchorsLive,
 fetchDataForSeoBacklinksSummaryLive,
 fetchDataForSeoCompetitorsDomainLive,
 fetchDataForSeoDomainRankOverviewLive,
 fetchDataForSeoRankedKeywordsLive,
 fetchDataForSeoReferringDomainsLive
} from './dataforseo-connector.mjs';
import {
 getBudgetSettings,
 getCachedDomainIntel,
 getMonthlyApiSpend,
 reconcileApiSpendReservation,
 reserveApiSpendBudget,
 resolveManagedCredentials,
 setCachedDomainIntel
} from './workspace-store.mjs';

export const siteExplorerRequestSchema=z.object({
 domain:z.string().trim().min(3).max(253),
 locationCode:z.number().int().min(1000).max(99999).default(2840),
 languageCode:z.string().trim().min(2).max(10).default('en'),
 includeBacklinks:z.boolean().default(true),
 includeReferringDomains:z.boolean().default(true),
 includeAnchors:z.boolean().default(true),
 includeTraffic:z.boolean().default(true),
 includeKeywords:z.boolean().default(true),
 includeCompetitors:z.boolean().default(true),
 includeOpenSources:z.boolean().default(true),
 forceRefresh:z.boolean().default(false),
 limit:z.number().int().min(5).max(50).default(25)
}).strict();

export const budgetUpdateSchema=z.object({
 monthlyCapUsd:z.number().finite().min(0).max(10000),
 cacheTtlDays:z.number().int().min(1).max(90)
}).strict();

const DFS_ESTIMATED_COSTS=Object.freeze({
 backlinks_summary:0.02,
 referring_domains:0.02,
 anchors:0.02,
 domain_rank_overview:0.015,
 ranked_keywords:0.02,
 competitors_domain:0.015
});

export async function runSiteExplorer(rawInput,{db=null,credentials={},allowNetwork=true,fetchImpl=fetch,lookupAll,env=process.env}={}){
 const input=siteExplorerRequestSchema.parse(rawInput);
 const cleanDomain=normalizeDomainHost(input.domain);
 const effectiveLookup=!allowNetwork&&!lookupAll
  ?(async()=>[{address:'93.184.216.34',family:4}])
  :lookupAll;
 await assertSafePublicUrl(`https://${cleanDomain}/`,{...(effectiveLookup?{lookupAll:effectiveLookup}:{})});

 const resolvedCreds=resolveManagedCredentials(db,credentials,env);
 const oprKey=resolvedCreds?.openpagerank?.apiKey||'';
 const dfsCreds=resolvedCreds?.dataforseo||null;
 const hasDfs=Boolean(dfsCreds?.login&&dfsCreds?.password);

 const budget=getBudgetSettings(db,env);
 const initialSpend=getMonthlyApiSpend(db,'dataforseo');
 let projectedSpend=initialSpend.spentUsd;
 let cacheHits=0;
 let cacheMisses=0;
 let requestCostUsd=0;
 let budgetBlocked=false;
 let budgetWarningAdded=false;
 const sourcesUsed=[];
 const warnings=[];

 const addSource=name=>{
  if(!sourcesUsed.includes(name))sourcesUsed.push(name);
 };
 const addBudgetWarning=()=>{
  budgetBlocked=true;
  if(!budgetWarningAdded){
   budgetWarningAdded=true;
   warnings.push(`DataForSEO monthly budget cap ($${budget.monthlyCapUsd.toFixed(2)}) reached; serving cached and free sources only.`);
  }
 };

 const loc=input.locationCode;
 const lang=input.languageCode.toLowerCase();
 const brandToken=cleanDomain.split('.')[0]||cleanDomain;

 const planSpecs=[
  {
   id:'openPageRank',
   enabled:Boolean(oprKey),
   cacheKey:`opr:${cleanDomain}`,
   provider:'openpagerank',
   action:'open_pagerank',
   ttlDays:30,
   requiresDfs:false,
   sourceTag:'openpagerank',
   run:async()=>{
    const batch=await fetchOpenPageRankBatch([cleanDomain],oprKey,{fetchImpl});
    return batch?.[cleanDomain]||null;
   }
  },
  {
   id:'backlinksSummary',
   enabled:input.includeBacklinks,
   cacheKey:`dfs:bl_summary:${cleanDomain}`,
   provider:'dataforseo',
   action:'backlinks_summary',
   ttlDays:budget.cacheTtlDays,
   requiresDfs:true,
   estCost:DFS_ESTIMATED_COSTS.backlinks_summary,
   sourceTag:'dataforseo_backlinks',
   run:()=>fetchDataForSeoBacklinksSummaryLive(cleanDomain,{login:dfsCreds.login,password:dfsCreds.password},{fetchImpl})
  },
  {
   id:'referringDomains',
   enabled:input.includeBacklinks&&input.includeReferringDomains,
   cacheKey:`dfs:ref_domains:${cleanDomain}:${input.limit}`,
   provider:'dataforseo',
   action:'referring_domains',
   ttlDays:budget.cacheTtlDays,
   requiresDfs:true,
   estCost:DFS_ESTIMATED_COSTS.referring_domains,
   sourceTag:'dataforseo_ref_domains',
   run:()=>fetchDataForSeoReferringDomainsLive(cleanDomain,{login:dfsCreds.login,password:dfsCreds.password,limit:input.limit},{fetchImpl})
  },
  {
   id:'anchors',
   enabled:input.includeBacklinks&&input.includeAnchors,
   cacheKey:`dfs:anchors:${cleanDomain}:${input.limit}`,
   provider:'dataforseo',
   action:'anchors',
   ttlDays:budget.cacheTtlDays,
   requiresDfs:true,
   estCost:DFS_ESTIMATED_COSTS.anchors,
   sourceTag:'dataforseo_anchors',
   run:()=>fetchDataForSeoAnchorsLive(cleanDomain,{login:dfsCreds.login,password:dfsCreds.password,limit:input.limit},{fetchImpl})
  },
  {
   id:'trafficOverview',
   enabled:input.includeTraffic,
   cacheKey:`dfs:rank_overview:${cleanDomain}:${loc}:${lang}`,
   provider:'dataforseo',
   action:'domain_rank_overview',
   ttlDays:budget.cacheTtlDays,
   requiresDfs:true,
   estCost:DFS_ESTIMATED_COSTS.domain_rank_overview,
   sourceTag:'dataforseo_traffic',
   run:()=>fetchDataForSeoDomainRankOverviewLive(cleanDomain,{login:dfsCreds.login,password:dfsCreds.password,locationCode:loc,languageCode:lang},{fetchImpl})
  },
  {
   id:'rankedKeywords',
   enabled:input.includeKeywords,
   cacheKey:`dfs:ranked_kw:${cleanDomain}:${loc}:${lang}:${input.limit}`,
   provider:'dataforseo',
   action:'ranked_keywords',
   ttlDays:budget.cacheTtlDays,
   requiresDfs:true,
   estCost:DFS_ESTIMATED_COSTS.ranked_keywords,
   sourceTag:'dataforseo_keywords',
   run:()=>fetchDataForSeoRankedKeywordsLive(cleanDomain,{login:dfsCreds.login,password:dfsCreds.password,locationCode:loc,languageCode:lang,limit:input.limit},{fetchImpl})
  },
  {
   id:'competitors',
   enabled:input.includeCompetitors,
   cacheKey:`dfs:competitors:${cleanDomain}:${loc}:${lang}:${Math.min(20,input.limit)}`,
   provider:'dataforseo',
   action:'competitors_domain',
   ttlDays:budget.cacheTtlDays,
   requiresDfs:true,
   estCost:DFS_ESTIMATED_COSTS.competitors_domain,
   sourceTag:'dataforseo_competitors',
   run:()=>fetchDataForSeoCompetitorsDomainLive(cleanDomain,{login:dfsCreds.login,password:dfsCreds.password,locationCode:loc,languageCode:lang,limit:Math.min(20,input.limit)},{fetchImpl})
  },
  {
   id:'commonCrawl',
   enabled:input.includeOpenSources,
   cacheKey:`open:cc:${cleanDomain}:40`,
   provider:'open',
   action:'common_crawl',
   ttlDays:7,
   requiresDfs:false,
   sourceTag:'common_crawl',
   run:()=>fetchCommonCrawlDomain(cleanDomain,{fetchImpl,limit:40})
  },
  {
   id:'wayback',
   enabled:input.includeOpenSources,
   cacheKey:`open:wb:${cleanDomain}`,
   provider:'open',
   action:'wayback_cdx',
   ttlDays:7,
   requiresDfs:false,
   sourceTag:'wayback_cdx',
   run:()=>analyzeArchiveHistory({domain:cleanDomain,allowNetwork:true,limit:250},{fetchImpl,lookupAll:effectiveLookup})
  },
  {
   id:'wikipedia',
   enabled:input.includeOpenSources,
   cacheKey:`open:wiki:${brandToken}:${lang==='ru'?'ru':'en'}`,
   provider:'open',
   action:'wikipedia',
   ttlDays:7,
   requiresDfs:false,
   sourceTag:'wikipedia',
   run:()=>fetchWikipediaEntity(brandToken,lang==='ru'?'ru':'en',{fetchImpl})
  }
 ];

 const results={};
 const toFetch=[];
 const dfsCandidates=[];

 for(const spec of planSpecs){
  if(!spec.enabled){
   results[spec.id]=null;
   continue;
  }
  const cached=db&&!input.forceRefresh?getCachedDomainIntel(db,spec.cacheKey):null;
  if(cached){
   cacheHits+=1;
   results[spec.id]=cached.payload;
   if(cached.payload!==null){
    if(spec.id==='wikipedia'){
     if(cached.payload?.matched)addSource(spec.sourceTag);
    }else{
     addSource(spec.sourceTag);
    }
   }
   continue;
  }
  cacheMisses+=1;
  if(!allowNetwork){
   results[spec.id]=null;
   continue;
  }
  if(spec.requiresDfs){
   if(!hasDfs){
    results[spec.id]=null;
    continue;
   }
   dfsCandidates.push(spec);
   continue;
  }
  toFetch.push(spec);
 }

 if(dfsCandidates.length>0){
  if(db){
   const reservation=reserveApiSpendBudget(db,{
    provider:'dataforseo',
    requests:dfsCandidates.map(s=>({
     id:s.id,
     action:s.action,
     domain:cleanDomain,
     estimatedCostUsd:Number(s.estCost||0.02)
    })),
    monthlyCapUsd:budget.monthlyCapUsd
   });
   const approvedMap=new Map(reservation.approved.map(a=>[a.id,a.reservationId]));
   for(const spec of dfsCandidates){
    const rid=approvedMap.get(spec.id);
    if(rid){
     toFetch.push({...spec,reservationId:rid});
    }else{
     addBudgetWarning();
     results[spec.id]=null;
    }
   }
  }else{
   for(const spec of dfsCandidates){
    const est=Number(spec.estCost||0.02);
    if(projectedSpend+est>budget.monthlyCapUsd+1e-9){
     addBudgetWarning();
     results[spec.id]=null;
     continue;
    }
    projectedSpend+=est;
    toFetch.push(spec);
   }
  }
 }

 const settled=await Promise.allSettled(toFetch.map(spec=>spec.run()));
 for(let i=0;i<toFetch.length;i+=1){
  const spec=toFetch[i];
  const outcome=settled[i];
  if(outcome.status==='rejected'){
   if(spec.requiresDfs&&db&&spec.reservationId){
    reconcileApiSpendReservation(db,spec.reservationId,{commit:false});
   }
   warnings.push(`${spec.action}: ${outcome.reason?.message||'request failed'}`);
   results[spec.id]=null;
   continue;
  }
  const val=outcome.value??null;
  results[spec.id]=val;
  if(spec.requiresDfs){
   const hasReturnedCost=val&&val.cost!==null&&val.cost!==undefined&&val.cost!==''&&Number.isFinite(Number(val.cost))&&Number(val.cost)>=0;
   const actualCost=hasReturnedCost?Number(val.cost):Number(spec.estCost||0);
   requestCostUsd=Number((requestCostUsd+actualCost).toFixed(4));
   if(db&&spec.reservationId){
    reconcileApiSpendReservation(db,spec.reservationId,{commit:true,costUsd:actualCost,action:spec.action});
   }
  }
  if(val!==null){
   if(spec.id==='wikipedia'){
    if(val?.matched)addSource(spec.sourceTag);
   }else{
    addSource(spec.sourceTag);
   }
   if(db){
    setCachedDomainIntel(db,{
     cacheKey:spec.cacheKey,
     domain:cleanDomain,
     provider:spec.provider,
     action:spec.action,
     locationCode:loc,
     languageCode:lang,
     payload:val,
     costUsd:spec.requiresDfs?Number(val?.cost||0):0,
     ttlDays:spec.ttlDays
    });
   }
  }
 }

 const blSum=results.backlinksSummary||null;
 const trOv=results.trafficOverview||null;
 const kwData=results.rankedKeywords||null;
 const opr=results.openPageRank||null;

 let authorityScore=null;
 let authoritySource='none';
 const hasDfsRank=blSum&&blSum.rank!==null&&blSum.rank!==undefined&&blSum.rank!==''&&Number.isFinite(Number(blSum.rank));
 const hasOprDecimal=opr&&opr.pageRankDecimal!==null&&opr.pageRankDecimal!==undefined&&opr.pageRankDecimal!==''&&Number.isFinite(Number(opr.pageRankDecimal));
 if(hasDfsRank){
  authorityScore=Math.min(100,Math.max(0,Math.round(Number(blSum.rank)/10)));
  authoritySource='dataforseo';
 }else if(hasOprDecimal){
  authorityScore=Math.min(100,Math.max(0,Math.round(Number(opr.pageRankDecimal)*10)));
  authoritySource='openpagerank';
 }

 const backlinksCount=blSum?.backlinks??null;
 const dofollowPct=blSum&&backlinksCount>0
  ?Number(((blSum.dofollowBacklinks/backlinksCount)*100).toFixed(1))
  :null;
 const pos=trOv?.positions||null;
 const top3Keywords=pos?(Number(pos.pos1||0)+Number(pos.pos2_3||0)):null;
 const top10Keywords=pos?(Number(pos.pos1||0)+Number(pos.pos2_3||0)+Number(pos.pos4_10||0)):null;

 const headline={
  authorityScore,
  authoritySource,
  dataforseoRank:blSum?.rank??null,
  openPageRankDecimal:opr?.pageRankDecimal??null,
  openPageRankGlobalRank:opr?.globalRank??null,
  referringDomains:blSum?(blSum.referringMainDomains??blSum.referringDomains??0):null,
  referringIps:blSum?.referringIps??null,
  referringSubnets:blSum?.referringSubnets??null,
  backlinks:backlinksCount,
  dofollowPct,
  spamScore:blSum?.spamScore??null,
  organicTrafficEtv:trOv?.organicTrafficEtv??null,
  organicKeywords:trOv?.organicKeywords??null,
  organicTrafficValueUsd:trOv?.organicTrafficValueUsd??null,
  paidTrafficEtv:trOv?.paidTrafficEtv??null,
  paidKeywords:trOv?.paidKeywords??null,
  top3Keywords,
  top10Keywords
 };

 if(db&&sourcesUsed.length>0){
  setCachedDomainIntel(db,{
   cacheKey:`site_explorer_index:${cleanDomain}`,
   domain:cleanDomain,
   provider:hasDfs?'dataforseo':'open',
   action:'site_explorer_index',
   locationCode:loc,
   languageCode:lang,
   payload:{
    authorityScore:headline.authorityScore,
    referringDomains:headline.referringDomains,
    organicTrafficEtv:headline.organicTrafficEtv,
    organicKeywords:headline.organicKeywords
   },
   costUsd:requestCostUsd,
   ttlDays:budget.cacheTtlDays
  });
 }

 const latestSpend=getMonthlyApiSpend(db,'dataforseo');
 const remainingUsd=Math.max(0,Number((budget.monthlyCapUsd-latestSpend.spentUsd).toFixed(4)));

 return {
  ok:true,
  domain:cleanDomain,
  locationCode:loc,
  languageCode:lang,
  headline,
  backlinksSummary:blSum,
  referringDomains:results.referringDomains||null,
  anchors:results.anchors||null,
  trafficOverview:trOv,
  rankedKeywords:kwData?{domain:kwData.domain,totalCount:kwData.totalCount,keywords:kwData.keywords}:null,
  topPages:kwData?.topPages||[],
  competitors:results.competitors||null,
  openPageRank:opr,
  openSources:{
   commonCrawl:results.commonCrawl||null,
   wayback:results.wayback||null,
   wikipedia:results.wikipedia||null
  },
  cache:{
   hits:cacheHits,
   misses:cacheMisses,
   ttlDays:budget.cacheTtlDays
  },
  cost:{
   requestCostUsd,
   monthlySpentUsd:latestSpend.spentUsd,
   monthlyCapUsd:budget.monthlyCapUsd,
   remainingUsd,
   budgetBlocked
  },
  sourcesUsed,
  warnings,
  fetchedAt:new Date().toISOString()
 };
}
