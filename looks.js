/* The lists of what a layer or background can look like, and how each becomes CSS.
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
export function fadeCSS(f) {
  const stops = f.stops.map(([c, at]) => `${c} ${round(at)}%`).join(", "), turn = f.turn ?? 180;
  return f.how === "round" ? `radial-gradient(${stops})` : f.how === "cone" ? `conic-gradient(from ${turn}deg, ${stops})` : `linear-gradient(${turn}deg, ${stops})`;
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
// Blurs what's there, then keeps everything the blur reached: an even, rounded outline around any shape. area is how far the layer reaches.
// thin: for letters. A blur reaches less far around something thin, so they need more of it.
export const rim = (id, size, color, area, thin) => `<filter id="${id}" filterUnits="userSpaceOnUse" x="${area.x}" y="${area.y}" width="${area.w}" height="${area.h}" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${round(size / (thin ? 1.45 : 1.65))}"/><feComponentTransfer result="far"><feFuncA type="linear" slope="24" intercept="-1.2"/></feComponentTransfer><feFlood flood-color="${color}"/><feComposite in2="far" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

/* ---------- movement ----------
   A layer's fx is a list of { do, secs, by, back, way, of, pace, on: "hover", src }, only what's different from usual.
   keys: what happens over one round. --by is how much. how: the rest of the CSS animation.
   only "hover": it's a change while the mouse is on the layer, not a movement. */
export const MOVES = {
  spin: { label: "Spin", secs: 6, back: true, keys: "to { rotate: 360deg }", how: "linear infinite" },
  wobble: { label: "Wobble", secs: .8, by: 6, most: 45, unit: "°", keys: "from { rotate: calc(var(--by) * -1deg) } to { rotate: calc(var(--by) * 1deg) }", how: "ease-in-out infinite alternate" },
  float: { label: "Float up and down", secs: 1.8, by: 14, most: 200, unit: "px", keys: "from { translate: 0 calc(var(--by) * .5px) } to { translate: 0 calc(var(--by) * -.5px) }", how: "ease-in-out infinite alternate" },
  sway: { label: "Sway side to side", secs: 1.8, by: 20, most: 300, unit: "px", keys: "from { translate: calc(var(--by) * -.5px) 0 } to { translate: calc(var(--by) * .5px) 0 }", how: "ease-in-out infinite alternate" },
  pulse: { label: "Grow and shrink", secs: .9, by: 12, most: 200, unit: "%", keys: "to { scale: calc(1 + var(--by) / 100) }", how: "ease-in-out infinite alternate" },
  bounce: { label: "Bounce", secs: .9, by: 40, most: 400, unit: "px", keys: "from, to { translate: 0 0; animation-timing-function: cubic-bezier(.2, .6, .4, 1) } 50% { translate: 0 calc(var(--by) * -1px); animation-timing-function: cubic-bezier(.6, 0, .8, .4) }", how: "infinite" },
  shake: { label: "Shake", secs: .4, by: 5, most: 60, unit: "px", keys: "0%, 100% { translate: 0 0 } 20% { translate: calc(var(--by) * -1px) calc(var(--by) * .4px) } 40% { translate: calc(var(--by) * .9px) calc(var(--by) * -.6px) } 60% { translate: calc(var(--by) * -.7px) calc(var(--by) * -.4px) } 80% { translate: calc(var(--by) * .8px) calc(var(--by) * .7px) }", how: "linear infinite" },
  blink: { label: "Blink", secs: 1, least: .7, keys: "50% { opacity: 0 }", how: "steps(1) infinite" },   // never faster than 3 flashes a second
  rainbow: { label: "Rainbow", secs: 5, least: 1, of: true, keys: "to { filter: hue-rotate(360deg) }", how: "linear infinite" },
  scroll: { label: "Scrolling text", pace: 90, ways: { left: "To the left", right: "To the right", up: "Upwards" }, for: ["text", "box"] },
  fly: { label: "Fly across the page", secs: 12, ways: { right: "To the right", left: "To the left" }, keys: "from { translate: var(--from) 0 } to { translate: var(--to) 0 }", how: "linear infinite" },
  grow: { label: "Grow", by: 15, most: 200, least_by: -90, unit: "%", only: "hover" },
  see: { label: "Turn see-through", by: 40, most: 100, unit: "%", only: "hover" },
  appear: { label: "Appear", only: "hover" },
  swap: { label: "Change to another picture", only: "hover", for: ["image"] },
};
const INKS = ["#f03", "#f70", "#dc0", "#0b3", "#07f", "#a2f", "#f03"];
const inks = what => INKS.map((c, i) => `${round(i * 100 / 6)}% { ${what}: ${c} }`).join(" ");
const OTHER = {   // the ones that go on the words or the fill
  ink: inks("color"), fill: inks("background-color"),
  left: "from { translate: var(--room) 0 } to { translate: -100% 0 }", right: "from { translate: -100% 0 } to { translate: var(--room) 0 }", up: "from { translate: 0 var(--room) } to { translate: 0 -100% }",
};
export const KEYFRAMES = [...Object.entries(MOVES).filter(([, m]) => m.keys).map(([k, m]) => [k, m.keys]), ...Object.entries(OTHER)].map(([k, keys]) => `@keyframes fx-${k} { ${keys} }`).join("\n")
  + "\n@media (prefers-reduced-motion: reduce) { .page .piece, .page .piece * { animation: none !important; } }";   // for people whose computer is set to show less movement
