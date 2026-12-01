import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {
 buildDetailedInspection,
 classifyLlmsResponse,
 exportImagesCsv,
 exportLinksCsv,
 formatHeadingsOutline,
 parseRobotsAiRules
} from '../integrations/chrome-extension/handoff-core.mjs';
import {
 packageExtensions,
 createDeterministicZip,
 validateChromeExtension,
 validateVscodeExtension
} from '../src/package-extensions.mjs';

const repoRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const chromeDir=path.join(repoRoot,'integrations','chrome-extension');
const vscodeDir=path.join(repoRoot,'integrations','vscode');

test('buildDetailedInspection covers all 8 tabs, CSV formula protection, headings outline, robots AI bots and llms soft-404',()=>{
 const snapshot={
  url:'https://example.com/guide/seo-audit',
  origin:'https://example.com',
  title:'Complete Technical SEO & GEO Guide for Engineering Teams',
  description:'Actionable deterministic SEO, Schema.org JSON-LD, internal PageRank, and AI crawler inspection playbook.',
  canonical:'https://example.com/guide/seo-audit',
  robots:'index, follow',
  hasViewport:true,
  htmlLang:'en',
  charset:'UTF-8',
  headings:[
   {level:1,text:'Technical SEO Guide'},
   {level:3,text:'Skipped Level'},
   {level:2,text:'Internal Linking'}
  ],
  links:[
   {href:'https://example.com/pricing',anchor:'=HYPERLINK("http://evil.test","Click")',rel:'',isInternal:true,nofollow:false,sponsored:false,ugc:false},
   {href:'https://partner.example/ref',anchor:'',rel:'nofollow sponsored',isInternal:false,nofollow:true,sponsored:true,ugc:false}
  ],
  images:[
   {src:'https://example.com/hero.png',alt:'=1+1',hasAlt:true,width:'800',height:'400',loading:'eager'},
   {src:'https://example.com/chart.png',alt:'',hasAlt:false,width:null,height:null,loading:'lazy'}
  ],
  missingAltCount:1,
  missingDimensionsCount:1,
  firstImageLazy:false,
  blockingHeadScripts:0,
  jsonLdTypes:['Article'],
  jsonLdErrors:0,
  jsonLdBlocks:[{'@context':'https://schema.org','@type':'Article',headline:'Technical SEO Guide'}],
  microdataTypes:['https://schema.org/BreadcrumbList'],
  og:{'og:title':'Technical SEO Guide','og:description':'Guide description','og:image':'https://example.com/og.png'},
  twitter:{'twitter:card':'summary_large_image'},
  hreflangs:[{lang:'en',href:'https://example.com/guide/seo-audit'},{lang:'x-default',href:'https://example.com/'}],
  wordCount:640,
  geoProbe:{
   robots:{status:200,contentType:'text/plain',text:'User-agent: GPTBot\nDisallow: /\n\nUser-agent: OAI-SearchBot\nAllow: /\n'},
   llms:{status:200,contentType:'text/html',text:'<!doctype html><html><body>SPA shell</body></html>'}
  },
  serp:{isSerp:false}
 };

 const model=buildDetailedInspection(snapshot,'en');
 assert.equal(model.overview.canonicalStatus,'self');
 assert.equal(model.overview.indexability,'indexable');
 assert.equal(model.overview.quickLinks.length,3);
 assert.equal(model.headings.jumpCount,1);
 assert.equal(model.links.internal,1);
 assert.equal(model.links.external,1);
 assert.equal(model.links.nofollow,1);
 assert.equal(model.links.sponsored,1);
 assert.equal(model.links.emptyAnchor,1);
 assert.equal(model.images.missingAlt,1);
 assert.equal(model.images.lazyCount,1);
 assert.equal(model.schema.blockCount,1);
 assert.equal(model.social.hasXDefault,true);
 assert.equal(model.social.missingRecommended.length,0);
 assert.equal(model.geo.robotsProbe.searchAllowedCount,5);
 assert.equal(model.geo.robotsProbe.trainingBlockedCount,1);
 assert.equal(model.geo.llmsProbe.soft404,true);
 assert.ok(model.geo.readyScore>=70&&model.geo.readyScore<100);

 const outline=formatHeadingsOutline(model.headings.items);
 assert.ok(outline.includes('- H1: Technical SEO Guide'));
 assert.ok(outline.includes('    - H3: Skipped Level'));

 const linksCsv=exportLinksCsv(model.links.items);
 assert.ok(linksCsv.includes("\"'=HYPERLINK"));

 const imagesCsv=exportImagesCsv(model.images.items);
 assert.ok(imagesCsv.includes("'=1+1"));

 const robotsRes=parseRobotsAiRules('User-agent: PerplexityBot\nDisallow: /\nUser-agent: *\nAllow: /\n');
 assert.equal(robotsRes.searchBlockedCount,1);

 const wildcardRobots=parseRobotsAiRules('User-agent: OAI-SearchBot\nDisallow: /*.pdf\nDisallow: /*?\nAllow: /\n\nUser-agent: ClaudeBot\nDisallow: /$\n');
 const oaiBot=wildcardRobots.bots.find(b=>b.agent==='OAI-SearchBot');
 const claudeBot=wildcardRobots.bots.find(b=>b.agent==='ClaudeBot');
 assert.equal(oaiBot.status,'allowed');
 assert.equal(claudeBot.status,'blocked');

 const brokenHeadingSnap={url:'https://example.com/',headings:[{level:1,text:'Home'},{level:3}],wordCount:200};
 const safeEval=buildDetailedInspection(brokenHeadingSnap,'en');
 assert.ok(safeEval.overview.evaluation.findings.some(f=>f.code==='heading-level-gap'));

 assert.equal(classifyLlmsResponse({status:200,contentType:'text/markdown',text:'# Site\n> Summary\n- [Docs](https://example.com/docs)\n'}).valid,true);
});

