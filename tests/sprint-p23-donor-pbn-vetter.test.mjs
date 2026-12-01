import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {
 formatDonorBatchCsv,
 normalizeDonorUrl,
 vetLinkDonor,
 vetLinkDonorBatch
} from '../src/donor-vetter.mjs';
import {
 listDonorVetHistory,
 openWorkspaceDb,
 saveDonorVetResult,
 seedDemoWorkspace
} from '../src/workspace-store.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {uiClientScript} from '../src/ui-client.mjs';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';

const PUBLIC_LOOKUP=async()=>[{address:'93.184.216.34',family:4}];

const makeCleanHtml=dom=>[
 '<html><head><title>Technical SEO Engineering Guide</title>',
 `<link rel="canonical" href="https://${dom}/seo-guide">`,
 '<script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Editorial Eng"}</script>',
 '</head><body>',
 '<nav><a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a></nav>',
 '<h1>Technical SEO Architecture</h1>',
 '<p>'+('structured data crawl budget indexing canonical internal linking ').repeat(45)+'</p>',
 '<p>Read <a href="https://developers.google.com/search">Google Search Central</a> and <a href="https://web.dev/vitals">web.dev</a>.</p>',
 '</body></html>'
].join('');
const cleanHtml=makeCleanHtml('editorial-eng.example');

const pbnSpamHtml=[
 '<html><head><title>Best Deals - Write For Us &amp; Guest Post</title></head><body>',
 '<h1>Sponsored Post Directory</h1>',
 '<nav><a href="/write-for-us">Write for Us</a><a href="/buy-backlinks">Buy Backlinks</a></nav>',
 '<p>'+Array.from({length:18},(_,i)=>`<a href="https://ext-${i}.example/deal">best ${i===0?'casino slots':i===1?'cbd oil':'offer'}</a>`).join(' ')+'</p>',
 '<p>Short guest post submission page.</p>',
 '</body></html>'
].join('');

const cleanCdx=[
 ['timestamp','original','mimetype','statuscode'],
 ['20200501000000','https://editorial-eng.example/guides/seo','text/html','200'],
 ['20210501000000','https://editorial-eng.example/guides/crawl','text/html','200'],
 ['20230501000000','https://editorial-eng.example/guides/geo','text/html','200'],
 ['20250501000000','https://editorial-eng.example/guides/cwv','text/html','200']
];

const pivotDropCdx=[
 ['timestamp','original','mimetype','statuscode'],
 ['20170101000000','https://pbn-farm.example/plumbing/pipes','text/html','200'],
 ['20240201000000','https://pbn-farm.example/casino/slots','text/html','200']
];

test('P23: uiClientScript valid JS syntax, zero innerHTML, catalog has 35 endpoints including donor-vet',()=>{
 assert.doesNotThrow(()=>new Function(uiClientScript));
 assert.equal(uiClientScript.includes('innerHTML'),false);
 assert.equal(uiClientScript.includes('outerHTML'),false);
 assert.equal(uiClientScript.includes('insertAdjacentHTML'),false);
 assert.ok(uiClientScript.includes('/api/backlinks/donor-vet'));
 assert.ok(uiClientScript.includes('/api/backlinks/donor-vet/batch'));
 const catalog=buildStudioApiCatalog('http://127.0.0.1:4179');
 assert.equal(catalog.endpoints.length,35);
 assert.ok(catalog.endpoints.some(e=>e.id==='backlinks-donor-vet'));
 assert.ok(catalog.endpoints.some(e=>e.id==='backlinks-donor-vet-batch'));
});

