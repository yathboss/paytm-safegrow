import { motion } from "motion/react";
import { ArrowRight, CalendarClock, Repeat } from "lucide-react";
import AiOrb from "./AiOrb";
import { useDesktop } from "./ui";
import { inr, inrShort, SIP_REASON } from "../lib";

/** Grow's picks: spare money moved into investing step by step, plus the SIP from income. */
export default function GrowPicks({ picks, name, onOpen, className = "" }) {
  if (!picks) return null;
  const { step, sip } = picks;
  const desk = useDesktop();
  return (
    <section className={`mx-4 mt-4 rounded-[28px] bg-gradient-to-br from-[#e6f8fe] to-white p-5 ring-1 ring-[#bfeafc] ${className}`}>
      <div className="flex items-center gap-3">
        <AiOrb size={42} mood="talking" />
        <div>
          <p className="text-[12px] font-bold uppercase tracking-wide text-navy-2">Grow's picks for {name}</p>
          <p className="text-[14px] leading-snug text-ink">{picks.reason}</p>
        </div>
      </div>

      <div className={desk ? "grid grid-cols-2 gap-4" : ""}>
      {step && (
        <Pick n={1} Icon={Repeat} onClick={() => onOpen?.(step.fund)}
          title={<>Spare {inr(step.spare)} → step by step into the {step.fund_name.toLowerCase()}</>}
          range={step} years={step.years}>
          <b>{inr(step.move)}/month</b> for {step.months} months, as a normal SIP from your bank. {inr(step.keep_in_bank)} stays
          in the bank, the rest waits in a liquid fund. Every 3 months, one tap tops the bank up.
          <span className="mt-1 block text-mute">If it all stayed in the liquid fund: about {inrShort(step.all_liquid)}.</span>
        </Pick>
      )}

      <Pick n={step ? 2 : 1} Icon={CalendarClock} onClick={() => onOpen?.(sip.fund)}
        title={<>{sip.source === "example" ? "When you're ready: " : "From your income: "}{inr(sip.amount)}/month → {sip.fund_name.toLowerCase()}</>}
        range={sip} years={sip.years}>
        {sip.source === "example"
          ? <>{SIP_REASON[sip.reason] ?? ""} {inr(sip.amount)} is an example to start with.</>
          : <>Sized to what you usually have left each month. {inr(sip.invested)} goes in over {sip.years} years.</>}
      </Pick>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-100">
        <span className="text-[13.5px] text-mute">Investing every month</span>
        <span className="text-[18px] font-extrabold text-navy">{inr(picks.total_monthly)}</span>
      </div>
      <p className="mt-3 text-[11.5px] leading-snug text-mute">
        Ranges from real past returns, not a promise. Categories, not specific funds.
      </p>
    </section>
  );
}

function Pick({ n, Icon, title, children, range, years, onClick }) {
  return (
    <motion.button whileTap={{ scale: 0.985 }} onClick={onClick}
      className="mt-3 flex w-full flex-col justify-start rounded-2xl bg-white p-4 text-left shadow-[0_6px_20px_-12px_rgba(0,46,110,.35)] ring-1 ring-slate-100">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-[13px] font-bold text-navy-2">{n}</span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[14.5px] font-bold leading-snug text-navy"><Icon size={15} className="shrink-0" /> {title}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink/80">{children}</p>
          <div className="mt-2 flex items-center justify-between rounded-xl bg-canvas px-3 py-2">
            <span className="text-[12.5px] text-mute">In {years} years</span>
            <span className="text-[14px] font-bold text-grow">{inrShort(range.low)} – {inrShort(range.high)}</span>
          </div>
        </div>
        <ArrowRight size={16} className="mt-1 shrink-0 text-mute" />
      </div>
    </motion.button>
  );
}
