/* Falling into a hole (hole.js), and climbing back out. layout.js loads this when someone does.

   It's all real, not a picture of it: the page around the hole grows until the page in the hole has the whole window. That one is laid out just like the real one, so then the real one
   can take its place without anyone noticing. Climbing out is the same thing backward.
   Places are in px of the window. A matrix is [a, b, c, d, x, y], the way CSS has them. */

import { make, pageCSS } from "./hole.js?v=8";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => (t = clamp(t, 0, 1)) * t * (3 - 2 * t), root = document.documentElement;
const mul = ([a, b, c, d, x, y], [e, f, g, h, p, q]) => [a * e + c * f, b * e + d * f, a * g + c * h, b * g + d * h, a * p + c * q + x, b * p + d * q + y];   // the second one first, then the first
const inv = ([a, b, c, d, x, y]) => { const n = a * d - b * c; return [d / n, -b / n, -c / n, a / n, (c * y - d * x) / n, (b * x - a * y) / n]; };

/* From its place in the hole (m) to the whole window. Gives back what it is in between, for e from 0 to 1. It grows by the same factor all the time, around the one spot that stays where it is, and turns on the way if the hole is turned. */
function between(m) {
  const [a, b, c, d, x, y] = m, p = (a + d) / 2, q = (b - c) / 2, s = Math.hypot(p, q), turn = Math.atan2(q, p), ux = 1 - p, uy = -q, n = ux * ux + uy * uy, still = n < 1e-3 ? null : [(x * ux + y * uy) / n, (y * ux - x * uy) / n];
  const ra = (p * a + q * b) / s / s, rb = (p * b - q * a) / s / s, rc = (p * c + q * d) / s / s, rd = (p * d - q * c) / s / s;   // what's left once it only turned and grew: a hole can be stretched, too
  return e => {
    const f = 1 - e, k = s ** f, u = k * Math.cos(turn * f), v = k * Math.sin(turn * f), A = 1 + (ra - 1) * f, B = rb * f, C = rc * f, D = 1 + (rd - 1) * f;
    return [u * A - v * B, v * A + u * B, u * C - v * D, v * C + u * D, ...(still ? [still[0] - u * still[0] + v * still[1], still[1] - v * still[0] - u * still[1]] : [x * f, y * f])];
  };
}
// The spot in a shape that's farthest from its edge, and how far that is.
function roomiest(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0; let best = [x0 + w / 2, y0 + h / 2, Math.min(w, h) / 20];
  for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) {
    const x = x0 + w * i / 24, y = y0 + h * j / 24; let near = Infinity, inside = false;
    for (let n = 0, m = pts.length - 1; n < pts.length; m = n++) { const [a, b] = pts[m], [c, d] = pts[n], u = c - a, v = d - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v || 1), 0, 1); near = Math.min(near, Math.hypot(x - a - u * t, y - b - v * t)); if (d > y !== b > y && x < (a - c) * (y - d) / (b - d) + c) inside = !inside; }
    if (inside && near > best[2]) best = [x, y, near];
  } return best;
}

/* Goes through. view: what's in the hole, sheet: the page around it, edge: the hole's outline in % of its size, if it has a shape of its own. secs: how long that takes.
   out: backward. Then it waits until start() is called, and scrolled says how far the page in there was scrolled.
   zoomed: they got here by zooming (roam.js), so it goes on just as fast.
   Gives back { done, start, stop, mirrored }, or nothing when it can't be done. */
