import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
 buildRankTrackerReport,
 classifyRankBucket,
 normalizeTargetHost,
 parseRankImportPayload,
 positionToVisibilityWeight
} from '../src/rank-tracker.mjs';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';
import {startUiServer} from '../src/ui-server.mjs';

function makeTestPem(){
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 return privateKey.export({type:'pkcs8',format:'pem'});
}

test('Sprint P11 rank visibility curve and buckets are deterministic',()=>{
 assert.equal(positionToVisibilityWeight(1),100);
 assert.equal(positionToVisibilityWeight(10),6);
 assert.equal(positionToVisibilityWeight(1.5),77);
 assert.equal(positionToVisibilityWeight(51),0);
 assert.equal(positionToVisibilityWeight(null),0);
 assert.equal(classifyRankBucket(3),'top3');
 assert.equal(classifyRankBucket(7),'top10');
 assert.equal(classifyRankBucket(15),'top20');
 assert.equal(classifyRankBucket(35),'top50');
 assert.equal(classifyRankBucket(70),'beyond50');
 assert.equal(normalizeTargetHost('https://www.Brand-Audit.example/blog'),'brand-audit.example');
});

test('Sprint P11 report computes visibility trend, movers, cannibalization, and target mismatch',()=>{
 const report=buildRankTrackerReport({
  project:{
   id:1,
   name:'Brand Audit',
   origin:'https://brand-audit.example',
   target_host:'brand-audit.example',
   locale:'en',
   country:'us',
   created_at:'2026-11-20T00:00:00Z'
  },
  keywords:[
   {id:1,keyword:'technical seo audit',target_url:'https://brand-audit.example/seo-audit',tag:'core'},
   {id:2,keyword:'llms txt validator',target_url:'https://brand-audit.example/llms-validator',tag:'geo'}
  ],
  snapshots:[
   {
    keyword_id:1,
    check_date:'2026-11-20',
    position:9,
    ranked_url:'https://brand-audit.example/seo-audit',
    clicks:10,
    impressions:250,
    ctr:0.04,
    source:'gsc',
    ai_overview:0,
    competing_urls_json:JSON.stringify([
     {url:'https://brand-audit.example/seo-audit',position:8,impressions:180,clicks:8},
     {url:'https://brand-audit.example/blog/seo-checklist',position:12,impressions:70,clicks:2}
    ]),
    competitors_json:'[]'
   },
   {
    keyword_id:1,
    check_date:'2026-11-25',
    position:3,
    ranked_url:'https://brand-audit.example/seo-audit',
    clicks:42,
    impressions:360,
    ctr:0.1167,
    source:'gsc',
    ai_overview:1,
    competing_urls_json:JSON.stringify([
     {url:'https://brand-audit.example/seo-audit',position:3,impressions:270,clicks:38},
     {url:'https://brand-audit.example/blog/seo-checklist',position:11,impressions:90,clicks:4}
    ]),
    competitors_json:'[]'
   },
   {
    keyword_id:2,
    check_date:'2026-11-20',
    position:4,
    ranked_url:'https://brand-audit.example/guides/llms',
    clicks:15,
    impressions:200,
    ctr:0.075,
    source:'gsc',
    ai_overview:0,
    competing_urls_json:'[]',
    competitors_json:'[]'
   },
   {
    keyword_id:2,
    check_date:'2026-11-25',
    position:12,
    ranked_url:'https://brand-audit.example/guides/llms',
    clicks:4,
    impressions:190,
    ctr:0.0211,
    source:'gsc',
    ai_overview:0,
    competing_urls_json:'[]',
    competitors_json:'[]'
   }
  ]
 });

 assert.equal(report.trend.length,2);
 assert.equal(report.summary.trackedKeywords,2);
 assert.equal(report.summary.top3Count,1);
 assert.equal(report.summary.cannibalizedCount,1);
 assert.equal(report.summary.targetMismatchCount,1);
 assert.equal(report.winners[0].keyword,'technical seo audit');
 assert.equal(report.winners[0].delta,6);
 assert.equal(report.losers[0].keyword,'llms txt validator');
 assert.equal(report.losers[0].delta,-8);
 assert.equal(report.cannibalization[0].urlCount,2);
 assert.ok(report.summary.visibilityScore>0&&report.summary.visibilityScore<=100);
});

