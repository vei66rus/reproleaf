import {DatabaseSync} from 'node:sqlite';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {buildSiteArchitectureGraph} from './site-graph.mjs';
import {classifyPageIndexability,estimateSerpPixelWidth,groupFindingsIntoHints} from './serp-metrics.mjs';
import {buildBacklinkAuditReport} from './backlink-analyzer.mjs';
import {buildCompetitorGapReport} from './competitor-gap.mjs';
import {buildCwvDashboardReport} from './cwv-indexation.mjs';
import {buildTrafficOverlay,normalizeTrafficJoinKey} from './gsc-ga4-connector.mjs';
import {BYOK_PROVIDER_CATALOG,INTEL_PROVIDER_IDS,OPEN_DATA_SOURCES,maskSecretValue} from './open-intel.mjs';
import {buildRankTrackerReport,normalizeTargetHost} from './rank-tracker.mjs';
import {buildWatchDigest} from './watch-monitor.mjs';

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
  CREATE TABLE IF NOT EXISTS page_traffic (
   snapshot_id INTEGER NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
   url_key TEXT NOT NULL,
   raw_url TEXT NOT NULL,
   gsc_clicks INTEGER NOT NULL DEFAULT 0,
   gsc_impressions INTEGER NOT NULL DEFAULT 0,
   gsc_ctr REAL NOT NULL DEFAULT 0,
   gsc_position REAL NOT NULL DEFAULT 0,
   ga4_sessions INTEGER NOT NULL DEFAULT 0,
   ga4_engaged_sessions INTEGER NOT NULL DEFAULT 0,
   ga4_conversions REAL NOT NULL DEFAULT 0,
   ga4_bounce_rate REAL NOT NULL DEFAULT 0,
   ga4_views INTEGER NOT NULL DEFAULT 0,
   source TEXT NOT NULL DEFAULT '',
   synced_at TEXT NOT NULL,
   PRIMARY KEY (snapshot_id, url_key)
  );
  CREATE TABLE IF NOT EXISTS query_traffic (
   snapshot_id INTEGER NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
   query TEXT NOT NULL,
   url_key TEXT NOT NULL,
   raw_url TEXT NOT NULL,
   clicks INTEGER NOT NULL DEFAULT 0,
   impressions INTEGER NOT NULL DEFAULT 0,
   ctr REAL NOT NULL DEFAULT 0,
   position REAL NOT NULL DEFAULT 0,
   PRIMARY KEY (snapshot_id, query, url_key)
  );
  CREATE TABLE IF NOT EXISTS rank_projects (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   name TEXT NOT NULL,
   origin TEXT NOT NULL,
   target_host TEXT NOT NULL,
   locale TEXT NOT NULL DEFAULT 'en',
   country TEXT NOT NULL DEFAULT 'us',
   created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS rank_keywords (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   project_id INTEGER NOT NULL REFERENCES rank_projects(id) ON DELETE CASCADE,
   keyword TEXT NOT NULL,
   target_url TEXT NOT NULL DEFAULT '',
   tag TEXT NOT NULL DEFAULT '',
   created_at TEXT NOT NULL,
   UNIQUE(project_id, keyword)
  );
  CREATE INDEX IF NOT EXISTS idx_rank_keywords_project ON rank_keywords(project_id);
  CREATE TABLE IF NOT EXISTS rank_snapshots (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   project_id INTEGER NOT NULL REFERENCES rank_projects(id) ON DELETE CASCADE,
   keyword_id INTEGER NOT NULL REFERENCES rank_keywords(id) ON DELETE CASCADE,
   check_date TEXT NOT NULL,
   position REAL,
   ranked_url TEXT NOT NULL DEFAULT '',
   clicks INTEGER NOT NULL DEFAULT 0,
   impressions INTEGER NOT NULL DEFAULT 0,
   ctr REAL NOT NULL DEFAULT 0,
   source TEXT NOT NULL DEFAULT 'gsc',
   ai_overview INTEGER NOT NULL DEFAULT 0,
   competing_urls_json TEXT NOT NULL DEFAULT '[]',
   competitors_json TEXT NOT NULL DEFAULT '[]',
   UNIQUE(keyword_id, check_date, source)
  );
  CREATE INDEX IF NOT EXISTS idx_rank_snapshots_project_date ON rank_snapshots(project_id, check_date);
  CREATE INDEX IF NOT EXISTS idx_rank_snapshots_kw_date ON rank_snapshots(keyword_id, check_date);
  CREATE TABLE IF NOT EXISTS backlink_edges (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   snapshot_id INTEGER NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
   source_url TEXT NOT NULL,
   source_domain TEXT NOT NULL,
   target_url TEXT NOT NULL,
   target_key TEXT NOT NULL,
   anchor TEXT NOT NULL DEFAULT '',
   rel TEXT NOT NULL DEFAULT 'dofollow',
   domain_rating REAL,
   link_count INTEGER NOT NULL DEFAULT 1,
   first_seen TEXT NOT NULL DEFAULT '',
   source_type TEXT NOT NULL DEFAULT 'csv',
   imported_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_backlinks_snapshot ON backlink_edges(snapshot_id);
  CREATE INDEX IF NOT EXISTS idx_backlinks_domain ON backlink_edges(snapshot_id, source_domain);
  CREATE TABLE IF NOT EXISTS competitor_profiles (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   snapshot_id INTEGER NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
   origin TEXT NOT NULL,
   host TEXT NOT NULL,
   name TEXT NOT NULL DEFAULT '',
   source_type TEXT NOT NULL DEFAULT 'csv',
   updated_at TEXT NOT NULL,
   UNIQUE(snapshot_id, host)
  );
  CREATE TABLE IF NOT EXISTS competitor_keywords (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   competitor_id INTEGER NOT NULL REFERENCES competitor_profiles(id) ON DELETE CASCADE,
   keyword TEXT NOT NULL,
   position REAL,
   volume INTEGER NOT NULL DEFAULT 0,
   traffic INTEGER NOT NULL DEFAULT 0,
   ranked_url TEXT NOT NULL DEFAULT '',
   UNIQUE(competitor_id, keyword)
  );
  CREATE INDEX IF NOT EXISTS idx_comp_profiles_snapshot ON competitor_profiles(snapshot_id);
  CREATE INDEX IF NOT EXISTS idx_comp_kw_profile ON competitor_keywords(competitor_id);
  CREATE TABLE IF NOT EXISTS cwv_metrics (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   snapshot_id INTEGER NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
   url TEXT NOT NULL,
   strategy TEXT NOT NULL DEFAULT 'mobile',
   source TEXT NOT NULL DEFAULT 'csv',
   perf_score REAL,
   lcp_ms REAL,
   inp_ms REAL,
   cls REAL,
   fcp_ms REAL,
   ttfb_ms REAL,
   overall_status TEXT NOT NULL DEFAULT 'UNKNOWN',
   checked_at TEXT NOT NULL,
   UNIQUE(snapshot_id, url, strategy)
  );
  CREATE INDEX IF NOT EXISTS idx_cwv_snapshot ON cwv_metrics(snapshot_id);
  CREATE TABLE IF NOT EXISTS workspace_integrations (
   provider TEXT PRIMARY KEY,
   config_json TEXT NOT NULL,
   updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS google_oauth_state (
   id TEXT PRIMARY KEY,
   client_id TEXT NOT NULL DEFAULT '',
   client_secret TEXT NOT NULL DEFAULT '',
   scopes_json TEXT NOT NULL DEFAULT '[]',
   access_token TEXT NOT NULL DEFAULT '',
   refresh_token TEXT NOT NULL DEFAULT '',
   token_type TEXT NOT NULL DEFAULT 'Bearer',
   scope TEXT NOT NULL DEFAULT '',
   expires_at TEXT NOT NULL DEFAULT '',
   updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS gsc_insights_cache (
   id TEXT PRIMARY KEY,
   filter_key TEXT NOT NULL,
   payload_json TEXT NOT NULL,
   updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS donor_vetting_history (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   url TEXT NOT NULL,
   domain TEXT NOT NULL,
   verdict TEXT NOT NULL,
   score INTEGER NOT NULL,
   pbn_risk TEXT NOT NULL,
   payload_json TEXT NOT NULL,
   created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_donor_vet_created ON donor_vetting_history(created_at DESC);
  CREATE TABLE IF NOT EXISTS domain_intel_cache (
   cache_key TEXT PRIMARY KEY,
   domain TEXT NOT NULL,
   provider TEXT NOT NULL,
   action TEXT NOT NULL,
   location_code INTEGER NOT NULL DEFAULT 2840,
   language_code TEXT NOT NULL DEFAULT 'en',
   payload_json TEXT NOT NULL,
   cost_usd REAL NOT NULL DEFAULT 0,
   fetched_at TEXT NOT NULL,
   expires_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_domain_intel_cache_domain ON domain_intel_cache(domain, expires_at);
  CREATE TABLE IF NOT EXISTS api_spend_ledger (
   id INTEGER PRIMARY KEY AUTOINCREMENT,
   provider TEXT NOT NULL,
   action TEXT NOT NULL,
   domain TEXT NOT NULL DEFAULT '',
   cost_usd REAL NOT NULL DEFAULT 0,
   month_key TEXT NOT NULL,
   created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_api_spend_month ON api_spend_ledger(provider, month_key);
  CREATE TABLE IF NOT EXISTS workspace_settings (
   key TEXT PRIMARY KEY,
   value_json TEXT NOT NULL,
   updated_at TEXT NOT NULL
  );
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
 const startUrl=String(summary.startUrl||'');
 const pages=Array.isArray(crawlReport.pages)?crawlReport.pages:[];
 let origin=String(summary.origin||'');
 if(!origin){
  const firstUrl=startUrl||(pages[0]&&pages[0].url?String(pages[0].url):'');
  if(firstUrl){
   try{origin=new URL(firstUrl).origin;}catch{}
  }
 }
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

export function saveSnapshotTraffic(db,snapshotId,{
 gscPages=[],
 gscQueries=[],
 ga4Pages=[],
 source='csv',
 origin='',
 replaceGsc=false,
 replaceGa4=false
}={}){
 const snap=snapshotId
  ?db.prepare('SELECT id, origin FROM snapshots WHERE id = ?').get(Number(snapshotId))
  :db.prepare('SELECT id, origin FROM snapshots ORDER BY id DESC LIMIT 1').get();
 if(!snap){
  throw Error('Run a site crawl first before overlaying GSC or GA4 traffic onto URLs.');
 }
 const targetId=Number(snap.id);
 const effectiveOrigin=String(origin||snap.origin||'');
 const syncedAt=new Date().toISOString();
 const touchedKeys=new Set();
 let savedQueries=0;

 db.exec('BEGIN IMMEDIATE');
 try{
  if(replaceGsc){
   db.prepare('UPDATE page_traffic SET gsc_clicks = 0, gsc_impressions = 0, gsc_ctr = 0, gsc_position = 0 WHERE snapshot_id = ?').run(targetId);
   db.prepare('DELETE FROM query_traffic WHERE snapshot_id = ?').run(targetId);
  }
  if(replaceGa4){
   db.prepare('UPDATE page_traffic SET ga4_sessions = 0, ga4_engaged_sessions = 0, ga4_conversions = 0, ga4_bounce_rate = 0, ga4_views = 0 WHERE snapshot_id = ?').run(targetId);
  }

  const upsertGscPage=db.prepare(`
   INSERT INTO page_traffic (snapshot_id, url_key, raw_url, gsc_clicks, gsc_impressions, gsc_ctr, gsc_position, source, synced_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(snapshot_id, url_key) DO UPDATE SET
    raw_url = excluded.raw_url,
    gsc_clicks = excluded.gsc_clicks,
    gsc_impressions = excluded.gsc_impressions,
    gsc_ctr = excluded.gsc_ctr,
    gsc_position = excluded.gsc_position,
    source = CASE WHEN page_traffic.source = '' OR instr(page_traffic.source, excluded.source) > 0 THEN COALESCE(NULLIF(page_traffic.source, ''), excluded.source) ELSE page_traffic.source || '+' || excluded.source END,
    synced_at = excluded.synced_at
  `);

  for(const p of (Array.isArray(gscPages)?gscPages:[])){
   const key=normalizeTrafficJoinKey(p?.url,effectiveOrigin);
   if(!key)continue;
   upsertGscPage.run(
    targetId,
    key,
    String(p.url||'').slice(0,2048),
    Math.max(0,Math.round(Number(p.clicks||0))),
    Math.max(0,Math.round(Number(p.impressions||0))),
    Number(p.ctr||0),
    Number(p.position||0),
    String(source||'gsc').slice(0,60),
    syncedAt
   );
   touchedKeys.add(key);
  }

  const upsertGa4Page=db.prepare(`
   INSERT INTO page_traffic (snapshot_id, url_key, raw_url, ga4_sessions, ga4_engaged_sessions, ga4_conversions, ga4_bounce_rate, ga4_views, source, synced_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(snapshot_id, url_key) DO UPDATE SET
    ga4_sessions = excluded.ga4_sessions,
    ga4_engaged_sessions = excluded.ga4_engaged_sessions,
    ga4_conversions = excluded.ga4_conversions,
    ga4_bounce_rate = excluded.ga4_bounce_rate,
    ga4_views = excluded.ga4_views,
    source = CASE WHEN page_traffic.source = '' OR instr(page_traffic.source, excluded.source) > 0 THEN COALESCE(NULLIF(page_traffic.source, ''), excluded.source) ELSE page_traffic.source || '+' || excluded.source END,
    synced_at = excluded.synced_at
  `);

  for(const p of (Array.isArray(ga4Pages)?ga4Pages:[])){
   const key=normalizeTrafficJoinKey(p?.url,effectiveOrigin);
   if(!key)continue;
   upsertGa4Page.run(
    targetId,
    key,
    String(p.url||'').slice(0,2048),
    Math.max(0,Math.round(Number(p.sessions||0))),
    Math.max(0,Math.round(Number(p.engagedSessions||0))),
    Number(p.conversions||0),
    Number(p.bounceRate||0),
    Math.max(0,Math.round(Number(p.views||0))),
    String(source||'ga4').slice(0,60),
    syncedAt
   );
   touchedKeys.add(key);
  }

  const upsertQuery=db.prepare(`
   INSERT INTO query_traffic (snapshot_id, query, url_key, raw_url, clicks, impressions, ctr, position)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(snapshot_id, query, url_key) DO UPDATE SET
    raw_url = excluded.raw_url,
    clicks = excluded.clicks,
    impressions = excluded.impressions,
    ctr = excluded.ctr,
    position = excluded.position
  `);

  for(const q of (Array.isArray(gscQueries)?gscQueries:[]).slice(0,2500)){
   const queryText=String(q?.query||'').trim().slice(0,500);
   if(!queryText)continue;
   const key=q?.url?normalizeTrafficJoinKey(q.url,effectiveOrigin):'';
   upsertQuery.run(
    targetId,
    queryText,
    key,
    String(q?.url||'').slice(0,2048),
    Math.max(0,Math.round(Number(q?.clicks||0))),
    Math.max(0,Math.round(Number(q?.impressions||0))),
    Number(q?.ctr||0),
    Number(q?.position||0)
   );
   savedQueries+=1;
  }

  db.prepare(`
   DELETE FROM page_traffic
   WHERE snapshot_id = ?
    AND gsc_clicks = 0 AND gsc_impressions = 0
    AND ga4_sessions = 0 AND ga4_views = 0 AND ga4_conversions = 0
  `).run(targetId);

  db.exec('COMMIT');
  return {snapshotId:targetId,savedPages:touchedKeys.size,savedQueries,syncedAt};
 }catch(err){
  db.exec('ROLLBACK');
  throw err;
 }
}

export function getSnapshotTrafficOverlay(db,snapshotId=null){
 const snap=snapshotId
  ?db.prepare('SELECT id, origin, start_url, created_at, crawled_pages FROM snapshots WHERE id = ?').get(Number(snapshotId))
  :db.prepare('SELECT id, origin, start_url, created_at, crawled_pages FROM snapshots ORDER BY id DESC LIMIT 1').get();
 if(!snap){
  return {snapshotId:null,origin:'',hasTraffic:false,lastSyncedAt:null,sources:[],overlay:null};
 }
 const targetId=Number(snap.id);
 const nodes=db.prepare('SELECT url, final_url, depth, status, ttfb_ms, word_count, pagerank, incoming_count, robots_meta FROM url_nodes WHERE snapshot_id = ?').all(targetId);
 const findings=db.prepare("SELECT id, code, severity, url, message, status FROM findings WHERE snapshot_id = ? AND status = 'open'").all(targetId);
 const pageTrafficRows=db.prepare('SELECT * FROM page_traffic WHERE snapshot_id = ?').all(targetId);
 const queryTrafficRows=db.prepare('SELECT * FROM query_traffic WHERE snapshot_id = ? ORDER BY impressions DESC LIMIT 2500').all(targetId);

 let lastSyncedAt=null;
 const sourceSet=new Set();
 for(const row of pageTrafficRows){
  if(row.synced_at&&(!lastSyncedAt||row.synced_at>lastSyncedAt))lastSyncedAt=row.synced_at;
  if(row.source){
   for(const s of String(row.source).split('+'))if(s)sourceSet.add(s);
  }
 }

 const hasTraffic=pageTrafficRows.length>0||queryTrafficRows.length>0;
 const overlay=hasTraffic
  ?buildTrafficOverlay({snapshot:snap,nodes,findings,pageTrafficRows,queryTrafficRows})
  :null;

 return {
  snapshotId:targetId,
  origin:snap.origin,
  startUrl:snap.start_url,
  createdAt:snap.created_at,
  crawledPages:Number(snap.crawled_pages||0),
  hasTraffic,
  lastSyncedAt,
  sources:[...sourceSet],
  overlay
 };
}


function formatRankProjectRow(row){
 if(!row)return null;
 return {
  id:Number(row.id),
  name:String(row.name||''),
  origin:String(row.origin||''),
  targetHost:String(row.target_host||''),
  locale:String(row.locale||'en'),
  country:String(row.country||'us'),
  createdAt:String(row.created_at||''),
  keywordCount:Number(row.keyword_count??0),
  latestDate:row.latest_date?String(row.latest_date):null
 };
}

export function listRankProjects(db){
 const rows=db.prepare(`
  SELECT
   p.*,
   (SELECT COUNT(*) FROM rank_keywords k WHERE k.project_id = p.id) AS keyword_count,
   (SELECT MAX(s.check_date) FROM rank_snapshots s WHERE s.project_id = p.id) AS latest_date
  FROM rank_projects p
  ORDER BY p.id DESC
 `).all();
 return rows.map(formatRankProjectRow);
}

export function getRankProject(db,projectId){
 const row=db.prepare(`
  SELECT
   p.*,
   (SELECT COUNT(*) FROM rank_keywords k WHERE k.project_id = p.id) AS keyword_count,
   (SELECT MAX(s.check_date) FROM rank_snapshots s WHERE s.project_id = p.id) AS latest_date
  FROM rank_projects p
  WHERE p.id = ?
 `).get(Number(projectId));
 return formatRankProjectRow(row);
}

export function createRankProject(db,{name,origin,locale='en',country='us'}){
 const cleanOrigin=new URL(String(origin||'').trim()).origin;
 const targetHost=normalizeTargetHost(cleanOrigin);
 const createdAt=new Date().toISOString();
 const res=db.prepare(`
  INSERT INTO rank_projects (name, origin, target_host, locale, country, created_at)
  VALUES (?, ?, ?, ?, ?, ?)
 `).run(
  String(name||targetHost).trim().slice(0,120),
  cleanOrigin,
  targetHost,
  String(locale||'en').trim().slice(0,16),
  String(country||'us').trim().toLowerCase().slice(0,8),
  createdAt
 );
 return getRankProject(db,res.lastInsertRowid);
}

export function deleteRankProject(db,projectId){
 const numericId=Number(projectId);
 const res=db.prepare('DELETE FROM rank_projects WHERE id = ?').run(numericId);
 return {deleted:res.changes>0,id:numericId};
}

export function upsertRankKeywords(db,projectId,keywords){
 const pid=Number(projectId);
 const project=getRankProject(db,pid);
 if(!project)return null;
 const createdAt=new Date().toISOString();
 const stmt=db.prepare(`
  INSERT INTO rank_keywords (project_id, keyword, target_url, tag, created_at)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(project_id, keyword) DO UPDATE SET
   target_url = CASE WHEN excluded.target_url != '' THEN excluded.target_url ELSE rank_keywords.target_url END,
   tag = CASE WHEN excluded.tag != '' THEN excluded.tag ELSE rank_keywords.tag END
 `);
 db.exec('BEGIN');
 try{
  let count=0;
  for(const item of (Array.isArray(keywords)?keywords:[])){
   const kw=String(item?.keyword||'').trim().toLowerCase().slice(0,240);
   if(!kw)continue;
   stmt.run(
    pid,
    kw,
    String(item?.targetUrl||'').trim().slice(0,2048),
    String(item?.tag||'').trim().slice(0,64),
    createdAt
   );
   count+=1;
  }
  db.exec('COMMIT');
  return {projectId:pid,upserted:count};
 }catch(err){
  db.exec('ROLLBACK');
  throw err;
 }
}

export function deleteRankKeyword(db,projectId,keywordId){
 const res=db.prepare('DELETE FROM rank_keywords WHERE project_id = ? AND id = ?').run(Number(projectId),Number(keywordId));
 return {deleted:res.changes>0,id:Number(keywordId)};
}

export function saveRankSnapshots(db,projectId,entries,{autoCreateKeywords=true}={}){
 const pid=Number(projectId);
 const project=getRankProject(db,pid);
 if(!project)return null;
 const createdAt=new Date().toISOString();

 const selectExisting=db.prepare('SELECT id, keyword FROM rank_keywords WHERE project_id = ?');
 const kwMap=new Map(selectExisting.all(pid).map(r=>[String(r.keyword).toLowerCase(),Number(r.id)]));

 const insertKw=db.prepare(`
  INSERT INTO rank_keywords (project_id, keyword, target_url, tag, created_at)
  VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(project_id, keyword) DO UPDATE SET
   target_url = CASE WHEN rank_keywords.target_url = '' AND excluded.target_url != '' THEN excluded.target_url ELSE rank_keywords.target_url END
  RETURNING id
 `);

 const upsertSnap=db.prepare(`
  INSERT INTO rank_snapshots (
   project_id, keyword_id, check_date, position, ranked_url, clicks, impressions, ctr, source, ai_overview, competing_urls_json, competitors_json
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(keyword_id, check_date, source) DO UPDATE SET
   position = excluded.position,
   ranked_url = excluded.ranked_url,
   clicks = excluded.clicks,
   impressions = excluded.impressions,
   ctr = excluded.ctr,
   ai_overview = excluded.ai_overview,
   competing_urls_json = excluded.competing_urls_json,
   competitors_json = excluded.competitors_json
 `);

 db.exec('BEGIN');
 try{
  let savedSnapshots=0;
  let createdKeywords=0;
  for(const entry of (Array.isArray(entries)?entries:[])){
   const kw=String(entry?.keyword||'').trim().toLowerCase().slice(0,240);
   const checkDate=String(entry?.checkDate||'').trim().slice(0,10);
   if(!kw||!/^\d{4}-\d{2}-\d{2}$/.test(checkDate))continue;
   let kwId=kwMap.get(kw);
   if(!kwId){
    if(!autoCreateKeywords)continue;
    const inserted=insertKw.get(pid,kw,String(entry?.rankedUrl||'').slice(0,2048),'',createdAt);
    kwId=Number(inserted.id);
    kwMap.set(kw,kwId);
    createdKeywords+=1;
   }
   const pos=entry?.position===null||entry?.position===undefined?null:Number(entry.position);
   const safePos=pos!==null&&Number.isFinite(pos)&&pos>0?pos:null;
   upsertSnap.run(
    pid,
    kwId,
    checkDate,
    safePos,
    String(entry?.rankedUrl||'').slice(0,2048),
    Math.max(0,Math.round(Number(entry?.clicks||0))),
    Math.max(0,Math.round(Number(entry?.impressions||0))),
    Number(entry?.ctr||0)||0,
    String(entry?.source||'gsc').slice(0,32),
    entry?.aiOverview?1:0,
    JSON.stringify(Array.isArray(entry?.competingUrls)?entry.competingUrls.slice(0,5):[]),
    JSON.stringify(Array.isArray(entry?.competitors)?entry.competitors.slice(0,5):[])
   );
   savedSnapshots+=1;
  }
  db.exec('COMMIT');
  return {projectId:pid,savedSnapshots,createdKeywords};
 }catch(err){
  db.exec('ROLLBACK');
  throw err;
 }
}

export function getRankProjectReport(db,projectId,{days=90}={}){
 const pid=Number(projectId);
 const project=db.prepare('SELECT * FROM rank_projects WHERE id = ?').get(pid);
 if(!project)return null;
 const safeDays=Math.max(3,Math.min(365,Math.round(Number(days)||90)));
 const maxRow=db.prepare('SELECT MAX(check_date) AS max_date FROM rank_snapshots WHERE project_id = ?').get(pid);
 const anchorMs=maxRow?.max_date?Date.parse(`${maxRow.max_date}T00:00:00Z`):Date.now();
 const cutoffDate=new Date((Number.isFinite(anchorMs)?anchorMs:Date.now())-safeDays*86400000).toISOString().slice(0,10);
 const keywords=db.prepare('SELECT * FROM rank_keywords WHERE project_id = ? ORDER BY id ASC').all(pid);
 const snapshots=db.prepare(`
  SELECT * FROM rank_snapshots
  WHERE project_id = ? AND check_date >= ?
  ORDER BY check_date ASC, id ASC
 `).all(pid,cutoffDate);
 return buildRankTrackerReport({project,keywords,snapshots});
}


function computeHalfWindowDelta(series,key){
 if(!Array.isArray(series)||series.length<2)return null;
 if(series.length<4){
  return Math.round(Number(series[series.length-1]?.[key]||0)-Number(series[0]?.[key]||0));
 }
 const half=Math.floor(series.length/2);
 const tail=series.slice(series.length-half);
 const head=series.slice(series.length-half*2,series.length-half);
 const sumTail=tail.reduce((acc,r)=>acc+Number(r?.[key]||0),0);
 const sumHead=head.reduce((acc,r)=>acc+Number(r?.[key]||0),0);
 return Math.round(sumTail-sumHead);
}

export function getWorkspaceExecutiveOverview(db,{snapshotId=null,rankProjectId=null,days=90}={}){
 const safeDays=Math.max(7,Math.min(365,Math.round(Number(days)||90)));
 const crawlProjects=listProjects(db);
 const rankProjects=listRankProjects(db);

 let requestedSnapOrigin='';
 if(snapshotId){
  const sRow=db.prepare('SELECT id, origin FROM snapshots WHERE id = ?').get(Number(snapshotId));
  if(sRow?.origin)requestedSnapOrigin=String(sRow.origin);
 }

 const cardsByHost=new Map();
 const ensureCard=(host,fallbackName,origin)=>{
  const key=host||normalizeTargetHost(origin)||'site';
  if(!cardsByHost.has(key)){
   cardsByHost.set(key,{
    host:key,
    name:fallbackName||key,
    origin:origin||`https://${key}`,
    snapshotId:null,
    rankProjectId:null,
    healthScore:null,
    healthDelta:null,
    geoScore:null,
    crawled:0,
    redirects:0,
    broken:0,
    blocked:0,
    indexablePct:null,
    impressionsTotal:0,
    impressionsDelta:null,
    impressionsSeries:[],
    clicksTotal:0,
    clicksDelta:null,
    clicksSeries:[],
    visibilityScore:0,
    visibilityDelta:null,
    visibilitySeries:[],
    trackedKeywords:0,
    gainersCount:0,
    losersCount:0,
    buckets:{top3:0,top10:0,top20:0,top50:0,beyond50:0,beyond20:0},
    bucketDeltas:{top3:0,top10:0,top20:0,beyond20:0},
    trafficSessions:0,
    referringDomains:0,
    backlinksTotal:0,
    competitorCount:0,
    _snapOv:null,
    _trafficOv:null,
    _rankRep:null
   });
  }
  return cardsByHost.get(key);
 };

 for(const proj of crawlProjects){
  const host=normalizeTargetHost(proj.origin);
  const useRequested=Boolean(snapshotId&&requestedSnapOrigin&&proj.origin===requestedSnapOrigin);
  const targetSnapId=useRequested?Number(snapshotId):proj.latestSnapshotId;
  const ov=getSnapshotOverview(db,targetSnapId);
  if(!ov)continue;
  const card=ensureCard(host,host,proj.origin);
  card.snapshotId=targetSnapId;
  card._snapOv=ov;
  card.healthScore=ov.scores?.overall??proj.latestOverallScore??null;
  card.geoScore=ov.scores?.geo??proj.latestGeoScore??null;
  if(Array.isArray(proj.trend)&&proj.trend.length>=2){
   const cur=proj.trend[proj.trend.length-1]?.overallScore;
   const prev=proj.trend[proj.trend.length-2]?.overallScore;
   if(typeof cur==='number'&&typeof prev==='number')card.healthDelta=Math.round(cur-prev);
  }
  card.crawled=Number(ov.slices?.totalPages||0);
  card.redirects=Number(ov.slices?.status3xx||0);
  card.broken=Number(ov.slices?.status4xx||0)+Number(ov.slices?.status5xx||0);
  card.blocked=Number(ov.slices?.nonIndexableCount||0);
  card.indexablePct=card.crawled>0?Math.round(((card.crawled-card.blocked)/card.crawled)*100):null;

  const trafficState=getSnapshotTrafficOverlay(db,targetSnapId);
  if(trafficState?.hasTraffic&&trafficState.overlay){
   card._trafficOv=trafficState.overlay;
   card.trafficSessions=Number(trafficState.overlay.summary?.totalSessions||0);
   if(!card.impressionsTotal)card.impressionsTotal=Number(trafficState.overlay.summary?.totalImpressions||0);
   if(!card.clicksTotal)card.clicksTotal=Number(trafficState.overlay.summary?.totalClicks||0);
  }
  const blStats=db.prepare(`
   SELECT COUNT(DISTINCT CASE WHEN source_domain != '' AND source_domain != 'external-gsc-text' THEN source_domain END) AS ref_domains,
          COALESCE(SUM(link_count), 0) AS total_links
   FROM backlink_edges
   WHERE snapshot_id = ?
  `).get(targetSnapId);
  card.referringDomains=Number(blStats?.ref_domains||0);
  card.backlinksTotal=Number(blStats?.total_links||0);
  const compStats=db.prepare('SELECT COUNT(*) AS cnt FROM competitor_profiles WHERE snapshot_id = ?').get(targetSnapId);
  card.competitorCount=Number(compStats?.cnt||0);
 }

 for(const rp of rankProjects){
  const host=rp.targetHost||normalizeTargetHost(rp.origin);
  const card=ensureCard(host,rp.name||host,rp.origin);
  if(card.rankProjectId!==null&&Number(rankProjectId)!==rp.id)continue;
  card.rankProjectId=rp.id;
  if(rp.name)card.name=rp.name;
  const rep=getRankProjectReport(db,rp.id,{days:safeDays});
  if(!rep)continue;
  card._rankRep=rep;
  const trend=Array.isArray(rep.trend)?rep.trend:[];
  const sum=rep.summary||{};
  card.impressionsTotal=Number(sum.totalImpressions||0);
  card.clicksTotal=Number(sum.totalClicks||0);
  card.impressionsDelta=computeHalfWindowDelta(trend,'impressions');
  card.clicksDelta=computeHalfWindowDelta(trend,'clicks');
  card.impressionsSeries=trend.map(t=>({date:t.date,value:t.impressions}));
  card.clicksSeries=trend.map(t=>({date:t.date,value:t.clicks}));
  card.visibilityScore=Number(sum.visibilityScore||0);
  card.visibilityDelta=typeof sum.visibilityDelta==='number'?sum.visibilityDelta:null;
  card.visibilitySeries=trend.map(t=>({date:t.date,value:t.visibilityScore}));
  card.trackedKeywords=Number(sum.trackedKeywords||0);
  card.gainersCount=(rep.keywords||[]).filter(k=>typeof k.delta==='number'&&k.delta>=0.5).length;
  card.losersCount=(rep.keywords||[]).filter(k=>typeof k.delta==='number'&&k.delta<=-0.5).length;

  const t3=Number(sum.top3Count||0);
  const t10=Number(sum.top10Count||0);
  const t20=Number(sum.top20Count||0);
  const t50=Number(sum.top50Count||0);
  const b50=Number(sum.beyond50Count||0);
  card.buckets={top3:t3,top10:t10,top20:t20,top50:t50,beyond50:b50,beyond20:t50+b50};
  if(trend.length>=2){
   const first=trend[0];
   const last=trend[trend.length-1];
   card.bucketDeltas={
    top3:Number(last.top3||0)-Number(first.top3||0),
    top10:Number(last.top10||0)-Number(first.top10||0),
    top20:Number(last.top20||0)-Number(first.top20||0),
    beyond20:(Number(last.top50||0)+Number(last.beyond50||0))-(Number(first.top50||0)+Number(first.beyond50||0))
   };
  }
 }

 const cardsList=[...cardsByHost.values()];
 let activeCard=null;
 if(rankProjectId){
  activeCard=cardsList.find(c=>c.rankProjectId===Number(rankProjectId))||null;
 }
 if(!activeCard&&snapshotId){
  activeCard=cardsList.find(c=>c.snapshotId===Number(snapshotId))||null;
 }
 if(!activeCard&&cardsList.length>0){
  activeCard=[...cardsList].sort((a,b)=>{
   const scoreA=(a.rankProjectId?2:0)+(a.snapshotId?1:0)+(a.impressionsSeries.length>0?2:0);
   const scoreB=(b.rankProjectId?2:0)+(b.snapshotId?1:0)+(b.impressionsSeries.length>0?2:0);
   return scoreB-scoreA;
  })[0];
 }

 let activeDomain=null;
 if(activeCard){
  const ov=activeCard._snapOv;
  const rep=activeCard._rankRep;
  const trOv=activeCard._trafficOv;

  let llmsTxtPresent=null;
  let openGeoFindings=0;
  let schemaHintsCount=0;
  if(ov&&activeCard.snapshotId){
   const missingLlms=db.prepare(`
    SELECT COUNT(*) AS cnt FROM findings
    WHERE snapshot_id = ? AND status = 'open' AND (code LIKE '%LLMS_TXT%' OR code LIKE 'GEO_MISSING_LLMS%')
   `).get(activeCard.snapshotId);
   llmsTxtPresent=Number(missingLlms?.cnt||0)===0;
   const geoOpenRow=db.prepare(`
    SELECT COUNT(*) AS cnt FROM findings
    WHERE snapshot_id = ? AND status = 'open' AND (code LIKE 'GEO_%' OR code LIKE 'LLMS_%' OR code LIKE '%SCHEMA%')
   `).get(activeCard.snapshotId);
   openGeoFindings=Number(geoOpenRow?.cnt||0);
   const schemaRow=db.prepare(`
    SELECT COUNT(*) AS cnt FROM findings
    WHERE snapshot_id = ? AND status = 'open' AND code LIKE '%SCHEMA%'
   `).get(activeCard.snapshotId);
   schemaHintsCount=Number(schemaRow?.cnt||0);
  }

  const timeSeries=rep&&Array.isArray(rep.trend)?rep.trend:[];
  const b=activeCard.buckets;
  const distTotal=b.top3+b.top10+b.top20+b.top50+b.beyond50;
  const pct=n=>distTotal>0?Math.round((n/distTotal)*1000)/10:0;

  let topPages=[];
  if(trOv&&Array.isArray(trOv.topPages)&&trOv.topPages.length>0){
   topPages=trOv.topPages.slice(0,8).map(p=>({
    url:p.url,
    path:p.path||p.url,
    clicks:Number(p.clicks||0),
    impressions:Number(p.impressions||0),
    sessions:Number(p.sessions||0)
   }));
  }else if(rep&&Array.isArray(rep.keywords)&&rep.keywords.length>0){
   const byUrl=new Map();
   for(const k of rep.keywords){
    if(!k.rankedUrl)continue;
    if(!byUrl.has(k.rankedUrl)){
     let pathPart=k.rankedUrl;
     try{pathPart=new URL(k.rankedUrl).pathname||'/';}catch{}
     byUrl.set(k.rankedUrl,{url:k.rankedUrl,path:pathPart,clicks:0,impressions:0,sessions:0});
    }
    const row=byUrl.get(k.rankedUrl);
    row.clicks+=Number(k.clicks||0);
    row.impressions+=Number(k.impressions||0);
   }
   topPages=[...byUrl.values()].sort((a,b)=>(b.impressions-a.impressions)||(b.clicks-a.clicks)).slice(0,8);
  }

  const hs=activeCard.healthScore;
  const healthTier=hs===null?'Uncrawled':(hs>=85?'Healthy':(hs>=70?'Good':'Needs work'));

  activeDomain={
   host:activeCard.host,
   name:activeCard.name,
   origin:activeCard.origin,
   snapshotId:activeCard.snapshotId,
   rankProjectId:activeCard.rankProjectId,
   days:safeDays,
   aiSearch:{
    score:activeCard.geoScore,
    llmsTxtPresent,
    aiOverviewCount:Number(rep?.summary?.aiOverviewCount||0),
    crawledPages:activeCard.crawled,
    indexablePages:Math.max(0,activeCard.crawled-activeCard.blocked),
    openGeoFindings,
    schemaHintsCount
   },
   seo:{
    healthScore:hs,
    healthTier,
    indexablePct:activeCard.indexablePct,
    totalPages:activeCard.crawled,
    organicClicks:activeCard.clicksTotal,
    clicksDelta:activeCard.clicksDelta,
    organicImpressions:activeCard.impressionsTotal,
    impressionsDelta:activeCard.impressionsDelta,
    visibilityScore:activeCard.visibilityScore,
    avgPosition:rep?.summary?.avgPosition??null,
    positionDelta:rep?.summary?.positionDelta??null,
    trackedKeywords:activeCard.trackedKeywords,
    cannibalizedCount:Number(rep?.summary?.cannibalizedCount||0),
    ga4Sessions:activeCard.trafficSessions,
    referringDomains:activeCard.referringDomains,
    backlinksTotal:activeCard.backlinksTotal
   },
   timeSeries,
   positionDistribution:[
    {id:'top3',label:'Top 3',count:b.top3,pct:pct(b.top3),color:'#eab308'},
    {id:'top10',label:'4-10',count:b.top10,pct:pct(b.top10),color:'#2563eb'},
    {id:'top20',label:'11-20',count:b.top20,pct:pct(b.top20),color:'#38bdf8'},
    {id:'top50',label:'21-50',count:b.top50,pct:pct(b.top50),color:'#7dd3fc'},
    {id:'beyond50',label:'51+',count:b.beyond50,pct:pct(b.beyond50),color:'#bae6fd'}
   ],
   topPages
  };
 }

 return {
  days:safeDays,
  activeSnapshotId:activeCard?.snapshotId||null,
  activeRankProjectId:activeCard?.rankProjectId||null,
  domainCards:cardsList.map(({_snapOv,_trafficOv,_rankRep,...clean})=>clean),
  activeDomain
 };
}


export function saveSnapshotBacklinks(db,snapshotId,rows,{sourceType='csv',replace=true}={}){
 const snap=snapshotId
  ?db.prepare('SELECT id, origin FROM snapshots WHERE id = ?').get(Number(snapshotId))
  :db.prepare('SELECT id, origin FROM snapshots ORDER BY id DESC LIMIT 1').get();
 if(!snap)throw Error('No crawl snapshot available for backlinks.');
 const targetId=Number(snap.id);
 const importedAt=new Date().toISOString();

 const stmt=db.prepare(`
  INSERT INTO backlink_edges (
   snapshot_id, source_url, source_domain, target_url, target_key, anchor, rel, domain_rating, link_count, first_seen, source_type, imported_at
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
 `);

 db.exec('BEGIN');
 try{
  if(replace){
   db.prepare('DELETE FROM backlink_edges WHERE snapshot_id = ?').run(targetId);
  }
  let savedRows=0;
  for(const row of (Array.isArray(rows)?rows:[])){
   stmt.run(
    targetId,
    String(row?.sourceUrl||'').slice(0,2048),
    String(row?.sourceDomain||'').slice(0,255),
    String(row?.targetUrl||'').slice(0,2048),
    String(row?.targetKey||'').slice(0,2048),
    String(row?.anchor||'').slice(0,300),
    String(row?.rel||'dofollow').slice(0,24),
    row?.domainRating===null||row?.domainRating===undefined?null:Number(row.domainRating),
    Math.max(1,Math.round(Number(row?.linkCount||1))),
    String(row?.firstSeen||'').slice(0,20),
    String(sourceType||'csv').slice(0,32),
    importedAt
   );
   savedRows+=1;
  }
  db.exec('COMMIT');
  return {snapshotId:targetId,savedRows,importedAt};
 }catch(err){
  db.exec('ROLLBACK');
  throw err;
 }
}

export function getSnapshotBacklinksReport(db,snapshotId=null){
 const snap=snapshotId
  ?db.prepare('SELECT id, origin, start_url, created_at, crawled_pages FROM snapshots WHERE id = ?').get(Number(snapshotId))
  :db.prepare('SELECT id, origin, start_url, created_at, crawled_pages FROM snapshots ORDER BY id DESC LIMIT 1').get();
 if(!snap){
  return {snapshotId:null,origin:'',hasBacklinks:false,lastImportedAt:null,report:null};
 }
 const targetId=Number(snap.id);
 const edges=db.prepare('SELECT * FROM backlink_edges WHERE snapshot_id = ? ORDER BY id ASC').all(targetId);
 const nodes=db.prepare('SELECT url, final_url, status, canonical, robots_meta, x_robots_tag FROM url_nodes WHERE snapshot_id = ?').all(targetId);
 let lastImportedAt=null;
 for(const e of edges){
  if(e.imported_at&&(!lastImportedAt||e.imported_at>lastImportedAt))lastImportedAt=e.imported_at;
 }
 const hasBacklinks=edges.length>0;
 const report=hasBacklinks
  ?buildBacklinkAuditReport({origin:snap.origin,backlinks:edges,crawlNodes:nodes})
  :null;
 return {
  snapshotId:targetId,
  origin:snap.origin,
  startUrl:snap.start_url,
  crawledPages:Number(snap.crawled_pages||0),
  hasBacklinks,
  lastImportedAt,
  report
 };
}

export function saveCompetitorKeywords(db,snapshotId,{competitorOrigin,competitorName='',sourceType='csv',rows=[]}){
 const snap=snapshotId
  ?db.prepare('SELECT id, origin FROM snapshots WHERE id = ?').get(Number(snapshotId))
  :db.prepare('SELECT id, origin FROM snapshots ORDER BY id DESC LIMIT 1').get();
 if(!snap)throw Error('No crawl snapshot available for competitor gap analysis.');
 const targetId=Number(snap.id);
 const parsedOrigin=new URL(competitorOrigin);
 const origin=parsedOrigin.origin;
 const host=parsedOrigin.hostname.replace(/^www\./i,'').toLowerCase();
 const cleanName=String(competitorName||host).trim().slice(0,120)||host;
 const updatedAt=new Date().toISOString();

 const upsertProfile=db.prepare(`
  INSERT INTO competitor_profiles (snapshot_id, origin, host, name, source_type, updated_at)
  VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT(snapshot_id, host) DO UPDATE SET
   origin = excluded.origin,
   name = excluded.name,
   source_type = excluded.source_type,
   updated_at = excluded.updated_at
 `);
 const insertKw=db.prepare(`
  INSERT INTO competitor_keywords (competitor_id, keyword, position, volume, traffic, ranked_url)
  VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT(competitor_id, keyword) DO UPDATE SET
   position = excluded.position,
   volume = excluded.volume,
   traffic = excluded.traffic,
   ranked_url = excluded.ranked_url
 `);

 db.exec('BEGIN');
 try{
  upsertProfile.run(targetId,origin,host,cleanName,String(sourceType||'csv').slice(0,32),updatedAt);
  const profileRow=db.prepare('SELECT id FROM competitor_profiles WHERE snapshot_id = ? AND host = ?').get(targetId,host);
  const competitorId=Number(profileRow.id);
  db.prepare('DELETE FROM competitor_keywords WHERE competitor_id = ?').run(competitorId);

  let savedRows=0;
  for(const row of (Array.isArray(rows)?rows:[])){
   const kw=String(row?.keyword||'').trim().toLowerCase().slice(0,240);
   if(!kw)continue;
   const pos=row?.position===null||row?.position===undefined?null:Number(row.position);
   insertKw.run(
    competitorId,
    kw,
    Number.isFinite(pos)?pos:null,
    Math.max(0,Math.round(Number(row?.volume||0))),
    Math.max(0,Math.round(Number(row?.traffic||0))),
    String(row?.rankedUrl||row?.url||'').slice(0,2048)
   );
   savedRows+=1;
  }
  db.exec('COMMIT');
  return {snapshotId:targetId,competitorId,host,savedRows};
 }catch(err){
  db.exec('ROLLBACK');
  throw err;
 }
}

export function deleteCompetitorProfile(db,competitorId){
 const numericId=Number(competitorId);
 const existing=db.prepare('SELECT id, snapshot_id FROM competitor_profiles WHERE id = ?').get(numericId);
 if(!existing)return {deleted:false,id:numericId,snapshotId:null};
 const res=db.prepare('DELETE FROM competitor_profiles WHERE id = ?').run(numericId);
 return {deleted:res.changes>0,id:numericId,snapshotId:Number(existing.snapshot_id)};
}

function loadHostTechnicalMetrics(db,host,preferredSnapshotId=null){
 let snap=null;
 if(preferredSnapshotId){
  snap=db.prepare('SELECT id, origin, crawled_pages FROM snapshots WHERE id = ?').get(Number(preferredSnapshotId));
 }
 if(!snap&&host){
  const candidates=db.prepare('SELECT id, origin, crawled_pages FROM snapshots ORDER BY id DESC LIMIT 100').all();
  snap=candidates.find(s=>normalizeTargetHost(s.origin)===host)||null;
 }
 if(!snap){
  return {
   hasCrawl:false,
   snapshotId:null,
   healthScore:null,
   geoScore:null,
   crawledPages:0,
   indexableShare:null,
   avgWordCount:0,
   referringDomains:0
  };
 }
 const id=Number(snap.id);
 const ov=getSnapshotOverview(db,id);
 const wordRow=db.prepare('SELECT COALESCE(AVG(word_count), 0) AS avg_wc FROM url_nodes WHERE snapshot_id = ?').get(id);
 const blRow=db.prepare(`
  SELECT COUNT(DISTINCT CASE WHEN source_domain != '' AND source_domain != 'external-gsc-text' THEN source_domain END) AS ref_domains
  FROM backlink_edges
  WHERE snapshot_id = ?
 `).get(id);
 const crawledPages=Number(ov?.slices?.totalPages||snap.crawled_pages||0);
 const nonIndexable=Number(ov?.slices?.nonIndexableCount||0);
 const indexableShare=crawledPages>0?Math.round(((crawledPages-nonIndexable)/crawledPages)*100):null;
 return {
  hasCrawl:true,
  snapshotId:id,
  healthScore:ov?.scores?.overall??null,
  geoScore:ov?.scores?.geo??null,
  crawledPages,
  indexableShare,
  avgWordCount:Math.round(Number(wordRow?.avg_wc||0)),
  referringDomains:Number(blRow?.ref_domains||0)
 };
}

export function getSnapshotCompetitorGapReport(db,snapshotId=null){
 const snap=snapshotId
  ?db.prepare('SELECT id, origin, start_url, crawled_pages FROM snapshots WHERE id = ?').get(Number(snapshotId))
  :db.prepare('SELECT id, origin, start_url, crawled_pages FROM snapshots ORDER BY id DESC LIMIT 1').get();
 if(!snap){
  return {snapshotId:null,origin:'',hasCompetitors:false,competitors:[],report:null};
 }
 const targetId=Number(snap.id);
 const ourOrigin=snap.origin||(snap.start_url?new URL(snap.start_url).origin:'');
 const ourHost=normalizeTargetHost(ourOrigin);
 const ourMetrics=loadHostTechnicalMetrics(db,ourHost,targetId);

 const ourKwMap=new Map();
 const mergeOurKw=(kw,pos,volume,traffic,url)=>{
  const cleanKw=String(kw||'').trim().toLowerCase();
  const numPos=Number(pos);
  if(!cleanKw||!Number.isFinite(numPos)||numPos<=0)return;
  const roundedPos=Math.round(numPos*10)/10;
  const vol=Math.max(0,Math.round(Number(volume||0)));
  const tr=Math.max(0,Math.round(Number(traffic||0)));
  const cleanUrl=String(url||'').trim();
  const prev=ourKwMap.get(cleanKw);
  if(!prev){
   ourKwMap.set(cleanKw,{keyword:cleanKw,position:roundedPos,volume:vol,traffic:tr,url:cleanUrl});
  }else{
   if(roundedPos<prev.position){
    prev.position=roundedPos;
    if(cleanUrl)prev.url=cleanUrl;
   }
   prev.volume=Math.max(prev.volume,vol);
   prev.traffic=Math.max(prev.traffic,tr);
  }
 };

 const rankProjects=listRankProjects(db);
 for(const rp of rankProjects){
  if((rp.targetHost||normalizeTargetHost(rp.origin))!==ourHost)continue;
  const rep=getRankProjectReport(db,rp.id,{days:90});
  for(const k of (rep?.keywords||[])){
   mergeOurKw(k.keyword,(k.currentPosition??k.position),k.impressions,k.clicks,k.rankedUrl);
  }
 }

 const queryRows=db.prepare(`
  SELECT query, MIN(position) AS best_pos, MAX(impressions) AS max_impr, MAX(clicks) AS max_clicks, raw_url
  FROM query_traffic
  WHERE snapshot_id = ? AND position > 0
  GROUP BY LOWER(query)
 `).all(targetId);
 for(const qr of queryRows){
  mergeOurKw(qr.query,qr.best_pos,qr.max_impr,qr.max_clicks,qr.raw_url);
 }

 const profiles=db.prepare('SELECT * FROM competitor_profiles WHERE snapshot_id = ? ORDER BY id ASC').all(targetId);
 const kwStmt=db.prepare('SELECT keyword, position, volume, traffic, ranked_url FROM competitor_keywords WHERE competitor_id = ?');
 const competitors=profiles.map(p=>{
  const rows=kwStmt.all(Number(p.id));
  const metrics=loadHostTechnicalMetrics(db,p.host,null);
  return {
   id:Number(p.id),
   origin:p.origin,
   host:p.host,
   name:p.name||p.host,
   sourceType:p.source_type||'csv',
   updatedAt:p.updated_at,
   metrics,
   keywords:rows.map(r=>({
    keyword:r.keyword,
    position:r.position,
    volume:Number(r.volume||0),
    traffic:Number(r.traffic||0),
    rankedUrl:r.ranked_url||''
   }))
  };
 });

 const report=buildCompetitorGapReport({
  ourOrigin,
  ourMetrics,
  ourKeywords:[...ourKwMap.values()],
  competitors
 });

 return {
  snapshotId:targetId,
  origin:ourOrigin,
  hasCompetitors:competitors.length>0,
  competitors:competitors.map(c=>({
   id:c.id,
   origin:c.origin,
   host:c.host,
   name:c.name,
   keywordCount:c.keywords.length,
   hasCrawl:c.metrics.hasCrawl,
   healthScore:c.metrics.healthScore,
   updatedAt:c.updatedAt
  })),
  report
 };
}

export function getWatchDigestSummary(db,{origin='',runsPerMonitor=15}={}){
 const monitors=listWatchMonitors(db);
 const runsByMonitor=new Map();
 for(const m of monitors){
  runsByMonitor.set(m.id,listWatchRuns(db,m.id,{limit:runsPerMonitor}));
 }
 return buildWatchDigest({monitors,runsByMonitor,originFilter:origin});
}

export function saveSnapshotCwvMetrics(db,snapshotId,rows=[]){
 const snap=snapshotId
  ?db.prepare('SELECT id, origin FROM snapshots WHERE id = ?').get(Number(snapshotId))
  :db.prepare('SELECT id, origin FROM snapshots ORDER BY id DESC LIMIT 1').get();
 if(!snap)throw Error('No crawl snapshot available for Core Web Vitals metrics.');
 const targetId=Number(snap.id);
 const checkedAt=new Date().toISOString();

 const stmt=db.prepare(`
  INSERT INTO cwv_metrics (
   snapshot_id, url, strategy, source, perf_score, lcp_ms, inp_ms, cls, fcp_ms, ttfb_ms, overall_status, checked_at
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(snapshot_id, url, strategy) DO UPDATE SET
   source = excluded.source,
   perf_score = COALESCE(excluded.perf_score, cwv_metrics.perf_score),
   lcp_ms = COALESCE(excluded.lcp_ms, cwv_metrics.lcp_ms),
   inp_ms = COALESCE(excluded.inp_ms, cwv_metrics.inp_ms),
   cls = COALESCE(excluded.cls, cwv_metrics.cls),
   fcp_ms = COALESCE(excluded.fcp_ms, cwv_metrics.fcp_ms),
   ttfb_ms = COALESCE(excluded.ttfb_ms, cwv_metrics.ttfb_ms),
   overall_status = excluded.overall_status,
   checked_at = excluded.checked_at
 `);

 db.exec('BEGIN');
 try{
  let savedRows=0;
  for(const r of (Array.isArray(rows)?rows:[])){
   const url=String(r?.url||'').trim().slice(0,2048);
   if(!url)continue;
   const strat=r?.strategy==='desktop'?'desktop':'mobile';
   stmt.run(
    targetId,
    url,
    strat,
    String(r?.source||'csv').slice(0,32),
    r?.perfScore===null||r?.perfScore===undefined?null:Number(r.perfScore),
    r?.lcpMs===null||r?.lcpMs===undefined?null:Number(r.lcpMs),
    r?.inpMs===null||r?.inpMs===undefined?null:Number(r.inpMs),
    r?.cls===null||r?.cls===undefined?null:Number(r.cls),
    r?.fcpMs===null||r?.fcpMs===undefined?null:Number(r.fcpMs),
    r?.ttfbMs===null||r?.ttfbMs===undefined?null:Number(r.ttfbMs),
    String(r?.overallStatus||'UNKNOWN').slice(0,32),
    checkedAt
   );
   savedRows+=1;
  }
  db.exec('COMMIT');
  return {snapshotId:targetId,savedRows,checkedAt};
 }catch(err){
  db.exec('ROLLBACK');
  throw err;
 }
}

export function getSnapshotCwvDashboard(db,snapshotId=null){
 const snap=snapshotId
  ?db.prepare('SELECT id, origin, start_url, crawled_pages FROM snapshots WHERE id = ?').get(Number(snapshotId))
  :db.prepare('SELECT id, origin, start_url, crawled_pages FROM snapshots ORDER BY id DESC LIMIT 1').get();
 if(!snap){
  return {snapshotId:null,origin:'',hasCwv:false,lastCheckedAt:null,report:null};
 }
 const targetId=Number(snap.id);
 const origin=snap.origin||(snap.start_url?new URL(snap.start_url).origin:'');
 const records=db.prepare('SELECT * FROM cwv_metrics WHERE snapshot_id = ? ORDER BY id ASC').all(targetId);
 const nodes=db.prepare('SELECT url, final_url, status, canonical, robots_meta, x_robots_tag, ttfb_ms FROM url_nodes WHERE snapshot_id = ?').all(targetId);
 let lastCheckedAt=null;
 for(const rec of records){
  if(rec.checked_at&&(!lastCheckedAt||rec.checked_at>lastCheckedAt))lastCheckedAt=rec.checked_at;
 }
 const report=buildCwvDashboardReport({origin,records,crawlNodes:nodes});
 return {
  snapshotId:targetId,
  origin,
  hasCwv:records.length>0,
  lastCheckedAt,
  report
 };
}

export function seedDemoWorkspace(db){
 const demoOrigin='https://saas-docs-demo.example';
 const rivalOrigin='https://rival-seo-suite.example';
 const now=Date.now();
 const dayIso=offsetDays=>new Date(now-offsetDays*86400000).toISOString().slice(0,10);

 const basePages=[
  {url:`${demoOrigin}/`,status:200,depth:0,ttfbMs:140,wordCount:980,title:'CloudDocs — Developer Platform & API Docs',h1:'Developer Documentation Platform',description:'Technical guides, SDK references, and SEO architecture.',internalLinks:[{url:`${demoOrigin}/docs`,anchor:'Documentation'},{url:`${demoOrigin}/guides/technical-seo`,anchor:'Technical SEO Guide'},{url:`${demoOrigin}/tools/audit`,anchor:'Audit Tool'}]},
  {url:`${demoOrigin}/docs`,status:200,depth:1,ttfbMs:180,wordCount:1420,title:'API & SDK Documentation | CloudDocs',h1:'API & SDK Reference',description:'REST and GraphQL endpoint documentation.',internalLinks:[{url:`${demoOrigin}/`,anchor:'Home'},{url:`${demoOrigin}/guides/technical-seo`,anchor:'SEO Checklist'}]},
  {url:`${demoOrigin}/guides/technical-seo`,status:200,depth:1,ttfbMs:210,wordCount:2150,title:'Technical SEO Checklist for SaaS Docs',h1:'Technical SEO Checklist',description:'Structured data, sitemaps, Core Web Vitals, and llms.txt.',internalLinks:[{url:`${demoOrigin}/`,anchor:'Home'},{url:`${demoOrigin}/tools/audit`,anchor:'Run SEO Check'}]},
  {url:`${demoOrigin}/tools/audit`,status:200,depth:1,ttfbMs:240,wordCount:1320,title:'Free Technical SEO & GEO Checker',h1:'Technical SEO & GEO Audit Tool',description:'Inspect status codes, canonicals, and AI crawler policies.',internalLinks:[{url:`${demoOrigin}/docs`,anchor:'Read Docs'}]},
  {url:`${demoOrigin}/blog/2025-release`,status:301,finalUrl:`${demoOrigin}/docs`,redirectTarget:`${demoOrigin}/docs`,depth:2,ttfbMs:310,wordCount:0,title:'',h1:''},
  {url:`${demoOrigin}/old-legacy-pricing`,status:404,depth:2,ttfbMs:190,wordCount:45,title:'404 Not Found',h1:''}
 ];

 const demoLinks=[
  {sourceUrl:`${demoOrigin}/`,targetUrl:`${demoOrigin}/docs`,anchor:'Documentation',isInternal:true},
  {sourceUrl:`${demoOrigin}/`,targetUrl:`${demoOrigin}/guides/technical-seo`,anchor:'Technical SEO Guide',isInternal:true},
  {sourceUrl:`${demoOrigin}/`,targetUrl:`${demoOrigin}/tools/audit`,anchor:'Audit Tool',isInternal:true},
  {sourceUrl:`${demoOrigin}/docs`,targetUrl:`${demoOrigin}/`,anchor:'Home',isInternal:true},
  {sourceUrl:`${demoOrigin}/docs`,targetUrl:`${demoOrigin}/guides/technical-seo`,anchor:'SEO Checklist',isInternal:true},
  {sourceUrl:`${demoOrigin}/guides/technical-seo`,targetUrl:`${demoOrigin}/tools/audit`,anchor:'Run SEO Check',isInternal:true}
 ];

 const equityNodes=[
  {url:`${demoOrigin}/`,pageRank:0.342,cheiRank:0.291,clickDepth:0,inDegree:1,outDegree:3},
  {url:`${demoOrigin}/docs`,pageRank:0.248,cheiRank:0.184,clickDepth:1,inDegree:1,outDegree:2},
  {url:`${demoOrigin}/guides/technical-seo`,pageRank:0.211,cheiRank:0.195,clickDepth:1,inDegree:2,outDegree:2},
  {url:`${demoOrigin}/tools/audit`,pageRank:0.145,cheiRank:0.112,clickDepth:1,inDegree:2,outDegree:1},
  {url:`${demoOrigin}/blog/2025-release`,pageRank:0.032,cheiRank:0.015,clickDepth:2,inDegree:0,outDegree:0},
  {url:`${demoOrigin}/old-legacy-pricing`,pageRank:0.022,cheiRank:0.01,clickDepth:2,inDegree:0,outDegree:0}
 ];

 const geoAudit={
  llmsTxt:{present:true,valid:true,linkCount:16},
  schema:{hasJsonLd:true,entities:4},
  aiCrawler:{
   visibleWordsNoJs:920,
   bots:[
    {agent:'OAI-SearchBot',role:'search',status:'allowed',matchedRule:'Allow: /'},
    {agent:'PerplexityBot',role:'search',status:'allowed',matchedRule:'Allow: /'},
    {agent:'ClaudeBot',role:'search',status:'allowed',matchedRule:'Allow: /'},
    {agent:'GPTBot',role:'training',status:'blocked',matchedRule:'Disallow: /'}
   ]
  }
 };

 saveCrawlSnapshot(db,{
  summary:{origin:rivalOrigin,startUrl:`${rivalOrigin}/`,crawledPages:3,errors:2,warnings:1},
  audit:{scores:{overall:78,technical:74,geo:69},topIssues:[]},
  profile:{avgTtfbMs:390,findings:[
   {code:'HTTP_404',severity:'error',url:`${rivalOrigin}/deprecated-cli`,message:'Target URL returned 404.'}
  ]},
  pages:[
   {url:`${rivalOrigin}/`,status:200,depth:0,ttfbMs:340,wordCount:680,title:'Rival SEO Suite',h1:'Rival SEO Suite',description:'SEO analytics suite.'},
   {url:`${rivalOrigin}/audit`,status:200,depth:1,ttfbMs:410,wordCount:1040,title:'Technical Audit',h1:'Technical Audit',description:'Run crawl checks.'},
   {url:`${rivalOrigin}/deprecated-cli`,status:404,depth:1,ttfbMs:420,wordCount:30,title:'404',h1:''}
  ],
  edges:[]
 },null,{createdAt:new Date(now-3600000).toISOString()});

 saveCrawlSnapshot(db,{
  summary:{origin:demoOrigin,startUrl:`${demoOrigin}/`,crawledPages:5,errors:2,warnings:2},
  audit:{scores:{overall:84,technical:81,geo:88},geo:geoAudit,linkEquity:{orphanCount:2,deadEndCount:2,maxClickDepth:2,topPages:equityNodes.slice(0,4)},topIssues:[]},
  profile:{avgTtfbMs:265,findings:[
   {code:'HTTP_404',severity:'error',url:`${demoOrigin}/old-legacy-pricing`,message:'Legacy pricing URL returns HTTP 404.'},
   {code:'MISSING_DESCRIPTION',severity:'warning',url:`${demoOrigin}/tools/audit`,message:'Meta description missing.'}
  ]},
  pages:basePages.slice(0,5),
  edges:demoLinks
 },{nodes:equityNodes},{createdAt:new Date(now-7*86400000).toISOString()});

 const latestDemo=saveCrawlSnapshot(db,{
  summary:{origin:demoOrigin,startUrl:`${demoOrigin}/`,crawledPages:6,errors:1,warnings:1},
  audit:{scores:{overall:93,technical:90,geo:97},geo:geoAudit,linkEquity:{orphanCount:1,deadEndCount:1,maxClickDepth:2,topPages:equityNodes.slice(0,4)},topIssues:[]},
  profile:{avgTtfbMs:212,findings:[
   {code:'HTTP_404',severity:'error',url:`${demoOrigin}/old-legacy-pricing`,message:'Broken inbound backlink target returns HTTP 404.'},
   {code:'REDIRECT_URL',severity:'warning',url:`${demoOrigin}/blog/2025-release`,message:'Permanent 301 redirect in crawl inventory.'}
  ]},
  pages:basePages,
  edges:demoLinks
 },{nodes:equityNodes},{createdAt:new Date(now).toISOString()});

 const snapshotId=latestDemo.snapshotId;

 saveSnapshotTraffic(db,snapshotId,{
  origin:demoOrigin,
  source:'demo-gsc+ga4',
  gscPages:[
   {url:`${demoOrigin}/`,clicks:148,impressions:4200,ctr:0.0352,position:4.1},
   {url:`${demoOrigin}/guides/technical-seo`,clicks:212,impressions:6850,ctr:0.0309,position:3.4},
   {url:`${demoOrigin}/tools/audit`,clicks:119,impressions:3100,ctr:0.0384,position:5.2},
   {url:`${demoOrigin}/docs`,clicks:76,impressions:2450,ctr:0.031,position:7.8}
  ],
  ga4Pages:[
   {url:`${demoOrigin}/`,sessions:410,engagedSessions:315,conversions:19,bounceRate:0.23,views:590},
   {url:`${demoOrigin}/guides/technical-seo`,sessions:540,engagedSessions:442,conversions:28,bounceRate:0.18,views:710},
   {url:`${demoOrigin}/tools/audit`,sessions:380,engagedSessions:310,conversions:34,bounceRate:0.17,views:490}
  ],
  gscQueries:[
   {query:'technical seo checklist',url:`${demoOrigin}/guides/technical-seo`,clicks:94,impressions:2600,ctr:0.036,position:3.1},
   {query:'free technical seo checker',url:`${demoOrigin}/tools/audit`,clicks:78,impressions:1950,ctr:0.04,position:4.6},
   {query:'llms txt validator',url:`${demoOrigin}/tools/audit`,clicks:34,impressions:1120,ctr:0.03,position:6.8},
   {query:'core web vitals guide',url:`${demoOrigin}/guides/technical-seo`,clicks:22,impressions:1840,ctr:0.012,position:12.4}
  ]
 });

 const rp=createRankProject(db,{name:'CloudDocs Demo',origin:demoOrigin,locale:'en',country:'us'});
 const rankSeedDefs=[
  {kw:'technical seo checklist',url:`${demoOrigin}/guides/technical-seo`,start:9,end:2,impr:2600,clicks:94},
  {kw:'free technical seo checker',url:`${demoOrigin}/tools/audit`,start:11,end:4,impr:1950,clicks:78},
  {kw:'llms txt validator',url:`${demoOrigin}/tools/audit`,start:16,end:6,impr:1120,clicks:34},
  {kw:'orphan pages finder',url:`${demoOrigin}/docs`,start:19,end:12,impr:890,clicks:16},
  {kw:'core web vitals guide',url:`${demoOrigin}/guides/technical-seo`,start:24,end:13,impr:1840,clicks:22},
  {kw:'sitemap indexnow checker',url:`${demoOrigin}/docs`,start:14,end:17,impr:640,clicks:9}
 ];
 upsertRankKeywords(db,rp.id,rankSeedDefs.map(d=>({keyword:d.kw,targetUrl:d.url})));
 const rankEntries=[];
 for(let d=9;d>=0;d-=1){
  const checkDate=dayIso(d);
  const progress=(9-d)/9;
  for(const item of rankSeedDefs){
   const pos=Math.round((item.start+(item.end-item.start)*progress)*10)/10;
   const factor=0.65+0.35*progress;
   rankEntries.push({
    keyword:item.kw,
    checkDate,
    position:pos,
    rankedUrl:item.url,
    clicks:Math.round(item.clicks*factor),
    impressions:Math.round(item.impr*factor),
    ctr:Math.round((item.clicks/Math.max(1,item.impr))*1000)/1000,
    source:'gsc'
   });
  }
 }
 saveRankSnapshots(db,rp.id,rankEntries);

 saveSnapshotBacklinks(db,snapshotId,[
  {sourceUrl:'https://webdev-digest.example/tools',sourceDomain:'webdev-digest.example',targetUrl:`${demoOrigin}/`,targetKey:'saas-docs-demo.example/',anchor:'CloudDocs',rel:'dofollow',domainRating:78,linkCount:2},
  {sourceUrl:'https://js-weekly.example/issue-420',sourceDomain:'js-weekly.example',targetUrl:`${demoOrigin}/tools/audit`,targetKey:'saas-docs-demo.example/tools/audit',anchor:'technical seo checker',rel:'dofollow',domainRating:72,linkCount:1},
  {sourceUrl:'https://frontend-notes.example/checklists',sourceDomain:'frontend-notes.example',targetUrl:`${demoOrigin}/old-legacy-pricing`,targetKey:'saas-docs-demo.example/old-legacy-pricing',anchor:'read more',rel:'dofollow',domainRating:64,linkCount:1},
  {sourceUrl:'https://api-craft.example/seo-docs',sourceDomain:'api-craft.example',targetUrl:`${demoOrigin}/blog/2025-release`,targetKey:'saas-docs-demo.example/blog/2025-release',anchor:'release guide',rel:'nofollow',domainRating:55,linkCount:1},
  {sourceUrl:'https://dev-forum.example/threads/88',sourceDomain:'dev-forum.example',targetUrl:`${demoOrigin}/guides/technical-seo`,targetKey:'saas-docs-demo.example/guides/technical-seo',anchor:`${demoOrigin}/guides/technical-seo`,rel:'ugc',domainRating:49,linkCount:1}
 ]);

 saveCompetitorKeywords(db,snapshotId,{
  competitorOrigin:rivalOrigin,
  competitorName:'Rival SEO Suite',
  rows:[
   {keyword:'schema json ld validator',position:2,volume:3200,traffic:740,rankedUrl:`${rivalOrigin}/schema`},
   {keyword:'technical seo checklist',position:5,volume:2600,traffic:210,rankedUrl:`${rivalOrigin}/audit`},
   {keyword:'broken link checker online',position:3,volume:4800,traffic:690,rankedUrl:`${rivalOrigin}/broken-links`},
   {keyword:'core web vitals guide',position:6,volume:1840,traffic:190,rankedUrl:`${rivalOrigin}/cwv`}
  ]
 });
 saveCompetitorKeywords(db,snapshotId,{
  competitorOrigin:'https://growth-rank-lab.example',
  competitorName:'Growth Rank Lab',
  rows:[
   {keyword:'schema json ld validator',position:4,volume:3200,traffic:410,rankedUrl:'https://growth-rank-lab.example/schema'},
   {keyword:'broken link checker online',position:4,volume:4800,traffic:520,rankedUrl:'https://growth-rank-lab.example/links'},
   {keyword:'free technical seo checker',position:9,volume:1950,traffic:95,rankedUrl:'https://growth-rank-lab.example/checker'}
  ]
 });

 saveSnapshotCwvMetrics(db,snapshotId,[
  {url:`${demoOrigin}/`,strategy:'mobile',source:'demo-crux',perfScore:95,lcpMs:1780,inpMs:110,cls:0.02,fcpMs:920,ttfbMs:140,overallStatus:'GOOD'},
  {url:`${demoOrigin}/docs`,strategy:'mobile',source:'demo-crux',perfScore:91,lcpMs:2190,inpMs:145,cls:0.05,fcpMs:1100,ttfbMs:180,overallStatus:'GOOD'},
  {url:`${demoOrigin}/guides/technical-seo`,strategy:'mobile',source:'demo-crux',perfScore:76,lcpMs:3180,inpMs:230,cls:0.14,fcpMs:1520,ttfbMs:210,overallStatus:'NEEDS_IMPROVEMENT'},
  {url:`${demoOrigin}/old-legacy-pricing`,strategy:'mobile',source:'demo-crux',perfScore:49,lcpMs:4510,inpMs:390,cls:0.29,fcpMs:2200,ttfbMs:980,overallStatus:'POOR'}
 ]);

 const mon=createWatchMonitor(db,{
  name:'CloudDocs Production Watch',
  origin:demoOrigin,
  routes:['/','/docs','/tools/audit'],
  intervalMinutes:60,
  alertChannel:'discord',
  alertTarget:'https://discord.example/api/webhooks/100000000/demo-webhook',
  enabled:false
 });
 recordWatchRun(db,mon.id,{
  run:{origin:demoOrigin,ok:true,checkedAt:new Date(now-3600000).toISOString(),summary:{checkedRoutes:3,totalRoutes:3,errors:0,warnings:0},results:[{url:`${demoOrigin}/`,status:200}],findings:[]},
  diff:{hasRegressions:false,hasChanges:false,changes:[]},
  alertResult:{sent:false}
 });
 recordWatchRun(db,mon.id,{
  run:{origin:demoOrigin,ok:true,checkedAt:new Date(now-60000).toISOString(),summary:{checkedRoutes:3,totalRoutes:3,errors:0,warnings:1},results:[{url:`${demoOrigin}/tools/audit`,status:200}],findings:[]},
  diff:{hasRegressions:false,hasChanges:true,changes:[{type:'TITLE_CHANGED',severity:'warning',url:`${demoOrigin}/tools/audit`,before:'SEO Checker',after:'Free Technical SEO & GEO Checker'}]},
  alertResult:{sent:true,channel:'discord'}
 });

 const demoDates=[];
 for(let i=27;i>=0;i--){
  demoDates.push(new Date(now-(i+2)*86400000).toISOString().slice(0,10));
 }
 const buildDemoSeries=(baseClk,baseImp,posStart,spikeIdx)=>demoDates.map((d,i)=>{
  const wave=Math.round(Math.sin(i*0.6)*baseImp*0.22);
  const spike=i===spikeIdx?Math.round(baseImp*0.95):0;
  const imp=Math.max(10,baseImp+Math.round(i*baseImp*0.04)+wave+spike);
  const clk=Math.max(1,Math.round(baseClk+Math.round(i*baseClk*0.05)+(i===spikeIdx?baseClk*1.6:0)+Math.cos(i*0.5)*baseClk*0.2));
  return {date:d,clicks:clk,impressions:imp,ctr:Number((clk/imp).toFixed(4)),position:Number(Math.max(2.1,posStart-i*0.18).toFixed(1))};
 });
 const demoSpecs=[
  {siteUrl:`sc-domain:clouddocs.example`,name:'clouddocs.example',series:buildDemoSeries(18,420,16.5,21)},
  {siteUrl:`sc-domain:devstack-hq.example`,name:'devstack-hq.example',series:buildDemoSeries(9,260,24.2,17)},
  {siteUrl:`https://tools.clouddocs.example/`,name:'tools.clouddocs.example',series:buildDemoSeries(6,185,29.8,24)}
 ];
 const demoProjects=demoSpecs.map(spSpec=>{
  let tClk=0;let tImp=0;let wPos=0;
  for(const pt of spSpec.series){tClk+=pt.clicks;tImp+=pt.impressions;wPos+=pt.position*pt.impressions;}
  const mid=Math.floor(spSpec.series.length/2);
  let c1=0,c2=0,i1=0,i2=0;
  spSpec.series.forEach((pt,i)=>{if(i<mid){c1+=pt.clicks;i1+=pt.impressions;}else{c2+=pt.clicks;i2+=pt.impressions;}});
  return {
   siteUrl:spSpec.siteUrl,
   name:spSpec.name,
   permissionLevel:'siteOwner',
   totalClicks:tClk,
   totalImpressions:tImp,
   avgCtr:tImp>0?Number(((tClk/tImp)*100).toFixed(2)):0,
   avgPosition:tImp>0?Number((wPos/tImp).toFixed(1)):0,
   clicksDeltaPct:c1>0?Number((((c2-c1)/c1)*100).toFixed(1)):null,
   impressionsDeltaPct:i1>0?Number((((i2-i1)/i1)*100).toFixed(1)):null,
   series:spSpec.series,
   error:null
  };
 });
 saveGscInsightsSnapshot(db,'web|all|28|',{
  startDate:demoDates[0],
  endDate:demoDates[demoDates.length-1],
  days:28,
  searchType:'web',
  device:'all',
  country:'',
  totalProperties:3,
  syncedProperties:3,
  isDemo:true,
  projects:demoProjects
 });

 const demoDonors=[
  {
   ok:true,
   url:'https://engineering-weekly.example/seo-guide',
   domain:'engineering-weekly.example',
   targetNiche:'technical seo',
   checkedAt:new Date(now-180000).toISOString(),
   verdict:'BUY',
   score:91,
   pbnRiskLevel:'LOW',
   verdictSummary:'Safe editorial donor candidate (91/100, LOW PBN risk): clean outbound neighborhood and trustworthy signals.',
   metrics:{httpStatus:200,ttfbMs:140,wordCount:1420,externalDofollowDomains:3,externalNofollowDomains:1,externalRatio:0.18,waybackYears:6,waybackContinuityPct:84,domainAgeDays:2190,openPageRank:6.1},
   redFlags:[],
   greenFlags:[
    {code:'CLEAN_ARCHIVE_HISTORY',bonus:8,message:'Consistent 6-year Wayback history (2020-2026, 84% continuity).'},
    {code:'REAL_BUSINESS_INFRA',bonus:6,message:'Active mail/DMARC DNS records + HSTS indicate real operating business infrastructure.'},
    {code:'REAL_EDITORIAL_TRUST',bonus:6,message:'Trust pages (about, contact, privacy) + Organization/Person JSON-LD schema present.'}
   ],
   buyerChecklist:[
    'Verify in Google Search ("site:engineering-weekly.example") that target article URLs actually index within days.',
    'Confirm placement is a permanent dofollow contextual link inside the main article body.',
    'Require live URL delivery proof before releasing escrow payment.'
   ]
  },
  {
   ok:true,
   url:'https://startup-digest.example/guest-articles',
   domain:'startup-digest.example',
   targetNiche:'saas',
   checkedAt:new Date(now-120000).toISOString(),
   verdict:'CAUTION',
   score:58,
   pbnRiskLevel:'MEDIUM',
   verdictSummary:'Proceed only with strict manual review (58/100, MEDIUM PBN risk): 2 caution signal(s) found.',
   metrics:{httpStatus:200,ttfbMs:290,wordCount:510,externalDofollowDomains:11,externalNofollowDomains:4,externalRatio:0.42,waybackYears:3,waybackContinuityPct:52,domainAgeDays:840,openPageRank:3.4},
   redFlags:[
    {code:'DONOR_LINK_FARM_FOOTPRINT',severity:'warning',penalty:22,message:'Detected overt paid-link / guest-post selling footprints (write for us, guest post).'}
   ],
   greenFlags:[
    {code:'REAL_BUSINESS_INFRA',bonus:6,message:'Active mail/DMARC DNS records + HSTS indicate real operating business infrastructure.'}
   ],
   buyerChecklist:[
    'Verify in Google Search ("site:startup-digest.example") that target article URLs actually index within days.',
    'Negotiate removal of Sponsored tag and inspect recent outbound anchor diversity.'
   ]
  },
  {
   ok:false,
   url:'https://mega-guest-deals.example/best-tools',
   domain:'mega-guest-deals.example',
   targetNiche:'technical seo',
   checkedAt:new Date(now-60000).toISOString(),
   verdict:'AVOID',
   score:12,
   pbnRiskLevel:'HIGH',
   verdictSummary:'Do NOT buy links here (12/100, HIGH PBN risk): detected critical DONOR_TOXIC_OUTBOUND risks.',
   metrics:{httpStatus:200,ttfbMs:640,wordCount:290,externalDofollowDomains:28,externalNofollowDomains:0,externalRatio:0.86,waybackYears:4,waybackContinuityPct:15,domainAgeDays:110,openPageRank:1.2},
   redFlags:[
    {code:'DONOR_TOXIC_OUTBOUND',severity:'error',penalty:35,message:'Detected high-risk grey-hat/toxic anchor or nav footprints: casino, slots, cbd.'},
    {code:'DONOR_WAYBACK_TOPIC_PIVOT',severity:'warning',penalty:25,message:'Low Wayback section continuity (15%) across 2019-2026 indicates PBN topic repurposing.'},
    {code:'DONOR_EXPIRED_DROP_GAP',severity:'warning',penalty:22,message:'Wayback Machine shows a 4-year archive gap (likely expired/dropped domain rebuild).'},
    {code:'DONOR_LINK_FARM_FOOTPRINT',severity:'warning',penalty:22,message:'Detected overt paid-link / guest-post selling footprints (write for us, buy backlinks).'},
    {code:'DONOR_NO_BUSINESS_EMAIL_DNS',severity:'warning',penalty:12,message:'Zero MX, SPF, and DMARC records — common fingerprint of throwaway PBN hosting.'}
   ],
   greenFlags:[],
   buyerChecklist:[
    'Do not purchase placements on repurposed PBN/link-farm domains linking to casino/CBD neighborhoods.'
   ]
  }
 ];
 for(const d of demoDonors)saveDonorVetResult(db,d);

 return {
  ok:true,
  snapshotId,
  origin:demoOrigin,
  rankProjectId:rp.id,
  monitorId:mon.id,
  seededModules:['crawl','traffic','ranks','backlinks','competitors','cwv','watch','gsc_insights','donor_vetting']
 };
}

export function saveWorkspaceIntegration(db,provider,configObj){
 if(!INTEL_PROVIDER_IDS.includes(provider))throw Error(`Unsupported integration provider "${provider}".`);
 const clean=provider==='dataforseo'
  ?{login:String(configObj?.login||'').trim(),password:String(configObj?.password||'').trim()}
  :{apiKey:String(configObj?.apiKey||'').trim()};
 const updatedAt=new Date().toISOString();
 db.prepare('INSERT OR REPLACE INTO workspace_integrations (provider, config_json, updated_at) VALUES (?, ?, ?)')
  .run(provider,JSON.stringify(clean),updatedAt);
 return {provider,updatedAt};
}

export function deleteWorkspaceIntegration(db,provider){
 if(!INTEL_PROVIDER_IDS.includes(provider))return {deleted:false};
 const info=db.prepare('DELETE FROM workspace_integrations WHERE provider = ?').run(provider);
 return {deleted:Number(info?.changes||0)>0};
}

export function getWorkspaceIntegrationRaw(db,provider){
 if(!INTEL_PROVIDER_IDS.includes(provider))return null;
 const row=db.prepare('SELECT config_json, updated_at FROM workspace_integrations WHERE provider = ?').get(provider);
 if(!row)return null;
 try{
  const parsed=JSON.parse(row.config_json);
  return parsed&&typeof parsed==='object'?{...parsed,updatedAt:row.updated_at}:null;
 }catch{
  return null;
 }
}

export function getAllWorkspaceIntegrationsRaw(db){
 const rows=db.prepare('SELECT provider, config_json, updated_at FROM workspace_integrations').all();
 const map={};
 for(const r of rows){
  if(!INTEL_PROVIDER_IDS.includes(r.provider))continue;
  try{
   const parsed=JSON.parse(r.config_json);
   if(parsed&&typeof parsed==='object')map[r.provider]={...parsed,updatedAt:r.updated_at};
  }catch{}
 }
 return map;
}

function readEnvCredentialsMap(env=process.env){
 const out={};
 const src=env&&typeof env==='object'?env:{};
 const opr=String(src.OPENPAGERANK_API_KEY||'').trim();
 if(opr)out.openpagerank={apiKey:opr};
 const serper=String(src.SERPER_API_KEY||'').trim();
 if(serper)out.serper={apiKey:serper};
 const brave=String(src.BRAVE_API_KEY||'').trim();
 if(brave)out.brave={apiKey:brave};
 const dfsLogin=String(src.DATAFORSEO_LOGIN||'').trim();
 const dfsPassword=String(src.DATAFORSEO_PASSWORD||'').trim();
 if(dfsLogin&&dfsPassword)out.dataforseo={login:dfsLogin,password:dfsPassword};
 const psi=String(src.GOOGLE_PSI_API_KEY||src.PAGESPEED_API_KEY||'').trim();
 if(psi)out.psi={apiKey:psi};
 return out;
}

export function resolveManagedCredentials(db,overrides={},env=process.env){
 const vaultMap=db?getAllWorkspaceIntegrationsRaw(db):{};
 const envMap=readEnvCredentialsMap(env);
 const ov=overrides&&typeof overrides==='object'?overrides:{};
 const merged={};
 for(const id of INTEL_PROVIDER_IDS){
  if(id==='dataforseo'){
   const o=ov.dataforseo;
   const v=vaultMap.dataforseo;
   const e=envMap.dataforseo;
   if(o?.login&&o?.password)merged.dataforseo={login:String(o.login).trim(),password:String(o.password).trim()};
   else if(v?.login&&v?.password)merged.dataforseo={login:v.login,password:v.password};
   else if(e?.login&&e?.password)merged.dataforseo={login:e.login,password:e.password};
  }else{
   const o=ov[id];
   const v=vaultMap[id];
   const e=envMap[id];
   if(o?.apiKey)merged[id]={apiKey:String(o.apiKey).trim()};
   else if(v?.apiKey)merged[id]={apiKey:v.apiKey};
   else if(e?.apiKey)merged[id]={apiKey:e.apiKey};
  }
 }
 return merged;
}

export function listWorkspaceIntegrationsMasked(db,env=process.env){
 const rawMap=getAllWorkspaceIntegrationsRaw(db);
 const envMap=readEnvCredentialsMap(env);
 const providers=BYOK_PROVIDER_CATALOG.map(meta=>{
  const stored=rawMap[meta.id]||null;
  const fromEnv=envMap[meta.id]||null;
  let configured=false;
  let configuredVia='none';
  let maskedPreview='';
  if(stored){
   if(meta.authType==='basic'){
    configured=Boolean(stored.login&&stored.password);
    if(configured){
     configuredVia='vault';
     maskedPreview=`${maskSecretValue(stored.login)} / ${maskSecretValue(stored.password)}`;
    }
   }else{
    configured=Boolean(stored.apiKey);
    if(configured){
     configuredVia='vault';
     maskedPreview=maskSecretValue(stored.apiKey);
    }
   }
  }
  if(!configured&&fromEnv){
   if(meta.authType==='basic'&&fromEnv.login&&fromEnv.password){
    configured=true;
    configuredVia='env';
    maskedPreview=`${maskSecretValue(fromEnv.login)} / ${maskSecretValue(fromEnv.password)}`;
   }else if(fromEnv.apiKey){
    configured=true;
    configuredVia='env';
    maskedPreview=maskSecretValue(fromEnv.apiKey);
   }
  }
  return {
   ...meta,
   configured,
   configuredVia,
   maskedPreview,
   updatedAt:stored?.updatedAt||null
  };
 });
 return {
  openSources:OPEN_DATA_SOURCES,
  providers
 };
}

export function saveGoogleOAuthConfig(db,{clientId,clientSecret='',scopes}={}){
 const cleanClientId=String(clientId||'').trim();
 if(!cleanClientId)throw Error('Google OAuth clientId is required.');
 const cleanSecret=String(clientSecret||'').trim();
 const cleanScopes=Array.isArray(scopes)&&scopes.length?scopes.map(s=>String(s||'').trim()).filter(Boolean):[];
 const updatedAt=new Date().toISOString();
 db.prepare(`
  INSERT INTO google_oauth_state (id, client_id, client_secret, scopes_json, updated_at)
  VALUES ('default', ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
   client_secret=CASE WHEN excluded.client_secret<>'' THEN excluded.client_secret WHEN excluded.client_id=google_oauth_state.client_id THEN google_oauth_state.client_secret ELSE '' END,
   access_token=CASE WHEN excluded.client_id=google_oauth_state.client_id THEN google_oauth_state.access_token ELSE '' END,
   refresh_token=CASE WHEN excluded.client_id=google_oauth_state.client_id THEN google_oauth_state.refresh_token ELSE '' END,
   scope=CASE WHEN excluded.client_id=google_oauth_state.client_id THEN google_oauth_state.scope ELSE '' END,
   expires_at=CASE WHEN excluded.client_id=google_oauth_state.client_id THEN google_oauth_state.expires_at ELSE '' END,
   client_id=excluded.client_id,
   scopes_json=CASE WHEN excluded.scopes_json<>'[]' THEN excluded.scopes_json ELSE google_oauth_state.scopes_json END,
   updated_at=excluded.updated_at
 `).run(cleanClientId,cleanSecret,JSON.stringify(cleanScopes),updatedAt);
 return getGoogleOAuthStatusMasked(db);
}

export function getGoogleOAuthConfigRaw(db){
 const row=db.prepare('SELECT client_id, client_secret, scopes_json, updated_at FROM google_oauth_state WHERE id = ?').get('default');
 if(!row||!row.client_id)return null;
 let scopes=[];
 try{scopes=JSON.parse(row.scopes_json||'[]');}catch{scopes=[];}
 return {
  clientId:row.client_id,
  clientSecret:row.client_secret||'',
  scopes:Array.isArray(scopes)?scopes:[],
  updatedAt:row.updated_at||''
 };
}

export function saveGoogleOAuthToken(db,{accessToken,refreshToken='',tokenType='Bearer',scope='',expiresAt=''}={}){
 const cleanAccess=String(accessToken||'').trim();
 if(!cleanAccess)throw Error('Google OAuth accessToken is required.');
 const cleanRefresh=String(refreshToken||'').trim();
 const cleanType=String(tokenType||'Bearer').trim()||'Bearer';
 const cleanScope=String(scope||'').trim();
 const cleanExpires=String(expiresAt||'').trim();
 const updatedAt=new Date().toISOString();
 db.prepare(`
  INSERT INTO google_oauth_state (id, access_token, refresh_token, token_type, scope, expires_at, updated_at)
  VALUES ('default', ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
   access_token=excluded.access_token,
   refresh_token=CASE WHEN excluded.refresh_token<>'' THEN excluded.refresh_token ELSE google_oauth_state.refresh_token END,
   token_type=excluded.token_type,
   scope=CASE WHEN excluded.scope<>'' THEN excluded.scope ELSE google_oauth_state.scope END,
   expires_at=excluded.expires_at,
   updated_at=excluded.updated_at
 `).run(cleanAccess,cleanRefresh,cleanType,cleanScope,cleanExpires,updatedAt);
 return getGoogleOAuthStatusMasked(db);
}

export function getGoogleOAuthTokenRaw(db){
 const row=db.prepare('SELECT access_token, refresh_token, token_type, scope, expires_at, updated_at FROM google_oauth_state WHERE id = ?').get('default');
 if(!row||(!row.access_token&&!row.refresh_token))return null;
 return {
  accessToken:row.access_token||'',
  refreshToken:row.refresh_token||'',
  tokenType:row.token_type||'Bearer',
  scope:row.scope||'',
  expiresAt:row.expires_at||'',
  updatedAt:row.updated_at||''
 };
}

export function deleteGoogleOAuthData(db,{keepConfig=false}={}){
 if(keepConfig){
  const updatedAt=new Date().toISOString();
  const info=db.prepare("UPDATE google_oauth_state SET access_token='', refresh_token='', scope='', expires_at='', updated_at=? WHERE id='default'").run(updatedAt);
  return {deleted:Number(info?.changes||0)>0,keptConfig:true};
 }
 const info=db.prepare("DELETE FROM google_oauth_state WHERE id='default'").run();
 return {deleted:Number(info?.changes||0)>0,keptConfig:false};
}

export function getGoogleOAuthStatusMasked(db){
 const row=db.prepare('SELECT client_id, client_secret, scopes_json, access_token, refresh_token, scope, expires_at, updated_at FROM google_oauth_state WHERE id = ?').get('default');
 if(!row){
  return {
   hasConfig:false,
   clientIdMasked:'',
   hasClientSecret:false,
   connected:false,
   scope:'',
   expiresAt:'',
   isExpired:false,
   hasRefreshToken:false,
   updatedAt:null
  };
 }
 const expMs=row.expires_at?Date.parse(row.expires_at):NaN;
 const isExpired=Boolean(row.access_token)&&Number.isFinite(expMs)&&expMs<=Date.now()+30000;
 return {
  hasConfig:Boolean(row.client_id),
  clientIdMasked:row.client_id?maskSecretValue(row.client_id):'',
  hasClientSecret:Boolean(row.client_secret),
  connected:Boolean(row.access_token||row.refresh_token),
  scope:row.scope||'',
  expiresAt:row.expires_at||'',
  isExpired,
  hasRefreshToken:Boolean(row.refresh_token),
  updatedAt:row.updated_at||null
 };
}

export function saveGscInsightsSnapshot(db,filterKey,payload){
 const updatedAt=new Date().toISOString();
 const cleanFilter=String(filterKey||'web|all|90|');
 db.prepare('INSERT OR REPLACE INTO gsc_insights_cache (id, filter_key, payload_json, updated_at) VALUES (?, ?, ?, ?)')
  .run('latest',cleanFilter,JSON.stringify(payload||{}),updatedAt);
 return {filterKey:cleanFilter,updatedAt};
}

export function getLatestGscInsights(db){
 const row=db.prepare('SELECT filter_key, payload_json, updated_at FROM gsc_insights_cache WHERE id = ?').get('latest');
 if(!row)return null;
 try{
  const parsed=JSON.parse(row.payload_json||'{}');
  return {...parsed,filterKey:row.filter_key,updatedAt:row.updated_at};
 }catch{
  return null;
 }
}

export function saveDonorVetResult(db,result){
 const createdAt=String(result?.checkedAt||new Date().toISOString());
 const res=db.prepare(`
  INSERT INTO donor_vetting_history (url, domain, verdict, score, pbn_risk, payload_json, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
 `).run(
  String(result?.url||''),
  String(result?.domain||''),
  String(result?.verdict||'CAUTION'),
  Math.round(Number(result?.score||0)),
  String(result?.pbnRiskLevel||'MEDIUM'),
  JSON.stringify(result||{}),
  createdAt
 );
 db.prepare('DELETE FROM donor_vetting_history WHERE id NOT IN (SELECT id FROM donor_vetting_history ORDER BY id DESC LIMIT 100)').run();
 return {id:Number(res.lastInsertRowid),createdAt};
}

export function listDonorVetHistory(db,limit=30){
 const safeLimit=Math.max(1,Math.min(100,Math.trunc(Number(limit)||30)));
 const rows=db.prepare('SELECT id, url, domain, verdict, score, pbn_risk, payload_json, created_at FROM donor_vetting_history ORDER BY id DESC LIMIT ?').all(safeLimit);
 return rows.map(r=>{
  let payload={};
  try{payload=JSON.parse(r.payload_json||'{}');}catch{}
  return {
   id:Number(r.id),
   url:r.url,
   domain:r.domain,
   verdict:r.verdict,
   score:Number(r.score||0),
   pbnRiskLevel:r.pbn_risk,
   createdAt:r.created_at,
   ...payload
  };
 });
}

export function getCachedDomainIntel(db,cacheKey,{nowIso=new Date().toISOString()}={}){
 if(!db||!cacheKey)return null;
 const row=db.prepare('SELECT cache_key, domain, provider, action, payload_json, cost_usd, fetched_at, expires_at FROM domain_intel_cache WHERE cache_key = ? AND expires_at > ?').get(String(cacheKey),nowIso);
 if(!row)return null;
 try{
  const payload=JSON.parse(row.payload_json||'null');
  return {
   cacheKey:row.cache_key,
   domain:row.domain,
   provider:row.provider,
   action:row.action,
   payload,
   costUsd:Number(row.cost_usd||0),
   fetchedAt:row.fetched_at,
   expiresAt:row.expires_at
  };
 }catch{
  return null;
 }
}

export function setCachedDomainIntel(db,{cacheKey,domain,provider,action,locationCode=2840,languageCode='en',payload,costUsd=0,ttlDays=14,nowIso=new Date().toISOString()}){
 if(!db||!cacheKey)return null;
 const baseMs=Date.parse(nowIso);
 const safeNowMs=Number.isFinite(baseMs)?baseMs:Date.now();
 const safeTtl=Math.max(1,Math.min(90,Math.trunc(Number(ttlDays)||14)));
 const fetchedAt=new Date(safeNowMs).toISOString();
 const expiresAt=new Date(safeNowMs+safeTtl*86400000).toISOString();
 const safeCost=Number.isFinite(Number(costUsd))&&Number(costUsd)>=0?Number(costUsd):0;
 db.prepare(`
  INSERT OR REPLACE INTO domain_intel_cache (cache_key, domain, provider, action, location_code, language_code, payload_json, cost_usd, fetched_at, expires_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
 `).run(
  String(cacheKey),
  String(domain||''),
  String(provider||''),
  String(action||''),
  Math.trunc(Number(locationCode)||2840),
  String(languageCode||'en'),
  JSON.stringify(payload??null),
  safeCost,
  fetchedAt,
  expiresAt
 );
 return {cacheKey:String(cacheKey),fetchedAt,expiresAt};
}

export function listCachedSiteExplorerDomains(db,limit=25,{nowIso=new Date().toISOString()}={}){
 if(!db)return [];
 const safeLimit=Math.max(1,Math.min(100,Math.trunc(Number(limit)||25)));
 const rows=db.prepare("SELECT domain, payload_json, fetched_at, expires_at FROM domain_intel_cache WHERE action = 'site_explorer_index' AND expires_at > ? ORDER BY fetched_at DESC LIMIT ?").all(nowIso,safeLimit);
 return rows.map(r=>{
  let p={};
  try{p=JSON.parse(r.payload_json||'{}');}catch{}
  return {
   domain:r.domain,
   authorityScore:p.authorityScore??null,
   referringDomains:p.referringDomains??null,
   organicTrafficEtv:p.organicTrafficEtv??null,
   organicKeywords:p.organicKeywords??null,
   fetchedAt:r.fetched_at,
   expiresAt:r.expires_at
  };
 });
}

export function recordApiSpend(db,{provider,action,domain='',costUsd=0,nowIso=new Date().toISOString()}){
 if(!db)return null;
 const rawCost=Number(costUsd);
 if(!Number.isFinite(rawCost)||rawCost<0)throw Error('costUsd must be a finite non-negative number.');
 const monthKey=String(nowIso).slice(0,7);
 const info=db.prepare('INSERT INTO api_spend_ledger (provider, action, domain, cost_usd, month_key, created_at) VALUES (?, ?, ?, ?, ?, ?)')
  .run(String(provider||'dataforseo'),String(action||''),String(domain||''),rawCost,monthKey,nowIso);
 return {id:Number(info.lastInsertRowid),monthKey,costUsd:rawCost};
}

export function getMonthlyApiSpend(db,provider='dataforseo',monthKey=new Date().toISOString().slice(0,7)){
 if(!db)return {provider:String(provider),monthKey:String(monthKey),spentUsd:0,callsCount:0};
 const row=db.prepare('SELECT COALESCE(SUM(cost_usd), 0) AS total, COUNT(*) AS cnt FROM api_spend_ledger WHERE provider = ? AND month_key = ?').get(String(provider),String(monthKey));
 return {
  provider:String(provider),
  monthKey:String(monthKey),
  spentUsd:Number(Number(row?.total||0).toFixed(4)),
  callsCount:Number(row?.cnt||0)
 };
}

export function reserveApiSpendBudget(db,{provider='dataforseo',requests=[],monthlyCapUsd=25,nowIso=new Date().toISOString()}){
 if(!db||!Array.isArray(requests)||requests.length===0){
  return {approved:[],blocked:[],spentBefore:0};
 }
 const cleanProvider=String(provider||'dataforseo');
 const cap=Number(monthlyCapUsd);
 const safeCap=Number.isFinite(cap)&&cap>=0?cap:0;
 const monthKey=String(nowIso).slice(0,7);
 const approved=[];
 const blocked=[];
 db.exec('BEGIN IMMEDIATE');
 try{
  const sumRow=db.prepare('SELECT COALESCE(SUM(cost_usd), 0) AS total FROM api_spend_ledger WHERE provider = ? AND month_key = ?').get(cleanProvider,monthKey);
  let runningSpent=Number(sumRow?.total||0);
  const spentBefore=runningSpent;
  const insertStmt=db.prepare('INSERT INTO api_spend_ledger (provider, action, domain, cost_usd, month_key, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  for(const reqItem of requests){
   const estRaw=Number(reqItem?.estimatedCostUsd);
   const est=Number.isFinite(estRaw)&&estRaw>=0?estRaw:0;
   if(runningSpent+est>safeCap+1e-9){
    blocked.push(reqItem);
    continue;
   }
   runningSpent+=est;
   const info=insertStmt.run(cleanProvider,`pending:${String(reqItem?.action||'')}`,String(reqItem?.domain||''),est,monthKey,nowIso);
   approved.push({
    ...reqItem,
    reservationId:Number(info.lastInsertRowid)
   });
  }
  db.exec('COMMIT');
  return {approved,blocked,spentBefore};
 }catch(err){
  try{db.exec('ROLLBACK');}catch{}
  throw err;
 }
}

export function reconcileApiSpendReservation(db,reservationId,{commit=true,costUsd=0,action=''}={}){
 if(!db||!reservationId)return;
 if(!commit){
  db.prepare('DELETE FROM api_spend_ledger WHERE id = ?').run(Number(reservationId));
  return;
 }
 const rawCost=Number(costUsd);
 const safeCost=Number.isFinite(rawCost)&&rawCost>=0?rawCost:0;
 if(safeCost===0){
  db.prepare('DELETE FROM api_spend_ledger WHERE id = ?').run(Number(reservationId));
  return;
 }
 db.prepare('UPDATE api_spend_ledger SET cost_usd = ?, action = ? WHERE id = ?').run(safeCost,String(action||''),Number(reservationId));
}

function parseOptionalNonNegNumber(val){
 if(val===null||val===undefined)return null;
 const str=String(val).trim();
 if(!str)return null;
 const n=Number(str);
 return Number.isFinite(n)&&n>=0?n:null;
}

function parseOptionalTtlDays(val){
 if(val===null||val===undefined)return null;
 const str=String(val).trim();
 if(!str)return null;
 const n=Number(str);
 return Number.isFinite(n)&&n>=1&&n<=90?Math.trunc(n):null;
}

export function getBudgetSettings(db,env=process.env){
 const envCap=parseOptionalNonNegNumber(env?.REPROLEAF_DFS_MONTHLY_CAP_USD);
 const defaultCap=envCap!==null?envCap:25;
 const envTtl=parseOptionalTtlDays(env?.REPROLEAF_CACHE_TTL_DAYS);
 const defaultTtl=envTtl!==null?envTtl:14;
 if(!db)return {monthlyCapUsd:defaultCap,cacheTtlDays:defaultTtl,updatedAt:null};
 const row=db.prepare('SELECT value_json, updated_at FROM workspace_settings WHERE key = ?').get('site_explorer_budget');
 if(!row)return {monthlyCapUsd:defaultCap,cacheTtlDays:defaultTtl,updatedAt:null};
 try{
  const parsed=JSON.parse(row.value_json||'{}');
  const cap=parseOptionalNonNegNumber(parsed?.monthlyCapUsd);
  const ttl=parseOptionalTtlDays(parsed?.cacheTtlDays);
  return {
   monthlyCapUsd:cap!==null?cap:defaultCap,
   cacheTtlDays:ttl!==null?ttl:defaultTtl,
   updatedAt:row.updated_at||null
  };
 }catch{
  return {monthlyCapUsd:defaultCap,cacheTtlDays:defaultTtl,updatedAt:null};
 }
}

export function saveBudgetSettings(db,{monthlyCapUsd,cacheTtlDays}){
 const cap=Number(monthlyCapUsd);
 const ttl=Math.trunc(Number(cacheTtlDays));
 if(!Number.isFinite(cap)||cap<0||cap>10000)throw Error('monthlyCapUsd must be between 0 and 10000.');
 if(!Number.isFinite(ttl)||ttl<1||ttl>90)throw Error('cacheTtlDays must be between 1 and 90.');
 const updatedAt=new Date().toISOString();
 const payload={monthlyCapUsd:Number(cap.toFixed(2)),cacheTtlDays:ttl};
 if(db){
  db.prepare('INSERT OR REPLACE INTO workspace_settings (key, value_json, updated_at) VALUES (?, ?, ?)')
   .run('site_explorer_budget',JSON.stringify(payload),updatedAt);
 }
 return {...payload,updatedAt};
}
