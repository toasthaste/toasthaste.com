/* Makes and positions the pieces of the home page. The live page and the editor both use this, so they always match.

   A piece is:
     cx, cy    its middle. cx is measured from the middle of the window, cy from the top.
     w, h      its natural size
     sx, sy    how much it's stretched (minus means flipped)
     rot       how far it's turned, in degrees
     opacity   0 to 1, left out when it's 1
     kind      box, page (a copy of the matching data-part in index.html), text, image, or drawing
     style     for words: font, size, color, bold, italic, align. Only what's different from usual.
     link      for text and images: where a click goes
     wrap      for text: how wide it gets before going to the next line. Without it, lines only break where Enter was pressed. */

import { drawStroke } from "./ink.js?v=3";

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

// The parts of a piece that hold words, which is what a style applies to.
export function wordsIn(el, it) {
  const root = el.firstElementChild;
  if (it.kind === "text") return [root];
  if (it.kind !== "page" || !root || it.part === "line" || it.part === "badge") return [];
  if (it.part.startsWith("project:")) return [...root.querySelectorAll("a, p")];
  return [it.part === "banner" ? root.querySelector("span") : root];
}
function dress(el, it) {
  const s = it.style || {};
  for (const t of wordsIn(el, it)) {
    const small = t.tagName === "P" && it.part?.startsWith("project:");   // a blurb stays a bit smaller than its title
    Object.assign(t.style, { fontFamily: s.font || "", fontSize: s.size ? s.size * (small ? .9 : 1) + "px" : "", color: s.color || "", fontWeight: s.bold === undefined ? "" : s.bold ? "bold" : "normal", fontStyle: s.italic === undefined ? "" : s.italic ? "italic" : "normal", textAlign: s.align || "" });
    t.classList.toggle("tinted", !!s.color);
  }
}

export function build(it) {
  const el = document.createElement("div");
  el.className = "piece " + it.kind;
  if (it.kind === "page") {
    const part = document.querySelector(`#plain [data-part="${CSS.escape(it.part)}"]`);
    if (!part || part.hidden) return null;   // left blank in the edit form, or removed
    const copy = part.cloneNode(true);
    if (copy.tagName === "LI") { const ul = document.createElement("ul"); ul.className = "projects"; ul.append(copy); el.append(ul); }
    else el.append(copy);
  }
  if (it.kind === "image") {
    const img = new Image(it.w, it.h);
    img.src = it.src; img.alt = it.alt || "";
    if (it.link && safeLink(it.link)) { const a = document.createElement("a"); a.href = it.link; a.append(img); el.append(a); } else el.append(img);
  }
  if (it.kind === "text") {
    const words = document.createElement(it.link && safeLink(it.link) ? "a" : "div");
    words.className = "words"; words.innerHTML = clean(it.html); if (words.tagName === "A") words.href = it.link;
    el.append(words);
  }
  if (it.kind === "drawing") el.append(document.createElement("canvas"));
  return el;
}

const setWidth = it => it.kind === "box" || it.kind === "drawing" || it.part === "line" || it.part === "banner";   // the rest are as wide as what's in them

export function place(el, it) {
  if (setWidth(it)) el.style.width = it.w + "px";
  if (it.kind === "text") { el.style.width = it.wrap ? it.wrap + "px" : ""; el.classList.toggle("wraps", !!it.wrap); }
  dress(el, it);
  if (it.kind === "box" || it.kind === "drawing") el.style.height = it.h + "px";
  el.style.left = it.cx + "px";
  el.style.top = it.cy + "px";
  el.style.opacity = it.opacity ?? "";
  el.style.transform = `translate(-50%, -50%) rotate(${it.rot}deg) scale(${it.sx}, ${it.sy})`;
}

// Draws a drawing onto its canvas, only when something changed. area is the part of the drawing to cover: all of it, unless the editor asks for more room.
export function paint(it, el, zoom, area = { x: it.ox, y: it.oy, w: it.w, h: it.h }) {
  const c = el.firstChild, sharp = Math.min((devicePixelRatio || 1) * zoom * Math.max(Math.abs(it.sx), Math.abs(it.sy)), 4096 / Math.max(area.w, area.h));
  Object.assign(c.style, { position: "absolute", left: area.x - it.ox + "px", top: area.y - it.oy + "px", width: area.w + "px", height: area.h + "px" });
  const key = [sharp, area.x, area.y, area.w, area.h].join();
  if (c.key === key && c.strokes === it.strokes) return;
  c.key = key; c.strokes = it.strokes;
  c.width = Math.ceil(area.w * sharp); c.height = Math.ceil(area.h * sharp);
  const ctx = c.getContext("2d");
  ctx.setTransform(sharp, 0, 0, sharp, -area.x * sharp, -area.y * sharp);
  for (const s of it.strokes) drawStroke(ctx, s);
}

// How far a piece reaches from the middle of the window, and how far down.
export function reach(it, el) {
  const w = el.offsetWidth * Math.abs(it.sx) / 2, h = el.offsetHeight * Math.abs(it.sy) / 2, a = it.rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return { side: Math.abs(it.cx) + w * c + h * s, down: it.cy + w * s + h * c };
}

// Shrinks everything together when there isn't enough room, so nothing falls off the sides.
export function fit(list, width) {
  const r = list.map(p => reach(p.it, p.el)), side = Math.max(1, ...r.map(q => q.side)) + 12, down = Math.max(0, ...r.map(q => q.down));
  return { zoom: Math.min(1, width / 2 / side), down };
}
