// Procedural toon scenery shared by /schedule/ (the cable-car ride) and /register/ (backdrop).
// Everything is drawn with canvas 2D: banded sky, cel-shaded ridges with ink outlines, blob trees, clouds, bushes, the waterfall.
// No images, no WebGL: it runs on any phone and needs no dependency.
export const INK = "#1b1712", P = 1600, TW = 1800;
export const SK = { // pre-tint sky colours; the multiply tint is applied on top
  morning: { top: "#8fb0c8", hor: "#f3dcb4", tint: "#fffaf0", sx: .64, sy: .3, night: 0 },
  day:     { top: "#78b8e0", hor: "#f8efd2", tint: "#ffffff", sx: .58, sy: .2, night: 0 },
  golden:  { top: "#8fa3c4", hor: "#f6cd8f", tint: "#ffe6c2", sx: .7, sy: .42, night: 0 },
  dusk:    { top: "#7478b4", hor: "#f2a37d", tint: "#f2bdb0", sx: .76, sy: .6, night: .35 },
  night:   { top: "#2c4a82", hor: "#5584a8", tint: "#7a90d0", sx: .8, sy: .9, night: 1 },
  dawn:    { top: "#8296c8", hor: "#f9b896", tint: "#ffd5c2", sx: .28, sy: .58, night: .25 } };
export const hx = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
export const mixc = (a, b, f) => "#" + hx(a).map((v, k) => Math.round(v + (hx(b)[k] - v) * f).toString(16).padStart(2, "0")).join("");
export function bandedSky(top, hor, stop = 74, bands = 7) { let s = []; for (let i = 0; i < bands; i++) { const c = mixc(top, hor, i / (bands - 1)), a = (i / bands) * stop, b = ((i + 1) / bands) * stop; s.push(`${c} ${a.toFixed(2)}% ${b.toFixed(2)}%`); } s.push(`${hor} ${stop}% 100%`); return `linear-gradient(${s.join(",")})`; }
export const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const peak = (a) => 1 - Math.abs(Math.sin(a));

/* one seamless tile (width TW) for each depth layer */
export const LAYERS = [
  { id: "far", q: 0.6,   k: .05, d: 700, base: .60, amp: .20, kind: "peaks", c: ["#9fb9b0", "#c0d4c6", "#86a39b"], ink: "rgba(27,23,18,.42)", lw: 3, m: [3, 5, 8], trees: 0 },
  { id: "ridge", q: 0.7, k: .11, d: 560, base: .66, amp: .12, kind: "peaks", c: ["#7fab90", "#a4c9a9", "#6a967f"], ink: "rgba(27,23,18,.62)", lw: 3.5, m: [2, 4, 7], trees: 0 },
  { id: "mid", q: 0.9,   k: .2,  d: 420, base: .73, amp: .07, kind: "hills", c: ["#5f9674", "#86bf8d", "#4d8268"], ink: "rgba(27,23,18,.82)", lw: 4.5, m: [2, 3, 6], trees: 34, tr: [16, 26] },
  { id: "near", q: 1,  k: .36, d: 280, base: .79, amp: .05, kind: "hills", c: ["#3f7c57", "#62a86c", "#316848"], ink: INK, lw: 5, m: [1, 3, 5], trees: 26, tr: [30, 46] },
  { id: "front", q: 1, k: .62, d: 150, base: .86, amp: .035, kind: "hills", c: ["#2b6645", "#48905a", "#215338"], ink: INK, lw: 6, m: [2, 3, 4], trees: 18, tr: [46, 70] } ];
const TREE = [["#1f5a3a", "#3f8a52", "#174630"], ["#2a6b41", "#57a05c", "#1d5233"], ["#33784a", "#6bb064", "#245e3a"], ["#256040", "#4c9658", "#1b4a32"]];

function ridgeY(L, H, x, ph) { let v = 0; if (L.kind === "peaks") { v = .55 * peak(2 * Math.PI * L.m[0] * x / TW + ph[0]) + .3 * peak(2 * Math.PI * L.m[1] * x / TW + ph[1]) + .15 * peak(2 * Math.PI * L.m[2] * x / TW + ph[2]); }
  else { v = .5 * (.5 + .5 * Math.sin(2 * Math.PI * L.m[0] * x / TW + ph[0])) + .32 * (.5 + .5 * Math.sin(2 * Math.PI * L.m[1] * x / TW + ph[1])) + .18 * (.5 + .5 * Math.sin(2 * Math.PI * L.m[2] * x / TW + ph[2])); }
  return H * L.base - v * H * L.amp * (L.kind === "peaks" ? 1.5 : 1.6); }

