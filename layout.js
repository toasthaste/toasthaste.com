/* Arranges a page from pages/<name>.json, which the editor makes. pieces.js explains what's in it.
   When a page has its own way of coming in (its `arrive`, see turn.js), a link to it doesn't load anything anew: it's put together right here, while the old one melts away on top of it.
   Everything that can't be done that way, or that goes wrong, is an ordinary link. */

import { build, paint, place, fit, settle, dressPage } from "./pieces.js?v=7";
import { live, listen } from "./live.js?v=7";

const root = document.documentElement, body = document.body, get = file => fetch(file, { cache: "no-cache" });   // so edits show up right away
const less = matchMedia("(prefers-reduced-motion: reduce)"), pause = ms => new Promise(ok => setTimeout(ok, ms)), plain = href => href.split(/[?#]/)[0].replace(/index\.html$/, "");

/* Puts a page's layers on its sheet, and makes them work. Gives back { name, page, sheet, life, close }. wet: watercolor from the page before, to go on with: what life.give() gave, and how it turns into this one */
function open(name, page, sheet, wet) {
  const free = sheet.querySelector("#free"), style = document.head.appendChild(document.createElement("style")), shut = new AbortController(), { signal } = shut; let size = 1;
  const placed = page.items.map(it => { const el = build(it); free.append(el); return { it, el }; });
  const life = live({ free, page: sheet, list: () => placed, zoom: () => size, ground: () => page.ground, sight: () => ({ left: 0, top: 0, right: root.clientWidth, bottom: innerHeight }), scrolled: () => scrollY / Math.max(1, root.scrollHeight - innerHeight) });
  if (wet) { life.take(wet); life.slowly(wet.how); }
  function refit() {
    if (signal.aborted) return; const wide = root.clientWidth, { zoom, down } = fit(placed, wide);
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
  return { name, page, sheet, life, href: plain(location.href), close() { shut.abort(); life.off(); style.remove(); sheet.remove(); } };
}

const first = document.getElementById("free"); let sheet = first.closest(".page"); if (!sheet) { sheet = document.createElement("main"); sheet.className = "page"; first.replaceWith(sheet); sheet.append(first); }
const name = body.dataset.page || "home"; let response = await get(`pages/${name}.json`); if (response.status === 404 && name === "home") response = await get("home.json");
if (!response.ok) { document.getElementById("oops").hidden = false; throw new Error(`Couldn't load the page (${response.status})`); }
let now = open(name, await response.json(), sheet); if (history.state?.place) scrollTo(0, history.state.place);

/* ---------- from page to page ---------- */
// The address a link leads to, if that's another page of this site that could be opened right here.
function ours(a) {
  if (!a?.href || a.hasAttribute("download") || a.target && a.target !== "_self") return null; const to = new URL(a.href, location.href), here = new URL(".", import.meta.url).href;
  return to.href.startsWith(here) && /^([a-z0-9-]+\.html)?$/.test(to.href.slice(here.length)) && plain(to.href) !== now.href ? to.href : null;
}
/* Gets a page before it's needed. Gives { name, page, title, icon, ready }, or nothing if it's not made like this one, or has no way of its own to come in. ready: when the pictures at its top are there */
const seen = new Map();
function ahead(href) { let q = seen.get(href); if (!q || performance.now() - q.at > 20000) { q = { at: performance.now(), is: undefined }; q.page = load(href).catch(() => null).then(p => q.is = p); seen.set(href, q); } return q; }
async function load(href) {
  const r = await get(href); if (!r.ok) return null; const doc = new DOMParser().parseFromString(await r.text(), "text/html"), name = doc.body.dataset.page, script = doc.querySelector('script[src^="layout.js"]')?.getAttribute("src");
  if (!name || !doc.body.classList.contains("made") || !script || new URL(script, import.meta.url).href !== import.meta.url) return null; const j = await get(new URL(`pages/${name}.json`, import.meta.url)); if (!j.ok) return null; const page = await j.json(); if (!page.arrive?.how) return null;
  const top = page.items.filter(it => it.kind === "image" && it.cy - it.h * Math.abs(it.sy) / 2 < innerHeight * 1.3).slice(0, 24), ready = Promise.all(top.map(it => { const img = new Image(); img.src = it.src; return img.decode().catch(() => {}); }));
  import("./turn.js?v=7"); import("./snap.js?v=7").then(m => m.warm(now.sheet)); return { name, page, title: doc.title, icon: doc.querySelector('link[rel="icon"]')?.getAttribute("href"), ready };
}
let turns = 0, going = null;   // going: the page that's melting away right now
/* Goes there. at: where that starts, from 0 to 1 in both directions. back: with the browser's own buttons, so the address has changed already. */
async function go(href, { at = [.5, .5], back } = {}) {
  const mine = ++turns, usual = () => back ? location.reload() : location.assign(href), slow = setTimeout(() => root.classList.add("waiting"), 250);
  try {
    const to = await ahead(href).page; if (mine !== turns) return; if (!to || less.matches) return usual();
    const [{ cover, turnSecs }, { snapPage }] = await Promise.all([import("./turn.js?v=7"), import("./snap.js?v=7")]), { arrive } = to.page, water = now.life.paper(), flows = arrive.how === "drops" && water && to.page.ground?.paint;   // from one watercolor to the next, the painting itself stays, and drops turn it into the new one
    const sharp = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / (root.clientWidth * innerHeight))), [pic] = await Promise.all([Promise.race([snapPage(now.sheet, { sharp, under: water && !flows ? () => water.picture() : null, bare: flows }), pause(2500)]), Promise.race([to.ready, pause(1500)])]); if (mine !== turns) return; if (!pic) return usual();
    going?.stop(); const top = cover(pic, flows ? { how: "fade", secs: Math.min(.7, turnSecs(arrive) * .4) } : { ...arrive, at }); going = top;
    // From here on everything happens at once, so nobody sees it.
    history.scrollRestoration = "manual"; if (!back) { history.replaceState({ ...history.state, place: scrollY }, ""); history.pushState({ place: 0 }, "", href); }
    const wet = flows && { ...now.life.give(), how: { secs: turnSecs(arrive), from: [at[0] * root.clientWidth, at[1] * innerHeight] } }, had = now.sheet, next = document.createElement("main"), free = document.createElement("div"); next.className = "page"; free.id = "free"; next.append(free); had.before(next); now.close();
    body.dataset.page = to.name; document.title = to.title; const icon = document.querySelector('link[rel="icon"]'); if (to.icon) { const l = icon || document.head.appendChild(Object.assign(document.createElement("link"), { rel: "icon" })); l.href = to.icon; } else icon?.remove();
    now = open(to.name, to.page, next, wet); scrollTo(0, back && history.state?.place || 0); next.tabIndex = -1; next.focus({ preventScroll: true }); seen.delete(href);
    if (flows) free.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 250, fill: "backwards", easing: "ease" });
    await top.run(); if (going === top) going = null;
  } catch (e) { console.warn("turn:", e); if (mine === turns) usual(); } finally { clearTimeout(slow); if (mine === turns) root.classList.remove("waiting"); }
}
for (const what of ["pointerover", "focusin"]) addEventListener(what, e => { const href = !less.matches && ours(e.target.closest?.("a[href]")); if (href) ahead(href); }, { passive: true });
addEventListener("click", e => {
  if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || less.matches) return; const a = e.target.closest?.("a[href]"), href = ours(a); if (going && a && plain(a.href) === now.href && !/#./.test(a.href)) return e.preventDefault();   // the second half of a double-click, on the new page's link to itself
  if (!href || ahead(href).is === null) return;
  e.preventDefault(); const r = a.getBoundingClientRect(), [x, y] = e.detail ? [e.clientX, e.clientY] : [r.x + r.width / 2, r.y + r.height / 2]; go(href, { at: [x / root.clientWidth, y / innerHeight] });
});
addEventListener("popstate", () => { if (plain(location.href) !== now.href) go(location.href, { back: true }); });
// How far it's scrolled goes along in the browser's history, because the browser can't keep track of that when pages change in place. Noted right after scrolling: a reload gets what was in there before it started.
const note = () => { if (history.scrollRestoration === "manual" && plain(location.href) === now.href && history.state?.place !== scrollY) history.replaceState({ ...history.state, place: scrollY }, ""); }; let later = 0;
addEventListener("scroll", () => { clearTimeout(later); later = setTimeout(note, 150); }, { passive: true }); addEventListener("pagehide", note);
