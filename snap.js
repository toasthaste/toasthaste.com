/* Takes a picture of a layer, or of a whole page, for what bends pixels (goo.js) and for pages that melt into each other (turn.js).
   The browser draws it, inside an SVG. An SVG like that can't load anything, so the pictures and fonts in it go along as text. */

import { pictureIn, canvasIn, lookIn } from "./pieces.js?v=8";
import { padOf } from "./moves.js?v=8";
import { fontFaces, siteCSS as base } from "./looks.js?v=8";
import { readMoving } from "./gif.js?v=8";

const texts = new Map(), text = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
export function asText(url) { if (!texts.has(url)) texts.set(url, fetch(url).then(r => r.ok ? r.blob() : Promise.reject()).then(text).catch(() => "")); return texts.get(url); }
// Puts the files some CSS mentions right in there.
async function whole(css, base = document.baseURI) {
  const urls = [...new Set([...css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)/g)].map(m => m[1] ?? m[2] ?? m[3]))].filter(u => u && !/^(data:|#|blob:)/.test(u)); if (!urls.length) return css;
  const got = new Map(await Promise.all(urls.map(async u => [u, await asText(new URL(u, base).href)]))); return css.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]+))\s*\)/g, (all, a, b, c) => got.has(a ?? b ?? c) ? `url("${got.get(a ?? b ?? c)}")` : all);
}
// The CSS for the whole page, with only the fonts that are used in there. page: the element dressPage put it in.
async function pageStyle(used, everything, page = document.querySelector("style[data-page]")) {
  const own = page?.own || "", all = used + own, mine = fontFaces((page?.fonts || []).filter(f => all.includes(f.name)));
  return whole(mine + "\n" + (everything ? page.textContent.replace(fontFaces(page.fonts), "") : own));
}
const STILL = "* { animation: none !important; transition: none !important; caret-color: transparent !important; }";

/* Draws some elements into a canvas. nodes: copies of them. w, h: how big that is on the page, sharp: how many pixels that gets for each px. */
async function drawn(nodes, w, h, sharp, css, frame = "") {
  const W = Math.max(1, Math.round(w * sharp)), H = Math.max(1, Math.round(h * sharp)), S = "http://www.w3.org/2000/svg", svg = document.createElementNS(S, "svg"), style = document.createElementNS(S, "style"), hole = document.createElementNS(S, "foreignObject"), body = document.createElement("body"), page = document.createElement("div");
  for (const [k, v] of [["width", W], ["height", H], ["viewBox", `0 0 ${w} ${h}`], ["preserveAspectRatio", "none"], ["class", document.documentElement.className]]) svg.setAttribute(k, v); hole.setAttribute("width", w); hole.setAttribute("height", h);
  style.textContent = css; body.className = "made"; body.style.cssText = "margin:0;padding:0;background:none;position:relative"; page.className = "page"; page.style.cssText = frame || "position:static;overflow:visible;min-height:0;background:none;isolation:auto"; page.append(...nodes); body.append(page); hole.append(body); svg.append(style, hole);
  const img = new Image(), made = new XMLSerializer().serializeToString(svg); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(made); await img.decode();
  if (/background[^;}]*[\s:]text\b/.test(made)) await new Promise(ok => setTimeout(ok, 30));   // letters filled with a gradient or a picture: for its first few milliseconds, Firefox leaves those out
  const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(img, 0, 0, W, H); return c;
}
// Copies an element, with its pictures and drawings right in it. sharp: only for a quick look, at this many pixels for each px. Then pictures get no bigger than that, and what moves is caught where it is right now.
async function copy(el, sharp = 0) {
  const c = el.cloneNode(true); if (sharp) freeze(el, c); const from = [...el.querySelectorAll("img, canvas, iframe, .view")], to = [...c.querySelectorAll("img, canvas, iframe, .view")];
  await Promise.all(from.map(async (a, i) => {
    const b = to[i]; if (a.tagName === "IFRAME") { const box = document.createElement("div"); box.style.cssText = "width:100%;height:100%;background:#8884"; return b.replaceWith(box); }
    if (a.tagName === "CANVAS") { if (a.classList.contains("goo") || !a.width || !a.height) return b.remove(); const img = document.createElement("img"), living = a.classList.contains("living"); img.style.cssText = a.style.cssText; img.className = a.className; img.src = living ? a.toDataURL("image/webp", .95) : a.toDataURL(); return b.replaceWith(img); }
    if (a.tagName === "DIV") { const pic = await inHole(a, sharp || 2); return pic && b.append(pic); }
    b.removeAttribute("loading"); b.src = sharp && small(a, sharp) || await asText(a.currentSrc || a.src);
  })); return c;
}
// What's in a hole. It has CSS of its own, so it comes along as a picture. That takes a while, so it's kept for a few seconds.
const shots = new WeakMap();
function inHole(view, sharp) {
  const had = shots.get(view); if (had && had.sharp >= sharp * .99 && performance.now() - had.at < 12000) return had.pic.then(p => p?.cloneNode()); const pic = holeShot(view, sharp).catch(() => null); shots.set(view, { pic, sharp, at: performance.now() }); return pic.then(p => p?.cloneNode());
}
async function holeShot(view, sharp) {
  const { hole } = view; if (!hole?.style.textContent) return null; const { W, H, k, tx, ty, down } = hole.size(), m = hole.matrix(), seen = Math.hypot(m[0], m[1]) || 1, s = Math.min(1, Math.max(seen, k) * sharp), img = document.createElement("img"), water = hole.sheet.querySelector(":scope > .water");
  img.src = (await shot(hole.sheet, { w: W, h: H, top: -down, sharp: s, style: hole.style, sight: view.getBoundingClientRect(), seen, under: water ? () => water : null })).toDataURL("image/webp", .92); img.style.cssText = `position:absolute;left:${tx}px;top:${ty}px;width:${W * k}px;height:${H * k}px;max-width:none`; return img;
}
function freeze(el, copy) {
  const from = [el, ...el.querySelectorAll("*")], to = [copy, ...copy.querySelectorAll("*")];
  for (const { effect: f } of el.getAnimations({ subtree: true })) {
    const i = f?.target && !f.pseudoElement ? from.indexOf(f.target) : -1; if (i < 0) continue; const now = getComputedStyle(f.target);
    for (const k of new Set(f.getKeyframes().flatMap(Object.keys))) if (!["offset", "computedOffset", "easing", "composite"].includes(k)) to[i].style.setProperty(k.startsWith("--") ? k : k.replace(/[A-Z]/g, c => "-" + c.toLowerCase()), k.startsWith("--") ? now.getPropertyValue(k) : now[k], "important");
  }
}
function small(img, sharp) {
  const w = img.naturalWidth, h = img.naturalHeight; if (!w || !h || /\.svg(\?|$)/i.test(img.src)) return ""; const r = img.getBoundingClientRect(), k = Math.min(1, Math.max(r.width * sharp / w, r.height * sharp / h, 1 / Math.min(w, h)));
  const c = document.createElement("canvas"); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); try { const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL("image/webp", .92); } catch { return ""; }
}
const PLAIN = ["fill", "fade", "border", "round", "shape", "soft", "pad"], bare = it => !it.css && !PLAIN.some(k => it.style?.[k] !== undefined);
const DOT = "data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==";   // one white pixel

