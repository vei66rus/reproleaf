function escapeHtml(value){
 return String(value??'')
  .replaceAll('&','&amp;')
  .replaceAll('<','&lt;')
  .replaceAll('>','&gt;')
  .replaceAll('"','&quot;')
  .replaceAll("'",'&#39;');
}

function mdCell(value){
 return String(value??'').replace(/[\r\n]+/g,' ').replaceAll('|','\\|').trim();
}

function safeOriginHref(raw){
 try{
  const u=new URL(String(raw||'').trim());
  if(u.protocol==='http:'||u.protocol==='https:')return u.origin;
 }catch{}
 return '';
}

function domainLabel(origin){
 try{
  return new URL(origin).hostname.replace(/^www\./,'');
 }catch{
  return String(origin||'');
 }
}

function pct(part,whole){
 if(!whole||whole<=0)return 0;
 return Math.round((part/whole)*100);
}

function quantile(sortedNumbers,q){
 if(!sortedNumbers.length)return null;
 const idx=Math.min(sortedNumbers.length-1,Math.max(0,Math.floor((sortedNumbers.length-1)*q)));
 return sortedNumbers[idx];
}

function normalizeCategoryMap(raw){
 const map=new Map();
 if(!raw)return map;
 if(raw instanceof Map){
  for(const [k,v] of raw.entries()){
   const href=safeOriginHref(k);
   if(href&&v)map.set(href,String(v));
  }
  return map;
 }
 if(typeof raw==='object'){
  for(const [k,v] of Object.entries(raw)){
   if(Array.isArray(v)){
    for(const item of v){
     const href=safeOriginHref(item);
     if(href)map.set(href,String(k));
    }
   }else{
    const href=safeOriginHref(k);
    if(href&&v)map.set(href,String(v));
   }
  }
 }
 return map;
}

