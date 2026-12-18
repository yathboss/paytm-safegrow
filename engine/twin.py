"""The Calm Twin: the same person, with the same income and the same spending, who makes the
calm choice every time. It differs from the user in exactly three ways:

  1. it never sends money to trading apps (it also never gets money back from them);
  2. it never stops its SIP: every month the user skipped, the twin pays the usual instalment;
  3. it puts emergency money first: the cash it kept by not trading tops up its emergency
     money, and only what is above that goes into the same Nifty 50 index fund. A SIP that is
     already running keeps going in a bad month (that is what emergency money is for), unless
     paying it would leave less than one month of spending in the bank.

Everything else (food, rent, family, shopping) is identical: the twin never judges spending.

The comparison is built only from the user's own bank lines (as categorised by the
transaction reader), real daily NAVs, and one number the bank can't see: what is still in
the user's trading account today, which the user types in.

    gap = twin's net worth - user's net worth
        =   (money sent to trading apps, net) - (what is left in the trading account)
          + (growth of the money the twin invested instead)
          + (growth of the SIP instalments the twin kept paying)
The gap can be negative: if markets fall, the twin can be behind, and the app says so.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from engine.forecast import Assumptions, make_plan
from engine.options import nav_on

TRADING = "Trading app"
SIP = "Mutual fund / SIP"
INVESTMENT = (TRADING, SIP)
SAVINGS = "Savings / FD"             # custom accounts: money moved out to save is not spending either
CRASH_THRESHOLD = -0.10


def spending_only(tx: pd.DataFrame, col: str = "ai_category") -> pd.DataFrame:
    """Transactions minus investments: a SIP or a transfer to a trading account is not spending,
    so it must not inflate the emergency money."""
    return tx[~tx[col].isin((*INVESTMENT, SAVINGS))]


def crash_events(nav: pd.Series, start: pd.Timestamp, end: pd.Timestamp,
                 threshold: float = CRASH_THRESHOLD) -> list[dict]:
    """Falls of at least 10% from a peak, inside [start, end], from the fund's daily NAV."""
    s = nav.loc[start:end]
    events, peak_d, peak_v = [], s.index[0], s.iloc[0]
    trough_d, trough_v, in_fall = None, None, False
    for d, v in s.items():
        if v >= peak_v:
            if in_fall:
                events.append((peak_d, trough_d, trough_v / peak_v - 1, d))
                in_fall = False
            peak_d, peak_v, trough_d, trough_v = d, v, None, None
            continue
        if trough_v is None or v < trough_v:
            trough_d, trough_v = d, v
        if v / peak_v - 1 <= threshold:
            in_fall = True
    if in_fall:
        events.append((peak_d, trough_d, trough_v / peak_v - 1, None))
    return [{"peak": p.strftime("%Y-%m-%d"), "bottom": b.strftime("%Y-%m-%d"),
             "fall_pct": round(float(f), 4), "recovered": r.strftime("%Y-%m-%d") if r is not None else None}
            for p, b, f, r in events]


def _sip_schedule(sip: pd.DataFrame) -> tuple[float, int]:
    amounts = (-sip["amount"]).round()
    return float(amounts.mode().iloc[0]), int(sip["date"].dt.day.mode().iloc[0])


