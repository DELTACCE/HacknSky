// Generates the static info pages from data/event.json. Run: node scripts/build-pages.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const repo = join(dirname(fileURLToPath(import.meta.url)), ".."), root = join(repo, "src"); // generated pages go to src/ so Vite bundles them
const E = JSON.parse(readFileSync(join(repo, "data/event.json"), "utf8"));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const identity = `The flagship hackathon of DATARA ’27, organised by ${E.organiser} at Christ College of Engineering, Irinjalakuda.`;
// Destination and technical partner marks, shared by the sponsors page and every footer.
// RiverEdge and Sandcovery use their logos when dropped into public/assets as riveredge-logo.* / sandcovery-logo.* (svg, webp or png), text marks until then.
const riverLogo = ["svg", "webp", "png"].map((x) => `riveredge-logo.${x}`).find((f) => existsSync(join(repo, "public", "assets", f)));
const riverMark = `<a class="pm-link" href="https://riveredgeresortsathirappilly.com/" target="_blank" rel="noopener">${riverLogo ? `<img class="rlogo" src="/assets/${riverLogo}" height="56" loading="lazy" alt="RiverEdge Resort, venue partner">` : `<span class="partner-text">RiverEdge Resort<small>Venue partner</small></span>`}</a>`;
const partnerMarks = `${riverMark}<a class="pm-link" href="https://silverstorm.in/cable-car/" target="_blank" rel="noopener"><img src="/assets/sky-storm.webp" width="478" height="240" loading="lazy" alt="Sky Storm Cable Car"></a>`;
const sandLogo = ["svg", "webp", "png"].map((x) => `sandcovery-logo.${x}`).find((f) => existsSync(join(repo, "public", "assets", f)));
const sandMark = sandLogo ? `<a class="pm-link" href="https://www.sandcovery.com/" target="_blank" rel="noopener"><img class="rlogo slogo" src="/assets/${sandLogo}" height="48" loading="lazy" alt="Sandcovery"></a>` : `<a class="tech-text" href="https://www.sandcovery.com/" target="_blank" rel="noopener">Sandcovery</a>`;
const techMarks = `<a class="tech-mark" href="https://n8n.io" target="_blank" rel="noopener"><img src="/assets/n8n-logo.svg" width="480" height="96" loading="lazy" alt="n8n"></a>${sandMark}`;
const partnersBlock = () => `<div class="footer-partners"><span>In official collaboration with</span><div class="partner-marks" role="group" aria-label="Destination partners">${partnerMarks}</div><span class="tech-h">Technical partners</span><div class="tech-marks">${techMarks}</div></div>`;
const venueLine = E.venues.map((v) => v.name).join(" and ");
const F = E.format, C = E.contact;
const tel = (p) => `tel:${p.replace(/\s/g, "")}`;
const person = (p) => `<div class="card person"><p class="kicker">${esc(p.role)}</p><h3>${esc(p.name)}</h3><p><a href="${tel(p.phone)}">${esc(p.phone)}</a></p></div>`;
// [label](path) in event.json text becomes a link; internal paths resolve from /<page>/
const rich = (t) => esc(t).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, l, h) => `<a href="${/^https?:/.test(h) ? h : "../" + h}">${l}</a>`);
const cta = (label, href, ghost) => `<a class="btn${ghost ? " ghost" : ""}" href="${href}">${label}</a>`;
const TRACK_COL = ["#5ec2ff", "#4bd17a", "#ff8a8a", "#27d1d8", "#c6f04e"];

