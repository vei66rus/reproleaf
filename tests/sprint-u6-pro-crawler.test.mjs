import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {parse} from 'parse5';
import {
 extractCustomFields,
 extractionRuleSchema,
 parseCliExtractSpec,
 querySelectorAllAst
} from '../src/custom-extraction.mjs';
import {
 computeTextFingerprints,
 findNearDuplicatePages,
 hammingDistance64
} from '../src/near-duplicates.mjs';
import {crawlSite} from '../src/live-crawler.mjs';
import {exportCrawlCsv,exportCrawlHtml} from '../src/crawl-report.mjs';
import {profileCrawlResult} from '../src/crawl-profiler.mjs';
import {reconcileSeoSources} from '../src/reconcile-audit.mjs';

const publicLookup=async()=>[{address:'93.184.216.34',family:4}];

test('custom extraction supports CSS combinators, @attr, regex groups, multiple matches and ReDoS rejection',()=>{
 assert.throws(()=>extractionRuleSchema.parse({name:'bad',mode:'regex',pattern:'(a+)+'}),/Unsafe/i);
 assert.throws(()=>extractionRuleSchema.parse({name:'nested',mode:'regex',pattern:'((a)+)+'}),/Unsafe/i);
 assert.throws(()=>extractionRuleSchema.parse({name:'nestedAlt',mode:'regex',pattern:'((a|aa))+'}),/Unsafe/i);
 assert.throws(()=>extractionRuleSchema.parse({name:'alt1',mode:'regex',pattern:'(a|(b+))+'}),/Unsafe/i);
 assert.throws(()=>extractionRuleSchema.parse({name:'alt2',mode:'regex',pattern:'(a|(a))+'}),/Unsafe/i);
 assert.throws(()=>extractionRuleSchema.parse({name:'bounded',mode:'regex',pattern:'(a{1,5})+'}),/Unsafe/i);
 assert.throws(()=>extractionRuleSchema.parse({name:'look',mode:'regex',pattern:'(?=a)b'}),/Unsafe/i);
 assert.throws(()=>extractionRuleSchema.parse({name:'backref',mode:'regex',pattern:'(a)\\1'}),/Unsafe/i);

 const nonCapRules=parseCliExtractSpec('tag=regex:(?:seo)+');
 assert.equal(nonCapRules[0].pattern,'(?:seo)+');

 const rules=parseCliExtractSpec('price=css:.card > span.price, author=css:meta[name="author"]@content, gtm=regex:GTM-[A-Z0-9]+');
 assert.equal(rules.length,3);
 assert.equal(rules[1].attribute,'content');

 const quantifierRules=parseCliExtractSpec('num=regex:ver\\d{1,3}');
 assert.equal(quantifierRules.length,1);
 assert.equal(quantifierRules[0].pattern,'ver\\d{1,3}');

 assert.throws(()=>querySelectorAllAst(parse('<div></div>'),'div >'),/combinator|selector|Dangling/i);
 assert.throws(()=>querySelectorAllAst(parse('<div></div>'),'> div'),/combinator|selector|Invalid/i);

 const html='<!doctype html><html><head><meta name="author" content="Evgeniy Volkov"></head><body><div class="card" data-val="a]b"><span class="price">$49</span></div><script>init("GTM-ABC123", "ver42");</script><ul class="tags"><li>seo</li><li>geo</li></ul></body></html>';
 const extracted=extractCustomFields({
  html,
  rules:[
   ...rules,
   ...quantifierRules,
   {name:'bracketVal',mode:'css',selector:'div[data-val="a]b"]',attribute:'class'},
   {name:'tags',mode:'css',selector:'ul.tags > li',multiple:true}
  ]
 });

 assert.equal(extracted.price,'$49');
 assert.equal(extracted.author,'Evgeniy Volkov');
 assert.equal(extracted.gtm,'GTM-ABC123');
 assert.equal(extracted.num,'ver42');
 assert.equal(extracted.bracketVal,'card');
 assert.deepEqual(extracted.tags,['seo','geo']);

 const prof=profileCrawlResult({
  pages:[
   {
    url:'http://pro.test/',
    finalUrl:'https://pro.test/',
    status:200,
    mixedContentUrls:['http://cdn.pro.test/img.png']
   }
  ]
 });
 assert.equal(prof.summary.mixedContentPageCount,1);
 assert.ok(prof.findings.some(f=>f.code==='HTTP_MIXED_CONTENT'));
});

