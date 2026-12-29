# PWAF 0.1.0-alpha.1 · Verification

Tested on Linux with Node 24.24.0, Git, and non-root user. This is a standalone development release, not a local-model certification.

## Measured result: 22/22 focused tests passed

- 15 inherited and adapted engineering regression cases: real loopback HTTP serialization with scripted model fixture outputs; real fixture assertions; missing-module and multi-file edits; bounded attempts; malformed/duplicate edit rejection; green baseline review; interruption and checkpoint resume; checker-mutation rejection; tamper rejection; concurrent writer rejection; fail-closed isolation.
- 7 independence cases: SDK/package namespace; fresh side-by-side installation, repeat install and unlink preserving original file sentinels and PWAF state; foreign CLI refusal; foreign release directory and symlink state refusal; same-version tamper refusal; original mission checkpoint refusal; PWAF-only credential use.
- Installer tests use an isolated temporary HOME with representative original Agency files. They are not a test of a running Agency Studio or the user's actual laptop.
- The standalone package has no npm runtime dependencies; no original Agency imports or installer invocation.

## Actual execution limitations

Real Bubblewrap preflight returned: "bwrap: loopback: Failed to create NETLINK_ROUTE socket: Operation not permitted". PWAF blocks execution rather than substituting an unrestricted checker. No real local GGUF server was available; the actual CPU-only abliterated-model benchmark remains unrun. Scripted fixture outputs are not measured model ability. Run the three-case live benchmark on the target machine after a successful doctor. The original framework's historical wider suite had 17 pre-existing failures; those modules are not included here. This independent suite is not a fix or certification of those subsystems.

No remote GitHub operation, new service, launcher, model download, or original deployment change performed. Real side-by-side CPU/RAM contention, compatibility with the user's exact model, and hostile multi-tenant sandbox suitability have not been independently validated.

# Alpha.2 graffiti rebrand verification

- 27/27 focused tests passed: the 22 retained kernel and independence checks, 4 desktop checks (artwork digests, real Studio HTTP routes/session handoff and isolated state, LEGAZY CLI version/help, private journal starter setup), and 1 foreign desktop launcher collision-refusal test.
- Real local Studio browser test using temporary Chromium: desktop 1440×940, mobile 390×844, all 11 rebranded HTTP asset routes matched the source files, header logo and initial scroll position, drawer open/outside-click close, mobile navigation, Agent G0 page, no horizontal overflow on the tested mobile home, zero page JavaScript errors. The isolated desktop session genuinely connected to the Studio backend.
- Actual LEGAZY pseudo-terminal at 60 columns × 48 rows: real Ink block banner, PWAF release version, live provider/model/status, services and bottom prompt; Ctrl+C sent in the test. Local Ollama was unavailable and the interface visibly reported not connected.
- Studio and LEGAZY are imported desktop components with separate runtime state. No actual user Codex login, Obsidian vault migration, model generation, GNOME launch on the user's actual laptop, or complete inherited Studio/CLI feature suite was verified. The desktop has pinned runtime npm dependencies; the original engineering kernel remains unchanged and local only.
- Real Bubblewrap and GGUF inference remain unverified for the same reasons documented for alpha.1.

- Actual alpha.1 to alpha.2 installation upgrade in temporary HOME passed, retaining the original Agency sentinel command/config and PWAF kernel state and both versioned releases. The new PWAF Studio and LEGAZY launchers were generated with versioned assets. No systemd service was installed.

# Alpha.3 · Integrated local engineering verification

## Measured during development

