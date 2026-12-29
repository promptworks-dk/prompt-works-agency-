// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {desktopProfile} from './desktop-profile.js';
import {studioRuntime,studioLog,studioRequest,studioStatus,isStudioUnavailable} from './studio-control.js';
const version=JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
const studioEntry=fileURLToPath(new URL('../desktop/studio-entry.mjs',import.meta.url));
function notify(message){
  console.error(message);
  const child=spawn('notify-send',['PWAF Agency Studio',message],{stdio:'ignore',detached:true});
  child.on('error',()=>{});child.unref();
}
async function openBrowser(url){
  const opener=spawn('xdg-open',[url],{stdio:'ignore',detached:true});opener.unref();
  // Most xdg-open implementations return immediately; some remain attached to
  // an already running browser. Do not retain the launching terminal.
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>resolve(),900);
    opener.once('error',e=>{clearTimeout(timer);reject(e);});
    opener.once('exit',code=>{clearTimeout(timer);code===0?resolve():reject(Error('Browser opener failed ('+code+')'));});
  });
}
async function backgroundStudio(dir,env,workspace,signal){
  let existing=await studioStatus(dir);
  if(existing.status==='stopping')throw Error('Studio is stopping; try opening it again after shutdown');
  if(existing.status==='running'&&existing.version!==version)throw Error('Studio '+existing.version+' is running. Stop it before opening '+version+'.');
  if(existing.status==='stopped'){
    const fd=studioLog(dir);
    try{
      const worker=spawn(process.execPath,[studioEntry],{env:{...env,PWAF_STUDIO_BACKGROUND:'1'},cwd:workspace,detached:true,stdio:['ignore',fd,fd]});
      worker.on('error',()=>{});worker.unref();
    }finally{fs.closeSync(fd);}
  }
  const deadline=Date.now()+15000;
  for(;;){
    signal?.throwIfAborted();
    try{
      const grant=await studioRequest(dir,'open');
      if(grant.version!==version)throw Error('A different PWAF Studio release is running; use pwaf studio --stop.');
      await openBrowser(grant.url);
      return 0;
    }catch(error){
      if(!isStudioUnavailable(error))throw error;
      if(Date.now()>=deadline)throw Error('Studio startup did not complete. Check '+path.join(dir,'studio.log')+'; if an older Studio is running, close its terminal first.');
      await delay(120,undefined,{signal});
    }
  }
}
async function stopStudio(dir,signal){
  const deadline=Date.now()+15000;
  for(;;){
    const status=await studioStatus(dir);
    if(status.status==='stopped'){console.log('PWAF Agency Studio is stopped.');return 0;}
    if(status.status==='running'){await studioRequest(dir,'stop');break;}
    if(status.status==='stopping')break;
    if(Date.now()>=deadline)throw Error('Studio is still starting. Try --stop again when ready.');
    await delay(120,undefined,{signal});
  }
  while(Date.now()<deadline){
    signal?.throwIfAborted();
    if((await studioStatus(dir)).status==='stopped'){console.log('PWAF Agency Studio stopped.');return 0;}
    await delay(120,undefined,{signal});
  }
  console.log('PWAF Agency Studio is still shutting down; check pwaf studio --status.');return 2;
}
export async function launchDesktop(command,args,signal){
  if(command==='studio'&&(args.length>1||args.length===1&&!['--open','--stop','--status'].includes(args[0])))throw Error('Usage: pwaf studio [--open|--stop|--status]');
  if(command==='journal-setup'&&args.length)throw Error('Usage: pwaf journal-setup');
  const {env,workspace}=desktopProfile();
  if(command==='studio'){
    for(const name of ['PWAF_LOCAL_URL','PWAF_LOCAL_MODEL','PWAF_LOCAL_API_KEY'])if(process.env[name]!==undefined)env[name]=process.env[name];
    const dir=studioRuntime();env.PWAF_STUDIO_RUNTIME=dir;
    if(args[0]==='--status'){console.log(JSON.stringify(await studioStatus(dir),null,2));return 0;}
    if(args[0]==='--stop')return stopStudio(dir,signal);
    if(args[0]==='--open'){
      try{return await backgroundStudio(dir,env,workspace,signal);}
      catch(error){notify(error.message);return 1;}
    }
    const status=await studioStatus(dir);
    if(status.status!=='stopped')throw Error('Studio already starting or running; use pwaf studio --open or --stop');
  }
  const entry=command==='studio'?studioEntry:fileURLToPath(new URL('../desktop/'+(command==='journal-setup'?'journal-entry.mjs':'legazy-entry.mjs'),import.meta.url));
  const child=spawn(process.execPath,[entry,...(command==='legazy'?args:[])],{env,cwd:command==='legazy'?process.cwd():workspace,stdio:command==='studio'?['ignore','pipe','inherit']:'inherit'});
  const stop=()=>child.kill(command==='legazy'?'SIGINT':'SIGTERM');signal?.addEventListener('abort',stop,{once:true});
  if(command==='studio'){
    const lines=createInterface({input:child.stdout});
    lines.on('line',line=>{
      const match=/^PWAF_STUDIO_URL (http:\/\/127\.0\.0\.1:[0-9]+\/#desktop=[a-f0-9]{64}&view=home)$/.exec(line);
      if(!match){console.log(line);return;}
      console.log('PWAF Agency Studio: '+match[1]+'\nForeground diagnostic mode: Ctrl+C to stop.');
    });
  }
  try{return await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code??(signal?.aborted?0:1)));});}
  finally{signal?.removeEventListener('abort',stop);}
}
