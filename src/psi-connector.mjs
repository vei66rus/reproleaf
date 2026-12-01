import {z} from 'zod';
import {assertSafePublicUrl} from './network-guard.mjs';

export const psiAuditSchema=z.object({
 url:z.string().url().max(2048),
 strategy:z.enum(['mobile','desktop']).default('mobile'),
 apiKey:z.string().min(1).max(256).optional(),
 allowNetwork:z.boolean().default(false),
 timeoutMs:z.number().int().min(1000).max(60000).default(30000),
 psiResponse:z.record(z.string(),z.unknown()).optional(),
 domPerfReport:z.record(z.string(),z.unknown()).optional()
}).strict().superRefine((val,ctx)=>{
 if(!val.psiResponse&&!val.allowNetwork){
  ctx.addIssue({code:z.ZodIssueCode.custom,message:'Provide psiResponse JSON or set allowNetwork: true (--allow-network).'});
 }
});

export const cruxQuerySchema=z.object({
 url:z.string().url().max(2048),
 strategy:z.enum(['mobile','desktop']).default('mobile'),
 formFactor:z.enum(['PHONE','DESKTOP','TABLET']).optional(),
 originOnly:z.boolean().default(false),
 apiKey:z.string().min(1).max(256).optional(),
 allowNetwork:z.boolean().default(false),
 timeoutMs:z.number().int().min(1000).max(60000).default(20000),
 cruxResponse:z.record(z.string(),z.unknown()).optional()
}).strict().superRefine((val,ctx)=>{
 if(!val.cruxResponse&&!val.allowNetwork){
  ctx.addIssue({code:z.ZodIssueCode.custom,message:'Provide cruxResponse JSON or set allowNetwork: true (--allow-network).'});
 }
});

export const fieldCwvAuditSchema=z.object({
 url:z.string().url().max(2048),
 strategy:z.enum(['mobile','desktop']).default('mobile'),
 apiKey:z.string().min(1).max(256).optional(),
 psiApiKey:z.string().min(1).max(256).optional(),
 cruxApiKey:z.string().min(1).max(256).optional(),
 allowNetwork:z.boolean().default(false),
 timeoutMs:z.number().int().min(1000).max(60000).default(25000),
 psiResponse:z.record(z.string(),z.unknown()).optional(),
 cruxResponse:z.record(z.string(),z.unknown()).optional(),
 playwrightRender:z.object({
  lcpMs:z.number().nullable().optional(),
  cls:z.number().nullable().optional(),
  jsBytes:z.number().nullable().optional(),
  jsKb:z.number().nullable().optional(),
  hiddenWithoutJsPct:z.number().nullable().optional()
 }).passthrough().nullable().optional()
}).strict().superRefine((val,ctx)=>{
 if(!val.psiResponse&&!val.cruxResponse&&!val.allowNetwork){
  ctx.addIssue({code:z.ZodIssueCode.custom,message:'Provide psiResponse/cruxResponse JSON or set allowNetwork: true (--allow-network).'});
 }
});

function sanitizeSecretError(err,secrets=[]){
 let msg=String(err?.message||err||'Upstream request failed');
 for(const s of secrets){
  if(s&&typeof s==='string'&&s.length>=4){
   msg=msg.replaceAll(s,'[REDACTED]');
   msg=msg.replaceAll(encodeURIComponent(s),'[REDACTED]');
  }
 }
 return msg.replace(/([?&]key=)[^&\s]+/gi,'$1[REDACTED]');
}

function readCruxMetric(metrics,key,isCls=false){
 const entry=metrics?.[key];
 if(!entry||typeof entry!=='object')return null;
 const rawPct=entry.percentile??null;
 const numVal=rawPct!==null&&Number.isFinite(Number(rawPct))?Number(rawPct):null;
 const out={
  percentile:rawPct,
  category:entry.category||null
 };
 if(isCls&&numVal!==null){
  out.value=Number((numVal/100).toFixed(2));
 }
 return out;
}

