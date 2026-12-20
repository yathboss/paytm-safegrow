import { motion, MotionConfig } from "motion/react";
import AiOrb from "./AiOrb";

const EASE = [0.22, 1, 0.36, 1];
const LETTERS = [..."safe"].map((c) => [c, "#ffffff"]).concat([..."grow"].map((c) => [c, "#00BAF2"]));

/** SafeGrow's loading screen. Entry: the logo tile pops in, its growth line draws itself, the
 *  wordmark rises letter by letter, then Grow appears. When `ready`, Grow smiles and the bar fills;
 *  the parent then removes it and it slides up and fades (exit). Reduced-motion users get fades only. */
export default function Splash({ ready }) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div role="status" aria-live="polite" aria-label={ready ? "SafeGrow is ready" : "Loading SafeGrow"}
        className="fixed inset-0 z-[200] grid place-items-center overflow-hidden"
        style={{ background: "radial-gradient(1100px 700px at 50% 38%, #0a6fd6 0%, #0059c1 32%, #002e6e 74%, #001a40 100%)" }}
        exit={{ opacity: 0, y: "-8%", transition: { duration: 0.65, ease: [0.65, 0, 0.35, 1] } }}>

        {/* slow drifting glows */}
        <motion.span aria-hidden className="absolute size-[520px] rounded-full bg-[#00baf2]/25 blur-[110px]"
          animate={{ x: [-160, 120, -160], y: [-90, 60, -90] }} transition={{ repeat: Infinity, duration: 14, ease: "easeInOut" }} />
        <motion.span aria-hidden className="absolute size-[380px] rounded-full bg-[#12a150]/20 blur-[100px]"
          animate={{ x: [180, -100, 180], y: [140, -40, 140] }} transition={{ repeat: Infinity, duration: 17, ease: "easeInOut" }} />

        <div className="relative flex flex-col items-center px-6 text-center">
          {/* the logo tile: pops in, then the line that grows draws itself */}
          <motion.svg width="92" height="92" viewBox="0 0 40 40" aria-hidden
            className="drop-shadow-[0_18px_40px_rgba(0,186,242,.45)]"
            initial={{ scale: 0.55, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 220, damping: 16 }}>
            <rect width="40" height="40" rx="11" fill="#ffffff" />
            <motion.path d="M9 30.5H31" stroke="#002E6E" strokeOpacity=".25" strokeWidth="2.4" strokeLinecap="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.25, duration: 0.4 }} />
            <motion.path d="M9.5 25 16.5 18.5 21.5 22.5 30 13.5" fill="none" stroke="#00BAF2" strokeWidth="3.6"
              strokeLinecap="round" strokeLinejoin="round"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.4, duration: 0.7, ease: EASE }} />
            <motion.path d="M24.5 12.5H31V19" fill="none" stroke="#00BAF2" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: 1.0, duration: 0.3 }} />
          </motion.svg>

          {/* wordmark, letter by letter */}
          <p className="mt-6 flex text-[52px] font-extrabold leading-none tracking-[-0.035em]" aria-label="safegrow">
            {LETTERS.map(([c, color], i) => (
              <motion.span key={i} aria-hidden style={{ color }} className="inline-block"
                initial={{ y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.55 + i * 0.045, duration: 0.5, ease: EASE }}>{c}</motion.span>
            ))}
          </p>
          <motion.p className="mt-3 text-[16px] font-medium text-white/75"
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.05, duration: 0.5 }}>
            Money sitting idle? Let it grow, safely.
          </motion.p>

          {/* Grow arrives, and smiles when everything is ready */}
          <motion.div className="mt-9" initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 1.2, type: "spring", stiffness: 260, damping: 15 }}>
            <AiOrb size={58} mood={ready ? "happy" : "thinking"} />
          </motion.div>

          {/* progress */}
          <motion.div className="mt-7 h-1.5 w-60 overflow-hidden rounded-full bg-white/15"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
            <motion.div className="h-full rounded-full bg-gradient-to-r from-[#00baf2] to-[#7fe0ff]"
              initial={{ width: "0%" }} animate={{ width: ready ? "100%" : "88%" }}
              transition={ready ? { duration: 0.35, ease: "easeOut" } : { duration: 2.4, ease: [0.1, 0.6, 0.3, 1] }} />
          </motion.div>
          <p className="mt-3 h-5 text-[13px] font-semibold text-white/70">
            {ready ? "Let's grow." : "Grow is getting ready…"}
          </p>
        </div>

        <p className="absolute bottom-6 text-[12px] font-medium text-white/45">Concept for Paytm · Paytm Build for India AI Hackathon</p>
      </motion.div>
    </MotionConfig>
  );
}
