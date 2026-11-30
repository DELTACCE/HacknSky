// Golden-hour backdrop for /register/: banded sky + three cel-shaded ridges, drawn once on a canvas.
import { SK, LAYERS, TW, bandedSky, makeTile } from "./toonscene.js";
function paint() {
  const cv = document.getElementById("regbg"), sky = document.getElementById("regsky"); if (!cv || !sky) return;
  const w = innerWidth, h = Math.round(innerHeight * .44); cv.width = w; cv.height = h; const g = cv.getContext("2d");
  sky.style.background = bandedSky(SK.morning.top, SK.morning.hor, 70);
  [LAYERS[1], LAYERS[3], LAYERS[4]].forEach((L, i) => { const tile = makeTile({ ...L, base: [.5, .66, .82][i], amp: .2 }, h, 31 + i * 5, 1); for (let x = 0; x < w; x += TW) g.drawImage(tile, x, 0); });
}
paint(); let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(paint, 300); });
