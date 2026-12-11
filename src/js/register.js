// The registration wizard on /register/: choose a route, then step through team → you → review. Create a team, join with a code, check status, or apply on Luma.
// All user-provided text is inserted with textContent / escaped, never as raw HTML.
import { CONFIG, TRACKS } from "./config.js";
import { getSettings, createTeam, joinTeam, teamStatus } from "./api.js";
import { downloadIcs } from "./calendar.js";
import { track as ev } from "./telemetry.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TABS = [["create", "Create a team", "Christ College"], ["join", "Join a team", "I have a code"], ["external", "Other colleges", "Luma"], ["status", "Check status", "Registered already"]];
const LIMITS = { abstract: [200, 2500] };

const RX = {
  email: /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/, phone: /^(\+?91)?[6-9]\d{9}$/, roll: /^[A-Za-z0-9][A-Za-z0-9/_.-]{2,23}$/,
  gh: /^https:\/\/(www\.)?github\.com\/[a-z0-9][a-z0-9-]{0,38}\/?$/i, li: /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/(in|pub)\/[a-z0-9_%-]{2,100}\/?$/i,
  code: /^HNS-[A-HJKMNP-Z2-9]{6}$/,
};
const normGithub = (v) => { v = v.trim().replace(/^@/, ""); if (/^[A-Za-z0-9-]{1,39}$/.test(v)) return "https://github.com/" + v; v = v.replace(/^http:\/\//i, "https://"); return /^(www\.)?github\.com\//i.test(v) ? "https://" + v : v; };
const normLinkedin = (v) => { v = v.trim().replace(/^http:\/\//i, "https://"); return /^(www\.)?([a-z]{2,3}\.)?linkedin\.com\//i.test(v) ? "https://" + v.replace(/^(www\.)/i, "") : v; };
const normCode = (v) => { v = String(v).toUpperCase().replace(/\s/g, ""); return v.length === 6 ? "HNS-" + v : v; };

const MESSAGES = {
  rate_limited: "Too many attempts from this network. Please wait a few minutes and try again.",
  not_open: "Registrations are not open yet.", closed: "Registration is closed.", full: "All team places are taken.",
  team_name_taken: "That team name is already taken. Please pick another.",
  duplicate_member: "This email or roll number is already part of a team. Each student can be in only one team. If this is a mistake, contact the organisers.",
  invalid_code: "We could not find that team code. Check it and try again.", team_full: "That team already has two members.",
  network: "We could not reach the server. Check your connection and try again. Nothing you typed was lost.",
  server: "Something went wrong on our side. Please try again in a moment, or email the organisers.",
  not_configured: "Registration is not connected yet.", retry: "Please try submitting again.",
};
const FIELD_LABEL = { team_name: "team name", project_title: "project title", track: "track", abstract: "abstract", consent: "the agreement box", code: "team code",
  full_name: "name", email: "email", phone: "phone number", department: "department", year: "year", roll_no: "roll number", github: "GitHub profile", linkedin: "LinkedIn profile" };

const STATUS = {
  incomplete: ["Waiting for your partner", "Your team is open. Send the code to your partner so they can join."],
  submitted: ["Submitted", "Both seats are filled. Your application is in the queue."],
  under_review: ["Under review", "The organisers are reviewing applications."],
  shortlisted: ["Shortlisted", "Congratulations! Watch your email for what happens next."],
  selected: ["Selected", "You have a place in HACKnSKY. Watch your email for confirmation steps."],
  not_selected: ["Not selected this time", "Thank you for applying. We hope to see you at DATARA ’27 events."],
  deposit_pending: ["Confirmation pending", "Complete the refundable deposit to confirm your place, as announced by the organisers."],
  deposit_verified: ["Deposit verified", "Your deposit is verified. Final confirmation is on its way."],
  confirmed: ["Confirmed", "You are in! See you at RiverEdge Resort on 22 January."],
  withdrawn: ["Withdrawn", "This team has withdrawn."],
};
const STEPS = ["submitted", "under_review", "shortlisted", "selected", "deposit_pending", "confirmed"];
const STEP_OF = { deposit_verified: "deposit_pending" };


// ---- markup helpers ------------------------------------------------------------
const field = (name, label, o = {}) => { const id = o.f + "-" + name; return `<div class="f${o.wide ? " wide" : ""}"><label for="${id}">${label}${o.req === false ? ' <span class="opt">optional</span>' : ""}</label>
  <input id="${id}" name="${name}" type="${o.type || "text"}" ${o.ac ? `autocomplete="${o.ac}"` : 'autocomplete="off"'} ${o.mode ? `inputmode="${o.mode}"` : ""} ${o.ph ? `placeholder="${esc(o.ph)}"` : ""} ${o.max ? `maxlength="${o.max}"` : ""} ${o.req === false ? "" : "required"} aria-describedby="${id}-e${o.hint ? " " + id + "-h" : ""}" ${o.extra || ""}>
  ${o.hint ? `<p class="hint" id="${id}-h">${o.hint}</p>` : ""}<p class="err" id="${id}-e" data-for="${name}" role="alert"></p></div>`; };
const memberFields = (f) => { const p = "m_"; return `
  ${field(p + "full_name", "Full name", { f, ac: "name", max: 80 })}
  ${field(p + "email", "Email", { f, type: "email", ac: "email", mode: "email", max: 254, hint: "Use an address you check. Confirmations will be sent here." })}
  ${field(p + "phone", "Mobile number", { f, type: "tel", ac: "tel", mode: "tel", ph: "98765 43210", max: 20 })}
  ${field(p + "roll_no", "College roll / admission number", { f, max: 24 })}
  ${field(p + "department", "Department / programme", { f, ph: "e.g. CSE (Data Science)", max: 80 })}
  <div class="f"><label for="${f}-${p}year">Year of study</label><select id="${f}-${p}year" name="${p}year" required aria-describedby="${f}-${p}year-e"><option value="">Select…</option>${[1, 2, 3, 4].map((y) => `<option value="${y}">${["1st", "2nd", "3rd", "4th"][y - 1]} year</option>`).join("")}</select><p class="err" id="${f}-${p}year-e" data-for="${p}year" role="alert"></p></div>
  ${field(p + "github", "GitHub", { f, ph: "username or profile link", max: 120 })}
  ${field(p + "linkedin", "LinkedIn", { f, req: false, ph: "profile link", max: 200 })}`; };
const consent = (f) => `<div class="f wide"><label class="chk"><input type="checkbox" name="consent" id="${f}-consent" required aria-describedby="${f}-consent-e"> <span>I agree to the <a href="../privacy/" target="_blank" rel="noopener">privacy notice</a>, <a href="../terms/" target="_blank" rel="noopener">terms</a> and <a href="../code-of-conduct/" target="_blank" rel="noopener">code of conduct</a>, and the details I entered are true.</span></label><p class="err" id="${f}-consent-e" data-for="consent" role="alert"></p></div>`;
const honeypot = `<div class="hp" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div>`;
const notice = (title, text) => `<div class="notice"><h3>${esc(title)}</h3><p>${text}</p></div>`;

// ---- forms ----------------------------------------------------------------------------
const clean = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
function readMember(f) {
  const g = (n) => clean(f.elements["m_" + n]?.value);
  return { full_name: g("full_name"), email: g("email").toLowerCase(), phone: g("phone").replace(/[\s-]/g, ""), department: g("department"), year: g("year"), roll_no: g("roll_no"), github: normGithub(g("github")), linkedin: g("linkedin") ? normLinkedin(g("linkedin")) : "" };
}
function validateMember(m, errs) {
  if (m.full_name.length < 2) errs.m_full_name = "Please enter your full name.";
  if (!RX.email.test(m.email)) errs.m_email = "Enter a valid email address.";
  if (!RX.phone.test(m.phone)) errs.m_phone = "Enter a 10-digit Indian mobile number (optionally with +91).";
  if (!RX.roll.test(m.roll_no)) errs.m_roll_no = "Enter your college roll or admission number (3–24 letters, digits, / _ . -).";
  if (m.department.length < 2) errs.m_department = "Please enter your department.";
  if (!/^[1-4]$/.test(m.year)) errs.m_year = "Select your year of study.";
  if (!RX.gh.test(m.github)) errs.m_github = "Enter your GitHub username or profile link (github.com/yourname).";
  if (m.linkedin && !RX.li.test(m.linkedin)) errs.m_linkedin = "Use a profile link like linkedin.com/in/yourname, or leave it blank.";
}
function showErrors(form, errs) {
  form.querySelectorAll(".err").forEach((e) => (e.textContent = ""));
  form.querySelectorAll("[aria-invalid]").forEach((i) => i.removeAttribute("aria-invalid"));
  let first = null;
  for (const [name, msg] of Object.entries(errs)) {
    const e = form.querySelector(`.err[data-for="${CSS.escape(name)}"]`); if (e) e.textContent = msg;
    const inp = form.querySelector(`[name="${CSS.escape(name)}"]`);
    if (inp) { inp.setAttribute("aria-invalid", "true"); first ||= inp; }
  }
  if (first) { first.scrollIntoView({ block: "center", behavior: "smooth" }); first.focus({ preventScroll: true }); }
}
const setMsg = (form, text, bad = true) => { const m = form.querySelector(".form-msg"); m.className = "form-msg" + (text ? (bad ? " bad" : " ok") : ""); m.textContent = text || ""; };

function wireDone(panel, code, joinUrl) {
  const note = panel.querySelector("#copy-note"), say = (t) => { if (note) note.textContent = t; };
  const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); say(ok); } catch { say("Copy failed. Select the code on the pass and copy it manually."); } };
  panel.querySelector('[data-act="copy"]')?.addEventListener("click", () => copy(code, "Code copied."));
  panel.querySelector('[data-act="link"]')?.addEventListener("click", () => copy(joinUrl, "Join link copied."));
  panel.querySelector('[data-act="ics"]')?.addEventListener("click", () => { downloadIcs(); ev("add_to_calendar"); });
}

// ---- forms (one <form> per route; each is split into steps that are shown one at a time) ------------------------------
const CODE_IN = 'class="code-in"';
const nav = (back = true) => `<div class="row">${back ? '<button class="btn ghost" type="button" data-back>← Back</button>' : "<span></span>"}<button class="btn" type="button" data-next>Continue →</button></div>`;
const STEPS_BY = { create: ["Route", "Team", "You", "Review"], join: ["Route", "Code", "You", "Review"] };

const createForm = () => `<form class="hform" id="f-create" novalidate data-kind="create">
  <section class="stp" data-step="0"><h2>Your team</h2><p class="lead">One person creates the team. Your partner joins afterwards with a code.</p>
    <div class="grid2">
      ${field("team_name", "Team name", { f: "c", max: 40, hint: "2–40 characters. Must be unique." })}
      ${field("project_title", "Project idea title", { f: "c", max: 100 })}
      <fieldset class="f wide trackset"><legend>Track</legend><div class="chips" role="radiogroup" aria-describedby="c-track-e">${TRACKS.map((t) => `<label class="chip" style="--c:${t.col}"><input type="radio" name="track" value="${esc(t.k)}"><span><b>${esc(t.k)}</b><small>${esc(t.tag)}</small></span></label>`).join("")}</div><p class="err" id="c-track-e" data-for="track" role="alert"></p></fieldset>
      <div class="f wide"><label for="c-abstract">Idea abstract</label><textarea id="c-abstract" name="abstract" rows="7" required aria-describedby="c-abstract-h c-abstract-e" maxlength="2500"></textarea>
        <p class="hint" id="c-abstract-h"><span id="abs-count">0</span> / 2500 characters (at least 200). Cover the problem, your solution, expected impact and your technical approach. The final problem statement is released on 20 January; this idea is only for shortlisting.</p><p class="err" id="c-abstract-e" data-for="abstract" role="alert"></p></div>
    </div>${nav()}</section>
  <section class="stp" data-step="1" hidden><h2>You <span class="seatno">seat 1</span></h2><p class="lead">Engineering student at Christ College of Engineering, Irinjalakuda.</p><div class="grid2">${memberFields("c")}</div>${nav()}</section>
  <section class="stp" data-step="2" hidden><h2>Check and confirm</h2><p class="lead">Review your details.</p><dl class="review" data-review></dl>
    <div class="grid2">${consent("c")}</div>${honeypot}
    <p class="note">Registration is free. Shortlisted teams will later be asked for a small refundable deposit: <b>do not pay anyone now</b>. Registration does not guarantee selection.</p>
    <div class="row"><button class="btn ghost" type="button" data-back>← Back</button><button class="btn" type="submit">Create team and get code <span aria-hidden="true">→</span></button></div>
    <div class="form-msg" role="status" aria-live="polite"></div></section></form>`;

const joinForm = () => `<form class="hform" id="f-join" novalidate data-kind="join">
  <section class="stp" data-step="0"><h2>Your partner’s team code</h2><p class="lead">Ask your partner for the code they got after creating the team. It looks like <code>HNS-7K3QXA</code>.</p>
    <div class="grid2">${field("code", "Team code", { f: "j", max: 12, ph: "HNS-XXXXXX", extra: CODE_IN })}</div>${nav()}</section>
  <section class="stp" data-step="1" hidden><h2>You <span class="seatno">seat 2</span></h2><p class="lead">Engineering student at the same college as your partner (Christ College of Engineering).</p><div class="grid2">${memberFields("j")}</div>${nav()}</section>
  <section class="stp" data-step="2" hidden><h2>Check and confirm</h2><p class="lead">Review your details.</p><dl class="review" data-review></dl>
    <div class="grid2">${consent("j")}</div>${honeypot}
    <div class="row"><button class="btn ghost" type="button" data-back>← Back</button><button class="btn" type="submit">Join team <span aria-hidden="true">→</span></button></div>
    <div class="form-msg" role="status" aria-live="polite"></div></section></form>`;

const statusForm = () => `<form class="hform" id="f-status" novalidate>
  <h2>Check your team’s status</h2><p class="lead">Enter your team code and the email of either team member.</p>
  <div class="grid2">${field("code", "Team code", { f: "s", max: 12, ph: "HNS-XXXXXX", extra: CODE_IN })}${field("email", "Email", { f: "s", type: "email", mode: "email", ac: "email", max: 254 })}</div>
  <div class="row"><button class="btn ghost" type="button" data-back>← Back</button><button class="btn" type="submit">Check status</button></div>
  <div class="form-msg" role="status" aria-live="polite"></div><div id="status-out"></div></form>`;

const ICON = {
  create: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M4 12 44 28"/><path d="M24 18v7"/><rect x="14" y="25" width="20" height="14" rx="3" fill="currentColor" stroke="none"/></svg>',
  join: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><circle cx="17" cy="18" r="6"/><circle cx="33" cy="18" r="6"/><path d="M5 38c1-8 6-11 12-11s11 3 12 11M27 28c2-1 4-1 6-1 6 0 10 3 11 11"/></svg>',
  external: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M10 38 38 10M18 10h20v20"/></svg>',
  status: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><circle cx="21" cy="21" r="10"/><path d="m29 29 11 11"/></svg>',
};
const PATHS = [["create", "Create a team", "Christ College · you get a code for your partner"], ["join", "Join with a code", "Your partner already created the team"], ["external", "Another college?", "Apply on Luma instead"], ["status", "Check status", "Already registered? Follow your application"]];

// Luma embeds for external participants (Embed Event → button + event page).
const LUMA_ID = (CONFIG.luma && CONFIG.luma.eventId) || "evt-hNnXZvRnJfnQ1Ol";
const lumaEmbed = () => `<div class="luma-embed">
  <a href="https://luma.com/event/${LUMA_ID}" class="luma-checkout--button" data-luma-action="checkout" data-luma-event-id="${LUMA_ID}">Register for Event</a>
  <iframe src="https://luma.com/embed/event/${LUMA_ID}/simple" width="600" height="450" frameborder="0" style="border: 1px solid #bfcbda88; border-radius: 4px;" allow="fullscreen; payment" aria-hidden="false" tabindex="0" title="HACKnSKY event page on Luma"></iframe>
</div>`;
function loadLumaButton() {
  if (document.getElementById("luma-checkout")) return;
  const s = document.createElement("script");
  s.id = "luma-checkout"; s.src = "https://embed.lu.ma/checkout-button.js"; s.defer = true;
  document.head.appendChild(s);
}

// ---- the boarding pass (live preview + final pass) ---------------------------------------------------------------------
const passMarkup = () => `<div class="pass" id="pass" role="group" aria-label="Boarding pass preview"><div class="ticket">
  <div class="band"><img src="/assets/hacknsky-symbol.webp" alt="" width="32" height="32"><span>Boarding pass</span><span>DATARA ’27</span></div>
  <div class="pmain"><span class="trk" id="pass-track"></span><h3 id="pass-team" class="ph">Your team name</h3>
    <div class="route"><div><b>RIVEREDGE</b><small>Athirapilly · 22 Jan</small></div><div class="line"><img src="/assets/brand/gondola.webp" alt="" width="46" height="62"></div><div class="r"><b>SKY STORM</b><small>Chalakudy · 23 Jan</small></div></div></div>
  <div class="stub"><p class="eb">Cabin code</p><p class="codeb" id="pass-code">HNS-······</p>
    <div class="seats"><div class="seat" id="seat-1"><small>Seat 1</small><span>—</span></div><div class="seat" id="seat-2"><small>Seat 2</small><span>Waiting…</span></div></div></div></div>
  <i class="ring l"></i><i class="ring r"></i><span class="stamp" id="stamp" aria-hidden="true"></span></div>`;
const PASS_BLANK = { team: "", track: null, code: "", seats: ["", ""], stamp: null, hint: "" };
// A pass is only "BOARDED" when BOTH seats are filled. One seat filled = "SEAT 1 BOOKED" (the team is still waiting for the partner).
function setPass(root, o = {}) {
  const v = { ...PASS_BLANK, ...o }, p = root.querySelector("#pass"), h = root.querySelector("#pass-team");
  h.textContent = v.team || (o.placeholder || "Your team name"); h.classList.toggle("ph", !v.team);
  const tk = root.querySelector("#pass-track"), tr = TRACKS.find((t) => t.k === v.track); tk.textContent = tr ? tr.k : ""; tk.classList.toggle("on", !!tr); if (tr) tk.style.setProperty("--c", tr.col);
  root.querySelector("#pass-code").textContent = v.code || "HNS-······";
  v.seats.forEach((s, i) => { const el = root.querySelector("#seat-" + (i + 1)); el.classList.toggle("on", !!s && s !== "·"); el.querySelector("span").textContent = s && s !== "·" ? s : (i === 1 || v.seatHint === i ? (v.waiting || "Waiting…") : "—"); });
  const st = root.querySelector("#stamp"); p.classList.remove("boarded", "reserved");
  if (v.stamp === "boarded") { p.classList.add("boarded"); st.textContent = "BOARDED"; } else if (v.stamp === "reserved") { p.classList.add("reserved"); st.textContent = "SEAT 1 BOOKED"; } else st.textContent = "";
  p.setAttribute("aria-label", v.stamp === "boarded" ? "Boarding pass: team complete, both seats filled" : v.stamp === "reserved" ? "Boarding pass: one seat booked, waiting for your partner" : "Boarding pass preview");
}

// ---- main ----------------------------------------------------------------------------------------------------------------
export async function mountHub(root) {
  root.removeAttribute("data-full"); root.classList.add("hub");
  const hs = document.getElementById("hub-status") || root.insertAdjacentElement("beforebegin", Object.assign(document.createElement("div"), { id: "hub-status", className: "hub-status" }));
  hs.innerHTML = '<span class="pill pill-wait">Checking registration…</span>';
  root.innerHTML = `<div class="grid"><div class="lcol"><ol class="steps" id="steps" aria-label="Progress" hidden></ol>
    <div class="panel" id="panel">
      <section id="p-route"><h2>How are you joining?</h2>
        <div class="paths">${PATHS.map(([id, t, s]) => `<button class="path" type="button" data-path="${id}">${ICON[id]}<span class="pt"><b>${t}</b><span>${s}</span></span><i aria-hidden="true">${id === "external" ? "↗" : "→"}</i></button>`).join("")}</div></section>
      <section id="p-create" hidden></section><section id="p-join" hidden></section><section id="p-external" hidden></section><section id="p-status" hidden></section><section id="p-done" hidden></section>
    </div></div>
    <aside class="passcol" aria-label="Your boarding pass">${passMarkup()}</aside></div>`;
  const $ = (s, r = root) => r.querySelector(s);
  const settings = await getSettings(), state = settings.state;

  const pill = state === "open" ? `<span class="pill pill-open">Registrations open</span>${settings.closes_at ? `<span class="pill-note">Christ College registration closes ${esc(fmt(settings.closes_at))}</span>` : ""}`
    : state === "soon" ? `<span class="pill pill-soon">Opens ${esc(settings.opens_at ? fmt(settings.opens_at) : CONFIG.registration.opensLabel)}</span>`
    : state === "closed" ? `<span class="pill pill-closed">Christ College registration closed</span>`
    : state === "offline" ? `<span class="pill pill-wait">Registration status updating</span>`
    : `<span class="pill pill-soon">Opens ${esc(CONFIG.registration.opensLabel)}</span>`;
  hs.innerHTML = pill + (settings.announcement ? `<p class="announce">${esc(settings.announcement)}</p>` : "");

  const soonMsg = notice("Registrations open " + (settings.opens_at ? fmt(settings.opens_at) : CONFIG.registration.opensLabel), `The team form goes live on launch day. Questions before then? Write to <a href="mailto:${esc(CONFIG.contactEmail)}">${esc(CONFIG.contactEmail)}</a>.`);
  const closedMsg = notice("Christ College registration is closed", `The internal registration window has ended. If your partner already created a team you may still be able to join it with their code from <a href="#join" data-go="join">Join with a code</a>. Questions? Write to <a href="mailto:${esc(CONFIG.contactEmail)}">${esc(CONFIG.contactEmail)}</a>.`);
  const offlineMsg = notice("Registration is temporarily unavailable", `Try again in a moment. If it persists, email <a href="mailto:${esc(CONFIG.contactEmail)}">${esc(CONFIG.contactEmail)}</a>.`);
  const gated = (joining) => !(state === "open" || (state === "closed" && joining));
  const gateMsg = () => state === "closed" ? closedMsg : state === "offline" ? offlineMsg : soonMsg;
  const back = '<div class="row"><button class="btn ghost" type="button" data-back>← Back</button><span></span></div>';

  $("#p-create").innerHTML = gated(false) ? `<h2>Create your team</h2>${gateMsg()}${back}` : createForm();
  $("#p-join").innerHTML = gated(true) ? `<h2>Join your partner’s team</h2>${gateMsg()}${back}` : joinForm();
  $("#p-external").innerHTML = `<h2>Students from other colleges</h2><div class="notice"><h3>Apply on Luma</h3><p>External teams (two students from the same college) apply on Luma. Fifteen teams are selected through application screening. Registration closes 10 January 2027.</p>
    ${CONFIG.externalUrl ? `<p><a class="btn" href="${esc(CONFIG.externalUrl)}" target="_blank" rel="noopener">Apply on Luma <span aria-hidden="true">↗</span></a></p>` : `<p><span class="btn is-disabled" aria-disabled="true">Luma link coming soon</span></p>`}</div>
    ${lumaEmbed()}
    <p class="fine">Christ College of Engineering students: use “Create a team” instead; you do not need Luma.</p>${back}`;
  $("#p-status").innerHTML = state === "unconfigured" || state === "soon" ? `<h2>Check your status</h2>${notice("Nothing to check yet", "Status lookup works once registrations open.")}${back}` : statusForm();

  const S = { path: null, step: 0 }, forms = { create: $("#f-create"), join: $("#f-join") }, stepsEl = $("#steps");
  const sections = { route: $("#p-route"), create: $("#p-create"), join: $("#p-join"), external: $("#p-external"), status: $("#p-status"), done: $("#p-done") };
  const hasWizard = (p) => !!forms[p];

  function renderSteps() {
    const labels = STEPS_BY[S.path]; stepsEl.hidden = !(labels && hasWizard(S.path));
    if (!labels) return; stepsEl.innerHTML = labels.map((l, i) => `<li class="${i < S.step + 1 ? "done" : i === S.step + 1 ? "now" : ""}"${i === S.step + 1 ? ' aria-current="step"' : ""}>${l}</li>`).join("");
  }
  function showStep(n, focus = true) {
    const f = forms[S.path]; if (!f) return; S.step = n;
    f.querySelectorAll(".stp").forEach((s) => (s.hidden = +s.dataset.step !== n)); renderSteps();
    if (n === 2) fillReview(f);
    if (focus) { const h = f.querySelector(`.stp[data-step="${n}"] h2`); h?.setAttribute("tabindex", "-1"); h?.focus({ preventScroll: true }); root.scrollIntoView({ block: "start", behavior: "smooth" }); }
    updatePass();
  }
  function select(path, push = true, focus = false) {
    if (path && !sections[path] || path === "done") path = null;
    S.path = path; S.step = 0;
    for (const [k, el] of Object.entries(sections)) el.hidden = k !== (path || "route");
    if (path === "external") loadLumaButton();
    if (hasWizard(path)) showStep(0, false); else { renderSteps(); updatePass(); }
    if (push) { const h = path ? "#" + path : ""; if (location.hash !== h) history.replaceState(null, "", location.pathname + location.search + h); }
    if (focus) { const h = sections[path || "route"].querySelector("h2"); h?.setAttribute("tabindex", "-1"); h?.focus({ preventScroll: true }); }
  }
  function fillReview(f) {
    const kind = f.dataset.kind, m = readMember(f), dl = f.querySelector("[data-review]"), rows = [];
    if (kind === "create") rows.push(["Team", `${clean(f.team_name.value)} · ${f.querySelector('input[name="track"]:checked')?.value || ""}`], ["Project", clean(f.project_title.value)]); else rows.push(["Joining", normCode(f.code.value)]);
    rows.push(["You", `${m.full_name} · ${m.email}`], ["Phone · Roll", `${m.phone} · ${m.roll_no.toUpperCase()}`], ["Department", `${m.department} · year ${m.year}`], ["GitHub", m.github]);
    dl.replaceChildren(...rows.map(([k, v]) => { const d = document.createElement("div"), a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
  }
  function updatePass() {
    const f = forms[S.path]; if (!f) { setPass(root, {}); return; }
    const m = readMember(f);
    if (S.path === "create") setPass(root, { team: clean(f.team_name.value), track: f.querySelector('input[name="track"]:checked')?.value, seats: [m.full_name, ""] });
    else { const code = normCode(f.code.value); setPass(root, { placeholder: "Joining a team…", code: code.length > 4 ? code : "", seats: [RX.code.test(code) ? "Your partner" : "", m.full_name], waiting: "—" }); }
  }
  // which fields belong to which step (for per-step validation)
  const stepOf = (kind, name) => name === "consent" ? 2 : name.startsWith("m_") ? 1 : 0;
  function collectErrors(f) {
    const kind = f.dataset.kind, errs = {}, e = f.elements, m = readMember(f);
    if (kind === "create") {
      const tn = clean(e.team_name.value), pt = clean(e.project_title.value), tk = f.querySelector('input[name="track"]:checked')?.value, ab = e.abstract.value.trim();
      if (tn.length < 2 || tn.length > 40) errs.team_name = "Team name must be 2–40 characters.";
      if (pt.length < 3) errs.project_title = "Give your idea a title (at least 3 characters).";
      if (!tk) errs.track = "Choose a track.";
      if (ab.length < LIMITS.abstract[0]) errs.abstract = `Your abstract is ${ab.length} characters; please write at least ${LIMITS.abstract[0]}.`;
      if (ab.length > LIMITS.abstract[1]) errs.abstract = `Your abstract is too long (max ${LIMITS.abstract[1]} characters).`;
    } else if (!RX.code.test(normCode(e.code.value))) errs.code = "Enter the team code, like HNS-7K3QXA.";
    validateMember(m, errs);
    if (!e.consent.checked) errs.consent = "Please tick the box to continue.";
    return errs;
  }
  const only = (errs, kind, step) => Object.fromEntries(Object.entries(errs).filter(([k]) => stepOf(kind, k) === step));

  // ---- events
  root.addEventListener("click", (e) => {
    const pth = e.target.closest("[data-path]"); if (pth) { select(pth.dataset.path, true, true); const f = forms[pth.dataset.path]; if (f) showStep(0, true); return; }
    const g = e.target.closest("[data-go]"); if (g) { e.preventDefault(); select(g.dataset.go, true, true); return; }
    if (e.target.closest("[data-back]")) { const f = forms[S.path]; if (f && S.step > 0) showStep(S.step - 1); else select(null, true, true); return; }
    const nx = e.target.closest("[data-next]");
    if (nx) { const f = forms[S.path]; const errs = only(collectErrors(f), f.dataset.kind, S.step); showErrors(f, errs); if (!Object.keys(errs).length) showStep(S.step + 1); }
  });
  root.addEventListener("input", (e) => { if (e.target.closest("#f-create,#f-join")) updatePass(); if (e.target.id === "c-abstract") $("#abs-count").textContent = e.target.value.length; });
  root.addEventListener("change", (e) => { if (e.target.closest("#f-create,#f-join")) updatePass(); });
  addEventListener("hashchange", () => { const h = location.hash.slice(1); if (h !== (S.path || "")) select(h || null, false); });

  // prefill from links: ?code=HNS-XXXXXX and ?track=Sky
  const q = new URLSearchParams(location.search);
  const fc = $("#f-join [name=code]"); if (fc && q.get("code")) fc.value = normCode(q.get("code")).slice(0, 12);
  const sc = $("#f-status [name=code]"); if (sc && q.get("code")) sc.value = normCode(q.get("code")).slice(0, 12);
  const tr = $('#f-create input[name="track"][value="' + CSS.escape(q.get("track") || "") + '"]'); if (tr) tr.checked = true;
  const h0 = location.hash.slice(1); select(h0 || (q.get("code") ? "join" : null), !!h0 && false);
  if (!h0 && q.get("code")) history.replaceState(null, "", location.pathname + location.search + "#join");

  if (forms.create) bindMemberForm(forms.create, "create");
  if (forms.join) bindMemberForm(forms.join, "join");
  const sf = $("#f-status"); if (sf) bindStatus(sf);

  // ---- submit
  function bindMemberForm(form, kind) {
    const t0 = Date.now(); let started = false, busy = false;
    form.addEventListener("focusin", () => { if (!started) { started = true; ev(kind === "create" ? "register_start" : "join_start"); } });
    form.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && S.step < 2) { e.preventDefault(); form.querySelector(`.stp[data-step="${S.step}"] [data-next]`)?.click(); } });
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); if (busy) return;
      if (S.step < 2) { form.querySelector(`.stp[data-step="${S.step}"] [data-next]`)?.click(); return; }
      const f = form.elements, errs = collectErrors(form), m = readMember(form);
      showErrors(form, errs);
      if (Object.keys(errs).length) { const first = Math.min(...Object.keys(errs).map((k) => stepOf(kind, k))); if (first < 2) { showStep(first, false); showErrors(form, only(errs, kind, first)); } setMsg(form, "Please fix the highlighted fields."); return; }
      if (f.website.value) { setMsg(form, "Thanks!", false); return; } // honeypot: pretend it worked
      busy = true; const btn = form.querySelector("button[type=submit]"); btn.disabled = true; setMsg(form, "Sending…", false);
      await sleep(Math.max(0, 2500 - (Date.now() - t0))); // too-fast submissions are bots; no visible error for humans
      const payload = { consent: true, member: m };
      if (kind === "create") Object.assign(payload, { team_name: clean(f.team_name.value), project_title: clean(f.project_title.value), track: form.querySelector('input[name="track"]:checked').value, abstract: f.abstract.value.trim() });
      else payload.code = normCode(f.code.value);
      const res = kind === "create" ? await createTeam(payload) : await joinTeam(payload);
      busy = false; btn.disabled = false;
      if (res.ok) { ev(kind === "create" ? "register_ok" : "join_ok"); return kind === "create" ? doneCreate(res, m) : doneJoin(res, m); }
      ev("register_fail", { kind, error: res.error });
      const fe = {};
      if (res.error === "invalid" && res.field) { const name = ["team_name", "project_title", "track", "abstract", "consent", "code"].includes(res.field) ? res.field : "m_" + res.field; fe[name] = `Please check your ${FIELD_LABEL[res.field] || "entry"}.`; }
      if (res.error === "team_name_taken") fe.team_name = MESSAGES.team_name_taken;
      if (res.error === "invalid_code") fe.code = MESSAGES.invalid_code;
      if (Object.keys(fe).length) { const step = Math.min(...Object.keys(fe).map((k) => stepOf(kind, k))); showStep(step, false); showErrors(form, fe); }
      setMsg(form, MESSAGES[res.error] || (res.error === "invalid" ? "Some fields were not accepted. Please check them." : MESSAGES.server));
      if (!Object.keys(fe).length) { form.querySelector(".form-msg").scrollIntoView({ block: "center", behavior: "smooth" }); }
    });
  }
  function showDone(html, passState) {
    for (const el of Object.values(sections)) el.hidden = true; sections.done.hidden = false; sections.done.innerHTML = html; stepsEl.hidden = true;
    setPass(root, passState); const h = sections.done.querySelector("h2"); h?.setAttribute("tabindex", "-1"); h?.focus({ preventScroll: true }); root.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function doneCreate(res, m) {
    const joinUrl = `${CONFIG.siteUrl}register/?code=${encodeURIComponent(res.code)}#join`;
    const wa = "https://wa.me/?text=" + encodeURIComponent(`Join my HACKnSKY team "${res.team_name}"! Open ${joinUrl} (team code ${res.code}) and fill in your details. Teams are exactly two students.`);
    showDone(`<p class="eyebrow ok">Team created · 1 of 2 seats booked</p><h2>Thanks, ${esc(m.full_name.split(" ")[0])}.</h2>
      <div class="callout"><h3>One more step: send this code to your partner</h3><p>Your team is not complete until your partner joins with the code on your pass and enters their own details. <b>Save this code (take a screenshot):</b> you need it to check your status. We cannot email it yet.</p>
      <div class="actions"><button class="btn" type="button" data-act="copy">Copy code</button><button class="btn ghost" type="button" data-act="link">Copy join link</button><a class="btn ghost" href="${esc(wa)}" target="_blank" rel="noopener">Send on WhatsApp</a><button class="btn ghost" type="button" data-act="ics">Add dates to calendar</button></div><p class="fine" id="copy-note" role="status"></p></div>`,
      { team: res.team_name, track: forms.create.querySelector('input[name="track"]:checked')?.value, code: res.code, seats: [m.full_name, ""], stamp: "reserved" });
    wireDone(sections.done, res.code, joinUrl);
  }
  function doneJoin(res, m) {
    showDone(`<p class="eyebrow ok">Team complete · 2 of 2 seats filled</p><h2>You are registered, ${esc(m.full_name.split(" ")[0])}.</h2>
      <div class="callout"><h3>Your team is complete</h3><p>You and ${esc(res.lead || "your partner")} are both registered. Use the team code and either of your emails on “Check status” to follow your application. We will contact you by email about next steps.</p>
      <div class="actions"><button class="btn" type="button" data-act="ics">Add dates to calendar</button><a class="btn ghost" href="../schedule/">See the schedule</a><a class="btn ghost" href="../faq/">Read the FAQ</a></div></div>`,
      { team: res.team_name, code: res.code, seats: [res.lead || "Team lead", m.full_name], stamp: "boarded" });
    wireDone(sections.done, res.code);
  }

  // ---- status lookup
  function bindStatus(form) {
    let busy = false;
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); if (busy) return;
      const code = normCode(form.elements.code.value), email = clean(form.elements.email.value).toLowerCase(), errs = {};
      if (!RX.code.test(code)) errs.code = "Enter the team code, like HNS-7K3QXA.";
      if (!RX.email.test(email)) errs.email = "Enter a valid email address.";
      showErrors(form, errs); if (Object.keys(errs).length) return;
      busy = true; const btn = form.querySelector("button[type=submit]"); btn.disabled = true; setMsg(form, "Checking…", false);
      const res = await teamStatus(code, email); busy = false; btn.disabled = false;
      const out = form.querySelector("#status-out"); out.replaceChildren();
      if (!res.ok) { setPass(root, {}); setMsg(form, res.error === "not_found" ? "We could not match that code and email. Check both, and use the email you registered with." : MESSAGES[res.error] || MESSAGES.server); return; }
      setMsg(form, "");
      const [label, text] = STATUS[res.status] || [res.status, ""], cur = STEPS.indexOf(STEP_OF[res.status] || res.status), both = res.seats_filled >= 2;
      out.innerHTML = `<div class="status-card"><p class="eyebrow">Team</p><h3>${esc(res.team_name)}</h3><p class="proj">${esc(res.project_title)} · ${esc(res.track)} track · ${res.seats_filled} of 2 seats filled</p>
        <p class="status-label"><span class="pill ${["not_selected", "withdrawn"].includes(res.status) ? "pill-closed" : res.status === "incomplete" ? "pill-soon" : "pill-open"}">${esc(label)}</span></p><p>${esc(text)}</p>
        ${cur >= 0 ? `<ol class="stepper">${STEPS.map((s, i) => `<li class="${i < cur ? "done" : i === cur ? "now" : ""}"${i === cur ? ' aria-current="step"' : ""}>${esc(STATUS[s][0])}</li>`).join("")}</ol>` : ""}</div>`;
      setPass(root, { team: res.team_name, track: res.track, code, seats: [res.seats_filled >= 1 ? "Seat filled" : "", both ? "Seat filled" : ""], stamp: ["withdrawn", "not_selected"].includes(res.status) ? null : both ? "boarded" : "reserved" });
    });
  }
}
