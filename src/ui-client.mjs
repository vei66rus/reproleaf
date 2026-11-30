function escapeHtml(value){
 return String(value??'')
  .replaceAll('&','&amp;')
  .replaceAll('<','&lt;')
  .replaceAll('>','&gt;')
  .replaceAll('"','&quot;')
  .replaceAll("'",'&#39;');
}

export function renderUiHtml({version,allowNetwork,dbPath}){
 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reproleaf ${escapeHtml(version)} — Local SEO Workbench</title>
<style>
:root{--bg:#f5f5f3;--panel:#fff;--border:#e2e2dc;--ink:#161614;--muted:#63635c;--accent:#161614;--err:#991b1b;--err-bg:#fef2f2;--warn:#92400e;--warn-bg:#fffbeb;--ok:#166534;--ok-bg:#f0fdf4;--info:#075985;--info-bg:#f0f9ff}
*{box-sizing:border-box}
body{margin:0;font:13px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--ink)}
.topbar{background:var(--panel);border-bottom:1px solid var(--border);padding:10px 16px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;position:sticky;top:0;z-index:20}
.brand{display:flex;align-items:baseline;gap:10px}
.brand h1{font-size:16px;margin:0;font-weight:700;letter-spacing:-0.01em}
.meta-pill{font-size:11px;color:var(--muted);background:#f0f0ec;border:1px solid var(--border);padding:2px 8px;border-radius:999px}
.controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
input,select,button{font:inherit;border:1px solid var(--border);border-radius:6px;padding:6px 10px;background:#fff;color:var(--ink)}
button{cursor:pointer;font-weight:500}
button:hover:not(:disabled){background:#f7f7f4}
button:disabled{opacity:0.5;cursor:not-allowed}
button.primary{background:var(--accent);color:#fff;border-color:var(--accent)}
button.primary:hover:not(:disabled){background:#2e2e2a}
.audit-bar{background:#fafaf8;border-bottom:1px solid var(--border);padding:10px 16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.audit-bar input[type="url"]{min-width:260px;flex:1;max-width:420px}
.audit-bar input[type="number"]{width:86px}
.progress-banner{padding:8px 16px;background:var(--info-bg);border-bottom:1px solid #bae6fd;color:var(--info);font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.progress-banner.error{background:var(--err-bg);border-color:#fecaca;color:var(--err)}
.progress-banner.hidden{display:none}
.shell{display:grid;grid-template-columns:220px minmax(0,1fr) 360px;min-height:calc(100vh - 108px)}
.sidebar{background:var(--panel);border-right:1px solid var(--border);padding:12px}
.sidebar h2{font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:var(--muted);margin:14px 8px 6px}
.sidebar h2:first-child{margin-top:4px}
.nav-item{width:100%;display:flex;justify-content:space-between;align-items:center;text-align:left;padding:7px 10px;border:1px solid transparent;border-radius:6px;background:transparent;font-weight:500;margin-bottom:2px}
.nav-item:hover{background:#f5f5f1}
.nav-item.active{background:var(--accent);color:#fff}
.nav-count{font-size:11px;opacity:0.75;font-variant-numeric:tabular-nums}
.main{padding:14px 16px;overflow:auto}
.inspector{background:var(--panel);border-left:1px solid var(--border);padding:14px;overflow:auto}
.tabs{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap;align-items:center;justify-content:space-between}
.tab-group{display:flex;gap:6px;flex-wrap:wrap}
.tab-btn[aria-selected="true"]{background:var(--accent);color:#fff;border-color:var(--accent)}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:14px}
.kpi{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:10px 12px}
.kpi-label{font-size:11px;color:var(--muted)}
.kpi-val{font-size:18px;font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums}
.toolbar{display:flex;gap:8px;align-items:center;justify-content:space-between;margin-bottom:10px;flex-wrap:wrap}
.toolbar input[type="search"]{min-width:240px;flex:1;max-width:360px}
table{width:100%;border-collapse:collapse;background:var(--panel);border:1px solid var(--border);font-size:12.5px}
th,td{padding:7px 9px;border-bottom:1px solid #ecece7;text-align:left;vertical-align:top;word-break:break-word}
th{background:#fafaf8;font-weight:600;position:sticky;top:0}
th.sortable{cursor:pointer;user-select:none}
tr.selectable{cursor:pointer}
tr.selectable:hover{background:#fafaf6}
tr.selectable.selected{background:#eef2ff}
.badge{display:inline-block;padding:1px 6px;border-radius:4px;font-size:11px;font-weight:600}
.b-ok{background:var(--ok-bg);color:var(--ok)}
.b-warn,.b-warning{background:var(--warn-bg);color:var(--warn)}
.b-err,.b-error{background:var(--err-bg);color:var(--err)}
.b-info{background:var(--info-bg);color:var(--info)}
.pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;margin-top:10px;font-size:12px;color:var(--muted)}
.inspector h3{margin:0 0 10px;font-size:14px}
.inspector h4{margin:16px 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:0.04em;color:var(--muted)}
.kv{display:grid;grid-template-columns:110px minmax(0,1fr);gap:6px 10px;font-size:12.5px}
.kv-k{color:var(--muted)}
.link-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px;font-size:12px}
.link-list li{padding:6px 8px;border:1px solid var(--border);border-radius:6px;background:#fafaf8}
.patch-card{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:12px}
.patch-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}
.patch-pre{margin:0;padding:10px;background:#fafaf8;border:1px solid var(--border);border-radius:6px;font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:auto;max-height:320px;white-space:pre-wrap;word-break:break-word}
.muted{color:var(--muted)}
.hidden{display:none}
@media (max-width:1100px){.shell{grid-template-columns:200px minmax(0,1fr)}.inspector{grid-column:1 / -1;border-left:0;border-top:1px solid var(--border)}}
@media (max-width:740px){.shell{grid-template-columns:1fr}.sidebar{border-right:0;border-bottom:1px solid var(--border)}}
</style>
</head>
<body>
<header class="topbar">
 <div class="brand">
  <h1>Reproleaf Workbench</h1>
  <span class="meta-pill">v${escapeHtml(version)}</span>
  <span class="meta-pill">${escapeHtml(allowNetwork?'Network: Enabled':'Network: Read-only DB')}</span>
  <span class="meta-pill" title="${escapeHtml(dbPath)}">SQLite WAL</span>
 </div>
 <div class="controls">
  <label for="snapshot-select" class="muted">Snapshot:</label>
  <select id="snapshot-select"></select>
  <button type="button" id="refresh-btn">Refresh</button>
  <button type="button" id="export-csv">Export CSV</button>
  <button type="button" id="export-html">Export HTML</button>
  <button type="button" id="export-sarif">Export SARIF</button>
 </div>
</header>
<form id="audit-form" class="audit-bar">
 <strong style="font-size:12.5px">Run Live Audit:</strong>
 <input type="url" id="audit-url" placeholder="https://example.com" required>
 <label class="muted">Max URLs <input type="number" id="audit-max-pages" min="1" max="25000" value="100"></label>
 <label style="display:flex;align-items:center;gap:5px"><input type="checkbox" id="audit-outlinks"> Check outlinks</label>
 <button type="submit" id="audit-submit" class="primary">Start Audit</button>
 <span id="audit-hint" class="muted" style="font-size:12px"></span>
</form>
<div id="audit-progress" class="progress-banner hidden">
 <span id="audit-progress-text"></span>
</div>
<div class="shell">
 <aside class="sidebar">
  <h2>URL Slices</h2>
  <div id="slice-nav"></div>
  <h2>Workspace</h2>
  <button type="button" class="nav-item" data-view-jump="findings"><span>Findings Triage</span><span id="nav-findings-count" class="nav-count">0</span></button>
  <button type="button" class="nav-item" data-view-jump="diff"><span>Before / After Diff</span></button>
  <button type="button" class="nav-item" data-view-jump="patches"><span>Patches (Copy Fix)</span></button>
 </aside>
 <main class="main">
  <div id="kpis-bar" class="kpis"></div>
  <div class="tabs">
   <div class="tab-group">
    <button type="button" class="tab-btn" data-tab="pages" aria-selected="true">URL Table</button>
    <button type="button" class="tab-btn" data-tab="findings" aria-selected="false">Findings Triage</button>
    <button type="button" class="tab-btn" data-tab="diff" aria-selected="false">Before -&gt; After Diff</button>
    <button type="button" class="tab-btn" data-tab="patches" aria-selected="false">Patches (Copy Fix)</button>
   </div>
  </div>
  <section id="pages-section">
   <div class="toolbar">
    <input type="search" id="page-search" placeholder="Filter URL, title, or H1...">
    <span id="pages-meta" class="muted"></span>
   </div>
   <table>
    <thead>
     <tr>
      <th class="sortable" data-sort="status">Status</th>
      <th class="sortable" data-sort="depth">Depth</th>
      <th class="sortable" data-sort="ttfb_ms">TTFB</th>
      <th class="sortable" data-sort="word_count">Words</th>
      <th class="sortable" data-sort="pagerank">PageRank</th>
      <th class="sortable" data-sort="url">URL</th>
      <th>Title</th>
     </tr>
    </thead>
    <tbody id="pages-tbody"></tbody>
   </table>
   <div class="pager">
    <button type="button" id="pages-prev">Prev</button>
    <span id="pages-page-info"></span>
    <button type="button" id="pages-next">Next</button>
   </div>
  </section>
  <section id="findings-section" class="hidden">
   <div class="toolbar">
    <div style="display:flex;gap:8px;flex-wrap:wrap">
     <select id="findings-severity">
      <option value="all">All Severities</option>
      <option value="error">Errors</option>
      <option value="warning">Warnings</option>
      <option value="info">Info</option>
     </select>
     <select id="findings-status">
      <option value="all">All Statuses</option>
      <option value="open">Open</option>
      <option value="in_progress">In Progress</option>
      <option value="fixed">Fixed</option>
      <option value="ignored">Ignored</option>
     </select>
    </div>
    <input type="search" id="findings-search" placeholder="Filter code, URL, or message...">
   </div>
   <table>
    <thead>
     <tr><th>Severity</th><th>Code</th><th>URL</th><th>Message</th><th>Status</th></tr>
    </thead>
    <tbody id="findings-tbody"></tbody>
   </table>
  </section>
  <section id="diff-section" class="hidden">
   <div class="toolbar">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
     <label class="muted">Before <select id="diff-before"></select></label>
     <label class="muted">After <select id="diff-after"></select></label>
     <button type="button" id="diff-run" class="primary">Compare Snapshots</button>
    </div>
   </div>
   <div id="diff-results"></div>
  </section>
  <section id="patches-section" class="hidden">
   <div id="patches-container"></div>
  </section>
 </main>
 <aside id="inspector-panel" class="inspector">
  <h3>Page Inspector</h3>
  <p class="muted">Select any row in the URL table to inspect PageRank, headers, incoming/outgoing anchors, and issues.</p>
 </aside>
</div>
<script src="/app.js" defer></script>
</body>
</html>`;
}

export const uiClientScript=`(function(){
 var state={
  meta:null,
  snapshots:[],
  snapshotId:null,
  overview:null,
  tab:'pages',
  bucket:'all',
  search:'',
  sortBy:'depth',
  sortDir:'asc',
  offset:0,
  limit:50,
  selectedUrl:null,
  findingSeverity:'all',
  findingStatus:'all',
  findingSearch:''
 };

 function el(tag,attrs,text){
  var node=document.createElement(tag);
  if(attrs){
   Object.keys(attrs).forEach(function(k){
    if(k==='className')node.className=attrs[k];
    else if(k==='disabled')node.disabled=Boolean(attrs[k]);
    else node.setAttribute(k,String(attrs[k]));
   });
  }
  if(text!==undefined&&text!==null)node.textContent=String(text);
  return node;
 }

 function clear(node){
  while(node.firstChild)node.removeChild(node.firstChild);
 }

 function safeHref(raw){
  try{
   var u=new URL(String(raw||''));
   if(u.protocol==='http:'||u.protocol==='https:')return u.href;
  }catch(_e){}
  return null;
 }

 function makeLink(url,label){
  var href=safeHref(url);
  if(!href)return el('span',null,label||url);
  var a=el('a',{href:href,target:'_blank',rel:'noopener noreferrer'},label||url);
  return a;
 }

 async function apiGet(url){
  var res=await fetch(url);
  var data=await res.json();
  if(!res.ok)throw new Error(data.error||('Request failed: '+res.status));
  return data;
 }

 async function apiMutate(method,url,body){
  var res=await fetch(url,{
   method:method,
   headers:{'Content-Type':'application/json','X-Reproleaf-UI':'1'},
   body:JSON.stringify(body)
  });
  var data=await res.json();
  if(!res.ok)throw new Error(data.error||('Request failed: '+res.status));
  return data;
 }

 function statusBadge(status){
  var cls=status>=500?'b-err':(status>=400?'b-err':(status>=300?'b-warn':'b-ok'));
  return el('span',{className:'badge '+cls},String(status));
 }

 function sevBadge(sev){
  var cls=sev==='error'?'b-error':(sev==='warning'?'b-warning':'b-info');
  return el('span',{className:'badge '+cls},String(sev).toUpperCase());
 }

 function renderSlices(){
  var nav=document.getElementById('slice-nav');
  clear(nav);
  var s=(state.overview&&state.overview.slices)||{};
  var items=[
   ['all','All URLs',s.totalPages||0],
   ['2xx','2xx OK',s.status2xx||0],
   ['3xx','3xx Redirects',s.status3xx||0],
   ['4xx','4xx Client Errors',s.status4xx||0],
   ['5xx','5xx Server Errors',s.status5xx||0],
   ['thin','Thin Content (<150w)',s.thinCount||0],
   ['orphans','Orphan Pages',s.orphanCount||0],
   ['missing_title','Missing Title',s.missingTitleCount||0],
   ['missing_h1','Missing H1',s.missingH1Count||0],
   ['dup_title','Duplicate Titles',s.dupTitleCount||0]
  ];
  items.forEach(function(item){
   var btn=el('button',{type:'button',className:'nav-item'+(state.tab==='pages'&&state.bucket===item[0]?' active':'')});
   btn.appendChild(el('span',null,item[1]));
   btn.appendChild(el('span',{className:'nav-count'},String(item[2])));
   btn.addEventListener('click',function(){
    state.tab='pages';
    state.bucket=item[0];
    state.offset=0;
    updateTabUi();
    renderSlices();
    loadPages();
   });
   nav.appendChild(btn);
  });
  var fTotal=0;
  if(state.overview&&state.overview.findingsSummary&&state.overview.findingsSummary.bySeverity){
   var bs=state.overview.findingsSummary.bySeverity;
   fTotal=(bs.error||0)+(bs.warning||0)+(bs.info||0);
  }
  document.getElementById('nav-findings-count').textContent=String(fTotal);
 }

 function renderKpis(){
  var bar=document.getElementById('kpis-bar');
  clear(bar);
  if(!state.overview)return;
  var s=state.overview.slices||{};
  var bs=(state.overview.findingsSummary&&state.overview.findingsSummary.bySeverity)||{};
  var cards=[
   ['Crawled URLs',s.totalPages||0],
   ['2xx Healthy',s.status2xx||0],
   ['Errors (Findings)',bs.error||0],
   ['Warnings',bs.warning||0],
   ['Orphan Pages',s.orphanCount||0],
   ['Duplicate Titles',s.dupTitleCount||0]
  ];
  cards.forEach(function(pair){
   var card=el('div',{className:'kpi'});
   card.appendChild(el('div',{className:'kpi-label'},pair[0]));
   card.appendChild(el('div',{className:'kpi-val'},String(pair[1])));
   bar.appendChild(card);
  });
 }

 function updateTabUi(){
  document.querySelectorAll('.tab-btn').forEach(function(b){
   b.setAttribute('aria-selected',b.getAttribute('data-tab')===state.tab?'true':'false');
  });
  document.getElementById('pages-section').className=state.tab==='pages'?'':'hidden';
  document.getElementById('findings-section').className=state.tab==='findings'?'':'hidden';
  document.getElementById('diff-section').className=state.tab==='diff'?'':'hidden';
  document.getElementById('patches-section').className=state.tab==='patches'?'':'hidden';
 }

 async function loadInspector(url){
  var panel=document.getElementById('inspector-panel');
  clear(panel);
  panel.appendChild(el('h3',null,'Page Inspector'));
  if(!state.snapshotId||!url){
   panel.appendChild(el('p',{className:'muted'},'Select a page row to inspect links and findings.'));
   return;
  }
  panel.appendChild(el('p',{className:'muted'},'Loading page details...'));
  try{
   var detail=await apiGet('/api/snapshots/'+state.snapshotId+'/page?url='+encodeURIComponent(url));
   clear(panel);
   panel.appendChild(el('h3',null,'Page Inspector'));
   panel.appendChild(makeLink(detail.page.url,detail.page.url));
   var kv=el('div',{className:'kv',style:'margin-top:10px'});
   var rows=[
    ['Status',String(detail.page.status)],
    ['Depth',String(detail.page.depth)+' (Click: '+(detail.page.clickDepth!==null&&detail.page.clickDepth!==undefined?detail.page.clickDepth:'-')+')'],
    ['TTFB',String(detail.page.ttfbMs)+' ms'],
    ['Word Count',String(detail.page.wordCount)],
    ['PageRank',typeof detail.page.pageRank==='number'?detail.page.pageRank.toFixed(4):'0'],
    ['CheiRank',typeof detail.page.cheiRank==='number'?detail.page.cheiRank.toFixed(4):'0'],
    ['Title',detail.page.title||'(empty)'],
    ['H1',(detail.page.h1&&detail.page.h1[0])||'(empty)'],
    ['Canonical',detail.page.canonical||'(none)']
   ];
   rows.forEach(function(r){
    kv.appendChild(el('div',{className:'kv-k'},r[0]));
    kv.appendChild(el('div',null,r[1]));
   });
   panel.appendChild(kv);

   panel.appendChild(el('h4',null,'Page Findings ('+detail.findings.length+')'));
   var fList=el('ul',{className:'link-list'});
   if(detail.findings.length===0){
    fList.appendChild(el('li',{className:'muted'},'No findings logged on this URL.'));
   }else{
    detail.findings.forEach(function(f){
     var li=el('li');
     li.appendChild(sevBadge(f.severity));
     li.appendChild(el('span',{style:'margin-left:6px;font-weight:600'},f.code));
     li.appendChild(el('div',{style:'margin-top:4px'},f.message));
     fList.appendChild(li);
    });
   }
   panel.appendChild(fList);

   panel.appendChild(el('h4',null,'Incoming Links ('+detail.incomingTotal+')'));
   var inList=el('ul',{className:'link-list'});
   if(detail.incomingLinks.length===0){
    inList.appendChild(el('li',{className:'muted'},'No internal inlinks.'));
   }else{
    detail.incomingLinks.forEach(function(l){
     var li=el('li');
     li.appendChild(makeLink(l.url,l.url));
     if(l.anchor)li.appendChild(el('div',{className:'muted'},'Anchor: '+l.anchor));
     inList.appendChild(li);
    });
   }
   panel.appendChild(inList);

   panel.appendChild(el('h4',null,'Outgoing Links ('+detail.outgoingTotal+')'));
   var outList=el('ul',{className:'link-list'});
   if(detail.outgoingLinks.length===0){
    outList.appendChild(el('li',{className:'muted'},'No outgoing links.'));
   }else{
    detail.outgoingLinks.forEach(function(l){
     var li=el('li');
     li.appendChild(el('span',{className:'badge '+(l.is_internal?'b-info':'b-warn'),style:'margin-right:6px'},l.is_internal?'INT':'EXT'));
     li.appendChild(makeLink(l.url,l.url));
     if(l.anchor)li.appendChild(el('div',{className:'muted'},'Anchor: '+l.anchor));
     outList.appendChild(li);
    });
   }
   panel.appendChild(outList);
  }catch(err){
   clear(panel);
   panel.appendChild(el('h3',null,'Page Inspector'));
   panel.appendChild(el('p',{className:'muted'},err.message));
  }
 }

 async function loadPages(){
  var tbody=document.getElementById('pages-tbody');
  clear(tbody);
  if(!state.snapshotId){
   var emptyRow=el('tr');
   emptyRow.appendChild(el('td',{colspan:'7',className:'muted'},'No snapshots yet. Run an audit above or run npx reproleaf audit <url> --allow-network --save.'));
   tbody.appendChild(emptyRow);
   return;
  }
  var q='/api/snapshots/'+state.snapshotId+'/pages?limit='+state.limit+'&offset='+state.offset+'&bucket='+encodeURIComponent(state.bucket)+'&sortBy='+encodeURIComponent(state.sortBy)+'&sortDir='+encodeURIComponent(state.sortDir)+'&search='+encodeURIComponent(state.search);
  var data=await apiGet(q);
  clear(tbody);
  if(data.pages.length===0){
   var row=el('tr');
   row.appendChild(el('td',{colspan:'7',className:'muted'},'No pages match this filter.'));
   tbody.appendChild(row);
  }else{
   data.pages.forEach(function(p){
    var tr=el('tr',{className:'selectable'+(state.selectedUrl===p.url?' selected':'')});
    var tdStatus=el('td');
    tdStatus.appendChild(statusBadge(p.status));
    tr.appendChild(tdStatus);
    tr.appendChild(el('td',null,String(p.depth)));
    tr.appendChild(el('td',null,String(p.ttfbMs)+' ms'));
    tr.appendChild(el('td',null,String(p.wordCount)));
    tr.appendChild(el('td',null,typeof p.pageRank==='number'?p.pageRank.toFixed(4):'0'));
    tr.appendChild(el('td',null,p.url));
    tr.appendChild(el('td',null,p.title||'(empty)'));
    tr.addEventListener('click',function(){
     state.selectedUrl=p.url;
     tbody.querySelectorAll('tr').forEach(function(r){r.classList.remove('selected');});
     tr.classList.add('selected');
     loadInspector(p.url);
    });
    tbody.appendChild(tr);
   });
  }
  document.getElementById('pages-meta').textContent='Total matching URLs: '+data.total;
  var pageNum=Math.floor(data.offset/data.limit)+1;
  var totalPages=Math.max(1,Math.ceil(data.total/data.limit));
  document.getElementById('pages-page-info').textContent='Page '+pageNum+' of '+totalPages;
  document.getElementById('pages-prev').disabled=data.offset<=0;
  document.getElementById('pages-next').disabled=(data.offset+data.limit)>=data.total;
 }

 async function loadFindings(){
  var tbody=document.getElementById('findings-tbody');
  clear(tbody);
  if(!state.snapshotId)return;
  var q='/api/snapshots/'+state.snapshotId+'/findings?severity='+encodeURIComponent(state.findingSeverity)+'&status='+encodeURIComponent(state.findingStatus)+'&search='+encodeURIComponent(state.findingSearch);
  var data=await apiGet(q);
  clear(tbody);
  if(data.findings.length===0){
   var row=el('tr');
   row.appendChild(el('td',{colspan:'5',className:'muted'},'No findings match this filter.'));
   tbody.appendChild(row);
   return;
  }
  data.findings.forEach(function(f){
   var tr=el('tr');
   var tdSev=el('td');
   tdSev.appendChild(sevBadge(f.severity));
   tr.appendChild(tdSev);
   tr.appendChild(el('td',null,f.code));
   tr.appendChild(el('td',null,f.url));
   tr.appendChild(el('td',null,f.message));
   var tdStat=el('td');
   var sel=el('select');
   ['open','in_progress','fixed','ignored'].forEach(function(st){
    var opt=el('option',{value:st},st);
    if(f.status===st)opt.selected=true;
    sel.appendChild(opt);
   });
   sel.addEventListener('change',async function(){
    await apiMutate('PATCH','/api/findings/'+f.id,{status:sel.value});
    await loadOverview();
   });
   tdStat.appendChild(sel);
   tr.appendChild(tdStat);
   tbody.appendChild(tr);
  });
 }

 async function runDiff(){
  var container=document.getElementById('diff-results');
  clear(container);
  var beforeId=document.getElementById('diff-before').value;
  var afterId=document.getElementById('diff-after').value;
  if(!beforeId||!afterId){
   container.appendChild(el('p',{className:'muted'},'Need at least two saved snapshots to compare.'));
   return;
  }
  var diff=await apiGet('/api/diff?before='+encodeURIComponent(beforeId)+'&after='+encodeURIComponent(afterId));
  var kpis=el('div',{className:'kpis'});
  var cards=[
   ['Baseline URLs',diff.summary.baselinePages],
   ['Current URLs',diff.summary.currentPages],
   ['Added URLs',diff.summary.addedUrlCount],
   ['Removed URLs',diff.summary.removedUrlCount],
   ['Status Regressions',diff.summary.statusRegressionCount],
   ['New Findings',diff.summary.newFindingCount]
  ];
  cards.forEach(function(c){
   var card=el('div',{className:'kpi'});
   card.appendChild(el('div',{className:'kpi-label'},c[0]));
   card.appendChild(el('div',{className:'kpi-val'},String(c[1])));
   kpis.appendChild(card);
  });
  container.appendChild(kpis);
  var appendList=function(title,items,formatter){
   if(!items||items.length===0)return;
   container.appendChild(el('h3',{style:'font-size:14px;margin:14px 0 6px'},title+' ('+items.length+')'));
   var ul=el('ul',{className:'link-list'});
   items.slice(0,50).forEach(function(item){
    ul.appendChild(el('li',null,formatter(item)));
   });
   container.appendChild(ul);
  };
  appendList('Status Changes',diff.statusChanges,function(s){return s.url+' : '+s.from+' -> '+s.to;});
  appendList('Title Changes',diff.titleChanges,function(t){return t.url+' : "'+t.from+'" -> "'+t.to+'"';});
  appendList('Canonical Changes',diff.canonicalChanges,function(c){return c.url+' : '+c.from+' -> '+c.to;});
  appendList('Word Count Drops',diff.wordCountDrops,function(w){return w.url+' : '+w.fromWords+' -> '+w.toWords+' words';});
  appendList('Added URLs',diff.addedUrls,function(u){return u;});
  appendList('Removed URLs',diff.removedUrls,function(u){return u;});
  appendList('New Findings',diff.newFindings,function(f){return '['+f.severity+'] '+f.code+' — '+(f.url||'')+' — '+f.message;});
 }

 async function loadPatches(){
  var container=document.getElementById('patches-container');
  clear(container);
  if(!state.snapshotId){
   container.appendChild(el('p',{className:'muted'},'Select a snapshot to generate ready-to-apply patches.'));
   return;
  }
  container.appendChild(el('p',{className:'muted'},'Generating patches...'));
  var patches=await apiGet('/api/snapshots/'+state.snapshotId+'/patches');
  clear(container);

  var kpis=el('div',{className:'kpis'});
  [
   ['llms.txt URLs',patches.llms&&patches.llms.includedCount||0],
   ['llms.txt Tokens',patches.llms&&patches.llms.llmsTokens||0],
   ['Redirect Rules',patches.redirects&&patches.redirects.ruleCount||0],
   ['Collapsed Hops',patches.redirects&&patches.redirects.collapsedHops||0],
   ['JSON-LD Stubs',patches.schema&&patches.schema.stubCount||0]
  ].forEach(function(c){
   var card=el('div',{className:'kpi'});
   card.appendChild(el('div',{className:'kpi-label'},c[0]));
   card.appendChild(el('div',{className:'kpi-val'},String(c[1])));
   kpis.appendChild(card);
  });
  container.appendChild(kpis);

  var addPatchCard=function(title,subtitle,codeText){
   if(!codeText)return;
   var card=el('div',{className:'patch-card'});
   var head=el('div',{className:'patch-head'});
   var metaWrap=el('div');
   metaWrap.appendChild(el('strong',null,title));
   if(subtitle)metaWrap.appendChild(el('div',{className:'muted',style:'font-size:12px'},subtitle));
   head.appendChild(metaWrap);
   var copyBtn=el('button',{type:'button',className:'primary'},'Copy fix');
   copyBtn.addEventListener('click',function(){
    if(navigator.clipboard&&navigator.clipboard.writeText){
     navigator.clipboard.writeText(codeText).then(function(){
      copyBtn.textContent='Copied';
      setTimeout(function(){copyBtn.textContent='Copy fix';},1500);
     }).catch(function(){});
    }
   });
   head.appendChild(copyBtn);
   card.appendChild(head);
   card.appendChild(el('pre',{className:'patch-pre'},codeText));
   container.appendChild(card);
  };

  if(patches.llms&&patches.llms.llmsTxt){
   addPatchCard('/llms.txt',patches.llms.includedCount+' canonical pages included ('+patches.llms.llmsTokens+' tokens)',patches.llms.llmsTxt);
  }
  if(patches.redirects&&patches.redirects.ruleCount>0){
   addPatchCard('Nginx Redirect Map',patches.redirects.ruleCount+' rule(s), '+patches.redirects.collapsedHops+' multi-hop chain(s) flattened',patches.redirects.nginx);
   addPatchCard('Apache .htaccess Rules',patches.redirects.ruleCount+' RewriteRule directives',patches.redirects.htaccess);
   addPatchCard('WordPress Redirection JSON','Import directly into the Redirection plugin',patches.redirects.wordpressRedirection);
  }else{
   container.appendChild(el('p',{className:'muted'},'No redirect chains detected in this snapshot.'));
  }
  if(patches.schema&&Array.isArray(patches.schema.stubs)){
   patches.schema.stubs.forEach(function(stub){
    addPatchCard('JSON-LD: '+stub.types.join(' + '),stub.url,stub.scriptTag);
   });
  }
 }

 async function loadOverview(){
  if(!state.snapshotId){
   state.overview=null;
   renderSlices();
   renderKpis();
   return;
  }
  state.overview=await apiGet('/api/snapshots/'+state.snapshotId+'/overview');
  renderSlices();
  renderKpis();
 }

 async function refreshSnapshots(selectNewest){
  var data=await apiGet('/api/snapshots');
  state.snapshots=data.snapshots||[];
  var sel=document.getElementById('snapshot-select');
  var diffBefore=document.getElementById('diff-before');
  var diffAfter=document.getElementById('diff-after');
  [sel,diffBefore,diffAfter].forEach(clear);
  state.snapshots.forEach(function(s){
   var label='#'+s.id+' — '+s.origin+' ('+s.crawled_pages+' URLs)';
   sel.appendChild(el('option',{value:String(s.id)},label));
   diffBefore.appendChild(el('option',{value:String(s.id)},label));
   diffAfter.appendChild(el('option',{value:String(s.id)},label));
  });
  if(state.snapshots.length>0){
   if(selectNewest||!state.snapshotId||!state.snapshots.some(function(s){return s.id===state.snapshotId;})){
    state.snapshotId=state.snapshots[0].id;
   }
   sel.value=String(state.snapshotId);
   if(state.snapshots.length>=2){
    diffBefore.value=String(state.snapshots[1].id);
    diffAfter.value=String(state.snapshots[0].id);
   }
  }else{
   state.snapshotId=null;
  }
  await loadOverview();
  if(state.tab==='pages')await loadPages();
  else if(state.tab==='findings')await loadFindings();
  else if(state.tab==='diff')await runDiff();
  else if(state.tab==='patches')await loadPatches();
 }

 function showProgress(text,isError){
  var box=document.getElementById('audit-progress');
  box.className='progress-banner'+(isError?' error':'');
  document.getElementById('audit-progress-text').textContent=text;
 }

 function attachSse(){
  if(typeof EventSource==='undefined')return;
  var es=new EventSource('/api/audit/events');
  es.addEventListener('progress',function(ev){
   try{
    var p=JSON.parse(ev.data);
    showProgress('Crawling: '+p.crawled+' / '+(p.maxPages||'?')+' pages (discovered '+p.discovered+', queued '+p.queued+', failed '+p.failed+')',false);
   }catch(_e){}
  });
  es.addEventListener('done',async function(ev){
   try{
    var d=JSON.parse(ev.data);
    showProgress('Audit completed: '+d.crawledPages+' pages saved in snapshot #'+d.snapshotId,false);
    document.getElementById('audit-submit').disabled=!state.meta.allowNetwork;
    await refreshSnapshots(true);
   }catch(_e){}
  });
  es.addEventListener('audit_error',function(ev){
   try{
    var e=JSON.parse(ev.data);
    showProgress('Audit failed: '+(e.error||'unknown error'),true);
    document.getElementById('audit-submit').disabled=!state.meta.allowNetwork;
   }catch(_e){}
  });
 }

 async function init(){
  state.meta=await apiGet('/api/meta');
  if(!state.meta.allowNetwork){
   document.getElementById('audit-submit').disabled=true;
   document.getElementById('audit-hint').textContent='Start with --allow-network to run live crawls from UI.';
  }else if(state.meta.activeJob&&state.meta.activeJob.status==='running'){
   document.getElementById('audit-submit').disabled=true;
   var p=state.meta.activeJob.progress||{};
   showProgress('Crawling: '+(p.crawled||0)+' / '+(p.maxPages||'?')+' pages...',false);
  }
  document.getElementById('snapshot-select').addEventListener('change',async function(e){
   state.snapshotId=Number(e.target.value);
   state.offset=0;
   state.selectedUrl=null;
   await loadOverview();
   if(state.tab==='pages')await loadPages();
   else if(state.tab==='findings')await loadFindings();
   else if(state.tab==='patches')await loadPatches();
   await loadInspector(null);
  });
  document.getElementById('refresh-btn').addEventListener('click',function(){refreshSnapshots(false);});
  ['csv','html','sarif'].forEach(function(fmt){
   document.getElementById('export-'+fmt).addEventListener('click',function(){
    if(!state.snapshotId)return;
    window.location.href='/api/snapshots/'+state.snapshotId+'/export?format='+fmt;
   });
  });
  document.querySelectorAll('.tab-btn').forEach(function(btn){
   btn.addEventListener('click',function(){
    state.tab=btn.getAttribute('data-tab');
    updateTabUi();
    renderSlices();
    if(state.tab==='pages')loadPages();
    else if(state.tab==='findings')loadFindings();
    else if(state.tab==='diff')runDiff();
    else if(state.tab==='patches')loadPatches();
   });
  });
  document.querySelectorAll('[data-view-jump]').forEach(function(btn){
   btn.addEventListener('click',function(){
    state.tab=btn.getAttribute('data-view-jump');
    updateTabUi();
    renderSlices();
    if(state.tab==='findings')loadFindings();
    else if(state.tab==='diff')runDiff();
    else if(state.tab==='patches')loadPatches();
   });
  });
  var searchTimer=null;
  document.getElementById('page-search').addEventListener('input',function(e){
   clearTimeout(searchTimer);
   searchTimer=setTimeout(function(){
    state.search=e.target.value;
    state.offset=0;
    loadPages();
   },180);
  });
  document.querySelectorAll('th.sortable').forEach(function(th){
   th.addEventListener('click',function(){
    var col=th.getAttribute('data-sort');
    if(state.sortBy===col)state.sortDir=state.sortDir==='asc'?'desc':'asc';
    else{state.sortBy=col;state.sortDir=col==='pagerank'||col==='word_count'?'desc':'asc';}
    state.offset=0;
    loadPages();
   });
  });
  document.getElementById('pages-prev').addEventListener('click',function(){
   state.offset=Math.max(0,state.offset-state.limit);
   loadPages();
  });
  document.getElementById('pages-next').addEventListener('click',function(){
   state.offset+=state.limit;
   loadPages();
  });
  document.getElementById('findings-severity').addEventListener('change',function(e){state.findingSeverity=e.target.value;loadFindings();});
  document.getElementById('findings-status').addEventListener('change',function(e){state.findingStatus=e.target.value;loadFindings();});
  document.getElementById('findings-search').addEventListener('input',function(e){
   clearTimeout(searchTimer);
   searchTimer=setTimeout(function(){state.findingSearch=e.target.value;loadFindings();},180);
  });
  document.getElementById('diff-run').addEventListener('click',runDiff);
  document.getElementById('audit-form').addEventListener('submit',async function(e){
   e.preventDefault();
   if(!state.meta.allowNetwork)return;
   try{
    document.getElementById('audit-submit').disabled=true;
    showProgress('Starting crawl...',false);
    await apiMutate('POST','/api/audit/start',{
     startUrl:document.getElementById('audit-url').value.trim(),
     maxPages:Number(document.getElementById('audit-max-pages').value)||100,
     checkOutlinks:document.getElementById('audit-outlinks').checked
    });
   }catch(err){
    showProgress(err.message,true);
    document.getElementById('audit-submit').disabled=false;
   }
  });
  attachSse();
  await refreshSnapshots(true);
 }

 init();
})();
`;
