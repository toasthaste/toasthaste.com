/* Living pictures. Each one is a list of 80 numbers, drawn by one small program, and it never stops moving. Nobody draws them: they get bred. Pick the one you like best and it has
   children, which have the same numbers, a little off. After Karl Sims' "Artificial Evolution for Computer Graphics" (1991) and Scott Draves' Electric Sheep (1999).
   Only pages that have one load this. Without a graphics chip there's a still gradient in its colors instead (geneCSS in looks.js).

   A layer's or background's `gene` is { n: the numbers, speed: 1 is usual, mouse: how much it moves along with the mouse, 25 is usual }. The numbers:
     0 to 34    seven steps of five: which kind (see `if (k == 1)` and so on below), then a, b, c, d. Each step bends the space the picture is in a little more. c is how fast, and which way
     35 to 52   six colors, each as red, green and blue from 0 to 1
     53         how far away it's seen from. 54, 55: its middle. 56: how fast it moves
     57         how big the ring is that the lines are drawn along
     58 to 62   what of that bent space turns into color: stripes across, stripes down, rings, haze, lines
     63, 64     how often it goes through the six colors, and where it starts
     65 to 67   the lines: how dark they are, which color they glow in, and how much
     68, 69     which color it fades to at the edges, and how much
     70         0: the colors flow into each other, 1: hard edges
     71         which color is left out, 1 to 6: it's see-through there. 0: none
     72, 73     bumps: how much, and where the light comes from
     74, 75     dots, like in a newspaper: how much, and how big
     76 to 79   nothing yet
   They have to keep meaning the same thing forever, because pages and links are full of them. New ideas go at the end, where 0 has to mean "not there". */

