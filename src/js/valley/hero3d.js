// The hero copy and buttons as real 3D objects.
// The HTML stays where it was (layout, links, keyboard focus, screen readers) but is painted transparent;
// every word and button is measured from it and rebuilt as extruded geometry in an overlay scene where
// one world unit is one CSS pixel, so what you see and what you click stay lined up at every screen size.
import * as THREE from "three";

export function createHero3D({ renderer, reduced, light }) {
  const top = document.getElementById("top"), act = top?.querySelector(".heroact"), cue = top?.querySelector(".cue");
  if (!act) return { update() {}, render() {} };

  const FOV = 30, LAYERS = light ? 3 : 7, SS = 2; // SS: texture pixels per CSS pixel
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 1, 10000), root = new THREE.Group();
  scene.add(root, new THREE.HemisphereLight(0xfff6dd, 0x3c5a34, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(-0.4, 0.7, 1); scene.add(sun);
  const plane = new THREE.PlaneGeometry(1, 1);
  let items = [], w = 0, h = 0, dirty = true, clock = 0, visible = false;
  new ResizeObserver(() => (dirty = true)).observe(act);

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const back = (x) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);

  function texture(cw, ch, paint) {
    const cv = document.createElement("canvas"); cv.width = Math.ceil(cw * SS); cv.height = Math.ceil(ch * SS);
    const x = cv.getContext("2d"); x.scale(SS, SS); paint(x);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    return t;
  }
  const flat = (map, extra) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, ...extra });
  const quad = (mat, cw, ch, x, y, z, order) => { const m = new THREE.Mesh(plane, mat); m.scale.set(cw, ch, 1); m.position.set(x, y, z); m.renderOrder = order; return m; };

  // one word as a stack of layers: dark sides behind, lit face in front
  function word(text, st, box, { underline = 0 } = {}) {
    const size = st.size, pad = size * 0.6, cw = box.width + pad * 2, ch = size * 1.6 + pad;
    const paint = (face) => (x) => {
      x.font = `${st.weight} ${size}px ${st.family}`; if ("letterSpacing" in x) x.letterSpacing = st.spacing;
      x.textBaseline = "middle"; x.lineJoin = "round"; x.miterLimit = 2;
      const bx = pad, by = ch / 2, line = () => underline && x.fillRect(bx, by + size * 0.5, underline, Math.max(1.5, size * 0.08));
      x.lineWidth = Math.max(2.5, size * 0.17); x.strokeStyle = face ? "#0b2b24" : "#04150f"; x.strokeText(text, bx, by);
      if (face) { const g = x.createLinearGradient(0, by - size / 2, 0, by + size / 2); g.addColorStop(0, "#ffffff"); g.addColorStop(1, st.color); x.fillStyle = g; }
      else x.fillStyle = "#0f3d2f";
      x.fillText(text, bx, by); line();
    };
    const g = new THREE.Group(), mats = [], side = flat(texture(cw, ch, paint(false))), face = flat(texture(cw, ch, paint(true)));
    const step = Math.max(0.35, size * 0.028); // shallower on small print so it stays crisp
    for (let k = LAYERS; k > 0; k--) g.add(quad(side, cw, ch, k * step * 0.55, -k * step, -k * step * 2, LAYERS - k));
    g.add(quad(face, cw, ch, 0, 0, 0, LAYERS + 1)); mats.push(side, face);
    return { g, mats };
  }

  // a chamfered slab that matches the page's button shape, with the label on its face
  function button(el, label, st, box, primary) {
    const W = box.width, H = box.height, c = 10, depth = 14, s = new THREE.Shape();
    s.moveTo(-W / 2, -H / 2 + c); s.lineTo(-W / 2, H / 2); s.lineTo(W / 2 - c, H / 2); s.lineTo(W / 2, H / 2 - c); s.lineTo(W / 2, -H / 2); s.lineTo(-W / 2 + c, -H / 2); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelOffset: -2, bevelSegments: 2 });
    geo.translate(0, 0, -depth);
    const cap = new THREE.MeshBasicMaterial({ color: primary ? 0xc6f04e : 0x14402f, transparent: true, toneMapped: false });
    const sides = new THREE.MeshLambertMaterial({ color: primary ? 0x6d9420 : 0x08231a, transparent: true });
    const text = flat(texture(W, H, (x) => {
      x.font = `${st.weight} ${st.size}px ${st.family}`; x.textBaseline = "middle"; x.textAlign = "center";
      x.fillStyle = primary ? "#071c18" : "#fbf5e7"; x.fillText(label, W / 2, H / 2 + 1);
    }));
    const g = new THREE.Group(), slab = new THREE.Mesh(geo, [cap, sides]); slab.renderOrder = 1;
    const base = new THREE.Mesh(geo, sides); base.position.set(3, -6, -6); base.renderOrder = 0; // a darker block behind gives the key its height
    g.add(base, slab, quad(text, W, H, 0, 0, 2.6, LAYERS + 2));
    return { g, mats: [cap, sides, text], el };
  }

  const styleOf = (el, color) => { const s = getComputedStyle(el); return { size: parseFloat(s.fontSize), weight: s.fontWeight, family: s.fontFamily, spacing: s.letterSpacing === "normal" ? "0px" : s.letterSpacing, color }; };

  // every word under `el` with its own on-screen box, so wrapping is whatever the browser decided
  function words(el) {
    const out = [], walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
    for (let n; (n = walker.nextNode());) {
      const upper = getComputedStyle(n.parentElement).textTransform === "uppercase";
      for (const m of n.data.matchAll(/\S+/g)) {
        range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
        const box = range.getClientRects()[0];
        if (box && box.width) out.push({ text: upper ? m[0].toUpperCase() : m[0], box, parent: n.parentElement });
      }
    }
    out.forEach((u, i) => { // a link's underline runs on to the next word of the same line
      const next = out[i + 1], joined = next && next.parent === u.parent && Math.abs(next.box.top - u.box.top) < 2;
      u.underline = u.parent.tagName === "A" ? (joined ? next.box.left - u.box.left : u.box.width) : 0;
    });
    return out;
  }

  function clear() {
    for (const it of items) { it.mats.forEach((m) => { m.map?.dispose(); m.dispose(); }); it.g.traverse((o) => { if (o.geometry && o.geometry !== plane) o.geometry.dispose(); }); }
    root.clear(); items = [];
  }

  function layout() {
    clear();
    const tr = top.getBoundingClientRect(), pageX = tr.left + scrollX, pageY = tr.top + scrollY;
    // offsets ignore the CSS transforms used by the scroll-away transition, so measuring mid-scroll is still exact
    const ar = act.getBoundingClientRect(), dx = pageX + act.offsetLeft - ar.left, dy = pageY + act.offsetTop - ar.top;
    const add = (it, box, ox, oy, line) => { it.x = box.left + ox + box.width / 2; it.y = box.top + oy + box.height / 2; it.line = line; it.p = 0; items.push(it); root.add(it.g); };
    const text = (el, color, line, ox = dx, oy = dy) => { for (const u of words(el)) if (!u.parent.closest("[aria-hidden]") || el === cue) add(word(u.text, styleOf(u.parent, color), u.box, u), u.box, ox, oy, line); };

    const tag = act.querySelector(".hero-tag"); if (tag) text(tag, "#f4ffd2", 0);
    const facts = [...act.querySelectorAll(".hero-facts li")].filter((li) => li.offsetParent);
    facts.forEach((li, i) => {
      text(li, "#dff0e4", 1);
      if (i) { // the separator dot is drawn by CSS, so give it its own 3D piece
        const st = styleOf(li, "#c6f04e"), r = li.getBoundingClientRect(), gap = parseFloat(getComputedStyle(li, "::before").marginLeft) || 0;
        const box = { left: r.left + gap, top: r.top, width: st.size * 0.3, height: r.height };
        add(word("·", st, box), box, dx, dy, 1);
      }
    });
    const phone = matchMedia("(max-width:560px)").matches;
    for (const a of act.querySelectorAll(".hero-cta .btn")) {
      const r = a.getBoundingClientRect(); if (!r.width) continue;
      const primary = !a.classList.contains("btn-ghost");
      if (!primary && phone) text(a, "#fbf5e7", 2); // a plain underlined link on phones
      else add(button(a, a.textContent.trim(), styleOf(a), r, primary), r, dx, dy, 2);
    }
    const ask = act.querySelector(".hero-ask");
    if (ask && ask.offsetParent) for (const u of words(ask)) { const link = u.parent.tagName === "A"; add(word(u.text, styleOf(u.parent, link ? "#c6f04e" : "#fbf5e7"), u.box, u), u.box, dx, dy, 2); }

    if (cue && cue.offsetParent) {
      const cr = cue.getBoundingClientRect(), ox = pageX + cue.offsetLeft - cue.offsetWidth / 2 - cr.left, oy = pageY + cue.offsetTop - cr.top;
      text(cue, "#fbf5e7", 3, ox, oy);
      const geo = new THREE.ConeGeometry(8, 16, 4), mat = new THREE.MeshLambertMaterial({ color: 0xc6f04e, transparent: true });
      const g = new THREE.Group(), cone = new THREE.Mesh(geo, mat); cone.rotation.x = Math.PI; g.add(cone);
      add({ g, mats: [mat], spin: cone }, { left: cr.left + cr.width / 2 - 8, top: cr.bottom - 24, width: 16, height: 16 }, ox, oy, 3);
    }
    items.forEach((it, i) => (it.delay = it.line * 0.16 + (i % 9) * 0.025));
    document.documentElement.classList.add("hero3d");
  }

  return {
    scene, camera,
    update(dt, time, sy, show, width, height) {
      if (dirty || width !== w || height !== h) {
        w = width; h = height; dirty = false;
        camera.aspect = w / h; camera.position.z = h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)); camera.updateProjectionMatrix();
        layout(); if (show) clock = 9; // a relayout while on screen should not replay the entrance
      }
      clock = show ? clock + dt : 0;
      visible = false;
      items.forEach((it, i) => {
        const goal = show && clock > it.delay ? 1 : 0;
        it.p = reduced ? goal : clamp(it.p + (goal ? dt / 0.7 : -dt / 0.3));
        it.g.visible = it.p > 0.002; if (!it.g.visible) return;
        visible = true;
        const e = goal ? back(it.p) : it.p, fade = clamp(it.p * 1.8), sway = reduced ? 0 : Math.sin(time * 1.1 + it.line * 0.9 + it.x * 0.006);
        const hover = it.el && it.el.matches(":hover, :focus-visible"), press = it.el && it.el.matches(":active");
        it.lift = (it.lift || 0) + ((press ? -7 : hover ? 10 : 0) - (it.lift || 0)) * Math.min(1, dt * 14);
        it.g.position.set(it.x - w / 2, h / 2 - (it.y - sy) - (1 - e) * 40 + sway * 1.2 + it.lift * 0.25, it.lift);
        if (it.el) it.g.rotation.set(-0.2 - (1 - e) * 1.2, -0.1 + sway * 0.05, 0);
        else it.g.rotation.set(-(1 - e) * 1.3, -0.12 + sway * 0.05, 0);
        if (it.spin) { it.spin.rotation.y = time * 2; it.g.position.y += reduced ? 0 : Math.sin(time * 3) * 4; }
        for (const m of it.mats) m.opacity = fade;
      });
    },
    render() {
      if (!visible) return;
      const auto = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(scene, camera); renderer.autoClear = auto;
    },
  };
}
