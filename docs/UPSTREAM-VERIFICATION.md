# Local Engineering Prototype 01 — Verification record

Source baseline: `58dd3dfd6642d4b3bae331bf67da993253847767`, PromptWorks Agency 5.30.0-alpha.19 (Batch 112). Copyright (c) PromptWorks. Development prototype, not a production or local-model certification. No GitHub push or deployment performed. Existing release identifiers intentionally retained; this is a separately packaged source experiment.

## New evidence and scope

The new 15-case regression suite is `test/local-engineering.test.js`. The loopback HTTP fixture exercises actual serialized HTTP requests, schemas and real Node fixture assertions, but supplies scripted model responses. Trusted test-only checker injection executes tiny controlled fixture code, and results explicitly say `host-configured`; this is not proof of Bubblewrap isolation or real-model intelligence. An additional real Bubblewrap preflight is exercised (not skipped silently). No tests invent a live model result.

| Original feature IDs | Candidate implementation | Exact new test evidence |
|---|---|---|
| 01.01, 01.02, 05.12 | `src/agency/local-engineering/index.js` `drive`, `applyEngineeringEdit`: bounded JSON edits | real loopback HTTP/malformed response; unauthorized edits/ranges; duplicate candidate |
| 01.10, 01.11, 07.09 | `index.js` TaskStore checkpoint, SQLite writer lock, pending candidate reconciliation | interrupted inference; pending candidate resumes; competing run; tampered snapshot |
| 04.03, 04.06, 04.09 | `provider.js`: direct loopback, exact model, structured output | real loopback HTTP; strict local endpoint and redirects |
| 05.05, 06.01, 06.03, 06.04, 06.05 | `workspace.js` committed import, independent candidates; `index.js` file IDs and evidence | untouched original; missing module and multi-file; unauthorized edits; checker mutation; snapshot integrity |
| 06.10, 07.06, 12.09 | `index.js` failing baseline, staged checker, repeated confirmation, failure-driven strategy | multi-file failure/repair; green baseline requires review; first passing then failing confirmation |
| 10.03, 10.04, 10.06, 10.07 | `index.js` explicit approval, protected edit scopes, `workspace.js` path and snapshot bounds | explicit approval; unauthorized path; checker mutation; competing run |
| 10.05, 10.11 | `workspace.js` Bubblewrap command through IsolationGateway, deadline/output cap; `index.js` budgets | sandbox arguments and actual preflight; blocked checker never invokes model; interrupted inference and exhaustion |
| 11.06, 11.10 | `src/agency/index.js` SDK export; `bin/promptworks-engineering.mjs` headless CLI | build/export validation; CLI help; new SDK tests |
| 12.04, 12.05, 12.06, 12.10 | `test/local-engineering.test.js`, attempt log and event checkpoint | HTTP/actual fixture checks, state inspection, interruption and candidate recovery |

Evidence is scoped to the new extension. No formal 131-feature acceptance or historical subsystem classification has been changed. No claim of full framework coverage or verified autonomy.

## Measured commands

- Clean dependency installation: `npm ci --ignore-scripts` succeeded, 213 packages, Node 24.24.0.
- Unmodified baseline: `npm test` 681 passed / 698 total; 17 failed.
- New targeted regression: `npm run engineering:test` 15/15 passed.
- `npm run build`, `npm run lint`, `npm run typecheck`: passed.
- CLI help and SDK import: passed.
- Full suite after the prototype: 696 passed / 713 total; 17 failed. The failure-name set exactly matches the unmodified baseline (zero new failures; 15 additional tests passed).
- Actual Bubblewrap preflight: blocked, `bwrap: loopback: Failed to create NETLINK_ROUTE socket: Operation not permitted`. No unisolated production checker fallback; the blocked path was regression-tested.
- Real local inference: not run. No llama-server or GGUF weights were available in the execution environment. Live CPU-only abliterated-model benchmark must be run on the target machine. The supplied `npm run engineering:benchmark -- --confirm` requires exact `PW_LOCAL_MODEL` and real loopback server and records actual results.

User desktop installation, GNOME launcher update, Studio integration, kernel-enforced isolation on user hardware, broad self-development, and real model performance remain unverified. No autonomous release promotion is enabled.

Production CLI doctor was also executed with a probe-only configuration. It exited 2 with `ready:false`, connection refused at the empty loopback endpoint and the Bubblewrap error above. No inference request or project checker was executed. This is the intended fail-closed behavior.

The 17 inherited full-suite failures cover private desktop socket/namespace fixtures, recovery script, OAuth and credential/link protection, batch3 interface, state-directory permissions, journal collisions/retention, undo recovery, memory end-to-end, session restart/governance, and tool-trail result formatting. They were reproduced on the unchanged commit before edits; they remain unresolved and prevent a clean full regression claim.
