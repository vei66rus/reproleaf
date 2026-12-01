import {version} from './version.mjs';

function escapeHtml(value){
 return String(value??'')
  .replaceAll('&','&amp;')
  .replaceAll('<','&lt;')
  .replaceAll('>','&gt;')
  .replaceAll('"','&quot;')
  .replaceAll("'",'&#39;');
}

function safeHttpHref(raw){
 try{
  const u=new URL(String(raw||''));
  if(u.protocol==='http:'||u.protocol==='https:')return u.href;
 }catch{}
 return null;
}

function scoreColor(score){
 if(score===null||score===undefined||!Number.isFinite(Number(score)))return '#6b7280';
 const n=Number(score);
 if(n>=80)return '#15803d';
 if(n>=60)return '#b45309';
 return '#b91c1c';
}

function renderScoreGaugeSvg(score){
 const valid=score!==null&&score!==undefined&&Number.isFinite(Number(score));
 const val=valid?Math.max(0,Math.min(100,Math.round(Number(score)))):0;
 const r=40;
 const circ=2*Math.PI*r;
 const offset=circ*(1-val/100);
 const color=scoreColor(valid?val:null);
 return `<svg width="104" height="104" viewBox="0 0 104 104" role="img" aria-label="Health score ${valid?val:'N/A'}">
  <circle cx="52" cy="52" r="${r}" fill="none" stroke="#e5e7eb" stroke-width="10"/>
  <circle cx="52" cy="52" r="${r}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${(valid?offset:circ).toFixed(2)}" transform="rotate(-90 52 52)"/>
  <text x="52" y="56" text-anchor="middle" font-size="22" font-weight="700" fill="#18181b" font-family="system-ui,-apple-system,sans-serif">${valid?escapeHtml(val):'—'}</text>
 </svg>`;
}

function renderTrendSparklineSvg(trend){
 if(!Array.isArray(trend)||trend.length<2)return '';
 const w=320;
 const h=72;
 const pad=10;
 const step=(w-pad*2)/Math.max(1,trend.length-1);
 const pts=trend.map((pt,idx)=>{
  const x=pad+idx*step;
  const rawScore=Number(pt.overallScore??pt.technicalScore??0);
  const s=Number.isFinite(rawScore)?Math.max(0,Math.min(100,rawScore)):0;
  const y=h-pad-((s/100)*(h-pad*2));
  return {x,y,s};
 });
 const linePath=pts.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
 const areaPath=`${linePath} L${pts[pts.length-1].x.toFixed(1)},${(h-pad).toFixed(1)} L${pts[0].x.toFixed(1)},${(h-pad).toFixed(1)} Z`;
 const circles=pts.map(p=>`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="#18181b"/>`).join('');
 return `<svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Health trend sparkline">
  <path d="${areaPath}" fill="rgba(24,24,27,0.06)"/>
  <path d="${linePath}" fill="none" stroke="#18181b" stroke-width="2" stroke-linejoin="round"/>
  ${circles}
 </svg>`;
}

function linkCell(rawUrl){
 const href=safeHttpHref(rawUrl);
 const safeText=escapeHtml(rawUrl||'');
 return href?`<a href="${escapeHtml(href)}">${safeText}</a>`:safeText;
}

