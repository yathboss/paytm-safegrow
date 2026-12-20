import { motion } from "motion/react";
import { ArrowRight, ChartCandlestick, Check, Info, Medal, PauseCircle, Share2, ShieldCheck, Sprout, TrendingDown, X } from "lucide-react";
import { Area, AreaChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FutureFace } from "./FutureYou";
import GrowPicks from "../components/GrowPicks";
import { Avatar, BottomCTA, Button, Card, Chip, Range, TopBar, TwinAvatar, useCountUp, useDesktop } from "../components/ui";
import { inr, inrShort, monthSpan, ym } from "../lib";

const LEVEL = 500; // gaps smaller than this are rounding, not a difference

/** You vs your Calm Twin: same income and spending, but it never trades, never stops its SIP and keeps its emergency money. */
export const LEVEL_GAP = LEVEL;
export const biggestCrash = (t) => (t.crashes.length ? t.crashes.reduce((a, b) => (b.fall_pct < a.fall_pct ? b : a)) : null);

export default function Twin({ data, twin, picks, go, back, tradingValue, setTradingValue, onCatchUp, onShare, onFuture }) {
  if (!twin) {
    return (
      <div className="min-h-full">
        <TopBar title="You vs your Calm Twin" onBack={back} />
        <div className="grid h-80 place-items-center"><span className="size-9 animate-spin rounded-full border-4 border-grow border-t-transparent" /></div>
      </div>
    );
  }
  const { crashes } = twin;
  const name = data.persona.name;
  const behind = twin.gap >= LEVEL;
  const ahead = twin.gap <= -LEVEL;
  const crash = crashes.length ? crashes.reduce((a, b) => (b.fall_pct < a.fall_pct ? b : a)) : null;

  return (
    <div className="min-h-full">
      <TopBar title="You vs your Calm Twin" onBack={back} right={
        <button onClick={onShare} aria-label="Share your Calm Twin card"
          className="mr-1 flex items-center gap-1.5 rounded-full bg-brand px-3.5 py-2 text-[13px] font-bold text-white shadow-[0_8px_18px_-8px_rgba(0,186,242,.9)]">
          <Share2 size={15} /> Share
        </button>} />
      <Hero data={data} twin={twin} behind={behind} ahead={ahead} />

      <Breakdown twin={twin} tradingValue={tradingValue} setTradingValue={setTradingValue} />

      <GrowPicks picks={picks} name={name} onOpen={(key) => go("option", { key })} />

      {crash && <CrashCard crash={crash} fund={twin.fund} name={name} />}

      {behind && <GrowthChart twin={twin} crash={crash} />}

      <Emergency data={data} twin={twin} />

      {onFuture && (
        <motion.button onClick={onFuture} whileTap={{ scale: 0.98 }}
          className="mx-4 mt-3 flex w-[calc(100%-2rem)] items-center gap-3 rounded-3xl bg-gradient-to-r from-[#e4f4ff] to-[#bfeafc] p-4 text-left text-navy">
          <FutureFace mood={0.9} size={50} personaKey={data.persona.key} />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-wide text-navy-2">Next: Future You</p>
            <p className="text-[15px] font-bold leading-snug">Your twin is your past. Now meet your future.</p>
          </div>
          <ArrowRight size={18} className="shrink-0" />
        </motion.button>
      )}

      <p className="mx-6 mt-4 flex gap-2 text-[11.5px] leading-snug text-mute">
        <Info size={14} className="mt-px shrink-0" />
        <span>
          Your twin uses your real bank lines, as sorted by the AI reader. Fund prices are real (AMFI NAV, up to {ym(twin.as_of.slice(0, 7))}).
          We can't see inside a trading app, so you tell us what's left there. Past returns don't promise future returns.
        </span>
      </p>

      <BottomCTA note={behind ? "Restart your monthly investing and you start matching your twin from next month." : null}>
        {behind ? (
          <Button variant="grow" onClick={onCatchUp}><Sprout size={19} /> Catch up with my twin</Button>
        ) : (
          <Button variant="ghost" onClick={back}>Back to my plan</Button>
        )}
      </BottomCTA>
    </div>
  );
}

