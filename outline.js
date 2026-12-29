/* Only what you can see of a picture or drawing catches the mouse. Its see-through corners don't get in the way of what's underneath: a link, or another layer.
   It gets an invisible shape on top for that, made of strips, a little bigger than what's there. Only the ones that react, or are a link, need one. The others let the mouse through anyway. */

import { drawStroke } from "./ink.js?v=8";

const FINE = 4, SEEN = 24, clamp = (v, a, b) => Math.max(a, Math.min(b, v));   // each square of the shape looks at 4 by 4 dots. SEEN: how solid a dot has to be, of 255
const MOVING = /\.(gif|webp|apng)$/i;   // only their first picture can be looked at, so these get more room

// q: { it, el }, a layer and its element. again: gets called once a picture that's still on its way has arrived.
export function outline({ it, el }, again) {
  const look = el.querySelector(".spot .look"), s = it.style || {}, had = look?.querySelector(":scope > .hit"), off = () => { had?.remove(); el.classList.remove("outlined"); }; if (!look) return;
  if (s.fill || s.fade || s.pad || s.border && s.border.line !== "none") return off();   // you can see those, corners and all
  const imgs = [...look.querySelectorAll(":scope > img")]; for (const i of imgs) if (!i.complete) return void i.addEventListener("load", again, { once: true }); if (it.kind === "image" && !imgs[0]?.naturalWidth) return off();
  const key = JSON.stringify([imgs.map(i => i.src), it.crop, it.w, it.h, it.sx, it.sy]); if (el.outline === key && el.drawn === it.strokes && (had || !el.classList.contains("outlined"))) return; el.outline = key; el.drawn = it.strokes;
  const W = it.w * Math.abs(it.sx), H = it.h * Math.abs(it.sy), n = clamp(Math.max(W, H) / 6, 10, 80) / Math.max(W, H), w = Math.max(3, Math.round(W * n)), h = Math.max(3, Math.round(H * n)), x = Object.assign(document.createElement("canvas"), { width: w * FINE, height: h * FINE }).getContext("2d", { willReadFrequently: true }), kx = w * FINE / it.w, ky = h * FINE / it.h;
  if (it.kind === "drawing") { x.setTransform(kx, 0, 0, ky, -it.ox * kx, -it.oy * ky); for (const q of it.strokes) drawStroke(x, q); }
  else imgs.forEach((img, i) => { const c = !i && it.crop || { x: 0, y: 0, w: it.w, h: it.h }, k = i ? Math.min(it.w / img.naturalWidth, it.h / img.naturalHeight) : 0, a = k ? img.naturalWidth * k : c.w, b = k ? img.naturalHeight * k : c.h; x.drawImage(img, (k ? (it.w - a) / 2 : -c.x) * kx, (k ? (it.h - b) / 2 : -c.y) * ky, a * kx, b * ky); });   // the second one is what it swaps to, which keeps its proportions
  let d; try { d = x.getImageData(0, 0, w * FINE, h * FINE).data; } catch { return off(); }
  const rows = Array.from({ length: h }, () => new Uint8Array(w)); let many = 0; for (let y = 0; y < h * FINE; y++) for (let i = 0; i < w * FINE; i++) if (d[(y * w * FINE + i) * 4 + 3] > SEEN) { const r = rows[y >> 2]; if (!r[i >> 2]) { r[i >> 2] = 1; many++; } }
  if (many < w * h * .01 || many > w * h * .98) return off(); const moving = imgs.some(i => MOVING.test(i.src.split(/[?#]/)[0])), more = moving ? 3 : 1; if (moving) for (const r of rows) { const a = r.indexOf(1), b = r.lastIndexOf(1); if (a >= 0) r.fill(1, a, b + 1); }
  // Strips from left to right. The same one in the next row makes it taller.
  const wide = rows.map((_, y) => { const r = new Uint8Array(w); for (let j = Math.max(0, y - more); j <= Math.min(h - 1, y + more); j++) for (let i = 0; i < w; i++) if (rows[j][i]) r.fill(1, Math.max(0, i - more), i + more + 1); return r; }), strips = []; let open = new Map();
  wide.forEach((r, y) => { const now = new Map(); for (let i = 0; i < w; i++) if (r[i]) { const a = i; while (i < w && r[i]) i++; const k = a + " " + i, was = open.get(k); if (was) { was.h++; now.set(k, was); } else { const q = { a, b: i, y, h: 1 }; strips.push(q); now.set(k, q); } } open = now; });
  const hit = had || document.createElementNS("http://www.w3.org/2000/svg", "svg"); hit.setAttribute("class", "hit"); hit.setAttribute("aria-hidden", "true"); hit.setAttribute("viewBox", `0 0 ${w} ${h}`); hit.setAttribute("preserveAspectRatio", "none"); hit.innerHTML = `<path d="${strips.map(q => `M${q.a} ${q.y}h${q.b - q.a}v${q.h}h${q.a - q.b}z`).join("")}"/>`; if (!had) look.append(hit); el.classList.add("outlined");
}
