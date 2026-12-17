# Paytm SafeGrow

**Let idle savings grow, without touching your emergency money. Then invest a little every month, sized from what you actually save.**

Concept prototype for the **Paytm Build for India AI Hackathon (Mumbai)**, theme: Investment & Finance.

## The problem

Many Indians keep money they aren't using in a savings account earning about 2.5–3%, often below inflation. They hold back from investing mainly because of three worries:

1. *"What if I need it in an emergency?"*
2. *"I don't know how much I can safely invest."*
3. *"Investing apps are full of jargon; I don't know what to pick."*

## What SafeGrow does: three pockets

| Pocket | Money | Where it goes |
|---|---|---|
| 🛡️ **Emergency money** | N months of the user's own spending + a margin for how much it varies | Stays in the bank |
| 🌱 **Spare money** | Money above that, untouched for 60 days | Liquid fund (up to ₹50,000 back instantly) |
| 📈 **Monthly investing** | A share of the *typical* monthly surplus | Index / balanced / gold fund SIP, chosen by a 2-question check |

1. **Reads bank history with consent.** In production via RBI's Account Aggregator framework; the prototype uses simulated transactions.
2. **Forecasts the monthly cash need** from the user's own spending (recent months count more).
3. **Sizes the emergency money:** `buffer = months × need + z · σ · √months`.
4. **Finds idle money:** the lowest balance in the last 60 days. `safe_to_grow = min(idle_floor, balance − buffer)`, rounded down to ₹500.
5. **Sizes a monthly SIP** from the last 6 complete calendar months: emergency money must be in place, money must be left over in ≥4 of 6 months, then invest **half of the median surplus** (30% for businesses, whose income swings more). The median ignores one-offs like a flight or semester fees.
6. **Shows options honestly, in rupees, from real fund history:** "₹1,000/month for 5 years would be worth ₹X today", best and worst year, biggest fall and how long it took to recover, and *how often investors lost money* by how long they stayed (1/3/5/7 years).

**Two modes**

| Mode | Who | Monthly need |
|---|---|---|
| Household | students, salaried | monthly spending (classic emergency fund) |
| Business | Soundbox merchants | spending that daily sales would *not* cover in a bad month (sales −30%) |

## Investment options

| Option | Category | Example fund used for past data (AMFI scheme code) |
|---|---|---|
| Liquid fund | Debt: Liquid | HDFC Liquid Fund, Regular Growth (100868) |
| Nifty 50 index fund | Equity: Index | UTI Nifty 50 Index Fund, Regular Growth (100822) |
| Balanced fund | Hybrid: Balanced Advantage | ICICI Pru Balanced Advantage, Regular Growth (104685) |
| Gold fund | FoF: Gold ETF | HDFC Gold ETF Fund of Fund, Regular Growth (115934) |

- **Real data, no typed-in numbers.** Daily NAV history published by AMFI, fetched via mfapi.in by `scripts/fetch_nav.py` into `data/nav/`. Every figure on screen is computed in `engine/options.py`.
- **Data cleaning:** the raw liquid-fund series jumps ×100 on 2015-08-30 (a face-value change, not a return). `adjust_face_value` detects and undoes such jumps, and a test guards it.
- **Category, not a stock pick.** SafeGrow suggests a *category* and an *amount* from the user's cash flow. Individual stocks are only an "Explore in Paytm Money" link, with no recommendations.
- **The 2-question check** (when will you need it? what would you do after a 30% fall?) picks the "best fit": under 3 years → liquid; 3–5 years or "would sell in a fall" → balanced; 5+ years and calm → Nifty 50 index.

## Does the emergency money work? (walk-forward backtest)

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

**Trade-off:** SafeGrow covers far more months than the naive rules, but keeps more money in the bank to do so. For the merchant the 30% sales-drop stress test is conservative (100% covered, about ₹48k extra kept); the pilot should tune it on real data.

## Limitations (stated in the app too)

- Bank transactions are simulated by the same team that built the model, so the backtest is optimistic. Real users have job losses, medical bills and shocks the simulation doesn't contain.
- One example fund stands in for each category; other funds in the category will differ. Past returns don't guarantee future returns. Liquid-fund returns follow RBI's repo rate.
- Tax text reflects equity-fund rules after Budget 2024 (12.5% LTCG above ₹1.25 lakh; 20% STCG). Verify all tax wording before launch; gold-fund tax is deliberately left generic.

## Regulatory route

