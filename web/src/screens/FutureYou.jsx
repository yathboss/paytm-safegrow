import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Info, Pause, Play, SlidersHorizontal, Sprout } from "lucide-react";
import { Area, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BottomCTA, Button, Card, Range, TopBar, useDesktop } from "../components/ui";
import { AiSays } from "../components/AiOrb";
import { PERSONA_STYLE } from "../components/ui";
import { inr, inrShort } from "../lib";

const SCEN = [["conservative", "Careful"], ["moderate", "Typical"], ["optimistic", "Good"]];

/** Money built by investing `monthly` for `years` (end-of-year values, index 0 = today). */
function curve(monthly, years, rate, stepUp) {
  const r = (1 + rate) ** (1 / 12) - 1;
  let v = 0, amt = monthly;
  const out = [0];
  for (let y = 0; y < years; y++) {
    for (let m = 0; m < 12; m++) v = v * (1 + r) + amt;
    out.push(v);
    amt *= 1 + stepUp;
  }
  return out;
}

/**
 * What a path of habits adds up to, from one pot of monthly money (what leaves the account today + what stays):
 * invested money grows at the fund's rate, trading money mostly doesn't come back,
 * and whatever the plan doesn't use stays in the bank at the savings rate.
 */
function path({ sip, trading }, pot, years, rate, bankRate, stepUp, kept) {
  const inv = curve(sip, years, rate, stepUp);
  const bank = curve(Math.max(0, pot - sip - trading), years, bankRate, stepUp);
  return inv.map((v, y) => v + bank[y] + trading * 12 * y * kept);
}

/** Future You: today's habits vs better habits, from the person's own bank lines and real index history. */
export default function FutureYou({ data, twin, future, back, onStart, settings }) {
  const desk = useDesktop();
  if (!future) {
    return (
      <div className="min-h-full">
        {!desk && <TopBar title="Meet Future You" onBack={back} />}
        <div className="grid h-80 place-items-center"><span className="size-9 animate-spin rounded-full border-4 border-grow border-t-transparent" /></div>
      </div>
    );
  }
  return <Inner data={data} twin={twin} future={future} back={back} onStart={onStart} settings={settings} desk={desk} />;
}

