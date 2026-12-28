import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { AnomalyModel, AnomalyPreview } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { LoadingState } from "../components/PageState";
import { formatDate } from "../utils/format";
import { FlaskConical, RefreshCw, ScanLine } from "lucide-react";
import "./AnomalyPage.css";

export function AnomalyPage() {
  const { user } = useAuth();
  const admin = user?.role === "admin";
  const [model, setModel] = useState<AnomalyModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [ids, setIds] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [event, setEvent] = useState('{"source_ip":"192.0.2.50","event_type":"normal_activity","host":"lab-01","username":"demo"}');
  const [preview, setPreview] = useState<AnomalyPreview | null>(null);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    api.anomalyModel().then(result => { if (active) setModel(result.model); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : "Model service unavailable"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [revision]);
  async function perform(action: () => Promise<void>) {
    setBusy(true); setError("");
    try { await action(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Operation failed"); }
    finally { setBusy(false); }
  }
  async function train() {
    const values = ids.split(/[\s,]+/).filter(Boolean).map(Number);
    if (!reviewed || values.length < 20 || values.length > 500 ||
      new Set(values).size !== values.length || values.some(id => !Number.isSafeInteger(id) || id < 1)) {
      throw new Error("Choose 20–500 distinct positive event IDs and confirm your baseline review.");
    }
    const result = await api.trainAnomaly(values);
    setModel(result.model); setPreview(null); setReviewed(false);
  }
  return <div className="page anomaly-page">
    <header className="page-header"><div><p className="eyebrow">RESEARCH / EXPERIMENTAL NOVELTY DETECTION</p><h1>Anomaly lab</h1>
      <p>Review baseline provenance and measure how unusual an event looks to the model.</p></div>
      <button disabled={busy || loading} onClick={() => setRevision(value => value + 1)}><RefreshCw size={14} aria-hidden="true" />Refresh model</button></header>
    <div className="lab-notice"><FlaskConical size={17} aria-hidden="true" /><span>RESEARCH MODE</span><p>A high novelty score flags unfamiliar activity for review. Rules and correlation run independently.</p></div>
    {error && <p role="alert">{error}</p>}
    {loading ? <LoadingState /> : <section className="panel detail-panel model-panel">
      <div className="report-heading"><span className="report-icon"><FlaskConical size={20} aria-hidden="true" /></span><div><p className="eyebrow">MODEL REGISTRY / CURRENT BASELINE</p><h2>{model ? `Model #${model.id} · ${model.enabled ? "Enabled" : "Disabled"}` : "No model trained"}</h2></div></div>
      {model && <div className="lab-metrics"><div><small>BASELINE OBSERVATIONS</small><strong>{model.sample_count}</strong></div><div><small>NOVELTY CUTOFF</small><strong>{model.threshold}</strong></div><div><small>DETECTOR STATE</small><strong className={model.enabled ? "model-enabled" : ""}>{model.enabled ? "Enabled" : "Disabled"}</strong></div></div>}
      {model && <><p>{model.algorithm} · {model.sample_count} baseline events · cutoff {model.threshold}</p>
        <p>Trained {formatDate(model.trained_at)}. Scores are mean negative log-likelihood, not confidence percentages.</p>
        <details><summary>Baseline provenance</summary><p>Event IDs: {model.training_event_ids.join(", ")}</p></details>
        {admin && <button disabled={busy} onClick={() => void perform(async () => {
          setModel((await api.switchAnomaly(model.id, !model.enabled)).model);
        })}>{model.enabled ? "Disable detector" : "Enable detector"}</button>}</>}
      <p>Only newly ingested events are evaluated when enabled. Rules and correlation keep running independently.</p>
    </section>}
    {admin && !loading && <section className="panel detail-panel training-panel"><p className="eyebrow">01 / BASELINE PREPARATION · ADMIN ONLY</p><h2>Train a reviewed baseline</h2>
      <p>Use 20–500 existing benign event IDs from Events. Alert-linked events are rejected. A new model replaces the current model and starts disabled; previous model records remain stored.</p>
      <label>Baseline event IDs<textarea aria-label="Baseline event IDs" rows={3} value={ids} onChange={e => setIds(e.target.value)} disabled={busy} /></label>
      <label className="baseline-review"><input type="checkbox" checked={reviewed} disabled={busy} onChange={e => setReviewed(e.target.checked)} /> I reviewed these events as benign and understand the model replacement.</label>
      <button disabled={busy || !reviewed} onClick={() => void perform(train)}>Train baseline</button>
    </section>}
    {user?.role !== "viewer" && model && <section className="panel detail-panel preview-panel"><div className="report-heading"><span className="report-icon"><ScanLine size={20} aria-hidden="true" /></span><div><p className="eyebrow">02 / NON-PERSISTENT ANALYSIS</p><h2>Preview without storing an event</h2></div></div>
      <label>Event JSON<textarea aria-label="Event JSON" rows={5} value={event} disabled={busy} onChange={e => setEvent(e.target.value)} /></label>
      <button disabled={busy} onClick={() => void perform(async () => {
        const value: unknown = JSON.parse(event);
        if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Enter one JSON event object.");
        setPreview(await api.previewAnomaly(value as Record<string, unknown>));
      })}>Preview novelty</button>
      {preview && <div role="status" className="novelty-result"><p className="eyebrow">ANALYSIS RESULT / MODEL #{preview.model_id}</p><h3>{preview.unusual ? "Unusual — investigate, do not assume malicious" : "Within the learned baseline cutoff"}</h3>
        <div className="lab-metrics"><div><small>OBSERVED NOVELTY</small><strong>{preview.score.toFixed(4)}</strong></div><div><small>MODEL CUTOFF</small><strong>{preview.threshold}</strong></div></div>
        <h3>Feature contributions</h3>
        <div className="factor-plot">{Object.entries(preview.factors).map(([feature,value]) =>
          <div key={feature}><span>{feature.replaceAll("_"," ")}</span>
            <meter aria-label={feature} min={0} max={Math.max(1,...Object.values(preview.factors))} value={value} />
            <code>{value.toFixed(4)}</code>
          </div>)}</div>
        <p>Previously unseen features: {preview.unseen_features.join(", ") || "none"}</p>
        <details><summary>Inspect scoring contributions JSON</summary><pre>{JSON.stringify(preview.factors, null, 2)}</pre></details></div>}
    </section>}
  </div>;
}
