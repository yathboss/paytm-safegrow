"""Build the held-out test set for the transaction reader: data/eval/narrations.csv

Each row is a bank-statement line with the right answer written down. The merchants and
formats here are deliberately different from the demo personas (engine/narration.py), so a
method can't score well just by memorising the demo data.

Honest limits, also stated in the app:
  * the lines are written by the SafeGrow team in the formats Indian banks use, not copied
    from real statements; a real pilot must re-test on real (consented) statements;
  * some lines are genuinely ambiguous (e.g. Groww is used for both stocks and mutual funds);
    their label follows the text on the line (e.g. "SIP" or "MF" means a mutual fund).

Run:  python scripts/make_eval_set.py
"""
from __future__ import annotations

import csv
from pathlib import Path

import numpy as np

OUT = Path(__file__).resolve().parent.parent / "data" / "eval" / "narrations.csv"
rng = np.random.default_rng(2026)


def ref(n: int = 12) -> str:
    return str(int(rng.integers(10 ** (n - 1), 10 ** n)))


def upi(direction, name, bank, vpa, note):
    return f"UPI/{direction}/{ref()}/{name}/{bank}/{vpa}/{note}"


def qr():
    return f"q{ref(9)}@ybl"


# (category, direction, difficulty, line-maker). Several makers per category, each run twice.
T = [
    # ---- money in ----
    ("Salary", "in", "easy", lambda: f"NEFT CR-SBIN0001234-TATA CONSULTANCY SERVICES LTD-SAL NOV26-{ref()}"),
    ("Salary", "in", "easy", lambda: f"BY TRANSFER-NEFT*ICIC0000104*INFOSYS LIMITED*SALARY*{ref()}"),
    ("Salary", "in", "medium", lambda: f"ACH C- ACCENTURE SOLUTIONS PVT LTD-{ref(8)}"),
    ("Salary", "in", "medium", lambda: f"IMPS/P2A/{ref()}/BLUESTONE RETAIL PVT LTD/Oct payout staff"),
    ("Family money in", "in", "easy", lambda: upi("CR", "SURESH VERMA", "SBIN", "sureshv@oksbi", "pocket money")),
    ("Family money in", "in", "medium", lambda: upi("CR", "ANITA RAWAT", "PUNB", "anita.r@okpnb", "from mummy")),
    ("Family money in", "in", "hard", lambda: upi("CR", "MANOJ JOSHI", "BARB", "manoj55@okbizaxis", "kharcha")),
    ("Shop sales", "in", "easy", lambda: f"PHONEPE MERCHANT SETTLEMENT {ref(8)} DT {int(rng.integers(10, 28))}/11"),
    ("Shop sales", "in", "medium", lambda: f"NEFT CR-YESB0000001-RESILIENT INNOVATIONS (BHARATPE)-STLMT-{ref()}"),
    ("Shop sales", "in", "medium", lambda: f"POS SETTLEMENT PINE LABS TID {ref(8)}"),
    ("Refund / cashback", "in", "easy", lambda: upi("CR", "Amazon Pay India", "YESB", "amazon.refund@apl", "Refund")),
    ("Refund / cashback", "in", "medium", lambda: f"REV-UPI/{ref()}/FLIPKART INTERNET/order cancelled"),
    ("Refund / cashback", "in", "medium", lambda: "CASHBACK CREDIT - PAYTM SCRATCH CARD"),
    ("Trading app", "in", "medium", lambda: f"NEFT CR-ICIC0000103-ANGEL ONE LIMITED-PAYOUT-{ref()}"),
    ("Trading app", "in", "hard", lambda: f"IMPS/P2A/{ref()}/RAISE SECURITIES (DHAN)/withdrawal"),
    # ---- money out ----
    ("Rent", "out", "easy", lambda: upi("DR", "NOBROKER TECHNOLOGIES", "ICIC", "nobroker.rent@icici", "Rent payment")),
    ("Rent", "out", "medium", lambda: upi("DR", "SANJAY GUPTA", "HDFC", "sanjay.g@okhdfcbank", "PG rent")),
    ("Rent", "out", "hard", lambda: upi("DR", "MOHAN LAL", "SBIN", "mohan77@oksbi", "kamre ka kiraya")),
    ("Family support", "out", "medium", lambda: upi("DR", "KAMLA DEVI", "SBIN", "kamla.d@oksbi", "ghar bheja")),
    ("Family support", "out", "medium", lambda: upi("DR", "RAMESH NEGI", "PUNB", "rameshn@okpnb", "for papa")),
    ("Family support", "out", "hard", lambda: f"IMPS/P2A/{ref()}/MOTHER/XX7781/monthly"),
    ("Bills & recharge", "out", "easy", lambda: f"BBPS/DR/{ref()}/TATA POWER DDL/Electricity bill"),
    ("Bills & recharge", "out", "easy", lambda: f"BIL/ONL/{ref()}/BESCOM/{ref(10)}"),
    ("Bills & recharge", "out", "medium", lambda: upi("DR", "INDANE GAS", "SBIN", "indane.booking@sbi", "Cylinder")),
    ("Bills & recharge", "out", "medium", lambda: f"BBPS/DR/{ref()}/ACT FIBERNET/Broadband"),
    ("Bills & recharge", "out", "medium", lambda: upi("DR", "Vodafone Idea Ltd", "YESB", "vi.recharge@ybl", "Recharge 349")),
    ("Subscriptions", "out", "easy", lambda: f"ACH D- GOOGLE YOUTUBE PREMIUM-{ref(8)}"),
    ("Subscriptions", "out", "medium", lambda: upi("DR", "APPLE MEDIA SERVICES", "HDFC", "apple.services@hdfcbank", "Mandate execute")),
    ("Subscriptions", "out", "medium", lambda: upi("DR", "Culver Max Entertainment", "ICIC", "sonyliv@icici", "Autopay")),
    ("Food & dining", "out", "easy", lambda: upi("DR", "DOMINOS PIZZA JUBILANT", "HDFC", "dominos@hdfcbank", "Order")),
    ("Food & dining", "out", "easy", lambda: upi("DR", "HALDIRAMS", "KKBK", qr(), "Payment")),
    ("Food & dining", "out", "medium", lambda: upi("DR", "CHAAYOS", "UTIB", "chaayos@axisbank", "UPI")),
    ("Food & dining", "out", "hard", lambda: upi("DR", "SHARMA JI", "SBIN", qr(), "chai samosa")),
    ("Groceries", "out", "easy", lambda: upi("DR", "AVENUE SUPERMARTS LTD", "HDFC", "dmart@hdfcbank", "DMart")),
    ("Groceries", "out", "medium", lambda: upi("DR", "RELIANCE RETAIL JIOMART", "SBIN", "jiomart@sbi", "Order")),
    ("Groceries", "out", "hard", lambda: upi("DR", "BALAJI GENERAL STORE", "PUNB", qr(), "atta dal")),
    ("Travel", "out", "easy", lambda: upi("DR", "IRCTC", "SBIN", "irctc.pay@sbi", "Ticket booking")),
    ("Travel", "out", "easy", lambda: upi("DR", "REDBUS INDIA", "ICIC", "redbus@icici", "Bus ticket")),
    ("Travel", "out", "medium", lambda: upi("DR", "INDIAN OIL PETROL PUMP", "SBIN", qr(), "Fuel")),
    ("Travel", "out", "medium", lambda: f"FASTAG RECHARGE/{ref()}/NHAI/ICICI FASTAG"),
    ("Travel", "out", "hard", lambda: upi("DR", "JUSPAY NAMMA YATRI", "AXIS", "nammayatri@axisbank", "Ride")),
    ("Shopping", "out", "easy", lambda: upi("DR", "AJIO RELIANCE RETAIL", "ICIC", "ajio@icici", "Order")),
    ("Shopping", "out", "easy", lambda: upi("DR", "Meesho", "YESB", "meesho.pay@ybl", "Payment")),
    ("Shopping", "out", "medium", lambda: upi("DR", "NYKAA E RETAIL", "HDFC", "nykaa@hdfcbank", "Order")),
    ("Shopping", "out", "medium", lambda: upi("DR", "LENSKART SOLUTIONS", "HDFC", "lenskart@hdfcbank", "Specs")),
    ("Education", "out", "easy", lambda: upi("DR", "UNACADEMY SORTING HAT", "ICIC", "unacademy@icici", "Subscription plus")),
    ("Education", "out", "medium", lambda: f"NEFT DR-SBIN0004567-UNIVERSITY FEE ACCOUNT-SEM FEE-{ref()}"),
    ("Education", "out", "hard", lambda: upi("DR", "TARGET POINT CLASSES", "PUNB", qr(), "tuition fees")),
    ("Entertainment", "out", "easy", lambda: upi("DR", "BIG TREE ENTERTAINMENT", "ICIC", "bms@icici", "Concert tickets")),
    ("Entertainment", "out", "medium", lambda: upi("DR", "TIMEZONE ENTERTAINMENT", "HDFC", "timezone@hdfcbank", "Games")),
    ("Entertainment", "out", "medium", lambda: upi("DR", "VALVE STEAM", "ICIC", "steam.pay@icici", "Purchase")),
    ("Health", "out", "easy", lambda: upi("DR", "APOLLO PHARMACY", "HDFC", "apollopharmacy@hdfcbank", "Medicines")),
    ("Health", "out", "medium", lambda: upi("DR", "TATA 1MG", "ICIC", "1mg@icici", "Order")),
    ("Health", "out", "hard", lambda: upi("DR", "DR SHARMA CLINIC", "SBIN", qr(), "consultation")),
    ("Stock for shop", "out", "medium", lambda: upi("DR", "UDAAN B2B", "ICIC", "udaan@icici", "Order")),
    ("Stock for shop", "out", "medium", lambda: f"NEFT DR-HDFC0001111-METRO CASH AND CARRY-INV {ref(6)}"),
    ("Stock for shop", "out", "hard", lambda: upi("DR", "GUPTA AGENCIES HUL DISTRIBUTOR", "PUNB", "gupta.agency@okpnb", "maal bill")),
    ("Staff wages", "out", "medium", lambda: upi("DR", "SHYAM LAL", "SBIN", "shyam9@oksbi", "majdoori")),
    ("Staff wages", "out", "hard", lambda: upi("DR", "PAPPU YADAV", "PUNB", "pappu@okpnb", "staff payment nov")),
    ("Shop upkeep", "out", "medium", lambda: upi("DR", "RAJ ELECTRICALS", "SBIN", qr(), "shop wiring repair")),
    ("Shop upkeep", "out", "hard", lambda: upi("DR", "VIJAY PAINTER", "SBIN", "vijay.p@oksbi", "dukaan paint")),
    ("Loan EMI", "out", "easy", lambda: f"ACH D- BAJAJ FINANCE LTD-{ref(9)}"),
    ("Loan EMI", "out", "easy", lambda: f"NACH DR HDFC BANK LTD LOAN EMI {ref(8)}"),
    ("Loan EMI", "out", "medium", lambda: f"ACH D- TVS CREDIT SERVICES-{ref(9)}"),
    ("Loan EMI", "out", "hard", lambda: upi("DR", "KREDITBEE", "ICIC", "kreditbee.repay@icici", "Repayment")),
    ("Cash withdrawal", "out", "easy", lambda: f"ATW-512345XXXXXX{ref(4)}-S1ANPN02-PUNE"),
    ("Cash withdrawal", "out", "easy", lambda: f"NWD-512345XXXXXX{ref(4)}-HDFC ATM-NOIDA"),
    ("Trading app", "out", "easy", lambda: upi("DR", "ANGEL ONE LIMITED", "ICIC", "angelone.fund@icici", "Add funds")),
    ("Trading app", "out", "medium", lambda: upi("DR", "RAISE SECURITIES PVT LTD", "HDFC", "dhan.fund@hdfcbank", "Fund transfer")),
    ("Trading app", "out", "medium", lambda: upi("DR", "5PAISA CAPITAL", "YESB", "5paisa@ybl", "Pay-in")),
    ("Trading app", "out", "hard", lambda: upi("DR", "PAYTM MONEY LTD", "YESB", "paytmmoney.stocks@ybl", "Add funds to trade")),
    ("Trading app", "out", "hard", lambda: f"NEFT DR-ICIC0000001-ICICI SECURITIES LTD-MARGIN-{ref()}"),
    ("Mutual fund / SIP", "out", "easy", lambda: f"ACH D- HDFC MUTUAL FUND-HDFCMF{ref(7)}SIP"),
    ("Mutual fund / SIP", "out", "easy", lambda: f"NACH DR SBI MUTUAL FUND SIP {ref(8)}"),
    ("Mutual fund / SIP", "out", "medium", lambda: f"ACH D- BSE LTD-MF SIP-{ref(9)}"),
    ("Mutual fund / SIP", "out", "hard", lambda: upi("DR", "NEXTBILLION TECHNOLOGY", "YESB", "groww.mf@yesbank", "SIP instalment")),
    ("Mutual fund / SIP", "out", "hard", lambda: upi("DR", "ZERODHA BROKING (COIN)", "HDFC", "zerodha.coin@hdfcbank", "MF SIP")),
    ("Other", "out", "medium", lambda: f"LIC PREMIUM/{ref(9)}/POLICY {ref(9)}"),
    ("Other", "out", "medium", lambda: upi("DR", "SHRI SIDDHIVINAYAK TRUST", "SBIN", qr(), "donation")),
    ("Other", "out", "hard", lambda: f"IMPS/P2A/{ref()}/SELF/XX2290/to own account"),
]


def main() -> None:
    rows = []
    for cat, direction, diff, make in T:
        for _ in range(2):
            rows.append({"narration": make(), "direction": direction, "category": cat, "difficulty": diff})
    order = rng.permutation(len(rows))
    rows = [rows[i] | {"id": n} for n, i in enumerate(order)]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["id", "narration", "direction", "category", "difficulty"])
        w.writeheader()
        w.writerows(rows)
    print(f"wrote {len(rows)} lines to {OUT}")


if __name__ == "__main__":
    main()
