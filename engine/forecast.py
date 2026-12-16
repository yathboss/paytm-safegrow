"""SafeGrow engine: forecast spending, size a personal safety buffer,
find idle money, and work out how much is safe to move.

Design choice: keep it explainable. A first-time investor (and a judge) must be
able to see *why* the app says "keep ₹X, move ₹Y". So the model is a
recency-weighted spending forecast plus a volatility margin, not a black box.
"""
from __future__ import annotations

from dataclasses import dataclass, asdict

import numpy as np
import pandas as pd

WINDOW = 30           # days per "month" window (avoids calendar-month edge effects)
LOOKBACK_WINDOWS = 6  # 6 x 30 days of history
INSTANT_ACCESS_CAP = 50_000  # SEBI Instant Access Facility: lower of ₹50,000 or 90% of value, per day per scheme
INSTANT_ACCESS_SHARE = 0.90


@dataclass
class Assumptions:
    months_cover: float = 2.0      # how many months of spending to keep in savings
    z: float = 1.65                # volatility margin (~95% one-sided if spending were normal)
    idle_days: int = 60            # money untouched this long counts as "idle"
    savings_rate: float = 0.027    # savings account interest (assumed)
    liquid_rate: float = 0.065     # liquid fund return (assumed, NOT guaranteed)
    inflation: float = 0.04        # RBI's medium-term CPI target; adjustable
    sales_drop: float = 0.30       # business mode: stress-test a month where sales fall 30%


def _windows(txns: pd.DataFrame, as_of: pd.Timestamp, n: int, sign: int) -> np.ndarray:
    sub = txns[txns["amount"] * sign > 0]
    vals = []
    for k in range(n, 0, -1):
        end = as_of - pd.Timedelta(days=(k - 1) * WINDOW)
        start = end - pd.Timedelta(days=WINDOW - 1)
        m = (sub["date"] >= start) & (sub["date"] <= end)
        vals.append(abs(sub.loc[m, "amount"].sum()))
    return np.array(vals, dtype=float)


def spending_windows(txns: pd.DataFrame, as_of: pd.Timestamp, n: int = LOOKBACK_WINDOWS) -> np.ndarray:
    """Total outflow in each of the last n 30-day windows ending at as_of (oldest first)."""
    return _windows(txns, as_of, n, -1)


def income_windows(txns: pd.DataFrame, as_of: pd.Timestamp, n: int = LOOKBACK_WINDOWS) -> np.ndarray:
    return _windows(txns, as_of, n, +1)


def monthly_need(txns: pd.DataFrame, as_of: pd.Timestamp, mode: str, a: "Assumptions") -> tuple[float, float]:
    """Expected monthly cash need and its volatility.

    household: need = what you spend (classic emergency fund: covers you if income stops).
    business:  stock and costs are paid from daily sales, so need = spend that weak
               sales (down a.sales_drop) would NOT cover.
    """
    out = spending_windows(txns, as_of)
    out_mean, out_std = forecast_spend(out)
    if mode == "household":
        return out_mean, out_std
    inc = income_windows(txns, as_of)
    inc_mean, _ = forecast_spend(inc)
    net = out - inc
    need = max(out_mean - (1 - a.sales_drop) * inc_mean, 0.0)
    return need, float(np.std(net, ddof=1))


def forecast_spend(windows: np.ndarray, halflife: float = 3.0) -> tuple[float, float]:
    """Recency-weighted mean monthly spend and the std of monthly spend."""
    ages = np.arange(len(windows))[::-1]          # 0 = most recent
    w = 0.5 ** (ages / halflife)
    mean = float(np.sum(w * windows) / np.sum(w))
    std = float(np.std(windows, ddof=1)) if len(windows) > 1 else 0.0
    return mean, std


def safety_buffer(mean: float, std: float, a: Assumptions) -> float:
    # Spending over m months: expected m*mean; spread grows roughly with sqrt(m)
    return a.months_cover * mean + a.z * std * np.sqrt(a.months_cover)


@dataclass
class Plan:
    as_of: str
    current_balance: float
    monthly_spend_forecast: float
    monthly_spend_std: float
    buffer: float
    idle_floor: float           # lowest balance in the idle window = money nobody touched
    safe_to_move: float
    idle_cost_so_far: float     # what the idle money lost vs inflation (net of savings interest)
    extra_per_year: float       # liquid fund vs savings on safe_to_move, pre-tax, assumed rates
    instant_access_today: float

    def to_dict(self) -> dict:
        return asdict(self)


def make_plan(txns: pd.DataFrame, balances: pd.DataFrame, a: Assumptions,
              as_of: pd.Timestamp | None = None, mode: str = "household") -> Plan:
    as_of = as_of or balances["date"].max()
    bal = balances[balances["date"] <= as_of]
    current = float(bal["balance"].iloc[-1])
    idle_floor = float(bal["balance"].iloc[-a.idle_days:].min())

    mean, std = monthly_need(txns, as_of, mode, a)
    buf = safety_buffer(mean, std, a)

    # Only move money that is BOTH above the buffer AND has genuinely sat idle.
    raw = max(0.0, min(idle_floor, current - buf))
    safe = float(np.floor(raw / 500) * 500)

    idle_cost = idle_floor * (a.inflation - a.savings_rate) * a.idle_days / 365
    extra = safe * (a.liquid_rate - a.savings_rate)
    instant = min(INSTANT_ACCESS_CAP, INSTANT_ACCESS_SHARE * safe)

    return Plan(str(as_of.date()), current, mean, std, buf, idle_floor, safe,
                max(idle_cost, 0.0), extra, instant)