export function extractPsiMetrics(payload){
 const urlMetrics=payload?.loadingExperience?.metrics;
 const originMetrics=payload?.originLoadingExperience?.metrics;
 const hasUrlMetrics=Boolean(urlMetrics&&typeof urlMetrics==='object'&&Object.keys(urlMetrics).length>0);
 const hasOriginMetrics=Boolean(originMetrics&&typeof originMetrics==='object'&&Object.keys(originMetrics).length>0);
 const crux=hasUrlMetrics?urlMetrics:(hasOriginMetrics?originMetrics:{});
 const source=hasUrlMetrics?'url':(hasOriginMetrics?'origin':'none');
 const experienceObj=hasUrlMetrics?payload.loadingExperience:(hasOriginMetrics?payload.originLoadingExperience:null);

 const lhr=payload?.lighthouseResult||{};
 const audits=lhr?.audits||{};
 const perfScore=typeof lhr?.categories?.performance?.score==='number'
  ?Math.round(lhr.categories.performance.score*100)
  :null;

 return {
  performanceScore:perfScore,
  field:{
   source,
   originFallback:source==='origin',
   overallCategory:experienceObj?.overall_category||null,
   lcpMs:readCruxMetric(crux,'LARGEST_CONTENTFUL_PAINT_MS'),
   inpMs:readCruxMetric(crux,'INTERACTION_TO_NEXT_PAINT'),
   cls:readCruxMetric(crux,'CUMULATIVE_LAYOUT_SHIFT_SCORE',true),
   fcpMs:readCruxMetric(crux,'FIRST_CONTENTFUL_PAINT_MS'),
   ttfbMs:readCruxMetric(crux,'EXPERIMENTAL_TIME_TO_FIRST_BYTE')
  },
  lab:{
   lcpMs:typeof audits['largest-contentful-paint']?.numericValue==='number'?Math.round(audits['largest-contentful-paint'].numericValue):null,
   cls:typeof audits['cumulative-layout-shift']?.numericValue==='number'?Number(audits['cumulative-layout-shift'].numericValue.toFixed(4)):null,
   tbtMs:typeof audits['total-blocking-time']?.numericValue==='number'?Math.round(audits['total-blocking-time'].numericValue):null,
   fcpMs:typeof audits['first-contentful-paint']?.numericValue==='number'?Math.round(audits['first-contentful-paint'].numericValue):null,
   speedIndexMs:typeof audits['speed-index']?.numericValue==='number'?Math.round(audits['speed-index'].numericValue):null
  }
 };
}

function classifyCwvValue(value,goodMax,poorMin){
 if(value===null||!Number.isFinite(value))return null;
 if(value<=goodMax)return 'GOOD';
 if(value<=poorMin)return 'NEEDS_IMPROVEMENT';
 return 'POOR';
}

function parseCruxRecordMetric(metrics,key,{goodMax,poorMin,isCls=false}){
 const m=metrics?.[key];
 if(!m||typeof m!=='object')return null;
 const rawP75=m?.percentiles?.p75;
 const numericP75=rawP75!==undefined&&rawP75!==null&&Number.isFinite(Number(rawP75))?Number(rawP75):null;
 const normalized=numericP75===null?null:(isCls?Number(numericP75.toFixed(2)):Math.round(numericP75));
 const bins=Array.isArray(m.histogram)?m.histogram:[];
 const histogram=bins.length>=3
  ?{
   goodPct:Math.round((Number(bins[0]?.density??0))*100),
   needsImprovementPct:Math.round((Number(bins[1]?.density??0))*100),
   poorPct:Math.round((Number(bins[2]?.density??0))*100)
  }
  :null;
 return {
  percentile:normalized,
  ...(isCls?{value:normalized}:{}),
  category:classifyCwvValue(normalized,goodMax,poorMin),
  histogram
 };
}

