"""Simulated bank + UPI transaction data for three user profiles.

All data here is simulated. In a real pilot this would come from the user's
bank statement via the RBI Account Aggregator (AA) framework, with consent.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta

import numpy as np
import pandas as pd

END_DATE = date(2026, 12, 16)
HISTORY_DAYS = 540  # 18 months: last 180 shown in the app, the rest used for backtesting

# Diwali dates drive the festival spike for the shop owner
FESTIVALS = [date(2025, 10, 20), date(2026, 11, 8)]


@dataclass(frozen=True)
class Persona:
    key: str
    name: str
    role: str
    city: str
    blurb: str
    opening_balance: float
    mode: str = "household"  # household | business


PERSONAS = {
    "student": Persona(
        "student", "Riya", "College student", "Dehradun",
        "Gets ₹12,000 a month from home; still holding most of her summer internship stipend.",
        48_000,
    ),
    "salaried": Persona(
        "salaried", "Arjun", "First job, software", "Noida",
        "Salary lands on the 1st. Pays rent, sends money home, and the rest piles up in savings.",
        95_000,
    ),
    "shop": Persona(
        "shop", "Sunita", "Kirana store owner", "Haldwani",
        "Daily UPI collections on her Soundbox; buys stock twice a week; big festival season.",
        1_60_000, "business",
    ),
    "trader": Persona(
        "trader", "Rohan", "24, sales job, trades F&O", "Pune",
        "Started a ₹5,000 SIP, stopped it when the market fell in March 2026, "
        "and moves money to a trading app to 'win it back'.",
        60_000,
    ),
}

# Rohan's SIP: ₹5,000 on the 7th. He stopped it after the Jan–Mar 2026 market fall
# (a real 15% fall in the Nifty 50 fund's NAV) and restarted only once prices had recovered.
TRADER_SIP = 5_000
TRADER_SIP_STOP = date(2026, 3, 1)      # no instalments from March ...
TRADER_SIP_RESTART = date(2026, 11, 1)  # ... until November 2026
TRADER_TRADING_FROM = date(2025, 9, 1)


def _festival_factor(d: date, before: int = 25, after: int = 3) -> float:
    """1.0 normally; up to ~1.6 in the weeks leading up to Diwali."""
    for f in FESTIVALS:
        delta = (f - d).days
        if -after <= delta <= before:
            return 1.6 - 0.6 * max(delta, 0) / before
    return 1.0


def _rows_student(d: date, rng: np.random.Generator) -> list[tuple]:
    rows = []
    if d.day == 1:
        rows.append(("Money from Papa", "Family transfer", 12_000))
    if d.day == 4:
        rows.append(("Jio recharge", "Bills & recharge", -299))
    if d.day == 12:
        rows.append(("Spotify", "Subscriptions", -119))
    # food / chai / canteen most days
    for _ in range(rng.poisson(1.3)):
        rows.append(("Canteen / food", "Food", -float(rng.integers(40, 260))))
    if rng.random() < 0.18:
        rows.append(("Auto / bus", "Travel", -float(rng.integers(30, 150))))
    if rng.random() < 0.05:
        rows.append(("Myntra / shopping", "Shopping", -float(rng.integers(500, 2_200))))
    if d.month in (1, 7) and d.day == 18:
        rows.append(("Books & semester supplies", "Education", -float(rng.integers(3_500, 6_500))))
    if rng.random() < 0.04:
        rows.append(("Movie / outing", "Entertainment", -float(rng.integers(250, 900))))
    return rows


def _rows_salaried(d: date, rng: np.random.Generator) -> list[tuple]:
    rows = []
    if d.day == 1:
        rows.append(("Salary credit", "Salary", 58_000))
    if d.day == 3:
        rows.append(("Rent to landlord", "Rent", -16_000))
    if d.day == 5:
        rows.append(("Money to Maa", "Family transfer", -8_000))
    if d.day == 10:
        rows.append(("Electricity bill", "Bills & recharge", -float(rng.integers(900, 2_300))))
    if d.day == 14:
        rows.append(("Airtel postpaid", "Bills & recharge", -499))
    if d.day == 20:
        rows.append(("OTT subscriptions", "Subscriptions", -349))
    if d.weekday() == 6:
        rows.append(("Groceries (Blinkit)", "Groceries", -float(rng.integers(1_100, 2_400))))
    for _ in range(rng.poisson(0.6)):
        rows.append(("Food delivery", "Food", -float(rng.integers(220, 650))))
    if d.weekday() < 5 and rng.random() < 0.7:
        rows.append(("Metro / cab", "Travel", -float(rng.integers(40, 260))))
    if rng.random() < 0.06 * _festival_factor(d):
        rows.append(("Shopping", "Shopping", -float(rng.integers(900, 4_500))))
    if rng.random() < 0.05:
        rows.append(("Weekend outing", "Entertainment", -float(rng.integers(500, 2_000))))
    if d == date(2026, 9, 14):
        rows.append(("Flight home", "Travel", -7_800))
    return rows


def _rows_shop(d: date, rng: np.random.Generator) -> list[tuple]:
    rows = []
    ff = _festival_factor(d)
    weekend = 1.25 if d.weekday() >= 5 else 1.0
    collections = rng.normal(3_750, 900) * weekend * ff
    rows.append(("Soundbox UPI collections", "Shop sales", float(max(collections, 800))))
    if d.weekday() in (0, 3):  # stock purchase Mon & Thu
        stock = rng.normal(9_400, 1_800) * (1.35 if ff > 1.0 else 1.0)
        rows.append(("Wholesaler – stock", "Stock purchase", -float(max(stock, 3_000))))
    if d.day == 1:
        rows.append(("Shop rent", "Rent", -6_000))
        rows.append(("Helper salary", "Wages", -9_000))
        rows.append(("Home expenses", "Family transfer", -15_000))
    if d.day == 9:
        rows.append(("Electricity bill", "Bills & recharge", -float(rng.integers(1_700, 3_100))))
    if rng.random() < 0.02:
        rows.append(("Fridge repair / misc", "Shop maintenance", -float(rng.integers(1_500, 6_000))))
    return rows


def _rows_trader(d: date, rng: np.random.Generator) -> list[tuple]:
    rows = []
    if d.day == 1:
        rows.append(("Salary credit", "Salary", 52_000))
    if d.day == 3:
        rows.append(("Rent to landlord", "Rent", -14_000))
    if d.day == 5:
        rows.append(("Money to Maa", "Family transfer", -5_000))
    if d.day == 7 and not (TRADER_SIP_STOP <= d < TRADER_SIP_RESTART):
        rows.append(("SIP instalment", "Mutual fund / SIP", -TRADER_SIP))
    if d.day == 10:
        rows.append(("Electricity bill", "Bills & recharge", -float(rng.integers(600, 1_500))))
    if d.day == 14:
        rows.append(("Jio postpaid", "Bills & recharge", -399))
    if d.day == 20:
        rows.append(("OTT subscriptions", "Subscriptions", -199))
    if d.weekday() == 5:
        rows.append(("Groceries", "Groceries", -float(rng.integers(800, 1_800))))
    for _ in range(rng.poisson(0.7)):
        rows.append(("Food delivery", "Food", -float(rng.integers(200, 550))))
    if d.weekday() < 5 and rng.random() < 0.6:
        rows.append(("Metro / cab", "Travel", -float(rng.integers(40, 220))))
    if rng.random() < 0.04:
        rows.append(("Shopping", "Shopping", -float(rng.integers(700, 3_000))))
    if rng.random() < 0.04:
        rows.append(("Weekend outing", "Entertainment", -float(rng.integers(400, 1_500))))
    if d >= TRADER_TRADING_FROM:
        chasing = d >= TRADER_SIP_STOP     # after the fall he trades more to "win it back"
        if rng.random() < (0.05 if chasing else 0.04):
            amt = float(rng.integers(8, 23 if chasing else 19)) * 500
            rows.append(("To trading account", "Trading app", -amt))
        if rng.random() < 0.025:
            rows.append(("From trading account", "Trading app", float(rng.integers(4, 15)) * 500))
    return rows


_GENERATORS = {"student": _rows_student, "salaried": _rows_salaried, "shop": _rows_shop,
               "trader": _rows_trader}
_SEEDS = {"student": 11, "salaried": 22, "shop": 33, "trader": 44}


def generate_transactions(key: str, days: int = HISTORY_DAYS, end: date = END_DATE) -> pd.DataFrame:
    """Return all transactions (amount > 0 = money in, < 0 = money out)."""
    rng = np.random.default_rng(_SEEDS[key])
    gen = _GENERATORS[key]
    start = end - timedelta(days=days - 1)
    rows = []
    for i in range(days):
        d = start + timedelta(days=i)
        for desc, cat, amt in gen(d, rng):
            rows.append({"date": pd.Timestamp(d), "description": desc, "category": cat,
                         "amount": round(float(amt), 2)})
    return pd.DataFrame(rows).sort_values("date", kind="stable").reset_index(drop=True)


def daily_balance(txns: pd.DataFrame, opening_balance: float) -> pd.DataFrame:
    """End-of-day balance for every calendar day in the transaction range."""
    net = txns.groupby("date")["amount"].sum()
    idx = pd.date_range(txns["date"].min(), txns["date"].max(), freq="D")
    net = net.reindex(idx, fill_value=0.0)
    bal = opening_balance + net.cumsum()
    return pd.DataFrame({"date": idx, "balance": bal.values})


def load_persona(key: str) -> tuple[Persona, pd.DataFrame, pd.DataFrame]:
    p = PERSONAS[key]
    tx = generate_transactions(key)
    return p, tx, daily_balance(tx, p.opening_balance)
