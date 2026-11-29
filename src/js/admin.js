// Organiser console. Talks only to the admin_* database functions; the database decides who may do what.
// All data is rendered with textContent (never innerHTML) so a hostile registration cannot run script here.
import { CONFIG } from "./config.js";
import { configured, rpc, auth } from "./api.js";

const app = document.getElementById("app");
const SKEY = "hns-admin-session", IDLE_MS = 30 * 60 * 1000;
const STATUSES = [["incomplete", "Waiting for partner"], ["submitted", "Submitted"], ["under_review", "Under review"], ["shortlisted", "Shortlisted"], ["selected", "Selected"],
  ["not_selected", "Not selected"], ["deposit_pending", "Deposit pending"], ["deposit_verified", "Deposit verified"], ["confirmed", "Confirmed"], ["withdrawn", "Withdrawn"]];
const SLABEL = Object.fromEntries(STATUSES);
const PASSED = new Set(["shortlisted", "selected", "deposit_pending", "deposit_verified", "confirmed"]);

// ---- tiny DOM helper -----------------------------------------------------------------
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v; else if (k === "on") for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === "text") el.textContent = v; else if (k in el && k !== "list") el[k] = v; else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
const safeUrl = (u) => (/^https:\/\//i.test(u || "") ? u : null);
const when = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "—");
const toast = (msg, bad = false) => { const t = h("div", { class: "toast" + (bad ? " bad" : ""), text: msg }); document.getElementById("toasts").append(t); setTimeout(() => t.remove(), 3500); };
const mount = (...kids) => { app.replaceChildren(...kids); app.focus({ preventScroll: true }); };

// ---- session -------------------------------------------------------------------------
let session = null, lastActive = Date.now();
const save = (s) => { session = s ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), email: s.user?.email || session?.email } : null; try { session ? sessionStorage.setItem(SKEY, JSON.stringify(session)) : sessionStorage.removeItem(SKEY); } catch { /* storage blocked */ } };
const load = () => { try { session = JSON.parse(sessionStorage.getItem(SKEY) || "null"); } catch { session = null; } };
async function token() {
  if (!session) return null;
  if (session.expires_at - 60 < Date.now() / 1000) { const r = await auth.refresh(session.refresh_token); if (r.error) { await logout("Your session expired. Please sign in again."); return null; } save(r); }
  return session.access_token;
}
async function api(fn, args) {
  lastActive = Date.now();
  const t = await token(); if (!t) return { ok: false, error: "no_session" };
  let r = await rpc(fn, args, t);
  if (r.error === "unauthorized") { const rr = await auth.refresh(session.refresh_token); if (rr.error) { await logout("Your session expired. Please sign in again."); return r; } save(rr); r = await rpc(fn, args, session.access_token); }
  return r;
}
async function logout(msg) { const t = session?.access_token; save(null); viewLogin(msg); if (t) { try { await auth.signOut(t); } catch { /* ignore */ } } } // clear locally first, revoke after
setInterval(() => { if (session && Date.now() - lastActive > IDLE_MS) logout("Signed out after 30 minutes of inactivity."); }, 30000);
["pointerdown", "keydown"].forEach((e) => addEventListener(e, () => { lastActive = Date.now(); }, { passive: true }));

