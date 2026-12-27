/* Fills in the project lists on the home and friends pages.
   <ul data-list="mine"> gets yours, <ul data-list="friends"> gets everyone else's. */

import { projects } from "./content.js";

for (const ul of document.querySelectorAll("[data-list]")) {
  const wantMine = ul.dataset.list === "mine";
  const items = projects.filter(p => Boolean(p.mine) === wantMine);

  for (const p of items) {
    const a = document.createElement("a");
    a.textContent = p.title;
    a.href = p.link || "stumble.html#" + p.id;

    const by = document.createElement("span");
    by.className = "by";
    by.textContent = (!wantMine && p.by ? " by " + p.by : "") + (p.link ? " (external link)" : "");

    const blurb = document.createElement("p");
    blurb.textContent = p.blurb || "";

    const li = document.createElement("li");
    li.dataset.part = "project:" + p.id;   // so the free arrangement can find it
    li.append(a, by, blurb);
    ul.append(li);
  }

  // Show the "empty" note only when the list is empty.
  ul.hidden = items.length === 0;
  const empty = document.querySelector(`[data-empty="${ul.dataset.list}"]`);
  if (empty && items.length) empty.hidden = true;
}
