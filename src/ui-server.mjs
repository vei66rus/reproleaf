import http from 'node:http';
import {z} from 'zod';
import {
 finalizeCrawlSnapshot,
 getSnapshot,
 getSnapshotGraphData,
 getSnapshotOverview,
 getSnapshotPageDetail,
 listSnapshots,
 openWorkspaceDb,
 querySnapshotFindings,
 querySnapshotPages,
 saveCrawlSnapshot,
 updateFindingStatus
} from './workspace-store.mjs';
import {diffCrawlSnapshots} from './crawl-diff.mjs';
import {exportCrawlReport} from './crawl-report.mjs';
import {buildAllPatchesFromCrawl} from './patch-generators.mjs';
import {auditFieldCwv} from './psi-connector.mjs';
import {runSiteAudit} from './site-audit.mjs';
import {renderUiHtml,uiClientScript} from './ui-client.mjs';
import {version} from './version.mjs';

const startAuditBodySchema=z.object({
 startUrl:z.string().url().max(2048),
 maxPages:z.number().int().min(1).max(25000).default(100),
 maxDepth:z.number().int().min(0).max(10).default(3),
 concurrency:z.number().int().min(1).max(12).default(4),
 checkOutlinks:z.boolean().default(false)
}).strict();

const updateFindingBodySchema=z.object({
 status:z.enum(['open','in_progress','fixed','ignored'])
}).strict();

const psiCheckBodySchema=z.object({
 url:z.string().url().max(2048),
 strategy:z.enum(['mobile','desktop']).default('mobile')
}).strict();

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
   const err=Error('Request payload exceeds 64 KiB limit.');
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
  pages
 };
}

export async function startUiServer({port=4179,dir=process.cwd(),allowNetwork=false,fetchImpl,lookupAll,waitImpl}={}){
 const {db,dbPath}=await openWorkspaceDb(dir);
 const sseClients=new Set();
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

 return {
  origin:`http://127.0.0.1:${boundPort}`,
  port:boundPort,
  dbPath,
  async close(){
   isClosed=true;
   for(const client of sseClients){
    try{client.end();}catch{}
   }
   sseClients.clear();
   server.closeAllConnections?.();
   await new Promise(resolve=>server.close(resolve));
   if(activeAuditPromise){
    try{await activeAuditPromise;}catch{}
   }
   try{db.close();}catch{}
  }
 };
}
