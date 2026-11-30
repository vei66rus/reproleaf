import {auditRawVsRenderedHtml} from './hydration-diff-audit.mjs';
import {assertSafePublicUrl} from './network-guard.mjs';

function toNonNegNumber(val,decimals=null){
 if(val===null||val===undefined||typeof val==='boolean'||Array.isArray(val))return null;
 if(typeof val==='string'&&val.trim()==='')return null;
 const n=Number(val);
 if(!Number.isFinite(n)||n<0)return null;
 return decimals===null?Math.round(n):Number(n.toFixed(decimals));
}

export function evaluateRenderTelemetry(telemetry,{rawWordCount=0,renderedWordCount=0,url=''}={}){
 const safeRaw=Math.max(0,Number.isFinite(Number(rawWordCount))?Number(rawWordCount):0);
 const safeRendered=Math.max(0,Number.isFinite(Number(renderedWordCount))?Number(renderedWordCount):0);
 const hiddenWithoutJsPct=safeRendered>0
  ?Math.max(0,Math.min(100,Math.round(((safeRendered-safeRaw)/safeRendered)*100)))
  :0;

 const t=telemetry&&typeof telemetry==='object'?telemetry:{};
 const lcpMs=toNonNegNumber(t.lcpMs);
 const cls=toNonNegNumber(t.cls,4);
 const jsRequestCount=toNonNegNumber(t.jsRequestCount);
 const jsTransferBytes=toNonNegNumber(t.jsTransferBytes);
 const cssTransferBytes=toNonNegNumber(t.cssTransferBytes);
 const totalTransferBytes=toNonNegNumber(t.totalTransferBytes);
 const renderBlockingScripts=toNonNegNumber(t.renderBlockingScripts)??0;
 const renderBlockingStylesheets=toNonNegNumber(t.renderBlockingStylesheets)??0;
 const renderBlockingCount=renderBlockingScripts+renderBlockingStylesheets;
 const jsTransferKb=jsTransferBytes!==null?Number((jsTransferBytes/1024).toFixed(1)):null;

 const normalized={
  lcpMs,
  lcpElement:typeof t.lcpElement==='string'&&t.lcpElement?t.lcpElement.slice(0,120):null,
  cls,
  jsRequestCount,
  jsTransferBytes,
  jsTransferKb,
  cssTransferBytes,
  totalTransferBytes,
  renderBlockingScripts,
  renderBlockingStylesheets,
  renderBlockingCount,
  hiddenWithoutJsPct
 };

 const findings=[];
 if(lcpMs!==null&&lcpMs>4000){
  findings.push({
   code:'CWV_POOR_LCP',
   severity:'error',
   url,
   message:`Rendered LCP measured ${lcpMs} ms (poor > 4000 ms).`
  });
 }else if(lcpMs!==null&&lcpMs>2500){
  findings.push({
   code:'CWV_NEEDS_IMPROVEMENT_LCP',
   severity:'warning',
   url,
   message:`Rendered LCP measured ${lcpMs} ms (needs improvement > 2500 ms).`
  });
 }

 if(cls!==null&&cls>0.25){
  findings.push({
   code:'CWV_POOR_CLS',
   severity:'error',
   url,
   message:`Cumulative Layout Shift measured ${cls} (poor > 0.25).`
  });
 }else if(cls!==null&&cls>0.1){
  findings.push({
   code:'CWV_NEEDS_IMPROVEMENT_CLS',
   severity:'warning',
   url,
   message:`Cumulative Layout Shift measured ${cls} (needs improvement > 0.1).`
  });
 }

 if(jsTransferBytes!==null&&jsTransferBytes>512000){
  findings.push({
   code:'RENDER_HEAVY_JS_PAYLOAD',
   severity:'warning',
   url,
   message:`Heavy JavaScript payload (${jsTransferKb} KB > 500 KB) slows hydration.`
  });
 }

 if((t.renderBlockingScripts!==undefined||t.renderBlockingStylesheets!==undefined)&&renderBlockingCount>=4){
  findings.push({
   code:'RENDER_BLOCKING_RESOURCES',
   severity:'warning',
   url,
   message:`Detected ${renderBlockingCount} render-blocking scripts/stylesheets in <head>.`
  });
 }

 if(safeRendered>=100&&hiddenWithoutJsPct>=50){
  findings.push({
   code:'RENDER_CONTENT_HIDDEN_NO_JS',
   severity:'warning',
   url,
   message:`${hiddenWithoutJsPct}% of visible words (${safeRendered - safeRaw} of ${safeRendered}) only appear after JS execution.`
  });
 }

 return {
  hiddenWithoutJsPct,
  telemetry:normalized,
  findings
 };
}

