import {csvCell} from './csv-export.mjs';
import {toSarifReport} from './sarif-export.mjs';
import {buildAllPatchesFromCrawl} from './patch-generators.mjs';
import {version} from './version.mjs';

function safeHttpHref(raw){
 try{
  const u=new URL(String(raw||''));
  if(u.protocol==='http:'||u.protocol==='https:')return u.href;
 }catch{}
 return null;
}

function escapeHtml(value){
 return String(value??'')
  .replaceAll('&','&amp;')
  .replaceAll('<','&lt;')
  .replaceAll('>','&gt;')
  .replaceAll('"','&quot;')
  .replaceAll("'",'&#39;');
}

function collectAllFindings(crawl){
 const findings=[];
 for(const f of crawl.profile?.findings||[])findings.push({...f,source:'profile'});
 for(const f of crawl.anomalies?.findings||[])findings.push({...f,source:'anomalies'});
 for(const f of crawl.nearDuplicates?.findings||[])findings.push({...f,source:'nearDuplicates'});
 for(const f of crawl.renderDiff?.findings||[])findings.push({...f,source:'renderDiff'});
 for(const f of crawl.fieldMetrics?.findings||crawl.audit?.fieldMetrics?.findings||[])findings.push({...f,source:'cruxPsi'});
 for(const f of crawl.outlinks?.findings||[])findings.push({...f,source:'outlinks'});
 return findings;
}

export function exportCrawlCsv(crawl){
 const extractKeys=[];
 const seenKeys=new Set();
 for(const p of crawl.pages||[]){
  if(p.extracted&&typeof p.extracted==='object'){
   for(const k of Object.keys(p.extracted)){
    if(!seenKeys.has(k)){seenKeys.add(k);extractKeys.push(k);}
   }
  }
 }
 const columns=['url','final_url','depth','status','ttfb_ms','word_count','title','description','h1','canonical','internal_links','external_links','x_robots_tag',...extractKeys.map(k=>`extract_${k}`)];
 const rows=(crawl.pages||[]).map(p=>{
  const extVals=extractKeys.map(k=>{
   const val=p.extracted&&Object.hasOwn(p.extracted,k)?p.extracted[k]:'';
   return Array.isArray(val)?val.join(' | '):(val??'');
  });
  return [
   p.url||'',
   p.finalUrl||p.url||'',
   p.depth??0,
   p.status??0,
   p.ttfbMs??0,
   p.wordCount??0,
   p.title||'',
   p.description||'',
   Array.isArray(p.h1)?p.h1.join(' | '):(p.h1||''),
   p.canonical||'',
   Array.isArray(p.internalLinks)?p.internalLinks.length:0,
   Array.isArray(p.externalLinks)?p.externalLinks.length:0,
   p.xRobotsTag||'',
   ...extVals
  ];
 });
 return '\uFEFF'+[columns,...rows].map(row=>row.map(csvCell).join(';')).join('\r\n')+'\r\n';
}

export function exportCrawlJsonl(crawl){
 const lines=[JSON.stringify({type:'summary',summary:crawl.summary||{},profile:crawl.profile?.summary||{},anomalies:crawl.anomalies?.summary||{}})];
 for(const page of crawl.pages||[]){
  const {html,...slim}=page;
  lines.push(JSON.stringify({type:'page',...slim}));
 }
 for(const finding of collectAllFindings(crawl)){
  lines.push(JSON.stringify({type:'finding',...finding}));
 }
 return lines.join('\n')+'\n';
}

export function exportCrawlSarif(crawl,{toolVersion=version}={}){
 const findingsByUrl=new Map();
 for(const f of collectAllFindings(crawl)){
  const target=f.url||(Array.isArray(f.urls)&&f.urls[0])||crawl.summary?.startUrl||'unknown';
  if(!findingsByUrl.has(target))findingsByUrl.set(target,[]);
  findingsByUrl.get(target).push(f);
 }
 const pages=[...findingsByUrl.entries()].map(([file,findings])=>({file,findings}));
 return toSarifReport({pages},{toolVersion});
}