export function renderExecutiveClientReport({overview,snapshot=null,architecture=null,trend=[],options={}}={}){
 const ov=overview||{};
 const slices=ov.slices||{};
 const summaryObj=ov.summary||{};
 const profile=summaryObj.profile||{};
 const linkEq=summaryObj.linkEquity||{};
 const audit=summaryObj.audit||null;
 const scores=ov.scores||audit?.scores||{overall:null,technical:null,geo:null};

 const agencyName=String(options.agencyName||'').trim()||'Reproleaf SEO Studio';
 const clientName=String(options.clientName||'').trim()||ov.origin||ov.startUrl||'Site Audit';
 const preparedFor=String(options.preparedFor||'').trim();
 const notes=String(options.notes||'').trim();
 const generatedDate=String(ov.createdAt||new Date().toISOString()).slice(0,10);

 const totalPages=Math.max(0,Number(slices.totalPages??ov.crawledPages??0));
 const nonIndexable=Math.max(0,Number(slices.nonIndexableCount??0));
 const canonicalised=Math.max(0,Number(slices.canonicalisedCount??0));
 const err4xx5xx=Math.max(0,Number(slices.status4xx??0)+Number(slices.status5xx??0));
 const indexable=Math.max(0,totalPages-nonIndexable);
 const indexablePct=totalPages>0?Math.round((indexable/totalPages)*100):0;

 const otherNonIdx=Math.max(0,nonIndexable-canonicalised-err4xx5xx);
 const pctOf=n=>totalPages>0?((n/totalPages)*100).toFixed(1):'0.0';

 const hints=Array.isArray(ov.hints)?ov.hints.slice(0,15):[];
 const hintsRows=hints.map(h=>{
  const sev=String(h.severity||'info');
  const affected=Number(h.affectedCount??h.affectedUrls??0);
  const pctVal=h.pctOfSite??h.pct;
  const pct=pctVal!==undefined&&pctVal!==null?`${pctVal}%`:`${pctOf(affected)}%`;
  return `<tr>
   <td><span class="pill pill-${escapeHtml(sev)}">${escapeHtml(sev.toUpperCase())}</span></td>
   <td><code>${escapeHtml(h.code)}</code></td>
   <td class="num">${escapeHtml(affected)} (${escapeHtml(pct)})</td>
   <td>${escapeHtml(h.sampleMessage||h.message||'')}</td>
  </tr>`;
 }).join('');

 const trendSlice=Array.isArray(trend)?trend.slice(-12):[];
 const trendRows=trendSlice.map(t=>`<tr>
  <td>#${escapeHtml(t.id)}</td>
  <td>${escapeHtml(String(t.createdAt||'').slice(0,10))}</td>
  <td class="num">${escapeHtml(t.crawledPages??0)}</td>
  <td class="num">${escapeHtml(t.overallScore??'—')}</td>
  <td class="num">${escapeHtml(t.errors??0)}</td>
  <td class="num">${escapeHtml(t.warnings??0)}</td>
 </tr>`).join('');

 const trendSection=trendSlice.length>=2?`<section class="section">
  <h2>Historical Crawl Trend</h2>
  <div class="card">
   <div style="margin-bottom:10px">${renderTrendSparklineSvg(trendSlice)}</div>
   <table>
    <thead><tr><th>Snapshot</th><th>Date</th><th class="num">URLs</th><th class="num">Score</th><th class="num">Errors</th><th class="num">Warnings</th></tr></thead>
    <tbody>${trendRows}</tbody>
   </table>
  </div>
 </section>`:'';

 let geoSection='';
 if(audit?.geo){
  const llms=audit.geo.llmsTxt||{};
  const llmsStatus=llms.soft404?'HTML Fallback (Soft-404)':(llms.present?(llms.valid?`Valid (${llms.linkCount??0} links)`:`Invalid (${llms.linkCount??0} links)`):'Missing');
  const bots=Array.isArray(audit.geo.aiCrawler?.bots)?audit.geo.aiCrawler.bots:[];
  const botRows=bots.map(b=>`<tr>
   <td><strong>${escapeHtml(b.agent)}</strong></td>
   <td>${escapeHtml(String(b.role||'').toUpperCase())}</td>
   <td><span class="pill ${b.status==='allowed'?'pill-ok':'pill-error'}">${escapeHtml(String(b.status||'unknown').toUpperCase())}</span></td>
   <td><code>${escapeHtml(b.matchedRule||'(default allow)')}</code></td>
  </tr>`).join('');
  geoSection=`<section class="section">
   <h2>AI &amp; GEO Search Readiness</h2>
   <div class="grid-3">
    <div class="kpi"><span class="kpi-l">/llms.txt</span><strong>${escapeHtml(llmsStatus)}</strong></div>
    <div class="kpi"><span class="kpi-l">Homepage JSON-LD</span><strong>${escapeHtml(audit.geo.schema?.hasJsonLd?`${audit.geo.schema.entities??0} entities`:'None detected')}</strong></div>
    <div class="kpi"><span class="kpi-l">No-JS Visible Words</span><strong>${escapeHtml(audit.geo.aiCrawler?.visibleWordsNoJs??'—')}</strong></div>
   </div>
   ${botRows?`<div class="card" style="margin-top:12px"><table><thead><tr><th>Crawler</th><th>Role</th><th>Access</th><th>Rule</th></tr></thead><tbody>${botRows}</tbody></table></div>`:''}
  </section>`;
 }

 const topPr=Array.isArray(audit?.linkEquity?.topPages)
  ?audit.linkEquity.topPages
  :((snapshot?.pages||[]).slice().sort((a,b)=>Number(b.pageRank??0)-Number(a.pageRank??0)).slice(0,10).map(p=>({url:p.url,pageRank:p.pageRank,inDegree:p.incomingCount,outDegree:p.outgoingCount,clickDepth:p.clickDepth})));

 const prRows=topPr.slice(0,10).map(p=>`<tr>
  <td>${linkCell(p.url)}</td>
  <td class="num">${escapeHtml(Number(p.pageRank??0).toFixed(4))}</td>
  <td class="num">${escapeHtml(p.inDegree??p.incomingCount??0)}</td>
  <td class="num">${escapeHtml(p.outDegree??p.outgoingCount??0)}</td>
  <td class="num">${escapeHtml(p.clickDepth??'—')}</td>
 </tr>`).join('');

 const opps=Array.isArray(architecture?.linkOpportunities)?architecture.linkOpportunities.slice(0,10):[];
 const oppRows=opps.map(o=>`<tr>
  <td>${linkCell(o.targetUrl)}</td>
  <td>${escapeHtml(o.reason)}</td>
  <td>${(o.suggestedDonors||[]).map(d=>linkCell(d.url)).join('<br>')}</td>
 </tr>`).join('');

 const archKpis=architecture?.summary?`<div class="grid-4" style="margin-bottom:12px">
  <div class="kpi"><span class="kpi-l">Broken Internal Links</span><strong>${escapeHtml(architecture.summary.brokenInternalLinkCount??0)}</strong></div>
  <div class="kpi"><span class="kpi-l">Redirected Links</span><strong>${escapeHtml(architecture.summary.redirectedInternalLinkCount??0)}</strong></div>
  <div class="kpi"><span class="kpi-l">Duplicate Title / H1</span><strong>${escapeHtml((architecture.summary.duplicateTitleGroupCount??0)+(architecture.summary.duplicateH1GroupCount??0))}</strong></div>
  <div class="kpi"><span class="kpi-l">Link Opportunities</span><strong>${escapeHtml(architecture.summary.linkOpportunityCount??0)}</strong></div>
 </div>`:'';

 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(clientName)} — ${escapeHtml(agencyName)}</title>
