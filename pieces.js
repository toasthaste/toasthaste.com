/* Makes and positions the layers of a page. The live site and the editor both use this, so they always match.

   A page (pages/<name>.json) is { items, ground, css, cursor, fonts }: its layers from back to front, its background, the CSS typed for the whole page,
   its mouse pointer { src, x, y }, and the font files it uses. The editor's own copy also has notes, groups, title, icon and about.

   A layer is:
     id        a number, different for each layer on a page
     cx, cy    its middle. cx is measured from the middle of the window, cy from the top.
     w, h      its natural size
     sx, sy    how much it's stretched (minus means flipped)
     rot       how far it's turned, in degrees
     opacity   0 to 1, left out when it's 1
     kind      text, box, line, image, drawing or embed
     html      the words in a text or box
     as        for text: h1 or h2, a heading. For a box: button or banner.
     link      where a click goes
     wrap      for text: how wide it gets before going to the next line. Without it, lines only break where Enter was pressed.
     auto      for a box: it's as big as its words, until someone resizes it
     src, alt  for an image: its file, and words for people who can't see it
     crop      for an image: { x, y, w, h }, how much is cut off on the left and top, and the size of the whole picture. w and h are what's left.
     strokes, ox, oy   for a drawing: see ink.js. ox, oy is where its top left corner is on the drawing's own paper.
     url, code for an embed: the address of a player, or pasted widget code
     fx        movements and what happens when the mouse is on it: see MOVES in looks.js
     css       CSS typed for this layer
     style     only what's different from usual.
               words:      font, size, color, bold, italic, under (a line under them; links have one unless it's false), align, space (between letters), lines (between lines), stroke { w, color }, inkFade (a gradient)
               everything: fill, fade (a gradient), border { w, line, color }, round (corners), pad (space inside), valign, shape, soft (edges),
                           shadow { d, blur, color }, glow { size, color, hard }, tune { bright, contrast, sat, hue, gray, sepia, invert }, blur,
                           tilt { x, y }, blend, lens { like tune, and blur }: what's under it is seen through it

   On screen, from the outside in: .piece (place, see-through, mixing) > one .fx for each movement > .tone (color settings, shadow, glow) >
   .spot (turn, stretch, tilt) > a.go (link) > .look (fill, border, shape; the typed CSS goes here) > .words, img, canvas or iframe. */

import { drawStroke } from "./ink.js?v=6";
import { MOVES, moveCSS, tuneCSS, fadeCSS, shapePoints, softMask, rim, scoped, KEYFRAMES, groundCSS, fontFaces, usual } from "./looks.js?v=6";

// Only simple formatting and safe links get through, whatever was typed or pasted.
const FINE = new Set(["B", "STRONG", "I", "EM", "U", "S", "BR", "A", "P", "UL", "OL", "LI", "H1", "H2", "H3", "H4", "BLOCKQUOTE", "CODE"]);
export const safeLink = url => /^(https?:\/\/|mailto:)\S+$/i.test(url) || /^[a-z0-9-]+\.html(#[\w-]*)?$/i.test(url);
export function clean(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const el of [...doc.body.querySelectorAll("*")].reverse()) {
    if (!FINE.has(el.tagName)) { /^(SCRIPT|STYLE)$/.test(el.tagName) ? el.remove() : el.replaceWith(...el.childNodes); continue; }
    const href = el.getAttribute("href"); for (const a of [...el.attributes]) el.removeAttribute(a.name);
    if (el.tagName === "A") safeLink(href || "") ? el.setAttribute("href", href) : el.replaceWith(...el.childNodes);
  }
  return doc.body.innerHTML;
}

export const wordsIn = el => el.querySelector(".words");
export const lookIn = el => el.querySelector(".look");     // what the fill, border and typed CSS apply to
export const canvasIn = el => el.querySelector("canvas");
export const pictureIn = el => el.querySelector(".look > img");

const tag = (name, ...classes) => { const e = document.createElement(name); e.classList.add(...classes); return e; };
const px = v => Math.round(v * 1000) / 1000 + "px";
const TYPES = { button: "button", banner: "construction" };
const heading = it => /^h[12]$/.test(it.as) && it.as;
const scrolls = it => (it.fx || []).find(f => f.do === "scroll");
export const wraps = it => (it.fx || []).filter(f => moveCSS(it, f)?.on === "wrap");   // movements that get their own wrapper

/* ---------- making one ---------- */
// What a layer is made of. When this changes, it has to be made again.
const recipe = it => JSON.stringify([it.kind, it.as, it.link, it.src, it.alt, it.url, it.code, wraps(it).length, (it.fx || []).find(f => f.do === "swap")?.src]);

