// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// LIVE benchmark: no fabricated provider responses; each fixture runs actual assertions.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {createLocalEngineering} from '../src/agency/local-engineering/index.js';
const model=process.env.PW_LOCAL_MODEL;
if(!model||!process.argv.includes('--confirm')){console.error('Usage: PW_LOCAL_MODEL=<exact model id> npm run engineering:benchmark -- --confirm\nOptional PW_LOCAL_URL=http://127.0.0.1:8080/v1');process.exit(1);}
const root=fs.mkdtempSync(path.join(os.tmpdir(),'pw-live-benchmark-'));
const cases=[
 {name:'python-bug',objective:'Correct add to return the sum for all integer inputs.',editable:['calc.py'],files:{'calc.py':'def add(a, b):\n    return a - b\n','verify.py':'from calc import add\nassert add(7, 3) == 10\nassert add(-2, 5) == 3\nassert add(0, 0) == 0\n'}},
 {name:'missing-module',objective:'Implement clamp(value, lower, upper) to constrain values to inclusive bounds.',editable:['limits.py'],files:{'verify.py':'from limits import clamp\nassert clamp(3, 0, 5) == 3\nassert clamp(-2, 0, 5) == 0\nassert clamp(9, 0, 5) == 5\n'}},
 {name:'multi-file',objective:'Fix scale and format_result so that scale doubles its input and format_result returns "result: <value>".',editable:['scale.py','formatting.py'],files:{'scale.py':'def scale(x):\n    return x + 1\n','formatting.py':'def format_result(x):\n    return str(x)\n','verify.py':'from scale import scale\nfrom formatting import format_result\nassert scale(7) == 14\nassert scale(-3) == -6\nassert format_result(5) == "result: 5"\nassert format_result(scale(3)) == "result: 6"\n'}}
];
const engine=createLocalEngineering({onEvent:e=>console.error(e.event,e.attempt,e.status,e.detail?.slice(-160))});const results=[];
try{for(const t of cases){const dir=path.join(root,t.name);fs.mkdirSync(dir);for(const [file,source] of Object.entries(t.files))fs.writeFileSync(path.join(dir,file),source);const git=args=>execFileSync('git',['-C',dir,...args],{stdio:'ignore'});git(['init','-q']);git(['add','.']);git(['-c','user.name=Benchmark','-c','user.email=benchmark@localhost','commit','-qm','Baseline']);
 const config={project:dir,objective:t.objective,editable:t.editable,context:['verify.py'],test:['python3','verify.py'],model,baseUrl:process.env.PW_LOCAL_URL??'http://127.0.0.1:8080/v1',attempts:8};
 const state=await engine.run(config,{confirm:true});results.push({case:t.name,id:state.id,status:state.status,attempts:state.attemptsUsed,baseline:state.baseline?.status,confirmed:state.checks.filter(c=>c.status==='passed').length,resultDir:state.resultDir,evidence:state.lastEvidence});console.log(JSON.stringify(results.at(-1),null,2));if(state.status==='blocked')break;
}}finally{fs.rmSync(root,{recursive:true,force:true});}
const passed=results.filter(r=>r.status==='checks-passed').length;console.log(JSON.stringify({kind:'live-local-model',model,passed,total:cases.length,results},null,2));if(passed!==cases.length)process.exitCode=2;
