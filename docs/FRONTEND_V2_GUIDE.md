# TethysGuard V2: understand your frontend

V2 is a frontend redesign on the existing React/FastAPI application. The API and database architecture stay in place. The ocean navy surfaces, cyan actions, violet research panels and geometric shield give the workspace its identity. Status labels remain readable without relying on color alone.

## 1. Follow one request through the application

The browser loads React through Vite. AuthProvider checks the existing cookie session. After login, App renders LiveProvider and Layout. Layout supplies navigation, your account role, the notification connection state and an Outlet; the selected page appears inside that outlet.

A page calls a method in src/api/client.ts. That shared client handles JSON, credentials, CSRF headers for mutations and authentication failures. In the current local preview, Vite proxies relative API requests to FastAPI on port 8000. FastAPI remains responsible for authorization, validation, detection and SQLite persistence. Hiding a button is usability, not an authorization boundary.

LiveProvider receives server-sent notifications. Pages refetch their relevant data through useLiveRefresh. Notifications do not replace authoritative API responses. Request-generation guards prevent an older dashboard request from overwriting a newer response. Investigation inputs retain their drafts during refresh.

## 2. File map

Paths below are relative to Frontend/.

| Area | Files | Purpose |
| --- | --- | --- |
| Design language | src/theme/tokens.css, src/styles.css | Colors, fonts, borders, spacing, responsive grids, tables and motion |
| Identity | src/ui/Brand.tsx | Original reusable SVG mark and wordmark |
| Application shell | src/components/Layout.tsx | Navigation, role-aware account actions, UTC clock, skip link and page outlet |
| Login and accounts | src/pages/LoginPage.tsx, Accounts.css, AccountPage.tsx, UsersPage.tsx | Split login artwork, password visibility, account forms |
| Shared UI | src/ui/Panel.tsx, MetricCard.tsx, ScoreMeter.tsx, EvidenceReport.tsx | Consistent panels, totals, score meters and readable evidence |
| Overview | src/pages/DashboardPage.tsx, src/utils/analytics.ts | Real totals, sampled analytics and unresolved priority queue |
| Investigations | src/pages/AlertDetailPage.tsx, src/components/InvestigationPanel.tsx | Scores, detection context, evidence, status, assignment, notes and timeline |
| Record browsers | src/pages/AlertsPage.tsx, EventsPage.tsx | Filters, clear controls, pagination, sorting and tables |
| Research | src/pages/AnomalyPage.tsx, AnomalyPage.css | Baseline registry, admin training and non-persistent novelty preview |
| Runtime states | src/ui/useApiHealth.ts, useReducedMotion.ts, src/components/PageState.tsx | Health checks, motion preference, loading and errors |
| Regression checks | src/test/analytics.test.ts, DashboardPage.test.tsx | Sample boundaries, missing scores, real totals and failed refreshes |

Existing auth, live-stream, investigation and API tests remain in place.

## 3. Design tokens and reusable React components

A CSS custom property is a named design value. For example, --cyan is the primary accent and --surface is a panel background. Change the tokens file to update shared surfaces and controls together. Some chart and semantic badge colors are explicit values in DashboardPage.tsx and styles.css; coordinate those when changing the palette.

A component is a reusable function that produces UI from inputs called props. Panel accepts a title, optional eyebrow/action and children. Children are the content placed between its opening and closing tags. MetricCard accepts a label, number, icon, tone and explanatory note. Reusing these components gives new panels the same spacing and behavior.

No new dependencies or remote assets were added for this redesign. React handles state and composition; existing Recharts renders charts; existing Lucide supplies icons. The shield artwork uses SVG and CSS. Fonts use a local/system stack with Inter when available, then Segoe UI and system fallbacks. Inter is not bundled or fetched.

## 4. What each chart actually means

Six metric cards use the dashboard endpoint: all stored events, all alerts, open alerts, critical alerts, investigating alerts and resolved alerts. Critical includes all workflow statuses.

Activity groups the latest 100 events into UTC time buckets. One observed hour produces one point, not an invented trend line. Longer ranges use wider buckets. Empty intervals describe only this sample. Invalid timestamps are excluded.

Severity and workflow breakdowns use full-database dashboard counts. Rule frequencies, risk/confidence ranges, observed MITRE techniques and high-risk rows use the latest 100 alerts. Missing scores remain unknown rather than becoming zero. MITRE mappings are observed labels, not a measurement of defensive coverage.

The unresolved queue fetches the top five open alerts and top five investigating alerts separately, then merges, sorts and takes five. This avoids treating a recent-alert sample as the global priority queue.

