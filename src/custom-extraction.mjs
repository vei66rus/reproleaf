import {z} from 'zod';
import {parse} from 'parse5';

function readQuantifierEnd(pattern,pos){
 if(pos>=pattern.length)return -1;
 const ch=pattern[pos];
 if(ch==='+'||ch==='*'||ch==='?'){
  return (pattern[pos+1]==='?')?pos+2:pos+1;
 }
 if(ch==='{'){
  const m=pattern.slice(pos).match(/^\{\s*\d+(?:\s*,\s*\d*)?\s*\}\??/);
  if(m)return pos+m[0].length;
 }
 return -1;
}

function isSafeRegexPattern(pattern){
 if(typeof pattern!=='string'||pattern.length===0||pattern.length>200)return false;
 if(/\(\?[=!<]/.test(pattern))return false;
 if(/\\[1-9]/.test(pattern))return false;
 const frames=[{hasQuantifier:false,hasAlternation:false}];
 let inCharClass=false;
 for(let i=0;i<pattern.length;i+=1){
  const ch=pattern[i];
  if(ch==='\\'){
   i+=1;
   continue;
  }
  if(inCharClass){
   if(ch===']')inCharClass=false;
   continue;
  }
  if(ch==='['){
   inCharClass=true;
   continue;
  }
  if(ch==='('){
   frames.push({hasQuantifier:false,hasAlternation:false});
   if(pattern[i+1]==='?'&&pattern[i+2]===':')i+=2;
   continue;
  }
  if(ch===')'){
   if(frames.length<=1)return false;
   const closed=frames.pop();
   const qEnd=readQuantifierEnd(pattern,i+1);
   const isQuantified=qEnd!==-1;
   if(isQuantified&&(closed.hasQuantifier||closed.hasAlternation)){
    return false;
   }
   const parent=frames[frames.length-1];
   if(closed.hasQuantifier||isQuantified)parent.hasQuantifier=true;
   if(closed.hasAlternation)parent.hasAlternation=true;
   if(isQuantified){
    if(readQuantifierEnd(pattern,qEnd)!==-1)return false;
    i=qEnd-1;
   }
   continue;
  }
  if(ch==='|'){
   frames[frames.length-1].hasAlternation=true;
   continue;
  }
  const qEnd=readQuantifierEnd(pattern,i);
  if(qEnd!==-1){
   frames[frames.length-1].hasQuantifier=true;
   if(readQuantifierEnd(pattern,qEnd)!==-1)return false;
   i=qEnd-1;
  }
 }
 if(inCharClass||frames.length!==1)return false;
 try{
  new RegExp(pattern,'i');
  return true;
 }catch{
  return false;
 }
}

export const extractionRuleSchema=z.object({
 name:z.string().trim().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/),
 mode:z.enum(['css','regex']),
 selector:z.string().trim().min(1).max(200).optional(),
 attribute:z.string().trim().min(1).max(64).optional(),
 pattern:z.string().min(1).max(200).optional(),
 flags:z.string().max(4).regex(/^[ims]*$/).default('i'),
 group:z.number().int().min(0).max(9).default(0),
 multiple:z.boolean().default(false)
}).strict().superRefine((val,ctx)=>{
 if(val.mode==='css'&&!val.selector){
  ctx.addIssue({code:z.ZodIssueCode.custom,path:['selector'],message:'CSS extraction rule requires selector.'});
 }
 if(val.mode==='regex'){
  if(!val.pattern){
   ctx.addIssue({code:z.ZodIssueCode.custom,path:['pattern'],message:'Regex extraction rule requires pattern.'});
  }else if(!isSafeRegexPattern(val.pattern)){
   ctx.addIssue({code:z.ZodIssueCode.custom,path:['pattern'],message:'Unsafe or invalid regex pattern (nested quantifiers, lookarounds, or backreferences are blocked).'});
  }else{
   try{
    new RegExp(val.pattern,val.flags);
   }catch(err){
    ctx.addIssue({code:z.ZodIssueCode.custom,path:['pattern'],message:`Invalid regex: ${err.message}`});
   }
  }
 }
});

