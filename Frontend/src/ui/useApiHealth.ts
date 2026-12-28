import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
export function useApiHealth() {
  const [status, setStatus] = useState("Checking API");
  const generation = useRef(0);
  const check = useCallback(async () => {
    const current = ++generation.current;
    try {
      const result = await api.health();
      if (current === generation.current) setStatus(result.status === "healthy" && result.database === "connected" ? "API healthy" : "API degraded");
    } catch { if (current === generation.current) setStatus("API unavailable"); }
  }, []);
  useEffect(() => {
    const generationRef = generation;
    void check();
    const timer = setInterval(() => void check(), 30_000);
    return () => { clearInterval(timer); ++generationRef.current; };
  }, [check]);
  return { status, check };
}
