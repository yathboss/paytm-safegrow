import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight, ChartCandlestick, Check, ChevronDown, ChevronRight, FlaskConical, Info, Landmark, Lock, PauseCircle, Pencil, Plus,
  RefreshCw, RotateCcw, Search, Share2, ShieldCheck, Smartphone, Sprout, Trash2, TrendingUp, Users, WifiOff,
} from "lucide-react";
import { Avatar, Button, Layout, Range, TwinAvatar, useCountUp } from "../components/ui";
import AiOrb, { AiSays } from "../components/AiOrb";
import Instructions from "../components/Instructions";
import ShareSheet from "../components/ShareSheet";
import { SLIDERS } from "../components/DemoPanel";
import { POINTS } from "../screens/Consent";
import Analyzing from "../screens/Analyzing";
import FutureYou, { FutureFace } from "../screens/FutureYou";
import { AllMoney, BalanceChart, Pocket, PlanQuestions, pockets } from "../screens/Plan";
import { Breakdown, biggestCrash, CrashCard, Emergency, GrowthChart, Hero, LEVEL_GAP } from "../screens/Twin";
import { DEFAULT_SETTINGS, inr, inrShort, monthsTxt, ym } from "../lib";

const CARD = "rounded-[28px] bg-white shadow-[0_1px_3px_rgba(0,46,110,.06)]";
const FLOWS = new Set(["spare", "risk", "options", "option", "done"]);

/** SafeGrow as a wide website: same data and journey as the phone app, laid out for a laptop screen. */
export default function DesktopApp(props) {
  const { data, error, onRetry, screen, consented, setConsented, go, replace, setStack, risk } = props;
  const [consentFor, setConsentFor] = useState(null); // where to go once the user allows access
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [screen.name, screen.params]);
  useEffect(() => { setShareOpen(false); setConsentFor(null); }, [props.personaKey]);

  const routes = {
    plan: ["home", "plan"],
    twin: ["home", "plan", "twin"],
    future: ["home", "plan", "future"],
    invest: ["home", "plan", risk ? "options" : "risk"],
  };
  const open = (target) => {
    if (target === "home") return setStack(["home"]);
    if (!consented) return setConsentFor(target);
    setStack(routes[target]);
  };
  const accept = () => {
    const next = consentFor;
    setConsentFor(null);
    setConsented();
    setStack(["home"]);
    go("analyzing", { next });
  };

  let page;
  if (error) page = <Problem onRetry={onRetry} />;
  else if (!data) page = <Spinner />;
  else if (screen.name === "home") page = <DHome {...props} open={open} />;
  else if (screen.name === "analyzing") page = (
    <div className={`${CARD} mx-auto mt-6 max-w-xl pb-10`}>
      <Analyzing data={data} onDone={() => setStack(routes[screen.params?.next] ?? routes.plan)} />
    </div>
  );
  else if (screen.name === "plan") page = <DPlan {...props} open={open} />;
  else if (screen.name === "twin") page = <DTwin {...props} open={open} onShare={() => setShareOpen(true)} />;
  else if (screen.name === "future") page = <DFuture {...props} open={open} />;
  else if (FLOWS.has(screen.name)) page = <DFlow {...props} open={open} />;

  return (
    <div className="min-h-dvh bg-[#f3f6fb]">
      <NavBar {...props} open={open} />
      <main className="mx-auto max-w-[1280px] px-8 pb-16 pt-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={`${screen.name}-${props.personaKey}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            {page}
          </motion.div>
        </AnimatePresence>
      </main>
      <ConsentModal open={!!consentFor} onClose={() => setConsentFor(null)} onAccept={accept} />
      <ShareSheet desktop open={shareOpen && screen.name === "twin"} onClose={() => setShareOpen(false)}
        twin={props.twin} name={data?.persona.name} />
    </div>
  );
}

/* ------------------------------------------------------------------ top bar --- */

