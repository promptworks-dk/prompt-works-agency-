<div align="center">

<img src="../desktop/assets/agency-logo.webp" width="116" alt="PWAF graffiti clover emblem">

# PWAF — PromptWorks Agency Framework

**GROUND ZERRO · AGENCY STUDIO · LEGAZY · LOCAL ENGINEERING**

An independent, source-available agentic engineering framework for local AI development.

[![Version](https://img.shields.io/badge/version-0.1.0--alpha.5-00CFEF?style=flat-square&labelColor=08131A)](../README.md)
[![Node](https://img.shields.io/badge/Node-24%20recommended-00CFEF?style=flat-square&labelColor=08131A)](../README.md)
[![License](https://img.shields.io/badge/license-source--available-F9C430?style=flat-square&labelColor=08131A)](../LICENSE)

[Quick start](#quick-start) · [Agency Studio](#agency-studio) · [LEGAZY](#legazy) · [Engineering kernel](#engineering-kernel) · [Proof and limitations](#proof-and-limitations)

<img src="../desktop/assets/agency-team.webp" width="100%" alt="PWAF graffiti robot crew">

</div>

## The agency behind your next idea

PWAF builds on the original [PromptWorks Agency](https://github.com/Array-DB/prompt-works-agency), with **its own Git project, CLI, state, package namespace and launcher identities**. Its goal is a reliable autonomous engineering prototype for both local models and explicit desktop provider workflows.

| Local engineering | Ground Zerro | Developer experience |
| :--- | :--- | :--- |
| Checkpointed missions, bounded edits, host-authorized files and independent checks | Studio dashboards, Agent G0, workforce planning and inherited journal integration | LEGAZY terminal, GNOME launchers, SDK and local installation |

<table>
<tr>
<td align="center" width="36%"><img src="media/agent-g0-cyber-don.webp" width="100%" alt="Agent G0 Cyber Don artwork"></td>
<td width="64%"><h3>Agent G0 — The Asset</h3><p>Mission control and the identity of PWAF. The framework is designed around specialized agents, governed execution, verification and persistent project context.</p><p><strong>Research direction:</strong> trustworthy autonomous development; not a claim of achieved AGI or certified model reliability.</p></td>
</tr>
</table>

## Quick start

Linux · Node.js ≥22.5 (24 recommended) · npm · Git. No sudo is required.

```bash
git clone https://github.com/promptworks-dk/prompt-works-agency-.git PWAF
cd PWAF
bash install.sh
pwaf --version
pwaf paths
```

The installer uses pinned desktop dependencies, installs under your user account, and does not replace the original PromptWorks Agency. If `pwaf` is not on PATH, use `~/.local/bin/pwaf`.

| Component | Independent identity |
| :--- | :--- |
| Package | `@prompt-works/pwaf` |
| Command | `pwaf` |
| Release directory | `~/.local/share/pwaf/releases/` |
| Kernel state | `~/.local/state/pwaf` |
| Desktop state | `~/.local/state/pwaf/desktop-home` |
| GNOME launchers | PWAF Agency Studio · LEGAZY PWAF |
| Studio endpoint | Separate ephemeral loopback port |

[Complete installation and usage guide](../README.md)

## Agency Studio

<img src="../desktop/assets/agency-studio-banner.webp" width="100%" alt="Ground Zerro Agency Studio graffiti recording studio">

<table>
<tr>
<td align="center" width="36%"><img src="media/pwaf-studio-mobile.webp" width="100%" alt="Supplied PWAF Agency Studio mobile screenshot"></td>
<td width="64%"><strong>Ground Zerro</strong><p>Unified operational control, rebranded graffiti menu button, Agent G0 chat and the inherited Studio tools in a private desktop profile.</p>

<pre>pwaf studio --open</pre>
<p>Launch from GNOME or the CLI without a terminal. Stop the local background server from Settings or with <code>pwaf studio --stop</code>. The desktop model and provider must be configured separately.</p></td>
</tr>
</table>

## LEGAZY

<table>
<tr>
<td align="center" width="39%"><img src="../desktop/assets/legacy-interface-preview.webp" width="100%" alt="Supplied LEGAZY PWAF terminal design reference"></td>
<td width="61%"><p>The cyan, black and white developer terminal. Real provider status, model settings, resource information, journal and team commands.</p>
<pre>pwaf legazy
pwaf legazy --provider ollama chat</pre>
<p>The artwork at left is the supplied design reference, not a live terminal capture. The actual Ink terminal has been exercised in a pseudo-terminal.</p></td>
</tr>
</table>

## Engineering kernel

The new **Autonomous Engineering** console connects Studio directly to the local-only execution engine. The CLI, Studio and LEGAZY inspection share persisted checkpoints. The model never chooses its own authority or acceptance criterion.

```mermaid
flowchart TD
    A["Mission + explicit file grants"] --> B["Local model proposes bounded changes"]
    B --> C["Host validates and applies candidate"]
    C --> D["Isolated acceptance checks"]
    D -->|Fail| E["Bounded repair / checkpoint"]
    E --> B
    D -->|Pass twice consistently| F["Verified candidate"]
```

```bash
pwaf doctor mission.json
pwaf run mission.json --confirm
pwaf status MISSION_UUID
pwaf resume MISSION_UUID --confirm
```

For real missions, install Bubblewrap and run a compatible local llama.cpp model server. Use the actual model identifier. No weights are bundled. The kernel does not require the desktop's cloud providers or automatically fall back to them. Local abliterated models may be connected through the compatible inference endpoint, but their live engineering performance is not yet certified.

Open Agency Studio → Autonomous Engineering to discover local models, check readiness, approve a mission and inspect its recorded checks. Adaptive mode supports atomic changes across multiple explicitly granted files, and switches edit formats on failure without discarding the last checker diagnostic. Use `pwaf models` and `pwaf missions` from the terminal. `pwaf benchmark --confirm` runs the real four-case test against your configured local server and saves a private evidence report.

[Engineering guide and benchmark](../docs/ENGINEERING.md)

## SDK and architecture

```js
import {
  createLocalEngineering, TaskStore, GovernancePolicy, IsolationGateway
} from '@prompt-works/pwaf';
```

| Path | Purpose |
| :--- | :--- |
| [src/engineering](../src/engineering) | Local engineering engine and verification |
| [src](../src) | Public SDK and framework primitives |
| [bin/pwaf.mjs](../bin/pwaf.mjs) | PWAF CLI |
| [desktop](../desktop) | Isolated Agency Studio, LEGAZY and inherited desktop components |
| [test](../test) | Focused regression tests |
| [install.sh](../install.sh) | Per-user installation and launchers |

Alpha.3 connects the dedicated Studio engineering console to the kernel and exposes shared checkpoint inspection in LEGAZY. The inherited ordinary chat and journal routes remain separate. Real local-model benchmarks and broader end-to-end coverage are future verification milestones.

## Proof and limitations

- **42/42 focused regression tests passed** in alpha.5, including atomic multi-file repair, rejection of partial transactions, diagnostic retention, adaptive retry, persisted transaction resume, legacy checkpoint compatibility, and the retained detached Studio tests. Scripted model fixtures are not a live-model certification.
- Real local Studio HTTP and desktop/mobile Chromium smoke checks; real LEGAZY pseudo-terminal smoke check.
- Actual GNOME launching on the target device, user-provider sign-in, a complete inherited desktop test suite, Bubblewrap on the target host and real CPU-only GGUF benchmarks remain unverified.

```bash
npm ci --ignore-scripts
npm test
```

[Verification record](../docs/VERIFICATION.md) · [Rebrand mapping](../docs/REBRAND.md) · [Provenance](../PROVENANCE.md)

## License

Copyright © PromptWorks. The original [PromptWorks Dual License v1.0](../LICENSE) is preserved. Source-available; see the license for commercial-use terms. PWAF is a separate project, not an update to or replacement for the original Agency installation.

<div align="center">

<img src="../desktop/assets/agency-home-art.webp" width="65%" alt="PWAF neon cyber operations artwork">

**PromptWorks Agency Framework — GROUND ZERRO**

</div>
