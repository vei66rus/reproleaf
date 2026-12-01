import test from 'node:test';
import assert from 'node:assert/strict';
import {createVerify,generateKeyPairSync} from 'node:crypto';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {
 aggregateGscRowsToTraffic,
 exchangeGoogleAccessToken,
 fetchGa4PageReport,
 fetchGscSearchAnalytics,
 normalizeTrafficJoinKey,
 parseGa4PagesCsv,
 signGoogleServiceAccountJwt
} from '../src/gsc-ga4-connector.mjs';
import {uiClientScript} from '../src/ui-client.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {
 getSnapshotTrafficOverlay,
 openWorkspaceDb,
 saveCrawlSnapshot,
 saveSnapshotTraffic
} from '../src/workspace-store.mjs';

test('signGoogleServiceAccountJwt and exchangeGoogleAccessToken produce verifiable RS256 assertions and sanitize errors',async()=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const pemPrivate=privateKey.export({type:'pkcs8',format:'pem'});
 const jwt=signGoogleServiceAccountJwt({
  clientEmail:'seo-reader@project.iam.gserviceaccount.com',
  privateKey:pemPrivate,
  scope:'https://www.googleapis.com/auth/webmasters.readonly',
  nowSec:1796100000
 });
 const parts=jwt.split('.');
 assert.equal(parts.length,3);

 const verifier=createVerify('RSA-SHA256');
 verifier.update(`${parts[0]}.${parts[1]}`);
 const sigB64=parts[2].replace(/-/g,'+').replace(/_/g,'/');
 assert.equal(verifier.verify(publicKey,Buffer.from(sigB64,'base64')),true);

 const headerObj=JSON.parse(Buffer.from(parts[0].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString('utf8'));
 const claimObj=JSON.parse(Buffer.from(parts[1].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString('utf8'));
 assert.equal(headerObj.alg,'RS256');
 assert.equal(claimObj.iss,'seo-reader@project.iam.gserviceaccount.com');
 assert.equal(claimObj.exp-claimObj.iat,3600);

 const token=await exchangeGoogleAccessToken({
  serviceAccount:{clientEmail:'seo-reader@project.iam.gserviceaccount.com',privateKey:pemPrivate},
  scopes:'https://www.googleapis.com/auth/webmasters.readonly'
 },{
  fetchImpl:async(url,opts)=>{
   assert.equal(url,'https://oauth2.googleapis.com/token');
   assert.equal(opts.method,'POST');
   assert.equal(new URLSearchParams(opts.body).get('grant_type'),'urn:ietf:params:oauth:grant-type:jwt-bearer');
   return {ok:true,status:200,json:async()=>({access_token:'ya29.mock-token'})};
  }
 });
 assert.equal(token,'ya29.mock-token');

 await assert.rejects(
  ()=>exchangeGoogleAccessToken({
   serviceAccount:{clientEmail:'seo-reader@project.iam.gserviceaccount.com',privateKey:pemPrivate}
  },{
   fetchImpl:async()=>({ok:false,status:403,json:async()=>({error:'access_denied',error_description:'Bad grant'})})
  }),
  err=>{
   assert.ok(err.message.includes('HTTP 403'));
   assert.equal(err.message.includes('PRIVATE KEY'),false);
   return true;
  }
 );
});

test('fetchGscSearchAnalytics prefers sc-domain property and fetchGa4PageReport validates propertyId',async()=>{
 const calls=[];
 const mockFetch=async(url,opts)=>{
  calls.push({url,method:opts.method,body:opts.body?JSON.parse(opts.body):null});
  if(url.endsWith('/webmasters/v3/sites')){
   return {
    ok:true,
    status:200,
    json:async()=>({
     siteEntry:[
      {siteUrl:'https://evolkov.tech/',permissionLevel:'siteOwner'},
      {siteUrl:'sc-domain:evolkov.tech',permissionLevel:'siteFullUser'}
     ]
    })
   };
  }
  if(url.includes('searchAnalytics/query')){
   const dims=JSON.parse(opts.body).dimensions;
   if(dims.length===1){
    return {
     ok:true,
     status:200,
     json:async()=>({rows:[{keys:['https://evolkov.tech/en/'],clicks:45,impressions:900,ctr:0.05,position:6.4}]})
    };
   }
   return {
    ok:true,
    status:200,
    json:async()=>({rows:[{keys:['technical seo','https://evolkov.tech/en/'],clicks:18,impressions:420,ctr:0.0428,position:7.2}]})
   };
  }
  if(url.includes('properties/123456789:runReport')){
   return {
    ok:true,
    status:200,
    json:async()=>({
     rows:[{
      dimensionValues:[{value:'/en/'}],
      metricValues:[{value:'120'},{value:'88'},{value:'4'},{value:'0.31'},{value:'240'}]
     }]
    })
   };
  }
  throw Error(`Unexpected URL ${url}`);
 };

 const gsc=await fetchGscSearchAnalytics({
  token:'tok-1',
  property:'auto',
  origin:'https://evolkov.tech',
  days:28
 },{fetchImpl:mockFetch});
 assert.equal(gsc.property,'sc-domain:evolkov.tech');
 assert.equal(gsc.pages.length,1);
 assert.equal(gsc.queries.length,1);
 assert.equal(gsc.pages[0].clicks,45);

 const ga4=await fetchGa4PageReport({token:'tok-1',propertyId:'123456789',days:28},{fetchImpl:mockFetch});
 assert.equal(ga4.pages.length,1);
 assert.equal(ga4.pages[0].sessions,120);
 assert.equal(ga4.pages[0].conversions,4);
 assert.equal(ga4.pages[0].bounceRate,0.31);

 await assert.rejects(()=>fetchGa4PageReport({token:'tok-1',propertyId:'abc'},{fetchImpl:mockFetch}),/4-20 digits/);
});

test('parseGa4PagesCsv handles comment preambles and normalizeTrafficJoinKey unifies variants',()=>{
 const csv=[
  '# ----------------------------------------',
  '# Pages and screens: Page path and screen class',
  'Page path and screen class,Views,Sessions,Engaged sessions,Bounce rate,Key events',
  '"/en/",500,310,240,28.5%,7',
  '"/tools/reproleaf",220,140,105,34.0%,3',
  'Totals,720,450,345,30.0%,10'
 ].join('\n');

 const parsed=parseGa4PagesCsv(csv);
 assert.equal(parsed.rows.length,2);
 assert.equal(parsed.rows[0].url,'/en/');
 assert.equal(parsed.rows[0].sessions,310);
 assert.equal(parsed.rows[0].conversions,7);
 assert.equal(parsed.rows[0].bounceRate,0.285);

 assert.equal(normalizeTrafficJoinKey('https://www.Evolkov.Tech/en/?utm_source=x','https://evolkov.tech'),'evolkov.tech/en');
 assert.equal(normalizeTrafficJoinKey('/en/','https://evolkov.tech'),'evolkov.tech/en');
 assert.equal(normalizeTrafficJoinKey('https://evolkov.tech/','https://evolkov.tech'),'evolkov.tech/');

 const agg=aggregateGscRowsToTraffic([
  {query:'q0',page:'https://evolkov.tech/en/',clicks:0,impressions:0,position:42},
  {query:'q1',page:'https://evolkov.tech/en/',clicks:10,impressions:100,position:5},
  {query:'q2',page:'https://www.evolkov.tech/en',clicks:5,impressions:300,position:9}
 ],'https://evolkov.tech');
 assert.equal(agg.pages.length,1);
 assert.equal(agg.pages[0].clicks,15);
 assert.equal(agg.pages[0].impressions,400);
 assert.equal(agg.pages[0].position,8);
});

test('SQLite saveSnapshotTraffic merges GSC+GA4 cleanly and builds weighted overlay',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'reproleaf-p10-db-'));
 try{
  const {db}=await openWorkspaceDb(dir);
  const {snapshotId}=saveCrawlSnapshot(db,{
   summary:{origin:'https://evolkov.tech',startUrl:'https://evolkov.tech/en/',crawledPages:2,errors:1,warnings:1},
   pages:[
    {url:'https://evolkov.tech/en/',finalUrl:'https://evolkov.tech/en/',depth:0,status:200,ttfbMs:150,wordCount:600,title:'Home',h1:['Home'],canonical:'https://evolkov.tech/en/'},
    {url:'https://evolkov.tech/en/orphan',finalUrl:'https://evolkov.tech/en/orphan',depth:2,status:200,ttfbMs:900,wordCount:450,title:'Orphan Page',h1:['Orphan'],canonical:'https://evolkov.tech/en/orphan'}
   ],
   profile:{
    findings:[
     {code:'missing-description',severity:'warning',url:'https://evolkov.tech/en/',message:'Missing meta description'}
    ]
   }
  });

  saveSnapshotTraffic(db,snapshotId,{
   gscPages:[{url:'https://www.evolkov.tech/en',clicks:50,impressions:1200,ctr:0.0417,position:6.2}],
   gscQueries:[{query:'reproleaf seo',url:'https://evolkov.tech/en/',clicks:12,impressions:400,ctr:0.03,position:7.1}],
   source:'gsc-csv'
  });
  saveSnapshotTraffic(db,snapshotId,{
   ga4Pages:[{url:'/en/',sessions:210,engagedSessions:170,conversions:6,bounceRate:0.25,views:390}],
   source:'ga4-csv'
  });

  const out=getSnapshotTrafficOverlay(db,snapshotId);
  assert.equal(out.hasTraffic,true);
  assert.deepEqual(out.sources.sort(),['ga4-csv','gsc-csv']);
  assert.equal(out.overlay.summary.matchedUrls,1);
  assert.equal(out.overlay.summary.totalClicks,50);
  assert.equal(out.overlay.summary.totalSessions,210);
  assert.equal(out.overlay.summary.crawlWasteUrls,1);
  assert.equal(out.overlay.impactedIssues.length,1);
  assert.equal(out.overlay.impactedIssues[0].impressions,1200);
  assert.equal(out.overlay.quickWins.length,1);
  assert.equal(out.overlay.byDepth[0].clicks,50);
  assert.equal(out.overlay.byTtfb[0].sessions,210);

  saveSnapshotTraffic(db,snapshotId,{
   gscPages:[{url:'https://evolkov.tech/en/new',clicks:4,impressions:80,ctr:0.05,position:9.0}],
   gscQueries:[],
   source:'gsc-csv',
   replaceGsc:true
  });
  const pruned=getSnapshotTrafficOverlay(db,snapshotId);
  assert.equal(pruned.overlay.summary.matchedUrls,1);
  assert.equal(pruned.overlay.summary.unmatchedTrafficUrls,1);
  assert.equal(pruned.overlay.summary.totalClicks,4);
  try{db.exec('PRAGMA wal_checkpoint(TRUNCATE);');}catch{}
  db.close();
 }finally{
  await rm(dir,{recursive:true,force:true}).catch(()=>{});
 }
});