Recharts receives arrays of plain objects. Numeric tables and legends provide an alternative to interpreting chart geometry. Scores are not probabilities of compromise. The anomaly model's negative-log-likelihood score is especially different from a 0–100 risk score.

## 5. Motion, responsiveness and accessibility

CSS handles short hover transitions, page entrance and the login artwork. MetricCard animates actual number changes with requestAnimationFrame and cancels obsolete frames. Charts animate briefly through Recharts. No artificial metric changes or decorative telemetry are generated.

useReducedMotion observes the operating-system preference, while a CSS media query disables decorative transitions and animations. This helps users who experience discomfort from motion.

Grid and flex layouts reshape at viewport breakpoints. Desktop uses a sidebar and multiple columns; small screens wrap navigation, use two metric columns and stack analytics panels. Tables scroll inside their own containers instead of stretching the document.

Forms have labels; icon-only actions have accessible names; focus outlines and a skip link support keyboard use. Native details elements expose raw evidence and numeric chart values. These are accessibility basics, not a formal WCAG certification; screen-reader and broader contrast audits remain useful follow-up work.

## 6. Customizing it yourself

- Colors: start with theme/tokens.css; coordinate chart constants and badge colors.
- Panels: use Panel and pass meaningful content through children; place it in a dashboard grid.
- Layout: adjust grid-template-columns and media queries in styles.css; check narrow screens afterwards.
- Icons: import another existing Lucide icon and pass it to MetricCard, or use it with an accessible label.
- Motion: adjust --duration and the explicit chart/counter durations; preserve reduced-motion handling.
- Login art: edit the SVG geometry in LoginPage.tsx and the matching Accounts.css styles.

Keep permanent observations in the API/database. Keep temporary UI state, such as an unsaved filter or note, in React. Never hardcode production-looking metrics to make a panel look busy.

## 7. Run and test

Use the existing README setup instructions for environment configuration, database selection and first admin creation. Never publish credentials. For a disposable demo, follow docs/DEMO.md and use a separate database.

From the repository root:

```powershell
.\Backend\venv\Scripts\python.exe -m pytest -q
```

From Frontend/:

```powershell
npm run build
npm run lint
npm test
npm run dev -- --host 127.0.0.1
```

The current preview is http://127.0.0.1:5173 with FastAPI at http://127.0.0.1:8000. It uses an isolated synthetic database, not the existing project database.

Verification for this redesign: frontend build and lint passed; 49 frontend tests and 126 backend tests passed. Browser checks used local Microsoft Edge at desktop, 768px tablet and 390px phone widths. Login, navigation, health failure handling and page-overflow checks passed without runtime errors. See PROGRESS.md for the final interaction check results.

Unverified: Safari/Firefox, formal screen-reader testing, production deployment and hosted CI. Existing development-tool dependency advisories documented in SECURITY.md were not resolved by this visual redesign.

## 8. Five exercises

1. Change the primary accent token, then identify which chart colors need a matching change.
2. Add a read-only panel describing one real dashboard metric using Panel.
3. Change the desktop metric grid to three columns; preserve its phone layout.
4. Add an analytics test containing timestamps on two sides of midnight UTC.
5. Turn on reduced motion in your browser tools and explain which animations stop and why.

## 9. Five interview questions

1. Why should authorization be enforced by FastAPI even when React hides admin controls?
2. How do you distinguish a global database metric from analytics computed on a page of records?
3. Why can live refetches overwrite an investigation draft, and how does this UI avoid that?
4. What are the benefits of design tokens and reusable components?
5. Why are anomaly novelty, detection confidence and triage priority different concepts?

Practice answering with examples from this repository rather than memorizing framework definitions.

## 10. A walkthrough to say aloud

“TethysGuard uses a React frontend and a FastAPI backend with SQLite. The frontend authenticates through cookie sessions, and the shared API client handles requests and CSRF protection. FastAPI validates inputs and enforces roles. Live notifications trigger fresh API reads. My redesign adds reusable panels and design tokens, with responsive layouts and reduced-motion support. Dashboard totals come from aggregate API data, while recent-event charts clearly state their sample limits. Investigation pages keep draft inputs separate from refreshed records. Automated tests check both security workflows and analytics boundaries.”

## Limits worth understanding

There is no cross-alert analyst-action feed endpoint; investigation activity remains available per alert. There are no fabricated global trends, geographic attack maps or MITRE coverage percentages. Health is a periodic API/database check, distinct from the live notification connection. “V2” names the interface redesign; application version metadata remains 1.0.0. No commit, push or deployment was performed.

Suggested later commit: feat: redesign TethysGuard SOC frontend
