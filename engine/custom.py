"""A custom account: the user's own answers turned into 18 months of bank lines.

The four demo people are hand-written simulations. A custom account uses the same shape of data,
generated from what the person tells us:

  * money in   - salary, money from family, business sales, freelance / gig work, rent received
  * money out  - fixed bills and EMIs on their day, plus everyday spending spread over the month
  * habits     - a SIP (and when it was paused), money sent to a trading app
  * holdings   - bank balance today, plus FD, gold, PF, mutual funds, cash, trading-app balance

Because the person tells us what each line is, every line's category comes from their answers,
not from the AI reader (`ai_source = "your answers"`). Nothing here is sent to any AI model.

Honesty rule: if the answers leave money unexplained (income much bigger than spending but a
small bank balance today), that money must have gone somewhere. We add a monthly
"Moved to savings / FD" line for it and tell the user, instead of inventing a negative balance.
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np
import pandas as pd

from engine.data import END_DATE, HISTORY_DAYS, Persona, _festival_factor, daily_balance
from engine.twin import SAVINGS     # money moved out of the account to save: not spending

INCOME = {   # kind -> (category the engine uses, bank-style description, timing)
    "salary": ("Salary", "Salary credit", "fixed"),
    "family": ("Family money in", "Money from family", "fixed"),
    "business": ("Shop sales", "Business sales (UPI)", "daily"),
    "freelance": ("Other", "Freelance / gig payment", "irregular"),
    "rent": ("Other", "Rent received", "fixed"),
    "other": ("Other", "Other income", "fixed"),
}
BILLS = {    # kind -> (category, description, how much it varies month to month)
    "rent": ("Rent", "Rent", 0.0),
    "emi": ("Loan EMI", "Loan EMI", 0.0),
    "bills": ("Bills & recharge", "Electricity, phone, internet", 0.2),
    "insurance": ("Bills & recharge", "Insurance premium", 0.0),
    "education": ("Education", "Fees", 0.0),
    "family": ("Family support", "Money sent home", 0.0),
    "subscriptions": ("Subscriptions", "Subscriptions", 0.0),
    "business_costs": ("Stock for shop", "Stock and supplies", 0.2),
    "staff": ("Staff wages", "Staff wages", 0.0),
    "other": ("Other", "Other fixed payment", 0.0),
}
# Everyday spending: share of the monthly amount, and how many purchases a day on average
EVERYDAY = [("Food & dining", "Food / eating out", 0.35, 1.0), ("Groceries", "Groceries", 0.25, 0.18),
            ("Travel", "Travel / auto / metro", 0.15, 0.6), ("Shopping", "Shopping", 0.15, 0.06),
            ("Entertainment", "Movies / outings", 0.10, 0.08)]
HOLDINGS = ["bank", "fd", "gold", "pf", "mutual_funds", "cash", "trading"]


def profile_key(profile: dict) -> str:
    """Same answers -> same key (and the same lines), so a profile can be re-sent after a restart."""
    raw = json.dumps(profile, sort_keys=True, ensure_ascii=False, default=str)
    return "custom-" + hashlib.sha1(raw.encode("utf-8")).hexdigest()[:12]


def _month(s: str | None) -> date | None:
    return date(int(s[:4]), int(s[5:7]), 1) if s else None


def _rows(d: date, p: dict, rng: np.random.Generator, start: date) -> list[tuple]:
    rows: list[tuple] = []
    dim = 30.44
    for inc in p["incomes"]:
        cat, desc, timing = INCOME[inc["kind"]]
        desc = inc.get("label") or desc
        amt = float(inc["amount"])
        if amt <= 0:
            continue
        if timing == "daily":       # business sales land every day, more at weekends and festivals
            day = amt / dim * (1.2 if d.weekday() >= 5 else 0.92) * _festival_factor(d)
            rows.append((desc, cat, max(0.0, rng.normal(day, day * 0.25))))
        elif timing == "irregular":  # gig money: about two payments a month, of varying size
            if rng.random() < 2 / dim:
                rows.append((desc, cat, max(0.0, rng.normal(amt / 2, amt * 0.2))))
        elif d.day == int(inc.get("day") or 1):
            rows.append((desc, cat, amt))
    for b in p["bills"]:
        cat, desc, wobble = BILLS[b["kind"]]
        desc = b.get("label") or desc
        amt = float(b["amount"])
        if amt <= 0:
            continue
        if b["kind"] == "business_costs":   # stock is bought twice a week, not once a month
            if d.weekday() in (0, 3):
                rows.append((desc, cat, -max(0.0, rng.normal(amt / 8.7, amt / 8.7 * 0.2))))
        elif d.day == int(b.get("day") or 1):
            rows.append((desc, cat, -max(0.0, amt * (1 + rng.uniform(-wobble, wobble)))))
    monthly = float(p.get("everyday", 0))
    for cat, desc, share, per_day in EVERYDAY:
        each = monthly * share / dim / per_day
        boost = _festival_factor(d) if cat == "Shopping" else 1.0
        for _ in range(rng.poisson(per_day * boost)):
            rows.append((desc, cat, -each * rng.uniform(0.5, 1.5)))
    sip = p.get("sip") or {}
    if float(sip.get("amount") or 0) > 0 and d.day == int(sip.get("day") or 7):
        stop, restart = _month(sip.get("paused_from")), _month(sip.get("restarted"))
        paused = stop is not None and d >= stop and (restart is None or d < restart)
        if not paused:
            rows.append(("SIP instalment", "Mutual fund / SIP", -float(sip["amount"])))
    tr = p.get("trading") or {}
    sent = float(tr.get("monthly") or 0)
    since = _month(tr.get("since")) or start
    if sent > 0 and d >= since:
        size = max(1_000.0, round(sent / 2 / 500) * 500)
        if rng.random() < sent / size / dim:
            rows.append(("To trading account", "Trading app", -size * rng.uniform(0.6, 1.4)))
        back = sent * float(tr.get("got_back") or 0)
        if back > 0 and rng.random() < back / size / dim:
            rows.append(("From trading account", "Trading app", size * rng.uniform(0.6, 1.4)))
    return rows


def _frame(rows: list[dict]) -> pd.DataFrame:
    tx = pd.DataFrame(rows, columns=["date", "description", "category", "amount"])
    tx["amount"] = tx["amount"].round(2)
    return tx.sort_values("date", kind="stable").reset_index(drop=True)


@dataclass
class CustomAccount:
    persona: Persona
    tx: pd.DataFrame
    balance: pd.DataFrame
    age: int
    holdings: dict
    notes: dict


def build_account(profile: dict, key: str | None = None, days: int = HISTORY_DAYS,
                  end: date = END_DATE) -> CustomAccount:
    """Turn the answers into bank lines and a daily balance that ends at today's bank balance."""
    key = key or profile_key(profile)
    rng = np.random.default_rng(int(key.split("-")[1], 16) % 2**32)
    start = end - timedelta(days=days - 1)
    rows = []
    for i in range(days):
        d = start + timedelta(days=i)
        for desc, cat, amt in _rows(d, profile, rng, start):
            rows.append({"date": pd.Timestamp(d), "description": desc, "category": cat, "amount": float(amt)})
    tx = _frame(rows)

    holdings = {h: float((profile.get("holdings") or {}).get(h) or 0) for h in HOLDINGS}
    bank = holdings["bank"]
    out_month = -tx.loc[tx["amount"] < 0, "amount"].sum() / (days / 30.44)
    floor = max(2_000.0, 0.25 * out_month)

    def balances(t: pd.DataFrame) -> pd.DataFrame:
        return daily_balance(t, bank - float(t["amount"].sum()))

    # unexplained money: income that never shows up in the balance must have been saved elsewhere
    moved, bal = 0, balances(tx)
    if bal["balance"].min() < floor:
        income = tx.loc[tx["amount"] > 0, "amount"].sum() / (days / 30.44)
        lo, hi = 0, int(income // 500) + 1
        while lo < hi:                       # smallest monthly transfer (in ₹500 steps) that fixes it
            mid = (lo + hi) // 2
            if balances(_with_savings(tx, mid * 500, start, end))["balance"].min() >= floor:
                hi = mid
            else:
                lo = mid + 1
        moved = lo * 500
        tx = _with_savings(tx, moved, start, end)
        bal = balances(tx)

    kinds = {i["kind"] for i in profile["incomes"] if float(i["amount"]) > 0}
    mode = "business" if "business" in kinds else "household"
    names = {"salary": "Salary", "family": "Family money", "business": "Business", "freelance": "Freelance",
             "rent": "Rent income", "other": "Other income"}
    role = " + ".join(dict.fromkeys(names[i["kind"]] for i in profile["incomes"] if i["kind"] in kinds)) or "My own numbers"
    persona = Persona(key, profile.get("name") or "Me", role, profile.get("city") or "",
                      "Your own numbers. Every line here is built from your answers, not a bank statement.",
                      round(float(bal["balance"].iloc[0])), mode)

    tx["narration"] = tx["description"]
    tx["true_category"] = tx["category"]
    tx["ai_category"], tx["ai_source"] = tx["category"], "your answers"
    notes = {"moved_to_savings": moved, "monthly_in": round(_per_month(tx, tx["amount"] > 0)),
             "monthly_out": round(_per_month(tx, (tx["amount"] < 0) & (tx["category"] != SAVINGS)))}
    return CustomAccount(persona, tx, bal, int(profile.get("age") or 25), holdings, notes)


def _per_month(tx: pd.DataFrame, mask: pd.Series) -> float:
    span = max((tx["date"].max() - tx["date"].min()).days + 1, 1) / 30.44
    return float(tx.loc[mask, "amount"].abs().sum() / span)


def _with_savings(tx: pd.DataFrame, amount: float, start: date, end: date) -> pd.DataFrame:
    if amount <= 0:
        return tx
    days = pd.date_range(start, end, freq="D")
    extra = [{"date": d, "description": "Moved to savings / FD", "category": SAVINGS, "amount": -float(amount)}
             for d in days if d.day == 2]
    return _frame(tx[["date", "description", "category", "amount"]].to_dict("records") + extra)
