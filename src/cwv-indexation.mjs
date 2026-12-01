import {z} from 'zod';
import {normalizeTrafficJoinKey,parseDelimitedRows,parseNumLoose} from './gsc-ga4-connector.mjs';
import {classifyPageIndexability} from './serp-metrics.mjs';

export const cwvImportSchema=z.object({
 snapshotId:z.number().int().positive().optional(),
 strategy:z.enum(['mobile','desktop']).default('mobile'),
 csvText:z.string().min(1).max(4194304)
}).strict();

export const cwvBatchAuditSchema=z.object({
 snapshotId:z.number().int().positive().optional(),
 strategy:z.enum(['mobile','desktop']).default('mobile'),
 urls:z.array(z.string().url().max(2048)).min(1).max(15).optional(),
 apiKey:z.string().min(1).max(256).optional()
}).strict();

export const sitemapDiffSchema=z.object({
 snapshotId:z.number().int().positive().optional(),
 sitemapXml:z.string().max(4194304).optional(),
 sitemapUrl:z.string().trim().url().max(2048).optional()
}).strict().refine(v=>Boolean((v.sitemapXml&&v.sitemapXml.trim())||(v.sitemapUrl&&v.sitemapUrl.trim())),{
 message:'Provide either pasted Sitemap XML content or a public sitemap.xml URL.'
});

export const indexNowPushUiSchema=z.object({
 snapshotId:z.number().int().positive().optional(),
 host:z.string().trim().min(1).max(253),
 key:z.string().trim().regex(/^[A-Za-z0-9-]{8,128}$/,'IndexNow key must be 8-128 alphanumeric or hyphen characters.'),
 keyLocation:z.string().trim().url().max(2048).optional(),
 urls:z.array(z.string().trim().url().max(2048)).min(1).max(500),
 endpoint:z.string().trim().url().max(512).default('https://api.indexnow.org/indexnow')
}).strict();

function rateCwvMetric(value,goodMax,poorMax){
 if(value===null||value===undefined||!Number.isFinite(Number(value)))return 'UNKNOWN';
 const v=Number(value);
 if(v<=goodMax)return 'GOOD';
 if(v<=poorMax)return 'NEEDS_IMPROVEMENT';
 return 'POOR';
}

export function classifyCwvStatus({lcpMs=null,inpMs=null,cls=null}={}){
 const lcp=rateCwvMetric(lcpMs,2500,4000);
 const inp=rateCwvMetric(inpMs,200,500);
 const clsStatus=rateCwvMetric(cls,0.1,0.25);
 const active=[lcp,inp,clsStatus].filter(s=>s!=='UNKNOWN');
 let overall='UNKNOWN';
 if(active.length>0){
  if(active.includes('POOR'))overall='POOR';
  else if(active.includes('NEEDS_IMPROVEMENT'))overall='NEEDS_IMPROVEMENT';
  else overall='GOOD';
 }
 return {lcp,inp,cls:clsStatus,overall};
}

