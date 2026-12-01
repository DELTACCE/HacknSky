# Changelog

## Copy and structure cleanup
- Plain copy throughout: slogans, game-style headings and "to be announced" hedging removed from the home page, 3D captions, schedule, register and info pages.
- Schedule cut from 24 stops to 13 (10 events plus 3 section signs). Cards no longer carry status tags; one line says changes are announced to registered teams.
- Removed the overlapping Participant guide, Team and Past editions pages. FAQ, Rules and Contact carry what is needed; FAQ cut to 10 questions.
- Shared navbar on all pages (Schedule, FAQ, Register); footer links trimmed.

## Unreleased: toon redesign of /schedule and /register

- /schedule is now an interactive 3D cable-car ride (procedural toon scene, driven by `data/event.json`; list view + no-JS fallback kept).
- /register is a 2D wizard with a live boarding pass. BOARDED is stamped only when both seats are filled; a lone creator sees an amber "SEAT 1 BOOKED".
- New: `src/js/toonscene.js`, `schedule3d.js`, `regbg.js`, `src/css/toon.css`, `schedule3d.css`; `register.css` rewritten. Registration logic, IDs and security unchanged.

## HACKnSKY registration + organiser console
- Content updated to the 24 Nov master document: 22–23 Jan 2027, RiverEdge Resort and Sky Storm, teams of two, 20 teams / 10 finalists, ₹50,000 pool, new schedule and FAQ.
- New registration hub (`/register/`): Christ College students create a team and share a code, partners join with it, teams can check their status; other colleges go to Unstop.
- Supabase backend (`backend/supabase/schema.sql`): private schema, public API only through validated, rate-limited functions, one-team-per-student constraints, audit log, optional admin 2-step verification.
- Organiser console (`/admin/`): stats, search/filter, team detail, status and notes, CSV export (formula-injection safe), registration switch and dates, activity log.
- Security headers: CSP on `/admin` and `/register`, `no-store`/`noindex` on `/admin`, HSTS, frame denial.
- Fixes: ICS escaping of `;`.
- Removed the Google Apps Script receiver.

## Loader rehearsal + full-quality phones
- The loader now builds every caption texture, decodes every image (lazy ones included), compiles every shader and uploads every buffer, including off-screen and hidden objects.
- It then replays the whole page scroll, top to bottom, through the live update/draw code behind the loading screen, so the first real scroll is as smooth as the second.
- Phones get the same shaders, shadows, ink outlines, grass and glyph-by-glyph captions as desktop (only genuinely weak devices fall back to Low). A resolution-only guard lowers pixel count if a device cannot hold ~30 fps; effects are never removed.

## 1.0.0
First complete version: 3D valley, loader, phone quality ladder, info pages, registration flow, tests and CI.

## Unreleased
- Fix: waterfall no longer degrades into bands after a long session.
- Build: moved to Vite with three.js from npm (tree-shaken, own chunk).
- Footer removed from the 3D page; mobile heading for the last chapter narrowed.
