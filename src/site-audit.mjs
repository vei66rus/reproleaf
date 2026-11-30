import {z} from 'zod';
import {crawlSite} from './live-crawler.mjs';
import {safeFetchPage} from './network-guard.mjs';
import {analyzeInternalLinkEquity} from './link-equity.mjs';
import {auditAiCrawlerAccess} from './ai-crawler-audit.mjs';
import {auditLlmsTxt} from './llms-txt.mjs';
import {auditJsonLd} from './schema-audit.mjs';
import {auditOutboundLinks} from './outlinks-audit.mjs';
import {auditFieldCwv} from './psi-connector.mjs';
import {extractionRulesArraySchema} from './custom-extraction.mjs';
import {version} from './version.mjs';

export const siteAuditSchema=z.object({
 startUrl:z.string().url().max(2048),
 allowNetwork:z.literal(true),
 maxPages:z.number().int().min(1).max(25000).default(100),
 maxDepth:z.number().int().min(0).max(10).default(3),
 concurrency:z.number().int().min(1).max(12).default(4),
 crawlDelayMs:z.number().int().min(0).max(10000).default(100),
 respectRobots:z.boolean().default(true),
 followSitemaps:z.boolean().default(true),
 retainHtml:z.boolean().optional(),
 extractors:extractionRulesArraySchema.optional(),
 checkOutlinks:z.boolean().default(false),
 maxOutlinks:z.number().int().min(1).max(5000).default(200),
 renderJs:z.boolean().default(false),
 maxRenderPages:z.number().int().min(1).max(50).default(10),
 includePsi:z.boolean().default(false),
 psiStrategy:z.enum(['mobile','desktop']).default('mobile'),
 psiApiKey:z.string().min(1).max(256).optional(),
 cruxApiKey:z.string().min(1).max(256).optional(),
 timeoutMs:z.number().int().min(500).max(30000).default(15000),
 userAgent:z.string().min(1).max(120).default('ReproleafBot/1.0 (+https://github.com/vei66rus/reproleaf)')
}).strict();

function looksLikeHtml(text){
 return /^\s*(?:<!doctype\s+html|<html\b)/i.test(String(text||''));
}

function clampScore(value){
 return Math.max(0,Math.min(100,Math.round(value)));
}

function severityRank(severity){
 if(severity==='error')return 0;
 if(severity==='warning')return 1;
 return 2;
}

