// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// Keep default namespaces under the operator's real home; never follow a
// redirected subdirectory into another framework's state or install tree.
export function homeDirectory(){return fs.realpathSync(os.homedir());}
export function homePath(parts,{create=false,mode=0o700}={}){
  let current=homeDirectory();
  for(const part of parts){
    if(!/^[a-zA-Z0-9._-]+$/.test(part)||part==='.'||part==='..')throw Error('Invalid PWAF home path');
    current=path.join(current,part);
    if(!fs.existsSync(current)&&create){
      try{fs.mkdirSync(current,{mode});}catch(e){if(e.code!=='EEXIST')throw e;}
    }
    try{const st=fs.lstatSync(current);if(!st.isDirectory()||st.isSymbolicLink()||st.uid!==process.getuid())throw Error('Refusing redirected or foreign directory: '+current);}
    catch(e){if(e.code==='ENOENT'&&!create)continue;throw e;}
  }
  return current;
}
export function defaultStateRoot(){
  return homePath(['.local','state','pwaf'],{create:false});
}
