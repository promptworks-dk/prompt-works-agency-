# PWAF local engineering prototype

PWAF 0.1.0-alpha.5 · independent local engineering kernel. Development prototype, not a stable release. Original Agency is not changed. See PROVENANCE.md for source lineage.

## Quick start (Linux, one model, CPU-only)

Extract into a separate directory; install PWAF independently as your normal user:

```bash
bash install.sh
npm test
pwaf --help
```

This installer creates/updates only PWAF’s own GNOME launchers. It does not update the original Agency or install managed services. Node >=22.5 (24 recommended), Git, `/usr/bin/bwrap`, permitted unprivileged user/network namespaces and a locally installed llama.cpp server are required. The sandbox mounts system binaries under `/usr`, `/bin`, `/lib*` only, so validation executables must be available there, not only in a home-directory toolchain. Python benchmark requires `python3` on that system path.

Reuse your existing llama-server if it is already managed by systemd. Confirm its *actual* port and exact advertised model ID:

```bash
curl --fail --silent http://127.0.0.1:8080/v1/models
```

If you do not already have a running server, example CPU-only startup, replacing the GGUF path and selecting a number of threads appropriate for your Ryzen:

```bash
llama-server -m /absolute/path/to/your-model.gguf --host 127.0.0.1 --port 8080 -c 8192 -t 6 -ngl 0
```

Use the model ID returned by `/v1/models`, not a guessed filename. Keep the existing model server separate from PWAF; run only one model instance. The default is JSON Schema response format and `max_tokens`. Alpha.3 additionally allows explicitly selecting JSON object format using `"responseFormat": "json-object"` in mission JSON (or the Studio form). The same strict host parser validates every edit. A server/model combination that does not work fails visibly, with no switch to a cloud provider. If your server uses a bearer credential, supply `PWAF_LOCAL_API_KEY` in the shell environment, never in the mission JSON. A local server is assumed trusted; its weights and egress behavior are outside PWAF's control.

### Agency Studio and shared missions

```bash
pwaf models
pwaf missions
PWAF_LOCAL_URL=http://127.0.0.1:8080/v1 pwaf studio --open
```

Open the graffiti menu → **Autonomous Engineering**. Discover models from the actual configured endpoint, fill in the absolute committed Git root, objective, path grants and checker argv. The readiness check confirms only the advertised model ID and actual Bubblewrap preflight; it does not certify generated code. The run action displays the exact configuration for operator approval. Studio polls the same persisted mission checkpoints used by the CLI and displays recorded evidence, not estimated completion or made-up throughput.

The Studio-owned operation can be paused with explicit confirmation; stopping Studio also cancels its own operation and waits for checkpointing. The request reserved before an interruption is consumed. Resume requires the original endpoint and grant, the original deadline, and the same verification backend. A CLI operation cannot be cancelled by Studio. A competing operation is rejected by the shared SQLite writer lock. A persisted `running` checkpoint may represent another active CLI or a terminated process; it is not evidence that a worker is alive.

In LEGAZY, `/engineering` lists recent checkpoints; `/engineering MISSION_ID` reads that mission’s last evidence. Running/pausing/resuming is controlled by the local console or the explicit CLI, not an ordinary chat message.

### Live four-case benchmark

```bash
pwaf benchmark --confirm
# If more than one model is listed:
PWAF_LOCAL_MODEL='EXACT_ID_FROM_MODELS' PWAF_LOCAL_URL='http://127.0.0.1:8080/v1' pwaf benchmark --confirm
```

Model discovery selects an ID automatically only when the configured server advertises exactly one; otherwise the operator must select an exact ID with PWAF_LOCAL_MODEL. The final JSON report is stored under ~/.local/state/pwaf/benchmarks/ (including blocked and interrupted runs); progress is sent to stderr. This creates four separate committed Python projects: arithmetic bug, missing module, a two-file regression, and a cross-file interface contract. All checks execute actual assertions in the sandbox. Model responses must come from the specified real server. Each successful case must observe a failed baseline and two passed checker executions against matching candidate tree hashes. The output contains each mission ID, attempts and edit modes, accepted file/operation counts, verification status and candidate path. The full command exits nonzero if any case does not pass. Set `PWAF_LOCAL_RESPONSE_FORMAT=json-object` only if you explicitly need JSON-object compatibility. Use `PWAF_LOCAL_EDIT_STRATEGY=single` only for an explicitly chosen compatibility comparison. This is a small smoke benchmark, not broad statistical validation. No fallback or fake answers are used by this command.

