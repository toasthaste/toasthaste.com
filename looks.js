/* The lists of what a layer or background can look like, and how each becomes CSS. How things move is in moves.js.
   The live page, pieces.js and the editor's menus all use these lists, so adding one here adds it everywhere. */

const round = (v, k = 100) => Math.round(v * k) / k;
const svgURL = svg => `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/%/g, "%25").replace(/#/g, "%23").replace(/</g, "%3C").replace(/>/g, "%3E").replace(/\s+/g, " ")}")`;

/* ---------- color settings: { label, css, unit, min, max, none } ---------- */
export const TUNE = {
  bright: { label: "Brightness", css: "brightness", unit: "%", min: 0, max: 200, none: 100 },
  contrast: { label: "Contrast", css: "contrast", unit: "%", min: 0, max: 300, none: 100 },
  sat: { label: "Saturation", css: "saturate", unit: "%", min: 0, max: 400, none: 100 },
  hue: { label: "Hue", css: "hue-rotate", unit: "deg", min: -180, max: 180, none: 0 },
  gray: { label: "Gray", css: "grayscale", unit: "%", min: 0, max: 100, none: 0 },
  sepia: { label: "Sepia", css: "sepia", unit: "%", min: 0, max: 100, none: 0 },
  invert: { label: "Invert", css: "invert", unit: "%", min: 0, max: 100, none: 0 },
};
export const tuneCSS = t => Object.entries(TUNE).filter(([k, q]) => t?.[k] !== undefined && t[k] !== q.none).map(([k, q]) => `${q.css}(${t[k]}${q.unit})`).join(" ");

/* ---------- gradients: { how: "line", "round" or "cone", turn, stops: [[color, 0 to 100], ...] } ---------- */
// follows: it turns or moves along with the mouse, whose place live.js keeps in --mx, --my and --turn.
export function fadeCSS(f, follows) {
  const stops = f.stops.map(([c, at]) => `${c} ${round(at)}%`).join(", "), turn = follows ? `var(--turn, ${f.turn ?? 180}deg)` : `${f.turn ?? 180}deg`, at = follows ? "at var(--mx, 50%) var(--my, 40vh)" : "";
  return f.how === "round" ? `radial-gradient(${at && `circle ${at}, `}${stops})` : f.how === "cone" ? `conic-gradient(from ${turn}${at && " " + at}, ${stops})` : `linear-gradient(${turn}, ${stops})`;
}

/* ---------- how a layer mixes with what's under it. Krita's names. ---------- */
export const BLENDS = { "": "Normal", multiply: "Multiply", darken: "Darken", "color-burn": "Color Burn", screen: "Screen", lighten: "Lighten", "color-dodge": "Color Dodge", overlay: "Overlay", "soft-light": "Soft Light", "hard-light": "Hard Light", difference: "Difference", exclusion: "Exclusion", hue: "Hue", saturation: "Saturation", color: "Color", luminosity: "Luminosity" };

