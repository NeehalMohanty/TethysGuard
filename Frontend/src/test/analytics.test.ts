import { describe, expect, it } from "vitest";
import type { Alert, SecurityEvent } from "../api/types";
import { activityBuckets, alertAnalytics } from "../utils/analytics";

const event = (timestamp: string) => ({ timestamp } as SecurityEvent);
const alert = (fields: Partial<Alert>) => ({ risk_score: null, confidence: null, rule_id: null, mitre_technique_id: null, ...fields } as Alert);

describe("sampled event activity", () => {
  it("does not invent data for empty or invalid timestamps", () => {
    expect(activityBuckets([])).toEqual([]);
    expect(activityBuckets([event("invalid")])).toEqual([]);
  });
  it("keeps a single observed hour as one bucket", () => {
    const buckets = activityBuckets([event("2026-11-01T10:01:00Z"), event("2026-11-01T10:59:59Z")]);
    expect(buckets).toHaveLength(1);
    expect(buckets[0].count).toBe(2);
  });
  it("counts hour boundaries and empty intervening intervals correctly", () => {
    const buckets = activityBuckets([event("2026-11-01T12:00:00Z"), event("2026-11-01T10:59:59Z")]);
    expect(buckets.map(bucket => bucket.count)).toEqual([1, 0, 1]);
  });
  it("preserves sample totals over long, unordered time ranges", () => {
    const buckets = activityBuckets([event("2026-11-10T13:00:00Z"), event("2026-11-01T00:01:00Z"), event("invalid")]);
    expect(buckets.reduce((total, bucket) => total + bucket.count, 0)).toBe(2);
    expect(buckets.length).toBeLessThanOrEqual(13);
  });
});
describe("alert analytics", () => {
  it("keeps missing scores separate from zero", () => {
    const result = alertAnalytics([alert({}), alert({risk_score: 0, confidence: 0})]);
    expect(result.unknownRisk).toBe(1);
    expect(result.unknownConfidence).toBe(1);
    expect(result.ranges[0]).toEqual({label: "0–39", risk: 1, confidence: 1});
  });
  it("places exact score boundaries in the correct ranges", () => {
    const result = alertAnalytics([0,39,40,59,60,79,80,100].map(score => alert({risk_score:score, confidence:score})));
    expect(result.ranges.map(range => range.risk)).toEqual([2,2,2,2]);
    expect(result.ranges.map(range => range.confidence)).toEqual([2,2,2,2]);
  });
  it("counts only observed mappings and retains legacy rules", () => {
    const result = alertAnalytics([alert({}), alert({rule_id:"TG-AUTH-001",mitre_technique_id:"T1110"}), alert({rule_id:"TG-AUTH-001",mitre_technique_id:"T1110"})]);
    expect(result.rules[0]).toEqual({name:"TG-AUTH-001",count:2});
    expect(result.rules[1]).toEqual({name:"Legacy / unmapped",count:1});
    expect(result.techniques).toEqual([{id:"T1110",name:"Name unavailable",count:2}]);
  });
});
