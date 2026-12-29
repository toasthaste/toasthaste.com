/* The big letters. Each one is a few straight strokes on a grid that's 6 high, cut anew every time, so no two are quite the same.
   cut("WORDS") gives back an <svg>. The words themselves stay in the page for whoever reads it without looking. */
const O = "1.4,0 3.2,0 4.6,1.6 4.6,4.4 3.2,6 1.4,6 0,4.4 0,1.6 1.4,0";
export const SHAPES = {   // how wide, then the strokes
  A: [4.5, "0,6 2.2,0 4.5,6", ".9,4.2 3.6,4.2"], B: [3.8, "0,0 0,6", "0,0 2.3,0 3.3,.8 3.3,2 2.3,2.8 0,2.8", "2.3,2.8 3.8,3.7 3.8,5.1 2.6,6 0,6"], C: [4, "4,1.3 2.8,0 1.2,0 0,1.5 0,4.5 1.2,6 2.8,6 4,4.7"],
  D: [4.1, "0,0 0,6 2.2,6 4.1,4.3 4.1,1.7 2.2,0 0,0"], E: [3.3, "3.3,0 0,0 0,6 3.3,6", "0,2.9 2.7,2.9"], F: [3.2, "3.2,0 0,0 0,6", "0,3 2.6,3"], G: [4.2, "4.1,1.2 2.8,0 1.2,0 0,1.5 0,4.5 1.2,6 3,6 4.2,4.8 4.2,3.3 2.4,3.3"],
  H: [4, "0,0 0,6", "4,0 4,6", "0,3 4,3"], I: [0, "0,0 0,6"], J: [2.7, "2.7,0 2.7,4.7 1.6,6 .5,5.8 0,4.7"], K: [3.9, "0,0 0,6", "3.7,0 0,3.5", "1.5,2.2 3.9,6"], L: [3, "0,0 0,6 3,6"],
  M: [5, "0,6 .3,0 2.5,4 4.7,0 5,6"], N: [4.1, "0,6 0,0 4.1,6 4.1,0"], O: [4.6, O], P: [3.6, "0,6 0,0 2.4,0 3.6,1 3.6,2.5 2.4,3.5 0,3.5"], Q: [4.6, O, "2.6,4 5,6.9"],
  R: [3.9, "0,6 0,0 2.3,0 3.5,1 3.5,2.2 2.3,3.1 0,3.1", "1.6,3.1 3.9,6"], S: [3.6, "3.5,1.1 2.5,0 1.1,0 0,1 0,2 1,2.8 2.7,3.3 3.6,4.2 3.6,5 2.5,6 1.1,6 0,4.9"], T: [4.2, "0,0 4.2,0", "2.1,0 2.1,6"],
  U: [4, "0,0 0,4.5 1.2,6 2.8,6 4,4.5 4,0"], V: [4.4, "0,0 2.2,6 4.4,0"], W: [6.2, "0,0 1.5,6 3.1,1.4 4.7,6 6.2,0"], X: [4.1, "0,0 4.1,6", "4.1,0 0,6"], Y: [4.2, "0,0 2.1,3.2 4.2,0", "2.1,3.2 2.1,6"], Z: [3.8, "0,0 3.8,0 0,6 3.8,6"],
  0: [3.9, "1.2,0 2.7,0 3.9,1.6 3.9,4.4 2.7,6 1.2,6 0,4.4 0,1.6 1.2,0"], 1: [1.3, "0,1.3 1.3,0 1.3,6"], 2: [3.5, "0,1.2 1,0 2.5,0 3.4,1 3.4,2.2 0,6 3.5,6"], 3: [3.4, "0,.7 1.1,0 2.4,0 3.3,.9 3.2,2.1 1.4,2.8 2.5,2.9 3.4,3.9 3.4,5 2.3,6 1,6 0,5.2"], 4: [3.7, "2.7,6 2.7,0 0,4.2 3.7,4.2"],
  5: [3.4, "3.2,0 .4,0 .2,2.7 2.2,2.4 3.4,3.4 3.4,4.8 2.2,6 1,6 0,5.2"], 6: [3.6, "3.1,0 1.2,1 0,3.2 0,4.8 1.1,6 2.5,6 3.6,4.9 3.6,3.8 2.6,2.8 .4,3.3"], 7: [3.5, "0,0 3.5,0 1.3,6"], 8: [3.6, "1.1,0 2.5,0 3.3,.9 3.2,2 .3,3.7 0,4.9 1.1,6 2.5,6 3.6,4.9 3.3,3.7 .4,2 .3,.9 1.1,0"], 9: [3.6, "3.2,2.7 1,3.2 0,2.2 0,1.1 1.1,0 2.5,0 3.6,1.2 3.6,2.8 2.4,5 .5,6"],
  ".": [0, "0,5.6 0,6"], ",": [.2, "0,5.5 -.4,7"], "'": [.1, "0,0 -.2,1.4"], "!": [0, "0,0 0,3.9", "0,5.6 0,6"], "?": [3, "0,1.2 .9,0 2.2,0 3,1 3,2 1.5,3.1 1.5,4.1", "1.5,5.6 1.5,6"], "-": [2, "0,3.4 2,3.4"], ":": [0, "0,2 0,2.4", "0,5.6 0,6"], "&": [4.2, "4.2,6 .8,1.7 .9,.5 1.8,0 2.7,.5 2.6,1.7 .2,3.7 0,4.9 1,6 2.4,6 4.1,3.6"], "+": [3, "1.5,1.6 1.5,5", "0,3.3 3,3.3"],
};
const NONE = [3, "0,0 3,0 3,6 0,6 0,0"];
const luck = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function hull(q) { q = [...q].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const side = l => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return [...side(q), ...side(q.reverse())]; }
const poly = l => "M" + l.map(p => p.map(v => v.toFixed(2)).join(" ")).join("L") + "Z";

