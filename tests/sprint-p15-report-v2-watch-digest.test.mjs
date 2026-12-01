import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {renderExecutiveClientReport} from '../src/executive-report.mjs';
import {buildWatchDigest,sendWatchAlert,validateAlertDestination} from '../src/watch-monitor.mjs';
import {
 createRankProject,
 createWatchMonitor,
 openWorkspaceDb,
 recordWatchRun,
 saveCompetitorKeywords,
 saveCrawlSnapshot,
 saveRankSnapshots,
 saveSnapshotBacklinks,
 upsertRankKeywords
} from '../src/workspace-store.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';

test('Sprint P15 renderExecutiveClientReport renders v2 SVG sections safely with custom accent and zero scripts',()=>{
 const html=renderExecutiveClientReport({
  overview:{
   id:3,
   origin:'https://growth-site.example',
   startUrl:'https://growth-site.example/',
   crawledPages:25,
   scores:{overall:93,technical:90,geo:96},
   slices:{totalPages:25,nonIndexableCount:2,canonicalisedCount:1,status4xx:1,status5xx:0},
   summary:{profile:{avgTtfbMs:88},linkEquity:{orphanCount:1,deadEndCount:0,maxClickDepth:3}},
   hints:[]
  },
  executive:{
   activeDomain:{
    aiSearch:{score:96},
    seo:{organicClicks:120,organicImpressions:4800,visibilityScore:34.2,trackedKeywords:18,referringDomains:9},
    positionDistribution:[
     {id:'top3',label:'Top 3',count:4,pct:22.2,color:'#eab308'},
     {id:'top10',label:'4-10',count:6,pct:33.3,color:'#2563eb'},
     {id:'top20',label:'11-20',count:8,pct:44.5,color:'#38bdf8'}
    ],
    timeSeries:[
     {date:'2026-11-28',clicks:40,impressions:1400},
     {date:'2026-11-29',clicks:80,impressions:3400}
    ],
    topPages:[{url:'https://growth-site.example/',clicks:90,impressions:3200}]
   }
  },
  backlinks:{
   hasBacklinks:true,
   report:{
    summary:{referringDomains:9,totalBacklinks:22,brokenBacklinkCount:1,dofollowPct:82},
    anchorDistribution:[{id:'branded',label:'Branded',count:14,color:'#157347'},{id:'generic',label:'Generic',count:8,color:'#f59e0b'}],
    brokenBacklinks:[{sourceDomain:'dev-weekly.example',domainRating:71,anchor:'old link',targetUrl:'https://growth-site.example/legacy',crawlStatus:404,rel:'dofollow'}]
   }
  },
  competitors:{
   hasCompetitors:true,
   report:{
    summary:{missingCount:3,competitorCount:1},
    charts:{gapBreakdown:[{id:'missing',label:'Missing',count:3,color:'#dc2626'}]},
    domainComparison:[
     {host:'growth-site.example',isTarget:true,healthScore:93,geoScore:96,rankedKeywords:18,top3Count:4,overlapPct:42},
     {host:'rival.example',isTarget:false,healthScore:81,geoScore:72,rankedKeywords:30,top3Count:7,overlapPct:25}
    ],
    keywords:[{keyword:'technical seo audit',bucket:'missing',volume:2400,ourPosition:null,bestCompPosition:2,priority:96}]
   }
  },
  watchSummary:{
   summary:{monitorCount:1,passRatePct:100,alertMonitors:0,totalChanges:1},
   recentEvents:[{severity:'warning',type:'TITLE_CHANGED',url:'https://growth-site.example/',before:'Old',after:'New',checkedAt:'2026-11-30T10:00:00Z'}]
  },
  options:{
   clientName:'Growth <Corp>',
   agencyName:'Studio Agency',
   notes:'Focus on 404 reclamation first.',
   accentColor:'#7c3aed'
  }
 });

 assert.equal(html.includes('<script'),false);
 assert.ok(html.includes('--accent:#7c3aed'));
 assert.ok(html.includes('Growth &lt;Corp&gt;'));
 assert.ok(html.includes('Executive Search Intelligence'));
 assert.ok(html.includes('Organic Search Visibility &amp; Rankings'));
 assert.ok(html.includes('Backlinks &amp; Link Reclamation'));
 assert.ok(html.includes('Competitor Gap &amp; Domain Benchmarking'));
 assert.ok(html.includes('24/7 Watch Monitoring &amp; Change Log'));
 assert.ok(html.includes('Peak Impr:'));
 assert.ok(html.includes('technical seo audit'));

 const badColorHtml=renderExecutiveClientReport({
  overview:{id:1,origin:'https://growth-site.example',slices:{totalPages:1}},
  options:{accentColor:'red;javascript:alert(1)'}
 });
 assert.ok(badColorHtml.includes('--accent:#014cd9'));
});

