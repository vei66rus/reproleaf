import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {
 buildDetailedInspection,
 buildShareableAuditCardSvg,
 buildWorkbenchHandoffPayload
} from '../integrations/chrome-extension/handoff-core.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';
import {root} from '../src/catalog.mjs';

test('Sprint P18 buildShareableAuditCardSvg renders bilingual 1200x630 executive card and escapes XSS payloads',()=>{
 const maliciousSnap={
  url:'https://audit-demo.example/pricing/%3Cscript%3E?q=<script>alert(1)</script>',
  origin:'https://audit-demo.example',
  title:'Pricing <img src=x onerror=alert(2)> Plans',
  description:'Transparent plans with technical SEO, AI search optimization, and fast SSR.',
  canonical:'https://audit-demo.example/pricing',
  robots:'index, follow',
  hasViewport:true,
  htmlLang:'en',
  wordCount:820,
  headings:[{level:1,text:'Pricing Plans'},{level:2,text:'Comparison'}],
  links:[{href:'https://audit-demo.example/docs',anchor:'Docs',rel:'',isInternal:true}],
  images:[{src:'https://audit-demo.example/hero.webp',alt:'Hero',hasAlt:true,width:'800',height:'400',loading:'eager'}],
  jsonLdTypes:['Product'],
  jsonLdErrors:0,
  cwv:{ttfbMs:190,fcpMs:620,lcpMs:1240,cls:0.02,transferKb:28,protocol:'h2'},
  geoProbe:{
   robots:{status:200,contentType:'text/plain',text:'User-agent: OAI-SearchBot\nAllow: /\nUser-agent: GPTBot\nDisallow: /\n'},
   llms:{status:200,contentType:'text/markdown',text:'# Pricing Docs\n> Product tiers\n- [API](https://audit-demo.example/api)'}
  }
 };
 const modelEn=buildDetailedInspection(maliciousSnap,'en');
 modelEn.overview.evaluation.findings=[{severity:'warning',code:'xss-check',message:'Avoid <script>alert(1)</script> tags'}];
 modelEn.techDiff={ok:true,status:200,redirected:false,headers:{},diff:{hiddenWithoutJsPct:12,warnings:[],rows:[]}};
 const svgEn=buildShareableAuditCardSvg(maliciousSnap,modelEn,'en');

 assert.match(svgEn,/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1200" height="630" viewBox="0 0 1200 630">/);
 assert.ok(svgEn.includes('REPROLEAF'));
 assert.ok(svgEn.includes('Technical SEO &amp; AI/GEO Scorecard'));
 assert.ok(svgEn.includes('Valid (1 links)'));
 assert.ok(svgEn.includes('5/5 Allowed'));
 assert.ok(svgEn.includes('Hidden w/o JS: 12%'));
 assert.ok(svgEn.includes('evolkov.tech/tools/reproleaf'));
 assert.doesNotMatch(svgEn,/<script|<foreignObject|<img/i);
 assert.ok(svgEn.includes('&lt;script&gt;'));

 const modelRu=buildDetailedInspection(maliciousSnap,'ru');
 const svgRu=buildShareableAuditCardSvg(maliciousSnap,modelRu,'ru');
 assert.ok(svgRu.includes('Карта аудита: SEO и AI/GEO'));
 assert.ok(svgRu.includes('Проверено в Reproleaf'));
});

test('Sprint P18 buildWorkbenchHandoffPayload handles SERP Top-10 and single-page modes cleanly',()=>{
 const serpSnap={
  url:'https://www.google.com/search?q=technical+seo+audit',
  title:'technical seo audit - Google Search',
  serp:{
   isSerp:true,
   engine:'google',
   query:'technical seo audit',
   results:[
    {position:1,url:'https://first.example/audit',title:'First Guide'},
    {position:2,url:'javascript:alert(1)',title:'Unsafe'},
    {position:3,url:'https://first.example/audit',title:'Duplicate'},
    {position:4,url:'https://second.example/checklist',title:'Second Checklist'}
   ]
  }
 };
 const serpModel=buildDetailedInspection(serpSnap,'en');
 const serpPayload=buildWorkbenchHandoffPayload(serpSnap,serpModel);
 assert.equal(serpPayload.mode,'serp');
 assert.equal(serpPayload.query,'technical seo audit');
 assert.deepEqual(serpPayload.urls,['https://first.example/audit','https://second.example/checklist']);
 assert.equal(serpPayload.results.length,2);

 const pageSnap={url:'https://landing.example/platform',title:'Platform Overview',wordCount:450};
 const pageModel=buildDetailedInspection(pageSnap,'en');
 const pagePayload=buildWorkbenchHandoffPayload(pageSnap,pageModel);
 assert.equal(pagePayload.mode,'page');
 assert.equal(pagePayload.url,'https://landing.example/platform');
 assert.ok(Number.isFinite(pagePayload.overallScore));
});

test('Sprint P18 bridge endpoints enforce strict chrome-extension CORS, CSRF header, schema bounds, and one-time read',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p18-bridge-'));
 const srv=await startUiServer({dir:tmpDir,port:0,allowNetwork:false});
 const validExtOrigin='chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
 try{
  const preflightBad=await fetch(`${srv.origin}/api/bridge/handoff`,{
   method:'OPTIONS',
   headers:{Origin:'https://evil.example'}
  });
  assert.equal(preflightBad.status,403);

  const preflightOk=await fetch(`${srv.origin}/api/bridge/handoff`,{
   method:'OPTIONS',
   headers:{Origin:validExtOrigin}
  });
  assert.equal(preflightOk.status,204);
  assert.equal(preflightOk.headers.get('access-control-allow-origin'),validExtOrigin);

  const noCsrf=await fetch(`${srv.origin}/api/bridge/handoff`,{
   method:'POST',
   headers:{Origin:validExtOrigin,'Content-Type':'application/json'},
   body:JSON.stringify({mode:'page',url:'https://example.com/'})
  });
  assert.equal(noCsrf.status,403);

  const evilOrigin=await fetch(`${srv.origin}/api/bridge/handoff`,{
   method:'POST',
   headers:{Origin:'https://evil.example','Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({mode:'page',url:'https://example.com/'})
  });
  assert.equal(evilOrigin.status,403);

  const otherRouteExt=await fetch(`${srv.origin}/api/workspace/demo-seed`,{
   method:'POST',
   headers:{Origin:validExtOrigin,'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:'{}'
  });
  assert.equal(otherRouteExt.status,403);

  const badScheme=await fetch(`${srv.origin}/api/bridge/handoff`,{
   method:'POST',
   headers:{Origin:validExtOrigin,'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({mode:'page',url:'javascript:alert(1)'})
  });
  assert.equal(badScheme.status,400);

  const postOk=await fetch(`${srv.origin}/api/bridge/handoff`,{
   method:'POST',
   headers:{Origin:validExtOrigin,'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({
    mode:'serp',
    url:'https://www.google.com/search?q=ai+geo+seo',
    query:'ai geo seo',
    urls:['https://alpha.example/geo','https://beta.example/llms-txt']
   })
  });
  assert.equal(postOk.status,200);
  assert.equal(postOk.headers.get('access-control-allow-origin'),validExtOrigin);
  const posted=await postOk.json();
  assert.equal(posted.ok,true);
  assert.match(posted.handoffId,/^[a-f0-9]{32}$/);
  assert.equal(posted.workbenchUrl,`${srv.origin}/?handoff=${posted.handoffId}`);

  const readOnce=await fetch(`${srv.origin}/api/bridge/handoff/${posted.handoffId}`);
  assert.equal(readOnce.status,200);
  const readData=await readOnce.json();
  assert.equal(readData.ok,true);
  assert.equal(readData.handoff.mode,'serp');
  assert.equal(readData.handoff.query,'ai geo seo');
  assert.deepEqual(readData.handoff.urls,['https://alpha.example/geo','https://beta.example/llms-txt']);

  const readReplay=await fetch(`${srv.origin}/api/bridge/handoff/${posted.handoffId}`);
  assert.equal(readReplay.status,404);
 }finally{
  await srv.close();
  await rm(tmpDir,{recursive:true,force:true}).catch(()=>{});
 }
});

test('Sprint P18 UI client, API catalog, and CWS launch docs are valid and consistent',async()=>{
 assert.doesNotThrow(()=>new Function(uiClientScript));
 assert.doesNotMatch(uiClientScript,/innerHTML|outerHTML|insertAdjacentHTML/);
 assert.ok(uiClientScript.includes('/api/bridge/handoff/'));
 const html=renderUiHtml({version:'3.0.0',allowNetwork:false,dbPath:'local.sqlite'});
 assert.ok(html.includes('id="handoff-banner"'));
 assert.equal(buildStudioApiCatalog('http://127.0.0.1:4179').endpoints.length,35);

 const checklist=await readFile(path.join(root,'integrations','chrome-extension','STORE-CHECKLIST.md'),'utf8');
 assert.ok(checklist.includes('reproleaf-chrome-extension-3.0.0.zip'));
 assert.ok(checklist.includes('1280x800'));

 const listing=await readFile(path.join(root,'docs','CHROME-WEB-STORE-LISTING.md'),'utf8');
 assert.ok(listing.includes('Audit Card (PNG)'));
 assert.ok(listing.includes('127.0.0.1:4179'));
});
