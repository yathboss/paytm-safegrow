import { motion } from "motion/react";
import { ArrowRight, Bell, CreditCard, Landmark, Lightbulb, Receipt, ScanLine, Search, ShieldCheck, Smartphone, Sprout, TrendingUp, UserPlus, Wallet, Zap } from "lucide-react";
import { Avatar, Card, Wordmark } from "../components/ui";
import { FaqList } from "../components/AboutFaq";
import { inr } from "../lib";

const ACTIONS = [
  { Icon: ScanLine, label: "Scan & Pay" },
  { Icon: Smartphone, label: "To Mobile" },
  { Icon: Landmark, label: "To Bank" },
  { Icon: Wallet, label: "Balance" },
];
const MORE = [
  { Icon: Lightbulb, label: "Electricity" },
  { Icon: Smartphone, label: "Recharge" },
  { Icon: CreditCard, label: "Card bill" },
  { Icon: Receipt, label: "All bills" },
];

export default function Home({ data, personaKey, portfolio, onStart, options, onCustomNew, custom }) {
  const persona = data.persona;
  const biz = persona.mode === "business";
  const invested = portfolio.spare > 0 || portfolio.sip;
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="pb-8">
      {/* blue header */}
      <div className="bg-brand px-5 pb-16 pt-3 text-white">
        <div className="flex items-center justify-between">
          <Wordmark />
          <div className="flex items-center gap-3">
            <Search size={20} className="opacity-90" />
            <Bell size={20} className="opacity-90" />
            <Avatar personaKey={personaKey} size={34} />
          </div>
        </div>
        <p className="mt-5 text-[14px] text-white/85">{hello},</p>
        <p className="text-[24px] font-bold leading-tight">{persona.name} 👋</p>
      </div>

      {/* quick actions */}
      <div className="relative z-10 mx-4 -mt-11 grid grid-cols-4 gap-1 rounded-3xl bg-white px-2 py-4 shadow-[0_6px_20px_-8px_rgba(0,46,110,.25)]">
        {ACTIONS.map(({ Icon, label }) => (
          <div key={label} className="flex flex-col items-center gap-1.5 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-navy text-white"><Icon size={22} /></span>
            <span className="text-[11.5px] font-medium">{label}</span>
          </div>
        ))}
      </div>

      {/* SafeGrow entry */}
      {invested ? (
        <motion.button onClick={onStart} whileTap={{ scale: 0.98 }}
          className="relative mx-4 mt-4 block w-[calc(100%-2rem)] overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-navy-2 p-5 text-left text-white">
          <span className="absolute -right-8 -top-10 size-40 rounded-full bg-white/10" />
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-white/90"><Sprout size={16} /> Your SafeGrow</p>
          {portfolio.spare > 0 && <p className="mt-2 text-[28px] font-extrabold leading-none">{inr(portfolio.spare)}<span className="ml-2 text-[14px] font-semibold text-white/85">growing</span></p>}
          {portfolio.sip && (
            <p className="mt-2 flex items-center gap-1.5 text-[14px] font-semibold">
              <TrendingUp size={16} /> {inr(portfolio.sip.monthly)}/month SIP in {options?.[portfolio.sip.key]?.name ?? "your fund"}
            </p>
          )}
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[14px] font-bold text-navy">See my plan <ArrowRight size={16} /></span>
        </motion.button>
      ) : (
        <motion.button onClick={onStart} whileTap={{ scale: 0.98 }}
          className="relative mx-4 mt-4 block w-[calc(100%-2rem)] overflow-hidden rounded-3xl bg-gradient-to-br from-navy to-navy-2 p-5 text-left text-white">
          <span className="absolute -right-10 -top-12 size-44 rounded-full bg-white/[.07]" />
          <span className="absolute -bottom-16 right-6 size-36 rounded-full bg-brand/25" />
          <motion.span className="absolute right-5 top-5 grid size-14 place-items-center rounded-2xl bg-brand text-white shadow-lg"
            animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 2.6, ease: "easeInOut" }}>
            <Sprout size={30} />
          </motion.span>
          <span className="rounded-full bg-[#FF3B5C] px-2 py-0.5 text-[10.5px] font-bold tracking-wide">NEW · SAFEGROW</span>
          <h2 className="mt-3 max-w-[78%] text-[21px] font-bold leading-snug">
            {biz ? "Is your shop's spare cash just sitting in the bank?" : "Is your money just sitting in the bank?"}
          </h2>
          <p className="mt-2 max-w-[90%] text-[13.5px] leading-relaxed text-white/75">
            In 10 seconds, see how much of it could earn more, without touching your emergency money.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-[14px] font-bold text-navy">
            Check my money <ArrowRight size={16} />
          </span>
        </motion.button>
      )}

      {onCustomNew && !custom && (
        <button onClick={onCustomNew}
          className="mx-4 mt-3 flex w-[calc(100%-2rem)] items-center gap-3 rounded-3xl border-2 border-dashed border-brand/50 bg-white/70 p-4 text-left">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-navy-2"><UserPlus size={19} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold text-navy">Try it with your own numbers</span>
            <span className="text-[12.5px] text-mute">Income, bills, savings, habits · 5 short steps</span>
          </span>
          <ArrowRight size={17} className="shrink-0 text-navy" />
        </button>
      )}

      <Card>
        <h3 className="text-[16px] font-bold text-navy">How SafeGrow works</h3>
        {[
          { Icon: Search, t: "We look at how you spend", d: "Read-only. We can never move money on our own." },
          { Icon: ShieldCheck, t: "Your emergency money stays put", d: `About ${data.assumptions.months_cover} months of ${biz ? "shop costs" : "spending"} stays in your bank.` },
          { Icon: Sprout, t: "Spare money starts growing", d: "In a low-risk fund. Take it back any time." },
          { Icon: TrendingUp, t: "Invest a little every month", d: "We suggest an amount from what you actually save." },
        ].map(({ Icon, t, d }, i) => (
          <div key={t} className="flex gap-3 pt-4">
            <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-navy">
              <Icon size={19} />
              <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-navy text-[9px] font-bold text-white">{i + 1}</span>
            </span>
            <div>
              <p className="text-[14.5px] font-semibold">{t}</p>
              <p className="text-[13px] leading-snug text-mute">{d}</p>
            </div>
          </div>
        ))}
      </Card>

      <Card>
        <h3 className="mb-3 text-[15px] font-bold text-navy">Recharge & pay bills</h3>
        <div className="grid grid-cols-4 gap-1 text-center">
          {MORE.map(({ Icon, label }) => (
            <div key={label} className="flex flex-col items-center gap-1.5">
              <span className="grid size-11 place-items-center rounded-2xl bg-brand-soft text-navy"><Icon size={20} /></span>
              <span className="text-[11px] text-ink/80">{label}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <h3 className="text-[16px] font-bold text-navy">About SafeGrow & FAQs</h3>
        <div className="mt-1"><FaqList compact /></div>
      </Card>

      <div className="mx-4 mt-4 flex items-center justify-center gap-1.5 text-[11.5px] text-mute">
        <Zap size={13} /> Concept prototype · simulated data · no real money moves
      </div>
    </div>
  );
}
