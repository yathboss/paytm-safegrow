import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { RefreshCw, WifiOff } from "lucide-react";
import { api, clearCustom, DEFAULT_SETTINGS, isCustom, loadCustom, saveCustom } from "./lib";
import { PhoneFrame } from "./components/ui";
import DemoPanel from "./components/DemoPanel";
import JudgesModal from "./components/JudgesModal";
import Home from "./screens/Home";
import ConsentSheet from "./screens/Consent";
import Analyzing from "./screens/Analyzing";
import Plan from "./screens/Plan";
import Spare from "./screens/Spare";
import { OptionDetail, Options, RiskCheck } from "./screens/Invest";
import Done from "./screens/Done";
import Twin from "./screens/Twin";
import FutureYou from "./screens/FutureYou";
import ShareSheet from "./components/ShareSheet";
import DesktopApp from "./desktop/DesktopApp";
import ProfileBuilder from "./components/ProfileBuilder";
import Splash from "./components/Splash";

const DEFAULT_TRADING_VALUE = 20000; // only counts when trading was seen in the bank lines
const SPLASH_MIN_MS = 1500; // long enough for the entry animation to finish
const FRESH = { stack: [{ name: "home" }], consented: false, risk: null, portfolio: { spare: 0, sip: null } };

export default function App() {
  const [demoPersonas, setPersonas] = useState([]);
  const [customProfile, setCustomProfile] = useState(loadCustom);   // the user's own answers (this browser only)
  const [custom, setCustom] = useState(null);                       // what the server made of them: key, persona, holdings
  const [builder, setBuilder] = useState(null);                     // null = closed, else the answers to start from
  const [personaKey, setPersonaKey] = useState("student");
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [data, setData] = useState(null);
  const [options, setOptions] = useState(null);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  const [journey, setJourney] = useState(FRESH);
  const [consentOpen, setConsentOpen] = useState(false);
  const [sipAmount, setSipAmount] = useState(1000);
  const [judges, setJudges] = useState(false);
  const [twin, setTwin] = useState(null);
  const [future, setFuture] = useState(null);
  const [picks, setPicks] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [tradingValue, setTradingValue] = useState(null); // what's left in the trading app, typed by the user
  const scrollRef = useRef(null);
  const wide = useWide();
  const [view, setView] = useState("desktop"); // on a laptop: the full website, or the phone mock-up

  // loading screen: shown once per visit, until the first data is in and the entry has played
  const [minShown, setMinShown] = useState(false);
  const [splash, setSplash] = useState(true);
  const splashReady = minShown && !!(data || error);
  useEffect(() => { const t = setTimeout(() => setMinShown(true), SPLASH_MIN_MS); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (!splashReady) return;
    const t = setTimeout(() => setSplash(false), 450); // a moment for Grow's smile
    return () => clearTimeout(t);
  }, [splashReady]);
  const splashLayer = <AnimatePresence>{splash && <Splash key="splash" ready={splashReady} />}</AnimatePresence>;

  const personas = custom ? [...demoPersonas, { ...custom.persona, custom: true }] : demoPersonas;
  const defaultTrading = isCustom(personaKey) ? custom?.holdings.trading ?? 0 : DEFAULT_TRADING_VALUE;
  const openAfterSwitch = useRef(false);

  const { stack, consented, risk, portfolio } = journey;
  const screen = stack[stack.length - 1];
  const patch = (p) => setJourney((j) => ({ ...j, ...p }));
  const go = (name, params = {}) => setJourney((j) => ({ ...j, stack: [...j.stack, { name, params }] }));
  const replace = useCallback((name, params = {}) => setJourney((j) => ({ ...j, stack: [...j.stack.slice(0, -1), { name, params }] })), []);
  const back = () => setJourney((j) => ({ ...j, stack: j.stack.length > 1 ? j.stack.slice(0, -1) : j.stack }));

  // static data: personas + fund history (amounts are scaled on the client)
  useEffect(() => {
    Promise.all([api.personas(), api.options(1000, 10000)])
      .then(([p, o]) => { setPersonas(p); setOptions(Object.fromEntries(o.map((x) => [x.key, x]))); setError(null); })
      .catch((e) => setError(e.message));
  }, [retry]);

  // a saved custom account: register it with the server (it may have restarted since last time)
  useEffect(() => {
    if (!customProfile) return;
    api.custom(customProfile).then(setCustom).catch(() => { setCustom(null); });
  }, [customProfile, retry]);

  // switching person starts the journey again
  useEffect(() => { setJourney(FRESH); setConsentOpen(false); setData(null); setTwin(null); setFuture(null); setTradingValue(null); setShareOpen(false); }, [personaKey]);
  // ...unless the user just built their own numbers: then go straight to reading them
  useEffect(() => {
    if (!openAfterSwitch.current) return;
    openAfterSwitch.current = false;
    setJourney({ ...FRESH, consented: true, stack: [{ name: "home" }, { name: "analyzing", params: { next: "plan" } }] });
  }, [personaKey]);

  const customSaved = (profile, res) => {
    saveCustom(profile);
    setCustomProfile(profile);
    setCustom(res);
    setBuilder(null);
    if (res.key === personaKey) {           // same answers as before: just show the plan again
      setJourney({ ...FRESH, consented: true, stack: [{ name: "home" }, { name: "analyzing", params: { next: "plan" } }] });
    } else {
      openAfterSwitch.current = true;
      setPersonaKey(res.key);
    }
  };
  const customDelete = () => {
    clearCustom();
    setCustomProfile(null);
    setCustom(null);
    if (isCustom(personaKey)) setPersonaKey("student");
  };
  const customTools = {
    custom, onCustomNew: () => setBuilder({}), onCustomEdit: () => setBuilder(customProfile ?? {}), onCustomDelete: customDelete,
  };

  // the plan follows the person and the assumptions
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api.plan(personaKey, settings)
        .then((d) => { if (alive) { setData(d); setError(null); } })
        .catch((e) => alive && setError(e.message));
    }, 120);
    return () => { alive = false; clearTimeout(t); };
  }, [personaKey, settings, retry]);

  // the Calm Twin follows the same inputs, plus the trading-account value
  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api.twin(personaKey, settings, tradingValue ?? defaultTrading)
        .then((d) => alive && setTwin(d))
        .catch(() => alive && setTwin(null)); // the plan still works without it
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [personaKey, settings, tradingValue, defaultTrading, retry]);

  // Grow's picks: spare money step by step into investing, plus the SIP from income
  useEffect(() => {
    let alive = true;
    setPicks(null);
    api.picks(personaKey, settings).then((d) => alive && setPicks(d)).catch(() => alive && setPicks(null));
    return () => { alive = false; };
  }, [personaKey, settings, retry]);

  // Future You: age, habits from the bank lines, and real return ranges
  useEffect(() => {
    let alive = true;
    api.future(personaKey).then((d) => alive && setFuture(d)).catch(() => alive && setFuture(null));
    return () => { alive = false; };
  }, [personaKey, retry]);

  useEffect(() => { if (data) setSipAmount(data.sip.monthly_sip || 1000); }, [data?.persona.key, data?.sip.monthly_sip]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [stack.length, screen.name]);

  const openPlan = () => (consented ? go("plan") : setConsentOpen(true));
  const analyzed = useCallback(() => replace("plan"), [replace]);
  const toPlan = () => patch({ stack: [{ name: "home" }, { name: "plan" }] });
  const toHome = () => patch({ stack: [{ name: "home" }] });

  const ctx = { data, settings, options, personaKey, portfolio, risk, go, back, sipAmount, setSipAmount, twin, future, picks };
  const render = () => {
    switch (screen.name) {
      case "home": return <Home {...ctx} onStart={openPlan} custom={custom} onCustomNew={() => setBuilder({})} />;
      case "analyzing": return <Analyzing data={data} onDone={analyzed} />;
      case "plan": return <Plan {...ctx} />;
      case "spare": return <Spare {...ctx} onInvest={(amount) => {
        patch({ portfolio: { ...portfolio, spare: amount } });
        replace("done", { kind: "spare", amount });
      }} />;
      case "risk": return <RiskCheck back={back} onDone={(r) => { patch({ risk: r }); replace("options"); }} />;
      case "options": return <Options {...ctx} onRetake={() => go("risk")} />;
      case "option": return <OptionDetail {...ctx} params={screen.params} onStart={(key) => {
        patch({ portfolio: { ...portfolio, sip: { key, monthly: sipAmount } } });
        go("done", { kind: "sip", key, amount: sipAmount });
      }} />;
      case "twin": return <Twin {...ctx} tradingValue={tradingValue ?? defaultTrading} setTradingValue={setTradingValue}
        onCatchUp={() => go(risk ? "options" : "risk")} onShare={() => setShareOpen(true)} onFuture={() => go("future")} />;
      case "future": return <FutureYou data={data} twin={twin} future={future} back={back} settings={settings}
        onStart={() => go(risk ? "options" : "risk")} />;
      case "done": return <Done {...ctx} params={screen.params} onPlan={toPlan} onHome={toHome} />;
      default: return null;
    }
  };

  if (wide && view === "desktop") {
    return (
      <>
        <DesktopApp {...customTools} personas={personas} personaKey={personaKey} setPersonaKey={setPersonaKey} settings={settings} setSettings={setSettings}
          data={data} twin={twin} future={future} picks={picks} options={options} error={error} onRetry={() => setRetry((r) => r + 1)}
          screen={screen} consented={consented} setConsented={() => patch({ consented: true })} risk={risk} portfolio={portfolio}
          go={go} replace={replace} setStack={(names) => patch({ stack: names.map((name) => ({ name })) })}
          tradingValue={tradingValue ?? defaultTrading} setTradingValue={setTradingValue}
          renderFlow={render} onJudges={() => setJudges(true)} onPhone={() => setView("phone")} />
        <AnimatePresence>
          {judges && data && <JudgesModal personaKey={personaKey} settings={settings} data={data} options={options} onClose={() => setJudges(false)} />}
        </AnimatePresence>
        <ProfileBuilder open={!!builder} initial={builder && Object.keys(builder).length ? builder : null} wide={wide}
          onClose={() => setBuilder(null)} onSaved={customSaved} />
        {splashLayer}
      </>
    );
  }

  return (
    <div className="min-h-dvh bg-[radial-gradient(1200px_600px_at_0%_0%,#dff3fd_0%,transparent_60%),radial-gradient(900px_600px_at_100%_100%,#e3f6ea_0%,transparent_55%)] lg:flex lg:items-center lg:justify-center lg:gap-16 lg:px-10 lg:py-8">
      <div className="hidden lg:block">
        <DemoPanel {...customTools} personas={personas} personaKey={personaKey} setPersonaKey={setPersonaKey}
          settings={settings} setSettings={setSettings} onJudges={() => setJudges(true)} onDesktop={() => setView("desktop")} />
      </div>

      <PhoneFrame scrollRef={scrollRef} overlay={<>
        <ConsentSheet open={consentOpen} onClose={() => setConsentOpen(false)}
          onAccept={() => { setConsentOpen(false); patch({ consented: true }); go("analyzing"); }} />
        <ShareSheet open={shareOpen && screen.name === "twin"} onClose={() => setShareOpen(false)} twin={twin} name={data?.persona.name} />
      </>}>
        {error ? (
          <div className="flex h-full flex-col items-center justify-center px-8 text-center">
            <WifiOff size={40} className="text-mute" />
            <p className="mt-4 text-[17px] font-bold text-navy">Can't reach the SafeGrow server</p>
            <p className="mt-1 text-[13px] text-mute">Start it with <code className="rounded bg-white px-1">uvicorn api.main:app</code></p>
            <button onClick={() => setRetry((r) => r + 1)} className="mt-5 flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 font-bold text-white"><RefreshCw size={16} /> Try again</button>
          </div>
        ) : !data ? (
          <div className="grid h-full place-items-center"><span className="size-9 animate-spin rounded-full border-4 border-brand border-t-transparent" /></div>
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={`${stack.length}-${screen.name}`} className="min-h-full"
              initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -28 }} transition={{ duration: 0.2 }}>
              {render()}
            </motion.div>
          </AnimatePresence>
        )}
      </PhoneFrame>

      {/* on a real phone the demo controls sit below the app */}
      <div className="lg:hidden">
        <DemoPanel {...customTools} personas={personas} personaKey={personaKey} setPersonaKey={setPersonaKey}
          settings={settings} setSettings={setSettings} onJudges={() => setJudges(true)} />
      </div>

      <AnimatePresence>
        {judges && data && <JudgesModal personaKey={personaKey} settings={settings} data={data} options={options} onClose={() => setJudges(false)} />}
      </AnimatePresence>
      <ProfileBuilder open={!!builder} initial={builder && Object.keys(builder).length ? builder : null} wide={false}
        onClose={() => setBuilder(null)} onSaved={customSaved} />
      {splashLayer}
    </div>
  );
}

/** True on laptop-sized screens, where the full website layout fits. */
function useWide() {
  const q = "(min-width: 1180px)";
  const [wide, setWide] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}
