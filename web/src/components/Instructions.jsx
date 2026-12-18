import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, ChevronDown } from "lucide-react";

export const STEPS = [
  ["Pick a person", "Riya, Arjun, Sunita or Rohan, below. Each has different money habits, so the plan changes. Rohan trades F&O: start with him for the Calm Twin."],
  ["Tap “Check my money”", "On the phone, then “Yes, allow” to let SafeGrow read the (simulated) bank history."],
  ["Read your money plan", "Three pockets: emergency money that stays, spare money that can grow, and a monthly amount to invest."],
  ["Meet your Calm Twin", "On the plan, tap “Meet your Calm Twin”: the same person who never traded, never paused the SIP and kept emergency money. Move the trading-app slider to see the gap change."],
  ["Grow the spare money", "Tap “Grow my spare money”, pick an amount, and see what it could earn and what happened in the past."],
  ["Try monthly investing", "Tap “See where to invest”, answer 2 quick questions, then open any option to see its real past ups and downs."],
  ["Change the assumptions", "Move the sliders below. Every number on the phone updates straight away."],
  ["See how we tested it", "The dark button at the bottom shows the backtest, the SIP maths and where the fund data comes from."],
];

/** Collapsible "how to use this demo" guide for judges and first-time visitors. */
export default function Instructions() {
  const [open, setOpen] = useState(true);
  return (
    <section className="mt-6 rounded-2xl bg-white/70 ring-1 ring-slate-200/70">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="flex w-full items-center gap-2.5 px-4 py-3 text-left">
        <span className="grid size-8 place-items-center rounded-xl bg-brand-soft text-navy"><BookOpen size={17} /></span>
        <span className="flex-1 text-[15px] font-bold text-navy">How to use this demo</span>
        <span className="text-[12px] font-semibold text-brand">{open ? "Hide" : "Show"}</span>
        <motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown size={17} className="text-mute" /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }} className="overflow-hidden">
            <ol className="space-y-2.5 px-4 pb-4">
              {STEPS.map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-navy text-[11px] font-bold text-white">{i + 1}</span>
                  <p className="text-[13px] leading-snug text-ink/80"><b className="text-ink">{t}.</b> {d}</p>
                </li>
              ))}
            </ol>
            <p className="mx-4 mb-4 rounded-xl bg-canvas px-3 py-2 text-[12px] leading-snug text-mute">
              Tip: switching person starts the journey again. Bank data is simulated and no real money moves.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
