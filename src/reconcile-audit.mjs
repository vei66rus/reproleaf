import {z} from 'zod';
import {extractSitemapEntries} from './live-crawler.mjs';
import {analyzeInternalLinkEquity} from './link-equity.mjs';

export const reconcileInputSchema=z.object({
 crawl:z.object({
  summary:z.object({}).passthrough().optional(),
  pages:z.array(z.object({}).passthrough()),
  linkEquity:z.object({}).passthrough().optional()
 }).passthrough(),
 sitemapUrls:z.array(z.string().min(1).max(2048)).max(100000).optional(),
 sitemapXml:z.string().max(10485760).optional(),
 gscRows:z.array(z.object({
  url:z.string().min(1).max(2048),
  clicks:z.number().nonnegative().default(0),
  impressions:z.number().nonnegative().default(0)
 }).passthrough()).max(100000).optional(),
 gscCsv:z.string().max(10485760).optional(),
 logHits:z.array(z.object({
  url:z.string().min(1).max(2048),
  hits:z.number().int().nonnegative().default(1),
  status:z.number().int().min(0).max(599).optional()
 }).passthrough()).max(200000).optional(),
 logText:z.string().max(10485760).optional()
}).strict();

function normalizeUrlKey(raw,fallbackOrigin=null){
 try{
  const trimmed=String(raw||'').trim();
  if(!trimmed)return null;
  const u=trimmed.startsWith('/')&&fallbackOrigin?new URL(trimmed,fallbackOrigin):new URL(trimmed);
  if(u.protocol!=='http:'&&u.protocol!=='https:')return null;
  u.hash='';
  if(u.pathname.length>1&&u.pathname.endsWith('/'))u.pathname=u.pathname.slice(0,-1);
  return u.href;
 }catch{
  return null;
 }
}

function splitCsvLine(line,delimiter){
 const cells=[];
 let curr='';
 let inQuotes=false;
 for(let i=0;i<line.length;i+=1){
  const ch=line[i];
  if(inQuotes){
   if(ch==='"'&&line[i+1]==='"'){curr+='"';i+=1;}
   else if(ch==='"')inQuotes=false;
   else curr+=ch;
  }else if(ch==='"'){
   inQuotes=true;
  }else if(ch===delimiter){
   cells.push(curr.trim());
   curr='';
  }else{
   curr+=ch;
  }
 }
 cells.push(curr.trim());
 return cells;
}

export function parseGscCsv(csvText,fallbackOrigin=null){
 const cleaned=String(csvText||'').replace(/^\uFEFF/,'').trim();
 if(!cleaned)return [];
 const lines=cleaned.split(/\r?\n/).filter(l=>l.trim().length>0);
 if(lines.length<2)return [];
 const delimiter=lines[0].includes(';')&&!lines[0].includes(',')?';':',';
 const headers=splitCsvLine(lines[0],delimiter).map(h=>h.toLowerCase());
 const urlIdx=headers.findIndex(h=>['top pages','page','url','landing page','страница'].includes(h));
 const clicksIdx=headers.findIndex(h=>['clicks','клики'].includes(h));
 const impIdx=headers.findIndex(h=>['impressions','показы'].includes(h));
 if(urlIdx===-1)return [];

 const rows=[];
 for(let i=1;i<lines.length;i+=1){
  const cols=splitCsvLine(lines[i],delimiter);
  const normUrl=normalizeUrlKey(cols[urlIdx],fallbackOrigin);
  if(!normUrl)continue;
  const clicks=clicksIdx>=0?(Number(cols[clicksIdx])||0):0;
  const impressions=impIdx>=0?(Number(cols[impIdx])||0):0;
  rows.push({url:normUrl,clicks,impressions});
 }
 return rows;
}

const botUaRe=/Googlebot|Bingbot|Yandex|OAI-SearchBot|GPTBot|PerplexityBot|ClaudeBot/i;
const clfReqRe=/"(?:GET|HEAD)\s+([^\s"]+)\s+HTTP\/[\d.]+"\s+(\d{3})/i;

