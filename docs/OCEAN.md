# TethysGuard · Deep Ocean

## Run on Windows

Double-click **TethysGuard.cmd** in the repository. Keep the window open. The first launch builds React as needed. An empty account table triggers the existing local bootstrap prompt for admin. Choose your own 15–128 character password and repeat it. Sign in at http://127.0.0.1:5173/app/ after Ready. Use **Stop.cmd** or Ctrl+C in that server window. Close the browser tab when changing modes and sign in again.

Double-click **InstallShortcut.cmd** for a normal workspace shortcut. It uses Windows' DesktopDirectory, the checkout's absolute working directory and a locally drawn ICO. Run it again after moving the checkout and removing the old shortcut. Remove the shortcut through Explorer by deleting TethysGuard.lnk. Windows may require your local PowerShell policy to allow the script. The launcher also works directly.

On a clean checkout use the README Python and Node versions. Run from the project root in PowerShell, skipping environment creation when already configured.

~~~powershell
python -m venv Backend\venv
.\Backend\venv\Scripts\python.exe -m pip install -r requirements.txt
npm --prefix Frontend ci
.\TethysGuard.cmd
~~~

For hot reload, stop the launcher, run the two commands below in separate root terminals, and browse to http://127.0.0.1:5173/. Vite proxies API and health calls to 8000. Stop each development terminal with Ctrl+C.

~~~powershell
.\Backend\venv\Scripts\python.exe -m uvicorn Backend.main:app --host 127.0.0.1 --port 8000
npm --prefix Frontend run dev -- --host 127.0.0.1 --strictPort
~~~

## Run a portfolio demo

1. Close the ordinary workspace using Stop.cmd. Double-click Demo.cmd. Choose a separate admin password at first setup. The demo uses %LOCALAPPDATA%\TethysGuard\synthetic.db across restarts. Look for Synthetic demo on the sign-in page and workspace bar.
2. Sign in. Observe the current totals. Double-click SubmitDemo.cmd and sign in at the hidden password prompt with the demo admin. This creates a separate authenticated HTTP session and signs it out after import. The console reports accepted and rejected records and actual alert IDs.
3. Open Events and filter by failed_login. Expand a row. The 87 inputs include 80 successful login observations, five synthetic failed logins, one port_scan record and one malware_detected record. The importer sends JSON only. All addresses come from documentation ranges. Rules and correlation decide which records produce alerts. Repeating the import adds records and may group evidence into existing alerts.
4. Open Alerts and select a detection. Review risk, confidence, priority, evidence, technique and related events. Change status to Investigating, save and check history. Inspect event expands in place, so you can collapse it and return to your form. Restart Demo.cmd after Stop.cmd to check persistence.
5. Optionally review the benign IDs in Events and train a baseline in Anomaly lab with reviewed IDs. Preview returns feature values without storing another event. On a fresh demo the initial 80 records are the synthetic baseline. Confirm IDs against your session before training.

The ordinary database follows Backend/config.py, including the existing legacy fallback or configured environment override. The demo path is reserved for the launcher. Store the demo and normal account credentials separately. For the older generator that creates an independent database directly through services, see DEMO.md.

## Diagnose startup

Check the console and %LOCALAPPDATA%\TethysGuard\startup.log. Progress logs include timestamps and failure categories. Examine /health for healthy and connected and /app/ for the sign-in screen. The host verifies both and fetches the entry JavaScript bundle before opening the browser. Use the printed URL if browser association fails.

- Port busy means another host or Vite already holds 5173. Stop your own session. Use Get-NetTCPConnection -LocalPort 5173 to identify a conflict.
- For dependency errors check Backend\venv or .venv, run the install steps, then npm --prefix Frontend run build. Rebuild manually after changing Vite environment configuration or missing assets. Local builds use a relative API base.
- A custom allowed-origin list must include http://127.0.0.1:5173. Configurations requiring secure cookies need their HTTPS workflow. Local launch rejects incompatible settings.
- SQLite errors call for checking the configured directory, permissions and free space. Keep the database intact. The startup initializer also runs in FastAPI lifespan.
- A stale active file can cause Stop to time out. A fresh successful launch writes a new random session name. Stop writes a file for that session only. The owning thread requests Uvicorn shutdown and clears its marker on exit. No PID or process-name termination is involved. An open notification stream may take several seconds to close.
- Use TethysGuard.cmd --no-browser for terminal diagnostics. Browser developer tools show request paths and HTTP statuses. Keep session cookies and CSRF tokens private.

## Study the code in four batches

**A · Shell and overview.** Read Frontend/src/theme/tokens.css, styles.css, ui/Brand.tsx, components/Layout.tsx, pages/DashboardPage.tsx and utils/analytics.ts in that order. The shell renders a child route inside Outlet. NavLink tracks the location and the session role controls account links. Shared CSS variables define the navy canvas, panel surfaces, cyan actions and severity colors. Grid columns collapse at smaller widths. Keyboard focus uses a visible outline. The motion media query and useReducedMotion control effects.

