"""Turn simulated transactions into realistic bank-statement lines ("narrations").

Real statements don't say "Food delivery". They say things like
    UPI/DR/412873301245/Swiggy Limited/YESB/swiggy.pay@ybl/Payment
    NEFT CR-CITI0000002-NIMBUS SOFTLABS PVT LTD-ARJUN MEHRA-CITIN52026112903
and every bank formats them a little differently. Reading these is the job the AI does in
SafeGrow, so the demo data has to look like this too.

Everything here is simulated: company names, people and UPI handles are made up for the
demo. Each persona gets a fixed random seed, so the lines are the same on every run.

The `category` column of the simulator is the ground truth used to grade the AI; it is never
shown to the AI. `CANONICAL` maps the simulator's labels onto the categories the AI must use.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

# The fixed list of categories the AI chooses from (also used by the rules baseline).
CATEGORIES = [
    "Salary", "Family money in", "Shop sales", "Refund / cashback",
    "Rent", "Family support", "Bills & recharge", "Subscriptions", "Food & dining", "Groceries",
    "Travel", "Shopping", "Education", "Entertainment", "Health",
    "Stock for shop", "Staff wages", "Shop upkeep", "Loan EMI", "Cash withdrawal",
    "Trading app", "Mutual fund / SIP", "Other",
]

# Simulator label -> canonical category. "Family transfer" depends on direction.
CANONICAL = {
    "Salary": "Salary", "Shop sales": "Shop sales", "Rent": "Rent",
    "Bills & recharge": "Bills & recharge", "Subscriptions": "Subscriptions",
    "Food": "Food & dining", "Groceries": "Groceries", "Travel": "Travel", "Shopping": "Shopping",
    "Education": "Education", "Entertainment": "Entertainment", "Stock purchase": "Stock for shop",
    "Wages": "Staff wages", "Shop maintenance": "Shop upkeep", "Trading app": "Trading app",
    "Mutual fund / SIP": "Mutual fund / SIP",
}


def canonical(category: str, amount: float) -> str:
    if category == "Family transfer":
        return "Family money in" if amount > 0 else "Family support"
    return CANONICAL[category]


# ------------------------------------------------------------ formats ----
def _ref(rng) -> str:
    return str(int(rng.integers(10**11, 10**12)))


def _upi(rng, direction: str, name: str, bank: str, vpa: str, note: str) -> str:
    return f"UPI/{direction}/{_ref(rng)}/{name}/{bank}/{vpa}/{note}"


def _qr(rng) -> str:
    return f"paytmqr{int(rng.integers(10**9, 10**10))}@paytm"


def _pick(rng, items):
    return items[int(rng.integers(len(items)))]


def _merchant(rng, d, options):
    """options: list of (name, bank, vpa, notes)."""
    name, bank, vpa, notes = _pick(rng, options)
    return _upi(rng, "DR", name, bank, vpa, _pick(rng, notes))


FOOD_APPS = [("Swiggy Limited", "YESB", "swiggy.pay@ybl", ["Payment", "Order", "UPI"]),
             ("Zomato Ltd", "HDFC", "zomato.order@hdfcbank", ["Payment from Phone", "Order"])]
GROCERY_APPS = [("Blinkit Commerce", "HDFC", "blinkit.pay@hdfcbank", ["Order", "Payment"]),
                ("ZEPTO MARKETPLACE", "ICIC", "zepto.pay@icici", ["Pay to Zepto"]),
                ("Swiggy Instamart", "YESB", "instamart@ybl", ["Payment"]),
                ("SUPERMARKET GROCERY SUPPLIES PVT", "UTIB", "bigbasket.pay@axisbank", ["bb order"])]
SHOPPING = [("Amazon Pay India", "YESB", "amazon.pay@apl", ["Pay", "Order"]),
            ("FLIPKART INTERNET", "AXIS", "fkrt.pay@axisbank", ["Payment"]),
            ("Myntra Designs", "ICIC", "myntra.pay@icici", ["Payment"]),
            ("DECATHLON SPORTS INDIA", "HDFC", "decathlon.in@hdfcbank", ["UPI"])]
TRAVEL_CITY = [("Uber India Systems", "HDFC", "uber.trip@hdfcbank", ["Trip", "Ride"]),
               ("ANI TECHNOLOGIES PVT LTD", "ICIC", "olacabs.pay@icici", ["Ola ride"]),
               ("RAPIDO BIKE TAXI", "YESB", "rapido.pay@ybl", ["Ride"])]
OUTINGS = [("BIG TREE ENTERTAINMENT", "ICIC", "bookmyshow@icici", ["Tickets"]),
           ("PVR INOX LIMITED", "HDFC", "pvrinox.pay@hdfcbank", ["Movie"]),
           ("THE BEER CAFE", "KKBK", _qr, ["Payment"]),
           ("SMAAASH ENTERTAINMENT", "UTIB", "smaaash@axisbank", ["UPI"])]


def _people(rng, names, bank, notes, direction="DR"):
    name = _pick(rng, names)
    handle = name.split()[0].lower() + str(int(rng.integers(10, 99))) + "@okaxis"
    return _upi(rng, direction, name, bank, handle, _pick(rng, notes))


def _line(persona: str, desc: str, amount: float, d: pd.Timestamp, rng) -> str:
    mon = d.strftime("%b").upper()
    # ---- income ----
    if desc == "Salary credit":
        emp = {"salaried": ("CITI0000002", "NIMBUS SOFTLABS PVT LTD", "ARJUN MEHRA"),
               "trader": ("HDFC0000240", "VERTEX SALES SOLUTIONS PVT LTD", "ROHAN DESAI")}[persona]
        if rng.random() < 0.5:
            return f"NEFT CR-{emp[0]}-{emp[1]}-{emp[2]}-SAL {mon}{d.year}-{_ref(rng)}"
        return f"NEFT-{emp[0]}{_ref(rng)}-{emp[1]}-SALARY FOR {mon} {d.year}"
    if desc == "Money from Papa":
        return _upi(rng, "CR", "RAJESH SHARMA", "SBIN", "rajesh.sharma62@oksbi",
                    _pick(rng, ["pocket money", "kharcha", "for hostel", "UPI"]))
    if desc == "Soundbox UPI collections":
        return f"UPI SETTLEMENT/PAYTM PAYMENTS SERVICES/MID{int(rng.integers(10**7, 10**8))}/{d:%d%m%Y}"
    if desc == "From trading account":
        if rng.random() < 0.5:
            return f"NEFT CR-HDFC0000001-ZERODHA BROKING LTD-PAYOUT-{_ref(rng)}"
        return f"IMPS/P2A/{_ref(rng)}/NEXTBILLION TECH (GROWW)/Payout"
    # ---- money out ----
    if desc == "To trading account":
        return _pick(rng, [
            lambda: _upi(rng, "DR", "ZERODHA BROKING LTD", "HDFC", "zerodhafunds@hdfcbank", "Fund add"),
            lambda: _upi(rng, "DR", "NEXTBILLION TECHNOLOGY PVT LTD", "YESB", "groww.stocks@yesbank", "Add money to stocks"),
            lambda: _upi(rng, "DR", "UPSTOX SECURITIES PVT LTD", "ICIC", "upstox.fund@icici", "Add funds"),
        ])()
    if desc == "SIP instalment":
        return f"ACH D- UTI MUTUAL FUND-UTIMF{int(rng.integers(10**6, 10**7))}SIP"
    if desc in ("Rent to landlord", "Shop rent"):
        name = {"salaried": "KAMLESH YADAV", "trader": "PRAKASH KULKARNI", "shop": "HARISH BISHT"}[persona]
        note = _pick(rng, ["rent", f"rent {mon.lower()}", "flat 302", "kiraya"] if persona != "shop"
                     else ["dukaan kiraya", "shop rent", "rent"])
        return _upi(rng, "DR", name, "HDFC", name.split()[0].lower() + "@okhdfcbank", note)
    if desc == "Money to Maa":
        name = {"salaried": "MEENA MEHRA", "trader": "ASHA DESAI"}[persona]
        return _upi(rng, "DR", name, "SBIN", name.split()[0].lower() + ".m@oksbi",
                    _pick(rng, ["ghar", "for home", "maa", "UPI"]))
    if desc == "Home expenses":
        return f"IMPS/P2A/{_ref(rng)}/SELF/XX4521/Ghar kharch"
    if desc == "Helper salary":
        return _people(rng, ["RAMU PRASAD"], "PUNB", ["salary", "pagaar", "tankhwah"])
    if desc == "Wholesaler – stock":
        firm = _pick(rng, ["AGARWAL TRADING CO", "BANSAL ENTERPRISES", "HINDUSTAN DISTRIBUTORS"])
        if amount < -8_000 and rng.random() < 0.4:
            return f"NEFT DR-PUNB0123400-{firm}-NETBANK, MUM-N{_ref(rng)}-INV {int(rng.integers(100, 999))}"
        return _upi(rng, "DR", firm, "PUNB", firm.split()[0].lower() + "@okpnb", _pick(rng, ["maal", "stock", "bill"]))
    if desc == "Fridge repair / misc":
        return _upi(rng, "DR", _pick(rng, ["COOL TECH REFRIGERATION", "SINGH ELECTRICALS"]), "SBIN", _qr(rng), "repair")
    if desc == "Electricity bill":
        board = {"salaried": "NOIDA POWER COMPANY LTD", "trader": "MSEDCL", "shop": "UTTARAKHAND POWER CORPN LTD"}[persona]
        return f"BBPS/DR/{_ref(rng)}/{board}/{_pick(rng, ['Bill payment', 'Electricity'])}"
    if desc == "Jio recharge":
        return _upi(rng, "DR", "Reliance Jio Infocomm", "YESB", "jio.recharge@ybl", "Recharge 299")
    if desc in ("Airtel postpaid", "Jio postpaid"):
        brand = "AIRTEL POSTPAID" if desc.startswith("Airtel") else "JIO POSTPAID"
        return f"BIL/ONL/{_ref(rng)}/{brand}/{int(rng.integers(10**9, 10**10))}"
    if desc == "Spotify":
        return f"ACH D- SPOTIFY INDIA PVT LTD-{int(rng.integers(10**6, 10**7))}"
    if desc == "OTT subscriptions":
        return _pick(rng, [lambda: _upi(rng, "DR", "NETFLIX COM", "ICIC", "netflix.autopay@icici", "Mandate execute"),
                           lambda: _upi(rng, "DR", "JIOHOTSTAR", "YESB", "jiohotstar@ybl", "Autopay")])()
    if desc == "Canteen / food":
        return _upi(rng, "DR", _pick(rng, ["SHIV SHAKTI CANTEEN", "GUPTA TEA STALL", "DOON CAFE", "MOMO POINT"]),
                    "PUNB", _qr(rng), _pick(rng, ["Payment", "chai", "UPI"]))
    if desc == "Food delivery":
        return _merchant(rng, d, FOOD_APPS)
    if desc in ("Groceries (Blinkit)", "Groceries"):
        return _merchant(rng, d, GROCERY_APPS)
    if desc == "Auto / bus":
        if rng.random() < 0.5:
            return _people(rng, ["SURESH KUMAR", "MOHD SALIM", "VIKRAM NEGI"], "SBIN", ["auto", "Payment", "UPI"])
        return _upi(rng, "DR", "UTTARAKHAND TRANSPORT CORPN", "SBIN", "utc.ticket@sbi", "Ticket")
    if desc == "Metro / cab":
        if rng.random() < 0.35:
            metro = "DELHI METRO RAIL CORP" if persona == "salaried" else "MAHA METRO PUNE"
            return _upi(rng, "DR", metro, "SBIN", "metro.recharge@sbi", "Card recharge")
        return _merchant(rng, d, TRAVEL_CITY)
    if desc == "Flight home":
        return _upi(rng, "DR", "INTERGLOBE AVIATION LTD", "HDFC", "indigo.pay@hdfcbank", "PNR X7K2QL")
    if desc in ("Myntra / shopping", "Shopping"):
        return _merchant(rng, d, SHOPPING)
    if desc == "Books & semester supplies":
        return _upi(rng, "DR", "DOON BOOK HOUSE", "SBIN", _qr(rng), "books sem")
    if desc in ("Movie / outing", "Weekend outing"):
        name, bank, vpa, notes = _pick(rng, OUTINGS)
        return _upi(rng, "DR", name, bank, vpa(rng) if callable(vpa) else vpa, _pick(rng, notes))
    raise KeyError(f"No narration format for {persona}/{desc}")


def add_narrations(persona: str, txns: pd.DataFrame) -> pd.DataFrame:
    """Return a copy with `narration` (what a bank shows) and `true_category` (for grading)."""
    rng = np.random.default_rng({"student": 101, "salaried": 202, "shop": 303, "trader": 404}[persona])
    out = txns.copy()
    out["narration"] = [_line(persona, r.description, r.amount, r.date, rng) for r in out.itertuples()]
    out["true_category"] = [canonical(c, a) for c, a in zip(out["category"], out["amount"])]
    return out
