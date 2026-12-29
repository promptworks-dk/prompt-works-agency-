// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {randomBytes} from 'node:crypto';
import {homedir} from 'node:os';
import {join,dirname} from 'node:path';
import {mkdir} from 'node:fs/promises';
import {discoverJournal} from './ground-zerro/mission-control.mjs';
import {createDesktopHandoff} from './ground-zerro/desktop-handoff.mjs';
import {createEngineeringBridge} from '../src/engineering/studio-bridge.js';
if(process.env.PWAF_DESKTOP_PROFILE!==homedir())throw Error('Launch through pwaf studio, not directly.');
const engineeringOptions={root:dirname(homedir()),baseUrl:process.env.PWAF_LOCAL_URL??'http://127.0.0.1:8080/v1',defaultModel:process.env.PWAF_LOCAL_MODEL??'',key:process.env.PWAF_LOCAL_API_KEY??''};
// Keep the engineering credential in the bridge, not in inherited desktop/subprocess env.
delete process.env.PWAF_LOCAL_API_KEY;
const engineering=createEngineeringBridge(engineeringOptions);
const {createResearchStudio}=await import('./src/agency/index.js');
const storage=join(homedir(),'studio-state');
await mkdir(storage,{recursive:true,mode:0o700});
const handoff=createDesktopHandoff();
let studio,closing=false;
async function close(){if(closing)return;closing=true;try{await studio?.close();}finally{await engineering.close();handoff.clear();}}
try{
 const journalsConfig=await discoverJournal();
 studio=await createResearchStudio({schemaVersion:1,project:{name:'PWAF Agency Studio',framework:'PWAF'}},{directory:storage,token:randomBytes(32).toString('hex'),desktopHandoff:handoff,journalsConfig,engineering});
 const {port}=await studio.server.listen(0);
 process.once('SIGINT',()=>void close());process.once('SIGTERM',()=>void close());
 console.log('PWAF_STUDIO_URL http://127.0.0.1:'+port+'/#desktop='+handoff.issue()+'&view=home');
}catch(error){await close();console.error('PWAF Studio startup failed: '+error.message);process.exitCode=1;}
