/* Plays moving pictures (GIF, WebP and PNG) one frame at a time. Browsers only hand out the first one, which isn't much use for an effect that bends pixels. */

const kept = new Map(), word = (b, i, n = 4) => String.fromCharCode(...b.subarray(i, i + n));
// Gives back what's in the file, or nothing if it doesn't move.
export function readMoving(url) { if (!kept.has(url)) kept.set(url, fetch(url).then(r => r.arrayBuffer()).then(b => read(new Uint8Array(b))).catch(() => null)); return kept.get(url); }
const read = b => word(b, 0, 3) === "GIF" ? readGif(b) : word(b, 0) === "RIFF" && word(b, 8) === "WEBP" ? readWebp(b) : b[0] === 137 && word(b, 1, 3) === "PNG" ? readPng(b) : null;
export const playMoving = g => g.live ? playLiving(g.live) : g.b ? playGif(g) : playStills(g);
function playLiving(canvas) { let was = -1; return { canvas, step() { const n = canvas.grown?.turns ?? 0, other = n !== was; was = n; return other; } }; }   // a living picture moves by itself, see gene.js

/* ---------- WebP and PNG: every frame gets to be a file of its own, which the browser can read ---------- */
function readWebp(b) {
  const n3 = i => b[i] | b[i + 1] << 8 | b[i + 2] << 16, n4 = i => n3(i) + b[i + 3] * 16777216, frames = []; let w = 0, h = 0, turns = Infinity;
  const chunk = (name, data) => { const c = new Uint8Array(8 + data.length + data.length % 2); for (let k = 0; k < 4; k++) { c[k] = name.charCodeAt(k); c[4 + k] = data.length >> 8 * k; } c.set(data, 8); return c; };
  for (let i = 12; i + 8 <= b.length;) {
    const name = word(b, i), long = n4(i + 4), at = i + 8; i = at + long + long % 2;
    if (name === "VP8X") { w = n3(at + 4) + 1; h = n3(at + 7) + 1; } if (name === "ANIM") { const n = b[at + 4] | b[at + 5] << 8; turns = n || Infinity; }
    if (name === "ANMF") {
      const f = { x: n3(at) * 2, y: n3(at + 3) * 2, w: n3(at + 6) + 1, h: n3(at + 9) + 1, secs: (n3(at + 12) || 100) / 1000, over: !(b[at + 15] & 2), wipe: !!(b[at + 15] & 1) }, body = b.subarray(at + 16, at + long), parts = [body];
      if (word(body, 0) === "ALPH") { const x = new Uint8Array(10); x[0] = 16; for (let k = 0; k < 3; k++) { x[4 + k] = f.w - 1 >> 8 * k; x[7 + k] = f.h - 1 >> 8 * k; } parts.unshift(chunk("VP8X", x)); }   // see-through frames need to say so first
      const all = chunk("RIFF", new Uint8Array(4 + parts.reduce((n, p) => n + p.length, 0))); all.set([87, 69, 66, 80], 8); let o = 12; for (const p of parts) { all.set(p, o); o += p.length; } f.file = new Blob([all], { type: "image/webp" }); frames.push(f);
    }
  }
  return frames.length > 1 ? { w, h, frames, turns } : null;
}
let sums = null; function sum(b) { sums ||= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n; }); let c = -1; for (const v of b) c = sums[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; }   // PNG files check themselves with this
function readPng(b) {
  const n4 = i => (b[i] << 24 | b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]) >>> 0, frames = [], first = []; let head = null, turns = 1, moves = false, f = null;
  const chunk = (name, data) => { const c = new Uint8Array(12 + data.length), v = new DataView(c.buffer); v.setUint32(0, data.length); for (let k = 0; k < 4; k++) c[4 + k] = name.charCodeAt(k); c.set(data, 8); v.setUint32(8 + data.length, sum(c.subarray(4, 8 + data.length))); return c; };
  for (let i = 8; i + 12 <= b.length;) {
    const long = n4(i), name = word(b, i + 4), at = i + 8, data = b.subarray(at, at + long); i = at + long + 4;
    if (name === "IHDR") head = data.slice(); else if (name === "acTL") { moves = true; turns = n4(at + 4) || Infinity; } else if (name === "fcTL") { const under = data[23] << 8 | data[22]; f = { x: n4(at + 12), y: n4(at + 16), w: n4(at + 4), h: n4(at + 8), secs: ((data[20] << 8 | data[21]) || 10) / ((under >> 8 | (under & 255) << 8) || 100), wipe: data[24] === 1, back: data[24] === 2, over: data[25] === 1, parts: [] }; frames.push(f); }
    else if (name === "IDAT") { if (!moves) return null; f?.parts.push(data); } else if (name === "fdAT") f?.parts.push(data.subarray(4)); else if (!frames.length && name !== "IEND") first.push(chunk(name, data));   // its colors, and so on
  }
  if (frames.length < 2) return null; const n = v => [v >>> 24, v >> 16 & 255, v >> 8 & 255, v & 255], start = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), w = n4(16), h = n4(20);
  for (const f of frames) { const own = head.slice(); own.set([...n(f.w), ...n(f.h)]); f.file = new Blob([start, chunk("IHDR", own), ...first, ...f.parts.map(p => chunk("IDAT", p)), chunk("IEND", new Uint8Array(0))], { type: "image/png" }); delete f.parts; }
  return { w, h, frames, turns };
}
// Reads a few frames ahead, because that takes the browser a moment.
function playStills(g) {
  const canvas = document.createElement("canvas"), x = canvas.getContext("2d"), ready = new Map(), n = g.frames.length; canvas.width = g.w; canvas.height = g.h; let at = -1, ends = 0, turn = 0, saved = null;
  const ahead = () => { for (let k = 1; k <= 3; k++) { const i = (at + k) % n; if (!ready.has(i)) { ready.set(i, null); createImageBitmap(g.frames[i].file).then(p => ready.set(i, p), () => ready.set(i, "bad")); } } };
  function show(i) {
    const f = g.frames[i], was = g.frames[at], p = ready.get(i); if (!i) x.clearRect(0, 0, g.w, g.h); else if (was?.wipe) x.clearRect(was.x, was.y, was.w, was.h); else if (was?.back && saved) { x.clearRect(0, 0, g.w, g.h); x.drawImage(saved, 0, 0); }
    if (f.back) { saved = document.createElement("canvas"); saved.width = g.w; saved.height = g.h; saved.getContext("2d").drawImage(canvas, 0, 0); } if (!f.over) x.clearRect(f.x, f.y, f.w, f.h); if (p !== "bad") { x.drawImage(p, f.x, f.y); p.close(); } ready.delete(i); at = i;
  }
  ahead();
  return { w: g.w, h: g.h, canvas, step(secs) {
    let moved = false; for (let guard = 0; (at < 0 || secs >= ends) && guard < 4; guard++) { const next = (at + 1) % n; if (!ready.get(next)) break; if (at >= 0 && !next && ++turn >= g.turns) { ends = Infinity; break; } ends = (at < 0 || secs - ends > .5 ? secs : ends) + g.frames[next].secs; show(next); moved = true; } ahead(); return moved;
  } };
}

