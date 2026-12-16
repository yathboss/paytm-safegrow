import numpy as np
import pandas as pd
import pytest

from engine.data import PERSONAS, load_persona
from engine.forecast import Assumptions, make_plan, suggest_sip
from engine.options import (OPTIONS, adjust_face_value, cagr, load_nav, loss_chance,
                            option_report, sip, worst_fall)


def _series(values, start="2020-01-01"):
    return pd.Series(values, index=pd.date_range(start, periods=len(values), freq="D"), dtype=float)


# ------------------------------------------------------------ NAV cleaning --
def test_face_value_change_is_undone():
    # ₹10 face value re-denominated to ₹1,000 overnight (x100), like the real liquid-fund data in 2015
    s = _series([28.0, 28.1, 28.2, 2821.0, 2822.0])
    adj = adjust_face_value(s)
    daily = adj.pct_change().dropna()
    assert daily.abs().max() < 0.01
    assert adj.iloc[-1] == 2822.0          # latest value untouched


def test_real_nav_files_have_no_impossible_jumps():
    for key in OPTIONS:
        nav = load_nav(key)
        assert nav.index.is_monotonic_increasing and (nav > 0).all()
        assert nav.pct_change().abs().max() < 0.5, key   # nothing like a 99x "return"


# -------------------------------------------------------------- analytics --
def test_cagr_matches_hand_calculation():
    s = pd.Series([100.0, 121.0], index=pd.to_datetime(["2020-06-01", "2022-06-01"]))
    assert cagr(s, 2) == pytest.approx(0.10)


def test_sip_counts_every_month():
    s = _series(np.full(1200, 10.0))           # flat NAV: value must equal money put in
    r = sip(s, 1000, 2)
    assert r["invested"] == 1000 * len(r["path"])
    assert r["value"] == pytest.approx(r["invested"])


def test_worst_fall_and_recovery():
    s = _series([100, 120, 60, 90, 125, 130])
    wf = worst_fall(s)
    assert wf["fall_pct"] == pytest.approx(-0.5)
    assert wf["peak"] == "2020-01-02" and wf["bottom"] == "2020-01-03" and wf["recovered"] == "2020-01-05"


def test_loss_chance_shape_and_liquid_never_lost():
    for l in loss_chance(load_nav("liquid")):
        assert l["loss_pct"] == 0.0
    idx = loss_chance(load_nav("index"))
    assert all(0 <= l["loss_pct"] <= 1 for l in idx)
    # the core claim on screen: holding longer lowers the chance of a loss
    assert idx[0]["loss_pct"] > idx[-1]["loss_pct"]


@pytest.mark.parametrize("key", list(OPTIONS))
def test_option_report_is_complete_and_sourced(key):
    r = option_report(key)
    assert r["data"]["source"].endswith(str(OPTIONS[key].scheme_code))
    assert r["sip"]["invested"] > 0 and r["lumpsum_1y"]["value"] > 0
    assert r["worst_year"]["ret"] <= r["best_year"]["ret"]
    assert r["worst_fall"]["fall_pct"] <= 0


# ------------------------------------------------------------- SIP sizing --
@pytest.mark.parametrize("key", list(PERSONAS))
@pytest.mark.parametrize("months", [1, 2, 4, 6])
def test_sip_rule_invariants(key, months):
    p, tx, bal = load_persona(key)
    a = Assumptions(months_cover=months)
    s = suggest_sip(tx, bal, a, mode=p.mode)
    plan = make_plan(tx, bal, a, mode=p.mode)
    assert s.monthly_sip % 100 == 0 and s.monthly_sip >= 0
    assert s.monthly_sip <= max(s.median_surplus, 0) * s.share + 1e-6
    if plan.current_balance < plan.buffer:
        assert s.monthly_sip == 0 and s.reason == "build_buffer_first"
    if s.monthly_sip > 0:
        assert s.good_months >= 4 and s.monthly_sip >= 500


def test_business_invests_a_smaller_share():
    p, tx, bal = load_persona("shop")
    assert suggest_sip(tx, bal, Assumptions(), mode=p.mode).share < 0.5
