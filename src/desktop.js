// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
import {desktopProfile} from './desktop-profile.js';
export async function launchDesktop(command,args,signal){
  if(command==='studio'&&(args.length>1||args.length===1&&args[0]!=='--open'))throw Error('Usage: pwaf studio [--open]');
  if(command==='journal-setup'&&args.length)throw Error('Usage: pwaf journal-setup');
  const {env,workspace}=desktopProfile();
  if(command==='studio')for(const name of ['PWAF_LOCAL_URL','PWAF_LOCAL_MODEL','PWAF_LOCAL_API_KEY'])if(process.env[name]!==undefined)env[name]=process.env[name];
  const entry=fileURLToPath(new URL('../desktop/'+(command==='studio'?'studio-entry.mjs':command==='journal-setup'?'journal-entry.mjs':'legazy-entry.mjs'),import.meta.url));
  const child=spawn(process.execPath,[entry,...(command==='legazy'?args:[])],{env,cwd:command==='legazy'?process.cwd():workspace,stdio:command==='studio'?['ignore','pipe','inherit']:'inherit'});
  const stop=()=>child.kill(command==='legazy'?'SIGINT':'SIGTERM');signal?.addEventListener('abort',stop,{once:true});
  if(command==='studio'){
    const lines=createInterface({input:child.stdout});
    lines.on('line',line=>{
      const match=/^PWAF_STUDIO_URL (http:\/\/127\.0\.0\.1:[0-9]+\/#desktop=[a-f0-9]{64}&view=home)$/.exec(line);
      if(!match){console.log(line);return;}
      console.log('PWAF Agency Studio: '+match[1]+'\nPress Ctrl+C in this terminal to stop Studio.');
      if(args.includes('--open')){
        const opener=spawn('xdg-open',[match[1]],{stdio:'ignore',detached:true});
        opener.on('error',()=>console.error('Could not open browser automatically; copy the URL above.'));opener.unref();
      }
    });
  }
  try{return await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>resolve(code??(signal?.aborted?0:1)));});}
  finally{signal?.removeEventListener('abort',stop);}
}