export const extractionRulesArraySchema=z.array(extractionRuleSchema).max(30);

function splitOutsideBracketsAndQuotes(input,sep){
 const parts=[];
 let curr='';
 let bracketDepth=0;
 let parenDepth=0;
 let braceDepth=0;
 let quote='';
 for(let i=0;i<input.length;i+=1){
  const ch=input[i];
  if(quote){
   curr+=ch;
   if(ch==='\\'&&i+1<input.length){
    curr+=input[++i];
    continue;
   }
   if(ch===quote)quote='';
   continue;
  }
  if(ch==='"'||ch==="'"){
   quote=ch;
   curr+=ch;
   continue;
  }
  if(ch==='\\'&&i+1<input.length){
   curr+=ch+input[++i];
   continue;
  }
  if(ch==='[')bracketDepth+=1;
  else if(ch===']'&&bracketDepth>0)bracketDepth-=1;
  else if(ch==='(')parenDepth+=1;
  else if(ch===')'&&parenDepth>0)parenDepth-=1;
  else if(ch==='{')braceDepth+=1;
  else if(ch==='}'&&braceDepth>0)braceDepth-=1;
  if(ch===sep&&bracketDepth===0&&parenDepth===0&&braceDepth===0){
   if(curr.trim())parts.push(curr.trim());
   curr='';
   continue;
  }
  curr+=ch;
 }
 if(curr.trim())parts.push(curr.trim());
 return parts;
}

export function parseCliExtractSpec(specString){
 const raw=String(specString||'').trim();
 if(!raw)return [];
 const entries=splitOutsideBracketsAndQuotes(raw,raw.includes(';')?';':',');
 const rules=[];
 for(const entry of entries){
  const eqIdx=entry.indexOf('=');
  if(eqIdx<=0)throw Error(`Invalid extract spec "${entry}". Expected name=css:selector[@attr] or name=regex:pattern`);
  const name=entry.slice(0,eqIdx).trim();
  const rhs=entry.slice(eqIdx+1).trim();
  if(rhs.startsWith('css:')){
   let sel=rhs.slice(4).trim();
   let attribute;
   const atMatch=sel.match(/@([a-zA-Z0-9_-]+)$/);
   if(atMatch){
    const prefix=sel.slice(0,atMatch.index);
    const openB=(prefix.match(/\[/g)||[]).length;
    const closeB=(prefix.match(/\]/g)||[]).length;
    if(openB===closeB&&prefix.trim()){
     sel=prefix.trim();
     attribute=atMatch[1];
    }
   }
   rules.push(extractionRuleSchema.parse({name,mode:'css',selector:sel,...(attribute?{attribute}:{})}));
  }else if(rhs.startsWith('regex:')){
   const pattern=rhs.slice(6);
   rules.push(extractionRuleSchema.parse({name,mode:'regex',pattern}));
  }else{
   throw Error(`Unsupported extractor mode in "${entry}". Use css: or regex:.`);
  }
 }
 return extractionRulesArraySchema.parse(rules);
}

function tokenizeCombinatorChain(branch){
 const tokens=[];
 let curr='';
 let bracketDepth=0;
 let quote='';
 let pendingComb=null;
 for(let i=0;i<branch.length;i+=1){
  const ch=branch[i];
  if(quote){
   curr+=ch;
   if(ch==='\\'&&i+1<branch.length){curr+=branch[++i];continue;}
   if(ch===quote)quote='';
   continue;
  }
  if(ch==='"'||ch==="'"){quote=ch;curr+=ch;continue;}
  if(ch==='['){bracketDepth+=1;curr+=ch;continue;}
  if(ch===']'&&bracketDepth>0){bracketDepth-=1;curr+=ch;continue;}
  if(bracketDepth===0&&(ch==='>'||/\s/.test(ch))){
   if(curr){
    tokens.push({combinator:pendingComb,compound:parseCompoundSelector(curr)});
    curr='';
    pendingComb=null;
   }else if(ch==='>'&&(tokens.length===0||pendingComb==='>')){
    throw Error(`Invalid CSS combinator in "${branch}"`);
   }
   if(ch==='>')pendingComb='>';
   else if(pendingComb===null)pendingComb=' ';
   continue;
  }
  curr+=ch;
 }
 if(curr){
  tokens.push({combinator:pendingComb,compound:parseCompoundSelector(curr)});
 }else if(pendingComb==='>'){
  throw Error(`Dangling CSS combinator ">" in "${branch}"`);
 }
 return tokens;
}

