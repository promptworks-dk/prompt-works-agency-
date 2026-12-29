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