test('near-duplicates detects exact copies and 64-bit SimHash clusters while skipping unrelated or short texts',()=>{
 const baseParagraph='Technical search optimization audits evaluate HTTP status codes, canonical link elements, structured Schema JSON-LD scripts, internal PageRank link graphs, XML sitemap coverage, robots crawler directives, render blocking stylesheets, hydration content parity, core web vitals latency metrics, server response headers, outbound dead links, redirect chains, parameterized URL bloat, thin page thresholds, orphan document discovery, and semantic anchor distribution across large websites in production today.';
 const nearCopy=baseParagraph.replace('in production today','across enterprise teams');
 const unrelated='PostgreSQL write-ahead logging guarantees transactional crash recovery by flushing sequential WAL records onto persistent storage before heap page modifications commit inside concurrent relational database workloads with multiversion snapshot isolation.';

 const fpBase=computeTextFingerprints(baseParagraph);
 const fpNear=computeTextFingerprints(nearCopy);
 const fpOther=computeTextFingerprints(unrelated);
 assert.ok(hammingDistance64(fpBase.contentHash,fpNear.contentHash)<=6);
 assert.ok(hammingDistance64(fpBase.contentHash,fpOther.contentHash)>10);

 const res=findNearDuplicatePages({
  pages:[
   {url:'https://dup.test/a',status:200,wordCount:63,text:baseParagraph},
   {url:'https://dup.test/a-copy',status:200,wordCount:63,text:baseParagraph},
   {url:'https://dup.test/near',status:200,wordCount:63,text:nearCopy},
   {url:'https://dup.test/other',status:200,wordCount:60,text:unrelated},
   {url:'https://dup.test/short',status:200,wordCount:5,text:'Short stub page'}
  ]
 });

 assert.equal(res.ok,false);
 assert.equal(res.summary.exactDuplicateGroupCount,1);
 assert.equal(res.summary.nearDuplicateClusterCount,1);
 assert.ok(res.findings.some(f=>f.code==='CRAWL_EXACT_DUPLICATE_CONTENT'));
 assert.ok(res.findings.some(f=>f.code==='CRAWL_NEAR_DUPLICATE_CONTENT'));
});

test('crawlSite runs extractors, flags mixed content and missing alt, and renders safe CSV and HTML clusters',async()=>{
 const sharedText='Reproleaf evaluates canonical chains, robots access, sitemap synchronization, internal PageRank hubs, orphan URLs, structured metadata schemas, HTTP cache headers, hydration output, core web vitals, JavaScript payload size, outbound broken references, duplicate content clusters, crawl budget waste, missing image alt text, insecure mixed assets, and internal anchor text across enterprise websites reliably today.';
 const fetchImpl=async url=>{
  if(url==='https://pro.test/'){
   const body=`<!doctype html><html><head><title>Pro Home</title><meta name="description" content="Home"><link rel="canonical" href="https://pro.test/"></head><body><h1>Pro</h1><span class="sku">SKU-100</span><img src="http://cdn.pro.test/banner.png"><a href="/clone">Clone</a><a href="/clone-copy">Clone Copy</a><p>${sharedText}</p></body></html>`;
   return new Response(body,{status:200,headers:{'content-type':'text/html; charset=utf-8'}});
  }
  if(url==='https://pro.test/clone'||url==='https://pro.test/clone-copy'){
   const body=`<!doctype html><html><head><title>Clone</title><meta name="description" content="Clone"></head><body><h1>Clone</h1><span class="sku">=CMD_SAFE</span><img src="https://pro.test/ok.webp" alt="OK"><p>${sharedText}</p></body></html>`;
   return new Response(body,{status:200,headers:{'content-type':'text/html; charset=utf-8'}});
  }
  return new Response('Missing',{status:404});
 };

 const crawl=await crawlSite({
  startUrl:'https://pro.test/',
  allowNetwork:true,
  crawlDelayMs:0,
  respectRobots:false,
  followSitemaps:false,
  extractors:parseCliExtractSpec('sku=css:.sku')
 },{fetchImpl,lookupAll:publicLookup,waitImpl:async()=>{}});

 assert.equal(crawl.pages[0].extracted.sku,'SKU-100');
 assert.equal(crawl.profile.summary.mixedContentPageCount,1);
 assert.equal(crawl.profile.summary.missingAltPageCount,1);
 assert.equal(crawl.profile.summary.missingCspCount,3);
 assert.ok(crawl.profile.findings.some(f=>f.code==='HTTP_MIXED_CONTENT'));
 assert.ok(crawl.profile.findings.some(f=>f.code==='IMG_MISSING_ALT'));
 assert.equal(crawl.nearDuplicates.summary.exactDuplicateGroupCount,1);

 const csv=exportCrawlCsv(crawl);
 assert.ok(csv.includes('extract_sku'));
 assert.ok(csv.includes("'=CMD_SAFE"));

 const html=exportCrawlHtml(crawl);
 assert.ok(html.includes('Exact &amp; Near-Duplicate Content Clusters (1)'));
});

