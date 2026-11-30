import {createHash} from 'node:crypto';
import {z} from 'zod';

const FNV_OFFSET=14695981039346656037n;
const FNV_PRIME=1099511628211n;
const MASK_64=(1n<<64n)-1n;
const HEX16_RE=/^[0-9a-f]{16}$/i;

function fnv1a64(text){
 let hash=FNV_OFFSET;
 const bytes=Buffer.from(text,'utf8');
 for(const byte of bytes){
  hash^=BigInt(byte);
  hash=(hash*FNV_PRIME)&MASK_64;
 }
 return hash;
}

export function computeTextFingerprints(text){
 const tokens=String(text||'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
 if(tokens.length===0){
  return {exactHash:'',contentHash:''};
 }
 const normalized=tokens.join(' ');
 const exactHash=createHash('sha256').update(normalized).digest('hex').slice(0,16);

 const weights=new Int32Array(64);
 const useShingles=tokens.length>=3;
 const limit=useShingles?tokens.length-2:tokens.length;

 for(let i=0;i<limit;i+=1){
  const feature=useShingles?`${tokens[i]} ${tokens[i+1]} ${tokens[i+2]}`:tokens[i];
  const h=fnv1a64(feature);
  for(let bit=0;bit<64;bit+=1){
   if((h>>BigInt(bit))&1n)weights[bit]+=1;
   else weights[bit]-=1;
  }
 }

 let simhash=0n;
 for(let bit=0;bit<64;bit+=1){
  if(weights[bit]>0)simhash|=1n<<BigInt(bit);
 }
 const contentHash=simhash.toString(16).padStart(16,'0');
 return {exactHash,contentHash};
}

export function hammingDistance64(hexA,hexB){
 if(!HEX16_RE.test(String(hexA||''))||!HEX16_RE.test(String(hexB||'')))return 64;
 let x=BigInt(`0x${hexA}`)^BigInt(`0x${hexB}`);
 let dist=0;
 while(x>0n){
  x&=x-1n;
  dist+=1;
 }
 return dist;
}

const nearDupPageSchema=z.object({
 url:z.string().min(1),
 status:z.number().int().min(0).max(599).default(200),
 wordCount:z.number().int().nonnegative().default(0),
 contentHash:z.string().optional(),
 exactHash:z.string().optional(),
 text:z.string().optional()
}).passthrough();

export const nearDuplicatesSchema=z.object({
 pages:z.array(nearDupPageSchema),
 maxHammingDistance:z.number().int().min(0).max(7).default(6),
 minWordCount:z.number().int().min(1).max(10000).default(50)
}).strict();

export function findNearDuplicatePages(rawInput){
 const input=nearDuplicatesSchema.parse(rawInput);
 const active=[];

 for(const page of input.pages){
  if(page.status<200||page.status>=300)continue;
  let exactHash=page.exactHash||'';
  let contentHash=page.contentHash||'';
  let words=page.wordCount;
  if((!exactHash||!contentHash)&&typeof page.text==='string'&&page.text.trim()){
   const fp=computeTextFingerprints(page.text);
   if(!exactHash)exactHash=fp.exactHash;
   if(!contentHash)contentHash=fp.contentHash;
   if(!words){
    words=(page.text.match(/[\p{L}\p{N}-]+/gu)||[]).length;
   }
  }
  if(words<input.minWordCount)continue;
  active.push({url:page.url,wordCount:words,exactHash,contentHash});
 }

 const exactBuckets=new Map();
 for(const item of active){
  if(!item.exactHash)continue;
  if(!exactBuckets.has(item.exactHash))exactBuckets.set(item.exactHash,[]);
  const list=exactBuckets.get(item.exactHash);
  if(!list.includes(item.url))list.push(item.url);
 }

 const exactDuplicateGroups=[...exactBuckets.entries()]
  .filter(([,urls])=>urls.length>=2)
  .map(([exactHash,urls])=>({exactHash,count:urls.length,urls}));

 const seenExactForLsh=new Set();
 const repItems=[];
 for(const item of active){
  if(!HEX16_RE.test(item.contentHash))continue;
  if(item.exactHash){
   if(seenExactForLsh.has(item.exactHash))continue;
   seenExactForLsh.add(item.exactHash);
  }
  repItems.push(item);
 }

 const bandBuckets=new Map();
 for(let i=0;i<repItems.length;i+=1){
  const h=repItems[i].contentHash.toLowerCase();
  for(let band=0;band<8;band+=1){
   const key=`${band}:${h.slice(band*2,band*2+2)}`;
   if(!bandBuckets.has(key))bandBuckets.set(key,[]);
   bandBuckets.get(key).push(i);
  }
 }

 const parent=Array.from({length:repItems.length},(_,i)=>i);
 const findRoot=x=>{
  let r=x;
  while(parent[r]!==r)r=parent[r];
  let curr=x;
  while(curr!==r){
   const next=parent[curr];
   parent[curr]=r;
   curr=next;
  }
  return r;
 };
 const unite=(a,b)=>{
  const ra=findRoot(a);
  const rb=findRoot(b);
  if(ra!==rb)parent[rb]=ra;
 };

 const matchedEdges=[];
 for(const bucket of bandBuckets.values()){
  if(bucket.length<2)continue;
  for(let a=0;a<bucket.length;a+=1){
   const i=bucket[a];
   for(let b=a+1;b<bucket.length;b+=1){
    const j=bucket[b];
    if(findRoot(i)===findRoot(j))continue;
    const dist=hammingDistance64(repItems[i].contentHash,repItems[j].contentHash);
    if(dist<=input.maxHammingDistance){
     unite(i,j);
     matchedEdges.push([i,j,dist]);
    }
   }
  }
 }

 const clusterMap=new Map();
 for(const [i,j,dist] of matchedEdges){
  const root=findRoot(i);
  if(!clusterMap.has(root))clusterMap.set(root,{indices:new Set(),distances:[]});
  const entry=clusterMap.get(root);
  entry.indices.add(i);
  entry.indices.add(j);
  entry.distances.push(dist);
 }

 const nearDuplicateClusters=[...clusterMap.values()].map(entry=>{
  const urlSet=new Set();
  for(const idx of entry.indices){
   const item=repItems[idx];
   const groupUrls=item.exactHash?exactBuckets.get(item.exactHash):null;
   if(groupUrls)for(const u of groupUrls)urlSet.add(u);
   else urlSet.add(item.url);
  }
  const urls=[...urlSet];
  let maxDistance=0;
  let sumDistance=0;
  for(const d of entry.distances){
   if(d>maxDistance)maxDistance=d;
   sumDistance+=d;
  }
  const avgDistance=sumDistance/entry.distances.length;
  return {
   count:urls.length,
   maxHammingDistance:maxDistance,
   minSimilarityPct:Math.round(((64-maxDistance)/64)*100),
   avgSimilarityPct:Math.round(((64-avgDistance)/64)*100),
   urls
  };
 }).filter(c=>c.count>=2);

 const findings=[];
 for(const g of exactDuplicateGroups){
  findings.push({
   code:'CRAWL_EXACT_DUPLICATE_CONTENT',
   severity:'error',
   urls:g.urls,
   message:`Exact duplicate body content (${g.exactHash}) shared across ${g.count} URLs.`
  });
 }
 for(const c of nearDuplicateClusters){
  findings.push({
   code:'CRAWL_NEAR_DUPLICATE_CONTENT',
   severity:'warning',
   urls:c.urls,
   message:`Near-duplicate content cluster (${c.minSimilarityPct}%-${c.avgSimilarityPct}% similarity) across ${c.count} URLs.`
  });
 }

 const exactDuplicatePageCount=exactDuplicateGroups.reduce((s,g)=>s+g.count,0);
 const nearDuplicatePageCount=nearDuplicateClusters.reduce((s,c)=>s+c.count,0);

 return {
  ok:exactDuplicateGroups.length===0,
  summary:{
   checkedPages:active.length,
   exactDuplicateGroupCount:exactDuplicateGroups.length,
   exactDuplicatePageCount,
   nearDuplicateClusterCount:nearDuplicateClusters.length,
   nearDuplicatePageCount
  },
  exactDuplicateGroups,
  nearDuplicateClusters,
  findings
 };
}