export const usual = (f, k) => f[k] ?? MOVES[f.do][k];
export const rainbowOf = (it, f) => f.of || (it.kind === "text" ? "words" : it.kind === "box" ? "fill" : "all");
const speed = f => Math.max(MOVES[f.do].least || .1, usual(f, "secs"));

// What a movement looks like as CSS: { on: "wrap", "words" or "look", css, hover } where hover is only while the mouse is on it.
export function moveCSS(it, f) {
  const m = MOVES[f.do], by = usual(f, "by"); if (!m) return null;
  if (f.do === "grow") return { on: "wrap", css: { transition: "scale .2s" }, hover: { scale: round(1 + by / 100) } };
  if (f.do === "see") return { on: "wrap", css: { transition: "opacity .2s" }, hover: { opacity: round(1 - by / 100) } };
  if (f.do === "appear") return { on: "wrap", css: { opacity: 0, transition: "opacity .2s" }, hover: { opacity: 1 } };
  if (f.do === "swap") return null;
  const of = f.do === "rainbow" ? rainbowOf(it, f) : "", name = f.do === "scroll" ? f.way || "left" : of === "words" ? "ink" : of === "fill" ? "fill" : f.do;
  const run = f.do === "scroll" ? `fx-${name} var(--secs, 10s) linear infinite` : `fx-${name} ${speed(f)}s ${m.how}${f.back ? " reverse" : ""}`;
  return { on: of === "words" || f.do === "scroll" ? "words" : of === "fill" ? "look" : "wrap", run, vars: by !== undefined ? { "--by": by } : {}, whenHover: f.on === "hover" };
}
// The same thing as text someone can change by hand.
export function moveAsText(it, f) {
  const m = moveCSS(it, f); if (!m?.run) return m ? `transition: all .2s;\n&:hover {\n${Object.entries(m.hover).map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}` : "";
  const name = /^fx-(\w+)/.exec(m.run)[1], keys = (MOVES[name]?.keys || OTHER[name]).replace(/var\(--by\)/g, usual(f, "by")).replace(/calc\((-?[\d.]+) \* (-?[\d.]+)(px|deg)\)/g, (_, a, b, u) => round(a * b) + u).replace(/calc\(1 \+ (-?[\d.]+) \/ 100\)/g, (_, a) => round(1 + a / 100));
  const run = `animation: ${m.run.replace("fx-", "")};`;
  return (m.whenHover ? `&:hover { ${run} }` : run) + `\n@keyframes ${name} {\n  ${keys.replace(/\} /g, "}\n  ")}\n}`;
}