### Run your own engineering mission

1. Commit the intended starting project to Git. Only `HEAD` files are imported; uncommitted and untracked changes are deliberately ignored. The source must be a Git root with regular files only (no symlinks or submodules), at most 1,000 files, 32 MiB total, and individual blobs <=4 MiB. No dependencies are automatically installed into the snapshot.
2. Save an operator-owned `mission.json`, for example:

```json
{
  "project": "/home/ramon-remote/Projects/example",
  "objective": "Fix the failing addition behavior without changing the existing tests.",
  "editable": ["calc.py"],
  "context": ["verify.py"],
  "test": ["python3", "verify.py"],
  "model": "EXACT_ID_FROM_MODELS",
  "baseUrl": "http://127.0.0.1:8080/v1",
  "editStrategy": "adaptive",
  "attempts": 8,
  "wallMs": 1800000,
  "requestMs": 600000,
  "testMs": 60000,
  "maxTokens": 1800,
  "contextChars": 16000
}
```

`editable` is an explicit grant (1–8 source paths). A listed missing source file may be created. Up to eight existing `context` files are read-only and can include test source. Avoid secrets. Conventional test/spec/fixture paths, configuration files and checker paths appearing directly in its argument array are rejected for editing; the operator remains responsible for ensuring the actual acceptance checker and its dependencies are outside the edit grant. Use a checker designed to fail initially for an unmet objective. The command is an operator-specified argv list, not a model-selected shell command. Tests must work on a read-only project; `/tmp` is writable and bounded. Dependencies that are not committed or installed in system runtime paths are not available. For example, plain Python standard-library tests or Node built-in assertions are appropriate.

```bash
pwaf doctor mission.json
pwaf run mission.json --confirm
```

The doctor checks registered model availability and the actual Bubblewrap preflight; it does not generate code. If either fails, fix the specific blocker and retry. Never bypass isolation, use sudo for the mission, or run an unrestricted fallback. The mission imports its own private committed snapshot, takes a baseline, generates a bounded edit or atomic transaction, stages a candidate, runs the test, and repeats or adapts. CLI stdout is a JSON report, and stderr displays stage/attempt events. It reports `checks-passed`, `checks-passed-review-required` (green baseline), `blocked`, `interrupted`, or `exhausted`. `checks-passed` is evidence about the configured checker, not a guarantee of all objective requirements. Green-baseline changes require separate human acceptance. No model statement alone grants completion.

Resume with the persisted ID printed in the event stream:

```bash
pwaf status MISSION_UUID
pwaf resume MISSION_UUID --confirm
```

The deadline is absolute from mission creation; elapsed time while stopped counts. Inference reservations are persisted before dispatch, so interrupted inference consumes an attempt. A persisted pending candidate is rechecked in a newly created read-only sandbox snapshot rather than replaying a write. No automatic replay of external effects. Unsupported, exhausted and terminal missions stay inspectable. Each private state root permits one active mission using a SQLite writer lock; JSON checkpoint replacement is atomic but not a power-loss durability guarantee. State and source snapshots are plaintext under `~/.local/state/pwaf` and are not automatically pruned. Review and remove obsolete mission directories manually after stopping the engine.

On completion, the reported `resultDir` is a private source copy (not a deployment or Git merge). The original repository and protected test source remain unchanged. Review it with `diff -ru ~/.local/state/pwaf/MISSION_UUID/base RESULT_DIRECTORY`. `resultHash` binds checker evidence to the exact file tree, and `filesChanged` lists final source digests. Recheck if the candidate is modified. Apply reviewed changes yourself; the prototype never promotes changes automatically.

## Architecture and security scope

