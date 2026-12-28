import { humanize } from "../utils/format";
export function EvidenceReport({ evidence }: { evidence: Record<string, unknown> | null }) {
  const entries = Object.entries(evidence ?? {});
  return <div>
    {!entries.length ? <p className="muted">No structured evidence is available for this detection.</p> :
      <dl className="evidence-grid">{entries.map(([name, value]) => <div className="evidence-item" key={name}><dt>{humanize(name)}</dt><dd>
        {value === null ? "Not provided" : typeof value === "object" ? <pre>{JSON.stringify(value, null, 2)}</pre> : String(value)}
      </dd></div>)}</dl>}
    <details><summary>Inspect original evidence JSON</summary><pre>{JSON.stringify(evidence ?? {}, null, 2)}</pre></details>
  </div>;
}
