/* What answers to the visitor. It notices the mouse, clicks and scrolling, sets things off, and moves what goes after the mouse or another layer.
   The live page and the editor both use it. It sleeps whenever there's nothing to do.

   moves.js makes the CSS. This puts the class go0, go1 and so on on a layer while its first, second... movement is set off, keeps --p0, --p1... (from 0 to 1) for the ones that
   are steered, and moves the wrappers of the ones that go after something. Goo is drawn by goo.js, which looks at what's set off here. For the background it keeps --gx, --gy (how far it moved), --mx, --my (where the mouse is) and --turn. */

import { MOVES, when, steered, usual, wayOf, toward, splitsHere, fitsMove, lasts, stays, pivotOf, ONCE } from "./moves.js?v=8";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), D = Math.PI / 180;
const own = (it, x, y) => { const c = Math.cos(-it.rot * D), s = Math.sin(-it.rot * D); return [(x * c - y * s) / it.sx, (x * s + y * c) / it.sy]; };   // from the page's directions to the layer's own, before it was turned and stretched
const less = matchMedia("(prefers-reduced-motion: reduce)");   // people who asked their computer for less movement only get what changes, not what moves

/* free: the element the layers are in, page: the one with the background. list(): [{ it, el }], back to front. zoom(): how big a page unit is on screen. ground(): the page's background.
   sight(): the part of the screen the page shows in, { left, top, right, bottom }. scrolled(): how far the page is scrolled, 0 to 1.
   editing(): in the editor, where most things only happen when they're tried out. still(): nothing may move right now. forced(it, f): shows this goo whatever sets it off.
   rect(element): where that is, for a page that's in a hole (hole.js). silent: without sounds and goo, for the same. small: one of many little ones next to each other, see goo.js. stare: eyes don't go after the mouse right now, so their white can be picked. */
