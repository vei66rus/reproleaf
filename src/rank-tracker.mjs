import {z} from 'zod';
import {
 listGscProperties,
 normalizeTrafficJoinKey,
 parseDelimitedRows,
 parseNumLoose,
 selectGscProperty
} from './gsc-ga4-connector.mjs';

const GSC_API_ORIGIN='https://searchconsole.googleapis.com';
const VISIBILITY_ANCHORS=[100,54,36,24,18,14,11,9,7.5,6];

function isHttpUrl(raw){
 try{
  const u=new URL(String(raw||'').trim());
  return u.protocol==='http:'||u.protocol==='https:';
 }catch{
  return false;
 }
}

export const rankProjectCreateSchema=z.object({
 name:z.string().trim().min(1).max(120),
 origin:z.string().trim().url().max(512).refine(isHttpUrl,{message:'Origin must be an http or https URL.'}),
 locale:z.string().trim().min(2).max(16).default('en'),
 country:z.string().trim().min(2).max(8).default('us')
}).strict();

export const rankKeywordsUpsertSchema=z.object({
 keywords:z.array(z.object({
  keyword:z.string().trim().min(1).max(240),
  targetUrl:z.string().trim().max(2048).default(''),
  tag:z.string().trim().max(64).default('')
 }).strict()).min(1).max(500)
}).strict();

export const rankSyncGscSchema=z.object({
 gscProperty:z.string().trim().max(512).default('auto'),
 days:z.number().int().min(3).max(180).default(30),
 maxKeywords:z.number().int().min(5).max(300).default(50),
 rowLimit:z.number().int().min(100).max(25000).default(10000),
 autoDiscover:z.boolean().default(true),
 serviceAccountPath:z.string().max(1024).optional(),
 serviceAccountJson:z.union([z.string().max(16384),z.record(z.string(),z.unknown())]).optional(),
 accessToken:z.string().max(4096).optional(),
 useOAuth:z.boolean().optional()
}).strict();

export const rankImportSchema=z.object({
 format:z.enum(['auto','csv','serp-json']).default('auto'),
 checkDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/,'checkDate must use YYYY-MM-DD format.').optional(),
 csvText:z.string().max(4194304).optional(),
 serpJson:z.union([
  z.string().max(4194304),
  z.record(z.string(),z.unknown()),
  z.array(z.record(z.string(),z.unknown()))
 ]).optional()
}).strict().refine(v=>Boolean((v.csvText&&v.csvText.trim())||v.serpJson),{
 message:'Provide csvText or serpJson to import rank snapshots.'
});

