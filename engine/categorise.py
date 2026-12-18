"""The transaction reader: bank-statement line -> category.

Methods, compared on the same held-out test set (scripts/eval_categoriser.py):

  rules         keyword matching, the kind of thing most apps ship. The baseline to beat.
  qwen          Qwen 2.5 3B, a small open model running on the laptop through Ollama. No data
                leaves the machine, and a model this size could be hosted inside India.
  gemini        Google's Gemini through its API (free tier). Only simulated data is ever sent.
  hybrid-qwen   rules first; the model reads only the lines no rule recognises.
  hybrid-gemini (what production would do: cheap where the answer is known, AI for the rest)

Measured finding that shaped this design: on its own, the 3B model scores well BELOW the
keyword rules; it only adds value on the lines the rules can't read.

How it is used in production-style:
  1. clean the line: long digit runs (reference numbers, account numbers) are removed
     BEFORE anything is sent to a model, and identical lines collapse into one;
  2. look the cleaned line up in a cache (data/ai_labels/<method>.json): a merchant only
     ever needs to be read once;
  3. only lines the cache has never seen go to the model, in batches.
The website reads the cache only, so the live demo never waits for (or depends on) a model.
"""
from __future__ import annotations

import json
import os
import re
import urllib.request
from pathlib import Path

import pandas as pd

from engine.narration import CATEGORIES

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / "data" / "ai_labels"
METHODS = ("rules", "qwen", "gemini", "hybrid-qwen", "hybrid-gemini")

DESCRIPTIONS = {
    "Salary": "pay from an employer (NEFT/ACH credit, 'SAL', 'SALARY')",
    "Family money in": "money received from a family member or friend",
    "Shop sales": "merchant settlements: money a shop received from customers",
    "Refund / cashback": "refunds, reversals, cashback",
    "Rent": "rent for a home, room, PG or shop",
    "Family support": "money sent to family, or to the person's own other account for home use",
    "Bills & recharge": "electricity, gas, water, broadband, mobile recharge/postpaid, DTH",
    "Subscriptions": "streaming, music, app or cloud subscriptions, often autopay/mandate",
    "Food & dining": "restaurants, cafes, tea stalls, food delivery apps",
    "Groceries": "supermarkets, grocery apps, general stores",
    "Travel": "cabs, autos, metro, bus, train, flights, fuel, FASTag",
    "Shopping": "clothes, electronics, online shopping, accessories",
    "Education": "fees, coaching, courses, books for study",
    "Entertainment": "movies, events, games, outings",
    "Health": "pharmacy, doctor, hospital, lab tests",
    "Stock for shop": "goods bought by a shop for resale: wholesalers, distributors, B2B apps",
    "Staff wages": "salary or daily wages paid to a shop's helper or staff",
    "Shop upkeep": "repairs, maintenance or fit-out of a shop",
    "Loan EMI": "loan or EMI repayments",
    "Cash withdrawal": "ATM or cash withdrawals",
    "Trading app": "money moved to or from a stock broker / trading account (shares, F&O)",
    "Mutual fund / SIP": "mutual fund purchases or SIP instalments (even through a broker app)",
    "Other": "anything else, e.g. insurance premiums, donations, transfers to self",
}

# ------------------------------------------------------------------ cleaning ---
_DIGITS = re.compile(r"\d{6,}")


def clean(narration: str) -> str:
    """Remove reference/account numbers and normalise spacing and case."""
    return re.sub(r"\s+", " ", _DIGITS.sub("#", narration)).strip().upper()


def key(narration: str, direction: str) -> str:
    return f"{direction}|{clean(narration)}"


def direction_of(amount: float) -> str:
    return "in" if amount > 0 else "out"