function inside(it, how) {
  const look = it.kind === "line" ? tag("hr", "look") : tag("div", "look");
  if (it.kind === "text") { look.classList.add(heading(it) || "plain"); look.append(tag(heading(it) || "div", "words")); }
  if (it.kind === "box") { look.classList.add(TYPES[it.as] || "slab"); look.append(tag("div", "words")); }
  if (it.kind === "image") {
    const img = tag("img"); img.alt = it.alt || ""; img.src = it.src; img.draggable = false; look.append(img);
    const other = (it.fx || []).find(f => f.do === "swap" && f.src); if (other) { const b = tag("img", "swap"); b.alt = ""; b.src = other.src; b.draggable = false; look.append(b); }
  }
  if (it.kind === "drawing") look.append(tag("canvas"));
  if (it.kind === "embed") look.append(frameFor(it, how));
  let top = look; const wrap = (name, ...classes) => { const e = tag(name, ...classes); e.append(top); return top = e; };
  if (it.link && safeLink(it.link) && it.kind !== "embed") wrap("a", "go").href = it.link;
  wrap("div", "spot"); wrap("div", "tone"); wraps(it).forEach((f, i) => wrap("div", "fx", "m" + i, "fx-" + f.do));
  return top;
}

// Videos and players sit in a frame from their own website. Pasted code gets a sealed frame, so it can't touch the rest of the site.
function frameFor(it, { sealed } = {}) {
  const f = tag("iframe"); f.loading = "lazy"; f.title = it.alt || "embed"; f.allowFullscreen = true;
  f.referrerPolicy = "strict-origin-when-cross-origin";   // YouTube refuses to play without this
  if (it.url) { if (!/^https:\/\//i.test(it.url)) return f; f.allow = "autoplay; encrypted-media; picture-in-picture; clipboard-write"; if (!TRUSTED.test(it.url)) f.sandbox = "allow-scripts allow-popups allow-forms allow-same-origin"; f.src = it.url; }
  else if (sealed) sealed(f, it);
  else { f.sandbox = "allow-scripts allow-popups allow-forms"; f.srcdoc = sealedPage(it.code); }
  return f;
}
export const sealedPage = code => `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:auto}</style>${code || ""}`;
export const TRUSTED = /^https:\/\/(www\.youtube-nocookie\.com|player\.vimeo\.com|w\.soundcloud\.com|open\.spotify\.com|bandcamp\.com|www\.bandcamp\.com|embed\.music\.apple\.com)\//;

export function build(it, how) { const el = tag("div", "piece"); draw(el, it, how); return el; }

/* ---------- how it looks, as CSS ---------- */
const FLEX = { top: "flex-start", middle: "center", bottom: "flex-end" };
const has = b => b && b.line !== "none" && b.w > 0;
export const framedOutside = it => ["image", "drawing", "embed"].includes(it.kind);   // its border goes around the picture, not over it
// How far a layer reaches from its own middle once it's stretched and turned.
export function extent(it, w = it.w, h = it.h) {
  const W = w * Math.abs(it.sx) / 2, H = h * Math.abs(it.sy) / 2, a = it.rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return { x: W * c + H * s, y: W * s + H * c };
}
const turned = (it, quiet) => { const s = !quiet && it.style?.tilt; return `rotate(${it.rot}deg) scale(${it.sx}, ${it.sy})` + (s && (s.x || s.y) ? ` perspective(${Math.round(Math.max(300, 1.6 * Math.max(it.w, it.h)))}px) rotateX(${s.x || 0}deg) rotateY(${s.y || 0}deg)` : ""); };

// Everything the menus set, sorted by which part of the layer it goes on. quiet: while its words are being typed, without blur, tilt and movement.
export function settings(it, quiet) {
  const s = it.style || {}, b = s.border, piece = {}, tone = [], look = {}, words = {}, links = {}, picture = {}, extra = [], rims = [], lens = s.lens && it.kind === "box", glass = lens && s.shape === "circle", shape = !quiet && !glass && shapePoints(s.shape);   // a round lens can have an ordinary border, like a magnifying glass
  // the words
  Object.assign(look, s.font && { "font-family": s.font }, s.size && { "font-size": px(s.size) }, s.color && { color: s.color }, s.bold !== undefined && { "font-weight": s.bold ? "bold" : "normal" }, s.italic !== undefined && { "font-style": s.italic ? "italic" : "normal" },
    s.align && { "text-align": s.align }, s.space !== undefined && { "letter-spacing": px(s.space) }, s.lines && { "line-height": s.lines });
  if (s.under !== undefined) { words["text-decoration-line"] = s.under ? "underline" : "none"; if (!s.under) links["text-decoration-line"] = "none"; }
  const outline = s.stroke?.w > 0 && s.stroke;
  if (s.inkFade) {
    const c = s.inkFade.stops[0][0].slice(0, 7); links["text-decoration-color"] = c;   // the line under a link can't have a gradient, so it gets the first color
    Object.assign(words, { background: fadeCSS(s.inkFade), "background-clip": "text", "-webkit-background-clip": "text", color: "transparent", "caret-color": c, "text-decoration-color": c });
    if (outline) { extra.push({ id: "ink", size: outline.w, color: outline.color, on: "words" }); words.filter = "url(#ink-ID)"; }
  } else if (outline) Object.assign(look, { "-webkit-text-stroke": `${px(outline.w * 2)} ${outline.color}`, "paint-order": "stroke fill", "stroke-linejoin": "round" });
  // the sheet they're on
  if (s.fade || s.fill) look.background = s.fade ? fadeCSS(s.fade) : s.fill; else if (lens) look.background = "transparent";
  if (s.pad !== undefined && (it.kind === "text" || it.kind === "box")) look.padding = px(s.pad);
  if (s.valign) look["justify-content"] = FLEX[s.valign];
  if (glass) look["border-radius"] = "50%"; else if (s.round && !shape) look["border-radius"] = px(s.round);
  const edge = b && (has(b) ? `${b.w}px ${b.line} ${b.color}` : "0");
  if (shape) { if (it.kind === "box") look.border = "0"; if (has(b)) rims.push({ size: b.w, color: b.color }); }   // a border around a cut-out shape follows the shape
  else if (edge) look[it.kind === "line" ? "border-top" : framedOutside(it) ? "outline" : "border"] = edge;
  if (shape && !s.soft) look["clip-path"] = `polygon(${shapePoints(s.shape).map(([x, y]) => `${x}% ${y}%`).join(", ")})`;
  if (s.soft && !quiet) { const m = softMask({ shape: s.shape, soft: s.soft, w: it.w, h: it.h, round: s.round }); Object.assign(look, { "mask": `${m} 0 0 / 100% 100% no-repeat`, "-webkit-mask": `${m} 0 0 / 100% 100% no-repeat` }); }
  // the whole layer
  const shadow = s.shadow, tune = [tuneCSS(s.tune), s.blur && !quiet ? `blur(${px(s.blur)})` : ""].filter(Boolean).join(" ");
  if (s.glow?.size && s.glow.hard) rims.push(s.glow);
  if (lens) {   // anything but see-through on the outside would cut the lens off from what's under it
    const through = [tuneCSS(s.lens), s.lens.blur ? `blur(${px(s.lens.blur)})` : ""].filter(Boolean).join(" ") || "none";
    Object.assign(look, { "backdrop-filter": through, "-webkit-backdrop-filter": through }); if (it.opacity !== undefined) look.opacity = it.opacity;
    if (shadow) look["box-shadow"] = `${px(shadow.d)} ${px(shadow.d)} ${px(shadow.blur)} ${shadow.color}`;
  } else {
    if (tune) tone.push(tune);
    rims.forEach((r, i) => { extra.push({ id: "rim" + i, ...r, on: "tone" }); tone.push(`url(#rim${i}-ID)`); });
    if (s.glow?.size && !s.glow.hard) tone.push(`drop-shadow(0 0 ${px(s.glow.size / 2)} ${s.glow.color})`, `drop-shadow(0 0 ${px(s.glow.size)} ${s.glow.color})`);
    if (shadow) tone.push(`drop-shadow(${px(shadow.d)} ${px(shadow.d)} ${px(shadow.blur)} ${shadow.color})`);   // follows the shape, so letters and cut-out pictures get their own shadow
    if (it.opacity !== undefined) piece.opacity = it.opacity;
    if (s.blend) piece["mix-blend-mode"] = s.blend;
  }
  // its size
  if (it.kind === "text") { const w = it.wrap || (scrolls(it) && !quiet && it.w); if (w) look.width = px(w); if (!quiet && scrolls(it)?.way === "up") look.height = px(it.h); }
  if (it.kind === "box" && !it.auto) { look.width = px(it.w); look["min-height"] = px(it.h); if (scrolls(it) && !quiet) look.height = px(it.h); }   // too many words make it taller
  if (it.kind === "line") look.width = px(it.w);
  if (["image", "drawing", "embed"].includes(it.kind)) { look.width = px(it.w); look.height = px(it.h); }
  if (it.kind === "image") { const c = it.crop; Object.assign(picture, c ? { width: px(c.w), height: px(c.h), left: px(-c.x), top: px(-c.y) } : { width: px(it.w), height: px(it.h) }); }
  return { piece, tone: tone.length ? { filter: tone.join(" ") } : {}, look, words, links, picture, extra };
}
const rule = (sel, css) => { const t = Object.entries(css).map(([k, v]) => `${k}: ${v};`).join(" "); return t ? `${sel} { ${t} }\n` : ""; };

// The CSS for one layer. hover: how to say "the mouse is on it", which the editor changes so it can show that itself.
function sheet(it, sel, quiet, hover = ":hover") {
  const set = settings(it, quiet), parts = { piece: "", tone: " .tone", look: " .look", words: " .words", links: " .words a", picture: " .look > img" }, id = it.id;
  let css = Object.entries(parts).map(([k, s]) => rule(sel + s, set[k])).join("").replaceAll("-ID)", `-${id})`);
  if (!quiet) {
    let i = 0;
    for (const f of it.fx || []) {
      const m = moveCSS(it, f), on = sel + (f.on === "hover" || MOVES[f.do]?.only ? hover : "");
      if (f.do === "swap") css += rule(`${sel}${hover} .look > img`, { opacity: 0 }) + rule(`${sel}${hover} .look > img.swap`, { opacity: 1 });
      if (!m) continue;
      const where = m.on === "wrap" ? " .m" + i++ : m.on === "words" ? " .words" : " .look";
      if (m.run) css += rule(on + where, { animation: m.run, ...m.vars }); else css += rule(sel + where, m.css) + rule(on + where, m.hover);
    }
  }
  const own = it.css && scoped(it.css, sel + " .look", id);
  if (own?.css) css += hover === ":hover" ? own.css : own.css.replaceAll(":hover", `:is(:hover, .on *)`);
  return { css, extra: set.extra };
}

/* ---------- putting it on the page ---------- */
let keysAreIn = false;
function putKeys() { if (keysAreIn) return; keysAreIn = true; const s = document.createElement("style"); s.textContent = KEYFRAMES; document.head.append(s); }

/* Makes el show what it says, changing only what's different.
   how: { zoom: how big a page unit is on screen, wide: how wide the page is on screen, quiet, hover, sealed } */
export function draw(el, it, how = {}) {
  putKeys();
  const r = recipe(it);
  if (el.recipe !== r) {
    el.recipe = r; el.words = null; el.rims = ""; el.turned = "";
    el.replaceChildren(document.createElement("style"), inside(it, how));
    el.className = `piece is-${it.kind} p${it.id}`;
  }
  const words = wordsIn(el), html = it.html || "";
  if (words && el.words !== html && !words.isContentEditable) { words.innerHTML = clean(html); el.words = html; }
  const s = it.style || {}, set = (c, on) => el.classList.toggle(c, !!on);
  set("has-words", html); set("wraps", it.kind === "text" ? it.wrap : it.kind === "box" && !it.auto); set("tinted", s.color || s.inkFade); set("sideways", !how.quiet && scrolls(it) && scrolls(it).way !== "up"); set("upwards", !how.quiet && scrolls(it)?.way === "up"); set("reacts", (it.fx || []).some(f => f.on === "hover" || MOVES[f.do]?.only) || /:hover|cursor\s*:/.test(it.css || "")); set("quiet", how.quiet);
  const { css, extra } = sheet(it, `.piece.p${it.id}`, how.quiet, how.hover), style = el.firstChild;
  if (style.textContent !== css) style.textContent = css;
  const room = extra.length ? edges(it, el, extra) : ""; if (el.rims !== room) { el.rims = room; el.querySelector(":scope > svg")?.remove(); if (room) style.insertAdjacentHTML("afterend", room); }
  el.quiet = !!how.quiet; place(el, it, how.zoom);
  return el;
}
// Outlines that follow a shape need to know how much space to work in.
function edges(it, el, extra) {
  const w = it.w || 1, h = it.h || 1, e = extent(it), filters = extra.map(q => {
    const m = q.size * 2 + 4, a = q.on === "words" ? { x: -m, y: -m, w: w + 2 * m, h: h + 2 * m } : { x: Math.floor(w / 2 - e.x - m), y: Math.floor(h / 2 - e.y - m), w: Math.ceil(2 * (e.x + m)), h: Math.ceil(2 * (e.y + m)) };
    return rim(`${q.id}-${it.id}`, q.size, q.color, a, q.on === "words");
  });
  return `<svg width="0" height="0" style="position: absolute" aria-hidden="true">${filters.join("")}</svg>`;
}

// Only its place: quick enough to do while it's being dragged.
export function place(el, it, zoom = el.zoom || 1) {
  el.zoom = zoom;
  el.style.left = px(it.cx * zoom); el.style.top = px(it.cy * zoom);
  el.style.transform = "translate(-50%, -50%)" + (zoom === 1 ? "" : ` scale(${zoom})`);
  const spot = el.querySelector(".spot"), t = turned(it, el.quiet); if (el.turned !== t) { el.turned = t; spot.style.transform = t; }
}

// Movements that depend on how much room there is. wide: how wide the page is, in page units.
export function settle(el, it, wide) {
  const f = scrolls(it), fly = (it.fx || []).some(q => q.do === "fly");
  if (fly) { const out = wide / 2 + extent(it, el.offsetWidth, el.offsetHeight).x + 20, back = (it.fx.find(q => q.do === "fly").way || "right") === "left" ? -1 : 1; el.style.setProperty("--from", px(-out * back - it.cx)); el.style.setProperty("--to", px(out * back - it.cx)); }
  if (f && !el.quiet) {
    const look = lookIn(el), words = wordsIn(el), c = getComputedStyle(look), up = f.way === "up", room = up ? look.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom) : look.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight), long = up ? words.offsetHeight : words.offsetWidth;
    el.style.setProperty("--room", px(room)); el.style.setProperty("--secs", Math.max(.5, (room + long) / usual(f, "pace")).toFixed(2) + "s");
  }
}