/* ---------- backgrounds ----------
   A page's ground is { color, fade, pattern: { name, color, size }, picture: { src, w, how, size }, still }.
   Without one, it's the site's own colors and stars. */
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
export function groundCSS(g, { k = 1, zoom = 1, art = s => s } = {}) {
  if (!g) return { background: "var(--sky) var(--tile) 50% 0", backgroundSize: k === 1 ? "" : 64 * k + "px" };   // patterns start from the middle, like the layers do, so they keep their place under them on any screen
  const p = g.picture, layers = [];
  if (p?.src) { const w = round((p.w || 200) * (p.size ?? 100) / 100 * zoom), url = `url("${art(p.src)}")`; layers.push({ tile: `${url} 50% 0 / ${w}px auto`, once: `${url} 50% 0 / ${w}px auto no-repeat`, cover: `${url} 50% 50% / cover no-repeat`, stretch: `${url} 0 0 / 100% 100% no-repeat` }[p.how || "tile"]); }
  if (g.pattern?.name && PATTERNS[g.pattern.name]) layers.push(`${patternURL(g.pattern.name, g.pattern.color || "#ffffff")} 50% 0 / ${round((g.pattern.size || 64) * zoom)}px`);
  if (g.fade) layers.push(fadeCSS(g.fade));
  layers.push(g.color || "transparent");
  return { background: layers.join(", "), backgroundSize: "" };   // the last one is the color, which has to come last
}

/* ---------- the CSS people type themselves ---------- */
// Makes typed CSS apply only inside its own layer or page (sel). Movements get their own names, so two layers can't mix theirs up.
// Gives back { css } or { problem }.
export function scoped(text, sel, id) {
  text = (text || "").replace(/\/\*[\s\S]*?(\*\/|$)/g, "");
  let depth = 0, quote = "", start = 0; const parts = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") { i++; continue; }
    if (quote) { if (c === quote) quote = ""; else if (c === "\n") return { problem: "A quote mark is missing its partner." }; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === "{") depth++;
    else if (c === "}") { if (--depth < 0) return { problem: "There's a } without a { before it." }; if (!depth) { parts.push(text.slice(start, i + 1)); start = i + 1; } }
    else if (c === ";" && !depth) { parts.push(text.slice(start, i + 1)); start = i + 1; }
  }
  if (quote) return { problem: "A quote mark is missing its partner." };
  if (depth) return { problem: "A { is missing its }." };
  parts.push(text.slice(start));
  const top = [], own = [], names = [];
  for (const raw of parts) {
    const p = raw.trim(); if (!p || p === ";") continue;
    const at = /^@([\w-]+)/.exec(p)?.[1]?.toLowerCase();
    if (["import", "charset", "namespace"].includes(at)) return { problem: `@${at} doesn't work here.` };
    if (at && /keyframes$/.test(at)) { const n = /^@[\w-]+\s+["']?([\w-]+)/.exec(p)?.[1]; if (!n) return { problem: "A movement needs a name after @keyframes." }; names.push(n); top.push(p); }
    else if (at === "font-face" || at === "property") top.push(p);
    else own.push(p.replace(/^(html|body|:root)(?=[\s,{.:#[>])/i, "&"));
  }
  const mine = n => `${n}-${id}`, swap = s => names.reduce((t, n) => t.replace(new RegExp(`(?<![\\w-])${n.replace(/[-]/g, "\\-")}(?![\\w-])`, "g"), mine(n)), s);
  const css = [...own.length ? [`${sel} {\n${own.map(p => p.replace(/(animation(?:-name)?\s*:)([^;}]*)/gi, (_, a, b) => a + swap(b))).join("\n")}\n}`] : [], ...top.map(p => p.replace(/^(@[\w-]*keyframes\s+)["']?([\w-]+)["']?/i, (_, a, n) => a + mine(n)))].join("\n");
  return { css };
}
export const fontFaces = fonts => (fonts || []).map(f => `@font-face { font-family: "${f.name}"; src: url("${f.src}"); font-display: swap; }`).join("\n");
