/* What answers to the visitor. It notices the mouse, clicks and scrolling, sets things off, and moves what goes after the mouse or another layer.
   The live page and the editor both use it. It sleeps whenever there's nothing to do.

   moves.js makes the CSS. This puts the class go0, go1 and so on on a layer while its first, second... movement is set off, keeps --p0, --p1... (from 0 to 1) for the ones that
   are steered, and moves the wrappers of the ones that go after something. Goo is drawn by goo.js, which looks at what's set off here. For the background it keeps --gx, --gy (how far it moved), --mx, --my (where the mouse is) and --turn. */

import { MOVES, when, steered, usual, wayOf, toward, splitsHere, fitsMove, lasts, stays, ONCE } from "./moves.js?v=7";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), D = Math.PI / 180;
const own = (it, x, y) => { const c = Math.cos(-it.rot * D), s = Math.sin(-it.rot * D); return [(x * c - y * s) / it.sx, (x * s + y * c) / it.sy]; };   // from the page's directions to the layer's own, before it was turned and stretched
const less = matchMedia("(prefers-reduced-motion: reduce)");   // people who asked their computer for less movement only get what changes, not what moves

/* free: the element the layers are in, page: the one with the background. list(): [{ it, el }], back to front. zoom(): how big a page unit is on screen. ground(): the page's background.
   sight(): the part of the screen the page shows in, { left, top, right, bottom }. scrolled(): how far the page is scrolled, 0 to 1.
   editing(): in the editor, where most things only happen when they're tried out. still(): nothing may move right now. forced(it, f): shows this goo whatever sets it off. */
