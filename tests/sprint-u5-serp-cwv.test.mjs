import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {evaluateRenderTelemetry,renderAndDiffCrawlPages} from '../src/live-render-audit.mjs';
import {exportCrawlHtml} from '../src/crawl-report.mjs';
import {analyzeSerpGap} from '../src/serp-gap-analyzer.mjs';
import {buildSerpBriefFromSnapshot} from '../integrations/chrome-extension/handoff-core.mjs';

test('evaluateRenderTelemetry scores CWV thresholds, JS payload, blocking resources, hidden-without-JS and NaN guards',()=>{
 const poor=evaluateRenderTelemetry({
  lcpMs:4500,
  lcpElement:'img',
  cls:0.31,
  jsTransferBytes:650*1024,
  cssTransferBytes:30*1024,
  renderBlockingScripts:3,
  renderBlockingStylesheets:2
 },{rawWordCount:20,renderedWordCount:200,url:'https://cwv.test/slow'});

 assert.equal(poor.hiddenWithoutJsPct,90);
 assert.equal(poor.telemetry.jsTransferKb,650);
 assert.equal(poor.telemetry.renderBlockingCount,5);
 assert.ok(poor.findings.some(f=>f.code==='CWV_POOR_LCP'&&f.severity==='error'));
 assert.ok(poor.findings.some(f=>f.code==='CWV_POOR_CLS'&&f.severity==='error'));
 assert.ok(poor.findings.some(f=>f.code==='RENDER_HEAVY_JS_PAYLOAD'&&f.severity==='warning'));
 assert.ok(poor.findings.some(f=>f.code==='RENDER_BLOCKING_RESOURCES'&&f.severity==='warning'));
 assert.ok(poor.findings.some(f=>f.code==='RENDER_CONTENT_HIDDEN_NO_JS'&&f.severity==='warning'));

 const warnLcp=evaluateRenderTelemetry({lcpMs:2900,cls:0.15},{rawWordCount:200,renderedWordCount:210,url:'https://cwv.test/mid'});
 assert.ok(warnLcp.findings.some(f=>f.code==='CWV_NEEDS_IMPROVEMENT_LCP'&&f.severity==='warning'));
 assert.ok(warnLcp.findings.some(f=>f.code==='CWV_NEEDS_IMPROVEMENT_CLS'&&f.severity==='warning'));

 const clean=evaluateRenderTelemetry({
  lcpMs:1100,
  cls:0.01,
  jsTransferBytes:90*1024,
  renderBlockingScripts:1,
  renderBlockingStylesheets:1
 },{rawWordCount:250,renderedWordCount:250,url:'https://cwv.test/fast'});
 assert.equal(clean.hiddenWithoutJsPct,0);
 assert.equal(clean.findings.length,0);

 const clamped=evaluateRenderTelemetry({lcpMs:'bad',cls:false,jsTransferBytes:[],renderBlockingScripts:'   '},{rawWordCount:100,renderedWordCount:50});
 assert.equal(clamped.telemetry.lcpMs,null);
 assert.equal(clamped.telemetry.cls,null);
 assert.equal(clamped.telemetry.jsTransferBytes,null);
 assert.equal(clamped.telemetry.renderBlockingScripts,0);
 assert.equal(clamped.hiddenWithoutJsPct,0);
});

test('renderAndDiffCrawlPages aggregates CWV summary and exportCrawlHtml renders CWV table with XSS escaping',async()=>{
 const prose=Array.from({length:170},()=>'benchmark').join(' ');
 const pages=[
  {
   url:'https://render.test/',
   finalUrl:'https://render.test/',
   status:200,
   html:'<html><head><title>App</title></head><body><div id="root"></div></body></html>'
  },
  {
   url:'https://render.test/xss?q=%3Cimg%20src=x%20onerror=alert(1)%3E',
   finalUrl:'https://render.test/xss?q=%3Cimg%20src=x%20onerror=alert(1)%3E',
   status:200,
   html:`<html><head><title>Static Page</title><meta name="description" content="Desc"></head><body><h1>Static</h1><p>${prose}</p></body></html>`
  }
 ];

 const rendered=`<html><head><title>App Rendered</title><meta name="description" content="Desc"><link rel="canonical" href="https://render.test/"></head><body><h1>Hero</h1><p>${prose}</p><a href="/a">A</a><a href="/b">B</a><a href="/c">C</a><a href="/d">D</a><a href="/e">E</a></body></html>`;

 const diff=await renderAndDiffCrawlPages(pages,{
  renderer:{
   render:async url=>{
    if(url==='https://render.test/'){
     return {
      html:rendered,
      telemetry:{lcpMs:4200,cls:0.28,jsTransferBytes:700*1024,renderBlockingScripts:3,renderBlockingStylesheets:2}
     };
    }
    return `<html><head><title>Static Page</title><meta name="description" content="Desc"><link rel="canonical" href="${url}"></head><body><h1>Static</h1><p>${prose}</p></body></html>`;
   }
  }
 });

 assert.equal(diff.summary.renderedCount,2);
 assert.equal(diff.pages[0].hiddenWithoutJsPct,100);
 assert.equal(diff.pages[1].hiddenWithoutJsPct,0);
 assert.equal(diff.summary.cwvSummary.avgHiddenWithoutJsPct,50);
 assert.equal(diff.summary.cwvSummary.poorLcpCount,1);
 assert.equal(diff.summary.cwvSummary.poorClsCount,1);
 assert.equal(diff.summary.cwvSummary.maxLcpMs,4200);
 assert.equal(diff.summary.cwvSummary.maxCls,0.28);
 assert.ok(diff.findings.some(f=>f.code==='RENDER_CONTENT_HIDDEN_NO_JS'));

 const htmlOut=exportCrawlHtml({
  summary:{origin:'https://render.test',startUrl:'https://render.test/',crawledPages:2},
  profile:{summary:{},findings:[]},
  anomalies:{summary:{},findings:[]},
  renderDiff:diff,
  pages
 });
 assert.ok(htmlOut.includes('JavaScript Rendering &amp; Core Web Vitals (2)'));
 assert.ok(htmlOut.includes('4200'));
 assert.ok(htmlOut.includes('0.28'));
 assert.equal(htmlOut.includes('<img src=x onerror=alert(1)>'),false);
});

