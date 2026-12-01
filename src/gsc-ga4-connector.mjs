import {createSign} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {z} from 'zod';
import {parseStrictGscCsv} from './webmaster-csv-audit.mjs';

const GOOGLE_OAUTH_URL='https://oauth2.googleapis.com/token';
const GSC_API_ORIGIN='https://searchconsole.googleapis.com';
const GA4_API_ORIGIN='https://analyticsdata.googleapis.com';

export const trafficImportSchema=z.object({
 snapshotId:z.number().int().positive().optional(),
 gscCsv:z.string().max(4194304).optional(),
 ga4Csv:z.string().max(4194304).optional()
}).strict().refine(v=>Boolean((v.gscCsv&&v.gscCsv.trim())||(v.ga4Csv&&v.ga4Csv.trim())),{
 message:'Provide at least one non-empty GSC or GA4 CSV.'
});

export const trafficSyncSchema=z.object({
 snapshotId:z.number().int().positive().optional(),
 gscProperty:z.string().max(512).default('auto'),
 ga4PropertyId:z.string().trim().regex(/^\d{4,20}$/,'GA4 propertyId must be 4-20 digits.').or(z.literal('')).optional(),
 days:z.number().int().min(1).max(365).default(28),
 rowLimit:z.number().int().min(10).max(5000).default(2500),
 serviceAccountPath:z.string().max(1024).optional(),
 serviceAccountJson:z.union([z.string().max(16384),z.record(z.string(),z.unknown())]).optional(),
 accessToken:z.string().max(4096).optional(),
 useOAuth:z.boolean().optional()
}).strict();

function base64UrlEncode(input){
 const buf=Buffer.isBuffer(input)?input:Buffer.from(String(input),'utf8');
 return buf.toString('base64').replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
}

export function signGoogleServiceAccountJwt({clientEmail,privateKey,scope,nowSec}){
 const email=String(clientEmail||'').trim();
 const key=String(privateKey||'').trim();
 const scopes=Array.isArray(scope)?scope.join(' '):String(scope||'https://www.googleapis.com/auth/webmasters.readonly');
 if(!email||!email.includes('@'))throw Error('Invalid Google service account client_email.');
 if(!key.includes('-----BEGIN'))throw Error('Invalid Google service account private_key.');
 const iat=Number.isInteger(nowSec)?nowSec:Math.floor(Date.now()/1000);
 const header=base64UrlEncode(JSON.stringify({alg:'RS256',typ:'JWT'}));
 const claim=base64UrlEncode(JSON.stringify({
  iss:email,
  scope:scopes,
  aud:GOOGLE_OAUTH_URL,
  exp:iat+3600,
  iat
 }));
 const signer=createSign('RSA-SHA256');
 signer.update(`${header}.${claim}`);
 const signature=base64UrlEncode(signer.sign(key));
 return `${header}.${claim}.${signature}`;
}

export async function loadServiceAccountFromFile(filePath){
 const rawPath=String(filePath||'').trim();
 if(!rawPath)throw Error('Service account key path is required.');
 const resolved=path.resolve(rawPath);
 let text;
 try{
  text=await readFile(resolved,'utf8');
 }catch{
  throw Error('Unable to read Google service account key file.');
 }
 let parsed;
 try{
  parsed=JSON.parse(text);
 }catch{
  throw Error('Service account key file does not contain valid JSON.');
 }
 const email=String(parsed?.client_email||'').trim();
 const key=String(parsed?.private_key||'').trim();
 if(!email||!key.includes('-----BEGIN')){
  throw Error('Service account JSON must contain client_email and private_key.');
 }
 return {clientEmail:email,privateKey:key};
}

export function parseServiceAccountInput(input){
 if(!input)throw Error('Missing Google service account credentials.');
 let obj;
 if(typeof input==='string'){
  try{
   obj=JSON.parse(input);
  }catch{
   throw Error('Google service account credentials must be valid JSON.');
  }
 }else{
  obj=input;
 }
 const email=String(obj?.client_email||obj?.clientEmail||'').trim();
 const key=String(obj?.private_key||obj?.privateKey||'').trim();
 if(!email||!key.includes('-----BEGIN')){
  throw Error('Invalid Google service account JSON credentials.');
 }
 return {clientEmail:email,privateKey:key};
}

