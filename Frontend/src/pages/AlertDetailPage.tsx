import { useCallback, useEffect, useRef, useState } from "react";
import { useLiveRefresh } from "../live/useLiveRefresh";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import type { Alert, RelatedSecurityEvent } from "../api/types";
import { SeverityBadge } from "../components/Badges";
import { InvestigationPanel } from "../components/InvestigationPanel";
import { ErrorState, LoadingState, EmptyState } from "../components/PageState";
import { formatDate, humanize } from "../utils/format";
import { ArrowLeft, Fingerprint } from "lucide-react";
import { ScoreMeter } from "../ui/ScoreMeter";
import { EvidenceReport } from "../ui/EvidenceReport";

export function AlertDetailPage() {
  const { alertId } = useParams();
  const id = Number(alertId);
  const [alert, setAlert] = useState<Alert | null>(null);
  const [events, setEvents] = useState<RelatedSecurityEvent[]>([]);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const load = useCallback(async (background = false) => {
    const current = ++requestId.current;
    if (!background) setAlert(null);
    setError("");
    if (!Number.isSafeInteger(id) || id < 1) { setError("Invalid alert ID"); return; }
    try {
      const [item, related] = await Promise.all([api.alert(id), api.alertEvents(id)]);
      if (current === requestId.current) { setAlert(item); setEvents(related.events); }
    } catch (reason) {
      if (current === requestId.current) setError(reason instanceof Error ? reason.message : "Unable to load alert");
    }
  }, [id]);
  useEffect(() => {
    const requests = requestId;
    void load();
    return () => { ++requests.current; };
  }, [load]);
  useLiveRefresh(() => load(true));

  if (error && !alert) return <><Link to="/alerts">Back to alerts</Link><ErrorState message={error} /></>;
  if (!alert) return <LoadingState />;
  return <div className="page">
    {error && <p role="alert">Refresh failed: {error}. Your draft is preserved. <button onClick={() => void load(true)}>Retry refresh</button></p>}
    <Link to="/alerts" className="report-back"><ArrowLeft size={13} aria-hidden="true" />Back to alerts</Link>
    <header className="page-header"><div><p className="eyebrow">Investigation · Alert {alert.id}</p><h1>{alert.title}</h1><p>{alert.description}</p></div><SeverityBadge severity={alert.severity} /></header>
    <div className="detection-strip">
      <span>{alert.rule_id ?? "Legacy rule"}</span>
      <span>{alert.mitre_technique_id ?? "Unmapped"} {alert.mitre_technique_name}</span>
      <time dateTime={alert.detected_at ?? alert.timestamp}>{formatDate(alert.detected_at ?? alert.timestamp)}</time>
      <span>{humanize(alert.status)}</span>
    </div>
    <div className="report-scores"><ScoreMeter label="Detection risk" value={alert.risk_score} /><ScoreMeter label="Detection confidence" value={alert.confidence} /><ScoreMeter label="Current triage priority" value={alert.priority?.score ?? null} /></div>
    <nav className="report-nav" aria-label="Investigation sections"><a href="#investigation">Investigation workspace</a><a href="#evidence">Detection evidence</a><a href="#related-events">Related telemetry</a></nav>
    <InvestigationPanel key={alert.id} alert={alert} onUpdate={updated => {
      ++requestId.current; setAlert(updated);
    }} />
    {alert.priority && <section className="panel detail-panel">
      <h2>Triage priority: {alert.priority.score}/100 · {humanize(alert.priority.label)}</h2>
      <p>{alert.priority.policy} · A prioritization heuristic, not a probability of compromise. Original detection risk remains unchanged.</p>
      <dl className="detail-grid">{Object.entries(alert.priority.factors).map(([factor, value]) => <div key={factor}><dt>{humanize(factor)}</dt><dd>{value.toFixed(1)} points</dd></div>)}</dl>
    </section>}
    <section className="panel detail-panel" id="evidence"><div className="report-heading"><span className="report-icon"><Fingerprint size={20} aria-hidden="true" /></span><div><h2>Detection context</h2></div></div><dl className="detail-grid">
      <div><dt>Rule</dt><dd>{alert.rule_id ?? "Legacy"} · {alert.rule_name ?? "Unavailable"}</dd></div>
      <div><dt>Source</dt><dd>{humanize(alert.detection_source)}</dd></div>
      <div><dt>Category</dt><dd>{humanize(alert.category)}</dd></div>
      <div><dt>Risk / Confidence</dt><dd>{alert.risk_score ?? "—"} / {alert.confidence ?? "—"}</dd></div>
      <div><dt>Detected</dt><dd>{formatDate(alert.detected_at ?? alert.timestamp)}</dd></div>
      <div><dt>MITRE ATT&CK</dt><dd>{alert.mitre_technique_id ?? "Unmapped"} {alert.mitre_technique_name}</dd></div>
      <div><dt>Tactic</dt><dd>{alert.mitre_tactic ?? "Unavailable"}</dd></div>
    </dl><h3>Evidence at detection</h3><EvidenceReport evidence={alert.evidence} /></section>
    <section className="panel" id="related-events"><div className="panel-heading"><div><p className="eyebrow">LINKED OBSERVATIONS</p><h2>Related events</h2></div><span>{events.length} events</span></div>
      {events.length === 0 ? <EmptyState message="No related events available" /> : <div className="table-wrap"><table><thead><tr><th>Event</th><th>Source / Host</th><th>Relationship</th><th>Observed</th><th>Message</th></tr></thead><tbody>{events.map(event => <tr key={event.id}><td>{humanize(event.event_type)}<small>#{event.id}</small><details className="event-record"><summary>Inspect event</summary><pre>{JSON.stringify(event, null, 2)}</pre></details></td><td>{event.source_ip}<small>{event.host ?? event.destination_ip ?? "—"}</small></td><td>{humanize(event.relationship)}</td><td>{formatDate(event.timestamp)}</td><td className="event-message">{event.message ?? "—"}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
