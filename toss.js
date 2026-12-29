/* Things visitors can throw: they slide or fall, tumble, roll, bounce off the edges of the page and off each other, and pile up. live.js loads this when a page has some.

   The movements it's for, see moves.js. Only what's different from usual is in there:
     loose   can be thrown. way: nothing: it slides until it stops. "fall": it falls. "back": it springs back to its place. "stay": it stays where it's put, like a fridge magnet
             by: how bouncy it is, in %. far: how far it slides, 0 to 100, and then it never stops. pull: how heavy it is, in %. Below 0 it rises like a balloon
             on, from: what else makes it come loose, besides being grabbed. kick, dir: the push it gets then, in px a second, and which way
             stiff: it doesn't tumble. ghost: it goes through the others. pushed: the mouse pushes it along. edge: what stops it, if that isn't the edge of the page: "window" or "none"
             home: after how many seconds it goes back to its place. each: every letter or word by itself. wait, gap: how long until it comes loose
     solid   what's thrown bumps into it. by: how hard it kicks that away, in %

   How it works: everything gets an outline with a few corners, or it's round, measured from what can be seen of it. A few hundred times a second everything moves a tiny bit,
   and whatever touches gets pushed apart (sequential impulses, the way Box2D does it). All of it in page units. It sleeps when everything's lying still. */

import { usual, wayOf, splitsHere } from "./moves.js?v=8";
import { shapePoints } from "./looks.js?v=8";
import { canvasIn, pictureIn, framedOutside } from "./pieces.js?v=8";

const D = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FALLS = 2200, FASTEST = 4200, SLOP = .4, MOST = 250;   // px a second every second, px a second, how far things may sink into each other, and how many letters of one layer come apart

/* ---------- outlines ---------- */
const N = 120; let sheet = null; const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), paper = () => sheet ||= Object.assign(document.createElement("canvas"), { width: N, height: N }).getContext("2d", { willReadFrequently: true });
function hull(pts) {   // a rubber band around them
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = list => { const out = []; for (const p of list) { while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop(); out.push(p); } out.pop(); return out; };
  return [...half(pts), ...half(pts.reverse())];
}
function fewer(h, most = 12) {   // without the corners that matter least
  h = h.slice(); while (h.length > most) { let k = 0, least = Infinity; for (let i = 0; i < h.length; i++) { const a = Math.abs(cross(h[i], h.at(i - 1), h[(i + 1) % h.length])); if (a < least) { least = a; k = i; } } h.splice(k, 1); } return h;
}
// The outline of what gets drawn, w by h, with its middle at 0, 0.
function traced(w, h, draw) {
  const kx = (N - 6) / w, ky = (N - 6) / h, c = paper(); let data; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, N, N); c.save(); c.setTransform(kx, 0, 0, ky, N / 2, N / 2); try { draw(c); } catch { c.restore(); return null; } c.restore();
  try { ({ data } = c.getImageData(0, 0, N, N)); } catch { return null; } const pts = [];
  for (let y = 0; y < N; y++) { let a = -1, b = -1; for (let x = 0; x < N; x++) if (data[(y * N + x) * 4 + 3] > 110) { if (a < 0) a = x; b = x; } if (a >= 0) pts.push([a, y], [b + 1, y], [a, y + 1], [b + 1, y + 1]); }
  return pts.length > 4 ? hull(pts).map(([x, y]) => [(x - N / 2) / kx, (y - N / 2) / ky]) : null;
}
const boxed = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
// A layer's outline, in its own units around its middle.
function outlineOf({ it, el }) {
  const s = it.style || {}, { kind } = it, look = el.querySelector(".look"), words = kind === "text" || kind === "box", edge = s.border && s.border.line !== "none" && framedOutside(it) ? s.border.w : 0, w = (words ? look.offsetWidth : it.w) + 2 * edge, h = Math.max(words ? look.offsetHeight : it.h, 3) + 2 * edge, shape = shapePoints(s.shape), plain = !s.fill && !s.fade && !s.border?.w;
  if (kind === "text" && plain) { const c = getComputedStyle(el.querySelector(".words")), size = parseFloat(c.fontSize), more = Math.max(0, (parseFloat(c.lineHeight) || size * 1.2) - size * .92) / 2; return boxed(w, Math.max(4, h - 2 * more)); }   // letters don't fill their lines
  if (!(kind === "image" || kind === "drawing" || kind === "eye" || shape || s.round > 4)) return boxed(w, h);
  return fewer(traced(w, h, c => {
    if (shape) { c.beginPath(); for (const [x, y] of shape) c.lineTo((x / 100 - .5) * w, (y / 100 - .5) * h); c.closePath(); c.clip(); } else if (kind === "eye") { c.beginPath(); c.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); c.clip(); } else if (s.round) { c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, Math.min(s.round, w / 2, h / 2)); c.clip(); }
    const pic = !plain ? null : kind === "image" ? pictureIn(el) : kind === "drawing" ? canvasIn(el) : null, q = it.crop; if (!pic) return c.fillRect(-w / 2, -h / 2, w, h); if (!q) return c.drawImage(pic, -it.w / 2, -it.h / 2, it.w, it.h);
    c.beginPath(); c.rect(-it.w / 2, -it.h / 2, it.w, it.h); c.clip(); c.drawImage(pic, -it.w / 2 - q.x, -it.h / 2 - q.y, q.w, q.h);
  }) || boxed(w, h));
}
// A letter's or a word's outline, around the middle of its little box, in the layer's units.
const known = new Map();
function letterOutline(e) {
  const c = getComputedStyle(e), size = parseFloat(c.fontSize), font = `${c.fontStyle} ${c.fontWeight} 100px ${c.fontFamily}`, text = e.textContent, key = font + text; let got = known.get(key);
  if (!got) {
    const p = paper(); p.save(); p.font = font; const m = p.measureText(text); p.restore(); const up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent, left = m.actualBoundingBoxLeft, right = m.actualBoundingBoxRight, w = left + right, h = up + down;
    const x = (right - left - m.width) / 2, y = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent + down - up) / 2;   // the middle of what's inked, from the middle of its little box
    const line = w > 0 && h > 0 && traced(w, h, q => { q.font = font; q.fillText(text, (left - right) / 2, (up - down) / 2); }); got = line ? fewer(line, 9).map(([a, b]) => [(a + x) / 100, (b + y) / 100]) : null; known.set(key, got);
  }
  return got ? got.map(([x, y]) => [x * size, y * size]) : boxed(Math.max(2, e.offsetWidth), Math.max(2, e.offsetHeight * .6));
}
function measured(p) {   // its middle, how heavy it is, and how hard it is to turn
  let a = 0, x = 0, y = 0, I = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length], c = x1 * y2 - x2 * y1; a += c / 2; x += (x1 + x2) * c / 6; y += (y1 + y2) * c / 6; I += c * (x1 * x1 + x1 * x2 + x2 * x2 + y1 * y1 + y1 * y2 + y2 * y2) / 12; }
  if (a < 0) return measured(p.reverse()); if (a < 1) return null; x /= a; y /= a; const pts = p.map(q => [q[0] - x, q[1] - y]), far = pts.map(q => Math.hypot(...q)), most = Math.max(...far);
  const round = p.length > 6 && Math.min(...far) > most * .9 && a > Math.PI * most * most * .88; return { mid: [x, y], pts, m: a, I: I - a * (x * x + y * y), r: round ? Math.sqrt(a / Math.PI) : 0 };
}