function NavBar({ screen, open, personas, personaKey, setPersonaKey, onJudges, onPhone, twin, ...customTools }) {
  const at = { home: "home", plan: "plan", twin: "twin", future: "future", analyzing: "plan" }[screen.name] ?? (FLOWS.has(screen.name) ? "invest" : "home");
  const links = [
    ["home", "Home"],
    ["plan", "My money plan"],
    ["twin", "Calm Twin", true],
    ["future", "Future You", true],
    ["invest", "Invest"],
  ];
  return (
    <header className="sticky top-0 z-40 bg-white/95 shadow-[0_1px_0_rgba(0,46,110,.08)] backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1280px] items-center gap-8 px-8">
        <button onClick={() => open("home")} className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-grow to-emerald-400 text-white"><Sprout size={22} /></span>
          <span className="text-left leading-none">
            <span className="block text-[22px] font-extrabold tracking-tight text-navy">SafeGrow</span>
            <span className="text-[11px] font-semibold text-mute">concept for Paytm</span>
          </span>
        </button>
        <nav className="flex items-center gap-1">
          {links.map(([k, label, isNew]) => (
            <button key={k} onClick={() => open(k)}
              className={`relative rounded-full px-4 py-2 text-[15px] font-semibold transition ${at === k ? "bg-brand-soft text-navy" : "text-ink hover:bg-canvas"}`}>
              {label}
              {isNew && <span className="ml-1.5 rounded-full bg-[#FF3B5C] px-1.5 py-0.5 align-middle text-[9.5px] font-bold text-white">NEW</span>}
              {k === "twin" && twin && twin.gap >= LEVEL_GAP && <span className="absolute right-1 top-1 size-2 rounded-full bg-rose-500" />}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <button onClick={onJudges} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-semibold text-navy hover:bg-canvas">
            <FlaskConical size={16} /> How we tested it
          </button>
          <button onClick={onPhone} title="Show the phone app" className="flex items-center gap-1.5 rounded-full px-3 py-2 text-[14px] font-semibold text-navy hover:bg-canvas">
            <Smartphone size={16} /> Phone view
          </button>
          <PersonaMenu personas={personas} personaKey={personaKey} setPersonaKey={setPersonaKey} {...customTools} />
        </div>
      </div>
    </header>
  );
}

function PersonaMenu({ personas, personaKey, setPersonaKey, custom, onCustomNew, onCustomEdit, onCustomDelete }) {
  const [show, setShow] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const off = (e) => ref.current && !ref.current.contains(e.target) && setShow(false);
    window.addEventListener("mousedown", off);
    return () => window.removeEventListener("mousedown", off);
  }, []);
  const me = personas.find((p) => p.key === personaKey);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setShow((s) => !s)} aria-haspopup="menu" aria-expanded={show}
        className="flex items-center gap-2.5 rounded-full bg-navy py-1.5 pl-1.5 pr-4 text-white">
        <Avatar personaKey={personaKey} size={34} />
        <span className="text-[14.5px] font-bold">{me?.name ?? "…"}</span>
        <ChevronDown size={16} className={`transition ${show ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {show && (
          <motion.div role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            className="absolute right-0 top-[52px] w-[340px] rounded-3xl bg-white p-2 shadow-[0_20px_50px_-15px_rgba(0,46,110,.4)] ring-1 ring-slate-100">
            <p className="px-3 pb-1 pt-2 text-[11.5px] font-bold uppercase tracking-wider text-mute">Try it as</p>
            {personas.filter((p) => !p.custom).map((p) => (
              <button key={p.key} role="menuitem" onClick={() => { setPersonaKey(p.key); setShow(false); }}
                className={`flex w-full items-start gap-3 rounded-2xl p-3 text-left transition hover:bg-canvas ${p.key === personaKey ? "bg-brand-soft" : ""}`}>
                <Avatar personaKey={p.key} size={38} />
                <span className="min-w-0">
                  <span className="block text-[14.5px] font-bold">{p.name} <span className="font-medium text-mute">· {p.role}</span></span>
                  <span className="line-clamp-2 text-[12.5px] leading-snug text-mute">{p.blurb}</span>
                </span>
              </button>
            ))}
            <p className="px-3 pb-1 pt-3 text-[11.5px] font-bold uppercase tracking-wider text-mute">Your own numbers</p>
            {custom ? (
              <div className={`rounded-2xl p-3 ${custom.key === personaKey ? "bg-violet-50" : ""}`}>
                <button role="menuitem" onClick={() => { setPersonaKey(custom.key); setShow(false); }} className="flex w-full items-start gap-3 text-left">
                  <Avatar personaKey={custom.key} size={38} />
                  <span className="min-w-0">
                    <span className="block text-[14.5px] font-bold">{custom.persona.name} <span className="font-medium text-mute">· {custom.persona.role}</span></span>
                    <span className="text-[12.5px] text-mute">Built from your answers</span>
                  </span>
                </button>
                <div className="mt-2 flex gap-2 pl-[50px]">
                  <button onClick={() => { setShow(false); onCustomEdit(); }} className="flex items-center gap-1 rounded-full bg-canvas px-3 py-1.5 text-[12px] font-bold text-navy"><Pencil size={12} /> Edit numbers</button>
                  <button onClick={() => { setShow(false); onCustomDelete(); }} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-bold text-rose-600 hover:bg-rose-50"><Trash2 size={12} /> Delete</button>
                </div>
              </div>
            ) : (
              <button role="menuitem" onClick={() => { setShow(false); onCustomNew(); }}
                className="flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-violet-50">
                <span className="grid size-[38px] place-items-center rounded-full bg-violet-100 text-violet-700"><Plus size={19} /></span>
                <span>
                  <span className="block text-[14.5px] font-bold text-navy">Use my own numbers</span>
                  <span className="text-[12.5px] text-mute">Income, bills, savings, habits · 5 steps</span>
                </span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* --------------------------------------------------------------------- home --- */

function DHome({ data, personas, personaKey, setPersonaKey, open, twin, custom, onCustomNew }) {
  const p = data.plan;
  const steps = [
    [Search, "Read your bank history", "Read-only"],
    [ShieldCheck, "Lock emergency money", "Never touched"],
    [Sprout, "Grow the spare", "Low-risk fund"],
    [TrendingUp, "Invest monthly", "Sized to you"],
  ];
  return (
    <div className="space-y-6">
      {/* hero */}
      <section className={`${CARD} grid grid-cols-12 items-center gap-6 overflow-hidden px-14 py-12`}>
        <div className="col-span-6">
          <span className="inline-flex items-center gap-2 text-[15px] font-bold text-navy">
            <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-grow to-emerald-400 text-white"><Sprout size={16} /></span>
            SafeGrow <span className="rounded-full bg-[#FF3B5C] px-2 py-0.5 text-[10px] text-white">NEW</span>
          </span>
          <h1 className="mt-5 text-[56px] font-bold leading-[1.06] tracking-[-0.02em] text-[#101828]">
            Money sitting idle?<br /><span className="text-brand">Let it grow, safely.</span>
          </h1>
          <p className="mt-5 max-w-[470px] text-[18px] leading-relaxed text-ink/75">
            We keep your emergency money untouched and grow the rest. Takes 10 seconds.
          </p>
          <div className="mt-8 flex items-center gap-3">
            <motion.button whileTap={{ scale: 0.97 }} onClick={() => open("plan")}
              className="flex items-center gap-2 rounded-2xl bg-brand px-7 py-4 text-[17px] font-bold text-white shadow-[0_14px_30px_-12px_rgba(0,186,242,.9)]">
              Check my money <ArrowRight size={19} />
            </motion.button>
            <button onClick={() => open("twin")} className="flex items-center gap-1.5 rounded-full px-5 py-3 text-[15px] font-bold text-navy-2 ring-1 ring-navy-2/40 hover:bg-brand-soft">
              Meet your Calm Twin <ArrowRight size={16} />
            </button>
          </div>
          <div className="mt-9 flex items-center gap-2">
            <span className="mr-1 text-[13px] font-semibold text-mute">See it as</span>
            {personas.map((x) => (
              <button key={x.key} onClick={() => setPersonaKey(x.key)} title={`${x.name} · ${x.role}`}
                className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[13px] font-bold transition ${x.key === personaKey ? "bg-navy text-white" : "bg-canvas text-ink hover:bg-brand-soft"}`}>
                <Avatar personaKey={x.key} size={28} /> {x.name}
              </button>
            ))}
            {!custom && (
              <button onClick={onCustomNew} className="flex items-center gap-1.5 rounded-full border-2 border-dashed border-violet-300 px-3 py-1 text-[13px] font-bold text-violet-700 hover:border-violet-500">
                <Plus size={15} /> My own numbers
              </button>
            )}
          </div>
        </div>
        <div className="col-span-6"><HeroArt data={data} twin={twin} /></div>
      </section>

      {/* product tiles */}
      <section className="grid grid-cols-3 gap-6">
        <Tile Icon={Sprout} label="Spare money" a="Idle paisa," b="ab growing."
          sub={p.safe_to_move > 0 ? `${inr(p.safe_to_move)} of yours is just sitting there.` : "We check every month for money you don't use."}
          cta="Grow it" onClick={() => open("plan")} art={<CoinsArt />} />
        <Tile Icon={Users} label="Calm Twin" a="Meet the" b="calmer you."
          sub="Same salary. No F&O. No panic selling." cta="See my twin" onClick={() => open("twin")}
          art={<TwinArt data={data} twin={twin} />} tint="from-[#dff7ec] to-[#c9f0e3]" />
        <Tile Icon={TrendingUp} label="Monthly SIP" a="SIP jo" b="ruke nahi."
          sub="Keep investing when markets fall. Earn the badge." cta="Start a SIP" onClick={() => open("invest")}
          art={<CrashArt />} tint="from-[#fff4d6] to-[#ffe9b8]" />
      </section>

      <FutureBanner data={data} onOpen={() => open("future")} />

      {/* how it works, in four icons */}
      <section className={`${CARD} grid grid-cols-4 gap-6 px-12 py-9`}>
        {steps.map(([Icon, t, d], i) => (
          <div key={t} className="flex items-center gap-4">
            <span className="relative grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-navy">
              <Icon size={26} />
              <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-navy text-[10px] font-bold text-white">{i + 1}</span>
            </span>
            <div>
              <p className="text-[15.5px] font-bold leading-tight">{t}</p>
              <p className="text-[13px] text-mute">{d}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="grid grid-cols-12 gap-6">
        <div className="col-span-7"><Instructions /></div>
        <p className="col-span-5 flex gap-2 self-start px-2 pt-4 text-[12.5px] leading-relaxed text-mute">
          <Info size={15} className="mt-0.5 shrink-0" />
          Concept prototype for the Paytm Build for India AI Hackathon, not a Paytm product. Bank data is simulated; fund prices are real AMFI NAVs. No real money moves.
        </p>
      </section>
    </div>
  );
}

/* ---- marketing visuals: built from our own shapes, avatars and the AI orb ---- */

const BUBBLES = [
  { e: "🧑‍🎓", bg: "#ffd1dc", x: 0, y: 10 }, { e: "👨‍💻", bg: "#ffe680", x: 215, y: -6 }, { e: "🪴", bg: "#9ff0d8", x: 430, y: 10 },
  { e: "🏪", bg: "#b9f2a1", x: 0, y: 225 }, { e: "orb", bg: "#e4d4ff", x: 430, y: 225 },
  { e: "🧑‍💼", bg: "#f2f59a", x: 0, y: 440 }, { e: "🐷", bg: "#ffc2c2", x: 215, y: 455 }, { e: "📈", bg: "#bfe7ff", x: 430, y: 440 },
];

function HeroArt({ data, twin }) {
  const p = data.plan;
  const big = p.safe_to_move > 0 ? inr(p.safe_to_move) : data.sip.monthly_sip > 0 ? `${inr(data.sip.monthly_sip)}/mo` : inr(data.keep_in_bank);
  const what = p.safe_to_move > 0 ? "can grow safely" : data.sip.monthly_sip > 0 ? "to invest every month" : "emergency money, safe";
  return (
    <div className="relative mx-auto h-[575px] w-[550px]">
      {BUBBLES.map((b, i) => (
        <motion.div key={i} className="absolute grid size-[120px] place-items-center rounded-full text-[58px] shadow-[inset_0_-8px_18px_rgba(0,0,0,.06)]"
          style={{ left: b.x, top: b.y, background: b.bg }}
          animate={{ y: [0, -7, 0] }} transition={{ repeat: Infinity, duration: 3.4 + (i % 3) * 0.6, delay: i * 0.25, ease: "easeInOut" }}>
          {b.e === "orb" ? <AiOrb size={78} mood="idle" /> : <span className="drop-shadow-[0_6px_6px_rgba(0,0,0,.12)]">{b.e}</span>}
        </motion.div>
      ))}

      {/* the product moment */}
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, type: "spring", stiffness: 140 }}
        className="absolute left-[150px] top-[130px] w-[250px] overflow-hidden rounded-[26px] bg-white shadow-[0_30px_60px_-20px_rgba(0,46,110,.35)] ring-1 ring-slate-100">
        <div className="bg-[#e9f9f0] px-5 pb-6 pt-8 text-center">
          <p className="flex items-center justify-center gap-2 text-[34px] font-extrabold tracking-tight text-[#101828]">
            {big}
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.7, type: "spring" }}
              className="grid size-8 place-items-center rounded-full bg-grow text-white"><Check size={19} strokeWidth={3.5} /></motion.span>
          </p>
          <p className="mt-1 text-[17px] font-bold text-[#101828]">{what}</p>
        </div>
        <div className="px-5 py-5 text-center">
          <p className="text-[13.5px] font-semibold">{data.persona.name}'s savings account</p>
          <p className="mt-1 text-[11.5px] text-mute">Unused for {data.assumptions.idle_days} days · emergency money kept</p>
          <p className="mt-3 text-[13px] font-bold text-brand">Grow it in a liquid fund</p>
        </div>
      </motion.div>

      <motion.span initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.9 }}
        className="absolute left-[118px] top-[408px] flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[13px] font-bold text-amber-700 shadow-lg ring-1 ring-amber-100">
        🏅 Crash Survivor 2026
      </motion.span>
      {twin && twin.gap >= LEVEL_GAP && (
        <motion.span initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.1 }}
          className="absolute left-[300px] top-[96px] flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-3.5 text-[13px] font-bold text-navy shadow-lg ring-1 ring-slate-100">
          <TwinAvatar personaKey={data.persona.key} size={26} /> Twin is {inrShort(twin.gap)} ahead
        </motion.span>
      )}
    </div>
  );
}

