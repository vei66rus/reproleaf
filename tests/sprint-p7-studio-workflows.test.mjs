import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {getSnapshotOverview,openWorkspaceDb} from '../src/workspace-store.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {uiClientScript} from '../src/ui-client.mjs';
import {
 buildStudioApiCatalog,
 classifyKeywordIntent,
 runBulkRedirectAuditStudio,
 runKeywordResearchStudio,
 runLiveCompetitorGapStudio
} from '../src/studio-workflows.mjs';

const repoRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const publicLookup=async()=>[{address:'93.184.216.34',family:4}];

test('classifyKeywordIntent classifies EN and RU transactional, commercial, informational and navigational queries',()=>{
 assert.equal(classifyKeywordIntent('buy seo audit pricing'),'transactional');
 assert.equal(classifyKeywordIntent('заказать технический аудит сайта цена'),'transactional');
 assert.equal(classifyKeywordIntent('best technical seo tools vs ahrefs'),'commercial');
 assert.equal(classifyKeywordIntent('лучшие инструменты для перелинковки'),'commercial');
 assert.equal(classifyKeywordIntent('how to fix canonical loop'),'informational');
 assert.equal(classifyKeywordIntent('как настроить robots txt'),'informational');
 assert.equal(classifyKeywordIntent('reproleaf workbench'),'navigational');
});

