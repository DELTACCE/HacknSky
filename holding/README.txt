HACKnSKY holding page (until 21 Dec 2026, 00:00 IST)

Files
  index.html   the whole page (logos embedded, no other assets)
  vercel.json  sends EVERY path (/about, /register, /schedule, /anything) to index.html

How the blocking works
  Deploy ONLY this folder as the site. The real site's pages are not in this
  deployment, so /about, /register etc. cannot be opened; they all show this page.
  (A countdown in the browser alone can be bypassed, so the real pages must not be deployed yet.)

On launch (21 Dec)
  Deploy the real site (npm run build -> dist) in place of this folder.
