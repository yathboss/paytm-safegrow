"""Grade the transaction reader and save the labels the app uses.

    python scripts/eval_categoriser.py rules          # instant, no model
    python scripts/eval_categoriser.py qwen           # needs Ollama running with qwen2.5:3b
    python scripts/eval_categoriser.py gemini         # needs GEMINI_API_KEY in .env
    python scripts/eval_categoriser.py hybrid-qwen    # rules first, Qwen for the rest
    python scripts/eval_categoriser.py hybrid-gemini

For a model method it first labels every line it has not seen before (test set + the four
demo personas) and saves them to data/ai_labels/<method>.json, then scores:
  * held-out test set (data/eval/narrations.csv): merchants and formats the demo never uses;
  * demo personas: every simulated transaction, graded against the simulator's own labels.
Results go to data/eval/results.json, which the app shows under "How we tested it".
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from engine.categorise import (direction_of, key, label, load_cache, model_labels,  # noqa: E402
                               model_of, rules_match, save_cache)
from engine.data import PERSONAS, load_persona  # noqa: E402
from engine.narration import CATEGORIES, add_narrations  # noqa: E402

RESULTS = ROOT / "data" / "eval" / "results.json"
FOCUS = ["Trading app", "Mutual fund / SIP"]   # the twin depends on these two


def persona_frame() -> pd.DataFrame:
    parts = []
    for k in PERSONAS:
        _, tx, _ = load_persona(k)
        t = add_narrations(k, tx)
        t["direction"] = t["amount"].map(direction_of)
        t["persona"] = k
        parts.append(t)
    return pd.concat(parts, ignore_index=True)


def scores(truth: pd.Series, pred: pd.Series) -> dict:
    acc = float((truth == pred).mean())
    per = {}
    for c in CATEGORIES:
        tp = int(((pred == c) & (truth == c)).sum())
        p_n, t_n = int((pred == c).sum()), int((truth == c).sum())
        if t_n == 0 and p_n == 0:
            continue
        prec = tp / p_n if p_n else 0.0
        rec = tp / t_n if t_n else 0.0
        f1 = 2 * prec * rec / (prec + rec) if prec + rec else 0.0
        per[c] = {"precision": round(prec, 3), "recall": round(rec, 3), "f1": round(f1, 3), "n": t_n}
    present = [v["f1"] for c, v in per.items() if v["n"] > 0]
    return {"accuracy": round(acc, 4), "macro_f1": round(sum(present) / len(present), 4),
            "n": int(len(truth)), "per_category": per}


def main(method: str) -> None:
    test = pd.read_csv(ROOT / "data" / "eval" / "narrations.csv")
    demo = persona_frame()

    timing = None
    model = model_of(method)
    if model:
        cache = load_cache(model)
        hybrid = method.startswith("hybrid-")
        todo = [(t, d) for t, d in zip(pd.concat([test["narration"], demo["narration"]]),
                                       pd.concat([test["direction"], demo["direction"]]))
                if key(t, d) not in cache and not (hybrid and rules_match(t))]
        if todo:
            t0 = time.time()
            got = model_labels(model, todo)
            timing = {"lines": len(set(key(t, d) for t, d in todo)), "seconds": round(time.time() - t0, 1)}
            save_cache(model, got)
            print(f"labelled {timing['lines']} new lines in {timing['seconds']}s")

    pt = label(test["narration"], test["direction"], method)
    pd_ = label(demo["narration"], demo["direction"], method)
    if model:
        missing = int((pt["source"] == "rules-fallback").sum() + (pd_["source"] == "rules-fallback").sum())
        if missing:
            print(f"WARNING: {missing} lines fell back to rules (model gave no valid answer)")

    res = {
        "method": method,
        "test": scores(test["category"], pt["category"]),
        "test_by_difficulty": {d: round(float((g["category"] == pt.loc[g.index, "category"]).mean()), 4)
                               for d, g in test.groupby("difficulty")},
        "demo": scores(demo["true_category"], pd_["category"]),
        "timing": timing,
        "model_share_test": round(float((pt["source"] == model).mean()), 4) if model else 0.0,
        "model_share_demo": round(float((pd_["source"] == model).mean()), 4) if model else 0.0,
        "mistakes": [{"line": r.narration, "truth": r.category, "said": pt.at[i, "category"]}
                     for i, r in test.iterrows() if r.category != pt.at[i, "category"]][:40],
    }
    allres = json.loads(RESULTS.read_text(encoding="utf-8")) if RESULTS.exists() else {}
    allres[method] = res
    RESULTS.write_text(json.dumps(allres, indent=1, ensure_ascii=False), encoding="utf-8")

    t = res["test"]
    print(f"\n{method}: test accuracy {t['accuracy']:.1%}, macro-F1 {t['macro_f1']:.3f} (n={t['n']})")
    print("  by difficulty:", {k: f"{v:.0%}" for k, v in res["test_by_difficulty"].items()})
    for c in FOCUS:
        v = t["per_category"].get(c, {})
        print(f"  {c}: precision {v.get('precision', 0):.0%}, recall {v.get('recall', 0):.0%}")
    print(f"  demo personas accuracy {res['demo']['accuracy']:.1%} (n={res['demo']['n']})")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "rules")