export function exportCrawlHtml(crawl){
 const summary=crawl.summary||{};
 const profileSummary=crawl.profile?.summary||{};
 const anomaliesSummary=crawl.anomalies?.summary||{};
 const findings=collectAllFindings(crawl);
 const pages=crawl.pages||[];
 const audit=crawl.audit||null;

 const kpis=[
  ['Origin',summary.origin||'-'],
  ['Crawled pages',summary.crawledPages??pages.length],
  ['Robots blocked',summary.blockedByRobotsCount??0],
  ['Avg TTFB (ms)',profileSummary.avgTtfbMs??0],
  ['Broken internal links',profileSummary.brokenInternalLinkCount??0],
  ['Canonical issues',profileSummary.canonicalIssueCount??0],
  ['Soft-404 / Thin',`${anomaliesSummary.soft404Count??0} / ${anomaliesSummary.thinContentCount??0}`],
  ['Duplicate groups',(anomaliesSummary.duplicateTitleGroups??0)+(anomaliesSummary.duplicateDescriptionGroups??0)+(anomaliesSummary.duplicateH1Groups??0)]
 ];

 if(crawl.outlinks?.summary){
  const outBroken=(crawl.outlinks.summary.broken4xxCount??0)+(crawl.outlinks.summary.networkErrorCount??0)+(crawl.outlinks.summary.redirectErrorCount??0);
  kpis.push(['Broken outbound links',outBroken]);
 }

 if(audit?.scores){
  kpis.unshift(
   ['Overall Score',`${audit.scores.overall}/100`],
   ['Technical Score',`${audit.scores.technical}/100`],
   ['GEO Score',`${audit.scores.geo}/100`],
   ['Orphan Pages',audit.linkEquity?.summary?.orphanCount??0]
  );
 }

 const findingRows=findings.map(f=>{
  const target=f.url||(Array.isArray(f.urls)?f.urls.join(', '):'');
  return `<tr data-severity="${escapeHtml(f.severity||'info')}"><td><span class="badge badge-${escapeHtml(f.severity||'info')}">${escapeHtml(f.severity||'info')}</span></td><td><code>${escapeHtml(f.code)}</code></td><td>${escapeHtml(target)}</td><td>${escapeHtml(f.message)}</td></tr>`;
 }).join('');

 const showPageRank=Boolean(audit)||pages.some(p=>typeof p.pageRank==='number');
 const pageRows=pages.map(p=>{
  const href=safeHttpHref(p.url);
  const urlCell=href?`<a href="${escapeHtml(href)}">${escapeHtml(p.url)}</a>`:escapeHtml(p.url);
  const h1Text=Array.isArray(p.h1)?(p.h1[0]||''):(p.h1||'');
  const prCell=showPageRank?`<td data-val="${escapeHtml(p.pageRank??0)}">${escapeHtml(typeof p.pageRank==='number'?p.pageRank.toFixed(4):'-')}</td>`:'';
  const bucket=p.status>=400?'4xx':(p.status>=300?'3xx':'2xx');
  const thin=(p.status>=200&&p.status<300&&(p.wordCount??0)<150)?'1':'0';
  return `<tr data-bucket="${bucket}" data-thin="${thin}" data-search="${escapeHtml(`${p.url||''} ${p.title||''} ${h1Text}`.toLowerCase())}"><td data-val="${escapeHtml(p.status??0)}">${escapeHtml(p.status)}</td><td data-val="${escapeHtml(p.depth??0)}">${escapeHtml(p.depth)}</td><td data-val="${escapeHtml(p.ttfbMs??0)}">${escapeHtml(p.ttfbMs)} ms</td><td data-val="${escapeHtml(p.wordCount??0)}">${escapeHtml(p.wordCount)}</td>${prCell}<td>${urlCell}</td><td>${escapeHtml(p.title)}</td><td>${escapeHtml(h1Text)}</td></tr>`;
 }).join('');

 let auditSectionHtml='';
 if(audit){
  const llmsLabel=audit.geo?.llmsTxt?.soft404
   ?'HTML Fallback (soft-404)'
   :(audit.geo?.llmsTxt?.present?(audit.geo.llmsTxt.valid?'Valid':'Invalid'):'Missing');
  const searchBlocked=audit.geo?.aiCrawler?.blockedSearchBots||[];
  const botText=searchBlocked.length?`Blocked: ${searchBlocked.join(', ')}`:'Search bots allowed';
  const topPrRows=(audit.linkEquity?.topPages||[]).slice(0,8).map(node=>`<tr><td>${escapeHtml(node.url)}</td><td>${escapeHtml(node.pageRank)}</td><td>${escapeHtml(node.inDegree)}</td><td>${escapeHtml(node.outDegree)}</td><td>${escapeHtml(node.clickDepth??'-')}</td></tr>`).join('');
  auditSectionHtml=`
<h2>GEO &amp; AI Search Readiness</h2>
<div class="kpis">
<div class="kpi"><span class="kpi-label">/llms.txt</span><div class="kpi-value">${escapeHtml(llmsLabel)}</div></div>
<div class="kpi"><span class="kpi-label">AI Search Bots</span><div class="kpi-value">${escapeHtml(botText)}</div></div>
<div class="kpi"><span class="kpi-label">Homepage Non-JS Words</span><div class="kpi-value">${escapeHtml(audit.geo?.aiCrawler?.visibleWordsNoJs??'-')}</div></div>
<div class="kpi"><span class="kpi-label">Homepage JSON-LD</span><div class="kpi-value">${escapeHtml(audit.geo?.schema?.hasJsonLd?`${audit.geo.schema.entities} entities`:'None detected')}</div></div>
</div>
${topPrRows?`<h3>Top Pages by Internal PageRank</h3><table><thead><tr><th>URL</th><th>PageRank</th><th>Inlinks</th><th>Outlinks</th><th>Click Depth</th></tr></thead><tbody>${topPrRows}</tbody></table>`:''}
`;
 }

 let outlinksSectionHtml='';
 const brokenOutlinks=crawl.outlinks?.brokenLinks||[];
 if(brokenOutlinks.length>0){
  const outRows=brokenOutlinks.map(item=>{
   const href=safeHttpHref(item.url);
   const urlCell=href?`<a href="${escapeHtml(href)}">${escapeHtml(item.url)}</a>`:escapeHtml(item.url);
   const donorList=(item.sources||[]).slice(0,3).map(s=>escapeHtml(typeof s==='string'?s:(s.fromUrl||''))).filter(Boolean).join('<br>');
   const extra=(item.sourceCount||item.sources?.length||0)>3?` (+${escapeHtml((item.sourceCount||item.sources.length)-3)} more)`:'';
   return `<tr><td>${escapeHtml(item.status||'-')}</td><td><code>${escapeHtml(item.category||'')}</code></td><td>${urlCell}</td><td>${donorList||'Direct URL'}${extra}</td></tr>`;
  }).join('');
  outlinksSectionHtml=`
<h2>Broken Outbound Links (${brokenOutlinks.length})</h2>
<table><thead><tr><th>Status</th><th>Category</th><th>Target URL</th><th>Sources</th></tr></thead><tbody>${outRows}</tbody></table>
`;
 }

 let fixesSectionHtml='';
 if((audit||crawl.patches)&&pages.length>0){
  let patches=crawl.patches||null;
  if(!patches){
   try{patches=buildAllPatchesFromCrawl(crawl);}catch{patches=null;}
  }
  if(patches){
   const blocks=[];
   if(patches.llms?.llmsTxt){
    blocks.push(`<div class="patch-block"><div class="patch-head"><strong>/llms.txt</strong><button type="button" class="action-btn" data-copy-target="patch-llms">Copy fix</button></div><pre id="patch-llms" class="patch-pre">${escapeHtml(patches.llms.llmsTxt)}</pre></div>`);
   }
   if(patches.redirects?.ruleCount>0&&patches.redirects?.nginx){
    blocks.push(`<div class="patch-block"><div class="patch-head"><strong>Nginx Redirect Map (${escapeHtml(patches.redirects.ruleCount)} rules)</strong><button type="button" class="action-btn" data-copy-target="patch-nginx">Copy fix</button></div><pre id="patch-nginx" class="patch-pre">${escapeHtml(patches.redirects.nginx)}</pre></div>`);
   }
   if(patches.schema?.stubs?.[0]?.scriptTag){
    blocks.push(`<div class="patch-block"><div class="patch-head"><strong>Homepage JSON-LD Stub (${escapeHtml(patches.schema.stubs[0].types.join(' + '))})</strong><button type="button" class="action-btn" data-copy-target="patch-schema">Copy fix</button></div><pre id="patch-schema" class="patch-pre">${escapeHtml(patches.schema.stubs[0].scriptTag)}</pre></div>`);
   }
   if(blocks.length>0){
    fixesSectionHtml=`<details class="patch-details"><summary><strong>Ready-to-Apply Fixes</strong></summary>${blocks.join('')}</details>`;
   }
  }
 }

 let renderSectionHtml='';
 const renderPages=crawl.renderDiff?.pages||[];
 if(renderPages.length>0){
  const cwv=crawl.renderDiff?.summary?.cwvSummary||{};
  const renderRows=renderPages.map(rp=>{
   const href=safeHttpHref(rp.url);
   const urlCell=href?`<a href="${escapeHtml(href)}">${escapeHtml(rp.url)}</a>`:escapeHtml(rp.url);
   const t=rp.telemetry||{};
   return `<tr><td>${urlCell}</td><td>${escapeHtml(t.lcpMs??'-')}</td><td>${escapeHtml(t.cls??'-')}</td><td>${escapeHtml(t.jsTransferKb??'-')}</td><td>${escapeHtml(t.renderBlockingCount??0)}</td><td>${escapeHtml(rp.hiddenWithoutJsPct??0)}%</td></tr>`;
  }).join('');
  renderSectionHtml=`
<h2>JavaScript Rendering &amp; Core Web Vitals (${renderPages.length})</h2>
<div class="kpis">
<div class="kpi"><span class="kpi-label">Avg LCP (ms)</span><div class="kpi-value">${escapeHtml(cwv.avgLcpMs??'-')}</div></div>
<div class="kpi"><span class="kpi-label">Max CLS</span><div class="kpi-value">${escapeHtml(cwv.maxCls??'-')}</div></div>
<div class="kpi"><span class="kpi-label">Avg JS KB</span><div class="kpi-value">${escapeHtml(cwv.avgJsKb??'-')}</div></div>
<div class="kpi"><span class="kpi-label">Avg Hidden No-JS</span><div class="kpi-value">${escapeHtml(cwv.avgHiddenWithoutJsPct??0)}%</div></div>
</div>
<table><thead><tr><th>URL</th><th>LCP (ms)</th><th>CLS</th><th>JS KB</th><th>Blocking Tags</th><th>Hidden No-JS</th></tr></thead><tbody>${renderRows}</tbody></table>
`;
 }

 let fieldCwvSectionHtml='';
 const fm=crawl.fieldMetrics||audit?.fieldMetrics||null;
 if(fm&&(fm.field||fm.lab)){
  const fld=fm.field||{};
  const lab=fm.lab||{};
  const pw=fm.localPlaywright||null;
  const srcLabel=(Array.isArray(fm.dataSources)&&fm.dataSources.length>0)?fm.dataSources.join(' + '):(fld.source||'none');
  const fmtMetric=(m,unit='')=>m&&m.percentile!==null&&m.percentile!==undefined?`${m.value??m.percentile}${unit}${m.category?` (${m.category})`:''}`:'-';
  const compareRows=[
   ['LCP (Largest Contentful Paint)',fmtMetric(fld.lcpMs,' ms'),lab.lcpMs!==null&&lab.lcpMs!==undefined?`${lab.lcpMs} ms`:'-',pw&&pw.lcpMs!==null&&pw.lcpMs!==undefined?`${pw.lcpMs} ms`:'-'],
   ['INP (Interaction to Next Paint)',fmtMetric(fld.inpMs,' ms'),lab.tbtMs!==null&&lab.tbtMs!==undefined?`${lab.tbtMs} ms (TBT)`:'-','-'],
   ['CLS (Cumulative Layout Shift)',fmtMetric(fld.cls),lab.cls!==null&&lab.cls!==undefined?String(lab.cls):'-',pw&&pw.cls!==null&&pw.cls!==undefined?String(pw.cls):'-'],
   ['FCP (First Contentful Paint)',fmtMetric(fld.fcpMs,' ms'),lab.fcpMs!==null&&lab.fcpMs!==undefined?`${lab.fcpMs} ms`:'-','-'],
   ['TTFB (Time to First Byte)',fmtMetric(fld.ttfbMs,' ms'),'-','-']
  ].map(r=>`<tr><td>${escapeHtml(r[0])}</td><td>${escapeHtml(r[1])}</td><td>${escapeHtml(r[2])}</td><td>${escapeHtml(r[3])}</td></tr>`).join('');
  fieldCwvSectionHtml=`
<h2>Core Web Vitals: 28-Day Field (CrUX) vs Lab (PSI)</h2>
<div class="kpis">
<div class="kpi"><span class="kpi-label">LCP p75 (28d)</span><div class="kpi-value">${escapeHtml(fmtMetric(fld.lcpMs,' ms'))}</div></div>
<div class="kpi"><span class="kpi-label">INP p75 (28d)</span><div class="kpi-value">${escapeHtml(fmtMetric(fld.inpMs,' ms'))}</div></div>
<div class="kpi"><span class="kpi-label">CLS p75 (28d)</span><div class="kpi-value">${escapeHtml(fmtMetric(fld.cls))}</div></div>
<div class="kpi"><span class="kpi-label">FCP p75 (28d)</span><div class="kpi-value">${escapeHtml(fmtMetric(fld.fcpMs,' ms'))}</div></div>
<div class="kpi"><span class="kpi-label">TTFB p75 (28d)</span><div class="kpi-value">${escapeHtml(fmtMetric(fld.ttfbMs,' ms'))}</div></div>
<div class="kpi"><span class="kpi-label">PSI Score (${escapeHtml(fm.strategy||'mobile')})</span><div class="kpi-value">${escapeHtml(lab.performanceScore!==null&&lab.performanceScore!==undefined?`${lab.performanceScore}/100`:'-')}</div></div>
<div class="kpi"><span class="kpi-label">Data Source</span><div class="kpi-value">${escapeHtml(srcLabel)}${fld.originFallback?' (origin fallback)':''}</div></div>
</div>
<table><thead><tr><th>Metric</th><th>28-Day CrUX Field</th><th>PSI Lighthouse Lab</th><th>Local Playwright</th></tr></thead><tbody>${compareRows}</tbody></table>
`;
 }

 let dupSectionHtml='';
 const exactGroups=crawl.nearDuplicates?.exactDuplicateGroups||[];
 const nearClusters=crawl.nearDuplicates?.nearDuplicateClusters||[];
 if(exactGroups.length+nearClusters.length>0){
  const dupRows=[
   ...exactGroups.map(g=>`<tr><td><span class="badge badge-error">EXACT</span></td><td>100%</td><td>${escapeHtml(g.count)}</td><td>${g.urls.slice(0,5).map(u=>escapeHtml(u)).join('<br>')}</td></tr>`),
   ...nearClusters.map(c=>`<tr><td><span class="badge badge-warning">NEAR</span></td><td>${escapeHtml(c.minSimilarityPct)}-${escapeHtml(c.avgSimilarityPct)}%</td><td>${escapeHtml(c.count)}</td><td>${c.urls.slice(0,5).map(u=>escapeHtml(u)).join('<br>')}</td></tr>`)
  ].join('');
  dupSectionHtml=`
<h2>Exact &amp; Near-Duplicate Content Clusters (${exactGroups.length + nearClusters.length})</h2>
<table><thead><tr><th>Type</th><th>Similarity</th><th>Pages</th><th>Sample URLs</th></tr></thead><tbody>${dupRows}</tbody></table>
`;
 }

 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reproleaf Crawl Report — ${escapeHtml(summary.origin||'Site')}</title>
<style>
body{margin:0;padding:24px;font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f7f7f5;color:#171717}
.wrap{max-width:1280px;margin:0 auto}
h1{font-size:22px;margin:0 0 8px}
h2{font-size:17px;margin:28px 0 12px}
h3{font-size:15px;margin:20px 0 10px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:16px 0 24px}
.kpi{background:#fff;border:1px solid #e2e2dd;border-radius:8px;padding:12px 14px}
.kpi-label{font-size:12px;color:#666;display:block}
.kpi-value{font-size:20px;font-weight:600;margin-top:4px;word-break:break-word}
.toolbar{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:12px}
.filters{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}
.filters button,.action-btn{border:1px solid #d4d4ce;background:#fff;padding:6px 12px;border-radius:6px;cursor:pointer;font-size:13px}
.filters button[aria-pressed="true"]{background:#171717;color:#fff;border-color:#171717}
.search-input{border:1px solid #d4d4ce;border-radius:6px;padding:6px 10px;font-size:13px;min-width:260px;background:#fff}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #e2e2dd;font-size:13px}
th,td{padding:8px 10px;border-bottom:1px solid #ecece7;text-align:left;vertical-align:top;word-break:break-word}
th{background:#fafaf8;font-weight:600}
th[data-sort-col]{cursor:pointer;user-select:none}
.badge{display:inline-block;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:600;text-transform:uppercase}
.badge-error{background:#fde8e8;color:#9b1c1c}
.badge-warning{background:#fef3c7;color:#92400e}
.badge-info{background:#e0f2fe;color:#075985}
.patch-details{background:#fff;border:1px solid #e2e2dd;border-radius:8px;padding:12px 14px;margin:20px 0}
.patch-details summary{cursor:pointer}
.patch-block{margin-top:14px}
.patch-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
.patch-pre{margin:0;padding:10px;background:#fafaf8;border:1px solid #e2e2dd;border-radius:6px;overflow:auto;max-height:260px;font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-word}
</style>
</head>
<body>
<div class="wrap">
<h1>Reproleaf Crawl Report</h1>
<p>Target: <strong>${escapeHtml(summary.startUrl||summary.origin||'Unknown')}</strong></p>
<div class="kpis">${kpis.map(([label,val])=>`<div class="kpi"><span class="kpi-label">${escapeHtml(label)}</span><div class="kpi-value">${escapeHtml(val)}</div></div>`).join('')}</div>
${auditSectionHtml}
${outlinksSectionHtml}
${dupSectionHtml}
${renderSectionHtml}
${fieldCwvSectionHtml}
${fixesSectionHtml}
<h2>Findings (${findings.length})</h2>
<div class="filters">
<button type="button" data-filter="all" aria-pressed="true">All (${findings.length})</button>
<button type="button" data-filter="error" aria-pressed="false">Errors</button>
<button type="button" data-filter="warning" aria-pressed="false">Warnings</button>
<button type="button" data-filter="info" aria-pressed="false">Info</button>
</div>
<table><thead><tr><th>Severity</th><th>Code</th><th>URL</th><th>Message</th></tr></thead><tbody id="findings-body">${findingRows||'<tr><td colspan="4">No findings detected.</td></tr>'}</tbody></table>
<h2>Crawled Pages (${pages.length})</h2>
<div class="toolbar">
<div class="filters" style="margin-bottom:0">
<button type="button" data-page-filter="all" aria-pressed="true">All (${pages.length})</button>
<button type="button" data-page-filter="2xx" aria-pressed="false">2xx</button>
<button type="button" data-page-filter="3xx" aria-pressed="false">3xx</button>
<button type="button" data-page-filter="4xx" aria-pressed="false">4xx/5xx</button>
<button type="button" data-page-filter="thin" aria-pressed="false">Thin (&lt;150w)</button>
</div>
<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
<input type="search" id="page-search" class="search-input" placeholder="Search URL, title, or H1...">
<button type="button" id="download-csv" class="action-btn">Download CSV</button>
</div>
</div>
<table id="pages-table"><thead><tr><th data-sort-col="0" data-sort-type="num">Status</th><th data-sort-col="1" data-sort-type="num">Depth</th><th data-sort-col="2" data-sort-type="num">TTFB</th><th data-sort-col="3" data-sort-type="num">Words</th>${showPageRank?'<th data-sort-col="4" data-sort-type="num">PageRank</th>':''}<th data-sort-col="${showPageRank?5:4}" data-sort-type="text">URL</th><th data-sort-col="${showPageRank?6:5}" data-sort-type="text">Title</th><th data-sort-col="${showPageRank?7:6}" data-sort-type="text">H1</th></tr></thead><tbody id="pages-body">${pageRows}</tbody></table>
</div>
<script>
document.querySelectorAll('[data-filter]').forEach(function(btn){
 btn.addEventListener('click',function(){
  var f=btn.getAttribute('data-filter');
  document.querySelectorAll('[data-filter]').forEach(function(b){b.setAttribute('aria-pressed',b===btn?'true':'false');});
  document.querySelectorAll('#findings-body tr[data-severity]').forEach(function(row){
   row.hidden=f!=='all'&&row.getAttribute('data-severity')!==f;
  });
 });
});
(function(){
 var activePageFilter='all';
 var searchInput=document.getElementById('page-search');
 var pagesBody=document.getElementById('pages-body');
 function applyPageFilters(){
  var q=(searchInput&&searchInput.value||'').trim().toLowerCase();
  if(!pagesBody)return;
  pagesBody.querySelectorAll('tr').forEach(function(row){
   var bucket=row.getAttribute('data-bucket')||'';
   var thin=row.getAttribute('data-thin')==='1';
   var matchFilter=activePageFilter==='all'||(activePageFilter==='thin'?thin:bucket===activePageFilter);
   var matchQuery=!q||(row.getAttribute('data-search')||'').indexOf(q)!==-1;
   row.hidden=!(matchFilter&&matchQuery);
  });
 }
 document.querySelectorAll('[data-page-filter]').forEach(function(btn){
  btn.addEventListener('click',function(){
   activePageFilter=btn.getAttribute('data-page-filter')||'all';
   document.querySelectorAll('[data-page-filter]').forEach(function(b){b.setAttribute('aria-pressed',b===btn?'true':'false');});
   applyPageFilters();
  });
 });
 if(searchInput)searchInput.addEventListener('input',applyPageFilters);
 var sortDir={};
 document.querySelectorAll('#pages-table th[data-sort-col]').forEach(function(th){
  th.addEventListener('click',function(){
   if(!pagesBody)return;
   var col=Number(th.getAttribute('data-sort-col'));
   var type=th.getAttribute('data-sort-type')||'text';
   sortDir[col]=!sortDir[col];
   var asc=sortDir[col];
   var rows=Array.prototype.slice.call(pagesBody.querySelectorAll('tr'));
   rows.sort(function(a,b){
    var ca=a.children[col],cb=b.children[col];
    if(type==='num'){
     var na=Number(ca&&ca.getAttribute('data-val')||(ca&&ca.textContent)||0);
     var nb=Number(cb&&cb.getAttribute('data-val')||(cb&&cb.textContent)||0);
     return asc?na-nb:nb-na;
    }
    var ta=(ca&&ca.textContent||'').trim().toLowerCase();
    var tb=(cb&&cb.textContent||'').trim().toLowerCase();
    return asc?ta.localeCompare(tb):tb.localeCompare(ta);
   });
   rows.forEach(function(r){pagesBody.appendChild(r);});
  });
 });
 var csvBtn=document.getElementById('download-csv');
 if(csvBtn){
  csvBtn.addEventListener('click',function(){
   var safeCell=function(v){
    var s=String(v==null?'':v);
    if(/^[=+\-@\t\r]/.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
   };
   var table=document.getElementById('pages-table');
   if(!table)return;
   var lines=[];
   table.querySelectorAll('tr').forEach(function(tr){
    if(tr.hidden)return;
    var cells=Array.prototype.slice.call(tr.children).map(function(c){return safeCell(c.textContent.trim());});
    lines.push(cells.join(';'));
   });
   var blob=new Blob(['\uFEFF'+lines.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8;'});
   var url=URL.createObjectURL(blob);
   var a=document.createElement('a');
   a.href=url;
   a.download='reproleaf-pages.csv';
   a.click();
   setTimeout(function(){URL.revokeObjectURL(url);},1000);
  });
 }
 document.querySelectorAll('[data-copy-target]').forEach(function(btn){
  btn.addEventListener('click',function(){
   var target=document.getElementById(btn.getAttribute('data-copy-target'));
   if(!target||!navigator.clipboard||!navigator.clipboard.writeText)return;
   navigator.clipboard.writeText(target.textContent||'').then(function(){
    btn.textContent='Copied';
    setTimeout(function(){btn.textContent='Copy fix';},1500);
   }).catch(function(){});
  });
 });
})();
</script>
</body>
</html>
`;
}

export function exportCrawlReport(crawl,{format='html',toolVersion=version}={}){
 if(format==='html')return {format:'html',contentType:'text/html; charset=utf-8',body:exportCrawlHtml(crawl)};
 if(format==='csv')return {format:'csv',contentType:'text/csv; charset=utf-8',body:exportCrawlCsv(crawl)};
 if(format==='jsonl')return {format:'jsonl',contentType:'application/x-ndjson; charset=utf-8',body:exportCrawlJsonl(crawl)};
 if(format==='sarif'){
  const sarif=exportCrawlSarif(crawl,{toolVersion});
  return {format:'sarif',contentType:'application/sarif+json; charset=utf-8',body:JSON.stringify(sarif,null,2)+'\n',report:sarif};
 }
 throw Error(`Unsupported report format "${format}". Choose html, csv, jsonl, or sarif.`);
}
