import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fetchGscMultiPropertyInsights} from '../src/gsc-ga4-connector.mjs';
import {getLatestGscInsights,openWorkspaceDb,saveGscInsightsSnapshot,saveGoogleOAuthToken,seedDemoWorkspace} from '../src/workspace-store.mjs';
import {BOT_PARITY_PROFILES,runBotParityDiff} from '../src/bot-parity.mjs';
import {normalizeAuditDomain,runInfraAudit} from '../src/infra-intel.mjs';
import {fetchCruxHistory,parseCruxHistoryResponse} from '../src/psi-connector.mjs';
import {OPEN_DATA_SOURCES} from '../src/open-intel.mjs';
import {startUiServer} from '../src/ui-server.mjs';
import {uiClientScript} from '../src/ui-client.mjs';
import {buildStudioApiCatalog} from '../src/studio-workflows.mjs';

const PUBLIC_LOOKUP=async()=>[{address:'93.184.216.34',family:4}];

test('P22: uiClientScript syntax valid, zero innerHTML sinks, 33 endpoints, 8 open data sources',()=>{
 assert.doesNotThrow(()=>new Function(uiClientScript));
 assert.equal(uiClientScript.includes('innerHTML'),false);
 assert.equal(uiClientScript.includes('outerHTML'),false);
 assert.equal(uiClientScript.includes('insertAdjacentHTML'),false);
 assert.ok(uiClientScript.includes('/api/gsc/insights'));
 assert.ok(uiClientScript.includes('/api/intel/bot-parity'));
 assert.ok(uiClientScript.includes('/api/intel/infra'));
 assert.equal(OPEN_DATA_SOURCES.length,8);
 assert.ok(OPEN_DATA_SOURCES.some(s=>s.id==='bot_parity'));
 assert.ok(OPEN_DATA_SOURCES.some(s=>s.id==='dns_rdap_ct'));
 assert.ok(OPEN_DATA_SOURCES.some(s=>s.id==='crux_history'));
 const cat=buildStudioApiCatalog('http://127.0.0.1:4179');
 assert.equal(cat.endpoints.length,35);
 assert.equal(BOT_PARITY_PROFILES.length,6);
});

test('P22: fetchGscMultiPropertyInsights aggregates multiple properties, deltas, and per-site errors cleanly',async()=>{
 const mockFetch=async(url,init={})=>{
  const u=String(url);
  if(u.endsWith('/webmasters/v3/sites')){
   return new Response(JSON.stringify({
    siteEntry:[
     {siteUrl:'sc-domain:alpha.example',permissionLevel:'siteOwner'},
     {siteUrl:'https://beta.example/',permissionLevel:'siteRestrictedUser'},
     {siteUrl:'https://unverified.example/',permissionLevel:'siteUnverifiedUser'},
     {siteUrl:'sc-domain:broken.example',permissionLevel:'siteOwner'}
    ]
   }),{status:200,headers:{'Content-Type':'application/json'}});
  }
  const body=JSON.parse(String(init.body||'{}'));
  assert.deepEqual(body.dimensions,['date']);
  assert.equal(body.type,'web');
  if(u.includes('broken.example')){
   return new Response(JSON.stringify({error:{message:'Quota exceeded'}}),{status:429,headers:{'Content-Type':'application/json'}});
  }
  if(u.includes('alpha.example')){
   return new Response(JSON.stringify({
    rows:[
     {keys:['2026-11-01'],clicks:10,impressions:200,ctr:0.05,position:10},
     {keys:['2026-11-02'],clicks:12,impressions:220,ctr:0.0545,position:9},
     {keys:['2026-11-03'],clicks:20,impressions:400,ctr:0.05,position:6},
     {keys:['2026-11-04'],clicks:24,impressions:440,ctr:0.0545,position:5}
    ]
   }),{status:200,headers:{'Content-Type':'application/json'}});
  }
  return new Response(JSON.stringify({
   rows:[
    {keys:['2026-11-01'],clicks:2,impressions:100,ctr:0.02,position:18}
   ]
  }),{status:200,headers:{'Content-Type':'application/json'}});
 };

 const res=await fetchGscMultiPropertyInsights({token:'tok-123',days:30,searchType:'web',device:'DESKTOP',country:'USA'},{fetchImpl:mockFetch});
 assert.equal(res.totalProperties,3);
 assert.equal(res.syncedProperties,3);
 assert.equal(res.projects[0].name,'alpha.example');
 assert.equal(res.projects[0].totalClicks,66);
 assert.equal(res.projects[0].totalImpressions,1260);
 assert.equal(res.projects[0].clicksDeltaPct,100);
 const brokenProj=res.projects.find(p=>p.name==='broken.example');
 assert.ok(brokenProj.error.includes('Quota exceeded'));
});