/* ---------- GIF ---------- */
function readGif(b) {
  const two = i => b[i] | b[i + 1] << 8, colors = (i, bits) => b.subarray(i, i + 3 * (2 << bits)), frames = [];
  let i = 13, turns = 1, all = null, next = { secs: .1, after: 0, clear: -1 }; if (b[10] & 128) { all = colors(13, b[10] & 7); i += all.length; }
  const skip = () => { while (b[i]) i += b[i] + 1; i++; };
  while (i < b.length) {
    const what = b[i++];
    if (what === 0x21) {
      const kind = b[i++]; if (kind === 0xF9) { const bits = b[i + 1], hundredths = two(i + 2); next = { secs: hundredths < 2 ? .1 : hundredths / 100, after: bits >> 2 & 7, clear: bits & 1 ? b[i + 4] : -1 }; }   // browsers slow the very fastest ones down too
      if (kind === 0xFF && b[i] === 11 && b[i + 1] === 78 && b[i + 12] === 3) turns = two(i + 14) ? two(i + 14) + 1 : Infinity; skip();
    } else if (what === 0x2C) {
      const f = { x: two(i), y: two(i + 2), w: two(i + 4), h: two(i + 6), ...next }, bits = b[i + 8]; i += 9; f.lines = !!(bits & 64); f.colors = all; if (bits & 128) { f.colors = colors(i, bits & 7); i += f.colors.length; }
      f.size = b[i++]; f.from = i; skip(); if (f.w && f.h && f.colors) frames.push(f); next = { secs: .1, after: 0, clear: -1 };
    } else break;
  }
  return frames.length > 1 ? { b, w: two(6), h: two(8), frames, turns, secs: frames.reduce((n, f) => n + f.secs, 0) } : null;
}

