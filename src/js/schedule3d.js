// /schedule/: ride the cable car through the whole timeline. Data comes from data/event.json via the build (#sched-data).
// The plain list in the page stays as the no-JS / screen-reader / reduced-motion version.
import { INK, P, TW, SK, LAYERS, mixc, bandedSky, makeTile, cloudTile, bushTile, drawFall } from "./toonscene.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const GONDOLA = "/assets/brand/gondola.webp";

const data = JSON.parse($("#sched-data").textContent);
const ST = [], CHAPTER_START = [];
data.chapters.forEach((c, ci) => {
  CHAPTER_START.push(ST.length);
  ST.push({ kind: "sign", ch: ci, when: c.sign[0], title: c.sign[1], text: c.text, sky: c.items[0].sky });
  c.items.forEach((it) => ST.push({ kind: "event", ch: ci, ...it }));
});
const N = ST.length;

const sp = document.createElement("div"); sp.id = "rideSp"; sp.setAttribute("aria-hidden", "true"); document.body.append(sp);
const sched = $("#sched3d"), rig = $("#rig"), range = $("#range"), chipsEl = $("#chips"), live = $("#live");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let VW = 0, VH = 0, K = 420, SP = 560, GX = 0, CY = 0, cards = [], tiles = [], track, gondola, fall, tint, buildId = 0;
let t = 0, tt = 0, camX = 0, active = -1, yaw = 0, pitch = 0, tyaw = 0, tpitch = 0, started = false, lastW = 0, lastH = 0;

