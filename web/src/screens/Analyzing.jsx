import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check, Sprout } from "lucide-react";
import { inr } from "../lib";

const STEP_MS = 650;

/** Short "working on it" moment that also tells the user what is being checked, with their real numbers. */
export default function Analyzing({ data, onDone }) {
  const p = data.plan;
  const biz = data.persona.mode === "business";
  const steps = [
    ["Reading your bank history", `${data.txn_count} transactions in 6 months`],
    [biz ? "Checking your shop's cash flow" : "Working out what you spend",
      biz ? `Slow-month gap: about ${inr(p.monthly_spend_forecast)}/month` : `About ${inr(p.monthly_spend_forecast)} a month`],
    ["Setting aside emergency money", `${inr(p.buffer)} stays in your bank`],
    ["Finding money you haven't touched", `${inr(p.idle_floor)} unused for ${data.assumptions.idle_days} days`],
    ["Checking what you save each month", `Usually ${inr(data.sip.median_surplus)} left over`],
  ];
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (done < steps.length) {
      const t = setTimeout(() => setDone((d) => d + 1), STEP_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(onDone, 550);
    return () => clearTimeout(t);
  }, [done, steps.length, onDone]);

  return (
    <div className="flex min-h-full flex-col items-center px-6 pt-14">
      <div className="relative grid size-32 place-items-center">
        {[0, 1].map((i) => (
          <motion.span key={i} className="absolute inset-0 rounded-full bg-grow/20"
            animate={{ scale: [0.7, 1.25], opacity: [0.7, 0] }}
            transition={{ repeat: Infinity, duration: 1.8, delay: i * 0.9, ease: "easeOut" }} />
        ))}
        <span className="relative grid size-20 place-items-center rounded-full bg-gradient-to-br from-grow to-emerald-400 text-white shadow-lg">
          <Sprout size={38} />
        </span>
      </div>
      <h2 className="mt-6 text-[21px] font-bold text-navy">Making your money plan…</h2>
      <div className="mt-2 h-1.5 w-48 overflow-hidden rounded-full bg-slate-200">
        <motion.div className="h-full rounded-full bg-grow" animate={{ width: `${(done / steps.length) * 100}%` }} />
      </div>

      <ul className="mt-8 w-full space-y-1">
        {steps.map(([t, d], i) => {
          const state = i < done ? "done" : i === done ? "now" : "todo";
          return (
            <motion.li key={t} initial={{ opacity: 0, y: 6 }} animate={{ opacity: state === "todo" ? 0.35 : 1, y: 0 }}
              transition={{ delay: i * 0.05 }} className="flex items-start gap-3 rounded-2xl px-3 py-2.5">
              <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${state === "done" ? "bg-grow text-white" : "bg-slate-200"}`}>
                {state === "done" ? <Check size={14} strokeWidth={3} /> : state === "now" ? (
                  <motion.span className="size-2.5 rounded-full bg-brand" animate={{ scale: [1, 1.5, 1] }} transition={{ repeat: Infinity, duration: 0.8 }} />
                ) : null}
              </span>
              <div>
                <p className="text-[14.5px] font-semibold">{t}</p>
                {state === "done" && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[13px] font-medium text-grow">{d}</motion.p>
                )}
              </div>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
