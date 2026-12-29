# PWAF — PromptWorks Agency Framework

**0.1.0-alpha.2 · Graffiti rebrand · independent engineering prototype**

![PWAF graffiti robot crew](desktop/assets/agency-team.webp)

PWAF is a separate Git project derived from the author's PromptWorks Agency, preserving the original PromptWorks Dual License v1.0. Alpha.2 restores the original Studio and interactive CLI as an isolated PWAF desktop component and rebrands them with the supplied artwork. The local engineering kernel introduced in alpha.1 remains a separate, unchanged execution path.

## Install alongside Agency (Linux)

Require Node.js >=22.5 (24 recommended), npm and Git. The installer uses the pinned npm lockfile to install the desktop dependencies; a network connection or populated npm cache is needed. It requires no sudo, no new systemd services, and no global npm packages. For real engineering missions, install /usr/bin/bwrap with permitted user/network namespaces and a compatible local llama.cpp server. Python 3 is required for the live benchmark.

    bash install.sh
    pwaf --version
    pwaf paths

If ~/.local/bin is not on PATH, use ~/.local/bin/pwaf. Reinstalling the same release is idempotent. Foreign commands, launcher IDs, unowned directories and redirected state roots are refused.

GNOME application menu entries:

- **PWAF Agency Studio** — new graffiti logo, launches real loopback Studio in a visible terminal and opens the default browser.
- **LEGAZY PWAF** — interactive cyan terminal, matching the supplied reference.
- Stop a Studio session with Ctrl+C in its launcher terminal. Closing the browser alone does not stop the Studio server.
- Run bash install.sh --unlink to remove only PWAF's owned CLI link and desktop entries, retaining releases and mission data.

| Namespace | PWAF |
|---|---|
| Package | @prompt-works/pwaf (local, not published) |
| CLI | ~/.local/bin/pwaf |
| Releases | ~/.local/share/pwaf/releases/0.1.0-alpha.2 |
| Private kernel mission state | ~/.local/state/pwaf |
| Private desktop profile | ~/.local/state/pwaf/desktop-home |
| Studio launcher | ~/.local/share/applications/io.promptworks.PWAFAgencyStudio.desktop |
| LEGAZY launcher | ~/.local/share/applications/io.promptworks.PWAFLEGAZY.desktop |
| Kernel model settings | PWAF_LOCAL_MODEL, PWAF_LOCAL_URL, PWAF_LOCAL_API_KEY |
| Managed services | None; Studio selects its own ephemeral loopback port |

The desktop process has a separate HOME and XDG storage, an independent Codex profile, and namespaced per-project memory. It does not import the original Agency's credentials, .env, journal worker, databases, launchers or system service. Studio and LEGAZY reuse the desktop functionality from the original source; their execution is not yet unified with the alpha.1 engineering kernel. Architecturally, that integration is a separate milestone. Original Studio options may require their respective local providers or setup. No credentials, existing journal contents, or model weights are bundled.

## Launch the interfaces

    pwaf studio --open
    pwaf legazy
    pwaf journal-setup   # optional, creates separate starter vault

LEGAZY starts with the existing explicit Codex provider interface, but no sign-in is performed automatically; it displays actual status. Authenticate separately only if desired using its existing /connect codex command. For local Ollama use:

    pwaf legazy --provider ollama chat

Provider selection in the desktop component is distinct from the engineering kernel. The local-engineering engine remains local-only and does not fall back into the desktop's cloud provider routes. Studio's Agent G0 Ollama chat is the inherited local chat interface.

## Engineering kernel

    npm ci --ignore-scripts
    npm test
    pwaf doctor mission.json
    pwaf run mission.json --confirm
    pwaf status MISSION_UUID
    pwaf resume MISSION_UUID --confirm

See [engineering guide](docs/ENGINEERING.md) for a mission JSON example and actual acceptance checks. For the live three-case benchmark, substitute the model ID returned from the local server:

    PWAF_LOCAL_MODEL='EXACT_ID_FROM_MODELS' PWAF_LOCAL_URL='http://127.0.0.1:8080/v1' pwaf benchmark --confirm

The host owns the objective, file grant and checker; model output never grants itself commands or executable permissions. Checkpointed candidate generation uses committed source, separate read-only sandbox checks and two matching passed checks before reporting a candidate. The original source is not modified.

## SDK

    import {createLocalEngineering, TaskStore, GovernancePolicy, IsolationGateway} from '@prompt-works/pwaf';

No dependency on @prompt-works/agency is required.

## Independent Git

The distribution includes a complete Git bundle of the PWAF main history. From the extracted distribution directory:

    git clone PWAF.git.bundle PWAF
    cd PWAF
    git remote remove origin
    git log --oneline
    bash install.sh

The bundle is the clone's temporary origin; remove it before adding your own new GitHub repository. To upgrade an existing clean PWAF checkout, fetch the bundle and fast-forward to its main instead of overwriting local work.

See [rebrand mapping](docs/REBRAND.md), [provenance](PROVENANCE.md), [engineering guide](docs/ENGINEERING.md), and [verification](docs/VERIFICATION.md). License: original PromptWorks Dual License v1.0. No upstream GitHub repository has been modified.