test('reconcileSeoSources joins Crawl, Sitemap, GSC CSV, and Bot Access Logs cleanly',()=>{
 const crawl={
  summary:{origin:'https://rec.test',startUrl:'https://rec.test/'},
  pages:[
   {url:'https://rec.test/',status:200,depth:0,robotsMeta:'',xRobotsTag:'',internalLinks:[{url:'https://rec.test/missing-sm',anchor:'M',rel:''}]},
   {url:'https://rec.test/missing-sm',status:200,depth:1,robotsMeta:'',xRobotsTag:'',internalLinks:[]},
   {url:'https://rec.test/dead-in-sm',status:404,depth:1,robotsMeta:'',xRobotsTag:'',internalLinks:[]},
   {url:'https://rec.test/orphan-waste',status:200,depth:2,robotsMeta:'noindex',xRobotsTag:'',internalLinks:[]}
  ]
 };
 const sitemapXml='<urlset><url><loc>https://rec.test/</loc></url><url><loc>https://rec.test/dead-in-sm</loc></url><url><loc>https://rec.test/never-crawled</loc></url></urlset>';
 const gscCsv='Top pages,Clicks,Impressions\nhttps://rec.test/,120,2400\nhttps://rec.test/dead-in-sm,15,400\n';
 const logText='66.249.66.1 - - [30/Nov/2026:12:00:00 +0000] "GET /orphan-waste HTTP/1.1" 200 1200 "-" "Googlebot/2.1"\n66.249.66.1 - - [30/Nov/2026:12:01:00 +0000] "GET / HTTP/1.1" 200 2400 "-" "Googlebot/2.1"\n';

 const rec=reconcileSeoSources({crawl,sitemapXml,gscCsv,logText});
 assert.equal(rec.ok,false);
 assert.equal(rec.summary.sitemapNot2xxCount,1);
 assert.equal(rec.summary.sitemapOrphansCount,1);
 assert.equal(rec.summary.indexableNotInSitemapCount,1);
 assert.equal(rec.summary.gscNonIndexableCount,1);
 assert.equal(rec.summary.botBudgetWasteCount,1);
 assert.equal(rec.summary.wasteSharePct,50);
});

test('CLI duplicates and reconcile commands run end to end',async()=>{
 const cliPath=fileURLToPath(new URL('../src/cli.mjs',import.meta.url));
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u6-cli-'));
 try{
  const body='Duplicate enterprise documentation paragraph containing enough tokens across search telemetry, canonical links, sitemap hygiene, render parity, structured entities, crawler directives, header policy and link equity metrics for threshold validation.';
  const crawlPath=path.join(tmpDir,'crawl.json');
  const smPath=path.join(tmpDir,'sitemap.xml');
  const gscPath=path.join(tmpDir,'gsc.csv');
  const logPath=path.join(tmpDir,'access.log');

  await writeFile(crawlPath,JSON.stringify({
   summary:{origin:'https://cli.test',startUrl:'https://cli.test/'},
   pages:[
    {url:'https://cli.test/',status:200,depth:0,wordCount:60,contentHash:computeTextFingerprints(body).contentHash,exactHash:computeTextFingerprints(body).exactHash,internalLinks:[]},
    {url:'https://cli.test/dup',status:200,depth:1,wordCount:60,contentHash:computeTextFingerprints(body).contentHash,exactHash:computeTextFingerprints(body).exactHash,internalLinks:[]}
   ]
  }),'utf8');
  await writeFile(smPath,'<urlset><url><loc>https://cli.test/</loc></url></urlset>','utf8');
  await writeFile(gscPath,'Top pages,Clicks,Impressions\nhttps://cli.test/,10,100\n','utf8');
  await writeFile(logPath,'66.249.66.1 - - [30/Nov/2026:12:00:00 +0000] "GET / HTTP/1.1" 200 100 "-" "Googlebot/2.1"\n','utf8');

  let dupExit=0;
  try{
   execFileSync(process.execPath,[cliPath,'duplicates','--file',crawlPath],{encoding:'utf8',stdio:'pipe'});
  }catch(err){
   dupExit=err.status;
   const parsed=JSON.parse(err.stdout);
   assert.equal(parsed.summary.exactDuplicateGroupCount,1);
  }
  assert.equal(dupExit,1);

  const recOut=execFileSync(process.execPath,[cliPath,'reconcile','--crawled',crawlPath,'--sitemap',smPath,'--gsc',gscPath,'--logs',logPath],{encoding:'utf8'});
  const recParsed=JSON.parse(recOut);
  assert.equal(recParsed.ok,true);
  assert.equal(recParsed.summary.indexableNotInSitemapCount,1);
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});
