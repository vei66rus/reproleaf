import {createHash} from 'node:crypto';
import {mkdir,readdir,readFile,stat,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {deflateRawSync} from 'node:zlib';
import {build as esbuild} from 'esbuild';

const CRC32_TABLE=(()=>{
 const table=new Uint32Array(256);
 for(let n=0;n<256;n+=1){
  let c=n;
  for(let k=0;k<8;k+=1){
   c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);
  }
  table[n]=c>>>0;
 }
 return table;
})();

function crc32(buf){
 let c=0xffffffff;
 for(let i=0;i<buf.length;i+=1){
  c=CRC32_TABLE[(c^buf[i])&0xff]^(c>>>8);
 }
 return (c^0xffffffff)>>>0;
}

function isInsideDir(baseDir,candidatePath){
 const rel=path.relative(baseDir,candidatePath);
 return Boolean(rel)&&!rel.startsWith('..')&&!path.isAbsolute(rel);
}

export function createDeterministicZip(entries){
 const normalized=[];
 const seenNames=new Set();
 for(const rawEntry of (entries||[])){
  const name=String(rawEntry?.name||'').replaceAll('\\','/').replace(/^\/+/,'');
  if(!name)throw Error('ZIP entry name cannot be empty.');
  const segments=name.split('/');
  if(segments.some(s=>s===''||s==='.'||s==='..')){
   throw Error(`Unsafe ZIP entry path "${name}".`);
  }
  if(seenNames.has(name)){
   throw Error(`Duplicate ZIP entry "${name}".`);
  }
  seenNames.add(name);
  normalized.push({
   name,
   data:Buffer.isBuffer(rawEntry.data)?rawEntry.data:Buffer.from(String(rawEntry.data||''))
  });
 }

 const sorted=normalized.sort((a,b)=>(a.name<b.name?-1:(a.name>b.name?1:0)));
 const localParts=[];
 const centralParts=[];
 let offset=0;
 const fixedTime=0;
 const fixedDate=0x5421;
 const utf8Flag=0x0800;

 for(const entry of sorted){
  const nameBuf=Buffer.from(entry.name,'utf8');
  const raw=entry.data;
  const sum=crc32(raw);
  const compressed=deflateRawSync(raw,{level:9});
  const useDeflate=compressed.length<raw.length;
  const payload=useDeflate?compressed:raw;
  const method=useDeflate?8:0;

  const localHeader=Buffer.alloc(30);
  localHeader.writeUInt32LE(0x04034b50,0);
  localHeader.writeUInt16LE(20,4);
  localHeader.writeUInt16LE(utf8Flag,6);
  localHeader.writeUInt16LE(method,8);
  localHeader.writeUInt16LE(fixedTime,10);
  localHeader.writeUInt16LE(fixedDate,12);
  localHeader.writeUInt32LE(sum,14);
  localHeader.writeUInt32LE(payload.length,18);
  localHeader.writeUInt32LE(raw.length,22);
  localHeader.writeUInt16LE(nameBuf.length,26);
  localHeader.writeUInt16LE(0,28);

  localParts.push(localHeader,nameBuf,payload);

  const central=Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50,0);
  central.writeUInt16LE(20,4);
  central.writeUInt16LE(20,6);
  central.writeUInt16LE(utf8Flag,8);
  central.writeUInt16LE(method,10);
  central.writeUInt16LE(fixedTime,12);
  central.writeUInt16LE(fixedDate,14);
  central.writeUInt32LE(sum,16);
  central.writeUInt32LE(payload.length,20);
  central.writeUInt32LE(raw.length,24);
  central.writeUInt16LE(nameBuf.length,28);
  central.writeUInt16LE(0,30);
  central.writeUInt16LE(0,32);
  central.writeUInt16LE(0,34);
  central.writeUInt16LE(0,36);
  central.writeUInt32LE(0,38);
  central.writeUInt32LE(offset,42);

  centralParts.push(central,nameBuf);
  offset+=localHeader.length+nameBuf.length+payload.length;
 }

 const centralSize=centralParts.reduce((s,b)=>s+b.length,0);
 const eocd=Buffer.alloc(22);
 eocd.writeUInt32LE(0x06054b50,0);
 eocd.writeUInt16LE(0,4);
 eocd.writeUInt16LE(0,6);
 eocd.writeUInt16LE(sorted.length,8);
 eocd.writeUInt16LE(sorted.length,10);
 eocd.writeUInt32LE(centralSize,12);
 eocd.writeUInt32LE(offset,16);
 eocd.writeUInt16LE(0,20);

 return Buffer.concat([...localParts,...centralParts,eocd]);
}

