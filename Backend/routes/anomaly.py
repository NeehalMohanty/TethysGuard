from datetime import datetime, timezone
import json
from typing import Annotated

from fastapi import APIRouter, HTTPException, Request
from pydantic import Field, field_validator

from Backend.anomaly import fit_model, latest_model, public_model, score_model
from Backend.auth import AdminUser, CurrentUser, AnalystUser, audit
from Backend.database import database_connection
from Backend.schemas import APIModel, SecurityEventCreate

router = APIRouter(prefix="/api/anomaly", tags=["experimental anomaly detection"])


class TrainRequest(APIModel):
    event_ids: list[Annotated[int, Field(strict=True, gt=0)]] = Field(min_length=20, max_length=500)
    reviewed_benign: bool = Field(strict=True)

    @field_validator("event_ids")
    @classmethod
    def unique_ids(cls, value):
        if len(set(value)) != len(value):
            raise ValueError("Baseline event IDs must be distinct")
        return value

    @field_validator("reviewed_benign")
    @classmethod
    def require_review(cls, value):
        if not value:
            raise ValueError("Review the baseline as benign before training")
        return value


class ModelSwitch(APIModel):
    model_id: int = Field(strict=True, gt=0)
    enabled: bool = Field(strict=True)


@router.get("/model")
def get_model(request: Request, user: CurrentUser):
    with database_connection(request.app.state.database_path) as connection:
        return {"model": public_model(latest_model(connection))}


@router.post("/train", status_code=201)
def train_model(body: TrainRequest, request: Request, user: AdminUser):
    with database_connection(request.app.state.database_path) as connection:
        connection.execute("BEGIN IMMEDIATE")
        placeholders = ",".join("?" for _ in body.event_ids)
        events = connection.execute(f"SELECT * FROM events WHERE id IN ({placeholders}) ORDER BY id",
                                    body.event_ids).fetchall()
        if len(events) != len(body.event_ids):
            raise HTTPException(422, "Some baseline events do not exist")
        if connection.execute(f"SELECT 1 FROM alert_events WHERE event_id IN ({placeholders}) LIMIT 1",
                              body.event_ids).fetchone():
            raise HTTPException(422, "Baseline must not include events already linked to alerts")
        model = fit_model([dict(event) for event in events])
        cursor = connection.execute("""
            INSERT INTO anomaly_models (model_json, training_ids, trained_at, trained_by, enabled)
            VALUES (?, ?, ?, ?, 0)
        """, (json.dumps(model, sort_keys=True), json.dumps(sorted(body.event_ids)),
              datetime.now(timezone.utc).isoformat(), user["id"]))
        audit(connection, user["id"], None, f"anomaly_model_trained:{cursor.lastrowid}")
        return {"model": public_model(latest_model(connection))}


@router.patch("/model")
def switch_model(body: ModelSwitch, request: Request, user: AdminUser):
    with database_connection(request.app.state.database_path) as connection:
        connection.execute("BEGIN IMMEDIATE")
        row = latest_model(connection)
        if row is None:
            raise HTTPException(404, "Train a model first")
        if row["id"] != body.model_id:
            raise HTTPException(409, "The model changed; reload before enabling it")
        connection.execute("UPDATE anomaly_models SET enabled = ? WHERE id = ?", (body.enabled, row["id"]))
        audit(connection, user["id"], None,
              f"anomaly_model_{'enabled' if body.enabled else 'disabled'}:{row['id']}")
        return {"model": public_model(latest_model(connection))}


@router.post("/preview")
def preview_model(event: SecurityEventCreate, request: Request, user: AnalystUser):
    with database_connection(request.app.state.database_path) as connection:
        row = latest_model(connection)
        if row is None:
            raise HTTPException(404, "Train a model first")
        return {"model_id": row["id"], **score_model(json.loads(row["model_json"]), event.model_dump(mode="json"))}
