import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {
 buildCwvDashboardReport,
 classifyCwvStatus,
 diffSitemapAgainstCrawl,
 parseCwvCsv,
 parseSitemapXmlUrls
} from '../src/cwv-indexation.mjs';
import {createWatchMonitor,openWorkspaceDb,saveCrawlSnapshot} from '../src/workspace-store.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';

test('Sprint P16 CWV status thresholds, CSV parser, and Sitemap diff engine work deterministically',()=>{
 assert.equal(classifyCwvStatus({lcpMs:1900,inpMs:120,cls:0.04}).overall,'GOOD');
 assert.equal(classifyCwvStatus({lcpMs:3100,inpMs:120,cls:0.04}).overall,'NEEDS_IMPROVEMENT');
 assert.equal(classifyCwvStatus({lcpMs:2200,inpMs:650,cls:0.04}).overall,'POOR');

 const rows=parseCwvCsv([
  'url,strategy,lcp_ms,inp_ms,cls,ttfb_ms,perf_score',
  'https://growth-site.example/,mobile,1850,110,0.03,240,95',
  '/pricing,desktop,4500,320,0.29,1200,49',
  'javascript:alert(1),mobile,100,50,0.01,10,99'
 ].join('\n'),{origin:'https://growth-site.example'});
 assert.equal(rows.length,2);
 assert.equal(rows[0].overallStatus,'GOOD');
 assert.equal(rows[1].url,'https://growth-site.example/pricing');
 assert.equal(rows[1].strategy,'desktop');
 assert.equal(rows[1].overallStatus,'POOR');

 const xml=[
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ' <url><loc>https://growth-site.example/</loc></url>',
  ' <url><loc>https://growth-site.example/old-404</loc></url>',
  ' <url><loc>https://growth-site.example/ghost-url</loc></url>',
  '</urlset>'
 ].join('\n');
 const parsedSm=parseSitemapXmlUrls(xml);
 assert.equal(parsedSm.urls.length,3);

 const diff=diffSitemapAgainstCrawl({
  origin:'https://growth-site.example',
  sitemapUrls:parsedSm.urls,
  crawlNodes:[
   {url:'https://growth-site.example/',status:200,canonical:'',robots_meta:''},
   {url:'https://growth-site.example/old-404',status:404,canonical:'',robots_meta:''},
   {url:'https://growth-site.example/new-guide',status:200,canonical:'',robots_meta:''}
  ]
 });
 assert.equal(diff.summary.inBothHealthyCount,1);
 assert.equal(diff.summary.pollutedCount,1);
 assert.equal(diff.summary.orphanSitemapCount,1);
 assert.equal(diff.summary.missingFromSitemapCount,1);
 assert.ok(diff.cleanSitemapXml.includes('https://growth-site.example/new-guide'));
 assert.equal(diff.cleanSitemapXml.includes('old-404'),false);

 const dash=buildCwvDashboardReport({
  origin:'https://growth-site.example',
  records:rows,
  crawlNodes:[
   {url:'https://growth-site.example/',status:200,ttfb_ms:210},
   {url:'https://growth-site.example/old-404',status:404,ttfb_ms:1950}
  ]
 });
 assert.equal(dash.summary.checkedUrls,2);
 assert.equal(dash.summary.passRatePct,50);
 assert.equal(dash.charts.ttfbHistogram[0].count,1);
 assert.equal(dash.charts.ttfbHistogram[2].count,1);
});