export function extractCruxRecord(payload,{originFallback=false}={}){
 const rec=payload?.record||payload||{};
 const metrics=rec?.metrics||{};
 const lcpMs=parseCruxRecordMetric(metrics,'largest_contentful_paint',{goodMax:2500,poorMin:4000});
 const inpMs=parseCruxRecordMetric(metrics,'interaction_to_next_paint',{goodMax:200,poorMin:500});
 const cls=parseCruxRecordMetric(metrics,'cumulative_layout_shift',{goodMax:0.1,poorMin:0.25,isCls:true});
 const fcpMs=parseCruxRecordMetric(metrics,'first_contentful_paint',{goodMax:1800,poorMin:3000});
 const ttfbMs=parseCruxRecordMetric(metrics,'experimental_time_to_first_byte',{goodMax:800,poorMin:1800});

 const coreCategories=[lcpMs?.category,inpMs?.category,cls?.category].filter(Boolean);
 let overallCategory=null;
 if(coreCategories.length>0){
  if(coreCategories.includes('POOR'))overallCategory='SLOW';
  else if(coreCategories.includes('NEEDS_IMPROVEMENT'))overallCategory='AVERAGE';
  else overallCategory='FAST';
 }

 const isOrigin=Boolean(originFallback||(!rec?.key?.url&&rec?.key?.origin));
 const period=rec?.collectionPeriod||null;
 return {
  source:isOrigin?'origin':'url',
  originFallback:isOrigin,
  formFactor:rec?.key?.formFactor||null,
  overallCategory,
  collectionPeriod:period?{firstDate:period.firstDate||null,lastDate:period.lastDate||null}:null,
  metrics:{lcpMs,inpMs,cls,fcpMs,ttfbMs}
 };
}

export async function fetchCruxRecord(rawInput,{fetchImpl=fetch,lookupAll}={}){
 const input=cruxQuerySchema.parse(rawInput);
 if(input.cruxResponse){
  return extractCruxRecord(input.cruxResponse,{originFallback:input.originOnly});
 }

 const safeTarget=await assertSafePublicUrl(input.url,{lookupAll});
 const key=input.apiKey||process.env.CRUX_API_KEY||process.env.PSI_API_KEY;
 if(!key){
  throw Error('CrUX API key required (set CRUX_API_KEY / --crux-key or pass cruxResponse JSON).');
 }
 const formFactor=input.formFactor||(input.strategy==='desktop'?'DESKTOP':'PHONE');
 const endpoint=`https://chromeuxreport.googleapis.com/v1/records:queryRecord?key=${encodeURIComponent(key)}`;

 const runQuery=async(bodyPayload)=>{
  let res;
  try{
   res=await fetchImpl(endpoint,{
    method:'POST',
    redirect:'manual',
    signal:AbortSignal.timeout(input.timeoutMs),
    headers:{'content-type':'application/json',accept:'application/json','user-agent':'ReproleafCrUX/1.0'},
    body:JSON.stringify(bodyPayload)
   });
  }catch(err){
   throw Error(sanitizeSecretError(err,[key]));
  }
  return res;
 };

 const primaryBody=input.originOnly
  ?{origin:safeTarget.origin,formFactor}
  :{url:safeTarget.href,formFactor};
 let originFallback=input.originOnly;
 let res=await runQuery(primaryBody);

 if(res.status===404&&!input.originOnly){
  originFallback=true;
  res=await runQuery({origin:safeTarget.origin,formFactor});
 }

 if(!res.ok){
  throw Error(`CrUX API returned HTTP ${res.status}`);
 }
 const payload=await res.json();
 return extractCruxRecord(payload,{originFallback});
}

function correlateDomIssues(metrics,domPerfReport){
 const correlations=[];
 const domFindings=Array.isArray(domPerfReport?.findings)?domPerfReport.findings:[];
 const poorLcp=(metrics.field.lcpMs?.category==='POOR'||(metrics.lab.lcpMs!==null&&metrics.lab.lcpMs>2500));
 const poorCls=(metrics.field.cls?.category==='POOR'||(metrics.lab.cls!==null&&metrics.lab.cls>0.1));
 const poorInp=(metrics.field.inpMs?.category==='POOR'||(metrics.lab.tbtMs!==null&&metrics.lab.tbtMs>200));

 for(const f of domFindings){
  if(poorLcp&&/LCP|HERO|RENDER_BLOCK/i.test(f.code||'')){
   correlations.push({cwv:'LCP',domCode:f.code,message:`LCP bottleneck correlates with DOM finding ${f.code}: ${f.message}`});
  }
  if(poorCls&&/DIMENSION|CLS|WIDTH|HEIGHT|LAYOUT/i.test(f.code||'')){
   correlations.push({cwv:'CLS',domCode:f.code,message:`CLS shift correlates with DOM finding ${f.code}: ${f.message}`});
  }
  if(poorInp&&/DOM_DEPTH|DOM_NODE|MAIN_THREAD|HEAVY_SCRIPT/i.test(f.code||'')){
   correlations.push({cwv:'INP',domCode:f.code,message:`Responsiveness lag correlates with DOM finding ${f.code}: ${f.message}`});
  }
 }
 return correlations;
}