def calm_twin(tx: pd.DataFrame, bal: pd.DataFrame, nav: pd.Series, a: Assumptions,
              trading_value: float, mode: str = "household", fund_name: str = "Nifty 50 index fund") -> dict:
    """tx must carry `ai_category` (from the transaction reader). Returns the full comparison."""
    as_of = bal["date"].max()
    start = bal["date"].min()
    spend_tx = spending_only(tx)
    balance = bal.set_index("date")["balance"]

    trade = tx[tx["ai_category"] == TRADING]
    sip = tx[(tx["ai_category"] == SIP) & (tx["amount"] < 0)]
    if not len(trade):
        trading_value = 0.0          # no trading account seen, so nothing in it to count
    trading_value = max(0.0, float(trading_value))

    # Emergency money the twin protects, re-computed at each month start from data known then.
    month_starts = pd.date_range(start + pd.offsets.MonthBegin(1), as_of, freq="MS")
    usable = [m for m in month_starts if m - start >= pd.Timedelta(days=180)]
    plans = {m: make_plan(spend_tx, bal, a, as_of=m - pd.Timedelta(days=1), mode=mode) for m in usable}

    def _plan_on(d: pd.Timestamp):
        ms = [m for m in plans if m <= d]
        return plans[ms[-1]] if ms else None

    def buffer_on(d: pd.Timestamp) -> float:
        p = _plan_on(d)
        return p.buffer if p else float("inf")           # no history yet: don't invest

    def one_month_on(d: pd.Timestamp) -> float:
        p = _plan_on(d)
        return p.monthly_spend_forecast if p else 0.0

    # ---- the user's actual SIP and the months they skipped ----
    events = []   # (date, kind, amount)
    sip_amount, sip_day, missed = 0.0, 0, []
    user_units = 0.0
    if len(sip):
        sip_amount, sip_day = _sip_schedule(sip)
        for r in sip.itertuples():
            user_units += -r.amount / nav_on(nav, r.date)
        paid = set(sip["date"].dt.to_period("M"))
        for m in pd.period_range(sip["date"].min().to_period("M"), as_of.to_period("M"), freq="M"):
            due = m.start_time + pd.Timedelta(days=sip_day - 1)
            if m not in paid and due <= as_of:
                missed.append(due)
                events.append((due, "sip", sip_amount))
    for r in trade.itertuples():
        events.append((r.date, "trade", -r.amount))      # + = user sent it away, - = got it back
    for m in month_starts:
        events.append((m, "sweep", 0.0))
    events.sort(key=lambda e: (e[0], {"trade": 0, "sip": 1, "sweep": 2}[e[1]]))

    # ---- replay: the twin's cash = user's balance + what it kept - what it paid/invested ----
    kept = 0.0                 # cash the twin holds that the user doesn't (from not trading)
    swept_paid = swept_units = 0.0
    sip_paid = sip_units = 0.0
    skipped_by_twin = []
    series = []
    kept_log = []              # (date, kept) after each event, to rebuild the twin's daily balance
    sent_cum = 0.0
    for d, kind, amt in events:
        twin_cash = float(balance.asof(d)) + kept
        if kind == "trade":
            kept += amt
            sent_cum += amt
        elif kind == "sip":
            if twin_cash - amt >= one_month_on(d):
                kept -= amt
                sip_paid += amt
                sip_units += amt / nav_on(nav, d)
            else:
                skipped_by_twin.append(d.strftime("%Y-%m"))
        elif kind == "sweep":
            # Same rule as SafeGrow's spare money: only invest what stayed above the emergency
            # money for the whole past month, not the peak right after salary lands.
            floor = twin_cash
            past = balance[(balance.index > d - pd.Timedelta(days=30)) & (balance.index <= d)]
            if len(past) and kept_log:
                ks = pd.Series([k for _, k in kept_log], index=[t for t, _ in kept_log]).groupby(level=0).last()
                k_past = ks.reindex(past.index.union(ks.index)).ffill().fillna(0.0).reindex(past.index)
                floor = min(floor, float((past + k_past).min()))
            room = floor - buffer_on(d)
            move = max(0.0, min(kept, room))
            if move >= 500:
                move = float(np.floor(move / 500) * 500)
                kept -= move
                swept_paid += move
                swept_units += move / nav_on(nav, d)
            series.append({"date": d.strftime("%Y-%m"), "sent_net": round(sent_cum),
                           "twin_extra": round(kept + (swept_units + sip_units) * nav_on(nav, d))})
        kept_log.append((d, kept))

    # ---- emergency money at the user's worst moment, once there was history to size it ----
    lowest = None
    if kept_log and usable:
        kept_s = pd.Series([k for _, k in kept_log], index=[d for d, _ in kept_log]).groupby(level=0).last()
        kept_daily = kept_s.reindex(balance.index.union(kept_s.index)).ffill().fillna(0.0).reindex(balance.index)
        window = balance[balance.index >= usable[0]]
        if len(window):
            d = window.idxmin()
            lowest = {"date": d.strftime("%Y-%m-%d"), "user": round(float(window.loc[d])),
                      "twin": round(float(window.loc[d] + kept_daily.loc[d])), "buffer": round(buffer_on(d))}

    nav_end = nav_on(nav, as_of)
    user_bal = float(balance.iloc[-1])
    sent_out = float(-trade.loc[trade["amount"] < 0, "amount"].sum())
    got_back = float(trade.loc[trade["amount"] > 0, "amount"].sum())
    net_sent = sent_out - got_back
    trading_part = net_sent - trading_value
    swept_growth = swept_units * nav_end - swept_paid
    sip_growth = sip_units * nav_end - sip_paid
    gap = trading_part + swept_growth + sip_growth

    user_net = user_bal + user_units * nav_end + trading_value
    twin_net = user_bal + kept + (user_units + swept_units + sip_units) * nav_end

    # ---- Crash Survivor: did the SIP keep running through each fall of 10%+? ----
    crashes = []
    for e in crash_events(nav, start, as_of):
        peak, bottom = pd.Timestamp(e["peak"]), pd.Timestamp(e["bottom"])
        months = pd.period_range(peak.to_period("M"), bottom.to_period("M"), freq="M")
        had_sip = len(sip) and sip["date"].min() <= peak
        user_held = bool(had_sip and all(m in set(sip["date"].dt.to_period("M")) for m in months))
        twin_held = bool(had_sip and not any(pd.Period(s, "M") in months for s in skipped_by_twin))
        crashes.append({**e, "user_held": user_held, "twin_held": twin_held, "had_sip": bool(had_sip)})

    return {
        "as_of": as_of.strftime("%Y-%m-%d"),
        "fund": fund_name,
        "gap": round(gap),
        "user_net": round(user_net),
        "twin_net": round(twin_net),
        "parts": {
            "trading": {"sent": round(sent_out), "got_back": round(got_back), "net_sent": round(net_sent),
                        "still_in_account": round(trading_value), "lost": round(trading_part),
                        "transfers": int(len(trade)), "since": trade["date"].min().strftime("%Y-%m-%d") if len(trade) else None},
            "invested_instead": {"amount": round(swept_paid), "value": round(swept_units * nav_end),
                                 "growth": round(swept_growth)},
            "sip": {"amount": round(sip_amount), "day": sip_day,
                    "missed": [d.strftime("%Y-%m") for d in missed],
                    "twin_paid": round(sip_paid), "value": round(sip_units * nav_end), "growth": round(sip_growth),
                    "twin_skipped": skipped_by_twin},
            "emergency": {"twin_cash_now": round(user_bal + kept),
                          "buffer_now": round(buffer_on(as_of)) if np.isfinite(buffer_on(as_of)) else None,
                    "lowest": lowest},
        },
        "series": series,
        "crashes": crashes,
        "level": abs(gap) < 500 and not len(trade) and not missed,
    }
