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

from engine.data import PERSONAS, load_persona
from engine.forecast import (INSTANT_ACCESS_CAP, INSTANT_ACCESS_SHARE, Assumptions,
                             backtest, backtest_summary, category_breakdown, make_plan,
                             suggest_sip)
from engine.options import OPTIONS, option_report

app = FastAPI(title="SafeGrow API", version="0.2.0")


class PlanRequest(BaseModel):
    persona: str
    months_cover: float = Field(2.0, ge=1, le=6)
    inflation: float = Field(0.04, ge=0, le=0.15)
    savings_rate: float = Field(0.027, ge=0, le=0.10)
    liquid_rate: float = Field(0.065, ge=0, le=0.15)


@lru_cache(maxsize=None)
def _persona(key: str):
    return load_persona(key)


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
    pl = make_plan(tx, bal, a, mode=p.mode)
    sip = suggest_sip(tx, bal, a, mode=p.mode)
    recent = bal[bal["date"] > bal["date"].max() - pd.Timedelta(days=180)]
    cats = category_breakdown(tx, bal["date"].max()).head(6)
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
    bt = backtest(tx, Assumptions(*a_values), mode)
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
