// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {homePath,defaultStateRoot} from '../src/paths.js';
const source=fileURLToPath(new URL('../',import.meta.url));
const pkg=JSON.parse(fs.readFileSync(path.join(source,'package.json'),'utf8'));
const version=pkg.version;
const marker='PWAF standalone install v1\n';
const selected=['bin','src','docs','desktop','package.json','package-lock.json','README.md','LICENSE','PROVENANCE.md'];
const desktopMarker='# PWAF standalone launcher v1';
const launcherNames=['io.promptworks.PWAFAgencyStudio.desktop','io.promptworks.PWAFLEGAZY.desktop'];
function validateDesktopEntry(file){const st=stat(file);if(st&&(!st.isFile()||st.uid!==process.getuid()||!fs.readFileSync(file,'utf8').startsWith(desktopMarker+'\n')))throw Error('Refusing to overwrite unrelated desktop entry: '+file);return !!st;}
function desktopQuote(value){return '"'+value.replaceAll('%','%%').replace(/[\\"`$]/g,c=>'\\'+c)+'"';}
function desktopValue(value){if(/[\r\n\0]/.test(value))throw Error('Invalid launcher path');return value.replaceAll('\\','\\\\');}
function installDesktopEntry(file,{name,icon,link,args,terminal=true}){validateDesktopEntry(file);const entry=desktopMarker+'\n[Desktop Entry]\nType=Application\nName='+name+'\nExec='+desktopValue(desktopQuote(process.execPath)+' '+desktopQuote(link)+' '+args)+'\nIcon='+desktopValue(icon)+'\nTerminal='+terminal+'\nStartupNotify=false\nCategories=Development;\n';const tmp=file+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(tmp,entry,{flag:'wx',mode:0o644});fs.renameSync(tmp,file);}finally{if(stat(tmp))fs.unlinkSync(tmp);}}
function stat(p){try{return fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function ownedDir(p){const s=stat(p);if(!s?.isDirectory()||s.uid!==process.getuid()||(s.mode&0o022)!==0)throw Error('Unsafe installation directory: '+p);}
function digestTree(root){
  const hash=createHash('sha256');
  function visit(relative){
    const p=path.join(root,relative);const s=fs.lstatSync(p);
    if(s.isDirectory())for(const item of fs.readdirSync(p).sort())visit(path.join(relative,item));
    else if(s.isFile()){hash.update(JSON.stringify([relative,s.mode&0o111,createHash('sha256').update(fs.readFileSync(p)).digest('hex')]));}
    else throw Error('Refusing non-regular release content: '+p);
  }
  for(const name of selected)visit(name);
  return hash.digest('hex');
}
function ownedRoot(root){
  ownedDir(root);
  const p=path.join(root,'.pwaf-owner');const s=stat(p);
  if(!s?.isFile()||s.uid!==process.getuid()||fs.readFileSync(p,'utf8')!==marker)throw Error('Existing directory does not belong to PWAF: '+root);
}
function ownsLink(link,root){
  const s=stat(link);if(!s)return false;
  if(!s.isSymbolicLink()||s.uid!==process.getuid())throw Error('Refusing to overwrite existing command: '+link);
  const target=fs.readlinkSync(link);const rel=path.relative(path.join(root,'releases'),target);
  if(!path.isAbsolute(target)||!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.]+)?\/bin\/pwaf\.mjs$/.test(rel))throw Error('Existing command is not managed by PWAF: '+link);
  ownedRoot(root);ownedDir(path.dirname(path.dirname(target)));
  if(!stat(target)?.isFile())throw Error('Existing PWAF command target is invalid: '+target);
  return true;
}
try{
  const args=process.argv.slice(2);
  if(args.length>1||args.length===1&&args[0]!=='--unlink')throw Error('Usage: bash install.sh [--unlink]');
  const [major,minor]=process.versions.node.split('.').map(Number);
  if(major<22||major===22&&minor<5)throw Error('Node.js >=22.5 required (24 recommended)');
  if(process.platform!=='linux'||process.getuid()===0)throw Error('Install PWAF on Linux as your normal user; do not use sudo');
  if(pkg.name!=='@prompt-works/pwaf'||!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.]+)?$/.test(version))throw Error('Invalid PWAF release package');
  const root=homePath(['.local','share','pwaf']),bin=homePath(['.local','bin']),link=path.join(bin,'pwaf');
  const old=ownsLink(link,root);
  const applicationDir=homePath(['.local','share','applications']);
  const launchers=launcherNames.map(name=>path.join(applicationDir,name));
  for(const entry of launchers)validateDesktopEntry(entry);
  if(args[0]==='--unlink'){
    if(old)fs.unlinkSync(link);
    for(const entry of launchers)if(validateDesktopEntry(entry))fs.unlinkSync(entry);
    console.log('PWAF command unlinked. Installed releases and mission data retained.');process.exit(0);
  }
  const stateRoot=defaultStateRoot();
  if(stat(stateRoot)){ownedDir(stateRoot);if((stat(stateRoot).mode&0o077)!==0)throw Error('PWAF state directory must be private (0700)');}
  if(stat(root))ownedRoot(root);
  const hash=digestTree(source);
  homePath(['.local','share'],{create:true});
  if(!stat(root)){fs.mkdirSync(root,{mode:0o700});fs.writeFileSync(path.join(root,'.pwaf-owner'),marker,{mode:0o600,flag:'wx'});}
  ownedRoot(root);
  const releases=homePath(['.local','share','pwaf','releases'],{create:true});
  ownedDir(releases);
  const release=path.join(releases,version);
  if(stat(release)){
    ownedDir(release);
    if(digestTree(release)!==hash)throw Error('Release version already exists with different content; bump PWAF version');
  }else{
    const temp=fs.mkdtempSync(path.join(releases,'.stage-'));
    try{
      for(const item of selected)fs.cpSync(path.join(source,item),path.join(temp,item),{recursive:true,errorOnExist:true,force:false,preserveTimestamps:true});
      if(digestTree(temp)!==hash)throw Error('Installation verification failed');
      const npm=spawnSync('npm',['ci','--omit=dev','--ignore-scripts','--no-audit','--no-fund'],{cwd:temp,stdio:'inherit',timeout:180000});
      if(npm.status!==0)throw Error('Desktop dependency setup failed. Existing PWAF installation unchanged.');
      fs.renameSync(temp,release);
    }finally{if(stat(temp))fs.rmSync(temp,{recursive:true,force:true});}
  }
  homePath(['.local','bin'],{create:true});
  const target=path.join(release,'bin','pwaf.mjs');
  if(!(fs.statSync(target).mode&0o111))throw Error('PWAF entrypoint is not executable');
  if(old){
    if(!ownsLink(link,root))throw Error('Command changed during installation; retry');
    if(fs.readlinkSync(link)!==target){
      const temporary=path.join(bin,'.pwaf-link-'+randomUUID());
      try{fs.symlinkSync(target,temporary);fs.renameSync(temporary,link);}
      finally{if(stat(temporary))fs.unlinkSync(temporary);}
    }
  }else fs.symlinkSync(target,link);
  homePath(['.local','share','applications'],{create:true});
  installDesktopEntry(launchers[0],{name:'PWAF Agency Studio',icon:path.join(release,'desktop/assets/agency-studio-launcher.png'),link,args:'studio --open',terminal:false});
  installDesktopEntry(launchers[1],{name:'LEGAZY PWAF',icon:path.join(release,'desktop/assets/launcher-icon.png'),link,args:'legazy'});
  console.log('Installed PWAF '+version+'\nCommand: '+link+'\nRelease: '+release+'\nState: '+stateRoot+'\nNo service, model server, original Agency files or global npm packages changed.');
  if(!(process.env.PATH??'').split(path.delimiter).includes(bin))console.log('Add ~/.local/bin to your PATH, or run the absolute command path above.');
}catch(error){console.error('PWAF installation stopped: '+error.message);process.exitCode=1;}
