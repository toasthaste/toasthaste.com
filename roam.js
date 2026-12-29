/* Pages to roam around on: they go on in every direction, and visitors can come closer. layout.js loads this when a page has `roam`:
     from       { x, y, w, h }: what's in the window at first, the middle of it and how much, in page units. Usual is the top of an ordinary page
     in         how much closer than that they can come, 12 times unless it says so
     wheel      "move": the mouse wheel moves around instead of zooming. With Ctrl it always zooms
     buttons    false: without the three little buttons in the corner
   Dragging moves the page, and it glides on for a bit. Arrow keys, + and -, 0 and two fingers work too. How far out it goes depends on what's there: until all of it can be seen.
   Whoever comes closer and closer to a hole falls into it, and whoever goes further and further away climbs back out. So where a page ends, the next one begins.

   There's no scrolling. #free moves and every layer gets bigger by itself, because layers couldn't mix with the background anymore if all of it was scaled together. */

import { place, paint, startOf, edgesOf, partOf, extent } from "./pieces.js?v=8";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), root = document.documentElement, less = matchMedia("(prefers-reduced-motion: reduce)");

// The way from one view to another that's the easiest to follow: back off, cross over, come closer again. Worked out by Jarke van Wijk and Wim Nuij ("Smooth and efficient zooming and panning", 2003).
// a, b: { x, y, k }, wide: how wide the window is. Gives back { long, at(t) }, for t from 0 to 1. long: how far it is, for the eye.
function flight(a, b, wide) {
  const w0 = wide / a.k, w1 = wide / b.k, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), R = 1.4, q = R * R;
  if (d < Math.min(w0, w1) / 1000) return { long: Math.abs(Math.log(w1 / w0)) / R, at: t => ({ x: a.x + dx * t, y: a.y + dy * t, k: a.k * (b.k / a.k) ** t }) };
  const r0 = -Math.asinh((w1 * w1 - w0 * w0 + q * q * d * d) / (2 * w0 * q * d)), r1 = -Math.asinh((w1 * w1 - w0 * w0 - q * q * d * d) / (2 * w1 * q * d)), c = Math.cosh(r0), long = (r1 - r0) / R;
  return { long, at(t) { const r = R * t * long + r0, u = w0 / (q * d) * (c * Math.tanh(r) - Math.sinh(r0)); return { x: a.x + dx * u, y: a.y + dy * u, k: a.k * Math.cosh(r) / c }; } };
}

/* sheet: the page's element, free: what the layers are in. enter(view): someone comes closer to a hole, all the way. leave(): they want to climb out. Says whether that's possible. resized(k): the size of everything is another one, moved(): something moved.
   Gives back { fit(), k(), near(), edges(), spot(), go(spot), visit(it, el), off() }. near(): from 0, as far away as it goes, to 1, as close as it goes. A spot is { x, y, k }: what's in the middle of the window, and how close it is compared to the start.
   visit() goes to a layer, until that nearly fills the window. */
