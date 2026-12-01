import {parse} from 'parse5';
import {z} from 'zod';
import {assertSafePublicUrl,readStreamWithLimit} from './network-guard.mjs';

export const BOT_PARITY_PROFILES=Object.freeze([
 {
  id:'browser',
  label:'Chrome Desktop (Baseline)',
  role:'Human Browser',
  userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36'
 },
 {
  id:'googlebot',
  label:'Googlebot',
  role:'Search Index',
  userAgent:'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
 },
 {
  id:'oai_searchbot',
  label:'OAI-SearchBot',
  role:'ChatGPT Search',
  userAgent:'OAI-SearchBot/1.0 (+https://openai.com/searchbot)'
 },
 {
  id:'gptbot',
  label:'GPTBot',
  role:'OpenAI Crawler',
  userAgent:'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot'
 },
 {
  id:'perplexitybot',
  label:'PerplexityBot',
  role:'Perplexity Answer Engine',
  userAgent:'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot'
 },
 {
  id:'claudebot',
  label:'ClaudeBot',
  role:'Anthropic Crawler',
  userAgent:'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ClaudeBot/1.0; +claudebot@anthropic.com'
 }
]);

export const botParitySchema=z.object({
 url:z.string().url().max(2048),
 profiles:z.array(z.string().trim().min(1)).min(1).max(6).optional(),
 timeoutMs:z.number().int().min(1000).max(20000).default(10000)
}).strict();

function getAttr(node,attrName){
 const attrs=Array.isArray(node?.attrs)?node.attrs:[];
 const found=attrs.find(a=>a.name===attrName);
 return found?String(found.value||''):'';
}

function collectText(rootNode){
 if(!rootNode)return '';
 const stack=[rootNode];
 const parts=[];
 while(stack.length>0){
  const node=stack.pop();
  if(!node)continue;
  const tag=String(node.tagName||'').toLowerCase();
  if(tag==='script'||tag==='style'||tag==='noscript')continue;
  if(node.nodeName==='#text'){
   const val=String(node.value||'');
   if(val)parts.push(val);
   continue;
  }
  const kids=Array.isArray(node.childNodes)?node.childNodes:null;
  if(kids){
   for(let i=kids.length-1;i>=0;i--){
    stack.push(kids[i]);
   }
  }
 }
 return parts.join(' ');
}

function inspectHtmlSignals(html){
 const doc=parse(String(html||''));
 let title='';
 let h1='';
 let canonical='';
 let metaRobots='';
 let jsonLdCount=0;

 const stack=[doc];
 while(stack.length>0){
  const node=stack.pop();
  if(!node||typeof node!=='object')continue;
  const tag=String(node.tagName||'').toLowerCase();
  if(tag==='title'&&!title){
   title=collectText(node).replace(/\s+/g,' ').trim().slice(0,200);
  }else if(tag==='h1'&&!h1){
   h1=collectText(node).replace(/\s+/g,' ').trim().slice(0,200);
  }else if(tag==='link'){
   const rel=getAttr(node,'rel').toLowerCase().split(/\s+/);
   if(rel.includes('canonical')&&!canonical)canonical=getAttr(node,'href').trim();
  }else if(tag==='meta'){
   const name=getAttr(node,'name').toLowerCase().trim();
   if((name==='robots'||name==='googlebot')&&!metaRobots)metaRobots=getAttr(node,'content').toLowerCase().trim();
  }else if(tag==='script'&&getAttr(node,'type').toLowerCase().includes('ld+json')){
   jsonLdCount+=1;
  }
  const kids=Array.isArray(node.childNodes)?node.childNodes:null;
  if(kids){
   for(let i=kids.length-1;i>=0;i--){
    stack.push(kids[i]);
   }
  }
 }

 const visibleText=collectText(doc).replace(/\s+/g,' ').trim();
 const wordCount=visibleText?visibleText.split(/\s+/).filter(Boolean).length:0;
 return {title,h1,canonical,metaRobots,wordCount,jsonLdCount};
}

