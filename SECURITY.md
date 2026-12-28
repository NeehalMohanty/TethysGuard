# Security scope

TethysGuard v1 is a local, single-tenant portfolio application, not a certified or production-hardened SOC.
Do not expose the Vite development server or an unreviewed FastAPI installation to the public internet.

## Trust boundaries and protections

- Unauthenticated clients: data APIs require a valid server-side session.
- Viewer vs analyst vs admin: read/investigate/manage permissions are checked on the backend.
- Browser-origin attacks: explicit origins, HttpOnly/SameSite cookies and CSRF checks on writes.
- Untrusted telemetry: schema validation, parameterized SQL, plain-text evidence/notes, bounded submissions.
- Account compromise: salted password hashing, login throttling, session expiry and revocation.
- Model changes: admin-only, explicit baseline review, JSON-only storage, audited activation and stale-model checks.

Host/database administrators are trusted. Database access can change records and audit history.
Any authenticated user can read all tenant data. Baseline poisoning by a trusted admin is not prevented.
Do not ingest sensitive real-world logs into a public demo.

## Before any external deployment

- Review HTTPS termination, secure cookies, exact origins, same-site hosting, reverse-proxy request limits and rate limits.
- Serve the built SPA with a same-origin API proxy and SPA fallback, not Vite dev.
- Disable buffering/compression for SSE, set suitable idle timeouts and connection limits.
- Protect database files, backups and secrets; test backup restoration. Do not commit databases or credentials.
- Enforce body limits at the proxy too; the app's Content-Length guard is not a complete streaming-body limit.
- Plan retention, log redaction, concurrency/load testing, availability, monitoring and patch updates.
- Review model drift, poisoning and false-positive costs before enabling the experimental detector.
- Revisit MFA/SSO, API keys for agents, tamper resistance, ingest idempotency, and optimistic edit conflicts as needed.

Run `npm audit` and review Python dependency advisories regularly. `pip check` checks compatibility,
not security vulnerabilities. A passing audit/test suite is not proof that no security flaws exist.

## Reporting

Do not post credentials or exploitable private deployment details in public issues.
Use GitHub private vulnerability reporting if it is enabled for the repository; otherwise contact
the maintainer through a verified private channel before disclosing details. No response SLA is promised.
