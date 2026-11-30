import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {
 getSnapshotOverview,
 getSnapshotPageDetail,
 openWorkspaceDb,
 querySnapshotFindings,
 querySnapshotPages,
 saveCrawlSnapshot
} from '../src/workspace-store.mjs';
import {startUiServer} from '../src/ui-server.mjs';

function makeSnapshotPayload({suffix='',withRegression=false}={}){
 const origin='https://workbench.test';
 const startUrl=`${origin}/`;
 return {
  summary:{origin,startUrl,crawledPages:4,blockedByRobotsCount:0,failedCount:0,discoveredCount:4,statusCounts:{'2xx':withRegression?3:4,...(withRegression?{'4xx':1}:{})}},
  profile:{
   summary:{errors:withRegression?1:0,warnings:0,avgTtfbMs:45},
   findings:withRegression?[{code:'HTTP_CLIENT_ERROR_4XX',severity:'error',url:`${origin}/dead`,message:'Crawled URL returned HTTP 404.'}]:[]
  },
  anomalies:{
   summary:{missingTitleCount:1,missingH1Count:1,duplicateTitleGroups:1,thinContentCount:1},
   findings:[
    {code:'CRAWL_MISSING_TITLE',severity:'error',url:`${origin}/orphan`,message:`Page has empty <title>: ${origin}/orphan`},
    {code:'CRAWL_MISSING_H1',severity:'warning',url:`${origin}/orphan`,message:`Page is missing an H1 heading: ${origin}/orphan`},
    {code:'CRAWL_DUPLICATE_TITLE',severity:'warning',url:`${origin}/dup-a`,message:'Duplicate title "Shared Title"'}
   ]
  },
  pages:[
   {
    url:`${origin}/`,
    finalUrl:`${origin}/`,
    depth:0,
    status:200,
    ttfbMs:30,
    wordCount:420,
    title:`Home ${suffix}`.trim(),
    h1:['Main Heading'],
    canonical:`${origin}/`,
    internalLinks:[
     {url:`${origin}/dup-a`,anchor:'Section A',rel:''},
     {url:`${origin}/dup-b`,anchor:'Section B',rel:''}
    ],
    externalLinks:[
     {url:'https://docs.example/guide',anchor:'External Docs',rel:'noopener'}
    ]
   },
   {
    url:`${origin}/dup-a`,
    finalUrl:`${origin}/dup-a`,
    depth:1,
    status:withRegression?404:200,
    ttfbMs:40,
    wordCount:300,
    title:'Shared Title',
    h1:['Dup A'],
    canonical:`${origin}/dup-a`,
    internalLinks:[],
    externalLinks:[]
   },
   {
    url:`${origin}/dup-b`,
    finalUrl:`${origin}/dup-b`,
    depth:1,
    status:200,
    ttfbMs:50,
    wordCount:280,
    title:'Shared Title',
    h1:['Dup B'],
    canonical:`${origin}/dup-b`,
    internalLinks:[],
    externalLinks:[]
   },
   {
    url:`${origin}/orphan`,
    finalUrl:`${origin}/orphan`,
    depth:2,
    status:200,
    ttfbMs:60,
    wordCount:40,
    title:'',
    h1:[],
    canonical:'',
    internalLinks:[],
    externalLinks:[]
   }
  ]
 };
}

function makeEquity(pages){
 return {
  summary:{totalNodes:pages.length,orphanCount:1},
  nodes:pages.map((p,i)=>({
   url:p.url,
   clickDepth:p.url.endsWith('/orphan')?null:p.depth,
   pageRank:Number((0.4-i*0.08).toFixed(4)),
   cheiRank:Number((0.3-i*0.05).toFixed(4)),
   inDegree:p.url.endsWith('/orphan')?0:1,
   outDegree:p.internalLinks.length
  }))
 };
}

function sendRawHostRequest(port,pathName,hostHeader){
 return new Promise((resolve,reject)=>{
  const req=http.request({host:'127.0.0.1',port,path:pathName,method:'GET',headers:{Host:hostHeader}},res=>{
   const chunks=[];
   res.on('data',c=>chunks.push(c));
   res.on('end',()=>resolve({status:res.statusCode,body:Buffer.concat(chunks).toString('utf8')}));
  });
  req.on('error',reject);
  req.end();
 });
}