export async function exchangeGoogleAccessToken({serviceAccount,scopes},{fetchImpl=fetch}={}){
 const assertion=signGoogleServiceAccountJwt({
  clientEmail:serviceAccount.clientEmail||serviceAccount.client_email,
  privateKey:serviceAccount.privateKey||serviceAccount.private_key,
  scope:scopes
 });
 const res=await fetchImpl(GOOGLE_OAUTH_URL,{
  method:'POST',
  headers:{'Content-Type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({
   grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',
   assertion
  }).toString()
 });
 let payload=null;
 try{payload=await res.json();}catch{}
 if(!res.ok||!payload?.access_token){
  const errDesc=String(payload?.error_description||payload?.error||'').replace(/[^\w .:-]/g,' ').slice(0,120).trim();
  throw Error(`Google OAuth token exchange failed (HTTP ${res.status})${errDesc?`: ${errDesc}`:''}.`);
 }
 return String(payload.access_token);
}

export async function listGscProperties(token,{fetchImpl=fetch}={}){
 const url=`${GSC_API_ORIGIN}/webmasters/v3/sites`;
 const res=await fetchImpl(url,{
  method:'GET',
  headers:{Authorization:`Bearer ${token}`}
 });
 let payload=null;
 try{payload=await res.json();}catch{}
 if(!res.ok){
  const msg=String(payload?.error?.message||'').slice(0,160).trim();
  throw Error(`GSC sites list failed (HTTP ${res.status})${msg?`: ${msg}`:''}.`);
 }
 return (Array.isArray(payload?.siteEntry)?payload.siteEntry:[])
  .map(entry=>({
   siteUrl:String(entry?.siteUrl||'').trim(),
   permissionLevel:String(entry?.permissionLevel||'').trim()
  }))
  .filter(entry=>Boolean(entry.siteUrl));
}

export function selectGscProperty(requested,entries,origin){
 const reqProp=String(requested||'').trim();
 if(reqProp&&reqProp.toLowerCase()!=='auto')return reqProp;
 if(!Array.isArray(entries)||entries.length===0){
  throw Error('No accessible Search Console properties found for these credentials.');
 }
 let bareHost='';
 try{
  if(origin)bareHost=new URL(origin).hostname.replace(/^www\./i,'').toLowerCase();
 }catch{}
 if(bareHost){
  const domainMatch=entries.find(e=>e.siteUrl.toLowerCase()===`sc-domain:${bareHost}`);
  if(domainMatch)return domainMatch.siteUrl;
  const urlMatch=entries.find(e=>{
   const lower=e.siteUrl.toLowerCase();
   return lower.startsWith(`https://${bareHost}`)||lower.startsWith(`https://www.${bareHost}`)||lower.includes(bareHost);
  });
  if(urlMatch)return urlMatch.siteUrl;
 }
 const scDomain=entries.find(e=>e.siteUrl.toLowerCase().startsWith('sc-domain:'));
 return (scDomain||entries[0]).siteUrl;
}

export async function fetchGscSearchAnalytics({
 token,
 property='auto',
 origin='',
 days=28,
 rowLimit=2500
},{fetchImpl=fetch}={}){
 const cleanToken=String(token||'').trim();
 if(!cleanToken)throw Error('Google access token is required for Search Console sync.');
 const safeDays=Math.max(1,Math.min(365,Math.round(Number(days)||28)));
 const safeLimit=Math.max(10,Math.min(5000,Math.round(Number(rowLimit)||2500)));

 const accessibleProperties=await listGscProperties(cleanToken,{fetchImpl});
 const targetProperty=selectGscProperty(property,accessibleProperties,origin);

 const endDate=new Date(Date.now()-2*86400000).toISOString().slice(0,10);
 const startDate=new Date(Date.now()-(safeDays+2)*86400000).toISOString().slice(0,10);
 const queryUrl=`${GSC_API_ORIGIN}/webmasters/v3/sites/${encodeURIComponent(targetProperty)}/searchAnalytics/query`;

 const runQuery=async dimensions=>{
  const res=await fetchImpl(queryUrl,{
   method:'POST',
   headers:{
    Authorization:`Bearer ${cleanToken}`,
    'Content-Type':'application/json'
   },
   body:JSON.stringify({
    startDate,
    endDate,
    dimensions,
    rowLimit:safeLimit
   })
  });
  let payload=null;
  try{payload=await res.json();}catch{}
  if(!res.ok){
   const msg=String(payload?.error?.message||'').slice(0,180).trim();
   throw Error(`GSC searchAnalytics failed (HTTP ${res.status})${msg?`: ${msg}`:''}.`);
  }
  return Array.isArray(payload?.rows)?payload.rows:[];
 };

 const [rawPageRows,rawQueryRows]=await Promise.all([
  runQuery(['page']),
  runQuery(['query','page'])
 ]);

 const pages=rawPageRows.map(r=>({
  url:String(r?.keys?.[0]||'').trim(),
  clicks:Math.max(0,Math.round(Number(r?.clicks||0))),
  impressions:Math.max(0,Math.round(Number(r?.impressions||0))),
  ctr:Number(r?.ctr||0),
  position:Number(r?.position||0)
 })).filter(r=>Boolean(r.url));

 const queries=rawQueryRows.map(r=>({
  query:String(r?.keys?.[0]||'').trim(),
  url:String(r?.keys?.[1]||'').trim(),
  clicks:Math.max(0,Math.round(Number(r?.clicks||0))),
  impressions:Math.max(0,Math.round(Number(r?.impressions||0))),
  ctr:Number(r?.ctr||0),
  position:Number(r?.position||0)
 })).filter(r=>Boolean(r.query));

 return {
  property:targetProperty,
  accessibleProperties,
  startDate,
  endDate,
  pages,
  queries
 };
}

