import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {
 createRankProject,
 getWorkspaceExecutiveOverview,
 openWorkspaceDb,
 saveCrawlSnapshot,
 saveRankSnapshots,
 saveSnapshotTraffic,
 upsertRankKeywords
} from '../src/workspace-store.mjs';

test('Sprint P12 executive overview merges crawl health, traffic, AI/GEO, and daily rank sparklines',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p12-unit-'));
 const {db}=await openWorkspaceDb(tmp);
 try{
  const emptyOverview=getWorkspaceExecutiveOverview(db);
  assert.equal(emptyOverview.domainCards.length,0);
  assert.equal(emptyOverview.activeDomain,null);

  const makeCrawlReport=(overall,geo)=>({
   summary:{startUrl:'https://growth-site.example/',crawledPages:2,errors:0,warnings:0},
   audit:{scores:{overall,technical:overall,geo},topIssues:[]},
   profile:{findings:[]},
   pages:[
    {url:'https://growth-site.example/',status:200,depth:0,ttfbMs:120,wordCount:650,title:'Growth Home',h1:'Growth Home'},
    {url:'https://growth-site.example/pricing',status:200,depth:1,ttfbMs:140,wordCount:520,title:'Pricing',h1:'Pricing'}
   ],
   edges:[]
  });
  saveCrawlSnapshot(db,makeCrawlReport(84,74),null);
  const {snapshotId}=saveCrawlSnapshot(db,makeCrawlReport(91,82),null);

  saveSnapshotTraffic(db,snapshotId,{
   origin:'https://growth-site.example',
   source:'gsc-csv+ga4-csv',
   gscPages:[
    {url:'https://growth-site.example/',clicks:45,impressions:820,ctr:0.0549,position:5.2},
    {url:'https://growth-site.example/pricing',clicks:25,impressions:410,ctr:0.061,position:7.4}
   ],
   gscQueries:[],
   ga4Pages:[
    {url:'https://growth-site.example/',sessions:120,engagedSessions:95,conversions:8,bounceRate:0.21,views:180}
   ]
  });

  const rp=createRankProject(db,{name:'Growth Site',origin:'https://growth-site.example',locale:'en',country:'us'});
  upsertRankKeywords(db,rp.id,[
   {keyword:'technical seo platform',targetUrl:'https://growth-site.example/'},
   {keyword:'seo pricing plans',targetUrl:'https://growth-site.example/pricing'}
  ]);
  saveRankSnapshots(db,rp.id,[
   {keyword:'technical seo platform',checkDate:'2026-11-20',position:8,rankedUrl:'https://growth-site.example/',clicks:4,impressions:90,source:'gsc',aiOverview:false},
   {keyword:'seo pricing plans',checkDate:'2026-11-20',position:14,rankedUrl:'https://growth-site.example/pricing',clicks:2,impressions:60,source:'gsc',aiOverview:false},
   {keyword:'technical seo platform',checkDate:'2026-11-24',position:5,rankedUrl:'https://growth-site.example/',clicks:9,impressions:140,source:'gsc',aiOverview:true},
   {keyword:'seo pricing plans',checkDate:'2026-11-24',position:9,rankedUrl:'https://growth-site.example/pricing',clicks:5,impressions:95,source:'gsc',aiOverview:false},
   {keyword:'technical seo platform',checkDate:'2026-11-28',position:2,rankedUrl:'https://growth-site.example/',clicks:18,impressions:220,source:'gsc',aiOverview:true},
   {keyword:'seo pricing plans',checkDate:'2026-11-28',position:6,rankedUrl:'https://growth-site.example/pricing',clicks:8,impressions:130,source:'gsc',aiOverview:false}
  ]);

  const exec=getWorkspaceExecutiveOverview(db,{snapshotId,days:30});
  assert.equal(exec.domainCards.length,1);
  const card=exec.domainCards[0];
  assert.equal(card.host,'growth-site.example');
  assert.equal(card.healthScore,91);
  assert.equal(card.healthDelta,7);
  assert.equal(card.geoScore,82);
  assert.equal(card.impressionsSeries.length,3);
  assert.equal(card.clicksSeries.length,3);
  assert.equal(card.trackedKeywords,2);
  assert.equal(card.gainersCount,2);
  assert.equal(card.buckets.top3,1);
  assert.equal(card.buckets.top10,1);

  assert.equal(exec.activeDomain.aiSearch.score,82);
  assert.equal(exec.activeDomain.aiSearch.llmsTxtPresent,true);
  assert.equal(exec.activeDomain.aiSearch.aiOverviewCount,1);
  assert.equal(exec.activeDomain.seo.healthTier,'Healthy');
  assert.equal(exec.activeDomain.seo.ga4Sessions,120);
  assert.equal(exec.activeDomain.timeSeries.length,3);
  assert.equal(exec.activeDomain.topPages.length,2);
 }finally{
  try{db.exec('PRAGMA wal_checkpoint(TRUNCATE);');}catch{}
  try{db.close();}catch{}
  await rm(tmp,{recursive:true,force:true}).catch(()=>{});
 }
});

test('Sprint P12 executive endpoint, catalog, and UI layout contracts pass',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p12-http-'));
 const srv=await startUiServer({dir:tmp,port:0,allowNetwork:false});
 try{
  const hdrs={'Content-Type':'application/json','X-Reproleaf-UI':'1'};
  const rp=(await (await fetch(`${srv.origin}/api/ranks/projects`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({name:'Growth Site',origin:'https://growth-site.example'})
  })).json()).project;

  await fetch(`${srv.origin}/api/ranks/projects/${rp.id}/import`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({
    format:'csv',
    csvText:[
     'date,keyword,position,url,impressions,clicks',
     '2026-11-25,seo checklist,7,https://growth-site.example/checklist,120,8',
     '2026-11-29,seo checklist,2,https://growth-site.example/checklist,260,24'
    ].join('\n')
   })
  });

  const exRes=await fetch(`${srv.origin}/api/workspace/executive?days=60`);
  assert.equal(exRes.status,200);
  const exJson=await exRes.json();
  assert.equal(exJson.days,60);
  assert.equal(exJson.domainCards.length,1);
  assert.equal(exJson.activeDomain.timeSeries.length,2);

  const badRes=await fetch(`${srv.origin}/api/workspace/executive?snapshotId=abc`);
  assert.equal(badRes.status,400);

  const html=renderUiHtml({version:'3.0.0',allowNetwork:true,dbPath:'local.sqlite'});
  assert.ok(html.includes('data-tab="dashboard" aria-selected="true"'));
  assert.ok(html.includes('<section id="dashboard-section"></section>'));
  assert.ok(html.includes('<section id="pages-section" class="hidden">'));
  assert.ok(html.includes('id="rk-stacked-box"'));
  assert.ok(html.indexOf('.sr-main-card{')<html.indexOf('\n.hidden{display:none}'));
  assert.doesNotMatch(uiClientScript,/innerHTML|outerHTML|insertAdjacentHTML/);
  assert.doesNotThrow(()=>new Function(uiClientScript));
  assert.equal(buildStudioApiCatalog(srv.origin).endpoints.length,35);
 }finally{
  await srv.close();
  await rm(tmp,{recursive:true,force:true}).catch(()=>{});
 }
});
