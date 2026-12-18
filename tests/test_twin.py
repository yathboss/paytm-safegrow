"""The Calm Twin, the bank lines, and the transaction reader."""
import pandas as pd
import pytest

from engine.categorise import clean, key, rules_label
from engine.data import PERSONAS, load_persona
from engine.forecast import Assumptions
from engine.narration import CATEGORIES, add_narrations
from engine.options import load_nav
from engine.twin import calm_twin, crash_events


def _with_truth(k):
    p, tx, bal = load_persona(k)
    t = add_narrations(k, tx)
    t["ai_category"] = t["true_category"]          # perfect reader, to test the twin on its own
    return p, t, bal


def test_bank_lines_are_deterministic_and_labelled():
    for k in PERSONAS:
        _, tx, _ = load_persona(k)
        a, b = add_narrations(k, tx), add_narrations(k, tx)
        assert a["narration"].equals(b["narration"])
        assert set(a["true_category"]) <= set(CATEGORIES)


def test_cleaning_removes_reference_numbers():
    line = "UPI/DR/412873301245/Swiggy Limited/YESB/swiggy.pay@ybl/Payment"
    assert "412873301245" not in clean(line)
    assert key(line, "out") == key(line.replace("412873301245", "999999999999"), "out")


def test_rules_baseline_basic_cases():
    assert rules_label("ACH D- HDFC MUTUAL FUND-HDFCMF1234567SIP", "out") == "Mutual fund / SIP"
    assert rules_label("UPI/DR/1/ZERODHA BROKING LTD/HDFC/x@hdfcbank/Fund add", "out") == "Trading app"


def test_crash_detector_finds_the_2026_fall():
    nav = load_nav("index")
    ev = crash_events(nav, pd.Timestamp("2025-07-01"), pd.Timestamp("2026-12-16"))
    assert len(ev) == 1
    assert ev[0]["peak"] == "2026-01-02" and ev[0]["bottom"] == "2026-03-31"
    assert ev[0]["fall_pct"] == pytest.approx(-0.15, abs=0.01)


@pytest.fixture(scope="module")
def rohan():
    p, t, bal = _with_truth("trader")
    return t, bal, calm_twin(t, bal, load_nav("index"), Assumptions(), trading_value=20_000)


def test_twin_gap_adds_up(rohan):
    _, _, r = rohan
    parts = r["parts"]
    total = parts["trading"]["lost"] + parts["invested_instead"]["growth"] + parts["sip"]["growth"]
    assert r["gap"] == pytest.approx(total, abs=2)
    assert r["gap"] == pytest.approx(r["twin_net"] - r["user_net"], abs=2)


def test_twin_trading_matches_bank_lines(rohan):
    t, _, r = rohan
    tr = t[t["true_category"] == "Trading app"]
    assert r["parts"]["trading"]["net_sent"] == round(-tr["amount"].sum())
    assert r["parts"]["trading"]["lost"] == r["parts"]["trading"]["net_sent"] - 20_000


def test_twin_keeps_the_sip_through_the_fall(rohan):
    _, _, r = rohan
    sip = r["parts"]["sip"]
    assert sip["amount"] == 5_000 and sip["missed"][0] == "2026-03"
    assert sip["twin_skipped"] == [] and sip["twin_paid"] == 5_000 * len(sip["missed"])
    crash = r["crashes"][0]
    assert crash["twin_held"] and not crash["user_held"]


def test_twin_never_dips_into_emergency_money(rohan):
    _, _, r = rohan
    em = r["parts"]["emergency"]
    assert em["twin_cash_now"] >= em["buffer_now"]
    # and at Rohan's worst moment the twin was still covered, while Rohan wasn't
    low = em["lowest"]
    assert low["twin"] >= low["buffer"] > low["user"]


def test_more_left_in_trading_account_shrinks_the_gap():
    p, t, bal = _with_truth("trader")
    nav = load_nav("index")
    low = calm_twin(t, bal, nav, Assumptions(), trading_value=0)["gap"]
    high = calm_twin(t, bal, nav, Assumptions(), trading_value=50_000)["gap"]
    assert low - high == pytest.approx(50_000, abs=2)


@pytest.mark.parametrize("k", ["student", "salaried", "shop"])
def test_calm_people_are_level_with_their_twin(k):
    p, t, bal = _with_truth(k)
    # a trading-account value typed in by mistake must not count when no trading was ever seen
    r = calm_twin(t, bal, load_nav("index"), Assumptions(), trading_value=20_000, mode=p.mode)
    assert r["gap"] == 0 and r["level"]
    assert r["user_net"] == r["twin_net"]


# ---------------------------------------------------------------- Future You ---
from engine.future import habits, project, return_ranges


def test_return_ranges_are_ordered_and_from_real_history():
    r = return_ranges(load_nav("index"))
    for y in (1, 5, 10, 15):
        x = r[y]
        assert x["conservative"] <= x["moderate"] <= x["optimistic"]
        assert x["windows"] >= 24


def test_projection_matches_the_annuity_formula():
    # ₹1,000 a month for 10 years at 12% a year, compounded monthly
    r = 1.12 ** (1 / 12) - 1
    expected = 1000 * ((1 + r) ** 120 - 1) / r
    assert project(1000, 10, 0.12)[-1] == pytest.approx(expected, rel=1e-9)
    assert project(1000, 3, 0.0)[-1] == pytest.approx(36_000)


def test_rohan_habits_come_from_his_bank_lines():
    p, t, bal = _with_truth("trader")
    h = habits(t, bal)
    assert h["current_sip"] == 5000            # restarted in Nov 2026
    assert 7000 <= h["trading_monthly"] <= 10000
    _, t2, bal2 = _with_truth("salaried")
    h2 = habits(t2, bal2)
    assert (h2["current_sip"], h2["trading_monthly"]) == (0, 0)


def test_saving_in_the_bank_is_measured_from_the_balance():
    _, t, bal = _with_truth("student")
    b = bal.set_index("date")["balance"]
    year_ago = b[b.index <= b.index.max() - pd.Timedelta(days=365)].iloc[-1]
    h = habits(t, bal)
    assert (h["current_sip"], h["trading_monthly"]) == (0, 0)
    assert abs(h["bank_saving"] - (b.iloc[-1] - year_ago) / (365 / 30.44)) <= 100
    assert h["bank_saving"] > 0                 # Riya does save, it just sits in the bank
