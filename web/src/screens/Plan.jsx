import { motion } from "motion/react";
import { ArrowRight, Check, CircleHelp, Eye, Landmark, Receipt, ShieldCheck, Sprout, TrendingUp, TriangleAlert } from "lucide-react";
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Accordion, Card, Chip, TopBar, TwinAvatar, useCountUp, useDesktop } from "../components/ui";
import { inr, inrShort, monthsTxt, SIP_REASON } from "../lib";
import { FutureFace } from "./FutureYou";

const TONES = {
  navy: { bg: "bg-[#EEF2F8]", icon: "bg-navy text-white", text: "text-navy" },
  grow: { bg: "bg-grow-soft", icon: "bg-grow text-white", text: "text-grow" },
  violet: { bg: "bg-violet-50", icon: "bg-violet-600 text-white", text: "text-violet-700" },
};

export function Pocket({ n, Icon, tone, title, amount, suffix, desc, extra, cta, onClick, done }) {
  const t = TONES[tone];
  const desk = useDesktop();
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 * n }}
      className={`${desk ? "flex h-full flex-col justify-between p-6" : "mx-4 mt-3 p-4"} rounded-3xl bg-white shadow-[0_1px_3px_rgba(0,46,110,.06)]`}>
      <div className="flex items-start gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${t.icon}`}><Icon size={21} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold uppercase tracking-wide text-mute">Pocket {n} · {title}</p>
          <p className={`mt-0.5 text-[25px] font-extrabold leading-tight ${t.text}`}>
            {amount}{suffix && <span className="ml-1 text-[14px] font-semibold text-mute">{suffix}</span>}
          </p>
          <p className="mt-1 text-[13.5px] leading-snug text-ink/75">{desc}</p>
          {extra}
        </div>
      </div>
      {done ? (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-grow-soft px-3 py-2.5 text-[14px] font-semibold text-grow">
          <Check size={17} strokeWidth={3} /> {done}
        </div>
      ) : cta && (
        <motion.button whileTap={{ scale: 0.98 }} onClick={onClick}
          className={`mt-3 flex w-full items-center justify-between rounded-2xl px-4 py-3 text-[15px] font-bold ${t.bg} ${t.text}`}>
          {cta} <ArrowRight size={18} />
        </motion.button>
      )}
    </motion.div>
  );
}

