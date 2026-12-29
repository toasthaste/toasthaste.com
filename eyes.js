/* Googly eyes: this moves their pupils. live.js loads it when a page has some.

   A layer of the kind "eye" has eye: { way, who, size, shape, ink, blinks, shiny }, with only what's different from usual:
     way      nothing: it watches something. "loose": it rattles around, like the ones from the craft store
     who      the layer it watches, if it isn't the mouse
     size     how big the pupil is, in % of the eye. shape: "cat", "goat", or a shape from looks.js. ink: its color
     blinks   shuts for a moment now and then. Eyes that are stuck to the same layer do that together
     shiny    with a shine on it, like plastic

   Where a pupil is, x and y, is in the eye's own units from its middle, before the eye was turned and stretched. */

import { pupilOf } from "./pieces.js?v=8";

const D = Math.PI / 180, PULL = 1500, FAR = 150, own = (A, x, y) => { const d = A[0] * A[3] - A[1] * A[2] || 1e-6; return [(A[3] * x - A[2] * y) / d, (A[0] * y - A[1] * x) / d]; };   // PULL: how hard it falls, in px a second, every second

// pose(el): where that layer's movements have it right now, see live.js. still(): no blinking right now.
export function pupils({ pose, still }) {
  const all = new WeakMap(), lids = new Map(); let list = [];
  const self = q => q.copy ? q.copy.el : q.el, everyone = () => list.flatMap(q => [q, ...(q.copies?.() || []).map(copy => ({ ...q, copy }))]);   // with the ones in a crowd
  function where({ it, copy: { it: host, at } }) {   // where a crowd has one of the copies, and with it the eye
    const { a, b, c, d, e, f } = new DOMMatrix(at.style.transform), x = it.cx - host.cx, y = it.cy - host.cy; return { m11: a, m12: b, m21: c, m22: d, m41: e + a * x + c * y - x, m42: f + b * x + d * y - y };
  }
  function socket(q) {   // where the eye is on the page, which way its own sides go, and how much room the pupil has in there
    const { it } = q, a = it.rot * D, c = Math.cos(a), s = Math.sin(a), m = q.copy ? where(q) : pose(q.el).m, look = self(q).querySelector(".look"), p = pupilOf(it); let A = [c * it.sx, s * it.sx, -s * it.sy, c * it.sy], x = it.cx, y = it.cy;
    if (m) { A = [m.m11 * A[0] + m.m21 * A[1], m.m12 * A[0] + m.m22 * A[1], m.m11 * A[2] + m.m21 * A[3], m.m12 * A[2] + m.m22 * A[3]]; x += m.m41; y += m.m42; }
    const W = look.clientWidth / 2, H = look.clientHeight / 2, lie = p.w > p.h * 1.5 ? .7 : 1, stand = p.h > p.w * 1.5 ? .7 : 1;   // a long one would stick out where the eye gets narrow
    return { x, y, A, W, H, rx: Math.max(0, W - p.w / 2) * stand, ry: Math.max(0, H - p.h / 2) * lie };
  }
  const inRoom = (o, s) => Math.hypot(o.rx > .5 ? s.x / o.rx : 0, o.ry > .5 ? s.y / o.ry : 0);   // more than 1 is outside of it

  function watch(s, o, to, dt) {
    if (to === undefined) return false; let x = 0, y = 0; if (to) { [x, y] = own(o.A, to[0] - o.x, to[1] - o.y); if (o.rx <= .5) x = 0; if (o.ry <= .5) y = 0; const far = inRoom(o, { x, y }); if (far > 1) { x /= far; y /= far; } }
    for (let i = 0, n = Math.ceil(dt * 240), h = dt / n; i < n; i++) {   // a spring that goes a little too far
      s.vx += ((x - s.x) * 640 - 30 * s.vx) * h; s.vy += ((y - s.y) * 640 - 30 * s.vy) * h; s.x += s.vx * h; s.y += s.vy * h;
      const far = inRoom(o, s); if (far > 1) { s.x /= far; s.y /= far; s.vx *= .6; s.vy *= .6; }
    }
    if (Math.hypot(x - s.x, y - s.y) > .05 || Math.hypot(s.vx, s.vy) > 2) return true; Object.assign(s, { x, y, vx: 0, vy: 0 }); return false;
  }

  // Falls, slides along the edge and bounces off it. That happens on the screen and not on the page, so scrolling shakes it too. For this vx and vy are the speed it has there.
  function rattle(s, o, dt, { z, f0, mouse }) {
    const X = o.x + f0.left / z, Y = o.y + f0.top / z, rx = Math.max(.5, o.rx), ry = Math.max(.5, o.ry), now = { X, Y, A: o.A }, was = s.was || now; s.was = now;
    let jx = X - was.X, jy = Y - was.Y; const jump = Math.hypot(jx, jy); if (jump > FAR) { jx *= FAR / jump; jy *= FAR / jump; } const from = { X: X - jx, Y: Y - jy };   // a big jump only counts for so much
    const ux = jx / dt, uy = jy / dt, turned = o.A.some((v, i) => Math.abs(v - was.A[i]) > 1e-4), mx = mouse.x / z, my = mouse.y / z, hx = s.mx === undefined ? 0 : (mx - s.mx) / dt, hy = s.mx === undefined ? 0 : (my - s.my) / dt; s.mx = mx; s.my = my;
    const [px, py] = own(o.A, mx - X, my - Y), poked = mouse.here && Math.hypot(px / o.W, py / o.H) < 1.1 && Math.hypot(hx - ux, hy - uy) > 40;   // a mouse that brushes over it pushes it along
    if (s.rests && jump < .02 && !turned && !poked) return false; if (s.rests) { s.rests = false; s.calm = 0; }
    let x = from.X + was.A[0] * s.x + was.A[2] * s.y, y = from.Y + was.A[1] * s.x + was.A[3] * s.y, touches = false;
    for (let i = 1, n = Math.ceil(dt * 300), h = dt / n; i <= n; i++) {
      const k = i / n, A = o.A.map((v, j) => was.A[j] + (v - was.A[j]) * k), cx = from.X + jx * k, cy = from.Y + jy * k, drag = 1 - Math.exp(-h * .8);
      s.vy += PULL * h; s.vx += (ux - s.vx) * drag; s.vy += (uy - s.vy) * drag; if (poked) { const push = 1 - Math.exp(-h * 16); s.vx += (hx - s.vx) * push; s.vy += (hy - s.vy) * push; }
      x += s.vx * h; y += s.vy * h; let [a, b] = own(A, x - cx, y - cy); const far = Math.hypot(a / rx, b / ry); touches = far > .995; if (far <= 1) continue; a /= far; b /= far; x = cx + A[0] * a + A[2] * b; y = cy + A[1] * a + A[3] * b;
      const na = a / rx / rx, nb = b / ry / ry; let nx = A[3] * na - A[1] * nb, ny = A[0] * nb - A[2] * na; const l = Math.hypot(nx, ny) * Math.sign(A[0] * A[3] - A[1] * A[2]) || 1; nx /= l; ny /= l;   // straight out of the edge
      const wx = ux + ((o.A[0] - was.A[0]) * a + (o.A[2] - was.A[2]) * b) / dt, wy = uy + ((o.A[1] - was.A[1]) * a + (o.A[3] - was.A[3]) * b) / dt; let vx = s.vx - wx, vy = s.vy - wy; const out = vx * nx + vy * ny;   // the edge moves too
      if (out > 0) { const back = out > 70 ? 1.5 : 1; vx -= out * back * nx; vy -= out * back * ny; } const rubs = Math.exp(-h * 3.2); s.vx = wx + vx * rubs; s.vy = wy + vy * rubs;
    }
    const speed = Math.hypot(s.vx, s.vy); if (speed > 4000) { s.vx *= 4000 / speed; s.vy *= 4000 / speed; } [s.x, s.y] = own(o.A, x - X, y - Y); const far = Math.hypot(s.x / rx, s.y / ry); if (far > 1) { s.x /= far; s.y /= far; }
    s.calm = jump < .02 && !turned && touches && Math.hypot(s.vx, s.vy) < 9 ? (s.calm || 0) + dt : 0; if (s.calm > .3) { s.rests = true; s.vx = s.vy = 0; return false; } return true;
  }
  function lowest(o) {   // where a loose one ends up
    const g = [o.A[1], o.A[3]], l = Math.hypot(o.rx * g[0], o.ry * g[1]) || 1; return { x: o.rx * o.rx * g[0] / l, y: o.ry * o.ry * g[1] / l };
  }

  /* ---------- blinking ---------- */
  const keyOf = q => q.hosts.at(-1)?.id ?? 0;
  const wink = q => { const look = self(q)?.querySelector(".look"); look?.classList.add("shut"); setTimeout(() => look?.classList.remove("shut"), 120); };
  function plan(key) {
    lids.set(key, setTimeout(() => {
      const go = () => { if (!still()) for (const q of everyone()) if (q.it.eye?.blinks && keyOf(q) === key) q.copy ? setTimeout(wink, q.copy.at.late ??= Math.random() * 1500, q) : wink(q); };   // in a crowd, each has its own moment
      go(); if (Math.random() < .2) setTimeout(go, 260); plan(key);
    }, 1600 + Math.random() * 5000));
  }

  return {
    // eyes: [{ it, el, hosts, copies }]. hosts: what each is stuck to. copies(): the same eye in a crowd: [{ el: what it's in, at: the copy, it: the layer that's a crowd }]
    look(eyes) { list = eyes; const keys = new Set(eyes.filter(q => q.it.eye?.blinks).map(keyOf)); for (const k of keys) if (!lids.has(k)) plan(k); for (const [k, timer] of lids) if (!keys.has(k)) { clearTimeout(timer); lids.delete(k); } },
    // target(q): the spot on the page it looks at. Nothing (null) is straight ahead, undefined stays where it was. busy(q): whether something may be moving it. calm: for people who want less movement
    step(dt, { z, f0, mouse, target, busy, calm }) {
      let more = false; const now = everyone().map(q => [q, self(q)?.querySelector(".pupil")]).filter(p => p[1]).map(([q, pupil]) => [q, pupil, socket(q)]);   // looking first and moving after that is quicker
      for (const [q, pupil, o] of now) {
        const key = self(q), loose = q.it.eye?.way === "loose"; let s = all.get(key); if (!s || s.loose !== loose) all.set(key, s = { x: s?.x || 0, y: s?.y || 0, vx: 0, vy: 0, loose });
        if (calm) Object.assign(s, loose ? lowest(o) : { x: 0, y: 0 }); else if (loose ? rattle(s, o, dt, { z, f0, mouse }) : watch(s, o, target(q), dt)) more = true; if (!calm && busy(q)) more = true;
        const at = `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`; if (s.at !== at || s.pupil !== pupil) { s.at = at; s.pupil = pupil; pupil.style.translate = at; }
      }
      return more;
    },
    poke({ z, f0, mouse }) {   // someone pressed: whatever's under the mouse winks, or jumps
      const hit = everyone().filter(q => { const o = socket(q), [a, b] = own(o.A, (mouse.x - f0.left) / z - o.x, (mouse.y - f0.top) / z - o.y); return Math.hypot(a / o.W, b / o.H) <= 1; });
      for (const q of hit) if (q.it.eye?.way !== "loose") wink(q); for (const q of hit) { const s = all.get(self(q)); if (s?.loose) { s.vy -= 520 + Math.random() * 300; s.vx += (Math.random() - .5) * 900; s.rests = false; s.calm = 0; } } return hit.length > 0;
    },
    off() { for (const timer of lids.values()) clearTimeout(timer); lids.clear(); list = []; },
  };
}