# --------------------------------------------------------------------- rules ---
# A typical keyword list: common Indian merchants and words. Written once, before the
# models were tested, and not tuned on the test set.
_RULES = [
    ("Mutual fund / SIP", r"MUTUAL FUND|\bMF\b|\bSIP\b|\bCOIN\b|CAMS|KFIN"),
    ("Trading app", r"ZERODHA|GROWW|UPSTOX|ANGEL ?ONE|\bDHAN\b|5PAISA|SECURITIES|BROKING|STOCKS"),
    ("Salary", r"SALARY|\bSAL\b"),
    ("Shop sales", r"SETTLEMENT|STLMT"),
    ("Refund / cashback", r"REFUND|CASHBACK|^REV-|REVERSAL"),
    ("Loan EMI", r"\bEMI\b|LOAN|FINANCE LTD|CREDIT SERVICES|REPAY"),
    ("Cash withdrawal", r"^ATW|^NWD|ATM"),
    ("Rent", r"RENT|KIRAYA"),
    ("Bills & recharge", r"BBPS|ELECTRIC|POWER|RECHARGE|POSTPAID|BROADBAND|FIBERNET|GAS|AIRTEL|\bJIO\b|BESCOM"),
    ("Subscriptions", r"NETFLIX|SPOTIFY|HOTSTAR|PRIME|YOUTUBE|SUBSCRIPTION|AUTOPAY|MANDATE"),
    ("Food & dining", r"SWIGGY(?! INSTAMART)|ZOMATO|CAFE|CANTEEN|PIZZA|RESTAURANT|DOMINOS|TEA|CHAI"),
    ("Groceries", r"BLINKIT|ZEPTO|INSTAMART|BIGBASKET|DMART|GROCERY|SUPERMART|JIOMART|KIRANA"),
    ("Travel", r"UBER|\bOLA\b|RAPIDO|METRO|IRCTC|REDBUS|INDIGO|AVIATION|FASTAG|PETROL|FUEL|TRANSPORT"),
    ("Shopping", r"AMAZON|FLIPKART|MYNTRA|AJIO|MEESHO|NYKAA|DECATHLON|CROMA"),
    ("Education", r"FEE|BOOK|TUITION|COACHING|UNACADEMY|BYJU|UNIVERSITY|COURSE"),
    ("Entertainment", r"BOOKMYSHOW|BIG TREE|PVR|INOX|MOVIE|GAMES?\b|STEAM"),
    ("Health", r"PHARMACY|MEDIC|HOSPITAL|CLINIC|1MG|PHARMEASY"),
    ("Stock for shop", r"TRADING CO|DISTRIBUTOR|WHOLESALE|ENTERPRISES|UDAAN|CASH AND CARRY"),
]
_RULES_RE = [(c, re.compile(p)) for c, p in _RULES]


def rules_match(narration: str) -> str | None:
    """The first keyword rule that matches, or None if no rule recognises the line."""
    text = clean(narration)
    for cat, rx in _RULES_RE:
        if rx.search(text):
            return cat
    return None


def rules_label(narration: str, direction: str) -> str:
    return rules_match(narration) or ("Family money in" if direction == "in" else "Other")


# -------------------------------------------------------------------- models ---
def _prompt(items: list[tuple[int, str, str]]) -> str:
    cats = "\n".join(f"- {c}: {DESCRIPTIONS[c]}" for c in CATEGORIES)
    lines = "\n".join(f"{i}. [{'money in' if d == 'in' else 'money out'}] {t}" for i, t, d in items)
    return (
        "You read Indian bank-statement lines (UPI, NEFT, IMPS, ACH/NACH, BBPS, ATM) and "
        "put each one in exactly one category. Notes may be in Hindi or Hinglish "
        "(e.g. 'kiraya' = rent, 'ghar' = home, 'majdoori' = wages, 'maal' = goods).\n\n"
        f"Categories:\n{cats}\n\n"
        "Lines (reference numbers replaced by #):\n"
        f"{lines}\n\n"
        "Return JSON: {\"labels\": [{\"i\": <line number>, \"category\": <category>}]} "
        "with one entry per line, using the category names exactly as written."
    )


def _schema() -> dict:
    return {
        "type": "object",
        "properties": {"labels": {"type": "array", "items": {
            "type": "object",
            "properties": {"i": {"type": "integer"}, "category": {"type": "string", "enum": CATEGORIES}},
            "required": ["i", "category"]}}},
        "required": ["labels"],
    }


def _parse(text: str, n: int) -> dict[int, str]:
    data = json.loads(text)
    out = {}
    for item in data.get("labels", []):
        i, c = int(item["i"]), item["category"]
        if 0 <= i < n and c in CATEGORIES:
            out[i] = c
    return out


