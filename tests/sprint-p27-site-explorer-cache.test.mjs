import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {
 fetchDataForSeoAnchorsLive,
 fetchDataForSeoBacklinksSummaryLive,
 fetchDataForSeoCompetitorsDomainLive,
 fetchDataForSeoDomainRankOverviewLive,
 fetchDataForSeoRankedKeywordsLive,
 fetchDataForSeoReferringDomainsLive
} from '../src/dataforseo-connector.mjs';
import {vetLinkDonor,vetLinkDonorBatch,formatDonorBatchCsv} from '../src/donor-vetter.mjs';
import {runSiteExplorer} from '../src/site-explorer.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {
 getBudgetSettings,
 getMonthlyApiSpend,
 listCachedSiteExplorerDomains,
 listWorkspaceIntegrationsMasked,
 openWorkspaceDb,
 recordApiSpend,
 resolveManagedCredentials,
 saveBudgetSettings,
 saveWorkspaceIntegration,
 setCachedDomainIntel
} from '../src/workspace-store.mjs';

const PUBLIC_LOOKUP=async()=>[{address:'93.184.216.34',family:4}];

function makeDfsRouterFetch({callsLog=[]}={}){
 return async(url,init)=>{
  const u=String(url);
  callsLog.push({url:u,headers:init?.headers||{},body:init?.body||null});
  const jsonRes=(payload,status=200)=>new Response(JSON.stringify(payload),{
   status,
   headers:{'content-type':'application/json'}
  });
  const htmlRes=(html,status=200)=>new Response(html,{
   status,
   headers:{'content-type':'text/html; charset=utf-8'}
  });

  if(u.includes('/v3/backlinks/summary/live')){
   return jsonRes({
    cost:0.02,
    tasks:[{status_code:20000,result:[{
     rank:640,
     backlinks:18500,
     referring_domains:1420,
     referring_main_domains:1210,
     referring_ips:980,
     referring_subnets:760,
     referring_pages:9400,
     broken_backlinks:12,
     broken_pages:3,
     backlinks_nofollow:2500,
     backlinks_spam_score:8
    }]}]
   });
  }
  if(u.includes('/v3/backlinks/referring_domains/live')){
   return jsonRes({
    cost:0.02,
    tasks:[{status_code:20000,result:[{
     total_count:2,
     items:[
      {domain:'developer.mozilla.org',rank:890,backlinks:18,backlinks_nofollow:2,first_seen:'2022-05-01',backlinks_spam_score:2},
      {domain:'cloud.google.com',rank:920,backlinks:9,backlinks_nofollow:0,first_seen:'2023-02-11',backlinks_spam_score:1}
     ]
    }]}]
   });
  }
  if(u.includes('/v3/backlinks/anchors/live')){
   return jsonRes({
    cost:0.02,
    tasks:[{status_code:20000,result:[{
     total_count:2,
     items:[
      {anchor:'payment infrastructure',backlinks:420,referring_domains:140,referring_main_domains:132,backlinks_nofollow:12,first_seen:'2022-04-01'},
      {anchor:'stripe billing api',backlinks:180,referring_domains:85,referring_main_domains:80,backlinks_nofollow:5,first_seen:'2023-01-19'}
     ]
    }]}]
   });
  }
  if(u.includes('/v3/dataforseo_labs/google/domain_rank_overview/live')){
   return jsonRes({
    cost:0.015,
    tasks:[{status_code:20000,result:[{
     items:[{
      metrics:{
       organic:{
        etv:48250,
        count:3140,
        estimated_paid_traffic_cost:92400,
        pos_1:120,
        pos_2_3:240,
        pos_4_10:610,
        pos_11_20:540,
        pos_21_30:410,
        pos_31_50:620,
        pos_51_100:600,
        is_new:45,
        is_up:190,
        is_down:62,
        is_lost:14
       },
       paid:{etv:1200,count:42}
      }
     }]
    }]}]
   });
  }
  if(u.includes('/v3/dataforseo_labs/google/ranked_keywords/live')){
   return jsonRes({
    cost:0.02,
    tasks:[{status_code:20000,result:[{
     total_count:2,
     items:[
      {
       keyword_data:{keyword:'payment gateway api',keyword_info:{search_volume:18100,cpc:6.45,competition_level:'HIGH'},search_intent_info:{main_intent:'commercial'}},
       ranked_serp_element:{serp_item:{rank_group:2,etv:2840,url:'https://stripe.com/payments',rank_changes:{previous_rank_absolute:3}}}
      },
      {
       keyword_data:{keyword:'subscription billing webhooks',keyword_info:{search_volume:4400,cpc:4.1,competition_level:'MEDIUM'},search_intent_info:{main_intent:'informational'}},
       ranked_serp_element:{serp_item:{rank_group:4,etv:640,url:'https://stripe.com/docs/webhooks',rank_changes:{previous_rank_absolute:5}}}
      },
      {
       keyword_data:{keyword:'accept credit cards online',keyword_info:{search_volume:9900,cpc:8.2,competition_level:'HIGH'},search_intent_info:{main_intent:'transactional'}},
       ranked_serp_element:{serp_item:{rank_group:1,etv:3100,url:'https://stripe.com/payments',rank_changes:{previous_rank_absolute:1}}}
      }
     ]
    }]}]
   });
  }
  if(u.includes('/v3/dataforseo_labs/google/competitors_domain/live')){
   return jsonRes({
    cost:0.015,
    tasks:[{status_code:20000,result:[{
     total_count:2,
     items:[
      {domain:'stripe.com',avg_position:2.1,intersections:999,metrics:{organic:{etv:48250,count:3140}}},
      {domain:'adyen.com',avg_position:6.4,intersections:740,metrics:{organic:{etv:21800,count:1680}}},
      {domain:'braintreepayments.com',avg_position:8.2,intersections:520,metrics:{organic:{etv:15400,count:1190}}}
     ]
    }]}]
   });
  }
  if(u.includes('openpagerank.com/api/v1.0/getPageRank')){
   return jsonRes({
    response:[{domain:'stripe.com',page_rank_decimal:7.4,page_rank_integer:7,rank:'412',status_code:200}]
   });
  }
  if(u.includes('collinfo.json')){
   return jsonRes([{id:'CC-MAIN-2026-10','cdx-api':'https://index.commoncrawl.org/CC-MAIN-2026-10-index'}]);
  }
  if(u.includes('index.commoncrawl.org/CC-MAIN-2026-10-index')){
   return new Response(JSON.stringify({url:'https://stripe.com/docs',status:'200',mime:'text/html',timestamp:'20260301120000'})+'\n',{status:200});
  }
  if(u.includes('web.archive.org/cdx/search/cdx')){
   return jsonRes([['timestamp','original','statuscode','mimetype'],['20240115100000','https://stripe.com/payments','200','text/html'],['20250610100000','https://stripe.com/payments','200','text/html']]);
  }
  if(u.includes('wikipedia.org/w/api.php')){
   return jsonRes(['stripe',['Stripe, Inc.'],['Online payment processing company.'],['https://en.wikipedia.org/wiki/Stripe,_Inc.']]);
  }
  if(u.startsWith('https://')){
   return htmlRes('<!doctype html><html><head><title>Editorial Engineering Guide</title><script type="application/ld+json">{"@type":"Organization","name":"Editorial Engineering"}</script></head><body><h1>Cloud Architecture</h1><a href="/about">About</a><a href="/contact">Contact</a><p>Detailed engineering tutorial with '+Array.from({length:280},()=>'software').join(' ')+'</p></body></html>');
  }
  return jsonRes({},404);
 };
}