async function loadPlaywright(){
 try{
  return await import('playwright');
 }catch(error){
  throw Error('--render-js requires playwright. Install it with: npm install playwright',{cause:error});
 }
}

async function createPlaywrightRenderer({timeoutMs=15000,lookupAll,requireOrigin=null}={}){
 const {chromium}=await loadPlaywright();
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({javaScriptEnabled:true});

 return {
  async render(url){
   const page=await context.newPage();
   try{
    await page.addInitScript(()=>{
     window.__reproleafCwv={lcpMs:null,lcpElement:null,cls:0};
     try{
      const lcpObs=new PerformanceObserver(list=>{
       for(const entry of list.getEntries()){
        window.__reproleafCwv.lcpMs=entry.startTime;
        window.__reproleafCwv.lcpElement=entry.element?entry.element.tagName.toLowerCase():null;
       }
      });
      lcpObs.observe({type:'largest-contentful-paint',buffered:true});
     }catch{}
     try{
      const clsObs=new PerformanceObserver(list=>{
       for(const entry of list.getEntries()){
        if(!entry.hadRecentInput)window.__reproleafCwv.cls+=entry.value;
       }
      });
      clsObs.observe({type:'layout-shift',buffered:true});
     }catch{}
    });
    await page.route('**/*',async route=>{
     const req=route.request();
     if(req.resourceType()==='websocket'){
      await route.abort();
      return;
     }
     try{
      await assertSafePublicUrl(req.url(),{lookupAll,requireOrigin});
      await route.continue();
     }catch{
      await route.abort();
     }
    });
    await page.goto(url,{waitUntil:'networkidle',timeout:timeoutMs});
    const telemetry=await page.evaluate(()=>{
     const cwv=window.__reproleafCwv||{lcpMs:null,lcpElement:null,cls:0};
     const resources=performance.getEntriesByType('resource')||[];
     let jsRequestCount=0;
     let jsTransferBytes=0;
     let cssTransferBytes=0;
     let totalTransferBytes=0;
     for(const r of resources){
      const size=r.transferSize||r.encodedBodySize||0;
      totalTransferBytes+=size;
      if(r.initiatorType==='script'||/\.m?js(?:\?|$)/i.test(r.name)){
       jsRequestCount+=1;
       jsTransferBytes+=size;
      }else if(r.initiatorType==='link'||/\.css(?:\?|$)/i.test(r.name)){
       cssTransferBytes+=size;
      }
     }
     const renderBlockingScripts=Array.from(document.querySelectorAll('head script[src]')).filter(s=>!s.hasAttribute('defer')&&!s.hasAttribute('async')&&s.getAttribute('type')!=='module').length;
     const renderBlockingStylesheets=Array.from(document.querySelectorAll('head link[rel~="stylesheet"]')).filter(l=>(l.getAttribute('media')||'all').toLowerCase()!=='print').length;
     return {
      lcpMs:cwv.lcpMs,
      lcpElement:cwv.lcpElement,
      cls:cwv.cls,
      jsRequestCount,
      jsTransferBytes,
      cssTransferBytes,
      totalTransferBytes,
      renderBlockingScripts,
      renderBlockingStylesheets
     };
    });
    return {
     html:await page.content(),
     telemetry
    };
   }finally{
    await page.close();
   }
  },
  async close(){
   await context.close();
   await browser.close();
  }
 };
}