export function summarizeBenchmarkStudy(dataset,{categories={}}={}){
 const rows=Array.isArray(dataset?.results)?dataset.results:[];
 const catMap=normalizeCategoryMap(categories);
 const totalOrigins=rows.length;
 const reachable=rows.filter(r=>r?.status==='ok');
 const skippedByRobots=rows.filter(r=>r?.status==='skipped_by_robots');
 const reachableCount=reachable.length;
 const skippedByRobotsCount=skippedByRobots.length;
 const blockedOrErrorCount=Math.max(0,totalOrigins-reachableCount-skippedByRobotsCount);

 const validLlmsTxtCount=reachable.filter(r=>r.llmsTxtValid===true).length;
 const llmsPresentAnyCount=reachable.filter(r=>typeof r.llmsTxtStatus==='number'&&r.llmsTxtStatus>=200&&r.llmsTxtStatus<300).length;
 const jsonLdAdoptedCount=reachable.filter(r=>Array.isArray(r.jsonLdTypes)&&r.jsonLdTypes.length>0).length;
 const oaiSearchAllowedCount=reachable.filter(r=>r.aiBots?.['OAI-SearchBot']==='allowed').length;
 const perplexityAllowedCount=reachable.filter(r=>r.aiBots?.['PerplexityBot']==='allowed').length;
 const claudeAllowedCount=reachable.filter(r=>r.aiBots?.ClaudeBot==='allowed').length;
 const gptBotBlockedCount=reachable.filter(r=>r.aiBots?.GPTBot==='blocked').length;

 const scores=reachable.map(r=>Number(r.score)).filter(n=>Number.isFinite(n));
 const avgScore=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):0;

 const ttfbs=reachable.map(r=>Number(r.ttfbMs)).filter(n=>Number.isFinite(n)&&n>=0).sort((a,b)=>a-b);
 const medianTtfbMs=quantile(ttfbs,0.5);
 const p90TtfbMs=quantile(ttfbs,0.9);

 const mapRow=r=>({
  origin:String(r.origin||''),
  domain:domainLabel(r.origin),
  category:catMap.get(safeOriginHref(r.origin))||'General',
  status:String(r.status||''),
  homeStatus:r.homeStatus??null,
  score:typeof r.score==='number'?r.score:0,
  ttfbMs:typeof r.ttfbMs==='number'?r.ttfbMs:null,
  wordCount:typeof r.wordCount==='number'?r.wordCount:0,
  jsonLdTypes:Array.isArray(r.jsonLdTypes)?r.jsonLdTypes:[],
  llmsTxtStatus:r.llmsTxtStatus??null,
  llmsTxtValid:Boolean(r.llmsTxtValid),
  aiBots:r.aiBots&&typeof r.aiBots==='object'?r.aiBots:{}
 });

 const mappedAll=rows.map(mapRow);
 const mappedReachable=mappedAll.filter(r=>r.status==='ok');

 const byScoreThenSpeed=(a,b)=>{
  if(b.score!==a.score)return b.score-a.score;
  const ta=a.ttfbMs??Number.MAX_SAFE_INTEGER;
  const tb=b.ttfbMs??Number.MAX_SAFE_INTEGER;
  if(ta!==tb)return ta-tb;
  return a.domain.localeCompare(b.domain);
 };

 const perfectScoreOrigins=mappedReachable.filter(r=>r.score===100).sort(byScoreThenSpeed);
 const topLeaders=[...mappedReachable].sort(byScoreThenSpeed).slice(0,15);
 const topFastest=mappedReachable
  .filter(r=>typeof r.ttfbMs==='number'&&r.ttfbMs>=0)
  .sort((a,b)=>a.ttfbMs-b.ttfbMs)
  .slice(0,10);
 const splitPolicyOrigins=mappedReachable
  .filter(r=>r.aiBots?.GPTBot==='blocked'&&r.aiBots?.['OAI-SearchBot']==='allowed')
  .sort(byScoreThenSpeed);

 const catOrder=[];
 const catBuckets=new Map();
 for(const item of mappedAll){
  if(!catBuckets.has(item.category)){
   catBuckets.set(item.category,[]);
   catOrder.push(item.category);
  }
  catBuckets.get(item.category).push(item);
 }
 const categoryBreakdown=catOrder.map(category=>{
  const group=catBuckets.get(category)||[];
  const okGroup=group.filter(r=>r.status==='ok');
  const gScores=okGroup.map(r=>r.score);
  return {
   category,
   total:group.length,
   reachable:okGroup.length,
   llmsPct:pct(okGroup.filter(r=>r.llmsTxtValid).length,okGroup.length),
   jsonLdPct:pct(okGroup.filter(r=>r.jsonLdTypes.length>0).length,okGroup.length),
   oaiSearchAllowedPct:pct(okGroup.filter(r=>r.aiBots?.['OAI-SearchBot']==='allowed').length,okGroup.length),
   gptBotBlockedPct:pct(okGroup.filter(r=>r.aiBots?.GPTBot==='blocked').length,okGroup.length),
   avgScore:gScores.length?Math.round(gScores.reduce((a,b)=>a+b,0)/gScores.length):0
  };
 });

 return {
  generatedAt:String(dataset?.generatedAt||''),
  sha256:String(dataset?.sha256||''),
  userAgent:String(dataset?.summary?.userAgent||''),
  methodology:String(dataset?.summary?.methodology||''),
  totalOrigins,
  reachableCount,
  skippedByRobotsCount,
  blockedOrErrorCount,
  validLlmsTxtCount,
  validLlmsTxtPct:pct(validLlmsTxtCount,reachableCount),
  llmsPresentAnyCount,
  llmsPresentAnyPct:pct(llmsPresentAnyCount,reachableCount),
  jsonLdAdoptedCount,
  jsonLdAdoptedPct:pct(jsonLdAdoptedCount,reachableCount),
  oaiSearchAllowedCount,
  oaiSearchAllowedPct:pct(oaiSearchAllowedCount,reachableCount),
  perplexityAllowedCount,
  perplexityAllowedPct:pct(perplexityAllowedCount,reachableCount),
  claudeAllowedCount,
  claudeAllowedPct:pct(claudeAllowedCount,reachableCount),
  gptBotBlockedCount,
  gptBotBlockedPct:pct(gptBotBlockedCount,reachableCount),
  avgScore,
  medianTtfbMs,
  p90TtfbMs,
  perfectScoreOrigins,
  splitPolicyOrigins,
  topLeaders,
  topFastest,
  categoryBreakdown,
  rows:mappedAll
 };
}

