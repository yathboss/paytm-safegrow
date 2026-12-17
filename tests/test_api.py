import pytest
from fastapi.testclient import TestClient

from api.main import app

client = TestClient(app)


def test_personas():
    r = client.get("/api/personas")
    assert r.status_code == 200 and {p["key"] for p in r.json()} == {"student", "salaried", "shop"}


@pytest.mark.parametrize("key", ["student", "salaried", "shop"])
def test_plan_is_consistent(key):
    d = client.post("/api/plan", json={"persona": key}).json()
    p = d["plan"]
    assert d["keep_in_bank"] + p["safe_to_move"] == pytest.approx(p["current_balance"])
    assert d["keep_in_bank"] >= p["buffer"] - 1e-6
    assert len(d["balance"]) == 180 and d["sip"]["monthly_sip"] >= 0


def test_options_scale_with_amounts():
    a = {o["key"]: o for o in client.post("/api/options", json={"sip_monthly": 1000, "lumpsum": 10000}).json()}
    b = {o["key"]: o for o in client.post("/api/options", json={"sip_monthly": 3000, "lumpsum": 10000}).json()}
    assert set(a) == {"liquid", "index", "balanced", "gold"}
    assert b["index"]["sip"]["value"] == pytest.approx(3 * a["index"]["sip"]["value"])


def test_backtest():
    d = client.post("/api/backtest", json={"persona": "salaried"}).json()
    assert d["summary"][0]["Method"] == "SafeGrow" and len(d["series"]) > 50


def test_bad_input_is_rejected():
    assert client.post("/api/plan", json={"persona": "nobody"}).status_code == 404
    assert client.post("/api/plan", json={"persona": "student", "months_cover": 12}).status_code == 422
    assert client.post("/api/options", json={"sip_monthly": -5}).status_code == 422


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json() == {"status": "ok"}
