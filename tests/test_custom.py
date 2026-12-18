"""Custom accounts: a person's own answers turned into bank lines the whole engine can use."""
import pandas as pd

from engine.custom import build_account, profile_key
from engine.forecast import Assumptions, make_plan, suggest_sip
from engine.future import habits
from engine.options import load_nav
from engine.twin import SAVINGS, calm_twin, spending_only


def _profile(**over):
    p = {
        "name": "Meera", "age": 27, "city": "Indore",
        "incomes": [{"kind": "salary", "amount": 50_000, "day": 1}],
        "bills": [{"kind": "rent", "amount": 15_000, "day": 3}, {"kind": "family", "amount": 5_000, "day": 5},
                  {"kind": "bills", "amount": 1_500, "day": 10}],
        "everyday": 12_000,
        "holdings": {"bank": 80_000, "fd": 50_000, "gold": 20_000},
        "sip": {"amount": 3_000, "day": 7},
        "trading": {"monthly": 0},
    }
    p.update(over)
    return p


def test_balance_ends_at_todays_bank_balance_and_lines_look_like_the_demo_data():
    acc = build_account(_profile())
    assert round(acc.balance["balance"].iloc[-1]) == 80_000
    assert {"date", "amount", "narration", "ai_category", "true_category"} <= set(acc.tx.columns)
    assert (acc.tx["ai_source"] == "your answers").all()
    assert 49_000 <= acc.notes["monthly_in"] <= 51_000
    assert acc.persona.mode == "household" and acc.persona.name == "Meera"
    assert acc.holdings["fd"] == 50_000 and acc.age == 27


def test_everyday_spending_averages_what_the_person_said():
    acc = build_account(_profile())
    everyday = acc.tx[acc.tx["ai_category"].isin(["Food & dining", "Groceries", "Travel", "Shopping", "Entertainment"])]
    per_month = -everyday["amount"].sum() / (540 / 30.44)
    assert 10_000 <= per_month <= 14_500          # 12,000 asked; festivals push shopping up a little


def test_same_answers_same_lines_different_answers_different_key():
    a, b = build_account(_profile()), build_account(_profile())
    assert a.persona.key == b.persona.key == profile_key(_profile())
    pd.testing.assert_frame_equal(a.tx, b.tx)
    assert profile_key(_profile(everyday=12_500)) != a.persona.key


def test_unexplained_money_is_moved_to_savings_not_a_negative_balance():
    acc = build_account(_profile(incomes=[{"kind": "salary", "amount": 90_000, "day": 1}],
                                 holdings={"bank": 30_000}, sip={"amount": 0}))
    assert acc.notes["moved_to_savings"] > 0
    assert acc.balance["balance"].min() > 0
    assert (spending_only(acc.tx)["ai_category"] != SAVINGS).all()   # saving is not spending
    assert habits(acc.tx, acc.balance)["bank_saving"] >= acc.notes["moved_to_savings"] * 0.9


def test_business_income_switches_to_business_mode_and_the_plan_runs():
    acc = build_account(_profile(incomes=[{"kind": "business", "amount": 1_20_000}],
                                 bills=[{"kind": "business_costs", "amount": 70_000}, {"kind": "rent", "amount": 8_000, "day": 1}],
                                 holdings={"bank": 1_50_000}, sip={"amount": 0}))
    assert acc.persona.mode == "business"
    sales = acc.tx[acc.tx["ai_category"] == "Shop sales"]
    assert sales["date"].nunique() > 500                      # sales land nearly every day
    spend = spending_only(acc.tx)
    plan = make_plan(spend, acc.balance, Assumptions(), mode="business")
    assert plan.buffer > 0 and plan.safe_to_move >= 0


def test_paused_sip_and_trading_feed_the_twin_and_future_you():
    acc = build_account(_profile(sip={"amount": 5_000, "day": 7, "paused_from": "2026-03", "restarted": "2026-11"},
                                 trading={"monthly": 8_000, "since": "2025-09", "got_back": 0.2},
                                 holdings={"bank": 60_000, "trading": 15_000}))
    sip = acc.tx[acc.tx["ai_category"] == "Mutual fund / SIP"]
    paused = sip[(sip["date"] >= "2026-03-01") & (sip["date"] < "2026-11-01")]
    assert len(paused) == 0 and len(sip) > 0
    h = habits(acc.tx, acc.balance)
    assert h["current_sip"] == 5_000
    assert 4_000 <= h["trading_monthly"] <= 9_000           # 8,000 sent, about 20% came back
    t = calm_twin(acc.tx, acc.balance, load_nav("index"), Assumptions(), 15_000)
    assert len(t["parts"]["sip"]["missed"]) == 8           # Mar–Oct 2026
    assert t["gap"] > 0


def test_suggested_sip_works_for_a_custom_person():
    acc = build_account(_profile())
    s = suggest_sip(spending_only(acc.tx), acc.balance, Assumptions())
    assert s.monthly_sip >= 0


# ---- the HTTP layer ----

from fastapi.testclient import TestClient  # noqa: E402

from api.main import CUSTOM, app  # noqa: E402

client = TestClient(app)


def test_custom_account_works_through_every_endpoint():
    r = client.post("/api/custom", json=_profile(trading={"monthly": 4_000, "since": "2026-01"}))
    assert r.status_code == 200
    key = r.json()["key"]
    assert key.startswith("custom-") and r.json()["holdings"]["gold"] == 20_000
    body = {"persona": key}
    plan = client.post("/api/plan", json=body).json()
    assert plan["persona"]["name"] == "Meera" and plan["custom"]["holdings"]["fd"] == 50_000
    assert client.post("/api/twin", json={**body, "trading_value": 5_000}).status_code == 200
    fut = client.get(f"/api/future/{key}").json()
    assert fut["age"] == 27 and fut["habits"]["current_sip"] == 3_000
    assert client.get(f"/api/ai/{key}").json()["custom"] is True
    assert client.post("/api/backtest", json=body).status_code == 200


def test_expired_custom_account_asks_for_the_answers_again():
    r = client.post("/api/plan", json={"persona": "custom-000000000000"})
    assert r.status_code == 410
    assert client.post("/api/plan", json={"persona": "nobody"}).status_code == 404


def test_bad_answers_are_refused():
    assert client.post("/api/custom", json=_profile(incomes=[])).status_code == 422
    assert client.post("/api/custom", json=_profile(incomes=[{"kind": "salary", "amount": 0}])).status_code == 422
    assert client.post("/api/custom", json=_profile(sip={"amount": 1000, "paused_from": "March"})).status_code == 422
    assert len(CUSTOM) >= 1
