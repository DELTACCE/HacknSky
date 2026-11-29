import { downloadIcs } from "./calendar.js";
import { share } from "./share.js";
import { mountRegistration } from "./form.js";
import { track } from "./telemetry.js";
track("page_view", { path: location.pathname });
document.querySelector("[data-ics]")?.addEventListener("click", () => { downloadIcs(); track("add_to_calendar"); });
document.querySelector("[data-share]")?.addEventListener("click", async (e) => { const r = await share({ title: "HACKnSKY", text: "HACKnSKY is the flagship hackathon of DATARA '27 at Christ College of Engineering, Irinjalakuda. 22–23 January 2027. See the schedule." }); e.target.textContent = r === "copied" ? "Link copied" : "Share"; });
const m = document.getElementById("reg-mount"); if (m) mountRegistration(m);
