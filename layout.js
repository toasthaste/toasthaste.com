/* Arranges the home page freely, following home.json.

   Each entry in home.json is one piece, listed from back to front:
     cx, cy   its middle. cx is measured from the middle of the window, cy from the top.
     w, h     its natural size
     sx, sy   how much it's stretched (minus means flipped)
     rot      how far it's turned, in degrees
     kind     box, page (a copy of the matching data-part in index.html), image, or drawing

   Narrow windows and phones get the plain page in index.html instead. */

import "./lists.js?v=2";
import { projects } from "./content.js";
import { drawStroke } from "./ink.js";

const free = document.getElementById("free");
const placed = [];   // { it, el }

function build(it) {
  const el = document.createElement("div");
  el.className = "piece " + it.kind;
  if (it.kind === "box") el.style.cssText = `width:${it.w}px;height:${it.h}px`;
  if (it.kind === "page") {
    const part = document.querySelector(`#plain [data-part="${CSS.escape(it.part)}"]`);
    if (!part || part.hidden) return null;   // left blank in the edit form, or removed
    const copy = part.cloneNode(true);
    if (copy.tagName === "LI") { const ul = document.createElement("ul"); ul.className = "projects"; ul.append(copy); el.append(ul); }
    else el.append(copy);
    if (it.part === "line" || it.part === "banner") el.style.width = it.w + "px";
  }
  if (it.kind === "image") {
    const img = new Image(it.w, it.h);
    img.src = it.src; img.alt = it.alt || "";
    el.append(img);
  }
  if (it.kind === "drawing") {
    const c = document.createElement("canvas");
    c.style.cssText = `width:${it.w}px;height:${it.h}px`;
    el.append(c);
  }
  el.style.left = it.cx + "px";
  el.style.top = it.cy + "px";
  el.style.transform = `translate(-50%, -50%) rotate(${it.rot}deg) scale(${it.sx}, ${it.sy})`;
  return el;
}

function paint({ it, el }, zoom) {
  const c = el.firstChild, sharp = Math.min((devicePixelRatio || 1) * zoom * Math.max(Math.abs(it.sx), Math.abs(it.sy)), 4096 / Math.max(it.w, it.h));
  if (c.dataset.sharp === String(sharp)) return;
  c.dataset.sharp = sharp;
  c.width = Math.ceil(it.w * sharp); c.height = Math.ceil(it.h * sharp);
  const ctx = c.getContext("2d");
  ctx.setTransform(sharp, 0, 0, sharp, -it.ox * sharp, -it.oy * sharp);
  for (const s of it.strokes) drawStroke(ctx, s);
}

// How far a piece reaches from the middle of the window, and how far down.
function reach({ it, el }) {
  const w = el.offsetWidth * Math.abs(it.sx) / 2, h = el.offsetHeight * Math.abs(it.sy) / 2, a = it.rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return { side: Math.abs(it.cx) + w * c + h * s, down: it.cy + w * s + h * c };
}

// Shrinks everything together when the window is too narrow for it, so nothing falls off the sides.
function fit() {
  if (!free.offsetParent) return;   // the plain page is showing
  const r = placed.map(reach), side = Math.max(...r.map(q => q.side)) + 12, down = Math.max(...r.map(q => q.down)) + 40;
  const zoom = Math.min(1, document.documentElement.clientWidth / 2 / side);
  free.style.transform = `scale(${zoom})`;
  free.style.height = down * zoom + "px";
  for (const p of placed) if (p.it.kind === "drawing") paint(p, zoom);
}

try {
  const response = await fetch("home.json", { cache: "no-cache" });
  if (!response.ok) throw new Error("Couldn't load home.json (" + response.status + ")");
  const { items } = await response.json();
  const add = it => { const el = build(it); if (el) { free.append(el); placed.push({ it, el }); } };
  items.forEach(add);

  // Projects added in the edit form but not placed yet line up underneath, so they're never missing.
  document.documentElement.classList.add("free");
  let y = Math.max(...placed.map(p => reach(p).down)) + 60;
  for (const p of projects) if (p.mine && !items.some(i => i.part === "project:" + p.id)) { add({ kind: "page", part: "project:" + p.id, cx: 0, cy: y, sx: 1, sy: 1, rot: 0 }); y += 90; }

  fit();
  addEventListener("resize", fit);
} catch (e) {
  document.documentElement.classList.add("plain-only");   // something's wrong with the layout: show the plain page
  throw e;
}
