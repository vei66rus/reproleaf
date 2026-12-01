#!/usr/bin/env node
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import{spawn,spawnSync}from'node:child_process';import{createInterface}from'node:readline';import{parseArgs}from'node:util';import{fileURLToPath}from'node:url';

export async function check(directory){
 if(!directory||!path.isAbsolute(directory))throw Error('--dir must name an absolute Reproleaf installation.');
 const pkg=JSON.parse(await fs.readFile(path.join(directory,'package.json'),'utf8'));
 if(pkg.name!=='reproleaf'||pkg.version!=='2.3.1')throw Error('Expected Reproleaf 2.3.1.');
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'reproleaf-skill-check-'));
 const file=path.join(temp,'sample.html');await fs.writeFile(file,'<!doctype html><html lang="en"><head><title>Example</title><link rel="canonical" href="https://example.org/a"><link rel="canonical" href="https://example.org/b"></head><body><h1>Example</h1></body></html>',{flag:'wx'});
 const cli=spawnSync(process.execPath,[path.join(directory,'src/cli.mjs'),'html-audit','--file',file,'--url','https://example.org/a'],{cwd:temp,shell:false,windowsHide:true,encoding:'utf8',timeout:30000,maxBuffer:2097152});
 if(cli.error||cli.status===null||cli.status>1)throw Error('CLI audit did not complete.');
 const report=JSON.parse(cli.stdout);if(!report.findings?.some(f=>f.code==='multiple-canonicals')){await fs.unlink(file);await fs.rmdir(temp);throw Error('CLI did not observe the supplied canonical conflict.');}
 const child=spawn(process.execPath,[path.join(directory,'src/mcp.mjs')],{cwd:temp,shell:false,windowsHide:true,env:{...process.env,REPROLEAF_PUBLIC_MCP:'0'},stdio:['pipe','pipe','pipe']});
 let stderr='',sequence=0;const pending=new Map();child.stderr.on('data',b=>{stderr=(stderr+b.toString()).slice(-1000);});
 const rejectAll=e=>{for(const entry of pending.values()){clearTimeout(entry.timer);entry.reject(e);}pending.clear();};
 child.on('error',rejectAll);child.on('exit',()=>rejectAll(Error('MCP exited before completing the check.')));
 const lines=createInterface({input:child.stdout});lines.on('line',line=>{let r;try{r=JSON.parse(line);}catch{rejectAll(Error('Non-JSON output on MCP stdout.'));return;}const item=pending.get(r.id);if(!item)return;clearTimeout(item.timer);pending.delete(r.id);if(r.error)item.reject(Error('MCP request failed: '+r.error.message));else item.resolve(r.result);});
 function request(method,params){return new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('MCP request timed out.'));},15000);pending.set(id,{resolve,reject,timer});child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');});}
 try{
  const initialized=await request('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'reproleaf-install-check',version:'1.0.0'}});
  if(initialized.serverInfo?.version!==pkg.version)throw Error('MCP engine version differs from the package.');
  child.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
  const listed=await request('tools/list',{}),names=listed.tools.map(t=>t.name);
  if(names.length!==51||!names.includes('audit_html_document')||!names.includes('audit_static_accessibility'))throw Error('Expected the full local 51-tool source registry.');
  const result=await request('tools/call',{name:'audit_html_document',arguments:{html:await fs.readFile(file,'utf8'),url:'https://example.org/a'}});
  if(result.isError||!JSON.stringify(result).includes('multiple-canonicals'))throw Error('MCP did not return the supplied canonical evidence.');
  return{version:pkg.version,cliAudit:true,mcpInitialize:true,mcpTools:names.length,mcpAudit:true,networkAuditsRun:false,paidCalls:0};
 }finally{
  lines.close();child.stdin.end();if(child.exitCode===null){const exited=new Promise(resolve=>child.once('exit',resolve));const timer=setTimeout(()=>child.kill(),1500);await exited;clearTimeout(timer);}
  await fs.unlink(file);await fs.rmdir(temp);
 }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const{values}=parseArgs({options:{dir:{type:'string'}}});console.log(JSON.stringify(await check(values.dir)));}catch(error){console.error(error.message);process.exitCode=1;}
}
