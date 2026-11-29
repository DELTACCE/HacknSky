// The registration hub on /register/: create a team, join with a code, check status, or go to Unstop.
// All user-provided text is inserted with textContent / escaped, never as raw HTML.
import { CONFIG, TRACKS } from "./config.js";
import { getSettings, createTeam, joinTeam, teamStatus } from "./api.js";
import { downloadIcs } from "./calendar.js";
import { track as ev } from "./telemetry.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TABS = [["create", "Create a team", "Christ College"], ["join", "Join a team", "I have a code"], ["external", "Other colleges", "Unstop"], ["status", "Check status", "Registered already"]];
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

const createForm = () => `<form class="hform" id="f-create" novalidate>
  <div class="step-h"><span class="seat-badge">Cabin</span><div><h3>Your team</h3><p>One person creates the team. Your partner joins afterwards with a code.</p></div></div>
  <div class="grid2">
    ${field("team_name", "Team name", { f: "c", max: 40, hint: "2–40 characters. Must be unique." })}
    ${field("project_title", "Project idea title", { f: "c", max: 100 })}
    <fieldset class="f wide trackset"><legend>Track</legend><div class="chips" role="radiogroup" aria-describedby="c-track-e">${TRACKS.map((t) => `<label class="chip" style="--c:${t.col}"><input type="radio" name="track" value="${esc(t.k)}"><span><i></i><b>${esc(t.k)}</b><small>${esc(t.tag)}</small></span></label>`).join("")}</div><p class="err" id="c-track-e" data-for="track" role="alert"></p></fieldset>
    <div class="f wide"><label for="c-abstract">Idea abstract</label><textarea id="c-abstract" name="abstract" rows="7" required aria-describedby="c-abstract-h c-abstract-e" maxlength="2500"></textarea>
      <p class="hint" id="c-abstract-h"><span id="abs-count">0</span> / 2500 characters (at least 200). Cover the problem, your solution, expected impact and your technical approach. The final problem statement is released on 20 January; this idea is only for shortlisting.</p><p class="err" id="c-abstract-e" data-for="abstract" role="alert"></p></div>
  </div>
  <div class="step-h"><span class="seat-badge">Seat 1</span><div><h3>You</h3><p>Engineering student at Christ College of Engineering, Irinjalakuda.</p></div></div>
  <div class="grid2">${memberFields("c")}</div>
  ${honeypot}
  <div class="grid2">${consent("c")}</div>
  <p class="fine">Registration is free. Shortlisted teams will later be asked for a small refundable deposit: <b>do not pay anyone now</b>. Registration does not guarantee selection.</p>
  <div class="actions"><button class="btn btn-lg" type="submit">Create team and get code <span aria-hidden="true">→</span></button></div>
  <div class="form-msg" role="status" aria-live="polite"></div></form>`;

const joinForm = () => `<form class="hform" id="f-join" novalidate>
  <div class="step-h"><span class="seat-badge">Code</span><div><h3>Your partner’s team code</h3><p>Ask your partner for the code they got after creating the team. It looks like <code>HNS-7K3QXA</code>.</p></div></div>
  <div class="grid2">${field("code", "Team code", { f: "j", max: 12, ph: "HNS-XXXXXX", extra: 'style="text-transform:uppercase;letter-spacing:.12em;font-family:ui-monospace,monospace"' })}</div>
  <div class="step-h"><span class="seat-badge">Seat 2</span><div><h3>You</h3><p>Engineering student at the same college as your partner (Christ College of Engineering).</p></div></div>
  <div class="grid2">${memberFields("j")}</div>
  ${honeypot}
  <div class="grid2">${consent("j")}</div>
  <div class="actions"><button class="btn btn-lg" type="submit">Join team <span aria-hidden="true">→</span></button></div>
  <div class="form-msg" role="status" aria-live="polite"></div></form>`;

