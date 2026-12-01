import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {watchSiteTemplates} from '../src/crawl-diff.mjs';
import {diffWatchRuns,formatWatchAlertText,sendWatchAlert,validateAlertDestination} from '../src/watch-monitor.mjs';
import {
 openWorkspaceDb,
 createWatchMonitor,
 listWatchMonitors,
 getWatchMonitor,
 updateWatchMonitor,
 deleteWatchMonitor,
 recordWatchRun,
 listWatchRuns,
 getLatestWatchRun
} from '../src/workspace-store.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';

const publicLookup=async()=>[{address:'93.184.216.34',family:4}];

function mockFetchFromMap(routes){
 return async(url)=>{
  const entry=routes[url];
  if(!entry)return new Response('Not found',{status:404,headers:{'content-type':'text/html'}});
  return new Response(entry.body||'',{
   status:entry.status??200,
   headers:entry.headers||{'content-type':'text/html; charset=utf-8'}
  });
 };
}

test('watchSiteTemplates checks /llms.txt soft-404, robots hash and slow TTFB',async()=>{
 const fetchFn=mockFetchFromMap({
  'https://studio.example.test/robots.txt':{status:200,body:'User-agent: *\nAllow: /\n',headers:{'content-type':'text/plain'}},
  'https://studio.example.test/llms.txt':{status:200,body:'<!doctype html><html><body>SPA fallback</body></html>',headers:{'content-type':'text/html'}},
  'https://studio.example.test/':{status:200,body:'<html><head><title>Home</title><link rel="canonical" href="https://studio.example.test/"></head><body><h1>Home</h1></body></html>'}
 });

 const res=await watchSiteTemplates({
  origin:'https://studio.example.test',
  allowNetwork:true,
  routes:['/'],
  checkRobots:true,
  checkLlmsTxt:true,
  maxTtfbMs:5000
 },{fetchImpl:fetchFn,lookupAll:publicLookup});

 assert.equal(res.ok,false);
 assert.ok(res.robotsHash&&res.robotsHash.length===16);
 assert.equal(res.llmsStatus,200);
 assert.equal(res.llmsHash,null);
 assert.ok(res.findings.some(f=>f.code==='WATCH_LLMS_TXT_HTML_FALLBACK'));
});

test('diffWatchRuns detects status regressions, noindex, canonical, title, h1, robots, llms and TTFB spikes',()=>{
 const prev={
  origin:'https://studio.example.test',
  ok:true,
  robotsHash:'aaaa1111bbbb2222',
  llmsHash:'cccc3333dddd4444',
  results:[{
   url:'https://studio.example.test/',
   status:200,
   ttfbMs:200,
   title:'Original Home',
   h1:'Main Heading',
   canonical:'https://studio.example.test/',
   noindex:false
  }]
 };
 const curr={
  origin:'https://studio.example.test',
  ok:false,
  robotsHash:'ffff9999eeee8888',
  llmsHash:'1111222233334444',
  summary:{totalRoutes:1,checkedRoutes:1,errors:2,warnings:0},
  findings:[{code:'WATCH_UNEXPECTED_NOINDEX',severity:'error',url:'https://studio.example.test/',message:'noindex'}],
  results:[{
   url:'https://studio.example.test/',
   status:503,
   ttfbMs:1200,
   title:'Broken Maintenance Title',
   h1:'Maintenance',
   canonical:'https://studio.example.test/maintenance',
   noindex:true
  }]
 };

 const diff=diffWatchRuns(prev,curr);
 assert.equal(diff.hasRegressions,true);
 assert.equal(diff.hasChanges,true);
 const types=new Set(diff.changes.map(c=>c.type));
 assert.ok(types.has('ROBOTS_TXT_CHANGED'));
 assert.ok(types.has('LLMS_TXT_CHANGED'));
 assert.ok(types.has('STATUS_REGRESSION'));
 assert.ok(types.has('NOINDEX_ADDED'));
 assert.ok(types.has('CANONICAL_CHANGED'));
 assert.ok(types.has('TITLE_CHANGED'));
 assert.ok(types.has('H1_CHANGED'));
 assert.ok(types.has('TTFB_SPIKE'));

 const alertText=formatWatchAlertText({name:'Studio Prod',origin:'https://studio.example.test'},curr,diff);
 assert.ok(alertText.includes('[Reproleaf Watch ALERT] Studio Prod'));
 assert.ok(alertText.includes('NOINDEX_ADDED'));

 const missingFilesDiff=diffWatchRuns(
  {origin:'https://studio.example.test',robotsHash:'aaaa1111bbbb2222',llmsHash:'cccc3333dddd4444',results:[]},
  {origin:'https://studio.example.test',ok:true,robotsHash:null,llmsHash:null,summary:{errors:0,warnings:1},results:[]}
 );
 assert.equal(missingFilesDiff.hasRegressions,true);
 assert.equal(missingFilesDiff.hasChanges,true);
 assert.ok(missingFilesDiff.changes.some(c=>c.type==='ROBOTS_TXT_CHANGED'&&c.severity==='error'&&c.after==='(missing)'));
 assert.ok(missingFilesDiff.changes.some(c=>c.type==='LLMS_TXT_CHANGED'&&c.severity==='error'&&c.after==='(missing)'));
});