/** Where the gap comes from (or a "nothing to catch up on" card when level). */
export function Breakdown({ twin, tradingValue, setTradingValue }) {
  const { parts } = twin;
  const behind = twin.gap >= LEVEL;
  const ahead = twin.gap <= -LEVEL;
  return (
    behind || ahead ? (
      <Card>
        <h3 className="text-[16px] font-bold text-navy">Where the gap comes from</h3>
        <div className="mt-1 divide-y divide-slate-100">
          {parts.trading.transfers > 0 && (
            <Row Icon={ChartCandlestick} tone="rose" title="Trading app" amount={parts.trading.lost}>
              You sent <b>{inr(parts.trading.sent)}</b> in {parts.trading.transfers} transfers since {ym(parts.trading.since.slice(0, 7))} and
              got <b>{inr(parts.trading.got_back)}</b> back. Your twin kept that money.
              <TradingValue value={tradingValue} onChange={setTradingValue} netSent={parts.trading.net_sent} />
            </Row>
          )}
          {parts.sip.missed.length > 0 && (
            <Row Icon={PauseCircle} tone="amber" title="SIP you paused" amount={parts.sip.growth}>
              You stopped your <b>{inr(parts.sip.amount)}/month</b> SIP for {parts.sip.missed.length} months ({monthSpan(parts.sip.missed)}).
              Your twin kept paying: {inr(parts.sip.twin_paid)} in, worth <b>{inr(parts.sip.value)}</b> today.
            </Row>
          )}
          {parts.invested_instead.amount > 0 && (
            <Row Icon={Sprout} tone="grow" title="Money it didn't trade" amount={parts.invested_instead.growth}>
              It topped up its emergency money first, then put {inr(parts.invested_instead.amount)} in a {twin.fund}.
              Worth <b>{inr(parts.invested_instead.value)}</b> today.
            </Row>
          )}
        </div>
        <div className="mt-1 flex items-center justify-between border-t-2 border-navy/10 pt-3 text-[15px] font-bold">
          <span className="text-navy">{ahead ? "You're ahead by" : "Total gap"}</span>
          <span className={ahead ? "text-grow" : "text-rose-600"}>{inr(Math.abs(twin.gap))}</span>
        </div>
      </Card>
    ) : (
      <Card className="text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-grow-soft text-grow"><Check size={26} strokeWidth={3} /></span>
        <p className="mt-3 text-[16px] font-bold text-navy">Nothing to catch up on</p>
        <p className="mt-1 text-[14px] leading-relaxed text-ink/75">
          We didn't find trading-app transfers or a paused SIP in your last {Math.round(twin.series.length)} months. Your twin did exactly what you did.
        </p>
      </Card>
    )
  );
}

