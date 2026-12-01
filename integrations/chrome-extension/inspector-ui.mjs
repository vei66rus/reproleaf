import {
 LOCAL_SEARCH_DOMAINS,
 LOCAL_SEARCH_LANGUAGES,
 LOCAL_SEARCH_LOCATIONS,
 appendAuditHistory,
 buildCompetitorOrSerpExport,
 buildDetailedInspection,
 buildLocalSearchUrl,
 buildSavedUrlEntry,
 buildShareableAuditCardSvg,
 buildStandaloneAuditHtml,
 buildWebSuiteDeepLink,
 buildWorkbenchHandoffPayload,
 computeHistoryDelta,
 exportImagesCsv,
 exportLinksCsv,
 exportSavedUrlsCsv,
 exportSerpResultsCsv,
 extCopy,
 formatAiEditorPrompt,
 formatDonorReportMarkdown,
 formatHeadingsOutline,
 parseHighlightPatterns,
 resolveWebPanelUrl
} from './handoff-core.mjs';
import {
 applySerpOverlay,
 checkSameOriginLinks,
 extractActivePageDom,
 probeOriginGeoFiles,
 probeRawVsRenderedDiff,
 togglePageHighlights
} from './dom-capture.mjs';

const SESSION_SNAPSHOT_KEY='reproleafLastSnapshot';
const SAVED_URLS_KEY='reproleafSavedUrls';
const SEARCH_TOOLS_KEY='reproleafSearchTools';
const AUDIT_HISTORY_KEY='reproleafAuditHistory';
const INSPECT_TABS=['overview','analytics','donor','headings','links','images','schema','social','geo','serp'];
const WORKFLOW_TABS=['saved','searchTools'];
const DEFAULT_SEARCH_TOOLS={
 positionNumbers:true,
 showSerpBar:true,
 highlightEnabled:true,
 highlightText:'',
 query:'',
 locationId:'default',
 customLocation:'',
 domain:'google.com',
 language:'',
 device:'desktop'
};

 function appendChildren(node,children){
 if(children===undefined||children===null)return;
 const list=Array.isArray(children)?children:[children];
 for(const item of list){
  if(item===undefined||item===null)continue;
  if(Array.isArray(item))appendChildren(node,item);
  else if(typeof item==='string'||typeof item==='number')node.appendChild(document.createTextNode(String(item)));
  else node.appendChild(item);
 }
}

function el(tag,attrs,children){
 const node=document.createElement(tag);
 if(attrs){
  for(const [k,v] of Object.entries(attrs)){
   if(v===undefined||v===null)continue;
   if(k==='className')node.className=v;
   else if(k==='disabled')node.disabled=Boolean(v);
   else if(k==='hidden')node.hidden=Boolean(v);
   else node.setAttribute(k,String(v));
  }
 }
 appendChildren(node,children);
 return node;
}

function safeHref(raw){
 try{
  const u=new URL(String(raw||'').trim());
  if(u.protocol==='http:'||u.protocol==='https:')return u.href;
 }catch{}
 return null;
}

function makeExtLink(url,label){
 const href=safeHref(url);
 if(!href)return el('span',null,label||url||'');
 return el('a',{href,target:'_blank',rel:'noopener noreferrer',className:'rl-link'},label||url);
}

function pill(text,tone='neutral'){
 const cls=tone==='ok'?'rl-pill rl-pill-ok':(tone==='warn'?'rl-pill rl-pill-warn':(tone==='err'?'rl-pill rl-pill-err':(tone==='info'?'rl-pill rl-pill-info':'rl-pill')));
 return el('span',{className:cls},text);
}

