// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {homedir} from 'node:os';
if(process.env.PWAF_DESKTOP_PROFILE!==homedir())throw Error('Launch through pwaf legazy, not directly.');
process.env.PWAF_DESKTOP_LEGACY_WINDOW='1';
const {run}=await import('./src/cli.js');
const args=process.argv.slice(2);
try{
  if(args.length===0)await run([...process.argv.slice(0,2),...(process.stdin.isTTY&&process.stdout.isTTY?['--provider','chatgpt','chat']:['--help'])]);
  else await run(process.argv);
}catch(error){console.error('LEGAZY PWAF: '+error.message);process.exitCode=1;}