/* ---------- shapes: a list of corners each, 0 to 100 across and down ---------- */
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2, i));
const polar = (n, r) => ring(n, (a, i) => [r(a, i) * Math.sin(a), -r(a, i) * Math.cos(a)]);
const fill = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y; return pts.map(p => [round((p[0] - x) / w * 100), round((p[1] - y) / h * 100)]); };   // stretched so it touches all four sides
const arc = (cx, cy, rx, ry, from, to, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
const flip = (v, k) => Math.sign(v) * Math.abs(v) ** k;
function moon() {   // a circle with a bite out of it
  const x = 24, r = 41, hit = (50 * 50 - r * r + x * x) / (2 * x), a = Math.acos(hit / 50) * 180 / Math.PI, b = Math.acos((hit - x) / r) * 180 / Math.PI;
  return fill([...arc(0, 0, 50, 50, a, 360 - a, 40), ...arc(x, 0, r, r, 360 - b, b, 30)]);
}
function cloud() {   // several circles, seen from the middle, with a flat bottom
  const puffs = [[-24, 6, 19], [-6, -10, 25], [20, -2, 21], [32, 12, 14], [-34, 13, 13], [0, 10, 18]];
  return fill(ring(110, a => { const dx = Math.sin(a), dy = -Math.cos(a), r = Math.max(...puffs.map(([x, y, q]) => { const b = x * dx + y * dy, c = x * x + y * y - q * q, d = b * b - c; return d < 0 ? 0 : b + Math.sqrt(d); })); return [r * dx, Math.min(r * dy, 24)]; }));
}
function stamp(n = 9) {   // little bites all the way around
  const side = at => Array.from({ length: n }, (_, i) => arc((i + .5) * 100 / n, 0, 32 / n, 32 / n, 180, 0, 6)).flat().map(at);
  return [...side(([x, y]) => [x, y]), ...side(([x, y]) => [100 - y, x]), ...side(([x, y]) => [100 - x, 100 - y]), ...side(([x, y]) => [y, 100 - x])].map(p => p.map(v => round(v)));
}
const jag = [3, 9, 1, 6, 0, 8, 4, 10, 2, 7, 1, 9, 5, 0, 8, 3, 10, 2, 6, 4];
export const SHAPES = {
  circle: ["Circle", () => fill(polar(72, () => 50))],
  egg: ["Egg", () => fill(ring(72, a => [Math.sin(a) * (43 - 8 * Math.cos(a)), -56 * Math.cos(a)]))],
  arch: ["Arch", () => [[0, 100], ...arc(50, 50, 50, 50, 180, 360, 36), [100, 100]].map(p => p.map(v => round(v)))],
  triangle: ["Triangle", () => [[50, 0], [100, 100], [0, 100]]],
  diamond: ["Diamond", () => [[50, 0], [100, 50], [50, 100], [0, 50]]],
  hexagon: ["Hexagon", () => [[25, 0], [75, 0], [100, 50], [75, 100], [25, 100], [0, 50]]],
  star: ["Star", () => fill(polar(10, (a, i) => i % 2 ? 21 : 50))],
  burst: ["Burst", () => fill(polar(32, (a, i) => i % 2 ? 37 : 50))],
  sparkle: ["Sparkle", () => fill(ring(80, a => [50 * flip(Math.sin(a), 3.4), -50 * flip(Math.cos(a), 3.4)]))],
  heart: ["Heart", () => fill(ring(72, a => [16 * Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]))],
  moon: ["Moon", moon],
  cloud: ["Cloud", cloud],
  blob: ["Blob", () => fill(polar(80, a => 40 + 6 * Math.sin(3 * a + 1) + 4 * Math.sin(5 * a) + 3 * Math.cos(2 * a)))],
  flower: ["Flower", () => fill(polar(96, a => 30 + 20 * Math.abs(Math.cos(3 * a)) ** .7))],
  speech: ["Speech bubble", () => [...arc(12, 14, 12, 14, 180, 270), ...arc(88, 14, 12, 14, 270, 360), ...arc(88, 66, 12, 14, 0, 90), [42, 80], [14, 100], [22, 80], ...arc(12, 66, 12, 14, 90, 180)].map(p => p.map(v => round(v)))],
  arrow: ["Arrow", () => [[0, 28], [58, 28], [58, 0], [100, 50], [58, 100], [58, 72], [0, 72]]],
  cross: ["Cross", () => [[33, 0], [67, 0], [67, 33], [100, 33], [100, 67], [67, 67], [67, 100], [33, 100], [33, 67], [0, 67], [0, 33], [33, 33]]],
  wavy: ["Wavy", () => { const wave = Array.from({ length: 41 }, (_, i) => [i * 2.5, round(5 + 5 * Math.sin(i / 40 * Math.PI * 6))]); return [...wave, ...wave.map(([x, y]) => [x, round(y + 90)]).reverse()]; }],
  stamp: ["Stamp", stamp],
  torn: ["Torn paper", () => [...jag.map((y, i) => [round(i * 100 / 19), y]), ...jag.map((y, i) => [round(i * 100 / 19), 100 - jag[(i + 7) % 20]]).reverse()]],
};
const corners = {};
export const shapePoints = name => SHAPES[name] && (corners[name] ||= SHAPES[name][1]());

/* ---------- soft edges, and outlines that follow the shape ---------- */
// A picture of where the layer shows: solid in the middle, fading out toward its edges.
export function softMask({ shape, soft, w, h, round: r = 0 }) {
  const p = Math.min(w, h) * soft / 400, W = round(w, 10), H = round(h, 10), pts = shapePoints(shape);
  const inner = pts ? `<polygon points="${pts.map(([x, y]) => `${round(p + x / 100 * (w - 2 * p), 10)},${round(p + y / 100 * (h - 2 * p), 10)}`).join(" ")}" filter="url(#b)"/>` : `<rect x="${round(p, 10)}" y="${round(p, 10)}" width="${round(w - 2 * p, 10)}" height="${round(h - 2 * p, 10)}" rx="${r}" filter="url(#b)"/>`;
  return svgURL(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><filter id="b" filterUnits="userSpaceOnUse" x="${-W}" y="${-H}" width="${3 * W}" height="${3 * H}"><feGaussianBlur stdDeviation="${round(p / 2)}"/></filter>${inner}</svg>`);
}
// The shade inside a hole, which makes it look deep. k: how much, 0 to 100. As CSS for something that covers it. Gradients, because those stay smooth while someone falls in.
export function pit({ shape, w, h, k }) {
  const m = Math.min(w, h), a = round(.25 + k / 180), pts = shape !== "circle" && shapePoints(shape), d = k / 60, soft = (from, much = 1) => [0, 1, 2, 3, 4, 5].map(i => `rgba(0, 0, 0, ${round(a * much * (i / 5) ** 2)}) ${from(i / 5)}`).join(", "); if (!k) return {};
  if (shape === "circle") return { background: `radial-gradient(${round(50 + 2 * d)}% ${round(50 + 5 * d)}% at 50% ${round(50 + 4 * d)}%, ${soft(t => round(100 - 46 * d * (1 - t)) + "%")})` };
  if (!pts) return { background: [["to top", .3, 1], ["to bottom", .16, .7], ["to left", .16, .7], ["to right", .16, .7]].map(([way, deep, much]) => `linear-gradient(${way}, ${soft(t => `calc(100% - ${round(m * deep * d * (1 - t))}px)`, much)})`).join(", ") };
  const W = round(w, 10), H = round(h, 10), e = round(m * .5, 10), edge = `M${-e} ${-e}H${round(W + e, 10)}V${round(H + e, 10)}H${-e}ZM${pts.map(([x, y]) => `${round(x / 100 * w, 10)} ${round(y / 100 * h, 10)}`).join("L")}Z`;
  return { background: `${svgURL(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><filter id="b" filterUnits="userSpaceOnUse" x="${-e}" y="${-e}" width="${W + 2 * e}" height="${H + 2 * e}"><feGaussianBlur stdDeviation="${round(m * .07 * d)}"/></filter><path d="${edge}" fill-rule="evenodd" opacity="${a}" transform="translate(0 ${round(m * .03 * d)})" filter="url(#b)"/></svg>`)} 0 0 / 100% 100% no-repeat` };
}
// Blurs what's there, then keeps everything the blur reached: an even, rounded outline around any shape. area is how far the layer reaches.
// thin: for letters. A blur reaches less far around something thin, so they need more of it.
export const rim = (id, size, color, area, thin) => `<filter id="${id}" filterUnits="userSpaceOnUse" x="${area.x}" y="${area.y}" width="${area.w}" height="${area.h}" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${round(size / (thin ? 1.45 : 1.65))}"/><feComponentTransfer result="far"><feFuncA type="linear" slope="24" intercept="-1.2"/></feComponentTransfer><feFlood flood-color="${color}"/><feComposite in2="far" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

/* ---------- backgrounds ----------
   A page's ground is { color, fade, pattern: { name, color, size }, picture: { src, w, how, size }, still, move, mouse, lamp }.
     move   { dir, pace }: the pattern and a picture that repeats drift that way, pace px a second
     mouse  { shift: how many px it moves along with the mouse, fade: the gradient follows it, light: { color, size } around it }
     lamp   { color, size, soft }: everything on the page is covered, except around the mouse
     paint  it's watercolor: see water.js
     gene   it's a living picture: see gene.js
   Without a ground, it's the site's own colors and stars. */
const tile = (inside, crisp) => c => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"${crisp ? ' shape-rendering="crispEdges"' : ""} fill="${c}" stroke="none">${inside.replaceAll("COLOR", c)}</svg>`;
const bubble = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`, heart = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 4C-2 -2 -10 -2 -10 5C-10 11 -3 14 0 18C3 14 10 11 10 5C10 -2 2 -2 0 4z"/>`, petal = (x, y) => ring(5, a => bubble(round(x + 5 * Math.sin(a)), round(y - 5 * Math.cos(a)), 3.6)).join("");
export const PATTERNS = {
  stars: ["Stars", tile('<path d="M12 8h4v4h4v4h-4v4h-4v-4H8v-4h4zM46 42h2v2h2v2h-2v2h-2v-2h-2v-2h2z"/>', true)],
  space: ["Night sky", tile([[5, 9, 1], [20, 30, .7], [33, 6, 1.4], [48, 22, .7], [58, 50, 1], [12, 52, 1.5], [40, 44, .6], [27, 58, .8], [60, 8, .6], [44, 60, 1.1]].map(q => bubble(...q)).join(""))],
  dots: ["Dots", tile(bubble(16, 16, 7) + bubble(48, 48, 7))],
  bubbles: ["Bubbles", tile('<g fill="none" stroke="COLOR" stroke-width="2"><circle cx="16" cy="18" r="10"/><circle cx="46" cy="44" r="13"/><circle cx="48" cy="12" r="5"/><circle cx="14" cy="50" r="6"/></g>')],
  checks: ["Checks", tile('<path d="M0 0h32v32H0zM32 32h32v32H32z"/>', true)],
  plaid: ["Gingham", tile('<path fill-opacity=".5" d="M0 0h32v64H0z"/><path fill-opacity=".5" d="M0 0h64v32H0z"/>', true)],
  stripes: ["Slanted stripes", tile('<path d="M0 32L32 0H64L0 64zM64 32V64H32z"/>')],
  bars: ["Upright stripes", tile('<path d="M0 0h32v64H0z"/>', true)],
  paper: ["Graph paper", tile('<path d="M0 0h64v2H0zM0 0h2v64H0zM0 32h64v1H0zM32 0h1v64h-1z"/>', true)],
  bricks: ["Bricks", tile('<path d="M0 0h64v3H0zM0 32h64v3H0zM14 0h3v32h-3zM46 32h3v32h-3z"/>', true)],
  zigzag: ["Zigzag", tile('<path d="M0 26L16 10L32 26L48 10L64 26V36L48 20L32 36L16 20L0 36zM0 58L16 42L32 58L48 42L64 58V68L48 52L32 68L16 52L0 68z"/><path d="M0 -6L16 -22L32 -6L48 -22L64 -6V4L48 -12L32 4L16 -12L0 4z"/>')],
  waves: ["Waves", tile('<path fill="none" stroke="COLOR" stroke-width="4" d="M-16 16C-10 4 -6 4 0 16S10 28 16 16S26 4 32 16S42 28 48 16S58 4 64 16S74 28 80 16M-16 48C-10 36 -6 36 0 48S10 60 16 48S26 36 32 48S42 60 48 48S58 36 64 48S74 60 80 48"/>')],
  scales: ["Scales", tile('<g fill="none" stroke="COLOR" stroke-width="3"><circle cx="32" cy="0" r="30"/><circle cx="0" cy="32" r="30"/><circle cx="64" cy="32" r="30"/><circle cx="32" cy="64" r="30"/></g>')],
  diamonds: ["Diamonds", tile('<path d="M32 0L64 32L32 64L0 32z"/>')],
  hearts: ["Hearts", tile(heart(17, 8, .9) + heart(47, 38, .9))],
  flowers: ["Flowers", tile(petal(16, 17) + petal(48, 48))],
  confetti: ["Confetti", tile('<path d="M6 8l8 4-2 4-8-4zM30 4l4 8-4 2-4-8zM50 12h9v4h-9zM12 34h4v9h-4zM34 28l8-4 2 4-8 4zM56 34l4 8-4 2-4-8zM22 54l8-3 1 4-8 3zM46 52h4v9h-4zM4 54l5 5-3 3-5-5z"/>')],
  crosses: ["Crosses", tile('<path d="M13 8h6v5h5v6h-5v5h-6v-5H8v-6h5zM45 40h6v5h5v6h-5v5h-6v-5h-5v-6h5z"/>', true)],
};
export const USUAL_GROUND = { color: "#8fa9d6", pattern: { name: "stars", color: "#c3d3f0", size: 64 } };   // what "no ground" looks like. Same as style.css.
export const patternURL = (name, color) => svgURL(PATTERNS[name][1](color));

// k: how big a screen pixel of the page is (1 on the real page, more or less when the editor zooms). zoom: how much the page shrank to fit, times k.
// roam: it moves and grows along with the page, see roam.js. How far is in --cx, --cy and --cz.
export function groundCSS(g, { k = 1, zoom = 1, art = s => s, roam = false } = {}) {
  const sized = v => roam ? `calc(${v}px * var(--cz, 1))` : v + "px", top = roam ? "calc(50% + var(--cx, 0px)) var(--cy, 0px)" : "50% 0"; if (!g) return { background: "var(--sky) var(--tile) " + top, backgroundSize: roam ? sized(64 * k) : k === 1 ? "" : 64 * k + "px" };   // patterns start from the middle, like the layers do, so they keep their place under them on any screen
  if (g.gene) g = { color: g.color || inkOf(g.gene.n, 0) }; else if (g.paint && g.paint.of !== "ground") g = { color: g.color || "#ffffff" };   // until it's there, and where it can't be
  const p = g.picture, layers = [], loose = g.move?.pace || g.mouse?.shift, mid = !loose ? top : roam ? "calc(50% + var(--cx, 0px) + var(--gx, 0px)) calc(var(--cy, 0px) + var(--gy, 0px))" : "calc(50% + var(--gx, 0px)) var(--gy, 0px)", light = g.mouse?.light;
  if (light?.size) layers.push(`radial-gradient(circle ${round(light.size * zoom)}px at var(--mx, 50%) var(--my, 40vh), ${light.color}, transparent)`);
  if (p?.src) { const w = round((p.w || 200) * (p.size ?? 100) / 100 * zoom), url = `url("${art(p.src)}")`; layers.push({ tile: `${url} ${mid} / ${sized(w)} auto`, once: `${url} ${top} / ${sized(w)} auto no-repeat`, cover: `${url} 50% 50% / cover no-repeat`, stretch: `${url} 0 0 / 100% 100% no-repeat` }[p.how || "tile"]); }
  if (g.pattern?.name && PATTERNS[g.pattern.name]) layers.push(`${patternURL(g.pattern.name, g.pattern.color || "#ffffff")} ${mid} / ${sized(round((g.pattern.size || 64) * zoom))}`);
  if (g.fade) layers.push(fadeCSS(g.fade, g.mouse?.fade));
  layers.push(g.color || "transparent");
  return { background: layers.join(", "), backgroundSize: "" };   // the last one is the color, which has to come last
}

// A living picture's six colors, and a gradient of them: what shows of one where it can't be drawn. n: its numbers, see gene.js.
export const inkOf = (n, i) => "#" + [0, 1, 2].map(k => Math.round(Math.max(0, Math.min(1, n?.[35 + i * 3 + k] || 0)) * 255).toString(16).padStart(2, "0")).join("");
export const geneCSS = n => `linear-gradient(135deg, ${[0, 1, 2, 3, 4, 5].map(i => n?.[71] === i + 1 ? "transparent" : inkOf(n, i)).join(", ")})`;

/* ---------- the CSS people type themselves ---------- */
// What in some CSS has to notice the mouse, as one selector: whatever has :hover or :active, and what gets a mouse pointer of its own. css: what scoped() made.
export function feeling(css) {
  const found = new Set(), over = []; let from = 0;
  for (const m of css.matchAll(/"[^"\n]*"|'[^'\n]*'|[{};]/g)) {
    if (m[0].length > 1) continue; const bit = css.slice(from, m.index).trim(), above = over.at(-1) || [""]; from = m.index + 1;
    if (m[0] === "{") {
      const here = bit.startsWith("@") ? above : (bit.match(/(\([^()]*\)|[^,(])+/g) || []).map(q => q.trim()).filter(Boolean).flatMap(q => above.map(a => q.includes("&") ? q.replaceAll("&", a) : over.length > 1 && a ? a + " " + q : q));
      over.push(here); for (const q of here) { const p = /^(.*?[\w)\]*-])(?=:(hover|active)\b)/.exec(q); if (p) found.add(p[1]); }
    } else { if (/^cursor\s*:/i.test(bit)) for (const q of above) found.add(q.replace(/:(hover|active|visited|focus)\b/g, "")); if (m[0] === "}") over.pop(); }
  }
  return [...found].filter(q => q && q !== ".page" && !q.includes("::") && q.split("(").length === q.split(")").length).join(", ");
}

// The next place in some CSS after a whole comment, quote or web address, or after just one letter. What's in those means nothing to the rest.
export function past(text, i, end = text.length) {
  const c = text[i];
  if (c === "/" && text[i + 1] === "*") { const q = text.indexOf("*/", i + 2); return q < 0 || q + 2 > end ? end : q + 2; }
  if (c === "\\") return Math.min(end, i + 2);
  if (c === '"' || c === "'") { for (let j = i + 1; j < end; j++) if (text[j] === "\\") j++; else if (text[j] === c) return j + 1; else if (text[j] === "\n") return j; return end; }
  if (/^url\(\s*[^\s"']/i.test(text.slice(i, i + 12)) && !/[\w-]/.test(text[i - 1] || "")) { const q = text.indexOf(")", i); return q < 0 ? end : Math.min(end, q + 1); }
  return i + 1;
}
export function strip(text) { let out = "", from = 0; for (let i = 0; i < text.length;) { const to = past(text, i); if (text.startsWith("/*", i)) { out += text.slice(from, i); from = to; } i = to; } return out + text.slice(from); }   // without the comments
// Makes typed CSS apply only inside its own layer or page (sel). Movements get their own names, so two layers can't mix theirs up.
// Gives back { css } or { problem }.
export function scoped(text, sel, id) {
  text = strip(text || ""); const { parts, problem, depth } = cut(text); if (problem) return { problem };
  if (depth) return { ...scoped(text + "\n" + "}".repeat(depth), sel, id), problem: "A { is missing its }." };   // someone's still typing: that shouldn't take the rest away
  const top = [], own = [], names = [];
  for (const raw of parts) {
    const p = raw.trim(); if (!p || p === ";") continue;
    const at = /^@([\w-]+)/.exec(p)?.[1]?.toLowerCase();
    if (["import", "charset", "namespace"].includes(at)) return { problem: `@${at} doesn't work here.` };
    if (at && /keyframes$/.test(at)) { const n = /^@[\w-]+\s+["']?([\w-]+)/.exec(p)?.[1]; if (!n) return { problem: "A movement needs a name after @keyframes." }; names.push(n); top.push(p); }
    else if (at === "font-face" || at === "property") top.push(p);
    else own.push(p.replace(/^(html|body|:root)(?=[\s,{.:#[>])/i, "&").replace(/([^;}])$/, "$1;"));
  }
  own.push(...lines(own, id === "page")); const mine = n => `${n}-${id}`, swap = s => names.reduce((t, n) => t.replace(new RegExp(`(?<![\\w-])${n.replace(/[-]/g, "\\-")}(?![\\w-])`, "g"), mine(n)), s);
  const css = [...own.length ? [`${sel} {\n${own.map(p => p.replace(/(animation(?:-name)?\s*:)([^;}]*)/gi, (_, a, b) => a + swap(b))).join("\n")}\n}`] : [], ...top.map(p => p.replace(/^(@[\w-]*keyframes\s+)["']?([\w-]+)["']?/i, (_, a, n) => a + mine(n)))].join("\n");
  return { css };
}
// Cuts CSS into its declarations and blocks, without looking into the blocks. depth: how many of those are still open at the end.
function cut(text) {
  let depth = 0, start = 0; const parts = [];
  for (let i = 0; i < text.length;) {
    const c = text[i], to = past(text, i);
    if (/["']/.test(c) && past(text.slice(0, to) + c, i) > to) return { problem: "A quote mark is missing its partner." };
    if (to > i + 1 && past(text.slice(0, to) + ")", i) > to) return { problem: "An address is missing its )." };
    if (c === "{") depth++;
    else if (c === "}") { if (--depth < 0) return { problem: "There's a } without a { before it." }; if (!depth) { parts.push(text.slice(start, i + 1)); start = i + 1; } }
    else if (c === ";" && !depth) { parts.push(text.slice(start, i + 1)); start = i + 1; }
    i = to;
  }
  return { parts: [...parts, text.slice(start)], depth };
}
/* The line under a text that's a link as a whole sits on the words in it, not on the link. So what someone says about the line under links (`a`), or under a layer, has to be said about those too.
   own: the parts of what they typed, page: whether that's about a page or about one layer. Gives back what to add. */
function lines(own, page) {
  const add = [], about = page ? /(^|[\s>+~])a(:[\w-]+(\([^()]*\))?)*$/ : /^&(:[\w-]+(\([^()]*\))?)*$/;
  const look = (parts, here) => {
    const says = parts.filter(p => /^\s*text-(decoration|underline)[\w-]*\s*:/i.test(p)).map(p => p.trim().replace(/;?$/, ";")).join(" "), those = says ? here.filter(q => about.test(q)) : [];
    if (those.length) { if (page) add.push(`${those.map(q => q + ":where(.go)").join(", ")} { text-decoration-line: none; }`); add.push(`${those.map(q => q + (page ? " :where(.look > .words)" : " > .words")).join(", ")} { ${says} }`); }
    for (const p of parts) {
      const i = p.indexOf("{"), head = p.slice(0, i).trim(); if (i < 0 || head.startsWith("@") || !/text-(decoration|underline)/i.test(p)) continue;
      look(cut(p.slice(i + 1, p.lastIndexOf("}"))).parts || [], (head.match(/(\([^()]*\)|[^,(])+/g) || []).flatMap(q => (q = q.trim(), here.length ? here.map(u => q.includes("&") ? q.replaceAll("&", u) : u === "&" ? q : u + " " + q) : [q])));
    }
  }; look(own, page ? [] : ["&"]); return add;
}
// The text of the site's own stylesheet, for what's drawn apart from the page: pictures of it (snap.js) and holes (hole.js).
let site = ""; export const siteCSS = () => site ||= [...document.styleSheets].filter(s => /\/style\.css(\?|$)/.test(s.href || "")).flatMap(s => [...s.cssRules].map(r => r.cssText)).join("\n");
export const fontFaces = fonts => (fonts || []).map(f => `@font-face { font-family: "${f.name}"; src: url("${f.src}"); font-display: swap; }`).join("\n");
