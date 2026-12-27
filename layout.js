/* Arranges the home page from home.json, which the editor makes. pieces.js explains what's in it. */

import { build, place, paint, fit } from "./pieces.js?v=5";

const free = document.getElementById("free");
const response = await fetch("home.json", { cache: "no-cache" });   // so edits show up right away
if (!response.ok) { document.getElementById("oops").hidden = false; throw new Error("Couldn't load home.json (" + response.status + ")"); }
const placed = (await response.json()).items.map(it => { const el = build(it); place(el, it); free.append(el); return { it, el }; });

function refit() {
  const { zoom, down } = fit(placed, document.documentElement.clientWidth);
  free.style.transform = `scale(${zoom})`;
  free.style.height = (down + 40) * zoom + "px";
  for (const { it, el } of placed) if (it.kind === "drawing") paint(it, el, zoom);
}
refit();
addEventListener("resize", refit);
