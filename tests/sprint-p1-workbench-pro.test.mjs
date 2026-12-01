import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {
 openWorkspaceDb,
 saveCrawlSnapshot,
 finalizeCrawlSnapshot,
 beginCrawlSnapshot,
 appendCrawlPages,
 listProjects,
 getSnapshotOverview,
 getSnapshotArchitecture
} from '../src/workspace-store.mjs';
import {renderExecutiveClientReport} from '../src/executive-report.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';

function buildSampleCrawl(origin,errors=1,overall=84){
 return {
  summary:{origin,startUrl:`${origin}/`,crawledPages:5},
  profile:{
   summary:{avgTtfbMs:210,brokenInternalLinkCount:1,canonicalIssueCount:0},
   findings:[
    {code:'HTTP_4XX_ERROR',severity:'error',url:`${origin}/missing`,message:'Page returned HTTP 404.'},
    {code:'HTTP_SLOW_TTFB',severity:'warning',url:`${origin}/blog/guide`,message:'Page TTFB exceeded threshold.'}
   ].slice(0,errors>0?2:1)
  },
  anomalies:{summary:{duplicateTitleGroups:1,duplicateH1Groups:0,thinContentCount:0},findings:[]},
  audit:{
   scores:{overall,technical:overall+2,geo:overall-4},
   geo:{
    aiCrawler:{
     botsAllowed:6,
     botsBlocked:1,
     visibleWordsNoJs:420,
     bots:[
      {agent:'OAI-SearchBot',role:'search',status:'allowed',matchedRule:'/'},
      {agent:'GPTBot',role:'training',status:'blocked',matchedRule:'/private'}
     ]
    },
    llmsTxt:{present:true,valid:true,soft404:false,status:200,linkCount:18},
    schema:{checked:true,hasJsonLd:true,entities:3,errors:0,warnings:0}
   },
   linkEquity:{
    summary:{orphanCount:1,deadEndCount:1,maxClickDepth:3},
    topPages:[{url:`${origin}/`,pageRank:0.42,inDegree:3,outDegree:3,clickDepth:0}]
   },
   topIssues:[
    {code:'ORPHAN_PAGE',severity:'warning',url:`${origin}/blog/orphan-post`,message:'Orphan page has 0 incoming links.'}
   ]
  },
  pages:[
   {
    url:`${origin}/`,
    finalUrl:`${origin}/`,
    depth:0,
    status:200,
    ttfbMs:110,
    wordCount:500,
    title:'Main Hub — Cloud & Technical SEO',
    description:'Home overview',
    h1:['Cloud & Technical SEO'],
    canonical:`${origin}/`,
    internalLinks:[
     {url:`${origin}/blog`,anchor:'Blog',rel:''},
     {url:`${origin}/missing`,anchor:'Old page',rel:''}
    ],
    externalLinks:[]
   },
   {
    url:`${origin}/blog`,
    finalUrl:`${origin}/blog`,
    depth:1,
    status:200,
    ttfbMs:150,
    wordCount:400,
    title:'Technical SEO Engineering Articles',
    description:'Blog hub',
    h1:['Engineering Articles'],
    canonical:`${origin}/blog`,
    internalLinks:[
     {url:`${origin}/blog/guide`,anchor:'Guide',rel:''},
     {url:`${origin}/old-guide`,anchor:'Moved Guide',rel:''}
    ],
    externalLinks:[]
   },
   {
    url:`${origin}/blog/guide`,
    finalUrl:`${origin}/blog/guide`,
    depth:2,
    status:200,
    ttfbMs:220,
    wordCount:900,
    title:'Duplicate Article Title',
    description:'Deep guide',
    h1:['Duplicate Heading'],
    canonical:`${origin}/blog/guide`,
    internalLinks:[],
    externalLinks:[]
   },
   {
    url:`${origin}/blog/orphan-post`,
    finalUrl:`${origin}/blog/orphan-post`,
    depth:1,
    status:200,
    ttfbMs:190,
    wordCount:650,
    title:'Duplicate Article Title',
    description:'Orphan article about engineering articles',
    h1:['Duplicate Heading'],
    canonical:`${origin}/blog/orphan-post`,
    internalLinks:[],
    externalLinks:[]
   },
   {
    url:`${origin}/old-guide`,
    finalUrl:`${origin}/blog/guide`,
    depth:1,
    status:301,
    ttfbMs:90,
    wordCount:0,
    title:'',
    h1:[],
    canonical:'',
    internalLinks:[],
    externalLinks:[]
   },
   {
    url:`${origin}/missing`,
    finalUrl:`${origin}/missing`,
    depth:1,
    status:404,
    ttfbMs:80,
    wordCount:0,
    title:'',
    h1:[],
    canonical:'',
    internalLinks:[],
    externalLinks:[]
   }
  ]
 };
}

