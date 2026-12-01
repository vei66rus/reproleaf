import {z} from 'zod';
import {
 normalizeTrafficJoinKey,
 parseDelimitedRows,
 parseNumLoose
} from './gsc-ga4-connector.mjs';
import {classifyPageIndexability} from './serp-metrics.mjs';

const GENERIC_ANCHORS=new Set([
 'click here','read more','more','here','link','website','site','source','article','post','page','view','visit','see more','learn more','check it out','this','url',
 'подробнее','тут','здесь','сайт','источник','ссылка','читать','далее','перейти','смотреть'
]);

const ANCHOR_META=[
 {id:'branded',label:'Branded',color:'#157347'},
 {id:'naked_url',label:'Naked URL',color:'#2563eb'},
 {id:'exact_commercial',label:'Topical / Exact',color:'#0284c7'},
 {id:'generic',label:'Generic',color:'#f59e0b'},
 {id:'empty',label:'Empty / Image',color:'#94a3b8'}
];

const ATTR_META=[
 {id:'dofollow',label:'Dofollow',color:'#157347'},
 {id:'nofollow',label:'Nofollow',color:'#64748b'},
 {id:'ugc',label:'UGC',color:'#f59e0b'},
 {id:'sponsored',label:'Sponsored',color:'#7c3aed'}
];

export const backlinkImportSchema=z.object({
 snapshotId:z.number().int().positive().optional(),
 csvText:z.string().min(1).max(4194304),
 format:z.enum(['auto','gsc-links','backlinks-csv']).default('auto')
}).strict();