test('sendWatchAlert blocks SSRF URLs, delivers Slack/Webhook payloads and protects Telegram tokens',async()=>{
 await assert.rejects(()=>validateAlertDestination({channel:'webhook',targetUrl:'http://127.0.0.1:8080/hook'}));
 await assert.rejects(()=>validateAlertDestination({channel:'slack',targetUrl:'http://169.254.169.254/latest/meta-data/'}));
 await assert.rejects(()=>validateAlertDestination({channel:'telegram',telegramChatId:'not valid!'}));

 const calls=[];
 const mockAlertFetch=async(url,init)=>{
  calls.push({url,body:JSON.parse(init.body)});
  return new Response('ok',{status:200});
 };

 const webhookRes=await sendWatchAlert({
  channel:'webhook',
  targetUrl:'https://alerts.example.test/hook',
  monitor:{id:1,name:'Studio',origin:'https://studio.example.test'},
  run:{ok:false,origin:'https://studio.example.test',summary:{checkedRoutes:1,totalRoutes:1,errors:1,warnings:0},findings:[]},
  diff:{hasRegressions:true,hasChanges:true,changes:[]}
 },{fetchImpl:mockAlertFetch,lookupAll:publicLookup});

 assert.equal(webhookRes.sent,true);
 assert.equal(calls[0].body.event,'reproleaf.watch.alert');

 const slackRes=await sendWatchAlert({
  channel:'slack',
  targetUrl:'https://hooks.slack.example.test/services/T1/B1/X1',
  monitor:{id:1,name:'Studio',origin:'https://studio.example.test'},
  run:{ok:false,origin:'https://studio.example.test',summary:{checkedRoutes:1,totalRoutes:1,errors:1,warnings:0},findings:[]},
  diff:{hasRegressions:true,hasChanges:true,changes:[]}
 },{fetchImpl:mockAlertFetch,lookupAll:publicLookup});

 assert.equal(slackRes.sent,true);
 assert.ok(typeof calls[1].body.text==='string');

 const badTg=await sendWatchAlert({
  channel:'telegram',
  telegramChatId:'@reproleaf_alerts',
  telegramToken:'invalid-token',
  monitor:{origin:'https://studio.example.test'},
  run:{ok:false,origin:'https://studio.example.test',summary:{}},
  diff:{changes:[]}
 },{fetchImpl:mockAlertFetch,lookupAll:publicLookup});
 assert.equal(badTg.sent,false);

 const tgToken='123456789:ABCDEF1234567890abcdef1234567890';
 const okTg=await sendWatchAlert({
  channel:'telegram',
  telegramChatId:'-1001234567890',
  telegramToken:tgToken,
  monitor:{name:'Studio',origin:'https://studio.example.test'},
  run:{ok:false,origin:'https://studio.example.test',summary:{checkedRoutes:1,totalRoutes:1,errors:1,warnings:0},findings:[]},
  diff:{hasRegressions:true,hasChanges:true,changes:[]}
 },{fetchImpl:mockAlertFetch,lookupAll:publicLookup});
 assert.equal(okTg.sent,true);
 assert.ok(!JSON.stringify(okTg).includes(tgToken));
});

