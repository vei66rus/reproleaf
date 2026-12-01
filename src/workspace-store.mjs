import {DatabaseSync} from 'node:sqlite';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {buildSiteArchitectureGraph} from './site-graph.mjs';
import {classifyPageIndexability,estimateSerpPixelWidth,groupFindingsIntoHints} from './serp-metrics.mjs';

const allowedFindingStatuses=new Set(['open','in_progress','fixed','ignored']);

export async function openWorkspaceDb(projectDir=process.cwd()){
 const dir=path.join(path.resolve(projectDir),'.reproleaf');
 await mkdir(dir,{recursive:true});
 const dbPath=path.join(dir,'workspace.sqlite');
 const db=new DatabaseSync(dbPath);
 db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
  PRAGMA synchronous = NORMAL;
  CREATE TABLE IF NOT EXISTS snapshots (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   origin TEXT NOT NULL,
   start_url TEXT NOT NULL,
   created_at TEXT NOT NULL,
   crawled_pages INTEGER NOT NULL,
   errors INTEGER NOT NULL,
   warnings INTEGER NOT NULL,
   summary_json TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS url_nodes (
   snapshot_id INTEGER NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
   url TEXT NOT NULL,
   final_url TEXT NOT NULL,
   depth INTEGER NOT NULL,
   click_depth INTEGER,
   status INTEGER NOT NULL,
   ttfb_ms INTEGER NOT NULL,
   word_count INTEGER NOT NULL,
   title TEXT NOT NULL,
   description TEXT NOT NULL DEFAULT '',
   h1 TEXT NOT NULL,
   canonical TEXT NOT NULL,
   robots_meta TEXT NOT NULL DEFAULT '',
   x_robots_tag TEXT NOT NULL DEFAULT '',
   pagerank REAL NOT NULL DEFAULT 0,
   cheirank REAL NOT NULL DEFAULT 0,
   incoming_count INTEGER NOT NULL DEFAULT 0,
   outgoing_count INTEGER NOT NULL DEFAULT 0,
   PRIMARY KEY (snapshot_id, url)
  );
  CREATE INDEX IF NOT EXISTS idx_url_nodes_snapshot_status ON url_nodes(snapshot_id, status);
  CREATE TABLE IF NOT EXISTS link_edges (
   snapshot_id INTEGER NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
   source_url TEXT NOT NULL,
   target_url TEXT NOT NULL,
   anchor TEXT NOT NULL,
   rel TEXT NOT NULL,
   is_internal INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_edges_snapshot ON link_edges(snapshot_id);
  CREATE INDEX IF NOT EXISTS idx_edges_target ON link_edges(snapshot_id, target_url);
  CREATE INDEX IF NOT EXISTS idx_edges_source ON link_edges(snapshot_id, source_url);
  CREATE TABLE IF NOT EXISTS findings (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   snapshot_id INTEGER NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
   code TEXT NOT NULL,
   severity TEXT NOT NULL,
   url TEXT NOT NULL,
   message TEXT NOT NULL,
   status TEXT NOT NULL DEFAULT 'open'
  );
  CREATE INDEX IF NOT EXISTS idx_findings_snapshot ON findings(snapshot_id, status);
  CREATE TABLE IF NOT EXISTS watch_monitors (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   name TEXT NOT NULL,
   origin TEXT NOT NULL,
   routes_json TEXT NOT NULL,
   interval_minutes INTEGER NOT NULL DEFAULT 60,
   check_robots INTEGER NOT NULL DEFAULT 1,
   check_llms_txt INTEGER NOT NULL DEFAULT 1,
   expect_indexable INTEGER NOT NULL DEFAULT 1,
   max_ttfb_ms INTEGER NOT NULL DEFAULT 2000,
   alert_channel TEXT NOT NULL DEFAULT 'none',
   alert_target TEXT NOT NULL DEFAULT '',
   enabled INTEGER NOT NULL DEFAULT 1,
   created_at TEXT NOT NULL,
   last_run_at TEXT,
   last_status TEXT
  );
  CREATE TABLE IF NOT EXISTS watch_runs (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   monitor_id INTEGER NOT NULL REFERENCES watch_monitors(id) ON DELETE CASCADE,
   created_at TEXT NOT NULL,
   ok INTEGER NOT NULL,
   checked_routes INTEGER NOT NULL,
   errors INTEGER NOT NULL,
   warnings INTEGER NOT NULL,
   changes_count INTEGER NOT NULL DEFAULT 0,
   alert_sent INTEGER NOT NULL DEFAULT 0,
   summary_json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_watch_runs_monitor ON watch_runs(monitor_id, id DESC);
 `);
 const existingCols=new Set(db.prepare('PRAGMA table_info(url_nodes)').all().map(c=>c.name));
 if(!existingCols.has('description'))db.exec("ALTER TABLE url_nodes ADD COLUMN description TEXT NOT NULL DEFAULT ''");
 if(!existingCols.has('robots_meta'))db.exec("ALTER TABLE url_nodes ADD COLUMN robots_meta TEXT NOT NULL DEFAULT ''");
 if(!existingCols.has('x_robots_tag'))db.exec("ALTER TABLE url_nodes ADD COLUMN x_robots_tag TEXT NOT NULL DEFAULT ''");
 return {db,dbPath};
}

const allowedSortColumns=new Map([
 ['depth','depth'],
 ['status','status'],
 ['ttfb_ms','ttfb_ms'],
 ['word_count','word_count'],
 ['pagerank','pagerank'],
 ['url','url']
]);

function collectSnapshotFindings(crawlReport){
 const raw=[];
 for(const f of crawlReport?.profile?.findings||[])raw.push(f);
 for(const f of crawlReport?.anomalies?.findings||[])raw.push(f);
 for(const f of crawlReport?.nearDuplicates?.findings||[])raw.push(f);
 for(const f of crawlReport?.renderDiff?.findings||[])raw.push(f);
 for(const f of crawlReport?.outlinks?.findings||[])raw.push(f);
 for(const f of crawlReport?.audit?.topIssues||[])raw.push(f);
 const findings=[];
 const seen=new Set();
 for(const f of raw){
  if(!f)continue;
  const target=String(f.url||(Array.isArray(f.urls)?f.urls[0]:'')||'');
  const key=`${f.severity||'info'}|${f.code||'UNKNOWN'}|${target}|${f.message||''}`;
  if(seen.has(key))continue;
  seen.add(key);
  findings.push(f);
 }
 return findings;
}

function buildSummaryPayload(crawlReport,linkEquity){
 return {
  summary:crawlReport?.summary||{},
  profile:crawlReport?.profile?.summary||{},
  anomalies:crawlReport?.anomalies?.summary||{},
  linkEquity:linkEquity?.summary||{},
  ...(crawlReport?.outlinks?{outlinks:crawlReport.outlinks.summary||{}}:{}),
  ...(crawlReport?.audit?{audit:crawlReport.audit}:{}),
  ...(crawlReport?.nearDuplicates?{nearDuplicates:{summary:crawlReport.nearDuplicates.summary||{},clusters:(crawlReport.nearDuplicates.clusters||[]).slice(0,50)}}:{}),
  ...(crawlReport?.renderDiff?{renderDiff:{summary:crawlReport.renderDiff.summary||{},pages:(crawlReport.renderDiff.pages||[]).slice(0,50)}}:{})
 };
}

function clampScore(value){
 return Math.max(0,Math.min(100,Math.round(value)));
}

function toFiniteScore(raw){
 if(raw===null||raw===undefined||raw==='')return null;
 const n=Number(raw);
 return Number.isFinite(n)?clampScore(n):null;
}

function deriveSnapshotScores(snap,parsedSummary){
 const s=parsedSummary?.audit?.scores;
 const overall=toFiniteScore(s?.overall);
 const technical=toFiniteScore(s?.technical);
 if(overall!==null&&technical!==null){
  return {
   overall,
   technical,
   geo:toFiniteScore(s?.geo)
  };
 }
 const errors=Number(snap?.errors??0);
 const warnings=Number(snap?.warnings??0);
 const fallbackTech=clampScore(100-Math.min(50,errors*8)-Math.min(25,warnings*2));
 return {overall:fallbackTech,technical:fallbackTech,geo:null};
}

function writePagesAndEdges(db,snapshotId,pages,nodeEquityMap=null){
 const insertNode=db.prepare('INSERT OR REPLACE INTO url_nodes (snapshot_id, url, final_url, depth, click_depth, status, ttfb_ms, word_count, title, description, h1, canonical, robots_meta, x_robots_tag, pagerank, cheirank, incoming_count, outgoing_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
 const insertEdge=db.prepare('INSERT INTO link_edges (snapshot_id, source_url, target_url, anchor, rel, is_internal) VALUES (?, ?, ?, ?, ?, ?)');
 let insertedPages=0;
 let insertedEdges=0;
 for(const page of pages){
  const eq=nodeEquityMap?nodeEquityMap.get(page.url):null;
  insertNode.run(
   snapshotId,
   String(page.url||''),
   String(page.finalUrl||page.url||''),
   Number(page.depth??0),
   eq&&eq.clickDepth!==null&&eq.clickDepth!==undefined?Number(eq.clickDepth):null,
   Number(page.status??0),
   Number(page.ttfbMs??0),
   Number(page.wordCount??0),
   String(page.title||''),
   String(page.description||''),
   Array.isArray(page.h1)?String(page.h1[0]||''):String(page.h1||''),
   String(page.canonical||''),
   String(page.robotsMeta||page.robots||''),
   String(page.xRobotsTag||''),
   Number(eq?.pageRank??0),
   Number(eq?.cheiRank??0),
   Number(eq?.inDegree??0),
   Number(eq?.outDegree??(Array.isArray(page.internalLinks)?page.internalLinks.length:0))
  );
  insertedPages+=1;
  for(const link of page.internalLinks||[]){
   insertEdge.run(snapshotId,String(page.url||''),String(link.url||''),String(link.anchor||''),String(link.rel||''),1);
   insertedEdges+=1;
  }
  for(const ext of page.externalLinks||[]){
   insertEdge.run(snapshotId,String(page.url||''),String(ext.url||''),String(ext.anchor||''),String(ext.rel||''),0);
   insertedEdges+=1;
  }
 }
 return {insertedPages,insertedEdges};
}

function mapUrlNodeRow(n){
 const idx=classifyPageIndexability({
  url:n.url,
  finalUrl:n.final_url,
  status:n.status,
  canonical:n.canonical,
  robotsMeta:n.robots_meta||'',
  xRobotsTag:n.x_robots_tag||''
 });
 return {
  url:n.url,
  finalUrl:n.final_url,
  depth:n.depth,
  clickDepth:n.click_depth,
  status:n.status,
  ttfbMs:n.ttfb_ms,
  wordCount:n.word_count,
  title:n.title,
  titlePixels:estimateSerpPixelWidth(n.title||'',20),
  description:n.description||'',
  descriptionPixels:estimateSerpPixelWidth(n.description||'',14),
  h1:n.h1?[n.h1]:[],
  canonical:n.canonical,
  robotsMeta:n.robots_meta||'',
  xRobotsTag:n.x_robots_tag||'',
  indexable:idx.indexable,
  indexabilityStatus:idx.status,
  indexabilityReason:idx.reason,
  pageRank:n.pagerank,
  cheiRank:n.cheirank,
  incomingCount:n.incoming_count,
  outgoingCount:n.outgoing_count
 };
}

export function beginCrawlSnapshot(db,{origin='',startUrl='',createdAt=new Date().toISOString()}={}){
 const snapRes=db.prepare('INSERT INTO snapshots (origin, start_url, created_at, crawled_pages, errors, warnings, summary_json) VALUES (?, ?, ?, 0, 0, 0, ?)').run(
  String(origin||''),
  String(startUrl||''),
  String(createdAt),
  '{}'
 );
 return {snapshotId:Number(snapRes.lastInsertRowid),createdAt};
}

export function appendCrawlPages(db,snapshotId,pages){
 if(!Array.isArray(pages)||pages.length===0){
  return {insertedPages:0,insertedEdges:0};
 }
 const numericId=Number(snapshotId);
 db.exec('BEGIN');
 try{
  const result=writePagesAndEdges(db,numericId,pages);
  db.exec('COMMIT');
  return result;
 }catch(err){
  db.exec('ROLLBACK');
  throw err;
 }
}

export function finalizeCrawlSnapshot(db,snapshotId,{crawlReport={},linkEquity=null}={}){
 const numericId=Number(snapshotId);
 const snap=db.prepare('SELECT id, start_url FROM snapshots WHERE id = ?').get(numericId);
 if(!snap){
  throw Error(`Snapshot #${numericId} not found.`);
 }
 const summary=crawlReport.summary||{};
 const startUrl=String(summary.startUrl||snap.start_url||'');
 const findings=collectSnapshotFindings(crawlReport);
 const errorCount=findings.filter(f=>f.severity==='error').length;
 const warningCount=findings.filter(f=>f.severity==='warning').length;
 const summaryPayload=buildSummaryPayload(crawlReport,linkEquity);

 db.exec('BEGIN');
 try{
  if(Array.isArray(linkEquity?.nodes)&&linkEquity.nodes.length>0){
   const updateNode=db.prepare('UPDATE url_nodes SET click_depth = ?, pagerank = ?, cheirank = ?, incoming_count = ?, outgoing_count = ? WHERE snapshot_id = ? AND url = ?');
   for(const node of linkEquity.nodes){
    updateNode.run(
     node.clickDepth!==null&&node.clickDepth!==undefined?Number(node.clickDepth):null,
     Number(node.pageRank??0),
     Number(node.cheiRank??0),
     Number(node.inDegree??0),
     Number(node.outDegree??0),
     numericId,
     String(node.url||'')
    );
   }
  }
  db.prepare('DELETE FROM findings WHERE snapshot_id = ?').run(numericId);
  const insertFinding=db.prepare('INSERT INTO findings (snapshot_id, code, severity, url, message, status) VALUES (?, ?, ?, ?, ?, ?)');
  for(const f of findings){
   const targetUrl=f.url||(Array.isArray(f.urls)?String(f.urls[0]||''):startUrl);
   insertFinding.run(numericId,String(f.code||'UNKNOWN'),String(f.severity||'info'),String(targetUrl),String(f.message||''),'open');
  }
  const countRow=db.prepare('SELECT COUNT(*) AS cnt FROM url_nodes WHERE snapshot_id = ?').get(numericId);
  const crawledPages=Number(countRow?.cnt??0)||(Array.isArray(crawlReport.pages)?crawlReport.pages.length:0);
  db.prepare('UPDATE snapshots SET crawled_pages = ?, errors = ?, warnings = ?, summary_json = ? WHERE id = ?').run(
   crawledPages,
   errorCount,
   warningCount,
   JSON.stringify(summaryPayload),
   numericId
  );
  db.exec('COMMIT');
  return {snapshotId:numericId,crawledPages,findingCount:findings.length};
 }catch(err){
  db.exec('ROLLBACK');
  throw err;
 }
}

function escapeLikePattern(raw){
 const escaped=String(raw||'').trim().toLowerCase().replace(/[\\%_]/g,ch=>`\\${ch}`);
 return `%${escaped}%`;
}

export function querySnapshotPages(db,snapshotId,{limit=100,offset=0,statusBucket='all',search='',sortBy='depth',sortDir='asc'}={}){
 const numericId=Number(snapshotId);
 const safeLimit=Math.min(1000,Math.max(1,Math.trunc(Number(limit)||100)));
 const safeOffset=Math.max(0,Math.trunc(Number(offset)||0));
 const orderCol=allowedSortColumns.get(String(sortBy||'depth'))||'depth';
 const orderDir=String(sortDir||'asc').toLowerCase()==='desc'?'DESC':'ASC';
 const where=['snapshot_id = ?'];
 const params=[numericId];

 if(statusBucket==='2xx'){
  where.push('status >= 200 AND status < 300');
 }else if(statusBucket==='3xx'){
  where.push('status >= 300 AND status < 400');
 }else if(statusBucket==='4xx'){
  where.push('status >= 400 AND status < 500');
 }else if(statusBucket==='5xx'){
  where.push('status >= 500');
 }else if(statusBucket==='error'){
  where.push('status >= 400');
 }else if(statusBucket==='thin'){
  where.push('status >= 200 AND status < 300 AND word_count < 150');
 }else if(statusBucket==='orphans'){
  where.push('incoming_count = 0 AND depth > 0');
 }else if(statusBucket==='missing_title'){
  where.push("status >= 200 AND status < 300 AND TRIM(title) = ''");
 }else if(statusBucket==='missing_h1'){
  where.push("status >= 200 AND status < 300 AND TRIM(h1) = ''");
 }else if(statusBucket==='dup_title'){
  where.push("status >= 200 AND status < 300 AND TRIM(title) != '' AND LOWER(TRIM(title)) IN (SELECT LOWER(TRIM(title)) FROM url_nodes WHERE snapshot_id = ? AND status >= 200 AND status < 300 AND TRIM(title) != '' GROUP BY LOWER(TRIM(title)) HAVING COUNT(*) > 1)");
  params.push(numericId);
 }else if(statusBucket==='canonicalised'){
  where.push("status >= 200 AND status < 300 AND TRIM(canonical) LIKE 'http%' AND RTRIM(TRIM(canonical), '/') != RTRIM(CASE WHEN TRIM(final_url) != '' THEN final_url ELSE url END, '/')");
 }else if(statusBucket==='non_indexable'){
  where.push("(status >= 300 OR status = 0 OR LOWER(COALESCE(robots_meta,'')) LIKE '%noindex%' OR LOWER(COALESCE(x_robots_tag,'')) LIKE '%noindex%' OR (status >= 200 AND status < 300 AND TRIM(canonical) LIKE 'http%' AND RTRIM(TRIM(canonical), '/') != RTRIM(CASE WHEN TRIM(final_url) != '' THEN final_url ELSE url END, '/')))");
 }

 const trimmedSearch=String(search||'').trim().toLowerCase();
 if(trimmedSearch){
  const pattern=escapeLikePattern(trimmedSearch);
  where.push("(LOWER(url) LIKE ? ESCAPE '\\' OR LOWER(title) LIKE ? ESCAPE '\\' OR LOWER(h1) LIKE ? ESCAPE '\\')");
  params.push(pattern,pattern,pattern);
 }

 const whereSql=where.join(' AND ');
 const totalRow=db.prepare(`SELECT COUNT(*) AS cnt FROM url_nodes WHERE ${whereSql}`).get(...params);
 const total=Number(totalRow?.cnt??0);
 const rows=db.prepare(`SELECT * FROM url_nodes WHERE ${whereSql} ORDER BY ${orderCol} ${orderDir}, url ASC LIMIT ? OFFSET ?`).all(...params,safeLimit,safeOffset);

 return {
  total,
  limit:safeLimit,
  offset:safeOffset,
  pages:rows.map(mapUrlNodeRow)
 };
}

export function getSnapshotOverview(db,snapshotId){
 const numericId=Number(snapshotId);
 const snap=db.prepare('SELECT * FROM snapshots WHERE id = ?').get(numericId);
 if(!snap)return null;

 const sliceRow=db.prepare(`
  SELECT
   COUNT(*) AS totalPages,
   SUM(CASE WHEN status >= 200 AND status < 300 THEN 1 ELSE 0 END) AS status2xx,
   SUM(CASE WHEN status >= 300 AND status < 400 THEN 1 ELSE 0 END) AS status3xx,
   SUM(CASE WHEN status >= 400 AND status < 500 THEN 1 ELSE 0 END) AS status4xx,
   SUM(CASE WHEN status >= 500 THEN 1 ELSE 0 END) AS status5xx,
   SUM(CASE WHEN status >= 200 AND status < 300 AND word_count < 150 THEN 1 ELSE 0 END) AS thinCount,
   SUM(CASE WHEN incoming_count = 0 AND depth > 0 THEN 1 ELSE 0 END) AS orphanCount,
   SUM(CASE WHEN status >= 200 AND status < 300 AND TRIM(title) = '' THEN 1 ELSE 0 END) AS missingTitleCount,
   SUM(CASE WHEN status >= 200 AND status < 300 AND TRIM(h1) = '' THEN 1 ELSE 0 END) AS missingH1Count,
   SUM(CASE WHEN status >= 200 AND status < 300 AND TRIM(canonical) LIKE 'http%' AND RTRIM(TRIM(canonical), '/') != RTRIM(CASE WHEN TRIM(final_url) != '' THEN final_url ELSE url END, '/') THEN 1 ELSE 0 END) AS canonicalisedCount,
   SUM(CASE WHEN status >= 300 OR status = 0 OR LOWER(COALESCE(robots_meta,'')) LIKE '%noindex%' OR LOWER(COALESCE(x_robots_tag,'')) LIKE '%noindex%' OR (status >= 200 AND status < 300 AND TRIM(canonical) LIKE 'http%' AND RTRIM(TRIM(canonical), '/') != RTRIM(CASE WHEN TRIM(final_url) != '' THEN final_url ELSE url END, '/')) THEN 1 ELSE 0 END) AS nonIndexableCount
  FROM url_nodes
  WHERE snapshot_id = ?
 `).get(numericId);

 const dupRow=db.prepare(`
  SELECT COALESCE(SUM(cnt), 0) AS dupTitleCount FROM (
   SELECT COUNT(*) AS cnt
   FROM url_nodes
   WHERE snapshot_id = ? AND status >= 200 AND status < 300 AND TRIM(title) != ''
   GROUP BY LOWER(TRIM(title))
   HAVING COUNT(*) > 1
  )
 `).get(numericId);

 const distRow=db.prepare(`
  SELECT
   SUM(CASE WHEN depth = 0 THEN 1 ELSE 0 END) AS d0,
   SUM(CASE WHEN depth = 1 THEN 1 ELSE 0 END) AS d1,
   SUM(CASE WHEN depth = 2 THEN 1 ELSE 0 END) AS d2,
   SUM(CASE WHEN depth = 3 THEN 1 ELSE 0 END) AS d3,
   SUM(CASE WHEN depth >= 4 THEN 1 ELSE 0 END) AS d4,
   SUM(CASE WHEN ttfb_ms >= 0 AND ttfb_ms < 200 THEN 1 ELSE 0 END) AS t0,
   SUM(CASE WHEN ttfb_ms >= 200 AND ttfb_ms < 500 THEN 1 ELSE 0 END) AS t1,
   SUM(CASE WHEN ttfb_ms >= 500 AND ttfb_ms < 1000 THEN 1 ELSE 0 END) AS t2,
   SUM(CASE WHEN ttfb_ms >= 1000 THEN 1 ELSE 0 END) AS t3
  FROM url_nodes
  WHERE snapshot_id = ?
 `).get(numericId);

 const findingRows=db.prepare('SELECT severity, status, COUNT(*) AS cnt FROM findings WHERE snapshot_id = ? GROUP BY severity, status').all(numericId);
 const allFindingsForHints=db.prepare('SELECT code, severity, url, message FROM findings WHERE snapshot_id = ? LIMIT 10000').all(numericId);
 const bySeverity={error:0,warning:0,info:0};
 const byStatus={open:0,in_progress:0,fixed:0,ignored:0};
 for(const row of findingRows){
  const count=Number(row.cnt??0);
  if(Object.hasOwn(bySeverity,row.severity))bySeverity[row.severity]+=count;
  if(Object.hasOwn(byStatus,row.status))byStatus[row.status]+=count;
 }

 let parsedSummary={};
 try{parsedSummary=JSON.parse(snap.summary_json||'{}');}catch{}

 return {
  id:snap.id,
  origin:snap.origin,
  startUrl:snap.start_url,
  createdAt:snap.created_at,
  crawledPages:snap.crawled_pages,
  errors:snap.errors,
  warnings:snap.warnings,
  scores:deriveSnapshotScores(snap,parsedSummary),
  summary:parsedSummary,
  slices:{
   totalPages:Number(sliceRow?.totalPages??0),
   status2xx:Number(sliceRow?.status2xx??0),
   status3xx:Number(sliceRow?.status3xx??0),
   status4xx:Number(sliceRow?.status4xx??0),
   status5xx:Number(sliceRow?.status5xx??0),
   thinCount:Number(sliceRow?.thinCount??0),
   orphanCount:Number(sliceRow?.orphanCount??0),
   missingTitleCount:Number(sliceRow?.missingTitleCount??0),
   missingH1Count:Number(sliceRow?.missingH1Count??0),
   dupTitleCount:Number(dupRow?.dupTitleCount??0),
   canonicalisedCount:Number(sliceRow?.canonicalisedCount??0),
   nonIndexableCount:Number(sliceRow?.nonIndexableCount??0)
  },
  findingsSummary:{bySeverity,byStatus},
  hints:groupFindingsIntoHints(allFindingsForHints,sliceRow?.totalPages??0),
  distributions:{
   depth:[
    {label:'Depth 0',depth:0,count:Number(distRow?.d0??0)},
    {label:'Depth 1',depth:1,count:Number(distRow?.d1??0)},
    {label:'Depth 2',depth:2,count:Number(distRow?.d2??0)},
    {label:'Depth 3',depth:3,count:Number(distRow?.d3??0)},
    {label:'Depth 4+',depth:4,count:Number(distRow?.d4??0)}
   ],
   ttfb:[
    {label:'<200ms',count:Number(distRow?.t0??0)},
    {label:'200-500ms',count:Number(distRow?.t1??0)},
    {label:'500-1000ms',count:Number(distRow?.t2??0)},
    {label:'1000ms+',count:Number(distRow?.t3??0)}
   ]
  }
 };
}

export function getSnapshotPageDetail(db,snapshotId,url){
 const numericId=Number(snapshotId);
 const targetUrl=String(url||'');
 const node=db.prepare('SELECT * FROM url_nodes WHERE snapshot_id = ? AND url = ?').get(numericId,targetUrl);
 if(!node)return null;

 const inCountRow=db.prepare('SELECT COUNT(*) AS cnt FROM link_edges WHERE snapshot_id = ? AND target_url = ?').get(numericId,targetUrl);
 const outCountRow=db.prepare('SELECT COUNT(*) AS cnt FROM link_edges WHERE snapshot_id = ? AND source_url = ?').get(numericId,targetUrl);
 const incomingLinks=db.prepare('SELECT source_url AS url, anchor, rel, is_internal FROM link_edges WHERE snapshot_id = ? AND target_url = ? ORDER BY source_url ASC LIMIT 200').all(numericId,targetUrl);
 const outgoingLinks=db.prepare('SELECT target_url AS url, anchor, rel, is_internal FROM link_edges WHERE snapshot_id = ? AND source_url = ? ORDER BY is_internal DESC, target_url ASC LIMIT 200').all(numericId,targetUrl);
 const findings=db.prepare('SELECT id, code, severity, url, message, status FROM findings WHERE snapshot_id = ? AND url = ? ORDER BY id ASC LIMIT 200').all(numericId,targetUrl);

 return {
  page:mapUrlNodeRow(node),
  incomingTotal:Number(inCountRow?.cnt??0),
  outgoingTotal:Number(outCountRow?.cnt??0),
  incomingLinks,
  outgoingLinks,
  findings
 };
}

export function querySnapshotFindings(db,snapshotId,{limit=200,offset=0,severity='all',status='all',code='',search=''}={}){
 const numericId=Number(snapshotId);
 const safeLimit=Math.min(500,Math.max(1,Math.trunc(Number(limit)||200)));
 const safeOffset=Math.max(0,Math.trunc(Number(offset)||0));
 const where=['snapshot_id = ?'];
 const params=[numericId];

 if(['error','warning','info'].includes(severity)){
  where.push('severity = ?');
  params.push(severity);
 }
 if(allowedFindingStatuses.has(status)){
  where.push('status = ?');
  params.push(status);
 }
 const trimmedCode=String(code||'').trim();
 if(trimmedCode){
  where.push('code = ?');
  params.push(trimmedCode);
 }
 const trimmedSearch=String(search||'').trim().toLowerCase();
 if(trimmedSearch){
  const pattern=escapeLikePattern(trimmedSearch);
  where.push("(LOWER(url) LIKE ? ESCAPE '\\' OR LOWER(code) LIKE ? ESCAPE '\\' OR LOWER(message) LIKE ? ESCAPE '\\')");
  params.push(pattern,pattern,pattern);
 }

 const whereSql=where.join(' AND ');
 const totalRow=db.prepare(`SELECT COUNT(*) AS cnt FROM findings WHERE ${whereSql}`).get(...params);
 const total=Number(totalRow?.cnt??0);
 const findings=db.prepare(`SELECT id, code, severity, url, message, status FROM findings WHERE ${whereSql} ORDER BY CASE severity WHEN 'error' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END ASC, id ASC LIMIT ? OFFSET ?`).all(...params,safeLimit,safeOffset);

 return {total,limit:safeLimit,offset:safeOffset,findings};
}

export function saveCrawlSnapshot(db,crawlReport,linkEquity=null,{createdAt=new Date().toISOString()}={}){
 const summary=crawlReport.summary||{};
 const origin=String(summary.origin||'');
 const startUrl=String(summary.startUrl||'');
 const pages=Array.isArray(crawlReport.pages)?crawlReport.pages:[];
 const findings=collectSnapshotFindings(crawlReport);

 const errorCount=findings.filter(f=>f.severity==='error').length;
 const warningCount=findings.filter(f=>f.severity==='warning').length;
 const nodeEquityMap=new Map((linkEquity?.nodes||[]).map(n=>[n.url,n]));

 const insertSnap=db.prepare('INSERT INTO snapshots (origin, start_url, created_at, crawled_pages, errors, warnings, summary_json) VALUES (?, ?, ?, ?, ?, ?, ?)');
 const insertFinding=db.prepare('INSERT INTO findings (snapshot_id, code, severity, url, message, status) VALUES (?, ?, ?, ?, ?, ?)');

 db.exec('BEGIN');
 try{
  const snapRes=insertSnap.run(
   origin,
   startUrl,
   createdAt,
   pages.length,
   errorCount,
   warningCount,
   JSON.stringify(buildSummaryPayload(crawlReport,linkEquity))
  );
  const snapshotId=Number(snapRes.lastInsertRowid);

  writePagesAndEdges(db,snapshotId,pages,nodeEquityMap);

  for(const f of findings){
   const targetUrl=f.url||(Array.isArray(f.urls)?String(f.urls[0]||''):startUrl);
   insertFinding.run(snapshotId,String(f.code||'UNKNOWN'),String(f.severity||'info'),String(targetUrl),String(f.message||''),'open');
  }

  db.exec('COMMIT');
  return {snapshotId,crawledPages:pages.length,findingCount:findings.length,createdAt};
 }catch(err){
  db.exec('ROLLBACK');
  throw err;
 }
}

export function listSnapshots(db){
 return db.prepare('SELECT id, origin, start_url, created_at, crawled_pages, errors, warnings FROM snapshots ORDER BY id DESC').all();
}

export function getSnapshot(db,snapshotId){
 const snap=db.prepare('SELECT * FROM snapshots WHERE id = ?').get(Number(snapshotId));
 if(!snap)return null;
 const nodes=db.prepare('SELECT * FROM url_nodes WHERE snapshot_id = ? ORDER BY depth ASC, url ASC').all(Number(snapshotId));
 const edges=db.prepare('SELECT source_url, target_url, anchor, rel, is_internal FROM link_edges WHERE snapshot_id = ?').all(Number(snapshotId));
 const findings=db.prepare('SELECT id, code, severity, url, message, status FROM findings WHERE snapshot_id = ? ORDER BY id ASC').all(Number(snapshotId));
 return {
  ...snap,
  summary:JSON.parse(snap.summary_json),
  pages:nodes.map(mapUrlNodeRow),
  edges,
  findings
 };
}

export function updateFindingStatus(db,findingId,status){
 if(!allowedFindingStatuses.has(status)){
  throw Error(`Invalid finding status "${status}". Allowed: open, in_progress, fixed, ignored.`);
 }
 const res=db.prepare('UPDATE findings SET status = ? WHERE id = ?').run(status,Number(findingId));
 return {updated:res.changes>0,id:Number(findingId),status};
}

export function getSnapshotGraphData(db,snapshotId,{layout='radial',maxNodes=350,maxEdges=2000}={}){
 const numericId=Number(snapshotId);
 const snap=db.prepare('SELECT id, origin, start_url, crawled_pages FROM snapshots WHERE id = ?').get(numericId);
 if(!snap)return null;

 const safeLayout=['radial','tree','force'].includes(String(layout))?String(layout):'radial';
 const parsedMaxNodes=Number(maxNodes);
 const safeMaxNodes=Math.min(1000,Math.max(1,Number.isFinite(parsedMaxNodes)?Math.trunc(parsedMaxNodes):350));
 const parsedMaxEdges=Number(maxEdges);
 const safeMaxEdges=Math.min(5000,Math.max(0,Number.isFinite(parsedMaxEdges)?Math.trunc(parsedMaxEdges):2000));

 const nodeRows=db.prepare(`
  SELECT url, depth, click_depth, status, title, pagerank, incoming_count, outgoing_count
  FROM url_nodes
  WHERE snapshot_id = ?
  ORDER BY CASE WHEN depth = 0 THEN 0 ELSE 1 END ASC, pagerank DESC, incoming_count DESC, depth ASC, url ASC
  LIMIT ?
 `).all(numericId,safeMaxNodes);

 const edgeRows=[];
 if(safeMaxEdges>0&&nodeRows.length>1){
  const nodeUrlSet=new Set(nodeRows.map(r=>r.url));
  const outStmt=db.prepare('SELECT DISTINCT target_url FROM link_edges WHERE snapshot_id = ? AND source_url = ? AND is_internal = 1 ORDER BY target_url ASC');
  for(const row of nodeRows){
   if(edgeRows.length>=safeMaxEdges)break;
   const targets=outStmt.all(numericId,row.url);
   for(const t of targets){
    if(t.target_url!==row.url&&nodeUrlSet.has(t.target_url)){
     edgeRows.push({source:row.url,target:t.target_url});
     if(edgeRows.length>=safeMaxEdges)break;
    }
   }
  }
 }

 const pages=nodeRows.map(n=>({
  url:n.url,
  status:Number(n.status??0),
  depth:Number(n.depth??0),
  clickDepth:n.click_depth!==null&&n.click_depth!==undefined?Number(n.click_depth):null,
  pageRank:Number(n.pagerank??0),
  incomingCount:Number(n.incoming_count??0),
  outgoingCount:Number(n.outgoing_count??0),
  title:n.title||''
 }));

 return buildSiteArchitectureGraph({
  origin:snap.origin||'',
  startUrl:snap.start_url||'',
  totalSnapshotPages:Number(snap.crawled_pages??pages.length),
  pages,
  edges:edgeRows,
  layout:safeLayout,
  maxNodes:safeMaxNodes,
  maxEdges:safeMaxEdges
 });
}

export function listProjects(db){
 const rows=db.prepare('SELECT id, origin, start_url, created_at, crawled_pages, errors, warnings, summary_json FROM snapshots ORDER BY id ASC').all();
 const groups=new Map();
 for(const row of rows){
  const key=String(row.origin||row.start_url||'unknown');
  let parsedSummary={};
  try{parsedSummary=JSON.parse(row.summary_json||'{}');}catch{}
  const scores=deriveSnapshotScores(row,parsedSummary);
  const point={
   id:Number(row.id),
   createdAt:String(row.created_at||''),
   crawledPages:Number(row.crawled_pages??0),
   errors:Number(row.errors??0),
   warnings:Number(row.warnings??0),
   overallScore:scores.overall,
   technicalScore:scores.technical,
   geoScore:scores.geo
  };
  if(!groups.has(key)){
   groups.set(key,{
    origin:key,
    startUrl:String(row.start_url||''),
    points:[]
   });
  }
  const group=groups.get(key);
  if(row.start_url)group.startUrl=String(row.start_url);
  group.points.push(point);
 }
 return [...groups.values()]
  .map(g=>{
   const latest=g.points[g.points.length-1];
   return {
    origin:g.origin,
    startUrl:g.startUrl,
    snapshotCount:g.points.length,
    latestSnapshotId:latest.id,
    latestCreatedAt:latest.createdAt,
    latestCrawledPages:latest.crawledPages,
    latestErrors:latest.errors,
    latestWarnings:latest.warnings,
    latestOverallScore:latest.overallScore,
    latestTechnicalScore:latest.technicalScore,
    latestGeoScore:latest.geoScore,
    trend:g.points.slice(-20)
   };
  })
  .sort((a,b)=>b.latestSnapshotId-a.latestSnapshotId);
}

function queryDuplicateGroups(db,numericId,columnName){
 const col=columnName==='h1'?'h1':'title';
 const groups=db.prepare(`
  SELECT LOWER(TRIM(${col})) AS norm, MAX(TRIM(${col})) AS value, COUNT(*) AS cnt
  FROM url_nodes
  WHERE snapshot_id = ? AND status >= 200 AND status < 300 AND TRIM(${col}) != ''
  GROUP BY LOWER(TRIM(${col}))
  HAVING COUNT(*) > 1
  ORDER BY cnt DESC, norm ASC
  LIMIT 50
 `).all(numericId);
 const urlsStmt=db.prepare(`SELECT url FROM url_nodes WHERE snapshot_id = ? AND status >= 200 AND status < 300 AND LOWER(TRIM(${col})) = ? ORDER BY depth ASC, url ASC LIMIT 20`);
 return groups.map(g=>({
  value:String(g.value||''),
  count:Number(g.cnt??0),
  urls:urlsStmt.all(numericId,g.norm).map(r=>String(r.url||''))
 }));
}

function extractUrlSection(rawUrl){
 try{
  const segs=new URL(rawUrl).pathname.split('/').filter(Boolean);
  return segs.length>0?`/${segs[0].toLowerCase()}`:'/';
 }catch{
  return '/';
 }
}

function extractTopicTokens(rawUrl,title){
 let pathPart='';
 try{pathPart=new URL(rawUrl).pathname;}catch{pathPart=String(rawUrl||'');}
 const combined=`${pathPart} ${title||''}`.toLowerCase();
 return new Set(combined.split(/[^a-z0-9\u0400-\u04ff]+/i).filter(t=>t.length>=3));
}

export function getSnapshotArchitecture(db,snapshotId){
 const numericId=Number(snapshotId);
 const snap=db.prepare('SELECT id, origin, start_url, summary_json FROM snapshots WHERE id = ?').get(numericId);
 if(!snap)return null;

 let parsedSummary={};
 try{parsedSummary=JSON.parse(snap.summary_json||'{}');}catch{}

 const brokenInternalLinks=db.prepare(`
  SELECT e.source_url AS sourceUrl, e.target_url AS targetUrl, e.anchor AS anchor, n.status AS status, n.final_url AS finalUrl
  FROM link_edges e
  JOIN url_nodes n ON n.snapshot_id = e.snapshot_id AND n.url = e.target_url
  WHERE e.snapshot_id = ? AND e.is_internal = 1 AND (n.status >= 400 OR n.status = 0)
  ORDER BY n.status DESC, e.source_url ASC, e.target_url ASC
  LIMIT 200
 `).all(numericId);

 const redirectedInternalLinks=db.prepare(`
  SELECT e.source_url AS sourceUrl, e.target_url AS targetUrl, e.anchor AS anchor, n.status AS status, n.final_url AS finalUrl
  FROM link_edges e
  JOIN url_nodes n ON n.snapshot_id = e.snapshot_id AND n.url = e.target_url
  WHERE e.snapshot_id = ? AND e.is_internal = 1 AND ((n.status >= 300 AND n.status < 400) OR (TRIM(n.final_url) != '' AND RTRIM(n.final_url, '/') != RTRIM(n.url, '/')))
  ORDER BY e.source_url ASC, e.target_url ASC
  LIMIT 200
 `).all(numericId);

 const redirectPages=db.prepare(`
  SELECT url, final_url AS finalUrl, status, depth
  FROM url_nodes
  WHERE snapshot_id = ? AND ((status >= 300 AND status < 400) OR (TRIM(final_url) != '' AND RTRIM(final_url, '/') != RTRIM(url, '/')))
  ORDER BY depth ASC, url ASC
  LIMIT 200
 `).all(numericId);

 const duplicateTitles=queryDuplicateGroups(db,numericId,'title');
 const duplicateH1s=queryDuplicateGroups(db,numericId,'h1');

 const targetRows=db.prepare(`
  SELECT url, final_url, title, status, depth, click_depth, incoming_count, pagerank, canonical, robots_meta, x_robots_tag
  FROM url_nodes
  WHERE snapshot_id = ? AND status >= 200 AND status < 300 AND ((incoming_count = 0 AND depth > 0) OR COALESCE(click_depth, depth) >= 3)
  ORDER BY CASE WHEN incoming_count = 0 AND depth > 0 THEN 0 ELSE 1 END ASC, COALESCE(click_depth, depth) DESC, pagerank ASC
  LIMIT 80
 `).all(numericId);

 const donorRows=db.prepare(`
  SELECT url, final_url, title, status, pagerank, incoming_count, canonical, robots_meta, x_robots_tag
  FROM url_nodes
  WHERE snapshot_id = ? AND status >= 200 AND status < 300
  ORDER BY pagerank DESC, incoming_count DESC, depth ASC
  LIMIT 120
 `).all(numericId);

 const isNodeIndexable=row=>classifyPageIndexability({
  url:row.url,
  finalUrl:row.final_url,
  status:row.status,
  canonical:row.canonical,
  robotsMeta:row.robots_meta||'',
  xRobotsTag:row.x_robots_tag||''
 }).indexable;

 const indexableDonors=donorRows
  .filter(isNodeIndexable)
  .map(d=>({
   url:d.url,
   title:d.title||'',
   pageRank:Number(d.pagerank??0),
   section:extractUrlSection(d.url),
   tokens:extractTopicTokens(d.url,d.title)
  }));

 const existingEdges=new Set(
  db.prepare('SELECT source_url, target_url FROM link_edges WHERE snapshot_id = ? AND is_internal = 1')
   .all(numericId)
   .map(e=>`${e.source_url}|${e.target_url}`)
 );

 const linkOpportunities=[];
 for(const target of targetRows){
  if(!isNodeIndexable(target))continue;
  const targetSection=extractUrlSection(target.url);
  const targetTokens=extractTopicTokens(target.url,target.title);
  const candidates=[];
  for(const donor of indexableDonors){
   if(donor.url===target.url||existingEdges.has(`${donor.url}|${target.url}`))continue;
   const sameSection=donor.section===targetSection?1:0;
   const shared=[];
   for(const tok of targetTokens){
    if(donor.tokens.has(tok))shared.push(tok);
   }
   const score=sameSection*3+shared.length*2+donor.pageRank*10;
   candidates.push({
    url:donor.url,
    title:donor.title,
    pageRank:donor.pageRank,
    sharedTopic:shared.slice(0,4).join(', ')||(sameSection?targetSection:'authority hub'),
    score
   });
  }
  candidates.sort((a,b)=>b.score-a.score||b.pageRank-a.pageRank);
  if(candidates.length>0){
   const isOrphan=Number(target.incoming_count??0)===0&&Number(target.depth??0)>0;
   const depthVal=target.click_depth!==null&&target.click_depth!==undefined?Number(target.click_depth):Number(target.depth??0);
   linkOpportunities.push({
    targetUrl:target.url,
    targetTitle:target.title||'',
    reason:isOrphan?'Orphan page (0 internal inlinks)':`Deep page (click depth ${depthVal})`,
    clickDepth:depthVal,
    incomingCount:Number(target.incoming_count??0),
    suggestedDonors:candidates.slice(0,2).map(({score,...rest})=>rest)
   });
  }
  if(linkOpportunities.length>=30)break;
 }

 const nearDuplicates=parsedSummary.nearDuplicates&&typeof parsedSummary.nearDuplicates==='object'
  ?parsedSummary.nearDuplicates
  :{summary:{},clusters:[]};

 return {
  snapshotId:numericId,
  summary:{
   brokenInternalLinkCount:brokenInternalLinks.length,
   redirectedInternalLinkCount:redirectedInternalLinks.length,
   redirectPageCount:redirectPages.length,
   duplicateTitleGroupCount:duplicateTitles.length,
   duplicateH1GroupCount:duplicateH1s.length,
   linkOpportunityCount:linkOpportunities.length,
   nearDuplicateClusterCount:Array.isArray(nearDuplicates.clusters)?nearDuplicates.clusters.length:0
  },
 brokenInternalLinks,
 redirectedInternalLinks,
 redirectPages,
 duplicateTitles,
 duplicateH1s,
 linkOpportunities,
 nearDuplicates
 };
}

function maskAlertTarget(channel,raw){
 const val=String(raw||'').trim();
 if(!val||channel==='none')return '';
 if(channel==='telegram'){
  if(val.length<=4)return '***';
  return `***${val.slice(-4)}`;
 }
 try{
  const u=new URL(val);
  const pathTail=u.pathname.length>12?`/...${u.pathname.slice(-6)}`:u.pathname;
  return `${u.origin}${pathTail}`;
 }catch{
  return '***';
 }
}

function mapWatchMonitorRow(row){
 if(!row)return null;
 let routes=['/'];
 try{
  const parsed=JSON.parse(row.routes_json||'["/"]');
  if(Array.isArray(parsed)&&parsed.length>0)routes=parsed.map(r=>String(r));
 }catch{}
 return {
  id:Number(row.id),
  name:String(row.name||''),
  origin:String(row.origin||''),
  routes,
  intervalMinutes:Number(row.interval_minutes??60),
  checkRobots:Boolean(row.check_robots),
  checkLlmsTxt:Boolean(row.check_llms_txt),
  expectIndexable:Boolean(row.expect_indexable),
  maxTtfbMs:Number(row.max_ttfb_ms??2000),
  alertChannel:String(row.alert_channel||'none'),
  alertTarget:String(row.alert_target||''),
  alertTargetMasked:maskAlertTarget(row.alert_channel,row.alert_target),
  enabled:Boolean(row.enabled),
  createdAt:String(row.created_at||''),
  lastRunAt:row.last_run_at?String(row.last_run_at):null,
  lastStatus:row.last_status?String(row.last_status):null
 };
}

function parseWatchRunRow(row){
 if(!row)return null;
 let payload={};
 try{payload=JSON.parse(row.summary_json||'{}');}catch{}
 return {
  id:Number(row.id),
  monitorId:Number(row.monitor_id),
  createdAt:String(row.created_at||''),
  ok:Boolean(row.ok),
  checkedRoutes:Number(row.checked_routes??0),
  errors:Number(row.errors??0),
  warnings:Number(row.warnings??0),
  changesCount:Number(row.changes_count??0),
  alertSent:Boolean(row.alert_sent),
  run:payload.run||null,
  diff:payload.diff||null,
  alertResult:payload.alertResult||null
 };
}

export function createWatchMonitor(db,cfg){
 const origin=new URL(String(cfg.origin)).origin;
 const routes=(Array.isArray(cfg.routes)&&cfg.routes.length?cfg.routes:['/']).slice(0,30).map(r=>String(r).trim()).filter(Boolean);
 const createdAt=cfg.createdAt||new Date().toISOString();
 const name=String(cfg.name||'').trim()||origin;
 const res=db.prepare(`
  INSERT INTO watch_monitors (name, origin, routes_json, interval_minutes, check_robots, check_llms_txt, expect_indexable, max_ttfb_ms, alert_channel, alert_target, enabled, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
 `).run(
  name,
  origin,
  JSON.stringify(routes.length?routes:['/']),
  Math.max(1,Math.min(10080,Math.trunc(Number(cfg.intervalMinutes??60)))),
  cfg.checkRobots===false?0:1,
  cfg.checkLlmsTxt===false?0:1,
  cfg.expectIndexable===false?0:1,
  Math.max(100,Math.min(30000,Math.trunc(Number(cfg.maxTtfbMs??2000)))),
  String(cfg.alertChannel||'none'),
  String(cfg.alertTarget||''),
  cfg.enabled===false?0:1,
  createdAt
 );
 return getWatchMonitor(db,Number(res.lastInsertRowid));
}

export function listWatchMonitors(db){
 return db.prepare('SELECT * FROM watch_monitors ORDER BY id DESC').all().map(mapWatchMonitorRow);
}

export function getWatchMonitor(db,id){
 const row=db.prepare('SELECT * FROM watch_monitors WHERE id = ?').get(Number(id));
 return mapWatchMonitorRow(row);
}

export function updateWatchMonitor(db,id,patch){
 const existing=getWatchMonitor(db,id);
 if(!existing)return null;
 const nextRoutes=Array.isArray(patch.routes)&&patch.routes.length>0?patch.routes.slice(0,30).map(r=>String(r).trim()).filter(Boolean):existing.routes;
 db.prepare(`
  UPDATE watch_monitors
  SET name = ?, routes_json = ?, interval_minutes = ?, check_robots = ?, check_llms_txt = ?, expect_indexable = ?, max_ttfb_ms = ?, alert_channel = ?, alert_target = ?, enabled = ?
  WHERE id = ?
 `).run(
  patch.name!==undefined?(String(patch.name).trim()||existing.origin):existing.name,
  JSON.stringify(nextRoutes.length?nextRoutes:existing.routes),
  patch.intervalMinutes!==undefined?Math.max(1,Math.min(10080,Math.trunc(Number(patch.intervalMinutes)))):existing.intervalMinutes,
  patch.checkRobots!==undefined?(patch.checkRobots?1:0):(existing.checkRobots?1:0),
  patch.checkLlmsTxt!==undefined?(patch.checkLlmsTxt?1:0):(existing.checkLlmsTxt?1:0),
  patch.expectIndexable!==undefined?(patch.expectIndexable?1:0):(existing.expectIndexable?1:0),
  patch.maxTtfbMs!==undefined?Math.max(100,Math.min(30000,Math.trunc(Number(patch.maxTtfbMs)))):existing.maxTtfbMs,
  patch.alertChannel!==undefined?String(patch.alertChannel):existing.alertChannel,
  patch.alertTarget!==undefined?String(patch.alertTarget):existing.alertTarget,
  patch.enabled!==undefined?(patch.enabled?1:0):(existing.enabled?1:0),
  Number(id)
 );
 return getWatchMonitor(db,id);
}

export function deleteWatchMonitor(db,id){
 const res=db.prepare('DELETE FROM watch_monitors WHERE id = ?').run(Number(id));
 return {deleted:res.changes>0,id:Number(id)};
}

export function recordWatchRun(db,monitorId,{run,diff=null,alertResult=null}){
 const numericId=Number(monitorId);
 const checkedAt=String(run?.checkedAt||new Date().toISOString());
 const lastStatus=!run?.ok||diff?.hasRegressions?'alert':(diff?.hasChanges?'changed':'ok');
 const errors=Number(run?.summary?.errors??0);
 const warnings=Number(run?.summary?.warnings??0);
 const checkedRoutes=Number(run?.summary?.checkedRoutes??run?.results?.length??0);
 const changesCount=Array.isArray(diff?.changes)?diff.changes.length:0;
 const alertSent=alertResult?.sent?1:0;

 db.exec('BEGIN');
 try{
  const ins=db.prepare(`
   INSERT INTO watch_runs (monitor_id, created_at, ok, checked_routes, errors, warnings, changes_count, alert_sent, summary_json)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
   numericId,
   checkedAt,
   run?.ok?1:0,
   checkedRoutes,
   errors,
   warnings,
   changesCount,
   alertSent,
   JSON.stringify({run,diff,alertResult})
  );
  db.prepare('UPDATE watch_monitors SET last_run_at = ?, last_status = ? WHERE id = ?').run(checkedAt,lastStatus,numericId);
  db.exec('COMMIT');
  return {runId:Number(ins.lastInsertRowid),lastStatus,checkedAt};
 }catch(err){
  db.exec('ROLLBACK');
  throw err;
 }
}

export function listWatchRuns(db,monitorId,{limit=25}={}){
 const safeLimit=Math.min(100,Math.max(1,Math.trunc(Number(limit)||25)));
 return db.prepare('SELECT * FROM watch_runs WHERE monitor_id = ? ORDER BY id DESC LIMIT ?').all(Number(monitorId),safeLimit).map(parseWatchRunRow);
}

export function getLatestWatchRun(db,monitorId){
 const row=db.prepare('SELECT * FROM watch_runs WHERE monitor_id = ? ORDER BY id DESC LIMIT 1').get(Number(monitorId));
 return parseWatchRunRow(row);
}
