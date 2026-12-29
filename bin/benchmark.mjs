// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// LIVE benchmark: no fabricated provider responses; each fixture runs actual assertions.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {createLocalEngineering} from '../src/engineering/index.js';
import {discoverLocalModels,localEndpoint} from '../src/engineering/provider.js';
import {homePath} from '../src/paths.js';
if(process.argv.slice(2).join(' ')!=='--confirm'){console.error('Usage: pwaf benchmark --confirm');process.exit(1);}
const signal=new AbortController();for(const name of ['SIGINT','SIGTERM'])process.once(name,()=>signal.abort(Error('Benchmark interrupted by operator')));
const cases=[
 {name:'python-bug',objective:'Correct add to return the sum for all integer inputs.',editable:['calc.py'],files:{'calc.py':'def add(a, b):\n    return a - b\n','verify.py':'from calc import add\nassert add(7, 3) == 10\nassert add(-2, 5) == 3\nassert add(0, 0) == 0\n'}},
 {name:'missing-module',objective:'Implement clamp(value, lower, upper) to constrain values to inclusive bounds.',editable:['limits.py'],files:{'verify.py':'from limits import clamp\nassert clamp(3, 0, 5) == 3\nassert clamp(-2, 0, 5) == 0\nassert clamp(9, 0, 5) == 5\n'}},
 {name:'multi-file',objective:'Fix scale and format_result so that scale doubles its input and format_result returns "result: <value>".',editable:['scale.py','formatting.py'],files:{'scale.py':'def scale(x):\n    return x + 1\n','formatting.py':'def format_result(x):\n    return str(x)\n','verify.py':'from scale import scale\nfrom formatting import format_result\nassert scale(7) == 14\nassert scale(-3) == -6\nassert format_result(5) == "result: 5"\nassert format_result(scale(3)) == "result: 6"\n'}},
 {name:'cross-file-contract',objective:'Make parse_record return a numeric quantity and make total multiply quantity by unit_price. Preserve the parse_record field names and correctly handle zero and negative quantities.',editable:['record.py','total.py'],files:{'record.py':'def parse_record(text):\n    name, quantity, unit_price = text.split(",")\n    return {"name": name, "quantity": quantity, "unit_price": int(unit_price)}\n','total.py':'from record import parse_record\ndef total(text):\n    record = parse_record(text)\n    return record["unit_price"] + int(record["quantity"])\n','verify.py':'from record import parse_record\nfrom total import total\nassert parse_record("bolt,3,7") == {"name": "bolt", "quantity": 3, "unit_price": 7}\nassert total("bolt,3,7") == 21\nassert total("bolt,0,9") == 0\nassert total("return,-2,7") == -14\n'}}
];
const engine=createLocalEngineering({onEvent:e=>console.error(e.event,e.attempt,e.status,e.detail?.slice(-160))});
const report={kind:'live-local-model',id:randomUUID(),startedAt:new Date().toISOString(),status:'blocked',endpoint:null,model:null,responseFormat:process.env.PWAF_LOCAL_RESPONSE_FORMAT??'schema',editStrategy:process.env.PWAF_LOCAL_EDIT_STRATEGY??'adaptive',passed:0,total:cases.length,results:[]};
let root;
try{
  if(!['adaptive','single'].includes(report.editStrategy))throw Error('PWAF_LOCAL_EDIT_STRATEGY must be adaptive or single');
  report.endpoint=localEndpoint(process.env.PWAF_LOCAL_URL??'http://127.0.0.1:8080/v1');
  const discovered=await discoverLocalModels({baseUrl:report.endpoint,signal:signal.signal});
  report.endpoint=discovered.endpoint;report.advertisedModels=discovered.models;
  const requested=process.env.PWAF_LOCAL_MODEL;
  if(requested&&!discovered.models.includes(requested))throw Error('PWAF_LOCAL_MODEL is not listed by the configured server');
  if(!requested&&discovered.models.length!==1)throw Error('Multiple model IDs are advertised; set PWAF_LOCAL_MODEL to one exact ID before running the benchmark');
  report.model=requested??discovered.models[0];
  console.error('Live benchmark · '+report.model+' · '+report.endpoint+' · '+report.responseFormat+' · '+report.editStrategy);
  root=fs.mkdtempSync(path.join(os.tmpdir(),'pwaf-live-benchmark-'));
  for(const t of cases){
    signal.signal.throwIfAborted();console.error('Case: '+t.name);
    const dir=path.join(root,t.name);fs.mkdirSync(dir);
    for(const [file,source] of Object.entries(t.files))fs.writeFileSync(path.join(dir,file),source);
    const git=args=>execFileSync('git',['-C',dir,...args],{stdio:'ignore'});git(['init','-q']);git(['add','.']);git(['-c','user.name=Benchmark','-c','user.email=benchmark@localhost','commit','-qm','Baseline']);
    const config={project:dir,objective:t.objective,editable:t.editable,context:['verify.py'],test:['python3','verify.py'],
      model:report.model,baseUrl:report.endpoint,responseFormat:report.responseFormat,editStrategy:report.editStrategy,attempts:8};
    const started=Date.now();const state=await engine.run(config,{confirm:true,signal:signal.signal});
    report.results.push({case:t.name,id:state.id,status:state.status,attempts:state.attemptsUsed,baseline:state.baseline?.status??null,
      attemptModes:state.attemptLog.map(a=>({attempt:a.attempt,mode:a.mode,status:a.status,changedFiles:a.changes?.length??(a.file?1:0),operations:a.changes?.reduce((sum,c)=>sum+c.operations,0)??(a.file?1:0)})),
      checks:state.checks.map(c=>({attempt:c.attempt,repeat:c.repeat??false,status:c.status,treeHash:c.treeHash,elapsedMs:c.elapsedMs})),
      resultDir:state.resultDir??null,resultHash:state.resultHash??null,verificationBackend:state.verificationBackend,inferenceBackend:state.inferenceBackend,
      elapsedMs:Date.now()-started,evidence:state.lastEvidence});
    console.error(t.name+' · '+state.status+' · '+state.attemptsUsed+' attempts');
    if(['blocked','interrupted'].includes(state.status))break;
  }
  report.passed=report.results.filter(r=>r.status==='checks-passed'&&r.baseline==='failed'&&r.verificationBackend==='bubblewrap'&&r.inferenceBackend==='local-loopback-http'&&r.checks.slice(-2).every(c=>c.status==='passed'&&c.treeHash===r.resultHash)&&r.checks.length>=2).length;
  report.status=signal.signal.aborted?'interrupted':report.passed===cases.length?'checks-passed':report.results.some(r=>r.status==='blocked')?'blocked':'not-passed';
}catch(error){report.status=signal.signal.aborted?'interrupted':'blocked';report.error=String(error.message).replace(/[\x00-\x1f\x7f]/g,' ').slice(0,2000);}
finally{if(root)fs.rmSync(root,{recursive:true,force:true});}
report.finishedAt=new Date().toISOString();
// Durable operator-owned report, including actual blocks and incomplete runs.
try{const stateRoot=homePath(['.local','state','pwaf'],{create:true});if(fs.statSync(stateRoot).mode&0o077)throw Error('PWAF state must be private');
  const reports=homePath(['.local','state','pwaf','benchmarks'],{create:true});if(fs.statSync(reports).mode&0o077)throw Error('Benchmark directory must be private');
  const output=path.join(reports,report.id+'.json');report.reportFile=output;fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
}catch(error){delete report.reportFile;report.persistenceError=String(error.message).slice(0,1000);report.status='blocked';}
console.log(JSON.stringify(report,null,2));if(report.status!=='checks-passed')process.exitCode=2;