const statusForm = () => `<form class="hform" id="f-status" novalidate>
  <div class="step-h"><span class="seat-badge">Lookup</span><div><h3>Check your team’s status</h3><p>Enter your team code and the email of either team member.</p></div></div>
  <div class="grid2">${field("code", "Team code", { f: "s", max: 12, ph: "HNS-XXXXXX", extra: 'style="text-transform:uppercase;letter-spacing:.12em;font-family:ui-monospace,monospace"' })}${field("email", "Email", { f: "s", type: "email", mode: "email", ac: "email", max: 254 })}</div>
  <div class="actions"><button class="btn btn-lg" type="submit">Check status</button></div>
  <div class="form-msg" role="status" aria-live="polite"></div><div id="status-out"></div></form>`;

const notice = (title, text) => `<div class="notice"><h3>${esc(title)}</h3><p>${text}</p></div>`;

// ---- the boarding pass -------------------------------------------------------------
const CABLE = '<svg viewBox="0 0 120 40" aria-hidden="true"><path d="M2 6 118 30" stroke="currentColor" stroke-width="1.5" fill="none"/><g transform="translate(52 14)"><path d="M10 0v8" stroke="currentColor" stroke-width="1.5"/><rect x="0" y="8" width="20" height="13" rx="3" fill="currentColor"/><rect x="3" y="11" width="6" height="5" rx="1" fill="#0b3b30"/><rect x="11" y="11" width="6" height="5" rx="1" fill="#0b3b30"/></g></svg>';
function pass({ team, code, seats, heading }) {
  return `<article class="pass" aria-label="Boarding pass for team ${esc(team)}">
    <div class="pass-main"><p class="eyebrow">${esc(heading || "Boarding pass")} · HACKnSKY · DATARA ’27</p>
      <h3 class="pass-team">${esc(team)}</h3>
      <div class="route"><span><b>RIVEREDGE</b><small>Athirapilly · 22 Jan</small></span>${CABLE}<span><b>SKY STORM</b><small>Chalakudy · 23 Jan</small></span></div></div>
    <div class="pass-stub"><p class="eyebrow">Cabin code</p><p class="code" id="pass-code">${esc(code)}</p>
      <ul class="seats">${seats.map((s, i) => `<li class="${s ? "on" : ""}"><span>Seat ${i + 1}</span><b>${s ? esc(s) : "Waiting…"}</b></li>`).join("")}</ul></div></article>`;
}

