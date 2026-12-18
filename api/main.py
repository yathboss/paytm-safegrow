"""SafeGrow HTTP API: a thin JSON layer over the engine, plus the built web UI.

Run:  uvicorn api.main:app --port 8000      (serves web/dist at / once it is built)
"""
from __future__ import annotations

from dataclasses import asdict
from functools import lru_cache
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

import json

from engine.categorise import best_method, direction_of, label
from engine.data import PERSONAS, load_persona
from engine.forecast import (INSTANT_ACCESS_CAP, INSTANT_ACCESS_SHARE, Assumptions,
                             backtest, backtest_summary, make_plan, suggest_sip)
from engine.narration import add_narrations
from engine.options import OPTIONS, load_nav, option_report
from engine.future import AGES, habits, return_ranges
from engine.twin import calm_twin, spending_only

app = FastAPI(title="SafeGrow API", version="0.3.0")
RESULTS = Path(__file__).resolve().parent.parent / "data" / "eval" / "results.json"


class PlanRequest(BaseModel):
    persona: str
    months_cover: float = Field(2.0, ge=1, le=6)
    inflation: float = Field(0.04, ge=0, le=0.15)
    savings_rate: float = Field(0.027, ge=0, le=0.10)
    liquid_rate: float = Field(0.065, ge=0, le=0.15)


@lru_cache(maxsize=None)
def _persona(key: str):
    """Persona with bank-style lines and the transaction reader's categories.
    The engine only ever uses `ai_category`; `category` (the simulator's label) is for grading."""
    p, tx, bal = load_persona(key)
    tx = add_narrations(key, tx)
    lab = label(tx["narration"], tx["amount"].map(direction_of))
    tx["ai_category"], tx["ai_source"] = lab["category"], lab["source"]
    return p, tx, bal


def category_breakdown(tx: pd.DataFrame, as_of: pd.Timestamp, days: int = 90) -> pd.DataFrame:
    """Monthly spend per category over the last 90 days, from the AI's categories."""
    m = (tx["amount"] < 0) & (tx["date"] > as_of - pd.Timedelta(days=days))
    g = (-tx.loc[m].groupby("ai_category")["amount"].sum() / (days / 30)).sort_values(ascending=False)
    return g.rename("per_month").reset_index().rename(columns={"ai_category": "category"})


def _resolve(req: PlanRequest):
    if req.persona not in PERSONAS:
        raise HTTPException(404, f"Unknown persona '{req.persona}'")
    p, tx, bal = _persona(req.persona)
    a = Assumptions(months_cover=req.months_cover, inflation=req.inflation,
                    savings_rate=req.savings_rate, liquid_rate=req.liquid_rate)
    return p, tx, bal, a


@app.get("/api/health")
def health():
    """Used by the hosting platform to check the service is up."""
    return {"status": "ok"}


@app.get("/api/personas")
def personas():
    return [asdict(p) for p in PERSONAS.values()]


@app.post("/api/plan")
def plan(req: PlanRequest):
    p, tx, bal, a = _resolve(req)
    spend = spending_only(tx)           # a SIP or a trading transfer is not spending
    pl = make_plan(spend, bal, a, mode=p.mode)
    sip = suggest_sip(spend, bal, a, mode=p.mode)
    recent = bal[bal["date"] > bal["date"].max() - pd.Timedelta(days=180)]
    cats = category_breakdown(spend, bal["date"].max()).head(6)
    return {
        "persona": asdict(p),
        "assumptions": asdict(a),
        "plan": pl.to_dict(),
        "sip": sip.to_dict(),
        "txn_count": int((tx["date"] > tx["date"].max() - pd.Timedelta(days=180)).sum()),
        "keep_in_bank": pl.current_balance - pl.safe_to_move,
        "balance": [{"date": d.strftime("%Y-%m-%d"), "balance": round(float(b))}
                    for d, b in zip(recent["date"], recent["balance"])],
        "categories": [{"category": c, "per_month": round(float(v))}
                       for c, v in zip(cats["category"], cats["per_month"])],
        "instant_access": {"cap": INSTANT_ACCESS_CAP, "share": INSTANT_ACCESS_SHARE},
    }


@lru_cache(maxsize=64)
def _backtest(key: str, a_values: tuple, mode: str):
    _, tx, _ = _persona(key)
    bt = backtest(spending_only(tx), Assumptions(*a_values), mode)
    return bt, backtest_summary(bt)


