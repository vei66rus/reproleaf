import {assertSafePublicUrl} from './network-guard.mjs';

const TELEGRAM_CHAT_RE=/^-?\d{1,20}$|^@[A-Za-z0-9_]{5,32}$/;
const TELEGRAM_TOKEN_RE=/^\d{5,15}:[A-Za-z0-9_-]{20,80}$/;

export function diffWatchRuns(prevRun,currRun){
 const currErrors=Number(currRun?.summary?.errors??0);
 const currWarnings=Number(currRun?.summary?.warnings??0);
 if(!prevRun){
  return {
   hasRegressions:!(currRun?.ok??true),
   hasChanges:false,
   errorCount:currErrors,
   warningCount:currWarnings,
   changes:[]
  };
 }

 const changes=[];
 if((prevRun.robotsHash||currRun.robotsHash)&&prevRun.robotsHash!==currRun.robotsHash){
  changes.push({
   type:'ROBOTS_TXT_CHANGED',
   severity:prevRun.robotsHash&&!currRun.robotsHash?'error':'warning',
   url:`${currRun.origin}/robots.txt`,
   field:'robots.txt',
   before:prevRun.robotsHash||'(missing)',
   after:currRun.robotsHash||'(missing)'
  });
 }
 if((prevRun.llmsHash||currRun.llmsHash)&&prevRun.llmsHash!==currRun.llmsHash){
  changes.push({
   type:'LLMS_TXT_CHANGED',
   severity:prevRun.llmsHash&&!currRun.llmsHash?'error':'warning',
   url:`${currRun.origin}/llms.txt`,
   field:'llms.txt',
   before:prevRun.llmsHash||'(missing)',
   after:currRun.llmsHash||'(missing)'
  });
 }

 const prevByUrl=new Map((prevRun.results||[]).map(r=>[r.url,r]));
 for(const curr of (currRun.results||[])){
  const prev=prevByUrl.get(curr.url);
  if(!prev)continue;

  if(Number(prev.status)!==Number(curr.status)){
   const severe=Number(curr.status)>=400||Number(curr.status)===0||(Number(prev.status)===200&&Number(curr.status)!==200);
   changes.push({
    type:'STATUS_REGRESSION',
    severity:severe?'error':'warning',
    url:curr.url,
    field:'status',
    before:String(prev.status),
    after:String(curr.status)
   });
  }
  if(!prev.noindex&&curr.noindex){
   changes.push({
    type:'NOINDEX_ADDED',
    severity:'error',
    url:curr.url,
    field:'noindex',
    before:'indexable',
    after:'noindex'
   });
  }
  if(String(prev.canonical||'')!==String(curr.canonical||'')){
   changes.push({
    type:'CANONICAL_CHANGED',
    severity:'warning',
    url:curr.url,
    field:'canonical',
    before:String(prev.canonical||'(empty)'),
    after:String(curr.canonical||'(empty)')
   });
  }
  if(String(prev.title||'')!==String(curr.title||'')){
   changes.push({
    type:'TITLE_CHANGED',
    severity:'warning',
    url:curr.url,
    field:'title',
    before:String(prev.title||'(empty)'),
    after:String(curr.title||'(empty)')
   });
  }
  if(String(prev.h1||'')!==String(curr.h1||'')){
   changes.push({
    type:'H1_CHANGED',
    severity:'warning',
    url:curr.url,
    field:'h1',
    before:String(prev.h1||'(empty)'),
    after:String(curr.h1||'(empty)')
   });
  }
  const prevTtfb=Number(prev.ttfbMs??0);
  const currTtfb=Number(curr.ttfbMs??0);
  if(prevTtfb>0&&currTtfb>=prevTtfb*2&&currTtfb-prevTtfb>=500){
   changes.push({
    type:'TTFB_SPIKE',
    severity:'warning',
    url:curr.url,
    field:'ttfbMs',
    before:`${prevTtfb}ms`,
    after:`${currTtfb}ms`
   });
  }
 }

 const hasRegressions=!(currRun?.ok??true)||changes.some(c=>c.severity==='error');
 return {
  hasRegressions,
  hasChanges:changes.length>0,
  errorCount:changes.filter(c=>c.severity==='error').length,
  warningCount:changes.filter(c=>c.severity==='warning').length,
  changes
 };
}

