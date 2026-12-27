/* Arranges the home page freely, following home.json, which the editor makes. pieces.js explains what's in it.
   Narrow windows and phones get the plain page in index.html instead. */

import "./lists.js?v=2";
import { projects } from "./content.js";
import { build, place, paint, reach, fit } from "./pieces.js?v=3";

const free = document.getElementById("free");
const placed = [];   // { it, el }

function refit() {
  if (!free.offsetParent) return;   // the plain page is showing
  const { zoom, down } = fit(placed, document.documentElement.clientWidth);
  free.style.transform = `scale(${zoom})`;
  free.style.height = (down + 40) * zoom + "px";
  for (const { it, el } of placed) if (it.kind === "drawing") paint(it, el, zoom);
}

try {
  const response = await fetch("home.json", { cache: "no-cache" });
  if (!response.ok) throw new Error("Couldn't load home.json (" + response.status + ")");
  const { items, seen = [] } = await response.json();
  const add = it => { const el = build(it); if (el) { place(el, it); free.append(el); placed.push({ it, el }); } };
  items.forEach(add);

  // Projects added since the last time the editor was open line up underneath, so they're never missing.
  let y = Math.max(0, ...placed.map(p => reach(p.it, p.el).down)) + 60;
  for (const p of projects) {
    const part = "project:" + p.id;
    if (!p.mine || seen.includes(p.id) || items.some(i => i.part === part)) continue;
    add({ kind: "page", part, cx: 0, cy: y, sx: 1, sy: 1, rot: 0 }); y += 90;
  }

  refit();
  addEventListener("resize", refit);
} catch (e) {
  document.documentElement.classList.add("plain-only");   // something's wrong with the layout: show the plain page
  throw e;
}