/* A layer the way it is by itself: not turned or stretched, and without color settings, shadow and see-through. pad: how much room there is around it.
   Gives back { pic, x, y, w, h }: the picture, and where it goes, seen from the layer's middle. For a picture that moves also { gif, at, clip }: what's in the file, where that picture goes, and where it can be seen (nothing means all of the layer). */
export async function snapLayer(el, it, { sharp = 1, pad = padOf(it) } = {}) {
  const look = lookIn(el), w = look.offsetWidth, h = look.offsetHeight, out = { x: -w / 2 - pad, y: -h / 2 - pad, w: w + 2 * pad, h: h + 2 * pad, wide: w, tall: h }, img = pictureIn(el), other = img && [...look.querySelectorAll("img.swap")].find(b => getComputedStyle(b).opacity > .5), shown = other || img;
  if (shown) { await shown.decode().catch(() => {}); if (!shown.naturalWidth) return null; const gif = /\.(gif|webp|png)(\?|$)/i.test(shown.src) && await readMoving(shown.src); if (gif) { out.gif = gif; const a = other ? contain(shown, w, h) : { x: img.offsetLeft, y: img.offsetTop, w: img.offsetWidth, h: img.offsetHeight }; out.at = [a.x - w / 2, a.y - h / 2, a.w, a.h]; out.crisp = /pixelated|crisp/.test(getComputedStyle(shown).imageRendering); if (bare(it)) { if (it.crop) out.clip = inBox(out, w, h, pad, sharp); return out; } } }
  if (it.kind === "living") { const c = canvasIn(el); if (!c.grown?.drawn) await new Promise(ok => c.addEventListener("drawn", ok, { once: true })); out.gif = c.asGif ||= { live: c }; out.at = [-w / 2, -h / 2, w, h]; if (bare(it)) return out; }
  if ((it.kind === "image" && !other || it.kind === "drawing") && bare(it)) {   // nothing but a picture: no need to ask the browser
    const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = Math.max(1, Math.round(out.w * sharp)); c.height = Math.max(1, Math.round(out.h * sharp)); x.scale(c.width / out.w, c.height / out.h); x.translate(pad, pad); x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.imageSmoothingQuality = "high";
    const p = img || canvasIn(el); x.drawImage(p, p.offsetLeft, p.offsetTop, p.offsetWidth, p.offsetHeight); out.pic = c; return out;
  }
  const own = el.querySelector(":scope > style").textContent, css = [base(), await pageStyle(own + look.innerHTML), await whole(own), STILL].join("\n"), piece = el.cloneNode(false), rims = el.querySelector(":scope > svg")?.cloneNode(true), link = look.closest("a.go"), inner = await copy(look);
  piece.classList.remove("on", "held", "gooey"); piece.style.cssText = `left:${pad}px;top:${pad}px;opacity:1!important;mix-blend-mode:normal!important;filter:none!important`; const holder = link ? link.cloneNode(false) : piece; if (link) piece.append(holder); if (rims) piece.prepend(rims); holder.append(inner);
  const take = more => drawn([piece.cloneNode(true)], out.w, out.h, sharp, css + (more || ""));
  if (out.gif) { for (const p of piece.querySelectorAll(".look > img")) p.src = DOT; out.pic = await take(".look > img { visibility: hidden !important; }"); out.clip = await take(".look { background: none !important; border-color: transparent !important; outline-color: transparent !important; box-shadow: none !important; }"); }
  else out.pic = await take(); return out;
}
function inBox(out, w, h, pad, sharp) { const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = Math.max(1, Math.round(out.w * sharp)); c.height = Math.max(1, Math.round(out.h * sharp)); x.scale(c.width / out.w, c.height / out.h); x.fillRect(pad, pad, w, h); return c; }
const contain = (img, w, h) => { const k = Math.min(w / img.naturalWidth, h / img.naturalHeight), W = img.naturalWidth * k, H = img.naturalHeight * k; return { x: (w - W) / 2, y: (h - H) / 2, w: W, h: H }; };