const TY = (i) => CY + 24 * Math.sin(i * .9) + 12 * Math.sin(i * 2.3);
const SAG = () => 16 + SP * .035;
function cableY(x) { const i = Math.floor((x - GX) / SP), u = ((x - GX) / SP) - i, y0 = TY(i), y1 = TY(i + 1), yc = (y0 + y1) / 2 + 2 * SAG();
  return [(1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * yc + u * u * y1, (2 * (1 - u) * (yc - y0) + 2 * u * (y1 - yc)) / SP]; }

function towerSVG(h) { const w = 56, cx = w / 2; return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="overflow:visible" aria-hidden="true"><g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round">
  <path d="M${cx - 9} 14 L${cx + 9} 14 L${cx + 20} ${h} L${cx - 20} ${h}Z" fill="#e8dcc0"/><path d="M${cx} 14 L${cx + 9} 14 L${cx + 20} ${h} L${cx} ${h}Z" fill="#c4b48e"/>
  ${[.18, .38, .58, .78].map((f) => `<path d="M${cx - 9 - 11 * f} ${14 + (h - 14) * f} H${cx + 9 + 11 * f}" fill="none"/>`).join("")}
  <rect x="${cx - 24}" y="8" width="48" height="12" rx="5" fill="#d2c4a2"/><circle class="lamp" cx="${cx}" cy="0" r="9" fill="#9aa38a"/></g></svg>`; }

const toUrl = (cv) => new Promise((res) => cv.toBlob((b) => res(b ? URL.createObjectURL(b) : cv.toDataURL("image/png")), "image/png"));

async function build() {
  const id = ++buildId; VW = sched.clientWidth; VH = sched.clientHeight; lastW = VW; lastH = VH;
  const mob = VW < 820; K = clamp(Math.round(innerHeight * .5), 300, 520); SP = mob ? Math.max(300, VW * .84) : clamp(VW * .4, 470, 620); GX = VW * .5; CY = VH * .5;
  const dprBase = Math.min(devicePixelRatio || 1, mob ? 1 : 1.5);
  const addLay = (d, html = "", bleed = false) => { const l = document.createElement("div"); l.className = "lay" + (bleed ? " b" : ""); l.style.transform = `translateZ(${-d}px) scale(${(P + d) / P})`; l.innerHTML = html; return l; };
  const layers = [], newTiles = [];
  const tileLay = async (cv, d, k, extra) => { const url = await toUrl(cv), l = addLay(d, `<div class="tile" style="background-image:url(${url});background-size:${TW}px 100%"></div>`, true); newTiles.push({ el: l.firstChild, k }); if (extra) extra(l); layers.push(l); return l; };
  await tileLay(cloudTile(VH, dprBase * .8), 760, .035);
  for (let i = 0; i < LAYERS.length; i++) { const L = LAYERS[i]; await tileLay(makeTile(L, VH, 11 + i * 7, dprBase * L.q), L.d, L.k, L.id === "mid" ? (l) => {
    const cv = document.createElement("canvas"); cv.className = "fall"; cv.width = Math.round(380 * dprBase); cv.height = Math.round(VH * .46 * dprBase); cv.style.cssText = `bottom:${VH * .2}px;width:380px;height:${VH * .46}px`; drawFall(cv, dprBase); l.insertBefore(cv, l.firstChild); cv.k = L.k; cv.base = CHAPTER_START[1] * SP * L.k + GX + VW * .18; fall = cv; } : null); }
  if (id !== buildId) return;
  // cable, towers, cards, gondola
  const W = GX + (N + 1) * SP + VW, trk = addLay(0, `<div id="track" style="width:${W}px"></div>`); track = trk.firstChild; layers.push(trk);
  let d = ""; for (let i = -2; i <= N + 1; i++) { const x0 = GX + i * SP, x1 = x0 + SP, y0 = TY(i), y1 = TY(i + 1), yc = (y0 + y1) / 2 + 2 * SAG(); d += (i === -2 ? `M${x0} ${y0}` : "") + ` Q${(x0 + x1) / 2} ${yc} ${x1} ${y1}`; }
  let tw = ""; for (let i = -1; i <= N; i++) { const x = GX + i * SP, y = TY(i); tw += `<div class="tw" data-i="${i}" style="left:${x - 28}px;top:${y - 6}px">${towerSVG(VH - y + 40)}</div>`; }
  track.innerHTML = tw + `<svg width="${W}" height="${VH}" style="position:absolute;left:0;top:0;pointer-events:none" aria-hidden="true"><path d="${d}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#3b4a44" stroke-width="3" stroke-linecap="round"/></svg>`;
  cards = ST.map((s, i) => { const el = document.createElement("div"); el.className = "st" + (s.kind === "sign" ? " sign" : ""); el.style.cssText = `left:${GX + i * SP}px;top:${TY(i) - 84}px;--cw:${s.kind === "sign" ? (mob ? 260 : 340) : (mob ? 250 : 320)}px;--sc:${mob ? .62 : .78}`;
    el.innerHTML = `<button class="card" type="button" data-i="${i}"><span class="when">${esc(s.when)}</span><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>${s.kind === "sign" ? "" : `<div class="tags">${s.place ? `<span class="tag">${esc(s.place)}</span>` : ""}</div>`}</button><i class="stem"></i>`; track.append(el); return el; });
  gondola = document.createElement("img"); gondola.src = GONDOLA; gondola.alt = ""; gondola.className = "gondola"; gondola.style.cssText = `left:${GX - (mob ? 50 : 62)}px;width:${mob ? 100 : 124}px`; trk.append(gondola);
  await tileLay(bushTile(VH, dprBase), -170, .95, (l) => { const f = l.firstChild; f.style.height = "26%"; f.style.top = "auto"; f.style.bottom = "0"; f.style.backgroundPosition = "0 100%"; f.style.backgroundSize = TW + "px auto"; });
  if (id !== buildId) return;
  const old = tiles; rig.replaceChildren(...layers); tiles = newTiles; old.forEach((o) => { const u = o.el.style.backgroundImage.slice(5, -2); if (u.startsWith("blob:")) URL.revokeObjectURL(u); });
  tint?.remove(); tint = document.createElement("div"); tint.id = "tint"; rig.parentNode.append(tint); active = -1;
  sp.style.height = K * (N - 1) + Math.max(innerHeight, screen.height || 0) + 160 + "px"; if (document.body.classList.contains("ride")) scrollTo(0, Math.round(tt * K));
  sched.classList.add("ready"); if (!started) { started = true; requestAnimationFrame(frame); }
}

let clock = 0;
function frame(ts) {
  if (!document.body.classList.contains("ride") || document.body.classList.contains("listmode") || !track) { requestAnimationFrame(frame); return; }
  clock = ts / 1000; t += (tt - t) * (reduced ? 1 : .085); if (Math.abs(tt - t) < .0006) t = tt;
  yaw += (tyaw - yaw) * .07; pitch += (tpitch - pitch) * .07; rig.style.transform = `rotateY(${yaw.toFixed(3)}deg) rotateX(${pitch.toFixed(3)}deg)`;
  const prev = camX; camX = t * SP; track.style.transform = `translate3d(${-camX}px,0,0)`;
  for (const tl of tiles) tl.el.style.backgroundPositionX = -((camX * tl.k) % TW) + "px";
  if (fall) fall.style.transform = `translate3d(${fall.base - camX * fall.k - 90}px,0,0)`;
  const [cy, dy] = cableY(camX + GX), lean = clamp((tt - t) * 7, -7, 7), vel = camX - prev;
  gondola.style.transform = `translateY(${cy - 6}px) rotate(${(Math.atan(dy) * 57.3 * .35 + lean * .5 + (reduced ? 0 : Math.sin(clock * 1.7) * 1.6) - vel * .18).toFixed(2)}deg)`;
  const i = Math.min(N - 2, Math.floor(t)), f = t - i, a = SK[ST[i].sky] || SK.morning, b = SK[ST[i + 1].sky] || SK.morning;
  const night = a.night + (b.night - a.night) * f;
  $("#sky").style.background = bandedSky(mixc(a.top, b.top, f), mixc(a.hor, b.hor, f));
  tint.style.background = mixc(mixc(a.tint, b.tint, f), "#ffffff", .6 * (1 - night));
  $("#stars").style.opacity = clamp((night - .3) * 1.5, 0, 1);
  const sun = $("#sun"), moon = $("#moon"); sun.style.left = (a.sx + (b.sx - a.sx) * f) * 100 + "%"; sun.style.top = (a.sy + (b.sy - a.sy) * f) * VH * .86 + "px"; sun.style.opacity = clamp(1 - night * 1.5, 0, 1);
  moon.style.left = "74%"; moon.style.top = VH * .22 + "px"; moon.style.opacity = clamp((night - .5) * 2, 0, 1);
  range.value = t; range.style.setProperty("--p", (t / (N - 1)) * 100 + "%");
  const ai = Math.round(t);
  if (ai !== active) { active = ai; const mob = VW < 820;
    cards.forEach((c, k) => { c.classList.toggle("on", k === ai); c.classList.toggle("far", Math.abs(k - ai) > (mob ? 1 : 2)); const b = c.querySelector(".card"); b.tabIndex = k === ai ? 0 : -1; b.setAttribute("aria-current", k === ai ? "step" : "false"); });
    $$(".tw").forEach((w) => w.querySelector(".lamp")?.setAttribute("fill", +w.dataset.i === ai ? "#c6f04e" : "#9aa38a"));
    $("#readout").textContent = `${ai + 1} / ${N} · ${ST[ai].when}`; live.textContent = `${ST[ai].when}: ${ST[ai].title}. ${ST[ai].text}`;
    $$("#chips button").forEach((b) => b.classList.toggle("on", +b.dataset.ch === ST[ai].ch)); $("#prev").disabled = ai <= 0; $("#next").disabled = ai >= N - 1; }
  requestAnimationFrame(frame);
}

// ---- controls
const toScroll = (v, smooth) => scrollTo({ top: Math.round(v * K), behavior: smooth && !reduced ? "smooth" : "auto" });
const go = (v) => { tt = clamp(Math.round(v), 0, N - 1); if (reduced) t = tt; toScroll(tt); };
const step = (d) => go(Math.round(tt) + d);
data.chapters.forEach((c, ci) => { const b = document.createElement("button"); b.type = "button"; b.textContent = c.chip; b.dataset.ch = ci; chipsEl.append(b); });
ST.forEach((s, i) => { const e = document.createElement("i"); e.style.left = (i / (N - 1)) * 100 + "%"; if (s.kind === "sign") e.className = "g"; $("#ticks").append(e); });
range.max = N - 1;
$("#next").onclick = () => step(1); $("#prev").onclick = () => step(-1);
chipsEl.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) go(CHAPTER_START[+b.dataset.ch]); });
range.addEventListener("input", () => { tt = +range.value; t = tt; scrollTo(0, Math.round(tt * K)); }); range.addEventListener("change", () => go(tt));
const drag = { on: false, x: 0, t0: 0, moved: false };
sched.addEventListener("click", (e) => { const c = e.target.closest(".card"); if (c && !drag.moved) go(+c.dataset.i); });
const hideHint = () => $("#hint").classList.add("gone"); setTimeout(hideHint, 9000);
// the page itself scrolls: moving down the page rides the cable car forward. A short pause after scrolling settles on the nearest stop.
let snapT; addEventListener("scroll", () => {
  if (!document.body.classList.contains("ride") || document.body.classList.contains("listmode") || !K) return;
  tt = clamp(scrollY / K, 0, N - 1); if (scrollY > 8) hideHint(); clearTimeout(snapT);
  snapT = setTimeout(() => { if (drag.on) return; const target = Math.round(tt); if (Math.abs(scrollY - target * K) > 2) toScroll(target, true); }, 150);
}, { passive: true });
addEventListener("keydown", (e) => { if (!document.body.classList.contains("ride") || document.body.classList.contains("listmode") || e.target.matches("input,textarea,select")) return;
  const k = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key]; if (k) { e.preventDefault(); hideHint(); step(k); } if (e.key === "Home") go(0); if (e.key === "End") go(N - 1); });
sched.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse" || e.target.closest(".ctrl")) return; drag.on = true; drag.moved = false; drag.x = e.clientX; drag.t0 = tt; sched.classList.add("drag"); hideHint(); });
addEventListener("pointermove", (e) => { if (drag.on) { const dx = e.clientX - drag.x; if (Math.abs(dx) > 8) drag.moved = true; if (drag.moved) { tt = clamp(drag.t0 - dx / SP * 1.1, 0, N - 1); scrollTo(0, Math.round(tt * K)); } }
  else if (e.pointerType === "mouse" && !reduced && document.body.classList.contains("ride")) { tyaw = (e.clientX / innerWidth - .5) * 6; tpitch = (e.clientY / innerHeight - .5) * -3; } });
addEventListener("pointerup", () => { if (!drag.on) return; drag.on = false; sched.classList.remove("drag"); go(tt); setTimeout(() => (drag.moved = false), 0); });
addEventListener("pointercancel", () => { drag.on = false; sched.classList.remove("drag"); go(tt); });

// ---- list <-> ride
const setList = (on) => { document.body.classList.toggle("listmode", on); $("#flip").hidden = !on; if (!on) scrollTo(0, Math.round(tt * K)); else scrollTo(0, 0); };
$("#listBtn").onclick = () => setList(true); $("#flip").onclick = () => setList(false);
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (Math.abs(sched.clientWidth - lastW) > 40 || Math.abs(sched.clientHeight - lastH) > 140) build(); }, 300); });

// ---- start
sched.hidden = false; document.body.classList.add("ride");
const q = +new URLSearchParams(location.search).get("stop"); if (q) t = tt = clamp(q, 0, N - 1);
if (reduced) setList(true);
build().catch(() => { document.body.classList.remove("ride"); sched.hidden = true; });