test('Sprint P15 Discord alerts enforce SSRF, post Discord embeds, and buildWatchDigest summarizes regressions',async()=>{
 await assert.rejects(()=>validateAlertDestination({channel:'discord',targetUrl:'http://127.0.0.1:9000/hook'}));
 const valid=await validateAlertDestination(
  {channel:'discord',targetUrl:'https://discord.com/api/webhooks/12345/abcdef'},
  {lookupAll:async()=>[{address:'162.159.135.232',family:4}]}
 );
 assert.equal(valid.ok,true);

 let capturedBody=null;
 const sent=await sendWatchAlert(
  {
   channel:'discord',
   targetUrl:'https://discord.com/api/webhooks/12345/abcdef',
   monitor:{id:2,name:'Main Site',origin:'https://growth-site.example'},
   run:{origin:'https://growth-site.example',ok:false,checkedAt:'2026-12-01T08:00:00Z',summary:{checkedRoutes:2,totalRoutes:2,errors:1,warnings:0},findings:[{severity:'error',code:'HTTP_500',url:'https://growth-site.example/',message:'Server error'}]},
   diff:{hasRegressions:true,hasChanges:true,changes:[{type:'STATUS_REGRESSION',severity:'error',url:'https://growth-site.example/',before:'200',after:'500'}]}
  },
  {
   lookupAll:async()=>[{address:'162.159.135.232',family:4}],
   fetchImpl:async(_url,init)=>{
    capturedBody=JSON.parse(init.body);
    return new Response(null,{status:204});
   }
  }
 );
 assert.equal(sent.sent,true);
 assert.equal(sent.channel,'discord');
 assert.equal(capturedBody.embeds.length,1);
 assert.equal(capturedBody.embeds[0].color,0xdc2626);

 const digest=buildWatchDigest({
  monitors:[{id:1,name:'Core',origin:'https://growth-site.example',enabled:true,lastStatus:'alert'}],
  runsByMonitor:new Map([[1,[
   {id:10,ok:false,errors:1,warnings:0,createdAt:'2026-12-01T08:00:00Z',run:{checkedAt:'2026-12-01T08:00:00Z',findings:[]},diff:{changes:[{severity:'error',type:'NOINDEX_ADDED',url:'https://growth-site.example/pricing',before:'indexable',after:'noindex'}]}},
   {id:9,ok:true,errors:0,warnings:0,createdAt:'2026-12-01T07:00:00Z',run:{checkedAt:'2026-12-01T07:00:00Z',findings:[]},diff:{changes:[]}}
  ]]]),
  originFilter:'https://growth-site.example'
 });
 assert.equal(digest.summary.monitorCount,1);
 assert.equal(digest.summary.passRatePct,50);
 assert.equal(digest.summary.totalChanges,1);
 assert.equal(digest.recentEvents[0].type,'NOINDEX_ADDED');
 assert.ok(digest.digestMarkdown.includes('NOINDEX_ADDED'));
});

