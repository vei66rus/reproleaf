import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {
 buildAllPatchesFromCrawl,
 generateLlmsFromCrawl,
 generateRedirectPatches,
 generateSchemaStubs
} from '../src/patch-generators.mjs';
import {exportCrawlHtml} from '../src/crawl-report.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {uiClientScript} from '../src/ui-client.mjs';
import {openWorkspaceDb,saveCrawlSnapshot} from '../src/workspace-store.mjs';

function makeSampleCrawl(){
 const origin='https://patches.test';
 return {
  summary:{origin,startUrl:`${origin}/`,crawledPages:5},
  audit:{scores:{overall:85,technical:82,geo:90},geo:{},linkEquity:{summary:{orphanCount:0},topPages:[]}},
  profile:{
   summary:{avgTtfbMs:50,brokenInternalLinkCount:0,canonicalIssueCount:0},
   redirectChains:[
    {
     url:`${origin}/legacy`,
     finalUrl:`${origin}/blog/guide`,
     hops:2,
     chain:[
      {url:`${origin}/legacy`,status:301,location:`${origin}/old-blog`},
      {url:`${origin}/old-blog`,status:302,location:`${origin}/blog/guide`}
     ]
    }
   ],
   findings:[]
  },
  anomalies:{summary:{soft404Count:0,thinContentCount:0},findings:[]},
  pages:[
   {
    url:`${origin}/`,
    finalUrl:`${origin}/`,
    depth:0,
    status:200,
    ttfbMs:25,
    wordCount:450,
    pageRank:0.45,
    title:'Patch Home',
    description:'Canonical root summary for patches.test.',
    h1:['Patch Toolkit Home'],
    robotsMeta:'',
    xRobotsTag:'',
    redirectChain:[],
    internalLinks:[{url:`${origin}/docs/start`,anchor:'Docs',rel:''}],
    externalLinks:[]
   },
   {
    url:`${origin}/docs/start`,
    finalUrl:`${origin}/docs/start`,
    depth:1,
    status:200,
    ttfbMs:30,
    wordCount:900,
    pageRank:0.35,
    title:'Getting Started [Docs]',
    description:'Install guide.',
    h1:['Getting Started'],
    robotsMeta:'index, follow',
    xRobotsTag:'',
    redirectChain:[],
    internalLinks:[],
    externalLinks:[]
   },
   {
    url:`${origin}/blog/guide`,
    finalUrl:`${origin}/blog/guide`,
    depth:1,
    status:200,
    ttfbMs:35,
    wordCount:1100,
    pageRank:0.25,
    title:'Technical SEO Guide',
    description:'Guide body.',
    h1:['Technical SEO Guide'],
    robotsMeta:'',
    xRobotsTag:'',
    redirectChain:[],
    internalLinks:[],
    externalLinks:[]
   },
   {
    url:`${origin}/private-noindex`,
    finalUrl:`${origin}/private-noindex`,
    depth:1,
    status:200,
    ttfbMs:20,
    wordCount:300,
    pageRank:0.15,
    title:'Private Draft',
    description:'Should not enter llms.txt.',
    h1:['Private Draft'],
    robotsMeta:'noindex, nofollow',
    xRobotsTag:'',
    redirectChain:[],
    internalLinks:[],
    externalLinks:[]
   },
   {
    url:`${origin}/gone`,
    finalUrl:`${origin}/gone`,
    depth:2,
    status:404,
    ttfbMs:15,
    wordCount:20,
    pageRank:0.05,
    title:'Not Found',
    description:'',
    h1:['404'],
    robotsMeta:'',
    xRobotsTag:'',
    redirectChain:[],
    internalLinks:[],
    externalLinks:[]
   }
  ]
 };
}

test('generateLlmsFromCrawl excludes noindex/404/NaN, falls back bad origin and produces valid llms.txt',()=>{
 const crawl=makeSampleCrawl();
 crawl.summary.origin='not-a-valid-url';
 crawl.pages.push({
  url:'https://patches.test/bad-status',
  status:'not-a-number',
  wordCount:500,
  title:'Invalid Status Page'
 });
 const res=generateLlmsFromCrawl({crawl,maxFullTokens:1000});
 assert.equal(res.ok,true);
 assert.equal(res.includedCount,3);
 assert.ok(res.llmsTxt.includes('## Docs'));
 assert.ok(res.llmsTxt.includes('Getting Started Docs'));
 assert.equal(res.llmsTxt.includes('private-noindex'),false);
 assert.equal(res.llmsTxt.includes('/gone'),false);
 assert.equal(res.llmsTxt.includes('bad-status'),false);
 assert.ok(res.audit.ok);
 assert.ok(res.llmsTokens>0);

 const stubsRes=generateSchemaStubs({crawl:{pages:crawl.pages}});
 assert.equal(stubsRes.stubCount,4);
});

