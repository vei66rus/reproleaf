import {z} from 'zod';

const graphPageSchema=z.object({
 url:z.string().min(1),
 status:z.number().int().min(0).max(599).default(200),
 depth:z.number().int().min(0).default(0),
 clickDepth:z.number().int().min(0).nullable().optional(),
 pageRank:z.number().nonnegative().default(0),
 incomingCount:z.number().int().nonnegative().default(0),
 outgoingCount:z.number().int().nonnegative().default(0),
 title:z.string().default('')
}).strict();

const graphEdgeSchema=z.object({
 source:z.string().min(1).optional(),
 target:z.string().min(1).optional(),
 source_url:z.string().min(1).optional(),
 target_url:z.string().min(1).optional()
}).strict();

export const siteGraphInputSchema=z.object({
 origin:z.string().optional(),
 startUrl:z.string().optional(),
 totalSnapshotPages:z.number().int().nonnegative().optional(),
 pages:z.array(graphPageSchema).default([]),
 edges:z.array(graphEdgeSchema).default([]),
 layout:z.enum(['radial','tree','force']).default('radial'),
 maxNodes:z.number().int().min(1).max(1000).default(350),
 maxEdges:z.number().int().min(0).max(5000).default(2000)
}).strict();

const WORLD_WIDTH=1200;
const WORLD_HEIGHT=760;
const MIN_X=60;
const MAX_X=1140;
const MIN_Y=60;
const MAX_Y=700;
const CENTER_X=600;
const CENTER_Y=380;

function extractDirectoryAndLabel(rawUrl){
 try{
  const u=new URL(rawUrl);
  const segs=u.pathname.split('/').filter(Boolean);
  const directory=segs.length>0?`/${segs[0]}`:'/';
  const rawPath=`${u.pathname||'/'}${u.search||''}`;
  const pathLabel=rawPath.length>48?`${rawPath.slice(0,45)}...`:rawPath;
  return {directory,pathLabel};
 }catch{
  const cleaned=String(rawUrl||'');
  return {
   directory:'/',
   pathLabel:cleaned.length>48?`${cleaned.slice(0,45)}...`:cleaned
  };
 }
}

function getStatusBucket(status){
 if(status>=200&&status<300)return '2xx';
 if(status>=300&&status<400)return '3xx';
 if(status>=400&&status<500)return '4xx';
 if(status>=500)return '5xx';
 return 'other';
}

function deterministicHash(str){
 let h=2166136261;
 for(let i=0;i<str.length;i+=1){
  h^=str.charCodeAt(i);
  h=Math.imul(h,16777619);
 }
 return h>>>0;
}

function clamp(val,min,max){
 return Math.min(max,Math.max(min,val));
}

function compareNodeGroup(a,b){
 if(a.directory!==b.directory)return a.directory<b.directory?-1:1;
 return a.url<b.url?-1:(a.url>b.url?1:0);
}

function applyRadialLayout(nodes){
 if(nodes.length===0)return;
 const nonOrphans=nodes.filter(n=>!n.isOrphan);
 const orphans=nodes.filter(n=>n.isOrphan).sort(compareNodeGroup);
 const maxConnectedDepth=nonOrphans.reduce((m,n)=>Math.max(m,n.effectiveDepth),0);
 const totalRings=Math.max(1,maxConnectedDepth+(orphans.length>0?1:0));
 const maxR=Math.min((MAX_X-MIN_X)/2,(MAX_Y-MIN_Y)/2)-18;

 const byLevel=new Map();
 for(const node of nonOrphans){
  const lvl=node.effectiveDepth;
  if(!byLevel.has(lvl))byLevel.set(lvl,[]);
  byLevel.get(lvl).push(node);
 }

 for(const [lvl,group] of byLevel.entries()){
  group.sort(compareNodeGroup);
  if(lvl===0&&group.length===1){
   group[0].x=CENTER_X;
   group[0].y=CENTER_Y;
   continue;
  }
  const r=maxR*(Math.max(0.5,lvl)/totalRings);
  const step=(Math.PI*2)/group.length;
  const phase=(lvl*0.37)% (Math.PI*2);
  for(let i=0;i<group.length;i+=1){
   const angle=phase+i*step-Math.PI/2;
   group[i].x=Number(clamp(CENTER_X+Math.cos(angle)*r,MIN_X,MAX_X).toFixed(2));
   group[i].y=Number(clamp(CENTER_Y+Math.sin(angle)*r,MIN_Y,MAX_Y).toFixed(2));
  }
 }

 if(orphans.length>0){
  const r=maxR;
  const step=(Math.PI*2)/orphans.length;
  for(let i=0;i<orphans.length;i+=1){
   const angle=i*step-Math.PI/2;
   orphans[i].x=Number(clamp(CENTER_X+Math.cos(angle)*r,MIN_X,MAX_X).toFixed(2));
   orphans[i].y=Number(clamp(CENTER_Y+Math.sin(angle)*r,MIN_Y,MAX_Y).toFixed(2));
  }
 }
}