test('P23: vetLinkDonor distinguishes clean editorial BUY vs burned PBN link-farm AVOID',async()=>{
 const goodDns={
  resolveTxt:async h=>h.startsWith('_dmarc.')?[['v=DMARC1; p=reject']]:[['v=spf1 include:_spf.google.com ~all']],
  resolveMx:async()=>[{exchange:'mx.editorial-eng.example',priority:10}],
  resolveCaa:async()=>[],
  resolveNs:async()=>['ns1.editorial-eng.example']
 };
 const goodFetch=async url=>{
  const u=String(url);
  if(u.startsWith('https://editorial-eng.example'))return new Response(cleanHtml,{status:200,headers:{'strict-transport-security':'max-age=31536000'}});
  if(u.startsWith('https://web.archive.org/'))return new Response(JSON.stringify(cleanCdx),{status:200});
  if(u.startsWith('https://rdap.org/'))return new Response(JSON.stringify({events:[{eventAction:'registration',eventDate:'2018-01-01T00:00:00Z'}],entities:[]}),{status:200});
  return new Response('{}',{status:404});
 };
 const buyRes=await vetLinkDonor({url:'https://editorial-eng.example/seo-guide',targetNiche:'technical seo'},{
  fetchImpl:goodFetch,
  lookupAll:PUBLIC_LOOKUP,
  dnsImpl:goodDns
 });
 assert.equal(buyRes.verdict,'BUY');
 assert.ok(buyRes.score>=72);
 assert.equal(buyRes.pbnRiskLevel,'LOW');
 assert.ok(buyRes.greenFlags.some(g=>g.code==='CLEAN_ARCHIVE_HISTORY'));
 assert.ok(buyRes.greenFlags.some(g=>g.code==='REAL_BUSINESS_INFRA'));
 assert.ok(buyRes.greenFlags.some(g=>g.code==='REAL_EDITORIAL_TRUST'));
 assert.ok(buyRes.pageSignals.schemaTypes.includes('Organization'));

 const pbnDns={
  resolveTxt:async()=>[],
  resolveMx:async()=>[],
  resolveCaa:async()=>[],
  resolveNs:async()=>[]
 };
 const pbnFetch=async url=>{
  const u=String(url);
  if(u.startsWith('https://pbn-farm.example'))return new Response(pbnSpamHtml,{status:200});
  if(u.startsWith('https://web.archive.org/'))return new Response(JSON.stringify(pivotDropCdx),{status:200});
  if(u.startsWith('https://rdap.org/'))return new Response(JSON.stringify({events:[{eventAction:'registration',eventDate:new Date(Date.now()-30*86400000).toISOString()}],entities:[]}),{status:200});
  return new Response('{}',{status:404});
 };
 const avoidRes=await vetLinkDonor({url:'https://pbn-farm.example/best-tools',targetNiche:'technical seo'},{
  fetchImpl:pbnFetch,
  lookupAll:PUBLIC_LOOKUP,
  dnsImpl:pbnDns
 });
 assert.equal(avoidRes.verdict,'AVOID');
 assert.equal(avoidRes.pbnRiskLevel,'HIGH');
 assert.ok(avoidRes.score<45);
 assert.ok(avoidRes.redFlags.some(f=>f.code==='DONOR_TOXIC_OUTBOUND'));
 assert.ok(avoidRes.redFlags.some(f=>f.code==='DONOR_LINK_FARM_FOOTPRINT'));
 assert.ok(avoidRes.redFlags.some(f=>f.code==='DONOR_WAYBACK_TOPIC_PIVOT'));
 assert.ok(avoidRes.redFlags.some(f=>f.code==='DONOR_EXPIRED_DROP_GAP'));
 assert.ok(avoidRes.redFlags.some(f=>f.code==='DONOR_NO_BUSINESS_EMAIL_DNS'));
});

test('P23: vetLinkDonor catches noindex/canonical traps, blocks SSRF & internal domains, handles deep DOM and large bodies',async()=>{
 assert.throws(()=>normalizeDonorUrl('http://metadata.google.internal/latest'));
 assert.throws(()=>normalizeDonorUrl('printer.local'));
 assert.throws(()=>normalizeDonorUrl('http://127.0.0.1/secret'));

 const trapRes=await vetLinkDonor({
  url:'https://trap.example/post',
  htmlOverride:'<html><head><meta name="robots" content="noindex"><link rel="canonical" href="https://other-site.example/post"></head><body><h1>Trap</h1></body></html>',
  cdxRowsOverride:cleanCdx
 },{lookupAll:PUBLIC_LOOKUP});
 assert.equal(trapRes.verdict,'AVOID');
 assert.ok(trapRes.redFlags.some(f=>f.code==='DONOR_NOINDEX_TRAP'));
 assert.ok(trapRes.redFlags.some(f=>f.code==='DONOR_CANONICAL_TRAP'));

 const deepHtml='<div>'.repeat(2000)+'<h1>Safe Deep Content</h1><p>'+'seo '.repeat(90)+'</p>'+'</div>'.repeat(2000);
 const deepRes=await vetLinkDonor({
  url:'https://deep.example/article',
  htmlOverride:deepHtml,
  cdxRowsOverride:cleanCdx
 },{lookupAll:PUBLIC_LOOKUP});
 assert.equal(deepRes.metrics.wordCount>=90,true);

 const hugeRes=await vetLinkDonor({
  url:'https://huge.example/post',
  includeWayback:false,
  includeInfra:false
 },{
  fetchImpl:async()=>new Response('x',{status:200,headers:{'Content-Length':'5000000'}}),
  lookupAll:PUBLIC_LOOKUP
 });
 assert.equal(hugeRes.verdict,'AVOID');
 assert.ok(hugeRes.redFlags.some(f=>f.code==='DONOR_HTTP_ERROR'));
});

