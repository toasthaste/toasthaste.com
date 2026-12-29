/* Arranges a page from pages/<name>.json, which the editor makes. pieces.js explains what's in it.
   When a page has its own way of coming in (its `arrive`, see turn.js), a link to it doesn't load anything anew: it's put together right here, while the old one melts away on top of it.
   The same goes for someone who falls into a hole (hole.js, fall.js).
   Everything that can't be done that way, or that goes wrong, is an ordinary link. */

import { build, paint, place, fit, settle, dressPage, showsUp, luck, pretend, startOf, extent } from "./pieces.js?v=8";
import { live, listen } from "./live.js?v=8";
import { shapePoints } from "./looks.js?v=8";

const root = document.documentElement, body = document.body, get = file => fetch(file, { cache: "no-cache" });   // so edits show up right away
const less = matchMedia("(prefers-reduced-motion: reduce)"), pause = ms => new Promise(ok => setTimeout(ok, ms)), plain = href => href.split(/[?#]/)[0].replace(/index\.html$/, "");

let camera = null, later = 0, zooming = false;   // for pages to roam around on, see roam.js. And a timer
const roamer = async page => { if (page.roam) camera ||= (await import("./roam.js?v=8")).camera; return page; };   // that has to be here before such a page is opened

/* Puts a page's layers on its sheet, and makes them work. Gives back { name, page, sheet, placed, life, css, close, cam }. wet: watercolor from the page before, to go on with: what life.give() gave, and how it turns into this one */
function open(name, page, sheet, wet) {
  const free = sheet.querySelector("#free"), style = document.head.appendChild(document.createElement("style")), shut = new AbortController(), { signal } = shut; let size = 1, cam = null;
  const placed = page.items.filter(it => showsUp(it, luck(name))).map(it => { const el = build(it); free.append(el); return { it, el }; });
  const life = live({ free, page: sheet, list: () => placed, zoom: () => size, ground: () => page.ground, cursor: () => page.cursor, sight: () => ({ left: 0, top: 0, right: root.clientWidth, bottom: innerHeight }), scrolled: () => cam ? cam.near() : scrollY / Math.max(1, root.scrollHeight - innerHeight), edges: () => cam && cam.edges() });
  if (wet) { life.take(wet); life.slowly(wet.how); }
  if (page.roam) cam = camera({
    sheet, free, page, placed, signal, resized: k => size = k, moved() { life.wake(); clearTimeout(later); later = setTimeout(note, 150); },
    enter(view) { const href = new URL(view.it.link, location.href).href; if (less.matches) location.assign(href); return trip || less.matches ? Promise.resolve() : go(href, { view, zoomed: true }); }, leave(ask) { const can = !trip && history.state?.in !== undefined; if (can && !ask) { zooming = true; history.go(-1 - (history.state.jumps || 0)); } return can; },
  });
  function refit() {
    if (signal.aborted) return; if (cam) { dressPage(sheet, page, style, { zoom: startOf(page.roam, root.clientWidth, innerHeight).k }); cam.fit(); for (const { it, el } of placed) settle(el, it, 0, 0, cam.edges()); return; } const wide = root.clientWidth, { zoom, down } = fit(placed, wide);
    sheet.style.setProperty("--down", (down + 40) * zoom + "px");
    dressPage(sheet, page, style, { zoom }); size = zoom; const tall = sheet.offsetHeight / zoom;
    for (const { it, el } of placed) { place(el, it, zoom); settle(el, it, wide / zoom, tall); if (it.kind === "drawing") paint(it, el, zoom); }
    life.wake();
  }
  refit(); life.refresh(); listen(life, sheet, () => true, signal);
  // What does something when it's clicked also works from the keyboard.
  for (const { it, el } of placed) {
    const look = el.querySelector(".look"); if (!el.classList.contains("clicks") || el.querySelector("a, iframe")) continue; look.tabIndex = 0; look.setAttribute("role", "button");
    look.onkeydown = e => { if (e.target !== look || e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); if (!e.repeat) { life.touched("down", it.id); life.touched("click", it.id); } }; look.onkeyup = () => life.touched("up");
  }
  addEventListener("resize", refit, { signal }); document.fonts.ready.then(refit);   // words can change size once their font is here
  return { name, page, sheet, placed, life, cam, css: () => style.textContent, href: plain(location.href), close() { shut.abort(); life.off(); cam?.off(); style.remove(); if (sheet.getRootNode() === document) sheet.remove(); } };   // unless it's in a shelter, see climb()
}

const first = document.getElementById("free"); let sheet = first.closest(".page"); if (!sheet) { sheet = document.createElement("main"); sheet.className = "page"; first.replaceWith(sheet); sheet.append(first); }
const name = body.dataset.page || "home"; let response = await get(`pages/${name}.json`); if (response.status === 404 && name === "home") response = await get("home.json");
if (!response.ok) { document.getElementById("oops").hidden = false; throw new Error(`Couldn't load the page (${response.status})`); }
const page = await roamer(await response.json()), time = pretend(page.items); if (time) document.title += ` (as if it was ${time.toLocaleString("en-US", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })})`;
let now = open(name, page, sheet);
const where = () => now.cam ? now.cam.spot() : scrollY, show = (at, secs = 0) => { if (!now.cam) scrollTo(0, typeof at === "number" ? at : 0); else if (at?.k) now.cam.go(at, secs); };   // how far it's scrolled, or where they are on a page to roam around on
/* A link can lead to a layer: "friends.html#12" is number 12 on that page. */
const layerIn = href => +/#(\d+)$/.exec(href)?.[1] || 0;
function visit(id, secs) {   // goes there. secs: 0 is at once
  const q = id && now.placed.find(q => q.it.id === id); if (!q) return false; const { it, el } = q, look = el.querySelector(".look"), get = () => { if (!look.matches("a *, [tabindex]") && !look.querySelector("a")) look.tabIndex = -1; look.focus({ preventScroll: true }); };
  if (now.cam) now.cam.visit(it, el, secs).then(() => secs !== 0 && get()); else {
    const z = el.zoom, high = extent(it, el.offsetWidth, el.offsetHeight).y * z, mid = now.sheet.querySelector("#free").getBoundingClientRect().top + scrollY + it.cy * z; scrollTo({ top: high * 2 < innerHeight - 40 ? mid - innerHeight / 2 : mid - high - 20, behavior: secs === 0 || less.matches ? "instant" : "smooth" }); if (secs !== 0) get();
  } return true;
}
// To one that's on this page. It's a step in the browser's history, so Back goes back to where they were. jumps: how many of those there have been since they fell in here, see leave() above.
function jump(id) {
  const q = history.state || {}; if (!now.placed.some(p => p.it.id === id)) return; history.scrollRestoration = "manual"; history.replaceState({ ...q, place: where() }, ""); history.pushState({ ...q, place: undefined, hole: undefined, jumps: (q.jumps || 0) + 1 }, "", "#" + id); visit(id);
}
if (history.state?.place) show(history.state.place); else visit(layerIn(location.href), 0);

/* ---------- from page to page ---------- */
// The address a link leads to, if that's another page of this site that could be opened right here. A hole can lead to its own page, too.
function ours(a) {
  if (!a?.href || a.hasAttribute("download") || a.target && a.target !== "_self") return null; const to = new URL(a.href, location.href), here = new URL(".", import.meta.url).href;
  return to.href.startsWith(here) && /^([a-z0-9-]+\.html)?(#\d+)?$/.test(to.href.slice(here.length)) && (plain(to.href) !== now.href || inHole(a)) ? to.href : null;
}
const inHole = a => { const view = a.closest(".is-hole")?.querySelector(".view"); return view?.hole && lasts(view.it) ? view : null; };   // what's in the hole this link is on, if that takes any time
/* Gets a page before it's needed. Gives { name, page, title, icon, ready }, or nothing if it's not made like this one. ready: when the pictures at its top are there, if it has its own way of coming in */
const seen = new Map();
function ahead(href) { let q = seen.get(href); if (!q || performance.now() - q.at > 20000) { q = { at: performance.now(), is: undefined }; q.page = load(href).catch(() => null).then(p => q.is = p); seen.set(href, q); } return q; }
async function load(href) {
  const r = await get(href); if (!r.ok) return null; const doc = new DOMParser().parseFromString(await r.text(), "text/html"), name = doc.body.dataset.page, script = doc.querySelector('script[src^="layout.js"]')?.getAttribute("src");
  if (!name || !doc.body.classList.contains("made") || !script || new URL(script, import.meta.url).href !== import.meta.url) return null; const j = await get(new URL(`pages/${name}.json`, import.meta.url)); if (!j.ok) return null; const page = await roamer(await j.json()), to = { name, page, title: doc.title, icon: doc.querySelector('link[rel="icon"]')?.getAttribute("href") }; if (!page.arrive?.how) return to;
  const top = page.items.filter(it => it.kind === "image" && it.cy - it.h * Math.abs(it.sy) / 2 < innerHeight * 1.3).slice(0, 24), ready = Promise.all(top.map(it => { const img = new Image(); img.src = it.src; return img.decode().catch(() => {}); }));
  import("./turn.js?v=8"); import("./snap.js?v=8").then(m => m.warm(now.sheet)); if (page.ground?.gene || page.items.some(it => it.kind === "living")) import("./gene.js?v=8").then(m => m.ready()); return { ...to, ready };
}
let turns = 0, going = null, trip = null, slow = 0;   // going: the page that's melting away right now. trip: the fall that's going on. slow: a timer, for when nothing's happening yet
const quick = () => { clearTimeout(slow); root.classList.remove("waiting"); };
// Where the next page goes, below the one that's here. And what a page has that isn't on it.
function sheetFor() { const next = document.createElement("main"), free = document.createElement("div"); next.className = "page"; free.id = "free"; next.append(free); now.sheet.before(next); return next; }
function sign(to) { body.dataset.page = to.name; document.title = to.title; const icon = document.querySelector('link[rel="icon"]'); if (to.icon) { const l = icon || document.head.appendChild(Object.assign(document.createElement("link"), { rel: "icon" })); l.href = to.icon; } else icon?.remove(); }
const focus = () => { now.sheet.tabIndex = -1; now.sheet.focus({ preventScroll: true }); };
/* Goes there. at: where that starts, from 0 to 1 in both directions. back: with the browser's own buttons, so the address has changed already. view: what's in the hole someone falls into. zoomed: they zoomed into it, or out of it (roam.js). */
async function go(href, { at = [.5, .5], back, view, zoomed } = {}) {
  const mine = ++turns, usual = () => back ? location.reload() : location.assign(href); quick(); slow = setTimeout(() => root.classList.add("waiting"), 250); trip?.stop(); trip = null;
  try {
    if (back && !less.matches) view = holeTo(history.state?.in, href); if (view && await fall(href, view, back, () => mine === turns, zoomed)) return; if (mine !== turns) return;
    const to = await ahead(href).page; if (mine !== turns) return; if (!to || less.matches) return usual(); if (back && await climb(to, () => mine === turns, zoomed)) return; if (mine !== turns) return; if (!to.page.arrive?.how) return usual();
    const [{ cover, turnSecs }, { snapPage, sharpest }] = await Promise.all([import("./turn.js?v=8"), import("./snap.js?v=8")]), { arrive } = to.page, water = now.life.paper(), flows = arrive.how === "drops" && water && !!to.page.ground?.[water.grows ? "gene" : "paint"];   // from one watercolor to the next, the painting itself stays, and drops turn it into the new one. A living picture glides over into the next one
    const sharp = sharpest(), [pic] = await Promise.all([Promise.race([snapPage(now.sheet, { sharp, under: water && !flows ? () => water.picture() : null, bare: flows }), pause(2500)]), Promise.race([to.ready, pause(1500)])]); if (mine !== turns) return; if (!pic) return usual();
    going?.stop(); const top = cover(pic, flows ? { how: "fade", secs: Math.min(.7, turnSecs(arrive) * .4) } : { ...arrive, at }); going = top;
    // From here on everything happens at once, so nobody sees it.
    history.scrollRestoration = "manual"; if (!back) leave(href);
    const wet = flows && { ...now.life.give(), how: { secs: turnSecs(arrive), from: [at[0] * root.clientWidth, at[1] * innerHeight] } }, next = sheetFor(); now.close(); sign(to);
    now = open(to.name, to.page, next, wet); show(back && history.state?.place || 0); if (!back) visit(layerIn(href), 0); focus(); seen.delete(href);
    if (flows) next.firstChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 250, fill: "backwards", easing: "ease" });
    await top.run(); if (going === top) going = null;
  } catch (e) { console.warn("turn:", e); if (mine === turns) usual(); } finally { if (mine === turns) quick(); }
}
// Puts the next page in the browser's history. hole: which one leads there, y: how far that page is scrolled at first.
function leave(href, hole, y = 0) { history.replaceState({ ...history.state, place: where(), hole }, ""); history.pushState({ place: y, in: hole }, "", href); }

/* ---------- through a hole ---------- */
const until = async (is, secs) => { for (const end = performance.now() + secs * 1000; performance.now() < end; await new Promise(requestAnimationFrame)) if (is()) return true; return false; };
const edgeOf = it => it.style?.shape !== "circle" && shapePoints(it.style?.shape) || null, lasts = it => it.view?.secs ?? 1.2, steady = () => until(() => now.life.painted(), 1.5);
function holeTo(id, href) {   // what's in the hole with this number, if it leads there and can be seen right now
  const q = now.placed.find(q => q.it.id === id && q.it.kind === "hole" && q.it.link && plain(new URL(q.it.link, location.href).href) === plain(href)); if (!q) return null;
  const view = q.el.querySelector(".view"), r = view.getBoundingClientRect(); return view.hole && lasts(q.it) && r.width && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < root.clientWidth ? view : null;
}
/* Falls into one. Says whether that worked. still(): whether nothing else has happened since. */
async function fall(href, view, back, still, zoomed) {
  const next = ahead(href), [{ through, lift }, there] = await Promise.all([import("./fall.js?v=8"), Promise.race([view.hole.ready, pause(1200)])]); if (!still() || !there) return false;
  now.life.hold(true); const { it } = view, mine = through(view, now.sheet, { edge: edgeOf(it), secs: lasts(it), zoomed }); if (!mine) { now.life.hold(false); return false; } trip = mine; quick();
  const well = await mine.done; if (!well) { now.life.hold(false); return true; } const to = await next.page; if (!still() || !to) { if (!to) back ? location.reload() : location.assign(href); return true; }
  // From here on everything happens at once, so nobody sees it.
  const y = Math.round(view.hole.size().down), same = plain(href) === now.href; history.scrollRestoration = "manual"; if (same) history.replaceState({ ...history.state, place: y }, ""); else if (!back) leave(href, it.id, y);
  const sheet = sheetFor(), top = lift(view, mine.mirrored); now.close(); sign(to); now = open(to.name, to.page, sheet); show(back && history.state?.place || y); focus(); seen.delete(href); trip = null; top.step(now.placed);
  await steady(); await until(() => false, .05); top.step(now.placed); await top.away(); return true;
}
/* Comes back out of one: to is the page it's on. */
async function climb(to, still, zoomed) {
  const id = history.state?.hole, it = id !== undefined && to.page.items.find(q => q.id === id && q.kind === "hole" && showsUp(q, luck(to.name))), old = now; if (!it) return false; const [{ through, shelter }, { keep, pageIn, bringFonts }] = await Promise.all([import("./fall.js?v=8"), import("./hole.js?v=8")]); if (!still() || pageIn(it.link) !== old.name) return false; quick();
  keep(old.name, old.page); bringFonts(old.page); const y = scrollY, css = old.css(), { water } = old.life.give(), sheet = sheetFor(), top = shelter(old, css, y, water); old.close(); sign(to); now = open(to.name, to.page, sheet); show(history.state?.place || 0); focus();
  const view = now.placed.find(q => q.it.id === id).el.querySelector(".view"), there = await until(() => view.hole, 1) && await Promise.race([view.hole.ready, pause(1500)]), mine = there && holeTo(id, new URL(it.link, location.href).href) && through(view, sheet, { edge: edgeOf(it), secs: lasts(it), out: true, scrolled: y, zoomed });
  trip = mine || null; await steady(); await until(() => false, .05); await top.away(); if (mine) { mine.start(); await mine.done; if (trip === mine) trip = null; } return true;
}

for (const what of ["pointerover", "focusin"]) addEventListener(what, e => { const href = !less.matches && ours(e.target.closest?.("a[href]")); if (href) ahead(href); }, { passive: true });
addEventListener("click", e => {
  if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; const a = e.target.closest?.("a[href]"), spot = a && !(a.target && a.target !== "_self") && plain(a.href) === now.href && layerIn(a.href);
  if (spot) { e.preventDefault(); return trip || jump(spot); } if (less.matches) return; const href = ours(a); if (going && a && plain(a.href) === now.href && !/#./.test(a.href)) return e.preventDefault();   // the second half of a double-click, on the new page's link to itself
  const view = href && inHole(a), known = href && ahead(href).is; if (!href || known === null || known && !known.page.arrive?.how && !view) return;
  e.preventDefault(); if (view && trip) return; const r = a.getBoundingClientRect(), [x, y] = e.detail ? [e.clientX, e.clientY] : [r.x + r.width / 2, r.y + r.height / 2]; go(href, { at: [x / root.clientWidth, y / innerHeight], view });
});
addEventListener("popstate", () => { const zoomed = zooming, { place } = history.state || {}; zooming = false; if (plain(location.href) !== now.href) go(location.href, { back: true, zoomed }); else if (place !== undefined) show(place, null); else visit(layerIn(location.href)); });
// How far it's scrolled goes along in the browser's history, because the browser can't keep track of that when pages change in place. Noted right after scrolling: a reload gets what was in there before it started.
function note() { if (!trip && (now.cam || history.scrollRestoration === "manual") && plain(location.href) === now.href && JSON.stringify(history.state?.place) !== JSON.stringify(where())) history.replaceState({ ...history.state, place: where() }, ""); }
addEventListener("scroll", () => { clearTimeout(later); later = setTimeout(note, 150); }, { passive: true }); addEventListener("pagehide", note);
