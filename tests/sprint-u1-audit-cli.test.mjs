import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSiteAuditReport,runSiteAudit} from '../src/site-audit.mjs';
import {exportCrawlHtml,exportCrawlReport} from '../src/crawl-report.mjs';
import {version} from '../src/version.mjs';

const rootDir=fileURLToPath(new URL('..',import.meta.url));
const cliPath=path.join(rootDir,'src','cli.mjs');

test('CLI supports --help, -h, help and subcommand --help with zero exit code',()=>{
 for(const args of [['--help'],['-h'],['help'],['audit','--help']]){
  const out=execFileSync(process.execPath,[cliPath,...args],{encoding:'utf8'});
  assert.match(out,/npx reproleaf audit/);
  assert.match(out,/Quickstart:/);
 }
});

test('CLI supports --version, -v and version with exact package version',()=>{
 for(const args of [['--version'],['-v'],['version']]){
  const out=execFileSync(process.execPath,[cliPath,...args],{encoding:'utf8'}).trim();
  assert.equal(out,`reproleaf ${version}`);
 }
});

test('buildSiteAuditReport combines link equity, AI crawlers, llms.txt soft-404 guard and JSON-LD',()=>{
 const baseCrawl={
  ok:true,
  summary:{
   origin:'https://example.com',
   startUrl:'https://example.com/',
   crawledPages:3,
   blockedByRobotsCount:0,
   failedCount:0,
   discoveredCount:3,
   maxPages:100,
   maxDepth:3,
   crawlDelayMs:100,
   statusCounts:{'2xx':3}
  },
  profile:{summary:{avgTtfbMs:120,brokenInternalLinkCount:0,canonicalIssueCount:0},findings:[]},
  anomalies:{summary:{soft404Count:0,thinContentCount:0,duplicateTitleGroups:0,duplicateDescriptionGroups:0,duplicateH1Groups:0},findings:[]},
  pages:[
   {
    url:'https://example.com/',
    finalUrl:'https://example.com/',
    depth:0,
    status:200,
    ttfbMs:110,
    wordCount:240,
    title:'Home',
    description:'Home desc',
    h1:['Home'],
    canonical:'https://example.com/',
    internalLinks:[{url:'https://example.com/guide'}],
    externalLinks:[],
    html:'<!doctype html><html><head><title>Home</title><script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Example","url":"https://example.com"}</script></head><body><h1>Home</h1><p>'+('word '.repeat(90))+'</p></body></html>'
   },
   {
    url:'https://example.com/guide',
    finalUrl:'https://example.com/guide',
    depth:1,
    status:200,
    ttfbMs:120,
    wordCount:300,
    title:'Guide',
    description:'Guide desc',
    h1:['Guide'],
    canonical:'https://example.com/guide',
    internalLinks:[],
    externalLinks:[],
    html:''
   },
   {
    url:'https://example.com/orphan',
    finalUrl:'https://example.com/orphan',
    depth:2,
    status:200,
    ttfbMs:130,
    wordCount:180,
    title:'Orphan',
    description:'Orphan desc',
    h1:['Orphan'],
    canonical:'https://example.com/orphan',
    internalLinks:[],
    externalLinks:[],
    html:''
   }
  ]
 };

 const healthy=buildSiteAuditReport({
  crawl:baseCrawl,
  robotsTxt:'User-agent: *\nAllow: /\n',
  llmsTxt:'# Example\n\n> Summary\n\n## Docs\n\n- [Guide](https://example.com/guide): Technical guide\n',
  llmsStatus:200,
  llmsContentType:'text/plain; charset=utf-8'
 });
 assert.equal(healthy.audit.geo.llmsTxt.present,true);
 assert.equal(healthy.audit.geo.llmsTxt.valid,true);
 assert.equal(healthy.audit.geo.llmsTxt.soft404,false);
 assert.equal(healthy.audit.geo.schema.hasJsonLd,true);
 assert.equal(healthy.audit.linkEquity.summary.orphanCount,1);
 assert.ok(healthy.audit.scores.geo>=95);
 assert.ok(healthy.pages[0].pageRank>0);

 const blocked=buildSiteAuditReport({
  crawl:baseCrawl,
  robotsTxt:'User-agent: OAI-SearchBot\nDisallow: /\nUser-agent: PerplexityBot\nDisallow: /\n',
  llmsTxt:'<!doctype html><html><body>SPA fallback</body></html>',
  llmsStatus:200,
  llmsContentType:'text/html; charset=utf-8'
 });
 assert.equal(blocked.audit.geo.llmsTxt.soft404,true);
 assert.ok(blocked.audit.geo.aiCrawler.blockedSearchBots.includes('OAI-SearchBot'));
 assert.ok(blocked.audit.scores.geo<healthy.audit.scores.geo);
 assert.equal(blocked.audit.topIssues[0].severity,'error');
});

