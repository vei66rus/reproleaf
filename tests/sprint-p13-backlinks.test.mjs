import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
 buildBacklinkAuditReport,
 classifyAnchorType,
 parseBacklinksCsv
} from '../src/backlink-analyzer.mjs';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {openWorkspaceDb,saveCrawlSnapshot} from '../src/workspace-store.mjs';

test('Sprint P13 parses full backlink CSV and GSC links exports with anchor classification',()=>{
 const fullCsv=[
  'Referring page URL,Target URL,Anchor,Rel,Domain Rating,First seen',
  'https://webdev-digest.example/post-1,https://growth-site.example/,Growth Site audit,dofollow,78,2026-11-10',
  'https://js-weekly.example/issue-9,https://growth-site.example/tools,https://growth-site.example/tools,dofollow,71,2026-11-14',
  'https://blog-notes.example/links,/old-pricing,read more,nofollow,45,2026-11-20',
  'https://forum.example/thread,https://growth-site.example/guide,seo checklist,ugc,39,2026-11-22'
 ].join('\n');

 const rows=parseBacklinksCsv(fullCsv,{origin:'https://growth-site.example'});
 assert.equal(rows.length,4);
 assert.equal(rows[0].sourceDomain,'webdev-digest.example');
 assert.equal(rows[2].targetUrl,'https://growth-site.example/old-pricing');
 assert.equal(classifyAnchorType('Growth Site audit','growth-site.example'),'branded');
 assert.equal(classifyAnchorType('https://growth-site.example/tools','growth-site.example'),'naked_url');
 assert.equal(classifyAnchorType('read more','growth-site.example'),'generic');
 assert.equal(classifyAnchorType('seo checklist','growth-site.example'),'exact_commercial');
 assert.equal(classifyAnchorType('[image]','growth-site.example'),'empty');

 const gscCsv=[
  'Top linking sites,Linking pages',
  'dev.to,14',
  'github.com,9'
 ].join('\n');
 const gscRows=parseBacklinksCsv(gscCsv,{origin:'https://growth-site.example',format:'gsc-links'});
 assert.equal(gscRows.length,2);
 assert.equal(gscRows[0].linkCount,14);
});

test('Sprint P13 detects broken 404 reclamation and 301 redirect equity leaks against crawled pages',()=>{
 const rep=buildBacklinkAuditReport({
  origin:'https://growth-site.example',
  crawlNodes:[
   {url:'https://growth-site.example/',final_url:'https://growth-site.example/',status:200,canonical:'https://growth-site.example/'},
   {url:'https://growth-site.example/old-pricing',final_url:'https://growth-site.example/old-pricing',status:404,canonical:''},
   {url:'https://growth-site.example/moved-guide',final_url:'https://growth-site.example/guide',status:301,canonical:''}
  ],
  backlinks:[
   {sourceUrl:'https://webdev-digest.example/p1',sourceDomain:'webdev-digest.example',targetUrl:'https://growth-site.example/',targetKey:'growth-site.example/',anchor:'Growth Site',rel:'dofollow',domainRating:78,linkCount:1},
   {sourceUrl:'https://frontend-notes.example/p2',sourceDomain:'frontend-notes.example',targetUrl:'https://growth-site.example/old-pricing',targetKey:'growth-site.example/old-pricing',anchor:'pricing table',rel:'dofollow',domainRating:64,linkCount:2},
   {sourceUrl:'https://community-hub.example/p3',sourceDomain:'community-hub.example',targetUrl:'https://growth-site.example/moved-guide',targetKey:'growth-site.example/moved-guide',anchor:'guide',rel:'nofollow',domainRating:50,linkCount:1}
  ]
 });

 assert.equal(rep.summary.totalBacklinks,4);
 assert.equal(rep.summary.referringDomains,3);
 assert.equal(rep.summary.brokenBacklinkCount,2);
 assert.equal(rep.summary.redirectedBacklinkCount,1);
 assert.equal(rep.brokenBacklinks[0].targetUrl,'https://growth-site.example/old-pricing');
 assert.equal(rep.redirectedBacklinks[0].crawlStatus,301);
 assert.equal(rep.topReferringDomains.length,3);
});

test('Sprint P13 HTTP routes import backlinks, update executive referring domains, enforce CSRF, and pass UI contracts',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p13-http-'));
 const {db}=await openWorkspaceDb(tmp);
 const {snapshotId}=saveCrawlSnapshot(db,{
  summary:{startUrl:'https://growth-site.example/',crawledPages:2,errors:1,warnings:0},
  audit:{scores:{overall:82,technical:80,geo:88},topIssues:[]},
  profile:{findings:[]},
  pages:[
   {url:'https://growth-site.example/',status:200,depth:0,ttfbMs:95,wordCount:500,title:'Home',h1:'Home'},
   {url:'https://growth-site.example/legacy-pricing',status:404,depth:1,ttfbMs:110,wordCount:40,title:'Not Found',h1:''}
  ],
  edges:[]
 },null);
 try{db.exec('PRAGMA wal_checkpoint(TRUNCATE);');}catch{}
 try{db.close();}catch{}

 const srv=await startUiServer({dir:tmp,port:0,allowNetwork:false});
 try{
  const csrfFail=await fetch(`${srv.origin}/api/workspace/backlinks/import`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({csvText:'Referring page URL,Target URL\nhttps://a.example,https://growth-site.example/'})
  });
  assert.equal(csrfFail.status,403);

  const hdrs={'Content-Type':'application/json','X-Reproleaf-UI':'1'};
  const impRes=await fetch(`${srv.origin}/api/workspace/backlinks/import`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({
    snapshotId,
    csvText:[
     'Referring page URL,Target URL,Anchor,Rel,Domain Rating',
     'https://webdev-digest.example/review,https://growth-site.example/,Growth Site,dofollow,75',
     'https://js-news.example/404,https://growth-site.example/legacy-pricing,pricing tiers,dofollow,62'
    ].join('\n')
   })
  });
  assert.equal(impRes.status,200);
  const impJson=await impRes.json();
  assert.equal(impJson.ok,true);
  assert.equal(impJson.importedCount,2);
  assert.equal(impJson.report.summary.referringDomains,2);
  assert.equal(impJson.report.summary.brokenBacklinkCount,1);

  const getRes=await fetch(`${srv.origin}/api/workspace/backlinks?snapshotId=${snapshotId}`);
  assert.equal(getRes.status,200);
  const getJson=await getRes.json();
  assert.equal(getJson.hasBacklinks,true);
  assert.equal(getJson.report.brokenBacklinks.length,1);

  const exRes=await fetch(`${srv.origin}/api/workspace/executive?snapshotId=${snapshotId}`);
  assert.equal(exRes.status,200);
  const exJson=await exRes.json();
  assert.equal(exJson.domainCards[0].origin,'https://growth-site.example');
  assert.equal(exJson.domainCards[0].referringDomains,2);
  assert.equal(exJson.activeDomain.seo.referringDomains,2);

  const html=renderUiHtml({version:'3.0.0',allowNetwork:true,dbPath:'local.sqlite'});
  assert.ok(html.includes('id="backlinks-section"'));
  assert.ok(html.includes('data-tab="backlinks"'));
  assert.doesNotMatch(uiClientScript,/innerHTML|outerHTML|insertAdjacentHTML/);
  assert.doesNotThrow(()=>new Function(uiClientScript));
  assert.equal(buildStudioApiCatalog(srv.origin).endpoints.length,35);
 }finally{
  await srv.close();
  await rm(tmp,{recursive:true,force:true}).catch(()=>{});
 }
});
