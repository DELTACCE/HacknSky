// Registration entry points.
//  · compact (3D page briefing sheet): a short status line and three buttons that lead to /register/
//  · full (the /register/ page): the whole hub (create team, join, status, Unstop) from register.js
import { CONFIG, TRACKS } from "./config.js";
import { getSettings } from "./api.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function mountRegistration(mount, opts = {}) {
  if (!opts.compact) { const { mountHub } = await import("./register.js"); return mountHub(mount); }
  const base = mount.dataset.base || "", squad = TRACKS[opts.squad]?.k, q = squad ? `?track=${encodeURIComponent(squad)}` : "";
  mount.innerHTML = `<p class="reg-status" id="reg-line">Checking registration…</p>
    <div class="reg-compact"><a class="btn btn-lg" href="${base}register/${q}#create">Create a team <span aria-hidden="true">→</span></a>
    <a class="btn btn-ghost" href="${base}register/#join">I have a team code</a>
    ${CONFIG.externalUrl ? `<a class="btn btn-ghost" href="${esc(CONFIG.externalUrl)}" target="_blank" rel="noopener">Other colleges: apply on Unstop</a>` : `<a class="btn btn-ghost" href="${base}register/#external">Other colleges</a>`}</div>
    <p class="note">Christ College students register here: one of you creates a team and shares the code, your partner joins with it. Teams are exactly two students from the same college.</p>`;
  const s = await getSettings(), line = mount.querySelector("#reg-line");
  const d = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  line.textContent = s.state === "open" ? `Registrations are open${s.closes_at ? " until " + d(s.closes_at) : ""}.`
    : s.state === "closed" ? "Registration is closed."
    : s.state === "offline" ? "We could not check registration status. Please try again shortly."
    : `Registrations open ${s.state === "soon" && s.opens_at ? d(s.opens_at) : CONFIG.registration.opensLabel}.`;
}
