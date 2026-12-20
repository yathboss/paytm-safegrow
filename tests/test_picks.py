"""Grow's picks: spare money moved into investing step by step, plus the SIP from income."""
import pytest
from fastapi.testclient import TestClient

from api.main import app
from engine.picks import grow_picks, lead_fund, monthly_move, step_value

client = TestClient(app)
FLAT = {k: {10: {"conservative": r, "moderate": r, "optimistic": r}} for k, r in
        [("liquid", 0.0), ("index", 0.0), ("balanced", 0.0), ("gold", 0.0)]}


def test_monthly_move_spreads_spare_money_and_rounds_down():
    assert monthly_move(178_500, 18) == 9_900
    assert monthly_move(33_000, 18) == 1_800
    assert monthly_move(178_500, 12) == 14_800


def test_step_value_keeps_every_rupee_when_nothing_grows():
    assert step_value(178_500, 9_900, 0.0, 0.0) == pytest.approx(178_500)


def test_step_value_matches_compounding_when_both_rates_are_equal():
    assert step_value(100_000, 5_000, 0.08, 0.08) == pytest.approx(100_000 * 1.08 ** 10, rel=1e-6)


@pytest.mark.parametrize("age,mode,good,lead", [
    (38, "business", 6, "balanced"), (23, "household", 5, "index"),
    (20, "household", 4, "balanced"), (55, "household", 6, "balanced")])
def test_lead_fund(age, mode, good, lead):
    assert lead_fund(age, mode, good)[0] == lead


def test_no_spare_money_means_no_step_plan():
    p = grow_picks(age=30, mode="household", spare=0, sip_monthly=2_000, sip_reason="ok", good_months=6, ranges=FLAT)
    assert p["step"] is None and p["total_monthly"] == 2_000


def test_sip_not_advised_shows_a_labelled_example():
    p = grow_picks(age=30, mode="household", spare=0, sip_monthly=0, sip_reason="build_buffer_first",
                   good_months=2, ranges=FLAT)
    assert p["sip"]["amount"] == 500 and p["sip"]["source"] == "example"
    assert p["sip"]["reason"] == "build_buffer_first"


def test_api_sunita_moves_about_ten_thousand_a_month():
    d = client.post("/api/picks", json={"persona": "shop"}).json()
    s = d["step"]
    assert s["spare"] == 178_500 and s["move"] == 9_900 and s["months"] == 18
    assert s["topup"] == 29_700 and s["keep_in_bank"] + s["to_liquid"] == s["spare"]
    assert d["lead"] == "balanced" and d["total_monthly"] == 9_900 + d["sip"]["amount"]
    for part in (s, d["sip"]):
        assert 0 < part["low"] <= part["mid"] <= part["high"]


def test_api_months_and_amount_follow_the_slider():
    assert client.post("/api/picks", json={"persona": "shop", "months": 12}).json()["step"]["move"] == 14_800
    d = client.post("/api/picks", json={"persona": "shop", "spare": 50_000}).json()
    assert d["step"]["move"] == 2_700
    capped = client.post("/api/picks", json={"persona": "trader", "spare": 10_00_000}).json()
    assert capped["step"]["spare"] == 33_000


@pytest.mark.parametrize("key", ["student", "salaried", "shop", "trader"])
def test_api_every_persona_gets_picks(key):
    d = client.post("/api/picks", json={"persona": key}).json()
    assert d["reason"] and d["sip"]["fund_name"]


def test_api_rejects_bad_input():
    assert client.post("/api/picks", json={"persona": "nobody"}).status_code == 404
    assert client.post("/api/picks", json={"persona": "shop", "months": 3}).status_code == 422


def test_api_works_for_a_custom_account():
    prof = {"name": "Meera", "age": 27, "city": "Indore",
            "incomes": [{"kind": "salary", "amount": 50_000, "day": 1}],
            "bills": [{"kind": "rent", "amount": 15_000, "day": 3}], "everyday": 12_000,
            "holdings": {"bank": 2_00_000}}
    key = client.post("/api/custom", json=prof).json()["key"]
    d = client.post("/api/picks", json={"persona": key})
    assert d.status_code == 200 and d.json()["sip"]["amount"] >= 500
