// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Scripted HTTP model responses are test fixtures, not a local-model benchmark.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn,spawnSync,execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {createLocalEngineering} from '../src/engineering/index.js';
import {createEngineeringBridge} from '../src/engineering/studio-bridge.js';
import {discoverLocalModels} from '../src/engineering/provider.js';
const source=fileURLToPath(new URL('../',import.meta.url));
const model='fixture-local-coder',key='test-only-pwaf-key';
function fixture(t){
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'pwaf-studio-engineering-'));t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  const project=path.join(home,'project');fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,'calc.py'),'def add(a,b):\n    return a-b\n');
  fs.writeFileSync(path.join(project,'verify.py'),'from calc import add\nassert add(7,3)==10\nassert add(-2,5)==3\n');
  const git=(...args)=>execFileSync('git',['-C',project,...args],{stdio:'ignore'});git('init','-q');git('add','.');git('-c','user.name=Fixture','-c','user.email=fixture@localhost','commit','-qm','Baseline');
  return {home,project,root:path.join(home,'.local/state/pwaf'),config:{project,objective:'Fix addition',editable:['calc.py'],context:['verify.py'],test:['python3','verify.py'],model,attempts:5,wallMs:60000,requestMs:10000}};
}
const good=JSON.stringify({file:'f1',start:1,end:0,replacement:'def add(a,b):\n    return a+b\n'});
const goodRange=JSON.stringify({file:'f1',start:1,end:2,replacement:'def add(a,b):\n    return a+b'});
async function localServer(t,{hangFirst=false,redirectModels=false,answers=[goodRange]}={}){
  const calls=[];let entered;const first=new Promise(r=>entered=r);let index=0;
  const server=http.createServer(async(req,res)=>{
    assert.equal(req.headers.authorization,'Bearer '+key);
    if(req.url==='/v1/models'){
      if(redirectModels){res.writeHead(302,{location:'http://192.0.2.1/'}).end();return;}
      res.end(JSON.stringify({data:[{id:model},{id:model},{id:'other-local'},{id:null}]}));return;
    }
    if(req.url!=='/v1/chat/completions'){res.writeHead(404).end();return;}
    let body='';for await(const chunk of req)body+=chunk;
    calls.push(JSON.parse(body));entered();const i=index++;
    if(hangFirst&&i===0)return; // The real HTTP request is cancelled by Pause.
    res.end(JSON.stringify({model,choices:[{finish_reason:'stop',message:{content:answers[i-(hangFirst?1:0)]??goodRange}}],usage:{prompt_tokens:120,completion_tokens:20}}));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>{server.closeAllConnections();server.close();});
  return {calls,first,baseUrl:'http://127.0.0.1:'+server.address().port+'/v1'};
}
async function waitFor(fn,timeout=10000){const deadline=Date.now()+timeout;let v;while(Date.now()<deadline){v=await fn();if(v)return v;await delay(35);}throw Error('Timed out waiting for real mission state');}
const testChecker={async probe(){return {status:'passed'};},async check(cwd,argv){const r=spawnSync(argv[0],argv.slice(1),{cwd,encoding:'utf8',timeout:3000,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});return {status:r.status===0?'passed':r.status===null?'blocked':'failed',exitCode:r.status,output:r.stdout+r.stderr,elapsedMs:1};}};

test('discovery returns only actual unique model IDs, does not redirect and uses the explicit key',async t=>{
  const s=await localServer(t);assert.deepEqual(await discoverLocalModels({baseUrl:s.baseUrl,key}),{endpoint:s.baseUrl,models:[model,'other-local']});
  await assert.rejects(discoverLocalModels({baseUrl:'http://192.0.2.1:8080/v1',key}),/no remote routes/);
  const redirect=await localServer(t,{redirectModels:true});await assert.rejects(discoverLocalModels({baseUrl:redirect.baseUrl,key}),/HTTP 302/);
});

test('shared bridge: actual HTTP pause/resume, malformed response recovery, checker passes, exact candidate and immutable original',async t=>{
  const f=fixture(t),s=await localServer(t,{hangFirst:true,answers:['not-json',good]});
  const engineFactory=opts=>createLocalEngineering({...opts,checker:testChecker});
  const bridge=createEngineeringBridge({root:f.root,baseUrl:s.baseUrl,key,engineFactory});
  t.after(()=>bridge.close());
  assert.equal((await bridge.overview()).total,0);
  assert.deepEqual((await bridge.models()).models,[model,'other-local']);
  await assert.rejects(bridge.action({action:'start',config:f.config}),/confirmation/);
  await assert.rejects(bridge.action({action:'start',config:{...f.config,baseUrl:'http://127.0.0.1:9999/v1'},confirm:true}),/fixed/);
  const op=await bridge.action({action:'start',config:{...f.config,responseFormat:'json-object'},confirm:true});
  await s.first;
  const active=(await bridge.overview()).active;assert.equal(active.operationId,op.operationId);assert.ok(active.missionId);
  const reader=createLocalEngineering({root:f.root});
  assert.equal((await reader.status(active.missionId)).phase,'infer-pending');
  await assert.rejects(bridge.action({action:'start',config:f.config,confirm:true}),/already active/);
  await assert.rejects(bridge.action({action:'stop',operationId:'foreign',confirm:true}),/only the active/i);
  await bridge.action({action:'stop',operationId:op.operationId,confirm:true});
  await waitFor(async()=>!(await bridge.overview()).active);
  const paused=await reader.status(active.missionId);assert.equal(paused.status,'interrupted');assert.equal(paused.attemptsUsed,1);
  assert.equal((await bridge.overview()).total,1);
  await bridge.close();
  const reopened=createEngineeringBridge({root:f.root,baseUrl:s.baseUrl,key,engineFactory});t.after(()=>reopened.close());
  assert.equal((await reopened.overview()).missions[0].id,active.missionId);
  const other=createEngineeringBridge({root:f.root,baseUrl:'http://127.0.0.1:9999/v1',key,engineFactory});t.after(()=>other.close());
  await assert.rejects(other.action({action:'resume',missionId:active.missionId,confirm:true}),/exact local endpoint/);
  await reopened.action({action:'resume',missionId:active.missionId,confirm:true});
  await waitFor(async()=>!(await reopened.overview()).active);
  const state=await reopened.status(active.missionId);
  assert.equal(state.status,'checks-passed',state.lastEvidence);assert.equal(state.attempts,3);
  assert.equal(state.baseline.status,'failed');assert.deepEqual(state.checks.map(c=>c.status),['passed','passed']);
  assert.equal(state.checks[0].treeHash,state.resultHash);assert.equal(state.checks[1].treeHash,state.resultHash);
  assert.equal(state.verificationBackend,'host-configured');assert.equal(state.inferenceBackend,'local-loopback-http');
  assert.equal(state.attemptLog[0].status,'rejected-edit');assert.equal(state.attemptLog[1].mode,'whole');
  assert.ok(s.calls.every(c=>c.response_format.type==='json_object'));
  assert.equal(fs.readFileSync(path.join(f.project,'calc.py'),'utf8'),'def add(a,b):\n    return a-b\n');
  assert.equal(fs.readFileSync(path.join(state.resultDir,'calc.py'),'utf8'),'def add(a,b):\n    return a+b\n');
  assert.equal(JSON.stringify(await reader.status(state.id)).includes(key),false);
  await assert.rejects(reopened.action({action:'resume',missionId:state.id,confirm:true}),/terminal/);
});

test('invalid initialization cleans incomplete snapshot, mission list and status refuse redirected checkpoint',async t=>{
  const f=fixture(t),engine=createLocalEngineering({root:f.root,checker:testChecker});
  await assert.rejects(engine.run({...f.config,context:['missing.py']},{confirm:true}),/Missing context/);
  assert.equal((await engine.list()).total,0);
  assert.equal(fs.readdirSync(f.root).filter(n=>/^[a-f0-9-]{36}$/.test(n)).length,0);
  const foreign=path.join(f.home,'foreign'),id='00000000-0000-0000-0000-000000000001';fs.mkdirSync(foreign,{mode:0o700});
  fs.writeFileSync(path.join(foreign,id+'.json'),JSON.stringify({id,framework:'pwaf',schema:1}),{mode:0o600});fs.symlinkSync(foreign,path.join(f.root,id));
  assert.equal((await engine.list()).total,0);await assert.rejects(engine.status(id),/redirected or foreign/);
});

test('actual Studio HTTP routes: origin/bearer/confirmation, doctor, real production isolation and CLI-visible persistent mission',async t=>{
  const f=fixture(t),s=await localServer(t);
  const env={...process.env,HOME:f.home,PWAF_LOCAL_URL:s.baseUrl,PWAF_LOCAL_API_KEY:key,PWAF_LOCAL_MODEL:model};
  const child=spawn(process.execPath,['bin/pwaf.mjs','studio'],{cwd:source,env,stdio:['ignore','pipe','pipe']});
  let output='',errors='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>errors+=b);
  const exited=new Promise(r=>child.once('exit',r));
  t.after(async()=>{if(child.exitCode===null){child.kill('SIGTERM');await Promise.race([exited,delay(2500)]);if(child.exitCode===null){child.kill('SIGKILL');await exited;}}});
  const launch=await waitFor(()=>output.match(/http:\/\/127\.0\.0\.1:[0-9]+\/#desktop=[a-f0-9]{64}&view=home/)?.[0],12000);
  const u=new URL(launch),origin=u.origin;const code=u.hash.match(/desktop=([a-f0-9]{64})/)[1];
  assert.equal((await fetch(origin+'/engineering')).status,401);
  const handoff=await fetch(origin+'/desktop-session',{method:'POST',headers:{origin,authorization:'Desktop '+code}});assert.equal(handoff.status,200,errors);const {token}=await handoff.json();
  const headers={authorization:'Bearer '+token,'content-type':'application/json',origin};
  const call=(route,body,override={})=>fetch(origin+route,{method:body===undefined?'GET':'POST',headers:{...headers,...override},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const postBody={action:'start',config:f.config,confirm:true};
  assert.equal((await call('/engineering',postBody,{origin:'https://example.invalid'})).status,403);
  assert.equal((await fetch(origin+'/engineering',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(postBody)})).status,403);
  assert.equal((await call('/engineering',{...postBody,confirm:false})).status,409);
  assert.equal((await call('/engineering',{...postBody,config:{...f.config,baseUrl:'http://127.0.0.1:9999/v1'}})).status,409);
  assert.deepEqual((await (await call('/engineering/models')).json()).models,[model,'other-local']);
  const doc=await (await call('/engineering/doctor',f.config)).json();assert.equal(doc.inference.model,model);
  assert.equal(typeof doc.ready,'boolean');t.diagnostic('Production Bubblewrap readiness: '+JSON.stringify(doc.isolation));
  const result=await call('/engineering',postBody);assert.equal(result.status,202,await result.clone().text());
  const state=await waitFor(async()=>{const overview=await (await call('/engineering')).json();return !overview.active&&overview.last?.missionId?overview.last:null;});
  const mission=await (await call('/engineering/missions/'+state.missionId)).json();
  assert.equal(mission.verificationBackend,'bubblewrap');assert.equal(mission.inferenceBackend,'local-loopback-http');
  if(doc.ready){assert.equal(mission.status,'checks-passed',mission.lastEvidence);assert.equal(mission.checks.length,2);}
  else{assert.equal(mission.status,'blocked');assert.equal(mission.attempts,0);assert.equal(s.calls.length,0);assert.match(mission.lastEvidence,/Bubblewrap|preflight/);}
  assert.equal(JSON.stringify(mission).includes(key),false);
  const cli=spawnSync(process.execPath,['bin/pwaf.mjs','missions'],{cwd:source,env,encoding:'utf8'});assert.equal(cli.status,0,cli.stderr);assert.equal(JSON.parse(cli.stdout).missions[0].id,mission.id);
  const status=spawnSync(process.execPath,['bin/pwaf.mjs','status',mission.id],{cwd:source,env,encoding:'utf8'});assert.equal(JSON.parse(status.stdout).status,mission.status);
  const proc=spawn(process.execPath,['bin/pwaf.mjs','models'],{cwd:source,env,stdio:['ignore','pipe','pipe']});let modelOutput='';proc.stdout.on('data',d=>modelOutput+=d);assert.equal(await new Promise(r=>proc.on('exit',r)),0);assert.deepEqual(JSON.parse(modelOutput).models,[model,'other-local']);
  assert.equal(fs.readFileSync(path.join(f.project,'calc.py'),'utf8'),'def add(a,b):\n    return a-b\n');
});

test('explicit acceptance checker cannot be granted for editing (including ./ and sandbox absolute paths)',async t=>{
  const f=fixture(t);const engine=createLocalEngineering({root:f.root,checker:testChecker});
  for(const checker of ['verify.py','./verify.py','/workspace/verify.py']){
    await assert.rejects(engine.run({...f.config,editable:['verify.py'],context:[],test:['python3',checker]},{confirm:true}),/Acceptance checker path overlaps/);
  }
  assert.equal((await engine.list()).total,0);
});

test('one-command live benchmark refuses ambiguous model choice and persists honest blocked evidence',async t=>{
  const f=fixture(t),s=await localServer(t);const env={...process.env,HOME:f.home,PWAF_LOCAL_URL:s.baseUrl,PWAF_LOCAL_API_KEY:key};delete env.PWAF_LOCAL_MODEL;
  const proc=spawn(process.execPath,['bin/pwaf.mjs','benchmark','--confirm'],{cwd:source,env,stdio:['ignore','pipe','pipe']});
  let output='',errors='';proc.stdout.on('data',d=>output+=d);proc.stderr.on('data',d=>errors+=d);
  assert.equal(await new Promise(r=>proc.once('exit',r)),2,errors);const report=JSON.parse(output);
  assert.equal(report.status,'blocked');assert.equal(report.passed,0);assert.equal(report.total,4);assert.equal(report.editStrategy,'adaptive');assert.equal(report.results.length,0);
  assert.match(report.error,/Multiple model IDs/);assert.deepEqual(report.advertisedModels,[model,'other-local']);assert.equal(s.calls.length,0);
  assert.deepEqual(JSON.parse(fs.readFileSync(report.reportFile,'utf8')),report);assert.equal(fs.statSync(report.reportFile).mode&0o077,0);assert.equal(output.includes(key),false);
});
