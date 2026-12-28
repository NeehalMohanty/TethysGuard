# TethysGuard progress

## Completed

Phases 1–5 established the modular API, validation, explainable detections, and event correlation. Detailed milestones are recorded in README.md.

## Phase 6 — Telemetry ingestion

- Added `/api/ingest/batch` for native event JSON and supported SSH authentication messages.
- Validated records individually and returned indexed success/error reports.
- Routed accepted logs through existing event storage and detection services.
- Preserved SSH message bodies as investigation evidence.
- Added a synthetic brute-force demonstration and ingestion regression tests.

Validation: all 56 tests passed, including 15 new ingestion tests. The only warning is an upstream Starlette/AnyIO deprecation notice.

### Boundaries at Phase 6 completion

- JSON submission only; no background host agent, file watcher, or syslog listener.
- Arrival-time correlation only; no historical timestamp reconstruction.
- Independent per-event commits; no batch rollback or ingestion idempotency.
- Existing body-size limit applies alongside the 100-record limit.
- Local development API; authentication is required before external exposure.

## Phase 7 — SOC dashboard

Added the React/TypeScript frontend with summary charts, filtered and paginated event/alert tables, and an alert investigation screen. The investigation screen retrieves evidence and related events and saves analyst status through the API. Requests use a central typed client; loading, empty, and failure states are visible. This phase uses manual refresh, not live push updates.

Validation commands: `cd Frontend`, then `npm ci`, `npm run build`, `npm run lint`, and `npm test`. Backend regression tests run with `python -m pytest` from the repository root.

Suggested Phase 7 commit: `feat: add SOC dashboard and alert investigation frontend`

## Phase 8 — Analyst investigation workflow

- Added analyst assignment and unassignment, displayed on the alert detail and queue screens.
- Added append-only notes, rendered as plain text.
- Added a paginated investigation timeline containing creation, notes, ownership changes, and status changes.
- Added false-positive resolution and reopening, while retaining existing database status values.
- Preserved historical status entries with an idempotent backfill labeled `Unknown (legacy)`.
- Kept workflow changes and audit entries atomic; failures roll back both.
- Added input validation, missing-alert, pagination, legacy preservation, rollback, and frontend interaction tests.

False positives are stored as resolved alerts with a separate resolution field. They remain part
of the dashboard's resolved count. Reopening clears the resolution but retains investigation history.
The schema upgrade is additive; no existing tables are replaced or data deleted.

Validation: 73 backend tests and 13 frontend tests; production build and lint pass.
A headless Edge browser check covered assignment, notes, resolution, persistence after reload,
reopening, and desktop/mobile layout using an isolated temporary database.

### Boundaries at Phase 8 completion (authentication superseded by Phase 9)

- Analyst and assignee names are unverified labels, not authenticated users.
- This is not a tamper-proof audit system; use locally until authentication and permissions exist.
- Notes cannot be edited or deleted through the app; corrections are follow-up notes.
- Concurrent edits use last-write-wins behavior; no optimistic conflict detection yet.
- A timed-out note submission may have been stored; refresh before retrying.
- The timeline refreshes after local changes or manually, not via live updates.

Suggested Phase 8 commit: `feat: add analyst investigation workflow`

## Phase 9 — Authentication and role-based permissions

- Added local first-admin bootstrap and password recovery commands with hidden password prompts.
- Added salted scrypt password hashing without additional dependencies.
- Added login/logout, password changes, hashed server-side sessions, and 8-hour absolute expiry.
- Added CSRF tokens, explicit-origin checks, login throttling, no-store API responses, and secret-safe validation errors.
- Protected data APIs with backend role checks: viewer reads, analyst investigates, admin also imports telemetry/manages accounts.
- Added admin user creation, role changes, disabling/enabling, last-admin protection, and session revocation.
- Linked new investigation actions to authenticated user IDs and username snapshots. Legacy labels/notes remain unchanged.
- Added login, account settings, role-aware investigation controls, and user-management screens.
- Updated setup, authenticated PowerShell examples, and deployment caveats in README.md.

Validation: 103 backend tests and 23 frontend tests; frontend production build and lint.
Headless Edge checks covered admin creation/disabling, analyst assignment/notes, viewer restrictions,
session persistence, direct backend permission rejection, password changes, logout, and mobile layout.
All checks used temporary databases/accounts; the existing local development database was not modified.

### Setup change

Run `python -m Backend.manage_users bootstrap --username admin` once from the repository root
with your Python environment active, then enter your own password. No default credentials are provided.
Use the same database environment configuration for the command and backend.
Unauthenticated API scripts must now log in and include the session cookie and CSRF token.

### Current boundaries

- Local-account authentication, not MFA/SSO. No email recovery or service-account API keys.
- Local HTTP is supported; deployment requires HTTPS and `TETHYSGUARD_COOKIE_SECURE=true`.
- Prefer same-origin frontend/API hosting; strict cookies do not support arbitrary cross-site deployments.
- Sessions have absolute expiry, not idle expiry. Role changes/disabling/password changes revoke sessions.
- Login source throttling uses the directly connected IP; a reverse proxy needs a reviewed deployment design.
- Database access can alter history; audit records are not tamper-proof.
- Existing ingestion replay/idempotency and last-write-wins investigation limits remain.
- No new dependency packages and no destructive database rebuilds were introduced.

Phase 10 implementation is recorded below.

Suggested Phase 9 commit: `feat: add authentication and role-based access`

## Phase 10 — Live SOC monitoring

