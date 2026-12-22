// ===========================================================================
// HacknSky · page chrome: config, chapters, tracks, HUD, briefing sheets, loader meter
// (the 3D world lives in world.js)
// Chapters of one 3D world: loadout, falls, cable car, base camp, track totems,
// lagoon, bridge, summit deck, register. Full text lives in on-demand briefings.
// ===========================================================================
import { CONFIG, TRACKS } from "./config.js";
import { track } from "./telemetry.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ROOT = document.documentElement;

// one entry per scroll chapter (order = camera keyframe index)
const CH = [
  { id: "top", name: "Arrive", obj: "Welcome", sheet: null, d: 0.1 },
  { id: "destination", name: "The falls", obj: "Day 1: RiverEdge", sheet: "dest" },
  { id: "cable-car", name: "Cable car", obj: "Day 2: Sky Storm", sheet: "cable", d: 0, lin: true },
  { id: "experience", name: "Base camp", obj: "Format", sheet: "day" },
  { id: "hackathon", name: "Tracks", obj: "Tracks", sheet: "tracks" },
  { id: "playground", name: "Sprint", obj: "The build", sheet: "play" },
  { id: "route", name: "Route", obj: "Timeline", sheet: "route" },
  { id: "competition", name: "Summit deck", obj: "Prizes", sheet: "awards" },
  { id: "register", name: "Register", obj: "Register", sheet: "register" },
];
const Game = { started: false, sheetOpen: false, squad: -1, onSquad: [], onStart: null };
try { const v = localStorage.getItem("hns-track"); if (v !== null && TRACKS[+v]) Game.squad = +v; } catch (e) { /* storage unavailable */ }

// ---- opening loadout ------------------------------------------------------
const bootT0 = performance.now(), loadout = $("#loadout"), skip = $("#skip"), bar = $("#barfill"), bootmsg = $("#bootmsg");
ROOT.style.overflow = "hidden";
$("#rail").innerHTML = CH.map((c, i) => `<button data-ch="${i}" aria-label="${c.name}" title="${c.name}"><i></i></button>`).join("");
let shown = 0, slowNet = false; setTimeout(() => (slowNet = true), 9000);
const show = (v, m) => { shown = Math.min(100, Math.max(shown, Math.round(v))); bar.style.transform = `scaleX(${shown / 100})`; loadout.style.setProperty("--p", shown / 100); bootmsg.textContent = shown + "%" + (m && shown < 100 ? " · " + m : "") + (slowNet && shown < 40 ? " · slow connection" : ""); };
// world-building steps use 38..72 of the bar (engine 0..30, fonts 30..38); captions, images, shader compile and the hidden scroll rehearsal fill 72..100
const boot = async (p, m) => { show(38 + p * 0.34, m); await new Promise((r) => setTimeout(r, 30)); };
const showError = (m) => { const t = $("#toast"); t.textContent = m; t.style.display = "block"; setTimeout(() => (t.style.display = "none"), 6000); console.error(m); };
const failWorld = (m) => { ROOT.classList.add("nogl"); bootmsg.textContent = m; skip.style.display = "inline-flex"; const rt = $("#retry"); if (rt) { rt.style.display = "inline-flex"; rt.onclick = () => location.reload(); } console.error(m); };
function enter(plain) {
  loadout.classList.add("gone"); ROOT.classList.add("entered"); ROOT.style.overflow = ""; Game.started = true;
  document.getElementById(location.hash.slice(1))?.scrollIntoView();
  if (!plain && Game.onStart) Game.onStart();
}
// Navigate to a fresh plain page so a failed or still-loading world cannot resume behind it.
skip.onclick = () => { const url = new URL(location.href); url.searchParams.set("plain", ""); location.assign(url.href); };

// ---- squad (chosen track) -------------------------------------------------
function renderSquad() {
  $$("[data-track]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.track === Game.squad)));
  const f = $("#f-track"); if (f) f.value = Game.squad >= 0 ? String(Game.squad) : "";
}
function setSquad(i) {
  track("track_pick", { track: TRACKS[i] && TRACKS[i].k }); Game.squad = i; try { localStorage.setItem("hns-track", String(i)); } catch (e) { /* ignore */ }
  renderSquad(); Game.onSquad.forEach((f) => f(i));
}

// ---- mobile menu ------------------------------------------------------------
{ const bar = $("#hdr"), burger = bar && bar.querySelector(".sn-menu");
  if (burger) {
    const set = (o) => { bar.classList.toggle("open", o); burger.setAttribute("aria-expanded", String(o)); };
    burger.addEventListener("click", () => set(!bar.classList.contains("open")));
    bar.querySelectorAll(".sn-links a").forEach((a) => a.addEventListener("click", () => set(false)));
    addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
    addEventListener("click", (e) => { if (!bar.contains(e.target)) set(false); });
  } }
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-track]"); if (t) { setSquad(+t.dataset.track); return; }
  const r = e.target.closest("#rail button"); if (r) { const el = document.getElementById(CH[+r.dataset.ch].id); scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: "auto" }); }
});
renderSquad();

// ---- countdown --------------------------------------------------------------
const pad = (n) => String(n).padStart(2, "0");
// Plain text in the hero corner; the floating wooden blocks are gone.
{
  const el = document.getElementById("date-note"), START = Date.parse(CONFIG.startsAt);
  let t = 0;
  const tick = () => {
    const left = START - Date.now();
    if (left <= 0) { el.textContent = "HACKnSKY is live"; clearInterval(t); return; }
    const s = Math.floor(left / 1000);
    el.textContent = `${Math.floor(s / 86400)}d ${pad(Math.floor(s / 3600) % 24)}h ${pad(Math.floor(s / 60) % 60)}m ${pad(s % 60)}s`;
  };
  if (el) { tick(); t = setInterval(tick, 1000); }
}

export { CONFIG, $, $$, ROOT, CH, TRACKS, Game, bootT0, loadout, show, boot, showError, failWorld, enter, setSquad, pad, track };
