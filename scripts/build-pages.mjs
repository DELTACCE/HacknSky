// Generates the static info pages from data/event.json. Run: node scripts/build-pages.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const repo = join(dirname(fileURLToPath(import.meta.url)), ".."), root = join(repo, "src"); // generated pages go to src/ so Vite bundles them
const E = JSON.parse(readFileSync(join(repo, "data/event.json"), "utf8"));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const draft = (t = "Draft") => `<span class="badge">${t}</span>`;
const NAV = [["guide", "Participant guide"], ["schedule", "Schedule"], ["faq", "FAQ"]];
const identity = `The flagship hackathon of ${E.organiser} at Christ College of Engineering, Irinjalakuda.`;
// No RiverEdge logo asset has been supplied yet: a text mark stands in until the official file is added to /public/assets.
const partnerMarks = `<span class="partner-text">RiverEdge Resort<small>Venue partner</small></span><img src="/assets/sky-storm.webp" width="478" height="240" loading="lazy" alt="Sky Storm Cable Car">`;
const venueLine = E.venues.map((v) => v.name).join(" and ");

const F = E.format, C = E.contact;
const PAGES = {
  guide: { title: "Participant guide", lead: `A two-day student hackathon: build overnight at RiverEdge Resort, rise to the cable-car finale at Sky Storm. ${E.dates.label}.`, body: () => `
    <h2>Can I enter?</h2><p>Engineering students can take part. Each team has exactly <b>${F.teamSize} students from the same college</b>. Teams mixing colleges are not allowed. See the <a href="../rules/">rules</a>.</p>
    <h2>How do I register?</h2>
    <div class="cards"><div class="card"><h3>Christ College students</h3><p>Register on this website. One of you creates a team and gets a code; your partner joins with it. Registration opens ${esc(E.registration.opens)} and closes ${esc(E.registration.internalCloses)}.</p></div>
    <div class="card"><h3>Other colleges</h3><p>Apply through Unstop. Registration closes ${esc(E.registration.externalCloses)}.</p></div></div>
    <p><a class="btn" href="../register/">Go to registration</a></p>
    <h2>What does it cost?</h2><p>Registration is free. Shortlisted teams pay a small refundable deposit to confirm their place; the amount and terms will be announced. ${draft("To be announced")}</p>
    <h2>How does selection work?</h2><p>${F.teams} teams take part: ${F.internalTeams} from Christ College (after an internal qualifier among ${F.internalShortlist} shortlisted teams) and ${F.externalTeams} from other colleges. After the overnight build and two checkpoints, ${F.finalists} teams advance to the final phase. Registration does not guarantee selection.</p>
    <h2>What is provided?</h2><p>Food and accommodation for all participants, a registration kit and goodies, and a participation certificate. Teams arrange their own travel; the organisers transfer the ${F.finalists} finalists from RiverEdge to Sky Storm.</p>
    <h2>What happens on the day?</h2><p>Read the <a href="../schedule/">schedule</a> and <a href="../venue/">venue notes</a>. The problem statement is released on 20 January 2027. AI tools are allowed, as long as you can explain your solution to the jury.</p>
    <h2>Still have questions?</h2><p>The <a href="../faq/">FAQ</a> covers most things, or <a href="../contact/">contact the organisers</a>.</p>` },
  schedule: { title: "Schedule", toon: "schedule", lead: `${E.dates.label} · ${esc(venueLine)}`, body: () => scheduleBody() },
  prizes: { title: "Prizes", lead: `${esc(F.prizePool)} prize pool`, body: () =>
    `<div class="cards">${E.prizes.map((p) => `<div class="card"><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></div>`).join("")}</div>` +
    `<h2>How teams are judged ${draft("To be announced")}</h2><p>Final presentations and jury evaluation decide the winners. Detailed scoring and presentation requirements will be announced soon.</p>` },
  rules: { title: "Rules", lead: `${draft("More to be announced")} Detailed guidelines will be published before the event.`, body: () =>
    E.rules.map((r) => `<h2>${esc(r.h)}</h2><ul>${r.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`).join("") + `<p>See also the <a href="../code-of-conduct/">code of conduct</a>.</p>` },
  faq: { title: "FAQ", lead: "What student teams need to know about registration, selection, travel and the overnight build.", body: () =>
    E.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("") },
  venue: { title: "Venues", lead: `${esc(venueLine)}`, body: () =>
    `<div class="cards">${E.venues.map((v) => `<div class="card"><p class="kicker">${esc(v.day)} · ${esc(v.role)}</p><h3>${esc(v.name)}</h3><p>${esc(v.text)}</p></div>`).join("")}</div>` +
    `<h2>Getting there</h2><ul>${E.venue_notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` },
  team: { title: "Team", lead: "Organisers, faculty, judges and mentors", body: () =>
    `<p>${esc(E.organiser)} organises HACKnSKY. ${esc(E.institution)}.</p>` + (Object.values(E.people).some((group) => group.length) ? Object.entries(E.people).filter(([, group]) => group.length).map(([k, group]) => `<h2>${esc(k[0].toUpperCase() + k.slice(1))}</h2><div class="cards">${group.map((p) => `<div class="card"><h3>${esc(p.name)}</h3><p>${esc(p.role || "")}</p></div>`).join("")}</div>`).join("") : `<p class="tbc">Faculty, judges, mentors and speakers will be announced soon.</p>`) },
  sponsors: { title: "Partners and sponsors", lead: "The destinations behind HACKnSKY.", body: () =>
    `<div class="destination-partner"><div class="partner-marks">${partnerMarks}</div><h2>Official partners</h2><p><b>RiverEdge Resort, Athirapilly</b> is our Official Venue Partner: home of the overnight build. <b>Sky Storm, Chalakudy</b> is our Official Adventure Partner: home of the cable-car final phase.</p></div>` +
    `<h2>Partner with HACKnSKY</h2><p>HACKnSKY welcomes organisations interested in student innovation, technology, mentoring, knowledge sharing, hospitality, participant support and brand collaborations. Potential benefits include approved digital and on-ground visibility, engagement with student teams, product demonstrations and association with the destination experience. Specific deliverables are agreed individually.</p><p>For partnership enquiries, see the <a href="../contact/">organiser contact page</a>.</p>` },
  contact: { title: "Contact", lead: "Reach the organisers", body: () =>
    `<div class="card"><h3>${esc(C.name)}</h3><p>${esc(C.role)}</p><p>Email: <a href="mailto:${esc(C.email)}">${esc(C.email)}</a><br>Phone: <a href="tel:${esc(C.phone.replace(/\s/g, ""))}">${esc(C.phone)}</a><br>Association: <a href="${esc(C.website)}" rel="noopener">${esc(C.website.replace("https://", ""))}</a></p></div>` +
    `<p>Questions about travel, arrival or logistics? Write to us any time. The <a href="../faq/">FAQ</a> may already have your answer.</p>` },
  register: { title: "Register", toon: "register", lead: "Christ College students register here. Other colleges apply through Unstop.", body: () => registerBody() },
  privacy: { title: "Privacy notice", lead: `${draft("Pending institutional review")}`, body: () => `
    <h2>What we collect</h2><p>Only what the registration form asks for. For each of the two team members: name, email, phone, department, year, college roll number, GitHub profile, optional LinkedIn profile. For the team: team name, project title, track, abstract and the time you agreed to these terms.</p>
    <h2>Why</h2><p>To run selection, contact you about the event, arrange travel and safety, and tell you about changes.</p>
    <h2>Where it is stored and who sees it</h2><p>Registrations are stored in a managed database (Supabase) protected by access rules; the public website can only submit a registration or look up your own team’s status with its code and one member’s email. Only the organising team and the institution’s staff who help run the event can view entries, and organiser access is logged. We do not sell data and do not publish phone numbers or email addresses.</p>
    <h2>Analytics</h2><p>If enabled, we count page views and performance without cookies. We respect Do Not Track and Global Privacy Control.</p>
    <h2>Your rights</h2><p>You can ask to see, correct or delete your data through the <a href="../contact/">contact page</a>.</p>
    <h2>Retention</h2><p>Registration data is deleted after the event unless you agree to hear about future editions.</p>` },
  terms: { title: "Terms of participation", lead: `${draft("Pending institutional review")}`, body: () => `<p>By registering you agree to the <a href="../rules/">rules</a>, the <a href="../code-of-conduct/">code of conduct</a> and the <a href="../privacy/">privacy notice</a>. You confirm the details you submit are true, that you and your partner are engineering students of the same college, and that your partner has agreed to join your team. Participation is subject to selection and to safety rules at the venues. Programme details may change; the organisers will announce changes.</p>` },
  "code-of-conduct": { title: "Code of conduct", lead: `${draft()} Participant conduct and safety`, body: () => `<p>HACKnSKY is for everyone to build and learn safely.</p><ul><li>Be respectful. No harassment, discrimination or intimidation.</li><li>Credit other people’s work and respect the rules.</li><li>Look after the place: leave no litter and stay clear of restricted areas.</li><li>Follow staff instructions, especially around water and heights, and on the cable car.</li><li>Report concerns to any organiser. Anyone breaking the code may be asked to leave.</li></ul>` },
  past: { title: "Past editions", lead: "The inaugural edition", body: () => `<p>HACKnSKY is new: ${esc(E.dates.label)} is its first edition. See the <a href="../schedule/">schedule</a> for what is planned.</p>` },
};