test('Sprint P11 parses Chrome Extension SERP JSON and rank CSV imports',()=>{
 const serpParsed=parseRankImportPayload({
  format:'serp-json',
  targetHost:'brand-audit.example',
  origin:'https://brand-audit.example',
  serpJson:{
   query:'technical seo audit',
   checkedAt:'2026-11-29T10:00:00Z',
   aiOverview:{present:true},
   results:[
    {position:1,url:'https://ahrefs.com/blog/technical-seo/',domain:'ahrefs.com'},
    {position:2,url:'https://www.brand-audit.example/seo-audit',domain:'www.brand-audit.example'},
    {position:3,url:'https://moz.com/learn/seo/technical-seo',domain:'moz.com'}
   ]
  }
 });
 assert.equal(serpParsed.length,1);
 assert.equal(serpParsed[0].checkDate,'2026-11-29');
 assert.equal(serpParsed[0].position,2);
 assert.equal(serpParsed[0].aiOverview,true);
 assert.equal(serpParsed[0].competitors.length,2);

 const csvParsed=parseRankImportPayload({
  format:'csv',
  origin:'https://brand-audit.example',
  csvText:'date,keyword,position,url,impressions,clicks\n2026-11-28,technical seo audit,4.5,/seo-audit,600,32\n'
 });
 assert.equal(csvParsed.length,1);
 assert.equal(csvParsed[0].rankedUrl,'https://brand-audit.example/seo-audit');
 assert.equal(csvParsed[0].position,4.5);
});