const MAX_PARITY_BODY_BYTES=1048576;

async function fetchWithSafeRedirects(startUrl,userAgent,timeoutMs,{fetchImpl=fetch,lookupAll}={}){
 let currUrl=startUrl;
 const t0=Date.now();
 for(let hop=0;hop<=3;hop++){
  await assertSafePublicUrl(currUrl,{lookupAll});
  const res=await fetchImpl(currUrl,{
   method:'GET',
   headers:{
    'User-Agent':userAgent,
    Accept:'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
   },
   redirect:'manual',
   signal:AbortSignal.timeout(timeoutMs)
  });
  const status=Number(res.status||0);
  const loc=res.headers?.get?.('location')||'';
  if(status>=300&&status<400&&loc){
   await res.body?.cancel();
   if(hop===3)throw Error('Too many redirects (>3).');
   const resolved=new URL(loc,currUrl);
   if(resolved.protocol!=='http:'&&resolved.protocol!=='https:'){
    throw Error(`Unsafe redirect protocol: ${resolved.protocol}`);
   }
   currUrl=resolved.toString();
   continue;
  }
  const contentLength=Number(res.headers?.get?.('content-length'));
  if(Number.isFinite(contentLength)&&contentLength>MAX_PARITY_BODY_BYTES){
   await res.body?.cancel();
   throw Error(`Response exceeded ${MAX_PARITY_BODY_BYTES} bytes limit.`);
  }
  const buf=await readStreamWithLimit(res,MAX_PARITY_BODY_BYTES);
  const bodyText=buf.toString('utf8');
  return {
   finalUrl:currUrl,
   redirectHops:hop,
   status,
   ttfbMs:Math.max(1,Date.now()-t0),
   contentType:String(res.headers?.get?.('content-type')||''),
   xRobotsTag:String(res.headers?.get?.('x-robots-tag')||'').toLowerCase().trim(),
   cfMitigated:String(res.headers?.get?.('cf-mitigated')||'').toLowerCase().trim(),
   bodyBytes:buf.length,
   bodyText
  };
 }
 throw Error('Redirect resolution failed.');
}

function isWafChallenge(resp,signals){
 if(resp.cfMitigated==='challenge')return true;
 if(resp.status===403||resp.status===429)return true;
 const combined=`${signals.title} ${resp.bodyText.slice(0,4000)}`.toLowerCase();
 if(resp.status===503&&(combined.includes('cloudflare')||combined.includes('just a moment')||combined.includes('captcha')||combined.includes('attention required'))){
  return true;
 }
 if(combined.includes('just a moment...')||combined.includes('enable javascript and cookies to continue')){
  return true;
 }
 return false;
}