test('workspace-store persists audit metadata, computes multi-project trends and architecture opportunities',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p1-store-'));
 try{
  const {db}=await openWorkspaceDb(tmpDir);
  const origin='https://studio.example.test';

  const r1=buildSampleCrawl(origin,1,78);
  const le1={
   summary:{orphanCount:1,deadEndCount:2,maxClickDepth:2},
   nodes:[
    {url:`${origin}/`,clickDepth:0,pageRank:0.42,cheiRank:0.1,inDegree:0,outDegree:2},
    {url:`${origin}/blog`,clickDepth:1,pageRank:0.31,cheiRank:0.2,inDegree:1,outDegree:2},
    {url:`${origin}/blog/guide`,clickDepth:2,pageRank:0.15,cheiRank:0.0,inDegree:1,outDegree:0},
    {url:`${origin}/blog/orphan-post`,clickDepth:null,pageRank:0.05,cheiRank:0.0,inDegree:0,outDegree:0},
    {url:`${origin}/old-guide`,clickDepth:1,pageRank:0.04,cheiRank:0.0,inDegree:1,outDegree:0},
    {url:`${origin}/missing`,clickDepth:1,pageRank:0.03,cheiRank:0.0,inDegree:1,outDegree:0}
   ]
  };
  saveCrawlSnapshot(db,r1,le1,{createdAt:'2026-11-28T10:00:00Z'});

  const began=beginCrawlSnapshot(db,{origin,startUrl:`${origin}/`,createdAt:'2026-11-30T10:00:00Z'});
  const r2=buildSampleCrawl(origin,0,91);
  appendCrawlPages(db,began.snapshotId,r2.pages);
  finalizeCrawlSnapshot(db,began.snapshotId,{crawlReport:r2,linkEquity:le1});

  saveCrawlSnapshot(db,{
   summary:{origin:'https://legacy.example.test',startUrl:'https://legacy.example.test/',crawledPages:1},
   profile:{summary:{},findings:[{code:'LEGACY_ERR',severity:'error',url:'https://legacy.example.test/',message:'err'}]},
   anomalies:{summary:{},findings:[]},
   pages:[{url:'https://legacy.example.test/',status:200,depth:0,title:'Legacy',h1:['Legacy']}]
  },null,{createdAt:'2026-11-29T10:00:00Z'});

  const projects=listProjects(db);
  assert.equal(projects.length,2);
  const studio=projects.find(p=>p.origin===origin);
  assert.ok(studio);
  assert.equal(studio.snapshotCount,2);
  assert.equal(studio.trend.length,2);
  assert.equal(studio.trend[0].overallScore,78);
  assert.equal(studio.trend[1].overallScore,91);

  const legacy=projects.find(p=>p.origin==='https://legacy.example.test');
  assert.ok(legacy);
  assert.equal(legacy.latestGeoScore,null);
  assert.equal(legacy.latestTechnicalScore,92);

  const ov=getSnapshotOverview(db,began.snapshotId);
  assert.equal(ov.scores.overall,91);
  assert.equal(ov.summary.audit.geo.llmsTxt.valid,true);

  const arch=getSnapshotArchitecture(db,began.snapshotId);
  assert.equal(arch.summary.brokenInternalLinkCount,1);
  assert.equal(arch.summary.redirectedInternalLinkCount,1);
  assert.equal(arch.summary.duplicateTitleGroupCount,1);
  assert.equal(arch.summary.duplicateH1GroupCount,1);
  assert.ok(arch.linkOpportunities.length>=1);
  assert.equal(arch.linkOpportunities[0].targetUrl,`${origin}/blog/orphan-post`);
  assert.ok(arch.linkOpportunities[0].suggestedDonors.some(d=>d.url===`${origin}/blog`));

  db.close();
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('renderExecutiveClientReport outputs safe print-ready white-label HTML with escaped inputs',()=>{
 const overview={
  id:7,
  origin:'https://studio.example.test',
  startUrl:'https://studio.example.test/',
  createdAt:'2026-11-30T12:00:00Z',
  crawledPages:20,
  scores:{overall:88,technical:90,geo:85},
  slices:{totalPages:20,nonIndexableCount:2,canonicalisedCount:1,status4xx:1,status5xx:0},
  hints:[{severity:'warning',code:'HTTP_SLOW_TTFB',affectedCount:3,pctOfSite:15,sampleMessage:'Slow TTFB'}],
  summary:{
   profile:{avgTtfbMs:180},
   linkEquity:{orphanCount:1,deadEndCount:2,maxClickDepth:2},
   audit:{
    geo:{
     llmsTxt:{present:true,valid:true,soft404:false,linkCount:14},
     schema:{hasJsonLd:true,entities:4},
     aiCrawler:{visibleWordsNoJs:510,bots:[{agent:'OAI-SearchBot',role:'search',status:'allowed',matchedRule:'(default allow)'}]}
    },
    linkEquity:{topPages:[{url:'https://studio.example.test/',pageRank:0.35,inDegree:5,outDegree:8,clickDepth:0}]}
   }
  }
 };
 const html=renderExecutiveClientReport({
  overview,
  trend:[
   {id:6,createdAt:'2026-11-28T10:00:00Z',crawledPages:18,overallScore:80,errors:2,warnings:4},
   {id:7,createdAt:'2026-11-30T12:00:00Z',crawledPages:20,overallScore:88,errors:0,warnings:1}
  ],
  options:{
   clientName:'NordicWeb <script>alert(1)</script> Corp',
   agencyName:'Custom "Agency" & Co',
   preparedFor:'Elena <img src=x onerror=alert(2)>',
   notes:'Audit note'
  }
 });

 assert.doesNotMatch(html,/<script\b/i);
 assert.ok(html.includes('NordicWeb &lt;script&gt;alert(1)&lt;/script&gt; Corp'));
 assert.ok(html.includes('Custom &quot;Agency&quot; &amp; Co'));
 assert.ok(html.includes('@media print'));
 assert.ok(html.includes('Historical Crawl Trend'));
 assert.ok(html.includes('AI &amp; GEO Search Readiness'));
 assert.ok(html.includes('OAI-SearchBot'));
 assert.ok(html.includes('3 (15%)'));
 assert.ok(html.includes('Slow TTFB'));
});

test('ui-server serves projects, architecture, client report and log/csv tools with strict CSRF and CSP guards',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p1-srv-'));
 let srv=null;
 try{
  const {db}=await openWorkspaceDb(tmpDir);
  const origin='https://studio.example.test';
  const r=buildSampleCrawl(origin,1,86);
  const {snapshotId}=saveCrawlSnapshot(db,r,{
   summary:{orphanCount:1},
   nodes:r.pages.map((p,i)=>({url:p.url,clickDepth:p.depth,pageRank:0.4-i*0.05,cheiRank:0.1,inDegree:i===3?0:1,outDegree:p.internalLinks.length}))
  });
  db.close();

  srv=await startUiServer({port:0,dir:tmpDir,allowNetwork:false});

  const projRes=await fetch(`${srv.origin}/api/projects`);
  assert.equal(projRes.status,200);
  const projJson=await projRes.json();
  assert.equal(projJson.projects.length,1);
  assert.equal(projJson.projects[0].latestOverallScore,86);

  const archRes=await fetch(`${srv.origin}/api/snapshots/${snapshotId}/architecture`);
  assert.equal(archRes.status,200);
  const archJson=await archRes.json();
  assert.equal(archJson.summary.brokenInternalLinkCount,1);

  const repRes=await fetch(`${srv.origin}/api/snapshots/${snapshotId}/report?agency=Studio+One&download=1`);
  assert.equal(repRes.status,200);
  assert.ok(repRes.headers.get('content-disposition').includes(`reproleaf-client-report-${snapshotId}.html`));
  assert.ok(repRes.headers.get('content-security-policy').includes("default-src 'none'"));
  const repHtml=await repRes.text();
  assert.ok(repHtml.includes('Studio One'));

  const blockedLog=await fetch(`${srv.origin}/api/tools/access-logs`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({rawLog:'1.2.3.4 - - [30/Nov/2026:12:00:00 +0000] "GET / HTTP/1.1" 200 100 "-" "Googlebot/2.1"'})
  });
  assert.equal(blockedLog.status,403);

  const logRes=await fetch(`${srv.origin}/api/tools/access-logs`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({
    rawLog:'66.249.66.1 - - [30/Nov/2026:12:00:00 +0000] "GET / HTTP/1.1" 200 100 "-" "Googlebot/2.1"\n1.1.1.1 - - [30/Nov/2026:12:00:01 +0000] "GET /bad HTTP/1.1" 500 50 "-" "GPTBot/1.0"',
    snapshotId
   })
  });
  assert.equal(logRes.status,200);
  const logJson=await logRes.json();
  assert.equal(logJson.summary.botHits,2);
  assert.equal(logJson.summary.wasteOn5xx,1);

  const badCsvRes=await fetch(`${srv.origin}/api/tools/webmaster-csv`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({csvText:'keyword,volume\nseo,100'})
  });
  assert.equal(badCsvRes.status,400);

  const gscRes=await fetch(`${srv.origin}/api/tools/webmaster-csv`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({
    csvText:'Query,Page,Clicks,Impressions,Position\nseo audit,https://studio.example.test/,10,1000,6.0\nseo audit,https://studio.example.test/blog,5,500,9.0',
    minImpressions:50
   })
  });
  assert.equal(gscRes.status,200);
  const gscJson=await gscRes.json();
  assert.equal(gscJson.summary.quickWinCount,2);
  assert.equal(gscJson.summary.cannibalizationCount,1);
 }finally{
  if(srv)await srv.close();
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('ui-client exposes Sprint P1 commercial tabs without unsafe DOM patterns',()=>{
 const html=renderUiHtml({version:'2.3.1',allowNetwork:true,dbPath:'local.sqlite'});
 assert.ok(html.includes('id="project-select"'));
 assert.ok(html.includes('id="open-report-btn"'));
 assert.ok(html.includes('id="audit-render-js"'));
 assert.ok(html.includes('data-tab="geo"'));
 assert.ok(html.includes('data-tab="architecture"'));
 assert.ok(html.includes('data-tab="tools"'));
 assert.doesNotMatch(uiClientScript,/innerHTML|outerHTML|insertAdjacentHTML|\beval\(/);
 assert.doesNotThrow(()=>new Function(uiClientScript));
});
