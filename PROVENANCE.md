# PWAF lineage

PromptWorks Agency Framework (PWAF) is a new independent source repository, not a branch of the original Git history. Copyright (c) PromptWorks. The original PromptWorks Dual License v1.0 is retained verbatim; source attribution remains in the extracted code.

- Upstream: https://github.com/Array-DB/prompt-works-agency
- Upstream baseline: 58dd3dfd6642d4b3bae331bf67da993253847767 (5.30.0-alpha.19).
- Local engineering prototype source: 6969232684ea9a7f0da30722197767d756da0741 (not published upstream).
- Extracted local engineering engine, provider, workspace, benchmark and 15 regression tests; adapted the CLI and namespaces.
- Extracted reusable TaskStore, GovernancePolicy and IsolationGateway classes. No runtime import or package dependency on the original Agency.
- Original Studio, LEGACY CLI, journal, OAuth provider routing, GNOME launchers, extensions and managed services are out of scope for this initial independent release. See the historical upstream verification record for context, not a claim of PWAF coverage.

## Alpha.2 addition: PWAF desktop

The supplied PWAF rebrand artwork and LEGAZY design are incorporated into the privately namespaced desktop source in desktop/. That component is derived from the same upstream Agency and inherits its existing Studio, Ground Zerro and CLI code. Package name, user data/home profile, project memory, desktop entries, environment-variable names and service identifiers are separated from the original. The supported PWAF entrypoints do not invoke the old systemd installer or deploy service. The standalone engineering source remains at src/engineering. The old interface system and the engineering kernel have not been fused into one execution engine. The imported historical tests and feature matrix are not a certification of the rebranded release.
