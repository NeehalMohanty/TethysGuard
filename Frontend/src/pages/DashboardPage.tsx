import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, BellRing, CircleAlert, ShieldAlert, ScanSearch, CheckCheck, RefreshCw, ArrowUpRight, Info, Radar } from "lucide-react";
import { Link } from "react-router-dom";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api/client";
import type { Alert, DashboardStats, SecurityEvent } from "../api/types";
import { SeverityBadge, StatusBadge } from "../components/Badges";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";
import { useLiveRefresh } from "../live/useLiveRefresh";
import { useLive } from "../live/LiveContext";
import { MetricCard } from "../ui/MetricCard";
import { Panel } from "../ui/Panel";
import { useReducedMotion } from "../ui/useReducedMotion";
import { useApiHealth } from "../ui/useApiHealth";
import { activityBuckets, alertAnalytics } from "../utils/analytics";
import { formatDate, humanize } from "../utils/format";

interface DashboardData {
  stats: DashboardStats; alerts: Alert[]; events: SecurityEvent[]; queue: Alert[];
  totalSampleAlerts: number; totalSampleEvents: number; refreshed: string;
}
const colors: Record<string, string> = { critical: "#ef5265", high: "#e99352", medium: "#d29922", low: "#729ed6" };
const tooltipStyle = { background: "#14273b", border: "1px solid #335069", borderRadius: 6, fontSize: 10, color: "#f0f6ff" };
const tick = { fill: "#92a6bf", fontSize: 9 };

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const requestId = useRef(0);
  const reduced = useReducedMotion();
  const health = useApiHealth();
  const live = useLive();
  const load = useCallback(async () => {
    const current = ++requestId.current;
    setRefreshing(true); setError("");
    try {
      const [stats, alerts, events, open, investigating] = await Promise.all([
        api.dashboard(),
        api.alerts({limit: 100, sort_by: "timestamp", sort_order: "desc"}),
        api.events({limit: 100, sort_by: "timestamp", sort_order: "desc"}),
        api.alerts({limit: 5, status: "open", sort_by: "priority", sort_order: "desc"}),
        api.alerts({limit: 5, status: "investigating", sort_by: "priority", sort_order: "desc"}),
      ]);
      if (current !== requestId.current) return;
      const queue = [...(open.alerts ?? []), ...(investigating.alerts ?? [])]
        .sort((a,b) => (b.priority?.score ?? 0) - (a.priority?.score ?? 0) || b.id - a.id).slice(0,5);
      setData({stats, alerts: alerts.alerts ?? [], events: events.events ?? [], queue,
        totalSampleAlerts: alerts.total, totalSampleEvents: events.total, refreshed: new Date().toISOString()});
    } catch (reason) {
      if (current === requestId.current) setError(reason instanceof Error ? reason.message : "Unable to load dashboard");
    } finally { if (current === requestId.current) setRefreshing(false); }
  }, []);
  useEffect(() => { const requests = requestId; void load(); return () => { ++requests.current; }; }, [load]);
  useLiveRefresh(load);
  if (error && !data) return <ErrorState message={error} retry={() => void load()} />;
  if (!data) return <LoadingState label="Building your threat operations overview" />;
  const activity = activityBuckets(data.events);
  const analytics = alertAnalytics(data.alerts);
  const severityData = Object.entries(data.stats.severity).map(([name,value]) => ({ name:humanize(name), key:name, value }));
  const statusColors = {open:"#e99352", investigating:"#55D5E5", resolved:"#32c99a"};
  const highRisk = data.alerts.filter(alert => alert.risk_score !== null && alert.risk_score >= 80 && alert.status !== "resolved").slice(0,3);
  const sampleLabel = `LATEST ${data.alerts.length} ALERTS`;
  return <div className="page dashboard-page">
    <header className="page-header command-header">
      <div><h1>Security overview</h1>
        <div className="command-meta">
          <span className={`health-chip ${health.status === "API healthy" ? "healthy" : ""}`} title="Checked against /health every 30 seconds"><span className="status-dot" aria-hidden="true" />{health.status}</span>
          <span>Updated <time dateTime={data.refreshed}>{new Date(data.refreshed).toLocaleTimeString([], {hour:"2-digit", minute:"2-digit", second:"2-digit"})}</time></span>
          <span>Updates: {live.status}</span>
        </div>
      </div>
      <div className="command-actions"><button disabled={refreshing} onClick={() => { void load(); void health.check(); }}><RefreshCw size={14} className={refreshing && !reduced ? "spin" : ""} aria-hidden="true" />{refreshing ? "Refreshing…" : "Refresh overview"}</button><Link className="button-link primary-button" to="/alerts">Investigate<ArrowUpRight size={14} aria-hidden="true" /></Link></div>
    </header>
    {error && <p className="data-scope-note refresh-error" role="alert">Refresh failed: {error}. Displaying previously loaded data from {formatDate(data.refreshed)}.</p>}
    <div className="section-label"><span>SECURITY POSTURE</span><span>ALL STORED RECORDS</span></div>
    <section className="metric-grid" aria-label="Security totals">
      <MetricCard icon={Activity} label="Total events" value={data.stats.total_events} tone="cyan" note="Ingested telemetry" />
      <MetricCard icon={BellRing} label="Total alerts" value={data.stats.total_alerts} tone="blue" note="Stored detections" />
      <MetricCard icon={CircleAlert} label="Open alerts" value={data.stats.alert_status.open} tone="amber" note="Awaiting investigation" />
      <MetricCard icon={ShieldAlert} label="Critical alerts" value={data.stats.severity.critical} tone="red" note="Across all statuses" />
      <MetricCard icon={ScanSearch} label="Active investigations" value={data.stats.alert_status.investigating} tone="violet" note="Work in progress" />
      <MetricCard icon={CheckCheck} label="Resolved alerts" value={data.stats.alert_status.resolved} tone="green" note="Closed investigations" />
    </section>
    <p className="data-scope-note"><Info size={13} aria-hidden="true" /><span>Totals and severity/status breakdowns cover all records. Activity uses the latest {data.events.length} of {data.totalSampleEvents} events; rule, risk and technique analysis uses the latest {data.alerts.length} of {data.totalSampleAlerts} alerts. </span></p>
    <div className="analytics-main">
      <Panel title="Security event activity" action={<span className="sample-tag">SAMPLED · UTC</span>}>
        {activity.length ? <>
          {activity.length === 1 ? <div className="hour-summary">
            <strong>{activity[0].count} sampled {activity[0].count === 1 ? "event" : "events"}</strong>
            <time>{activity[0].label} UTC</time>
            <span>Top event types in this interval</span>
            {Object.entries(data.events.reduce<Record<string,number>>((counts,event) => {
              counts[event.event_type] = (counts[event.event_type] ?? 0) + 1
              return counts
            }, Object.create(null))).sort((a,b) => b[1]-a[1]).slice(0,4).map(([type,count]) =>
              <div className="bucket-type" key={type}>
                <span>{humanize(type)}</span><meter aria-label={type} min={0} max={activity[0].count} value={count}/><b>{count}</b>
              </div>)}
          </div> : <div className="chart-container" role="img" aria-label={`Activity histogram for ${data.events.length} sampled events; full values available below.`}>
            <ResponsiveContainer width="100%" height="100%"><AreaChart data={activity} margin={{top:10,right:12,left:-24,bottom:0}}>
              <defs><linearGradient id="event-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#55D5E5" stopOpacity={.24}/><stop offset="100%" stopColor="#55D5E5" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid stroke="#24364b" strokeDasharray="3 5" vertical={false}/>
              <XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false} minTickGap={36}/><YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false}/>
              <Tooltip contentStyle={tooltipStyle} labelStyle={{color:"#f0f6ff"}} cursor={{stroke:"#43e0ed44"}}/>
              <Area type="stepAfter" dataKey="count" name="Sampled events" stroke="#55D5E5" strokeWidth={2} dot={false} fill="url(#event-area)" isAnimationActive={!reduced} animationDuration={450}/>
            </AreaChart></ResponsiveContainer>
          </div>
          }<details className="chart-data"><summary>View activity values · UTC</summary><div className="table-wrap"><table><caption className="sr-only">Sampled events by UTC interval start</caption><thead><tr><th>Interval start (UTC)</th><th>Events</th></tr></thead><tbody>{activity.map(item => <tr key={item.timestamp}><td>{new Date(item.timestamp).toISOString()}</td><td>{item.count}</td></tr>)}</tbody></table></div></details>
          <p className="chart-caption">Observed range: {formatDate(data.events.at(-1)?.timestamp)} – {formatDate(data.events[0]?.timestamp)}. Counts cover sampled events only.</p>
        </> : <EmptyState message="No event activity available" />}
      </Panel>
      <Panel title="Threat severity" action={<span className="sample-tag">ALL ALERTS</span>}>
        {data.stats.total_alerts ? <div className="donut-layout">
          <div className="chart-container donut" role="img" aria-label={severityData.map(item=>`${item.name}: ${item.value}`).join(", ")}>
            <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={severityData} dataKey="value" innerRadius="65%" outerRadius="84%" paddingAngle={3} stroke="none" isAnimationActive={!reduced} animationDuration={450}>{severityData.map(item=><Cell key={item.key} fill={colors[item.key]}/>)}</Pie></PieChart></ResponsiveContainer>
            <div className="donut-center"><strong>{data.stats.total_alerts}</strong><small>TOTAL ALERTS</small></div>
          </div><div className="chart-legend">{severityData.map(item=><div key={item.key}><span className="legend-dot" style={{background:colors[item.key]}}/><span className="legend-label">{item.name}</span><strong>{item.value}</strong></div>)}</div>
        </div> : <EmptyState message="No alerts to classify" />}
        <p className="chart-caption">Original detection severity · includes resolved alerts.</p>
      </Panel>
    </div>
    <div className="dashboard-lists">
      <Panel title="Recent detections" action={<Link to="/alerts">Explore alerts<ArrowUpRight size={12}/></Link>}>
        {!data.alerts.length ? <EmptyState message="No alerts yet" /> : data.alerts.slice(0,5).map(alert=><Link className="list-row alert-row" to={`/alerts/${alert.id}`} key={alert.id}>
          <SeverityBadge severity={alert.severity}/>
          <div className="list-main"><strong>{alert.title}</strong><small>{alert.rule_id ?? "Legacy detection"} · {alert.mitre_technique_id ?? "Unmapped"}</small></div>
          <StatusBadge status={alert.status}/><time dateTime={alert.timestamp}>{formatDate(alert.timestamp)}</time>
        </Link>)}
      </Panel>
      <Panel title="Investigation queue" action={<Link to="/alerts">View queue<ArrowUpRight size={12}/></Link>}>
        {!data.queue.length ? <EmptyState message="No unresolved investigations" /> : data.queue.map((alert,index)=><Link className="list-row" key={alert.id} to={`/alerts/${alert.id}`}><span className="priority-rank">{String(index+1).padStart(2,"0")}</span><div className="list-main"><strong>{alert.title}</strong><small>{humanize(alert.status)} · {alert.assigned_to ?? "Unassigned"}</small></div><div className="queue-score"><strong>{alert.priority?.score ?? "—"}</strong><small>PRIORITY</small></div></Link>)}
      </Panel>
    </div>
    <div className="analytics-secondary">
      <Panel title="Investigation status" eyebrow="WORKFLOW / ALL ALERTS">
        <div className="status-summary"><div className="status-segments" aria-hidden="true">{Object.entries(data.stats.alert_status).map(([status,value])=><span key={status} style={{width:`${data.stats.total_alerts ? value/data.stats.total_alerts*100 : 0}%`,background:statusColors[status as keyof typeof statusColors]}}/>)}</div>
          {Object.entries(data.stats.alert_status).map(([status,value])=><div className="status-stat" key={status}><StatusBadge status={status as keyof typeof statusColors}/><strong>{value}</strong></div>)}
        </div>
      </Panel>
      <Panel title="Top detection rules" eyebrow={sampleLabel}>
        {!analytics.rules.length ? <EmptyState message="No rule activity available" /> : <div className="rule-list">{analytics.rules.map(rule=><div className="rule-item" key={rule.name}><div><span>{rule.name}</span><strong>{rule.count}</strong></div><div className="rule-track" aria-hidden="true"><span style={{width:`${rule.count/Math.max(1,analytics.rules[0].count)*100}%`}}/></div></div>)}</div>}
      </Panel>
      <Panel title="Risk & confidence" eyebrow={sampleLabel}>
        {!data.alerts.length ? <EmptyState message="No scored alerts available" /> : <><div className="chart-container compact-chart" role="img" aria-label="Risk and confidence distribution; numeric counts available below."><ResponsiveContainer width="100%" height="100%"><BarChart data={analytics.ranges} margin={{left:-28,right:4,top:5,bottom:0}}><CartesianGrid vertical={false} stroke="#24364b" strokeDasharray="3 5"/><XAxis dataKey="label" tick={tick} axisLine={false} tickLine={false}/><YAxis allowDecimals={false} tick={tick} axisLine={false} tickLine={false}/><Tooltip contentStyle={tooltipStyle} cursor={{fill:"#55D5E506"}}/><Bar name="Risk" dataKey="risk" fill="#729ed6" radius={[3,3,0,0]} isAnimationActive={!reduced} animationDuration={450}/><Bar name="Confidence" dataKey="confidence" fill="#a798da" radius={[3,3,0,0]} isAnimationActive={!reduced} animationDuration={450}/></BarChart></ResponsiveContainer></div>
          <details className="chart-data"><summary>View score distribution</summary><div className="table-wrap"><table><thead><tr><th>Score</th><th>Risk</th><th>Confidence</th></tr></thead><tbody>{analytics.ranges.map(range=><tr key={range.label}><td>{range.label}</td><td>{range.risk}</td><td>{range.confidence}</td></tr>)}</tbody></table></div></details></>}
        <p className="chart-caption"><span style={{color:"#83aaff"}}>■ Risk</span> · <span style={{color:"#ba9fff"}}>■ Confidence</span><br/>Unknown: {analytics.unknownRisk} risk / {analytics.unknownConfidence} confidence. Scores are not compromise probabilities.</p>
      </Panel>
    </div>
    <Panel title="Observed MITRE ATT&CK techniques" eyebrow="OBSERVED MAPPINGS / NOT A COVERAGE ASSESSMENT" action={<span className="sample-tag">{sampleLabel}</span>}>
      {!analytics.techniques.length ? <EmptyState message="No technique mappings in these alerts" /> : <div className="technique-list">{analytics.techniques.map(item=><div className="technique-item" key={item.id}><div><strong>{item.id}</strong><span>{item.count} {item.count === 1 ? "alert" : "alerts"}</span></div><p>{item.name}</p></div>)}</div>}
      <p className="chart-caption">Up to six most frequent mappings in the sample. Missing mappings are not inferred.</p>
    </Panel>
    <div className="dashboard-lists">
      <Panel title="Recent telemetry" eyebrow="NORMALIZED EVENT RECORDS" action={<Link to="/events">Explore events<ArrowUpRight size={12}/></Link>}>
        {!data.events.length ? <EmptyState message="No events received yet" /> : data.events.slice(0,4).map(event=><div className="list-row" key={event.id}><span className="event-icon"><Radar size={15} aria-hidden="true"/></span><div className="list-main"><strong>{humanize(event.event_type)}</strong><small>{event.source_ip} → {event.host ?? event.destination_ip ?? "Unknown target"}</small></div><SeverityBadge severity={event.severity}/><time>{formatDate(event.timestamp)}</time></div>)}
      </Panel>
      <Panel title="High-risk threats" eyebrow="UNRESOLVED · RISK ≥ 80 · LATEST ALERT SAMPLE">
        {!highRisk.length ? <EmptyState message="No unresolved high-risk alerts in this sample" /> : highRisk.map(alert=><Link className="list-row" to={`/alerts/${alert.id}`} key={alert.id}><div className="list-main"><strong>{alert.title}</strong><small>{alert.rule_id ?? "Legacy"} · {humanize(alert.status)}</small></div><SeverityBadge severity={alert.severity}/><span className="risk-value risk-critical">{alert.risk_score}</span></Link>)}
      </Panel>
    </div>
  </div>;
}
