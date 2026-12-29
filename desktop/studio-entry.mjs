// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {randomBytes} from 'node:crypto';
import {homedir} from 'node:os';
import {join,dirname} from 'node:path';
import {mkdir,readFile} from 'node:fs/promises';
import {discoverJournal} from './ground-zerro/mission-control.mjs';
import {createDesktopHandoff} from './ground-zerro/desktop-handoff.mjs';
import {createEngineeringBridge} from '../src/engineering/studio-bridge.js';
import {lockStudio,createStudioControl} from '../src/studio-control.js';
if(process.env.PWAF_DESKTOP_PROFILE!==homedir())throw Error('Launch through pwaf studio, not directly.');
const dir=join(dirname(homedir()),'studio-runtime');
if(process.env.PWAF_STUDIO_RUNTIME!==dir)throw Error('Missing private PWAF Studio runtime');
const version=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8')).version;
const engineeringOptions={root:dirname(homedir()),baseUrl:process.env.PWAF_LOCAL_URL??'http://127.0.0.1:8080/v1',defaultModel:process.env.PWAF_LOCAL_MODEL??'',key:process.env.PWAF_LOCAL_API_KEY??''};
delete process.env.PWAF_LOCAL_API_KEY;
const handoff=createDesktopHandoff();
let studio,engineering,control,release,closing;
function close(){
 if(closing)return closing;
 handoff.clear();
 closing=(async()=>{
   try{await studio?.close();}
   finally{try{await engineering?.close();}
     finally{try{await control?.close();}finally{release?.();release=undefined;}}}
 })();
 return closing;
}
function stop(){void close().catch(error=>{console.error('PWAF Studio shutdown failed: '+error.message);process.exitCode=1;});}
try{
 release=lockStudio(dir);
 engineering=createEngineeringBridge(engineeringOptions);
 control=createStudioControl({dir,version,handoff,isStopping:()=>!!closing,stop});
 const {createResearchStudio}=await import('./src/agency/index.js');
 const storage=join(homedir(),'studio-state');
 await mkdir(storage,{recursive:true,mode:0o700});
 const journalsConfig=await discoverJournal();
 studio=await createResearchStudio({schemaVersion:1,project:{name:'PWAF Agency Studio',framework:'PWAF'}},{directory:storage,token:randomBytes(32).toString('hex'),desktopHandoff:handoff,journalsConfig,engineering,desktopShutdown:stop,desktopControl:control});
 const {port}=await studio.server.listen(0);
 control.publish(port);
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
 // A detached instance never writes a one-time browser credential to its log.
 if(process.env.PWAF_STUDIO_BACKGROUND!=='1')console.log('PWAF_STUDIO_URL http://127.0.0.1:'+port+'/#desktop='+handoff.issue()+'&view=home');
 else console.log('PWAF Studio '+version+' ready on loopback.');
}catch(error){try{await close();}catch(e){console.error('PWAF shutdown: '+e.message);}console.error('PWAF Studio startup failed: '+error.message);process.exitCode=1;}