// ---- login ---------------------------------------------------------------------------
function brand() { return h("img", { src: "/assets/hacknsky-lockup.webp", alt: "HACKnSKY", width: 950, height: 417 }); }
function viewLogin(msg) {
  const err = h("p", { class: "err", role: "alert", text: msg || "" }), btn = h("button", { class: "btn", type: "submit", text: "Sign in" });
  const email = h("input", { type: "email", id: "email", autocomplete: "username", required: true }), pw = h("input", { type: "password", id: "pw", autocomplete: "current-password", required: true });
  const form = h("form", { class: "stack", on: { submit: async (e) => {
    e.preventDefault(); btn.disabled = true; err.textContent = "";
    const r = await auth.signIn(email.value.trim(), pw.value); pw.value = "";
    if (r.error) { btn.disabled = false; err.textContent = r.error === "invalid_credentials" ? "Wrong email or password." : r.error === "rate_limited" ? "Too many attempts. Wait a few minutes." : r.error === "network" ? "Could not reach the server." : "Sign-in failed."; return; }
    save(r);
    const factor = (r.user?.factors || []).find((f) => f.factor_type === "totp" && f.status === "verified");
    if (factor) return viewMfa(factor.id);
    afterAuth();
  } } },
    h("div", {}, h("label", { for: "email", text: "Email" }), email), h("div", {}, h("label", { for: "pw", text: "Password" }), pw), err, btn,
    h("p", { class: "hint", text: "or" }), h("button", { class: "btn ghost", type: "button", text: "Continue with Google", on: { click: () => auth.signInWithGoogle(location.origin + "/admin/") } }));
  mount(h("div", { class: "login" }, h("div", { class: "login-card" }, brand(), h("h1", { text: "Organiser console" }), h("p", { text: "Authorised organisers only. Activity is logged." }), form)));
  email.focus();
}
function oauthReturn() {
  const q = new URLSearchParams(location.hash.replace(/^#/, ""));
  if (!q.get("access_token") && !q.get("error")) return false;
  history.replaceState(null, "", location.pathname + location.search);
  if (q.get("error")) { viewLogin(q.get("error_description") || "Google sign-in failed. Please try again."); return true; }
  save({ access_token: q.get("access_token"), refresh_token: q.get("refresh_token"), expires_in: Number(q.get("expires_in")) || 3600 });
  afterAuth(); return true;
}
function viewMfa(factorId, enrolling) {
  const code = h("input", { type: "text", id: "otp", inputMode: "numeric", autocomplete: "one-time-code", maxLength: 6, pattern: "[0-9]{6}", required: true }), err = h("p", { class: "err", role: "alert" });
  const form = h("form", { class: "stack", on: { submit: async (e) => {
    e.preventDefault(); err.textContent = "";
    const ch = await auth.challenge(session.access_token, factorId); if (ch.error) { err.textContent = "Could not start verification."; return; }
    const v = await auth.verify(session.access_token, factorId, ch.id, code.value.trim());
    if (v.error) { err.textContent = "That code is not right. Try the current one."; code.value = ""; return; }
    save(v); if (enrolling) toast("Two-step verification is on for this account."); afterAuth();
  } } }, h("div", {}, h("label", { for: "otp", text: "6-digit code from your authenticator app" }), code), err, h("button", { class: "btn", type: "submit", text: "Verify" }),
    h("button", { class: "btn ghost", type: "button", text: "Cancel", on: { click: () => logout() } }));
  mount(h("div", { class: "login" }, h("div", { class: "login-card" }, brand(), h("h1", { text: "Two-step verification" }), form)));
  code.focus();
}
async function viewEnroll() {
  const r = await auth.enrollTotp(session.access_token);
  if (r.error) { toast("Could not start setup: " + r.error, true); return afterAuth(); }
  const qr = r.totp?.qr_code || "", src = qr.startsWith("data:") ? qr : "data:image/svg+xml;utf-8," + encodeURIComponent(qr);
  const code = h("input", { type: "text", id: "otp", inputMode: "numeric", autocomplete: "one-time-code", maxLength: 6, required: true }), err = h("p", { class: "err", role: "alert" });
  const form = h("form", { class: "stack", on: { submit: async (e) => {
    e.preventDefault(); err.textContent = "";
    const ch = await auth.challenge(session.access_token, r.id); if (ch.error) { err.textContent = "Could not start verification."; return; }
    const v = await auth.verify(session.access_token, r.id, ch.id, code.value.trim());
    if (v.error) { err.textContent = "That code is not right. Check your phone’s clock and try again."; return; }
    save(v); toast("Two-step verification enabled."); afterAuth();
  } } }, h("div", {}, h("label", { for: "otp", text: "Enter the 6-digit code to finish" }), code), err, h("button", { class: "btn", type: "submit", text: "Turn on" }), h("button", { class: "btn ghost", type: "button", text: "Cancel", on: { click: () => afterAuth() } }));
  mount(h("div", { class: "login" }, h("div", { class: "login-card" }, brand(), h("h1", { text: "Set up two-step verification" }),
    h("p", { text: "Scan this with an authenticator app (Google Authenticator, Authy, 1Password…)." }), h("div", { class: "qr" }, h("img", { src, alt: "QR code for your authenticator app", width: 176, height: 176 })),
    h("p", { class: "hint", text: "Can’t scan? Enter this key:" }), h("p", { class: "secret", text: r.totp?.secret || "" }), form)));
}

// ---- after sign-in ---------------------------------------------------------------------
async function afterAuth() {
  mount(h("p", { class: "boot", text: "Loading…" }));
  const me = await api("hns_admin_me", {});
  if (me.error) return logout(me.error === "network" ? "Could not reach the server." : "Sign-in problem. Please try again.");
  if (me.needs_mfa) {
    const user = await auth.user(session.access_token), f = (user?.factors || []).find((x) => x.factor_type === "totp" && x.status === "verified");
    if (f) return viewMfa(f.id); return viewEnroll();
  }
  if (!me.is_admin) return logout("This account is not an organiser. Ask an owner to add you.");
  Console.me = me; Console.tab = Console.tab || "teams"; await Console.reload(); Console.render();
}

// ---- console ---------------------------------------------------------------------------
const Console = {
  me: null, tab: "teams", teams: [], settings: null, audit: [], q: "", fStatus: "", fTrack: "", onlyComplete: false, sort: "new",
  async reload() {
    const r = await api("hns_admin_teams", {});
    if (!r.ok) { toast(r.error === "forbidden" ? "Access denied." : "Could not load teams.", true); if (r.error === "forbidden") return logout("Access denied."); return; }
    this.teams = r.teams; this.settings = r.settings;
  },
  render() {
    const can = this.me.role !== "viewer", owner = this.me.role === "owner";
    const tabs = [["teams", "Teams"], ["activity", "Activity"], ...(owner ? [["settings", "Settings"]] : []), ["security", "Security"]];
    const nav = h("div", { class: "nav", role: "tablist" }, tabs.map(([id, label]) => h("button", { role: "tab", "aria-selected": String(this.tab === id), text: label, on: { click: async () => { this.tab = id; if (id === "activity") await this.loadAudit(); this.render(); } } })));
    const top = h("header", { class: "top" }, brand(), h("div", { class: "sp" }), h("span", { class: "who" }, this.me.email, h("span", { class: "role", text: this.me.role })),
      h("button", { class: "btn ghost sm", text: "Refresh", on: { click: async () => { await this.reload(); this.render(); toast("Refreshed"); } } }), h("button", { class: "btn ghost sm", text: "Sign out", on: { click: () => logout() } }));
    const body = this.tab === "teams" ? this.viewTeams(can, owner) : this.tab === "activity" ? this.viewActivity() : this.tab === "settings" ? this.viewSettings() : this.viewSecurity();
    mount(top, nav, h("main", {}, body));
  },
  async loadAudit() { const r = await api("hns_admin_audit", { p_limit: 200 }); this.audit = r.ok ? r.rows : []; },

  // ---------- Teams
  filtered() {
    const q = this.q.trim().toLowerCase();
    let rows = this.teams.filter((t) => (!this.fStatus || t.status === this.fStatus) && (!this.fTrack || t.track === this.fTrack) && (!this.onlyComplete || t.members.length === 2) &&
      (!q || [t.team_name, t.code, t.project_title, ...t.members.flatMap((m) => [m.full_name, m.email, m.roll_no, m.phone])].some((x) => String(x || "").toLowerCase().includes(q))));
    const by = { new: (a, b) => b.created_at.localeCompare(a.created_at), old: (a, b) => a.created_at.localeCompare(b.created_at), name: (a, b) => a.team_name.localeCompare(b.team_name), status: (a, b) => a.status.localeCompare(b.status) };
    return rows.sort(by[this.sort]);
  },
  viewTeams(can, owner) {
    const T = this.teams, complete = T.filter((t) => t.members.length === 2).length, people = T.reduce((n, t) => n + t.members.length, 0);
    const stat = (n, label, cls = "") => h("div", { class: "stat " + cls }, h("b", { text: n }), h("span", { text: label }));
    const state = this.settings ? regState(this.settings) : null;
    const tracks = [...new Set(T.map((t) => t.track))].sort();
    const count = (key, val) => T.filter((t) => t[key] === val).length;
    const bars = (items, max) => items.map(([l, n]) => h("div", { class: "bar" }, h("span", { text: l }), h("i", { style: `width:${max ? Math.max(2, (n / max) * 100) : 0}%` }), h("span", { text: n })));
    const stRows = STATUSES.map(([k, l]) => [l, count("status", k)]).filter(([, n]) => n), trRows = tracks.map((k) => [k, count("track", k)]);
    const days = {}; T.forEach((t) => { const d = t.created_at.slice(0, 10); days[d] = (days[d] || 0) + 1; });
    const dk = Object.keys(days).sort(), W = 300, Hh = 70, mx = Math.max(1, ...Object.values(days));
    const NS = "http://www.w3.org/2000/svg", svgEl = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
    let spark;
    if (dk.length) {
      spark = svgEl("svg", { class: "spark", viewBox: `0 0 ${W} ${Hh}`, role: "img", "aria-label": "Registrations per day" });
      dk.forEach((d, i) => { const bw = W / Math.max(dk.length, 12), bh = Math.max(3, (days[d] / mx) * (Hh - 8)), r = svgEl("rect", { x: i * bw + 1, y: Hh - bh, width: Math.max(2, bw - 2), height: bh, fill: "#c6f04e" }), tt = svgEl("title"); tt.textContent = `${d}: ${days[d]}`; r.append(tt); spark.append(r); });
    } else spark = h("p", { class: "hint", text: "No registrations yet." });
    const rows = this.filtered();
    const sel = (opts, val, on, label) => h("select", { "aria-label": label, on: { change: (e) => on(e.target.value) } }, opts.map(([v, l]) => h("option", { value: v, text: l, selected: v === val })));
    const table = h("div", { class: "tablewrap" }, rows.length ? h("table", {}, h("thead", {}, h("tr", {}, ["Team", "Track", "Members", "Status", "Registered"].map((c) => h("th", { scope: "col", text: c })))),
      h("tbody", {}, rows.map((t) => h("tr", {}, h("td", {}, h("button", { class: "tn", text: t.team_name, on: { click: () => this.openTeam(t.id) } }), h("div", { class: "mono", text: t.code })),
        h("td", { text: t.track }), h("td", {}, t.members.map((m) => h("div", { text: m.full_name })), t.members.length < 2 ? h("div", { class: "mono", text: "seat 2 open" }) : null),
        h("td", {}, h("span", { class: "badge s-" + t.status, text: SLABEL[t.status] || t.status })), h("td", { text: when(t.created_at) }))))) : h("p", { class: "empty", text: T.length ? "No teams match these filters." : "No registrations yet." }));
    return h("div", {},
      state ? h("p", { class: "banner " + (state === "open" ? "ok" : "bad"), text: state === "open" ? "Christ College registration is open." : state === "soon" ? "Registration has not opened yet." : "Registration is closed or paused." }) : null,
      h("div", { class: "stats" }, stat(T.length, "Teams", ""), stat(complete, "Complete (2 of 2)", "g"), stat(T.length - complete, "Waiting for partner", "w"), stat(people, "Students", "b"), stat(T.filter((t) => PASSED.has(t.status)).length, "Shortlisted or beyond", "g"), stat(count("status", "confirmed"), "Confirmed", "g")),
      h("div", { class: "charts" }, h("div", { class: "chart" }, h("h3", { text: "By status" }), ...bars(stRows, Math.max(1, ...stRows.map((r) => r[1])))), h("div", { class: "chart" }, h("h3", { text: "By track" }), ...bars(trRows, Math.max(1, ...trRows.map((r) => r[1])))), h("div", { class: "chart" }, h("h3", { text: "Registrations per day" }), spark)),
      h("div", { class: "tools" },
        h("div", { class: "grow" }, h("label", { for: "q", text: "Search" }), h("input", { type: "search", id: "q", value: this.q, placeholder: "Team, code, name, email, roll no, phone", on: { input: (e) => { this.q = e.target.value; this.rerenderTable(); } } })),
        h("div", {}, h("label", { text: "Status" }), sel([["", "All"], ...STATUSES], this.fStatus, (v) => { this.fStatus = v; this.render(); }, "Status")),
        h("div", {}, h("label", { text: "Track" }), sel([["", "All"], ...tracks.map((k) => [k, k])], this.fTrack, (v) => { this.fTrack = v; this.render(); }, "Track")),
        h("div", {}, h("label", { text: "Sort" }), sel([["new", "Newest"], ["old", "Oldest"], ["name", "Team name"], ["status", "Status"]], this.sort, (v) => { this.sort = v; this.render(); }, "Sort")),
        h("label", { class: "chk" }, h("input", { type: "checkbox", checked: this.onlyComplete, on: { change: (e) => { this.onlyComplete = e.target.checked; this.render(); } } }), "Complete teams only"),
        h("button", { class: "btn ghost", id: "export-btn", text: "Export CSV (" + rows.length + ")", on: { click: () => this.exportCsv(this.filtered()) } })),
      h("div", { id: "table-slot" }, table));
  },
  rerenderTable() { const slot = document.getElementById("table-slot"); if (!slot) return; const keep = document.activeElement; const fresh = this.viewTeams(true, true); slot.replaceChildren(...fresh.querySelector("#table-slot").childNodes); const eb = document.getElementById("export-btn"); if (eb) eb.textContent = fresh.querySelector("#export-btn").textContent; if (keep && keep.id === "q") keep.focus(); },
  exportCsv(rows) {
    // CSV injection guard: cells that start with = + - @ tab or CR are prefixed with an apostrophe.
    const cell = (v) => { v = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(v) && !/^\+[0-9]+$/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    const mcols = ["full_name", "email", "phone", "department", "year", "roll_no", "github", "linkedin"];
    const head = ["code", "team_name", "project_title", "track", "status", "created_at", "completed_at", "admin_note", "abstract", ...[1, 2].flatMap((n) => mcols.map((c) => `m${n}_${c}`))];
    const lines = [head.map(cell).join(",")];
    for (const t of rows) lines.push([t.code, t.team_name, t.project_title, t.track, t.status, t.created_at, t.completed_at, t.admin_note, t.abstract, ...[0, 1].flatMap((i) => mcols.map((c) => t.members[i]?.[c]))].map(cell).join(","));
    const url = URL.createObjectURL(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" })), a = h("a", { href: url, download: `hacknsky-teams-${new Date().toISOString().slice(0, 10)}.csv` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500); toast("Exported " + rows.length + " teams");
  },
  openTeam(id) {
    const t = this.teams.find((x) => x.id === id); if (!t) return;
    const can = this.me.role !== "viewer", owner = this.me.role === "owner", opener = document.activeElement;
    const close = () => { scrim.remove(); dr.remove(); opener?.focus?.(); removeEventListener("keydown", esc); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    const status = h("select", { id: "d-status", disabled: !can }, STATUSES.map(([v, l]) => h("option", { value: v, text: l, selected: v === t.status })));
    const note = h("textarea", { id: "d-note", rows: 3, maxLength: 1000, disabled: !can, value: t.admin_note || "" });
    const link = (href, text) => (safeUrl(href) ? h("a", { href, text, target: "_blank", rel: "noopener noreferrer" }) : text || "—");
    const member = (m) => h("div", { class: "member" }, h("h4", { text: `Seat ${m.seat}: ${m.full_name}` }), h("dl", {},
      h("dt", { text: "Email" }), h("dd", {}, h("a", { href: "mailto:" + m.email, text: m.email })), h("dt", { text: "Phone" }), h("dd", {}, h("a", { href: "tel:" + m.phone, text: m.phone })),
      h("dt", { text: "Roll no." }), h("dd", { text: m.roll_no }), h("dt", { text: "Department" }), h("dd", { text: `${m.department} · year ${m.year}` }),
      h("dt", { text: "GitHub" }), h("dd", {}, link(m.github, m.github)), h("dt", { text: "LinkedIn" }), h("dd", {}, m.linkedin ? link(m.linkedin, m.linkedin) : "—"), h("dt", { text: "Joined" }), h("dd", { text: when(m.created_at) })));
    const saveBtn = h("button", { class: "btn", text: "Save changes", disabled: !can, on: { click: async () => {
      saveBtn.disabled = true; const r = await api("hns_admin_set_status", { p_team: t.id, p_status: status.value, p_note: note.value });
      if (r.ok) { toast("Saved"); await this.reload(); close(); this.render(); } else { saveBtn.disabled = false; toast(r.error === "read_only" ? "You have read-only access." : "Could not save.", true); }
    } } });
    const actions = h("div", { class: "row" }, saveBtn,
      can && t.members.length === 2 ? h("button", { class: "btn ghost", text: "Remove partner (reopen seat 2)", on: { click: async () => { if (!confirm(`Remove ${t.members[1].full_name} from “${t.team_name}” and reopen the team?`)) return; const r = await api("hns_admin_remove_partner", { p_team: t.id }); if (r.ok) { toast("Partner removed"); await this.reload(); close(); this.render(); } else toast("Could not remove.", true); } } }) : null,
      owner ? h("button", { class: "btn danger", text: "Delete team", on: { click: async () => { if (!confirm(`Permanently delete “${t.team_name}” and its members? This cannot be undone.`)) return; const r = await api("hns_admin_delete_team", { p_team: t.id }); if (r.ok) { toast("Team deleted"); await this.reload(); close(); this.render(); } else toast("Could not delete.", true); } } }) : null);
    const dr = h("aside", { class: "drawer", role: "dialog", "aria-modal": "true", "aria-label": "Team " + t.team_name },
      h("button", { class: "x", "aria-label": "Close", text: "×", on: { click: close } }), h("p", { class: "mono", text: t.code }), h("h2", { text: t.team_name }),
      h("p", {}, t.project_title, " · ", h("b", { text: t.track + " track" })),
      h("div", { class: "form2 sec" }, h("div", {}, h("label", { for: "d-status", text: "Status" }), status), h("div", { class: "wide" }, h("label", { for: "d-note", text: "Internal note (never shown to students)" }), note)), actions,
      h("div", { class: "sec" }, h("h3", { text: "Members" }), t.members.map(member), t.members.length < 2 ? h("p", { class: "hint", text: "Seat 2 is still open. The partner joins with the team code." }) : null),
      h("div", { class: "sec" }, h("h3", { text: "Abstract" }), h("div", { class: "abstract", text: t.abstract })),
      h("div", { class: "sec" }, h("h3", { text: "Timeline" }), h("p", { class: "hint", text: `Created ${when(t.created_at)} · Completed ${when(t.completed_at)} · Updated ${when(t.updated_at)} · Agreed to terms ${when(t.consent_at)}` })));
    const scrim = h("div", { class: "scrim", on: { click: close } }); document.body.append(scrim, dr); addEventListener("keydown", esc); dr.querySelector(".x").focus();
  },

  // ---------- Activity / Settings / Security
  viewActivity() {
    return h("div", {}, h("h2", { text: "Activity log" }), h("p", { class: "hint", text: "Every change made from this console, newest first." }),
      h("div", { class: "tablewrap" }, this.audit.length ? h("table", {}, h("thead", {}, h("tr", {}, ["When", "Who", "Action", "Detail"].map((c) => h("th", { scope: "col", text: c })))),
        h("tbody", {}, this.audit.map((a) => { const t = this.teams.find((x) => x.id === a.team_id); return h("tr", {}, h("td", { text: when(a.at) }), h("td", { text: a.admin_email || "—" }), h("td", { text: a.action }), h("td", { class: "mono", text: (t ? t.team_name + " · " : a.detail?.team_name ? a.detail.team_name + " · " : "") + (a.detail ? JSON.stringify(a.detail) : "") })); }))) : h("p", { class: "empty", text: "Nothing yet." })));
  },
  viewSettings() {
    const s = this.settings, loc = (iso) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
    const f = { open: h("input", { type: "checkbox", id: "s-open", checked: s.registration_open }), opens: h("input", { type: "datetime-local", id: "s-opens", value: loc(s.opens_at) }), closes: h("input", { type: "datetime-local", id: "s-closes", value: loc(s.closes_at) }),
      grace: h("input", { type: "number", id: "s-grace", min: 0, max: 336, value: s.join_grace_hours }), max: h("input", { type: "number", id: "s-max", min: 1, max: 5000, value: s.max_teams }),
      ann: h("input", { type: "text", id: "s-ann", maxLength: 280, value: s.announcement || "" }), mfa: h("input", { type: "checkbox", id: "s-mfa", checked: s.admin_require_mfa }) };
    const msg = h("p", { class: "err", role: "alert" });
    return h("div", {}, h("h2", { text: "Settings" }), h("p", { class: "hint", text: "Times are shown in your browser’s time zone. Changes apply to the public site immediately." }),
      h("form", { class: "form2", style: "margin-top:1rem;max-width:44rem", on: { submit: async (e) => {
        e.preventDefault(); const body = { registration_open: f.open.checked, opens_at: new Date(f.opens.value).toISOString(), closes_at: new Date(f.closes.value).toISOString(), join_grace_hours: +f.grace.value, max_teams: +f.max.value, announcement: f.ann.value, admin_require_mfa: f.mfa.checked };
        if (body.admin_require_mfa && !s.admin_require_mfa && !confirm("Require two-step verification for ALL organisers? Anyone without it set up will be locked out until they enrol (they will be prompted at sign-in).")) return;
        const r = await api("hns_admin_set_settings", { p: body }); if (r.ok) { toast("Settings saved"); await this.reload(); this.render(); } else msg.textContent = r.error === "invalid_settings" ? "Those values are not valid." : "Could not save.";
      } } },
      h("label", { class: "chk wide" }, f.open, "Registration switch is ON (turn off to pause registrations immediately)"), h("div", {}, h("label", { for: "s-opens", text: "Opens at" }), f.opens), h("div", {}, h("label", { for: "s-closes", text: "Closes at" }), f.closes),
      h("div", {}, h("label", { for: "s-grace", text: "Partner join grace after close (hours)" }), f.grace), h("div", {}, h("label", { for: "s-max", text: "Maximum teams accepted" }), f.max),
      h("div", { class: "wide" }, h("label", { for: "s-ann", text: "Announcement banner on the register page (optional)" }), f.ann),
      h("label", { class: "chk wide" }, f.mfa, "Require two-step verification for organisers"), msg, h("div", { class: "wide" }, h("button", { class: "btn", type: "submit", text: "Save settings" }))));
  },
  viewSecurity() {
    return h("div", { class: "stack", style: "max-width:40rem" }, h("h2", { text: "Security" }), h("p", {}, "Signed in as ", h("b", { text: this.me.email }), " (", this.me.role, ")."),
      h("p", { class: "hint", text: "Two-step verification protects this console even if a password leaks. Strongly recommended for every organiser." }),
      h("button", { class: "btn", text: "Set up two-step verification", on: { click: () => viewEnroll() } }),
      h("p", { class: "hint", text: "Sessions end after 30 minutes without activity or when this tab closes." }));
  },
};
function regState(s) { const now = Date.now(); return now < Date.parse(s.opens_at) ? "soon" : !s.registration_open || now > Date.parse(s.closes_at) ? "closed" : "open"; }

// ---- boot ----------------------------------------------------------------------------------
if (!configured()) mount(h("div", { class: "login" }, h("div", { class: "login-card" }, brand(), h("h1", { text: "Not connected" }), h("p", { text: "Set supabaseUrl and supabaseAnonKey in src/js/config.js, rebuild, and redeploy." }))));
else if (!oauthReturn()) { load(); if (session) afterAuth(); else viewLogin(); }
void CONFIG;
