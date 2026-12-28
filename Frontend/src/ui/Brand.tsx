export function Brand({ compact = false }: { compact?: boolean }) {
  return <div className="brand"><span className="brand-mark" aria-hidden="true">
    <svg viewBox="0 0 48 48" fill="none"><path d="M24 4 40 10v13c0 10-8 17-16 21C16 40 8 33 8 23V10L24 4Z" stroke="currentColor" strokeWidth="2.5" />
      <path d="M11 17Q17 12 24 17T37 17M11 24Q17 19 24 24T37 24M24 17V37" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" /></svg>
  </span>{!compact && <div><strong>Tethys<span>Guard</span></strong><small>THREAT OPERATIONS</small></div>}</div>;
}