function blobTree(x, y, r, pal, ink, lw, g) {
  const c = [[0, -r * .9, r * .8], [-r * .62, -r * .45, r * .62], [r * .6, -r * .5, r * .66], [0, -r * 1.55, r * .55]];
  g.lineJoin = "round"; g.fillStyle = g.strokeStyle = ink; g.lineWidth = lw * 2;
  g.beginPath(); for (const [dx, dy, rr] of c) { g.moveTo(x + dx + rr, y + dy); g.arc(x + dx, y + dy, rr, 0, 7); } g.stroke();
  g.fillStyle = pal[0]; g.beginPath(); for (const [dx, dy, rr] of c) { g.moveTo(x + dx + rr, y + dy); g.arc(x + dx, y + dy, rr, 0, 7); } g.fill();
  g.save(); g.beginPath(); for (const [dx, dy, rr] of c) { g.moveTo(x + dx + rr, y + dy); g.arc(x + dx, y + dy, rr, 0, 7); } g.clip();
  g.fillStyle = pal[1]; for (const [dx, dy, rr] of c) { g.beginPath(); g.arc(x + dx - rr * .28, y + dy - rr * .3, rr * .72, 0, 7); g.fill(); }
  g.fillStyle = mixc(pal[1], "#fff2c4", .38); for (const [dx, dy, rr] of c.slice(0, 3)) { g.beginPath(); g.arc(x + dx - rr * .42, y + dy - rr * .5, rr * .36, 0, 7); g.fill(); }
  g.fillStyle = pal[2]; g.beginPath(); g.ellipse(x + r * .1, y + r * .3, r * 1.6, r * .55, 0, 0, 7); g.fill(); g.restore();
}