export function through(view, sheet, { edge, secs = 1.2, out = false, scrolled = null, zoomed = false } = {}) {
  const { hole } = view; for (const a of hole.win.getAnimations()) a.finish();   // it fades in when it arrives
  if (zoomed) { const r = view.getBoundingClientRect(); secs = clamp(Math.log(Math.max(root.clientWidth / r.width, innerHeight / r.height, 1.2)) / 2.4, .4, 1.8); }
  const { W, H, k: k0, tx: x0, ty: y0, base, down: own } = hole.size(), piece = view.closest(".piece"), look = view.parentElement, { w, h, style: s = {} } = view.it, quiet = new AbortController(), { signal } = quiet;
  if (out) view.style.transform = view.style.transition = "none"; const m0 = hole.matrix(), det = m0[0] * m0[3] - m0[1] * m0[2], lean = new DOMMatrix(getComputedStyle(view).transform).a || 1; if (!(Math.abs(det) > 1e-7)) { view.style.transform = view.style.transition = ""; return null; }   // lean: it's a little bigger while the mouse is on it. On the way out it isn't, or it would land beside the pixels
  const k = k0 * lean, tx = w / 2 + (x0 - w / 2) * lean, ty = h / 2 + (y0 - h / 2) * lean, mirror = det < 0 ? [-1, 0, 0, 1, W, 0] : [1, 0, 0, 1, 0, 0], way = between(mul(m0, mirror)), back = inv(m0), box = sheet.getBoundingClientRect(); view.style.transform = view.style.transition = "none";   // a flipped hole ends up as the page's mirror image
  // The hole's own shape widens until it's the whole window in there, which is never smaller than the hole.
  const L = -tx, R = tx + W * k - w, T = -ty, B = ty + H * k - h, round = edge ? null : s.shape === "circle" ? [w / 2, h / 2] : [s.round || 0, s.round || 0], pts = edge?.map(([x, y]) => [x / 100 * w, y / 100 * h]), [px, py, pr] = edge || s.soft ? roomiest(pts || [[0, 0], [w, 0], [w, h], [0, h]]) : [w / 2, h / 2, 1];
  const most = Math.max(1, ...[[-L, -T], [w + R, -T], [-L, h + B], [w + R, h + B]].map(([x, y]) => Math.hypot(x - px, y - py))) / pr * (s.soft ? 1 + s.soft / 60 : 1.06), rims = edge ? [...piece.querySelectorAll(":scope > svg filter")] : [], were = rims.map(e => ["x", "y", "width", "height"].map(q => [q, e.getAttribute(q)]));
  // See-through, blurry or oddly colored holes get clear on the way. An outline that follows a shape is a filter too, and stays: it's out of the window by then.
  const clears = []; for (let e = look; e !== sheet; e = e.parentElement) { const { opacity, filter } = getComputedStyle(e), to = { ...(opacity !== "1" ? { opacity: 1 } : {}), ...(filter !== "none" && !filter.includes("url(") ? { filter: "none" } : {}) }; if (Object.keys(to).length) clears.push([e, to]); }
  // Whatever is in front of the hole goes away on the way, and so does the shade in it.
  const front = []; for (let e = piece.nextElementSibling; e; e = e.nextElementSibling) front.push(e); const lamp = sheet.querySelector(":scope > .lamp"); if (lamp) front.push(lamp);
  const fades = [...front.map(e => [e, { opacity: 0 }]), [look, { opacity: 0 }, { pseudoElement: "::after" }], ...clears].map(([e, to, how]) => { const a = e.animate([to], { duration: 1000, fill: "both", ...how }); a.pause(); return a; }), held = piece.getAnimations({ subtree: true }).filter(a => a.animationName && a.playState === "running"); for (const a of held) a.pause();
  function put(e) {
    const o = smooth((e - .15) / .85), wide = w + (L + R) * o, high = h + (T + B) * o, open = most ** o, [a, b, c, d, p, q] = mul(mul(way(e), mirror), back);
    sheet.style.transform = `matrix(${a}, ${b}, ${c}, ${d}, ${a * box.left + c * box.top + p - box.left}, ${b * box.left + d * box.top + q - box.top})`; hole.inner.style.transform = `translate(${tx + L * o}px, ${ty + T * o}px) scale(${k})`;
    Object.assign(look.style, { width: wide + "px", height: high + "px", left: (R - L) / 2 * o + "px", top: (B - T) / 2 * o + "px" }); if (round) look.style.borderRadius = `${round[0] * (1 - o)}px / ${round[1] * (1 - o)}px`;
    if (pts && !s.soft) look.style.clipPath = `polygon(${pts.map(([x, y]) => `${(px + (x - px) * open + L * o).toFixed(2)}px ${(py + (y - py) * open + T * o).toFixed(2)}px`).join(", ")})`;
    if (s.soft) for (const n of ["mask", "webkitMask"]) { look.style[n + "Size"] = `${w * open}px ${h * open}px`; look.style[n + "Position"] = `${px - px * open + L * o}px ${py - py * open + T * o}px`; }
    for (const [i, f] of rims.entries()) { const v = Object.fromEntries(were[i]), gx = Math.max(L, R) * o + (wide - w) / 2, gy = Math.max(T, B) * o + (high - h) / 2; f.setAttribute("x", v.x - gx); f.setAttribute("y", v.y - gy); f.setAttribute("width", +v.width + 2 * gx); f.setAttribute("height", +v.height + 2 * gy); }
    if (scrolled !== null) hole.win.scrollTop = own + (scrolled - own) * e; for (const f of fades) f.currentTime = clamp((e - .4) / .45, 0, 1) * 1000;
  }
  for (const t of ["wheel", "touchmove", "keydown", "pointerdown", "mousedown", "click"]) addEventListener(t, e => { if (t !== "keydown" || !e.ctrlKey && !e.altKey && !e.metaKey && !/^F\d/.test(e.key)) { e.preventDefault(); e.stopPropagation(); } }, { capture: true, passive: false, signal });   // for this one second
  let frame = 0, t0 = 0, ok; const done = new Promise(q => ok = q); root.classList.add("falling"); hole.sharpen(); put(out ? 1 : 0);
  const step = t => { t0 ||= t; const p = clamp((t - t0) / 1000 / secs, 0, 1), e = zoomed ? 1 - (1 - p) ** 1.5 : smooth(p); put(out ? 1 - e : e); if (p < 1) frame = requestAnimationFrame(step); else end(true); }, start = () => { frame ||= requestAnimationFrame(step); };
  function end(well) { cancelAnimationFrame(frame); quiet.abort(); if (out || !well) tidy(); ok(well); }
  function tidy() {
    root.classList.remove("falling"); sheet.style.transform = view.style.transform = view.style.transition = ""; hole.inner.style.transform = base; if (scrolled !== null) hole.win.scrollTop = own; for (const n of ["width", "height", "left", "top", "borderRadius", "clipPath", "maskSize", "maskPosition", "webkitMaskSize", "webkitMaskPosition"]) look.style[n] = "";
    rims.forEach((f, i) => were[i].forEach(([n, v]) => f.setAttribute(n, v))); for (const a of fades) a.cancel(); for (const a of held) a.play();
  }
  addEventListener("resize", () => { put(out ? 0 : 1); end(true); }, { signal }); if (!out) start();
  return { done, start, stop: () => end(false), mirrored: det < 0 };
}

