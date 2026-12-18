import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft, ArrowRight, Briefcase, ChartCandlestick, Check, Coins, Gem, GraduationCap, HeartHandshake, House, Info,
  Landmark, Laptop, Lock, Package, PiggyBank, Plus, Receipt, ShieldCheck, Store, Trash2, TrendingUp, Tv, UserRound,
  Users, Wallet, X, Zap,
} from "lucide-react";
import { api, inr } from "../lib";

/* ------------------------------------------------------------- vocabulary --- */

const INCOME = {
  salary: ["Salary", Briefcase, "fixed"],
  family: ["Money from family", Users, "fixed"],
  business: ["Business sales", Store, "daily"],
  freelance: ["Freelance / gig", Laptop, "irregular"],
  rent: ["Rent received", House, "fixed"],
  other: ["Other income", Coins, "fixed"],
};
const BILLS = {
  rent: ["Rent", House], emi: ["Loan EMI", Landmark], bills: ["Electricity, phone, internet", Zap],
  insurance: ["Insurance", ShieldCheck], education: ["Fees / education", GraduationCap], family: ["Money sent home", HeartHandshake],
  subscriptions: ["Subscriptions", Tv], business_costs: ["Business stock & supplies", Package], staff: ["Staff wages", UserRound],
  other: ["Other fixed payment", Receipt],
};
const HOLD = [
  ["bank", "Bank balance today", Landmark, "The account SafeGrow reads. Required."],
  ["fd", "Fixed deposits (FD / RD)", Lock], ["gold", "Gold", Gem], ["pf", "PF / EPF / PPF", PiggyBank],
  ["mutual_funds", "Mutual funds / stocks", TrendingUp], ["cash", "Cash at home", Wallet],
  ["trading", "Left in a trading app", ChartCandlestick, "Used by your Calm Twin."],
];
const MONTHS = (() => {
  const out = [];
  for (let y = 2025, m = 7; y < 2027; m === 12 ? (y++, m = 1) : m++) out.push(`${y}-${String(m).padStart(2, "0")}`);
  return out;
})();
const monthName = (s) => new Date(`${s}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });

const BLANK = {
  name: "", age: 25, city: "",
  incomes: [{ kind: "salary", amount: 0, day: 1 }],
  bills: [{ kind: "rent", amount: 0, day: 3 }],
  everyday: 0,
  holdings: { bank: 0, fd: 0, gold: 0, pf: 0, mutual_funds: 0, cash: 0, trading: 0 },
  sip: { amount: 0, day: 7, paused_from: null, restarted: null },
  trading: { monthly: 0, since: null, got_back: 0.2 },
};
// starting points shaped like the four demo people (round numbers, easy to change)
export const TEMPLATES = [
  ["Student", "student", { name: "", age: 20, incomes: [{ kind: "family", amount: 12000, day: 1 }],
    bills: [{ kind: "bills", amount: 300, day: 4 }, { kind: "education", amount: 800, day: 18 }, { kind: "subscriptions", amount: 120, day: 12 }],
    everyday: 9000, holdings: { bank: 75000 } }],
  ["First job", "salaried", { name: "", age: 23, incomes: [{ kind: "salary", amount: 58000, day: 1 }],
    bills: [{ kind: "rent", amount: 16000, day: 3 }, { kind: "family", amount: 8000, day: 5 }, { kind: "bills", amount: 2100, day: 10 }],
    everyday: 17000, holdings: { bank: 120000, fd: 50000 } }],
  ["Shop owner", "shop", { name: "", age: 38, incomes: [{ kind: "business", amount: 120000 }],
    bills: [{ kind: "business_costs", amount: 82000 }, { kind: "rent", amount: 6000, day: 1 }, { kind: "staff", amount: 9000, day: 1 },
      { kind: "family", amount: 15000, day: 1 }, { kind: "bills", amount: 2400, day: 9 }],
    everyday: 0, holdings: { bank: 160000, gold: 150000 } }],
  ["Trades F&O", "trader", { name: "", age: 24, incomes: [{ kind: "salary", amount: 52000, day: 1 }],
    bills: [{ kind: "rent", amount: 14000, day: 3 }, { kind: "family", amount: 5000, day: 5 }, { kind: "bills", amount: 1400, day: 10 }],
    everyday: 12000, holdings: { bank: 60000, trading: 20000 },
    sip: { amount: 5000, day: 7, paused_from: "2026-03", restarted: "2026-11" }, trading: { monthly: 8500, since: "2025-09", got_back: 0.2 } }],
];
const fromTemplate = (t) => ({ ...BLANK, ...t, holdings: { ...BLANK.holdings, ...t.holdings }, sip: { ...BLANK.sip, ...t.sip },
  trading: { ...BLANK.trading, ...t.trading } });

const STEPS = ["About you", "Money in", "Money out", "Where it's kept", "Habits"];

/** monthly money in / out / left, the same way the engine will see it */
export function summarise(p) {
  const income = p.incomes.reduce((a, i) => a + (+i.amount || 0), 0);
  const fixed = p.bills.reduce((a, b) => a + (+b.amount || 0), 0);
  const trading = (+p.trading.monthly || 0) * (1 - (+p.trading.got_back || 0));
  const out = fixed + (+p.everyday || 0) + (+p.sip.amount || 0) + trading;
  const total = Object.values(p.holdings).reduce((a, v) => a + (+v || 0), 0);
  return { income, fixed, out, left: income - out, total };
}

/* --------------------------------------------------------------- builder --- */

/** "Use my own numbers": five short steps; the answers stay in this browser. */
export default function ProfileBuilder({ open, initial, onClose, onSaved, wide }) {
  const [p, setP] = useState(() => (initial ? fromTemplate(initial) : null));
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  useEffect(() => { if (open) { setP(initial ? fromTemplate(initial) : null); setStep(0); setErr(null); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);

  const sum = useMemo(() => (p ? summarise(p) : null), [p]);
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const problem = !p ? null
    : step === 0 && !p.name.trim() ? "Add a name (any name is fine)."
      : step === 1 && sum.income <= 0 ? "Add at least one amount of money coming in."
        : null;

  const save = async () => {
    setBusy(true); setErr(null);
    try {
      const clean = {
        ...p, name: p.name.trim() || "Me",
        incomes: p.incomes.filter((i) => +i.amount > 0).map((i) => ({ ...i, amount: +i.amount, day: INCOME[i.kind][2] === "fixed" ? +i.day || 1 : null })),
        bills: p.bills.filter((b) => +b.amount > 0).map((b) => ({ ...b, amount: +b.amount, day: +b.day || 1 })),
        everyday: +p.everyday || 0,
        holdings: Object.fromEntries(Object.entries(p.holdings).map(([k, v]) => [k, +v || 0])),
        sip: +p.sip.amount > 0 ? { ...p.sip, amount: +p.sip.amount } : { amount: 0, day: 7, paused_from: null, restarted: null },
        trading: +p.trading.monthly > 0 ? { ...p.trading, monthly: +p.trading.monthly } : { monthly: 0, since: null, got_back: 0.2 },
      };
      const res = await api.custom(clean);
      onSaved(clean, res);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0b1f44]/50 backdrop-blur-sm sm:items-center sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div role="dialog" aria-modal="true" aria-label="Use my own numbers"
            className={`flex h-[100dvh] w-full flex-col overflow-hidden bg-canvas sm:h-[min(860px,94dvh)] sm:rounded-[28px] ${wide ? "sm:max-w-[1080px]" : "sm:max-w-[560px]"}`}
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: "spring", damping: 26, stiffness: 260 }}>
            {/* header */}
            <div className="flex items-center gap-3 border-b border-slate-200/70 bg-white px-5 py-4">
              <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white"><UserRound size={20} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-bold text-navy">Use my own numbers</p>
                <p className="text-[12.5px] text-mute">{p ? `Step ${step + 1} of ${STEPS.length} · ${STEPS[step]}` : "Pick a starting point, then change anything"}</p>
              </div>
              <button onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full text-navy hover:bg-canvas"><X size={20} /></button>
            </div>
            {p && (
              <div className="flex gap-1.5 bg-white px-5 pb-3">
                {STEPS.map((s, i) => (
                  <button key={s} onClick={() => i < step && setStep(i)} aria-label={s}
                    className={`h-1.5 flex-1 rounded-full transition ${i <= step ? "bg-violet-500" : "bg-slate-200"}`} />
                ))}
              </div>
            )}

            <div className="flex min-h-0 flex-1">
              <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-5">
                {!p ? <Start onPick={(t) => setP(fromTemplate(t))} /> : (
                  <>
                    {step === 0 && <About p={p} set={set} />}
                    {step === 1 && <MoneyIn p={p} set={set} />}
                    {step === 2 && <MoneyOut p={p} set={set} />}
                    {step === 3 && <Kept p={p} set={set} />}
                    {step === 4 && <Habits p={p} set={set} />}
                  </>
                )}
              </div>
              {wide && p && <aside className="hidden w-[330px] shrink-0 border-l border-slate-200/70 bg-white p-6 sm:block"><Summary p={p} sum={sum} /></aside>}
            </div>

            {p && (
              <div className="border-t border-slate-200/70 bg-white px-5 py-3">
                {!wide && <MiniSummary sum={sum} />}
                {(problem || err) && <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-[12.5px] font-semibold text-amber-700">{err ?? problem}</p>}
                <div className="flex items-center gap-3">
                  <button onClick={() => (step ? setStep(step - 1) : setP(null))}
                    className="flex items-center gap-1.5 rounded-full px-4 py-3 text-[14.5px] font-bold text-navy ring-1 ring-slate-200 hover:bg-canvas">
                    <ArrowLeft size={16} /> Back
                  </button>
                  {step < STEPS.length - 1 ? (
                    <button disabled={!!problem} onClick={() => setStep(step + 1)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-full bg-navy py-3 text-[15px] font-bold text-white disabled:opacity-40">
                      Next: {STEPS[step + 1]} <ArrowRight size={16} />
                    </button>
                  ) : (
                    <button disabled={busy || !!problem} onClick={save}
                      className="flex flex-1 items-center justify-center gap-2 rounded-full bg-grow py-3 text-[15px] font-bold text-white shadow-[0_10px_24px_-10px_rgba(18,161,80,.9)] disabled:opacity-50">
                      {busy ? <span className="size-5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : <Check size={18} />} See my plan
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ steps --- */

function Start({ onPick }) {
  return (
    <div>
      <h2 className="text-[22px] font-bold leading-tight text-navy">Start from someone like you</h2>
      <p className="mt-1 text-[14px] text-ink/75">Pick the closest one. You'll change every number in the next steps.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {TEMPLATES.map(([label, key, t]) => {
          const s = summarise(fromTemplate(t));
          return (
            <button key={key} onClick={() => onPick(t)}
              className="rounded-2xl bg-white p-4 text-left ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:ring-violet-400">
              <p className="text-[16px] font-bold text-navy">{label}</p>
              <p className="mt-1 text-[12.5px] text-mute">{inr(s.income)} in · {inr(s.out)} out a month</p>
            </button>
          );
        })}
        <button onClick={() => onPick({})} className="rounded-2xl border-2 border-dashed border-slate-300 p-4 text-left hover:border-violet-400 sm:col-span-2">
          <p className="flex items-center gap-2 text-[16px] font-bold text-navy"><Plus size={17} /> Start blank</p>
          <p className="mt-1 text-[12.5px] text-mute">Every number starts at zero.</p>
        </button>
      </div>
      <Privacy />
    </div>
  );
}

function Privacy() {
  return (
    <p className="mt-6 flex gap-2 rounded-2xl bg-white/70 p-3.5 text-[12.5px] leading-snug text-mute">
      <Info size={15} className="mt-px shrink-0 text-violet-500" />
      <span>Your answers are saved only in this browser. The SafeGrow server uses them to work out your plan and keeps them in memory, not on disk. They are never sent to any AI model. Don't enter account numbers or passwords: we never ask for them.</span>
    </p>
  );
}

function About({ p, set }) {
  return (
    <div className="space-y-4">
      <Title t="About you" s="Only used to label your plan and to know how many years Future You has." />
      <Field label="Name"><input value={p.name} maxLength={30} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Meera" className={INPUT} autoFocus /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Age"><input type="number" min={15} max={80} value={p.age} onChange={(e) => set("age", Math.max(15, Math.min(80, +e.target.value || 15)))} className={INPUT} /></Field>
        <Field label="City (optional)"><input value={p.city} maxLength={40} onChange={(e) => set("city", e.target.value)} placeholder="e.g. Indore" className={INPUT} /></Field>
      </div>
      <Privacy />
    </div>
  );
}

function MoneyIn({ p, set }) {
  const rows = p.incomes;
  const upd = (i, patch) => set("incomes", rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  return (
    <div>
      <Title t="Money coming in" s="Every source, as a usual month. Add as many as you have." />
      <div className="mt-4 space-y-3">
        {rows.map((r, i) => {
          const timing = INCOME[r.kind][2];
          return (
            <Row key={i} onRemove={rows.length > 1 ? () => set("incomes", rows.filter((_, k) => k !== i)) : null}>
              <KindPicker kinds={INCOME} value={r.kind} onChange={(kind) => upd(i, { kind })} />
              <div className="mt-3 grid grid-cols-[1fr_auto] items-end gap-3">
                <Field label={timing === "daily" ? "Sales in a usual month" : "Amount a month"}>
                  <Money value={r.amount} onChange={(v) => upd(i, { amount: v })} />
                </Field>
                {timing === "fixed" ? <DayPick value={r.day ?? 1} onChange={(d) => upd(i, { day: d })} label="Comes on" />
                  : <p className="pb-3 text-[12px] text-mute">{timing === "daily" ? "Comes in every day" : "A few times a month"}</p>}
              </div>
            </Row>
          );
        })}
      </div>
      {rows.length < 8 && <AddButton onClick={() => set("incomes", [...rows, { kind: "freelance", amount: 0, day: 1 }])}>Add another source</AddButton>}
    </div>
  );
}

function MoneyOut({ p, set }) {
  const rows = p.bills;
  const upd = (i, patch) => set("bills", rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  return (
    <div>
      <Title t="Money going out" s="Fixed payments on a set day, then everything else you spend in a usual month." />
      <div className="mt-4 space-y-3">
        {rows.map((r, i) => (
          <Row key={i} onRemove={() => set("bills", rows.filter((_, k) => k !== i))}>
            <KindPicker kinds={BILLS} value={r.kind} onChange={(kind) => upd(i, { kind })} />
            <div className="mt-3 grid grid-cols-[1fr_auto] items-end gap-3">
              <Field label="Amount a month"><Money value={r.amount} onChange={(v) => upd(i, { amount: v })} /></Field>
              {r.kind === "business_costs" ? <p className="pb-3 text-[12px] text-mute">Bought twice a week</p>
                : <DayPick value={r.day ?? 1} onChange={(d) => upd(i, { day: d })} label="Paid on" />}
            </div>
          </Row>
        ))}
      </div>
      {rows.length < 15 && <AddButton onClick={() => set("bills", [...rows, { kind: "emi", amount: 0, day: 5 }])}>Add a fixed payment</AddButton>}

      <div className="mt-6 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <Field label="Everyday spending in a usual month">
          <Money value={p.everyday} onChange={(v) => set("everyday", v)} />
        </Field>
        <p className="mt-2 text-[12px] leading-snug text-mute">Food, groceries, travel, shopping, outings. We spread it across the month the way real UPI spending looks, with more around Diwali.</p>
      </div>
    </div>
  );
}

function Kept({ p, set }) {
  return (
    <div>
      <Title t="Where your money is kept" s="Today's amounts. Leave anything you don't have at zero." />
      <div className="mt-4 space-y-2.5">
        {HOLD.map(([k, label, Icon, hint]) => (
          <div key={k} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${k === "bank" ? "bg-navy text-white" : "bg-canvas text-navy"}`}><Icon size={19} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold">{label}</p>
              {hint && <p className="text-[11.5px] text-mute">{hint}</p>}
            </div>
            <div className="w-[150px]"><Money value={p.holdings[k]} onChange={(v) => set("holdings", { ...p.holdings, [k]: v })} small /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Habits({ p, set }) {
  const sip = p.sip, tr = p.trading;
  const s = (patch) => set("sip", { ...sip, ...patch });
  const t = (patch) => set("trading", { ...tr, ...patch });
  const paused = !!sip.paused_from;
  return (
    <div className="space-y-5">
      <Title t="Investing habits" s="Leave at zero if you don't do these. Your Calm Twin is built from them." />
      <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <p className="flex items-center gap-2 text-[15px] font-bold text-navy"><TrendingUp size={17} /> Monthly SIP</p>
        <div className="mt-3 grid grid-cols-[1fr_auto] items-end gap-3">
          <Field label="SIP amount"><Money value={sip.amount} onChange={(v) => s({ amount: v })} /></Field>
          <DayPick value={sip.day} onChange={(d) => s({ day: d })} label="Paid on" />
        </div>
        {+sip.amount > 0 && (
          <div className="mt-4">
            <Toggle on={paused} onChange={(v) => s(v ? { paused_from: "2026-03", restarted: null } : { paused_from: null, restarted: null })}>
              I stopped it for a while
            </Toggle>
            {paused && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Field label="Stopped in"><MonthPick value={sip.paused_from} onChange={(v) => s({ paused_from: v })} /></Field>
                <Field label="Started again in">
                  <MonthPick value={sip.restarted} allowNone="Still stopped" after={sip.paused_from} onChange={(v) => s({ restarted: v })} />
                </Field>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
        <p className="flex items-center gap-2 text-[15px] font-bold text-navy"><ChartCandlestick size={17} /> Trading app (F&O, intraday, crypto)</p>
        <Field label="Money sent to the trading app in a usual month" className="mt-3"><Money value={tr.monthly} onChange={(v) => t({ monthly: v })} /></Field>
        {+tr.monthly > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="Started in"><MonthPick value={tr.since} allowNone="Before Jul 2025" onChange={(v) => t({ since: v })} /></Field>
            <Field label={`Came back to bank: ${Math.round(tr.got_back * 100)}%`}>
              <input type="range" min={0} max={100} step={5} value={Math.round(tr.got_back * 100)} aria-label="Share that came back"
                onChange={(e) => t({ got_back: +e.target.value / 100 })} className="range red mt-3" style={{ "--p": `${tr.got_back * 100}%` }} />
            </Field>
          </div>
        )}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- summary --- */

function Summary({ p, sum }) {
  const bars = [["Money in", sum.income, "bg-grow"], ["Money out", sum.out, "bg-rose-500"]];
  const max = Math.max(sum.income, sum.out, 1);
  return (
    <div>
      <p className="text-[12px] font-bold uppercase tracking-wider text-mute">Your month</p>
      <div className="mt-3 space-y-3">
        {bars.map(([l, v, c]) => (
          <div key={l}>
            <div className="flex justify-between text-[13.5px]"><span>{l}</span><b>{inr(v)}</b></div>
            <div className="mt-1 h-2.5 rounded-full bg-canvas"><motion.div className={`h-full rounded-full ${c}`} animate={{ width: `${(v / max) * 100}%` }} /></div>
          </div>
        ))}
      </div>
      <div className={`mt-4 rounded-2xl p-4 ${sum.left >= 0 ? "bg-grow-soft" : "bg-rose-50"}`}>
        <p className="text-[12.5px] text-mute">{sum.left >= 0 ? "Left over each month" : "Short each month"}</p>
        <p className={`text-[26px] font-extrabold ${sum.left >= 0 ? "text-grow" : "text-rose-600"}`}>{inr(Math.abs(sum.left))}</p>
        <p className="text-[12px] leading-snug text-mute">
          {sum.left >= 0 ? "SafeGrow finds how much of this is safe to grow." : "You're spending savings. SafeGrow will keep more emergency money."}
        </p>
      </div>
      <p className="mt-6 text-[12px] font-bold uppercase tracking-wider text-mute">All your money</p>
      <p className="text-[24px] font-extrabold text-navy">{inr(sum.total)}</p>
      <div className="mt-2 space-y-1.5">
        {HOLD.filter(([k]) => +p.holdings[k] > 0).map(([k, label, Icon]) => (
          <div key={k} className="flex items-center gap-2 text-[13px]"><Icon size={14} className="text-mute" /><span className="flex-1">{label}</span><b>{inr(p.holdings[k])}</b></div>
        ))}
      </div>
    </div>
  );
}

function MiniSummary({ sum }) {
  return (
    <div className="mb-2.5 flex justify-between gap-2 text-[12px]">
      <span>In <b className="text-grow">{inr(sum.income)}</b></span>
      <span>Out <b className="text-rose-600">{inr(sum.out)}</b></span>
      <span>{sum.left >= 0 ? "Left" : "Short"} <b className={sum.left >= 0 ? "text-navy" : "text-rose-600"}>{inr(Math.abs(sum.left))}</b></span>
    </div>
  );
}

/* ------------------------------------------------------------ small parts --- */

const INPUT = "w-full rounded-xl bg-white px-3.5 py-3 text-[15px] font-semibold text-ink ring-1 ring-slate-200 outline-none focus:ring-2 focus:ring-violet-400";

function Title({ t, s }) {
  return (<div><h2 className="text-[22px] font-bold leading-tight text-navy">{t}</h2><p className="mt-1 text-[14px] text-ink/75">{s}</p></div>);
}

function Field({ label, children, className = "" }) {
  return (<label className={`block ${className}`}><span className="mb-1.5 block text-[12.5px] font-semibold text-mute">{label}</span>{children}</label>);
}

const nf = new Intl.NumberFormat("en-IN");
function Money({ value, onChange, small }) {
  return (
    <div className={`flex items-center rounded-xl bg-white ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-violet-400 ${small ? "px-3 py-2" : "px-3.5 py-3"}`}>
      <span className="mr-1 font-semibold text-mute">₹</span>
      <input inputMode="numeric" value={+value ? nf.format(value) : ""} placeholder="0"
        onChange={(e) => onChange(Math.min(99999999, +e.target.value.replace(/[^\d]/g, "") || 0))}
        className={`w-full min-w-0 bg-transparent font-semibold text-ink outline-none ${small ? "text-right text-[14px]" : "text-[15px]"}`} />
    </div>
  );
}

function DayPick({ value, onChange, label }) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(+e.target.value)} className={`${INPUT} w-[104px] py-[11px]`}>
        {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}{[1, 21].includes(d) ? "st" : [2, 22].includes(d) ? "nd" : [3, 23].includes(d) ? "rd" : "th"}</option>)}
      </select>
    </Field>
  );
}

