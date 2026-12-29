// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Local, same-user control channel for independently namespaced PWAF Studio.
// Uses its existing IPv4 loopback server and a private capability record.
// No PID-file signaling, shell commands, extra listener, or systemd unit.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {homePath} from './paths.js';
import {desktopLaunchURL,validateDesktopLaunchURL} from '../desktop/ground-zerro/desktop-control.mjs';
const commands=new Set(['open','status','stop']);
const recordName='control.json';
function privateRuntime(dir){
  const st=fs.lstatSync(dir);
  if(!st.isDirectory()||st.uid!==process.getuid()||(st.mode&0o077)!==0)throw Error('Unsafe PWAF Studio runtime directory');
  return path.join(dir,recordName);
}
export function studioRuntime(){
  const dir=homePath(['.local','state','pwaf','studio-runtime'],{create:true});
  if(fs.statSync(path.dirname(dir)).mode&0o077)throw Error('PWAF state root is not private');
  privateRuntime(dir);return dir;
}
function privateFile(file,flags){
  const fd=fs.openSync(file,flags|fs.constants.O_NOFOLLOW,0o600);
  try{const st=fs.fstatSync(fd);if(!st.isFile()||st.uid!==process.getuid()||(st.mode&0o077)!==0)throw Error('Unsafe PWAF Studio runtime file');return fd;}
  catch(error){fs.closeSync(fd);throw error;}
}
export function studioLog(dir){privateRuntime(dir);return privateFile(path.join(dir,'studio.log'),fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_APPEND);}
export function lockStudio(dir){
  privateRuntime(dir);const file=path.join(dir,'owner.db');
  fs.closeSync(privateFile(file,fs.constants.O_WRONLY|fs.constants.O_CREAT));
  const owner=new DatabaseSync(file);
  try{owner.exec('PRAGMA busy_timeout=0; BEGIN IMMEDIATE;');}
  catch(error){owner.close();if(error.errcode===5||error.errcode===6||/database is locked/i.test(error.message)){const e=Error('PWAF Studio already starting or running');e.code='STUDIO_LOCKED';throw e;}throw error;}
  return ()=>owner.close();
}
function ownerActive(dir){try{const release=lockStudio(dir);release();return false;}catch(e){if(e.code==='STUDIO_LOCKED')return true;throw e;}}
function readRecord(dir){
  const file=privateRuntime(dir),fd=privateFile(file,fs.constants.O_RDONLY);
  try{
    if(fs.fstatSync(fd).size>1024)throw Error('Invalid Studio control record');
    const r=JSON.parse(fs.readFileSync(fd,'utf8'));
    if(r.framework!=='pwaf-studio'||typeof r.version!=='string'||!Number.isInteger(r.port)||r.port<1||r.port>65535||!/^[a-f0-9]{64}$/.test(r.key))throw Error('Invalid Studio control record');
    return r;
  }finally{fs.closeSync(fd);}
}
function missing(){const e=Error('PWAF Studio is not ready');e.code='ENOENT';return e;}
export async function studioRequest(dir,command){
  if(!commands.has(command))throw Error('Invalid Studio control request');
  // Do not send an expired capability to a stale port if the writer is gone.
  if(!ownerActive(dir))throw missing();
  const record=readRecord(dir);
  return new Promise((resolve,reject)=>{
    const req=http.request({hostname:'127.0.0.1',port:record.port,path:'/desktop-control/'+command,method:'POST',
      headers:{authorization:'Studio-Control '+record.key,'content-length':'0'},agent:false,signal:AbortSignal.timeout(1500)},res=>{
      let buffer='';
      res.on('data',chunk=>{buffer+=chunk.toString('utf8');if(buffer.length>1024)res.destroy(Error('Invalid Studio control response'));});
      res.on('error',reject);res.on('aborted',()=>reject(Error('Studio control response interrupted')));
      res.on('end',()=>{
        try{
          const r=JSON.parse(buffer);
          if(res.statusCode!==200&&res.statusCode!==202)throw Error(r.error??'Studio control request failed');
          if(command==='open')validateDesktopLaunchURL(r.url,'home');
          else if(command==='status'&&(!['running','stopping'].includes(r.status)||typeof r.version!=='string'))throw Error('Invalid Studio status');
          else if(command==='stop'&&r.status!=='stopping')throw Error('Invalid Studio stop response');
          resolve(r);
        }catch(error){reject(error);}
      });
    });
    req.on('error',reject);req.end();
  });
}
export function isStudioUnavailable(error){return ['ENOENT','ECONNREFUSED','ECONNRESET'].includes(error?.code);}
export async function studioStatus(dir){
  if(!ownerActive(dir)){try{readRecord(dir);}catch(e){if(e.code!=='ENOENT')throw e;}return {status:'stopped'};}
  try{return await studioRequest(dir,'status');}
  catch(error){if(!isStudioUnavailable(error))throw error;return {status:!ownerActive(dir)?'stopped':error.code==='ENOENT'?'starting':'stopping'};}
}
// Exactly one instance holds the SQLite owner lock across its entire lifetime.
export function createStudioControl({dir,version,handoff,isStopping,stop}){
  const file=privateRuntime(dir);
  // Only a valid, private record from a previously terminated owner is removed.
  try{readRecord(dir);fs.unlinkSync(file);}catch(e){if(e.code!=='ENOENT')throw e;}
  const key=randomBytes(32).toString('hex'),expected=Buffer.from('Studio-Control '+key);
  let port=null,published=false;
  return {
    publish(value){
      desktopLaunchURL(value,'0'.repeat(64),'home');port=value;
      const temp=file+'.'+randomBytes(8).toString('hex')+'.tmp';
      try{fs.writeFileSync(temp,JSON.stringify({framework:'pwaf-studio',version,port,key}),{flag:'wx',mode:0o600});fs.renameSync(temp,file);published=true;}
      finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
    },
    handle(req){
      const respond=(status,body,after)=>({status,body,after});
      const actual=Buffer.from(req.headers.authorization??'');
      if(req.headers.origin!==undefined||actual.length!==expected.length||!timingSafeEqual(expected,actual))return respond(401,{error:'Unauthorized'});
      if(req.method!=='POST')return respond(405,{error:'POST required'});
      if(req.headers['transfer-encoding']!==undefined||(req.headers['content-length']!==undefined&&req.headers['content-length']!=='0'))return respond(400,{error:'No body accepted'});
      const command=req.url.slice('/desktop-control/'.length);
      if(!commands.has(command)||port===null)return respond(404,{error:'Invalid control request'});
      if(command==='status')return respond(200,{status:isStopping()?'stopping':'running',version,port});
      if(command==='stop')return respond(202,{status:'stopping'},stop);
      if(isStopping())return respond(409,{error:'Studio is stopping; reopen when shutdown completes'});
      try{return respond(200,{url:desktopLaunchURL(port,handoff.issue(),'home'),version});}catch{return respond(409,{error:'Studio launch unavailable'});}
    },
    close(){if(published){const r=readRecord(dir);if(r.key!==key)throw Error('Control record changed during shutdown');fs.unlinkSync(file);published=false;}}
  };
}
