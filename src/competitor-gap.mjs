import {z} from 'zod';
import {parseDelimitedRows,parseNumLoose} from './gsc-ga4-connector.mjs';

const GAP_META=[
 {id:'missing',label:'Missing',color:'#dc2626'},
 {id:'untapped',label:'Untapped',color:'#7c3aed'},
 {id:'weak',label:'Weak',color:'#f59e0b'},
 {id:'strong',label:'Strong',color:'#157347'},
 {id:'shared',label:'Shared',color:'#0284c7'},
 {id:'unique',label:'Unique',color:'#014cd9'}
];

export const competitorImportSchema=z.object({
 snapshotId:z.number().int().positive().optional(),
 competitorOrigin:z.string().trim().url().max(2048).refine(v=>{
  try{
   const u=new URL(v);
   return (u.protocol==='http:'||u.protocol==='https:')&&!u.username&&!u.password;
  }catch{
   return false;
  }
 },'Use a public HTTP(S) competitor origin URL without credentials.'),
 competitorName:z.string().trim().max(120).optional(),
 csvText:z.string().min(1).max(4194304),
 format:z.enum(['auto','semrush','ahrefs','simple']).default('auto')
}).strict();

export function normalizeHostLabel(rawUrlOrHost){
 const s=String(rawUrlOrHost||'').trim();
 if(!s)return '';
 try{
  const parsed=new URL(/^https?:\/\//i.test(s)?s:`https://${s}`);
  return parsed.hostname.replace(/^www\./i,'').toLowerCase();
 }catch{
  return s.replace(/^www\./i,'').split(/[/:?#]/)[0].toLowerCase();
 }
}

function resolveAbsoluteUrl(rawUrl,origin){
 const clean=String(rawUrl||'').trim();
 if(!clean)return '';
 if(/^https?:\/\//i.test(clean)){
  try{
   const parsed=new URL(clean);
   if(parsed.protocol==='http:'||parsed.protocol==='https:')return parsed.href.slice(0,2048);
  }catch{}
  return '';
 }
 if(origin&&clean.startsWith('/')){
  try{return new URL(clean,origin).href.slice(0,2048);}catch{}
 }
 return '';
}

export function parseCompetitorKeywordsCsv(csvText,{competitorOrigin='',format='auto'}={}){
 const raw=String(csvText||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 if(!raw)throw Error('Competitor CSV input is empty.');
 const rows=parseDelimitedRows(raw);
 if(rows.length<2)throw Error('Competitor CSV must include a header row and at least one keyword row.');
 const headers=rows.shift().map(h=>h.trim().toLowerCase());

 const findCol=candidates=>{
  for(const c of candidates){
   const idx=headers.indexOf(c);
   if(idx>=0)return idx;
  }
  return -1;
 };

 const colKeyword=findCol(['keyword','top queries','query','phrase','search term','term']);
 const colPos=findCol(['position','current position','pos','rank','avg position','average position']);
 const colVol=findCol(['search volume','volume','vol','monthly volume','impressions']);
 const colTraffic=findCol(['traffic','current organic traffic','organic traffic','est traffic','clicks']);
 const colUrl=findCol(['url','current url','page','ranked url','target url','landing page']);

 if(colKeyword<0||colPos<0){
  throw Error(`CSV (${format}) requires Keyword/Query and Position columns.`);
 }

 let safeOrigin='';
 if(competitorOrigin){
  try{safeOrigin=new URL(competitorOrigin).origin;}catch{}
 }

 const byKw=new Map();
 let count=0;
 for(const cells of rows){
  if(cells.length!==headers.length)continue;
  const kwRaw=String(cells[colKeyword]||'').trim().replace(/\s+/g,' ');
  if(!kwRaw)continue;
  const kwKey=kwRaw.toLowerCase().slice(0,240);
  const posVal=parseNumLoose(cells[colPos]);
  if(!Number.isFinite(posVal)||posVal<=0||posVal>1000)continue;
  const pos=Math.round(posVal*10)/10;

  let volume=0;
  if(colVol>=0){
   const v=parseNumLoose(cells[colVol]);
   if(Number.isFinite(v)&&v>0)volume=Math.round(v);
  }
  let traffic=0;
  if(colTraffic>=0){
   const t=parseNumLoose(cells[colTraffic]);
   if(Number.isFinite(t)&&t>0)traffic=Math.round(t);
  }
  const rankedUrl=colUrl>=0?resolveAbsoluteUrl(cells[colUrl],safeOrigin):'';

  const prev=byKw.get(kwKey);
  if(!prev){
   byKw.set(kwKey,{keyword:kwKey,position:pos,volume,traffic,rankedUrl});
  }else{
   const better=pos<prev.position;
   prev.position=better?pos:prev.position;
   prev.volume=Math.max(prev.volume,volume);
   prev.traffic+=traffic;
   if(better&&rankedUrl)prev.rankedUrl=rankedUrl;
   else if(!prev.rankedUrl&&rankedUrl)prev.rankedUrl=rankedUrl;
  }
  count+=1;
  if(count>=15000)break;
 }

 const out=[...byKw.values()];
 if(out.length===0)throw Error('No valid competitor keyword rows with numeric positions found in CSV.');
 return out;
}

function summarizeKwBuckets(kwList){
 let top3=0,top10=0,top20=0,beyond20=0,estTraffic=0;
 for(const k of kwList){
  const p=Number(k.position);
  estTraffic+=Math.max(0,Number(k.traffic||0));
  if(!Number.isFinite(p)||p<=0)continue;
  if(p<=3.5)top3+=1;
  else if(p<=10.5)top10+=1;
  else if(p<=20.5)top20+=1;
  else beyond20+=1;
 }
 return {rankedKeywords:kwList.length,top3Count:top3,top10Count:top10,top20Count:top20,beyond20Count:beyond20,estTraffic};
}

function computePriority({bucket,overlapRatio,volume,traffic,bestCompPos,ourPos}){
 const bucketBase=bucket==='missing'?52:(bucket==='untapped'?44:(bucket==='weak'?36:(bucket==='shared'?22:(bucket==='unique'?16:12))));
 const volSignal=Math.min(24,Math.round(Math.log10(Math.max(10,volume||traffic||10))*6));
 const overlapSignal=Math.round(overlapRatio*14);
 const rankSignal=Number.isFinite(bestCompPos)?Math.max(0,Math.round((21-Math.min(20,bestCompPos))*0.6)):0;
 const gapSignal=bucket==='weak'&&Number.isFinite(ourPos)&&Number.isFinite(bestCompPos)
  ?Math.min(10,Math.max(0,Math.round((ourPos-bestCompPos)/3)))
  :0;
 return Math.max(1,Math.min(100,bucketBase+volSignal+overlapSignal+rankSignal+gapSignal));
}

export function buildCompetitorGapReport({ourOrigin='',ourMetrics=null,ourKeywords=[],competitors=[]}){
 const ourHost=normalizeHostLabel(ourOrigin)||'target-site';
 const ourMap=new Map();
 for(const raw of (Array.isArray(ourKeywords)?ourKeywords:[])){
  const kw=String(raw?.keyword||'').trim().toLowerCase();
  const pos=Number(raw?.position);
  if(!kw||!Number.isFinite(pos)||pos<=0)continue;
  const vol=Math.max(0,Math.round(Number(raw?.volume||raw?.impressions||0)));
  const tr=Math.max(0,Math.round(Number(raw?.traffic||raw?.clicks||0)));
  const url=String(raw?.url||raw?.rankedUrl||'').trim();
  const prev=ourMap.get(kw);
  if(!prev||pos<prev.position){
   ourMap.set(kw,{keyword:kw,position:Math.round(pos*10)/10,volume:Math.max(vol,prev?.volume||0),traffic:Math.max(tr,prev?.traffic||0),url:url||(prev?.url||'')});
  }
 }

 const normalizedComps=(Array.isArray(competitors)?competitors:[]).map(c=>{
  const host=normalizeHostLabel(c.host||c.origin)||'competitor';
  const kwMap=new Map();
  for(const r of (Array.isArray(c.keywords)?c.keywords:[])){
   const kw=String(r?.keyword||'').trim().toLowerCase();
   const pos=Number(r?.position);
   if(!kw||!Number.isFinite(pos)||pos<=0)continue;
   kwMap.set(kw,{
    keyword:kw,
    position:Math.round(pos*10)/10,
    volume:Math.max(0,Math.round(Number(r?.volume||0))),
    traffic:Math.max(0,Math.round(Number(r?.traffic||0))),
    rankedUrl:String(r?.rankedUrl||r?.url||'').trim()
   });
  }
  return {
   id:c.id??null,
   origin:String(c.origin||(host?`https://${host}`:'')),
   host,
   name:String(c.name||host),
   updatedAt:String(c.updatedAt||''),
   sourceType:String(c.sourceType||'csv'),
   metrics:c.metrics||null,
   kwMap
  };
 });

 const unionKeys=new Set(ourMap.keys());
 for(const comp of normalizedComps){
  for(const k of comp.kwMap.keys())unionKeys.add(k);
 }

 const bucketCounts={missing:0,untapped:0,weak:0,strong:0,shared:0,unique:0};
 const compOverlapCounts=new Map(normalizedComps.map(c=>[c.host,0]));
 let ourOverlapCount=0;
 const allRows=[];

 for(const kw of unionKeys){
  const ourEntry=ourMap.get(kw)||null;
  const ourPos=ourEntry?ourEntry.position:null;
  let maxVol=ourEntry?ourEntry.volume:0;
  let maxTr=ourEntry?ourEntry.traffic:0;
  let rankedComps=0;
  let bestCompPos=Infinity;
  let bestCompHost='';
  let bestCompUrl='';
  const positionsByHost={};

  for(const comp of normalizedComps){
   const hit=comp.kwMap.get(kw)||null;
   if(hit){
    positionsByHost[comp.host]=hit.position;
    rankedComps+=1;
    maxVol=Math.max(maxVol,hit.volume);
    maxTr=Math.max(maxTr,hit.traffic);
    if(hit.position<bestCompPos){
     bestCompPos=hit.position;
     bestCompHost=comp.host;
     bestCompUrl=hit.rankedUrl;
    }
    if(ourPos!==null){
     compOverlapCounts.set(comp.host,(compOverlapCounts.get(comp.host)||0)+1);
    }
   }else{
    positionsByHost[comp.host]=null;
   }
  }
  if(ourPos!==null&&rankedComps>0)ourOverlapCount+=1;

  let bucket='shared';
  if(ourPos===null){
   if(normalizedComps.length>=2){
    bucket=rankedComps===normalizedComps.length?'missing':'untapped';
   }else{
    bucket=bestCompPos<=20?'missing':'untapped';
   }
  }else if(rankedComps===0){
   bucket='unique';
  }else if(ourPos>bestCompPos+0.5){
   bucket='weak';
  }else if(ourPos+0.5<bestCompPos){
   bucket='strong';
  }else{
   bucket='shared';
  }

  bucketCounts[bucket]+=1;
  const safeBest=Number.isFinite(bestCompPos)?bestCompPos:null;
  const overlapRatio=normalizedComps.length>0?rankedComps/normalizedComps.length:0;
  const priority=computePriority({bucket,overlapRatio,volume:maxVol,traffic:maxTr,bestCompPos:safeBest,ourPos});

  allRows.push({
   keyword:kw,
   bucket,
   volume:maxVol,
   traffic:maxTr,
   ourPosition:ourPos,
   ourUrl:ourEntry?ourEntry.url:'',
   bestCompPosition:safeBest,
   bestCompHost,
   bestCompUrl,
   rankedCompetitors:rankedComps,
   positionsByHost,
   priority
  });
 }

 allRows.sort((a,b)=>(b.priority-a.priority)||(b.volume-a.volume)||a.keyword.localeCompare(b.keyword));

 const unionCount=unionKeys.size;
 const compTotal=normalizedComps.length;
 const ourBuckets=summarizeKwBuckets([...ourMap.values()]);
 const domainComparison=[
  {
   host:ourHost,
   origin:ourOrigin||`https://${ourHost}`,
   name:ourHost,
   isTarget:true,
   hasCrawl:Boolean(ourMetrics&&ourMetrics.hasCrawl),
   healthScore:ourMetrics?.healthScore??null,
   geoScore:ourMetrics?.geoScore??null,
   crawledPages:Number(ourMetrics?.crawledPages||0),
   indexableShare:ourMetrics?.indexableShare??null,
   avgWordCount:Number(ourMetrics?.avgWordCount||0),
   referringDomains:Number(ourMetrics?.referringDomains||0),
   ...ourBuckets,
   overlapPct:ourMap.size>0&&compTotal>0?Math.round((ourOverlapCount/ourMap.size)*1000)/10:0
  },
  ...normalizedComps.map(c=>{
   const b=summarizeKwBuckets([...c.kwMap.values()]);
   const sharedCnt=compOverlapCounts.get(c.host)||0;
   const denom=ourMap.size>0?Math.max(1,c.kwMap.size):0;
   return {
    id:c.id,
    host:c.host,
    origin:c.origin,
    name:c.name,
    isTarget:false,
    hasCrawl:Boolean(c.metrics&&c.metrics.hasCrawl),
    healthScore:c.metrics?.healthScore??null,
    geoScore:c.metrics?.geoScore??null,
    crawledPages:Number(c.metrics?.crawledPages||0),
    indexableShare:c.metrics?.indexableShare??null,
    avgWordCount:Number(c.metrics?.avgWordCount||0),
    referringDomains:Number(c.metrics?.referringDomains||0),
    ...b,
    overlapPct:denom>0?Math.round((sharedCnt/denom)*1000)/10:0
   };
  })
 ];

 const maxKwCount=Math.max(1,...domainComparison.map(d=>d.rankedKeywords));
 const radarSeries=domainComparison.slice(0,5).map(d=>{
  const top10Pct=d.rankedKeywords>0?Math.round(((d.top3Count+d.top10Count)/d.rankedKeywords)*100):0;
  const reachPct=Math.round((d.rankedKeywords/maxKwCount)*100);
  return {
   label:d.host,
   host:d.host,
   isTarget:d.isTarget,
   values:[
    d.healthScore!==null?Math.round(d.healthScore):0,
    d.geoScore!==null?Math.round(d.geoScore):0,
    top10Pct,
    reachPct,
    d.indexableShare!==null?Math.round(d.indexableShare):0
   ]
  };
 });

 const opportunityScatter=allRows
  .filter(r=>(r.bucket==='missing'||r.bucket==='untapped'||r.bucket==='weak')&&r.bestCompPosition!==null)
  .slice(0,80)
  .map(r=>({
   keyword:r.keyword,
   bucket:r.bucket,
   x:r.bestCompPosition,
   y:Math.max(1,r.volume||r.traffic||10),
   priority:r.priority,
   bestCompHost:r.bestCompHost,
   bestCompUrl:r.bestCompUrl
  }));

 return {
  ourHost,
  ourOrigin:ourOrigin||`https://${ourHost}`,
  summary:{
   competitorCount:compTotal,
   unionKeywords:unionCount,
   ourKeywordCount:ourMap.size,
   missingCount:bucketCounts.missing,
   untappedCount:bucketCounts.untapped,
   weakCount:bucketCounts.weak,
   strongCount:bucketCounts.strong,
   sharedCount:bucketCounts.shared,
   uniqueCount:bucketCounts.unique,
   overlapPct:ourMap.size>0&&compTotal>0?Math.round((ourOverlapCount/ourMap.size)*1000)/10:0
  },
  domainComparison,
  keywords:allRows.slice(0,500),
  totalKeywordRows:allRows.length,
  charts:{
   gapBreakdown:GAP_META.map(m=>({
    id:m.id,
    label:m.label,
    count:bucketCounts[m.id]||0,
    color:m.color
   })),
   radar:{
    labels:['Health Score','AI / GEO','Top-10 Share','Keyword Reach','Indexability'],
    series:radarSeries
   },
   positionBuckets:{
    labels:['Top 3','4-10','11-20','21+'],
    series:domainComparison.slice(0,5).map(d=>({
     label:d.host,
     host:d.host,
     isTarget:d.isTarget,
     values:[d.top3Count,d.top10Count,d.top20Count,d.beyond20Count]
    }))
   },
   opportunityScatter
  }
 };
}