function applyTreeLayout(nodes){
 if(nodes.length===0)return;
 const nonOrphans=nodes.filter(n=>!n.isOrphan);
 const orphans=nodes.filter(n=>n.isOrphan).sort(compareNodeGroup);
 const levels=new Map();
 let maxLevel=0;
 for(const n of nonOrphans){
  maxLevel=Math.max(maxLevel,n.effectiveDepth);
  if(!levels.has(n.effectiveDepth))levels.set(n.effectiveDepth,[]);
  levels.get(n.effectiveDepth).push(n);
 }
 const orphanLevel=orphans.length>0?maxLevel+1:maxLevel;
 if(orphans.length>0){
  levels.set(orphanLevel,orphans);
 }
 const rowCount=Math.max(1,orphanLevel+1);
 const ySpan=MAX_Y-MIN_Y;
 const xSpan=MAX_X-MIN_X;

 for(const [lvl,group] of levels.entries()){
  group.sort(compareNodeGroup);
  const y=rowCount===1?CENTER_Y:MIN_Y+(lvl/(rowCount-1))*ySpan;
  const count=group.length;
  for(let i=0;i<count;i+=1){
   const x=count===1?CENTER_X:MIN_X+((i+0.5)/count)*xSpan;
   group[i].x=Number(clamp(x,MIN_X,MAX_X).toFixed(2));
   group[i].y=Number(clamp(y,MIN_Y,MAX_Y).toFixed(2));
  }
 }
}

function applyForceLayout(nodes,edges){
 const n=nodes.length;
 if(n===0)return;
 if(n===1){
  nodes[0].x=CENTER_X;
  nodes[0].y=CENTER_Y;
  return;
 }

 const posX=new Float64Array(n);
 const posY=new Float64Array(n);
 const dispX=new Float64Array(n);
 const dispY=new Float64Array(n);
 const idxByUrl=new Map();
 for(let i=0;i<n;i+=1){
  idxByUrl.set(nodes[i].url,i);
  const h=deterministicHash(nodes[i].url);
  const angle=((h%3600)/3600)*Math.PI*2;
  const ringRatio=nodes[i].depth===0?0:clamp((nodes[i].effectiveDepth+1)/6,0.12,0.9);
  const rx=ringRatio*420+(h%47);
  const ry=ringRatio*260+((h>>8)%37);
  posX[i]=clamp(CENTER_X+Math.cos(angle)*rx,MIN_X,MAX_X);
  posY[i]=clamp(CENTER_Y+Math.sin(angle)*ry,MIN_Y,MAX_Y);
 }

 const edgePairs=[];
 for(const edge of edges){
  const si=idxByUrl.get(edge.source);
  const ti=idxByUrl.get(edge.target);
  if(si!==undefined&&ti!==undefined&&si!==ti){
   edgePairs.push([si,ti]);
  }
 }

 const area=(MAX_X-MIN_X)*(MAX_Y-MIN_Y);
 const k=Math.sqrt(area/n)*0.82;
 const iterations=Math.min(60,Math.max(20,Math.floor(8000/Math.max(1,n))));

 for(let iter=0;iter<iterations;iter+=1){
  dispX.fill(0);
  dispY.fill(0);

  for(let i=0;i<n;i+=1){
   for(let j=i+1;j<n;j+=1){
    let dx=posX[i]-posX[j];
    let dy=posY[i]-posY[j];
    const distSq=dx*dx+dy*dy;
    const dist=distSq<0.01?0.1:Math.sqrt(distSq);
    if(distSq<0.01){
     dx=0.07;
     dy=0.07;
    }
    const rep=(k*k)/dist;
    const fx=(dx/dist)*rep;
    const fy=(dy/dist)*rep;
    dispX[i]+=fx;
    dispY[i]+=fy;
    dispX[j]-=fx;
    dispY[j]-=fy;
   }
  }

  for(let e=0;e<edgePairs.length;e+=1){
   const u=edgePairs[e][0];
   const v=edgePairs[e][1];
   const dx=posX[u]-posX[v];
   const dy=posY[u]-posY[v];
   const dist=Math.max(0.1,Math.sqrt(dx*dx+dy*dy));
   const attr=(dist*dist)/k;
   const fx=(dx/dist)*attr*0.65;
   const fy=(dy/dist)*attr*0.65;
   dispX[u]-=fx;
   dispY[u]-=fy;
   dispX[v]+=fx;
   dispY[v]+=fy;
  }

  const temp=Math.max(6,160*(1-iter/iterations));
  for(let i=0;i<n;i+=1){
   const gravX=(CENTER_X-posX[i])*0.05;
   const gravY=(CENTER_Y-posY[i])*0.05;
   const dx=dispX[i]+gravX;
   const dy=dispY[i]+gravY;
   const mag=Math.sqrt(dx*dx+dy*dy);
   if(mag>0){
    const step=Math.min(mag,temp);
    posX[i]=clamp(posX[i]+(dx/mag)*step,MIN_X,MAX_X);
    posY[i]=clamp(posY[i]+(dy/mag)*step,MIN_Y,MAX_Y);
   }
  }
 }

 for(let i=0;i<n;i+=1){
  nodes[i].x=Number(posX[i].toFixed(2));
  nodes[i].y=Number(posY[i].toFixed(2));
 }
}