function Inner({ data, twin, future, back, onStart, settings, desk }) {
  const age = future.age;
  const now = future.habits;
  const current = { sip: now.current_sip, trading: now.trading_monthly };
  // the monthly pot: what leaves the account today (SIP + trading) plus what stayed in the bank over the last year
  const outNow = current.sip + current.trading;
  const pot = outNow + (now.bank_saving ?? 0);
  // better habits: trading money goes to the index fund instead; at least the app's suggested SIP, never more than the pot
  const target = Math.max(data.sip.monthly_sip, outNow);
  const better = { sip: Math.round((pot > 0 ? Math.min(target, pot) : target) / 100) * 100, trading: 0 };

  const [years, setYears] = useState(age < 33 ? 35 - age : 10);
  const [plan, setPlan] = useState(better);
  const [scen, setScen] = useState("moderate");
  const [stepUp, setStepUp] = useState(0);
  const [todayMoney, setTodayMoney] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [tRaw, setT] = useState(0);                   // where on the time track the user is pointing
  const [playing, setPlaying] = useState(false);

  // what the person keeps of trading money, from their own history (default 10% if we can't tell)
  const tr = twin?.parts?.trading;
  const kept = tr && tr.net_sent > 0 ? Math.min(1, Math.max(0, 1 - tr.lost / tr.net_sent)) : 0.1;
  const range = future.returns[String(Math.min(years, 25))];
  const defl = (y) => (todayMoney ? (1 + settings.inflation) ** -y : 1);

  const rows = useMemo(() => {
    const at = (p, s) => path(p, pot, years, range[s], settings.savings_rate, stepUp, kept);
    const cur = at(current, scen), mine = at(plan, scen), lo = at(plan, "conservative"), hi = at(plan, "optimistic");
    const curLo = at(current, "conservative"), curHi = at(current, "optimistic");
    return Array.from({ length: years + 1 }, (_, y) => ({
      y, label: `${age + y}`,
      current: cur[y] * defl(y), mine: mine[y] * defl(y), band: [lo[y] * defl(y), hi[y] * defl(y)],
      curLo: curLo[y] * defl(y), curHi: curHi[y] * defl(y), lo: lo[y] * defl(y), hi: hi[y] * defl(y),
    }));
  }, [years, plan, scen, stepUp, kept, range, todayMoney, pot, settings.savings_rate]); // eslint-disable-line react-hooks/exhaustive-deps

  const end = rows[rows.length - 1];
  const bestEnd = path(better, pot, years, range[scen], settings.savings_rate, stepUp, kept)[years] * defl(years);
  // how good the chosen plan is: -1 = today's habits or worse (worried), 1 = "better habits" or more (delighted)
  const clamp = (x) => Math.max(-1, Math.min(1, x));
  const spread = bestEnd - end.current;
  const outPlan = plan.sip + plan.trading;
  const over = Math.max(0, outPlan - pot);                      // more than the person has spare each month
  const fit = spread > 1000
    ? clamp((2 * (end.mine - end.current)) / spread - 1)
    : clamp((end.mine / Math.max(end.current, 1)) * 4 - 3);   // already on good habits: stay happy unless they cut back
  // a plan the money can't cover isn't a happy future: a SIP that's too big is the one that stops
  const quality = over > 0 ? Math.min(fit, -0.4) : fit;
  // always inside [0, years]: animation frames can land a hair before the start time
  const t = Math.max(0, Math.min(years, Number.isFinite(tRaw) ? tRaw : 0));
  const progress = years ? t / years : 0;
  const mood = progress * quality;
  const faceSize = (desk ? 78 : 64) + progress * (desk ? 52 : 36);

  // pointing at the future: interpolate the numbers along the track
  const lerp = (k) => {
    const i = Math.max(0, Math.min(Math.floor(t), years - 1)), f = t - i;
    return rows[i][k] + (rows[Math.min(i + 1, years)][k] - rows[i][k]) * f;
  };
  const mineNow = lerp("mine"), curNow = lerp("current");

  // "time travel" auto-play for demos
  const raf = useRef(0);
  useEffect(() => {
    if (!playing) return;
    const start = performance.now(), from = t >= years ? 0 : t;
    const step = (ts) => {
      const nt = Math.max(from, Math.min(years, from + ((ts - start) / 3200) * years));
      setT(nt);
      if (nt < years) raf.current = requestAnimationFrame(step);
      else setPlaying(false);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setT((x) => Math.min(x, years)); }, [years]);

  const diff = end.mine - end.current;
  const diffLo = end.lo - end.curLo, diffHi = end.hi - end.curHi;
  const preset = plan.sip === better.sip && plan.trading === 0 ? "better" : plan.sip === current.sip && plan.trading === current.trading ? "current" : "custom";

  const track = (
    <Card className={desk ? "!p-8" : ""}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-wider text-mute">Drag to meet Future You</p>
          <p className="text-[13px] text-ink/70">You can't change your past. You can meet your future first.</p>
        </div>
        <button onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Time travel"}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-navy px-3.5 py-2 text-[13px] font-bold text-white">
          {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? "Pause" : "Time travel"}
        </button>
      </div>

      <div className={`relative mt-4 ${desk ? "h-[230px]" : "h-[200px]"}`}>
        {/* the walking Future You */}
        <motion.div className="absolute bottom-[46px] -translate-x-1/2" style={{ left: `calc(${faceSize / 2 + 8}px + ${progress} * (100% - ${faceSize + 16}px))` }}>
          <FutureFace mood={mood} size={faceSize} personaKey={data.persona.key} />
          <p className="mt-1 text-center text-[12.5px] font-bold text-navy">{t < 0.05 ? "You today" : `You at ${Math.floor(age + t)}`}</p>
        </motion.div>
        {/* the track */}
        <div className="absolute inset-x-0 bottom-0">
          <input type="range" min={0} max={years} step={0.05} value={t} aria-label="Point to a year in the future"
            onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }}
            className="range blue" style={{ "--p": `${progress * 100}%` }} />
          <div className="mt-1.5 flex justify-between text-[11.5px] font-semibold text-mute"><span>Today · {age}</span><span>Age {age + years}</span></div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-rose-50 p-3">
          <p className="text-[11.5px] font-bold uppercase tracking-wide text-rose-600">Today's habits</p>
          <p className="text-[22px] font-extrabold text-ink">{inrShort(curNow)}</p>
        </div>
        <div className={`rounded-2xl p-3 transition-colors ${quality >= 0 ? "bg-grow-soft" : "bg-rose-50"}`}>
          <p className={`text-[11.5px] font-bold uppercase tracking-wide ${quality >= 0 ? "text-grow" : "text-rose-600"}`}>Your new plan</p>
          <p className="text-[22px] font-extrabold text-ink">{inrShort(mineNow)}</p>
        </div>
      </div>
    </Card>
  );

  const tip = over > 0
    ? `This needs ${inr(over)} a month more than you have spare (${inr(pot)}). A SIP that's too big is the one that stops. Try a smaller amount.`
    : preset === "better" && current.trading > 0
      ? `Same ${inr(outNow)} leaves your account every month. It just goes into the index fund instead of trading.`
      : preset === "better"
        ? `${inr(plan.sip)} a month fits the ${inr(pot)} you have spare. The rest stays in your bank.`
        : plan.trading > 0 && quality < 0.5
          ? "Future You looks worried. Try moving the trading money into monthly investing."
          : quality < -0.3
            ? `Your spare ${inr(pot)} a month mostly sits in the bank at ${(settings.savings_rate * 100).toFixed(1)}%. Try investing part of it.`
            : "Nice. Drag the time track to watch this plan grow.";

  const result = (
    <Card className={desk ? "!p-8" : ""}>
      <p className="text-[13px] text-mute">At {age + years}, {SCEN.find(([k]) => k === scen)[1].toLowerCase()} markets{todayMoney ? ", in today's money" : ""}</p>
      {over > 0 ? (
        <>
          <p className="text-[30px] font-extrabold leading-tight tracking-tight text-amber-600">Doesn't fit yet</p>
          <p className="text-[13.5px] text-ink/75">
            This plan needs {inr(outPlan)} a month, but you have about {inr(pot)} spare. The numbers below assume money you don't have.
          </p>
        </>
      ) : Math.abs(diff) < 1000 ? (
        <>
          <p className="text-[34px] font-extrabold leading-tight tracking-tight text-navy">{inrShort(end.mine)}</p>
          <p className="text-[13.5px] text-ink/75">Same as today's habits. Change one habit below.</p>
        </>
      ) : (
        <>
          <p className={`text-[34px] font-extrabold leading-tight tracking-tight ${diff >= 0 ? "text-grow" : "text-rose-600"}`}>
            {diff >= 0 ? "+" : "−"}{inr(Math.round(Math.abs(diff) / 1000) * 1000)}
          </p>
          <p className="text-[13.5px] text-ink/75">
            {diff >= 0 ? "more" : "less"} from your new plan · range {inrShort(Math.min(Math.abs(diffLo), Math.abs(diffHi)))} to {inrShort(Math.max(Math.abs(diffLo), Math.abs(diffHi)))}
          </p>
        </>
      )}
      <div className="mt-4 overflow-hidden rounded-2xl ring-1 ring-slate-100">
        <table className="w-full text-[13px]">
          <thead className="bg-canvas text-mute">
            <tr><th className="px-3 py-2 text-left font-semibold"></th><th className="px-3 py-2 text-right font-semibold">Today's habits</th><th className="px-3 py-2 text-right font-semibold">New plan</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr><td className="px-3 py-2">Invest each month</td><td className="px-3 text-right">{inr(current.sip)}</td><td className="px-3 text-right font-bold text-grow">{inr(plan.sip)}</td></tr>
            <tr><td className="px-3 py-2">Trading each month</td><td className="px-3 text-right text-rose-600">{inr(current.trading)}</td><td className="px-3 text-right font-bold">{inr(plan.trading)}</td></tr>
            <tr><td className="px-3 py-2">Stays in your bank</td><td className="px-3 text-right">{inr(Math.max(0, pot - outNow))}</td><td className={`px-3 text-right font-bold ${over > 0 ? "text-amber-600" : ""}`}>{over > 0 ? `${inr(over)} short` : inr(pot - outPlan)}</td></tr>
            <tr><td className="px-3 py-2 font-semibold">At {age + years}</td><td className="px-3 text-right font-bold">{inrShort(end.current)}</td><td className={`px-3 text-right font-extrabold ${quality >= 0 ? "text-grow" : "text-rose-600"}`}>{inrShort(end.mine)}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="mt-5"><AiSays mood={quality > 0.5 ? "happy" : "talking"} size={42}>{tip}</AiSays></div>
    </Card>
  );

  const chart = (
    <Card className={desk ? "!p-8" : ""}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[16px] font-bold text-navy">Two futures</h3>
        <div className="flex rounded-full bg-canvas p-1 text-[12px] font-bold">
          {SCEN.map(([k, l]) => (
            <button key={k} onClick={() => setScen(k)} className={`rounded-full px-2.5 py-1 ${scen === k ? "bg-white text-navy shadow-sm" : "text-mute"}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className={`mt-3 ${desk ? "h-64" : "h-48"}`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}
            onMouseMove={(e) => { if (e?.activeTooltipIndex != null) { setPlaying(false); setT(Number(e.activeTooltipIndex)); } }}>
            <defs>
              <linearGradient id="fyBand" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#12a150" stopOpacity={0.22} /><stop offset="100%" stopColor="#12a150" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6b7587" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={18} />
            <YAxis tickFormatter={inrShort} tick={{ fontSize: 11, fill: "#6b7587" }} tickLine={false} axisLine={false} width={50} />
            <Tooltip formatter={(v, n) => (Array.isArray(v) ? [`${inrShort(v[0])} – ${inrShort(v[1])}`, "New plan range"] : [inr(v), n])}
              labelFormatter={(l) => `Age ${l}`} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
            <Area dataKey="band" stroke="none" fill="url(#fyBand)" name="New plan range" isAnimationActive={false} />
            <Line dataKey="current" name="Today's habits" stroke="#e5484d" strokeWidth={2.5} strokeDasharray="6 5" dot={false} isAnimationActive={false} />
            <Line dataKey="mine" name="New plan" stroke="#12a150" strokeWidth={3} dot={false} isAnimationActive={false} />
            <ReferenceLine x={rows[Math.round(t)]?.label} stroke="#002e6e" strokeOpacity={0.35} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
        <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-rose-500" /> Today's habits</span>
        <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-grow" /> New plan</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-4 rounded-sm bg-grow/20" /> Careful to good markets</span>
      </div>
    </Card>
  );

  const sliderStep = pot < 5000 ? 100 : 500;
  const sliderMax = Math.ceil(Math.max(pot * 1.5, outNow, better.sip, 3000) / sliderStep) * sliderStep;

  const controls = (
    <Card className={desk ? "!p-8" : ""}>
      <div className="flex items-center justify-between">
        <h3 className="text-[16px] font-bold text-navy">Your new plan</h3>
        <div className="flex rounded-full bg-canvas p-1 text-[12px] font-bold">
          {[["current", "Today's habits", current], ["better", "Better habits", better]].map(([k, l, v]) => (
            <button key={k} onClick={() => setPlan(v)} className={`rounded-full px-2.5 py-1 ${preset === k ? "bg-white text-navy shadow-sm" : "text-mute"}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="mt-4 space-y-4">
        <PotBar pot={pot} sip={plan.sip} trading={plan.trading} />
        <Slider label="Invest every month" value={plan.sip} min={0} max={sliderMax} step={sliderStep} fmt={inr} tone=""
          onChange={(v) => setPlan((p) => ({ ...p, sip: v }))} />
        <Slider label="Trading every month" value={plan.trading} min={0} max={sliderMax} step={sliderStep} fmt={inr} tone="red"
          onChange={(v) => setPlan((p) => ({ ...p, trading: v }))} />
        <Slider label="Years" value={years} min={1} max={25} step={1} fmt={(v) => `${v} years · age ${age + v}`} tone="blue" onChange={setYears} />
      </div>
      <button onClick={() => setAdvanced((a) => !a)} className="mt-4 flex items-center gap-1.5 text-[13px] font-semibold text-brand">
        <SlidersHorizontal size={14} /> {advanced ? "Hide" : "More"} options
      </button>
      <AnimatePresence initial={false}>
        {advanced && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-3 space-y-4">
              <Slider label="Raise it every year (salary growth)" value={stepUp * 100} min={0} max={15} step={1} fmt={(v) => `${v}%`} tone="blue" onChange={(v) => setStepUp(v / 100)} />
              <label className="flex items-center justify-between text-[13.5px]">
                <span>Show in today's money ({(settings.inflation * 100).toFixed(1)}% price rise)</span>
                <input type="checkbox" checked={todayMoney} onChange={(e) => setTodayMoney(e.target.checked)} className="size-4 accent-[#12a150]" />
              </label>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );

  const note = (
    <p className={`${desk ? "" : "mx-6 mt-4"} flex gap-2 text-[11.5px] leading-snug text-mute`}>
      <Info size={14} className="mt-px shrink-0" />
      <span>
        A projection, not a promise. Market ranges are what the {future.fund} actually did over every {range.measured_years}-year period
        from {range.from} to {range.to} ({range.windows} periods): careful {(range.conservative * 100).toFixed(1)}%,
        typical {(range.moderate * 100).toFixed(1)}%, good {(range.optimistic * 100).toFixed(1)}% a year.
        {(current.trading > 0 || plan.trading > 0) && <> Trading assumes you keep {Math.round(kept * 100)}% of what you put in{tr?.net_sent > 0 ? ", like your own history" : ""}.</>}
        {" "}Spare money is what stayed in your bank each month over the last year, plus any SIP and trading; what a plan doesn't use stays in the bank at {(settings.savings_rate * 100).toFixed(1)}%.
        {" "}Your habits come from your bank lines. Money you already have, tax and fees are left out.
      </span>
    </p>
  );

  if (desk) {
    return (
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-7">{track}</div>
        <div className="col-span-5">{result}</div>
        <div className="col-span-7">{chart}</div>
        <div className="col-span-5">{controls}</div>
        <div className="col-span-12 flex items-center justify-between gap-6">
          {note}
          <Button variant="grow" className="!w-auto shrink-0 px-8" onClick={onStart}><Sprout size={19} /> Start my new plan</Button>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-full">
      <TopBar title="Meet Future You" onBack={back} />
      {track}
      {result}
      {chart}
      {controls}
      {note}
      <BottomCTA><Button variant="grow" onClick={onStart}><Sprout size={19} /> Start my new plan</Button></BottomCTA>
    </div>
  );
}

/** Where the spare money goes each month: invest, trading, bank, or more than there is. */
function PotBar({ pot, sip, trading }) {
  const total = Math.max(pot, sip + trading, 1);
  const bank = Math.max(0, pot - sip - trading), over = Math.max(0, sip + trading - pot);
  const w = (x) => `${(x / total) * 100}%`;
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-[13px]"><span>Spare money each month</span><b className="text-navy">{inr(pot)}</b></div>
      <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
        <span className="bg-grow transition-all" style={{ width: w(Math.min(sip, pot)) }} />
        <span className="bg-rose-500 transition-all" style={{ width: w(Math.max(0, Math.min(trading, pot - sip))) }} />
        <span className="bg-slate-300 transition-all" style={{ width: w(bank) }} />
        <span className="bg-[repeating-linear-gradient(45deg,#f59e0b_0_6px,#fcd34d_6px_12px)] transition-all" style={{ width: w(over) }} />
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11.5px] text-mute">
        <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-grow" /> Invest</span>
        <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-rose-500" /> Trading</span>
        <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-slate-300" /> Stays in bank</span>
        {over > 0 && <span className="flex items-center gap-1 font-semibold text-amber-600"><i className="size-2 rounded-full bg-amber-500" /> {inr(over)} more than you have</span>}
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, step, fmt, onChange, tone }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-[13px]"><span>{label}</span><b className="text-navy">{fmt(value)}</b></div>
      <Range value={value} min={min} max={max} step={step} tone={tone} label={label} onChange={onChange} />
    </div>
  );
}

/* ------------------------------------------------------------- Future You face --- */

const mix = (a, b, k) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(",")})`;
};

/** A face that is worried (red), unsure (grey) or delighted (green), from mood -1..1. */
export function FutureFace({ mood = 0, size = 96, personaKey }) {
  const m = Math.max(-1, Math.min(1, mood));
  const top = m >= 0 ? mix("#94a3b8", "#34d399", m) : mix("#94a3b8", "#fb7185", -m);
  const bottom = m >= 0 ? mix("#64748b", "#0e9f6e", m) : mix("#64748b", "#e11d48", -m);
  const mouthY = 64 + m * 12;                         // smile below, frown above the corners
  const Icon = (PERSONA_STYLE[personaKey] ?? PERSONA_STYLE.student).Icon;
  const happy = m > 0.78;
  const gid = `ff${useId().replace(/:/g, "")}`;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      {/* glow grows with happiness */}
      <motion.span className="absolute inset-0 rounded-full" animate={{ opacity: Math.max(0, m) }}
        style={{ boxShadow: `0 0 ${size * 0.45}px ${size * 0.1}px rgba(18,161,80,.45)` }} />
      <motion.svg viewBox="0 0 100 100" width={size} height={size} className="relative drop-shadow-md"
        animate={happy ? { rotate: [0, -4, 4, 0], y: [0, -4, 0] } : { rotate: 0, y: 0 }}
        transition={happy ? { repeat: Infinity, duration: 1.4 } : { duration: 0.3 }}>
        <defs>
          <radialGradient id={gid} cx="35%" cy="28%" r="80%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity=".55" />
            <stop offset="25%" stopColor={top} />
            <stop offset="100%" stopColor={bottom} />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="46" fill={`url(#${gid})`} stroke="white" strokeWidth="3" />
        {/* eyes */}
        {happy ? (
          <g stroke="white" strokeWidth="4.5" strokeLinecap="round" fill="none">
            <path d="M29 44 Q35 35 41 44" /><path d="M59 44 Q65 35 71 44" />
          </g>
        ) : (
          <g fill="white">
            <ellipse cx="35" cy="42" rx="4.6" ry={6 - Math.max(0, -m) * 1.5} />
            <ellipse cx="65" cy="42" rx="4.6" ry={6 - Math.max(0, -m) * 1.5} />
          </g>
        )}
        {/* worried brows */}
        {m < -0.3 && (
          <g stroke="white" strokeWidth="3" strokeLinecap="round" opacity={Math.min(1, -m)}>
            <path d="M28 33 L41 28" /><path d="M72 33 L59 28" />
          </g>
        )}
        {/* cheeks */}
        <g fill="#ff8fa3" opacity={Math.max(0, m - 0.3)}>
          <ellipse cx="24" cy="57" rx="6" ry="3.6" /><ellipse cx="76" cy="57" rx="6" ry="3.6" />
        </g>
        {/* mouth */}
        <path d={`M34 64 Q50 ${mouthY + m * 8} 66 64`} stroke="white" strokeWidth="4.5" strokeLinecap="round" fill={m > 0.5 ? "rgba(255,255,255,.95)" : "none"} />
        {/* sweat drop when worried */}
        {m < -0.45 && <path d="M80 26 q4 7 0 10 q-4 -3 0 -10z" fill="#bfe7ff" />}
      </motion.svg>
      {/* persona badge */}
      <span className="absolute -bottom-1 -right-1 grid place-items-center rounded-full bg-white text-navy shadow" style={{ width: size * 0.3, height: size * 0.3 }}>
        <Icon size={size * 0.17} />
      </span>
      {/* sparkles */}
      <AnimatePresence>
        {happy && [[-8, 8], [size - 4, 2], [size - 2, size * 0.55], [-12, size * 0.6]].map(([x, y], i) => (
          <motion.span key={i} className="absolute text-[18px] text-amber-400" style={{ left: x, top: y }}
            initial={{ scale: 0, opacity: 0 }} animate={{ scale: [0.6, 1.2, 0.8], opacity: [0, 1, 0.8], rotate: [0, 30, 0] }}
            exit={{ scale: 0, opacity: 0 }} transition={{ repeat: Infinity, duration: 1.6, delay: i * 0.25 }}>✦</motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}
