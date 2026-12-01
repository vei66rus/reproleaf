import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {buildCompetitorGapReport,parseCompetitorKeywordsCsv} from '../src/competitor-gap.mjs';
import {
 createRankProject,
 openWorkspaceDb,
 saveCrawlSnapshot,
 saveRankSnapshots,
 upsertRankKeywords
} from '../src/workspace-store.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';

test('Sprint P14 parseCompetitorKeywordsCsv normalizes Semrush/Ahrefs CSVs and deduplicates keywords',()=>{
 const semrushCsv=[
  'Keyword,Position,Search Volume,Traffic,URL',
  'Technical SEO Audit,4,2400,420,/seo-audit',
  'technical seo audit,2,2400,680,https://rival-lab.example/seo-audit',
  'Broken Link Building,12,1300,140,https://rival-lab.example/broken-links',
  'Invalid Pos Row,0,500,10,https://rival-lab.example/bad'
 ].join('\n');

 const rows=parseCompetitorKeywordsCsv(semrushCsv,{competitorOrigin:'https://rival-lab.example'});
 assert.equal(rows.length,2);
 const tech=rows.find(r=>r.keyword==='technical seo audit');
 assert.ok(tech);
 assert.equal(tech.position,2);
 assert.equal(tech.volume,2400);
 assert.equal(tech.traffic,1100);
 assert.equal(tech.rankedUrl,'https://rival-lab.example/seo-audit');
});

test('Sprint P14 buildCompetitorGapReport classifies Missing, Untapped, Weak, Strong, Shared, Unique accurately',()=>{
 const rep=buildCompetitorGapReport({
  ourOrigin:'https://growth-site.example',
  ourMetrics:{hasCrawl:true,healthScore:91,geoScore:88,crawledPages:40,indexableShare:95,avgWordCount:1250,referringDomains:18},
  ourKeywords:[
   {keyword:'site speed test',position:3,volume:4400,traffic:520,url:'https://growth-site.example/speed'},
   {keyword:'schema validator',position:18,volume:1600,traffic:80,url:'https://growth-site.example/schema'},
   {keyword:'reproleaf crawl',position:1,volume:320,traffic:190,url:'https://growth-site.example/reproleaf'},
   {keyword:'redirect checker',position:7.2,volume:1200,traffic:110,url:'https://growth-site.example/redirects'}
  ],
  competitors:[
   {
    id:1,
    origin:'https://alpha-seo.example',
    host:'alpha-seo.example',
    name:'Alpha SEO',
    metrics:{hasCrawl:true,healthScore:82,geoScore:74,crawledPages:25,indexableShare:88,avgWordCount:980,referringDomains:10},
    keywords:[
     {keyword:'site speed test',position:9,volume:4400,traffic:180,rankedUrl:'https://alpha-seo.example/speed'},
     {keyword:'schema validator',position:4,volume:1600,traffic:380,rankedUrl:'https://alpha-seo.example/schema'},
     {keyword:'redirect checker',position:7,volume:1200,traffic:115,rankedUrl:'https://alpha-seo.example/redirects'},
     {keyword:'orphan pages checker',position:5,volume:900,traffic:140,rankedUrl:'https://alpha-seo.example/orphan'},
     {keyword:'llms txt generator',position:8,volume:720,traffic:95,rankedUrl:'https://alpha-seo.example/llms'}
    ]
   },
   {
    id:2,
    origin:'https://beta-tools.example',
    host:'beta-tools.example',
    name:'Beta Tools',
    keywords:[
     {keyword:'orphan pages checker',position:3,volume:900,traffic:210,rankedUrl:'https://beta-tools.example/orphan'}
    ]
   }
  ]
 });

 const byKw=new Map(rep.keywords.map(r=>[r.keyword,r]));
 assert.equal(byKw.get('orphan pages checker').bucket,'missing');
 assert.equal(byKw.get('llms txt generator').bucket,'untapped');
 assert.equal(byKw.get('schema validator').bucket,'weak');
 assert.equal(byKw.get('site speed test').bucket,'strong');
 assert.equal(byKw.get('redirect checker').bucket,'shared');
 assert.equal(byKw.get('reproleaf crawl').bucket,'unique');
 assert.equal(rep.summary.competitorCount,2);
 assert.equal(rep.summary.missingCount,1);
 assert.equal(rep.summary.untappedCount,1);
 assert.equal(rep.charts.radar.series.length,3);
 assert.equal(rep.domainComparison[1].healthScore,82);
});

