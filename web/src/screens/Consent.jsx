import { AnimatePresence, motion } from "motion/react";
import { Check, Lock } from "lucide-react";
import { Button } from "../components/ui";

export const POINTS = [
  ["We can only ", "read", " it. We can never move your money."],
  ["Only the ", "last 6 months", ", only this once."],
  ["You can ", "take back permission", " any time."],
  ["Shared through ", "Account Aggregator", ", a system regulated by RBI."],
];

/** Bottom sheet asking for read-only access to bank history. */
export default function ConsentSheet({ open, onClose, onAccept }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="absolute inset-0 z-40 bg-[#0b1526]/45" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div role="dialog" aria-label="Allow access to bank history"
            className="absolute inset-x-0 bottom-0 z-50 rounded-t-[30px] bg-white px-6 pb-7 pt-3"
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 320 }}>
            <div className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-slate-200" />
            <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-navy"><Lock size={26} /></span>
            <h2 className="mt-4 text-[21px] font-bold leading-snug text-navy">Can SafeGrow look at your bank history?</h2>
            <p className="mt-1.5 text-[14px] text-mute">We need it to see how much money you use each month.</p>
            <ul className="mt-4 space-y-3">
              {POINTS.map(([a, b, c]) => (
                <li key={b} className="flex gap-3 text-[14.5px] leading-snug">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-grow-soft text-grow"><Check size={13} strokeWidth={3} /></span>
                  <span>{a}<b>{b}</b>{c}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 grid grid-cols-[1fr_1.4fr] gap-3">
              <Button variant="ghost" onClick={onClose}>Not now</Button>
              <Button onClick={onAccept}>Yes, allow</Button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