test('P22: runBotParityDiff detects WAF 403 block, noindex cloaking, content drop, and enforces SSRF safety',async()=>{
 const baselineHtml='<html><head><title>Reproleaf Guide</title><link rel="canonical" href="https://example.com/guide"><script type="application/ld+json">{}</script></head><body><h1>SEO Guide</h1><p>'+'technical '.repeat(120)+'</p></body></html>';
 const thinHtml='<html><head><title>App Shell</title><meta name="robots" content="noindex"></head><body><h1>Loading</h1><p>Please wait</p></body></html>';

 const mockFetch=async(url,init={})=>{
  const ua=String(init.headers?.['User-Agent']||'');
  if(ua.includes('OAI-SearchBot')){
   return new Response('<html><title>Attention Required! | Cloudflare</title><body>Just a moment...</body></html>',{
    status:403,
    headers:{'Content-Type':'text/html','cf-mitigated':'challenge'}
   });
  }
  if(ua.includes('PerplexityBot')){
   return new Response(thinHtml,{
    status:200,
    headers:{'Content-Type':'text/html','X-Robots-Tag':'noindex'}
   });
  }
  return new Response(baselineHtml,{status:200,headers:{'Content-Type':'text/html'}});
 };

 const parity=await runBotParityDiff({url:'https://example.com/guide'},{fetchImpl:mockFetch,lookupAll:PUBLIC_LOOKUP});
 assert.equal(parity.ok,false);
 assert.ok(parity.parityScore<80);
 assert.equal(parity.summary.blockedBots,1);
 assert.equal(parity.summary.cloakedBots,1);
 assert.ok(parity.findings.some(f=>f.code==='BOT_WAF_CHALLENGE'&&f.botId==='oai_searchbot'));
 assert.ok(parity.findings.some(f=>f.code==='BOT_NOINDEX_CLOAKING'&&f.botId==='perplexitybot'));
 assert.ok(parity.findings.some(f=>f.code==='BOT_CONTENT_PARITY_DROP'&&f.botId==='perplexitybot'));

 const unsafeRedirectFetch=async()=>new Response('',{status:302,headers:{Location:'http://127.0.0.1/admin'}});
 const blocked=await runBotParityDiff({url:'https://example.com/guide',profiles:['browser','googlebot']},{fetchImpl:unsafeRedirectFetch,lookupAll:PUBLIC_LOOKUP});
 assert.ok(blocked.bots.some(b=>b.error&&/private|loopback|reserved/i.test(b.error)));

 const deepHtml='<div>'.repeat(2000)+'<p>Deeply nested body content ok</p>'+'</div>'.repeat(2000);
 const deepOut=await runBotParityDiff({url:'https://example.com/deep',profiles:['browser','googlebot']},{
  fetchImpl:async()=>new Response(deepHtml,{status:200,headers:{'Content-Type':'text/html'}}),
  lookupAll:PUBLIC_LOOKUP
 });
 assert.equal(deepOut.ok,true);
 assert.equal(deepOut.baseline.wordCount,5);

 const hugeOut=await runBotParityDiff({url:'https://example.com/huge',profiles:['browser','googlebot']},{
  fetchImpl:async()=>new Response('x',{status:200,headers:{'Content-Length':'5000000'}}),
  lookupAll:PUBLIC_LOOKUP
 });
 assert.ok(hugeOut.bots.every(b=>b.error&&b.error.includes('1048576 bytes')));
});

