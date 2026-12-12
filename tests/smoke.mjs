// Smoke test: serves the site, loads every page in headless Chromium, fails on page errors or missing links.
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const pages = ["", "?plain", "schedule/", "prizes/", "rules/", "faq/", "venue/", "sponsors/", "contact/", "register/", "admin/", "privacy/", "terms/", "code-of-conduct/"];
const server = await preview({ preview: { host: "127.0.0.1", port: 0, strictPort: true } });
const base = `http://127.0.0.1:${server.httpServer.address().port}`;
let b;
let bad = 0;
try {
  b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const p of pages) {
    const pg = await b.newPage({ reducedMotion: "reduce" }), errs = [], requests = [];
    pg.on("pageerror", (e) => errs.push(e.message));
    pg.on("request", (r) => requests.push(r.url()));
    pg.on("response", (r) => { if (r.status() >= 400) errs.push(r.status() + " " + r.url()); });
    if (p === "") pg.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
    await pg.route("**/rest/v1/rpc/hns_settings", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ state: "soon", opens_at: "2026-12-14T00:00:00+05:30", closes_at: "2027-01-02T23:59:59+05:30", registration_open: false, announcement: null }) }));
    await pg.goto(`${base}/${p}`);
    if (p === "") {
      assert.equal(await pg.locator("#intro-skip").count(), 0);
      await pg.locator("#brand-intro.is-playing").waitFor({ timeout: 90000 });
      await pg.locator("#brand-intro").waitFor({ state: "hidden", timeout: 90000 });
      assert.equal(await pg.locator("#bootmsg").textContent(), "100%");
      await pg.locator("#loadout.gone").waitFor({ state: "attached", timeout: 30000 });
      await pg.locator("#gl[data-valley=ready]").waitFor();
      for (const [id, chapter] of [["destination", "02"], ["cable-car", "03"]]) {
        await pg.locator("#" + id).evaluate((el) => window.scrollTo(0, el.offsetTop + 100));
        await pg.waitForFunction((n) => document.querySelector("#cn").textContent === n, chapter);
      }
    }
    if (p === "?plain") {
      await pg.locator("html.nogl #loadout.gone").waitFor({ state: "attached" });
      assert(!requests.some((url) => /\/assets\/(?:world|three|intro)-/.test(url)), "Plain mode loaded a 3D bundle");
    }
    if (p === "register/") {
      // Both registration routes and the boarding pass render without any backend.
      await pg.locator(".route-card").first().waitFor();
      assert.equal(await pg.locator(".route-card").count(), 2);
      await pg.fill('#pass-form [name="name"]', "Test Name");
      assert.equal((await pg.locator("#pass-name").textContent()).trim(), "Test Name");
    }
    const h1 = p.startsWith("?") || p === "" ? true : await pg.locator("h1").count();
    if (errs.length || !h1) { bad++; console.log("FAIL", p || "/", errs.join(" | ")); } else console.log("ok  ", p || "/");
    await pg.close();
  }
  const fallback = await b.newPage();
  await fallback.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.includes("webgl") ? null : getContext.call(this, type, ...args);
    };
  });
  await fallback.goto(`${base}/#destination`);
  await fallback.locator("html.nogl #skip").click();
  await fallback.locator("#loadout.gone").waitFor({ state: "attached" });
  assert(await fallback.locator("#destination h2").isVisible(), "WebGL fallback did not expose the content");
  console.log("ok   WebGL fallback");
  assert(await fallback.evaluate(() => Math.abs(document.querySelector('#destination').getBoundingClientRect().top) < 2), "Lost the chapter anchor");
  const phone = await b.newPage({ isMobile: true, hasTouch: true, reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
  let resume;
  const delayWorld = new Promise((resolve) => { resume = resolve; });
  await phone.route("**/assets/world-*.js", async (route) => { await delayWorld; await route.continue(); });
  await phone.goto(base, { waitUntil: "domcontentloaded" });
  assert.equal(await phone.locator("#entry-choice").count(), 0);
  await phone.locator("#brand-intro.is-playing").waitFor({ timeout: 90000 });
  assert.equal(await phone.locator("#loadout").isVisible(), false);
  await phone.locator("#loadout.waiting").waitFor();
  assert.match(await phone.locator("#bootmsg").textContent(), /^4%/);
  assert(await phone.locator("#brand-intro").isVisible());
  resume();
  await phone.locator("#brand-intro").waitFor({ state: "hidden", timeout: 90000 });
  assert.equal(await phone.locator("#loadout").isVisible(), false);
  await phone.locator("#gl[data-valley=ready]").waitFor();
  console.log("ok   Mobile intro holds with progress until the valley is ready");
  await phone.close();
  const animated = await b.newPage({ isMobile: true, hasTouch: true, deviceScaleFactor: 3, viewport: { width: 390, height: 844 } });
  await animated.addInitScript(() => {
    const timing = window.introTiming = { steps: 0 };
    new MutationObserver(() => {
      if (document.querySelector("#brand-intro.is-playing")) timing.play ??= performance.now();
      if (parseInt(document.querySelector("#bootmsg")?.textContent) >= 30) timing.build ??= performance.now();
    }).observe(document, { subtree: true, childList: true, attributes: true });
    const scroll = window.scrollTo;
    window.scrollTo = (...args) => {
      if (document.querySelector("#brand-intro.is-playing") && args[1] > 0) {
        timing.steps++;
        timing.waiting = document.querySelector("#loadout").classList.contains("waiting");
        if (!timing.waiting) timing.earlyScroll = true;
      }
      return scroll(...args);
    };
  });
  await animated.goto(base, { waitUntil: "domcontentloaded" });
  await animated.locator("#brand-intro.is-playing #intro-canvas canvas").waitFor();
  assert(await animated.locator("#intro-canvas canvas").evaluate((c) => c.width <= c.clientWidth * 1.25));
  await animated.locator("#loadout.gone").waitFor({ state: "attached", timeout: 90000 });
  const timing = await animated.evaluate(() => window.introTiming);
  assert(timing.build - timing.play >= 4400, "Mobile valley build interrupted the intro flight");
  assert(timing.steps === 0, "The loader must not simulate scrolling");
  console.log(`ok   Mobile build started ${Math.round(timing.build - timing.play)} ms after intro reveal; no simulated scrolling`);
} finally {
  await b?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
process.exitCode = bad ? 1 : 0;
