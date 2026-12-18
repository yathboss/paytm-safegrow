import { motion } from "motion/react";

/** Grow, SafeGrow's AI: a soft glowing orb with a face.
 *  mood: "idle" (breathes, blinks) · "thinking" (fast swirl, eyes glance) · "talking" (pulses) · "happy" (^ ^ eyes) */
export default function AiOrb({ size = 64, mood = "idle", className = "" }) {
  const thinking = mood === "thinking";
  const talking = mood === "talking";
  const eyeW = size * 0.1, eyeH = size * 0.16, gap = size * 0.13;

  return (
    <motion.span role="img" aria-label={`SafeGrow AI${thinking ? ", thinking" : ""}`}
      className={`relative inline-grid shrink-0 place-items-center rounded-full ${className}`}
      style={{ width: size, height: size }}
      animate={talking ? { scale: [1, 1.08, 0.97, 1.05, 1] } : { scale: [1, 1.035, 1] }}
      transition={{ repeat: Infinity, duration: talking ? 0.9 : thinking ? 1.6 : 3.2, ease: "easeInOut" }}>
      {/* glow */}
      <motion.span className="absolute inset-0 rounded-full"
        style={{ boxShadow: `0 0 ${size * 0.45}px ${size * 0.08}px rgba(0,186,242,.45)` }}
        animate={{ opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: thinking ? 1.2 : 3.2 }} />
      {/* body */}
      <span className="absolute inset-0 overflow-hidden rounded-full"
        style={{ background: "radial-gradient(circle at 34% 28%, #f2fdff 0%, #7fe0ff 22%, #00baf2 48%, #0a5bd0 100%)" }}>
        <motion.span className="absolute -inset-[20%] rounded-full mix-blend-soft-light"
          style={{ background: "conic-gradient(from 0deg, #12a150, #00baf2, #8b7bff, #12a150, #00baf2, #12a150)", filter: `blur(${size * 0.09}px)` }}
          animate={{ rotate: 360 }} transition={{ repeat: Infinity, ease: "linear", duration: thinking ? 2.4 : 9 }} />
        <motion.span className="absolute rounded-full bg-emerald-300/50"
          style={{ width: size * 0.7, height: size * 0.7, filter: `blur(${size * 0.14}px)` }}
          animate={{ x: [size * 0.15, -size * 0.1, size * 0.15], y: [size * 0.35, size * 0.15, size * 0.35] }}
          transition={{ repeat: Infinity, duration: thinking ? 2 : 6, ease: "easeInOut" }} />
        {/* gloss */}
        <span className="absolute rounded-full bg-white/70"
          style={{ width: size * 0.26, height: size * 0.14, left: size * 0.2, top: size * 0.13, filter: `blur(${size * 0.03}px)`, transform: "rotate(-25deg)" }} />
      </span>

      {/* face */}
      <motion.span className="relative flex items-center" style={{ gap, marginTop: size * 0.06 }}
        animate={thinking ? { x: [0, size * 0.06, size * 0.06, -size * 0.06, 0], y: [0, -size * 0.04, -size * 0.04, -size * 0.02, 0] } : { x: 0, y: 0 }}
        transition={thinking ? { repeat: Infinity, duration: 2.6, ease: "easeInOut" } : { duration: 0.3 }}>
        {[0, 1].map((i) =>
          mood === "happy" ? (
            <svg key={i} width={eyeW * 1.9} height={eyeH * 0.8} viewBox="0 0 20 10" className="drop-shadow-sm">
              <path d="M2 9 Q10 0 18 9" fill="none" stroke="white" strokeWidth="3.4" strokeLinecap="round" />
            </svg>
          ) : (
            <motion.span key={i} className="block rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,.8)]"
              style={{ width: eyeW, height: eyeH }}
              animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
              transition={{ repeat: Infinity, duration: 4.2, times: [0, 0.9, 0.94, 0.98, 1], delay: 0.6 }} />
          ))}
      </motion.span>
    </motion.span>
  );
}

/** The orb with a speech bubble beside it. */
export function AiSays({ children, mood = "idle", size = 44, className = "" }) {
  return (
    <div className={`flex items-end gap-3 ${className}`}>
      <AiOrb size={size} mood={mood} />
      <motion.div initial={{ opacity: 0, y: 6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.2 }}
        className="relative max-w-[460px] rounded-2xl rounded-bl-md bg-white px-4 py-3 text-[14px] leading-relaxed text-ink shadow-[0_6px_20px_-10px_rgba(0,46,110,.35)]">
        {children}
      </motion.div>
    </div>
  );
}
