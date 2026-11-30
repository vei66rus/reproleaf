import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {crawlSite,crawlSiteSchema} from '../src/live-crawler.mjs';
import {auditOutboundLinks,extractUniqueExternalLinks,outlinksAuditSchema} from '../src/outlinks-audit.mjs';
import {runSiteAudit} from '../src/site-audit.mjs';
import {exportCrawlHtml} from '../src/crawl-report.mjs';
import {analyzeInternalLinkEquity} from '../src/link-equity.mjs';
import {finalizeCrawlSnapshot,getSnapshot,openWorkspaceDb,querySnapshotPages} from '../src/workspace-store.mjs';

const publicLookup=async hostname=>{
 if(hostname==='nxdomain.test')throw Error('ENOTFOUND');
 return [{address:'93.184.216.34',family:4}];
};

function makeResponse(status,body='',headers={}){
 return new Response(body,{status,headers});
}

test('crawlSite scales above 500 URLs with low-RAM retainHtml false and SQLite WAL streaming',async()=>{
 const parsed=crawlSiteSchema.parse({startUrl:'https://scale.test/',allowNetwork:true,maxPages:25000,concurrency:12});
 assert.equal(parsed.maxPages,25000);
 assert.equal(parsed.concurrency,12);

 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u2-wal-'));
 try{
  const links=[];
  for(let i=1;i<=655;i+=1){
   links.push(`<a href="/article-${i}">Article ${i}</a>`);
  }
  const homeHtml=`<!doctype html><html><head><title>Scale Home</title><meta name="description" content="Hub page"><script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"Scale"}</script></head><body><h1>Scale Root</h1>${links.join('')}${' word'.repeat(180)}</body></html>`;

  const fetchImpl=async url=>{
   if(url==='https://scale.test/'){
    return makeResponse(200,homeHtml,{'content-type':'text/html; charset=utf-8'});
   }
   const m=url.match(/\/article-(\d+)$/);
   const num=m?m[1]:'0';
   const body=`<!doctype html><html><head><title>Article ${num}</title><meta name="description" content="Desc ${num}"></head><body><h1>Heading ${num}</h1><p>Content body for item ${num}${' detail'.repeat(170)}</p></body></html>`;
   return makeResponse(200,body,{'content-type':'text/html; charset=utf-8'});
  };

  const progressEvents=[];
  const {db}=await openWorkspaceDb(tmpDir);
  try{
   const result=await crawlSite({
    startUrl:'https://scale.test/',
    allowNetwork:true,
    maxPages:650,
    maxDepth:2,
    concurrency:10,
    crawlDelayMs:0,
    respectRobots:false,
    followSitemaps:false,
    retainHtml:false
   },{
    fetchImpl,
    lookupAll:publicLookup,
    streamDb:db,
    streamBatchSize:100,
    onProgress:evt=>progressEvents.push(evt)
   });

   assert.equal(result.summary.crawledPages,650);
   assert.equal(result.summary.retainHtml,false);
   assert.ok(result.pages[0].html.includes('Scale Root'));
   assert.ok(result.pages.slice(1).every(p=>p.html===''));
   assert.ok(progressEvents.length>=2);
   assert.equal(progressEvents.at(-1).crawled,650);
   assert.equal(result.streamedSnapshot.crawledPages,650);

   const equity=analyzeInternalLinkEquity({startUrl:result.summary.startUrl,pages:result.pages});
   const initialFindingCount=getSnapshot(db,result.streamedSnapshot.snapshotId).findings.length;
   const finalizedAgain=finalizeCrawlSnapshot(db,result.streamedSnapshot.snapshotId,{crawlReport:result,linkEquity:equity});
   const afterFindingCount=getSnapshot(db,result.streamedSnapshot.snapshotId).findings.length;
   assert.equal(finalizedAgain.crawledPages,650);
   assert.equal(afterFindingCount,initialFindingCount);

   const paged=querySnapshotPages(db,result.streamedSnapshot.snapshotId,{
    limit:10,
    offset:0,
    statusBucket:'2xx',
    search:'article-10',
    sortBy:'url',
    sortDir:'asc'
   });
   assert.ok(paged.total>=10);
   assert.equal(paged.pages.length,10);
   assert.ok(paged.pages.every(p=>p.url.includes('article-10')));

   const wildcardCheck=querySnapshotPages(db,result.streamedSnapshot.snapshotId,{
    search:'article_%',
    sortBy:'status; DROP TABLE snapshots; --'
   });
   assert.equal(wildcardCheck.total,0);
  }finally{
   db.close();
  }
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('auditOutboundLinks checks HEAD/GET fallback, redirects, 4xx/5xx/DNS, dedup, and SSRF guards',async()=>{
 assert.throws(()=>outlinksAuditSchema.parse({allowNetwork:false,urls:['https://ok.test/']}),/Invalid/i);

 const extracted=extractUniqueExternalLinks([
  {url:'https://site.test/a',externalLinks:[{url:'https://partner.test/docs#top',anchor:'Docs',rel:''}]},
  {url:'https://site.test/b',externalLinks:[{url:'https://partner.test/docs#bottom',anchor:'More docs',rel:'nofollow'}]}
 ]);
 assert.equal(extracted.length,1);
 assert.equal(extracted[0].sourceCount,2);
 assert.equal(extracted[0].sources.length,2);

 const fetchedUrls=[];
 const fetchImpl=async(url,init)=>{
  fetchedUrls.push(`${init.method} ${url}`);
  if(url==='https://partner.test/docs'){
   return makeResponse(200,'');
  }
  if(url==='https://redirect-ok.test/old'){
   return new Response(null,{status:301,headers:{location:'https://redirect-ok.test/new'}});
  }
  if(url==='https://redirect-ok.test/new'){
   return makeResponse(200,'');
  }
  if(url==='https://get-only.test/guide'){
   if(init.method==='HEAD')return makeResponse(405,'');
   return makeResponse(200,'ok');
  }
  if(url==='https://dead.test/missing'){
   return makeResponse(404,'not found');
  }
  if(url==='https://waf.test/blocked'){
   return makeResponse(403,'forbidden');
  }
  if(url==='https://down.test/error'){
   return makeResponse(503,'unavailable');
  }
  if(url==='https://redirect-ssrf.test/go'){
   return new Response(null,{status:302,headers:{location:'http://169.254.169.254/latest/meta-data/'}});
  }
  return makeResponse(200,'');
 };

 const report=await auditOutboundLinks({
  allowNetwork:true,
  concurrency:4,
  perHostDelayMs:0,
  pages:[
   {
    url:'https://site.test/a',
    externalLinks:[
     {url:'https://partner.test/docs#top',anchor:'Docs',rel:''},
     {url:'https://redirect-ok.test/old',anchor:'Moved',rel:''},
     {url:'https://get-only.test/guide',anchor:'Guide',rel:''},
     {url:'http://127.0.0.1/admin',anchor:'Local',rel:''}
    ]
   },
   {
    url:'https://site.test/b',
    externalLinks:[
     {url:'https://partner.test/docs#bottom',anchor:'Ref',rel:''},
     {url:'https://dead.test/missing',anchor:'Dead',rel:''},
     {url:'https://waf.test/blocked',anchor:'WAF',rel:''},
     {url:'https://down.test/error',anchor:'Down',rel:''},
     {url:'https://nxdomain.test/lost',anchor:'NX',rel:''},
     {url:'https://redirect-ssrf.test/go',anchor:'Meta',rel:''}
    ]
   }
  ]
 },{
  fetchImpl,
  lookupAll:publicLookup,
  waitImpl:async()=>{}
 });

 assert.equal(report.ok,false);
 assert.equal(report.summary.totalUniqueExternal,9);
 assert.equal(report.summary.okCount,3);
 assert.equal(report.summary.redirectedCount,1);
 assert.equal(report.summary.restrictedCount,1);
 assert.equal(report.summary.broken4xxCount,1);
 assert.equal(report.summary.broken5xxCount,1);
 assert.equal(report.summary.networkErrorCount,1);
 assert.equal(report.summary.blockedPrivateIpCount,2);

 assert.equal(fetchedUrls.some(line=>line.includes('127.0.0.1')),false);
 assert.equal(fetchedUrls.some(line=>line.includes('169.254.169.254')),false);
 assert.ok(fetchedUrls.includes('HEAD https://get-only.test/guide'));
 assert.ok(fetchedUrls.includes('GET https://get-only.test/guide'));
});

test('runSiteAudit checkOutlinks and exportCrawlHtml safely escape broken outbound links',async()=>{
 const xssExt='https://ext.test/page?q=%3Cscript%3Ealert(1)%3C/script%3E';
 const fetchImpl=async(url,init)=>{
  if(url==='https://site.test/robots.txt')return makeResponse(200,'User-agent: *\nAllow: /\n',{'content-type':'text/plain'});
  if(url==='https://site.test/llms.txt')return makeResponse(200,'# Site\n- [Home](https://site.test/)\n',{'content-type':'text/markdown'});
  if(url==='https://site.test/'){
   const html=`<!doctype html><html><head><title>Audit Home</title><meta name="description" content="Audit"></head><body><h1>Main</h1><a href="${xssExt}">Broken Ext</a>${' word'.repeat(160)}</body></html>`;
   return makeResponse(200,html,{'content-type':'text/html; charset=utf-8'});
  }
  if(url===xssExt&&init.method==='HEAD')return makeResponse(404,'');
  return makeResponse(404,'');
 };

 const audit=await runSiteAudit({
  startUrl:'https://site.test/',
  allowNetwork:true,
  maxPages:5,
  crawlDelayMs:0,
  followSitemaps:false,
  checkOutlinks:true
 },{
  fetchImpl,
  lookupAll:publicLookup,
  waitImpl:async()=>{}
 });

 assert.equal(audit.ok,false);
 assert.equal(audit.outlinks.summary.broken4xxCount,1);
 assert.ok(audit.audit.outlinks);

 const htmlReport=exportCrawlHtml(audit);
 assert.ok(htmlReport.includes('Broken outbound links'));
 assert.ok(htmlReport.includes('Broken Outbound Links (1)'));
 assert.ok(htmlReport.includes('broken_4xx'));
 assert.equal(htmlReport.includes('<script>alert(1)</script>'),false);
});

test('CLI outlinks --help exits 0 and outlinks validates allow-network and file inputs',async()=>{
 const cliPath=path.resolve('src/cli.mjs');
 const helpOut=execFileSync(process.execPath,[cliPath,'outlinks','--help'],{encoding:'utf8'});
 assert.ok(helpOut.includes('npx reproleaf outlinks'));

 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u2-cli-'));
 try{
  const crawlJsonPath=path.join(tmpDir,'crawl.json');
  await writeFile(crawlJsonPath,JSON.stringify({summary:{origin:'https://example.test'},pages:[]}),'utf8');

  assert.throws(()=>{
   execFileSync(process.execPath,[cliPath,'outlinks','--file',crawlJsonPath],{encoding:'utf8',stdio:'pipe'});
  },err=>{
   assert.equal(err.status,1);
   assert.ok(String(err.stderr).includes('--allow-network'));
   return true;
  });

  const okOut=execFileSync(process.execPath,[cliPath,'outlinks','--file',crawlJsonPath,'--allow-network'],{encoding:'utf8'});
  const parsed=JSON.parse(okOut);
  assert.equal(parsed.ok,true);
  assert.equal(parsed.summary.totalUniqueExternal,0);
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});
