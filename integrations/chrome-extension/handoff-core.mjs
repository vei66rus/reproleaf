export const extCopy={
 ru:{
  badge:'activeTab only',
  note:'Чтение активной вкладки только по клику. Нулевая сетевая телеметрия.',
  inspectBtn:'Обновить',
  sidePanelBtn:'Side Panel',
  extractBtn:'SERP / Конкурент JSON',
  copyPacketBtn:'Пакет Reproleaf',
  copyPromptBtn:'Промпт для Cursor / Claude',
  copyBriefBtn:'SERP ТЗ / Brief',
  openWebBtn:'Открыть на evolkov.tech',
  tabInspect:'Обзор',
  tabExtract:'SERP',
  tabs:{
   overview:'Обзор',
   analytics:'Аналитика',
   donor:'Донор / PBN',
   headings:'Заголовки',
   links:'Ссылки',
   images:'Картинки',
   schema:'Schema',
   social:'Соцсети',
   geo:'AI и GEO',
   serp:'SERP',
   saved:'Сохранённые',
   searchTools:'Поиск / SERP'
  },
  langLabel:'EN',
  saveUrlBtn:'+ Сохранить URL',
  savedUrlBtn:'Сохранено',
  copyUrlsBtn:'Копировать URL',
  clearAllBtn:'Очистить',
  savedEmpty:'Нет сохранённых URL. Нажмите «+ Сохранить URL», чтобы добавить текущую страницу.',
  savedAdded:'URL добавлен в сохранённые.',
  savedCleared:'Список сохранённых URL очищен.',
  urlsCopied:'Список URL скопирован.',
  searchSettingsTitle:'Настройки выдачи SERP',
  positionNumbersLabel:'Номера позиций (#1..#10)',
  applySerpBtn:'Применить к SERP',
  clearSerpBtn:'Снять разметку',
  exportSerpCsvBtn:'Экспорт SERP CSV',
  localSimTitle:'Симулятор локального поиска',
  resetBtn:'Сброс',
  queryLabel:'Запрос',
  queryPlaceholder:'Введите поисковый запрос…',
  locationLabel:'Локация',
  customLocationPlaceholder:'Например: Austin,Texas,United States',
  domainLabel:'Домен',
  languageLabel:'Язык',
  deviceLabel:'Устройство',
  searchBtn:'Поиск',
  copyUrlBtn:'Копировать URL',
  highlightResultsTitle:'Подсветка доменов в выдаче',
  highlightPlaceholder:'Один домен или путь на строку (например: evolkov.tech)',
  serpOverlayDone:'Разметка SERP применена:',
  serpOverlayNotSerp:'Откройте страницу результатов Google Search, чтобы пронумеровать и подсветить позиции.',
  serpOverlayCleared:'Разметка SERP снята.',
  urlCopied:'URL поиска скопирован в буфер обмена.',
  enterQueryMsg:'Введите поисковый запрос для запуска симулятора.',
  deviceNote:'Открывается чистый деперсонализированный URL (pws=0, UULE). Для мобильного UA используйте DevTools Device Toolbar.',
  reading:'Чтение DOM активной вкладки…',
  sidePanelEmpty:'Откройте страницу и нажмите на иконку Reproleaf или «Обновить» для анализа вкладки.',
  sidePanelOpened:'Боковая панель открыта.',
  noTab:'Активная вкладка недоступна.',
  readFail:'Не удалось прочитать DOM этой вкладки.',
  blocked:'Браузер ограничил доступ к системной странице.',
  doneInspect:'Анализ завершён: SEO, ссылки, Schema, DOM и AI-видимость.',
  doneExtractSerp:'Извлечена SERP-выдача для кластеризатора Reproleaf.',
  doneExtractComp:'Извлечён профиль страницы для SERP Gap Analyzer.',
  doneGeoProbe:'Проверены /robots.txt и /llms.txt текущего домена.',
  failGeoProbe:'Не удалось загрузить /robots.txt или /llms.txt.',
  checkLinksBtn:'Проверить ссылки',
  checkingLinks:'Проверка внутренних URL…',
  doneCheckLinks:'Проверка внутренних ссылок завершена:',
  diffBtn:'Headers и JS Diff',
  runningDiff:'Сравнение Raw HTML vs DOM…',
  doneDiff:'HTTP-заголовки и JS Diff обновлены.',
  failDiff:'Не удалось загрузить Raw HTML.',
  hlLcpBtn:'Подсветить LCP',
  hlOversizedBtn:'Подсветить Oversized',
  hlBrokenBtn:'Подсветить битые',
  copiedPacket:'JSON-пакет скопирован в буфер обмена.',
  copiedPrompt:'Промпт замечаний для AI-редактора скопирован.',
  copiedBrief:'SERP-бриф (Markdown ТЗ) скопирован в буфер обмена.',
  copiedOutline:'Структура заголовков (Markdown) скопирована.',
  copiedCsv:'CSV-таблица скопирована в буфер обмена.',
  copiedJsonLd:'JSON-LD разметка скопирована в буфер обмена.',
  copiedAndWeb:'Отчёт скопирован. Открыта веб-панель evolkov.tech.',
  copyFail:'Не удалось скопировать в буфер обмена.',
  hlDone:'Подсвечено элементов на странице:',
  hlCleared:'Подсветка на странице снята.',
  mHeadings:'Заголовки',
  mWords:'Слов',
  mIssues:'Замечания',
  okEmpty:'Критических замечаний по структуре, JSON-LD и AI-видимости не обнаружено.',
  serpFoundPrefix:'SERP:',
  analyticsTitle:'Аналитика и графики страницы',
  downloadHtmlBtn:'Скачать HTML-отчёт',
  clearHistoryBtn:'Очистить историю',
  reportDownloaded:'HTML-отчёт сохранён.',
  historyCleared:'История аудитов URL очищена.',
  historyNeedTwo:'Повторно просканируйте страницу для графика динамики (сейчас зафиксирован 1 срез).',
  compareMetricScores:'Оценки',
  compareMetricWords:'Слова',
  compareMetricLcp:'LCP (мс)',
  compareTitle:'Сравнение сохранённых страниц',
  downloadCardBtn:'Карточка аудита (PNG)',
  sendWorkbenchBtn:'В Workbench',
  cardDownloaded:'Карточка аудита сохранена.',
  workbenchSent:'Данные отправлены в локальный Reproleaf Workbench.',
  workbenchOffline:'Локальный Workbench не найден на 127.0.0.1:4179. Запустите: npx reproleaf ui',
  hlToxicBtn:'Подсветить токсичные/платные',
  copyDonorMdBtn:'Скопировать MD-отчёт донора',
  copyDonorJsonBtn:'Скопировать Donor JSON',
  openDeepDonorWebBtn:'RDAP + Wayback на evolkov.tech',
  openExplorerWebBtn:'Site Explorer на evolkov.tech',
  serpBarLabel:'Панель действий в выдаче SERP (домен + кнопка)',
  copiedDonorMd:'Markdown-отчёт по донору скопирован.',
  copiedDonorJson:'JSON-отчёт донора скопирован.'
 },
 en:{
  badge:'activeTab only',
  note:'Inspects the active tab only on click. Zero background collection or network sends.',
  inspectBtn:'Refresh',
  sidePanelBtn:'Side Panel',
  extractBtn:'Extract SERP / Competitor',
  copyPacketBtn:'Copy Reproleaf JSON',
  copyPromptBtn:'Copy Prompt for Cursor / Claude',
  copyBriefBtn:'Copy SERP Brief',
  openWebBtn:'Open in evolkov.tech',
  tabInspect:'Overview',
  tabExtract:'SERP',
  tabs:{
   overview:'Overview',
   analytics:'Analytics',
   donor:'Donor / PBN',
   headings:'Headings',
   links:'Links',
   images:'Images',
   schema:'Schema',
   social:'Social',
   geo:'AI & GEO',
   serp:'SERP',
   saved:'Saved URLs',
   searchTools:'Search tools'
  },
  langLabel:'RU',
  saveUrlBtn:'+ Save URL',
  savedUrlBtn:'Saved',
  copyUrlsBtn:'Copy URLs',
  clearAllBtn:'Clear all',
  savedEmpty:'No saved URLs yet. Click "+ Save URL" on any page to bookmark it for comparison.',
  savedAdded:'Page saved to Saved URLs.',
  savedCleared:'Saved URLs cleared.',
  urlsCopied:'Saved URLs copied to clipboard.',
  searchSettingsTitle:'Search settings',
  positionNumbersLabel:'Position numbers',
  applySerpBtn:'Apply to SERP',
  clearSerpBtn:'Clear SERP',
  exportSerpCsvBtn:'Export SERP CSV',
  localSimTitle:'Local search simulator',
  resetBtn:'Reset',
  queryLabel:'Query',
  queryPlaceholder:'Enter search query…',
  locationLabel:'Location',
  customLocationPlaceholder:'e.g. Austin,Texas,United States',
  domainLabel:'Domain',
  languageLabel:'Language',
  deviceLabel:'Device',
  searchBtn:'Search',
  copyUrlBtn:'Copy URL',
  highlightResultsTitle:'Highlight results',
  highlightPlaceholder:'One domain or path per line (e.g. evolkov.tech)',
  serpOverlayDone:'SERP overlay applied:',
  serpOverlayNotSerp:'Open a Google Search results page to apply position badges and domain highlights.',
  serpOverlayCleared:'SERP overlay cleared.',
  urlCopied:'Simulated search URL copied to clipboard.',
  enterQueryMsg:'Enter a search query before running the simulator.',
  deviceNote:'Opens a clean depersonalized URL (pws=0, UULE). Pair with DevTools Device Toolbar for mobile UA emulation.',
  reading:'Reading active tab DOM…',
  sidePanelEmpty:'Navigate to any page and click the Reproleaf toolbar icon or Refresh to inspect.',
  sidePanelOpened:'Side panel opened.',
  noTab:'Active tab is unavailable.',
  readFail:'Failed to read active tab DOM.',
  blocked:'Browser restricted access to this internal tab.',
  doneInspect:'Inspection complete: Overview, Headings, Links, Images, Schema, Social & AI/GEO.',
  doneExtractSerp:'Extracted live SERP results for Reproleaf SERP clusterer.',
  doneExtractComp:'Extracted competitor profile for Reproleaf SERP Gap Analyzer.',
  doneGeoProbe:'Fetched /robots.txt and /llms.txt for the active origin.',
  failGeoProbe:'Unable to fetch /robots.txt or /llms.txt.',
  checkLinksBtn:'Check Internal Links',
  checkingLinks:'Checking internal URLs…',
  doneCheckLinks:'Checked internal links:',
  diffBtn:'Run JS Diff & Headers',
  runningDiff:'Fetching Raw HTML for diff…',
  doneDiff:'HTTP headers and Raw vs JS diff ready.',
  failDiff:'Unable to fetch Raw HTML.',
  hlLcpBtn:'Highlight LCP',
  hlOversizedBtn:'Highlight Oversized',
  hlBrokenBtn:'Highlight Broken',
  copiedPacket:'JSON packet copied to clipboard.',
  copiedPrompt:'Fix prompt for AI editor copied to clipboard.',
  copiedBrief:'SERP Markdown brief copied to clipboard.',
  copiedOutline:'Headings outline (Markdown) copied to clipboard.',
  copiedCsv:'CSV table copied to clipboard.',
  copiedJsonLd:'JSON-LD markup copied to clipboard.',
  copiedAndWeb:'Sanitized packet copied. Opened evolkov.tech web panel.',
  copyFail:'Clipboard write failed.',
  hlDone:'Highlighted elements on page:',
  hlCleared:'Cleared on-page highlights.',
  mHeadings:'Headings',
  mWords:'Words',
  mIssues:'Findings',
  okEmpty:'No structural SEO, JSON-LD, DOM perf or AI-visibility issues detected.',
  serpFoundPrefix:'SERP:',
  analyticsTitle:'Page Analytics & Charts',
  downloadHtmlBtn:'Download HTML Report',
  clearHistoryBtn:'Clear History',
  reportDownloaded:'Standalone HTML audit report downloaded.',
  historyCleared:'Audit history for this URL cleared.',
  historyNeedTwo:'Re-inspect this page after changes to plot live score and speed drift (1 snapshot recorded).',
  compareMetricScores:'Scores',
  compareMetricWords:'Words',
  compareMetricLcp:'LCP (ms)',
  compareTitle:'Saved Pages Comparison',
  downloadCardBtn:'Audit Card (PNG)',
  sendWorkbenchBtn:'Send to Workbench',
  cardDownloaded:'Shareable audit card saved.',
  workbenchSent:'Sent to local Reproleaf Workbench.',
  workbenchOffline:'Local Workbench not detected on 127.0.0.1:4179. Run: npx reproleaf ui',
  hlToxicBtn:'Highlight Toxic / Paid',
  copyDonorMdBtn:'Copy Donor MD Report',
  copyDonorJsonBtn:'Copy Donor JSON',
  openDeepDonorWebBtn:'Deep RDAP + Wayback on evolkov.tech',
  openExplorerWebBtn:'Open in Site Explorer',
  serpBarLabel:'SERP action bar & summary overlay',
  copiedDonorMd:'Donor Markdown report copied.',
  copiedDonorJson:'Donor vetting JSON copied.'
 }
};

export function resolveWebPanelUrl(locale='en',toolSlug='geo-readiness-checker'){
 const cleanSlug=String(toolSlug||'geo-readiness-checker').replace(/[^a-z0-9-]/gi,'')||'geo-readiness-checker';
 return locale==='ru'
  ?`https://evolkov.tech/tools/${cleanSlug}/`
  :`https://evolkov.tech/en/tools/${cleanSlug}/`;
}