const footer = (depth) => `<footer class="event-footer"><div class="footer-inner"><div><img class="footer-event" src="/assets/hacknsky-lockup.webp" width="950" height="417" alt="HACKnSKY" loading="lazy"><p>${esc(identity)}</p></div><div><span>Part of the fest</span><img class="footer-fest" src="/assets/datara-27-lockup.webp" width="1156" height="369" alt="DATARA ’27" loading="lazy"></div><div class="footer-partners"><span>In official collaboration with</span><a class="partner-marks" href="${depth}sponsors/" aria-label="Meet our destination partner">${partnerMarks}</a></div><div class="footer-links"><a href="${depth}privacy/">Privacy</a><a href="${depth}terms/">Terms</a><a href="${depth}code-of-conduct/">Code of conduct</a><a href="${depth}past/">Past editions</a></div></div></footer>`;


// ---- the two "toon" pages: /schedule/ (3D cable-car ride) and /register/ (two-seat wizard) -----------------------------
const plain = (arr) => arr.map((d) => `<h2>${esc(d.day)}</h2><ol class="tl">${d.items.map((i) => `<li><time>${esc(i.time)}</time><span>${esc(i.what)}</span></li>`).join("")}</ol>`).join("");
function rideData() {
  const rideMs = E.milestones.filter((m) => m.ride !== false), strip = (w) => w.replace(/ 20\d\d$/, "");
  const skyRoad = (i, n) => (i < Math.ceil(n * .6) ? "morning" : "golden"), sky1 = ["golden", "dusk", "night", "night"], sky2 = ["dawn", "dawn", "day", "day", "day", "day", "golden", "golden"];
  const chapters = [{ chip: "Road to the sprint", sign: [`${strip(rideMs[0].when)} – ${rideMs.at(-1).when.replace(/ 20\d\d$/, "")}`, "Road to the sprint"], text: "Everything before the sprint: registrations, shortlists and the challenge drop.",
    items: rideMs.map((m, i) => ({ when: m.when.replace(/ 20\d\d$/, ""), title: m.title, text: m.text || "", tba: !!m.tba, sky: skyRoad(i, rideMs.length) })) }];
  E.schedule.forEach((d, di) => { const parts = d.day.split(" · "), venue = (E.venues[di]?.name || parts[2] || "").split(",")[0], short = venue.replace(/ Resort$/, "");
    chapters.push({ chip: `${parts[0]} · ${short}`, sign: [parts[1], `${parts[0]} · ${venue}`], text: E.venues[di]?.text || "",
      items: d.items.map((it, i) => ({ when: it.time.replace(/ \(planned\)$/, ""), title: it.title || it.what, text: it.title ? it.what.replace(new RegExp("^" + it.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ":\\s*", "i"), "").replace(/^./, (c) => c.toUpperCase()) : "", tba: !!it.tba, place: E.venues[di]?.name, sky: (di === 0 ? sky1 : sky2)[Math.min(i, (di === 0 ? sky1 : sky2).length - 1)] })) }); });
  return { chapters };
}
const jsonScript = (id, obj) => `<script type="application/json" id="${id}">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;
function scheduleBody() {
  return `<section id="sched3d" class="sched3d" aria-label="Interactive schedule: ride the cable car through the timeline" hidden>
  <div id="stage"><div id="sky"><div id="stars"></div><div id="sun"></div><div id="moon"></div><img class="bird" style="top:16%" src="/assets/brand/bird.webp" alt=""><img class="bird b2" style="top:27%" src="/assets/brand/bird.webp" alt=""></div><div id="rig"></div></div>
  <div class="hud"><p class="hint" id="hint">Drag, scroll or press ← → to ride the cable car</p>
    <div class="ctrl"><div class="row1"><div class="chips" id="chips" role="group" aria-label="Jump to"></div><button class="btn ghost sm" id="calBtn" type="button">＋ Calendar</button><button class="btn ghost sm" id="shareBtn" type="button">Share</button><button class="btn ghost sm" id="listBtn" type="button">☰ List</button></div>
      <div class="scrub"><button class="nav" id="prev" type="button" aria-label="Previous stop">←</button><div class="rail"><input id="range" type="range" min="0" max="1" step="0.001" value="0" aria-label="Timeline position"><div class="ticks" id="ticks"></div></div><button class="nav" id="next" type="button" aria-label="Next stop">→</button></div>
      <div class="readout" id="readout"></div></div></div>
  <p class="sr" id="live" aria-live="polite"></p></section>