export function formatWatchAlertText(monitor,run,diff){
 const status=!run?.ok||diff?.hasRegressions?'ALERT':(diff?.hasChanges?'CHANGED':'OK');
 const lines=[
  `[Reproleaf Watch ${status}] ${monitor?.name||monitor?.origin||'Site Monitor'}`,
  `Origin: ${run?.origin||monitor?.origin||'-'}`,
  `Checked: ${run?.summary?.checkedRoutes??0}/${run?.summary?.totalRoutes??0} routes | Errors: ${run?.summary?.errors??0} | Warnings: ${run?.summary?.warnings??0} | Changes: ${diff?.changes?.length??0}`
 ];
 const findings=(run?.findings||[]).slice(0,5);
 if(findings.length>0){
  lines.push('Findings:');
  for(const f of findings){
   lines.push(`- [${String(f.severity||'info').toUpperCase()}] ${f.code}: ${f.url||''} (${f.message||''})`);
  }
 }
 const changes=(diff?.changes||[]).slice(0,8);
 if(changes.length>0){
  lines.push('Changes:');
  for(const c of changes){
   lines.push(`- ${c.type} (${c.url}): ${c.before} -> ${c.after}`);
  }
 }
 return lines.join('\n');
}

export async function validateAlertDestination({channel='none',targetUrl='',telegramChatId=''},{lookupAll}={}){
 if(channel==='none')return {ok:true,target:''};
 if(channel==='webhook'||channel==='slack'){
  const raw=String(targetUrl||'').trim();
  if(!raw)throw new Error(`${channel} alert destination URL is required.`);
  await assertSafePublicUrl(raw,{lookupAll});
  return {ok:true,target:raw};
 }
 if(channel==='telegram'){
  const chat=String(telegramChatId||targetUrl||'').trim();
  if(!TELEGRAM_CHAT_RE.test(chat)){
   throw new Error('Telegram chat ID must be a numeric ID or @channel username.');
  }
  return {ok:true,target:chat};
 }
 throw new Error(`Unsupported alert channel: ${channel}`);
}

export async function sendWatchAlert({channel='none',targetUrl='',telegramToken,telegramChatId='',monitor={},run={},diff={}},{fetchImpl=fetch,lookupAll,timeoutMs=10000}={}){
 if(!channel||channel==='none')return {sent:false,skipped:true,channel:'none'};
 const text=formatWatchAlertText(monitor,run,diff);

 if(channel==='webhook'||channel==='slack'){
  await assertSafePublicUrl(targetUrl,{lookupAll});
  const payload=channel==='slack'
   ?{text}
   :{
     event:'reproleaf.watch.alert',
     monitor:{id:monitor.id??null,name:monitor.name||'',origin:monitor.origin||run.origin||''},
     summary:run.summary||{},
     diff,
     text,
     checkedAt:run.checkedAt||new Date().toISOString()
    };
  try{
   const res=await fetchImpl(targetUrl,{
    method:'POST',
    headers:{'Content-Type':'application/json','User-Agent':'ReproleafWatch/1.0'},
    body:JSON.stringify(payload),
    signal:AbortSignal.timeout(timeoutMs),
    redirect:'error'
   });
   return {
    sent:res.ok,
    channel,
    status:res.status,
    ...(res.ok?{}:{error:`Alert endpoint returned HTTP ${res.status}`})
   };
  }catch(err){
   return {sent:false,channel,status:0,error:String(err?.message||'Alert delivery failed')};
  }
 }

 if(channel==='telegram'){
  const chat=String(telegramChatId||targetUrl||'').trim();
  if(!TELEGRAM_CHAT_RE.test(chat)){
   return {sent:false,channel:'telegram',status:0,error:'Invalid Telegram chat ID.'};
  }
  const token=String(telegramToken!==undefined?telegramToken:(process.env.REPROLEAF_TELEGRAM_BOT_TOKEN||'')).trim();
  if(!TELEGRAM_TOKEN_RE.test(token)){
   return {sent:false,channel:'telegram',status:0,error:'Missing or invalid REPROLEAF_TELEGRAM_BOT_TOKEN.'};
  }
  await assertSafePublicUrl('https://api.telegram.org',{lookupAll});
  const endpoint=`https://api.telegram.org/bot${token}/sendMessage`;
  try{
   const res=await fetchImpl(endpoint,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({chat_id:chat,text,disable_web_page_preview:true}),
    signal:AbortSignal.timeout(timeoutMs),
    redirect:'error'
   });
   return {
    sent:res.ok,
    channel:'telegram',
    status:res.status,
    ...(res.ok?{}:{error:`Telegram API returned HTTP ${res.status}`})
   };
  }catch{
   return {sent:false,channel:'telegram',status:0,error:'Telegram delivery request failed.'};
  }
 }

 return {sent:false,channel,status:0,error:`Unsupported alert channel: ${channel}`};
}