export function live({ free, page, list, zoom, ground, sight, scrolled, editing = () => false, still = () => false, forced = () => false, art = s => s }) {
  const mouse = { x: 0, y: 0, here: false, been: false }, back = { x: 0, y: 0, vx: 0, vy: 0, dx: 0, dy: 0 };
  let parts = [], ids = new Map(), byEl = new Map(), over = null, frame = 0, last = 0, waiting = 0, was = null, sounds = null, gooey = null, pretend = 0, alone = false, gone = false; const trying = new Set();
  const paper = { water: null, asked: false, tries: 0, of: null, brush: null, touched: false, stroke: -1 };   // for a background that's watercolor

  /* ---------- finding out what there is to do ---------- */
  function refresh() {
    waiting = 0; const now = list(), had = new Map(parts.map(q => [q.key, q])), touchy = new Set(), clicky = new Set(); parts = []; ids = new Map(now.map((q, z) => [q.it.id, { ...q, z }])); byEl = new Map(now.map(q => [q.el, q.it.id]));
    for (const { it, el } of now) if (!it.hidden && !el.quiet) (it.fx || []).forEach((f, n) => {
      const m = MOVES[f.do]; if (!m || !fitsMove(f.do, it)) return; const on = m.live ? "live" : when(f) || (m.goo ? "always" : ""); if (!on) return;
      const key = `${it.id} ${n} ${f.do} ${on}`, old = had.get(key), src = f.from === undefined || f.from === "me" ? ids.get(it.id) : f.from === "page" ? "page" : ids.get(f.from), who = f.who === undefined ? null : ids.get(f.who);
      const q = old?.el === el ? old : { key, el, n, going: false, p: null, bodies: null }; Object.assign(q, { it, f, m, on, src, who, lost: f.who !== undefined && !who, force: !!m.goo && forced(it, f) }); had.delete(key); parts.push(q);
      if (q.going !== el.classList.contains("go" + n)) el.classList.toggle("go" + n, q.going);   // the element was made again
      if (["hover", "press", "toggle", "click"].includes(on) && src?.el) { if (f.from !== undefined) touchy.add(src.el); if (on !== "hover") clicky.add(src.el); }
    });
    for (const q of had.values()) stop(q); if (!sounds && parts.some(q => q.f.do === "sound")) sounds = import("./sounds.js?v=7");   // only pages that use them load them
    const goo = parts.filter(q => q.m.goo); if (goo.length && !gooey) { gooey = { refresh() {}, step() {}, down() {}, up() {}, moved() {} }; import("./goo.js?v=7").then(m => { if (gone) return; gooey = m.goo({ zoom, wake, less }); refresh(); }); } gooey?.refresh(goo);
    for (const { el } of now) { el.classList.toggle("sets-off", touchy.has(el)); if (touchy.has(el)) el.classList.toggle("clicks", clicky.has(el)); }
    wake();
  }
  const soon = () => { waiting ||= requestAnimationFrame(refresh); };
  function stop(q) {   // puts it back how it was
    clearTimeout(q.timer); trying.delete(q.key); q.sweep = null; if (q.going && q.f.do === "sound") noise(q, false); q.going = false; q.el.classList.remove("go" + q.n, "redo" + q.n); q.el.style.removeProperty("--p" + q.n); q.p = null;
    for (const b of q.bodies || []) { for (const k of ["translate", "rotate", "scale", "transform"]) b.el.style[k] = ""; b.el.style.removeProperty("--p" + q.n); } q.bodies = null;
  }
  // What it moves: the layer's wrapper, or every letter's. For letters it also needs to know where they are.
  function bodies(q) {
    if (q.bodies?.[0]?.el.isConnected && q.long === q.it.w + q.it.h) return q.bodies; const look = q.el.querySelector(".look"); q.long = q.it.w + q.it.h;
    if (!splitsHere(q.it, q.f)) { const e = q.el.querySelector(".m" + q.n); return q.bodies = e ? [{ el: e, x: 0, y: 0, whole: true, w: q.it.w, h: q.it.h }] : []; }
    const { it } = q, c = Math.cos(it.rot * D), s = Math.sin(it.rot * D);
    return q.bodies = [...q.el.querySelectorAll(".words .m" + q.n)].map(e => {
      let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let o = e; o && o !== look; o = o.offsetParent) { x += o.offsetLeft; y += o.offsetTop; }
      x = (x - look.offsetWidth / 2) * it.sx; y = (y - look.offsetHeight / 2) * it.sy; return { el: e, x: x * c - y * s, y: x * s + y * c, w: e.offsetWidth, h: e.offsetHeight };
    });
  }

  /* ---------- setting things off ---------- */
  const targets = q => MOVES[q.f.do].only ? [] : (q.f.do === "scroll" ? [] : splitsHere(q.it, q.f) ? [...q.el.querySelectorAll(".words .m" + q.n)].slice(0, 300) : [q.el.querySelector(".m" + q.n)]).filter(Boolean);
  function land(q) {   // from wherever it is back to its place, instead of jumping there
    const list = targets(q).map(e => { const c = getComputedStyle(e), r = parseFloat(c.rotate); return [e, { translate: c.translate, rotate: c.rotate === "none" || isNaN(r) ? "none" : ((r % 360 + 540) % 360 - 180) + "deg", scale: c.scale, transform: c.transform, filter: c.filter, opacity: c.opacity }]; });
    return () => { for (const [e, from] of list) e.animate([from, { translate: "none", rotate: "none", scale: "none", transform: "none", filter: "none", opacity: 1 }], { duration: 280, easing: "cubic-bezier(.3, .6, .3, 1)" }); };
  }
  function noise(q, on, always) {   // a sound made here rings out. A file stops with what set it off, unless it's a short one
    q.hush?.(); q.hush = null; if (on) sounds?.then(m => { if (always || q.going) q.hush = m.play(q.f, art); });
  }
  function go(q, on) {
    if (q.going === on) return; if (q.f.do === "sound") { q.going = on; return noise(q, on); } const ease = !on && !less.matches && land(q); q.going = on; q.el.classList.toggle("go" + q.n, on); if (ease) ease(); else for (const e of targets(q)) for (const a of e.getAnimations()) if (!a.animationName) a.cancel();
  }
  function once(q) {   // from start to end, again if it was still busy
    if (q.f.do === "sound") return noise(q, true, true); q.hit = performance.now(); const c = "go" + q.n; clearTimeout(q.timer); q.el.classList.remove(c); void q.el.offsetWidth; q.going = false; go(q, true);
    q.timer = setTimeout(() => go(q, false), lasts(q.f, splitsHere(q.it, q.f) ? q.el.querySelectorAll(".words .m" + q.n).length : 0) * 1000 + 30);
  }
  function touched(what, id) {   // what: click, down or up. id: which layer
    if (what === "up") gooey?.up(); if (editing() || still()) return; if (what === "down") gooey?.down(id, mouse);
    for (const q of parts) {
      if (what === "up") { if (q.on === "press") go(q, false); continue; } if (q.src !== "page" && q.src?.it.id !== id) continue;
      if (what === "down" && q.on === "press") go(q, true); if (what === "click") { if (q.on === "click") once(q); if (q.on === "toggle") go(q, !q.going); }
    }
    wake();
  }

  /* ---------- where things are, all in page units ---------- */
  let z = 1, f0 = { left: 0, top: 0 }, view = null, mx = 0, my = 0;
  function look() { z = zoom(); f0 = free.getBoundingClientRect(); view = sight(); mx = (mouse.x - f0.left) / z; my = (mouse.y - f0.top) / z; }
  function gap({ it }, b = null) {   // how far the mouse is from a layer's edge, or from one of its letters
    if (b && !b.whole) return Math.max(0, Math.hypot(mx - it.cx - b.x, my - it.cy - b.y) - (b.w + b.h) / 4);
    const [x, y] = own(it, mx - it.cx, my - it.cy); return Math.hypot(Math.max(0, Math.abs(x) - it.w / 2) * it.sx, Math.max(0, Math.abs(y) - it.h / 2) * it.sy);
  }
  const reach = q => usual(q.f, "near"), closeness = (q, b) => { if (!mouse.here) return 0; if (q.src === "page") return 1; if (!q.src) return 0; const k = clamp(1 - gap(q.src, b) / Math.max(1, reach(q)), 0, 1); return k * k * (3 - 2 * k); };
  const box = ({ it }) => { const w = Math.abs(it.w * it.sx) / 2, h = Math.abs(it.h * it.sy) / 2, a = it.rot * D, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return { x: it.cx, y: it.cy, w: w * c + h * s, h: w * s + h * c }; };
  const hovers = q => {
    if (!mouse.here) return false; if (q.src === "page") return true; if (!q.src) return false; if (over === q.src.it.id) return true;
    // Something that moves away from under the mouse is still being pointed at, and so is something that isn't there yet, unless another layer is on top of it.
    return q.src.el === q.el && (q.going ? !stays(q.f) : q.f.do === "appear") && gap(q.src) === 0 && !(ids.get(over)?.z > q.src.z);
  };
  function inSight(src) { if (src === "page") return true; if (!src) return false; const b = box(src), top = (b.y - b.h) * z + f0.top, end = (b.y + b.h) * z + f0.top, more = Math.min(80, (end - top) * .2); return end - more > view.top && top + more < view.bottom; }
  function aimOf(q, b) {   // where a steered one should be, 0 to 1
    const { src, on } = q; if (on === "close") return closeness(q, b); if (!src) return null;
    if (on === "scroll") { if (src === "page") return scrolled(); const s = box(src), h = view.bottom - view.top; return clamp((view.bottom - (s.y - s.h) * z - f0.top) / (h + 2 * s.h * z), 0, 1); }
    if (!mouse.been) return null; const side = on === "mouse-x";
    if (q.f.from === undefined || src === "page") return clamp(side ? (mouse.x - view.left) / (view.right - view.left) : (mouse.y - view.top) / (view.bottom - view.top), 0, 1);
    const [x, y] = own(src.it, mx - src.it.cx, my - src.it.cy); return clamp(side ? x / src.it.w + .5 : y / src.it.h + .5, 0, 1);
  }
  function mark(q) {   // the middle of what it goes after
    if (q.lost) return null; if (!q.who) return mouse.been ? [mx, my] : null;
    const r = (q.who.el.querySelector(".spot") || q.who.el).getBoundingClientRect(); return [(r.left + r.width / 2 - f0.left) / z, (r.top + r.height / 2 - f0.top) / z];
  }

  /* ---------- moving ---------- */
  function spring(b, k, goal, dt, secs, bouncy) {   // k: which number of it. Says whether it's still on its way
    const s = b[k] ||= { x: goal.from ?? 0, v: 0 }, to = goal.to, w = 4.6 / Math.max(.03, secs), damp = bouncy ? .3 : 1, parts = Math.ceil(dt * 120 * Math.max(1, w / 30));
    for (let i = 0, h = dt / parts; i < parts; i++) { s.v += ((to - s.x) * w * w - 2 * damp * w * s.v) * h; s.x += s.v * h; }
    if (Math.abs(to - s.x) < goal.near && Math.abs(s.v) < goal.near * 10) { s.x = to; s.v = 0; return false; } return true;
  }
  function after(q, b, t, dt) {   // the ones that go after something. t: where that is, or nothing
    const { it, f } = q, by = usual(f, "by"), secs = usual(f, "secs"), way = wayOf(f), near = reach(q), hx = it.cx + b.x, hy = it.cy + b.y, dx = t ? t[0] - hx : 0, dy = t ? t[1] - hy : 0, far = Math.hypot(dx, dy) || .001;
    const shift = (x, y) => { if (!b.whole) [x, y] = own(it, x, y); b.el.style.translate = Math.abs(x) + Math.abs(y) < .02 ? "" : `${x.toFixed(2)}px ${y.toFixed(2)}px`; };
    if (f.do === "follow") {
      const on = t && !(near && far > near), least = f.away || 0, most = f.leash || Infinity, k = on ? clamp((far - least) * by / 100, least ? -least : 0, most) / far : 0, gx = dx * k, gy = dy * k; let busy;
      if (way === "walk") {
        const x = b.x1 ||= { x: 0, v: 0 }, y = b.y1 ||= { x: 0, v: 0 }, rx = gx - x.x, ry = gy - y.x, left = Math.hypot(rx, ry), step = Math.min(left, usual(f, "pace") * dt); busy = left > .5;
        if (busy) { x.x += rx / left * step; y.x += ry / left * step; x.v = rx / left * step / dt; } else x.v = 0;
      } else busy = [spring(b, "x1", { to: gx, near: .05 }, dt, secs, f.bouncy), spring(b, "y1", { to: gy, near: .05 }, dt, secs, f.bouncy)].some(Boolean);
      shift(b.x1.x, b.y1.x); if (f.faces) { if (Math.abs(b.x1.v) > 14) b.left = b.x1.v < 0; b.el.style.scale = !!b.left === (f.faces === "right") ? "-1 1" : ""; } return busy;
    }
    if (f.do === "shy") {
      const e = q.who ? Math.max(0, far - (b.w * Math.abs(it.sx) + b.h * Math.abs(it.sy)) / 4) : gap({ it }, b), k = t && (q.who || mouse.here) ? clamp(1 - e / Math.max(1, near), 0, 1) : 0; if (far > 2) b.dir = [-dx / far, -dy / far]; const [ux, uy] = b.dir || [0, -1], push = by * k * (2 - k);
      const busy = [spring(b, "x1", { to: ux * push, near: .05 }, dt, secs, f.bouncy), spring(b, "y1", { to: uy * push, near: .05 }, dt, secs, f.bouncy)].some(Boolean); shift(b.x1.x, b.y1.x); return busy;
    }
    if (f.do === "look") {
      const on = t && !(near && far > near), front = usual(f, "dir");
      if (way === "flip") { const [fx] = toward(front), to = on && Math.abs(dx) > 4 ? Math.sign(dx) * (fx < 0 ? -1 : 1) : on ? b.to ?? 1 : 1; b.to = to; const busy = spring(b, "a1", { from: 1, to, near: .004 }, dt, secs, f.bouncy); b.el.style.scale = b.a1.x === 1 ? "" : `${b.a1.x.toFixed(3)} 1`; return busy; }
      let to = !on ? 0 : way === "turn" ? Math.atan2(dx, -dy) / D - front : Math.atan2(dx, 260) / D; const a = b.a1?.x || 0; if (way === "turn") { to = (to % 360 + 540) % 360 - 180; if (by < 180) to = clamp(to, -by, by); else to += Math.round((a - to) / 360) * 360; } else to = clamp(to, -by, by);
      const busy = spring(b, "a1", { to, near: .02 }, dt, secs, f.bouncy); b.el.style.rotate = b.a1.x ? (b.a1.x * (b.whole ? 1 : Math.sign(it.sx * it.sy))).toFixed(2) + "deg" : ""; return busy;
    }
    if (f.do === "depth") {
      const turn = f.back ? -1 : 1; if (way === "scroll") { const y = ((hy * z + f0.top) - (view.top + view.bottom) / 2) / z * by / 100 * turn; b.x1 = { x: 0, v: 0 }; b.y1 = { x: y, v: 0 }; shift(0, y); return false; }
      const X = mouse.been ? clamp(((q.who ? t[0] * z + f0.left : mouse.x) - view.left) / (view.right - view.left) * 2 - 1, -1, 1) : 0, Y = mouse.been ? clamp(((q.who ? t[1] * z + f0.top : mouse.y) - view.top) / (view.bottom - view.top) * 2 - 1, -1, 1) : 0;
      const busy = [spring(b, "x1", { to: -X * by * turn, near: .05 }, dt, secs), spring(b, "y1", { to: -Y * by * turn, near: .05 }, dt, secs)].some(Boolean); shift(b.x1.x, b.y1.x); return busy;
    }
    if (f.do === "tip") {
      const w = b.w * Math.abs(it.sx) / 2 + 160, h = b.h * Math.abs(it.sy) / 2 + 160, k = !t || (!q.who && !mouse.here) ? 0 : near ? clamp(1.4 - gap({ it }, b) / near * 1.4, 0, 1) : 1;
      const busy = [spring(b, "x1", { to: -clamp(dy / h, -1, 1) * by * k, near: .02 }, dt, secs, f.bouncy), spring(b, "y1", { to: clamp(dx / w, -1, 1) * by * k, near: .02 }, dt, secs, f.bouncy)].some(Boolean);
      b.el.style.transform = b.x1.x || b.y1.x ? `perspective(${Math.round(Math.max(400, 2.2 * Math.max(b.w, b.h)))}px) rotateX(${b.x1.x.toFixed(2)}deg) rotateY(${b.y1.x.toFixed(2)}deg)` : ""; return busy;
    }
    return false;
  }
  function backdrop(dt, edit, t) {   // the background
    const w = view.right - view.left, h = view.bottom - view.top, showing = edit && t < pretend && !alone, M = showing ? { x: view.left + w * (.5 + .27 * Math.sin(t / 800)), y: view.top + h * (.45 + .22 * Math.cos(t / 570)), been: true } : mouse; if (showing) edit = false;   // while it's being shown in the editor, with a mouse that isn't there
    const g = ground() || {}, m = edit ? {} : g.mouse || {}, lit = !edit && (g.mouse?.light?.size || g.mouse?.fade || g.lamp?.size); let busy = showing; if (!g.move?.pace && !m.shift && !lit && !back.on) return false; back.on = true;
    const set = (k, v) => page.style.setProperty(k, v), r = page.getBoundingClientRect();
    if (g.move?.pace && !less.matches) { const [x, y] = toward(g.move.dir ?? 90); back.dx += x * g.move.pace * dt; back.dy += y * g.move.pace * dt; busy = true; }
    const X = M.been ? (M.x - view.left) / w * 2 - 1 : 0, Y = M.been ? (M.y - view.top) / h * 2 - 1 : 0, s = less.matches ? 0 : m.shift || 0;
    for (const [k, to] of [["sx", -X * s], ["sy", -Y * s]]) if (spring(back, k, { to, near: .05 }, dt, .5)) busy = true;
    set("--gx", ((back.dx + back.sx.x) * z).toFixed(2) + "px"); set("--gy", ((back.dy + back.sy.x) * z).toFixed(2) + "px");
    if (lit && M.been) {
      for (const [k, to] of [["lx", M.x - r.left], ["ly", M.y - r.top]]) { if (!back[k]) back[k] = { x: to, v: 0 }; if (spring(back, k, { to, near: .2 }, dt, .12)) busy = true; }
      set("--mx", back.lx.x.toFixed(1) + "px"); set("--my", back.ly.x.toFixed(1) + "px"); const a = Math.atan2(M.x - (view.left + view.right) / 2, (view.top + view.bottom) / 2 - M.y) / D; set("--turn", (back.a = a + Math.round(((back.a ?? a) - a) / 360) * 360).toFixed(1) + "deg");
    } else if (!lit) for (const k of ["--mx", "--my", "--turn"]) page.style.removeProperty(k);
    if (!busy && !g.move?.pace && !m.shift && !lit) { back.on = false; for (const k of ["--gx", "--gy"]) page.style.removeProperty(k); }
    return busy;
  }

  /* ---------- a background that's watercolor (water.js) ---------- */
  function wetPaper(g, dt, edit, hold, t) {
    const p = g?.paint; if (!p) { if (paper.water) { paper.water.off(); paper.water = paper.of = null; } return false; }
    if (paper.water?.lost) { paper.water.off(); paper.water = paper.of = null; paper.tries++; } let W = paper.water;
    if (!W) { if (!paper.asked && paper.tries < 3) { paper.asked = true; import("./water.js?v=7").then(m => { if (gone || paper.water) return; paper.wash = m.wash; paper.water = m.makeWater(page); paper.tries += paper.water ? 0 : 9; paper.asked = false; wake(); }); } return false; }
    const wash = paper.wash, showing = edit && t < pretend, key = wash(p, "of") === "ground" ? JSON.stringify([{ ...g, paint: 0, mouse: 0, lamp: 0 }, z, page.clientWidth, W.canvas.clientHeight]) : "";   // of: a picture of the background has to be taken first
    if (key && paper.key !== key) { paper.key = key; import("./snap.js?v=7").then(m => m.snapGround(page.clientWidth, W.canvas.clientHeight || innerHeight)).then(c => { if (paper.key === key) { paper.pic = c; paper.of = null; wake(); } }, e => console.warn("water:", e)); } if (!key) paper.pic = paper.key = null;
    if ((paper.of !== g || paper.z !== z) && (!key || paper.pic || !W.stuck)) { paper.of = g; paper.z = z; W.set(p, g.color || "#ffffff", { k: z, of: paper.pic, slowly: paper.slowly }); paper.slowly = null; }
    const M = showing ? { x: view.left + (view.right - view.left) * (.5 + .27 * Math.sin(t / 800)), y: view.top + (view.bottom - view.top) * (.45 + .22 * Math.cos(t / 570)), here: true, been: true } : mouse, how = wash(p, "mouse"), on = (!edit && !hold || showing && !alone) && how !== "none" && M.been && (how === "move" && !less.matches ? M.here : paper.pressed || showing);
    if (showing && alone) paper.touched = true;
    if (on) {
      const r = W.canvas.getBoundingClientRect(), mx = M.x - r.left, my = M.y - r.top, b = paper.brush || { x: mx, y: my, vx: 0, vy: 0 }, k = 1 - Math.exp(-dt * 34), x = b.x + (mx - b.x) * k, y = b.y + (my - b.y) * k, far = Math.hypot(x - b.x, y - b.y), vx = b.vx + ((x - b.x) / dt - b.vx) * .3, vy = b.vy + ((y - b.y) / dt - b.vy) * .3,   // the brush trails the mouse a tiny bit, which evens out jerky mice
        inks = wash(p, "colors"), ink = p.ink === "all" ? inks[Math.max(0, Math.floor(paper.stroke)) % Math.max(1, inks.length)] : p.ink; if (p.ink === "all" && how === "move") paper.stroke += far / 700;   // the next color, a little further on
      if (paper.pressed || showing || far > .3) { W.stroke(b.x, b.y, x, y, { size: wash(p, "brush") * z, ink, dt, speed: [vx, vy], wet: paper.pressed || showing ? 1 : Math.min(.8, .2 + far / 22) }); paper.touched = true; } paper.brush = { x, y, vx, vy };
    } else { paper.brush = null; if (edit && paper.touched && !showing) { paper.touched = false; W.turn({ secs: 1.6, dries: 2.4, another: false }); } }   // back to how it was, when nobody's trying it out anymore
    return W.step(dt, { calm: (edit && !showing) || hold || less.matches });
  }

  function here(q) { const img = q.el.querySelector(".look > img"); if (!img || img.complete) return true; img.onload = img.onerror = wake; return false; }
  function tick(t) {
    frame = 0; const dt = Math.min(.05, Math.max(.001, (t - last) / 1000)); last = t; const edit = editing(), hold = still(); look();
    if (was !== edit) { if (was !== null) { for (const q of parts) stop(q); trying.clear(); } was = edit; }
    if (hold) { for (const q of parts) if (q.going || q.bodies || q.p !== null) stop(q); }
    let busy = !hold && backdrop(dt, edit, t); if (wetPaper(ground(), dt, edit, hold, t)) busy = true; const spots = new Map();
    if (!hold) for (const q of parts) if (q.on === "live") { const k = q.f.who ?? ""; if (!spots.has(k)) spots.set(k, mark(q)); }   // looks at everything first, then moves things
    if (!hold) for (const q of parts) {
      const { on, m, f, el, n } = q, tried = trying.has(q.key), smooth = 1 - Math.exp(-dt * 11);
      if (on === "live") {
        if (edit && !tried || less.matches) { if (q.bodies) stop(q); continue; } const t = spots.get(f.who ?? ""); for (const b of bodies(q)) if (after(q, b, t, dt)) busy = true; if (q.who?.it.fx?.length) busy = true;   // that one may be on its way somewhere
      } else if (edit && f.do === "sound") continue;   // nobody wants to edit a page that beeps
      else if (on === "hover") { if (!tried) go(q, hovers(q)); }
      else if (on === "near") {
        if (tried) continue; const c = closeness(q); if (m.only) { go(q, c > 0); continue; }
        const p = q.p ?? 0, to = Math.abs(c - p) < .003 ? c : p + (c - p) * smooth; if (to !== c) busy = true; if (to === p && to === 0) continue; q.p = to; go(q, to > 0);
        if (m.rate) for (const e of splitsHere(q.it, f) || f.do === "scroll" ? el.querySelectorAll(f.do === "scroll" ? ".words" : ".words .m" + n) : [el.querySelector(".m" + n) || el.querySelector(f.do === "rainbow" ? ".words, .look" : ".look")]) for (const a of e?.getAnimations() || []) { if (a.animationName) a.playbackRate = Math.max(.02, to); }
        el.style.setProperty("--p" + n, to.toFixed(4));
      } else if (steered(f)) {
        if (edit && !tried || less.matches && !m.only) { if (q.p !== null) stop(q); continue; } const each = on === "close" && splitsHere(q.it, f), rest = m.mid ? .5 : f.do === "fly" ? null : 0; let first = null;
        for (const b of each ? bodies(q) : [q]) { const to = q.sweep ? q.sweep(t) : aimOf(q, each ? b : null) ?? rest; if (to === null) continue; const p = b.p ?? to, v = Math.abs(to - p) < .0008 ? to : p + (to - p) * smooth; first ??= v; if (v !== to || q.sweep) busy = true; if (v === b.p) continue; b.p = v; (each ? b.el : el).style.setProperty("--p" + n, v.toFixed(4)); }
      } else if (on === "view" || on === "load") {
        if (tried) continue; const see = (on === "load" || inSight(q.src)) && (edit || here(q)); if (edit) { go(q, f.do === "appear"); continue; }
        if (m.only) { if (see && !q.going) { if (!q.ready) { q.ready = true; busy = true; } else go(q, true); } else if (!see && f.again) go(q, false); } else if (see && !q.seen) { q.seen = true; once(q); } else if (!see) q.seen = false;
      }
    }
    if (gooey?.step(t, dt, { mouse, edit, hold })) busy = true;
    if (busy) wake();
  }
  const wake = () => { if (!frame && !gone) { frame = requestAnimationFrame(tick); if (performance.now() - last > 60) last = performance.now() - 16; } };

  /* ---------- for the editor ---------- */
  // Shows one of a layer's movements, whatever sets it off. Gives back how long that takes in seconds, or nothing if it goes on until it's asked again.
  function play(id, n) {
    const q = parts.find(q => q.it.id === id && q.n === n); if (!q) return 0; if (q.f.do === "sound") { once(q); return .6; } const c = "redo" + n, end = (secs, f) => { trying.add(q.key); clearTimeout(q.timer); q.timer = setTimeout(() => { trying.delete(q.key); f(); wake(); }, secs * 1000); return secs; }; wake();
    if (q.on === "live") { if (trying.delete(q.key)) { stop(q); return 0; } trying.add(q.key); return null; }
    if (q.on === "always") { (q.goo ||= { k: 0, t: 0 }).demo = performance.now() + 3200; return 3.2; }   // goo that answers to the mouse, with a mouse that isn't there
    if (steered(q.f)) { const t0 = performance.now(), secs = 3; q.sweep = t => .5 - .5 * Math.cos(clamp((t - t0) / 1000 / secs, 0, 1) * Math.PI * 2); return end(secs, () => { q.sweep = null; stop(q); }); }
    if (q.m.only) {
      const secs = lasts(q.f, splitsHere(q.it, q.f) ? q.el.querySelectorAll(".words .m" + n).length : 0); q.going = false; q.el.classList.remove("go" + n);
      if (q.f.do === "appear") { q.el.classList.add(c, "go" + n); void q.el.offsetWidth; q.going = true; q.el.classList.remove(c); } else { void q.el.offsetWidth; go(q, true); }
      return end(secs + 1, () => { if (!ONCE.includes(q.on)) go(q, false); });
    }
    if (ONCE.includes(q.on)) { once(q); return lasts(q.f, 0); }
    q.p = 1; q.el.style.setProperty("--p" + n, 1); go(q, true); return end(Math.max(2, Math.min(6, usual(q.f, "secs") * 2.2)), () => { go(q, false); q.p = null; });
  }

  /* ---------- noticing ---------- */
  const at = e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.here = mouse.been = true; gooey?.moved(mouse); wake(); };
  const calmer = () => { for (const q of parts) stop(q); wake(); }; less.addEventListener("change", calmer);
  return {
    refresh, soon, wake, play, touched, at, waits: id => !!gooey?.waits?.(id), trying: (id, n) => parts.some(q => q.it.id === id && q.n === n && trying.has(q.key)), parts: () => parts,
    over(id) { if (id === over) return; over = id; wake(); }, away() { mouse.here = false; over = null; wake(); }, layerOf: el => byEl.get(el),
    press(on) { if (on && !paper.pressed) paper.stroke = Math.floor(paper.stroke) + 1; paper.pressed = on; if (on) paper.brush = null; page.classList.toggle("smearing", !!on); wake(); }, smears: () => !!paper.water && !editing() && !still() && paper.wash(ground()?.paint, "mouse") !== "none",
    off() { gone = true; cancelAnimationFrame(frame); less.removeEventListener("change", calmer); cancelAnimationFrame(waiting); for (const q of parts) clearTimeout(q.timer); gooey?.off?.(); paper.water?.off(); paper.water = null; },   // when another page takes over
    give() { const { water, wash } = paper; paper.water = null; return { water, wash }; }, take({ water, wash }) { water.move(page); Object.assign(paper, { water, wash }); },   // hands the watercolor over to that page
    paper: () => paper.water, slowly(how) { paper.slowly = how; },   // the next change of its watercolor goes with drops: { secs, from }
    demo(secs, lonely = false) { pretend = performance.now() + secs * 1000; alone = lonely; if (alone) paper.water?.hurry(); wake(); },   // shows what the background does with the mouse, or, when it's lonely, by itself
    untry() { for (const q of parts) if (q.on === "live" && trying.delete(q.key)) stop(q); wake(); },
  };
}

