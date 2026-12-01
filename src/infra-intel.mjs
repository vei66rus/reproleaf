import dnsPromises from 'node:dns/promises';
import {z} from 'zod';
import {assertSafePublicUrl,readStreamWithLimit} from './network-guard.mjs';

const DOMAIN_RE=/^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const RESERVED_DOMAIN_RE=/^(?:localhost|.*\.(?:local|internal|localhost|localdomain))$/i;
const SHADOW_PREFIX_RE=/^(staging|stage|dev|beta|test|qa|old|legacy|preview|sandbox|internal|admin|wip|demo)([-.]|$)/i;
const MAX_INFRA_BODY_BYTES=2097152;

export const infraAuditSchema=z.object({
 domain:z.string().trim().min(3).max(255),
 includeSubdomains:z.boolean().default(true),
 includeRdap:z.boolean().default(true),
 maxSubdomains:z.number().int().min(5).max(100).default(40)
}).strict();

export function normalizeAuditDomain(raw){
 let clean=String(raw||'').trim();
 if(clean.includes('://')){
  try{clean=new URL(clean).hostname;}catch{}
 }
 clean=clean.split('/')[0].split(':')[0].replace(/^www\./i,'').toLowerCase().trim();
 if(!DOMAIN_RE.test(clean)||RESERVED_DOMAIN_RE.test(clean)){
  throw Error(`Invalid public domain "${String(raw||'').slice(0,80)}".`);
 }
 return clean;
}

async function fetchSafeText(startUrl,timeoutMs,acceptHeader,{fetchImpl=fetch,lookupAll,maxHops=3}={}){
 let currUrl=startUrl;
 for(let hop=0;hop<=maxHops;hop++){
  await assertSafePublicUrl(currUrl,{lookupAll});
  const res=await fetchImpl(currUrl,{
   method:'GET',
   headers:{
    'User-Agent':'ReproleafInfraAudit/3.0',
    Accept:acceptHeader
   },
   redirect:'manual',
   signal:AbortSignal.timeout(timeoutMs)
  });
  const status=Number(res.status||0);
  const loc=res.headers?.get?.('location')||'';
  if(status>=300&&status<400&&loc){
   await res.body?.cancel();
   if(hop===maxHops)throw Error('Too many redirects.');
   const resolved=new URL(loc,currUrl);
   if(resolved.protocol!=='http:'&&resolved.protocol!=='https:'){
    throw Error(`Unsafe redirect protocol: ${resolved.protocol}`);
   }
   currUrl=resolved.toString();
   continue;
  }
  const contentLength=Number(res.headers?.get?.('content-length'));
  if(Number.isFinite(contentLength)&&contentLength>MAX_INFRA_BODY_BYTES){
   await res.body?.cancel();
   throw Error(`Response exceeded ${MAX_INFRA_BODY_BYTES} bytes limit.`);
  }
  const buf=await readStreamWithLimit(res,MAX_INFRA_BODY_BYTES);
  const text=buf.toString('utf8');
  return {status,finalUrl:currUrl,headers:res.headers,text};
 }
 throw Error('Redirect resolution failed.');
}

async function safeDns(fn){
 try{
  const out=await fn();
  return Array.isArray(out)?out:[];
 }catch{
  return [];
 }
}