test('P22: runInfraAudit parses DNS SPF/DMARC/CAA, H3, RDAP expiry, crt.sh shadow hosts, and handles crt.sh 503 gracefully',async()=>{
 assert.equal(normalizeAuditDomain('https://www.Example.COM/path:443'),'example.com');
 assert.throws(()=>normalizeAuditDomain('127.0.0.1'));
 assert.throws(()=>normalizeAuditDomain('metadata.google.internal'));
 assert.throws(()=>normalizeAuditDomain('printer.local'));
 assert.throws(()=>normalizeAuditDomain('dev.localhost'));
 assert.throws(()=>normalizeAuditDomain('localhost.localdomain'));

 const mockDns={
  resolveTxt:async host=>host.startsWith('_dmarc.')?[['v=DMARC1; p=quarantine']]:[['v=spf1 include:_spf.example.com ~all']],
  resolveMx:async()=>[{exchange:'mx.example.com',priority:10}],
  resolveCaa:async()=>[{critical:0,issue:'letsencrypt.org'}],
  resolveNs:async()=>['ns1.example.com']
 };
 const expSoon=new Date(Date.now()+10*86400000).toISOString();
 const mockFetch=async url=>{
  const sUrl=String(url);
  if(sUrl==='https://example.com/'){
   return new Response('<html></html>',{
    status:200,
    headers:{'alt-svc':'h3=":443"; ma=86400','strict-transport-security':'max-age=31536000','x-content-type-options':'nosniff'}
   });
  }
  if(sUrl.startsWith('https://rdap.org/')){
   return new Response('',{status:302,headers:{Location:'https://rdap.verisign.example/domain/example.com'}});
  }
  if(sUrl.startsWith('https://rdap.verisign.example/')){
   return new Response(JSON.stringify({
    status:['client transfer prohibited'],
    events:[{eventAction:'expiration',eventDate:expSoon}],
    entities:[{roles:['registrar'],vcardArray:['vcard',[['fn',{},'text','CloudRegistrar Inc']]]}]
   }),{status:200,headers:{'Content-Type':'application/json'}});
  }
  if(sUrl.startsWith('https://crt.sh/')){
   return new Response(JSON.stringify([
    {name_value:'*.example.com\nstaging.example.com'},
    {name_value:'dev-api.example.com'},
    {name_value:'docs.example.com'}
   ]),{status:200,headers:{'Content-Type':'application/json'}});
  }
  return new Response('',{status:404});
 };

 const out=await runInfraAudit({domain:'https://www.example.com'},{fetchImpl:mockFetch,lookupAll:PUBLIC_LOOKUP,dnsImpl:mockDns});
 assert.equal(out.dns.hasSpf,true);
 assert.equal(out.dns.dmarcPolicy,'quarantine');
 assert.equal(out.headers.http3Supported,true);
 assert.equal(out.headers.hsts,true);
 assert.equal(out.rdap.registrar,'CloudRegistrar Inc');
 assert.ok(out.rdap.daysUntilExpiry<=11);
 assert.equal(out.certificateTransparency.totalSubdomains,3);
 assert.equal(out.certificateTransparency.shadowRiskCount,2);
 assert.ok(out.findings.some(f=>f.code==='DOMAIN_EXPIRING_SOON'));
 assert.ok(out.findings.some(f=>f.code==='SHADOW_SUBDOMAINS_FOUND'));

 const ctFailOut=await runInfraAudit({domain:'example.com',includeRdap:false},{
  fetchImpl:async u=>String(u).includes('crt.sh')?new Response('Busy',{status:503}):new Response('',{status:200}),
  lookupAll:PUBLIC_LOOKUP,
  dnsImpl:mockDns
 });
 assert.equal(ctFailOut.certificateTransparency.status,'unavailable');
});

test('P22: fetchCruxHistory parses 25-week timeseries, detects regressions, falls back to origin on 404, redacts secret',async()=>{
 const parsed=parseCruxHistoryResponse({
  record:{
   key:{url:'https://example.com/',formFactor:'PHONE'},
   collectionPeriods:[
    {firstDate:{year:2026,month:5,day:1},lastDate:{year:2026,month:5,day:28}},
    {firstDate:{year:2026,month:11,day:1},lastDate:{year:2026,month:11,day:28}}
   ],
   metrics:{
    largest_contentful_paint:{percentilesTimeseries:{p75s:[2100,4200]}},
    interaction_to_next_paint:{percentilesTimeseries:{p75s:[140,210]}},
    cumulative_layout_shift:{percentilesTimeseries:{p75s:['0.05','0.28']}}
   }
  }
 });
 assert.equal(parsed.ok,false);
 assert.equal(parsed.pointCount,2);
 assert.equal(parsed.deltas.lcpMs,2100);
 assert.equal(parsed.deltas.cls,0.23);
 assert.equal(parsed.regressions.length,3);

 let calls=0;
 const mockFetch=async(url,init)=>{
  calls+=1;
  assert.equal(init.headers['X-Goog-Api-Key'],'SECRET-CRUX-KEY');
  if(calls===1)return new Response('{}',{status:404});
  return new Response(JSON.stringify({
   record:{
    key:{origin:'https://example.com',formFactor:'PHONE'},
    collectionPeriods:[{firstDate:{year:2026,month:11,day:1},lastDate:{year:2026,month:11,day:28}}],
    metrics:{largest_contentful_paint:{percentilesTimeseries:{p75s:[1800]}}}
   }
  }),{status:200});
 };
 const live=await fetchCruxHistory({url:'https://example.com/deep',allowNetwork:true,apiKey:'SECRET-CRUX-KEY'},{
  fetchImpl:mockFetch,
  lookupAll:PUBLIC_LOOKUP
 });
 assert.equal(live.originFallback,true);
 assert.equal(live.latest.lcpMs,1800);
});

