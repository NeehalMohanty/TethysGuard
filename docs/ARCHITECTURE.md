# TethysGuard v1 architecture

TethysGuard is a single-tenant educational SOC application: every authenticated role can read
all security events and alerts. It is not a tenant-isolated managed SOC service.

## Data flow and ownership

1. FastAPI routes validate native or SSH telemetry; admin permissions protect ingestion.
2. The event service inserts an event and runs explainable rules, time-window correlation,
   and optionally the currently enabled anomaly model in the same transaction.
3. Matching detections create alerts or append grouped evidence to an existing unresolved alert.
4. Investigation services atomically save status/ownership/notes and their account-linked audit entries.
5. SQLite triggers increment a committed-data revision. SSE notifies signed-in browsers;
   the typed frontend client fetches current authorized REST representations.
6. The browser renders risk factors and evidence as text, preserves drafts during live refresh,
   and delegates all authorization decisions to the backend.

## Module boundaries

- `Backend/routes/`: input validation, permissions, HTTP semantics.
- `services.py`: storage and detection orchestration; `investigation.py`: analyst workflow.
- `detection.py` / `correlation.py`: deterministic detection logic.
- `risk.py`: versioned, deterministic triage scoring shared by SQLite queue sorting and API explanations.
- `anomaly.py`: pure model fitting/scoring plus optional ingestion integration.
- `database.py`: additive schema initialization, foreign keys, transaction helpers, live revision triggers.
- `auth.py`: password hashing, cookie sessions, CSRF, roles and account audits.
- `live.py`: bounded authenticated notification streams, not an event archive.
- `Frontend/src/api/`, `auth/`, `live/`: shared transport/session/refresh plumbing.

## Risk policy: triage-v1

Score = round-half-up(0.6 × original risk + 0.2 × severity base +
0.1 × confidence + evidence bonus + correlation bonus), capped at 100.
Severity bases: low 25, medium 50, high 75, critical 100.
Missing original risk falls back to the severity base; missing confidence contributes zero.
Each additional linked event contributes 2 points, capped at 10; correlation adds 5.
Resolved alerts receive priority zero, with an explicit negative adjustment in the explanation.
Reopening restores the calculated priority. Original detection risk is never rewritten.

Urgent >=80, high >=60, medium >=40, otherwise low. Closed is a workflow label, not evidence
that the underlying event was harmless. Scores are portfolio policy choices, not calibrated probabilities.
SQL sorting calls the same scoring function before pagination, with an ID tie-breaker.
Evidence growth, resolution and reopening update priorities through existing live notifications.
Priority sorting computes across matching rows; optimize/materialize this if event volumes grow substantially.

## Optional categorical novelty model

The model learns event-type, host and username frequencies from 20–500 explicitly reviewed benign
events. Missing values form a distinct category. Per-feature probabilities use add-one smoothing
with one reserved unseen-category bucket. Score is the mean negative natural log probability.
Cutoff is max(3.0, training-score 99th percentile + 1.5). Greater-than-cutoff observations are unusual.

This is a small unsupervised statistical-learning baseline implemented with Python's standard library,
not Isolation Forest, a neural network, or a trained malware classifier. Features are treated as independent.
It ignores payload semantics, timing, IP reputation and feature interactions, so benign environment
changes can trigger it and malicious activity resembling the baseline can evade it.
The reviewed-baseline assumption follows the distinction between
[novelty and outlier detection](https://scikit-learn.org/stable/modules/outlier_detection.html);
scikit-learn is not a dependency of this implementation.

Admin-only training stores JSON parameters, source event IDs, author and time; no pickle uploads.
Events already linked to alerts cannot enter a training baseline. That guard is not proof the remaining
events are benign: baseline review, poisoning prevention and periodic evaluation remain operator responsibilities.
New models start disabled and supersede the previous current model, whose record is retained.
Activation uses a model-ID precondition to reject stale controls; training/activation are audited.
Preview never inserts telemetry. Enabled models evaluate new events only; they do not retrain automatically.
Anomaly alerts retain model ID/score/cutoff/contributions and intentionally omit confidence and MITRE claims.

## Evaluation

Run `python -m examples.evaluate_anomaly`. The 80 training and 38 held-out observations are synthetic.
Test records are disjoint from training; the cutoff is not tuned on test labels.

| Detector | TP | FP | TN | FN | Precision | Recall |
|---|---:|---:|---:|---:|---:|---:|
| Event rules only | 5 | 0 | 24 | 9 | 1.0000 | 0.3571 |
| Novelty only | 10 | 4 | 20 | 4 | 0.7143 | 0.7143 |
| Rules + novelty | 10 | 4 | 20 | 4 | 0.7143 | 0.7143 |

These deliberately simple cases demonstrate additional detections, false positives, and misses.
The comparison excludes multi-event correlation. It is not a representative security benchmark,
evidence of real-world accuracy, or justification for enabling automated response.
