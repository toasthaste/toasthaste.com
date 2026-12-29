/* Holes: a layer that shows another page of this site, tiny and alive. A click falls in, which fall.js does.

   The other page lives in a shadow root, so its CSS and the numbers of its layers can't get mixed up with this page's. It's laid out in a window as big as the real one, and that gets
   shrunk until it covers the hole. So once someone has fallen in, everything is where it was. The layer's `view` says what's to be seen: { zoom: 100 or more, x, y }, where x and y are how far
   to the side of the middle and how far down, in page units.
   A hole in there shows its page too, and the ones in that one only their background. No sounds and no goo in there, embeds are gray, and watercolor is a picture of itself. Living pictures live. */

import { build, paint, place, fit, settle, dressPage, STILL, showsUp, luck, startOf, edgesOf } from "./pieces.js?v=8";
import { live } from "./live.js?v=8";
import { fontFaces, siteCSS } from "./looks.js?v=8";

const MOST = 2, MANY = 6, root = document.documentElement, dug = new Set(), pages = new Map(), brought = new Set(), washes = new Map(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const make = (tag, name) => { const e = document.createElement(tag); if (name) e.className = name; return e; };
export const pageIn = link => link === "index.html" ? "home" : (link || "").replace(/\.html.*$/, "");

export const keep = (name, page) => pages.set(name, { at: performance.now(), page: Promise.resolve(page) });   // a page that's here already
function get(name) {   // several holes that show the same page only ask for it once
  const had = pages.get(name); if (had && performance.now() - had.at < 4000) return had.page;
  const page = fetch(`pages/${name}.json`, { cache: "no-cache" }).then(r => r.ok ? r.json() : null).catch(() => null); pages.set(name, { at: performance.now(), page }); return page;
}
export function bringFonts(page) {   // a shadow root can't have any of its own
  const list = (page.fonts || []).filter(f => !brought.has(f.name)); if (!list.length) return; for (const f of list) brought.add(f.name);
  document.head.append(Object.assign(make("style"), { textContent: fontFaces(list) }));
}
// What a shadow root needs, so what's in there looks like a page of this site.
export const pageCSS = () => `${siteCSS()}\n${STILL}\n.page { font: 18px/1.5 "Times New Roman", Times, serif; color: var(--text); }\n`;
const OWN = `:host { all: initial; display: block; position: absolute; inset: 0; overflow: hidden; visibility: inherit; pointer-events: none; ${[..."0123456789"].map(i => `--p${i}: initial;`).join(" ")} --gx: initial; --gy: initial; --mx: initial; --my: initial; --turn: initial; --down: initial; }
.inner { position: absolute; left: 0; top: 0; width: 0; height: 0; transform-origin: 0 0; } .inner > i { position: absolute; width: 0; height: 0; } .win { position: absolute; left: 0; top: 0; overflow: hidden; }
.gray { width: 100%; height: 100%; background: #8884; }`;

let bar = null;   // how wide the browser's scrollbar is
const barWide = () => bar ??= (() => { const a = make("div"); a.style.cssText = "position:absolute;visibility:hidden;overflow:scroll;width:90px;height:90px"; document.body.append(a); const w = a.offsetWidth - a.clientWidth; a.remove(); return w; })();
const wideOpen = () => { const now = innerWidth - root.clientWidth; return root.clientWidth + (now > 0 && now < 40 ? now : 0); };   // the window, without one

/* Fills a hole. view: the element it goes in, which has its layer as `it`. how: { deep }: how many holes this one is in already.
   Afterwards view.hole is { ready, sheet, style, inner, win, placed, lay(), matrix(), size(), room(), spot(), sharpen(), off() }. */
export function dig(view, how = {}) {
  const deep = (how?.deep || 0) + 1, shade = view.attachShadow({ mode: "open" }), style = make("style"), inner = make("div", "inner"), win = make("div", "win"), sheet = make("div", "page"), free = make("div"), marks = [0, 1, 2].map(() => make("i"));
  let page = null, life = null, seen = false, begun = false, W = 1, H = 1, k = 1, zoom = 1, was = "", over = false, sharp = false, tx = 0, ty = 0, base = "", done; const ready = new Promise(ok => done = ok);
  free.id = "free"; sheet.append(free); win.append(sheet); inner.append(win, ...marks); inner.inert = true; shade.append(Object.assign(make("style"), { textContent: pageCSS() + OWN }), style, inner);
  const hole = view.hole = { ready, sheet, style, inner, win, placed: [], lay, matrix, off, size: () => ({ W, H, k, tx, ty, base, down: win.scrollTop }),
    room: () => page && { x: Math.max(0, (W - view.it.w / k) / 2 / zoom), y: Math.max(0, (sheet.offsetHeight - view.it.h / k) / zoom), k: k * zoom },   // how far it can go to the side and down, and how big a page unit is in the hole
    spot(X, Y) { const [x, y] = into(X, Y), f = rect(free); return { x: (x - f.left) / zoom, y: (y - f.top) / zoom }; }, sharpen() { sharp = true; for (const { it, el } of hole.placed) if (it.kind === "drawing") paint(it, el, zoom); wash(); } };

  function refit() {   // lays the page out as if it had the whole window
    H = innerHeight; const all = wideOpen(); win.style.height = H + "px";
    for (const w of [all, all - barWide()]) {
      W = w; win.style.width = W + "px"; const r = page.roam && startOf(page.roam, W, H), f = r ? { zoom: r.k, down: -40 } : fit(hole.placed, W); zoom = f.zoom;
      free.style.left = r ? r.left + "px" : ""; free.style.top = r ? r.top + "px" : ""; if (r) { sheet.style.setProperty("--cx", r.left - W / 2 + "px"); sheet.style.setProperty("--cy", r.top + "px"); }   // a page to roam around on shows what's seen of it first
      sheet.style.setProperty("--down", (f.down + 40) * zoom + "px"); dressPage(sheet, page, style, { zoom });
      if (sheet.offsetHeight <= H) break;   // a longer page gets a scrollbar, and that takes some of the width
    }
    const tall = sheet.offsetHeight / zoom; for (const { it, el } of hole.placed) { place(el, it, zoom); settle(el, it, W / zoom, tall, edges()); } marks[1].style.left = W + "px"; marks[2].style.top = H + "px";
  }
  const edges = () => page?.roam ? edgesOf(hole.placed, page.roam, W, H) : undefined;
  function lay(anew) {   // and shrinks that window until it covers the hole
    if (!page) return; const { w, h, view: v = {} } = view.it, room = wideOpen() + "x" + innerHeight, key = [w, h, v.zoom, v.x, v.y, room].join(); if (key === was && !anew) return; if (anew || !was.endsWith(room)) refit(); was = key;
    k = Math.max(w / W, h / H) * Math.max(100, v.zoom || 100) / 100; const tall = sheet.offsetHeight, y = clamp((v.y || 0) * zoom, 0, tall - h / k), x = clamp((v.x || 0) * zoom, (w / k - W) / 2, (W - w / k) / 2), down = Math.min(y, tall - H); win.scrollTop = down;
    tx = (w - W * k) / 2 - x * k; ty = (down - y) * k; base = `translate(${tx}px, ${ty}px) scale(${k})`; inner.style.transform = base;
    for (const { it, el } of hole.placed) if (it.kind === "drawing") paint(it, el, sharp ? zoom : zoom * Math.min(1, 2 ** Math.ceil(Math.log2(k)))); wash(); life?.wake();
  }
  // From the window in there to the real one, whatever moves or turns the layer: a matrix, as CSS has them. And the other way around, for a spot.
  function matrix() { const [o, x, y] = marks.map(m => { const r = m.getBoundingClientRect(); return [r.left, r.top]; }); return [(x[0] - o[0]) / W, (x[1] - o[1]) / W, (y[0] - o[0]) / H, (y[1] - o[1]) / H, ...o]; }
  function into(X, Y, [a, b, c, d, x, y] = matrix()) { const det = a * d - b * c || 1e-9; X -= x; Y -= y; return [(d * X - c * Y) / det, (a * Y - b * X) / det]; }
  const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  function rect(e) {   // measures as if the page had the whole window, so live.js doesn't have to know
    if (e === sheet) return box(0, -win.scrollTop, W, sheet.offsetHeight); const r = e.getBoundingClientRect(), m = matrix(), s = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1, [x, y] = into(r.left + r.width / 2, r.top + r.height / 2, m); return box(x - r.width / s / 2, y - r.height / s / 2, r.width / s, r.height / s);
  }
  const still = () => !seen || document.body.classList.contains("calm");
  function rest() { const on = !still(); for (const a of shade.getAnimations?.() || []) if (a.animationName && getComputedStyle(a.effect.target).animationPlayState !== "paused") on ? a.play() : a.pause(); life?.wake(); }

  async function wash() {   // watercolor: a picture of it, as big as it's shown
    const p = page.ground?.paint, key = p && JSON.stringify([p, page.ground.color, W, H, zoom]), mine = key && key + (sharp ? 1 : Math.ceil(k * 20)); if (sheet.wash === mine) return; sheet.wash = mine; if (!p) return sheet.querySelector(":scope > .water:not(.growing)")?.remove();
    const m = await import("./water.js?v=8"); if (over || sheet.wash !== mine || m.wash(p, "of") === "ground") return; let all = washes.get(key);
    if (!all) {
      const water = m.makeWater(sheet); if (!water) return; water.set(p, page.ground.color || "#ffffff", { k: zoom }); water.step(.016, { calm: true }); const now = water.picture(); if (now) { all = make("canvas"); all.width = now.width; all.height = now.height; all.getContext("2d").drawImage(now, 0, 0); } water.off(); if (!all) return;
      if (washes.size > 2) washes.clear(); washes.set(key, all);
    }
    const c = make("canvas", "water"), s = sharp ? 1 : Math.min(1, k * Math.min(devicePixelRatio || 1, 2) * 1.2), x = c.getContext("2d"); c.width = Math.max(1, Math.round(all.width * s)); c.height = Math.max(1, Math.round(all.height * s)); x.imageSmoothingQuality = "high"; x.drawImage(all, 0, 0, c.width, c.height); sheet.querySelector(":scope > .water")?.remove(); sheet.prepend(c);
  }
  async function fill(anew) {
    begun = true; const name = pageIn(view.it?.link), got = name && await get(name); if (!got || over) return done(false);
    const empty = !me.full && (deep > MOST || deep > 1 && [...dug].filter(d => d.deep > 1 && d.full).length >= MANY); page = empty ? { ...got, items: [] } : got; me.full = !empty; sheet.classList.toggle("flat", empty && !!page.ground?.gene); bringFonts(page); life?.off(); life = null;
    hole.placed = page.items.filter(it => !it.hidden && (document.body.id === "ed" || showsUp(it, luck(name)))).map(it => ({ it, el: build(it, { deep }) })); free.replaceChildren(...hole.placed.map(q => q.el));   // the editor's copy has hidden layers too
    if (!empty) life = live({ free, page: sheet, list: () => hole.placed, zoom: () => zoom, ground: () => ({ ...page.ground, paint: undefined }), sight: () => ({ left: 0, top: 0, right: W, bottom: H }), scrolled: () => win.scrollTop / Math.max(1, win.scrollHeight - H), rect, still, silent: true, edges: () => edges() || null });
    lay(true); life?.refresh(); document.fonts.ready.then(() => { if (!over) lay(true); }); rest(); if (!anew) win.animate([{ opacity: 0 }, { opacity: 1 }], 240); done(true);
  }
  const sight = new IntersectionObserver(([e]) => { if (!view.isConnected) return off(); seen = e.isIntersecting; if (seen && !begun) fill(); else rest(); }, { rootMargin: "200px" });
  function off() { over = true; dug.delete(me); sight.disconnect(); life?.off(); done(false); }
  const me = { deep, full: false, rest, lay, view, off, again: () => begun && fill(true), away: () => life?.away(), at(e) { if (!seen || !life) return; const [clientX, clientY] = into(e.clientX, e.clientY); life.at({ clientX, clientY }); } };
  dug.add(me); sight.observe(view);
}

const each = f => { for (const d of [...dug]) d.view.isConnected ? f(d) : d.off(); };
export function refill(name) { pages.delete(name); each(d => { if (pageIn(d.view.it?.link) === name) d.again(); }); }   // the editor saved another version of that page
// What's in there looks at the mouse too.
addEventListener("pointermove", e => each(d => d.at(e)), { passive: true }); root.addEventListener("pointerleave", () => each(d => d.away())); addEventListener("resize", () => each(d => d.lay()));
new MutationObserver(() => each(d => d.rest())).observe(document.body, { attributes: true, attributeFilter: ["class"] });   // the editor's pause button
