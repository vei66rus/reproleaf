export const extCopy={
 ru:{
  badge:'activeTab only',
  note:'Чтение открытой вкладки только по клику. Нулевая сетевая телеметрия.',
  inspectBtn:'Проверить вкладку',
  extractBtn:'SERP / Конкурент JSON',
  copyPacketBtn:'Пакет Reproleaf',
  copyPromptBtn:'Промпт для Cursor / Claude',
  copyBriefBtn:'SERP ТЗ / Brief',
  openWebBtn:'Открыть на evolkov.tech',
  tabInspect:'Аудит страницы',
  tabExtract:'SERP / Gap',
  langLabel:'EN',
  reading:'Чтение DOM активной вкладки…',
  noTab:'Активная вкладка недоступна.',
  readFail:'Не удалось прочитать DOM этой вкладки.',
  blocked:'Браузер не разрешил доступ к системной странице.',
  doneInspect:'Проверка завершена: SEO, JSON-LD, DOM и AI-видимость.',
  doneExtractSerp:'Извлечена SERP-выдача для кластеризатора Reproleaf.',
  doneExtractComp:'Извлечён профиль страницы для SERP Gap Analyzer.',
  copiedPacket:'JSON-пакет скопирован в буфер обмена.',
  copiedPrompt:'Промпт замечаний для AI-редактора скопирован.',
  copiedBrief:'SERP-бриф (Markdown ТЗ) скопирован в буфер обмена.',
  copiedAndWeb:'Отчёт скопирован. Открыта веб-панель evolkov.tech.',
  copyFail:'Не удалось скопировать в буфер обмена.',
  mHeadings:'Заголовки',
  mWords:'Слов',
  mIssues:'Замечания',
  okEmpty:'Критических замечаний по структуре, JSON-LD и AI-видимости не обнаружено.',
  serpFoundPrefix:'SERP:'
 },
 en:{
  badge:'activeTab only',
  note:'Inspects the active tab only on click. Zero background collection or network sends.',
  inspectBtn:'Inspect Active Tab',
  extractBtn:'Extract SERP / Competitor',
  copyPacketBtn:'Copy Reproleaf JSON',
  copyPromptBtn:'Copy Prompt for Cursor / Claude',
  copyBriefBtn:'Copy SERP Brief',
  openWebBtn:'Open in evolkov.tech',
  tabInspect:'Page Audit',
  tabExtract:'SERP / Gap',
  langLabel:'RU',
  reading:'Reading active tab DOM…',
  noTab:'Active tab is unavailable.',
  readFail:'Failed to read active tab DOM.',
  blocked:'Browser restricted access to this internal tab.',
  doneInspect:'Inspection complete: SEO, JSON-LD, DOM perf & AI visibility.',
  doneExtractSerp:'Extracted live SERP results for Reproleaf SERP clusterer.',
  doneExtractComp:'Extracted competitor profile for Reproleaf SERP Gap Analyzer.',
  copiedPacket:'JSON packet copied to clipboard.',
  copiedPrompt:'Fix prompt for AI editor copied to clipboard.',
  copiedBrief:'SERP Markdown brief copied to clipboard.',
  copiedAndWeb:'Sanitized packet copied. Opened evolkov.tech web panel.',
  copyFail:'Clipboard write failed.',
  mHeadings:'Headings',
  mWords:'Words',
  mIssues:'Findings',
  okEmpty:'No structural SEO, JSON-LD, DOM perf or AI-visibility issues detected.',
  serpFoundPrefix:'SERP:'
 }
};

export function resolveWebPanelUrl(locale='en',toolSlug='geo-readiness-checker'){
 const cleanSlug=String(toolSlug||'geo-readiness-checker').replace(/[^a-z0-9-]/gi,'')||'geo-readiness-checker';
 return locale==='ru'
  ?`https://evolkov.tech/tools/${cleanSlug}/`
  :`https://evolkov.tech/en/tools/${cleanSlug}/`;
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
  if(prev>0&&h.level>prev+1){
   findings.push({severity:'warning',code:'heading-level-gap',message:isRu?`Скачок уровня H${prev} -> H${h.level} («${h.text.slice(0,50)}»).`:`Heading jump H${prev} -> H${h.level} ("${h.text.slice(0,50)}").`});
  }
  prev=h.level;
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