test('P23: vetLinkDonorBatch ranks BUY before AVOID and formatDonorBatchCsv neutralizes formulas',async()=>{
 const mockFetch=async url=>{
  const u=String(url);
  if(u.includes('good.example'))return new Response(makeCleanHtml('good.example'),{status:200});
  if(u.includes('bad.example'))return new Response(pbnSpamHtml,{status:200});
  if(u.includes('web.archive.org'))return new Response(JSON.stringify(cleanCdx),{status:200});
  return new Response('{}',{status:404});
 };
 const batch=await vetLinkDonorBatch({
  urls:['https://bad.example/pbn','https://good.example/seo-guide'],
  targetNiche:'technical seo',
  includeWayback:true,
  includeInfra:false
 },{fetchImpl:mockFetch,lookupAll:PUBLIC_LOOKUP});
 assert.equal(batch.total,2);
 assert.equal(batch.buyCount,1);
 assert.equal(batch.avoidCount,1);
 assert.equal(batch.results[0].verdict,'BUY');
 assert.equal(batch.results[1].verdict,'AVOID');

 const csv=formatDonorBatchCsv([
  {url:'=HYPERLINK("http://evil")',domain:'=cmd|calc',verdict:'AVOID',score:10,pbnRiskLevel:'HIGH',metrics:{httpStatus:200,externalDofollowDomains:25,waybackYears:1},redFlags:[{code:'TRAP',message:'+formula'}],verdictSummary:' -leading-space-formula'}
 ]);
 assert.ok(csv.includes('"\'=HYPERLINK(""http://evil"")"'));
 assert.ok(csv.includes('"\' -leading-space-formula"'));
});

test('P23: SQLite donor_vetting_history, demo seed, and HTTP endpoints work offline & online',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'reproleaf-p23-'));
 const mockFetch=async url=>{
  const u=String(url);
  if(u.startsWith('https://clean-donor.example'))return new Response(makeCleanHtml('clean-donor.example'),{status:200,headers:{'strict-transport-security':'max-age=31536000'}});
  if(u.startsWith('https://spam-donor.example'))return new Response(pbnSpamHtml,{status:200});
  if(u.startsWith('https://web.archive.org/'))return new Response(JSON.stringify(cleanCdx),{status:200});
  if(u.startsWith('https://rdap.org/'))return new Response(JSON.stringify({events:[{eventAction:'registration',eventDate:'2018-01-01T00:00:00Z'}],entities:[]}),{status:200});
  return new Response('{}',{status:404});
 };
 const mockDns={
  resolveTxt:async()=>[['v=spf1 ~all']],
  resolveMx:async()=>[{exchange:'mx.clean-donor.example',priority:10}],
  resolveCaa:async()=>[],
  resolveNs:async()=>[]
 };

 const srv=await startUiServer({port:0,dir,allowNetwork:true,fetchImpl:mockFetch,lookupAll:PUBLIC_LOOKUP,dnsImpl:mockDns});
 try{
  const seedRes=await fetch(`${srv.origin}/api/workspace/demo-seed`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:'{}'
  });
  assert.equal(seedRes.status,200);

  const histRes=await (await fetch(`${srv.origin}/api/backlinks/donor-vet`)).json();
  assert.equal(histRes.ok,true);
  assert.equal(histRes.history.length,3);
  assert.ok(histRes.history.some(h=>h.verdict==='AVOID'));
  assert.ok(histRes.history.some(h=>h.verdict==='BUY'));

  const vetRes=await (await fetch(`${srv.origin}/api/backlinks/donor-vet`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({url:'https://clean-donor.example/seo-guide',targetNiche:'technical seo'})
  })).json();
  assert.equal(vetRes.ok,true);
  assert.equal(vetRes.result.verdict,'BUY');
  assert.equal(vetRes.history.length,4);

  const batchRes=await (await fetch(`${srv.origin}/api/backlinks/donor-vet/batch`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({urls:['https://spam-donor.example/post','https://clean-donor.example/seo-guide'],targetNiche:'technical seo'})
  })).json();
  assert.equal(batchRes.ok,true);
  assert.equal(batchRes.total,2);
  assert.equal(batchRes.results[0].verdict,'BUY');
  assert.equal(batchRes.results[1].verdict,'AVOID');

  const {db}=await openWorkspaceDb(dir);
  saveDonorVetResult(db,vetRes.result);
  assert.ok(listDonorVetHistory(db,10).length>=6);
  db.close();
 }finally{
  await srv.close();
  await rm(dir,{recursive:true,force:true});
 }
});