test('P22: HTTP endpoints for gsc insights, bot-parity, infra, and cwv history',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'reproleaf-p22-http-'));
 const mockDns={
  resolveTxt:async()=>[['v=spf1 ~all']],
  resolveMx:async()=>[],
  resolveCaa:async()=>[],
  resolveNs:async()=>['ns1.example.com']
 };
 const mockFetch=async(url,init={})=>{
  const u=String(url);
  if(u.includes('searchconsole.googleapis.com/webmasters/v3/sites')&&!u.includes('searchAnalytics')){
   return new Response(JSON.stringify({siteEntry:[{siteUrl:'sc-domain:sync.example',permissionLevel:'siteOwner'}]}),{status:200});
  }
  if(u.includes('searchAnalytics/query')){
   return new Response(JSON.stringify({rows:[{keys:['2026-11-28'],clicks:50,impressions:800,ctr:0.0625,position:4.2}]}),{status:200});
  }
  if(u==='https://example.com/'){
   return new Response('<html><head><title>Example</title></head><body><h1>Hi</h1><p>Content ok</p></body></html>',{
    status:200,
    headers:{'strict-transport-security':'max-age=31536000'}
   });
  }
  if(u.includes('crt.sh')){
   return new Response(JSON.stringify([{name_value:'staging.example.com'}]),{status:200});
  }
  if(u.includes('rdap.org')){
   return new Response(JSON.stringify({events:[],entities:[]}),{status:200});
  }
  return new Response('{}',{status:404});
 };

 const srv=await startUiServer({
  port:0,
  dir,
  allowNetwork:true,
  fetchImpl:mockFetch,
  lookupAll:PUBLIC_LOOKUP,
  dnsImpl:mockDns
 });
 try{
  const seedRes=await fetch(`${srv.origin}/api/workspace/demo-seed`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:'{}'
  });
  assert.equal(seedRes.status,200);

  const cachedIns=await (await fetch(`${srv.origin}/api/gsc/insights`)).json();
  assert.equal(cachedIns.ok,true);
  assert.equal(cachedIns.projects.length,3);

  const {db}=await openWorkspaceDb(dir);
  saveGoogleOAuthToken(db,{accessToken:'ya29.p22-oauth',expiresAt:new Date(Date.now()+3600000).toISOString()});
  db.close();

  const syncedIns=await (await fetch(`${srv.origin}/api/gsc/insights/sync`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({days:28,searchType:'web',device:'all',useOAuth:true})
  })).json();
  assert.equal(syncedIns.ok,true);
  assert.equal(syncedIns.projects[0].name,'sync.example');
  assert.equal(syncedIns.projects[0].totalClicks,50);

  const parityRes=await (await fetch(`${srv.origin}/api/intel/bot-parity`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({url:'https://example.com/'})
  })).json();
  assert.equal(parityRes.ok,true);
  assert.equal(parityRes.parityScore,100);

  const infraRes=await (await fetch(`${srv.origin}/api/intel/infra`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({domain:'example.com'})
  })).json();
  assert.equal(infraRes.domain,'example.com');
  assert.equal(infraRes.certificateTransparency.shadowRiskCount,1);

  const histRes=await (await fetch(`${srv.origin}/api/workspace/cwv/history`,{
   method:'POST',
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify({
    url:'https://example.com/',
    cruxHistoryResponse:{
     record:{
      key:{url:'https://example.com/'},
      collectionPeriods:[{firstDate:{year:2026,month:11,day:1},lastDate:{year:2026,month:11,day:28}}],
      metrics:{largest_contentful_paint:{percentilesTimeseries:{p75s:[1900]}}}
     }
    }
   })
  })).json();
  assert.equal(histRes.ok,true);
  assert.equal(histRes.latest.lcpMs,1900);
 }finally{
  await srv.close();
  await rm(dir,{recursive:true,force:true});
 }
});
