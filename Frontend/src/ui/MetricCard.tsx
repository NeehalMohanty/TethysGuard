import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { useReducedMotion } from "./useReducedMotion";

export function AnimatedNumber({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const previous = useRef(value);
  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (reduced || from === value) { setShown(value); return; }
    const start = performance.now();
    let frame = 0;
    function tick(now: number) {
      const progress = Math.min(1, (now - start) / 360);
      setShown(Math.round(from + (value - from) * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <span aria-label={value.toLocaleString()}><span aria-hidden="true">{shown.toLocaleString()}</span></span>;
}

export function MetricCard({ icon: Icon, label, value, tone, note }: {
  icon: LucideIcon; label: string; value: number; tone: string; note: string;
}) {
  return <article className={`metric-card tone-${tone}`}>
    <div className="metric-top"><span>{label}</span><Icon size={17} aria-hidden="true" /></div>
    <strong><AnimatedNumber value={value} /></strong>
    <small><span className="metric-tick" aria-hidden="true" />{note}</small>
  </article>;
}