export function makeTile(L, H, seed, dpr) {
  const cv = document.createElement("canvas"); cv.width = TW * dpr; cv.height = Math.ceil(H * dpr); const g = cv.getContext("2d"); g.scale(dpr, dpr);
  const R = rng(seed), ph = [R() * 6.28, R() * 6.28, R() * 6.28], path = (dx = 0, dy = 0) => { g.beginPath(); g.moveTo(-20 + dx, H + 20); for (let x = -20; x <= TW + 20; x += 6) g.lineTo(x + dx, ridgeY(L, H, x, ph) + dy); g.lineTo(TW + 20 + dx, H + 20); g.closePath(); };
  const [mid, lit, dark] = L.c;
  g.fillStyle = lit; path(); g.fill(); // base = lit rim colour, the mid body is the same shape pushed down-right
  g.save(); path(); g.clip(); g.fillStyle = mid; path(H * .018, H * .03); g.fill();
  g.fillStyle = mixc(mid, dark, .5); path(H * .04, H * .075); g.fill(); // second shadow step
  g.fillStyle = dark; g.fillRect(0, H * (L.base + L.amp * .55), TW, H); // lowest band
  g.restore(); g.save(); path(); g.clip(); g.strokeStyle = mixc(lit, "#fff6d6", .55); g.lineWidth = L.lw * 1.7; g.globalAlpha = .75; g.beginPath(); for (let x = -20; x <= TW + 20; x += 6) { const y = ridgeY(L, H, x, ph) + L.lw * 1.4; x < -19 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); g.restore(); // rim light under the ink line
   g.lineJoin = "round"; g.strokeStyle = L.ink; g.lineWidth = L.lw; g.beginPath(); for (let x = -20; x <= TW + 20; x += 6) { const y = ridgeY(L, H, x, ph); x < -19 ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke();
  if (L.trees) { const list = []; for (let i = 0; i < L.trees; i++) list.push([R() * TW, R(), R()]); list.sort((a, b) => a[2] - b[2]);
    for (const [tx, tr, tp] of list) { const r = L.tr[0] + tr * (L.tr[1] - L.tr[0]), pal = TREE[(tp * 4) | 0]; for (const o of [0, -TW, TW]) { if (tx + o < -r * 3 || tx + o > TW + r * 3) continue; blobTree(tx + o, ridgeY(L, H, tx, ph) + r * .5 + 4, r, pal, L.ink === INK ? INK : "rgba(27,23,18,.7)", Math.max(2, L.lw * .8), g); } } }
  return cv;
}
export function cloudTile(H, dpr) { const cv = document.createElement("canvas"); cv.width = TW * dpr; cv.height = H * dpr; const g = cv.getContext("2d"); g.scale(dpr, dpr); const R = rng(77);
  for (let i = 0; i < 7; i++) { const cx = (i + R() * .6) * TW / 7, cy = H * (.1 + R() * .3), w = 120 + R() * 150; for (const o of [0, TW]) { const x = cx + o;
    const blobs = [[0, 0, .34], [-.3, .06, .24], [.32, .07, .26], [.12, -.1, .24]]; g.fillStyle = "#fff4de"; g.beginPath(); blobs.forEach(([dx, dy, rr]) => { g.moveTo(x + dx * w + rr * w, cy + dy * w); g.arc(x + dx * w, cy + dy * w, rr * w, 0, 7); }); g.fill();
    g.save(); g.clip(); g.fillStyle = "#e8d3b0"; g.fillRect(x - w, cy + w * .08, w * 2, w); g.restore(); } } return cv; }
export function bushTile(H, dpr) { const cv = document.createElement("canvas"); cv.width = TW * dpr; cv.height = H * dpr; const g = cv.getContext("2d"); g.scale(dpr, dpr); const R = rng(5);
  const bush = (x, y, r) => { const pal = ["#17503a", "#2f8452", "#0f3a2b"]; blobTree(x, y, r, pal, INK, 6, g); };
  for (let i = 0; i < 9; i++) { const x = (i + R() * .7) * TW / 9, r = 46 + R() * 60; for (const o of [0, -TW, TW]) if (x + o > -r * 3 && x + o < TW + r * 3) bush(x + o, H + 10 + R() * 8, r); } return cv; }

export function drawFall(cv, dpr) { const g = cv.getContext("2d"), W = 380, H = cv.height / dpr; g.scale(dpr, dpr); g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = INK;
  const rock = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); g.stroke(); };
  g.lineWidth = 5;
  rock("#8a7a5c", [[0, H], [30, H * .46], [95, H * .22], [200, H * .16], [300, H * .3], [350, H * .55], [380, H]]);           // main cliff
  rock("#a89874", [[30, H * .46], [95, H * .22], [150, H * .2], [130, H * .6], [90, H]]);                                      // lit face
  g.save(); g.beginPath(); g.moveTo(0, H); g.lineTo(30, H * .46); g.lineTo(95, H * .22); g.lineTo(200, H * .16); g.lineTo(300, H * .3); g.lineTo(350, H * .55); g.lineTo(380, H); g.clip(); g.fillStyle = "#6b5d43"; g.beginPath(); g.moveTo(250, H * .25); g.lineTo(380, H * .5); g.lineTo(380, H); g.lineTo(230, H); g.fill(); g.restore();
  g.fillStyle = "#4e9a5e"; g.beginPath(); g.moveTo(60, H * .34); g.quadraticCurveTo(110, H * .14, 200, H * .14); g.quadraticCurveTo(290, H * .16, 312, H * .3); g.quadraticCurveTo(230, H * .24, 170, H * .27); g.quadraticCurveTo(110, H * .3, 60, H * .34); g.fill(); g.stroke();
  // twin falls
  const fall = (x, w, top, bot, c1, c2) => { g.fillStyle = c1; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w, top); g.quadraticCurveTo(x + w + 8, (top + bot) / 2, x + w + 14, bot); g.lineTo(x - 10, bot); g.quadraticCurveTo(x - 2, (top + bot) / 2, x, top); g.fill(); g.stroke(); g.fillStyle = c2; g.beginPath(); g.moveTo(x + w * .6, top + 4); g.lineTo(x + w - 2, top + 4); g.quadraticCurveTo(x + w + 8, (top + bot) / 2, x + w + 12, bot - 2); g.lineTo(x + w * .75, bot - 2); g.fill(); };
  fall(168, 52, H * .2, H * .9, "#f7fbff", "#b9e2f4"); fall(232, 36, H * .27, H * .9, "#f7fbff", "#b9e2f4");
  g.strokeStyle = "#8cc9e6"; g.lineWidth = 3; for (const [x, y0] of [[184, .27], [200, .3], [246, .34]]) { g.beginPath(); g.moveTo(x, H * y0); g.lineTo(x - 4, H * .8); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 4; const foam = () => { g.beginPath(); for (let i = 0; i < 6; i++) { const x = 160 + i * 25, r = 22 - (i % 2) * 6; g.moveTo(x + r, H * .93); g.arc(x, H * .93, r, 0, 7); } }; foam(); g.stroke(); g.fillStyle = "#fff"; foam(); g.fill();
  g.fillStyle = "#3aa7e0"; g.fillRect(-60, H - 6, 520, 30); }