/* One letter as the outline of what's left standing. `fat` is how thick its strokes are. Thick going down to the right, thin going up, as if a broad pen had been there first. */
export function letter(c, r, fat = 1.45, loose = .09) {
  const [w, ...strokes] = SHAPES[c] || NONE, j = () => (r() - .5) * 2 * loose; let d = "";
  for (const s of strokes) {
    const P = s.split(" ").map(p => p.split(",").map(Number)), closed = P.length > 2 && P[0].join() === P.at(-1).join(), Q = P.map(p => [p[0] + j(), p[1] + j()]); if (closed) Q[Q.length - 1] = Q[0];
    const segs = []; for (let i = 0; i + 1 < Q.length; i++) {
      const [a, b] = [Q[i], Q[i + 1]], q = Math.atan2(b[1] - a[1], b[0] - a[0]), h = fat * (.42 + .62 * Math.abs(Math.sin(q + .52))) / 2, nx = -Math.sin(q) * h, ny = Math.cos(q) * h, ends = [i === 0 && !closed, i === Q.length - 2 && !closed], ux = Math.cos(q), uy = Math.sin(q), out = k => ends[k] ? fat * .28 + j() * 1.5 : 0, [o1, o2, o3, o4] = [out(0), out(0), out(1), out(1)];
      const quad = [[a[0] + nx - ux * o1, a[1] + ny - uy * o1], [a[0] - nx - ux * o2, a[1] - ny - uy * o2], [b[0] - nx + ux * o3, b[1] - ny + uy * o3], [b[0] + nx + ux * o4, b[1] + ny + uy * o4]]; segs.push(quad); d += poly(hull(quad));
    }
    for (let i = 0; i + 1 < segs.length; i++) d += poly(hull([segs[i][2], segs[i][3], segs[i + 1][0], segs[i + 1][1]]));
    if (closed) d += poly(hull([segs.at(-1)[2], segs.at(-1)[3], segs[0][0], segs[0][1]]));
  }
  // where the knife slipped: little nicks, in the color of the paper
  let nicks = ""; const P = strokes[0].split(" ").map(p => p.split(",").map(Number)); for (let k = 0; k < 2; k++) if (r() < .55) { const i = Math.floor(r() * (P.length - 1)), t = .2 + .6 * r(), x = P[i][0] + (P[i + 1][0] - P[i][0]) * t, y = P[i][1] + (P[i + 1][1] - P[i][1]) * t, q = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]) + (r() - .5) * .3, l = .35 + .7 * r(), h = .05 + .05 * r(), o = (r() - .5) * fat * .5; nicks += poly([[x - Math.cos(q) * l - Math.sin(q) * o, y - Math.sin(q) * l + Math.cos(q) * o], [x - Math.sin(q) * (o + h), y + Math.cos(q) * (o + h)], [x + Math.cos(q) * l - Math.sin(q) * o, y + Math.sin(q) * l + Math.cos(q) * o], [x - Math.sin(q) * (o - h), y + Math.cos(q) * (o - h)]]); }
  return { w, d, nicks };
}
const SVG = "http://www.w3.org/2000/svg", el = (tag, attrs, ...kids) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
// Two posts next to each other need more air than anything round or slanted.
const LEFT = "BDEFHIKLMNPRU", RIGHT = "HIJMNU";
export function cut(text, { seed = 7, fat = 1.45, gap = 1.75 } = {}) {
  const r = luck(seed), g = []; let x = 0, last = ""; for (const c of text.toUpperCase()) { if (c === " ") { x += 2.6; last = ""; continue; } if (last) x += (RIGHT.includes(last) ? .3 : 0) + (LEFT.includes(c) ? .22 : 0) - ("TVYPF".includes(last) && "AVJ.,".includes(c) || "LA".includes(last) && "TVY'".includes(c) ? .7 : 0); last = c; const q = letter(c, r, fat), up = (r() - .5) * .26, turn = (r() - .5) * 2.2; g.push(el("g", { transform: `translate(${x.toFixed(2)} ${up.toFixed(2)}) rotate(${turn.toFixed(2)} ${q.w / 2} 3)` }, el("path", { d: q.d }), el("path", { d: q.nicks, class: "nick" }))); x += q.w + gap * (/[.,'!:I]/.test(c) ? .95 : 1); }
  const m = fat * .85; return el("svg", { viewBox: `${-m} ${-m} ${(x - gap + 2 * m).toFixed(2)} ${(6 + 2 * m).toFixed(2)}`, class: "cut", "aria-hidden": "true", style: `--long: ${((x - gap + 2 * m) / (6 + 2 * m)).toFixed(3)}` }, ...g);
}
/* Puts the big letters where a heading's words are. Every word is a picture of its own, so they can wrap. */
export function cutAll(root = document) { let n = 3; for (const h of root.querySelectorAll("[data-cut]")) { const words = h.textContent.trim().split(/\s+/), say = document.createElement("span"); say.className = "said"; say.textContent = h.textContent; h.replaceChildren(say, ...words.map(w => cut(w, { seed: n++ * 97 }))); } }