export function renderBenchmarkMarkdown(dataset,{
 title='2026 AI Search & Technical SEO Benchmark (100 Domains)',
 categories={}
}={}){
 const s=summarizeBenchmarkStudy(dataset,{categories});
 const lines=[
  `# ${title}`,
  '',
  `- Generated at: ${s.generatedAt||'unknown'}`,
  `- Cohort size: ${s.totalOrigins} public domains (${s.reachableCount} reachable 2xx/3xx, ${s.skippedByRobotsCount} skipped by robots.txt, ${s.blockedOrErrorCount} WAF/timeout/error)`,
  s.sha256?`- Dataset SHA-256: \`${s.sha256}\``:'',
  '',
  '## Key Findings',
  '',
  `- Valid \`/llms.txt\` adoption among reachable sites: **${s.validLlmsTxtCount} / ${s.reachableCount} (${s.validLlmsTxtPct}%)** (${s.llmsPresentAnyCount} returned HTTP 2xx before Markdown/link validation).`,
  `- Structured data (JSON-LD) adoption on homepage: **${s.jsonLdAdoptedCount} / ${s.reachableCount} (${s.jsonLdAdoptedPct}%)**.`,
  `- AI Search access: **${s.oaiSearchAllowedCount} / ${s.reachableCount} (${s.oaiSearchAllowedPct}%)** allow \`OAI-SearchBot\`; **${s.perplexityAllowedCount} / ${s.reachableCount} (${s.perplexityAllowedPct}%)** allow \`PerplexityBot\`.`,
  `- AI Training block rate: **${s.gptBotBlockedCount} / ${s.reachableCount} (${s.gptBotBlockedPct}%)** block \`GPTBot\`; **${s.splitPolicyOrigins.length}** sites explicitly block training (\`GPTBot\`) while keeping search (\`OAI-SearchBot\`) open.`,
  `- Readiness score average: **${s.avgScore} / 100**; median TTFB: **${s.medianTtfbMs!==null?`${s.medianTtfbMs} ms`:'-'}** (p90: **${s.p90TtfbMs!==null?`${s.p90TtfbMs} ms`:'-'}**).`,
  '',
  '## Category Breakdown',
  '',
  '| Category | Reachable / Total | Avg Score | Valid /llms.txt | JSON-LD | OAI-SearchBot Allowed | GPTBot Blocked |',
  '|---|---:|---:|---:|---:|---:|---:|'
 ];

 for(const c of s.categoryBreakdown){
  lines.push(`| ${mdCell(c.category)} | ${c.reachable} / ${c.total} | ${c.avgScore} | ${c.llmsPct}% | ${c.jsonLdPct}% | ${c.oaiSearchAllowedPct}% | ${c.gptBotBlockedPct}% |`);
 }

 if(s.perfectScoreOrigins.length>0){
  lines.push('','## 100 / 100 AI & GEO Readiness Cohort','');
  for(const r of s.perfectScoreOrigins){
   lines.push(`- **${mdCell(r.domain)}** (${mdCell(r.category)}) — TTFB ${r.ttfbMs!==null?`${r.ttfbMs} ms`:'-'}, JSON-LD: ${r.jsonLdTypes.slice(0,4).join(', ')||'none'}`);
  }
 }

 if(s.splitPolicyOrigins.length>0){
  lines.push('','## Split AI Policy Sites (Block GPTBot Training, Allow OAI-SearchBot)','');
  for(const r of s.splitPolicyOrigins){
   lines.push(`- ${mdCell(r.domain)} (${mdCell(r.category)}) — Score ${r.score}/100, /llms.txt: ${r.llmsTxtValid?'valid':'missing'}`);
  }
 }

 lines.push(
  '',
  '## Full Domain Results',
  '',
  '| Domain | Category | Status | Score | /llms.txt | JSON-LD Types | OAI-SearchBot | GPTBot | TTFB ms |',
  '|---|---|---|---:|---|---|---|---:|'
 );

 for(const r of s.rows){
  const llmsCell=r.status!=='ok'?'-':(r.llmsTxtValid?'valid':(r.llmsTxtStatus?`http ${r.llmsTxtStatus}`:'missing'));
  const schemaCell=r.jsonLdTypes.length>0?r.jsonLdTypes.slice(0,3).join(', '):'none';
  lines.push(`| ${mdCell(r.domain)} | ${mdCell(r.category)} | ${mdCell(r.status)} | ${r.score} | ${mdCell(llmsCell)} | ${mdCell(schemaCell)} | ${mdCell(r.aiBots?.['OAI-SearchBot']||'-')} | ${mdCell(r.aiBots?.GPTBot||'-')} | ${r.ttfbMs!==null?r.ttfbMs:'-'} |`);
 }

 lines.push(
  '',
  '## Methodology & Reproducibility',
  '',
  `- User-Agent: \`${s.userAgent||'ReproleafBenchmarkBot'}\``,
  `- Rule: ${s.methodology||'Ethical public landing probe (/robots.txt, /, /llms.txt), <=1 req/2s per domain, SSRF guarded.'}`,
  '- Command: `npx reproleaf benchmark https://example.com --allow-network` or batch dataset runner with `runEthicalBenchmark`.'
 );

 return lines.filter((line,idx,arr)=>!(line===''&&arr[idx-1]==='')).join('\n')+'\n';
}