test('exportCrawlHtml includes interactive search, sorting, page filters, CSV button and escapes XSS',()=>{
 const audit=buildSiteAuditReport({
  crawl:{
   summary:{origin:'https://example.com',startUrl:'https://example.com/',crawledPages:2,blockedByRobotsCount:0,statusCounts:{'2xx':1,'4xx':1}},
   profile:{summary:{avgTtfbMs:95,brokenInternalLinkCount:1,canonicalIssueCount:0},findings:[{code:'BROKEN',severity:'error',url:'https://example.com/<script>alert(1)</script>',message:'<img src=x onerror=alert(1)>'}]},
   anomalies:{summary:{soft404Count:0,thinContentCount:1,duplicateTitleGroups:0,duplicateDescriptionGroups:0,duplicateH1Groups:0},findings:[]},
   pages:[
    {url:'https://example.com/',depth:0,status:200,ttfbMs:90,wordCount:220,title:'Safe Title',h1:['Main']},
    {url:'https://example.com/bad',depth:1,status:404,ttfbMs:100,wordCount:20,title:'<script>bad()</script>',h1:['404']}
   ]
  },
  robotsTxt:'User-agent: *\nAllow: /\n',
  llmsStatus:404
 });

 const report=exportCrawlReport(audit,{format:'html'});
 assert.match(report.body,/id="page-search"/);
 assert.match(report.body,/id="download-csv"/);
 assert.match(report.body,/data-page-filter="thin"/);
 assert.match(report.body,/data-sort-col="0"/);
 assert.match(report.body,/Overall Score/);
 assert.match(report.body,/GEO &amp; AI Search Readiness/);
 assert.match(report.body,/Top Pages by Internal PageRank/);
 assert.equal(report.body.includes('<script>alert(1)</script>'),false);
 assert.equal(report.body.includes('<script>bad()</script>'),false);
 assert.equal(report.body.includes('<img src=x onerror=alert(1)>'),false);
});

test('runSiteAudit enforces strict schema and executes end-to-end against mocked fetch',async()=>{
 await assert.rejects(()=>runSiteAudit({startUrl:'https://example.com/',allowNetwork:false}));

 const pages=new Map([
  ['https://example.com/',{status:200,contentType:'text/html; charset=utf-8',body:'<!doctype html><html><head><title>Home</title></head><body><h1>Home</h1><a href="/docs">Docs</a><p>'+('hello '.repeat(90))+'</p></body></html>'}],
  ['https://example.com/docs',{status:200,contentType:'text/html; charset=utf-8',body:'<!doctype html><html><head><title>Docs</title></head><body><h1>Docs</h1><p>'+('guide '.repeat(60))+'</p></body></html>'}],
  ['https://example.com/robots.txt',{status:200,contentType:'text/plain',body:'User-agent: *\nAllow: /\n'}],
  ['https://example.com/llms.txt',{status:200,contentType:'text/markdown',body:'# Example\n\n> Summary\n\n## Docs\n\n- [Docs](https://example.com/docs): Documentation\n'}]
 ]);

 const fetchImpl=async(url)=>{
  const entry=pages.get(String(url));
  if(!entry)return new Response('Not found',{status:404,headers:{'content-type':'text/plain'}});
  return new Response(entry.body,{status:entry.status,headers:{'content-type':entry.contentType}});
 };
 const lookupAll=async()=>[{address:'93.184.216.34',family:4}];

 const result=await runSiteAudit({startUrl:'https://example.com/',allowNetwork:true,maxPages:10,crawlDelayMs:0},{fetchImpl,lookupAll});
 assert.equal(result.summary.crawledPages,2);
 assert.equal(result.audit.geo.llmsTxt.present,true);
 assert.equal(result.audit.geo.llmsTxt.valid,true);
 assert.equal(result.audit.linkEquity.summary.orphanCount,0);
 assert.equal(result.audit.version,version);
});