/** Home banner: the same person at three ages, getting happier as the plan gets better. */
function FutureBanner({ data, onOpen }) {
  return (
    <section className="relative grid grid-cols-12 items-center gap-6 overflow-hidden rounded-[28px] bg-gradient-to-r from-[#0b1f44] via-[#0d3a63] to-[#0e6b4f] px-12 py-10 text-white">
      <div className="col-span-5">
        <p className="flex items-center gap-2 text-[14px] font-bold text-emerald-300"><span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5">NEW</span> Future You</p>
        <h2 className="mt-3 text-[38px] font-bold leading-[1.08] tracking-[-0.01em]">Meet yourself,<br /><span className="text-emerald-300">years from now.</span></h2>
        <p className="mt-3 max-w-[420px] text-[16px] leading-snug text-white/75">
          Drag to the future and see what today's habits build. Change one habit and watch Future You smile.
        </p>
        <button onClick={onOpen} className="mt-6 flex items-center gap-2 rounded-full bg-white px-6 py-3 text-[15px] font-bold text-navy">
          Meet Future You <ArrowRight size={17} />
        </button>
      </div>
      <div className="relative col-span-7 h-[220px]">
        <div className="absolute inset-x-6 bottom-9 h-1.5 rounded-full bg-gradient-to-r from-rose-400/70 via-slate-300/60 to-emerald-400" />
        {[[-0.7, 0.06, 70, "Today"], [0.35, 0.42, 92, "+5 years"], [1, 0.8, 124, "+12 years"]].map(([m, x, sz, l], i) => (
          <motion.div key={l} className="absolute bottom-12 -translate-x-1/2 text-center" style={{ left: `${x * 100}%` }}
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.25 }}>
            <FutureFace mood={m} size={sz} personaKey={data.persona.key} />
            <p className="mt-1.5 text-[13px] font-semibold text-white/80">{l}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}

function Tile({ Icon, label, a, b, sub, cta, onClick, art, tint = "from-[#e4f4ff] to-[#cdeefb]" }) {
  return (
    <div className={`flex min-h-[470px] flex-col overflow-hidden rounded-[28px] bg-gradient-to-b ${tint} px-9 pt-9`}>
      <p className="flex items-center gap-2 text-[15px] font-bold text-ink">
        <span className="grid size-8 place-items-center rounded-xl bg-white text-navy shadow-sm"><Icon size={17} /></span> {label}
      </p>
      <h2 className="mt-5 text-[36px] font-bold leading-[1.1] tracking-[-0.01em] text-[#101828]">{a}<br /><span className="text-brand">{b}</span></h2>
      <p className="mt-3 text-[16px] leading-snug text-ink/80">{sub}</p>
      <button onClick={onClick} className="mt-5 flex w-fit items-center gap-1.5 rounded-full px-4 py-2 text-[15px] font-bold text-navy ring-1 ring-navy/50 transition hover:bg-white/60">
        {cta} <ArrowRight size={16} />
      </button>
      <div className="relative mt-auto h-[190px]">{art}</div>
    </div>
  );
}

function CoinsArt() {
  return (
    <div className="absolute inset-x-0 bottom-0 flex items-end justify-center gap-5 pb-6">
      {[3, 5, 8].map((n, i) => (
        <div key={i} className="flex flex-col-reverse items-center">
          {Array.from({ length: n }, (_, k) => (
            <motion.span key={k} className="-mt-3 block h-[22px] w-[74px] rounded-[50%] border-b-4 border-amber-600/60 bg-gradient-to-b from-amber-300 to-amber-400 shadow-[0_2px_0_rgba(0,0,0,.08)]"
              initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.25 + k * 0.06 }} />
          ))}
        </div>
      ))}
      <motion.span className="absolute bottom-[118px] right-[52px] grid size-16 place-items-center rounded-full bg-grow text-white shadow-lg"
        animate={{ y: [0, -6, 0] }} transition={{ repeat: Infinity, duration: 2.6 }}><Sprout size={32} /></motion.span>
    </div>
  );
}

