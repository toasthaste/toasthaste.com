/* Makes and positions the layers of a page. The live site and the editor both use this, so they always match.

   A page (pages/<name>.json) is { items, ground, css, cursor, arrive, roam, fonts }: its layers from back to front, its background, the CSS typed for the whole page,
   its mouse pointer { src, x, y, link: another one for links, trail: what it leaves behind, see dust.js }, how it comes in after a click on another page (see turn.js), whether visitors can roam around on it (`roam`, see roam.js), and the font files it uses. The editor's own copy also has notes, groups, title, icon and about.
   Names the page's CSS can use for its layers: .text (.plain, .h1, .h2), .slab (a box), .button, .banner, .picture, .drawing, .line, .alive (a living picture), .hole, .eye, .embed, and .look for all of them. What a layer sets itself wins.

   A layer is:
     id        a number, different for each layer on a page
     cx, cy    its middle. cx is measured from the middle of the window, cy from the top.
     w, h      its natural size
     sx, sy    how much it's stretched (minus means flipped)
     rot       how far it's turned, in degrees
     opacity   0 to 1, left out when it's 1
     kind      text, box, line, image, drawing, embed, hole, living or eye
     html      the words in a text or box
     as        for text: h1 or h2, a heading. For a box: button or banner.
     link      where a click goes. "friends.html#12" is layer 12 on that page. For a hole: the page of this site that's in it
     view      for a hole: { zoom, x, y, secs }, what's to be seen of that page, and how long falling in takes. See hole.js
     gene      for a living picture: { n, speed, mouse }, the numbers it's drawn from, and how it moves. See gene.js
     eye       for a googly eye: { way, who, size, shape, ink, blinks, shiny }, what its pupil does and looks like. See eyes.js
     wrap      for text: how wide it gets before going to the next line. Without it, lines only break where Enter was pressed.
     auto      for a box: it's as big as its words, until someone resizes it
     src, alt  for an image: its file, and words for people who can't see it
     crop      for an image: { x, y, w, h }, how much is cut off on the left and top, and the size of the whole picture. w and h are what's left.
     strokes, ox, oy   for a drawing: see ink.js. ox, oy is where its top left corner is on the drawing's own paper.
     url, code for an embed: the address of a player, or pasted widget code
     fx        movements, and what changes when something sets it off: see moves.js
     shows     when it's there, if it isn't always: { odds, from, to, dates, roll }. odds: on how many visits out of 100. from, to: hours on the visitor's clock, like 21 and 6.5. dates: two days of any year, as month and day in one number, like 1025
               and 1101. roll: layers with the same number here come and go together
     css       CSS typed for this layer. In it, & is the layer's .look, .words its words, img its picture. A rule that's switched off is a comment that starts with "off:", and Publish leaves those out
     style     only what's different from usual.
               words:      font, size, color, bold, italic, under (a line under them; links have one unless it's false), align, space (between letters), lines (between lines), stroke { w, color }, inkFade (a gradient)
               everything: fill, fade (a gradient), border { w, line, color }, round (corners), pad (space inside), valign, shape, soft (edges),
                           shadow { d, blur, color }, glow { size, color, hard }, tune { bright, contrast, sat, hue, gray, sepia, invert }, blur,
                           tilt { x, y }, blend, lens { like tune, and blur }: what's under it is seen through it,
                           deep (for a hole: the shade inside, 0 to 100)

   On screen, from the outside in: .piece (place, see-through, mixing) > one .fx for each movement, the last one outermost > .tone (color settings, shadow, glow) >
   .spot (turn, stretch, tilt) > a.go (link) > .look (fill, border, shape; the typed CSS goes here) > .words, img, canvas, iframe, .view or .pupil. */

import { drawStroke } from "./ink.js?v=8";
import { strip, tuneCSS, fadeCSS, shapePoints, softMask, pit, rim, scoped, feeling, groundCSS, geneCSS, fontFaces } from "./looks.js?v=8";
import { wraps, byThrown, moveSheet, splits, splitsHere, eachOf, reacting, grabby, gooRoom, when, usual, wayOf, toward } from "./moves.js?v=8";

