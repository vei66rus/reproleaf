const CHAR_WIDTH_NARROW=new Set(['i','l','I','j','t','f','r','.',',',':',';','!','|','\'',' ']);
const CHAR_WIDTH_WIDE=new Set(['m','w','M','W','G','O','Q','D','Ж','Ш','Щ','Ф','Ю']);

export function estimateSerpPixelWidth(text,fontPx=20){
 const str=String(text||'');
 if(!str)return 0;
 const scale=Number(fontPx||20)/16;
 let units=0;
 for(const ch of str){
  if(ch===' '){
   units+=4.4;
  }else if(CHAR_WIDTH_NARROW.has(ch)){
   units+=5.0;
  }else if(CHAR_WIDTH_WIDE.has(ch)){
   units+=13.2;
  }else if(ch>='A'&&ch<='Z'||ch>='А'&&ch<='Я'){
   units+=10.9;
  }else if(ch>='\u4e00'&&ch<='\u9fff'){
   units+=15.0;
  }else{
   units+=8.6;
  }
 }
 return Math.round(units*scale);
}

export function classifyPageIndexability(page){
 const status=Number(page?.status??0);
 if(status>=400||status===0){
  return {indexable:false,status:'Non-Indexable',reason:`HTTP ${status||'error'}`};
 }
 if(status>=300&&status<400){
  return {indexable:false,status:'Non-Indexable',reason:`Redirect (${status})`};
 }
 const metaRobots=String(page?.robotsMeta||page?.robots||'').toLowerCase();
 if(/\bnoindex\b/.test(metaRobots)){
  return {indexable:false,status:'Non-Indexable',reason:'Noindex (Meta)'};
 }
 const xRobots=String(page?.xRobotsTag||'').toLowerCase();
 if(/\bnoindex\b/.test(xRobots)){
  return {indexable:false,status:'Non-Indexable',reason:'Noindex (X-Robots-Tag)'};
 }
 const rawUrl=String(page?.finalUrl||page?.url||'').trim();
 const canonical=String(page?.canonical||'').trim();
 if(canonical&&rawUrl){
  try{
   const uPage=new URL(rawUrl);
   const uCanon=new URL(canonical,uPage.href);
   const norm=u=>u.href.replace(/\/$/,'');
   if(norm(uCanon)!==norm(uPage)){
    return {indexable:false,status:'Non-Indexable',reason:'Canonicalised'};
   }
  }catch{}
 }
 return {indexable:true,status:'Indexable',reason:'Indexable'};
}

function severityRank(sev){
 if(sev==='error')return 0;
 if(sev==='warning')return 1;
 return 2;
}

export function groupFindingsIntoHints(findings,totalPages=0){
 const map=new Map();
 const safeTotal=Math.max(1,Number(totalPages||0));
 for(const f of (Array.isArray(findings)?findings:[])){
  const code=String(f?.code||'UNKNOWN');
  const sev=String(f?.severity||'info');
  if(!map.has(code)){
   map.set(code,{
    code,
    severity:sev,
    urls:new Set(),
    count:0,
    sampleMessage:String(f?.message||'')
   });
  }
  const bucket=map.get(code);
  bucket.count+=1;
  if(f?.url)bucket.urls.add(String(f.url));
  if(severityRank(sev)<severityRank(bucket.severity))bucket.severity=sev;
 }

 return [...map.values()]
  .map(b=>{
   const affectedCount=b.urls.size>0?b.urls.size:b.count;
   return {
    code:b.code,
    severity:b.severity,
    affectedCount,
    findingCount:b.count,
    pctOfSite:totalPages>0?Math.min(100,Math.round((affectedCount/safeTotal)*100)):0,
    sampleMessage:b.sampleMessage,
    sampleUrls:[...b.urls].slice(0,5)
   };
  })
  .sort((a,b)=>severityRank(a.severity)-severityRank(b.severity)||b.affectedCount-a.affectedCount||(a.code<b.code?-1:1));
}
