import { motion } from "motion/react";
import { BellRing, CalendarClock, ShieldCheck, Sprout, TrendingUp, Zap } from "lucide-react";
import { Button, Card } from "../components/ui";
import { inr } from "../lib";

const CONFETTI = Array.from({ length: 22 }, (_, i) => ({
  x: Math.cos((i / 22) * Math.PI * 2) * (90 + (i % 3) * 30),
  y: Math.sin((i / 22) * Math.PI * 2) * (90 + (i % 3) * 30) - 20,
  c: ["#12A150", "#00BAF2", "#F5A524", "#7C3AED", "#FF3B5C"][i % 5],
  r: (i * 47) % 360,
}));

function Burst() {
  return (
    <div className="relative mx-auto grid size-28 place-items-center">
      {CONFETTI.map((p, i) => (
        <motion.i key={i} className="absolute h-2.5 w-1.5 rounded-sm" style={{ background: p.c }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: p.x, y: p.y, opacity: 0, rotate: p.r }}
          transition={{ duration: 1.1, delay: 0.25, ease: "easeOut" }} />
      ))}
      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}
        className="grid size-24 place-items-center rounded-full bg-grow text-white shadow-[0_12px_30px_-8px_rgba(18,161,80,.7)]">
        <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.25, duration: 0.45 }} />
        </svg>
      </motion.span>
    </div>
  );
}

export default function Done({ params, data, settings, options, onPlan, onHome }) {
  const sip = params.kind === "sip";
  const amt = params.amount;
  const extraRate = settings.liquid_rate - settings.savings_rate;
  const optName = sip ? options?.[params.key]?.name ?? "your fund" : "liquid fund";
  const rows = sip
    ? [
        [TrendingUp, "Invests every month", `${inr(amt)} into ${optName}`],
        [CalendarClock, "First instalment", "A few days after your money comes in each month"],
        [ShieldCheck, "Emergency money", "Still safe in your bank"],
        [BellRing, "We check first", "If your balance is running low before an instalment, we remind you to pause"],
      ]
    : [
        [Sprout, "Growing", inr(amt)],
        [ShieldCheck, "Still in your bank", inr(data.plan.current_balance - amt)],
        [TrendingUp, "Extra each month (about)", `+${inr((amt * extraRate) / 12)}`],
        [Zap, "Take back instantly", `Up to ${inr(Math.min(data.instant_access.cap, data.instant_access.share * amt))}`],
      ];

  return (
    <div className="pb-8 pt-10">
      <Burst />
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="px-6 text-center">
        <h2 className="mt-5 text-[25px] font-extrabold leading-tight text-navy">
          {sip ? `Your ${inr(amt)}/month SIP is set up` : `${inr(amt)} is now growing`}
        </h2>
        <p className="mt-1.5 text-[14px] text-mute">
          {sip ? "Small amounts, every month, add up over the years." : "Take it back any time from SafeGrow in the Paytm app."}
        </p>
      </motion.div>
      <Card className="mt-6">
        {rows.map(([I, l, v]) => (
          <div key={l} className="flex items-center gap-3 border-b border-dashed border-slate-200 py-3 last:border-0">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-navy"><I size={17} /></span>
            <div className="min-w-0">
              <p className="text-[12px] text-mute">{l}</p>
              <p className="text-[14.5px] font-bold leading-snug">{v}</p>
            </div>
          </div>
        ))}
      </Card>
      <p className="mx-6 mt-3 text-center text-[11.5px] text-mute">Demo only: no real money has moved.</p>
      <div className="mx-4 mt-5 space-y-3">
        <Button onClick={onPlan}>Back to my money plan</Button>
        <Button variant="ghost" onClick={onHome}>Go to Paytm home</Button>
      </div>
    </div>
  );
}
