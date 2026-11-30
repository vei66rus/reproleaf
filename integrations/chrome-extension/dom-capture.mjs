export function extractActivePageDom(){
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

 const allImgs=Array.from(document.querySelectorAll('img'));
 const imagesCount=allImgs.length;
 const missingAltCount=allImgs.filter(img=>!img.hasAttribute('alt')).length;
 const missingDimensionsCount=allImgs.filter(img=>!img.hasAttribute('width')||!img.hasAttribute('height')).length;
 const firstImageLazy=allImgs.length>0&&(allImgs[0].getAttribute('loading')||'').toLowerCase()==='lazy';
 const images=allImgs.slice(0,250).map(img=>({
  src:(img.currentSrc||img.getAttribute('src')||'').trim().slice(0,500),
  alt:(img.getAttribute('alt')||'').replace(/\s+/g,' ').trim().slice(0,200),
  hasAlt:img.hasAttribute('alt'),
  width:img.getAttribute('width')||null,
  height:img.getAttribute('height')||null,
  naturalWidth:img.naturalWidth||0,
  naturalHeight:img.naturalHeight||0,
  loading:(img.getAttribute('loading')||'').toLowerCase()
 }));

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

 const termFreq=new Map();
 for(const w of (bodyText.toLowerCase().match(/[\p{L}\p{N}-]{4,}/gu)||[])){
  termFreq.set(w,(termFreq.get(w)||0)+1);
 }
 const topTerms=[...termFreq.entries()].sort((a,b)=>b[1]-a[1]).slice(0,25).map(([t])=>t);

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
  hasTable,
  hasFaq,
  hasPricing,
  topTerms,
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

export async function togglePageHighlights(mode){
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
 }else if(mode==='missing-alt'){
  color='#eb6161';
  bg='rgba(235, 97, 97, 0.18)';
  targets=Array.from(document.querySelectorAll('img')).filter(img=>!img.hasAttribute('alt'));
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
