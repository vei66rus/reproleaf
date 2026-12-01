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
:root{--bg:#ffffff;--surface:#f7f8fa;--active-nav:#eff1f4;--hover-nav:#f5f6f8;--panel:#ffffff;--border:#ebedf0;--border-strong:#d1d5db;--ink:#111111;--muted:#6b7280;--accent:#014cd9;--accent-hover:#003eb3;--err:#b91c1c;--err-bg:#fee2e2;--warn:#b45309;--warn-bg:#fef3c7;--ok:#157347;--ok-bg:#e8f5ee;--info:#014cd9;--info-bg:#eef4ff}
*{box-sizing:border-box}
body{margin:0;font:13px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--ink);-webkit-font-smoothing:antialiased}
.topbar{background:var(--bg);border-bottom:1px solid var(--border);padding:10px 16px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;position:sticky;top:0;z-index:20}
.brand{display:flex;align-items:baseline;gap:8px}
.brand h1{font-size:16px;margin:0;font-weight:700;letter-spacing:-0.02em;color:var(--ink)}
.meta-pill{font-size:11px;color:var(--muted);background:var(--surface);border:1px solid var(--border);padding:2px 6px;border-radius:3px}
.controls{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
input,select,button{font:inherit;border:1px solid var(--border-strong);border-radius:3px;padding:5px 9px;background:var(--bg);color:var(--ink)}
input:focus,select:focus{outline:none;border-color:var(--accent)}
button{cursor:pointer;font-weight:500}
button:hover:not(:disabled){background:var(--surface)}
button:disabled{opacity:0.45;cursor:not-allowed}
button.primary{background:var(--accent);color:#fff;border-color:var(--accent);font-weight:600}
button.primary:hover:not(:disabled){background:var(--accent-hover);border-color:var(--accent-hover)}
.audit-bar{background:var(--surface);border-bottom:1px solid var(--border);padding:8px 16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.audit-bar input[type="url"]{min-width:260px;flex:1;max-width:420px}
.audit-bar input[type="number"]{width:86px}
.progress-banner{padding:8px 16px;background:var(--info-bg);border-bottom:1px solid #c7d9fc;color:var(--info);font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.progress-banner.error{background:var(--err-bg);border-color:#fecaca;color:var(--err)}
.progress-banner.hidden{display:none}
.shell{display:grid;grid-template-columns:210px minmax(0,1fr) 360px;min-height:calc(100vh - 96px)}
.sidebar{background:var(--bg);border-right:1px solid var(--border);padding:12px 10px}
.sidebar h2{font-size:10.5px;text-transform:uppercase;letter-spacing:0.06em;color:var(--muted);margin:14px 8px 5px}
.sidebar h2:first-child{margin-top:2px}
.nav-item{width:100%;display:flex;justify-content:space-between;align-items:center;text-align:left;padding:6px 8px;border:0;border-radius:3px;background:transparent;color:#4b5563;font-size:12.5px;font-weight:400;margin-bottom:1px}
.nav-item:hover:not(:disabled){background:var(--hover-nav);color:var(--ink)}
.nav-item.active,button.nav-item.active:hover:not(:disabled){background:var(--active-nav);color:var(--ink);font-weight:600}
.nav-count{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
.main{padding:14px 18px;overflow:auto;background:var(--bg)}
.inspector{background:var(--bg);border-left:1px solid var(--border);padding:14px 16px;overflow:auto}
.tabs{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border)}
.tab-group{display:flex;gap:2px;flex-wrap:wrap}
.tab-btn{border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--muted);padding:7px 8px;font-size:12px;font-weight:500;margin-bottom:-1px;white-space:nowrap}
.tab-btn:hover:not(:disabled){background:transparent;color:var(--ink)}
.tab-btn[aria-selected="true"],button.tab-btn[aria-selected="true"]:hover:not(:disabled){background:transparent;color:var(--ink);border-bottom-color:var(--accent);font-weight:600}
.kpis{display:flex;flex-wrap:wrap;gap:14px 28px;padding:4px 0 12px;margin-bottom:12px;border-bottom:1px solid var(--border)}
.kpi{background:transparent;border:0;padding:0;min-width:84px}
.kpi-label{font-size:11px;color:var(--muted)}
.kpi-val{font-size:18px;font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums;color:var(--ink);line-height:1.2}
.toolbar{display:flex;gap:8px;align-items:center;justify-content:space-between;margin-bottom:10px;flex-wrap:wrap}
.toolbar input[type="search"]{min-width:240px;flex:1;max-width:360px}
table{width:100%;border-collapse:collapse;background:var(--bg);border:0;border-top:1px solid var(--border);font-size:12.5px}
th,td{padding:7px 9px;border-bottom:1px solid #f0f2f5;text-align:left;vertical-align:top;word-break:break-word}
th{background:var(--surface);color:var(--muted);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.03em;position:sticky;top:0;white-space:nowrap;word-break:normal;border-bottom:1px solid var(--border-strong)}
#findings-tbody td:nth-child(2){white-space:nowrap;word-break:normal;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}
th.sortable{cursor:pointer;user-select:none}
tr.selectable{cursor:pointer}
tr.selectable:hover{background:var(--surface)}
tr.selectable.selected{background:var(--info-bg)}
.badge{display:inline-block;padding:2px 6px;border-radius:3px;font-size:11px;font-weight:600;white-space:nowrap}
.b-ok{background:var(--ok-bg);color:var(--ok)}
.b-warn,.b-warning{background:var(--warn-bg);color:var(--warn)}
.b-err,.b-error{background:var(--err-bg);color:var(--err)}
.b-info{background:var(--info-bg);color:var(--info)}
.pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;margin-top:10px;font-size:12px;color:var(--muted)}
.inspector h3{margin:0 0 10px;font-size:14px;color:var(--ink)}
.inspector h4{margin:16px 0 6px;font-size:11.5px;text-transform:uppercase;letter-spacing:0.04em;color:var(--muted)}
.kv{display:grid;grid-template-columns:110px minmax(0,1fr);gap:6px 10px;font-size:12.5px}
.kv-k{color:var(--muted)}
.link-list{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px;font-size:12px}
.link-list li{padding:6px 8px;border:1px solid var(--border);border-radius:3px;background:var(--surface)}
.patch-card{background:var(--bg);border:1px solid var(--border);border-radius:3px;padding:12px;margin-bottom:12px}
.patch-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}
.patch-pre{margin:0;padding:10px;background:var(--surface);border:1px solid var(--border);border-radius:3px;font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow:auto;max-height:320px;white-space:pre-wrap;word-break:break-word}
.graph-wrap{position:relative;background:var(--bg);border:1px solid var(--border);border-radius:3px;overflow:hidden}
#site-graph-canvas{display:block;width:100%;height:480px;cursor:grab;background:var(--surface)}
#site-graph-canvas.dragging{cursor:grabbing}
.graph-tooltip{position:absolute;pointer-events:none;background:#111111;color:#fff;padding:7px 10px;border-radius:3px;font-size:11.5px;max-width:300px;z-index:10}
.graph-tooltip.hidden{display:none}
.graph-legend{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:8px;font-size:12px;color:var(--muted)}
.legend-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:middle}
.hints-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;margin-bottom:14px}
.hint-card{background:var(--bg);border:1px solid var(--border);border-radius:3px;padding:10px 12px;cursor:pointer;text-align:left;width:100%}
.hint-card:hover{border-color:var(--border-strong);background:var(--surface)}
.hint-card.active{border-color:var(--accent);background:var(--info-bg)}
.hint-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}
.hint-msg{font-size:12px;color:var(--muted);line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.muted{color:var(--muted)}
.exec-strip{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px;margin-bottom:12px;align-items:stretch}
.exec-scores{background:var(--bg);border:1px solid var(--border);border-radius:3px;padding:10px 14px;display:flex;gap:18px;align-items:center;flex-wrap:wrap}
.exec-metric-l{font-size:10.5px;color:var(--muted);text-transform:uppercase;letter-spacing:0.05em}
.exec-metric-v{font-size:19px;font-weight:700;font-variant-numeric:tabular-nums;margin-top:2px;color:var(--ink)}
.trend-card{background:var(--bg);border:1px solid var(--border);border-radius:3px;padding:8px 14px;display:flex;align-items:center;justify-content:space-between;gap:12px}
.report-bar{background:var(--surface);border-bottom:1px solid var(--border);padding:8px 16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.panel-box{background:var(--bg);border:1px solid var(--border);border-radius:3px;padding:12px 14px;margin-bottom:12px}
.panel-box h3{margin:0 0 8px;font-size:14px;color:var(--ink)}
.split-tools{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.bar-track{height:6px;background:var(--active-nav);border-radius:3px;overflow:hidden;min-width:80px}
.bar-fill{height:100%;background:var(--accent)}
textarea.mono-input{width:100%;min-height:120px;font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;border:1px solid var(--border-strong);border-radius:3px;padding:8px;resize:vertical;margin:8px 0}
button.link-btn{border:0;background:transparent;padding:0;color:var(--accent);text-decoration:none;text-align:left;font-weight:500}
button.link-btn:hover:not(:disabled){background:transparent;color:var(--accent-hover);text-decoration:underline}
.chip-bar{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.chip-btn{padding:3px 8px;font-size:11.5px;background:var(--surface);border:1px solid var(--border);border-radius:3px}
.chip-btn.active{background:var(--info-bg);border-color:var(--accent);color:var(--accent);font-weight:600}
.charts-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px}
.chart-card{background:var(--bg);border:1px solid var(--border);border-radius:3px;padding:12px 14px;min-width:0}
.chart-card h3{margin:0 0 8px;font-size:13px;font-weight:600;color:var(--ink)}
.chart-box{position:relative;height:210px;width:100%}
.hidden{display:none}
@media (max-width:1100px){.shell{grid-template-columns:200px minmax(0,1fr)}.inspector{grid-column:1 / -1;border-left:0;border-top:1px solid var(--border)}.exec-strip,.split-tools,.charts-grid{grid-template-columns:1fr}}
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
  <label for="project-select" class="muted">Project:</label>
  <select id="project-select"><option value="all">All Projects</option></select>
  <label for="snapshot-select" class="muted">Snapshot:</label>
  <select id="snapshot-select"></select>
  <button type="button" id="refresh-btn">Refresh</button>
  <button type="button" id="export-csv">Export CSV</button>
  <button type="button" id="export-html">Export HTML</button>
  <button type="button" id="export-sarif">Export SARIF</button>
  <button type="button" id="open-report-btn" class="primary">Client Report</button>
 </div>
</header>
<div id="report-bar" class="report-bar hidden">
 <strong style="font-size:12.5px">White-Label Report:</strong>
 <input type="text" id="report-client" placeholder="Client name (default: origin)" maxlength="120">
 <input type="text" id="report-agency" value="Reproleaf SEO Studio" placeholder="Agency / Studio name" maxlength="120">
 <input type="text" id="report-prepared" placeholder="Prepared for (optional)" maxlength="120">
 <button type="button" id="report-preview-btn" class="primary">Preview Report</button>
 <button type="button" id="report-download-btn">Download HTML</button>
 <button type="button" id="report-close-btn">Close</button>
</div>
<form id="audit-form" class="audit-bar">
 <strong style="font-size:12.5px">Run Live Audit:</strong>
 <input type="url" id="audit-url" placeholder="https://example.com" required>
 <label class="muted">Max URLs <input type="number" id="audit-max-pages" min="1" max="25000" value="100"></label>
 <label style="display:flex;align-items:center;gap:5px"><input type="checkbox" id="audit-outlinks"> Check outlinks</label>
 <label style="display:flex;align-items:center;gap:5px"><input type="checkbox" id="audit-render-js"> JS Render</label>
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
  <button type="button" class="nav-item" data-view-jump="dashboard"><span>Analytics Charts</span></button>
  <button type="button" class="nav-item" data-view-jump="graph"><span>Site Graph</span></button>
  <button type="button" class="nav-item" data-view-jump="findings"><span>Findings Triage</span><span id="nav-findings-count" class="nav-count">0</span></button>
  <button type="button" class="nav-item" data-view-jump="geo"><span>AI &amp; GEO</span></button>
  <button type="button" class="nav-item" data-view-jump="architecture"><span>Architecture</span></button>
  <button type="button" class="nav-item" data-view-jump="tools"><span>Logs &amp; GSC</span></button>
  <button type="button" class="nav-item" data-view-jump="watch"><span>Watch (24/7)</span></button>
  <button type="button" class="nav-item" data-view-jump="diff"><span>Before / After Diff</span></button>
  <button type="button" class="nav-item" data-view-jump="patches"><span>Patches (Copy Fix)</span></button>
  <h2>Growth Studio</h2>
  <button type="button" class="nav-item" data-view-jump="keywords"><span>Keywords</span></button>
  <button type="button" class="nav-item" data-view-jump="brief"><span>Competitor Brief</span></button>
  <button type="button" class="nav-item" data-view-jump="redirects"><span>Bulk Redirects</span></button>
  <button type="button" class="nav-item" data-view-jump="api"><span>Local API</span></button>
 </aside>
 <main class="main">
  <div id="exec-strip" class="exec-strip hidden"></div>
  <div id="kpis-bar" class="kpis"></div>
  <div class="tabs">
   <div class="tab-group">
    <button type="button" class="tab-btn" data-tab="pages" aria-selected="true">URL Table</button>
    <button type="button" class="tab-btn" data-tab="dashboard" aria-selected="false">Analytics</button>
    <button type="button" class="tab-btn" data-tab="graph" aria-selected="false">Site Graph</button>
    <button type="button" class="tab-btn" data-tab="findings" aria-selected="false">Findings Triage</button>
    <button type="button" class="tab-btn" data-tab="geo" aria-selected="false">AI &amp; GEO</button>
    <button type="button" class="tab-btn" data-tab="architecture" aria-selected="false">Architecture</button>
    <button type="button" class="tab-btn" data-tab="tools" aria-selected="false">Logs &amp; GSC</button>
    <button type="button" class="tab-btn" data-tab="watch" aria-selected="false">Watch (24/7)</button>
    <button type="button" class="tab-btn" data-tab="diff" aria-selected="false">Before -&gt; After Diff</button>
    <button type="button" class="tab-btn" data-tab="patches" aria-selected="false">Patches (Copy Fix)</button>
    <button type="button" class="tab-btn" data-tab="keywords" aria-selected="false">Keywords</button>
    <button type="button" class="tab-btn" data-tab="brief" aria-selected="false">Competitor Brief</button>
    <button type="button" class="tab-btn" data-tab="redirects" aria-selected="false">Bulk Redirects</button>
    <button type="button" class="tab-btn" data-tab="api" aria-selected="false">Local API</button>
   </div>
  </div>
  <section id="dashboard-section" class="hidden"></section>
  <section id="pages-section">
   <div class="toolbar">
    <input type="search" id="page-search" placeholder="Filter URL, title, or H1...">
    <span id="pages-meta" class="muted"></span>
   </div>
   <table>
    <thead>
     <tr>
      <th class="sortable" data-sort="status">Status</th>
      <th>Indexability</th>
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
   <div id="hints-cards" class="hints-grid"></div>
   <div class="toolbar">
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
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
     <button type="button" id="findings-clear-code" class="hidden">Clear Hint Filter</button>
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
  <section id="graph-section" class="hidden">
   <div class="toolbar">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
     <label class="muted">Layout
      <select id="graph-layout">
       <option value="radial">Radial Rings</option>
       <option value="tree">Hierarchy Tree</option>
       <option value="force">Force Directed</option>
      </select>
     </label>
     <label class="muted">Color
      <select id="graph-color">
       <option value="status">HTTP Status</option>
       <option value="directory">Directory Section</option>
       <option value="depth">Crawl Depth</option>
       <option value="pagerank">PageRank Tier</option>
       <option value="orphans">Orphan Highlights</option>
      </select>
     </label>
     <label class="muted">Nodes
      <select id="graph-max-nodes">
       <option value="150">Top 150 URLs</option>
       <option value="350" selected>Top 350 URLs</option>
       <option value="600">Top 600 URLs</option>
      </select>
     </label>
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
     <button type="button" id="graph-zoom-in">Zoom +</button>
     <button type="button" id="graph-zoom-out">Zoom -</button>
     <button type="button" id="graph-reset">Reset View</button>
     <button type="button" id="graph-export-png" class="primary">Export PNG</button>
    </div>
   </div>
   <div id="graph-kpis" class="kpis"></div>
   <div class="graph-wrap">
    <canvas id="site-graph-canvas" width="1200" height="480"></canvas>
    <div id="graph-tooltip" class="graph-tooltip hidden"></div>
   </div>
   <div id="graph-legend" class="graph-legend"></div>
  </section>
  <section id="geo-section" class="hidden">
   <div id="geo-kpis" class="kpis"></div>
   <div id="geo-content"></div>
  </section>
  <section id="architecture-section" class="hidden">
   <div id="arch-kpis" class="kpis"></div>
   <div id="arch-content"></div>
  </section>
  <section id="tools-section" class="hidden">
   <div class="split-tools">
    <div class="panel-box">
     <h3>Server Access Log Analyzer</h3>
     <p class="muted" style="margin:0 0 8px;font-size:12px">Measure bot activity (Googlebot, GPTBot, OAI-SearchBot, PerplexityBot), crawl budget waste, and invisible crawled pages.</p>
     <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <select id="log-format">
       <option value="auto">Auto (Nginx / Cloudflare)</option>
       <option value="combined">Nginx / Apache Combined</option>
       <option value="cloudflare-jsonl">Cloudflare JSONL</option>
      </select>
      <input type="file" id="log-file" accept=".log,.txt,.jsonl,.ndjson" style="font-size:12px;max-width:210px">
      <button type="button" id="log-sample-btn">Load Sample</button>
      <button type="button" id="log-run-btn" class="primary">Analyze Logs</button>
     </div>
     <textarea id="log-input" class="mono-input" placeholder="Paste Nginx/Apache combined log lines or Cloudflare JSONL..."></textarea>
     <div id="log-results"></div>
    </div>
    <div class="panel-box">
     <h3>GSC / Yandex Webmaster CSV Analyzer</h3>
     <p class="muted" style="margin:0 0 8px;font-size:12px">Spot ranking quick wins (positions 4-15), low-CTR snippets, and multi-URL cannibalization conflicts.</p>
     <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <select id="gsc-source">
       <option value="auto">Auto (GSC / Yandex)</option>
       <option value="gsc">Google Search Console</option>
       <option value="yandex">Yandex Webmaster</option>
      </select>
      <label class="muted" style="font-size:12px">Min Impr <input type="number" id="gsc-min-impr" value="50" min="1" max="1000000" style="width:74px"></label>
      <input type="file" id="gsc-file" accept=".csv,.tsv,.txt" style="font-size:12px;max-width:200px">
      <button type="button" id="gsc-sample-btn">Load Sample</button>
      <button type="button" id="gsc-run-btn" class="primary">Analyze CSV</button>
     </div>
     <textarea id="gsc-input" class="mono-input" placeholder="Paste CSV with Query, Page, Clicks, Impressions, Position..."></textarea>
     <div id="gsc-results"></div>
    </div>
   </div>
  </section>
  <section id="watch-section" class="hidden">
   <div class="panel-box">
    <h3>24/7 SEO &amp; AI/GEO Change Monitor</h3>
    <p class="muted" style="margin:0 0 10px;font-size:12px">Watch critical templates for unexpected noindex tags, HTTP errors, robots.txt or /llms.txt changes, canonical shifts, title/H1 edits, and TTFB spikes with instant webhook, Slack, or Telegram alerts.</p>
    <form id="watch-form" style="display:flex;flex-direction:column;gap:8px">
     <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="text" id="watch-name" placeholder="Monitor name (optional)" maxlength="120" style="min-width:170px">
      <input type="url" id="watch-origin" placeholder="https://example.com" required style="min-width:220px;flex:1">
      <input type="text" id="watch-routes" value="/, /about, /blog" placeholder="Routes: /, /pricing, /blog" style="min-width:220px;flex:1">
      <select id="watch-interval">
       <option value="15">Every 15m</option>
       <option value="60" selected>Every 1h</option>
       <option value="360">Every 6h</option>
       <option value="1440">Daily (24h)</option>
      </select>
      <label class="muted" style="font-size:12px">Max TTFB ms <input type="number" id="watch-max-ttfb" value="2000" min="100" max="30000" style="width:78px"></label>
     </div>
     <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
      <label style="display:flex;align-items:center;gap:5px"><input type="checkbox" id="watch-robots" checked> Check /robots.txt</label>
      <label style="display:flex;align-items:center;gap:5px"><input type="checkbox" id="watch-llms" checked> Check /llms.txt</label>
      <select id="watch-alert-channel">
       <option value="none">No Instant Alert</option>
       <option value="webhook">Webhook JSON</option>
       <option value="slack">Slack Webhook</option>
       <option value="telegram">Telegram (Chat ID)</option>
      </select>
      <input type="text" id="watch-alert-target" placeholder="Webhook URL or Telegram @channel / chat_id" style="min-width:240px;flex:1">
      <button type="submit" id="watch-create-btn" class="primary">Add Monitor</button>
     </div>
     <div id="watch-msg" class="muted" style="font-size:12px">Telegram alerts use REPROLEAF_TELEGRAM_BOT_TOKEN in the server environment. Start UI with --allow-network for scheduled &amp; manual checks.</div>
    </form>
   </div>
   <div id="watch-monitors-box" class="panel-box"></div>
   <div id="watch-runs-panel" class="panel-box"></div>
  </section>
  <section id="keywords-section" class="hidden">
   <div class="panel-box">
    <h3>Keyword &amp; Intent Miner (Google / Yandex Live Autocomplete)</h3>
    <p class="muted" style="margin:0 0 10px;font-size:12px">Expand a seed keyword into questions and A-Z long-tail queries, classify search intent, group topic clusters, and cache results in local SQLite.</p>
    <form id="kw-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
     <input type="text" id="kw-seed" placeholder="technical seo audit" maxlength="160" required style="min-width:220px;flex:1">
     <select id="kw-provider">
      <option value="google" selected>Google Suggest</option>
      <option value="yandex">Yandex Suggest</option>
     </select>
     <select id="kw-locale">
      <option value="en" selected>English (en)</option>
      <option value="ru">Russian (ru)</option>
     </select>
     <select id="kw-mode">
      <option value="both" selected>Questions + A-Z</option>
      <option value="questions">Questions only</option>
      <option value="alphabet">A-Z only</option>
     </select>
     <label class="muted" style="font-size:12px">Requests <input type="number" id="kw-max-req" value="20" min="1" max="50" style="width:72px"></label>
     <button type="submit" id="kw-run-btn" class="primary">Find Keywords</button>
    </form>
    <div id="kw-msg" class="muted" style="margin-top:8px;font-size:12px">Start UI with --allow-network for live autocomplete mining.</div>
   </div>
   <div id="kw-kpis" class="kpis hidden"></div>
   <div id="kw-charts" class="charts-grid hidden"></div>
   <div id="kw-clusters" class="chip-bar"></div>
   <div class="toolbar">
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
     <select id="kw-intent-filter">
      <option value="all">All Intents</option>
      <option value="transactional">Transactional</option>
      <option value="commercial">Commercial</option>
      <option value="informational">Informational</option>
      <option value="navigational">Navigational</option>
     </select>
     <input type="search" id="kw-filter" placeholder="Filter keyword or cluster...">
    </div>
    <div style="display:flex;gap:6px;flex-wrap:wrap">
     <button type="button" id="kw-copy-csv" disabled>Copy CSV</button>
     <button type="button" id="kw-send-brief">Send to Brief</button>
    </div>
   </div>
   <div id="kw-results"></div>
  </section>
  <section id="brief-section" class="hidden">
   <div class="panel-box">
    <h3>Live Competitor SERP Gap &amp; Content Brief Generator</h3>
    <p class="muted" style="margin:0 0 10px;font-size:12px">Fetch competing URLs live, benchmark word counts, H2 sections, JSON-LD types, tables/FAQ/pricing, extract missing terms, and generate a Markdown brief.</p>
    <form id="br-form" style="display:flex;flex-direction:column;gap:8px">
     <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="text" id="br-query" placeholder="Primary query (e.g. technical seo audit)" maxlength="200" required style="min-width:220px;flex:1">
      <input type="url" id="br-target-url" placeholder="Your target URL (optional, for gap comparison)" style="min-width:240px;flex:1">
      <select id="br-locale">
       <option value="en" selected>English</option>
       <option value="ru">Russian</option>
      </select>
      <button type="submit" id="br-run-btn" class="primary">Analyze &amp; Build Brief</button>
     </div>
     <textarea id="br-competitors" class="mono-input" rows="4" style="min-height:86px" placeholder="Paste 1-10 competitor HTTP(S) URLs, one per line..."></textarea>
    </form>
    <div id="br-msg" class="muted" style="font-size:12px">Start UI with --allow-network to fetch competitor HTML live.</div>
   </div>
   <div id="br-kpis" class="kpis hidden"></div>
   <div id="br-results"></div>
  </section>
  <section id="redirects-section" class="hidden">
   <div class="panel-box">
    <h3>Bulk Redirect Chain Tracer &amp; Auto-Fix Generator</h3>
    <p class="muted" style="margin:0 0 10px;font-size:12px">Trace up to 50 URLs hop-by-hop (SSRF guarded), surface 302s, loops, chains, and broken targets, and emit ready-to-paste Nginx, Apache .htaccess, or Cloudflare _redirects rules.</p>
    <form id="rd-form" style="display:flex;flex-direction:column;gap:8px">
     <textarea id="rd-urls" class="mono-input" rows="4" style="min-height:88px" placeholder="Paste 1-50 URLs to trace, one per line..."></textarea>
     <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <label class="muted" style="font-size:12px">Rule format
       <select id="rd-format">
        <option value="nginx" selected>Nginx</option>
        <option value="apache-root">Apache .htaccess</option>
        <option value="cloudflare">Cloudflare _redirects</option>
       </select>
      </label>
      <label class="muted" style="font-size:12px">Target status
       <select id="rd-status">
        <option value="301" selected>301 Permanent</option>
        <option value="308">308 Preserve Method</option>
       </select>
      </label>
      <button type="submit" id="rd-run-btn" class="primary">Trace &amp; Generate Fix</button>
      <button type="button" id="rd-copy-csv" disabled>Copy CSV</button>
      <button type="button" id="rd-copy-rules" disabled>Copy Fix Rules</button>
     </div>
    </form>
    <div id="rd-msg" class="muted" style="margin-top:8px;font-size:12px">Start UI with --allow-network for live HTTP redirect tracing.</div>
   </div>
   <div id="rd-kpis" class="kpis hidden"></div>
   <div id="rd-results"></div>
  </section>
  <section id="api-section" class="hidden">
   <div class="panel-box">
    <h3>Local Data-Engine API (DataForSEO-Style Endpoints, Zero Per-Request Fee)</h3>
    <p class="muted" style="margin:0;font-size:12px">Call Reproleaf directly from Python, n8n, Make, or curl against 127.0.0.1 for programmatic keyword mining, live competitor gaps, redirect audits, and 25,000-URL crawls.</p>
   </div>
   <div id="api-catalog-box"></div>
  </section>
 </main>
 <aside id="inspector-panel" class="inspector">
  <h3>Page Inspector</h3>
  <p class="muted">Select any row in the URL table to inspect PageRank, headers, incoming/outgoing anchors, and issues.</p>
 </aside>
</div>
<script src="/vendor/chart.umd.js" defer></script>
<script src="/app.js" defer></script>
</body>
</html>`;
}

export const uiClientScript=`(function(){
 var state={
  meta:null,
  projects:[],
  projectOrigin:'all',
  snapshots:[],
  snapshotId:null,
  overview:null,
  architecture:null,
  tab:'pages',
  selectedMonitorId:null,
  monitors:[],
  watchLoadSeq:0,
  watchRunsSeq:0,
  bucket:'all',
  search:'',
  sortBy:'depth',
  sortDir:'asc',
  offset:0,
  limit:50,
  selectedUrl:null,
  findingSeverity:'all',
  findingStatus:'all',
  findingCode:'',
  findingSearch:'',
  graphLayout:'radial',
  graphColor:'status',
  graphMaxNodes:350,
  graphData:null,
  graphTransform:{zoom:1,panX:0,panY:0},
  graphHoverUrl:null,
  graphDragging:false,
  kwData:null,
  kwIntent:'all',
  kwCluster:'all',
  kwFilter:'',
  brData:null,
  rdData:null,
  apiCatalog:null,
  charts:{}
 };

 function svgEl(tag,attrs){
  var node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  if(attrs){
   Object.keys(attrs).forEach(function(k){node.setAttribute(k,String(attrs[k]));});
  }
  return node;
 }

 function inspectBtn(url){
  var btn=el('button',{type:'button',className:'link-btn'},url);
  btn.addEventListener('click',function(){
   state.selectedUrl=url;
   loadInspector(url);
  });
  return btn;
 }

 function buildTable(headers,rows){
  var tbl=el('table');
  var thead=el('thead');
  var htr=el('tr');
  headers.forEach(function(h){htr.appendChild(el('th',null,h));});
  thead.appendChild(htr);
  tbl.appendChild(thead);
  var tb=el('tbody');
  rows.forEach(function(cells){
   var tr=el('tr');
   cells.forEach(function(c){
    var td=el('td');
    if(c&&typeof c==='object'&&c.nodeType)td.appendChild(c);
    else td.textContent=String(c??'');
    tr.appendChild(td);
   });
   tb.appendChild(tr);
  });
  tbl.appendChild(tb);
  return tbl;
 }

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
   ['dup_title','Duplicate Titles',s.dupTitleCount||0],
   ['canonicalised','Canonicalised',s.canonicalisedCount||0],
   ['non_indexable','Non-Indexable',s.nonIndexableCount||0]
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

 function renderExecStrip(){
  var strip=document.getElementById('exec-strip');
  if(!strip)return;
  clear(strip);
  if(!state.overview){
   strip.className='exec-strip hidden';
   return;
  }
  strip.className='exec-strip';
  var ov=state.overview;
  var scores=ov.scores||{};
  var s=ov.slices||{};
  var total=Number(s.totalPages||0);
  var idx=Math.max(0,total-Number(s.nonIndexableCount||0));
  var idxPct=total>0?Math.round((idx/total)*100):0;

  var scoreCard=el('div',{className:'exec-scores'});
  [
   ['Overall Score',scores.overall!==null&&scores.overall!==undefined?scores.overall+'/100':'-'],
   ['Technical',scores.technical!==null&&scores.technical!==undefined?scores.technical+'/100':'-'],
   ['AI & GEO',scores.geo!==null&&scores.geo!==undefined?scores.geo+'/100':'N/A'],
   ['Indexable',idxPct+'%']
  ].forEach(function(item){
   var cell=el('div');
   cell.appendChild(el('div',{className:'exec-metric-l'},item[0]));
   cell.appendChild(el('div',{className:'exec-metric-v'},String(item[1])));
   scoreCard.appendChild(cell);
  });
  strip.appendChild(scoreCard);

  var proj=state.projects.find(function(p){return p.origin===ov.origin;});
  var trend=(proj&&Array.isArray(proj.trend))?proj.trend:[];
  var trendBox=el('div',{className:'trend-card'});
  if(trend.length>=2){
   var metaDiv=el('div');
   metaDiv.appendChild(el('div',{className:'exec-metric-l'},'Health Trend ('+trend.length+' runs)'));
   var prev=trend[trend.length-2];
   var curr=trend[trend.length-1];
   var delta=(curr.overallScore||0)-(prev.overallScore||0);
   var deltaStr=(delta>=0?'+':'')+delta+' pts vs #' + prev.id;
   metaDiv.appendChild(el('div',{style:'font-size:13px;font-weight:600;margin-top:2px'},deltaStr));
   trendBox.appendChild(metaDiv);

   var w=260;
   var h=44;
   var pad=6;
   var pts=trend.slice(-12);
   var step=(w-pad*2)/Math.max(1,pts.length-1);
   var dParts=[];
   var svg=svgEl('svg',{width:w,height:h,viewBox:'0 0 '+w+' '+h,style:'display:block;flex:1;max-width:280px'});
   pts.forEach(function(pt,i){
    var x=pad+i*step;
    var val=Math.max(0,Math.min(100,Number(pt.overallScore??pt.technicalScore??0)));
    var y=h-pad-((val/100)*(h-pad*2));
    dParts.push((i===0?'M':'L')+x.toFixed(1)+','+y.toFixed(1));
   });
   svg.appendChild(svgEl('path',{d:dParts.join(' '),fill:'none',stroke:'#18181b','stroke-width':'2','stroke-linejoin':'round'}));
   pts.forEach(function(pt,i){
    var x=pad+i*step;
    var val=Math.max(0,Math.min(100,Number(pt.overallScore??pt.technicalScore??0)));
    var y=h-pad-((val/100)*(h-pad*2));
    var c=svgEl('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:pt.id===ov.id?'3.5':'2.5',fill:pt.id===ov.id?'#2563eb':'#18181b'});
    svg.appendChild(c);
   });
   trendBox.appendChild(svg);
  }else{
   trendBox.appendChild(el('div',{className:'muted',style:'font-size:12px'},'Run a second crawl of '+(ov.origin||'this origin')+' to unlock historical health & regression trend charts.'));
  }
  strip.appendChild(trendBox);
 }

 function updateTabUi(){
  document.querySelectorAll('.tab-btn').forEach(function(b){
   b.setAttribute('aria-selected',b.getAttribute('data-tab')===state.tab?'true':'false');
  });
  document.getElementById('dashboard-section').className=state.tab==='dashboard'?'':'hidden';
  document.getElementById('pages-section').className=state.tab==='pages'?'':'hidden';
  document.getElementById('graph-section').className=state.tab==='graph'?'':'hidden';
  document.getElementById('findings-section').className=state.tab==='findings'?'':'hidden';
  document.getElementById('geo-section').className=state.tab==='geo'?'':'hidden';
  document.getElementById('architecture-section').className=state.tab==='architecture'?'':'hidden';
  document.getElementById('tools-section').className=state.tab==='tools'?'':'hidden';
  document.getElementById('watch-section').className=state.tab==='watch'?'':'hidden';
  document.getElementById('diff-section').className=state.tab==='diff'?'':'hidden';
  document.getElementById('patches-section').className=state.tab==='patches'?'':'hidden';
  document.getElementById('keywords-section').className=state.tab==='keywords'?'':'hidden';
  document.getElementById('brief-section').className=state.tab==='brief'?'':'hidden';
  document.getElementById('redirects-section').className=state.tab==='redirects'?'':'hidden';
  document.getElementById('api-section').className=state.tab==='api'?'':'hidden';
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
    ['Indexability',(detail.page.indexabilityStatus||'Indexable')+' ('+(detail.page.indexabilityReason||'Indexable')+')'],
    ['Depth',String(detail.page.depth)+' (Click: '+(detail.page.clickDepth!==null&&detail.page.clickDepth!==undefined?detail.page.clickDepth:'-')+')'],
    ['TTFB',String(detail.page.ttfbMs)+' ms'],
    ['Word Count',String(detail.page.wordCount)],
    ['PageRank',typeof detail.page.pageRank==='number'?detail.page.pageRank.toFixed(4):'0'],
    ['CheiRank',typeof detail.page.cheiRank==='number'?detail.page.cheiRank.toFixed(4):'0'],
    ['Title',(detail.page.title||'(empty)')+' ('+(detail.page.titlePixels||0)+'px)'],
    ['Description',(detail.page.description||'(empty)')+(detail.page.descriptionPixels?' ('+detail.page.descriptionPixels+'px)':'')],
    ['H1',(detail.page.h1&&detail.page.h1[0])||'(empty)'],
    ['Canonical',detail.page.canonical||'(none)'],
    ['Robots',detail.page.robotsMeta||detail.page.xRobotsTag||'default']
   ];
   rows.forEach(function(r){
    kv.appendChild(el('div',{className:'kv-k'},r[0]));
    kv.appendChild(el('div',null,r[1]));
   });
   panel.appendChild(kv);

   panel.appendChild(el('h4',null,'Field CWV (CrUX / PSI)'));
   var psiRow=el('div',{style:'display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:8px'});
   var psiStrat=el('select');
   ['mobile','desktop'].forEach(function(st){psiStrat.appendChild(el('option',{value:st},st));});
   var psiBtn=el('button',{type:'button',disabled:!(state.meta&&state.meta.allowNetwork)},'Check CrUX / PSI');
   var psiOut=el('div',{style:'font-size:12px'});
   if(!(state.meta&&state.meta.allowNetwork)){
    psiOut.appendChild(el('div',{className:'muted'},'Start UI with --allow-network to query CrUX / PSI.'));
   }
   psiBtn.addEventListener('click',async function(){
    psiBtn.disabled=true;
    clear(psiOut);
    psiOut.appendChild(el('div',{className:'muted'},'Querying Google CrUX & PageSpeed Insights...'));
    try{
     var cwv=await apiMutate('POST','/api/psi/check',{url:detail.page.url,strategy:psiStrat.value});
     clear(psiOut);
     var srcText='Source: '+((cwv.dataSources&&cwv.dataSources.length)?cwv.dataSources.join(' + '):'none');
     if(cwv.field&&cwv.field.originFallback)srcText+=' (origin fallback)';
     psiOut.appendChild(el('div',{className:'muted',style:'margin-bottom:4px'},srcText));
     var mKv=el('div',{className:'kv'});
     var f=cwv.field||{};
     var l=cwv.lab||{};
     var fmtF=function(m,u){return m&&m.percentile!==null&&m.percentile!==undefined?String(m.value!==undefined?m.value:m.percentile)+u+(m.category?' ('+m.category+')':''):'-';};
     [
      ['PSI Score',l.performanceScore!==null&&l.performanceScore!==undefined?String(l.performanceScore)+'/100':'-'],
      ['LCP p75 (28d)',fmtF(f.lcpMs,' ms')],
      ['INP p75 (28d)',fmtF(f.inpMs,' ms')],
      ['CLS p75 (28d)',fmtF(f.cls,'')],
      ['FCP p75 (28d)',fmtF(f.fcpMs,' ms')],
      ['TTFB p75 (28d)',fmtF(f.ttfbMs,' ms')]
     ].forEach(function(mr){
      mKv.appendChild(el('div',{className:'kv-k'},mr[0]));
      mKv.appendChild(el('div',null,mr[1]));
     });
     psiOut.appendChild(mKv);
    }catch(psiErr){
     clear(psiOut);
     psiOut.appendChild(el('div',{className:'b-err',style:'padding:6px 8px;border-radius:6px'},psiErr.message));
    }finally{
     psiBtn.disabled=!(state.meta&&state.meta.allowNetwork);
    }
   });
   psiRow.appendChild(psiStrat);
   psiRow.appendChild(psiBtn);
   panel.appendChild(psiRow);
   panel.appendChild(psiOut);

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
   emptyRow.appendChild(el('td',{colspan:'8',className:'muted'},'No snapshots yet. Run an audit above or run npx reproleaf audit <url> --allow-network --save.'));
   tbody.appendChild(emptyRow);
   return;
  }
  var q='/api/snapshots/'+state.snapshotId+'/pages?limit='+state.limit+'&offset='+state.offset+'&bucket='+encodeURIComponent(state.bucket)+'&sortBy='+encodeURIComponent(state.sortBy)+'&sortDir='+encodeURIComponent(state.sortDir)+'&search='+encodeURIComponent(state.search);
  var data=await apiGet(q);
  clear(tbody);
  if(data.pages.length===0){
   var row=el('tr');
   row.appendChild(el('td',{colspan:'8',className:'muted'},'No pages match this filter.'));
   tbody.appendChild(row);
  }else{
   data.pages.forEach(function(p){
    var tr=el('tr',{className:'selectable'+(state.selectedUrl===p.url?' selected':'')});
    var tdStatus=el('td');
    tdStatus.appendChild(statusBadge(p.status));
    tr.appendChild(tdStatus);
    var tdIdx=el('td');
    var idxReason=p.indexabilityReason||(p.status>=400?'HTTP Error':(p.status>=300?'Redirect':'Indexable'));
    tdIdx.appendChild(el('span',{className:'badge '+(p.indexable===false?'b-warn':'b-ok')},idxReason));
    tr.appendChild(tdIdx);
    tr.appendChild(el('td',null,String(p.depth)));
    tr.appendChild(el('td',null,String(p.ttfbMs)+' ms'));
    tr.appendChild(el('td',null,String(p.wordCount)));
    tr.appendChild(el('td',null,typeof p.pageRank==='number'?p.pageRank.toFixed(4):'0'));
    tr.appendChild(el('td',null,p.url));
    var tdTitle=el('td');
    tdTitle.appendChild(el('div',null,p.title||'(empty)'));
    if(p.title&&typeof p.titlePixels==='number'){
     tdTitle.appendChild(el('span',{className:'badge '+(p.titlePixels>580?'b-err':'b-info'),style:'margin-top:3px'},p.titlePixels+' px'));
    }
    tr.appendChild(tdTitle);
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

 function renderHints(){
  var box=document.getElementById('hints-cards');
  var clearBtn=document.getElementById('findings-clear-code');
  if(!box)return;
  clear(box);
  if(clearBtn){
   clearBtn.className=state.findingCode?'':'hidden';
   clearBtn.textContent=state.findingCode?'Clear Filter: '+state.findingCode:'Clear Hint Filter';
  }
  var hints=(state.overview&&Array.isArray(state.overview.hints))?state.overview.hints:[];
  hints.slice(0,8).forEach(function(h){
   var card=el('button',{type:'button',className:'hint-card'+(state.findingCode===h.code?' active':'')});
   var head=el('div',{className:'hint-head'});
   head.appendChild(sevBadge(h.severity));
   head.appendChild(el('span',{className:'muted',style:'font-size:11.5px;font-weight:600'},String(h.affectedCount)+' URLs ('+String(h.pctOfSite)+'%)'));
   card.appendChild(head);
   card.appendChild(el('div',{style:'font-weight:600;font-size:12.5px;margin-bottom:3px'},h.code));
   card.appendChild(el('div',{className:'hint-msg'},h.sampleMessage||''));
   card.addEventListener('click',function(){
    state.findingCode=state.findingCode===h.code?'':h.code;
    loadFindings();
   });
   box.appendChild(card);
  });
 }

 async function loadFindings(){
  renderHints();
  var tbody=document.getElementById('findings-tbody');
  clear(tbody);
  if(!state.snapshotId)return;
  var q='/api/snapshots/'+state.snapshotId+'/findings?severity='+encodeURIComponent(state.findingSeverity)+'&status='+encodeURIComponent(state.findingStatus)+'&code='+encodeURIComponent(state.findingCode)+'&search='+encodeURIComponent(state.findingSearch);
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

 var DIR_PALETTE=['#2563eb','#0d9488','#d97706','#7c3aed','#0284c7','#16a34a','#db2777','#475569'];

 function directoryColor(dir){
  if(state.graphData&&Array.isArray(state.graphData.directories)){
   for(var i=0;i<state.graphData.directories.length;i+=1){
    if(state.graphData.directories[i].directory===dir){
     return DIR_PALETTE[i%DIR_PALETTE.length];
    }
   }
  }
  return DIR_PALETTE[0];
 }

 function graphLegendEntries(mode){
  if(mode==='directory'){
   var dirs=(state.graphData&&Array.isArray(state.graphData.directories))?state.graphData.directories.slice(0,8):[];
   return dirs.map(function(d,idx){return [DIR_PALETTE[idx%DIR_PALETTE.length],d.directory+' ('+d.count+')'];});
  }
  if(mode==='depth'){
   return [
    ['#1d4ed8','Depth 0 (Seed)'],
    ['#0284c7','Depth 1'],
    ['#0d9488','Depth 2'],
    ['#d97706','Depth 3+'],
    ['#dc2626','Orphan (0 inlinks)']
   ];
  }
  if(mode==='pagerank'){
   return [
    ['#15803d','Top PageRank'],
    ['#2563eb','Mid PageRank'],
    ['#64748b','Long-tail PageRank']
   ];
  }
  if(mode==='orphans'){
   return [
    ['#dc2626','Orphan / 4xx-5xx'],
    ['#2563eb','Seed (Depth 0)'],
    ['#0f766e','Connected URL']
   ];
  }
  return [
   ['#16a34a','2xx OK'],
   ['#d97706','3xx Redirect'],
   ['#dc2626','4xx/5xx Error'],
   ['#6b7280','Other']
  ];
 }

 function nodeColor(node,mode,maxPr){
  if(mode==='directory'){
   return directoryColor(node.directory||'/');
  }
  if(mode==='depth'){
   if(node.isOrphan)return '#dc2626';
   if(node.effectiveDepth===0)return '#1d4ed8';
   if(node.effectiveDepth===1)return '#0284c7';
   if(node.effectiveDepth===2)return '#0d9488';
   return '#d97706';
  }
  if(mode==='pagerank'){
   var ratio=maxPr>0?node.pageRank/maxPr:0;
   if(ratio>=0.5)return '#15803d';
   if(ratio>=0.15)return '#2563eb';
   return '#64748b';
  }
  if(mode==='orphans'){
   if(node.isOrphan||node.status>=400)return '#dc2626';
   if(node.depth===0)return '#2563eb';
   return '#0f766e';
  }
  if(node.status>=400)return '#dc2626';
  if(node.status>=300)return '#d97706';
  if(node.status>=200&&node.status<300)return '#16a34a';
  return '#6b7280';
 }

 function renderGraphLegend(){
  var legend=document.getElementById('graph-legend');
  clear(legend);
  graphLegendEntries(state.graphColor).forEach(function(entry){
   var item=el('span');
   item.appendChild(el('span',{className:'legend-dot',style:'background:'+entry[0]}));
   item.appendChild(el('span',null,entry[1]));
   legend.appendChild(item);
  });
  if(state.graphData&&state.graphData.summary&&state.graphData.summary.truncated){
   legend.appendChild(el('span',{className:'muted'},'Showing top '+state.graphData.summary.renderedNodes+' of '+state.graphData.summary.totalSnapshotPages+' URLs by PageRank'));
  }
 }

 function getCanvasLogicalSize(canvas){
  var wrap=canvas.parentElement;
  var w=(canvas.clientWidth||(wrap&&wrap.clientWidth)||1200);
  var h=(canvas.clientHeight||480);
  return {width:w,height:h};
 }

 function getCanvasScale(canvas){
  var b=(state.graphData&&state.graphData.bounds)||{width:1200,height:760};
  var sz=getCanvasLogicalSize(canvas);
  var sx=sz.width/b.width;
  var sy=sz.height/b.height;
  return Math.min(sx,sy);
 }

 function screenToWorld(sx,sy,canvas){
  var b=(state.graphData&&state.graphData.bounds)||{width:1200,height:760};
  var sz=getCanvasLogicalSize(canvas);
  var base=getCanvasScale(canvas)*state.graphTransform.zoom;
  var cx=sz.width/2+state.graphTransform.panX;
  var cy=sz.height/2+state.graphTransform.panY;
  return {
   x:b.width/2+(sx-cx)/base,
   y:b.height/2+(sy-cy)/base
  };
 }

 function findNodeAt(sx,sy,canvas){
  if(!state.graphData||!Array.isArray(state.graphData.nodes))return null;
  var w=screenToWorld(sx,sy,canvas);
  var scale=getCanvasScale(canvas)*state.graphTransform.zoom;
  var nodes=state.graphData.nodes;
  for(var i=nodes.length-1;i>=0;i-=1){
   var n=nodes[i];
   var dx=w.x-n.x;
   var dy=w.y-n.y;
   var hitR=Math.max(n.radius+4,9/Math.max(0.4,scale));
   if((dx*dx+dy*dy)<=(hitR*hitR))return n;
  }
  return null;
 }

 function renderGraphScene(ctx,width,height,data,transform,colorMode,selectedUrl,hoverUrl,withWhiteBg){
  if(withWhiteBg){
   ctx.fillStyle='#ffffff';
   ctx.fillRect(0,0,width,height);
  }else{
   ctx.clearRect(0,0,width,height);
  }
  if(!data||!Array.isArray(data.nodes)||data.nodes.length===0){
   ctx.fillStyle='#63635c';
   ctx.font='14px system-ui,sans-serif';
   ctx.textAlign='center';
   ctx.fillText('Select or run an audit snapshot to visualize site architecture.',width/2,height/2);
   return;
  }
  var b=data.bounds||{width:1200,height:760};
  var scale=Math.min(width/b.width,height/b.height)*transform.zoom;
  var cx=width/2+transform.panX;
  var cy=height/2+transform.panY;
  var toX=function(wx){return cx+(wx-b.width/2)*scale;};
  var toY=function(wy){return cy+(wy-b.height/2)*scale;};

  var nodeMap=new Map();
  var maxPr=0;
  data.nodes.forEach(function(n){
   nodeMap.set(n.url,n);
   if(n.pageRank>maxPr)maxPr=n.pageRank;
  });

  var activeUrl=hoverUrl||selectedUrl||null;
  if(data.layout==='radial'){
   ctx.save();
   ctx.setLineDash([4,5]);
   ctx.strokeStyle='rgba(100,116,139,0.16)';
   ctx.lineWidth=1;
   var ringBase=302*scale;
   [0.33,0.66,1].forEach(function(mult){
    ctx.beginPath();
    ctx.arc(toX(b.centerX||600),toY(b.centerY||380),ringBase*mult,0,Math.PI*2);
    ctx.stroke();
   });
   ctx.restore();
  }

  ctx.lineWidth=1;
  (data.edges||[]).forEach(function(e){
   var s=nodeMap.get(e.source);
   var t=nodeMap.get(e.target);
   if(!s||!t)return;
   var highlighted=activeUrl&&(e.source===activeUrl||e.target===activeUrl);
   var x1=toX(s.x),y1=toY(s.y),x2=toX(t.x),y2=toY(t.y);
   ctx.strokeStyle=highlighted?'rgba(37,99,235,0.68)':'rgba(100,116,139,0.20)';
   ctx.lineWidth=highlighted?1.6:0.8;
   ctx.beginPath();
   ctx.moveTo(x1,y1);
   ctx.lineTo(x2,y2);
   ctx.stroke();
   if(highlighted){
    var ang=Math.atan2(y2-y1,x2-x1);
    var tr=Math.max(3,t.radius*Math.min(1.6,Math.max(0.75,transform.zoom*0.85)))+3;
    var ax=x2-Math.cos(ang)*tr;
    var ay=y2-Math.sin(ang)*tr;
    ctx.beginPath();
    ctx.moveTo(ax,ay);
    ctx.lineTo(ax-6*Math.cos(ang-0.42),ay-6*Math.sin(ang-0.42));
    ctx.moveTo(ax,ay);
    ctx.lineTo(ax-6*Math.cos(ang+0.42),ay-6*Math.sin(ang+0.42));
    ctx.stroke();
   }
  });

  var labelQueue=[];
  data.nodes.forEach(function(n){
   var x=toX(n.x);
   var y=toY(n.y);
   var r=Math.max(3,n.radius*Math.min(1.6,Math.max(0.75,transform.zoom*0.85)));
   var isSel=selectedUrl===n.url;
   var isHover=hoverUrl===n.url;
   ctx.beginPath();
   ctx.arc(x,y,r+(isSel||isHover?2.5:0),0,Math.PI*2);
   ctx.fillStyle=nodeColor(n,colorMode,maxPr);
   ctx.fill();
   ctx.lineWidth=isSel?2.5:(isHover?2:1);
   ctx.strokeStyle=isSel?'#161614':(isHover?'#1d4ed8':'#ffffff');
   ctx.stroke();
   if(n.depth===0||isSel||isHover||r>=8||transform.zoom>=1.4){
    var prio=isSel?3:(isHover?2:(n.depth===0?2:1));
    labelQueue.push({node:n,x:x,y:y,r:r,prio:prio});
   }
  });

  labelQueue.sort(function(a,b){return (b.prio-a.prio)||(b.node.pageRank-a.node.pageRank);});
  var placedBoxes=[];
  ctx.textAlign='center';
  labelQueue.forEach(function(item){
   ctx.font=(item.node.depth===0?'600 11px':'10px')+' system-ui,sans-serif';
   var textW=ctx.measureText(item.node.pathLabel).width;
   var x1=item.x-textW/2-4;
   var x2=item.x+textW/2+4;
   var y2=item.y-item.r-3;
   var y1=y2-13;
   var overlaps=item.prio<2&&placedBoxes.some(function(box){
    return !(x2<box[0]||x1>box[2]||y2<box[1]||y1>box[3]);
   });
   if(overlaps)return;
   placedBoxes.push([x1,y1,x2,y2]);
   ctx.fillStyle='rgba(255,255,255,0.85)';
   ctx.fillRect(x1+2,y1,textW+4,12);
   ctx.fillStyle='#161614';
   ctx.fillText(item.node.pathLabel,item.x,item.y-item.r-5);
  });
 }

 function drawGraph(){
  var canvas=document.getElementById('site-graph-canvas');
  if(!canvas)return;
  var sz=getCanvasLogicalSize(canvas);
  var dpr=Math.min(2,window.devicePixelRatio||1);
  var targetW=Math.round(sz.width*dpr);
  var targetH=Math.round(sz.height*dpr);
  if(canvas.width!==targetW||canvas.height!==targetH){
   canvas.width=targetW;
   canvas.height=targetH;
  }
  var ctx=canvas.getContext('2d');
  if(!ctx)return;
  if(ctx.setTransform)ctx.setTransform(dpr,0,0,dpr,0,0);
  renderGraphScene(ctx,sz.width,sz.height,state.graphData,state.graphTransform,state.graphColor,state.selectedUrl,state.graphHoverUrl,false);
  renderGraphLegend();
 }

 function exportGraphPng(){
  if(!state.graphData||!state.graphData.nodes||state.graphData.nodes.length===0)return;
  var off=document.createElement('canvas');
  off.width=1280;
  off.height=840;
  var ctx=off.getContext('2d');
  if(!ctx)return;
  ctx.fillStyle='#ffffff';
  ctx.fillRect(0,0,off.width,off.height);
  renderGraphScene(ctx,1280,740,state.graphData,{zoom:1,panX:0,panY:36},state.graphColor,state.selectedUrl,null,false);

  ctx.fillStyle='#ffffff';
  ctx.fillRect(0,0,1280,54);
  ctx.strokeStyle='#e2e2dc';
  ctx.beginPath();
  ctx.moveTo(0,54);
  ctx.lineTo(1280,54);
  ctx.stroke();

  ctx.fillStyle='#161614';
  ctx.font='700 16px system-ui,sans-serif';
  ctx.textAlign='left';
  var s=state.graphData.summary||{};
  ctx.fillText('Reproleaf Site Architecture Graph — '+(s.origin||s.startUrl||'Snapshot'),20,24);
  ctx.fillStyle='#63635c';
  ctx.font='12px system-ui,sans-serif';
  ctx.fillText('Layout: '+state.graphData.layout+' | Nodes: '+s.renderedNodes+' | Edges: '+s.renderedEdges+' | Orphans: '+s.orphanCount+' | Color: '+state.graphColor,20,42);

  var lx=20;
  var ly=812;
  ctx.font='12px system-ui,sans-serif';
  graphLegendEntries(state.graphColor).forEach(function(entry){
   ctx.fillStyle=entry[0];
   ctx.beginPath();
   ctx.arc(lx+5,ly-4,5,0,Math.PI*2);
   ctx.fill();
   ctx.fillStyle='#161614';
   ctx.fillText(entry[1],lx+15,ly);
   lx+=15+ctx.measureText(entry[1]).width+22;
  });

  var link=document.createElement('a');
  link.download='reproleaf-site-graph-'+(state.snapshotId||'export')+'.png';
  link.href=off.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
 }

 async function loadGraph(){
  var kpiBar=document.getElementById('graph-kpis');
  clear(kpiBar);
  if(!state.snapshotId){
   state.graphData=null;
   drawGraph();
   return;
  }
  var q='/api/snapshots/'+state.snapshotId+'/graph?layout='+encodeURIComponent(state.graphLayout)+'&maxNodes='+encodeURIComponent(state.graphMaxNodes);
  state.graphData=await apiGet(q);
  var s=(state.graphData&&state.graphData.summary)||{};
  [
   ['Rendered Nodes',s.renderedNodes||0],
   ['Internal Edges',s.renderedEdges||0],
   ['Max Depth',s.maxDepth||0],
   ['Orphan Nodes',s.orphanCount||0],
   ['4xx/5xx Nodes',s.errorCount||0],
   ['Sections',s.directoryCount||0]
  ].forEach(function(pair){
   var card=el('div',{className:'kpi'});
   card.appendChild(el('div',{className:'kpi-label'},pair[0]));
   card.appendChild(el('div',{className:'kpi-val'},String(pair[1])));
   kpiBar.appendChild(card);
  });
  drawGraph();
 }

 async function loadGeo(){
  var kpis=document.getElementById('geo-kpis');
  var box=document.getElementById('geo-content');
  clear(kpis);
  clear(box);
  if(!state.overview){
   box.appendChild(el('p',{className:'muted'},'Select a snapshot to inspect AI & GEO readiness.'));
   return;
  }
  var audit=state.overview.summary&&state.overview.summary.audit;
  var geo=audit&&audit.geo;
  if(!geo){
   box.appendChild(el('div',{className:'panel-box'},'This snapshot does not contain GEO audit metadata. Run a new site audit to capture /llms.txt, AI bot access, No-JS words, and JSON-LD schema signals.'));
   return;
  }
  var llms=geo.llmsTxt||{};
  var llmsVal=llms.soft404?'Soft-404':(llms.present?(llms.valid?'Valid ('+(llms.linkCount||0)+')':'Invalid'):'Missing');
  var aiScore=state.overview.scores&&state.overview.scores.geo!==null?state.overview.scores.geo+'/100':'-';
  [
   ['GEO Score',aiScore],
   ['/llms.txt',llmsVal],
   ['JSON-LD Entities',geo.schema&&geo.schema.hasJsonLd?(geo.schema.entities||0):'None'],
   ['No-JS Words',geo.aiCrawler&&geo.aiCrawler.visibleWordsNoJs!==null?geo.aiCrawler.visibleWordsNoJs:'-'],
   ['Bots Allowed',geo.aiCrawler?(geo.aiCrawler.botsAllowed||0):0],
   ['Bots Blocked',geo.aiCrawler?(geo.aiCrawler.botsBlocked||0):0]
  ].forEach(function(pair){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},pair[0]));
   c.appendChild(el('div',{className:'kpi-val'},String(pair[1])));
   kpis.appendChild(c);
  });

  var bots=(geo.aiCrawler&&Array.isArray(geo.aiCrawler.bots))?geo.aiCrawler.bots:[];
  var panel=el('div',{className:'panel-box'});
  panel.appendChild(el('h3',null,'AI Crawler & Citation Access Policy'));
  if(bots.length===0){
   panel.appendChild(el('p',{className:'muted'},'No robots.txt bot rules recorded for this snapshot.'));
  }else{
   var rows=bots.map(function(b){
    var roleCls=b.role==='search'?'b-info':'b-warn';
    var accCls=b.status==='allowed'?'b-ok':'b-err';
    return [
     el('strong',null,b.agent),
     el('span',{className:'badge '+roleCls},String(b.role||'').toUpperCase()),
     el('span',{className:'badge '+accCls},String(b.status||'unknown').toUpperCase()),
     b.matchedRule||'(default allow)'
    ];
   });
   panel.appendChild(buildTable(['Crawler','Role','Access','Matched Rule'],rows));
  }
  box.appendChild(panel);
 }

 async function loadArchitecture(){
  var kpis=document.getElementById('arch-kpis');
  var box=document.getElementById('arch-content');
  clear(kpis);
  clear(box);
  if(!state.snapshotId){
   box.appendChild(el('p',{className:'muted'},'Select a snapshot to inspect site architecture.'));
   return;
  }
  var arch=await apiGet('/api/snapshots/'+state.snapshotId+'/architecture');
  state.architecture=arch;
  var s=arch.summary||{};
  [
   ['Broken Inlinks',s.brokenInternalLinkCount||0],
   ['Redirected Inlinks',s.redirectedInternalLinkCount||0],
   ['Dup Title Groups',s.duplicateTitleGroupCount||0],
   ['Dup H1 Groups',s.duplicateH1GroupCount||0],
   ['Link Opportunities',s.linkOpportunityCount||0]
  ].forEach(function(pair){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},pair[0]));
   c.appendChild(el('div',{className:'kpi-val'},String(pair[1])));
   kpis.appendChild(c);
  });

  var oppBox=el('div',{className:'panel-box'});
  oppBox.appendChild(el('h3',null,'Internal Link Opportunities (Orphans & Deep Pages)'));
  if(!arch.linkOpportunities||arch.linkOpportunities.length===0){
   oppBox.appendChild(el('p',{className:'muted'},'No orphan or deep indexable pages need internal linking.'));
  }else{
   var oppRows=arch.linkOpportunities.map(function(o){
    var donorsWrap=el('div',{style:'display:flex;flex-direction:column;gap:4px'});
    (o.suggestedDonors||[]).forEach(function(d){
     var line=el('div');
     line.appendChild(inspectBtn(d.url));
     line.appendChild(el('span',{className:'muted',style:'margin-left:6px;font-size:11.5px'},'PR '+Number(d.pageRank||0).toFixed(4)+' ('+d.sharedTopic+')'));
     donorsWrap.appendChild(line);
    });
    return [inspectBtn(o.targetUrl),o.reason,donorsWrap];
   });
   oppBox.appendChild(buildTable(['Target URL','Why','Suggested Donor Hubs'],oppRows));
  }
  box.appendChild(oppBox);

  var linkIssues=[].concat(arch.brokenInternalLinks||[],arch.redirectedInternalLinks||[]);
  var linkBox=el('div',{className:'panel-box'});
  linkBox.appendChild(el('h3',null,'Broken & Redirected Internal Links ('+linkIssues.length+')'));
  if(linkIssues.length===0){
   linkBox.appendChild(el('p',{className:'muted'},'All internal links resolve directly with 200 OK.'));
  }else{
   var linkRows=linkIssues.slice(0,100).map(function(l){
    return [statusBadge(l.status),inspectBtn(l.sourceUrl),inspectBtn(l.targetUrl),l.finalUrl||'-',l.anchor||'(empty)'];
   });
   linkBox.appendChild(buildTable(['Status','Source Page','Target Link','Final URL','Anchor'],linkRows));
  }
  box.appendChild(linkBox);

  var dupRows=[];
  (arch.duplicateTitles||[]).forEach(function(g){
   var sample=el('div');
   (g.urls||[]).slice(0,4).forEach(function(u,idx){
    if(idx>0)sample.appendChild(document.createElement('br'));
    sample.appendChild(inspectBtn(u));
   });
   dupRows.push([el('span',{className:'badge b-warn'},'TITLE'),g.value,String(g.count),sample]);
  });
  (arch.duplicateH1s||[]).forEach(function(g){
   var sample=el('div');
   (g.urls||[]).slice(0,4).forEach(function(u,idx){
    if(idx>0)sample.appendChild(document.createElement('br'));
    sample.appendChild(inspectBtn(u));
   });
   dupRows.push([el('span',{className:'badge b-info'},'H1'),g.value,String(g.count),sample]);
  });
  var dupBox=el('div',{className:'panel-box'});
  dupBox.appendChild(el('h3',null,'Duplicate Titles & H1s ('+dupRows.length+' groups)'));
  if(dupRows.length===0){
   dupBox.appendChild(el('p',{className:'muted'},'No duplicate titles or H1 headings across 2xx pages.'));
  }else{
   dupBox.appendChild(buildTable(['Tag','Content','Pages','Sample URLs'],dupRows));
  }
  box.appendChild(dupBox);
 }

 function renderLogResults(res){
  var box=document.getElementById('log-results');
  clear(box);
  var s=res.summary||{};
  var kpis=el('div',{className:'kpis',style:'margin-top:10px'});
  [
   ['Parsed Hits',s.totalHits||0],
   ['Bot Hits',s.botHits||0],
   ['Waste Ratio',s.crawlBudgetWasteRatio!==null&&s.crawlBudgetWasteRatio!==undefined?Math.round(s.crawlBudgetWasteRatio*100)+'%':'-'],
   ['5xx Hits',s.wasteOn5xx||0],
   ['Invisible Pages',s.invisiblePageCount||0]
  ].forEach(function(pair){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},pair[0]));
   c.appendChild(el('div',{className:'kpi-val'},String(pair[1])));
   kpis.appendChild(c);
  });
  box.appendChild(kpis);
  var bots=Object.entries(res.hitsByBot||{});
  if(bots.length>0){
   var maxHits=Math.max(1,bots[0][1]);
   var botRows=bots.map(function(entry){
    var track=el('div',{className:'bar-track'});
    track.appendChild(el('div',{className:'bar-fill',style:'width:'+Math.round((entry[1]/maxHits)*100)+'%'}));
    return [entry[0],String(entry[1]),track];
   });
   box.appendChild(buildTable(['Bot Family','Hits','Share'],botRows));
  }
  if(Array.isArray(res.topWastedTargets)&&res.topWastedTargets.length>0){
   var h=el('h4',{style:'margin:10px 0 6px;font-size:12px'},'Top Crawl Waste Targets');
   box.appendChild(h);
   box.appendChild(buildTable(['Status + Path','Hits'],res.topWastedTargets.slice(0,15).map(function(w){return [w.target,String(w.hits)];})));
  }
 }

 function renderGscResults(res){
  var box=document.getElementById('gsc-results');
  clear(box);
  var s=res.summary||{};
  var kpis=el('div',{className:'kpis',style:'margin-top:10px'});
  [
   ['Rows',s.rowCount||0],
   ['Quick Wins',s.quickWinCount||0],
   ['Low CTR',s.lowCtrCount||0],
   ['Cannibalization',s.cannibalizationCount||0]
  ].forEach(function(pair){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},pair[0]));
   c.appendChild(el('div',{className:'kpi-val'},String(pair[1])));
   kpis.appendChild(c);
  });
  box.appendChild(kpis);
  if(Array.isArray(res.quickWins)&&res.quickWins.length>0){
   box.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px'},'Quick Wins (Pos 4-15)'));
   box.appendChild(buildTable(['Query','Pos','Impr','Upside Clicks'],res.quickWins.slice(0,12).map(function(q){
    return [q.query,Number(q.position).toFixed(1),String(q.impressions),'+'+q.upsideClicks];
   })));
  }
  if(Array.isArray(res.cannibalizationConflicts)&&res.cannibalizationConflicts.length>0){
   box.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px'},'Cannibalization Conflicts'));
   box.appendChild(buildTable(['Query','Pages','Dominant Share'],res.cannibalizationConflicts.slice(0,10).map(function(c){
    return [c.query,String((c.pages||[]).length),Math.round((c.dominantShare||0)*100)+'%'];
   })));
  }
 }

 async function loadWatchRuns(monitorId){
  var box=document.getElementById('watch-runs-panel');
  var seq=++state.watchRunsSeq;
  if(!monitorId){
   clear(box);
   box.appendChild(el('h3',null,'Run History & Change Diff'));
   box.appendChild(el('p',{className:'muted'},'Select a monitor and click History or Run Now to view change tracking & alerts.'));
   return;
  }
  var data=await apiGet('/api/watch/monitors/'+monitorId+'/runs');
  if(seq!==state.watchRunsSeq)return;
  clear(box);
  var mon=data.monitor||{};
  var runs=data.runs||[];
  box.appendChild(el('h3',null,'Run History: '+(mon.name||mon.origin||('#'+monitorId))));
  if(runs.length===0){
   box.appendChild(el('p',{className:'muted'},'No checks recorded yet for this monitor.'));
   return;
  }
  var rows=runs.map(function(r){
   var stCls=r.ok?(r.changesCount>0?'b-warn':'b-ok'):'b-err';
   var stTxt=r.ok?(r.changesCount>0?'CHANGED':'OK'):'ALERT';
   return [
    '#'+r.id,
    String(r.createdAt||'').slice(0,19).replace('T',' '),
    el('span',{className:'badge '+stCls},stTxt),
    String(r.checkedRoutes),
    String(r.errors)+' / '+String(r.warnings),
    String(r.changesCount),
    r.alertSent?'SENT':'-'
   ];
  });
  box.appendChild(buildTable(['Run','Checked At','Status','Routes','Err / Warn','Changes','Alert'],rows));

  var latest=runs[0];
  var changes=(latest.diff&&Array.isArray(latest.diff.changes))?latest.diff.changes:[];
  if(changes.length>0){
   box.appendChild(el('h4',{style:'margin:14px 0 6px;font-size:12px'},'Latest Field Changes ('+changes.length+')'));
   var cRows=changes.map(function(c){
    return [sevBadge(c.severity),el('code',{style:'white-space:nowrap;font-size:11.5px'},c.type),c.url,c.before,c.after];
   });
   box.appendChild(buildTable(['Severity','Type','URL','Before','After'],cRows));
  }
  var findings=(latest.run&&Array.isArray(latest.run.findings))?latest.run.findings:[];
  if(findings.length>0){
   box.appendChild(el('h4',{style:'margin:14px 0 6px;font-size:12px'},'Latest Route Findings ('+findings.length+')'));
   var fRows=findings.map(function(f){
    return [sevBadge(f.severity),el('code',{style:'white-space:nowrap;font-size:11.5px'},f.code),f.url||'-',f.message||''];
   });
   box.appendChild(buildTable(['Severity','Code','URL','Message'],fRows));
  }
 }

 async function loadWatch(){
  var monBox=document.getElementById('watch-monitors-box');
  var seq=++state.watchLoadSeq;
  var data=await apiGet('/api/watch/monitors');
  if(seq!==state.watchLoadSeq)return;
  clear(monBox);
  monBox.appendChild(el('h3',null,'Active Monitors'));
  state.monitors=data.monitors||[];
  if(state.monitors.length===0){
   monBox.appendChild(el('p',{className:'muted'},'No monitors configured yet. Add your primary site & money routes above.'));
   state.selectedMonitorId=null;
   await loadWatchRuns(null);
   return;
  }
  if(!state.selectedMonitorId||!state.monitors.some(function(m){return m.id===state.selectedMonitorId;})){
   state.selectedMonitorId=state.monitors[0].id;
  }
  var allowNet=Boolean(state.meta&&state.meta.allowNetwork);
  var rows=state.monitors.map(function(m){
   var st=m.lastStatus||'pending';
   var cls=st==='ok'?'b-ok':(st==='alert'?'b-err':(st==='changed'?'b-warn':'b-info'));
   var acts=el('div',{style:'display:flex;gap:6px;flex-wrap:wrap'});
   var runBtn=el('button',{type:'button',disabled:!allowNet},'Run Now');
   runBtn.addEventListener('click',async function(){
    runBtn.disabled=true;
    var msgBox=document.getElementById('watch-msg');
    msgBox.textContent='Running watch check for '+m.origin+'...';
    try{
     var out=await apiMutate('POST','/api/watch/monitors/'+m.id+'/run',{});
     state.selectedMonitorId=m.id;
     var aMsg=out.alertResult&&out.alertResult.sent?' Alert delivered via '+out.alertResult.channel+'.':'';
     msgBox.textContent='Run #'+out.runId+' finished ('+out.lastStatus+').'+aMsg;
     await loadWatch();
    }catch(err){
     msgBox.textContent=err.message;
     runBtn.disabled=!allowNet;
    }
   });
   var toggleBtn=el('button',{type:'button'},m.enabled?'Pause':'Resume');
   toggleBtn.addEventListener('click',async function(){
    await apiMutate('PATCH','/api/watch/monitors/'+m.id,{enabled:!m.enabled});
    await loadWatch();
   });
   var histBtn=el('button',{type:'button'},'History');
   histBtn.addEventListener('click',function(){
    state.selectedMonitorId=m.id;
    loadWatchRuns(m.id);
   });
   var delBtn=el('button',{type:'button'},'Delete');
   delBtn.addEventListener('click',async function(){
    await apiMutate('DELETE','/api/watch/monitors/'+m.id,{});
    if(state.selectedMonitorId===m.id)state.selectedMonitorId=null;
    await loadWatch();
   });
   acts.appendChild(runBtn);
   acts.appendChild(toggleBtn);
   acts.appendChild(histBtn);
   acts.appendChild(delBtn);
   return [
    m.name+' ('+m.origin+')',
    String((m.routes||[]).length)+' routes',
    'Every '+m.intervalMinutes+'m'+(m.enabled?'':' (paused)'),
    m.alertChannel==='none'?'None':(m.alertChannel+': '+(m.alertTargetMasked||'')),
    el('span',{className:'badge '+cls},st.toUpperCase()),
    m.lastRunAt?String(m.lastRunAt).slice(0,19).replace('T',' '):'Never',
    acts
   ];
  });
  monBox.appendChild(buildTable(['Monitor','Scope','Schedule','Alerts','Status','Last Check','Actions'],rows));
  await loadWatchRuns(state.selectedMonitorId);
 }

 function destroyCharts(ids){
  ids.forEach(function(canvasId){
   if(state.charts[canvasId]){
    try{state.charts[canvasId].destroy();}catch(_e){}
    delete state.charts[canvasId];
   }
  });
 }

 function drawChart(canvasId,config){
  if(typeof window.Chart!=='function')return null;
  var canvas=document.getElementById(canvasId);
  if(!canvas)return null;
  destroyCharts([canvasId]);
  var cfg=Object.assign({},config);
  cfg.options=Object.assign({responsive:true,maintainAspectRatio:false,animation:false},config.options||{});
  state.charts[canvasId]=new window.Chart(canvas,cfg);
  return state.charts[canvasId];
 }

 function createChartCard(title,canvasId,heightPx){
  var card=el('div',{className:'chart-card'});
  card.appendChild(el('h3',null,title));
  var box=el('div',{className:'chart-box',...(heightPx?{style:'height:'+String(heightPx)+'px'}:{})});
  box.appendChild(el('canvas',{id:canvasId}));
  card.appendChild(box);
  return card;
 }

 function renderDashboardCharts(){
  var sec=document.getElementById('dashboard-section');
  if(!sec)return;
  destroyCharts(['chart-trend','chart-status','chart-depth','chart-hints','chart-ttfb']);
  clear(sec);
  var ov=state.overview;
  if(!ov){
   sec.appendChild(el('div',{className:'panel-box'},'Run or select a snapshot to view interactive analytics charts.'));
   return;
  }

  var topGrid=el('div',{className:'charts-grid'});
  topGrid.appendChild(createChartCard('Health & AI/GEO Score Trend','chart-trend'));
  topGrid.appendChild(createChartCard('HTTP Status & Indexability (Click Slice)','chart-status'));
  topGrid.appendChild(createChartCard('Crawl Depth Distribution','chart-depth'));
  topGrid.appendChild(createChartCard('Top SEO & AI/GEO Issues (Click Bar)','chart-hints'));
  sec.appendChild(topGrid);

  var ttfbGrid=el('div',{className:'charts-grid'});
  ttfbGrid.appendChild(createChartCard('Server TTFB Latency Buckets','chart-ttfb',170));
  var sCard=el('div',{className:'chart-card'});
  sCard.appendChild(el('h3',null,'Crawl Telemetry Snapshot'));
  var s=ov.slices||{};
  var dist=ov.distributions||{};
  sCard.appendChild(buildTable(['Metric','Count'],[
   ['Total URLs',String(s.totalPages||0)],
   ['Indexable 2xx',String(Math.max(0,(s.status2xx||0)-(s.canonicalisedCount||0)))],
   ['3xx Redirects',String(s.status3xx||0)],
   ['4xx + 5xx Errors',String((s.status4xx||0)+(s.status5xx||0))],
   ['Orphan Pages',String(s.orphanCount||0)],
   ['Duplicate Titles',String(s.dupTitleCount||0)]
  ]));
  ttfbGrid.appendChild(sCard);
  sec.appendChild(ttfbGrid);

  var proj=state.projects.find(function(p){return p.origin===ov.origin;});
  var trend=(proj&&Array.isArray(proj.trend)&&proj.trend.length>0)?proj.trend:[{
   id:ov.id,
   overallScore:ov.scores?.overall??0,
   technicalScore:ov.scores?.technical??0,
   geoScore:ov.scores?.geo??null
  }];

  drawChart('chart-trend',{
   type:'line',
   data:{
    labels:trend.map(function(pt){return '#'+String(pt.id);}),
    datasets:[
     {label:'Overall Score',data:trend.map(function(pt){return pt.overallScore??0;}),borderColor:'#014cd9',backgroundColor:'rgba(1,76,217,0.08)',fill:true,tension:0.25,pointRadius:4},
     {label:'Technical Score',data:trend.map(function(pt){return pt.technicalScore??0;}),borderColor:'#157347',backgroundColor:'transparent',tension:0.25,pointRadius:3},
     {label:'AI & GEO Score',data:trend.map(function(pt){return pt.geoScore??null;}),borderColor:'#b45309',backgroundColor:'transparent',borderDash:[4,4],tension:0.25,pointRadius:3}
    ]
   },
   options:{
    plugins:{legend:{position:'bottom',labels:{boxWidth:12,font:{size:11}}}},
    scales:{y:{min:0,max:100,grid:{color:'#ebedf0'},ticks:{color:'#6b7280',font:{size:11}}},x:{grid:{display:false},ticks:{color:'#6b7280',font:{size:11}}}}
   }
  });

  var idx2xx=Math.max(0,(s.status2xx||0)-(s.canonicalisedCount||0));
  var nonIdx2xx=Math.min(s.status2xx||0,s.canonicalisedCount||0);
  var statusBuckets=['2xx','non_indexable','3xx','4xx','5xx'];
  drawChart('chart-status',{
   type:'doughnut',
   data:{
    labels:['2xx Indexable','2xx Canonicalised','3xx Redirects','4xx Client Err','5xx Server Err'],
    datasets:[{
     data:[idx2xx,nonIdx2xx,s.status3xx||0,s.status4xx||0,s.status5xx||0],
     backgroundColor:['#157347','#94a3b8','#b45309','#b91c1c','#7f1d1d'],
     borderColor:'#ffffff',
     borderWidth:2
    }]
   },
   options:{
    cutout:'60%',
    plugins:{legend:{position:'right',labels:{boxWidth:11,font:{size:11}}}},
    onClick:function(_ev,els){
     if(els&&els[0]){
      state.tab='pages';
      state.bucket=statusBuckets[els[0].index]||'all';
      state.offset=0;
      updateTabUi();
      renderSlices();
      loadPages();
     }
    }
   }
  });

  var depthItems=Array.isArray(dist.depth)?dist.depth:[];
  drawChart('chart-depth',{
   type:'bar',
   data:{
    labels:depthItems.map(function(d){return d.label;}),
    datasets:[{label:'URLs',data:depthItems.map(function(d){return d.count;}),backgroundColor:'#014cd9',borderRadius:2}]
   },
   options:{
    plugins:{legend:{display:false}},
    scales:{y:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:11}}},x:{grid:{display:false},ticks:{color:'#6b7280',font:{size:11}}}}
   }
  });

  var topHints=(ov.hints||[]).slice(0,7);
  drawChart('chart-hints',{
   type:'bar',
   data:{
    labels:topHints.map(function(h){return h.code;}),
    datasets:[{
     label:'Affected URLs',
     data:topHints.map(function(h){return h.affectedCount??h.findingCount??0;}),
     backgroundColor:topHints.map(function(h){return h.severity==='error'?'#b91c1c':(h.severity==='warning'?'#b45309':'#014cd9');}),
     borderRadius:2
    }]
   },
   options:{
    indexAxis:'y',
    plugins:{legend:{display:false}},
    scales:{x:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:11}}},y:{grid:{display:false},ticks:{color:'#111111',font:{size:11}}}},
    onClick:function(_ev,els){
     if(els&&els[0]&&topHints[els[0].index]){
      state.tab='findings';
      state.findingCode=topHints[els[0].index].code;
      updateTabUi();
      loadFindings();
     }
    }
   }
  });

  var ttfbItems=Array.isArray(dist.ttfb)?dist.ttfb:[];
  drawChart('chart-ttfb',{
   type:'bar',
   data:{
    labels:ttfbItems.map(function(t){return t.label;}),
    datasets:[{label:'URLs',data:ttfbItems.map(function(t){return t.count;}),backgroundColor:['#157347','#014cd9','#b45309','#b91c1c'],borderRadius:2}]
   },
   options:{
    plugins:{legend:{display:false}},
    scales:{y:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:11}}},x:{grid:{display:false},ticks:{color:'#6b7280',font:{size:11}}}}
   }
  });
 }

 function renderKeywordsStudio(){
  var kpis=document.getElementById('kw-kpis');
  var chartsBox=document.getElementById('kw-charts');
  var clusterBox=document.getElementById('kw-clusters');
  var box=document.getElementById('kw-results');
  destroyCharts(['kw-intent-chart','kw-cluster-chart']);
  clear(kpis);
  clear(chartsBox);
  clear(clusterBox);
  clear(box);
  var d=state.kwData;
  document.getElementById('kw-copy-csv').disabled=!(d&&d.csv);
  if(!d||!d.keywords){
   kpis.className='kpis hidden';
   chartsBox.className='charts-grid hidden';
   return;
  }
  kpis.className='kpis';
  chartsBox.className='charts-grid';
  var sm=d.summary||{};
  [
   ['Keywords Found',sm.total||0],
   ['Questions',sm.questions||0],
   ['Commercial + Trans.',(sm.commercial||0)+(sm.transactional||0)],
   ['Long-Tail (4+ words)',sm.longTail||0],
   ['Cache Hits',sm.cacheHits||0]
  ].forEach(function(pair){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},pair[0]));
   c.appendChild(el('div',{className:'kpi-val'},String(pair[1])));
   kpis.appendChild(c);
  });

  chartsBox.appendChild(createChartCard('Search Intent Breakdown','kw-intent-chart',185));
  chartsBox.appendChild(createChartCard('Top Topic Clusters','kw-cluster-chart',185));
  drawChart('kw-intent-chart',{
   type:'doughnut',
   data:{
    labels:['Transactional','Commercial','Informational','Navigational'],
    datasets:[{
     data:[sm.transactional||0,sm.commercial||0,sm.informational||0,sm.navigational||0],
     backgroundColor:['#157347','#014cd9','#b45309','#94a3b8'],
     borderColor:'#ffffff',
     borderWidth:2
    }]
   },
   options:{cutout:'58%',plugins:{legend:{position:'right',labels:{boxWidth:11,font:{size:11}}}}}
  });
  var topClusters=(d.clusters||[]).slice(0,8);
  drawChart('kw-cluster-chart',{
   type:'bar',
   data:{
    labels:topClusters.map(function(c){return c.term;}),
    datasets:[{label:'Keywords',data:topClusters.map(function(c){return c.count;}),backgroundColor:'#014cd9',borderRadius:2}]
   },
   options:{
    indexAxis:'y',
    plugins:{legend:{display:false}},
    scales:{x:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:11}}},y:{grid:{display:false},ticks:{color:'#111111',font:{size:11}}}}
   }
  });

  if(Array.isArray(d.clusters)&&d.clusters.length>0){
   var allBtn=el('button',{type:'button',className:'chip-btn'+(state.kwCluster==='all'?' active':'')},'All clusters ('+(sm.total||0)+')');
   allBtn.addEventListener('click',function(){state.kwCluster='all';renderKeywordsStudio();});
   clusterBox.appendChild(allBtn);
   d.clusters.forEach(function(cl){
    var b=el('button',{type:'button',className:'chip-btn'+(state.kwCluster===cl.term?' active':'')},cl.term+' ('+cl.count+')');
    b.addEventListener('click',function(){state.kwCluster=cl.term;renderKeywordsStudio();});
    clusterBox.appendChild(b);
   });
  }

  var q=String(state.kwFilter||'').toLowerCase().trim();
  var filtered=d.keywords.filter(function(k){
   if(state.kwIntent!=='all'&&k.intent!==state.kwIntent)return false;
   if(state.kwCluster!=='all'&&k.cluster!==state.kwCluster)return false;
   if(q&&k.keyword.toLowerCase().indexOf(q)<0&&k.cluster.toLowerCase().indexOf(q)<0)return false;
   return true;
  });

  var intentCls={transactional:'b-ok',commercial:'b-info',informational:'b-warn',navigational:'b-info'};
  var rows=filtered.slice(0,250).map(function(k){
   var useBtn=el('button',{type:'button'},'Use in Brief');
   useBtn.addEventListener('click',function(){
    document.getElementById('br-query').value=k.keyword;
    state.tab='brief';
    updateTabUi();
    loadActiveTab();
   });
   return [
    k.keyword,
    el('span',{className:'badge '+(intentCls[k.intent]||'b-info')},k.intent),
    k.cluster,
    String(k.wordCount),
    k.isQuestion?'Question':'-',
    k.modifier,
    useBtn
   ];
  });
  box.appendChild(buildTable(['Keyword','Intent','Cluster','Words','Type','Source','Action'],rows));
 }

 function renderBriefStudio(){
  var kpis=document.getElementById('br-kpis');
  var box=document.getElementById('br-results');
  destroyCharts(['br-words-chart']);
  clear(kpis);
  clear(box);
  var d=state.brData;
  if(!d){
   kpis.className='kpis hidden';
   return;
  }
  if(!d.ok){
   kpis.className='kpis hidden';
   box.appendChild(el('div',{className:'panel-box'},d.error||'Unable to analyze competitor URLs.'));
   return;
  }
  var sm=d.summary||{};
  kpis.className='kpis';
  [
   ['Competitors Fetched',String(sm.competitorsFetched||0)+' / '+String(sm.competitorsTotal||0)],
   ['Median Words',sm.medianWords!==null&&sm.medianWords!==undefined?String(sm.medianWords):'-'],
   ['Median H2 Sections',sm.medianH2Count!==null&&sm.medianH2Count!==undefined?String(sm.medianH2Count):'-'],
   ['Missing / Gap Flags',String((d.targetGaps||[]).length)],
   ['Brief Terms',String((d.topTerms||[]).length)]
  ].forEach(function(pair){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},pair[0]));
   c.appendChild(el('div',{className:'kpi-val'},pair[1]));
   kpis.appendChild(c);
  });

  var split=el('div',{className:'split-tools'});
  var compPanel=el('div',{className:'panel-box'});
  compPanel.appendChild(el('h3',null,'Competitor Matrix'));
  var compRows=(d.competitors||[]).map(function(c){
   var feat=[];
   if(c.hasTable)feat.push('Table');
   if(c.hasFaq)feat.push('FAQ');
   if(c.hasPricing)feat.push('Pricing');
   return [
    '#'+String(c.position||c.sourceIndex||'-'),
    makeLink(c.url,c.url),
    String(c.wordCount??'-'),
    String(c.h2Count??'-'),
    feat.length?feat.join(', '):'-',
    Array.isArray(c.schemaTypes)&&c.schemaTypes.length?c.schemaTypes.slice(0,3).join(', '):'none'
   ];
  });
  compPanel.appendChild(buildTable(['#','URL','Words','H2','Formats','JSON-LD'],compRows));
  split.appendChild(compPanel);

  var gapPanel=el('div',{className:'panel-box'});
  gapPanel.appendChild(el('h3',null,'SERP Terms & Target Gaps'));
  if(Array.isArray(d.targetGaps)&&d.targetGaps.length>0){
   var gapRows=d.targetGaps.map(function(g){
    return [sevBadge(g.severity||'info'),g.code,g.message];
   });
   gapPanel.appendChild(buildTable(['Severity','Gap','Finding'],gapRows));
  }else if(Array.isArray(d.topTerms)&&d.topTerms.length>0){
   var termRows=d.topTerms.slice(0,12).map(function(t){
    return [t.term,String(t.competitorCount??t.count??'-')];
   });
   gapPanel.appendChild(buildTable(['Shared SERP Term','Competitor Pages'],termRows));
  }else{
   gapPanel.appendChild(el('p',{className:'muted'},'No shared gaps found.'));
  }
  split.appendChild(gapPanel);

  var wcLabels=[];
  var wcValues=[];
  var wcColors=[];
  if(d.target&&typeof d.target.wordCount==='number'){
   wcLabels.push('YOUR TARGET');
   wcValues.push(d.target.wordCount);
   wcColors.push('#014cd9');
  }
  (d.competitors||[]).forEach(function(c,i){
   var label='#'+String(c.position||i+1);
   try{label+=' '+new URL(c.url).hostname.replace(/^www\./,'');}catch(_e){}
   wcLabels.push(label);
   wcValues.push(c.wordCount||0);
   wcColors.push('#94a3b8');
  });
  if(wcLabels.length>0){
   var wcCard=createChartCard('Word Count Benchmark: Target vs Competitors','br-words-chart',180);
   wcCard.style.marginBottom='12px';
   box.appendChild(wcCard);
   drawChart('br-words-chart',{
    type:'bar',
    data:{labels:wcLabels,datasets:[{label:'Visible Words',data:wcValues,backgroundColor:wcColors,borderRadius:2}]},
    options:{
     indexAxis:'y',
     plugins:{legend:{display:false}},
     scales:{x:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{color:'#6b7280',font:{size:11}}},y:{grid:{display:false},ticks:{color:'#111111',font:{size:11}}}}
    }
   });
  }
  box.appendChild(split);

  var mdPanel=el('div',{className:'panel-box'});
  var mdHead=el('div',{className:'patch-head'});
  mdHead.appendChild(el('h3',{style:'margin:0'},'Generated Markdown Content Brief'));
  var mdActs=el('div',{style:'display:flex;gap:6px'});
  var copyMdBtn=el('button',{type:'button',className:'primary'},'Copy Markdown Brief');
  copyMdBtn.addEventListener('click',function(){
   navigator.clipboard.writeText(d.briefMarkdown||'').then(function(){
    copyMdBtn.textContent='Copied!';
    setTimeout(function(){copyMdBtn.textContent='Copy Markdown Brief';},1500);
   }).catch(function(){});
  });
  var dlMdBtn=el('button',{type:'button'},'Download .md');
  dlMdBtn.addEventListener('click',function(){
   var blob=new Blob([d.briefMarkdown||''],{type:'text/markdown;charset=utf-8'});
   var a=document.createElement('a');
   a.href=URL.createObjectURL(blob);
   a.download='content-brief.md';
   a.click();
   setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
  });
  mdActs.appendChild(copyMdBtn);
  mdActs.appendChild(dlMdBtn);
  mdHead.appendChild(mdActs);
  mdPanel.appendChild(mdHead);
  mdPanel.appendChild(el('pre',{className:'patch-pre'},d.briefMarkdown||''));
  box.appendChild(mdPanel);
 }

 function renderRedirectsStudio(){
  var kpis=document.getElementById('rd-kpis');
  var box=document.getElementById('rd-results');
  destroyCharts(['rd-health-chart']);
  clear(kpis);
  clear(box);
  var d=state.rdData;
  document.getElementById('rd-copy-csv').disabled=!(d&&d.csv);
  document.getElementById('rd-copy-rules').disabled=!(d&&d.fixRulesText);
  if(!d){
   kpis.className='kpis hidden';
   return;
  }
  kpis.className='kpis';
  var sm=d.summary||{};
  [
   ['URLs Traced',sm.totalUrls||0],
   ['Clean 2xx',sm.tracedOk||0],
   ['Multi-Hop Chains',sm.chains||0],
   ['302 Temporary',sm.temporaryRedirects||0],
   ['Loops / Errors',(sm.loops||0)+(sm.errors||0)+(sm.brokenTargets||0)],
   ['Rules Generated',sm.generatedRules||0]
  ].forEach(function(pair){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},pair[0]));
   c.appendChild(el('div',{className:'kpi-val'},String(pair[1])));
   kpis.appendChild(c);
  });

  var rdChartCard=createChartCard('Redirect Chain Health Breakdown','rd-health-chart',165);
  rdChartCard.style.marginBottom='12px';
  box.appendChild(rdChartCard);
  drawChart('rd-health-chart',{
   type:'bar',
   data:{
    labels:['Clean 2xx','Multi-Hop Chains','302 Temporary','Broken 4xx/5xx','Loops / Blocked'],
    datasets:[{
     label:'URLs',
     data:[sm.tracedOk||0,sm.chains||0,sm.temporaryRedirects||0,sm.brokenTargets||0,(sm.loops||0)+(sm.errors||0)],
     backgroundColor:['#157347','#014cd9','#b45309','#b91c1c','#7f1d1d'],
     borderRadius:2
    }]
   },
   options:{
    plugins:{legend:{display:false}},
    scales:{y:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:11}}},x:{grid:{display:false},ticks:{color:'#111111',font:{size:11}}}}
   }
  });

  var rows=(d.rows||[]).map(function(r){
   var stBadge=r.error?el('span',{className:'badge b-err'},'ERR'):(r.finalStatus?statusBadge(r.finalStatus):el('span',{className:'badge b-err'},'ERR'));
   var targetNode=r.error?el('span',{style:'color:var(--err);font-size:12px'},r.error):(r.finalUrl?makeLink(r.finalUrl,r.finalUrl):'-');
   return [
    r.startUrl,
    r.chainText,
    stBadge,
    targetNode,
    String(r.totalTtfbMs??0)+' ms'
   ];
  });
  box.appendChild(buildTable(['Start URL','Chain','Final','Final Target','TTFB'],rows));

  var rulePanel=el('div',{className:'panel-box',style:'margin-top:12px'});
  rulePanel.appendChild(el('h3',null,'Generated Server Collapse Rules ('+String(d.planFormat||'nginx')+')'));
  rulePanel.appendChild(el('pre',{className:'patch-pre',id:'rd-fix-rules'},d.fixRulesText||''));
  box.appendChild(rulePanel);
 }

 async function loadApiCatalog(){
  var box=document.getElementById('api-catalog-box');
  if(!box)return;
  clear(box);
  if(!state.apiCatalog){
   state.apiCatalog=await apiGet('/api/studio/catalog');
  }
  var eps=(state.apiCatalog&&state.apiCatalog.endpoints)||[];
  eps.forEach(function(ep){
   var card=el('div',{className:'patch-card'});
   var head=el('div',{className:'patch-head'});
   var titleWrap=el('div',{style:'display:flex;gap:8px;align-items:center;flex-wrap:wrap'});
   titleWrap.appendChild(el('span',{className:ep.method==='POST'?'badge b-info':'badge b-ok'},ep.method));
   titleWrap.appendChild(el('code',{style:'font-weight:700'},ep.path));
   titleWrap.appendChild(el('span',null,ep.title));
   var copyBtn=el('button',{type:'button'},'Copy curl');
   copyBtn.addEventListener('click',function(){
    navigator.clipboard.writeText(ep.curl).then(function(){
     copyBtn.textContent='Copied!';
     setTimeout(function(){copyBtn.textContent='Copy curl';},1500);
    }).catch(function(){});
   });
   head.appendChild(titleWrap);
   head.appendChild(copyBtn);
   card.appendChild(head);
   card.appendChild(el('p',{className:'muted',style:'margin:0 0 8px;font-size:12px'},ep.description));
   card.appendChild(el('pre',{className:'patch-pre'},ep.curl));
   box.appendChild(card);
  });
 }

 async function loadActiveTab(){
  if(state.tab==='dashboard')renderDashboardCharts();
  else if(state.tab==='pages')await loadPages();
  else if(state.tab==='graph')await loadGraph();
  else if(state.tab==='findings')await loadFindings();
  else if(state.tab==='geo')await loadGeo();
  else if(state.tab==='architecture')await loadArchitecture();
  else if(state.tab==='watch')await loadWatch();
  else if(state.tab==='diff')await runDiff();
  else if(state.tab==='patches')await loadPatches();
  else if(state.tab==='api')await loadApiCatalog();
 }

 async function loadOverview(){
  if(!state.snapshotId){
   state.overview=null;
   renderExecStrip();
   renderSlices();
   renderKpis();
   if(state.tab==='dashboard')renderDashboardCharts();
   return;
  }
  state.overview=await apiGet('/api/snapshots/'+state.snapshotId+'/overview');
  renderExecStrip();
  renderSlices();
  renderKpis();
  if(state.tab==='dashboard')renderDashboardCharts();
 }

 function populateSnapshotSelectors(selectNewest){
  var sel=document.getElementById('snapshot-select');
  var diffBefore=document.getElementById('diff-before');
  var diffAfter=document.getElementById('diff-after');
  [sel,diffBefore,diffAfter].forEach(clear);
  var visible=state.projectOrigin==='all'
   ?state.snapshots
   :state.snapshots.filter(function(s){return s.origin===state.projectOrigin;});
  visible.forEach(function(s){
   var label='#'+s.id+' — '+s.origin+' ('+s.crawled_pages+' URLs)';
   sel.appendChild(el('option',{value:String(s.id)},label));
   diffBefore.appendChild(el('option',{value:String(s.id)},label));
   diffAfter.appendChild(el('option',{value:String(s.id)},label));
  });
  if(visible.length>0){
   if(selectNewest||!state.snapshotId||!visible.some(function(s){return s.id===state.snapshotId;})){
    state.snapshotId=visible[0].id;
   }
   sel.value=String(state.snapshotId);
   if(visible.length>=2){
    diffBefore.value=String(visible[1].id);
    diffAfter.value=String(visible[0].id);
   }
  }else{
   state.snapshotId=null;
  }
 }

 async function refreshSnapshots(selectNewest){
  var results=await Promise.all([apiGet('/api/snapshots'),apiGet('/api/projects')]);
  state.snapshots=results[0].snapshots||[];
  state.projects=results[1].projects||[];
  var projSel=document.getElementById('project-select');
  if(projSel){
   clear(projSel);
   projSel.appendChild(el('option',{value:'all'},'All Projects ('+state.projects.length+')'));
   state.projects.forEach(function(p){
    projSel.appendChild(el('option',{value:p.origin},p.origin+' ('+p.snapshotCount+')'));
   });
   if(state.projectOrigin!=='all'&&!state.projects.some(function(p){return p.origin===state.projectOrigin;})){
    state.projectOrigin='all';
   }
   projSel.value=state.projectOrigin;
  }
  populateSnapshotSelectors(selectNewest);
  await loadOverview();
  await loadActiveTab();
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
  es.addEventListener('watch_run',function(){
   if(state.tab==='watch')loadWatch();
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
  document.getElementById('project-select').addEventListener('change',async function(e){
   state.projectOrigin=e.target.value||'all';
   populateSnapshotSelectors(true);
   state.offset=0;
   state.selectedUrl=null;
   await loadOverview();
   await loadActiveTab();
   await loadInspector(null);
  });
  document.getElementById('snapshot-select').addEventListener('change',async function(e){
   state.snapshotId=Number(e.target.value);
   state.offset=0;
   state.selectedUrl=null;
   await loadOverview();
   await loadActiveTab();
   await loadInspector(null);
  });
  document.getElementById('refresh-btn').addEventListener('click',function(){refreshSnapshots(false);});
  ['csv','html','sarif'].forEach(function(fmt){
   document.getElementById('export-'+fmt).addEventListener('click',function(){
    if(!state.snapshotId)return;
    window.location.href='/api/snapshots/'+state.snapshotId+'/export?format='+fmt;
   });
  });
  var buildReportUrl=function(download){
   if(!state.snapshotId)return null;
   var qs=new URLSearchParams();
   var c=document.getElementById('report-client').value.trim();
   var a=document.getElementById('report-agency').value.trim();
   var p=document.getElementById('report-prepared').value.trim();
   if(c)qs.set('client',c);
   if(a)qs.set('agency',a);
   if(p)qs.set('preparedFor',p);
   if(download)qs.set('download','1');
   return '/api/snapshots/'+state.snapshotId+'/report?'+qs.toString();
  };
  document.getElementById('open-report-btn').addEventListener('click',function(){
   var bar=document.getElementById('report-bar');
   bar.className=bar.className.indexOf('hidden')>=0?'report-bar':'report-bar hidden';
  });
  document.getElementById('report-close-btn').addEventListener('click',function(){
   document.getElementById('report-bar').className='report-bar hidden';
  });
  document.getElementById('report-preview-btn').addEventListener('click',function(){
   var u=buildReportUrl(false);
   if(u)window.open(u,'_blank','noopener,noreferrer');
  });
  document.getElementById('report-download-btn').addEventListener('click',function(){
   var u=buildReportUrl(true);
   if(u)window.location.href=u;
  });
  document.querySelectorAll('.tab-btn').forEach(function(btn){
   btn.addEventListener('click',function(){
    state.tab=btn.getAttribute('data-tab');
    updateTabUi();
    renderSlices();
    loadActiveTab();
   });
  });
  document.querySelectorAll('[data-view-jump]').forEach(function(btn){
   btn.addEventListener('click',function(){
    state.tab=btn.getAttribute('data-view-jump');
    updateTabUi();
    renderSlices();
    loadActiveTab();
   });
  });
  document.getElementById('log-file').addEventListener('change',async function(e){
   var file=e.target.files&&e.target.files[0];
   if(file)document.getElementById('log-input').value=await file.text();
  });
  document.getElementById('log-sample-btn').addEventListener('click',function(){
   document.getElementById('log-input').value=[
    '66.249.66.1 - - [30/Nov/2026:12:00:01 +0000] "GET / HTTP/1.1" 200 18420 "-" "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"',
    '23.98.142.10 - - [30/Nov/2026:12:00:03 +0000] "GET /llms.txt HTTP/1.1" 200 1420 "-" "Mozilla/5.0 AppleWebKit/537.36; compatible; OAI-SearchBot/1.0"',
    '34.210.11.4 - - [30/Nov/2026:12:00:05 +0000] "GET /about?utm_source=test HTTP/1.1" 301 512 "-" "Mozilla/5.0 AppleWebKit/537.36; compatible; GPTBot/1.0"',
    '44.22.10.9 - - [30/Nov/2026:12:00:08 +0000] "GET /missing-page HTTP/1.1" 404 920 "-" "Mozilla/5.0 (compatible; PerplexityBot/1.0)"',
    '52.14.88.2 - - [30/Nov/2026:12:00:10 +0000] "GET /api/error HTTP/1.1" 500 320 "-" "Mozilla/5.0 AppleWebKit/537.36; compatible; ClaudeBot/1.0"'
   ].join('\\n');
  });
  document.getElementById('log-run-btn').addEventListener('click',async function(){
   var box=document.getElementById('log-results');
   clear(box);
   try{
    var rawLog=document.getElementById('log-input').value;
    var format=document.getElementById('log-format').value;
    var res=await apiMutate('POST','/api/tools/access-logs',{rawLog:rawLog,format:format,...(state.snapshotId?{snapshotId:state.snapshotId}:{})});
    renderLogResults(res);
   }catch(err){
    box.appendChild(el('div',{className:'b-err',style:'padding:8px;border-radius:6px'},err.message));
   }
  });
  document.getElementById('gsc-file').addEventListener('change',async function(e){
   var file=e.target.files&&e.target.files[0];
   if(file)document.getElementById('gsc-input').value=await file.text();
  });
  document.getElementById('gsc-sample-btn').addEventListener('click',function(){
   document.getElementById('gsc-input').value=[
    'Query,Page,Clicks,Impressions,Position',
    'technical seo audit,https://example.com/seo,14,1200,6.2',
    'technical seo audit,https://example.com/blog/seo,8,650,9.4',
    'llms txt validator,https://example.com/tools/llms,5,840,7.8',
    'core web vitals guide,https://example.com/cwv,2,500,11.5'
   ].join('\\n');
  });
  document.getElementById('gsc-run-btn').addEventListener('click',async function(){
   var box=document.getElementById('gsc-results');
   clear(box);
   try{
    var csvText=document.getElementById('gsc-input').value;
    var source=document.getElementById('gsc-source').value;
    var minImpressions=Number(document.getElementById('gsc-min-impr').value)||50;
    var res=await apiMutate('POST','/api/tools/webmaster-csv',{csvText:csvText,source:source,minImpressions:minImpressions});
    renderGscResults(res);
   }catch(err){
    box.appendChild(el('div',{className:'b-err',style:'padding:8px;border-radius:6px'},err.message));
   }
  });
  document.getElementById('watch-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msgBox=document.getElementById('watch-msg');
   try{
    var origin=document.getElementById('watch-origin').value.trim();
    var name=document.getElementById('watch-name').value.trim();
    var routes=document.getElementById('watch-routes').value.split(/[\\r\\n,]+/).map(function(s){return s.trim();}).filter(Boolean);
    var out=await apiMutate('POST','/api/watch/monitors',{
     ...(name?{name:name}:{}),
     origin:origin,
     routes:routes.length?routes:['/'],
     intervalMinutes:Number(document.getElementById('watch-interval').value)||60,
     checkRobots:document.getElementById('watch-robots').checked,
     checkLlmsTxt:document.getElementById('watch-llms').checked,
     maxTtfbMs:Number(document.getElementById('watch-max-ttfb').value)||2000,
     alertChannel:document.getElementById('watch-alert-channel').value,
     alertTarget:document.getElementById('watch-alert-target').value.trim()
    });
    state.selectedMonitorId=out.monitor.id;
    msgBox.textContent='Monitor #'+out.monitor.id+' created for '+out.monitor.origin+'.';
    document.getElementById('watch-name').value='';
    await loadWatch();
   }catch(err){
    msgBox.textContent=err.message;
   }
  });
  document.getElementById('graph-layout').addEventListener('change',function(e){
   state.graphLayout=e.target.value;
   state.graphTransform={zoom:1,panX:0,panY:0};
   loadGraph();
  });
  document.getElementById('graph-color').addEventListener('change',function(e){
   state.graphColor=e.target.value;
   drawGraph();
  });
  document.getElementById('graph-max-nodes').addEventListener('change',function(e){
   state.graphMaxNodes=Number(e.target.value)||350;
   loadGraph();
  });
  document.getElementById('graph-zoom-in').addEventListener('click',function(){
   state.graphTransform.zoom=Math.min(5,Number((state.graphTransform.zoom*1.25).toFixed(3)));
   drawGraph();
  });
  document.getElementById('graph-zoom-out').addEventListener('click',function(){
   state.graphTransform.zoom=Math.max(0.35,Number((state.graphTransform.zoom/1.25).toFixed(3)));
   drawGraph();
  });
  document.getElementById('graph-reset').addEventListener('click',function(){
   state.graphTransform={zoom:1,panX:0,panY:0};
   drawGraph();
  });
  document.getElementById('graph-export-png').addEventListener('click',exportGraphPng);
  var graphCanvas=document.getElementById('site-graph-canvas');
  var graphTooltip=document.getElementById('graph-tooltip');
  var dragOrigin=null;
  var dragMoved=false;
  graphCanvas.addEventListener('mousedown',function(e){
   dragOrigin={x:e.clientX,y:e.clientY,panX:state.graphTransform.panX,panY:state.graphTransform.panY};
   dragMoved=false;
   state.graphDragging=true;
   graphCanvas.classList.add('dragging');
  });
  window.addEventListener('mouseup',function(){
   if(!state.graphDragging)return;
   state.graphDragging=false;
   graphCanvas.classList.remove('dragging');
  });
  graphCanvas.addEventListener('mousemove',function(e){
   var rect=graphCanvas.getBoundingClientRect();
   var sx=e.clientX-rect.left;
   var sy=e.clientY-rect.top;
   if(state.graphDragging&&dragOrigin){
    var dx=e.clientX-dragOrigin.x;
    var dy=e.clientY-dragOrigin.y;
    if(Math.abs(dx)>3||Math.abs(dy)>3)dragMoved=true;
    state.graphTransform.panX=dragOrigin.panX+dx;
    state.graphTransform.panY=dragOrigin.panY+dy;
    drawGraph();
    return;
   }
   var hit=findNodeAt(sx,sy,graphCanvas);
   var nextHover=hit?hit.url:null;
   if(nextHover!==state.graphHoverUrl){
    state.graphHoverUrl=nextHover;
    drawGraph();
   }
   if(hit){
    var sz=getCanvasLogicalSize(graphCanvas);
    graphTooltip.className='graph-tooltip';
    graphTooltip.style.left=Math.min(Math.max(8,sx+12),Math.max(8,sz.width-260))+'px';
    graphTooltip.style.top=Math.max(8,sy-10)+'px';
    clear(graphTooltip);
    graphTooltip.appendChild(el('div',{style:'font-weight:600'},hit.pathLabel));
    graphTooltip.appendChild(el('div',null,'HTTP '+hit.status+' | Depth '+hit.effectiveDepth+' | PR '+hit.pageRank.toFixed(4)));
    graphTooltip.appendChild(el('div',null,'Inlinks: '+hit.incomingCount+' | Outlinks: '+hit.outgoingCount+(hit.isOrphan?' | ORPHAN':'')));
   }else{
    graphTooltip.className='graph-tooltip hidden';
   }
  });
  window.addEventListener('resize',function(){
   if(state.tab==='graph')drawGraph();
  });
  graphCanvas.addEventListener('mouseleave',function(){
   graphTooltip.className='graph-tooltip hidden';
   if(state.graphHoverUrl!==null){
    state.graphHoverUrl=null;
    drawGraph();
   }
  });
  graphCanvas.addEventListener('click',function(e){
   if(dragMoved)return;
   var rect=graphCanvas.getBoundingClientRect();
   var hit=findNodeAt(e.clientX-rect.left,e.clientY-rect.top,graphCanvas);
   if(hit){
    state.selectedUrl=hit.url;
    drawGraph();
    loadInspector(hit.url);
   }
  });
  graphCanvas.addEventListener('wheel',function(e){
   e.preventDefault();
   var factor=e.deltaY<0?1.12:0.89;
   state.graphTransform.zoom=Math.max(0.35,Math.min(5,Number((state.graphTransform.zoom*factor).toFixed(3))));
   drawGraph();
  },{passive:false});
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
  document.getElementById('findings-clear-code').addEventListener('click',function(){state.findingCode='';loadFindings();});
  document.getElementById('findings-search').addEventListener('input',function(e){
   clearTimeout(searchTimer);
   searchTimer=setTimeout(function(){state.findingSearch=e.target.value;loadFindings();},180);
  });
  document.getElementById('diff-run').addEventListener('click',runDiff);
  document.getElementById('kw-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('kw-msg');
   var btn=document.getElementById('kw-run-btn');
   btn.disabled=true;
   msg.textContent='Querying autocomplete suggestions...';
   try{
    var res=await apiMutate('POST','/api/studio/keywords',{
     seed:document.getElementById('kw-seed').value.trim(),
     provider:document.getElementById('kw-provider').value,
     locale:document.getElementById('kw-locale').value,
     mode:document.getElementById('kw-mode').value,
     maxRequests:Number(document.getElementById('kw-max-req').value)||20,
     useCache:true
    });
    state.kwData=res;
    state.kwCluster='all';
    msg.textContent='Found '+res.summary.total+' keywords across '+res.summary.clustersCount+' clusters (cache hits: '+res.summary.cacheHits+').';
    renderKeywordsStudio();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('kw-intent-filter').addEventListener('change',function(e){
   state.kwIntent=e.target.value;
   renderKeywordsStudio();
  });
  document.getElementById('kw-filter').addEventListener('input',function(e){
   state.kwFilter=e.target.value;
   renderKeywordsStudio();
  });
  document.getElementById('kw-copy-csv').addEventListener('click',function(){
   if(state.kwData&&state.kwData.csv){
    navigator.clipboard.writeText(state.kwData.csv).then(function(){
     document.getElementById('kw-msg').textContent='Keyword CSV copied to clipboard.';
    }).catch(function(){});
   }
  });
  document.getElementById('kw-send-brief').addEventListener('click',function(){
   var seedVal=document.getElementById('kw-seed').value.trim();
   if(seedVal)document.getElementById('br-query').value=seedVal;
   state.tab='brief';
   updateTabUi();
   loadActiveTab();
  });
  document.getElementById('br-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('br-msg');
   var btn=document.getElementById('br-run-btn');
   var urls=document.getElementById('br-competitors').value.split(/[\\r\\n]+/).map(function(s){return s.trim();}).filter(Boolean);
   if(urls.length===0){
    msg.textContent='Enter at least 1 competitor URL.';
    return;
   }
   btn.disabled=true;
   msg.textContent='Fetching competitor pages and building Content Brief...';
   try{
    var res=await apiMutate('POST','/api/studio/competitor-gap',{
     primaryQuery:document.getElementById('br-query').value.trim(),
     targetUrl:document.getElementById('br-target-url').value.trim(),
     competitorUrls:urls,
     locale:document.getElementById('br-locale').value
    });
    state.brData=res;
    msg.textContent=res.ok?'Analyzed '+res.summary.competitorsFetched+' competitors and generated Content Brief.':'Unable to fetch readable competitor HTML.';
    renderBriefStudio();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('rd-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('rd-msg');
   var btn=document.getElementById('rd-run-btn');
   var urls=document.getElementById('rd-urls').value.split(/[\\r\\n]+/).map(function(s){return s.trim();}).filter(Boolean);
   if(urls.length===0){
    msg.textContent='Enter at least 1 URL to trace.';
    return;
   }
   btn.disabled=true;
   msg.textContent='Tracing redirects hop-by-hop...';
   try{
    var res=await apiMutate('POST','/api/studio/redirects',{
     urls:urls,
     planFormat:document.getElementById('rd-format').value,
     planStatus:Number(document.getElementById('rd-status').value)||301
    });
    state.rdData=res;
    msg.textContent='Traced '+res.summary.totalUrls+' URLs: '+res.summary.chains+' multi-hop chains, '+res.summary.temporaryRedirects+' temporary 302s, '+res.summary.generatedRules+' rules generated.';
    renderRedirectsStudio();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('rd-copy-csv').addEventListener('click',function(){
   if(state.rdData&&state.rdData.csv){
    navigator.clipboard.writeText(state.rdData.csv).then(function(){
     document.getElementById('rd-msg').textContent='Redirect trace CSV copied to clipboard.';
    }).catch(function(){});
   }
  });
  document.getElementById('rd-copy-rules').addEventListener('click',function(){
   if(state.rdData&&state.rdData.fixRulesText){
    navigator.clipboard.writeText(state.rdData.fixRulesText).then(function(){
     document.getElementById('rd-msg').textContent='Redirect server rules copied to clipboard.';
    }).catch(function(){});
   }
  });
  document.getElementById('audit-form').addEventListener('submit',async function(e){
   e.preventDefault();
   if(!state.meta.allowNetwork)return;
   try{
    document.getElementById('audit-submit').disabled=true;
    showProgress('Starting crawl...',false);
    await apiMutate('POST','/api/audit/start',{
     startUrl:document.getElementById('audit-url').value.trim(),
     maxPages:Number(document.getElementById('audit-max-pages').value)||100,
     checkOutlinks:document.getElementById('audit-outlinks').checked,
     renderJs:document.getElementById('audit-render-js').checked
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