export function buildWebSuiteDeepLink(locale='en',mode='explorer',target=''){
 const base=locale==='ru'?'https://evolkov.tech/tools/reproleaf/':'https://evolkov.tech/en/tools/reproleaf/';
 const raw=String(target||'').trim();
 if(!raw)return `${base}#url-check`;
 if(/^[a-z][a-z0-9+.-]*:/i.test(raw)&&!/^https?:\/\//i.test(raw))return `${base}#url-check`;
 try{
  const parsed=new URL(/^https?:\/\//i.test(raw)?raw:`https://${raw}`);
  if((parsed.protocol!=='http:'&&parsed.protocol!=='https:')||parsed.username||parsed.password)return `${base}#url-check`;
  const host=parsed.hostname.toLowerCase().replace(/^www\./,'');
  if(!host||!host.includes('.')||!/^[a-z0-9.-]{2,253}$/.test(host))return `${base}#url-check`;
  if(mode==='donor'){
   return `${base}?mode=donor&url=${encodeURIComponent(parsed.href)}#url-check`;
  }
  return `${base}?mode=explorer&domain=${encodeURIComponent(host)}#url-check`;
 }catch{
  return `${base}#url-check`;
 }
}

const CHAR_NARROW=new Set(['i','l','I','j','t','f','r','.',',',':',';','!','|','\'',' ']);
const CHAR_WIDE=new Set(['m','w','M','W','G','O','Q','D','Ж','Ш','Щ','Ф','Ю']);

export function estimateSerpPixelWidth(text,fontPx=20){
 const str=String(text||'');
 if(!str)return 0;
 const scale=Number(fontPx||20)/16;
 let units=0;
 for(const ch of str){
  if(ch===' ')units+=4.4;
  else if(CHAR_NARROW.has(ch))units+=5.0;
  else if(CHAR_WIDE.has(ch))units+=13.2;
  else if((ch>='A'&&ch<='Z')||(ch>='А'&&ch<='Я'))units+=10.9;
  else if(ch>='\u4e00'&&ch<='\u9fff')units+=15.0;
  else units+=8.6;
 }
 return Math.round(units*scale);
}

export function computeRawVsRenderedDiff(rawDoc,renderedSnapshot){
 const raw=rawDoc?.raw||rawDoc||{};
 const snap=renderedSnapshot||{};
 const renderedH1=Array.isArray(snap.headings)
  ?(snap.headings.find(h=>Number(h?.level)===1)?.text||'')
  :'';
 const renderedInternalCount=Array.isArray(snap.links)
  ?snap.links.filter(l=>l&&l.isInternal).length
  :0;
 const rawTypes=Array.isArray(raw.jsonLdTypes)?raw.jsonLdTypes:[];
 const renderedTypes=Array.isArray(snap.jsonLdTypes)?snap.jsonLdTypes:[];
 const rawWords=Number(raw.wordCount||0);
 const renderedWords=Number(snap.wordCount||0);
 const hiddenWithoutJsPct=renderedWords>0
  ?Math.max(0,Math.round(((renderedWords-rawWords)/renderedWords)*100))
  :0;

 const norm=v=>String(v||'').replace(/\s+/g,' ').trim();
 const rows=[
  {field:'Title',raw:norm(raw.title),rendered:norm(snap.title)},
  {field:'Description',raw:norm(raw.description),rendered:norm(snap.description)},
  {field:'Canonical',raw:norm(raw.canonical),rendered:norm(snap.canonical)},
  {field:'Robots Meta',raw:norm(raw.robots),rendered:norm(snap.robots)},
  {field:'H1',raw:norm(raw.h1),rendered:norm(renderedH1)},
  {field:'Visible Words',raw:String(rawWords),rendered:String(renderedWords)},
  {field:'Internal Links',raw:String(Number(raw.internalLinksCount||0)),rendered:String(renderedInternalCount)},
  {field:'JSON-LD Types',raw:rawTypes.join(', '),rendered:renderedTypes.join(', ')}
 ].map(r=>({...r,changed:r.raw!==r.rendered}));

 const warnings=[];
 if(norm(raw.title)!==norm(snap.title)&&norm(snap.title))warnings.push('JS_MUTATED_TITLE');
 if(norm(raw.canonical)!==norm(snap.canonical)&&norm(snap.canonical))warnings.push('JS_INJECTED_CANONICAL');
 if(norm(raw.robots)!==norm(snap.robots))warnings.push('JS_CHANGED_ROBOTS');
 if(hiddenWithoutJsPct>=30)warnings.push('JS_HIDDEN_CONTENT');
 if(rawTypes.length===0&&renderedTypes.length>0)warnings.push('JS_INJECTED_SCHEMA');

 return {
  rows,
  hiddenWithoutJsPct,
  warnings,
  changedCount:rows.filter(r=>r.changed).length
 };
}

const AI_BOT_CATALOG=[
 {agent:'OAI-SearchBot',role:'search'},
 {agent:'PerplexityBot',role:'search'},
 {agent:'Claude-SearchBot',role:'search'},
 {agent:'ClaudeBot',role:'search'},
 {agent:'Applebot',role:'search'},
 {agent:'GPTBot',role:'training'},
 {agent:'Google-Extended',role:'training'},
 {agent:'CCBot',role:'training'},
 {agent:'Bytespider',role:'training'},
 {agent:'anthropic-ai',role:'training'}
];

export function parseRobotsAiRules(robotsTxt){
 const raw=String(robotsTxt||'');
 if(!raw.trim()){
  return {
   present:false,
   bots:AI_BOT_CATALOG.map(b=>({...b,status:'allowed',matchedRule:'(no robots.txt)'})),
   searchAllowedCount:AI_BOT_CATALOG.filter(b=>b.role==='search').length,
   searchBlockedCount:0,
   trainingBlockedCount:0
  };
 }

 const groups=[];
 let currentAgents=[];
 let currentRules=[];
 let hasRulesInGroup=false;

 const flushGroup=()=>{
  if(currentAgents.length>0){
   groups.push({agents:currentAgents,rules:currentRules});
  }
  currentAgents=[];
  currentRules=[];
  hasRulesInGroup=false;
 };

 for(const rawLine of raw.split(/\r?\n/)){
  const cleaned=rawLine.split('#')[0].trim();
  if(!cleaned){
   if(hasRulesInGroup)flushGroup();
   continue;
  }
  const colonIdx=cleaned.indexOf(':');
  if(colonIdx<=0)continue;
  const field=cleaned.slice(0,colonIdx).trim().toLowerCase();
  const value=cleaned.slice(colonIdx+1).trim();
  if(field==='user-agent'){
   if(hasRulesInGroup)flushGroup();
   if(value)currentAgents.push(value.toLowerCase());
  }else if(field==='allow'||field==='disallow'){
   hasRulesInGroup=true;
   if(currentAgents.length>0){
    currentRules.push({type:field,path:value});
   }
  }
 }
 flushGroup();

 const compileRobotsRule=pattern=>{
  const hasEnd=pattern.endsWith('$');
  const body=hasEnd?pattern.slice(0,-1):pattern;
  const regexBody=body.split('*').map(part=>part.replace(/[.+?^${}()|[\]\\]/g,'\\$&')).join('.*');
  return {regex:new RegExp(`^${regexBody}${hasEnd?'$':''}`),len:pattern.length};
 };

 const evalPath=(rules,targetPath='/')=>{
  let best=null;
  for(const rule of rules){
   if(!rule.path)continue;
   const compiled=compileRobotsRule(rule.path);
   if(!compiled.regex.test(targetPath))continue;
   const len=compiled.len;
   if(!best||len>best.len||(len===best.len&&rule.type==='allow'&&best.type==='disallow')){
    best={type:rule.type,len,raw:`${rule.type==='allow'?'Allow':'Disallow'}: ${rule.path}`};
   }
  }
  if(!best)return {blocked:false,matchedRule:'(default allow)'};
  return {blocked:best.type==='disallow',matchedRule:best.raw};
 };

 const bots=AI_BOT_CATALOG.map(entry=>{
  const lower=entry.agent.toLowerCase();
  const exactRules=[];
  const wildcardRules=[];
  for(const g of groups){
   if(g.agents.includes(lower))exactRules.push(...g.rules);
   else if(g.agents.includes('*'))wildcardRules.push(...g.rules);
  }
  const applicable=exactRules.length>0?exactRules:wildcardRules;
  const res=evalPath(applicable,'/');
  return {
   agent:entry.agent,
   role:entry.role,
   status:res.blocked?'blocked':'allowed',
   matchedRule:res.matchedRule
  };
 });

 return {
  present:true,
  bots,
  searchAllowedCount:bots.filter(b=>b.role==='search'&&b.status==='allowed').length,
  searchBlockedCount:bots.filter(b=>b.role==='search'&&b.status==='blocked').length,
  trainingBlockedCount:bots.filter(b=>b.role==='training'&&b.status==='blocked').length
 };
}

export function classifyLlmsResponse({status=null,contentType='',text=''}={}){
 const rawText=String(text||'');
 const lowerCt=String(contentType||'').toLowerCase();
 if(status===null||status>=400||!rawText.trim()){
  return {present:false,valid:false,soft404:false,status,title:null,linkCount:0,summary:''};
 }
 if(lowerCt.includes('html')||/^\s*(?:<!doctype\s+html|<html\b)/i.test(rawText)){
  return {present:false,valid:false,soft404:true,status,title:null,linkCount:0,summary:''};
 }
 const titleMatch=rawText.match(/^#\s+(.+)$/m);
 const summaryMatch=rawText.match(/^>\s+(.+)$/m);
 const linkMatches=rawText.match(/\[[^\]]+\]\(https?:\/\/[^)]+\)/g)||[];
 const title=titleMatch?titleMatch[1].trim():null;
 const linkCount=linkMatches.length;
 return {
  present:true,
  valid:Boolean(title&&linkCount>0),
  soft404:false,
  status,
  title,
  linkCount,
  summary:summaryMatch?summaryMatch[1].trim():''
 };
}

export function formatHeadingsOutline(headings){
 return (Array.isArray(headings)?headings:[])
  .filter(h=>h&&Number.isInteger(h.level)&&h.level>=1&&h.level<=6&&String(h.text||'').trim())
  .map(h=>`${'  '.repeat(h.level-1)}- H${h.level}: ${String(h.text).replace(/\s+/g,' ').trim()}`)
  .join('\n');
}

function safeCsvCell(value){
 let text=String(value??'').replace(/[\r\n]+/g,' ').trim();
 if(/^[=+\-@\t\r]/.test(text)){
  text=`'${text}`;
 }
 if(/[",;]/.test(text)){
  return `"${text.replaceAll('"','""')}"`;
 }
 return text;
}

export function exportLinksCsv(links){
 const header=['type','rel','anchor','href'];
 const rows=(Array.isArray(links)?links:[]).map(l=>[
  l.isInternal?'internal':'external',
  l.rel||'',
  l.anchor||'',
  l.href||''
 ]);
 return [header,...rows].map(r=>r.map(safeCsvCell).join(',')).join('\n')+'\n';
}

export function exportImagesCsv(images){
 const header=['alt_status','alt','width','height','loading','src'];
 const rows=(Array.isArray(images)?images:[]).map(img=>[
  !img.hasAlt?'missing':(img.alt?'ok':'empty'),
  img.alt||'',
  img.width||img.naturalWidth||'',
  img.height||img.naturalHeight||'',
  img.loading||'',
  img.src||''
 ]);
 return [header,...rows].map(r=>r.map(safeCsvCell).join(',')).join('\n')+'\n';
}

export function evaluateTabAudit(snapshot,locale='ru'){
 const isRu=locale==='ru';
 const findings=[];
 const headings=Array.isArray(snapshot.headings)?snapshot.headings:[];
 const h1List=headings.filter(h=>h.level===1);

 if(!snapshot.title){
  findings.push({severity:'warning',code:'title-not-provided',message:isRu?'Отсутствует тег <title>.':'Missing <title> tag.'});
 }else if(snapshot.title.length>65){
  findings.push({severity:'warning',code:'title-too-long',message:isRu?`Длина title ${snapshot.title.length} симв. (возможна обрезка в SERP).`:`Title length is ${snapshot.title.length} chars (may truncate in SERP).`});
 }
 if(!snapshot.description){
  findings.push({severity:'warning',code:'description-not-provided',message:isRu?'Отсутствует meta[name="description"].':'Missing meta[name="description"].'});
 }
 if(!snapshot.canonical){
  findings.push({severity:'warning',code:'canonical-missing',message:isRu?'Не задан link[rel="canonical"].':'Missing link[rel="canonical"].'});
 }
 if(h1List.length!==1){
  findings.push({severity:'error',code:'h1-count',message:isRu?`Найдено H1: ${h1List.length} (нужен ровно 1).`:`Found ${h1List.length} H1 headings (expected exactly 1).`});
 }

 let prev=0;
 for(const h of headings){
  const lvl=Number(h?.level);
  if(!Number.isFinite(lvl))continue;
  const hText=String(h?.text||'');
  if(prev>0&&lvl>prev+1){
   findings.push({severity:'warning',code:'heading-level-gap',message:isRu?`Скачок уровня H${prev} -> H${lvl} («${hText.slice(0,50)}»).`:`Heading jump H${prev} -> H${lvl} ("${hText.slice(0,50)}").`});
  }
  prev=lvl;
 }

 const jsonLdTypes=Array.isArray(snapshot.jsonLdTypes)?snapshot.jsonLdTypes:[];
 if(snapshot.jsonLdErrors>0){
  findings.push({severity:'error',code:'jsonld-parse-error',message:isRu?`Битый JSON-LD блок: ${snapshot.jsonLdErrors}.`:`Invalid JSON-LD block count: ${snapshot.jsonLdErrors}.`});
 }else if(jsonLdTypes.length===0){
  findings.push({severity:'warning',code:'jsonld-missing',message:isRu?'Не обнаружена микроразметка JSON-LD Schema.org.':'No JSON-LD Schema.org structured data detected.'});
 }

 if(!snapshot.hasViewport){
  findings.push({severity:'warning',code:'dom-missing-viewport',message:isRu?'Нет meta[name="viewport"] для мобильной вёрстки.':'Missing mobile meta[name="viewport"].'});
 }
 if((snapshot.missingAltCount||0)>0){
  findings.push({severity:'warning',code:'missing-image-alt',message:isRu?`Изображений без alt: ${snapshot.missingAltCount} из ${snapshot.imagesCount||0}.`:`Images missing alt attribute: ${snapshot.missingAltCount} of ${snapshot.imagesCount||0}.`});
 }
 if((snapshot.missingDimensionsCount||0)>0){
  findings.push({severity:'warning',code:'dom-image-missing-dimensions',message:isRu?`Картинок без width/height (риск CLS): ${snapshot.missingDimensionsCount}.`:`Images missing width/height (CLS risk): ${snapshot.missingDimensionsCount}.`});
 }
 if(snapshot.firstImageLazy){
  findings.push({severity:'warning',code:'dom-lazy-hero-image',message:isRu?'Первое изображение имеет loading="lazy" (риск задержки LCP).':'First image sets loading="lazy" (LCP risk).'});
 }
 if((snapshot.blockingHeadScripts||0)>0){
  findings.push({severity:'info',code:'dom-blocking-head-script',message:isRu?`Блокирующих скриптов в <head>: ${snapshot.blockingHeadScripts}.`:`Render-blocking scripts in <head>: ${snapshot.blockingHeadScripts}.`});
 }

 const robots=(snapshot.robots||'').toLowerCase();
 if(/\b(?:noindex|nosnippet|noai|noimageai)\b/.test(robots)){
  findings.push({severity:'error',code:'ai-visibility-blocked',message:isRu?`Мета-тег robots ограничивает индексацию/цитирование: "${snapshot.robots}".`:`Robots meta restricts indexing or AI snippets: "${snapshot.robots}".`});
 }
 if((snapshot.wordCount||0)<120){
  findings.push({severity:'warning',code:'ai-thin-visible-text',message:isRu?`Мало видимого текста (${snapshot.wordCount||0} слов) для цитирования ИИ.`:`Low visible word count (${snapshot.wordCount||0} words) for AI citation.`});
 }

 return {
  ok:findings.every(f=>f.severity!=='error'),
  findings,
  metrics:{
   headings:headings.length,
   words:snapshot.wordCount||0,
   jsonLdTypes,
   findings:findings.length
  }
 };
}

const DONOR_FARM_FOOTPRINTS=[
 'write for us','guest post','submit guest post','sponsored post',
 'advertise with us','buy backlinks','paid post','link insertion','guest blogging'
];
const DONOR_TOXIC_REGEX=/(?:^|[^a-z0-9])(casino|gambling|betting|slots|poker|cbd|vape|payday loan|essay writing|crypto casino|escort|porn|adult)(?:$|[^a-z0-9])/gi;
const DONOR_TRUST_PATH_RE=/^\/(about|about-us|contact|contact-us|privacy|privacy-policy|terms|editorial|team)\b/i;

export function evaluateDonorVetting(snapshot,locale='en'){
 const snap=snapshot||{};
 const isRu=locale==='ru';
 const pageUrlObj=safeHttpUrl(snap.url);
 const bareHost=pageUrlObj?pageUrlObj.hostname.replace(/^www\./,'').toLowerCase():'';
 const title=String(snap.title||'').trim();
 const robots=String(snap.robots||'').toLowerCase();
 const wordCount=Number(snap.wordCount||0)||0;
 const headings=Array.isArray(snap.headings)?snap.headings:[];
 const links=Array.isArray(snap.links)?snap.links:[];
 const jsonLdTypes=Array.isArray(snap.jsonLdTypes)?snap.jsonLdTypes:[];

 const extDomains=new Set();
 const extDofollow=new Set();
 const extNofollow=new Set();
 const trustPages=new Set();
 const navAnchors=[];
 const outboundTexts=[];
 const toxicLinks=[];
 const toxicLinkSet=new Set();
 let internalOcc=0;
 let externalOcc=0;

 for(const link of links){
  const rawHref=String(link?.href||'').trim();
  if(!rawHref||rawHref.startsWith('#')||/^(?:mailto|tel|javascript|data):/i.test(rawHref))continue;
  let linkUrl=null;
  try{
   linkUrl=pageUrlObj?new URL(rawHref,pageUrlObj.href):new URL(rawHref);
  }catch{
   continue;
  }
  const host=linkUrl.hostname.replace(/^www\./,'').toLowerCase();
  const isInt=typeof link?.isInternal==='boolean'
   ?link.isInternal
   :Boolean(bareHost&&host&&(host===bareHost||host.endsWith(`.${bareHost}`)));
  const anchor=String(link?.anchor||'').replace(/\s+/g,' ').trim();
  const rel=String(link?.rel||'').toLowerCase();
  const nofollow=Boolean(link?.nofollow||link?.sponsored||link?.ugc||/\b(?:nofollow|sponsored|ugc)\b/.test(rel));

  if(isInt){
   internalOcc+=1;
   const pm=linkUrl.pathname.match(DONOR_TRUST_PATH_RE);
   if(pm)trustPages.add(pm[1].toLowerCase());
   if(anchor&&navAnchors.length<120)navAnchors.push(anchor);
  }else if(host){
   externalOcc+=1;
   extDomains.add(host);
   if(nofollow){
    if(!extDofollow.has(host))extNofollow.add(host);
   }else{
    extDofollow.add(host);
    extNofollow.delete(host);
   }
   const rowCorpus=`${host} ${linkUrl.pathname} ${anchor}`;
   if(outboundTexts.length<160)outboundTexts.push(rowCorpus);
   DONOR_TOXIC_REGEX.lastIndex=0;
   if((DONOR_TOXIC_REGEX.test(rowCorpus)||/\bsponsored\b/.test(rel))&&!toxicLinkSet.has(linkUrl.href)&&toxicLinks.length<50){
    toxicLinkSet.add(linkUrl.href);
    toxicLinks.push(linkUrl.href);
   }
  }
 }

 let canonMismatch=false;
 let canonBare='';
 const canonRaw=String(snap.canonical||'').trim();
 if(canonRaw&&pageUrlObj){
  try{
   canonBare=new URL(canonRaw,pageUrlObj.href).hostname.replace(/^www\./,'').toLowerCase();
   canonMismatch=Boolean(canonBare&&bareHost&&canonBare!==bareHost);
  }catch{}
 }

 const headNavText=`${title} ${headings.slice(0,25).map(h=>h?.text||'').join(' ')} ${navAnchors.join(' ')}`.toLowerCase();
 const outText=`${outboundTexts.join(' ')} ${headNavText}`.toLowerCase();
 const farmHits=[];
 for(const pat of DONOR_FARM_FOOTPRINTS){
  const re=new RegExp(`(?:^|[^a-z0-9])${pat.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?:$|[^a-z0-9])`,'i');
  if(re.test(headNavText))farmHits.push(pat);
 }
 const toxicHitsSet=new Set();
 DONOR_TOXIC_REGEX.lastIndex=0;
 for(const m of outText.matchAll(DONOR_TOXIC_REGEX)){
  if(m[1])toxicHitsSet.add(m[1].toLowerCase());
 }
 const toxicHits=[...toxicHitsSet];
 const hasEntitySchema=jsonLdTypes.some(t=>/^(?:Organization|NewsMediaOrganization|Person|Article|BlogPosting|TechArticle)$/i.test(String(t||'')));

 let score=78;
 const redFlags=[];
 const greenFlags=[];
 const addRed=(code,severity,penalty,ruMsg,enMsg)=>{
  score-=penalty;
  redFlags.push({code,severity,penalty,message:isRu?ruMsg:enMsg});
 };
 const addGreen=(code,bonus,ruMsg,enMsg)=>{
  score+=bonus;
  greenFlags.push({code,bonus,message:isRu?ruMsg:enMsg});
 };

 if(/\bnoindex\b/i.test(robots)){
  addRed('DONOR_NOINDEX_TRAP','error',45,'На странице установлен noindex — ссылка не попадёт в индекс.','Page declares noindex — link placements will not be indexed.');
 }
 if(canonMismatch){
  addRed('DONOR_CANONICAL_TRAP','error',30,`Canonical указывает на другой домен (${canonBare}).`,`Canonical points to another domain (${canonBare}).`);
 }
 if(toxicHits.length>0){
  addRed('DONOR_TOXIC_OUTBOUND','error',35,`Обнаружены токсичные/серые тематики (${toxicHits.slice(0,5).join(', ')}).`,`Toxic/grey-hat neighborhood footprints detected: ${toxicHits.slice(0,5).join(', ')}.`);
 }
 if(farmHits.length>0){
  addRed('DONOR_LINK_FARM_FOOTPRINT','warning',22,`Найдены следы продажи гостевых постов (${farmHits.slice(0,4).join(', ')}).`,`Paid guest-post / link-selling footprints found: ${farmHits.slice(0,4).join(', ')}.`);
 }
 const extDofollowCount=extDofollow.size;
 const extNofollowCount=extNofollow.size;
 if(extDofollowCount>=15){
  addRed('DONOR_EXCESSIVE_OUTBOUND_DOMAINS','warning',20,`Слишком много внешних dofollow-доменов (${extDofollowCount}) — признак ссылочной фермы.`,`High external dofollow domain count (${extDofollowCount}) dilutes equity like a link farm.`);
 }
 if(wordCount<150){
  addRed('DONOR_THIN_CONTENT','warning',10,`Слабый текстовый контекст (${wordCount} слов).`,`Thin editorial copy (${wordCount} words) weakens contextual link value.`);
 }

 const trustList=[...trustPages].slice(0,6);
 if(trustList.length>=2&&hasEntitySchema){
  addGreen('REAL_EDITORIAL_TRUST',8,`Есть страницы доверия (${trustList.slice(0,4).join(', ')}) и Entity JSON-LD разметка.`,`Trust pages (${trustList.slice(0,4).join(', ')}) and Entity JSON-LD schema found.`);
 }
 if(extDofollowCount<=6&&toxicHits.length===0&&farmHits.length===0&&wordCount>=250){
  addGreen('CLEAN_OUTBOUND_PROFILE',8,`Чистый профиль исходящих ссылок (${extDofollowCount} dofollow доменов) и объёмный текст (${wordCount} слов).`,`Clean outbound profile (${extDofollowCount} dofollow domains) with solid editorial text (${wordCount} words).`);
 }
 if(!/\bnoindex\b/i.test(robots)&&!canonMismatch){
  addGreen('INDEXABLE_CANONICAL_SELF',6,'Страница открыта к индексации без canonical/noindex ловушек.','Page is indexable without canonical/noindex traps.');
 }

 score=clampScore(score);
 const hasErr=redFlags.some(f=>f.severity==='error');
 const verdict=(score<45||hasErr)?'AVOID':(score>=72?'BUY':'CAUTION');
 const pbnRiskLevel=((toxicHits.length>0&&farmHits.length>0)||score<45)?'HIGH':((score<72||redFlags.length>=2)?'MEDIUM':'LOW');
 const verdictSummary=verdict==='BUY'
  ?(isRu?`Подходящий донор (${score}/100, риск PBN: ${pbnRiskLevel}): чистые исходящие и трастовые сигналы.`:`Safe editorial donor candidate (${score}/100, ${pbnRiskLevel} PBN risk): clean outbound links and trustworthy structure.`)
  :(verdict==='AVOID'
   ?(isRu?`Не покупать ссылку (${score}/100, риск PBN: ${pbnRiskLevel}): найдены критические красные флаги.`:`Do NOT buy links here (${score}/100, ${pbnRiskLevel} PBN risk): critical spam/trap signals found.`)
   :(isRu?`Требуется ручная проверка (${score}/100, риск PBN: ${pbnRiskLevel}): проверьте RDAP и историю дропа.`:`Proceed with manual check (${score}/100, ${pbnRiskLevel} PBN risk): verify RDAP age and Wayback archive.`));

 const outboundRatio=(internalOcc+externalOcc)>0?Number((externalOcc/(internalOcc+externalOcc)).toFixed(2)):0;
 const hostLabel=bareHost||'domain';
 const buyerChecklist=isRu
  ?[
   `Проверьте индексацию свежих статей через site:${hostLabel}.`,
   'Проверьте возраст RDAP и историю дропов Wayback CDX на evolkov.tech/tools/reproleaf.',
   'Закрепите вечное размещение без sponsored/noindex в основном теле статьи.'
  ]
  :[
   `Verify recent live posts in Google via site:${hostLabel}.`,
   'Check RDAP age & Wayback CDX drop gaps on evolkov.tech/tools/reproleaf.',
   'Ensure permanent contextual dofollow placement inside the main article body.'
  ];

 return {
  verdict,
  score,
  pbnRiskLevel,
  verdictSummary,
  externalDomainsCount:extDomains.size,
  externalDofollowDomains:extDofollowCount,
  externalNofollowDomains:extNofollowCount,
  outboundRatio,
  trustPages:trustList,
  toxicLinks,
  redFlags,
  greenFlags,
  buyerChecklist
 };
}

export function formatDonorReportMarkdown(snapshot,donor,locale='en'){
 const isRu=locale==='ru';
 const d=donor||evaluateDonorVetting(snapshot,locale);
 const lines=[
  `# ${isRu?'Проверка донора Reproleaf':'Reproleaf Link Donor Report'}: ${snapshot?.url||'-'}`,
  `- Verdict: ${d.verdict} (${d.score}/100, PBN Risk: ${d.pbnRiskLevel})`,
  `- External Dofollow Domains: ${d.externalDofollowDomains} (${d.externalNofollowDomains} nofollow)`,
  `- Outbound Share: ${Math.round((d.outboundRatio||0)*100)}%`,
  `- Trust Pages: ${(d.trustPages||[]).join(', ')||'(none)'}`,
  '',
  isRu?'## Красные флаги':'## Red Flags'
 ];
 if((d.redFlags||[]).length===0){
  lines.push(isRu?'- Нет критических красных флагов':'- None detected');
 }else{
  for(const rf of d.redFlags)lines.push(`- [${rf.code} -${rf.penalty}] ${rf.message}`);
 }
 lines.push('',isRu?'## Сигналы траста':'## Green Signals');
 if((d.greenFlags||[]).length===0){
  lines.push(isRu?'- Не обнаружены':'- None confirmed');
 }else{
  for(const gf of d.greenFlags)lines.push(`- [${gf.code} +${gf.bonus}] ${gf.message}`);
 }
 return lines.join('\n');
}

export function buildDetailedInspection(snapshot,locale='en'){
 const snap=snapshot||{};
 const evaluation=evaluateTabAudit(snap,locale);
 const rawHeadings=Array.isArray(snap.headings)?snap.headings:[];
 const headingCounts={h1:0,h2:0,h3:0,h4:0,h5:0,h6:0};
 const headingItems=[];
 let prevLvl=0;
 let jumpCount=0;
 for(const h of rawHeadings){
  const lvl=Number(h?.level);
  const text=String(h?.text||'').replace(/\s+/g,' ').trim();
  if(!Number.isInteger(lvl)||lvl<1||lvl>6||!text)continue;
  headingCounts[`h${lvl}`]+=1;
  const levelJump=prevLvl>0&&lvl>prevLvl+1;
  if(levelJump)jumpCount+=1;
  headingItems.push({level:lvl,text,length:text.length,levelJump});
  prevLvl=lvl;
 }

 const pageUrlObj=safeHttpUrl(snap.url);
 const originUrl=safeHttpUrl(snap.origin)?.origin||(pageUrlObj?pageUrlObj.origin:'');

 const rawLinks=Array.isArray(snap.links)?snap.links:[];
 const linkStatusMap=new Map();
 for(const chk of (Array.isArray(snap.linkChecks?.results)?snap.linkChecks.results:[])){
  if(chk?.url)linkStatusMap.set(chk.url,chk);
 }
 const uniqueHrefs=new Set();
 const linkItems=[];
 let internalCount=0;
 let externalCount=0;
 let nofollowCount=0;
 let sponsoredCount=0;
 let ugcCount=0;
 let emptyAnchorCount=0;
 let brokenLinkCount=0;
 let redirectLinkCount=0;

 for(const l of rawLinks){
  const rawHref=String(l?.href||'').trim();
  if(!rawHref)continue;
  let resolved=rawHref;
  if(pageUrlObj&&!/^[a-z][a-z0-9+.-]*:/i.test(rawHref)){
   try{resolved=new URL(rawHref,pageUrlObj.href).href;}catch{}
  }
  const safeUrl=safeHttpUrl(resolved);
  const href=safeUrl?safeUrl.href:resolved;
  const rel=String(l?.rel||'').toLowerCase().trim();
  const relTokens=new Set(rel.split(/\s+/).filter(Boolean));
  const isInternal=typeof l?.isInternal==='boolean'
   ?l.isInternal
   :Boolean(safeUrl&&originUrl&&safeUrl.origin===originUrl);
  const nofollow=Boolean(l?.nofollow||relTokens.has('nofollow'));
  const sponsored=Boolean(l?.sponsored||relTokens.has('sponsored'));
  const ugc=Boolean(l?.ugc||relTokens.has('ugc'));
  const anchor=String(l?.anchor||'').replace(/\s+/g,' ').trim();
  const checked=linkStatusMap.get(href)||null;
  const httpStatus=checked?checked.status:null;
  const redirected=Boolean(checked?.redirected);
  if(checked&&!checked.ok)brokenLinkCount+=1;
  if(redirected)redirectLinkCount+=1;
  if(isInternal)internalCount+=1;
  else externalCount+=1;
  if(nofollow)nofollowCount+=1;
  if(sponsored)sponsoredCount+=1;
  if(ugc)ugcCount+=1;
  if(!anchor)emptyAnchorCount+=1;
  uniqueHrefs.add(href);
  linkItems.push({href,anchor,rel,isInternal,nofollow,sponsored,ugc,httpStatus,redirected,linkOk:checked?checked.ok:null});
 }

 const rawImages=Array.isArray(snap.images)?snap.images:[];
 let totalImageKb=0;
 let oversizedImagesCount=0;
 let heavyImagesCount=0;
 const imageItems=rawImages.map(img=>{
  const hasAlt=typeof img?.hasAlt==='boolean'?img.hasAlt:(img?.alt!==null&&img?.alt!==undefined);
  const alt=String(img?.alt||'').trim();
  const width=img?.width??null;
  const height=img?.height??null;
  const loading=String(img?.loading||'').toLowerCase();
  const transferKb=typeof img?.transferKb==='number'?img.transferKb:null;
  const isOversized=Boolean(img?.isOversized);
  const isHeavy=Boolean(img?.isHeavy);
  if(transferKb!==null)totalImageKb+=transferKb;
  if(isOversized)oversizedImagesCount+=1;
  if(isHeavy)heavyImagesCount+=1;
  return {
   src:String(img?.src||'').trim(),
   alt,
   hasAlt,
   width,
   height,
   naturalWidth:img?.naturalWidth??null,
   naturalHeight:img?.naturalHeight??null,
   renderedWidth:img?.renderedWidth??null,
   renderedHeight:img?.renderedHeight??null,
   transferKb,
   isOversized,
   isHeavy,
   loading
  };
 });
 const missingAlt=typeof snap.missingAltCount==='number'
  ?snap.missingAltCount
  :imageItems.filter(i=>!i.hasAlt).length;
 const emptyAlt=imageItems.filter(i=>i.hasAlt&&!i.alt).length;
 const missingDimensions=typeof snap.missingDimensionsCount==='number'
  ?snap.missingDimensionsCount
  :imageItems.filter(i=>!i.width||!i.height).length;
 const lazyCount=imageItems.filter(i=>i.loading==='lazy').length;

 const titleText=String(snap.title||'').trim();
 const descText=String(snap.description||'').trim();
 const canonicalRaw=String(snap.canonical||'').trim();
 const resolvedCanon=canonicalRaw&&pageUrlObj
  ?(safeHttpUrl(canonicalRaw)?.href||(() => {try{return new URL(canonicalRaw,pageUrlObj.href).href;}catch{return canonicalRaw;}})())
  :canonicalRaw;
 const normHref=u=>String(u||'').replace(/\/$/,'');
 let canonicalStatus='missing';
 if(resolvedCanon){
  if(pageUrlObj&&normHref(resolvedCanon)===normHref(pageUrlObj.href))canonicalStatus='self';
  else if(safeHttpUrl(resolvedCanon)&&originUrl&&safeHttpUrl(resolvedCanon).origin===originUrl)canonicalStatus='other-internal';
  else canonicalStatus='external';
 }

 const robotsMeta=String(snap.robots||'').trim();
 const noindexBlocked=/\bnoindex\b/i.test(robotsMeta);
 const aiDirectives=(robotsMeta.match(/\b(?:noindex|nofollow|nosnippet|noai|noimageai|max-snippet:[^,\s]+)\b/gi)||[]);
 const wordCount=Number(snap.wordCount||0);

 const titlePixels=estimateSerpPixelWidth(titleText,20);
 const descriptionPixels=estimateSerpPixelWidth(descText,14);
 const titleStatus=!titleText?'missing':(titleText.length<25?'short':((titleText.length>65||titlePixels>580)?'long':'ok'));
 const descStatus=!descText?'missing':(descText.length<70?'short':((descText.length>160||descriptionPixels>920)?'long':'ok'));
 const indexabilityReason=noindexBlocked
  ?'Noindex (Meta)'
  :(canonicalStatus==='external'||canonicalStatus==='other-internal'?'Canonicalised':'Indexable');
 const rawCwv=snap.cwv&&typeof snap.cwv==='object'?snap.cwv:{};
 const cwv={
  ttfbMs:rawCwv.ttfbMs??null,
  fcpMs:rawCwv.fcpMs??null,
  lcpMs:rawCwv.lcpMs??null,
  lcpSelector:rawCwv.lcpSelector||null,
  cls:rawCwv.cls??null,
  transferKb:rawCwv.transferKb??null,
  protocol:rawCwv.protocol||'',
  redirectCount:Number(rawCwv.redirectCount||0),
  domInteractiveMs:rawCwv.domInteractiveMs??null,
  loadMs:rawCwv.loadMs??null
 };

 const og=snap.og&&typeof snap.og==='object'?snap.og:{};
 const twitter=snap.twitter&&typeof snap.twitter==='object'?snap.twitter:{};
 const hreflangs=Array.isArray(snap.hreflangs)?snap.hreflangs:[];
 const hasXDefault=hreflangs.some(h=>String(h?.lang||'').toLowerCase()==='x-default');
 const missingSocial=[];
 if(!og['og:title'])missingSocial.push('og:title');
 if(!og['og:description'])missingSocial.push('og:description');
 if(!og['og:image'])missingSocial.push('og:image');
 if(!twitter['twitter:card'])missingSocial.push('twitter:card');

 const robotsProbe=snap.geoProbe?.robots?parseRobotsAiRules(snap.geoProbe.robots.text):null;
 const llmsProbe=snap.geoProbe?.llms?classifyLlmsResponse(snap.geoProbe.llms):null;

 let geoScore=100;
 if(/\b(?:noindex|nosnippet|noai|noimageai)\b/i.test(robotsMeta))geoScore-=35;
 if(wordCount<120)geoScore-=25;
 const jsonLdTypes=Array.isArray(snap.jsonLdTypes)?snap.jsonLdTypes:[];
 if(jsonLdTypes.length===0)geoScore-=15;
 if(robotsProbe&&robotsProbe.searchBlockedCount>0)geoScore-=Math.min(25,robotsProbe.searchBlockedCount*12);
 if(llmsProbe){
  if(llmsProbe.soft404)geoScore-=20;
  else if(!llmsProbe.present)geoScore-=15;
  else if(!llmsProbe.valid)geoScore-=10;
 }
 geoScore=Math.max(0,Math.min(100,geoScore));

 const quickLinks=[
  {label:'robots.txt',url:originUrl?safeHttpUrl(`${originUrl}/robots.txt`)?.href:null},
  {label:'sitemap.xml',url:originUrl?safeHttpUrl(`${originUrl}/sitemap.xml`)?.href:null},
  {label:'llms.txt',url:originUrl?safeHttpUrl(`${originUrl}/llms.txt`)?.href:null}
 ].filter(q=>Boolean(q.url));

 const model={
  overview:{
   url:pageUrlObj?pageUrlObj.href:(snap.url||''),
   origin:originUrl,
   title:titleText,
   titleLength:titleText.length,
   titlePixels,
   titleStatus,
   description:descText,
   descriptionLength:descText.length,
   descriptionPixels,
   descriptionStatus:descStatus,
   canonical:resolvedCanon,
   canonicalStatus,
   robots:robotsMeta,
   indexability:noindexBlocked?'noindex':'indexable',
   indexabilityReason,
   cwv,
   hasViewport:Boolean(snap.hasViewport),
   htmlLang:String(snap.htmlLang||'').trim(),
   charset:String(snap.charset||'').trim(),
   wordCount,
   readingMinutes:wordCount>0?Math.max(1,Math.ceil(wordCount/200)):0,
   headingCounts,
   blockingHeadScripts:Number(snap.blockingHeadScripts||0),
   quickLinks,
   evaluation
  },
  headings:{
   counts:headingCounts,
   total:headingItems.length,
   jumpCount,
   items:headingItems
  },
  links:{
   total:typeof snap.linksCount==='number'&&snap.linksCount>linkItems.length?snap.linksCount:linkItems.length,
   captured:linkItems.length,
   internal:internalCount,
   external:externalCount,
   nofollow:nofollowCount,
   sponsored:sponsoredCount,
   ugc:ugcCount,
   unique:uniqueHrefs.size,
   emptyAnchor:emptyAnchorCount,
   checkedCount:Number(snap.linkChecks?.checkedCount||0),
   brokenCount:brokenLinkCount,
   redirectCount:redirectLinkCount,
   items:linkItems
  },
  images:{
   total:typeof snap.imagesCount==='number'&&snap.imagesCount>imageItems.length?snap.imagesCount:imageItems.length,
   captured:imageItems.length,
   missingAlt,
   emptyAlt,
   missingDimensions,
   oversizedCount:oversizedImagesCount,
   heavyCount:heavyImagesCount,
   totalTransferKb:Number(totalImageKb.toFixed(1)),
   lazyCount,
   firstImageLazy:Boolean(snap.firstImageLazy),
   items:imageItems
  },
  techDiff:snap.rawDiffProbe
   ?(snap.rawDiffProbe.ok
    ?{
     ok:true,
     status:snap.rawDiffProbe.status,
     finalUrl:snap.rawDiffProbe.finalUrl,
     redirected:Boolean(snap.rawDiffProbe.redirected),
     headers:snap.rawDiffProbe.headers||{},
     diff:computeRawVsRenderedDiff(snap.rawDiffProbe,snap)
    }
    :{ok:false,error:snap.rawDiffProbe.error||'Raw HTML probe failed.'})
   :null,
  schema:{
   types:jsonLdTypes,
   blockCount:Array.isArray(snap.jsonLdBlocks)?snap.jsonLdBlocks.length:0,
   errorCount:Number(snap.jsonLdErrors||0),
   blocks:Array.isArray(snap.jsonLdBlocks)?snap.jsonLdBlocks:[],
   microdataTypes:Array.isArray(snap.microdataTypes)?snap.microdataTypes:[]
  },
  social:{
   og,
   twitter,
   ogCount:Object.keys(og).length,
   twitterCount:Object.keys(twitter).length,
   hreflangs,
   hasXDefault,
   missingRecommended:missingSocial
  },
  geo:{
   wordCount,
   aiDirectives,
   blockingMeta:/\b(?:noindex|nosnippet|noai|noimageai)\b/i.test(robotsMeta),
   robotsProbe,
   llmsProbe,
   readyScore:geoScore
  },
  serp:{
   isSerp:Boolean(snap.serp&&snap.serp.isSerp),
   query:snap.serp?.query||'',
   engine:snap.serp?.engine||null,
   brief:snap.serp?.isSerp?buildSerpBriefFromSnapshot(snap,locale):null
  }
 };
 model.analytics=computePageAnalytics(snap,model);
 model.donor=evaluateDonorVetting(snap,locale);
 return model;
}

export function buildCompetitorOrSerpExport(snapshot){
 if(snapshot.serp&&snapshot.serp.isSerp&&Array.isArray(snapshot.serp.urls)&&snapshot.serp.urls.length>0){
  return {
   mode:'serp-cluster',
   payload:{
    entries:[
     {
      query:snapshot.serp.query||snapshot.title||'serp query',
      urls:snapshot.serp.urls.slice(0,10)
     }
    ]
   },
   summary:{
    engine:snapshot.serp.engine,
    query:snapshot.serp.query,
    urlsCount:snapshot.serp.urls.length
   }
  };
 }

 return {
  mode:'serp-gap-competitor',
  payload:{
   competitors:[
    {
     url:snapshot.url||'https://example.com/',
     title:snapshot.title||'',
     wordCount:snapshot.wordCount||0,
     headings:(snapshot.headings||[]).filter(h=>h.level<=3),
     schemaTypes:snapshot.jsonLdTypes||[],
     hasTable:Boolean(snapshot.hasTable),
     hasFaq:Boolean(snapshot.hasFaq),
     hasPricing:Boolean(snapshot.hasPricing),
     terms:Array.isArray(snapshot.topTerms)?snapshot.topTerms:[]
    }
   ]
  },
  summary:{
   url:snapshot.url,
   wordCount:snapshot.wordCount||0,
   schemaTypes:snapshot.jsonLdTypes||[]
  }
 };
}

export function formatAiEditorPrompt(snapshot,evaluation,locale='ru'){
 const findings=evaluation?.findings||[];
 const header=locale==='ru'
  ?'Проверь и исправь следующие подтверждённые SEO/GEO-замечания строго для указанного URL без выдумывания фактов:'
  :'Review and fix only these observed SEO/GEO findings for the target page without inventing unverified facts:';
 const lines=[
  header,
  `URL: ${snapshot.url||'-'}`,
  `Title: ${snapshot.title||'(missing)'}`,
  `Canonical: ${snapshot.canonical||'(missing)'}`,
  `JSON-LD @type: ${(snapshot.jsonLdTypes||[]).join(', ')||'(none)'}`,
  `Visible words: ${snapshot.wordCount||0}`,
  '',
  locale==='ru'?'Наблюдаемые замечания:':'Observed findings:'
 ];
 if(findings.length===0){
  lines.push(locale==='ru'?'- Структурных ошибок не выявлено.':'- No structural findings reported.');
 }else{
  for(const f of findings){
   lines.push(`- [${f.severity.toUpperCase()}] ${f.code}: ${f.message}`);
  }
 }
 return lines.join('\n');
}

const briefStopWords=new Set([
 'the','and','for','with','how','to','of','in','on','is','are','by','from','or','this','that','your','you','what','best','top','free','more','about','2025','2026',
 'для','как','что','или','при','без','это','все','под','про','над','где','чем','когда','лучшие','топ'
]);

function safeHttpUrl(raw){
 try{
  const trimmed=String(raw||'').trim();
  if(!trimmed||trimmed.length>2048)return null;
  const u=new URL(trimmed);
  if((u.protocol==='http:'||u.protocol==='https:')&&!u.username&&!u.password){
   u.hash='';
   return u.href.length<=2048?u:null;
  }
 }catch{}
 return null;
}

function extractTermsFromText(text){
 const counts=new Map();
 for(const rawTerm of (String(text||'').toLowerCase().match(/[\p{L}\p{N}-]{3,}/gu)||[])){
  const w=rawTerm.slice(0,120);
  if(briefStopWords.has(w))continue;
  counts.set(w,(counts.get(w)||0)+1);
 }
 return [...counts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([term])=>term);
}

export function buildSerpBriefFromSnapshot(snapshot,locale='ru'){
 const serp=snapshot?.serp;
 const rawResults=Array.isArray(serp?.results)&&serp.results.length>0
  ?serp.results
  :(Array.isArray(serp?.urls)?serp.urls.map((url,idx)=>({position:idx+1,url,title:'',snippet:''})):[]);

 const seenUrls=new Set();
 const results=[];
 for(const item of rawResults){
  const u=safeHttpUrl(item?.url);
  if(!u||seenUrls.has(u.href))continue;
  seenUrls.add(u.href);
  const title=String(item?.title||'').replace(/\s+/g,' ').trim().slice(0,400);
  const snippet=String(item?.snippet||'').replace(/\s+/g,' ').trim().slice(0,400);
  results.push({
   position:results.length+1,
   url:u.href,
   domain:u.hostname.replace(/^www\./,''),
   title,
   snippet,
   terms:extractTermsFromText(`${title} ${snippet}`)
  });
  if(results.length>=10)break;
 }

 const query=String(serp?.query||snapshot?.title||'').trim();
 const engine=String(serp?.engine||'search').trim();
 const aiOverviewRaw=serp?.aiOverview&&typeof serp.aiOverview==='object'?serp.aiOverview:null;
 const aiCitations=(Array.isArray(aiOverviewRaw?.citationUrls)?aiOverviewRaw.citationUrls:[])
  .map(u=>safeHttpUrl(u)?.href)
  .filter(Boolean);
 const aiOverview={
  present:Boolean(aiOverviewRaw?.present),
  text:String(aiOverviewRaw?.text||'').replace(/\s+/g,' ').trim().slice(0,800),
  citationUrls:[...new Set(aiCitations)].slice(0,10)
 };

 const questions=[...new Set((Array.isArray(serp?.questions)?serp.questions:[]).map(q=>String(q||'').replace(/\s+/g,' ').trim()).filter(Boolean))].slice(0,12);
 const relatedSearches=[...new Set((Array.isArray(serp?.relatedSearches)?serp.relatedSearches:[]).map(r=>String(r||'').replace(/\s+/g,' ').trim()).filter(Boolean))].slice(0,12);

 const domainCounts=new Map();
 const termCounts=new Map();
 for(const r of results){
  domainCounts.set(r.domain,(domainCounts.get(r.domain)||0)+1);
  for(const t of r.terms){
   termCounts.set(t,(termCounts.get(t)||0)+1);
  }
 }
 const topDomains=[...domainCounts.entries()].sort((a,b)=>b[1]-a[1]).map(([domain,count])=>({domain,count}));
 const commonTitleTerms=[...termCounts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,15).map(([term,count])=>({term,count}));

 const serpGapInput=results.length>0?{
  locale:locale==='ru'?'ru':'en',
  competitors:results.map(r=>({
   url:r.url,
   position:r.position,
   ...(r.title?{title:r.title}:{}),
   ...(r.terms.length>0?{terms:r.terms}:{})
  }))
 }:null;

 const isRu=locale==='ru';
 const md=[
  isRu?`# SERP-бриф: ${query||'Без запроса'}`:`# SERP Content Brief: ${query||'Untitled Query'}`,
  '',
  `- Engine: ${engine}`,
  `- AI Overview: ${aiOverview.present?(isRu?'Да':'Yes'):(isRu?'Не обнаружен':'Not detected')}`,
  `- Top Results Analyzed: ${results.length}`,
  ''
 ];

 if(aiOverview.present){
  md.push(isRu?'## Блок AI Overview / Быстрый ответ':'## AI Overview / Direct Answer Snapshot','');
  if(aiOverview.text)md.push(aiOverview.text,'');
  if(aiOverview.citationUrls.length>0){
   md.push(isRu?'Источники в AI Overview:':'Cited AI Overview Sources:');
   for(const cUrl of aiOverview.citationUrls)md.push(`- ${cUrl}`);
   md.push('');
  }
 }

 if(results.length>0){
  md.push(isRu?'## Топ-10 выдачи':'## Top-10 Organic Competitors','');
  for(const r of results){
   md.push(`${r.position}. ${r.title||r.domain} (${r.url})`);
   if(r.snippet)md.push(`   ${r.snippet}`);
  }
  md.push('');
 }

 if(commonTitleTerms.length>0){
  md.push(isRu?'## Частые термины и углы в Топ-10':'## Common SERP Terms & Angles','');
  md.push(commonTitleTerms.map(t=>`${t.term} (${t.count})`).join(', '),'');
 }

 if(questions.length>0){
  md.push(isRu?'## Частые вопросы пользователей (PAA)':'## Questions to Answer Directly (PAA)','');
  for(const q of questions)md.push(`- ${q}`);
  md.push('');
 }

 if(relatedSearches.length>0){
  md.push(isRu?'## Связанные запросы':'## Related Searches','');
  for(const rs of relatedSearches)md.push(`- ${rs}`);
  md.push('');
 }

 md.push(isRu?'## Чеклист для автора (Answer-First + GEO)':'## Writer Checklist (Answer-First + GEO)','');
 md.push(
  isRu?'- Дать прямой фактологический ответ в первом абзаце каждого H2/H3.':'- Provide a direct, factual answer in the first paragraph under every H2/H3.',
  isRu?'- Закрыть вопросы из PAA отдельным FAQ-блоком и разметкой FAQPage/Article JSON-LD.':'- Answer PAA questions explicitly with clean FAQPage/Article JSON-LD.',
  isRu?'- Привести проверяемые цифры, сравнения и ссылки на первоисточники вместо общих формулировок.':'- Include verifiable benchmarks, comparison tables, and primary-source citations.'
 );

 return {
  ok:Boolean(serp?.isSerp&&results.length>0),
  query,
  engine,
  aiOverview,
  resultsCount:results.length,
  questionsCount:questions.length,
  topDomains,
  commonTitleTerms,
  results,
  questions,
  relatedSearches,
  serpGapInput,
  markdownBrief:md.join('\n')+'\n'
 };
}

export const LOCAL_SEARCH_LOCATIONS=[
 {id:'default',label:'Default',canonical:'',gl:''},
 {id:'us-nyc',label:'New York, US',canonical:'New York,New York,United States',gl:'us'},
 {id:'us-la',label:'Los Angeles, US',canonical:'Los Angeles,California,United States',gl:'us'},
 {id:'uk-lon',label:'London, UK',canonical:'London,England,United Kingdom',gl:'gb'},
 {id:'de-ber',label:'Berlin, DE',canonical:'Berlin,Germany',gl:'de'},
 {id:'fr-par',label:'Paris, FR',canonical:'Paris,Ile-de-France,France',gl:'fr'},
 {id:'es-mad',label:'Madrid, ES',canonical:'Madrid,Community of Madrid,Spain',gl:'es'},
 {id:'pl-waw',label:'Warsaw, PL',canonical:'Warsaw,Masovian Voivodeship,Poland',gl:'pl'},
 {id:'ua-iev',label:'Kyiv, UA',canonical:'Kyiv,Kyiv city,Ukraine',gl:'ua'},
 {id:'ru-mow',label:'Moscow, RU',canonical:'Moscow,Russia',gl:'ru'},
 {id:'ca-tor',label:'Toronto, CA',canonical:'Toronto,Ontario,Canada',gl:'ca'},
 {id:'au-syd',label:'Sydney, AU',canonical:'Sydney,New South Wales,Australia',gl:'au'},
 {id:'nl-ams',label:'Amsterdam, NL',canonical:'Amsterdam,North Holland,Netherlands',gl:'nl'},
 {id:'jp-tyo',label:'Tokyo, JP',canonical:'Tokyo,Japan',gl:'jp'},
 {id:'ae-dxb',label:'Dubai, AE',canonical:'Dubai,United Arab Emirates',gl:'ae'},
 {id:'us-sf',label:'San Francisco, US',canonical:'San Francisco,California,United States',gl:'us'}
];

export const LOCAL_SEARCH_DOMAINS=[
 'google.com',
 'google.co.uk',
 'google.de',
 'google.fr',
 'google.es',
 'google.it',
 'google.nl',
 'google.pl',
 'google.com.ua',
 'google.ru',
 'google.ca',
 'google.com.au',
 'google.co.jp',
 'google.ae',
 'google.com.br'
];

export const LOCAL_SEARCH_LANGUAGES=[
 {code:'',label:'Default'},
 {code:'en',label:'English (en)'},
 {code:'ru',label:'Russian (ru)'},
 {code:'de',label:'German (de)'},
 {code:'fr',label:'French (fr)'},
 {code:'es',label:'Spanish (es)'},
 {code:'uk',label:'Ukrainian (uk)'},
 {code:'pl',label:'Polish (pl)'},
 {code:'nl',label:'Dutch (nl)'},
 {code:'it',label:'Italian (it)'},
 {code:'pt',label:'Portuguese (pt)'},
 {code:'ja',label:'Japanese (ja)'},
 {code:'ar',label:'Arabic (ar)'}
];

const LOCAL_SEARCH_DOMAIN_SET=new Set(LOCAL_SEARCH_DOMAINS);
const LOCAL_SEARCH_LANG_SET=new Set(LOCAL_SEARCH_LANGUAGES.map(l=>l.code).filter(Boolean));
const LOCAL_SEARCH_DEVICES=new Set(['desktop','android','ipad','iphone']);

export function encodeGoogleUule(canonicalName){
 const trimmed=String(canonicalName||'').trim();
 if(!trimmed)return '';
 const bytes=new TextEncoder().encode(trimmed);
 if(bytes.length===0||bytes.length>127)return '';
 const payload=new Uint8Array(6+bytes.length);
 payload[0]=0x08;
 payload[1]=0x02;
 payload[2]=0x10;
 payload[3]=0x20;
 payload[4]=0x22;
 payload[5]=bytes.length;
 payload.set(bytes,6);
 let bin='';
 for(const byte of payload)bin+=String.fromCharCode(byte);
 return `w+${btoa(bin).replace(/=+$/,'')}`;
}

export function buildLocalSearchUrl({
 query='',
 locationId='default',
 customLocation='',
 domain='google.com',
 language='',
 device='desktop'
}={}){
 const trimmedQuery=String(query||'').replace(/\s+/g,' ').trim();
 const safeDomain=LOCAL_SEARCH_DOMAIN_SET.has(domain)?domain:'google.com';
 const safeDevice=LOCAL_SEARCH_DEVICES.has(device)?device:'desktop';
 const safeLang=LOCAL_SEARCH_LANG_SET.has(language)?language:'';
 const preset=LOCAL_SEARCH_LOCATIONS.find(loc=>loc.id===locationId)||LOCAL_SEARCH_LOCATIONS[0];
 const canonical=locationId==='custom'
  ?String(customLocation||'').replace(/\s+/g,' ').trim()
  :preset.canonical;
 const gl=locationId==='custom'?'':preset.gl;
 const uule=canonical?encodeGoogleUule(canonical):'';

 const params=new URLSearchParams();
 if(trimmedQuery)params.set('q',trimmedQuery);
 params.set('pws','0');
 params.set('ie','UTF-8');
 if(gl)params.set('gl',gl);
 if(safeLang)params.set('hl',safeLang);
 if(uule)params.set('uule',uule);
 const previewUrl=`https://www.${safeDomain}/search?${params.toString()}`;

 return {
  url:trimmedQuery?previewUrl:'',
  previewUrl,
  domain:safeDomain,
  device:safeDevice,
  gl,
  hl:safeLang,
  canonical,
  uule
 };
}

export function parseHighlightPatterns(rawText){
 const seen=new Set();
 const out=[];
 for(const chunk of String(rawText||'').split(/[\r\n,]+/)){
  const cleaned=chunk
   .trim()
   .toLowerCase()
   .replace(/^https?:\/\//,'')
   .replace(/^www\./,'')
   .replace(/\/+$/,'');
  if(cleaned.length<2||seen.has(cleaned))continue;
  seen.add(cleaned);
  out.push(cleaned);
  if(out.length>=50)break;
 }
 return out;
}

export function buildSavedUrlEntry(snapshot,model){
 const u=safeHttpUrl(snapshot?.url);
 if(!u)return null;
 return {
  url:u.href,
  host:u.hostname.replace(/^www\./,''),
  title:String(model?.overview?.title||snapshot?.title||'').replace(/\s+/g,' ').trim().slice(0,220),
  indexability:String(model?.overview?.indexability||'unknown'),
  wordCount:Number(model?.overview?.wordCount??snapshot?.wordCount??0)||0,
  geoScore:Number(model?.geo?.readyScore??0)||0,
  overallScore:Number(model?.analytics?.overallScore??0)||0,
  donorVerdict:String(model?.donor?.verdict||'CAUTION'),
  donorScore:Number(model?.donor?.score??0)||0,
  lcpMs:model?.overview?.cwv?.lcpMs??null,
  totalTransferKb:Number(model?.analytics?.resourceSummary?.totalTransferKb??0)||0,
  issueCount:Array.isArray(model?.overview?.evaluation?.findings)?model.overview.evaluation.findings.length:0,
  savedAt:new Date().toISOString()
 };
}

export function exportSavedUrlsCsv(entries){
 const header=['URL','Host','Title','Indexability','Words','AI_GEO_Score','LCP_ms','Findings','Saved_At'];
 const rows=(Array.isArray(entries)?entries:[]).map(e=>[
  e?.url||'',
  e?.host||'',
  e?.title||'',
  e?.indexability||'',
  e?.wordCount??0,
  e?.geoScore??0,
  e?.lcpMs??'',
  e?.issueCount??0,
  e?.savedAt||''
 ]);
 return [header,...rows].map(r=>r.map(safeCsvCell).join(',')).join('\n')+'\n';
}

export function exportSerpResultsCsv(results,highlightPatterns=[]){
 const patterns=Array.isArray(highlightPatterns)
  ?parseHighlightPatterns(highlightPatterns.join('\n'))
  :parseHighlightPatterns(highlightPatterns);
 const header=['Position','Domain','Title','URL','Highlighted'];
 const rows=(Array.isArray(results)?results:[]).map((r,idx)=>{
  const u=safeHttpUrl(r?.url);
  const host=String(r?.domain||(u?u.hostname.replace(/^www\./,''):'')).toLowerCase();
  const pathTarget=u?(u.hostname.replace(/^www\./,'')+u.pathname).toLowerCase():host;
  const matched=patterns.length>0&&patterns.some(p=>pathTarget.includes(p));
  return [
   r?.position??(idx+1),
   host,
   r?.title||'',
   r?.url||'',
   matched?'yes':'no'
  ];
 });
 return [header,...rows].map(r=>r.map(safeCsvCell).join(',')).join('\n')+'\n';
}

function clampScore(v){
 return Math.max(0,Math.min(100,Math.round(Number(v)||0)));
}

export function computePageAnalytics(snapshot,model){
 const snap=snapshot||{};
 const ov=model?.overview||{};
 const hd=model?.headings||{};
 const lk=model?.links||{};
 const im=model?.images||{};
 const sc=model?.schema||{};
 const so=model?.social||{};
 const geo=model?.geo||{};
 const cwv=ov.cwv||{};

 let metaScore=100;
 if(ov.titleStatus==='missing')metaScore-=28;
 else if(ov.titleStatus==='short'||ov.titleStatus==='long'||(ov.titlePixels||0)>580)metaScore-=12;
 if(ov.descriptionStatus==='missing')metaScore-=18;
 else if(ov.descriptionStatus==='short'||ov.descriptionStatus==='long'||(ov.descriptionPixels||0)>920)metaScore-=9;
 if(ov.canonicalStatus==='missing')metaScore-=16;
 else if(ov.canonicalStatus!=='self')metaScore-=8;
 if(!ov.htmlLang)metaScore-=8;
 if(!ov.hasViewport)metaScore-=12;
 if(ov.indexability==='noindex')metaScore-=30;

 let structScore=100;
 const h1Count=Number(hd.counts?.h1||0);
 if(h1Count===0)structScore-=30;
 else if(h1Count>1)structScore-=18;
 if((hd.total||0)===0)structScore-=20;
 if((hd.jumpCount||0)>0)structScore-=Math.min(20,(hd.jumpCount||0)*8);
 const wordCount=Number(ov.wordCount||0);
 if(wordCount<120)structScore-=25;
 else if(wordCount<300)structScore-=10;

 const rawRes=snap.resources&&typeof snap.resources==='object'?snap.resources:{};
 const rawCats=rawRes.categories&&typeof rawRes.categories==='object'?rawRes.categories:{};
 const catMeta=[
  ['document','Document'],
  ['script','JS'],
  ['stylesheet','CSS'],
  ['image','Images'],
  ['font','Fonts'],
  ['fetch','Fetch/XHR'],
  ['other','Other']
 ];
 const categories=catMeta.map(([key,label])=>({
  key,
  label,
  count:Math.max(0,Number(rawCats[key]?.count||0)),
  transferKb:Math.max(0,Number(Number(rawCats[key]?.transferKb||0).toFixed(1)))
 }));
 const catSumKb=categories.reduce((s,c)=>s+c.transferKb,0);
 const totalTransferKb=Number(rawRes.totalTransferKb??catSumKb)||0;
 const firstPartyKb=Number(rawRes.firstPartyKb??0)||0;
 const thirdPartyKb=Number(rawRes.thirdPartyKb??0)||0;
 const totalRequests=Math.max(0,Number(rawRes.totalRequests??categories.reduce((s,c)=>s+c.count,0))||0);
 const thirdPartyRequests=Math.max(0,Number(rawRes.thirdPartyRequests??0)||0);
 const thirdPartyPct=totalTransferKb>0?clampScore((thirdPartyKb/totalTransferKb)*100):0;
 const heaviest=(Array.isArray(rawRes.heaviest)?rawRes.heaviest:[]).slice(0,8).map(item=>({
  name:String(item?.name||'').slice(0,300),
  host:String(item?.host||''),
  category:String(item?.category||'other'),
  isThirdParty:Boolean(item?.isThirdParty),
  transferKb:Math.max(0,Number(Number(item?.transferKb||0).toFixed(1))),
  durationMs:Math.max(0,Math.round(Number(item?.durationMs||0)))
 }));

 let perfScore=100;
 if(cwv.ttfbMs!==null&&cwv.ttfbMs!==undefined){
  if(cwv.ttfbMs>1800)perfScore-=22;
  else if(cwv.ttfbMs>800)perfScore-=10;
 }
 if(cwv.fcpMs!==null&&cwv.fcpMs!==undefined){
  if(cwv.fcpMs>3000)perfScore-=18;
  else if(cwv.fcpMs>1800)perfScore-=8;
 }
 if(cwv.lcpMs!==null&&cwv.lcpMs!==undefined){
  if(cwv.lcpMs>4000)perfScore-=28;
  else if(cwv.lcpMs>2500)perfScore-=14;
 }
 if(cwv.cls!==null&&cwv.cls!==undefined){
  if(cwv.cls>0.25)perfScore-=20;
  else if(cwv.cls>0.1)perfScore-=10;
 }
 if((ov.blockingHeadScripts||0)>0)perfScore-=Math.min(18,(ov.blockingHeadScripts||0)*6);
 if(totalTransferKb>3000)perfScore-=16;
 else if(totalTransferKb>1500)perfScore-=8;

 let linksMediaScore=100;
 const linkTotal=Number(lk.total||0);
 const imgTotal=Number(im.total||0);
 if((lk.emptyAnchor||0)>0)linksMediaScore-=Math.min(18,(lk.emptyAnchor||0)*5);
 if((lk.brokenCount||0)>0)linksMediaScore-=Math.min(35,(lk.brokenCount||0)*12);
 if(linkTotal===0)linksMediaScore-=10;
 if(imgTotal>0&&(im.missingAlt||0)>0){
  const altRatio=(im.missingAlt||0)/imgTotal;
  linksMediaScore-=Math.min(28,Math.round(altRatio*30)+4);
 }
 if((im.oversizedCount||0)>0)linksMediaScore-=Math.min(18,(im.oversizedCount||0)*6);
 if((im.missingDimensions||0)>0)linksMediaScore-=Math.min(14,(im.missingDimensions||0)*4);
 if(im.firstImageLazy)linksMediaScore-=10;

 let schemaSocialScore=100;
 if((sc.errorCount||0)>0)schemaSocialScore-=25;
 if((sc.blockCount||0)===0)schemaSocialScore-=28;
 const missingSocialCount=Array.isArray(so.missingRecommended)?so.missingRecommended.length:0;
 schemaSocialScore-=missingSocialCount*12;

 const scores={
  metadata:clampScore(metaScore),
  structure:clampScore(structScore),
  performance:clampScore(perfScore),
  linksMedia:clampScore(linksMediaScore),
  schemaSocial:clampScore(schemaSocialScore),
  aiGeo:clampScore(geo.readyScore??0)
 };

 const overallScore=clampScore(
  scores.metadata*0.20+
  scores.structure*0.15+
  scores.performance*0.20+
  scores.linksMedia*0.15+
  scores.schemaSocial*0.15+
  scores.aiGeo*0.15
 );
 const grade=overallScore>=85?'A':(overallScore>=70?'B':(overallScore>=55?'C':'D'));

 const timelineDefs=[
  ['ttfb','TTFB',cwv.ttfbMs,800,1800],
  ['fcp','FCP',cwv.fcpMs,1800,3000],
  ['domInteractive','DOM Ready',cwv.domInteractiveMs,2000,3500],
  ['lcp','LCP',cwv.lcpMs,2500,4000],
  ['load','Load',cwv.loadMs,3000,5500]
 ];
 const cwvTimeline=[];
 for(const [key,label,rawMs,okMax,warnMax] of timelineDefs){
  if(rawMs===null||rawMs===undefined||!Number.isFinite(Number(rawMs)))continue;
  const ms=Math.max(0,Math.round(Number(rawMs)));
  const tone=ms<=okMax?'ok':(ms<=warnMax?'warn':'err');
  cwvTimeline.push({key,label,ms,tone});
 }

 const rawTermCounts=Array.isArray(snap.topTermCounts)&&snap.topTermCounts.length>0
  ?snap.topTermCounts
  :(Array.isArray(snap.topTerms)?snap.topTerms.map(t=>({term:String(t),count:1,densityPct:0})):[]);
 const topTerms=rawTermCounts
  .filter(item=>item&&String(item.term||'').trim())
  .slice(0,10)
  .map(item=>({
   term:String(item.term).trim().slice(0,60),
   count:Math.max(1,Math.round(Number(item.count||1))),
   densityPct:Math.max(0,Number(Number(item.densityPct||0).toFixed(2)))
  }));

 return {
  scores,
  overallScore,
  grade,
  cwvTimeline,
  resourceSummary:{
   totalRequests,
   totalTransferKb:Number(totalTransferKb.toFixed(1)),
   firstPartyKb:Number(firstPartyKb.toFixed(1)),
   thirdPartyKb:Number(thirdPartyKb.toFixed(1)),
   thirdPartyRequests,
   thirdPartyPct,
   categories,
   heaviest
  },
  topTerms
 };
}

export function appendAuditHistory(historyMap,snapshot,model,{maxUrls=60,maxPerUrl=25,nowIso}={}){
 const u=safeHttpUrl(snapshot?.url);
 if(!u)return historyMap&&typeof historyMap==='object'?{...historyMap}:{};
 const urlKey=u.href;
 const next=historyMap&&typeof historyMap==='object'?{...historyMap}:{};
 const existing=Array.isArray(next[urlKey])?next[urlKey].slice():[];
 const ts=nowIso||new Date().toISOString();
 const point={
  ts,
  overallScore:clampScore(model?.analytics?.overallScore??0),
  geoScore:clampScore(model?.geo?.readyScore??0),
  lcpMs:model?.overview?.cwv?.lcpMs!==null&&model?.overview?.cwv?.lcpMs!==undefined?Math.round(Number(model.overview.cwv.lcpMs)):null,
  wordCount:Math.max(0,Math.round(Number(model?.overview?.wordCount??snapshot?.wordCount??0)||0)),
  issueCount:Array.isArray(model?.overview?.evaluation?.findings)?model.overview.evaluation.findings.length:0,
  totalTransferKb:Number(Number(model?.analytics?.resourceSummary?.totalTransferKb??0).toFixed(1))||0
 };

 const prev=existing[existing.length-1];
 if(prev){
  const prevMs=Date.parse(prev.ts);
  const currMs=Date.parse(ts);
  const withinWindow=Number.isFinite(prevMs)&&Number.isFinite(currMs)&&Math.abs(currMs-prevMs)<=15000;
  const sameMetrics=
   prev.overallScore===point.overallScore&&
   prev.geoScore===point.geoScore&&
   prev.lcpMs===point.lcpMs&&
   prev.wordCount===point.wordCount&&
   prev.issueCount===point.issueCount&&
   prev.totalTransferKb===point.totalTransferKb;
  if(withinWindow&&sameMetrics){
   existing[existing.length-1]={...prev,ts};
   next[urlKey]=existing;
   return next;
  }
 }

 existing.push(point);
 next[urlKey]=existing.slice(-Math.max(1,maxPerUrl));

 const keys=Object.keys(next);
 if(keys.length>maxUrls){
  keys.sort((a,b)=>{
   const la=next[a]?.[next[a].length-1]?.ts||'';
   const lb=next[b]?.[next[b].length-1]?.ts||'';
   return la<lb?-1:(la>lb?1:0);
  });
  for(const oldKey of keys.slice(0,keys.length-maxUrls)){
   delete next[oldKey];
  }
 }
 return next;
}

export function computeHistoryDelta(entries){
 if(!Array.isArray(entries)||entries.length<2)return null;
 const previous=entries[entries.length-2];
 const latest=entries[entries.length-1];
 if(!previous||!latest)return null;
 const lcpDelta=(latest.lcpMs!==null&&latest.lcpMs!==undefined&&previous.lcpMs!==null&&previous.lcpMs!==undefined)
  ?Math.round(Number(latest.lcpMs)-Number(previous.lcpMs))
  :null;
 return {
  count:entries.length,
  previous,
  latest,
  deltas:{
   overallScore:Math.round(Number(latest.overallScore||0)-Number(previous.overallScore||0)),
   geoScore:Math.round(Number(latest.geoScore||0)-Number(previous.geoScore||0)),
   lcpMs:lcpDelta,
   wordCount:Math.round(Number(latest.wordCount||0)-Number(previous.wordCount||0)),
   issueCount:Math.round(Number(latest.issueCount||0)-Number(previous.issueCount||0)),
   totalTransferKb:Number((Number(latest.totalTransferKb||0)-Number(previous.totalTransferKb||0)).toFixed(1))
  }
 };
}

function escapeHtml(value){
 return String(value??'')
  .replaceAll('&','&amp;')
  .replaceAll('<','&lt;')
  .replaceAll('>','&gt;')
  .replaceAll('"','&quot;')
  .replaceAll('\'','&#39;');
}

export function buildStandaloneAuditHtml(snapshot,model,historyEntries=[],locale='en'){
 const isRu=locale==='ru';
 const ov=model?.overview||{};
 const an=model?.analytics||computePageAnalytics(snapshot,model);
 const sc=an.scores||{};
 const resSum=an.resourceSummary||{};
 const cwv=ov.cwv||{};
 const findings=Array.isArray(ov.evaluation?.findings)?ov.evaluation.findings:[];
 const terms=Array.isArray(an.topTerms)?an.topTerms:[];
 const generatedAt=new Date().toISOString();
 const verifiedPageUrl=safeHttpUrl(ov.url||snapshot?.url)?.href||null;
 const displayPageUrl=verifiedPageUrl||String(ov.url||snapshot?.url||'');
 const renderedUrlNode=verifiedPageUrl
  ?`<a href="${escapeHtml(verifiedPageUrl)}">${escapeHtml(displayPageUrl)}</a>`
  :escapeHtml(displayPageUrl);

 const scoreRows=[
  ['Metadata',sc.metadata??0],
  ['Structure',sc.structure??0],
  ['Performance',sc.performance??0],
  ['Links & Media',sc.linksMedia??0],
  ['Schema & Social',sc.schemaSocial??0],
  ['AI / GEO',sc.aiGeo??0]
 ].map(([label,val])=>`<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(val)} / 100</td></tr>`).join('');

 const findingsRows=findings.length===0
  ?`<tr><td colspan="3">${escapeHtml(extCopy[locale]?.okEmpty||'No findings.')}</td></tr>`
  :findings.map(f=>`<tr><td>${escapeHtml(String(f.severity||'info').toUpperCase())}</td><td><code>${escapeHtml(f.code)}</code></td><td>${escapeHtml(f.message)}</td></tr>`).join('');

 const termsRows=terms.length===0
  ?'<tr><td colspan="3">-</td></tr>'
  :terms.map(t=>`<tr><td>${escapeHtml(t.term)}</td><td>${escapeHtml(t.count)}</td><td>${escapeHtml(t.densityPct)}%</td></tr>`).join('');

 const historyRows=Array.isArray(historyEntries)&&historyEntries.length>0
  ?historyEntries.slice(-10).map(h=>`<tr><td>${escapeHtml(h.ts)}</td><td>${escapeHtml(h.overallScore)}</td><td>${escapeHtml(h.geoScore)}</td><td>${escapeHtml(h.lcpMs??'-')}</td><td>${escapeHtml(h.issueCount)}</td></tr>`).join('')
  :'<tr><td colspan="5">-</td></tr>';

 const titleHeading=isRu?'Отчёт Reproleaf: SEO, CWV и AI/GEO':'Reproleaf Audit Report: SEO, CWV & AI/GEO';
 return `<!doctype html>
<html lang="${escapeHtml(isRu?'ru':'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(titleHeading)} — ${escapeHtml(ov.title||displayPageUrl)}</title>
<style>
body{margin:0;padding:32px;background:#fff;color:#111;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;max-width:960px;margin-inline:auto}
h1{font-size:22px;margin:0 0 4px}
h2{font-size:15px;margin:24px 0 8px;padding-bottom:6px;border-bottom:1px solid #ebedf0}
.meta{color:#6b7280;font-size:12px;margin-bottom:18px}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:16px}
.kpi{border:1px solid #ebedf0;border-radius:4px;padding:10px 12px}
.kpi-val{font-size:20px;font-weight:700}
.kpi-lbl{font-size:12px;color:#6b7280}
table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:12px}
th,td{text-align:left;padding:7px 9px;border-bottom:1px solid #ebedf0;vertical-align:top}
th{color:#6b7280;font-weight:600;background:#f7f8fa}
code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px}
@media print{body{padding:12px}}
</style>
</head>
<body>
<h1>${escapeHtml(titleHeading)}</h1>
<div class="meta">URL: ${renderedUrlNode} &middot; Generated: ${escapeHtml(generatedAt)}</div>
<div class="kpis">
<div class="kpi"><div class="kpi-val">${escapeHtml(an.overallScore)}/100 (${escapeHtml(an.grade)})</div><div class="kpi-lbl">Overall Score</div></div>
<div class="kpi"><div class="kpi-val">${escapeHtml(sc.aiGeo??0)}/100</div><div class="kpi-lbl">AI / GEO Score</div></div>
<div class="kpi"><div class="kpi-val">${escapeHtml(resSum.totalTransferKb??0)} KB</div><div class="kpi-lbl">${escapeHtml(resSum.totalRequests??0)} requests (${escapeHtml(resSum.thirdPartyPct??0)}% 3p)</div></div>
<div class="kpi"><div class="kpi-val">${escapeHtml(cwv.lcpMs!==null&&cwv.lcpMs!==undefined?`${cwv.lcpMs} ms`:'-')}</div><div class="kpi-lbl">LCP / CLS: ${escapeHtml(cwv.cls!==null&&cwv.cls!==undefined?cwv.cls:'-')}</div></div>
</div>
<h2>6-Axis Score Breakdown</h2>
<table><thead><tr><th>Axis</th><th>Score</th></tr></thead><tbody>${scoreRows}</tbody></table>
<h2>Metadata &amp; Core Web Vitals</h2>
<table><tbody>
<tr><th>Title</th><td>${escapeHtml(ov.title||'(missing)')} (${escapeHtml(ov.titleLength||0)} chars, ${escapeHtml(ov.titlePixels||0)}px)</td></tr>
<tr><th>Description</th><td>${escapeHtml(ov.description||'(missing)')} (${escapeHtml(ov.descriptionLength||0)} chars, ${escapeHtml(ov.descriptionPixels||0)}px)</td></tr>
<tr><th>Canonical</th><td>${escapeHtml(ov.canonical||'(missing)')} (${escapeHtml(ov.canonicalStatus||'-')})</td></tr>
<tr><th>TTFB / FCP / LCP</th><td>${escapeHtml(cwv.ttfbMs??'-')} ms / ${escapeHtml(cwv.fcpMs??'-')} ms / ${escapeHtml(cwv.lcpMs??'-')} ms</td></tr>
</tbody></table>
<h2>Findings (${escapeHtml(findings.length)})</h2>
<table><thead><tr><th>Severity</th><th>Code</th><th>Message</th></tr></thead><tbody>${findingsRows}</tbody></table>
<h2>Top Page Terms</h2>
<table><thead><tr><th>Term</th><th>Count</th><th>Density</th></tr></thead><tbody>${termsRows}</tbody></table>
<h2>Audit History</h2>
<table><thead><tr><th>Timestamp</th><th>Overall</th><th>AI/GEO</th><th>LCP (ms)</th><th>Findings</th></tr></thead><tbody>${historyRows}</tbody></table>
</body>
</html>\n`;
}

function truncText(value,maxLen=64){
 const clean=String(value??'').replace(/\s+/g,' ').trim();
 if(clean.length<=maxLen)return clean;
 return `${clean.slice(0,Math.max(1,maxLen-1))}...`;
}

function scoreFillColor(score){
 const n=Number(score||0);
 if(n>=80)return '#157347';
 if(n>=60)return '#014cd9';
 if(n>=40)return '#b45309';
 return '#b91c1c';
}

export function buildShareableAuditCardSvg(snapshot,model,locale='en'){
 const isRu=locale==='ru';
 const resolvedModel=model||buildDetailedInspection(snapshot||{},isRu?'ru':'en');
 const ov=resolvedModel.overview||{};
 const an=resolvedModel.analytics||computePageAnalytics(snapshot||{},resolvedModel);
 const sc=an.scores||{};
 const cwv=ov.cwv||{};
 const geo=resolvedModel.geo||{};
 const findings=Array.isArray(ov.evaluation?.findings)?ov.evaluation.findings:[];
 const dateIso=new Date().toISOString().slice(0,10);

 let displayUrl=String(ov.url||snapshot?.url||'https://example.com');
 try{
  const parsed=new URL(displayUrl);
  const pathPart=parsed.pathname&&parsed.pathname!=='/'?parsed.pathname:'';
  displayUrl=`${parsed.hostname}${pathPart}`;
 }catch{}
 displayUrl=truncText(displayUrl,58);

 const overallScore=clampScore(an.overallScore??0);
 const geoScore=clampScore(sc.aiGeo??geo.readyScore??0);
 const grade=truncText(an.grade||'C',2);
 const overallColor=scoreFillColor(overallScore);
 const geoColor=scoreFillColor(geoScore);

 const llms=geo.llmsProbe;
 let llmsLabel=isRu?'Не проверен (/llms.txt)':'Not probed';
 let llmsColor='#6b7280';
 if(llms&&typeof llms==='object'){
  if(llms.valid){
   llmsLabel=`Valid (${Number(llms.linkCount||0)} links)`;
   llmsColor='#157347';
  }else if(llms.soft404){
   llmsLabel='Soft-404 (HTML)';
   llmsColor='#b91c1c';
  }else if(llms.present){
   llmsLabel='Incomplete';
   llmsColor='#b45309';
  }else{
   llmsLabel='Missing (404)';
   llmsColor='#b91c1c';
  }
 }

 const robots=geo.robotsProbe;
 let botsLabel=isRu?'Не проверено':'Not probed';
 let botsColor='#6b7280';
 if(robots&&robots.present){
  const allowed=Number(robots.searchAllowedCount||0);
  const total=Array.isArray(robots.bots)?robots.bots.filter(b=>b.role==='search').length:5;
  botsLabel=`${allowed}/${total} Allowed`;
  botsColor=robots.searchBlockedCount>0?'#b45309':'#157347';
 }

 const techDiff=resolvedModel.techDiff;
 let jsLabel=isRu?`Слов: ${Number(ov.wordCount||0)} · H1: ${Number(resolvedModel.headings?.counts?.h1||0)}`:`Words: ${Number(ov.wordCount||0)} · H1: ${Number(resolvedModel.headings?.counts?.h1||0)}`;
 let jsColor='#111827';
 if(techDiff&&techDiff.ok&&techDiff.diff){
  const hiddenPct=Number(techDiff.diff.hiddenWithoutJsPct||0);
  jsLabel=`Hidden w/o JS: ${hiddenPct}%`;
  jsColor=hiddenPct>=30?'#b91c1c':(hiddenPct>=15?'#b45309':'#157347');
 }

 const axes=[
  [isRu?'Метаданные':'Metadata',clampScore(sc.metadata??0)],
  [isRu?'Структура':'Structure',clampScore(sc.structure??0)],
  [isRu?'Скорость':'Performance',clampScore(sc.performance??0)],
  [isRu?'Ссылки и медиа':'Links & Media',clampScore(sc.linksMedia??0)],
  [isRu?'Schema и соцсети':'Schema & Social',clampScore(sc.schemaSocial??0)],
  ['AI / GEO',geoScore]
 ];

 const barsSvg=axes.map(([label,val],idx)=>{
  const y=154+idx*27;
  const fillW=Math.max(4,Math.round((390*val)/100));
  const color=scoreFillColor(val);
  return `<text x="538" y="${y+10}" font-size="12.5" font-weight="600" fill="#374151">${escapeHtml(label)}</text>`
   +`<rect x="682" y="${y}" width="390" height="12" rx="6" fill="#ebedf0"/>`
   +`<rect x="682" y="${y}" width="${fillW}" height="12" rx="6" fill="${color}"/>`
   +`<text x="1124" y="${y+10}" text-anchor="end" font-size="12.5" font-weight="700" fill="${color}">${escapeHtml(val)}</text>`;
 }).join('');

 const lcpText=cwv.lcpMs!==null&&cwv.lcpMs!==undefined?`${Math.round(Number(cwv.lcpMs))} ms`:'-';
 const clsText=cwv.cls!==null&&cwv.cls!==undefined?String(cwv.cls):'-';
 const idxText=ov.indexability==='indexable'?'Indexable':'Noindex';
 const idxColor=ov.indexability==='indexable'?'#157347':'#b91c1c';

 let findingsSvg='';
 if(findings.length===0){
  const emptyText=truncText(extCopy[locale]?.okEmpty||'No critical SEO or AI-visibility issues detected.',96);
  findingsSvg=`<rect x="76" y="472" width="1048" height="44" rx="8" fill="#ecfdf3" stroke="#bbf7d0"/>`
   +`<text x="94" y="499" font-size="13.5" font-weight="600" fill="#157347">${escapeHtml(emptyText)}</text>`;
 }else{
  findingsSvg=findings.slice(0,3).map((f,idx)=>{
   const y=476+idx*26;
   const sev=String(f?.severity||'info').toUpperCase();
   const sevBg=sev==='ERROR'?'#fef2f2':(sev==='WARNING'?'#fffbeb':'#eff6ff');
   const sevColor=sev==='ERROR'?'#b91c1c':(sev==='WARNING'?'#b45309':'#014cd9');
   const code=truncText(f?.code||'finding',34);
   const msg=truncText(f?.message||'',86);
   return `<rect x="76" y="${y-14}" width="64" height="20" rx="4" fill="${sevBg}"/>`
    +`<text x="108" y="${y}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${sevColor}">${escapeHtml(sev)}</text>`
    +`<text x="152" y="${y}" font-size="12" font-weight="700" fill="#111827">${escapeHtml(code)}</text>`
    +`<text x="390" y="${y}" font-size="12" fill="#4b5563">${escapeHtml(msg)}</text>`;
  }).join('');
 }

 const headingTitle=isRu?'Карта аудита: SEO и AI/GEO':'Technical SEO & AI/GEO Scorecard';
 const axesTitle=isRu?'Оценка по 6 осям здоровья страницы':'6-Axis Page Health Breakdown';
 const findingsTitle=isRu?`Ключевые замечания (${findings.length})`:`Top Priority Findings (${findings.length})`;
 const footerText=isRu?'Проверено в Reproleaf — бесплатный инспектор SEO и AI/GEO':'Audited with Reproleaf — Free Technical SEO & AI/GEO Inspector';
 const donorObj=resolvedModel.donor||{verdict:'CAUTION',score:0};
 const dVerdict=String(donorObj.verdict||'CAUTION').toUpperCase();
 const dScore=clampScore(donorObj.score??0);
 const dBg=dVerdict==='BUY'?'#dcfce7':(dVerdict==='AVOID'?'#fee2e2':'#fef3c7');
 const dColor=dVerdict==='BUY'?'#157347':(dVerdict==='AVOID'?'#b91c1c':'#b45309');

 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">`
  +`<g font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif">`
  +`<rect width="1200" height="630" fill="#f4f6f9"/>`
  +`<rect x="28" y="24" width="1144" height="582" rx="14" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>`
  +`<rect x="56" y="44" width="112" height="30" rx="6" fill="#014cd9"/>`
  +`<text x="112" y="64" text-anchor="middle" font-size="13" font-weight="800" fill="#ffffff" letter-spacing="0.8">REPROLEAF</text>`
  +`<text x="182" y="64" font-size="16" font-weight="700" fill="#111827">${escapeHtml(headingTitle)}</text>`
  +`<rect x="492" y="46" width="166" height="26" rx="6" fill="${dBg}"/>`
  +`<text x="575" y="63" text-anchor="middle" font-size="11.5" font-weight="700" fill="${dColor}">DONOR: ${escapeHtml(dVerdict)} (${escapeHtml(dScore)})</text>`
  +`<text x="1144" y="56" text-anchor="end" font-size="13" font-weight="600" fill="#014cd9">${escapeHtml(displayUrl)}</text>`
  +`<text x="1144" y="75" text-anchor="end" font-size="11.5" fill="#6b7280">${escapeHtml(dateIso)}</text>`
  +`<line x1="56" y1="96" x2="1144" y2="96" stroke="#ebedf0"/>`
  +`<rect x="56" y="114" width="440" height="214" rx="10" fill="#f8fafc" stroke="#e5e7eb"/>`
  +`<text x="80" y="138" font-size="12" font-weight="700" fill="#6b7280">${escapeHtml(isRu?'ОБЩИЙ БАЛЛ SEO':'OVERALL SEO SCORE')}</text>`
  +`<text x="80" y="186" font-size="44" font-weight="800" fill="${overallColor}">${escapeHtml(overallScore)}</text>`
  +`<text x="166" y="186" font-size="16" font-weight="600" fill="#6b7280">/100</text>`
  +`<rect x="214" y="148" width="46" height="36" rx="8" fill="${overallColor}"/>`
  +`<text x="237" y="172" text-anchor="middle" font-size="18" font-weight="800" fill="#ffffff">${escapeHtml(grade)}</text>`
  +`<line x1="282" y1="128" x2="282" y2="202" stroke="#e5e7eb"/>`
  +`<text x="304" y="138" font-size="12" font-weight="700" fill="#6b7280">AI / GEO SCORE</text>`
  +`<text x="304" y="186" font-size="44" font-weight="800" fill="${geoColor}">${escapeHtml(geoScore)}</text>`
  +`<text x="392" y="186" font-size="16" font-weight="600" fill="#6b7280">/100</text>`
  +`<line x1="76" y1="220" x2="476" y2="220" stroke="#e5e7eb"/>`
  +`<text x="80" y="248" font-size="11" font-weight="600" fill="#6b7280">INDEXABILITY</text>`
  +`<text x="80" y="272" font-size="15" font-weight="700" fill="${idxColor}">${escapeHtml(idxText)}</text>`
  +`<text x="188" y="248" font-size="11" font-weight="600" fill="#6b7280">LCP</text>`
  +`<text x="188" y="272" font-size="15" font-weight="700" fill="#111827">${escapeHtml(lcpText)}</text>`
  +`<text x="292" y="248" font-size="11" font-weight="600" fill="#6b7280">CLS</text>`
  +`<text x="292" y="272" font-size="15" font-weight="700" fill="#111827">${escapeHtml(clsText)}</text>`
  +`<text x="390" y="248" font-size="11" font-weight="600" fill="#6b7280">${escapeHtml(isRu?'ЗАМЕЧАНИЯ':'FINDINGS')}</text>`
  +`<text x="390" y="272" font-size="15" font-weight="700" fill="#111827">${escapeHtml(findings.length)}</text>`
  +`<rect x="516" y="114" width="628" height="214" rx="10" fill="#ffffff" stroke="#e5e7eb"/>`
  +`<text x="538" y="138" font-size="12.5" font-weight="700" fill="#111827">${escapeHtml(axesTitle)}</text>`
  +barsSvg
  +`<rect x="56" y="344" width="1088" height="64" rx="10" fill="#f8fafc" stroke="#e5e7eb"/>`
  +`<text x="80" y="368" font-size="11" font-weight="700" fill="#6b7280">/llms.txt STATUS</text>`
  +`<text x="80" y="392" font-size="15" font-weight="700" fill="${llmsColor}">${escapeHtml(llmsLabel)}</text>`
  +`<line x1="420" y1="356" x2="420" y2="396" stroke="#e5e7eb"/>`
  +`<text x="444" y="368" font-size="11" font-weight="700" fill="#6b7280">AI SEARCH BOTS</text>`
  +`<text x="444" y="392" font-size="15" font-weight="700" fill="${botsColor}">${escapeHtml(botsLabel)}</text>`
  +`<line x1="780" y1="356" x2="780" y2="396" stroke="#e5e7eb"/>`
  +`<text x="804" y="368" font-size="11" font-weight="700" fill="#6b7280">${escapeHtml(techDiff&&techDiff.ok?'JS HYDRATION':'CONTENT STRUCTURE')}</text>`
  +`<text x="804" y="392" font-size="15" font-weight="700" fill="${jsColor}">${escapeHtml(jsLabel)}</text>`
  +`<rect x="56" y="424" width="1088" height="128" rx="10" fill="#ffffff" stroke="#e5e7eb"/>`
  +`<text x="76" y="448" font-size="12.5" font-weight="700" fill="#111827">${escapeHtml(findingsTitle)}</text>`
  +findingsSvg
  +`<text x="56" y="582" font-size="12" fill="#6b7280">${escapeHtml(footerText)}</text>`
  +`<text x="1144" y="582" text-anchor="end" font-size="12" font-weight="700" fill="#014cd9">evolkov.tech/tools/reproleaf</text>`
  +`</g>`
  +`</svg>\n`;
}

export function buildWorkbenchHandoffPayload(snapshot,model){
 const verifiedPage=safeHttpUrl(snapshot?.url||model?.overview?.url)?.href||'';
 const rawResults=Array.isArray(model?.serp?.brief?.results)?model.serp.brief.results:[];
 if(snapshot?.serp?.isSerp&&rawResults.length>0){
  const seen=new Set();
  const cleanResults=[];
  for(const item of rawResults){
   const valid=safeHttpUrl(item?.url);
   if(!valid||seen.has(valid.href))continue;
   seen.add(valid.href);
   cleanResults.push({
    position:Number.isFinite(Number(item?.position))?Math.max(1,Math.round(Number(item.position))):cleanResults.length+1,
    url:valid.href,
    title:truncText(item?.title||valid.hostname,300),
    domain:valid.hostname.replace(/^www\./,'')
   });
   if(cleanResults.length>=10)break;
  }
  if(cleanResults.length>0){
   return {
    mode:'serp',
    url:verifiedPage||cleanResults[0].url,
    title:truncText(snapshot?.title||model?.serp?.brief?.query||'SERP Capture',300),
    query:truncText(model?.serp?.brief?.query||snapshot?.serp?.query||'',200),
    urls:cleanResults.map(r=>r.url),
    results:cleanResults
   };
  }
 }
 return {
  mode:'page',
  url:verifiedPage,
  title:truncText(snapshot?.title||model?.overview?.title||verifiedPage,300),
  query:'',
  urls:verifiedPage?[verifiedPage]:[],
  results:[],
  overallScore:clampScore(model?.analytics?.overallScore??0),
  geoScore:clampScore(model?.geo?.readyScore??0),
  donorVerdict:String(model?.donor?.verdict||'CAUTION'),
  donorScore:clampScore(model?.donor?.score??0),
  findingsCount:Array.isArray(model?.overview?.evaluation?.findings)?model.overview.evaluation.findings.length:0
 };
}
