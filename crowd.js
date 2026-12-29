/* A layer that's a whole crowd: copies of it that fly around together, sit and peck, wander, fall like rain or rise like bubbles. And copies that burst out of a layer.
   live.js loads this when a page has some.

   The movements it's for, see moves.js. Only what's different from usual is in there:
     crowd   way: nothing: they fly around together. "sit": they sit around its place and peck. "wander": each goes its own way. "rain": they fall. "rise": they go up, like bubbles. "line": one behind the other. The first one goes where it likes or after the mouse, and the others go exactly where it went
             by: how many. pace: how fast, in px a second. dir: which way, for rain and bubbles. sway: how far they swing from side to side, in px. tumble: they turn over and over
             vary: how different their sizes are, in %. room: how far around its place they go, in px. 0 is everywhere in the window
             mood: what they make of the mouse. Nothing: it scares them. "tame": they come to it. "none": they don't care. who: a layer instead of the mouse. near: from how far they notice it
             home: for the ones that sit: how many seconds until they come back. faces: which way the picture faces, "left", "right" or "up" (seen from above). Then they turn to where they're going
             stiff: they don't flap
     burst   by: how many. pace: how hard. dir, wide: which way, and how far apart, in degrees. pull: how heavy they are, in %. secs: how long each one lasts. size: how big, in % of the layer. vary, tumble
             src: another picture, instead of the layer itself

   Every one is a copy of the whole layer, with what that does by itself and with everything that's stuck to it. They're in .bits, at the end of the layer's element. The layer itself hides while it's a crowd, except in the editor. */

import { MOVES, usual, wayOf, toward, when, roomOf, ONCE } from "./moves.js?v=8";

const D = Math.PI / 180, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), any = (a, b) => a + Math.random() * (b - a), soft = x => x * x * (3 - 2 * x), around = (v, a, n) => a + ((v - a) % n + n) % n;
const MOST = 100, SPARKS = 180, FALLS = 1900;   // how many there are at most: in a crowd, and of everything that has burst out of one layer. How hard things fall, in px a second every second