// Draws a drawing onto its canvas, only when something changed. area is the part of the drawing to cover: all of it, unless the editor asks for more room.
export function paint(it, el, zoom, area = { x: it.ox, y: it.oy, w: it.w, h: it.h }) {
  const c = canvasIn(el), screen = Math.min(devicePixelRatio || 1, 2);   // sharper than that only fills up a phone's memory
  const sharp = Math.min(screen * zoom * Math.max(Math.abs(it.sx), Math.abs(it.sy)), 4096 / Math.max(area.w, area.h));
  Object.assign(c.style, { position: "absolute", left: area.x - it.ox + "px", top: area.y - it.oy + "px", width: area.w + "px", height: area.h + "px" });
  const key = [sharp, area.x, area.y, area.w, area.h].join();
  if (c.key === key && c.strokes === it.strokes) return;
  c.key = key; c.strokes = it.strokes;
  c.width = Math.ceil(area.w * sharp); c.height = Math.ceil(area.h * sharp);
  const ctx = c.getContext("2d");
  ctx.setTransform(sharp, 0, 0, sharp, -area.x * sharp, -area.y * sharp);
  for (const s of it.strokes) drawStroke(ctx, s);
}

/* ---------- the page around them ---------- */
// Shrinks everything together when there isn't enough room, so nothing falls off the sides. list: [{ it, el }]
export function fit(list, width) {
  const r = list.map(({ it, el }) => { const e = extent(it, el.offsetWidth, el.offsetHeight); return { side: Math.abs(it.cx) + e.x, down: it.cy + e.y }; });
  const side = Math.max(1, ...r.map(q => q.side)) + 12, down = Math.max(0, ...r.map(q => q.down));
  return { zoom: Math.min(1, width / 2 / side), down };
}

// The background, mouse pointer, fonts and typed CSS of a page. style is the <style> element that holds them.
export function dressPage(el, page, style, { k = 1, zoom = 1, art = s => s } = {}) {
  const g = page.ground, look = groundCSS(g, { k, zoom, art }), c = page.cursor, pointer = q => q?.src ? `url("${art(q.src)}") ${q.x || 0} ${q.y || 0}, ` : "";
  el.classList.toggle("still", !!g?.still);
  let css = fontFaces(page.fonts?.map(f => ({ ...f, src: art(f.src) }))) + "\n" + rule(".page", { background: look.background, ...(look.backgroundSize && { "background-size": look.backgroundSize }), ...(c?.src && { cursor: pointer(c) + "auto" }) });
  if (c?.src) css += rule(".page a", { cursor: pointer(c.link || c) + "pointer" });
  const own = page.css && scoped(page.css, ".page", "page"); if (own?.css) css += own.css;
  if (style.textContent !== css) style.textContent = css;
}
