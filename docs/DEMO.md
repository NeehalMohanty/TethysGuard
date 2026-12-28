# Five-minute portfolio demo

Use synthetic data only. Never record passwords, session cookies, real investigation evidence,
or personal information in screenshots or a public walkthrough.

## Prepare an isolated database

From the repository root, with the Python environment active:

```powershell
$env:TETHYSGUARD_DATABASE_PATH = Join-Path $env:TEMP ("tethysguard-demo-" + [guid]::NewGuid().ToString() + ".db")
python -m examples.create_demo --database $env:TETHYSGUARD_DATABASE_PATH
python -m Backend.manage_users bootstrap --username admin
python -m uvicorn Backend.main:app --host 127.0.0.1 --port 8000
```

The generator refuses an existing path. It creates 80 benign baseline events plus synthetic failed
logins, a scan, and malware activity. No accounts, passwords, or network attacks are generated.
Choose your own password at the hidden bootstrap prompt.
Use the same terminal/database variable for bootstrap and backend; a different terminal without it uses the default DB.

In a second terminal:

```powershell
cd Frontend
npm ci
npm run dev
```

Open http://localhost:5173 and sign in. The frontend's default proxy targets port 8000.
When finished, stop the demo backend and close its terminal; do not carry the demo database variable
into a normal development session. The temporary database is retained until you choose to remove it.

## Walkthrough

1. **Overview:** explain event ingestion, stored evidence, rule detections and correlation. Show the live status.
2. **Alerts:** choose Highest priority. Open an alert and explain the factor breakdown versus original detection risk.
3. **Investigation:** assign an analyst, add a note, resolve/reopen. Show immutable-in-the-UI notes and account-linked history.
4. **Live:** open the same alert in two tabs; keep an unsaved note in one and save a status in the other.
5. **Anomaly lab:** paste baseline IDs 1–80 printed by the generator, confirm their synthetic benign provenance, and train.
   Preview the example below while the model is disabled. Then enable it explicitly if demonstrating ingestion.
6. **Honest evaluation:** run the evaluation command and explain the four benign false alarms and four missed cases.
7. **Permissions:** optionally create a viewer account, sign in separately, and demonstrate read-only controls.

Novel preview JSON (no event is stored by Preview):

```json
{"source_ip":"203.0.113.90","event_type":"data_export","host":"unfamiliar-host","username":"unknown-user"}
```

To generate an actual novelty alert, submit this JSON to the authenticated `POST /api/events`
using the cookie/CSRF procedure in README after enabling the model. The server—not the preview UI—creates the alert.

## Interview talking points

- Why backend authorization matters even when buttons are hidden.
- Why writes and audit entries share a transaction.
- Why SSE sends invalidations and REST remains the record source.
- How grouped evidence changes triage priority without rewriting original detection scores.
- Why anomaly != attack, and why the model is opt-in.
- What SQLite and per-stream polling trade off against simplicity.

Suggested screenshots: Overview, priority explanation/investigation, Anomaly lab preview.
Use only this synthetic database; screenshots are demonstration evidence, not proof of production readiness.
