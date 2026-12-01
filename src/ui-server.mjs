import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {z} from 'zod';
import {
 createRankProject,
 createWatchMonitor,
 deleteCompetitorProfile,
 deleteRankKeyword,
 deleteRankProject,
 deleteWatchMonitor,
 deleteWorkspaceIntegration,
 deleteGoogleOAuthData,
 finalizeCrawlSnapshot,
 getBudgetSettings,
 getGoogleOAuthConfigRaw,
 getGoogleOAuthStatusMasked,
 getGoogleOAuthTokenRaw,
 getLatestGscInsights,
 getLatestWatchRun,
 getMonthlyApiSpend,
 getRankProject,
 getRankProjectReport,
 getSnapshot,
 getSnapshotArchitecture,
 getSnapshotBacklinksReport,
 getSnapshotCompetitorGapReport,
 getSnapshotCwvDashboard,
 getSnapshotGraphData,
 getSnapshotOverview,
 getSnapshotPageDetail,
 getSnapshotTrafficOverlay,
 getWatchDigestSummary,
 getWatchMonitor,
 getWorkspaceExecutiveOverview,
 getWorkspaceIntegrationRaw,
 listCachedSiteExplorerDomains,
 listProjects,
 listRankProjects,
 listSnapshots,
 listDonorVetHistory,
 listWatchMonitors,
 listWatchRuns,
 listWorkspaceIntegrationsMasked,
 openWorkspaceDb,
 querySnapshotFindings,
 querySnapshotPages,
 recordWatchRun,
 resolveManagedCredentials,
 saveBudgetSettings,
 saveCompetitorKeywords,
 saveCrawlSnapshot,
 saveDonorVetResult,
 saveRankSnapshots,
 saveSnapshotBacklinks,
 saveSnapshotCwvMetrics,
 saveSnapshotTraffic,
 saveWorkspaceIntegration,
 saveGoogleOAuthConfig,
 saveGoogleOAuthToken,
 saveGscInsightsSnapshot,
 seedDemoWorkspace,
 updateFindingStatus,
 updateWatchMonitor,
 upsertRankKeywords
} from './workspace-store.mjs';
import {
 buildGoogleAuthUrl,
 createOAuthState,
 createPkcePair,
 exchangeGoogleAuthCode,
 GOOGLE_SEO_SCOPES,
 googleOAuthConfigSchema,
 refreshGoogleOAuthToken
} from './google-oauth.mjs';
import {analyzeAccessLogs} from './access-log-analyzer.mjs';
import {backlinkImportSchema,parseBacklinksCsv} from './backlink-analyzer.mjs';
import {competitorImportSchema,parseCompetitorKeywordsCsv} from './competitor-gap.mjs';
import {
 classifyCwvStatus,
 cwvBatchAuditSchema,
 cwvImportSchema,
 diffSitemapAgainstCrawl,
 indexNowPushUiSchema,
 parseCwvCsv,
 parseSitemapXmlUrls,
 sitemapDiffSchema
} from './cwv-indexation.mjs';
import {diffCrawlSnapshots,watchSiteTemplates} from './crawl-diff.mjs';
import {exportCrawlReport} from './crawl-report.mjs';
import {renderExecutiveClientReport} from './executive-report.mjs';
import {
 aggregateGscRowsToTraffic,
 exchangeGoogleAccessToken,
 fetchGa4PageReport,
 fetchGscMultiPropertyInsights,
 fetchGscSearchAnalytics,
 gscInsightsRequestSchema,
 loadServiceAccountFromFile,
 parseGa4PagesCsv,
 parseServiceAccountInput,
 trafficImportSchema,
 trafficSyncSchema
} from './gsc-ga4-connector.mjs';
import {runBotParityDiff} from './bot-parity.mjs';
import {vetLinkDonor,vetLinkDonorBatch} from './donor-vetter.mjs';
import {runInfraAudit} from './infra-intel.mjs';
import {assertSafePublicUrl,safeFetchPage} from './network-guard.mjs';
import {
 INTEL_PROVIDER_IDS,
 providerSaveSchema,
 runDomainOpenIntel,
 runKeywordVolumesByok,
 runLiveSearch
} from './open-intel.mjs';
import {buildAllPatchesFromCrawl} from './patch-generators.mjs';
import {auditFieldCwv,cruxHistorySchema,fetchCruxHistory} from './psi-connector.mjs';
import {pushIndexNow} from './sitemap-indexnow.mjs';
import {
 fetchGscDailyRanks,
 parseRankImportPayload,
 rankImportSchema,
 rankKeywordsUpsertSchema,
 rankProjectCreateSchema,
 rankSyncGscSchema
} from './rank-tracker.mjs';
import {runSiteAudit} from './site-audit.mjs';
import {budgetUpdateSchema,runSiteExplorer} from './site-explorer.mjs';
import {
 buildStudioApiCatalog,
 runBulkRedirectAuditStudio,
 runKeywordResearchStudio,
 runLiveCompetitorGapStudio
} from './studio-workflows.mjs';
import {renderUiHtml,uiClientScript} from './ui-client.mjs';
import {version} from './version.mjs';
import {diffWatchRuns,formatWatchAlertText,sendWatchAlert,validateAlertDestination,buildGitHubActionsWatchWorkflow} from './watch-monitor.mjs';
import {auditWebmasterCsv,parseStrictGscCsv} from './webmaster-csv-audit.mjs';

const startAuditBodySchema=z.object({
 startUrl:z.string().url().max(2048),
 maxPages:z.number().int().min(1).max(25000).default(100),
 maxDepth:z.number().int().min(0).max(10).default(3),
 concurrency:z.number().int().min(1).max(12).default(4),
 checkOutlinks:z.boolean().default(false),
 renderJs:z.boolean().default(false),
 maxRenderPages:z.number().int().min(1).max(30).default(10)
}).strict();

const accessLogToolSchema=z.object({
 rawLog:z.string().min(1).max(4194304),
 format:z.enum(['auto','combined','cloudflare-jsonl']).default('auto'),
 snapshotId:z.number().int().positive().optional()
}).strict();

const webmasterCsvToolSchema=z.object({
 csvText:z.string().min(1).max(4194304),
 source:z.enum(['auto','gsc','yandex']).default('auto'),
 minImpressions:z.number().int().min(1).max(1000000).default(50)
}).strict();

const updateFindingBodySchema=z.object({
 status:z.enum(['open','in_progress','fixed','ignored'])
}).strict();

const psiCheckBodySchema=z.object({
 url:z.string().url().max(2048),
 strategy:z.enum(['mobile','desktop']).default('mobile')
}).strict();

const createWatchMonitorSchema=z.object({
 name:z.string().min(1).max(120).optional(),
 origin:z.string().url().max(2048),
 routes:z.array(z.string().min(1).max(2048)).min(1).max(30).default(['/']),
 intervalMinutes:z.number().int().min(1).max(10080).default(60),
 checkRobots:z.boolean().default(true),
 checkLlmsTxt:z.boolean().default(true),
 expectIndexable:z.boolean().default(true),
 maxTtfbMs:z.number().int().min(100).max(30000).default(2000),
 alertChannel:z.enum(['none','webhook','slack','discord','telegram']).default('none'),
 alertTarget:z.string().max(2048).default(''),
 enabled:z.boolean().default(true)
}).strict();

const updateWatchMonitorSchema=z.object({
 name:z.string().min(1).max(120).optional(),
 routes:z.array(z.string().min(1).max(2048)).min(1).max(30).optional(),
 intervalMinutes:z.number().int().min(1).max(10080).optional(),
 checkRobots:z.boolean().optional(),
 checkLlmsTxt:z.boolean().optional(),
 expectIndexable:z.boolean().optional(),
 maxTtfbMs:z.number().int().min(100).max(30000).optional(),
 alertChannel:z.enum(['none','webhook','slack','discord','telegram']).optional(),
 alertTarget:z.string().max(2048).optional(),
 enabled:z.boolean().optional()
}).strict();

const EXT_ORIGIN_RE=/^chrome-extension:\/\/[a-p]{32}$/;

function isAllowedExtOrigin(origin){
 return typeof origin==='string'&&EXT_ORIGIN_RE.test(origin);
}

function isValidHttpUrl(raw){
 try{
  const u=new URL(String(raw||'').trim());
  return (u.protocol==='http:'||u.protocol==='https:')&&!u.username&&!u.password;
 }catch{
  return false;
 }
}

const httpUrlField=z.string().min(1).max(2048).refine(isValidHttpUrl,{message:'Valid HTTP(S) URL required.'});

const extensionHandoffSchema=z.object({
 mode:z.enum(['page','serp']),
 url:httpUrlField,
 title:z.string().max(500).default(''),
 query:z.string().max(200).default(''),
 urls:z.array(httpUrlField).max(20).default([]),
 results:z.array(z.object({
  position:z.number().int().min(1).max(100),
  url:httpUrlField,
  title:z.string().max(300).default(''),
  domain:z.string().max(255).default('')
 }).strict()).max(10).default([]),
 overallScore:z.number().min(0).max(100).optional(),
 geoScore:z.number().min(0).max(100).optional(),
 donorVerdict:z.enum(['BUY','CAUTION','AVOID']).optional(),
 donorScore:z.number().min(0).max(100).optional(),
 findingsCount:z.number().int().min(0).max(10000).optional()
}).strict();

function sanitizeWatchMonitor(m){
 if(!m)return null;
 const {alertTarget,...safe}=m;
 return safe;
}

const htmlCsp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'";

function applySecurityHeaders(res){
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Frame-Options','DENY');
}

function sendJson(res,statusCode,payload){
 res.writeHead(statusCode,{'Content-Type':'application/json; charset=utf-8'});
 res.end(JSON.stringify(payload));
}

function parsePositiveId(raw){
 if(!/^\d+$/.test(String(raw||'')))return null;
 const id=Number(raw);
 return Number.isSafeInteger(id)&&id>0?id:null;
}

async function readJsonBody(req,maxBytes=65536){
 const chunks=[];
 let size=0;
 for await (const chunk of req){
  const buf=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);
  size+=buf.length;
  if(size>maxBytes){
   const err=Error(`Request payload exceeds ${Math.round(maxBytes/1024)} KiB limit.`);
   err.statusCode=413;
   throw err;
  }
  chunks.push(buf);
 }
 const raw=Buffer.concat(chunks,size).toString('utf8').trim();
 if(!raw)return {};
 try{
  return JSON.parse(raw);
 }catch{
  const err=Error('Invalid JSON request body.');
  err.statusCode=400;
  throw err;
 }
}

