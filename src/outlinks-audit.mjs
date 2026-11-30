import {z} from 'zod';
import {assertSafePublicUrl,NetworkGuardError} from './network-guard.mjs';

const externalLinkItemSchema=z.object({
 url:z.string().min(1),
 anchor:z.string().default(''),
 rel:z.string().default('')
}).passthrough();

const sourcePageSchema=z.object({
 url:z.string().min(1),
 externalLinks:z.array(externalLinkItemSchema).default([])
}).passthrough();

export const outlinksAuditSchema=z.object({
 allowNetwork:z.literal(true),
 pages:z.array(sourcePageSchema).optional(),
 urls:z.array(z.string().url().max(2048)).optional(),
 maxUniqueUrls:z.number().int().min(1).max(5000).default(200),
 concurrency:z.number().int().min(1).max(12).default(6),
 perHostDelayMs:z.number().int().min(0).max(10000).default(300),
 maxRedirects:z.number().int().min(0).max(10).default(5),
 timeoutMs:z.number().int().min(500).max(30000).default(10000),
 userAgent:z.string().min(1).max(120).default('ReproleafBot/1.0 (+https://github.com/vei66rus/reproleaf)')
}).strict();

const redirectStatuses=new Set([301,302,303,307,308]);
const headRetryStatuses=new Set([400,403,405,501]);
const privateIpCodes=new Set(['blocked_private_ip','blocked_hostname','blocked_protocol','blocked_credentials','invalid_url']);
const redirectErrorCodes=new Set(['redirect_loop','too_many_redirects','missing_redirect_location']);

function normalizeHttpUrl(rawUrl){
 try{
  const parsed=new URL(String(rawUrl||'').trim());
  if(parsed.protocol!=='http:'&&parsed.protocol!=='https:')return null;
  parsed.hash='';
  return {href:parsed.href,host:parsed.hostname.toLowerCase()};
 }catch{
  return null;
 }
}

export function extractUniqueExternalLinks(pages=[],urls=[]){
 const map=new Map();
 const addTarget=(rawUrl,source)=>{
  const norm=normalizeHttpUrl(rawUrl);
  if(!norm)return;
  if(!map.has(norm.href)){
   map.set(norm.href,{url:norm.href,host:norm.host,sources:[],sourceCount:0});
  }
  const entry=map.get(norm.href);
  if(source){
   entry.sourceCount+=1;
   if(entry.sources.length<50){
    const duplicateSource=entry.sources.some(s=>s.fromUrl===source.fromUrl&&s.anchor===source.anchor);
    if(!duplicateSource)entry.sources.push(source);
   }
  }
 };

 for(const page of pages||[]){
  const fromUrl=String(page?.url||'');
  for(const link of page?.externalLinks||[]){
   addTarget(link?.url,{
    fromUrl,
    anchor:String(link?.anchor||'').slice(0,200),
    rel:String(link?.rel||'').slice(0,100)
   });
  }
 }
 for(const rawUrl of urls||[]){
  addTarget(rawUrl,null);
 }

 return [...map.values()];
}

async function cancelBodyQuietly(res){
 try{
  await res?.body?.cancel();
 }catch{}
}

function classifyNetworkError(target,err){
 const code=err instanceof NetworkGuardError?err.code:'fetch_failed';
 if(privateIpCodes.has(code)){
  return {
   url:target.url,
   finalUrl:target.url,
   host:target.host,
   status:0,
   category:'blocked_private_ip',
   methodUsed:null,
   redirected:false,
   redirectChain:[],
   ttfbMs:0,
   errorCode:code,
   error:err.message,
   sources:target.sources,
   sourceCount:target.sourceCount
  };
 }
 if(redirectErrorCodes.has(code)){
  return {
   url:target.url,
   finalUrl:target.url,
   host:target.host,
   status:0,
   category:'redirect_error',
   methodUsed:null,
   redirected:false,
   redirectChain:[],
   ttfbMs:0,
   errorCode:code,
   error:err.message,
   sources:target.sources,
   sourceCount:target.sourceCount
  };
 }
 return {
  url:target.url,
  finalUrl:target.url,
  host:target.host,
  status:0,
  category:'network_error',
  methodUsed:null,
  redirected:false,
  redirectChain:[],
  ttfbMs:0,
  errorCode:code,
  error:err.message,
  sources:target.sources,
  sourceCount:target.sourceCount
 };
}

