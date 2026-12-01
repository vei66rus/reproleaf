import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,rm} from 'node:fs/promises';
import {
 buildDetailedInspection,
 buildSavedUrlEntry,
 buildShareableAuditCardSvg,
 buildWebSuiteDeepLink,
 buildWorkbenchHandoffPayload,
 evaluateDonorVetting,
 extCopy,
 formatDonorReportMarkdown
} from '../integrations/chrome-extension/handoff-core.mjs';
import {startUiServer} from '../src/ui-server.mjs';

test('Sprint P26 evaluateDonorVetting grades clean editorial candidate as BUY with LOW PBN risk',()=>{
 const cleanSnap={
  url:'https://docs-saas.example/guides/technical-seo',
  title:'Technical SEO Checklist — Docs SaaS',
  canonical:'https://docs-saas.example/guides/technical-seo',
  robots:'index, follow',
  wordCount:680,
  headings:[{level:1,text:'Technical SEO Checklist'},{level:2,text:'Core Metrics'}],
  links:[
   {href:'https://docs-saas.example/about',anchor:'About',rel:'',isInternal:true},
   {href:'https://docs-saas.example/contact',anchor:'Contact',rel:'',isInternal:true},
   {href:'https://docs-saas.example/privacy',anchor:'Privacy',rel:'',isInternal:true},
   {href:'https://web.dev/vitals',anchor:'Core Web Vitals',rel:'',isInternal:false},
   {href:'https://schema.org/Article',anchor:'Article schema',rel:'nofollow',isInternal:false}
  ],
  jsonLdTypes:['Article','Organization']
 };
 const res=evaluateDonorVetting(cleanSnap,'en');
 assert.equal(res.verdict,'BUY');
 assert.equal(res.pbnRiskLevel,'LOW');
 assert.ok(res.score>=80);
 assert.equal(res.externalDofollowDomains,1);
 assert.equal(res.externalNofollowDomains,1);
 assert.ok(res.trustPages.includes('about'));
 assert.equal(res.redFlags.length,0);
 assert.ok(res.greenFlags.some(f=>f.code==='REAL_EDITORIAL_TRUST'));
});

test('Sprint P26 evaluateDonorVetting flags casino guest-post farm as AVOID with HIGH PBN risk',()=>{
 const links=[
  {href:'https://farm.example/write-for-us',anchor:'Write For Us',rel:'',isInternal:true},
  {href:'https://lucky-slots.example/bonus',anchor:'Best Casino Slots',rel:'',isInternal:false},
  {href:'https://sponsored-brand.example/post',anchor:'Sponsor link',rel:'sponsored',isInternal:false}
 ];
 for(let i=0;i<15;i+=1){
  links.push({href:`https://out-${i}.example/p`,anchor:`Outbound ${i}`,rel:'',isInternal:false});
 }
 const badSnap={
  url:'https://farm.example/blog/tools',
  title:'Guest Post Opportunities & Casino Review',
  canonical:'https://other-pbn-hub.example/blog/tools',
  robots:'noindex, follow',
  wordCount:95,
  headings:[{level:1,text:'Write For Us & Advertise With Us'}],
  links,
  jsonLdTypes:[]
 };
 const res=evaluateDonorVetting(badSnap,'ru');
 assert.equal(res.verdict,'AVOID');
 assert.equal(res.pbnRiskLevel,'HIGH');
 assert.ok(res.score<45);
 const codes=new Set(res.redFlags.map(f=>f.code));
 assert.ok(codes.has('DONOR_NOINDEX_TRAP'));
 assert.ok(codes.has('DONOR_CANONICAL_TRAP'));
 assert.ok(codes.has('DONOR_TOXIC_OUTBOUND'));
 assert.ok(codes.has('DONOR_LINK_FARM_FOOTPRINT'));
 assert.ok(codes.has('DONOR_EXCESSIVE_OUTBOUND_DOMAINS'));
 assert.ok(codes.has('DONOR_THIN_CONTENT'));
 assert.ok(res.toxicLinks.includes('https://lucky-slots.example/bonus'));
 assert.ok(res.toxicLinks.includes('https://sponsored-brand.example/post'));
});

test('Sprint P26 evaluateDonorVetting buckets external dofollow vs nofollow mutually exclusively per domain',()=>{
 const snap={
  url:'https://site.example/post',
  title:'Clean Guide',
  canonical:'/post',
  robots:'index,follow',
  wordCount:320,
  links:[
   {href:'https://partner.example/a',anchor:'A',rel:'nofollow',isInternal:false},
   {href:'https://partner.example/b',anchor:'B',rel:'',isInternal:false},
   {href:'https://only-nf.example/c',anchor:'C',rel:'nofollow',isInternal:false}
  ],
  jsonLdTypes:['Article']
 };
 const res=evaluateDonorVetting(snap,'en');
 assert.equal(res.externalDomainsCount,2);
 assert.equal(res.externalDofollowDomains,1);
 assert.equal(res.externalNofollowDomains,1);
 assert.ok(!res.redFlags.some(f=>f.code==='DONOR_CANONICAL_TRAP'));
});