async function collectRelativeFiles(dirPath,prefix=''){
 const out=[];
 const entries=await readdir(dirPath,{withFileTypes:true});
 for(const entry of entries){
  if(entry.name.startsWith('.'))continue;
  const full=path.join(dirPath,entry.name);
  const rel=prefix?`${prefix}/${entry.name}`:entry.name;
  if(entry.isDirectory()){
   out.push(...await collectRelativeFiles(full,rel));
  }else if(entry.isFile()){
   out.push({rel,full});
  }
 }
 return out.sort((a,b)=>(a.rel<b.rel?-1:(a.rel>b.rel?1:0)));
}

function readPngDimensions(buf){
 if(!Buffer.isBuffer(buf)||buf.length<24)return null;
 const sig=buf.subarray(0,8);
 if(!sig.equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])))return null;
 return {
  width:buf.readUInt32BE(16),
  height:buf.readUInt32BE(20)
 };
}

export async function validateChromeExtension(extDir){
 const errors=[];
 const resolved=path.resolve(extDir);
 let manifest;
 try{
  manifest=JSON.parse(await readFile(path.join(resolved,'manifest.json'),'utf8'));
 }catch(err){
  return {ok:false,errors:[`Failed to read manifest.json: ${err.message}`],manifest:null};
 }

 if(manifest.manifest_version!==3)errors.push('manifest_version must be 3.');
 if(!manifest.name||!manifest.version)errors.push('manifest must specify name and version.');
 if(manifest.host_permissions!==undefined)errors.push('host_permissions must remain unset (activeTab-only).');
 if(manifest.background!==undefined)errors.push('background service worker must remain unset.');

 const csp=String(manifest.content_security_policy?.extension_pages||'');
 if(!csp.includes("script-src 'self'")||/unsafe-eval|unsafe-inline|https?:/i.test(csp)){
  errors.push('content_security_policy.extension_pages must enforce strict self-only script-src.');
 }

 const checkRelExists=async(relPath,label)=>{
  if(!relPath){
   errors.push(`Missing ${label} path in manifest.`);
   return;
  }
  const full=path.resolve(resolved,relPath);
  if(!isInsideDir(resolved,full)){
   errors.push(`${label} escapes extension directory.`);
   return;
  }
  try{
   const st=await stat(full);
   if(!st.isFile())errors.push(`${label} is not a file: ${relPath}`);
  }catch{
   errors.push(`Referenced ${label} missing on disk: ${relPath}`);
  }
 };

 await checkRelExists(manifest.action?.default_popup,'action.default_popup');
 await checkRelExists(manifest.side_panel?.default_path,'side_panel.default_path');

 const iconMaps=[manifest.icons||{},manifest.action?.default_icon||{}];
 for(const iconMap of iconMaps){
  for(const [sizeKey,relPath] of Object.entries(iconMap)){
   const expected=Number(sizeKey);
   const rawRel=String(relPath||'');
   const full=path.resolve(resolved,rawRel);
   if(!isInsideDir(resolved,full)){
    errors.push(`Icon path escapes extension directory: ${rawRel}`);
    continue;
   }
   try{
    const bytes=await readFile(full);
    const dims=readPngDimensions(bytes);
    if(!dims){
     errors.push(`Icon ${rawRel} is not a valid PNG file.`);
    }else if(Number.isInteger(expected)&&(dims.width!==expected||dims.height!==expected)){
     errors.push(`Icon ${rawRel} dimensions ${dims.width}x${dims.height} do not match manifest size ${expected}.`);
    }
   }catch{
    errors.push(`Icon file missing: ${rawRel}`);
   }
  }
 }

 const files=await collectRelativeFiles(resolved);
 for(const file of files){
  if(/\.(?:js|mjs)$/i.test(file.rel)){
   const src=await readFile(file.full,'utf8');
   if(/\beval\s*\(|\bnew\s+Function\b|\.innerHTML\s*=|\.outerHTML\s*=/.test(src)){
    errors.push(`Forbidden dynamic code or HTML injection sink in ${file.rel}`);
   }
  }
 }

 return {
  ok:errors.length===0,
  errors,
  manifest,
  files:files.map(f=>f.rel)
 };
}

export async function validateVscodeExtension(extDir){
 const errors=[];
 const resolved=path.resolve(extDir);
 let pkg;
 try{
  pkg=JSON.parse(await readFile(path.join(resolved,'package.json'),'utf8'));
 }catch(err){
  return {ok:false,errors:[`Failed to read package.json: ${err.message}`],packageJson:null};
 }

 for(const field of ['name','displayName','version','publisher','license']){
  if(!String(pkg[field]||'').trim())errors.push(`Missing required VS Code package.json field: ${field}`);
 }
 if(!String(pkg.engines?.vscode||'').trim())errors.push('Missing engines.vscode compatibility range.');
 if(!String(pkg.repository?.url||pkg.repository||'').trim())errors.push('Missing repository metadata in VS Code package.json.');

 if(!pkg.main){
  errors.push('Missing main entry point in VS Code package.json.');
 }else{
  const mainFull=path.resolve(resolved,pkg.main);
  if(!isInsideDir(resolved,mainFull)){
   errors.push(`VS Code main entry escapes extension directory: ${pkg.main}`);
  }else{
   try{
    const st=await stat(mainFull);
    if(!st.isFile())errors.push(`VS Code main entry is not a file: ${pkg.main}`);
   }catch{
    errors.push(`VS Code main entry missing on disk: ${pkg.main}`);
   }
  }
 }

 const files=await collectRelativeFiles(resolved);
 return {
  ok:errors.length===0,
  errors,
  packageJson:pkg,
  files:files.map(f=>f.rel)
 };
}

async function bundleVscodeMain(vscodeDir){
 const result=await esbuild({
  entryPoints:[path.join(vscodeDir,'extension.mjs')],
  bundle:true,
  platform:'node',
  target:'node20',
  format:'cjs',
  external:['vscode'],
  write:false,
  logLevel:'silent'
 });
 const bundled=result.outputFiles?.[0]?.contents;
 if(!bundled)throw Error('Failed to bundle VS Code extension entry.');
 return Buffer.from(bundled);
}

export async function packageExtensions({rootDir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),outDir}={}){
 const resolvedRoot=path.resolve(rootDir);
 const targetOutDir=path.resolve(outDir||path.join(resolvedRoot,'dist','extensions'));
 await mkdir(targetOutDir,{recursive:true});

 const chromeDir=path.join(resolvedRoot,'integrations','chrome-extension');
 const vscodeDir=path.join(resolvedRoot,'integrations','vscode');

 const [chromeVal,vscodeVal]=await Promise.all([
  validateChromeExtension(chromeDir),
  validateVscodeExtension(vscodeDir)
 ]);

 if(!chromeVal.ok){
  throw Error(`Chrome extension validation failed: ${chromeVal.errors.join(' | ')}`);
 }
 if(!vscodeVal.ok){
  throw Error(`VS Code extension validation failed: ${vscodeVal.errors.join(' | ')}`);
 }

 const chromeVer=chromeVal.manifest.version;
 const vscodeVer=vscodeVal.packageJson.version;

 const chromeEntries=[];
 for(const rel of chromeVal.files){
  chromeEntries.push({name:rel,data:await readFile(path.join(chromeDir,rel))});
 }

 const bundledVscodeJs=await bundleVscodeMain(vscodeDir);
 const packagedVscodePkg={...vscodeVal.packageJson,main:'./extension.cjs'};
 const vscodeEntries=[
  {name:'extension.cjs',data:bundledVscodeJs},
  {name:'package.json',data:Buffer.from(JSON.stringify(packagedVscodePkg,null,2)+'\n','utf8')}
 ];
 for(const rel of vscodeVal.files){
  if(rel==='extension.mjs'||rel==='package.json')continue;
  vscodeEntries.push({name:rel,data:await readFile(path.join(vscodeDir,rel))});
 }

 const writeZipReport=async(entries,outName)=>{
  const zipBuf=createDeterministicZip(entries);
  const outPath=path.join(targetOutDir,outName);
  await writeFile(outPath,zipBuf);
  const sha256=createHash('sha256').update(zipBuf).digest('hex');
  return {
   filename:outName,
   path:outPath,
   bytes:zipBuf.length,
   sha256,
   fileCount:entries.length,
   files:entries.map(e=>e.name).sort()
  };
 };

 const [chromeZip,vscodeZip]=await Promise.all([
  writeZipReport(chromeEntries,`reproleaf-chrome-extension-${chromeVer}.zip`),
  writeZipReport(vscodeEntries,`reproleaf-vscode-extension-${vscodeVer}.zip`)
 ]);

 return {
  ok:true,
  outDir:targetOutDir,
  chrome:{version:chromeVer,permissions:chromeVal.manifest.permissions,...chromeZip},
  vscode:{version:vscodeVer,publisher:vscodeVal.packageJson.publisher,bundled:true,...vscodeZip}
 };
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const report=await packageExtensions();
 console.log(JSON.stringify(report,null,2));
}
