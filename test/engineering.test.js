// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import http from 'node:http';import {execFileSync,spawnSync} from 'node:child_process';
import {createLocalEngineering,applyEngineeringEdit,applyEngineeringTransaction,validateEngineeringConfig} from '../src/engineering/index.js';
import {createLocalEngineeringProvider,localEndpoint} from '../src/engineering/provider.js';
import {createSandboxChecker,sandboxArgs,importCommitted,treeDigest} from '../src/engineering/workspace.js';
const model='fixture-model';
function fixture(t,files={'calc.mjs':'export const add=(a,b)=>a-b;\n','verify.mjs':"import assert from 'node:assert/strict';import {add} from './calc.mjs';assert.equal(add(7,3),10);assert.equal(add(-2,5),3);\n"}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pwaf-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const project=path.join(dir,'project');fs.mkdirSync(project);for(const [file,data] of Object.entries(files)){fs.mkdirSync(path.dirname(path.join(project,file)),{recursive:true});fs.writeFileSync(path.join(project,file),data);}
 const git=args=>execFileSync('git',['-C',project,...args],{stdio:'ignore'});git(['init','-q']);git(['add','.']);git(['-c','user.name=Fixture','-c','user.email=fixture@localhost','commit','-qm','Baseline']);
 return {dir,project,root:path.join(dir,'state'),config:{project,objective:'Fix addition',editable:['calc.mjs'],context:['verify.mjs'],test:['node','verify.mjs'],model,attempts:5,wallMs:30000}};
}
// Deliberately test-only backend: real fixture tests, no assertion of OS isolation.
const checker={async probe(){return {status:'passed'};},async check(cwd,argv){const r=spawnSync(process.execPath,argv.slice(1),{cwd,encoding:'utf8',timeout:3000});return {status:r.status===0?'passed':r.status===null?'blocked':'failed',exitCode:r.status,output:r.stdout+r.stderr};}};
const edit=(file,replacement,start=1,end=0)=>JSON.stringify({file,start,end,replacement});
function scripted(outputs){let n=0;return ()=>({async probe(){return {model};},async complete(){const item=outputs[n++];if(item instanceof Error)throw item;if(typeof item==='function')return item();return {text:item};}});}
async function server(t,replies,{redirect=false}={}){
 const requests=[];let i=0;const srv=http.createServer(async(req,res)=>{if(req.url==='/v1/models'){res.end(JSON.stringify({data:[{id:model}]}));return;}if(redirect){res.writeHead(302,{location:'http://192.0.2.1/'}).end();return;}let body='';for await(const chunk of req)body+=chunk;requests.push(JSON.parse(body));res.setHeader('content-type','application/json');res.end(JSON.stringify({model,choices:[{finish_reason:'stop',message:{content:replies[i++]}}],usage:{prompt_tokens:120,completion_tokens:20}}));});
 await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>srv.close(resolve)));return {baseUrl:`http://127.0.0.1:${srv.address().port}/v1`,requests};
}

