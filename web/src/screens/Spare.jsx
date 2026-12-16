import { useState } from "react";
import { motion } from "motion/react";
import { History, ShieldCheck, Zap } from "lucide-react";
import { BottomCTA, Button, Card, Chip, Range, RiskMeter, TopBar } from "../components/ui";
import { inr, pct, roundDown } from "../lib";

export default function Spare({ data, settings, options, back, onInvest }) {
  const p = data.plan;
  const max = p.safe_to_move;
  const [amt, setAmt] = useState(max);
  const liquid = options?.liquid;
  const extraRate = settings.liquid_rate - settings.savings_rate;
  const savYr = amt * settings.savings_rate;
  const fundYr = amt * settings.liquid_rate;
  const instant = Math.min(data.instant_access.cap, data.instant_access.share * amt);
  // last year's real result, scaled to the chosen amount
  const lastYear = liquid?.lumpsum_1y ? (liquid.lumpsum_1y.value / liquid.lumpsum_1y.invested) * amt : null;
  const chips = [0.25, 0.5, 1].map((f) => Math.max(500, roundDown(max * f, 500)));

  return (
    <div>
      <TopBar title="Grow spare money" onBack={back} />

      <Card className="mt-1">
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-semibold text-mute">How much do you want to grow?</p>
          <RiskMeter level={1} label="Low" />
        </div>
        <motion.p key={amt} initial={{ scale: 0.96 }} animate={{ scale: 1 }} className="mt-2 text-[38px] font-extrabold tracking-tight text-grow">{inr(amt)}</motion.p>
        {max > 500 && <div className="mt-2"><Range value={amt} min={500} max={max} step={500} onChange={setAmt} label="Amount to grow" /></div>}
        <div className="mt-3 flex gap-2">
          {chips.map((c, i) => (
            <button key={i} onClick={() => setAmt(c)}
              className={`flex-1 rounded-full py-1.5 text-[13px] font-semibold ring-1 transition ${amt === c ? "bg-grow text-white ring-grow" : "bg-white text-ink ring-slate-200"}`}>
              {i === 2 ? "All" : i === 1 ? "Half" : "A quarter"}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[12.5px] text-mute">Up to {inr(max)}: money you haven't touched in {data.assumptions.idle_days} days, above your emergency money.</p>
      </Card>

      <Card>
        <p className="text-center text-[13.5px] text-mute">You could earn about</p>
        <p className="text-center text-[32px] font-extrabold text-grow">+{inr((amt * extraRate) / 12)}<span className="text-[16px] font-bold"> a month</span></p>
        <p className="text-center text-[13.5px] text-mute">more than your savings account gives</p>
        <div className="mt-4 space-y-2.5">
          {[["Savings account", savYr, "bg-slate-300", settings.savings_rate], ["Liquid fund", fundYr, "bg-grow", settings.liquid_rate]].map(([l, v, c, r]) => (
            <div key={l} className="flex items-center gap-2 text-[13px]">
              <span className="w-[104px] shrink-0 text-mute">{l} <span className="text-[11px]">({(r * 100).toFixed(1)}%)</span></span>
              <motion.span className={`h-3.5 rounded-full ${c}`} animate={{ width: `${(v / Math.max(fundYr, 1)) * 52}%` }} />
              <span className="font-bold">{inr(v)}/yr</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11.5px] text-mute">Uses an assumed {(settings.liquid_rate * 100).toFixed(1)}% a year. Not guaranteed.</p>
      </Card>

      {liquid && (
        <Card>
          <h3 className="flex items-center gap-2 text-[15px] font-bold text-navy"><History size={17} /> What actually happened</h3>
          {lastYear && (
            <p className="mt-2 text-[14px] leading-relaxed">
              {inr(amt)} put in a liquid fund a year ago would be <b className="text-grow">{inr(lastYear)}</b> today.
            </p>
          )}
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[["Last 1 year", liquid.returns["1y"]], ["Yearly, last 3 yrs", liquid.returns["3y"]], ["Yearly, last 5 yrs", liquid.returns["5y"]]].map(([l, r]) => (
              <div key={l} className="rounded-2xl bg-canvas px-2 py-2.5">
                <p className="text-[17px] font-bold text-grow">{pct(r)}</p>
                <p className="text-[11px] leading-tight text-mute">{l}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-2 rounded-2xl bg-grow-soft px-3 py-2.5 text-[13px] font-medium text-grow">
            <ShieldCheck size={17} className="mt-px shrink-0" />
            {liquid.loss_years === 0
              ? `Not a single losing year in the last ${liquid.total_years} years. Worst year: ${pct(liquid.worst_year.ret)} (${liquid.worst_year.year}).`
              : `Lost money in ${liquid.loss_years} of the last ${liquid.total_years} years.`}
          </p>
          <p className="mt-2 text-[11px] leading-snug text-mute">Past data: {liquid.example_fund}, {liquid.data.source}. Past returns don't guarantee future returns.</p>
        </Card>
      )}

      <Card>
        <h3 className="flex items-center gap-2 text-[15px] font-bold text-navy"><Zap size={17} /> Need it back?</h3>
        <p className="mt-1.5 text-[14px] leading-relaxed">
          Up to <b>{inr(instant)}</b> reaches your bank <b>instantly</b>, any time of day.
          {instant < amt && " Anything more arrives by the next working day."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip tone="grow">No lock-in</Chip><Chip tone="brand">Tiny fee only if taken out within 7 days</Chip>
        </div>
      </Card>

      <BottomCTA note="Liquid funds are low risk, not zero risk. Returns are not guaranteed.">
        <Button variant="grow" onClick={() => onInvest(amt)}>Grow {inr(amt)}</Button>
      </BottomCTA>
    </div>
  );
}