export async function fetchGa4PageReport({
 token,
 propertyId,
 days=28,
 rowLimit=2500
},{fetchImpl=fetch}={}){
 const cleanToken=String(token||'').trim();
 const cleanId=String(propertyId||'').trim();
 if(!cleanToken)throw Error('Google access token is required for GA4 sync.');
 if(!/^\d{4,20}$/.test(cleanId))throw Error('GA4 propertyId must be 4-20 digits.');
 const safeDays=Math.max(1,Math.min(365,Math.round(Number(days)||28)));
 const safeLimit=Math.max(10,Math.min(5000,Math.round(Number(rowLimit)||2500)));

 const reportUrl=`${GA4_API_ORIGIN}/v1beta/properties/${cleanId}:runReport`;
 const res=await fetchImpl(reportUrl,{
  method:'POST',
  headers:{
   Authorization:`Bearer ${cleanToken}`,
   'Content-Type':'application/json'
  },
  body:JSON.stringify({
   dateRanges:[{startDate:`${safeDays}daysAgo`,endDate:'today'}],
   dimensions:[{name:'pagePath'}],
   metrics:[
    {name:'sessions'},
    {name:'engagedSessions'},
    {name:'conversions'},
    {name:'bounceRate'},
    {name:'screenPageViews'}
   ],
   limit:String(safeLimit)
  })
 });
 let payload=null;
 try{payload=await res.json();}catch{}
 if(!res.ok){
  const msg=String(payload?.error?.message||'').slice(0,180).trim();
  throw Error(`GA4 runReport failed (HTTP ${res.status})${msg?`: ${msg}`:''}.`);
 }

 const rows=Array.isArray(payload?.rows)?payload.rows:[];
 const pages=rows.map(r=>{
  const pagePath=String(r?.dimensionValues?.[0]?.value||'').trim();
  const m=idx=>Number(r?.metricValues?.[idx]?.value||0)||0;
  const rawBounce=m(3);
  return {
   url:pagePath,
   sessions:Math.max(0,Math.round(m(0))),
   engagedSessions:Math.max(0,Math.round(m(1))),
   conversions:Number(m(2).toFixed(2)),
   bounceRate:Number((rawBounce>1?rawBounce/100:rawBounce).toFixed(4)),
   views:Math.max(0,Math.round(m(4)))
  };
 }).filter(r=>Boolean(r.url));

 return {
  propertyId:cleanId,
  days:safeDays,
  pages
 };
}

export function parseDelimitedRows(text){
 const lines=[];
 let currentRow=[];
 let field='';
 let state='start';
 const firstLine=text.split('\n')[0]||'';
 const delimCounts={',':0,';':0,'\t':0};
 let inQ=false;
 for(let i=0;i<firstLine.length;i+=1){
  const ch=firstLine[i];
  if(ch==='"'){inQ=!inQ;continue;}
  if(!inQ&&Object.hasOwn(delimCounts,ch))delimCounts[ch]+=1;
 }
 const delimiter=Object.keys(delimCounts).sort((a,b)=>delimCounts[b]-delimCounts[a])[0];

 const pushField=()=>{currentRow.push(field);field='';state='start';};
 const pushRow=()=>{
  pushField();
  if(currentRow.some(c=>c.trim()))lines.push(currentRow);
  currentRow=[];
 };
 for(let i=0;i<text.length;i+=1){
  const ch=text[i];
  if(ch==='\0')throw Error('GA4_CSV_INVALID');
  if(state==='quoted'){
   if(ch==='"'){
    if(text[i+1]==='"'){field+='"';i+=1;}
    else state='closed';
   }else{
    field+=ch;
   }
   continue;
  }
  if(ch===delimiter){pushField();continue;}
  if(ch==='\n'){pushRow();continue;}
  if(state==='closed'){
   if(ch===' '||ch==='\t')continue;
   throw Error('GA4_CSV_INVALID');
  }
  if(ch==='"'){
   if(state!=='start')throw Error('GA4_CSV_INVALID');
   state='quoted';
   continue;
  }
  field+=ch;
  state='plain';
 }
 if(state==='quoted')throw Error('GA4_CSV_INVALID');
 if(field||currentRow.length||state==='closed')pushRow();
 return lines;
}