def _ask_qwen(prompt: str) -> str:
    body = {"model": os.environ.get("QWEN_MODEL", "qwen2.5:3b"), "stream": False,
            "format": _schema(), "options": {"temperature": 0},
            "messages": [{"role": "user", "content": prompt}]}
    req = urllib.request.Request("http://localhost:11434/api/chat", data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.loads(r.read())["message"]["content"]


def load_env() -> None:
    """Read KEY=VALUE lines from .env (never committed) into the environment."""
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def _ask_gemini(prompt: str) -> str:
    from google import genai  # pip install google-genai (only needed to refresh labels)
    load_env()
    import time
    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    gap = float(os.environ.get("GEMINI_PAUSE", "7"))   # free tier allows only a few requests a minute
    for attempt in range(4):
        time.sleep(gap)
        try:
            resp = client.models.generate_content(
                model=os.environ.get("GEMINI_MODEL", "gemini-2.5-flash"), contents=prompt,
                config={"response_mime_type": "application/json", "response_json_schema": _schema(),
                        "temperature": 0})
            return resp.text
        except Exception as e:  # back off on rate limits, give up on anything else
            if attempt == 3 or not any(s in str(e) for s in ("429", "RESOURCE_EXHAUSTED", "503", "UNAVAILABLE")):
                raise
            time.sleep(30 * (attempt + 1))


_ASK = {"qwen": _ask_qwen, "gemini": _ask_gemini}


def model_labels(method: str, items: list[tuple[str, str]], batch: int = 20,
                 log=print) -> dict[str, str]:
    """Label (narration, direction) pairs with a model. Returns {cache key: category}.
    Lines the model skips or answers badly are retried once, one at a time."""
    ask = _ASK[method]
    uniq = list(dict.fromkeys(key(t, d) for t, d in items))
    out: dict[str, str] = {}

    def run(keys):
        rows = [(i, k.split("|", 1)[1], k.split("|", 1)[0]) for i, k in enumerate(keys)]
        try:
            got = _parse(ask(_prompt(rows)), len(keys))
        except Exception as e:  # a bad batch is retried line by line below
            log(f"  batch failed: {type(e).__name__}: {e}")
            got = {}
        for i, c in got.items():
            out[keys[i]] = c

    for s in range(0, len(uniq), batch):
        run(uniq[s:s + batch])
        log(f"  {method}: {min(s + batch, len(uniq))}/{len(uniq)}")
    for k in [k for k in uniq if k not in out]:
        run([k])
    return out


# --------------------------------------------------------------------- cache ---
def cache_path(method: str) -> Path:
    return CACHE_DIR / f"{method}.json"


def load_cache(method: str) -> dict[str, str]:
    p = cache_path(method)
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def save_cache(method: str, labels: dict[str, str]) -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    merged = {**load_cache(method), **labels}
    cache_path(method).write_text(json.dumps(dict(sorted(merged.items())), indent=1, ensure_ascii=False),
                                  encoding="utf-8")


# Guardrail: categories that only make sense for one direction of money.
MONEY_IN_ONLY = {"Salary", "Family money in", "Shop sales", "Refund / cashback"}
MONEY_OUT_ONLY = set(CATEGORIES) - MONEY_IN_ONLY - {"Trading app", "Mutual fund / SIP", "Other"}


def fits_direction(category: str, direction: str) -> bool:
    return not ((direction == "out" and category in MONEY_IN_ONLY) or
                (direction == "in" and category in MONEY_OUT_ONLY))


def model_of(method: str) -> str | None:
    return method.split("-", 1)[1] if method.startswith("hybrid-") else (None if method == "rules" else method)


def best_method() -> str:
    """The method the app uses: env SAFEGROW_AI, else the one with the best measured test accuracy
    among those whose saved labels exist (see data/eval/results.json)."""
    m = os.environ.get("SAFEGROW_AI")
    if m in METHODS:
        return m
    results = ROOT / "data" / "eval" / "results.json"
    if results.exists():
        scores = json.loads(results.read_text(encoding="utf-8"))
        usable = [k for k in scores if k in METHODS and (model_of(k) is None or cache_path(model_of(k)).exists())]
        if usable:
            return max(usable, key=lambda k: scores[k]["test"]["accuracy"])
    for m in ("gemini", "qwen"):
        if cache_path(m).exists():
            return f"hybrid-{m}"
    return "rules"


def label(narrations: pd.Series, directions: pd.Series, method: str | None = None) -> pd.DataFrame:
    """Categories for a column of lines, from the cache only (no model calls).
    Returns columns: category, source ('<method>' or 'rules-fallback')."""
    method = method or best_method()
    model = model_of(method)
    hybrid = method.startswith("hybrid-")
    cache = load_cache(model) if model else {}
    cats, src = [], []
    for t, d in zip(narrations, directions):
        k = key(t, d)
        rule = rules_match(t) if (hybrid or not model) else None
        if rule:
            cats.append(rule); src.append("rules")
        elif model and k in cache and fits_direction(cache[k], d):
            cats.append(cache[k]); src.append(model)
        elif model and k in cache:          # the model contradicted the money's direction
            cats.append(rules_label(t, d)); src.append("rules-guard")
        else:
            cats.append(rules_label(t, d)); src.append("rules" if not model else "rules-fallback")
    return pd.DataFrame({"category": cats, "source": src}, index=narrations.index)