The overview stores a successful group of responses in React state. A request counter discards stale responses. The dashboard stats endpoint supplies all-record totals, severity and workflow counts. Recent events and alerts use separate timestamp-sorted requests capped at 100 each. The scope note reports the returned sample sizes. One UTC interval displays the most frequent types using count divided by interval size. Multiple intervals produce a stepped chart. The queue combines the five highest priority open and investigating alerts from each status and ranks the merged list. Check the request parameters and sample note when debugging an unexpected chart.

**B · Records and investigation.** Read pages/AlertsPage.tsx, AlertDetailPage.tsx, components/InvestigationPanel.tsx, pages/EventsPage.tsx, AnomalyPage.tsx and AnomalyPage.css. The browser keeps pending form fields in component state. The shared API client sends filters and offsets to FastAPI. Each expandable event uses native details and summary with escaped React text. Alert details load linked events through the alert-specific endpoint. Inspect the timeline after saving. Compare the recorded risk to triage factors, which explain queue order. Lab meters share a scale based on the largest returned contribution with a minimum scale of one. Inspect the JSON below them if a score looks surprising.

**C · Access and startup.** Read pages/LoginPage.tsx, Accounts.css, main.tsx, auth/AuthProvider.tsx, api/client.ts and local_app.py. The Windows script finds Python relative to its own folder. The launcher claims an exclusive loopback socket before building or initializing storage. A port lets the operating system direct a request to a specific listener. Uvicorn runs FastAPI and serves the Vite bundle from /assets. React Router uses /app for desktop links. React executes inside your browser. FastAPI checks the session cookie, role and CSRF header. SQLite stores events and investigation history on disk. The desktop server reads the build and serves it in the same process as the API.

Follow submit in local_app.py through Backend/routes/ingestion.py, Backend/ingestion.py and Backend/services.py. The importer checks the local session and mode, signs in, and sends a batch. The ingestion adapter validates each record and invokes create_security_event. Detection evaluates the telemetry, and SQLite persists results. Live notifications tell the UI to fetch current records. Compare Events with the command output when diagnosing missing detections.

**D · Verification.** Read Frontend/src/test/DashboardPage.test.tsx and analytics.test.ts, then tests/test_demo.py. Use these commands from the repository root.

~~~powershell
npm --prefix Frontend run build
npm --prefix Frontend run lint
npm --prefix Frontend test
.\Backend\venv\Scripts\python.exe -m pytest -q
powershell.exe -NoProfile -File .\InstallShortcut.ps1 -VerifyOnly
git diff --check
~~~

Build, lint and whitespace checks passed. Vitest passed 49 tests and pytest passed 126. Edge exercised loopback sign-in and logout, authenticated routes, alert search, status save and persistence, linked evidence, event filtering, paging, empty data, delayed and failed stats requests, skip-link focus and model training/preview. Tests used temporary database paths. First import accepted 87 events and generated three alerts. One subsequent import added four alerts with grouping. Another grouped matches into existing records. A check that assumed a single malware match timed out after repeated imports. The rerun confirmed both matching records and opened an investigation.

The launcher passed startup, build-on-change, readiness, duplicate bind rejection, ordinary-mode import refusal, stop and restart. The shortcut script created and reopened a temporary shortcut. Default browser launch ran during one startup. Automated browser inspection used an independent Edge session. Desktop installation, interactive first-run password entry, non-Edge browsers, full screen-reader testing and extended load testing remain owner checks. Prior dependency advisories are recorded in SECURITY.md.

[Before laptop](ocean/before1366.png) · [After laptop](ocean/after1366.png) · [Before desktop](ocean/before1920.png) · [After desktop](ocean/after1920.png) · [Tablet](ocean/after768.png) · [Phone](ocean/after390.png) · [Events](ocean/events1366.png) · [Investigation](ocean/investigation1366.png) · [Lab](ocean/lab1366.png)

## Independent practice

1. Change a single surface token and check focus contrast.
2. Adjust laptop metric density and verify the phone layout.
3. Trace Critical alerts from the metric through the client, dashboard route and database query.
4. Explain the readiness sequence using the startup log.
5. Trace a synthetic event ID into the investigation evidence and confirm persistence after restart.

## Questions for yourself

1. Where does the overview get the total event count?
2. What limits the activity chart's time range?
3. Why does a single time bucket use type counts?
4. Which component owns a draft investigation note?
5. How does the server authorize an analyst update?
6. What does a feature contribution measure?
7. Why can the API health and notification status differ?
8. How does the launcher detect an occupied port?
9. How does the submit command identify the demo session?
10. How does Stop.cmd target a particular running instance?

For the next sprint, consider preserving queue filters and scroll position across investigation navigation. Test that behavior with a long queue and a background refresh.
