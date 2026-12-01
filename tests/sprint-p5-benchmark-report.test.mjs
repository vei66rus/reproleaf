import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {validateBenchmarkDataset} from '../src/benchmark-dataset.mjs';
import {
 renderBenchmarkHtml,
 renderBenchmarkMarkdown,
 summarizeBenchmarkStudy
} from '../src/benchmark-report.mjs';

const repoRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('summarizeBenchmarkStudy, renderBenchmarkMarkdown and renderBenchmarkHtml escape untrusted inputs and compute aggregates',()=>{
 const dataset={
  generatedAt:'2026-12-01T07:00:00.000Z',
  sha256:'a'.repeat(64),
  summary:{
   methodology:'Ethical public probe',
   userAgent:'ReproleafBenchmarkBot/2.0',
   totalOrigins:4,
   reachableCount:3,
   skippedByRobotsCount:1,
   validLlmsTxtCount:2,
   jsonLdAdoptedCount:2,
   oaiSearchAllowedCount:3,
   perplexityAllowedCount:2,
   gptBotBlockedCount:1
  },
  results:[
   {
    origin:'https://alpha.example',
    status:'ok',
    homeStatus:200,
    ttfbMs:120,
    wordCount:450,
    jsonLdTypes:['Organization','<script>alert(1)</script>'],
    llmsTxtStatus:200,
    llmsTxtValid:true,
    aiBots:{'OAI-SearchBot':'allowed',PerplexityBot:'allowed',GPTBot:'blocked',ClaudeBot:'allowed'},
    score:100
   },
   {
    origin:'https://beta.example',
    status:'ok',
    homeStatus:200,
    ttfbMs:240,
    wordCount:300,
    jsonLdTypes:['WebSite'],
    llmsTxtStatus:200,
    llmsTxtValid:true,
    aiBots:{'OAI-SearchBot':'allowed',PerplexityBot:'allowed',GPTBot:'allowed',ClaudeBot:'allowed'},
    score:100
   },
   {
    origin:'https://gamma.example',
    status:'ok',
    homeStatus:200,
    ttfbMs:480,
    wordCount:50,
    jsonLdTypes:[],
    llmsTxtStatus:404,
    llmsTxtValid:false,
    aiBots:{'OAI-SearchBot':'allowed',PerplexityBot:'blocked',GPTBot:'allowed',ClaudeBot:'blocked'},
    score:40
   },
   {
    origin:'https://blocked.example',
    status:'skipped_by_robots',
    homeStatus:null,
    ttfbMs:null,
    wordCount:0,
    jsonLdTypes:[],
    llmsTxtStatus:null,
    llmsTxtValid:false,
    aiBots:{},
    score:0
   }
  ]
 };

 const categories={
  'AI & Models':['https://alpha.example','https://beta.example'],
  'SEO & Marketing':['https://gamma.example','https://blocked.example']
 };

 const study=summarizeBenchmarkStudy(dataset,{categories});
 assert.equal(study.totalOrigins,4);
 assert.equal(study.reachableCount,3);
 assert.equal(study.skippedByRobotsCount,1);
 assert.equal(study.validLlmsTxtPct,67);
 assert.equal(study.jsonLdAdoptedPct,67);
 assert.equal(study.gptBotBlockedPct,33);
 assert.equal(study.avgScore,80);
 assert.equal(study.medianTtfbMs,240);
 assert.equal(study.perfectScoreOrigins.length,2);
 assert.equal(study.splitPolicyOrigins.length,1);
 assert.equal(study.splitPolicyOrigins[0].domain,'alpha.example');
 assert.equal(study.categoryBreakdown.length,2);

 const md=renderBenchmarkMarkdown(dataset,{categories});
 assert.ok(md.includes('## Key Findings'));
 assert.ok(md.includes('alpha.example'));
 assert.ok(md.includes('Split AI Policy'));

 const html=renderBenchmarkHtml(dataset,{categories});
 assert.ok(html.includes('#014cd9'));
 assert.ok(html.includes('#ebedf0'));
 assert.equal(html.includes('<script>alert(1)</script>'),false);
 assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
 assert.equal(/<script\b/i.test(html),false);

 execFileSync(process.execPath,['--check',path.join(repoRoot,'src','benchmark-report.mjs')],{stdio:'pipe'});
});

test('persisted 100-domain benchmark dataset passes schema and SHA-256 verification',async()=>{
 const raw=await readFile(path.join(repoRoot,'benchmarks','ai-geo-benchmark-2026.json'),'utf8');
 const cohortRaw=await readFile(path.join(repoRoot,'benchmarks','cohorts','top-100-web-2026.json'),'utf8');
 const dataset=JSON.parse(raw);
 const cohort=JSON.parse(cohortRaw);

 const validated=await validateBenchmarkDataset(dataset);
 assert.equal(validated.integrity.status,'match');
 assert.equal(dataset.summary.totalOrigins,100);
 assert.equal(dataset.results.length,100);
 assert.ok(dataset.summary.reachableCount>=40);

 const study=summarizeBenchmarkStudy(dataset,{categories:cohort.categories});
 assert.equal(study.categoryBreakdown.length,5);
});
