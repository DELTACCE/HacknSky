// /register/: two entry routes, Luma for Christ College students and Unstop for other colleges.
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
      <p>Teams of two from the same college. Fifteen teams are selected by screening applications, and shortlisted teams are announced on 8 January and the final twenty on 16 January.</p>
      <div class="actions">${unstopLink}</div></section>
  </div>`;
  wireEmbed(mount);
}