test('workspace-store manages watch monitors, masks secrets and runs end-to-end watch + webhook alerts in ui-server',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p2-watch-'));
 let srv=null;
 let version=1;
 const deliveredHooks=[];

 const combinedFetch=async(url,init)=>{
  if(url==='https://hooks.example.test/reproleaf/secret-token-987654'){
   deliveredHooks.push(JSON.parse(init.body));
   return new Response('accepted',{status:200});
  }
  if(url==='https://studio.example.test/robots.txt'){
   return new Response('User-agent: *\nAllow: /\n',{status:200,headers:{'content-type':'text/plain'}});
  }
  if(url==='https://studio.example.test/llms.txt'){
   return new Response('# Studio\n- [Home](https://studio.example.test/)\n',{status:200,headers:{'content-type':'text/markdown'}});
  }
  if(url==='https://studio.example.test/'){
   if(version===1){
    return new Response('<html><head><title>Healthy Site</title><link rel="canonical" href="https://studio.example.test/"></head><body><h1>Healthy</h1></body></html>',{status:200,headers:{'content-type':'text/html'}});
   }
   return new Response('<html><head><title>Changed Title</title><meta name="robots" content="noindex"><link rel="canonical" href="https://studio.example.test/"></head><body><h1>Healthy</h1></body></html>',{status:200,headers:{'content-type':'text/html'}});
  }
  return new Response('Not found',{status:404});
 };

 try{
  const {db}=await openWorkspaceDb(tmpDir);
  const created=createWatchMonitor(db,{
   name:'Studio Monitor',
   origin:'https://studio.example.test',
   routes:['/'],
   intervalMinutes:30,
   alertChannel:'webhook',
   alertTarget:'https://hooks.example.test/reproleaf/secret-token-987654'
  });
  assert.ok(created.alertTargetMasked.includes('https://hooks.example.test/...987654'));
  assert.equal(listWatchMonitors(db).length,1);
  assert.equal(getWatchMonitor(db,created.id).name,'Studio Monitor');
  updateWatchMonitor(db,created.id,{enabled:false});
  assert.equal(getWatchMonitor(db,created.id).enabled,false);
  recordWatchRun(db,created.id,{
   run:{ok:true,checkedAt:'2026-11-30T10:00:00Z',summary:{checkedRoutes:1,errors:0,warnings:0},findings:[],results:[]},
   diff:{hasRegressions:false,hasChanges:false,changes:[]}
  });
  assert.equal(listWatchRuns(db,created.id).length,1);
  assert.ok(getLatestWatchRun(db,created.id));
  deleteWatchMonitor(db,created.id);
  assert.equal(listWatchMonitors(db).length,0);
  db.close();

  srv=await startUiServer({port:0,dir:tmpDir,allowNetwork:true,fetchImpl:combinedFetch,lookupAll:publicLookup});

  const csrfBlocked=await fetch(`${srv.origin}/api/watch/monitors`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({origin:'https://studio.example.test'})
  });
  assert.equal(csrfBlocked.status,403);

  const ssrfBlocked=await fetch(`${srv.origin}/api/watch/monitors`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({
    origin:'https://studio.example.test',
    routes:['/'],
    alertChannel:'webhook',
    alertTarget:'http://127.0.0.1:9000/internal'
   })
  });
  assert.equal(ssrfBlocked.status,400);

  const postRes=await fetch(`${srv.origin}/api/watch/monitors`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({
    name:'Studio Live Watch',
    origin:'https://studio.example.test',
    routes:['/'],
    checkRobots:true,
    checkLlmsTxt:true,
    alertChannel:'webhook',
    alertTarget:'https://hooks.example.test/reproleaf/secret-token-987654'
   })
  });
  assert.equal(postRes.status,201);
  const {monitor}=await postRes.json();
  assert.equal(monitor.alertTarget,undefined);
  assert.ok(!JSON.stringify(monitor).includes('secret-token-987654'));

  const run1Res=await fetch(`${srv.origin}/api/watch/monitors/${monitor.id}/run`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:'{}'
  });
  assert.equal(run1Res.status,200);
  const run1Json=await run1Res.json();
  assert.equal(run1Json.lastStatus,'ok');
  assert.equal(deliveredHooks.length,0);

  version=2;
  const run2Res=await fetch(`${srv.origin}/api/watch/monitors/${monitor.id}/run`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:'{}'
  });
  assert.equal(run2Res.status,200);
  const run2Json=await run2Res.json();
  assert.equal(run2Json.lastStatus,'alert');
  assert.ok(run2Json.diff.changes.some(c=>c.type==='NOINDEX_ADDED'));
  assert.ok(run2Json.diff.changes.some(c=>c.type==='TITLE_CHANGED'));
  assert.equal(run2Json.alertResult.sent,true);
  assert.equal(deliveredHooks.length,1);

  const histRes=await fetch(`${srv.origin}/api/watch/monitors/${monitor.id}/runs`);
  assert.equal(histRes.status,200);
  const histJson=await histRes.json();
  assert.equal(histJson.runs.length,2);

  const patchRes=await fetch(`${srv.origin}/api/watch/monitors/${monitor.id}`,{
   method:'PATCH',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({alertChannel:'none'})
  });
  assert.equal(patchRes.status,200);
  const patchJson=await patchRes.json();
  assert.equal(patchJson.monitor.alertChannel,'none');
  assert.equal(patchJson.monitor.alertTargetMasked,'');
 }finally{
  if(srv)await srv.close();
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('ui-client exposes Watch tab safely without innerHTML or template syntax errors',()=>{
 const html=renderUiHtml({version:'2.3.1',allowNetwork:true,dbPath:'local.sqlite'});
 assert.ok(html.includes('data-tab="watch"'));
 assert.ok(html.includes('id="watch-form"'));
 assert.ok(html.includes('id="watch-alert-channel"'));
 assert.doesNotMatch(uiClientScript,/innerHTML|outerHTML|insertAdjacentHTML|\beval\(/);
 assert.doesNotThrow(()=>new Function(uiClientScript));
});
