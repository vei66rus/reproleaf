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
 if(channel==='webhook'||channel==='slack'||channel==='discord'){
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

 if(channel==='webhook'||channel==='slack'||channel==='discord'){
  await assertSafePublicUrl(targetUrl,{lookupAll});
  let payload;
  if(channel==='slack'){
   payload={text};
  }else if(channel==='discord'){
   const isAlert=!run?.ok||diff?.hasRegressions;
   const isChanged=!isAlert&&Boolean(diff?.hasChanges);
   const embedColor=isAlert?0xdc2626:(isChanged?0xd97706:0x15803d);
   const statusLabel=isAlert?'ALERT':(isChanged?'CHANGED':'OK');
   payload={
    content:text.slice(0,1900),
    embeds:[{
     title:`[Reproleaf Watch ${statusLabel}] ${String(monitor?.name||monitor?.origin||'Site Monitor').slice(0,200)}`,
     description:text.slice(0,1800),
     color:embedColor,
     fields:[
      {name:'Origin',value:String(run?.origin||monitor?.origin||'-').slice(0,256),inline:true},
      {name:'Routes',value:`${run?.summary?.checkedRoutes??0}/${run?.summary?.totalRoutes??0}`,inline:true},
      {name:'Errors / Changes',value:`${run?.summary?.errors??0} / ${diff?.changes?.length??0}`,inline:true}
     ],
     timestamp:run?.checkedAt||new Date().toISOString()
    }]
   };
  }else{
   payload={
    event:'reproleaf.watch.alert',
    monitor:{id:monitor.id??null,name:monitor.name||'',origin:monitor.origin||run.origin||''},
    summary:run.summary||{},
    diff,
    text,
    checkedAt:run.checkedAt||new Date().toISOString()
   };
  }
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

function normHost(rawOrigin){
 const clean=String(rawOrigin||'').trim();
 if(!clean)return '';
 try{return new URL(clean).hostname.replace(/^www\./i,'').toLowerCase();}catch{return clean.replace(/^www\./i,'').toLowerCase();}
}

export function buildWatchDigest({monitors=[],runsByMonitor=new Map(),originFilter=''}={}){
 const filterHost=normHost(originFilter);
 const activeMonitors=(Array.isArray(monitors)?monitors:[]).filter(m=>!filterHost||normHost(m.origin)===filterHost);

 let enabledCount=0;
 let alertMonitors=0;
 let changedMonitors=0;
 let healthyMonitors=0;
 let totalRuns=0;
 let passedRuns=0;
 let totalChanges=0;
 let totalErrors=0;
 let totalWarnings=0;
 const recentEvents=[];

 for(const m of activeMonitors){
  if(m.enabled)enabledCount+=1;
  const st=String(m.lastStatus||'pending').toLowerCase();
  if(st==='alert')alertMonitors+=1;
  else if(st==='changed')changedMonitors+=1;
  else if(st==='ok')healthyMonitors+=1;

  const runs=runsByMonitor instanceof Map?(runsByMonitor.get(m.id)||[]):(runsByMonitor[m.id]||[]);
  for(const r of runs){
   totalRuns+=1;
   if(r.ok)passedRuns+=1;
   totalErrors+=Number(r.errors||0);
   totalWarnings+=Number(r.warnings||0);
   const changes=Array.isArray(r.diff?.changes)?r.diff.changes:[];
   totalChanges+=changes.length;
   const checkedAt=String(r.createdAt||r.run?.checkedAt||'');
   for(const c of changes){
    recentEvents.push({
     monitorId:m.id,
     monitorName:m.name||m.origin||`#${m.id}`,
     origin:m.origin,
     runId:r.id,
     checkedAt,
     severity:c.severity||'warning',
     type:c.type||'CHANGE',
     url:c.url||m.origin,
     before:String(c.before??'-'),
     after:String(c.after??'-')
    });
   }
   const findings=Array.isArray(r.run?.findings)?r.run.findings:[];
   for(const f of findings){
    if(f.severity!=='error'&&changes.length>0)continue;
    if(f.severity==='error'){
     recentEvents.push({
      monitorId:m.id,
      monitorName:m.name||m.origin||`#${m.id}`,
      origin:m.origin,
      runId:r.id,
      checkedAt,
      severity:'error',
      type:String(f.code||'FINDING'),
      url:String(f.url||m.origin),
      before:'healthy',
      after:String(f.message||f.code||'error').slice(0,120)
     });
    }
   }
  }
 }

 recentEvents.sort((a,b)=>(b.checkedAt||'').localeCompare(a.checkedAt||'')||(Number(b.runId||0)-Number(a.runId||0)));
 const trimmedEvents=recentEvents.slice(0,40);
 const passRatePct=totalRuns>0?Math.round((passedRuns/totalRuns)*1000)/10:100;

 const summary={
  monitorCount:activeMonitors.length,
  enabledCount,
  alertMonitors,
  changedMonitors,
  healthyMonitors,
  totalRuns,
  passedRuns,
  passRatePct,
  totalChanges,
  totalErrors,
  totalWarnings
 };

 const mdLines=[
  `# Reproleaf 24/7 Watch Digest${filterHost?` (${filterHost})`:''}`,
  `- Monitors: ${summary.monitorCount} (${summary.enabledCount} enabled, ${summary.alertMonitors} alerting, ${summary.changedMonitors} changed, ${summary.healthyMonitors} ok)`,
  `- Check Pass Rate: ${summary.passRatePct}% (${summary.passedRuns}/${summary.totalRuns} runs)`,
  `- Logged Changes: ${summary.totalChanges} | Errors: ${summary.totalErrors} | Warnings: ${summary.totalWarnings}`
 ];
 if(trimmedEvents.length>0){
  mdLines.push('','## Recent Regressions & Changes');
  for(const ev of trimmedEvents.slice(0,12)){
   mdLines.push(`- [${String(ev.severity).toUpperCase()}] ${ev.type} on ${ev.url}: ${ev.before} -> ${ev.after} (${String(ev.checkedAt).slice(0,16).replace('T',' ')})`);
  }
 }

 return {
  originFilter:originFilter||'',
  summary,
  recentEvents:trimmedEvents,
  digestMarkdown:mdLines.join('\n')
 };
}

function mapIntervalToCron(intervalMinutes){
 const mins=Math.max(15,Math.min(10080,Number(intervalMinutes||60)||60));
 if(mins<=15)return '*/15 * * * *';
 if(mins<=30)return '*/30 * * * *';
 if(mins<=60)return '0 * * * *';
 if(mins<=360)return '0 */6 * * *';
 if(mins<=720)return '0 */12 * * *';
 return '0 6 * * *';
}

function sanitizeEnvValue(raw,fallback=''){
 return String(raw??fallback).replace(/[\r\n\0]+/g,' ').replace(/\$\{\{|\}\}/g,'').trim();
}

export function buildGitHubActionsWatchWorkflow(monitor={}){
 let safeOrigin='https://example.com';
 let hostSlug='site';
 try{
  const parsed=new URL(String(monitor.origin||'').trim());
  if(parsed.protocol==='http:'||parsed.protocol==='https:'){
   safeOrigin=parsed.origin;
   hostSlug=parsed.hostname.replace(/^www\./i,'').toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/^-|-$/g,'')||'site';
  }
 }catch{}
 const routesList=(Array.isArray(monitor.routes)&&monitor.routes.length?monitor.routes:['/'])
  .slice(0,25)
  .map(r=>sanitizeEnvValue(r,'/').replace(/,/g,''))
  .filter(Boolean);
 const routesCsv=routesList.join(',')||'/';
 const maxTtfb=Math.round(Math.max(100,Math.min(30000,Number(monitor.maxTtfbMs||2000)||2000)));
 const cron=mapIntervalToCron(monitor.intervalMinutes);
 const channel=String(monitor.alertChannel||'none').toLowerCase();
 const checkLlmsFlag=monitor.checkLlmsTxt!==false&&monitor.checkLlms!==false?' --check-llms':'';
 const workflowName=sanitizeEnvValue(monitor.name||`Reproleaf Watch ${hostSlug}`,`Reproleaf Watch ${hostSlug}`).replace(/["'\\]/g,'').slice(0,80);
 const filename=`.github/workflows/reproleaf-watch-${hostSlug}.yml`;

 const requiredSecrets=[];
 if(channel==='slack')requiredSecrets.push('REPROLEAF_SLACK_WEBHOOK');
 else if(channel==='discord')requiredSecrets.push('REPROLEAF_DISCORD_WEBHOOK');
 else if(channel==='webhook')requiredSecrets.push('REPROLEAF_WEBHOOK_URL');
 else if(channel==='telegram')requiredSecrets.push('REPROLEAF_TELEGRAM_CHAT_ID','REPROLEAF_TELEGRAM_BOT_TOKEN');

 const alertLines=[];
 if(channel==='slack'){
  alertLines.push('          ALERT_ARGS=()');
  alertLines.push('          if [ -n "${REPROLEAF_SLACK_WEBHOOK:-}" ]; then ALERT_ARGS+=(--slack "$REPROLEAF_SLACK_WEBHOOK"); fi');
 }else if(channel==='discord'){
  alertLines.push('          ALERT_ARGS=()');
  alertLines.push('          if [ -n "${REPROLEAF_DISCORD_WEBHOOK:-}" ]; then ALERT_ARGS+=(--discord "$REPROLEAF_DISCORD_WEBHOOK"); fi');
 }else if(channel==='webhook'){
  alertLines.push('          ALERT_ARGS=()');
  alertLines.push('          if [ -n "${REPROLEAF_WEBHOOK_URL:-}" ]; then ALERT_ARGS+=(--webhook "$REPROLEAF_WEBHOOK_URL"); fi');
 }else if(channel==='telegram'){
  alertLines.push('          ALERT_ARGS=()');
  alertLines.push('          if [ -n "${REPROLEAF_TELEGRAM_CHAT_ID:-}" ] && [ -n "${REPROLEAF_TELEGRAM_BOT_TOKEN:-}" ]; then ALERT_ARGS+=(--telegram-chat "$REPROLEAF_TELEGRAM_CHAT_ID"); fi');
 }

 const envLines=[
  `          REPROLEAF_ORIGIN: ${JSON.stringify(safeOrigin)}`,
  `          REPROLEAF_ROUTES: ${JSON.stringify(routesCsv)}`,
  `          REPROLEAF_MAX_TTFB: ${JSON.stringify(String(maxTtfb))}`
 ];
 if(channel==='slack')envLines.push('          REPROLEAF_SLACK_WEBHOOK: ${{ secrets.REPROLEAF_SLACK_WEBHOOK }}');
 if(channel==='discord')envLines.push('          REPROLEAF_DISCORD_WEBHOOK: ${{ secrets.REPROLEAF_DISCORD_WEBHOOK }}');
 if(channel==='webhook')envLines.push('          REPROLEAF_WEBHOOK_URL: ${{ secrets.REPROLEAF_WEBHOOK_URL }}');
 if(channel==='telegram'){
  envLines.push('          REPROLEAF_TELEGRAM_CHAT_ID: ${{ secrets.REPROLEAF_TELEGRAM_CHAT_ID }}');
  envLines.push('          REPROLEAF_TELEGRAM_BOT_TOKEN: ${{ secrets.REPROLEAF_TELEGRAM_BOT_TOKEN }}');
 }

 const runCmd=alertLines.length
  ? [
     ...alertLines,
     `          npx -y reproleaf@latest watch --origin "$REPROLEAF_ORIGIN" --routes "$REPROLEAF_ROUTES" --allow-network${checkLlmsFlag} --max-ttfb "$REPROLEAF_MAX_TTFB" "\${ALERT_ARGS[@]}"`
    ]
  : [
     `          npx -y reproleaf@latest watch --origin "$REPROLEAF_ORIGIN" --routes "$REPROLEAF_ROUTES" --allow-network${checkLlmsFlag} --max-ttfb "$REPROLEAF_MAX_TTFB"`
    ];

 const yaml=[
  `name: ${JSON.stringify(workflowName)}`,
  'on:',
  '  schedule:',
  `    - cron: '${cron}'`,
  '  workflow_dispatch: {}',
  'permissions:',
  '  contents: read',
  'jobs:',
  '  reproleaf-watch:',
  '    runs-on: ubuntu-latest',
  '    timeout-minutes: 10',
  '    steps:',
  '      - uses: actions/setup-node@v4',
  '        with:',
  "          node-version: '22'",
  '      - name: Run Reproleaf Watch',
  '        env:',
  ...envLines,
  '        run: |',
  ...runCmd
 ].join('\n')+'\n';

 return {
  monitorId:monitor.id??null,
  origin:safeOrigin,
  cron,
  channel,
  filename,
  requiredSecrets,
  yaml
 };
}
