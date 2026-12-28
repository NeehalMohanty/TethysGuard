"""Experimental categorical novelty model. No pickle or external model files."""
from collections import Counter
from datetime import datetime
import json
import math

from Backend.config import settings

FEATURES = ("event_type", "host", "username")
ALGORITHM = "categorical-novelty-v1"


def category(event, feature):
    # JSON distinguishes missing values from literal strings such as "null".
    return json.dumps(event.get(feature), ensure_ascii=True)


def score_model(model, event):
    factors = {}
    for feature in FEATURES:
        counts = model["counts"][feature]
        probability = (counts.get(category(event, feature), 0) + 1) / (
            model["sample_count"] + len(counts) + 1)
        factors[feature] = -math.log(probability)
    score = sum(factors.values()) / len(FEATURES)
    return {
        "score": round(score, 4), "threshold": model["threshold"],
        "unusual": score > model["threshold"],
        "factors": {key: round(value, 4) for key, value in factors.items()},
        "unseen_features": [key for key in FEATURES if category(event, key) not in model["counts"][key]],
    }


def fit_model(events):
    if not 20 <= len(events) <= 500:
        raise ValueError("Choose 20–500 distinct reviewed benign baseline events")
    model = {
        "algorithm": ALGORITHM, "sample_count": len(events),
        "counts": {key: dict(Counter(category(event, key) for event in events)) for key in FEATURES},
        "threshold": 0.0,
    }
    training_scores = sorted(score_model(model, event)["score"] for event in events)
    # Training distribution sets a conservative cutoff; evaluation is held out.
    model["threshold"] = round(max(3.0, training_scores[math.ceil(len(events) * .99) - 1] + 1.5), 4)
    return model


def latest_model(connection):
    return connection.execute("SELECT * FROM anomaly_models ORDER BY id DESC LIMIT 1").fetchone()


def public_model(row):
    if row is None:
        return None
    model = json.loads(row["model_json"])
    return {
        "id": row["id"], "algorithm": model["algorithm"], "enabled": bool(row["enabled"]),
        "sample_count": model["sample_count"], "threshold": model["threshold"],
        "trained_at": row["trained_at"], "trained_by": row["trained_by"],
        "training_event_ids": json.loads(row["training_ids"]),
    }


def detect_anomaly(connection, event, event_id: int, timestamp: datetime):
    row = latest_model(connection)
    if row is None or not row["enabled"]:
        return []
    result = score_model(json.loads(row["model_json"]), event.model_dump(mode="json"))
    if not result["unusual"]:
        return []
    return [{
        "rule_id": "TG-ML-001", "rule_name": "Experimental categorical novelty",
        "category": "anomaly", "title": "Unusual event compared with baseline",
        "description": "This event differs from the reviewed training baseline. Novelty is not proof of an attack.",
        "severity": "medium", "confidence": None, "risk_score": 45,
        "evidence": {**result, "model_id": row["id"], "algorithm": ALGORITHM,
                     "baseline_count": json.loads(row["model_json"])["sample_count"]},
        "mitre_tactic": None, "mitre_technique_id": None, "mitre_technique_name": None,
        "detected_at": timestamp.isoformat(), "detection_source": "anomaly",
        "correlation_key": f"TG-ML-001:{row['id']}:{event.source_ip}:{event.host}:{event.event_type}",
        "related_event_ids": [event_id], "suppression_minutes": settings.alert_suppression_minutes,
    }]
