import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {
 appendAuditHistory,
 buildDetailedInspection,
 buildSavedUrlEntry,
 buildStandaloneAuditHtml,
 computeHistoryDelta
} from '../integrations/chrome-extension/handoff-core.mjs';
import {
 packageExtensions,
 validateChromeExtension
} from '../src/package-extensions.mjs';

const repoRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const extDir=path.join(repoRoot,'integrations','chrome-extension');

function makeHealthySnapshot(){
 return {
  url:'https://evolkov.tech/en/tools/reproleaf/',
  origin:'https://evolkov.tech',
  title:'Reproleaf SEO & AI GEO Workbench',
  description:'Local-first technical SEO crawler, Chrome extension Side Panel, Core Web Vitals monitor and AI readiness.',
  canonical:'https://evolkov.tech/en/tools/reproleaf/',
  robots:'index, follow',
  hasViewport:true,
  htmlLang:'en',
  wordCount:680,
  headings:[
   {level:1,text:'Reproleaf Technical SEO Suite'},
   {level:2,text:'Core Web Vitals and DOM Analysis'},
   {level:2,text:'AI and GEO Readiness Checks'}
  ],
  links:[
   {href:'https://evolkov.tech/en/tools/',anchor:'Tools overview',rel:'',isInternal:true},
   {href:'https://schema.org/Article',anchor:'Schema Article spec',rel:'noopener',isInternal:false}
  ],
  images:[
   {src:'https://evolkov.tech/hero.webp',alt:'Reproleaf UI',hasAlt:true,width:'800',height:'450',transferKb:48.5,isOversized:false,loading:'eager'}
  ],
  missingAltCount:0,
  missingDimensionsCount:0,
  firstImageLazy:false,
  blockingHeadScripts:0,
  jsonLdTypes:['SoftwareApplication'],
  jsonLdBlocks:[{'@type':'SoftwareApplication',name:'Reproleaf'}],
  jsonLdErrors:0,
  og:{'og:title':'Reproleaf','og:description':'Technical SEO','og:image':'https://evolkov.tech/og.png'},
  twitter:{'twitter:card':'summary_large_image'},
  hreflangs:[],
  cwv:{ttfbMs:210,fcpMs:680,domInteractiveMs:790,lcpMs:1180,loadMs:1490,cls:0.01,transferKb:24,protocol:'h2'},
  resources:{
   totalRequests:14,
   totalTransferKb:384.2,
   firstPartyKb:290.2,
   thirdPartyKb:94.0,
   thirdPartyRequests:3,
   categories:{
    document:{count:1,transferKb:24.0},
    script:{count:4,transferKb:142.0},
    stylesheet:{count:2,transferKb:38.2},
    image:{count:4,transferKb:110.0},
    font:{count:2,transferKb:62.0},
    fetch:{count:1,transferKb:8.0},
    other:{count:0,transferKb:0}
   },
   heaviest:[
    {name:'https://evolkov.tech/app.js',host:'evolkov.tech',category:'script',isThirdParty:false,transferKb:88.4,durationMs:140}
   ]
  },
  topTermCounts:[
   {term:'reproleaf',count:14,densityPct:2.06},
   {term:'schema',count:9,densityPct:1.32},
   {term:'crawler',count:8,densityPct:1.18}
  ]
 };
}

test('buildDetailedInspection computes 6-axis analytics, overall score, CWV timeline and resource breakdown',()=>{
 const healthySnap=makeHealthySnapshot();
 const healthy=buildDetailedInspection(healthySnap,'en');
 assert.ok(healthy.analytics);
 assert.ok(healthy.analytics.overallScore>=85);
 assert.equal(healthy.analytics.grade,'A');
 assert.equal(healthy.analytics.scores.metadata,100);
 assert.equal(healthy.analytics.scores.structure,100);
 assert.equal(healthy.analytics.scores.performance,100);
 assert.equal(healthy.analytics.scores.linksMedia,100);
 assert.equal(healthy.analytics.scores.schemaSocial,100);
 assert.equal(healthy.analytics.cwvTimeline.length,5);
 assert.equal(healthy.analytics.resourceSummary.totalTransferKb,384.2);
 assert.equal(healthy.analytics.resourceSummary.thirdPartyPct,24);
 assert.equal(healthy.analytics.topTerms[0].term,'reproleaf');

 const savedEntry=buildSavedUrlEntry(healthySnap,healthy);
 assert.equal(savedEntry.overallScore,healthy.analytics.overallScore);
 assert.equal(savedEntry.totalTransferKb,384.2);

 const degraded=buildDetailedInspection({
  url:'https://broken.example/landing',
  title:'',
  description:'',
  canonical:'',
  robots:'noindex',
  hasViewport:false,
  htmlLang:'',
  wordCount:45,
  headings:[{level:2,text:'Wrong level'}],
  links:[{href:'https://broken.example/a',anchor:'',isInternal:true}],
  images:[{src:'https://broken.example/hero.jpg',hasAlt:false,isOversized:true,loading:'lazy'}],
  missingAltCount:1,
  missingDimensionsCount:1,
  firstImageLazy:true,
  blockingHeadScripts:3,
  jsonLdTypes:[],
  jsonLdBlocks:[],
  jsonLdErrors:1,
  cwv:{ttfbMs:2100,fcpMs:3400,lcpMs:4900,cls:0.35}
 },'en');

 assert.ok(degraded.analytics.overallScore<45);
 assert.equal(degraded.analytics.grade,'D');
 assert.ok(degraded.analytics.scores.metadata<30);
 assert.ok(degraded.analytics.scores.performance<30);
 assert.ok(degraded.analytics.scores.schemaSocial<40);
});