function statusPill(text,tone='neutral'){
 const cls=tone==='ok'?'pill pill-ok':(tone==='warn'?'pill pill-warn':(tone==='err'?'pill pill-err':'pill'));
 return `<span class="${cls}">${escapeHtml(text)}</span>`;
}

export function renderBenchmarkHtml(dataset,{
 title='2026 AI Search & Technical SEO Benchmark (100 Domains)',
 categories={}
}={}){
 const s=summarizeBenchmarkStudy(dataset,{categories});
 const catRowsHtml=s.categoryBreakdown.map(c=>`<tr>
  <td><strong>${escapeHtml(c.category)}</strong></td>
  <td>${c.reachable} / ${c.total}</td>
  <td>${c.avgScore} / 100</td>
  <td>${c.llmsPct}%</td>
  <td>${c.jsonLdPct}%</td>
  <td>${c.oaiSearchAllowedPct}%</td>
  <td>${c.gptBotBlockedPct}%</td>
 </tr>`).join('');

 const allRowsHtml=s.rows.map(r=>{
  const href=safeOriginHref(r.origin);
  const domHtml=href
   ?`<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.domain)}</a>`
   :escapeHtml(r.domain);
  const statusTone=r.status==='ok'?'ok':(r.status==='skipped_by_robots'?'warn':'err');
  const llmsHtml=r.status!=='ok'
   ?statusPill('-','neutral')
   :(r.llmsTxtValid?statusPill('valid','ok'):(r.llmsTxtStatus&&r.llmsTxtStatus<400?statusPill(`http ${r.llmsTxtStatus}`,'warn'):statusPill('missing','neutral')));
  const oaiState=r.aiBots?.['OAI-SearchBot']||'-';
  const gptState=r.aiBots?.GPTBot||'-';
  return `<tr>
   <td>${domHtml}</td>
   <td>${escapeHtml(r.category)}</td>
   <td>${statusPill(r.status,statusTone)}</td>
   <td><strong>${r.score}</strong></td>
   <td>${llmsHtml}</td>
   <td>${escapeHtml(r.jsonLdTypes.length>0?r.jsonLdTypes.slice(0,3).join(', '):'none')}</td>
   <td>${statusPill(oaiState,oaiState==='allowed'?'ok':(oaiState==='blocked'?'err':'neutral'))}</td>
   <td>${statusPill(gptState,gptState==='blocked'?'warn':(gptState==='allowed'?'ok':'neutral'))}</td>
   <td>${r.ttfbMs!==null?`${r.ttfbMs} ms`:'-'}</td>
  </tr>`;
 }).join('');

 const perfectListHtml=s.perfectScoreOrigins.length>0
  ?`<ul class="plain-list">${s.perfectScoreOrigins.map(r=>`<li><strong>${escapeHtml(r.domain)}</strong> (${escapeHtml(r.category)}) — TTFB ${r.ttfbMs!==null?`${r.ttfbMs} ms`:'-'}, JSON-LD: ${escapeHtml(r.jsonLdTypes.slice(0,3).join(', ')||'none')}</li>`).join('')}</ul>`
  :`<p class="muted">No sites reached 100/100 in this snapshot.</p>`;

 const splitListHtml=s.splitPolicyOrigins.length>0
  ?`<ul class="plain-list">${s.splitPolicyOrigins.map(r=>`<li><strong>${escapeHtml(r.domain)}</strong> (${escapeHtml(r.category)}) — Score ${r.score}/100</li>`).join('')}</ul>`
  :`<p class="muted">No split-policy sites detected in this snapshot.</p>`;

 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
:root{--bg:#ffffff;--surface:#f7f8fa;--border:#ebedf0;--border-strong:#d1d5db;--ink:#111111;--muted:#6b7280;--accent:#014cd9;--ok:#157347;--ok-bg:#e8f5ee;--warn:#b45309;--warn-bg:#fef3c7;--err:#b91c1c;--err-bg:#fee2e2}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:1160px;margin:0 auto;padding:32px 24px 56px}
.head{border-bottom:1px solid var(--border);padding-bottom:18px;margin-bottom:22px}
.eyebrow{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--accent);margin-bottom:8px}
h1{margin:0 0 8px;font-size:30px;line-height:1.15;letter-spacing:-0.02em}
.sub{margin:0;color:var(--muted);font-size:13px}
.kpis{display:flex;flex-wrap:wrap;gap:18px 34px;padding:12px 0 18px;border-bottom:1px solid var(--border);margin-bottom:24px}
.kpi-val{font-size:24px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.15}
.kpi-lbl{font-size:12px;color:var(--muted);margin-top:3px}
h2{margin:26px 0 10px;font-size:18px;letter-spacing:-0.01em}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:18px}
.panel{border:1px solid var(--border);border-radius:3px;padding:14px 16px;background:var(--bg)}
.panel h2{margin-top:0;font-size:15px}
.plain-list{margin:0;padding-left:18px}
.plain-list li{margin:5px 0;font-size:13px}
table{width:100%;border-collapse:collapse;border-top:1px solid var(--border);font-size:13px;margin-top:8px}
th,td{padding:8px 10px 8px 0;border-bottom:1px solid #f0f2f5;text-align:left;vertical-align:top}
th{background:var(--surface);color:var(--muted);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em}
a{color:var(--accent);text-decoration:none}
a:hover{text-decoration:underline}
.pill{display:inline-block;padding:1px 6px;border-radius:3px;font-size:11px;font-weight:600;background:var(--surface);color:var(--muted);white-space:nowrap}
.pill-ok{background:var(--ok-bg);color:var(--ok)}
.pill-warn{background:var(--warn-bg);color:var(--warn)}
.pill-err{background:var(--err-bg);color:var(--err)}
.muted{color:var(--muted);font-size:13px}
.foot{margin-top:28px;padding-top:14px;border-top:1px solid var(--border);font-size:12px;color:var(--muted);word-break:break-all}
@media (max-width:860px){.two-col{grid-template-columns:1fr}}
@media print{.wrap{padding:0}a{color:#111111;text-decoration:none}}
</style>
</head>
<body>
<main class="wrap">
 <header class="head">
  <div class="eyebrow">Reproleaf Open Research Dataset</div>
  <h1>${escapeHtml(title)}</h1>
  <p class="sub">Generated ${escapeHtml(s.generatedAt||'unknown')} · ${s.totalOrigins} origins checked (${s.reachableCount} reachable, ${s.skippedByRobotsCount} skipped by robots.txt, ${s.blockedOrErrorCount} WAF/error)</p>
 </header>
 <section class="kpis">
  <div><div class="kpi-val">${s.validLlmsTxtPct}%</div><div class="kpi-lbl">Valid /llms.txt (${s.validLlmsTxtCount}/${s.reachableCount})</div></div>
  <div><div class="kpi-val">${s.jsonLdAdoptedPct}%</div><div class="kpi-lbl">JSON-LD Schema (${s.jsonLdAdoptedCount}/${s.reachableCount})</div></div>
  <div><div class="kpi-val">${s.oaiSearchAllowedPct}%</div><div class="kpi-lbl">OAI-SearchBot Allowed</div></div>
  <div><div class="kpi-val">${s.gptBotBlockedPct}%</div><div class="kpi-lbl">GPTBot Training Blocked</div></div>
  <div><div class="kpi-val">${s.avgScore}/100</div><div class="kpi-lbl">Average Readiness Score</div></div>
  <div><div class="kpi-val">${s.medianTtfbMs!==null?`${s.medianTtfbMs} ms`:'-'}</div><div class="kpi-lbl">Median TTFB</div></div>
 </section>
 <h2>Category Breakdown</h2>
 <table>
  <thead><tr><th>Category</th><th>Reachable</th><th>Avg Score</th><th>Valid /llms.txt</th><th>JSON-LD</th><th>OAI-SearchBot</th><th>GPTBot Blocked</th></tr></thead>
  <tbody>${catRowsHtml}</tbody>
 </table>
 <div class="two-col" style="margin-top:22px">
  <section class="panel"><h2>100 / 100 Readiness Leaders</h2>${perfectListHtml}</section>
  <section class="panel"><h2>Split AI Policy (Block Training, Allow Search)</h2>${splitListHtml}</section>
 </div>
 <h2>Full Domain Dataset</h2>
 <table>
  <thead><tr><th>Domain</th><th>Category</th><th>Status</th><th>Score</th><th>/llms.txt</th><th>JSON-LD</th><th>OAI-SearchBot</th><th>GPTBot</th><th>TTFB</th></tr></thead>
  <tbody>${allRowsHtml}</tbody>
 </table>
 <footer class="foot">
  <div><strong>Methodology:</strong> ${escapeHtml(s.methodology||'Ethical public landing probe (/robots.txt, /, /llms.txt), <=1 req/2s per domain, SSRF guarded.')}</div>
  <div><strong>User-Agent:</strong> ${escapeHtml(s.userAgent||'ReproleafBenchmarkBot')} · <strong>SHA-256:</strong> ${escapeHtml(s.sha256||'none')}</div>
 </footer>
</main>
</body>
</html>`;
}
