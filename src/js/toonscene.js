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

/* ===== painterly restyle: same layout, outlines and palette family; new shading language ===== */
const COOL = "#3a3b86", WARM = "#f5f08a";
// jagged leaf-lobe polygon (pointed tips), used for crowns, foliage fringes and clouds
function lobePath(g, cx, cy, r, n, rr, sq = .92, soft = 0) { const a0 = rr() * 6.28; for (let i = 0; i < n * 2; i++) { const a = a0 + (i / (n * 2)) * 6.2832, k = i % 2 ? .76 + soft + rr() * .08 : 1 + rr() * .06; const X = cx + Math.cos(a) * r * k, Y = cy + Math.sin(a) * r * k * sq; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.closePath(); }

function trunkPaint(g, x, gy, len, tw, ink, lw, rr, crownPts) {
  const base = "#b98f5a", shade = mixc(base, COOL, .5), lit = mixc(base, "#ffe9b8", .55), deep = mixc(base, "#2a2250", .6), wt = tw * .78, wb = tw * 1.55, top = gy - len, lean = (rr() - .5) * tw * .5;
  const shape = () => { g.beginPath(); g.moveTo(x - wb / 2, gy + 2); g.quadraticCurveTo(x - wt * .62 + lean, gy - len * .42, x - wt / 2 + lean, top); g.lineTo(x + wt / 2 + lean, top); g.quadraticCurveTo(x + wt * .62 + lean, gy - len * .42, x + wb / 2, gy + 2); g.closePath(); };
  // branches reach into the crown first, so the trunk and crown overlap them
  g.lineCap = "round"; for (const [bx, by] of crownPts) { g.strokeStyle = ink; g.lineWidth = tw * .5 + lw * 2; g.beginPath(); g.moveTo(x + lean, top + len * .25); g.quadraticCurveTo(x + (bx - x) * .35, top, bx, by); g.stroke(); }
  for (const [bx, by] of crownPts) { g.strokeStyle = base; g.lineWidth = tw * .5; g.beginPath(); g.moveTo(x + lean, top + len * .25); g.quadraticCurveTo(x + (bx - x) * .35, top, bx, by); g.stroke(); }
  g.lineJoin = "round"; g.strokeStyle = ink; g.lineWidth = lw * 1.7; shape(); g.stroke(); g.fillStyle = base; shape(); g.fill();
  g.save(); shape(); g.clip();
  g.fillStyle = shade; g.fillRect(x + wt * .02, top - 2, wb, len + 6);            // shaded side
  g.fillStyle = deep; g.fillRect(x + wt * .3, top - 2, wb, len + 6);              // core shadow
  g.fillStyle = lit; g.fillRect(x - wb, top - 2, wb - wt * .22, len + 6);         // lit side
  g.fillStyle = mixc(lit, "#fff8dc", .6); g.fillRect(x - wb / 2 - 1, top - 2, tw * .16, len + 6); // rim light
  g.strokeStyle = deep; g.globalAlpha = .55; g.lineCap = "round"; g.lineWidth = Math.max(1, tw * .09);
  for (let i = 0; i < 5; i++) { const yy = top + len * (.18 + i * .17) + rr() * 3, xx = x + (rr() - .5) * wt * .5; g.beginPath(); g.moveTo(xx - tw * .18, yy); g.quadraticCurveTo(xx, yy + tw * .15, xx + tw * .16, yy + tw * .02); g.stroke(); }
  g.globalAlpha = 1; g.restore();
  // root flare with the same light and dark split
  for (const s of [-1, 1]) { g.fillStyle = s < 0 ? lit : shade; g.strokeStyle = ink; g.lineWidth = lw; g.beginPath(); g.moveTo(x + s * wb * .3, gy - tw * .5); g.quadraticCurveTo(x + s * wb * .8, gy - tw * .1, x + s * wb * 1.15, gy + 3); g.lineTo(x + s * wb * .25, gy + 3); g.closePath(); g.fill(); g.stroke(); }
}

function leafTree2(x, y, r, pal, ink, lw, g, bush) {
  let s = (Math.floor(Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 * 1e6) % 2147483646) + 1; const rr = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const up = bush ? 0 : r * .72, N = 10, spec = [[0, -.9, .8], [-.62, -.45, .62], [.6, -.5, .66], [0, -1.55, .55], [-.34, -1.2, .5], [.36, -1.25, .5]];
  const cl = spec.map(([dx, dy, k]) => { const a0 = rr() * 6.28, pts = []; for (let i = 0; i < N * 2; i++) { const a = a0 + (i / (N * 2)) * 6.2832; pts.push([Math.cos(a) * (i % 2 ? .74 + rr() * .1 : 1 + rr() * .08), Math.sin(a) * (i % 2 ? .74 + rr() * .1 : 1 + rr() * .08) * .92]); } return { cx: x + dx * r, cy: y + dy * r - up, r: k * r, pts }; });
  const path = (dx = 0, dy = 0, k = 1, n = cl.length) => { g.beginPath(); for (const c of cl.slice(0, n)) c.pts.forEach(([px, py], i) => { const X = c.cx + dx + px * c.r * k, Y = c.cy + dy + py * c.r * k; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); };
  const under = mixc(pal[2], COOL, .55), body = pal[1], lit = mixc(pal[1], "#c9ec4e", .55), top = mixc(pal[1], WARM, .82);
  g.lineJoin = "round";
  if (!bush) { const tw = Math.max(3, r * .22), gy = y - r * .5 - 2, len = Math.max(tw * 2.5, gy - cl[0].cy); trunkPaint(g, x, gy, len, tw, ink, Math.max(1.5, lw * .8), rr, [[cl[1].cx, cl[1].cy + cl[1].r * .3], [cl[2].cx, cl[2].cy + cl[2].r * .3]]); }
  g.strokeStyle = ink; g.lineWidth = lw * 2; path(); g.stroke(); g.fillStyle = under; path(); g.fill();
  g.save(); path(); g.clip();
  g.fillStyle = pal[0]; path(-r * .05, -r * .07, .97); g.fill(); g.fillStyle = body; path(-r * .11, -r * .16, .86); g.fill();
  g.fillStyle = lit; path(-r * .2, -r * .3, .6, 4); g.fill(); g.fillStyle = top; path(-r * .3, -r * .44, .3, 3); g.fill();
  for (let i = 0; i < 7; i++) { const c = cl[i % cl.length], fx = c.cx - c.r * (.1 + rr() * .5), fy = c.cy - c.r * (.2 + rr() * .6), fl = c.r * (.16 + rr() * .1); g.fillStyle = i % 2 ? top : lit; g.beginPath(); g.moveTo(fx, fy - fl); g.lineTo(fx + fl * .55, fy); g.lineTo(fx, fy + fl * .7); g.lineTo(fx - fl * .55, fy); g.closePath(); g.fill(); }
  g.restore();
}

export function makeTile(L, H, seed, dpr) {
  const cv = document.createElement("canvas"); cv.width = TW * dpr; cv.height = Math.ceil(H * dpr); const g = cv.getContext("2d"); g.scale(dpr, dpr);
  const R = rng(seed), ph = [R() * 6.28, R() * 6.28, R() * 6.28], [mid, lit, dark] = L.c, peaks = L.kind === "peaks", under = mixc(dark, COOL, .5);
  const pts = []; for (let x = -20; x <= TW + 20; x += 6) pts.push([x, ridgeY(L, H, x, ph)]);
  const path = (dx = 0, dy = 0) => { g.beginPath(); g.moveTo(-20 + dx, H + 20); for (const [x, y] of pts) g.lineTo(x + dx, y + dy); g.lineTo(TW + 20 + dx, H + 20); g.closePath(); };
  g.fillStyle = lit; path(); g.fill();
  g.save(); path(); g.clip();
  g.fillStyle = mid; path(H * .018, H * .03); g.fill();
  if (peaks) {
    // faceted mountains: a warm lit face on the sun side, a cool violet face away from it, painted ridge lines between
    const n = pts.length, K = 7, tops = [];
    for (let i = K; i < n - K; i++) { let isMax = true; for (let k = 1; k <= K; k++) if (pts[i - k][1] < pts[i][1] || pts[i + k][1] < pts[i][1]) { isMax = false; break; } if (isMax && (!tops.length || i - tops[tops.length - 1] > K)) tops.push(i); }
    const walk = (i0, dir) => { let j = i0; while (j + dir > 0 && j + dir < n - 1 && pts[j + dir][1] >= pts[j][1] - .2 && Math.abs(j - i0) < 90) j += dir; return j; };
    for (const i of tops) { const [px, py] = pts[i], jr = walk(i, 1), jl = walk(i, -1), [vx, vy] = pts[jr], [lx, ly] = pts[jl];
      const sy = Math.min(H * (L.base + L.amp * .5), py + (vy - py) * 1.7 + H * .06); g.fillStyle = mixc(mid, COOL, .5); g.beginPath(); g.moveTo(px, py); for (let j = i; j <= jr; j++) g.lineTo(pts[j][0], pts[j][1]); g.lineTo(px + (vx - px) * .22, sy); g.closePath(); g.fill();
      const sl = Math.min(H * (L.base + L.amp * .5), py + (ly - py) * 1.7 + H * .06); g.fillStyle = mixc(lit, WARM, .3); g.beginPath(); g.moveTo(px, py); for (let j = i; j >= jl; j--) g.lineTo(pts[j][0], pts[j][1]); g.lineTo(px - (px - lx) * .22, sl); g.closePath(); g.fill();
      g.strokeStyle = mixc(mid, COOL, .75); g.globalAlpha = .55; g.lineWidth = Math.max(1.5, L.lw * .6); g.lineCap = "round"; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (vx - px) * .12, py + H * .05); g.lineTo(px + (vx - px) * .05, py + H * .1); g.lineTo(px + (vx - px) * .16, py + H * .16); g.stroke(); g.globalAlpha = 1; }
    const gr = g.createLinearGradient(0, H * (L.base - L.amp * .4), 0, H * (L.base + L.amp * .9)); gr.addColorStop(0, "rgba(58,59,134,0)"); gr.addColorStop(1, "rgba(58,59,134,.5)"); g.fillStyle = gr; g.fillRect(0, 0, TW, H);
  } else {
    g.fillStyle = mixc(mid, under, .5); path(H * .04, H * .075); g.fill(); g.fillStyle = under; g.fillRect(0, H * (L.base + L.amp * .55), TW, H);
    // soft painted bands that follow the slope
    g.strokeStyle = mixc(mid, lit, .45); g.globalAlpha = .45; g.lineWidth = L.lw * 1.4; g.lineCap = "round"; for (let b = 1; b <= 3; b++) { g.beginPath(); for (const [x, y] of pts) { const yy = y + H * (.03 + b * .022) + Math.sin(x * .02 + b) * 3; x < -19 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); } g.globalAlpha = 1;
  }
  g.restore();
  g.save(); path(); g.clip(); g.strokeStyle = mixc(lit, "#fff6d6", .6); g.lineWidth = L.lw * 1.7; g.globalAlpha = .75; g.beginPath(); for (const [x, y] of pts) { const yy = y + L.lw * 1.4; x < -19 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); g.restore();
  g.lineJoin = "round"; g.strokeStyle = L.ink; g.lineWidth = L.lw; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  if (!peaks) { // leaf fringe along the crest, drawn over the ink so the line breaks like paint
    const f = L.lw * 1.6; for (let i = 0; i < pts.length; i += 3) { const [x, y] = pts[i]; if (R() < .22) continue; const r = f * (1.1 + R() * 1.4);
      g.fillStyle = mixc(mid, under, .35); g.beginPath(); lobePath(g, x, y + r * .1, r, 4, R); g.fill();
      g.fillStyle = mixc(lit, "#c9ec4e", .3); g.beginPath(); lobePath(g, x - r * .25, y - r * .3, r * .62, 4, R); g.fill();
      if (R() < .5) { g.fillStyle = mixc(lit, WARM, .7); g.beginPath(); lobePath(g, x - r * .4, y - r * .55, r * .3, 3, R); g.fill(); } } }
  if (L.trees) { const list = []; for (let i = 0; i < L.trees; i++) list.push([R() * TW, R(), R()]); list.sort((a, b) => a[2] - b[2]);
    for (const [tx, tr, tp] of list) { const r = L.tr[0] + tr * (L.tr[1] - L.tr[0]), pal = TREE[(tp * 4) | 0]; for (const o of [0, -TW, TW]) { if (tx + o < -r * 3 || tx + o > TW + r * 3) continue; leafTree2(tx + o, ridgeY(L, H, tx, ph) + r * .5 + 4, r, pal, L.ink === INK ? INK : "rgba(27,23,18,.7)", Math.max(2, L.lw * .8), g, false); } } }
  return cv;
}

export function cloudTile(H, dpr) { const cv = document.createElement("canvas"); cv.width = TW * dpr; cv.height = H * dpr; const g = cv.getContext("2d"); g.scale(dpr, dpr); const R = rng(77), rr = rng(311);
  for (let i = 0; i < 7; i++) { const cx = (i + R() * .6) * TW / 7, cy = H * (.1 + R() * .3), w = 120 + R() * 150; for (const o of [0, TW]) { const x = cx + o, blobs = [[0, 0, .34], [-.3, .06, .24], [.32, .07, .26], [.12, -.1, .24], [-.12, -.12, .2]];
    const draw = (col, dx, dy, k) => { g.fillStyle = col; g.beginPath(); for (const [bx, by, br] of blobs) lobePath(g, x + bx * w + dx * w, cy + by * w + dy * w, br * w * k, 8, rr, .9, .17); g.fill(); };
    draw("#b9b2e0", .01, .09, 1); draw("#fff1d6", 0, 0, 1); draw("#fffdf2", -.035, -.05, .72); draw("#ffffff", -.07, -.09, .36);
    g.save(); g.beginPath(); g.rect(x - w, cy + w * .2, w * 2, w); g.clip(); g.fillStyle = "rgba(185,178,224,.55)"; g.beginPath(); for (const [bx, by, br] of blobs) lobePath(g, x + bx * w, cy + by * w, br * w, 8, rr, .9, .17); g.fill(); g.restore(); } } return cv; }

export function bushTile(H, dpr) { const cv = document.createElement("canvas"); cv.width = TW * dpr; cv.height = H * dpr; const g = cv.getContext("2d"); g.scale(dpr, dpr); const R = rng(5);
  for (let i = 0; i < 9; i++) { const x = (i + R() * .7) * TW / 9, r = 46 + R() * 60; for (const o of [0, -TW, TW]) if (x + o > -r * 3 && x + o < TW + r * 3) leafTree2(x + o, H + 10 + R() * 8, r, ["#17503a", "#2f8452", "#0f3a2b"], INK, 6, g, true); } return cv; }

export function drawFall(cv, dpr) { const g = cv.getContext("2d"), W = 380, H = cv.height / dpr, rr = rng(19); g.scale(dpr, dpr); g.lineJoin = "round"; g.lineCap = "round"; g.strokeStyle = INK;
  const poly = (c, pts, stroke = true) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); if (stroke) g.stroke(); };
  const body = [[0, H], [30, H * .46], [95, H * .22], [200, H * .16], [300, H * .3], [350, H * .55], [380, H]];
  g.lineWidth = 5; poly("#a47e5c", body);
  g.save(); g.beginPath(); body.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.clip();
  poly("#d9ae78", [[30, H * .46], [95, H * .22], [150, H * .2], [130, H * .6], [90, H], [20, H]], false);          // lit face
  poly(mixc("#a47e5c", COOL, .5), [[250, H * .25], [380, H * .5], [380, H], [230, H]], false);                    // cool shaded face
  poly(mixc("#a47e5c", COOL, .72), [[300, H * .3], [380, H * .55], [380, H], [330, H]], false);
  g.strokeStyle = mixc("#a47e5c", COOL, .8); g.globalAlpha = .6; g.lineWidth = 3; for (let i = 0; i < 9; i++) { const x = 20 + rr() * 340, y = H * (.42 + rr() * .45); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18 + rr() * 24, y + 4); g.lineTo(x + 8 + rr() * 16, y + 14); g.stroke(); }
  g.globalAlpha = 1; g.restore(); g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); body.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.stroke();
  // leafy cap on the cliff, built from the same pointed lobes as the trees
  for (let i = 0; i < 16; i++) { const x = 62 + i * 16.5, y = H * (.22 + Math.abs(Math.sin(i * .5)) * .07) - (i > 3 && i < 12 ? H * .05 : 0), r = 17 + rr() * 9;
    g.fillStyle = mixc("#2c7c45", COOL, .35); g.beginPath(); lobePath(g, x, y + 3, r, 5, rr); g.fill(); g.fillStyle = "#4aa63a"; g.beginPath(); lobePath(g, x - 3, y - 2, r * .78, 5, rr); g.fill(); g.fillStyle = "#b7de3c"; g.beginPath(); lobePath(g, x - 6, y - 7, r * .48, 4, rr); g.fill(); g.fillStyle = "#f1ef6a"; g.beginPath(); lobePath(g, x - 8, y - 10, r * .22, 3, rr); g.fill(); }
  const fall = (x, w, top, bot) => { const shape = () => { g.beginPath(); g.moveTo(x, top); g.lineTo(x + w, top); g.quadraticCurveTo(x + w + 8, (top + bot) / 2, x + w + 14, bot); g.lineTo(x - 10, bot); g.quadraticCurveTo(x - 2, (top + bot) / 2, x, top); };
    g.strokeStyle = INK; g.lineWidth = 5; shape(); g.stroke(); g.fillStyle = "#f4fbff"; shape(); g.fill(); g.save(); shape(); g.clip();
    g.fillStyle = "#c3e6f7"; g.fillRect(x + w * .55, top, w, bot); g.fillStyle = mixc("#8fc4ec", COOL, .25); g.fillRect(x + w * .82, top, w, bot);
    g.strokeStyle = "#ffffff"; g.lineWidth = 3; for (let i = 0; i < 4; i++) { const sx = x + 6 + i * (w / 4); g.beginPath(); g.moveTo(sx, top + 6); g.quadraticCurveTo(sx + 3, (top + bot) / 2, sx - 2, bot - 8); g.stroke(); } g.restore(); };
  fall(168, 52, H * .2, H * .9); fall(232, 36, H * .27, H * .9);
  const foam = (dx, dy, k, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 6; i++) { const x = 160 + i * 25 + dx, r = (22 - (i % 2) * 6) * k; lobePath(g, x, H * .93 + dy, r, 6, rr, .8); } g.fill(); };
  g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 6; i++) { const x = 160 + i * 25, r = 22 - (i % 2) * 6; g.moveTo(x + r, H * .93); g.arc(x, H * .93, r, 0, 7); } g.stroke();
  foam(3, 4, 1, "#b9b2e0"); foam(0, 0, .96, "#fffdf4"); foam(-4, -5, .6, "#ffffff");
  g.fillStyle = "#3aa7e0"; g.fillRect(-60, H - 6, 520, 30); g.strokeStyle = "#a6e0f6"; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(i * 70 + 10, H - 2); g.quadraticCurveTo(i * 70 + 30, H - 8, i * 70 + 50, H - 2); g.stroke(); } }
