// Until launch the site ships only the holding page; after launch the real build.
// Vercel runs `npm run build`, so any push keeps the block in place until 21 Dec 00:00 IST.
import { execSync } from "node:child_process";
import { cp, mkdir, rm } from "node:fs/promises";

const LAUNCH = Date.parse("2026-12-21T00:00:00+05:30");

if (Date.now() < LAUNCH) {
  await rm("dist", { recursive: true, force: true });
  await mkdir("dist", { recursive: true });
  await cp("holding/index.html", "dist/index.html");
  console.log(`holding page only until ${new Date(LAUNCH).toISOString()} — the real pages are not built`);
} else {
  execSync("npm run build:real", { stdio: "inherit" });
}