test('workspace-store overview, slices, inspector detail and findings search work on SQLite WAL',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u3-store-'));
 try{
  const {db}=await openWorkspaceDb(tmpDir);
  try{
   const snapData=makeSnapshotPayload();
   const saved=saveCrawlSnapshot(db,snapData,makeEquity(snapData.pages));
   const overview=getSnapshotOverview(db,saved.snapshotId);
   assert.equal(overview.slices.totalPages,4);
   assert.equal(overview.slices.status2xx,4);
   assert.equal(overview.slices.orphanCount,1);
   assert.equal(overview.slices.missingTitleCount,1);
   assert.equal(overview.slices.missingH1Count,1);
   assert.equal(overview.slices.dupTitleCount,2);
   assert.equal(overview.findingsSummary.bySeverity.error,1);
   assert.equal(overview.findingsSummary.bySeverity.warning,2);

   const orphans=querySnapshotPages(db,saved.snapshotId,{statusBucket:'orphans'});
   assert.equal(orphans.total,1);
   assert.equal(orphans.pages[0].url,'https://workbench.test/orphan');

   const missingTitles=querySnapshotPages(db,saved.snapshotId,{statusBucket:'missing_title'});
   assert.equal(missingTitles.total,1);
   const missingH1s=querySnapshotPages(db,saved.snapshotId,{statusBucket:'missing_h1'});
   assert.equal(missingH1s.total,1);
   const dupTitles=querySnapshotPages(db,saved.snapshotId,{statusBucket:'dup_title'});
   assert.equal(dupTitles.total,2);

   const detail=getSnapshotPageDetail(db,saved.snapshotId,'https://workbench.test/');
   assert.equal(detail.page.url,'https://workbench.test/');
   assert.equal(detail.outgoingTotal,3);
   assert.equal(detail.outgoingLinks.some(l=>l.url==='https://docs.example/guide'&&l.is_internal===0),true);

   const inDetail=getSnapshotPageDetail(db,saved.snapshotId,'https://workbench.test/dup-a');
   assert.equal(inDetail.incomingTotal,1);
   assert.equal(inDetail.incomingLinks[0].url,'https://workbench.test/');
   assert.equal(inDetail.incomingLinks[0].anchor,'Section A');

   const fQuery=querySnapshotFindings(db,saved.snapshotId,{severity:'error',search:'orphan'});
   assert.equal(fQuery.total,1);
   assert.equal(fQuery.findings[0].code,'CRAWL_MISSING_TITLE');
  }finally{
   db.close();
  }
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('startUiServer enforces loopback security headers, serves workbench endpoints, and runs live audit job',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u3-ui-'));
 try{
  const {db}=await openWorkspaceDb(tmpDir);
  let snap1Id;
  let snap2Id;
  let firstFindingId;
  try{
   const baseSnap=makeSnapshotPayload({suffix:'v1',withRegression:false});
   const currSnap=makeSnapshotPayload({suffix:'v2',withRegression:true});
   snap1Id=saveCrawlSnapshot(db,baseSnap,makeEquity(baseSnap.pages)).snapshotId;
   const saved2=saveCrawlSnapshot(db,currSnap,makeEquity(currSnap.pages));
   snap2Id=saved2.snapshotId;
   firstFindingId=querySnapshotFindings(db,snap2Id,{}).findings[0].id;
  }finally{
   db.close();
  }

  const roServer=await startUiServer({port:0,dir:tmpDir,allowNetwork:false});
  try{
   const badHost=await sendRawHostRequest(roServer.port,'/api/meta',`evil.example:${roServer.port}`);
   assert.equal(badHost.status,403);

   const htmlRes=await fetch(`${roServer.origin}/`);
   assert.equal(htmlRes.status,200);
   assert.equal(htmlRes.headers.get('x-robots-tag'),'noindex, nofollow');
   assert.equal(htmlRes.headers.get('x-frame-options'),'DENY');
   const csp=htmlRes.headers.get('content-security-policy')||'';
   assert.ok(csp.includes("script-src 'self'"));
   assert.equal(csp.includes("script-src 'self' 'unsafe-inline'"),false);
   const htmlText=await htmlRes.text();
   assert.ok(htmlText.includes('<script src="/app.js" defer></script>'));

   const jsRes=await fetch(`${roServer.origin}/app.js`);
   assert.equal(jsRes.status,200);
   const jsText=await jsRes.text();
   assert.ok(jsText.includes('/api/snapshots/'));
   assert.equal(jsText.includes('innerHTML'),false);

   const robotsRes=await fetch(`${roServer.origin}/robots.txt`);
   assert.equal(robotsRes.status,200);
   assert.ok((await robotsRes.text()).includes('Disallow: /'));

   const noHeaderPatch=await fetch(`${roServer.origin}/api/findings/${firstFindingId}`,{
    method:'PATCH',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({status:'fixed'})
   });
   assert.equal(noHeaderPatch.status,403);

   const badOriginPatch=await fetch(`${roServer.origin}/api/findings/${firstFindingId}`,{
    method:'PATCH',
    headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1','Origin':'https://attacker.example'},
    body:JSON.stringify({status:'fixed'})
   });
   assert.equal(badOriginPatch.status,403);

   const goodPatch=await fetch(`${roServer.origin}/api/findings/${firstFindingId}`,{
    method:'PATCH',
    headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1','Origin':roServer.origin},
    body:JSON.stringify({status:'fixed'})
   });
   assert.equal(goodPatch.status,200);
   assert.equal((await goodPatch.json()).status,'fixed');

   const diffRes=await fetch(`${roServer.origin}/api/diff?before=${snap1Id}&after=${snap2Id}`);
   assert.equal(diffRes.status,200);
   const diffData=await diffRes.json();
   assert.equal(diffData.summary.statusRegressionCount,1);

   const csvRes=await fetch(`${roServer.origin}/api/snapshots/${snap2Id}/export?format=csv`);
   assert.equal(csvRes.status,200);
   assert.ok((await csvRes.text()).includes('https://workbench.test/dup-a'));

   const htmlExpRes=await fetch(`${roServer.origin}/api/snapshots/${snap2Id}/export?format=html`);
   assert.equal(htmlExpRes.status,200);
   assert.ok((await htmlExpRes.text()).includes('HTTP_CLIENT_ERROR_4XX'));

   const disabledAudit=await fetch(`${roServer.origin}/api/audit/start`,{
    method:'POST',
    headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1','Origin':roServer.origin},
    body:JSON.stringify({startUrl:'https://example.test/',maxPages:5})
   });
   assert.equal(disabledAudit.status,403);
  }finally{
   await roServer.close();
  }

  const publicLookup=async()=>[{address:'93.184.216.34',family:4}];
  const fetchImpl=async url=>{
   if(url==='https://liveui.test/robots.txt')return new Response('User-agent: *\nAllow: /\n',{status:200,headers:{'content-type':'text/plain'}});
   if(url==='https://liveui.test/llms.txt')return new Response('# Live\n- [Home](https://liveui.test/)\n',{status:200,headers:{'content-type':'text/markdown'}});
   return new Response('<!doctype html><html><head><title>Live UI Page</title><meta name="description" content="Desc"></head><body><h1>Live Header</h1><a href="/sub">Sub</a></body></html>',{status:200,headers:{'content-type':'text/html; charset=utf-8'}});
  };
  const rwServer=await startUiServer({port:0,dir:tmpDir,allowNetwork:true,fetchImpl,lookupAll:publicLookup,waitImpl:async()=>{}});
  try{
   const startRes=await fetch(`${rwServer.origin}/api/audit/start`,{
    method:'POST',
    headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1','Origin':rwServer.origin},
    body:JSON.stringify({startUrl:'https://liveui.test/',maxPages:5})
   });
   assert.equal(startRes.status,202);

   let meta;
   for(let i=0;i<40;i+=1){
    const mRes=await fetch(`${rwServer.origin}/api/meta`);
    meta=await mRes.json();
    if(meta.activeJob&&meta.activeJob.status!=='running')break;
    await new Promise(r=>setTimeout(r,25));
   }
   assert.equal(meta.activeJob.status,'done');
   assert.equal(meta.activeJob.crawledPages,2);

   const snapsRes=await fetch(`${rwServer.origin}/api/snapshots`);
   const snaps=(await snapsRes.json()).snapshots;
   assert.equal(snaps.length,3);
   assert.equal(snaps[0].origin,'https://liveui.test');
  }finally{
   await rwServer.close();
  }
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('CLI ui --help exits 0 and documents ui options',()=>{
 const cliPath=path.resolve('src/cli.mjs');
 const helpText=execFileSync(process.execPath,[cliPath,'ui','--help'],{encoding:'utf8'});
 assert.ok(helpText.includes('npx reproleaf ui'));
});
