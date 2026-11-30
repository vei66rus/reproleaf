import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {
 classifyPageIndexability,
 estimateSerpPixelWidth,
 groupFindingsIntoHints
} from '../src/serp-metrics.mjs';
import {
 openWorkspaceDb,
 getSnapshotOverview,
 querySnapshotPages,
 saveCrawlSnapshot
} from '../src/workspace-store.mjs';
import {
 buildDetailedInspection,
 computeRawVsRenderedDiff,
 estimateSerpPixelWidth as extEstimateSerpPixelWidth
} from '../integrations/chrome-extension/handoff-core.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';

const repoRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('serp-metrics computes proportional pixel widths, indexability reasons and grouped Sitebulb hints',()=>{
 const shortPx=estimateSerpPixelWidth('Short Title',20);
 const longPx=estimateSerpPixelWidth('WWW Extremely Long Enterprise SEO Platform Landing Title Exceeding Pixel Truncation',20);
 assert.ok(shortPx>40&&shortPx<200);
 assert.ok(longPx>580);
 assert.equal(shortPx,extEstimateSerpPixelWidth('Short Title',20));

 assert.deepEqual(classifyPageIndexability({status:404,url:'https://a.test/404'}),{indexable:false,status:'Non-Indexable',reason:'HTTP 404'});
 assert.deepEqual(classifyPageIndexability({status:301,url:'https://a.test/old'}),{indexable:false,status:'Non-Indexable',reason:'Redirect (301)'});
 assert.deepEqual(classifyPageIndexability({status:200,url:'https://a.test/p',robotsMeta:'noindex, follow'}),{indexable:false,status:'Non-Indexable',reason:'Noindex (Meta)'});
 assert.deepEqual(classifyPageIndexability({status:200,url:'https://a.test/p',xRobotsTag:'noindex'}),{indexable:false,status:'Non-Indexable',reason:'Noindex (X-Robots-Tag)'});
 assert.deepEqual(classifyPageIndexability({status:200,url:'https://a.test/p?ref=1',canonical:'https://a.test/p'}),{indexable:false,status:'Non-Indexable',reason:'Canonicalised'});
 assert.deepEqual(classifyPageIndexability({status:200,url:'https://a.test/p',canonical:'/p'}),{indexable:true,status:'Indexable',reason:'Indexable'});

 const hints=groupFindingsIntoHints([
  {code:'MISSING_ALT',severity:'warning',url:'https://a.test/1',message:'Missing alt'},
  {code:'MISSING_ALT',severity:'warning',url:'https://a.test/1',message:'Missing alt'},
  {code:'MISSING_ALT',severity:'warning',url:'https://a.test/2',message:'Missing alt'},
  {code:'HTTP_5XX',severity:'error',url:'https://a.test/500',message:'Server error'}
 ],4);
 assert.equal(hints[0].code,'HTTP_5XX');
 assert.equal(hints[0].pctOfSite,25);
 assert.equal(hints[1].code,'MISSING_ALT');
 assert.equal(hints[1].affectedCount,2);
 assert.equal(hints[1].findingCount,3);
 assert.equal(hints[1].pctOfSite,50);
});

test('computeRawVsRenderedDiff and buildDetailedInspection track JS mutations, CWV, oversized images and link checks',()=>{
 const rawDoc={
  status:200,
  finalUrl:'https://spa.test/app',
  redirected:false,
  headers:{'cache-control':'max-age=60','x-robots-tag':'all'},
  raw:{
   title:'App Shell',
   description:'',
   canonical:'',
   robots:'',
   h1:'',
   wordCount:20,
   internalLinksCount:2,
   jsonLdTypes:[]
  }
 };
 const snapshot={
  url:'https://spa.test/app',
  origin:'https://spa.test',
  title:'App Shell — Complete Hydration SEO & GEO Dashboard',
  description:'Full client rendered description.',
  canonical:'https://spa.test/canonical-target',
  robots:'index, follow',
  hasViewport:true,
  headings:[{level:1,text:'Hydrated H1'}],
  links:[
   {href:'https://spa.test/ok',anchor:'OK',rel:'',isInternal:true},
   {href:'https://spa.test/dead',anchor:'Dead',rel:'',isInternal:true}
  ],
  linkChecks:{
   checkedCount:2,
   results:[
    {url:'https://spa.test/ok',status:200,redirected:false,finalUrl:'https://spa.test/ok',ok:true},
    {url:'https://spa.test/dead',status:404,redirected:false,finalUrl:'https://spa.test/dead',ok:false}
   ]
  },
  images:[
   {src:'https://spa.test/hero.png',alt:'Hero',hasAlt:true,width:'800',height:'400',naturalWidth:2400,naturalHeight:1200,renderedWidth:320,renderedHeight:160,transferKb:310.5,isOversized:true,isHeavy:true,loading:'eager'}
  ],
  jsonLdTypes:['WebApplication'],
  wordCount:200,
  cwv:{ttfbMs:120,fcpMs:450,lcpMs:1400,lcpSelector:'img.hero',cls:0.04,transferKb:18,protocol:'h2',redirectCount:0},
  rawDiffProbe:{ok:true,...rawDoc}
 };

 const diff=computeRawVsRenderedDiff(rawDoc,snapshot);
 assert.equal(diff.hiddenWithoutJsPct,90);
 assert.ok(diff.warnings.includes('JS_MUTATED_TITLE'));
 assert.ok(diff.warnings.includes('JS_INJECTED_CANONICAL'));
 assert.ok(diff.warnings.includes('JS_HIDDEN_CONTENT'));
 assert.ok(diff.warnings.includes('JS_INJECTED_SCHEMA'));

 const model=buildDetailedInspection(snapshot,'en');
 assert.equal(model.overview.indexabilityReason,'Canonicalised');
 assert.equal(model.overview.cwv.lcpSelector,'img.hero');
 assert.equal(model.links.brokenCount,1);
 assert.equal(model.links.items[1].httpStatus,404);
 assert.equal(model.images.oversizedCount,1);
 assert.equal(model.images.heavyCount,1);
 assert.equal(model.images.totalTransferKb,310.5);
 assert.equal(model.techDiff.diff.hiddenWithoutJsPct,90);
});