test('real loopback HTTP, malformed response recovery, real failing-to-passing fixture checks, untouched original',async t=>{
 const f=fixture(t),s=await server(t,['not json',edit('f1','export const add=(a,b)=>a+b;\n')]);
 const engine=createLocalEngineering({root:f.root,checker});const state=await engine.run({...f.config,baseUrl:s.baseUrl},{confirm:true});
 assert.equal(state.status,'checks-passed',state.lastEvidence);assert.equal(state.verificationBackend,'host-configured');assert.equal(state.attemptsUsed,2);assert.equal(state.baseline.status,'failed');assert.deepEqual(state.checks.map(x=>x.status),['passed','passed']);assert.equal(state.attemptLog[0].status,'rejected-edit');assert.equal(state.attemptLog[1].mode,'whole');assert.equal(s.requests.length,2);assert.equal(s.requests[0].response_format.type,'json_schema');assert.equal(s.requests[0].max_tokens,1800);assert.equal(s.requests[0].model,model);
 assert.equal(fs.readFileSync(path.join(f.project,'calc.mjs'),'utf8'),'export const add=(a,b)=>a-b;\n');assert.equal(fs.readFileSync(path.join(state.resultDir,'calc.mjs'),'utf8'),'export const add=(a,b)=>a+b;\n');assert.equal(treeDigest(state.resultDir),state.resultHash);assert.equal((await engine.status(state.id)).status,'checks-passed');
});
test('missing module then second file repair uses real checker and persists intermediate changes',async t=>{
 const f=fixture(t,{'other.mjs':'export const plus=x=>x-1;\n','verify.mjs':"import assert from 'node:assert/strict';import {double} from './missing.mjs';import {plus} from './other.mjs';assert.equal(double(4),8);assert.equal(plus(4),5);"});
 const engine=createLocalEngineering({root:f.root,checker,providerFactory:scripted([edit('f1','export const double=x=>x*2;\n'),edit('f2','export const plus=x=>x+1;',1,1)])});
 const state=await engine.run({...f.config,editable:['missing.mjs','other.mjs'],editStrategy:'single'},{confirm:true});assert.equal(state.status,'checks-passed',state.lastEvidence);assert.equal(state.checks[0].status,'failed');assert.equal(state.checks.at(-1).status,'passed');assert.equal(fs.existsSync(path.join(f.project,'missing.mjs')),false);assert.equal(Object.keys(state.edits).length,2);
});
test('unauthorized edits, test paths and invalid ranges rejected; exhausted does not deliver',async t=>{
 const f=fixture(t);assert.throws(()=>validateEngineeringConfig({...f.config,editable:['test/calc.mjs']}),/Not an editable/);assert.throws(()=>validateEngineeringConfig({...f.config,editable:['../else.js']}),/Unsafe/);assert.throws(()=>applyEngineeringEdit(edit('f1','x',99,99),[{id:'f1',file:'calc.mjs',content:'a'}],'range'),/outside/);
 const engine=createLocalEngineering({root:f.root,checker,providerFactory:scripted([edit('../verify.mjs','evil'),edit('f9','evil')])});const state=await engine.run({...f.config,attempts:2},{confirm:true});assert.equal(state.status,'exhausted');assert.equal(state.resultDir,undefined);assert.equal(state.checks.length,0);assert.equal(state.attemptLog.length,2);
});
test('interrupted inference consumes budget and resume restores committed snapshot without replay',async t=>{
 const f=fixture(t);const controller=new AbortController();let called=0;const providerFactory=()=>({async probe(){},async complete(){called++;if(called===1){controller.abort();return {text:'ignored'};}return {text:edit('f1','export const add=(a,b)=>a+b;',1,1)};}});
 const engine=createLocalEngineering({root:f.root,checker,providerFactory});const interrupted=await engine.run(f.config,{confirm:true,signal:controller.signal});assert.equal(interrupted.status,'interrupted');assert.equal(interrupted.phase,'infer-pending');assert.equal(interrupted.attemptsUsed,1);
 const resumed=await engine.resume(interrupted.id,{confirm:true});assert.equal(resumed.status,'checks-passed',resumed.lastEvidence);assert.equal(called,2);assert.equal(resumed.attemptsUsed,2);
});
test('green baseline requires human review even when repeated checks pass',async t=>{
 const f=fixture(t,{'calc.mjs':'export const add=(a,b)=>a+b;\n','verify.mjs':"import assert from 'node:assert/strict';import {add} from './calc.mjs';assert.equal(add(2,3),5);"});const engine=createLocalEngineering({root:f.root,checker,providerFactory:scripted([edit('f1','export const add=(a,b)=>a+b; // comment',1,1)])});const state=await engine.run(f.config,{confirm:true});assert.equal(state.status,'checks-passed-review-required',state.lastEvidence);assert.equal(state.baseline.status,'passed');
});
test('strict local endpoint rejects remote addresses and redirects without fallback',async t=>{
 for(const url of ['https://127.0.0.1:8080/v1','http://localhost:8080/v1','http://127.0.0.1:8080/v1?x=1','http://192.0.2.1:8080/v1'])assert.throws(()=>localEndpoint(url));
 const s=await server(t,[],{redirect:true});const p=createLocalEngineeringProvider({baseUrl:s.baseUrl,model});await p.probe(AbortSignal.timeout(1000));await assert.rejects(p.complete({system:'x',prompt:'y',schema:{type:'object'},maxTokens:128,signal:AbortSignal.timeout(1000)}),/HTTP 302/);
});
test('explicit approval, snapshot integrity, and no retry of terminal state',async t=>{
 const f=fixture(t);let calls=0;const engine=createLocalEngineering({root:f.root,checker,providerFactory:()=>({async probe(){},async complete(){calls++;return {text:edit('f1','bad',99,99)};}})});
 await assert.rejects(engine.run(f.config),/Explicit host approval/);const s=await engine.run({...f.config,attempts:1},{confirm:true});assert.equal(s.status,'exhausted');assert.equal(calls,1);await engine.resume(s.id,{confirm:true});assert.equal(calls,1);
});
test('checker mutation is rejected; source repo stays unchanged',async t=>{
 const f=fixture(t);const engine=createLocalEngineering({root:f.root,providerFactory:scripted([]),checker:{...checker,async check(cwd){fs.writeFileSync(path.join(cwd,'verify.mjs'),'');return {status:'passed',exitCode:0,output:''};}}});const s=await engine.run(f.config,{confirm:true});assert.equal(s.status,'blocked');assert.match(s.lastEvidence,/altered candidate/);assert.ok(fs.readFileSync(path.join(f.project,'verify.mjs'),'utf8').includes('assert.equal'));
});
test('sandbox has read-only workspace, clean environment, network and PID isolation; real preflight fails closed if unavailable',async t=>{
 const f=fixture(t);const base=path.join(f.dir,'base');importCommitted(f.project,base);const args=sandboxArgs(base,['python3','verify.py']);for(const arg of ['--unshare-all','--disable-userns','--clearenv','--die-with-parent','--new-session'])assert.ok(args.includes(arg));assert.ok(args.some((arg,i)=>arg==='--ro-bind'&&args[i+1]===base&&args[i+2]==='/workspace'));assert.ok(!args.includes('--share-net'));
 const sandbox=createSandboxChecker();try{await sandbox.probe(base,['python3'],AbortSignal.timeout(3000));t.diagnostic('Real Bubblewrap preflight passed');}catch(e){assert.match(e.message,/preflight failed/);t.diagnostic('Real Bubblewrap unavailable; no project execution: '+e.message);}
});
test('blocked checker preflight never invokes model or executes candidate',async t=>{const f=fixture(t);let called=0;const engine=createLocalEngineering({root:f.root,providerFactory:()=>({async probe(){called++;},async complete(){called++;}}),checker:{async probe(){throw Error('Isolation unavailable');},async check(){called++;}}});const s=await engine.run(f.config,{confirm:true});assert.equal(s.status,'blocked');assert.equal(called,0);assert.equal(s.attemptsUsed,0);});

