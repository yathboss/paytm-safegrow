import { inr } from "./lib";

/** The shareable Calm Twin card, drawn on a canvas so it can be saved or sent as a picture.
 *  Amounts are left out unless the user turns them on. */
export const CARD_W = 1080;
export const CARD_H = 1350;
export const APP_URL = "safegrow.onrender.com";

const C = {
  navy: "#002e6e", deep: "#0b2a4a", teal: "#0059c1", grow: "#12a150", growSoft: "#e7f7ee",
  rose: "#e5484d", roseSoft: "#fdecee", ink: "#1b2430", mute: "#6b7587", white: "#ffffff", amber: "#b45309",
};
const FONT = (w, px) => `${w} ${px}px Inter, "Segoe UI", system-ui, sans-serif`;

/** What happened, in the words the card and the share text use. */
export function cardFacts(twin, name) {
  const p = twin.parts;
  const low = p.emergency.lowest;
  const crash = twin.crashes?.length ? twin.crashes.reduce((a, b) => (b.fall_pct < a.fall_pct ? b : a)) : null;
  const state = twin.gap >= 500 ? "behind" : twin.gap <= -500 ? "ahead" : "level";
  const rows = [
    { label: "F&O trading", me: p.trading.transfers > 0 ? ["Yes", false] : ["Never", true], twin: ["Never", true] },
    {
      label: "SIP in the crash",
      me: !crash?.had_sip ? ["No SIP", false] : crash.user_held ? ["Kept going", true] : ["Paused", false],
      twin: crash?.twin_held ? ["Kept going", true] : ["No SIP", false],
    },
    { label: "Emergency money", me: low && low.user < low.buffer ? ["Ran short", false] : ["Kept", true], twin: ["Kept", true] },
  ];
  const badge = crash && (crash.user_held ? "me" : crash.twin_held ? "twin" : null);
  return { state, rows, badge, crashYear: crash?.peak.slice(0, 4), name, gap: Math.abs(twin.gap) };
}

export function shareText(f, showAmounts) {
  const head = f.state === "behind"
    ? showAmounts ? `My Calm Twin has ${inr(f.gap)} more than me.` : "My Calm Twin is ahead of me."
    : f.state === "ahead" ? "I'm ahead of my Calm Twin, this time." : "I'm level with my Calm Twin 🤝";
  return `${head} Same salary, same spending, but it never trades F&O and never stops its SIP. Meet yours: https://${APP_URL}`;
}

export async function drawCard(canvas, f, showAmounts) {
  try { await Promise.all([document.fonts.load(FONT(800, 40)), document.fonts.load(FONT(600, 40))]); } catch { /* system font is fine */ }
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const x = canvas.getContext("2d");

  // background
  const bg = x.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, C.deep); bg.addColorStop(0.55, C.navy); bg.addColorStop(1, C.teal);
  x.fillStyle = bg; x.fillRect(0, 0, CARD_W, CARD_H);
  x.fillStyle = "rgba(255,255,255,.05)";
  circle(x, 960, 120, 260); circle(x, 80, 1260, 220);

  // brand line
  logoMark(x, 80, 80, 64);
  x.textAlign = "left"; x.textBaseline = "alphabetic"; x.font = FONT(800, 42);
  x.fillStyle = C.white; x.fillText("safe", 166, 126);
  x.fillStyle = "#00baf2"; x.fillText("grow", 166 + x.measureText("safe").width, 126);
  x.fillStyle = "rgba(255,255,255,.65)"; x.font = FONT(600, 26); x.textAlign = "right"; x.fillText("Me vs my Calm Twin", CARD_W - 80, 122); x.textAlign = "left";

  // headline
  x.fillStyle = "rgba(255,255,255,.75)"; x.font = FONT(600, 34);
  const pre = f.state === "behind" ? "My Calm Twin has" : f.state === "ahead" ? "This time, I'm" : "I'm";
  x.fillText(pre, 80, 270);
  x.fillStyle = C.white; x.font = FONT(800, 92);
  const big = f.state === "behind" ? (showAmounts ? inr(f.gap) : "more money") : f.state === "ahead" ? "ahead of it" : "level with it";
  x.fillText(big, 80, 375);
  x.font = FONT(700, 40); x.fillStyle = "rgba(255,255,255,.9)";
  x.fillText(f.state === "behind" ? (showAmounts ? "more than me." : "than me. Same salary, same spending.") : "Same salary, same spending.", 80, 440);

  // me vs twin table
  const top = 495, rowH = 100, head = 125;
  x.fillStyle = C.white; rr(x, 60, top, CARD_W - 120, head + 20 + rowH * f.rows.length, 40); x.fill();
  const colMe = 490, colTwin = 760;
  avatar(x, colMe + 34, top + 64, f.name?.[0] ?? "M", false);
  avatar(x, colTwin + 34, top + 64, f.name?.[0] ?? "T", true);
  x.fillStyle = C.ink; x.font = FONT(700, 27);
  x.fillText("Me", colMe + 84, top + 74); x.fillText("Calm Twin", colTwin + 84, top + 74);
  f.rows.forEach((r, i) => {
    const y = top + head + i * rowH;
    x.strokeStyle = "#eef1f5"; x.lineWidth = 2; x.beginPath(); x.moveTo(100, y - 18); x.lineTo(CARD_W - 100, y - 18); x.stroke();
    x.fillStyle = C.ink; x.font = FONT(700, 31); x.fillText(r.label, 100, y + 52);
    pill(x, colMe, y + 12, r.me);
    pill(x, colTwin, y + 12, r.twin);
  });

  // badge
  const by = top + head + 20 + rowH * f.rows.length + 36;
  if (f.badge) {
    const g = x.createLinearGradient(60, by, CARD_W - 60, by);
    g.addColorStop(0, "#fde68a"); g.addColorStop(1, "#fef9c3");
    x.fillStyle = g; rr(x, 60, by, CARD_W - 120, 140, 36); x.fill();
    x.fillStyle = "#f59e0b"; circle(x, 140, by + 70, 46);
    x.font = FONT(400, 46); x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("🏅", 140, by + 73);
    x.textAlign = "left"; x.textBaseline = "alphabetic";
    x.fillStyle = C.amber; x.font = FONT(800, 26); x.fillText(`CRASH SURVIVOR · ${f.crashYear}`, 212, by + 58);
    x.fillStyle = C.ink; x.font = FONT(700, 31);
    x.fillText(f.badge === "me" ? "Earned by me. I kept investing in the fall." : "Earned by my twin. Next fall, it's mine.", 212, by + 104);
  }

  // footer
  x.fillStyle = C.white; x.font = FONT(800, 40);
  x.fillText("Meet your Calm Twin →", 80, CARD_H - 120);
  x.fillStyle = "rgba(255,255,255,.7)"; x.font = FONT(600, 28);
  x.fillText(APP_URL, 80, CARD_H - 72);
  x.fillStyle = "rgba(255,255,255,.45)"; x.font = FONT(500, 22); x.textAlign = "right";
  x.fillText("Concept prototype · simulated data · not advice", CARD_W - 80, CARD_H - 72);
  x.textAlign = "left";
}

