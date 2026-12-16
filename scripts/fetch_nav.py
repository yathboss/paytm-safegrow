"""Download full NAV history for the example fund of each investment option.

Source: mfapi.in, a free mirror of the daily NAVs that AMFI (Association of Mutual
Funds in India) publishes for every scheme. Saved to data/nav/<option>.csv so the
app works offline and the numbers are reproducible.

Run:  python scripts/fetch_nav.py
"""
from __future__ import annotations

import csv
import json
import sys
import urllib.request
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from engine.options import OPTIONS  # noqa: E402

OUT = Path(__file__).resolve().parent.parent / "data" / "nav"


def fetch(code: int) -> tuple[str, list[tuple[str, float]]]:
    with urllib.request.urlopen(f"https://api.mfapi.in/mf/{code}", timeout=60) as r:
        payload = json.load(r)
    rows = [(datetime.strptime(d["date"], "%d-%m-%Y").strftime("%Y-%m-%d"), float(d["nav"]))
            for d in payload["data"] if float(d["nav"]) > 0]
    return payload["meta"]["scheme_name"], sorted(rows)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for opt in OPTIONS.values():
        name, rows = fetch(opt.scheme_code)
        with open(OUT / f"{opt.key}.csv", "w", newline="") as f:
            w = csv.writer(f)
            w.writerow(["date", "nav"])
            w.writerows(rows)
        print(f"{opt.key:9s} {opt.scheme_code}  {rows[0][0]} -> {rows[-1][0]}  {len(rows):5d} rows  {name}")


if __name__ == "__main__":
    main()