// Only simple formatting and safe links get through, whatever was typed or pasted.
const FINE = new Set(["B", "STRONG", "I", "EM", "U", "S", "BR", "A", "P", "UL", "OL", "LI", "H1", "H2", "H3", "H4", "BLOCKQUOTE", "CODE"]);
export const safeLink = url => /^(https?:\/\/|mailto:)\S+$/i.test(url) || /^[a-z0-9-]+(\.html(#[\w-]*)?|\/)$/i.test(url);   // another website, an address to write to, a page of this one, or a folder with a page of its own in it (claude/)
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

/* ---------- layers that are only there sometimes ---------- */
const HERE = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);   // on Remi's computer
let dice, then = null;   // thrown once for each visit, and that's a browser tab. On Remi's computer it's thrown every time a page loads
// A number for this visit and this page, to go with showsUp.
export function luck(page) {
  if (dice === undefined) { dice = Math.random(); if (!HERE) try { dice = +(sessionStorage.luck ||= dice); } catch { /* this browser doesn't keep anything */ } }
  let h = Math.floor(dice * 4294967296); for (const c of page) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h;
}
/* "Try it then" in the editor opens the page with ?then= and a layer's number, as if that one's time had come. Only on Remi's computer. Gives back which moment that is, or nothing. */
export function pretend(items) {
  const id = HERE && +new URLSearchParams(location.search).get("then"), s = id && items.find(i => i.id === id)?.shows; if (!s) return null; const at = new Date();
  if (s.dates) at.setMonth(Math.floor(s.dates[0] / 100) - 1, s.dates[0] % 100); if (s.from !== undefined) { const m = Math.round((s.from + (s.to - s.from + 24) % 24 / 2) % 24 * 60); at.setHours(Math.floor(m / 60), m % 60); } then = { id, at, roll: s.roll ?? id }; return at;
}
export function showsUp({ id, shows: s }, luck = 0, now = then?.at || new Date()) {
  if (!s || id === then?.id) return true; const within = (a, b, v) => a <= b ? v >= a && v <= b : v >= a || v <= b;   // over midnight and New Year too
  if (s.odds < 100 && then?.roll !== (s.roll ?? id)) { let h = luck ^ Math.imul((s.roll ?? id) + 1, 2654435761); h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); if (((h ^ h >>> 16) >>> 0) / 4294967296 * 100 >= s.odds) return false; }
  if (s.from !== undefined && s.from !== s.to && !within(s.from, s.to - 1e-6, now.getHours() + now.getMinutes() / 60)) return false;
  return !s.dates || within(...s.dates, (now.getMonth() + 1) * 100 + now.getDate());
}

const tag = (name, ...classes) => { const e = document.createElement(name); e.classList.add(...classes); return e; };
const px = v => Math.round(v * 1000) / 1000 + "px";
const TYPES = { button: ["button"], banner: ["construction", "banner"] }, CALLED = { text: "text", line: "line", image: "picture", drawing: "drawing", embed: "embed", hole: "hole", living: "alive", eye: "eye" };   // names to hold on to in the CSS for the whole page, like .picture { ... }
const heading = it => /^h[12]$/.test(it.as) && it.as;
const scrolls = it => (it.kind === "text" || it.kind === "box") && (it.fx || []).find(f => f.do === "scroll"), upward = f => ["up", "down"].includes(wayOf(f));

/* ---------- making one ---------- */
// What a layer is made of. When this changes, it has to be made again.
const recipe = it => JSON.stringify([it.kind, it.as, it.link, it.src, it.alt, it.url, it.code, wraps(it).map(([f, n]) => f.do + n), (it.fx || []).find(f => f.do === "swap")?.src]);