test('Sprint P16 HTTP routes persist CWV metrics, run Sitemap Diff & IndexNow, harden watch test-alert errors, and pass UI contracts',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p16-http-'));
 const {db}=await openWorkspaceDb(tmp);
 const {snapshotId}=saveCrawlSnapshot(db,{
  summary:{origin:'https://growth-site.example',startUrl:'https://growth-site.example/',crawledPages:3,errors:1,warnings:0},
  audit:{scores:{overall:87,technical:84,geo:94},topIssues:[]},
  profile:{findings:[]},
  pages:[
   {url:'https://growth-site.example/',status:200,depth:0,ttfbMs:190,wordCount:900,title:'Home',h1:'Home'},
   {url:'https://growth-site.example/tools/cwv',status:200,depth:1,ttfbMs:260,wordCount:1200,title:'CWV',h1:'CWV'},
   {url:'https://growth-site.example/old-pricing',status:404,depth:1,ttfbMs:920,wordCount:30,title:'404',h1:''}
  ],
  edges:[]
 },null);

 const mon=createWatchMonitor(db,{
  name:'Watch Err Test',
  origin:'https://growth-site.example',
  routes:['/'],
  intervalMinutes:60,
  alertChannel:'discord',
  alertTarget:'https://discord.com/api/webhooks/111/secret'
 });
 try{db.exec('PRAGMA wal_checkpoint(TRUNCATE);');}catch{}
 try{db.close();}catch{}

 const offSrv=await startUiServer({dir:tmp,port:0,allowNetwork:false});
 try{
  const csrfFail=await fetch(`${offSrv.origin}/api/workspace/cwv/import`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({csvText:'url,lcp_ms\nhttps://growth-site.example/,1500'})
  });
  assert.equal(csrfFail.status,403);

  const hdrs={'Content-Type':'application/json','X-Reproleaf-UI':'1'};
  const impRes=await fetch(`${offSrv.origin}/api/workspace/cwv/import`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({
    snapshotId,
    strategy:'mobile',
    csvText:[
     'url,lcp_ms,inp_ms,cls,ttfb_ms,perf_score',
     'https://growth-site.example/,1800,110,0.03,190,94',
     'https://growth-site.example/old-pricing,4400,320,0.28,1200,52'
    ].join('\n')
   })
  });
  assert.equal(impRes.status,200);
  const impJson=await impRes.json();
  assert.equal(impJson.ok,true);
  assert.equal(impJson.importedCount,2);
  assert.equal(impJson.report.summary.passRatePct,50);

  const smRes=await fetch(`${offSrv.origin}/api/workspace/sitemap-diff`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({
    snapshotId,
    sitemapXml:'<urlset><url><loc>https://growth-site.example/</loc></url><url><loc>https://growth-site.example/old-pricing</loc></url></urlset>'
   })
  });
  assert.equal(smRes.status,200);
  const smJson=await smRes.json();
  assert.equal(smJson.summary.pollutedCount,1);
  assert.equal(smJson.summary.missingFromSitemapCount,1);

  const inDryRes=await fetch(`${offSrv.origin}/api/workspace/indexnow`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({
    host:'growth-site.example',
    key:'reproleaf-key-1234',
    urls:['https://growth-site.example/tools/cwv']
   })
  });
  assert.equal(inDryRes.status,200);
  const inDryJson=await inDryRes.json();
  assert.equal(inDryJson.dryRun,true);
  assert.equal(inDryJson.submittedUrls,1);

  const inSsrf=await fetch(`${offSrv.origin}/api/workspace/indexnow`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({
    host:'growth-site.example',
    key:'reproleaf-key-1234',
    endpoint:'https://127.0.0.1:8443/indexnow',
    urls:['https://growth-site.example/tools/cwv']
   })
  });
  assert.equal(inSsrf.status,400);

  const html=renderUiHtml({version:'3.0.0',allowNetwork:true,dbPath:'local.sqlite'});
  assert.ok(html.includes('id="cwv-section"'));
  assert.ok(html.includes('data-tab="cwv"'));
  assert.ok(html.includes('data-view-jump="cwv"'));
  assert.doesNotMatch(uiClientScript,/innerHTML|outerHTML|insertAdjacentHTML/);
  assert.doesNotThrow(()=>new Function(uiClientScript));
  assert.equal(buildStudioApiCatalog(offSrv.origin).endpoints.length,35);
 }finally{
  await offSrv.close();
 }

 const onSrv=await startUiServer({
  dir:tmp,
  port:0,
  allowNetwork:true,
  lookupAll:async()=>[{address:'93.184.216.34',family:4}],
  fetchImpl:async(url,init)=>{
   const href=String(url);
   if(href.includes('discord.com')){
    throw Error('Simulated network failure');
   }
   if(href.includes('api.indexnow.org')){
    assert.equal(init.method,'POST');
    return new Response(null,{status:202});
   }
   if(href.includes('pagespeedonline')){
    return new Response(JSON.stringify({
     loadingExperience:{
      overall_category:'FAST',
      metrics:{
       LARGEST_CONTENTFUL_PAINT_MS:{percentile:1750,category:'FAST'},
       INTERACTION_TO_NEXT_PAINT:{percentile:120,category:'FAST'},
       CUMULATIVE_LAYOUT_SHIFT_SCORE:{percentile:4,category:'FAST'}
      }
     },
     lighthouseResult:{categories:{performance:{score:0.96}},audits:{}}
    }),{status:200,headers:{'content-type':'application/json'}});
   }
   return new Response('{}',{status:404});
  }
 });
 try{
  const hdrs={'Content-Type':'application/json','X-Reproleaf-UI':'1'};
  const batchRes=await fetch(`${onSrv.origin}/api/workspace/cwv/batch`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({snapshotId,strategy:'desktop',urls:['https://growth-site.example/']})
  });
  assert.equal(batchRes.status,200);
  const batchJson=await batchRes.json();
  assert.equal(batchJson.importedCount,1);
  assert.equal(batchJson.report.records.some(r=>r.strategy==='desktop'&&r.perfScore===96),true);

  const inLiveRes=await fetch(`${onSrv.origin}/api/workspace/indexnow`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({host:'growth-site.example',key:'reproleaf-key-1234',urls:['https://growth-site.example/tools/cwv']})
  });
  assert.equal(inLiveRes.status,200);
  const inLiveJson=await inLiveRes.json();
  assert.equal(inLiveJson.dryRun,false);
  assert.equal(inLiveJson.ok,true);
  assert.equal(inLiveJson.status,202);

  const testAlertErrRes=await fetch(`${onSrv.origin}/api/watch/monitors/${mon.id}/test-alert`,{
   method:'POST',
   headers:hdrs,
   body:'{}'
  });
  assert.equal(testAlertErrRes.status,200);
  const testAlertErrJson=await testAlertErrRes.json();
  assert.equal(testAlertErrJson.sent,false);
  assert.ok(testAlertErrJson.error.includes('Simulated network failure'));
 }finally{
  await onSrv.close();
  await rm(tmp,{recursive:true,force:true}).catch(()=>{});
 }
});