/* ---------- the moment one page takes the other's place ---------- */
// What moves by itself keeps its rhythm: notes how far all of a layer's movements are, to put another copy of that layer in step with it.
const all = el => [el, ...el.querySelectorAll("*")], moving = el => { const n = new Map(all(el).map((e, i) => [e, i])); return el.getAnimations({ subtree: true }).filter(a => a.animationName && !a.effect?.pseudoElement && n.has(a.effect?.target)).map(a => [`${a.animationName} ${n.get(a.effect.target)}`, a]); };
const rhythm = placed => new Map(placed.map(({ it, el }) => [it.id, new Map(moving(el).filter(([, a]) => a.playState !== "paused").map(([k, a]) => [k, a.currentTime]))]));
// over: what each layer's classes were. A movement that was set off there and is done, like appearing when the page opens, is done here too.
function inStep(placed, had, over) {
  for (const { it, el } of placed) {
    const was = had.get(it.id), past = over?.get(it.id), kept = new Set(); if (was?.size) for (const [k, a] of moving(el)) if (was.has(k) && a.playState !== "paused") { a.currentTime = was.get(k); kept.add(a); }
    if (past) for (const a of el.getAnimations({ subtree: true })) { const go = "go" + /\bm(\d+)\b/.exec(a.effect?.target?.className)?.[1]; if (!kept.has(a) && past.has(go) && el.classList.contains(go) && a.effect.getComputedTiming().endTime !== Infinity) a.finish(); }
  }
}

const goes = (e, ms) => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: "ease-in-out", fill: "forwards" }).finished.catch(() => {});
/* Keeps what's in the hole in front of everything while the real page is put in place below it. Gives back { step(placed), away() }. */
export function lift(view, mirrored) {
  const { hole } = view, { W, down } = hole.size(), cover = make("div", "turning"), t0 = performance.now(), had = rhythm(hole.placed), over = new Map(hole.placed.map(({ it, el }) => [it.id, new Set(el.classList)])); view.style.transform = ""; hole.inner.style.transform = mirrored ? `matrix(-1, 0, 0, 1, ${W}, 0)` : "none"; cover.append(view); document.body.append(cover); hole.win.scrollTop = down; root.classList.remove("falling"); inStep(hole.placed, had);
  const step = placed => { const late = performance.now() - t0; inStep(placed, new Map([...had].map(([id, m]) => [id, new Map([...m].map(([k, t]) => [k, t === null ? t : t + late]))])), over); };
  return { step, async away() { await goes(cover, mirrored ? 420 : 260); hole.off(); cover.remove(); } };
}
/* The same for a whole page that's on its way out, with its own CSS: css is what dressPage made for it. y: how far it was scrolled, water: its watercolor. */
export function shelter({ sheet, placed }, css, y, water) {
  const cover = make("div", "turning"), shade = cover.attachShadow({ mode: "open" }), win = make("div"), had = rhythm(placed); for (const f of sheet.querySelectorAll("iframe")) { const g = make("div"); g.style.cssText = "width:100%;height:100%;background:#8884"; f.replaceWith(g); }   // it would load all over again
  win.style.cssText = `position:absolute;left:0;top:0;width:${root.clientWidth}px;height:${innerHeight}px;overflow:hidden`; win.append(sheet); shade.append(Object.assign(make("style"), { textContent: pageCSS() + css }), win); document.body.append(cover); win.scrollTop = y; inStep(placed, had);
  return { async away() { await goes(cover, 200); water?.off(); cover.remove(); } };
}