export async function auditPageSpeedWithDom(rawInput,{fetchImpl=fetch,lookupAll}={}){
 const input=psiAuditSchema.parse(rawInput);
 let psiPayload=input.psiResponse;

 if(!psiPayload){
  const safeTarget=await assertSafePublicUrl(input.url,{lookupAll});
  const key=input.apiKey||process.env.PSI_API_KEY;
  const params=new URLSearchParams({
   url:safeTarget.href,
   strategy:input.strategy,
   category:'performance'
  });
  if(key)params.set('key',key);
  const endpoint=`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params.toString()}`;
  let res;
  try{
   res=await fetchImpl(endpoint,{
    method:'GET',
    redirect:'manual',
    signal:AbortSignal.timeout(input.timeoutMs),
    headers:{accept:'application/json','user-agent':'ReproleafPSI/1.0'}
   });
  }catch(err){
   throw Error(sanitizeSecretError(err,[key]));
  }
  if(!res.ok){
   throw Error(`PageSpeed Insights API returned HTTP ${res.status}`);
  }
  psiPayload=await res.json();
 }

 const metrics=extractPsiMetrics(psiPayload);
 const correlations=correlateDomIssues(metrics,input.domPerfReport);
 const findings=[];

 if(metrics.field.lcpMs?.category==='POOR'){
  findings.push({code:'CWV_FIELD_LCP_POOR',severity:'error',message:`CrUX p75 LCP is ${metrics.field.lcpMs.percentile} ms (POOR).`});
 }
 if(metrics.field.inpMs?.category==='POOR'){
  findings.push({code:'CWV_FIELD_INP_POOR',severity:'error',message:`CrUX p75 INP is ${metrics.field.inpMs.percentile} ms (POOR).`});
 }
 if(metrics.field.cls?.category==='POOR'){
  findings.push({code:'CWV_FIELD_CLS_POOR',severity:'error',message:`CrUX p75 CLS (${metrics.field.cls.value??metrics.field.cls.percentile}) is POOR.`});
 }
 if(metrics.performanceScore!==null&&metrics.performanceScore<50){
  findings.push({code:'PSI_LAB_SCORE_LOW',severity:'warning',message:`Lighthouse mobile/desktop performance score is ${metrics.performanceScore}/100.`});
 }

 return {
  ok:findings.every(f=>f.severity!=='error'),
  url:input.url,
  strategy:input.strategy,
  metrics,
  domCorrelations:correlations,
  findings
 };
}

function isSsrfError(err){
 if(err?.name==='NetworkGuardError')return true;
 return /private|reserved|loopback|protocol|metadata|hostname|literal|credentials|invalid url/i.test(String(err?.message||''));
}

