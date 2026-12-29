// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {homedir} from 'node:os';
import {journalDesktopConfig} from './ground-zerro/journal-desktop.mjs';
import {setupObsidianJournal} from './ground-zerro/obsidian-vault.mjs';
if(process.env.PWAF_DESKTOP_PROFILE!==homedir())throw Error('Use pwaf journal-setup.');
const config=journalDesktopConfig();
await setupObsidianJournal({...config,snapshots:false});
console.log('PWAF journal starter vault: '+config.vault);