test('pending candidate resumes verification without regenerating the accepted edit',async t=>{
 const f=fixture(t),controller=new AbortController();let checks=0,calls=0;
 const backend={async probe(){},async check(cwd,argv){checks++;if(checks===2){controller.abort();return {status:'blocked',exitCode:null,output:'interrupted'};}return checker.check(cwd,argv);}};
 const engine=createLocalEngineering({root:f.root,checker:backend,providerFactory:()=>({async probe(){},async complete(){calls++;return {text:edit('f1','export const add=(a,b)=>a+b;',1,1)};}})});
 const s=await engine.run(f.config,{confirm:true,signal:controller.signal});assert.equal(s.status,'interrupted');assert.equal(s.phase,'candidate-pending');const resumed=await engine.resume(s.id,{confirm:true});assert.equal(resumed.status,'checks-passed',resumed.lastEvidence);assert.equal(calls,1);assert.equal(resumed.attemptsUsed,1);
});
test('first passing checker followed by failure is not delivered as verified',async t=>{
 const f=fixture(t);let checks=0;const engine=createLocalEngineering({root:f.root,providerFactory:scripted([edit('f1','export const add=(a,b)=>a+b;',1,1)]),checker:{...checker,async check(cwd,argv){checks++;if(checks===3)return {status:'failed',exitCode:1,output:'flaky confirmation'};return checker.check(cwd,argv);}}});const s=await engine.run({...f.config,attempts:1},{confirm:true});assert.equal(s.status,'exhausted');assert.equal(s.resultDir,undefined);assert.deepEqual(s.checks.map(x=>x.status),['passed','failed']);
});
test('tampered committed snapshot prevents resumption and never submits a new model request',async t=>{
 const f=fixture(t);let calls=0;const engine=createLocalEngineering({root:f.root,providerFactory:()=>({async probe(){calls++;},async complete(){calls++;}}),checker:{async probe(){throw Error('blocked');}}});const s=await engine.run(f.config,{confirm:true});assert.equal(s.status,'blocked');fs.writeFileSync(path.join(f.root,s.id,'base','calc.mjs'),'tampered');await assert.rejects(engine.resume(s.id,{confirm:true}),/integrity mismatch/);assert.equal(calls,0);
});
test('one mission per private state root; competing run rejected',async t=>{
 const f=fixture(t);let release,entered;const waiting=new Promise(r=>entered=r);const blocker=new Promise(r=>release=r);const engine=createLocalEngineering({root:f.root,providerFactory:scripted([]),checker:{async probe(){entered();await blocker;throw Error('blocked');}}});const pending=engine.run(f.config,{confirm:true});await waiting;try{await assert.rejects(engine.run(f.config,{confirm:true}),/Another local engineering operation/);}finally{release();await pending;}
});
test('duplicate candidate is not checked twice and cannot claim completion',async t=>{
 const f=fixture(t);const engine=createLocalEngineering({root:f.root,checker,providerFactory:scripted([edit('f1','export const add=(a,b)=>a*b;',1,1),edit('f1','export const add=(a,b)=>a*b;',1,1)])});const s=await engine.run({...f.config,attempts:2},{confirm:true});assert.equal(s.status,'exhausted');assert.equal(s.checks.length,1);assert.equal(s.attemptLog.at(-1).status,'rejected-edit');
});

