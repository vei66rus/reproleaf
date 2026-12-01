import {
 buildCompetitorOrSerpExport,
 buildDetailedInspection,
 exportImagesCsv,
 exportLinksCsv,
 extCopy,
 formatAiEditorPrompt,
 formatHeadingsOutline,
 resolveWebPanelUrl
} from './handoff-core.mjs';
import {
 checkSameOriginLinks,
 extractActivePageDom,
 probeOriginGeoFiles,
 probeRawVsRenderedDiff,
 togglePageHighlights
} from './dom-capture.mjs';

const SESSION_SNAPSHOT_KEY='reproleafLastSnapshot';
const TAB_ORDER=['overview','headings','links','images','schema','social','geo','serp'];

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
   setStatus(t.doneGeoProbe);
   render();
  }catch{
   setStatus(t.failGeoProbe);
  }
 }

 function tabCountFor(tabId){
  if(!model)return null;
  if(tabId==='overview')return model.overview.evaluation.findings.length;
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
  body.appendChild(el('section',{className:'rl-card'},[
   el('div',{className:'rl-card-head'},[
    el('h2',{className:'rl-card-title'},`Findings (${evalRes.findings.length})`),
    el('button',{type:'button',className:'rl-btn rl-btn-sm',id:'ov-copy-prompt'},extCopy[locale].copyPromptBtn)
   ]),
   findingsList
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
    el('button',{type:'button',className:'rl-btn rl-btn-sm rl-btn-primary',id:'sr-copy-brief',disabled:!sr.isSerp},extCopy[locale].copyBriefBtn),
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

 function bindTabActionHandlers(){
  document.getElementById('ov-hl-lcp')?.addEventListener('click',()=>{
   const sel=model?.overview?.cwv?.lcpSelector;
   if(sel)applyHighlight('lcp',sel);
  });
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
    const slug=exported.mode==='serp-cluster'?'serp-clusterer':'geo-readiness-checker';
    const targetUrl=resolveWebPanelUrl(locale,slug);
    if(globalThis.chrome?.tabs?.create)await chrome.tabs.create({url:targetUrl});
    setStatus(t.copiedAndWeb);
   }catch{
    setStatus(t.copyFail);
   }
  });
 }

 function render(){
  const t=extCopy[locale];
  document.documentElement.lang=locale;
  root.replaceChildren();

  let hostLabel=t.badge;
  if(activeSnapshot?.url){
   try{hostLabel=new URL(activeSnapshot.url).hostname;}catch{}
  }

  const utilActions=[
   el('button',{type:'button',className:'rl-side-btn rl-side-btn-primary',id:'btn-refresh'},t.inspectBtn)
  ];
  if(mode==='popup'&&globalThis.chrome?.sidePanel?.open){
   utilActions.push(el('button',{type:'button',className:'rl-side-btn',id:'btn-sidepanel'},t.sidePanelBtn));
  }
  utilActions.push(el('button',{type:'button',className:'rl-side-btn',id:'btn-lang'},t.langLabel));

  const tabBar=el('nav',{className:'rl-tabs',role:'tablist'});
  for(const tabId of TAB_ORDER){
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
  }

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

  if(!model){
   body.appendChild(el('div',{className:'rl-empty'},t.sidePanelEmpty));
  }else{
   if(activeTab==='overview')renderOverview(body);
   else if(activeTab==='headings')renderHeadings(body);
   else if(activeTab==='links')renderLinks(body);
   else if(activeTab==='images')renderImages(body);
   else if(activeTab==='schema')renderSchema(body);
   else if(activeTab==='social')renderSocial(body);
   else if(activeTab==='geo')renderGeo(body);
   else if(activeTab==='serp')renderSerp(body);
  }

  const mainPane=el('main',{className:'rl-main'},[pageHead,body]);
  root.append(sidebar,mainPane);

  document.getElementById('btn-refresh')?.addEventListener('click',captureActiveTab);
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

  if(model)bindTabActionHandlers();
 }

 async function bootstrap(){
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
