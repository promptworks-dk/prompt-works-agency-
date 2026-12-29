// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
const root=fileURLToPath(new URL('../',import.meta.url));
function fixture(t){
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'pwaf-bg-'));
 const bin=path.join(home,'bin'),record=path.join(home,'opened.txt');fs.mkdirSync(bin);
 // Exercise actual detached launch and server lifecycles; substitute only
 // the external desktop browser opener to observe the URLs without GNOME.
 fs.writeFileSync(path.join(bin,'xdg-open'),'#!/bin/sh\nprintf "%s\\n" "$1" >> '+JSON.stringify(record)+'\n',{mode:0o700});
 const env={...process.env,HOME:home,PATH:bin+':'+process.env.PATH};
 const run=(...args)=>new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['bin/pwaf.mjs','studio',...args],{cwd:root,env,stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='';child.stdout.on('data',d=>stdout+=d);child.stderr.on('data',d=>stderr+=d);
  const timer=setTimeout(()=>{child.kill('SIGTERM');reject(Error('Launcher did not exit: '+stderr));},22000);
  child.once('error',e=>{clearTimeout(timer);reject(e);});child.once('exit',code=>{clearTimeout(timer);resolve({code,stdout,stderr});});
 });
 t.after(async()=>{try{await run('--stop');}finally{fs.rmSync(home,{recursive:true,force:true});}});
 return {home,record,run,dir:path.join(home,'.local/state/pwaf/studio-runtime')};
}
function urls(f){return fs.readFileSync(f.record,'utf8').trim().split('\n').map(s=>new URL(s));}
async function redeem(url){
 const r=await fetch(url.origin+'/desktop-session',{method:'POST',headers:{origin:url.origin,authorization:'Desktop '+url.hash.match(/desktop=([a-f0-9]{64})/)[1]}});
 assert.equal(r.status,200);return (await r.json()).token;
}
async function stopped(f,origin){
 const deadline=Date.now()+10000;
 while(Date.now()<deadline){
  const result=await f.run('--status');assert.equal(result.code,0,result.stderr);
  if(JSON.parse(result.stdout).status==='stopped'){await assert.rejects(fetch(origin+'/'));assert.equal(fs.existsSync(path.join(f.dir,'control.json')),false);return;}
  await delay(100);
 }
 throw Error('Studio did not stop');
}
test('detached Studio launcher exits, keeps UI available, reuses one instance, and shuts down without signaling a PID',async t=>{
 const f=fixture(t);
 const first=await f.run('--open');assert.equal(first.code,0,first.stderr);
 const [url]=urls(f);const token=await redeem(url);
 assert.equal((await fetch(url.origin+'/overview',{headers:{authorization:'Bearer '+token}})).status,200);
 const status=await f.run('--status');assert.equal(JSON.parse(status.stdout).status,'running');
 const metadata=path.join(f.dir,'control.json');
 const raw=fs.readFileSync(metadata,'utf8');const saved=JSON.parse(raw);
 assert.equal(fs.statSync(metadata).mode&0o077,0);assert.equal(saved.port,Number(url.port));assert.notEqual(saved.key,token);
 const log=fs.readFileSync(path.join(f.dir,'studio.log'),'utf8');assert.doesNotMatch(log,/#desktop=|Studio-Control/);
 // Repeated clicks and concurrent launchers get fresh one-use grants on the same origin.
 const launches=await Promise.all([f.run('--open'),f.run('--open')]);assert.ok(launches.every(r=>r.code===0),JSON.stringify(launches));
 const all=urls(f);assert.equal(all.length,3);assert.ok(all.every(x=>x.origin===url.origin));assert.equal(new Set(all.map(x=>x.hash)).size,3);
 await redeem(all[1]);await redeem(all[2]);
 const poster=await fetch(url.origin+'/agent-g0-poster.webp');assert.equal(poster.status,200);
 assert.deepEqual(Buffer.from(await poster.arrayBuffer()),fs.readFileSync(path.join(root,'desktop/assets/agent-g0-poster.webp')));
 // Browser token cannot acquire launcher grants, and unauthenticated, GET or
 // foreign-origin shutdown requests must not terminate Studio.
 assert.equal((await fetch(url.origin+'/desktop-control/open',{method:'POST',headers:{authorization:'Bearer '+token}})).status,401);
 assert.equal((await fetch(url.origin+'/desktop-control/status',{method:'POST',headers:{origin:url.origin,authorization:'Studio-Control '+saved.key}})).status,401);
 assert.equal((await fetch(url.origin+'/studio/stop',{method:'POST',headers:{origin:url.origin}})).status,401);
 assert.equal((await fetch(url.origin+'/studio/stop',{headers:{authorization:'Bearer '+token}})).status,405);
 assert.equal((await fetch(url.origin+'/studio/stop',{method:'POST',headers:{origin:'https://example.invalid',authorization:'Bearer '+token}})).status,403);
 assert.equal((await fetch(url.origin+'/studio/stop',{method:'POST',headers:{authorization:'Bearer '+token}})).status,403);
 const stop=await f.run('--stop');assert.equal(stop.code,0,stop.stderr);await stopped(f,url.origin);
 // Reopening starts a new process and new handoff, even after a stale valid record is left.
 fs.writeFileSync(metadata,raw,{mode:0o600});
 const restart=await f.run('--open');assert.equal(restart.code,0,restart.stderr);
 const next=urls(f).at(-1);assert.notEqual(next.hash,url.hash);
 const nextToken=await redeem(next);
 assert.equal((await fetch(next.origin+'/studio/stop',{method:'POST',headers:{origin:next.origin,authorization:'Bearer '+nextToken}})).status,202);
 await stopped(f,next.origin);
});
test('simultaneous cold launches share one background process and reject redirected control file',async t=>{
 const f=fixture(t);
 const initial=await Promise.all([f.run('--open'),f.run('--open')]);assert.ok(initial.every(r=>r.code===0),JSON.stringify(initial));
 const all=urls(f);assert.equal(all.length,2);assert.equal(all[0].origin,all[1].origin);
 await redeem(all[0]);await redeem(all[1]);await f.run('--stop');await stopped(f,all[0].origin);
 const foreign=path.join(f.home,'foreign'),control=path.join(f.dir,'control.json');
 fs.writeFileSync(foreign,'untouched',{mode:0o600});fs.symlinkSync(foreign,control);
 const denied=await f.run('--open');assert.notEqual(denied.code,0);assert.equal(fs.readFileSync(foreign,'utf8'),'untouched');assert.ok(fs.lstatSync(control).isSymbolicLink());
 fs.unlinkSync(control);
});
