"""Paytm SafeGrow — concept prototype (Paytm Build for India AI Hackathon, Investment & Finance).

Finds money that has sat idle in a savings account, keeps a personal safety
buffer forecast from the user's own spending, and offers to move only the
surplus into a liquid fund. Profiles use simulated transactions; no real money moves.
Run:  streamlit run app.py
"""
from __future__ import annotations

import altair as alt
import pandas as pd
import streamlit as st

from engine.data import PERSONAS, load_persona
from engine.forecast import (INSTANT_ACCESS_CAP, Assumptions, backtest,
                             backtest_summary, category_breakdown, make_plan)

NAVY, BLUE, LIGHT, GREEN, GREY = "#002E6E", "#00BAF2", "#E6F8FE", "#12A150", "#8A94A6"

st.set_page_config(page_title="Paytm SafeGrow", page_icon="💙", layout="centered")


# ------------------------------------------------------------------ helpers --
def inr(x: float) -> str:
    """Indian digit grouping: 1234567 -> ₹12,34,567"""
    neg, n = x < 0, int(round(abs(x)))
    s = str(n)
    if len(s) > 3:
        head, tail = s[:-3], s[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        s = ",".join(parts) + "," + tail
    return ("-₹" if neg else "₹") + s


def card(html: str, cls: str = "card") -> None:
    st.markdown(f'<div class="{cls}">{html}</div>', unsafe_allow_html=True)


@st.cache_data
def get_persona(key: str):
    return load_persona(key)


@st.cache_data
def get_backtest(key: str, a_tuple: tuple, mode: str):
    _, tx, _ = load_persona(key)
    a = Assumptions(*a_tuple)
    bt = backtest(tx, a, mode)
    return bt, backtest_summary(bt)


# -------------------------------------------------------------------- style --
st.markdown(f"""
<style>
  .stApp {{ background: #F2F5F9; }}
  .block-container {{ max-width: 480px; padding-top: 2.2rem; padding-bottom: 3rem; }}
  html, body, [class*="css"] {{ font-family: Inter, "Segoe UI", Roboto, sans-serif; }}
  .topbar {{ background: {BLUE}; color: white; border-radius: 18px 18px 0 0; padding: 14px 18px;
            display:flex; align-items:center; justify-content:space-between; }}
  .wordmark {{ font-weight: 800; font-size: 22px; letter-spacing: -0.5px; }}
  .wordmark .pay {{ color: {NAVY}; }} .wordmark .tm {{ color: white; }}
  .avatar {{ width:34px; height:34px; border-radius:50%; background:white; color:{NAVY};
            display:flex; align-items:center; justify-content:center; font-weight:700; }}
  .proto {{ background:{NAVY}; color:#cfe9ff; font-size:11px; text-align:center; padding:4px;
           border-radius:0 0 12px 12px; margin-bottom:14px; }}
  .card {{ background:white; border-radius:16px; padding:16px 18px; margin:10px 0;
          box-shadow:0 1px 3px rgba(0,46,110,.08); color:#1b2430; }}
  .hero {{ background:linear-gradient(135deg,{NAVY} 0%,#004A9F 100%); color:white; border-radius:16px;
          padding:18px; margin:10px 0; }}
  .hero .big {{ font-size:30px; font-weight:800; margin:4px 0; }}
  .muted {{ color:{GREY}; font-size:13px; }}
  .hero .muted {{ color:#b9d3f5; }}
  .tiles {{ display:grid; grid-template-columns:repeat(4,1fr); gap:6px; text-align:center; }}
  .tile {{ font-size:11px; color:#1b2430; }}
  .tile .ic {{ width:46px; height:46px; margin:0 auto 4px; border-radius:14px; background:{LIGHT};
              display:flex; align-items:center; justify-content:center; font-size:20px; }}
  .tile.new .ic {{ background:{BLUE}; color:white; }}
  .badge {{ background:#FF3B5C; color:white; font-size:9px; padding:1px 5px; border-radius:6px; }}
  .row {{ display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px dashed #e5eaf0; }}
  .row:last-child {{ border-bottom:none; }}
  .pill {{ display:inline-block; background:{LIGHT}; color:{NAVY}; border-radius:20px;
          padding:3px 10px; font-size:12px; margin:2px 4px 2px 0; }}
  .ok {{ color:{GREEN}; font-weight:700; }}
  div.stButton > button {{ width:100%; border-radius:24px; font-weight:700; border:none; padding:.6rem; }}
  div.stButton > button[kind="primary"] {{ background:{BLUE}; color:white; }}
  div.stButton > button[kind="secondary"] {{ background:white; color:{NAVY}; border:1px solid #cfd8e3; }}
  h3 {{ color:{NAVY}; }}
  [data-testid="stToolbar"], [data-testid="stDecoration"] {{ display:none; }}
  header[data-testid="stHeader"] {{ background: transparent; }}
</style>
""", unsafe_allow_html=True)

# ------------------------------------------------------------------ sidebar --
with st.sidebar:
    st.markdown("### User profile")
    key = st.radio("Persona", list(PERSONAS), format_func=lambda k: f"{PERSONAS[k].name} — {PERSONAS[k].role}")
    st.caption(PERSONAS[key].blurb)
    st.markdown("### Assumptions")
    months = st.slider("Months of spending to keep safe", 1.0, 6.0, 2.0, 0.5)
    infl = st.slider("Inflation (CPI) %", 2.0, 8.0, 4.0, 0.25,
                     help="Default 4% = RBI's medium-term CPI target. Not a forecast.")
    sav = st.slider("Savings account interest %", 2.0, 4.0, 2.7, 0.1)
    liq = st.slider("Liquid fund return % (assumed)", 4.0, 8.0, 6.5, 0.1,
                    help="Illustrative only. Mutual fund returns are not guaranteed.")
    st.caption("Profiles use simulated transactions. In production, bank data comes through "
               "RBI's Account Aggregator framework with the user's consent.")

a = Assumptions(months_cover=months, inflation=infl / 100, savings_rate=sav / 100, liquid_rate=liq / 100)
persona, tx, bal = get_persona(key)
plan = make_plan(tx, bal, a, mode=persona.mode)

ss = st.session_state
if ss.get("persona") != key:
    ss.persona, ss.step, ss.moved = key, "home", 0.0

# ------------------------------------------------------------------- header --
st.markdown(f"""
<div class="topbar"><div class="wordmark"><span class="pay">Pay</span><span class="tm">tm</span></div>
<div class="avatar">{persona.name[0]}</div></div>
<div class="proto">Concept prototype · Paytm Build for India AI Hackathon</div>
""", unsafe_allow_html=True)


# ---------------------------------------------------------------- screens ----
def screen_home():
    st.markdown(f"""
    <div class="card"><div class="tiles">
      <div class="tile"><div class="ic">⌗</div>Scan &amp; Pay</div>
      <div class="tile"><div class="ic">📱</div>To Mobile</div>
      <div class="tile"><div class="ic">🏦</div>To Bank</div>
      <div class="tile new"><div class="ic">🌱</div>SafeGrow <span class="badge">NEW</span></div>
    </div></div>
    """, unsafe_allow_html=True)
    card(f"""<b style="color:{NAVY};font-size:17px">Hi {persona.name}, is your savings account sleeping?</b>
    <p class="muted" style="margin:6px 0 0">SafeGrow checks how much money you really need to keep handy,
    and helps the rest grow — without touching your emergency money.</p>""")
    if st.button("Check my idle money · 10 sec", type="primary", width="stretch"):
        ss.step = "consent"
        st.rerun()
    card("""<span class="pill">🛡️ Keeps a safety buffer</span><span class="pill">⚡ Withdraw anytime</span>
    <span class="pill">🔒 Your consent, your data</span>""")


def screen_consent():
    card(f"""<b style="color:{NAVY};font-size:17px">Share bank statement for analysis</b>
    <p class="muted">Via RBI-regulated Account Aggregator · consent can be revoked anytime</p>
    <div class="row"><span>Data</span><b>Balance + 6 months transactions</b></div>
    <div class="row"><span>Purpose</span><b>Idle money check</b></div>
    <div class="row"><span>Access</span><b>One time, read-only</b></div>
    <div class="row"><span>Bank</span><b>Linked savings account</b></div>""")
    c1, c2 = st.columns(2)
    if c1.button("Cancel", type="secondary", width="stretch"):
        ss.step = "home"
        st.rerun()
    if c2.button("Approve", type="primary", width="stretch"):
        ss.step = "result"
        st.rerun()


def balance_chart():
    recent = bal[bal["date"] > bal["date"].max() - pd.Timedelta(days=180)]
    line = alt.Chart(recent).mark_area(line={"color": BLUE}, color=alt.Gradient(
        gradient="linear", stops=[alt.GradientStop(color="white", offset=0),
                                  alt.GradientStop(color=LIGHT, offset=1)], x1=1, x2=1, y1=1, y2=0)
    ).encode(x=alt.X("date:T", title=None, axis=alt.Axis(format="%b", grid=False)),
             y=alt.Y("balance:Q", title=None, axis=alt.Axis(format="~s")),
             tooltip=[alt.Tooltip("date:T"), alt.Tooltip("balance:Q", format=",.0f")])
    rules = pd.DataFrame({"y": [plan.buffer, plan.idle_floor],
                          "label": ["Safety buffer", "Untouched for 60+ days"]})
    r = alt.Chart(rules).mark_rule(strokeDash=[5, 4], strokeWidth=2).encode(
        y="y:Q", color=alt.Color("label:N", scale=alt.Scale(range=[NAVY, GREEN]),
                                 legend=alt.Legend(orient="bottom", title=None)))
    return (line + r).properties(height=200)


def screen_result():
    if plan.safe_to_move <= 0:
        card(f"""<b style="color:{NAVY}">You're already lean — nice.</b>
        <p class="muted">Your balance ({inr(plan.current_balance)}) is close to the safety buffer we'd keep
        ({inr(plan.buffer)}), so there's nothing idle to move right now.</p>""")
        return
    st.markdown(f"""<div class="hero"><div class="muted">Untouched for {a.idle_days}+ days</div>
    <div class="big">{inr(plan.idle_floor)}</div>
    <div>sat in your savings account. After savings interest, inflation ate about
    <b>{inr(plan.idle_cost_so_far)}</b> of its value in those {a.idle_days} days.</div></div>""",
                unsafe_allow_html=True)

    other = max(plan.current_balance - plan.buffer - plan.safe_to_move, 0)
    card(f"""<b style="color:{NAVY}">Your balance, split safely</b>
    <div class="row"><span>Bank balance today</span><b>{inr(plan.current_balance)}</b></div>
    <div class="row"><span>🛡️ Keep in bank (safety buffer)</span><b>{inr(plan.buffer)}</b></div>
    <div class="row"><span>🔄 Recently used money, left alone</span><b>{inr(other)}</b></div>
    <div class="row"><span>🌱 Safe to grow</span><b class="ok">{inr(plan.safe_to_move)}</b></div>""")

    bar = pd.DataFrame({"part": ["Safety buffer", "Left alone", "Safe to grow"],
                        "amt": [min(plan.buffer, plan.current_balance), other, plan.safe_to_move],
                        "o": [0, 1, 2]})
    st.altair_chart(alt.Chart(bar).mark_bar(height=22, cornerRadius=4).encode(
        x=alt.X("sum(amt):Q", stack="normalize", axis=None),
        color=alt.Color("part:N", sort=["Safety buffer", "Left alone", "Safe to grow"],
                        scale=alt.Scale(range=[NAVY, "#C9D3E0", GREEN]),
                        legend=alt.Legend(orient="bottom", title=None)),
        order="o:Q", tooltip=["part", alt.Tooltip("amt:Q", format=",.0f")]).properties(height=60),
        width="stretch")

    with st.expander("Why keep " + inr(plan.buffer) + "?"):
        if persona.mode == "business":
            why = (f"Your stock and costs are mostly paid from daily sales. We checked a bad month where "
                   f"sales fall {int(a.sales_drop*100)}%: you'd be short about <b>{inr(plan.monthly_spend_forecast)}"
                   f"/month</b>. We keep {a.months_cover:g} months of that")
        else:
            why = (f"You spend about <b>{inr(plan.monthly_spend_forecast)}/month</b> (recent months count more). "
                   f"We keep {a.months_cover:g} months of that so you're covered even if income stops")
        st.markdown(f"""{why}, plus a cushion of <b>{inr(plan.buffer - a.months_cover*plan.monthly_spend_forecast)}</b>
        because your monthly spending swings by about ±{inr(plan.monthly_spend_std)}.
        <br><br>We only suggest money that is <b>above the buffer</b> and has <b>not been touched for
        {a.idle_days} days</b> — so money you're about to use stays put.""", unsafe_allow_html=True)
        cats = category_breakdown(tx, bal["date"].max())
        st.altair_chart(alt.Chart(cats.head(6)).mark_bar(color=BLUE, cornerRadius=3).encode(
            y=alt.Y("category:N", sort="-x", title=None, axis=alt.Axis(labelOverlap=False)),
            x=alt.X("per_month:Q", title="₹ per month (last 90 days)"),
            tooltip=["category", alt.Tooltip("per_month:Q", format=",.0f")]).properties(height=30 * min(len(cats), 6)),
            width="stretch")

    st.markdown("**Last 6 months of your balance**")
    st.altair_chart(balance_chart(), width="stretch")

    amt = st.slider("How much do you want to grow?", 500, int(plan.safe_to_move),
                    int(plan.safe_to_move), 500, format="₹%d")
    instant = min(INSTANT_ACCESS_CAP, 0.9 * amt)
    card(f"""<div class="row"><span>Goes into</span><b>Liquid mutual fund</b></div>
    <div class="row"><span>Extra vs savings a/c (1 yr, assumed)</span><b class="ok">+{inr(amt*(a.liquid_rate-a.savings_rate))}</b></div>
    <div class="row"><span>⚡ Instant withdrawal</span><b>up to {inr(instant)}/day</b></div>
    <div class="row"><span>Rest of it</span><b>next working day</b></div>
    <p class="muted" style="margin:8px 0 0">Liquid funds invest in very short-term debt; low risk, not zero risk.
    Returns are not guaranteed and are taxed at your slab rate.</p>""")
    if st.button(f"Grow {inr(amt)} with SafeGrow", type="primary", width="stretch"):
        ss.moved, ss.step = float(amt), "done"
        st.rerun()


def screen_done():
    amt = ss.moved
    st.markdown(f"""<div class="hero" style="text-align:center"><div style="font-size:42px">🌱</div>
    <div class="big">{inr(amt)} is now growing</div>
    <div class="muted">Withdraw anytime from SafeGrow</div></div>""", unsafe_allow_html=True)
    card(f"""<div class="row"><span>🛡️ Still in your bank</span><b>{inr(plan.current_balance-amt)}</b></div>
    <div class="row"><span>⚡ Need it back? Instantly</span><b>up to {inr(min(INSTANT_ACCESS_CAP, .9*amt))}/day</b></div>
    <div class="row"><span>Est. extra in 1 year</span><b class="ok">+{inr(amt*(a.liquid_rate-a.savings_rate))}</b></div>
    <div class="row"><span>Next check</span><b>Monthly, after salary / sales</b></div>""")
    if st.button("Back to home", type="secondary", width="stretch"):
        ss.step = "home"
        st.rerun()


{"home": screen_home, "consent": screen_consent, "result": screen_result, "done": screen_done}[ss.step]()

# ------------------------------------------------------------ model check ----
st.markdown("---")
with st.expander("🔬 For judges: does the safety buffer actually work?"):
    a1 = Assumptions(**{**a.__dict__})
    bt, summ = get_backtest(key, tuple(a1.__dict__.values()), persona.mode)
    target = "spending" if persona.mode == "household" else "net cash drain (spend − sales)"
    st.markdown(f"Walk-forward test on {len(bt)} start dates over the previous ~10 months. At each date we "
                f"size a **1-month** buffer using only the past 180 days, then compare it with the actual "
                f"{target} in the next 30 days.")
    st.dataframe(summ.rename(columns={"months_fully_covered_%": "Covered %",
                                      "avg_shortfall_₹": "Avg short ₹",
                                      "avg_extra_kept_₹": "Avg extra ₹"}),
                 hide_index=True, width="stretch")
    long = bt.melt("origin", ["actual", "safegrow", "last_month"], "series", "amount")
    long["series"] = long["series"].map({"actual": "Actual next 30 days", "safegrow": "SafeGrow buffer",
                                         "last_month": "Baseline: last month"})
    st.altair_chart(alt.Chart(long).mark_line(strokeWidth=2).encode(
        x=alt.X("origin:T", title=None), y=alt.Y("amount:Q", title="₹", axis=alt.Axis(format="~s")),
        color=alt.Color("series:N", scale=alt.Scale(
            domain=["Actual next 30 days", "SafeGrow buffer", "Baseline: last month"],
            range=[GREY, BLUE, "#FF8A00"]),
            legend=alt.Legend(orient="bottom", title=None, columns=2))).properties(height=220),
        width="stretch")
    st.caption("Note: these results use simulated transactions, so they are likely optimistic. "
               "The pilot re-runs this test on real, consented Account Aggregator data.")
