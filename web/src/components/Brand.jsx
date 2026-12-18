/**
 * SafeGrow brand: a navy tile with a cyan line that climbs, and a two-tone lowercase wordmark.
 * It borrows Paytm's colours (navy #002E6E, cyan #00BAF2) and its flat, friendly look,
 * but it is our own mark. It does not copy Paytm's logo or lettering.
 */
export function LogoMark({ size = 40, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#002E6E" />
      {/* the money that stays: a calm base line */}
      <path d="M9 30.5H31" stroke="#ffffff" strokeOpacity=".35" strokeWidth="2.4" strokeLinecap="round" />
      {/* the money that grows: a cyan line that climbs */}
      <path d="M9.5 25 16.5 18.5 21.5 22.5 30 13.5" fill="none" stroke="#00BAF2" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24.5 12.5H31V19" fill="none" stroke="#00BAF2" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** "safegrow" in two tones. `light` is for blue or dark backgrounds. */
export function Wordmark({ size = 24, light = false, className = "" }) {
  return (
    <span className={`font-extrabold leading-none tracking-[-0.03em] ${className}`} style={{ fontSize: size }}>
      <span className={light ? "text-white" : "text-navy"}>safe</span>
      <span className={light ? "text-navy" : "text-brand"}>grow</span>
    </span>
  );
}

/** Mark plus wordmark, with an optional small line underneath. */
export default function Logo({ size = 40, sub, light = false, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className="text-left leading-none">
        <Wordmark size={size * 0.56} light={light} className="block" />
        {sub && <span className={`mt-1 block text-[11px] font-semibold ${light ? "text-white/80" : "text-mute"}`}>{sub}</span>}
      </span>
    </span>
  );
}