export async function runInfraAudit(rawInput,{fetchImpl=fetch,lookupAll,dnsImpl=dnsPromises}={}){
 const input=infraAuditSchema.parse(rawInput);
 const domain=normalizeAuditDomain(input.domain);

 const [txtRaw,dmarcRaw,mxRaw,caaRaw,nsRaw]=await Promise.all([
  safeDns(()=>dnsImpl.resolveTxt(domain)),
  safeDns(()=>dnsImpl.resolveTxt(`_dmarc.${domain}`)),
  safeDns(()=>dnsImpl.resolveMx(domain)),
  safeDns(()=>dnsImpl.resolveCaa(domain)),
  safeDns(()=>dnsImpl.resolveNs(domain))
 ]);

 const txtRecords=txtRaw.map(parts=>Array.isArray(parts)?parts.join(''):String(parts||''));
 const dmarcRecords=dmarcRaw.map(parts=>Array.isArray(parts)?parts.join(''):String(parts||''));
 const spfRecord=txtRecords.find(t=>/^v=spf1\b/i.test(t.trim()))||'';
 const dmarcRecord=dmarcRecords.find(t=>/^v=dmarc1\b/i.test(t.trim()))||'';
 const dmarcPolicyMatch=dmarcRecord.match(/\bp=([a-z]+)/i);
 const dmarcPolicy=dmarcPolicyMatch?dmarcPolicyMatch[1].toLowerCase():'missing';

 let headersSummary={
  status:0,
  finalUrl:`https://${domain}/`,
  http3Supported:false,
  altSvc:'',
  hsts:false,
  csp:false,
  xContentTypeOptions:false,
  xFrameOptions:false,
  referrerPolicy:'',
  server:'',
  error:null
 };
 try{
  const headRes=await fetchSafeText(`https://${domain}/`,8000,'text/html,*/*;q=0.8',{fetchImpl,lookupAll,maxHops:3});
  const h=headRes.headers;
  const altSvc=String(h?.get?.('alt-svc')||'');
  headersSummary={
   status:headRes.status,
   finalUrl:headRes.finalUrl,
   http3Supported:/\bh3\b|\bh3-/i.test(altSvc),
   altSvc,
   hsts:Boolean(h?.get?.('strict-transport-security')),
   csp:Boolean(h?.get?.('content-security-policy')),
   xContentTypeOptions:String(h?.get?.('x-content-type-options')||'').toLowerCase().includes('nosniff'),
   xFrameOptions:Boolean(h?.get?.('x-frame-options')),
   referrerPolicy:String(h?.get?.('referrer-policy')||''),
   server:String(h?.get?.('server')||''),
   error:null
  };
 }catch(err){
  headersSummary.error=String(err?.message||'HTTPS header check failed.');
 }

 let rdap={
  status:'skipped',
  registrar:'',
  createdAt:'',
  expiresAt:'',
  daysUntilExpiry:null,
  statuses:[],
  error:null
 };
 if(input.includeRdap){
  try{
   const rdapRes=await fetchSafeText(`https://rdap.org/domain/${encodeURIComponent(domain)}`,9000,'application/rdap+json,application/json',{fetchImpl,lookupAll,maxHops:2});
   if(rdapRes.status>=200&&rdapRes.status<300){
    const json=JSON.parse(rdapRes.text||'{}');
    const events=Array.isArray(json?.events)?json.events:[];
    const regEv=events.find(e=>e?.eventAction==='registration');
    const expEv=events.find(e=>e?.eventAction==='expiration');
    const expIso=String(expEv?.eventDate||'');
    const expMs=expIso?Date.parse(expIso):NaN;
    const daysUntilExpiry=Number.isFinite(expMs)?Math.ceil((expMs-Date.now())/86400000):null;
    let registrar='';
    const entities=Array.isArray(json?.entities)?json.entities:[];
    const regEnt=entities.find(e=>Array.isArray(e?.roles)&&e.roles.includes('registrar'));
    const vcardFn=Array.isArray(regEnt?.vcardArray?.[1])?regEnt.vcardArray[1].find(item=>item?.[0]==='fn'):null;
    if(vcardFn&&vcardFn[3])registrar=String(vcardFn[3]);
    rdap={
     status:'ok',
     registrar,
     createdAt:String(regEv?.eventDate||''),
     expiresAt:expIso,
     daysUntilExpiry,
     statuses:Array.isArray(json?.status)?json.status.map(String):[],
     error:null
    };
   }else{
    rdap.status='unavailable';
    rdap.error=`RDAP returned HTTP ${rdapRes.status}`;
   }
  }catch(err){
   rdap.status='unavailable';
   rdap.error=String(err?.message||'RDAP lookup failed.');
  }
 }

 let ct={
  status:'skipped',
  totalSubdomains:0,
  shadowRiskCount:0,
  subdomains:[],
  error:null
 };
 if(input.includeSubdomains){
  try{
   const ctUrl=`https://crt.sh/?q=${encodeURIComponent('%.'+domain)}&output=json`;
   const ctRes=await fetchSafeText(ctUrl,12000,'application/json',{fetchImpl,lookupAll,maxHops:1});
   if(ctRes.status>=200&&ctRes.status<300){
    const rows=JSON.parse(ctRes.text||'[]');
    const hostSet=new Set();
    for(const row of (Array.isArray(rows)?rows:[])){
     const lines=String(row?.name_value||row?.common_name||'').split(/[\r\n]+/);
     for(const rawHost of lines){
      const h=rawHost.trim().toLowerCase().replace(/^\*\./,'');
      if(!h||h===domain||!h.endsWith('.'+domain))continue;
      if(DOMAIN_RE.test(h))hostSet.add(h);
     }
    }
    const allSubs=[...hostSet].sort().map(host=>{
     const subPrefix=host.slice(0,host.length-domain.length-1);
     const isShadowRisk=SHADOW_PREFIX_RE.test(subPrefix);
     return {host,prefix:subPrefix,isShadowRisk};
    });
    const shadowFirst=allSubs.sort((a,b)=>Number(b.isShadowRisk)-Number(a.isShadowRisk)||a.host.localeCompare(b.host));
    ct={
     status:'ok',
     totalSubdomains:shadowFirst.length,
     shadowRiskCount:shadowFirst.filter(s=>s.isShadowRisk).length,
     subdomains:shadowFirst.slice(0,input.maxSubdomains),
     error:null
    };
   }else{
    ct.status='unavailable';
    ct.error=`crt.sh returned HTTP ${ctRes.status}`;
   }
  }catch(err){
   ct.status='unavailable';
   ct.error=String(err?.message||'Certificate Transparency query failed.');
  }
 }

 const findings=[];
 let penalty=0;
 if(!dmarcRecord){
  penalty+=15;
  findings.push({code:'MISSING_DMARC',severity:'warning',message:`No _dmarc.${domain} TXT record found.`});
 }else if(dmarcPolicy==='none'){
  penalty+=6;
  findings.push({code:'WEAK_DMARC_NONE',severity:'info',message:`DMARC policy is p=none (monitoring only, not quarantine/reject).`});
 }
 if(!spfRecord){
  penalty+=10;
  findings.push({code:'MISSING_SPF',severity:'warning',message:`No SPF TXT record found on ${domain}.`});
 }
 if(!headersSummary.error&&!headersSummary.hsts){
  penalty+=12;
  findings.push({code:'MISSING_HSTS',severity:'warning',message:`Missing Strict-Transport-Security header on ${headersSummary.finalUrl}.`});
 }
 if(!headersSummary.error&&!headersSummary.http3Supported){
  penalty+=4;
  findings.push({code:'NO_HTTP3_ALT_SVC',severity:'info',message:'No HTTP/3 Alt-Svc header advertised.'});
 }
 if(rdap.daysUntilExpiry!==null&&rdap.daysUntilExpiry<=30){
  penalty+=25;
  findings.push({code:'DOMAIN_EXPIRING_SOON',severity:'error',message:`Domain expires in ${rdap.daysUntilExpiry} days (${rdap.expiresAt}).`});
 }
 if(ct.shadowRiskCount>0){
  penalty+=12;
  findings.push({code:'SHADOW_SUBDOMAINS_FOUND',severity:'warning',message:`Certificate Transparency lists ${ct.shadowRiskCount} staging/dev/internal subdomains under ${domain}.`});
 }

 const infraScore=Math.max(0,Math.min(100,100-penalty));
 return {
  ok:findings.every(f=>f.severity!=='error'),
  domain,
  checkedAt:new Date().toISOString(),
  infraScore,
  dns:{
   hasSpf:Boolean(spfRecord),
   spfRecord,
   hasDmarc:Boolean(dmarcRecord),
   dmarcPolicy,
   dmarcRecord,
   mxCount:mxRaw.length,
   caaCount:caaRaw.length,
   nsCount:nsRaw.length,
   nameservers:nsRaw.slice(0,6).map(String)
  },
  headers:headersSummary,
  rdap,
  certificateTransparency:ct,
  findings
 };
}