const PAGES = {
  about: { title: "About", eyebrow: "HACKnSKY · DATARA ’27", lead: E.tagline, body: () =>
    `<div class="card wide"><p class="big">${esc(E.about)}</p></div>
    <div class="stats">${E.numbers.map((n) => `<div class="stat"><b>${esc(n.n)}</b><span>${esc(n.l)}</span></div>`).join("")}</div>
    <h2>How teams are selected</h2><div class="flow">${E.selection.map((x) => `<div class="step"><b>${esc(x.n)}</b><h3>${esc(x.t)}</h3><p>${esc(x.text)}</p></div>`).join("")}</div>
    <p class="note">${esc(E.eligibility)} Registration is free. Shortlisted teams pay a refundable confirmation deposit.</p>
    <h2>What you get</h2><div class="cards">${E.benefits.map((b) => `<div class="card"><h3>${esc(b.t)}</h3><p>${esc(b.text)}</p></div>`).join("")}</div>
    <div class="actions">${cta("Register your team", "../register/")}${cta("See the tracks", "../tracks/", true)}</div>` },
  tracks: { title: "Tracks", eyebrow: "Five areas, one weekend", lead: "Real problems, grouped into five areas. Find the one your team wants to work on.", body: () =>
    `<nav class="chips" aria-label="Jump to a track">${E.tracks.map((t, i) => `<a href="#${t.id}" style="--c:${TRACK_COL[i % 5]}">${esc(t.short)}</a>`).join("")}</nav>
    <div class="trk-list">${E.tracks.map((t, i) => `<section class="trk" id="${t.id}" style="--c:${TRACK_COL[i % 5]}"><div class="trk-head"><span class="tn">0${i + 1}</span><div><h2>${esc(t.name)}</h2><p class="trk-sum">${esc(t.text)}</p></div></div>
      <p class="trk-over">${esc(t.overview)}</p>
      <div class="trk-cols"><div class="card"><h3>Problems worth solving</h3><ul>${t.problems.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
      <div class="card"><h3>What a strong entry looks like</h3><p>${esc(t.strong)}</p><h3 class="sub">Tools you might reach for</h3><p class="tags">${t.tools.map((x) => `<span>${esc(x)}</span>`).join("")}</p></div></div></section>`).join("")}</div>
    <h2>How tracks work</h2><div class="flow">${E.tracksHow.map((x, i) => `<div class="step"><b>0${i + 1}</b><h3>${esc(x.t)}</h3><p>${esc(x.text)}</p></div>`).join("")}</div>
    <div class="actions">${cta("Register your team", "../register/")}${cta("See the schedule", "../schedule/", true)}${cta("Read the FAQ", "../faq/", true)}</div>` },
  prizes: { title: "Prizes", eyebrow: "Rewarding innovation and excellence", lead: `${esc(F.prizePool)} in prizes, and an experience no other hackathon offers.`, body: () =>
    `<div class="card wide pool"><span class="k">Total prize pool</span><b class="amt">${esc(F.prizePool)}</b><p>Awarded to the winning teams after the final presentations at Sky Storm.</p></div>
    <h2>Every participant receives</h2><div class="cards">${E.benefits.map((b) => `<div class="card"><h3>${esc(b.t)}</h3><p>${esc(b.text)}</p></div>`).join("")}</div>
    <div class="actions">${cta("Register your team", "../register/")}</div>` },
  rules: { title: "Rules", eyebrow: "Ground rules", lead: "What teams agree to when they take part.", body: () =>
    `<div class="cards">${E.rules.map((r) => `<div class="card"><h3>${esc(r.h)}</h3><ul>${r.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join("")}</div><p class="note">The <a href="../code-of-conduct/">code of conduct</a> applies throughout.</p>` },
  faq: { title: "FAQ", eyebrow: "Questions", lead: "Everything teams ask before they apply.", body: () =>
    `<div class="faq">${E.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${rich(f.a)}</p></details>`).join("")}</div>
    <div class="card wide join"><h3>Still have a question?</h3><p>Write to <a href="mailto:${esc(C.email)}">${esc(C.email)}</a> or call a coordinator, and we will get back to you.</p><div class="actions">${cta("Contact the organisers", "../contact/")}${cta("Register", "../register/", true)}</div></div>` },
  venue: { title: "Venues", eyebrow: "Two days, two destinations", lead: esc(venueLine), body: () =>
    `<div class="cards">${E.venues.map((v) => `<div class="card"><p class="kicker">${esc(v.day)} · ${esc(v.role)}</p><h3>${esc(v.name)}</h3><p>${esc(v.text)}</p></div>`).join("")}</div>
    <h2>Travel</h2><div class="card"><ul>${E.venue_notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul></div>` },
  sponsors: { title: "Sponsors", eyebrow: "Partner with HACKnSKY", lead: "Put your brand in front of the next generation of engineers, at a national-level hackathon with a cable-car final.", body: () =>
    `<div class="card wide partners"><p class="kicker">Technical partners</p><div class="partner-marks">${techMarks}</div><p><b>n8n</b> is giving HACKnSKY participants free one-month n8n Cloud Pro licences.</p><p><b>Sandcovery</b> is giving every team 1,500 free vCPU hours and a free month of Sandcovery Pro.</p></div>
    <div class="card wide partners"><p class="kicker">Destination partners</p><div class="partner-marks">${partnerMarks}</div><p><b><a href="https://riveredgeresortsathirappilly.com/" target="_blank" rel="noopener">RiverEdge Resort, Athirapilly</a></b> hosts the overnight build. <b><a href="https://silverstorm.in/cable-car/" target="_blank" rel="noopener">Sky Storm, Chalakudy</a></b> hosts the cable-car final.</p></div>
    <h2>Why partner with us</h2><div class="cards">${E.sponsorBenefits.map((b) => `<div class="card"><h3>${esc(b.t)}</h3><p>${esc(b.text)}</p></div>`).join("")}</div>
    <h2>Sponsorship categories</h2>
    <div class="tiers" role="table" aria-label="Sponsorship categories"><div class="tr th" role="row"><span role="columnheader">Category</span><span role="columnheader">Benefits</span><span role="columnheader">Approach amount</span></div>${E.sponsorTiers.map((t) => `<div class="tr" role="row"><b role="cell">${esc(t.name)}</b><span role="cell">${esc(t.text)}</span><em role="cell">${esc(t.amount)}</em></div>`).join("")}</div>
    <p class="note">${esc(E.sponsorNote)}</p>
    <div class="card wide join"><h3>Let’s build this together</h3><p>Tell us what you would like to support and we will shape a package around it.</p><div class="actions"><a class="btn" href="mailto:${esc(C.email)}?subject=HACKnSKY%20sponsorship">Email ${esc(C.email)}</a><a class="btn ghost" href="${tel(C.students[0].phone)}">Call ${esc(C.students[0].name)}</a></div></div>` },
  contact: { title: "Contact", eyebrow: "Get in touch", lead: `${esc(E.organiser)}, ${esc(E.institution)}.`, body: () =>
    `<div class="cards">${person(C.faculty)}${C.students.map(person).join("")}</div>
    <div class="card wide"><p class="kicker">General enquiries</p><h3><a href="mailto:${esc(C.email)}">${esc(C.email)}</a></h3><p>DELTA website: <a href="${esc(C.website)}" rel="noopener">${esc(C.website.replace("https://", ""))}</a></p></div>` },
  schedule: { title: "Schedule", toon: "schedule", lead: `${E.dates.label} · ${esc(venueLine)}`, body: () => scheduleBody() },
  register: { title: "Register", toon: "register", lead: "", body: () => registerBody() },
  privacy: { title: "Privacy notice", eyebrow: "Legal", lead: "How your registration details are used.", body: () => `<div class="card prose">
    <h2>What we collect</h2><p>This website does not collect registration details. You register on Luma (Christ College students) or Unstop (other colleges), and those platforms collect your name, email and the other details their forms ask for, under their own privacy policies.</p>
    <h2>How the organisers use it</h2><p>The organising team uses the details you submit there to run selection, contact you about the event, and arrange travel and safety. We do not sell data or publish phone numbers or emails.</p>
    <h2>This website</h2><p>This website does not send anything you type to it. If analytics are enabled, we count page views without cookies and respect Do Not Track and Global Privacy Control.</p>
    <h2>Your rights</h2><p>To see, correct or delete your data, <a href="../contact/">contact the organisers</a>.</p>
    <h2>Retention</h2><p>Registration data is deleted after the event unless you agree to hear about future editions.</p></div>` },
  terms: { title: "Terms of participation", eyebrow: "Legal", lead: "What you agree to when you register.", body: () => `<div class="card prose"><p>By registering you agree to the <a href="../rules/">rules</a>, the <a href="../code-of-conduct/">code of conduct</a> and the <a href="../privacy/">privacy notice</a>. You confirm that the details you submit are true, that you meet the eligibility conditions on the register page, and that your teammate has agreed to join you. Participation is subject to selection and to venue safety rules. The organisers will announce any change to the programme.</p></div>` },
  "code-of-conduct": { title: "Code of conduct", eyebrow: "Legal", lead: "Conduct and safety for everyone at the event.", body: () => `<div class="card prose"><ul><li>Be respectful. No harassment, discrimination or intimidation.</li><li>Credit other people’s work.</li><li>Leave the venues clean and stay out of restricted areas.</li><li>Follow staff instructions, especially around water, heights and the cable car.</li><li>Report concerns to any organiser. Anyone breaking the code may be asked to leave.</li></ul></div>` },
};

const footer = (depth) => `<footer class="event-footer"><div class="footer-inner"><div><img class="footer-event" src="/assets/hacknsky-lockup.webp" width="950" height="417" alt="HACKnSKY" loading="lazy"><p>${esc(identity)}</p><p class="footer-contact"><a href="mailto:${esc(C.email)}">${esc(C.email)}</a></p></div><div><span>Part of the fest</span><a class="footer-fest-link" href="https://deltacce.vercel.app/datara" target="_blank" rel="noopener" aria-label="DATARA ’27"><img class="footer-fest" src="/assets/datara-27-lockup.webp" width="1156" height="369" alt="DATARA ’27" loading="lazy"></a><span class="footer-org-h">Organised by</span><div class="footer-org"><a href="https://cce.edu.in/" target="_blank" rel="noopener"><img src="/assets/christ-college.webp" width="600" height="160" alt="Christ College of Engineering (Autonomous)" loading="lazy"></a><a href="https://deltacce.vercel.app/" target="_blank" rel="noopener"><img src="/assets/delta.webp" width="1400" height="380" alt="DELTA, the Data Oriented Thinkers’ Association" loading="lazy"></a></div></div>${partnersBlock(depth)}<div class="footer-links"><a href="${depth}contact/">Contact</a><a href="${depth}privacy/">Privacy</a><a href="${depth}terms/">Terms</a><a href="${depth}code-of-conduct/">Code of conduct</a>
<p class="footer-credit">
  <span>Designed And Built By</span>
  <a href="https://www.linkedin.com/in/alvi-av/" target="_blank" rel="noopener noreferrer"><img src="/assets/credits/alvi-av.webp" width="36" height="36" loading="lazy" alt="">Alvi AV</a>
  <a href="https://www.linkedin.com/in/anoop-dani/" target="_blank" rel="noopener noreferrer"><img src="/assets/credits/anoop-danimon.webp" width="36" height="36" loading="lazy" alt="">Anoop Danimon</a>
</p>
</div></div></footer>`;

// ---- the two "toon" pages: /schedule/ (3D cable-car ride) and /register/ (two-seat wizard) -----------------------------
const plain = (arr) => arr.map((d) => `<h2>${esc(d.day)}</h2><ol class="tl">${d.items.map((i) => `<li><time>${esc(i.time)}</time><span>${esc(i.what)}</span></li>`).join("")}</ol>`).join("");
function rideData() {
  const rideMs = E.milestones.filter((m) => m.ride !== false), strip = (w) => w.replace(/ 20\d\d$/, "");
  const skyRoad = (i, n) => (i < Math.ceil(n * .6) ? "morning" : "golden");
  // sky per stop: day 1 runs afternoon into night, day 2 breaks at breakfast, the final ends in golden hour
  const skies = [
    ["golden", "golden", "golden", "golden", "golden", "golden", "night", "night", "night", "night"],
    ["night", "night", "night", "dawn", "day", "day", "day", "day", "day", "day", "day", "golden"],
    ["day", "day", "day", "day", "day", "day", "golden", "golden", "golden"],
  ];
  const chapters = [{ chip: "Road to the sprint", short: "Sprint", sign: [`${strip(rideMs[0].when)} – ${rideMs.at(-1).when.replace(/ 20\d\d$/, "")}`, "Road to the sprint"], text: "Registration and selection.",
    items: rideMs.map((m, i) => ({ when: m.when.replace(/ 20\d\d$/, ""), title: m.title, text: m.text || "", tba: !!m.tba, sky: skyRoad(i, rideMs.length) })) }];
  E.schedule.forEach((d, di) => {
    const parts = d.day.split(" · "), venue = d.venue || E.venues[di]?.name || parts[2] || "";
    const short = venue.split(",")[0].replace(/ Resort$/, ""), sky = skies[di] || skies.at(-1);
    const chip = d.chip || `${parts[0]} · ${short}`;
    chapters.push({ chip, short: chip.split(" · ").at(-1) || parts[0], sign: [parts[1], `${parts[0]} · ${venue}`], text: d.text || E.venues[di]?.text || "",
      items: d.items.map((it, i) => ({ it, i })).filter(({ it }) => it.ride !== false).map(({ it, i }) => ({ when: it.time.replace(/ \(planned\)$/, ""), title: it.title || it.what, text: it.title ? it.what.replace(new RegExp("^" + it.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ":\\s*", "i"), "").replace(/^./, (c) => c.toUpperCase()) : "", tba: !!it.tba, place: venue, sky: sky[Math.min(i, sky.length - 1)] })) });
  });
  return { chapters };
}
const jsonScript = (id, obj) => `<script type="application/json" id="${id}">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;
function scheduleBody() {
  return `<section id="sched3d" class="sched3d" aria-label="Interactive schedule: ride the cable car through the timeline" hidden>
  <div id="sky"><div id="stars"></div><div id="sun"></div><div id="moon"></div><img class="bird" style="top:16%" src="/assets/brand/bird.webp" alt=""><img class="bird b2" style="top:27%" src="/assets/brand/bird.webp" alt=""></div>
  <div class="bg" id="bg-far"></div><img id="fall" src="/assets/schedule/fall.webp" alt=""><div class="bg" id="bg-mid"></div><div class="bg" id="bg-near"></div>
  <div id="track"></div><div id="gondola"><img src="/assets/brand/gondola.webp" alt=""></div><div class="bg" id="bg-fore"></div><div id="tint"></div>
  <div class="hud"><p class="hint" id="hint">Scroll to ride the cable car</p>
    <div class="ctrl"><div class="chips" id="chips" role="group" aria-label="Jump to"></div><button class="btn ghost sm" id="listBtn" type="button">☰ List</button><i class="prog" id="prog"></i></div></div>
  <p class="sr" id="live" aria-live="polite"></p></section>
<button class="btn ghost sm" id="flip" type="button" hidden>◇ Back to the ride</button>
<div class="sl" id="sched-list"><h1 class="outl">Schedule</h1><p class="lead">${E.dates.label} · ${esc(venueLine)}</p><p class="tbc">Changes to the programme are announced to registered teams.</p>
<h2>Road to the sprint</h2><ol class="tl">${E.milestones.map((m) => `<li><time>${esc(m.when)}</time><span><b>${esc(m.title)}.</b> ${esc(m.text)}</span></li>`).join("")}</ol>
${plain(E.schedule)}
<h2>How long it runs</h2>
<div class="cards">${E.durations.map((d) => `<div class="card"><p class="kicker">${esc(d.l)}</p><h3>${esc(d.n)}</h3><p>${esc(d.s)}</p></div>`).join("")}</div>
<h2>How it is judged</h2>
<table><thead><tr><th>Evaluation stage</th><th>Teams</th><th>Duration</th></tr></thead><tbody>${E.evaluation.map((x) => `<tr><td><b>${esc(x.stage)}</b></td><td>${esc(x.teams)}</td><td>${esc(x.duration)}</td></tr>`).join("")}</tbody></table>
<p class="tbc">Checkpoint and shortlisting reviews run on parallel panels so that every team gets its time. Final presentations are six minutes per team: four minutes to present and demonstrate, then two minutes of jury questions.</p>
</div>
${jsonScript("sched-data", rideData())}`;
}
function registerBody() {
  return `<div id="regsky" aria-hidden="true"></div><canvas id="regbg" aria-hidden="true"></canvas>
<div class="wrap"><div class="hero"><h1 class="outl">Register</h1><div class="hero-r"><p class="lede">Teams of two from the same college. Registration is free. Christ College students register on Luma, students from other colleges apply on Unstop. Reporting is at 2:00 PM on 22 January at RiverEdge Resort; the event closes at 4:00 PM on 23 January at Sky Storm.</p></div></div>
<div id="reg-mount" data-base="../"><noscript><p class="lede">Christ College students register on Luma, other colleges on Unstop. Write to <a href="mailto:${esc(C.email)}">${esc(C.email)}</a> if you need help.</p></noscript></div></div>`;
}
const NAV = [["tracks", "Tracks"], ["schedule", "Schedule"], ["sponsors", "Sponsors"], ["faq", "FAQ"], ["contact", "Contact"]];
const siteNav = (depth, slug) => `<header class="site-nav"><div class="sn-in">
<a class="sn-brand" href="${depth}" aria-label="HACKnSKY home"><img class="sn-sym" src="/assets/brand/hacknsky-symbol-clean.webp" width="420" height="442" alt=""><img class="sn-word" src="/assets/brand/hacknsky-wordmark-cream.webp" width="900" height="159" alt="HACKnSKY"></a>
<span class="sn-date">22–23 Jan 2027 · DATARA ’27</span>
<nav class="sn-links" id="sn-links" aria-label="Pages">${NAV.map(([s, l]) => `<a href="${depth}${s}/"${slug === s ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
<div class="sn-actions"><a class="sn-cta" href="${depth}register/"${slug === "register" ? ' aria-current="page"' : ""}>Register</a><button class="sn-menu" type="button" aria-label="Menu" aria-expanded="false" aria-controls="sn-links"><i></i><i></i><i></i></button></div>
</div></header>`;

const HEAD = (slug, p, css) => {
  const depth = "../", url = `${E.siteUrl}${slug}/`, desc = `${p.title} · HACKnSKY, ${E.dates.label}. ${E.tagline}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(p.title)} | HACKnSKY · DATARA ’27</title><meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#0b3b30">
<link rel="canonical" href="${url}"><link rel="icon" href="/assets/hacknsky-cable-car-tab-64.png" type="image/png" sizes="64x64"><link rel="apple-touch-icon" href="/assets/hacknsky-app-192.png"><link rel="manifest" href="/manifest.webmanifest"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800;900&display=swap" rel="stylesheet"><link rel="stylesheet" href="${depth}css/pages.css"><link rel="stylesheet" href="${depth}css/toon.css">${css.map((c) => `<link rel="stylesheet" href="${depth}css/${c}.css">`).join("")}<link rel="stylesheet" href="${depth}css/nav.css">
<meta property="og:type" content="website"><meta property="og:site_name" content="HACKnSKY"><meta property="og:title" content="${esc(p.title)} · HACKnSKY"><meta property="og:description" content="${esc(E.tagline)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${E.siteUrl}assets/og.png"><meta name="twitter:card" content="summary_large_image">${p.toon === "schedule" ? ["far", "mid", "near", "fore", "fall"].map((n) => `<link rel="preload" as="image" href="/assets/schedule/${n}.webp" type="image/webp">`).join("") : ""}</head>`;
};

const toonShell = (slug, p) => {
  const depth = "../";
  return `${HEAD(slug, p, [p.toon === "schedule" ? "schedule3d" : "register"])}<body class="toon toon-${p.toon}">
<a class="skip" href="#main">Skip to content</a>
${siteNav(depth, slug)}
<main id="main" tabindex="-1">${p.body()}</main>
${footer(depth)}
<script type="module" src="${depth}js/pages.js"></script></body></html>`;
};

function contactShell(slug, p) {
  const depth = "../", ext = `target="_blank" rel="noopener"`;
  const app = (c, svg, label) => `<i class="cp-${c}">${svg}</i><span>${label}</span>`;
  const link = (href, c, svg, label) => `<a class="cp-app" href="${href}" ${ext}>${app(c, svg, label)}</a>`;
  const btn = (v, c, svg, label, badge = "") => `<button type="button" class="cp-app" data-v="cp-${v}"><i class="cp-${c}">${badge}${svg}</i><span>${label}</span></button>`;
  const view = (id, title, body) => `<div class="cp-view" id="cp-${id}"><button type="button" class="cp-back">‹ Home</button><h2>${title}</h2>${body}</div>`;
  const card = (href, title, sub, attr = "") => `<a class="cp-card" href="${href}" ${attr}><b>${esc(title)}</b><small>${esc(sub)}</small></a>`;
  const people = [C.faculty, ...C.students];
  const mail = (s) => `mailto:${esc(C.email)}?subject=HACKnSKY%20${s}`;
  return `${HEAD(slug, p, ["contact"])}<body class="toon cp">
<a class="skip" href="#main">Skip to content</a>
${siteNav(depth, slug)}
<div class="cp-scene" aria-hidden="true"><i></i><i class="cp-m"></i><i class="cp-n"></i><span class="cp-wire"></span><span class="cp-car"><img src="/assets/brand/gondola.webp" alt=""></span></div>
<main id="main" tabindex="-1"><section><h1 class="outl">Contact</h1><p class="cp-lead">Your phone’s ringing. Everything you need to reach the crew is on it.</p>
<noscript><p class="cp-lead">${people.map((x) => `<a href="${tel(x.phone)}">${esc(x.name)}: ${esc(x.phone)}</a>`).join("<br>")}<br><a href="mailto:${esc(C.email)}">${esc(C.email)}</a></p></noscript></section>
<div class="cp-stage"><div class="cp-phone" id="cp-phone"><div class="cp-screen"><span class="cp-time" id="cp-time"></span><span class="cp-island"></span>
<div class="cp-view" id="cp-home"><div class="cp-card cp-date"><b>${esc(E.dates.short.replace(/ \d{4}$/, ""))}</b><small>HACKnSKY · DATARA ’27</small><small class="cp-count" id="cp-count"></small></div>
<div class="cp-card"><b>Christ College of Engineering</b><small>Irinjalakuda, Thrissur</small></div>
<div class="cp-apps cp-social">${link("https://www.instagram.com/delta_cce/", "in", `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg>`, "Instagram")}${link("https://www.linkedin.com/company/deltacce/", "li", `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`, "LinkedIn")}${link(esc(C.website), "we", `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zm7.9 9h-3a16 16 0 00-1.3-6 8 8 0 014.3 6zM12 4c1 1.2 2.7 3.500 2.9 7H9.100C9.300 7.500 11 5.200 12 4zM8.400 5a16 16 0 00-1.3 6h-3a8 8 0 014.3-6zM4.100 13h3a16 16 0 001.3 6 8 8 0 01-4.300-6zM12 20c-1-1.2-2.700-3.500-2.900-7h5.800c-.200 3.500-1.900 5.800-2.900 7zm3.600-1a16 16 0 001.3-6h3a8 8 0 01-4.300 6z"/></svg>`, "Website")}</div>
<div class="cp-apps cp-dock">${btn("calls", "ph", `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.400 11.400 0 003.600.570 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.500a1 1 0 011 1c0 1.250.200 2.450.570 3.600a1 1 0 01-.250 1z"/></svg>`, "Contacts", `<em class="cp-badge">${people.length}</em>`)}${btn("mail", "ml", `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V7a2 2 0 012-2zm0 2v.500l8 5 8-5V7l-8 5z"/></svg>`, "Mail")}${btn("maps", "mp", `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 00-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 00-7-7zm0 9.500a2.500 2.500 0 110-5 2.500 2.500 0 010 5z"/></svg>`, "Maps")}</div></div>
${view("calls", "Contacts", people.map((x) => card(tel(x.phone), x.name, `${x.role} · ${x.phone}`)).join(""))}
${view("mail", "Mail", card(mail("enquiry"), "General enquiries", C.email) + card(mail("sponsorship"), "Sponsorship", C.email))}
${view("maps", "Maps", E.venues.map((v) => card(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.name)}`, v.name, `${v.day} · Get directions`, ext)).join(""))}
<button type="button" class="cp-bar" aria-label="Go to home screen"></button></div></div></div></main>
${footer(depth)}
<script type="module" src="${depth}js/pages.js"></script><script type="module" src="${depth}js/contact.js"></script></body></html>`;
}

const shell = (slug, p) => {
  if (slug === "contact") return contactShell(slug, p);
  if (p.toon) return toonShell(slug, p);
  const depth = "../";
  return `${HEAD(slug, p, ["info"])}<body class="toon info">
<a class="skip" href="#main">Skip to content</a>
${siteNav(depth, slug)}
<main id="main" tabindex="-1"><div class="pg"><div class="pghead">${p.eyebrow ? `<p class="eyebrow">${esc(p.eyebrow)}</p>` : ""}<h1 class="outl">${esc(p.title)}</h1><p class="lead">${p.lead}</p></div>${p.body()}</div></main>
${footer(depth)}
<script type="module" src="${depth}js/pages.js"></script></body></html>`;
};

// The home page footer is hand-written HTML: refresh only its partners block so it matches every other page.
{
  const home = join(root, "index.html"), h = readFileSync(home, "utf8"), a = h.indexOf('<div class="footer-partners">'), b = h.indexOf('</div><div class="footer-links">', a);
  if (a > 0 && b > a) writeFileSync(home, h.slice(0, a) + partnersBlock() + h.slice(b + '</div>'.length));
  else console.warn("home footer partners block not found; left unchanged");
}
for (const [slug, p] of Object.entries(PAGES)) { mkdirSync(join(root, slug), { recursive: true }); writeFileSync(join(root, slug, "index.html"), shell(slug, p)); }
const urls = ["", ...Object.keys(PAGES)].map((s) => `<url><loc>${E.siteUrl}${s ? s + "/" : ""}</loc></url>`).join("");
writeFileSync(join(repo, "public", "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`);
console.log("built", Object.keys(PAGES).length, "pages + sitemap");