// ---- main ---------------------------------------------------------------------------
export async function mountHub(root) {
  root.removeAttribute("data-full");
  root.classList.add("hub");
  root.innerHTML = `<div class="hub-status" id="hub-status" aria-live="polite"><span class="pill pill-wait">Checking registration…</span></div>
    <div class="tabs" role="tablist" aria-label="Registration options">${TABS.map(([id, t, s]) => `<button class="tab" role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="false" tabindex="-1" data-tab="${id}"><b>${t}</b><small>${s}</small></button>`).join("")}</div>
    ${TABS.map(([id]) => `<section class="panel-x" role="tabpanel" id="panel-${id}" aria-labelledby="tab-${id}" hidden></section>`).join("")}`;
  const $ = (s, r = root) => r.querySelector(s);
  const settings = await getSettings();
  const state = settings.state;

  // status pill + announcement
  const hs = $("#hub-status");
  const pill = state === "open" ? `<span class="pill pill-open">Registrations open</span>${settings.closes_at ? `<span class="pill-note">Christ College registration closes ${esc(fmt(settings.closes_at))}</span>` : ""}`
    : state === "soon" ? `<span class="pill pill-soon">Opens ${esc(settings.opens_at ? fmt(settings.opens_at) : CONFIG.registration.opensLabel)}</span>`
    : state === "closed" ? `<span class="pill pill-closed">Christ College registration closed</span>`
    : state === "offline" ? `<span class="pill pill-closed">Status unavailable</span><span class="pill-note">We could not reach the registration service. Refresh in a moment.</span>`
    : `<span class="pill pill-soon">Opens ${esc(CONFIG.registration.opensLabel)}</span>`;
  hs.innerHTML = pill + (settings.announcement ? `<p class="announce">${esc(settings.announcement)}</p>` : "");

  const soonMsg = notice("Registrations open " + (settings.opens_at ? fmt(settings.opens_at) : CONFIG.registration.opensLabel), `The team form unlocks on launch day. In the meantime read the <a href="../guide/">participant guide</a> and <a href="../faq/">FAQ</a>, and find your partner: teams are exactly two engineering students from the same college.`);
  const closedMsg = notice("Christ College registration is closed", `The internal registration window has ended. If your partner already created a team you may still be able to join it from the <a href="#join" data-go="join">Join a team</a> tab. Questions? Write to <a href="mailto:${esc(CONFIG.contactEmail)}">${esc(CONFIG.contactEmail)}</a>.`);
  const offlineMsg = notice("We could not reach the registration service", `Please refresh the page. If this keeps happening, email <a href="mailto:${esc(CONFIG.contactEmail)}">${esc(CONFIG.contactEmail)}</a>.`);
  const gate = (form, joining) => state === "open" ? form : state === "closed" ? (joining ? form : closedMsg) : state === "offline" ? offlineMsg : soonMsg;

  $("#panel-create").innerHTML = `<h2>Create your team</h2>` + gate(createForm());
  $("#panel-join").innerHTML = `<h2>Join your partner’s team</h2>` + gate(joinForm(), true);
  $("#panel-external").innerHTML = `<h2>Students from other colleges</h2><div class="notice"><h3>Apply through Unstop</h3><p>External teams (two students from the same college) apply on Unstop. Fifteen teams are selected through application screening. Registration closes 10 January 2027.</p>
    ${CONFIG.externalUrl ? `<p><a class="btn btn-lg" href="${esc(CONFIG.externalUrl)}" target="_blank" rel="noopener">Apply on Unstop <span aria-hidden="true">↗</span></a></p>` : `<p><span class="btn btn-lg is-disabled" aria-disabled="true">Unstop link coming soon</span></p><p class="fine">The link is published when external registrations open on 14 December 2026.</p>`}</div>
    <p class="fine">Christ College of Engineering students: use the “Create a team” tab instead; you do not need Unstop.</p>`;
  $("#panel-status").innerHTML = `<h2>Check your status</h2>` + (state === "unconfigured" || state === "soon" ? notice("Nothing to check yet", "Status lookup works once registrations open.") : statusForm());

  // ---- tabs (hash-synced, arrow-key navigable)
  const tabs = [...root.querySelectorAll(".tab")], panels = [...root.querySelectorAll(".panel-x")];
  function select(id, focus = false, push = true) {
    if (!TABS.some(([t]) => t === id)) id = "create";
    tabs.forEach((t) => { const on = t.dataset.tab === id; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    panels.forEach((p) => { p.hidden = p.id !== "panel-" + id; });
    if (push && location.hash !== "#" + id) history.replaceState(null, "", "#" + id);
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(t.dataset.tab));
    t.addEventListener("keydown", (e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length].dataset.tab, true); } if (e.key === "Home") { e.preventDefault(); select(tabs[0].dataset.tab, true); } if (e.key === "End") { e.preventDefault(); select(tabs.at(-1).dataset.tab, true); } });
  });
  root.addEventListener("click", (e) => { const g = e.target.closest("[data-go]"); if (g) { e.preventDefault(); select(g.dataset.go); } });
  addEventListener("hashchange", () => select(location.hash.slice(1), false, false));
  const q = new URLSearchParams(location.search);
  select(location.hash.slice(1) || (q.get("code") ? "join" : "create"), false, !!location.hash);

  // prefill from links: ?code=HNS-XXXXXX and ?track=Sky
  const fc = $("#f-join [name=code]"); if (fc && q.get("code")) fc.value = normCode(q.get("code")).slice(0, 12);
  const sc = $("#f-status [name=code]"); if (sc && q.get("code")) sc.value = normCode(q.get("code")).slice(0, 12);
  const tr = $('#f-create input[name="track"][value="' + CSS.escape(q.get("track") || "") + '"]'); if (tr) tr.checked = true;

  const createF = $("#f-create"), joinF = $("#f-join"), statusF = $("#f-status");
  if (createF) bindMemberForm(createF, "create", $("#panel-create"));
  if (joinF) bindMemberForm(joinF, "join", $("#panel-join"));
  if (statusF) bindStatus(statusF);
  const ab = $("#c-abstract"); if (ab) ab.addEventListener("input", () => { $("#abs-count").textContent = ab.value.length; });
}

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