test('appendAuditHistory deduplicates rapid identical scans, enforces bounds, and computeHistoryDelta tracks drift',()=>{
 const snap1={
  ...makeHealthySnapshot(),
  geoProbe:{
   robots:{text:'User-agent: *\nAllow: /'},
   llms:{status:404,contentType:'text/plain',text:''}
  }
 };
 const model1=buildDetailedInspection(snap1,'en');

 let history=appendAuditHistory({}, {url:'javascript:alert(1)'}, model1);
 assert.deepEqual(history,{});

 history=appendAuditHistory(history,snap1,model1,{nowIso:'2026-12-01T10:00:00.000Z'});
 assert.equal(history[snap1.url].length,1);

 history=appendAuditHistory(history,snap1,model1,{nowIso:'2026-12-01T10:00:08.000Z'});
 assert.equal(history[snap1.url].length,1);
 assert.equal(computeHistoryDelta(history[snap1.url]),null);

 const improvedSnap={
  ...snap1,
  wordCount:920,
  cwv:{...snap1.cwv,lcpMs:890},
  geoProbe:{
   robots:{text:'User-agent: *\nAllow: /'},
   llms:{status:200,contentType:'text/plain',text:'# Reproleaf\n- [Guide](https://evolkov.tech/guide)'}
  }
 };
 const improvedModel=buildDetailedInspection(improvedSnap,'en');
 history=appendAuditHistory(history,improvedSnap,improvedModel,{nowIso:'2026-12-01T10:05:00.000Z'});
 assert.equal(history[snap1.url].length,2);

 const delta=computeHistoryDelta(history[snap1.url]);
 assert.ok(delta);
 assert.equal(delta.count,2);
 assert.equal(delta.deltas.lcpMs,-290);
 assert.equal(delta.deltas.wordCount,240);
 assert.ok(delta.deltas.geoScore>0);

 for(let i=0;i<5;i+=1){
  history=appendAuditHistory(
   history,
   {...snap1,url:`https://site-${i}.example/`},
   model1,
   {maxUrls:3,maxPerUrl:2,nowIso:`2026-12-01T11:0${i}:00.000Z`}
  );
 }
 assert.equal(Object.keys(history).length,3);
});

test('buildStandaloneAuditHtml escapes untrusted strings and contains zero script tags',()=>{
 const xssSnap={
  ...makeHealthySnapshot(),
  url:'https://evolkov.tech/?q=<script>alert(1)</script>',
  title:'Title "><script>alert(2)</script>',
  description:'Desc </style><script>alert(3)</script>'
 };
 const model=buildDetailedInspection(xssSnap,'en');
 const html=buildStandaloneAuditHtml(xssSnap,model,[], 'en');
 assert.ok(html.includes('<!doctype html>'));
 assert.equal(/<script\b/i.test(html),false);
 assert.ok(html.includes('&lt;script&gt;alert(2)&lt;/script&gt;'));
 assert.ok(html.includes('6-Axis Score Breakdown'));

 const jsSchemeSnap={
  ...makeHealthySnapshot(),
  url:'javascript:alert(1)',
  title:'Safe Text Title'
 };
 const jsModel=buildDetailedInspection(jsSchemeSnap,'en');
 const jsHtml=buildStandaloneAuditHtml(jsSchemeSnap,jsModel,[],'en');
 assert.equal(/<a\s+href="javascript:/i.test(jsHtml),false);
 assert.ok(jsHtml.includes('URL: javascript:alert(1)'));
});

test('Chrome extension passes MV3 validation with vendored Chart.js and deterministic ZIP includes vendor assets',async()=>{
 const check=await validateChromeExtension(extDir);
 assert.equal(check.ok,true,check.errors.join('; '));
 assert.ok(check.files.includes('vendor/chart.umd.js'));
 assert.ok(check.files.includes('vendor/CHART-LICENSE.md'));

 const popupHtml=await readFile(path.join(extDir,'popup.html'),'utf8');
 const sidepanelHtml=await readFile(path.join(extDir,'sidepanel.html'),'utf8');
 assert.ok(popupHtml.includes('<script src="vendor/chart.umd.js"></script>'));
 assert.ok(sidepanelHtml.includes('<script src="vendor/chart.umd.js"></script>'));

 for(const rel of ['dom-capture.mjs','handoff-core.mjs','inspector-ui.mjs','popup.js','sidepanel.js']){
  execFileSync(process.execPath,['--check',path.join(extDir,rel)],{stdio:'pipe'});
 }

 const outDir=await mkdtemp(path.join(tmpdir(),'reproleaf-p8-zip-'));
 try{
  const packaged=await packageExtensions({rootDir:repoRoot,outDir});
  assert.ok(packaged.chrome.files.includes('vendor/chart.umd.js'));
  assert.ok(packaged.chrome.files.includes('vendor/CHART-LICENSE.md'));
  const zipBytes=await readFile(packaged.chrome.path);
  assert.ok(zipBytes.includes(Buffer.from('vendor/chart.umd.js')));
  assert.ok(zipBytes.includes(Buffer.from('vendor/CHART-LICENSE.md')));
 }finally{
  await rm(outDir,{recursive:true,force:true});
 }
});
