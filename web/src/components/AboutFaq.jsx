import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import Logo from "./Brand";

/** Plain answers to what people ask first. Every claim here matches what the prototype really does. */
export const FAQ = [
  ["About SafeGrow", [
    ["What is SafeGrow?", "A money helper for the Paytm app. It finds money sitting unused in your savings account, keeps your emergency money where it is, and helps the rest grow. It also suggests a monthly investment (SIP) sized from what you actually save."],
    ["Is this a Paytm product?", "No. It is a concept prototype built for the Paytm Build for India AI Hackathon. It only shows how such a feature could look and work."],
    ["Who is it for?", "Students, salaried people, shop owners and traders: anyone whose money sits in a bank account earning very little. Try the four demo people, or enter your own numbers."],
  ]],
  ["How your plan is worked out", [
    ["How do you know what is “spare”?", "We read 12 months of bank history and forecast your spending, giving recent months more weight. We keep your emergency money aside (2 months of spending by default; you can change it). Only money above that, and above your lowest balance, is called spare, in steps of ₹500."],
    ["Will you touch my emergency money?", "Never. It stays in your savings account. The plan only ever talks about money above it."],
    ["How is the monthly amount picked?", "From what is usually left at the end of the month: about half of your typical surplus (less for a business, because shop income swings more)."],
  ]],
  ["Calm Twin & Future You", [
    ["What is the Calm Twin?", "The same person, with the same income and spending, who never traded F&O, never stopped the SIP and kept emergency money. It uses real Nifty 50 index fund prices (AMFI NAVs) to show what that calmer path would be worth today."],
    ["What is Future You?", "A look ahead at what today's habits could build by a later age. It shows a range (low, middle, high) taken from how the fund really did over past periods of the same length. It is not a promise."],
  ]],
  ["Your own numbers", [
    ["Can I use my own numbers?", "Yes. On the home page, tap the “own numbers” button and answer 5 short steps: income, bills, where money is kept, and habits. SafeGrow builds a year of bank history from your answers."],
    ["Where are my answers kept?", "In this browser, and in the demo server's memory while it runs. They are never written to disk and never sent to any AI model. Delete them any time."],
  ]],
  ["The AI reader", [
    ["What does the AI do?", "It reads each bank line (like “UPI/ZOMATO/…”) and sorts it: food, rent, trading app, SIP and so on. That is how SafeGrow knows what you spend and what you invest."],
    ["How accurate is it?", "We tested several methods on bank lines we wrote ourselves, in new formats. The results are under “How we tested it”. If the AI gives an answer that can't be right (like “Salary” on money going out), simple rules decide instead."],
  ]],
  ["Safety & data", [
    ["Is any real money moved?", "No. Bank data in the demos is simulated, fund prices are real AMFI NAVs, and nothing is bought or sold."],
    ["Is this investment advice?", "No. It is a planning tool. Mutual fund investments are subject to market risks, and past returns don't promise future returns."],
  ]],
];

/** One "+ Title ————" row, in the style of the Paytm site footer. */
function Row({ title, items, compact, open, onToggle }) {
  return (
    <div>
      <button onClick={onToggle} aria-expanded={open}
        className={`group flex w-full items-center gap-3 text-left ${compact ? "py-3" : "py-4"}`}>
        <motion.span animate={{ rotate: open ? 45 : 0 }} className="text-ink/70 group-hover:text-navy"><Plus size={compact ? 18 : 20} /></motion.span>
        <span className={`shrink-0 font-bold text-ink/80 group-hover:text-navy ${compact ? "text-[14.5px]" : "text-[17px]"}`}>{title}</span>
        <span className="h-px flex-1 bg-slate-300" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden">
            <div className={`grid gap-x-10 gap-y-4 pb-5 ${compact ? "pl-[30px]" : "grid-cols-2 pl-8"}`}>
              {items.map(([q, a]) => (
                <div key={q}>
                  <p className={`font-bold text-navy ${compact ? "text-[13.5px]" : "text-[15px]"}`}>{q}</p>
                  <p className={`mt-1 leading-relaxed text-ink/75 ${compact ? "text-[12.5px]" : "text-[14px]"}`}>{a}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FaqList({ compact = false }) {
  const [open, setOpen] = useState(0);
  return (
    <div>
      {FAQ.map(([title, items], i) => (
        <Row key={title} title={title} items={items} compact={compact} open={open === i}
          onToggle={() => setOpen((o) => (o === i ? -1 : i))} />
      ))}
    </div>
  );
}

/** Desktop site footer: about, FAQs and the small print. */
export default function SiteFooter() {
  return (
    <footer id="about" className="mt-4 bg-white">
      <div className="mx-auto max-w-[1280px] px-8 pb-10 pt-14">
        <div className="grid grid-cols-12 gap-10">
          <div className="col-span-4">
            <Logo size={44} sub="concept for Paytm" />
            <p className="mt-5 text-[15px] leading-relaxed text-ink/75">
              Money sitting idle? SafeGrow keeps your emergency money untouched, grows the spare, and sizes a monthly
              investment to what you really save.
            </p>
            <p className="mt-4 text-[13px] leading-relaxed text-mute">
              Built for the Paytm Build for India AI Hackathon. Not a Paytm product.
            </p>
          </div>
          <div className="col-span-8">
            <h2 className="text-[13px] font-bold uppercase tracking-wider text-mute">About & FAQs</h2>
            <div className="mt-1"><FaqList /></div>
          </div>
        </div>
        <div className="mt-10 flex items-center justify-between gap-6 border-t border-slate-300 pt-5 text-[12.5px] text-mute">
          <span>Concept prototype · simulated bank data · real AMFI fund prices · no real money moves</span>
          <span>Mutual fund investments are subject to market risks.</span>
        </div>
      </div>
    </footer>
  );
}