test('Sprint P26 exposes donor report inside buildDetailedInspection, handoff payload, saved entry, and SVG card',()=>{
 const snap={
  url:'https://editorial.example/review',
  title:'Editorial Review',
  canonical:'https://editorial.example/review',
  robots:'index, follow',
  wordCount:420,
  links:[
   {href:'https://editorial.example/about',anchor:'About',rel:'',isInternal:true},
   {href:'https://editorial.example/contact',anchor:'Contact',rel:'',isInternal:true}
  ],
  jsonLdTypes:['Article']
 };
 const model=buildDetailedInspection(snap,'en');
 assert.ok(model.donor);
 assert.equal(model.donor.verdict,'BUY');
 const saved=buildSavedUrlEntry(snap,model);
 assert.equal(saved.donorVerdict,'BUY');
 assert.ok(saved.donorScore>=72);
 const handoff=buildWorkbenchHandoffPayload(snap,model);
 assert.equal(handoff.donorVerdict,'BUY');
 const md=formatDonorReportMarkdown(snap,model.donor,'en');
 assert.ok(md.includes('Verdict: BUY'));
 const svg=buildShareableAuditCardSvg(snap,model,'en');
 assert.ok(svg.includes('DONOR: BUY'));
 assert.equal(extCopy.en.tabs.donor,'Donor / PBN');
 assert.equal(extCopy.ru.tabs.donor,'Донор / PBN');
});

test('Sprint P26 single-page donor handoff payload passes POST /api/bridge/handoff strict schema',async()=>{
 const tmpDir=await mkdtemp(path.join(os.tmpdir(),'reproleaf-p26-bridge-'));
 const srv=await startUiServer({dir:tmpDir,port:0,allowNetwork:false});
 try{
  const snap={
   url:'https://editorial-donor.example/post',
   title:'Clean Tech Blog',
   canonical:'https://editorial-donor.example/post',
   robots:'index, follow',
   wordCount:500,
   links:[{href:'https://editorial-donor.example/about',anchor:'About',rel:'',isInternal:true}],
   jsonLdTypes:['Article']
  };
  const model=buildDetailedInspection(snap,'en');
  const payload=buildWorkbenchHandoffPayload(snap,model);
  assert.equal(payload.donorVerdict,'BUY');
  const res=await fetch(`${srv.origin}/api/bridge/handoff`,{
   method:'POST',
   headers:{
    Origin:'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    'Content-Type':'application/json',
    'X-Reproleaf-UI':'1'
   },
   body:JSON.stringify(payload)
  });
  assert.equal(res.status,200);
  const body=await res.json();
  assert.equal(body.ok,true);
  assert.match(body.workbenchUrl,/\?handoff=[a-f0-9]{32}$/);
 }finally{
  await srv.close();
  await rm(tmpDir,{recursive:true,force:true});
 }
});

test('Sprint P30 buildWebSuiteDeepLink formats explorer and donor URLs for evolkov.tech',()=>{
 assert.equal(
  buildWebSuiteDeepLink('en','explorer','https://www.stripe.com/payments'),
  'https://evolkov.tech/en/tools/reproleaf/?mode=explorer&domain=stripe.com#url-check'
 );
 assert.equal(
  buildWebSuiteDeepLink('ru','donor','https://example.com/blog'),
  'https://evolkov.tech/tools/reproleaf/?mode=donor&url=https%3A%2F%2Fexample.com%2Fblog#url-check'
 );
 assert.equal(
  buildWebSuiteDeepLink('en','explorer','javascript:alert(1)'),
  'https://evolkov.tech/en/tools/reproleaf/#url-check'
 );
 assert.equal(
  buildWebSuiteDeepLink('en','explorer','javascript:123'),
  'https://evolkov.tech/en/tools/reproleaf/#url-check'
 );
 assert.equal(
  buildWebSuiteDeepLink('en','donor','https://user:pass@evil.com/page'),
  'https://evolkov.tech/en/tools/reproleaf/#url-check'
 );
 assert.equal(
  buildWebSuiteDeepLink('en','explorer','ftp://evil.com/path'),
  'https://evolkov.tech/en/tools/reproleaf/#url-check'
 );
});