export function buildSiteAuditReport({crawl,robotsTxt='',llmsTxt='',llmsStatus=null,llmsContentType='',homepageHtml=null,outlinks=null,fieldMetrics=null}){
 const safeCrawl=crawl||{};
 const summary=safeCrawl.summary||{};
 const pages=Array.isArray(safeCrawl.pages)?safeCrawl.pages:[];
 const startUrl=summary.startUrl||(pages[0]?.url)||'';
 const origin=summary.origin||(startUrl?new URL(startUrl).origin:'');

 const linkEquity=pages.length>0
  ?analyzeInternalLinkEquity({startUrl:startUrl||pages[0].url,pages})
  :{ok:true,summary:{totalNodes:0,seedUrl:startUrl,reachableCount:0,orphanCount:0,deadEndCount:0,deepPageCount:0,maxClickDepth:0},nodes:[],orphanPages:[],deadEndPages:[],deepPages:[],topByPageRank:[],topByCheiRank:[]};

 const seedPage=pages.find(p=>p.url===startUrl)||pages[0]||null;
 const rawHomeHtml=typeof homepageHtml==='string'?homepageHtml:(typeof seedPage?.html==='string'?seedPage.html:'');
 const boundedHomeHtml=rawHomeHtml?rawHomeHtml.slice(0,1048576):undefined;
 const boundedRobots=robotsTxt?String(robotsTxt).slice(0,524288):undefined;

 const aiCrawler=startUrl||boundedRobots||boundedHomeHtml!==undefined
  ?auditAiCrawlerAccess({
   ...(startUrl?{url:startUrl}:{}),
   ...(boundedRobots?{robotsTxt:boundedRobots}:{}),
   ...(boundedHomeHtml!==undefined?{html:boundedHomeHtml}:{})
  })
  :{ok:true,path:'/',summary:{errors:0,warnings:0,botsAllowed:0,botsBlocked:0,visibleWordsNoJs:null},bots:[],htmlSignals:{visibleWordsNoJs:null,metaDirectives:[]},findings:[]};

 let llmsResult={
  present:false,
  valid:false,
  soft404:false,
  status:llmsStatus,
  contentType:llmsContentType||'',
  title:null,
  linkCount:0,
  findings:[]
 };

 const normalizedLlmsContentType=String(llmsContentType||'').split(';')[0].trim().toLowerCase();
 const llmsText=typeof llmsTxt==='string'?llmsTxt.slice(0,524288):'';
 if(llmsStatus===null||llmsStatus>=400||!llmsText.trim()){
  if(llmsText.trim()&&llmsStatus===null){
   const audited=auditLlmsTxt({content:llmsText,...(startUrl?{siteUrl:startUrl}:{})});
   llmsResult={
    present:true,
    valid:audited.ok,
    soft404:false,
    status:200,
    contentType:normalizedLlmsContentType||'text/plain',
    title:audited.title||null,
    linkCount:audited.summary?.totalLinks??audited.links?.length??0,
    findings:audited.findings||[]
   };
  }else{
   llmsResult.findings=[{
    code:'LLMS_TXT_MISSING',
    severity:'warning',
    url:origin?`${origin}/llms.txt`:'/llms.txt',
    message:'No valid /llms.txt file detected at site root.',
    recommendation:'Publish a concise /llms.txt index listing key documentation and canonical landing URLs.'
   }];
  }
 }else if(normalizedLlmsContentType.includes('html')||looksLikeHtml(llmsText)){
  llmsResult={
   present:false,
   valid:false,
   soft404:true,
   status:llmsStatus,
   contentType:normalizedLlmsContentType,
   title:null,
   linkCount:0,
   findings:[{
    code:'LLMS_TXT_HTML_FALLBACK',
    severity:'error',
    url:origin?`${origin}/llms.txt`:'/llms.txt',
    message:'/llms.txt returned an HTML document instead of Markdown text (SPA soft-404 fallback).',
    recommendation:'Serve plain text/markdown with HTTP 200 at /llms.txt or return HTTP 404 for unknown paths.'
   }]
  };
 }else{
  const audited=auditLlmsTxt({content:llmsText,...(startUrl?{siteUrl:startUrl}:{})});
  llmsResult={
   present:true,
   valid:audited.ok,
   soft404:false,
   status:llmsStatus,
   contentType:normalizedLlmsContentType,
   title:audited.title||null,
   linkCount:audited.summary?.totalLinks??audited.links?.length??0,
   findings:audited.findings||[]
  };
 }

 let schemaSummary={checked:false,hasJsonLd:false,errors:0,warnings:0,entities:0,findings:[]};
 if(boundedHomeHtml&&boundedHomeHtml.length>0){
  try{
   const schemaAudit=auditJsonLd({html:boundedHomeHtml,...(startUrl?{url:startUrl}:{})});
   const entityCount=schemaAudit.summary?.entities??0;
   schemaSummary={
    checked:true,
    hasJsonLd:entityCount>0,
    errors:schemaAudit.summary?.errors??0,
    warnings:schemaAudit.summary?.warnings??0,
    entities:entityCount,
    findings:(schemaAudit.findings||[]).map(f=>({...f,url:startUrl}))
   };
  }catch{
   schemaSummary={checked:false,hasJsonLd:false,errors:0,warnings:0,entities:0,findings:[]};
  }
 }

 const profileSummary=safeCrawl.profile?.summary||{};
 const anomaliesSummary=safeCrawl.anomalies?.summary||{};

 let technicalScore=100;
 const status4xx=(summary.statusCounts?.['4xx']||0);
 const status5xx=(summary.statusCounts?.['5xx']||0);
 technicalScore-=Math.min(35,status5xx*15+status4xx*6);
 technicalScore-=Math.min(20,(profileSummary.brokenInternalLinkCount||0)*5);
 technicalScore-=Math.min(15,(profileSummary.canonicalIssueCount||0)*4);
 const duplicateGroups=(anomaliesSummary.duplicateTitleGroups||0)+(anomaliesSummary.duplicateDescriptionGroups||0)+(anomaliesSummary.duplicateH1Groups||0);
 technicalScore-=Math.min(15,duplicateGroups*4);
 technicalScore-=Math.min(10,(anomaliesSummary.thinContentCount||0)*3);
 technicalScore-=Math.min(10,(linkEquity.summary?.orphanCount||0)*3);
 const outlinkBroken=(outlinks?.summary?.broken4xxCount||0)+(outlinks?.summary?.networkErrorCount||0)+(outlinks?.summary?.redirectErrorCount||0);
 technicalScore-=Math.min(10,outlinkBroken*2);
 if((profileSummary.avgTtfbMs||0)>800)technicalScore-=8;
 technicalScore=clampScore(technicalScore);

 const searchBotBlocked=(aiCrawler.bots||[]).filter(b=>b.role==='search'&&b.status==='blocked');
 let geoScore=100;
 if(llmsResult.soft404)geoScore-=35;
 else if(!llmsResult.present)geoScore-=25;
 else if(!llmsResult.valid)geoScore-=15;
 geoScore-=Math.min(35,searchBotBlocked.length*15);
 if(aiCrawler.summary?.visibleWordsNoJs!==null&&aiCrawler.summary.visibleWordsNoJs<80)geoScore-=20;
 if(schemaSummary.checked&&!schemaSummary.hasJsonLd)geoScore-=15;
 if((aiCrawler.findings||[]).some(f=>f.code==='AI_META_CITATION_RESTRICTED'))geoScore-=10;
 geoScore=clampScore(geoScore);

 const overall=clampScore(technicalScore*0.6+geoScore*0.4);

 const rawIssues=[
  ...(safeCrawl.profile?.findings||[]).map(f=>({...f,source:'crawl-profile'})),
  ...(safeCrawl.anomalies?.findings||[]).map(f=>({...f,source:'crawl-anomalies'})),
  ...(safeCrawl.nearDuplicates?.findings||[]).map(f=>({...f,source:'near-duplicates'})),
  ...(safeCrawl.renderDiff?.findings||[]).map(f=>({...f,source:'render-diff'})),
  ...(outlinks?.findings||[]).map(f=>({...f,source:'outlinks'})),
  ...(fieldMetrics?.findings||[]).map(f=>({...f,url:f.url||startUrl,source:'crux-psi'})),
  ...(aiCrawler.findings||[]).map(f=>({...f,url:f.url||startUrl,source:'ai-crawler'})),
  ...(llmsResult.findings||[]).map(f=>({...f,url:f.url||(origin?`${origin}/llms.txt`:'/llms.txt'),source:'llms-txt'})),
  ...(schemaSummary.findings||[]).map(f=>({...f,source:'json-ld'})),
  ...(linkEquity.orphanPages||[]).slice(0,10).map(o=>({
   code:'ORPHAN_PAGE',
   severity:'warning',
   url:o.url,
   message:`Orphan page "${o.url}" has 0 internal incoming links in the crawl graph.`,
   recommendation:'Add contextual internal links to this page from relevant hubs or parent articles.',
   source:'link-equity'
  }))
 ];

 const topIssues=[...rawIssues]
  .sort((a,b)=>severityRank(a.severity)-severityRank(b.severity))
  .slice(0,30);

 const pageRankByUrl=new Map((linkEquity.nodes||[]).map(n=>[n.url,n]));
 const enrichedPages=pages.map(p=>{
  const node=pageRankByUrl.get(p.url);
  return node?{...p,pageRank:node.pageRank,inDegree:node.inDegree,outDegree:node.outDegree}:p;
 });

 return {
  ...safeCrawl,
  ok:(safeCrawl.ok??true)&&(!outlinks||outlinks.ok),
  pages:enrichedPages,
  linkEquity,
  ...(outlinks?{outlinks}:{}),
  ...(fieldMetrics?{fieldMetrics}:{}),
  audit:{
   version,
   origin,
   startUrl,
   scores:{
    overall,
    technical:technicalScore,
    geo:geoScore
   },
   ...(fieldMetrics?{fieldMetrics}:{}),
   geo:{
    aiCrawler:{
     botsAllowed:aiCrawler.summary?.botsAllowed??0,
     botsBlocked:aiCrawler.summary?.botsBlocked??0,
     blockedSearchBots:searchBotBlocked.map(b=>b.agent),
     visibleWordsNoJs:aiCrawler.summary?.visibleWordsNoJs??null,
     bots:aiCrawler.bots||[]
    },
    llmsTxt:{
     present:llmsResult.present,
     valid:llmsResult.valid,
     soft404:llmsResult.soft404,
     status:llmsResult.status,
     title:llmsResult.title,
     linkCount:llmsResult.linkCount
    },
    schema:{
     checked:schemaSummary.checked,
     hasJsonLd:schemaSummary.hasJsonLd,
     entities:schemaSummary.entities,
     errors:schemaSummary.errors,
     warnings:schemaSummary.warnings
    }
   },
   linkEquity:{
    summary:linkEquity.summary,
    topPages:(linkEquity.topByPageRank||[]).slice(0,10),
    orphans:(linkEquity.orphanPages||[]).slice(0,20)
   },
   ...(outlinks?{outlinks:outlinks.summary}:{}),
   ...(safeCrawl.nearDuplicates?.summary?{nearDuplicates:safeCrawl.nearDuplicates.summary}:{}),
   topIssues
  }
 };
}