test('Sprint P15 HTTP routes serve Client Report v2, Watch Digest, Discord test-alert dry-run & live delivery, and pass UI contracts',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p15-http-'));
 const {db}=await openWorkspaceDb(tmp);
 const {snapshotId}=saveCrawlSnapshot(db,{
  summary:{origin:'https://growth-site.example',startUrl:'https://growth-site.example/',crawledPages:2,errors:1,warnings:0},
  audit:{scores:{overall:89,technical:86,geo:95},topIssues:[]},
  profile:{findings:[]},
  pages:[
   {url:'https://growth-site.example/',status:200,depth:0,ttfbMs:90,wordCount:900,title:'Home',h1:'Home'},
   {url:'https://growth-site.example/old-page',status:404,depth:1,ttfbMs:110,wordCount:30,title:'Missing',h1:''}
  ],
  edges:[]
 },null);

 saveSnapshotBacklinks(db,snapshotId,[
  {sourceUrl:'https://web-news.example/post',sourceDomain:'web-news.example',targetUrl:'https://growth-site.example/old-page',targetKey:'growth-site.example/old-page',anchor:'legacy guide',rel:'dofollow',domainRating:70,linkCount:1}
 ]);
 const rp=createRankProject(db,{name:'Growth Site',origin:'https://growth-site.example',locale:'en',country:'us'});
 upsertRankKeywords(db,rp.id,[{keyword:'seo crawler',targetUrl:'https://growth-site.example/'}]);
 saveRankSnapshots(db,rp.id,[{keyword:'seo crawler',checkDate:'2026-12-01',position:3,rankedUrl:'https://growth-site.example/',clicks:25,impressions:800,ctr:0.03,source:'gsc'}]);
 saveCompetitorKeywords(db,snapshotId,{
  competitorOrigin:'https://rival-seo.example',
  competitorName:'Rival SEO',
  rows:[{keyword:'llms txt checker',position:2,volume:1400,traffic:320,rankedUrl:'https://rival-seo.example/llms'}]
 });
 const mon=createWatchMonitor(db,{
  name:'Growth Watch',
  origin:'https://growth-site.example',
  routes:['/'],
  intervalMinutes:60,
  alertChannel:'discord',
  alertTarget:'https://discord.com/api/webhooks/999/xyz'
 });
 recordWatchRun(db,mon.id,{
  run:{origin:'https://growth-site.example',ok:true,checkedAt:'2026-12-01T07:50:00Z',summary:{checkedRoutes:1,totalRoutes:1,errors:0,warnings:0},results:[{url:'https://growth-site.example/',status:200}],findings:[]},
  diff:{hasRegressions:false,hasChanges:true,changes:[{type:'TITLE_CHANGED',severity:'warning',url:'https://growth-site.example/',before:'A',after:'B'}]},
  alertResult:{sent:false}
 });
 try{db.exec('PRAGMA wal_checkpoint(TRUNCATE);');}catch{}
 try{db.close();}catch{}

 const offSrv=await startUiServer({dir:tmp,port:0,allowNetwork:false});
 try{
  const repRes=await fetch(`${offSrv.origin}/api/snapshots/${snapshotId}/report?client=ClientOne&accent=%2315803d&notes=ActionRequired`);
  assert.equal(repRes.status,200);
  const csp=repRes.headers.get('content-security-policy')||'';
  assert.ok(csp.includes("default-src 'none'"));
  const repHtml=await repRes.text();
  assert.ok(repHtml.includes('--accent:#15803d'));
  assert.ok(repHtml.includes('Backlinks &amp; Link Reclamation'));
  assert.ok(repHtml.includes('Competitor Gap &amp; Domain Benchmarking'));
  assert.ok(repHtml.includes('24/7 Watch Monitoring &amp; Change Log'));
  assert.ok(repHtml.includes('TITLE_CHANGED'));

  const digRes=await fetch(`${offSrv.origin}/api/watch/digest?origin=https://growth-site.example`);
  assert.equal(digRes.status,200);
  const digJson=await digRes.json();
  assert.equal(digJson.summary.monitorCount,1);
  assert.equal(digJson.summary.totalChanges,1);

  const csrfFail=await fetch(`${offSrv.origin}/api/watch/monitors/${mon.id}/test-alert`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  assert.equal(csrfFail.status,403);

  const hdrs={'Content-Type':'application/json','X-Reproleaf-UI':'1'};
  const dryRes=await fetch(`${offSrv.origin}/api/watch/monitors/${mon.id}/test-alert`,{method:'POST',headers:hdrs,body:'{}'});
  assert.equal(dryRes.status,200);
  const dryJson=await dryRes.json();
  assert.equal(dryJson.dryRun,true);
  assert.equal(dryJson.channel,'discord');
  assert.ok(dryJson.previewText.includes('TEST_ALERT'));

  const html=renderUiHtml({version:'3.0.0',allowNetwork:true,dbPath:'local.sqlite'});
  assert.ok(html.includes('id="report-notes"'));
  assert.ok(html.includes('id="report-accent"'));
  assert.ok(html.includes('value="discord"'));
  assert.ok(html.includes('id="watch-digest-box"'));
  assert.doesNotMatch(uiClientScript,/innerHTML|outerHTML|insertAdjacentHTML/);
  assert.doesNotThrow(()=>new Function(uiClientScript));
  assert.equal(buildStudioApiCatalog(offSrv.origin).endpoints.length,35);
 }finally{
  await offSrv.close();
 }

 let webhookHits=0;
 const onSrv=await startUiServer({
  dir:tmp,
  port:0,
  allowNetwork:true,
  lookupAll:async()=>[{address:'162.159.135.232',family:4}],
  fetchImpl:async()=>{webhookHits+=1;return new Response(null,{status:204});}
 });
 try{
  const liveRes=await fetch(`${onSrv.origin}/api/watch/monitors/${mon.id}/test-alert`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:'{}'
  });
  assert.equal(liveRes.status,200);
  const liveJson=await liveRes.json();
  assert.equal(liveJson.dryRun,false);
  assert.equal(liveJson.sent,true);
  assert.equal(webhookHits,1);
 }finally{
  await onSrv.close();
  await rm(tmp,{recursive:true,force:true}).catch(()=>{});
 }
});