function inside(it, how) {
  const look = it.kind === "line" ? tag("hr", "look") : tag("div", "look"); if (CALLED[it.kind]) look.classList.add(CALLED[it.kind]);
  if (it.kind === "text") { look.classList.add(heading(it) || "plain"); look.append(tag(heading(it) || "div", "words")); }
  if (it.kind === "box") { look.classList.add(...TYPES[it.as] || ["slab"]); look.append(tag("div", "words")); }
  if (it.kind === "image") {
    const img = tag("img"); img.alt = it.alt || ""; img.src = it.src; img.draggable = false; look.append(img);
    const other = (it.fx || []).find(f => f.do === "swap" && f.src); if (other) { const b = tag("img", "swap"); b.alt = ""; b.src = other.src; b.draggable = false; look.append(b); }
  }
  if (it.kind === "drawing") look.append(tag("canvas"));
  if (it.kind === "embed") look.append(how?.deep ? tag("div", "gray") : frameFor(it, how));
  if (it.kind === "hole") { const view = tag("div", "view"); look.append(view); import("./hole.js?v=8").then(m => m.dig(view, how)); }
  if (it.kind === "living") { const c = tag("canvas", "living"); if (it.alt) { c.setAttribute("role", "img"); c.setAttribute("aria-label", it.alt); } else c.setAttribute("aria-hidden", "true"); look.append(c); }
  if (it.kind === "eye") look.append(tag("div", "pupil"));
  let top = look; const wrap = (name, ...classes) => { const e = tag(name, ...classes); e.append(top); return top = e; };
  if (it.link && safeLink(it.link) && it.kind !== "embed") { const a = wrap("a", "go"); a.href = it.link; if (it.kind === "hole") a.setAttribute("aria-label", it.alt || it.link.replace(/\.html.*$/, "").replace(/^index$/, "home")); }
  wrap("div", "spot"); wrap("div", "tone"); wraps(it).forEach(([f, n]) => wrap("div", "fx", "m" + n, "fx-" + f.do));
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

// For movements that go letter by letter or word by word: a wrapper around each of them for every such movement, just like the ones around a whole layer.
const letters = text => globalThis.Intl?.Segmenter ? [...new Intl.Segmenter().segment(text)].map(q => q.segment) : [...text];
function cutUp(words, fx) {
  const by = kind => fx.map((f, n) => [f, n]).filter(([f]) => splits(f) && eachOf(f) === kind).sort(byThrown).map(([, n]) => n), forLetters = by("letter"), forWords = by("word"); let w = 0, l = 0;
  const around = (inner, list) => list.reduce((e, n) => { const s = tag("span", "each", "m" + n); s.append(e); return s; }, inner), all = document.createTreeWalker(words, NodeFilter.SHOW_TEXT), nodes = []; while (all.nextNode()) nodes.push(all.currentNode);
  for (const node of nodes) node.replaceWith(...node.data.split(/(\s+)/).filter(Boolean).map(bit => {
    if (/^\s/.test(bit)) return bit; const word = tag("span", "word"); word.style.setProperty("--w", w++);
    word.append(...(forLetters.length ? letters(bit).map(c => { const e = around(c, forLetters); e.style.setProperty("--l", l++); return e; }) : [bit])); if (!forWords.length) return word; const e = around(word, forWords); e.style.setProperty("--w", w - 1); return e;
  }));
}

/* ---------- how it looks, as CSS ---------- */
const WORDS = ["font-family", "font-size", "color", "font-weight", "font-style", "text-align", "letter-spacing", "line-height"];
const FLEX = { top: "flex-start", middle: "center", bottom: "flex-end" };
const has = b => b && b.line !== "none" && b.w > 0;
export const framedOutside = it => ["image", "drawing", "embed", "hole", "living"].includes(it.kind);   // its border goes around the picture, not over it
// How far a layer reaches from its own middle once it's stretched and turned.
export function extent(it, w = it.w, h = it.h) {
  const W = w * Math.abs(it.sx) / 2, H = h * Math.abs(it.sy) / 2, a = it.rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return { x: W * c + H * s, y: W * s + H * c };
}
// How big an eye's pupil is, in the eye's own units.
export function pupilOf(it) { const { size = 50, shape } = it.eye || {}, d = Math.min(it.w, it.h) * size / 100, [kx, ky] = { cat: [.34, 1.3], goat: [1.3, .34] }[shape] || [1, 1]; return { w: d * kx, h: d * ky }; }
// Like a plastic dome. The light always comes from above, however the eye is turned.
function shine({ rot, sx, sy }) {
  const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), at = (x, y) => `at ${Math.round(50 + (x * c + y * s) * Math.sign(sx))}% ${Math.round(50 + (y * c - x * s) * Math.sign(sy))}%`, spot = (w, h) => `ellipse ${Math.round(Math.hypot(w * c, h * s))}% ${Math.round(Math.hypot(w * s, h * c))}%`;
  return `radial-gradient(${spot(21, 13)} ${at(-16, -29)}, #fff 45%, #fff0 100%), radial-gradient(${spot(9, 7)} ${at(7, -37)}, #ffffffd9 40%, #fff0 100%), radial-gradient(circle ${at(-4, -16)}, #0a102008 25%, #0a10201f 58%, #0a102057 100%)`;
}
const turned = (it, quiet) => { const s = !quiet && it.style?.tilt; return `rotate(${it.rot}deg) scale(${it.sx}, ${it.sy})` + (s && (s.x || s.y) ? ` perspective(${Math.round(Math.max(300, 1.6 * Math.max(it.w, it.h)))}px) rotateX(${s.x || 0}deg) rotateY(${s.y || 0}deg)` : ""); };

