# v1 local release checks — 2026-11-01

## Scope

The Phase 1–13 local portfolio feature roadmap is implemented. This is not a declaration of
production readiness, a hosted deployment, a published GitHub release, or a vulnerability-free product.
Work is on local branch `phase-11-13`; commits and pushes require the owner's explicit request.

## Verification

- Backend: `python -m pytest -q` — 126 tests passed, using temporary databases.
- Frontend: `npm run build`, `npm run lint`, `npm test` — clean build/lint and 39 passing tests.
- Python: `python -m pip check` — no broken requirements. This is not a Python vulnerability scan.
- Evaluation: `python -m examples.evaluate_anomaly` — reproducible confusion matrices including errors.
- Demo: `python -m examples.create_demo --database NEW_PATH` — refusal to overwrite existing files tested.
- Browser: priority sorting/explanations, investigation notes, reviewed training, disabled preview,
  explicit activation, novel-event ingestion and evidence checked with synthetic data.
  Mobile investigation, anomaly lab, alerts and events pages passed width/overflow checks after the navigation fix.
- GitHub Actions configuration is prepared; a successful remote run is not claimed until pushed and observed.

## Dependency audit and accepted local-development boundary

Compatible patches: Vite 8.3.5, Vitest 5.0.5, and affected source-map-js, undici and zod transitive versions.
No framework replacement, new ML runtime package or forced major update was introduced.

As checked on 2026-11-01:
- `npm audit --omit=dev`: zero reported vulnerabilities.
- `npm audit --audit-level=high`: no high/critical findings; exit success.
- Full audit: **12 moderate dependency findings**, rooted in the same minimatch advisory through
  ESLint/TypeScript tooling, not 12 independent application vulnerabilities.

The installed parents do not provide a compatible resolved tree for the reported
[minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249).
Do not force minimatch 11 beneath consumers expecting older major versions or downgrade the lint stack blindly.
Keep lint/test tooling local, process trusted repository inputs, and track compatible upstream updates.
CI gates high/critical issues but does not silently suppress the moderate report.
This is a documented outstanding development-tool risk, not a claim that it is harmless.

## Before publishing

1. Review the diff and synthetic screenshots; confirm no real telemetry, secrets or databases are included.
2. Authorize commits and push; inspect the actual CI run on GitHub, including Linux dependency installation.
3. Review/merge through the normal workflow. Create a version tag/release only if desired.
4. Record a short demo using docs/DEMO.md and describe the statistical model honestly.
5. Resolve or explicitly accept remaining tooling advisories before adopting broader deployment policies.
6. For any network exposure, complete SECURITY.md's deployment review first.

## Screenshots

- [Overview](screenshots/overview.png)
- [Investigation and triage explanation](screenshots/investigation.png)
- [Anomaly lab](screenshots/anomaly-lab.png)

All screenshot records/accounts are synthetic, generated solely for this demonstration.