test('runKeywordResearchStudio mines suggestions, uses SQLite cache on repeat and sanitizes CSV formulas',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p7-kw-'));
 const {db}=await openWorkspaceDb(tmpDir);
 let calls=0;
 const fetchImpl=async url=>{
  calls+=1;
  const u=new URL(String(url));
  const q=u.searchParams.get('q')||u.searchParams.get('part')||'';
  return new Response(JSON.stringify([q,[`${q} checklist`,`best ${q} tools`,`=HYPERLINK("http://bad","${q}")`]]),{
   status:200,
   headers:{'content-type':'application/json'}
  });
 };

 try{
  const first=await runKeywordResearchStudio(
   {seed:'seo audit',provider:'google',locale:'en',mode:'questions',maxRequests:5,useCache:true},
   {db,fetchImpl,waitImpl:async()=>{}}
  );
  assert.equal(first.ok,true);
  assert.equal(first.summary.networkRequests,5);
  assert.equal(first.summary.cacheHits,0);
  assert.ok(first.summary.total>=6);
  assert.ok(first.clusters.length>=1);
  assert.ok(first.csv.includes("\"'=HYPERLINK"));

  const second=await runKeywordResearchStudio(
   {seed:'seo audit',provider:'google',locale:'en',mode:'questions',maxRequests:5,useCache:true},
   {db,fetchImpl,waitImpl:async()=>{}}
  );
  assert.equal(second.summary.cacheHits,5);
  assert.equal(second.summary.networkRequests,0);
  assert.equal(calls,5);
 }finally{
  db.close();
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('runLiveCompetitorGapStudio fetches public pages, enforces SSRF guard and compiles Markdown brief',async()=>{
 await assert.rejects(
  ()=>runLiveCompetitorGapStudio({
   primaryQuery:'seo audit',
   competitorUrls:['https://127.0.0.1/admin']
  }),
  /Invalid competitor URL|SSRF|private|loopback|public HTTP/i
 );

 const makeHtml=(title,h2s,words,hasTable,schemaType)=>`<!doctype html><html><head><title>${title}</title><script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':schemaType,headline:title})}</script></head><body><main><h1>${title}</h1>${h2s.map(h=>`<h2>${h}</h2><p>${words}</p>`).join('')}${hasTable?'<table><tr><th>Check</th></tr><tr><td>Done</td></tr></table>':''}</main></body></html>`;

 const fetchImpl=async url=>{
  const s=String(url);
  if(s.includes('comp1.example'))return new Response(makeHtml('Comp 1 Guide',['Crawl Budget Analysis','Internal Linking Audit','Schema Validation'],Array(140).fill('technical crawl architecture').join(' '),true,'Article'),{status:200,headers:{'content-type':'text/html'}});
  if(s.includes('comp2.example'))return new Response(makeHtml('Comp 2 Playbook',['Crawl Budget Analysis','Canonical Tags','Core Web Vitals'],Array(150).fill('crawl canonical vitals').join(' '),true,'TechArticle'),{status:200,headers:{'content-type':'text/html'}});
  if(s.includes('mysite.example'))return new Response(makeHtml('My Short Page',['Overview'],Array(40).fill('short intro').join(' '),false,'WebPage'),{status:200,headers:{'content-type':'text/html'}});
  return new Response('Not Found',{status:404});
 };

 const out=await runLiveCompetitorGapStudio(
  {
   primaryQuery:'technical seo audit',
   targetUrl:'https://mysite.example/seo',
   competitorUrls:['https://comp1.example/seo','https://comp2.example/seo'],
   locale:'en'
  },
  {fetchImpl,lookupAll:publicLookup}
 );

 assert.equal(out.ok,true);
 assert.equal(out.summary.competitorsFetched,2);
 assert.ok(out.summary.medianWords>=250);
 assert.ok(out.targetGaps.some(f=>f.code==='GAP_THIN_WORD_COUNT'||f.code==='GAP_MISSING_TABLE'));
 assert.ok(out.briefMarkdown.includes('# SEO & GEO Content Brief: technical seo audit'));
 assert.ok(out.briefMarkdown.toLowerCase().includes('crawl budget analysis'));
});

test('runBulkRedirectAuditStudio traces multi-hop chains, stops SSRF redirects and builds Nginx/Cloudflare rules',async()=>{
 const fetchImpl=async url=>{
  const s=String(url);
  if(s==='https://shop.example/old-1')return new Response('',{status:301,headers:{location:'https://shop.example/mid-1'}});
  if(s==='https://shop.example/mid-1')return new Response('',{status:301,headers:{location:'https://shop.example/final-1'}});
  if(s==='https://shop.example/final-1')return new Response('ok',{status:200});
  if(s==='https://shop.example/temp')return new Response('',{status:302,headers:{location:'https://shop.example/final-1'}});
  if(s==='https://shop.example/evil-redir')return new Response('',{status:301,headers:{location:'http://127.0.0.1/secret'}});
  return new Response('missing',{status:404});
 };

 const nginxRes=await runBulkRedirectAuditStudio(
  {
   urls:[
    'https://shop.example/old-1',
    'https://shop.example/temp',
    'https://shop.example/evil-redir'
   ],
   planFormat:'nginx',
   planStatus:301
  },
  {
   fetchImpl,
   lookupAll:async hostname=>{
    if(hostname==='127.0.0.1')return [{address:'127.0.0.1',family:4}];
    return [{address:'93.184.216.34',family:4}];
   }
  }
 );

 assert.equal(nginxRes.summary.totalUrls,3);
 assert.equal(nginxRes.summary.chains,1);
 assert.equal(nginxRes.summary.temporaryRedirects,1);
 assert.equal(nginxRes.summary.generatedRules,1);
 assert.ok(nginxRes.fixRulesText.includes('if ($request_uri = "/old-1")'));
 assert.ok(nginxRes.fixRulesText.includes('return 301 https://shop.example/final-1;'));
 const evilRow=nginxRes.rows.find(r=>r.startUrl==='https://shop.example/evil-redir');
 assert.equal(evilRow.completion,'error');
 assert.ok(evilRow.error.length>0);

 const cfRes=await runBulkRedirectAuditStudio(
  {urls:['https://shop.example/old-1'],planFormat:'cloudflare',planStatus:301},
  {fetchImpl,lookupAll:publicLookup}
 );
 assert.ok(cfRes.fixRulesText.includes('/old-1  https://shop.example/final-1  301'));
});

test('ui-server exposes Studio routes cleanly and uiClientScript compiles cleanly',async()=>{
 new Function(uiClientScript);
 for(const rel of ['src/studio-workflows.mjs','src/ui-server.mjs','src/ui-client.mjs']){
  execFileSync(process.execPath,['--check',path.join(repoRoot,rel)],{stdio:'pipe'});
 }

 const tmpOffline=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p7-off-'));
 const offSrv=await startUiServer({dir:tmpOffline,allowNetwork:false,port:0});
 try{
  const chartRes=await fetch(`${offSrv.origin}/vendor/chart.umd.js`);
  assert.equal(chartRes.status,200);
  assert.ok((chartRes.headers.get('content-type')||'').includes('javascript'));
  const chartBody=await chartRes.text();
  assert.ok(chartBody.includes('Chart')&&chartBody.length>50000);

  const catRes=await fetch(`${offSrv.origin}/api/studio/catalog`);
  assert.equal(catRes.status,200);
  const cat=await catRes.json();
  assert.ok(cat.endpoints.some(e=>e.path==='/api/studio/keywords'));
  assert.ok(cat.endpoints.find(e=>e.path==='/api/studio/keywords').curl.includes('X-Reproleaf-UI: 1'));

  const csrfRes=await fetch(`${offSrv.origin}/api/studio/keywords`,{
   method:'POST',
   headers:{'content-type':'application/json'},
   body:JSON.stringify({seed:'seo'})
  });
  assert.equal(csrfRes.status,403);

  const blockedRes=await fetch(`${offSrv.origin}/api/studio/keywords`,{
   method:'POST',
   headers:{'content-type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({seed:'seo'})
  });
  assert.equal(blockedRes.status,403);
  const blockedJson=await blockedRes.json();
  assert.ok(blockedJson.error.includes('--allow-network'));
 }finally{
  await offSrv.close();
  await rm(tmpOffline,{recursive:true,force:true});
 }

 const tmpOnline=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p7-on-'));
 const {db:seedDb}=await openWorkspaceDb(tmpOnline);
 seedDb.prepare(`INSERT INTO snapshots (origin, start_url, created_at, crawled_pages, errors, warnings, summary_json) VALUES (?, ?, ?, 2, 0, 1, '{}')`).run('https://comp.example','https://comp.example/','2026-12-01T00:00:00Z');
 const seedSnap=seedDb.prepare(`SELECT id FROM snapshots ORDER BY id DESC LIMIT 1`).get();
 seedDb.prepare(`INSERT INTO url_nodes (snapshot_id, url, final_url, depth, click_depth, status, ttfb_ms, word_count, title, h1, canonical) VALUES (?, ?, ?, 0, 0, 200, 150, 400, 'Home', 'Home', ?)`).run(seedSnap.id,'https://comp.example/','https://comp.example/','https://comp.example/');
 seedDb.prepare(`INSERT INTO url_nodes (snapshot_id, url, final_url, depth, click_depth, status, ttfb_ms, word_count, title, h1, canonical) VALUES (?, ?, ?, 2, 2, 200, 620, 300, 'Docs', 'Docs', ?)`).run(seedSnap.id,'https://comp.example/docs','https://comp.example/docs','https://comp.example/docs');
 const ovCheck=getSnapshotOverview(seedDb,seedSnap.id);
 assert.equal(ovCheck.distributions.depth.find(d=>d.depth===0).count,1);
 assert.equal(ovCheck.distributions.depth.find(d=>d.depth===2).count,1);
 assert.equal(ovCheck.distributions.ttfb.find(t=>t.label==='<200ms').count,1);
 assert.equal(ovCheck.distributions.ttfb.find(t=>t.label==='500-1000ms').count,1);
 seedDb.close();

 const mockFetch=async url=>{
  const s=String(url);
  if(s.includes('suggestqueries.google.com')){
   return new Response(JSON.stringify(['seo',['seo guide','seo tool']]),{status:200,headers:{'content-type':'application/json'}});
  }
  if(s.includes('comp.example')){
   return new Response('<!doctype html><html><head><title>Comp</title></head><body><main><h1>Comp</h1><h2>Guide</h2><p>'+Array(110).fill('crawl budget').join(' ')+'</p></main></body></html>',{status:200,headers:{'content-type':'text/html'}});
  }
  return new Response('',{status:200});
 };
 const onSrv=await startUiServer({
  dir:tmpOnline,
  allowNetwork:true,
  port:0,
  fetchImpl:mockFetch,
  lookupAll:publicLookup,
  waitImpl:async()=>{}
 });
 try{
  const hdrs={'content-type':'application/json','X-Reproleaf-UI':'1'};
  const kwRes=await fetch(`${onSrv.origin}/api/studio/keywords`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({seed:'seo',maxRequests:2})
  });
  assert.equal(kwRes.status,200);
  const kwJson=await kwRes.json();
  assert.equal(kwJson.ok,true);
  assert.ok(kwJson.keywords.length>=2);

  const brRes=await fetch(`${onSrv.origin}/api/studio/competitor-gap`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({primaryQuery:'seo guide',competitorUrls:['https://comp.example/seo']})
  });
  assert.equal(brRes.status,200);
  const brJson=await brRes.json();
  assert.equal(brJson.ok,true);
  assert.ok(brJson.briefMarkdown.includes('seo guide'));

  const ssrfRes=await fetch(`${onSrv.origin}/api/studio/competitor-gap`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({primaryQuery:'seo guide',competitorUrls:['https://127.0.0.1/admin']})
  });
  assert.equal(ssrfRes.status,400);

  const rdRes=await fetch(`${onSrv.origin}/api/studio/redirects`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({urls:['https://comp.example/ok']})
  });
  assert.equal(rdRes.status,200);
  const rdJson=await rdRes.json();
  assert.equal(rdJson.summary.totalUrls,1);

  const staticCatalog=buildStudioApiCatalog(onSrv.origin);
  assert.equal(staticCatalog.endpoints.length,35);
 }finally{
  await onSrv.close();
  await rm(tmpOnline,{recursive:true,force:true});
 }
});
