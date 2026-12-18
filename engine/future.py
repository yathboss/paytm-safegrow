"""Future You: where today's monthly habits could lead, as a range, never a promise.

Returns come from real history, not a typed-in "12%": for every start month in the index fund's
NAV history we take the actual growth over the next N years. The 10th, 50th and 90th percentiles of
those N-year returns are the conservative, moderate and optimistic cases.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from engine.twin import SAVINGS, SIP, TRADING

AGES = {"student": 20, "salaried": 23, "shop": 38, "trader": 24}
MIN_WINDOWS = 24          # need at least two years of start months for a percentile to mean much


def return_ranges(nav: pd.Series, max_years: int = 25) -> dict[int, dict]:
    """{years: {"conservative", "moderate", "optimistic", "windows", "from", "to"}} as yearly rates."""
    monthly = nav.resample("ME").last().dropna()
    out, last = {}, None
    for years in range(1, max_years + 1):
        k = years * 12
        if len(monthly) - k >= MIN_WINDOWS:
            growth = monthly.values[k:] / monthly.values[:-k]
            cagr = growth ** (1 / years) - 1
            p10, p50, p90 = np.percentile(cagr, [10, 50, 90])
            last = {"conservative": round(float(p10), 4), "moderate": round(float(p50), 4),
                    "optimistic": round(float(p90), 4), "windows": int(len(cagr)), "measured_years": years,
                    "from": monthly.index[0].strftime("%Y-%m"), "to": monthly.index[-1].strftime("%Y-%m")}
        if last:
            out[years] = last            # longer than the history allows: reuse the longest we can measure
    return out


def habits(tx: pd.DataFrame, bal: pd.DataFrame) -> dict:
    """Today's monthly habits, read from the AI-labelled bank lines.

    bank_saving is what actually stayed in the account each month over the last year (after spending,
    SIP and trading), so "today's habits" can show that money too, growing at the savings rate.
    """
    as_of = bal["date"].max()
    sip = tx[(tx["ai_category"] == SIP) & (tx["amount"] < 0)].sort_values("date")
    active = len(sip) and sip["date"].max() >= as_of - pd.Timedelta(days=45)
    current_sip = float(-sip["amount"].tail(3).median()) if active else 0.0

    trade = tx[tx["ai_category"] == TRADING]
    trading_monthly = 0.0
    if len(trade):
        months = max((as_of - trade["date"].min()).days / 30.44, 1.0)
        trading_monthly = max(0.0, float(-trade["amount"].sum()) / months)
    b = bal.set_index("date")["balance"].sort_index()
    start = max(b.index[0], as_of - pd.Timedelta(days=365))
    months = max((as_of - start).days / 30.44, 1.0)
    then = float(b[b.index <= start].iloc[-1]) if (b.index <= start).any() else float(b.iloc[0])
    bank_saving = max(0.0, (float(b.iloc[-1]) - then) / months)
    # custom accounts: money moved to an FD / savings every month is saving too
    moved = tx[(tx["ai_category"] == SAVINGS) & (tx["date"] > as_of - pd.Timedelta(days=365))]
    saved_elsewhere = float(-moved["amount"].sum()) / 12 if len(moved) else 0.0
    return {"current_sip": round(current_sip / 100) * 100, "trading_monthly": round(trading_monthly / 500) * 500,
            "bank_saving": round((bank_saving + saved_elsewhere) / 100) * 100}


def project(monthly: float, years: int, rate: float, step_up: float = 0.0) -> list[float]:
    """Value at the end of each year of investing `monthly` (raised by `step_up` every year)."""
    r = (1 + rate) ** (1 / 12) - 1
    value, out, amt = 0.0, [], monthly
    for _ in range(years):
        for _ in range(12):
            value = value * (1 + r) + amt
        out.append(value)
        amt *= 1 + step_up
    return out
