/* Makes and positions the pieces of the home page. The live page and the editor both use this, so they always match.

   A piece is:
     cx, cy    its middle. cx is measured from the middle of the window, cy from the top.
     w, h      its natural size
     sx, sy    how much it's stretched (minus means flipped)
     rot       how far it's turned, in degrees
     opacity   0 to 1, left out when it's 1
     kind      box, page (a copy of the matching data-part in index.html), image, or drawing */

import { drawStroke } from "./ink.js?v=3";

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
    el.append(img);
  }
  if (it.kind === "drawing") el.append(document.createElement("canvas"));
  return el;
}

const setWidth = it => it.kind === "box" || it.kind === "drawing" || it.part === "line" || it.part === "banner";   // the rest are as wide as what's in them

export function place(el, it) {
  if (setWidth(it)) el.style.width = it.w + "px";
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
