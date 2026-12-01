import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {root} from '../src/catalog.mjs';
import {openWorkspaceDb,seedDemoWorkspace} from '../src/workspace-store.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {renderUiHtml,uiClientScript} from '../src/ui-client.mjs';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';

test('Sprint P17 seedDemoWorkspace populates every module and POST /api/workspace/demo-seed obeys CSRF',async()=>{
 const tmpUnit=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p17-unit-'));
 try{
  const {db}=await openWorkspaceDb(tmpUnit);
  const res=seedDemoWorkspace(db);
  assert.equal(res.ok,true);
  assert.equal(res.origin,'https://saas-docs-demo.example');
  assert.ok(res.snapshotId>=1);
  assert.ok(res.rankProjectId>=1);
  assert.ok(res.monitorId>=1);
  assert.deepEqual(res.seededModules,['crawl','traffic','ranks','backlinks','competitors','cwv','watch','gsc_insights','donor_vetting']);
  db.close();
 }finally{
  await rm(tmpUnit,{recursive:true,force:true}).catch(()=>{});
 }

 const tmpHttp=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p17-http-'));
 const srv=await startUiServer({dir:tmpHttp,port:0,allowNetwork:false});
 try{
  const csrfFail=await fetch(`${srv.origin}/api/workspace/demo-seed`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:'{}'
  });
  assert.equal(csrfFail.status,403);

  const seedRes=await fetch(`${srv.origin}/api/workspace/demo-seed`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:'{}'
  });
  assert.equal(seedRes.status,200);
  const seedJson=await seedRes.json();
  assert.equal(seedJson.ok,true);

  const [exRes,blRes,cpRes,cwvRes,digRes]=await Promise.all([
   fetch(`${srv.origin}/api/workspace/executive?snapshotId=${seedJson.snapshotId}`),
   fetch(`${srv.origin}/api/workspace/backlinks?snapshotId=${seedJson.snapshotId}`),
   fetch(`${srv.origin}/api/workspace/competitors?snapshotId=${seedJson.snapshotId}`),
   fetch(`${srv.origin}/api/workspace/cwv?snapshotId=${seedJson.snapshotId}`),
   fetch(`${srv.origin}/api/watch/digest`)
  ]);
  const [ex,bl,cp,cwv,dig]=await Promise.all([exRes.json(),blRes.json(),cpRes.json(),cwvRes.json(),digRes.json()]);
  assert.ok(ex.domainCards.length>=2);
  assert.equal(bl.hasBacklinks,true);
  assert.equal(bl.report.summary.brokenBacklinkCount,1);
  assert.equal(cp.hasCompetitors,true);
  assert.ok(cp.report.summary.missingCount>=1);
  assert.equal(cwv.hasCwv,true);
  assert.equal(cwv.report.summary.checkedUrls,4);
  assert.equal(dig.summary.monitorCount,1);
  assert.equal(dig.summary.totalChanges,1);
 }finally{
  await srv.close();
  await rm(tmpHttp,{recursive:true,force:true}).catch(()=>{});
 }
});

test('Sprint P17 release metadata, Glama manifest, UI onboarding contract, and API catalog are synchronized',async()=>{
 const glama=JSON.parse(await readFile(path.join(root,'glama.json'),'utf8'));
 assert.equal(glama.$schema,'https://glama.ai/mcp/schemas/server.json');
 assert.deepEqual(glama.maintainers,['vei66rus']);

 const srvJson=JSON.parse(await readFile(path.join(root,'server.json'),'utf8'));
 assert.equal(srvJson.name,'io.github.vei66rus/reproleaf');
 assert.equal(srvJson.version,'3.0.0');
 assert.equal(srvJson.remotes[0].url,'https://evolkov.tech/mcp/reproleaf');

 const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
 assert.ok(pkg.keywords.includes('rank-tracker'));
 assert.ok(pkg.keywords.includes('indexnow'));

 assert.ok(uiClientScript.includes('onboarding-card'));
 assert.ok(uiClientScript.includes('demo-seed-btn'));
 assert.ok(uiClientScript.includes('/api/workspace/demo-seed'));
 assert.doesNotMatch(uiClientScript,/innerHTML|outerHTML|insertAdjacentHTML/);
 assert.doesNotThrow(()=>new Function(uiClientScript));
 assert.ok(renderUiHtml({version:'3.0.0',allowNetwork:false,dbPath:'local.sqlite'}).includes('Reproleaf Workbench'));
 assert.equal(buildStudioApiCatalog('http://127.0.0.1:4179').endpoints.length,35);
});