export const cardBlob = (canvas) => new Promise((res) => canvas.toBlob(res, "image/png"));

/** SafeGrow mark (same drawing as components/Brand.jsx), as a white tile for the dark card. */
function logoMark(x, l, t, size) {
  const s = size / 40;
  x.save(); x.translate(l, t); x.scale(s, s);
  x.fillStyle = "#ffffff"; rr(x, 0, 0, 40, 40, 11); x.fill();
  x.lineCap = "round"; x.lineJoin = "round";
  x.strokeStyle = "rgba(0,46,110,.3)"; x.lineWidth = 2.4;
  x.beginPath(); x.moveTo(9, 30.5); x.lineTo(31, 30.5); x.stroke();
  x.strokeStyle = "#00baf2"; x.lineWidth = 3.6;
  x.beginPath(); x.moveTo(9.5, 25); x.lineTo(16.5, 18.5); x.lineTo(21.5, 22.5); x.lineTo(30, 13.5); x.stroke();
  x.beginPath(); x.moveTo(24.5, 12.5); x.lineTo(31, 12.5); x.lineTo(31, 19); x.stroke();
  x.restore();
}
function rr(x, l, t, w, h, r) { x.beginPath(); x.roundRect(l, t, w, h, r); }
function circle(x, cx, cy, r) { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); }

function avatar(x, l, cy, letter, twin) {
  const g = x.createLinearGradient(l - 40, cy - 40, l + 40, cy + 40);
  g.addColorStop(0, twin ? "#10b981" : "#f43f5e"); g.addColorStop(1, twin ? "#2dd4bf" : "#f87171");
  x.fillStyle = g; circle(x, l, cy, 34);
  x.fillStyle = C.white; x.font = FONT(800, 32); x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(letter.toUpperCase(), l, cy + 2);
  if (twin) { x.fillStyle = C.white; circle(x, l + 26, cy + 26, 15); x.font = FONT(400, 18); x.fillText("🌱", l + 26, cy + 27); }
  x.textAlign = "left"; x.textBaseline = "alphabetic";
}

function pill(x, l, t, [text, good]) {
  x.font = FONT(700, 28);
  const label = `${good ? "✓" : "✗"}  ${text}`;
  const w = Math.max(180, x.measureText(label).width + 50);
  x.fillStyle = good ? C.growSoft : C.roseSoft; rr(x, l, t, w, 60, 30); x.fill();
  x.fillStyle = good ? C.grow : C.rose;
  x.fillText(label, l + 24, t + 40);
}