test('Sprint P27 DataForSEO live connectors parse backlinks, traffic, keywords, topPages, and competitors',async()=>{
 const calls=[];
 const fetchImpl=makeDfsRouterFetch({callsLog:calls});
 const auth={login:'studio-user',password:'secret-pass'};

 const bl=await fetchDataForSeoBacklinksSummaryLive('www.Stripe.com',auth,{fetchImpl});
 assert.equal(bl.domain,'stripe.com');
 assert.equal(bl.rank,640);
 assert.equal(bl.referringMainDomains,1210);
 assert.equal(bl.dofollowBacklinks,16000);
 assert.equal(bl.spamScore,8);
 assert.equal(bl.cost,0.02);

 const rd=await fetchDataForSeoReferringDomainsLive('stripe.com',{...auth,limit:10},{fetchImpl});
 assert.equal(rd.items.length,2);
 assert.equal(rd.items[0].domain,'developer.mozilla.org');

 const anc=await fetchDataForSeoAnchorsLive('stripe.com',{...auth,limit:10},{fetchImpl});
 assert.equal(anc.items[0].anchor,'payment infrastructure');

 const ov=await fetchDataForSeoDomainRankOverviewLive('stripe.com',auth,{fetchImpl});
 assert.equal(ov.organicTrafficEtv,48250);
 assert.equal(ov.organicKeywords,3140);
 assert.equal(ov.positions.pos1,120);

 const kw=await fetchDataForSeoRankedKeywordsLive('stripe.com',auth,{fetchImpl});
 assert.equal(kw.keywords.length,3);
 assert.equal(kw.topPages.length,2);
 assert.equal(kw.topPages[0].url,'https://stripe.com/payments');
 assert.equal(kw.topPages[0].etv,5940);
 assert.equal(kw.topPages[0].keywords,2);
 assert.equal(kw.topPages[0].bestPosition,1);

 const comp=await fetchDataForSeoCompetitorsDomainLive('stripe.com',auth,{fetchImpl});
 assert.equal(comp.items.length,2);
 assert.ok(!comp.items.some(c=>c.domain==='stripe.com'));
 assert.equal(calls[0].headers.Authorization,'Basic '+Buffer.from('studio-user:secret-pass').toString('base64'));
});

