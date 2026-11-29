// Test-only stand-in for Supabase: serves the built/source site AND emulates PostgREST (/rest/v1/rpc/*) and GoTrue (/auth/v1/*),
// executing every call against a REAL local Postgres that has backend/supabase/schema.sql loaded. Not for production.
const http = require("http"), fs = require("fs"), path = require("path"), { spawnSync } = require("child_process"), crypto = require("crypto");
const ROOT = path.resolve(__dirname, "../.."), PORT = +process.env.SHIM_PORT || 5600;
const PG = ["-h", process.env.PGHOST || "/tmp", "-p", process.env.PGPORT || "5544", "-U", process.env.PGUSER || "ubuntu", "-d", process.env.PGDATABASE || "postgres", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const ANON = "anon-test-key";
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const psql = (sql) => spawnSync("psql", [...PG, "-c", sql], { encoding: "utf8" });
exports.psql = psql;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url"), unb64 = (s) => { try { return JSON.parse(Buffer.from(s, "base64url").toString()); } catch { return null; } };

const users = new Map(); // email -> {id, password, factors:[{id,factor_type:'totp',status}]}
exports.reset = () => {
  const r = psql(`drop schema if exists hns cascade; truncate auth.users cascade;`); if (r.status) throw new Error(r.stderr);
  const s = spawnSync("psql", [...PG, "-f", path.join(ROOT, "backend/supabase/schema.sql")], { encoding: "utf8" }); if (s.status) throw new Error(s.stderr);
  psql(`update hns.settings set opens_at = now() - interval '1 day', closes_at = now() + interval '10 days', registration_open = true`);
  users.clear();
  for (const [email, role] of [["owner@hacknsky.test", "owner"], ["viewer@hacknsky.test", "viewer"], ["rando@hacknsky.test", null]]) {
    const id = crypto.randomUUID(); psql(`insert into auth.users(id,email) values (${q(id)},${q(email)})`);
    if (role) psql(`insert into hns.admins(user_id,email,role) values (${q(id)},${q(email)},${q(role)})`);
    users.set(email, { id, password: "correct-horse-battery", factors: [] });
  }
};

const session = (u, aal = "aal1") => ({ access_token: b64({ sub: u.id, aal, exp: Date.now() / 1000 + 3600 }), refresh_token: b64({ sub: u.id, aal, rt: 1 }), expires_in: 3600, token_type: "bearer",
  user: { id: u.id, email: [...users].find(([, v]) => v === u)[0], factors: u.factors } });
const userOf = (tok) => { const c = unb64(tok || ""); return c && [...users.values()].find((u) => u.id === c.sub) ? { u: [...users.values()].find((u) => u.id === c.sub), c } : null; };

function rpc(fn, body, bearer, ip) {
  if (!/^[a-z_]+$/.test(fn)) return [404, { message: "no" }];
  const tok = bearer === ANON ? null : userOf(bearer);
  if (bearer !== ANON && !tok) return [401, { message: "JWT invalid" }];
  const args = Object.entries(body || {}).map(([k, v]) => `${k} => ${v === null ? "null" : q(typeof v === "object" ? JSON.stringify(v) : v)}`).join(", ");
  const claims = tok ? JSON.stringify({ sub: tok.u.id, aal: tok.c.aal, role: "authenticated" }) : "{}";
  const sql = `set role ${tok ? "authenticated" : "anon"}; select set_config('request.headers', ${q(JSON.stringify({ "cf-connecting-ip": ip }))}, false), set_config('request.jwt.claim.sub', ${q(tok ? tok.u.id : "")}, false), set_config('request.jwt.claims', ${q(claims)}, false) \\g /dev/null
select public.${fn}(${args});`;
  const r = spawnSync("psql", [...PG, "-f", "-"], { input: sql, encoding: "utf8" });
  if (r.status) return /permission denied/.test(r.stderr) ? [403, { message: "permission denied" }] : /does not exist/.test(r.stderr) ? [404, { message: r.stderr }] : [400, { message: r.stderr }];
  const out = r.stdout.trim().split("\n").filter(Boolean).pop();
  try { return [200, JSON.parse(out)]; } catch { return [200, null]; }
}

function authRoute(method, url, body, bearer) {
  const u = new URL(url, "http://x"), p = u.pathname;
  if (p === "/auth/v1/token") {
    if (u.searchParams.get("grant_type") === "password") { const usr = users.get(String(body.email).toLowerCase()); return usr && usr.password === body.password ? [200, session(usr)] : [400, { error: "invalid_grant" }]; }
    const c = unb64(body.refresh_token); const usr = c && [...users.values()].find((x) => x.id === c.sub); return usr ? [200, session(usr, c.aal)] : [400, { error: "bad_refresh" }];
  }
  if (p === "/auth/v1/logout") return [204, null];
  const t = userOf(bearer); if (!t) return [401, { msg: "unauthorized" }];
  if (p === "/auth/v1/user") return [200, { id: t.u.id, factors: t.u.factors }];
  if (p === "/auth/v1/factors" && method === "POST") { const f = { id: "factor-" + crypto.randomUUID().slice(0, 8), factor_type: "totp", status: "unverified" }; t.u.factors.push(f);
    return [200, { id: f.id, type: "totp", totp: { qr_code: "<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'><rect width='100' height='100' fill='black'/></svg>", secret: "JBSWY3DPEHPK3PXP", uri: "otpauth://totp/x" } }]; }
  let m = p.match(/^\/auth\/v1\/factors\/([^/]+)\/challenge$/); if (m) return [200, { id: "challenge-1" }];
  m = p.match(/^\/auth\/v1\/factors\/([^/]+)\/verify$/);
  if (m) { if (body.code !== "123456") return [400, { msg: "invalid" }]; const f = t.u.factors.find((x) => x.id === m[1]); if (f) f.status = "verified"; return [200, session(t.u, "aal2")]; }
  return [404, {}];
}

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json" };
function stat(res, p) {
  for (const base of ["src", "public"]) {
    let f = path.join(ROOT, base, p); if (!f.startsWith(ROOT)) continue;
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
    if (fs.existsSync(f) && fs.statSync(f).isFile()) {
      let data = fs.readFileSync(f);
      if (p === "/js/config.js") data = Buffer.from(String(data)
        .replace(/supabaseUrl: .*?,/, `supabaseUrl: "http://127.0.0.1:${PORT}",`)
        .replace(/supabaseAnonKey: .*?,/, `supabaseAnonKey: "${ANON}",`)
        .replace(/externalUrl: .*?,/, 'externalUrl: "https://unstop.example/hacknsky",'));
      res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" }); return res.end(data);
    }
  }
  res.writeHead(404); res.end("not found");
}
exports.start = () => new Promise((resolve) => {
  const srv = http.createServer((req, res) => {
    let raw = ""; req.on("data", (d) => (raw += d)); req.on("end", () => {
      const bearer = (req.headers.authorization || "").replace(/^Bearer /, ""), ip = req.headers["x-test-ip"] || "10.0.0." + (1 + (Number(req.headers["x-ip"]) || 0));
      if (req.url.startsWith("/rest/v1/rpc/") || req.url.startsWith("/auth/v1/")) {
        let body = {}; try { body = raw ? JSON.parse(raw) : {}; } catch { /* */ }
        const [code, out] = req.url.startsWith("/rest") ? rpc(req.url.split("/rpc/")[1].split("?")[0], body, bearer, ip) : authRoute(req.method, req.url, body, bearer);
        res.writeHead(code, { "Content-Type": "application/json" }); return res.end(out === null ? "" : JSON.stringify(out));
      }
      stat(res, decodeURIComponent(req.url.split("?")[0]));
    });
  }).listen(PORT, "127.0.0.1", () => resolve(srv));
});
if (require.main === module) { exports.reset(); exports.start().then(() => console.log("shim on", PORT)); }