// Everything the menus set, sorted by which part of the layer it goes on. quiet: while its words are being typed, without blur, tilt and movement.
export function settings(it, quiet) {
  const s = it.style || {}, b = s.border, piece = {}, tone = [], look = {}, words = {}, links = {}, picture = {}, extra = [], rims = [], hole = it.kind === "hole", eye = it.kind === "eye", pupil = {}, lens = s.lens && it.kind === "box", glass = (lens || hole || eye) && s.shape === "circle", shape = !quiet && !glass && shapePoints(s.shape), deep = hole ? { content: '""', ...pit({ shape: s.shape, w: it.w, h: it.h, k: s.deep ?? 60 }) } : eye && it.eye?.shiny ? { content: '""', background: shine(it) } : {};   // a round lens or hole can have an ordinary border, like a magnifying glass. That's a lot less work than one that follows a shape
  // the words
  Object.assign(look, s.font && { "font-family": s.font }, s.size && { "font-size": px(s.size) }, s.color && { color: s.color }, s.bold !== undefined && { "font-weight": s.bold ? "bold" : "normal" }, s.italic !== undefined && { "font-style": s.italic ? "italic" : "normal" },
    s.align && { "text-align": s.align }, s.space !== undefined && { "letter-spacing": px(s.space) }, s.lines && { "line-height": s.lines });
  if (s.under !== undefined) { words["text-decoration-line"] = s.under ? "underline" : "none"; if (!s.under) links["text-decoration-line"] = "none"; }
  for (const k of WORDS) if (look[k] !== undefined) words[k] = "inherit";   // so the layer's own win when the page's CSS says something about all words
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
  if (shape) { if (it.kind === "box" || eye) look.border = "0"; if (eye) look["border-radius"] = 0; if (has(b) || eye && !b) rims.push({ size: b?.w ?? 3, color: b?.color || "#1b1b22" }); }   // a border around a cut-out shape follows the shape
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
    if (shadow && hole && !shape && !s.soft) look["box-shadow"] = `${px(shadow.d)} ${px(shadow.d)} ${px(shadow.blur)} ${px(has(b) ? b.w : 0)} ${shadow.color}`;   // something's always moving in there, and this kind doesn't have to look at it again every time
    else if (shadow) tone.push(`drop-shadow(${px(shadow.d)} ${px(shadow.d)} ${px(shadow.blur)} ${shadow.color})`);   // follows the shape, so letters and cut-out pictures get their own shadow
    if (it.opacity !== undefined) piece.opacity = it.opacity;
    if (s.blend) piece["mix-blend-mode"] = s.blend;
  }
  // its size
  if (it.kind === "text") { const w = it.wrap || (scrolls(it) && !quiet && it.w); if (w) look.width = px(w); if (!quiet && scrolls(it) && upward(scrolls(it))) look.height = px(it.h); }
  if (it.kind === "box" && !it.auto) { look.width = px(it.w); look["min-height"] = px(it.h); if (scrolls(it) && !quiet) look.height = px(it.h); }   // too many words make it taller
  if (it.kind === "line") look.width = px(it.w);
  if (eye) {
    const { w, h } = pupilOf(it), e = it.eye || {}, cut = shapePoints(e.shape); Object.assign(look, { width: px(it.w), height: px(it.h) });
    Object.assign(pupil, { width: px(w), height: px(h), margin: `${px(-h / 2)} 0 0 ${px(-w / 2)}` }, e.ink && { background: e.ink }, cut && { "border-radius": "0", "clip-path": `polygon(${cut.map(([x, y]) => `${x}% ${y}%`).join(", ")})` });
  }
  if (framedOutside(it)) { look.width = px(it.w); look.height = px(it.h); }
  if (it.kind === "image") { const c = it.crop; Object.assign(picture, c ? { width: px(c.w), height: px(c.h), left: px(-c.x), top: px(-c.y) } : { width: px(it.w), height: px(it.h) }); }
  const flat = it.kind === "living" ? { background: geneCSS(it.gene?.n) } : {};   // for when it can't be drawn
  return { piece, tone: tone.length ? { filter: tone.join(" ") } : {}, look, words, links, picture, pupil, deep, flat, extra };
}
const rule = (sel, css) => { const t = Object.entries(css).map(([k, v]) => `${k}: ${v};`).join(" "); return t ? `${sel} { ${t} }\n` : ""; };