test('Sprint P27 runSiteExplorer caches across calls, supports forceRefresh, and enforces monthly budget cap',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p27-cache-'));
 try{
  const {db}=await openWorkspaceDb(tmp);
  const calls=[];
  const fetchImpl=makeDfsRouterFetch({callsLog:calls});
  const creds={dataforseo:{login:'dfs-user',password:'dfs-pass'},openpagerank:{apiKey:'opr-key'}};

  const first=await runSiteExplorer({domain:'stripe.com'},{db,credentials:creds,allowNetwork:true,fetchImpl,lookupAll:PUBLIC_LOOKUP});
  assert.equal(first.headline.authorityScore,64);
  assert.equal(first.headline.referringDomains,1210);
  assert.equal(first.headline.organicTrafficEtv,48250);
  assert.equal(first.headline.organicKeywords,3140);
  assert.equal(first.headline.openPageRankDecimal,7.4);
  assert.equal(first.cache.hits,0);
  assert.ok(first.cost.requestCostUsd>0.1);

  const firstCallCount=calls.length;
  const cached=await runSiteExplorer({domain:'stripe.com'},{db,credentials:creds,allowNetwork:true,fetchImpl,lookupAll:PUBLIC_LOOKUP});
  assert.equal(calls.length,firstCallCount);
  assert.equal(cached.cost.requestCostUsd,0);
  assert.ok(cached.cache.hits>=9);
  assert.equal(cached.headline.organicTrafficEtv,48250);

  const recent=listCachedSiteExplorerDomains(db,10);
  assert.equal(recent.length,1);
  assert.equal(recent[0].domain,'stripe.com');
  assert.equal(recent[0].authorityScore,64);

  saveBudgetSettings(db,{monthlyCapUsd:0.05,cacheTtlDays:14});
  recordApiSpend(db,{provider:'dataforseo',action:'backlinks_summary',domain:'seed.example',costUsd:0.05});
  const capped=await runSiteExplorer({domain:'adyen.com'},{db,credentials:creds,allowNetwork:true,fetchImpl,lookupAll:PUBLIC_LOOKUP});
  assert.equal(capped.cost.budgetBlocked,true);
  assert.equal(capped.backlinksSummary,null);
  assert.equal(capped.trafficOverview,null);
  assert.ok(capped.warnings.some(w=>w.includes('budget cap')));

  const refreshed=await runSiteExplorer({domain:'stripe.com',forceRefresh:true,includeBacklinks:false,includeTraffic:false,includeKeywords:false,includeCompetitors:false},{db,credentials:creds,allowNetwork:true,fetchImpl,lookupAll:PUBLIC_LOOKUP});
  assert.equal(refreshed.cache.hits,0);
  assert.ok(refreshed.openPageRank);
  db.close();
 }finally{
  await rm(tmp,{recursive:true,force:true});
 }
});