export async function renderAndDiffCrawlPages(pages,{
 maxRenderPages=25,
 timeoutMs=15000,
 lookupAll,
 requireOrigin=null,
 renderer=null
}={}){
 const candidates=pages
  .filter(p=>p.status>=200&&p.status<300&&typeof p.html==='string'&&p.html.trim().length>0)
  .slice(0,maxRenderPages);

 const activeRenderer=renderer||(await createPlaywrightRenderer({timeoutMs,lookupAll,requireOrigin}));
 const shouldClose=!renderer&&typeof activeRenderer.close==='function';

 const results=[];
 const allFindings=[];
 let renderedCount=0;
 let failedRenderCount=0;

 try{
  for(const page of candidates){
   const targetUrl=page.finalUrl||page.url;
   try{
    const rawRendered=await activeRenderer.render(targetUrl);
    const renderedHtml=typeof rawRendered==='string'?rawRendered:String(rawRendered?.html||'');
    const rawTelemetry=rawRendered&&typeof rawRendered==='object'?(rawRendered.telemetry||null):null;
    renderedCount+=1;
    const diff=auditRawVsRenderedHtml({rawHtml:page.html.slice(0,1000000),renderedHtml:renderedHtml.slice(0,1000000),url:targetUrl});
    const teleEval=evaluateRenderTelemetry(rawTelemetry,{
     rawWordCount:diff.raw?.wordCount??0,
     renderedWordCount:diff.rendered?.wordCount??0,
     url:targetUrl
    });
    const mergedFindings=[...diff.findings,...teleEval.findings];
    const pageOk=diff.ok&&teleEval.findings.every(f=>f.severity!=='error');
    results.push({
     url:targetUrl,
     ok:pageOk,
     raw:diff.raw,
     rendered:diff.rendered,
     hiddenWithoutJsPct:teleEval.hiddenWithoutJsPct,
     telemetry:teleEval.telemetry,
     summary:diff.summary,
     findings:mergedFindings
    });
    for(const f of mergedFindings){
     allFindings.push({...f,url:targetUrl});
    }
   }catch(err){
    failedRenderCount+=1;
    allFindings.push({
     code:'RENDER_JS_FAILED',
     severity:'warning',
     url:targetUrl,
     message:`Playwright render failed: ${err.message}`
    });
   }
  }
 }finally{
  if(shouldClose)await activeRenderer.close();
 }

 const lcpVals=results.map(r=>r.telemetry?.lcpMs).filter(v=>typeof v==='number');
 const clsVals=results.map(r=>r.telemetry?.cls).filter(v=>typeof v==='number');
 const jsKbVals=results.map(r=>r.telemetry?.jsTransferKb).filter(v=>typeof v==='number');
 const hiddenVals=results.map(r=>r.hiddenWithoutJsPct).filter(v=>typeof v==='number');

 const cwvSummary={
  avgLcpMs:lcpVals.length?Math.round(lcpVals.reduce((s,v)=>s+v,0)/lcpVals.length):null,
  maxLcpMs:lcpVals.length?Math.max(...lcpVals):null,
  maxCls:clsVals.length?Number(Math.max(...clsVals).toFixed(4)):null,
  avgJsKb:jsKbVals.length?Number((jsKbVals.reduce((s,v)=>s+v,0)/jsKbVals.length).toFixed(1)):null,
  avgHiddenWithoutJsPct:hiddenVals.length?Math.round(hiddenVals.reduce((s,v)=>s+v,0)/hiddenVals.length):0,
  poorLcpCount:results.filter(r=>typeof r.telemetry?.lcpMs==='number'&&r.telemetry.lcpMs>4000).length,
  poorClsCount:results.filter(r=>typeof r.telemetry?.cls==='number'&&r.telemetry.cls>0.25).length
 };

 const errors=allFindings.filter(f=>f.severity==='error').length;
 const warnings=allFindings.filter(f=>f.severity==='warning').length;

 return {
  ok:errors===0,
  summary:{
   candidateCount:candidates.length,
   renderedCount,
   failedRenderCount,
   errors,
   warnings,
   cwvSummary
  },
  pages:results,
  findings:allFindings
 };
}
