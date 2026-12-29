// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {logo} from '../desktop/src/ui/Banner.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const assets=path.join(root,'desktop/assets');
const expected={
 'agency-logo.webp':'bbc7e1d4abb57e46dffe15c8bc4a7b2d66308aa3e44b8b9462cb0748c99d5f6c',
 'agency-home-art.webp':'1ccb5b2fd5227c11faaf388f9e513c91505b002374a3b4af76bbfd8e269ad427',
 'agent-g0.webp':'e60b96a3e7a472bbdfb188c605b25ee4b1ef048166d58972037efbbbe15c79a6',
 'agency-team.webp':'7bb4593e653e7a472429f92e87b0e14eaa468188ce7c620b260fc1ef95578bcf',
 'agency-studio-banner.webp':'fe884daca48370523c16d9ca48995a9e80cf883d5a4647a737cdd514fb99ff2a',
 'agent-g0-poster.webp':'944ea4f0be540ec2cdac6b8a2b66124b4d0d5a79e8083f23599015674daf1b1c',
 'legacy-interface-preview.webp':'515aa4c3d2f17fb0d8d4f9f6219ea7263e505e3c7ece1516eb0f8264a8060919'
};
test('supplied artwork is exact in all primary slots, including the terminal design reference',()=>{
 for(const [name,hash] of Object.entries(expected))assert.equal(sha(fs.readFileSync(path.join(assets,name))),hash,name);
 assert.equal(sha(fs.readFileSync(path.join(assets,'branding/agent-g0-poster.webp'))),expected['agent-g0-poster.webp']);
 for(const name of ['agency-studio-launcher.png','launcher-icon.png'])assert.equal(fs.readFileSync(path.join(assets,name)).subarray(1,4).toString(),'PNG');
 assert.equal(logo[0].length,35);
 assert.match(logo[0],/█████/);
 assert.equal(logo[0].slice(24,29),'█████','Z glyph exists, not C');
});
test('real Studio server: PWAF logo, every rebrand asset, session handoff, isolated state and authenticated overview',async t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'pwaf-studio-test-'));
 const legacy=path.join(home,'.promptworks-legacy');fs.mkdirSync(legacy);fs.writeFileSync(path.join(legacy,'config.json'),'unchanged');
 const child=spawn(process.execPath,['bin/pwaf.mjs','studio'],{cwd:root,env:{...process.env,HOME:home,PROMPT_WORKS_VAULT:'/should/not/read',G0_STUDIO_STATE_DIR:'/should/not/write',CODEX_HOME:legacy},stdio:['ignore','pipe','pipe']});
 t.after(async()=>{if(child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>{const timer=setTimeout(()=>{child.kill('SIGKILL');r();},4000);child.once('exit',()=>{clearTimeout(timer);r();});});}fs.rmSync(home,{recursive:true,force:true});});
 let output='',errors='';child.stderr.on('data',d=>errors+=d);
 const url=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('studio startup timeout: '+errors)),10000);
  child.stdout.on('data',d=>{output+=d;const match=output.match(/PWAF Agency Studio: (http:\/\/[^\s]+)/);if(match){clearTimeout(timer);resolve(new URL(match[1]));}});
  child.once('exit',code=>{clearTimeout(timer);reject(Error('studio exited '+code+' '+errors));});
 });
 const base=url.origin;const page=await fetch(base);assert.equal(page.status,200);const html=await page.text();
 assert.match(html,/id="navToggle"[^>]*><img[^>]+src="\/agency-logo.webp"/);
 assert.match(html,/PWAF — GROUND ZERRO/);assert.match(html,/id="navBackdrop"/);
 for(const name of ['agency-logo.webp','agency-team.webp','agency-studio-banner.webp','agency-home-art.webp','agent-g0.webp','agent-g0-orchestrator.webp','agent-g0-poster.webp','world-model-ground-zerro.webp','menu-agent.webp','menu-clover.webp','menu-astronaut.webp']){
  const r=await fetch(base+'/'+name);assert.equal(r.status,200,name);assert.deepEqual(Buffer.from(await r.arrayBuffer()),fs.readFileSync(path.join(assets,name)),name);
 }
 assert.equal((await fetch(base+'/overview')).status,401);
 const code=url.hash.match(/desktop=([a-f0-9]{64})/)[1];
 const handoff=()=>fetch(base+'/desktop-session',{method:'POST',headers:{origin:base,authorization:'Desktop '+code}});
 const connected=await handoff();assert.equal(connected.status,200);const {token}=await connected.json();
 assert.equal((await handoff()).status,401);
 const overview=await fetch(base+'/overview',{headers:{authorization:'Bearer '+token}});assert.equal(overview.status,200);
 assert.equal(fs.readFileSync(path.join(legacy,'config.json'),'utf8'),'unchanged');
 assert.ok(fs.existsSync(path.join(home,'.local/state/pwaf/desktop-home/studio-state/tasks.db')));
});
test('LEGAZY CLI advertises correct version and does not import original home configuration',t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'pwaf-legazy-test-'));t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const env={...process.env,HOME:home,PROMPT_WORKS_LEGACY_WINDOW:'1'};
 const run=(...args)=>spawnSync(process.execPath,['bin/pwaf.mjs','legazy',...args],{cwd:root,env,encoding:'utf8',timeout:10000});
 const help=run('--help');assert.equal(help.status,0,help.stderr);assert.match(help.stdout,/LEGAZY PWAF/);
 const version=run('--version');assert.equal(version.status,0,version.stderr);assert.match(version.stdout,/0\.1\.0-alpha\.5/);
 assert.ok(fs.existsSync(path.join(home,'.local/state/pwaf/desktop-home')));
 assert.ok(!fs.existsSync(path.join(home,'.promptworks-legacy')));
});
test('optional journal setup creates only a PWAF starter vault, never the existing Agency vault',t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'pwaf-journal-test-'));t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const original=path.join(home,'PromptWorks-G0/Obsidian/Prompt Works G0 Journals');fs.mkdirSync(original,{recursive:true});fs.writeFileSync(path.join(original,'Home.md'),'original');
 const result=spawnSync(process.execPath,['bin/pwaf.mjs','journal-setup'],{cwd:root,env:{...process.env,HOME:home},encoding:'utf8',timeout:15000});
 assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/PWAF journal starter vault/);
 assert.equal(fs.readFileSync(path.join(original,'Home.md'),'utf8'),'original');
 assert.ok(fs.existsSync(path.join(home,'.local/state/pwaf/desktop-home/PWAF-G0/Obsidian/Prompt Works G0 Journals/Home.md')));
});
