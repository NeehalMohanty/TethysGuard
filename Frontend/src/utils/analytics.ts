import type { Alert, SecurityEvent } from "../api/types";

export function activityBuckets(events: SecurityEvent[]) {
  const dates = events.map(event => Date.parse(event.timestamp)).filter(Number.isFinite);
  if (!dates.length) return [];
  const end = Math.max(...dates);
  const start = Math.min(...dates);
  const step = Math.max(3_600_000, Math.ceil((end - start + 1) / 12 / 3_600_000) * 3_600_000);
  const origin = Math.floor(start / 3_600_000) * 3_600_000;
  const count = Math.max(1, Math.ceil((end - origin + 1) / step));
  const buckets = Array.from({ length: count }, (_, i) => ({
    timestamp: origin + i * step,
    label: new Date(origin + i * step).toLocaleString("en-GB", { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }),
    count: 0,
  }));
  dates.forEach(date => { buckets[Math.floor((date - origin) / step)].count++; });
  return buckets;
}

export function alertAnalytics(alerts: Alert[]) {
  const rules = new Map<string, number>();
  const techniques = new Map<string, { id: string; name: string; count: number }>();
  const ranges = [
    { label: "0–39", risk: 0, confidence: 0 },
    { label: "40–59", risk: 0, confidence: 0 },
    { label: "60–79", risk: 0, confidence: 0 },
    { label: "80–100", risk: 0, confidence: 0 },
  ];
  let unknownRisk = 0, unknownConfidence = 0;
  for (const alert of alerts) {
    const rule = alert.rule_id ?? "Legacy / unmapped";
    rules.set(rule, (rules.get(rule) ?? 0) + 1);
    if (alert.mitre_technique_id) {
      const id = alert.mitre_technique_id;
      const entry = techniques.get(id) ?? { id, name: alert.mitre_technique_name ?? "Name unavailable", count: 0 };
      entry.count++; techniques.set(id, entry);
    }
    for (const field of ["risk", "confidence"] as const) {
      const value = field === "risk" ? alert.risk_score : alert.confidence;
      if (value === null || value === undefined) { if (field === "risk") unknownRisk++; else unknownConfidence++; continue; }
      ranges[value < 40 ? 0 : value < 60 ? 1 : value < 80 ? 2 : 3][field]++;
    }
  }
  return { rules: [...rules].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5),
    techniques: [...techniques.values()].sort((a, b) => b.count - a.count).slice(0, 6), ranges, unknownRisk, unknownConfidence };
}