export function parseBotLogText(logText,fallbackOrigin=null){
 const hitsByUrl=new Map();
 for(const rawLine of String(logText||'').split(/\r?\n/)){
  if(!rawLine||!botUaRe.test(rawLine))continue;
  const m=rawLine.match(clfReqRe);
  if(!m)continue;
  const normUrl=normalizeUrlKey(m[1],fallbackOrigin);
  if(!normUrl)continue;
  const status=Number(m[2])||0;
  if(!hitsByUrl.has(normUrl))hitsByUrl.set(normUrl,{url:normUrl,hits:0,errorHits:0});
  const rec=hitsByUrl.get(normUrl);
  rec.hits+=1;
  if(status>=400)rec.errorHits+=1;
 }
 return [...hitsByUrl.values()];
}

export function reconcileSeoSources(rawInput){
 const input=reconcileInputSchema.parse(rawInput);
 const origin=normalizeUrlKey(input.crawl.summary?.origin)?.replace(/\/$/,'')||(()=>{
  try{return new URL(input.crawl.pages[0]?.url||'').origin;}catch{return null;}
 })();

 let equityNodes=input.crawl.linkEquity?.nodes;
 if(!Array.isArray(equityNodes)&&input.crawl.pages.length>0){
  const startUrl=input.crawl.summary?.startUrl||input.crawl.pages[0]?.url;
  try{
   equityNodes=analyzeInternalLinkEquity({startUrl,pages:input.crawl.pages}).nodes;
  }catch{
   equityNodes=[];
  }
 }
 const inDegreeMap=new Map((equityNodes||[]).map(n=>[normalizeUrlKey(n.url,origin),Number(n.inDegree??0)]));

 const crawlMap=new Map();
 for(const p of input.crawl.pages){
  const norm=normalizeUrlKey(p.url,origin);
  if(!norm)continue;
  const status=Number(p.status??0);
  const isNoindex=/\b(?:noindex|none)\b/i.test(`${p.robotsMeta||''} ${p.xRobotsTag||''}`);
  const depth=Number(p.depth??0);
  const inDegree=inDegreeMap.has(norm)?inDegreeMap.get(norm):(Number(p.inDegree??0));
  crawlMap.set(norm,{url:norm,status,isNoindex,depth,inDegree});
 }

 const hasSitemapSource=Boolean(input.sitemapUrls||input.sitemapXml);
 const sitemapSet=new Set();
 for(const u of input.sitemapUrls||[]){
  const norm=normalizeUrlKey(u,origin);
  if(norm)sitemapSet.add(norm);
 }
 if(input.sitemapXml){
  for(const u of extractSitemapEntries(input.sitemapXml).urls){
   const norm=normalizeUrlKey(u,origin);
   if(norm)sitemapSet.add(norm);
  }
 }

 const sitemapNot2xx=[];
 const sitemapOrphans=[];
 const indexableNotInSitemap=[];

 if(hasSitemapSource){
  for(const sUrl of sitemapSet){
   const crawled=crawlMap.get(sUrl);
   if(!crawled){
    sitemapOrphans.push({url:sUrl});
   }else if(crawled.status<200||crawled.status>=300||crawled.isNoindex){
    sitemapNot2xx.push({url:sUrl,status:crawled.status,isNoindex:crawled.isNoindex});
   }
  }
  for(const [cUrl,page] of crawlMap.entries()){
   if(page.status>=200&&page.status<300&&!page.isNoindex&&!sitemapSet.has(cUrl)){
    indexableNotInSitemap.push({url:cUrl});
   }
  }
 }

 const gscMap=new Map();
 const addGsc=row=>{
  const norm=normalizeUrlKey(row.url,origin);
  if(!norm)return;
  const prev=gscMap.get(norm)||{url:norm,clicks:0,impressions:0};
  prev.clicks+=Number(row.clicks||0);
  prev.impressions+=Number(row.impressions||0);
  gscMap.set(norm,prev);
 };
 for(const r of input.gscRows||[])addGsc(r);
 if(input.gscCsv){
  for(const r of parseGscCsv(input.gscCsv,origin))addGsc(r);
 }

 const gscNonIndexable=[];
 for(const [gUrl,metrics] of gscMap.entries()){
  const crawled=crawlMap.get(gUrl);
  if(!crawled)continue;
  if(crawled.status<200||crawled.status>=300||crawled.isNoindex){
   gscNonIndexable.push({
    url:gUrl,
    status:crawled.status,
    isNoindex:crawled.isNoindex,
    clicks:metrics.clicks,
    impressions:metrics.impressions
   });
  }
 }

 const logMap=new Map();
 const addLog=row=>{
  const norm=normalizeUrlKey(row.url,origin);
  if(!norm)return;
  const prev=logMap.get(norm)||{url:norm,hits:0};
  prev.hits+=Number(row.hits||0);
  logMap.set(norm,prev);
 };
 for(const h of input.logHits||[])addLog(h);
 if(input.logText){
  for(const h of parseBotLogText(input.logText,origin))addLog(h);
 }

 let totalBotHits=0;
 let wasteBotHits=0;
 const botBudgetWaste=[];
 for(const [lUrl,metrics] of logMap.entries()){
  totalBotHits+=metrics.hits;
  const crawled=crawlMap.get(lUrl);
  if(!crawled)continue;
  const isErrorOrNoindex=crawled.status<200||crawled.status>=300||crawled.isNoindex;
  const isOrphan=crawled.inDegree===0&&crawled.depth>0;
  if(isErrorOrNoindex||isOrphan){
   wasteBotHits+=metrics.hits;
   botBudgetWaste.push({
    url:lUrl,
    hits:metrics.hits,
    status:crawled.status,
    isNoindex:crawled.isNoindex,
    isOrphan
   });
  }
 }
 botBudgetWaste.sort((a,b)=>b.hits-a.hits);

 const findings=[];
 for(const item of sitemapNot2xx){
  findings.push({
   code:'RECONCILE_SITEMAP_NON_2XX',
   severity:'error',
   url:item.url,
   message:`URL in XML Sitemap returned HTTP ${item.status}${item.isNoindex?' (noindex)':''}.`,
   recommendation:'Remove non-2xx and noindex URLs from XML sitemaps.'
  });
 }
 for(const item of sitemapOrphans){
  findings.push({
   code:'RECONCILE_SITEMAP_NOT_CRAWLED',
   severity:'warning',
   url:item.url,
   message:`URL listed in XML Sitemap was not reached in the internal link crawl.`,
   recommendation:'Add internal links to this sitemap URL or verify robots/depth rules.'
  });
 }
 for(const item of indexableNotInSitemap){
  findings.push({
   code:'RECONCILE_INDEXABLE_NOT_IN_SITEMAP',
   severity:'info',
   url:item.url,
   message:`Indexable 2xx page is missing from XML Sitemap.`,
   recommendation:'Include canonical indexable pages in the XML sitemap.'
  });
 }
 for(const item of gscNonIndexable){
  findings.push({
   code:'RECONCILE_GSC_NON_INDEXABLE',
   severity:'error',
   url:item.url,
   message:`Page receiving GSC search traffic (${item.impressions} impressions, ${item.clicks} clicks) is HTTP ${item.status}${item.isNoindex?' + noindex':''}.`,
   recommendation:'Restore HTTP 200 / indexability or 301 redirect to the canonical equivalent.'
  });
 }
 for(const item of botBudgetWaste){
  const reason=item.isOrphan?'orphan page (0 inlinks)':`HTTP ${item.status}${item.isNoindex?' + noindex':''}`;
  findings.push({
   code:'RECONCILE_BOT_BUDGET_WASTE',
   severity:'warning',
   url:item.url,
   message:`Bot logs show ${item.hits} crawl hit(s) spent on ${reason}.`,
   recommendation:'Fix or block wasted URLs and link legitimate orphan pages internally.'
  });
 }

 const errors=findings.filter(f=>f.severity==='error').length;
 const warnings=findings.filter(f=>f.severity==='warning').length;
 const wasteSharePct=totalBotHits>0?Math.round((wasteBotHits/totalBotHits)*100):0;

 return {
  ok:errors===0,
  summary:{
   crawledCount:crawlMap.size,
   sitemapCount:sitemapSet.size,
   gscUrlCount:gscMap.size,
   logUrlCount:logMap.size,
   totalBotHits,
   wasteBotHits,
   wasteSharePct,
   sitemapNot2xxCount:sitemapNot2xx.length,
   sitemapOrphansCount:sitemapOrphans.length,
   indexableNotInSitemapCount:indexableNotInSitemap.length,
   gscNonIndexableCount:gscNonIndexable.length,
   botBudgetWasteCount:botBudgetWaste.length,
   errors,
   warnings
  },
  sitemapNot2xx,
  sitemapOrphans,
  indexableNotInSitemap,
  gscNonIndexable,
  botBudgetWaste,
  findings
 };
}