export function initInspectorUi({mode='popup'}={}){
 const root=document.getElementById('app');
 let locale=(navigator.language||'').toLowerCase().startsWith('ru')?'ru':'en';
 let activeTab='overview';
 let linkFilter='all';
 let imageFilter='all';
 let activeHighlight='clear';
 let activeSnapshot=null;
 let model=null;
 let activeWindowId=null;
 let activeTabId=null;
 let statusMessage='';
 let savedUrls=[];
 let searchToolsState={...DEFAULT_SEARCH_TOOLS};
 let lastSerpOverlayResult=null;
 let auditHistory={};
 let savedCompareMetric='scores';
 const activeCharts=new Map();

 function destroyCharts(){
  for(const chart of activeCharts.values()){
   try{chart.destroy();}catch{}
  }
  activeCharts.clear();
 }

 function createChart(canvasEl,config){
  if(!canvasEl||typeof globalThis.Chart!=='function')return null;
  const ctx=canvasEl.getContext?.('2d');
  if(!ctx)return null;
  const chartKey=canvasEl.id||`chart-${activeCharts.size+1}`;
  if(activeCharts.has(chartKey)){
   try{activeCharts.get(chartKey).destroy();}catch{}
   activeCharts.delete(chartKey);
  }
  const merged={
   ...config,
   options:{
    responsive:true,
    maintainAspectRatio:false,
    animation:false,
    ...(config.options||{})
   }
  };
  const instance=new globalThis.Chart(ctx,merged);
  activeCharts.set(chartKey,instance);
  return instance;
 }

 function copyText(text,successKey){
  const t=extCopy[locale];
  if(!text)return;
  navigator.clipboard.writeText(text).then(()=>{
   setStatus(t[successKey]||t.copiedPacket);
  }).catch(()=>{
   setStatus(t.copyFail);
  });
 }

 function setStatus(msg){
  statusMessage=msg||'';
  const node=document.getElementById('rl-status-line');
  if(node)node.textContent=statusMessage;
 }

 async function saveSessionSnapshot(snapshot){
  try{
   if(globalThis.chrome?.storage?.session){
    await chrome.storage.session.set({[SESSION_SNAPSHOT_KEY]:snapshot});
   }
  }catch{}
 }

 async function loadSessionSnapshot(){
  try{
   if(globalThis.chrome?.storage?.session){
    const stored=await chrome.storage.session.get(SESSION_SNAPSHOT_KEY);
    return stored?.[SESSION_SNAPSHOT_KEY]||null;
   }
  }catch{}
  return null;
 }

 async function persistSavedUrls(){
  try{
   if(globalThis.chrome?.storage?.local){
    await chrome.storage.local.set({[SAVED_URLS_KEY]:savedUrls});
   }
  }catch{}
 }

 async function persistSearchTools(){
  try{
   if(globalThis.chrome?.storage?.local){
    await chrome.storage.local.set({[SEARCH_TOOLS_KEY]:searchToolsState});
   }
  }catch{}
 }

 async function persistAuditHistory(){
  try{
   if(globalThis.chrome?.storage?.local){
    await chrome.storage.local.set({[AUDIT_HISTORY_KEY]:auditHistory});
   }
  }catch{}
 }

 async function recordCurrentHistory(){
  if(!activeSnapshot||!model)return;
  auditHistory=appendAuditHistory(auditHistory,activeSnapshot,model);
  await persistAuditHistory();
 }

 function downloadHtmlReport(){
  if(!activeSnapshot||!model)return;
  const urlKey=model.overview?.url||activeSnapshot.url||'';
  const hist=Array.isArray(auditHistory?.[urlKey])?auditHistory[urlKey]:[];
  const html=buildStandaloneAuditHtml(activeSnapshot,model,hist,locale);
  const blob=new Blob([html],{type:'text/html;charset=utf-8'});
  const blobUrl=URL.createObjectURL(blob);
  const hostSlug=(()=>{
   try{return new URL(urlKey).hostname.replace(/[^a-z0-9.-]/gi,'_');}catch{return 'page';}
  })();
  const a=document.createElement('a');
  a.href=blobUrl;
  a.download=`reproleaf-audit-${hostSlug}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(blobUrl),1000);
  setStatus(extCopy[locale].reportDownloaded);
 }

 function triggerBlobDownload(blob,filename){
  const blobUrl=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=blobUrl;
  a.download=filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(blobUrl),1000);
 }

 function downloadShareableCard(){
  if(!activeSnapshot||!model)return;
  const urlKey=model.overview?.url||activeSnapshot.url||'';
  const hostSlug=(()=>{
   try{return new URL(urlKey).hostname.replace(/[^a-z0-9.-]/gi,'_');}catch{return 'page';}
  })();
  const dateIso=new Date().toISOString().slice(0,10);
  const svg=buildShareableAuditCardSvg(activeSnapshot,model,locale);
  const svgBlob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});
  const svgUrl=URL.createObjectURL(svgBlob);
  const img=new Image();
  img.onload=()=>{
   try{
    const canvas=document.createElement('canvas');
    canvas.width=1200;
    canvas.height=630;
    const ctx=canvas.getContext('2d');
    if(!ctx){
     triggerBlobDownload(svgBlob,`reproleaf-card-${hostSlug}-${dateIso}.svg`);
     setStatus(extCopy[locale].cardDownloaded);
     return;
    }
    ctx.drawImage(img,0,0,1200,630);
    canvas.toBlob(pngBlob=>{
     if(pngBlob){
      triggerBlobDownload(pngBlob,`reproleaf-card-${hostSlug}-${dateIso}.png`);
     }else{
      triggerBlobDownload(svgBlob,`reproleaf-card-${hostSlug}-${dateIso}.svg`);
     }
     setStatus(extCopy[locale].cardDownloaded);
    },'image/png');
   }catch{
    triggerBlobDownload(svgBlob,`reproleaf-card-${hostSlug}-${dateIso}.svg`);
    setStatus(extCopy[locale].cardDownloaded);
   }finally{
    URL.revokeObjectURL(svgUrl);
   }
  };
  img.onerror=()=>{
   URL.revokeObjectURL(svgUrl);
   triggerBlobDownload(svgBlob,`reproleaf-card-${hostSlug}-${dateIso}.svg`);
   setStatus(extCopy[locale].cardDownloaded);
  };
  img.src=svgUrl;
 }

 async function sendToLocalWorkbench(){
  const t=extCopy[locale];
  if(!activeSnapshot||!model)return;
  const payload=buildWorkbenchHandoffPayload(activeSnapshot,model);
  if(!payload.url){
   setStatus(t.readFail);
   return;
  }
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),2500);
  try{
   const res=await fetch('http://127.0.0.1:4179/api/bridge/handoff',{
    method:'POST',
    headers:{
     'Content-Type':'application/json',
     'X-Reproleaf-UI':'1'
    },
    body:JSON.stringify(payload),
    signal:controller.signal
   });
   if(!res.ok){
    setStatus(t.workbenchOffline);
    return;
   }
   const data=await res.json();
   const target=String(data?.workbenchUrl||'');
   if(data?.ok!==true||!/^http:\/\/127\.0\.0\.1:\d+\/\?handoff=[a-f0-9]{32}$/.test(target)){
    setStatus(t.workbenchOffline);
    return;
   }
   if(globalThis.chrome?.tabs?.create){
    await chrome.tabs.create({url:target});
   }else{
    window.open(target,'_blank','noopener');
   }
   setStatus(t.workbenchSent);
  }catch{
   setStatus(t.workbenchOffline);
  }finally{
   clearTimeout(timer);
  }
 }

 async function loadLocalState(){
  try{
   if(globalThis.chrome?.storage?.local){
    const stored=await chrome.storage.local.get([SAVED_URLS_KEY,SEARCH_TOOLS_KEY,AUDIT_HISTORY_KEY]);
    if(Array.isArray(stored?.[SAVED_URLS_KEY]))savedUrls=stored[SAVED_URLS_KEY].slice(0,100);
    if(stored?.[SEARCH_TOOLS_KEY]&&typeof stored[SEARCH_TOOLS_KEY]==='object'){
     searchToolsState={...DEFAULT_SEARCH_TOOLS,...stored[SEARCH_TOOLS_KEY]};
    }
    if(stored?.[AUDIT_HISTORY_KEY]&&typeof stored[AUDIT_HISTORY_KEY]==='object'&&!Array.isArray(stored[AUDIT_HISTORY_KEY])){
     auditHistory=stored[AUDIT_HISTORY_KEY];
    }
   }
  }catch{}
 }

 async function saveCurrentUrl(){
  const t=extCopy[locale];
  if(!activeSnapshot||!model)return;
  const entry=buildSavedUrlEntry(activeSnapshot,model);
  if(!entry)return;
  savedUrls=[entry,...savedUrls.filter(item=>item.url!==entry.url)].slice(0,100);
  await persistSavedUrls();
  setStatus(t.savedAdded);
  render();
 }

 async function runSerpOverlay({clear=false}={}){
  const t=extCopy[locale];
  try{
   const tab=await resolveFocusedTab();
   const targetId=tab?.id||activeTabId;
   if(!targetId){
    setStatus(t.noTab);
    return;
   }
   const payload={
    clear:Boolean(clear),
    showPositions:Boolean(searchToolsState.positionNumbers),
    showSerpBar:searchToolsState.showSerpBar!==false,
    highlightEnabled:Boolean(searchToolsState.highlightEnabled),
    highlightPatterns:parseHighlightPatterns(searchToolsState.highlightText)
   };
   const res=await chrome.scripting.executeScript({target:{tabId:targetId},func:applySerpOverlay,args:[payload]});
   const outcome=res?.[0]?.result;
   if(!outcome){
    setStatus(t.blocked);
    return;
   }
   if(clear){
    lastSerpOverlayResult=null;
    setStatus(t.serpOverlayCleared);
    render();
    return;
   }
   if(!outcome.isSerp){
    lastSerpOverlayResult={isSerp:false,rankCount:0,matchCount:0};
    setStatus(t.serpOverlayNotSerp);
    render();
    return;
   }
   lastSerpOverlayResult=outcome;
   setStatus(`${t.serpOverlayDone} #1..#${outcome.rankCount} (${outcome.matchCount} match)`);
   render();
  }catch{
   setStatus(t.blocked);
  }
 }

 async function resolveFocusedTab(){
  if(!globalThis.chrome?.tabs?.query)return null;
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(tab?.id){
   activeTabId=tab.id;
   activeWindowId=tab.windowId??null;
  }
  return tab||null;
 }

 async function captureActiveTab(){
  const t=extCopy[locale];
  setStatus(t.reading);
  try{
   const tab=await resolveFocusedTab();
   if(!tab?.id){
    setStatus(t.noTab);
    return null;
   }
   const injection=await chrome.scripting.executeScript({target:{tabId:tab.id},func:extractActivePageDom});
   const snapshot=injection?.[0]?.result;
   if(!snapshot){
    setStatus(t.readFail);
    return null;
   }
   activeHighlight='clear';
   activeSnapshot=snapshot;
   model=buildDetailedInspection(snapshot,locale);
   await saveSessionSnapshot(snapshot);
   await recordCurrentHistory();
   setStatus(t.doneInspect);
   render();
   return snapshot;
  }catch{
   setStatus(mode==='sidepanel'?t.sidePanelEmpty:t.blocked);
   return null;
  }
 }

 async function applyHighlight(hlMode,targetArg=null){
  const t=extCopy[locale];
  try{
   const tab=await resolveFocusedTab();
   const targetId=tab?.id||activeTabId;
   if(!targetId){
    setStatus(t.noTab);
    return;
   }
   const res=await chrome.scripting.executeScript({target:{tabId:targetId},func:togglePageHighlights,args:[hlMode,targetArg]});
   const count=res?.[0]?.result?.highlightedCount??0;
   activeHighlight=hlMode;
   setStatus(hlMode==='clear'?t.hlCleared:`${t.hlDone} ${count}`);
   render();
  }catch{
   setStatus(t.blocked);
  }
 }

 async function runLinkChecks(){
  const t=extCopy[locale];
  if(!activeSnapshot||!model)return;
  const internalUrls=model.links.items.filter(l=>l.isInternal).map(l=>l.href);
  setStatus(t.checkingLinks);
  try{
   const tab=await resolveFocusedTab();
   const targetId=tab?.id||activeTabId;
   if(!targetId){setStatus(t.noTab);return;}
   const res=await chrome.scripting.executeScript({target:{tabId:targetId},func:checkSameOriginLinks,args:[internalUrls]});
   const linkChecks=res?.[0]?.result;
   if(!linkChecks){setStatus(t.blocked);return;}
   activeSnapshot={...activeSnapshot,linkChecks};
   model=buildDetailedInspection(activeSnapshot,locale);
   await saveSessionSnapshot(activeSnapshot);
   await recordCurrentHistory();
   setStatus(`${t.doneCheckLinks} ${model.links.checkedCount} (broken: ${model.links.brokenCount})`);
   render();
  }catch{
   setStatus(t.blocked);
  }
 }

 async function runRawDiffProbe(){
  const t=extCopy[locale];
  if(!activeSnapshot)return;
  setStatus(t.runningDiff);
  try{
   const tab=await resolveFocusedTab();
   const targetId=tab?.id||activeTabId;
   if(!targetId){setStatus(t.noTab);return;}
   const res=await chrome.scripting.executeScript({target:{tabId:targetId},func:probeRawVsRenderedDiff});
   const rawDiffProbe=res?.[0]?.result;
   if(!rawDiffProbe){setStatus(t.failDiff);return;}
   activeSnapshot={...activeSnapshot,rawDiffProbe};
   model=buildDetailedInspection(activeSnapshot,locale);
   await saveSessionSnapshot(activeSnapshot);
   await recordCurrentHistory();
   setStatus(rawDiffProbe.ok?t.doneDiff:t.failDiff);
   render();
  }catch{
   setStatus(t.failDiff);
  }
 }

 async function runGeoProbe(){
  const t=extCopy[locale];
  if(!activeSnapshot)return;
  try{
   const tab=await resolveFocusedTab();
   const targetId=tab?.id||activeTabId;
   if(!targetId){
    setStatus(t.failGeoProbe);
    return;
   }
   const res=await chrome.scripting.executeScript({target:{tabId:targetId},func:probeOriginGeoFiles});
   const probe=res?.[0]?.result;
   if(!probe){
    setStatus(t.failGeoProbe);
    return;
   }
   activeSnapshot={...activeSnapshot,geoProbe:probe};
   model=buildDetailedInspection(activeSnapshot,locale);
   await saveSessionSnapshot(activeSnapshot);
   await recordCurrentHistory();
   setStatus(t.doneGeoProbe);
   render();
  }catch{
   setStatus(t.failGeoProbe);
  }
 }

 function tabCountFor(tabId){
  if(tabId==='saved')return savedUrls.length;
  if(tabId==='searchTools')return null;
  if(!model)return null;
  if(tabId==='overview')return model.overview.evaluation.findings.length;
  if(tabId==='analytics')return model.analytics?.overallScore??null;
  if(tabId==='donor')return model.donor?.verdict||null;
  if(tabId==='headings')return model.headings.total;
  if(tabId==='links')return model.links.total;
  if(tabId==='images')return model.images.total;
  if(tabId==='schema')return model.schema.types.length;
  if(tabId==='social')return model.social.ogCount+model.social.twitterCount;
  if(tabId==='geo')return model.geo.readyScore;
  if(tabId==='serp')return model.serp.isSerp?(model.serp.brief?.resultsCount||0):0;
  return null;
 }

 function renderOverview(body){
  const ov=model.overview;
  const evalRes=ov.evaluation;
  const errCount=evalRes.findings.filter(f=>f.severity==='error').length;

  body.appendChild(el('div',{className:'rl-kpis'},[
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},ov.wordCount),el('div',{className:'rl-kpi-lbl'},extCopy[locale].mWords)]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},model.headings.total),el('div',{className:'rl-kpi-lbl'},extCopy[locale].mHeadings)]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},model.links.total),el('div',{className:'rl-kpi-lbl'},extCopy[locale].tabs.links)]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},errCount>0?`${errCount} / ${evalRes.findings.length}`:evalRes.findings.length),el('div',{className:'rl-kpi-lbl'},extCopy[locale].mIssues)])
  ]));

  const titleTone=ov.titleStatus==='ok'?'ok':(ov.titleStatus==='missing'?'err':'warn');
  const descTone=ov.descriptionStatus==='ok'?'ok':(ov.descriptionStatus==='missing'?'warn':'warn');
  const canonTone=ov.canonicalStatus==='self'?'ok':(ov.canonicalStatus==='missing'?'err':'warn');
  const idxTone=ov.indexability==='indexable'?'ok':'err';

  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},'Metadata & Indexability'),
    pill(ov.indexabilityReason,idxTone)
   ]),
   el('div',{className:'rl-kv'},[
    el('div',{className:'rl-kv-row'},[
     el('div',{className:'rl-kv-k'},'URL'),
     el('div',{className:'rl-kv-v'},makeExtLink(ov.url,ov.url))
    ]),
    el('div',{className:'rl-kv-row'},[
     el('div',{className:'rl-kv-k'},'Title'),
     el('div',{className:'rl-kv-v'},[
      el('div',null,ov.title||'(missing)'),
      el('div',{className:'rl-kv-meta'},[
       el('span',{className:'rl-meta-inline'},`${ov.titleLength} chars · ${ov.titlePixels} / 580 px`),
       pill(ov.titleStatus.toUpperCase(),ov.titlePixels>580?'err':titleTone)
      ])
     ])
    ]),
    el('div',{className:'rl-kv-row'},[
     el('div',{className:'rl-kv-k'},'Description'),
     el('div',{className:'rl-kv-v'},[
      el('div',null,ov.description||'(missing)'),
      el('div',{className:'rl-kv-meta'},[
       el('span',{className:'rl-meta-inline'},`${ov.descriptionLength} chars · ${ov.descriptionPixels} / 920 px`),
       pill(ov.descriptionStatus.toUpperCase(),ov.descriptionPixels>920?'warn':descTone)
      ])
     ])
    ]),
    el('div',{className:'rl-kv-row'},[
     el('div',{className:'rl-kv-k'},'Canonical'),
     el('div',{className:'rl-kv-v'},[
      el('div',null,ov.canonical?makeExtLink(ov.canonical,ov.canonical):'(missing)'),
      el('div',{className:'rl-kv-meta'},[pill(ov.canonicalStatus.toUpperCase(),canonTone)])
     ])
    ]),
    el('div',{className:'rl-kv-row'},[
     el('div',{className:'rl-kv-k'},'Directives'),
     el('div',{className:'rl-kv-v'},[
      el('div',{className:'rl-meta-inline'},`Robots: ${ov.robots||'default'} · Lang: ${ov.htmlLang||'missing'} · Viewport: ${ov.hasViewport?'ok':'missing'} · ${ov.readingMinutes} min read`),
      ov.indexability!=='indexable'||!ov.htmlLang||!ov.hasViewport
       ?el('div',{className:'rl-kv-meta'},[
        ov.indexability!=='indexable'?pill('NOINDEX','err'):null,
        !ov.htmlLang?pill('Missing lang','warn'):null,
        !ov.hasViewport?pill('Missing viewport','warn'):null
       ])
       :null
     ])
    ])
   ])
  ]));

  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},'Google SERP Preview'),
    el('span',{className:'rl-meta-inline'},`${ov.titlePixels}px / ${ov.descriptionPixels}px`)
   ]),
   el('div',{className:'rl-serp-card'},[
    el('div',{className:'rl-serp-url'},ov.url||'https://example.com/'),
    el('div',{className:'rl-serp-title'},ov.title||'(Missing Page Title)'),
    el('div',{className:'rl-serp-desc'},ov.description||'(No meta description specified — search engines will generate a snippet from page copy.)')
   ])
  ]));

  const cwv=ov.cwv||{};
  if(cwv.ttfbMs!==null||cwv.fcpMs!==null||cwv.lcpMs!==null||cwv.cls!==null){
   const lcpTone=cwv.lcpMs===null?'neutral':(cwv.lcpMs<=2500?'ok':(cwv.lcpMs<=4000?'warn':'err'));
   const clsTone=cwv.cls===null?'neutral':(cwv.cls<=0.1?'ok':(cwv.cls<=0.25?'warn':'err'));
   const ttfbTone=cwv.ttfbMs===null?'neutral':(cwv.ttfbMs<=800?'ok':(cwv.ttfbMs<=1800?'warn':'err'));
   const fcpTone=cwv.fcpMs===null?'neutral':(cwv.fcpMs<=1800?'ok':(cwv.fcpMs<=3000?'warn':'err'));
   const cwvMetric=(label,val,tone)=>el('div',{className:'rl-cwv-cell'},[
    el('div',{className:'rl-cwv-lbl'},label),
    el('div',{className:`rl-cwv-val rl-val-${tone}`},val)
   ]);
   const footParts=[
    cwv.protocol||null,
    cwv.transferKb!==null?`HTML ${cwv.transferKb} KB`:null,
    cwv.lcpSelector?`LCP node: ${cwv.lcpSelector}`:null
   ].filter(Boolean);
   body.appendChild(el('section',{className:'rl-card'},[
    el('div',{className:'rl-card-head'},[
     el('h2',{className:'rl-card-title'},'Core Web Vitals'),
     el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'ov-hl-lcp',disabled:!cwv.lcpSelector},extCopy[locale].hlLcpBtn)
    ]),
    el('div',{className:'rl-cwv-grid'},[
     cwvMetric('TTFB',cwv.ttfbMs!==null?`${cwv.ttfbMs} ms`:'-',ttfbTone),
     cwvMetric('FCP',cwv.fcpMs!==null?`${cwv.fcpMs} ms`:'-',fcpTone),
     cwvMetric('LCP',cwv.lcpMs!==null?`${cwv.lcpMs} ms`:'-',lcpTone),
     cwvMetric('CLS',cwv.cls!==null?String(cwv.cls):'-',clsTone)
    ]),
    footParts.length>0?el('div',{className:'rl-cwv-foot'},footParts.join(' · ')):null
   ]));
  }

  if(ov.quickLinks.length>0){
   body.appendChild(el('section',{className:'rl-card'},[
    el('div',{className:'rl-card-head'},[el('h2',{className:'rl-card-title'},'Origin Files')]),
    el('div',{className:'rl-quick-links'},ov.quickLinks.map(q=>makeExtLink(q.url,q.label)))
   ]));
  }

  const findingsList=el('ul',{className:'rl-list'});
  if(evalRes.findings.length===0){
   findingsList.appendChild(el('li',{className:'rl-finding'},extCopy[locale].okEmpty));
  }else{
   for(const f of evalRes.findings){
    const toneClass=f.severity==='error'?'rl-val-err':(f.severity==='warning'?'rl-val-warn':'rl-val-neutral');
    findingsList.appendChild(el('li',{className:'rl-finding'},[
     el('span',{className:`rl-finding-code ${toneClass}`},f.code),
     el('span',null,f.message)
    ]));
   }
  }
  const dn=model.donor;
  if(dn){
   const dTone=dn.verdict==='BUY'?'ok':(dn.verdict==='AVOID'?'err':'warn');
   body.appendChild(el('section',{className:'rl-card'},[
    el('div',{className:'rl-card-head'},[
     el('h2',{className:'rl-card-title'},extCopy[locale].tabs.donor),
     pill(`${dn.verdict} · ${dn.score}/100 (PBN: ${dn.pbnRiskLevel})`,dTone)
    ]),
    el('p',{className:'rl-muted',style:'margin:0 0 8px'},dn.verdictSummary),
    el('div',{className:'rl-actions'},[
     el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'ov-open-donor'},extCopy[locale].tabs.donor),
     el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'ov-hl-toxic'},extCopy[locale].hlToxicBtn)
    ])
   ]));
  }

  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},`Findings (${evalRes.findings.length})`),
    el('div',{className:'rl-actions'},[
     el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'ov-copy-prompt'},extCopy[locale].copyPromptBtn),
     makeExtLink(buildWebSuiteDeepLink(locale,'explorer',activeSnapshot?.url||''),extCopy[locale].openExplorerWebBtn)
    ])
   ]),
   findingsList
  ]));
 }

 function renderAnalytics(body){
  const t=extCopy[locale];
  const an=model.analytics;
  const sc=an.scores;
  const resSum=an.resourceSummary;
  const urlKey=model.overview?.url||activeSnapshot?.url||'';
  const urlHistory=Array.isArray(auditHistory?.[urlKey])?auditHistory[urlKey]:[];
  const deltaInfo=computeHistoryDelta(urlHistory);

  body.appendChild(el('div',{className:'rl-kpis'},[
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},`${an.overallScore}/100 · ${an.grade}`),el('div',{className:'rl-kpi-lbl'},'Overall Score')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},`${sc.aiGeo}/100`),el('div',{className:'rl-kpi-lbl'},'AI / GEO Score')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},`${resSum.totalTransferKb} KB`),el('div',{className:'rl-kpi-lbl'},`${resSum.totalRequests} requests`)]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},`${resSum.thirdPartyPct}%`),el('div',{className:'rl-kpi-lbl'},`${resSum.thirdPartyRequests} 3rd-party`)])
  ]));

  body.appendChild(el('div',{className:'rl-toolbar'},[
   el('div',{className:'rl-actions'},[
    el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'an-download-card'},t.downloadCardBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'an-download-html'},t.downloadHtmlBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'an-send-workbench'},t.sendWorkbenchBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'an-clear-history',disabled:urlHistory.length===0},`${t.clearHistoryBtn}${urlHistory.length>0?` (${urlHistory.length})`:''}`)
   ])
  ]));

  if(deltaInfo){
   const d=deltaInfo.deltas;
   const fmtSigned=(val,suffix='')=>`${val>0?'+':''}${val}${suffix}`;
   const item=(label,val,suffix,invertGood=false)=>{
    if(val===null||val===undefined)return null;
    const tone=val===0?'neutral':((invertGood?val<0:val>0)?'ok':'err');
    return el('span',{className:'rl-delta-item'},[
     el('span',{className:'rl-delta-lbl'},`${label}:`),
     el('strong',{className:`rl-val-${tone}`},fmtSigned(val,suffix))
    ]);
   };
   body.appendChild(el('div',{className:'rl-delta-strip'},[
    item('Score',d.overallScore,''),
    item('AI/GEO',d.geoScore,''),
    item('LCP',d.lcpMs,'ms',true),
    item('Words',d.wordCount,''),
    item('Findings',d.issueCount,'',true)
   ]));
  }

  const hasResources=resSum.categories.some(c=>c.transferKb>0);
  const hasTiming=an.cwvTimeline.length>0;
  const hasTerms=an.topTerms.length>0;

  body.appendChild(el('div',{className:'rl-chart-grid'},[
   el('section',{className:'rl-chart-card'},[
    el('div',{className:'rl-chart-head'},[
     el('h2',{className:'rl-chart-title'},'6-Axis SEO & AI/GEO Radar'),
     pill(`${an.overallScore}/100`,an.overallScore>=80?'ok':(an.overallScore>=60?'warn':'err'))
    ]),
    el('div',{className:'rl-chart-wrap'},el('canvas',{id:'rl-chart-radar'}))
   ]),
   el('section',{className:'rl-chart-card'},[
    el('div',{className:'rl-chart-head'},[
     el('h2',{className:'rl-chart-title'},'Resource Weight (KB)'),
     el('span',{className:'rl-meta-inline'},`${resSum.firstPartyKb} KB 1p / ${resSum.thirdPartyKb} KB 3p`)
    ]),
    hasResources
     ?el('div',{className:'rl-chart-wrap'},el('canvas',{id:'rl-chart-resources'}))
     :el('div',{className:'rl-muted'},'No ResourceTiming byte sizes reported on this tab yet.')
   ]),
   el('section',{className:'rl-chart-card'},[
    el('div',{className:'rl-chart-head'},[
     el('h2',{className:'rl-chart-title'},'Navigation & CWV Timing (ms)')
    ]),
    hasTiming
     ?el('div',{className:'rl-chart-wrap'},el('canvas',{id:'rl-chart-timing'}))
     :el('div',{className:'rl-muted'},'Navigation and paint timing metrics are not available.')
   ]),
   el('section',{className:'rl-chart-card'},[
    el('div',{className:'rl-chart-head'},[
     el('h2',{className:'rl-chart-title'},'Top Page Terms')
    ]),
    hasTerms
     ?el('div',{className:'rl-chart-wrap'},el('canvas',{id:'rl-chart-terms'}))
     :el('div',{className:'rl-muted'},'Insufficient visible text to extract content term density.')
   ])
  ]));

  body.appendChild(el('section',{className:'rl-chart-card rl-chart-card-full'},[
   el('div',{className:'rl-chart-head'},[
    el('h2',{className:'rl-chart-title'},'Page Audit History Monitor'),
    el('span',{className:'rl-meta-inline'},`${urlHistory.length} snapshots`)
   ]),
   urlHistory.length>=2
    ?el('div',{className:'rl-chart-wrap-tall'},el('canvas',{id:'rl-chart-history'}))
    :el('div',{className:'rl-muted'},t.historyNeedTwo)
  ]));

  if(resSum.heaviest.length>0){
   const tbody=el('tbody');
   for(const r of resSum.heaviest){
    tbody.appendChild(el('tr',null,[
     el('td',null,pill(r.category,'info')),
     el('td',null,pill(r.isThirdParty?'3P':'1P',r.isThirdParty?'warn':'ok')),
     el('td',null,`${r.transferKb} KB`),
     el('td',null,`${r.durationMs} ms`),
     el('td',null,makeExtLink(r.name,r.name.replace(/^https?:\/\//,'').slice(0,55)))
    ]));
   }
   body.appendChild(el('section',{className:'rl-card'},[
    el('div',{className:'rl-card-head'},[el('h2',{className:'rl-card-title'},`Heaviest Resources (${resSum.heaviest.length})`)]),
    el('div',{className:'rl-table-wrap'},el('table',{className:'rl-table'},[
     el('thead',null,el('tr',null,[el('th',null,'Type'),el('th',null,'Party'),el('th',null,'Size'),el('th',null,'Time'),el('th',null,'URL')])),
     tbody
    ]))
   ]));
  }
 }

 function donorScoreRingSvg(score,verdict,colorHex){
  const s=Math.max(0,Math.min(100,Math.round(Number(score)||0)));
  const r=34;
  const circ=2*Math.PI*r;
  const offset=(circ*(1-s/100)).toFixed(2);
  const svgEl=(tag,attrs,text)=>{
   const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
   for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
   if(text!==undefined)node.textContent=String(text);
   return node;
  };
  const svg=svgEl('svg',{width:84,height:84,viewBox:'0 0 84 84',role:'img','aria-label':`${s}/100 ${verdict}`});
  svg.append(
   svgEl('circle',{cx:42,cy:42,r,fill:'none',stroke:'#ebedf0','stroke-width':7}),
   svgEl('circle',{cx:42,cy:42,r,fill:'none',stroke:colorHex,'stroke-width':7,'stroke-linecap':'round','stroke-dasharray':circ.toFixed(2),'stroke-dashoffset':offset,transform:'rotate(-90 42 42)'}),
   svgEl('text',{x:42,y:40,'text-anchor':'middle','font-size':20,'font-weight':700,fill:'#111827'},s),
   svgEl('text',{x:42,y:56,'text-anchor':'middle','font-size':10,'font-weight':700,fill:colorHex},verdict)
  );
  return svg;
 }

 function renderDonor(body){
  const t=extCopy[locale];
  const d=model.donor;
  if(!d){
   body.appendChild(el('div',{className:'rl-empty'},t.sidePanelEmpty));
   return;
  }
  const vClass=d.verdict==='BUY'?'is-buy':(d.verdict==='AVOID'?'is-avoid':'is-caution');
  const vTone=d.verdict==='BUY'?'ok':(d.verdict==='AVOID'?'err':'warn');
  const vColor=d.verdict==='BUY'?'#157347':(d.verdict==='AVOID'?'#b91c1c':'#b45309');

  body.appendChild(el('div',{className:`rl-donor-banner ${vClass}`},[
   el('div',{className:'rl-donor-ring'},[donorScoreRingSvg(d.score,d.verdict,vColor)]),
   el('div',null,[
    el('div',{className:'rl-kv-meta',style:'margin-bottom:5px'},[
     pill(d.verdict,vTone),
     pill(`PBN Risk: ${d.pbnRiskLevel}`,vTone),
     pill(`${d.externalDofollowDomains} dofollow`,'info')
    ]),
    el('div',{style:'font-size:12.5px;font-weight:600;color:#111'},d.verdictSummary)
   ])
  ]));

  body.appendChild(el('div',{className:'rl-kpis'},[
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},d.externalDofollowDomains),el('div',{className:'rl-kpi-lbl'},`${d.externalNofollowDomains} nofollow`)]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},`${Math.round((d.outboundRatio||0)*100)}%`),el('div',{className:'rl-kpi-lbl'},'Outbound Share')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},(d.trustPages||[]).length),el('div',{className:'rl-kpi-lbl'},'Trust Pages')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},model.overview?.wordCount??0),el('div',{className:'rl-kpi-lbl'},t.mWords)])
  ]));

  const deepDonorUrl=buildWebSuiteDeepLink(locale,'donor',activeSnapshot?.url||'');
  const deepExplorerUrl=buildWebSuiteDeepLink(locale,'explorer',activeSnapshot?.url||'');
  body.appendChild(el('div',{className:'rl-toolbar'},[
   el('div',{className:'rl-actions'},[
    el('button',{type:'button',className:`rl-btn rl-btn-sm rl-btn-primary${activeHighlight==='toxic-outbound'?' active':''}`,id:'dn-hl-toxic'},t.hlToxicBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'dn-hl-clear'},locale==='ru'?'Снять':'Clear'),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'dn-copy-md'},t.copyDonorMdBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'dn-copy-json'},t.copyDonorJsonBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'dn-send-workbench'},t.sendWorkbenchBtn),
    makeExtLink(deepDonorUrl,t.openDeepDonorWebBtn),
    makeExtLink(deepExplorerUrl,t.openExplorerWebBtn)
   ])
  ]));

  body.appendChild(el('div',{className:'rl-donor-flags-grid'},[
   el('section',{className:'rl-card'},[
    el('div',{className:'rl-card-head'},[
     el('h2',{className:'rl-card-title'},locale==='ru'?`Красные флаги (${(d.redFlags||[]).length})`:`Red Flags (${(d.redFlags||[]).length})`),
     pill((d.redFlags||[]).length,(d.redFlags||[]).length>0?'err':'ok')
    ]),
    (d.redFlags||[]).length===0
     ?el('div',{className:'rl-muted'},locale==='ru'?'Спама и PBN-следов в DOM не найдено.':'No toxic neighborhood or spam footprints in DOM.')
     :el('ul',{className:'rl-donor-flag-list'},d.redFlags.map(rf=>el('li',{className:'rl-donor-flag-item'},[
      el('strong',{className:'rl-val-err'},`${rf.code} (-${rf.penalty})`),
      rf.message
     ])))
   ]),
   el('section',{className:'rl-card'},[
    el('div',{className:'rl-card-head'},[
     el('h2',{className:'rl-card-title'},locale==='ru'?`Сигналы траста (${(d.greenFlags||[]).length})`:`Trust Signals (${(d.greenFlags||[]).length})`),
     pill((d.greenFlags||[]).length,(d.greenFlags||[]).length>0?'ok':'warn')
    ]),
    (d.greenFlags||[]).length===0
     ?el('div',{className:'rl-muted'},locale==='ru'?'Сильных сигналов траста не подтверждено.':'No strong editorial trust signals detected.')
     :el('ul',{className:'rl-donor-flag-list'},d.greenFlags.map(gf=>el('li',{className:'rl-donor-flag-item'},[
      el('strong',{className:'rl-val-ok'},`${gf.code} (+${gf.bonus})`),
      gf.message
     ])))
   ])
  ]));

  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},locale==='ru'?'Чеклист покупателя ссылок':'Buyer Verification Checklist'),
    pill('RDAP + Wayback','info')
   ]),
   el('ol',{className:'rl-donor-checklist'},(d.buyerChecklist||[]).map(item=>el('li',null,item)))
  ]));
 }

 function renderHeadings(body){
  const hd=model.headings;
  const strip=el('div',{className:'rl-heading-strip'});
  for(const lvl of ['h1','h2','h3','h4','h5','h6']){
   const cnt=hd.counts[lvl]||0;
   const cls=lvl==='h1'?(cnt===1?'rl-val-ok':'rl-val-err'):(cnt>0?'rl-val-neutral':'rl-muted');
   strip.appendChild(el('span',{className:cls},`${lvl.toUpperCase()}: ${cnt}`));
  }

  body.appendChild(el('div',{className:'rl-toolbar'},[
   strip,
   el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'hd-copy-outline',disabled:hd.items.length===0},'Copy Outline (MD)')
  ]));

  if(hd.total>0){
   body.appendChild(el('section',{className:'rl-chart-card rl-chart-card-full'},[
    el('div',{className:'rl-chart-head'},[
     el('h2',{className:'rl-chart-title'},'H1–H6 Distribution'),
     hd.jumpCount>0?pill(`${hd.jumpCount} jumps`,'warn'):pill('Sequential','ok')
    ]),
    el('div',{className:'rl-chart-wrap-sm'},el('canvas',{id:'rl-chart-headings'}))
   ]));
  }

  const list=el('div',{className:'rl-heading-list'});
  if(hd.items.length===0){
   body.appendChild(el('div',{className:'rl-empty'},'No H1-H6 headings detected on this page.'));
   return;
  }
  for(const item of hd.items){
   const indentPx=(item.level-1)*14;
   list.appendChild(el('div',{className:'rl-heading-item',style:`padding-left:${indentPx}px`},[
    el('span',{className:'rl-heading-tag'},`H${item.level}`),
    el('span',{className:'rl-heading-text'},item.text),
    item.levelJump?pill('JUMP','warn'):null,
    el('span',{className:'rl-meta-inline'},`${item.length}c`)
   ]));
  }
  body.appendChild(list);
 }

 function renderLinks(body){
  const lk=model.links;
  body.appendChild(el('div',{className:'rl-kpis'},[
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},lk.total),el('div',{className:'rl-kpi-lbl'},'Total Links')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},lk.internal),el('div',{className:'rl-kpi-lbl'},'Internal')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},lk.external),el('div',{className:'rl-kpi-lbl'},'External')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},lk.nofollow),el('div',{className:'rl-kpi-lbl'},'Nofollow')])
  ]));

  const filters=[
   ['all',`All (${lk.items.length})`],
   ['internal',`Internal (${lk.internal})`],
   ['external',`External (${lk.external})`],
   ['nofollow',`Nofollow (${lk.nofollow})`],
   ['empty',`Empty Anchor (${lk.emptyAnchor})`]
  ];
  if(lk.checkedCount>0){
   filters.push(['broken',`Broken (${lk.brokenCount})`]);
  }
  const filterRow=el('div',{className:'rl-seg'});
  for(const [id,label] of filters){
   const btn=el('button',{type:'button',className:`rl-btn rl-btn-sm${linkFilter===id?' active':''}`},label);
   btn.addEventListener('click',()=>{linkFilter=id;render();});
   filterRow.appendChild(btn);
  }

  const hlButtons=[
   ['nofollow','Highlight Nofollow'],
   ['external','Highlight External'],
   ['sponsored','Highlight Sponsored'],
   ['clear','Clear']
  ];
  const hlRow=el('div',{className:'rl-actions'});
  hlRow.appendChild(el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'lk-check-btn',disabled:lk.internal===0},extCopy[locale].checkLinksBtn));
  if(lk.brokenCount>0){
   hlRow.appendChild(el('button',{type:'button',className:`rl-btn rl-btn-sm${activeHighlight==='broken-links'?' active':''}`,id:'lk-hl-broken'},extCopy[locale].hlBrokenBtn));
  }
  for(const [hlMode,label] of hlButtons){
   const btn=el('button',{type:'button',className:`rl-btn rl-btn-sm${activeHighlight===hlMode&&hlMode!=='clear'?' rl-btn-primary':''}`},label);
   btn.addEventListener('click',()=>applyHighlight(hlMode));
   hlRow.appendChild(btn);
  }
  hlRow.appendChild(el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'lk-copy-csv',disabled:lk.items.length===0},'Copy CSV'));

  body.appendChild(el('div',{className:'rl-toolbar'},[filterRow,hlRow]));

  if(lk.total>0){
   body.appendChild(el('section',{className:'rl-chart-card rl-chart-card-full'},[
    el('div',{className:'rl-chart-head'},[
     el('h2',{className:'rl-chart-title'},'Links Breakdown (click bar to filter)'),
     el('span',{className:'rl-meta-inline'},`${lk.unique} unique targets`)
    ]),
    el('div',{className:'rl-chart-wrap-sm'},el('canvas',{id:'rl-chart-links'}))
   ]));
  }

  const filtered=lk.items.filter(item=>{
   if(linkFilter==='internal')return item.isInternal;
   if(linkFilter==='external')return !item.isInternal;
   if(linkFilter==='nofollow')return item.nofollow;
   if(linkFilter==='empty')return !item.anchor;
   if(linkFilter==='broken')return item.linkOk===false;
   return true;
  });

  if(filtered.length===0){
   body.appendChild(el('div',{className:'rl-empty'},'No links match the selected filter.'));
   return;
  }

  const tbody=el('tbody');
  for(const item of filtered.slice(0,250)){
   const statusPill=item.httpStatus!==null
    ?pill(item.httpStatus===0?'ERR':String(item.httpStatus),item.linkOk?(item.redirected?'warn':'ok'):'err')
    :null;
   tbody.appendChild(el('tr',null,[
    el('td',null,[
     pill(item.isInternal?'INT':'EXT',item.isInternal?'ok':'info'),
     statusPill?el('div',{style:'margin-top:4px'},statusPill):null
    ]),
    el('td',null,[
     el('div',null,item.anchor||'(no anchor text)'),
     item.rel?el('div',{className:'rl-muted',style:'font-size:11px'},`rel="${item.rel}"`):null
    ]),
    el('td',null,makeExtLink(item.href,item.href))
   ]));
  }
  const table=el('table',{className:'rl-table'},[
   el('thead',null,el('tr',null,[el('th',null,'Type'),el('th',null,'Anchor & Rel'),el('th',null,'Target URL')])),
   tbody
  ]);
  body.appendChild(el('div',{className:'rl-table-wrap'},table));
 }

 function renderImages(body){
  const im=model.images;
  body.appendChild(el('div',{className:'rl-kpis'},[
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},im.total),el('div',{className:'rl-kpi-lbl'},'Images')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},im.missingAlt),el('div',{className:'rl-kpi-lbl'},'Missing Alt')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},im.oversizedCount),el('div',{className:'rl-kpi-lbl'},'Oversized')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},im.totalTransferKb>0?`${im.totalTransferKb} KB`:String(im.missingDimensions)),el('div',{className:'rl-kpi-lbl'},im.totalTransferKb>0?'Img Transfer':'No Size')])
  ]));

  const filters=[
   ['all',`All (${im.items.length})`],
   ['missing_alt',`Missing Alt (${im.missingAlt})`],
   ['oversized',`Oversized (${im.oversizedCount})`],
   ['missing_dim',`No Dimensions (${im.missingDimensions})`]
  ];
  const filterRow=el('div',{className:'rl-seg'});
  for(const [id,label] of filters){
   const btn=el('button',{type:'button',className:`rl-btn rl-btn-sm${imageFilter===id?' active':''}`},label);
   btn.addEventListener('click',()=>{imageFilter=id;render();});
   filterRow.appendChild(btn);
  }

  const actions=el('div',{className:'rl-actions'},[
   el('button',{type:'button',className:`rl-btn rl-btn-sm${activeHighlight==='missing-alt'?' rl-btn-primary':''}`,id:'im-hl-alt'},'Highlight Missing Alt'),
   el('button',{type:'button',className:`rl-btn rl-btn-sm${activeHighlight==='oversized-img'?' rl-btn-primary':''}`,id:'im-hl-oversized'},extCopy[locale].hlOversizedBtn),
   el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'im-hl-clear'},'Clear'),
   el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'im-copy-csv',disabled:im.items.length===0},'Copy CSV')
  ]);
  body.appendChild(el('div',{className:'rl-toolbar'},[filterRow,actions]));

  const filtered=im.items.filter(img=>{
   if(imageFilter==='missing_alt')return !img.hasAlt;
   if(imageFilter==='oversized')return img.isOversized;
   if(imageFilter==='missing_dim')return !img.width||!img.height;
   return true;
  });

  if(filtered.length===0){
   body.appendChild(el('div',{className:'rl-empty'},'No images match the selected filter.'));
   return;
  }

  const tbody=el('tbody');
  for(const img of filtered.slice(0,200)){
   const altPill=!img.hasAlt?pill('MISSING ALT','err'):(img.alt?pill('ALT OK','ok'):pill('EMPTY ALT','warn'));
   const dimText=(img.naturalWidth&&img.renderedWidth)
    ?`${img.naturalWidth}x${img.naturalHeight} -> ${img.renderedWidth}x${img.renderedHeight}`
    :((img.width&&img.height)?`${img.width}x${img.height}`:'no attr');
   tbody.appendChild(el('tr',null,[
    el('td',null,[
     altPill,
     img.isOversized?el('div',{style:'margin-top:4px'},pill('OVERSIZED','warn')):null,
     img.transferKb!==null?el('div',{style:'margin-top:4px'},pill(`${img.transferKb} KB`,img.isHeavy?'err':'neutral')):null
    ]),
    el('td',null,img.alt||'(none)'),
    el('td',null,dimText),
    el('td',null,makeExtLink(img.src,img.src))
   ]));
  }
  const table=el('table',{className:'rl-table'},[
   el('thead',null,el('tr',null,[el('th',null,'Status'),el('th',null,'Alt Text'),el('th',null,'Size'),el('th',null,'Source')])),
   tbody
  ]);
  body.appendChild(el('div',{className:'rl-table-wrap'},table));
 }

 function renderSchema(body){
  const sc=model.schema;
  const typeBadges=sc.types.length>0
   ?sc.types.map(t=>pill(t,'ok'))
   :[pill('No JSON-LD Types Detected','warn')];

  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},`Structured Data (${sc.blockCount} JSON-LD, ${sc.errorCount} errors)`),
    el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'sc-copy-jsonld',disabled:sc.blocks.length===0},'Copy JSON-LD')
   ]),
   el('div',{className:'rl-heading-strip'},typeBadges),
   sc.microdataTypes.length>0
    ?el('div',{style:'margin-top:8px'},[el('div',{className:'rl-muted',style:'margin-bottom:4px'},'Microdata itemtypes:'),el('div',{className:'rl-heading-strip'},sc.microdataTypes.map(m=>pill(m,'info')))])
    :null
  ]));

  if(sc.blocks.length===0){
   body.appendChild(el('div',{className:'rl-empty'},'No valid JSON-LD Schema.org blocks found on this page.'));
   return;
  }

  for(let i=0;i<sc.blocks.length;i+=1){
   const block=sc.blocks[i];
   const blockType=Array.isArray(block?.['@type'])?block['@type'].join(', '):(block?.['@type']||(block?.['@graph']?'@graph':'Object'));
   body.appendChild(el('details',{className:'rl-details',open:i===0?'':null},[
    el('summary',null,`Block #${i+1}: ${blockType}`),
    el('pre',{className:'rl-pre'},JSON.stringify(block,null,2))
   ]));
  }
 }

 function renderSocial(body){
  const so=model.social;
  const ov=model.overview;
  const serpDomain=(()=>{
   try{return new URL(ov.url).hostname;}catch{return ov.origin||'-';}
  })();
  const previewTitle=so.og['og:title']||ov.title||'(No title)';
  const previewDesc=so.og['og:description']||ov.description||'(No meta description)';

  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[el('h2',{className:'rl-card-title'},'Search & Share Preview')]),
   el('div',{className:'rl-serp-card'},[
    el('div',{className:'rl-serp-url'},`${serpDomain} — ${ov.url}`),
    el('div',{className:'rl-serp-title'},previewTitle),
    el('div',{className:'rl-serp-desc'},previewDesc)
   ])
  ]));

  const renderTagMap=(title,mapObj,emptyMsg)=>{
   const entries=Object.entries(mapObj);
   if(entries.length===0){
    return el('section',{className:'rl-card'},[
     el('div',{className:'rl-card-head'},[el('h2',{className:'rl-card-title'},title)]),
     el('div',{className:'rl-muted'},emptyMsg)
    ]);
   }
   return el('section',{className:'rl-card'},[
    el('div',{className:'rl-card-head'},[el('h2',{className:'rl-card-title'},`${title} (${entries.length})`)]),
    el('div',{className:'rl-kv'},entries.map(([k,v])=>el('div',{className:'rl-kv-row'},[
     el('div',{className:'rl-kv-k'},k),
     el('div',{className:'rl-kv-v'},safeHref(v)?makeExtLink(v,v):v)
    ])))
   ]);
  };

  body.appendChild(renderTagMap('Open Graph',so.og,'No og:* meta tags found.'));
  body.appendChild(renderTagMap('Twitter Card',so.twitter,'No twitter:* meta tags found.'));

  const hlBody=so.hreflangs.length===0
   ?el('div',{className:'rl-muted'},'No link[rel="alternate"][hreflang] tags detected.')
   :el('div',{className:'rl-kv'},so.hreflangs.map(h=>el('div',{className:'rl-kv-row'},[
    el('div',{className:'rl-kv-k'},pill(h.lang,h.lang.toLowerCase()==='x-default'?'ok':'info')),
    el('div',{className:'rl-kv-v'},makeExtLink(h.href,h.href))
   ])));
  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},`Hreflang (${so.hreflangs.length})`),
    so.hasXDefault?pill('x-default OK','ok'):(so.hreflangs.length>0?pill('No x-default','warn'):null)
   ]),
   hlBody
  ]));
 }

 function renderGeo(body){
  const geo=model.geo;
  const scoreTone=geo.readyScore>=80?'ok':(geo.readyScore>=55?'warn':'err');
  body.appendChild(el('div',{className:'rl-kpis'},[
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},`${geo.readyScore}/100`),el('div',{className:'rl-kpi-lbl'},'AI / GEO Score')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},geo.wordCount),el('div',{className:'rl-kpi-lbl'},'No-JS Words')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},geo.robotsProbe?`${geo.robotsProbe.searchAllowedCount}/5`:'-'),el('div',{className:'rl-kpi-lbl'},'AI Search Bots')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},geo.llmsProbe?(geo.llmsProbe.valid?'VALID':(geo.llmsProbe.soft404?'SOFT-404':(geo.llmsProbe.present?'SPARSE':'MISSING'))):'-'),el('div',{className:'rl-kpi-lbl'},'/llms.txt')])
  ]));

  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},'Origin Robots & /llms.txt Check'),
    el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'geo-probe-btn'},'Check /robots.txt & /llms.txt')
   ]),
   el('div',{className:'rl-kv-meta',style:'margin-bottom:8px'},[
    pill(`Score: ${geo.readyScore}`,scoreTone),
    geo.blockingMeta?pill('AI citation meta restricted','err'):pill('No AI meta block','ok'),
    geo.aiDirectives.length>0?pill(geo.aiDirectives.join(', '),'warn'):null
   ]),
   geo.llmsProbe
    ?el('div',{className:'rl-muted'},geo.llmsProbe.soft404
     ?'/llms.txt returned HTML (SPA soft-404 fallback).'
     :(geo.llmsProbe.present
      ?`/llms.txt HTTP ${geo.llmsProbe.status} — "${geo.llmsProbe.title||'Untitled'}" (${geo.llmsProbe.linkCount} links)`
      :`/llms.txt HTTP ${geo.llmsProbe.status??'-'} — not found`))
    :el('div',{className:'rl-muted'},'Click "Check /robots.txt & /llms.txt" to inspect same-origin AI crawler rules cleanly on demand.')
  ]));

  if(geo.robotsProbe){
   const tbody=el('tbody');
   for(const b of geo.robotsProbe.bots){
    tbody.appendChild(el('tr',null,[
     el('td',null,b.agent),
     el('td',null,pill(b.role.toUpperCase(),b.role==='search'?'info':'neutral')),
     el('td',null,pill(b.status.toUpperCase(),b.status==='allowed'?'ok':'err')),
     el('td',null,b.matchedRule)
    ]));
   }
   body.appendChild(el('div',{className:'rl-table-wrap'},el('table',{className:'rl-table'},[
    el('thead',null,el('tr',null,[el('th',null,'Crawler'),el('th',null,'Role'),el('th',null,'Access'),el('th',null,'Matched Rule')])),
    tbody
   ])));
  }

  const td=model.techDiff;
  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},'HTTP Headers & Raw HTML vs JS Diff'),
    el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'geo-diff-btn'},extCopy[locale].diffBtn)
   ]),
   !td
    ?el('div',{className:'rl-muted'},'Fetch the initial server HTML response and compare Title, Canonical, Robots, Schema, and Visible Words against Chrome\'s rendered DOM.')
    :(!td.ok
     ?el('div',{className:'rl-kv-meta'},pill(td.error||'Raw HTML fetch failed','err'))
     :[
      el('div',{className:'rl-kv-meta',style:'margin-bottom:8px'},[
       pill(`HTTP ${td.status}`,td.status>=200&&td.status<300?'ok':(td.status>=300&&td.status<400?'warn':'err')),
       td.redirected?pill('REDIRECTED','warn'):null,
       pill(`Hidden without JS: ${td.diff.hiddenWithoutJsPct}%`,td.diff.hiddenWithoutJsPct>=30?'err':'ok'),
       ...td.diff.warnings.map(w=>pill(w,'warn'))
      ]),
      Object.keys(td.headers).length>0
       ?el('div',{className:'rl-kv',style:'margin-bottom:8px'},Object.entries(td.headers).map(([hk,hv])=>el('div',{className:'rl-kv-row'},[
        el('div',{className:'rl-kv-k'},hk),
        el('div',{className:'rl-kv-v'},hv)
       ])))
       :null,
      el('div',{className:'rl-table-wrap'},el('table',{className:'rl-table'},[
       el('thead',null,el('tr',null,[el('th',null,'Field'),el('th',null,'Raw HTML (Server)'),el('th',null,'Rendered DOM')])),
       el('tbody',null,td.diff.rows.map(r=>el('tr',{className:r.changed?'rl-diff-changed':''},[
        el('td',{className:'rl-field-cell'},[el('span',null,r.field),r.changed?el('div',{style:'margin-top:2px'},pill('CHANGED','warn')):null]),
        el('td',null,r.raw||'(empty)'),
        el('td',null,r.rendered||'(empty)')
       ])))
      ]))
     ])
  ]));
 }

 function renderSerp(body){
  const sr=model.serp;
  const brief=sr.brief;
  body.appendChild(el('div',{className:'rl-toolbar'},[
   el('div',{className:'rl-seg'},[
    el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'sr-send-workbench'},extCopy[locale].sendWorkbenchBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'sr-copy-brief',disabled:!sr.isSerp},extCopy[locale].copyBriefBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'sr-copy-packet'},extCopy[locale].copyPacketBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'sr-copy-gap'},extCopy[locale].extractBtn)
   ]),
   el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'sr-open-web'},extCopy[locale].openWebBtn)
  ]));

  if(!sr.isSerp||!brief){
   body.appendChild(el('section',{className:'rl-card'},[
    el('div',{className:'rl-card-head'},[el('h2',{className:'rl-card-title'},'Page Competitor & Prompt Handoff')]),
    el('p',{className:'rl-muted',style:'margin:0 0 8px'},'Open any Google, Yandex, Bing, or DuckDuckGo search results page to extract Top-10 URLs, AI Overviews, and PAA into a Markdown brief. On normal pages, you can copy a competitor profile or AI editor fix prompt.'),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'sr-copy-prompt'},extCopy[locale].copyPromptBtn)
   ]));
   return;
  }

  body.appendChild(el('div',{className:'rl-kpis'},[
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},brief.engine),el('div',{className:'rl-kpi-lbl'},'Engine')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},brief.resultsCount),el('div',{className:'rl-kpi-lbl'},'Top Results')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},brief.aiOverview.present?'YES':'NO'),el('div',{className:'rl-kpi-lbl'},'AI Overview')]),
   el('div',{className:'rl-kpi'},[el('div',{className:'rl-kpi-val'},brief.questionsCount),el('div',{className:'rl-kpi-lbl'},'PAA Questions')])
  ]));

  if(brief.aiOverview.present){
   body.appendChild(el('section',{className:'rl-card'},[
    el('div',{className:'rl-card-head'},[el('h2',{className:'rl-card-title'},'AI Overview Snapshot')]),
    el('div',{style:'margin-bottom:6px'},brief.aiOverview.text),
    brief.aiOverview.citationUrls.length>0
     ?el('div',{className:'rl-quick-links'},brief.aiOverview.citationUrls.map(u=>el('span',{className:'rl-pill'},makeExtLink(u,u))))
     :null
   ]));
  }

  const tbody=el('tbody');
  for(const r of brief.results){
   tbody.appendChild(el('tr',null,[
    el('td',null,pill(`#${r.position}`,'neutral')),
    el('td',null,[el('div',{style:'font-weight:600'},r.title||r.domain),el('div',null,makeExtLink(r.url,r.url))])
   ]));
  }
  body.appendChild(el('div',{className:'rl-table-wrap'},el('table',{className:'rl-table'},[
   el('thead',null,el('tr',null,[el('th',null,'#'),el('th',null,'Organic Result')])),
   tbody
  ])));
 }

 function renderSavedUrls(body){
  const t=extCopy[locale];
  const hasCurrent=Boolean(activeSnapshot?.url&&model);
  body.appendChild(el('div',{className:'rl-toolbar'},[
   el('div',{className:'rl-actions'},[
    el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'sv-save-current',disabled:!hasCurrent},t.saveUrlBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'sv-copy-urls',disabled:savedUrls.length===0},t.copyUrlsBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'sv-export-csv',disabled:savedUrls.length===0},'Export CSV'),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'sv-clear-all',disabled:savedUrls.length===0},t.clearAllBtn)
   ])
  ]));

  if(savedUrls.length===0){
   body.appendChild(el('div',{className:'rl-empty'},t.savedEmpty));
   return;
  }

  if(savedUrls.length>=2){
   const metricBtns=[
    ['scores',t.compareMetricScores],
    ['words',t.compareMetricWords],
    ['lcp',t.compareMetricLcp]
   ].map(([id,label])=>el('button',{
    type:'button',
    className:`rl-btn rl-btn-sm${savedCompareMetric===id?' active':''}`,
    'data-compare-metric':id
   },label));
   body.appendChild(el('section',{className:'rl-chart-card rl-chart-card-full'},[
    el('div',{className:'rl-chart-head'},[
     el('h2',{className:'rl-chart-title'},t.compareTitle),
     el('div',{className:'rl-seg'},metricBtns)
    ]),
    el('div',{className:'rl-chart-wrap'},el('canvas',{id:'rl-chart-saved'}))
   ]));
  }

  const tbody=el('tbody');
  for(const item of savedUrls){
   const idxTone=item.indexability==='indexable'?'ok':'err';
   const rmBtn=el('button',{type:'button',className:'rl-btn rl-btn-sm','data-remove-url':item.url},'×');
   tbody.appendChild(el('tr',null,[
    el('td',null,[
     makeExtLink(item.url,item.host||item.url),
     item.title?el('div',{className:'rl-saved-title',title:item.title},item.title):null
    ]),
    el('td',null,pill(item.indexability==='indexable'?'OK':'NO',idxTone)),
    el('td',null,item.wordCount??0),
    el('td',null,`${item.geoScore??0}/100`),
    el('td',null,item.lcpMs!==null&&item.lcpMs!==undefined?`${item.lcpMs}ms`:'-'),
    el('td',null,rmBtn)
   ]));
  }

  body.appendChild(el('div',{className:'rl-table-wrap'},el('table',{className:'rl-table'},[
   el('thead',null,el('tr',null,[
    el('th',null,'URL'),
    el('th',null,'Index'),
    el('th',null,'Words'),
    el('th',null,'AI'),
    el('th',null,'LCP'),
    el('th',null,'')
   ])),
   tbody
  ])));
 }

 function renderSearchTools(body){
  const t=extCopy[locale];
  const hasSerpResults=Boolean(model?.serp?.brief?.results?.length>0);
  const currentQuery=searchToolsState.query||(activeSnapshot?.serp?.isSerp?(activeSnapshot.serp.query||''):'');

  let overlayNote=null;
  if(lastSerpOverlayResult){
   overlayNote=lastSerpOverlayResult.isSerp
    ?pill(`#1..#${lastSerpOverlayResult.rankCount} · ${lastSerpOverlayResult.matchCount} match`,'ok')
    :pill('Non-SERP tab','warn');
  }

  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},t.searchSettingsTitle),
    overlayNote
   ]),
   el('label',{className:'rl-check-row'},[
    el('input',{type:'checkbox',id:'st-pos-check',...(searchToolsState.positionNumbers?{checked:'checked'}:{})}),
    el('span',null,t.positionNumbersLabel)
   ]),
   el('label',{className:'rl-check-row',style:'margin-top:6px'},[
    el('input',{type:'checkbox',id:'st-serp-bar',...(searchToolsState.showSerpBar!==false?{checked:'checked'}:{})}),
    el('span',null,t.serpBarLabel)
   ]),
   el('div',{className:'rl-actions',style:'margin-top:8px'},[
    el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'st-apply-serp'},t.applySerpBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'st-clear-serp'},t.clearSerpBtn),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'st-export-serp',disabled:!hasSerpResults},t.exportSerpCsvBtn)
   ])
  ]));

  const locSelect=el('select',{className:'rl-select',id:'st-location'},[
   ...LOCAL_SEARCH_LOCATIONS.map(loc=>el('option',{value:loc.id,...(searchToolsState.locationId===loc.id?{selected:'selected'}:{})},loc.label)),
   el('option',{value:'custom',...(searchToolsState.locationId==='custom'?{selected:'selected'}:{})},'Custom (UULE)')
  ]);

  const domSelect=el('select',{className:'rl-select',id:'st-domain'},
   LOCAL_SEARCH_DOMAINS.map(dom=>el('option',{value:dom,...(searchToolsState.domain===dom?{selected:'selected'}:{})},dom))
  );

  const langSelect=el('select',{className:'rl-select',id:'st-language'},
   LOCAL_SEARCH_LANGUAGES.map(l=>el('option',{value:l.code,...(searchToolsState.language===l.code?{selected:'selected'}:{})},l.label))
  );

  const deviceBtns=['desktop','android','ipad','iphone'].map(dev=>{
   const lbl=dev==='desktop'?'Desktop':(dev==='android'?'Android':(dev==='ipad'?'iPad':'iPhone'));
   return el('button',{
    type:'button',
    className:`rl-btn rl-btn-sm${searchToolsState.device===dev?' active':''}`,
    'data-device':dev
   },lbl);
  });

  const simRows=[
   el('div',{className:'rl-form-row'},[
    el('label',{className:'rl-form-lbl',for:'st-query'},t.queryLabel),
    el('input',{type:'search',className:'rl-input',id:'st-query',placeholder:t.queryPlaceholder,value:currentQuery})
   ]),
   el('div',{className:'rl-form-row'},[
    el('label',{className:'rl-form-lbl',for:'st-location'},t.locationLabel),
    locSelect
   ])
  ];

  if(searchToolsState.locationId==='custom'){
   simRows.push(el('div',{className:'rl-form-row'},[
    el('label',{className:'rl-form-lbl',for:'st-custom-location'},'Canonical'),
    el('input',{type:'text',className:'rl-input',id:'st-custom-location',placeholder:t.customLocationPlaceholder,value:searchToolsState.customLocation||''})
   ]));
  }

  simRows.push(
   el('div',{className:'rl-form-row'},[
    el('label',{className:'rl-form-lbl',for:'st-domain'},t.domainLabel),
    domSelect
   ]),
   el('div',{className:'rl-form-row'},[
    el('label',{className:'rl-form-lbl',for:'st-language'},t.languageLabel),
    langSelect
   ]),
   el('div',{className:'rl-form-row'},[
    el('span',{className:'rl-form-lbl'},t.deviceLabel),
    el('div',{className:'rl-seg'},deviceBtns)
   ]),
   el('div',{className:'rl-form-row'},[
    el('span',null,''),
    el('div',{className:'rl-actions'},[
     el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'st-launch-search'},t.searchBtn),
     el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'st-copy-url'},t.copyUrlBtn)
    ])
   ])
  );

  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},t.localSimTitle),
    el('button',{type:'button',className:'rl-link-action',id:'st-reset-sim'},t.resetBtn)
   ]),
   el('div',{className:'rl-form-grid'},simRows),
   searchToolsState.device!=='desktop'
    ?el('div',{className:'rl-note-inline'},t.deviceNote)
    :null
  ]));

  const hlBox=el('textarea',{className:'rl-textarea',id:'st-hl-text',placeholder:t.highlightPlaceholder},searchToolsState.highlightText||'');
  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},t.highlightResultsTitle),
    el('label',{className:'rl-check-row'},[
     el('input',{type:'checkbox',id:'st-hl-check',...(searchToolsState.highlightEnabled?{checked:'checked'}:{})})
    ])
   ]),
   hlBox
  ]));
 }

 function bindWorkflowHandlers(){
  const t=extCopy[locale];
  document.getElementById('sv-save-current')?.addEventListener('click',saveCurrentUrl);
  document.getElementById('sv-copy-urls')?.addEventListener('click',()=>{
   copyText(savedUrls.map(i=>i.url).join('\n'),'urlsCopied');
  });
  document.getElementById('sv-export-csv')?.addEventListener('click',()=>{
   copyText(exportSavedUrlsCsv(savedUrls),'copiedCsv');
  });
  document.getElementById('sv-clear-all')?.addEventListener('click',async()=>{
   savedUrls=[];
   await persistSavedUrls();
   setStatus(t.savedCleared);
   render();
  });
  for(const btn of document.querySelectorAll('[data-compare-metric]')){
   btn.addEventListener('click',()=>{
    savedCompareMetric=btn.getAttribute('data-compare-metric')||'scores';
    render();
   });
  }
  for(const btn of document.querySelectorAll('[data-remove-url]')){
   btn.addEventListener('click',async()=>{
    const targetUrl=btn.getAttribute('data-remove-url');
    savedUrls=savedUrls.filter(item=>item.url!==targetUrl);
    await persistSavedUrls();
    render();
   });
  }

  document.getElementById('st-pos-check')?.addEventListener('change',async e=>{
   searchToolsState.positionNumbers=Boolean(e.target.checked);
   await persistSearchTools();
  });
  document.getElementById('st-serp-bar')?.addEventListener('change',async e=>{
   searchToolsState.showSerpBar=Boolean(e.target.checked);
   await persistSearchTools();
  });
  document.getElementById('st-hl-check')?.addEventListener('change',async e=>{
   searchToolsState.highlightEnabled=Boolean(e.target.checked);
   await persistSearchTools();
  });
  document.getElementById('st-apply-serp')?.addEventListener('click',()=>runSerpOverlay({clear:false}));
  document.getElementById('st-clear-serp')?.addEventListener('click',()=>runSerpOverlay({clear:true}));
  document.getElementById('st-export-serp')?.addEventListener('click',()=>{
   const results=model?.serp?.brief?.results||[];
   if(results.length===0)return;
   copyText(exportSerpResultsCsv(results,parseHighlightPatterns(searchToolsState.highlightText)),'copiedCsv');
  });

  document.getElementById('st-query')?.addEventListener('input',e=>{
   searchToolsState.query=e.target.value;
   persistSearchTools();
  });
  document.getElementById('st-location')?.addEventListener('change',async e=>{
   searchToolsState.locationId=e.target.value;
   await persistSearchTools();
   render();
  });
  document.getElementById('st-custom-location')?.addEventListener('input',e=>{
   searchToolsState.customLocation=e.target.value;
   persistSearchTools();
  });
  document.getElementById('st-domain')?.addEventListener('change',async e=>{
   searchToolsState.domain=e.target.value;
   await persistSearchTools();
  });
  document.getElementById('st-language')?.addEventListener('change',async e=>{
   searchToolsState.language=e.target.value;
   await persistSearchTools();
  });
  for(const btn of document.querySelectorAll('[data-device]')){
   btn.addEventListener('click',async()=>{
    searchToolsState.device=btn.getAttribute('data-device')||'desktop';
    await persistSearchTools();
    render();
   });
  }
  document.getElementById('st-hl-text')?.addEventListener('input',e=>{
   searchToolsState.highlightText=e.target.value;
   persistSearchTools();
  });

  document.getElementById('st-reset-sim')?.addEventListener('click',async()=>{
   searchToolsState={
    ...searchToolsState,
    query:'',
    locationId:'default',
    customLocation:'',
    domain:'google.com',
    language:'',
    device:'desktop'
   };
   await persistSearchTools();
   render();
  });

  const resolveSimPayload=()=>{
   const effectiveQuery=(searchToolsState.query||(activeSnapshot?.serp?.isSerp?(activeSnapshot.serp.query||''):'')).trim();
   return buildLocalSearchUrl({...searchToolsState,query:effectiveQuery});
  };

  document.getElementById('st-launch-search')?.addEventListener('click',async()=>{
   const built=resolveSimPayload();
   if(!built.url){
    setStatus(t.enterQueryMsg);
    return;
   }
   try{
    if(globalThis.chrome?.tabs?.create)await chrome.tabs.create({url:built.url});
    else window.open(built.url,'_blank','noopener');
   }catch{
    setStatus(t.blocked);
   }
  });
  document.getElementById('st-copy-url')?.addEventListener('click',()=>{
   const built=resolveSimPayload();
   if(!built.url){
    setStatus(t.enterQueryMsg);
    return;
   }
   copyText(built.url,'urlCopied');
  });
 }

 function bindTabActionHandlers(){
  document.getElementById('an-download-card')?.addEventListener('click',downloadShareableCard);
  document.getElementById('an-download-html')?.addEventListener('click',downloadHtmlReport);
  document.getElementById('an-send-workbench')?.addEventListener('click',sendToLocalWorkbench);
  document.getElementById('an-clear-history')?.addEventListener('click',async()=>{
   const urlKey=model?.overview?.url||activeSnapshot?.url||'';
   if(urlKey&&auditHistory&&Object.prototype.hasOwnProperty.call(auditHistory,urlKey)){
    const next={...auditHistory};
    delete next[urlKey];
    auditHistory=next;
    await persistAuditHistory();
    setStatus(extCopy[locale].historyCleared);
    render();
   }
  });
  document.getElementById('ov-hl-lcp')?.addEventListener('click',()=>{
   const sel=model?.overview?.cwv?.lcpSelector;
   if(sel)applyHighlight('lcp',sel);
  });
  document.getElementById('ov-open-donor')?.addEventListener('click',()=>{
   activeTab='donor';
   render();
  });
  document.getElementById('ov-hl-toxic')?.addEventListener('click',()=>{
   applyHighlight('toxic-outbound',model?.donor?.toxicLinks||[]);
  });
  document.getElementById('dn-hl-toxic')?.addEventListener('click',()=>{
   applyHighlight('toxic-outbound',model?.donor?.toxicLinks||[]);
  });
  document.getElementById('dn-hl-clear')?.addEventListener('click',()=>applyHighlight('clear'));
  document.getElementById('dn-copy-md')?.addEventListener('click',()=>{
   copyText(formatDonorReportMarkdown(activeSnapshot,model.donor,locale),'copiedDonorMd');
  });
  document.getElementById('dn-copy-json')?.addEventListener('click',()=>{
   copyText(JSON.stringify(model.donor,null,2),'copiedDonorJson');
  });
  document.getElementById('dn-send-workbench')?.addEventListener('click',sendToLocalWorkbench);
  document.getElementById('ov-copy-prompt')?.addEventListener('click',()=>{
   copyText(formatAiEditorPrompt(activeSnapshot,model.overview.evaluation,locale),'copiedPrompt');
  });
  document.getElementById('hd-copy-outline')?.addEventListener('click',()=>{
   copyText(formatHeadingsOutline(model.headings.items),'copiedOutline');
  });
  document.getElementById('lk-check-btn')?.addEventListener('click',runLinkChecks);
  document.getElementById('lk-hl-broken')?.addEventListener('click',()=>{
   const brokenUrls=(model?.links?.items||[]).filter(l=>l.linkOk===false).map(l=>l.href);
   applyHighlight('broken-links',brokenUrls);
  });
  document.getElementById('lk-copy-csv')?.addEventListener('click',()=>{
   copyText(exportLinksCsv(model.links.items),'copiedCsv');
  });
  document.getElementById('im-hl-alt')?.addEventListener('click',()=>applyHighlight('missing-alt'));
  document.getElementById('im-hl-oversized')?.addEventListener('click',()=>applyHighlight('oversized-img'));
  document.getElementById('im-hl-clear')?.addEventListener('click',()=>applyHighlight('clear'));
  document.getElementById('im-copy-csv')?.addEventListener('click',()=>{
   copyText(exportImagesCsv(model.images.items),'copiedCsv');
  });
  document.getElementById('sc-copy-jsonld')?.addEventListener('click',()=>{
   copyText(JSON.stringify(model.schema.blocks,null,2),'copiedJsonLd');
  });
  document.getElementById('geo-probe-btn')?.addEventListener('click',runGeoProbe);
  document.getElementById('geo-diff-btn')?.addEventListener('click',runRawDiffProbe);
  document.getElementById('sr-send-workbench')?.addEventListener('click',sendToLocalWorkbench);
  document.getElementById('sr-copy-brief')?.addEventListener('click',()=>{
   if(model.serp.brief)copyText(model.serp.brief.markdownBrief,'copiedBrief');
  });
  document.getElementById('sr-copy-packet')?.addEventListener('click',()=>{
   copyText(JSON.stringify(activeSnapshot.packet,null,2),'copiedPacket');
  });
  document.getElementById('sr-copy-gap')?.addEventListener('click',()=>{
   const exported=buildCompetitorOrSerpExport(activeSnapshot);
   copyText(JSON.stringify(exported.payload,null,2),exported.mode==='serp-cluster'?'doneExtractSerp':'doneExtractComp');
  });
  document.getElementById('sr-copy-prompt')?.addEventListener('click',()=>{
   copyText(formatAiEditorPrompt(activeSnapshot,model.overview.evaluation,locale),'copiedPrompt');
  });
  document.getElementById('sr-open-web')?.addEventListener('click',async()=>{
   const t=extCopy[locale];
   try{
    const exported=buildCompetitorOrSerpExport(activeSnapshot);
    await navigator.clipboard.writeText(JSON.stringify(exported.payload,null,2));
    const targetUrl=exported.mode==='serp-cluster'
     ?resolveWebPanelUrl(locale,'serp-clusterer')
     :buildWebSuiteDeepLink(locale,'explorer',activeSnapshot?.url||'');
    if(globalThis.chrome?.tabs?.create)await chrome.tabs.create({url:targetUrl});
    setStatus(t.copiedAndWeb);
   }catch{
    setStatus(t.copyFail);
   }
  });
 }

 function mountAnalyticsCharts(){
  const an=model?.analytics;
  if(!an)return;
  const sc=an.scores;
  const gridColor='#ebedf0';
  const tickColor='#6b7280';

  const radarEl=document.getElementById('rl-chart-radar');
  if(radarEl){
   createChart(radarEl,{
    type:'radar',
    data:{
     labels:['Meta','Structure','Speed','Links','Schema','AI/GEO'],
     datasets:[{
      label:'Score',
      data:[sc.metadata,sc.structure,sc.performance,sc.linksMedia,sc.schemaSocial,sc.aiGeo],
      backgroundColor:'rgba(1, 76, 217, 0.14)',
      borderColor:'#014cd9',
      borderWidth:2,
      pointBackgroundColor:'#014cd9',
      pointRadius:3
     }]
    },
    options:{
     layout:{padding:2},
     plugins:{legend:{display:false}},
     scales:{
      r:{
       min:0,
       max:100,
       ticks:{stepSize:25,display:false},
       grid:{color:gridColor},
       angleLines:{color:gridColor},
       pointLabels:{color:'#374151',font:{size:10}}
      }
     }
    }
   });
  }

  const resEl=document.getElementById('rl-chart-resources');
  if(resEl){
   const cats=an.resourceSummary.categories.filter(c=>c.transferKb>0).sort((a,b)=>b.transferKb-a.transferKb);
   const palette=['#014cd9','#157347','#b45309','#4b5563','#b91c1c','#6b7280','#9ca3af'];
   createChart(resEl,{
    type:'doughnut',
    data:{
     labels:cats.map(c=>`${c.label} (${c.count})`),
     datasets:[{
      data:cats.map(c=>c.transferKb),
      backgroundColor:cats.map((_,i)=>palette[i%palette.length]),
      borderColor:'#ffffff',
      borderWidth:1.5
     }]
    },
    options:{
     cutout:'58%',
     plugins:{
      legend:{position:'right',labels:{boxWidth:10,font:{size:10.5},color:'#374151'}}
     }
    }
   });
  }

  const timingEl=document.getElementById('rl-chart-timing');
  if(timingEl&&an.cwvTimeline.length>0){
   const toneColor=tone=>tone==='ok'?'#157347':(tone==='warn'?'#b45309':'#b91c1c');
   createChart(timingEl,{
    type:'bar',
    data:{
     labels:an.cwvTimeline.map(p=>p.label),
     datasets:[{
      label:'ms',
      data:an.cwvTimeline.map(p=>p.ms),
      backgroundColor:an.cwvTimeline.map(p=>toneColor(p.tone)),
      borderRadius:3,
      barThickness:16
     }]
    },
    options:{
     indexAxis:'y',
     plugins:{legend:{display:false}},
     scales:{
      x:{beginAtZero:true,grid:{color:gridColor},ticks:{color:tickColor,font:{size:10.5}}},
      y:{grid:{display:false},ticks:{color:'#374151',font:{size:10.5}}}
     }
    }
   });
  }

  const termsEl=document.getElementById('rl-chart-terms');
  if(termsEl&&an.topTerms.length>0){
   const slice=an.topTerms.slice(0,8);
   createChart(termsEl,{
    type:'bar',
    data:{
     labels:slice.map(item=>item.term),
     datasets:[{
      label:'Count',
      data:slice.map(item=>item.count),
      backgroundColor:'#014cd9',
      borderRadius:3,
      barThickness:14
     }]
    },
    options:{
     indexAxis:'y',
     plugins:{
      legend:{display:false},
      tooltip:{
       callbacks:{
        label:ctx=>{
         const termObj=slice[ctx.dataIndex];
         return termObj&&termObj.densityPct>0
          ?`${termObj.count} (${termObj.densityPct}%)`
          :`${ctx.parsed.x}`;
        }
       }
      }
     },
     scales:{
      x:{beginAtZero:true,grid:{color:gridColor},ticks:{precision:0,color:tickColor,font:{size:10.5}}},
      y:{grid:{display:false},ticks:{color:'#374151',font:{size:10.5}}}
     }
    }
   });
  }

  const histEl=document.getElementById('rl-chart-history');
  const urlKey=model.overview?.url||activeSnapshot?.url||'';
  const urlHistory=Array.isArray(auditHistory?.[urlKey])?auditHistory[urlKey]:[];
  if(histEl&&urlHistory.length>=2){
   const labels=urlHistory.map(p=>{
    const d=new Date(p.ts);
    return Number.isNaN(d.getTime())?String(p.ts).slice(0,16):`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
   });
   createChart(histEl,{
    type:'line',
    data:{
     labels,
     datasets:[
      {
       label:'Overall Score',
       data:urlHistory.map(p=>p.overallScore),
       borderColor:'#014cd9',
       backgroundColor:'rgba(1, 76, 217, 0.08)',
       tension:0.25,
       borderWidth:2,
       pointRadius:3,
       fill:true
      },
      {
       label:'AI / GEO',
       data:urlHistory.map(p=>p.geoScore),
       borderColor:'#157347',
       backgroundColor:'transparent',
       tension:0.25,
       borderWidth:2,
       pointRadius:3
      }
     ]
    },
    options:{
     plugins:{legend:{position:'top',labels:{boxWidth:10,font:{size:11},color:'#374151'}}},
     scales:{
      x:{grid:{display:false},ticks:{color:tickColor,font:{size:10.5}}},
      y:{min:0,max:100,grid:{color:gridColor},ticks:{stepSize:25,color:tickColor,font:{size:10.5}}}
     }
    }
   });
  }
 }

 function mountHeadingsChart(){
  const hdEl=document.getElementById('rl-chart-headings');
  if(!hdEl||!model?.headings)return;
  const lvls=['h1','h2','h3','h4','h5','h6'];
  createChart(hdEl,{
   type:'bar',
   data:{
    labels:lvls.map(l=>l.toUpperCase()),
    datasets:[{
     label:'Count',
     data:lvls.map(l=>model.headings.counts[l]||0),
     backgroundColor:lvls.map(l=>l==='h1'?(model.headings.counts.h1===1?'#157347':'#b91c1c'):'#014cd9'),
     borderRadius:3,
     barThickness:22
    }]
   },
   options:{
    plugins:{legend:{display:false}},
    scales:{
     x:{grid:{display:false},ticks:{color:'#374151',font:{size:10.5}}},
     y:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:10.5}}}
    }
   }
  });
 }

 function mountLinksChart(){
  const lkEl=document.getElementById('rl-chart-links');
  if(!lkEl||!model?.links)return;
  const lk=model.links;
  const items=[
   {filter:'internal',label:'Internal',value:lk.internal,color:'#014cd9'},
   {filter:'external',label:'External',value:lk.external,color:'#4b5563'},
   {filter:'nofollow',label:'Nofollow',value:lk.nofollow,color:'#b45309'},
   {filter:'empty',label:'Empty Anchor',value:lk.emptyAnchor,color:'#6b7280'}
  ];
  if(lk.checkedCount>0){
   items.push({filter:'broken',label:'Broken',value:lk.brokenCount,color:'#b91c1c'});
  }
  createChart(lkEl,{
   type:'bar',
   data:{
    labels:items.map(i=>i.label),
    datasets:[{
     label:'Links',
     data:items.map(i=>i.value),
     backgroundColor:items.map(i=>i.color),
     borderRadius:3,
     barThickness:14
    }]
   },
   options:{
    indexAxis:'y',
    onClick:(_evt,elements)=>{
     if(!Array.isArray(elements)||elements.length===0)return;
     const idx=elements[0].index;
     const target=items[idx];
     if(target){
      linkFilter=target.filter;
      render();
     }
    },
    plugins:{legend:{display:false}},
    scales:{
     x:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:10.5}}},
     y:{grid:{display:false},ticks:{color:'#374151',font:{size:10.5}}}
    }
   }
  });
 }

 function mountSavedComparisonChart(){
  const svEl=document.getElementById('rl-chart-saved');
  if(!svEl||savedUrls.length<2)return;
  const rows=savedUrls.slice(0,8);
  const labels=rows.map(item=>{
   try{
    const u=new URL(item.url);
    const shortPath=u.pathname&&u.pathname!=='/'?u.pathname:'';
    return `${u.hostname.replace(/^www\./,'')}${shortPath}`.slice(0,22);
   }catch{
    return String(item.host||item.url||'').slice(0,22);
   }
  });
  let datasets=[];
  let yOpts={beginAtZero:true,grid:{color:'#ebedf0'},ticks:{color:'#6b7280',font:{size:10.5}}};
  if(savedCompareMetric==='words'){
   datasets=[{label:'Words',data:rows.map(r=>Number(r.wordCount||0)),backgroundColor:'#014cd9',borderRadius:3}];
  }else if(savedCompareMetric==='lcp'){
   datasets=[{
    label:'LCP (ms)',
    data:rows.map(r=>r.lcpMs!==null&&r.lcpMs!==undefined?Number(r.lcpMs):0),
    backgroundColor:rows.map(r=>{
     const ms=Number(r.lcpMs);
     if(!Number.isFinite(ms)||r.lcpMs===null||r.lcpMs===undefined)return '#9ca3af';
     return ms<=2500?'#157347':(ms<=4000?'#b45309':'#b91c1c');
    }),
    borderRadius:3
   }];
  }else{
   datasets=[
    {label:'Overall Score',data:rows.map(r=>Number(r.overallScore||0)),backgroundColor:'#014cd9',borderRadius:3},
    {label:'AI / GEO',data:rows.map(r=>Number(r.geoScore||0)),backgroundColor:'#157347',borderRadius:3}
   ];
   yOpts={min:0,max:100,grid:{color:'#ebedf0'},ticks:{stepSize:25,color:'#6b7280',font:{size:10.5}}};
  }
  createChart(svEl,{
   type:'bar',
   data:{labels,datasets},
   options:{
    plugins:{legend:{position:'top',labels:{boxWidth:10,font:{size:10.5},color:'#374151'}}},
    scales:{
     x:{grid:{display:false},ticks:{color:'#374151',font:{size:10.5}}},
     y:yOpts
    }
   }
  });
 }

 function mountActiveCharts(){
  if(activeTab==='analytics')mountAnalyticsCharts();
  else if(activeTab==='headings')mountHeadingsChart();
  else if(activeTab==='links')mountLinksChart();
  else if(activeTab==='saved')mountSavedComparisonChart();
 }

 function render(){
  const t=extCopy[locale];
  document.documentElement.lang=locale;
  destroyCharts();
  root.replaceChildren();

  let hostLabel=t.badge;
  if(activeSnapshot?.url){
   try{hostLabel=new URL(activeSnapshot.url).hostname;}catch{}
  }

  const isAlreadySaved=Boolean(activeSnapshot?.url&&savedUrls.some(item=>item.url===activeSnapshot.url));
  const utilActions=[
   el('button',{type:'button',className:'rl-side-btn rl-side-btn-primary',id:'btn-refresh'},t.inspectBtn)
  ];
  if(activeSnapshot?.url&&model){
   utilActions.push(el('button',{type:'button',className:'rl-side-btn',id:'btn-save-url'},isAlreadySaved?t.savedUrlBtn:t.saveUrlBtn));
  }
  if(mode==='popup'&&globalThis.chrome?.sidePanel?.open){
   utilActions.push(el('button',{type:'button',className:'rl-side-btn',id:'btn-sidepanel'},t.sidePanelBtn));
  }
  utilActions.push(el('button',{type:'button',className:'rl-side-btn',id:'btn-lang'},t.langLabel));

  const tabBar=el('nav',{className:'rl-tabs',role:'tablist'});
  const appendTab=tabId=>{
   const cnt=tabCountFor(tabId);
   const tabBtn=el('button',{
    type:'button',
    role:'tab',
    className:'rl-tab',
    'aria-selected':activeTab===tabId?'true':'false'
   },[
    el('span',null,t.tabs[tabId]),
    cnt!==null?el('span',{className:'rl-tab-count'},cnt):null
   ]);
   tabBtn.addEventListener('click',()=>{activeTab=tabId;render();});
   tabBar.appendChild(tabBtn);
  };
  for(const tabId of INSPECT_TABS)appendTab(tabId);
  tabBar.appendChild(el('div',{className:'rl-side-divider'}));
  for(const tabId of WORKFLOW_TABS)appendTab(tabId);

  const sidebar=el('aside',{className:'rl-sidebar'},[
   el('div',{className:'rl-brand'},[
    el('span',{className:'rl-brand-title'},'Reproleaf'),
    el('span',{className:'rl-host'},hostLabel)
   ]),
   tabBar,
   el('div',{className:'rl-side-utils'},utilActions)
  ]);

  const pageHead=el('div',{className:'rl-page-head'},[
   el('h1',{className:'rl-page-title'},t.tabs[activeTab]||'Reproleaf'),
   el('p',{className:'rl-status',id:'rl-status-line',role:'status','aria-live':'polite'},statusMessage||t.note)
  ]);

  const body=el('div',{className:'rl-body'});

  if(activeTab==='saved')renderSavedUrls(body);
  else if(activeTab==='searchTools')renderSearchTools(body);
  else if(!model)body.appendChild(el('div',{className:'rl-empty'},t.sidePanelEmpty));
  else if(activeTab==='overview')renderOverview(body);
  else if(activeTab==='analytics')renderAnalytics(body);
  else if(activeTab==='donor')renderDonor(body);
  else if(activeTab==='headings')renderHeadings(body);
  else if(activeTab==='links')renderLinks(body);
  else if(activeTab==='images')renderImages(body);
  else if(activeTab==='schema')renderSchema(body);
  else if(activeTab==='social')renderSocial(body);
  else if(activeTab==='geo')renderGeo(body);
  else if(activeTab==='serp')renderSerp(body);

  const mainPane=el('main',{className:'rl-main'},[pageHead,body]);
  root.append(sidebar,mainPane);
  mountActiveCharts();

  document.getElementById('btn-refresh')?.addEventListener('click',captureActiveTab);
  document.getElementById('btn-save-url')?.addEventListener('click',saveCurrentUrl);
  document.getElementById('btn-lang')?.addEventListener('click',()=>{
   locale=locale==='ru'?'en':'ru';
   if(activeSnapshot)model=buildDetailedInspection(activeSnapshot,locale);
   render();
  });
  document.getElementById('btn-sidepanel')?.addEventListener('click',async()=>{
   try{
    if(!chrome?.sidePanel?.open)return;
    const winId=activeWindowId!==null?activeWindowId:chrome.windows?.WINDOW_ID_CURRENT;
    if(winId!==undefined){
     await chrome.sidePanel.open({windowId:winId});
     setStatus(t.sidePanelOpened);
     window.close();
     return;
    }
   }catch{
    setStatus(t.blocked);
   }
  });

  bindWorkflowHandlers();
  if(model)bindTabActionHandlers();
 }

 async function bootstrap(){
  await loadLocalState();
  render();
  if(mode==='popup'){
   try{
    const win=await globalThis.chrome?.windows?.getCurrent?.();
    if(win?.id!==undefined)activeWindowId=win.id;
   }catch{}
   await captureActiveTab();
  }else{
   const cached=await loadSessionSnapshot();
   if(cached){
    activeSnapshot=cached;
    model=buildDetailedInspection(cached,locale);
    setStatus(extCopy[locale].doneInspect);
    render();
   }else{
    await captureActiveTab();
   }
   try{
    if(globalThis.chrome?.storage?.onChanged){
     chrome.storage.onChanged.addListener((changes,area)=>{
      if(area==='session'&&changes[SESSION_SNAPSHOT_KEY]?.newValue){
       activeSnapshot=changes[SESSION_SNAPSHOT_KEY].newValue;
       activeHighlight='clear';
       model=buildDetailedInspection(activeSnapshot,locale);
       setStatus(extCopy[locale].doneInspect);
       render();
      }
     });
    }
   }catch{}
  }
 }

 bootstrap();
}