// Unpacks one picture: a number per pixel, which says which of its colors it is.
const before = new Uint16Array(4096), last = new Uint8Array(4096), pile = new Uint8Array(4097);
function unpack(b, i, size, out) {
  const clear = 1 << size, end = clear + 1; let bits = size + 1, free = clear + 2, was = -1, first = 0, hold = 0, have = 0, left = 0, n = 0; for (let c = 0; c < clear; c++) { before[c] = 0; last[c] = c; }
  while (n < out.length) {
    while (have < bits) { if (!left) { left = b[i++]; if (!left) return; } hold |= b[i++] << have; have += 8; left--; }
    let c = hold & (1 << bits) - 1, high = 0; hold >>>= bits; have -= bits; if (c === end) return;
    if (c === clear) { bits = size + 1; free = clear + 2; was = -1; continue; }
    if (was < 0) { out[n++] = first = last[c]; was = c; continue; }
    const now = c; if (c >= free) { pile[high++] = first; c = was; } while (c >= clear) { pile[high++] = last[c]; c = before[c]; } first = last[c]; pile[high++] = first; while (high && n < out.length) out[n++] = pile[--high];
    if (free < 4096) { before[free] = was; last[free] = first; free++; if (free === 1 << bits && bits < 12) bits++; } was = now;
  }
}

/* One that's playing: { w, h, and pixels or a canvas }. step(secs) puts the picture for that moment in pixels, and says whether that's a different one. */
function playGif(g) {
  const pixels = new Uint8ClampedArray(g.w * g.h * 4), index = new Uint8Array(g.w * g.h); let at = -1, saved = null, ends = 0, turn = 0;
  function show(n) {
    const f = g.frames[n], was = g.frames[at]; if (was && n) { if (was.after === 2) wipe(was); if (was.after === 3 && saved) pixels.set(saved); } else pixels.fill(0);
    if (f.after === 3) saved = pixels.slice(); const some = index.subarray(0, f.w * f.h); some.fill(f.clear < 0 ? 0 : f.clear); unpack(g.b, f.from, f.size, some); at = n;
    const rows = f.lines ? [[0, 8], [4, 8], [2, 4], [1, 2]].flatMap(([from, by]) => { const r = []; for (let y = from; y < f.h; y += by) r.push(y); return r; }) : null;
    for (let k = 0; k < f.h; k++) { const y = f.y + (rows ? rows[k] : k); if (y >= g.h) continue; for (let x = 0; x < f.w; x++) { const c = some[k * f.w + x]; if (c === f.clear || f.x + x >= g.w) continue; const o = (y * g.w + f.x + x) * 4; pixels[o] = f.colors[c * 3]; pixels[o + 1] = f.colors[c * 3 + 1]; pixels[o + 2] = f.colors[c * 3 + 2]; pixels[o + 3] = 255; } }
  }
  function wipe(f) { for (let y = f.y; y < Math.min(g.h, f.y + f.h); y++) pixels.fill(0, (y * g.w + f.x) * 4, (y * g.w + Math.min(g.w, f.x + f.w)) * 4); }
  return { w: g.w, h: g.h, pixels, step(secs) {
    if (at < 0) { show(0); ends = secs + g.frames[0].secs; return true; } if (secs < ends) return false; let moved = false;
    for (let guard = 0; secs >= ends && guard < g.frames.length; guard++) { if (at + 1 === g.frames.length && ++turn >= g.turns) { ends = Infinity; return moved; } show((at + 1) % g.frames.length); ends += g.frames[at].secs; moved = true; } if (secs >= ends) ends = secs + g.frames[at].secs;   // nobody was looking for a while
    return moved;
  } };
}
