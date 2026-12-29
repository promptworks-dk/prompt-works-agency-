import React from 'react';
import { render } from 'ink';
import htm from 'htm';

import { App } from '../ui/App.js';
import { loadOAuth } from '../auth/store.js';

const html = htm.bind(React.createElement);

export async function runChat({ cfg, client, opts }) {
  const auth = { oauth: loadOAuth(), hasApiKey: !!cfg.apiKey };
  const element = html`
    <${App}
      cfg=${cfg}
      client=${client}
      auth=${auth}
      exec=${opts.exec || process.env.PWAF_DESKTOP_EXEC || 'ask'}
      initialSystem=${opts.system || (process.env.PWAF_DESKTOP_LEGACY_WINDOW === '1' ? 'You are Agent G0, PromptWorks mission commander. Be confident, concise, witty and practical. Never claim a task ran without evidence.' : '')}
      resumeSession=${opts.resume || null}
    />
  `;
  const desktopScreen = process.env.PWAF_DESKTOP_LEGACY_WINDOW === '1' && process.stdin.isTTY && process.stdout.isTTY && process.env.TERM !== 'dumb';
  if (desktopScreen) process.stdout.write('\x1b[?1049h\x1b]0;LEGAZY PWAF\x07');
  try { const instance = render(element, { exitOnCtrlC: true }); await instance.waitUntilExit(); }
  finally { if (desktopScreen) process.stdout.write('\x1b[?1049l'); }
}
