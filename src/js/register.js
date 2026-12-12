// /register/: two entry routes (Luma for Christ College, Unstop for other colleges) and the boarding pass.
// The pass is filled from what the participant types. When CONFIG.ticketApi is set it can also be filled and stamped from the
// organisers' confirmed list (see backend/ticket/README.md). All user text is written with textContent, never as HTML.
import { CONFIG } from "./config.js";
import { track as ev } from "./telemetry.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const IST = { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" };
const fmt = (iso) => new Date(iso).toLocaleDateString("en-IN", IST);
const RT = CONFIG.routes;
const state = (r) => { const n = Date.now(), o = Date.parse(r.opens), c = Date.parse(r.closes); return n < o ? `Opens ${fmt(r.opens)}` : n > c ? "Closed" : `Open until ${fmt(r.closes)}`; };

const LUMA_ID = (CONFIG.luma && CONFIG.luma.eventId) || "";
const lumaEmbed = () => LUMA_ID ? `<details class="luma-embed" id="luma-d"><summary>Or register here without leaving the page</summary><div id="luma-slot"></div></details>` : "";
function wireEmbed(root) { // the frame is only created when opened, so it never slows the page down
  const d = $("#luma-d", root); if (!d) return;
  d.addEventListener("toggle", () => { const slot = $("#luma-slot", d); if (d.open && !slot.firstChild) { const f = document.createElement("iframe"); f.src = `https://luma.com/embed/event/${LUMA_ID}/simple`; f.title = "HACKnSKY registration on Luma"; f.setAttribute("allow", "fullscreen; payment"); slot.append(f); ev("luma_embed_open"); } });
}

const passMarkup = () => `<div class="pass" id="pass" role="group" aria-label="Boarding pass preview"><div class="ticket">
  <div class="band"><img src="/assets/brand/hacknsky-symbol-clean.webp" alt="" width="32" height="34"><span>Boarding pass</span><span>DATARA ’27</span></div>
  <div class="pmain"><span class="trk" id="pass-route"></span><h3 id="pass-name" class="ph">Your name</h3>
    <div class="route"><div><b>RIVEREDGE</b><small>Athirapilly · 22 Jan</small></div><div class="line"><img src="/assets/brand/gondola.webp" alt="" width="46" height="62"></div><div class="r"><b>SKY STORM</b><small>Chalakudy · 23 Jan</small></div></div></div>
  <div class="stub"><p class="eb" id="pass-no-l">Pass</p><p class="codeb" id="pass-no">DRAFT</p>
    <div class="seats"><div class="seat" id="seat-team"><small>Team</small><span>—</span></div><div class="seat" id="seat-col"><small>College</small><span>—</span></div></div></div></div>
  <i class="ring l"></i><i class="ring r"></i><span class="stamp" id="stamp" aria-hidden="true"></span></div>`;

const P = { name: "", team: "", college: "", via: "", no: "", confirmed: false };
function paint(root) {
  const set = (id, v, ph) => { const e = $(id, root); e.textContent = v || ph; e.classList.toggle("ph", !v); };
  set("#pass-name", P.name, "Your name");
  const s1 = $("#seat-team span", root), s2 = $("#seat-col span", root);
  s1.textContent = P.team || "—"; s2.textContent = P.college || "—"; $("#seat-team", root).classList.toggle("on", !!P.team); $("#seat-col", root).classList.toggle("on", !!P.college);
  const r = $("#pass-route", root); r.textContent = P.via; r.classList.toggle("on", !!P.via);
  $("#pass-no", root).textContent = P.confirmed ? P.no || "CONFIRMED" : "DRAFT";
  $("#pass-no-l", root).textContent = P.confirmed ? "Pass number" : "Not yet confirmed";
  const p = $("#pass", root); p.classList.toggle("boarded", P.confirmed); p.classList.toggle("reserved", false);
  $("#stamp", root).textContent = P.confirmed ? "CONFIRMED" : "";
}