test('buildSerpBriefFromSnapshot compiles Google and Yandex SERP briefs compatible with analyzeSerpGap',()=>{
 const longTerm='a'.repeat(160);
 const googleBrief=buildSerpBriefFromSnapshot({
  url:'https://www.google.com/search?q=llms+txt+seo',
  serp:{
   isSerp:true,
   engine:'google',
   query:'llms txt seo',
   urls:['https://docs.alpha.test/llms-txt','https://guide.beta.test/geo-audit'],
   results:[
    {position:1,url:'https://docs.alpha.test/llms-txt',title:`How llms.txt helps AI crawlers ${longTerm}`,snippet:'Structured markdown index for LLM crawlers and retrieval pipelines.'},
    {position:2,url:'https://guide.beta.test/geo-audit',title:'GEO audit and llms.txt checklist',snippet:'AI crawlers check markdown endpoints and token budgets.'},
    {position:3,url:'https://docs.alpha.test/llms-txt#:~:text=highlight',title:'Hash duplicate ignored',snippet:'Dup'},
    {position:4,url:`https://overlong.test/${'x'.repeat(2060)}`,title:'Too long ignored',snippet:'Overlong URL'}
   ],
   aiOverview:{
    present:true,
    text:'llms.txt provides curated markdown links at the site root for LLM systems.',
    citationUrls:['https://docs.alpha.test/llms-txt','javascript:alert(1)']
   },
   questions:['What goes inside llms.txt?','Does llms.txt replace robots.txt?'],
   relatedSearches:['llms-full.txt format','llms.txt validator']
  }
 },'en');

 assert.equal(googleBrief.ok,true);
 assert.equal(googleBrief.resultsCount,2);
 assert.ok(googleBrief.serpGapInput.competitors.every(c=>c.terms.every(t=>t.length<=120)));
 assert.equal(googleBrief.aiOverview.present,true);
 assert.equal(googleBrief.aiOverview.citationUrls.length,1);
 assert.equal(googleBrief.questionsCount,2);
 assert.ok(googleBrief.commonTitleTerms.some(t=>t.term==='llms'||t.term==='crawlers'));
 assert.ok(googleBrief.markdownBrief.includes('# SERP Content Brief: llms txt seo'));
 assert.ok(googleBrief.markdownBrief.includes('What goes inside llms.txt?'));
 assert.ok(googleBrief.markdownBrief.includes('llms-full.txt format'));

 const gapResult=analyzeSerpGap(googleBrief.serpGapInput);
 assert.equal(gapResult.benchmarks.competitorCount,2);

 const yandexRuBrief=buildSerpBriefFromSnapshot({
  url:'https://ya.ru/search/?text=аудит+сайта',
  serp:{
   isSerp:true,
   engine:'yandex',
   query:'аудит сайта',
   urls:['https://site-one.test/audit'],
   results:[{position:1,url:'https://site-one.test/audit',title:'Технический аудит сайта',snippet:'Полный чеклист технического SEO и редиректов.'}],
   aiOverview:{present:false,text:'',citationUrls:[]},
   questions:[],
   relatedSearches:[]
  }
 },'ru');
 assert.equal(yandexRuBrief.ok,true);
 assert.ok(yandexRuBrief.markdownBrief.includes('# SERP-бриф: аудит сайта'));
 assert.ok(yandexRuBrief.markdownBrief.includes('Answer-First + GEO'));
});

test('Chrome popup.js syntax is valid and avoids innerHTML',async()=>{
 const popupPath=fileURLToPath(new URL('../integrations/chrome-extension/popup.js',import.meta.url));
 execFileSync(process.execPath,['--check',popupPath],{encoding:'utf8'});
 const popupSource=await readFile(popupPath,'utf8');
 assert.equal(popupSource.includes('innerHTML'),false);
});
