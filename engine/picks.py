"""Grow's picks: what to do with spare money and monthly savings, as fund categories with ranges.

Spare money moves into long-term investing step by step, without needing an STP:
  * a normal monthly SIP is paid from the bank (the "move");
  * three months of SIP money stays in the bank, above the emergency money; the rest sits in a
    liquid fund;
  * every 3 months the user tops the bank up from the liquid fund with one tap.
For the estimate this is the same as money leaving the liquid fund each month and entering the
fund, so that is what we simulate. (The three months in the bank earn a little less than the
liquid fund would; we ignore that small difference.)

Every rate is a 10th / 50th / 90th percentile of real N-year returns (future.return_ranges):
nothing is typed in. Categories only, never a specific scheme (SEBI adviser rules).
"""
from __future__ import annotations

import math

from engine.future import project
from engine.options import OPTIONS

CAUTIOUS_AGE = 50
STEADY_MONTHS = 5          # of the last 6 months with money left over
TOPUP_EVERY = 3            # months of SIP money kept in the bank between top-ups
MIN_MOVE = 500
EXAMPLE_SIP = 500
YEARS = 10
CASES = ("conservative", "moderate", "optimistic")


def monthly_move(spare: float, months: int) -> float:
    """Spare money spread over `months`, rounded down to ₹100."""
    return float(math.floor(spare / months / 100) * 100)


def step_value(spare: float, move: float, liquid_rate: float, fund_rate: float, years: int = YEARS) -> float:
    """Value after `years`: spare money waits in the liquid fund and `move` goes into the fund each month."""
    rl, rf = (1 + liquid_rate) ** (1 / 12) - 1, (1 + fund_rate) ** (1 / 12) - 1
    liquid, fund = spare, 0.0
    for _ in range(years * 12):
        step = min(move, liquid)
        liquid, fund = liquid - step, fund + step
        liquid, fund = liquid * (1 + rl), fund * (1 + rf)
    return liquid + fund


def lead_fund(age: int, mode: str, good_months: int) -> tuple[str, str]:
    """Which fund leads, and Grow's one-line reason."""
    if mode == "business":
        return "balanced", "Your shop's income goes up and down, so I go step by step into the steadier balanced fund."
    if age >= CAUTIOUS_AGE:
        return "balanced", f"At {age}, falls hurt more, so I go step by step into the steadier balanced fund."
    if good_months < STEADY_MONTHS:
        return "balanced", "Your savings swing from month to month, so I start with the steadier balanced fund."
    return "index", "You have time on your side, so the Nifty 50 index fund leads for long-term growth."


def _range(f) -> dict:
    return {k: round(f(c) / 100) * 100 for k, c in zip(("low", "mid", "high"), CASES)}


def grow_picks(*, age: int, mode: str, spare: float, sip_monthly: float, sip_reason: str, good_months: int,
               ranges: dict, months: int = 18, years: int = YEARS) -> dict:
    """`ranges` = {fund key: return_ranges(nav)}. Returns the step plan for spare money (or None) and the SIP."""
    lead, reason = lead_fund(age, mode, good_months)
    r = {k: ranges[k][years] for k in ranges}

    move = monthly_move(spare, months) if spare > 0 else 0.0
    step = None
    if move >= MIN_MOVE:
        keep = min(spare, move * TOPUP_EVERY)
        step = {"spare": spare, "move": move, "months": months, "topup": move * TOPUP_EVERY,
                "keep_in_bank": keep, "to_liquid": spare - keep, "fund": lead, "fund_name": OPTIONS[lead].name,
                "years": years,
                **_range(lambda c: step_value(spare, move, r["liquid"][c], r[lead][c], years)),
                "all_liquid": round(spare * (1 + r["liquid"]["moderate"]) ** years / 100) * 100}

    ok = sip_reason == "ok" and sip_monthly >= EXAMPLE_SIP
    amount = sip_monthly if ok else EXAMPLE_SIP
    sip = {"amount": amount, "source": "suggested" if ok else "example", "reason": sip_reason,
           "fund": lead, "fund_name": OPTIONS[lead].name, "years": years, "invested": amount * 12 * years,
           **_range(lambda c: project(amount, years, r[lead][c])[-1])}

    return {"lead": lead, "reason": reason, "step": step, "sip": sip,
            "total_monthly": (step["move"] if step else 0) + amount}
