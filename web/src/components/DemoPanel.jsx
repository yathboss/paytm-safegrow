import { FlaskConical, Monitor, Pencil, Plus, RotateCcw, Sprout, Trash2, UserRound } from "lucide-react";
import { Avatar, Range } from "./ui";
import Instructions from "./Instructions";
import { DEFAULT_SETTINGS, monthsTxt } from "../lib";

export const SLIDERS = [
  ["months_cover", "Emergency money to keep", 1, 6, 0.5, (v) => `${monthsTxt(v)} of spending`, 1],
  ["inflation", "Prices rise per year", 2, 8, 0.25, (v) => `${v.toFixed(2)}%`, 100],
  ["savings_rate", "Savings account interest", 2, 4, 0.1, (v) => `${v.toFixed(1)}%`, 100],
  ["liquid_rate", "Liquid fund return (assumed)", 4, 8, 0.1, (v) => `${v.toFixed(1)}%`, 100],
];

/** Left-hand panel on desktop: who to demo as, and the assumptions behind the numbers. */
export default function DemoPanel({ personas, personaKey, setPersonaKey, settings, setSettings, onJudges, onDesktop, custom, onCustomNew, onCustomEdit, onCustomDelete }) {
  return (
    <aside className="no-scrollbar w-full max-w-[400px] px-5 py-8 lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto lg:px-1 lg:py-1">
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-grow to-emerald-400 text-white shadow-[0_10px_25px_-10px_rgba(18,161,80,.8)]"><Sprout size={26} /></span>
        <div>
          <h1 className="text-[28px] font-extrabold leading-none tracking-tight text-navy">SafeGrow</h1>
          <p className="mt-1 text-[12.5px] text-mute">Concept prototype · Paytm Build for India AI Hackathon</p>
        </div>
      </div>
      {onDesktop && (
        <button onClick={onDesktop} className="mt-4 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[13px] font-bold text-navy ring-1 ring-slate-200 hover:ring-brand">
          <Monitor size={15} /> Switch to desktop website view
        </button>
      )}
      <p className="mt-5 text-[15px] leading-relaxed text-ink/85">
        Finds money sitting unused in your savings account, keeps your emergency money safe, and helps the rest grow,
        plus a monthly investment sized from what you <i>actually</i> save.
      </p>

      <Instructions />

      <h2 className="mt-7 text-[12px] font-bold uppercase tracking-wider text-mute">Try it as</h2>
      <div className="mt-2.5 space-y-2">
        {personas.filter((p) => !p.custom).map((p) => {
          const on = p.key === personaKey;
          return (
            <button key={p.key} onClick={() => setPersonaKey(p.key)}
              className={`flex w-full items-start gap-3 rounded-2xl p-3 text-left transition ${on ? "bg-white shadow-[0_6px_20px_-10px_rgba(0,46,110,.35)] ring-2 ring-brand" : "bg-white/50 hover:bg-white"}`}>
              <Avatar personaKey={p.key} size={40} />
              <div className="min-w-0">
                <p className="text-[15px] font-bold">{p.name} <span className="font-medium text-mute">· {p.role}</span></p>
                <p className={`text-[12.5px] leading-snug text-mute ${on ? "" : "line-clamp-1"}`}>{p.city} · {p.blurb}</p>
              </div>
            </button>
          );
        })}
      </div>

      <h2 className="mt-6 text-[12px] font-bold uppercase tracking-wider text-mute">Or use your own numbers</h2>
      {custom ? (
        <div className={`mt-2.5 rounded-2xl p-3 transition ${personaKey === custom.key ? "bg-white shadow-[0_6px_20px_-10px_rgba(0,46,110,.35)] ring-2 ring-violet-500" : "bg-white/50"}`}>
          <button onClick={() => setPersonaKey(custom.key)} className="flex w-full items-start gap-3 text-left">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white"><UserRound size={20} /></span>
            <div className="min-w-0">
              <p className="text-[15px] font-bold">{custom.persona.name} <span className="font-medium text-mute">· {custom.persona.role}</span></p>
              <p className="text-[12.5px] text-mute">Built from your answers · saved in this browser</p>
            </div>
          </button>
          <div className="mt-2.5 flex gap-2 pl-[52px]">
            <button onClick={onCustomEdit} className="flex items-center gap-1 rounded-full bg-canvas px-3 py-1.5 text-[12px] font-bold text-navy"><Pencil size={12} /> Edit numbers</button>
            <button onClick={onCustomDelete} className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-bold text-rose-600 hover:bg-rose-50"><Trash2 size={12} /> Delete</button>
          </div>
        </div>
      ) : (
        <button onClick={onCustomNew}
          className="mt-2.5 flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-violet-300 bg-white/50 p-3 text-left hover:border-violet-500 hover:bg-white">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-700"><Plus size={20} /></span>
          <div>
            <p className="text-[15px] font-bold text-navy">Use my own numbers</p>
            <p className="text-[12.5px] text-mute">Your income, bills, savings and habits in 5 short steps</p>
          </div>
        </button>
      )}

      <div className="mt-7 flex items-center justify-between">
        <h2 className="text-[12px] font-bold uppercase tracking-wider text-mute">Assumptions</h2>
        <button onClick={() => setSettings(DEFAULT_SETTINGS)} className="flex items-center gap-1 text-[12px] font-semibold text-brand"><RotateCcw size={13} /> Reset</button>
      </div>
      <div className="mt-2 space-y-3.5 rounded-2xl bg-white/60 p-4">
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

      <button onClick={onJudges}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-navy py-3.5 text-[15px] font-bold text-white transition hover:bg-navy-2">
        <FlaskConical size={18} /> How we tested it (for judges)
      </button>
      <p className="mt-3 text-[12px] leading-snug text-mute">
        Bank data is simulated. Fund history is real (AMFI NAVs). No real money moves.
      </p>
    </aside>
  );
}
