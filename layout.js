/* Arranges a page from pages/<name>.json, which the editor makes. pieces.js explains what's in it. */

import { build, paint, place, fit, settle, dressPage } from "./pieces.js?v=6";

const name = document.body.dataset.page || "home", free = document.getElementById("free");
let sheet = free.closest(".page"); if (!sheet) { sheet = document.createElement("div"); sheet.className = "page"; free.replaceWith(sheet); sheet.append(free); }

const get = file => fetch(file, { cache: "no-cache" });   // so edits show up right away
let response = await get(`pages/${name}.json`); if (response.status === 404 && name === "home") response = await get("home.json");
if (!response.ok) { document.getElementById("oops").hidden = false; throw new Error(`Couldn't load the page (${response.status})`); }
const page = await response.json(), style = document.head.appendChild(document.createElement("style"));
const placed = page.items.map(it => { const el = build(it); free.append(el); return { it, el }; });

function refit() {
  const wide = document.documentElement.clientWidth, { zoom, down } = fit(placed, wide);
  sheet.style.setProperty("--down", (down + 40) * zoom + "px");
  dressPage(sheet, page, style, { zoom });
  for (const { it, el } of placed) { place(el, it, zoom); settle(el, it, wide / zoom); if (it.kind === "drawing") paint(it, el, zoom); }
}
refit();
addEventListener("resize", refit);
document.fonts.ready.then(refit);   // words can change size once their font is here
