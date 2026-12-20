const nf = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹ with Indian digit grouping: 102000 -> ₹1,02,000 */
export const inr = (x) => (x < 0 ? "-₹" : "₹") + nf.format(Math.round(Math.abs(x)));

/** Short form for chart axes: ₹48k, ₹1.6L */
export const inrShort = (x) =>
  x >= 1e5 ? `₹${(x / 1e5).toFixed(1).replace(/\.0$/, "")}L` : x >= 1e3 ? `₹${Math.round(x / 1e3)}k` : `₹${Math.round(x)}`;

export const monthsTxt = (m) => `${m} month${m === 1 ? "" : "s"}`;

export const DEFAULT_SETTINGS = { months_cover: 2, inflation: 0.04, savings_rate: 0.027, liquid_rate: 0.065 };

/* ---- custom account: the user's own answers live in this browser only ---- */
const CUSTOM_STORE = "safegrow.custom.v1";
export const loadCustom = () => { try { return JSON.parse(localStorage.getItem(CUSTOM_STORE)) ?? null; } catch { return null; } };
export const saveCustom = (profile) => localStorage.setItem(CUSTOM_STORE, JSON.stringify(profile));
export const clearCustom = () => localStorage.removeItem(CUSTOM_STORE);
export const isCustom = (key) => typeof key === "string" && key.startsWith("custom-");

async function registerCustom(profile) {
  const r = await fetch("/api/custom", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profile) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = Array.isArray(body.detail) ? body.detail.map((d) => `${d.loc?.slice(1).join(" › ")}: ${d.msg}`).join("; ") : body.detail;
    throw new Error(msg || `Could not save your numbers (${r.status})`);
  }
  return body;
}

/** fetch + JSON; if the server restarted and forgot a custom account (410), send the saved answers again once. */
async function call(path, init) {
  let r = await fetch(path, init);
  if (r.status === 410 && loadCustom()) {
    await registerCustom(loadCustom());
    r = await fetch(path, init);
  }
  if (!r.ok) throw new Error(`${path.split("/").slice(0, 3).join("/")} failed (${r.status})`);
  return r.json();
}
const post = (path, body) => call(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  personas: () => call("/api/personas"),
  plan: (persona, s) => post("/api/plan", { persona, ...s }),
  backtest: (persona, s) => post("/api/backtest", { persona, ...s }),
  options: (sip_monthly, lumpsum) => post("/api/options", { sip_monthly, lumpsum }),
  twin: (persona, s, trading_value) => post("/api/twin", { persona, ...s, trading_value }),
  picks: (persona, s, months = 18, spare = null) => post("/api/picks", { persona, ...s, months, spare }),
  future: (persona) => call(`/api/future/${persona}`),
  ai: (persona) => call(`/api/ai/${persona}`),
  custom: registerCustom,
};

/** "2026-03" -> "Mar 2026"; a list of months -> "Mar–Oct 2026" when they run in a row. */
export const ym = (s) => new Date(`${s}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
export const monthSpan = (list) => {
  if (!list?.length) return "";
  if (list.length === 1) return ym(list[0]);
  const [a, b] = [ym(list[0]), ym(list[list.length - 1])];
  return a.slice(-4) === b.slice(-4) ? `${a.slice(0, -5)}–${b}` : `${a} – ${b}`;
};

export const pct = (x, digits = 1) => {
  if (x == null) return "–";
  const s = Math.abs(x * 100).toFixed(digits);
  if (Number(s) === 0) return `${s}%`; // avoid "−0.0%"
  return `${x > 0 ? "+" : "−"}${s}%`;
};

export const monthYear = (iso) => new Date(iso).toLocaleDateString("en-IN", { month: "short", year: "numeric" });

export const roundDown = (x, step) => Math.floor(x / step) * step;

/** Which option to recommend for the monthly SIP, from the two-question check. */
export function recommend(risk) {
  if (!risk) return { key: "index", why: "" };
  if (risk.horizon === "short")
    return { key: "liquid", why: "You may need this money within 3 years. Stock prices can fall a lot in that time, so the steady liquid fund fits better." };
  if (risk.horizon === "mid")
    return { key: "balanced", why: "For 3–5 years, a balanced fund gives you stocks for growth, with safer debt to soften the falls." };
  if (risk.reaction === "sell")
    return { key: "balanced", why: "Big falls would worry you. A balanced fund usually falls less than a pure stock fund, so it's easier to stay invested." };
  return { key: "index", why: "You have 5+ years and can sit through falls. A Nifty 50 index fund has the best long-run growth here, at low cost." };
}

export const SIP_REASON = {
  build_buffer_first: "First, let's fill up your emergency money. Then you can start investing every month.",
  surplus_not_steady: "Your monthly savings go up and down a lot right now. Let's look again in a couple of months.",
  surplus_too_small: "You're saving a little each month. You can still start small whenever you feel ready.",
};