export function normalizeTargetHost(origin){
 const raw=String(origin||'').trim();
 if(!raw)return '';
 try{
  const parsed=new URL(/^https?:\/\//i.test(raw)?raw:`https://${raw}`);
  return parsed.hostname.replace(/^www\./i,'').toLowerCase();
 }catch{
  return raw.replace(/^www\./i,'').split(/[/:?#]/)[0].toLowerCase();
 }
}

export function positionToVisibilityWeight(position){
 if(position===null||position===undefined||position==='')return 0;
 const p=Number(position);
 if(!Number.isFinite(p)||p<=0||p>50)return 0;
 if(p<=1)return 100;
 if(p<=10){
  const lo=Math.floor(p);
  const hi=Math.ceil(p);
  const wLo=VISIBILITY_ANCHORS[lo-1];
  const wHi=VISIBILITY_ANCHORS[hi-1];
  if(lo===hi)return wLo;
  return Number((wLo+(wHi-wLo)*(p-lo)).toFixed(2));
 }
 if(p<11){
  const w11=Math.max(1,4-0.3);
  return Number((6+(w11-6)*(p-10)).toFixed(2));
 }
 if(p<=20){
  return Number(Math.max(1,4-(p-10)*0.3).toFixed(2));
 }
 return 0.4;
}

export function classifyRankBucket(position){
 if(position===null||position===undefined||position==='')return 'beyond50';
 const p=Number(position);
 if(!Number.isFinite(p)||p<=0||p>50)return 'beyond50';
 if(p<=3)return 'top3';
 if(p<=10)return 'top10';
 if(p<=20)return 'top20';
 return 'top50';
}

function round1(val){
 return Math.round(Number(val||0)*10)/10;
}

function round2(val){
 return Math.round(Number(val||0)*100)/100;
}

function extractHostFromUrl(rawUrl){
 const s=String(rawUrl||'').trim();
 if(!s)return '';
 try{
  const u=new URL(/^https?:\/\//i.test(s)?s:`https://${s}`);
  return u.hostname.replace(/^www\./i,'').toLowerCase();
 }catch{
  return '';
 }
}

export async function fetchGscDailyRanks({
 token,
 property='auto',
 origin='',
 days=30,
 rowLimit=10000
},{fetchImpl=fetch}={}){
 const cleanToken=String(token||'').trim();
 if(!cleanToken)throw Error('Google access token is required for GSC rank sync.');
 const safeDays=Math.max(3,Math.min(180,Math.round(Number(days)||30)));
 const safeLimit=Math.max(100,Math.min(25000,Math.round(Number(rowLimit)||10000)));

 const accessibleProperties=await listGscProperties(cleanToken,{fetchImpl});
 const targetProperty=selectGscProperty(property,accessibleProperties,origin);

 const endDate=new Date(Date.now()-2*86400000).toISOString().slice(0,10);
 const startDate=new Date(Date.now()-(safeDays+2)*86400000).toISOString().slice(0,10);
 const queryUrl=`${GSC_API_ORIGIN}/webmasters/v3/sites/${encodeURIComponent(targetProperty)}/searchAnalytics/query`;

 const res=await fetchImpl(queryUrl,{
  method:'POST',
  headers:{
   Authorization:`Bearer ${cleanToken}`,
   'Content-Type':'application/json'
  },
  body:JSON.stringify({
   startDate,
   endDate,
   dimensions:['date','query','page'],
   rowLimit:safeLimit
  })
 });
 let payload=null;
 try{payload=await res.json();}catch{}
 if(!res.ok){
  const msg=String(payload?.error?.message||'').slice(0,180).trim();
  throw Error(`GSC daily rank query failed (HTTP ${res.status})${msg?`: ${msg}`:''}.`);
 }

 const rawRows=Array.isArray(payload?.rows)?payload.rows:[];
 const byDateQuery=new Map();
 const queryTotals=new Map();

 for(const row of rawRows){
  const dateStr=String(row?.keys?.[0]||'').trim().slice(0,10);
  const queryRaw=String(row?.keys?.[1]||'').trim().toLowerCase();
  const pageUrl=String(row?.keys?.[2]||'').trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)||!queryRaw)continue;
  const clicks=Math.max(0,Math.round(Number(row?.clicks||0)));
  const impressions=Math.max(0,Math.round(Number(row?.impressions||0)));
  const position=Number(row?.position||0);
  if(!Number.isFinite(position)||position<=0)continue;

  const dqKey=`${dateStr}\u0000${queryRaw}`;
  if(!byDateQuery.has(dqKey)){
   byDateQuery.set(dqKey,{
    keyword:queryRaw,
    checkDate:dateStr,
    clicks:0,
    impressions:0,
    weightedPosSum:0,
    posSum:0,
    posCount:0,
    urls:[]
   });
  }
  const bucket=byDateQuery.get(dqKey);
  bucket.clicks+=clicks;
  bucket.impressions+=impressions;
  bucket.weightedPosSum+=position*impressions;
  bucket.posSum+=position;
  bucket.posCount+=1;
  if(pageUrl){
   bucket.urls.push({
    url:pageUrl,
    position:round1(position),
    impressions,
    clicks
   });
  }

  if(!queryTotals.has(queryRaw)){
   queryTotals.set(queryRaw,{
    keyword:queryRaw,
    totalImpressions:0,
    totalClicks:0,
    urlImpr:new Map()
   });
  }
  const qt=queryTotals.get(queryRaw);
  qt.totalImpressions+=impressions;
  qt.totalClicks+=clicks;
  if(pageUrl){
   qt.urlImpr.set(pageUrl,(qt.urlImpr.get(pageUrl)||0)+Math.max(1,impressions));
  }
 }

 const dailyEntries=[];
 for(const item of byDateQuery.values()){
  const sortedUrls=item.urls
   .sort((a,b)=>(b.impressions-a.impressions)||(a.position-b.position))
   .slice(0,5);
  const avgPos=item.impressions>0
   ?(item.weightedPosSum/item.impressions)
   :(item.posCount>0?item.posSum/item.posCount:null);
  dailyEntries.push({
   keyword:item.keyword,
   checkDate:item.checkDate,
   position:avgPos!==null?round1(avgPos):null,
   rankedUrl:sortedUrls[0]?.url||'',
   clicks:item.clicks,
   impressions:item.impressions,
   ctr:item.impressions>0?Number((item.clicks/item.impressions).toFixed(4)):0,
   source:'gsc',
   aiOverview:false,
   competingUrls:sortedUrls,
   competitors:[]
  });
 }

 const discoveredKeywords=[...queryTotals.values()]
  .map(q=>{
   let bestUrl='';
   let bestImpr=-1;
   for(const [u,imp] of q.urlImpr.entries()){
    if(imp>bestImpr){bestImpr=imp;bestUrl=u;}
   }
   return {
    keyword:q.keyword,
    targetUrl:bestUrl,
    totalImpressions:q.totalImpressions,
    totalClicks:q.totalClicks
   };
  })
  .sort((a,b)=>(b.totalImpressions-a.totalImpressions)||(b.totalClicks-a.totalClicks)||a.keyword.localeCompare(b.keyword));

 return {
  property:targetProperty,
  accessibleProperties,
  startDate,
  endDate,
  rawRowCount:rawRows.length,
  dailyEntries,
  discoveredKeywords
 };
}

function normalizeSerpItem(item,{targetHost,defaultDate}){
 if(!item||typeof item!=='object')return null;
 const keyword=String(item.query||item.keyword||'').trim().toLowerCase();
 if(!keyword)return null;
 const rawDate=String(item.checkedAt||item.date||item.checkDate||'').trim().slice(0,10);
 const checkDate=/^\d{4}-\d{2}-\d{2}$/.test(rawDate)?rawDate:defaultDate;
 const results=Array.isArray(item.results)?item.results:[];
 const cleanHost=String(targetHost||'').replace(/^www\./i,'').toLowerCase();

 const matched=[];
 const competitors=[];
 for(let i=0;i<results.length;i+=1){
  const r=results[i];
  if(!r||typeof r!=='object')continue;
  const posRaw=Number(r.position??(i+1));
  const pos=Number.isFinite(posRaw)&&posRaw>0?Math.round(posRaw):(i+1);
  const rUrl=String(r.url||'').trim();
  const rDomain=extractHostFromUrl(r.domain||rUrl);
  if(cleanHost&&rDomain&&(rDomain===cleanHost||rDomain.endsWith(`.${cleanHost}`))){
   matched.push({url:rUrl,position:pos,impressions:0,clicks:0});
  }else if(rDomain||rUrl){
   competitors.push({position:pos,domain:rDomain,url:rUrl});
  }
 }
 matched.sort((a,b)=>a.position-b.position);

 const directPos=Number(item.position);
 const resolvedPosition=matched.length>0
  ?matched[0].position
  :(Number.isFinite(directPos)&&directPos>0?round1(directPos):null);

 return {
  keyword,
  checkDate,
  position:resolvedPosition,
  rankedUrl:matched[0]?.url||String(item.rankedUrl||item.url||'').trim(),
  clicks:Math.max(0,Math.round(Number(item.clicks||0))),
  impressions:Math.max(0,Math.round(Number(item.impressions||0))),
  ctr:Number(item.ctr||0)||0,
  source:'serp-json',
  aiOverview:Boolean(item.aiOverview?.present??item.aiOverview===true),
  competingUrls:matched.slice(0,5),
  competitors:competitors.slice(0,5)
 };
}

function parseRankCsv(csvText,{defaultDate,origin=''}){
 const raw=String(csvText||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 if(!raw)throw Error('Rank CSV input is empty.');
 const rows=parseDelimitedRows(raw);
 if(rows.length<2)throw Error('Rank CSV must include header and at least one data row.');
 const headers=rows.shift().map(h=>h.trim().toLowerCase());

 const findCol=names=>{
  for(const n of names){
   const idx=headers.indexOf(n);
   if(idx>=0)return idx;
  }
  return -1;
 };
 const colDate=findCol(['date','check_date','checked_at','дата']);
 const colKeyword=findCol(['keyword','query','queries','top queries','запрос','ключевое слово']);
 const colPos=findCol(['position','rank','avg position','average position','позиция']);
 const colUrl=findCol(['url','page','ranked_url','landing page','top pages','страница']);
 const colClicks=findCol(['clicks','клики']);
 const colImpr=findCol(['impressions','показы']);
 const colCtr=findCol(['ctr']);
 const colAi=findCol(['ai_overview','ai overview','aio']);

 if(colKeyword<0||(colPos<0&&colUrl<0)){
  throw Error('Rank CSV requires keyword/query and position (or url) columns.');
 }

 const parsed=[];
 for(const cells of rows){
  if(cells.length!==headers.length)continue;
  const keyword=String(cells[colKeyword]||'').trim().toLowerCase();
  if(!keyword)continue;
  const rawDate=colDate>=0?String(cells[colDate]||'').trim().slice(0,10):'';
  const checkDate=/^\d{4}-\d{2}-\d{2}$/.test(rawDate)?rawDate:defaultDate;
  const posRaw=colPos>=0?String(cells[colPos]||'').trim():'';
  const posVal=posRaw&&posRaw!=='-'?parseNumLoose(posRaw):0;
  const position=posVal>0?round1(posVal):null;
  let rankedUrl=colUrl>=0?String(cells[colUrl]||'').trim():'';
  if(rankedUrl&&!/^https?:\/\//i.test(rankedUrl)&&origin&&rankedUrl.startsWith('/')){
   try{rankedUrl=new URL(rankedUrl,origin).href;}catch{}
  }
  const clicks=colClicks>=0?Math.max(0,Math.round(parseNumLoose(cells[colClicks]))):0;
  const impressions=colImpr>=0?Math.max(0,Math.round(parseNumLoose(cells[colImpr]))):0;
  const ctr=colCtr>=0?Number(parseNumLoose(cells[colCtr],true).toFixed(4)):(impressions>0?Number((clicks/impressions).toFixed(4)):0);
  const aiRaw=colAi>=0?String(cells[colAi]||'').trim().toLowerCase():'';
  const aiOverview=aiRaw==='1'||aiRaw==='true'||aiRaw==='yes';
  parsed.push({
   keyword:keyword.slice(0,240),
   checkDate,
   position,
   rankedUrl:rankedUrl.slice(0,2048),
   clicks,
   impressions,
   ctr,
   source:'csv',
   aiOverview,
   competingUrls:rankedUrl?[{url:rankedUrl,position,impressions,clicks}]:[],
   competitors:[]
  });
  if(parsed.length>=15000)break;
 }
 if(parsed.length===0)throw Error('No valid keyword rows found in CSV.');
 return parsed;
}

export function parseRankImportPayload({
 format='auto',
 checkDate,
 csvText,
 serpJson,
 targetHost='',
 origin=''
}){
 const defaultDate=checkDate||new Date().toISOString().slice(0,10);
 const trimmedCsv=String(csvText||'').trim();
 let useSerpJson=format==='serp-json'||Boolean(serpJson);
 if(!useSerpJson&&format==='auto'&&trimmedCsv&&(trimmedCsv.startsWith('{')||trimmedCsv.startsWith('['))){
  useSerpJson=true;
 }

 if(useSerpJson){
  let data=serpJson;
  if(!data&&trimmedCsv){
   try{data=JSON.parse(trimmedCsv);}catch{throw Error('Invalid SERP snapshot JSON.');}
  }else if(typeof data==='string'){
   try{data=JSON.parse(data);}catch{throw Error('Invalid SERP snapshot JSON.');}
  }
  const list=Array.isArray(data)?data:[data];
  const out=list.map(item=>normalizeSerpItem(item,{targetHost,defaultDate})).filter(Boolean);
  if(out.length===0)throw Error('No valid SERP query snapshots found in JSON payload.');
  return out;
 }

 return parseRankCsv(trimmedCsv,{defaultDate,origin});
}

function parseJsonSafe(raw,fallback){
 try{
  const parsed=JSON.parse(raw||'');
  return parsed??fallback;
 }catch{
  return fallback;
 }
}

export function buildRankTrackerReport({project,keywords,snapshots}){
 const kwList=Array.isArray(keywords)?keywords:[];
 const snapList=Array.isArray(snapshots)?snapshots:[];
 const kwById=new Map(kwList.map(k=>[Number(k.id),k]));

 const dateSet=new Set();
 const snapsByKeyword=new Map();
 const snapsByDate=new Map();

 for(const s of snapList){
  const kwId=Number(s.keyword_id??s.keywordId);
  const dateStr=String((s.check_date??s.checkDate)||'').slice(0,10);
  if(!kwById.has(kwId)||!dateStr)continue;
  const posRaw=s.position===null||s.position===undefined?null:Number(s.position);
  const position=posRaw!==null&&Number.isFinite(posRaw)&&posRaw>0?round1(posRaw):null;
  const normalized={
   keywordId:kwId,
   checkDate:dateStr,
   position,
   rankedUrl:String((s.ranked_url??s.rankedUrl)||''),
   clicks:Math.max(0,Number(s.clicks||0)),
   impressions:Math.max(0,Number(s.impressions||0)),
   ctr:Number(s.ctr||0),
   source:String(s.source||'gsc'),
   aiOverview:Boolean(s.ai_overview??s.aiOverview),
   competingUrls:Array.isArray(s.competingUrls)?s.competingUrls:parseJsonSafe(s.competing_urls_json,[]),
   competitors:Array.isArray(s.competitors)?s.competitors:parseJsonSafe(s.competitors_json,[])
  };

  dateSet.add(dateStr);
  if(!snapsByKeyword.has(kwId))snapsByKeyword.set(kwId,new Map());
  const kwDateMap=snapsByKeyword.get(kwId);
  const prevAtDate=kwDateMap.get(dateStr);
  if(!prevAtDate||normalized.impressions>=prevAtDate.impressions){
   kwDateMap.set(dateStr,normalized);
  }
 }

 for(const kwDateMap of snapsByKeyword.values()){
  for(const [dateStr,snap] of kwDateMap.entries()){
   if(!snapsByDate.has(dateStr))snapsByDate.set(dateStr,[]);
   snapsByDate.get(dateStr).push(snap);
  }
 }

 const sortedDates=[...dateSet].sort((a,b)=>a.localeCompare(b));
 const totalTracked=Math.max(1,kwList.length);

 const trend=sortedDates.map(dateStr=>{
  const daySnaps=snapsByDate.get(dateStr)||[];
  let visSum=0;
  let posSum=0;
  let rankedCount=0;
  let top3=0;
  let top10=0;
  let top20=0;
  let top50=0;
  let beyond50=0;
  let clicks=0;
  let impressions=0;
  let aiOverviewCount=0;

  for(const snap of daySnaps){
   clicks+=snap.clicks;
   impressions+=snap.impressions;
   if(snap.aiOverview)aiOverviewCount+=1;
   visSum+=positionToVisibilityWeight(snap.position);
   const b=classifyRankBucket(snap.position);
   if(b==='top3')top3+=1;
   else if(b==='top10')top10+=1;
   else if(b==='top20')top20+=1;
   else if(b==='top50')top50+=1;
   else beyond50+=1;
   if(snap.position!==null&&snap.position<=100){
    posSum+=snap.position;
    rankedCount+=1;
   }
  }
  const missingOnDate=Math.max(0,kwList.length-daySnaps.length);
  beyond50+=missingOnDate;

  return {
   date:dateStr,
   visibilityScore:round1(visSum/totalTracked),
   avgPosition:rankedCount>0?round1(posSum/rankedCount):null,
   rankedCount,
   trackedCount:kwList.length,
   top3,
   top10,
   top20,
   top50,
   beyond50,
   clicks,
   impressions,
   aiOverviewCount
  };
 });

 const cannibalization=[];
 const keywordRows=[];

 for(const kw of kwList){
  const kwId=Number(kw.id);
  const kwDateMap=snapsByKeyword.get(kwId)||new Map();
  const series=[...kwDateMap.values()].sort((a,b)=>a.checkDate.localeCompare(b.checkDate));
  const latest=series.length>0?series[series.length-1]:null;
  const previous=series.length>1?series[series.length-2]:null;

  const validPositions=series.map(s=>s.position).filter(p=>p!==null);
  const bestPosition=validPositions.length>0?Math.min(...validPositions):null;
  const worstPosition=validPositions.length>0?Math.max(...validPositions):null;

  const currentPosition=latest?.position??null;
  const previousPosition=previous?.position??null;
  const delta=currentPosition!==null&&previousPosition!==null
   ?round1(previousPosition-currentPosition)
   :null;

  const totalClicks=series.reduce((acc,s)=>acc+s.clicks,0);
  const totalImpressions=series.reduce((acc,s)=>acc+s.impressions,0);
  const avgCtr=totalImpressions>0?Number((totalClicks/totalImpressions).toFixed(4)):(latest?.ctr||0);

  let cutoffDate='';
  if(latest){
   const ms=Date.parse(`${latest.checkDate}T00:00:00Z`);
   if(Number.isFinite(ms))cutoffDate=new Date(ms-14*86400000).toISOString().slice(0,10);
  }
  const recentSnaps=cutoffDate?series.filter(s=>s.checkDate>=cutoffDate):series;
  const urlStats=new Map();
  for(const s of recentSnaps){
   const items=s.competingUrls&&s.competingUrls.length>0
    ?s.competingUrls
    :(s.rankedUrl?[{url:s.rankedUrl,position:s.position,impressions:s.impressions,clicks:s.clicks}]:[]);
   for(const entry of items){
    const rawUrl=String(entry?.url||'').trim();
    if(!rawUrl)continue;
    const key=normalizeTrafficJoinKey(rawUrl,project.origin)||rawUrl;
    if(!urlStats.has(key)){
     urlStats.set(key,{url:rawUrl,impressions:0,clicks:0,posSum:0,posCount:0});
    }
    const st=urlStats.get(key);
    st.impressions+=Math.max(0,Number(entry.impressions||0));
    st.clicks+=Math.max(0,Number(entry.clicks||0));
    const ep=Number(entry.position);
    if(Number.isFinite(ep)&&ep>0){
     st.posSum+=ep;
     st.posCount+=1;
    }
   }
  }

  let cannibalized=false;
  const competingSummary=[...urlStats.values()]
   .map(u=>({
    url:u.url,
    impressions:u.impressions,
    clicks:u.clicks,
    avgPosition:u.posCount>0?round1(u.posSum/u.posCount):null,
    sharePct:0
   }))
   .sort((a,b)=>(b.impressions-a.impressions)||((a.avgPosition??999)-(b.avgPosition??999)));

  if(competingSummary.length>=2){
   cannibalized=true;
   const imprSum=competingSummary.reduce((acc,u)=>acc+u.impressions,0);
   for(const u of competingSummary){
    u.sharePct=imprSum>0?round1((u.impressions/imprSum)*100):round1(100/competingSummary.length);
   }
   const secondaryShare=competingSummary[1]?.sharePct||0;
   cannibalization.push({
    keywordId:kwId,
    keyword:kw.keyword,
    urlCount:competingSummary.length,
    totalImpressions:imprSum,
    primaryUrl:competingSummary[0].url,
    secondaryUrl:competingSummary[1].url,
    severity:secondaryShare>=25||competingSummary.length>=3?'high':'medium',
    urls:competingSummary
   });
  }

  const rankedUrl=latest?.rankedUrl||'';
  const targetUrl=String((kw.target_url??kw.targetUrl)||'');
  const normRanked=rankedUrl?normalizeTrafficJoinKey(rankedUrl,project.origin):'';
  const normTarget=targetUrl?normalizeTrafficJoinKey(targetUrl,project.origin):'';
  const targetMismatch=Boolean(normRanked&&normTarget&&normRanked!==normTarget);

  keywordRows.push({
   id:kwId,
   keyword:kw.keyword,
   targetUrl,
   tag:String(kw.tag||''),
   currentPosition,
   previousPosition,
   delta,
   bestPosition,
   worstPosition,
   bucket:classifyRankBucket(currentPosition),
   latestDate:latest?.checkDate||null,
   rankedUrl,
   targetMismatch,
   clicks:totalClicks,
   impressions:totalImpressions,
   ctr:avgCtr,
   aiOverview:Boolean(latest?.aiOverview),
   cannibalized,
   competingUrls:competingSummary.slice(0,5),
   competitors:latest?.competitors||[],
   history:series.slice(-60).map(s=>({
    date:s.checkDate,
    position:s.position,
    rankedUrl:s.rankedUrl,
    clicks:s.clicks,
    impressions:s.impressions
   }))
  });
 }

 keywordRows.sort((a,b)=>{
  const pa=a.currentPosition??9999;
  const pb=b.currentPosition??9999;
  if(pa!==pb)return pa-pb;
  return (b.impressions-a.impressions)||a.keyword.localeCompare(b.keyword);
 });

 cannibalization.sort((a,b)=>(b.totalImpressions-a.totalImpressions)||(b.urlCount-a.urlCount));

 const winners=keywordRows
  .filter(r=>typeof r.delta==='number'&&r.delta>=0.5)
  .sort((a,b)=>b.delta-a.delta)
  .slice(0,10);

 const losers=keywordRows
  .filter(r=>typeof r.delta==='number'&&r.delta<=-0.5)
  .sort((a,b)=>a.delta-b.delta)
  .slice(0,10);

 const latestPoint=trend.length>0?trend[trend.length-1]:null;
 const prevPoint=trend.length>1?trend[trend.length-2]:null;

 let top3Count=0;
 let top10Count=0;
 let top20Count=0;
 let top50Count=0;
 let beyond50Count=0;
 let rankedKeywords=0;
 let posSumLatest=0;
 let visSumLatest=0;
 let targetMismatchCount=0;
 let aiOverviewCount=0;
 let totalClicks=0;
 let totalImpressions=0;

 for(const row of keywordRows){
  totalClicks+=row.clicks;
  totalImpressions+=row.impressions;
  if(row.targetMismatch)targetMismatchCount+=1;
  if(row.aiOverview)aiOverviewCount+=1;
  if(row.currentPosition!==null){
   rankedKeywords+=1;
   posSumLatest+=row.currentPosition;
   visSumLatest+=positionToVisibilityWeight(row.currentPosition);
  }
  if(row.bucket==='top3')top3Count+=1;
  else if(row.bucket==='top10')top10Count+=1;
  else if(row.bucket==='top20')top20Count+=1;
  else if(row.bucket==='top50')top50Count+=1;
  else beyond50Count+=1;
 }

 const visibilityScore=kwList.length>0?round1(visSumLatest/kwList.length):0;
 const avgPosition=rankedKeywords>0?round1(posSumLatest/rankedKeywords):null;
 const visibilityDelta=latestPoint&&prevPoint?round1(latestPoint.visibilityScore-prevPoint.visibilityScore):0;
 const positionDelta=latestPoint?.avgPosition!==null&&prevPoint?.avgPosition!==null&&latestPoint&&prevPoint
  ?round2(prevPoint.avgPosition-latestPoint.avgPosition)
  :0;

 return {
  project:{
   id:Number(project.id),
   name:project.name,
   origin:project.origin,
   targetHost:project.target_host??project.targetHost??normalizeTargetHost(project.origin),
   locale:project.locale||'en',
   country:project.country||'us',
   createdAt:project.created_at??project.createdAt??''
  },
  summary:{
   trackedKeywords:kwList.length,
   rankedKeywords,
   visibilityScore,
   visibilityDelta,
   avgPosition,
   positionDelta,
   top3Count,
   top10Count,
   top20Count,
   top50Count,
   beyond50Count,
   cannibalizedCount:cannibalization.length,
   targetMismatchCount,
   aiOverviewCount,
   totalClicks,
   totalImpressions,
   dateCount:trend.length,
   earliestDate:sortedDates[0]||null,
   latestDate:sortedDates[sortedDates.length-1]||null
  },
  trend,
  buckets:[
   {id:'top3',label:'Top 3',count:top3Count},
   {id:'top10',label:'Pos 4-10',count:top10Count},
   {id:'top20',label:'Pos 11-20',count:top20Count},
   {id:'top50',label:'Pos 21-50',count:top50Count},
   {id:'beyond50',label:'51+ / Unranked',count:beyond50Count}
  ],
  winners,
  losers,
  cannibalization,
  keywords:keywordRows
 };
}
