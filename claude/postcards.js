/* A picture that's a list of 80 numbers, and a link that has all of them in it. gene.js draws it (its header says what each number does). Nothing in the link is ever shown as text. */
import { SIZE, ready, grow, fresh, child, best, sameMoment } from "./gene.js";
// What's usual. A link that leaves numbers out gets these.
const USUAL = [1, .6, .8, .4, .2, 5, .5, .8, .3, .5, ...new Array(25).fill(0), .05, .06, .16, .5, .1, .42, .95, .35, .4, 1, .8, .45, .3, .7, .68, .08, .25, .45, 1.7, 0, 0, .6, .6, .8, .5, .3, .3, .4, .6, 0, .5, .4, .4, 0, .4, 0, 0, .4, .3, 0, .5, 0, 0, 0, 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), limit = i => i < 35 ? i % 5 ? 2 : 13 : i < 53 ? 1 : 4;
export function read(hash) {   // the numbers in a link, or null
  let m; try { m = /^#grow=([-\d.,eE+]*)$/.exec(decodeURIComponent(hash).replace(/\s/g, "")); } catch { return null; } if (!m || !m[1]) return null; const q = m[1].split(","); return USUAL.map((u, i) => { const v = q[i] === undefined || q[i] === "" ? NaN : Number(q[i]); return Number.isFinite(v) ? i === 56 ? clamp(v, 0, 1.2) : i < 35 && i % 5 === 3 ? clamp(v, -1.2, 1.2) : clamp(v, i < 53 && i > 34 ? 0 : -limit(i), limit(i)) : u; });
}
export const write = n => "#grow=" + n.map(v => String(Math.round(v * 1000) / 1000).replace(/^(-?)0\./, "$1.")).join(",").replace(/(,0){1,4}$/, "");
export async function start(section, { less }) {
  const box = section.querySelector(".card"), told = section.querySelector(".told"), sent = section.querySelector(".sent"), by = n => section.querySelector(`[data-do="${n}"]`), first = [1, .75, .62, .35, .1, 11, .8, .55, .3, .4, 7, .5, .7, -.2, .3, ...new Array(20).fill(0), ...USUAL.slice(35)]; let n = read(location.hash) || first, back = [];
  const canvas = () => document.createElement("canvas"), gene = g => ({ n: g, speed: 1, mouse: 25 }), rest = () => { for (const c of box.querySelectorAll("canvas")) c.grown?.off(); };
  const dull = (c, g) => { c.style.background = `linear-gradient(135deg, ${[0, 1, 2, 3, 4, 5].map(i => `rgb(${g.slice(35 + i * 3, 38 + i * 3).map(v => Math.round(v * 255))})`)})`; };
  function one() { rest(); const c = canvas(); box.replaceChildren(c); dull(c, n); grow(c, () => gene(n)); by("kids").setAttribute("aria-pressed", "false"); }
  function family() { rest(); const kids = best(() => child(n, .45), 8, 3); for (const g of kids) sameMoment(gene(g), gene(n)); kids.splice(4, 0, n); const grid = document.createElement("div"); grid.className = "kids"; kids.forEach((g, i) => { const b = document.createElement("button"), c = canvas(); b.type = "button"; b.setAttribute("aria-label", i === 4 ? "The one you had" : "A child"); b.append(c); dull(c, g); b.onclick = () => { if (i === 4) return one(); n = g; sent.hidden = true; family(); }; grid.append(b); grow(c, () => gene(g)); }); box.replaceChildren(grid); by("kids").setAttribute("aria-pressed", "true"); told.textContent = "The one in the middle is the parent. Click the one you like, and it has children, too."; }
  const arrive = () => { const g = read(location.hash); if (!g) return; n = g; sent.hidden = false; one(); told.textContent = ""; };
  by("new").onclick = () => { n = best(fresh, 1, 5)[0]; n = Array.from({ length: SIZE }, (_, i) => n[i] || 0); sent.hidden = true; told.textContent = ""; one(); }; by("kids").onclick = () => by("kids").getAttribute("aria-pressed") === "true" ? (one(), told.textContent = "") : family();
  by("copy").onclick = async () => { const to = location.origin + location.pathname + write(n); try { await navigator.clipboard.writeText(to); told.textContent = `Copied. All of it is in the link, ${to.length} characters.`; } catch { history.replaceState(null, "", write(n)); told.textContent = "It's in the address bar now. Copy it from there."; } };
  addEventListener("hashchange", arrive); one(); if (read(location.hash)) sent.hidden = false; ready(); return {};
}
