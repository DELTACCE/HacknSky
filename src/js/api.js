// Tiny Supabase client (no SDK): public registration calls + admin auth.
// Everything the public site can do is a call to a `hns_*` database function; see backend/supabase/schema.sql.
import { CONFIG } from "./config.js";

const URL_OK = /^(https:\/\/[a-z0-9-]+\.supabase\.co|https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/i;
export const configured = () => URL_OK.test(String(CONFIG.supabaseUrl || "").replace(/\/$/, "")) && !!CONFIG.supabaseAnonKey;
const endpoint = (path) => String(CONFIG.supabaseUrl).replace(/\/$/, "") + path;

async function request(path, { method = "POST", body, token, timeout = 15000 } = {}) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(endpoint(path), {
      method, signal: ctl.signal, credentials: "omit",
      headers: { apikey: CONFIG.supabaseAnonKey, Authorization: "Bearer " + (token || CONFIG.supabaseAnonKey), "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let data = null; try { data = await r.json(); } catch { /* empty body */ }
    return { ok: r.ok, status: r.status, data };
  } catch { return { ok: false, status: 0, data: null, network: true }; } finally { clearTimeout(timer); }
}

// Calls a database function. Always resolves to an object; failures become { ok:false, error }.
export async function rpc(fn, args = {}, token) {
  if (!configured()) return { ok: false, error: "not_configured" };
  const r = await request(`/rest/v1/rpc/${fn}`, { body: args, token });
  if (r.network) return { ok: false, error: "network" };
  if (r.status === 401 || r.status === 403) return { ok: false, error: "unauthorized", status: r.status };
  if (!r.ok || r.data === null || typeof r.data !== "object") return { ok: false, error: "server", status: r.status };
  return r.data;
}

// ---- public -----------------------------------------------------------------
let settingsCache = null;
export async function getSettings(force = false) {
  if (settingsCache && !force) return settingsCache;
  const r = await rpc("hns_settings");
  if (r.error) return { state: r.error === "not_configured" ? "unconfigured" : "offline", error: r.error };
  return (settingsCache = r);
}
export const createTeam = (p) => rpc("hns_create_team", { p });
export const joinTeam = (p) => rpc("hns_join_team", { p });
export const teamStatus = (code, email) => rpc("hns_team_status", { p_code: code, p_email: email });

// ---- admin auth (Supabase GoTrue REST) ---------------------------------------
export const auth = {
  async signIn(email, password) {
    const r = await request("/auth/v1/token?grant_type=password", { body: { email, password } });
    if (r.network) return { error: "network" };
    if (!r.ok || !r.data?.access_token) return { error: r.status === 400 || r.status === 401 ? "invalid_credentials" : r.status === 429 ? "rate_limited" : "server" };
    return r.data;
  },
  signInWithGoogle(redirectTo) {
    const u = endpoint("/auth/v1/authorize") + "?provider=google&flow_type=implicit&redirect_to=" + encodeURIComponent(redirectTo);
    location.assign(u);
  },
  async refresh(refresh_token) {
    const r = await request("/auth/v1/token?grant_type=refresh_token", { body: { refresh_token } });
    return r.ok && r.data?.access_token ? r.data : { error: "expired" };
  },
  async signOut(token) { await request("/auth/v1/logout", { token }); },
  async user(token) { const r = await request("/auth/v1/user", { method: "GET", token }); return r.ok ? r.data : null; },
  async enrollTotp(token) {
    const r = await request("/auth/v1/factors", { token, body: { factor_type: "totp", friendly_name: "HACKnSKY admin " + new Date().toISOString().slice(0, 16), issuer: "HACKnSKY" } });
    return r.ok ? r.data : { error: r.data?.msg || r.data?.message || "enroll_failed" };
  },
  async challenge(token, factorId) { const r = await request(`/auth/v1/factors/${encodeURIComponent(factorId)}/challenge`, { token, body: {} }); return r.ok ? r.data : { error: "challenge_failed" }; },
  async verify(token, factorId, challengeId, code) {
    const r = await request(`/auth/v1/factors/${encodeURIComponent(factorId)}/verify`, { token, body: { challenge_id: challengeId, code } });
    return r.ok && r.data?.access_token ? r.data : { error: "invalid_code" };
  },
};