test('workspace-store migrates legacy url_nodes, persists indexability fields and serves non_indexable/canonicalised slices and hints',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u85-db-'));
 try{
  const dbDir=path.join(tmpDir,'.reproleaf');
  await mkdir(dbDir,{recursive:true});
  const legacy=new DatabaseSync(path.join(dbDir,'workspace.sqlite'));
  legacy.exec(`
   CREATE TABLE snapshots (id INTEGER PRIMARY KEY AUTOINCREMENT, origin TEXT NOT NULL, start_url TEXT NOT NULL, created_at TEXT NOT NULL, crawled_pages INTEGER NOT NULL, errors INTEGER NOT NULL, warnings INTEGER NOT NULL, summary_json TEXT NOT NULL);
   CREATE TABLE url_nodes (snapshot_id INTEGER NOT NULL, url TEXT NOT NULL, final_url TEXT NOT NULL, depth INTEGER NOT NULL, click_depth INTEGER, status INTEGER NOT NULL, ttfb_ms INTEGER NOT NULL, word_count INTEGER NOT NULL, title TEXT NOT NULL, h1 TEXT NOT NULL, canonical TEXT NOT NULL, pagerank REAL NOT NULL DEFAULT 0, cheirank REAL NOT NULL DEFAULT 0, incoming_count INTEGER NOT NULL DEFAULT 0, outgoing_count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (snapshot_id, url));
   CREATE TABLE link_edges (snapshot_id INTEGER NOT NULL, source_url TEXT NOT NULL, target_url TEXT NOT NULL, anchor TEXT NOT NULL, rel TEXT NOT NULL, is_internal INTEGER NOT NULL);
   CREATE TABLE findings (id INTEGER PRIMARY KEY AUTOINCREMENT, snapshot_id INTEGER NOT NULL, code TEXT NOT NULL, severity TEXT NOT NULL, url TEXT NOT NULL, message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open');
  `);
  legacy.close();

  const {db}=await openWorkspaceDb(tmpDir);
  try{
   const saved=saveCrawlSnapshot(db,{
    summary:{origin:'https://idx.test',startUrl:'https://idx.test/'},
    pages:[
     {url:'https://idx.test/',depth:0,status:200,ttfbMs:20,wordCount:300,title:'Home',description:'Main landing',h1:['Home'],canonical:'https://idx.test/',robotsMeta:'index, follow',internalLinks:[],externalLinks:[]},
     {url:'https://idx.test/dup?v=2',depth:1,status:200,ttfbMs:25,wordCount:200,title:'Dup',description:'Dup desc',h1:['Dup'],canonical:'https://idx.test/dup',robotsMeta:'index, follow',internalLinks:[],externalLinks:[]},
     {url:'https://idx.test/private',depth:1,status:200,ttfbMs:30,wordCount:100,title:'Private',h1:['Private'],canonical:'https://idx.test/private',robotsMeta:'noindex',internalLinks:[],externalLinks:[]}
    ],
    profile:{findings:[{code:'NOINDEX_PAGE',severity:'warning',url:'https://idx.test/private',message:'Noindex directive'}]},
    anomalies:{findings:[]}
   });

   const ov=getSnapshotOverview(db,saved.snapshotId);
   assert.equal(ov.slices.canonicalisedCount,1);
   assert.equal(ov.slices.nonIndexableCount,2);
   assert.equal(ov.hints.length,1);
   assert.equal(ov.hints[0].code,'NOINDEX_PAGE');

   const nonIdx=querySnapshotPages(db,saved.snapshotId,{statusBucket:'non_indexable'});
   assert.equal(nonIdx.total,2);
   const canonSlice=querySnapshotPages(db,saved.snapshotId,{statusBucket:'canonicalised'});
   assert.equal(canonSlice.total,1);
   assert.equal(canonSlice.pages[0].indexabilityReason,'Canonicalised');
  }finally{
   db.close();
  }
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('Sprint U8.5 Chrome extension scripts and uiClientScript pass syntax checks cleanly',()=>{
 execFileSync(process.execPath,['--check',path.join(repoRoot,'src','serp-metrics.mjs')],{stdio:'pipe'});
 for(const rel of ['handoff-core.mjs','dom-capture.mjs','inspector-ui.mjs']){
  execFileSync(process.execPath,['--check',path.join(repoRoot,'integrations','chrome-extension',rel)],{stdio:'pipe'});
 }
 const html=renderUiHtml({version:'2.3.1',allowNetwork:true,dbPath:'local.sqlite'});
 assert.ok(html.includes('Directory Section'));
 assert.ok(uiClientScript.includes('directoryColor'));
 assert.ok(uiClientScript.includes('renderHints'));
 assert.ok(uiClientScript.includes('placedBoxes'));
});