export function BalanceChart({ data }) {
  const p = data.plan;
  return (
    <div>
      <div className="h-[170px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data.balance} margin={{ top: 6, right: 4, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="balFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00BAF2" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#00BAF2" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="date" tickFormatter={(d) => new Date(d).toLocaleDateString("en-IN", { month: "short" })}
              interval={29} tick={{ fontSize: 11, fill: "#6b7587" }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={inrShort} tick={{ fontSize: 11, fill: "#6b7587" }} axisLine={false} tickLine={false} width={46}
              domain={[0, (max) => Math.ceil(max * 1.08)]} />
            <Tooltip formatter={(v) => [inr(v), "Balance"]} labelFormatter={(d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} />
            <Area type="monotone" dataKey="balance" stroke="#00BAF2" strokeWidth={2} fill="url(#balFill)" />
            <ReferenceLine y={p.buffer} stroke="#002E6E" strokeDasharray="5 4" strokeWidth={1.5} />
            <ReferenceLine y={p.idle_floor} stroke="#12A150" strokeDasharray="5 4" strokeWidth={1.5} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
        <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-navy" /> Emergency money</span>
        <span className="flex items-center gap-1.5"><i className="h-0.5 w-4 bg-grow" /> Lowest point, last {data.assumptions.idle_days} days</span>
      </div>
    </div>
  );
}

export function PlanQuestions({ data }) {
  const p = data.plan;
  const a = data.assumptions;
  const biz = data.persona.mode === "business";
  const keep = data.keep_in_bank;
  const maxCat = Math.max(...data.categories.map((c) => c.per_month), 1);
  return (
    <Accordion items={[
      {
        Icon: ShieldCheck, q: `Why keep ${inr(keep)} in the bank?`, a: (
          <>
            {biz ? (
              <p>Most of your shop costs are paid from daily sales. We imagined a <b>slow month where sales drop {Math.round(a.sales_drop * 100)}%</b>: you'd be short about <b>{inr(p.monthly_spend_forecast)} a month</b>. We keep {monthsTxt(a.months_cover)} of that, plus a cushion.</p>
            ) : (
              <p>You spend about <b>{inr(p.monthly_spend_forecast)} a month</b> (recent months count more). We keep <b>{monthsTxt(a.months_cover)}</b> of that, plus a cushion because your spending goes up and down.</p>
            )}
            <p>That's your emergency money: <b>{inr(p.buffer)}</b>. The other <b>{inr(Math.max(keep - p.buffer, 0))}</b> is money you used recently, so we leave it alone too.</p>
            <div className="space-y-2 rounded-2xl bg-canvas p-3">
              <p className="text-[12px] font-semibold text-mute">Where your money goes each month</p>
              {data.categories.map((c) => (
                <div key={c.category} className="flex items-center gap-2 text-[12.5px]">
                  <span className="w-[92px] shrink-0 truncate">{c.category}</span>
                  <span className="h-2 rounded-full bg-brand" style={{ width: `${(c.per_month / maxCat) * 45}%` }} />
                  <span className="font-semibold">{inrShort(c.per_month)}</span>
                </div>
              ))}
            </div>
          </>
        ),
      },
      {
        Icon: Eye, q: "How do you know this money is unused?", a: (
          <>
            <p>In the last {a.idle_days} days your balance never went below <b>{inr(p.idle_floor)}</b> (green line). That money just sat there. We only suggest money that is <b>unused and above your emergency money</b>.</p>
            <BalanceChart data={data} />
          </>
        ),
      },
      {
        Icon: TriangleAlert, q: "What if I just leave it in savings?", a: (
          <p>Prices rise about {(a.inflation * 100).toFixed(1)}% a year, but savings pay about {(a.savings_rate * 100).toFixed(1)}%. In the last {a.idle_days} days, your unused {inr(p.idle_floor)} quietly lost about <b>{inr(p.idle_cost_so_far)}</b> of what it can buy.</p>
        ),
      },
      {
        Icon: Landmark, q: "Is my money safe with Paytm?", a: (
          <p>Your money goes into mutual funds held in <b>your own name</b>, looked after by a registered fund company and regulated by SEBI. Paytm just helps you invest. It never holds your money.</p>
        ),
      },
      {
        Icon: Receipt, q: "Do I pay tax?", a: (
          <p>Yes, on what you earn, not on what you put in. Liquid fund earnings are taxed like your salary. Stock funds held over a year pay 12.5% only on yearly gains above ₹1.25 lakh. We'll show the exact amount before you sell.</p>
        ),
      },
    ]} />
  );
}

/** The three pockets, shared by the phone and desktop layouts. */
export function pockets({ data, settings, portfolio, options, go, risk }) {
  const p = data.plan;
  const s = data.sip;
  const biz = data.persona.mode === "business";
  const extraRate = settings.liquid_rate - settings.savings_rate;
  const keep = data.keep_in_bank;
  return [
    {
      n: 1, Icon: ShieldCheck, tone: "navy", title: "Emergency money", amount: inr(keep),
      desc: biz ? "Stays in your bank so the shop runs even in a slow month." : `Stays in your bank. Covers about ${monthsTxt(data.assumptions.months_cover)} of spending, plus money you use day to day.`,
      extra: <p className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-semibold text-navy"><Check size={14} strokeWidth={3} /> Never touched by SafeGrow</p>,
    },
    {
      n: 2, Icon: Sprout, tone: "grow", title: "Spare money", amount: p.safe_to_move > 0 ? inr(p.safe_to_move) : "₹0",
      desc: p.safe_to_move > 0
        ? `You haven't touched this in ${data.assumptions.idle_days} days. In a liquid fund it could earn about ${inr((p.safe_to_move * extraRate) / 12)} more every month.`
        : "Nothing is sitting unused right now. We'll check again next month.",
      cta: p.safe_to_move > 0 && "Grow my spare money", onClick: () => go("spare"),
      done: portfolio.spare > 0 && `${inr(portfolio.spare)} is growing in a liquid fund`,
    },
    {
      n: 3, Icon: TrendingUp, tone: "violet", title: "Monthly investing",
      amount: s.monthly_sip > 0 ? inr(s.monthly_sip) : "Not yet", suffix: s.monthly_sip > 0 && "/ month",
      desc: s.monthly_sip > 0
        ? `You usually have ${inr(s.median_surplus)} left at the end of the month. Investing about ${biz ? "a third" : "half"} of it builds wealth for the long run.`
        : SIP_REASON[s.reason],
      cta: s.monthly_sip > 0 ? "See where to invest" : "Explore options anyway", onClick: () => go(risk ? "options" : "risk"),
      done: portfolio.sip && `${inr(portfolio.sip.monthly)}/month SIP in ${options?.[portfolio.sip.key]?.name ?? "your fund"}`,
    },
  ];
}

export default function Plan(ctx) {
  const { data, go, back, twin } = ctx;
  const p = data.plan;
  const total = useCountUp(p.current_balance);
  const keep = data.keep_in_bank;
  const parts = [
    { v: keep, c: "bg-navy" },
    { v: p.safe_to_move, c: "bg-grow" },
  ];

  return (
    <div className="pb-8">
      <TopBar title="Your money plan" onBack={back} />

      <div className="mx-4 mt-1 overflow-hidden rounded-3xl bg-gradient-to-br from-navy to-navy-2 p-5 text-white">
        <Chip tone="white">Hi {data.persona.name} 👋 here's what we found</Chip>
        <p className="mt-4 text-[13px] text-white/75">Money in your bank today</p>
        <p className="text-[34px] font-extrabold leading-tight tracking-tight">{inr(total)}</p>
        <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/15">
          {parts.map((x, i) => (
            <motion.span key={i} className={x.c} initial={{ width: 0 }} animate={{ width: `${(x.v / p.current_balance) * 100}%` }} transition={{ delay: 0.3 + i * 0.2, duration: 0.6 }} />
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[12px] text-white/80">
          <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-white" /> Keep {inrShort(keep)}</span>
          <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-grow" /> Can grow {inrShort(p.safe_to_move)}</span>
        </div>
      </div>

      {data.custom && <Card><AllMoney data={data} /></Card>}

      <TwinBanner twin={twin} personaKey={data.persona.key} onOpen={() => go("twin")} />
      <motion.button onClick={() => go("future")} whileTap={{ scale: 0.98 }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65 }}
        className="mx-4 mt-3 flex w-[calc(100%-2rem)] items-center gap-3 rounded-3xl bg-gradient-to-r from-[#0b1f44] to-[#0e6b4f] p-4 text-left text-white">
        <FutureFace mood={0.9} size={46} personaKey={data.persona.key} />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold uppercase tracking-wide text-emerald-300">New · Future You</p>
          <p className="text-[15px] font-bold leading-snug">See what today's habits build in 10+ years</p>
        </div>
        <ArrowRight size={18} className="shrink-0" />
      </motion.button>

      {pockets(ctx).map((pk) => <Pocket key={pk.n} {...pk} />)}

      <Card>
        <h3 className="mb-1 flex items-center gap-2 text-[16px] font-bold text-navy"><CircleHelp size={18} /> Questions you might have</h3>
        <PlanQuestions data={data} />
      </Card>
    </div>
  );
}

const HOLD_NAMES = [["bank", "Bank account", "bg-navy"], ["fd", "Fixed deposits", "bg-sky-400"], ["gold", "Gold", "bg-amber-400"],
  ["pf", "PF / EPF / PPF", "bg-indigo-400"], ["mutual_funds", "Mutual funds / stocks", "bg-grow"], ["cash", "Cash at home", "bg-slate-400"],
  ["trading", "Trading app", "bg-rose-500"]];

/** Custom accounts: everything the person owns, and anything we had to assume from their answers. */
export function AllMoney({ data }) {
  const h = data.custom.holdings, notes = data.custom.notes;
  const rows = HOLD_NAMES.filter(([k]) => h[k] > 0);
  const total = rows.reduce((a, [k]) => a + h[k], 0) || 1;
  return (
    <div>
      <p className="text-[12px] font-bold uppercase tracking-wider text-mute">All your money</p>
      <p className="text-[26px] font-extrabold text-navy">{inr(total)}</p>
      <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-canvas">
        {rows.map(([k, , c]) => <span key={k} className={c} style={{ width: `${(h[k] / total) * 100}%` }} />)}
      </div>
      <div className="mt-3 space-y-1.5">
        {rows.map(([k, label, c]) => (
          <div key={k} className="flex items-center gap-2 text-[13.5px]">
            <i className={`size-2.5 rounded-full ${c}`} /><span className="flex-1">{label}</span>
            <span className="text-mute">{Math.round((h[k] / total) * 100)}%</span><b className="w-[90px] text-right">{inr(h[k])}</b>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[12px] leading-snug text-mute">
        SafeGrow plans only your bank account: the rest is shown so you see everything in one place.
      </p>
      {notes.moved_to_savings > 0 && (
        <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] leading-snug text-amber-800">
          Your answers leave about {inr(notes.moved_to_savings)} a month unexplained, so we assumed it goes to savings or an FD.
          Edit your numbers if that's not right.
        </p>
      )}
    </div>
  );
}

/** Teaser for the Calm Twin: the gap if there is one, a pat on the back if not. */
function TwinBanner({ twin, personaKey, onOpen }) {
  if (!twin) return null;
  const behind = twin.gap >= 500;
  return (
    <motion.button onClick={onOpen} whileTap={{ scale: 0.98 }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
      className={`mx-4 mt-3 flex w-[calc(100%-2rem)] items-center gap-3 rounded-3xl p-4 text-left ring-1 ${behind ? "bg-gradient-to-r from-rose-50 to-amber-50 ring-rose-100" : "bg-grow-soft ring-emerald-100"}`}>
      <TwinAvatar personaKey={personaKey} size={46} />
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-bold uppercase tracking-wide text-mute">Meet your Calm Twin</p>
        <p className="text-[15px] font-bold leading-snug text-navy">
          {behind ? <>It has <span className="text-rose-600">{inr(twin.gap)}</span> more than you</> : "You're level with your twin 🤝"}
        </p>
        <p className="text-[12.5px] text-mute">{behind ? "Same salary, same spending. See what it did differently." : "No trading, no paused SIP. Nice."}</p>
      </div>
      <ArrowRight size={18} className="shrink-0 text-navy" />
    </motion.button>
  );
}
