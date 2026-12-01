export async function extractActivePageDom(){
 const title=(document.title||'').trim();
 const descEl=document.querySelector('meta[name="description"]');
 const description=descEl?(descEl.getAttribute('content')||'').trim():'';
 const canonicalEl=document.querySelector('link[rel="canonical"]');
 const canonical=canonicalEl?(canonicalEl.getAttribute('href')||'').trim():'';
 const robotsEl=document.querySelector('meta[name="robots"]');
 const robots=robotsEl?(robotsEl.getAttribute('content')||'').trim():'';
 const hasViewport=Boolean(document.querySelector('meta[name="viewport"]'));
 const htmlLang=(document.documentElement.getAttribute('lang')||'').trim();
 const metaCharset=document.querySelector('meta[charset]')?.getAttribute('charset')||document.characterSet||'';
 const charset=String(metaCharset).trim();

 const headings=Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).slice(0,250).map(el=>({
  level:Number(el.tagName.slice(1)),
  text:(el.innerText||el.textContent||'').replace(/\s+/g,' ').trim().slice(0,220)
 })).filter(h=>h.text.length>0);

 const getAnchorHref=a=>{
  if(!a)return '';
  if(typeof a.href==='string')return a.href.trim();
  if(a.href&&typeof a.href.baseVal==='string')return a.href.baseVal.trim();
  return (a.getAttribute('href')||'').trim();
 };

 const pageOrigin=location.origin;
 const anchorEls=Array.from(document.querySelectorAll('a[href]'));
 const linksCount=anchorEls.length;
 const links=anchorEls.slice(0,500).map(a=>{
  const rawHref=(a.getAttribute('href')||'').trim();
  const absHref=getAnchorHref(a)||rawHref;
  const rel=(a.getAttribute('rel')||'').toLowerCase().trim();
  const relTokens=rel.split(/\s+/).filter(Boolean);
  let isInternal=false;
  try{
   isInternal=new URL(absHref,location.href).origin===pageOrigin;
  }catch{}
  return {
   href:absHref,
   anchor:(a.innerText||a.textContent||a.getAttribute('aria-label')||a.querySelector('img')?.getAttribute('alt')||'').replace(/\s+/g,' ').trim().slice(0,160),
   rel,
   isInternal,
   nofollow:relTokens.includes('nofollow'),
   sponsored:relTokens.includes('sponsored'),
   ugc:relTokens.includes('ugc')
  };
 }).filter(l=>l.href.length>0);

 const resourceSizeByUrl=new Map();
 const pageBareHost=location.hostname.replace(/^www\./,'').toLowerCase();
 const resourceBuckets={
  document:{count:0,bytes:0},
  script:{count:0,bytes:0},
  stylesheet:{count:0,bytes:0},
  image:{count:0,bytes:0},
  font:{count:0,bytes:0},
  fetch:{count:0,bytes:0},
  other:{count:0,bytes:0}
 };
 const resourceItems=[];
 let firstPartyBytes=0;
 let thirdPartyBytes=0;
 let thirdPartyRequests=0;
 let totalResourceRequests=0;
 const classifyResource=(initiator,urlStr)=>{
  const init=String(initiator||'').toLowerCase();
  const pathLower=String(urlStr||'').split(/[?#]/)[0].toLowerCase();
  if(/\.(?:woff2?|ttf|otf|eot)$/.test(pathLower))return 'font';
  if(/\.css$/.test(pathLower)||init==='css')return 'stylesheet';
  if(/\.(?:m?js)$/.test(pathLower)||init==='script')return 'script';
  if(/\.(?:png|jpe?g|webp|avif|svg|gif|ico)$/.test(pathLower)||init==='img'||init==='image')return 'image';
  if(init==='link')return 'stylesheet';
  if(init==='fetch'||init==='xmlhttprequest')return 'fetch';
  if(init==='navigation'||init==='document')return 'document';
  return 'other';
 };
 try{
  for(const resEntry of (performance.getEntriesByType?.('resource')||[])){
   if(!resEntry?.name)continue;
   const sz=Number(resEntry.transferSize||resEntry.encodedBodySize||0);
   if(sz>0)resourceSizeByUrl.set(resEntry.name,sz);
   let resHost=pageBareHost;
   try{
    resHost=new URL(resEntry.name,location.href).hostname.replace(/^www\./,'').toLowerCase()||pageBareHost;
   }catch{}
   const isThirdParty=Boolean(pageBareHost&&resHost&&resHost!==pageBareHost);
   const cat=classifyResource(resEntry.initiatorType,resEntry.name);
   const durMs=Math.max(0,Math.round(Number(resEntry.duration||0)));
   totalResourceRequests+=1;
   resourceBuckets[cat].count+=1;
   resourceBuckets[cat].bytes+=sz;
   if(isThirdParty){
    thirdPartyRequests+=1;
    thirdPartyBytes+=sz;
   }else{
    firstPartyBytes+=sz;
   }
   resourceItems.push({
    name:String(resEntry.name).slice(0,300),
    host:resHost,
    category:cat,
    isThirdParty,
    transferKb:Number((sz/1024).toFixed(1)),
    durationMs:durMs
   });
  }
 }catch{}

 const allImgs=Array.from(document.querySelectorAll('img'));
 const imagesCount=allImgs.length;
 const missingAltCount=allImgs.filter(img=>!img.hasAttribute('alt')).length;
 const missingDimensionsCount=allImgs.filter(img=>!img.hasAttribute('width')||!img.hasAttribute('height')).length;
 const firstImageLazy=allImgs.length>0&&(allImgs[0].getAttribute('loading')||'').toLowerCase()==='lazy';
 const images=allImgs.slice(0,250).map(img=>{
  const src=(img.currentSrc||img.getAttribute('src')||'').trim().slice(0,500);
  let absSrc='';
  try{if(src)absSrc=new URL(src,location.href).href;}catch{}
  const bytes=absSrc?(resourceSizeByUrl.get(absSrc)||0):0;
  const transferKb=bytes>0?Number((bytes/1024).toFixed(1)):null;
  const rect=img.getBoundingClientRect?.();
  const renderedWidth=rect&&rect.width>0?Math.round(rect.width):0;
  const renderedHeight=rect&&rect.height>0?Math.round(rect.height):0;
  const naturalWidth=img.naturalWidth||0;
  const naturalHeight=img.naturalHeight||0;
  const isOversized=Boolean(naturalWidth>=400&&renderedWidth>0&&naturalWidth>renderedWidth*1.8);
  const isHeavy=Boolean(transferKb!==null&&transferKb>=200);
  return {
   src,
   alt:(img.getAttribute('alt')||'').replace(/\s+/g,' ').trim().slice(0,200),
   hasAlt:img.hasAttribute('alt'),
   width:img.getAttribute('width')||null,
   height:img.getAttribute('height')||null,
   naturalWidth,
   naturalHeight,
   renderedWidth,
   renderedHeight,
   transferKb,
   isOversized,
   isHeavy,
   loading:(img.getAttribute('loading')||'').toLowerCase()
  };
 });

 const blockingHeadScripts=Array.from(document.querySelectorAll('head script[src]')).filter(s=>!s.hasAttribute('defer')&&!s.hasAttribute('async')&&s.getAttribute('type')!=='module').length;

 const jsonLdTypes=[];
 const jsonLdBlocks=[];
 let jsonLdErrors=0;
 for(const script of document.querySelectorAll('script[type="application/ld+json"]')){
  try{
   const parsed=JSON.parse((script.textContent||'').trim());
   if(jsonLdBlocks.length<20)jsonLdBlocks.push(parsed);
   const stack=Array.isArray(parsed)?[...parsed]:[parsed];
   while(stack.length>0){
    const obj=stack.pop();
    if(!obj||typeof obj!=='object')continue;
    if(Array.isArray(obj['@graph']))stack.push(...obj['@graph']);
    const t=obj['@type'];
    if(typeof t==='string'&&t.trim())jsonLdTypes.push(t.trim());
    else if(Array.isArray(t))for(const x of t)if(typeof x==='string'&&x.trim())jsonLdTypes.push(x.trim());
   }
  }catch{
   jsonLdErrors+=1;
  }
 }

 const microdataTypes=[];
 for(const el of document.querySelectorAll('[itemscope][itemtype]')){
  const mt=(el.getAttribute('itemtype')||'').trim();
  if(mt&&!microdataTypes.includes(mt))microdataTypes.push(mt);
 }

 const og={};
 for(const m of document.querySelectorAll('meta[property^="og:"]')){
  const key=(m.getAttribute('property')||'').trim();
  const val=(m.getAttribute('content')||'').trim();
  if(key&&val&&Object.keys(og).length<30)og[key]=val.slice(0,400);
 }

 const twitter={};
 for(const m of document.querySelectorAll('meta[name^="twitter:"], meta[property^="twitter:"]')){
  const key=(m.getAttribute('name')||m.getAttribute('property')||'').trim();
  const val=(m.getAttribute('content')||'').trim();
  if(key&&val&&Object.keys(twitter).length<30)twitter[key]=val.slice(0,400);
 }

 const hreflangs=Array.from(document.querySelectorAll('link[rel="alternate"][hreflang]')).slice(0,40).map(l=>({
  lang:(l.getAttribute('hreflang')||'').trim(),
  href:(l.href||l.getAttribute('href')||'').trim()
 })).filter(h=>h.lang&&h.href);

 const mainRoot=document.querySelector('main, article')||document.body;
 const bodyText=((mainRoot&&mainRoot.innerText)||'').replace(/\s+/g,' ').trim();
 const words=bodyText?bodyText.split(/\s+/).filter(Boolean):[];
 const hasTable=Boolean(document.querySelector('table'));
 const hasFaq=jsonLdTypes.includes('FAQPage')||Boolean(document.querySelector('details'))||/\b(?:faq|вопросы|ответы)\b/i.test(headings.map(h=>h.text).join(' '));
 const hasPricing=jsonLdTypes.includes('Offer')||jsonLdTypes.includes('Product')||/(?:[$€£₽]\s?\d|\/mo\b|pricing|тариф|цена)/i.test(bodyText);

 const stopWords=new Set([
  'that','this','with','from','your','have','will','what','when','where','which','their','about','more','some','such','into','over','also','only','than','then','them','they','were','been','being','there','here','other','most','very','just','make','like','each','does','using','used','page','site','http','https',
  'этот','этой','этих','того','чтобы','когда','очень','более','если','может','будет','были','быть','есть','также','только','через','после','между','свой','своих','всех','всей','наши','ваши','сайт','страница','страницы'
 ]);
 const termFreq=new Map();
 const filteredTermFreq=new Map();
 for(const w of (bodyText.toLowerCase().match(/[\p{L}\p{N}-]{4,}/gu)||[])){
  termFreq.set(w,(termFreq.get(w)||0)+1);
  if(!stopWords.has(w))filteredTermFreq.set(w,(filteredTermFreq.get(w)||0)+1);
 }
 const topTerms=[...termFreq.entries()].sort((a,b)=>b[1]-a[1]).slice(0,25).map(([t])=>t);
 const topTermCounts=[...filteredTermFreq.entries()]
  .sort((a,b)=>b[1]-a[1])
  .slice(0,12)
  .map(([term,count])=>({
   term,
   count,
   densityPct:words.length>0?Number(((count/words.length)*100).toFixed(2)):0
  }));

 let cwv={ttfbMs:null,domInteractiveMs:null,loadMs:null,dnsMs:null,connectMs:null,transferKb:null,protocol:'',redirectCount:0,fcpMs:null,lcpMs:null,lcpSelector:null,cls:null};
 try{
  const nav=performance.getEntriesByType?.('navigation')?.[0];
  if(nav){
   cwv.ttfbMs=nav.responseStart>0?Math.round(nav.responseStart):null;
   cwv.domInteractiveMs=nav.domInteractive>0?Math.round(nav.domInteractive):null;
   cwv.loadMs=nav.loadEventEnd>0?Math.round(nav.loadEventEnd):null;
   if(typeof nav.domainLookupEnd==='number'&&typeof nav.domainLookupStart==='number'&&nav.domainLookupEnd>=nav.domainLookupStart){
    cwv.dnsMs=Math.max(0,Math.round(nav.domainLookupEnd-nav.domainLookupStart));
   }
   if(typeof nav.connectEnd==='number'&&typeof nav.connectStart==='number'&&nav.connectEnd>=nav.connectStart){
    cwv.connectMs=Math.max(0,Math.round(nav.connectEnd-nav.connectStart));
   }
   const navBytes=Number(nav.transferSize||nav.encodedBodySize||0);
   if(navBytes>0){
    totalResourceRequests+=1;
    resourceBuckets.document.count+=1;
    resourceBuckets.document.bytes+=navBytes;
    firstPartyBytes+=navBytes;
    resourceItems.push({
     name:String(location.href).slice(0,300),
     host:pageBareHost,
     category:'document',
     isThirdParty:false,
     transferKb:Number((navBytes/1024).toFixed(1)),
     durationMs:Math.max(0,Math.round(Number(nav.responseEnd||nav.duration||0)))
    });
   }
   cwv.transferKb=nav.transferSize>0?Math.round(nav.transferSize/1024):null;
   cwv.protocol=nav.nextHopProtocol?String(nav.nextHopProtocol):'';
   cwv.redirectCount=Number.isInteger(nav.redirectCount)?nav.redirectCount:0;
  }
  const fcpEntry=(performance.getEntriesByType?.('paint')||[]).find(p=>p.name==='first-contentful-paint');
  if(fcpEntry)cwv.fcpMs=Math.round(fcpEntry.startTime);

  if(typeof PerformanceObserver==='function'){
   const describeEl=node=>{
    if(!node||!node.tagName)return null;
    const tag=node.tagName.toLowerCase();
    if(node.id&&/^[a-zA-Z_-][\w-]*$/.test(node.id))return `${tag}#${node.id}`;
    const cls=Array.from(node.classList||[]).filter(c=>/^[a-zA-Z_-][\w-]*$/.test(c)).slice(0,2);
    return cls.length>0?`${tag}.${cls.join('.')}`:tag;
   };
   const buffered=await new Promise(resolve=>{
    let lcpMs=null;
    let lcpSelector=null;
    let clsSum=0;
    let sawCls=false;
    const observers=[];
    const finish=()=>{
     for(const obs of observers){try{obs.disconnect();}catch{}}
     resolve({lcpMs,lcpSelector,cls:sawCls?Number(clsSum.toFixed(4)):null});
    };
    try{
     const lcpObs=new PerformanceObserver(list=>{
      for(const entry of list.getEntries()){
       lcpMs=Math.round(entry.startTime);
       lcpSelector=describeEl(entry.element)||lcpSelector;
      }
     });
     lcpObs.observe({type:'largest-contentful-paint',buffered:true});
     observers.push(lcpObs);
    }catch{}
    try{
     const clsObs=new PerformanceObserver(list=>{
      for(const entry of list.getEntries()){
       sawCls=true;
       if(!entry.hadRecentInput)clsSum+=Number(entry.value||0);
      }
     });
     clsObs.observe({type:'layout-shift',buffered:true});
     observers.push(clsObs);
    }catch{}
    setTimeout(finish,35);
   });
   cwv.lcpMs=buffered.lcpMs;
   cwv.lcpSelector=buffered.lcpSelector;
   cwv.cls=buffered.cls;
  }
 }catch{}

 const host=location.hostname.toLowerCase();
 let serp={isSerp:false,engine:null,query:'',urls:[],results:[],aiOverview:{present:false,text:'',citationUrls:[]},questions:[],relatedSearches:[]};
 const isGoogle=/(^|\.)google\./.test(host)&&location.pathname.startsWith('/search');
 const isYandex=/(^|\.)ya(?:ndex)?\./.test(host)&&location.pathname.startsWith('/search');
 const isDdg=/(^|\.)duckduckgo\./.test(host);
 const isBing=/(^|\.)bing\./.test(host)&&location.pathname.startsWith('/search');
 if(isGoogle||isYandex||isDdg||isBing){
  const qEl=document.querySelector('input[name="q"], input[name="text"], textarea[name="q"]');
  const q=(qEl&&qEl.value)||new URLSearchParams(location.search).get('q')||new URLSearchParams(location.search).get('text')||'';
  const selector=isGoogle?'#search a h3, div.g a[href]':isYandex?'li.serp-item a[href]':isDdg?'article a[data-testid="result-title-a"]':'li.b_algo h2 a[href]';
  const foundUrls=[];
  const serpResults=[];
  const seen=new Set();
  for(const node of document.querySelectorAll(selector)){
   const a=node.tagName==='A'?node:node.closest('a');
   if(!a)continue;
   const href=getAnchorHref(a);
   if(!href.startsWith('http')||href.includes(host))continue;
   if(seen.has(href))continue;
   seen.add(href);
   foundUrls.push(href);
   const container=a.closest('div.g, li.serp-item, article, li.b_algo')||a.parentElement;
   const h3El=a.querySelector('h3, h2')||node;
   const itemTitle=(h3El?.innerText||h3El?.textContent||a.innerText||a.textContent||'').replace(/\s+/g,' ').trim().slice(0,220);
   const snippetEl=container?container.querySelector('.VwiC3b, .OrganicTextContentSpan, .b_caption p, [data-result="snippet"]'):null;
   const itemSnippet=(snippetEl?.innerText||snippetEl?.textContent||'').replace(/\s+/g,' ').trim().slice(0,320);
   let domain='';
   try{domain=new URL(href).hostname.replace(/^www\./,'');}catch{}
   serpResults.push({position:serpResults.length+1,url:href,domain,title:itemTitle,snippet:itemSnippet});
   if(foundUrls.length>=10)break;
  }

  const aiEl=isGoogle
   ?document.querySelector('[data-attrid="SGEAnswer"], .M8OgIe, .wDYxhc[data-md="471"], [data-hveid] [data-md="50"]')
   :(isYandex?document.querySelector('.NeuroAnswer, .FuturisSearchBlock, .AliceAnswer, [data-fast-name="neuro"]'):null);
  const aiCitations=aiEl
   ?Array.from(aiEl.querySelectorAll('a[href^="http"]')).map(getAnchorHref).filter(u=>u&&!u.includes(host)).slice(0,10)
   :[];
  const aiOverview={
   present:Boolean(aiEl&&(aiEl.innerText||'').trim().length>20),
   text:aiEl?(aiEl.innerText||'').replace(/\s+/g,' ').trim().slice(0,600):'',
   citationUrls:[...new Set(aiCitations)]
  };

  const qSelector=isGoogle?'[data-q], .related-question-pair span[role="heading"], div[jsname="Cpkphb"]':(isYandex?'.RelatedQuestions-Item, .FastAnswerQuestion':'');
  const questions=qSelector
   ?[...new Set(Array.from(document.querySelectorAll(qSelector)).map(el=>(el.getAttribute('data-q')||el.innerText||el.textContent||'').replace(/\s+/g,' ').trim()).filter(Boolean))].slice(0,12)
   :[];

  const relSelector=isGoogle?'#botstuff a[href*="/search"], .k8XOCe':(isYandex?'.RelatedBottom-Item, .related-discovery a':'');
  const relatedSearches=relSelector
   ?[...new Set(Array.from(document.querySelectorAll(relSelector)).map(el=>(el.innerText||el.textContent||'').replace(/\s+/g,' ').trim()).filter(t=>t.length>2&&t.length<120))].slice(0,12)
   :[];

  if(foundUrls.length>0){
   serp={
    isSerp:true,
    engine:isGoogle?'google':isYandex?'yandex':isDdg?'duckduckgo':'bing',
    query:q.trim(),
    urls:foundUrls,
    results:serpResults,
    aiOverview,
    questions,
    relatedSearches
   };
  }
 }

 const paragraphs=Array.from(document.querySelectorAll('main p, article p, p')).slice(0,60)
  .map(p=>(p.innerText||p.textContent||'').replace(/\s+/g,' ').trim())
  .filter(Boolean);
 const markdownLines=[];
 for(const h of headings)markdownLines.push(`${'#'.repeat(h.level)} ${h.text}`);
 for(const p of paragraphs.slice(0,25))markdownLines.push(p);

 const totalResourceBytes=firstPartyBytes+thirdPartyBytes;
 const resources={
  totalRequests:totalResourceRequests,
  totalTransferKb:Number((totalResourceBytes/1024).toFixed(1)),
  firstPartyKb:Number((firstPartyBytes/1024).toFixed(1)),
  thirdPartyKb:Number((thirdPartyBytes/1024).toFixed(1)),
  thirdPartyRequests,
  categories:{
   document:{count:resourceBuckets.document.count,transferKb:Number((resourceBuckets.document.bytes/1024).toFixed(1))},
   script:{count:resourceBuckets.script.count,transferKb:Number((resourceBuckets.script.bytes/1024).toFixed(1))},
   stylesheet:{count:resourceBuckets.stylesheet.count,transferKb:Number((resourceBuckets.stylesheet.bytes/1024).toFixed(1))},
   image:{count:resourceBuckets.image.count,transferKb:Number((resourceBuckets.image.bytes/1024).toFixed(1))},
   font:{count:resourceBuckets.font.count,transferKb:Number((resourceBuckets.font.bytes/1024).toFixed(1))},
   fetch:{count:resourceBuckets.fetch.count,transferKb:Number((resourceBuckets.fetch.bytes/1024).toFixed(1))},
   other:{count:resourceBuckets.other.count,transferKb:Number((resourceBuckets.other.bytes/1024).toFixed(1))}
  },
  heaviest:resourceItems
   .slice()
   .sort((a,b)=>(b.transferKb-a.transferKb)||(b.durationMs-a.durationMs))
   .slice(0,8)
 };

 return {
  url:location.href,
  origin:location.origin,
  title,
  description,
  canonical,
  robots,
  hasViewport,
  htmlLang,
  charset,
  headings,
  linksCount,
  links,
  imagesCount,
  images,
  missingAltCount,
  missingDimensionsCount,
  firstImageLazy,
  blockingHeadScripts,
  jsonLdTypes:[...new Set(jsonLdTypes)],
  jsonLdErrors,
  jsonLdBlocks,
  microdataTypes,
  og,
  twitter,
  hreflangs,
  wordCount:words.length,
  cwv,
  resources,
  hasTable,
  hasFaq,
  hasPricing,
  topTerms,
  topTermCounts,
  serp,
  packet:{
   schemaVersion:1,
   locale:htmlLang.toLowerCase().startsWith('en')?'en':'ru',
   market:'',
   primaryQuery:'',
   readerTask:'',
   article:{
    title,
    description,
    renderedH1:headings.find(h=>h.level===1)?.text||'',
    h1Mode:'markdown',
    markdown:markdownLines.join('\n\n')||title||'Empty document'
   },
   sources:[],
   claims:[],
   glossary:[],
   reviewedSections:[]
  }
 };
}

export async function togglePageHighlights(mode,targetArg){
 for(const prev of document.querySelectorAll('[data-reproleaf-hl]')){
  prev.style.outline=prev.dataset.reproleafPrevOutline||'';
  prev.style.outlineOffset=prev.dataset.reproleafPrevOffset||'';
  prev.style.backgroundColor=prev.dataset.reproleafPrevBg||'';
  delete prev.dataset.reproleafHl;
  delete prev.dataset.reproleafPrevOutline;
  delete prev.dataset.reproleafPrevOffset;
  delete prev.dataset.reproleafPrevBg;
 }
 if(!mode||mode==='clear'){
  return {mode:'clear',highlightedCount:0};
 }

 let targets=[];
 let color='#e2b256';
 let bg='rgba(226, 178, 86, 0.14)';
 const curOrigin=location.origin;

 const readHref=a=>typeof a.href==='string'?a.href:(a.href&&typeof a.href.baseVal==='string'?a.href.baseVal:(a.getAttribute('href')||''));
 if(mode==='nofollow'){
  color='#e2b256';
  bg='rgba(226, 178, 86, 0.16)';
  targets=Array.from(document.querySelectorAll('a[href]')).filter(a=>/\bnofollow\b/i.test(a.getAttribute('rel')||''));
 }else if(mode==='sponsored'){
  color='#f59e0b';
  bg='rgba(245, 158, 11, 0.16)';
  targets=Array.from(document.querySelectorAll('a[href]')).filter(a=>/\bsponsored\b/i.test(a.getAttribute('rel')||''));
 }else if(mode==='external'){
  color='#38bdf8';
  bg='rgba(56, 189, 248, 0.14)';
  targets=Array.from(document.querySelectorAll('a[href]')).filter(a=>{
   try{return new URL(readHref(a),location.href).origin!==curOrigin;}catch{return false;}
  });
 }else if(mode==='internal'){
  color='#4bb377';
  bg='rgba(75, 179, 119, 0.14)';
  targets=Array.from(document.querySelectorAll('a[href]')).filter(a=>{
   try{return new URL(readHref(a),location.href).origin===curOrigin;}catch{return false;}
  });
 }else if(mode==='broken-links'){
  color='#eb6161';
  bg='rgba(235, 97, 97, 0.18)';
  const brokenSet=new Set(Array.isArray(targetArg)?targetArg:[]);
  targets=Array.from(document.querySelectorAll('a[href]')).filter(a=>{
   try{return brokenSet.has(new URL(readHref(a),location.href).href);}catch{return false;}
  });
 }else if(mode==='toxic-outbound'){
  color='#b91c1c';
  bg='rgba(185, 28, 28, 0.16)';
  const flaggedSet=new Set(Array.isArray(targetArg)?targetArg:[]);
  const toxicPattern=/(?:^|[^a-z0-9])(?:casino|gambling|betting|slots|poker|cbd|vape|payday loan|essay writing|crypto casino|escort|porn|adult)(?:$|[^a-z0-9])/i;
  targets=Array.from(document.querySelectorAll('a[href]')).filter(a=>{
   const raw=readHref(a);
   const rel=String(a.getAttribute('rel')||'').toLowerCase();
   const txt=String(a.innerText||a.textContent||'').trim();
   try{
    const abs=new URL(raw,location.href).href;
    if(flaggedSet.has(abs))return true;
    if(/\bsponsored\b/.test(rel))return true;
    return toxicPattern.test(`${abs} ${txt}`);
   }catch{
    return toxicPattern.test(txt);
   }
  });
 }else if(mode==='missing-alt'){
  color='#eb6161';
  bg='rgba(235, 97, 97, 0.18)';
  targets=Array.from(document.querySelectorAll('img')).filter(img=>!img.hasAttribute('alt'));
 }else if(mode==='oversized-img'){
  color='#e2b256';
  bg='rgba(226, 178, 86, 0.18)';
  targets=Array.from(document.querySelectorAll('img')).filter(img=>{
   const w=img.getBoundingClientRect?.().width||0;
   return (img.naturalWidth||0)>=400&&w>0&&img.naturalWidth>w*1.8;
  });
 }else if(mode==='lcp'&&typeof targetArg==='string'&&targetArg){
  color='#4bb377';
  bg='rgba(75, 179, 119, 0.14)';
  try{
   const el=document.querySelector(targetArg);
   if(el)targets=[el];
  }catch{}
 }

 const capped=targets.slice(0,400);
 const batchSize=25;
 for(let i=0;i<capped.length;i+=batchSize){
  const slice=capped.slice(i,i+batchSize);
  await new Promise(resolve=>requestAnimationFrame(()=>{
   for(const el of slice){
    el.dataset.reproleafHl=mode;
    el.dataset.reproleafPrevOutline=el.style.outline||'';
    el.dataset.reproleafPrevOffset=el.style.outlineOffset||'';
    el.dataset.reproleafPrevBg=el.style.backgroundColor||'';
    el.style.outline=`2px solid ${color}`;
    el.style.outlineOffset='2px';
    el.style.backgroundColor=bg;
   }
   resolve();
  }));
 }
 if(capped[0]&&typeof capped[0].scrollIntoView==='function'){
  capped[0].scrollIntoView({behavior:'smooth',block:'center'});
 }
 return {mode,highlightedCount:capped.length};
}

export async function probeOriginGeoFiles(){
 const maxBytes=262144;
 const readSameOrigin=async(pathName)=>{
  try{
   const res=await fetch(pathName,{method:'GET',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(5000)});
   let text='';
   if(res.body&&typeof res.body.getReader==='function'){
    const reader=res.body.getReader();
    const chunks=[];
    let total=0;
    while(total<maxBytes){
     const {done,value}=await reader.read();
     if(done)break;
     const slice=value.length+total>maxBytes?value.subarray(0,maxBytes-total):value;
     chunks.push(slice);
     total+=slice.length;
    }
    try{await reader.cancel();}catch{}
    const merged=new Uint8Array(total);
    let offset=0;
    for(const c of chunks){
     merged.set(c,offset);
     offset+=c.length;
    }
    text=new TextDecoder('utf-8').decode(merged);
   }else{
    text=(await res.text()).slice(0,maxBytes);
   }
   return {
    status:res.status,
    contentType:res.headers.get('content-type')||'',
    text
   };
  }catch{
   return {status:null,contentType:'',text:''};
  }
 };
 const [robots,llms]=await Promise.all([readSameOrigin('/robots.txt'),readSameOrigin('/llms.txt')]);
 return {origin:location.origin,robots,llms};
}

export async function probeRawVsRenderedDiff(){
 const maxBytes=1048576;
 try{
  const res=await fetch(location.href,{method:'GET',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8000)});
  let rawHtml='';
  if(res.body&&typeof res.body.getReader==='function'){
   const reader=res.body.getReader();
   const chunks=[];
   let total=0;
   while(total<maxBytes){
    const {done,value}=await reader.read();
    if(done)break;
    const slice=value.length+total>maxBytes?value.subarray(0,maxBytes-total):value;
    chunks.push(slice);
    total+=slice.length;
   }
   try{await reader.cancel();}catch{}
   const merged=new Uint8Array(total);
   let offset=0;
   for(const c of chunks){merged.set(c,offset);offset+=c.length;}
   rawHtml=new TextDecoder('utf-8').decode(merged);
  }else{
   rawHtml=(await res.text()).slice(0,maxBytes);
  }

  const headerKeys=['x-robots-tag','cache-control','content-type','server','cf-cache-status','strict-transport-security','content-security-policy','x-frame-options','vary','content-encoding'];
  const headers={};
  for(const k of headerKeys){
   const val=res.headers.get(k);
   if(val)headers[k]=val.slice(0,300);
  }

  const doc=new DOMParser().parseFromString(rawHtml,'text/html');
  const title=(doc.querySelector('title')?.textContent||'').trim();
  const description=(doc.querySelector('meta[name="description"]')?.getAttribute('content')||'').trim();
  const canonical=(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')||'').trim();
  const robots=(doc.querySelector('meta[name="robots"]')?.getAttribute('content')||'').trim();
  const h1=(doc.querySelector('h1')?.textContent||'').replace(/\s+/g,' ').trim();

  let wordCount=0;
  if(doc.body){
   const clone=doc.body.cloneNode(true);
   for(const rm of clone.querySelectorAll('script, style, noscript, template'))rm.remove();
   const txt=(clone.textContent||'').replace(/\s+/g,' ').trim();
   wordCount=txt?txt.split(/\s+/).filter(Boolean).length:0;
  }

  let internalLinksCount=0;
  for(const a of doc.querySelectorAll('a[href]')){
   const h=(a.getAttribute('href')||'').trim();
   if(!h)continue;
   try{if(new URL(h,location.href).origin===location.origin)internalLinksCount+=1;}catch{}
  }

  const jsonLdTypes=[];
  for(const script of doc.querySelectorAll('script[type="application/ld+json"]')){
   try{
    const parsed=JSON.parse((script.textContent||'').trim());
    const stack=Array.isArray(parsed)?[...parsed]:[parsed];
    while(stack.length>0){
     const obj=stack.pop();
     if(!obj||typeof obj!=='object')continue;
     if(Array.isArray(obj['@graph']))stack.push(...obj['@graph']);
     const t=obj['@type'];
     if(typeof t==='string'&&t.trim())jsonLdTypes.push(t.trim());
     else if(Array.isArray(t))for(const x of t)if(typeof x==='string'&&x.trim())jsonLdTypes.push(x.trim());
    }
   }catch{}
  }

  return {
   ok:true,
   status:res.status,
   finalUrl:res.url||location.href,
   redirected:Boolean(res.redirected),
   headers,
   raw:{
    title,
    description,
    canonical,
    robots,
    h1,
    wordCount,
    internalLinksCount,
    jsonLdTypes:[...new Set(jsonLdTypes)]
   }
  };
 }catch(err){
  return {ok:false,error:err?.message||'Raw fetch failed'};
 }
}

export async function checkSameOriginLinks(urls){
 const origin=location.origin;
 const seen=new Set();
 const queue=[];
 for(const rawUrl of (Array.isArray(urls)?urls:[])){
  try{
   const u=new URL(String(rawUrl||''),location.href);
   if((u.protocol==='http:'||u.protocol==='https:')&&u.origin===origin&&!seen.has(u.href)){
    seen.add(u.href);
    queue.push(u.href);
    if(queue.length>=60)break;
   }
  }catch{}
 }

 const results=new Array(queue.length);
 let cursor=0;
 const worker=async()=>{
  while(true){
   const idx=cursor;
   cursor+=1;
   if(idx>=queue.length)return;
   const target=queue[idx];
   try{
    let res=await fetch(target,{method:'HEAD',credentials:'omit',redirect:'follow',signal:AbortSignal.timeout(4000)});
    if(res.status===405||res.status===501){
     res=await fetch(target,{method:'GET',credentials:'omit',redirect:'follow',signal:AbortSignal.timeout(4000)});
     try{await res.body?.cancel();}catch{}
    }
    results[idx]={
     url:target,
     status:res.status,
     redirected:Boolean(res.redirected),
     finalUrl:res.url||target,
     ok:res.status>=200&&res.status<400
    };
   }catch{
    results[idx]={url:target,status:0,redirected:false,finalUrl:target,ok:false};
   }
  }
 };

 const pool=Array.from({length:Math.min(6,queue.length)},()=>worker());
 await Promise.all(pool);
 return {checkedCount:results.length,results};
}

export function applySerpOverlay(options={}){
 for(const badge of document.querySelectorAll('[data-reproleaf-serp-badge="1"]')){
  badge.remove();
 }
 for(const bar of document.querySelectorAll('[data-reproleaf-serp-bar="1"]')){
  bar.remove();
 }
 for(const card of document.querySelectorAll('[data-reproleaf-serp-hl="1"]')){
  card.style.backgroundColor=card.dataset.reproleafPrevBg||'';
  card.style.outline=card.dataset.reproleafPrevOutline||'';
  card.style.outlineOffset=card.dataset.reproleafPrevOffset||'';
  card.style.borderRadius=card.dataset.reproleafPrevRadius||'';
  delete card.dataset.reproleafSerpHl;
  delete card.dataset.reproleafPrevBg;
  delete card.dataset.reproleafPrevOutline;
  delete card.dataset.reproleafPrevOffset;
  delete card.dataset.reproleafPrevRadius;
 }

 if(options?.clear){
  return {isSerp:true,rankCount:0,uniqueDomainCount:0,matchCount:0,matchedPositions:[],barRendered:false,cleared:true};
 }

 const isGoogleHost=/(^|\.)google\.[a-z.]+$/i.test(location.hostname);
 const isSearchPath=/^\/search\b/i.test(location.pathname);
 if(!isGoogleHost||!isSearchPath){
  return {isSerp:false,rankCount:0,uniqueDomainCount:0,matchCount:0,matchedPositions:[],barRendered:false};
 }

 const showPositions=options?.showPositions!==false;
 const showSerpBar=options?.showSerpBar!==false;
 const highlightEnabled=Boolean(options?.highlightEnabled);
 const patterns=(Array.isArray(options?.highlightPatterns)?options.highlightPatterns:[])
  .map(p=>String(p||'').trim().toLowerCase())
  .filter(Boolean);

 const seen=new Set();
 const uniqueDomains=new Set();
 const capturedUrls=[];
 const matchedPositions=[];
 let rankCount=0;

 for(const h3 of document.querySelectorAll('#search a[href] h3, #rso a[href] h3')){
  const a=h3.closest('a[href]');
  if(!a)continue;
  if(a.closest('[data-q], [jsname="yEVEwb"], g-accordion-expander'))continue;
  let u;
  try{
   u=new URL(a.href,location.href);
  }catch{
   continue;
  }
  if(u.protocol!=='http:'&&u.protocol!=='https:')continue;
  if(u.hostname===location.hostname||/^(?:www|accounts|policies|myaccount|ogs|consent)\.google\.[a-z.]+$/i.test(u.hostname)||u.hostname==='webcache.googleusercontent.com')continue;
  const dedupeKey=`${u.origin}${u.pathname}${u.search}`;
  if(seen.has(dedupeKey))continue;
  seen.add(dedupeKey);

  rankCount+=1;
  const pos=rankCount;
  const bareDomain=u.hostname.replace(/^www\./,'').toLowerCase();
  if(bareDomain)uniqueDomains.add(bareDomain);
  capturedUrls.push(u.href);
  const target=`${bareDomain}${u.pathname}`.toLowerCase();
  const isMatch=highlightEnabled&&patterns.length>0&&patterns.some(p=>target.includes(p));

  if(showPositions){
   const badge=document.createElement('span');
   badge.dataset.reproleafSerpBadge='1';
   badge.textContent=`#${pos}`;
   badge.style.cssText='display:inline-block;margin-right:6px;padding:1px 5px;border-radius:3px;border:1px solid #d1d5db;background:#eff1f4;color:#111111;font:600 11px/1.3 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;vertical-align:middle;';
   h3.insertBefore(badge,h3.firstChild);
  }

  if(showSerpBar&&rankCount<=20){
   const strip=document.createElement('div');
   strip.dataset.reproleafSerpBadge='1';
   strip.style.cssText='display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:4px 0 6px;font:500 11px/1.2 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;';
   const domBadge=document.createElement('span');
   domBadge.textContent=`${bareDomain}${u.protocol==='https:'?'':' (HTTP)'}`;
   domBadge.style.cssText='padding:1px 6px;border-radius:3px;background:#f3f4f6;color:#374151;border:1px solid #e5e7eb;';
   const vetLink=document.createElement('a');
   vetLink.href='https://evolkov.tech/tools/reproleaf#url-check';
   vetLink.target='_blank';
   vetLink.rel='noopener noreferrer';
   vetLink.textContent='Vet Donor';
   vetLink.style.cssText='padding:1px 6px;border-radius:3px;background:#eef4ff;color:#014cd9;border:1px solid #bfdbfe;text-decoration:none;font-weight:600;';
   vetLink.addEventListener('click',evt=>evt.stopPropagation());
   strip.append(domBadge,vetLink);
   if(a.parentElement)a.parentElement.insertBefore(strip,a.nextSibling);
   else h3.after(strip);
  }

  if(isMatch){
   const card=a.closest('div.MjjYud, div.g, div[data-hveid]')||a.parentElement;
   if(card&&card.dataset.reproleafSerpHl!=='1'){
    card.dataset.reproleafSerpHl='1';
    card.dataset.reproleafPrevBg=card.style.backgroundColor||'';
    card.dataset.reproleafPrevOutline=card.style.outline||'';
    card.dataset.reproleafPrevOffset=card.style.outlineOffset||'';
    card.dataset.reproleafPrevRadius=card.style.borderRadius||'';
    card.style.backgroundColor='#eef4ff';
    card.style.outline='1px solid #014cd9';
    card.style.outlineOffset='4px';
    card.style.borderRadius='3px';
   }
   const matchTag=document.createElement('span');
   matchTag.dataset.reproleafSerpBadge='1';
   matchTag.textContent='MATCH';
   matchTag.style.cssText='display:inline-block;margin-left:6px;padding:1px 5px;border-radius:3px;background:#014cd9;color:#ffffff;font:600 10px/1.3 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;vertical-align:middle;';
   h3.appendChild(matchTag);
   matchedPositions.push(pos);
  }

  if(rankCount>=100)break;
 }

 let barRendered=false;
 const hostContainer=document.querySelector('#search')||document.querySelector('#rso');
 if(showSerpBar&&hostContainer&&rankCount>0){
  const summaryBar=document.createElement('div');
  summaryBar.dataset.reproleafSerpBar='1';
  summaryBar.style.cssText='display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:0 0 12px;padding:8px 12px;border:1px solid #dbeafe;border-radius:6px;background:#eff6ff;color:#111827;font:500 12px/1.35 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;';
  const statsSpan=document.createElement('span');
  statsSpan.textContent=`Reproleaf SERP · Organic results: ${rankCount} · Unique domains: ${uniqueDomains.size} · Matched: ${matchedPositions.length}`;
  const actionsWrap=document.createElement('span');
  actionsWrap.style.cssText='display:inline-flex;align-items:center;gap:8px;';
  const copyUrlsBtn=document.createElement('button');
  copyUrlsBtn.type='button';
  copyUrlsBtn.textContent='Copy URLs';
  copyUrlsBtn.style.cssText='padding:4px 9px;border:1px solid #014cd9;border-radius:4px;background:#014cd9;color:#ffffff;font:600 11.5px/1.2 inherit;cursor:pointer;';
  copyUrlsBtn.addEventListener('click',()=>{
   navigator.clipboard?.writeText(capturedUrls.join('\n')).then(()=>{
    copyUrlsBtn.textContent='Copied';
   }).catch(()=>{});
  });
  const suiteLink=document.createElement('a');
  suiteLink.href='https://evolkov.tech/tools/reproleaf#url-check';
  suiteLink.target='_blank';
  suiteLink.rel='noopener noreferrer';
  suiteLink.textContent='Bulk Vetter (15 URLs)';
  suiteLink.style.cssText='padding:4px 9px;border:1px solid #d1d5db;border-radius:4px;background:#ffffff;color:#111827;text-decoration:none;font:600 11.5px/1.2 inherit;';
  actionsWrap.append(copyUrlsBtn,suiteLink);
  summaryBar.append(statsSpan,actionsWrap);
  hostContainer.insertBefore(summaryBar,hostContainer.firstChild);
  barRendered=true;
 }

 return {
  isSerp:true,
  rankCount,
  uniqueDomainCount:uniqueDomains.size,
  matchCount:matchedPositions.length,
  matchedPositions,
  barRendered
 };
}