function TwinArt({ data, twin }) {
  const behind = twin && twin.gap >= LEVEL_GAP;
  return (
    <div className="absolute inset-x-0 bottom-0 flex items-end justify-center gap-10 pb-8">
      {[["You", <Avatar key="a" personaKey={data.persona.key} size={84} />, behind ? 70 : 110], ["Twin", <TwinAvatar key="b" personaKey={data.persona.key} size={84} />, 110]].map(([who, el, h], i) => (
        <div key={who} className="flex flex-col items-center gap-2">
          {el}
          <motion.span className={`w-16 rounded-t-2xl ${i ? "bg-grow" : "bg-rose-400"}`} initial={{ height: 0 }} animate={{ height: h * 0.55 }} transition={{ delay: 0.3 + i * 0.2, duration: 0.7 }} />
          <span className="text-[13px] font-bold text-ink">{who}</span>
        </div>
      ))}
      {behind && (
        <span className="absolute right-6 top-0 rounded-full bg-white px-3 py-1.5 text-[13px] font-bold text-rose-600 shadow">+{inrShort(twin.gap)}</span>
      )}
    </div>
  );
}

function CrashArt() {
  return (
    <div className="absolute inset-x-0 bottom-0 h-full">
      <svg viewBox="0 0 300 150" className="absolute bottom-6 left-0 w-full" preserveAspectRatio="none">
        <motion.path d="M0 60 C40 50 60 40 90 45 S130 110 160 115 S210 70 240 50 S280 30 300 25" fill="none" stroke="#12a150" strokeWidth="5" strokeLinecap="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6 }} />
        {[20, 60, 100, 140, 180, 220, 260].map((x) => <rect key={x} x={x} y={128} width="14" height="14" rx="3" fill="#f59e0b" opacity=".8" />)}
      </svg>
      <motion.span className="absolute right-6 top-2 grid size-[86px] place-items-center rounded-full bg-gradient-to-br from-amber-300 to-amber-500 text-[44px] shadow-lg ring-4 ring-white"
        initial={{ rotate: -20, scale: 0.6 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", delay: 1.2 }}>🏅</motion.span>
    </div>
  );
}

function TwinPromo({ data, twin, onOpen, className = "" }) {
  const behind = twin && twin.gap >= LEVEL_GAP;
  return (
    <div className={`relative overflow-hidden rounded-[28px] bg-[#bfeafc] p-8 ${className}`}>
      <span className="absolute -bottom-16 -right-10 size-52 rounded-full bg-white/30" />
      <h2 className="relative text-[26px] font-extrabold leading-tight text-navy">Meet your<br />Calm Twin</h2>
      <p className="relative mt-2 text-[15px] leading-snug text-navy/80">
        Same salary. Same spending. It never trades F&O and never stops its SIP.
      </p>
      <div className="relative mt-5 flex items-center gap-3">
        <Avatar personaKey={data.persona.key} size={48} />
        <span className="text-[13px] font-bold text-navy/60">vs</span>
        <TwinAvatar personaKey={data.persona.key} size={48} />
        {twin && (
          <span className="ml-1 text-[14px] font-bold leading-tight text-navy">
            {behind ? <>Twin is <span className="text-rose-600">{inrShort(twin.gap)}</span> ahead</> : "You're level 🤝"}
          </span>
        )}
      </div>
      <motion.button whileTap={{ scale: 0.97 }} onClick={onOpen}
        className="relative mt-6 inline-flex items-center gap-2 rounded-full bg-[#111827] px-5 py-2.5 text-[14px] font-bold text-white">
        See my twin <ArrowRight size={16} />
      </motion.button>
    </div>
  );
}

function Strip({ Icon, tone, title, sub, cta, onClick }) {
  return (
    <div className={`${CARD} flex items-center gap-5 px-7 py-5`}>
      <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${tone}`}><Icon size={24} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[18px] font-bold leading-snug">{title}</p>
        <p className="text-[14.5px] text-ink/70">{sub}</p>
      </div>
      <button onClick={onClick} className="flex shrink-0 items-center gap-1.5 rounded-full px-5 py-2 text-[15px] font-bold text-navy-2 ring-1 ring-navy-2/40 hover:bg-brand-soft">
        {cta} <ArrowRight size={16} />
      </button>
    </div>
  );
}

/* --------------------------------------------------------------------- plan --- */

function PageHead({ trail, title, right, open }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <div>
        <p className="flex items-center gap-1 text-[13px] font-semibold text-mute">
          {trail.map(([label, to], i) => (
            <span key={label} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={14} />}
              {to ? <button onClick={() => open(to)} className="hover:text-navy">{label}</button> : <span className="text-ink">{label}</span>}
            </span>
          ))}
        </p>
        <h1 className="mt-1 text-[32px] font-extrabold tracking-tight text-navy">{title}</h1>
      </div>
      {right}
    </div>
  );
}

function DPlan(ctx) {
  const { data, twin, open, settings, setSettings, onJudges } = ctx;
  const p = data.plan;
  const total = useCountUp(p.current_balance);
  const keep = data.keep_in_bank;
  return (
    <>
      <PageHead open={open} trail={[["Home", "home"], ["My money plan"]]} title={`${data.persona.name}, here's your money plan`}
        right={<span className="flex items-center gap-2 text-[13px] text-mute"><AiOrb size={26} mood="happy" /> Made by Grow from {data.txn_count} transactions</span>} />
      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-8 overflow-hidden rounded-[28px] bg-gradient-to-br from-navy to-navy-2 p-8 text-white">
          <p className="text-[14px] text-white/75">Money in your bank today</p>
          <p className="text-[48px] font-extrabold leading-tight tracking-tight">{inr(total)}</p>
          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-white/15">
            {[[keep, "bg-white"], [p.safe_to_move, "bg-grow"]].map(([v, c], i) => (
              <motion.span key={i} className={c} initial={{ width: 0 }} animate={{ width: `${(v / p.current_balance) * 100}%` }} transition={{ delay: 0.3 + i * 0.2, duration: 0.6 }} />
            ))}
          </div>
          <div className="mt-5 grid grid-cols-3 gap-4">
            {[
              ["Keep for emergencies", inr(keep), "bg-white"],
              ["Can grow", inr(p.safe_to_move), "bg-grow"],
              ["Invest each month", data.sip.monthly_sip > 0 ? `${inr(data.sip.monthly_sip)}` : "Not yet", "bg-violet-400"],
            ].map(([l, v, dot]) => (
              <div key={l} className="rounded-2xl bg-white/10 p-4">
                <p className="flex items-center gap-1.5 text-[12.5px] text-white/75"><i className={`size-2 rounded-full ${dot}`} /> {l}</p>
                <p className="mt-1 text-[22px] font-extrabold">{v}</p>
              </div>
            ))}
          </div>
        </div>
        <TwinPromo className="col-span-4" data={data} twin={twin} onOpen={() => open("twin")} />

        <Layout.Provider value="desktop">
          <div className="col-span-12 grid grid-cols-3 gap-6">
            {pockets(ctx).map((pk) => <Pocket key={pk.n} {...pk} />)}
          </div>
        </Layout.Provider>

        <div className="col-span-8 space-y-6">
          <div className={`${CARD} p-7`}>
            <h3 className="text-[18px] font-bold text-navy">Your balance, last 6 months</h3>
            <p className="mb-3 text-[13.5px] text-mute">
              The green line is the lowest your balance went in {data.assumptions.idle_days} days ({inr(p.idle_floor)}). Money above both lines just sat there.
            </p>
            <BalanceChart data={data} />
          </div>
          <div className={`${CARD} p-7`}>
            <h3 className="text-[18px] font-bold text-navy">Questions you might have</h3>
            <PlanQuestions data={data} />
          </div>
        </div>

        <div className="col-span-4 space-y-6">
          {data.custom && <div className={`${CARD} p-7`}><AllMoney data={data} /></div>}
          <div className={`${CARD} p-7`}>
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-navy">Assumptions</h3>
              <button onClick={() => setSettings(DEFAULT_SETTINGS)} className="flex items-center gap-1 text-[12.5px] font-semibold text-brand"><RotateCcw size={13} /> Reset</button>
            </div>
            <div className="mt-4 space-y-4">
              {SLIDERS.map(([k, label, min, max, step, fmt, scale]) => {
                const v = settings[k] * scale;
                return (
                  <div key={k}>
                    <div className="mb-1.5 flex justify-between text-[13px]"><span>{label}</span><b className="text-navy">{fmt(v)}</b></div>
                    <Range value={v} min={min} max={max} step={step} tone="blue" label={label}
                      onChange={(x) => setSettings((s) => ({ ...s, [k]: x / scale }))} />
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-[12px] text-mute">Every number on this page updates as you move these.</p>
          </div>
          <button onClick={onJudges} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-navy py-4 text-[15px] font-bold text-white hover:bg-navy-2">
            <FlaskConical size={18} /> How we tested it (for judges)
          </button>
          <p className="px-2 text-[12px] leading-snug text-mute">
            Emergency money covers {monthsTxt(data.assumptions.months_cover)} of spending plus a cushion for how much it varies. Bank data is simulated; fund history is real.
          </p>
        </div>
      </div>
    </>
  );
}

/* --------------------------------------------------------------------- twin --- */

function DTwin({ data, twin, open, tradingValue, setTradingValue, onShare, go, risk }) {
  const head = (
    <PageHead open={open} trail={[["Home", "home"], ["My money plan", "plan"], ["Calm Twin"]]} title="You vs your Calm Twin"
      right={twin && (
        <div className="flex gap-3">
          <button onClick={onShare} className="flex items-center gap-2 rounded-full bg-grow px-5 py-2.5 text-[14.5px] font-bold text-white shadow-[0_10px_22px_-10px_rgba(18,161,80,.9)]">
            <Share2 size={16} /> Share my card
          </button>
          <button onClick={() => open("future")} className="flex items-center gap-2 rounded-full bg-navy px-5 py-2.5 text-[14.5px] font-bold text-white">
            Meet Future You <ArrowRight size={16} />
          </button>
        </div>
      )} />
  );
  if (!twin) return <>{head}<Spinner /></>;
  const crash = biggestCrash(twin);
  const behind = twin.gap >= LEVEL_GAP;
  return (
    <>
      {head}
      <Layout.Provider value="desktop">
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-5"><Hero data={data} twin={twin} behind={behind} ahead={twin.gap <= -LEVEL_GAP} /></div>
          <div className="col-span-7"><Breakdown twin={twin} tradingValue={tradingValue} setTradingValue={setTradingValue} /></div>
          {crash && <div className="col-span-5"><CrashCard crash={crash} fund={twin.fund} name={data.persona.name} /></div>}
          <div className={crash ? "col-span-7" : "col-span-12"}>{behind ? <GrowthChart twin={twin} crash={crash} /> : <Emergency twin={twin} />}</div>
          {behind && <div className="col-span-5"><Emergency twin={twin} /></div>}
          {behind && (
            <div className="col-span-7 flex flex-col justify-between rounded-[28px] bg-gradient-to-br from-grow-soft to-white p-8 ring-1 ring-emerald-100">
              <div>
                <AiSays mood="talking" size={46}>
                  Restart a monthly investment and you start matching your twin from next month. I'll keep your emergency money safe first.
                </AiSays>
              </div>
              <div className="mt-6 flex items-center gap-4">
                <Button variant="grow" className="!w-auto px-8" onClick={() => go(risk ? "options" : "risk")}><Sprout size={19} /> Catch up with my twin</Button>
                <span className="text-[12.5px] text-mute">Past returns don't promise future returns.</span>
              </div>
            </div>
          )}
        </div>
      </Layout.Provider>
      <p className="mt-6 flex max-w-[900px] gap-2 text-[12.5px] leading-snug text-mute">
        <Info size={15} className="mt-px shrink-0" />
        Your twin uses your real bank lines, as sorted by the AI reader. Fund prices are real (AMFI NAV, up to {ym(twin.as_of.slice(0, 7))}).
        We can't see inside a trading app, so you tell us what's left there.
      </p>
    </>
  );
}

/* ----------------------------------------------------------- Future You ----- */

function DFuture({ data, twin, future, settings, open, go, risk }) {
  return (
    <>
      <PageHead open={open} trail={[["Home", "home"], ["My money plan", "plan"], ["Future You"]]} title="Meet Future You"
        right={<button onClick={() => open("twin")} className="rounded-full px-5 py-2.5 text-[14.5px] font-bold text-navy ring-1 ring-slate-200 hover:bg-white">See my Calm Twin</button>} />
      <Layout.Provider value="desktop">
        <FutureYou data={data} twin={twin} future={future} settings={settings} back={() => open("plan")}
          onStart={() => go(risk ? "options" : "risk")} />
      </Layout.Provider>
    </>
  );
}

/* -------------------------------------------------- step-by-step flows ------- */

function DFlow({ data, twin, portfolio, options, open, renderFlow, screen }) {
  const title = { spare: "Grow your spare money", risk: "Two quick questions", options: "Where to invest every month", option: "Fund details", done: "All set" }[screen.name];
  const p = data.plan;
  return (
    <>
      <PageHead open={open} trail={[["Home", "home"], ["My money plan", "plan"], [title]]} title={title} />
      <div className="grid grid-cols-12 gap-6">
        <aside className="col-span-4">
          <div className={`${CARD} sticky top-[96px] p-7`}>
            <div className="flex items-center gap-3">
              <Avatar personaKey={data.persona.key} size={46} />
              <div>
                <p className="text-[17px] font-bold">{data.persona.name}</p>
                <p className="text-[13px] text-mute">{data.persona.role} · {data.persona.city}</p>
              </div>
            </div>
            <div className="mt-5 space-y-2.5">
              {[
                ["Emergency money", inr(data.keep_in_bank), "Stays in your bank"],
                ["Spare money", inr(p.safe_to_move), portfolio.spare > 0 ? `${inr(portfolio.spare)} growing` : "Not moved yet"],
                ["Monthly investing", data.sip.monthly_sip > 0 ? `${inr(data.sip.monthly_sip)}/mo` : "Not yet",
                  portfolio.sip ? `${inr(portfolio.sip.monthly)}/mo in ${options?.[portfolio.sip.key]?.name ?? "your fund"}` : "Not started"],
              ].map(([l, v, s]) => (
                <div key={l} className="rounded-2xl bg-canvas px-4 py-3">
                  <div className="flex justify-between text-[13.5px]"><span className="font-semibold">{l}</span><b className="text-navy">{v}</b></div>
                  <p className="mt-0.5 flex items-center gap-1 text-[12px] text-mute">{s.includes("growing") || s.includes("/mo in") ? <Check size={12} className="text-grow" /> : null}{s}</p>
                </div>
              ))}
            </div>
            {twin && twin.gap >= LEVEL_GAP && (
              <button onClick={() => open("twin")} className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-rose-50 p-3 text-left ring-1 ring-rose-100">
                <TwinAvatar personaKey={data.persona.key} size={38} />
                <span className="flex-1 text-[13px] font-semibold leading-snug text-navy">Your twin is {inrShort(twin.gap)} ahead. Investing every month closes the gap.</span>
                <ArrowRight size={16} className="text-navy" />
              </button>
            )}
          </div>
        </aside>
        <div className="no-scrollbar relative col-span-8 h-[calc(100dvh-190px)] min-h-[560px] overflow-y-auto rounded-[28px] bg-canvas ring-1 ring-slate-200">
          <div className="mx-auto max-w-[640px]">{renderFlow()}</div>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ bits ------ */

function ConsentModal({ open, onClose, onAccept }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[90] grid place-items-center bg-[#0b1526]/55 p-4 backdrop-blur-sm" onClick={onClose}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div role="dialog" aria-label="Allow access to bank history" onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.96, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 10 }}
            className="w-full max-w-[480px] rounded-3xl bg-white p-8 shadow-2xl">
            <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-navy"><Lock size={26} /></span>
            <h2 className="mt-4 text-[23px] font-bold leading-snug text-navy">Can SafeGrow look at your bank history?</h2>
            <p className="mt-1.5 text-[14.5px] text-mute">We need it to see how much money you use each month.</p>
            <ul className="mt-5 space-y-3">
              {POINTS.map(([a, b, c]) => (
                <li key={b} className="flex gap-3 text-[15px] leading-snug">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-grow-soft text-grow"><Check size={13} strokeWidth={3} /></span>
                  <span>{a}<b>{b}</b>{c}</span>
                </li>
              ))}
            </ul>
            <div className="mt-7 grid grid-cols-[1fr_1.4fr] gap-3">
              <Button variant="ghost" onClick={onClose}>Not now</Button>
              <Button onClick={onAccept}>Yes, allow</Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Spinner() {
  return <div className="grid h-[50vh] place-items-center"><AiOrb size={72} mood="thinking" /></div>;
}

function Problem({ onRetry }) {
  return (
    <div className="flex h-[60vh] flex-col items-center justify-center text-center">
      <WifiOff size={44} className="text-mute" />
      <p className="mt-4 text-[20px] font-bold text-navy">Can't reach the SafeGrow server</p>
      <p className="mt-1 text-[14px] text-mute">Start it with <code className="rounded bg-white px-1">uvicorn api.main:app</code></p>
      <button onClick={onRetry} className="mt-5 flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 font-bold text-white"><RefreshCw size={16} /> Try again</button>
    </div>
  );
}