function bindMemberForm(form, kind, panel) {
  const t0 = Date.now(); let started = false, busy = false;
  form.addEventListener("focusin", () => { if (!started) { started = true; ev(kind === "create" ? "register_start" : "join_start"); } });
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); if (busy) return;
    const errs = {}, f = form.elements, m = readMember(form);
    if (kind === "create") {
      const tn = clean(f.team_name.value), pt = clean(f.project_title.value), tk = form.querySelector('input[name="track"]:checked')?.value, ab = f.abstract.value.trim();
      if (tn.length < 2 || tn.length > 40) errs.team_name = "Team name must be 2–40 characters.";
      if (pt.length < 3) errs.project_title = "Give your idea a title (at least 3 characters).";
      if (!tk) errs.track = "Choose a track.";
      if (ab.length < LIMITS.abstract[0]) errs.abstract = `Your abstract is ${ab.length} characters; please write at least ${LIMITS.abstract[0]}.`;
      if (ab.length > LIMITS.abstract[1]) errs.abstract = `Your abstract is too long (max ${LIMITS.abstract[1]} characters).`;
    } else {
      const code = normCode(f.code.value);
      if (!RX.code.test(code)) errs.code = "Enter the team code, like HNS-7K3QXA.";
    }
    validateMember(m, errs);
    if (!f.consent.checked) errs.consent = "Please tick the box to continue.";
    showErrors(form, errs);
    if (Object.keys(errs).length) { setMsg(form, "Please fix the highlighted fields."); return; }
    if (f.website.value) { setMsg(form, "Thanks!", false); return; } // honeypot: pretend it worked
    busy = true; const btn = form.querySelector("button[type=submit]"); btn.disabled = true; setMsg(form, "Sending…", false);
    await sleep(Math.max(0, 2500 - (Date.now() - t0))); // too-fast submissions are bots; no visible error for humans
    const payload = { consent: true, member: m };
    let res;
    if (kind === "create") Object.assign(payload, { team_name: clean(f.team_name.value), project_title: clean(f.project_title.value), track: form.querySelector('input[name="track"]:checked').value, abstract: f.abstract.value.trim() });
    else payload.code = normCode(f.code.value);
    res = kind === "create" ? await createTeam(payload) : await joinTeam(payload);
    busy = false; btn.disabled = false;
    if (res.ok) { ev(kind === "create" ? "register_ok" : "join_ok"); return kind === "create" ? doneCreate(panel, res, m) : doneJoin(panel, res, m); }
    ev("register_fail", { kind, error: res.error });
    const fe = {};
    if (res.error === "invalid" && res.field) { const name = ["team_name", "project_title", "track", "abstract", "consent", "code"].includes(res.field) ? res.field : "m_" + res.field; fe[name] = `Please check your ${FIELD_LABEL[res.field] || "entry"}.`; showErrors(form, fe); }
    if (res.error === "team_name_taken") showErrors(form, { team_name: MESSAGES.team_name_taken });
    if (res.error === "invalid_code") showErrors(form, { code: MESSAGES.invalid_code });
    setMsg(form, MESSAGES[res.error] || (res.error === "invalid" ? "Some fields were not accepted. Please check them." : MESSAGES.server));
  });
}

