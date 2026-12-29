#!/usr/bin/env node
// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {defaultStateRoot} from '../src/paths.js';
import {launchDesktop} from '../src/desktop.js';
const version=JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
import {createLocalEngineering} from '../src/engineering/index.js';
import {discoverLocalModels} from '../src/engineering/provider.js';
const args=process.argv.slice(2);const command=args.shift();const signal=new AbortController();
process.once('SIGINT',()=>signal.abort(Error('Interrupted by operator')));process.once('SIGTERM',()=>signal.abort(Error('Terminated by operator')));
const help=`PWAF · PromptWorks Agency Framework\n\n  pwaf --version\n  pwaf paths\n  pwaf models\n  pwaf missions\n  pwaf studio [--open|--stop|--status]\n  pwaf legazy [arguments]\n  pwaf journal-setup\n  pwaf benchmark --confirm\n  pwaf doctor CONFIG.json\n  pwaf run CONFIG.json --confirm\n  pwaf resume MISSION_ID --confirm\n  pwaf status MISSION_ID\n\nRun only committed source; model sees explicitly selected files. The checker uses Bubblewrap without external network access; no unrestricted fallback.\nSee docs/ENGINEERING.md for configuration and live benchmark.\n`;
const report=s=>({id:s.id,status:s.status,phase:s.phase,attempts:s.attemptsUsed,snapshot:s.snapshot,baseline:s.baseline,checks:s.checks,attemptLog:s.attemptLog,resultDir:s.resultDir,resultHash:s.resultHash,filesChanged:s.filesChanged,verificationBackend:s.verificationBackend,inferenceBackend:s.inferenceBackend,lastEvidence:s.lastEvidence});
try{
  if(!command||['help','--help','-h'].includes(command)){console.log(help);}
  else if(command==='--version'||command==='version'){if(args.length)throw Error('Unexpected arguments');console.log('PWAF '+version);}
  else if(command==='paths'){if(args.length)throw Error('Unexpected arguments');console.log(JSON.stringify({framework:'pwaf',version,state:defaultStateRoot(),entry:fileURLToPath(import.meta.url),servicesManaged:[]},null,2));}
  else if(command==='models'){if(args.length)throw Error('Usage: pwaf models');console.log(JSON.stringify(await discoverLocalModels({baseUrl:process.env.PWAF_LOCAL_URL??'http://127.0.0.1:8080/v1',signal:signal.signal}),null,2));}
  else if(command==='missions'){if(args.length)throw Error('Usage: pwaf missions');console.log(JSON.stringify(await createLocalEngineering().list(),null,2));}
  else if(['studio','legazy','journal-setup'].includes(command)){process.exitCode=await launchDesktop(command,args,signal.signal);}
  else if(command==='benchmark'){
    if(args.length!==1||args[0]!=='--confirm')throw Error('Usage: pwaf benchmark --confirm');
    const child=spawn(process.execPath,[fileURLToPath(new URL('./benchmark.mjs',import.meta.url)),'--confirm'],{stdio:'inherit'});
    signal.signal.addEventListener('abort',()=>child.kill('SIGTERM'),{once:true});
    process.exitCode=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code)=>resolve(code??2));});
  }
  else{
    const arg=args.shift();const confirm=args.length===1&&args[0]==='--confirm';if(!arg||args.length>(confirm?1:0)||!['doctor','run','resume','status'].includes(command)||confirm&&['doctor','status'].includes(command))throw Error('Invalid arguments; use --help');
    let lastEvent;let lastAt=Date.now();
    const engine=createLocalEngineering({onEvent:e=>{lastEvent=e;lastAt=Date.now();console.error(`[${e.id}] ${e.event} | attempt ${e.attempt} | ${e.status}${e.detail?' | '+e.detail.replace(/\s+/g,' ').slice(-220):''}`);}});
    const heartbeat=setInterval(()=>{if(lastEvent?.status==='running')console.error(`[${lastEvent.id}] waiting at ${lastEvent.event} (${Math.floor((Date.now()-lastAt)/1000)}s elapsed; no new result yet)`);},15000);heartbeat.unref();
    if(command==='doctor'){const result=await engine.doctor(JSON.parse(fs.readFileSync(arg,'utf8')),{signal:signal.signal});console.log(JSON.stringify(result,null,2));if(!result.ready)process.exitCode=2;}
    else{const result=command==='run'?await engine.run(JSON.parse(fs.readFileSync(arg,'utf8')),{confirm,signal:signal.signal}):command==='resume'?await engine.resume(arg,{confirm,signal:signal.signal}):await engine.status(arg);console.log(JSON.stringify(report(result),null,2));if(!['checks-passed','checks-passed-review-required'].includes(result.status))process.exitCode=2;}
  }
}catch(e){console.error('Engineering stopped:',String(e.message).replace(/[\x00-\x1f\x7f]/g,' '));process.exitCode=1;}