function snapshotToExportReport(snap){
 const summaryObj=snap.summary&&typeof snap.summary==='object'?snap.summary:{};
 const intMap=new Map();
 const extMap=new Map();
 for(const edge of snap.edges||[]){
  const item={url:edge.target_url,anchor:edge.anchor||'',rel:edge.rel||''};
  if(edge.is_internal){
   if(!intMap.has(edge.source_url))intMap.set(edge.source_url,[]);
   intMap.get(edge.source_url).push(item);
  }else{
   if(!extMap.has(edge.source_url))extMap.set(edge.source_url,[]);
   extMap.get(edge.source_url).push(item);
  }
 }
 const pages=(snap.pages||[]).map(p=>({
  ...p,
  internalLinks:intMap.get(p.url)||[],
  externalLinks:extMap.get(p.url)||[]
 }));
 return {
  summary:{
   ...(summaryObj.summary||{}),
   origin:snap.origin,
   startUrl:snap.start_url,
   crawledPages:snap.crawled_pages
  },
  profile:{
   summary:summaryObj.profile||{},
   findings:snap.findings||[]
  },
  anomalies:{
   summary:summaryObj.anomalies||{},
   findings:[]
  },
  linkEquity:{
   summary:summaryObj.linkEquity||{}
  },
  ...(summaryObj.audit?{audit:summaryObj.audit}:{}),
  pages
 };
}