function doneCreate(panel, res, m) {
  const joinUrl = `${CONFIG.siteUrl}register/?code=${encodeURIComponent(res.code)}#join`;
  const wa = "https://wa.me/?text=" + encodeURIComponent(`Join my HACKnSKY team "${res.team_name}"! Open ${joinUrl} (team code ${res.code}) and fill in your details. Teams are exactly two students.`);
  panel.innerHTML = `<div class="done"><p class="eyebrow ok">Team created</p><h2>Your cabin is ready, ${esc(m.full_name.split(" ")[0])}.</h2>
    ${pass({ team: res.team_name, code: res.code, seats: [m.full_name, null] })}
    <div class="callout"><h3>One more step: send this code to your partner</h3><p>Your team is not complete until your partner joins with the code above and enters their own details. <b>Save this code (take a screenshot):</b> you need it to check your status. We cannot email it yet.</p>
      <div class="actions"><button class="btn" data-act="copy">Copy code</button><button class="btn btn-ghost" data-act="link">Copy join link</button><a class="btn btn-ghost" href="${esc(wa)}" target="_blank" rel="noopener">Send on WhatsApp</a><button class="btn btn-ghost" data-act="ics">Add dates to calendar</button></div><p class="fine" id="copy-note" role="status"></p></div></div>`;
  wireDone(panel, res.code, joinUrl); panel.querySelector("h2")?.setAttribute("tabindex", "-1"); panel.querySelector("h2")?.focus(); panel.scrollIntoView({ behavior: "smooth", block: "start" });
}
function doneJoin(panel, res, m) {
  panel.innerHTML = `<div class="done"><p class="eyebrow ok">You are in</p><h2>Welcome aboard, ${esc(m.full_name.split(" ")[0])}.</h2>
    ${pass({ team: res.team_name, code: res.code, seats: [res.lead || "Team lead", m.full_name], heading: "Boarding pass" })}
    <div class="callout"><h3>Your team is complete</h3><p>You and ${esc(res.lead || "your partner")} are both registered. Use the team code and either of your emails on the “Check status” tab to follow your application. We will contact you by email about next steps.</p>
      <div class="actions"><button class="btn" data-act="ics">Add dates to calendar</button><a class="btn btn-ghost" href="../schedule/">See the schedule</a><a class="btn btn-ghost" href="../faq/">Read the FAQ</a></div></div></div>`;
  wireDone(panel, res.code); panel.querySelector("h2")?.setAttribute("tabindex", "-1"); panel.querySelector("h2")?.focus(); panel.scrollIntoView({ behavior: "smooth", block: "start" });
}
function wireDone(panel, code, joinUrl) {
  const note = panel.querySelector("#copy-note"), say = (t) => { if (note) note.textContent = t; };
  const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); say(ok); } catch { say("Copy failed. Select the code on the pass and copy it manually."); } };
  panel.querySelector('[data-act="copy"]')?.addEventListener("click", () => copy(code, "Code copied."));
  panel.querySelector('[data-act="link"]')?.addEventListener("click", () => copy(joinUrl, "Join link copied."));
  panel.querySelector('[data-act="ics"]')?.addEventListener("click", () => { downloadIcs(); ev("add_to_calendar"); });
}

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
    if (!res.ok) { setMsg(form, res.error === "not_found" ? "We could not match that code and email. Check both, and use the email you registered with." : MESSAGES[res.error] || MESSAGES.server); return; }
    setMsg(form, "");
    const [label, text] = STATUS[res.status] || [res.status, ""], cur = STEPS.indexOf(STEP_OF[res.status] || res.status);
    out.innerHTML = `<div class="status-card"><p class="eyebrow">Team</p><h3>${esc(res.team_name)}</h3><p class="proj">${esc(res.project_title)} · ${esc(res.track)} track · ${res.seats_filled} of 2 seats filled</p>
      <p class="status-label"><span class="pill ${["not_selected", "withdrawn"].includes(res.status) ? "pill-closed" : res.status === "incomplete" ? "pill-soon" : "pill-open"}">${esc(label)}</span></p><p>${esc(text)}</p>
      ${cur >= 0 ? `<ol class="stepper">${STEPS.map((s, i) => `<li class="${i < cur ? "done" : i === cur ? "now" : ""}"${i === cur ? ' aria-current="step"' : ""}>${esc(STATUS[s][0])}</li>`).join("")}</ol>` : ""}</div>`;
  });
}
