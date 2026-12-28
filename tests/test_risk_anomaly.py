import json
import pytest

from Backend.anomaly import fit_model, score_model
from Backend.database import database_connection, initialize_database
from Backend.risk import explain_priority

BASE = {"source_ip": "192.0.2.1", "event_type": "successful_login", "host": "lab-01", "username": "demo"}
NOVEL = {"source_ip": "192.0.2.90", "event_type": "data_export", "host": "new-host", "username": "new-user"}


def seed(client, count=20):
    return [client.post("/api/events", json=BASE).json()["event_id"] for _ in range(count)]


def train(client, ids):
    response = client.post("/api/anomaly/train", json={"event_ids": ids, "reviewed_benign": True})
    assert response.status_code == 201, response.text
    return response.json()["model"]


def test_priority_explained_bounded_and_resolved():
    low = explain_priority(75, "high", 85, "rule", "open", 1)
    high = explain_priority(75, "high", 85, "correlation", "open", 50)
    assert low["score"] < high["score"] <= 100
    assert low["score"] == int(sum(low["factors"].values()) + .5)
    assert explain_priority(100, "critical", 100, "correlation", "open", 1000)["score"] == 100
    closed = explain_priority(100, "critical", 100, "correlation", "resolved", 1000)
    assert closed["score"] == 0 and closed["label"] == "closed"
    assert sum(closed["factors"].values()) == 0
    assert explain_priority(None, "low", None, None, "open", 0)["factors"]["confidence"] == 0


def test_priority_sort_before_pagination_and_updates_without_changing_original(client):
    scan = client.post("/api/events", json={**BASE, "event_type": "port_scan"}).json()["alert_id"]
    malware = client.post("/api/events", json={**BASE, "event_type": "malware_detected"}).json()["alert_id"]
    first = client.get("/api/alerts?sort_by=priority&limit=1").json()
    assert first["alerts"][0]["id"] == malware
    assert client.get("/api/alerts?sort_by=priority&limit=1&offset=1").json()["alerts"][0]["id"] == scan
    old = client.get(f"/api/alerts/{scan}").json()
    client.post("/api/events", json={**BASE, "event_type": "port_scan"})
    new = client.get(f"/api/alerts/{scan}").json()
    assert new["priority"]["score"] > old["priority"]["score"]
    assert new["risk_score"] == old["risk_score"]
    client.patch(f"/api/alerts/{malware}", json={"status": "resolved"})
    assert client.get(f"/api/alerts/{malware}").json()["priority"]["score"] == 0
    remaining = client.get("/api/alerts?status=open&sort_by=priority").json()["alerts"]
    assert all(item["status"] == "open" and item["id"] != malware for item in remaining)
    assert scan in [item["id"] for item in remaining]


def test_model_deterministic_json_roundtrip_missing_values_and_finite_scores():
    data = [BASE] * 40
    model = fit_model(data)
    assert fit_model(list(reversed(data))) == model
    assert not score_model(model, BASE)["unusual"]
    assert score_model(json.loads(json.dumps(model)), NOVEL)["unusual"]
    missing = fit_model([{"event_type": "normal_activity"}] * 20)
    assert not score_model(missing, {"event_type": "normal_activity"})["unusual"]
    with pytest.raises(ValueError):
        fit_model([BASE])


def test_anomaly_opt_in_preview_ingestion_disable_and_provenance(client):
    assert client.get("/api/anomaly/model").json() == {"model": None}
    assert client.post("/api/anomaly/preview", json=BASE).status_code == 404
    model = train(client, seed(client))
    assert not model["enabled"] and model["sample_count"] == 20
    total = client.get("/api/events").json()["total"]
    preview = client.post("/api/anomaly/preview", json=NOVEL).json()
    assert preview["unusual"] and preview["model_id"] == model["id"]
    assert client.get("/api/events").json()["total"] == total
    assert not client.post("/api/events", json=NOVEL).json()["alert_created"]
    assert client.patch("/api/anomaly/model", json={"model_id": model["id"], "enabled": True}).status_code == 200
    result = client.post("/api/events", json=NOVEL).json()
    alert = client.get(f"/api/alerts/{result['alert_id']}").json()
    assert alert["detection_source"] == "anomaly"
    assert alert["confidence"] is None and alert["evidence"]["model_id"] == model["id"]
    assert alert["related_event_ids"] == [result["event_id"]]
    assert client.post("/api/events", json=NOVEL).json()["alerts_suppressed"] == 1
    initialize_database(client.app.state.database_path)
    assert client.get("/api/anomaly/model").json()["model"]["enabled"]
    client.patch("/api/anomaly/model", json={"model_id": model["id"], "enabled": False})
    assert not client.post("/api/events", json=NOVEL).json()["alert_created"]
    # Rule detections are independent of model activation.
    assert client.post("/api/events", json={**NOVEL, "event_type": "malware_detected"}).json()["alert_created"]
    with database_connection(client.app.state.database_path) as conn:
        assert conn.execute("SELECT COUNT(*) FROM account_audit WHERE action LIKE 'anomaly_model_%'").fetchone()[0] == 3


def test_training_validation_stale_switch_and_preserved_previous_models(client):
    ids = seed(client)
    for body in [
        {"event_ids": ids, "reviewed_benign": False},
        {"event_ids": ids, "reviewed_benign": "true"},
        {"event_ids": [ids[0]] * 20, "reviewed_benign": True},
        {"event_ids": ids[:-1], "reviewed_benign": True},
        {"event_ids": ids[:-1] + [99999], "reviewed_benign": True},
    ]:
        assert client.post("/api/anomaly/train", json=body).status_code == 422
    model = train(client, ids)
    linked = client.post("/api/events", json={**BASE, "event_type": "port_scan"}).json()["event_id"]
    assert client.post("/api/anomaly/train", json={"event_ids": ids[:-1] + [linked], "reviewed_benign": True}).status_code == 422
    newer = train(client, ids)
    assert newer["id"] > model["id"] and not newer["enabled"]
    assert client.patch("/api/anomaly/model", json={"model_id": model["id"], "enabled": True}).status_code == 409
    with database_connection(client.app.state.database_path) as conn:
        assert conn.execute("SELECT COUNT(*) FROM anomaly_models").fetchone()[0] == 2


@pytest.mark.parametrize("role", ["viewer", "analyst"])
def test_model_management_admin_only_and_preview_role(client, role):
    with database_connection(client.app.state.database_path) as conn:
        conn.execute("UPDATE users SET role = ? WHERE username = 'neehal'", (role,))
    assert client.get("/api/anomaly/model").status_code == 200
    assert client.post("/api/anomaly/train", json={"event_ids": list(range(1, 21)), "reviewed_benign": True}).status_code == 403
    assert client.patch("/api/anomaly/model", json={"model_id": 1, "enabled": True}).status_code == 403
    assert client.post("/api/anomaly/preview", json=BASE).status_code == (403 if role == "viewer" else 404)
    client.cookies.clear()
    assert client.get("/api/anomaly/model").status_code == 401


def test_model_write_csrf_and_origin(client):
    client.headers.pop("X-CSRF-Token")
    assert client.post("/api/anomaly/train", json={"event_ids": list(range(1, 21)), "reviewed_benign": True}).status_code == 403
