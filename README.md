# PWAF — PromptWorks Agency Framework

**0.1.0-alpha.5 · Adaptive transactional engineering · development prototype**

![PWAF graffiti robot crew](desktop/assets/agency-team.webp)

PWAF is a separate Git project derived from the author's PromptWorks Agency, preserving the original PromptWorks Dual License v1.0. Alpha.2 restores the original Studio and interactive CLI as an isolated PWAF desktop component and rebrands them with the supplied artwork. Alpha.3 connects Studio directly to the local engineering kernel introduced in alpha.1 and makes its persisted missions inspectable from the CLI and LEGAZY. Alpha.4 launches Studio without a terminal and replaces the Agent G0 gallery poster with the transparent crowned PWAF artwork. Alpha.5 introduces atomic multi-file change sets and bounded adaptive recovery while preserving independent checker evidence.

## Install alongside Agency (Linux)

Require Node.js >=22.5 (24 recommended), npm and Git. The installer uses the pinned npm lockfile to install the desktop dependencies; a network connection or populated npm cache is needed. It requires no sudo, no new systemd services, and no global npm packages. For real engineering missions, install /usr/bin/bwrap with permitted user/network namespaces and a compatible local llama.cpp server. Python 3 is required for the live benchmark.

    bash install.sh
    pwaf --version
    pwaf paths

If ~/.local/bin is not on PATH, use ~/.local/bin/pwaf. Reinstalling the same release is idempotent. Foreign commands, launcher IDs, unowned directories and redirected state roots are refused.

GNOME application menu entries:

- **PWAF Agency Studio** — new graffiti logo, starts or reuses the private loopback Studio in the background and opens the default browser without a terminal.
- **LEGAZY PWAF** — interactive cyan terminal, matching the supplied reference.
- Stop Studio using Settings → Stop Studio, or `pwaf studio --stop`. Closing the browser alone intentionally leaves Studio running so active missions can continue. Use `pwaf studio --status` to check its state; bare `pwaf studio` runs foreground diagnostics. No boot autostart is installed. Background logs are at `~/.local/state/pwaf/studio-runtime/studio.log`. Before upgrading, stop a running Studio with `pwaf studio --stop`; for alpha.3, close its old terminal with Ctrl+C.
- Run bash install.sh --unlink to remove only PWAF's owned CLI link and desktop entries, retaining releases and mission data.

| Namespace | PWAF |
|---|---|
| Package | @prompt-works/pwaf (local, not published) |
| CLI | ~/.local/bin/pwaf |
| Releases | ~/.local/share/pwaf/releases/0.1.0-alpha.5 |
| Private kernel mission state | ~/.local/state/pwaf |
| Private desktop profile | ~/.local/state/pwaf/desktop-home |
| Studio launcher | ~/.local/share/applications/io.promptworks.PWAFAgencyStudio.desktop |
| LEGAZY launcher | ~/.local/share/applications/io.promptworks.PWAFLEGAZY.desktop |
| Kernel model settings | PWAF_LOCAL_MODEL, PWAF_LOCAL_URL, PWAF_LOCAL_API_KEY |
| Managed services | None; Studio selects its own ephemeral loopback port |

The desktop process has a separate HOME and XDG storage, an independent Codex profile, and namespaced per-project memory. It does not import the original Agency's credentials, .env, journal worker, databases, launchers or system service. Studio now has an Autonomous Engineering console using the same mission store, loopback provider, file grants, and isolated verification kernel as the PWAF CLI. LEGAZY offers read-only checkpoint inspection with /engineering [ID]. The inherited general chat and journal workflow remain separate; no ordinary chat message grants engineering authority. Original Studio options may require their respective local providers or setup. No credentials, existing journal contents, or model weights are bundled.

## Launch the interfaces

    pwaf studio --open
    pwaf studio --status
    pwaf studio --stop   # explicit shutdown
    pwaf legazy
    pwaf journal-setup   # optional, creates separate starter vault

LEGAZY starts with the existing explicit Codex provider interface, but no sign-in is performed automatically; it displays actual status. Authenticate separately only if desired using its existing /connect codex command. For local Ollama use:

    pwaf legazy --provider ollama chat

Provider selection in the desktop component is distinct from the engineering kernel. The local-engineering engine remains local-only and does not fall back into the desktop's cloud provider routes. Studio's Agent G0 Ollama chat is the inherited local chat interface.

## Engineering kernel

Open **Agency Studio → Autonomous Engineering**. Discover exact local model IDs, enter the committed Git project path, objective, editable and read-only files, and host checker argv. Check readiness, review the grant, and start. Inspect the actual baseline, attempt budget, rejected edits, independent check results, and candidate path. Adaptive mode begins with an atomic transaction for multiple editable files, otherwise a numbered-range edit; after a rejected response or failed checker it cycles through numbered ranges, whole-file replacement and transactions. Select Single-edit compatibility if needed. Pause and resume the same persisted mission; no automatic original-source promotion occurs.

    pwaf models
    pwaf missions

Stop a running Studio before changing model endpoint settings. The Studio endpoint is fixed at startup (default `http://127.0.0.1:8080/v1`). For a different existing local server:

    PWAF_LOCAL_URL=http://127.0.0.1:11434/v1 pwaf studio --open

Only a configured loopback server is queried. If required, set `PWAF_LOCAL_API_KEY` in the launching environment. Never put secrets in mission JSON. The browser does not receive the model key. Use **JSON Schema** by default, or explicitly select **JSON object** if your server supports only this structured format. Host-side edit validation is unchanged.


    npm ci --ignore-scripts
    npm test
    pwaf doctor mission.json
    pwaf run mission.json --confirm
    pwaf status MISSION_UUID
    pwaf resume MISSION_UUID --confirm

See [engineering guide](docs/ENGINEERING.md) for a mission JSON example and actual acceptance checks. For the live four-case benchmark, run `pwaf benchmark --confirm` if the configured server advertises exactly one model. With multiple models, substitute one exact model ID:

    PWAF_LOCAL_MODEL='EXACT_ID_FROM_MODELS' PWAF_LOCAL_URL='http://127.0.0.1:8080/v1' pwaf benchmark --confirm

The benchmark writes a private JSON report under `~/.local/state/pwaf/benchmarks/`, even if the server is absent or ambiguous. It never downloads a model or runs unrestricted checks.

The host owns the objective, file grant and checker; model output never grants itself commands or executable permissions. Checkpointed candidate generation uses committed source, separate read-only sandbox checks and two matching passed checks before reporting a candidate. The original source is not modified.

## SDK

    import {createLocalEngineering, TaskStore, GovernancePolicy, IsolationGateway} from '@prompt-works/pwaf';

No dependency on @prompt-works/agency is required.

## Independent Git

The GitHub repository is the canonical checkout. From a terminal:

    git clone https://github.com/promptworks-dk/prompt-works-agency-.git PWAF
    cd PWAF
    git log --oneline
    bash install.sh

To upgrade an existing clean GitHub checkout, run git pull --ff-only and bash install.sh. Older independently packaged alpha.1/alpha.2 bundles have a different commit lineage; clone this repository into a fresh directory rather than forcing those histories together. Installation still retains old releases and mission data.

See [rebrand mapping](docs/REBRAND.md), [provenance](PROVENANCE.md), [engineering guide](docs/ENGINEERING.md), and [verification](docs/VERIFICATION.md). License: original PromptWorks Dual License v1.0. No upstream GitHub repository has been modified.
