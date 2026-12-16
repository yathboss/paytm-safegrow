import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRight, ArrowUpRight, CalendarClock, Coins, Droplets, Info, LineChart, Lock, Receipt, Scale,
  Sparkles, TrendingDown, TrendingUp, Wallet,
} from "lucide-react";
import { Area, Bar, BarChart, Cell, ComposedChart, LabelList, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BottomCTA, Button, Card, Chip, Range, RiskMeter, TopBar } from "../components/ui";
import { inr, inrShort, monthYear, pct, recommend, SIP_REASON } from "../lib";

export const OPTION_ICON = { liquid: Droplets, index: TrendingUp, balanced: Scale, gold: Coins };
const OPTION_TINT = {
  liquid: "bg-sky-100 text-sky-700", index: "bg-violet-100 text-violet-700",
  balanced: "bg-teal-100 text-teal-700", gold: "bg-amber-100 text-amber-700",
};
const ORDER = ["index", "balanced", "gold", "liquid"];

/* ------------------------------------------------------------ risk check -- */
const QUESTIONS = [
  {
    id: "horizon", q: "When might you need this money?", sub: "Money for stocks should be money you can leave alone.",
    answers: [
      ["short", "Within 3 years", "e.g. a phone, a trip, college fees"],
      ["mid", "In 3 to 5 years", "e.g. a bike, a wedding, a course"],
      ["long", "Not for 5+ years", "e.g. a house, retirement, kids' future"],
    ],
  },
  {
    id: "reaction", q: "Your ₹10,000 drops to ₹7,000 in a bad year. What do you do?", sub: "There's no wrong answer. This happens to every stock investor sometimes.",
    answers: [
      ["sell", "Take it all out", "I can't sleep with losses"],
      ["wait", "Wait for it to come back", "Markets go up and down"],
      ["buy", "Put in a little more", "Things are cheaper now"],
    ],
  },
];