// The CSS for one layer. edit: it's in the editor, which shows by itself what happens when the mouse is on a layer.
function sheet(it, sel, quiet, edit) {
  const set = settings(it, quiet), parts = { piece: "", tone: " .tone", look: " .look", words: " .words", links: " .words a", picture: " .look > img", pupil: " .pupil", deep: " .look::after", flat: " .living.flat" }, id = it.id;
  let css = Object.entries(parts).map(([k, s]) => rule(sel + s, set[k])).join("").replaceAll("-ID)", `-${id})`);
  if (!quiet) (it.fx || []).forEach((f, n) => { css += moveSheet(it, f, n, sel, edit); });
  const own = it.css && scoped(it.css, sel + " .look", id);
  if (own?.css) css += edit ? own.css.replaceAll(":hover", `:is(:hover, .on *)`) : own.css;
  return { css, extra: set.extra };
}

/* ---------- putting it on the page ---------- */
let calmIsIn = false;
export const STILL = "@media (prefers-reduced-motion: reduce) { .page .piece, .page .piece * { animation: none !important; transition-duration: 0s !important; } }";   // for people whose computer is set to show less movement
function calmDown() { if (calmIsIn) return; calmIsIn = true; const s = document.createElement("style"); s.textContent = STILL; document.head.append(s); }

/* Makes el show what it says, changing only what's different.
   how: { zoom: how big a page unit is on screen, quiet, edit, sealed } */
