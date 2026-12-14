// Entry point: the page chrome (ui.js) is already running; start the 3D world behind the loader.
// ?plain skips the 3D entirely (also the fallback when WebGL is unavailable).
import { $, ROOT, enter, failWorld, show } from "./ui.js";
import { track } from "./telemetry.js";
import { mobile, textureNames, textureUrl } from "./introAssets.js";

const params = new URLSearchParams(location.search);
const plain = params.has("plain");
// Phones get the same shaders, shadows, ink outlines and density as desktop ("mobile" only tunes the render-buffer budget and texture sizes).
// Only genuinely weak devices (<=2 GB or <=2 cores) fall back to "low"; a runtime resolution guard in world.js protects everything else.
const weak = navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;
const profile = !mobile ? "full" : weak ? "low" : "mobile";
ROOT.dataset.graphics = plain ? "plain" : profile;

const seen = ROOT.classList.contains("seen-intro");
const markSeen = () => { try { sessionStorage.setItem("hns-intro", "1"); } catch (e) { /* storage unavailable */ } };

track("page_view", { plain });
if (plain) {
  const introEl = document.getElementById("brand-intro");
  if (introEl) introEl.remove();
  ROOT.classList.add("nogl");
  enter(true);
} else start().catch((e) => failWorld("Couldn’t load the 3D scene: " + e.message));

async function start() {
  show(4, "Loading engine");
  if (!seen && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for (const name of textureNames) {
      const link = document.createElement("link");
      link.rel = "preload"; link.as = "image"; link.crossOrigin = "anonymous"; link.href = textureUrl(name);
      document.head.append(link);
    }
  }
  let finishFlight, finishIntro;
  const flightDone = new Promise((resolve) => { finishFlight = resolve; });
  const introDone = new Promise((resolve) => { finishIntro = resolve; });
  let ready = false, world = null;
  // The engine import, the terrain build and the shader compile all compete for the main
  // thread, so nothing heavy runs until the intro animation has finished playing.
  const beginWorld = () => (world ||= Promise.all([import("./world.js"), mobile && flightDone]).then(([m]) => m.startWorld(profile, introDone, mobile)).then(() => { ready = true; })
    .catch((e) => failWorld("Couldn’t load the 3D scene: " + e.message)));
  const waitForWorld = () => {
    finishFlight(); // Static fallback and safety timeout can skip the animation.
    finishIntro();
    if (!ready) $("#loadout").classList.add("waiting");
    return beginWorld();
  };
  const revealValley = () => {
    if (ROOT.classList.contains("nogl")) $("#loadout").classList.remove("gone");
    else enter(false);
  };
  if (seen) { // already watched the brand animation in this tab: go straight to the valley
    document.getElementById("brand-intro")?.remove();
    await waitForWorld();
    revealValley();
    return;
  }
  const { playIntro } = await import("./intro.js").catch(() => ({}));
  if (playIntro) {
    await new Promise((onDone) => {
      playIntro({ onFlightEnd: finishFlight, waitForWorld, onExit: () => { markSeen(); revealValley(); }, onDone });
    });
  } else {
    $("#brand-intro").classList.add("is-playing");
    $("#intro-fallback").style.display = "grid";
    await waitForWorld();
    $("#brand-intro").remove();
    markSeen();
    revealValley();
  }
}