export async function runBotParityDiff(rawInput,{fetchImpl=fetch,lookupAll}={}){
 const input=botParitySchema.parse(rawInput);
 const requestedIds=Array.isArray(input.profiles)&&input.profiles.length
  ?input.profiles
  :BOT_PARITY_PROFILES.map(p=>p.id);
 const selected=BOT_PARITY_PROFILES.filter(p=>requestedIds.includes(p.id)||p.id==='browser');
 if(!selected.some(p=>p.id==='browser'))selected.unshift(BOT_PARITY_PROFILES[0]);

 const results=await Promise.all(selected.map(async prof=>{
  try{
   const resp=await fetchWithSafeRedirects(input.url,prof.userAgent,input.timeoutMs,{fetchImpl,lookupAll});
   const signals=inspectHtmlSignals(resp.bodyText);
   const hasNoindex=resp.xRobotsTag.includes('noindex')||signals.metaRobots.includes('noindex');
   const wafBlocked=isWafChallenge(resp,signals);
   return {
    id:prof.id,
    label:prof.label,
    role:prof.role,
    status:resp.status,
    finalUrl:resp.finalUrl,
    redirectHops:resp.redirectHops,
    ttfbMs:resp.ttfbMs,
    bodyBytes:resp.bodyBytes,
    title:signals.title,
    h1:signals.h1,
    canonical:signals.canonical,
    metaRobots:signals.metaRobots,
    xRobotsTag:resp.xRobotsTag,
    hasNoindex,
    wafBlocked,
    wordCount:signals.wordCount,
    jsonLdCount:signals.jsonLdCount,
    error:null
   };
  }catch(err){
   return {
    id:prof.id,
    label:prof.label,
    role:prof.role,
    status:0,
    finalUrl:input.url,
    redirectHops:0,
    ttfbMs:0,
    bodyBytes:0,
    title:'',
    h1:'',
    canonical:'',
    metaRobots:'',
    xRobotsTag:'',
    hasNoindex:false,
    wafBlocked:false,
    wordCount:0,
    jsonLdCount:0,
    error:String(err?.message||'Request failed.')
   };
  }
 }));

 const baseline=results.find(r=>r.id==='browser')||results[0];
 const findings=[];
 let blockedBots=0;
 let cloakedBots=0;
 let parityWarnings=0;
 let penalty=0;

 for(const bot of results){
  if(bot.id==='browser')continue;
  if(bot.error){
   blockedBots+=1;
   penalty+=12;
   findings.push({
    code:'BOT_FETCH_FAILED',
    severity:'warning',
    botId:bot.id,
    botLabel:bot.label,
    message:`${bot.label} fetch failed: ${bot.error}`
   });
   continue;
  }
  if(bot.wafBlocked){
   blockedBots+=1;
   penalty+=18;
   findings.push({
    code:'BOT_WAF_CHALLENGE',
    severity:'error',
    botId:bot.id,
    botLabel:bot.label,
    message:`${bot.label} (${bot.role}) hit WAF/challenge block (HTTP ${bot.status}).`
   });
   continue;
  }
  if(baseline.status>=200&&baseline.status<300&&(bot.status===0||bot.status>=400)){
   blockedBots+=1;
   penalty+=18;
   findings.push({
    code:'BOT_BLOCKED_HTTP',
    severity:'error',
    botId:bot.id,
    botLabel:bot.label,
    message:`${bot.label} received HTTP ${bot.status} while browser baseline returned ${baseline.status}.`
   });
   continue;
  }
  if(!baseline.hasNoindex&&bot.hasNoindex){
   cloakedBots+=1;
   penalty+=18;
   findings.push({
    code:'BOT_NOINDEX_CLOAKING',
    severity:'error',
    botId:bot.id,
    botLabel:bot.label,
    message:`${bot.label} received noindex (${bot.xRobotsTag||bot.metaRobots}) that is absent in browser response.`
   });
  }
  if(baseline.wordCount>=80&&bot.wordCount<Math.floor(baseline.wordCount*0.5)){
   parityWarnings+=1;
   penalty+=10;
   findings.push({
    code:'BOT_CONTENT_PARITY_DROP',
    severity:'warning',
    botId:bot.id,
    botLabel:bot.label,
    message:`${bot.label} extracted only ${bot.wordCount} words vs ${baseline.wordCount} in baseline response.`
   });
  }
  if(baseline.canonical&&bot.canonical&&baseline.canonical!==bot.canonical){
   parityWarnings+=1;
   penalty+=8;
   findings.push({
    code:'BOT_CANONICAL_MISMATCH',
    severity:'warning',
    botId:bot.id,
    botLabel:bot.label,
    message:`${bot.label} saw canonical "${bot.canonical}" vs baseline "${baseline.canonical}".`
   });
  }
 }

 const parityScore=Math.max(0,Math.min(100,100-penalty));
 return {
  ok:blockedBots===0&&cloakedBots===0,
  url:input.url,
  checkedAt:new Date().toISOString(),
  parityScore,
  summary:{
   checkedBots:results.length-1,
   blockedBots,
   cloakedBots,
   parityWarnings
  },
  baseline,
  bots:results,
  findings
 };
}
