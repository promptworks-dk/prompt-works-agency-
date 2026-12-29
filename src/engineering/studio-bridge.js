// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// The Studio submits explicit operator grants to the same kernel/storage as the CLI.
// No chat agent, browser token, inherited task queue or provider fallback is used.
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {createLocalEngineering,engineeringSummary,validateEngineeringConfig} from './index.js';
import {discoverLocalModels,localEndpoint} from './provider.js';

const resumable=new Set(['running','blocked','interrupted']);
const message=e=>String(e?.message??e).replace(/[\x00-\x1f\x7f]/g,' ').slice(0,2000);
function assertBody(body,keys){
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!keys.includes(k)))throw Error('Invalid engineering request');
}
// engineFactory is for trusted SDK hosts/tests only. The production Studio does not inject it.
export function createEngineeringBridge({root,baseUrl='http://127.0.0.1:8080/v1',key='',defaultModel='',engineFactory=createLocalEngineering}={}){
  if(typeof root!=='string'||!path.isAbsolute(root))throw Error('Explicit PWAF state root required');
  const endpoint=localEndpoint(baseUrl);
  let current=null,last=null,closing=false;
  const engine=engineFactory({root,localKey:key,onEvent:event=>{
    if(!current)return;
    current.missionId=event.id;current.lastEvent=event.event;current.attempt=event.attempt;
    current.lastEventAt=Date.now();current.evidence=event.detail??null;
  }});
  function view(op){
    if(!op)return null;
    const {controller,promise,...summary}=op;
    return structuredClone(summary);
  }
  function ensureOpen(){if(closing)throw Error('Engineering console is closing');}
  function ensureIdle(){ensureOpen();if(current)throw Error('A Studio engineering operation is already active');}
  function config(input){
    if(!input||typeof input.project!=='string'||!path.isAbsolute(input.project))throw Error('An absolute committed Git project path is required');
    if(input.baseUrl!==undefined&&localEndpoint(input.baseUrl)!==endpoint)throw Error('Endpoint is fixed by the Studio launcher; restart with PWAF_LOCAL_URL');
    return validateEngineeringConfig({...input,baseUrl:endpoint});
  }
  function begin(kind,work,missionId=null){
    ensureIdle();
    const op={operationId:randomUUID(),kind,missionId,status:'starting',startAt:Date.now(),lastEventAt:Date.now(),lastEvent:'starting',attempt:null,evidence:null,controller:new AbortController()};
    current=op;
    op.promise=new Promise(resolve=>setImmediate(resolve)).then(async()=>{
      op.status=op.controller.signal.aborted?'stopping':'running';
      const state=await work(op.controller.signal);op.missionId=state.id;
      op.status=state.status;op.lastEvent=state.lastEvent??state.phase;op.evidence=state.lastEvidence??null;
    }).catch(e=>{op.status=op.controller.signal.aborted?'interrupted':'failed-to-start';op.evidence=message(e);}).finally(()=>{
      op.finishedAt=Date.now();last=op;current=null;
    });
    return view(op);
  }
  return Object.freeze({
    async models(){ensureOpen();return {...await discoverLocalModels({baseUrl:endpoint,key}),defaultModel};},
    async overview({offset=0}={}){ensureOpen();return {endpoint,defaultModel,active:view(current),last:view(last),...await engine.list({limit:50,offset})};},
    async status(id){ensureOpen();return engineeringSummary(await engine.status(id));},
    async doctor(input){ensureIdle();return engine.doctor(config(input));},
    async action(body){
      assertBody(body,['action','config','missionId','operationId','confirm']);
      if(body.confirm!==true)throw Error('Explicit operator confirmation required');
      if(body.action==='start'){
        assertBody(body,['action','config','confirm']);const mission=config(body.config);
        return begin('start',signal=>engine.run(mission,{confirm:true,signal}));
      }
      if(body.action==='resume'){
        assertBody(body,['action','missionId','confirm']);ensureIdle();
        const s=await engine.status(body.missionId);
        if(!resumable.has(s.status))throw Error('Mission is terminal and cannot be resumed');
        if(s.config?.baseUrl!==endpoint)throw Error('Restart Studio with the mission’s exact local endpoint before resuming');
        return begin('resume',signal=>engine.resume(s.id,{confirm:true,signal}),s.id);
      }
      if(body.action==='stop'){
        assertBody(body,['action','operationId','confirm']);ensureOpen();
        if(!current||current.operationId!==body.operationId)throw Error('Only the active Studio-owned operation can be stopped');
        current.status='stopping';current.controller.abort(Error('Paused by operator'));
        return view(current);
      }
      throw Error('Unknown engineering action');
    },
    async close(){closing=true;const op=current;if(op){op.controller.abort(Error('Studio is closing'));await op.promise;}}
  });
}
