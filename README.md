# HACKnSKY

Website and registration system for **HACKnSKY**, the flagship hackathon of DATARA ’27: 22–23 January 2027, an overnight build at RiverEdge Resort (Athirapilly) and a cable-car finale at Sky Storm (Chalakudy). Organised by DELTA, Dept. of CSE (Data Science), Christ College of Engineering, Irinjalakuda.

A toon-shaded 3D valley you scroll through, plain info pages, a **team registration flow for Christ College students** (create team → share code → partner joins) backed by Supabase, and a private **organiser console** at `/admin/`. External colleges apply on Unstop.

## Quick start
```sh
npm install
npm run dev          # http://localhost:5173
npm run build        # generates info pages, then bundles to dist/
```
Needs Node 20+. Then follow **backend/supabase/README.md** (10 minutes) and put your Supabase URL + anon key in `src/js/config.js`.

## Layout
```
src/index.html, src/<slug>/   the 3D page and the generated info pages; src/admin/ is the console (hand-written)
src/js/   config.js (edit me) · api.js (Supabase REST + auth) · register.js (hub) · form.js · admin.js · world/ui/main (3D) · calendar · share · telemetry
src/css/  style.css (3D) · pages.css · register.css · admin.css · footer.css
data/event.json   single source of truth for the info pages (run `npm run pages` after editing)
backend/supabase/ schema.sql (tables, rules, functions) · README · tests/ (SQL tests)
tests/    smoke.mjs (every page of dist/) · e2e/ (browser + real Postgres: registration, admin, MFA, security)
```

## Everyday tasks
| Task | Command |
|---|---|
| Edit event info, regenerate pages + sitemap | `npm run pages` |
| Check internal links | `npm run links` |
| Build + smoke-test every page | `npm test` |
| SQL tests (throwaway local Postgres) | `npm run test:sql` |
| Browser end-to-end tests | `npm run test:e2e` |

Dates, registration window and the on/off switch are controlled from the **admin console → Settings**, not by redeploying.

## Deploy
Vercel: import the repo, build command `npm run build`, output `dist`. `vercel.json` sets a strict Content-Security-Policy on `/admin` and `/register`, `no-store` + `noindex` on `/admin`, HSTS, frame denial and more. When the real domain exists, update `siteUrl` in `src/js/config.js` and `data/event.json`, the sitemap/robots, and add it to Supabase **Authentication → URL configuration**.

See `docs/ARCHITECTURE.md` for the 3D scene, and `docs/CONTENT-TODO.md` for what the organisers still need to supply.
