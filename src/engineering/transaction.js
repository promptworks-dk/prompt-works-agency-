// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Pure, host-controlled transaction validation. Every range refers to the same
// immutable prompted file view. No filesystem writes or model-chosen paths.
import {digest} from './workspace.js';

export const MAX_TRANSACTION_EDITS=8;

export function parseEditJson(raw){
  if(typeof raw!=='string'||raw.length>160000)throw Error('Invalid bounded edit response');
  try{return JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60$/i,'$1'));}
  catch{throw Error('Malformed JSON; return exactly the requested edit object');}
}
export function validateEditPayload(value,views){
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='end,file,replacement,start')throw Error('Invalid edit fields');
  const f=views.find(x=>x.id===value.file);if(!f)throw Error('File id is not authorized');
  if(typeof value.replacement!=='string'||Buffer.byteLength(value.replacement)>16000||value.replacement.includes('\0')||!Number.isSafeInteger(value.start)||!Number.isSafeInteger(value.end))throw Error('Invalid edit payload');
  return f;
}
export function checkedRange(value,lines){
  if(value.start<1||value.start>lines.length+1||value.end<value.start-1||value.end>lines.length)throw Error('Line range is outside current source');
  return {begin:value.start-1,end:value.end,lines:value.replacement===''?[]:value.replacement.split('\n')};
}
export function applyEngineeringTransaction(raw,views){
  const value=parseEditJson(raw);
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).join(',')!=='edits'||!Array.isArray(value.edits)||value.edits.length<1||value.edits.length>MAX_TRANSACTION_EDITS)throw Error('Expected 1–8 operations in an edits array');
  const groups=new Map();
  let replacementBytes=0;
  for(const [i,op] of value.edits.entries()){
    try{
      const f=validateEditPayload(op,views);
      replacementBytes+=Buffer.byteLength(op.replacement);
      if(replacementBytes>32000)throw Error('Transaction replacement budget exceeds 32000 bytes');
      const group=groups.get(f.file)??{f,lines:f.content===null?[]:f.content.split('\n'),ranges:[]};
      const range=checkedRange(op,group.lines);
      if(range.begin!==range.end&&group.lines.slice(range.begin,range.end).join('\n')===op.replacement&&range.lines.length===range.end-range.begin)throw Error('Unchanged range');
      if(range.begin===range.end&&!range.lines.length)throw Error('Empty insertion');
      group.ranges.push(range);groups.set(f.file,group);
    }catch(error){throw Error('Operation '+(i+1)+': '+error.message);}
  }
  const changes=[];
  // Validate all ranges and build candidate text locally before returning any
  // change. Descending order prevents earlier inserts/deletes shifting later anchors.
  for(const {f,lines,ranges} of groups.values()){
    ranges.sort((a,b)=>a.begin-b.begin||a.end-b.end);
    for(let i=1;i<ranges.length;i++){
      const a=ranges[i-1],b=ranges[i];
      if(a.end>b.begin||a.begin===b.begin||a.end===b.begin&&(a.begin===a.end||b.begin===b.end))throw Error('Overlapping or ambiguous insertion boundary in '+f.id);
    }
    const result=[...lines];
    for(const range of [...ranges].reverse())result.splice(range.begin,range.end-range.begin,...range.lines);
    const content=result.join('\n');
    if(content===f.content||Buffer.byteLength(content)>16000)throw Error('Unchanged or oversized candidate in '+f.id);
    changes.push({file:f.file,content,before:digest(f.content??''),after:digest(content),operations:ranges.length});
  }
  return changes;
}
