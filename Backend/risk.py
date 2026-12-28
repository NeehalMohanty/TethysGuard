"""Versioned triage policy, not a probability of compromise."""
POLICY = "triage-v1"
SEVERITY_BASE = {"low": 25, "medium": 50, "high": 75, "critical": 100}


def explain_priority(risk, severity, confidence, source, status, event_count):
    base = SEVERITY_BASE.get(severity, 25) if risk is None else max(0, min(100, risk))
    factors = {
        "detection_risk": round(base * 0.6, 2),
        "severity": round(SEVERITY_BASE.get(severity, 25) * 0.2, 2),
        # Unknown confidence contributes nothing; it is not invented as 100%.
        "confidence": round(max(0, min(100, confidence or 0)) * 0.1, 2),
        "linked_evidence": min(10, max(0, event_count - 1) * 2),
        "correlation": 5 if source == "correlation" else 0,
    }
    score = min(100, int(sum(factors.values()) + 0.5))
    if status == "resolved":
        factors["resolved_adjustment"] = -sum(factors.values())
        score = 0
    label = ("closed" if status == "resolved" else
             "urgent" if score >= 80 else "high" if score >= 60 else
             "medium" if score >= 40 else "low")
    return {"policy": POLICY, "score": score, "label": label, "factors": factors}


def priority_score(*args):
    return explain_priority(*args)["score"]
