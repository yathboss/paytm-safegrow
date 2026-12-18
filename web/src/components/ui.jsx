import { createContext, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Briefcase, ChartCandlestick, ChevronDown, GraduationCap, Sprout, Store, UserRound } from "lucide-react";

export const PERSONA_STYLE = {
  student: { Icon: GraduationCap, grad: "from-pink-500 to-orange-400" },
  salaried: { Icon: Briefcase, grad: "from-indigo-500 to-sky-400" },
  shop: { Icon: Store, grad: "from-amber-500 to-yellow-400" },
  trader: { Icon: ChartCandlestick, grad: "from-rose-500 to-red-400" },
  custom: { Icon: UserRound, grad: "from-violet-500 to-fuchsia-500" },
};
/** Style for any persona key; a custom account ("custom-…") gets its own violet look. */
export const styleOf = (key) =>
  PERSONA_STYLE[key] ?? (String(key).startsWith("custom-") ? PERSONA_STYLE.custom : PERSONA_STYLE.student);

export function Avatar({ personaKey, size = 36 }) {
  const { Icon, grad } = styleOf(personaKey);
  return (
    <span className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br ${grad} text-white ring-2 ring-white/70`}
      style={{ width: size, height: size }}>
      <Icon size={size * 0.5} strokeWidth={2.2} />
    </span>
  );
}

/** The same person, calmer: same icon, green-teal colours and a small sprout badge. */
export function TwinAvatar({ personaKey, size = 36 }) {
  const { Icon } = styleOf(personaKey);
  return (
    <span className="relative grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-400 text-white ring-2 ring-white/70"
      style={{ width: size, height: size }}>
      <Icon size={size * 0.5} strokeWidth={2.2} />
      <span className="absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full bg-white text-grow"
        style={{ width: size * 0.42, height: size * 0.42 }}>
        <Sprout size={size * 0.28} strokeWidth={2.6} />
      </span>
    </span>
  );
}

export function Wordmark({ className = "" }) {
  return (
    <span className={`text-[24px] font-extrabold tracking-tight ${className}`}>
      <span className="text-navy">Pay</span><span className="text-white">tm</span>
    </span>
  );
}

/** Animated number, eases out from the previous value to `target`. */
export function useCountUp(target, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf, start;
    const from = 0;
    const step = (t) => {
      start ??= t;
      const p = Math.min((t - start) / ms, 1);
      setV(from + (target - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/** "phone" cards sit in a column with side margins; "desktop" cards fill a grid cell. */
export const Layout = createContext("phone");
export const useDesktop = () => useContext(Layout) === "desktop";

export function Card({ className = "", children }) {
  const desk = useDesktop();
  return <section className={`${desk ? "h-full" : "mx-4 mt-3"} rounded-3xl bg-white p-5 shadow-[0_1px_3px_rgba(0,46,110,.06)] ${className}`}>{children}</section>;
}

export function Accordion({ items }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="divide-y divide-slate-100">
      {items.map((it, i) => (
        <div key={it.q}>
          <button className="flex w-full items-center gap-3 py-3.5 text-left" onClick={() => setOpen(open === i ? null : i)}>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-navy"><it.Icon size={18} /></span>
            <span className="flex-1 text-[15px] font-semibold">{it.q}</span>
            <motion.span animate={{ rotate: open === i ? 180 : 0 }}><ChevronDown size={18} className="text-mute" /></motion.span>
          </button>
          <AnimatePresence initial={false}>
            {open === i && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                <div className="space-y-3 pb-4 pl-12 text-[14px] leading-relaxed text-ink/80">{it.a}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

/** Phone mockup on desktop; plain full-screen app on a real phone. */
export function PhoneFrame({ children, overlay, scrollRef }) {
  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-canvas lg:h-[820px] lg:w-[390px] lg:shrink-0 lg:rounded-[54px] lg:border-[11px] lg:border-[#11151c] lg:shadow-[0_40px_90px_-25px_rgba(0,46,110,.5)]">
      <div className="hidden h-11 shrink-0 items-center justify-between bg-brand px-7 text-[13px] font-semibold text-white lg:flex">
        <span>9:41</span>
        <span className="absolute left-1/2 top-2.5 h-[26px] w-[104px] -translate-x-1/2 rounded-full bg-[#11151c]" />
        <span className="flex items-center gap-1.5">
          <span className="flex items-end gap-[2px]">{[5, 7, 9, 11].map((h) => <i key={h} className="w-[3px] rounded-sm bg-white" style={{ height: h }} />)}</span>
          <span className="ml-1 h-[11px] w-[22px] rounded-[3px] border border-white/80 p-[1.5px]"><i className="block h-full w-3/4 rounded-[1px] bg-white" /></span>
        </span>
      </div>
      <div ref={scrollRef} className="no-scrollbar relative flex-1 overflow-y-auto overflow-x-hidden">{children}</div>
      {overlay}
    </div>
  );
}

export function TopBar({ title, onBack, right }) {
  return (
    <div className="sticky top-0 z-20 flex items-center gap-1 bg-canvas/85 px-2 py-2.5 backdrop-blur-md">
      {onBack && (
        <button onClick={onBack} aria-label="Back" className="grid size-10 place-items-center rounded-full text-navy transition hover:bg-white">
          <ArrowLeft size={21} />
        </button>
      )}
      <h1 className={`flex-1 text-[17px] font-bold text-navy ${onBack ? "" : "pl-3"}`}>{title}</h1>
      {right}
    </div>
  );
}

const BTN = {
  primary: "bg-brand text-white shadow-[0_10px_24px_-10px_rgba(0,186,242,.9)]",
  grow: "bg-grow text-white shadow-[0_10px_24px_-10px_rgba(18,161,80,.9)]",
  navy: "bg-navy text-white",
  ghost: "bg-white text-navy ring-1 ring-slate-200",
};

export function Button({ children, variant = "primary", className = "", ...rest }) {
  return (
    <motion.button whileTap={{ scale: 0.97 }} className={`flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[16px] font-bold disabled:opacity-50 ${BTN[variant]} ${className}`} {...rest}>
      {children}
    </motion.button>
  );
}

/** Sticky footer CTA inside the phone. */
export function BottomCTA({ children, note }) {
  return (
    <div className="sticky bottom-0 z-20 mt-2 bg-gradient-to-t from-canvas from-70% to-canvas/0 px-4 pb-5 pt-6">
      {children}
      {note && <p className="mt-2 text-center text-[11.5px] leading-snug text-mute">{note}</p>}
    </div>
  );
}

const RISK_COLORS = ["#12A150", "#7CC242", "#F5A524", "#F57C24", "#E5484D"];
export function RiskMeter({ level, label }) {
  const c = RISK_COLORS[level - 1];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
      <span className="flex gap-[3px]">
        {[1, 2, 3, 4, 5].map((i) => <i key={i} className="h-[7px] w-3.5 rounded-full" style={{ background: i <= level ? c : "#E1E7EF" }} />)}
      </span>
      <span className="text-[12px] font-semibold" style={{ color: c }}>{label} risk</span>
    </span>
  );
}

export function Chip({ children, tone = "brand", className = "" }) {
  const t = { brand: "bg-brand-soft text-navy", grow: "bg-grow-soft text-grow", amber: "bg-amber-50 text-amber-700", white: "bg-white/15 text-white", red: "bg-rose-50 text-rose-600" }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold ${t} ${className}`}>{children}</span>;
}

/** Slider whose filled part tracks the value. */
export function Range({ value, min, max, step, onChange, tone = "", label }) {
  const p = max > min ? ((value - min) / (max - min)) * 100 : 100;
  return (
    <input type="range" aria-label={label} className={`range ${tone}`} min={min} max={max} step={step} value={value}
      style={{ "--p": `${p}%` }} onChange={(e) => onChange(Number(e.target.value))} />
  );
}