function findMatchingBracket(s){
 let quote='';
 for(let i=1;i<s.length;i+=1){
  const ch=s[i];
  if(quote){
   if(ch==='\\'&&i+1<s.length){i+=1;continue;}
   if(ch===quote)quote='';
   continue;
  }
  if(ch==='"'||ch==="'"){quote=ch;continue;}
  if(ch===']')return i;
 }
 return -1;
}

function parseCompoundSelector(raw){
 let s=raw.trim();
 let tag=null;
 const tagMatch=s.match(/^(\*|[a-zA-Z][a-zA-Z0-9-]*)/);
 if(tagMatch){
  tag=tagMatch[1].toLowerCase();
  s=s.slice(tagMatch[0].length);
 }
 let id=null;
 const classes=[];
 const attrs=[];
 while(s.length>0){
  if(s[0]==='#'){
   const m=s.slice(1).match(/^[a-zA-Z0-9_-]+/);
   if(!m)throw Error(`Invalid ID selector in "${raw}"`);
   id=m[0];
   s=s.slice(1+m[0].length);
  }else if(s[0]==='.'){
   const m=s.slice(1).match(/^[a-zA-Z0-9_-]+/);
   if(!m)throw Error(`Invalid class selector in "${raw}"`);
   classes.push(m[0]);
   s=s.slice(1+m[0].length);
  }else if(s[0]==='['){
   const closeIdx=findMatchingBracket(s);
   if(closeIdx===-1)throw Error(`Unclosed attribute selector in "${raw}"`);
   const inner=s.slice(1,closeIdx).trim();
   s=s.slice(closeIdx+1);
   const attrMatch=inner.match(/^([a-zA-Z0-9_:-]+)(?:\s*(\^=|\$=|\*=|=)\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?$/);
   if(!attrMatch)throw Error(`Unsupported attribute selector "[${inner}]"`);
   const attrName=attrMatch[1].toLowerCase();
   const op=attrMatch[2]||null;
   const val=attrMatch[3]??attrMatch[4]??attrMatch[5]??'';
   attrs.push({name:attrName,op,val});
  }else{
   throw Error(`Unsupported selector token in "${raw}" near "${s}"`);
  }
 }
 return {tag,id,classes,attrs};
}

function getAttrValue(node,name){
 for(const attr of node.attrs||[]){
  if(attr.name.toLowerCase()===name)return attr.value??'';
 }
 return null;
}

function matchesCompound(node,compound){
 if(!node||!node.tagName)return false;
 if(compound.tag&&compound.tag!=='*'&&node.tagName.toLowerCase()!==compound.tag)return false;
 if(compound.id!==null&&getAttrValue(node,'id')!==compound.id)return false;
 if(compound.classes.length>0){
  const clsStr=getAttrValue(node,'class')||'';
  const nodeClasses=new Set(clsStr.split(/\s+/).filter(Boolean));
  for(const c of compound.classes){
   if(!nodeClasses.has(c))return false;
  }
 }
 for(const a of compound.attrs){
  const val=getAttrValue(node,a.name);
  if(val===null)return false;
  if(a.op==='='&&val!==a.val)return false;
  if(a.op==='^='&&!val.startsWith(a.val))return false;
  if(a.op==='$='&&!val.endsWith(a.val))return false;
  if(a.op==='*='&&!val.includes(a.val))return false;
 }
 return true;
}

function matchesChain(node,chain,parentMap){
 const lastIdx=chain.length-1;
 if(lastIdx<0||!matchesCompound(node,chain[lastIdx].compound))return false;
 let curr=node;
 for(let i=lastIdx;i>0;i-=1){
  const comb=chain[i].combinator;
  const targetCompound=chain[i-1].compound;
  if(comb==='>'){
   curr=parentMap.get(curr)||null;
   if(!curr||!matchesCompound(curr,targetCompound))return false;
  }else{
   let p=parentMap.get(curr)||null;
   let matched=false;
   while(p){
    if(matchesCompound(p,targetCompound)){
     curr=p;
     matched=true;
     break;
    }
    p=parentMap.get(p)||null;
   }
   if(!matched)return false;
  }
 }
 return true;
}

function collectNodeText(node,skipTags=new Set(['script','style','noscript','template'])){
 if(!node)return '';
 if(node.nodeName==='#text')return node.value||'';
 if(skipTags.has(node.tagName))return '';
 return (node.childNodes||[]).map(c=>collectNodeText(c,skipTags)).join(' ');
}

export function querySelectorAllAst(doc,selector){
 const branches=splitOutsideBracketsAndQuotes(String(selector||'').trim(),',').map(tokenizeCombinatorChain).filter(b=>b.length>0);
 if(branches.length===0)return [];
 const elements=[];
 const parentMap=new WeakMap();
 const stack=[];
 const rootChildren=doc.childNodes||[];
 for(let i=rootChildren.length-1;i>=0;i-=1){
  stack.push({node:rootChildren[i],parent:null});
 }
 while(stack.length>0){
  const {node,parent}=stack.pop();
  if(parent&&parent.tagName)parentMap.set(node,parent);
  if(node.tagName)elements.push(node);
  const children=node.childNodes||[];
  for(let i=children.length-1;i>=0;i-=1){
   stack.push({node:children[i],parent:node});
  }
 }
 const out=[];
 for(const el of elements){
  if(branches.some(chain=>matchesChain(el,chain,parentMap))){
   out.push(el);
  }
 }
 return out;
}

export function extractCustomFieldsFromDoc(doc,rawHtml,rawRules){
 const rules=extractionRulesArraySchema.parse(rawRules||[]);
 const result={};
 const boundedHtml=String(rawHtml||'').slice(0,262144);

 for(const rule of rules){
  if(rule.mode==='css'){
   let matchedNodes=[];
   try{
    matchedNodes=querySelectorAllAst(doc,rule.selector);
   }catch{
    matchedNodes=[];
   }
   const values=[];
   for(const node of matchedNodes){
    const rawVal=rule.attribute
     ?(getAttrValue(node,rule.attribute.toLowerCase())??'')
     :collectNodeText(node);
    const cleaned=String(rawVal||'').replace(/\s+/g,' ').trim();
    if(!cleaned)continue;
    values.push(cleaned);
    if(!rule.multiple||(values.length>=20))break;
   }
   result[rule.name]=rule.multiple?values:(values[0]??null);
  }else{
   const baseFlags=rule.flags.replace(/g/g,'');
   if(rule.multiple){
    const re=new RegExp(rule.pattern,`${baseFlags}g`);
    const values=[];
    let m;
    while((m=re.exec(boundedHtml))!==null){
     if(m[0]===''){
      re.lastIndex+=1;
      continue;
     }
     const captured=String(m[rule.group]??m[0]??'').trim();
     if(captured)values.push(captured);
     if(values.length>=20)break;
    }
    result[rule.name]=values;
   }else{
    const re=new RegExp(rule.pattern,baseFlags);
    const m=re.exec(boundedHtml);
    const captured=m?String(m[rule.group]??m[0]??'').trim():'';
    result[rule.name]=captured||null;
   }
  }
 }

 return result;
}

export function extractCustomFields({html,rules}){
 const doc=parse(String(html||''));
 return extractCustomFieldsFromDoc(doc,html||'',rules);
}