test('generateRedirectPatches blocks raw injection chars before URL normalization and preserves 302 in nginx',()=>{
 const crawl=makeSampleCrawl();
 const res=generateRedirectPatches({
  crawl,
  redirects:[
   {from:'/same',to:'https://patches.test/same',status:301},
   {from:'/temp-route',to:'https://patches.test/blog/guide',status:302},
   {from:'/newline\ninject',to:'https://patches.test/ok',status:301},
   {from:'/cr\rinject',to:'https://patches.test/ok',status:301},
   {from:'/quote"inject',to:'https://patches.test/ok',status:301},
   {from:'/brace{inject}',to:'https://patches.test/ok',status:301},
   {from:'/backslash\\inject',to:'https://patches.test/ok',status:301},
   {from:'/null\x00inject',to:'https://patches.test/ok',status:301},
   {from:'//evil.test/protocol-rel',to:'https://patches.test/ok',status:301},
   {from:'/target-newline',to:'https://patches.test/ok\nevil',status:301},
   {from:'/var/$evil',to:'https://patches.test/ok',status:301},
   {from:'/quote"semi;',to:'https://patches.test/ok',status:301}
  ]
 });
 assert.equal(res.ok,true);
 assert.equal(res.ruleCount,3);
 assert.equal(res.collapsedHops>=1,true);
 assert.equal(res.skippedUnsafe,10);
 assert.ok(res.nginx.includes("'/legacy' 'https://patches.test/blog/guide';"));
 assert.ok(res.nginx.includes("'/old-blog' 'https://patches.test/blog/guide';"));
 assert.ok(res.nginx.includes('return 301 $reproleaf_redirect_301;'));
 assert.ok(res.nginx.includes('return 302 $reproleaf_redirect_302;'));
 assert.equal(res.nginx.includes('inject'),false);
 assert.equal(res.nginx.includes('evil'),false);
 assert.ok(res.htaccess.includes('RewriteRule ^legacy/?$ https://patches.test/blog/guide [R=301,L]'));
 const wp=JSON.parse(res.wordpressRedirection);
 assert.equal(wp.redirects.length,3);
});

test('generateSchemaStubs builds root Organization, Article and FAQPage and escapes </script>',()=>{
 const rootRes=generateSchemaStubs({
  url:'https://patches.test/',
  title:'Home Page',
  description:'Summary </script><script>alert(1)</script> & details',
  siteName:'Patches </script>'
 });
 assert.equal(rootRes.stubCount,1);
 assert.deepEqual(rootRes.stubs[0].types,['Organization','WebSite']);
 assert.equal(rootRes.stubs[0].scriptTag.includes('</script><script>'),false);
 assert.ok(rootRes.stubs[0].scriptTag.includes('\\u003c/script\\u003e'));

 const articleRes=generateSchemaStubs({
  url:'https://patches.test/blog/seo-checklist',
  title:'SEO Checklist',
  authorName:'Evgeniy Volkov'
 });
 assert.deepEqual(articleRes.stubs[0].types,['Article','BreadcrumbList']);

 const faqRes=generateSchemaStubs({
  url:'https://patches.test/faq',
  faqs:[{question:'How does it run?',answer:'Locally on your machine.'}]
 });
 assert.deepEqual(faqRes.stubs[0].types,['FAQPage']);
});

test('ui-server GET /api/snapshots/:id/patches, vm.Script uiClientScript and HTML Ready-to-Apply Fixes work safely',async()=>{
 assert.doesNotThrow(()=>new vm.Script(uiClientScript));
 assert.equal(uiClientScript.includes('innerHTML'),false);

 const crawl=makeSampleCrawl();
 crawl.pages[0].title='Home </script><img src=x onerror=alert(1)>';
 const html=exportCrawlHtml(crawl);
 assert.ok(html.includes('Ready-to-Apply Fixes'));
 assert.ok(html.includes('data-copy-target="patch-llms"'));
 assert.equal(html.includes('<img src=x onerror=alert(1)>'),false);

 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u4-ui-'));
 try{
  const {db}=await openWorkspaceDb(tmpDir);
  let snapshotId;
  try{
   snapshotId=saveCrawlSnapshot(db,crawl).snapshotId;
  }finally{db.close();}

  const server=await startUiServer({port:0,dir:tmpDir,allowNetwork:false});
  try{
   const res=await fetch(`${server.origin}/api/snapshots/${snapshotId}/patches`);
   assert.equal(res.status,200);
   const data=await res.json();
   assert.ok(data.llms.llmsTxt.includes('https://patches.test/'));
   assert.ok(data.schema.stubCount>=1);
  }finally{
   await server.close();
  }
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('CLI generate --help, redirects nginx and generate all --output directory work end to end',async()=>{
 const cliPath=path.resolve('src/cli.mjs');
 const helpText=execFileSync(process.execPath,[cliPath,'generate','--help'],{encoding:'utf8'});
 assert.ok(helpText.includes('npx reproleaf generate'));

 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u4-cli-'));
 try{
  const crawlPath=path.join(tmpDir,'crawl.json');
  const outDir=path.join(tmpDir,'patches');
  await writeFile(crawlPath,JSON.stringify(makeSampleCrawl()),'utf8');

  const nginxOut=execFileSync(process.execPath,[cliPath,'generate','redirects','--file',crawlPath,'--format','nginx'],{encoding:'utf8'});
  assert.ok(nginxOut.includes('map $request_uri $reproleaf_redirect'));

  const allStdout=execFileSync(process.execPath,[cliPath,'generate','all','--file',crawlPath,'--output',outDir],{encoding:'utf8'});
  const manifest=JSON.parse(allStdout);
  assert.equal(manifest.ok,true);
  assert.equal(manifest.summary.redirectRules,2);

  const writtenNginx=await readFile(path.join(outDir,'redirects.nginx.conf'),'utf8');
  const writtenLlms=await readFile(path.join(outDir,'llms.txt'),'utf8');
  const writtenWp=JSON.parse(await readFile(path.join(outDir,'redirects-wp.json'),'utf8'));
  const writtenSchema=JSON.parse(await readFile(path.join(outDir,'schema-stubs.json'),'utf8'));
  assert.ok(writtenNginx.includes('/legacy'));
  assert.ok(writtenLlms.includes('# Patch Home'));
  assert.equal(writtenWp.redirects.length,2);
  assert.equal(writtenSchema.stubCount,4);
 }finally{
  await rm(tmpDir,{recursive:true,force:true});
 }
});