/* pose(el): where a layer's movements have it. art(src): where a picture is. stir(): there's something to do again. stuck(q): what's stuck to the layer, [{ it, el, above }]. */
export function crowd({ pose, art, stir, stuck }) {
  const all = new Map();

  /* ---------- copies ---------- */
  const inside = el => el.querySelector(":scope > .fx, :scope > .tone"), nest = el => { let e = el.querySelector(":scope > .bits"); if (!e) { e = document.createElement("div"); e.className = "bits"; e.setAttribute("aria-hidden", "true"); el.append(e); } return e; };
  const SHEETS = "canvas:not(.goo)", sources = q => [inside(q.el), ...stuck(q).map(s => s.el)].flatMap(e => [...e.querySelectorAll(SHEETS)].filter(c => !c.closest(".bits")));   // drawings and living pictures
  function copy(q) {   // a whole copy of the layer. eyes: where the pupils are in there, by the number of the layer. sheets: its canvases, in the same order as sources
    const one = document.createElement("div"), c = inside(q.el).cloneNode(true); one.className = "one"; one.append(c); for (const e of c.querySelectorAll(".goo, .goo-mark")) e.remove();
    let inner = c; while (inner.firstElementChild?.classList.contains("fx")) inner = inner.firstElementChild; if (inner === c && c.classList.contains("tone")) inner = one; one.eyes = { [q.it.id]: inner.querySelector(":scope > .tone") }; one.sheets = [...c.querySelectorAll(SHEETS)];
    for (const { it, el, above } of stuck(q)) {
      const p = el.cloneNode(true); for (const e of p.querySelectorAll(":scope > style, :scope > svg, .bits, .goo, .goo-mark")) e.remove(); for (const e of p.querySelectorAll(".fx-stick")) e.style.transform = e.style.opacity = ""; p.classList.remove("held", "on", "gooey", "crowded", "pale");
      Object.assign(p.style, { left: `calc(50% + ${it.cx - q.it.cx}px)`, top: `calc(50% + ${it.cy - q.it.cy}px)`, transform: "translate(-50%, -50%)", zIndex: above ? 1 : -1 }); inner.append(p); one.eyes[it.id] = p; one.sheets.push(...p.querySelectorAll(SHEETS));
    }
    for (const e of one.querySelectorAll("a, [tabindex]")) e.tabIndex = -1;
    for (let e = c; e?.classList.contains("fx"); e = e.firstElementChild) { e.removeAttribute("style"); const f = q.it.fx[+/\bm(\d+)/.exec(e.className)?.[1]]; if (f && MOVES[f.do]?.secs && !MOVES[f.do].live && !when(f)) e.style.animationDelay = -any(0, usual(f, "secs")).toFixed(2) + "s"; } return one;   // so they don't all wobble at once
  }
  function inked(t) {   // a copy of a drawing is an empty sheet, and a living picture changes all the time: then it says so
    const from = sources(t.q); if (!from.length) return false; for (const c of from) c.grown?.need(); const now = from.map(c => [c, c.key, c.strokes, c.width, c.height]), same = !!t.prints && t.prints.length === now.length && now.every((p, i) => p.every((v, j) => v === t.prints[i][j])); t.prints = now;
    for (const b of t.list) { if (b.src) continue; const dry = same && b.inked === b.el.sheets; b.inked = b.el.sheets; b.el.sheets.forEach((k, i) => { const c = from[i]; if (!c?.width || dry && !c.grown) return; if (k.style.cssText !== c.style.cssText) k.style.cssText = c.style.cssText; if (k.width !== c.width || k.height !== c.height) { k.width = c.width; k.height = c.height; } else k.getContext("2d").clearRect(0, 0, k.width, k.height); k.getContext("2d").drawImage(c, 0, 0); }); } return from.some(c => c.grown);
  }

  function refresh(parts) { for (const q of all.keys()) if (!parts.includes(q)) { reset(q); all.delete(q); } for (const q of parts) { if (!all.has(q)) all.set(q, { q, list: [], look: "", time: any(0, 99), seed: any(0, 9), v: 0 }); const t = all.get(q), src = q.f.do === "burst" && q.f.src; t.stale = true; if (src && t.src !== src) { t.src = src; t.pic = new Image(); t.pic.onload = t.pic.onerror = stir; t.pic.src = art(src); } } }   // another picture gets fetched right away, or the first burst would be over before it's there
  function reset(q) { const t = all.get(q); if (!t) return; for (const b of t.list) b.el.remove(); clearTimeout(t.nap); Object.assign(t, { list: [], on: false, look: "", slept: 0 }); q.el.classList.remove("crowded", "pale"); if (!q.el.querySelector(".one")) q.el.querySelector(":scope > .bits")?.remove(); }
  function dress(t) {   // the layer may have changed
    const { q } = t, spot = q.el.querySelector(".spot"), kinds = q.it.fx.map(f => f.do + (f.secs || "") + (f.on || "")).join(), look = (kinds + spot.style.cssText + spot.innerHTML + stuck(q).map(s => [s.it.cx - q.it.cx, s.it.cy - q.it.cy, s.above, s.el.className, s.el.querySelector(".spot")?.outerHTML])).replace(/ ?translate: [^;"]*;?/g, ""), home = nest(q.el), other = look !== t.look; t.stale = false; t.look = look;   // where a pupil is doesn't count
    for (const b of t.list) { if (other && !b.src) { const c = copy(q); b.el.replaceChildren(...c.childNodes); b.el.eyes = c.eyes; b.el.sheets = c.sheets; } if (b.el.parentNode !== home) home.append(b.el); }
  }
  function sizes(t) { const { it } = t.q, a = it.rot * D, w = Math.abs(it.w * it.sx), h = Math.abs(it.h * it.sy), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); t.w = w * c + h * s; t.h = w * s + h * c; t.s = (t.w + t.h) / 2; }

  // x, y: where its middle is on the page. feet: it leans over its feet instead of its middle. up: how high it's in the air.
  function show(t, b, { lean = 0, tall = 1, feet = false, up = 0 } = {}) {
    const { it } = t.q, k = b.k * (b.pop < 1 ? soft(b.pop) : 1), h = feet ? t.h / 2 * k : 0, x = b.x - it.cx + Math.sin(lean) * h, y = b.y - it.cy - up + h - Math.cos(lean) * h * (feet ? tall : 1);
    b.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(lean / D).toFixed(1)}deg) scale(${(k * b.turn).toFixed(3)}, ${(k * tall).toFixed(3)})`;
  }
  // Which way it looks. The picture gets flipped, like paper, or turned if it's seen from above.
  function face(t, b, vx, vy, dt, slow) {
    const { faces } = t.q.f, v = Math.hypot(vx, vy); if (faces === "up") { if (v > slow) b.a += clamp(around(Math.atan2(vx, -vy) - b.a, -Math.PI, TAU), -dt * 8, dt * 8); b.turn = 1; return b.a; }
    if (faces) { if (Math.abs(vx) > slow) b.to = vx > 0 === (faces === "right") ? 1 : -1; b.turn += clamp(b.to - b.turn, -dt * 11, dt * 11); if (Math.abs(b.turn) < .06) b.turn = .06 * Math.sign(b.to); } else b.turn = 1;
    const to = v < slow ? 0 : faces ? Math.sign(vx) * clamp(Math.atan2(vy, Math.abs(vx)) * .55, -.6, .6) : clamp(vx / 900, -.25, .25); b.a += (to - b.a) * Math.min(1, dt * 7); return b.a;
  }

  /* ---------- one behind the other ---------- */
  function line(t, dt, { foe }) {
    const { q: { it, f }, list, s, area: [l, r, u, d] } = t, pace = usual(f, "pace"), near = usual(f, "near"), tame = f.mood === "tame", gap = s * .92, head = list[0], way = t.trail ||= [[it.cx, it.cy], [it.cx - gap * MOST, it.cy]]; let [x, y] = way[0], go = .6, busy = false;
    const X = foe ? foe[0] - x : 0, Y = foe ? foe[1] - y : 0, far = Math.hypot(X, Y) || .01, sees = foe && (!near || far < near);
    if (sees) { head.h = Math.atan2(tame ? Y : -Y, tame ? X : -X); go = tame ? clamp((far - s * .6) / 90, 0, 1) : 1.7; } else { head.h += any(-1, 1) * dt * 5; if (x < l || x > r || y < u || y > d) { let a = Math.atan2((u + d) / 2 - y, (l + r) / 2 - x) - head.h; a = Math.atan2(Math.sin(a), Math.cos(a)); head.h += a * Math.min(1, dt * 3); } }
    const k = Math.min(1, dt * (sees ? 7 : 3)); head.gx = (head.gx || 0) + (Math.cos(head.h) * pace * go - (head.gx || 0)) * k; head.gy = (head.gy || 0) + (Math.sin(head.h) * pace * go - (head.gy || 0)) * k; x += head.gx * dt; y += head.gy * dt; way[0] = [x, y]; if (Math.hypot(x - way[1][0], y - way[1][1]) > 4) way.unshift([x, y]);
    let sum = 0, i = 0, n = 0; for (; n < way.length - 1 && i < list.length; n++) { const [a, b] = way[n], [c, e] = way[n + 1], long = Math.hypot(c - a, e - b); for (; i < list.length && i * gap <= sum + long; i++) { const p = long ? (i * gap - sum) / long : 0; put(list[i], a + (c - a) * p, b + (e - b) * p); } sum += long; } way.length = Math.min(way.length, n + 2);
    function put(b, X, Y) {
      const vx = (X - b.x) / dt, vy = (Y - b.y) / dt, k = Math.min(1, dt * 9); b.vx += (vx - b.vx) * k; b.vy += (vy - b.vy) * k; b.x = X; b.y = Y; const fast = Math.hypot(b.vx, b.vy), step = Math.min(1, fast / pace * 1.6); if (fast > 2) busy = true; b.beat += dt * TAU * Math.min(5, fast / (t.h * b.k * .5 + 14));
      const lean = face(t, b, b.vx, b.vy * .4, dt, pace * .15), z = Math.round(Y); if (b.z !== z) b.el.style.zIndex = b.z = z; if (f.faces === "up") show(t, b, { lean: lean + Math.sin(b.beat) * .07 * step }); else show(t, b, { lean: lean * .3 + Math.sin(b.beat) * .09 * step, feet: true, up: Math.abs(Math.cos(b.beat)) * t.h * .06 * step });
    } return busy || go > .01;
  }

  /* ---------- flying around together, or each on its own ---------- */
  function flock(t, dt, { foe, win }) {
    const { q: { f }, list, s, area: [l, r, u, d] } = t, pace = usual(f, "pace"), tame = f.mood === "tame", near = usual(f, "near"), w = r - l, h = d - u, mx = (l + r) / 2, my = (u + d) / 2, see = 70 + 2.6 * s, apart = 12 + .95 * s;
    t.time += dt * pace * .62 / (w * .3 + h * .16 + 60); const gx = mx + w * .36 * Math.sin(t.time + t.seed), gy = my + h * .32 * Math.sin(t.time * 1.71 + 2 * t.seed), wide = win[1] - win[0], high = win[3] - win[2];
    for (const b of list) {
      let ax = 0, ay = 0, px = 0, py = 0, ux = 0, uy = 0, n = 0, busy = 1; b.fear = Math.max(0, b.fear - dt * .8);
      for (const o of list) { if (o === b) continue; const x = o.x - b.x, y = o.y - b.y, far = Math.hypot(x, y) || .01; if (far > see) continue; n++; px += x; py += y; ux += o.vx; uy += o.vy; if (o.fear > b.fear + .3) b.fear = o.fear - .25; if (far < apart) { const k = (1 - far / apart) * pace * 8 / far; ax -= x * k; ay -= y * k; } }
      if (n) { ax += (ux / n - b.vx) * 1.4 + px / n * .8; ay += (uy / n - b.vy) * 1.4 + py / n * .8; }
      if (foe) {
        const x = foe[0] - b.x, y = foe[1] - b.y, far = Math.hypot(x, y) || .01; if (!tame && far < near) { const k = (1 - far / near) * pace * 26 / far; ax -= x * k; ay -= y * k; b.fear = 1; }
        if (tame && far < near) { const ring = 26 + s * .5 * Math.sqrt(list.length / 2), k = clamp((far - ring) / 60, -1.5, 2) * pace * 2.6 / far; ax += x * k - y * pace * .9 / far; ay += y * k + x * pace * .9 / far; busy = 0; }   // around and around it
      }
      if (busy) { const x = gx - b.x, y = gy - b.y, far = Math.hypot(x, y) || 1, k = Math.min(1, far / (90 + s)) * pace * 1.25 * (1 - b.fear * .8) / far; ax += x * k; ay += y * k; }
      ax += clamp(l - b.x, 0, 200) * 9 - clamp(b.x - r, 0, 200) * 9; ay += clamp(u - b.y, 0, 200) * 9 - clamp(b.y - d, 0, 200) * 9; b.beat += dt * TAU * (2.6 + b.mind + b.fear * 3);
      b.vx += ax * dt; b.vy += ay * dt; const v = Math.hypot(b.vx, b.vy) || .01, to = pace * b.mind * (1 + 2.1 * b.fear), k = v > to ? Math.exp(-dt * 3) * (1 - to / v) + to / v : 1 + (to / v - 1) * Math.min(1, dt * 2.5); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt;
      if (!t.room) { if (b.y < win[2] - high * .6) b.y = win[2] - s; if (b.y > win[3] + high * .6) b.y = win[3] + s; if (b.x < win[0] - wide * .6) b.x = win[0] - s; if (b.x > win[1] + wide * .6) b.x = win[1] + s; }   // someone scrolled far: they come in from there
      const glide = Math.sin(t.time * 3 + b.seed) > .35 && !b.fear, flap = f.stiff ? 0 : b.flap += ((glide ? .15 : 1) - (b.flap || 0)) * dt * 5; show(t, b, { lean: face(t, b, b.vx, b.vy, dt, pace * .18), tall: 1 - .16 * flap * (.5 + .5 * Math.sin(b.beat)), up: Math.sin(b.beat) * t.h * .035 * flap });
    } return true;
  }
  function wander(t, dt, { foe }) {   // on foot, with breaks
    const { q: { f }, list, s, area: [l, r, u, d] } = t, pace = usual(f, "pace"), tame = f.mood === "tame", near = usual(f, "near"), apart = s * .85;
    for (const b of list) {
      b.fear = Math.max(0, b.fear - dt * .7); b.wait -= dt; if (b.wait < 0) { b.still = !b.still && Math.random() < .55; b.wait = b.still ? any(.5, 2.6) : any(1, 5); if (!b.still) b.h += any(-1.4, 1.4); }
      b.h += any(-1, 1) * dt * 5; let go = b.still ? 0 : 1, x = Math.cos(b.h), y = Math.sin(b.h); const out = b.x < l || b.x > r || b.y < u || b.y > d;
      if (out) { const X = (l + r) / 2 - b.x, Y = (u + d) / 2 - b.y, n = Math.hypot(X, Y) || 1; b.h = Math.atan2(Y, X) + any(-.6, .6); x = X / n; y = Y / n; go = 1; }
      if (foe) { const X = foe[0] - b.x, Y = foe[1] - b.y, far = Math.hypot(X, Y) || .01; if (far < near) { const k = tame ? far < s * .5 + 18 ? 0 : 1 : -1; b.h = Math.atan2(Y * (k || 1), X * (k || 1)); x = X / far * k; y = Y / far * k; go = k ? 1 : 0; if (!tame) b.fear = Math.max(b.fear, 1 - far / near * .5); b.still = false; } }
      let px = 0, py = 0; for (const o of list) if (o !== b) { const X = b.x - o.x, Y = b.y - o.y, far = Math.hypot(X, Y) || .01; if (far < apart) { px += X / far * (1 - far / apart); py += Y / far * (1 - far / apart); } }
      const v = pace * b.mind * go * (1 + 2.4 * b.fear), k = Math.min(1, dt * 6); b.vx += (x * v + px * pace * 1.5 - b.vx) * k; b.vy += (y * v + py * pace * 1.5 - b.vy) * k; b.x += b.vx * dt; b.y += b.vy * dt; const fast = Math.hypot(b.vx, b.vy);
      b.beat += dt * TAU * Math.min(5, fast / (t.h * b.k * .5 + 14)); const step = Math.min(1, fast / pace * 1.6), lean = face(t, b, b.vx, b.vy * .4, dt, pace * .2); if (t.q.f.faces === "up") show(t, b, { lean: lean + Math.sin(b.beat) * .07 * step }); else show(t, b, { lean: lean * .3 + Math.sin(b.beat) * .09 * step, feet: true, up: Math.abs(Math.cos(b.beat)) * t.h * .045 * step });
    } return true;
  }

  /* ---------- sitting around, until someone comes ---------- */
  function seat(t, b, foe) {   // a free spot: the best of a few
    const [l, r, u, d] = t.area, near = usual(t.q.f, "near"); let best = null, most = -Infinity; for (let i = 0; i < 16; i++) { const a = any(0, TAU), k = Math.sqrt(Math.random()), x = (l + r) / 2 + Math.cos(a) * k * (r - l) / 2, y = (u + d) / 2 + Math.sin(a) * k * (d - u) / 2; let room = foe && t.q.f.mood !== "tame" ? Math.hypot(foe[0] - x, foe[1] - y) - near : 1e4; for (const o of t.list) if (o !== b && o.seat) room = Math.min(room, Math.hypot(o.seat[0] - x, (o.seat[1] - y) * 1.7)); if (room > most) { most = room; best = [x, y]; } } return best;
  }
  const act = (b, mode, secs, more) => Object.assign(b, { mode, since: 0, secs, ...more });
  function off(t, b, foe) { const x = b.x - (foe?.[0] ?? b.x + any(-9, 9)), n = Math.abs(x) + 30; act(b, "off", 9, { seat: null, alarm: 0, vx: x / n * any(180, 420) + any(-90, 90), vy: -any(260, 420), up: 0, to: b.to }); }   // away from it, and up
  function sit(t, dt, { foe, win }) {
    if (t.slept) { const nap = (performance.now() - t.slept) / 1000 - dt; for (const b of t.list) b.since += Math.max(0, nap); t.slept = 0; clearTimeout(t.nap); }
    const { q: { f }, list, s, area: [l, r, u, d] } = t, pace = usual(f, "pace"), tame = f.mood === "tame", near = usual(f, "near"), scary = near * clamp(.42 + t.v / 800, .42, 1); let busy = false;   // someone who moves slowly gets closer
    for (const b of list) {
      const x = foe ? foe[0] - b.x : 0, y = foe ? foe[1] - b.y : 0, far = foe ? Math.hypot(x, y) || .01 : Infinity; b.since += dt; let lean = 0, tall = 1, up = 0, walk = 0;
      if (b.mode === "off") {
        busy = true; b.vy -= pace * 1.5 * dt; b.vx += Math.sign(b.vx || 1) * pace * .9 * dt; const v = Math.hypot(b.vx, b.vy), k = Math.min(1, pace * 1.7 * b.mind / v); b.vx *= k; b.vy *= k; b.x += b.vx * dt; b.y += b.vy * dt; b.beat += dt * TAU * 7;
        if (b.x < win[0] - s || b.x > win[1] + s || b.y < win[2] - s || b.y > win[3] + s || b.since > 6) { act(b, "gone", usual(f, "home") * any(.6, 1.5)); b.el.style.visibility = "hidden"; continue; } show(t, b, { lean: face(t, b, b.vx, b.vy, dt, 20), tall: f.stiff ? 1 : .8 + .2 * Math.sin(b.beat), up: f.stiff ? 0 : Math.cos(b.beat) * t.h * .05 }); continue;
      }
      if (b.mode === "gone") {
        busy = true; if (b.since < b.secs) continue; const to = seat(t, b, foe); if (foe && !tame && Math.hypot(foe[0] - to[0], foe[1] - to[1]) < near * 1.1) { b.since = b.secs - .6; continue; } const side = Math.random() < .5 ? win[0] - s : win[1] + s, from = Math.random() < .35 ? [any(win[0], win[1]), win[2] - s] : [side, any(win[2] - s, win[2] + (win[3] - win[2]) * .45)];
        act(b, "back", Math.max(.9, Math.hypot(from[0] - to[0], from[1] - to[1]) / (pace * b.mind)), { seat: to, from, x: from[0], y: from[1] }); b.el.style.visibility = ""; continue;
      }
      if (b.mode === "back") {   // in a curve, slower and slower
        busy = true; const k = Math.min(1, b.since / b.secs), q = 1 - (1 - k) ** 1.7, [x0, y0] = b.from, [x1, y1] = b.seat, cx = x0 + (x1 - x0) * .62, cy = Math.min(y0, y1) - 40 - Math.abs(x1 - x0) * .08, X = (1 - q) ** 2 * x0 + 2 * q * (1 - q) * cx + q * q * x1, Y = (1 - q) ** 2 * y0 + 2 * q * (1 - q) * cy + q * q * y1, vx = (X - b.x) / dt, vy = (Y - b.y) / dt; b.x = X; b.y = Y; b.beat += dt * TAU * 6;
        if (foe && !tame && far < scary) { off(t, b, foe); continue; } if (k === 1) act(b, "land", .22); show(t, b, { lean: face(t, b, vx, vy * (1 - k), dt, 12) * (1 - k), tall: f.stiff ? 1 : 1 - .18 * (.5 + .5 * Math.sin(b.beat)), up: f.stiff ? 0 : Math.cos(b.beat) * t.h * .04 }); continue;
      }
      // on the ground
      if (foe && !tame && far < scary && !b.alarm) b.alarm = any(.01, .12); if (b.alarm && (b.alarm -= dt) <= 0) { for (const o of list) if (o !== b && !["off", "gone", "back"].includes(o.mode) && !o.alarm && Math.hypot(o.x - b.x, o.y - b.y) < 70 + s * 1.7 && Math.random() < .8) o.alarm = any(.05, .3); off(t, b, foe); busy = true; continue; }   // and the ones next to it take off too
      const uneasy = foe && !tame && far < near, hungry = foe && tame && far < near, ring = 20 + s * (.45 + .55 * b.seed / 9) * (1 + list.length / 40);
      if (uneasy || hungry && far > ring + 12 && b.mode !== "peck") { walk = 1; const k = (uneasy ? -1 : 1) / far; b.h = Math.atan2(y * k * .7, x * k); if (b.mode !== "walk") act(b, "walk", 1); } else if (b.mode === "walk") act(b, "sit", hungry ? any(.1, .5) : any(.6, 2)); else if (b.mode === "home") { if (Math.hypot(b.seat[0] - b.x, b.seat[1] - b.y) < 8 || b.since > 12) act(b, "sit", any(.2, 1)); else { walk = 1; b.h = Math.atan2(b.seat[1] - b.y, b.seat[0] - b.x); } }
      if (uneasy && (b.x < l - near * .6 || b.x > r + near * .6 || b.y < u - near * .6 || b.y > d + near * .6)) { off(t, b, foe); continue; }
      if (walk) {
        busy = true; const v = (uneasy ? 90 : 70) * b.mind * (.6 + s / 160); let vx = Math.cos(b.h) * v, vy = Math.sin(b.h) * v; for (const o of list) if (o !== b && !["off", "gone", "back"].includes(o.mode)) { const X = b.x - o.x, Y = (b.y - o.y) * 1.6, n = Math.hypot(X, Y) || .01, w = s * .7; if (n < w) { vx += X / n * (1 - n / w) * v * 1.6; vy += Y / n * (1 - n / w) * v; } }
        b.x += vx * dt; b.y += vy * dt; b.beat += dt * TAU * 3.4 * b.mind; lean = Math.sin(b.beat) * .1; up = Math.abs(Math.cos(b.beat)) * t.h * .05; face(t, b, vx, 0, dt, v * .25);
      } else if (b.since > b.secs) {   // what next?
        const what = Math.random(); if (b.mode !== "sit") act(b, "sit", any(.2, hungry ? .5 : 2.4)); else if (!hungry && (b.x < l - 9 || b.x > r + 9 || b.y < u - 9 || b.y > d + 9)) act(b, "home", 99, { seat: seat(t, b, foe) }); else if (what < (hungry ? .9 : .5)) act(b, "peck", 0, { times: 1 + Math.floor(any(0, 3.4)) }); else if (what < .75) { const a = any(0, TAU), n = any(.3, .8) * s + 10, X = clamp(b.x + Math.cos(a) * n, l, r), Y = clamp(b.y + Math.sin(a) * n * .4, u, d); if (list.some(o => o !== b && Math.hypot(o.x - X, (o.y - Y) * 1.7) < s * .6)) act(b, "sit", .4); else { act(b, "hop", .26, { from: [b.x, b.y], seat: [X, Y] }); } } else { b.to = -b.to; act(b, "sit", any(.6, 2)); }
        if (b.mode === "peck") b.secs = b.times * .3 + .1;
      }
      if (b.mode === "peck") { busy = true; const k = Math.min(b.since / .3, b.times); lean = (f.faces === "left" ? -1 : 1) * b.to * .62 * Math.sin((k % 1) * Math.PI) ** 2; }
      if (b.mode === "hop") { busy = true; const k = Math.min(1, b.since / b.secs); face(t, b, b.seat[0] - b.from[0], 0, dt, 1); b.x = b.from[0] + (b.seat[0] - b.from[0]) * k; b.y = b.from[1] + (b.seat[1] - b.from[1]) * k; up = Math.sin(k * Math.PI) * t.h * .22; tall = 1 + .08 * Math.sin(k * Math.PI); }
      if (b.mode === "land") { busy = true; tall = 1 - .16 * Math.sin(Math.min(1, b.since / b.secs) * Math.PI); }
      if (b.mode === "sit" && b.turn !== b.to) { busy = true; face(t, b, 0, 0, dt, 1); if (!f.faces) b.turn = 1; } const z = Math.round(b.y); if (b.z !== z) b.el.style.zIndex = b.z = z;   // the ones further down are in front
      show(t, b, { lean, tall, up, feet: true });
    }
    if (busy || t.v > 1 || list.some(b => b.pop < 1 || b.alarm)) return true; t.slept = performance.now(); clearTimeout(t.nap); t.nap = setTimeout(stir, 1000 * clamp(Math.min(...list.map(b => b.secs - b.since)), .02, 5)); return false;   // nothing happens until one of them has an idea
  }

  /* ---------- falling, and rising ---------- */
  function rain(t, dt, { foe, win }) {
    const { q: { it, f }, list, s, room } = t, way = usual(f, "dir"), [ux, uy] = toward(way), pace = usual(f, "pace"), sway = usual(f, "sway"), near = usual(f, "near"), tame = f.mood === "tame", m = s * 1.1 + sway, L = win[0] - m, W = win[1] - win[0] + 2 * m, U = win[2] - m, H = win[3] - win[2] + 2 * m, long = Math.max(500, (win[3] - win[2]) * 1.1), flat = Math.abs(uy) < .3;
    for (const b of list) {
      const v = pace * b.mind * (.75 + .5 * (b.k / 1.4)); b.beat += dt * (1.1 + b.mind); if (foe) { const x = foe[0] - b.x, y = foe[1] - b.y, far = Math.hypot(x, y) || .01; if (far < near) { const k = (1 - far / near) * (tame ? 1500 : -4200) * dt / far; b.vx += x * k; b.vy += y * k; } }
      const slow = Math.exp(-dt * 2.6); b.vx *= slow; b.vy *= slow; b.x += (ux * v + b.vx) * dt; b.y += (uy * v + b.vy) * dt; const turn = f.tumble ? b.a += b.spin * dt : Math.cos(b.beat) * Math.min(.3, sway / 90) + clamp(b.vx / 1500, -.4, .4), side = Math.sin(b.beat) * sway;
      if (room) {   // out of its place
        b.gone += v * dt; const left = long * b.far - b.gone; b.pop = Math.min(1, b.gone / 60, left / 80); if (left < 0) Object.assign(b, { gone: 0, pop: 0, vx: 0, vy: 0, far: any(.7, 1.1), x: it.cx + any(-1, 1) * room * (flat ? .3 : 1), y: it.cy + any(-1, 1) * room * (flat ? 1 : .15) });
      } else { const X = around(b.x, L, W), Y = around(b.y, U, H), past = Math.abs(flat ? X - b.x : Y - b.y) > 1; b.x = past && !flat ? any(L, L + W) : X; b.y = past && flat ? any(U, U + H) : Y; }   // out on one side, in on the other, somewhere else
      const x = b.x, y = b.y; b.x += side * (flat ? 0 : 1); b.y += side * (flat ? 1 : 0); b.turn = 1; show(t, b, { lean: turn }); b.x = x; b.y = y;
    } return true;
  }

  /* ---------- bursting out ---------- */
  function spark(t, wait = 0, at = null) {   // at: the spot it comes out of, if that isn't where the layer is
    const { q } = t, { it, f } = q, m = !at && pose(q.el).m, [X, Y] = at || [it.cx + (m ? m.e : 0), it.cy + (m ? m.f : 0)], many = t.list.length; if (many >= SPARKS) t.list.shift().el.remove(); let el; if (f.src) { el = document.createElement("div"); el.className = "one other"; const img = document.createElement("img"); img.src = art(f.src); img.alt = ""; img.draggable = false; el.append(img); } else el = copy(q);
    const wide = usual(f, "wide") / 2, a = (usual(f, "dir") + any(-wide, wide)) * D, v = usual(f, "pace") * any(.45, 1.1), k = usual(f, "size") / 100 * Math.max(.1, 1 + any(-1, 1) * usual(f, "vary") / 100), big = f.src ? Math.min(t.w, t.h) / 100 : 1; el.style.visibility = "hidden"; nest(q.el).append(el);
    t.list.push({ el, src: f.src, x: X + any(-.2, .2) * t.w, y: Y + any(-.2, .2) * t.h, vx: Math.sin(a) * v, vy: -Math.cos(a) * v, a: f.tumble ? any(0, TAU) : 0, spin: any(-6, 6) * (f.tumble ? 1 : .25), k: k * big, turn: 1, pop: 1, wait, gone: 0, secs: usual(f, "secs") * any(.7, 1.15) });
  }
  function burst(q, mouse) {   // out of a crowd: out of the one that's closest to the mouse, or any of them
    const t = all.get(q); if (!t || !inside(q.el)) return; sizes(t); const n = clamp(Math.round(usual(q.f, "by")), 1, MOST), them = [...all.values()].find(o => o.q.el === q.el && o.q.f.do === "crowd")?.list.filter(b => !b.el.style.visibility) || [], near = b => Math.hypot(b.x - mouse[0], b.y - mouse[1]);
    const b = them.length && (mouse ? them.reduce((a, b) => near(b) < near(a) ? b : a) : them[Math.floor(Math.random() * them.length)]); for (let i = 0; i < n; i++) spark(t, any(0, .06), b ? [b.x, b.y] : null); stir();
  }
  function sparks(t, dt, on) {   // on: how much it's going, when it goes on and on
    const { q: { f } } = t, falls = FALLS * usual(f, "pull") / 100; if (on) { t.more = (t.more || 0) + on * dt * usual(f, "by") / Math.max(.1, usual(f, "secs")); for (; t.more >= 1; t.more--) spark(t); }
    t.list = t.list.filter(b => { if ((b.wait -= dt) > 0) return true; b.gone += dt; const k = b.gone / b.secs; if (k >= 1) { b.el.remove(); return false; } if (b.el.style.visibility) b.el.style.visibility = ""; const slow = Math.exp(-dt * .9); b.vy += falls * dt; b.vx *= slow; b.vy *= slow; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; b.pop = Math.min(1, .3 + k * 12, (1 - k) / .3); show(t, b, { lean: b.a }); return true; }); if (!t.list.length && !on) t.q.el.querySelector(":scope > .bits:empty")?.remove(); return t.list.length > 0 || on > 0;
  }

  /* ---------- a frame ---------- */
  function begin(t, b, { foe, win, pops }) {   // where one starts. pops: they come out of the layer, one after another
    const { q: { it, f }, area: [l, r, u, d], room } = t, way = wayOf(f); Object.assign(b, { x: any(l, r), y: any(u, d), vx: any(-50, 50), vy: any(-50, 50), pop: pops ? -any(0, 1.6) : 1, gone: any(0, 700), far: any(.7, 1.1) });
    if (way === "sit") { b.seat = seat(t, b, pops ? null : foe); [b.x, b.y] = b.seat; act(b, "sit", any(0, 2.5)); } else if (way === "rain" || way === "rise") { const m = t.s + 60; if (room) { const [x, y] = toward(usual(f, "dir")), flat = Math.abs(y) < .3; b.x = it.cx + any(-1, 1) * room * (flat ? .3 : 1) + x * b.gone; b.y = it.cy + any(-1, 1) * room * (flat ? 1 : .15) + y * b.gone; } else { b.x = any(win[0] - m, win[1] + m); b.y = any(win[2] - m, win[3] + m); } b.vx = b.vy = 0; } else if (pops) { b.x = it.cx; b.y = it.cy; const a = any(0, TAU), v = usual(f, "pace") * 1.4; b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v; b.h = a; }
    if (way === "line") { const i = t.list.indexOf(b); b.x = it.cx - i * t.s * .92; b.y = it.cy; b.vx = b.vy = b.h = 0; b.pop = 1; if (!i) t.trail = null; }
  }
  /* page, win: the edges of the page and of the window, [left, right, top, bottom] in page units. foe(q): where the mouse is, or the layer they care about, or nothing. on(q): whether it's a crowd right now. going(q): for bursts that go on and on, how much, 0 to 1.
     edit: in the editor. calm: nothing moves, for people who want less movement. Says whether anything's still moving. */
  function step(dt, { page, win, foe, on, going, edit, calm }) {
    let busy = false; for (const t of all.values()) {
      const { q } = t, { f, it } = q; if (!inside(q.el)) continue; if (t.stale && t.list.length) dress(t);
      if (f.do === "burst") { if (calm) { if (t.list.length) reset(q); continue; } sizes(t); inked(t); if (sparks(t, dt, ONCE.includes(q.on) ? 0 : going(q))) busy = true; continue; }
      if (!on(q)) { if (t.on) reset(q); continue; } sizes(t); const n = clamp(Math.round(usual(f, "by")), 1, MOST), way = wayOf(f), first = !t.on, room = t.room = roomOf(it, f), flat = way === "sit" ? .38 : .7, near = usual(f, "near"), side = Math.min((win[1] - win[0]) * .1, 30 + t.w / 2), up = Math.min((win[3] - win[2]) * .1, 30 + t.h / 2);
      t.area = room ? [it.cx - room, it.cx + room, it.cy - room * flat, it.cy + room * flat] : [win[0] + side, win[1] - side, win[2] + up, win[3] - up]; if (t.way !== way && t.on) { const { list } = t; t.way = way; for (const b of list) { b.el.style.zIndex = b.el.style.visibility = ""; begin(t, b, { foe: null, win, pops: false }); } } t.way = way; t.on = true; q.el.classList.toggle("crowded", !edit); q.el.classList.toggle("pale", edit);
      if (room && (t.area[1] + near + t.w < win[0] || t.area[0] - near - t.w > win[1] || t.area[3] + near + t.h + (way === "rain" ? 2000 : 0) < win[2] || t.area[2] - near - t.h - (way === "rise" ? 2000 : 0) > win[3]) && t.list.length === n) continue;   // nobody can see it
      const who = calm ? null : foe(q); if (who) { const [x, y] = t.was || who; t.v += (Math.hypot(who[0] - x, who[1] - y) / dt - t.v) * Math.min(1, dt * 9); } else t.v = 0; t.was = who;
      while (t.list.length > n) t.list.pop().el.remove(); while (t.list.length < n) { const b = { el: copy(q), big: any(-1, 1), mind: any(.8, 1.2), beat: any(0, TAU), seed: any(0, 9), h: any(0, TAU), wait: any(0, 3), spin: any(-2.4, 2.4), a: 0, to: Math.random() < .5 ? -1 : 1, fear: 0, flap: 1, turn: 1 }; if (!f.faces) b.to = 1; b.turn = b.to; t.list.push(b); nest(q.el).append(b.el); begin(t, b, { foe: who, win, pops: edit || !first }); }
      const vary = usual(f, "vary") / 100; for (const b of t.list) { b.k = Math.max(.08, 1 + b.big * vary); if (b.pop < 1 && !(room && (way === "rain" || way === "rise"))) b.pop = Math.min(1, b.pop + dt * 3.4); } if (inked(t) && !calm) busy = true;
      if (calm) { for (const b of t.list) { if (b.calm) continue; b.calm = true; b.pop = 1; show(t, b, { feet: way === "sit" }); } continue; }
      const move = { sit, wander, line, rain, rise: rain }[way] || flock; for (const b of t.list) if (b.pop <= 0) b.el.style.visibility = "hidden"; else if (b.el.style.visibility && b.mode !== "gone") b.el.style.visibility = ""; if (move(t, dt, { foe: who, win })) busy = true;
    } return busy;
  }
  return { refresh, reset, step, burst, ready: q => all.get(q)?.pic?.complete !== false, off() { for (const t of all.values()) clearTimeout(t.nap); all.clear(); }, of: q => all.get(q) };
}