export function draw(el, it, how = {}) {
  calmDown();
  const r = recipe(it);
  if (el.recipe !== r) {
    el.recipe = r; el.words = null; el.rims = ""; el.turned = "";
    el.replaceChildren(document.createElement("style"), inside(it, how));
    el.className = `piece is-${it.kind} p${it.id}`;
  }
  const words = wordsIn(el), html = it.html || "", cuts = how.quiet || !words ? [] : (it.fx || []).map((f, n) => splitsHere(it, f) ? eachOf(f) + n : "").filter(Boolean), key = html + (cuts.length ? "|" + cuts : "");
  if (words && el.words !== key && !words.isContentEditable) { words.innerHTML = clean(html); if (cuts.length) cutUp(words, it.fx); el.words = key; }
  const s = it.style || {}, set = (c, on) => el.classList.toggle(c, !!on);
  set("has-words", html); set("wraps", it.kind === "text" ? it.wrap : it.kind === "box" && !it.auto); set("tinted", s.color || s.inkFade); set("sideways", !how.quiet && scrolls(it) && !upward(scrolls(it))); set("upwards", !how.quiet && scrolls(it) && upward(scrolls(it))); set("quiet", how.quiet); set("faint", (it.opacity ?? 1) < .3);
  const own = (it.fx || []).filter(f => f.from === undefined), pack = (it.fx || []).some(f => f.do === "crowd"), loose = !pack && (it.fx || []).some(f => f.do === "loose"), grabs = !pack && own.some(grabby); set("grabs", grabs); set("reacts", own.some(reacting) || grabs || loose || /:hover|:active|cursor\s*:/.test(strip(it.css || ""))); set("clicks", own.some(f => ["click", "toggle", "press"].includes(when(f))));
  set("loose", loose);   // someone can grab it, see toss.js. A crowd can't be
  const { css, extra } = sheet(it, `.piece.p${it.id}`, how.quiet, how.edit), style = el.firstChild;
  if (style.textContent !== css) style.textContent = css;
  const room = extra.length ? edges(it, el, extra) : ""; if (el.rims !== room) { el.rims = room; el.querySelector(":scope > svg")?.remove(); if (room) style.insertAdjacentHTML("afterend", room); }
  el.quiet = !!how.quiet; place(el, it, how.zoom);
  if (it.kind === "hole") { const v = el.querySelector(".view"); v.it = it; v.hole?.lay(); }
  if (it.kind === "living") { const c = canvasIn(el); c.it = it; c.grown ? c.grown.wake() : import("./gene.js?v=8").then(m => c.grown || m.grow(c, () => c.it.gene)); }
  return el;
}
// Outlines that follow a shape need to know how much space to work in.
function edges(it, el, extra) {
  const w = it.w || 1, h = it.h || 1, e = extent(it), goo = gooRoom(it) * 1.5; e.x += goo; e.y += goo; const filters = extra.map(q => {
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

// Movements that depend on how much room there is. wide, tall: how big the page is, in page units.
export function settle(el, it, wide, tall, [l, r, u, d] = [-wide / 2, wide / 2, 0, tall]) {   // or its edges: left, right, top, bottom
  (it.fx || []).forEach((q, n) => {
    if (q.do !== "fly") return; const [x, y] = toward(usual(q, "dir")), e = extent(it, el.offsetWidth, el.offsetHeight);
    const out = (dx, dy) => Math.max(1, Math.min(dx ? ((dx > 0 ? r + e.x + 20 : l - e.x - 20) - it.cx) / dx : Infinity, dy ? ((dy > 0 ? d + e.y + 20 : u - e.y - 20) - it.cy) / dy : Infinity)), to = out(x, y), from = out(-x, -y);   // how far it is from its place until it's out of sight
    el.style.setProperty("--from" + n, `${px(-x * from)} ${px(-y * from)}`); el.style.setProperty("--to" + n, `${px(x * to)} ${px(y * to)}`); el.style.setProperty("--begin" + n, (from / (from + to)).toFixed(4));
  });
  const f = scrolls(it);
  if (f && !el.quiet) {
    const look = lookIn(el), words = wordsIn(el), c = getComputedStyle(look), up = upward(f), room = up ? look.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom) : look.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight), long = up ? words.offsetHeight : words.offsetWidth;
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

// What's in the window first on a page people can roam around on: how big a page unit is, and the spot in the middle.
// left, top: where 0, 0 is then, in whole pixels of the screen.
export function startOf({ from: { x = 0, y = 400, w = 1400, h = 800 } = {} }, W, H) { const k = Math.min(W / w, H / h), d = devicePixelRatio || 1; return { k, x, y, left: Math.round((W / 2 - x * k) * d) / d, top: Math.round((H / 2 - y * k) * d) / d }; }
// The edges of such a page: everything that's on it, and what's in the window first. [left, right, top, bottom]
export function edgesOf(list, roam, W, H) {
  const { x, y, k } = startOf(roam, W, H); let e = [x - W / k / 2, x + W / k / 2, y - H / k / 2, y + H / k / 2];
  for (const { it, el } of list) { const q = extent(it, el.offsetWidth, el.offsetHeight); e = [Math.min(e[0], it.cx - q.x), Math.max(e[1], it.cx + q.x), Math.min(e[2], it.cy - q.y), Math.max(e[3], it.cy + q.y)]; } return e;
}

// The part of a drawing that's near a spot on the page, as an area for paint(). Nothing if it isn't that big on screen, and null if it's somewhere else. zoom: how big a page unit is, X and Y: how far around that spot
const TRAVELS = ["crowd", "burst", "fly", "path", "circle", "follow", "shy", "loose"];   // they can bring it into sight, or copies of it, while its place isn't: always all of it
export function partOf(it, zoom, x, y, X, Y) {
  const has = k => it.fx?.some(f => f.do === k); if (TRAVELS.some(has)) return undefined; const e = extent(it); if (Math.abs(it.cx - x) > e.x + X || Math.abs(it.cy - y) > e.y + Y) return has("stick") ? undefined : null; if (it.rot || Math.max(it.w * Math.abs(it.sx), it.h * Math.abs(it.sy)) * zoom < 2200) return undefined;
  const [a, b, w] = [(x - X - it.cx) / it.sx, (x + X - it.cx) / it.sx, it.w / 2], [c, d, h] = [(y - Y - it.cy) / it.sy, (y + Y - it.cy) / it.sy, it.h / 2], l = Math.max(-w, Math.min(a, b)), r = Math.min(w, Math.max(a, b)), t = Math.max(-h, Math.min(c, d)), u = Math.min(h, Math.max(c, d));
  return r > l && u > t ? { x: it.ox + w + l, y: it.oy + h + t, w: r - l, h: u - t } : null;
}

// The background, mouse pointer, fonts and typed CSS of a page. style is the <style> element that holds them.
export function dressPage(el, page, style, { k = 1, zoom = 1, art = s => s, lamp = true, edit = false } = {}) {
  const g = page.ground, look = groundCSS(g, { k, zoom, art, roam: !!page.roam && !g?.still }), c = page.cursor, pointer = q => q?.src ? `url("${art(q.src)}") ${q.x || 0} ${q.y || 0}, ` : "";
  el.classList.toggle("still", !!g?.still); const dark = lamp && g?.lamp?.size > 0; let cover = el.querySelector(":scope > .lamp"); if (dark && !cover) el.append(cover = tag("div", "lamp")); if (!dark) cover?.remove();
  const fonts = (page.fonts || []).map(f => ({ ...f, src: art(f.src) })); let css = fontFaces(fonts) + "\n" + rule(".page", { background: look.background, ...(look.backgroundSize && { "background-size": look.backgroundSize }), ...(c?.src && { cursor: pointer(c) + "auto" }) });
  if (c?.src || c?.link) css += rule(".page :is(a, .clicks .look)", { cursor: pointer(c.link || c) + "pointer" }) + rule(".page .loose:not(.clicks) .look:not(a > *)", { cursor: pointer(c.link || c) + "grab" });
  if (dark) css += rule(".page > .lamp", { background: `radial-gradient(circle ${px(g.lamp.size * zoom)} at var(--mx, 50%) var(--my, 40vh), transparent ${100 - (g.lamp.soft ?? 60)}%, ${g.lamp.color})` });
  if (g?.gene) css += rule(".page.flat", { background: geneCSS(g.gene.n) });
  const own = page.css && scoped(page.css, ".page", "page"), feel = own?.css && feeling(own.css); if (own?.css) css += edit ? own.css.replaceAll(":hover", ":is(:hover, .on *)") : own.css;
  if (feel) css += `\n.page :is(${feel}):not(.faint, .faint *) { pointer-events: auto; }`;   // decorations don't notice the mouse otherwise
  if (style.textContent !== css) style.textContent = css; style.dataset.page = ""; style.fonts = fonts; style.own = own?.css || "";   // snap.js needs these
}