function MonthPick({ value, onChange, allowNone, after }) {
  const list = after ? MONTHS.filter((m) => m > after) : MONTHS;
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={`${INPUT} py-[11px]`}>
      {allowNone && <option value="">{allowNone}</option>}
      {list.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
    </select>
  );
}

function KindPicker({ kinds, value, onChange }) {
  const ref = useRef(null);
  useEffect(() => {      // keep the chosen chip in view when the chips scroll sideways (phones)
    const box = ref.current, on = box?.querySelector("[data-on=true]");
    if (box && on) box.scrollLeft = Math.max(0, on.offsetLeft - box.offsetLeft - 8);
  }, [value]);
  return (
    <div ref={ref} className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {Object.entries(kinds).map(([k, [label, Icon]]) => (
        <button key={k} type="button" data-on={value === k} onClick={() => onChange(k)}
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition ${value === k ? "bg-violet-600 text-white" : "bg-canvas text-ink/80 hover:bg-violet-50"}`}>
          <Icon size={14} /> {label}
        </button>
      ))}
    </div>
  );
}

function Row({ children, onRemove }) {
  return (
    <div className="relative rounded-2xl bg-white p-4 pr-12 ring-1 ring-slate-200">
      {children}
      {onRemove && <button onClick={onRemove} aria-label="Remove" className="absolute right-2.5 top-2.5 grid size-8 place-items-center rounded-full text-mute hover:bg-rose-50 hover:text-rose-600"><Trash2 size={16} /></button>}
    </div>
  );
}

function AddButton({ onClick, children }) {
  return (
    <button onClick={onClick} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 py-3 text-[14px] font-bold text-navy hover:border-violet-400">
      <Plus size={16} /> {children}
    </button>
  );
}

function Toggle({ on, onChange, children }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex items-center gap-3 text-[14px] font-semibold">
      <span className={`relative h-6 w-11 rounded-full transition ${on ? "bg-violet-600" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </span>
      {children}
    </button>
  );
}
