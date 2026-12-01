#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';

export const release=Object.freeze({version:'2.3.1',commit:'fe4556508b1343e2ade507a422ae42d7c6856ed3',repository:'https://github.com/vei66rus/reproleaf.git'});
export function options(argv,nodeVersion=process.versions.node){
 const {values:v}=parseArgs({args:argv,options:{dir:{type:'string'},full:{type:'boolean'},browser:{type:'boolean'},help:{type:'boolean'}}});
 if(v.help)return{help:true};
 if(Number(nodeVersion.split('.')[0])<22)throw Error('Node.js 22 or newer is required.');
 if(!v.dir||!path.isAbsolute(v.dir))throw Error('--dir must be an absolute new directory.');
 const destination=path.resolve(v.dir);
 if(destination===path.parse(destination).root)throw Error('The filesystem root cannot be an installation directory.');
 return{destination,full:Boolean(v.full||v.browser),browser:Boolean(v.browser)};
}
function run(command,args,cwd,{capture=false}={}){
 const result=spawnSync(command,args,{cwd,shell:false,windowsHide:true,env:{...process.env,GIT_TERMINAL_PROMPT:'0'},encoding:'utf8',stdio:capture?'pipe':'inherit',timeout:600000,maxBuffer:4194304});
 if(result.error||result.status!==0)throw Error('Installation step failed: '+path.basename(command)+' '+args[0]+'. No existing directory was removed. Inspect the newly created installation before retrying.');
 return capture?result.stdout.trim():'';
}
async function npmCommand(){
 const candidates=[process.env.npm_execpath,path.join(path.dirname(process.execPath),'node_modules/npm/bin/npm-cli.js'),path.resolve(path.dirname(process.execPath),'../lib/node_modules/npm/bin/npm-cli.js')];
 if(process.platform==='win32'){
  const found=spawnSync('where.exe',['npm.cmd'],{encoding:'utf8',shell:false,windowsHide:true});
  if(found.status===0)for(const entry of found.stdout.trim().split(/\r?\n/))candidates.push(path.join(path.dirname(entry),'node_modules/npm/bin/npm-cli.js'));
 }
 for(const candidate of candidates.filter(Boolean)){
  if(!path.isAbsolute(candidate)||!candidate.replaceAll('\\','/').endsWith('/npm-cli.js'))continue;
  try{if((await fs.stat(candidate)).isFile())return{command:process.execPath,prefix:[candidate]};}catch(e){if(e.code!=='ENOENT'&&e.code!=='ENOTDIR')throw e;}
 }
 if(process.platform!=='win32')return{command:'npm',prefix:[]};
 throw Error('Cannot locate npm-cli.js beside Node or npm.cmd. Install the standard Node.js distribution with npm.');
}
export async function install(v){
 const npm=await npmCommand();run('git',['--version'],process.cwd(),{capture:true});
 // Exclusive creation prevents an existing project or installation from being overwritten.
 await fs.mkdir(v.destination);
 run('git',['clone','--no-checkout','--filter=blob:none','--',release.repository,v.destination],path.dirname(v.destination));
 run('git',['checkout','--detach',release.commit],v.destination);
 const actual=run('git',['rev-parse','HEAD'],v.destination,{capture:true});if(actual!==release.commit)throw Error('Source revision mismatch.');
 const pkg=JSON.parse(await fs.readFile(path.join(v.destination,'package.json'),'utf8'));if(pkg.name!=='reproleaf'||pkg.version!==release.version)throw Error('Source package version mismatch.');
 run(npm.command,[...npm.prefix,'ci','--ignore-scripts','--no-audit','--no-fund',...(v.full?[]:['--omit=dev'])],v.destination);
 if(v.full)run(npm.command,[...npm.prefix,'run','build:wordpress'],v.destination);
 if(v.browser)run(process.execPath,[path.join(v.destination,'node_modules/playwright/cli.js'),'install','chromium'],v.destination);
 run(process.execPath,[path.join(v.destination,'src/cli.mjs'),'help'],v.destination,{capture:true});
 const receipt={schemaVersion:1,version:pkg.version,commit:actual,profile:v.full?'full':'local',browserInstalled:v.browser,cli:path.join(v.destination,'src/cli.mjs'),mcp:path.join(v.destination,'src/mcp.mjs'),node:process.execPath};
 await fs.writeFile(path.join(v.destination,'.reproleaf-install.json'),JSON.stringify(receipt,null,2),{flag:'wx'});
 return receipt;
}
export async function main(argv=process.argv.slice(2)){
 const v=options(argv);if(v.help){console.log('node install-reproleaf.mjs --dir <absolute-new-directory> [--full] [--browser]\nFull source 2.3.1; no API key, paid calls or client-config changes.');return;}
 try{await fs.lstat(v.destination);throw Error('Destination already exists; choose a new directory.');}catch(e){if(e.code!=='ENOENT')throw e;}
 console.log(JSON.stringify(await install(v)));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{console.error(error.message);process.exitCode=1;});