export function Hero({ data, twin, behind, ahead }) {
  const n = useCountUp(Math.abs(twin.gap), 1300);
  const desk = useDesktop();
  const max = Math.max(twin.user_net, twin.twin_net, 1);
  const people = [
    { who: "You", el: <Avatar personaKey={data.persona.key} size={44} />, v: twin.user_net, bar: "bg-white/55" },
    { who: "Calm Twin", el: <TwinAvatar personaKey={data.persona.key} size={44} />, v: twin.twin_net, bar: "bg-emerald-400" },
  ];
  return (
    <div className={`${desk ? "h-full p-7" : "mx-4 mt-1 p-5"} overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b2a4a] via-navy to-[#0b5a52] text-white`}>
      <Chip tone="white">Same salary · same spending</Chip>
      <p className="mt-4 text-[13.5px] text-white/75">
        {behind ? "Your Calm Twin has" : ahead ? "You have" : "You and your Calm Twin are"}
      </p>
      {behind || ahead ? (
        <>
          <p className="text-[38px] font-extrabold leading-tight tracking-tight">{inr(n)}</p>
          <p className="text-[14px] font-semibold text-white/85">{behind ? `more than you, ${data.persona.name}` : "more than your Calm Twin"}</p>
        </>
      ) : (
        <p className="text-[34px] font-extrabold leading-tight tracking-tight">Level 🤝</p>
      )}

      <div className="mt-5 space-y-3">
        {people.map((p, i) => (
          <div key={p.who} className="flex items-center gap-3">
            {p.el}
            <div className="min-w-0 flex-1">
              <div className="flex justify-between text-[12.5px]"><span className="font-semibold">{p.who}</span><span className="font-bold">{inr(p.v)}</span></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
                <motion.div className={`h-full rounded-full ${p.bar}`} initial={{ width: 0 }}
                  animate={{ width: `${(p.v / max) * 100}%` }} transition={{ delay: 0.25 + i * 0.25, duration: 0.8 }} />
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[12.5px] leading-relaxed text-white/70">
        All money today: bank, funds{twin.parts.trading.transfers > 0 ? " and trading app" : ""}. Your twin never trades F&O,
        never stops its SIP, and always keeps its emergency money.
      </p>
      {desk && (behind || ahead) && (
        <div className="mt-6 grid grid-cols-2 gap-3">
          {[
            [twin.parts.trading.transfers, "trading-app transfers", "Your twin: 0"],
            [twin.parts.sip.missed.length, "SIP months missed", "Your twin: 0"],
          ].map(([n, l, t]) => (
            <div key={l} className="rounded-2xl bg-white/10 p-4">
              <p className="text-[34px] font-extrabold leading-none">{n}</p>
              <p className="mt-1 text-[13px] text-white/80">{l}</p>
              <p className="mt-2 inline-flex rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11.5px] font-bold text-emerald-300">{t}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const TONE = { rose: "bg-rose-50 text-rose-600", amber: "bg-amber-50 text-amber-600", grow: "bg-grow-soft text-grow" };

function Row({ Icon, tone, title, amount, children }) {
  return (
    <div className="flex gap-3 py-3.5">
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${TONE[tone]}`}><Icon size={19} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[15px] font-semibold">{title}</p>
          <p className={`shrink-0 text-[15px] font-bold ${amount >= 0 ? "text-rose-600" : "text-grow"}`}>
            {amount >= 0 ? "+" : "−"}{inr(Math.abs(amount))}
          </p>
        </div>
        <div className="mt-0.5 text-[13px] leading-relaxed text-ink/75">{children}</div>
      </div>
    </div>
  );
}

function TradingValue({ value, onChange, netSent }) {
  const max = Math.max(500, Math.ceil((netSent * 1.5) / 500) * 500);
  return (
    <div className="mt-3 rounded-2xl bg-canvas p-3">
      <div className="mb-2 flex justify-between text-[12.5px]">
        <span className="font-semibold text-ink">Left in your trading app today</span>
        <b className="text-navy">{inr(value)}</b>
      </div>
      <Range value={Math.min(value, max)} min={0} max={max} step={500} tone="blue" label="Money left in your trading app" onChange={onChange} />
      <p className="mt-1.5 text-[11.5px] text-mute">We can't see inside your trading app. Move this to match it.</p>
    </div>
  );
}

export function CrashCard({ crash, fund, name }) {
  const fell = `${Math.abs(crash.fall_pct * 100).toFixed(1)}%`;
  const you = !crash.had_sip
    ? { ok: false, Icon: X, t: "Not investing yet", d: "No SIP was running" }
    : crash.user_held
      ? { ok: true, Icon: Check, t: "Kept investing", d: "Bought cheap all the way down" }
      : { ok: false, Icon: TrendingDown, t: "Stopped the SIP", d: "Missed the cheap months" };
  const twinCol = crash.twin_held
    ? { ok: true, Icon: Check, t: "Kept investing", d: "Bought cheap all the way down" }
    : { ok: false, Icon: X, t: "Not investing yet", d: "Started after the fall" };
  const winner = crash.user_held ? "You" : crash.twin_held ? "Your twin" : null;

  return (
    <Card>
      <h3 className="text-[16px] font-bold text-navy">The {ym(crash.peak.slice(0, 7)).split(" ")[1]} market fall</h3>
      <p className="mt-1 text-[13.5px] leading-relaxed text-ink/75">
        The {fund} fell <b className="text-rose-600">{fell}</b> from {fmtDay(crash.peak)} to {fmtDay(crash.bottom)}
        {crash.recovered ? <>, and was back to its old high by {fmtDay(crash.recovered)}.</> : ". It hasn't fully recovered yet."}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[["You", you], ["Calm Twin", twinCol]].map(([who, c]) => (
          <div key={who} className={`rounded-2xl p-3 ${c.ok ? "bg-grow-soft" : "bg-rose-50"}`}>
            <p className="text-[11.5px] font-bold uppercase tracking-wide text-mute">{who}</p>
            <p className={`mt-1 flex items-center gap-1 text-[14px] font-bold ${c.ok ? "text-grow" : "text-rose-600"}`}><c.Icon size={16} strokeWidth={2.8} /> {c.t}</p>
            <p className="text-[12px] text-ink/70">{c.d}</p>
          </div>
        ))}
      </div>
      {winner && (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} whileInView={{ scale: 1, opacity: 1 }} viewport={{ once: true }}
          className="mt-3 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-100 to-yellow-50 p-3 ring-1 ring-amber-200">
          <motion.span className="grid size-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 text-white shadow"
            initial={{ rotate: -20 }} whileInView={{ rotate: 0 }} viewport={{ once: true }} transition={{ type: "spring", stiffness: 160 }}>
            <Medal size={26} />
          </motion.span>
          <div>
            <p className="text-[11px] font-extrabold tracking-[.14em] text-amber-700">CRASH SURVIVOR · {crash.peak.slice(0, 4)}</p>
            <p className="text-[13.5px] font-semibold text-ink">
              {winner === "You" ? `You earned it, ${name}. You kept investing through a ${fell} fall.` : "Your twin earned this. Keep your SIP running through the next fall and it's yours."}
            </p>
          </div>
        </motion.div>
      )}
    </Card>
  );
}

export function GrowthChart({ twin, crash }) {
  const rows = twin.series.map((r) => ({ ...r, label: ym(r.date) }));
  const x1 = crash && rows.find((r) => r.date >= crash.peak.slice(0, 7))?.label;
  const x2 = crash && [...rows].reverse().find((r) => r.date <= crash.bottom.slice(0, 7))?.label;
  return (
    <Card>
      <h3 className="text-[16px] font-bold text-navy">Your twin's extra money</h3>
      <p className="mt-0.5 text-[13px] text-mute">Money it kept instead of trading, plus what its investing grew to, at each month start.</p>
      <div className="mt-3 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="twinFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#12a150" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#12a150" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            {x1 && x2 && <ReferenceArea x1={x1} x2={x2} fill="#e5484d" fillOpacity={0.08} label={{ value: "Market fall", position: "insideTop", fontSize: 10.5, fill: "#e5484d" }} />}
            <XAxis dataKey="label" tick={{ fontSize: 10.5, fill: "#6b7587" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={28} />
            <YAxis tickFormatter={inrShort} tick={{ fontSize: 10.5, fill: "#6b7587" }} tickLine={false} axisLine={false} width={46} />
            <Tooltip formatter={(v) => [inr(v), "Twin's extra"]} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
            <Area type="monotone" dataKey="twin_extra" stroke="#12a150" strokeWidth={2.5} fill="url(#twinFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

export function Emergency({ twin }) {
  const low = twin.parts.emergency.lowest;
  if (!low) return null;
  const need = low.buffer;
  const rows = [
    { who: "You", v: low.user },
    { who: "Calm Twin", v: low.twin },
  ];
  return (
    <Card>
      <h3 className="flex items-center gap-2 text-[16px] font-bold text-navy"><ShieldCheck size={18} /> Emergency money</h3>
      <p className="mt-0.5 text-[13px] leading-snug text-mute">
        On {fmtDay(low.date)}, your lowest day, you needed about {inr(need)} in the bank for emergencies.
      </p>
      <div className="mt-3 space-y-2">
        {rows.map((r) => {
          const ok = r.v >= need;
          return (
            <div key={r.who} className="flex items-center justify-between rounded-2xl bg-canvas px-3 py-2.5 text-[13.5px]">
              <span className="font-semibold">{r.who}</span>
              <span className="flex items-center gap-2">
                <b>{inr(r.v)}</b>
                <Chip tone={ok ? "grow" : "red"}>{ok ? "Full" : `Short ${inrShort(need - r.v)}`}</Chip>
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

const fmtDay = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
