import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { api } from "../api/client";
import { useLiveRefresh } from "../live/useLiveRefresh";
import type { EventListParams, SecurityEvent } from "../api/types";
import { SeverityBadge } from "../components/Badges";
import { EmptyState, ErrorState, LoadingState } from "../components/PageState";
import { Pagination } from "../components/Pagination";
import { formatDate, humanize } from "../utils/format";

const LIMIT = 20;

export function EventsPage() {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [filters, setFilters] = useState<EventListParams>({ sort_by: "timestamp", sort_order: "desc" });
  const [draftSearch, setDraftSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const load = useCallback(async (background = false) => {
    const current = ++requestId.current;
    if (!background) setLoading(true);
    setError("");
    try {
      const page = await api.events({ ...filters, limit: LIMIT, offset });
      if (current !== requestId.current) return;
      setEvents(page.events ?? []); setTotal(page.total);
    } catch (reason) {
      if (current !== requestId.current) return;
      setError(reason instanceof Error ? reason.message : "Unable to load events");
    } finally { if (current === requestId.current) setLoading(false); }
  }, [filters, offset]);

  useEffect(() => {
    const requests = requestId;
    void load();
    return () => { ++requests.current; };
  }, [load]);
  useLiveRefresh(() => load(true));

  function submitSearch(event: FormEvent) {
    event.preventDefault(); setOffset(0); setFilters((value) => ({ ...value, search: draftSearch.trim() }));
  }

  function updateFilter(key: keyof EventListParams, value: string) {
    setOffset(0); setFilters((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="page">
      <header className="page-header"><div><p className="eyebrow">TELEMETRY / EVENT EXPLORER</p><h1>Security events</h1><p>Filter normalized telemetry and expand an event to inspect its fields.</p></div><span className="record-count">{total.toLocaleString()} matching records</span></header>
      <section className="panel data-panel">
        <div className="filter-bar">
          <select aria-label="Sort events" value={filters.sort_by} onChange={event => updateFilter("sort_by", event.target.value)}><option value="timestamp">Newest first</option><option value="severity">Highest severity</option><option value="event_type">Event type (Z–A)</option></select>
          <form className="search-box" onSubmit={submitSearch}><Search size={18} /><input aria-label="Search events" placeholder="Search IP, host, user, or message" value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} /><button type="submit">Search</button></form>
          <select aria-label="Filter event severity" value={filters.severity ?? ""} onChange={(event) => updateFilter("severity", event.target.value)}><option value="">All severities</option>{["critical", "high", "medium", "low"].map((value) => <option key={value} value={value}>{humanize(value)}</option>)}</select>
          <input aria-label="Filter by event type" className="filter-input" placeholder="Event type" value={filters.event_type ?? ""} onChange={(event) => updateFilter("event_type", event.target.value.toLowerCase())} />
        </div>
        {loading ? <LoadingState /> : error ? <ErrorState message={error} retry={() => void load()} /> : events.length === 0 ? <EmptyState message="No events match these filters" /> : (
          <div className="table-wrap"><table><thead><tr><th>Event</th><th>Source</th><th>Target</th><th>User</th><th>Severity</th><th>Observed</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td><details className="event-record">
            <summary>{humanize(event.event_type)} <span>EVT-{String(event.id).padStart(5, "0")}</span></summary>
            <dl>{Object.entries(event).map(([key,value]) =>
              <div key={key}><dt>{key}</dt><dd className={value === null ? "json-null" : typeof value === "number" ? "json-number" : "json-string"}>{JSON.stringify(value)}</dd></div>)}</dl>
          </details></td><td className="mono">{event.source_ip}</td><td>{event.host ?? event.destination_ip ?? "—"}</td><td>{event.username ?? "—"}</td><td><SeverityBadge severity={event.severity} /></td><td className="mono"><time dateTime={event.timestamp} title={event.timestamp}>{formatDate(event.timestamp)}</time></td></tr>)}</tbody></table></div>
        )}
        <Pagination offset={offset} limit={LIMIT} total={total} onChange={setOffset} />
        <div className="table-footnote"><span>Severity is supplied telemetry context—not proof of malicious activity.</span><button className="text-button" onClick={() => { setOffset(0); setDraftSearch(""); setFilters({sort_by: "timestamp", sort_order: "desc"}); }}>Clear filters</button></div>
      </section>
    </div>
  );
}
