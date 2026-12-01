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
.shell{display:grid;grid-template-columns:210px minmax(0,1fr);min-height:calc(100vh - 96px)}
.shell.inspector-open{grid-template-columns:210px minmax(0,1fr) 360px}
.sidebar{background:var(--bg);border-right:1px solid var(--border);padding:12px 10px}
.sidebar h2{font-size:10.5px;text-transform:uppercase;letter-spacing:0.06em;color:var(--muted);margin:14px 8px 5px}
.sidebar h2:first-child{margin-top:2px}
.nav-item{width:100%;display:flex;justify-content:space-between;align-items:center;text-align:left;padding:6px 8px;border:0;border-radius:3px;background:transparent;color:#4b5563;font-size:12.5px;font-weight:400;margin-bottom:1px}
.nav-item:hover:not(:disabled){background:var(--hover-nav);color:var(--ink)}
.nav-item.active,button.nav-item.active:hover:not(:disabled){background:var(--active-nav);color:var(--ink);font-weight:600}
.nav-count{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
.main{padding:16px 20px;overflow:auto;background:#f6f8fa}
.inspector{background:var(--bg);border-left:1px solid var(--border);padding:14px 16px;overflow:auto}
.inspector-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
.inspector-head h3{margin:0}
.tabs{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap;align-items:center;justify-content:space-between;border-bottom:1px solid var(--border)}
.tab-group{display:flex;gap:2px;flex-wrap:wrap}
.tab-btn{border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--muted);padding:7px 8px;font-size:12px;font-weight:500;margin-bottom:-1px;white-space:nowrap}
.tab-btn:hover:not(:disabled){background:transparent;color:var(--ink)}
.tab-btn[aria-selected="true"],button.tab-btn[aria-selected="true"]:hover:not(:disabled){background:transparent;color:var(--ink);border-bottom-color:var(--accent);font-weight:600}
.kpis{display:flex;flex-wrap:wrap;gap:14px 28px;padding:4px 0 12px;margin-bottom:12px;border-bottom:1px solid var(--border)}
.kpi{background:transparent;border:0;padding:0;min-width:84px}
.kpi-label{font-size:11px;color:var(--muted)}
.kpi-val{font-size:18px;font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums;color:var(--ink);line-height:1.2}
.kpi-sub{font-size:11px;color:var(--muted);margin-top:2px;font-variant-numeric:tabular-nums}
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
.ah-card{background:#fff;border:1px solid #ebedf0;border-radius:8px;padding:14px 16px;margin-bottom:14px}
.ah-card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap}
.ah-brand{display:flex;align-items:center;gap:10px}
.ah-icon{width:34px;height:34px;border-radius:6px;background:#eef4ff;border:1px solid #dbe7fe;color:#014cd9;font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ah-title{font-size:15px;font-weight:700;color:#111827;line-height:1.2}
.ah-origin{font-size:12px;color:#6b7280}
.ah-actions{display:flex;gap:6px;flex-wrap:wrap}
.ah-btn{font-size:11.5px;padding:4px 9px;background:#fff;border:1px solid #d1d5db;border-radius:4px;color:#374151}
.ah-btn:hover:not(:disabled){background:#f7f8fa}
.ah-grid{display:grid;grid-template-columns:135px 120px repeat(3,minmax(0,1fr)) 175px;border-top:1px solid #f0f2f5;padding-top:12px}
.ah-col{padding:0 12px;border-right:1px solid #f0f2f5;min-width:0}
.ah-col:first-child{padding-left:0}
.ah-col:last-child{padding-right:0;border-right:0}
.ah-col-lbl{font-size:11.5px;color:#6b7280;margin-bottom:4px;white-space:nowrap}
.ah-score-row{display:flex;align-items:center;gap:8px;margin-bottom:8px}
.ah-score-pill{display:inline-flex;align-items:center;justify-content:center;min-width:42px;height:30px;padding:0 8px;border-radius:5px;color:#fff;font-size:17px;font-weight:700;font-variant-numeric:tabular-nums}
.ah-score-pill.good{background:#1a9c5a}
.ah-score-pill.mid{background:#d97706}
.ah-score-pill.low{background:#dc2626}
.ah-score-pill.na{background:#9ca3af}
.ah-stat-row{display:flex;align-items:baseline;gap:6px;margin-bottom:4px;flex-wrap:wrap}
.ah-stat-big{font-size:20px;font-weight:700;color:#111827;font-variant-numeric:tabular-nums;line-height:1.15}
.ah-delta{font-size:11.5px;font-weight:600;font-variant-numeric:tabular-nums}
.ah-delta.pos{color:#15803d}
.ah-delta.neg{color:#dc2626}
.ah-delta.flat{color:#6b7280}
.ah-spark-row{display:flex;align-items:center;gap:6px;margin-top:4px}
.ah-spark-box{position:relative;flex:1;height:48px;min-width:0}
.ah-spark-axis{display:flex;flex-direction:column;justify-content:space-between;height:48px;font-size:10.5px;color:#9ca3af;text-align:right;font-variant-numeric:tabular-nums;flex-shrink:0}
.ah-mini-rows{display:flex;flex-direction:column;gap:3px;margin-top:6px;font-size:11.5px}
.ah-mini-row{display:flex;justify-content:space-between;align-items:center;gap:6px;font-variant-numeric:tabular-nums}
.ah-mini-k{color:#6b7280}
.ah-mini-v{color:#111827;font-weight:500}
.sr-top-grid{display:grid;grid-template-columns:1fr 1.55fr;gap:12px;margin-bottom:14px}
.sr-card{background:#fff;border:1px solid #ebedf0;border-radius:8px;padding:14px 16px;min-width:0}
.sr-tag{display:inline-block;padding:2px 8px;border-radius:4px;font-size:11.5px;font-weight:600;margin-bottom:10px}
.sr-tag-ai{background:#f3e8ff;color:#7c3aed}
.sr-tag-seo{background:#e0f2fe;color:#0284c7}
.sr-ai-body{display:grid;grid-template-columns:130px minmax(0,1fr);gap:14px;align-items:center}
.sr-gauge-wrap{position:relative;width:120px;height:78px;margin:0 auto}
.sr-gauge-val{position:absolute;left:0;right:0;bottom:4px;text-align:center;font-size:22px;font-weight:700;color:#111827;font-variant-numeric:tabular-nums}
.sr-gauge-lbl{font-size:11px;color:#6b7280;text-align:center;margin-top:2px}
.sr-seo-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 16px;align-items:start}
.sr-metric-lbl{font-size:11.5px;color:#6b7280;margin-bottom:3px}
.sr-metric-val{font-size:21px;font-weight:700;color:#111827;font-variant-numeric:tabular-nums;line-height:1.2}
.sr-metric-val.link{color:#014cd9}
.sr-tier-pill{display:inline-block;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:600;margin-left:6px;vertical-align:middle}
.sr-tier-pill.good{background:#dcfce7;color:#15803d}
.sr-tier-pill.mid{background:#fef3c7;color:#b45309}
.sr-tier-pill.low{background:#fee2e2;color:#b91c1c}
.sr-main-card{background:#fff;border:1px solid #ebedf0;border-radius:8px;padding:16px;margin-bottom:14px;display:grid;grid-template-columns:235px minmax(0,1fr);gap:18px;align-items:start}
.sr-side{border-right:1px solid #f0f2f5;padding-right:16px;min-width:0}
.sr-side h4{margin:0 0 10px;font-size:13px;font-weight:700;color:#111827}
.sr-donut-row{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.sr-donut-box{position:relative;width:82px;height:82px;flex-shrink:0}
.sr-ring-mini{position:relative;width:30px;height:30px;display:inline-block;vertical-align:middle;margin-right:8px}
.sr-range-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;flex-wrap:wrap}
.sr-range-group{display:inline-flex;border:1px solid #e5e7eb;border-radius:4px;overflow:hidden}
.sr-range-btn{border:0;border-right:1px solid #e5e7eb;border-radius:0;padding:4px 10px;font-size:11.5px;background:#fff;color:#4b5563}
.sr-range-btn:last-child{border-right:0}
.sr-range-btn.active{background:#eff6ff;color:#014cd9;font-weight:600}
.sr-chart-block{margin-bottom:16px}
.sr-chart-block:last-child{margin-bottom:0}
.sr-chart-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px;flex-wrap:wrap}
.sr-chart-title{font-size:14px;font-weight:700;color:#111827;margin:0}
.sr-series-bar{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.sr-series-toggle{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:#374151;cursor:pointer;user-select:none;padding:2px 6px;border-radius:4px;border:1px solid transparent}
.sr-series-toggle:hover{background:#f7f8fa}
.sr-series-dot{width:10px;height:10px;border-radius:2px;display:inline-block}
.se-pillars{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:12px}
.se-pillar{background:#fff;border:1px solid #ebedf0;border-radius:8px;padding:12px 14px;min-width:0}
.se-pillar-lbl{font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:4px}
.se-pillar-val{font-size:24px;font-weight:700;color:#111827;font-variant-numeric:tabular-nums;line-height:1.15}
.se-pillar-sub{font-size:11.5px;color:#6b7280;margin-top:4px;font-variant-numeric:tabular-nums}
.se-pos-strip{display:flex;height:10px;border-radius:5px;overflow:hidden;background:#f3f4f6;margin:8px 0}
.se-subtabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;border-bottom:1px solid var(--border);padding-bottom:8px}
.se-budget-strip{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:8px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;margin-top:10px}
.hidden{display:none}
@media (max-width:1200px){.ah-grid{grid-template-columns:repeat(3,minmax(0,1fr));row-gap:14px}.ah-col:nth-child(3){border-right:0}.ah-col:nth-child(4){padding-left:0}.se-pillars{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:1100px){.shell,.shell.inspector-open{grid-template-columns:200px minmax(0,1fr)}.inspector{grid-column:1 / -1;border-left:0;border-top:1px solid var(--border)}.exec-strip,.split-tools,.charts-grid,.sr-top-grid,.sr-main-card{grid-template-columns:1fr}.sr-side{border-right:0;padding-right:0;border-bottom:1px solid #f0f2f5;padding-bottom:14px}}
@media (max-width:740px){.shell,.shell.inspector-open{grid-template-columns:1fr}.sidebar{border-right:0;border-bottom:1px solid var(--border)}.ah-grid,.sr-seo-grid,.sr-ai-body,.se-pillars{grid-template-columns:1fr}.ah-col{border-right:0;padding:0}}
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
 <input type="text" id="report-notes" placeholder="Executive notes (optional)" maxlength="400" style="min-width:190px">
 <label class="muted" style="font-size:12px;display:inline-flex;align-items:center;gap:4px">Accent <input type="color" id="report-accent" value="#014cd9" style="padding:1px 2px;width:34px;height:26px"></label>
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
<div id="main-shell" class="shell">
 <aside class="sidebar">
  <h2>URL Slices</h2>
  <div id="slice-nav"></div>
  <h2>Workspace</h2>
  <button type="button" class="nav-item active" data-view-jump="dashboard"><span>Overview</span></button>
  <button type="button" class="nav-item" data-view-jump="explorer"><span>Site Explorer</span></button>
  <button type="button" class="nav-item" data-view-jump="traffic"><span>Traffic (GSC &amp; GA4)</span></button>
  <button type="button" class="nav-item" data-view-jump="ranks"><span>Rank Tracker</span></button>
  <button type="button" class="nav-item" data-view-jump="backlinks"><span>Backlinks &amp; Anchors</span></button>
  <button type="button" class="nav-item" data-view-jump="competitors"><span>Competitors Gap</span></button>
  <button type="button" class="nav-item" data-view-jump="graph"><span>Site Graph</span></button>
  <button type="button" class="nav-item" data-view-jump="findings"><span>Findings Triage</span><span id="nav-findings-count" class="nav-count">0</span></button>
  <button type="button" class="nav-item" data-view-jump="geo"><span>AI &amp; GEO</span></button>
  <button type="button" class="nav-item" data-view-jump="architecture"><span>Architecture</span></button>
  <button type="button" class="nav-item" data-view-jump="cwv"><span>CWV &amp; Indexation</span></button>
  <button type="button" class="nav-item" data-view-jump="tools"><span>Logs &amp; GSC</span></button>
  <button type="button" class="nav-item" data-view-jump="watch"><span>Watch (24/7)</span></button>
  <button type="button" class="nav-item" data-view-jump="diff"><span>Before / After Diff</span></button>
  <button type="button" class="nav-item" data-view-jump="patches"><span>Patches (Copy Fix)</span></button>
  <h2>Growth Studio</h2>
  <button type="button" class="nav-item" data-view-jump="intel"><span>Live Search &amp; Intel</span></button>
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
    <button type="button" class="tab-btn" data-tab="dashboard" aria-selected="true" data-hub="overview">Overview</button>
    <button type="button" class="tab-btn" data-tab="explorer" aria-selected="false" data-hub="overview">Site Explorer</button>
    <button type="button" class="tab-btn" data-tab="traffic" aria-selected="false" data-hub="overview">Traffic (GSC &amp; GA4)</button>
    <button type="button" class="tab-btn" data-tab="ranks" aria-selected="false" data-hub="overview">Rank Tracker</button>
    <button type="button" class="tab-btn" data-tab="backlinks" aria-selected="false" data-hub="overview">Backlinks</button>
    <button type="button" class="tab-btn" data-tab="competitors" aria-selected="false" data-hub="overview">Competitors</button>
    <button type="button" class="tab-btn hidden" data-tab="pages" aria-selected="false" data-hub="audit">URL Table</button>
    <button type="button" class="tab-btn hidden" data-tab="findings" aria-selected="false" data-hub="audit">Findings Triage</button>
    <button type="button" class="tab-btn hidden" data-tab="graph" aria-selected="false" data-hub="audit">Site Graph</button>
    <button type="button" class="tab-btn hidden" data-tab="geo" aria-selected="false" data-hub="audit">AI &amp; GEO</button>
    <button type="button" class="tab-btn hidden" data-tab="architecture" aria-selected="false" data-hub="audit">Architecture</button>
    <button type="button" class="tab-btn hidden" data-tab="cwv" aria-selected="false" data-hub="audit">CWV &amp; Indexation</button>
    <button type="button" class="tab-btn hidden" data-tab="tools" aria-selected="false" data-hub="audit">Logs &amp; GSC</button>
    <button type="button" class="tab-btn hidden" data-tab="watch" aria-selected="false" data-hub="ops">Watch (24/7)</button>
    <button type="button" class="tab-btn hidden" data-tab="diff" aria-selected="false" data-hub="ops">Before -&gt; After Diff</button>
    <button type="button" class="tab-btn hidden" data-tab="patches" aria-selected="false" data-hub="ops">Patches (Copy Fix)</button>
    <button type="button" class="tab-btn hidden" data-tab="intel" aria-selected="false" data-hub="growth">Live Search &amp; Intel</button>
    <button type="button" class="tab-btn hidden" data-tab="keywords" aria-selected="false" data-hub="growth">Keywords</button>
    <button type="button" class="tab-btn hidden" data-tab="brief" aria-selected="false" data-hub="growth">Competitor Brief</button>
    <button type="button" class="tab-btn hidden" data-tab="redirects" aria-selected="false" data-hub="growth">Bulk Redirects</button>
    <button type="button" class="tab-btn hidden" data-tab="api" aria-selected="false" data-hub="growth">Local API</button>
   </div>
  </div>
  <div id="handoff-banner" class="progress-banner hidden" style="margin-bottom:10px;justify-content:space-between">
   <span id="handoff-banner-text"></span>
   <button type="button" id="handoff-banner-close" class="btn-sm">Dismiss</button>
  </div>
  <section id="dashboard-section"></section>
  <section id="explorer-section" class="hidden">
   <div class="panel-box">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
     <div>
      <h3 style="margin:0">Site Explorer (Ahrefs-Style Domain Intelligence &amp; Shared Cache)</h3>
      <p class="muted" style="margin:2px 0 0;font-size:12px">Inspect Authority Score, Referring Domains, Backlinks, Estimated Organic Traffic, Top Ranking Keywords, Top Pages, and Competitors with automatic TTL caching and monthly budget guard.</p>
     </div>
     <div id="se-provider-badges" style="display:flex;gap:6px;flex-wrap:wrap"></div>
    </div>
    <form id="se-form" style="display:flex;flex-direction:column;gap:8px">
     <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="text" id="se-domain" placeholder="example.com" maxlength="253" required style="min-width:220px;flex:2">
      <select id="se-location">
       <option value="2840" selected>US (2840)</option>
       <option value="2826">UK (2826)</option>
       <option value="2276">DE (2276)</option>
       <option value="2643">RU (2643)</option>
       <option value="2250">FR (2250)</option>
      </select>
      <select id="se-lang">
       <option value="en" selected>en</option>
       <option value="ru">ru</option>
       <option value="de">de</option>
       <option value="fr">fr</option>
      </select>
      <button type="submit" id="se-run-btn" class="primary">Explore Domain</button>
     </div>
     <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;font-size:12px">
      <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="se-inc-bl" checked> Backlinks &amp; Anchors</label>
      <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="se-inc-traffic" checked> Organic Traffic</label>
      <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="se-inc-kw" checked> Top Keywords &amp; Pages</label>
      <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="se-inc-comp" checked> Competitors</label>
      <label style="display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="se-force-refresh"> Bypass Cache</label>
      <span id="se-msg" class="muted"></span>
     </div>
    </form>
    <div id="se-budget-bar" class="se-budget-strip">
     <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:12px">
      <strong>Monthly DFS Guard:</strong>
      <span id="se-spend-label" class="muted">Spent $0.00 / $25.00</span>
     </div>
     <form id="se-budget-form" style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:12px">
      <label class="muted">Cap ($) <input type="number" id="se-cap-input" min="0" max="10000" step="0.5" value="25" style="width:78px"></label>
      <label class="muted">Cache TTL (days) <input type="number" id="se-ttl-input" min="1" max="90" value="14" style="width:66px"></label>
      <button type="submit" id="se-budget-save-btn">Save Cap</button>
      <span id="se-budget-msg" class="muted"></span>
     </form>
    </div>
    <div id="se-recent-chips" class="chip-bar" style="margin-top:8px;margin-bottom:0"></div>
   </div>
   <div id="se-results"></div>
  </section>
  <section id="traffic-section" class="hidden">
   <div class="panel-box">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
     <div>
      <h3 style="margin:0">Search Console &amp; GA4 Traffic Overlay</h3>
      <p class="muted" style="margin:2px 0 0;font-size:12px">Overlay real clicks, impressions, positions, and GA4 sessions onto your crawl graph, depth, TTFB, and open technical issues.</p>
     </div>
     <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button type="button" id="tr-mode-csv" class="primary">CSV Import (Offline)</button>
      <button type="button" id="tr-mode-api">Live Google API Sync</button>
      <button type="button" id="tr-mode-insights">GSC Insights (Multi-Site)</button>
      <button type="button" id="tr-refresh-btn">Refresh</button>
     </div>
    </div>
    <div id="tr-csv-wrap">
     <form id="tr-csv-form" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
       <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
         <label for="tr-gsc-csv" style="font-size:12px;font-weight:600">Google Search Console CSV (Query/Page, Clicks, Impressions, Position)</label>
         <input type="file" id="tr-gsc-file" accept=".csv,.tsv,.txt" style="font-size:11px;max-width:170px">
        </div>
        <textarea id="tr-gsc-csv" class="mono-input" style="min-height:95px" placeholder="Query,Page,Clicks,Impressions,Position"></textarea>
       </div>
       <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
         <label for="tr-ga4-csv" style="font-size:12px;font-weight:600">GA4 Pages Export CSV (Page path, Sessions, Conversions)</label>
         <input type="file" id="tr-ga4-file" accept=".csv,.tsv,.txt" style="font-size:11px;max-width:170px">
        </div>
        <textarea id="tr-ga4-csv" class="mono-input" style="min-height:95px" placeholder="Page path and screen class,Sessions,Engaged sessions,Conversions"></textarea>
       </div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
       <button type="submit" id="tr-import-btn" class="primary">Import &amp; Overlay on Crawl</button>
       <span id="tr-csv-msg" class="muted" style="font-size:12px">Upload or paste GSC and/or GA4 CSV exports; files stay 100% local in SQLite.</span>
      </div>
     </form>
    </div>
    <div id="tr-api-wrap" class="hidden">
     <div id="tr-google-oauth-box" style="padding:10px 12px;border:1px solid #d5dbe6;border-radius:8px;background:#f8fafc;margin-bottom:10px;display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
       <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <strong style="font-size:13px">1-Click Google OAuth (Search Console + GA4)</strong>
        <span id="tr-oauth-status" class="badge b-warn">Not Connected</span>
       </div>
       <span class="muted" style="font-size:11px">Loopback Redirect URI: <code id="tr-oauth-redirect">http://127.0.0.1:4179/oauth/google/callback</code></span>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <input type="text" id="tr-oauth-client-id" placeholder="Google OAuth Desktop/Web Client ID (ends with .apps.googleusercontent.com)" style="min-width:260px;flex:2">
       <input type="password" id="tr-oauth-client-secret" placeholder="Client Secret (optional for Desktop PKCE)" autocomplete="off" style="min-width:190px;flex:1">
       <button type="button" id="tr-oauth-save-btn">Save OAuth App</button>
       <button type="button" id="tr-oauth-connect-btn" class="primary">Connect Google Account</button>
       <button type="button" id="tr-oauth-disconnect-btn" class="hidden">Disconnect</button>
      </div>
      <div id="tr-oauth-msg" class="muted" style="font-size:12px">Authorize read-only Search Console &amp; GA4 scopes via loopback PKCE without managing service-account key files.</div>
     </div>
     <form id="tr-api-form" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <input type="text" id="tr-sa-path" placeholder="Service Account JSON path (leave blank if Google OAuth is connected)" style="min-width:260px;flex:2">
       <input type="text" id="tr-gsc-prop" value="auto" placeholder="GSC Property (auto or sc-domain:example.com)" style="min-width:200px;flex:1">
       <input type="text" id="tr-ga4-id" placeholder="GA4 Property ID (digits, optional)" style="width:170px">
       <select id="tr-days">
        <option value="7">Last 7 days</option>
        <option value="28" selected>Last 28 days</option>
        <option value="90">Last 90 days</option>
       </select>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <input type="password" id="tr-token" placeholder="Optional OAuth Access Token (if not using Service Account file)" style="min-width:260px;flex:1" autocomplete="off">
       <button type="submit" id="tr-sync-btn" class="primary">Sync Live GSC / GA4</button>
       <span id="tr-api-msg" class="muted" style="font-size:12px">Credentials are used in memory for the request and never stored in SQLite or logs.</span>
      </div>
     </form>
    </div>
    <div id="tr-insights-wrap" class="hidden">
     <form id="tr-ins-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <select id="tr-ins-type">
       <option value="web" selected>Search type: Web</option>
       <option value="image">Search type: Image</option>
       <option value="video">Search type: Video</option>
       <option value="news">Search type: News</option>
       <option value="discover">Search type: Discover</option>
      </select>
      <select id="tr-ins-device">
       <option value="all" selected>Device: All</option>
       <option value="DESKTOP">Desktop</option>
       <option value="MOBILE">Mobile</option>
       <option value="TABLET">Tablet</option>
      </select>
      <select id="tr-ins-days">
       <option value="28">28 days</option>
       <option value="90" selected>90 days</option>
       <option value="180">180 days</option>
      </select>
      <button type="submit" id="tr-ins-sync-btn" class="primary">Sync All GSC Properties</button>
      <span id="tr-ins-msg" class="muted" style="font-size:12px">Pull daily clicks &amp; impressions across every verified Search Console property at zero API cost.</span>
     </form>
    </div>
   </div>
   <div id="tr-insights-cards" class="hidden"></div>
   <div id="tr-kpis" class="kpis hidden"></div>
   <div id="tr-charts" class="charts-grid hidden"></div>
   <div id="tr-tables"></div>
  </section>
  <section id="ranks-section" class="hidden">
   <div class="panel-box">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
     <div>
      <h3 style="margin:0">SERP Rank Tracker &amp; Visibility Explorer</h3>
      <p class="muted" style="margin:2px 0 0;font-size:12px">Track daily search visibility, position movers, AI Overview presence, target URL mismatches, and keyword cannibalization.</p>
     </div>
     <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
      <select id="rk-project-select" style="min-width:190px"></select>
      <select id="rk-days-view">
       <option value="30">30d window</option>
       <option value="60">60d window</option>
       <option value="90" selected>90d window</option>
       <option value="180">180d window</option>
      </select>
      <button type="button" id="rk-refresh-btn">Refresh</button>
      <button type="button" id="rk-delete-btn">Delete Project</button>
     </div>
    </div>
    <form id="rk-create-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding-top:8px;border-top:1px solid #ebedf0;margin-bottom:10px">
     <input type="text" id="rk-name" placeholder="Project name (e.g. evolkov.tech)" maxlength="120" required style="min-width:170px">
     <input type="url" id="rk-origin" placeholder="https://example.com" required style="min-width:220px;flex:1">
     <select id="rk-locale">
      <option value="en" selected>en</option>
      <option value="ru">ru</option>
      <option value="uk">uk</option>
      <option value="de">de</option>
     </select>
     <input type="text" id="rk-country" value="us" maxlength="8" style="width:64px" placeholder="us">
     <button type="submit" id="rk-create-btn" class="primary">New Rank Project</button>
     <span id="rk-proj-msg" class="muted" style="font-size:12px"></span>
    </form>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
     <button type="button" id="rk-mode-gsc" class="primary">Live GSC Daily History</button>
     <button type="button" id="rk-mode-import">Import SERP JSON / CSV</button>
     <button type="button" id="rk-mode-kw">Manage Target Keywords</button>
    </div>
    <div id="rk-gsc-wrap">
     <form id="rk-gsc-form" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <input type="text" id="rk-sa-path" placeholder="Service Account JSON path (e.g. ./credentials/google-service-account.json)" style="min-width:260px;flex:2">
       <input type="text" id="rk-gsc-prop" value="auto" placeholder="GSC Property (auto or sc-domain:example.com)" style="min-width:200px;flex:1">
       <select id="rk-days">
        <option value="14">Sync 14d</option>
        <option value="30" selected>Sync 30d</option>
        <option value="60">Sync 60d</option>
        <option value="90">Sync 90d</option>
       </select>
       <label class="muted" style="font-size:12px">Top Queries <input type="number" id="rk-max-kw" value="50" min="5" max="300" style="width:70px"></label>
       <label style="display:flex;align-items:center;gap:5px;font-size:12px"><input type="checkbox" id="rk-auto-discover" checked> Auto-discover</label>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <input type="password" id="rk-token" placeholder="Optional OAuth Access Token (if not using Service Account file)" style="min-width:260px;flex:1" autocomplete="off">
       <button type="submit" id="rk-sync-btn" class="primary">Sync Daily GSC Ranks</button>
       <span id="rk-gsc-msg" class="muted" style="font-size:12px">Pulls daily [date, query, page] ranks via Google Search Console API. Credentials stay in memory only.</span>
      </div>
     </form>
    </div>
    <div id="rk-import-wrap" class="hidden">
     <form id="rk-import-form" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <select id="rk-import-format">
        <option value="auto" selected>Auto (SERP JSON or CSV)</option>
        <option value="serp-json">Chrome Ext SERP JSON</option>
        <option value="csv">Rank CSV</option>
       </select>
       <input type="date" id="rk-import-date">
       <input type="file" id="rk-import-file" accept=".json,.csv,.tsv,.txt" style="font-size:12px;max-width:210px">
       <button type="button" id="rk-import-sample">Load Sample CSV</button>
       <button type="submit" id="rk-import-btn" class="primary">Import Rank Snapshots</button>
       <span id="rk-import-msg" class="muted" style="font-size:12px">Works 100% offline with Reproleaf Chrome Extension SERP JSON or Rank CSVs.</span>
      </div>
      <textarea id="rk-import-text" class="mono-input" style="min-height:90px" placeholder="Paste SERP JSON from Chrome Extension or CSV (date,keyword,position,url,impressions)..."></textarea>
     </form>
    </div>
    <div id="rk-kw-wrap" class="hidden">
     <form id="rk-kw-form" style="display:flex;flex-direction:column;gap:8px">
      <textarea id="rk-kw-lines" class="mono-input" style="min-height:86px" placeholder="One keyword per line: keyword | https://example.com/target-page | tag"></textarea>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <button type="submit" id="rk-kw-btn" class="primary">Save Target Keywords</button>
       <span id="rk-kw-msg" class="muted" style="font-size:12px">Define target landing pages to catch ranking URL mismatches and cannibalization.</span>
      </div>
     </form>
    </div>
   </div>
   <div id="rk-kpis" class="kpis hidden"></div>
   <div id="rk-charts" class="charts-grid hidden"></div>
   <div id="rk-stacked-box" class="panel-box hidden"></div>
   <div id="rk-toolbar" class="toolbar hidden" style="margin-top:4px">
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
     <input type="search" id="rk-search" placeholder="Filter keyword or URL...">
     <select id="rk-bucket-filter">
      <option value="all" selected>All Keywords</option>
      <option value="top3">Top 3</option>
      <option value="top10">Pos 4-10</option>
      <option value="top20">Pos 11-20</option>
      <option value="top50">Pos 21-50</option>
      <option value="cannibalized">Cannibalized Only</option>
      <option value="mismatch">Target URL Mismatch</option>
     </select>
    </div>
    <span id="rk-count-lbl" class="muted" style="font-size:12px"></span>
   </div>
   <div id="rk-tables"></div>
  </section>
  <section id="backlinks-section" class="hidden">
   <div class="panel-box">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
     <div>
      <h3 style="margin:0">Backlinks, Referring Domains &amp; Donor Vetting</h3>
      <p class="muted" style="margin:2px 0 0;font-size:12px">Audit incoming backlink CSVs for broken-link reclamation or vet link-buying donors for PBN topic pivots, casino/CBD spam, and link farms before paying.</p>
     </div>
     <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button type="button" id="bl-mode-csv" class="primary">Backlinks CSV &amp; Reclamation</button>
      <button type="button" id="bl-mode-vet">Donor &amp; PBN Vetter (Buy / Avoid)</button>
      <button type="button" id="bl-refresh-btn">Refresh</button>
     </div>
    </div>
    <div id="bl-csv-wrap">
     <form id="bl-form" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <select id="bl-format">
        <option value="auto" selected>Auto (Backlinks CSV or GSC Links)</option>
        <option value="backlinks-csv">Backlinks CSV (Source, Target, Anchor, Rel, DR)</option>
        <option value="gsc-links">GSC Links Export (Site / Linking text)</option>
       </select>
       <input type="file" id="bl-file" accept=".csv,.tsv,.txt" style="font-size:12px;max-width:210px">
       <button type="button" id="bl-sample-btn">Load Sample CSV</button>
       <button type="submit" id="bl-import-btn" class="primary">Import &amp; Audit Backlinks</button>
       <span id="bl-msg" class="muted" style="font-size:12px">Data stays 100% local in SQLite and cross-joins with crawled URL status codes.</span>
      </div>
      <textarea id="bl-csv" class="mono-input" style="min-height:92px" placeholder="Referring page URL,Target URL,Anchor,Rel,Domain Rating"></textarea>
     </form>
    </div>
    <div id="bl-vet-wrap" class="hidden">
     <div class="split-tools">
      <div>
       <h4 style="margin:0 0 6px;font-size:13px">Check Single Link Donor (PBN &amp; Spam Detector)</h4>
       <form id="bl-vet-form" style="display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
         <input type="text" id="bl-vet-url" placeholder="https://donor-site.com/article-url" maxlength="2048" required style="min-width:220px;flex:2">
         <input type="text" id="bl-vet-niche" placeholder="Your niche (e.g. technical seo, saas)" maxlength="120" style="min-width:160px;flex:1">
         <button type="submit" id="bl-vet-btn" class="primary">Check Donor</button>
        </div>
        <div id="bl-vet-msg" class="muted" style="font-size:12px">Inspects Wayback drop/topic pivots, link-farm phrases, casino/CBD footprints, noindex traps, and RDAP/MX authenticity.</div>
       </form>
      </div>
      <div>
       <h4 style="margin:0 0 6px;font-size:13px">Vet Broker Sheet in Bulk (Up to 15 URLs)</h4>
       <form id="bl-vet-bulk-form" style="display:flex;flex-direction:column;gap:8px">
        <textarea id="bl-vet-bulk-urls" class="mono-input" style="min-height:66px" placeholder="One donor URL per line (max 15)"></textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
         <button type="submit" id="bl-vet-bulk-btn" class="primary">Vet Bulk List</button>
         <button type="button" id="bl-vet-export-csv" disabled>Export Vetted CSV</button>
         <span id="bl-vet-bulk-msg" class="muted" style="font-size:12px">Ranks broker candidates BUY -&gt; CAUTION -&gt; AVOID.</span>
        </div>
       </form>
      </div>
     </div>
    </div>
   </div>
   <div id="bl-csv-output">
    <div id="bl-kpis" class="kpis hidden"></div>
    <div id="bl-charts" class="charts-grid hidden"></div>
    <div id="bl-tables"></div>
   </div>
   <div id="bl-vet-result" class="hidden"></div>
   <div id="bl-vet-history" class="hidden"></div>
  </section>
  <section id="competitors-section" class="hidden">
   <div class="panel-box">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
     <div>
      <h3 style="margin:0">Competitors &amp; Keyword / Technical Gap Explorer</h3>
      <p class="muted" style="margin:2px 0 0;font-size:12px">Compare your site side-by-side against competitors across technical Health, AI/GEO readiness, and Missing / Untapped / Weak keyword opportunities.</p>
     </div>
     <button type="button" id="cp-refresh-btn">Refresh</button>
    </div>
    <form id="cp-form" style="display:flex;flex-direction:column;gap:8px">
     <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="url" id="cp-origin" placeholder="Competitor URL (e.g. https://competitor.example)" required style="min-width:230px;flex:1">
      <input type="text" id="cp-name" placeholder="Label (optional)" maxlength="120" style="min-width:150px">
      <select id="cp-format">
       <option value="auto" selected>Auto (Semrush, Ahrefs, GSC, CSV)</option>
       <option value="semrush">Semrush Organic CSV</option>
       <option value="ahrefs">Ahrefs Organic Keywords CSV</option>
       <option value="simple">Simple CSV (keyword,position,volume,url)</option>
      </select>
      <input type="file" id="cp-file" accept=".csv,.tsv,.txt" style="font-size:12px;max-width:200px">
      <button type="button" id="cp-sample-btn">Load Sample Competitor</button>
      <button type="submit" id="cp-import-btn" class="primary">Add / Update Competitor</button>
     </div>
     <textarea id="cp-csv" class="mono-input" style="min-height:88px" placeholder="Keyword,Position,Search Volume,Traffic,URL"></textarea>
     <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
      <span id="cp-msg" class="muted" style="font-size:12px">Stored locally per snapshot in SQLite. Crawl any competitor URL to include its Health &amp; AI/GEO scores automatically.</span>
     </div>
    </form>
    <div id="cp-chips" class="chip-bar" style="margin-top:8px;margin-bottom:0"></div>
   </div>
   <div id="cp-kpis" class="kpis hidden"></div>
   <div id="cp-charts" class="charts-grid hidden"></div>
   <div id="cp-domain-table"></div>
   <div id="cp-gap-toolbar" class="toolbar hidden" style="margin-top:4px">
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
     <div id="cp-filter-chips" class="chip-bar" style="margin:0"></div>
     <input type="search" id="cp-search" placeholder="Filter gap keyword or competitor URL...">
    </div>
    <span id="cp-count-lbl" class="muted" style="font-size:12px"></span>
   </div>
   <div id="cp-gap-table"></div>
  </section>
  <section id="pages-section" class="hidden">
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
  <section id="cwv-section" class="hidden">
   <div class="panel-box">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
     <div>
      <h3 style="margin:0">Core Web Vitals (CrUX / PSI) &amp; Speed Lab</h3>
      <p class="muted" style="margin:2px 0 0;font-size:12px">Audit LCP, INP, CLS, and Lighthouse performance offline via CSV import or live via Google PageSpeed &amp; CrUX API across snapshot URLs.</p>
     </div>
     <button type="button" id="cwv-refresh-btn">Refresh</button>
    </div>
    <form id="cwv-form" style="display:flex;flex-direction:column;gap:8px">
     <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <select id="cwv-strategy">
       <option value="mobile" selected>Mobile Strategy</option>
       <option value="desktop">Desktop Strategy</option>
      </select>
      <input type="file" id="cwv-file" accept=".csv,.tsv,.txt" style="font-size:12px;max-width:210px">
      <button type="button" id="cwv-sample-btn">Load Sample CWV CSV</button>
      <button type="submit" id="cwv-import-btn" class="primary">Import CWV CSV</button>
      <button type="button" id="cwv-batch-btn">Run Live PSI Batch</button>
      <span id="cwv-msg" class="muted" style="font-size:12px">Thresholds: LCP &lt;=2.5s, INP &lt;=200ms, CLS &lt;=0.10.</span>
     </div>
     <textarea id="cwv-csv" class="mono-input" style="min-height:84px" placeholder="url,strategy,lcp_ms,inp_ms,cls,ttfb_ms,perf_score"></textarea>
    </form>
   </div>
   <div id="cwv-kpis" class="kpis hidden"></div>
   <div id="cwv-charts" class="charts-grid hidden"></div>
   <div id="cwv-table"></div>
   <div class="split-tools" style="margin-top:12px">
    <div class="panel-box">
     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px">
      <h3 style="margin:0">Sitemap.xml vs Crawl Diff</h3>
      <button type="button" id="sm-sample-btn">Load Sample Sitemap</button>
     </div>
     <form id="sm-form" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <input type="url" id="sm-url" placeholder="Live sitemap URL (optional with --allow-network)" style="min-width:210px;flex:1">
       <input type="file" id="sm-file" accept=".xml,.txt" style="font-size:12px;max-width:190px">
       <button type="submit" id="sm-run-btn" class="primary">Diff Sitemap</button>
      </div>
      <textarea id="sm-xml" class="mono-input" style="min-height:105px" placeholder="Paste sitemap.xml XML or provide sitemap URL..."></textarea>
      <div id="sm-msg" class="muted" style="font-size:12px">Finds polluted 4xx/3xx/noindex entries, uncrawled URLs, and indexable pages missing from sitemap.xml.</div>
     </form>
     <div id="sm-results" style="margin-top:10px"></div>
    </div>
    <div class="panel-box">
     <h3>IndexNow Instant Search Ping</h3>
     <p class="muted" style="margin:0 0 8px;font-size:12px">Submit newly published, repaired, or sitemap-missing URLs directly to IndexNow (SSRF guarded).</p>
     <form id="in-form" style="display:flex;flex-direction:column;gap:8px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <input type="text" id="in-host" placeholder="Host (e.g. evolkov.tech)" maxlength="253" required style="min-width:160px;flex:1">
       <input type="text" id="in-key" value="reproleaf-key-1234" placeholder="IndexNow key (8-128 chars)" maxlength="128" required style="min-width:170px;flex:1">
      </div>
      <input type="url" id="in-endpoint" value="https://api.indexnow.org/indexnow" required>
      <textarea id="in-urls" class="mono-input" style="min-height:105px" placeholder="One HTTP(S) URL per line matching host..."></textarea>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
       <button type="submit" id="in-push-btn" class="primary">Submit to IndexNow</button>
       <span id="in-msg" class="muted" style="font-size:12px">Runs offline dry-run validation unless started with --allow-network.</span>
      </div>
     </form>
    </div>
   </div>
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
    <p class="muted" style="margin:0 0 10px;font-size:12px">Watch critical templates for unexpected noindex tags, HTTP errors, robots.txt or /llms.txt changes, canonical shifts, title/H1 edits, and TTFB spikes with instant webhook, Slack, Discord, or Telegram alerts.</p>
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
       <option value="discord">Discord Webhook</option>
       <option value="telegram">Telegram (Chat ID)</option>
      </select>
      <input type="text" id="watch-alert-target" placeholder="Webhook / Discord URL or Telegram @channel / chat_id" style="min-width:240px;flex:1">
      <button type="submit" id="watch-create-btn" class="primary">Add Monitor</button>
     </div>
     <div id="watch-msg" class="muted" style="font-size:12px">Telegram alerts use REPROLEAF_TELEGRAM_BOT_TOKEN in the server environment. Live checks are enabled by default (pass --offline to restrict).</div>
    </form>
   </div>
   <div id="watch-digest-kpis" class="kpis hidden"></div>
   <div id="watch-digest-box" class="panel-box"></div>
   <div id="watch-monitors-box" class="panel-box"></div>
   <div id="watch-gha-box" class="panel-box hidden"></div>
   <div id="watch-runs-panel" class="panel-box"></div>
  </section>
  <section id="intel-section" class="hidden">
   <div class="split-tools">
    <div class="panel-box">
     <h3>Live SERP &amp; Entity Search (Free Open Sources + Optional BYOK)</h3>
     <p class="muted" style="margin:0 0 10px;font-size:12px">Run live search without proxy fees via DuckDuckGo, Wikipedia, and Google Suggest, or auto-upgrade to Serper, Brave, or DataForSEO + OpenPageRank DA when keys are saved.</p>
     <form id="intel-search-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="text" id="intel-query" placeholder="technical seo audit" maxlength="200" required style="min-width:200px;flex:1">
      <select id="intel-provider">
       <option value="auto" selected>Auto (Best Available)</option>
       <option value="open">Free Open Search (No Key)</option>
       <option value="serper">Serper Google SERP (BYOK)</option>
       <option value="brave">Brave Search API (BYOK)</option>
       <option value="dataforseo">DataForSEO Google SERP (BYOK)</option>
      </select>
      <select id="intel-locale">
       <option value="en" selected>English (en)</option>
       <option value="ru">Russian (ru)</option>
      </select>
      <select id="intel-country">
       <option value="us" selected>US</option>
       <option value="ru">RU</option>
       <option value="gb">UK</option>
       <option value="de">DE</option>
       <option value="fr">FR</option>
      </select>
      <button type="submit" id="intel-search-btn" class="primary">Run Live Search</button>
     </form>
     <div id="intel-search-msg" class="muted" style="margin-top:8px;font-size:12px">Start UI with --allow-network for live search across free open sources or your own API keys.</div>
    </div>
    <div class="panel-box">
     <h3>Open Domain Intelligence (Common Crawl + Wayback + Authority)</h3>
     <p class="muted" style="margin:0 0 10px;font-size:12px">Inspect any public domain via free Common Crawl CDX index, Wayback Machine history, Wikipedia entities, OpenPageRank DA, and optional DataForSEO Backlinks Summary.</p>
     <form id="intel-domain-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="text" id="intel-domain" placeholder="example.com" maxlength="253" required style="min-width:200px;flex:1">
      <label class="muted" style="font-size:12px;display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="intel-inc-wayback" checked> Wayback</label>
      <label class="muted" style="font-size:12px;display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="intel-inc-cc" checked> Common Crawl</label>
      <label class="muted" style="font-size:12px;display:inline-flex;align-items:center;gap:4px"><input type="checkbox" id="intel-inc-bl" checked> Backlinks (BYOK)</label>
      <button type="submit" id="intel-domain-btn" class="primary">Inspect Domain</button>
     </form>
     <div id="intel-domain-msg" class="muted" style="margin-top:8px;font-size:12px">Keys saved in the local BYOK Vault stay inside .reproleaf/workspace.sqlite on your machine.</div>
    </div>
   </div>
   <div id="intel-search-results"></div>
   <div id="intel-domain-results"></div>
   <div class="split-tools" style="margin-top:12px">
    <div class="panel-box">
     <h3>Live AI-Crawler Parity Diff</h3>
     <p class="muted" style="margin:0 0 10px;font-size:12px">Compare HTTP status, TTFB, word count, canonical, and noindex across Browser baseline vs Googlebot, OAI-SearchBot, GPTBot, PerplexityBot, and ClaudeBot.</p>
     <form id="intel-parity-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="url" id="intel-parity-url" placeholder="https://example.com" maxlength="2048" required style="min-width:220px;flex:1">
      <button type="submit" id="intel-parity-btn" class="primary">Check Bot Parity</button>
     </form>
     <div id="intel-parity-msg" class="muted" style="margin-top:8px;font-size:12px">Detects hidden WAF/Cloudflare bot blocks, X-Robots-Tag noindex cloaking, and content parity drops.</div>
    </div>
    <div class="panel-box">
     <h3>DNS, RDAP &amp; Shadow-Subdomain Audit</h3>
     <p class="muted" style="margin:0 0 10px;font-size:12px">Inspect SPF, DMARC, CAA, HTTP/3 Alt-Svc, security headers, RDAP domain expiry, and crt.sh Certificate Transparency staging/dev subdomains at zero fee.</p>
     <form id="intel-infra-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
      <input type="text" id="intel-infra-domain" placeholder="example.com" maxlength="253" required style="min-width:220px;flex:1">
      <button type="submit" id="intel-infra-btn" class="primary">Audit Infra &amp; Subdomains</button>
     </form>
     <div id="intel-infra-msg" class="muted" style="margin-top:8px;font-size:12px">Flags leaked staging/dev subdomains, missing DMARC/HSTS, and upcoming domain expiration.</div>
    </div>
   </div>
   <div id="intel-parity-results"></div>
   <div id="intel-infra-results"></div>
   <div id="intel-vault-box" class="panel-box"></div>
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
 <aside id="inspector-panel" class="inspector hidden">
  <div class="inspector-head">
   <h3>Page Inspector</h3>
   <button type="button" id="inspector-close-btn">Close</button>
  </div>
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
  tab:'dashboard',
  execData:null,
  execDays:90,
  execRankProjectId:null,
  execTrafficSeries:{clicks:true,impressions:true,visibility:false},
  execKwSeries:{top3:true,top10:true,top20:true,top50:true,beyond50:true},
  rkStackedSeries:{top3:true,top10:true,top20:true,top50:true,beyond50:true},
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
  trafficMode:'csv',
  trafficData:null,
  backlinksMode:'csv',
  backlinksData:null,
  donorVetResult:null,
  donorVetBatchResults:null,
  donorVetHistory:[],
  siteExplorerStatus:null,
  siteExplorerData:null,
  seSubTab:'keywords',
  competitorsData:null,
  competitorBucket:'all',
  competitorSearch:'',
  cwvData:null,
  sitemapDiffData:null,
  intelProviders:null,
  intelSearchData:null,
  intelDomainData:null,
  intelVolumesData:null,
  intelParityData:null,
  intelInfraData:null,
  gscInsightsData:null,
  gscInsightChartIds:[],
  rankProjects:[],
  rankProjectId:null,
  rankReport:null,
  rankMode:'gsc',
  rankSelectedKeywordId:null,
  rankSearch:'',
  rankFilter:'all',
  rankDaysView:90,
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

 var TAB_HUBS={
  dashboard:'overview',explorer:'overview',traffic:'overview',ranks:'overview',backlinks:'overview',competitors:'overview',
  pages:'audit',findings:'audit',graph:'audit',geo:'audit',architecture:'audit',cwv:'audit',tools:'audit',
  watch:'ops',diff:'ops',patches:'ops',
  intel:'growth',keywords:'growth',brief:'growth',redirects:'growth',api:'growth'
 };

 function openInspectorPanel(){
  var shell=document.getElementById('main-shell');
  var panel=document.getElementById('inspector-panel');
  if(shell)shell.classList.add('inspector-open');
  if(panel)panel.classList.remove('hidden');
 }

 function closeInspectorPanel(){
  state.selectedUrl=null;
  var shell=document.getElementById('main-shell');
  var panel=document.getElementById('inspector-panel');
  if(shell)shell.classList.remove('inspector-open');
  if(panel)panel.classList.add('hidden');
 }

 function renderInspectorHead(panel){
  var head=el('div',{className:'inspector-head'});
  head.appendChild(el('h3',null,'Page Inspector'));
  var closeBtn=el('button',{type:'button',id:'inspector-close-btn'},'Close');
  closeBtn.addEventListener('click',function(){closeInspectorPanel();});
  head.appendChild(closeBtn);
  panel.appendChild(head);
 }

 function updateTabUi(){
  var activeHub=TAB_HUBS[state.tab]||'overview';
  document.querySelectorAll('.tab-btn').forEach(function(b){
   var tabId=b.getAttribute('data-tab');
   b.setAttribute('aria-selected',tabId===state.tab?'true':'false');
   var hub=b.getAttribute('data-hub')||'overview';
   b.classList.toggle('hidden',hub!==activeHub);
  });
  document.querySelectorAll('[data-view-jump]').forEach(function(b){
   b.classList.toggle('active',b.getAttribute('data-view-jump')===state.tab);
  });
  document.getElementById('dashboard-section').className=state.tab==='dashboard'?'':'hidden';
  document.getElementById('explorer-section').className=state.tab==='explorer'?'':'hidden';
  document.getElementById('traffic-section').className=state.tab==='traffic'?'':'hidden';
  document.getElementById('ranks-section').className=state.tab==='ranks'?'':'hidden';
  document.getElementById('backlinks-section').className=state.tab==='backlinks'?'':'hidden';
  document.getElementById('competitors-section').className=state.tab==='competitors'?'':'hidden';
  document.getElementById('pages-section').className=state.tab==='pages'?'':'hidden';
  document.getElementById('graph-section').className=state.tab==='graph'?'':'hidden';
  document.getElementById('findings-section').className=state.tab==='findings'?'':'hidden';
  document.getElementById('geo-section').className=state.tab==='geo'?'':'hidden';
  document.getElementById('architecture-section').className=state.tab==='architecture'?'':'hidden';
  document.getElementById('cwv-section').className=state.tab==='cwv'?'':'hidden';
  document.getElementById('tools-section').className=state.tab==='tools'?'':'hidden';
  document.getElementById('watch-section').className=state.tab==='watch'?'':'hidden';
  document.getElementById('diff-section').className=state.tab==='diff'?'':'hidden';
  document.getElementById('patches-section').className=state.tab==='patches'?'':'hidden';
  document.getElementById('intel-section').className=state.tab==='intel'?'':'hidden';
  document.getElementById('keywords-section').className=state.tab==='keywords'?'':'hidden';
  document.getElementById('brief-section').className=state.tab==='brief'?'':'hidden';
  document.getElementById('redirects-section').className=state.tab==='redirects'?'':'hidden';
  document.getElementById('api-section').className=state.tab==='api'?'':'hidden';
 }

 async function loadInspector(url){
  var panel=document.getElementById('inspector-panel');
  clear(panel);
  renderInspectorHead(panel);
  if(!state.snapshotId||!url){
   panel.appendChild(el('p',{className:'muted'},'Select a page row to inspect links and findings.'));
   closeInspectorPanel();
   return;
  }
  openInspectorPanel();
  panel.appendChild(el('p',{className:'muted'},'Loading page details...'));
  try{
   var detail=await apiGet('/api/snapshots/'+state.snapshotId+'/page?url='+encodeURIComponent(url));
   clear(panel);
   renderInspectorHead(panel);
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
   renderInspectorHead(panel);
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
  var digestKpis=document.getElementById('watch-digest-kpis');
  var digestBox=document.getElementById('watch-digest-box');
  var monBox=document.getElementById('watch-monitors-box');
  var seq=++state.watchLoadSeq;
  var res=await Promise.all([apiGet('/api/watch/monitors'),apiGet('/api/watch/digest')]);
  if(seq!==state.watchLoadSeq)return;
  var data=res[0];
  var digest=res[1];
  clear(digestKpis);
  clear(digestBox);
  clear(monBox);

  var dSum=(digest&&digest.summary)||{};
  if((dSum.monitorCount||0)>0){
   digestKpis.className='kpis';
   [
    ['Monitors',String(dSum.monitorCount||0),String(dSum.enabledCount||0)+' active'],
    ['Check Pass Rate',String(dSum.passRatePct??100)+'%',String(dSum.passedRuns||0)+' / '+String(dSum.totalRuns||0)+' runs'],
    ['Alerting Now',String(dSum.alertMonitors||0),'Changed: '+String(dSum.changedMonitors||0)],
    ['Changes Logged',String(dSum.totalChanges||0),'Errors: '+String(dSum.totalErrors||0)]
   ].forEach(function(item){
    var c=el('div',{className:'kpi'});
    c.appendChild(el('div',{className:'kpi-label'},item[0]));
    c.appendChild(el('div',{className:'kpi-val'},item[1]));
    c.appendChild(el('div',{className:'kpi-sub'},item[2]));
    digestKpis.appendChild(c);
   });
  }else{
   digestKpis.className='kpis hidden';
  }

  var dHead=el('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px'});
  dHead.appendChild(el('h3',{style:'margin:0'},'24/7 Regression & Alert Feed'));
  var copyDigestBtn=el('button',{type:'button',disabled:!(digest&&digest.digestMarkdown)},'Copy Digest');
  copyDigestBtn.addEventListener('click',async function(){
   if(digest&&digest.digestMarkdown&&navigator.clipboard){
    try{
     await navigator.clipboard.writeText(digest.digestMarkdown);
     document.getElementById('watch-msg').textContent='Watch digest Markdown copied to clipboard.';
    }catch(_e){}
   }
  });
  dHead.appendChild(copyDigestBtn);
  digestBox.appendChild(dHead);
  var evs=(digest&&Array.isArray(digest.recentEvents))?digest.recentEvents:[];
  if(evs.length===0){
   digestBox.appendChild(el('p',{className:'muted',style:'margin:0'},'No template regressions or metadata shifts logged across active watch runs yet.'));
  }else{
   digestBox.appendChild(buildTable(
    ['Monitor','Severity','Type','URL','Before -> After','Checked At'],
    evs.slice(0,20).map(function(ev){
     return [
      ev.monitorName||ev.origin||'-',
      sevBadge(ev.severity),
      el('code',{style:'white-space:nowrap;font-size:11.5px'},ev.type),
      ev.url||'-',
      String(ev.before||'-')+' -> '+String(ev.after||'-'),
      String(ev.checkedAt||'').slice(0,16).replace('T',' ')
     ];
    })
   ));
  }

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
   var testAlertBtn=el('button',{type:'button'},'Test Alert');
   testAlertBtn.addEventListener('click',async function(){
    var msgBox=document.getElementById('watch-msg');
    msgBox.textContent='Testing alert delivery for '+m.origin+'...';
    try{
     var out=await apiMutate('POST','/api/watch/monitors/'+m.id+'/test-alert',{});
     msgBox.textContent=out.dryRun
      ?(out.message||'Offline dry-run alert preview generated ('+out.channel+').')
      :(out.sent?'Live test alert delivered via '+out.channel+'.':(out.error||out.message||'Test alert skipped.'));
    }catch(err){
     msgBox.textContent=err.message;
    }
   });
   var ghaBtn=el('button',{type:'button'},'24/7 GitHub Action');
   ghaBtn.addEventListener('click',async function(){
    var ghaBox=document.getElementById('watch-gha-box');
    var msgBox=document.getElementById('watch-msg');
    if(!ghaBox)return;
    msgBox.textContent='Generating 24/7 GitHub Actions workflow for '+m.origin+'...';
    try{
     var data=await apiGet('/api/watch/monitors/'+m.id+'/github-action');
     clear(ghaBox);
     ghaBox.classList.remove('hidden');
     var hdr=el('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px'});
     hdr.appendChild(el('h3',{style:'margin:0'},'24/7 Cloud Watch GitHub Actions Workflow ('+data.filename+')'));
     var actsRow=el('div',{style:'display:flex;gap:6px;flex-wrap:wrap;align-items:center'});
     var copyBtn=el('button',{type:'button',className:'primary'},'Copy YAML');
     copyBtn.addEventListener('click',async function(){
      try{
       if(navigator.clipboard&&navigator.clipboard.writeText)await navigator.clipboard.writeText(data.yaml||'');
       msgBox.textContent='Copied GitHub Actions YAML to clipboard ('+data.filename+').';
      }catch(err){
       msgBox.textContent=err&&err.message?err.message:'Copy YAML from the workflow box below.';
      }
     });
     var dlBtn=el('button',{type:'button'},'Download .yml');
     dlBtn.addEventListener('click',function(){
      var blob=new Blob([data.yaml||''],{type:'text/yaml;charset=utf-8'});
      var url=URL.createObjectURL(blob);
      var a=document.createElement('a');
      a.href=url;
      a.download=String(data.filename||'reproleaf-watch.yml').split('/').pop();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      msgBox.textContent='Downloaded '+a.download;
     });
     var closeBtn=el('button',{type:'button'},'Close');
     closeBtn.addEventListener('click',function(){
      clear(ghaBox);
      ghaBox.classList.add('hidden');
     });
     actsRow.appendChild(copyBtn);
     actsRow.appendChild(dlBtn);
     actsRow.appendChild(closeBtn);
     hdr.appendChild(actsRow);
     ghaBox.appendChild(hdr);
     var secTxt=Array.isArray(data.requiredSecrets)&&data.requiredSecrets.length?data.requiredSecrets.join(', '):'None';
     ghaBox.appendChild(el('div',{className:'muted',style:'font-size:12px;margin-bottom:8px'},'Schedule: '+data.cron+' | Required GitHub Repo Secrets: '+secTxt));
     ghaBox.appendChild(el('textarea',{id:'watch-gha-yaml',readonly:'readonly',rows:'14',style:'width:100%;font-family:monospace;font-size:12px;background:#0f172a;color:#e2e8f0;padding:10px;border-radius:6px;border:1px solid #334155'},data.yaml||''));
     msgBox.textContent='Generated GitHub Actions cron workflow for '+data.origin+'.';
    }catch(err){
     msgBox.textContent=err.message;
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
   acts.appendChild(testAlertBtn);
   acts.appendChild(ghaBtn);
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

 function destroyChartsByPrefix(prefix){
  Object.keys(state.charts).forEach(function(id){
   if(id.indexOf(prefix)===0)destroyCharts([id]);
  });
 }

 function compactNum(raw){
  var n=Number(raw);
  if(!Number.isFinite(n))return '-';
  var abs=Math.abs(n);
  if(abs>=1000000)return (n/1000000).toFixed(1).replace(/\.0$/,'')+'M';
  if(abs>=1000)return (n/1000).toFixed(1).replace(/\.0$/,'')+'K';
  return String(Math.round(n*10)/10);
 }

 function signedDeltaEl(raw,suffix){
  if(raw===null||raw===undefined||!Number.isFinite(Number(raw))||Number(raw)===0)return null;
  var n=Number(raw);
  var prefix=n>0?'+':'';
  var cls=n>0?'pos':'neg';
  return el('span',{className:'ah-delta '+cls},prefix+compactNum(n)+(suffix||''));
 }

 function scriptableGradient(rgb,alphaTop){
  return function(context){
   var chart=context&&context.chart;
   var area=chart&&chart.chartArea;
   if(!area)return 'rgba('+rgb+','+String(alphaTop)+')';
   var g=chart.ctx.createLinearGradient(0,area.top,0,area.bottom);
   g.addColorStop(0,'rgba('+rgb+','+String(alphaTop)+')');
   g.addColorStop(1,'rgba('+rgb+',0.01)');
   return g;
  };
 }

 var STACKED_POS_META=[
  {key:'top3',label:'Top 3',color:'#eab308',rgb:'234,179,8'},
  {key:'top10',label:'4-10',color:'#2563eb',rgb:'37,99,235'},
  {key:'top20',label:'11-20',color:'#38bdf8',rgb:'56,189,248'},
  {key:'top50',label:'21-50',color:'#7dd3fc',rgb:'125,211,252'},
  {key:'beyond50',label:'51+',color:'#bae6fd',rgb:'186,230,253'}
 ];

 function renderStackedPositionBlock(parentEl,title,canvasId,timeSeries,enabledMap,heightPx){
  var wrap=el('div',{className:'sr-chart-block'});
  var head=el('div',{className:'sr-chart-head'});
  head.appendChild(el('h3',{className:'sr-chart-title'},title));
  var bar=el('div',{className:'sr-series-bar'});
  STACKED_POS_META.forEach(function(m,idx){
   var lbl=el('label',{className:'sr-series-toggle'});
   var chk=el('input',{type:'checkbox'});
   chk.checked=enabledMap[m.key]!==false;
   chk.addEventListener('change',function(){
    enabledMap[m.key]=chk.checked;
    var ch=state.charts[canvasId];
    if(ch){
     ch.setDatasetVisibility(idx,chk.checked);
     ch.update();
    }
   });
   lbl.appendChild(chk);
   lbl.appendChild(el('span',{className:'sr-series-dot',style:'background:'+m.color}));
   lbl.appendChild(el('span',null,m.label));
   bar.appendChild(lbl);
  });
  head.appendChild(bar);
  wrap.appendChild(head);
  var box=el('div',{className:'chart-box',style:'height:'+String(heightPx||205)+'px'});
  box.appendChild(el('canvas',{id:canvasId}));
  wrap.appendChild(box);
  parentEl.appendChild(wrap);

  var rows=Array.isArray(timeSeries)?timeSeries:[];
  drawChart(canvasId,{
   type:'line',
   data:{
    labels:rows.map(function(r){return r.date;}),
    datasets:STACKED_POS_META.map(function(m){
     return {
      label:m.label,
      data:rows.map(function(r){return Number(r[m.key]||0);}),
      borderColor:m.color,
      backgroundColor:scriptableGradient(m.rgb,0.42),
      borderWidth:1.6,
      fill:'stack',
      tension:0.25,
      pointRadius:0,
      pointHoverRadius:4,
      hidden:enabledMap[m.key]===false
     };
    })
   },
   options:{
    interaction:{mode:'index',intersect:false},
    plugins:{legend:{display:false}},
    scales:{
     x:{grid:{display:false},ticks:{maxTicksLimit:7,color:'#9ca3af',font:{size:10.5}}},
     y:{stacked:true,position:'right',beginAtZero:true,border:{display:false},grid:{color:'#eef0f4'},ticks:{precision:0,color:'#9ca3af',font:{size:10.5}}}
    }
   }
  });
 }

 function drawSparklineCanvas(canvasId,points,hexColor,rgb,minBound,maxBound){
  var safePts=Array.isArray(points)?points:[];
  if(safePts.length===1)safePts=[safePts[0],safePts[0]];
  drawChart(canvasId,{
   type:'line',
   data:{
    labels:safePts.map(function(p,i){return p.date||String(i);}),
    datasets:[{
     data:safePts.map(function(p){return Number(p.value??0);}),
     borderColor:hexColor,
     backgroundColor:scriptableGradient(rgb,0.24),
     borderWidth:1.8,
     fill:true,
     tension:0.25,
     pointRadius:0,
     pointHoverRadius:3
    }]
   },
   options:{
    plugins:{legend:{display:false},tooltip:{enabled:safePts.length>0}},
    scales:{
     x:{display:false},
     y:{
      display:false,
      ...(typeof minBound==='number'?{min:minBound}:{}),
      ...(typeof maxBound==='number'?{max:maxBound}:{})
     }
    }
   }
  });
 }

 function renderAhrefsProjectCard(card,cardIdx,pendingCharts){
  var elCard=el('div',{className:'ah-card'});
  var head=el('div',{className:'ah-card-head'});
  var brand=el('div',{className:'ah-brand'});
  var mono=(card.name||card.host||'S').trim().charAt(0).toUpperCase();
  brand.appendChild(el('div',{className:'ah-icon'},mono));
  var titleBox=el('div');
  titleBox.appendChild(el('div',{className:'ah-title'},card.name||card.host));
  titleBox.appendChild(el('div',{className:'ah-origin'},card.origin));
  brand.appendChild(titleBox);
  head.appendChild(brand);

  var acts=el('div',{className:'ah-actions'});
  if(card.snapshotId){
   var btnUrls=el('button',{type:'button',className:'ah-btn'},'URLs');
   btnUrls.addEventListener('click',function(){
    state.snapshotId=card.snapshotId;
    state.tab='pages';
    updateTabUi();
    loadActiveTab();
   });
   acts.appendChild(btnUrls);
  }
  if(card.rankProjectId){
   var btnRanks=el('button',{type:'button',className:'ah-btn'},'Rank Tracker');
   btnRanks.addEventListener('click',function(){
    state.rankProjectId=card.rankProjectId;
    state.tab='ranks';
    updateTabUi();
    loadActiveTab();
   });
   acts.appendChild(btnRanks);
  }
  var btnFocus=el('button',{type:'button',className:'ah-btn'},'Focus Domain');
  btnFocus.addEventListener('click',function(){
   state.snapshotId=card.snapshotId||null;
   state.execRankProjectId=card.rankProjectId||null;
   loadExecutiveOverview();
  });
  acts.appendChild(btnFocus);
  var compLabel=card.competitorCount>0?'Competitors ('+card.competitorCount+')':'+ Add Competitors';
  var btnComp=el('button',{type:'button',className:'ah-btn'},compLabel);
  btnComp.addEventListener('click',function(){
   if(card.snapshotId){
    state.snapshotId=card.snapshotId;
    var snapSel=document.getElementById('snapshot-select');
    if(snapSel)snapSel.value=String(card.snapshotId);
    loadOverview();
   }
   state.tab='competitors';
   updateTabUi();
   loadActiveTab();
  });
  acts.appendChild(btnComp);
  head.appendChild(acts);
  elCard.appendChild(head);

  var grid=el('div',{className:'ah-grid'});

  var c1=el('div',{className:'ah-col'});
  c1.appendChild(el('div',{className:'ah-col-lbl'},'Health Score'));
  var hsRow=el('div',{className:'ah-score-row'});
  var hs=card.healthScore;
  var pillCls=hs===null?'na':(hs>=85?'good':(hs>=65?'mid':'low'));
  hsRow.appendChild(el('span',{className:'ah-score-pill '+pillCls},hs===null?'-':String(hs)));
  var hsDelta=signedDeltaEl(card.healthDelta);
  if(hsDelta)hsRow.appendChild(hsDelta);
  c1.appendChild(hsRow);
  var crawlRows=el('div',{className:'ah-mini-rows'});
  [['Crawled',card.crawled],['Redirects',card.redirects],['Broken',card.broken],['Blocked',card.blocked]].forEach(function(pair){
   var mr=el('div',{className:'ah-mini-row'});
   mr.appendChild(el('span',{className:'ah-mini-k'},pair[0]));
   mr.appendChild(el('span',{className:'ah-mini-v'},compactNum(pair[1])));
   crawlRows.appendChild(mr);
  });
  c1.appendChild(crawlRows);
  grid.appendChild(c1);

  var c2=el('div',{className:'ah-col'});
  c2.appendChild(el('div',{className:'ah-col-lbl'},'AI / GEO Score'));
  var gsRow=el('div',{className:'ah-stat-row'});
  gsRow.appendChild(el('span',{className:'ah-stat-big'},card.geoScore!==null?String(card.geoScore):'-'));
  c2.appendChild(gsRow);
  var gSpark=el('div',{className:'ah-spark-row'});
  var gBox=el('div',{className:'ah-spark-box'});
  var geoId='ov-ah-geo-'+String(cardIdx);
  gBox.appendChild(el('canvas',{id:geoId}));
  var gAxis=el('div',{className:'ah-spark-axis'});
  gAxis.appendChild(el('span',null,'100'));
  gAxis.appendChild(el('span',null,'0'));
  gSpark.appendChild(gBox);
  gSpark.appendChild(gAxis);
  c2.appendChild(gSpark);
  grid.appendChild(c2);
  if(card.geoScore!==null){
   pendingCharts.push({id:geoId,pts:[{value:card.geoScore},{value:card.geoScore}],hex:'#7e22ce',rgb:'126,34,206',min:0,max:100});
  }

  var addMetricSparkCol=function(label,totalVal,deltaVal,series,hex,rgb,suffix){
   var col=el('div',{className:'ah-col'});
   col.appendChild(el('div',{className:'ah-col-lbl'},label));
   var sr=el('div',{className:'ah-stat-row'});
   sr.appendChild(el('span',{className:'ah-stat-big'},compactNum(totalVal)+(suffix||'')));
   var dNode=signedDeltaEl(deltaVal,suffix);
   if(dNode)sr.appendChild(dNode);
   col.appendChild(sr);
   var sRow=el('div',{className:'ah-spark-row'});
   var sBox=el('div',{className:'ah-spark-box'});
   var cId='ov-ah-'+label.toLowerCase().replace(/[^a-z0-9]/g,'')+'-'+String(cardIdx);
   sBox.appendChild(el('canvas',{id:cId}));
   sRow.appendChild(sBox);
   var vals=(Array.isArray(series)?series:[]).map(function(p){return Number(p.value||0);});
   var maxV=vals.length>0?Math.max.apply(null,vals):null;
   var minV=vals.length>0?Math.min.apply(null,vals):null;
   if(maxV!==null){
    var ax=el('div',{className:'ah-spark-axis'});
    ax.appendChild(el('span',null,compactNum(maxV)));
    ax.appendChild(el('span',null,compactNum(minV)));
    sRow.appendChild(ax);
    pendingCharts.push({id:cId,pts:series,hex:hex,rgb:rgb});
   }
   col.appendChild(sRow);
   grid.appendChild(col);
  };

  addMetricSparkCol('Impressions',card.impressionsTotal,card.impressionsDelta,card.impressionsSeries,'#2563eb','37,99,235','');
  addMetricSparkCol('Organic Clicks',card.clicksTotal,card.clicksDelta,card.clicksSeries,'#f97316','249,115,22','');
  addMetricSparkCol('Visibility',card.visibilityScore,card.visibilityDelta,card.visibilitySeries,'#f59e0b','245,158,11','%');

  var c6=el('div',{className:'ah-col'});
  c6.appendChild(el('div',{className:'ah-col-lbl'},'Tracked Keywords'));
  var kwRow=el('div',{className:'ah-stat-row'});
  kwRow.appendChild(el('span',{className:'ah-stat-big'},compactNum(card.trackedKeywords)));
  if(card.gainersCount>0)kwRow.appendChild(el('span',{className:'ah-delta pos'},'^ '+String(card.gainersCount)));
  if(card.losersCount>0)kwRow.appendChild(el('span',{className:'ah-delta neg'},'v '+String(card.losersCount)));
  c6.appendChild(kwRow);
  var bRows=el('div',{className:'ah-mini-rows'});
  var bData=card.buckets||{};
  var bDeltas=card.bucketDeltas||{};
  [
   ['# 1-3',bData.top3||0,bDeltas.top3||0],
   ['# 4-10',bData.top10||0,bDeltas.top10||0],
   ['# 11-20',bData.top20||0,bDeltas.top20||0],
   ['# 21+',bData.beyond20||0,bDeltas.beyond20||0]
  ].forEach(function(item){
   var mr=el('div',{className:'ah-mini-row'});
   mr.appendChild(el('span',{className:'ah-mini-k'},item[0]));
   var right=el('span',{style:'display:inline-flex;gap:5px;align-items:baseline'});
   right.appendChild(el('span',{className:'ah-mini-v'},compactNum(item[1])));
   var bd=signedDeltaEl(item[2]);
   if(bd)right.appendChild(bd);
   mr.appendChild(right);
   bRows.appendChild(mr);
  });
  c6.appendChild(bRows);
  grid.appendChild(c6);

  elCard.appendChild(grid);
  return elCard;
 }

 function renderSemrushSection(sec,active){
  var topGrid=el('div',{className:'sr-top-grid'});

  var aiCard=el('div',{className:'sr-card'});
  aiCard.appendChild(el('span',{className:'sr-tag sr-tag-ai'},'AI Search'));
  var aiBody=el('div',{className:'sr-ai-body'});
  var gaugeWrap=el('div',{className:'sr-gauge-wrap'});
  gaugeWrap.appendChild(el('canvas',{id:'ov-sr-ai-gauge'}));
  var aiScore=active.aiSearch&&active.aiSearch.score!==null?active.aiSearch.score:null;
  gaugeWrap.appendChild(el('div',{className:'sr-gauge-val'},aiScore!==null?String(aiScore):'-'));
  var gaugeCol=el('div');
  gaugeCol.appendChild(gaugeWrap);
  gaugeCol.appendChild(el('div',{className:'sr-gauge-lbl'},'AI / GEO Score'));
  aiBody.appendChild(gaugeCol);

  var aiRows=el('div',{className:'ah-mini-rows',style:'margin-top:0;gap:6px'});
  var ai=active.aiSearch||{};
  [
   ['/llms.txt',ai.llmsTxtPresent===null?'-':(ai.llmsTxtPresent?'Present':'Missing')],
   ['AI Overview SERPs',String(ai.aiOverviewCount||0)],
   ['Indexable Pages',compactNum(ai.indexablePages||0)+' / '+compactNum(ai.crawledPages||0)],
   ['Open GEO Issues',String(ai.openGeoFindings||0)]
  ].forEach(function(pair){
   var mr=el('div',{className:'ah-mini-row'});
   mr.appendChild(el('span',{className:'ah-mini-k'},pair[0]));
   mr.appendChild(el('span',{className:'ah-mini-v',style:'color:#014cd9;font-weight:600'},pair[1]));
   aiRows.appendChild(mr);
  });
  aiBody.appendChild(aiRows);
  aiCard.appendChild(aiBody);
  topGrid.appendChild(aiCard);

  var seoCard=el('div',{className:'sr-card'});
  seoCard.appendChild(el('span',{className:'sr-tag sr-tag-seo'},'SEO'));
  var seoGrid=el('div',{className:'sr-seo-grid'});
  var seo=active.seo||{};

  var m1=el('div');
  m1.appendChild(el('div',{className:'sr-metric-lbl'},'Health Score'));
  var m1Val=el('div',{className:'sr-metric-val'});
  m1Val.appendChild(el('span',null,seo.healthScore!==null?String(seo.healthScore):'-'));
  var tierCls=seo.healthScore===null?'mid':(seo.healthScore>=85?'good':(seo.healthScore>=70?'mid':'low'));
  m1Val.appendChild(el('span',{className:'sr-tier-pill '+tierCls},seo.healthTier||'Uncrawled'));
  m1.appendChild(m1Val);
  seoGrid.appendChild(m1);

  var m2=el('div');
  m2.appendChild(el('div',{className:'sr-metric-lbl'},'Organic Clicks'));
  var m2Val=el('div',{className:'sr-metric-val link'});
  m2Val.appendChild(el('span',null,compactNum(seo.organicClicks||0)));
  var cd=signedDeltaEl(seo.clicksDelta);
  if(cd){cd.style.marginLeft='6px';m2Val.appendChild(cd);}
  m2.appendChild(m2Val);
  seoGrid.appendChild(m2);

  var m3=el('div');
  m3.appendChild(el('div',{className:'sr-metric-lbl'},'Organic Impressions'));
  var m3Val=el('div',{className:'sr-metric-val link'});
  m3Val.appendChild(el('span',null,compactNum(seo.organicImpressions||0)));
  var idl=signedDeltaEl(seo.impressionsDelta);
  if(idl){idl.style.marginLeft='6px';m3Val.appendChild(idl);}
  m3.appendChild(m3Val);
  seoGrid.appendChild(m3);

  var m4=el('div');
  m4.appendChild(el('div',{className:'sr-metric-lbl'},'Indexable Share'));
  var m4Row=el('div',{style:'display:flex;align-items:center'});
  var ringBox=el('div',{className:'sr-ring-mini'});
  ringBox.appendChild(el('canvas',{id:'ov-sr-idx-ring'}));
  m4Row.appendChild(ringBox);
  m4Row.appendChild(el('span',{className:'sr-metric-val'},seo.indexablePct!==null?(String(seo.indexablePct)+'%'):'-'));
  m4.appendChild(m4Row);
  seoGrid.appendChild(m4);

  var m5=el('div');
  m5.appendChild(el('div',{className:'sr-metric-lbl'},seo.referringDomains>0?'Keywords / Ref. Domains':'Tracked Keywords'));
  var m5Val=el('div',{className:'sr-metric-val link'},compactNum(seo.trackedKeywords||0)+(seo.referringDomains>0?(' / '+compactNum(seo.referringDomains)):''));
  m5.appendChild(m5Val);
  seoGrid.appendChild(m5);

  var m6=el('div');
  m6.appendChild(el('div',{className:'sr-metric-lbl'},'Avg SERP Position'));
  var m6Val=el('div',{className:'sr-metric-val'},seo.avgPosition!==null?('#'+String(seo.avgPosition)):'-');
  m6.appendChild(m6Val);
  seoGrid.appendChild(m6);

  seoCard.appendChild(seoGrid);
  topGrid.appendChild(seoCard);
  sec.appendChild(topGrid);

  var gaugeVal=aiScore!==null?aiScore:0;
  drawChart('ov-sr-ai-gauge',{
   type:'doughnut',
   data:{
    labels:['AI/GEO','Remaining'],
    datasets:[{
     data:[gaugeVal,Math.max(0,100-gaugeVal)],
     backgroundColor:[aiScore!==null?'#3b82f6':'#e5e7eb','#eef2ff'],
     borderWidth:0
    }]
   },
   options:{
    rotation:-90,
    circumference:180,
    cutout:'76%',
    plugins:{legend:{display:false},tooltip:{enabled:false}}
   }
  });

  var idxVal=seo.indexablePct!==null?seo.indexablePct:0;
  drawChart('ov-sr-idx-ring',{
   type:'doughnut',
   data:{
    labels:['Indexable','Non-Indexable'],
    datasets:[{
     data:[idxVal,Math.max(0,100-idxVal)],
     backgroundColor:[seo.indexablePct!==null?'#10b981':'#e5e7eb','#f3f4f6'],
     borderWidth:0
    }]
   },
   options:{
    cutout:'68%',
    plugins:{legend:{display:false},tooltip:{enabled:false}}
   }
  });

  var mainCard=el('div',{className:'sr-main-card'});
  var side=el('div',{className:'sr-side'});
  side.appendChild(el('h4',null,'SERP Positions Distribution'));
  var dRow=el('div',{className:'sr-donut-row'});
  var dBox=el('div',{className:'sr-donut-box'});
  dBox.appendChild(el('canvas',{id:'ov-sr-pos-donut'}));
  dRow.appendChild(dBox);
  var dList=el('div',{className:'ah-mini-rows',style:'flex:1;margin-top:0'});
  var dist=Array.isArray(active.positionDistribution)?active.positionDistribution:[];
  dist.forEach(function(item){
   var r=el('div',{className:'ah-mini-row'});
   var left=el('span',{style:'display:inline-flex;align-items:center;gap:6px'});
   left.appendChild(el('span',{className:'sr-series-dot',style:'background:'+item.color+';border-radius:50%;width:8px;height:8px'}));
   left.appendChild(el('span',{className:'ah-mini-k'},item.label));
   r.appendChild(left);
   r.appendChild(el('span',{className:'ah-mini-v'},String(item.count)+' ('+String(item.pct)+'%)'));
   dList.appendChild(r);
  });
  dRow.appendChild(dList);
  side.appendChild(dRow);

  if(Array.isArray(active.topPages)&&active.topPages.length>0){
   side.appendChild(el('h4',{style:'margin-top:14px'},'Top Ranking Pages'));
   var pageRows=el('div',{className:'ah-mini-rows',style:'gap:5px'});
   active.topPages.slice(0,6).forEach(function(pg){
    var pr=el('div',{className:'ah-mini-row'});
    var uLink=inspectBtn(pg.url);
    uLink.textContent=pg.path||pg.url;
    uLink.style.overflow='hidden';
    uLink.style.textOverflow='ellipsis';
    uLink.style.whiteSpace='nowrap';
    uLink.style.maxWidth='145px';
    pr.appendChild(uLink);
    pr.appendChild(el('span',{className:'ah-mini-v'},compactNum(pg.impressions)+' imp'));
    pageRows.appendChild(pr);
   });
   side.appendChild(pageRows);
  }
  mainCard.appendChild(side);

  var rightCol=el('div',{style:'min-width:0'});
  var rangeBar=el('div',{className:'sr-range-bar'});
  var rangeGroup=el('div',{className:'sr-range-group'});
  [14,30,60,90,180].forEach(function(d){
   var b=el('button',{type:'button',className:'sr-range-btn'+(Number(state.execDays)===d?' active':'')},String(d)+'D');
   b.addEventListener('click',function(){
    state.execDays=d;
    loadExecutiveOverview();
   });
   rangeGroup.appendChild(b);
  });
  rangeBar.appendChild(rangeGroup);
  rangeBar.appendChild(el('span',{className:'muted',style:'font-size:11.5px'},active.host+' · Daily Historical Trend'));
  rightCol.appendChild(rangeBar);

  var ts=Array.isArray(active.timeSeries)?active.timeSeries:[];
  if(ts.length===0){
   rightCol.appendChild(el('div',{className:'panel-box',style:'margin:0'},'Sync Google Search Console or import SERP snapshots in Rank Tracker to display daily traffic & stacked keyword position area charts.'));
  }else{
   var trBlock=el('div',{className:'sr-chart-block'});
   var trHead=el('div',{className:'sr-chart-head'});
   trHead.appendChild(el('h3',{className:'sr-chart-title'},'Organic Traffic & Visibility'));
   var trBar=el('div',{className:'sr-series-bar'});
   var trafficDefs=[
    {key:'clicks',label:'Clicks',color:'#2563eb'},
    {key:'impressions',label:'Impressions',color:'#10b981'},
    {key:'visibility',label:'Visibility %',color:'#f97316'}
   ];
   trafficDefs.forEach(function(td,idx){
    var lbl=el('label',{className:'sr-series-toggle'});
    var chk=el('input',{type:'checkbox'});
    chk.checked=state.execTrafficSeries[td.key]!==false;
    chk.addEventListener('change',function(){
     state.execTrafficSeries[td.key]=chk.checked;
     var ch=state.charts['ov-sr-traffic'];
     if(ch){
      ch.setDatasetVisibility(idx,chk.checked);
      ch.update();
     }
    });
    lbl.appendChild(chk);
    lbl.appendChild(el('span',{className:'sr-series-dot',style:'background:'+td.color}));
    lbl.appendChild(el('span',null,td.label));
    trBar.appendChild(lbl);
   });
   trHead.appendChild(trBar);
   trBlock.appendChild(trHead);
   var trBox=el('div',{className:'chart-box',style:'height:190px'});
   trBox.appendChild(el('canvas',{id:'ov-sr-traffic'}));
   trBlock.appendChild(trBox);
   rightCol.appendChild(trBlock);
  }
  mainCard.appendChild(rightCol);
  sec.appendChild(mainCard);

  if(ts.length>0){
   renderStackedPositionBlock(rightCol,'Keywords by SERP Position','ov-sr-keywords',ts,state.execKwSeries,205);
  }

  var hasPosData=dist.some(function(d){return d.count>0;});
  drawChart('ov-sr-pos-donut',{
   type:'doughnut',
   data:{
    labels:hasPosData?dist.map(function(d){return d.label;}):['No Data'],
    datasets:[{
     data:hasPosData?dist.map(function(d){return d.count;}):[1],
     backgroundColor:hasPosData?dist.map(function(d){return d.color;}):['#e5e7eb'],
     borderColor:'#ffffff',
     borderWidth:2
    }]
   },
   options:{
    cutout:'68%',
    plugins:{legend:{display:false},tooltip:{enabled:hasPosData}}
   }
  });

  if(ts.length>0){
   drawChart('ov-sr-traffic',{
    type:'line',
    data:{
     labels:ts.map(function(r){return r.date;}),
     datasets:[
      {
       label:'Clicks',
       data:ts.map(function(r){return Number(r.clicks||0);}),
       borderColor:'#2563eb',
       backgroundColor:scriptableGradient('37,99,235',0.22),
       borderWidth:2,
       fill:true,
       tension:0.25,
       pointRadius:0,
       pointHoverRadius:4,
       yAxisID:'yClicks',
       hidden:state.execTrafficSeries.clicks===false
      },
      {
       label:'Impressions',
       data:ts.map(function(r){return Number(r.impressions||0);}),
       borderColor:'#10b981',
       backgroundColor:scriptableGradient('16,185,129',0.14),
       borderWidth:2,
       fill:true,
       tension:0.25,
       pointRadius:0,
       pointHoverRadius:4,
       yAxisID:'y',
       hidden:state.execTrafficSeries.impressions===false
      },
      {
       label:'Visibility %',
       data:ts.map(function(r){return Number(r.visibilityScore||0);}),
       borderColor:'#f97316',
       backgroundColor:'transparent',
       borderWidth:1.8,
       borderDash:[4,3],
       fill:false,
       tension:0.25,
       pointRadius:0,
       pointHoverRadius:4,
       yAxisID:'y1',
       hidden:state.execTrafficSeries.visibility===false
      }
     ]
    },
    options:{
     interaction:{mode:'index',intersect:false},
     plugins:{legend:{display:false}},
     scales:{
      x:{grid:{display:false},ticks:{maxTicksLimit:7,color:'#9ca3af',font:{size:10.5}}},
      yClicks:{position:'left',beginAtZero:true,border:{display:false},grid:{drawOnChartArea:false},ticks:{precision:0,color:'#2563eb',font:{size:10.5}}},
      y:{position:'right',beginAtZero:true,border:{display:false},grid:{color:'#eef0f4'},ticks:{precision:0,color:'#10b981',font:{size:10.5}}},
      y1:{display:false,min:0,max:100}
     }
    }
   });
  }
 }

 function renderDashboardCharts(){
  var sec=document.getElementById('dashboard-section');
  if(!sec)return;
  destroyChartsByPrefix('ov-');
  destroyCharts(['chart-trend','chart-status','chart-depth','chart-hints','chart-ttfb']);
  clear(sec);

  var ex=state.execData;
  var ov=state.overview;
  var cards=(ex&&Array.isArray(ex.domainCards))?ex.domainCards:[];

  if(cards.length===0&&!ov){
   var box=el('div',{id:'onboarding-card',className:'panel-box'});
   box.appendChild(el('h3',{style:'margin-top:0'},'Welcome to Reproleaf Workbench'));
   box.appendChild(el('p',{className:'muted',style:'margin:4px 0 12px'},'Run a site crawl above, connect a Rank Tracker project, or load an offline interactive demo workspace with Ahrefs/Semrush charts, backlinks, competitor gaps, Core Web Vitals, and 24/7 watch data.'));
   var btnRow=el('div',{style:'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px'});
   var demoBtn=el('button',{type:'button',id:'demo-seed-btn',className:'primary'},'Load Interactive Demo Workspace');
   var urlFocusBtn=el('button',{type:'button',id:'demo-focus-url-btn'},'Run Live Audit on Your Site');
   var seedMsg=el('span',{id:'demo-seed-msg',className:'muted',style:'font-size:12px'},'');
   demoBtn.addEventListener('click',async function(){
    demoBtn.disabled=true;
    seedMsg.textContent='Loading demo snapshots, ranks, backlinks, competitor gaps, and CWV...';
    try{
     await apiMutate('POST','/api/workspace/demo-seed',{});
     seedMsg.textContent='Demo workspace loaded.';
     await refreshSnapshots(true);
    }catch(err){
     seedMsg.textContent=err.message;
     demoBtn.disabled=false;
    }
   });
   urlFocusBtn.addEventListener('click',function(){
    var inp=document.getElementById('audit-url');
    if(inp){
     inp.focus();
     inp.select();
    }
   });
   btnRow.appendChild(demoBtn);
   btnRow.appendChild(urlFocusBtn);
   btnRow.appendChild(seedMsg);
   box.appendChild(btnRow);
   var guideGrid=el('div',{className:'sr-seo-grid'});
   [
    ['Site & AI/GEO Audit','Crawl up to 25,000 URLs locally in SQLite WAL with PageRank, canonicals, /llms.txt, and AI bot rules.'],
    ['Traffic, Ranks & Gap','Overlay GSC & GA4 traffic, track daily SERP positions, audit backlinks, and uncover missing competitor keywords.'],
    ['Reports, Watch & CWV','Export standalone print/PDF Client Reports v2, run Sitemap vs Crawl diffs, push IndexNow, and monitor 24/7 alerts.']
   ].forEach(function(item){
    var col=el('div',{className:'sr-card'});
    col.appendChild(el('strong',{style:'display:block;margin-bottom:4px'},item[0]));
    col.appendChild(el('span',{className:'muted',style:'font-size:12px'},item[1]));
    guideGrid.appendChild(col);
   });
   box.appendChild(guideGrid);
   sec.appendChild(box);
   return;
  }

  var pendingSparks=[];
  cards.forEach(function(card,idx){
   sec.appendChild(renderAhrefsProjectCard(card,idx,pendingSparks));
  });
  pendingSparks.forEach(function(sp){
   drawSparklineCanvas(sp.id,sp.pts,sp.hex,sp.rgb,sp.min,sp.max);
  });

  if(ex&&ex.activeDomain){
   renderSemrushSection(sec,ex.activeDomain);
  }

  if(!ov)return;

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
     {label:'Overall Score',data:trend.map(function(pt){return pt.overallScore??0;}),borderColor:'#014cd9',backgroundColor:scriptableGradient('1,76,217',0.16),fill:true,tension:0.25,pointRadius:4},
     {label:'Technical Score',data:trend.map(function(pt){return pt.technicalScore??0;}),borderColor:'#157347',backgroundColor:'transparent',tension:0.25,pointRadius:3},
     {label:'AI & GEO Score',data:trend.map(function(pt){return pt.geoScore??null;}),borderColor:'#b45309',backgroundColor:'transparent',borderDash:[4,4],tension:0.25,pointRadius:3}
    ]
   },
   options:{
    plugins:{legend:{position:'bottom',labels:{boxWidth:12,font:{size:11}}}},
    scales:{y:{min:0,max:100,position:'right',border:{display:false},grid:{color:'#eef0f4'},ticks:{color:'#6b7280',font:{size:11}}},x:{grid:{display:false},ticks:{color:'#6b7280',font:{size:11}}}}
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
    scales:{y:{beginAtZero:true,position:'right',border:{display:false},grid:{color:'#eef0f4'},ticks:{precision:0,color:'#6b7280',font:{size:11}}},x:{grid:{display:false},ticks:{color:'#6b7280',font:{size:11}}}}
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
    scales:{x:{beginAtZero:true,grid:{color:'#eef0f4'},ticks:{precision:0,color:'#6b7280',font:{size:11}}},y:{grid:{display:false},ticks:{color:'#111111',font:{size:11}}}},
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
    scales:{y:{beginAtZero:true,position:'right',border:{display:false},grid:{color:'#eef0f4'},ticks:{precision:0,color:'#6b7280',font:{size:11}}},x:{grid:{display:false},ticks:{color:'#6b7280',font:{size:11}}}}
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

 function updateTrafficModeUi(){
  var mode=state.trafficMode||'csv';
  var isApi=mode==='api';
  var isInsights=mode==='insights';
  var csvBtn=document.getElementById('tr-mode-csv');
  var apiBtn=document.getElementById('tr-mode-api');
  var insBtn=document.getElementById('tr-mode-insights');
  var csvWrap=document.getElementById('tr-csv-wrap');
  var apiWrap=document.getElementById('tr-api-wrap');
  var insWrap=document.getElementById('tr-insights-wrap');
  var insCards=document.getElementById('tr-insights-cards');
  var kpis=document.getElementById('tr-kpis');
  var charts=document.getElementById('tr-charts');
  var tables=document.getElementById('tr-tables');
  if(csvBtn)csvBtn.className=(!isApi&&!isInsights)?'primary':'';
  if(apiBtn)apiBtn.className=isApi?'primary':'';
  if(insBtn)insBtn.className=isInsights?'primary':'';
  if(csvWrap)csvWrap.classList.toggle('hidden',isApi||isInsights);
  if(apiWrap)apiWrap.classList.toggle('hidden',!isApi);
  if(insWrap)insWrap.classList.toggle('hidden',!isInsights);
  if(insCards)insCards.classList.toggle('hidden',!isInsights);
  if(kpis&&isInsights)kpis.classList.add('hidden');
  if(charts&&isInsights)charts.classList.add('hidden');
  if(tables&&isInsights)tables.classList.add('hidden');
  if(tables&&!isInsights)tables.classList.remove('hidden');
  if(!state.meta?.allowNetwork&&document.getElementById('tr-sync-btn')){
   document.getElementById('tr-sync-btn').disabled=true;
   var am=document.getElementById('tr-api-msg');
   if(am)am.textContent='Start UI with --allow-network to query Google APIs directly.';
  }
  if(!state.meta?.allowNetwork&&document.getElementById('tr-ins-sync-btn')){
   document.getElementById('tr-ins-sync-btn').disabled=true;
  }
 }

 function renderTrafficOverlay(){
  var kpiBox=document.getElementById('tr-kpis');
  var chartsBox=document.getElementById('tr-charts');
  var tablesBox=document.getElementById('tr-tables');
  if(!kpiBox||!chartsBox||!tablesBox)return;
  destroyCharts(['traffic-depth','traffic-quickwins','traffic-pages','traffic-ttfb']);
  clear(kpiBox);
  clear(chartsBox);
  clear(tablesBox);

  var data=state.trafficData;
  if(!data||!data.snapshotId){
   kpiBox.classList.add('hidden');
   chartsBox.classList.add('hidden');
   tablesBox.appendChild(el('div',{className:'panel-box'},'Run a site crawl first to overlay Search Console and GA4 metrics onto crawled URLs.'));
   return;
  }
  if(!data.hasTraffic||!data.overlay){
   kpiBox.classList.add('hidden');
   chartsBox.classList.add('hidden');
   tablesBox.appendChild(el('div',{className:'panel-box'},'No GSC or GA4 traffic data linked to snapshot #'+data.snapshotId+' yet. Import CSV or run Live API Sync above.'));
   return;
  }

  var ov=data.overlay;
  var sum=ov.summary||{};
  kpiBox.classList.remove('hidden');
  [
   ['GSC Clicks',String(sum.totalClicks||0),'Impr: '+String(sum.totalImpressions||0)],
   ['Avg CTR / Pos',((sum.avgCtr||0)*100).toFixed(1)+'% · #'+(sum.avgPosition||0),'Queries: '+String(sum.totalQueryRows||0)],
   ['GA4 Sessions',String(sum.totalSessions||0),'Conv: '+String(sum.totalConversions||0)],
   ['Matched Crawl URLs',String(sum.matchedUrls||0)+' / '+String(data.crawledPages||0),'Unmatched: '+String(sum.unmatchedTrafficUrls||0)],
   ['Impacted Findings',String(sum.trafficImpactedFindings||0),'Crawl Waste URLs: '+String(sum.crawlWasteUrls||0)]
  ].forEach(function(item){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},item[0]));
   c.appendChild(el('div',{className:'kpi-val'},item[1]));
   c.appendChild(el('div',{className:'kpi-sub'},item[2]));
   kpiBox.appendChild(c);
  });

  chartsBox.classList.remove('hidden');
  chartsBox.appendChild(createChartCard('Clicks & Impressions by Crawl Depth','traffic-depth',190));
  chartsBox.appendChild(createChartCard('Quick Wins Map (Position vs Impressions)','traffic-quickwins',190));
  chartsBox.appendChild(createChartCard('Top Landing Pages: Clicks vs Sessions','traffic-pages',200));
  chartsBox.appendChild(createChartCard('Traffic by Server TTFB Latency','traffic-ttfb',200));

  var depthRows=Array.isArray(ov.byDepth)?ov.byDepth:[];
  drawChart('traffic-depth',{
   type:'bar',
   data:{
    labels:depthRows.map(function(d){return d.label;}),
    datasets:[
     {label:'GSC Clicks',data:depthRows.map(function(d){return d.clicks;}),backgroundColor:'#014cd9',borderRadius:2,yAxisID:'y'},
     {label:'GSC Impressions',data:depthRows.map(function(d){return d.impressions;}),backgroundColor:'#94a3b8',borderRadius:2,yAxisID:'y1'}
    ]
   },
   options:{
    plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}},
    scales:{
     x:{grid:{display:false},ticks:{color:'#6b7280',font:{size:11}}},
     y:{type:'linear',position:'left',beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#014cd9',font:{size:11}}},
     y1:{type:'linear',position:'right',beginAtZero:true,grid:{drawOnChartArea:false},ticks:{precision:0,color:'#6b7280',font:{size:11}}}
    }
   }
  });

  var qwPts=(Array.isArray(ov.quickWins)?ov.quickWins:[]).slice(0,25).map(function(q){
   return {x:q.position,y:q.impressions,query:q.query,upside:q.upsideClicks};
  });
  drawChart('traffic-quickwins',{
   type:'scatter',
   data:{
    datasets:[{
     label:'Quick Win Queries',
     data:qwPts,
     backgroundColor:'#157347',
     pointRadius:5,
     pointHoverRadius:7
    }]
   },
   options:{
    plugins:{
     legend:{display:false},
     tooltip:{
      callbacks:{
       label:function(ctx){
        var pt=qwPts[ctx.dataIndex];
        return pt?(pt.query+' — pos #'+pt.x+', '+pt.y+' impr (+'+pt.upside+' upside)'):'';
       }
      }
     }
    },
    scales:{
     x:{min:1,max:22,title:{display:true,text:'Avg Position',font:{size:11}},grid:{color:'#ebedf0'},ticks:{color:'#6b7280',font:{size:11}}},
     y:{beginAtZero:true,title:{display:true,text:'Impressions',font:{size:11}},grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:11}}}
    }
   }
  });

  var topPages=(Array.isArray(ov.topPages)?ov.topPages:[]).slice(0,8);
  drawChart('traffic-pages',{
   type:'bar',
   data:{
    labels:topPages.map(function(p){return String(p.path||p.url||'').slice(0,28);}),
    datasets:[
     {label:'GSC Clicks',data:topPages.map(function(p){return p.clicks;}),backgroundColor:'#014cd9',borderRadius:2},
     {label:'GA4 Sessions',data:topPages.map(function(p){return p.sessions;}),backgroundColor:'#157347',borderRadius:2}
    ]
   },
   options:{
    indexAxis:'y',
    plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}},
    scales:{
     x:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:11}}},
     y:{grid:{display:false},ticks:{color:'#374151',font:{size:10.5}}}
    }
   }
  });

  var ttfbRows=Array.isArray(ov.byTtfb)?ov.byTtfb:[];
  drawChart('traffic-ttfb',{
   type:'bar',
   data:{
    labels:ttfbRows.map(function(t){return t.label;}),
    datasets:[
     {label:'Impressions',data:ttfbRows.map(function(t){return t.impressions;}),backgroundColor:'#b45309',borderRadius:2},
     {label:'GA4 Sessions',data:ttfbRows.map(function(t){return t.sessions;}),backgroundColor:'#014cd9',borderRadius:2}
    ]
   },
   options:{
    plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}},
    scales:{
     x:{grid:{display:false},ticks:{color:'#6b7280',font:{size:11}}},
     y:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:11}}}
    }
   }
  });

  if(Array.isArray(ov.impactedIssues)&&ov.impactedIssues.length>0){
   var issCard=el('div',{className:'panel-box'});
   issCard.appendChild(el('h3',null,'Traffic-Weighted Technical Issues ('+ov.impactedIssues.length+')'));
   issCard.appendChild(buildTable(
    ['Severity','Code','Impr','Clicks','Sessions','Pos','URL & Finding'],
    ov.impactedIssues.map(function(it){
     var cell=el('div');
     cell.appendChild(inspectBtn(it.url));
     cell.appendChild(el('div',{className:'muted',style:'font-size:11.5px;margin-top:2px'},it.message));
     return [
      sevBadge(it.severity),
      it.code,
      String(it.impressions),
      String(it.clicks),
      String(it.sessions),
      it.position?'#'+it.position:'-',
      cell
     ];
    })
   ));
   tablesBox.appendChild(issCard);
  }

  if(Array.isArray(ov.quickWins)&&ov.quickWins.length>0){
   var qwCard=el('div',{className:'panel-box'});
   qwCard.appendChild(el('h3',null,'GSC Quick Wins (Positions 4-20)'));
   qwCard.appendChild(buildTable(
    ['Query','Pos','Impr','Clicks','CTR','Est. Upside','Landing URL'],
    ov.quickWins.map(function(q){
     return [
      q.query,
      '#'+q.position,
      String(q.impressions),
      String(q.clicks),
      ((q.ctr||0)*100).toFixed(1)+'%',
      '+'+String(q.upsideClicks),
      q.url?inspectBtn(q.url):'-'
     ];
    })
   ));
   tablesBox.appendChild(qwCard);
  }

  if(Array.isArray(ov.crawlWaste)&&ov.crawlWaste.length>0){
   var cwCard=el('div',{className:'panel-box'});
   cwCard.appendChild(el('h3',null,'Zero-Traffic Crawled Pages (Indexable 2xx, 0 Impr, 0 Sessions)'));
   cwCard.appendChild(buildTable(
    ['URL','Depth','Words','TTFB','Inlinks'],
    ov.crawlWaste.map(function(w){
     return [
      inspectBtn(w.url),
      String(w.depth),
      String(w.wordCount),
      String(w.ttfbMs)+'ms',
      String(w.incomingCount)
     ];
    })
   ));
   tablesBox.appendChild(cwCard);
  }
 }

 function renderGoogleOAuthStatus(data){
  var statusEl=document.getElementById('tr-oauth-status');
  var redirEl=document.getElementById('tr-oauth-redirect');
  var connBtn=document.getElementById('tr-oauth-connect-btn');
  var discBtn=document.getElementById('tr-oauth-disconnect-btn');
  var msgEl=document.getElementById('tr-oauth-msg');
  var apiMsgEl=document.getElementById('tr-api-msg');
  if(!statusEl||!data)return;
  if(redirEl&&data.redirectUri)redirEl.textContent=data.redirectUri;
  var connected=Boolean(data.connected);
  statusEl.textContent=connected?'Connected':(data.hasConfig?'App Saved':'Not Connected');
  statusEl.className='badge '+(connected?'b-ok':'b-warn');
  var canNet=data.allowNetwork!==undefined?Boolean(data.allowNetwork):Boolean(state.meta&&state.meta.allowNetwork);
  if(connBtn){
   connBtn.disabled=!canNet;
   connBtn.textContent=connected?'Reconnect Google Account':'Connect Google Account';
  }
  if(discBtn)discBtn.classList.toggle('hidden',!connected&&!data.hasConfig);
  if(msgEl){
   if(connected){
    msgEl.textContent='Connected via Google OAuth'+(data.clientIdMasked?' ('+data.clientIdMasked+')':'')+(data.hasRefreshToken?' with offline auto-refresh.':'.');
   }else if(data.hasConfig){
    msgEl.textContent='OAuth App saved ('+(data.clientIdMasked||'')+'). Add the Loopback Redirect URI in Google Cloud Console and click Connect Google Account.';
   }else if(!canNet){
    msgEl.textContent='Google OAuth sign-in is disabled in --offline mode.';
   }else{
    msgEl.textContent='Authorize read-only Search Console & GA4 scopes via loopback PKCE without managing service-account key files.';
   }
  }
  if(apiMsgEl&&connected){
   apiMsgEl.textContent='Google OAuth connected — leave Service Account blank and click Sync Live GSC / GA4 directly.';
  }
 }

 async function loadGoogleOAuthStatus(){
  try{
   var data=await apiGet('/api/auth/google/status');
   renderGoogleOAuthStatus(data);
   return data;
  }catch(_e){
   return null;
  }
 }

 function renderGscInsights(){
  var box=document.getElementById('tr-insights-cards');
  if(!box)return;
  if(Array.isArray(state.gscInsightChartIds)&&state.gscInsightChartIds.length){
   destroyCharts(state.gscInsightChartIds);
  }
  state.gscInsightChartIds=[];
  clear(box);
  var data=state.gscInsightsData;
  var projects=(data&&Array.isArray(data.projects))?data.projects:[];
  if(projects.length===0){
   var emptyBox=el('div',{className:'panel-box'});
   emptyBox.appendChild(el('strong',null,'No multi-property GSC Insights cached yet.'));
   emptyBox.appendChild(el('p',{className:'muted',style:'margin:6px 0 0;font-size:12px'},'Connect Google OAuth in Live Google API Sync tab and click Sync All GSC Properties, or click Load Demo Workspace on Overview to preview 3 sample properties.'));
   box.appendChild(emptyBox);
   return;
  }

  projects.forEach(function(proj,idx){
   var card=el('div',{className:'panel-box'});
   var hdr=el('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px'});
   var titleWrap=el('div',null);
   titleWrap.appendChild(el('strong',{style:'font-size:15px'},proj.name||proj.siteUrl));
   titleWrap.appendChild(el('div',{className:'muted',style:'font-size:11.5px'},proj.siteUrl));
   hdr.appendChild(titleWrap);
   var badgeRow=el('div',{style:'display:flex;gap:6px;align-items:center'});
   badgeRow.appendChild(el('span',{className:'badge b-ok'},proj.permissionLevel||'GSC'));
   if(data.isDemo)badgeRow.appendChild(el('span',{className:'badge b-warn'},'Demo Data'));
   hdr.appendChild(badgeRow);
   card.appendChild(hdr);

   if(proj.error){
    card.appendChild(el('p',{className:'muted',style:'color:#b91c1c;font-size:12px'},proj.error));
    box.appendChild(card);
    return;
   }

   var canvasId='gsc-ins-chart-'+idx;
   state.gscInsightChartIds.push(canvasId);
   var statsRow=el('div',{style:'display:flex;gap:18px;flex-wrap:wrap;align-items:center;margin-bottom:10px;padding:8px 10px;border-radius:6px;background:#f8fafc;border:1px solid #e5e7eb'});

   var clkToggle=el('input',{type:'checkbox',checked:'checked'});
   var clkWrap=el('label',{style:'display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:12px'});
   clkWrap.appendChild(clkToggle);
   clkWrap.appendChild(el('span',{style:'color:#014cd9;font-weight:700'},'Clicks: '+String(proj.totalClicks||0)));
   if(proj.clicksDeltaPct!==null&&proj.clicksDeltaPct!==undefined){
    var cdSign=proj.clicksDeltaPct>=0?'+':'';
    clkWrap.appendChild(el('span',{className:'badge '+(proj.clicksDeltaPct>=0?'b-ok':'b-warn')},cdSign+String(proj.clicksDeltaPct)+'%'));
   }
   statsRow.appendChild(clkWrap);

   var impToggle=el('input',{type:'checkbox',checked:'checked'});
   var impWrap=el('label',{style:'display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:12px'});
   impWrap.appendChild(impToggle);
   impWrap.appendChild(el('span',{style:'color:#7c3aed;font-weight:700'},'Impressions: '+String(proj.totalImpressions||0)));
   if(proj.impressionsDeltaPct!==null&&proj.impressionsDeltaPct!==undefined){
    var idSign=proj.impressionsDeltaPct>=0?'+':'';
    impWrap.appendChild(el('span',{className:'badge '+(proj.impressionsDeltaPct>=0?'b-ok':'b-warn')},idSign+String(proj.impressionsDeltaPct)+'%'));
   }
   statsRow.appendChild(impWrap);

   statsRow.appendChild(el('span',{className:'muted',style:'font-size:12px'},'Avg CTR: '+String(proj.avgCtr||0)+'%'));
   statsRow.appendChild(el('span',{className:'muted',style:'font-size:12px'},'Avg Pos: #'+String(proj.avgPosition||0)));
   card.appendChild(statsRow);

   var canvasWrap=el('div',{style:'position:relative;height:175px'});
   canvasWrap.appendChild(el('canvas',{id:canvasId}));
   card.appendChild(canvasWrap);
   box.appendChild(card);

   var series=Array.isArray(proj.series)?proj.series:[];
   if(series.length>0){
    var chart=drawChart(canvasId,{
     type:'line',
     data:{
      labels:series.map(function(s){return String(s.date||'').slice(5);}),
      datasets:[
       {label:'Clicks',data:series.map(function(s){return Number(s.clicks||0);}),borderColor:'#014cd9',backgroundColor:scriptableGradient('1,76,217',0.12),fill:true,tension:0.25,pointRadius:2,yAxisID:'y'},
       {label:'Impressions',data:series.map(function(s){return Number(s.impressions||0);}),borderColor:'#7c3aed',backgroundColor:'transparent',tension:0.25,pointRadius:2,yAxisID:'y1'}
      ]
     },
     options:{
      maintainAspectRatio:false,
      interaction:{mode:'index',intersect:false},
      plugins:{legend:{display:false}},
      scales:{
       x:{grid:{display:false},ticks:{maxTicksLimit:8,color:'#6b7280',font:{size:10}}},
       y:{position:'left',beginAtZero:true,grid:{color:'#eef0f4'},ticks:{color:'#014cd9',font:{size:10}}},
       y1:{position:'right',beginAtZero:true,grid:{drawOnChartArea:false},ticks:{color:'#7c3aed',font:{size:10}}}
      }
     }
    });
    if(chart){
     clkToggle.addEventListener('change',function(){
      chart.setDatasetVisibility(0,clkToggle.checked);
      chart.update();
     });
     impToggle.addEventListener('change',function(){
      chart.setDatasetVisibility(1,impToggle.checked);
      chart.update();
     });
    }
   }
  });
 }

 async function loadGscInsights(){
  try{
   state.gscInsightsData=await apiGet('/api/gsc/insights');
   renderGscInsights();
  }catch(err){
   var msg=document.getElementById('tr-ins-msg');
   if(msg)msg.textContent=err.message;
  }
 }

 async function loadTrafficOverlay(){
  updateTrafficModeUi();
  await loadGoogleOAuthStatus();
  if(state.trafficMode==='insights'){
   await loadGscInsights();
   return;
  }
  try{
   var q=state.snapshotId?'?snapshotId='+encodeURIComponent(String(state.snapshotId)):'';
   state.trafficData=await apiGet('/api/workspace/traffic'+q);
   renderTrafficOverlay();
  }catch(err){
   var tablesBox=document.getElementById('tr-tables');
   if(tablesBox){
    clear(tablesBox);
    tablesBox.appendChild(el('div',{className:'panel-box'},err.message));
   }
  }
 }

 function updateRankModeUi(){
  var gscBtn=document.getElementById('rk-mode-gsc');
  var impBtn=document.getElementById('rk-mode-import');
  var kwBtn=document.getElementById('rk-mode-kw');
  var gscWrap=document.getElementById('rk-gsc-wrap');
  var impWrap=document.getElementById('rk-import-wrap');
  var kwWrap=document.getElementById('rk-kw-wrap');
  if(gscBtn)gscBtn.className=state.rankMode==='gsc'?'primary':'';
  if(impBtn)impBtn.className=state.rankMode==='import'?'primary':'';
  if(kwBtn)kwBtn.className=state.rankMode==='kw'?'primary':'';
  if(gscWrap)gscWrap.classList.toggle('hidden',state.rankMode!=='gsc');
  if(impWrap)impWrap.classList.toggle('hidden',state.rankMode!=='import');
  if(kwWrap)kwWrap.classList.toggle('hidden',state.rankMode!=='kw');
  if(!state.meta?.allowNetwork&&document.getElementById('rk-sync-btn')){
   document.getElementById('rk-sync-btn').disabled=true;
   var gm=document.getElementById('rk-gsc-msg');
   if(gm)gm.textContent='Start UI with --allow-network to sync daily ranks directly from Google Search Console.';
  }
 }

 function populateRankProjectSelector(){
  var sel=document.getElementById('rk-project-select');
  var delBtn=document.getElementById('rk-delete-btn');
  if(!sel)return;
  clear(sel);
  if(state.rankProjects.length===0){
   sel.appendChild(el('option',{value:''},'No rank projects yet'));
   state.rankProjectId=null;
   if(delBtn)delBtn.disabled=true;
   return;
  }
  state.rankProjects.forEach(function(p){
   var lbl=p.name+' — '+p.origin+' ('+p.keywordCount+' kw'+(p.latestDate?', '+p.latestDate:'')+')';
   sel.appendChild(el('option',{value:String(p.id)},lbl));
  });
  if(!state.rankProjectId||!state.rankProjects.some(function(p){return p.id===state.rankProjectId;})){
   state.rankProjectId=state.rankProjects[0].id;
  }
  sel.value=String(state.rankProjectId);
  if(delBtn)delBtn.disabled=false;
 }

 function drawSelectedKeywordChart(rep){
  var titleNode=document.getElementById('rk-kw-detail-title');
  var kwList=(rep&&Array.isArray(rep.keywords))?rep.keywords:[];
  var active=kwList.find(function(k){return k.id===state.rankSelectedKeywordId;})||kwList[0]||null;
  if(active)state.rankSelectedKeywordId=active.id;
  if(titleNode){
   titleNode.textContent=active
    ?('Position Trajectory: '+active.keyword)
    :'Position Trajectory (Select Keyword)';
  }
  if(!active||!Array.isArray(active.history)||active.history.length===0){
   destroyCharts(['rk-kw-detail']);
   return;
  }
  drawChart('rk-kw-detail',{
   type:'line',
   data:{
    labels:active.history.map(function(h){return h.date;}),
    datasets:[{
     label:'Position',
     data:active.history.map(function(h){return h.position;}),
     borderColor:'#2563eb',
     backgroundColor:scriptableGradient('37,99,235',0.22),
     borderWidth:2,
     fill:true,
     tension:0.25,
     pointRadius:active.history.length>25?0:3,
     pointHoverRadius:5,
     spanGaps:true
    }]
   },
   options:{
    interaction:{mode:'index',intersect:false},
    plugins:{
     legend:{display:false},
     tooltip:{
      callbacks:{
       label:function(ctx){
        var pt=active.history[ctx.dataIndex];
        return pt?('Pos #'+(pt.position??'-')+' · '+(pt.impressions||0)+' impr, '+(pt.clicks||0)+' clicks'):'';
       }
      }
     }
    },
    scales:{
     x:{grid:{display:false},ticks:{maxTicksLimit:8,color:'#9ca3af',font:{size:10.5}}},
     y:{reverse:true,position:'right',suggestedMin:1,border:{display:false},grid:{color:'#eef0f4'},ticks:{precision:1,color:'#374151',font:{size:10.5}}}
    }
   }
  });
 }

 function filterRankRows(keywords){
  var q=String(state.rankSearch||'').trim().toLowerCase();
  var flt=state.rankFilter||'all';
  return (Array.isArray(keywords)?keywords:[]).filter(function(k){
   if(q){
    var hay=(k.keyword+' '+(k.rankedUrl||'')+' '+(k.targetUrl||'')+' '+(k.tag||'')).toLowerCase();
    if(hay.indexOf(q)<0)return false;
   }
   if(flt==='cannibalized')return Boolean(k.cannibalized);
   if(flt==='mismatch')return Boolean(k.targetMismatch);
   if(flt!=='all')return k.bucket===flt;
   return true;
  });
 }

 function renderRankTables(rep){
  var tablesBox=document.getElementById('rk-tables');
  var countLbl=document.getElementById('rk-count-lbl');
  if(!tablesBox)return;
  clear(tablesBox);
  if(!rep||!Array.isArray(rep.keywords))return;

  var filtered=filterRankRows(rep.keywords);
  if(countLbl){
   countLbl.textContent='Showing '+filtered.length+' of '+rep.keywords.length+' keywords (click row to inspect trajectory)';
  }

  var kwCard=el('div',{className:'panel-box'});
  kwCard.appendChild(el('h3',null,'Tracked Keywords ('+filtered.length+')'));
  if(filtered.length===0){
   kwCard.appendChild(el('p',{className:'muted'},'No tracked keywords match this filter.'));
  }else{
   var tbl=el('table');
   var thead=el('thead');
   var htr=el('tr');
   ['Keyword','Pos','Delta','Best','Impr','Clicks','Ranked URL','Flags','Del'].forEach(function(h){
    htr.appendChild(el('th',null,h));
   });
   thead.appendChild(htr);
   tbl.appendChild(thead);
   var tb=el('tbody');
   filtered.slice(0,200).forEach(function(row){
    var tr=el('tr',{className:'selectable'+(state.rankSelectedKeywordId===row.id?' selected':'')});
    tr.appendChild(el('td',{style:'font-weight:600'},row.keyword));
    tr.appendChild(el('td',{style:'white-space:nowrap'},row.currentPosition!==null?('#'+row.currentPosition):'-'));

    var tdDelta=el('td');
    if(typeof row.delta==='number'&&row.delta!==0){
     var cls=row.delta>0?'b-ok':'b-err';
     var prefix=row.delta>0?'+':'';
     tdDelta.appendChild(el('span',{className:'badge '+cls},prefix+row.delta));
    }else{
     tdDelta.appendChild(el('span',{className:'muted'},'0'));
    }
    tr.appendChild(tdDelta);

    tr.appendChild(el('td',{style:'white-space:nowrap'},row.bestPosition!==null?('#'+row.bestPosition):'-'));
    tr.appendChild(el('td',{style:'white-space:nowrap'},String(row.impressions||0)));
    tr.appendChild(el('td',{style:'white-space:nowrap'},String(row.clicks||0)));

    var tdUrl=el('td');
    if(row.rankedUrl){
     var uBtn=inspectBtn(row.rankedUrl);
     uBtn.addEventListener('click',function(ev){ev.stopPropagation();});
     tdUrl.appendChild(uBtn);
    }else{
     tdUrl.appendChild(el('span',{className:'muted'},'-'));
    }
    tr.appendChild(tdUrl);

    var tdFlags=el('td');
    var flagBox=el('div',{style:'display:flex;gap:4px;flex-wrap:wrap'});
    if(row.aiOverview)flagBox.appendChild(el('span',{className:'badge b-info'},'AIO'));
    if(row.cannibalized)flagBox.appendChild(el('span',{className:'badge b-err'},'CANNIBAL'));
    if(row.targetMismatch)flagBox.appendChild(el('span',{className:'badge b-warn'},'MISMATCH'));
    if(!row.aiOverview&&!row.cannibalized&&!row.targetMismatch){
     flagBox.appendChild(el('span',{className:'badge b-ok'},'OK'));
    }
    tdFlags.appendChild(flagBox);
    tr.appendChild(tdFlags);

    var tdDel=el('td');
    var delKwBtn=el('button',{type:'button'},'x');
    delKwBtn.addEventListener('click',async function(ev){
     ev.stopPropagation();
     try{
      var out=await apiMutate('DELETE','/api/ranks/projects/'+state.rankProjectId+'/keywords/'+row.id,{});
      state.rankReport=out.report;
      if(state.rankSelectedKeywordId===row.id)state.rankSelectedKeywordId=null;
      renderRankTracker();
     }catch(_e){}
    });
    tdDel.appendChild(delKwBtn);
    tr.appendChild(tdDel);

    tr.addEventListener('click',function(){
     state.rankSelectedKeywordId=row.id;
     tb.querySelectorAll('tr').forEach(function(r){r.classList.remove('selected');});
     tr.classList.add('selected');
     drawSelectedKeywordChart(state.rankReport);
    });
    tb.appendChild(tr);
   });
   tbl.appendChild(tb);
   kwCard.appendChild(tbl);
  }
  tablesBox.appendChild(kwCard);

  if(Array.isArray(rep.cannibalization)&&rep.cannibalization.length>0){
   var canCard=el('div',{className:'panel-box'});
   canCard.appendChild(el('h3',null,'Keyword Cannibalization Conflicts ('+rep.cannibalization.length+')'));
   canCard.appendChild(buildTable(
    ['Keyword','Severity','URLs','Primary URL','Secondary URL','Total Impr'],
    rep.cannibalization.slice(0,50).map(function(c){
     var pBtn=inspectBtn(c.primaryUrl);
     var sBtn=inspectBtn(c.secondaryUrl);
     return [
      c.keyword,
      el('span',{className:'badge '+(c.severity==='high'?'b-err':'b-warn')},String(c.severity).toUpperCase()),
      String(c.urlCount),
      pBtn,
      sBtn,
      String(c.totalImpressions||0)
     ];
    })
   ));
   tablesBox.appendChild(canCard);
  }
 }

 function renderRankTracker(){
  var kpiBox=document.getElementById('rk-kpis');
  var chartsBox=document.getElementById('rk-charts');
  var stackedBox=document.getElementById('rk-stacked-box');
  var toolbarBox=document.getElementById('rk-toolbar');
  var tablesBox=document.getElementById('rk-tables');
  if(!kpiBox||!chartsBox||!tablesBox)return;
  destroyCharts(['rk-trend','rk-buckets','rk-movers','rk-kw-detail','rk-stacked']);
  clear(kpiBox);
  clear(chartsBox);
  if(stackedBox)clear(stackedBox);
  clear(tablesBox);

  var rep=state.rankReport;
  if(!rep){
   kpiBox.classList.add('hidden');
   chartsBox.classList.add('hidden');
   if(stackedBox)stackedBox.classList.add('hidden');
   if(toolbarBox)toolbarBox.classList.add('hidden');
   tablesBox.appendChild(el('div',{className:'panel-box'},'Create a Rank Project above, then sync daily Google Search Console ranks or import SERP JSON / CSV snapshots.'));
   return;
  }

  var sum=rep.summary||{};
  if(sum.trackedKeywords===0){
   kpiBox.classList.add('hidden');
   chartsBox.classList.add('hidden');
   if(stackedBox)stackedBox.classList.add('hidden');
   if(toolbarBox)toolbarBox.classList.add('hidden');
   tablesBox.appendChild(el('div',{className:'panel-box'},'Project "'+rep.project.name+'" has no keywords yet. Run Sync Daily GSC Ranks (auto-discovers top queries) or import SERP JSON / CSV above.'));
   return;
  }

  if(toolbarBox)toolbarBox.classList.remove('hidden');
  kpiBox.classList.remove('hidden');
  var visSign=(sum.visibilityDelta||0)>0?'+':'';
  var posSign=(sum.positionDelta||0)>0?'+':'';
  [
   ['Visibility Index',String(sum.visibilityScore||0)+'%',visSign+String(sum.visibilityDelta||0)+' vs prev'],
   ['Avg Position',sum.avgPosition!==null?('#'+String(sum.avgPosition)):'-','Delta: '+posSign+String(sum.positionDelta||0)],
   ['Top 3 / Top 10',String(sum.top3Count||0)+' / '+String((sum.top3Count||0)+(sum.top10Count||0)),'Pos 11-20: '+String(sum.top20Count||0)],
   ['Tracked Keywords',String(sum.rankedKeywords||0)+' / '+String(sum.trackedKeywords||0),'Days: '+String(sum.dateCount||0)],
   ['Cannibalization',String(sum.cannibalizedCount||0),'URL Mismatch: '+String(sum.targetMismatchCount||0)]
  ].forEach(function(item){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},item[0]));
   c.appendChild(el('div',{className:'kpi-val'},item[1]));
   c.appendChild(el('div',{className:'kpi-sub'},item[2]));
   kpiBox.appendChild(c);
  });

  chartsBox.classList.remove('hidden');
  chartsBox.appendChild(createChartCard('Visibility Index & Avg Position Trend','rk-trend',200));
  chartsBox.appendChild(createChartCard('Position Bucket Distribution','rk-buckets',200));
  chartsBox.appendChild(createChartCard('Top Rank Movers (Gainers vs Drops)','rk-movers',200));
  var kwChartCard=createChartCard('Position Trajectory','rk-kw-detail',200);
  var kwHeading=kwChartCard.querySelector('h3');
  if(kwHeading)kwHeading.id='rk-kw-detail-title';
  chartsBox.appendChild(kwChartCard);

  var trendRows=Array.isArray(rep.trend)?rep.trend:[];
  drawChart('rk-trend',{
   type:'line',
   data:{
    labels:trendRows.map(function(t){return t.date;}),
    datasets:[
     {
      label:'Visibility %',
      data:trendRows.map(function(t){return t.visibilityScore;}),
      borderColor:'#2563eb',
      backgroundColor:scriptableGradient('37,99,235',0.22),
      borderWidth:2,
      fill:true,
      tension:0.25,
      pointRadius:0,
      pointHoverRadius:4,
      yAxisID:'y'
     },
     {
      label:'Avg Position',
      data:trendRows.map(function(t){return t.avgPosition;}),
      borderColor:'#10b981',
      backgroundColor:'#10b981',
      borderWidth:1.8,
      tension:0.25,
      pointRadius:0,
      pointHoverRadius:4,
      spanGaps:true,
      yAxisID:'y1'
     }
    ]
   },
   options:{
    interaction:{mode:'index',intersect:false},
    plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}},
    scales:{
     x:{grid:{display:false},ticks:{maxTicksLimit:8,color:'#9ca3af',font:{size:10.5}}},
     y:{type:'linear',position:'left',min:0,max:100,border:{display:false},grid:{color:'#eef0f4'},ticks:{color:'#2563eb',font:{size:10.5}}},
     y1:{type:'linear',position:'right',reverse:true,suggestedMin:1,border:{display:false},grid:{drawOnChartArea:false},ticks:{color:'#10b981',font:{size:10.5}}}
    }
   }
  });

  var buckets=Array.isArray(rep.buckets)?rep.buckets:[];
  drawChart('rk-buckets',{
   type:'doughnut',
   data:{
    labels:buckets.map(function(b){return b.label;}),
    datasets:[{
     data:buckets.map(function(b){return b.count;}),
     backgroundColor:['#eab308','#2563eb','#38bdf8','#7dd3fc','#bae6fd'],
     borderColor:'#ffffff',
     borderWidth:2
    }]
   },
   options:{
    cutout:'64%',
    plugins:{legend:{position:'right',labels:{boxWidth:10,font:{size:11}}}}
   }
  });

  var movers=[].concat(rep.winners?rep.winners.slice(0,5):[],rep.losers?rep.losers.slice(0,5):[]);
  var shortLabel=function(txt){
   var s=String(txt||'');
   return s.length>20?(s.slice(0,18)+'..'):s;
  };
  if(movers.length>0){
   drawChart('rk-movers',{
    type:'bar',
    data:{
     labels:movers.map(function(m){return shortLabel(m.keyword);}),
     datasets:[{
      label:'Position Change (+ gained, - dropped)',
      data:movers.map(function(m){return m.delta;}),
      backgroundColor:movers.map(function(m){return m.delta>=0?'#157347':'#b91c1c';}),
      borderRadius:2
     }]
    },
    options:{
     indexAxis:'y',
     plugins:{legend:{display:false}},
     scales:{
      x:{grid:{color:'#ebedf0'},ticks:{color:'#6b7280',font:{size:11}}},
      y:{grid:{display:false},ticks:{color:'#374151',font:{size:10}}}
     }
    }
   });
  }else{
   var topImp=rep.keywords.slice(0,8);
   drawChart('rk-movers',{
    type:'bar',
    data:{
     labels:topImp.map(function(k){return shortLabel(k.keyword);}),
     datasets:[{
      label:'Total Impressions',
      data:topImp.map(function(k){return k.impressions;}),
      backgroundColor:'#014cd9',
      borderRadius:2
     }]
    },
    options:{
     indexAxis:'y',
     plugins:{legend:{display:false}},
     scales:{
      x:{beginAtZero:true,grid:{color:'#ebedf0'},ticks:{precision:0,color:'#6b7280',font:{size:11}}},
      y:{grid:{display:false},ticks:{color:'#374151',font:{size:10}}}
     }
    }
   });
  }

  if(stackedBox){
   if(trendRows.length>0){
    stackedBox.classList.remove('hidden');
    renderStackedPositionBlock(stackedBox,'Keywords by SERP Position Over Time','rk-stacked',trendRows,state.rkStackedSeries,210);
   }else{
    stackedBox.classList.add('hidden');
   }
  }
  drawSelectedKeywordChart(rep);
  renderRankTables(rep);
 }

 async function loadRankTracker(){
  updateRankModeUi();
  try{
   var listData=await apiGet('/api/ranks/projects');
   state.rankProjects=listData.projects||[];
   populateRankProjectSelector();
   if(!state.rankProjectId){
    state.rankReport=null;
    renderRankTracker();
    return;
   }
   var days=Number(state.rankDaysView)||90;
   state.rankReport=await apiGet('/api/ranks/projects/'+state.rankProjectId+'/report?days='+days);
   renderRankTracker();
  }catch(err){
   var tablesBox=document.getElementById('rk-tables');
   if(tablesBox){
    clear(tablesBox);
    tablesBox.appendChild(el('div',{className:'panel-box'},err.message));
   }
  }
 }

 function renderBacklinksAudit(){
  var kpiBox=document.getElementById('bl-kpis');
  var chartsBox=document.getElementById('bl-charts');
  var tablesBox=document.getElementById('bl-tables');
  if(!kpiBox||!chartsBox||!tablesBox)return;
  destroyCharts(['bl-anchors','bl-attrs','bl-domains','bl-targets']);
  clear(kpiBox);
  clear(chartsBox);
  clear(tablesBox);

  var data=state.backlinksData;
  if(!data||!data.snapshotId){
   kpiBox.classList.add('hidden');
   chartsBox.classList.add('hidden');
   tablesBox.appendChild(el('div',{className:'panel-box'},'Run a site crawl first to import and cross-reference backlinks against crawled URL status codes.'));
   return;
  }
  if(!data.hasBacklinks||!data.report){
   kpiBox.classList.add('hidden');
   chartsBox.classList.add('hidden');
   tablesBox.appendChild(el('div',{className:'panel-box'},'No backlinks imported for snapshot #'+data.snapshotId+' yet. Paste Ahrefs, Semrush, or GSC External Links CSV above.'));
   return;
  }

  var rep=data.report;
  var sum=rep.summary||{};
  kpiBox.classList.remove('hidden');
  [
   ['Referring Domains',compactNum(sum.referringDomains||0),'Avg DR: '+(sum.avgDomainRating!==null?String(sum.avgDomainRating):'-')],
   ['Total Backlinks',compactNum(sum.totalBacklinks||0),'Dofollow: '+String(sum.dofollowPct||0)+'%'],
   ['Broken Backlinks',String(sum.brokenBacklinkCount||0),'Redirects: '+String(sum.redirectedBacklinkCount||0)],
   ['Exact-Match Anchors',String(sum.exactAnchorPct||0)+'%',sum.overOptimizedAnchors?'High exact ratio':'Balanced']
  ].forEach(function(item){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},item[0]));
   c.appendChild(el('div',{className:'kpi-val'},item[1]));
   c.appendChild(el('div',{className:'kpi-sub'},item[2]));
   kpiBox.appendChild(c);
  });

  chartsBox.classList.remove('hidden');
  chartsBox.appendChild(createChartCard('Anchor Text Distribution','bl-anchors',195));
  chartsBox.appendChild(createChartCard('Link Attributes (Dofollow vs Nofollow)','bl-attrs',195));
  chartsBox.appendChild(createChartCard('Top Referring Domains','bl-domains',205));
  chartsBox.appendChild(createChartCard('Top Linked Target Pages (Status Colored)','bl-targets',205));

  var ancDist=Array.isArray(rep.anchorDistribution)?rep.anchorDistribution:[];
  drawChart('bl-anchors',{
   type:'doughnut',
   data:{
    labels:ancDist.map(function(a){return a.label+' ('+a.pct+'%)';}),
    datasets:[{
     data:ancDist.map(function(a){return a.count;}),
     backgroundColor:ancDist.map(function(a){return a.color;}),
     borderColor:'#ffffff',
     borderWidth:2
    }]
   },
   options:{
    cutout:'62%',
    plugins:{legend:{position:'right',labels:{boxWidth:10,font:{size:11}}}}
   }
  });

  var attrDist=Array.isArray(rep.attributeDistribution)?rep.attributeDistribution:[];
  drawChart('bl-attrs',{
   type:'doughnut',
   data:{
    labels:attrDist.map(function(a){return a.label+' ('+a.pct+'%)';}),
    datasets:[{
     data:attrDist.map(function(a){return a.count;}),
     backgroundColor:attrDist.map(function(a){return a.color;}),
     borderColor:'#ffffff',
     borderWidth:2
    }]
   },
   options:{
    cutout:'62%',
    plugins:{legend:{position:'right',labels:{boxWidth:10,font:{size:11}}}}
   }
  });

  var topDoms=(Array.isArray(rep.topReferringDomains)?rep.topReferringDomains:[]).slice(0,8);
  drawChart('bl-domains',{
   type:'bar',
   data:{
    labels:topDoms.map(function(d){return String(d.domain||'').slice(0,24);}),
    datasets:[{
     label:'Backlinks',
     data:topDoms.map(function(d){return d.backlinks;}),
     backgroundColor:'#2563eb',
     borderRadius:2
    }]
   },
   options:{
    indexAxis:'y',
    plugins:{legend:{display:false}},
    scales:{
     x:{beginAtZero:true,grid:{color:'#eef0f4'},ticks:{precision:0,color:'#6b7280',font:{size:10.5}}},
     y:{grid:{display:false},ticks:{color:'#374151',font:{size:10.5}}}
    }
   }
  });

  var topTgts=(Array.isArray(rep.topTargetPages)?rep.topTargetPages:[]).slice(0,8);
  drawChart('bl-targets',{
   type:'bar',
   data:{
    labels:topTgts.map(function(t){
     try{return (new URL(t.url).pathname||'/').slice(0,26);}catch{return String(t.url||'').slice(0,26);}
    }),
    datasets:[{
     label:'Incoming Backlinks',
     data:topTgts.map(function(t){return t.backlinks;}),
     backgroundColor:topTgts.map(function(t){return t.broken?'#dc2626':(t.redirected?'#d97706':'#157347');}),
     borderRadius:2
    }]
   },
   options:{
    indexAxis:'y',
    plugins:{legend:{display:false}},
    scales:{
     x:{beginAtZero:true,grid:{color:'#eef0f4'},ticks:{precision:0,color:'#6b7280',font:{size:10.5}}},
     y:{grid:{display:false},ticks:{color:'#374151',font:{size:10.5}}}
    }
   }
  });

  if(Array.isArray(rep.brokenBacklinks)&&rep.brokenBacklinks.length>0){
   var brCard=el('div',{className:'panel-box'});
   brCard.appendChild(el('h3',null,'Broken Backlinks — Link Reclamation Priority ('+rep.brokenBacklinks.length+')'));
   brCard.appendChild(buildTable(
    ['Source Domain','DR','Anchor','Target URL','Crawl Status','Rel'],
    rep.brokenBacklinks.slice(0,50).map(function(b){
     return [
      b.sourceDomain,
      b.domainRating!==null?String(b.domainRating):'-',
      b.anchor,
      inspectBtn(b.targetUrl),
      statusBadge(b.crawlStatus||404),
      b.rel.toUpperCase()
     ];
    })
   ));
   tablesBox.appendChild(brCard);
  }

  if(Array.isArray(rep.redirectedBacklinks)&&rep.redirectedBacklinks.length>0){
   var rdCard=el('div',{className:'panel-box'});
   rdCard.appendChild(el('h3',null,'Redirected Backlink Targets (3xx Equity Loss — '+rep.redirectedBacklinks.length+')'));
   rdCard.appendChild(buildTable(
    ['Source Domain','DR','Anchor','Target URL','Crawl Status','Rel'],
    rep.redirectedBacklinks.slice(0,30).map(function(b){
     return [
      b.sourceDomain,
      b.domainRating!==null?String(b.domainRating):'-',
      b.anchor,
      inspectBtn(b.targetUrl),
      statusBadge(b.crawlStatus||301),
      b.rel.toUpperCase()
     ];
    })
   ));
   tablesBox.appendChild(rdCard);
  }

  if(topDoms.length>0){
   var dmCard=el('div',{className:'panel-box'});
   dmCard.appendChild(el('h3',null,'Top Referring Domains ('+rep.topReferringDomains.length+')'));
   dmCard.appendChild(buildTable(
    ['Domain','Backlinks','Dofollow','Max DR','Top Anchor'],
    rep.topReferringDomains.map(function(d){
     return [
      d.domain,
      String(d.backlinks),
      String(d.dofollow),
      d.maxDr!==null?String(d.maxDr):'-',
      d.topAnchor
     ];
    })
   ));
   tablesBox.appendChild(dmCard);
  }
 }

 function updateBacklinksModeUi(){
  var isVet=state.backlinksMode==='vet';
  var csvBtn=document.getElementById('bl-mode-csv');
  var vetBtn=document.getElementById('bl-mode-vet');
  var csvWrap=document.getElementById('bl-csv-wrap');
  var vetWrap=document.getElementById('bl-vet-wrap');
  var csvOut=document.getElementById('bl-csv-output');
  var vetRes=document.getElementById('bl-vet-result');
  var vetHist=document.getElementById('bl-vet-history');
  if(csvBtn)csvBtn.className=isVet?'':'primary';
  if(vetBtn)vetBtn.className=isVet?'primary':'';
  if(csvWrap)csvWrap.classList.toggle('hidden',isVet);
  if(vetWrap)vetWrap.classList.toggle('hidden',!isVet);
  if(csvOut)csvOut.classList.toggle('hidden',isVet);
  if(vetRes)vetRes.classList.toggle('hidden',!isVet);
  if(vetHist)vetHist.classList.toggle('hidden',!isVet);
  var allowNet=Boolean(state.meta&&state.meta.allowNetwork);
  var singleBtn=document.getElementById('bl-vet-btn');
  var bulkBtn=document.getElementById('bl-vet-bulk-btn');
  if(singleBtn)singleBtn.disabled=!allowNet;
  if(bulkBtn)bulkBtn.disabled=!allowNet;
 }

 function verdictBadge(v){
  var u=String(v||'CAUTION').toUpperCase();
  var cls=u==='BUY'?'b-ok':(u==='AVOID'?'b-err':'b-warn');
  return el('span',{className:'badge '+cls},u);
 }

 function renderDonorVetResult(){
  var box=document.getElementById('bl-vet-result');
  if(!box)return;
  clear(box);
  var d=state.donorVetResult;
  if(!d)return;
  var panel=el('div',{className:'panel-box'});
  var borderCol=d.verdict==='BUY'?'#157347':(d.verdict==='AVOID'?'#b91c1c':'#b45309');
  var bgCol=d.verdict==='BUY'?'#ecfdf5':(d.verdict==='AVOID'?'#fef2f2':'#fffbeb');
  var banner=el('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:8px;border:1px solid '+borderCol+';background:'+bgCol+';margin-bottom:12px'});
  var left=el('div',null);
  var titleRow=el('div',{style:'display:flex;align-items:center;gap:8px;flex-wrap:wrap'});
  titleRow.appendChild(verdictBadge(d.verdict));
  titleRow.appendChild(el('strong',{style:'font-size:15px'},d.domain+' ('+String(d.score)+'/100)'));
  var pbnCls=d.pbnRiskLevel==='LOW'?'b-ok':(d.pbnRiskLevel==='HIGH'?'b-err':'b-warn');
  titleRow.appendChild(el('span',{className:'badge '+pbnCls},'PBN Risk: '+String(d.pbnRiskLevel||'MEDIUM')));
  left.appendChild(titleRow);
  left.appendChild(el('div',{style:'font-size:12.5px;margin-top:6px;color:#111827'},d.verdictSummary||''));
  left.appendChild(el('div',{className:'muted',style:'font-size:11.5px;margin-top:2px'},'Audited URL: '+String(d.url||'')));
  banner.appendChild(left);
  panel.appendChild(banner);

  var m=d.metrics||{};
  var kpis=el('div',{className:'kpis'});
  var kRows=[
   ['HTTP Status',String(m.httpStatus??0)],
   ['Word Count',String(m.wordCount??0)],
   ['Ext Dofollow',String(m.externalDofollowDomains??0)+' domains'],
   ['Wayback Yrs',m.waybackYears!==null&&m.waybackYears!==undefined?String(m.waybackYears):'N/A'],
   ['Topic Continuity',m.waybackContinuityPct!==null&&m.waybackContinuityPct!==undefined?(String(m.waybackContinuityPct)+'%'):'N/A'],
   ['Domain Age',m.domainAgeDays!==null&&m.domainAgeDays!==undefined?(String(m.domainAgeDays)+'d'):'N/A']
  ];
  if(m.authorityScore!==null&&m.authorityScore!==undefined){
   kRows.push(['Authority',String(m.authorityScore)+'/100']);
  }
  if(m.openPageRank!==null&&m.openPageRank!==undefined){
   kRows.push(['OpenPageRank',String(m.openPageRank)+'/10']);
  }
  if(m.referringMainDomains!==null&&m.referringMainDomains!==undefined){
   kRows.push(['Ref Domains',Number(m.referringMainDomains).toLocaleString()]);
  }
  if(m.organicTrafficEtv!==null&&m.organicTrafficEtv!==undefined){
   kRows.push(['Org Traffic',Math.round(Number(m.organicTrafficEtv)).toLocaleString()+'/mo']);
  }
  if(m.organicKeywords!==null&&m.organicKeywords!==undefined){
   kRows.push(['Org Keywords',Number(m.organicKeywords).toLocaleString()]);
  }
  if(m.backlinkSpamScore!==null&&m.backlinkSpamScore!==undefined){
   kRows.push(['BL Spam Score',String(Math.round(Number(m.backlinkSpamScore)))+'/100']);
  }
  kRows.forEach(function(item){
   var card=el('div',{className:'kpi'});
   card.appendChild(el('div',{className:'kpi-label'},item[0]));
   card.appendChild(el('div',{className:'kpi-val'},item[1]));
   kpis.appendChild(card);
  });
  panel.appendChild(kpis);

  if(Array.isArray(d.redFlags)&&d.redFlags.length>0){
   panel.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px;color:#b91c1c'},'Red Flags & Spam Signals ('+d.redFlags.length+')'));
   panel.appendChild(buildTable(['Severity','Signal','Penalty','Explanation'],d.redFlags.map(function(f){
    return [el('span',{className:'badge '+(f.severity==='error'?'b-err':'b-warn')},String(f.severity||'').toUpperCase()),f.code,'-'+String(f.penalty||0),f.message];
   })));
  }

  if(Array.isArray(d.greenFlags)&&d.greenFlags.length>0){
   panel.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px;color:#157347'},'Trust & Editorial Green Flags ('+d.greenFlags.length+')'));
   panel.appendChild(buildTable(['Signal','Bonus','Evidence'],d.greenFlags.map(function(g){
    return [g.code,'+'+String(g.bonus||0),g.message];
   })));
  }

  if(Array.isArray(d.buyerChecklist)&&d.buyerChecklist.length>0){
   panel.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px;color:var(--muted)'},'Pre-Payment Buyer Checklist'));
   var ul=el('ul',{style:'margin:0;padding-left:18px;font-size:12px;line-height:1.55'});
   d.buyerChecklist.forEach(function(step){ul.appendChild(el('li',null,step));});
   panel.appendChild(ul);
  }
  box.appendChild(panel);
 }

 function renderDonorVetHistory(){
  var box=document.getElementById('bl-vet-history');
  if(!box)return;
  clear(box);
  var rows=Array.isArray(state.donorVetBatchResults)&&state.donorVetBatchResults.length
   ?state.donorVetBatchResults
   :(Array.isArray(state.donorVetHistory)?state.donorVetHistory:[]);
  var expBtn=document.getElementById('bl-vet-export-csv');
  if(expBtn)expBtn.disabled=rows.length===0;
  if(rows.length===0)return;
  var panel=el('div',{className:'panel-box'});
  var heading=state.donorVetBatchResults?'Bulk Vetted Candidates ('+rows.length+')':'Recent Vetted Donors ('+rows.length+')';
  panel.appendChild(el('h3',{style:'margin:0 0 8px'},heading));
  panel.appendChild(buildTable(['Verdict','Score','PBN Risk','Domain','Ext Dofollow','Top Red Flag','Inspect'],rows.map(function(r){
   var btn=el('button',{type:'button'},'View Verdict');
   btn.addEventListener('click',function(){
    state.donorVetResult=r;
    renderDonorVetResult();
   });
   var topRed=r.redFlags&&r.redFlags[0]?r.redFlags[0].code:'None';
   return [
    verdictBadge(r.verdict),
    String(r.score??0)+'/100',
    String(r.pbnRiskLevel||'MEDIUM'),
    r.domain||r.url,
    String(r.metrics?.externalDofollowDomains??0),
    topRed,
    btn
   ];
  })));
  box.appendChild(panel);
 }

 async function loadDonorVetHistory(){
  try{
   var data=await apiGet('/api/backlinks/donor-vet');
   state.donorVetHistory=Array.isArray(data.history)?data.history:[];
   if(!state.donorVetResult&&state.donorVetHistory.length>0){
    state.donorVetResult=state.donorVetHistory[0];
   }
   renderDonorVetResult();
   renderDonorVetHistory();
  }catch(_e){}
 }

 async function loadBacklinksAudit(){
  updateBacklinksModeUi();
  if(state.backlinksMode==='vet'){
   await loadDonorVetHistory();
   return;
  }
  try{
   var q=state.snapshotId?'?snapshotId='+encodeURIComponent(String(state.snapshotId)):'';
   state.backlinksData=await apiGet('/api/workspace/backlinks'+q);
   renderBacklinksAudit();
  }catch(err){
   var tablesBox=document.getElementById('bl-tables');
   if(tablesBox){
    clear(tablesBox);
    tablesBox.appendChild(el('div',{className:'panel-box'},err.message));
   }
  }
 }

 function gapBadge(bucket){
  var cls=bucket==='missing'?'b-err':(bucket==='weak'?'b-warn':(bucket==='strong'||bucket==='unique'?'b-ok':'b-info'));
  return el('span',{className:'badge '+cls},String(bucket||'shared').toUpperCase());
 }

 function renderCompetitorsGap(){
  var chipsBox=document.getElementById('cp-chips');
  var kpiBox=document.getElementById('cp-kpis');
  var chartsBox=document.getElementById('cp-charts');
  var domainBox=document.getElementById('cp-domain-table');
  var toolbar=document.getElementById('cp-gap-toolbar');
  var filterBox=document.getElementById('cp-filter-chips');
  var countLbl=document.getElementById('cp-count-lbl');
  var gapBox=document.getElementById('cp-gap-table');

  clear(chipsBox);
  clear(kpiBox);
  clear(chartsBox);
  clear(domainBox);
  clear(filterBox);
  clear(gapBox);
  destroyCharts(['cp-gap-donut','cp-radar','cp-buckets','cp-scatter']);

  var payload=state.competitorsData;
  if(!payload||!payload.snapshotId){
   kpiBox.className='kpis hidden';
   chartsBox.className='charts-grid hidden';
   toolbar.className='toolbar hidden';
   gapBox.appendChild(el('div',{className:'panel-box'},'Select or run a crawl snapshot first before adding competitors.'));
   return;
  }

  var comps=Array.isArray(payload.competitors)?payload.competitors:[];
  comps.forEach(function(c){
   var chip=el('span',{className:'chip-btn active',style:'display:inline-flex;align-items:center;gap:6px'});
   chip.appendChild(el('span',null,c.host+' ('+c.keywordCount+' kw'+(c.hasCrawl&&c.healthScore!==null?', HS '+c.healthScore:'')+')'));
   var delBtn=el('button',{type:'button',style:'border:0;background:transparent;padding:0 2px;font-weight:700;cursor:pointer',title:'Remove competitor'},'x');
   delBtn.addEventListener('click',async function(){
    try{
     state.competitorsData=await apiMutate('DELETE','/api/workspace/competitors/'+c.id,{});
     renderCompetitorsGap();
    }catch(err){
     document.getElementById('cp-msg').textContent=err.message;
    }
   });
   chip.appendChild(delBtn);
   chipsBox.appendChild(chip);
  });

  if(!payload.hasCompetitors||!payload.report){
   kpiBox.className='kpis hidden';
   chartsBox.className='charts-grid hidden';
   toolbar.className='toolbar hidden';
   gapBox.appendChild(el('div',{className:'panel-box'},'No competitor keyword lists added for this snapshot yet. Paste a competitor CSV export or click Load Sample Competitor above to see side-by-side Domain Radar and Keyword Gap charts.'));
   return;
  }

  var rep=payload.report;
  var sum=rep.summary||{};
  kpiBox.className='kpis';
  [
   ['Competitors',String(sum.competitorCount||0),'Union: '+compactNum(sum.unionKeywords||0)+' kw'],
   ['Missing Keywords',compactNum(sum.missingCount||0),'Competitors rank, you do not'],
   ['Untapped',compactNum(sum.untappedCount||0),'Secondary gap terms'],
   ['Weak Positions',compactNum(sum.weakCount||0),'Behind best competitor'],
   ['Strong + Unique',compactNum((sum.strongCount||0)+(sum.uniqueCount||0)),'Winning: '+compactNum(sum.strongCount||0)],
   ['Domain Overlap',String(sum.overlapPct||0)+'%','Your KWs: '+compactNum(sum.ourKeywordCount||0)]
  ].forEach(function(item){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},item[0]));
   c.appendChild(el('div',{className:'kpi-val'},item[1]));
   c.appendChild(el('div',{className:'kpi-sub'},item[2]));
   kpiBox.appendChild(c);
  });

  chartsBox.className='charts-grid';
  chartsBox.appendChild(createChartCard('Keyword Gap Breakdown','cp-gap-donut',210));
  chartsBox.appendChild(createChartCard('Domain Strength Radar (0-100)','cp-radar',210));
  chartsBox.appendChild(createChartCard('Position Distribution Comparison','cp-buckets',210));
  chartsBox.appendChild(createChartCard('Opportunity Map (Competitor Pos vs Volume)','cp-scatter',210));

  var gapItems=(rep.charts&&rep.charts.gapBreakdown)||[];
  drawChart('cp-gap-donut',{
   type:'doughnut',
   data:{
    labels:gapItems.map(function(i){return i.label+' ('+i.count+')';}),
    datasets:[{data:gapItems.map(function(i){return i.count;}),backgroundColor:gapItems.map(function(i){return i.color;}),borderWidth:1}]
   },
   options:{cutout:'60%',plugins:{legend:{position:'right',labels:{boxWidth:10,font:{size:11}}}}}
  });

  var palette=[
   {stroke:'#014cd9',fill:'rgba(1,76,217,0.16)'},
   {stroke:'#7c3aed',fill:'rgba(124,58,237,0.12)'},
   {stroke:'#157347',fill:'rgba(21,115,71,0.12)'},
   {stroke:'#f59e0b',fill:'rgba(245,158,11,0.12)'},
   {stroke:'#dc2626',fill:'rgba(220,38,38,0.10)'}
  ];
  var radar=rep.charts&&rep.charts.radar;
  if(radar&&Array.isArray(radar.series)&&radar.series.length>0){
   drawChart('cp-radar',{
    type:'radar',
    data:{
     labels:radar.labels,
     datasets:radar.series.map(function(s,idx){
      var c=palette[idx%palette.length];
      return {
       label:s.isTarget?s.label+' (You)':s.label,
       data:s.values,
       borderColor:c.stroke,
       backgroundColor:c.fill,
       borderWidth:2,
       pointRadius:2.5
      };
     })
    },
    options:{
     scales:{r:{min:0,max:100,ticks:{stepSize:25,font:{size:9}}}},
     plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}}
    }
   });
  }

  var pBuckets=rep.charts&&rep.charts.positionBuckets;
  if(pBuckets&&Array.isArray(pBuckets.series)){
   drawChart('cp-buckets',{
    type:'bar',
    data:{
     labels:pBuckets.labels,
     datasets:pBuckets.series.map(function(s,idx){
      var c=palette[idx%palette.length];
      return {
       label:s.isTarget?s.label+' (You)':s.label,
       data:s.values,
       backgroundColor:c.stroke,
       borderRadius:2
      };
     })
    },
    options:{
     scales:{y:{beginAtZero:true,ticks:{precision:0}}},
     plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}}
    }
   });
  }

  var scatterPts=(rep.charts&&rep.charts.opportunityScatter)||[];
  var scatterGroups=['missing','untapped','weak'];
  var scatterColors={missing:'#dc2626',untapped:'#7c3aed',weak:'#f59e0b'};
  drawChart('cp-scatter',{
   type:'scatter',
   data:{
    datasets:scatterGroups.map(function(g){
     var pts=scatterPts.filter(function(p){return p.bucket===g;}).map(function(p){
      return {x:p.x,y:p.y,keyword:p.keyword,priority:p.priority};
     });
     return {
      label:g.charAt(0).toUpperCase()+g.slice(1),
      data:pts,
      backgroundColor:scatterColors[g],
      pointRadius:5
     };
    })
   },
   options:{
    scales:{
     x:{min:1,title:{display:true,text:'Best Competitor Position'}},
     y:{beginAtZero:true,title:{display:true,text:'Search Volume'}}
    },
    plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}}
   }
  });

  var domCard=el('div',{className:'panel-box'});
  domCard.appendChild(el('h3',null,'Domain Comparison Matrix'));
  domCard.appendChild(buildTable(
   ['Domain','Health','AI/GEO','Crawled','Indexable','Avg Words','Ref. Domains','Keywords','Top 3','4-10','Overlap'],
   (rep.domainComparison||[]).map(function(d){
    return [
     el('strong',null,d.isTarget?d.host+' (You)':d.host),
     d.healthScore!==null?String(d.healthScore):'-',
     d.geoScore!==null?String(d.geoScore):'-',
     d.hasCrawl?compactNum(d.crawledPages):'-',
     d.indexableShare!==null?String(d.indexableShare)+'%':'-',
     d.hasCrawl&&d.avgWordCount?compactNum(d.avgWordCount):'-',
     d.hasCrawl||d.referringDomains?compactNum(d.referringDomains):'-',
     compactNum(d.rankedKeywords),
     compactNum(d.top3Count),
     compactNum(d.top10Count),
     String(d.overlapPct||0)+'%'
    ];
   })
  ));
  domainBox.appendChild(domCard);

  toolbar.className='toolbar';
  var chipOpts=[
   ['all','All ('+rep.totalKeywordRows+')'],
   ['missing','Missing ('+(sum.missingCount||0)+')'],
   ['untapped','Untapped ('+(sum.untappedCount||0)+')'],
   ['weak','Weak ('+(sum.weakCount||0)+')'],
   ['strong','Strong ('+(sum.strongCount||0)+')'],
   ['shared','Shared ('+(sum.sharedCount||0)+')'],
   ['unique','Unique ('+(sum.uniqueCount||0)+')']
  ];
  chipOpts.forEach(function(pair){
   var b=el('button',{type:'button',className:'chip-btn'+(state.competitorBucket===pair[0]?' active':'')},pair[1]);
   b.addEventListener('click',function(){
    state.competitorBucket=pair[0];
    renderCompetitorsGap();
   });
   filterBox.appendChild(b);
  });

  var q=String(state.competitorSearch||'').trim().toLowerCase();
  var filtered=(rep.keywords||[]).filter(function(r){
   if(state.competitorBucket!=='all'&&r.bucket!==state.competitorBucket)return false;
   if(q&&r.keyword.indexOf(q)<0&&String(r.bestCompUrl||'').toLowerCase().indexOf(q)<0)return false;
   return true;
  });
  countLbl.textContent='Showing '+filtered.length+' of '+rep.totalKeywordRows+' keywords';

  var kwCard=el('div',{className:'panel-box'});
  kwCard.appendChild(el('h3',null,'Keyword Gap Opportunities'));
  var compHosts=comps.map(function(c){return c.host;});
  var headers=['Keyword','Gap Type','Volume','Our Pos'].concat(compHosts).concat(['Priority','Action']);
  var rowsUi=filtered.slice(0,150).map(function(r){
   var actBtn=el('button',{type:'button',className:'ah-btn'},'Create Brief');
   actBtn.addEventListener('click',function(){
    var qEl=document.getElementById('br-query');
    var tEl=document.getElementById('br-target-url');
    var cEl=document.getElementById('br-competitors');
    if(qEl)qEl.value=r.keyword;
    if(tEl)tEl.value=r.ourUrl||(payload.origin?payload.origin+'/':'');
    if(cEl){
     var urls=[];
     if(r.bestCompUrl)urls.push(r.bestCompUrl);
     comps.forEach(function(c){
      if(urls.length<5&&c.origin&&urls.indexOf(c.origin)<0&&(!r.bestCompUrl||r.bestCompUrl.indexOf(c.host)<0)){
       urls.push(c.origin);
      }
     });
     cEl.value=urls.join('\\n');
    }
    state.tab='brief';
    updateTabUi();
    loadActiveTab();
   });
   var cells=[
    el('strong',null,r.keyword),
    gapBadge(r.bucket),
    compactNum(r.volume),
    r.ourPosition!==null?'#'+String(r.ourPosition):'-'
   ];
   compHosts.forEach(function(h){
    var p=r.positionsByHost&&r.positionsByHost[h];
    cells.push(p!==null&&p!==undefined?'#'+String(p):'-');
   });
   cells.push(String(r.priority));
   cells.push(actBtn);
   return cells;
  });
  kwCard.appendChild(buildTable(headers,rowsUi));
  gapBox.appendChild(kwCard);
 }

 async function loadCompetitorsGap(){
  try{
   var q=state.snapshotId?'?snapshotId='+encodeURIComponent(String(state.snapshotId)):'';
   state.competitorsData=await apiGet('/api/workspace/competitors'+q);
   renderCompetitorsGap();
  }catch(err){
   var gapBox=document.getElementById('cp-gap-table');
   if(gapBox){
    clear(gapBox);
    gapBox.appendChild(el('div',{className:'panel-box'},err.message));
   }
  }
 }

 function cwvBadge(status){
  var cls=status==='GOOD'?'b-ok':(status==='NEEDS_IMPROVEMENT'?'b-warn':(status==='POOR'?'b-err':'b-info'));
  return el('span',{className:'badge '+cls},String(status||'UNKNOWN').replaceAll('_',' '));
 }

 function renderCwvDashboard(){
  var kpiBox=document.getElementById('cwv-kpis');
  var chartsBox=document.getElementById('cwv-charts');
  var tableBox=document.getElementById('cwv-table');
  clear(kpiBox);
  clear(chartsBox);
  clear(tableBox);
  destroyCharts(['cwv-pass-donut','cwv-metrics-bar','cwv-ttfb-hist','cwv-slowest-bar']);

  var payload=state.cwvData;
  if(!payload||!payload.snapshotId||!payload.report){
   kpiBox.className='kpis hidden';
   chartsBox.className='charts-grid hidden';
   tableBox.appendChild(el('div',{className:'panel-box'},'Run or select a crawl snapshot to inspect Core Web Vitals and crawl TTFB.'));
   return;
  }

  var rep=payload.report;
  var sum=rep.summary||{};
  if(payload.origin){
   var inHost=document.getElementById('in-host');
   if(inHost&&!inHost.value){
    try{inHost.value=new URL(payload.origin).hostname;}catch(_e){}
   }
  }

  kpiBox.className='kpis';
  [
   ['CWV Checked URLs',String(sum.checkedUrls||0),'Crawled: '+compactNum(sum.crawledUrls||0)],
   ['CWV Pass Rate',sum.passRatePct!==null&&sum.passRatePct!==undefined?String(sum.passRatePct)+'%':'-','Good: '+String(sum.goodCount||0)+' / Poor: '+String(sum.poorCount||0)],
   ['Avg LCP',sum.avgLcpMs!==null&&sum.avgLcpMs!==undefined?String(sum.avgLcpMs)+' ms':'-','Goal <= 2500 ms'],
   ['Avg INP',sum.avgInpMs!==null&&sum.avgInpMs!==undefined?String(sum.avgInpMs)+' ms':'-','Goal <= 200 ms'],
   ['Avg CLS',sum.avgCls!==null&&sum.avgCls!==undefined?String(sum.avgCls):'-','Goal <= 0.10'],
   ['Avg Crawl TTFB',sum.avgCrawlTtfbMs!==null&&sum.avgCrawlTtfbMs!==undefined?String(sum.avgCrawlTtfbMs)+' ms':'-','Avg Perf: '+(sum.avgPerfScore!==null&&sum.avgPerfScore!==undefined?String(sum.avgPerfScore):'-')]
  ].forEach(function(item){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},item[0]));
   c.appendChild(el('div',{className:'kpi-val'},item[1]));
   c.appendChild(el('div',{className:'kpi-sub'},item[2]));
   kpiBox.appendChild(c);
  });

  chartsBox.className='charts-grid';
  chartsBox.appendChild(createChartCard('Core Web Vitals Pass Rate','cwv-pass-donut',205));
  chartsBox.appendChild(createChartCard('Metric Thresholds (LCP / INP / CLS)','cwv-metrics-bar',205));
  chartsBox.appendChild(createChartCard('Crawl Server TTFB Distribution','cwv-ttfb-hist',205));
  chartsBox.appendChild(createChartCard(payload.hasCwv?'Slowest URLs by LCP (ms)':'Slowest Crawled URLs by TTFB (ms)','cwv-slowest-bar',205));

  var passList=(rep.charts&&rep.charts.passBreakdown)||[];
  var passSum=passList.reduce(function(s,i){return s+i.count;},0);
  drawChart('cwv-pass-donut',{
   type:'doughnut',
   data:{
    labels:passSum>0?passList.map(function(i){return i.label+' ('+i.count+')';}):['No CWV records yet'],
    datasets:[{data:passSum>0?passList.map(function(i){return i.count;}):[1],backgroundColor:passSum>0?passList.map(function(i){return i.color;}):['#e5e7eb'],borderWidth:1}]
   },
   options:{cutout:'60%',plugins:{legend:{position:'right',labels:{boxWidth:10,font:{size:11}}}}}
  });

  var mh=rep.charts&&rep.charts.metricHealth;
  if(mh){
   drawChart('cwv-metrics-bar',{
    type:'bar',
    data:{
     labels:mh.labels,
     datasets:[
      {label:'Good',data:mh.good,backgroundColor:'#157347',borderRadius:2},
      {label:'Needs Improvement',data:mh.needsImprovement,backgroundColor:'#f59e0b',borderRadius:2},
      {label:'Poor',data:mh.poor,backgroundColor:'#dc2626',borderRadius:2}
     ]
    },
    options:{
     scales:{x:{stacked:true},y:{stacked:true,beginAtZero:true,ticks:{precision:0}}},
     plugins:{legend:{position:'bottom',labels:{boxWidth:10,font:{size:11}}}}
    }
   });
  }

  var ttfbHist=(rep.charts&&rep.charts.ttfbHistogram)||[];
  drawChart('cwv-ttfb-hist',{
   type:'bar',
   data:{
    labels:ttfbHist.map(function(i){return i.label;}),
    datasets:[{label:'URLs',data:ttfbHist.map(function(i){return i.count;}),backgroundColor:ttfbHist.map(function(i){return i.color;}),borderRadius:2}]
   },
   options:{
    scales:{y:{beginAtZero:true,ticks:{precision:0}}},
    plugins:{legend:{display:false}}
   }
  });

  var slowList=(rep.charts&&rep.charts.slowestUrls)||[];
  drawChart('cwv-slowest-bar',{
   type:'bar',
   data:{
    labels:slowList.map(function(s){return s.label;}),
    datasets:[{
     label:'ms',
     data:slowList.map(function(s){return s.value;}),
     backgroundColor:slowList.map(function(s){return s.status==='POOR'?'#dc2626':(s.status==='NEEDS_IMPROVEMENT'?'#f59e0b':'#014cd9');}),
     borderRadius:2
    }]
   },
   options:{
    indexAxis:'y',
    scales:{x:{beginAtZero:true}},
    plugins:{legend:{display:false}}
   }
  });

  var recs=Array.isArray(rep.records)?rep.records:[];
  var recBox=el('div',{className:'panel-box'});
  recBox.appendChild(el('h3',null,'URL Core Web Vitals Matrix ('+recs.length+')'));
  if(recs.length===0){
   recBox.appendChild(el('p',{className:'muted',style:'margin:0'},'No CrUX/PSI URL rows saved yet. Click Load Sample CWV CSV + Import CWV CSV, or Run Live PSI Batch with --allow-network.'));
  }else{
   recBox.appendChild(buildTable(
    ['URL','Strategy','Status','Perf','LCP (ms)','INP (ms)','CLS','TTFB (ms)','Source'],
    recs.map(function(r){
     return [
      inspectBtn(r.url),
      r.strategy,
      cwvBadge(r.overallStatus),
      r.perfScore!==null?String(r.perfScore):'-',
      r.lcpMs!==null?String(r.lcpMs):'-',
      r.inpMs!==null?String(r.inpMs):'-',
      r.cls!==null?String(r.cls):'-',
      r.ttfbMs!==null?String(r.ttfbMs):'-',
      r.source
     ];
    })
   ));
  }
  tableBox.appendChild(recBox);
 }

 function renderSitemapDiff(){
  var box=document.getElementById('sm-results');
  clear(box);
  var d=state.sitemapDiffData;
  if(!d||!d.summary)return;
  var sum=d.summary;
  var strip=el('div',{className:'kpis',style:'margin-bottom:10px'});
  [
   ['Sitemap URLs',String(sum.sitemapTotal||0)],
   ['Healthy in Both',String(sum.inBothHealthyCount||0)],
   ['Polluted',String(sum.pollutedCount||0)],
   ['Missing from Sitemap',String(sum.missingFromSitemapCount||0)],
   ['Health %',String(sum.sitemapHealthPct||0)+'%']
  ].forEach(function(pair){
   var c=el('div',{className:'kpi'});
   c.appendChild(el('div',{className:'kpi-label'},pair[0]));
   c.appendChild(el('div',{className:'kpi-val'},pair[1]));
   strip.appendChild(c);
  });
  box.appendChild(strip);

  var acts=el('div',{style:'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px'});
  if((d.missingFromSitemapUrls||[]).length>0){
   var sendBtn=el('button',{type:'button',className:'primary'},'Send Missing to IndexNow ('+d.missingFromSitemapUrls.length+')');
   sendBtn.addEventListener('click',function(){
    var urlsBox=document.getElementById('in-urls');
    var hostBox=document.getElementById('in-host');
    if(urlsBox){
     urlsBox.value=d.missingFromSitemapUrls.map(function(u){return u.url;}).join('\\n');
    }
    if(hostBox&&d.missingFromSitemapUrls[0]){
     try{hostBox.value=new URL(d.missingFromSitemapUrls[0].url).hostname;}catch(_e){}
    }
   });
   acts.appendChild(sendBtn);
  }
  if(d.cleanSitemapXml){
   var copyXmlBtn=el('button',{type:'button'},'Copy Clean Sitemap XML');
   copyXmlBtn.addEventListener('click',async function(){
    if(navigator.clipboard){
     try{
      await navigator.clipboard.writeText(d.cleanSitemapXml);
      document.getElementById('sm-msg').textContent='Clean sitemap.xml copied to clipboard.';
     }catch(_e){}
    }
   });
   acts.appendChild(copyXmlBtn);
  }
  if(acts.childNodes.length>0)box.appendChild(acts);

  if((d.pollutedUrls||[]).length>0){
   box.appendChild(el('h4',{style:'margin:8px 0 4px;font-size:12px'},'Polluted Sitemap Entries (Remove from sitemap.xml)'));
   box.appendChild(buildTable(
    ['URL','Status','Reason'],
    d.pollutedUrls.slice(0,25).map(function(p){return [inspectBtn(p.url),statusBadge(p.status||404),p.reason];})
   ));
  }
  if((d.missingFromSitemapUrls||[]).length>0){
   box.appendChild(el('h4',{style:'margin:10px 0 4px;font-size:12px'},'Indexable Crawl URLs Missing from Sitemap'));
   box.appendChild(buildTable(
    ['URL','Status'],
    d.missingFromSitemapUrls.slice(0,25).map(function(m){return [inspectBtn(m.url),statusBadge(m.status||200)];})
   ));
  }
 }

 async function loadCwvDashboard(){
  try{
   var q=state.snapshotId?'?snapshotId='+encodeURIComponent(String(state.snapshotId)):'';
   state.cwvData=await apiGet('/api/workspace/cwv'+q);
   renderCwvDashboard();
  }catch(err){
   var tableBox=document.getElementById('cwv-table');
   if(tableBox){
    clear(tableBox);
    tableBox.appendChild(el('div',{className:'panel-box'},err.message));
   }
  }
 }

 async function loadIntelProviders(){
  try{
   state.intelProviders=await apiGet('/api/intel/providers');
  }catch(err){
   state.intelProviders=null;
   var box=document.getElementById('intel-vault-box');
   if(box){
    clear(box);
    box.appendChild(el('p',{className:'muted'},err.message||'Failed to load Open Sources and BYOK Vault.'));
   }
   return;
  }
  renderIntelVault();
  renderIntelSearchResults();
  renderIntelDomainResults();
 }

 function renderIntelVault(){
  var box=document.getElementById('intel-vault-box');
  if(!box)return;
  clear(box);
  var data=state.intelProviders;
  if(!data){
   box.appendChild(el('p',{className:'muted'},'Loading Open Sources & local BYOK Key Vault...'));
   return;
  }
  box.appendChild(el('h3',null,'Built-In Free Open Sources & Optional Local BYOK Key Vault'));
  box.appendChild(el('p',{className:'muted',style:'margin:0 0 10px;font-size:12px'},'Open sources work immediately with zero API keys. Save optional personal API keys in your local SQLite vault to unlock live Google SERP, Domain Authority ratings, Ads search volumes, and expanded PSI quota at $0 platform fee.'));

  var openBar=el('div',{className:'chip-bar',style:'margin-bottom:12px'});
  (data.openSources||[]).forEach(function(src){
   openBar.appendChild(el('span',{className:'badge b-ok',title:(src.capabilities||[]).join(', ')},src.name+' - '+src.auth));
  });
  box.appendChild(openBar);

  var grid=el('div',{className:'split-tools'});
  (data.providers||[]).forEach(function(p){
   var card=el('div',{style:'border:1px solid var(--border);border-radius:4px;padding:10px 12px;background:var(--surface)'});
   var head=el('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;flex-wrap:wrap'});
   var titleWrap=el('div');
   titleWrap.appendChild(el('strong',{style:'font-size:13px'},p.name));
   titleWrap.appendChild(el('div',{className:'muted',style:'font-size:11.5px'},p.tier+' · '+(p.capabilities||[]).join(' · ')));
   head.appendChild(titleWrap);
   head.appendChild(el('span',{className:'badge '+(p.configured?'b-ok':'b-info')},p.configured?('Configured ('+p.maskedPreview+')'):'Optional Key'));
   card.appendChild(head);

   var form=el('form',{style:'display:flex;gap:6px;flex-wrap:wrap;align-items:center'});
   form.setAttribute('data-vault-provider',p.id);
   var loginInput=null;
   var secretInput=null;
   if(p.authType==='basic'){
    loginInput=el('input',{type:'text',autocomplete:'off',placeholder:'DataForSEO login / email',style:'min-width:140px;flex:1'});
    secretInput=el('input',{type:'password',autocomplete:'off',placeholder:'API password',style:'min-width:140px;flex:1'});
    form.appendChild(loginInput);
    form.appendChild(secretInput);
   }else{
    secretInput=el('input',{type:'password',autocomplete:'off',placeholder:p.configured?'Replace API key...':'Paste API key...',style:'min-width:200px;flex:1'});
    form.appendChild(secretInput);
   }
   var saveBtn=el('button',{type:'submit',className:'primary'},'Save Key');
   form.appendChild(saveBtn);
   var statusEl=el('div',{className:'muted',style:'font-size:11.5px;margin-top:5px'},p.docsUrl?('Provider docs: '+p.docsUrl):'');
   if(p.configured){
    var delBtn=el('button',{type:'button'},'Remove');
    delBtn.addEventListener('click',async function(){
     delBtn.disabled=true;
     try{
      state.intelProviders=await apiMutate('DELETE','/api/intel/providers/'+encodeURIComponent(p.id));
      renderIntelVault();
     }catch(err){
      statusEl.textContent=err.message;
      delBtn.disabled=false;
     }
    });
    form.appendChild(delBtn);
   }
   form.addEventListener('submit',async function(ev){
    ev.preventDefault();
    var body={provider:p.id};
    if(p.authType==='basic'){
     var lg=loginInput.value.trim();
     var pw=secretInput.value.trim();
     if(!lg||!pw){
      statusEl.textContent='Enter both login and password.';
      return;
     }
     body.login=lg;
     body.password=pw;
    }else{
     var ak=secretInput.value.trim();
     if(!ak){
      statusEl.textContent='Enter a non-empty API key.';
      return;
     }
     body.apiKey=ak;
    }
    saveBtn.disabled=true;
    try{
     state.intelProviders=await apiMutate('POST','/api/intel/providers',body);
     renderIntelVault();
    }catch(err){
     statusEl.textContent=err.message;
     saveBtn.disabled=false;
    }
   });
   card.appendChild(form);
   card.appendChild(statusEl);
   grid.appendChild(card);
  });
  box.appendChild(grid);
 }

 function renderIntelSearchResults(){
  var box=document.getElementById('intel-search-results');
  if(!box)return;
  clear(box);
  var data=state.intelSearchData;
  if(!data)return;

  var kpis=el('div',{className:'kpis',style:'margin-bottom:12px'});
  [
   ['Provider Used',String(data.providerUsed||'open').toUpperCase(),data.country?('Region: '+String(data.country).toUpperCase()+' / '+String(data.locale||'en')):''],
   ['Organic Results',String((data.organicResults||[]).length),'Live Top URLs'],
   ['PAA / Questions',String((data.peopleAlsoAsk||[]).length),'Question intent ideas'],
   ['Authority Enriched',String(Object.keys(data.domainAuthority||{}).length),Object.keys(data.domainAuthority||{}).length>0?'OpenPageRank 0-10':'Optional free OPR key']
  ].forEach(function(item){
   var card=el('div',{className:'kpi'});
   card.appendChild(el('div',{className:'kpi-label'},item[0]));
   card.appendChild(el('div',{className:'kpi-val'},item[1]));
   card.appendChild(el('div',{className:'kpi-sub'},item[2]));
   kpis.appendChild(card);
  });
  box.appendChild(kpis);

  var panel=el('div',{className:'panel-box'});
  var topRow=el('div',{className:'toolbar'});
  topRow.appendChild(el('h3',{style:'margin:0'},'Live SERP Results for "'+(data.query||'')+'"'));
  var acts=el('div',{style:'display:flex;gap:8px;flex-wrap:wrap'});
  var sendBriefBtn=el('button',{type:'button',id:'intel-send-brief-btn',className:'primary',disabled:!(data.organicResults&&data.organicResults.length)},'Send Top-10 to Competitor Brief');
  sendBriefBtn.addEventListener('click',function(){
   var qEl=document.getElementById('br-query');
   var cEl=document.getElementById('br-competitors');
   if(qEl)qEl.value=data.query||'';
   if(cEl)cEl.value=(data.organicResults||[]).map(function(r){return r.url;}).join('\\n');
   state.tab='brief';
   updateTabUi();
  });
  var volBtn=el('button',{type:'button',id:'intel-volumes-btn'},'Get Search Volumes (DataForSEO)');
  volBtn.addEventListener('click',async function(){
   volBtn.disabled=true;
   var kws=[data.query].concat((data.relatedSearches||[]).slice(0,9)).filter(Boolean);
   try{
    state.intelVolumesData=await apiMutate('POST','/api/intel/keywords-volumes',{keywords:kws});
    renderIntelSearchResults();
   }catch(err){
    state.intelVolumesData={ok:false,message:err.message};
    renderIntelSearchResults();
   }
  });
  acts.appendChild(sendBriefBtn);
  acts.appendChild(volBtn);
  topRow.appendChild(acts);
  panel.appendChild(topRow);

  if(data.knowledgeGraph&&data.knowledgeGraph.title){
   var kg=el('div',{style:'border:1px solid var(--border);border-radius:4px;padding:10px 12px;margin-bottom:10px;background:var(--surface)'});
   var kgHead=el('div',{style:'display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px'});
   kgHead.appendChild(el('span',{className:'badge b-info'},data.knowledgeGraph.type||'Entity'));
   kgHead.appendChild(el('strong',null,data.knowledgeGraph.title));
   if(data.knowledgeGraph.url)kgHead.appendChild(makeLink(data.knowledgeGraph.url,'Reference'));
   kg.appendChild(kgHead);
   if(data.knowledgeGraph.description)kg.appendChild(el('div',{className:'muted',style:'font-size:12px'},data.knowledgeGraph.description));
   panel.appendChild(kg);
  }

  if(Array.isArray(data.organicResults)&&data.organicResults.length>0){
   var rows=data.organicResults.map(function(r){
    var cell=el('div');
    cell.appendChild(makeLink(r.url,r.title||r.url));
    cell.appendChild(el('div',{className:'muted',style:'font-size:11.5px'},r.url));
    if(r.snippet)cell.appendChild(el('div',{style:'font-size:12px;margin-top:2px'},r.snippet));
    var authCell=r.openPageRank!==undefined&&r.openPageRank!==null
     ?('OPR '+r.openPageRank+'/10'+(r.globalRank?' (#'+r.globalRank.toLocaleString()+')':''))
     :'-';
    var auditBtn=el('button',{type:'button'},'Use in Audit');
    auditBtn.addEventListener('click',function(){
     var auditUrl=document.getElementById('audit-url');
     if(auditUrl)auditUrl.value=r.url;
    });
    return [String(r.position),cell,r.domain,authCell,auditBtn];
   });
   panel.appendChild(buildTable(['#','Result','Domain','OpenPageRank','Action'],rows));
  }else{
   panel.appendChild(el('p',{className:'muted'},'No organic results returned for this query. Try switching provider or saving a free Serper / Brave key in the BYOK Vault below.'));
  }

  if(Array.isArray(data.peopleAlsoAsk)&&data.peopleAlsoAsk.length>0){
   panel.appendChild(el('h4',{style:'margin:12px 0 6px;font-size:12px;text-transform:uppercase;color:var(--muted)'},'People Also Ask / Question Ideas'));
   var paaBar=el('div',{className:'chip-bar'});
   data.peopleAlsoAsk.forEach(function(q){
    var chip=el('button',{type:'button',className:'chip-btn'},q);
    chip.addEventListener('click',function(){
     var qi=document.getElementById('intel-query');
     if(qi)qi.value=q;
    });
    paaBar.appendChild(chip);
   });
   panel.appendChild(paaBar);
  }

  if(state.intelVolumesData){
   var vBox=el('div',{style:'margin-top:12px;border-top:1px solid var(--border);padding-top:10px'});
   if(state.intelVolumesData.ok&&Array.isArray(state.intelVolumesData.results)){
    vBox.appendChild(el('h4',{style:'margin:0 0 6px;font-size:12px'},'Google Ads Monthly Search Volumes & CPC (DataForSEO BYOK)'));
    vBox.appendChild(buildTable(['Keyword','Monthly Volume','CPC ($)','Competition'],state.intelVolumesData.results.map(function(v){
     return [v.keyword,String(v.searchVolume??0),v.cpc!==null&&v.cpc!==undefined?String(v.cpc):'-',v.competition||'-'];
    })));
   }else{
    vBox.appendChild(el('div',{className:'badge b-warn'},state.intelVolumesData.message||'Save DataForSEO login + password in BYOK Vault for search volumes.'));
   }
   panel.appendChild(vBox);
  }

  if(Array.isArray(data.warnings)&&data.warnings.length>0){
   panel.appendChild(el('div',{className:'muted',style:'margin-top:8px;font-size:11.5px'},'Notes: '+data.warnings.join(' | ')));
  }
  box.appendChild(panel);
 }

 function fmtCompactNum(val){
  if(val===null||val===undefined||Number.isNaN(Number(val)))return 'N/A';
  var n=Number(val);
  if(Math.abs(n)>=1000000)return (n/1000000).toFixed(1)+'M';
  if(Math.abs(n)>=1000)return (n/1000).toFixed(1)+'K';
  return String(Math.round(n));
 }

 function renderSiteExplorerStatus(){
  var st=state.siteExplorerStatus;
  if(!st)return;
  var badges=document.getElementById('se-provider-badges');
  if(badges){
   clear(badges);
   var dfsReady=Boolean(st.configuredProviders&&st.configuredProviders.dataforseo);
   var oprReady=Boolean(st.configuredProviders&&st.configuredProviders.openpagerank);
   badges.appendChild(el('span',{className:'badge '+(dfsReady?'b-ok':'b-warn')},dfsReady?'DataForSEO: Ready':'DataForSEO: Optional Key'));
   badges.appendChild(el('span',{className:'badge '+(oprReady?'b-ok':'b-info')},oprReady?'OpenPageRank: Ready':'OpenPageRank: Optional'));
  }
  var b=st.budget||{};
  var capUsd=b.monthlyCapUsd??25;
  var spendLbl=document.getElementById('se-spend-label');
  if(spendLbl){
   spendLbl.textContent='Spent $'+Number(b.monthlySpentUsd||0).toFixed(2)+' / $'+Number(capUsd).toFixed(2)+' ('+String(b.callsCount||0)+' calls · Remaining $'+Number(b.remainingUsd||0).toFixed(2)+')';
  }
  var capInp=document.getElementById('se-cap-input');
  var ttlInp=document.getElementById('se-ttl-input');
  if(capInp&&document.activeElement!==capInp&&b.monthlyCapUsd!==undefined)capInp.value=String(b.monthlyCapUsd);
  if(ttlInp&&document.activeElement!==ttlInp&&b.cacheTtlDays!==undefined)ttlInp.value=String(b.cacheTtlDays);

  var chips=document.getElementById('se-recent-chips');
  if(chips){
   clear(chips);
   var recents=Array.isArray(st.recentCachedDomains)?st.recentCachedDomains:[];
   if(recents.length>0){
    chips.appendChild(el('span',{className:'muted',style:'font-size:11.5px;align-self:center;margin-right:4px'},'Cached ($0):'));
    recents.slice(0,12).forEach(function(item){
     var lbl=item.domain+(item.authorityScore!==null&&item.authorityScore!==undefined?' ('+String(item.authorityScore)+')':'');
     var btn=el('button',{type:'button',className:'chip-btn'},lbl);
     btn.addEventListener('click',function(){
      var domEl=document.getElementById('se-domain');
      var forceEl=document.getElementById('se-force-refresh');
      if(domEl)domEl.value=item.domain;
      if(forceEl)forceEl.checked=false;
      runSiteExplorerDomain(item.domain);
     });
     chips.appendChild(btn);
    });
   }
  }
 }

 function renderSiteExplorerResults(){
  var box=document.getElementById('se-results');
  if(!box)return;
  clear(box);
  var d=state.siteExplorerData;
  if(!d)return;

  var h=d.headline||{};
  var headPanel=el('div',{className:'panel-box'});
  var headRow=el('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px'});
  var titleLeft=el('div',{style:'display:flex;align-items:center;gap:8px;flex-wrap:wrap'});
  titleLeft.appendChild(el('h3',{style:'margin:0'},d.domain));
  titleLeft.appendChild(el('span',{className:'badge b-info'},'loc '+String(d.locationCode||2840)+' / '+String(d.languageCode||'en')));
  if(d.cache&&d.cache.hits>0){
   titleLeft.appendChild(el('span',{className:'badge b-ok'},'Cache Hits: '+String(d.cache.hits)));
  }
  headRow.appendChild(titleLeft);
  var vetJumpBtn=el('button',{type:'button',id:'se-vet-donor-btn'},'Vet as Link Donor');
  vetJumpBtn.addEventListener('click',function(){
   state.tab='backlinks';
   state.backlinksMode='vet';
   updateTabUi();
   var vetInp=document.getElementById('bl-vet-url');
   if(vetInp)vetInp.value='https://'+d.domain+'/';
   loadBacklinksAudit();
  });
  headRow.appendChild(vetJumpBtn);
  headPanel.appendChild(headRow);

  var pillars=el('div',{className:'se-pillars'});

  var pAuth=el('div',{className:'se-pillar'});
  pAuth.appendChild(el('div',{className:'se-pillar-lbl'},'Authority Score'));
  pAuth.appendChild(el('div',{className:'se-pillar-val'},h.authorityScore!==null&&h.authorityScore!==undefined?(String(h.authorityScore)+'/100'):'N/A'));
  var authSub=h.openPageRankDecimal!==null&&h.openPageRankDecimal!==undefined
   ?('OpenPageRank: '+String(h.openPageRankDecimal)+'/10'+(h.authoritySource==='dataforseo'?' · DFS Rank '+String(h.dataforseoRank??0):''))
   :(h.authoritySource==='dataforseo'?'DFS Domain Rank '+String(h.dataforseoRank??0):'Configure DataForSEO or OPR');
  pAuth.appendChild(el('div',{className:'se-pillar-sub'},authSub));
  pillars.appendChild(pAuth);

  var pLinks=el('div',{className:'se-pillar'});
  pLinks.appendChild(el('div',{className:'se-pillar-lbl'},'Referring Domains'));
  pLinks.appendChild(el('div',{className:'se-pillar-val'},h.referringDomains!==null&&h.referringDomains!==undefined?fmtCompactNum(h.referringDomains):'N/A'));
  var linkSub=(h.backlinks!==null&&h.backlinks!==undefined?('Backlinks: '+fmtCompactNum(h.backlinks)):'Backlinks: N/A')
   +(h.dofollowPct!==null&&h.dofollowPct!==undefined?(' · '+String(h.dofollowPct)+'% dofollow'):'')
   +(h.spamScore!==null&&h.spamScore!==undefined?(' · Spam '+String(Math.round(h.spamScore))):'');
  pLinks.appendChild(el('div',{className:'se-pillar-sub'},linkSub));
  pillars.appendChild(pLinks);

  var pTraffic=el('div',{className:'se-pillar'});
  pTraffic.appendChild(el('div',{className:'se-pillar-lbl'},'Est. Organic Traffic'));
  pTraffic.appendChild(el('div',{className:'se-pillar-val'},h.organicTrafficEtv!==null&&h.organicTrafficEtv!==undefined?(fmtCompactNum(h.organicTrafficEtv)+'/mo'):'N/A'));
  var trSub=h.organicTrafficValueUsd!==null&&h.organicTrafficValueUsd!==undefined
   ?('Traffic Value: $'+fmtCompactNum(h.organicTrafficValueUsd)+'/mo'+(h.paidTrafficEtv?' · Paid: '+fmtCompactNum(h.paidTrafficEtv):''))
   :'Connect DataForSEO for traffic ETV';
  pTraffic.appendChild(el('div',{className:'se-pillar-sub'},trSub));
  pillars.appendChild(pTraffic);

  var pKws=el('div',{className:'se-pillar'});
  pKws.appendChild(el('div',{className:'se-pillar-lbl'},'Organic Keywords'));
  pKws.appendChild(el('div',{className:'se-pillar-val'},h.organicKeywords!==null&&h.organicKeywords!==undefined?fmtCompactNum(h.organicKeywords):'N/A'));
  var kwSub=h.top3Keywords!==null&&h.top3Keywords!==undefined
   ?('Top 3: '+fmtCompactNum(h.top3Keywords)+' · Top 10: '+fmtCompactNum(h.top10Keywords))
   :'Ranked keywords count';
  pKws.appendChild(el('div',{className:'se-pillar-sub'},kwSub));
  pillars.appendChild(pKws);

  headPanel.appendChild(pillars);

  var pos=d.trafficOverview&&d.trafficOverview.positions;
  if(pos){
   var buckets=[
    ['#1',Number(pos.pos1||0),'#15803d'],
    ['#2-3',Number(pos.pos2_3||0),'#22c55e'],
    ['#4-10',Number(pos.pos4_10||0),'#014cd9'],
    ['#11-20',Number(pos.pos11_20||0),'#60a5fa'],
    ['#21-50',Number(pos.pos21_30||0)+Number(pos.pos31_50||0),'#f59e0b'],
    ['#51-100',Number(pos.pos51_100||0),'#9ca3af']
   ];
   var totalPos=buckets.reduce(function(acc,b){return acc+b[1];},0);
   if(totalPos>0){
    var posWrap=el('div',{style:'margin-top:6px'});
    var strip=el('div',{className:'se-pos-strip'});
    buckets.forEach(function(b){
     if(b[1]<=0)return;
     var pct=((b[1]/totalPos)*100).toFixed(2);
     strip.appendChild(el('div',{style:'width:'+pct+'%;background:'+b[2],title:b[0]+': '+String(b[1])}));
    });
    posWrap.appendChild(strip);
    var leg=el('div',{style:'display:flex;gap:12px;flex-wrap:wrap;font-size:11.5px;color:#4b5563'});
    buckets.forEach(function(b){
     var item=el('span',{style:'display:inline-flex;align-items:center;gap:4px'});
     item.appendChild(el('span',{style:'width:8px;height:8px;border-radius:2px;display:inline-block;background:'+b[2]}));
     item.appendChild(el('span',null,b[0]+': '+fmtCompactNum(b[1])));
     leg.appendChild(item);
    });
    posWrap.appendChild(leg);
    headPanel.appendChild(posWrap);
   }
  }

  var footerLine='Cache: '+String(d.cache?.hits||0)+' hit / '+String(d.cache?.misses||0)+' live (TTL '+String(d.cache?.ttlDays??14)+'d) · Request cost: $'+Number(d.cost?.requestCostUsd||0).toFixed(4)+' · Monthly spend: $'+Number(d.cost?.monthlySpentUsd||0).toFixed(2)+' / $'+Number(d.cost?.monthlyCapUsd??25).toFixed(2);
  headPanel.appendChild(el('div',{className:'muted',style:'margin-top:10px;font-size:11.5px'},footerLine));
  if(Array.isArray(d.warnings)&&d.warnings.length>0){
   headPanel.appendChild(el('div',{className:'badge b-warn',style:'margin-top:8px;white-space:normal'},d.warnings.join(' | ')));
  }
  box.appendChild(headPanel);

  var subPanel=el('div',{className:'panel-box'});
  var subBar=el('div',{className:'se-subtabs'});
  var subTabs=[
   ['keywords','Top Keywords ('+String(d.rankedKeywords?.keywords?.length||0)+')'],
   ['pages','Top Pages ('+String(d.topPages?.length||0)+')'],
   ['refdoms','Referring Domains ('+String(d.referringDomains?.items?.length||0)+')'],
   ['anchors','Top Anchors ('+String(d.anchors?.items?.length||0)+')'],
   ['competitors','Competitors ('+String(d.competitors?.items?.length||0)+')'],
   ['open','Archive & Open Intel']
  ];
  subTabs.forEach(function(t){
   var btn=el('button',{type:'button',className:'tab-btn',style:'padding:5px 10px'},t[1]);
   btn.setAttribute('aria-selected',state.seSubTab===t[0]?'true':'false');
   btn.addEventListener('click',function(){
    state.seSubTab=t[0];
    renderSiteExplorerResults();
   });
   subBar.appendChild(btn);
  });
  subPanel.appendChild(subBar);

  if(state.seSubTab==='keywords'){
   var kws=d.rankedKeywords?.keywords||[];
   if(kws.length===0){
    subPanel.appendChild(el('p',{className:'muted'},'No DataForSEO ranked keywords available yet for this domain.'));
   }else{
    subPanel.appendChild(buildTable(['Keyword','Pos','Volume','ETV','CPC','Intent','URL'],kws.map(function(k){
     return [
      k.keyword,
      k.position!==null&&k.position!==undefined?String(k.position):'-',
      fmtCompactNum(k.searchVolume),
      fmtCompactNum(k.etv),
      k.cpc!==null&&k.cpc!==undefined?('$'+Number(k.cpc).toFixed(2)):'-',
      k.intent||'-',
      k.url?makeLink(k.url,k.url):'-'
     ];
    })));
   }
  }else if(state.seSubTab==='pages'){
   var pgs=d.topPages||[];
   if(pgs.length===0){
    subPanel.appendChild(el('p',{className:'muted'},'No ranked top pages returned yet for this domain.'));
   }else{
    subPanel.appendChild(buildTable(['URL','Est. Traffic (ETV)','Keywords','Best Pos','Top Keyword'],pgs.map(function(p){
     return [
      makeLink(p.url,p.url),
      fmtCompactNum(p.etv),
      String(p.keywords||0),
      p.bestPosition!==null&&p.bestPosition!==undefined?String(p.bestPosition):'-',
      p.topKeyword||'-'
     ];
    })));
   }
  }else if(state.seSubTab==='refdoms'){
   var rds=d.referringDomains?.items||[];
   if(rds.length===0){
    subPanel.appendChild(el('p',{className:'muted'},'No referring domains list returned yet.'));
   }else{
    subPanel.appendChild(buildTable(['Referring Domain','Rank','Backlinks','Dofollow','Nofollow','Spam Score','First Seen'],rds.map(function(r){
     return [
      r.domain,
      String(r.rank||0),
      fmtCompactNum(r.backlinks),
      fmtCompactNum(r.dofollowBacklinks),
      fmtCompactNum(r.nofollowBacklinks),
      r.spamScore!==null&&r.spamScore!==undefined?String(Math.round(Number(r.spamScore))):'-',
      r.firstSeen?String(r.firstSeen).slice(0,10):'-'
     ];
    })));
   }
  }else if(state.seSubTab==='anchors'){
   var ancs=d.anchors?.items||[];
   if(ancs.length===0){
    subPanel.appendChild(el('p',{className:'muted'},'No anchor profile data returned yet.'));
   }else{
    subPanel.appendChild(buildTable(['Anchor Text','Ref Domains','Backlinks','Dofollow','First Seen'],ancs.map(function(a){
     return [
      a.anchor,
      fmtCompactNum(a.referringMainDomains??a.referringDomains),
      fmtCompactNum(a.backlinks),
      fmtCompactNum(a.dofollowBacklinks),
      a.firstSeen?String(a.firstSeen).slice(0,10):'-'
     ];
    })));
   }
  }else if(state.seSubTab==='competitors'){
   var comps=d.competitors?.items||[];
   if(comps.length===0){
    subPanel.appendChild(el('p',{className:'muted'},'No SERP competitors data returned yet.'));
   }else{
    subPanel.appendChild(buildTable(['Competitor Domain','Avg Pos','Keyword Overlap','Org Traffic (ETV)','Org Keywords','Action'],comps.map(function(c){
     var exBtn=el('button',{type:'button'},'Explore');
     exBtn.addEventListener('click',function(){
      var domEl=document.getElementById('se-domain');
      if(domEl)domEl.value=c.domain;
      runSiteExplorerDomain(c.domain);
     });
     return [
      c.domain,
      c.avgPosition!==null&&c.avgPosition!==undefined?Number(c.avgPosition).toFixed(1):'-',
      fmtCompactNum(c.intersections),
      fmtCompactNum(c.organicTrafficEtv),
      fmtCompactNum(c.organicKeywords),
      exBtn
     ];
    })));
   }
  }else{
   var openS=d.openSources||{};
   var wb=openS.wayback;
   var cc=openS.commonCrawl;
   var wiki=openS.wikipedia;
   if(wiki&&wiki.matched){
    var wRow=el('div',{style:'margin-bottom:10px'});
    wRow.appendChild(el('span',{className:'badge b-info',style:'margin-right:6px'},'Wikipedia'));
    wRow.appendChild(makeLink(wiki.url,wiki.title));
    if(wiki.description)wRow.appendChild(el('span',{className:'muted',style:'margin-left:6px;font-size:12px'},wiki.description));
    subPanel.appendChild(wRow);
   }
   var wbRows=wb&&(wb.yearlyBreakdown||wb.yearlyTimeline)||[];
   if(wbRows.length>0){
    subPanel.appendChild(el('h4',{style:'margin:8px 0 6px;font-size:12px;color:var(--muted)'},'Wayback Machine Years ('+wbRows.length+')'));
    subPanel.appendChild(buildTable(['Year','Captures','Top Sections'],wbRows.slice(-8).map(function(y){
     return [String(y.year),String(y.captures),(y.sections||[]).slice(0,5).join(', ')];
    })));
   }
   if(cc&&Array.isArray(cc.urls)&&cc.urls.length>0){
    subPanel.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px;color:var(--muted)'},'Common Crawl CDX ('+cc.indexId+')'));
    subPanel.appendChild(buildTable(['URL','Status','MIME'],cc.urls.slice(0,12).map(function(u){
     return [makeLink(u.url,u.url),String(u.status),String(u.mime)];
    })));
   }
   if((!wiki||!wiki.matched)&&wbRows.length===0&&(!cc||!cc.urls||cc.urls.length===0)){
    subPanel.appendChild(el('p',{className:'muted'},'No Wayback, Common Crawl, or Wikipedia records cached for this lookup.'));
   }
  }

  box.appendChild(subPanel);
 }

 async function loadSiteExplorerTab(){
  try{
   state.siteExplorerStatus=await apiGet('/api/intel/site-explorer/status');
   renderSiteExplorerStatus();
  }catch(_e){}
  renderSiteExplorerResults();
 }

 async function runSiteExplorerDomain(domainArg){
  var msg=document.getElementById('se-msg');
  var btn=document.getElementById('se-run-btn');
  var domInp=document.getElementById('se-domain');
  var domain=String(domainArg||(domInp?domInp.value:'')).trim();
  if(!domain)return;
  if(btn)btn.disabled=true;
  if(msg)msg.textContent='Querying shared cache, OpenPageRank, DataForSEO Backlinks & Labs, and open sources...';
  try{
   var payload={
    domain:domain,
    locationCode:Number(document.getElementById('se-location')?.value||2840),
    languageCode:document.getElementById('se-lang')?.value||'en',
    includeBacklinks:Boolean(document.getElementById('se-inc-bl')?.checked),
    includeTraffic:Boolean(document.getElementById('se-inc-traffic')?.checked),
    includeKeywords:Boolean(document.getElementById('se-inc-kw')?.checked),
    includeCompetitors:Boolean(document.getElementById('se-inc-comp')?.checked),
    forceRefresh:Boolean(document.getElementById('se-force-refresh')?.checked)
   };
   var res=await apiMutate('POST','/api/intel/site-explorer',payload);
   state.siteExplorerData=res;
   if(state.siteExplorerStatus){
    state.siteExplorerStatus.recentCachedDomains=res.recentCachedDomains||state.siteExplorerStatus.recentCachedDomains;
    if(res.cost){
     state.siteExplorerStatus.budget={
      ...(state.siteExplorerStatus.budget||{}),
      monthlySpentUsd:res.cost.monthlySpentUsd,
      monthlyCapUsd:res.cost.monthlyCapUsd,
      remainingUsd:res.cost.remainingUsd
     };
    }
    renderSiteExplorerStatus();
   }
   if(msg){
    msg.textContent='Loaded '+res.domain+' (cache '+String(res.cache?.hits||0)+' hits / '+String(res.cache?.misses||0)+' live, cost $'+Number(res.cost?.requestCostUsd||0).toFixed(4)+').';
   }
   renderSiteExplorerResults();
  }catch(err){
   if(msg)msg.textContent=err.message;
  }finally{
   if(btn)btn.disabled=false;
  }
 }

 function renderIntelDomainResults(){
  var box=document.getElementById('intel-domain-results');
  if(!box)return;
  clear(box);
  var data=state.intelDomainData;
  if(!data)return;

  var ccTotal=data.commonCrawl?Number(data.commonCrawl.totalSampled||0):0;
  var wbYearsList=data.wayback?(data.wayback.yearlyBreakdown||data.wayback.yearlyTimeline||[]):[];
  var wbYears=Array.isArray(wbYearsList)?wbYearsList.length:0;
  var wbContinuity=data.wayback?(data.wayback.summary?.sectionContinuityRatio??data.wayback.sectionContinuityRatio??1):1;
  var oprText=data.openPageRank?((data.openPageRank.pageRankDecimal??'-')+'/10'):'N/A';
  var blText=data.backlinksSummary?String(data.backlinksSummary.backlinks??0):'BYOK';

  var kpis=el('div',{className:'kpis',style:'margin-bottom:12px'});
  [
   ['Domain Audited',data.domain,(data.sourcesUsed||[]).join(', ')||'Open sources'],
   ['OpenPageRank',oprText,data.openPageRank?.globalRank?('Global #'+data.openPageRank.globalRank.toLocaleString()):'Optional free OPR key'],
   ['Common Crawl Sample',String(ccTotal)+' URLs',data.commonCrawl?.indexId||'No index match'],
   ['Wayback / Backlinks',String(wbYears)+' yrs / '+blText,data.backlinksSummary?('Ref domains: '+data.backlinksSummary.referringMainDomains):'Archive CDX + Optional DFS']
  ].forEach(function(item){
   var card=el('div',{className:'kpi'});
   card.appendChild(el('div',{className:'kpi-label'},item[0]));
   card.appendChild(el('div',{className:'kpi-val'},item[1]));
   card.appendChild(el('div',{className:'kpi-sub'},item[2]));
   kpis.appendChild(card);
  });
  box.appendChild(kpis);

  var panel=el('div',{className:'panel-box'});
  panel.appendChild(el('h3',null,'Open Intelligence Report: '+data.domain));
  if(data.wikipediaEntity&&data.wikipediaEntity.matched){
   var ent=el('div',{style:'margin-bottom:10px'});
   ent.appendChild(el('span',{className:'badge b-info',style:'margin-right:6px'},'Wikipedia Entity'));
   ent.appendChild(makeLink(data.wikipediaEntity.url,data.wikipediaEntity.title));
   if(data.wikipediaEntity.description)ent.appendChild(el('span',{className:'muted',style:'margin-left:6px;font-size:12px'},data.wikipediaEntity.description));
   panel.appendChild(ent);
  }

  if(data.backlinksSummary){
   panel.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px;color:var(--muted)'},'DataForSEO Backlinks Summary (BYOK)'));
   panel.appendChild(buildTable(['Rank','Total Backlinks','Referring Domains','Broken Backlinks','Nofollow'],[[
    String(data.backlinksSummary.rank),
    String(data.backlinksSummary.backlinks),
    String(data.backlinksSummary.referringMainDomains),
    String(data.backlinksSummary.brokenBacklinks),
    String(data.backlinksSummary.nofollowBacklinks)
   ]]));
  }

  if(Array.isArray(wbYearsList)&&wbYearsList.length>0){
   panel.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px;color:var(--muted)'},'Wayback Archive Timeline (Continuity '+Math.round(wbContinuity*100)+'%)'));
   panel.appendChild(buildTable(['Year','Captures','Top Sections'],wbYearsList.slice(-8).map(function(y){
    return [String(y.year),String(y.captures),(y.sections||[]).slice(0,5).join(', ')];
   })));
  }

  if(data.commonCrawl&&Array.isArray(data.commonCrawl.urls)&&data.commonCrawl.urls.length>0){
   panel.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px;color:var(--muted)'},'Common Crawl CDX Sample URLs ('+data.commonCrawl.indexId+')'));
   panel.appendChild(buildTable(['URL','Status','MIME','Timestamp'],data.commonCrawl.urls.slice(0,15).map(function(u){
    return [makeLink(u.url,u.url),String(u.status),String(u.mime),String(u.timestamp)];
   })));
  }

  if(Array.isArray(data.warnings)&&data.warnings.length>0){
   panel.appendChild(el('div',{className:'muted',style:'margin-top:8px;font-size:11.5px'},'Notes: '+data.warnings.join(' | ')));
  }
  box.appendChild(panel);
 }

 function renderIntelParityResults(){
  var box=document.getElementById('intel-parity-results');
  if(!box)return;
  clear(box);
  var data=state.intelParityData;
  if(!data)return;
  var panel=el('div',{className:'panel-box'});
  var hdr=el('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px'});
  hdr.appendChild(el('h3',{style:'margin:0'},'AI-Crawler Parity Report: '+data.url));
  var sCls=(data.parityScore>=85)?'b-ok':(data.parityScore>=60?'b-warn':'b-err');
  hdr.appendChild(el('span',{className:'badge '+sCls},'Parity '+String(data.parityScore)+'/100'));
  panel.appendChild(hdr);
  var bots=Array.isArray(data.bots)?data.bots:[];
  if(bots.length>0){
   panel.appendChild(buildTable(['Agent','Role','HTTP','TTFB ms','Words','JSON-LD','Noindex','WAF Block','Title'],bots.map(function(b){
    var stText=b.error?('ERR: '+b.error):String(b.status);
    var wafCell=b.wafBlocked?el('span',{className:'badge b-err'},'BLOCKED'):el('span',{className:'badge b-ok'},'OK');
    var niCell=b.hasNoindex?el('span',{className:'badge b-warn'},'NOINDEX'):'Indexable';
    return [b.label,b.role,stText,String(b.ttfbMs||0),String(b.wordCount||0),String(b.jsonLdCount||0),niCell,wafCell,(b.title||'-').slice(0,45)];
   })));
  }
  if(Array.isArray(data.findings)&&data.findings.length>0){
   panel.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px;color:var(--muted)'},'Parity & Cloaking Findings ('+data.findings.length+')'));
   panel.appendChild(buildTable(['Severity','Code','Bot','Detail'],data.findings.map(function(f){
    return [String(f.severity||'').toUpperCase(),f.code,f.botLabel||f.botId,f.message];
   })));
  }
  box.appendChild(panel);
 }

 function renderIntelInfraResults(){
  var box=document.getElementById('intel-infra-results');
  if(!box)return;
  clear(box);
  var data=state.intelInfraData;
  if(!data)return;
  var panel=el('div',{className:'panel-box'});
  var hdr=el('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px'});
  hdr.appendChild(el('h3',{style:'margin:0'},'Infrastructure & Shadow-Subdomain Audit: '+data.domain));
  var sCls=(data.infraScore>=85)?'b-ok':(data.infraScore>=60?'b-warn':'b-err');
  hdr.appendChild(el('span',{className:'badge '+sCls},'Infra '+String(data.infraScore)+'/100'));
  panel.appendChild(hdr);
  var kpis=el('div',{className:'kpis'});
  var kList=[
   ['DMARC Policy',data.dns?.dmarcPolicy||'missing'],
   ['SPF Record',data.dns?.hasSpf?'Valid':'Missing'],
   ['HTTP/3 Alt-Svc',data.headers?.http3Supported?'Yes':'No'],
   ['HSTS Security',data.headers?.hsts?'Yes':'Missing'],
   ['Domain Expiry',data.rdap?.daysUntilExpiry!==null&&data.rdap?.daysUntilExpiry!==undefined?(String(data.rdap.daysUntilExpiry)+'d'):(data.rdap?.status||'N/A')],
   ['CT Subdomains',String(data.certificateTransparency?.totalSubdomains||0)+' ('+String(data.certificateTransparency?.shadowRiskCount||0)+' shadow)']
  ];
  kList.forEach(function(item){
   var k=el('div',{className:'kpi'});
   k.appendChild(el('div',{className:'kpi-label'},item[0]));
   k.appendChild(el('div',{className:'kpi-val'},item[1]));
   kpis.appendChild(k);
  });
  panel.appendChild(kpis);
  var subs=data.certificateTransparency?.subdomains||[];
  if(subs.length>0){
   panel.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px;color:var(--muted)'},'Certificate Transparency Discovered Hosts (Top '+subs.length+')'));
   panel.appendChild(buildTable(['Subdomain','Prefix','Shadow Risk'],subs.slice(0,25).map(function(s){
    var riskCell=s.isShadowRisk?el('span',{className:'badge b-warn'},'STAGING / DEV'):el('span',{className:'badge b-ok'},'Normal');
    return [s.host,s.prefix,riskCell];
   })));
  }
  if(Array.isArray(data.findings)&&data.findings.length>0){
   panel.appendChild(el('h4',{style:'margin:10px 0 6px;font-size:12px;color:var(--muted)'},'Infrastructure Findings ('+data.findings.length+')'));
   panel.appendChild(buildTable(['Severity','Code','Message'],data.findings.map(function(f){
    return [String(f.severity||'').toUpperCase(),f.code,f.message];
   })));
  }
  box.appendChild(panel);
 }

 async function loadActiveTab(){
  if(state.tab==='dashboard')await loadExecutiveOverview();
  else if(state.tab==='explorer')await loadSiteExplorerTab();
  else if(state.tab==='traffic')await loadTrafficOverlay();
  else if(state.tab==='ranks')await loadRankTracker();
  else if(state.tab==='backlinks')await loadBacklinksAudit();
  else if(state.tab==='competitors')await loadCompetitorsGap();
  else if(state.tab==='cwv')await loadCwvDashboard();
  else if(state.tab==='pages')await loadPages();
  else if(state.tab==='graph')await loadGraph();
  else if(state.tab==='findings')await loadFindings();
  else if(state.tab==='geo')await loadGeo();
  else if(state.tab==='architecture')await loadArchitecture();
  else if(state.tab==='watch')await loadWatch();
  else if(state.tab==='diff')await runDiff();
  else if(state.tab==='patches')await loadPatches();
  else if(state.tab==='intel')await loadIntelProviders();
  else if(state.tab==='api')await loadApiCatalog();
 }

 async function loadExecutiveOverview(){
  try{
   var qs=[];
   if(state.snapshotId)qs.push('snapshotId='+encodeURIComponent(String(state.snapshotId)));
   if(state.execRankProjectId)qs.push('rankProjectId='+encodeURIComponent(String(state.execRankProjectId)));
   qs.push('days='+encodeURIComponent(String(state.execDays||90)));
   state.execData=await apiGet('/api/workspace/executive?'+qs.join('&'));
  }catch(_e){
   state.execData=null;
  }
  renderDashboardCharts();
 }

 async function loadOverview(){
  if(!state.snapshotId){
   state.overview=null;
   renderExecStrip();
   renderSlices();
   renderKpis();
   return;
  }
  state.overview=await apiGet('/api/snapshots/'+state.snapshotId+'/overview');
  renderExecStrip();
  renderSlices();
  renderKpis();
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
   var cwvBatchDis=document.getElementById('cwv-batch-btn');
   if(cwvBatchDis)cwvBatchDis.disabled=true;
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
   var n=document.getElementById('report-notes').value.trim();
   var ac=document.getElementById('report-accent').value.trim();
   if(c)qs.set('client',c);
   if(a)qs.set('agency',a);
   if(p)qs.set('preparedFor',p);
   if(n)qs.set('notes',n);
   if(ac)qs.set('accent',ac);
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
  document.getElementById('tr-mode-csv').addEventListener('click',function(){
   state.trafficMode='csv';
   updateTrafficModeUi();
   renderTrafficOverlay();
  });
  document.getElementById('tr-mode-api').addEventListener('click',function(){
   state.trafficMode='api';
   updateTrafficModeUi();
   loadGoogleOAuthStatus();
   renderTrafficOverlay();
  });
  document.getElementById('tr-mode-insights').addEventListener('click',function(){
   state.trafficMode='insights';
   updateTrafficModeUi();
   loadGscInsights();
  });
  document.getElementById('tr-ins-form').addEventListener('submit',async function(e){
   e.preventDefault();
   if(!state.meta?.allowNetwork)return;
   var msg=document.getElementById('tr-ins-msg');
   var btn=document.getElementById('tr-ins-sync-btn');
   btn.disabled=true;
   msg.textContent='Querying all verified Search Console properties via Google API...';
   try{
    state.gscInsightsData=await apiMutate('POST','/api/gsc/insights/sync',{
     searchType:document.getElementById('tr-ins-type').value||'web',
     device:document.getElementById('tr-ins-device').value||'all',
     days:Number(document.getElementById('tr-ins-days').value)||90,
     useOAuth:true
    });
    msg.textContent='Synced '+(state.gscInsightsData.syncedProperties||0)+' Search Console properties ('+state.gscInsightsData.startDate+' to '+state.gscInsightsData.endDate+').';
    renderGscInsights();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('tr-oauth-save-btn').addEventListener('click',async function(){
   var msgEl=document.getElementById('tr-oauth-msg');
   var cid=document.getElementById('tr-oauth-client-id').value.trim();
   var sec=document.getElementById('tr-oauth-client-secret').value.trim();
   if(!cid){
    if(msgEl)msgEl.textContent='Enter a Google OAuth Client ID first.';
    return;
   }
   try{
    var res=await apiMutate('POST','/api/auth/google/config',{clientId:cid,...(sec?{clientSecret:sec}:{})});
    document.getElementById('tr-oauth-client-secret').value='';
    renderGoogleOAuthStatus(res);
   }catch(err){
    if(msgEl)msgEl.textContent=err.message;
   }
  });
  document.getElementById('tr-oauth-connect-btn').addEventListener('click',async function(){
   var msgEl=document.getElementById('tr-oauth-msg');
   var btn=document.getElementById('tr-oauth-connect-btn');
   var cid=document.getElementById('tr-oauth-client-id').value.trim();
   var sec=document.getElementById('tr-oauth-client-secret').value.trim();
   btn.disabled=true;
   try{
    var res=await apiMutate('POST','/api/auth/google/start',{
     ...(cid?{clientId:cid}:{}),
     ...(sec?{clientSecret:sec}:{})
    });
    if(res&&res.authUrl){
     window.location.assign(res.authUrl);
     return;
    }
   }catch(err){
    if(msgEl)msgEl.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('tr-oauth-disconnect-btn').addEventListener('click',async function(){
   var msgEl=document.getElementById('tr-oauth-msg');
   try{
    var res=await apiMutate('DELETE','/api/auth/google?keepConfig=1',{});
    renderGoogleOAuthStatus(res);
   }catch(err){
    if(msgEl)msgEl.textContent=err.message;
   }
  });
  document.getElementById('tr-refresh-btn').addEventListener('click',loadTrafficOverlay);
  document.getElementById('tr-gsc-file').addEventListener('change',function(e){
   var f=e.target.files&&e.target.files[0];
   if(!f)return;
   var reader=new FileReader();
   reader.onload=function(){document.getElementById('tr-gsc-csv').value=String(reader.result||'');};
   reader.readAsText(f);
  });
  document.getElementById('tr-ga4-file').addEventListener('change',function(e){
   var f=e.target.files&&e.target.files[0];
   if(!f)return;
   var reader=new FileReader();
   reader.onload=function(){document.getElementById('tr-ga4-csv').value=String(reader.result||'');};
   reader.readAsText(f);
  });
  document.getElementById('tr-csv-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('tr-csv-msg');
   var btn=document.getElementById('tr-import-btn');
   var gscCsv=document.getElementById('tr-gsc-csv').value.trim();
   var ga4Csv=document.getElementById('tr-ga4-csv').value.trim();
   if(!gscCsv&&!ga4Csv){
    msg.textContent='Paste or select at least one GSC or GA4 CSV file.';
    return;
   }
   btn.disabled=true;
   msg.textContent='Importing CSV and overlaying onto crawled snapshot...';
   try{
    var res=await apiMutate('POST','/api/workspace/traffic/import',{
     ...(state.snapshotId?{snapshotId:state.snapshotId}:{}),
     ...(gscCsv?{gscCsv}:{}),
     ...(ga4Csv?{ga4Csv}:{})
    });
    state.trafficData=res;
    msg.textContent='Imported '+res.imported.savedPages+' URLs and '+res.imported.savedQueries+' queries into snapshot #'+res.snapshotId+'.';
    renderTrafficOverlay();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('tr-api-form').addEventListener('submit',async function(e){
   e.preventDefault();
   if(!state.meta?.allowNetwork)return;
   var msg=document.getElementById('tr-api-msg');
   var btn=document.getElementById('tr-sync-btn');
   btn.disabled=true;
   msg.textContent='Authenticating with Google and fetching GSC/GA4 reports...';
   try{
    var saPath=document.getElementById('tr-sa-path').value.trim();
    var gscProp=document.getElementById('tr-gsc-prop').value.trim()||'auto';
    var ga4Id=document.getElementById('tr-ga4-id').value.trim();
    var token=document.getElementById('tr-token').value.trim();
    var res=await apiMutate('POST','/api/workspace/traffic/sync',{
     ...(state.snapshotId?{snapshotId:state.snapshotId}:{}),
     gscProperty:gscProp,
     ...(ga4Id?{ga4PropertyId:ga4Id}:{}),
     days:Number(document.getElementById('tr-days').value)||28,
     ...(saPath?{serviceAccountPath:saPath}:{}),
     ...(token?{accessToken:token}:{})
    });
    state.trafficData=res;
    msg.textContent='Synced '+(res.synced.gscProperty||'GA4')+' ('+res.synced.savedPages+' pages, '+res.synced.savedQueries+' queries) into snapshot #'+res.snapshotId+'.';
    renderTrafficOverlay();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('rk-mode-gsc').addEventListener('click',function(){
   state.rankMode='gsc';
   updateRankModeUi();
  });
  document.getElementById('rk-mode-import').addEventListener('click',function(){
   state.rankMode='import';
   updateRankModeUi();
  });
  document.getElementById('rk-mode-kw').addEventListener('click',function(){
   state.rankMode='kw';
   updateRankModeUi();
  });
  document.getElementById('rk-refresh-btn').addEventListener('click',loadRankTracker);
  document.getElementById('rk-project-select').addEventListener('change',function(e){
   var id=Number(e.target.value);
   state.rankProjectId=id||null;
   state.rankSelectedKeywordId=null;
   loadRankTracker();
  });
  document.getElementById('rk-days-view').addEventListener('change',function(e){
   state.rankDaysView=Number(e.target.value)||90;
   loadRankTracker();
  });
  document.getElementById('rk-search').addEventListener('input',function(e){
   state.rankSearch=e.target.value;
   renderRankTables(state.rankReport);
  });
  document.getElementById('rk-bucket-filter').addEventListener('change',function(e){
   state.rankFilter=e.target.value;
   renderRankTables(state.rankReport);
  });
  document.getElementById('rk-delete-btn').addEventListener('click',async function(){
   if(!state.rankProjectId)return;
   var msg=document.getElementById('rk-proj-msg');
   try{
    await apiMutate('DELETE','/api/ranks/projects/'+state.rankProjectId,{});
    state.rankProjectId=null;
    state.rankReport=null;
    state.rankSelectedKeywordId=null;
    msg.textContent='Rank project deleted.';
    await loadRankTracker();
   }catch(err){
    msg.textContent=err.message;
   }
  });
  document.getElementById('rk-create-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('rk-proj-msg');
   var btn=document.getElementById('rk-create-btn');
   btn.disabled=true;
   try{
    var res=await apiMutate('POST','/api/ranks/projects',{
     name:document.getElementById('rk-name').value.trim(),
     origin:document.getElementById('rk-origin').value.trim(),
     locale:document.getElementById('rk-locale').value,
     country:document.getElementById('rk-country').value.trim()||'us'
    });
    state.rankProjectId=res.project.id;
    state.rankSelectedKeywordId=null;
    msg.textContent='Created project #'+res.project.id+' ('+res.project.targetHost+').';
    await loadRankTracker();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('rk-gsc-form').addEventListener('submit',async function(e){
   e.preventDefault();
   if(!state.meta?.allowNetwork)return;
   var msg=document.getElementById('rk-gsc-msg');
   if(!state.rankProjectId){
    msg.textContent='Create or select a Rank Project first.';
    return;
   }
   var btn=document.getElementById('rk-sync-btn');
   btn.disabled=true;
   msg.textContent='Fetching daily [date, query, page] ranks from Google Search Console...';
   try{
    var saPath=document.getElementById('rk-sa-path').value.trim();
    var token=document.getElementById('rk-token').value.trim();
    var res=await apiMutate('POST','/api/ranks/projects/'+state.rankProjectId+'/sync-gsc',{
     gscProperty:document.getElementById('rk-gsc-prop').value.trim()||'auto',
     days:Number(document.getElementById('rk-days').value)||30,
     maxKeywords:Number(document.getElementById('rk-max-kw').value)||50,
     autoDiscover:document.getElementById('rk-auto-discover').checked,
     ...(saPath?{serviceAccountPath:saPath}:{}),
     ...(token?{accessToken:token}:{})
    });
    state.rankReport=res.report;
    msg.textContent='Synced '+res.synced.savedSnapshots+' daily rank snapshots ('+res.synced.startDate+'..'+res.synced.endDate+') from '+res.synced.gscProperty+'.';
    await loadRankTracker();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('rk-import-file').addEventListener('change',function(e){
   var f=e.target.files&&e.target.files[0];
   if(!f)return;
   var reader=new FileReader();
   reader.onload=function(){document.getElementById('rk-import-text').value=String(reader.result||'');};
   reader.readAsText(f);
  });
  document.getElementById('rk-import-sample').addEventListener('click',function(){
   document.getElementById('rk-import-text').value=[
    'date,keyword,position,url,impressions,clicks',
    '2026-11-24,technical seo audit,9,https://example.com/seo,420,18',
    '2026-11-28,technical seo audit,5,https://example.com/seo,510,34',
    '2026-11-24,llms txt validator,14,https://example.com/tools/llms,310,6',
    '2026-11-28,llms txt validator,4,https://example.com/tools/llms,460,29'
   ].join('\\n');
  });
  document.getElementById('rk-import-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('rk-import-msg');
   if(!state.rankProjectId){
    msg.textContent='Create or select a Rank Project first.';
    return;
   }
   var rawText=document.getElementById('rk-import-text').value.trim();
   if(!rawText){
    msg.textContent='Paste or select a SERP JSON or Rank CSV payload.';
    return;
   }
   var btn=document.getElementById('rk-import-btn');
   btn.disabled=true;
   msg.textContent='Importing rank snapshots into SQLite...';
   try{
    var fmt=document.getElementById('rk-import-format').value;
    var chkDate=document.getElementById('rk-import-date').value.trim();
    var looksJson=fmt==='serp-json'||(fmt==='auto'&&(rawText.startsWith('{')||rawText.startsWith('[')));
    var res=await apiMutate('POST','/api/ranks/projects/'+state.rankProjectId+'/import',{
     format:fmt,
     ...(chkDate?{checkDate:chkDate}:{}),
     ...(looksJson?{serpJson:rawText}:{csvText:rawText})
    });
    state.rankReport=res.report;
    msg.textContent='Imported '+res.importedCount+' snapshots ('+res.createdKeywords+' new keywords).';
    await loadRankTracker();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('rk-kw-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('rk-kw-msg');
   if(!state.rankProjectId){
    msg.textContent='Create or select a Rank Project first.';
    return;
   }
   var lines=document.getElementById('rk-kw-lines').value.split(/[\\r\\n]+/).map(function(s){return s.trim();}).filter(Boolean);
   if(lines.length===0){
    msg.textContent='Enter at least one keyword line.';
    return;
   }
   var keywords=lines.map(function(line){
    var parts=line.split('|');
    return {
     keyword:(parts[0]||'').trim(),
     targetUrl:(parts[1]||'').trim(),
     tag:(parts[2]||'').trim()
    };
   }).filter(function(k){return Boolean(k.keyword);});
   var btn=document.getElementById('rk-kw-btn');
   btn.disabled=true;
   try{
    var res=await apiMutate('POST','/api/ranks/projects/'+state.rankProjectId+'/keywords',{keywords:keywords});
    state.rankReport=res.report;
    msg.textContent='Saved '+res.upserted+' target keywords.';
    renderRankTracker();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('bl-refresh-btn').addEventListener('click',loadBacklinksAudit);
  document.getElementById('bl-mode-csv').addEventListener('click',function(){
   state.backlinksMode='csv';
   loadBacklinksAudit();
  });
  document.getElementById('bl-mode-vet').addEventListener('click',function(){
   state.backlinksMode='vet';
   loadBacklinksAudit();
  });
  document.getElementById('bl-vet-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('bl-vet-msg');
   var targetUrl=document.getElementById('bl-vet-url').value.trim();
   var targetNiche=document.getElementById('bl-vet-niche').value.trim();
   if(!targetUrl)return;
   var btn=document.getElementById('bl-vet-btn');
   btn.disabled=true;
   msg.textContent='Inspecting live DOM, outbound links, Wayback history, and RDAP/DNS...';
   try{
    var res=await apiMutate('POST','/api/backlinks/donor-vet',{url:targetUrl,targetNiche:targetNiche});
    state.donorVetBatchResults=null;
    state.donorVetResult=res.result;
    state.donorVetHistory=Array.isArray(res.history)?res.history:[];
    msg.textContent='Verdict for '+res.result.domain+': '+res.result.verdict+' ('+res.result.score+'/100).';
    renderDonorVetResult();
    renderDonorVetHistory();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('bl-vet-bulk-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('bl-vet-bulk-msg');
   var raw=document.getElementById('bl-vet-bulk-urls').value||'';
   var urls=raw.split(/[\\r\\n,]+/).map(function(s){return s.trim();}).filter(Boolean).slice(0,15);
   if(urls.length===0){
    msg.textContent='Paste at least 1 donor URL (max 15).';
    return;
   }
   var targetNiche=document.getElementById('bl-vet-niche').value.trim();
   var btn=document.getElementById('bl-vet-bulk-btn');
   btn.disabled=true;
   msg.textContent='Vetting '+urls.length+' donor candidates in parallel...';
   try{
    var res=await apiMutate('POST','/api/backlinks/donor-vet/batch',{urls:urls,targetNiche:targetNiche});
    state.donorVetBatchResults=res.results||[];
    state.donorVetHistory=Array.isArray(res.history)?res.history:[];
    if(state.donorVetBatchResults.length>0)state.donorVetResult=state.donorVetBatchResults[0];
    document.getElementById('bl-vet-export-csv').disabled=state.donorVetBatchResults.length===0;
    msg.textContent='Done: '+res.buyCount+' BUY, '+res.cautionCount+' CAUTION, '+res.avoidCount+' AVOID.';
    renderDonorVetResult();
    renderDonorVetHistory();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('bl-vet-export-csv').addEventListener('click',function(){
   var rows=state.donorVetBatchResults||state.donorVetHistory||[];
   if(!rows.length)return;
   var escCell=function(v){
    var s=String(v??'');
    if(/^(?:\\s*[=+\\-@]|\\s*[\\u0000-\\u001f\\u007f])/.test(s))s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
   };
   var out=[['URL','Domain','Verdict','Score','PBN Risk','HTTP','Ext Dofollow','Wayback Years','Org Traffic','Ref Domains','Top Red Flag','Summary'].map(escCell).join(',')];
   rows.forEach(function(r){
    var topF=r.redFlags&&r.redFlags[0]?(r.redFlags[0].code+': '+r.redFlags[0].message):'None';
    out.push([r.url,r.domain,r.verdict,r.score,r.pbnRiskLevel,r.metrics?.httpStatus??0,r.metrics?.externalDofollowDomains??0,r.metrics?.waybackYears??'',r.metrics?.organicTrafficEtv??'',r.metrics?.referringMainDomains??'',topF,r.verdictSummary].map(escCell).join(','));
   });
   var blob=new Blob([out.join('\\r\\n')],{type:'text/csv;charset=utf-8'});
   var url=URL.createObjectURL(blob);
   var a=document.createElement('a');
   a.href=url;
   a.download='reproleaf-donor-vetting.csv';
   document.body.appendChild(a);
   a.click();
   document.body.removeChild(a);
   URL.revokeObjectURL(url);
  });
  document.getElementById('bl-file').addEventListener('change',function(e){
   var f=e.target.files&&e.target.files[0];
   if(!f)return;
   var reader=new FileReader();
   reader.onload=function(){document.getElementById('bl-csv').value=String(reader.result||'');};
   reader.readAsText(f);
  });
  document.getElementById('bl-sample-btn').addEventListener('click',function(){
   var activeSnap=(state.snapshots||[]).find(function(s){return String(s.id)===String(state.snapshotId);})||(state.snapshots&&state.snapshots[0]);
   var rawBase=(state.overview&&state.overview.origin)||(activeSnap&&(activeSnap.origin||activeSnap.start_url))||'https://example.com';
   var base='https://example.com';
   try{base=new URL(rawBase).origin;}catch(_){}
   document.getElementById('bl-csv').value=[
    'Referring page URL,Target URL,Anchor,Rel,Domain Rating',
    'https://webdev-digest.example/seo-tools,'+base+'/,Reproleaf Technical SEO,dofollow,74',
    'https://js-weekly.example/issue-412,'+base+'/en/tools/reproleaf,'+base+'/en/tools/reproleaf,dofollow,68',
    'https://frontend-notes.example/checklist,'+base+'/old-legacy-pricing,read more,dofollow,52',
    'https://dev-forum.example/thread-99,'+base+'/blog,audit workflow,ugc,41'
   ].join('\\n');
  });
  document.getElementById('bl-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('bl-msg');
   var csvText=document.getElementById('bl-csv').value.trim();
   if(!csvText){
    msg.textContent='Paste or select a Backlinks or GSC Links CSV file.';
    return;
   }
   var btn=document.getElementById('bl-import-btn');
   btn.disabled=true;
   msg.textContent='Importing backlinks and cross-checking crawled URL statuses...';
   try{
    var res=await apiMutate('POST','/api/workspace/backlinks/import',{
     ...(state.snapshotId?{snapshotId:state.snapshotId}:{}),
     format:document.getElementById('bl-format').value,
     csvText:csvText
    });
    state.backlinksData=res;
    msg.textContent='Imported '+res.importedCount+' backlinks ('+res.report.summary.referringDomains+' referring domains, '+res.report.summary.brokenBacklinkCount+' broken reclamation targets).';
    renderBacklinksAudit();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  var inspClose=document.getElementById('inspector-close-btn');
  if(inspClose)inspClose.addEventListener('click',function(){closeInspectorPanel();});
  document.getElementById('cp-refresh-btn').addEventListener('click',function(){loadCompetitorsGap();});
  document.getElementById('cp-file').addEventListener('change',function(e){
   var f=e.target.files&&e.target.files[0];
   if(!f)return;
   var reader=new FileReader();
   reader.onload=function(){document.getElementById('cp-csv').value=String(reader.result||'');};
   reader.readAsText(f);
  });
  document.getElementById('cp-search').addEventListener('input',function(e){
   state.competitorSearch=e.target.value||'';
   renderCompetitorsGap();
  });
  document.getElementById('cp-sample-btn').addEventListener('click',function(){
   document.getElementById('cp-origin').value='https://competitor-seo-lab.example';
   document.getElementById('cp-name').value='Competitor SEO Lab';
   document.getElementById('cp-csv').value=[
    'Keyword,Position,Search Volume,Traffic,URL',
    'technical seo audit,2,2400,680,https://competitor-seo-lab.example/technical-seo-audit',
    'llms txt validator,3,1300,320,https://competitor-seo-lab.example/llms-validator',
    'orphan pages seo check,5,880,190,https://competitor-seo-lab.example/orphan-pages',
    'schema json ld tester,4,1600,410,https://competitor-seo-lab.example/schema-tester',
    'site speed test,6,4400,520,https://competitor-seo-lab.example/site-speed',
    'core web vitals checker,7,2900,310,https://competitor-seo-lab.example/cwv'
   ].join('\\n');
  });
  document.getElementById('cp-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('cp-msg');
   var originVal=document.getElementById('cp-origin').value.trim();
   var nameVal=document.getElementById('cp-name').value.trim();
   var csvText=document.getElementById('cp-csv').value.trim();
   if(!originVal||!csvText){
    msg.textContent='Enter competitor origin URL and paste or load keyword CSV.';
    return;
   }
   var btn=document.getElementById('cp-import-btn');
   btn.disabled=true;
   msg.textContent='Importing competitor keywords and computing domain gap matrix...';
   try{
    var res=await apiMutate('POST','/api/workspace/competitors/import',{
     ...(state.snapshotId?{snapshotId:state.snapshotId}:{}),
     competitorOrigin:originVal,
     ...(nameVal?{competitorName:nameVal}:{}),
     format:document.getElementById('cp-format').value,
     csvText:csvText
    });
    state.competitorsData=res;
    msg.textContent='Imported '+res.importedCount+' keywords ('+(res.report?.summary?.missingCount||0)+' missing, '+(res.report?.summary?.weakCount||0)+' weak gaps).';
    renderCompetitorsGap();
    loadExecutiveOverview();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('cwv-refresh-btn').addEventListener('click',function(){loadCwvDashboard();});
  document.getElementById('cwv-file').addEventListener('change',function(e){
   var f=e.target.files&&e.target.files[0];
   if(!f)return;
   var reader=new FileReader();
   reader.onload=function(){document.getElementById('cwv-csv').value=String(reader.result||'');};
   reader.readAsText(f);
  });
  document.getElementById('cwv-sample-btn').addEventListener('click',function(){
   var rawBase=(state.overview&&state.overview.origin)||(state.cwvData&&state.cwvData.origin)||'https://example.com';
   var base='https://example.com';
   try{base=new URL(rawBase).origin;}catch(_e){}
   var strat=document.getElementById('cwv-strategy').value||'mobile';
   document.getElementById('cwv-csv').value=[
    'url,strategy,lcp_ms,inp_ms,cls,ttfb_ms,perf_score',
    base+'/,'+strat+',1850,120,0.03,240,94',
    base+'/tools/reproleaf,'+strat+',2210,165,0.05,310,91',
    base+'/blog/kak-proverit-skorost-sajta,'+strat+',3150,240,0.14,680,74',
    base+'/old-legacy-pricing,'+strat+',4620,390,0.31,1420,48'
   ].join('\\n');
  });
  document.getElementById('cwv-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('cwv-msg');
   var csvText=document.getElementById('cwv-csv').value.trim();
   if(!csvText){
    msg.textContent='Paste or select a CWV CSV file.';
    return;
   }
   var btn=document.getElementById('cwv-import-btn');
   btn.disabled=true;
   msg.textContent='Importing Core Web Vitals metrics...';
   try{
    var res=await apiMutate('POST','/api/workspace/cwv/import',{
     ...(state.snapshotId?{snapshotId:state.snapshotId}:{}),
     strategy:document.getElementById('cwv-strategy').value||'mobile',
     csvText:csvText
    });
    state.cwvData=res;
    msg.textContent='Imported '+res.importedCount+' CWV URL rows (Pass rate: '+(res.report?.summary?.passRatePct??'-')+'%).';
    renderCwvDashboard();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('cwv-batch-btn').addEventListener('click',async function(){
   var msg=document.getElementById('cwv-msg');
   var btn=document.getElementById('cwv-batch-btn');
   btn.disabled=true;
   msg.textContent='Running live CrUX & PageSpeed Insights audit on snapshot URLs...';
   try{
    var res=await apiMutate('POST','/api/workspace/cwv/batch',{
     ...(state.snapshotId?{snapshotId:state.snapshotId}:{}),
     strategy:document.getElementById('cwv-strategy').value||'mobile'
    });
    state.cwvData=res;
    msg.textContent='Audited '+res.importedCount+' URLs via CrUX/PSI.';
    renderCwvDashboard();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=!(state.meta&&state.meta.allowNetwork);
   }
  });
  document.getElementById('sm-file').addEventListener('change',function(e){
   var f=e.target.files&&e.target.files[0];
   if(!f)return;
   var reader=new FileReader();
   reader.onload=function(){document.getElementById('sm-xml').value=String(reader.result||'');};
   reader.readAsText(f);
  });
  document.getElementById('sm-sample-btn').addEventListener('click',function(){
   var rawBase=(state.overview&&state.overview.origin)||(state.cwvData&&state.cwvData.origin)||'https://example.com';
   var base='https://example.com';
   try{base=new URL(rawBase).origin;}catch(_e){}
   document.getElementById('sm-xml').value=[
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url><loc>'+base+'/</loc></url>',
    '  <url><loc>'+base+'/old-legacy-pricing</loc></url>',
    '  <url><loc>'+base+'/vanished-landing</loc></url>',
    '</urlset>'
   ].join('\\n');
  });
  document.getElementById('sm-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('sm-msg');
   var smXml=document.getElementById('sm-xml').value.trim();
   var smUrl=document.getElementById('sm-url').value.trim();
   if(!smXml&&!smUrl){
    msg.textContent='Paste Sitemap XML or enter a live sitemap.xml URL.';
    return;
   }
   var btn=document.getElementById('sm-run-btn');
   btn.disabled=true;
   msg.textContent='Comparing Sitemap URLs against crawled indexability...';
   try{
    var res=await apiMutate('POST','/api/workspace/sitemap-diff',{
     ...(state.snapshotId?{snapshotId:state.snapshotId}:{}),
     ...(smXml?{sitemapXml:smXml}:{}),
     ...(smUrl?{sitemapUrl:smUrl}:{})
    });
    state.sitemapDiffData=res;
    msg.textContent='Diff complete: '+res.summary.pollutedCount+' polluted, '+res.summary.missingFromSitemapCount+' missing indexable URLs.';
    renderSitemapDiff();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('in-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('in-msg');
   var host=document.getElementById('in-host').value.trim();
   var key=document.getElementById('in-key').value.trim();
   var endpoint=document.getElementById('in-endpoint').value.trim();
   var urls=document.getElementById('in-urls').value.split(/[\\r\\n]+/).map(function(s){return s.trim();}).filter(Boolean);
   if(!host||!key||urls.length===0){
    msg.textContent='Enter host, valid 8-128 char IndexNow key, and at least one URL.';
    return;
   }
   var btn=document.getElementById('in-push-btn');
   btn.disabled=true;
   msg.textContent='Validating IndexNow submission...';
   try{
    var res=await apiMutate('POST','/api/workspace/indexnow',{
     ...(state.snapshotId?{snapshotId:state.snapshotId}:{}),
     host:host,
     key:key,
     endpoint:endpoint,
     urls:urls
    });
    msg.textContent=res.dryRun
     ?('Offline dry-run ready ('+res.submittedUrls+' URLs validated for '+res.host+'). Start with --allow-network for live push.')
     :(res.ok?'Submitted '+res.submittedUrls+' URLs to IndexNow (HTTP '+res.status+').':res.message);
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });
  document.getElementById('intel-search-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('intel-search-msg');
   var query=document.getElementById('intel-query').value.trim();
   if(!query)return;
   var btn=document.getElementById('intel-search-btn');
   btn.disabled=true;
   msg.textContent='Searching live web sources...';
   try{
    state.intelVolumesData=null;
    state.intelSearchData=await apiMutate('POST','/api/intel/live-search',{
     query:query,
     provider:document.getElementById('intel-provider').value||'auto',
     locale:document.getElementById('intel-locale').value||'en',
     country:document.getElementById('intel-country').value||'us',
     limit:10
    });
    msg.textContent='Loaded '+(state.intelSearchData.organicResults||[]).length+' live results via '+state.intelSearchData.providerUsed+'.';
    renderIntelSearchResults();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });

  document.getElementById('intel-domain-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('intel-domain-msg');
   var domain=document.getElementById('intel-domain').value.trim();
   if(!domain)return;
   var btn=document.getElementById('intel-domain-btn');
   btn.disabled=true;
   msg.textContent='Querying Common Crawl, Wayback CDX, Wikipedia, and configured BYOK APIs...';
   try{
    state.intelDomainData=await apiMutate('POST','/api/intel/domain',{
     domain:domain,
     includeWayback:Boolean(document.getElementById('intel-inc-wayback').checked),
     includeCommonCrawl:Boolean(document.getElementById('intel-inc-cc').checked),
     includeBacklinks:Boolean(document.getElementById('intel-inc-bl').checked),
     limit:40
    });
    msg.textContent='Domain intelligence complete for '+state.intelDomainData.domain+'.';
    renderIntelDomainResults();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });

  document.getElementById('intel-parity-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('intel-parity-msg');
   var targetUrl=document.getElementById('intel-parity-url').value.trim();
   if(!targetUrl)return;
   var btn=document.getElementById('intel-parity-btn');
   btn.disabled=true;
   msg.textContent='Fetching URL as Browser baseline + Googlebot + OAI-SearchBot + GPTBot + PerplexityBot + ClaudeBot...';
   try{
    state.intelParityData=await apiMutate('POST','/api/intel/bot-parity',{url:targetUrl});
    msg.textContent='Parity check complete: score '+state.intelParityData.parityScore+'/100 ('+(state.intelParityData.summary?.blockedBots||0)+' blocked, '+(state.intelParityData.summary?.cloakedBots||0)+' cloaked).';
    renderIntelParityResults();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });

  document.getElementById('se-form')?.addEventListener('submit',async function(e){
   e.preventDefault();
   await runSiteExplorerDomain();
  });

  document.getElementById('se-budget-form')?.addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('se-budget-msg');
   var btn=document.getElementById('se-budget-save-btn');
   if(btn)btn.disabled=true;
   try{
    var capVal=Number(document.getElementById('se-cap-input')?.value||25);
    var ttlVal=Number(document.getElementById('se-ttl-input')?.value||14);
    var res=await apiMutate('POST','/api/intel/budget',{monthlyCapUsd:capVal,cacheTtlDays:ttlVal});
    state.siteExplorerStatus=res;
    renderSiteExplorerStatus();
    if(msg)msg.textContent='Saved.';
   }catch(err){
    if(msg)msg.textContent=err.message;
   }finally{
    if(btn)btn.disabled=false;
   }
  });

  document.getElementById('intel-infra-form').addEventListener('submit',async function(e){
   e.preventDefault();
   var msg=document.getElementById('intel-infra-msg');
   var domain=document.getElementById('intel-infra-domain').value.trim();
   if(!domain)return;
   var btn=document.getElementById('intel-infra-btn');
   btn.disabled=true;
   msg.textContent='Inspecting DNS (SPF/DMARC/CAA), HTTP/3 headers, RDAP expiry, and crt.sh Certificate Transparency...';
   try{
    state.intelInfraData=await apiMutate('POST','/api/intel/infra',{domain:domain});
    msg.textContent='Infra audit complete for '+state.intelInfraData.domain+': score '+state.intelInfraData.infraScore+'/100.';
    renderIntelInfraResults();
   }catch(err){
    msg.textContent=err.message;
   }finally{
    btn.disabled=false;
   }
  });

  async function consumeExtensionHandoff(){
   try{
    var hid=new URLSearchParams(window.location.search).get('handoff');
    if(!hid||!/^[a-f0-9]{32}$/.test(hid))return;
    window.history.replaceState({},'', '/');
    var data=await apiGet('/api/bridge/handoff/'+hid);
    var h=data&&data.handoff;
    if(!h)return;
    var banner=document.getElementById('handoff-banner');
    var bannerText=document.getElementById('handoff-banner-text');
    if(h.mode==='serp'){
     state.tab='brief';
     updateTabUi();
     var qEl=document.getElementById('br-query');
     var cEl=document.getElementById('br-competitors');
     if(qEl)qEl.value=h.query||'';
     if(cEl)cEl.value=(Array.isArray(h.urls)?h.urls:[]).join('\\n');
     if(bannerText)bannerText.textContent='Imported Top-'+((Array.isArray(h.urls)?h.urls.length:0))+' SERP URLs from Chrome Extension'+(h.query?' for "'+h.query+'"':'')+'. Click "Analyze & Build Brief" to benchmark competitors.';
     if(banner)banner.classList.remove('hidden');
    }else{
     var auditUrlEl=document.getElementById('audit-url');
     var targetUrlEl=document.getElementById('br-target-url');
     if(auditUrlEl&&h.url)auditUrlEl.value=h.url;
     if(targetUrlEl&&h.url)targetUrlEl.value=h.url;
     var scoreNote=typeof h.overallScore==='number'?(' · Overall '+h.overallScore+'/100 · AI/GEO '+(h.geoScore??0)+'/100'):'';
     if(bannerText)bannerText.textContent='Imported active page from Chrome Extension: '+(h.url||'')+scoreNote;
     if(banner)banner.classList.remove('hidden');
    }
   }catch{}
  }
  document.getElementById('handoff-banner-close')?.addEventListener('click',function(){
   var banner=document.getElementById('handoff-banner');
   if(banner)banner.classList.add('hidden');
  });
  var initTab=new URLSearchParams(window.location.search).get('tab');
  if(initTab==='traffic'){
   state.tab='traffic';
   state.trafficMode='api';
   window.history.replaceState({},'','/');
  }else if(initTab==='explorer'){
   state.tab='explorer';
   window.history.replaceState({},'','/');
  }
  updateTabUi();
  await refreshSnapshots(true);
  await consumeExtensionHandoff();
 }

 init();
})();
`;