export async function auditFieldCwv(rawInput,{fetchImpl=fetch,lookupAll}={}){
 const input=fieldCwvAuditSchema.parse(rawInput);
 const resolvedPsiKey=input.psiApiKey||input.apiKey||process.env.PSI_API_KEY;
 const resolvedCruxKey=input.cruxApiKey||input.apiKey||process.env.CRUX_API_KEY||process.env.PSI_API_KEY;

 let cruxData=null;
 let cruxError=null;
 if(input.cruxResponse){
  cruxData=extractCruxRecord(input.cruxResponse);
 }else if(input.allowNetwork&&resolvedCruxKey){
  try{
   cruxData=await fetchCruxRecord({
    url:input.url,
    strategy:input.strategy,
    apiKey:resolvedCruxKey,
    allowNetwork:true,
    timeoutMs:input.timeoutMs
   },{fetchImpl,lookupAll});
  }catch(err){
   if(isSsrfError(err))throw err;
   cruxError=sanitizeSecretError(err,[resolvedCruxKey]);
  }
 }

 let psiData=null;
 let psiError=null;
 if(input.psiResponse){
  psiData=extractPsiMetrics(input.psiResponse);
 }else if(input.allowNetwork){
  try{
   const psiRes=await auditPageSpeedWithDom({
    url:input.url,
    strategy:input.strategy,
    ...(resolvedPsiKey?{apiKey:resolvedPsiKey}:{}),
    allowNetwork:true,
    timeoutMs:input.timeoutMs
   },{fetchImpl,lookupAll});
   psiData=psiRes.metrics;
  }catch(err){
   if(isSsrfError(err))throw err;
   psiError=sanitizeSecretError(err,[resolvedPsiKey]);
  }
 }

 if(!cruxData&&!psiData){
  throw Error(psiError||cruxError||'Unable to retrieve CrUX or PSI telemetry.');
 }

 const psiField=psiData?.field||null;
 const cruxMetrics=cruxData?.metrics||{};
 const hasCruxField=Boolean(cruxMetrics.lcpMs||cruxMetrics.inpMs||cruxMetrics.cls||cruxMetrics.fcpMs||cruxMetrics.ttfbMs);
 const hasPsiField=Boolean(psiField&&psiField.source&&psiField.source!=='none');

 const field={
  source:hasCruxField?cruxData.source:(psiField?.source||'none'),
  originFallback:hasCruxField?cruxData.originFallback:Boolean(psiField?.originFallback),
  overallCategory:cruxData?.overallCategory||psiField?.overallCategory||null,
  collectionPeriod:cruxData?.collectionPeriod||null,
  lcpMs:cruxMetrics.lcpMs||psiField?.lcpMs||null,
  inpMs:cruxMetrics.inpMs||psiField?.inpMs||null,
  cls:cruxMetrics.cls||psiField?.cls||null,
  fcpMs:cruxMetrics.fcpMs||psiField?.fcpMs||null,
  ttfbMs:cruxMetrics.ttfbMs||psiField?.ttfbMs||null
 };

 const lab={
  performanceScore:psiData?.performanceScore??null,
  lcpMs:psiData?.lab?.lcpMs??null,
  cls:psiData?.lab?.cls??null,
  tbtMs:psiData?.lab?.tbtMs??null,
  fcpMs:psiData?.lab?.fcpMs??null,
  speedIndexMs:psiData?.lab?.speedIndexMs??null
 };

 const localPlaywright=input.playwrightRender
  ?{
   lcpMs:input.playwrightRender.lcpMs??null,
   cls:input.playwrightRender.cls??null,
   jsKb:typeof input.playwrightRender.jsKb==='number'
    ?Math.round(input.playwrightRender.jsKb)
    :(typeof input.playwrightRender.jsBytes==='number'?Math.round(input.playwrightRender.jsBytes/1024):null),
   hiddenWithoutJsPct:input.playwrightRender.hiddenWithoutJsPct??null
  }
  :null;

 const dataSources=[];
 if(hasCruxField)dataSources.push('crux');
 if(hasPsiField)dataSources.push('psi-field');
 if(psiData?.lab&&(lab.performanceScore!==null||lab.lcpMs!==null))dataSources.push('psi-lab');
 if(localPlaywright)dataSources.push('playwright');

 const findings=[];
 if(field.lcpMs?.category==='POOR'){
  findings.push({code:'CWV_FIELD_LCP_POOR',severity:'error',url:input.url,message:`CrUX 28-day p75 LCP is ${field.lcpMs.percentile} ms (POOR).`});
 }else if(field.lcpMs?.category==='NEEDS_IMPROVEMENT'){
  findings.push({code:'CWV_FIELD_LCP_NEEDS_IMPROVEMENT',severity:'warning',url:input.url,message:`CrUX 28-day p75 LCP is ${field.lcpMs.percentile} ms (NEEDS IMPROVEMENT).`});
 }

 if(field.inpMs?.category==='POOR'){
  findings.push({code:'CWV_FIELD_INP_POOR',severity:'error',url:input.url,message:`CrUX 28-day p75 INP is ${field.inpMs.percentile} ms (POOR).`});
 }else if(field.inpMs?.category==='NEEDS_IMPROVEMENT'){
  findings.push({code:'CWV_FIELD_INP_NEEDS_IMPROVEMENT',severity:'warning',url:input.url,message:`CrUX 28-day p75 INP is ${field.inpMs.percentile} ms (NEEDS IMPROVEMENT).`});
 }

 const clsDisplay=field.cls?.value??field.cls?.percentile;
 if(field.cls?.category==='POOR'){
  findings.push({code:'CWV_FIELD_CLS_POOR',severity:'error',url:input.url,message:`CrUX 28-day p75 CLS is ${clsDisplay} (POOR).`});
 }else if(field.cls?.category==='NEEDS_IMPROVEMENT'){
  findings.push({code:'CWV_FIELD_CLS_NEEDS_IMPROVEMENT',severity:'warning',url:input.url,message:`CrUX 28-day p75 CLS is ${clsDisplay} (NEEDS IMPROVEMENT).`});
 }

 if(field.fcpMs?.category==='POOR'){
  findings.push({code:'CWV_FIELD_FCP_POOR',severity:'warning',url:input.url,message:`CrUX 28-day p75 FCP is ${field.fcpMs.percentile} ms (POOR).`});
 }
 if(field.ttfbMs?.category==='POOR'){
  findings.push({code:'CWV_FIELD_TTFB_POOR',severity:'warning',url:input.url,message:`CrUX 28-day p75 TTFB is ${field.ttfbMs.percentile} ms (POOR).`});
 }
 if(lab.performanceScore!==null&&lab.performanceScore<50){
  findings.push({code:'PSI_LAB_SCORE_LOW',severity:'warning',url:input.url,message:`Lighthouse ${input.strategy} performance score is ${lab.performanceScore}/100.`});
 }

 return {
  ok:findings.every(f=>f.severity!=='error'),
  url:input.url,
  strategy:input.strategy,
  dataSources,
  field,
  lab,
  localPlaywright,
  findings
 };
}

