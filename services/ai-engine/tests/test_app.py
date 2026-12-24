from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_live() -> None:
    resp = client.get("/health/live")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["service"] == "cameriq-ai-engine"


def test_list_models() -> None:
    resp = client.get("/api/v1/models")
    assert resp.status_code == 200
    models = resp.json()
    assert len(models) == 11
    assert any(m["model_id"] == "yellow-guard-v1" for m in models)
    assert any(m["model_id"] == "extinguisher-guard-v1" for m in models)
