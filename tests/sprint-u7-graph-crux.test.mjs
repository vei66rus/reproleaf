import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {buildSiteArchitectureGraph} from '../src/site-graph.mjs';
import {openWorkspaceDb,saveCrawlSnapshot,getSnapshotGraphData} from '../src/workspace-store.mjs';
import {auditFieldCwv,extractCruxRecord,extractPsiMetrics,fetchCruxRecord} from '../src/psi-connector.mjs';
import {runSiteAudit} from '../src/site-audit.mjs';
import {exportCrawlHtml} from '../src/crawl-report.mjs';
import {startUiServer} from '../src/ui-server.mjs';

const repoRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const cliPath=path.join(repoRoot,'src','cli.mjs');

test('buildSiteArchitectureGraph produces deterministic radial, tree and force layouts with truncation and orphans',()=>{
 const pages=[
  {url:'https://graph.test/',status:200,depth:0,clickDepth:0,pageRank:0.42,incomingCount:2,outgoingCount:2,title:'Home'},
  {url:'https://graph.test/blog/a',status:200,depth:1,clickDepth:1,pageRank:0.25,incomingCount:1,outgoingCount:1,title:'Blog A'},
  {url:'https://graph.test/docs/intro',status:301,depth:1,clickDepth:1,pageRank:0.20,incomingCount:1,outgoingCount:1,title:'Docs'},
  {url:'https://graph.test/broken',status:404,depth:2,clickDepth:null,pageRank:0.05,incomingCount:0,outgoingCount:0,title:'Missing'}
 ];
 const edges=[
  {source:'https://graph.test/',target:'https://graph.test/blog/a'},
  {source:'https://graph.test/',target:'https://graph.test/blog/a'},
  {source:'https://graph.test/',target:'https://graph.test/docs/intro'},
  {source:'https://graph.test/blog/a',target:'https://graph.test/docs/intro'},
  {source:'https://graph.test/',target:'https://graph.test/'}
 ];

 for(const layout of ['radial','tree','force']){
  const g1=buildSiteArchitectureGraph({origin:'https://graph.test',startUrl:'https://graph.test/',pages,edges,layout});
  const g2=buildSiteArchitectureGraph({origin:'https://graph.test',startUrl:'https://graph.test/',pages,edges,layout});
  assert.deepEqual(g1,g2);
  assert.equal(g1.summary.renderedNodes,4);
  assert.equal(g1.summary.renderedEdges,3);
  assert.equal(g1.summary.orphanCount,1);
  assert.equal(g1.summary.errorCount,1);
  for(const n of g1.nodes){
   assert.ok(n.x>=60&&n.x<=1140);
   assert.ok(n.y>=60&&n.y<=700);
  }
 }

 const truncated=buildSiteArchitectureGraph({
  origin:'https://graph.test',
  startUrl:'https://graph.test/',
  totalSnapshotPages:4,
  pages,
  edges,
  maxNodes:2,
  maxEdges:1
 });
 assert.equal(truncated.summary.renderedNodes,2);
 assert.equal(truncated.summary.truncated,true);
 assert.equal(truncated.summary.renderedEdges,1);
 assert.equal(truncated.nodes[0].url,'https://graph.test/');
});

