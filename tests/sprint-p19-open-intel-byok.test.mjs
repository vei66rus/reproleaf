import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {
 maskSecretValue,
 parseDuckDuckGoHtml,
 runDomainOpenIntel,
 runLiveSearch
} from '../src/open-intel.mjs';
import {
 deleteWorkspaceIntegration,
 getWorkspaceIntegrationRaw,
 listWorkspaceIntegrationsMasked,
 openWorkspaceDb,
 saveWorkspaceIntegration
} from '../src/workspace-store.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';

test('Sprint P19 parseDuckDuckGoHtml extracts decoded organic URLs and rejects unsafe schemes',()=>{
 const sampleHtml=`<!doctype html><html><body>
  <div class="result"><a class="result__a" href="https://duckduckgo.com/l/?uddg=https%3A%2F%2Fevolkov.tech%2Fen%2Ftools%2Freproleaf%2F">Reproleaf Suite</a><a class="result__snippet">Free technical SEO &amp; AI/GEO inspector.</a></div>
  <div class="result"><a class="result__a" href="https://duckduckgo.com/l/?uddg=javascript%3Aalert(1)">Bad Link</a></div>
  <div class="result"><a class="result__a" href="https://competitor.example/crawler">Crawler Guide</a><span class="result__snippet">Crawl up to 25k URLs.</span></div>
 </body></html>`;

 const rows=parseDuckDuckGoHtml(sampleHtml,10);
 assert.equal(rows.length,2);
 assert.equal(rows[0].position,1);
 assert.equal(rows[0].url,'https://evolkov.tech/en/tools/reproleaf/');
 assert.equal(rows[0].domain,'evolkov.tech');
 assert.match(rows[0].snippet,/AI\/GEO inspector/);
 assert.equal(rows[1].url,'https://competitor.example/crawler');
});

test('Sprint P19 local SQLite BYOK vault persists keys and strictly masks previews',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p19-vault-'));
 try{
  const {db}=await openWorkspaceDb(tmpDir);
  const rawOprSecret='opr-secret-9876543210-alpha';
  const rawDfsPass='dfs-secret-password-xyz99';

  saveWorkspaceIntegration(db,'openpagerank',{apiKey:rawOprSecret});
  saveWorkspaceIntegration(db,'dataforseo',{login:'seo-team@example.com',password:rawDfsPass});

  const masked=listWorkspaceIntegrationsMasked(db);
  const serialized=JSON.stringify(masked);
  assert.ok(!serialized.includes(rawOprSecret));
  assert.ok(!serialized.includes(rawDfsPass));
  assert.equal(maskSecretValue(rawOprSecret),'op...ha');

  const oprMeta=masked.providers.find(p=>p.id==='openpagerank');
  const dfsMeta=masked.providers.find(p=>p.id==='dataforseo');
  assert.equal(oprMeta.configured,true);
  assert.equal(oprMeta.maskedPreview,'op...ha');
  assert.equal(dfsMeta.configured,true);

  const rawLoaded=getWorkspaceIntegrationRaw(db,'openpagerank');
  assert.equal(rawLoaded.apiKey,rawOprSecret);

  const del=deleteWorkspaceIntegration(db,'openpagerank');
  assert.equal(del.deleted,true);
  const afterDel=listWorkspaceIntegrationsMasked(db).providers.find(p=>p.id==='openpagerank');
  assert.equal(afterDel.configured,false);
  db.close();
 }finally{
  await rm(tmpDir,{recursive:true,force:true}).catch(()=>{});
 }
});