export function camera({ sheet, free, page, placed, enter, leave, resized, moved, signal }) {
  const { roam } = page, most = clamp(roam.in || 12, 1, 60); let W = 1, H = 1, k0 = 1, k = 1, x = 0, y = 0, area = [0, 0, 0, 0], least = 1, frame = 0, last = 0, vx = 0, vy = 0, zoom = null, trip = null, size = 0, idle = 0, busy = false;
  sheet.classList.add("roams");

  /* ---------- what there is to see ---------- */
  function measure() {   // the edges of everything, and of what's seen at first: [left, right, top, bottom]
    area = edgesOf(placed, roam, W, H); k0 = startOf(roam, W, H).k; least = Math.min(1, W / (area[1] - area[0]) / k0, H / (area[3] - area[2]) / k0);
  }
  const sharp = v => { const d = devicePixelRatio || 1; return Math.round(v * d) / d; };
  const within = (v, a, b, half) => { const t = least < 1 ? clamp((1 / k - 1 / k0) / (1 / least - 1) * k0, 0, 1) : 1, p = a + half * t, q = b - half * t; return p > q ? (a + b) / 2 : clamp(v, p, q); };   // up close anything can be in the middle. All the way out, everything's in the window
  function put() {
    x = within(x, area[0], area[1], W / k / 2); y = within(y, area[2], area[3], H / k / 2); const left = sharp(W / 2 - x * k), top = sharp(H / 2 - y * k); free.style.left = left + "px"; free.style.top = top + "px";
    if (!page.ground?.still) { sheet.style.setProperty("--cx", left - W / 2 + "px"); sheet.style.setProperty("--cy", top + "px"); sheet.style.setProperty("--cz", k / k0); }
    if (size !== k) { size = k; for (const { it, el } of placed) place(el, it, k); resized(k); } moved(); clearTimeout(idle); idle = setTimeout(rest, 160);
  }
  // Once it's still, drawings get as sharp as they can be: only what's in the window, or they'd be enormous.
  function rest() {
    for (const { it, el } of placed) if (it.kind === "drawing") { const area = partOf(it, k, x, y, W / k * .75, H / k * .75); if (area !== null) paint(it, el, k, area); }
  }

  /* ---------- moving ---------- */
  const wake = () => { if (!frame && !signal.aborted) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  function tick(t) {
    frame = 0; const dt = clamp((t - last) / 1000, .001, .05); last = t; let on = false;
    if (trip) { const p = clamp((t - trip.t0) / 1000 / trip.secs, 0, 1); ({ x, y, k } = p < 1 ? trip.way.at(p * p * (3 - 2 * p)) : trip.b); if (p < 1) on = true; else { trip.done(); trip = null; } }
    else {
      if (zoom) { const to = zoom.to, next = Math.abs(Math.log(to / k)) < .002 || less.matches ? to : k * (to / k) ** (1 - Math.exp(-dt * 13)); k = next; x = zoom.x - (zoom.X - W / 2) / k; y = zoom.y - (zoom.Y - H / 2) / k; if (k === to) zoom = null; else on = true; }
      if (vx || vy) { x -= vx * dt / k; y -= vy * dt / k; const slow = Math.exp(-dt * 5); vx *= slow; vy *= slow; if (Math.hypot(vx, vy) < 16) vx = vy = 0; else on = true; }
    }
    put(); if (on) wake();
  }
  const now = () => ({ x, y, k: k / k0 });
  // secs: how long that takes. Usually it's longer for longer ways. straight: just slides there
  function go(to, secs, straight) {
    zoom = null; vx = vy = 0; const a = { x, y, k }, b = { x: to.x, y: to.y, k: clamp(to.k * k0, least * k0, most * k0) }; if (less.matches || secs === 0) { trip = null; ({ x, y, k } = b); put(); return Promise.resolve(); }
    const way = straight ? { at: t => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, k: b.k }) } : flight(a, b, W); return new Promise(done => { trip = { way, b, t0: performance.now(), secs: secs ?? clamp(way.long * .55, .45, 2.6), done }; wake(); });
  }
  const visit = (it, el, secs) => { const q = extent(it, el.offsetWidth, el.offsetHeight); return go({ x: it.cx, y: it.cy, k: Math.min(W / q.x, H / q.y) * .39 / k0 }, secs); };
  const start = () => { const f = startOf(roam, W, H); return { x: f.x, y: f.y, k: 1 }; };
  // Closer or further away, around a spot in the window.
  function zoomAt(by, X, Y) {
    if (busy) return; const from = zoom?.to ?? k, to = clamp(from * by, least * k0, most * k0); trip = null; vx = vy = 0;
    if (by > 1) { const view = holeAt(X, Y); if (view) { const r = view.getBoundingClientRect(); if (r.width > W * .6 || r.height > H * .6 || from >= most * k0 * .999) { busy = true; zoom = null; enter(view).finally(() => busy = false); return; } } }
    if (by < 1 && from <= least * k0 * 1.001 && leave(true)) { busy = true; go(start(), least < .98 ? .45 : 0).then(() => { leave(); setTimeout(() => busy = false, 900); }); return; }
    if (to === from) return; zoom = { to, X, Y, x: x + (X - W / 2) / k, y: y + (Y - H / 2) / k }; wake();
  }
  const holeAt = (X, Y) => { for (const e of document.elementsFromPoint(X, Y)) { const view = e.closest(".is-hole")?.querySelector(".view"); if (view?.hole && view.it.link) return view; } return null; };
  const slide = (dx, dy) => { trip = zoom = null; const p = { x: x + dx / k, y: y + dy / k, k: k / k0 }; go(p, .25, true); };

  /* ---------- what someone does ---------- */
  const on = (t, f, el = sheet, more) => el.addEventListener(t, f, { signal, ...more }), fingers = new Map(); let grab = null, far = false, pinch = null;
  on("pointerdown", e => {
    far = false; if (e.pointerType === "mouse" && e.button || e.target.closest?.("input, textarea, select, .roam, .loose .look")) return; fingers.set(e.pointerId, e); zoom = trip = null; vx = vy = 0;
    if (fingers.size === 1) grab = { id: e.pointerId, X: e.clientX, Y: e.clientY, x, y, past: [[e.timeStamp, e.clientX, e.clientY]] }; else { grab = null; pinch = hold(); }
  });
  const hold = () => { const [a, b] = [...fingers.values()]; return { far: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, X: (a.clientX + b.clientX) / 2, Y: (a.clientY + b.clientY) / 2, k, x, y }; };
  on("pointermove", e => {
    if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, e);
    if (pinch && fingers.size > 1) { const q = hold(), px = pinch.x + (pinch.X - W / 2) / pinch.k, py = pinch.y + (pinch.Y - H / 2) / pinch.k; far = true; k = clamp(pinch.k * q.far / pinch.far, least * k0, most * k0); x = px - (q.X - W / 2) / k; y = py - (q.Y - H / 2) / k; return put(); }
    if (!grab || e.pointerId !== grab.id) return; const dx = e.clientX - grab.X, dy = e.clientY - grab.Y; if (!far && Math.hypot(dx, dy) < 5) return; if (!far) { far = true; sheet.classList.add("roaming"); }
    grab.past.push([e.timeStamp, e.clientX, e.clientY]); while (grab.past.length > 2 && e.timeStamp - grab.past[0][0] > 90) grab.past.shift(); x = grab.x - dx / k; y = grab.y - dy / k; put();
  }, window);
  const drop = e => {
    if (!fingers.delete(e.pointerId)) return; sheet.classList.remove("roaming"); if (pinch) { pinch = null; const q = [...fingers.values()][0]; if (q) grab = { id: q.pointerId, X: q.clientX, Y: q.clientY, x, y, past: [[q.timeStamp, q.clientX, q.clientY]] }; return; }
    if (grab && far && !less.matches) { const [t0, X, Y] = grab.past[0], dt = (e.timeStamp - t0) / 1000; if (dt > .01 && e.timeStamp - grab.past.at(-1)[0] < 60) { vx = clamp((e.clientX - X) / dt, -4000, 4000); vy = clamp((e.clientY - Y) / dt, -4000, 4000); wake(); } } grab = null;
  };
  on("pointerup", drop, window); on("pointercancel", drop, window); on("dragstart", e => e.preventDefault());
  on("click", e => { if (far && e.detail) { e.preventDefault(); e.stopPropagation(); far = false; } }, window, { capture: true });   // that was a drag, not a click
  on("wheel", e => {
    e.preventDefault(); const px = e.deltaMode === 1 ? 32 : e.deltaMode ? 600 : 1, dx = e.deltaX * px, dy = e.deltaY * px;
    if (e.ctrlKey || roam.wheel !== "move") { if (dy) zoomAt(Math.exp(-clamp(dy, -240, 240) / (e.ctrlKey && Math.abs(dy) < 40 ? 110 : 420)), e.clientX, e.clientY); if (!e.ctrlKey && dx) { x += dx / k; put(); } } else { trip = zoom = null; vx = vy = 0; x += (e.shiftKey && !dx ? dy : dx) / k; y += (e.shiftKey && !dx ? 0 : dy) / k; put(); }
  }, sheet, { passive: false });
  on("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || e.target.closest?.("input, textarea, select, [contenteditable]")) return; const far = .22, step = { ArrowLeft: [-far, 0], ArrowRight: [far, 0], ArrowUp: [0, -far], ArrowDown: [0, far], PageUp: [0, -.8], PageDown: [0, .8] }[e.key];
    if (step) slide(step[0] * W, step[1] * H); else if (e.key === "+" || e.key === "=") zoomAt(1.5, W / 2, H / 2); else if (e.key === "-" || e.key === "_") zoomAt(1 / 1.5, W / 2, H / 2); else if (e.key === "0" || e.key === "Home") go(start()); else return; e.preventDefault();
  }, window);
  on("focusin", e => { if (!e.target.matches?.(":focus-visible") || e.target.closest(".roam") || e.target === sheet) return; const r = e.target.getBoundingClientRect(), X = r.left + r.width / 2, Y = r.top + r.height / 2; if (r.right < 20 || r.bottom < 20 || r.left > W - 20 || r.top > H - 20) go({ x: x + (X - W / 2) / k, y: y + (Y - H / 2) / k, k: k / k0 }); });
  if (roam.buttons !== false) {
    const box = document.createElement("div"); box.className = "roam"; for (const [name, words, d, f] of [["closer", "Closer", "M3 8h10M8 3v10", () => zoomAt(1.6, W / 2, H / 2)], ["further", "Further away", "M3 8h10", () => zoomAt(1 / 1.6, W / 2, H / 2)], ["start", "Back to the start", "M2.500 8L8 2.500L13.500 8M4 7v6h8V7", () => go(start())]]) { const b = document.createElement("button"); b.type = "button"; b.className = name; b.title = words; b.setAttribute("aria-label", words); b.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg>`; b.onclick = f; box.append(b); } sheet.append(box);
  }
  return {
    fit() { const far = k / k0, first = !size; W = root.clientWidth; H = innerHeight; measure(); if (first) ({ x, y } = start()); k = first ? k0 : clamp(far, least, most) * k0; size = 0; put(); }, k: () => k, near: () => clamp(Math.log(k / k0 / least) / Math.log(most / least), 0, 1), edges: () => area, spot: now, go, visit,
    off() { cancelAnimationFrame(frame); clearTimeout(idle); },
  };
}
