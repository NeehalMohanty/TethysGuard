"""Reproducible, deliberately limited synthetic evaluation; no database writes."""
import json

from Backend.anomaly import fit_model, score_model
from Backend.detection import analyze_event
from Backend.schemas import SecurityEventCreate


def datasets():
    training = [
        {"source_ip": "192.0.2.1", "event_type": "successful_login",
         "host": f"lab-{index % 2}", "username": f"user-{index % 4}"}
        for index in range(80)
    ]
    # Disjoint observations (different source/message); some normal categories
    # deliberately match training. None of these test records fits the model.
    evaluation = [
        ({**training[index], "source_ip": "198.51.100.1", "message": f"held-out normal {index}"}, False)
        for index in range(20)
    ]
    evaluation += [
        ({"source_ip": "198.51.100.2", "event_type": "approved_backup",
          "host": f"new-benign-{index}", "username": "new-operator"}, False)
        for index in range(4)
    ]
    evaluation += [
        ({"source_ip": "203.0.113.1", "event_type": kind,
          "host": f"unfamiliar-{index}", "username": "unknown-user"}, True)
        for kind in ("malware_detected", "data_export") for index in range(5)
    ]
    evaluation += [
        ({**training[index], "source_ip": "203.0.113.2",
          "message": f"synthetic compromised-account activity {index}"}, True)
        for index in range(4)
    ]
    return training, evaluation


def evaluate():
    training, evaluation = datasets()
    model = fit_model(training)
    results = {}
    for detector in ("rules", "novelty", "combined"):
        counts = {"true_positive": 0, "false_positive": 0, "true_negative": 0, "false_negative": 0}
        for event, malicious in evaluation:
            rule = bool(analyze_event(SecurityEventCreate(**event)))
            novelty = score_model(model, event)["unusual"]
            predicted = rule if detector == "rules" else novelty if detector == "novelty" else rule or novelty
            counts[("true_" if predicted == malicious else "false_") + ("positive" if predicted else "negative")] += 1
        tp, fp, fn = counts["true_positive"], counts["false_positive"], counts["false_negative"]
        results[detector] = {**counts, "precision": round(tp / (tp + fp), 4) if tp + fp else None,
                            "recall": round(tp / (tp + fn), 4) if tp + fn else None}
    return {"training_count": len(training), "test_count": len(evaluation),
            "threshold": model["threshold"], "results": results,
            "limitation": "Handcrafted toy scenarios, not an independent benchmark or real-world detection claim. Rules here exclude multi-event correlation."}


if __name__ == "__main__":
    print(json.dumps(evaluate(), indent=2))