/* ---------- how two of them touch ---------- */
const around = b => { b.x0 = b.x - b.r; b.x1 = b.x + b.r; b.y0 = b.y - b.r; b.y1 = b.y + b.r; };
const facing = V => V.map(([x, y], i) => { const [p, q] = V[(i + 1) % V.length], l = Math.hypot(p - x, q - y) || 1; return [(q - y) / l, (x - p) / l]; });
function sides(b) { const { V } = b, X = V.map(p => p[0]), Y = V.map(p => p[1]); b.N = facing(V); b.x0 = Math.min(...X); b.x1 = Math.max(...X); b.y0 = Math.min(...Y); b.y1 = Math.max(...Y); }   // the same for one that may be stretched, too
function lay(b) {   // where its corners are now, and which way its sides face
  if (b.r) return around(b); const { pts, nor, x, y } = b, n = pts.length, c = Math.cos(b.a), s = Math.sin(b.a); if (b.V?.length !== n || !b.mine) { b.V = pts.map(() => [0, 0]); b.N = pts.map(() => [0, 0]); b.mine = true; }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) { const [p, q] = pts[i], [k, l] = nor[i], v = b.V[i], w = b.N[i], X = v[0] = x + c * p - s * q, Y = v[1] = y + s * p + c * q; w[0] = c * k - s * l; w[1] = s * k + c * l; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; } b.x0 = x0; b.x1 = x1; b.y0 = y0; b.y1 = y1;
}
// All of these give { nx, ny: which way it is from A to B, at: [[x, y, how deep, which corner], ...] }, or nothing when they don't touch.
function least(P, Q) { let best = -Infinity, side = 0; for (let i = 0; i < P.V.length; i++) { const [nx, ny] = P.N[i], [px, py] = P.V[i]; let d = Infinity; for (const [x, y] of Q.V) { const s = (x - px) * nx + (y - py) * ny; if (s < d) d = s; } if (d > best) { best = d; side = i; if (d > 0) break; } } return [best, side]; }
function corners(A, B) {
  const [da, ia] = least(A, B); if (da > 0) return null; const [db, ib] = least(B, A); if (db > 0) return null; const flip = db > da + .02, P = flip ? B : A, Q = flip ? A : B, i = flip ? ib : ia, [nx, ny] = P.N[i], [vx, vy] = P.V[i], [ex, ey] = P.V[(i + 1) % P.V.length];
  let j = 0, low = Infinity; for (let k = 0; k < Q.N.length; k++) { const d = Q.N[k][0] * nx + Q.N[k][1] * ny; if (d < low) { low = d; j = k; } } const [ax, ay] = Q.V[j], [bx, by] = Q.V[(j + 1) % Q.V.length];
  const long = Math.hypot(ex - vx, ey - vy) || 1, tx = (ex - vx) / long, ty = (ey - vy) / long, ta = (ax - vx) * tx + (ay - vy) * ty, tb = (bx - vx) * tx + (by - vy) * ty, at = [], span = tb - ta || 1e-9;
  for (const [t, n] of [[clamp(ta, 0, long), 0], [clamp(tb, 0, long), 1]]) { const k = clamp((t - ta) / span, 0, 1), x = ax + (bx - ax) * k, y = ay + (by - ay) * k, d = (x - vx) * nx + (y - vy) * ny; if (d < 0) at.push([x - nx * d / 2, y - ny * d / 2, -d, (flip ? 5000 : 0) + i * 100 + j * 2 + n]); }
  return at.length ? flip ? { nx: -nx, ny: -ny, at } : { nx, ny, at } : null;
}
function ball(C, P) {   // a round one and one with corners
  let best = -Infinity, i = 0; for (let k = 0; k < P.V.length; k++) { const d = (C.x - P.V[k][0]) * P.N[k][0] + (C.y - P.V[k][1]) * P.N[k][1]; if (d > C.r) return null; if (d > best) { best = d; i = k; } }
  let [nx, ny] = P.N[i], deep = C.r - best; const v = P.V[i], w = P.V[(i + 1) % P.V.length];
  if (best > 0) { const t = (C.x - v[0]) * (w[0] - v[0]) + (C.y - v[1]) * (w[1] - v[1]), L = (w[0] - v[0]) ** 2 + (w[1] - v[1]) ** 2, q = t < 0 ? v : t > L ? w : null; if (q) { const x = C.x - q[0], y = C.y - q[1], d = Math.hypot(x, y); if (d > C.r) return null; if (d > 1e-6) { nx = x / d; ny = y / d; deep = C.r - d; } } }
  return { nx: -nx, ny: -ny, at: [[C.x - nx * (C.r - deep / 2), C.y - ny * (C.r - deep / 2), deep, 9000]] };
}
function touch(A, B) {
  if (A.r && B.r) { const x = B.x - A.x, y = B.y - A.y, d = Math.hypot(x, y), deep = A.r + B.r - d; if (deep < 0) return null; const nx = d > 1e-6 ? x / d : 0, ny = d > 1e-6 ? y / d : 1; return { nx, ny, at: [[A.x + nx * (A.r - deep / 2), A.y + ny * (A.r - deep / 2), deep, 9001]] }; }
  if (A.r) return ball(A, B); if (!B.r) return corners(A, B); const t = ball(B, A); if (t) { t.nx = -t.nx; t.ny = -t.ny; } return t;
}

