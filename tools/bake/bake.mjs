// Renders the schedule scenery once and writes it to public/assets/schedule/*.webp.
// Run after changing src/js/toonscene.js:  node tools/bake/bake.mjs   (needs playwright + a chromium)
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
const root = resolve(fileURLToPath(import.meta.url), "../../..");
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript" };
const srv = createServer(async (q, r) => {
  const f = join(root, decodeURIComponent(q.url.split("?")[0]));
  try { const buf = await readFile(f); r.writeHead(200, { "content-type": types[extname(f)] || "application/octet-stream" }); r.end(buf); }
  catch { r.writeHead(404); r.end(); }
}).listen(0);
const port = srv.address().port;
const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
const p = await b.newPage();
p.on("pageerror", (e) => { console.error(e); process.exit(1); });
await p.goto(`http://127.0.0.1:${port}/tools/bake/bake.html`); await p.waitForFunction(() => window.ready);
const res = await p.evaluate(() => window.bake());
await mkdir(join(root, "public/assets/schedule"), { recursive: true });
for (const k of ["far", "mid", "near", "fore", "fall"]) await writeFile(join(root, `public/assets/schedule/${k}.webp`), Buffer.from(res[k].split(",")[1], "base64"));
console.log("baked", { tile: res.tw, height: res.bh });
await b.close(); srv.close();
