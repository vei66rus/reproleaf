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

function safeHexColor(raw,fallback='#014cd9'){
 const clean=String(raw||'').trim();
 return /^#[0-9a-fA-F]{6}$/.test(clean)?clean:fallback;
}

function compactNum(raw){
 const n=Number(raw);
 if(!Number.isFinite(n))return '0';
 const abs=Math.abs(n);
 if(abs>=1000000)return `${(n/1000000).toFixed(1).replace(/\.0$/,'')}M`;
 if(abs>=1000)return `${(n/1000).toFixed(1).replace(/\.0$/,'')}K`;
 return String(Math.round(n*10)/10);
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
  <circle cx="52" cy="52" r="${r}" fill="none" stroke="#e4e4e7" stroke-width="10"/>
  <circle cx="52" cy="52" r="${r}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${(valid?offset:circ).toFixed(2)}" transform="rotate(-90 52 52)"/>
  <text x="52" y="56" text-anchor="middle" font-size="22" font-weight="700" fill="#18181b" font-family="system-ui,-apple-system,sans-serif">${valid?escapeHtml(val):'—'}</text>
 </svg>`;
}

function renderHalfGaugeSvg(score,label='AI / GEO',accent='#014cd9'){
 const valid=score!==null&&score!==undefined&&Number.isFinite(Number(score));
 const val=valid?Math.max(0,Math.min(100,Math.round(Number(score)))):0;
 const r=46;
 const halfCirc=Math.PI*r;
 const dash=(val/100)*halfCirc;
 const color=safeHexColor(accent,'#014cd9');
 return `<svg width="132" height="80" viewBox="0 0 132 80" role="img" aria-label="${escapeHtml(label)} ${valid?val:'N/A'}">
  <path d="M 20 68 A 46 46 0 0 1 112 68" fill="none" stroke="#e4e4e7" stroke-width="10" stroke-linecap="round"/>
  ${valid?`<path d="M 20 68 A 46 46 0 0 1 112 68" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${dash.toFixed(2)} ${halfCirc.toFixed(2)}"/>`:''}
  <text x="66" y="60" text-anchor="middle" font-size="20" font-weight="700" fill="#18181b" font-family="system-ui,-apple-system,sans-serif">${valid?escapeHtml(val):'—'}</text>
  <text x="66" y="75" text-anchor="middle" font-size="10" fill="#64748b" font-family="system-ui,-apple-system,sans-serif">${escapeHtml(label)}</text>
 </svg>`;
}

function renderPositionDonutSvg(distribution){
 const items=Array.isArray(distribution)?distribution.filter(i=>Number(i.count||0)>0):[];
 const total=items.reduce((s,i)=>s+Number(i.count||0),0);
 const r=38;
 const circ=2*Math.PI*r;
 if(total<=0){
  return `<svg width="104" height="104" viewBox="0 0 104 104" role="img" aria-label="SERP distribution">
   <circle cx="52" cy="52" r="${r}" fill="none" stroke="#e4e4e7" stroke-width="14"/>
   <text x="52" y="56" text-anchor="middle" font-size="12" fill="#64748b">0 kw</text>
  </svg>`;
 }
 let acc=0;
 const segs=items.map(item=>{
  const count=Number(item.count||0);
  const segLen=(count/total)*circ;
  const segColor=safeHexColor(item.color,'#014cd9');
  const el=`<circle cx="52" cy="52" r="${r}" fill="none" stroke="${segColor}" stroke-width="14" stroke-dasharray="${segLen.toFixed(2)} ${(circ-segLen).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 52 52)"/>`;
  acc+=segLen;
  return el;
 }).join('');
 return `<svg width="104" height="104" viewBox="0 0 104 104" role="img" aria-label="SERP distribution">
  <circle cx="52" cy="52" r="${r}" fill="none" stroke="#f4f4f5" stroke-width="14"/>
  ${segs}
  <text x="52" y="56" text-anchor="middle" font-size="13" font-weight="700" fill="#18181b">${escapeHtml(compactNum(total))}</text>
 </svg>`;
}

function renderMultiSeriesTrendSvg(timeSeries,accent='#014cd9'){
 const pts=Array.isArray(timeSeries)?timeSeries.slice(-60):[];
 if(pts.length<2)return '';
 const w=540;
 const h=132;
 const padL=10;
 const padR=10;
 const padT=14;
 const padB=24;
 const plotW=w-padL-padR;
 const plotH=h-padT-padB;
 const maxImp=Math.max(1,...pts.map(p=>Number(p.impressions||0)));
 const maxClk=Math.max(1,...pts.map(p=>Number(p.clicks||0)));
 const step=plotW/Math.max(1,pts.length-1);
 const impCoords=pts.map((p,i)=>({
  x:padL+i*step,
  y:padT+plotH-(Math.max(0,Number(p.impressions||0))/maxImp)*plotH
 }));
 const clkCoords=pts.map((p,i)=>({
  x:padL+i*step,
  y:padT+plotH-(Math.max(0,Number(p.clicks||0))/maxClk)*plotH
 }));
 const impLine=impCoords.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
 const impArea=`${impLine} L${impCoords[impCoords.length-1].x.toFixed(1)},${(padT+plotH).toFixed(1)} L${impCoords[0].x.toFixed(1)},${(padT+plotH).toFixed(1)} Z`;
 const clkLine=clkCoords.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
 const startDate=escapeHtml(String(pts[0].date||'').slice(0,10));
 const endDate=escapeHtml(String(pts[pts.length-1].date||'').slice(0,10));
 const lineAccent=safeHexColor(accent,'#014cd9');
 return `<svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Organic impressions and clicks trend">
  <line x1="${padL}" y1="${padT+plotH}" x2="${w-padR}" y2="${padT+plotH}" stroke="#e4e4e7" stroke-width="1"/>
  <path d="${impArea}" fill="rgba(21,128,61,0.12)"/>
  <path d="${impLine}" fill="none" stroke="#15803d" stroke-width="2" stroke-linejoin="round"/>
  <path d="${clkLine}" fill="none" stroke="${lineAccent}" stroke-width="2" stroke-linejoin="round"/>
  <text x="${padL}" y="${h-6}" font-size="10" fill="#64748b">${startDate}</text>
  <text x="${w-padR}" y="${h-6}" text-anchor="end" font-size="10" fill="#64748b">${endDate}</text>
  <text x="${padL}" y="11" font-size="10" fill="#15803d">Peak Impr: ${escapeHtml(compactNum(maxImp))}</text>
  <text x="${w-padR}" y="11" text-anchor="end" font-size="10" fill="${lineAccent}">Peak Clicks: ${escapeHtml(compactNum(maxClk))}</text>
 </svg>`;
}

function renderStackedBarSvg(items,fallback='#014cd9'){
 const list=Array.isArray(items)?items.filter(i=>Number(i.count||0)>0):[];
 const total=list.reduce((s,i)=>s+Number(i.count||0),0);
 if(total<=0)return '';
 const segments=list.map(i=>{
  const pct=(Number(i.count||0)/total)*100;
  const bg=safeHexColor(i.color,fallback);
  return `<div style="width:${pct.toFixed(2)}%;background:${bg}"></div>`;
 }).join('');
 const legend=list.map(i=>{
  const bg=safeHexColor(i.color,fallback);
  const pct=Math.round((Number(i.count||0)/total)*100);
  return `<span><span class="dot" style="background:${bg}"></span>${escapeHtml(i.label)}: <strong>${escapeHtml(i.count)}</strong> (${pct}%)</span>`;
 }).join('');
 return `<div class="idx-bar">${segments}</div><div class="legend">${legend}</div>`;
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

export function renderExecutiveClientReport({
 overview,
 snapshot=null,
 architecture=null,
 trend=[],
 executive=null,
 backlinks=null,
 competitors=null,
 watchSummary=null,
 options={}
}={}){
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
 const accentColor=safeHexColor(options.accentColor,'#014cd9');
 const generatedDate=String(ov.createdAt||new Date().toISOString()).slice(0,10);

 const totalPages=Math.max(0,Number(slices.totalPages??ov.crawledPages??0));
 const nonIndexable=Math.max(0,Number(slices.nonIndexableCount??0));
 const canonicalised=Math.max(0,Number(slices.canonicalisedCount??0));
 const err4xx5xx=Math.max(0,Number(slices.status4xx??0)+Number(slices.status5xx??0));
 const indexable=Math.max(0,totalPages-nonIndexable);
 const indexablePct=totalPages>0?Math.round((indexable/totalPages)*100):0;

 const otherNonIdx=Math.max(0,nonIndexable-canonicalised-err4xx5xx);
 const pctOf=n=>totalPages>0?((n/totalPages)*100).toFixed(1):'0.0';

 const activeDom=executive?.activeDomain||null;
 const blRep=backlinks?.hasBacklinks&&backlinks?.report?backlinks.report:null;
 const cpRep=competitors?.hasCompetitors&&competitors?.report?competitors.report:null;
 const wsSum=watchSummary?.summary||null;

 let execStripHtml='';
 if(activeDom||blRep||cpRep){
  const seo=activeDom?.seo||{};
  const blSum=blRep?.summary||{};
  const cpSum=cpRep?.summary||{};
  execStripHtml=`<section class="section">
   <h2>Executive Search Intelligence</h2>
   <div class="grid-6">
    <div class="kpi"><span class="kpi-l">Organic Clicks</span><strong>${escapeHtml(compactNum(seo.organicClicks??0))}</strong></div>
    <div class="kpi"><span class="kpi-l">Impressions</span><strong>${escapeHtml(compactNum(seo.organicImpressions??0))}</strong></div>
    <div class="kpi"><span class="kpi-l">Visibility</span><strong>${escapeHtml(seo.visibilityScore??0)}%</strong></div>
    <div class="kpi"><span class="kpi-l">Tracked Keywords</span><strong>${escapeHtml(compactNum(seo.trackedKeywords??0))}</strong></div>
    <div class="kpi"><span class="kpi-l">Ref. Domains</span><strong>${escapeHtml(compactNum(blSum.referringDomains??seo.referringDomains??0))}</strong></div>
    <div class="kpi"><span class="kpi-l">Missing Gap KWs</span><strong>${escapeHtml(cpRep?compactNum(cpSum.missingCount??0):'—')}</strong></div>
   </div>
  </section>`;
 }

 let organicSectionHtml='';
 if(activeDom&&((activeDom.seo?.trackedKeywords||0)>0||(activeDom.timeSeries?.length||0)>1||(activeDom.topPages?.length||0)>0)){
  const posDist=Array.isArray(activeDom.positionDistribution)?activeDom.positionDistribution:[];
  const distRows=posDist.map(d=>`<div style="display:flex;justify-content:space-between;font-size:12px;margin:2px 0">
   <span><span class="dot" style="background:${safeHexColor(d.color,accentColor)}"></span>${escapeHtml(d.label)}</span>
   <span><strong>${escapeHtml(d.count)}</strong> (${escapeHtml(d.pct)}%)</span>
  </div>`).join('');
  const trendSvg=renderMultiSeriesTrendSvg(activeDom.timeSeries,accentColor);
  const topPages=(activeDom.topPages||[]).slice(0,8).map(p=>`<tr>
   <td>${linkCell(p.url)}</td>
   <td class="num">${escapeHtml(compactNum(p.clicks))}</td>
   <td class="num">${escapeHtml(compactNum(p.impressions))}</td>
  </tr>`).join('');
  organicSectionHtml=`<section class="section">
   <h2>Organic Search Visibility &amp; Rankings</h2>
   <div class="grid-2-asym">
    <div class="card">
     <div style="display:flex;align-items:center;justify-content:space-around;gap:12px;margin-bottom:10px">
      ${renderHalfGaugeSvg(activeDom.aiSearch?.score??scores.geo,'AI / GEO',accentColor)}
      ${renderPositionDonutSvg(posDist)}
     </div>
     ${distRows}
    </div>
    <div class="card">
     ${trendSvg?`<div style="margin-bottom:12px">${trendSvg}</div>`:''}
     ${topPages?`<table><thead><tr><th>Top Ranking Page</th><th class="num">Clicks</th><th class="num">Impressions</th></tr></thead><tbody>${topPages}</tbody></table>`:'<p class="meta">No top ranking page breakdown recorded yet.</p>'}
    </div>
   </div>
  </section>`;
 }

 let backlinksSectionHtml='';
 if(blRep){
  const bSum=blRep.summary||{};
  const ancBar=renderStackedBarSvg(blRep.anchorDistribution,accentColor);
  const brokenRows=(blRep.brokenBacklinks||[]).slice(0,10).map(b=>`<tr>
   <td>${escapeHtml(b.sourceDomain)}</td>
   <td class="num">${b.domainRating!==null&&b.domainRating!==undefined?escapeHtml(b.domainRating):'—'}</td>
   <td>${escapeHtml(b.anchor||'(empty)')}</td>
   <td>${linkCell(b.targetUrl)}</td>
   <td class="num"><span class="pill pill-error">${escapeHtml(b.crawlStatus||404)}</span></td>
   <td>${escapeHtml(String(b.rel||'dofollow').toUpperCase())}</td>
  </tr>`).join('');
  backlinksSectionHtml=`<section class="section">
   <h2>Backlinks &amp; Link Reclamation</h2>
   <div class="grid-4" style="margin-bottom:12px">
    <div class="kpi"><span class="kpi-l">Referring Domains</span><strong>${escapeHtml(compactNum(bSum.referringDomains??0))}</strong></div>
    <div class="kpi"><span class="kpi-l">Total Backlinks</span><strong>${escapeHtml(compactNum(bSum.totalBacklinks??0))}</strong></div>
    <div class="kpi"><span class="kpi-l">Broken 404 Targets</span><strong>${escapeHtml(bSum.brokenBacklinkCount??0)}</strong></div>
    <div class="kpi"><span class="kpi-l">Dofollow Share</span><strong>${escapeHtml(bSum.dofollowPct??0)}%</strong></div>
   </div>
   ${ancBar?`<div class="card" style="margin-bottom:12px"><div class="kpi-l" style="margin-bottom:4px">Anchor Text Distribution</div>${ancBar}</div>`:''}
   ${brokenRows?`<div class="card"><table><thead><tr><th>Source Domain</th><th class="num">DR</th><th>Anchor</th><th>Broken Target URL</th><th class="num">Status</th><th>Rel</th></tr></thead><tbody>${brokenRows}</tbody></table></div>`:''}
  </section>`;
 }

 let competitorsSectionHtml='';
 if(cpRep){
  const gapBar=renderStackedBarSvg(cpRep.charts?.gapBreakdown,accentColor);
  const domRows=(cpRep.domainComparison||[]).map(d=>`<tr>
   <td><strong>${escapeHtml(d.isTarget?`${d.host} (Client)`:d.host)}</strong></td>
   <td class="num">${d.healthScore!==null&&d.healthScore!==undefined?escapeHtml(d.healthScore):'—'}</td>
   <td class="num">${d.geoScore!==null&&d.geoScore!==undefined?escapeHtml(d.geoScore):'—'}</td>
   <td class="num">${escapeHtml(compactNum(d.rankedKeywords))}</td>
   <td class="num">${escapeHtml(compactNum(d.top3Count))}</td>
   <td class="num">${escapeHtml(d.overlapPct??0)}%</td>
  </tr>`).join('');
  const oppRowsGap=(cpRep.keywords||[]).filter(k=>k.bucket==='missing'||k.bucket==='weak'||k.bucket==='untapped').slice(0,10).map(k=>{
   const pillCls=k.bucket==='missing'?'pill-error':(k.bucket==='weak'?'pill-warning':'pill-info');
   return `<tr>
    <td><strong>${escapeHtml(k.keyword)}</strong></td>
    <td><span class="pill ${pillCls}">${escapeHtml(String(k.bucket).toUpperCase())}</span></td>
    <td class="num">${escapeHtml(compactNum(k.volume))}</td>
    <td class="num">${k.ourPosition!==null?`#${escapeHtml(k.ourPosition)}`:'—'}</td>
    <td class="num">${k.bestCompPosition!==null?`#${escapeHtml(k.bestCompPosition)}`:'—'}</td>
    <td class="num">${escapeHtml(k.priority)}</td>
   </tr>`;
  }).join('');
  competitorsSectionHtml=`<section class="section">
   <h2>Competitor Gap &amp; Domain Benchmarking</h2>
   ${gapBar?`<div class="card" style="margin-bottom:12px"><div class="kpi-l" style="margin-bottom:4px">Keyword Gap Breakdown</div>${gapBar}</div>`:''}
   ${domRows?`<div class="card" style="margin-bottom:12px"><table><thead><tr><th>Domain</th><th class="num">Health</th><th class="num">AI / GEO</th><th class="num">Keywords</th><th class="num">Top 3</th><th class="num">Overlap</th></tr></thead><tbody>${domRows}</tbody></table></div>`:''}
   ${oppRowsGap?`<div class="card"><table><thead><tr><th>Priority Opportunity</th><th>Gap</th><th class="num">Volume</th><th class="num">Our Pos</th><th class="num">Best Rival</th><th class="num">Priority</th></tr></thead><tbody>${oppRowsGap}</tbody></table></div>`:''}
  </section>`;
 }

 let watchSectionHtml='';
 if(wsSum&&wsSum.monitorCount>0){
  const evRows=(watchSummary.recentEvents||[]).slice(0,10).map(ev=>{
   const sevCls=ev.severity==='error'?'pill-error':(ev.severity==='warning'?'pill-warning':'pill-info');
   return `<tr>
    <td><span class="pill ${sevCls}">${escapeHtml(String(ev.severity||'info').toUpperCase())}</span></td>
    <td><code>${escapeHtml(ev.type)}</code></td>
    <td>${linkCell(ev.url)}</td>
    <td>${escapeHtml(ev.before)} -&gt; ${escapeHtml(ev.after)}</td>
    <td class="num">${escapeHtml(String(ev.checkedAt||'').slice(0,10))}</td>
   </tr>`;
  }).join('');
  watchSectionHtml=`<section class="section">
   <h2>24/7 Watch Monitoring &amp; Change Log</h2>
   <div class="grid-4" style="margin-bottom:12px">
    <div class="kpi"><span class="kpi-l">Monitors</span><strong>${escapeHtml(wsSum.monitorCount)}</strong></div>
    <div class="kpi"><span class="kpi-l">Pass Rate</span><strong>${escapeHtml(wsSum.passRatePct)}%</strong></div>
    <div class="kpi"><span class="kpi-l">Alerting</span><strong>${escapeHtml(wsSum.alertMonitors)}</strong></div>
    <div class="kpi"><span class="kpi-l">Changes Logged</span><strong>${escapeHtml(wsSum.totalChanges)}</strong></div>
   </div>
   ${evRows?`<div class="card"><table><thead><tr><th>Severity</th><th>Change</th><th>URL</th><th>Diff</th><th class="num">Date</th></tr></thead><tbody>${evRows}</tbody></table></div>`:''}
  </section>`;
 }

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
:root{--bg:#f8f8f6;--panel:#ffffff;--ink:#18181b;--muted:#64748b;--border:#e4e4e7;--accent:${accentColor}}
*{box-sizing:border-box}
body{margin:0;padding:28px 20px;background:var(--bg);color:var(--ink);font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.wrap{max-width:1020px;margin:0 auto}
.header{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;padding-bottom:18px;border-bottom:3px solid var(--accent);margin-bottom:22px;flex-wrap:wrap}
.eyebrow{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:var(--accent)}
h1{margin:4px 0 6px;font-size:26px;letter-spacing:-0.02em;line-height:1.15}
h2{margin:0 0 10px;font-size:14px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#3f3f46}
.meta{font-size:12.5px;color:var(--muted)}
.hero{display:grid;grid-template-columns:130px 1fr;gap:20px;align-items:center;background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:18px;margin-bottom:20px}
.score-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.grid-6{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px}
.grid-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.grid-4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.grid-2-asym{display:grid;grid-template-columns:280px 1fr;gap:12px}
.kpi{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:10px 12px}
.kpi-l{display:block;font-size:10.5px;color:var(--muted);text-transform:uppercase;letter-spacing:0.04em}
.kpi strong{display:block;margin-top:4px;font-size:18px;font-variant-numeric:tabular-nums}
.section{margin-bottom:24px;break-inside:avoid}
.card{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:14px 16px;overflow-x:auto}
.idx-bar{display:flex;height:14px;border-radius:999px;overflow:hidden;background:#e4e4e7;margin:8px 0 10px}
.idx-seg-ok{background:#15803d}
.idx-seg-canon{background:#d97706}
.idx-seg-other{background:#71717a}
.idx-seg-err{background:#dc2626}
.legend{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--muted)}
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
a{color:var(--accent);text-underline-offset:3px}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;white-space:nowrap}
.footer{margin-top:28px;padding-top:14px;border-top:1px solid var(--border);font-size:12px;color:var(--muted);display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}
@media (max-width:860px){.hero,.grid-2-asym{grid-template-columns:1fr}.score-grid,.grid-6{grid-template-columns:repeat(2,1fr)}.grid-3,.grid-4{grid-template-columns:1fr 1fr}}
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

 ${execStripHtml}
 ${organicSectionHtml}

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
 ${backlinksSectionHtml}
 ${competitorsSectionHtml}
 ${watchSectionHtml}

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