// Just the background, as big as the window: for water.js, when that's what the paint is made of.
export async function snapGround(w, h, sharp = 1, style) { const css = [base(), await pageStyle("", true, style), STILL, ".page::before { display: none !important; }"].join("\n"); return drawn([], w, h, sharp, css, `position:absolute;left:0;top:0;width:${w}px;height:${h}px;min-height:0`); }

export const sharpest = () => Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / (document.documentElement.clientWidth * innerHeight)));   // how many pixels a picture of the page gets for each px
// Fetches what snapPage needs, so it's quick when it matters.
export function warm(sheet) {
  for (const v of sheet.querySelectorAll(".view")) { const r = v.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) inHole(v, sharpest()); }
  for (const img of sheet.querySelectorAll("img")) if (/\.svg(\?|$)/i.test(img.src)) asText(img.src); pageStyle([...sheet.querySelectorAll(".piece > style")].map(s => s.textContent).join("\n") + sheet.textContent, true); }

/* What of a page is on screen right now. sheet: the element with the background. under: gives a picture (as big as the window) that takes the background's place. bare: no background, only the layers.
   room: the part of the window it's seen in, if that isn't all of it. below: a layer's element, for only what's under that one. */
export function snapPage(sheet, { room, ...how } = {}) {
  const sight = room || { left: 0, top: 0, right: document.documentElement.clientWidth, bottom: innerHeight }, r = sheet.getBoundingClientRect(); return shot(sheet, { sharp: 1, ...how, w: sight.right - sight.left, h: sight.bottom - sight.top, top: r.top - sight.top, ...(room && { left: r.left - sight.left, wide: r.width }), sight });
}
/* The same for any page. w, h: its window, top: where the page starts in there, left and wide: the same for its left side. style: the element with its CSS. sight: the part of the screen it's seen in, seen: how big a px of it is there. */
async function shot(sheet, { w, h, top, left = 0, wide = w, sharp, under, bare, below, style, sight, seen = 1 }) {
  const near = [...sheet.querySelectorAll(".piece")].filter(e => !e.closest(".bits")).filter(e => !below || e.compareDocumentPosition(below) & Node.DOCUMENT_POSITION_FOLLOWING).filter(e => { const r = (e.querySelector(".spot") || e).getBoundingClientRect(); return !e.hidden && (e.querySelector(":scope > .bits") || r.bottom > sight.top - 40 && r.top < sight.bottom + 40 && r.right > sight.left - 40 && r.left < sight.right + 40); }), free = document.createElement("div"); free.id = "free";
  const pieces = await Promise.all(near.map(async e => { const c = await copy(e, sharp / seen); c.classList.remove("gooey"); for (const x of c.querySelectorAll(".goo-mark")) x.remove(); return c; })), own = near.map(e => e.querySelector(":scope > style").textContent).join("\n"); free.append(...pieces);
  const lamp = sheet.querySelector(":scope > .lamp")?.cloneNode(), still = !bare && !under && sheet.classList.contains("still") ? await snapGround(w, h, 1, style) : null, nodes = [free, ...(lamp ? [lamp] : [])]; let through = false;   // a living picture can be see-through in places
  if (under || still) { const img = document.createElement("img"), c = still || under(); through = c.classList.contains("growing"); img.src = through ? c.toDataURL("image/webp", .95) : c.toDataURL("image/jpeg", .95); img.style.cssText = `position:absolute;left:${-left}px;top:${-top}px;width:${w}px;height:${h}px`; nodes.unshift(img); }
  const css = [base(), await pageStyle(own + pieces.map(p => p.textContent).join(""), true, style), STILL, through ? "" : under || still || bare ? ".page { background: none !important; } .page::before { display: none !important; }" : ""].join("\n"), frame = `${sheet.style.cssText};position:absolute;left:${left}px;top:${top}px;width:${wide}px;height:${sheet.offsetHeight}px;min-height:0`;
  return drawn(nodes, w, h, sharp, css, frame);
}