<button class="btn ghost sm" id="flip" type="button" hidden>◇ Back to the ride</button>
<div class="sl" id="sched-list"><h1 class="outl">Schedule</h1><p class="lead">${E.dates.label} · ${esc(venueLine)}</p><p class="tbc">Checkpoint times and some details are still to be announced. Times shown are the current plan.</p>${plain(E.schedule)}
<h2>Road to the sprint</h2><ol class="tl">${E.milestones.map((m) => `<li><time>${esc(m.when)}</time><span><b>${esc(m.title)}.</b> ${esc(m.text)}</span></li>`).join("")}</ol>
<p><button class="btn" data-ics type="button">Add to calendar</button> <button class="btn ghost" data-share type="button">Share</button></p></div>
${jsonScript("sched-data", rideData())}`;
}
function registerBody() {
  return `<div id="regsky" aria-hidden="true"></div><canvas id="regbg" aria-hidden="true"></canvas>
<div class="wrap"><div class="hero"><h1 class="outl">Two seats.<br><em>One cabin.</em></h1><div class="hero-r"><div class="hub-status" id="hub-status" aria-live="polite"></div><p class="lede">Christ College students register here: one person creates the team, their partner joins with a code. Other colleges apply through Unstop.</p></div></div>
<div id="reg-mount" data-base="../" data-full><p class="lede">Read the <a href="../guide/">participant guide</a> for eligibility and team details. Enable JavaScript to register, or email <a href="mailto:${esc(C.email)}">${esc(C.email)}</a>.</p></div></div>`;
}
const siteNav = (depth, slug) => `<header class="site-nav"><div class="sn-in">
<a class="sn-brand" href="${depth}" aria-label="HACKnSKY home"><img src="/assets/logo-badge.webp" width="360" height="157" alt="HACKnSKY"></a>
<span class="sn-date">22–23 Jan 2027 · DATARA ’27</span>
<nav class="sn-links" aria-label="Pages"><a href="${depth}schedule/"${slug === "schedule" ? ' aria-current="page"' : ""}>Schedule</a><a href="${depth}faq/"${slug === "faq" ? ' aria-current="page"' : ""}>FAQ</a></nav>
<div class="sn-actions"><a class="sn-cta" href="${depth}register/"${slug === "register" ? ' aria-current="page"' : ""}>Register</a></div>
</div></header>`;

const toonShell = (slug, p) => {
  const depth = "../", url = `${E.siteUrl}${slug}/`, nav = [["#destination", "Explore", "../#destination"], ...NAV.map(([s, n]) => [s, n, `${depth}${s}/`])];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(p.title)} | HACKnSKY · DATARA ’27</title><meta name="description" content="${esc(p.title)} for HACKnSKY at ${esc(E.fest)}. ${esc(E.dates.label)}: ${esc(venueLine)}."><meta name="theme-color" content="#0b3b30">
<link rel="canonical" href="${url}"><link rel="icon" href="/assets/hacknsky-cable-car-tab-64.png" type="image/png" sizes="64x64"><link rel="apple-touch-icon" href="/assets/hacknsky-app-192.png"><link rel="manifest" href="/manifest.webmanifest"><link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap" rel="stylesheet"><link rel="stylesheet" href="${depth}css/pages.css"><link rel="stylesheet" href="${depth}css/toon.css"><link rel="stylesheet" href="${depth}css/${p.toon === "schedule" ? "schedule3d" : "register"}.css"><link rel="stylesheet" href="${depth}css/nav.css">
<meta property="og:title" content="${esc(p.title)} · HACKnSKY"><meta property="og:image" content="${E.siteUrl}assets/og.png"></head><body class="toon toon-${p.toon}">
<a class="skip" href="#main">Skip to content</a>
${siteNav(depth, slug)}
<main id="main" tabindex="-1">${p.body()}</main>
${footer(depth)}
<script type="module" src="${depth}js/pages.js"></script></body></html>`;
};