- Added cookie-authenticated `/api/live/stream` with session checks every two seconds.
- Added a durable SQLite revision counter and transaction-bound change triggers without rebuilding tables.
- Live invalidations refresh dashboard totals/charts, event/alert lists, related evidence, and investigation timelines.
- Added one connection per signed-in tab, heartbeats, a silence watchdog, retry backoff, offline handling, and reconnect resync.
- Added Live / Reconnecting / Offline status and a manual reconnect control.
- Preserved active filters, pagination, note drafts, and unsaved workflow selections through live updates.
- Added limits of four streams per account and 32 per process, plus disconnect/expiry cleanup.
- Updated README with endpoint documentation, manual checks, and deployment limitations.

Validation: 116 backend tests and 34 frontend tests; production build and lint pass.
Headless Edge checks used synthetic accounts and a temporary database to verify live overview updates,
cross-tab status/timeline changes with retained drafts, offline catch-up, viewer streaming,
account-disable revocation, and cross-tab logout. The existing development database was not modified.

### Boundaries at Phase 10 completion

- Near-real-time invalidation every two seconds, not a durable notification/replay service.
- SQLite polling per stream is appropriate for the current small portfolio setup, not high-scale deployment.
- Connections are limited per process, not globally across workers; reverse-proxy streaming settings still need deployment review.
- Current permissions remain enforced through REST; no credentials or security-event payloads are sent in stream URLs/notifications.
- Concurrent saves remain last-write-wins. Drafts are not persisted across reloads or sign-out.
- Account management screens still require manual reload after remote account changes.

Phases 11–13 are recorded below.

Suggested Phase 10 commit: `feat: add authenticated live SOC monitoring`

## Phase 11 — Explainable risk prioritization

Added triage-v1 scoring, priority-before-pagination sorting, queue controls and per-factor explanations.
Scores combine original risk, severity, confidence, bounded evidence growth and correlation.
Historical risk stays unchanged; resolution/reopening affects current queue priority only.
Regression tests cover score bounds, legacy/missing confidence, ordering, evidence changes and workflow.

## Phase 12 — Optional statistical-learning anomaly detection

Added a dependency-free categorical novelty model using reviewed event-type/host/username frequencies.
Admin training and model-ID-guarded activation are audited; models start disabled and retain provenance.
Analysts/admins can preview without writing telemetry. Viewers can read metadata, not change models.
When enabled, new-event novelty alerts join the existing transactional detection/grouping/live pipeline.
Existing rules and correlation are preserved. No pickle uploads, automatic retraining or maliciousness claims.

Synthetic evaluation: 80 training observations, 38 held-out observations. Combined event rules and novelty:
10 true positives, 4 false positives, 20 true negatives, 4 false negatives. Precision/recall: 0.7143 each.
These are toy-case results, not a representative real-world benchmark; see docs/ARCHITECTURE.md.

## Phase 13 — Portfolio polish and release preparation

Added docs/DEMO.md, docs/ARCHITECTURE.md, docs/RELEASE.md, SECURITY.md, synthetic screenshots,
an exclusive-create demo database generator, and a read-only, commit-pinned GitHub Actions workflow.
Aligned application/frontend version metadata to 1.0.0 and clarified environment variable setup.
Fixed mobile navigation wrapping and styled the anomaly controls.

Validation is recorded in docs/RELEASE.md. Existing development data was not modified.
Targeted patch updates addressed reported Vite, Vitest, source-map-js, undici and zod advisories.
The audit still reports 12 moderate development-tool dependency findings rooted in minimatch;
no incompatible override or forced major dependency change was applied.

Roadmap status: v1 features and local portfolio materials implemented. Commit/push/merge and hosted CI
await explicit authorization/execution. Public deployment, production hardening, and the documented
development-tool advisory follow-up remain outside the completed local feature milestone.

Suggested commits:
- `feat: add explainable alert prioritization`
- `feat: add opt-in categorical anomaly detection`
- `docs: finish v1 demo, verification and portfolio materials`

## V2 — SOC frontend redesign

Redesigned the login, navigation, overview, alert investigations, event browser,
account screens and anomaly lab. Added shared theme tokens, panel/metric/evidence
components, reduced-motion support and independently checked API health.
Existing authentication, authorization, CSRF handling, live refresh, filters,
pagination and investigation drafts remain integrated with the existing backend.

Overview analytics distinguish global totals from the latest 100 records. Unknown
scores remain unknown; technique mappings are not presented as coverage percentages.
No new dependencies, backend redesign, database migration, commit or push for V2.
Earlier Phase 11–13 changes remain in the working tree.

Validation: frontend build/lint passed; 49 frontend tests and 126 backend tests passed.
Local Edge checks covered login/password visibility, all routes, health failure,
desktop/tablet/phone layouts, investigation status saves and restoration, draft
retention, and real anomaly preview. No runtime errors were found in the route sweep.
Keyboard focus reached the skip link; reduced-motion mode reported zero running
CSS animations. Screenshots are in docs/screenshots/v2 and use synthetic records.
One initial interaction-check locator timed out after a textarea value changed;
repeating with its stable placeholder verified that the draft remained intact.
The synthetic alert's original open status was restored; its audit history records
the verification changes. The existing project database was not used for this check.

See docs/FRONTEND_V2_GUIDE.md for the file map, architecture walkthrough, five
exercises, five interview questions, customization and build/test commands.
Cross-browser, formal screen-reader and production deployment testing remain open.
Previously documented development-tool advisories remain unchanged.

Suggested commit when approved: `feat: redesign TethysGuard SOC frontend`

## Deep Ocean refinement

Updated the workspace, overview, event inspection, alert evidence, model contribution display and login.
Added loopback hosting, Windows shortcuts, graceful shutdown and authenticated synthetic ingestion.
Validation passed 49 frontend and 126 backend tests. See [the operator guide](docs/OCEAN.md) for
browser findings, comparison shots, limitations and study prompts.

Suggested commit after review — feat: refine Deep Ocean workspace and add local demo launcher