- SDK: `createLocalEngineering()` exported by `@prompt-works/pwaf`; reuses `TaskStore`, `GovernancePolicy` and `IsolationGateway`. `run`, `doctor`, `status`, `resume` are explicit host calls. The production CLI cannot inject a test executor. Trusted SDK hosts can inject implementations; reports label non-default checkers/providers as `host-configured` and these results are not isolation certifications.
- Direct Node HTTP loopback client: only `http://127.0.0.1:<port>/v1`; exact model ID; direct HTTP (no proxy lookup); no redirects or route fallback; bounded output and per-request timeout. No cloud provider, account login or network search used by this extension. No arbitrary tool execution by the LLM.
- Host editing: allowlisted file IDs, exact current numbered ranges, whole text and bounded atomic transactions of up to eight operations, input/size validation and duplicate tree fingerprint rejection. Model cannot prescribe paths outside the host grant. Checker runs against a new copy; source snapshot integrity is validated on resume. The model never chooses its checker, credentials, permissions or commands. Model receives only explicit editable and context text plus bounded diagnostics.
- OS validation: `/usr/bin/bwrap`, new namespaces/session, read-only candidate, clean environment, no host home, no external network, writable bounded tmpfs, no shell fallback, process-group termination on timeout/output cap. This has not been independently security-certified; the Linux host and system tools must be trusted, kernel sandbox support must be verified, and denial-of-service/resource limits beyond output/time/tmpfs remain incomplete. Never use as a hostile multi-tenant sandbox. A checker must not trust the candidate to self-report success; an isolated process still might manipulate its own tests at runtime. Separate host-authored acceptance tests are strongly recommended.
- Context is character-budget bounded, not exact tokenizer accounting; select small files and tune context for model. No automated repository-wide planning, native multi-agent collaboration, background repair, model training, generated test acceptance, cloud fallback, or self-modifying deployment is asserted. Studio’s local console now shares the kernel; inherited chat and journal execution do not. This increment targets the smallest supported local engineering path and uses the existing framework as a base for later expansion.

See `VERIFICATION.md` for measured regression results and feature mappings.

Alpha.4 runs Studio detached from its launcher. Use Settings → Stop Studio or `pwaf studio --stop` to request orderly shutdown and checkpoint active engineering work; reopening Studio reuses the running instance. Closing the browser does not cancel missions.


## Alpha.5 — Adaptive transactional engineering

New missions use `editStrategy: "adaptive"` by default. Studio exposes the setting in **Model compatibility & resource limits**. Multi-file grants start in transaction mode; single-file grants start with the existing numbered range protocol. On malformed inference, invalid edits or failed candidate checks, the bounded strategy cycles transaction → range → whole → transaction (single-file starts at range). Each request still consumes exactly one attempt. Select `editStrategy: "single"` to retain the previous single-range/whole-file behavior. Older checkpoints missing this field resume in single-edit compatibility mode.

In transaction mode the model returns one object, for example:

```json
{"edits":[{"file":"f1","start":2,"end":2,"replacement":"    return a + b"},{"file":"f2","start":1,"end":1,"replacement":"from calc import add"}]}
```

All ranges refer to the displayed pre-transaction source. One request may contain up to eight operations, including disjoint ranges in one file or edits across files. The host rejects the whole response if any operation has an unauthorized file ID, invalid range, overlapping or ambiguous insertion boundary, invalid payload, or if the resulting candidate is unchanged, oversized or repeated. Each replacement and final file is byte-bounded; the combined transaction replacement limit is 32,000 bytes. Ranges are applied in descending order per file to avoid shifted coordinates. Only after every operation validates is the complete candidate checkpoint persisted and considered for testing. There is no model-selected filesystem path or shell command.

The last independent checker diagnostic is retained separately from the latest inference or edit rejection, and the prompt budget includes both using actual JSON-escaped length. The Studio inspector and CLI checkpoint expose the active mode, per-attempt changed-file digests and operation counts, and the actual checker evidence. A partially invalid transaction does not produce a candidate or run a checker. A paused accepted transaction resumes verification from the persisted complete change set without regenerating the edits. The original source is still immutable and delivery still requires two matching checker passes.

Adaptive transactions address a specific edit-reliability failure mode; they do not prove that any particular abliterated model understands the objective, nor replace actual acceptance design. No cloud fallback, expanded file authority, automatic dependency installation or automatic promotion has been added.