export async function startUiServer({port=4179,dir=process.cwd(),allowNetwork=false,fetchImpl,lookupAll,waitImpl,dnsImpl}={}){
 const {db,dbPath}=await openWorkspaceDb(dir);
 const sseClients=new Set();
 const runningMonitors=new Set();
 const activeWatchPromises=new Set();
 let watchTicker=null;
 let boundPort=0;
 let isClosed=false;
 let activeJob=null;
 let activeAuditPromise=null;
 let jobSeq=0;
 const pendingHandoffs=new Map();
 const pendingOAuthStates=new Map();

 function pruneHandoffs(){
  const now=Date.now();
  for(const [k,v] of pendingHandoffs.entries()){
   if(!v||now-v.createdAt>900000)pendingHandoffs.delete(k);
  }
  while(pendingHandoffs.size>=32){
   const oldest=pendingHandoffs.keys().next().value;
   if(oldest===undefined)break;
   pendingHandoffs.delete(oldest);
  }
 }

 function pruneOAuthStates(){
  const now=Date.now();
  for(const [k,v] of pendingOAuthStates.entries()){
   if(!v||now-v.createdAt>600000)pendingOAuthStates.delete(k);
  }
  while(pendingOAuthStates.size>=16){
   const oldest=pendingOAuthStates.keys().next().value;
   if(oldest===undefined)break;
   pendingOAuthStates.delete(oldest);
  }
 }

 function broadcastSse(eventName,payload){
  const frame=`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for(const client of sseClients){
   try{
    client.write(frame);
   }catch{
    sseClients.delete(client);
   }
  }
 }

 async function executeWatchMonitor(monitorId){
  const monitor=getWatchMonitor(db,monitorId);
  if(!monitor)return null;
  if(runningMonitors.has(monitor.id)){
   const err=Error(`Monitor #${monitor.id} is already running.`);
   err.statusCode=409;
   throw err;
  }
  runningMonitors.add(monitor.id);
  const taskPromise=(async()=>{
   try{
    const prev=getLatestWatchRun(db,monitor.id);
    const run=await watchSiteTemplates({
     origin:monitor.origin,
     allowNetwork:true,
     routes:monitor.routes,
     checkRobots:monitor.checkRobots,
     checkLlmsTxt:monitor.checkLlmsTxt,
     expectIndexable:monitor.expectIndexable,
     requireCanonical:true,
     requireH1:true,
     maxTtfbMs:monitor.maxTtfbMs
    },{
     ...(fetchImpl?{fetchImpl}:{}),
     ...(lookupAll?{lookupAll}:{})
    });
    const diff=diffWatchRuns(prev?.run||null,run);
    let alertResult={sent:false,skipped:true,channel:monitor.alertChannel};
    if(monitor.alertChannel!=='none'&&monitor.alertTarget&&(!run.ok||diff.hasChanges)){
     try{
      alertResult=await sendWatchAlert({
       channel:monitor.alertChannel,
       targetUrl:monitor.alertTarget,
       telegramChatId:monitor.alertTarget,
       monitor,
       run,
       diff
      },{
       ...(fetchImpl?{fetchImpl}:{}),
       ...(lookupAll?{lookupAll}:{})
      });
     }catch(err){
      alertResult={sent:false,channel:monitor.alertChannel,status:0,error:String(err?.message||'Alert delivery failed')};
     }
    }
    const recorded=recordWatchRun(db,monitor.id,{run,diff,alertResult});
    if(!isClosed){
     broadcastSse('watch_run',{monitorId:monitor.id,runId:recorded.runId,lastStatus:recorded.lastStatus,errors:run.summary.errors,warnings:run.summary.warnings,changesCount:diff.changes.length});
    }
    return {monitorId:monitor.id,runId:recorded.runId,lastStatus:recorded.lastStatus,run,diff,alertResult};
   }finally{
    runningMonitors.delete(monitor.id);
   }
  })();
  activeWatchPromises.add(taskPromise);
  try{
   return await taskPromise;
  }finally{
   activeWatchPromises.delete(taskPromise);
  }
 }

 async function resolveGoogleApiToken(res,input,scopes){
  let token=String(input?.accessToken||'').trim();
  if(token)return token;
  if(!input?.serviceAccountJson&&!input?.serviceAccountPath){
   const oauthTok=getGoogleOAuthTokenRaw(db);
   if(oauthTok){
    const expMs=oauthTok.expiresAt?Date.parse(oauthTok.expiresAt):NaN;
    if(oauthTok.accessToken&&(!Number.isFinite(expMs)||expMs>Date.now()+60000)){
     return oauthTok.accessToken;
    }
    if(oauthTok.refreshToken){
     const cfg=getGoogleOAuthConfigRaw(db);
     if(!cfg?.clientId){
      sendJson(res,401,{error:'Stored Google OAuth token expired and clientId config is missing. Reconnect Google OAuth.'});
      return null;
     }
     try{
      const refreshed=await refreshGoogleOAuthToken({
       refreshToken:oauthTok.refreshToken,
       clientId:cfg.clientId,
       clientSecret:cfg.clientSecret
      },{
       ...(fetchImpl?{fetchImpl}:{}),
       ...(lookupAll?{lookupAll}:{})
      });
      saveGoogleOAuthToken(db,refreshed);
      return refreshed.accessToken;
     }catch(err){
      sendJson(res,401,{error:String(err?.message||'Google OAuth token refresh failed.')});
      return null;
     }
    }
   }
   if(input?.useOAuth){
    sendJson(res,401,{error:'Google OAuth is not connected yet. Connect your Google account first.'});
    return null;
   }
  }
  let sa;
  try{
   sa=input?.serviceAccountJson
    ?parseServiceAccountInput(input.serviceAccountJson)
    :await loadServiceAccountFromFile(input?.serviceAccountPath);
  }catch(err){
   sendJson(res,400,{error:String(err?.message||'Failed to load Google credentials.')});
   return null;
  }
  try{
   token=await exchangeGoogleAccessToken({serviceAccount:sa,scopes},{...(fetchImpl?{fetchImpl}:{})});
   return token;
  }catch(err){
   sendJson(res,401,{error:String(err?.message||'Google OAuth authentication failed.')});
   return null;
  }
 }

 const server=http.createServer(async(req,res)=>{
  applySecurityHeaders(res);
  try{
   const allowedHost=`127.0.0.1:${boundPort}`;
   const allowedOrigin=`http://${allowedHost}`;
   const reqHost=String(req.headers.host||'');
   if(reqHost!==allowedHost){
    sendJson(res,403,{error:'Forbidden host header. Loopback 127.0.0.1 required.'});
    return;
   }

   const method=req.method||'GET';
   let parsedUrl;
   try{
    parsedUrl=new URL(req.url||'/',allowedOrigin);
   }catch{
    sendJson(res,400,{error:'Malformed request URL.'});
    return;
   }
   const pathname=parsedUrl.pathname;
   const sp=parsedUrl.searchParams;
   const reqOrigin=req.headers.origin;

   if(method==='OPTIONS'&&pathname==='/api/bridge/handoff'){
    if(reqOrigin!==allowedOrigin&&!isAllowedExtOrigin(reqOrigin)){
     sendJson(res,403,{error:'Cross-origin preflight rejected.'});
     return;
    }
    res.writeHead(204,{
     'Access-Control-Allow-Origin':reqOrigin,
     'Access-Control-Allow-Methods':'POST, OPTIONS',
     'Access-Control-Allow-Headers':'Content-Type, X-Reproleaf-UI',
     'Access-Control-Max-Age':'600',
     Vary:'Origin'
    });
    res.end();
    return;
   }

   if(method==='POST'||method==='PATCH'||method==='PUT'||method==='DELETE'){
    if(String(req.headers['x-reproleaf-ui']||'')!=='1'){
     sendJson(res,403,{error:'Missing required X-Reproleaf-UI header.'});
     return;
    }
    const bridgeExtAllowed=pathname==='/api/bridge/handoff'&&method==='POST'&&isAllowedExtOrigin(reqOrigin);
    if(reqOrigin!==undefined&&reqOrigin!==allowedOrigin&&!bridgeExtAllowed){
     sendJson(res,403,{error:'Cross-origin mutation rejected.'});
     return;
    }
   }

   if(method==='GET'&&pathname==='/'){
    res.writeHead(200,{
     'Content-Type':'text/html; charset=utf-8',
     'Content-Security-Policy':htmlCsp
    });
    res.end(renderUiHtml({version,allowNetwork,dbPath}));
    return;
   }

   if(method==='GET'&&pathname==='/app.js'){
    res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});
    res.end(uiClientScript);
    return;
   }

   if(method==='GET'&&pathname==='/vendor/chart.umd.js'){
    const chartPath=new URL('./vendor/chart.umd.js',import.meta.url);
    const chartBytes=await readFile(chartPath);
    res.writeHead(200,{
     'Content-Type':'application/javascript; charset=utf-8',
     'Cache-Control':'public, max-age=86400'
    });
    res.end(chartBytes);
    return;
   }

   if(method==='GET'&&pathname==='/robots.txt'){
    res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'});
    res.end('User-agent: *\nDisallow: /\n');
    return;
   }

   if(method==='GET'&&pathname==='/api/meta'){
    sendJson(res,200,{version,allowNetwork:Boolean(allowNetwork),dbPath,activeJob});
    return;
   }

   if(method==='GET'&&pathname==='/api/snapshots'){
    sendJson(res,200,{snapshots:listSnapshots(db)});
    return;
   }

   if(method==='GET'&&pathname==='/api/projects'){
    sendJson(res,200,{projects:listProjects(db)});
    return;
   }

   const overviewMatch=pathname.match(/^\/api\/snapshots\/([^/]+)\/overview$/);
   if(method==='GET'&&overviewMatch){
    const id=parsePositiveId(overviewMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid snapshot id.'});return;}
    const overview=getSnapshotOverview(db,id);
    if(!overview){sendJson(res,404,{error:`Snapshot #${id} not found.`});return;}
    sendJson(res,200,overview);
    return;
   }

   const pagesMatch=pathname.match(/^\/api\/snapshots\/([^/]+)\/pages$/);
   if(method==='GET'&&pagesMatch){
    const id=parsePositiveId(pagesMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid snapshot id.'});return;}
    const result=querySnapshotPages(db,id,{
     limit:sp.get('limit')??50,
     offset:sp.get('offset')??0,
     statusBucket:sp.get('bucket')||'all',
     search:sp.get('search')||'',
     sortBy:sp.get('sortBy')||'depth',
     sortDir:sp.get('sortDir')||'asc'
    });
    sendJson(res,200,result);
    return;
   }

   const pageDetailMatch=pathname.match(/^\/api\/snapshots\/([^/]+)\/page$/);
   if(method==='GET'&&pageDetailMatch){
    const id=parsePositiveId(pageDetailMatch[1]);
    const targetUrl=sp.get('url');
    if(!id||!targetUrl){sendJson(res,400,{error:'Snapshot id and url query parameter are required.'});return;}
    const detail=getSnapshotPageDetail(db,id,targetUrl);
    if(!detail){sendJson(res,404,{error:'Page not found in snapshot.'});return;}
    sendJson(res,200,detail);
    return;
   }

   const findingsMatch=pathname.match(/^\/api\/snapshots\/([^/]+)\/findings$/);
   if(method==='GET'&&findingsMatch){
    const id=parsePositiveId(findingsMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid snapshot id.'});return;}
    const result=querySnapshotFindings(db,id,{
     limit:sp.get('limit')??200,
     offset:sp.get('offset')??0,
     severity:sp.get('severity')||'all',
     status:sp.get('status')||'all',
     code:sp.get('code')||'',
     search:sp.get('search')||''
    });
    sendJson(res,200,result);
    return;
   }

   const exportMatch=pathname.match(/^\/api\/snapshots\/([^/]+)\/export$/);
   if(method==='GET'&&exportMatch){
    const id=parsePositiveId(exportMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid snapshot id.'});return;}
    const fmt=sp.get('format')||'json';
    if(!['json','csv','html','sarif'].includes(fmt)){
     sendJson(res,400,{error:'Supported export formats: json, csv, html, sarif.'});
     return;
    }
    const snap=getSnapshot(db,id);
    if(!snap){sendJson(res,404,{error:`Snapshot #${id} not found.`});return;}
    if(fmt==='json'){
     res.writeHead(200,{
      'Content-Type':'application/json; charset=utf-8',
      'Content-Disposition':`attachment; filename="reproleaf-snapshot-${id}.json"`
     });
     res.end(JSON.stringify(snap,null,2));
     return;
    }
    const exported=exportCrawlReport(snapshotToExportReport(snap),{format:fmt});
    res.writeHead(200,{
     'Content-Type':exported.contentType,
     'Content-Disposition':`attachment; filename="reproleaf-snapshot-${id}.${fmt}"`
    });
    res.end(exported.body);
    return;
   }

   const patchesMatch=pathname.match(/^\/api\/snapshots\/([^/]+)\/patches$/);
   if(method==='GET'&&patchesMatch){
    const id=parsePositiveId(patchesMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid snapshot id.'});return;}
    const snap=getSnapshot(db,id);
    if(!snap){sendJson(res,404,{error:`Snapshot #${id} not found.`});return;}
    sendJson(res,200,buildAllPatchesFromCrawl(snapshotToExportReport(snap)));
    return;
   }

   const graphMatch=pathname.match(/^\/api\/snapshots\/([^/]+)\/graph$/);
   if(method==='GET'&&graphMatch){
    const id=parsePositiveId(graphMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid snapshot id.'});return;}
    const rawLayout=sp.get('layout')||'radial';
    const layout=['radial','tree','force'].includes(rawLayout)?rawLayout:'radial';
    const rawMax=Number(sp.get('maxNodes')||350);
    const maxNodes=Math.min(1000,Math.max(20,Number.isFinite(rawMax)?Math.trunc(rawMax):350));
    const graph=getSnapshotGraphData(db,id,{layout,maxNodes});
    if(!graph){sendJson(res,404,{error:`Snapshot #${id} not found.`});return;}
    sendJson(res,200,graph);
    return;
   }

   const archMatch=pathname.match(/^\/api\/snapshots\/([^/]+)\/architecture$/);
   if(method==='GET'&&archMatch){
    const id=parsePositiveId(archMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid snapshot id.'});return;}
    const arch=getSnapshotArchitecture(db,id);
    if(!arch){sendJson(res,404,{error:`Snapshot #${id} not found.`});return;}
    sendJson(res,200,arch);
    return;
   }

   const reportMatch=pathname.match(/^\/api\/snapshots\/([^/]+)\/report$/);
   if(method==='GET'&&reportMatch){
    const id=parsePositiveId(reportMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid snapshot id.'});return;}
    const overview=getSnapshotOverview(db,id);
    if(!overview){sendJson(res,404,{error:`Snapshot #${id} not found.`});return;}
    const snap=getSnapshot(db,id);
    const arch=getSnapshotArchitecture(db,id);
    const projects=listProjects(db);
    const matchedProj=projects.find(p=>p.origin===overview.origin);
    const executive=getWorkspaceExecutiveOverview(db,{snapshotId:id,days:90});
    const backlinks=getSnapshotBacklinksReport(db,id);
    const competitors=getSnapshotCompetitorGapReport(db,id);
    const watchSummary=getWatchDigestSummary(db,{origin:overview.origin});
    const html=renderExecutiveClientReport({
     overview,
     snapshot:snap,
     architecture:arch,
     trend:matchedProj?.trend||[],
     executive,
     backlinks,
     competitors,
     watchSummary,
     options:{
      clientName:String(sp.get('client')||'').slice(0,120),
      agencyName:String(sp.get('agency')||'').slice(0,120),
      preparedFor:String(sp.get('preparedFor')||'').slice(0,120),
      notes:String(sp.get('notes')||'').slice(0,500),
      accentColor:String(sp.get('accent')||'').slice(0,16)
     }
    });
    const isDownload=sp.get('download')==='1';
    res.writeHead(200,{
     'Content-Type':'text/html; charset=utf-8',
     'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
     'Content-Disposition':`${isDownload?'attachment':'inline'}; filename="reproleaf-client-report-${id}.html"`
    });
    res.end(html);
    return;
   }

   if(method==='POST'&&pathname==='/api/tools/access-logs'){
    const rawBody=await readJsonBody(req,4194304);
    const parsed=accessLogToolSchema.parse(rawBody);
    let crawledUrls=[];
    if(parsed.snapshotId){
     crawledUrls=db.prepare('SELECT url FROM url_nodes WHERE snapshot_id = ? LIMIT 5000').all(parsed.snapshotId).map(r=>String(r.url||''));
    }
    const analysis=analyzeAccessLogs({rawLog:parsed.rawLog,format:parsed.format,crawledUrls});
    sendJson(res,200,analysis);
    return;
   }

   if(method==='POST'&&pathname==='/api/tools/webmaster-csv'){
    const rawBody=await readJsonBody(req,4194304);
    const parsed=webmasterCsvToolSchema.parse(rawBody);
    try{
     const audit=auditWebmasterCsv({csvText:parsed.csvText,source:parsed.source,minImpressions:parsed.minImpressions});
     sendJson(res,200,audit);
    }catch(err){
     const msg=String(err?.message||'Webmaster CSV parsing failed');
     sendJson(res,msg.startsWith('GSC_')?400:500,{error:msg});
    }
    return;
   }

   if(method==='POST'&&pathname==='/api/psi/check'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live CrUX / PSI lookup disabled. Start UI with --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    const parsed=psiCheckBodySchema.parse(rawBody);
    const storedPsi=getWorkspaceIntegrationRaw(db,'psi');
    try{
     const cwv=await auditFieldCwv({
      url:parsed.url,
      strategy:parsed.strategy,
      allowNetwork:true,
      ...(storedPsi?.apiKey?{apiKey:storedPsi.apiKey}:{})
     },{
      ...(fetchImpl?{fetchImpl}:{}),
      ...(lookupAll?{lookupAll}:{})
     });
     sendJson(res,200,cwv);
    }catch(err){
     const msg=String(err?.message||'CrUX / PSI request failed');
     const isClientErr=err?.name==='NetworkGuardError'||/private|reserved|loopback|protocol|metadata|hostname|literal|credentials|invalid url/i.test(msg);
     sendJson(res,isClientErr?400:502,{error:msg});
    }
    return;
   }

   const findingPatchMatch=pathname.match(/^\/api\/findings\/([^/]+)$/);
   if(method==='PATCH'&&findingPatchMatch){
    const findingId=parsePositiveId(findingPatchMatch[1]);
    if(!findingId){sendJson(res,400,{error:'Invalid finding id.'});return;}
    const body=await readJsonBody(req);
    const parsed=updateFindingBodySchema.parse(body);
    const updated=updateFindingStatus(db,findingId,parsed.status);
    if(!updated.updated){sendJson(res,404,{error:`Finding #${findingId} not found.`});return;}
    sendJson(res,200,updated);
    return;
   }

   if(method==='GET'&&pathname==='/api/diff'){
    const beforeId=parsePositiveId(sp.get('before'));
    const afterId=parsePositiveId(sp.get('after'));
    if(!beforeId||!afterId){sendJson(res,400,{error:'Valid before and after snapshot ids are required.'});return;}
    const baseSnap=getSnapshot(db,beforeId);
    const currSnap=getSnapshot(db,afterId);
    if(!baseSnap||!currSnap){sendJson(res,404,{error:'Requested snapshot for diff was not found.'});return;}
    sendJson(res,200,diffCrawlSnapshots(baseSnap,currSnap));
    return;
   }

   if(method==='GET'&&pathname==='/api/audit/events'){
    res.writeHead(200,{
     'Content-Type':'text/event-stream; charset=utf-8',
     'Connection':'keep-alive'
    });
    res.write(': connected\n\n');
    if(activeJob?.status==='running'&&activeJob.progress){
     res.write(`event: progress\ndata: ${JSON.stringify(activeJob.progress)}\n\n`);
    }
    sseClients.add(res);
    req.on('close',()=>{sseClients.delete(res);});
    return;
   }

   if(method==='POST'&&pathname==='/api/audit/start'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live crawl disabled. Start UI with --allow-network to run audits from browser.'});
     return;
    }
    if(activeJob&&activeJob.status==='running'){
     sendJson(res,409,{error:'An audit job is already running.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    const parsed=startAuditBodySchema.parse(rawBody);
    const jobId=++jobSeq;
    activeJob={
     jobId,
     status:'running',
     startUrl:parsed.startUrl,
     startedAt:new Date().toISOString(),
     progress:{crawled:0,queued:0,discovered:0,failed:0,maxPages:parsed.maxPages}
    };
    broadcastSse('progress',activeJob.progress);

    activeAuditPromise=(async()=>{
     try{
      const result=await runSiteAudit({
       startUrl:parsed.startUrl,
       allowNetwork:true,
       maxPages:parsed.maxPages,
       maxDepth:parsed.maxDepth,
       concurrency:parsed.concurrency,
       checkOutlinks:parsed.checkOutlinks,
       renderJs:parsed.renderJs,
       maxRenderPages:parsed.maxRenderPages,
       ...(parsed.maxPages>500?{retainHtml:false}:{})
      },{
       streamDb:db,
       ...(fetchImpl?{fetchImpl}:{}),
       ...(lookupAll?{lookupAll}:{}),
       ...(waitImpl?{waitImpl}:{}),
       onProgress:prog=>{
        if(isClosed)return;
        activeJob.progress=prog;
        broadcastSse('progress',prog);
       }
      });
      let snapshotId=null;
      if(result.streamedSnapshot||result.pages.length>0){
       const saved=result.streamedSnapshot
        ?finalizeCrawlSnapshot(db,result.streamedSnapshot.snapshotId,{crawlReport:result,linkEquity:result.linkEquity})
        :saveCrawlSnapshot(db,result,result.linkEquity);
       snapshotId=saved.snapshotId;
      }
      activeJob={
       jobId,
       status:'done',
       startUrl:parsed.startUrl,
       snapshotId,
       crawledPages:result.summary?.crawledPages??0
      };
      if(!isClosed){
       broadcastSse('done',{jobId,snapshotId,crawledPages:activeJob.crawledPages});
      }
     }catch(err){
      activeJob={jobId,status:'error',startUrl:parsed.startUrl,error:err.message};
      if(!isClosed){
       broadcastSse('audit_error',{jobId,error:err.message});
      }
     }finally{
      activeAuditPromise=null;
     }
    })();

    sendJson(res,202,{jobId,status:'running'});
    return;
   }

   if(method==='GET'&&pathname==='/api/watch/digest'){
    const originFilter=String(sp.get('origin')||'').slice(0,2048);
    sendJson(res,200,getWatchDigestSummary(db,{origin:originFilter}));
    return;
   }

   if(method==='GET'&&pathname==='/api/watch/monitors'){
    sendJson(res,200,{monitors:listWatchMonitors(db).map(sanitizeWatchMonitor)});
    return;
   }

   if(method==='POST'&&pathname==='/api/watch/monitors'){
    const rawBody=await readJsonBody(req);
    const parsed=createWatchMonitorSchema.parse(rawBody);
    try{
     await assertSafePublicUrl(parsed.origin,{...(lookupAll?{lookupAll}:{})});
     const checkedDest=await validateAlertDestination({
      channel:parsed.alertChannel,
      targetUrl:parsed.alertTarget,
      telegramChatId:parsed.alertTarget
     },{...(lookupAll?{lookupAll}:{})});
     const created=createWatchMonitor(db,{...parsed,alertTarget:checkedDest.target});
     sendJson(res,201,{monitor:sanitizeWatchMonitor(created)});
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'Invalid watch monitor configuration')});
    }
    return;
   }

   const watchTestAlertMatch=pathname.match(/^\/api\/watch\/monitors\/([^/]+)\/test-alert$/);
   if(method==='POST'&&watchTestAlertMatch){
    const id=parsePositiveId(watchTestAlertMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid monitor id.'});return;}
    const mon=getWatchMonitor(db,id);
    if(!mon){sendJson(res,404,{error:`Monitor #${id} not found.`});return;}
    const checkedAt=new Date().toISOString();
    const syntheticRun={
     origin:mon.origin,
     ok:false,
     checkedAt,
     summary:{checkedRoutes:1,totalRoutes:1,errors:1,warnings:0},
     findings:[{severity:'error',code:'TEST_ALERT_PING',url:mon.origin,message:'Manual test alert verification from Reproleaf Watch 24/7'}]
    };
    const syntheticDiff={
     hasRegressions:true,
     hasChanges:true,
     errorCount:1,
     warningCount:0,
     changes:[{type:'TEST_ALERT',severity:'warning',url:mon.origin,field:'status',before:'ok',after:'test_ping'}]
    };
    const previewText=formatWatchAlertText(mon,syntheticRun,syntheticDiff);
    if(mon.alertChannel==='none'){
     sendJson(res,200,{dryRun:!allowNetwork,sent:false,skipped:true,channel:'none',previewText,message:'Monitor alert channel is set to none.'});
     return;
    }
    if(!allowNetwork){
     sendJson(res,200,{dryRun:true,sent:false,channel:mon.alertChannel,previewText,message:'Offline dry-run preview generated. Start UI with --allow-network to deliver a live test alert.'});
     return;
    }
    let alertRes;
    try{
     alertRes=await sendWatchAlert({
      channel:mon.alertChannel,
      targetUrl:mon.alertTarget,
      telegramChatId:mon.alertTarget,
      monitor:mon,
      run:syntheticRun,
      diff:syntheticDiff
     },{
      ...(fetchImpl?{fetchImpl}:{}),
      ...(lookupAll?{lookupAll}:{})
     });
    }catch(err){
     alertRes={sent:false,channel:mon.alertChannel,status:0,error:String(err?.message||'Test alert delivery failed')};
    }
    sendJson(res,200,{dryRun:false,previewText,...alertRes});
    return;
   }

   const watchRunMatch=pathname.match(/^\/api\/watch\/monitors\/([^/]+)\/run$/);
   if(method==='POST'&&watchRunMatch){
    if(!allowNetwork){
     sendJson(res,403,{error:'Watch execution requires --allow-network.'});
     return;
    }
    const id=parsePositiveId(watchRunMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid monitor id.'});return;}
    const out=await executeWatchMonitor(id);
    if(!out){sendJson(res,404,{error:`Monitor #${id} not found.`});return;}
    sendJson(res,200,out);
    return;
   }

   const watchRunsMatch=pathname.match(/^\/api\/watch\/monitors\/([^/]+)\/runs$/);
   if(method==='GET'&&watchRunsMatch){
    const id=parsePositiveId(watchRunsMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid monitor id.'});return;}
    const mon=getWatchMonitor(db,id);
    if(!mon){sendJson(res,404,{error:`Monitor #${id} not found.`});return;}
    sendJson(res,200,{monitor:sanitizeWatchMonitor(mon),runs:listWatchRuns(db,id)});
    return;
   }

   const watchGhaMatch=pathname.match(/^\/api\/watch\/monitors\/([^/]+)\/github-action$/);
   if(method==='GET'&&watchGhaMatch){
    const id=parsePositiveId(watchGhaMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid monitor id.'});return;}
    const mon=getWatchMonitor(db,id);
    if(!mon){sendJson(res,404,{error:`Monitor #${id} not found.`});return;}
    sendJson(res,200,{ok:true,...buildGitHubActionsWatchWorkflow(mon)});
    return;
   }

   const watchItemMatch=pathname.match(/^\/api\/watch\/monitors\/([^/]+)$/);
   if(watchItemMatch&&(method==='PATCH'||method==='DELETE')){
    const id=parsePositiveId(watchItemMatch[1]);
    if(!id){sendJson(res,400,{error:'Invalid monitor id.'});return;}
    if(method==='DELETE'){
     const del=deleteWatchMonitor(db,id);
     if(!del.deleted){sendJson(res,404,{error:`Monitor #${id} not found.`});return;}
     sendJson(res,200,del);
     return;
    }
    const existing=getWatchMonitor(db,id);
    if(!existing){sendJson(res,404,{error:`Monitor #${id} not found.`});return;}
    const rawBody=await readJsonBody(req);
    const parsed=updateWatchMonitorSchema.parse(rawBody);
    const nextChannel=parsed.alertChannel??existing.alertChannel;
    const nextTarget=parsed.alertTarget??existing.alertTarget;
    let checkedDest=null;
    if(parsed.alertChannel!==undefined||parsed.alertTarget!==undefined){
     try{
      checkedDest=await validateAlertDestination({
       channel:nextChannel,
       targetUrl:nextTarget,
       telegramChatId:nextTarget
      },{...(lookupAll?{lookupAll}:{})});
     }catch(err){
      sendJson(res,400,{error:String(err?.message||'Invalid alert destination')});
      return;
     }
    }
    const updated=updateWatchMonitor(db,id,{...parsed,...(checkedDest?{alertTarget:checkedDest.target}:{})});
    sendJson(res,200,{monitor:sanitizeWatchMonitor(updated)});
    return;
   }

   if(method==='GET'&&pathname==='/api/workspace/traffic'){
    const snapIdParam=parsedUrl.searchParams.get('snapshotId');
    const snapshotId=snapIdParam?parsePositiveId(snapIdParam):null;
    if(snapIdParam&&!snapshotId){
     sendJson(res,400,{error:'Invalid snapshotId query parameter.'});
     return;
    }
    sendJson(res,200,getSnapshotTrafficOverlay(db,snapshotId));
    return;
   }

   if(method==='POST'&&pathname==='/api/workspace/traffic/import'){
    const rawBody=await readJsonBody(req,4194304);
    const input=trafficImportSchema.parse(rawBody);
    const snapPreview=getSnapshotTrafficOverlay(db,input.snapshotId||null);
    if(!snapPreview.snapshotId){
     sendJson(res,400,{error:'Run a site crawl first before overlaying GSC or GA4 traffic onto URLs.'});
     return;
    }
    let gscPages=[];
    let gscQueries=[];
    let ga4Pages=[];
    const sources=[];
    try{
     if(input.gscCsv&&input.gscCsv.trim()){
      const parsedGsc=parseStrictGscCsv(input.gscCsv);
      const agg=aggregateGscRowsToTraffic(parsedGsc.rows,snapPreview.origin);
      gscPages=agg.pages;
      gscQueries=agg.queries;
      sources.push('gsc-csv');
     }
     if(input.ga4Csv&&input.ga4Csv.trim()){
      const parsedGa4=parseGa4PagesCsv(input.ga4Csv);
      ga4Pages=parsedGa4.rows;
      sources.push('ga4-csv');
     }
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'Invalid GSC/GA4 CSV payload.')});
     return;
    }
    const saved=saveSnapshotTraffic(db,snapPreview.snapshotId,{
     gscPages,
     gscQueries,
     ga4Pages,
     source:sources.join('+')||'csv',
     origin:snapPreview.origin,
     replaceGsc:Boolean(input.gscCsv&&input.gscCsv.trim()),
     replaceGa4:Boolean(input.ga4Csv&&input.ga4Csv.trim())
    });
    const overlayState=getSnapshotTrafficOverlay(db,saved.snapshotId);
    sendJson(res,200,{
     ok:true,
     imported:{
      gscPages:gscPages.length,
      gscQueries:gscQueries.length,
      ga4Pages:ga4Pages.length,
      savedPages:saved.savedPages,
      savedQueries:saved.savedQueries
     },
     ...overlayState
    });
    return;
   }

   if(method==='POST'&&pathname==='/api/workspace/traffic/sync'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live GSC/GA4 sync requires --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req,65536);
    const input=trafficSyncSchema.parse(rawBody);
    const snapPreview=getSnapshotTrafficOverlay(db,input.snapshotId||null);
    if(!snapPreview.snapshotId){
     sendJson(res,400,{error:'Run a site crawl first before syncing GSC or GA4 traffic onto URLs.'});
     return;
    }
    const useGsc=String(input.gscProperty||'auto').trim().toLowerCase()!=='none';
    const cleanGa4Id=String(input.ga4PropertyId||'').trim();
    if(!useGsc&&!cleanGa4Id){
     sendJson(res,400,{error:'Specify GSC property (or auto) and/or GA4 property ID.'});
     return;
    }
    const scopes=[
     ...(useGsc?['https://www.googleapis.com/auth/webmasters.readonly']:[]),
     ...(cleanGa4Id?['https://www.googleapis.com/auth/analytics.readonly']:[])
    ].join(' ');
    const token=await resolveGoogleApiToken(res,input,scopes);
    if(!token)return;

    let gscOut=null;
    let ga4Out=null;
    const sources=[];
    try{
     if(useGsc){
      gscOut=await fetchGscSearchAnalytics({
       token,
       property:input.gscProperty,
       origin:snapPreview.origin,
       days:input.days,
       rowLimit:input.rowLimit
      },{...(fetchImpl?{fetchImpl}:{})});
      sources.push('gsc-api');
     }
     if(cleanGa4Id){
      ga4Out=await fetchGa4PageReport({
       token,
       propertyId:cleanGa4Id,
       days:input.days,
       rowLimit:input.rowLimit
      },{...(fetchImpl?{fetchImpl}:{})});
      sources.push('ga4-api');
     }
    }catch(err){
     sendJson(res,502,{error:String(err?.message||'Google API sync failed.')});
     return;
    }

    const saved=saveSnapshotTraffic(db,snapPreview.snapshotId,{
     gscPages:gscOut?.pages||[],
     gscQueries:gscOut?.queries||[],
     ga4Pages:ga4Out?.pages||[],
     source:sources.join('+'),
     origin:snapPreview.origin,
     replaceGsc:Boolean(gscOut),
     replaceGa4:Boolean(ga4Out)
    });
    const overlayState=getSnapshotTrafficOverlay(db,saved.snapshotId);
    sendJson(res,200,{
     ok:true,
     synced:{
      gscProperty:gscOut?.property||null,
      accessibleProperties:gscOut?.accessibleProperties||[],
      startDate:gscOut?.startDate||null,
      endDate:gscOut?.endDate||null,
      gscPages:gscOut?.pages?.length||0,
      gscQueries:gscOut?.queries?.length||0,
      ga4PropertyId:ga4Out?.propertyId||null,
      ga4Pages:ga4Out?.pages?.length||0,
      savedPages:saved.savedPages,
      savedQueries:saved.savedQueries
     },
     ...overlayState
    });
    return;
   }

   if(method==='GET'&&pathname==='/api/gsc/insights'){
    const latest=getLatestGscInsights(db);
    const oauthSt=getGoogleOAuthStatusMasked(db);
    sendJson(res,200,{
     ok:true,
     allowNetwork,
     oauthConnected:oauthSt.connected,
     cached:Boolean(latest),
     ...(latest||{projects:[],totalProperties:0,syncedProperties:0,days:90,searchType:'web',device:'all',country:''})
    });
    return;
   }

   if(method==='POST'&&pathname==='/api/gsc/insights/sync'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live GSC multi-project Insights sync requires live network mode.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    const input=gscInsightsRequestSchema.parse(rawBody);
    const token=await resolveGoogleApiToken(res,input,'https://www.googleapis.com/auth/webmasters.readonly');
    if(!token)return;
    let out;
    try{
     out=await fetchGscMultiPropertyInsights({
      token,
      days:input.days,
      searchType:input.searchType,
      device:input.device,
      country:input.country,
      maxSites:input.maxSites
     },{...(fetchImpl?{fetchImpl}:{})});
    }catch(err){
     sendJson(res,502,{error:String(err?.message||'GSC multi-project sync failed.')});
     return;
    }
    const filterKey=`${input.searchType}|${input.device}|${input.days}|${input.country||''}`;
    const saved=saveGscInsightsSnapshot(db,filterKey,out);
    sendJson(res,200,{ok:true,allowNetwork,oauthConnected:getGoogleOAuthStatusMasked(db).connected,updatedAt:saved.updatedAt,...out});
    return;
   }

   if(method==='GET'&&pathname==='/api/workspace/executive'){
    const snapParam=sp.get('snapshotId');
    const rankParam=sp.get('rankProjectId');
    const daysParam=sp.get('days');
    const snapshotId=snapParam?parsePositiveId(snapParam):null;
    if(snapParam&&!snapshotId){
     sendJson(res,400,{error:'Invalid snapshotId query parameter.'});
     return;
    }
    const rankProjectId=rankParam?parsePositiveId(rankParam):null;
    if(rankParam&&!rankProjectId){
     sendJson(res,400,{error:'Invalid rankProjectId query parameter.'});
     return;
    }
    const days=daysParam?Math.max(7,Math.min(365,Math.trunc(Number(daysParam)||90))):90;
    sendJson(res,200,getWorkspaceExecutiveOverview(db,{snapshotId,rankProjectId,days}));
    return;
   }

   if(method==='GET'&&pathname==='/api/workspace/backlinks'){
    const snapIdParam=sp.get('snapshotId');
    const snapshotId=snapIdParam?parsePositiveId(snapIdParam):null;
    if(snapIdParam&&!snapshotId){
     sendJson(res,400,{error:'Invalid snapshotId query parameter.'});
     return;
    }
    sendJson(res,200,getSnapshotBacklinksReport(db,snapshotId));
    return;
   }

   if(method==='POST'&&pathname==='/api/workspace/backlinks/import'){
    const rawBody=await readJsonBody(req,4194304);
    const input=backlinkImportSchema.parse(rawBody);
    const preview=getSnapshotBacklinksReport(db,input.snapshotId||null);
    if(!preview.snapshotId){
     sendJson(res,400,{error:'Run a site crawl first before importing backlinks onto snapshot URLs.'});
     return;
    }
    let parsedRows;
    try{
     parsedRows=parseBacklinksCsv(input.csvText,{origin:preview.origin,format:input.format});
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'Invalid backlinks CSV payload.')});
     return;
    }
    const saved=saveSnapshotBacklinks(db,preview.snapshotId,parsedRows,{sourceType:input.format||'csv',replace:true});
    const nextReport=getSnapshotBacklinksReport(db,saved.snapshotId);
    sendJson(res,200,{ok:true,importedCount:saved.savedRows,...nextReport});
    return;
   }

   if(method==='GET'&&pathname==='/api/backlinks/donor-vet'){
    sendJson(res,200,{ok:true,allowNetwork,history:listDonorVetHistory(db,30)});
    return;
   }

   if(method==='POST'&&pathname==='/api/backlinks/donor-vet'){
    const rawBody=await readJsonBody(req,1572864);
    if(!rawBody?.htmlOverride&&!allowNetwork){
     sendJson(res,403,{error:'Live donor vetting requires --allow-network.'});
     return;
    }
    const creds=resolveManagedCredentials(db);
    const vetPayload=allowNetwork
     ?rawBody
     :{
      ...(rawBody&&typeof rawBody==='object'?rawBody:{}),
      includeWayback:false,
      includeInfra:false,
      includeOpenIntel:false
     };
    const offlineLookup=!allowNetwork&&!lookupAll?(async()=>[{address:'93.184.216.34',family:4}]):lookupAll;
    try{
     const out=await vetLinkDonor(vetPayload,{
      db,
      credentials:creds,
      ...(fetchImpl?{fetchImpl}:{}),
      ...(offlineLookup?{lookupAll:offlineLookup}:{}),
      ...(dnsImpl?{dnsImpl}:{})
     });
     saveDonorVetResult(db,out);
     sendJson(res,200,{ok:true,result:out,history:listDonorVetHistory(db,30)});
    }catch(err){
     if(err instanceof z.ZodError)throw err;
     sendJson(res,400,{error:String(err?.message||'Donor vetting failed.')});
    }
    return;
   }

   if(method==='POST'&&pathname==='/api/backlinks/donor-vet/batch'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Bulk donor vetting requires --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    const creds=resolveManagedCredentials(db);
    try{
     const out=await vetLinkDonorBatch(rawBody,{
      db,
      credentials:creds,
      ...(fetchImpl?{fetchImpl}:{}),
      ...(lookupAll?{lookupAll}:{}),
      ...(dnsImpl?{dnsImpl}:{})
     });
     for(const item of out.results)saveDonorVetResult(db,item);
     sendJson(res,200,{...out,history:listDonorVetHistory(db,30)});
    }catch(err){
     if(err instanceof z.ZodError)throw err;
     sendJson(res,400,{error:String(err?.message||'Bulk donor vetting failed.')});
    }
    return;
   }

   if(method==='GET'&&pathname==='/api/workspace/competitors'){
    const snapIdParam=sp.get('snapshotId');
    const snapshotId=snapIdParam?parsePositiveId(snapIdParam):null;
    if(snapIdParam&&!snapshotId){
     sendJson(res,400,{error:'Invalid snapshotId query parameter.'});
     return;
    }
    sendJson(res,200,getSnapshotCompetitorGapReport(db,snapshotId));
    return;
   }

   if(method==='POST'&&pathname==='/api/workspace/competitors/import'){
    const rawBody=await readJsonBody(req,4194304);
    const input=competitorImportSchema.parse(rawBody);
    try{
     const offlineLookup=!allowNetwork&&!lookupAll?(async()=>[{address:'93.184.216.34',family:4}]):lookupAll;
     await assertSafePublicUrl(input.competitorOrigin,{...(offlineLookup?{lookupAll:offlineLookup}:{})});
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'Invalid competitor origin URL.')});
     return;
    }
    const preview=getSnapshotCompetitorGapReport(db,input.snapshotId||null);
    if(!preview.snapshotId){
     sendJson(res,400,{error:'Run a site crawl first before comparing competitors against a snapshot.'});
     return;
    }
    let parsedRows;
    try{
     parsedRows=parseCompetitorKeywordsCsv(input.csvText,{competitorOrigin:input.competitorOrigin,format:input.format});
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'Invalid competitor CSV payload.')});
     return;
    }
    const saved=saveCompetitorKeywords(db,preview.snapshotId,{
     competitorOrigin:input.competitorOrigin,
     competitorName:input.competitorName||'',
     sourceType:input.format||'csv',
     rows:parsedRows
    });
    const nextReport=getSnapshotCompetitorGapReport(db,saved.snapshotId);
    sendJson(res,200,{ok:true,competitorId:saved.competitorId,importedCount:saved.savedRows,...nextReport});
    return;
   }

   const compDelMatch=pathname.match(/^\/api\/workspace\/competitors\/([^/]+)$/);
   if(method==='DELETE'&&compDelMatch){
    const compId=parsePositiveId(compDelMatch[1]);
    if(!compId){
     sendJson(res,400,{error:'Invalid competitor id.'});
     return;
    }
    const del=deleteCompetitorProfile(db,compId);
    if(!del.deleted){
     sendJson(res,404,{error:`Competitor #${compId} not found.`});
     return;
    }
    sendJson(res,200,{deleted:true,id:del.id,...getSnapshotCompetitorGapReport(db,del.snapshotId)});
    return;
   }

   if(method==='POST'&&pathname==='/api/workspace/demo-seed'){
    await readJsonBody(req);
    const out=seedDemoWorkspace(db);
    sendJson(res,200,out);
    return;
   }

   if(method==='GET'&&pathname==='/api/workspace/cwv'){
    const snapIdParam=sp.get('snapshotId');
    const snapshotId=snapIdParam?parsePositiveId(snapIdParam):null;
    if(snapIdParam&&!snapshotId){
     sendJson(res,400,{error:'Invalid snapshotId query parameter.'});
     return;
    }
    sendJson(res,200,getSnapshotCwvDashboard(db,snapshotId));
    return;
   }

   if(method==='POST'&&pathname==='/api/workspace/cwv/import'){
    const rawBody=await readJsonBody(req,4194304);
    const input=cwvImportSchema.parse(rawBody);
    const preview=getSnapshotCwvDashboard(db,input.snapshotId||null);
    if(!preview.snapshotId){
     sendJson(res,400,{error:'Run a site crawl first before importing Core Web Vitals metrics onto snapshot URLs.'});
     return;
    }
    let parsedRows;
    try{
     parsedRows=parseCwvCsv(input.csvText,{origin:preview.origin,strategy:input.strategy});
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'Invalid CWV CSV payload.')});
     return;
    }
    const saved=saveSnapshotCwvMetrics(db,preview.snapshotId,parsedRows);
    const nextReport=getSnapshotCwvDashboard(db,saved.snapshotId);
    sendJson(res,200,{ok:true,importedCount:saved.savedRows,...nextReport});
    return;
   }

   if(method==='POST'&&pathname==='/api/workspace/cwv/batch'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live batch CrUX / PSI checks require --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    const input=cwvBatchAuditSchema.parse(rawBody);
    const preview=getSnapshotCwvDashboard(db,input.snapshotId||null);
    if(!preview.snapshotId){
     sendJson(res,400,{error:'Run a site crawl first before running batch CrUX / PSI checks.'});
     return;
    }
    let targetUrls=Array.isArray(input.urls)?input.urls:[];
    if(targetUrls.length===0){
     const snap=getSnapshot(db,preview.snapshotId);
     targetUrls=(snap?.pages||[]).filter(p=>Number(p.status)===200).slice(0,8).map(p=>p.url);
    }
    if(targetUrls.length===0){
     sendJson(res,400,{error:'No HTTP 200 URLs available to audit for this snapshot.'});
     return;
    }
    const collected=[];
    const failures=[];
    const storedPsiBatch=getWorkspaceIntegrationRaw(db,'psi');
    const resolvedPsiKey=input.apiKey||storedPsiBatch?.apiKey||'';
    for(const u of targetUrls){
     try{
      await assertSafePublicUrl(u,{...(lookupAll?{lookupAll}:{}),requireOrigin:false});
      const cwv=await auditFieldCwv({
       url:u,
       strategy:input.strategy,
       allowNetwork:true,
       ...(resolvedPsiKey?{apiKey:resolvedPsiKey}:{})
      },{
       ...(fetchImpl?{fetchImpl}:{}),
       ...(lookupAll?{lookupAll}:{})
      });
      const lcpVal=(cwv.field?.lcpMs?.percentile??cwv.lab?.lcpMs)??null;
      const inpVal=cwv.field?.inpMs?.percentile??null;
      const clsVal=((cwv.field?.cls?.value??cwv.field?.cls?.percentile)??cwv.lab?.cls)??null;
      const fcpVal=(cwv.field?.fcpMs?.percentile??cwv.lab?.fcpMs)??null;
      const ttfbVal=cwv.field?.ttfbMs?.percentile??null;
      collected.push({
       url:cwv.url,
       strategy:input.strategy,
       source:(cwv.dataSources||[]).join('+')||'psi',
       perfScore:cwv.lab?.performanceScore??null,
       lcpMs:lcpVal,
       inpMs:inpVal,
       cls:clsVal,
       fcpMs:fcpVal,
       ttfbMs:ttfbVal,
       overallStatus:classifyCwvStatus({lcpMs:lcpVal,inpMs:inpVal,cls:clsVal}).overall
      });
     }catch(err){
      failures.push({url:u,error:String(err?.message||'PSI/CrUX lookup failed')});
     }
    }
    if(collected.length===0){
     sendJson(res,400,{error:failures[0]?.error||'Live CrUX / PSI batch checks failed.',failures});
     return;
    }
    const saved=saveSnapshotCwvMetrics(db,preview.snapshotId,collected);
    const nextReport=getSnapshotCwvDashboard(db,saved.snapshotId);
    sendJson(res,200,{ok:true,importedCount:saved.savedRows,failures,...nextReport});
    return;
   }

   if(method==='POST'&&pathname==='/api/workspace/cwv/history'){
    const rawBody=await readJsonBody(req);
    const storedPsi=getWorkspaceIntegrationRaw(db,'psi');
    if(!rawBody?.cruxHistoryResponse&&!allowNetwork){
     sendJson(res,403,{error:'Live 25-week CrUX history requires --allow-network.'});
     return;
    }
    const payloadInput={
     ...(rawBody&&typeof rawBody==='object'?rawBody:{}),
     allowNetwork:rawBody?.cruxHistoryResponse?false:allowNetwork,
     ...(!rawBody?.apiKey&&storedPsi?.apiKey?{apiKey:storedPsi.apiKey}:{})
    };
    const parsedInput=cruxHistorySchema.parse(payloadInput);
    try{
     const hist=await fetchCruxHistory(parsedInput,{
      ...(fetchImpl?{fetchImpl}:{}),
      ...(lookupAll?{lookupAll}:{})
     });
     sendJson(res,200,hist);
    }catch(err){
     if(err instanceof z.ZodError)throw err;
     sendJson(res,400,{error:String(err?.message||'CrUX 25-week history lookup failed.')});
    }
    return;
   }

   if(method==='POST'&&pathname==='/api/workspace/sitemap-diff'){
    const rawBody=await readJsonBody(req,4194304);
    const input=sitemapDiffSchema.parse(rawBody);
    const snaps=listSnapshots(db);
    const targetSnap=input.snapshotId
     ?getSnapshot(db,input.snapshotId)
     :(snaps[0]?getSnapshot(db,snaps[0].id):null);
    if(!targetSnap){
     sendJson(res,400,{error:'Run a site crawl first before comparing a sitemap against crawled URLs.'});
     return;
    }
    let xmlText=String(input.sitemapXml||'').trim();
    if(!xmlText&&input.sitemapUrl){
     if(!allowNetwork){
      sendJson(res,403,{error:'Fetching live sitemap.xml URLs requires --allow-network. Paste XML content for offline diff.'});
      return;
     }
     try{
      const fetched=await safeFetchPage(input.sitemapUrl,{
       ...(fetchImpl?{fetchImpl}:{}),
       ...(lookupAll?{lookupAll}:{}),
       maxBytes:4194304
      });
      if(Number(fetched.status)>=400){
       sendJson(res,400,{error:`Sitemap URL returned HTTP ${fetched.status}.`});
       return;
      }
      xmlText=String(fetched.text||'').trim();
     }catch(err){
      sendJson(res,400,{error:String(err?.message||'Failed to fetch sitemap URL.')});
      return;
     }
    }
    let parsedSitemap;
    try{
     parsedSitemap=parseSitemapXmlUrls(xmlText);
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'Invalid Sitemap XML payload.')});
     return;
    }
    const origin=targetSnap.origin||(targetSnap.start_url?new URL(targetSnap.start_url).origin:'');
    const diff=diffSitemapAgainstCrawl({origin,sitemapUrls:parsedSitemap.urls,crawlNodes:targetSnap.pages||[]});
    sendJson(res,200,{ok:true,snapshotId:Number(targetSnap.id),isSitemapIndex:parsedSitemap.isSitemapIndex,...diff});
    return;
   }

   if(method==='POST'&&pathname==='/api/workspace/indexnow'){
    const rawBody=await readJsonBody(req);
    const input=indexNowPushUiSchema.parse(rawBody);
    const offlineLookup=!allowNetwork&&!lookupAll?(async()=>[{address:'93.184.216.34',family:4}]):lookupAll;
    try{
     const epUrl=new URL(input.endpoint);
     if(epUrl.protocol!=='https:')throw Error('IndexNow endpoint must use HTTPS.');
     await assertSafePublicUrl(input.endpoint,{...(offlineLookup?{lookupAll:offlineLookup}:{}),requireOrigin:false});
     const hostLower=input.host.toLowerCase();
     for(const u of input.urls){
      const parsedU=new URL(u);
      if(parsedU.hostname.toLowerCase()!==hostLower){
       throw Error(`IndexNow URL "${u}" hostname does not match host "${input.host}".`);
      }
      await assertSafePublicUrl(u,{...(offlineLookup?{lookupAll:offlineLookup}:{}),requireOrigin:false});
     }
     if(input.keyLocation){
      await assertSafePublicUrl(input.keyLocation,{...(offlineLookup?{lookupAll:offlineLookup}:{}),requireOrigin:false});
     }
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'Invalid IndexNow submission payload.')});
     return;
    }
    if(!allowNetwork){
     sendJson(res,200,{
      ok:true,
      dryRun:true,
      host:input.host,
      endpoint:input.endpoint,
      submittedUrls:input.urls.length,
      previewUrls:input.urls,
      message:'Offline dry-run ready. Start UI with --allow-network to submit URLs live to IndexNow.'
     });
     return;
    }
    try{
     const pushed=await pushIndexNow({...input,allowNetwork:true},{...(fetchImpl?{fetchImpl}:{}),...(lookupAll?{lookupAll}:{})});
     sendJson(res,200,{dryRun:false,...pushed});
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'IndexNow submission failed.')});
    }
    return;
   }

   if(method==='GET'&&pathname==='/api/ranks/projects'){
    sendJson(res,200,{projects:listRankProjects(db)});
    return;
   }

   if(method==='POST'&&pathname==='/api/ranks/projects'){
    const rawBody=await readJsonBody(req);
    const parsed=rankProjectCreateSchema.parse(rawBody);
    try{
     const offlineLookup=!allowNetwork&&!lookupAll?(async()=>[{address:'93.184.216.34',family:4}]):lookupAll;
     await assertSafePublicUrl(parsed.origin,{...(offlineLookup?{lookupAll:offlineLookup}:{})});
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'Invalid rank project origin URL.')});
     return;
    }
    const created=createRankProject(db,parsed);
    sendJson(res,201,{project:created});
    return;
   }

   const rankKwDelMatch=pathname.match(/^\/api\/ranks\/projects\/([^/]+)\/keywords\/([^/]+)$/);
   if(method==='DELETE'&&rankKwDelMatch){
    const projectId=parsePositiveId(rankKwDelMatch[1]);
    const kwId=parsePositiveId(rankKwDelMatch[2]);
    if(!projectId||!kwId){sendJson(res,400,{error:'Invalid project or keyword id.'});return;}
    const del=deleteRankKeyword(db,projectId,kwId);
    if(!del.deleted){sendJson(res,404,{error:`Keyword #${kwId} not found.`});return;}
    sendJson(res,200,{...del,report:getRankProjectReport(db,projectId)});
    return;
   }

   const rankReportMatch=pathname.match(/^\/api\/ranks\/projects\/([^/]+)\/report$/);
   if(method==='GET'&&rankReportMatch){
    const projectId=parsePositiveId(rankReportMatch[1]);
    if(!projectId){sendJson(res,400,{error:'Invalid rank project id.'});return;}
    const daysParam=parsedUrl.searchParams.get('days');
    const daysNum=daysParam?Math.max(3,Math.min(365,Math.trunc(Number(daysParam)||90))):90;
    const report=getRankProjectReport(db,projectId,{days:daysNum});
    if(!report){sendJson(res,404,{error:`Rank project #${projectId} not found.`});return;}
    sendJson(res,200,report);
    return;
   }

   const rankKwMatch=pathname.match(/^\/api\/ranks\/projects\/([^/]+)\/keywords$/);
   if(method==='POST'&&rankKwMatch){
    const projectId=parsePositiveId(rankKwMatch[1]);
    if(!projectId){sendJson(res,400,{error:'Invalid rank project id.'});return;}
    const rawBody=await readJsonBody(req,524288);
    const parsed=rankKeywordsUpsertSchema.parse(rawBody);
    const resUpsert=upsertRankKeywords(db,projectId,parsed.keywords);
    if(!resUpsert){sendJson(res,404,{error:`Rank project #${projectId} not found.`});return;}
    sendJson(res,200,{ok:true,...resUpsert,report:getRankProjectReport(db,projectId)});
    return;
   }

   const rankImportMatch=pathname.match(/^\/api\/ranks\/projects\/([^/]+)\/import$/);
   if(method==='POST'&&rankImportMatch){
    const projectId=parsePositiveId(rankImportMatch[1]);
    if(!projectId){sendJson(res,400,{error:'Invalid rank project id.'});return;}
    const project=getRankProject(db,projectId);
    if(!project){sendJson(res,404,{error:`Rank project #${projectId} not found.`});return;}
    const rawBody=await readJsonBody(req,4194304);
    const input=rankImportSchema.parse(rawBody);
    let entries;
    try{
     entries=parseRankImportPayload({
      format:input.format,
      checkDate:input.checkDate,
      csvText:input.csvText,
      serpJson:input.serpJson,
      targetHost:project.targetHost,
      origin:project.origin
     });
    }catch(err){
     sendJson(res,400,{error:String(err?.message||'Invalid rank import payload.')});
     return;
    }
    const saved=saveRankSnapshots(db,projectId,entries,{autoCreateKeywords:true});
    const report=getRankProjectReport(db,projectId);
    sendJson(res,200,{ok:true,importedCount:saved.savedSnapshots,createdKeywords:saved.createdKeywords,report});
    return;
   }

   const rankSyncMatch=pathname.match(/^\/api\/ranks\/projects\/([^/]+)\/sync-gsc$/);
   if(method==='POST'&&rankSyncMatch){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live GSC rank sync requires --allow-network.'});
     return;
    }
    const projectId=parsePositiveId(rankSyncMatch[1]);
    if(!projectId){sendJson(res,400,{error:'Invalid rank project id.'});return;}
    const project=getRankProject(db,projectId);
    if(!project){sendJson(res,404,{error:`Rank project #${projectId} not found.`});return;}
    const rawBody=await readJsonBody(req,65536);
    const input=rankSyncGscSchema.parse(rawBody);
    const token=await resolveGoogleApiToken(res,input,'https://www.googleapis.com/auth/webmasters.readonly');
    if(!token)return;

    let gscOut;
    try{
     gscOut=await fetchGscDailyRanks({
      token,
      property:input.gscProperty,
      origin:project.origin,
      days:input.days,
      rowLimit:input.rowLimit
     },{...(fetchImpl?{fetchImpl}:{})});
    }catch(err){
     sendJson(res,502,{error:String(err?.message||'Google Search Console rank sync failed.')});
     return;
    }

    const currentReport=getRankProjectReport(db,projectId,{days:input.days});
    const trackedSet=new Set((currentReport?.keywords||[]).map(k=>k.keyword.toLowerCase()));
    let addedKeywords=0;
    if(input.autoDiscover&&trackedSet.size<input.maxKeywords){
     const toAdd=[];
     for(const item of gscOut.discoveredKeywords){
      if(trackedSet.has(item.keyword))continue;
      toAdd.push({keyword:item.keyword,targetUrl:item.targetUrl,tag:'gsc-top'});
      trackedSet.add(item.keyword);
      if(trackedSet.size>=input.maxKeywords)break;
     }
     if(toAdd.length>0){
      const up=upsertRankKeywords(db,projectId,toAdd);
      addedKeywords=up?.upserted||toAdd.length;
     }
    }

    const entriesToSave=gscOut.dailyEntries.filter(e=>trackedSet.has(e.keyword));
    const saved=saveRankSnapshots(db,projectId,entriesToSave,{autoCreateKeywords:false});
    const report=getRankProjectReport(db,projectId,{days:input.days});
    sendJson(res,200,{
     ok:true,
     synced:{
      gscProperty:gscOut.property,
      accessibleProperties:gscOut.accessibleProperties,
      startDate:gscOut.startDate,
      endDate:gscOut.endDate,
      rawRowCount:gscOut.rawRowCount,
      savedSnapshots:saved?.savedSnapshots||0,
      discoveredKeywords:addedKeywords
     },
     report
    });
    return;
   }

   const rankProjDelMatch=pathname.match(/^\/api\/ranks\/projects\/([^/]+)$/);
   if(method==='DELETE'&&rankProjDelMatch){
    const projectId=parsePositiveId(rankProjDelMatch[1]);
    if(!projectId){sendJson(res,400,{error:'Invalid rank project id.'});return;}
    const del=deleteRankProject(db,projectId);
    if(!del.deleted){sendJson(res,404,{error:`Rank project #${projectId} not found.`});return;}
    sendJson(res,200,del);
    return;
   }

   if(method==='GET'&&pathname==='/api/studio/catalog'){
    sendJson(res,200,buildStudioApiCatalog(`http://127.0.0.1:${boundPort}`));
    return;
   }

   if(method==='POST'&&pathname==='/api/studio/keywords'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live keyword lookup disabled. Start UI with --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    const out=await runKeywordResearchStudio(rawBody,{
     db,
     ...(fetchImpl?{fetchImpl}:{}),
     ...(waitImpl?{waitImpl}:{})
    });
    sendJson(res,200,out);
    return;
   }

   if(method==='POST'&&pathname==='/api/studio/competitor-gap'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live competitor fetch disabled. Start UI with --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    try{
     const out=await runLiveCompetitorGapStudio(rawBody,{
      ...(fetchImpl?{fetchImpl}:{}),
      ...(lookupAll?{lookupAll}:{})
     });
     sendJson(res,200,out);
    }catch(err){
     if(err instanceof z.ZodError)throw err;
     sendJson(res,400,{error:String(err?.message||'Competitor gap check failed.')});
    }
    return;
   }

   if(method==='POST'&&pathname==='/api/studio/redirects'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live redirect tracing disabled. Start UI with --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    const out=await runBulkRedirectAuditStudio(rawBody,{
     ...(fetchImpl?{fetchImpl}:{}),
     ...(lookupAll?{lookupAll}:{})
    });
    sendJson(res,200,out);
    return;
   }

   if(method==='POST'&&pathname==='/api/bridge/handoff'){
    if(isAllowedExtOrigin(reqOrigin)){
     res.setHeader('Access-Control-Allow-Origin',reqOrigin);
     res.setHeader('Vary','Origin');
    }
    const rawBody=await readJsonBody(req,65536);
    const parsed=extensionHandoffSchema.parse(rawBody);
    pruneHandoffs();
    const handoffId=randomBytes(16).toString('hex');
    pendingHandoffs.set(handoffId,{
     ...parsed,
     createdAt:Date.now()
    });
    sendJson(res,200,{
     ok:true,
     handoffId,
     mode:parsed.mode,
     workbenchUrl:`${allowedOrigin}/?handoff=${handoffId}`
    });
    return;
   }

   const bridgeGetMatch=pathname.match(/^\/api\/bridge\/handoff\/([a-f0-9]{32})$/);
   if(method==='GET'&&bridgeGetMatch){
    pruneHandoffs();
    const entry=pendingHandoffs.get(bridgeGetMatch[1]);
    if(!entry){
     sendJson(res,404,{error:'Handoff payload not found or expired.'});
     return;
    }
    pendingHandoffs.delete(bridgeGetMatch[1]);
    sendJson(res,200,{ok:true,handoff:entry});
    return;
   }

   if(method==='GET'&&pathname==='/api/auth/google/status'){
    sendJson(res,200,{
     ok:true,
     allowNetwork,
     redirectUri:`${allowedOrigin}/oauth/google/callback`,
     defaultScopes:GOOGLE_SEO_SCOPES,
     ...getGoogleOAuthStatusMasked(db)
    });
    return;
   }

   if(method==='POST'&&pathname==='/api/auth/google/config'){
    const rawBody=await readJsonBody(req);
    const parsed=googleOAuthConfigSchema.parse(rawBody);
    const status=saveGoogleOAuthConfig(db,parsed);
    sendJson(res,200,{
     ok:true,
     allowNetwork,
     redirectUri:`${allowedOrigin}/oauth/google/callback`,
     defaultScopes:GOOGLE_SEO_SCOPES,
     ...status
    });
    return;
   }

   if(method==='DELETE'&&pathname==='/api/auth/google'){
    const keepConfig=sp.get('keepConfig')==='1'||sp.get('keepConfig')==='true';
    const del=deleteGoogleOAuthData(db,{keepConfig});
    pendingOAuthStates.clear();
    sendJson(res,200,{
     ok:true,
     allowNetwork,
     redirectUri:`${allowedOrigin}/oauth/google/callback`,
     ...del,
     ...getGoogleOAuthStatusMasked(db)
    });
    return;
   }

   if(method==='POST'&&pathname==='/api/auth/google/start'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Google OAuth sign-in requires live network mode.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    if(rawBody&&String(rawBody.clientId||'').trim()){
     const parsed=googleOAuthConfigSchema.parse(rawBody);
     saveGoogleOAuthConfig(db,parsed);
    }
    const cfg=getGoogleOAuthConfigRaw(db);
    if(!cfg?.clientId){
     sendJson(res,400,{error:'Save a Google OAuth Desktop/Web Client ID first.'});
     return;
    }
    pruneOAuthStates();
    const {codeVerifier,codeChallenge}=createPkcePair();
    const state=createOAuthState();
    const redirectUri=`${allowedOrigin}/oauth/google/callback`;
    const scopes=cfg.scopes?.length?cfg.scopes:GOOGLE_SEO_SCOPES;
    pendingOAuthStates.set(state,{
     codeVerifier,
     redirectUri,
     clientId:cfg.clientId,
     clientSecret:cfg.clientSecret,
     scopes,
     createdAt:Date.now()
    });
    const authUrl=buildGoogleAuthUrl({
     clientId:cfg.clientId,
     redirectUri,
     state,
     codeChallenge,
     scopes
    });
    sendJson(res,200,{ok:true,authUrl,state,redirectUri});
    return;
   }

   if(method==='GET'&&pathname==='/oauth/google/callback'){
    const escOAuth=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const renderOAuthHtml=(titleText,bodyText,okFlag)=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escOAuth(titleText)}</title>${okFlag?'<meta http-equiv="refresh" content="2;url=/?tab=traffic">':''}<style>body{font-family:system-ui,-apple-system,sans-serif;background:#0b101b;color:#e5e7eb;display:grid;place-items:center;min-height:100vh;margin:0}main{max-width:480px;padding:28px;border:1px solid #263148;border-radius:14px;background:#111827}h1{margin:0 0 10px;font-size:18px;color:${okFlag?'#34d399':'#f87171'}}p{margin:0 0 18px;line-height:1.5;color:#cbd5e1;font-size:14px}a{display:inline-block;padding:10px 16px;border-radius:8px;background:#10b981;color:#052e16;font-weight:700;text-decoration:none;font-size:13px}</style></head><body><main><h1>${escOAuth(titleText)}</h1><p>${escOAuth(bodyText)}</p><a href="/?tab=traffic">Return to Reproleaf Workbench</a></main></body></html>`;
    const sendOAuthHtml=(statusCode,titleText,bodyText,okFlag)=>{
     res.writeHead(statusCode,{
      'Content-Type':'text/html; charset=utf-8',
      'Content-Security-Policy':htmlCsp
     });
     res.end(renderOAuthHtml(titleText,bodyText,okFlag));
    };
    const state=String(sp.get('state')||'').trim();
    const oauthErr=String(sp.get('error')||'').trim();
    if(oauthErr){
     if(state)pendingOAuthStates.delete(state);
     sendOAuthHtml(400,'Google OAuth Cancelled',`Google returned: ${oauthErr}. Close this tab or return to Reproleaf Workbench.`,false);
     return;
    }
    const code=String(sp.get('code')||'').trim();
    pruneOAuthStates();
    const entry=state?pendingOAuthStates.get(state):null;
    if(state)pendingOAuthStates.delete(state);
    if(!entry||!code){
     sendOAuthHtml(400,'Invalid OAuth Callback','Missing or expired OAuth state/code. Restart Google connection from Reproleaf Traffic tab.',false);
     return;
    }
    try{
     const tokens=await exchangeGoogleAuthCode({
      code,
      clientId:entry.clientId,
      clientSecret:entry.clientSecret,
      redirectUri:entry.redirectUri,
      codeVerifier:entry.codeVerifier
     },{
      ...(fetchImpl?{fetchImpl}:{}),
      ...(lookupAll?{lookupAll}:{})
     });
     saveGoogleOAuthToken(db,tokens);
     sendOAuthHtml(200,'Google Account Connected','Search Console & GA4 OAuth tokens saved in local SQLite vault. Redirecting back to Reproleaf Workbench...',true);
    }catch(err){
     sendOAuthHtml(502,'Google OAuth Exchange Failed',String(err?.message||'Failed to exchange OAuth code.'),false);
    }
    return;
   }

   if(method==='GET'&&pathname==='/api/intel/providers'){
    sendJson(res,200,{ok:true,allowNetwork,...listWorkspaceIntegrationsMasked(db)});
    return;
   }

   if(method==='POST'&&pathname==='/api/intel/providers'){
    const rawBody=await readJsonBody(req);
    const parsed=providerSaveSchema.parse(rawBody);
    saveWorkspaceIntegration(db,parsed.provider,parsed);
    sendJson(res,200,{ok:true,savedProvider:parsed.provider,...listWorkspaceIntegrationsMasked(db)});
    return;
   }

   const intelDelMatch=pathname.match(/^\/api\/intel\/providers\/([a-z0-9-]+)$/);
   if(method==='DELETE'&&intelDelMatch){
    const providerId=intelDelMatch[1];
    if(!INTEL_PROVIDER_IDS.includes(providerId)){
     sendJson(res,404,{error:`Unknown provider "${providerId}".`});
     return;
    }
    const del=deleteWorkspaceIntegration(db,providerId);
    sendJson(res,200,{ok:true,deletedProvider:providerId,deleted:del.deleted,...listWorkspaceIntegrationsMasked(db)});
    return;
   }

   if(method==='GET'&&pathname==='/api/intel/site-explorer/status'){
    const creds=resolveManagedCredentials(db);
    const budget=getBudgetSettings(db);
    const spend=getMonthlyApiSpend(db,'dataforseo');
    const remainingUsd=Math.max(0,Number((budget.monthlyCapUsd-spend.spentUsd).toFixed(4)));
    sendJson(res,200,{
     ok:true,
     allowNetwork,
     configuredProviders:{
      dataforseo:Boolean(creds.dataforseo?.login&&creds.dataforseo?.password),
      openpagerank:Boolean(creds.openpagerank?.apiKey)
     },
     budget:{
      ...budget,
      monthlySpentUsd:spend.spentUsd,
      remainingUsd,
      callsCount:spend.callsCount,
      monthKey:spend.monthKey
     },
     recentCachedDomains:listCachedSiteExplorerDomains(db,20)
    });
    return;
   }

   if(method==='POST'&&pathname==='/api/intel/budget'){
    const rawBody=await readJsonBody(req);
    const parsed=budgetUpdateSchema.parse(rawBody);
    const savedBudget=saveBudgetSettings(db,parsed);
    const creds=resolveManagedCredentials(db);
    const spend=getMonthlyApiSpend(db,'dataforseo');
    const remainingUsd=Math.max(0,Number((savedBudget.monthlyCapUsd-spend.spentUsd).toFixed(4)));
    sendJson(res,200,{
     ok:true,
     allowNetwork,
     configuredProviders:{
      dataforseo:Boolean(creds.dataforseo?.login&&creds.dataforseo?.password),
      openpagerank:Boolean(creds.openpagerank?.apiKey)
     },
     budget:{
      ...savedBudget,
      monthlySpentUsd:spend.spentUsd,
      remainingUsd,
      callsCount:spend.callsCount,
      monthKey:spend.monthKey
     },
     recentCachedDomains:listCachedSiteExplorerDomains(db,20)
    });
    return;
   }

   if(method==='POST'&&pathname==='/api/intel/site-explorer'){
    const rawBody=await readJsonBody(req);
    const creds=resolveManagedCredentials(db);
    try{
     const out=await runSiteExplorer(rawBody,{
      db,
      credentials:creds,
      allowNetwork,
      ...(fetchImpl?{fetchImpl}:{}),
      ...(lookupAll?{lookupAll}:{})
     });
     if(!allowNetwork&&out.cache.hits===0&&out.sourcesUsed.length===0){
      sendJson(res,403,{error:'Live Site Explorer requires --allow-network unless a cached domain snapshot exists.'});
      return;
     }
     sendJson(res,200,{
      ...out,
      recentCachedDomains:listCachedSiteExplorerDomains(db,20)
     });
    }catch(err){
     if(err instanceof z.ZodError)throw err;
     sendJson(res,400,{error:String(err?.message||'Site Explorer lookup failed.')});
    }
    return;
   }

   if(method==='POST'&&pathname==='/api/intel/live-search'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live search requires --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    const creds=resolveManagedCredentials(db);
    try{
     const out=await runLiveSearch(rawBody,{
      credentials:creds,
      db,
      ...(fetchImpl?{fetchImpl}:{}),
      ...(waitImpl?{waitImpl}:{})
     });
     sendJson(res,200,out);
    }catch(err){
     if(err instanceof z.ZodError)throw err;
     sendJson(res,400,{error:String(err?.message||'Live search failed.')});
    }
    return;
   }

   if(method==='POST'&&pathname==='/api/intel/domain'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Open domain intelligence requires --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    const creds=resolveManagedCredentials(db);
    try{
     const out=await runDomainOpenIntel(rawBody,{
      credentials:creds,
      ...(fetchImpl?{fetchImpl}:{}),
      ...(lookupAll?{lookupAll}:{})
     });
     sendJson(res,200,out);
    }catch(err){
     if(err instanceof z.ZodError)throw err;
     sendJson(res,400,{error:String(err?.message||'Domain intelligence lookup failed.')});
    }
    return;
   }

   if(method==='POST'&&pathname==='/api/intel/bot-parity'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live AI-crawler parity diff requires --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    try{
     const out=await runBotParityDiff(rawBody,{
      ...(fetchImpl?{fetchImpl}:{}),
      ...(lookupAll?{lookupAll}:{})
     });
     sendJson(res,200,out);
    }catch(err){
     if(err instanceof z.ZodError)throw err;
     sendJson(res,400,{error:String(err?.message||'AI-crawler parity check failed.')});
    }
    return;
   }

   if(method==='POST'&&pathname==='/api/intel/infra'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Infrastructure DNS/RDAP/CT audit requires --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    try{
     const out=await runInfraAudit(rawBody,{
      ...(fetchImpl?{fetchImpl}:{}),
      ...(lookupAll?{lookupAll}:{}),
      ...(dnsImpl?{dnsImpl}:{})
     });
     sendJson(res,200,out);
    }catch(err){
     if(err instanceof z.ZodError)throw err;
     sendJson(res,400,{error:String(err?.message||'Infrastructure audit failed.')});
    }
    return;
   }

   if(method==='POST'&&pathname==='/api/intel/keywords-volumes'){
    if(!allowNetwork){
     sendJson(res,403,{error:'Live keyword volumes require --allow-network.'});
     return;
    }
    const rawBody=await readJsonBody(req);
    const creds=resolveManagedCredentials(db);
    try{
     const out=await runKeywordVolumesByok(rawBody,{
      credentials:creds,
      db,
      ...(fetchImpl?{fetchImpl}:{})
     });
     sendJson(res,200,out);
    }catch(err){
     if(err instanceof z.ZodError)throw err;
     sendJson(res,400,{error:String(err?.message||'Keyword volumes lookup failed.')});
    }
    return;
   }

   sendJson(res,404,{error:'Not found'});
  }catch(err){
   if(err instanceof z.ZodError){
    sendJson(res,400,{error:err.issues.map(i=>i.message).join('; ')});
    return;
   }
   const code=Number.isInteger(err?.statusCode)?err.statusCode:500;
   sendJson(res,code,{error:err?.message||'Internal UI server error'});
  }
 });

 try{
  await new Promise((resolve,reject)=>{
   const onError=err=>reject(err);
   server.once('error',onError);
   server.listen(port,'127.0.0.1',()=>{
    server.off('error',onError);
    resolve();
   });
  });
 }catch(err){
  try{db.close();}catch{}
  throw err;
 }
 boundPort=server.address().port;
 if(allowNetwork){
  watchTicker=setInterval(()=>{
   if(isClosed)return;
   const now=Date.now();
   for(const m of listWatchMonitors(db)){
    if(!m.enabled||runningMonitors.has(m.id))continue;
    const lastMs=m.lastRunAt?Date.parse(m.lastRunAt):0;
    if(!lastMs||(now-lastMs)>=m.intervalMinutes*60000){
     executeWatchMonitor(m.id).catch(()=>{});
    }
   }
  },60000);
  watchTicker.unref();
 }

 return {
  origin:`http://127.0.0.1:${boundPort}`,
  port:boundPort,
  dbPath,
  async close(){
   isClosed=true;
   if(watchTicker){
    clearInterval(watchTicker);
    watchTicker=null;
   }
   for(const client of sseClients){
    try{client.end();}catch{}
   }
   sseClients.clear();
   server.closeAllConnections?.();
   await new Promise(resolve=>server.close(resolve));
   if(activeAuditPromise){
    try{await activeAuditPromise;}catch{}
   }
   if(activeWatchPromises.size>0){
    await Promise.allSettled([...activeWatchPromises]);
   }
   try{db.close();}catch{}
  }
 };
}