test('Sprint P11 HTTP routes support project CRUD, offline import, CSRF/network guards, live GSC sync, and UI build',async()=>{
 const tmpOffline=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p11-off-'));
 const offSrv=await startUiServer({
  dir:tmpOffline,
  port:0,
  allowNetwork:false
 });
 try{
  const csrfFail=await fetch(`${offSrv.origin}/api/ranks/projects`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({name:'Brand Audit',origin:'https://brand-audit.example'})
  });
  assert.equal(csrfFail.status,403);

  const hdrs={'Content-Type':'application/json','X-Reproleaf-UI':'1'};
  const createRes=await fetch(`${offSrv.origin}/api/ranks/projects`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({name:'Brand Audit',origin:'https://brand-audit.example',locale:'en',country:'us'})
  });
  assert.equal(createRes.status,201);
  const created=await createRes.json();
  const projectId=created.project.id;

  const blockedSync=await fetch(`${offSrv.origin}/api/ranks/projects/${projectId}/sync-gsc`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({accessToken:'mock-token'})
  });
  assert.equal(blockedSync.status,403);

  const kwRes=await fetch(`${offSrv.origin}/api/ranks/projects/${projectId}/keywords`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({
    keywords:[{keyword:'technical seo audit',targetUrl:'https://brand-audit.example/seo-audit',tag:'core'}]
   })
  });
  assert.equal(kwRes.status,200);

  const impRes=await fetch(`${offSrv.origin}/api/ranks/projects/${projectId}/import`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({
    format:'csv',
    csvText:[
     'date,keyword,position,url,impressions,clicks',
     '2026-11-22,technical seo audit,8,https://brand-audit.example/seo-audit,300,12',
     '2026-11-29,technical seo audit,3,https://brand-audit.example/seo-audit,520,44'
    ].join('\n')
   })
  });
  assert.equal(impRes.status,200);
  const impJson=await impRes.json();
  assert.equal(impJson.importedCount,2);
  assert.equal(impJson.report.summary.trackedKeywords,1);
  assert.equal(impJson.report.winners[0].delta,5);

  const delRes=await fetch(`${offSrv.origin}/api/ranks/projects/${projectId}`,{
   method:'DELETE',
   headers:{'X-Reproleaf-UI':'1'}
  });
  assert.equal(delRes.status,200);
  const listAfter=await (await fetch(`${offSrv.origin}/api/ranks/projects`)).json();
  assert.equal(listAfter.projects.length,0);
 }finally{
  await offSrv.close();
  await rm(tmpOffline,{recursive:true,force:true}).catch(()=>{});
 }

 const tmpOnline=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p11-on-'));
 const pem=makeTestPem();
 const secretToken='ya29.mock-super-secret-rank-token';
 const mockFetch=async url=>{
  const s=String(url);
  if(s==='https://oauth2.googleapis.com/token'){
   return new Response(JSON.stringify({access_token:secretToken,token_type:'Bearer'}),{status:200});
  }
  if(s==='https://searchconsole.googleapis.com/webmasters/v3/sites'){
   return new Response(JSON.stringify({siteEntry:[{siteUrl:'sc-domain:brand-audit.example',permissionLevel:'siteOwner'}]}),{status:200});
  }
  if(s.includes('/searchAnalytics/query')){
   return new Response(JSON.stringify({
    rows:[
     {keys:['2026-11-26','schema markup guide','https://brand-audit.example/schema'],clicks:5,impressions:140,ctr:0.0357,position:7.2},
     {keys:['2026-11-27','schema markup guide','https://brand-audit.example/schema'],clicks:8,impressions:180,ctr:0.0444,position:5.1},
     {keys:['2026-11-27','schema markup guide','https://brand-audit.example/blog/schema-old'],clicks:1,impressions:65,ctr:0.0154,position:12.4}
    ]
   }),{status:200});
  }
  return new Response('not found',{status:404});
 };

 const onSrv=await startUiServer({
  dir:tmpOnline,
  port:0,
  allowNetwork:true,
  fetchImpl:mockFetch,
  lookupAll:async()=>[{address:'93.184.216.34',family:4}]
 });
 try{
  const hdrs={'Content-Type':'application/json','X-Reproleaf-UI':'1'};
  const created=await (await fetch(`${onSrv.origin}/api/ranks/projects`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({name:'Brand Audit',origin:'https://brand-audit.example'})
  })).json();
  const syncRes=await fetch(`${onSrv.origin}/api/ranks/projects/${created.project.id}/sync-gsc`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({
    gscProperty:'auto',
    days:30,
    maxKeywords:25,
    serviceAccountJson:JSON.stringify({
     client_email:'reproleaf-bot@example.iam.gserviceaccount.com',
     private_key:pem
    })
   })
  });
  assert.equal(syncRes.status,200);
  const rawText=await syncRes.text();
  assert.equal(rawText.includes(secretToken),false);
  assert.equal(rawText.includes('BEGIN PRIVATE KEY'),false);
  const syncJson=JSON.parse(rawText);
  assert.equal(syncJson.synced.gscProperty,'sc-domain:brand-audit.example');
  assert.equal(syncJson.synced.discoveredKeywords,1);
  assert.equal(syncJson.report.summary.cannibalizedCount,1);

  assert.doesNotThrow(()=>new Function(uiClientScript));
  const html=renderUiHtml({version:'3.0.0'});
  assert.ok(html.includes('id="ranks-section"'));
  assert.ok(html.includes('data-tab="ranks"'));
  assert.ok(uiClientScript.includes("getElementById('ranks-section')"));
  const catalog=buildStudioApiCatalog(onSrv.origin);
  assert.equal(catalog.endpoints.length,35);

  const badPathRes=await fetch(`${onSrv.origin}/api/ranks/projects/${created.project.id}/sync-gsc`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({serviceAccountPath:'/secret/private/dir/sa-key.json'})
  });
  assert.equal(badPathRes.status,400);
  const badPathText=await badPathRes.text();
  assert.equal(badPathText.includes('sa-key.json'),false);

  const badJsonRes=await fetch(`${onSrv.origin}/api/ranks/projects/${created.project.id}/sync-gsc`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({serviceAccountJson:'{not-valid-json'})
  });
  assert.equal(badJsonRes.status,400);
  const badJsonText=await badJsonRes.text();
  assert.equal(badJsonText.includes('not-valid-json'),false);
 }finally{
  await onSrv.close();
  await rm(tmpOnline,{recursive:true,force:true}).catch(()=>{});
 }
});
