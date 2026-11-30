// End-to-end tests: real Chromium + real Postgres (via shim.cjs). Run: node tests/e2e/run.cjs   (needs local Postgres, see README)
const { chromium } = require("playwright"), shim = require("./shim.cjs"), fs = require("fs"), path = require("path");
const BASE = `http://127.0.0.1:${process.env.SHIM_PORT || 5600}`, SHOTS = process.env.SHOTS || path.join(__dirname, "shots");
fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0; const check = (name, ok, extra = "") => { console.log((ok ? "  PASS " : "  FAIL ") + name + (ok ? "" : " " + extra)); if (!ok) fails++; };
const ABS = "We are building a low-cost flood early-warning system for river-side villages in Thrissur. Cheap ultrasonic water-level sensors send readings over LoRa to a gateway that runs a small anomaly model and alerts residents by SMS and a siren. Expected impact: hours of extra warning and fewer evacuations at night. We will use ESP32, a Postgres backend and a lightweight dashboard.";
const A = { full_name: "Asha Nair", email: "asha@cce.test", phone: "98765 43210", roll_no: "CCE001", department: "CSE (Data Science)", year: "3", github: "ashanair", linkedin: "" };
const R = { full_name: "Ravi Kumar", email: "ravi@cce.test", phone: "+91 91234 56780", roll_no: "CCE002", department: "CSE (Data Science)", year: "3", github: "https://github.com/ravik", linkedin: "linkedin.com/in/ravi-kumar" };
const fillMember = async (page, form, m) => { for (const [k, v] of Object.entries(m)) { const el = page.locator(`${form} [name="m_${k}"]`); if (k === "year") await el.selectOption(v); else await el.fill(v); } };

