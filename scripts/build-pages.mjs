// Generates the static info pages from data/event.json. Run: node scripts/build-pages.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const repo = join(dirname(fileURLToPath(import.meta.url)), ".."), root = join(repo, "src"); // generated pages go to src/ so Vite bundles them
const E = JSON.parse(readFileSync(join(repo, "data/event.json"), "utf8"));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const identity = `The flagship hackathon of DATARA ’27, organised by ${E.organiser} at Christ College of Engineering, Irinjalakuda.`;
// No RiverEdge logo asset has been supplied yet: a text mark stands in until the official file is added to /public/assets.
const partnerMarks = `<span class="partner-text">RiverEdge Resort<small>Venue partner</small></span><img src="/assets/sky-storm.webp" width="478" height="240" loading="lazy" alt="Sky Storm Cable Car">`;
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
    `<div class="card wide partners"><p class="kicker">Destination partners</p><div class="partner-marks">${partnerMarks}</div><p><b>RiverEdge Resort, Athirapilly</b> hosts the overnight build. <b>Sky Storm, Chalakudy</b> hosts the cable-car final.</p></div>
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

const footer = (depth) => `<footer class="event-footer"><div class="footer-inner"><div><img class="footer-event" src="/assets/hacknsky-lockup.webp" width="950" height="417" alt="HACKnSKY" loading="lazy"><p>${esc(identity)}</p><p class="footer-contact"><a href="mailto:${esc(C.email)}">${esc(C.email)}</a></p></div><div><span>Part of the fest</span><a class="footer-fest-link" href="https://deltacce.vercel.app/datara" target="_blank" rel="noopener" aria-label="DATARA ’27"><img class="footer-fest" src="/assets/datara-27-lockup.webp" width="1156" height="369" alt="DATARA ’27" loading="lazy"></a><span class="footer-org-h">Organised by</span><div class="footer-org"><a href="https://cce.edu.in/" target="_blank" rel="noopener"><img src="/assets/christ-college.webp" width="600" height="160" alt="Christ College of Engineering (Autonomous)" loading="lazy"></a><a href="https://deltacce.vercel.app/" target="_blank" rel="noopener"><img src="/assets/delta.webp" width="1400" height="380" alt="DELTA, the Data Oriented Thinkers’ Association" loading="lazy"></a></div></div><div class="footer-partners"><span>In official collaboration with</span><a class="partner-marks" href="${depth}sponsors/" aria-label="Our destination partners">${partnerMarks}</a></div><div class="footer-links"><a href="${depth}contact/">Contact</a><a href="${depth}privacy/">Privacy</a><a href="${depth}terms/">Terms</a><a href="${depth}code-of-conduct/">Code of conduct</a>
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

const shell = (slug, p) => {
  if (p.toon) return toonShell(slug, p);
  const depth = "../";
  return `${HEAD(slug, p, ["info"])}<body class="toon info">
<a class="skip" href="#main">Skip to content</a>
${siteNav(depth, slug)}
<main id="main" tabindex="-1"><div class="pg"><div class="pghead">${p.eyebrow ? `<p class="eyebrow">${esc(p.eyebrow)}</p>` : ""}<h1 class="outl">${esc(p.title)}</h1><p class="lead">${p.lead}</p></div>${p.body()}</div></main>
${footer(depth)}
<script type="module" src="${depth}js/pages.js"></script></body></html>`;
};

for (const [slug, p] of Object.entries(PAGES)) { mkdirSync(join(root, slug), { recursive: true }); writeFileSync(join(root, slug, "index.html"), shell(slug, p)); }
const urls = ["", ...Object.keys(PAGES)].map((s) => `<url><loc>${E.siteUrl}${s ? s + "/" : ""}</loc></url>`).join("");
writeFileSync(join(repo, "public", "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`);
console.log("built", Object.keys(PAGES).length, "pages + sitemap");