test('Sprint P19 runLiveSearch & runDomainOpenIntel orchestrate free open sources and optional BYOK keys',async()=>{
 const mockLookup=async()=>[{address:'93.184.216.34',family:4}];
 const mockFetch=async url=>{
  const target=String(url);
  if(target.startsWith('https://html.duckduckgo.com/html/')){
   return new Response(
    '<div class="result"><a class="result__a" href="https://evolkov.tech/tools/reproleaf/">Reproleaf</a><a class="result__snippet">SEO audit suite</a></div>',
    {status:200,headers:{'content-type':'text/html'}}
   );
  }
  if(target.includes('.wikipedia.org/w/api.php')){
   return new Response(
    JSON.stringify(['technical seo',['Search engine optimization'],['Technical optimization practice'],['https://en.wikipedia.org/wiki/Search_engine_optimization']]),
    {status:200,headers:{'content-type':'application/json'}}
   );
  }
  if(target.startsWith('https://suggestqueries.google.com/')){
   return new Response(
    JSON.stringify(['technical seo',['how to do technical seo audit','technical seo checklist']]),
    {status:200,headers:{'content-type':'application/json'}}
   );
  }
  if(target.startsWith('https://openpagerank.com/api/v1.0/getPageRank')){
   return new Response(
    JSON.stringify({response:[{domain:'evolkov.tech',page_rank_decimal:5.8,page_rank_integer:6,rank:'142000',status_code:200}]}),
    {status:200,headers:{'content-type':'application/json'}}
   );
  }
  if(target==='https://index.commoncrawl.org/collinfo.json'){
   return new Response(
    JSON.stringify([{id:'CC-MAIN-2026-10','cdx-api':'https://index.commoncrawl.org/CC-MAIN-2026-10-index'}]),
    {status:200,headers:{'content-type':'application/json'}}
   );
  }
  if(target.startsWith('https://index.commoncrawl.org/CC-MAIN-2026-10-index')){
   return new Response(
    [
     JSON.stringify({url:'https://evolkov.tech/',status:'200',mime:'text/html',timestamp:'20260301120000'}),
     JSON.stringify({url:'https://evolkov.tech/tools/reproleaf/',status:'200',mime:'text/html',timestamp:'20260302120000'})
    ].join('\n'),
    {status:200,headers:{'content-type':'application/x-ndjson'}}
   );
  }
  if(target.startsWith('https://web.archive.org/cdx/search/cdx')){
   return new Response(
    JSON.stringify([
     ['timestamp','original','mimetype','statuscode'],
     ['20240101000000','https://evolkov.tech/','text/html','200'],
     ['20250601000000','https://evolkov.tech/tools/reproleaf/','text/html','200']
    ]),
    {status:200,headers:{'content-type':'application/json'}}
   );
  }
  if(target==='https://api.dataforseo.com/v3/backlinks/summary/live'){
   return new Response(
    JSON.stringify({cost:0.02,tasks:[{result:[{rank:412,backlinks:1850,referring_domains:140,referring_main_domains:118,broken_backlinks:3,broken_pages:1,backlinks_nofollow:320,backlinks_spam_score:4}]}]}),
    {status:200,headers:{'content-type':'application/json'}}
   );
  }
  throw Error(`Unexpected fetch URL in mock: ${target}`);
 };

 const searchRes=await runLiveSearch(
  {query:'technical seo',provider:'auto',locale:'en',country:'us',limit:10},
  {credentials:{openpagerank:{apiKey:'opr-test-123456'}},fetchImpl:mockFetch,waitImpl:async()=>{}}
 );
 assert.equal(searchRes.ok,true);
 assert.equal(searchRes.providerUsed,'open');
 assert.equal(searchRes.organicResults.length,1);
 assert.equal(searchRes.organicResults[0].openPageRank,5.8);
 assert.equal(searchRes.knowledgeGraph.title,'Search engine optimization');
 assert.ok(searchRes.relatedSearches.includes('how to do technical seo audit'));

 const domRes=await runDomainOpenIntel(
  {domain:'https://www.evolkov.tech/tools/',includeWayback:true,includeCommonCrawl:true,includeBacklinks:true,limit:20},
  {
   credentials:{openpagerank:{apiKey:'opr-test-123456'},dataforseo:{login:'u',password:'p'}},
   fetchImpl:mockFetch,
   lookupAll:mockLookup
  }
 );
 assert.equal(domRes.ok,true);
 assert.equal(domRes.domain,'evolkov.tech');
 assert.equal(domRes.commonCrawl.totalSampled,2);
 assert.equal(domRes.openPageRank.pageRankDecimal,5.8);
 assert.equal(domRes.backlinksSummary.referringMainDomains,118);
 assert.equal(domRes.wayback.yearlyBreakdown.length,2);
 assert.ok(domRes.wayback.summary.sectionContinuityRatio>=0);
 assert.ok(domRes.sourcesUsed.includes('common_crawl'));
 assert.ok(domRes.sourcesUsed.includes('wayback_cdx'));
});