const transaction=(...edits)=>JSON.stringify({edits});
const operation=(file,start,end,replacement)=>({file,start,end,replacement});
test('transaction validates all source-coordinate ranges and applies disjoint edits without line shifts',()=>{
 const views=[{id:'f1',file:'a.py',content:'a\nb\nc\nd\n'},{id:'f2',file:'new.py',content:null}];
 const changed=applyEngineeringTransaction(transaction(operation('f1',4,4,'D'),operation('f1',2,2,'B1\nB2'),operation('f2',1,0,'new\n')),views);
 assert.deepEqual(changed.map(({file,content,operations})=>({file,content,operations})),[{file:'a.py',content:'a\nB1\nB2\nc\nD\n',operations:2},{file:'new.py',content:'new\n',operations:1}]);
 assert.equal(views[0].content,'a\nb\nc\nd\n');assert.equal(views[1].content,null);
 for(const ops of [
  [operation('f1',1,2,'x'),operation('f1',2,3,'y')],
  [operation('f1',1,1,'X'),operation('f1',2,1,'insert')],
  [operation('f1',2,1,'insert'),operation('f1',2,1,'other')],
  [operation('f2',1,0,'one'),operation('f2',1,0,'two')],
 ])assert.throws(()=>applyEngineeringTransaction(transaction(...ops),views),/Overlapping or ambiguous/);
 assert.throws(()=>applyEngineeringTransaction(transaction(operation('f1',1,1,'a')),views),/Unchanged/);
 assert.throws(()=>applyEngineeringTransaction(transaction(operation('f2',1,0,'')),views),/Empty insertion/);
 assert.throws(()=>applyEngineeringTransaction(transaction(operation('f1',1,1,'z'),operation('f9',1,1,'bad')),views),/Operation 2: File id is not authorized/);
 assert.throws(()=>applyEngineeringTransaction(transaction(...Array.from({length:9},()=>operation('f1',1,1,'z'))),views),/1–8/);
 assert.throws(()=>applyEngineeringTransaction(transaction(operation('f1',1,1,'😀'.repeat(5000))),views),/Invalid edit payload/);
 assert.throws(()=>applyEngineeringTransaction(JSON.stringify({edits:[],commands:['x']}),views),/Expected/);
});
test('adaptive multi-file mission stages one atomic change set, actual HTTP and independent checker pass twice',async t=>{
 const f=fixture(t,{'a.mjs':'export const double=x=>x+1;\n','b.mjs':'export const label=x=>String(x);\n','verify.mjs':"import assert from 'node:assert/strict';import {double} from './a.mjs';import {label} from './b.mjs';assert.equal(double(4),8);assert.equal(label(double(4)),'result: 8');"});
 const modelServer=await server(t,[transaction(operation('f1',1,1,'export const double=x=>x*2;'),operation('f2',1,1,'export const label=x=>\x60result: ${x}\x60;'))]);
 const kernel=createLocalEngineering({root:f.root,checker});
 const s=await kernel.run({...f.config,editable:['a.mjs','b.mjs'],baseUrl:modelServer.baseUrl},{confirm:true});
 assert.equal(s.status,'checks-passed',s.lastEvidence);assert.equal(s.attemptsUsed,1);assert.equal(s.attemptLog[0].mode,'transaction');assert.equal(s.attemptLog[0].changes.length,2);
 assert.equal(s.checks.length,2);assert.ok(s.checks.every(c=>c.status==='passed'&&c.treeHash===s.resultHash));
 assert.equal(modelServer.requests[0].response_format.json_schema.schema.properties.edits.maxItems,8);
 assert.equal(JSON.parse(modelServer.requests[0].messages[1].content).mode,'transaction');
 assert.equal(fs.readFileSync(path.join(f.project,'a.mjs'),'utf8'),'export const double=x=>x+1;\n');
 assert.equal(fs.readFileSync(path.join(f.project,'b.mjs'),'utf8'),'export const label=x=>String(x);\n');
 assert.equal(treeDigest(s.resultDir),s.resultHash);
});
test('invalid second operation discards entire change set; adaptive retry retains checker diagnostics',async t=>{
 const f=fixture(t,{'a.mjs':'export const add=(a,b)=>a-b;\n','b.mjs':'export const helper=1;\n','verify.mjs':"import assert from 'node:assert/strict';import {add} from './a.mjs';assert.equal(add(7,3),10);"});
 let i=0;const observed=[];
 const providerFactory=()=>({async probe(){},async complete(input){observed.push(JSON.parse(input.prompt));return {text:[transaction(operation('f1',1,1,'export const add=(a,b)=>a+b;'),operation('f9',1,1,'evil')),edit('f1','export const add=(a,b)=>a+b;',1,1)][i++]};}});
 const engine=createLocalEngineering({root:f.root,checker,providerFactory});
 const s=await engine.run({...f.config,editable:['a.mjs','b.mjs']},{confirm:true});
 assert.equal(s.status,'checks-passed',s.lastEvidence);assert.equal(s.attemptsUsed,2);assert.equal(s.attemptLog[0].status,'rejected-edit');assert.equal(s.attemptLog[1].mode,'range');assert.equal(s.checks.length,2);
 assert.match(observed[1].files[0].source,/a-b/);assert.match(observed[1].lastEvidence,/Operation 2/);assert.match(observed[1].checkerEvidence,/Baseline failed/);assert.match(observed[1].checkerEvidence,/AssertionError/);
 assert.deepEqual(s.filesChanged.map(f=>f.file),['a.mjs']);
});
test('adaptive single-file retries range then whole then transaction without losing baseline',async t=>{
 const f=fixture(t);const calls=[];
 const providerFactory=()=>({async probe(){},async complete(input){calls.push(JSON.parse(input.prompt));return {text:['bad',edit('f1','bad',99,99),transaction(operation('f1',1,1,'export const add=(a,b)=>a+b;'))][calls.length-1]};}});
 const s=await createLocalEngineering({root:f.root,checker,providerFactory}).run(f.config,{confirm:true});
 assert.equal(s.status,'checks-passed',s.lastEvidence);assert.deepEqual(calls.map(c=>c.mode),['range','whole','transaction']);
 assert.ok(calls.every(c=>c.checkerEvidence.includes('Baseline failed')));assert.equal(s.attemptLog.at(-1).changes[0].operations,1);
});
test('interrupted atomic candidate resumes as one persisted change set without replaying inference',async t=>{
 const f=fixture(t,{'a.mjs':'export const add=(a,b)=>a-b;\n','b.mjs':'export const n=1;\n','verify.mjs':"import assert from 'node:assert/strict';import {add} from './a.mjs';import {n} from './b.mjs';assert.equal(add(n,3),5);"});
 let calls=0,checks=0;const controller=new AbortController();
 const backend={async probe(){},async check(cwd,argv){checks++;if(checks===2){controller.abort();return {status:'blocked',exitCode:null,output:'pause'};}return checker.check(cwd,argv);}};
 const engine=createLocalEngineering({root:f.root,checker:backend,providerFactory:()=>({async probe(){},async complete(){calls++;return {text:transaction(operation('f1',1,1,'export const add=(a,b)=>a+b;'),operation('f2',1,1,'export const n=2;'))};}})});
 const s=await engine.run({...f.config,editable:['a.mjs','b.mjs']},{confirm:true,signal:controller.signal});
 assert.equal(s.status,'interrupted');assert.equal(s.phase,'candidate-pending');assert.equal(Object.keys(s.edits).length,2);
 const resumed=await engine.resume(s.id,{confirm:true});assert.equal(resumed.status,'checks-passed',resumed.lastEvidence);assert.equal(calls,1);assert.equal(resumed.attemptsUsed,1);assert.equal(resumed.filesChanged.length,2);
});
test('legacy saved mission without strategy resumes in single-edit compatibility mode',async t=>{
 const f=fixture(t),controller=new AbortController();let calls=0;
 const providerFactory=()=>({async probe(){},async complete(input){calls++;if(calls===1){controller.abort();return {text:'bad'};}assert.equal(JSON.parse(input.prompt).mode,'range');return {text:edit('f1','export const add=(a,b)=>a+b;',1,1)};}});
 const engine=createLocalEngineering({root:f.root,checker,providerFactory});const s=await engine.run(f.config,{confirm:true,signal:controller.signal});
 const file=path.join(f.root,s.id,s.id+'.json');const checkpoint=JSON.parse(fs.readFileSync(file,'utf8'));delete checkpoint.config.editStrategy;delete checkpoint.lastCheckerEvidence;fs.writeFileSync(file,JSON.stringify(checkpoint));
 const r=await engine.resume(s.id,{confirm:true});assert.equal(r.status,'checks-passed',r.lastEvidence);assert.equal(calls,2);assert.equal(r.attemptLog[0].mode,'range');
});
test('failed candidate diagnostic survives a rejected whole edit; valid transaction repairs current view',async t=>{
 const f=fixture(t),calls=[];
 const providerFactory=()=>({async probe(){},async complete(input){calls.push(JSON.parse(input.prompt));return {text:[edit('f1','export const add=(a,b)=>a*b;',1,1),'invalid JSON',transaction(operation('f1',1,1,'export const add=(a,b)=>a+b;'))][calls.length-1]};}});
 const s=await createLocalEngineering({root:f.root,checker,providerFactory}).run(f.config,{confirm:true});
 assert.equal(s.status,'checks-passed',s.lastEvidence);assert.deepEqual(calls.map(c=>c.mode),['range','whole','transaction']);
 assert.match(calls[2].lastEvidence,/Malformed JSON/);assert.match(calls[2].checkerEvidence,/Checker failed/);assert.match(calls[2].checkerEvidence,/AssertionError/);
 assert.match(calls[2].files[0].source,/a\*b/);assert.deepEqual(s.checks.map(c=>c.status),['failed','passed','passed']);
});