@app.post("/api/backtest")
def run_backtest(req: PlanRequest):
    p, _, _, a = _resolve(req)
    bt, summ = _backtest(req.persona, tuple(asdict(a).values()), p.mode)
    return {
        "target": "spending" if p.mode == "household" else "net cash drain (spending minus sales)",
        "summary": summ.rename(columns={"months_fully_covered_%": "covered_pct",
                                        "avg_shortfall_₹": "avg_short",
                                        "avg_extra_kept_₹": "avg_extra"}).to_dict(orient="records"),
        "series": [{"date": r.origin.strftime("%Y-%m-%d"), "actual": round(r.actual),
                    "safegrow": round(r.safegrow), "last_month": round(r.last_month)}
                   for r in bt.itertuples()],
    }


class TwinRequest(PlanRequest):
    trading_value: float = Field(0, ge=0, le=1_00_00_000,
                                 description="What is still in the user's trading account today (typed in)")


@lru_cache(maxsize=256)
def _twin(key: str, a_values: tuple, mode: str, trading_value: float):
    _, tx, bal = _persona(key)
    return calm_twin(tx, bal, load_nav("index"), Assumptions(*a_values), trading_value, mode=mode)


@app.post("/api/twin")
def twin(req: TwinRequest):
    """You vs your Calm Twin: same income and spending, but never trades, never stops its SIP,
    and keeps its emergency money. Built from the AI-read bank lines and real NAVs."""
    p, _, _, a = _resolve(req)
    return {"persona": asdict(p),
            **_twin(req.persona, tuple(asdict(a).values()), p.mode, round(req.trading_value, -2))}


@lru_cache(maxsize=1)
def _ranges():
    return return_ranges(load_nav("index"))


@app.get("/api/future/{persona}")
def future(persona: str):
    """Inputs for Future You: age, today's habits from the bank lines, and real N-year return ranges."""
    if persona not in PERSONAS:
        raise HTTPException(404, f"unknown persona {persona!r}")
    _, tx, bal = _persona(persona)
    return {"age": AGES.get(persona, 25), "habits": habits(tx, bal["date"].max()),
            "fund": "Nifty 50 index fund", "returns": _ranges()}


@app.get("/api/ai/{persona}")
def ai_reader(persona: str):
    """How the transaction reader did: test results for every method, and sample lines
    from this person's statement with the category the app used."""
    if persona not in PERSONAS:
        raise HTTPException(404, f"Unknown persona '{persona}'")
    _, tx, _ = _persona(persona)
    results = json.loads(RESULTS.read_text(encoding="utf-8")) if RESULTS.exists() else {}
    pick = tx.drop_duplicates("ai_category").head(8)
    focus = tx[tx["ai_category"].isin(["Trading app", "Mutual fund / SIP"])].head(4)
    sample = pd.concat([focus, pick]).drop_duplicates("narration").head(10)
    return {
        "method": best_method(),
        "lines": int(len(tx)),
        "agreement": round(float((tx["ai_category"] == tx["true_category"]).mean()), 4),
        "sample": [{"date": r.date.strftime("%Y-%m-%d"), "line": r.narration, "amount": round(r.amount),
                    "category": r.ai_category, "correct": r.ai_category == r.true_category}
                   for r in sample.itertuples()],
        "results": {m: {k: v for k, v in r.items() if k != "mistakes"} for m, r in results.items()},
    }


class OptionsRequest(BaseModel):
    sip_monthly: float = Field(1_000, ge=100, le=10_00_000)
    lumpsum: float = Field(10_000, ge=100, le=1_00_00_000)


@lru_cache(maxsize=256)
def _report(key: str, sip_monthly: float, lumpsum: float):
    return option_report(key, sip_monthly=sip_monthly, lump=lumpsum)


@app.post("/api/options")
def options(req: OptionsRequest):
    """Investment options with past performance computed from real NAV history.
    SIP and lump-sum examples use the user's own amounts."""
    return [_report(k, round(req.sip_monthly, -2), round(req.lumpsum, -2)) for k in OPTIONS]


# Serve the built React app (web/dist) at "/". Registered last so /api routes win.
_DIST = Path(__file__).resolve().parent.parent / "web" / "dist"
if _DIST.is_dir():
    app.mount("/", StaticFiles(directory=_DIST, html=True), name="web")