test('Sprint P27 resolveManagedCredentials falls back to env vars and masks previews',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p27-creds-'));
 try{
  const {db}=await openWorkspaceDb(tmp);
  const env={DATAFORSEO_LOGIN:'envlogin@studio.dev',DATAFORSEO_PASSWORD:'env-secret-value',OPENPAGERANK_API_KEY:'opr-env-key-9999'};
  const resolved=resolveManagedCredentials(db,{},env);
  assert.equal(resolved.dataforseo.login,'envlogin@studio.dev');
  assert.equal(resolved.openpagerank.apiKey,'opr-env-key-9999');

  const masked=listWorkspaceIntegrationsMasked(db,env);
  const dfsEntry=masked.providers.find(p=>p.id==='dataforseo');
  assert.equal(dfsEntry.configured,true);
  assert.equal(dfsEntry.configuredVia,'env');
  assert.ok(!dfsEntry.maskedPreview.includes('env-secret-value'));

  saveWorkspaceIntegration(db,'dataforseo',{login:'vault-user',password:'vault-pass-abc'});
  const maskedAfterVault=listWorkspaceIntegrationsMasked(db,env);
  assert.equal(maskedAfterVault.providers.find(p=>p.id==='dataforseo').configuredVia,'vault');
  assert.equal(resolveManagedCredentials(db,{},env).dataforseo.login,'vault-user');
  db.close();
 }finally{
  await rm(tmp,{recursive:true,force:true});
 }
});