export function buildSiteArchitectureGraph(rawInput){
 const parsed=siteGraphInputSchema.parse(rawInput);
 const totalSnapshotPages=parsed.totalSnapshotPages??parsed.pages.length;

 const sortedPages=[...parsed.pages].sort((a,b)=>{
  const aRoot=a.depth===0?0:1;
  const bRoot=b.depth===0?0:1;
  if(aRoot!==bRoot)return aRoot-bRoot;
  if(a.pageRank!==b.pageRank)return b.pageRank-a.pageRank;
  if(a.incomingCount!==b.incomingCount)return b.incomingCount-a.incomingCount;
  if(a.depth!==b.depth)return a.depth-b.depth;
  return a.url<b.url?-1:(a.url>b.url?1:0);
 });

 const selected=sortedPages.slice(0,parsed.maxNodes);
 const maxPr=selected.reduce((m,p)=>Math.max(m,p.pageRank),0);

 const dirCountMap=new Map();
 const nodes=selected.map(p=>{
  const {directory,pathLabel}=extractDirectoryAndLabel(p.url);
  dirCountMap.set(directory,(dirCountMap.get(directory)||0)+1);
  const isOrphan=p.incomingCount===0&&p.depth>0;
  const effectiveDepth=p.clickDepth!==null&&p.clickDepth!==undefined?p.clickDepth:p.depth;
  const prRatio=maxPr>0?p.pageRank/maxPr:0;
  const radius=Number((4+prRatio*12).toFixed(2));
  return {
   url:p.url,
   pathLabel,
   directory,
   title:p.title||'',
   status:p.status,
   statusBucket:getStatusBucket(p.status),
   depth:p.depth,
   clickDepth:p.clickDepth??null,
   effectiveDepth,
   pageRank:p.pageRank,
   incomingCount:p.incomingCount,
   outgoingCount:p.outgoingCount,
   isOrphan,
   radius,
   x:CENTER_X,
   y:CENTER_Y
  };
 });

 const selectedUrls=new Set(nodes.map(n=>n.url));
 const seenEdges=new Set();
 const edges=[];
 for(const rawEdge of parsed.edges){
  if(edges.length>=parsed.maxEdges)break;
  const source=rawEdge.source||rawEdge.source_url;
  const target=rawEdge.target||rawEdge.target_url;
  if(!source||!target||source===target)continue;
  if(!selectedUrls.has(source)||!selectedUrls.has(target))continue;
  const key=`${source}\0${target}`;
  if(seenEdges.has(key))continue;
  seenEdges.add(key);
  edges.push({source,target});
 }

 if(parsed.layout==='tree'){
  applyTreeLayout(nodes);
 }else if(parsed.layout==='force'){
  applyForceLayout(nodes,edges);
 }else{
  applyRadialLayout(nodes);
 }

 const directories=[...dirCountMap.entries()]
  .sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1))
  .map(([directory,count])=>({directory,count}));

 const maxDepth=nodes.reduce((m,n)=>Math.max(m,n.effectiveDepth),0);
 const orphanCount=nodes.filter(n=>n.isOrphan).length;
 const errorCount=nodes.filter(n=>n.status>=400).length;

 return {
  layout:parsed.layout,
  bounds:{width:WORLD_WIDTH,height:WORLD_HEIGHT,centerX:CENTER_X,centerY:CENTER_Y},
  summary:{
   origin:parsed.origin||'',
   startUrl:parsed.startUrl||'',
   totalSnapshotPages,
   renderedNodes:nodes.length,
   renderedEdges:edges.length,
   truncated:totalSnapshotPages>nodes.length,
   maxDepth,
   orphanCount,
   errorCount,
   directoryCount:directories.length
  },
  directories,
  nodes,
  edges
 };
}
