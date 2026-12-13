// /schedule/: ride the cable car through the whole timeline. Data comes from data/event.json via the build (#sched-data).
// The plain list in the page stays as the no-JS / screen-reader / reduced-motion version.
import { INK, TW, SK, mixc, bandedSky } from "./toonscene.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const data = JSON.parse($("#sched-data").textContent);
const ST = [], CHAPTER_START = [];
data.chapters.forEach((c, ci) => {
  CHAPTER_START.push(ST.length);
  ST.push({ kind: "sign", ch: ci, when: c.sign[0], title: c.sign[1], text: c.text, sky: c.items[0].sky });
  c.items.forEach((it) => ST.push({ kind: "event", ch: ci, ...it }));
});
const N = ST.length;

let VW = 0, VH = 0, K = 420, SP = 560, GX = 0, CY = 0, cards = [], track, gondola;
let t = 0, tt = 0, camX = 0, active = -1, started = false, lastW = 0, lastH = 0;

const TY = (i) => CY + 24 * Math.sin(i * .9) + 12 * Math.sin(i * 2.3);
const SAG = () => 16 + SP * .035;
function cableY(x) { const i = Math.floor((x - GX) / SP), u = ((x - GX) / SP) - i, y0 = TY(i), y1 = TY(i + 1), yc = (y0 + y1) / 2 + 2 * SAG();
  return [(1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * yc + u * u * y1, (2 * (1 - u) * (yc - y0) + 2 * u * (y1 - yc)) / SP]; }

function towerSVG(h) { const w = 56, cx = w / 2; return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="overflow:visible" aria-hidden="true"><g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round">
  <path d="M${cx - 9} 14 L${cx + 9} 14 L${cx + 20} ${h} L${cx - 20} ${h}Z" fill="#e8dcc0"/><path d="M${cx} 14 L${cx + 9} 14 L${cx + 20} ${h} L${cx} ${h}Z" fill="#c4b48e"/>
  ${[.18, .38, .58, .78].map((f) => `<path d="M${cx - 9 - 11 * f} ${14 + (h - 14) * f} H${cx + 9 + 11 * f}" fill="none"/>`).join("")}
  <rect x="${cx - 24}" y="8" width="48" height="12" rx="5" fill="#d2c4a2"/><circle class="lamp" cx="${cx}" cy="0" r="9" fill="#9aa38a"/></g></svg>`; }


// Scenery is pre-rendered (public/assets/schedule, see tools/bake). Motion is transform-only, so scrolling never repaints.
const BH = 800, KS = { far: .08, mid: .2, near: .45, fore: .95 };
const sp = document.createElement("div"); sp.id = "rideSp"; sp.setAttribute("aria-hidden", "true"); document.body.append(sp);
const sched = $("#sched3d"), chipsEl = $("#chips"), live = $("#live"), prog = $("#prog"), skyEl = $("#sky"), starsEl = $("#stars"), sunEl = $("#sun"), moonEl = $("#moon"), tintEl = $("#tint"), fallEl = $("#fall");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const bgs = ["far", "mid", "near", "fore"].map((id) => ({ el: $("#bg-" + id), k: KS[id], w: TW }));
const ride = () => document.body.classList.contains("ride") && !document.body.classList.contains("listmode");
history.scrollRestoration = "manual";

// the scene is sized to the whole screen, so a phone browser hiding its toolbar never exposes an empty strip
let seenW = 0, seenH = 0;
const fullH = () => { const h = Math.max(innerHeight, (window.visualViewport && visualViewport.height) || 0); if (!matchMedia("(pointer:coarse)").matches) return h;
  if (innerWidth !== seenW) { seenW = innerWidth; seenH = 0; } let m = h; if (innerWidth < innerHeight) { const sh = Math.max(screen.width, screen.height); if (sh > h && sh < h * 1.35) m = sh; } return (seenH = Math.max(seenH, m)); };

async function build() {
  VW = innerWidth; VH = fullH(); lastW = VW; lastH = innerHeight; sched.style.height = VH + "px";
  const mob = VW < 820, s = VH / BH, tileW = TW * s; K = clamp(Math.round(innerHeight * .5), 300, 520); SP = mob ? Math.max(300, VW * .84) : clamp(VW * .4, 470, 620); GX = VW * .5; CY = Math.min(VH, innerHeight) * .5;
  for (const b of bgs) { b.w = tileW; b.el.style.width = VW + tileW + "px"; b.el.style.backgroundSize = tileW + "px 100%"; }
  fallEl.style.cssText = `bottom:${VH * .2}px;width:${380 * s}px;height:${VH * .46}px`; fallEl.base = CHAPTER_START[1] * SP * KS.mid + GX + VW * .18; fallEl.off = 90 * s;
  const W = GX + (N + 1) * SP + VW, track$ = $("#track"); track = track$; track$.style.width = W + "px";
  let d = ""; for (let i = -2; i <= N + 1; i++) { const x0 = GX + i * SP, x1 = x0 + SP, y0 = TY(i), y1 = TY(i + 1), yc = (y0 + y1) / 2 + 2 * SAG(); d += (i === -2 ? `M${x0} ${y0}` : "") + ` Q${(x0 + x1) / 2} ${yc} ${x1} ${y1}`; }
  let tw = ""; for (let i = -1; i <= N; i++) { const x = GX + i * SP, y = TY(i); tw += `<div class="tw" data-i="${i}" style="left:${x - 28}px;top:${y - 6}px">${towerSVG(VH - y + 40)}</div>`; }
  track$.innerHTML = tw + `<svg width="${W}" height="${VH}" style="position:absolute;left:0;top:0;pointer-events:none" aria-hidden="true"><path d="${d}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#3b4a44" stroke-width="3" stroke-linecap="round"/></svg>`;
  cards = ST.map((st, i) => { const el = document.createElement("div"); el.className = "st" + (st.kind === "sign" ? " sign" : ""); el.style.cssText = `left:${GX + i * SP}px;top:${TY(i) - 84}px;--cw:${st.kind === "sign" ? (mob ? 260 : 340) : (mob ? 250 : 320)}px;--sc:${mob ? .62 : .78}`;
    el.innerHTML = `<button class="card" type="button" data-i="${i}"><span class="when">${esc(st.when)}</span><h3>${esc(st.title)}</h3><p>${esc(st.text)}</p>${st.kind === "sign" ? "" : `<div class="tags">${st.place ? `<span class="tag">${esc(st.place)}</span>` : ""}</div>`}</button><i class="stem"></i>`; track$.append(el); return el; });
  gondola = $("#gondola"); gondola.style.cssText = `left:${GX - (mob ? 50 : 62)}px;width:${mob ? 100 : 124}px`;
  // one snap point per stop: the browser's own scroll physics does the settling
  sp.replaceChildren(...Array.from({ length: N }, (_, i) => { const e = document.createElement("div"); e.className = "rs"; e.style.height = (i === N - 1 ? Math.max(innerHeight, screen.height || 0) + 160 : K) + "px"; return e; }));
  active = -1; dirty = true; if (ride()) scrollTo(0, Math.round(tt * K));
  await Promise.race([Promise.all([...bgs.map((b) => b.el), fallEl].map(preload)), new Promise((r) => setTimeout(r, 3500))]);
  dirty = false; draw(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // paint the first frame before revealing
  sched.classList.add("ready"); if (!started) { started = true; requestAnimationFrame(frame); }
}
const preload = (el) => new Promise((res) => { const u = el.tagName === "IMG" ? el.currentSrc || el.src : (getComputedStyle(el).backgroundImage.match(/url\("?([^")]+)/) || [])[1]; if (!u) return res(); const im = new Image(); im.onload = im.onerror = () => res(); im.src = u; im.decode?.().then(res, res); });

let dirty = true, lastQ = -1, lastPx = -1;
function draw() {
  const prev = camX; camX = t * SP; track.style.transform = `translate3d(${-camX}px,0,0)`;
  for (const b of bgs) b.el.style.transform = `translate3d(${-((camX * b.k) % b.w)}px,0,0)`;
  fallEl.style.transform = `translate3d(${fallEl.base - camX * KS.mid - fallEl.off}px,0,0)`;
  const [cy, dy] = cableY(camX + GX), lean = clamp((tt - t) * 7, -7, 7), vel = camX - prev;
  gondola.style.transform = `translate3d(0,${cy - 6}px,0) rotate(${(Math.atan(dy) * 57.3 * .35 + lean * .5 - vel * .18).toFixed(2)}deg)`;
  prog.style.setProperty("--s", (t / (N - 1)).toFixed(4));
  const qv = Math.round(t * 24); if (qv !== lastQ) { lastQ = qv; // sky and tint repaint a full-screen layer, so they step 24 times per stop
    const i = Math.min(N - 2, Math.floor(t)), f = t - i, a = SK[ST[i].sky] || SK.morning, b = SK[ST[i + 1].sky] || SK.morning, night = a.night + (b.night - a.night) * f;
    skyEl.style.background = bandedSky(mixc(a.top, b.top, f), mixc(a.hor, b.hor, f));
    tintEl.style.background = mixc(mixc(a.tint, b.tint, f), "#ffffff", .6 * (1 - night));
    starsEl.style.opacity = clamp((night - .3) * 1.5, 0, 1);
    sunEl.style.left = (a.sx + (b.sx - a.sx) * f) * 100 + "%"; sunEl.style.top = (a.sy + (b.sy - a.sy) * f) * VH * .86 + "px"; sunEl.style.opacity = clamp(1 - night * 1.5, 0, 1);
    moonEl.style.left = "74%"; moonEl.style.top = VH * .22 + "px"; moonEl.style.opacity = clamp((night - .5) * 2, 0, 1); }
  const ai = Math.round(t);
  if (ai !== active) { active = ai; const mob = VW < 820;
    cards.forEach((c, k) => { c.classList.toggle("on", k === ai); c.classList.toggle("far", Math.abs(k - ai) > (mob ? 1 : 2)); const b = c.querySelector(".card"); b.tabIndex = k === ai ? 0 : -1; b.setAttribute("aria-current", k === ai ? "step" : "false"); });
    $$(".tw").forEach((w) => w.querySelector(".lamp")?.setAttribute("fill", +w.dataset.i === ai ? "#c6f04e" : "#9aa38a"));
    live.textContent = `${ST[ai].when}: ${ST[ai].title}. ${ST[ai].text}`;
    $$("#chips button").forEach((b) => b.classList.toggle("on", +b.dataset.ch === ST[ai].ch)); }
}
function frame(ts) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (ts - (frame.last || ts)) / 1000); frame.last = ts;
  if (!ride() || !track) return;
  if (t !== tt) { t = reduced ? tt : t + (tt - t) * (1 - Math.exp(-dt * 9)); if (Math.abs(tt - t) < .0008) t = tt; dirty = true; }
  if (!dirty) return; dirty = false; draw(); if (t !== tt) dirty = true;
}

// ---- controls: the page scroll is the timeline
const go = (v) => { tt = clamp(Math.round(v), 0, N - 1); if (reduced) t = tt; dirty = true; scrollTo(0, Math.round(tt * K)); };
const step = (d) => go(Math.round(tt) + d);
data.chapters.forEach((c, ci) => { const b = document.createElement("button"); b.type = "button"; b.textContent = c.short || c.chip; b.title = c.chip; b.setAttribute("aria-label", c.chip); b.dataset.ch = ci; chipsEl.append(b); });
chipsEl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) go(CHAPTER_START[+b.dataset.ch]); });
sched.addEventListener("click", (e) => { const c = e.target.closest(".card"); if (c) go(+c.dataset.i); });
const hideHint = () => $("#hint").classList.add("gone"); setTimeout(hideHint, 9000);
addEventListener("scroll", () => { if (!ride() || !K) return; tt = clamp(scrollY / K, 0, N - 1); dirty = true; if (scrollY > 8) hideHint(); }, { passive: true });
addEventListener("keydown", (e) => { if (!ride() || e.target.matches("input,textarea,select")) return;
  const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); hideHint(); step(k); } });

// ---- list <-> ride
const setList = (on) => { document.body.classList.toggle("listmode", on); document.documentElement.classList.toggle("rideon", !on); $("#flip").hidden = !on;
  const y = on ? 0 : Math.round(tt * K); scrollTo(0, y); requestAnimationFrame(() => { scrollTo(0, y); dirty = true; }); };
$("#listBtn").onclick = () => setList(true); $("#flip").onclick = () => setList(false);
let rz; const kick = () => { clearTimeout(rz); rz = setTimeout(() => { if (Math.abs(innerWidth - lastW) > 40 || Math.abs(innerHeight - lastH) > 140 || fullH() > VH + 8) build(); }, 250); };
addEventListener("resize", kick); addEventListener("orientationchange", kick); if (window.visualViewport) visualViewport.addEventListener("resize", kick);

// ---- start
sched.hidden = false; document.body.classList.add("ride"); document.documentElement.classList.add("rideon");
const q = +new URLSearchParams(location.search).get("stop"); if (q) t = tt = clamp(q, 0, N - 1);
if (reduced) setList(true);
build().catch(() => { document.body.classList.remove("ride"); document.documentElement.classList.remove("rideon"); sched.hidden = true; });