<style>
:root{--bg:#f8f8f6;--panel:#ffffff;--ink:#18181b;--muted:#64748b;--border:#e4e4e7}
*{box-sizing:border-box}
body{margin:0;padding:28px 20px;background:var(--bg);color:var(--ink);font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.wrap{max-width:980px;margin:0 auto}
.header{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;padding-bottom:18px;border-bottom:2px solid var(--ink);margin-bottom:22px;flex-wrap:wrap}
.eyebrow{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--muted)}
h1{margin:4px 0 6px;font-size:26px;letter-spacing:-0.02em;line-height:1.15}
h2{margin:0 0 10px;font-size:15px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#3f3f46}
.meta{font-size:12.5px;color:var(--muted)}
.hero{display:grid;grid-template-columns:130px 1fr;gap:20px;align-items:center;background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:18px;margin-bottom:20px}
.score-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.grid-4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.kpi{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:10px 12px}
.kpi-l{display:block;font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:0.04em}
.kpi strong{display:block;margin-top:4px;font-size:18px;font-variant-numeric:tabular-nums}
.section{margin-bottom:24px;break-inside:avoid}
.card{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:14px 16px;overflow-x:auto}
.idx-bar{display:flex;height:14px;border-radius:999px;overflow:hidden;background:#e4e4e7;margin:8px 0 10px}
.idx-seg-ok{background:#15803d}
.idx-seg-canon{background:#d97706}
.idx-seg-other{background:#71717a}
.idx-seg-err{background:#dc2626}
.legend{display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:var(--muted)}
.dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;vertical-align:middle}
table{width:100%;border-collapse:collapse;font-size:12.5px}
th,td{padding:8px 9px;border-bottom:1px solid #ecece7;text-align:left;vertical-align:top;overflow-wrap:anywhere}
th{font-size:11px;text-transform:uppercase;letter-spacing:0.04em;color:var(--muted);font-weight:700}
.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.pill{display:inline-block;padding:2px 7px;border-radius:4px;font-size:10.5px;font-weight:700;white-space:nowrap}
.pill-error{background:#fee2e2;color:#b91c1c}
.pill-warning,.pill-warn{background:#fef3c7;color:#b45309}
.pill-info{background:#e0f2fe;color:#0369a1}
.pill-ok{background:#dcfce7;color:#15803d}
a{color:#18181b;text-underline-offset:3px}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;white-space:nowrap}
.footer{margin-top:28px;padding-top:14px;border-top:1px solid var(--border);font-size:12px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
@media (max-width:820px){.hero{grid-template-columns:1fr}.score-grid{grid-template-columns:repeat(2,1fr)}.grid-3,.grid-4{grid-template-columns:1fr 1fr}}
@media print{body{background:#fff;padding:0}.card,.hero,.kpi{box-shadow:none;break-inside:avoid}@page{size:A4;margin:14mm}}
</style>
</head>
<body>
<div class="wrap">
 <header class="header">
  <div>
   <div class="eyebrow">${escapeHtml(agencyName)}</div>
   <h1>${escapeHtml(clientName)}</h1>
   <div class="meta">Origin: ${escapeHtml(ov.origin||ov.startUrl||'—')}${preparedFor?` · Prepared for: ${escapeHtml(preparedFor)}`:''}</div>
   ${notes?`<div class="meta" style="margin-top:4px">${escapeHtml(notes)}</div>`:''}
  </div>
  <div class="meta" style="text-align:right">
   <div>Report Date: <strong>${escapeHtml(generatedDate)}</strong></div>
   <div>Snapshot #${escapeHtml(ov.id??'—')}</div>
  </div>
 </header>

 <section class="hero">
  <div style="text-align:center">
   ${renderScoreGaugeSvg(scores.overall)}
   <div class="kpi-l" style="margin-top:4px">Overall Health</div>
  </div>
  <div class="score-grid">
   <div class="kpi"><span class="kpi-l">Technical</span><strong>${escapeHtml(scores.technical??'—')}</strong></div>
   <div class="kpi"><span class="kpi-l">AI &amp; GEO</span><strong>${escapeHtml(scores.geo??'—')}</strong></div>
   <div class="kpi"><span class="kpi-l">Indexable</span><strong>${escapeHtml(indexablePct)}%</strong></div>
   <div class="kpi"><span class="kpi-l">Crawled URLs</span><strong>${escapeHtml(totalPages)}</strong></div>
   <div class="kpi"><span class="kpi-l">Avg TTFB</span><strong>${escapeHtml(profile.avgTtfbMs??'—')} ms</strong></div>
  </div>
 </section>

 <section class="section">
  <h2>Indexability Breakdown</h2>
  <div class="card">
   <div class="idx-bar">
    <div class="idx-seg-ok" style="width:${pctOf(indexable)}%"></div>
    <div class="idx-seg-canon" style="width:${pctOf(canonicalised)}%"></div>
    <div class="idx-seg-other" style="width:${pctOf(otherNonIdx)}%"></div>
    <div class="idx-seg-err" style="width:${pctOf(err4xx5xx)}%"></div>
   </div>
   <div class="legend">
    <span><span class="dot idx-seg-ok"></span>Indexable: <strong>${escapeHtml(indexable)}</strong> (${pctOf(indexable)}%)</span>
    <span><span class="dot idx-seg-canon"></span>Canonicalised: <strong>${escapeHtml(canonicalised)}</strong> (${pctOf(canonicalised)}%)</span>
    <span><span class="dot idx-seg-other"></span>Noindex / Redirects: <strong>${escapeHtml(otherNonIdx)}</strong> (${pctOf(otherNonIdx)}%)</span>
    <span><span class="dot idx-seg-err"></span>4xx / 5xx: <strong>${escapeHtml(err4xx5xx)}</strong> (${pctOf(err4xx5xx)}%)</span>
   </div>
  </div>
 </section>

 ${trendSection}

 <section class="section">
  <h2>Priority Action Plan</h2>
  <div class="card">
   ${hintsRows?`<table><thead><tr><th>Severity</th><th>Issue Code</th><th class="num">Affected URLs</th><th>Summary</th></tr></thead><tbody>${hintsRows}</tbody></table>`:'<p class="meta">No structural issues logged in this snapshot.</p>'}
  </div>
 </section>

 ${geoSection}

 <section class="section">
  <h2>Architecture &amp; Internal Authority</h2>
  ${archKpis}
  ${prRows?`<div class="card" style="margin-bottom:12px"><table><thead><tr><th>Top Pages by PageRank</th><th class="num">PageRank</th><th class="num">Inlinks</th><th class="num">Outlinks</th><th class="num">Depth</th></tr></thead><tbody>${prRows}</tbody></table></div>`:''}
  ${oppRows?`<div class="card"><table><thead><tr><th>Orphan / Deep Target</th><th>Reason</th><th>Suggested Donor Hubs</th></tr></thead><tbody>${oppRows}</tbody></table></div>`:''}
  ${linkEq.orphanCount!==undefined?`<div class="meta" style="margin-top:8px">Orphan pages: ${escapeHtml(linkEq.orphanCount)} · Dead-end pages: ${escapeHtml(linkEq.deadEndCount??0)} · Max click depth: ${escapeHtml(linkEq.maxClickDepth??0)}</div>`:''}
 </section>

 <footer class="footer">
  <span>Generated with Reproleaf v${escapeHtml(version)}</span>
  <span>Based strictly on observed crawl and audit measurements. Use browser Print / Save as PDF for client distribution.</span>
 </footer>
</div>
</body>
</html>`;
}