export function RiskCheck({ back, onDone }) {
  const [i, setI] = useState(0);
  const [ans, setAns] = useState({});
  const q = QUESTIONS[i];
  const pick = (v) => {
    const next = { ...ans, [q.id]: v };
    setAns(next);
    setTimeout(() => (i + 1 < QUESTIONS.length ? setI(i + 1) : onDone(next)), 220);
  };
  return (
    <div className="pb-8">
      <TopBar title="Quick check · 2 questions" onBack={i ? () => setI(i - 1) : back} />
      <div className="mx-5 mt-1 flex gap-1.5">
        {QUESTIONS.map((_, j) => <span key={j} className={`h-1.5 flex-1 rounded-full ${j <= i ? "bg-brand" : "bg-slate-200"}`} />)}
      </div>
      <motion.div key={i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} className="px-5 pt-6">
        <p className="text-[13px] font-semibold text-brand">Question {i + 1} of {QUESTIONS.length}</p>
        <h2 className="mt-1 text-[22px] font-bold leading-snug text-navy">{q.q}</h2>
        <p className="mt-1.5 text-[14px] text-mute">{q.sub}</p>
        <div className="mt-5 space-y-3">
          {q.answers.map(([v, t, d]) => (
            <motion.button key={v} whileTap={{ scale: 0.98 }} onClick={() => pick(v)}
              className={`flex w-full items-center gap-3 rounded-2xl bg-white p-4 text-left ring-2 transition ${ans[q.id] === v ? "ring-brand" : "ring-transparent"}`}>
              <div className="flex-1">
                <p className="text-[15.5px] font-semibold">{t}</p>
                <p className="text-[13px] text-mute">{d}</p>
              </div>
              <span className={`grid size-6 place-items-center rounded-full border-2 ${ans[q.id] === v ? "border-brand bg-brand" : "border-slate-300"}`}>
                {ans[q.id] === v && <i className="size-2 rounded-full bg-white" />}
              </span>
            </motion.button>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

/* --------------------------------------------------------------- options -- */
function scaledSip(o, amt) {
  const k = amt / o.sip.monthly;
  return { invested: o.sip.invested * k, value: o.sip.value * k };
}

export function Options({ data, options, risk, back, go, sipAmount, onRetake }) {
  const rec = recommend(risk);
  const s = data.sip;
  const [stocksNote, setStocksNote] = useState(false);
  if (!options) return <div className="p-10 text-center text-mute">Loading options…</div>;
  const keys = [rec.key, ...ORDER.filter((k) => k !== rec.key)];
  return (
    <div className="pb-8">
      <TopBar title="Monthly investing" onBack={back} />

      <div className="mx-4 mt-1 rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-500 p-5 text-white">
        {s.monthly_sip > 0 ? (
          <>
            <p className="text-[13px] text-white/80">Based on what you save, you can invest about</p>
            <p className="mt-1 text-[32px] font-extrabold leading-tight">{inr(s.monthly_sip)}<span className="text-[16px] font-semibold text-white/80"> / month</span></p>
            <p className="mt-1 text-[13px] leading-snug text-white/80">You can change this on the next screen, and pause or stop any month.</p>
          </>
        ) : (
          <>
            <p className="text-[18px] font-bold">Not the right time to start yet</p>
            <p className="mt-1 text-[13.5px] leading-snug text-white/85">{SIP_REASON[s.reason]} Here's what's possible when you're ready.</p>
          </>
        )}
      </div>

      {rec.why && (
        <div className="mx-4 mt-3 flex gap-3 rounded-2xl bg-brand-soft p-3.5 text-[13.5px] leading-snug text-navy">
          <Sparkles size={18} className="mt-0.5 shrink-0" />
          <div>
            {rec.why}
            <button onClick={onRetake} className="ml-1 font-semibold underline underline-offset-2">Change answers</button>
          </div>
        </div>
      )}

      <p className="mx-5 mt-5 text-[13px] font-semibold uppercase tracking-wide text-mute">
        If you had invested {inr(sipAmount)}/month for 5 years
      </p>
      {keys.map((k, i) => {
        const o = options[k];
        const Icon = OPTION_ICON[k];
        const sip = scaledSip(o, sipAmount);
        const up = sip.value >= sip.invested;
        return (
          <motion.button key={k} onClick={() => go("option", { key: k })} whileTap={{ scale: 0.985 }}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
            className={`mx-4 mt-3 block w-[calc(100%-2rem)] rounded-3xl bg-white p-4 text-left shadow-[0_1px_3px_rgba(0,46,110,.06)] ${k === rec.key ? "ring-2 ring-brand" : ""}`}>
            {k === rec.key && <Chip tone="brand" className="mb-2"><Sparkles size={12} /> Best fit for you</Chip>}
            <div className="flex items-start gap-3">
              <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${OPTION_TINT[k]}`}><Icon size={21} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-bold">{o.name}</p>
                <p className="text-[13px] leading-snug text-mute">{o.tagline}</p>
                <div className="mt-1.5"><RiskMeter level={o.risk} label={o.risk_label} /></div>
              </div>
              <ArrowRight size={18} className="mt-1 text-mute" />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-canvas px-3 py-2">
                <p className="text-[11px] text-mute">You put in {inrShort(sip.invested)}, now</p>
                <p className={`text-[17px] font-bold ${up ? "text-grow" : "text-rose-600"}`}>{inr(sip.value)}</p>
              </div>
              <div className="rounded-2xl bg-canvas px-3 py-2">
                <p className="text-[11px] text-mute">Biggest fall ever</p>
                <p className={`text-[17px] font-bold ${o.worst_fall.fall_pct < -0.01 ? "text-rose-600" : "text-grow"}`}>
                  {o.worst_fall.fall_pct < -0.01 ? pct(o.worst_fall.fall_pct, 0) : "Almost none"}
                </p>
              </div>
            </div>
          </motion.button>
        );
      })}

      <Card className="mt-4 border border-dashed border-slate-300 bg-transparent shadow-none">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-navy"><LineChart size={19} /></span>
          <div className="flex-1">
            <p className="text-[15px] font-bold">Want to buy single company shares?</p>
            <p className="mt-0.5 text-[13px] leading-snug text-mute">
              You can, in Paytm Money. Picking single companies is riskier than a fund, so SafeGrow doesn't recommend specific stocks.
            </p>
            <button onClick={() => setStocksNote(true)} className="mt-2 inline-flex items-center gap-1 text-[13.5px] font-bold text-brand">Explore stocks <ArrowUpRight size={15} /></button>
            {stocksNote && <p className="mt-1.5 text-[12px] text-mute">In the real app this opens Paytm Money's stocks section. It's outside this demo.</p>}
          </div>
        </div>
      </Card>
      <p className="mx-6 mt-3 text-[11.5px] leading-snug text-mute">
        Past results use real NAV history of one example fund per category. Mutual fund investments are subject to market risks. Past returns don't guarantee future returns.
      </p>
    </div>
  );
}

/* ---------------------------------------------------------- option detail -- */
export function OptionDetail({ params, data, options, risk, back, sipAmount, setSipAmount, onStart }) {
  const o = options?.[params.key];
  if (!o) return null;
  const Icon = OPTION_ICON[o.key];
  const suggested = data.sip.monthly_sip;
  const max = Math.max(5000, Math.ceil((suggested * 3) / 500) * 500);
  const k = sipAmount / o.sip.monthly;
  const invested = o.sip.invested * k;
  const value = o.sip.value * k;
  const gain = value - invested;
  const path = o.sip.path.map((p) => ({ ...p, invested: p.invested * k, value: p.value * k }));
  const wf = o.worst_fall;
  const rec = recommend(risk).key === o.key;
  // bars get a minimum height so a 0% result is still visible (and labelled)
  const lossData = o.loss_chance.map((l) => ({ name: `${l.years} yr${l.years > 1 ? "s" : ""}`, loss: Math.round(l.loss_pct * 100), bar: Math.max(Math.round(l.loss_pct * 100), 0.6) }));

  return (
    <div>
      <TopBar title={o.name} onBack={back} />

      <Card className="mt-1">
        <div className="flex items-start gap-3">
          <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${OPTION_TINT[o.key]}`}><Icon size={24} /></span>
          <div className="flex-1">
            {rec && <Chip tone="brand" className="mb-1"><Sparkles size={12} /> Best fit for you</Chip>}
            <p className="text-[19px] font-bold leading-tight">{o.name}</p>
            <p className="text-[12.5px] text-mute">{o.category}</p>
            <div className="mt-1.5"><RiskMeter level={o.risk} label={o.risk_label} /></div>
          </div>
        </div>
        <p className="mt-3 text-[14px] leading-relaxed text-ink/85">{o.what_it_is}</p>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-semibold text-mute">Invest every month</p>
          {suggested > 0 && sipAmount !== suggested && (
            <button onClick={() => setSipAmount(suggested)} className="text-[12.5px] font-semibold text-brand">Use suggested {inr(suggested)}</button>
          )}
        </div>
        <p className="mt-1 text-[34px] font-extrabold tracking-tight text-violet-700">{inr(sipAmount)}<span className="text-[15px] font-semibold text-mute"> / month</span></p>
        <div className="mt-2"><Range value={sipAmount} min={500} max={max} step={100} onChange={setSipAmount} tone="blue" label="Monthly amount" /></div>
        {suggested > 0 && <p className="mt-2 text-[12.5px] text-mute">Suggested for you: {inr(suggested)}, about {data.persona.mode === "business" ? "a third" : "half"} of what you usually save.</p>}
      </Card>

      <Card>
        <h3 className="text-[15px] font-bold text-navy">If you had started 5 years ago</h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-canvas p-3">
            <p className="text-[12px] text-mute">You'd have put in</p>
            <p className="text-[19px] font-bold">{inr(invested)}</p>
          </div>
          <div className={`rounded-2xl p-3 ${gain >= 0 ? "bg-grow-soft" : "bg-rose-50"}`}>
            <p className="text-[12px] text-mute">It would be worth</p>
            <p className={`text-[19px] font-bold ${gain >= 0 ? "text-grow" : "text-rose-600"}`}>{inr(value)}</p>
          </div>
        </div>
        <p className={`mt-2 text-[13.5px] font-semibold ${gain >= 0 ? "text-grow" : "text-rose-600"}`}>
          {gain >= 0 ? "+" : ""}{inr(gain)} ({pct(gain / invested)}) on top of your money
        </p>
        <div className="mt-3 h-[150px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={path} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="sipFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#12A150" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#12A150" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" tickFormatter={(d) => d.slice(0, 4)} interval={11} tick={{ fontSize: 11, fill: "#6b7587" }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={inrShort} tick={{ fontSize: 11, fill: "#6b7587" }} axisLine={false} tickLine={false} width={46} />
              <Tooltip formatter={(v, n) => [inr(v), n === "value" ? "Worth" : "Put in"]} labelFormatter={(d) => monthYear(`${d}-01`)} />
              <Area type="monotone" dataKey="value" stroke="#12A150" strokeWidth={2} fill="url(#sipFill)" />
              <Line type="monotone" dataKey="invested" stroke="#8A94A6" strokeDasharray="4 4" dot={false} strokeWidth={1.5} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-1 flex gap-4 text-[12px]">
          <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-grow" /> Worth</span>
          <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 border-t-2 border-dashed border-mute" /> Money put in</span>
        </div>
      </Card>

      <Card>
        <h3 className="text-[15px] font-bold text-navy">Yearly growth (past)</h3>
        <div className="mt-3 grid grid-cols-4 gap-1.5 text-center">
          {["1y", "3y", "5y", "10y"].map((y) => {
            const r = o.returns[y];
            return (
              <div key={y} className="rounded-2xl bg-canvas px-1 py-2.5">
                <p className={`text-[15px] font-bold ${r == null ? "text-mute" : r >= 0 ? "text-grow" : "text-rose-600"}`}>{pct(r)}</p>
                <p className="text-[11px] text-mute">{y === "1y" ? "last year" : `per yr, ${y.replace("y", "")} yrs`}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <h3 className="text-[15px] font-bold text-navy">The ups and downs, honestly</h3>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-grow-soft p-3">
            <p className="flex items-center gap-1 text-[12px] text-mute"><TrendingUp size={13} /> Best year</p>
            <p className="text-[19px] font-bold text-grow">{pct(o.best_year.ret, 0)}</p>
            <p className="text-[11.5px] text-mute">{o.best_year.year}</p>
          </div>
          <div className="rounded-2xl bg-rose-50 p-3">
            <p className="flex items-center gap-1 text-[12px] text-mute"><TrendingDown size={13} /> Worst year</p>
            <p className={`text-[19px] font-bold ${o.worst_year.ret < 0 ? "text-rose-600" : "text-grow"}`}>{pct(o.worst_year.ret, 0)}</p>
            <p className="text-[11.5px] text-mute">{o.worst_year.year}</p>
          </div>
        </div>
        <p className="mt-3 text-[13.5px] leading-relaxed">
          Lost money in <b>{o.loss_years} of {o.total_years}</b> years.
          {wf.fall_pct < -0.05 && (
            <> Its biggest fall was <b className="text-rose-600">{pct(wf.fall_pct, 0)}</b>, from {monthYear(wf.peak)} to {monthYear(wf.bottom)}.{" "}
              {wf.recovered
                ? <>It took <b>{wf.months_to_recover} months</b> to climb back.</>
                : <>It <b>hasn't fully recovered yet</b>.</>}</>
          )}
        </p>
        {wf.fall_pct < -0.05 && (
          <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2.5 text-[13px] leading-snug text-amber-800">
            In money terms: {inr(10000)} could have looked like <b>{inr(10000 * (1 + wf.fall_pct))}</b> for a while. Only invest money you can leave alone through a fall like this.
          </p>
        )}
      </Card>

      {o.key !== "liquid" && (
        <Card>
          <h3 className="text-[15px] font-bold text-navy">Staying longer lowers the chance of a loss</h3>
          <p className="mt-1 text-[13px] text-mute">How often investors ended with less than they put in, by how long they stayed (every start month since {o.data.from.slice(0, 4)}):</p>
          <div className="mt-2 h-[150px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lossData} margin={{ top: 18, right: 4, left: -24, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#1b2430" }} axisLine={false} tickLine={false} />
                <YAxis hide domain={[0, (m) => Math.max(m, 10)]} />
                <Bar dataKey="bar" radius={[8, 8, 4, 4]}>
                  {lossData.map((d) => <Cell key={d.name} fill={d.loss >= 20 ? "#E5484D" : d.loss >= 5 ? "#F5A524" : "#12A150"} />)}
                  <LabelList dataKey="loss" position="top" formatter={(v) => `${v}%`} style={{ fontSize: 12, fontWeight: 700, fill: "#1b2430" }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-1 text-[12.5px] text-mute">That's why we suggest staying at least <b>{o.min_years} years</b>.</p>
        </Card>
      )}

      <Card>
        {[
          [Wallet, "Get money back", o.access],
          [Lock, "Lock-in", "None. Pause or stop your SIP any month."],
          [CalendarClock, "Stay invested for", o.min_years ? `At least ${o.min_years} years` : "Any time"],
          [Receipt, "Tax", o.tax],
        ].map(([I, l, v]) => (
          <div key={l} className="flex gap-3 border-b border-dashed border-slate-200 py-2.5 last:border-0">
            <I size={18} className="mt-0.5 shrink-0 text-navy" />
            <div><p className="text-[12px] text-mute">{l}</p><p className="text-[14px] leading-snug">{v}</p></div>
          </div>
        ))}
      </Card>

      <p className="mx-6 mt-3 flex gap-1.5 text-[11px] leading-snug text-mute">
        <Info size={13} className="mt-px shrink-0" />
        Past data from {o.example_fund}, {o.data.from} to {o.data.to}, {o.data.source}. This example is not a recommendation of that specific fund. Mutual fund investments are subject to market risks; past returns don't guarantee future returns.
      </p>

      <BottomCTA note="You can pause, change or stop any month. No penalty.">
        <Button variant="primary" onClick={() => onStart(o.key)}>
          Start {inr(sipAmount)}/month {o.key === "liquid" ? "top-up" : "SIP"}
        </Button>
      </BottomCTA>
    </div>
  );
}
