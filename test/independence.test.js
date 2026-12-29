// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import http from 'node:http';
import * as sdk from '../src/index.js';

const project=fileURLToPath(new URL('../',import.meta.url));
function fixture(t){
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'pwaf-home-'));
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  const env={...process.env,HOME:home,PATH:process.env.PATH,XDG_STATE_HOME:path.join(home,'agency-xdg-state'),PW_LOCAL_API_KEY:'legacy-token',PW_LOCAL_MODEL:'legacy-model',PW_LOCAL_URL:'http://127.0.0.1:8089/v1'};
  function put(relative,value){const f=path.join(home,relative);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,value);return f;}
  function run(command,args){return spawnSync(command,args,{cwd:project,env,encoding:'utf8',timeout:200000});}
  return {home,put,run,env,install:(...args)=>run('bash',['install.sh',...args]),cli:(...args)=>run(path.join(home,'.local/bin/pwaf'),args)};
}
const okay=r=>assert.equal(r.status,0,r.stderr+'\n'+r.stdout);
test('independent package exports reusable engineering primitives; no dependency on the original Agency package',()=>{
  const pkg=JSON.parse(fs.readFileSync(path.join(project,'package.json'),'utf8'));
  assert.equal(pkg.name,'@prompt-works/pwaf');assert.deepEqual(Object.keys(pkg.bin),['pwaf']);assert.ok(!Object.hasOwn(pkg.dependencies??{},'@prompt-works/agency'));
  for(const name of ['createLocalEngineering','applyEngineeringTransaction','TaskStore','GovernancePolicy','IsolationGateway','createLocalEngineeringProvider'])assert.equal(typeof sdk[name],'function');
});
test('side-by-side install, idempotent reinstall, CLI and unlink preserve original files and PWAF state',t=>{
  const f=fixture(t);
  const old=['.promptworks/local-engineering/original.json','.local/bin/promptworks','.local/bin/promptworks-legacy','.local/bin/promptworks-engineering','.local/share/promptworks/manifest.json','.config/systemd/user/promptworks.service','.local/share/applications/promptworks.desktop','agency-xdg-state/original'];
  for(const name of old)f.put(name,'original:'+name);
  okay(f.install());okay(f.install());
  assert.match(f.cli('--version').stdout,/^PWAF 0\.1\.0-alpha\.5/);const paths=f.cli('paths');okay(paths);
  assert.match(fs.readFileSync(path.join(f.home,'.local/share/applications/io.promptworks.PWAFAgencyStudio.desktop'),'utf8'),/agency-studio-launcher\.png/);assert.match(fs.readFileSync(path.join(f.home,'.local/share/applications/io.promptworks.PWAFAgencyStudio.desktop'),'utf8'),/^Terminal=false$/m);assert.match(fs.readFileSync(path.join(f.home,'.local/share/applications/io.promptworks.PWAFLEGAZY.desktop'),'utf8'),/^Terminal=true$/m);assert.equal(JSON.parse(paths.stdout).state,path.join(f.home,'.local/state/pwaf'));assert.deepEqual(JSON.parse(paths.stdout).servicesManaged,[]);
  const state=f.put('.local/state/pwaf/retained','PWAF state');
  fs.chmodSync(path.dirname(state),0o700);
  okay(f.install('--unlink'));
  assert.equal(fs.existsSync(path.join(f.home,'.local/bin/pwaf')),false);assert.equal(fs.existsSync(path.join(f.home,'.local/share/applications/io.promptworks.PWAFAgencyStudio.desktop')),false);
  assert.equal(fs.readFileSync(state,'utf8'),'PWAF state');okay(f.install());
  for(const name of old)assert.equal(fs.readFileSync(path.join(f.home,name),'utf8'),'original:'+name);
});
test('unrelated pwaf command is never overwritten or unlinked',t=>{
  const f=fixture(t);const original=f.put('.local/bin/pwaf','unrelated-command');
  assert.equal(f.install().status,1);assert.equal(f.install('--unlink').status,1);assert.equal(fs.readFileSync(original,'utf8'),'unrelated-command');
  assert.equal(fs.existsSync(path.join(f.home,'.local/share/pwaf')),false);
});
test('foreign release root and redirected state are refused',t=>{
  const f=fixture(t);const sentinel=f.put('.local/share/pwaf/foreign','keep');
  assert.equal(f.install().status,1);assert.equal(fs.readFileSync(sentinel,'utf8'),'keep');
  fs.rmSync(path.dirname(sentinel),{recursive:true});
  const old=f.put('.promptworks/local-engineering/old','keep');
  fs.mkdirSync(path.join(f.home,'.local/state'),{recursive:true});
  fs.symlinkSync(path.dirname(old),path.join(f.home,'.local/state/pwaf'));
  assert.equal(f.install().status,1);assert.equal(f.run(process.execPath,['bin/pwaf.mjs','paths']).status,1);
  assert.equal(fs.readFileSync(old,'utf8'),'keep');
});
test('same-version altered installed files are refused; original version remains intact',t=>{
  const f=fixture(t);okay(f.install());
  const file=path.join(f.home,'.local/share/pwaf/releases/0.1.0-alpha.5/README.md');
  fs.appendFileSync(file,'\nlocal alteration');
  assert.equal(f.install().status,1);assert.match(fs.readFileSync(file,'utf8'),/local alteration$/);
});
test('PWAF refuses original checkpoint even when explicitly supplied via SDK',async t=>{
  const f=fixture(t),id='00000000-0000-0000-0000-000000000001',root=path.join(f.home,'old-state');fs.mkdirSync(root,{mode:0o700});
  const store=new sdk.TaskStore(path.join(root,id));await store.save({id,schema:1,verificationBackend:'bubblewrap',inferenceBackend:'local-loopback-http'});
  const engine=sdk.createLocalEngineering({root});
  await assert.rejects(engine.status(id),/Not a PWAF mission/);
  await assert.rejects(engine.resume(id,{confirm:true}),/Invalid mission checkpoint/);
});
test('local HTTP uses only PWAF credentials, ignores legacy credential',async t=>{
  const seen=[];const srv=http.createServer((req,res)=>{seen.push(req.headers.authorization);res.end(JSON.stringify({data:[{id:'test'}]}));});
  await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>srv.close(resolve)));
  const prev=[process.env.PW_LOCAL_API_KEY,process.env.PWAF_LOCAL_API_KEY];
  t.after(()=>{for(const [i,name] of ['PW_LOCAL_API_KEY','PWAF_LOCAL_API_KEY'].entries())if(prev[i]===undefined)delete process.env[name];else process.env[name]=prev[i];});
  process.env.PW_LOCAL_API_KEY='legacy';delete process.env.PWAF_LOCAL_API_KEY;
  const config={baseUrl:'http://127.0.0.1:'+srv.address().port+'/v1',model:'test'};
  await sdk.createLocalEngineeringProvider(config).probe(AbortSignal.timeout(2000));
  process.env.PWAF_LOCAL_API_KEY='pwaf';await sdk.createLocalEngineeringProvider(config).probe(AbortSignal.timeout(2000));
  assert.deepEqual(seen,[undefined,'Bearer pwaf']);
});
test('unrelated GNOME launcher with the PWAF application ID is refused rather than replaced',t=>{
 const f=fixture(t);
 const foreign=f.put('.local/share/applications/io.promptworks.PWAFAgencyStudio.desktop','[Desktop Entry]\nName=Unrelated existing launcher\n');
 assert.equal(f.install().status,1);assert.equal(fs.readFileSync(foreign,'utf8'),'[Desktop Entry]\nName=Unrelated existing launcher\n');
 assert.equal(fs.existsSync(path.join(f.home,'.local/bin/pwaf')),false);
});