const shell = (slug, p) => {
  if (p.toon) return toonShell(slug, p);
  const depth = "../", url = `${E.siteUrl}${slug}/`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(p.title)} | HACKnSKY · DATARA ’27</title><meta name="description" content="${esc(p.title)} for HACKnSKY at ${esc(E.fest)}. ${esc(E.dates.label)}: ${esc(venueLine)}.">
<link rel="canonical" href="${url}"><link rel="icon" href="/assets/hacknsky-cable-car-tab-64.png" type="image/png" sizes="64x64"><link rel="apple-touch-icon" href="/assets/hacknsky-app-192.png"><link rel="manifest" href="/manifest.webmanifest"><link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="${depth}css/pages.css">${p.css ? `<link rel="stylesheet" href="${depth}css/${p.css}">` : ""}<link rel="stylesheet" href="${depth}css/nav.css">
<meta property="og:title" content="${esc(p.title)} · HACKnSKY"><meta property="og:image" content="${E.siteUrl}assets/og.png"></head><body>
<a class="skip" href="#main">Skip to content</a>
${siteNav(depth, slug)}
<main id="main" tabindex="-1"><h1>${esc(p.title)}</h1><p class="lead">${p.lead}</p>${p.body()}</main>
${footer(depth)}
<script type="module" src="${depth}js/pages.js"></script></body></html>`;
};

for (const [slug, p] of Object.entries(PAGES)) { mkdirSync(join(root, slug), { recursive: true }); writeFileSync(join(root, slug, "index.html"), shell(slug, p)); }
const urls = ["", ...Object.keys(PAGES)].map((s) => `<url><loc>${E.siteUrl}${s ? s + "/" : ""}</loc></url>`).join("");
writeFileSync(join(repo, "public", "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`);
console.log("built", Object.keys(PAGES).length, "pages + sitemap");
