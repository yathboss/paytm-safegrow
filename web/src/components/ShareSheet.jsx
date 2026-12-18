import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Copy, Download, EyeOff, Share2 } from "lucide-react";
import { Button } from "./ui";
import { cardBlob, cardFacts, drawCard, shareText } from "../shareCard";

/** Bottom sheet with a preview of the Calm Twin card, and ways to send it. */
export default function ShareSheet({ open, onClose, twin, name, desktop = false }) {
  const [showAmounts, setShowAmounts] = useState(false); // private by default
  const [preview, setPreview] = useState(null);
  const [note, setNote] = useState("");
  const canvas = useRef(null);
  const facts = useMemo(() => (twin ? cardFacts(twin, name) : null), [twin, name]);

  useEffect(() => {
    if (!open || !facts) return;
    canvas.current ??= document.createElement("canvas");
    let alive = true;
    drawCard(canvas.current, facts, showAmounts).then(() => alive && setPreview(canvas.current.toDataURL("image/png")));
    return () => { alive = false; };
  }, [open, facts, showAmounts]);

  useEffect(() => { if (!open) setNote(""); }, [open]);

  const text = facts ? shareText(facts, showAmounts) : "";
  const save = async () => {
    const blob = await cardBlob(canvas.current);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "my-calm-twin.png";
    a.click();
    URL.revokeObjectURL(a.href);
    setNote("Picture saved.");
  };
  const share = async () => {
    const file = new File([await cardBlob(canvas.current)], "my-calm-twin.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); setNote("Shared."); } catch { /* user closed the share menu */ }
    } else {
      await save();
      setNote("This browser can't share pictures directly, so we saved it. Send it from your gallery.");
    }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setNote("Message copied."); } catch { setNote("Couldn't copy here."); }
  };

  return (
    <AnimatePresence>
      {open && facts && (
        <>
          <motion.div className={`${desktop ? "fixed z-[90] backdrop-blur-sm" : "absolute z-40"} inset-0 bg-[#0b1526]/55`} onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <div className={desktop ? "pointer-events-none fixed inset-0 z-[91] grid place-items-center p-4" : "contents"}>
          <motion.div role="dialog" aria-label="Share your Calm Twin card"
            className={`no-scrollbar overflow-y-auto bg-white ${desktop
              ? "pointer-events-auto max-h-[94vh] w-[430px] rounded-3xl px-6 pb-6 pt-6 shadow-2xl"
              : "absolute inset-x-0 bottom-0 z-50 max-h-[94%] rounded-t-[30px] px-5 pb-6 pt-3"}`}
            initial={desktop ? { opacity: 0, scale: 0.96 } : { y: "100%" }} animate={desktop ? { opacity: 1, scale: 1 } : { y: 0 }}
            exit={desktop ? { opacity: 0, scale: 0.96 } : { y: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 320 }}>
            {!desktop && <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200" />}
            <h2 className="text-[19px] font-bold text-navy">Share your Calm Twin</h2>
            <p className="mt-0.5 text-[13px] text-mute">Only you choose who sees this.</p>

            <div className="mx-auto mt-3 aspect-[4/5] w-[78%] overflow-hidden rounded-2xl bg-canvas shadow-[0_12px_30px_-12px_rgba(0,46,110,.45)]">
              {preview && <img src={preview} alt="Your Calm Twin card" className="size-full" />}
            </div>

            <label className="mt-4 flex cursor-pointer items-center justify-between rounded-2xl bg-canvas px-4 py-3">
              <span className="flex items-center gap-2 text-[14px] font-semibold"><EyeOff size={17} className="text-mute" /> Show amounts on the card</span>
              <input type="checkbox" className="peer sr-only" checked={showAmounts} onChange={(e) => setShowAmounts(e.target.checked)} />
              <span className="relative h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-grow after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5" />
            </label>

            <div className="mt-4 space-y-2.5">
              <Button variant="grow" onClick={share}><Share2 size={18} /> Share picture</Button>
              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="ghost" onClick={save}><Download size={17} /> Save</Button>
                <Button variant="ghost" onClick={copy}><Copy size={17} /> Copy message</Button>
              </div>
            </div>
            <p className="mt-2 min-h-4 text-center text-[12px] text-grow" aria-live="polite">{note}</p>
          </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