test('ui-server /api/workspace/traffic endpoints enforce CSRF, network guard and never leak secrets',async()=>{
 new Function(uiClientScript);
 assert.ok(uiClientScript.includes('/api/workspace/traffic/import'));
 assert.ok(uiClientScript.includes('/api/workspace/traffic/sync'));

 const dir=await mkdtemp(path.join(tmpdir(),'reproleaf-p10-ui-'));
 const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 const saPath=path.join(dir,'sa.json');
 await writeFile(saPath,JSON.stringify({
  client_email:'test-sa@proj.iam.gserviceaccount.com',
  private_key:privateKey.export({type:'pkcs8',format:'pem'})
 }));

 const {db}=await openWorkspaceDb(dir);
 saveCrawlSnapshot(db,{
  summary:{origin:'https://evolkov.tech',startUrl:'https://evolkov.tech/en/',crawledPages:1,errors:0,warnings:0},
  pages:[{url:'https://evolkov.tech/en/',finalUrl:'https://evolkov.tech/en/',depth:0,status:200,ttfbMs:180,wordCount:500,title:'Home',h1:['Home'],canonical:'https://evolkov.tech/en/'}],
  findings:[]
 });
 db.close();

 const offlineSrv=await startUiServer({dir,port:0,allowNetwork:false});
 try{
  const forbidden=await fetch(`${offlineSrv.origin}/api/workspace/traffic/import`,{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({gscCsv:'Query,Page,Clicks,Impressions,Position\nq,https://evolkov.tech/en/,5,100,6'})
  });
  assert.equal(forbidden.status,403);

  const imported=await fetch(`${offlineSrv.origin}/api/workspace/traffic/import`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({
    gscCsv:'Query,Page,Clicks,Impressions,Position\nweb dev,https://evolkov.tech/en/,12,300,7.5',
    ga4Csv:'Page path,Sessions,Conversions\n/en/,95,3'
   })
  });
  const impJson=await imported.json();
  assert.equal(imported.status,200,JSON.stringify(impJson));
  assert.equal(impJson.ok,true);
  assert.equal(impJson.overlay.summary.matchedUrls,1);
  assert.equal(impJson.overlay.summary.totalSessions,95);

  const blockedSync=await fetch(`${offlineSrv.origin}/api/workspace/traffic/sync`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({serviceAccountPath:saPath})
  });
  assert.equal(blockedSync.status,403);
 }finally{
  await offlineSrv.close();
 }

 const onlineSrv=await startUiServer({
  dir,
  port:0,
  allowNetwork:true,
  fetchImpl:async(url,opts)=>{
   if(url==='https://oauth2.googleapis.com/token'){
    return {ok:true,status:200,json:async()=>({access_token:'secret-token-value'})};
   }
   if(url.endsWith('/webmasters/v3/sites')){
    return {ok:true,status:200,json:async()=>({siteEntry:[{siteUrl:'sc-domain:evolkov.tech',permissionLevel:'siteFullUser'}]})};
   }
   if(url.includes('searchAnalytics/query')){
    const dims=JSON.parse(opts.body).dimensions;
    return {
     ok:true,
     status:200,
     json:async()=>({
      rows:dims.length===1
       ?[{keys:['https://evolkov.tech/en/'],clicks:30,impressions:700,ctr:0.042,position:5.5}]
       :[{keys:['seo crawler','https://evolkov.tech/en/'],clicks:15,impressions:250,ctr:0.06,position:6.0}]
     })
    };
   }
   if(url.includes('properties/99887766:runReport')){
    return {
     ok:true,
     status:200,
     json:async()=>({
      rows:[{dimensionValues:[{value:'/en/'}],metricValues:[{value:'140'},{value:'110'},{value:'5'},{value:'0.22'},{value:'280'}]}]
     })
    };
   }
   throw Error(`Unexpected URL ${url}`);
  }
 });

 try{
  const badPropRes=await fetch(`${onlineSrv.origin}/api/workspace/traffic/sync`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({serviceAccountPath:saPath,gscProperty:'auto',ga4PropertyId:'bad-id',days:28})
  });
  assert.equal(badPropRes.status,400);

  const syncRes=await fetch(`${onlineSrv.origin}/api/workspace/traffic/sync`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({serviceAccountPath:saPath,gscProperty:'auto',ga4PropertyId:'99887766',days:28})
  });
  assert.equal(syncRes.status,200);
  const rawText=await syncRes.text();
  assert.equal(rawText.includes('secret-token-value'),false);
  assert.equal(rawText.includes('PRIVATE KEY'),false);
  const syncJson=JSON.parse(rawText);
  assert.equal(syncJson.ok,true);
  assert.equal(syncJson.synced.gscProperty,'sc-domain:evolkov.tech');
  assert.equal(syncJson.overlay.summary.totalClicks,30);
  assert.equal(syncJson.overlay.summary.totalSessions,140);
 }finally{
  await onlineSrv.close();
  await rm(dir,{recursive:true,force:true}).catch(()=>{});
 }
});
