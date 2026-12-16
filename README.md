# Paytm SafeGrow

**Move idle savings into investments without touching your emergency money.**

Concept prototype for the **Paytm Build for India AI Hackathon (Mumbai)**, theme: Investment & Finance.

## The problem

Many Indians keep money they aren't using in a savings account earning about 2.5–3%, often below inflation. They hold back from investing mainly because of two worries:

1. *"What if I need it in an emergency?"*
2. *"I don't know how much I can safely invest."*

## What SafeGrow does

1. **Reads the user's bank history with consent.** In production this happens through RBI's Account Aggregator framework. The prototype uses simulated transactions.
2. **Forecasts the user's monthly cash need** from their own spending. Recent months count more.
3. **Sizes a personal safety buffer** of N months of need plus a margin for how much spending varies. This money stays in the bank.
4. **Finds idle money:** the lowest balance over the last 60 days, i.e. money that sat untouched the whole time.
5. **Suggests moving only what is both above the buffer and idle** into a liquid mutual fund, with one tap.
6. **Makes withdrawal clear upfront.** SEBI's Instant Access Facility allows the lower of ₹50,000 or 90% of the holding per day; the rest arrives the next working day.

```
safe_to_grow = min( idle_floor_60d , balance − buffer )      (rounded down to ₹500)
buffer       = months × monthly_need + z · σ_monthly · √months
```

**Two modes**

| Mode | Who | Monthly need |
|---|---|---|
| Household | students, salaried | monthly spending (classic emergency fund) |
| Business | Soundbox merchants | spending that daily sales would *not* cover in a bad month (sales −30%) |

## Why Paytm

- UPI history and linked bank accounts are already in the Paytm app.
- The Soundbox merchant network gives a merchant version that consumer investing apps can't build.
- Paytm Money can offer the liquid fund, so the whole journey happens in one app.

## Does the buffer work? (walk-forward backtest)

At 61 start dates over ~10 months we size a **1-month** buffer using only the past 180 days, then check it against what actually happened in the next 30 days.

| Profile | Method | Months fully covered | Avg shortfall | Avg extra kept |
|---|---|---|---|---|
| Student | **SafeGrow** | **88.5%** | ₹423 | ₹4,987 |
| | Last month's spend | 60.7% | ₹1,559 | ₹2,045 |
| | 6-month average | 68.9% | ₹1,090 | ₹1,240 |
| Salaried | **SafeGrow** | **93.4%** | ₹156 | ₹8,425 |
| | Last month's spend | 57.4% | ₹2,858 | ₹3,482 |
| | 6-month average | 60.7% | ₹1,882 | ₹2,279 |
| Kirana owner | **SafeGrow** | **100%** | ₹0 | ₹48,147 |
| | Last month's net drain | 62.3% | ₹2,356 | ₹2,293 |
| | 6-month average | 57.4% | ₹2,558 | ₹2 |

**Trade-off:** SafeGrow covers far more months than the naive rules, but it keeps more money in the bank to do so. For the merchant, the 30% sales-drop stress test is conservative (100% covered, about ₹48k extra kept). The pilot should tune it on real data.

**Limitations:** the transactions are simulated and were written by the same team that built the model, so these results are optimistic. Real users have job losses, medical bills and one-off shocks the simulation doesn't contain. The pilot re-runs this test on real, consented Account Aggregator data.

## Regulatory route

- **Data:** Account Aggregator consent (read-only, time-bound, revocable).
- **Product:** SafeGrow suggests a *category* (liquid fund for surplus cash) and an *amount* based on the user's own cash flow. It doesn't recommend specific stocks or funds per person, which would fall under SEBI's Investment Adviser rules. The distribution route goes through Paytm Money; legal review is needed before launch.
- **Disclosure:** returns aren't guaranteed, liquid funds carry low but non-zero risk, and gains are taxed at the user's slab rate.

## First pilot (30–60 days)

- **Who:** 5,000 Paytm UPI users with a linked bank account and a balance above ₹50k, plus 500 Soundbox merchants.
- **Kill / keep metric:** % of users shown the card who move money (target ≥ 8%), and % still invested after 60 days without a full withdrawal (target ≥ 70%).
- **Safety metric:** % of users whose bank balance falls below the buffer within 30 days (target < 5%).

## Run it

```bash
pip install -r requirements.txt
streamlit run app.py
pytest -q
```

Use the sidebar to switch between the three profiles (student, salaried, kirana owner) and adjust the assumptions.

## Project structure

```
app.py               Streamlit app (Paytm-style mobile UI)
engine/data.py       simulated bank + UPI transactions for 3 profiles
engine/forecast.py   spending forecast, safety buffer, idle money, backtest
tests/               invariants + backtest checks
```

## Assumptions (adjustable in the app)

Savings rate 2.7%, liquid fund return 6.5% (illustrative, not guaranteed), inflation 4% (RBI's medium-term CPI target, not a forecast).