test('Sprint P14 HTTP routes persist competitors, enforce CSRF/SSRF, merge crawl scores, and pass UI contracts',async()=>{
 const tmp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p14-http-'));
 const {db}=await openWorkspaceDb(tmp);
 const {snapshotId}=saveCrawlSnapshot(db,{
  summary:{startUrl:'https://growth-site.example/',crawledPages:2,errors:0,warnings:0},
  audit:{scores:{overall:94,technical:92,geo:96},topIssues:[]},
  profile:{findings:[]},
  pages:[
   {url:'https://growth-site.example/',status:200,depth:0,ttfbMs:80,wordCount:820,title:'Home',h1:'Home'},
   {url:'https://growth-site.example/speed',status:200,depth:1,ttfbMs:95,wordCount:1400,title:'Speed',h1:'Speed'}
  ],
  edges:[]
 },null);

 saveCrawlSnapshot(db,{
  summary:{startUrl:'https://rival-audit.example/',crawledPages:1,errors:1,warnings:0},
  audit:{scores:{overall:78,technical:74,geo:65},topIssues:[]},
  profile:{findings:[]},
  pages:[
   {url:'https://rival-audit.example/',status:200,depth:0,ttfbMs:210,wordCount:500,title:'Rival',h1:'Rival'}
  ],
  edges:[]
 },null);

 const rp=createRankProject(db,{name:'Growth Site',origin:'https://growth-site.example',locale:'en',country:'us'});
 upsertRankKeywords(db,rp.id,[{keyword:'site speed test',targetUrl:'https://growth-site.example/speed'}]);
 saveRankSnapshots(db,rp.id,[{
  keyword:'site speed test',
  checkDate:'2026-11-30',
  position:2,
  rankedUrl:'https://growth-site.example/speed',
  clicks:40,
  impressions:1200,
  ctr:0.033,
  source:'gsc'
 }]);
 try{db.exec('PRAGMA wal_checkpoint(TRUNCATE);');}catch{}
 try{db.close();}catch{}

 const srv=await startUiServer({dir:tmp,port:0,allowNetwork:false});
 try{
  const csrfFail=await fetch(`${srv.origin}/api/workspace/competitors/import`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({competitorOrigin:'https://rival-audit.example',csvText:'Keyword,Position\ntest,2'})
  });
  assert.equal(csrfFail.status,403);

  const hdrs={'Content-Type':'application/json','X-Reproleaf-UI':'1'};
  const ssrfFail=await fetch(`${srv.origin}/api/workspace/competitors/import`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({snapshotId,competitorOrigin:'http://169.254.169.254',csvText:'Keyword,Position\nmeta,1'})
  });
  assert.equal(ssrfFail.status,400);

  const impRes=await fetch(`${srv.origin}/api/workspace/competitors/import`,{
   method:'POST',
   headers:hdrs,
   body:JSON.stringify({
    snapshotId,
    competitorOrigin:'https://rival-audit.example',
    competitorName:'Rival Audit',
    csvText:[
     'Keyword,Position,Search Volume,Traffic,URL',
     'site speed test,6,1200,150,https://rival-audit.example/speed',
     'llms txt validator,3,900,240,https://rival-audit.example/llms'
    ].join('\n')
   })
  });
  assert.equal(impRes.status,200);
  const impJson=await impRes.json();
  assert.equal(impJson.ok,true);
  assert.equal(impJson.importedCount,2);
  assert.equal(impJson.hasCompetitors,true);
  assert.equal(impJson.report.summary.missingCount,1);
  assert.equal(impJson.report.summary.strongCount,1);
  assert.equal(impJson.report.domainComparison[1].hasCrawl,true);
  assert.equal(impJson.report.domainComparison[1].healthScore,78);

  const getRes=await fetch(`${srv.origin}/api/workspace/competitors?snapshotId=${snapshotId}`);
  assert.equal(getRes.status,200);
  const getJson=await getRes.json();
  assert.equal(getJson.competitors.length,1);

  const exRes=await fetch(`${srv.origin}/api/workspace/executive?snapshotId=${snapshotId}`);
  assert.equal(exRes.status,200);
  const exJson=await exRes.json();
  const growthCard=exJson.domainCards.find(c=>c.host==='growth-site.example');
  assert.ok(growthCard);
  assert.equal(growthCard.competitorCount,1);

  const delRes=await fetch(`${srv.origin}/api/workspace/competitors/${impJson.competitorId}`,{
   method:'DELETE',
   headers:{'X-Reproleaf-UI':'1'}
  });
  assert.equal(delRes.status,200);
  const delJson=await delRes.json();
  assert.equal(delJson.deleted,true);
  assert.equal(delJson.hasCompetitors,false);

  const html=renderUiHtml({version:'3.0.0',allowNetwork:true,dbPath:'local.sqlite'});
  assert.ok(html.includes('id="competitors-section"'));
  assert.ok(html.includes('data-tab="competitors"'));
  assert.ok(html.includes('data-hub="overview"'));
  assert.ok(html.includes('data-hub="audit"'));
  assert.ok(html.includes('id="inspector-panel" class="inspector hidden"'));
  assert.ok(html.includes('id="inspector-close-btn"'));
  assert.doesNotMatch(uiClientScript,/innerHTML|outerHTML|insertAdjacentHTML/);
  assert.doesNotThrow(()=>new Function(uiClientScript));
  assert.equal(buildStudioApiCatalog(srv.origin).endpoints.length,35);
 }finally{
  await srv.close();
  await rm(tmp,{recursive:true,force:true}).catch(()=>{});
 }
});