test('Chrome and VS Code extension validators and deterministic ZIP packager succeed cleanly',async()=>{
 const chromeCheck=await validateChromeExtension(chromeDir);
 assert.equal(chromeCheck.ok,true,chromeCheck.errors.join('; '));
 assert.ok(chromeCheck.files.includes('sidepanel.html'));
 assert.ok(chromeCheck.files.includes('dom-capture.mjs'));
 assert.ok(chromeCheck.files.includes('inspector-ui.mjs'));

 const vscodeCheck=await validateVscodeExtension(vscodeDir);
 assert.equal(vscodeCheck.ok,true,vscodeCheck.errors.join('; '));
 assert.equal(vscodeCheck.packageJson.version,'3.0.0');

 for(const rel of ['handoff-core.mjs','dom-capture.mjs','inspector-ui.mjs','popup.js','sidepanel.js']){
  execFileSync(process.execPath,['--check',path.join(chromeDir,rel)],{stdio:'pipe'});
 }
 execFileSync(process.execPath,['--check',path.join(repoRoot,'src','package-extensions.mjs')],{stdio:'pipe'});

 const tmpOut1=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u8-zip1-'));
 const tmpOut2=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u8-zip2-'));
 const badDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-u8-bad-'));
 try{
  const p1=await packageExtensions({rootDir:repoRoot,outDir:tmpOut1});
  const p2=await packageExtensions({rootDir:repoRoot,outDir:tmpOut2});
  assert.equal(p1.ok,true);
  assert.equal(p1.chrome.sha256,p2.chrome.sha256);
  assert.equal(p1.vscode.sha256,p2.vscode.sha256);

  const zipBytes=await readFile(p1.chrome.path);
  assert.equal(zipBytes.subarray(0,4).toString('hex'),'504b0304');
  assert.ok(zipBytes.includes(Buffer.from('sidepanel.html','utf8')));
  assert.ok(zipBytes.includes(Buffer.from('504b0506','hex')));

  assert.equal(p1.vscode.bundled,true);
  const vsZipBytes=await readFile(p1.vscode.path);
  assert.ok(vsZipBytes.includes(Buffer.from('extension.cjs','utf8')));

  assert.throws(()=>createDeterministicZip([{name:'../escape.txt',data:'x'}]),/Unsafe ZIP/i);
  assert.throws(()=>createDeterministicZip([{name:'a.txt',data:'1'},{name:'a.txt',data:'2'}]),/Duplicate ZIP/i);

  await writeFile(path.join(badDir,'manifest.json'),JSON.stringify({
   manifest_version:3,
   name:'Bad Ext',
   version:'1.0.0',
   host_permissions:['<all_urls>'],
   icons:{'16':'../outside.png'},
   content_security_policy:{extension_pages:"script-src 'self' 'unsafe-eval'"},
   action:{default_popup:'missing.html'}
  }),'utf8');
  await writeFile(path.join(badDir,'bad.js'),'el.innerHTML = x;\n','utf8');
  const badCheck=await validateChromeExtension(badDir);
  assert.equal(badCheck.ok,false);
  assert.ok(badCheck.errors.some(e=>/host_permissions/i.test(e)));
  assert.ok(badCheck.errors.some(e=>/escapes extension directory/i.test(e)));
  assert.ok(badCheck.errors.some(e=>/HTML injection sink/i.test(e)));
 }finally{
  await rm(tmpOut1,{recursive:true,force:true});
  await rm(tmpOut2,{recursive:true,force:true});
  await rm(badDir,{recursive:true,force:true});
 }
});