/* What a real visitor does, passed on. The editor uses this too, while it only shows the page: awake says when that is. */
export function listen(life, page, awake = () => true, signal) {
  const layer = e => life.layerOf(e.target.closest?.(".piece")) ?? null, on = (to, what, f, how) => { for (const t of what.split(" ")) to.addEventListener(t, e => { if (awake()) f(e); }, { ...how, signal }); };
  on(window, "pointermove", life.at); on(window, "scroll", life.wake, { capture: true, passive: true }); on(window, "resize", life.wake);
  on(page, "pointerover", e => life.over(layer(e))); on(page, "pointerout", e => { if (e.pointerType !== "touch" && !e.relatedTarget) life.over(null); });   // a tap stays on a layer until the next one
  on(document.documentElement, "pointerleave", e => { if (e.pointerType !== "touch") life.away(); });
  on(page, "pointerdown", e => { life.at(e); life.over(layer(e)); if (!e.button) life.touched("down", layer(e)); }); on(window, "pointerup pointercancel blur", () => { life.touched("up"); life.press(false); });
  on(page, "pointerdown", e => { const t = e.target; if (!e.button && life.smears() && !t.closest?.("a, button, input, iframe, .clicks, .grabs") && !(t.closest?.(".words") && t.closest(".has-words"))) life.press(true); });   // words can still be selected
  on(page, "click", e => life.touched("click", layer(e))); on(page, "dragstart", e => { if (e.target.closest?.(".grabs")) e.preventDefault(); });   // jelly that's a link gets pulled itself, not its address
}
