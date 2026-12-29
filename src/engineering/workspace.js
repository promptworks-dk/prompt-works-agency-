// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import fs from 'node:fs';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {IsolationGateway} from '../core/isolation.js';

export const digest = data => createHash('sha256').update(data).digest('hex');
const safePath = p => typeof p === 'string' && p.length <= 240 && /^[a-zA-Z0-9_.\/-]+$/.test(p) &&
  p.split('/').every(s => s && !['.','..','.git'].includes(s.toLowerCase())) && !p.startsWith('-');
export function checkedPath(p) { if (!safePath(p)) throw Error('Unsafe project path'); return p; }
export function editablePath(p) {
  checkedPath(p);
  // Only explicitly approved source files; acceptance tests/manifests are not writable.
  if (!/\.(?:py|js|mjs|cjs|ts|tsx|jsx|html|css|md|rs|go|c|h|cpp|hpp|java)$/i.test(p) ||
    p.split('/').some(s=>/^(?:test(?:s|data)?|__tests__|spec(?:s)?|fixtures?|\.\w+)$/i.test(s)) ||
    /(?:^|[._-])(?:test|spec)(?:[._-]|$)/i.test(path.basename(p)) || /^(?:conftest|setup|sitecustomize|usercustomize)\.py$/i.test(path.basename(p)))
    throw Error(`Not an editable source path: ${p}`);
  return p;
}
function git(root,args,limit=4*1024*1024) {
  const result=spawnSync('git',['-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false','--no-optional-locks','-C',root,...args],{
    env:{PATH:process.env.PATH||'/usr/bin:/bin',HOME:'/nonexistent',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_TERMINAL_PROMPT:'0'},timeout:15000,maxBuffer:limit});
  if (result.status!==0) throw Error(`Git ${args[0]} failed: ${String(result.stderr||result.error||'').slice(0,500)}`);
  return result.stdout;
}
export function importCommitted(project,base) {
  const root=fs.realpathSync(project);
  if (git(root,['rev-parse','--show-toplevel']).toString().trim()!==root) throw Error('Project must be a Git repository root');
  const commit=git(root,['rev-parse','--verify','HEAD']).toString().trim();
  const rows=git(root,['ls-tree','-r','-z',commit]).toString().split('\0').filter(Boolean);
  if (!rows.length || rows.length>1000) throw Error('Prototype supports 1–1000 committed files');
  fs.mkdirSync(base,{mode:0o700});
  let total=0;
  for(const row of rows){
    const match=/^(100644|100755) blob ([a-f0-9]{40,64})\t(.+)$/.exec(row);
    if(!match) throw Error('Only regular committed files supported (no symlinks/submodules)');
    const name=checkedPath(match[3]); const blob=git(root,['cat-file','blob',match[2]]);
    total+=blob.length; if(total>32*1024*1024) throw Error('Committed snapshot exceeds 32 MiB');
    const dest=path.join(base,name);fs.mkdirSync(path.dirname(dest),{recursive:true,mode:0o700});
    fs.writeFileSync(dest,blob,{flag:'wx',mode:match[1]==='100755'?0o700:0o600});
  }
  return {commit,files:rows.length,bytes:total,treeHash:treeDigest(base)};
}
export function treeDigest(root){
  const hash=createHash('sha256');let count=0,total=0;
  function walk(dir,relative=''){
    for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
      const p=relative?relative+'/'+entry.name:entry.name;checkedPath(p);const full=path.join(dir,entry.name);
      if(entry.isDirectory()) walk(full,p);
      else if(entry.isFile()) {const data=fs.readFileSync(full); if(++count>1000||(total+=data.length)>32*1024*1024)throw Error('Snapshot limit exceeded');hash.update(JSON.stringify([p,fs.statSync(full).mode&0o111,digest(data)]));}
      else throw Error('Snapshot contains non-regular file');
    }
  }walk(root);return hash.digest('hex');
}
export function sourceText(base,p){
  const full=path.join(base,checkedPath(p)); if(!fs.existsSync(full))return null;
  const bytes=fs.readFileSync(full);if(bytes.length>16000||bytes.includes(0))throw Error(`File too large or binary: ${p}`);
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
export function materialize(base,dir,edits){
  const cwd=fs.mkdtempSync(path.join(dir,'candidate-'));
  fs.cpSync(base,cwd,{recursive:true,force:true});
  for(const [name,content] of Object.entries(edits)){
    const dest=path.join(cwd,editablePath(name));fs.mkdirSync(path.dirname(dest),{recursive:true,mode:0o700});
    const mode=fs.existsSync(dest)?fs.statSync(dest).mode&0o777:0o600;
    fs.writeFileSync(dest,content,{mode});
  }
  return cwd;
}
export function sandboxArgs(cwd,argv){
  const args=['--unshare-all','--unshare-user','--disable-userns','--die-with-parent','--new-session','--cap-drop','ALL','--clearenv','--ro-bind','/usr','/usr'];
  for(const p of ['/bin','/sbin','/lib','/lib64']){
    if(!fs.existsSync(p))continue;
    if(fs.lstatSync(p).isSymbolicLink())args.push('--symlink',fs.readlinkSync(p),p);
    else args.push('--ro-bind',p,p);
  }
  if(fs.existsSync('/etc/ld.so.cache'))args.push('--ro-bind','/etc/ld.so.cache','/etc/ld.so.cache');
  args.push('--proc','/proc','--dev','/dev','--size','67108864','--tmpfs','/tmp','--ro-bind',cwd,'/workspace','--chdir','/workspace',
    '--setenv','HOME','/tmp','--setenv','PATH','/usr/bin:/bin:/usr/local/bin','--setenv','LANG','C.UTF-8','--setenv','CI','1','--setenv','PYTHONDONTWRITEBYTECODE','1','--',...argv);
  return args;
}
function launch(cwd,argv,signal){
  return new Promise(resolve=>{
    const start=performance.now(); let output='',size=0,reason=null,settled=false;
    const child=spawn('/usr/bin/bwrap',sandboxArgs(cwd,argv),{cwd,detached:true,stdio:['ignore','pipe','pipe'],env:{PATH:'/usr/bin:/bin',LANG:'C.UTF-8'}});
    const kill=()=>{try{process.kill(-child.pid,'SIGKILL');}catch{try{child.kill('SIGKILL');}catch{/* exited */}}};
    const abort=()=>{reason='cancelled or timed out';kill();};
    const finish=(code,sig)=>{if(settled)return;settled=true;signal?.removeEventListener('abort',abort);
      const blocked=reason||sig||code===null||/^bwrap:/m.test(output)||code===126||code===127;
      resolve({status:blocked?'blocked':code===0?'passed':'failed',exitCode:code,output:output.slice(-12000),elapsedMs:Math.round(performance.now()-start),...(reason?{reason}:{})});};
    for(const stream of [child.stdout,child.stderr])stream.on('data',chunk=>{size+=chunk.length;output=(output+chunk.toString()).slice(-16000);if(size>1024*1024){reason='checker output exceeds 1 MiB';kill();}});
    child.on('error',e=>{reason=e.message;finish(null,null);});child.on('close',finish);
    signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
  });
}
export function createSandboxChecker(){
  const gateway=new IsolationGateway({backend:{execute:({cwd,argv,signal})=>launch(cwd,argv,signal)}});
  return Object.freeze({
    async probe(cwd,argv,signal){
      const r=await gateway.execute({cwd,argv:['/bin/sh','-c','command -v "$1" >/dev/null && test ! -w /workspace && test -w /tmp','probe',argv[0]],signal});
      if(r.status!=='passed')throw Error('Bubblewrap/checker preflight failed; no project execution: '+r.output.slice(-1000));
      return r;
    },
    check: (cwd,argv,signal)=>gateway.execute({cwd,argv,signal})
  });
}