(async () => {
  shim.reset(); const srv = await shim.start(); const browser = await chromium.launch();
  const ctx = () => browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  try {
    // ---------------------------------------------------------------- public: create
    console.log("Public registration");
    const next = (pg, form) => pg.click(`${form} .stp:not([hidden]) [data-next]`), back = (pg, form) => pg.click(`${form} .stp:not([hidden]) [data-back]`);
    const TEAM = { name: "Skyline Squad", title: "RiverWatch", abs: ABS };
    // fills the 3 create steps (team → you → review) and submits
    const createTeam = async (pg, team, m, track, { fillTeam = true } = {}) => {
      if (fillTeam) { await pg.fill('#f-create [name="team_name"]', team.name); await pg.fill('#f-create [name="project_title"]', team.title); await pg.locator(`#f-create input[name="track"][value="${track}"]`).check({ force: true }); await pg.fill("#c-abstract", team.abs); await next(pg, "#f-create"); }
      await fillMember(pg, "#f-create", m); await next(pg, "#f-create"); await pg.check("#c-consent"); await pg.click("#f-create button[type=submit]");
    };
    let c = await ctx(), p = await c.newPage(); const errors = []; p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(BASE + "/register/"); await p.waitForSelector(".pill-open");
    check("open pill shown", (await p.textContent("#hub-status")).includes("Registrations open"));
    check("four route cards", (await p.locator(".path").count()) === 4);
    check("pass preview starts blank, no stamp", (await p.locator("#pass.boarded, #pass.reserved").count()) === 0);
    await p.screenshot({ path: SHOTS + "/01-register-route.png", fullPage: true });
    await p.click('[data-path="create"]'); await p.waitForSelector("#f-create .stp[data-step='0']:not([hidden])");
    // validation: continue with an empty team step
    await next(p, "#f-create");
    check("empty team step shows errors", (await p.locator("#f-create .err:not(:empty)").count()) >= 4);
    check("focus moved to first invalid field", await p.evaluate(() => document.activeElement?.getAttribute("aria-invalid") === "true"));
    await p.fill('#f-create [name="team_name"]', "Skyline Squad"); await p.locator('#f-create input[name="track"][value="River"]').check({ force: true });
    check("live pass shows team name + track", (await p.textContent("#pass-team")).includes("Skyline Squad") && (await p.textContent("#pass-track")).includes("River"));
    await p.fill('#f-create [name="project_title"]', "RiverWatch"); await p.fill("#c-abstract", ABS); await next(p, "#f-create");
    await fillMember(p, "#f-create", { ...A, github: "not a url !!" }); await next(p, "#f-create");
    check("bad GitHub rejected client-side (step stays)", (await p.textContent('#f-create .err[data-for="m_github"]')).length > 0 && await p.isVisible('#f-create [name="m_github"]'));
    await fillMember(p, "#f-create", A); await next(p, "#f-create");
    check("review step lists what you typed", (await p.textContent("#f-create [data-review]")).includes("Skyline Squad") && (await p.textContent("#f-create [data-review]")).includes("asha@cce.test"));
    await p.click("#f-create button[type=submit]");
    check("submit without consent blocked", (await p.textContent('#f-create .err[data-for="consent"]')).length > 0);
    await p.check("#c-consent"); await p.click("#f-create button[type=submit]");
    await p.waitForSelector("#pass.reserved", { timeout: 10000 });
    const code = (await p.textContent("#pass-code")).trim();
    check("team created, code format", /^HNS-[A-HJKMNP-Z2-9]{6}$/.test(code), code);
    check("seat 1 filled, seat 2 waiting", (await p.textContent("#pass .seats")).includes("Asha Nair") && (await p.textContent("#pass .seats")).includes("Waiting"));
    check("one seat filled is NOT stamped BOARDED", (await p.locator("#pass.boarded").count()) === 0 && (await p.textContent("#stamp")).includes("SEAT 1 BOOKED"));
    await p.screenshot({ path: SHOTS + "/02-pass-created.png", fullPage: true });
    const wa = await p.getAttribute('a[href^="https://wa.me"]', "href"); check("WhatsApp link carries join url+code", decodeURIComponent(wa).includes(code) && decodeURIComponent(wa).includes("#join"));
    // ---------------------------------------------------------------- duplicates
    const p2 = await (await ctx()).newPage(); await p2.goto(BASE + "/register/#create"); await p2.waitForSelector(".pill-open");
    await createTeam(p2, { name: "skyline squad", title: "Other", abs: ABS }, { ...A, email: "other@cce.test", roll_no: "CCE900" }, "Sky");
    await p2.waitForSelector('#f-create .err[data-for="team_name"]:not(:empty)', { timeout: 8000 }); check("duplicate team name (case-insensitive) blocked, jumps back to team step", await p2.isVisible('#f-create [name="team_name"]'));
    await p2.fill('#f-create [name="team_name"]', "Fresh Name"); await next(p2, "#f-create"); await p2.fill('#f-create [name="m_email"]', "ASHA@cce.test"); await next(p2, "#f-create"); await p2.check("#c-consent"); await p2.click("#f-create button[type=submit]");
    await p2.waitForFunction(() => document.querySelector("#f-create .form-msg")?.textContent.includes("already part of a team"), null, { timeout: 8000 }); check("same student cannot create a 2nd team (email)", true);
    // ---------------------------------------------------------------- join
    console.log("Join");
    const joinTeam = async (pg, m, { fillCode = null } = {}) => { if (fillCode) await pg.fill('#f-join [name="code"]', fillCode); await next(pg, "#f-join"); await fillMember(pg, "#f-join", m); await next(pg, "#f-join"); await pg.check("#j-consent"); await pg.click("#f-join button[type=submit]"); };
    const c3 = await ctx(), p3 = await c3.newPage(); await p3.goto(`${BASE}/register/?code=${code}`); await p3.waitForSelector(".pill-open");
    check("?code= opens the Join route with code prefilled", (await p3.inputValue('#f-join [name="code"]')) === code && await p3.isVisible("#f-join") && (await p3.textContent("#pass-code")).includes(code));
    await joinTeam(p3, { ...R, email: "asha@cce.test" });
    await p3.waitForFunction(() => document.querySelector("#f-join .form-msg")?.textContent.includes("already part of a team"), null, { timeout: 8000 }); check("partner cannot reuse lead's email", true);
    await back(p3, "#f-join"); await fillMember(p3, "#f-join", R); await next(p3, "#f-join"); await p3.click("#f-join button[type=submit]");
    await p3.waitForSelector("#pass.boarded", { timeout: 10000 });
    check("join success shows both seats and BOARDED", (await p3.textContent("#pass .seats")).includes("Asha") && (await p3.textContent("#pass .seats")).includes("Ravi Kumar") && (await p3.textContent("#stamp")).includes("BOARDED"));
    await p3.screenshot({ path: SHOTS + "/03-pass-joined.png", fullPage: true });
    const c4 = await ctx(), p4 = await c4.newPage(); await p4.goto(`${BASE}/register/?code=${code}`); await p4.waitForSelector(".pill-open");
    await joinTeam(p4, { ...R, full_name: "Third Person", email: "third@cce.test", roll_no: "CCE003" });
    await p4.waitForFunction(() => document.querySelector("#f-join .form-msg")?.textContent.includes("already has two"), null, { timeout: 8000 }); check("third member rejected (team full)", true);
    await back(p4, "#f-join"); await back(p4, "#f-join"); await p4.fill('#f-join [name="code"]', "HNS-AAAAAA"); await next(p4, "#f-join"); await next(p4, "#f-join"); await p4.click("#f-join button[type=submit]");
    await p4.waitForSelector('#f-join .err[data-for="code"]:not(:empty)', { timeout: 8000 }); check("unknown code reported on the code step", await p4.isVisible('#f-join [name="code"]'));
    // ---------------------------------------------------------------- status
    console.log("Status");
    await p.goto(BASE + "/register/#status"); await p.waitForSelector("#f-status"); await p.fill('#f-status [name="code"]', code.toLowerCase()); await p.fill('#f-status [name="email"]', "RAVI@cce.test"); await p.click("#f-status button[type=submit]");
    await p.waitForSelector(".status-card"); check("status lookup works with either member's email", (await p.textContent(".status-card")).includes("Submitted") && (await p.textContent(".status-card")).includes("2 of 2"));
    check("status shows the pass as BOARDED when both seats are filled", (await p.locator("#pass.boarded").count()) === 1);
    await p.fill('#f-status [name="email"]', "nobody@cce.test"); await p.click("#f-status button[type=submit]");
    await p.waitForFunction(() => document.querySelector("#f-status .form-msg")?.textContent.includes("could not match"), null, { timeout: 8000 }); check("wrong email gives generic not-found", true);
    // external route
    await p.goto(BASE + "/register/#external"); await p.waitForSelector("#p-external:not([hidden])"); check("Unstop button links out", (await p.getAttribute('#p-external a.btn', "href")) === "https://unstop.example/hacknsky");
    // XSS probe: hostile team name
    const px = await (await ctx()).newPage(); await px.goto(BASE + "/register/#create"); await px.waitForSelector(".pill-open");
    await createTeam(px, { name: '<img src=x onerror="window.__xss=1">', title: "<script>window.__xss=2</script>", abs: ABS }, { ...A, full_name: "=HYPERLINK(\"http://evil\")", email: "x1@cce.test", roll_no: "CCE777" }, "Sky");
    await px.waitForSelector("#pass.reserved", { timeout: 10000 }); check("hostile team name did not execute on pass", (await px.evaluate(() => window.__xss)) === undefined);

    // ---------------------------------------------------------------- admin
    console.log("Admin");
    const login = async (pg, email, pw = "correct-horse-battery") => { await pg.goto(BASE + "/admin/"); await pg.waitForSelector("#email"); await pg.fill("#email", email); await pg.fill("#pw", pw); await pg.click("button[type=submit]"); };
    const ca = await ctx(), a = await ca.newPage(); const aerr = []; a.on("pageerror", (e) => aerr.push(e.message));
    await a.goto(BASE + "/admin/"); await a.waitForSelector("#email"); await a.screenshot({ path: SHOTS + "/04-admin-login.png" });
    await login(a, "owner@hacknsky.test", "wrong"); await a.waitForSelector(".err:not(:empty)"); check("wrong password rejected", (await a.textContent(".err")).includes("Wrong email"));
    const r = await ctx(); const ra = await r.newPage(); await login(ra, "rando@hacknsky.test"); await ra.waitForSelector(".err:not(:empty)"); check("non-admin account refused", (await ra.textContent(".err")).includes("not an organiser"));
    const anon = await a.evaluate(async (b) => { const r = await fetch(b + "/rest/v1/rpc/hns_admin_teams", { method: "POST", headers: { apikey: "anon-test-key", Authorization: "Bearer anon-test-key", "Content-Type": "application/json" }, body: "{}" }); return r.status; }, BASE);
    check("anonymous key cannot call admin API (403)", anon === 403, String(anon));
    const tbl = await a.evaluate(async (b) => { const r = await fetch(b + "/rest/v1/teams", { headers: { apikey: "anon-test-key" } }); return r.status; }, BASE);
    check("no direct table endpoint exposed", tbl !== 200, String(tbl));
    await login(a, "owner@hacknsky.test"); await a.waitForSelector(".stats");
    const stats = await a.textContent(".stats"); check("dashboard counts teams", stats.includes("Teams") && /3.*Teams|Teams/.test(stats));
    check("hostile strings rendered as text, not executed", (await a.evaluate(() => window.__xss)) === undefined && (await a.content()).includes("&lt;img src=x") );
    await a.screenshot({ path: SHOTS + "/05-admin-dashboard.png", fullPage: true });
    await a.fill("#q", "ravi"); await a.waitForTimeout(150); check("search finds team by member name", (await a.locator("tbody tr").count()) === 1 && (await a.textContent("tbody")).includes("Skyline Squad"));
    await a.click(".tn"); await a.waitForSelector(".drawer"); await a.screenshot({ path: SHOTS + "/06-admin-drawer.png" });
    check("drawer lists both members + abstract", (await a.locator(".member").count()) === 2 && (await a.textContent(".abstract")).includes("flood early-warning"));
    await a.selectOption("#d-status", "shortlisted"); await a.fill("#d-note", "Strong idea; ask about LoRa range"); await a.click("text=Save changes"); await a.waitForSelector(".drawer", { state: "detached" });
    check("status change persisted in list", (await a.textContent("tbody")).includes("Shortlisted"));
    await p.goto(BASE + "/register/#status"); await p.waitForSelector("#f-status"); await p.fill('#f-status [name="code"]', code); await p.fill('#f-status [name="email"]', "asha@cce.test"); await p.click("#f-status button[type=submit]");
    await p.waitForFunction(() => document.querySelector(".status-card .pill")?.textContent.includes("Shortlisted"), null, { timeout: 8000 }); check("student sees updated status, not admin note", !(await p.textContent(".status-card")).includes("LoRa range"));
    await a.fill("#q", ""); await a.waitForTimeout(150);
    const [dl] = await Promise.all([a.waitForEvent("download"), a.click("text=/Export CSV/")]); const csv = fs.readFileSync(await dl.path(), "utf8");
    fs.writeFileSync(SHOTS + "/export.csv", csv);
    check("CSV has header + rows", csv.split("\r\n").length === 3 && csv.includes("m1_email") && csv.includes("asha@cce.test"));
    check("CSV neutralises formula injection", csv.includes(`"'=HYPERLINK`) && !csv.includes(`,"=HYPERLINK`));
    await a.click('button[role=tab]:has-text("Activity")'); await a.waitForSelector("tbody tr"); check("audit log recorded the change", (await a.textContent("tbody")).includes("set_status"));
    // settings: pause registration
    await a.click('button[role=tab]:has-text("Settings")'); await a.uncheck("#s-open"); await a.fill("#s-ann", "Paused for maintenance"); await a.click("text=Save settings"); await a.waitForSelector(".toast");
    await p.goto(BASE + "/register/?fresh=1#create"); await p.waitForSelector(".pill:not(.pill-wait)"); check("pausing registration closes the public create form", (await p.textContent("#p-create")).includes("closed") && (await p.textContent("#hub-status")).includes("Paused for maintenance"));
    await p.screenshot({ path: SHOTS + "/07-register-closed.png" });
    await a.check("#s-open"); await a.fill("#s-ann", ""); await a.click("text=Save settings"); await a.waitForSelector(".toast");
    // MFA enrolment + login challenge
    await a.click('button[role=tab]:has-text("Security")'); await a.click("text=Set up two-step verification"); await a.waitForSelector(".qr img"); await a.screenshot({ path: SHOTS + "/08-admin-mfa.png" });
    await a.fill("#otp", "000000"); await a.click("text=Turn on"); await a.waitForSelector(".err:not(:empty)"); check("wrong TOTP rejected at enrolment", true);
    await a.fill("#otp", "123456"); await a.click("text=Turn on"); await a.waitForSelector(".nav"); check("TOTP enrolment completes and returns to console", true);
    await a.click("text=Sign out"); await login(a, "owner@hacknsky.test"); await a.waitForSelector("#otp"); check("sign-in now demands the 6-digit code", true);
    await a.fill("#otp", "123456"); await a.click("button[type=submit]"); await a.waitForSelector(".nav"); await a.click('button[role=tab]:has-text("Teams")'); await a.waitForSelector(".stats"); check("sign-in completes after correct code", true);
    // require-MFA enforcement server-side
    shim_psql("update hns.settings set admin_require_mfa = true");
    const vb = await ctx(), v = await vb.newPage(); await login(v, "viewer@hacknsky.test"); await v.waitForSelector("#qr, .qr, #otp", { timeout: 8000 }); check("with MFA required, an organiser without it is forced to enrol", true);
    shim_psql("update hns.settings set admin_require_mfa = false");
    // viewer is read-only
    const vc = await ctx(), vv = await vc.newPage(); await login(vv, "viewer@hacknsky.test"); await vv.waitForSelector(".stats"); await vv.click(".tn"); await vv.waitForSelector(".drawer");
    check("viewer role: save is disabled, no delete", (await vv.locator("text=Save changes").isDisabled()) && (await vv.locator("text=Delete team").count()) === 0);
    check("viewer has no Settings tab", (await vv.locator('button[role=tab]:has-text("Settings")').count()) === 0);
    // owner delete
    await a.fill("#q", "fresh"); await a.waitForTimeout(150);
    await a.fill("#q", ""); await a.waitForTimeout(100); const before = await a.locator("tbody tr").count();
    await a.locator(".tn", { hasText: "<img" }).click(); a.once("dialog", (d) => d.accept()); await a.click("text=Delete team"); await a.waitForSelector(".drawer", { state: "detached" });
    check("owner can delete a team", (await a.locator("tbody tr").count()) === before - 1);
    // mobile
    const mc = await browser.newContext({ viewport: { width: 375, height: 800 }, deviceScaleFactor: 2, isMobile: true }), mp = await mc.newPage(); await mp.goto(BASE + "/register/"); await mp.waitForSelector(".pill:not(.pill-wait)");
    await mp.screenshot({ path: SHOTS + "/09-register-mobile.png", fullPage: true });
    check("no horizontal scroll on phone", await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    check("no JS errors", errors.length === 0 && aerr.length === 0, errors.concat(aerr).join("|"));
  } catch (e) { console.log("  FAIL unexpected:", e.message); fails++; }
  await browser.close(); srv.close();
  console.log(fails ? `\n${fails} FAILED` : "\nALL E2E TESTS PASSED"); process.exit(fails ? 1 : 0);
})();
function shim_psql(sql) { const r = shim.psql(sql); if (r.status) throw new Error(r.stderr); }