- **33/33 focused regression tests passed**: the 27 retained alpha.2 checks and six new checks for model discovery/redirect refusal, real loopback HTTP pause and resume with strict host edit validation, persisted checkpoint inspection, redirected checkpoint refusal, authenticated production Studio routes, explicit checker-path protection, and durable blocked certification evidence for ambiguous model selection.
- The end-to-end pause/resume fixture deliberately used scripted HTTP model responses and a host-configured checker executing actual Python assertions. It recorded one cancelled reserved attempt, a rejected malformed response, a valid whole-file repair, failed baseline, two identical passing checker tree hashes plus the exact candidate hash, and an unchanged original Git project. It is not evidence of live model intelligence or OS isolation.
- Production Studio launched as a real local process; actual authenticated HTTP requests rejected missing bearer, missing same-origin header, foreign origin, absent confirmation, and endpoint substitution. Real local model discovery used the scripted loopback endpoint. The actual configured Bubblewrap checker refused execution in this environment, with zero inference attempts. CLI list/status observed the same saved mission.
- Real desktop (1440×940) and mobile (390×844) Chromium checks exercised the engineering navigation, model discovery, readiness failure, confirmation cancellation, actual blocked mission and same-checkpoint resume. No JavaScript errors or horizontal mobile overflow observed. The browser test used an explicitly scripted model-list endpoint, not actual inference.
- Real LEGAZY pseudo-terminal: /engineering displayed the shared checkpoint list in a fresh private HOME. No cloud login or live model generation was needed.
- Alpha.2 → alpha.3 actual installer upgrade in a temporary HOME: both releases retained, original Agency command/state sentinels unchanged, alpha.2 blocked checkpoint visible with alpha.3 pwaf missions, new launcher points to alpha.3.
- Direct live benchmark attempt against default http://127.0.0.1:8080/v1 reported ECONNREFUSED, zero of three cases passed and no model selected. Production Bubblewrap reported Failed to create NETLINK_ROUTE socket: Operation not permitted. No unrestricted fallback was run. The user's actual local GGUF model and hardware are not accessible in this environment.

## Remaining verification

Run pwaf benchmark --confirm on the target Linux host with its local server running. Select PWAF_LOCAL_MODEL if multiple IDs appear; optionally use PWAF_LOCAL_RESPONSE_FORMAT=json-object for explicitly selected compatible structured output. Three failed-baseline, double-passing results are required for a passing benchmark. The benchmark persists its JSON evidence in the PWAF state root. These small cases are not a general model reliability certification; the full inherited Studio suite, actual GNOME launch on target hardware, and security certification remain outstanding.

## Alpha.4 — Terminal-free Studio (2026-12-29)

- 35/35 focused regression tests passed (33 retained and two new end-to-end lifecycle checks using an actual detached server and a test browser opener). Verified repeated and simultaneous launches reuse one server, fresh one-time handoff URLs, authenticated local status/stop, rejection of unauthorized and cross-origin shutdown, stale record recovery and unsafe symlink refusal.
- Real headless Chromium: opened from detached launcher, loaded and enlarged the exact transparent crowned PWAF poster, navigated mobile Settings, canceled then confirmed Stop Studio, confirmed process stopped, and observed no page JavaScript errors or horizontal overflow in that view.
- Real alpha.3 → alpha.4 installation in temporary HOME: both releases retained, original command/state sentinels unchanged, Agency Studio desktop entry Terminal=false, LEGAZY desktop entry Terminal=true, installed CLI reports alpha.4.
- The replacement poster is identical to the supplied transparent WebP at both asset destinations (SHA-256 944ea4f0be540ec2cdac6b8a2b66124b4d0d5a79e8083f23599015674daf1b1c).
- Actual user's GNOME session/default browser and live local model inference were not available; Bubblewrap preflight remains blocked by the test environment. No live engineering certification is claimed.

## Alpha.5 — Adaptive transactional engineering (2026-12-29)

- **42/42 focused regression tests passed**: 35 retained and seven new tests including disjoint range application, actual loopback HTTP multi-file edit with independent fixture checks, entire-transaction rejection, diagnostic retention across malformed responses, adaptive strategy cycling, interrupted transaction resume without inference replay, and older checkpoint compatibility. The actual fixture checkers are host-configured test backends; scripted responses are not live-model results.
- Chromium desktop and 390px mobile checks: new strategy selection, explicit approval/cancellation, saved strategy in the mission inspector, actual production preflight blocked without model generation, resume of the same checkpoint, no horizontal overflow or page JavaScript errors.
- Real live four-case benchmark preflight at default loopback endpoint returned exit 2, status blocked, ECONNREFUSED 127.0.0.1:8080, zero cases executed. Production Bubblewrap preflight remains blocked by unavailable NETLINK_ROUTE permission here. No claim of live model performance or isolated successful execution.
- Real alpha.4 → alpha.5 Linux install in a separate temporary HOME: both releases retained, CLI version alpha.5, Studio Terminal=false, LEGAZY Terminal=true, original command and state sentinels unchanged.