export const cruxHistorySchema=z.object({
 url:z.string().url().max(2048),
 strategy:z.enum(['mobile','desktop']).default('mobile'),
 originOnly:z.boolean().default(false),
 apiKey:z.string().min(1).max(256).optional(),
 allowNetwork:z.boolean().default(false),
 timeoutMs:z.number().int().min(1000).max(60000).default(20000),
 cruxHistoryResponse:z.record(z.string(),z.unknown()).optional()
}).strict().superRefine((val,ctx)=>{
 if(!val.cruxHistoryResponse&&!val.allowNetwork){
  ctx.addIssue({code:z.ZodIssueCode.custom,message:'Provide cruxHistoryResponse JSON or set allowNetwork: true (--allow-network).'});
 }
});

function formatCruxDate(d){
 if(!d||typeof d!=='object')return '';
 const y=Number(d.year||0);
 const m=String(Number(d.month||0)).padStart(2,'0');
 const day=String(Number(d.day||0)).padStart(2,'0');
 return y>0?`${y}-${m}-${day}`:'';
}

function readP75SeriesVal(seriesObj,idx,isCls=false){
 const raw=seriesObj?.percentilesTimeseries?.p75s?.[idx];
 if(raw===null||raw===undefined||raw==='')return null;
 const num=Number(raw);
 if(!Number.isFinite(num))return null;
 return isCls?Number(num.toFixed(2)):Math.round(num);
}