// Draws the pass on a canvas and saves it as a PNG.
function download() {
  const W = 1200, H = 640, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const img = new Image(); img.src = "/assets/brand/hacknsky-symbol-clean.webp";
  const draw = () => {
    g.fillStyle = "#0b2b24"; g.fillRect(0, 0, W, H); g.fillStyle = "#fbf5e7"; rr(30, 30, W - 60, H - 60, 36); g.fill();
    g.save(); rr(30, 30, W - 60, H - 60, 36); g.clip(); g.fillStyle = "#c6f04e"; g.fillRect(30, 30, W - 60, 92); g.fillStyle = "#f2e9cf"; g.fillRect(30, H - 220, W - 60, 190); g.restore();
    g.strokeStyle = "#1b1712"; g.lineWidth = 6; rr(30, 30, W - 60, H - 60, 36); g.stroke(); g.setLineDash([14, 10]); g.beginPath(); g.moveTo(30, H - 220); g.lineTo(W - 30, H - 220); g.stroke(); g.setLineDash([]);
    if (img.complete && img.naturalWidth) g.drawImage(img, 56, 40, 70, 74);
    g.fillStyle = "#1b1712"; g.font = "900 28px system-ui,sans-serif"; g.textBaseline = "middle"; g.fillText("BOARDING PASS", 146, 76); g.textAlign = "right"; g.fillText("DATARA ’27", W - 60, 76); g.textAlign = "left";
    g.textBaseline = "alphabetic"; g.fillStyle = P.name ? "#0b3b30" : "#b5ae98"; g.font = "900 76px system-ui,sans-serif"; g.fillText((P.name || "Your name").slice(0, 22), 70, 230);
    g.fillStyle = "#1b1712"; g.font = "900 34px system-ui,sans-serif"; g.fillText("RIVEREDGE", 70, 330); g.fillText("SKY STORM", W - 330, 330);
    g.font = "600 24px system-ui,sans-serif"; g.fillStyle = "#5b5a4a"; g.fillText("Athirapilly · 22 Jan", 70, 364); g.fillText("Chalakudy · 23 Jan", W - 330, 364);
    g.strokeStyle = "#1b1712"; g.lineWidth = 5; g.beginPath(); g.moveTo(330, 312); g.lineTo(W - 360, 340); g.stroke();
    g.fillStyle = "#6c6a55"; g.font = "900 20px system-ui,sans-serif"; g.fillText((P.confirmed ? "PASS NUMBER" : "NOT YET CONFIRMED"), 70, H - 170);
    g.fillStyle = "#1b1712"; g.font = "900 54px ui-monospace,Menlo,monospace"; g.fillText(P.confirmed ? (P.no || "CONFIRMED") : "DRAFT", 70, H - 112);
    g.fillStyle = "#1b1712"; g.font = "700 26px system-ui,sans-serif"; g.fillText("TEAM  " + (P.team || "—").slice(0, 26), 600, H - 150); g.fillText("COLLEGE  " + (P.college || "—").slice(0, 24), 600, H - 104);
    if (P.confirmed) { g.save(); g.translate(W - 250, 260); g.rotate(-0.2); g.strokeStyle = g.fillStyle = "#c0392b"; g.lineWidth = 8; rr(-150, -42, 300, 84, 10); g.stroke(); g.font = "900 44px ui-monospace,monospace"; g.textAlign = "center"; g.fillText("CONFIRMED", 0, 15); g.restore(); }
    c.toBlob((b) => { if (!b) return; const u = URL.createObjectURL(b), a = document.createElement("a"); a.href = u; a.download = "hacknsky-boarding-pass.png"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); }, "image/png");
  };
  img.complete ? draw() : (img.onload = draw, img.onerror = draw);
}

