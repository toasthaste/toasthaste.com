/* Makes and positions the pieces of the home page. The live page and the editor both use this, so they always match.

   A piece is:
     cx, cy    its middle. cx is measured from the middle of the window, cy from the top.
     w, h      its natural size
     sx, sy    how much it's stretched (minus means flipped)
     rot       how far it's turned, in degrees
     opacity   0 to 1, left out when it's 1
     kind      text, box, line, image, or drawing
     html      the words in a text or box
     as        for text: h1 or h2, a heading. For a box: button or banner.
     link      where a click goes
     wrap      for text: how wide it gets before going to the next line. Without it, lines only break where Enter was pressed.
     auto      for a box: it's as big as its words, until someone resizes it
     style     only what's different from usual.
               words:      font, size, color, bold, italic, align
               everything: fill, border { w, line, color }, round (corners), shadow { d, blur, color }, pad (space inside), valign */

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

export const wordsIn = el => el.querySelector(".words");   // what the words' style applies to
export const lookIn = el => el.querySelector(".look");     // what the fill, border and so on apply to

const tag = (name, ...classes) => { const e = document.createElement(name); e.classList.add(...classes); return e; };
const LOOKS = { button: "button", banner: "construction" };

export function build(it) {
  const el = tag("div", "piece", "is-" + it.kind), to = it.link && safeLink(it.link) ? it.link : null;
  if (it.kind === "text") {
    const heading = /^h[12]$/.test(it.as) && it.as, words = tag(to ? "a" : heading || "div", "words");
    words.innerHTML = clean(it.html || "");
    if (to && heading) { const h = tag(heading, "look"); h.append(words); el.append(h); } else { words.classList.add("look"); el.append(words); }
  }
  if (it.kind === "box") {
    const look = tag(to ? "a" : "div", "look", LOOKS[it.as] || "slab"), words = tag("div", "words");
    words.innerHTML = clean(it.html || ""); look.append(words); el.append(look);
    el.classList.toggle("has-words", !!it.html);
  }
  if (it.kind === "line") el.append(tag("hr", "look"));
  if (it.kind === "image") {
    const img = tag("img", "look");
    img.width = it.w; img.height = it.h; img.alt = it.alt || ""; img.src = it.src;
    if (to) { const a = tag("a", "holds"); a.append(img); el.append(a); } else el.append(img);
  }
  if (it.kind === "drawing") el.append(tag("canvas", "look"));
  const a = to && el.querySelector("a.words, a.look, a.holds"); if (a) a.href = to;
  return el;
}

function dress(el, it) {
  const s = it.style || {}, words = wordsIn(el), look = lookIn(el), b = s.border;
  if (words) {
    Object.assign(words.style, { fontFamily: s.font || "", fontSize: s.size ? s.size + "px" : "", color: s.color || "", fontWeight: s.bold === undefined ? "" : s.bold ? "bold" : "normal", fontStyle: s.italic === undefined ? "" : s.italic ? "italic" : "normal", textAlign: s.align || "" });
    words.classList.toggle("tinted", !!s.color);
  }
  Object.assign(look.style, {
    background: s.fill || "", borderRadius: s.round ? s.round + "px" : "", padding: s.pad === undefined ? "" : s.pad + "px",
    justifyContent: { top: "flex-start", middle: "center", bottom: "flex-end" }[s.valign] || "",
    filter: s.shadow ? `drop-shadow(${s.shadow.d}px ${s.shadow.d}px ${s.shadow.blur}px ${s.shadow.color})` : "",   // follows the shape, so letters and cut-out pictures get their own shadow
  });
  const edge = !b ? "" : b.line === "none" ? "0" : `${b.w}px ${b.line} ${b.color}`;
  if (it.kind === "image") look.style.outline = edge;   // around the picture, not over it
  else if (it.kind === "line") look.style.borderTop = edge;
  else look.style.border = edge;
}

const px = v => v + "px";
export function place(el, it) {
  if (it.kind === "text") { el.style.width = it.wrap ? px(it.wrap) : ""; el.classList.toggle("wraps", !!it.wrap); }
  if (it.kind === "box") { el.style.width = it.auto ? "" : px(it.w); lookIn(el).style.minHeight = it.auto ? "" : px(it.h); el.classList.toggle("wraps", !it.auto); }   // too many words make it taller
  if (it.kind === "line") el.style.width = px(it.w);
  if (it.kind === "drawing") { el.style.width = px(it.w); el.style.height = px(it.h); }
  dress(el, it);
  el.style.left = px(it.cx);
  el.style.top = px(it.cy);
  el.style.opacity = it.opacity ?? "";
  el.style.transform = `translate(-50%, -50%) rotate(${it.rot}deg) scale(${it.sx}, ${it.sy})`;
}

// Draws a drawing onto its canvas, only when something changed. area is the part of the drawing to cover: all of it, unless the editor asks for more room.
export function paint(it, el, zoom, area = { x: it.ox, y: it.oy, w: it.w, h: it.h }) {
  const c = el.firstChild, screen = Math.min(devicePixelRatio || 1, 2);   // sharper than that only fills up a phone's memory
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