export function parseCruxHistoryResponse(payload,{originFallback=false}={}){
 const rec=payload?.record||{};
 const periods=Array.isArray(rec?.collectionPeriods)?rec.collectionPeriods:[];
 const metrics=rec?.metrics||{};
 const points=[];
 for(let i=0;i<periods.length;i++){
  const p=periods[i];
  points.push({
   startDate:formatCruxDate(p?.firstDate),
   endDate:formatCruxDate(p?.lastDate),
   lcpMs:readP75SeriesVal(metrics.largest_contentful_paint,i,false),
   inpMs:readP75SeriesVal(metrics.interaction_to_next_paint,i,false),
   cls:readP75SeriesVal(metrics.cumulative_layout_shift,i,true),
   fcpMs:readP75SeriesVal(metrics.first_contentful_paint,i,false),
   ttfbMs:readP75SeriesVal(metrics.experimental_time_to_first_byte,i,false)
  });
 }

 const validPoints=points.filter(pt=>pt.lcpMs!==null||pt.inpMs!==null||pt.cls!==null||pt.fcpMs!==null||pt.ttfbMs!==null);
 const oldest=validPoints[0]||null;
 const latest=validPoints[validPoints.length-1]||null;
 const numDelta=(a,b,digits=0)=>a!==null&&b!==null?Number((a-b).toFixed(digits)):null;
 const deltas=oldest&&latest
  ?{
   lcpMs:numDelta(latest.lcpMs,oldest.lcpMs,0),
   inpMs:numDelta(latest.inpMs,oldest.inpMs,0),
   cls:numDelta(latest.cls,oldest.cls,2),
   ttfbMs:numDelta(latest.ttfbMs,oldest.ttfbMs,0)
  }
  :null;

 const regressions=[];
 if(deltas){
  if(deltas.lcpMs!==null&&(deltas.lcpMs>=300||(latest.lcpMs>4000&&oldest.lcpMs<=4000))){
   regressions.push({metric:'LCP',delta:deltas.lcpMs,oldest:oldest.lcpMs,latest:latest.lcpMs,severity:latest.lcpMs>4000?'error':'warning',message:`25-week LCP regressed by +${deltas.lcpMs} ms (${oldest.lcpMs} -> ${latest.lcpMs} ms).`});
  }
  if(deltas.inpMs!==null&&(deltas.inpMs>=50||(latest.inpMs>500&&oldest.inpMs<=500))){
   regressions.push({metric:'INP',delta:deltas.inpMs,oldest:oldest.inpMs,latest:latest.inpMs,severity:latest.inpMs>500?'error':'warning',message:`25-week INP regressed by +${deltas.inpMs} ms (${oldest.inpMs} -> ${latest.inpMs} ms).`});
  }
  if(deltas.cls!==null&&(deltas.cls>=0.05||(latest.cls>0.25&&oldest.cls<=0.25))){
   regressions.push({metric:'CLS',delta:deltas.cls,oldest:oldest.cls,latest:latest.cls,severity:latest.cls>0.25?'error':'warning',message:`25-week CLS regressed by +${deltas.cls} (${oldest.cls} -> ${latest.cls}).`});
  }
 }

 const isOrigin=Boolean(originFallback||(!rec?.key?.url&&rec?.key?.origin));
 return {
  ok:regressions.every(r=>r.severity!=='error'),
  source:isOrigin?'origin':'url',
  originFallback:isOrigin,
  formFactor:rec?.key?.formFactor||null,
  pointCount:points.length,
  points,
  oldest,
  latest,
  deltas,
  regressions
 };
}

export async function fetchCruxHistory(rawInput,{fetchImpl=fetch,lookupAll}={}){
 const input=cruxHistorySchema.parse(rawInput);
 if(input.cruxHistoryResponse){
  return parseCruxHistoryResponse(input.cruxHistoryResponse,{originFallback:input.originOnly});
 }

 const safeTarget=await assertSafePublicUrl(input.url,{lookupAll});
 const key=input.apiKey||process.env.CRUX_API_KEY||process.env.PSI_API_KEY;
 if(!key){
  throw Error('CrUX API key required (set CRUX_API_KEY / PSI_API_KEY / BYOK psi vault or pass cruxHistoryResponse JSON).');
 }
 const formFactor=input.strategy==='desktop'?'DESKTOP':'PHONE';
 const endpoint='https://chromeuxreport.googleapis.com/v1/records:queryHistoryRecord';
 await assertSafePublicUrl(endpoint,{lookupAll});

 const runQuery=async bodyPayload=>{
  let res;
  try{
   res=await fetchImpl(endpoint,{
    method:'POST',
    redirect:'manual',
    signal:AbortSignal.timeout(input.timeoutMs),
    headers:{
     'Content-Type':'application/json',
     Accept:'application/json',
     'X-Goog-Api-Key':key,
     'User-Agent':'ReproleafCrUX/3.0'
    },
    body:JSON.stringify(bodyPayload)
   });
  }catch(err){
   throw Error(sanitizeSecretError(err,[key]));
  }
  return res;
 };

 const primaryBody=input.originOnly
  ?{origin:safeTarget.origin,formFactor}
  :{url:safeTarget.href,formFactor};
 let originFallback=input.originOnly;
 let res=await runQuery(primaryBody);
 if(res.status===404&&!input.originOnly){
  originFallback=true;
  res=await runQuery({origin:safeTarget.origin,formFactor});
 }
 if(!res.ok){
  throw Error(`CrUX History API returned HTTP ${res.status}`);
 }
 const payload=await res.json();
 return parseCruxHistoryResponse(payload,{originFallback});
}
