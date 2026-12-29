// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import fs from 'node:fs';
import path from 'node:path';
import {homePath} from './paths.js';

// All desktop compatibility data lives below the kernel's private PWAF root.
// HOME is changed only for the child process, never the launching shell.
export function desktopProfile(){
  const parts=['.local','state','pwaf','desktop-home'];
  const profile=homePath(parts,{create:true});
  if(fs.statSync(path.dirname(profile)).mode&0o077)throw Error('PWAF state root is not private');
  for(const name of ['.config','.cache','.local','tmp','workspace']){
    const dir=homePath([...parts,name],{create:true});
    if(fs.statSync(dir).mode&0o077)throw Error('Desktop profile directory is not private: '+dir);
  }
  for(const sub of ['share','state'])homePath([...parts,'.local',sub],{create:true});
  if(fs.statSync(profile).mode&0o077)throw Error('Desktop profile is not private');
  const env={};
  // Keep the terminal and OS desktop session available; do not inherit API
  // credentials, old Agency variables, project registry or external config.
  for(const name of ['PATH','LANG','LANGUAGE','TERM','COLORTERM','FORCE_COLOR','NO_COLOR','DISPLAY','WAYLAND_DISPLAY','DBUS_SESSION_BUS_ADDRESS','XAUTHORITY','XDG_RUNTIME_DIR','USER','LOGNAME','SHELL','TZ'])if(process.env[name]!==undefined)env[name]=process.env[name];
  for(const [name,value] of Object.entries(process.env))if(name.startsWith('LC_'))env[name]=value;
  Object.assign(env,{HOME:profile,XDG_CONFIG_HOME:path.join(profile,'.config'),XDG_CACHE_HOME:path.join(profile,'.cache'),XDG_DATA_HOME:path.join(profile,'.local/share'),XDG_STATE_HOME:path.join(profile,'.local/state'),TMPDIR:path.join(profile,'tmp'),CODEX_HOME:path.join(profile,'.pwaf-codex'),PWAF_DESKTOP_PROFILE:profile,PROVIDER_FALLBACK_ENABLED:'false',AUTO_INSTALL_OLLAMA:'false'});
  if(env.FORCE_COLOR)delete env.NO_COLOR;
  return {profile,env,workspace:path.join(profile,'workspace')};
}