/* ---------- the things on a page ---------- */
/* From live.js. pose(el): where a layer's movements have it. carried(q): only the ones that take it somewhere, like a flight. adrift(q, on): those hold still while it isn't in its place. spots(q): where its letters are.
   own(it, x, y): from the page's directions to the layer's. stirs(it): whether something may be moving it. goes(q): whether one of its movements takes it somewhere. lift(q, z): puts it in front, with everything that's stuck to it. What falls goes back to its place among the layers when it's let go, so it can land behind something. The rest stays on top, like papers on a desk. hit(id): it bumped into something.
   jerk(id, x, y, a): something changed how fast it goes by that much, and it's turned that far. less(): for people who want less movement, things only stay where they're put. stir(): there's something to do again. */
export function toss({ pose, carried, adrift, spots, own, stirs, goes, lift, hit, jerk, less, stir }) {
  const all = new Map(), skip = new Set(), wall = () => Array.from({ length: 4 }, () => ({ n: 0, x: 0, y: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, e: 0 })), walls = { page: wall(), window: wall() };
  let list = [], awake = false, was = new Map(), number = 0, top = 1, edges = null, brush = null, hand = null, threw = false;
  const free = b => b.state === "free" || b.state === "held", inHand = b => b.state === "held" || b.state === "carried", key = (A, B) => A.n < B.n ? A.n * 4096 + B.n : B.n * 4096 + A.n, wake = () => { awake = true; for (const b of list) b.quiet = 0; stir(); };
  // A thing's state: home (in its place), free, held, carried (a magnet in someone's hand), put (a magnet that isn't in its place), going (on its way home), gone (it left the page), solid.
  const away = b => b.state !== "home" && b.state !== "solid";

  function refresh(parts) {   // which layers there are. Their outlines are only measured once they're needed
    const now = new Set(parts); for (const [q, t] of all) if (!now.has(q) || t.it !== q.it) { reset(q); all.delete(q); }
    for (const q of parts) if (!all.has(q)) all.set(q, { q, it: q.it, solid: q.f.do === "solid", bodies: null, M: null, adrift: false });
  }
  function reset(q) {   // puts it back, right away, and forgets what it knew about it
    const t = all.get(q); if (!t?.bodies) return; clearTimeout(t.end); for (const b of t.bodies) { if (hand?.b === b) drop(); clearTimeout(b.timer); clearTimeout(b.clock); undo(b); for (const k of skip) if (Math.floor(k / 4096) === b.n || k % 4096 === b.n) skip.delete(k); }
    if (t.adrift) adrift(q, false); if (!t.solid) lift(q, ""); Object.assign(t, { bodies: null, M: null, adrift: false }); list = list.filter(b => b.t !== t); wake();
  }
  const undo = b => { if (b.el) b.el.style.translate = b.el.style.rotate = b.el.style.visibility = ""; };
  const heavy = (m, f, solid) => ({ mid: m.mid, pts: m.pts, nor: facing(m.pts), r: m.r, m: m.m, im: solid ? 0 : 1 / m.m, ii: solid || f.stiff ? 0 : 1 / Math.max(1, m.r ? m.m * m.r * m.r / 2 : m.I) });
  function make(t) {   // measures it. Says whether that worked: a picture may still be on its way
    const { q, it, solid } = t; if (t.bodies) return true; const img = it.kind === "image" && pictureIn(q.el), split = !solid && splitsHere(it, q.f); if (img && !(img.complete && img.naturalWidth) || split && document.fonts.status === "loading") return false;
    const turn = it.rot * D, c = Math.cos(turn), s = Math.sin(turn), out = p => p.map(([x, y]) => [x * it.sx * c - y * it.sy * s, x * it.sx * s + y * it.sy * c]), places = split ? spots(q).slice(0, MOST) : [{ el: q.el.querySelector(".m" + q.n), x: 0, y: 0, whole: true }]; t.goes = !solid && goes(q); if (t.goes) t.M = carried(q);
    t.bodies = places.filter(p => p.el && (!split || p.el.textContent.trim())).map(p => {
      const shape = out(split ? letterOutline(p.el) : outlineOf(q)); if (!measured(shape)) return null; number = number % 4090 + 1;
      const b = { t, n: number, el: solid ? null : p.el, whole: !!p.whole, spot: [p.x, p.y], shape, state: solid ? "solid" : "home", vx: 0, vy: 0, w: 0, a: 0, quiet: 0, e: solid ? usual(q.f, "by") / 100 : 0 }; rebase(b); if (solid) ride(b, 0); return b;
    }).filter(Boolean); list.push(...t.bodies); return true;
  }
  const ready = () => { for (const t of all.values()) if (!t.bodies) make(t); };
  // Its outline and its place, the way the layer's other movements have it right now.
  function rebase(b) {
    const { M, it, q } = b.t, [x, y] = b.spot, at = (x, y, k) => M ? [M.a * x + M.c * y + M.e * k, M.b * x + M.d * y + M.f * k] : [x, y], [X, Y] = b.whole ? [0, 0] : at(x, y, 1); b.ox = it.cx + X; b.oy = it.cy + Y; b.base = b.shape.map(p => at(p[0], p[1], b.whole ? 1 : 0));
    const m = measured(b.base.slice()); if (m) Object.assign(b, heavy(m, q.f, b.state === "solid")); if (b.state === "home" || b.state === "solid") { b.a = 0; b.x = b.ox + b.mid[0]; b.y = b.oy + b.mid[1]; lay(b); }
  }
  function carry(t) {   // a layer that flies around takes its outline along, until something of it comes loose
    if (!t.goes || t.adrift || !t.bodies) return; const M = carried(t.q), W = t.M; if (M === W || M && W && ["a", "b", "c", "d", "e", "f"].every(k => Math.abs(M[k] - W[k]) < 1e-3)) return; t.M = M; t.bodies.forEach(rebase);
  }
  const lean = M => M ? Math.atan2(M.b, M.a) : 0;
  function thaw(t) {   // all of it is home, or on its way there: the layer's other movements go on
    if (!t.adrift || t.bodies.some(b => away(b) && b.state !== "going")) return; t.adrift = false; adrift(t.q, false); const was = lean(t.M); carry(t); const turn = was - lean(t.M); for (const b of t.bodies) if (b.state === "going") { b.a += turn; b.from[2] += turn; }
  }

  /* ---------- coming loose, and going back ---------- */
  function ways(b) {   // how it moves
    const { f } = b.t.q, way = less() ? "stay" : wayOf(f), falls = way === "fall", far = usual(f, "far") / 100, ever = way === "" && far >= 1, slows = falls ? .06 : 14 * (1 - far) ** 3; Object.assign(b, { way, ever, e: ever ? 1 : usual(f, "by") / 100, mu: ever ? 0 : falls ? .55 : .15, gy: falls ? FALLS * usual(f, "pull") / 100 : 0, drag: slows, spin: falls ? .3 : slows, brake: falls || far >= 1 ? 0 : 30 }); if (way === "stay") b.ii = 0;
  }
  const clock = b => { clearTimeout(b.clock); const { home } = b.t.q.f; if (home > 0) b.clock = setTimeout(() => goHome(b), home * 1000); };
  function loosen(b, by) {   // it isn't in its place anymore. by: what bumped into it
    if (b.state !== "home") return; const { t } = b; carry(t); if (t.goes && !t.adrift) { t.adrift = true; adrift(t.q, true); }
    b.state = "free"; ways(b); clock(b); for (const o of list) if (o !== b && o !== by && o.state !== "gone" && o.x0 < b.x1 && o.x1 > b.x0 && o.y0 < b.y1 && o.y1 > b.y0 && touch(b, o)?.at.some(p => p[2] > 1.5)) skip.add(key(b, o));   // what overlaps already doesn't jump apart
    wake();
  }
  function kick(b, many) {
    const { f } = b.t.q, far = usual(f, "kick"), dir = usual(f, "dir"); if (!far || b.state !== "free") return; const a = (dir + (many ? (Math.random() - .5) * 44 : 0)) * D, v = far * (many ? .7 + Math.random() * .6 : 1); b.vx += Math.sin(a) * v; b.vy -= Math.cos(a) * v; if (b.ii) b.w += (Math.random() - .5) * Math.min(14, v / 60);
  }
  // Something set it off: it comes loose, and gets its push. Letters go one after another.
  function letGo(q) {
    const t = all.get(q); if (!t) return; if (!make(t)) return void setTimeout(() => letGo(q), 150); const { wait = 0, gap = splitsHere(q.it, q.f) ? .06 : 0 } = q.f;
    t.bodies.forEach((b, i) => { clearTimeout(b.timer); const go = () => { if (all.get(q) !== t || !["home", "free"].includes(b.state)) return; ready(); loosen(b); kick(b, t.bodies.length > 1); wake(); }, late = wait + gap * i; late > 0 ? b.timer = setTimeout(go, late * 1000) : go(); });
  }
  function goHome(b) {
    clearTimeout(b.timer); clearTimeout(b.clock); if (!away(b) || b.state === "going" || hand?.b === b && hand.real) return; const a = b.a % (2 * Math.PI), turn = a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a;
    Object.assign(b, { state: "going", from: [b.x, b.y, turn], a: turn, since: 0, vx: 0, vy: 0, w: 0 }); b.el.style.visibility = ""; thaw(b.t); wake();
  }
  function settle(b) {   // it's home
    clearTimeout(b.clock); Object.assign(b, { state: "home", vx: 0, vy: 0, w: 0 }); rebase(b); undo(b); thaw(b.t); if (!b.t.bodies.some(away)) lift(b.t.q, "");
  }

  /* ---------- the hand ---------- */
  // Someone pressed on a layer, at a spot on the page. el: on what in there. Says whether there's something to hold.
  function grab(q, el, x, y) {
    const t = all.get(q); threw = false; if (!t || t.solid) return false; ready(); if (!t.bodies?.length) return false; let b = t.bodies[0];
    if (!b.whole) { b = t.bodies.find(b => b.el.contains(el)); let far = 10; if (!b) for (const c of t.bodies) { const d = Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.y0 - y, 0, y - c.y1)); if (d < far) { far = d; b = c; } } }
    if (!b || b.state === "gone") return false; hand = { b, x0: x, y0: y, x, y, real: false }; if (free(b) || b.state === "going") hold(); return true;   // what lies still only comes along once the mouse moves: it may be a click
  }
  function hold() {
    const { b, x0, y0 } = hand, { t } = b; clearTimeout(b.timer); clearTimeout(b.clock); if (b.state === "home") loosen(b); else { ways(b); if (t.goes && !t.adrift) { carry(t); t.adrift = true; adrift(t.q, true); } } clearTimeout(b.clock); const c = Math.cos(-b.a), s = Math.sin(-b.a), dx = x0 - b.x, dy = y0 - b.y;
    Object.assign(hand, { real: true, lx: c * dx - s * dy, ly: s * dx + c * dy }); Object.assign(b, { state: b.way === "stay" ? "carried" : "held", vx: 0, vy: 0, w: b.w * .2 }); lift(t.q, ++top); document.documentElement.classList.add("grabbing"); wake();
  }
  function reach(x, y, z) { hand.x = x; hand.y = y; if (Math.hypot(x - hand.x0, y - hand.y0) * z <= 4) return; threw = true; if (!hand.real) hold(); }
  function bring() {   // a magnet is right where the hand is, and not on a spring like the others
    const { b, lx, ly } = hand, c = Math.cos(b.a), s = Math.sin(b.a), { edge } = b.t.q.f; b.x = hand.x - c * lx + s * ly; b.y = hand.y - s * lx - c * ly; lay(b); if (!edges || edge === "none") return;
    const [l, r, u, d] = edges[edge || "page"]; b.x += b.x0 < l ? l - b.x0 : Math.min(0, r - b.x1); b.y += b.y0 < u ? u - b.y0 : Math.min(0, d - b.y1); lay(b);
  }
  function drop(x, y, z) {   // let go, right there. Says whether it was moved, because then it wasn't a click
    if (!hand) return false; if (z) reach(x, y, z); const { b, real } = hand; if (real && b.state === "carried") { bring(); show(b); } hand = null; document.documentElement.classList.remove("grabbing"); if (!real) return false;
    if (b.way === "stay") Object.assign(b, { state: "put", vx: 0, vy: 0, w: 0 }); else { b.state = "free"; if (b.way === "fall") lift(b.t.q, ""); const v = Math.hypot(b.vx, b.vy); if (v > FASTEST) { b.vx *= FASTEST / v; b.vy *= FASTEST / v; } } clock(b); wake(); return threw;
  }
  // Its spring: it's soft, so things dangle from the hand, and can't be pulled through a wall.
  function pull(h) {
    const { b, lx, ly } = hand, c = Math.cos(b.a), s = Math.sin(b.a), rx = c * lx - s * ly, ry = s * lx + c * ly, o = 2 * Math.PI * 9, a1 = 1.5 + h * o, a2 = h * o * a1, much = a2 / (1 + a2), rate = o / a1, K11 = b.im + b.ii * ry * ry, K12 = -b.ii * rx * ry, K22 = b.im + b.ii * rx * rx, det = K11 * K22 - K12 * K12 || 1e-12;
    const ex = b.vx - b.w * ry + rate * (b.x + rx - hand.x), ey = b.vy + b.w * rx + rate * (b.y + ry - hand.y); let jx = -much * (K22 * ex - K12 * ey) / det, jy = -much * (K11 * ey - K12 * ex) / det; const l = Math.hypot(jx, jy), most = b.m * 90000 * h; if (l > most) { jx *= most / l; jy *= most / l; }
    b.vx += jx * b.im; b.vy += jy * b.im; b.w += (rx * jy - ry * jx) * b.ii;
  }

  /* ---------- what's solid may move by itself ---------- */
  function ride(b, dt) {   // says whether it did
    const { m, solid } = pose(b.t.q.el), had = b.M, M = m ? [m.a, m.b, m.c, m.d, m.e, m.f] : [1, 0, 0, 1, 0, 0]; b.off = solid < .05; b.from = null; b.vx = b.vy = b.w = 0; if (had?.every((v, i) => Math.abs(v - M[i]) < 1e-4)) return false; b.M = M;
    const { V, r, x, y } = b, det = M[0] * M[3] - M[1] * M[2], at = ([x, y]) => [b.ox + M[0] * x + M[2] * y + M[4], b.oy + M[1] * x + M[3] * y + M[5]], turn = Math.atan2(M[1], M[0]), far = ((turn - (b.turn ?? turn)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; b.turn = turn; [b.x, b.y] = at(b.mid);
    if (b.r) { b.r0 ??= b.r; b.r = b.r0 * Math.sqrt(Math.abs(det)); around(b); } else { b.V = b.base.map(at); if (det < 0) b.V.reverse(); sides(b); } if (!had || !dt || Math.hypot(b.x - x, b.y - y) > 260) return true;
    Object.assign(b, { vx: (b.x - x) / dt, vy: (b.y - y) / dt, w: far / dt, from: { x, y, V, r }, to: { x: b.x, y: b.y, V: b.V, r: b.r } }); return true;
  }
  function between(b, k) {   // where it is when this much of a frame has gone by
    if (!b.from) return; const { from: p, to: q } = b, mix = (a, c) => a + (c - a) * k; b.x = mix(p.x, q.x); b.y = mix(p.y, q.y); if (b.r) { b.r = mix(p.r, q.r); return around(b); } b.V = q.V.map(([x, y], i) => [mix(p.V[i][0], x), mix(p.V[i][1], y)]); sides(b);
  }

  /* ---------- a tiny bit of time ---------- */
  const bumps = b => b.state === "home" || b.state === "free" || b.state === "held";
  function meets(A, B) {   // whether these two have anything to do with each other
    if (!free(A) && !free(B)) return false; if (A === brush || B === brush) return !!(A === brush ? B : A).t.q.f.pushed; if (A.state === "solid" || B.state === "solid") return !A.off && !B.off && (A.way ?? B.way) !== "back" && (A.way ?? B.way) !== "stay";
    const P = A.t.q.f, Q = B.t.q.f, plain = f => !f.ghost && ["", "fall"].includes(wayOf(f)); return bumps(A) && bumps(B) && plain(P) && plain(Q) && A.way !== "stay" && B.way !== "stay";
  }
  function contacts(h) {
    const out = [], now = new Map(), add = (A, B, { nx, ny, at }, id) => { let mate = null;
      for (const [x, y, deep, k] of at) {
        const rax = x - A.x, ray = y - A.y, rbx = x - B.x, rby = y - B.y, a = rax * ny - ray * nx, b = rbx * ny - rby * nx, c = rax * nx + ray * ny, d = rbx * nx + rby * ny, sum = A.im + B.im, vn = (B.vx - B.w * rby - A.vx + A.w * ray) * nx + (B.vy + B.w * rbx - A.vy - A.w * rax) * ny;
        const code = id * 16384 + k, old = was.get(code), kept = old && !old.rest, e = Math.max(A.e, B.e), ever = A.ever || B.ever, rest = vn < (ever ? -1 : -45) ? Math.min(ever ? FASTEST : 2600, -vn * e) : 0; if (!old && vn < -110) { if (A.t) hit(A.t.it.id); if (B.t) hit(B.t.it.id); }
        const hard = sum + a * a * A.ii + b * b * B.ii, q = { A, B, nx, ny, rax, ray, rbx, rby, a, b, mate, both: mate ? sum + a * mate.a * A.ii + b * mate.b * B.ii : 0, first: false, hard, mn: 1 / hard, mt: 1 / (sum + c * c * A.ii + d * d * B.ii), jn: kept ? old.jn : 0, jt: kept ? old.jt : 0, rest, push: Math.min(420, Math.max(0, deep - SLOP) * .16 / h), mu: Math.sqrt((A.mu ?? .55) * (B.mu ?? .55)) }; if (mate) mate.first = true; mate = q; out.push(q); now.set(code, q);
      }
    };
    const near = brush ? [...list, brush] : list; near.sort((a, b) => a.x0 - b.x0);   // so everything only gets compared with what's beside it
    for (let i = 0; i < near.length; i++) { const A = near[i]; for (let j = i + 1; j < near.length && near[j].x0 <= A.x1; j++) {
      const B = near[j]; if (B.y0 > A.y1 || B.y1 < A.y0 || !meets(A, B)) continue; const k = key(A, B), P = A.n < B.n ? A : B, Q = P === A ? B : A, t = touch(P, Q); if (skip.has(k)) { if (!t) skip.delete(k); continue; } if (!t) continue;
      if (A.state === "home") loosen(A, B); else if (B.state === "home") loosen(B, A); else add(P, Q, t, k);
    } }
    for (const b of list) if (free(b) && b.t.q.f.edge !== "none") {   // the edges: left, right, top and bottom
      const which = b.t.q.f.edge === "window" ? "window" : "page", [l, r, u, d] = edges[which], wide = b.x1 - b.x0 > r - l, tall = b.y1 - b.y0 > d - u;
      for (const [i, nx, ny, at, far, off] of [[0, -1, 0, -l, -b.x0, wide], [1, 1, 0, r, b.x1, wide], [2, 0, -1, -u, -b.y0, tall], [3, 0, 1, d, b.y1, false]]) {
        if (off || far <= at) continue; const w = walls[which][i], p = b.r ? [[b.x + nx * b.r, b.y + ny * b.r, far - at, 0]] : b.V.map(([x, y], k) => [x, y, x * nx + y * ny - at, k]).filter(q => q[2] > 0).sort((a, c) => c[2] - a[2]).slice(0, 2);
        w.x = b.x; w.y = b.y; add(b, w, { nx, ny, at: p }, 16777216 + b.n * 4 + i);
      }
    }
    was = now; return out;
  }
  function solve(c, first) {
    if (c.first) return; const p = c.mate, goal = first ? Math.max(c.rest, c.push) : c.rest; if (!p) press(c, c.jn + c.mn * (goal - speed(c)));
    else { const other = first ? Math.max(p.rest, p.push) : p.rest; if (!both(p, c, other, goal)) { press(p, p.jn + p.mn * (other - speed(p))); press(c, c.jn + c.mn * (goal - speed(c))); } rub(p); } rub(c);
  }
  const speed = ({ A, B, nx, ny, rax, ray, rbx, rby }) => (B.vx - B.w * rby - A.vx + A.w * ray) * nx + (B.vy + B.w * rbx - A.vy - A.w * rax) * ny;   // how fast the two get apart, right there
  function press(c, j) { const n = c.jn; c.jn = Math.max(0, j); if (c.jn !== n) give(c, c.nx * (c.jn - n), c.ny * (c.jn - n)); }
  function rub(c) { const { A, B, nx, ny, rax, ray, rbx, rby } = c, x = B.vx - B.w * rby - A.vx + A.w * ray, y = B.vy + B.w * rbx - A.vy - A.w * rax, t = c.jt, most = c.mu * c.jn; c.jt = clamp(t - c.mt * (y * nx - x * ny), -most, most); give(c, -ny * (c.jt - t), nx * (c.jt - t)); }
  // Two corners at the same time, so what lands flat stays flat. gp, gc: how fast they should get apart. Says whether that worked out.
  function both(p, c, gp, gc) {
    const k = p.hard, l = c.hard, m = c.both, det = k * l - m * m; if (det * 1000 < k * l) return false; const s = speed(p) - gp - k * p.jn - m * c.jn, t = speed(c) - gc - m * p.jn - l * c.jn; let x = (t * m - s * l) / det, y = (s * m - t * k) / det;
    if (x < 0 || y < 0) { x = -s / k; y = 0; if (x < 0 || m * x + t < 0) { x = 0; y = -t / l; if (y < 0 || m * y + s < 0) { y = 0; if (s < 0 || t < 0) return false; } } } press(p, x); press(c, y); return true;
  }
  function give({ A, B, rax, ray, rbx, rby }, x, y) { A.vx -= x * A.im; A.vy -= y * A.im; A.w -= (rax * y - ray * x) * A.ii; B.vx += x * B.im; B.vy += y * B.im; B.w += (rbx * y - rby * x) * B.ii; }

  /* ---------- a frame ---------- */
  function sweep(mouse, dt, z) {   // the mouse, as a little ball that pushes things
    const r = 13 / z, { x, y } = mouse; if (!mouse.here || ![...all.values()].some(t => t.q.f.pushed)) return brush = null; if (!brush || Math.hypot(x - brush.to[0], y - brush.to[1]) > 260 / z) brush = { n: 4095, state: "brush", a: 0, w: 0, im: 0, ii: 0, e: .1, mu: .2, to: [x, y] };
    const [px, py] = brush.to; Object.assign(brush, { r, x: px, y: py, at: [px, py], to: [x, y], vx: (x - px) / dt, vy: (y - py) / dt }); around(brush); if (Math.hypot(x - px, y - py) < .3) return; ready();
    for (const b of list) if (b.t.q.f.pushed && b.x0 < Math.max(x, px) + r && b.x1 > Math.min(x, px) - r && b.y0 < Math.max(y, py) + r && b.y1 > Math.min(y, py) - r) { loosen(b, brush); wake(); }
  }
  /* page, window: the edges of those, [left, right, top, bottom] in page units. mouse: { x, y, here }, in page units too. z: the zoom. Says whether anything's still moving. */
  function step(dt, { page, window, mouse, z }) {
    if (hand) reach(mouse.x, mouse.y, z); const had = edges, loose = list.some(free); edges = { page, window }; if (loose && had) for (let i = 0; i < 4; i++) { const far = window[i] - had.window[i], w = walls.window[i]; w[i < 2 ? "vx" : "vy"] = clamp(far / dt, -1400, 1400); if (Math.abs(far) > .3 && list.some(b => b.t.q.f.edge === "window") || Math.abs(page[i] - had.page[i]) > .3) wake(); }
    sweep(mouse, dt, z); const riding = loose && list.some(b => b.state === "solid" && stirs(b.t.it)); if (!awake) { if (loose) for (const b of list) if (b.state === "solid" && ride(b, dt)) awake = true; if (!awake) return riding; }
    ready(); for (const t of all.values()) carry(t); let fast = 0; for (const b of list) { if (b.state === "solid") ride(b, dt); if (free(b) || b.state === "solid") fast = Math.max(fast, Math.hypot(b.vx, b.vy)); b.vx0 = b.vx; b.vy0 = b.vy; }
    if (hand?.real && hand.b.state === "carried") { const { b } = hand, { x, y } = b; bring(); b.vx = (b.x - x) / dt; b.vy = (b.y - y) / dt; }
    const n = clamp(Math.max(Math.ceil(dt * 290), Math.ceil(fast * dt / 6)), 1, 26), h = dt / n;
    for (let i = 1; i <= n; i++) {
      for (const b of list) {
        if (b.state === "solid") { between(b, i / n); continue; } if (!free(b)) continue;
        if (b.way === "back" && b.state === "free") { const o = 13, slow = 2 * (.07 + .6 * (1 - Math.min(1, b.e)) ** 2) * o; b.vx += ((b.ox + b.mid[0] - b.x) * o * o - slow * b.vx) * h; b.vy += ((b.oy + b.mid[1] - b.y) * o * o - slow * b.vy) * h; b.w += (-b.a * o * o - slow * b.w) * h; continue; }
        b.vy += b.gy * h; let k = Math.exp(-b.drag * h); if (b.brake) k *= Math.max(0, 1 - b.brake * h / (Math.hypot(b.vx, b.vy) || 1)); b.vx *= k; b.vy *= k; b.w *= Math.exp(-(b.state === "held" ? 7 : b.spin + (b.brake ? .8 : 0)) * h);
      }
      if (brush) { brush.x = brush.at[0] + (brush.to[0] - brush.at[0]) * i / n; brush.y = brush.at[1] + (brush.to[1] - brush.at[1]) * i / n; around(brush); }
      const touching = contacts(h); if (hand?.real && hand.b.state === "held") pull(h); for (const c of touching) give(c, c.nx * c.jn - c.ny * c.jt, c.ny * c.jn + c.nx * c.jt); const many = touching.length; for (let r = 0; r < 5; r++) for (let k = 0; k < many; k++) solve(touching[r % 2 ? many - 1 - k : k], true);   // there and back, or everything would drift to one side
      for (const b of list) if (free(b)) { const v = Math.hypot(b.vx, b.vy); if (v > FASTEST) { b.vx *= FASTEST / v; b.vy *= FASTEST / v; } b.w = clamp(b.w, -40, 40); b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; lay(b); }
      for (let r = 0; r < 2; r++) for (const c of touching) solve(c, false);
    }
    let busy = !!hand?.real; const [l, r, u, d] = page;
    for (const b of list) {
      const X = b.ox + b.mid[0], Y = b.oy + b.mid[1]; if (b.state === "going") { b.since += dt; const t = Math.min(1, b.since / .7), q = 1 - (1 - t) ** 3, [x, y, a] = b.from; b.x = x + (X - x) * q; b.y = y + (Y - y) * q; b.a = a * (1 - q); if (t < 1) { show(b); busy = true; } else settle(b); continue; }
      if (!free(b) && !inHand(b)) continue; show(b); if (b.whole) { const x = b.vx - b.vx0, y = b.vy - b.vy0 - b.gy * dt; if (Math.hypot(x, y) > 70) jerk(b.t.it.id, x, y, b.a); } if (inHand(b)) continue; const v = Math.hypot(b.vx, b.vy), long = Math.max(b.x1 - b.x0, b.y1 - b.y0), out = 40 + long;
      if (b.way === "back" && Math.hypot(b.x - X, b.y - Y) < .15 && v < 6 && Math.abs(b.a) < .004) { settle(b); continue; } if (b.t.q.f.edge === "none" && (b.x1 < l - out || b.x0 > r + out || b.y1 < u - out || b.y0 > d + out)) { b.state = "gone"; b.el.style.visibility = "hidden"; b.vx = b.vy = 0; continue; }
      b.quiet = v < 9 && Math.abs(b.w) * long < 14 ? b.quiet + dt : 0; if (b.quiet < .55) busy = true;
    }
    if (!busy) { awake = false; was.clear(); for (const b of list) if (free(b)) b.vx = b.vy = b.w = 0; } return busy || riding;
  }
  function show(b) {
    const c = Math.cos(b.a), s = Math.sin(b.a), [mx, my] = b.mid, { it, M } = b.t; let x = b.x - b.ox - c * mx + s * my, y = b.y - b.oy - s * mx - c * my, a = b.a / D;
    if (!b.whole) { if (M) { const k = M.a * M.d - M.b * M.c || 1; [x, y] = [(M.d * x - M.c * y) / k, (M.a * y - M.b * x) / k]; a *= Math.sign(k); } [x, y] = own(it, x, y); a *= Math.sign(it.sx * it.sy); }
    b.el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`; b.el.style.rotate = a.toFixed(2) + "deg";
  }
  // For the editor: a throw, to show what it does. Gives back how many seconds that takes, with the way home.
  function demo(q) {
    const t = all.get(q); if (!t || t.solid || !make(t) || !t.bodies.length) return 0; ready(); const { f } = q, way = less() ? "stay" : wayOf(f), many = t.bodies.length > 1, gap = many ? Math.min(f.gap ?? .06, 1.2 / t.bodies.length) : 0, side = t.it.cx > 0 ? -1 : 1, secs = 2.6 + gap * t.bodies.length;
    t.bodies.forEach((b, i) => {
      clearTimeout(b.timer); clearTimeout(b.clock); b.timer = setTimeout(() => {
        if (!t.bodies?.includes(b)) return; if (b.state === "home") loosen(b); clearTimeout(b.clock); if (way === "stay") { b.x += side * (many ? (Math.random() - .5) * 90 : 80); b.y -= many ? (Math.random() - .5) * 90 : 50; b.state = "put"; lay(b); show(b); return wake(); }
        const a = f.dir !== undefined ? f.dir * D : side * (way === "fall" ? .35 : .9), v = f.on && f.kick || (way === "back" ? 1300 : way === "fall" ? many ? 260 : 620 : 900), r = many ? .5 + Math.random() : 1, w = a + (many ? (Math.random() - .5) * 1.2 : 0); b.vx += Math.sin(w) * v * r; b.vy -= Math.cos(w) * v * r; if (b.ii) b.w += side * 3 * r; wake();
      }, gap * i * 1000);
    });
    clearTimeout(t.end); t.end = setTimeout(() => { for (const b of t.bodies || []) goHome(b); }, secs * 1000); return secs + .8;
  }
  return {
    refresh, reset, grab, drop, step, letGo, wake, demo, held: () => hand?.real ? hand.b.t.q : null, bodies: () => list,
    away: q => (all.get(q)?.bodies || []).some(away),   // whether any of it isn't in its place
    home(q) { for (const b of all.get(q)?.bodies || []) goHome(b); },
    off() { drop(); for (const t of all.values()) { clearTimeout(t.end); for (const b of t.bodies || []) { clearTimeout(b.timer); clearTimeout(b.clock); } } },
  };
}