function classifyHttpProbe(target,probe){
 const status=probe.status;
 let category='ok';
 if(status===403||status===429){
  category='restricted';
 }else if(status>=400&&status<500){
  category='broken_4xx';
 }else if(status>=500){
  category='broken_5xx';
 }
 return {
  url:target.url,
  finalUrl:probe.finalUrl,
  host:target.host,
  status,
  category,
  methodUsed:probe.methodUsed,
  redirected:probe.redirectChain.length>0,
  redirectChain:probe.redirectChain,
  ttfbMs:probe.ttfbMs,
  errorCode:null,
  error:null,
  sources:target.sources,
  sourceCount:target.sourceCount
 };
}

function toFinding(item){
 const donorText=item.sourceCount>0?` linked from ${item.sourceCount} page(s)`:'';
 if(item.category==='broken_4xx'){
  return {
   code:'OUTBOUND_BROKEN_4XX',
   severity:'error',
   url:item.url,
   status:item.status,
   donors:item.sources.map(s=>s.fromUrl),
   message:`Broken outbound link HTTP ${item.status} at ${item.url}${donorText}.`,
   recommendation:'Remove, update, or replace this dead outbound reference.'
  };
 }
 if(item.category==='broken_5xx'){
  return {
   code:'OUTBOUND_BROKEN_5XX',
   severity:'warning',
   url:item.url,
   status:item.status,
   donors:item.sources.map(s=>s.fromUrl),
   message:`Outbound destination returned HTTP ${item.status} at ${item.url}${donorText}.`,
   recommendation:'Verify destination server availability or replace with a reliable source.'
  };
 }
 if(item.category==='restricted'){
  return {
   code:'OUTBOUND_RESTRICTED_WAF',
   severity:'info',
   url:item.url,
   status:item.status,
   donors:item.sources.map(s=>s.fromUrl),
   message:`Outbound URL returned HTTP ${item.status} (bot protection or rate limit) at ${item.url}.`
  };
 }
 if(item.category==='blocked_private_ip'){
  return {
   code:'OUTBOUND_PRIVATE_IP_LINK',
   severity:'warning',
   url:item.url,
   status:0,
   donors:item.sources.map(s=>s.fromUrl),
   message:`Outbound link points to a private, local, or reserved address (${item.errorCode}): ${item.url}.`,
   recommendation:'Remove internal/private links exposed in public HTML.'
  };
 }
 if(item.category==='redirect_error'){
  return {
   code:'OUTBOUND_REDIRECT_ERROR',
   severity:'error',
   url:item.url,
   status:0,
   donors:item.sources.map(s=>s.fromUrl),
   message:`Outbound redirect chain failed (${item.errorCode}) for ${item.url}: ${item.error}`,
   recommendation:'Update the outbound link directly to a valid canonical target.'
  };
 }
 if(item.category==='network_error'){
  return {
   code:'OUTBOUND_NETWORK_ERROR',
   severity:'error',
   url:item.url,
   status:0,
   donors:item.sources.map(s=>s.fromUrl),
   message:`Outbound link failed (${item.errorCode}) for ${item.url}: ${item.error}`,
   recommendation:'Check domain DNS/TLS health or replace the dead external reference.'
  };
 }
 return null;
}