export const SIZE = 80, STEPS = 7, INKS = 35;
const FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec4 G[${SIZE / 4}]; uniform vec2 res, mouse; uniform float time;
float g(int i) { return G[i / 4][i % 4]; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec3 ink(int i) { return vec3(g(35 + i * 3), g(36 + i * 3), g(37 + i * 3)); }
vec4 inks(float t, float wide) {   // the color there, and how much of the one that's left out is in it
  t = fract(t) * 6.; int i = int(t), j = (i + 1) % 6, none = int(g(71) + .5) - 1; float w = mix(.5, clamp(wide, .004, .5), g(70)), s = smoothstep(.5 - w, .5 + w, fract(t));
  return vec4(mix(ink(i), ink(j), s), (i == none ? 1. - s : 0.) + (j == none ? s : 0.));
}
vec2 nearest(vec2 p, float d, float t) {   // from the closest of many scattered spots
  vec2 i = floor(p), f = p - i, best = vec2(9); for (int k = 0; k < 9; k++) { vec2 e = vec2(k % 3 - 1, k / 3 - 1), h = i + e + d * 37.; vec2 q = e + .5 + .42 * sin(t + 6.28 * vec2(hash(h), hash(h + 7.7))) - f; if (dot(q, q) < dot(best, best)) best = q; } return -best;
}
void main() {
  vec2 z = (uv * 2. - 1.) * vec2(res.x / res.y, 1.) * g(53) + vec2(g(54), g(55)) + mouse * .25; float t = time * g(56), near = 1e3, sum = 0., r0 = length(z);
  for (int i = 0; i < ${STEPS}; i++) {
    int j = i * 5, k = int(g(j) + .5); if (k == 0) continue; float a = g(j + 1), b = g(j + 2), c = g(j + 3), d = g(j + 4);
    if (k == 1) z += a * sin(z.yx * b * 2. + t * c + d * 6.);   // waves
    else if (k == 2) z += a * (vec2(noise(z * b * 1.5 + d * 9. + t * c * .3), noise(z * b * 1.5 + d * 9. + 19. - t * c * .3)) - .5) * 2.4;   // lumps
    else if (k == 3) z = rot(abs(z) - a * .8, b * 1.6 + t * c * .12);   // folded twice
    else if (k == 4) z = z / max(dot(z, z), .03) * a * 1.4 + vec2(c, d - .5) * .5;   // inside out
    else if (k == 5) z = rot(z, a * 4. * exp(-length(z) * b) + t * c * .2);   // stirred
    else if (k == 6) z *= 1. + .8 * a * sin(length(z) * b * 5. - t * c * 1.5 + d * 6.);   // ripples
    else if (k == 7) { float r = length(z), n = floor(b * 4.) + 2., h = atan(z.y, z.x) + t * c * .08 + d * 6.; h = abs(mod(h, 6.28318 / n) - 3.14159 / n); z = r * vec2(cos(h), sin(h)) - vec2(a * .7, 0.); }   // a kaleidoscope
    else if (k == 8) z = vec2(log(length(z) + .02) * a * 1.6 + t * c * .15, abs(atan(z.y, z.x)) / 3.14159 * (floor(b * 2.) + 1.));   // a tunnel. abs: mirrored, or there'd be a hard cut on the left
    else if (k == 9) { vec2 q = z * (b + .4), id = floor(q + .5); z = (q - id) * (1. + a * (hash(id + d * 40.) - .5) * 3.); }   // tiles of all sizes
    else if (k == 10) { z = vec2(z.x * z.x - z.y * z.y, 2. * z.x * z.y) * (.4 + a * .6) + vec2(c * .8 + .15 * sin(t * .23), d * 1.4 - .7 + .15 * cos(t * .31)); z /= 1. + .08 * dot(z, z); }   // wrapped around twice, like Julia sets
    else if (k == 11) { vec2 q = nearest(z * (b + .5), d, t * c * .7); z = mix(z, q * 2.2, a); }   // cells
    else if (k == 12) { float n = 2.5 + b * 5.; z = mix(z, (floor(z * n) + .5) / n, step(.25, a)); }   // blocks
    else if (k == 13) { vec2 q = z * (b + .4) + vec2(0, t * c * .12), id = floor(q), p = q - id - .5 - .22 * (vec2(hash(id + d * 9.), hash(id + d * 9. + 5.)) - .5); float r = length(p) / (.16 + .2 * hash(id + 3.)), k2 = sqrt(max(0., 1. - r * r)); z = r < 1. ? z - p * a * 3.2 * k2 : z; }   // drops, each of them a lens
    near = min(near, abs(length(z) - g(57))); sum += exp(-4. * abs(z.x * z.y)) * .3;
  }
  float f = mix(sin(z.x * g(58) * 3. + z.y * g(59) * 3.) * .5, length(z) * .6, g(60)) + g(61) * sum + g(62) * log(near + .015) * .35, h = f * g(63) * .8 + g(64) + t * .02;
  vec4 q = inks(h, fwidth(h) * 6.); vec3 c = q.rgb; float glow = g(67) * .5 * exp(-near * 16.);
  if (g(72) > 0.) { vec2 s = clamp(vec2(dFdx(f), dFdy(f)) * res.y * .16, -3., 3.); vec3 n = normalize(vec3(-s, 1.)), l = normalize(vec3(cos(g(73) * 6.28), sin(g(73) * 6.28), .9)); float v = max(dot(n, l), 0.); c = c * mix(1., .35 + .95 * v, g(72)) + pow(max(dot(n, normalize(l + vec3(0, 0, 1))), 0.), 30.) * .55 * g(72); }
  c *= mix(1., smoothstep(0., .22, near), g(65) * .85); c += ink(int(g(66) * 5.9)) * glow;
  if (g(74) > 0.) { float size = mix(110., 26., g(75)), v = clamp(dot(c, vec3(.3, .59, .11)), 0., 1.), w; vec2 p = rot((uv - .5) * vec2(res.x / res.y, 1.) * size, .55); float r = length(fract(p) - .5) - .66 * sqrt(1. - v); w = size / res.y * .8; c = mix(c, mix(c * .45, min(c * 1.25 + .06, 1.), smoothstep(-w, w, r)), g(74)); }
  c = mix(c, ink(int(g(68) * 5.9)), smoothstep(.2, 2.2, r0) * g(69) * .8); float there = clamp(1. - q.a + glow, 0., 1.); o = vec4(clamp(c, 0., 1.) * there, there);
}`;
const VS = `#version 300 es
in vec2 a; out vec2 uv; void main() { uv = a * .5 + .5; gl_Position = vec4(a, 0, 1); }`;

/* ---------- drawing them ----------
   One canvas that nobody sees draws all of them, one after another, and each layer gets a copy of its own. Browsers allow only a few of these on a page, but copying is quick. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), less = matchMedia("(prefers-reduced-motion: reduce)"), FIRST = 5;   // FIRST: how many seconds in it starts. Some need a moment to unfold
let gpu = null, asked = null;   // what draws them, and the promise that it will be there
const pause = ms => new Promise(ok => setTimeout(ok, ms));
/* Whether they can be drawn here at all. Getting ready takes a moment, which the page shouldn't have to wait for. */
export const ready = () => asked ||= start().then(q => { gpu = q; for (const m of all) m.dirty = true; wake(); return !!q; });
async function start() {
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true }); if (!gl) return null; canvas.width = canvas.height = 64;
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); } gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p); gl.flush();
  const side = gl.getExtension("KHR_parallel_shader_compile"); if (side) while (!gl.isContextLost() && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) await pause(12); else await pause(160);   // asking too early would make everything wait for it
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.error("gene:", gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join("\n")); return null; }
  gl.useProgram(p); const at = Object.fromEntries(["G", "res", "mouse", "time"].map(n => [n, gl.getUniformLocation(p, n === "G" ? "G[0]" : n)])); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const me = { canvas, gl, at, lost: false }, again = () => { if (gpu === me) { gpu = asked = null; ready(); } };
  canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); me.lost = true; if (losses++ < 3) setTimeout(again, 1200); }); canvas.addEventListener("webglcontextrestored", again); return me;   // the browser may have needed it for something else
}
let losses = 0;
const able = () => !!gpu && !gpu.lost && !gpu.gl.isContextLost(), full = new Float32Array(SIZE);
// Draws one in the lower left corner of that canvas, w by h pixels.
function put(n, w, h, time, mouse = [0, 0]) {
  const { canvas: c, gl, at } = gpu; if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } full.fill(0); full.set(n.length > SIZE ? n.slice(0, SIZE) : n);
  gl.viewport(0, 0, w, h); gl.uniform4fv(at.G, full); gl.uniform2f(at.res, w, h); gl.uniform2f(at.mouse, ...mouse); gl.uniform1f(at.time, time); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// Copies it from there. more: it was drawn that many times as big, which makes it smoother.
function copy(x, w, h, more = 1) { const c = gpu.canvas; x.globalCompositeOperation = "copy"; x.imageSmoothingQuality = "high"; x.drawImage(c, 0, c.height - h * more, w * more, h * more, 0, 0, w, h); }
/* A still one, on a canvas of its own. Nothing, if there's no graphics chip, or before it's ready. */
export function pose(n, w, h, time = FIRST) { if (!able()) return null; const c = document.createElement("canvas"); c.width = w; c.height = h; put(n, w * 2, h * 2, time); copy(c.getContext("2d"), w, h, 2); return c; }

/* Copies of the same one are always at the same moment: in a hole and on the page behind it, or on two pages in a row. */
const clocks = new Map(), keyOf = g => (g.speed ?? 1) + "|" + (g.key || g.n.join());
function clockFor(key, had) { const c = clocks.get(key) || { t: had ? had.t : FIRST, at: 0 }; clocks.delete(key); clocks.set(key, c); if (clocks.size > 200) clocks.delete(clocks.keys().next().value); return c; }   // the one that hasn't been needed for the longest time goes
/* Starts one at the moment another one is at. So a child looks like its parent does right now, not like it did a minute ago. */
export const sameMoment = (g, as) => { const c = clocks.get(keyOf(as)); if (c && !clocks.has(keyOf(g))) clockFor(keyOf(g), c); };

const all = new Set(), mouse = { x: 0, y: 0, been: false }; let frame = 0, last = 0, much = 1.6e6, most = 6e6, usual = 16.7, trial = null, gaps = [], spent = 0, worked = 0, rest = 0, pauses = 5, given = 0;   // much: how many pixels may be worked out for each picture on screen, most: where that ends, worked: how many it really were
const still = () => less.matches || document.body.classList.contains("calm");
const sight = new IntersectionObserver(list => { for (const e of list) { const q = e.target.grown; if (q) { q.seen = e.isIntersecting; if (q.seen) q.dirty = true; } } wake(); }, { rootMargin: "60px" });
addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.been = true; }, { passive: true }); less.addEventListener("change", () => { for (const q of all) q.dirty = true; wake(); });
new MutationObserver(() => wake()).observe(document.body, { attributes: true, attributeFilter: ["class"] });   // the editor's pause button
const wake = () => { frame ||= requestAnimationFrame(tick); };
/* How sharp they are: more as long as that's no trouble, less when that helps. When it doesn't, something else is slow, or the browser shows fewer pictures a second to save power, and they stay sharp. */
function judge() {
  const cut = Math.floor(gaps.length / 9), list = gaps.sort((a, b) => a - b).slice(cut, -cut), avg = list.reduce((a, b) => a + b, 0) / list.length; gaps = []; spent = 0;
  if (trial) {
    const was = trial; trial = null; if (avg > was.avg * .85 && avg < was.avg * 1.25) { much = was.much; usual = Math.min(avg, 40); given = avg; rest = pauses *= 2; return; }   // no help: then it isn't their fault, and it takes a while before that's tried again
    if (avg <= was.avg * .85) most = Math.min(most, was.much * .8);   // much slower than before, though, says nothing: something else has changed
  }
  if (avg > Math.max(16.7, usual) * 1.3) { if ((rest-- <= 0 || avg > given * 1.25) && much > 1.5e5) { trial = { avg, much }; much = Math.min(much, worked) * .5; } } else { rest = 0; if (avg < usual * .8) usual = avg; else if (much < most) much = Math.min(most, much * 1.6); }
}

/* Keeps a picture alive on a canvas. get(): what it is right now, { n, speed, mouse }. whole: it's a background, so it doesn't have to be as sharp.
   Gives back { wake: something changed, need: a copy of it is on screen, so it has to go on even when it's out of sight itself, off, turns: how many times it was drawn }. It stops by itself when its canvas is gone. */
export function grow(canvas, get, { whole = false } = {}) {
  canvas.grown?.off(); ready().then(well => canvas.classList.toggle("flat", !well)); const me = { canvas, get, whole, late: !able(), turns: 0, x: canvas.getContext("2d"), seen: false, dirty: true, been: false, box: null, count: 0, lean: [0, 0], n: null, key: "", clock: null, drawn: false };
  me.off = () => { all.delete(me); sight.unobserve(canvas); if (canvas.grown === me) canvas.grown = null; }; me.wake = () => { me.dirty = true; wake(); }; me.asked = -1e9; me.need = () => { me.asked = performance.now(); if (!me.seen) wake(); }; canvas.grown = me; all.add(me); sight.observe(canvas); wake(); return me;
}
function sized(me) {   // how big it is on screen
  const r = me.canvas.getBoundingClientRect(), W = me.canvas.offsetWidth || r.width, H = me.canvas.offsetHeight || r.height; me.box = r; if (!r.width || !W) return; const seen = Math.min(devicePixelRatio || 1, 2) * Math.sqrt(r.width * r.height / (W * H)), k = Math.min(seen, 1600 / Math.max(W, H)), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k));
  if (!me.want || Math.abs(w / me.want[0] - 1) > .12 || Math.abs(h / me.want[1] - 1) > .12 || Math.abs(W / H - me.want[2]) > .01) { me.want = [w, h, W / H]; me.dirty = true; }
}
function tick(now) {
  frame = 0; const gap = now - last, dt = clamp(gap / 1000, 0, .05), hold = still(); last = now; if (!all.size) return; if (!able()) return void ready();
  const list = []; for (const q of all) { if (!q.canvas.isConnected) { if (q.been) q.off(); continue; } q.been = true; if (q.seen || now - q.asked < 300) list.push(q); } if (!list.length) return;
  if (!hold && gap < 1000) { spent += gap; if (gaps.push(gap) >= 36 || gaps.length > 8 && spent > 1500) judge(); }
  let area = 0, moving = false; worked = 0; for (const q of list) { if (!q.want || q.dirty || ++q.count % 12 === 0) sized(q); if (q.want) area += q.want[0] * q.want[1]; } const share = much / Math.max(1, area);   // how often each pixel can be worked out
  for (const q of list) {
    const g = q.get(); if (!g?.n || !q.want) continue; const speed = g.speed ?? 1, m = (g.mouse ?? 25) / 25, live = !hold && (speed !== 0 || m !== 0); if (g.n !== q.n || speed !== q.speed) { q.n = g.n; q.speed = speed; q.clock = clockFor(keyOf(g), q.clock); q.dirty = true; } if (!live && !q.dirty) continue;
    const { clock } = q; if (clock.at !== now) { clock.at = now; if (!hold) clock.t += dt * Math.min(speed, 3.5 / Math.max(.1, g.n[56])); }   // nothing should ever flash
    if (mouse.been && !hold && m) { const r = q.box, to = [Math.tanh((mouse.x - r.left - r.width / 2) / Math.max(120, r.width / 2)), -Math.tanh((mouse.y - r.top - r.height / 2) / Math.max(120, r.height / 2))], k = q.drawn ? 1 - Math.exp(-dt * 6) : 1; for (const i of [0, 1]) q.lean[i] += (to[i] * m - q.lean[i]) * k; } else if (!m) q.lean = [0, 0];
    const more = share >= 4 || !live ? 2 : 1, k = live ? Math.min(1, Math.sqrt(share)) : 1, w = Math.max(2, Math.round(q.want[0] * k)), h = Math.max(2, Math.round(q.want[1] * k)), c = q.canvas; if (Math.abs(w / c.width - 1) > .04 || Math.abs(h / c.height - 1) > .04 || !q.drawn) { c.width = w; c.height = h; }
    put(g.n, c.width * more, c.height * more, clock.t, q.lean); copy(q.x, c.width, c.height, more); q.dirty = false; q.turns++; q.told?.(); worked += c.width * c.height * more * more; if (!q.drawn) { q.drawn = true; c.dispatchEvent(new Event("drawn")); } if (q.late) { q.late = false; c.animate([{ opacity: 0 }, { opacity: 1 }], 350); } if (live) moving = true;
  }
  if (moving) wake();
}

/* ---------- as a page's background ----------
   Works like the watercolor in water.js, so live.js, layout.js and snap.js can treat both the same. */
export function makeGround(host) {
  const canvas = document.createElement("canvas"); canvas.className = "water growing"; canvas.setAttribute("aria-hidden", "true"); let gene = null, from = null, t0 = 0, secs = 0, now = null; host.prepend(canvas);
  const mixed = () => { const k = clamp((performance.now() - t0) / 1000 / secs, 0, 1), e = k * k * (3 - 2 * k); if (k === 1) { from = null; return gene; } return { ...gene, key: "from " + from.key, n: between(from.n, gene.n, e) }; };
  const W = { canvas, grows: true, stuck: false, set(g, color, { slowly } = {}) {
    const same = gene && JSON.stringify(g) === JSON.stringify(gene); if (same) { gene = g; return false; } from = slowly && gene ? { n: (now || gene).n, key: gene.n.join() } : null; if (from) { t0 = performance.now(); secs = Math.max(.3, slowly.secs || 1.5); } gene = g; me.wake(); return true;
  }, step: () => false, picture: () => canvas, move(to) { to.prepend(canvas); me.wake(); }, off() { me.off(); canvas.remove(); } };
  const me = grow(canvas, () => now = from ? mixed() : gene, { whole: true }); me.told = () => { W.stuck = true; }; return W;
}
// Somewhere on the way from one to the other. What can't be in between, like which steps there are, changes halfway, while that step does nothing.
export function between(a, b, e) {
  const n = Array.from({ length: SIZE }, (_, i) => (a[i] || 0) + ((b[i] || 0) - (a[i] || 0)) * e);
  for (let j = 0; j < STEPS * 5; j += 5) if (a[j] !== b[j]) { const side = e < .5 ? a : b, k = Math.abs(e - .5) * 2; for (let i = 0; i < 5; i++) n[j + i] = side[j + i] || 0; n[j + 1] *= k; if ([3, 4, 7, 8, 9, 10, 12].includes(side[j])) n[j + 1] = side[j + 1]; }
  n[71] = (e < .5 ? a : b)[71] || 0; return n;
}

/* ---------- breeding ---------- */
const R = (a = 0, b = 1) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], odds = k => Math.random() < k;
export function oklch(L, C, h) { const a = C * Math.cos(h), b = C * Math.sin(h), l = (L + .3963 * a + .2158 * b) ** 3, m = (L - .1056 * a - .0639 * b) ** 3, s = (L - .0895 * a - 1.2915 * b) ** 3, g = v => v <= .0031 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055; return [4.0767 * l - 3.3077 * m + .2310 * s, -1.2684 * l + 2.6098 * m - .3413 * s, -.0042 * l - .7034 * m + 1.7076 * s].map(v => clamp(g(Math.max(0, v)), 0, 1)); }
export function someInks() {   // six colors that go together, from dark to light and back
  const h = R(0, 6.28), way = pick([[0, .3, .6, .9, 1.2, .5], [0, .2, 3.1, 3.3, .1, 2.9], [0, 2.1, 4.2, .2, 2.3, 4.0], [0, .5, 1, 3.6, 3.9, .3], [0, 0, .1, .1, 3.14, 0]]), L = pick([[.2, .42, .62, .82, .95, .5], [.95, .85, .7, .55, .32, .75], [.25, .7, .35, .9, .5, .8], [.12, .2, .5, .75, .97, .3]]), C = R(.04, .23);
  return L.flatMap((l, i) => oklch(l, C * (1 - .6 * Math.abs(l - .6) / .4) * R(.8, 1.3), h + way[i]));
}
const KINDS = [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 5, 5, 5, 5, 6, 6, 7, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13, 13, 13], step = () => [pick(KINDS), R(.15, 1), R(.3, 1.8), R(-1, 1), R()], short = n => Array.from(n, v => Math.round(v * 1000) / 1000);
/* One nobody has seen before. */
export function fresh() {
  const n = new Array(SIZE).fill(0), many = 2 + Math.floor(R(0, 5)), set = (at, list) => list.forEach((v, i) => n[at + i] = v); for (let i = 0; i < many; i++) set(i * 5, step()); set(INKS, someInks());
  set(53, [R(.8, 2.6), R(-.4, .4), R(-.4, .4), R(.3, 1), R(0, 1.2), R(.2, 1.6), R(.2, 1.6), R(), R(0, 1), R(-1, 1), R(.25, 1.1), R(), R() ** 1.5, R(), R(), R(), odds(.4) ? R(0, .8) : 0, odds(.3) ? R(.5, 1) : 0, 0, odds(.4) ? R(.25, 1) : 0, R(), odds(.12) ? R(.4, 1) : 0, R()]); return short(n);
}
// Which numbers belong to what, for keeping some of it the same.
const COLOR = i => i >= INKS && i < 53 || [64, 66, 68].includes(i), MOVE = i => i === 56 || i < INKS && i % 5 === 3;
/* The same, a little off. wild: 0 to 1. keep: { color, shape, move } stay as they are. */
export function child(mom, wild = .3, keep = {}) {
  const n = Array.from({ length: SIZE }, (_, i) => mom[i] || 0), nudge = (i, much, a, b) => { n[i] = clamp(n[i] + (R() + R() - 1) * wild * much, a, b); }, free = i => !(COLOR(i) ? keep.color : MOVE(i) ? keep.move : keep.shape);
  for (let i = 0; i < 70; i++) if (!(i < INKS && i % 5 === 0) && (i < INKS || i > 52) && free(i) && odds(.35 + wild * .5)) n[i] += (R() + R() - 1) * wild * (i === 53 ? .8 : .55);
  if (!keep.shape) {
    const any = () => Math.floor(R(0, STEPS)) * 5; if (odds(wild * .9)) { const at = any(), q = step(); if (keep.move) q[3] = n[at + 3]; q.forEach((v, i) => n[at + i] = v); }
    if (odds(wild * .35)) { const a = any(), b = any(); for (let i = 0; i < 5; i++) [n[a + i], n[b + i]] = [n[b + i], n[a + i]]; } if (odds(wild * .3)) n[any()] = 0;
    for (const [i, on] of [[70, .25], [72, .25], [74, .1]]) if (odds(wild * on)) n[i] = n[i] ? 0 : R(.3, 1); else if (n[i]) nudge(i, .6, 0, 1); if (n[72]) nudge(73, .5, 0, 1); if (n[74]) nudge(75, .5, 0, 1);
  }
  if (!keep.color) { if (odds(wild * .5)) someInks().forEach((v, i) => n[INKS + i] = v); else for (let i = INKS; i < 53; i++) nudge(i, .25, 0, 1); }
  for (const i of [60, 65, 66, 67, 68, 69]) n[i] = clamp(n[i], 0, 1); n[53] = clamp(n[53], .3, 5); n[56] = clamp(n[56], 0, 2.5); return short(n);
}
/* A child of two: every step comes from one of them, and so do the colors, unless they mix. */
export function mixed(mom, dad, wild = .3) {
  const n = Array.from({ length: SIZE }, (_, i) => (odds(.5) ? mom : dad)[i] || 0); for (let j = 0; j < INKS; j += 5) { const q = odds(.5) ? mom : dad; for (let i = 0; i < 5; i++) n[j + i] = q[j + i] || 0; }
  const k = pick([0, 0, 1, 1, R(.3, .7)]); for (let i = INKS; i < 53; i++) n[i] = (mom[i] || 0) * (1 - k) + (dad[i] || 0) * k; n[71] = 0; return child(n, wild * .4);
}

/* A quick look at one, to leave out the ones that are only noise, or nearly one color. Higher is better. */
const TINY = 40; let sheet = null;
function looks(n) {
  sheet ||= (() => { const c = document.createElement("canvas"); c.width = c.height = TINY; return c.getContext("2d", { willReadFrequently: true }); })(); put(n, TINY, TINY, FIRST); copy(sheet, TINY, TINY); const px = sheet.getImageData(0, 0, TINY, TINY).data; let s = 0, s2 = 0, e = 0, many = 0; const v = i => px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11;
  for (let y = 0; y < TINY - 1; y++) for (let x = 0; x < TINY - 1; x++) { const i = (y * TINY + x) * 4, a = v(i); s += a; s2 += a * a; e += Math.abs(a - v(i + 4)) + Math.abs(a - v(i + TINY * 4)); many++; }
  const dev = Math.sqrt(Math.max(0, s2 / many - (s / many) ** 2)), rough = e / many / 2 / (dev + 1); return (dev < 14 ? dev / 14 - 1 : 0) - Math.max(0, rough - .55) * 3 - (rough < .06 ? .5 : 0) + Math.min(dev, 60) / 200;
}
/* The best of a few tries, how many times over. */
export const best = (make, many, tries = 4) => Array.from({ length: many }, () => { if (!able()) return make(); let top = null, score = -99; for (let i = 0; i < tries; i++) { const n = make(), s = looks(n); if (s > score) { top = n; score = s; } } return top; });