test('Sprint P27 vetLinkDonor integrates traffic, spam score, subnet cluster signals, and batch guards DataForSEO',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p27-donor-'));
 try{
  const {db}=await openWorkspaceDb(tmp);
  const creds={dataforseo:{login:'dfs',password:'pass'},openpagerank:{apiKey:'opr-key'}};
  const pbnFetch=async url=>{
   const u=String(url);
   if(u.includes('/v3/backlinks/summary/live')){
    return new Response(JSON.stringify({
     cost:0.02,
     tasks:[{status_code:20000,result:[{rank:320,backlinks:600,referring_domains:30,referring_main_domains:28,referring_ips:8,referring_subnets:5,backlinks_nofollow:20,backlinks_spam_score:68}]}]
    }),{status:200,headers:{'content-type':'application/json'}});
   }
   if(u.includes('/v3/backlinks/anchors/live')){
    return new Response(JSON.stringify({cost:0.02,tasks:[{status_code:20000,result:[{total_count:0,items:[]}]}]}),{status:200});
   }
   if(u.includes('/v3/dataforseo_labs/google/domain_rank_overview/live')){
    return new Response(JSON.stringify({
     cost:0.015,
     tasks:[{status_code:20000,result:[{items:[{metrics:{organic:{etv:2,count:1}}}]}]}]
    }),{status:200,headers:{'content-type':'application/json'}});
   }
   if(u.includes('openpagerank.com')){
    return new Response(JSON.stringify({response:[{domain:'clustered-pbn.example',page_rank_decimal:3.8,rank:'120000'}]}),{status:200});
   }
   return new Response('<!doctype html><html><head><title>Industry Notes</title></head><body><h1>General Tech</h1><p>'+Array.from({length:260},()=>'article').join(' ')+'</p></body></html>',{status:200,headers:{'content-type':'text/html'}});
  };

  const badRes=await vetLinkDonor({url:'https://clustered-pbn.example/post-1',includeWayback:false,includeInfra:false,includeOpenIntel:true},{
   db,
   credentials:creds,
   fetchImpl:pbnFetch,
   lookupAll:PUBLIC_LOOKUP
  });
  const badCodes=new Set(badRes.redFlags.map(f=>f.code));
  assert.ok(badCodes.has('DONOR_ZERO_ORGANIC_TRAFFIC'));
  assert.ok(badCodes.has('DONOR_HIGH_BACKLINK_SPAM_SCORE'));
  assert.ok(badCodes.has('DONOR_SUBNET_CLUSTER_PBN'));
  assert.equal(badRes.verdict,'AVOID');
  assert.equal(badRes.metrics.organicTrafficEtv,2);
  assert.equal(badRes.metrics.referringSubnets,5);

  const dfsBatchCalls=[];
  const batchFetch=async url=>{
   const u=String(url);
   if(u.includes('api.dataforseo.com'))dfsBatchCalls.push(u);
   if(u.includes('openpagerank.com')){
    return new Response(JSON.stringify({
     response:[{domain:'editorial-hub.example',page_rank_decimal:5.1,rank:'25000'}]
    }),{status:200});
   }
   return new Response('<!doctype html><html><head><title>Editorial Hub</title><script type="application/ld+json">{"@type":"Organization"}</script></head><body><h1>Guide</h1><a href="/about">About</a><a href="/contact">Contact</a><p>'+Array.from({length:280},()=>'editorial').join(' ')+'</p></body></html>',{status:200,headers:{'content-type':'text/html'}});
  };

  const batchOut=await vetLinkDonorBatch({
   urls:['https://editorial-hub.example/a','https://clustered-pbn.example/post-1'],
   includeWayback:false,
   includeInfra:false
  },{
   db,
   credentials:creds,
   fetchImpl:batchFetch,
   lookupAll:PUBLIC_LOOKUP
  });
  assert.equal(dfsBatchCalls.length,0);
  assert.equal(batchOut.total,2);
  const csv=formatDonorBatchCsv(batchOut.results);
  assert.ok(csv.includes('"Org Traffic"'));
  assert.ok(csv.includes('"Ref Domains"'));

  saveBudgetSettings(db,{monthlyCapUsd:25,cacheTtlDays:14});
  setCachedDomainIntel(db,{cacheKey:'test-key',domain:'healthy.example',provider:'test',action:'check',payload:{ok:true}});
  const spendBefore=getMonthlyApiSpend(db,'dataforseo');
  assert.ok(spendBefore.callsCount>=1);
  assert.equal(getBudgetSettings(db).monthlyCapUsd,25);
  db.close();
 }finally{
  await rm(tmp,{recursive:true,force:true});
 }
});

test('Sprint P27 UI server serves /api/intel/site-explorer/status, budget, site-explorer, and donor-vet',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p27-http-'));
 const mockFetch=makeDfsRouterFetch();
 const srv=await startUiServer({
 dir:tmp,
 port:0,
  allowNetwork:true,
  fetchImpl:mockFetch,
  lookupAll:PUBLIC_LOOKUP
 });
 try{
  const mutHeaders={'Content-Type':'application/json','X-Reproleaf-UI':'1'};
  const provRes=await fetch(`${srv.origin}/api/intel/providers`,{
   method:'POST',
   headers:mutHeaders,
   body:JSON.stringify({provider:'dataforseo',login:'http-user',password:'http-pass'})
  });
  assert.equal(provRes.status,200);
  const stRes=await fetch(`${srv.origin}/api/intel/site-explorer/status`);
  assert.equal(stRes.status,200);
  const stJson=await stRes.json();
  assert.equal(stJson.configuredProviders.dataforseo,true);

  const budRes=await fetch(`${srv.origin}/api/intel/budget`,{
   method:'POST',
   headers:mutHeaders,
   body:JSON.stringify({monthlyCapUsd:40,cacheTtlDays:21})
  });
  assert.equal(budRes.status,200);
  const budJson=await budRes.json();
  assert.equal(budJson.budget.monthlyCapUsd,40);
  assert.equal(budJson.budget.cacheTtlDays,21);

  const seRes=await fetch(`${srv.origin}/api/intel/site-explorer`,{
   method:'POST',
   headers:mutHeaders,
   body:JSON.stringify({domain:'stripe.com'})
  });
  assert.equal(seRes.status,200);
  const seJson=await seRes.json();
  assert.equal(seJson.headline.authorityScore,64);
  assert.equal(seJson.headline.referringDomains,1210);
  assert.equal(seJson.headline.organicTrafficEtv,48250);
  assert.equal(seJson.recentCachedDomains[0].domain,'stripe.com');

  const dvRes=await fetch(`${srv.origin}/api/backlinks/donor-vet`,{
   method:'POST',
   headers:mutHeaders,
   body:JSON.stringify({url:'https://stripe.com/payments',includeWayback:false,includeInfra:false})
  });
  assert.equal(dvRes.status,200);
  const dvJson=await dvRes.json();
  assert.equal(dvJson.result.metrics.organicTrafficEtv,48250);
  assert.equal(dvJson.result.metrics.referringMainDomains,1210);
  assert.ok(dvJson.result.greenFlags.some(g=>g.code==='STRONG_ORGANIC_TRAFFIC'));
  assert.ok(dvJson.result.greenFlags.some(g=>g.code==='HEALTHY_REFERRING_DOMAINS'));
 }finally{
  await srv.close();
  await rm(tmp,{recursive:true,force:true});
 }
});