test('Sprint P19 HTTP /api/intel/* routes enforce CSRF, --allow-network, secret masking, and PSI BYOK lookup',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p19-http-'));
 let seenPsiUrl='';
 const mockLookup=async()=>[{address:'93.184.216.34',family:4}];
 const mockFetch=async url=>{
  const target=String(url);
  if(target.startsWith('https://www.googleapis.com/pagespeedonline/v5/runPagespeed')){
   seenPsiUrl=target;
   return new Response(
    JSON.stringify({
     id:'https://example.com/',
     lighthouseResult:{categories:{performance:{score:0.92}},audits:{'largest-contentful-paint':{numericValue:1420},'cumulative-layout-shift':{numericValue:0.01}}}
    }),
    {status:200,headers:{'content-type':'application/json'}}
   );
  }
  if(target.startsWith('https://google.serper.dev/search')){
   return new Response(
    JSON.stringify({
     organic:[{position:1,title:'Serper SEO Result',link:'https://serper-target.example/seo',snippet:'Fast Google SERP API'}],
     peopleAlsoAsk:[{question:'What is GEO optimization?'}]
    }),
    {status:200,headers:{'content-type':'application/json'}}
   );
  }
  return new Response(JSON.stringify([]),{status:200,headers:{'content-type':'application/json'}});
 };

 const offSrv=await startUiServer({dir:tmpDir,port:0,allowNetwork:false});
 try{
  const csrfFail=await fetch(`${offSrv.origin}/api/intel/providers`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({provider:'psi',apiKey:'psi-secret-abc12345'})
  });
  assert.equal(csrfFail.status,403);

  const offLive=await fetch(`${offSrv.origin}/api/intel/live-search`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({query:'seo'})
  });
  assert.equal(offLive.status,403);
 }finally{
  await offSrv.close();
 }

 const onSrv=await startUiServer({dir:tmpDir,port:0,allowNetwork:true,fetchImpl:mockFetch,lookupAll:mockLookup,waitImpl:async()=>{}});
 try{
  const savePsi=await fetch(`${onSrv.origin}/api/intel/providers`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({provider:'psi',apiKey:'psi-secret-abc12345'})
  });
  assert.equal(savePsi.status,200);
  const saveJson=await savePsi.json();
  assert.equal(saveJson.ok,true);
  assert.ok(!JSON.stringify(saveJson).includes('psi-secret-abc12345'));

  await fetch(`${onSrv.origin}/api/intel/providers`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({provider:'serper',apiKey:'serper-secret-xyz999'})
  });

  const liveSearchRes=await fetch(`${onSrv.origin}/api/intel/live-search`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({query:'geo optimization',provider:'auto'})
  });
  assert.equal(liveSearchRes.status,200);
  const liveJson=await liveSearchRes.json();
  assert.equal(liveJson.providerUsed,'serper');
  assert.equal(liveJson.organicResults[0].url,'https://serper-target.example/seo');

  const psiRes=await fetch(`${onSrv.origin}/api/psi/check`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({url:'https://example.com/',strategy:'mobile'})
  });
  assert.equal(psiRes.status,200);
  assert.ok(seenPsiUrl.includes('key=psi-secret-abc12345'));

  const volRes=await fetch(`${onSrv.origin}/api/intel/keywords-volumes`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({keywords:['geo optimization']})
  });
  assert.equal(volRes.status,200);
  const volJson=await volRes.json();
  assert.equal(volJson.ok,false);
  assert.equal(volJson.requiresByok,true);

  const html=renderUiHtml({version:'3.0.0',allowNetwork:true,dbPath:'local.sqlite'});
  assert.ok(html.includes('id="intel-section"'));
  assert.doesNotThrow(()=>new Function(uiClientScript));
  assert.doesNotMatch(uiClientScript,/innerHTML|outerHTML|insertAdjacentHTML/);
  assert.equal(buildStudioApiCatalog(onSrv.origin).endpoints.length,35);
 }finally{
  await onSrv.close();
  await rm(tmpDir,{recursive:true,force:true}).catch(()=>{});
 }
});
