import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { X } from "lucide-react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, inr, inrShort } from "../lib";

/** Walk-forward backtest of the emergency-money model, plus how every number is made. */
export default function JudgesModal({ personaKey, settings, data, options, onClose }) {
  const [bt, setBt] = useState(null);
  const [err, setErr] = useState(null);
  const [ai, setAi] = useState(null);
  useEffect(() => { api.ai(personaKey).then(setAi).catch(() => setAi(null)); }, [personaKey]);
  useEffect(() => {
    api.backtest(personaKey, settings).then(setBt).catch((e) => setErr(e.message));
  }, [personaKey, settings]);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <motion.div className="fixed inset-0 z-[100] grid place-items-center bg-[#0b1526]/55 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose}>
      <motion.div role="dialog" aria-label="How we tested it" onClick={(e) => e.stopPropagation()}
        initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
        className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[24px] font-extrabold text-navy">How we tested it</h2>
            <p className="text-[14px] text-mute">For {data.persona.name} · {data.persona.role}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full bg-canvas"><X size={20} /></button>
        </div>

        <h3 className="mt-6 text-[16px] font-bold">1. Does the emergency money really cover a month?</h3>
        <p className="mt-1 text-[14px] leading-relaxed text-ink/80">
          {bt ? <>At {bt.series.length} start dates over ~10 months</> : "At ~60 start dates over ~10 months"} we size a <b>1-month</b> buffer using
          only the past 180 days, then compare it with the actual {bt?.target ?? "spending"} in the next 30 days. Two simple rules are the baselines.
        </p>
        {err && <p className="mt-3 text-rose-600">{err}</p>}
        {bt && (
          <>
            <table className="mt-3 w-full text-left text-[14px]">
              <thead className="text-[12px] uppercase tracking-wide text-mute">
                <tr><th className="py-2">Method</th><th>Months covered</th><th>Avg shortfall</th><th>Avg extra kept</th></tr>
              </thead>
              <tbody>
                {bt.summary.map((r) => (
                  <tr key={r.Method} className={`border-t border-slate-100 ${r.Method === "SafeGrow" ? "font-bold text-navy" : ""}`}>
                    <td className="py-2">{r.Method}</td><td>{r.covered_pct}%</td><td>{inr(r.avg_short)}</td><td>{inr(r.avg_extra)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bt.series} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="#eef1f5" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(d) => new Date(d).toLocaleDateString("en-IN", { month: "short", year: "2-digit" })} tick={{ fontSize: 11 }} minTickGap={30} />
                  <YAxis tickFormatter={inrShort} tick={{ fontSize: 11 }} width={50} />
                  <Tooltip formatter={(v) => inr(v)} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line dataKey="actual" name="Actual next 30 days" stroke="#8A94A6" dot={false} strokeWidth={2} />
                  <Line dataKey="safegrow" name="SafeGrow buffer" stroke="#00BAF2" dot={false} strokeWidth={2.5} />
                  <Line dataKey="last_month" name="Baseline: last month" stroke="#FF8A00" dot={false} strokeWidth={1.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        <h3 className="mt-7 text-[16px] font-bold">2. How the monthly SIP amount is chosen</h3>
        <p className="mt-1 text-[14px] leading-relaxed text-ink/80">
          From the last 6 complete calendar months: emergency money must already be in place, money must be left over in at least 4 of 6 months,
          and we suggest {data.persona.mode === "business" ? "30%" : "half"} of the <b>median</b> surplus (median ignores one-off spikes like a flight or semester fees).
          Bad months are covered by the emergency money, and a SIP can be paused, so the SIP doesn't need a second safety margin.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-[13.5px]">
            <thead className="text-[12px] uppercase tracking-wide text-mute"><tr><th className="py-1.5">Month</th><th>In</th><th>Out</th><th>Left over</th></tr></thead>
            <tbody>
              {data.sip.months.map((m) => (
                <tr key={m.month} className="border-t border-slate-100">
                  <td className="py-1.5">{m.month}</td><td>{inr(m.income)}</td><td>{inr(m.spend)}</td>
                  <td className={m.net >= 0 ? "text-grow" : "text-rose-600"}>{inr(m.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[13.5px]">Median left over: <b>{inr(data.sip.median_surplus)}</b> → suggested SIP <b>{inr(data.sip.monthly_sip)}/month</b>.</p>
        </div>

        <h3 className="mt-7 text-[16px] font-bold">3. Where past returns come from</h3>
        <p className="mt-1 text-[14px] leading-relaxed text-ink/80">
          Real daily NAV history published by AMFI (via mfapi.in), one long-running example fund per category, Regular plan, Growth option.
          Every return, worst fall and loss probability is computed from these files, not typed in. Face-value changes in the raw data are corrected automatically.
        </p>
        {options && (
          <ul className="mt-2 space-y-1 text-[13px] text-ink/80">
            {Object.values(options).map((o) => (
              <li key={o.key}>• <b>{o.name}</b>: {o.example_fund}, scheme {o.scheme_code}, {o.data.from} to {o.data.to}</li>
            ))}
          </ul>
        )}

        <AiReader ai={ai} />

        <h3 className="mt-7 text-[16px] font-bold">Honest limits</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-[14px] leading-relaxed text-ink/80">
          <li>Bank transactions are simulated by the same team that built the model, so the backtest is likely optimistic. The pilot re-runs it on real, consented Account Aggregator data.</li>
          <li>Real life has job losses and medical bills the simulation doesn't contain.</li>
          <li>The 160 test bank lines were written by us, in formats and with merchants the demo data doesn't use. Real statements will be messier; the pilot measures accuracy on consented real lines.</li>
          <li>One example fund stands in for each category; other funds in the category will differ.</li>
          <li>SafeGrow suggests a category and an amount from the user's cash flow, not a specific scheme. Legal review of the SEBI Investment Adviser boundary is needed before launch.</li>
        </ul>
      </motion.div>
    </motion.div>
  );
}

const METHOD_NAME = {
  rules: "Hand-written rules only",
  qwen: "Small laptop model alone (Qwen)",
  gemini: "Gemini 2.5 Flash alone",
  "hybrid-qwen": "Rules first, Qwen for the rest",
  "hybrid-gemini": "Rules first, Gemini for the rest",
};
const pc = (x) => (x == null ? "–" : `${(x * 100).toFixed(1)}%`);

/** 4. How the bank lines were read: the measured accuracy of each method, and a sample for this person. */
function AiReader({ ai }) {
  if (!ai) return null;
  const rows = Object.values(ai.results ?? {});
  return (
    <>
      <h3 className="mt-7 text-[16px] font-bold">4. How the AI reads bank statements</h3>
      <p className="mt-1 text-[14px] leading-relaxed text-ink/80">
        Bank lines look like <code className="rounded bg-canvas px-1 text-[12.5px]">UPI/DR/4128…/NEXTBILLION TECHNOLOGY/…/Add money to stocks</code>.
        Each line is sorted into one of 23 categories; trading-app and SIP lines drive the Calm Twin. We compared hand-written rules, a small
        model that runs on a laptop (Qwen 2.5, 3B) and Google's Gemini 2.5 Flash, alone and behind the rules. Any AI answer that contradicts
        the money's direction (e.g. "Salary" on money going out) is rejected. Every method was scored on 160 held-out lines it had never seen,
        and the app uses the best one.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="text-mute">
            <tr><th className="py-1.5 pr-3 font-semibold">Method</th><th className="pr-3 font-semibold">Correct</th><th className="pr-3 font-semibold">Macro-F1</th><th className="pr-3 font-semibold">Hard lines</th><th className="font-semibold">Demo data</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.method} className={r.method === ai.method ? "bg-grow-soft/60 font-semibold" : ""}>
                <td className="py-1.5 pr-3">{METHOD_NAME[r.method] ?? r.method}{r.method === ai.method && <span className="ml-1 text-grow">· used</span>}</td>
                <td className="pr-3">{pc(r.test?.accuracy)}</td>
                <td className="pr-3">{r.test?.macro_f1?.toFixed(2) ?? "–"}</td>
                <td className="pr-3">{pc(r.test_by_difficulty?.hard)}</td>
                <td>{pc(r.demo?.accuracy)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-ink/75">
        Gemini alone beats rules-first: once the model is strong, the rules become the weak link. The small laptop model alone is worse
        than plain rules. Demo bank lines are simulated, so sending them to Gemini's free tier is fine; real statements would need a paid,
        no-training agreement. {ai.custom
          ? <>This is a custom account: the person told us what each of its {ai.lines} lines is, so the AI reader isn't used and nothing is sent to any model.</>
          : <>For this person, {ai.lines} bank lines were read and {pc(ai.agreement)} match the true labels.</>}
      </p>
      {ai.sample?.length > 0 && (
        <ul className="mt-2 space-y-1 rounded-2xl bg-canvas p-3 text-[12px]">
          {ai.sample.slice(0, 6).map((x, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className={x.correct ? "text-grow" : "text-rose-600"}>{x.correct ? "✓" : "✗"}</span>
              <span className="min-w-0 flex-1 truncate font-mono text-ink/70" title={x.line}>{x.line}</span>
              <span className="shrink-0 font-semibold">{x.category}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
