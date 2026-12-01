import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {
 LOCAL_SEARCH_DOMAINS,
 LOCAL_SEARCH_LANGUAGES,
 LOCAL_SEARCH_LOCATIONS,
 buildLocalSearchUrl,
 buildSavedUrlEntry,
 encodeGoogleUule,
 exportSavedUrlsCsv,
 exportSerpResultsCsv,
 parseHighlightPatterns
} from '../integrations/chrome-extension/handoff-core.mjs';
import {renderUiHtml} from '../src/ui-client.mjs';

const repoRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('encodeGoogleUule builds Google protobuf UULE tokens and rejects invalid sizes',()=>{
 assert.equal(encodeGoogleUule('United States'),'w+CAIQICINVW5pdGVkIFN0YXRlcw');
 assert.equal(encodeGoogleUule(''),'');
 assert.equal(encodeGoogleUule('   '),'');

 const multiWord=encodeGoogleUule('New York,New York,United States');
 assert.ok(multiWord.startsWith('w+CAIQICI'));

 const utf8Over63=encodeGoogleUule('Saint-Jean-sur-Richelieu,Monteregie,Quebec,Canada-District-East-Zone');
 assert.ok(utf8Over63.startsWith('w+'));

 assert.equal(encodeGoogleUule('x'.repeat(128)),'');
});

test('buildLocalSearchUrl generates clean depersonalized URLs with fallbacks',()=>{
 assert.ok(LOCAL_SEARCH_LOCATIONS.length>=16);
 assert.ok(LOCAL_SEARCH_DOMAINS.includes('google.com'));
 assert.ok(LOCAL_SEARCH_LANGUAGES.some(l=>l.code==='en'));

 const nyc=buildLocalSearchUrl({
  query:'  technical   seo audit  ',
  locationId:'us-nyc',
  domain:'google.co.uk',
  language:'en',
  device:'iphone'
 });
 assert.equal(nyc.domain,'google.co.uk');
 assert.equal(nyc.device,'iphone');
 assert.equal(nyc.gl,'us');
 assert.equal(nyc.hl,'en');
 assert.ok(nyc.uule.startsWith('w+'));
 const parsed=new URL(nyc.url);
 assert.equal(parsed.origin,'https://www.google.co.uk');
 assert.equal(parsed.searchParams.get('q'),'technical seo audit');
 assert.equal(parsed.searchParams.get('pws'),'0');
 assert.equal(parsed.searchParams.get('gl'),'us');
 assert.equal(parsed.searchParams.get('hl'),'en');
 assert.equal(parsed.searchParams.get('uule'),nyc.uule);

 const custom=buildLocalSearchUrl({
  query:'astro seo',
  locationId:'custom',
  customLocation:'Austin,Texas,United States',
  domain:'evil.example',
  language:'xx',
  device:'toaster'
 });
 assert.equal(custom.domain,'google.com');
 assert.equal(custom.hl,'');
 assert.equal(custom.device,'desktop');
 assert.equal(custom.gl,'');
 assert.equal(custom.uule,encodeGoogleUule('Austin,Texas,United States'));

 const emptyQuery=buildLocalSearchUrl({query:'   ',locationId:'uk-lon'});
 assert.equal(emptyQuery.url,'');
 assert.ok(emptyQuery.previewUrl.includes('pws=0'));
});

test('parseHighlightPatterns, Saved URLs and SERP CSV exports sanitize formulas',()=>{
 const patterns=parseHighlightPatterns(' https://www.Evolkov.Tech/ , evolkov.tech, , a, docs.example.com/guide \n docs.example.com/guide ');
 assert.deepEqual(patterns,['evolkov.tech','docs.example.com/guide']);

 const tooMany=Array.from({length:70},(_,i)=>`site${i}.example`).join('\n');
 assert.equal(parseHighlightPatterns(tooMany).length,50);

 assert.equal(buildSavedUrlEntry({url:'javascript:alert(1)'},{}),null);
 const entry=buildSavedUrlEntry(
  {url:'https://evolkov.tech/en/',wordCount:140},
  {
   overview:{
    title:'=HYPERLINK("http://bad","Custom Title")',
    indexability:'indexable',
    wordCount:140,
    cwv:{lcpMs:420},
    evaluation:{findings:[{code:'x'}]}
   },
   geo:{readyScore:88}
  }
 );
 assert.equal(entry.host,'evolkov.tech');
 assert.equal(entry.geoScore,88);
 assert.equal(entry.lcpMs,420);
 assert.equal(entry.issueCount,1);

 const savedCsv=exportSavedUrlsCsv([entry]);
 assert.ok(savedCsv.startsWith('URL,Host,Title,Indexability,Words,AI_GEO_Score,LCP_ms,Findings,Saved_At\n'));
 assert.ok(savedCsv.includes("\"'=HYPERLINK"));

 const serpCsv=exportSerpResultsCsv([
  {position:1,domain:'evolkov.tech',title:'=2+2',url:'https://evolkov.tech/en/tools/'},
  {position:2,domain:'other.example',title:'Competitor',url:'https://other.example/seo'}
 ],['evolkov.tech']);
 assert.ok(serpCsv.includes("1,evolkov.tech,'=2+2,https://evolkov.tech/en/tools/,yes"));
 assert.ok(serpCsv.includes('2,other.example,Competitor,https://other.example/seo,no'));
});

test('renderUiHtml applies flat white editorial palette with safe .hidden cascade and syntax passes',()=>{
 const html=renderUiHtml({version:'3.0.0',allowNetwork:true,dbPath:'C:\\temp\\test.sqlite'});
 assert.ok(html.includes('#014cd9'));
 assert.ok(html.includes('#ebedf0'));
 assert.ok(html.indexOf('.report-bar{')<html.indexOf('\n.hidden{display:none}'));

 for(const rel of [
  'integrations/chrome-extension/handoff-core.mjs',
  'integrations/chrome-extension/dom-capture.mjs',
  'integrations/chrome-extension/inspector-ui.mjs',
  'src/ui-client.mjs'
 ]){
  execFileSync(process.execPath,['--check',path.join(repoRoot,rel)],{stdio:'pipe'});
 }
});