- **Data:** Account Aggregator consent (read-only, time-bound, revocable).
- **Product:** suggests a fund *category* and an *amount* from the user's own cash flow; does not recommend specific schemes or stocks per person, which would fall under SEBI's Investment Adviser rules. Distribution via Paytm Money; legal review needed before launch.
- **Disclosure:** returns aren't guaranteed; liquid funds carry low but non-zero risk; past performance is shown with its source and dates.

## First pilot (30–60 days)

- **Who:** 5,000 Paytm UPI users with a linked bank account and balance above ₹50k, plus 500 Soundbox merchants.
- **Kill / keep:** % shown the plan who move money (target ≥ 8%); % still invested after 60 days without a full withdrawal (target ≥ 70%); % who start a SIP and are still running it after 3 instalments.
- **Safety:** % whose bank balance falls below the emergency amount within 30 days (target < 5%).
- **A/B test:** one recommended option vs. the full list of four, to check that more choice doesn't lower uptake.

## Run it

Needs Python 3.11+ and Node 20+.

```bash
# 1. backend
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt   # app + test tools

# 2. frontend (build once)
cd web
npm install
npm run build
cd ..

# 3. run: the API also serves the built app
uvicorn api.main:app --port 8000
# open http://localhost:8000
```

For frontend development with hot reload, run `uvicorn api.main:app --port 8000` and, in `web/`, `npm run dev` (Vite proxies `/api` to port 8000).

Tests: `pytest -q`. To refresh fund history: `python scripts/fetch_nav.py`.

**Or with Docker** (same image as production):

```bash
docker build -t safegrow .
docker run -p 10000:10000 safegrow
# open http://localhost:10000
```

## Deploy (Render)

`render.yaml` defines one free web service that builds the `Dockerfile` (React build stage + FastAPI runtime) in the Singapore region, with a health check at `/api/health`. Every push to `main` redeploys.

1. Open https://dashboard.render.com/blueprint/new?repo=https://github.com/yathboss/paytm-safegrow
2. Sign in, connect GitHub if asked, and click **Apply**.

Free services sleep after 15 minutes without visitors and take about a minute to wake. Open the site a few minutes before a demo.

## How to use the demo

On a laptop the app shows a phone mockup on the right and a demo panel on the left. On a phone it runs full-screen, with the demo panel below it. The same steps appear in the app under **"How to use this demo"**.

1. **Pick a person** in the demo panel: Riya (student), Arjun (salaried) or Sunita (kirana owner). Each has different money habits, so the plan changes.
2. **Tap "Check my money"** on the phone, then **"Yes, allow"** to let SafeGrow read the simulated bank history.
3. **Read the money plan:** three pockets. Emergency money stays in the bank, spare money can grow, and a monthly amount can be invested.
4. **Grow the spare money:** tap "Grow my spare money", pick an amount, and see what it could earn and what a liquid fund actually did in the past.
5. **Try monthly investing:** tap "See where to invest", answer 2 quick questions, then open any option to see its real past ups and downs.
6. **Change the assumptions** with the sliders in the demo panel. Every number on the phone updates straight away.
7. **Open "How we tested it"** for the backtest, the SIP calculation and where the fund data comes from.

Switching person starts the journey again. Bank data is simulated and no real money moves.

**Suggested 3-minute pitch path:** Arjun → Check my money → plan → Grow spare money → back → See where to invest → "Not for 5+ years" + "Wait for it to come back" → Nifty 50 index fund (scroll to "Staying longer lowers the chance of a loss") → switch to Sunita to show business mode → "How we tested it".

## Project structure

```
api/main.py          FastAPI: /api/health, /api/personas, /api/plan, /api/options, /api/backtest; serves web/dist
Dockerfile           2-stage build: Node builds web/, Python runs the API
render.yaml          Render Blueprint (free web service, Singapore)
engine/data.py       simulated bank + UPI transactions for 3 profiles
engine/forecast.py   spending forecast, emergency money, idle money, SIP sizing, backtest
engine/options.py    investment options + analytics on real NAV history
data/nav/*.csv       AMFI NAV history (via mfapi.in) for the 4 example funds
scripts/fetch_nav.py re-downloads the NAV history
web/                 React + Vite + Tailwind app (phone-style UI)
tests/               engine invariants, analytics, SIP rule, API
```

## Assumptions (adjustable in the demo panel)

Savings rate 2.7%, liquid fund return 6.5% for the forward-looking estimate (illustrative, not guaranteed), inflation 4% (RBI's medium-term CPI target, not a forecast). Past-performance figures are not assumptions: they're computed from the NAV files.
