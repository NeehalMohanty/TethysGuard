export function ScoreMeter({ label, value }: { label: string; value: number | null }) {
  return <div className="score-meter">
    <div><span>{label}</span><strong>{value === null ? "Not provided" : `${value} / 100`}</strong></div>
    {value !== null && <meter min={0} max={100} value={value} aria-label={label} />}
  </div>;
}
