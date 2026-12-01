import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {z} from 'zod';
import {
 createWatchMonitor,
 deleteWatchMonitor,
 finalizeCrawlSnapshot,
 getLatestWatchRun,
 getSnapshot,
 getSnapshotArchitecture,
 getSnapshotGraphData,
 getSnapshotOverview,
 getSnapshotPageDetail,
 getWatchMonitor,
 listProjects,
 listSnapshots,
 listWatchMonitors,
 listWatchRuns,
 openWorkspaceDb,
 querySnapshotFindings,
 querySnapshotPages,
 recordWatchRun,
 saveCrawlSnapshot,
 updateFindingStatus,
 updateWatchMonitor
} from './workspace-store.mjs';
import {analyzeAccessLogs} from './access-log-analyzer.mjs';
import {diffCrawlSnapshots,watchSiteTemplates} from './crawl-diff.mjs';
import {exportCrawlReport} from './crawl-report.mjs';
import {renderExecutiveClientReport} from './executive-report.mjs';
import {assertSafePublicUrl} from './network-guard.mjs';
import {buildAllPatchesFromCrawl} from './patch-generators.mjs';
import {auditFieldCwv} from './psi-connector.mjs';
import {runSiteAudit} from './site-audit.mjs';
import {
 buildStudioApiCatalog,
 runBulkRedirectAuditStudio,
 runKeywordResearchStudio,
 runLiveCompetitorGapStudio
} from './studio-workflows.mjs';
import {renderUiHtml,uiClientScript} from './ui-client.mjs';
import {version} from './version.mjs';
import {diffWatchRuns,sendWatchAlert,validateAlertDestination} from './watch-monitor.mjs';
import {auditWebmasterCsv} from './webmaster-csv-audit.mjs';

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
 alertChannel:z.enum(['none','webhook','slack','telegram']).default('none'),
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
 alertChannel:z.enum(['none','webhook','slack','telegram']).optional(),
 alertTarget:z.string().max(2048).optional(),
 enabled:z.boolean().optional()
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

export async function startUiServer({port=4179,dir=process.cwd(),allowNetwork=false,fetchImpl,lookupAll,waitImpl}={}){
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
   if(method==='POST'||method==='PATCH'||method==='PUT'||method==='DELETE'){
    if(String(req.headers['x-reproleaf-ui']||'')!=='1'){
     sendJson(res,403,{error:'Missing required X-Reproleaf-UI header.'});
     return;
    }
    const reqOrigin=req.headers.origin;
    if(reqOrigin!==undefined&&reqOrigin!==allowedOrigin){
     sendJson(res,403,{error:'Cross-origin mutation rejected.'});
     return;
    }
   }

   let parsedUrl;
   try{
    parsedUrl=new URL(req.url||'/',allowedOrigin);
   }catch{
    sendJson(res,400,{error:'Malformed request URL.'});
    return;
   }
   const pathname=parsedUrl.pathname;
   const sp=parsedUrl.searchParams;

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
    const html=renderExecutiveClientReport({
     overview,
     snapshot:snap,
     architecture:arch,
     trend:matchedProj?.trend||[],
     options:{
      clientName:String(sp.get('client')||'').slice(0,120),
      agencyName:String(sp.get('agency')||'').slice(0,120),
      preparedFor:String(sp.get('preparedFor')||'').slice(0,120),
      notes:String(sp.get('notes')||'').slice(0,500)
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
    try{
     const cwv=await auditFieldCwv({
      url:parsed.url,
      strategy:parsed.strategy,
      allowNetwork:true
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