function extractDomain(rawUrlOrDomain){
 const s=String(rawUrlOrDomain||'').trim();
 if(!s)return '';
 try{
  const parsed=new URL(/^https?:\/\//i.test(s)?s:`https://${s}`);
  return parsed.hostname.replace(/^www\./i,'').toLowerCase();
 }catch{
  return s.replace(/^www\./i,'').split(/[/:?#]/)[0].toLowerCase();
 }
}

function normalizeRel(raw){
 const lower=String(raw||'').toLowerCase();
 if(lower.includes('sponsored'))return 'sponsored';
 if(lower.includes('ugc'))return 'ugc';
 if(lower.includes('nofollow')||lower==='nf')return 'nofollow';
 return 'dofollow';
}

function extractBrandTokens(targetHost){
 const clean=String(targetHost||'').replace(/^www\./i,'').toLowerCase();
 if(!clean)return [];
 const labels=clean.split('.').filter(Boolean);
 const stem=labels[0]||'';
 const out=new Set();
 if(clean.length>=3)out.add(clean);
 if(stem.length>=3){
  out.add(stem);
  const spaced=stem.replace(/[-_]+/g,' ').trim();
  const compact=stem.replace(/[-_]+/g,'').trim();
  if(spaced.length>=3)out.add(spaced);
  if(compact.length>=3)out.add(compact);
 }
 return [...out];
}

export function classifyAnchorType(anchor,targetHost=''){
 const raw=String(anchor||'').trim();
 const lower=raw.toLowerCase();
 if(!lower||lower==='[image]'||lower==='image'||lower==='img'||lower==='[no anchor]')return 'empty';
 if(/^https?:\/\//i.test(lower)||lower.startsWith('www.')||(/^[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(lower)&&!lower.includes(' '))){
  return 'naked_url';
 }
 if(GENERIC_ANCHORS.has(lower))return 'generic';
 const brandTokens=extractBrandTokens(targetHost);
 if(brandTokens.some(tok=>lower.includes(tok)))return 'branded';
 return 'exact_commercial';
}

export function parseBacklinksCsv(csvText,{origin='',format='auto'}={}){
 const raw=String(csvText||'').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
 if(!raw)throw Error('Backlinks CSV input is empty.');
 const rows=parseDelimitedRows(raw);
 if(rows.length<2)throw Error('Backlinks CSV must include header and at least one data row.');
 const headers=rows.shift().map(h=>h.trim().toLowerCase());

 const findCol=candidates=>{
  for(const c of candidates){
   const idx=headers.indexOf(c);
   if(idx>=0)return idx;
  }
  return -1;
 };

 const colSource=findCol(['referring page url','source url','linking page','from','source','referring url','url_from']);
 const colSite=findCol(['site','domain','linking site','top linking sites','referring domain','source domain']);
 const colTarget=findCol(['target url','to','target','page','url_to','destination']);
 const colAnchor=findCol(['anchor','anchor text','linking text','top linking text','text']);
 const colRel=findCol(['rel','type','link type','attribute','attributes']);
 const colNofollow=findCol(['nofollow']);
 const colDr=findCol(['dr','domain rating','authority score','as','domain_rating','da']);
 const colLinks=findCol(['linking pages','links','link_count','count','backlinks']);
 const colDate=findCol(['first seen','first_seen','date','last seen']);

 const hasFullCols=colSource>=0||colTarget>=0;
 const isGscSiteOrAnchor=format==='gsc-links'||(colSource<0&&(colSite>=0||colAnchor>=0));
 if(!hasFullCols&&!isGscSiteOrAnchor){
  throw Error('CSV requires Referring page URL / Source URL or GSC Top linking sites / anchor columns.');
 }

 const parsed=[];
 for(const cells of rows){
  if(cells.length!==headers.length)continue;
  let sourceUrl=colSource>=0?String(cells[colSource]||'').trim():'';
  const siteRaw=colSite>=0?String(cells[colSite]||'').trim():'';
  let sourceDomain=extractDomain(sourceUrl||siteRaw);
  if(!sourceUrl&&sourceDomain){
   sourceUrl=`https://${sourceDomain}/`;
  }
  if(!sourceDomain&&!sourceUrl&&colAnchor<0)continue;
  if(!sourceDomain)sourceDomain='external-gsc-text';

  let targetUrl=colTarget>=0?String(cells[colTarget]||'').trim():(origin||'');
  if(targetUrl&&!/^https?:\/\//i.test(targetUrl)&&origin&&targetUrl.startsWith('/')){
   try{targetUrl=new URL(targetUrl,origin).href;}catch{}
  }
  if(!targetUrl&&origin)targetUrl=origin;
  const targetKey=normalizeTrafficJoinKey(targetUrl,origin)||targetUrl;

  const anchor=colAnchor>=0?String(cells[colAnchor]||'').trim().slice(0,300):'';
  let rel='dofollow';
  if(colRel>=0)rel=normalizeRel(cells[colRel]);
  else if(colNofollow>=0){
   const nf=String(cells[colNofollow]||'').trim().toLowerCase();
   if(nf==='1'||nf==='true'||nf==='yes'||nf==='nofollow')rel='nofollow';
  }

  let domainRating=null;
  if(colDr>=0&&String(cells[colDr]||'').trim()){
   const drVal=parseNumLoose(cells[colDr]);
   if(Number.isFinite(drVal))domainRating=Math.max(0,Math.min(100,Math.round(drVal*10)/10));
  }
  const linkCount=colLinks>=0?Math.max(1,Math.round(parseNumLoose(cells[colLinks]))):1;
  const firstSeen=colDate>=0?String(cells[colDate]||'').trim().slice(0,20):'';

  parsed.push({
   sourceUrl:sourceUrl.slice(0,2048),
   sourceDomain:sourceDomain.slice(0,255),
   targetUrl:targetUrl.slice(0,2048),
   targetKey:targetKey.slice(0,2048),
   anchor,
   rel,
   domainRating,
   linkCount,
   firstSeen
  });
  if(parsed.length>=15000)break;
 }

 if(parsed.length===0)throw Error('No valid backlink rows found in CSV.');
 return parsed;
}

function round1(val){
 return Math.round(Number(val||0)*10)/10;
}

export function buildBacklinkAuditReport({origin='',backlinks=[],crawlNodes=[]}){
 const rows=Array.isArray(backlinks)?backlinks:[];
 const targetHost=extractDomain(origin);

 const nodeByKey=new Map();
 for(const n of (Array.isArray(crawlNodes)?crawlNodes:[])){
  const key=normalizeTrafficJoinKey(n.url,origin);
  if(!key||nodeByKey.has(key))continue;
  const idx=classifyPageIndexability({
   url:n.url,
   finalUrl:n.final_url||n.url,
   status:n.status,
   canonical:n.canonical||'',
   robotsMeta:n.robots_meta||'',
   xRobotsTag:n.x_robots_tag||''
  });
  nodeByKey.set(key,{
   url:n.url,
   status:Number(n.status||0),
   indexable:idx.indexable,
   reason:idx.reason
  });
 }

 const domainMap=new Map();
 const targetMap=new Map();
 const tldMap=new Map();
 const anchorCounts={branded:0,naked_url:0,exact_commercial:0,generic:0,empty:0};
 const attrCounts={dofollow:0,nofollow:0,ugc:0,sponsored:0};

 const brokenBacklinks=[];
 const redirectedBacklinks=[];
 const nonIndexableBacklinks=[];

 let totalBacklinks=0;
 let drWeightedSum=0;
 let drWeightTotal=0;

 for(const row of rows){
  const linkCount=Math.max(1,Number(row.link_count??row.linkCount??1));
  const rel=normalizeRel(row.rel);
  const anchor=String(row.anchor||'').trim();
  const sourceDomain=String((row.source_domain??row.sourceDomain)||extractDomain(row.source_url??row.sourceUrl)).toLowerCase();
  const sourceUrl=String((row.source_url??row.sourceUrl)||'');
  const targetUrl=String((row.target_url??row.targetUrl)||origin);
  const targetKey=String((row.target_key??row.targetKey)||(normalizeTrafficJoinKey(targetUrl,origin)||targetUrl));
  const drRaw=row.domain_rating??row.domainRating;
  const dr=drRaw===null||drRaw===undefined||drRaw===''?null:Number(drRaw);

  totalBacklinks+=linkCount;
  if(Object.hasOwn(attrCounts,rel))attrCounts[rel]+=linkCount;
  else attrCounts.dofollow+=linkCount;

  const anchorType=classifyAnchorType(anchor,targetHost);
  anchorCounts[anchorType]+=linkCount;

  if(dr!==null&&Number.isFinite(dr)){
   drWeightedSum+=dr*linkCount;
   drWeightTotal+=linkCount;
  }

  if(sourceDomain&&sourceDomain!=='external-gsc-text'){
   if(!domainMap.has(sourceDomain)){
    domainMap.set(sourceDomain,{domain:sourceDomain,backlinks:0,dofollow:0,maxDr:null,anchors:new Map()});
   }
   const dom=domainMap.get(sourceDomain);
   dom.backlinks+=linkCount;
   if(rel==='dofollow')dom.dofollow+=linkCount;
   if(dr!==null&&Number.isFinite(dr)&&(dom.maxDr===null||dr>dom.maxDr))dom.maxDr=dr;
   const aLbl=anchor||'(empty)';
   dom.anchors.set(aLbl,(dom.anchors.get(aLbl)||0)+linkCount);

   const parts=sourceDomain.split('.').filter(Boolean);
   const tld=parts.length>=2?`.${parts[parts.length-1]}`:'.other';
   tldMap.set(tld,(tldMap.get(tld)||0)+1);
  }

  const crawled=nodeByKey.get(targetKey)||null;
  const crawlStatus=crawled?crawled.status:null;
  const isBroken=Boolean(crawled&&(crawled.status>=400||crawled.status===0));
  const isRedirect=Boolean(crawled&&crawled.status>=300&&crawled.status<400);
  const isNonIdx=Boolean(crawled&&!isBroken&&!isRedirect&&!crawled.indexable);

  if(targetUrl){
   if(!targetMap.has(targetKey)){
    targetMap.set(targetKey,{
     url:crawled?.url||targetUrl,
     backlinks:0,
     domains:new Set(),
     crawlStatus,
     broken:isBroken,
     redirected:isRedirect
    });
   }
   const tgt=targetMap.get(targetKey);
   tgt.backlinks+=linkCount;
   if(sourceDomain&&sourceDomain!=='external-gsc-text')tgt.domains.add(sourceDomain);
  }

  const issueItem={
   sourceDomain,
   sourceUrl,
   targetUrl:crawled?.url||targetUrl,
   anchor:anchor||'(empty)',
   anchorType,
   rel,
   domainRating:dr,
   linkCount,
   crawlStatus
  };
  if(isBroken)brokenBacklinks.push(issueItem);
  else if(isRedirect)redirectedBacklinks.push(issueItem);
  else if(isNonIdx)nonIndexableBacklinks.push(issueItem);
 }

 const pct=n=>totalBacklinks>0?round1((n/totalBacklinks)*100):0;
 const sortByDrThenLinks=(a,b)=>((b.domainRating??-1)-(a.domainRating??-1))||(b.linkCount-a.linkCount);
 brokenBacklinks.sort(sortByDrThenLinks);
 redirectedBacklinks.sort(sortByDrThenLinks);
 nonIndexableBacklinks.sort(sortByDrThenLinks);

 const topReferringDomains=[...domainMap.values()]
  .map(d=>{
   let topAnchor='-';
   let topCnt=0;
   for(const [a,c] of d.anchors.entries()){
    if(c>topCnt){topCnt=c;topAnchor=a;}
   }
   return {
    domain:d.domain,
    backlinks:d.backlinks,
    dofollow:d.dofollow,
    maxDr:d.maxDr,
    topAnchor
   };
  })
  .sort((a,b)=>(b.backlinks-a.backlinks)||((b.maxDr??-1)-(a.maxDr??-1))||a.domain.localeCompare(b.domain))
  .slice(0,30);

 const topTargetPages=[...targetMap.values()]
  .map(t=>({
   url:t.url,
   backlinks:t.backlinks,
   referringDomains:t.domains.size,
   crawlStatus:t.crawlStatus,
   broken:t.broken,
   redirected:t.redirected
  }))
  .sort((a,b)=>(b.backlinks-a.backlinks)||(b.referringDomains-a.referringDomains))
  .slice(0,30);

 const tldDistribution=[...tldMap.entries()]
  .map(([tld,count])=>({tld,count}))
  .sort((a,b)=>b.count-a.count)
  .slice(0,12);

 const exactAnchorPct=pct(anchorCounts.exact_commercial);

 return {
  summary:{
   totalBacklinks,
   referringDomains:domainMap.size,
   dofollowCount:attrCounts.dofollow,
   nofollowCount:attrCounts.nofollow,
   ugcCount:attrCounts.ugc,
   sponsoredCount:attrCounts.sponsored,
   dofollowPct:pct(attrCounts.dofollow),
   avgDomainRating:drWeightTotal>0?round1(drWeightedSum/drWeightTotal):null,
   brokenBacklinkCount:brokenBacklinks.reduce((acc,r)=>acc+r.linkCount,0),
   redirectedBacklinkCount:redirectedBacklinks.reduce((acc,r)=>acc+r.linkCount,0),
   nonIndexableTargetCount:nonIndexableBacklinks.reduce((acc,r)=>acc+r.linkCount,0),
   exactAnchorPct,
   overOptimizedAnchors:totalBacklinks>=5&&exactAnchorPct>=35
  },
  anchorDistribution:ANCHOR_META.map(m=>({
   id:m.id,
   label:m.label,
   count:anchorCounts[m.id],
   pct:pct(anchorCounts[m.id]),
   color:m.color
  })),
  attributeDistribution:ATTR_META.map(m=>({
   id:m.id,
   label:m.label,
   count:attrCounts[m.id],
   pct:pct(attrCounts[m.id]),
   color:m.color
  })),
  brokenBacklinks:brokenBacklinks.slice(0,100),
  redirectedBacklinks:redirectedBacklinks.slice(0,100),
  nonIndexableBacklinks:nonIndexableBacklinks.slice(0,50),
  topReferringDomains,
  topTargetPages,
  tldDistribution
 };
}
