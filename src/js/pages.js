import { mountRegistration } from "./form.js";
import { track } from "./telemetry.js";
track("page_view", { path: location.pathname });
const m = document.getElementById("reg-mount"); if (m) mountRegistration(m);

// /schedule/: the 3D cable-car ride (the plain list in the page stays as the fallback)
if (document.getElementById("sched3d")) import("./schedule3d.js");
// /register/: toon backdrop (drawn lazily so the form is usable straight away)
if (document.getElementById("regbg")) import("./regbg.js");

// mobile menu
const bar = document.querySelector("header.site-nav"), burger = bar?.querySelector(".sn-menu");
if (burger) {
  const set = (o) => { bar.classList.toggle("open", o); burger.setAttribute("aria-expanded", String(o)); };
  burger.addEventListener("click", () => set(!bar.classList.contains("open")));
  bar.querySelectorAll(".sn-links a").forEach((a) => a.addEventListener("click", () => set(false)));
  addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  addEventListener("click", (e) => { if (!bar.contains(e.target)) set(false); });
}