export async function runSiteAudit(rawInput,runtime={}){
 const input=siteAuditSchema.parse(rawInput);
 const crawl=await crawlSite({
  startUrl:input.startUrl,
  allowNetwork:true,
  maxPages:input.maxPages,
  maxDepth:input.maxDepth,
  maxBytesPerPage:2097152,
  concurrency:input.concurrency,
  crawlDelayMs:input.crawlDelayMs,
  respectRobots:input.respectRobots,
  followSitemaps:input.followSitemaps,
  ...(input.retainHtml!==undefined?{retainHtml:input.retainHtml}:{}),
  ...(input.extractors?.length?{extractors:input.extractors}:{}),
  renderJs:input.renderJs,
  maxRenderPages:input.maxRenderPages,
  timeoutMs:input.timeoutMs,
  userAgent:input.userAgent
 },runtime);

 const origin=crawl.summary?.origin||new URL(input.startUrl).origin;
 const fetchOpts={
  fetchImpl:runtime.fetchImpl,
  lookupAll:runtime.lookupAll,
  requireOrigin:origin,
  timeoutMs:Math.min(10000,input.timeoutMs),
  maxBytes:524288,
  maxRedirects:3,
  headers:{'user-agent':input.userAgent}
 };

 let robotsTxt='';
 try{
  const robRes=await safeFetchPage(`${origin}/robots.txt`,fetchOpts);
  if(robRes.status>=200&&robRes.status<300&&!looksLikeHtml(robRes.text)){
   robotsTxt=robRes.text||'';
  }
 }catch{}

 let llmsTxt='';
 let llmsStatus=null;
 let llmsContentType='';
 try{
  const llmsRes=await safeFetchPage(`${origin}/llms.txt`,fetchOpts);
  llmsStatus=llmsRes.status;
  llmsContentType=llmsRes.contentType||'';
  llmsTxt=llmsRes.text||'';
 }catch{}

 let outlinks=null;
 if(input.checkOutlinks){
  outlinks=await auditOutboundLinks({
   allowNetwork:true,
   pages:crawl.pages,
   maxUniqueUrls:input.maxOutlinks,
   concurrency:input.concurrency,
   timeoutMs:Math.min(10000,input.timeoutMs),
   userAgent:input.userAgent
  },runtime);
 }

 let fieldMetrics=null;
 if(input.includePsi){
  const matchedRender=crawl.renderDiff?.pages?.find(p=>p.url===input.startUrl||p.url===crawl.summary?.startUrl)||crawl.renderDiff?.pages?.[0]||null;
  const playwrightRender=matchedRender
   ?{
    lcpMs:matchedRender.telemetry?.lcpMs??null,
    cls:matchedRender.telemetry?.cls??null,
    jsKb:typeof matchedRender.telemetry?.jsTransferKb==='number'
     ?matchedRender.telemetry.jsTransferKb
     :(typeof matchedRender.telemetry?.jsBytes==='number'?Math.round(matchedRender.telemetry.jsBytes/1024):null),
    hiddenWithoutJsPct:matchedRender.hiddenWithoutJsPct??null
   }
   :null;
  try{
   fieldMetrics=await auditFieldCwv({
    url:input.startUrl,
    strategy:input.psiStrategy,
    allowNetwork:true,
    timeoutMs:Math.min(30000,Math.max(5000,input.timeoutMs*2)),
    ...(input.psiApiKey?{psiApiKey:input.psiApiKey}:{}),
    ...(input.cruxApiKey?{cruxApiKey:input.cruxApiKey}:{}),
    ...(playwrightRender?{playwrightRender}:{})
   },{
    ...(runtime.fetchImpl?{fetchImpl:runtime.fetchImpl}:{}),
    ...(runtime.lookupAll?{lookupAll:runtime.lookupAll}:{})
   });
  }catch(err){
   let safeMsg=String(err?.message||'PSI/CrUX lookup failed');
   for(const s of [input.psiApiKey,input.cruxApiKey,process.env.PSI_API_KEY,process.env.CRUX_API_KEY]){
    if(s&&s.length>=4)safeMsg=safeMsg.replaceAll(s,'[REDACTED]');
   }
   fieldMetrics={
    ok:false,
    url:input.startUrl,
    strategy:input.psiStrategy,
    error:safeMsg.replace(/([?&]key=)[^&\s]+/gi,'$1[REDACTED]'),
    dataSources:[],
    findings:[]
   };
  }
 }

 return buildSiteAuditReport({
  crawl,
  robotsTxt,
  llmsTxt,
  llmsStatus,
  llmsContentType,
  outlinks,
  fieldMetrics
 });
}