export async function auditOutboundLinks(rawInput,{fetchImpl=fetch,lookupAll,waitImpl=ms=>new Promise(r=>setTimeout(r,ms)),onProgress=null}={}){
 const input=outlinksAuditSchema.parse(rawInput);
 if(!input.pages&&!input.urls){
  throw Error('Provide either pages or urls to auditOutboundLinks.');
 }
 const uniqueTargets=extractUniqueExternalLinks(input.pages||[],input.urls||[]);
 const targets=uniqueTargets.slice(0,input.maxUniqueUrls);
 const truncatedCount=Math.max(0,uniqueTargets.length-targets.length);

 const hostNextAllowedAt=new Map();
 const waitForHostSlot=async host=>{
  if(input.perHostDelayMs<=0)return;
  const now=Date.now();
  const prev=hostNextAllowedAt.get(host)||0;
  const scheduled=Math.max(now,prev);
  hostNextAllowedAt.set(host,scheduled+input.perHostDelayMs);
  const waitMs=scheduled-now;
  if(waitMs>0)await waitImpl(waitMs);
 };

 async function probeUrl(startUrl,method){
  let currentUrl=(await assertSafePublicUrl(startUrl,{lookupAll})).href;
  const redirectChain=[];
  const visited=new Set([currentUrl]);
  const startedAt=performance.now();

  for(let hop=0;hop<=input.maxRedirects;hop+=1){
   const currentHost=new URL(currentUrl).hostname.toLowerCase();
   await waitForHostSlot(currentHost);
   const res=await fetchImpl(currentUrl,{
    method,
    redirect:'manual',
    signal:AbortSignal.timeout(input.timeoutMs),
    headers:{
     'user-agent':input.userAgent,
     accept:'text/html,application/xhtml+xml,*/*;q=0.8'
    }
   });
   const status=res.status;
   const location=res.headers?.get('location');
   await cancelBodyQuietly(res);

   if(redirectStatuses.has(status)){
    if(!location){
     throw new NetworkGuardError(`HTTP ${status} at ${currentUrl} missing Location header`,'missing_redirect_location');
    }
    const nextUrlObj=new URL(location,currentUrl);
    await assertSafePublicUrl(nextUrlObj.href,{lookupAll});
    redirectChain.push({url:currentUrl,status,location:nextUrlObj.href});
    if(visited.has(nextUrlObj.href)){
     throw new NetworkGuardError(`Redirect loop detected at ${nextUrlObj.href}`,'redirect_loop');
    }
    visited.add(nextUrlObj.href);
    currentUrl=nextUrlObj.href;
    continue;
   }

   return {
    status,
    finalUrl:currentUrl,
    redirectChain,
    methodUsed:method,
    ttfbMs:Math.round(performance.now()-startedAt)
   };
  }

  throw new NetworkGuardError(`Too many redirects (>${input.maxRedirects}) starting from ${startUrl}`,'too_many_redirects');
 }

 async function checkTarget(target){
  try{
   let probe=await probeUrl(target.url,'HEAD');
   if(headRetryStatuses.has(probe.status)){
    probe=await probeUrl(target.url,'GET');
   }
   return classifyHttpProbe(target,probe);
  }catch(err){
   return classifyNetworkError(target,err);
  }
 }

 const results=new Array(targets.length);
 let cursor=0;
 let checkedCount=0;
 let brokenSoFar=0;

 async function runWorker(){
  while(true){
   const idx=cursor++;
   if(idx>=targets.length)return;
   const res=await checkTarget(targets[idx]);
   results[idx]=res;
   checkedCount+=1;
   if(res.category==='broken_4xx'||res.category==='network_error'||res.category==='redirect_error'){
    brokenSoFar+=1;
   }
   if(typeof onProgress==='function'){
    await onProgress({checked:checkedCount,total:targets.length,broken:brokenSoFar});
   }
  }
 }

 const workerCount=Math.min(input.concurrency,targets.length);
 await Promise.all(Array.from({length:workerCount},()=>runWorker()));

 const summary={
  totalUniqueExternal:uniqueTargets.length,
  checkedCount:results.length,
  truncatedCount,
  okCount:results.filter(r=>r.category==='ok').length,
  redirectedCount:results.filter(r=>r.category==='ok'&&r.redirected).length,
  restrictedCount:results.filter(r=>r.category==='restricted').length,
  broken4xxCount:results.filter(r=>r.category==='broken_4xx').length,
  broken5xxCount:results.filter(r=>r.category==='broken_5xx').length,
  networkErrorCount:results.filter(r=>r.category==='network_error').length,
  redirectErrorCount:results.filter(r=>r.category==='redirect_error').length,
  blockedPrivateIpCount:results.filter(r=>r.category==='blocked_private_ip').length
 };

 const brokenPriority=new Map([
  ['broken_4xx',0],
  ['network_error',1],
  ['redirect_error',2],
  ['broken_5xx',3]
 ]);
 const brokenLinks=results
  .filter(r=>brokenPriority.has(r.category))
  .sort((a,b)=>(brokenPriority.get(a.category)??9)-(brokenPriority.get(b.category)??9));

 const findings=results.map(toFinding).filter(Boolean);
 const ok=summary.broken4xxCount===0&&summary.networkErrorCount===0&&summary.redirectErrorCount===0;

 return {
  ok,
  summary,
  results,
  brokenLinks,
  findings
 };
}