export function parseNumLoose(raw,isPercent=false){
 let s=String(raw||'').trim().replace('%','').replace(/[\s\u00A0\u202F]/gu,'');
 if(!s||s==='-')return 0;
 if(/^[1-9]\d{0,2}(?:[,.]\d{3})+$/.test(s))s=s.replace(/[,.]/g,'');
 else s=s.replace(',','.');
 const n=Number(s);
 if(!Number.isFinite(n)||n<0)return 0;
 return isPercent&&n>1?n/100:n;
}

export function parseGa4PagesCsv(csvText){
 const raw=String(csvText||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const cleanedLines=raw.split('\n').filter(line=>!line.trimStart().startsWith('#'));
 const body=cleanedLines.join('\n').trim();
 if(!body)throw Error('GA4_CSV_EMPTY');
 const rows=parseDelimitedRows(body);
 if(rows.length<2)throw Error('GA4_CSV_EMPTY');
 const headers=rows.shift().map(h=>h.trim().toLowerCase());

 const findCol=candidates=>{
  for(const c of candidates){
   const idx=headers.indexOf(c);
   if(idx>=0)return idx;
  }
  return -1;
 };
 const colPage=findCol(['page path and screen class','page path + query string','page path','landing page + query string','landing page','page','url','страница']);
 const colSessions=findCol(['sessions','сеансы']);
 const colEngaged=findCol(['engaged sessions','сеансы с взаимодействием']);
 const colConversions=findCol(['conversions','key events','конверсии','ключевые события']);
 const colBounce=findCol(['bounce rate','показатель отказов']);
 const colEngageRate=findCol(['engagement rate','доля взаимодействий']);
 const colViews=findCol(['views','screenpageviews','просмотры']);

 if(colPage<0||(colSessions<0&&colViews<0)){
  throw Error('GA4_CSV_HEADERS');
 }

 const parsed=[];
 for(const cells of rows){
  if(cells.length!==headers.length)continue;
  const pageVal=String(cells[colPage]||'').trim();
  if(!pageVal||pageVal==='(not set)'||pageVal==='Totals')continue;
  const sessions=colSessions>=0?Math.round(parseNumLoose(cells[colSessions])):0;
  const views=colViews>=0?Math.round(parseNumLoose(cells[colViews])):sessions;
  const engagedSessions=colEngaged>=0
   ?Math.round(parseNumLoose(cells[colEngaged]))
   :(colEngageRate>=0?Math.round(sessions*parseNumLoose(cells[colEngageRate],true)):0);
  const conversions=colConversions>=0?Number(parseNumLoose(cells[colConversions]).toFixed(2)):0;
  const bounceRate=colBounce>=0
   ?Number(parseNumLoose(cells[colBounce],true).toFixed(4))
   :(colEngageRate>=0?Number(Math.max(0,1-parseNumLoose(cells[colEngageRate],true)).toFixed(4)):0);
  parsed.push({
   url:pageVal.slice(0,2048),
   sessions,
   engagedSessions,
   conversions,
   bounceRate,
   views
  });
  if(parsed.length>=5000)break;
 }
 return {rows:parsed};
}

export function normalizeTrafficJoinKey(rawUrlOrPath,origin=''){
 const raw=String(rawUrlOrPath||'').trim();
 if(!raw)return '';
 try{
  let u;
  if(/^https?:\/\//i.test(raw)){
   u=new URL(raw);
  }else if(origin){
   const base=new URL(origin);
   u=new URL(raw.startsWith('/')?raw:`/${raw}`,base.origin);
  }else{
   return raw.split(/[?#]/)[0].replace(/\/+$/,'')||'/';
  }
  const host=u.hostname.replace(/^www\./i,'').toLowerCase();
  const cleanPath=(u.pathname||'/').replace(/\/+$/,'')||'/';
  return `${host}${cleanPath}`;
 }catch{
  return raw.split(/[?#]/)[0].replace(/\/+$/,'').toLowerCase();
 }
}

export function aggregateGscRowsToTraffic(gscRows,origin=''){
 const pageMap=new Map();
 const queryList=[];
 for(const row of (Array.isArray(gscRows)?gscRows:[])){
  const clicks=Math.max(0,Math.round(Number(row?.clicks||0)));
  const impressions=Math.max(0,Math.round(Number(row?.impressions||0)));
  const position=Number(row?.position||0);
  const query=String(row?.query||'').trim();
  const page=String(row?.page||row?.url||'').trim();

  if(query){
   queryList.push({
    query,
    url:page,
    clicks,
    impressions,
    ctr:impressions>0?clicks/impressions:Number(row?.ctr||0),
    position
   });
  }
  if(page){
   const key=normalizeTrafficJoinKey(page,origin);
   if(!key)continue;
   const prev=pageMap.get(key)||{
    url:page,
    clicks:0,
    impressions:0,
    weightedPosSum:0
   };
   prev.clicks+=clicks;
   prev.impressions+=impressions;
   prev.weightedPosSum+=impressions>0?position*impressions:0;
   if(!prev.url||page.length<prev.url.length)prev.url=page;
   pageMap.set(key,prev);
  }
 }

 const pages=[...pageMap.values()].map(item=>({
  url:item.url,
  clicks:item.clicks,
  impressions:item.impressions,
  ctr:item.impressions>0?Number((item.clicks/item.impressions).toFixed(4)):0,
  position:item.impressions>0?Number((item.weightedPosSum/item.impressions).toFixed(2)):0
 }));

 return {pages,queries:queryList};
}

function expectedCtrForPosition(pos){
 if(pos<=1.5)return 0.22;
 if(pos<=3.5)return 0.09;
 if(pos<=6.5)return 0.04;
 if(pos<=10.5)return 0.02;
 if(pos<=15.5)return 0.01;
 return 0.005;
}

export function buildTrafficOverlay({
 snapshot,
 nodes=[],
 findings=[],
 pageTrafficRows=[],
 queryTrafficRows=[]
}){
 const origin=String(snapshot?.origin||'');
 const trafficByKey=new Map();
 for(const t of (Array.isArray(pageTrafficRows)?pageTrafficRows:[])){
  const key=t?.url_key||normalizeTrafficJoinKey(t?.raw_url||t?.url,origin);
  if(!key)continue;
  const prev=trafficByKey.get(key)||{
   urlKey:key,
   rawUrl:String(t?.raw_url||t?.url||''),
   clicks:0,
   impressions:0,
   weightedPosSum:0,
   sessions:0,
   engagedSessions:0,
   conversions:0,
   bounceRateWeighted:0,
   views:0
  };
  const clk=Number(t?.gsc_clicks??t?.clicks??0)||0;
  const imp=Number(t?.gsc_impressions??t?.impressions??0)||0;
  const pos=Number(t?.gsc_position??t?.position??0)||0;
  const sess=Number(t?.ga4_sessions??t?.sessions??0)||0;
  const eng=Number(t?.ga4_engaged_sessions??t?.engagedSessions??0)||0;
  const conv=Number(t?.ga4_conversions??t?.conversions??0)||0;
  const bounce=Number(t?.ga4_bounce_rate??t?.bounceRate??0)||0;
  const views=Number(t?.ga4_views??t?.views??0)||0;
  prev.clicks+=clk;
  prev.impressions+=imp;
  prev.weightedPosSum+=imp>0?pos*imp:0;
  prev.sessions+=sess;
  prev.engagedSessions+=eng;
  prev.conversions+=conv;
  prev.bounceRateWeighted+=bounce*(sess>0?sess:1);
  prev.views+=views;
  trafficByKey.set(key,prev);
 }

 const nodeByUrl=new Map();
 const nodeByKey=new Map();
 for(const n of (Array.isArray(nodes)?nodes:[])){
  nodeByUrl.set(n.url,n);
  for(const cand of [n.final_url,n.url]){
   const k=normalizeTrafficJoinKey(cand,origin);
   if(k&&!nodeByKey.has(k))nodeByKey.set(k,n);
  }
 }

 const issueCountByUrl=new Map();
 const openFindings=(Array.isArray(findings)?findings:[]).filter(f=>f&&(f.status==='open'||f.status===undefined));
 for(const f of openFindings){
  issueCountByUrl.set(f.url,(issueCountByUrl.get(f.url)||0)+1);
 }

 const depthMap=new Map([
  ['Depth 0',{label:'Depth 0',urls:0,clicks:0,impressions:0,sessions:0}],
  ['Depth 1',{label:'Depth 1',urls:0,clicks:0,impressions:0,sessions:0}],
  ['Depth 2',{label:'Depth 2',urls:0,clicks:0,impressions:0,sessions:0}],
  ['Depth 3',{label:'Depth 3',urls:0,clicks:0,impressions:0,sessions:0}],
  ['Depth 4+',{label:'Depth 4+',urls:0,clicks:0,impressions:0,sessions:0}]
 ]);
 const ttfbMap=new Map([
  ['<200ms',{label:'<200ms',urls:0,clicks:0,impressions:0,sessions:0}],
  ['200-500ms',{label:'200-500ms',urls:0,clicks:0,impressions:0,sessions:0}],
  ['500-1000ms',{label:'500-1000ms',urls:0,clicks:0,impressions:0,sessions:0}],
  ['1000ms+',{label:'1000ms+',urls:0,clicks:0,impressions:0,sessions:0}]
 ]);

 const matchedKeys=new Set();
 const matchedPages=[];
 const crawlWaste=[];

 for(const n of (Array.isArray(nodes)?nodes:[])){
  const k1=normalizeTrafficJoinKey(n.final_url||n.url,origin);
  const k2=normalizeTrafficJoinKey(n.url,origin);
  const tr=trafficByKey.get(k1)||trafficByKey.get(k2)||null;
  const usedKey=tr?.urlKey||'';

  const dVal=Number(n.depth||0);
  const dBucket=dVal>=4?'Depth 4+':`Depth ${Math.max(0,dVal)}`;
  const dRow=depthMap.get(dBucket);
  dRow.urls+=1;

  const tMs=Number(n.ttfb_ms||0);
  const tBucket=tMs<200?'<200ms':(tMs<500?'200-500ms':(tMs<1000?'500-1000ms':'1000ms+'));
  const tRow=ttfbMap.get(tBucket);
  tRow.urls+=1;

  if(tr){
   if(!matchedKeys.has(usedKey)){
    matchedKeys.add(usedKey);
    dRow.clicks+=tr.clicks;
    dRow.impressions+=tr.impressions;
    dRow.sessions+=tr.sessions;
    tRow.clicks+=tr.clicks;
    tRow.impressions+=tr.impressions;
    tRow.sessions+=tr.sessions;
   }
   const avgPos=tr.impressions>0?Number((tr.weightedPosSum/tr.impressions).toFixed(1)):0;
   const ctr=tr.impressions>0?Number((tr.clicks/tr.impressions).toFixed(4)):0;
   let shortPath='/';
   try{shortPath=new URL(n.url).pathname||'/';}catch{}
   matchedPages.push({
    url:n.url,
    path:shortPath,
    matched:true,
    depth:dVal,
    status:Number(n.status||0),
    ttfbMs:tMs,
    pagerank:Number(n.pagerank||0),
    clicks:tr.clicks,
    impressions:tr.impressions,
    ctr,
    position:avgPos,
    sessions:tr.sessions,
    engagedSessions:tr.engagedSessions,
    conversions:Number(tr.conversions.toFixed(2)),
    issueCount:issueCountByUrl.get(n.url)||0
   });
  }else if(Number(n.status||0)>=200&&Number(n.status||0)<300&&!/\bnoindex\b/i.test(String(n.robots_meta||''))){
   crawlWaste.push({
    url:n.url,
    depth:dVal,
    wordCount:Number(n.word_count||0),
    ttfbMs:tMs,
    incomingCount:Number(n.incoming_count||0)
   });
  }
 }

 let totalClicks=0;
 let totalImpressions=0;
 let posWeightSum=0;
 let totalSessions=0;
 let totalEngagedSessions=0;
 let totalConversions=0;
 let totalViews=0;
 let unmatchedTrafficUrls=0;

 for(const [key,tr] of trafficByKey.entries()){
  totalClicks+=tr.clicks;
  totalImpressions+=tr.impressions;
  posWeightSum+=tr.weightedPosSum;
  totalSessions+=tr.sessions;
  totalEngagedSessions+=tr.engagedSessions;
  totalConversions+=tr.conversions;
  totalViews+=tr.views;
  if(!matchedKeys.has(key)){
   unmatchedTrafficUrls+=1;
   let shortPath=tr.rawUrl;
   try{shortPath=new URL(tr.rawUrl,origin||'https://example.com').pathname||'/';}catch{}
   matchedPages.push({
    url:tr.rawUrl,
    path:shortPath,
    matched:false,
    depth:null,
    status:null,
    ttfbMs:null,
    pagerank:0,
    clicks:tr.clicks,
    impressions:tr.impressions,
    ctr:tr.impressions>0?Number((tr.clicks/tr.impressions).toFixed(4)):0,
    position:tr.impressions>0?Number((tr.weightedPosSum/tr.impressions).toFixed(1)):0,
    sessions:tr.sessions,
    engagedSessions:tr.engagedSessions,
    conversions:Number(tr.conversions.toFixed(2)),
    issueCount:0
   });
  }
 }

 matchedPages.sort((a,b)=>(b.impressions+b.sessions*3)-(a.impressions+a.sessions*3)||b.clicks-a.clicks);

 const impactedIssues=[];
 for(const f of openFindings){
  const node=nodeByUrl.get(f.url);
  const k1=node?normalizeTrafficJoinKey(node.final_url||node.url,origin):normalizeTrafficJoinKey(f.url,origin);
  const k2=normalizeTrafficJoinKey(f.url,origin);
  const tr=trafficByKey.get(k1)||trafficByKey.get(k2);
  if(!tr||(tr.impressions<=0&&tr.sessions<=0&&tr.clicks<=0))continue;
  impactedIssues.push({
   id:f.id,
   code:f.code,
   severity:f.severity,
   url:f.url,
   message:f.message,
   clicks:tr.clicks,
   impressions:tr.impressions,
   sessions:tr.sessions,
   position:tr.impressions>0?Number((tr.weightedPosSum/tr.impressions).toFixed(1)):0,
   ttfbMs:node?Number(node.ttfb_ms||0):null,
   depth:node?Number(node.depth||0):null
  });
 }
 impactedIssues.sort((a,b)=>(b.impressions+b.sessions*5)-(a.impressions+a.sessions*5)||b.clicks-a.clicks);

 const quickWins=[];
 for(const q of (Array.isArray(queryTrafficRows)?queryTrafficRows:[])){
  const imp=Number(q?.impressions||0);
  const clk=Number(q?.clicks||0);
  const pos=Number(q?.position||0);
  const query=String(q?.query||'').trim();
  if(!query||imp<10||pos<4||pos>20)continue;
  const expCtr=expectedCtrForPosition(pos);
  const upsideClicks=Math.max(0,Math.round(imp*expCtr-clk));
  quickWins.push({
   query,
   url:String(q?.raw_url||q?.url||''),
   clicks:clk,
   impressions:imp,
   ctr:imp>0?Number((clk/imp).toFixed(4)):Number(q?.ctr||0),
   position:Number(pos.toFixed(1)),
   upsideClicks
  });
 }
 quickWins.sort((a,b)=>b.upsideClicks-a.upsideClicks||b.impressions-a.impressions);

 return {
  summary:{
   totalClicks,
   totalImpressions,
   avgCtr:totalImpressions>0?Number((totalClicks/totalImpressions).toFixed(4)):0,
   avgPosition:totalImpressions>0?Number((posWeightSum/totalImpressions).toFixed(1)):0,
   totalSessions,
   totalEngagedSessions,
   totalConversions:Number(totalConversions.toFixed(2)),
   totalViews,
   matchedUrls:matchedKeys.size,
   unmatchedTrafficUrls,
   crawlWasteUrls:crawlWaste.length,
   trafficImpactedFindings:impactedIssues.length,
   totalQueryRows:Array.isArray(queryTrafficRows)?queryTrafficRows.length:0
  },
  byDepth:[...depthMap.values()],
  byTtfb:[...ttfbMap.values()],
  topPages:matchedPages.slice(0,12),
  quickWins:quickWins.slice(0,25),
  impactedIssues:impactedIssues.slice(0,30),
  crawlWaste:crawlWaste.slice(0,25)
 };
}

export const gscInsightsRequestSchema=z.object({
 days:z.number().int().min(1).max(365).default(90),
 searchType:z.enum(['web','image','video','news','discover']).default('web'),
 device:z.enum(['all','DESKTOP','MOBILE','TABLET']).default('all'),
 country:z.string().trim().max(3).optional().default(''),
 maxSites:z.number().int().min(1).max(20).default(12),
 serviceAccountPath:z.string().max(1024).optional(),
 serviceAccountJson:z.union([z.string().max(16384),z.record(z.string(),z.unknown())]).optional(),
 accessToken:z.string().max(4096).optional(),
 useOAuth:z.boolean().optional()
}).strict();

function deriveGscProjectName(siteUrl){
 const s=String(siteUrl||'').trim();
 if(s.toLowerCase().startsWith('sc-domain:'))return s.slice(10);
 try{return new URL(s).hostname.replace(/^www\./i,'');}catch{return s;}
}

function calcHalfWindowDeltaPct(series,field){
 if(!Array.isArray(series)||series.length<4)return null;
 const mid=Math.floor(series.length/2);
 let firstSum=0;
 let secondSum=0;
 for(let i=0;i<series.length;i++){
  const v=Number(series[i]?.[field]||0);
  if(i<mid)firstSum+=v;
  else secondSum+=v;
 }
 if(firstSum<=0)return null;
 return Number((((secondSum-firstSum)/firstSum)*100).toFixed(1));
}

export async function fetchGscMultiPropertyInsights({
 token,
 days=90,
 searchType='web',
 device='all',
 country='',
 maxSites=12
}={},{fetchImpl=fetch}={}){
 const cleanToken=String(token||'').trim();
 if(!cleanToken)throw Error('Google access token is required for GSC Insights.');
 const safeDays=Math.max(1,Math.min(365,Math.round(Number(days)||90)));
 const safeType=['web','image','video','news','discover'].includes(searchType)?searchType:'web';
 const safeDevice=['all','DESKTOP','MOBILE','TABLET'].includes(device)?device:'all';
 const safeCountry=String(country||'').trim().toUpperCase();
 const safeMaxSites=Math.max(1,Math.min(20,Math.round(Number(maxSites)||12)));

 const allProps=await listGscProperties(cleanToken,{fetchImpl});
 const verifiedProps=allProps.filter(p=>p.permissionLevel!=='siteUnverifiedUser');
 const targetProps=verifiedProps.slice(0,safeMaxSites);

 const endDate=new Date(Date.now()-2*86400000).toISOString().slice(0,10);
 const startDate=new Date(Date.now()-(safeDays+2)*86400000).toISOString().slice(0,10);
 const filters=[];
 if(safeDevice!=='all')filters.push({dimension:'device',operator:'equals',expression:safeDevice});
 if(/^[A-Z]{3}$/.test(safeCountry))filters.push({dimension:'country',operator:'equals',expression:safeCountry});

 const projects=new Array(targetProps.length);
 let cursor=0;
 async function worker(){
  while(true){
   const idx=cursor++;
   if(idx>=targetProps.length)break;
   const prop=targetProps[idx];
   const queryUrl=`${GSC_API_ORIGIN}/webmasters/v3/sites/${encodeURIComponent(prop.siteUrl)}/searchAnalytics/query`;
   try{
    const res=await fetchImpl(queryUrl,{
     method:'POST',
     headers:{
      Authorization:`Bearer ${cleanToken}`,
      'Content-Type':'application/json'
     },
     body:JSON.stringify({
      startDate,
      endDate,
      dimensions:['date'],
      type:safeType,
      rowLimit:500,
      ...(filters.length?{dimensionFilterGroups:[{filters}]}:{})
     })
    });
    let payload=null;
    try{payload=await res.json();}catch{}
    if(!res.ok){
     const msg=String(payload?.error?.message||`HTTP ${res.status}`).slice(0,160);
     throw Error(msg);
    }
    const rows=Array.isArray(payload?.rows)?payload.rows:[];
    const series=rows.map(r=>({
     date:String(r?.keys?.[0]||'').trim(),
     clicks:Math.max(0,Math.round(Number(r?.clicks||0))),
     impressions:Math.max(0,Math.round(Number(r?.impressions||0))),
     ctr:Number(r?.ctr||0),
     position:Number(Number(r?.position||0).toFixed(1))
    })).filter(r=>Boolean(r.date)).sort((a,b)=>a.date.localeCompare(b.date));

    let totalClicks=0;
    let totalImpressions=0;
    let weightedPos=0;
    for(const pt of series){
     totalClicks+=pt.clicks;
     totalImpressions+=pt.impressions;
     weightedPos+=pt.position*pt.impressions;
    }
    projects[idx]={
     siteUrl:prop.siteUrl,
     name:deriveGscProjectName(prop.siteUrl),
     permissionLevel:prop.permissionLevel||'siteOwner',
     totalClicks,
     totalImpressions,
     avgCtr:totalImpressions>0?Number(((totalClicks/totalImpressions)*100).toFixed(2)):0,
     avgPosition:totalImpressions>0?Number((weightedPos/totalImpressions).toFixed(1)):0,
     clicksDeltaPct:calcHalfWindowDeltaPct(series,'clicks'),
     impressionsDeltaPct:calcHalfWindowDeltaPct(series,'impressions'),
     series,
     error:null
    };
   }catch(err){
    projects[idx]={
     siteUrl:prop.siteUrl,
     name:deriveGscProjectName(prop.siteUrl),
     permissionLevel:prop.permissionLevel||'siteOwner',
     totalClicks:0,
     totalImpressions:0,
     avgCtr:0,
     avgPosition:0,
     clicksDeltaPct:null,
     impressionsDeltaPct:null,
     series:[],
     error:String(err?.message||'Failed to query Search Console API.')
    };
   }
  }
 }
 const workerCount=Math.min(4,Math.max(1,targetProps.length));
 await Promise.all(Array.from({length:workerCount},()=>worker()));

 projects.sort((a,b)=>b.totalClicks-a.totalClicks||b.totalImpressions-a.totalImpressions);
 return {
  startDate,
  endDate,
  days:safeDays,
  searchType:safeType,
  device:safeDevice,
  country:safeCountry,
  totalProperties:verifiedProps.length,
  syncedProperties:projects.length,
  projects
 };
}