@dataclass
class SipPlan:
    months: list              # last complete calendar months: [{"month", "income", "spend", "net"}]
    median_surplus: float     # typical (median) money left over per month
    good_months: int          # how many of those months ended with money left over
    share: float              # share of the typical surplus we suggest investing
    buffer_full: bool         # is the emergency money already in place?
    monthly_sip: float        # suggested amount, rounded down to ₹100 (0 if not advisable)
    reason: str               # ok | build_buffer_first | surplus_not_steady | surplus_too_small

    def to_dict(self) -> dict:
        return asdict(self)


def monthly_cashflow(txns: pd.DataFrame, as_of: pd.Timestamp, n: int = 6) -> pd.DataFrame:
    """Income, spending and what's left over in the last n *complete* calendar months.
    Calendar months (not rolling 30-day windows) so each month holds exactly one salary."""
    t = txns[txns["date"] <= as_of].assign(month=lambda d: d["date"].dt.to_period("M"))
    t = t[t["month"] < as_of.to_period("M")]
    g = t.groupby("month")["amount"].agg(income=lambda s: s[s > 0].sum(), spend=lambda s: -s[s < 0].sum())
    g["net"] = g["income"] - g["spend"]
    return g.tail(n)


def suggest_sip(txns: pd.DataFrame, balances: pd.DataFrame, a: Assumptions,
                as_of: pd.Timestamp | None = None, mode: str = "household",
                min_good_months: int = 4, min_sip: float = 500) -> SipPlan:
    """How much can go into long-term investing every month, from the user's own cash flow.

    Rule (simple enough to explain on one screen):
      * the emergency money must already be in place;
      * money must be left over in at least 4 of the last 6 months (a steady habit);
      * invest a share of the *median* monthly surplus: half for households, 30% for
        businesses because their income swings more. The rest keeps building cash.
    Bad months are covered by the emergency money, and a SIP can be paused any time,
    so the SIP itself does not need a second safety margin.
    """
    as_of = as_of or balances["date"].max()
    cf = monthly_cashflow(txns, as_of)
    median = float(cf["net"].median()) if len(cf) else 0.0
    good = int((cf["net"] > 0).sum())
    share = 0.3 if mode == "business" else 0.5
    months = [{"month": str(m), "income": round(float(r.income)), "spend": round(float(r.spend)),
               "net": round(float(r.net))} for m, r in cf.iterrows()]
    plan = make_plan(txns, balances, a, as_of=as_of, mode=mode)
    full = bool(plan.current_balance >= plan.buffer)

    def out(sip: float, reason: str) -> SipPlan:
        return SipPlan(months, median, good, share, full, sip, reason)

    if not full:
        return out(0.0, "build_buffer_first")
    if good < min_good_months or median <= 0:
        return out(0.0, "surplus_not_steady")
    sip = float(np.floor(median * share / 100) * 100)
    return out(sip, "ok") if sip >= min_sip else out(0.0, "surplus_too_small")


def category_breakdown(txns: pd.DataFrame, as_of: pd.Timestamp, days: int = 90) -> pd.DataFrame:
    m = (txns["amount"] < 0) & (txns["date"] > as_of - pd.Timedelta(days=days))
    g = (-txns.loc[m].groupby("category")["amount"].sum() / (days / 30)).sort_values(ascending=False)
    return g.rename("per_month").reset_index()


# ---------------------------------------------------------------- backtest ---

def backtest(txns: pd.DataFrame, a: Assumptions, mode: str = "household",
             test_days: int = 300, step: int = 5) -> pd.DataFrame:
    """Walk forward: at each origin, size a 1-month buffer from the past 180 days only,
    then check it against what ACTUALLY happened in the next 30 days.

    Target: household = next month's spending; business = next month's net cash drain
    (spending minus sales). Compared with two naive baselines:
      - last_month: keep exactly last month's figure
      - plain_avg:  keep the plain 6-month average, no safety margin
    """
    one_month = Assumptions(**{**asdict(a), "months_cover": 1.0})
    end = txns["date"].max() - pd.Timedelta(days=WINDOW)
    origins = pd.date_range(end - pd.Timedelta(days=test_days), end, freq=f"{step}D")
    rows = []
    for o in origins:
        nxt = txns[(txns["date"] > o) & (txns["date"] <= o + pd.Timedelta(days=WINDOW))]
        out = spending_windows(txns, o)
        if mode == "household":
            hist = out
            actual = -nxt.loc[nxt["amount"] < 0, "amount"].sum()
        else:
            hist = out - income_windows(txns, o)
            actual = -nxt["amount"].sum()
        mean, std = monthly_need(txns, o, mode, one_month)
        rows.append({
            "origin": o, "actual": max(actual, 0.0),
            "safegrow": safety_buffer(mean, std, one_month),
            "last_month": max(hist[-1], 0.0),
            "plain_avg": max(float(hist.mean()), 0.0),
        })
    return pd.DataFrame(rows)


def backtest_summary(bt: pd.DataFrame) -> pd.DataFrame:
    res = []
    for col, label in [("safegrow", "SafeGrow"),
                       ("last_month", "Last month"),
                       ("plain_avg", "6-month avg")]:
        covered = bt[col] >= bt["actual"]
        res.append({
            "Method": label,
            "months_fully_covered_%": round(100 * covered.mean(), 1),
            "avg_shortfall_₹": round((bt["actual"] - bt[col]).clip(lower=0).mean()),
            "avg_extra_kept_₹": round((bt[col] - bt["actual"]).clip(lower=0).mean()),
        })
    return pd.DataFrame(res)