test('Sprint P27 regression guards: concurrent budget cap, null coercions, and empty env budget',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p27-reg-'));
 try{
  const {db}=await openWorkspaceDb(tmp);
  const envEmptyCap=getBudgetSettings(db,{REPROLEAF_DFS_MONTHLY_CAP_USD:'',REPROLEAF_CACHE_TTL_DAYS:''});
  assert.equal(envEmptyCap.monthlyCapUsd,25);
  assert.equal(envEmptyCap.cacheTtlDays,14);

  saveBudgetSettings(db,{monthlyCapUsd:0.03,cacheTtlDays:14});
  let slowCalls=0;
  const slowFetch=async url=>{
   const u=String(url);
   if(u.includes('/v3/backlinks/summary/live')){
    slowCalls+=1;
    await new Promise(r=>setTimeout(r,25));
    return new Response(JSON.stringify({
     cost:0.02,
     tasks:[{status_code:20000,result:[{rank:500,backlinks:100,referring_domains:42,referring_main_domains:null}]}]
    }),{status:200,headers:{'content-type':'application/json'}});
   }
   if(u.includes('openpagerank.com')){
    return new Response(JSON.stringify({
     response:[{domain:'no-opr.example',page_rank_decimal:null,rank:null,status_code:404}]
    }),{status:200,headers:{'content-type':'application/json'}});
   }
   return new Response('{}',{status:404});
  };

  const creds={dataforseo:{login:'dfs',password:'pass'},openpagerank:{apiKey:'opr'}};
  const [r1,r2]=await Promise.all([
   runSiteExplorer({domain:'domain-one.example',includeReferringDomains:false,includeAnchors:false,includeTraffic:false,includeKeywords:false,includeCompetitors:false,includeOpenSources:false},{db,credentials:creds,fetchImpl:slowFetch,lookupAll:PUBLIC_LOOKUP}),
   runSiteExplorer({domain:'domain-two.example',includeReferringDomains:false,includeAnchors:false,includeTraffic:false,includeKeywords:false,includeCompetitors:false,includeOpenSources:false},{db,credentials:creds,fetchImpl:slowFetch,lookupAll:PUBLIC_LOOKUP})
  ]);
  assert.equal(slowCalls,1);
  assert.equal(Number(r1.cost.monthlySpentUsd)<=0.03,true);
  assert.equal(r1.backlinksSummary?.referringMainDomains,42);
  assert.equal(r2.cost.budgetBlocked,true);

  const nullOprRes=await runSiteExplorer({domain:'no-opr.example',includeBacklinks:false,includeTraffic:false,includeKeywords:false,includeCompetitors:false,includeOpenSources:false},{db,credentials:{openpagerank:{apiKey:'opr'}},fetchImpl:slowFetch,lookupAll:PUBLIC_LOOKUP});
  assert.equal(nullOprRes.headline.authorityScore,null);
  assert.equal(nullOprRes.headline.authoritySource,'none');
  db.close();
 }finally{
  await rm(tmp,{recursive:true,force:true});
 }
});
