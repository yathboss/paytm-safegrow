"""Investment options shown to the user, and past-performance figures computed
from real NAV history (data/nav/*.csv, fetched by scripts/fetch_nav.py).

Each option is a fund *category*. Past data comes from one long-running example
fund per category (Regular plan, Growth option), named in the UI so the source is
transparent. Showing a category plus its example is a deliberate choice: SafeGrow
says "where" and "how much" from the user's cash flow, and does not pick a
specific scheme for the user (that would fall under SEBI's Investment Adviser rules).

No figure here is typed in by hand: every return, fall and probability is computed.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd

NAV_DIR = Path(__file__).resolve().parent.parent / "data" / "nav"


@dataclass(frozen=True)
class Option:
    key: str
    name: str            # plain-language name shown to users
    category: str        # official category name
    pocket: str          # "spare" (money you may need soon) | "long" (5+ years)
    risk: int            # 1 (lowest) .. 5, our simple scale
    risk_label: str
    min_years: int       # suggested minimum time to stay invested
    tagline: str
    what_it_is: str
    access: str          # how fast you get money back
    tax: str
    scheme_code: int     # AMFI scheme code of the example fund
    example_fund: str


OPTIONS: dict[str, Option] = {o.key: o for o in [
    Option("liquid", "Liquid fund", "Debt: Liquid", "spare", 1, "Low", 0,
           "For spare money you might need soon",
           "Lends money for up to 91 days to banks, big companies and the government. "
           "Moves slowly and steadily. Used by companies to park spare cash.",
           "Up to ₹50,000 instantly, the rest next working day",
           "Gains are added to your income and taxed at your slab rate.",
           100868, "HDFC Liquid Fund (Regular, Growth)"),
    Option("index", "Nifty 50 index fund", "Equity: Index fund", "long", 4, "High", 5,
           "Own a small piece of India's 50 biggest companies",
           "Buys all 50 companies in the Nifty 50 (Reliance, HDFC Bank, Infosys, TCS and others) "
           "in the same proportion as the index. No fund manager picking stocks, low cost.",
           "2–3 working days",
           "Held over 1 year: 12.5% tax on yearly gains above ₹1.25 lakh. Under 1 year: 20%.",
           100822, "UTI Nifty 50 Index Fund (Regular, Growth)"),
    Option("balanced", "Balanced fund", "Hybrid: Balanced Advantage", "long", 3, "Medium", 3,
           "Stocks + safer debt, auto-balanced",
           "Holds a mix of stocks and safer debt. It buys more stocks when markets are cheap and "
           "fewer when they are expensive, so falls are usually smaller than a pure stock fund.",
           "2–3 working days",
           "Usually taxed like equity funds: 12.5% above ₹1.25 lakh/year if held over 1 year.",
           104685, "ICICI Pru Balanced Advantage Fund (Regular, Growth)"),
    Option("gold", "Gold fund", "Fund of Funds: Gold ETF", "long", 3, "Medium", 3,
           "Gold, without lockers or making charges",
           "Invests in gold ETFs that hold real, vaulted 24-carat gold. The price follows gold. "
           "Often rises when stock markets are nervous, so it balances a stock fund.",
           "2–3 working days",
           "Tax depends on how long you hold it; check the current rules before you sell.",
           115934, "HDFC Gold ETF Fund of Fund (Regular, Growth)"),
]}


# ------------------------------------------------------------------ data ----
@lru_cache(maxsize=None)
def load_nav(key: str) -> pd.Series:
    df = pd.read_csv(NAV_DIR / f"{key}.csv", parse_dates=["date"])
    s = df.drop_duplicates("date").set_index("date")["nav"].sort_index()
    return adjust_face_value(s[s > 0])


def adjust_face_value(s: pd.Series) -> pd.Series:
    """Undo face-value changes (e.g. a unit re-denominated from ₹10 to ₹1,000), which show
    up as an overnight jump by a power of ten. Real one-day moves never come close to 5x."""
    s = s.copy()
    ratio = s / s.shift(1)
    for when, r in ratio[(ratio > 5) | (ratio < 0.2)].items():
        factor = 10 ** round(np.log10(r))
        s.loc[s.index < when] *= factor
    return s


def nav_on(nav: pd.Series, when: pd.Timestamp) -> float:
    """Last published NAV on or before `when` (funds don't publish on holidays)."""
    return float(nav.asof(when))


# ------------------------------------------------------------- analytics ----
def cagr(nav: pd.Series, years: float, end: pd.Timestamp | None = None) -> float | None:
    end = end or nav.index[-1]
    start = end - pd.DateOffset(years=years)
    if start < nav.index[0]:
        return None
    return (nav_on(nav, end) / nav_on(nav, start)) ** (1 / years) - 1


def lumpsum(nav: pd.Series, amount: float, years: float) -> dict | None:
    end = nav.index[-1]
    start = end - pd.DateOffset(years=years)
    if start < nav.index[0]:
        return None
    return {"invested": amount, "value": amount * nav_on(nav, end) / nav_on(nav, start)}


def sip(nav: pd.Series, monthly: float, years: int) -> dict | None:
    """Invest `monthly` on the first NAV date of each month for the last `years` years."""
    end = nav.index[-1]
    start = end - pd.DateOffset(years=years)
    if start < nav.index[0]:
        return None
    dates = pd.date_range(start, end, freq="MS")
    units, invested, path = 0.0, 0.0, []
    for d in dates:
        units += monthly / nav_on(nav, d)
        invested += monthly
        path.append({"date": d.strftime("%Y-%m"), "invested": round(invested), "value": round(units * nav_on(nav, d))})
    value = units * nav_on(nav, end)
    path[-1]["value"] = round(value)
    return {"monthly": monthly, "years": years, "invested": invested, "value": value, "path": path}


def worst_fall(nav: pd.Series) -> dict:
    """Largest peak-to-trough fall, when it happened, and how long it took to recover."""
    peak = nav.cummax()
    dd = nav / peak - 1
    trough_date = dd.idxmin()
    peak_date = nav.loc[:trough_date].idxmax()
    after = nav.loc[trough_date:]
    rec = after[after >= nav.loc[peak_date]]
    rec_date = rec.index[0] if len(rec) else None
    return {
        "fall_pct": float(dd.min()),
        "peak": peak_date.strftime("%Y-%m-%d"),
        "bottom": trough_date.strftime("%Y-%m-%d"),
        "recovered": rec_date.strftime("%Y-%m-%d") if rec_date is not None else None,
        "months_to_recover": round((rec_date - trough_date).days / 30.44) if rec_date is not None else None,
    }


def calendar_years(nav: pd.Series) -> pd.Series:
    """Return for each complete calendar year in the history."""
    ye = nav.resample("YE").last()
    r = ye.pct_change().dropna()
    first_full = nav.index[0].year + (0 if nav.index[0].dayofyear <= 7 else 1)
    r = r[r.index.year > first_full]          # first year needs a full prior year-end
    if nav.index[-1].month < 12 or nav.index[-1].day < 24:
        r = r[r.index.year < nav.index[-1].year]   # drop the incomplete current year
    return r


def loss_chance(nav: pd.Series, horizons=(1, 3, 5, 7)) -> list[dict]:
    """For every month-start in history, did holding for N years end in a loss?"""
    starts = pd.date_range(nav.index[0], nav.index[-1], freq="MS")
    out = []
    for h in horizons:
        rets = []
        for s in starts:
            e = s + pd.DateOffset(years=h)
            if e > nav.index[-1]:
                break
            rets.append(nav_on(nav, e) / nav_on(nav, s) - 1)
        if rets:
            rets = np.array(rets)
            out.append({"years": h, "periods": len(rets), "loss_pct": float((rets < 0).mean()),
                        "worst": float(rets.min()), "best": float(rets.max())})
    return out


def growth_series(nav: pd.Series, years: int = 10, start_value: float = 10_000) -> list[dict]:
    """Month-end value of ₹10,000 invested `years` ago (or since the data starts)."""
    end = nav.index[-1]
    start = max(nav.index[0], end - pd.DateOffset(years=years))
    m = nav.loc[start:].resample("ME").last().dropna()
    base = nav_on(nav, start)
    return [{"date": d.strftime("%Y-%m"), "value": round(start_value * v / base)} for d, v in m.items()]


def option_report(key: str, sip_monthly: float = 1_000, sip_years: int = 5, lump: float = 10_000) -> dict:
    o = OPTIONS[key]
    nav = load_nav(key)
    years = calendar_years(nav)
    best_y, worst_y = years.idxmax(), years.idxmin()
    return {
        **asdict(o),
        "data": {"from": nav.index[0].strftime("%Y-%m-%d"), "to": nav.index[-1].strftime("%Y-%m-%d"),
                 "source": f"AMFI NAV history via mfapi.in, scheme {o.scheme_code}"},
        "returns": {f"{y}y": cagr(nav, y) for y in (1, 3, 5, 10)},
        "best_year": {"year": int(best_y.year), "ret": float(years.max())},
        "worst_year": {"year": int(worst_y.year), "ret": float(years.min())},
        "loss_years": int((years < 0).sum()),
        "total_years": int(len(years)),
        "worst_fall": worst_fall(nav),
        "loss_chance": loss_chance(nav),
        "lumpsum_1y": lumpsum(nav, lump, 1),
        "sip": sip(nav, sip_monthly, sip_years),
        "growth": growth_series(nav),
    }
