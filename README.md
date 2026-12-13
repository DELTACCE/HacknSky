# HACKnSKY

Website for **HACKnSKY**, the flagship hackathon of DATARA ’27: 22–23 January 2027, an overnight build at RiverEdge Resort (Athirapilly) and a cable-car finale at Sky Storm (Chalakudy). Organised by DELTA, Dept. of CSE (Data Science), Christ College of Engineering, Irinjalakuda.

A 3D valley you scroll through, a cable-car schedule, and static info pages. Registration is on Luma (Christ College) and Unstop (other colleges).

## Quick start
```sh
npm install
npm run dev          # http://localhost:5173
npm run build        # generates info pages, then bundles to dist/
```
Needs Node 20+.

## Layout
```
src/index.html, src/<slug>/   the 3D page and the generated info pages
src/js/   config.js (edit me) · register.js · schedule3d.js · world/ui/main (3D) · toonscene.js
src/css/  style.css (3D) · info.css · register.css · schedule3d.css · footer.css
data/event.json   single source of truth for the info pages (run `npm run pages` after editing)
tools/bake/       regenerates the schedule scenery images (only needed if toonscene.js changes)
tests/            smoke.mjs (every page of dist/)
```

## Everyday tasks
| Task | Command |
|---|---|
| Edit event info, regenerate pages and sitemap | `npm run pages` |
| Check internal links | `npm run links` |
| Build and smoke-test every page | `npm test` |

## Deploy
Vercel: build command `npm run build`, output `dist`. `vercel.json` sets security headers; the register page allows the Luma embed. See `docs/ARCHITECTURE.md` and `docs/CONTENT-TODO.md`.