export function live({ free, page, list, zoom, ground, cursor = () => null, sight, scrolled, editing = () => false, still = () => false, forced = () => false, art = s => s, rect = e => e.getBoundingClientRect(), silent = false, small = false, stare = () => false, edges = () => null }) {
  const mouse = { x: 0, y: 0, here: false, been: false }, back = { x: 0, y: 0, vx: 0, vy: 0, dx: 0, dy: 0 };
  let parts = [], ids = new Map(), byEl = new Map(), over = null, frame = 0, last = 0, waiting = 0, was = null, sounds = null, gooey = null, outlines = null, pretend = 0, alone = false, gone = false; const trying = new Set();
  let eyes = [], pupils = null, seeing = false, tossed = null, crowds = null, dust = null, dusty = false; const apart = new Set();   // the googly eyes, see eyes.js. What can be thrown, see toss.js, and the layers of those that aren't in their place. Crowds, see crowd.js
  const paper = { kind: "", water: null, asked: false, tries: 0, of: null, brush: null, touched: false, stroke: -1 };   // for a background that's watercolor, or a living picture

  /* ---------- finding out what there is to do ---------- */
  function refresh() {
    waiting = 0; const now = list(), had = new Map(parts.map(q => [q.key, q])), touchy = new Set(), clicky = new Set(); parts = []; ids = new Map(now.map((q, z) => [q.it.id, { ...q, z }])); byEl = new Map(now.map(q => [q.el, q.it.id]));
    const hostsOf = it => { const out = []; for (let q = it; ;) { q = ids.get(q.fx?.find(f => f.do === "stick")?.who)?.it; if (!q || q === it || out.includes(q)) return out; out.push(q); } };   // what it's stuck to, what that's stuck to, and so on
    for (const { it, el } of now) if (!it.hidden && !el.quiet) (it.fx || []).forEach((f, n) => {
      const m = MOVES[f.do]; if (!m || !fitsMove(f.do, it) || (m.goo || m.toss) && it.fx.some(q => q.do === "crowd")) return; const on = m.live ? "live" : when(f) || (m.goo || m.many ? "always" : ""); if (!on) return;
      const key = `${it.id} ${n} ${f.do} ${on}`, old = had.get(key), src = f.from === undefined || f.from === "me" ? ids.get(it.id) : f.from === "page" ? "page" : ids.get(f.from), who = f.who === undefined ? null : ids.get(f.who);
      const q = old?.el === el ? old : { key, el, n, going: false, p: null, bodies: null }, cue = m.toss ? f.on || "" : on; Object.assign(q, { it, f, m, on, cue, src, who, lost: f.who !== undefined && !who, ...(m.glue && { hosts: hostsOf(it), lost: !who || who.it === it || hostsOf(who.it).includes(it), wait: 400 }), force: !!m.goo && forced(it, f) }); had.delete(key); parts.push(q);
      if (q.going !== el.classList.contains("go" + n)) el.classList.toggle("go" + n, q.going);   // the element was made again
      if (["hover", "press", "toggle", "click"].includes(cue) && src?.el) { if (f.from !== undefined) touchy.add(src.el); if (cue !== "hover") clicky.add(src.el); }
    });
    for (const q of had.values()) stop(q); if (tossed && editing() && !parts.some(q => q.m.toss && trying.has(q.key))) for (const q of parts) if (q.m.toss) stop(q);   // the one that was being shown is gone: what it bumped into goes back
    if (!sounds && !silent && parts.some(q => q.f.do === "sound")) sounds = import("./sounds.js?v=8");   // only pages that use them load them
    const goo = parts.filter(q => q.m.goo); if (goo.length && !gooey && !silent) { gooey = { idle: true, refresh() {}, step() {}, down() {}, up() {}, moved() {} }; import("./goo.js?v=8").then(m => { if (gone) return; gooey = m.goo({ zoom, wake, less, small }); refresh(); }); } gooey?.refresh(goo);
    const loose = parts.filter(q => q.m.toss); if (!tossed && !silent && !small && loose.some(q => q.f.do === "loose")) {
      const no = () => {}; tossed = { idle: true, refresh: no, reset: no, off: no, drop: no }; import("./toss.js?v=8").then(m => { if (gone) return; tossed = m.toss({ pose: el => pose(el), carried, adrift, spots: bodies, own, stirs, goes: q => q.it.fx.some(takes), lift, hit, less: () => less.matches, stir: wake, jerk: (...a) => gooey?.jerk?.(...a) }); refresh(); });
    } tossed?.refresh(loose);
    const many = parts.filter(q => q.m.many); if (many.length && !crowds && !small) { const no = () => {}; crowds = { idle: true, refresh: no, reset: no, burst: no, off: no, of: no }; import("./crowd.js?v=8").then(m => { if (gone) return; crowds = m.crowd({ pose, art, stir: wake, stuck: stuckTo }); refresh(); }); } crowds?.refresh(many);
    parts.sort((a, b) => (a.hosts?.length || 0) - (b.hosts?.length || 0));   // what's stuck to something moves after that did
    for (const q of parts) if (q.hosts) q.wait = 400 + 1000 * Math.max(0, ...q.hosts.flatMap(h => (h.fx || []).map(f => f.wait || 0)));
    eyes = now.filter(({ it, el }) => it.kind === "eye" && !it.hidden && !el.quiet).map(({ it, el }) => {
      const hosts = hostsOf(it), packs = many.filter(p => p.it === it || hosts.includes(p.it)), copies = () => packs.flatMap(p => (crowds?.of(p)?.list || []).filter(b => b.el.eyes?.[it.id] && !b.el.style.visibility).map(b => ({ el: b.el.eyes[it.id], at: b.el, it: p.it }))); return { it, el, hosts, who: it.eye?.who === undefined ? null : ids.get(it.eye.who) || "gone", ...(packs.length && { copies }) };
    });
    if (eyes.length && !seeing) { seeing = true; import("./eyes.js?v=8").then(m => { if (gone) return; pupils = m.pupils({ pose, still: () => still() || less.matches }); pupils.look(eyes); wake(); }); } pupils?.look(eyes);
    for (const { el } of now) { el.classList.toggle("sets-off", touchy.has(el)); if (touchy.has(el)) el.classList.toggle("clicks", clicky.has(el)); }
    shapes(); wake();
  }
  function shapes() {   // only what you can see of a picture catches the mouse, see outline.js
    if (gone || silent || small || editing()) return; const some = list().filter(({ it, el }) => ["image", "drawing"].includes(it.kind) && !it.hidden && !el.quiet && (it.link || el.matches(".reacts, .sets-off")));
    if (some.length) (outlines ||= import("./outline.js?v=8")).then(m => { if (!gone) for (const q of some) m.outline(q, shapes); });
  }
  const soon = () => { waiting ||= requestAnimationFrame(refresh); };
  const stuckTo = q => parts.filter(p => p.m.glue && !p.lost && p.hosts.some(h => h.id === q.it.id) && !["embed", "hole"].includes(p.it.kind)).map(({ it, el }) => ({ it, el, above: ids.get(it.id).z > ids.get(q.it.id).z })).sort((a, b) => ids.get(a.it.id).z - ids.get(b.it.id).z);   // a crowd takes that along
  function stop(q) {   // puts it back how it was
    if (q.m.toss) tossed?.reset(q); if (q.m.many) crowds?.reset(q); clearTimeout(q.timer); trying.delete(q.key); q.sweep = null; q.due = 0; if (q.going && q.f.do === "sound") noise(q, false); q.going = false; q.el.classList.remove("go" + q.n, "redo" + q.n); q.el.style.removeProperty("--p" + q.n); q.p = q.trail = null;
    for (const b of q.bodies || []) { for (const k of ["translate", "rotate", "scale", "transform", "opacity"]) b.el.style[k] = ""; b.el.style.removeProperty("--p" + q.n); } q.bodies = null;
  }
  const lettersOf = q => [...(q.el.querySelector(".look")?.querySelectorAll(".words .m" + q.n) || [])];   // its own. The copies in a crowd have some too
  // What it moves: the layer's wrapper, or every letter's. For letters it also needs to know where they are.
  function bodies(q) {
    if (q.bodies?.[0]?.el.isConnected && q.long === q.it.w + q.it.h) return q.bodies; const look = q.el.querySelector(".look"); q.long = q.it.w + q.it.h;
    if (!splitsHere(q.it, q.f)) { const e = q.el.querySelector(".m" + q.n); return q.bodies = e ? [{ el: e, x: 0, y: 0, whole: true, w: q.it.w, h: q.it.h }] : []; }
    const { it } = q, c = Math.cos(it.rot * D), s = Math.sin(it.rot * D);
    return q.bodies = lettersOf(q).map(e => {
      let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let o = e; o && o !== look; o = o.offsetParent) { x += o.offsetLeft; y += o.offsetTop; }
      x = (x - look.offsetWidth / 2) * it.sx; y = (y - look.offsetHeight / 2) * it.sy; return { el: e, x: x * c - y * s, y: x * s + y * c, w: e.offsetWidth, h: e.offsetHeight };
    });
  }

  /* ---------- being stuck to another layer ---------- */
  // Where a layer's movements have it right now: a matrix around its own middle, in page units, or nothing if it's in its place. solid: how see-through they make it.
  const wrappers = el => { const out = []; for (let e = el.querySelector(":scope > .fx"); e?.classList.contains("fx"); e = e.firstElementChild) out.push(e); return out; }, nums = v => v === "none" ? [] : v.split(" ").map(parseFloat);   // from the outside in
  function withIt(m, e, c = getComputedStyle(e)) {   // m, and then what this wrapper does
    if ([c.translate, c.rotate, c.scale, c.transform].every(v => v === "none")) return m; const [ox, oy] = nums(c.transformOrigin), x = ox - e.offsetWidth / 2, y = oy - e.offsetHeight / 2, [tx = 0, ty = 0] = nums(c.translate), [sx = 1, sy = sx] = nums(c.scale);
    m ||= new DOMMatrix(); m.translateSelf(x + tx, y + ty).rotateSelf(parseFloat(c.rotate) || 0).scaleSelf(sx, sy); if (c.transform !== "none") m.multiplySelf(new DOMMatrix(c.transform)); return m.translateSelf(-x, -y);
  }
  function pose(el) { if (!el.isConnected) return { m: null, solid: 1 }; let m = null, solid = el.classList.contains("crowded") ? 0 : 1; for (const e of wrappers(el)) { const c = getComputedStyle(e); solid *= c.visibility === "hidden" ? 0 : c.opacity; m = withIt(m, e, c); } return { m, solid }; }
  const stirs = it => (it.fx || []).some(f => MOVES[f.do] && !MOVES[f.do].live && !MOVES[f.do].goo && !when(f)) || parts.some(p => p.it.id === it.id && p.on !== "live" && (p.going || p.p > 0));   // whether something may have it on the move. What live.js moves itself says so by itself
  function stuckAt({ it, el, who, lost }) {   // where the layer it's stuck to has it
    const { m, solid } = lost || el.classList.contains("held") ? { solid: 1 } : pose(who.el), x = lost ? 0 : who.it.cx - it.cx, y = lost ? 0 : who.it.cy - it.cy; return { m: m ? new DOMMatrix().translateSelf(x, y).multiplySelf(m).translateSelf(-x, -y) : null, solid };
  }
  function glue(q, t) {
    const [b] = bodies(q); if (!b || apart.has(q.el) || !q.el.isConnected) return false; const { m, solid } = stuckAt(q), to = m ? m.toString() : "", key = to + solid; if (b.was !== key) { b.was = key; q.lately = t; b.el.style.transform = to; b.el.style.opacity = solid === 1 ? "" : solid; }
    return q.hosts.some(stirs) || t - (q.lately ?? -1e9) < q.wait;
  }
  /* ---------- being thrown: what toss.js needs to know ---------- */
  // Whether a movement takes the layer somewhere. While a layer isn't in its place, those hold still, and then they go on.
  const TAKES = ["float", "sway", "bounce", "circle", "path", "fly", "follow", "shy", "depth", "stick"], takes = f => !!MOVES[f.do] && !when(f) && (TAKES.includes(f.do) || !!f.at && !!MOVES[f.do].pivot && !MOVES[f.do].goo && !MOVES[f.do].paint);
  function carried(q) {   // where those have it right now, seen from its middle
    let m = null; for (const e of wrappers(q.el)) { const n = +/\bm(\d+)/.exec(e.className)[1], f = q.it.fx[n]; if (!f || !takes(f)) continue; const g = f.do === "stick" && parts.find(p => p.el === q.el && p.n === n), s = g && stuckAt(g).m; if (s) (m ||= new DOMMatrix()).multiplySelf(s); else if (!g) m = withIt(m, e); } return m;
  }
  function adrift(q, on) { apart[on ? "add" : "delete"](q.el); for (const e of wrappers(q.el)) e.style.animationPlayState = on && takes(q.it.fx[+/\bm(\d+)/.exec(e.className)[1]] || {}) ? "paused" : ""; wake(); }
  function lift(q, z) {   // in front of everything, with what's stuck to it, or back to its place among the layers. The editor writes that place in z-index
    const n = ids.size; for (const { it, el: e } of [q, ...parts.filter(p => p.hosts?.some(h => h.id === q.it.id))]) { const s = e.style; if (z) { if (s.zIndex !== e.high) e.low = s.zIndex; s.zIndex = e.high = String(n + z * n + (ids.get(it.id)?.z || 0)); } else { if (e.high && s.zIndex === e.high) s.zIndex = e.low; e.high = null; } }
  }
  function hit(id) {   // it bumped into something
    const now = performance.now(); for (const q of parts) if (q.cue === "bump" && q.src?.it?.id === id && !(now - q.bumped < 130) && !(editing() && q.f.do === "sound")) { q.bumped = now; q.m.toss ? tossed.letGo(q) : once(q); }
  }
  function cues(q) {   // what makes something come loose, besides being grabbed
    if (q.f.do !== "loose" || tossed.idle || less.matches) return; if (q.cue === "hover") { const h = hovers(q); if (h && !q.hot) tossed.letGo(q); q.hot = h; }
    if ((q.cue === "load" || q.cue === "view") && !q.seen && (q.cue === "load" || inSight(q.src)) && here(q)) { q.seen = true; tossed.letGo(q); }
  }
  const upon = (id, src) => id === src || !!ids.get(id) && !!parts.find(q => q.it.id === id && q.hosts)?.hosts.some(h => h.id === src);   // being on something that's stuck to a layer counts as being on that layer

  /* ---------- setting things off ---------- */
  const targets = q => MOVES[q.f.do].only ? [] : (q.f.do === "scroll" ? [] : splitsHere(q.it, q.f) ? lettersOf(q).slice(0, 300) : [q.el.querySelector(".m" + q.n)]).filter(Boolean);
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
  const spotOf = m => { const r = rect(free), z = zoom(); return [(m.x - r.left) / z, (m.y - r.top) / z]; };   // on the page
  // Whether the code for it is here, and for goo the picture that gets bent. On the real web that takes a moment, and what goes off meanwhile would be over before anyone sees it.
  const able = q => !(q.m.many && crowds && (crowds.idle || !crowds.ready(q))) && !(q.m.goo && gooey && (gooey.idle || !gooey.ready(q.el)));
  function once(q) {   // from start to end, again if it was still busy
    if (q.f.do === "sound") return noise(q, true, true); q.due = 0; if (!able(q)) { q.due = performance.now(); return wake(); } q.hit = performance.now(); if (q.m.many && !less.matches) setTimeout(() => crowds?.burst(q, q.cue === "click" && q.src?.it?.id === q.it.id && mouse.been && spotOf(mouse)), (q.f.wait || 0) * 1000); const c = "go" + q.n; clearTimeout(q.timer); q.el.classList.remove(c); void q.el.offsetWidth; q.going = false; go(q, true);
    q.timer = setTimeout(() => go(q, false), lasts(q.f, splitsHere(q.it, q.f) ? lettersOf(q).length : 0) * 1000 + 30);
  }
  function touched(what, id, link = false) {   // what: click, down or up. id: which layer. link: they clicked a link
    if (what === "up") gooey?.up(); if (editing() || still()) return; look();
    if (what === "down" && dust && cursor()?.trail?.click && !less.matches) { const r = rect(page); dust.handful(cursor().trail, [mouse.x - r.left, mouse.y - r.top], performance.now()); }
    const left = q => q.going && !stays(q.f) && q.src?.el === q.el && !link && gap(q.src) === 0 && !(ids.get(id)?.z > q.src.z);   // it went away from under the mouse, or hid. A click on where it was still counts
    if (what === "down") { if (!parts.some(q => q.f.do === "loose" && q.it.id === id)) gooey?.down(id, mouse); if (eyes.length) { look(); if (pupils?.poke({ z, f0, mouse })) wake(); } }
    for (const q of parts) {
      if (what === "up") { if (q.on === "press") go(q, false); continue; } if (q.src !== "page" && !(q.src && upon(id, q.src.it.id)) && !left(q)) continue;
      if (q.m.toss) { if (what === "click" && q.cue === "click" && !tossed.idle && !less.matches) tossed.letGo(q); continue; }
      if (what === "down" && q.on === "press") go(q, true); if (what === "click") { if (q.on === "click") once(q); if (q.on === "toggle") go(q, !q.going); }
    }
    wake();
  }

  /* ---------- where things are, all in page units ---------- */
  let z = 1, f0 = { left: 0, top: 0 }, view = null, mx = 0, my = 0;
  function look() { z = zoom(); f0 = rect(free); view = sight(); mx = (mouse.x - f0.left) / z; my = (mouse.y - f0.top) / z; }
  function gap({ it }, b = null) {   // how far the mouse is from a layer's edge, or from one of its letters
    if (b && !b.whole) return Math.max(0, Math.hypot(mx - it.cx - b.x, my - it.cy - b.y) - (b.w + b.h) / 4);
    const [x, y] = own(it, mx - it.cx, my - it.cy); return Math.hypot(Math.max(0, Math.abs(x) - it.w / 2) * it.sx, Math.max(0, Math.abs(y) - it.h / 2) * it.sy);
  }
  const reach = q => usual(q.f, "near"), closeness = (q, b) => { if (!mouse.here) return 0; if (q.src === "page") return 1; if (!q.src) return 0; const k = clamp(1 - gap(q.src, b) / Math.max(1, reach(q)), 0, 1); return k * k * (3 - 2 * k); };
  const box = ({ it }) => { const w = Math.abs(it.w * it.sx) / 2, h = Math.abs(it.h * it.sy) / 2, a = it.rot * D, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return { x: it.cx, y: it.cy, w: w * c + h * s, h: w * s + h * c }; };
  const hovers = q => {
    if (!mouse.here) return false; if (q.src === "page") return true; if (!q.src) return false; if (upon(over, q.src.it.id)) return true;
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
    const r = rect(q.who.el.querySelector(".spot") || q.who.el); return [(r.left + r.width / 2 - f0.left) / z, (r.top + r.height / 2 - f0.top) / z];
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
  const feint = t => ({ x: view.left + (view.right - view.left) * (.5 + .27 * Math.sin(t / 800)), y: view.top + (view.bottom - view.top) * (.45 + .22 * Math.cos(t / 570)), here: true, been: true });   // a mouse that isn't there, to show things in the editor
  function dusting(edit, t) {   // what the mouse leaves behind (dust.js)
    const q = cursor()?.trail, showing = edit && t < pretend && !alone; if (!q?.what) { dust?.off(); dust = null; return false; } if (less.matches || edit && !showing) { dust?.step(q, null, t); return false; }
    if (!dust) { if (!dusty) { dusty = true; import("./dust.js?v=8").then(m => { dusty = false; if (gone || dust || !cursor()?.trail) return; dust = m.makeDust(page, art); wake(); }); } return showing; }
    const M = showing ? feint(t) : mouse, r = rect(page); dust.step(q, M.here && [M.x - r.left, M.y - r.top], t); return showing;
  }
  function backdrop(dt, edit, t) {   // the background
    const w = view.right - view.left, h = view.bottom - view.top, showing = edit && t < pretend && !alone, M = showing ? feint(t) : mouse; if (showing) edit = false;   // while it's being shown in the editor, with a mouse that isn't there
    const g = ground() || {}, m = edit ? {} : g.mouse || {}, lit = !edit && (g.mouse?.light?.size || g.mouse?.fade || g.lamp?.size); let busy = showing; if (!g.move?.pace && !m.shift && !lit && !back.on) return false; back.on = true;
    const set = (k, v) => page.style.setProperty(k, v), r = rect(page);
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

  /* ---------- a background that's a living picture (gene.js) or watercolor (water.js) ---------- */
  function living(g) {   // it keeps itself going
    if (paper.water) { if (paper.of !== g) { paper.of = g; paper.water.set(g.gene, g.color, { slowly: paper.slowly }); paper.slowly = null; } return false; }
    if (!paper.asked && !paper.flat) { paper.asked = true; import("./gene.js?v=8").then(async m => { const well = await m.ready(); paper.asked = false; if (gone || paper.water) return; page.classList.toggle("flat", paper.flat = !well); if (well && paper.kind === "gene") paper.water = m.makeGround(page); wake(); }); } return false;
  }
  function wetPaper(g, dt, edit, hold, t) {
    const p = g?.paint, kind = g?.gene ? "gene" : p ? "paint" : ""; if (paper.water && paper.kind !== kind) { paper.water.off(); paper.water = paper.of = null; } paper.kind = kind; if (kind !== "paint") return !!kind && living(g);
    if (paper.water?.lost) { paper.water.off(); paper.water = paper.of = null; paper.tries++; } let W = paper.water;
    if (!W) { if (!paper.asked && paper.tries < 3) { paper.asked = true; import("./water.js?v=8").then(m => { if (gone || paper.water) return; paper.wash = m.wash; if (paper.kind !== "paint") return void (paper.asked = false); paper.water = m.makeWater(page); paper.tries += paper.water ? 0 : 9; paper.asked = false; wake(); }); } return false; }
    const wash = paper.wash, showing = edit && t < pretend, key = wash(p, "of") === "ground" ? JSON.stringify([{ ...g, paint: 0, mouse: 0, lamp: 0 }, z, page.clientWidth, W.canvas.clientHeight]) : "";   // of: a picture of the background has to be taken first
    if (key && paper.key !== key) { paper.key = key; import("./snap.js?v=8").then(m => m.snapGround(page.clientWidth, W.canvas.clientHeight || innerHeight)).then(c => { if (paper.key === key) { paper.pic = c; paper.of = null; wake(); } }, e => console.warn("water:", e)); } if (!key) paper.pic = paper.key = null;
    if ((paper.of !== g || paper.z !== z) && (!key || paper.pic || !W.stuck)) { paper.of = g; paper.z = z; W.set(p, g.color || "#ffffff", { k: z, of: paper.pic, slowly: paper.slowly }); paper.slowly = null; }
    const M = showing ? feint(t) : mouse, how = wash(p, "mouse"), on = (!edit && !hold || showing && !alone) && how !== "none" && M.been && (how === "move" && !less.matches ? M.here : paper.pressed || showing);
    if (showing && alone) paper.touched = true;
    if (on) {
      const r = W.canvas.getBoundingClientRect(), mx = M.x - r.left, my = M.y - r.top, b = paper.brush || { x: mx, y: my, vx: 0, vy: 0 }, k = 1 - Math.exp(-dt * 34), x = b.x + (mx - b.x) * k, y = b.y + (my - b.y) * k, far = Math.hypot(x - b.x, y - b.y), vx = b.vx + ((x - b.x) / dt - b.vx) * .3, vy = b.vy + ((y - b.y) / dt - b.vy) * .3,   // the brush trails the mouse a tiny bit, which evens out jerky mice
        inks = wash(p, "colors"), ink = p.ink === "all" ? inks[Math.max(0, Math.floor(paper.stroke)) % Math.max(1, inks.length)] : p.ink; if (p.ink === "all" && how === "move") paper.stroke += far / 700;   // the next color, a little further on
      if (paper.pressed || showing || far > .3) { W.stroke(b.x, b.y, x, y, { size: wash(p, "brush") * z, ink, dt, speed: [vx, vy], wet: paper.pressed || showing ? 1 : Math.min(.8, .2 + far / 22) }); paper.touched = true; } paper.brush = { x, y, vx, vy };
    } else { paper.brush = null; if (edit && paper.touched && !showing && !parts.some(q => q.m.paint && trying.has(q.key))) { paper.touched = false; W.turn({ secs: 1.6, dries: 2.4, another: false }); } }   // back to how it was, when nobody's trying it out anymore
    return W.step(dt, { calm: (edit && !showing) || hold || less.matches });
  }

  /* ---------- leaving paint behind on it ---------- */
  // Each one paints from where it was to where it is now. The brush does eight strokes at once, and one of them is the mouse's. When there are more they take turns, and catch up. The paper stays put while the page scrolls, so scrolling paints too.
  const ELSEWHERE = 320;   // when it's further than this away one picture later, in px, it was put there instead of going there
  function trails(t, edit) {
    const all = parts.filter(q => q.m.paint && (!edit || trying.has(q.key))), W = paper.kind === "paint" ? paper.water : null; if (!all.length || less.matches) return false; const r = W?.stuck && W.canvas.getBoundingClientRect(), ready = []; let busy = false;
    for (const q of all) {
      const { it, f, el } = q, pack = parts.find(p => p.el === el && p.f.do === "crowd"), [dx, dy] = pivotOf(it, f), was = q.trail, now = q.trail = new Map(), size = usual(f, "by") / 2 * z;
      if (edit) { busy = true; const [b] = bodies(q), a = (t - q.demo) / 1600 * Math.PI, R = clamp((it.w * Math.abs(it.sx) + it.h * Math.abs(it.sy)) * z / 3, 50, 170) / z; if (b && !pack) b.el.style.translate = `${(R * Math.sin(a)).toFixed(1)}px ${(R * .55 * Math.sin(2 * a)).toFixed(1)}px`; }   // shows it with a round of its own
      if (!r) continue; const put = (key, n, x, y) => {   // x, y: on the page
        const p = [x * z + f0.left - r.left, y * z + f0.top - r.top], s = was?.get(key) || { n, far: 0 }, step = s.last ? Math.hypot(p[0] - s.last[0], p[1] - s.last[1]) : 0; now.set(key, s); if (step > .05) q.moved = t; if (!s.last || step > ELSEWHERE) { s.from = p; s.t = t; } s.last = p; const [a, b] = s.from, long = Math.hypot(p[0] - a, p[1] - b);
        if (long < .4) s.t = t; else if (Math.max(a, p[0]) < -size || Math.min(a, p[0]) > W.wide + size || Math.max(b, p[1]) < -size || Math.min(b, p[1]) > W.high + size) { s.from = p; s.t = t; } else ready.push({ s, f, long, size });
      };
      if (pack) crowds?.of(pack)?.list?.forEach((b, n) => { if (b.el.style.visibility) return; const c = Math.cos(b.a || 0), s = Math.sin(b.a || 0), X = dx * b.k * Math.sign(b.turn || 1), Y = dy * b.k; put(b, n, b.x + X * c - Y * s, b.y + X * s + Y * c); });   // every one of a crowd, instead of the layer itself
      else { const { m, solid } = pose(el); if (solid > 0) { const p = m ? m.transformPoint({ x: dx, y: dy }) : { x: dx, y: dy }; put(el, 0, it.cx + p.x, it.cy + p.y); } if (tossed && !tossed.idle) for (const b of tossed.bodies()) if (b.t.it === it && !b.whole && !["home", "solid", "gone"].includes(b.state)) put(b, b.n, b.x, b.y); }   // and every letter that came off
      if (stirs(it) || t - (q.moved ?? -1e9) < 400) busy = true;
    }
    const inks = ready.length ? paper.wash(ground().paint, "colors") : []; ready.sort((a, b) => a.s.t - b.s.t);
    for (const { s, f, long, size } of ready.slice(0, 7)) {
      const secs = Math.max(.008, (t - s.t) / 1000), [a, b] = s.from, [x, y] = s.last; s.far += long / z; const g = s.far / size * z, thick = 1 + .13 * Math.sin(g * .31 + s.n * 5) * Math.sin(g * .13 + 2) + .07 * Math.sin(g * .9);   // never quite as thick, like a brush in a hand
      W.stroke(a, b, x, y, { size: size * thick, ink: f.ink === "water" ? null : f.ink || inks[Math.floor(s.far / 700 + s.n) % Math.max(1, inks.length)] || null, speed: [(x - a) / secs, (y - b) / secs], wet: .8 }); s.from = s.last; s.t = t; paper.touched = true;
    }
    return busy || ready.length > 0;
  }

  function here(q) { const img = q.el.querySelector(".look > img"); if (!img || img.complete) return able(q); img.onload = img.onerror = wake; return false; }
  function tick(t) {
    frame = 0; const dt = Math.min(.05, Math.max(.001, (t - last) / 1000)); last = t; const edit = editing(), hold = still(); look();
    if (was !== edit) { if (was !== null) { for (const q of parts) { stop(q); q.seen = q.hot = false; } trying.clear(); over = null; shapes(); } was = edit; }
    if (hold) { for (const q of parts) if (q.going || q.bodies || q.p !== null || q.m.toss || q.m.many) stop(q); }
    for (const q of parts) if (q.due && able(q)) performance.now() - q.due < 4000 ? once(q) : q.due = 0;   // set off before its code was here. After that long, nobody remembers what they clicked
    const throwing = !hold && tossed && !tossed.idle && (!edit || parts.some(q => q.m.toss && trying.has(q.key)));
    let busy = !hold && backdrop(dt, edit, t); if (wetPaper(ground(), dt, edit, hold, t)) busy = true; const spots = new Map();
    if (throwing) {   // first of all, so what's stuck to something comes along in the same picture
      const r = rect(page), side = r => [(r.left - f0.left) / z, (r.right - f0.left) / z, (r.top - f0.top) / z, (r.bottom - f0.top) / z]; if (tossed.step(dt, { page: edges() || side(r), window: side(view), mouse: { x: mx, y: my, here: mouse.here && !edit }, z })) busy = true;
    }
    if (!hold) for (const q of parts) if (q.on === "live" && !q.m.glue && !q.m.toss && !q.m.many && !q.m.paint) { const k = q.f.who ?? ""; if (!spots.has(k)) spots.set(k, mark(q)); }   // looks at everything first, then moves things
    if (!hold) for (const q of parts) {
      const { on, m, f, el, n } = q, tried = trying.has(q.key), smooth = 1 - Math.exp(-dt * 11);
      if (m.glue) { if (glue(q, t)) busy = true; }
      else if (m.toss) { if (throwing && !edit) cues(q); } else if (m.paint || m.many && (on === "live" || on === "always")) continue;
      else if (on === "live") {
        if (edit && !tried || less.matches) { if (q.bodies) stop(q); continue; } if (apart.has(el) && takes(f)) continue; const t = spots.get(f.who ?? ""); for (const b of bodies(q)) if (after(q, b, t, dt)) busy = true; if (q.who?.it.fx?.length) busy = true;   // that one may be on its way somewhere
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
    if (!hold && crowds && !crowds.idle && parts.some(q => q.m.many)) {   // after the others, because a crowd may be scared of one of those
      const r = rect(page), side = r => [(r.left - f0.left) / z, (r.right - f0.left) / z, (r.top - f0.top) / z, (r.bottom - f0.top) / z], rests = q => edit && q.el.classList.contains("held") && !trying.has(q.key) && !forced(q.it, q.f) && !parts.some(p => p.m.paint && p.el === q.el && trying.has(p.key));   // in the editor, a layer that's picked holds still, unless its card is open
      if (crowds.step(dt, { page: edges() || side(r), win: side(view), edit, calm: less.matches, on: q => !rests(q), going: q => q.on === "always" ? rests(q) ? 0 : 1 : q.going ? q.p ?? 1 : 0, foe: q => q.f.mood === "none" || q.lost ? null : q.who ? mark(q) : mouse.here && (!edit || trying.has(q.key)) ? [mx, my] : null })) busy = true;
    }
    if (!hold && pupils && eyes.length && pupils.step(dt, { z, f0, mouse, calm: less.matches, target: q => q.who === "gone" ? null : q.who ? mark(q) : stare() ? undefined : mouse.been ? [mx, my] : null, busy: q => stirs(q.it) || q.hosts.some(stirs) || !!q.who?.it && stirs(q.who.it) })) busy = true;
    if (!hold && trails(t, edit)) busy = true;   // after everything's where it is
    if (!hold && dusting(edit, t)) busy = true;
    if (gooey?.step(t, dt, { mouse, edit, hold })) busy = true;
    if (busy) wake();
  }
  const wake = () => { if (!frame && !gone) { frame = requestAnimationFrame(tick); if (performance.now() - last > 60) last = performance.now() - 16; } };

  /* ---------- for the editor ---------- */
  // Shows one of a layer's movements, whatever sets it off. Gives back how long that takes in seconds, or nothing if it goes on until it's asked again.
  function play(id, n) {
    const q = parts.find(q => q.it.id === id && q.n === n); if (!q) return 0; if (q.f.do === "sound") { once(q); return .6; } const c = "redo" + n, end = (secs, f) => { trying.add(q.key); clearTimeout(q.timer); q.timer = setTimeout(() => { trying.delete(q.key); f(); wake(); }, secs * 1000); return secs; }; wake();
    if (q.m.toss) { if (!tossed) return 0; if (tossed.idle) { setTimeout(() => !gone && play(id, n), 120); return .5; } stop(q); trying.add(q.key); return end(tossed.demo(q) || .1, () => { for (const p of parts) if (p.m.toss) stop(p); }); }
    if (q.m.paint) { stop(q); trying.add(q.key); q.demo = performance.now(); return end(3.2, () => stop(q)); }
    if (q.on === "live") { if (trying.delete(q.key)) { stop(q); return 0; } trying.add(q.key); return null; }
    if (q.on === "always") { (q.goo ||= { k: 0, t: 0 }).demo = performance.now() + 3200; return 3.2; }   // goo that answers to the mouse, with a mouse that isn't there
    if (steered(q.f)) { const t0 = performance.now(), secs = 3; q.sweep = t => .5 - .5 * Math.cos(clamp((t - t0) / 1000 / secs, 0, 1) * Math.PI * 2); return end(secs, () => { q.sweep = null; stop(q); }); }
    if (q.m.only) {
      const secs = lasts(q.f, splitsHere(q.it, q.f) ? lettersOf(q).length : 0); q.going = false; q.el.classList.remove("go" + n);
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
    refresh, soon, wake, play, touched, at, pose: id => { const q = ids.get(id); return q ? pose(q.el).m : null; }, waits: id => !!gooey?.waits?.(id), trying: (id, n) => parts.some(q => q.it.id === id && q.n === n && trying.has(q.key)), parts: () => parts,
    // Someone pressed on a layer: whether that's something to throw. el: what's under the mouse exactly. drop: they let go. Says whether they moved it, because then it wasn't a click.
    grab(id, el) { if (!tossed || tossed.idle || id === null || editing() || still()) return false; look(); const all = parts.filter(q => q.f.do === "loose"), q = all.find(q => q.it.id === id) || all.find(q => upon(id, q.it.id)); if (!q || !tossed.grab(q, el, mx, my)) return false; wake(); return true; },
    drop() { if (!tossed || tossed.idle) return false; look(); return tossed.drop(mx, my, z); }, tossed: () => tossed,
    over(id) { if (id === over) return; over = id; wake(); }, away() { mouse.here = false; over = null; wake(); }, layerOf: el => byEl.get(el),
    press(on) { if (on && !paper.pressed) paper.stroke = Math.floor(paper.stroke) + 1; paper.pressed = on; if (on) paper.brush = null; page.classList.toggle("smearing", !!on); wake(); }, smears: () => !!paper.water && paper.kind === "paint" && !editing() && !still() && paper.wash(ground()?.paint, "mouse") !== "none",
    hold(on) { gone = on; if (!on) return wake(); cancelAnimationFrame(frame); frame = 0; },   // stops everything right where it is, while the page is on its way out
    off() { gone = true; cancelAnimationFrame(frame); less.removeEventListener("change", calmer); cancelAnimationFrame(waiting); for (const q of parts) clearTimeout(q.timer); tossed?.off(); crowds?.off(); gooey?.off?.(); pupils?.off(); dust?.off(); dust = null; paper.water?.off(); paper.water = null; },   // when another page takes over
    give() { const { water, wash, kind } = paper; paper.water = null; return { water, wash, kind }; }, take({ water, wash, kind }) { water.move(page); Object.assign(paper, { water, wash, kind }); },   // hands the watercolor or living picture over to that page
    painted() {   // whether those are there to be seen, if there are any
      const g = ground(), there = ({ it, el }) => { const c = it.kind === "living" && !it.hidden && el.querySelector(".living"), r = c && rect(c); return !c || !!c.grown?.drawn || c.classList.contains("flat") || !r.width || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth; };
      return (g?.gene ? paper.flat || !!paper.water?.stuck && paper.of === g : !g?.paint || paper.tries > 2 || !!paper.water?.stuck && paper.of === g && (!paper.key || !!paper.pic)) && list().every(there);
    },
    paper: () => paper.water, slowly(how) { paper.slowly = how; },   // the next change of its watercolor goes with drops: { secs, from }
    demo(secs, lonely = false) { pretend = performance.now() + secs * 1000; alone = lonely; if (alone) paper.water?.hurry?.(); wake(); },   // shows what the background does with the mouse, or, when it's lonely, by itself
    untry() { for (const q of parts) if (q.on === "live" && trying.delete(q.key)) stop(q); wake(); },
  };
}

/* What a real visitor does, passed on. In a crowd, what's stuck to one of the copies counts as the crowd. The editor uses this too, while it only shows the page: awake says when that is. */
export function listen(life, page, awake = () => true, signal) {
  const layer = e => { const p = e.target.closest?.(".piece"); return life.layerOf(p?.parentElement.closest(".bits")?.parentElement || p) ?? null; }, on = (to, what, f, how) => { for (const t of what.split(" ")) to.addEventListener(t, e => { if (awake()) f(e); }, { ...how, signal }); };
  on(window, "pointermove", life.at); on(window, "scroll", life.wake, { capture: true, passive: true }); on(window, "resize", life.wake);
  on(page, "pointerover", e => life.over(layer(e))); on(page, "pointerout", e => { if (e.pointerType !== "touch" && !e.relatedTarget) life.over(null); });   // a tap stays on a layer until the next one
  on(document.documentElement, "pointerleave", e => { if (e.pointerType !== "touch") life.away(); });
  on(page, "pointerdown", e => { life.at(e); life.over(layer(e)); if (!e.button) life.touched("down", layer(e)); }); on(window, "pointerup pointercancel blur", () => { life.touched("up"); life.press(false); });
  on(page, "pointerdown", e => { if (!e.button && e.isPrimary && life.grab(layer(e), e.target)) try { e.target.setPointerCapture(e.pointerId); } catch { /* it's gone already */ } });   // so it can be pulled across embeds, too
  on(window, "pointerup pointercancel blur", () => { if (!life.drop()) return; const no = e => { e.preventDefault(); e.stopPropagation(); }; addEventListener("click", no, { capture: true, once: true }); setTimeout(() => removeEventListener("click", no, { capture: true }), 60); });   // throwing something isn't clicking it
  on(page, "pointerdown", e => { const t = e.target; if (!e.button && life.smears() && !t.closest?.("a, button, input, iframe, .clicks, .grabs, .loose") && !(t.closest?.(".words") && t.closest(".has-words"))) life.press(true); });   // words can still be selected
  on(page, "click", e => life.touched("click", layer(e), !!e.target.closest?.("a"))); on(page, "dragstart", e => { if (e.target.closest?.(".grabs, .loose")) e.preventDefault(); });   // jelly that's a link gets pulled itself, not its address
}