async function lookup(email) {
  const r = await fetch(`${CONFIG.ticketApi}${CONFIG.ticketApi.includes("?") ? "&" : "?"}email=${encodeURIComponent(email)}`, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(r.status === 404 ? "not_found" : "failed");
  return r.json(); // { name, team, college, via, no, status: "confirmed" | "pending" }
}

export function mountHub(mount) {
  const lumaLink = RT.christ.url ? `<a class="btn btn-lg" href="${esc(RT.christ.url)}" target="_blank" rel="noopener">Register on Luma <span aria-hidden="true">↗</span></a>` : `<span class="btn is-disabled" aria-disabled="true">Link goes live on ${esc(fmt(RT.christ.opens))}</span>`;
  const unstopLink = RT.external.url ? `<a class="btn btn-lg" href="${esc(RT.external.url)}" target="_blank" rel="noopener">Apply on Unstop <span aria-hidden="true">↗</span></a>` : `<span class="btn is-disabled" aria-disabled="true">Link goes live on ${esc(fmt(RT.external.opens))}</span>`;
  mount.innerHTML = `
  <div class="routes">
    <section class="route-card" aria-labelledby="rc-in"><p class="kicker">Christ College of Engineering</p><h2 id="rc-in">Register on Luma</h2>
      <p class="rc-state">${esc(state(RT.christ))}</p>
      <p>Teams of two. Both of you register with your college email. Five Christ College teams qualify through the internal hackathon on 9 January.</p>
      <div class="actions">${lumaLink}</div>${lumaEmbed()}</section>
    <section class="route-card ext" aria-labelledby="rc-ex"><p class="kicker">Other colleges</p><h2 id="rc-ex">Apply on Unstop</h2>
      <p class="rc-state">${esc(state(RT.external))}</p>
      <p>Teams of two from the same college. Fifteen teams are selected by screening applications, and results are announced on 16 January.</p>
      <div class="actions">${unstopLink}</div></section>
  </div>
  <section class="pass-sec" aria-labelledby="ps-h"><div class="ps-form"><h2 id="ps-h">Your boarding pass</h2>
    <p class="ps-lede">${CONFIG.ticketApi ? "Enter the email you registered with to pull up your pass, or fill it in yourself." : "Fill in your details and save the pass. It is stamped once the organisers confirm your team."}</p>
    <form id="pass-form" novalidate autocomplete="on">
      <label>Full name<input name="name" autocomplete="name" maxlength="40"></label>
      <label>Team name<input name="team" maxlength="40"></label>
      <label>College<input name="college" autocomplete="organization" maxlength="60"></label>
      <label>Registered with<select name="via"><option value="">Select</option><option>Luma</option><option>Unstop</option></select></label>
      ${CONFIG.ticketApi ? `<label>Email<input name="email" type="email" autocomplete="email" inputmode="email"></label><button class="btn ghost" type="button" id="pass-find">Find my registration</button>` : ""}
      <p class="msg" id="pass-msg" role="status" aria-live="polite"></p>
      <div class="actions"><button class="btn" type="button" id="pass-dl">Save pass as image</button></div>
    </form></div>
    <aside class="passcol" aria-label="Your boarding pass">${passMarkup()}</aside></section>`;

  const f = $("#pass-form", mount), msg = $("#pass-msg", mount);
  const sync = () => { const v = (n) => f.elements[n].value.trim(); P.name = v("name"); P.team = v("team"); P.college = v("college"); P.via = f.elements.via.value; paint(mount); };
  f.addEventListener("input", sync); f.addEventListener("change", sync); f.addEventListener("submit", (e) => e.preventDefault());
  $("#pass-dl", mount).addEventListener("click", () => { download(); ev("pass_download"); });
  $("#pass-find", mount)?.addEventListener("click", async () => {
    const email = f.elements.email.value.trim(); if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email)) { msg.textContent = "Enter the email address you registered with."; return; }
    msg.textContent = "Looking up…";
    try { const d = await lookup(email); f.elements.name.value = d.name || ""; f.elements.team.value = d.team || ""; f.elements.college.value = d.college || ""; f.elements.via.value = d.via || "";
      sync(); P.confirmed = d.status === "confirmed"; P.no = d.no || ""; paint(mount); msg.textContent = P.confirmed ? "Your place is confirmed." : "We found your registration. It has not been confirmed yet."; ev("pass_lookup"); }
    catch (e) { msg.textContent = e.message === "not_found" ? "We could not find that email. Check the address, or try again after the organisers have updated the list." : "Lookup is unavailable right now. You can still fill in your pass by hand."; }
  });
  wireEmbed(mount); paint(mount);
}