function normalizeHttpUrl(rawUrl,origin=''){
 const s=String(rawUrl||'').trim();
 if(!s)return '';
 try{
  const parsed=(/^https?:\/\//i.test(s))?new URL(s):(origin&&s.startsWith('/')?new URL(s,origin):null);
  if(parsed&&(parsed.protocol==='http:'||parsed.protocol==='https:')&&!parsed.username&&!parsed.password){
   return parsed.href.slice(0,2048);
  }
 }catch{}
 return '';
}

function parseOptionalMetric(raw,{decimals=0,max=300000}={}){
 const text=String(raw??'').trim();
 if(!text)return null;
 const num=parseNumLoose(text);
 if(!Number.isFinite(num)||num<0||num>max)return null;
 if(decimals>0){
  const f=10**decimals;
  return Math.round(num*f)/f;
 }
 return Math.round(num);
}

export function parseCwvCsv(csvText,{origin='',strategy='mobile'}={}){
 const raw=String(csvText||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 if(!raw)throw Error('CWV CSV input is empty.');
 const rows=parseDelimitedRows(raw);
 if(rows.length<2)throw Error('CWV CSV must contain a header row and at least one URL row.');
 const headers=rows.shift().map(h=>h.trim().toLowerCase());

 const findCol=candidates=>{
  for(const c of candidates){
   const idx=headers.indexOf(c);
   if(idx>=0)return idx;
  }
  return -1;
 };

 const colUrl=findCol(['url','page','address','final url']);
 const colStrategy=findCol(['strategy','device','form_factor','form factor']);
 const colPerf=findCol(['perf_score','performance','perf score','score','lighthouse']);
 const colLcp=findCol(['lcp_ms','lcp','lcp ms','largest contentful paint']);
 const colInp=findCol(['inp_ms','inp','inp ms','interaction to next paint']);
 const colCls=findCol(['cls','cumulative layout shift']);
 const colFcp=findCol(['fcp_ms','fcp','fcp ms','first contentful paint']);
 const colTtfb=findCol(['ttfb_ms','ttfb','ttfb ms','time to first byte']);

 if(colUrl<0)throw Error('CWV CSV requires a URL / Page column.');
 if(colLcp<0&&colInp<0&&colCls<0&&colPerf<0&&colTtfb<0){
  throw Error('CWV CSV requires at least one metric column (lcp_ms, inp_ms, cls, ttfb_ms, or perf_score).');
 }

 const byKey=new Map();
 let count=0;
 for(const cells of rows){
  if(cells.length!==headers.length)continue;
  const safeUrl=normalizeHttpUrl(cells[colUrl],origin);
  if(!safeUrl)continue;
  const rawStrat=colStrategy>=0?String(cells[colStrategy]||'').trim().toLowerCase():'';
  const rowStrategy=(rawStrat==='desktop'||rawStrat==='mobile')?rawStrat:strategy;
  const lcpMs=colLcp>=0?parseOptionalMetric(cells[colLcp],{decimals:0,max:120000}):null;
  const inpMs=colInp>=0?parseOptionalMetric(cells[colInp],{decimals:0,max:60000}):null;
  const cls=colCls>=0?parseOptionalMetric(cells[colCls],{decimals:3,max:20}):null;
  const fcpMs=colFcp>=0?parseOptionalMetric(cells[colFcp],{decimals:0,max:120000}):null;
  const ttfbMs=colTtfb>=0?parseOptionalMetric(cells[colTtfb],{decimals:0,max:120000}):null;
  const perfScore=colPerf>=0?parseOptionalMetric(cells[colPerf],{decimals:0,max:100}):null;
  const status=classifyCwvStatus({lcpMs,inpMs,cls}).overall;

  byKey.set(`${safeUrl}::${rowStrategy}`,{
   url:safeUrl,
   strategy:rowStrategy,
   source:'csv',
   perfScore,
   lcpMs,
   inpMs,
   cls,
   fcpMs,
   ttfbMs,
   overallStatus:status
  });
  count+=1;
  if(count>=5000)break;
 }

 const out=[...byKey.values()];
 if(out.length===0)throw Error('No valid HTTP(S) URL rows found in CWV CSV.');
 return out;
}

function decodeXmlEntities(raw){
 return String(raw||'')
  .replaceAll('&amp;','&')
  .replaceAll('&lt;','<')
  .replaceAll('&gt;','>')
  .replaceAll('&quot;','"')
  .replaceAll('&apos;',"'")
  .trim();
}

export function parseSitemapXmlUrls(xmlText,{maxUrls=50000}={}){
 const raw=String(xmlText||'').trim();
 if(!raw)throw Error('Sitemap XML input is empty.');
 const isSitemapIndex=/<sitemapindex[\s>]/i.test(raw);
 const locRe=/<loc(?:\s[^>]*)?>([\s\S]*?)<\/loc>/gi;
 const seen=new Set();
 const urls=[];
 let match;
 while((match=locRe.exec(raw))!==null){
  let inner=String(match[1]||'').trim();
  if(inner.startsWith('<![CDATA[')&&inner.endsWith(']]>')){
   inner=inner.slice(9,-3).trim();
  }else{
   inner=decodeXmlEntities(inner);
  }
  const safe=normalizeHttpUrl(inner,'');
  if(!safe||seen.has(safe))continue;
  seen.add(safe);
  urls.push(safe);
  if(urls.length>=maxUrls)break;
 }
 if(urls.length===0){
  throw Error('No valid <loc> HTTP(S) URLs found in Sitemap XML.');
 }
 return {isSitemapIndex,urls};
}

function escapeXml(value){
 return String(value??'')
  .replace(/&/g,'&amp;')
  .replace(/</g,'&lt;')
  .replace(/>/g,'&gt;')
  .replace(/"/g,'&quot;')
  .replace(/'/g,'&apos;');
}

export function diffSitemapAgainstCrawl({origin='',sitemapUrls=[],crawlNodes=[]}){
 const siteByKey=new Map();
 for(const rawUrl of (Array.isArray(sitemapUrls)?sitemapUrls:[])){
  const safe=normalizeHttpUrl(rawUrl,origin);
  if(!safe)continue;
  const key=normalizeTrafficJoinKey(safe,origin)||safe;
  if(!siteByKey.has(key))siteByKey.set(key,safe);
 }

 const crawlByKey=new Map();
 let crawlIndexableTotal=0;
 for(const n of (Array.isArray(crawlNodes)?crawlNodes:[])){
  const url=String(n?.url||'').trim();
  if(!url)continue;
  const status=Number(n?.status||0);
  const idxInfo=classifyPageIndexability({
   status,
   url,
   canonical:String(n?.canonical||''),
   robotsMeta:String((n?.robots_meta??n?.robotsMeta)||''),
   xRobotsTag:String((n?.x_robots_tag??n?.xRobotsTag)||'')
  });
  const key=normalizeTrafficJoinKey(url,origin)||url;
  const isIndexable=idxInfo.status==='Indexable';
  if(isIndexable)crawlIndexableTotal+=1;
  crawlByKey.set(key,{
   url,
   key,
   status,
   isIndexable,
   reason:idxInfo.reason||idxInfo.status
  });
 }

 const healthyInBoth=[];
 const pollutedUrls=[];
 const orphanSitemapUrls=[];
 const missingFromSitemapUrls=[];

 for(const [key,locUrl] of siteByKey.entries()){
  const crawled=crawlByKey.get(key)||null;
  if(!crawled){
   orphanSitemapUrls.push({url:locUrl,issue:'NOT_CRAWLED'});
  }else if(crawled.isIndexable){
   healthyInBoth.push(locUrl);
  }else{
   pollutedUrls.push({
    url:locUrl,
    status:crawled.status,
    reason:crawled.reason
   });
  }
 }

 for(const [key,node] of crawlByKey.entries()){
  if(node.isIndexable&&!siteByKey.has(key)){
   missingFromSitemapUrls.push({
    url:node.url,
    status:node.status
   });
  }
 }

 const sitemapTotal=siteByKey.size;
 const sitemapHealthPct=sitemapTotal>0?Math.round((healthyInBoth.length/sitemapTotal)*1000)/10:100;
 const cleanSet=[...new Set([...healthyInBoth,...missingFromSitemapUrls.map(m=>m.url)])].slice(0,50000);
 const cleanSitemapXml=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${cleanSet.map(u=>`  <url><loc>${escapeXml(u)}</loc></url>`).join('\n')}\n</urlset>`;

 return {
  origin,
  summary:{
   sitemapTotal,
   crawlIndexableTotal,
   inBothHealthyCount:healthyInBoth.length,
   pollutedCount:pollutedUrls.length,
   orphanSitemapCount:orphanSitemapUrls.length,
   missingFromSitemapCount:missingFromSitemapUrls.length,
   sitemapHealthPct
  },
  pollutedUrls:pollutedUrls.slice(0,200),
  orphanSitemapUrls:orphanSitemapUrls.slice(0,200),
  missingFromSitemapUrls:missingFromSitemapUrls.slice(0,200),
  cleanSitemapXml,
  charts:{
   diffBreakdown:[
    {id:'healthy',label:'Healthy (In Both)',count:healthyInBoth.length,color:'#157347'},
    {id:'missing',label:'Missing from Sitemap',count:missingFromSitemapUrls.length,color:'#014cd9'},
    {id:'polluted',label:'Polluted (4xx/3xx/Noindex)',count:pollutedUrls.length,color:'#dc2626'},
    {id:'orphan',label:'Uncrawled in Sitemap',count:orphanSitemapUrls.length,color:'#f59e0b'}
   ]
  }
 };
}

function avgNums(vals){
 const nums=vals.filter(v=>v!==null&&v!==undefined&&Number.isFinite(Number(v))).map(Number);
 if(nums.length===0)return null;
 return nums.reduce((s,v)=>s+v,0)/nums.length;
}

export function buildCwvDashboardReport({origin='',records=[],crawlNodes=[]}){
 const list=Array.isArray(records)?records:[];
 const nodes=Array.isArray(crawlNodes)?crawlNodes:[];

 const passCounts={GOOD:0,NEEDS_IMPROVEMENT:0,POOR:0,UNKNOWN:0};
 const metricBuckets={
  lcp:{GOOD:0,NEEDS_IMPROVEMENT:0,POOR:0},
  inp:{GOOD:0,NEEDS_IMPROVEMENT:0,POOR:0},
  cls:{GOOD:0,NEEDS_IMPROVEMENT:0,POOR:0}
 };

 const rows=list.map(r=>{
  const lcpMs=r.lcpMs??r.lcp_ms??null;
  const inpMs=r.inpMs??r.inp_ms??null;
  const cls=r.cls??null;
  const fcpMs=r.fcpMs??r.fcp_ms??null;
  const ttfbMs=r.ttfbMs??r.ttfb_ms??null;
  const perfScore=r.perfScore??r.perf_score??null;
  const statusObj=classifyCwvStatus({lcpMs,inpMs,cls});
  const overall=(r.overallStatus||r.overall_status)&&r.overall_status!=='UNKNOWN'?(r.overallStatus||r.overall_status):statusObj.overall;
  passCounts[overall]=(passCounts[overall]||0)+1;
  if(statusObj.lcp!=='UNKNOWN')metricBuckets.lcp[statusObj.lcp]+=1;
  if(statusObj.inp!=='UNKNOWN')metricBuckets.inp[statusObj.inp]+=1;
  if(statusObj.cls!=='UNKNOWN')metricBuckets.cls[statusObj.cls]+=1;
  return {
   url:String(r.url||''),
   strategy:String(r.strategy||'mobile'),
   source:String(r.source||'csv'),
   perfScore:perfScore!==null?Math.round(Number(perfScore)):null,
   lcpMs:lcpMs!==null?Math.round(Number(lcpMs)):null,
   inpMs:inpMs!==null?Math.round(Number(inpMs)):null,
   cls:cls!==null?Number(Number(cls).toFixed(3)):null,
   fcpMs:fcpMs!==null?Math.round(Number(fcpMs)):null,
   ttfbMs:ttfbMs!==null?Math.round(Number(ttfbMs)):null,
   overallStatus:overall,
   checkedAt:String(r.checkedAt||r.checked_at||'')
  };
 });

 const ttfbBuckets={fast:0,moderate:0,slow:0};
 const crawlTtfbList=[];
 for(const n of nodes){
  const t=Number((n?.ttfb_ms??n?.ttfbMs)||0);
  if(!Number.isFinite(t)||t<=0)continue;
  crawlTtfbList.push({url:String(n.url||''),ttfbMs:Math.round(t),status:Number(n.status||0)});
  if(t<=800)ttfbBuckets.fast+=1;
  else if(t<=1800)ttfbBuckets.moderate+=1;
  else ttfbBuckets.slow+=1;
 }
 crawlTtfbList.sort((a,b)=>b.ttfbMs-a.ttfbMs);

 const knownTotal=passCounts.GOOD+passCounts.NEEDS_IMPROVEMENT+passCounts.POOR;
 const passRatePct=knownTotal>0?Math.round((passCounts.GOOD/knownTotal)*1000)/10:null;
 const avgLcp=avgNums(rows.map(r=>r.lcpMs));
 const avgInp=avgNums(rows.map(r=>r.inpMs));
 const avgCls=avgNums(rows.map(r=>r.cls));
 const avgPerf=avgNums(rows.map(r=>r.perfScore));
 const avgCrawlTtfb=avgNums(crawlTtfbList.map(n=>n.ttfbMs));

 const slowestUrls=rows.length>0
  ?[...rows].sort((a,b)=>((b.lcpMs??b.ttfbMs)??0)-((a.lcpMs??a.ttfbMs)??0)).slice(0,10).map(r=>({
   url:r.url,
   label:(()=>{try{return new URL(r.url).pathname||'/';}catch{return r.url;}})(),
   value:Number((r.lcpMs??r.ttfbMs)||0),
   status:r.overallStatus
  }))
  :crawlTtfbList.slice(0,10).map(n=>({
   url:n.url,
   label:(()=>{try{return new URL(n.url).pathname||'/';}catch{return n.url;}})(),
   value:n.ttfbMs,
   status:n.ttfbMs>1800?'POOR':(n.ttfbMs>800?'NEEDS_IMPROVEMENT':'GOOD')
  }));

 rows.sort((a,b)=>((b.lcpMs??0)-(a.lcpMs??0))||a.url.localeCompare(b.url));

 return {
  origin,
  summary:{
   checkedUrls:rows.length,
   crawledUrls:nodes.length,
   passRatePct,
   goodCount:passCounts.GOOD,
   needsImprovementCount:passCounts.NEEDS_IMPROVEMENT,
   poorCount:passCounts.POOR,
   avgLcpMs:avgLcp!==null?Math.round(avgLcp):null,
   avgInpMs:avgInp!==null?Math.round(avgInp):null,
   avgCls:avgCls!==null?Number(avgCls.toFixed(3)):null,
   avgPerfScore:avgPerf!==null?Math.round(avgPerf):null,
   avgCrawlTtfbMs:avgCrawlTtfb!==null?Math.round(avgCrawlTtfb):null
  },
  records:rows.slice(0,250),
  charts:{
   passBreakdown:[
    {id:'GOOD',label:'Good',count:passCounts.GOOD,color:'#157347'},
    {id:'NEEDS_IMPROVEMENT',label:'Needs Improvement',count:passCounts.NEEDS_IMPROVEMENT,color:'#f59e0b'},
    {id:'POOR',label:'Poor',count:passCounts.POOR,color:'#dc2626'}
   ],
   metricHealth:{
    labels:['LCP','INP','CLS'],
    good:[metricBuckets.lcp.GOOD,metricBuckets.inp.GOOD,metricBuckets.cls.GOOD],
    needsImprovement:[metricBuckets.lcp.NEEDS_IMPROVEMENT,metricBuckets.inp.NEEDS_IMPROVEMENT,metricBuckets.cls.NEEDS_IMPROVEMENT],
    poor:[metricBuckets.lcp.POOR,metricBuckets.inp.POOR,metricBuckets.cls.POOR]
   },
   ttfbHistogram:[
    {label:'Fast (<=800ms)',count:ttfbBuckets.fast,color:'#157347'},
    {label:'Moderate (0.8-1.8s)',count:ttfbBuckets.moderate,color:'#f59e0b'},
    {label:'Slow (>1.8s)',count:ttfbBuckets.slow,color:'#dc2626'}
   ],
   slowestUrls
  }
 };
}
