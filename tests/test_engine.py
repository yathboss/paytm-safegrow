import pandas as pd
import pytest

from engine.data import PERSONAS, load_persona
from engine.forecast import (Assumptions, backtest, backtest_summary,
                             make_plan, spending_windows)


@pytest.mark.parametrize("key", list(PERSONAS))
def test_plan_invariants(key):
    p, tx, bal = load_persona(key)
    plan = make_plan(tx, bal, Assumptions(), mode=p.mode)
    # never suggest more than the money that sat idle, nor dip into the buffer
    assert 0 <= plan.safe_to_move <= plan.idle_floor + 1e-6
    # either nothing is suggested (e.g. the emergency money isn't full yet), or what stays
    # in the bank still covers the emergency money
    assert plan.safe_to_move == 0 or plan.current_balance - plan.safe_to_move >= plan.buffer - 1e-6
    assert plan.safe_to_move % 500 == 0
    assert plan.instant_access_today <= 50_000


def test_more_cover_means_less_to_move():
    p, tx, bal = load_persona("salaried")
    lo = make_plan(tx, bal, Assumptions(months_cover=1), mode=p.mode)
    hi = make_plan(tx, bal, Assumptions(months_cover=4), mode=p.mode)
    assert hi.buffer > lo.buffer and hi.safe_to_move <= lo.safe_to_move


def test_windows_cover_only_past():
    _, tx, _ = load_persona("student")
    as_of = pd.Timestamp("2026-10-01")
    w = spending_windows(tx, as_of)
    manual = -tx[(tx.amount < 0) & (tx.date > as_of - pd.Timedelta(days=30)) & (tx.date <= as_of)].amount.sum()
    assert len(w) == 6 and w[-1] == pytest.approx(manual)


@pytest.mark.parametrize("key", list(PERSONAS))
def test_safegrow_beats_naive_baselines_on_coverage(key):
    p, tx, _ = load_persona(key)
    s = backtest_summary(backtest(tx, Assumptions(), p.mode)).set_index("Method")
    assert s.loc["SafeGrow", "months_fully_covered_%"] > s.loc["Last month", "months_fully_covered_%"]
