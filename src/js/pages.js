import { downloadIcs } from "./calendar.js";
import { share } from "./share.js";
import { mountRegistration } from "./form.js";
import { track } from "./telemetry.js";
track("page_view", { path: location.pathname });
document.querySelector("[data-ics]")?.addEventListener("click", () => { downloadIcs(); track("add_to_calendar"); });
document.querySelector("[data-share]")?.addEventListener("click", async (e) => { const r = await share({ title: "HACKnSKY", text: "HACKnSKY is the flagship hackathon of DATARA '27 at Christ College of Engineering, Irinjalakuda. 22–23 January 2027. See the schedule." }); e.target.textContent = r === "copied" ? "Link copied" : "Share"; });
const m = document.getElementById("reg-mount"); if (m) mountRegistration(m);

// /schedule/: the 3D cable-car ride (the plain list in the page stays as the fallback)
if (document.getElementById("sched3d")) import("./schedule3d.js");
// /register/: toon backdrop (drawn lazily so the form is usable straight away)
if (document.getElementById("regbg")) import("./regbg.js");

// keep the current page visible on narrow bars
const cur = document.querySelector(".sn-links [aria-current]"); if (cur) { const n = cur.parentElement; n.scrollLeft = cur.offsetLeft - n.clientWidth / 2 + cur.offsetWidth / 2; }