test('getSnapshotGraphData queries SQLite WAL CTE cleanly and returns null when missing',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u7-db-'));
 try{
  const {db}=await openWorkspaceDb(tmpDir);
  try{
   assert.equal(getSnapshotGraphData(db,999),null);
   const saved=saveCrawlSnapshot(db,{
    summary:{origin:'https://cte.test',startUrl:'https://cte.test/'},
    pages:[
     {url:'https://cte.test/',depth:0,status:200,ttfbMs:20,wordCount:200,title:'Home',h1:['Home'],canonical:'https://cte.test/',internalLinks:[{url:'https://cte.test/hub',anchor:'Hub'}],externalLinks:[]},
     {url:'https://cte.test/hub',depth:1,status:200,ttfbMs:25,wordCount:220,title:'Hub',h1:['Hub'],canonical:'https://cte.test/hub',internalLinks:[],externalLinks:[]}
    ],
    profile:{findings:[]},
    anomalies:{findings:[]}
   },{
    nodes:[
     {url:'https://cte.test/',clickDepth:0,pageRank:0.6,cheiRank:0.5,inDegree:1,outDegree:1},
     {url:'https://cte.test/hub',clickDepth:1,pageRank:0.4,cheiRank:0.1,inDegree:1,outDegree:0}
    ],
    summary:{orphanCount:0}
   });

   const graph=getSnapshotGraphData(db,saved.snapshotId,{layout:'tree',maxNodes:100,maxEdges:'invalid'});
   assert.equal(graph.layout,'tree');
   assert.equal(graph.summary.renderedNodes,2);
   assert.equal(graph.summary.renderedEdges,1);
   assert.equal(graph.edges[0].source,'https://cte.test/');
   assert.equal(graph.edges[0].target,'https://cte.test/hub');
  }finally{
   db.close();
  }
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('fetchCruxRecord supports offline records, live 404 origin fallback, SSRF block and key redaction',async()=>{
 await assert.rejects(
  ()=>fetchCruxRecord({url:'http://127.0.0.1/admin',allowNetwork:true,apiKey:'secret-crux-key-1234'},{fetchImpl:async()=>{throw Error('should not fetch');}}),
  /private|reserved|loopback/i
 );

 const offline=extractCruxRecord({
  record:{
   key:{url:'https://crux.test/page',formFactor:'PHONE'},
   collectionPeriod:{firstDate:{year:2026,month:11,day:1},lastDate:{year:2026,month:11,day:28}},
   metrics:{
    largest_contentful_paint:{percentiles:{p75:2100},histogram:[{density:0.8},{density:0.15},{density:0.05}]},
    interaction_to_next_paint:{percentiles:{p75:150},histogram:[{density:0.85},{density:0.1},{density:0.05}]},
    cumulative_layout_shift:{percentiles:{p75:'0.08'},histogram:[{density:0.9},{density:0.05},{density:0.05}]}
   }
  }
 });
 assert.equal(offline.source,'url');
 assert.equal(offline.overallCategory,'FAST');
 assert.equal(offline.metrics.lcpMs.category,'GOOD');
 assert.equal(offline.metrics.cls.value,0.08);
 assert.equal(offline.metrics.lcpMs.histogram.goodPct,80);

 const poorCruxCls=extractCruxRecord({
  record:{
   key:{url:'https://crux.test/bad-cls',formFactor:'PHONE'},
   metrics:{cumulative_layout_shift:{percentiles:{p75:'1.25'}}}
  }
 });
 assert.equal(poorCruxCls.metrics.cls.value,1.25);
 assert.equal(poorCruxCls.metrics.cls.category,'POOR');

 const psiSmallCls=extractPsiMetrics({
  loadingExperience:{metrics:{CUMULATIVE_LAYOUT_SHIFT_SCORE:{percentile:1,category:'GOOD'}}}
 });
 assert.equal(psiSmallCls.field.cls.value,0.01);

 const sentBodies=[];
 const fallbackRes=await fetchCruxRecord({
  url:'https://crux.test/deep-article',
  strategy:'mobile',
  apiKey:'secret-crux-key-9999',
  allowNetwork:true
 },{
  lookupAll:async()=>[{address:'93.184.216.34',family:4}],
  fetchImpl:async(_url,init)=>{
   sentBodies.push(JSON.parse(init.body));
   if(sentBodies.length===1){
    return new Response(JSON.stringify({error:{code:404,message:'data not found'}}),{status:404});
   }
   return new Response(JSON.stringify({
    record:{
     key:{origin:'https://crux.test',formFactor:'PHONE'},
     metrics:{
      largest_contentful_paint:{percentiles:{p75:4500}},
      experimental_time_to_first_byte:{percentiles:{p75:1900}}
     }
    }
   }),{status:200});
  }
 });
 assert.equal(sentBodies.length,2);
 assert.ok('url' in sentBodies[0]);
 assert.equal(sentBodies[1].origin,'https://crux.test');
 assert.equal(fallbackRes.originFallback,true);
 assert.equal(fallbackRes.metrics.lcpMs.category,'POOR');

 await assert.rejects(
  ()=>fetchCruxRecord({
   url:'https://crux.test/',
   apiKey:'super-secret-token-xyz',
   allowNetwork:true
  },{
   lookupAll:async()=>[{address:'93.184.216.34',family:4}],
   fetchImpl:async()=>{throw Error('Network error contacting ?key=super-secret-token-xyz');}
  }),
  err=>!err.message.includes('super-secret-token-xyz')
 );
});

test('auditFieldCwv, runSiteAudit --psi and exportCrawlHtml safely merge and render CrUX vs Lab vs Playwright telemetry',async()=>{
 const cruxJson={
  record:{
   key:{origin:'https://site.test',formFactor:'PHONE'},
   metrics:{
    largest_contentful_paint:{percentiles:{p75:4300}},
    interaction_to_next_paint:{percentiles:{p75:260}},
    cumulative_layout_shift:{percentiles:{p75:'0.14'}},
    first_contentful_paint:{percentiles:{p75:1900}},
    experimental_time_to_first_byte:{percentiles:{p75:950}}
   }
  }
 };
 const psiJson={
  loadingExperience:{
   overall_category:'SLOW',
   metrics:{
    LARGEST_CONTENTFUL_PAINT_MS:{percentile:4300,category:'POOR'}
   }
  },
  lighthouseResult:{
   categories:{performance:{score:0.44}},
   audits:{
    'largest-contentful-paint':{numericValue:4800},
    'cumulative-layout-shift':{numericValue:0.12},
    'total-blocking-time':{numericValue:380},
    'first-contentful-paint':{numericValue:2100}
   }
  }
 };

 const combined=await auditFieldCwv({
  url:'https://site.test/',
  strategy:'mobile',
  cruxResponse:cruxJson,
  psiResponse:psiJson,
  playwrightRender:{lcpMs:3100,cls:0.09,jsBytes:262144,hiddenWithoutJsPct:12}
 });
 assert.equal(combined.ok,false);
 assert.deepEqual(combined.dataSources,['crux','psi-field','psi-lab','playwright']);
 assert.equal(combined.field.lcpMs.percentile,4300);
 assert.equal(combined.lab.performanceScore,44);
 assert.equal(combined.localPlaywright.jsKb,256);
 assert.ok(combined.findings.some(f=>f.code==='CWV_FIELD_LCP_POOR'));
 assert.ok(combined.findings.some(f=>f.code==='PSI_LAB_SCORE_LOW'));

 const siteRes=await runSiteAudit({
  startUrl:'https://auditpsi.test/',
  allowNetwork:true,
  maxPages:1,
  includePsi:true,
  psiApiKey:'mock-psi-key-123'
 },{
  lookupAll:async()=>[{address:'93.184.216.34',family:4}],
  waitImpl:async()=>{},
  fetchImpl:async(url)=>{
   const u=String(url);
   if(u.startsWith('https://www.googleapis.com/pagespeedonline/')){
    return new Response(JSON.stringify(psiJson),{status:200,headers:{'content-type':'application/json'}});
   }
   if(u.startsWith('https://chromeuxreport.googleapis.com/')){
    return new Response(JSON.stringify(cruxJson),{status:200,headers:{'content-type':'application/json'}});
   }
   if(u.endsWith('/robots.txt')){
    return new Response('User-agent: *\nAllow: /\n',{status:200,headers:{'content-type':'text/plain'}});
   }
   if(u.endsWith('/sitemap.xml')){
    return new Response('Not found',{status:404});
   }
   if(u.endsWith('/llms.txt')){
    return new Response('# AuditPsi\n> Test\n\n- [Home](https://auditpsi.test/)\n',{status:200,headers:{'content-type':'text/plain'}});
   }
   return new Response('<!doctype html><html><head><title>AuditPsi &lt;script&gt;</title></head><body><h1>Main</h1><p>Hello world content words here for crawler.</p></body></html>',{status:200,headers:{'content-type':'text/html'}});
  }
 });
 assert.ok(siteRes.fieldMetrics);
 assert.equal(siteRes.fieldMetrics.lab.performanceScore,44);
 assert.ok(siteRes.audit.topIssues.some(f=>f.code==='CWV_FIELD_LCP_POOR'));

 const html=exportCrawlHtml(siteRes);
 assert.ok(html.includes('Core Web Vitals: 28-Day Field (CrUX) vs Lab (PSI)'));
 assert.ok(html.includes('44/100'));
 assert.ok(!html.includes('<script>alert(1)</script>'));
});

test('startUiServer serves Site Graph endpoint, UI controls and guarded CrUX/PSI endpoint',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u7-ui-'));
 try{
  const {db}=await openWorkspaceDb(tmpDir);
  const saved=saveCrawlSnapshot(db,{
   summary:{origin:'https://ui.test',startUrl:'https://ui.test/'},
   pages:[
    {url:'https://ui.test/',depth:0,status:200,ttfbMs:15,wordCount:180,title:'Home',h1:['Home'],canonical:'https://ui.test/',internalLinks:[{url:'https://ui.test/blog',anchor:'Blog'}],externalLinks:[]},
    {url:'https://ui.test/blog',depth:1,status:200,ttfbMs:18,wordCount:210,title:'Blog',h1:['Blog'],canonical:'https://ui.test/blog',internalLinks:[],externalLinks:[]}
   ],
   profile:{findings:[]},
   anomalies:{findings:[]}
  },{
   nodes:[
    {url:'https://ui.test/',clickDepth:0,pageRank:0.65,cheiRank:0.4,inDegree:1,outDegree:1},
    {url:'https://ui.test/blog',clickDepth:1,pageRank:0.35,cheiRank:0.1,inDegree:1,outDegree:0}
   ],
   summary:{orphanCount:0}
  });
  db.close();

  const roServer=await startUiServer({port:0,dir:tmpDir,allowNetwork:false});
  try{
   const html=await (await fetch(`${roServer.origin}/`)).text();
   const js=await (await fetch(`${roServer.origin}/app.js`)).text();
   assert.ok(html.includes('graph-export-png'));
   assert.ok(html.includes('site-graph-canvas'));
   assert.ok(js.includes('exportGraphPng'));
   assert.ok(js.includes('devicePixelRatio'));
   assert.ok(js.includes('/api/psi/check'));

   const graphRes=await fetch(`${roServer.origin}/api/snapshots/${saved.snapshotId}/graph?layout=force`);
   assert.equal(graphRes.status,200);
   const graphJson=await graphRes.json();
   assert.equal(graphJson.layout,'force');
   assert.equal(graphJson.summary.renderedNodes,2);

   const missingRes=await fetch(`${roServer.origin}/api/snapshots/9999/graph`);
   assert.equal(missingRes.status,404);

   const roPsi=await fetch(`${roServer.origin}/api/psi/check`,{
    method:'POST',
    headers:{'content-type':'application/json','X-Reproleaf-UI':'1'},
    body:JSON.stringify({url:'https://ui.test/',strategy:'mobile'})
   });
   assert.equal(roPsi.status,403);
  }finally{
   await roServer.close();
  }

  const rwServer=await startUiServer({
   port:0,
   dir:tmpDir,
   allowNetwork:true,
   lookupAll:async()=>[{address:'93.184.216.34',family:4}],
   fetchImpl:async()=>new Response(JSON.stringify({
    loadingExperience:{overall_category:'FAST',metrics:{LARGEST_CONTENTFUL_PAINT_MS:{percentile:1800,category:'GOOD'}}},
    lighthouseResult:{categories:{performance:{score:0.96}},audits:{'largest-contentful-paint':{numericValue:1700}}}
   }),{status:200,headers:{'content-type':'application/json'}})
  });
  try{
   const noHeader=await fetch(`${rwServer.origin}/api/psi/check`,{
    method:'POST',
    headers:{'content-type':'application/json'},
    body:JSON.stringify({url:'https://ui.test/',strategy:'mobile'})
   });
   assert.equal(noHeader.status,403);

   const credPsi=await fetch(`${rwServer.origin}/api/psi/check`,{
    method:'POST',
    headers:{'content-type':'application/json','X-Reproleaf-UI':'1'},
    body:JSON.stringify({url:'https://user:pass@ui.test/',strategy:'mobile'})
   });
   assert.equal(credPsi.status,400);

   const okPsi=await fetch(`${rwServer.origin}/api/psi/check`,{
    method:'POST',
    headers:{'content-type':'application/json','X-Reproleaf-UI':'1'},
    body:JSON.stringify({url:'https://ui.test/',strategy:'mobile'})
   });
   assert.equal(okPsi.status,200);
   const psiBody=await okPsi.json();
   assert.equal(psiBody.field.lcpMs.percentile,1800);
   assert.equal(psiBody.lab.performanceScore,96);
  }finally{
   await rwServer.close();
  }
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('CLI crux --file and --help expose Sprint U7 commands cleanly',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u7-cli-'));
 try{
  const helpOut=execFileSync(process.execPath,[cliPath,'--help'],{encoding:'utf8'});
  assert.ok(helpOut.includes('npx reproleaf crux'));
  assert.ok(helpOut.includes('--psi'));

  const cruxPath=path.join(tmpDir,'crux.json');
  await writeFile(cruxPath,JSON.stringify({
   record:{
    key:{url:'https://cli-crux.test/',formFactor:'PHONE'},
    metrics:{
     largest_contentful_paint:{percentiles:{p75:2200}},
     cumulative_layout_shift:{percentiles:{p75:'0.05'}}
    }
   }
  }),'utf8');

  const out=execFileSync(process.execPath,[cliPath,'crux','--file',cruxPath,'--url','https://cli-crux.test/'],{encoding:'utf8'});
  const parsed=JSON.parse(out);
  assert.equal(parsed.ok,true);
  assert.equal(parsed.field.lcpMs.percentile,2200);
  assert.equal(parsed.field.cls.value,0.05);
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});
