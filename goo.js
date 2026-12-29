/* Bends pictures, drawings and words: jelly, smears, drips, ripples and so on. moves.js has the list of them, live.js knows what's set off, snap.js takes the pictures.

   A layer that's being bent gets a canvas on top, with room around it, where the graphics chip draws the layer's picture. The layer itself is still there but can't be seen, so links and
   clicks keep working. As soon as nothing's bent anymore, the layer itself shows again. Only pages that use this load it, and without a graphics chip layers just look normal.

   Everything is measured in page units along the layer's own sides, from its middle: after it was stretched, before it was turned. */

import { MOVES, usual, wayOf, steered, toward, gooRoom, mousy, spell, ONCE } from "./moves.js?v=8";
import { snapLayer } from "./snap.js?v=8";
import { playMoving } from "./gif.js?v=8";

const MOST = 10, AREA = 2.6e6;   // browsers allow about 16 of these canvases on a page, phones only 8
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), D = Math.PI / 180, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- for the graphics chip ----------
   This runs for every pixel, backwards: p starts as the spot that's being drawn, and ends up as the spot its color comes from. So the outermost movement goes first.
   A is how strong it is right now (0 to 1), its own clock, how much, and its size. B is its direction, and the spot it's about. */
const WARP = {
  blob: "vec2 n = wander(p / A.w, A.y); n += .5 * wander(p / A.w * 1.9 + n * 2., 4. - A.y * 1.3); p += n * A.z * A.w * 1.2 * A.x; light += (n.x - n.y) * .35 * A.z * A.x;",
  melt: "vec2 e = vec2(-B.y, B.x); float H = dot(abs(B.xy), h), a = dot(p, B.xy); p -= B.xy * drips(dot(p, e) / A.w, A.y, A.x) * A.z * smoothstep(-H, H, a);",
  pond: "vec2 c = 1. / vec2(textureSize(MAP, 0)), u = p / (2. * far) + .5, s = vec2(texture(MAP, u + vec2(c.x, 0)).x - texture(MAP, u - vec2(c.x, 0)).x, texture(MAP, u + vec2(0, c.y)).x - texture(MAP, u - vec2(0, c.y)).x); p += s * A.z * 30.; light += clamp(dot(s, vec2(-.6, -.8)) * 1.6, -.5, .5) * min(1., A.z * 2.);",
  shiver: "float s = floor(A.y) * 17.; p += (vec2(noise(p / A.w + s), noise(p / A.w + s + 40.)) - .5) * 2. * A.z * A.x;",
  swirl: "vec2 d = p - B.zw; float r = max(0., 1. - length(d) / A.w), a = A.z * A.x * r * r; p = B.zw + mat2(cos(a), -sin(a), sin(a), cos(a)) * d;",
  flag: "vec2 e = vec2(-B.y, B.x); float H = dot(abs(B.xy), h), u = dot(p, B.xy) + H, w = (u / A.w - A.y) * 6.2832, g = smoothstep(0., H * 1.2, u) * A.z * A.x; p += e * sin(w) * g * dot(abs(e), h) * 2.; light -= cos(w) * g * 1.3;",
  bulge: "vec2 d = p - B.zw; float r = length(d) / A.w; if (r < 1.) p = B.zw + d * (1. - A.z * A.x * pow(1. - r * r, 2.));",
  split: "apart += B.xy * A.z * A.x;",
  glitch: "float T = floor(A.y * 9.), on = step(.4, hash(vec2(floor(A.y * 1.6), 3.))) * A.x, row = floor(p.y / A.w + 3. * hash(vec2(T, 1.))); p.x += step(.55, hash(vec2(row * 1.7, T + 9.))) * (hash(vec2(row, T)) - .5) * 2. * A.z * on; apart += vec2(A.z * .3 * on * (hash(vec2(T, 5.)) - .3), 0);",
  pixel: "float b = max(A.z * A.x, 1. / dots); p = (floor(p / b) + .5) * b; lod = max(lod, log2(b * float(textureSize(pic, 0).x) / (frame.z * stretch.x)));",
  smear: "p += texture(MAP, p / (2. * far) + .5).xy;",
  push: "p += texture(MAP, p / (2. * far) + .5).xy * A.x;",
};
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 spot; out vec4 o; uniform sampler2D pic, gif, clip; uniform vec2 h, far, stretch; uniform vec4 frame, gifAt; uniform float dots;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float hills(vec2 p) { return noise(p) * .62 + noise(p * 2.03 + 9.) * .26 + noise(p * 4.1 + 21.) * .12; }
vec2 wander(vec2 p, float t) { return vec2(hills(p + vec2(0, t)), hills(p + vec2(5.2 - t, 1.3))) - .5; }
float drips(float c, float t, float k) {   // how long it has become here, 0 to 1. t under 0: something set it off, and they start one after another
  float m = .16 * noise(vec2(c * .8, 3.)) * k;
  for (int j = -1; j <= 1; j++) { float i = floor(c) + float(j), r = hash(vec2(i, 7.)), x = abs(c - i - .5 - .4 * (hash(vec2(i, 9.)) - .5)) / (.26 + .2 * hash(vec2(i, 5.))), g = t < 0. ? smoothstep(r * .5, 1., k) : k * (.2 + .8 * (.5 - .5 * cos(6.2832 * (t + r)))); if (x < 1.) m = max(m, (.3 + .7 * hash(vec2(i, 2.))) * g * sqrt(1. - x * x * x)); }
  return m;
}
`;
const code = (list, { gif, clip, mesh }) => {
  const own = list.some(q => q.do === "pixel" || q.do === "glitch"), warps = list.map((q, i) => [q, i]).filter(([q]) => WARP[q.do]).reverse().map(([q, i]) => `{ ${WARP[q.do].replace(/\bA\b/g, `A[${i}]`).replace(/\bB\b/g, `B[${i}]`).replace(/\bMAP\b/g, "map" + i)} }`).join("\n  ");
  return `${HEAD}uniform vec4 A[${Math.max(1, list.length)}], B[${Math.max(1, list.length)}];
${list.map((q, i) => MOVES[q.do].map ? `uniform sampler2D map${i};\n` : "").join("")}float lod = 0., light = 0.; vec2 apart = vec2(0);
vec4 look(vec2 p) {
  vec2 u = (p / stretch - frame.xy) / frame.zw; vec4 c = ${own ? "textureLod(pic, u, lod) * step(0., min(min(u.x, u.y), 1. - max(u.x, u.y)))" : "texture(pic, u, -.8)"};   // very blurry copies of a picture bleed over its edges
  ${gif ? `vec2 g = (p / stretch - gifAt.xy) / gifAt.zw, e = min(g, 1. - g) * gifAt.zw * stretch * dots; vec4 m = texture(gif, g) * clamp(min(e.x, e.y) + .5, 0., 1.)${clip ? " * texture(clip, u).a" : ""}; c = c * (1. - m.a) + m;` : ""}
  return c;
}
void main() {
  vec2 p = spot;
  ${warps}
  vec4 c = look(p);
  if (dot(apart, apart) > 0.) { vec4 r = look(p + apart), b = look(p - apart); float a = max(c.a, max(r.a, b.a)), back = 1. - dot(r.rgb + c.rgb + b.rgb, vec3(1)) / max(3. * (r.a + c.a + b.a), .001); c = vec4(vec3(r.r, c.g, b.b) + (a - vec3(r.a, c.a, b.a)) * back, a); }   // dark letters get colored edges too
  o = vec4(clamp(c.rgb + c.a * light, 0., c.a), c.a);
}`;
};
const FLAT = `#version 300 es
in vec2 a; out vec2 spot; uniform vec2 far, off; void main() { spot = a * far + off; gl_Position = vec4(a.x, -a.y, 0, 1); }`;
const NET = `#version 300 es
in vec4 a; out vec2 spot; uniform vec2 far, off; void main() { spot = a.zw; gl_Position = vec4((a.x - off.x) / far.x, (off.y - a.y) / far.y, 0, 1); }`;

/* A canvas with everything that belongs to it. Making one takes a moment, so they get used again for other layers. */
export function makeBoard() {
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true }); canvas.className = "goo"; if (!gl) return null;
  const b = { canvas, gl, programs: new Map(), textures: new Map(), all: gl.createBuffer(), net: gl.createBuffer(), corners: gl.createBuffer(), lost: false }; gl.bindBuffer(gl.ARRAY_BUFFER, b.all); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0);
  canvas.addEventListener("webglcontextlost", () => { b.lost = true; }); return b;
}
function program(b, list, how) {
  const key = list.map(q => q.do).join() + JSON.stringify(how), had = b.programs.get(key); if (had) return had; const { gl } = b, p = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, how.mesh ? NET : FLAT], [gl.FRAGMENT_SHADER, code(list, how)]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.error("goo:", gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join("\n")); return null; }
  const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; at[n.replace("[0]", "")] = gl.getUniformLocation(p, n); } const made = { p, at }; b.programs.set(key, made); return made;
}
// Keeps a picture or a grid of numbers in the chip's memory, and only sends it again when it's a different one. mark: something that changes along with it.
function texture(b, unit, name, what, mark, blurs) {
  const { gl } = b; let t = b.textures.get(name); if (!t) b.textures.set(name, t = { id: gl.createTexture(), mark: undefined }); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.id); if (t.blurs !== blurs) gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, t.blurs = blurs); if (t.mark === mark) return; t.mark = mark;
  const grid = what.data instanceof Float32Array, set = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v);
  if (grid) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, what.two ? gl.RG16F : gl.R16F, what.n, what.m, 0, what.two ? gl.RG : gl.RED, gl.FLOAT, what.data); }
  else { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); if (what.pixels) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, what.w, what.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(what.pixels.buffer)); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, what.canvas || what); if (!what.crisp) gl.generateMipmap(gl.TEXTURE_2D); }
  set(gl.TEXTURE_MIN_FILTER, grid ? gl.LINEAR : what.crisp ? gl.NEAREST : gl.LINEAR_MIPMAP_LINEAR); set(gl.TEXTURE_MAG_FILTER, what.crisp ? gl.NEAREST : gl.LINEAR); set(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); set(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/* Draws a gooey layer. g: { hx, hy: half of how big it is, fx, fy: how far the canvas reaches, X, Y: how much it's stretched, dots: pixels for each page unit, pic: from snap.js, parts, net, player }.
   at: where on the canvas, if that isn't all of it. */
export function render(b, g, at = [0, 0, b.canvas.width, b.canvas.height]) {
  const { gl } = b, { pic } = g, list = g.parts.map(q => q.f), how = { gif: !!g.player, clip: !!pic.clip, mesh: !!g.net }, p = program(b, list, how); if (!p) return false; const u = p.at; gl.useProgram(p.p); gl.viewport(...at);
  let unit = 0; const give = (name, what, mark) => { if (!u[name]) return; texture(b, unit, name, what, mark, blurs); gl.uniform1i(u[name], unit++); }, blurs = list.some(f => f.do === "pixel") ? 20 : 1;   // where the picture's squeezed a lot, more blur than that would smear it all over
  give("pic", pic.pic || BLANK(), pic); if (g.player) give("gif", g.player, g.shown); if (pic.clip) give("clip", pic.clip, pic);
  g.parts.forEach((q, i) => { if (MOVES[q.f.do].map) give("map" + i, q.goo.grid, q.goo.grid.id + " " + q.goo.grid.turn); });
  const two = (n, x, y) => u[n] && gl.uniform2f(u[n], x, y), four = (n, v) => u[n] && gl.uniform4f(u[n], ...v); two("h", g.hx, g.hy); two("far", g.fx, g.fy); two("off", g.ox || 0, g.oy || 0); two("stretch", g.X, g.Y); four("frame", [pic.x, pic.y, pic.w, pic.h]); if (pic.at) four("gifAt", pic.at); if (u.dots) gl.uniform1f(u.dots, g.dots);
  if (u.A) gl.uniform4fv(u.A, g.A); if (u.B) gl.uniform4fv(u.B, g.B);
  if (at[2] === b.canvas.width) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  if (g.net) { const n = g.net; gl.bindBuffer(gl.ARRAY_BUFFER, b.net); gl.bufferData(gl.ARRAY_BUFFER, n.data, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.corners); if (b.netOf !== n.key) { b.netOf = n.key; gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, n.corners, gl.STATIC_DRAW); } gl.drawElements(gl.TRIANGLES, n.corners.length, gl.UNSIGNED_SHORT, 0); }
  else { gl.bindBuffer(gl.ARRAY_BUFFER, b.all); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  return true;
}
let blank; const BLANK = () => { if (!blank) { blank = document.createElement("canvas"); blank.width = blank.height = 1; } return blank; };

/* ---------- a grid of offsets that a brush can push around ----------
   For every spot it says where the color comes from. reach: how far it goes from the middle, cell: how big its squares are. */
let grids = 0;
export function makeGrid(fx, fy, cell, two = true) { const n = clamp(Math.ceil(2 * fx / cell) + 1, 4, 220), m = clamp(Math.ceil(2 * fy / cell) + 1, 4, 220); return { id: ++grids, n, m, fx, fy, cx: 2 * fx / n, cy: 2 * fy / m, two, data: new Float32Array(n * m * (two ? 2 : 1)), turn: 0 }; }
const fall = r => r >= 1 ? 0 : (1 - r * r) ** 2;
let spare = new Float32Array(0);
// The brush is at x, y after going mx, my further. It takes what's under it along.
export function drag(g, x, y, mx, my, r, k = 1) {
  const far = Math.hypot(mx, my), many = Math.ceil(far / (r * .35)) || 1; if (far < .01) return; mx /= many; my /= many; x -= mx * many; y -= my * many;
  for (let s = 0; s < many; s++) { x += mx; y += my; around(g, x, y, r, (X, Y, w, from) => { const a = mx * w * k, b = my * w * k, q = from(X - a, Y - b); return [q[0] - a, q[1] - b]; }); }
}
// Changes the offsets under a round brush. how(x, y, how much the brush counts there, from): from gives back what the offset was somewhere.
export function around(g, x, y, r, how) {
  const { n, m, cx, cy, fx, fy, data } = g, i0 = clamp(Math.floor((x - r + fx) / cx - .5), 0, n - 1), i1 = clamp(Math.ceil((x + r + fx) / cx - .5), 0, n - 1), j0 = clamp(Math.floor((y - r + fy) / cy - .5), 0, m - 1), j1 = clamp(Math.ceil((y + r + fy) / cy - .5), 0, m - 1); if (spare.length < data.length) spare = new Float32Array(data.length); spare.set(data);
  const out = [0, 0], from = (X, Y) => { const u = clamp((X + fx) / cx - .5, 0, n - 1.001), v = clamp((Y + fy) / cy - .5, 0, m - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = (j * n + i) * 2; for (let c = 0; c < 2; c++) out[c] = (spare[o + c] * (1 - a) + spare[o + 2 + c] * a) * (1 - b) + (spare[o + n * 2 + c] * (1 - a) + spare[o + n * 2 + 2 + c] * a) * b; return out; };
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = (i + .5) * cx - fx, Y = (j + .5) * cy - fy, w = fall(Math.hypot(X - x, Y - y) / r); if (!w) continue; const q = how(X, Y, w, from), o = (j * n + i) * 2; data[o] = q[0]; data[o + 1] = q[1]; } g.turn++;
}

/* ---------- jelly: a net of springs ---------- */
function makeNet(g) {
  const w = 2 * (g.hx + g.edge), h = 2 * (g.hy + g.edge), cell = clamp(Math.max(w, h) / 34, 7, 60), n = Math.max(6, Math.round(w / cell)), m = Math.max(3, Math.round(h / cell)), N = (n + 1) * (m + 1), net = { n, m, N, key: `${n} ${m}`, x: new Float32Array(N), y: new Float32Array(N), ux: new Float32Array(N), uy: new Float32Array(N), vx: new Float32Array(N), vy: new Float32Array(N), data: new Float32Array(N * 4), corners: new Uint16Array(n * m * 6), grab: null, awake: false };
  for (let j = 0, i = 0; j <= m; j++) for (let k = 0; k <= n; k++, i++) { net.x[i] = net.data[i * 4 + 2] = (k / n - .5) * w; net.y[i] = net.data[i * 4 + 3] = (j / m - .5) * h; }
  for (let j = 0, c = 0; j < m; j++) for (let k = 0; k < n; k++) { const i = j * (n + 1) + k; net.corners.set([i, i + 1, i + n + 1, i + 1, i + n + 2, i + n + 1], c); c += 6; } return net;
}
function jelly(g, net, f, mouse, dt) {   // says whether it's still wobbling
  const { n, m, N, x, y, ux, uy, vx, vy, grab } = net, floppy = usual(f, "by") / 100, size = Math.max(g.hx, g.hy) * 2, home = (150 - 132 * floppy) * clamp(300 / size, .6, 2), hold = ((2.5 - 2 * floppy) * Math.max(n, m)) ** 2, damp = 9.2 / usual(f, "secs"), w1 = n + 1;
  if (mouse && !grab) {   // someone passes by
    const sx = clamp(mouse.vx, -1500, 1500), sy = clamp(mouse.vy, -1500, 1500), r = clamp(size * .16, 12, 70), k = dt * (3 + 7 * floppy);
    if (Math.abs(sx) + Math.abs(sy) > 30 && Math.abs(mouse.x) < g.hx + r && Math.abs(mouse.y) < g.hy + r) { net.awake = true; for (let i = 0; i < N; i++) { const dx = x[i] + ux[i] - mouse.x, dy = y[i] + uy[i] - mouse.y, w = Math.exp(-(dx * dx + dy * dy) / (r * r)); vx[i] += sx * w * k; vy[i] += sy * w * k; } }
  }
  if (!net.awake) return false; const steps = Math.max(1, Math.ceil(dt * Math.sqrt(8 * hold + home) / 1.1), Math.ceil(dt * 200)), h = dt / steps, R = (clamp(size * .3, 20, 130)) ** 2 / 3, tx = grab && mouse ? mouse.x - grab.x - x[grab.i] : 0, ty = grab && mouse ? mouse.y - grab.y - y[grab.i] : 0; let most = 0;
  for (let s = 0; s < steps; s++) {
    for (let j = 0, i = 0; j <= m; j++) for (let k = 0; k < w1; k++, i++) {
      let lx = 0, ly = 0; const a = ux[i], b = uy[i]; if (k) { lx += ux[i - 1] - a; ly += uy[i - 1] - b; } if (k < n) { lx += ux[i + 1] - a; ly += uy[i + 1] - b; } if (j) { lx += ux[i - w1] - a; ly += uy[i - w1] - b; } if (j < m) { lx += ux[i + w1] - a; ly += uy[i + w1] - b; }
      let ax = -home * a + hold * lx - damp * vx[i], ay = -home * b + hold * ly - damp * vy[i];
      if (grab) { const dx = x[i] - x[grab.i], dy = y[i] - y[grab.i], w = Math.exp(-(dx * dx + dy * dy) / R); ax += (1800 * (tx - a) - 40 * vx[i]) * w; ay += (1800 * (ty - b) - 40 * vy[i]) * w; }
      vx[i] += ax * h; vy[i] += ay * h;
    }
    for (let i = 0; i < N; i++) { ux[i] += vx[i] * h; uy[i] += vy[i] * h; }
  }
  const L = Math.max(8, g.room - g.edge) * .94;   // the canvas ends somewhere, so it gets harder to pull the further it goes
  for (let i = 0; i < N; i++) { const a = ux[i], b = uy[i], d = Math.hypot(a, b), k = d > .01 ? L * Math.tanh(d / L) / d : 1; most = Math.max(most, d, (Math.abs(vx[i]) + Math.abs(vy[i])) * .05); net.data[i * 4] = x[i] + a * k; net.data[i * 4 + 1] = y[i] + b * k; }
  if (most < .12 && !grab) { net.awake = false; for (const q of [ux, uy, vx, vy]) q.fill(0); return false; } return true;
}
function jolt(g, net, k = 1) { net.awake = true; const a = 4.6 * k; for (let i = 0; i < net.N; i++) { net.vx[i] += net.x[i] * a; net.vy[i] -= net.y[i] * a; } }   // squashed, as if it landed on something
function shove(net, dx, dy) { net.awake = true; let far = 1; for (let i = 0; i < net.N; i++) far = Math.max(far, Math.hypot(net.x[i], net.y[i])); for (let i = 0; i < net.N; i++) { const w = Math.hypot(net.x[i], net.y[i]) / far * .8; net.ux[i] = clamp(net.ux[i] - dx * w, -90, 90); net.uy[i] = clamp(net.uy[i] - dy * w, -90, 90); } }   // the layer got moved, and its edges are late
const nearest = (net, x, y) => { let best = 0, far = Infinity; for (let i = 0; i < net.N; i++) { const d = Math.hypot(net.data[i * 4] - x, net.data[i * 4 + 1] - y); if (d < far) { far = d; best = i; } } return best; };

/* ---------- water: heights that go up and down ---------- */
function makePond(g, f) { const cell = clamp(usual(f, "size") / 4, 4, 14), a = makeGrid(g.fx, g.fy, cell, false); a.fast = new Float32Array(a.n * a.m); a.left = 0; a.next = 0; return a; }
function drop(a, x, y, r, k) {
  const i0 = Math.max(0, Math.floor((x - 2 * r + a.fx) / a.cx)), i1 = Math.min(a.n - 1, Math.ceil((x + 2 * r + a.fx) / a.cx)), j0 = Math.max(0, Math.floor((y - 2 * r + a.fy) / a.cy)), j1 = Math.min(a.m - 1, Math.ceil((y + 2 * r + a.fy) / a.cy)); a.awake = true;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = (i + .5) * a.cx - a.fx - x, Y = (j + .5) * a.cy - a.fy - y; a.data[j * a.n + i] -= k * Math.exp(-(X * X + Y * Y) / (r * r)); }
}
function ripple(a, f, dt) {
  if (!a.awake) return false; const { n, m, data, fast } = a, rate = 120, c = Math.min(.45, (300 / (a.cx * rate)) ** 2), keep = Math.exp(-9.2 / (usual(f, "secs") * rate)); a.left = Math.min(.05, a.left + dt); let most = 0;
  while (a.left > 1 / rate) {
    a.left -= 1 / rate;
    for (let j = 0, i = 0; j < m; j++) for (let k = 0; k < n; k++, i++) { const h = data[i]; fast[i] = (fast[i] + c * ((k ? data[i - 1] : h) + (k < n - 1 ? data[i + 1] : h) + (j ? data[i - n] : h) + (j < m - 1 ? data[i + n] : h) - 4 * h)) * keep; }
    for (let i = 0; i < data.length; i++) data[i] = data[i] * .9985 + fast[i];
  }
  let level = 0; for (let i = 0; i < data.length; i++) level += data[i]; level /= data.length;   // a drop takes some water away, which can't be seen, but would take long to come back
  for (let i = 0; i < data.length; i++) most = Math.max(most, Math.abs(data[i] -= level), Math.abs(fast[i]) * 4); a.turn++; if (most < .003) { a.awake = false; data.fill(0); fast.fill(0); return false; } return true;
}

/* ---------- pushed into shape by hand: strokes of a brush, see push.js in the editor ----------
   A stroke is { how: "push", "grow", "shrink", "left", "right" or "undo", size: as part of the layer's longer side, k: how strong, pts: [[x, y], ...], seen from its middle as parts of its width and height }.
   The newest stroke can still be growing, so this only adds what's new. Says whether anything was. */
function strokesOnto(a, strokes, g) {
  const had = a.had ||= [], big = 2 * Math.max(g.hx, g.hy); let fresh = false; if (had.length > strokes.length || had.some((q, i) => q.s !== strokes[i] || q.n > q.s.pts.length)) { a.data.fill(0); had.length = 0; fresh = true; }
  strokes.forEach((s, i) => { const q = had[i] ||= { s, n: 1 }; if (q.n < s.pts.length) { stroke(a, s, g, big, q.n); q.n = s.pts.length; fresh = true; } }); if (fresh) a.turn++; return fresh;
}
function stroke(a, s, g, big, from) {
  const r = s.size * big / 2, k = s.k ?? .7, at = ([x, y]) => [x * 2 * g.hx, y * 2 * g.hy];
  for (let i = from; i < s.pts.length; i++) {
    const [x0, y0] = at(s.pts[i - 1]), [x, y] = at(s.pts[i]); if (s.how === "push") { drag(a, x, y, x - x0, y - y0, r, k); continue; }
    const turn = (s.how === "left" ? 1 : -1) * .09 * k, size = (s.how === "grow" ? .06 : -.07) * k;
    around(a, x, y, r, (X, Y, w, from) => {
      if (s.how === "undo") { const q = from(X, Y), b = 1 - .16 * k * w; return [q[0] * b, q[1] * b]; }
      let dx = X - x, dy = Y - y; if (s.how === "grow" || s.how === "shrink") { dx *= -size * w; dy *= -size * w; } else { const c = Math.cos(turn * w) - 1, n = Math.sin(turn * w); [dx, dy] = [dx * c - dy * n, dx * n + dy * c]; } const q = from(X + dx, Y + dy); return [q[0] + dx, q[1] + dy];
    });
  }
}

/* ---------- one step further ----------
   Works out how strong everything is, and moves what moves by itself. g.A and g.B are what render needs. mouse: { x, y, vx, vy }, seen from the layer, or nothing.
   Says whether something's still going on. */
const bump = x => smooth(0, .35, x) * (1 - smooth(.65, 1, x)), HOLDS = ["swirl", "bulge", "split", "pixel", "melt", "push"];   // these take their seconds to get there
export function advance(g, dt, t, mouse, { edit = false, held = false, less = false } = {}) {
  let busy = false, shows = false; const forced = g.parts.some(q => q.force), n = g.parts.length, big = 2 * Math.max(g.hx, g.hy), A = g.A?.length === n * 4 ? g.A : g.A = new Float32Array(n * 4), B = g.B?.length === n * 4 ? g.B : g.B = new Float32Array(n * 4); let changed = false;
  g.parts.forEach((q, i) => {
    const { f, on } = q, m = MOVES[f.do], s = q.goo ||= { k: 0, t: 0 }, own = !!s.demo && t < s.demo, M = own ? pretend(g, s, t, dt) : mouse, secs = usual(f, "secs") || 1, way = wayOf(f); if (own) busy = true; else s.demo = 0;
    const off = (forced || held) && !q.force || less && !(["split", "pixel", "push"].includes(f.do) || f.do === "bulge" && way === "spot") || edit && !own && on === "always" && mousy(f), fresh = on === "near" ? q.p > .02 : ONCE.includes(on) ? s.hit !== q.hit && q.hit : q.going, begins = fresh && !s.fresh; if (ONCE.includes(on)) s.hit = q.hit; s.fresh = on !== "always" && !!fresh && !ONCE.includes(on);
    if (f.do === "jelly") {
      const net = g.net ||= makeNet(g); if (begins) jolt(g, net, .5 + usual(f, "by") / 100); const goes = jelly(g, net, f, on === "always" && !off ? M : net.grab ? M : null, dt); if (goes) { busy = shows = changed = true; } s.k = 1;
    } else if (f.do === "smear") {
      const a = s.grid ||= makeGrid(g.fx, g.fy, clamp(usual(f, "size") / 9, 3, 16)), r = usual(f, "size") / 2;
      if (M && !off && (way !== "drag" || g.pressed || own)) { if (s.x !== undefined) { const mx = M.x - s.x, my = M.y - s.y; if (Math.hypot(mx, my) > .3 && Math.hypot(mx, my) < 400) { drag(a, M.x, M.y, mx, my, r, .8); a.awake = true; } } s.x = M.x; s.y = M.y; } else s.x = undefined;
      if (a.awake && !(way === "drag" && g.pressed)) { const keep = Math.exp(-dt * 4.6 / secs); let most = 0; for (let j = 0; j < a.data.length; j++) { const v = a.data[j] *= keep; if (v > most) most = v; else if (-v > most) most = -v; } a.turn++; if (most < .06) { a.data.fill(0); a.awake = false; } }
      if (a.awake) { busy = shows = changed = true; } s.k = 1;
    } else if (f.do === "pond") {
      const a = s.grid ||= makePond(g, f), r = usual(f, "size") / 2.6, [px, py] = spotOf(g, f), over = M && Math.abs(M.x) < g.hx && Math.abs(M.y) < g.hy, rains = way === "rain" && on === "always" || on !== "always" && !ONCE.includes(on) && fresh;
      if (rains && !off) { busy = true; a.next -= dt; if (a.next < 0) { a.next = .12 + .5 * Math.random() * Math.min(2, 300 / big); const inside = way !== "rain" && over; drop(a, inside ? M.x + (Math.random() - .5) * 30 : (Math.random() * 2 - 1) * g.hx, inside ? M.y + (Math.random() - .5) * 30 : (Math.random() * 2 - 1) * g.hy, r, .5 + .5 * Math.random()); } }
      if (begins && !rains) drop(a, over ? M.x : px, over ? M.y : py, r * 1.2, 1.3);
      if (on === "always" && way !== "rain" && M && !off) { if (s.x !== undefined) { const d = Math.hypot(M.x - s.x, M.y - s.y); if (d > .4) drop(a, M.x, M.y, r, Math.min(.5, d / 60)); } s.x = M.x; s.y = M.y; } else s.x = undefined;
      if (ripple(a, f, dt)) { busy = shows = changed = true; } s.k = 1;
    } else {
      let to = off ? 0 : q.force || on === "always" || own ? 1 : steered(f) || on === "near" ? q.p ?? 0 : ONCE.includes(on) ? q.going && q.hit ? bump(clamp((t - q.hit) / 1000 / spell(f), 0, 1)) : 0 : q.going ? 1 : 0; const holds = HOLDS.includes(f.do);
      if (q.force) s.k = 1; else if (on === "always" && !off && !less && (f.do === "swirl" || f.do === "push" && way === "swing")) { s.t += dt / secs; to = .5 - .5 * Math.cos(s.t * 2 * Math.PI); s.k = to; busy = true; }
      else if (steered(f) || on === "near" || ONCE.includes(on) && !off) { s.k = to; if (ONCE.includes(on) && q.going) busy = true; }
      else { const k = 1 - Math.exp(-dt * (holds && on !== "always" ? 4.6 / Math.max(.05, secs) : 9)); s.k = Math.abs(to - s.k) < .004 ? to : s.k + (to - s.k) * k; if (s.k !== to) busy = true; }
      const roams = f.do === "bulge" && way === "" && (on === "always" || steered(f) || f.from === undefined && !["view", "load"].includes(on));   // otherwise the mouse is somewhere else, and it goes in its spot
      if (roams) { const at = M || s.at && { x: s.at[0], y: s.at[1] }, over = M && Math.abs(M.x) < g.hx + usual(f, "size") && Math.abs(M.y) < g.hy + usual(f, "size"); s.near = clamp((s.near || 0) + (over ? dt : -dt) * 7, 0, 1); if (s.near > 0 && s.near < 1) busy = true; if (at) { s.at ||= [at.x, at.y]; const e = 1 - Math.exp(-dt * 16); for (const [j, v] of [[0, at.x], [1, at.y]]) { if (Math.abs(v - s.at[j]) > .2) busy = true; s.at[j] += (v - s.at[j]) * e; } } }
      const strong = s.k * (roams ? s.near : 1), runs = ["blob", "shiver", "flag", "glitch"].includes(f.do) || f.do === "melt" && on === "always"; if (runs && strong > 0) { s.t += dt / secs; busy = true; }
      if (f.do === "push") { const list = f.strokes || []; if (!s.grid) { s.grid = makeGrid(g.fx, g.fy, clamp(big / 90, 3, 14)); } if (strokesOnto(s.grid, list, g)) changed = true; if (list.length && strong > 0) shows = true; } else if (strong > 0) shows = true;
      const [dx, dy] = dirOf(g, usual(f, "dir") ?? 0), [px, py] = roams ? s.at || [0, 0] : spotOf(g, f), by = (usual(f, "by") || 0) * ({ "%": .01, "°": D * Math.sign(g.it.sx * g.it.sy || 1) }[m.unit] || 1), size = m.size ? usual(f, "size") * (m.sized[3] === "%" ? big / 100 : 1) : 1;
      const v = [strong, f.do === "melt" && on !== "always" ? -1 : s.t, by, Math.max(.5, size)], w = [dx, dy, px, py]; for (let j = 0; j < 4; j++) { if (Math.fround(v[j]) !== A[i * 4 + j] || Math.fround(w[j]) !== B[i * 4 + j]) { if (strong > 0 || A[i * 4] > 0) changed = true; } A[i * 4 + j] = v[j]; B[i * 4 + j] = w[j]; } return;
    }
    A.set([1, 0, (usual(f, "by") || 0) / 100, usual(f, "size") || 1], i * 4);
  });
  g.shows = shows; g.changed ||= changed; return busy;
}
const dirOf = (g, deg) => { const [x, y] = toward(deg), a = -g.it.rot * D, c = Math.cos(a), s = Math.sin(a); return [(x * c - y * s) * Math.sign(g.it.sx || 1), (x * s + y * c) * Math.sign(g.it.sy || 1)]; };   // from the page's directions to the layer's own
const spotOf = (g, f) => { const [x, y] = f.at || [0, 0]; return [x * g.hx * 2, y * g.hy * 2]; };
// A mouse that isn't there, to show in the editor what one would do.
function pretend(g, s, t, dt) { const T = (s.demo - t) / 1000, at = T => [Math.sin(T * 2.6) * g.hx * .7, Math.sin(T * 3.7 + 1) * g.hy * .6], [x, y] = at(T), [a, b] = at(T + dt); return { x, y, vx: (x - a) / dt, vy: (y - b) / dt }; }

/* ---------- all the gooey layers of a page ---------- */
/* Each part (from live.js) is one movement of one layer: { it, el, f, on, going, p, hit }. force: it shows as strong as it gets, and the rest of that layer's goo waits. That's for push.js in the editor. */
/* small: for many little ones next to each other, in the editor. They're all drawn on one canvas that nobody sees, and each gets a copy, so there can be any number of them. */
let shared = null, sharing = 0;
function lend(g) { shared ||= makeBoard(); if (!shared || shared.lost) return null; const canvas = document.createElement("canvas"); canvas.className = "goo"; return { canvas, x: canvas.getContext("2d"), textures: new Map(), of: g, copy: true }; }
function copied(b, g) {
  const { canvas: c, gl } = shared, w = g.cw, h = g.ch; if (shared.lost) return false; if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); } shared.textures = b.textures; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  if (!render(shared, g, [0, 0, w, h])) return false; b.x.globalCompositeOperation = "copy"; b.x.drawImage(c, 0, c.height - h, w, h, 0, 0, w, h); return true;
}

export function goo({ zoom, wake, less, small = false }) {
  if (small) sharing++;
  const all = new Map(), boards = [], kept = new WeakMap(); let slow = 0, coarse = 1, frames = 0, limit = MOST, turn = 0;
  const eye = new IntersectionObserver(list => { for (const e of list) for (const g of all.values()) if (g.spot === e.target) g.seen = e.isIntersecting; wake(); }, { rootMargin: "120px" });

  function refresh(parts) {   // parts: from live.js, only the gooey ones
    const by = new Map(); for (const q of parts) by.has(q.el) ? by.get(q.el).push(q) : by.set(q.el, [q]); for (const [el, g] of all) if (!by.has(el)) forget(g);
    for (const [el, list] of by) {
      let g = all.get(el); if (!g) all.set(el, g = { el, cx: list[0].it.cx, cy: list[0].it.cy, seen: false, ...kept.get(el) }); g.it = list[0].it; const kinds = list.map(q => q.key).join(); if (g.kinds !== kinds) { g.kinds = kinds; if (!list.some(q => q.f.do === "jelly")) g.net = null; } g.parts = list;
      const spot = el.querySelector(".spot"); if (g.spot !== spot) { if (g.spot) eye.unobserve(g.spot); g.spot = spot; g.marks = null; eye.observe(spot); } measure(g);
    } wake();
  }
  function forget(g) { kept.set(g.el, { key: g.key, pic: g.pic, player: g.player }); all.delete(g.el);   // its picture stays, for when goo comes back to it
    eye.unobserve(g.spot); hide(g); g.marks?.forEach(e => e.remove()); if (g.board) { g.board.canvas.remove(); if (g.board.copy) for (const t of g.board.textures.values()) shared?.gl.deleteTexture(t.id); g.board.of = null; g.board = null; } }
  function measure(g) {
    const { it, el } = g, look = el.querySelector(".look"), X = Math.abs(it.sx) || 1, Y = Math.abs(it.sy) || 1, w = look.offsetWidth, h = look.offsetHeight, room = gooRoom(it), z = zoom(), screen = Math.min(devicePixelRatio || 1, 2); if (!w || !h) return;
    const wide = w * X / 2 + room, tall = h * Y / 2 + room, dots = screen * z * coarse * Math.min(1, Math.sqrt(AREA / (4 * wide * tall)) / (screen * z)), cw = Math.max(1, Math.round(2 * wide * dots)), ch = Math.max(1, Math.round(2 * tall * dots)), was = g.size, size = [w, h, X, Y, room, cw, ch].join();
    if (was !== size) { Object.assign(g, { size, w, h, X, Y, room, dots, cw, ch, hx: w * X / 2, hy: h * Y / 2, fx: cw / dots / 2, fy: ch / dots / 2, edge: Math.max(2, room - (g.parts.some(q => q.f.do === "jelly") ? jellyRoom(it) : 0)), net: null, changed: true }); for (const q of g.parts) if (q.goo) q.goo.grid = null; }
    // What it looks like right now. When that changes, there has to be a new picture.
    const sharp = Math.min(Math.max(screen, 2) * z * Math.max(X, Y), 4096 / Math.max(w, h), Math.sqrt(6e6 / (w * h))), page = document.querySelector("style[data-page]"), c = look.querySelector("canvas"), html = look.outerHTML.replace(/(<canvas[^>]*?) width="\d+" height="\d+"/, "$1"); g.sharp = sharp;   // how sharp a drawing is, is in its key. A living picture's own canvas gets used
    g.want = [sharp.toFixed(3), w, h, el.querySelector(":scope > style").textContent, html, c ? c.key + strokesKey(c.strokes || c) : "", page?.own || ""].join("\n"); if (g.want !== g.key) snap(g);
  }
  const strokesKey = s => { if (!s) return ""; if (!seen.has(s)) seen.set(s, ++names); return seen.get(s); }, seen = new WeakMap(); let names = 0;
  async function snap(g) {
    if (g.busy) return; g.busy = true; const want = g.want; let pic = null; try { pic = await snapLayer(g.el, g.it, { sharp: g.sharp }); } catch (e) { console.warn("goo:", e); } g.busy = false; g.key = want; if (all.get(g.el) !== g) return;
    if (pic) { g.pic = pic; g.player = pic.gif ? g.player?.of === pic.gif ? g.player : Object.assign(playMoving(pic.gif), { of: pic.gif, crisp: pic.crisp }) : null; g.changed = true; } if (g.want !== want) snap(g); wake();
  }

  function board(g) {   // one that's free, a new one, or one from a layer that doesn't need it right now
    if (small) return g.board ||= lend(g);
    if (g.board && !g.board.lost) return g.board; const lost = boards.filter(b => b.lost); if (lost.length && lost.length < boards.length) limit = Math.max(4, boards.length - lost.length);   // when the browser takes away just some of them, there were too many
    for (const b of lost) { b.canvas.remove(); boards.splice(boards.indexOf(b), 1); if (b.of) { hide(b.of); b.of.board = null; } }
    let b = boards.find(b => !b.of); if (!b && boards.length < limit && !goo.never) { b = makeBoard(); if (b) boards.push(b); else if (boards.length) limit = boards.length; else goo.never = true; }
    if (!b) { b = boards.filter(b => !b.of.on || !b.of.seen).sort((a, b) => a.of.seen - b.of.seen || a.turn - b.turn)[0]; if (b) { hide(b.of); b.of.board = null; } } if (!b) return null; b.of = g; return g.board = b;
  }
  function hide(g) { if (g.on) { g.on = false; g.el.classList.remove("gooey"); } }
  function draw(g) {
    const b = board(g); g.waits = !b; if (!b) return hide(g); b.turn = ++turn; const c = b.canvas, { X, Y } = g; if (c.parentNode !== g.spot) g.spot.append(c); if (c.width !== g.cw || c.height !== g.ch) { c.width = g.cw; c.height = g.ch; }
    const css = `left:${g.w / 2 - g.fx / X}px;top:${g.h / 2 - g.fy / Y}px;width:${2 * g.fx / X}px;height:${2 * g.fy / Y}px`; if (b.css !== css) c.style.cssText = b.css = css; if (!(b.copy ? copied(b, g) : render(b, g))) return hide(g); g.changed = false; if (!g.on) { g.on = true; g.el.classList.add("gooey"); }
  }

  // Where the mouse is, seen from the layer, however it's moved, turned or tipped at the moment: from where its corners are on screen.
  function mouseOn(g, mouse, dt) {
    if (!mouse.been) return null; if (!g.marks || g.marks[0].parentNode !== g.spot) { g.marks = [[0, 0], [100, 0], [0, 100], [100, 100]].map(([x, y]) => { const e = document.createElement("i"); e.className = "goo-mark"; e.style.left = x + "%"; e.style.top = y + "%"; return e; }); g.spot.append(...g.marks); }
    const [a, b, c, d] = g.marks.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top]; }), sx = a[0] - b[0] + d[0] - c[0], sy = a[1] - b[1] + d[1] - c[1], x1 = b[0] - d[0], y1 = b[1] - d[1], x2 = c[0] - d[0], y2 = c[1] - d[1], q = x1 * y2 - x2 * y1; if (Math.abs(q) < 1e-6) return null;
    const G = (sx * y2 - x2 * sy) / q, H = (x1 * sy - sx * y1) / q, A = b[0] - a[0] + G * b[0], B = c[0] - a[0] + H * c[0], E = b[1] - a[1] + G * b[1], F = c[1] - a[1] + H * c[1];   // the corners of a square, as they're seen from an angle
    const mx = mouse.x, my = mouse.y, m11 = A - G * mx, m12 = B - H * mx, m21 = E - G * my, m22 = F - H * my, det = m11 * m22 - m12 * m21; if (Math.abs(det) < 1e-9) return null; const r1 = mx - a[0], r2 = my - a[1], u = (r1 * m22 - m12 * r2) / det, v = (m11 * r2 - r1 * m21) / det;
    const x = (u - .5) * g.hx * 2, y = (v - .5) * g.hy * 2, was = g.mouse, k = 1 - Math.exp(-dt * 30), now = { x, y, vx: 0, vy: 0, sx: mouse.x, sy: mouse.y }; if (was && was.been === mouse.been) { const far = Math.hypot(mouse.x - was.sx, mouse.y - was.sy) > .01; now.vx = was.vx + ((far ? (x - was.x) / dt : 0) - was.vx) * k; now.vy = was.vy + ((far ? (y - was.y) / dt : 0) - was.vy) * k; } now.been = mouse.been; return g.mouse = now;
  }

  function step(t, dt, { mouse, edit, hold }) {
    let busy = false;
    for (const g of all.values()) {
      if (!g.pic || !g.w || goo.never || g.el.hidden || !(g.seen || g.parts[0].it.fx.some(f => ["fly", "path"].includes(f.do)))) { hide(g); continue; }
      const wants = g.parts.some(q => ["jelly", "smear", "pond"].includes(q.f.do) || mousy(q.f)), M = wants && (mouse.here || g.pressed) && !(edit && !g.pressed) || g.net?.grab ? mouseOn(g, mouse, dt) : g.mouse = null, held = g.el.classList.contains("held");
      if (edit && g.net && (g.cx !== g.it.cx || g.cy !== g.it.cy)) { const [x, y] = [g.it.cx - g.cx, g.it.cy - g.cy], a = -g.it.rot * D; if (Math.hypot(x, y) < 200) shove(g.net, (x * Math.cos(a) - y * Math.sin(a)) * Math.sign(g.it.sx), (x * Math.sin(a) + y * Math.cos(a)) * Math.sign(g.it.sy)); } g.cx = g.it.cx; g.cy = g.it.cy;
      if (advance(g, dt, t, M, { edit, held, less: less.matches || hold })) busy = true;
      if (g.player && g.shows) { busy = true; if (g.player.step(t / 1000)) { g.shown = (g.shown || 0) + 1; g.changed = true; } }
      if (!g.shows) hide(g); else if (g.changed || !g.on) draw(g);
      if (!g.board && boards.length < 4 && !g.shows) { const b = board(g); if (b) program(b.copy ? shared : b, g.parts.map(q => q.f), { gif: !!g.player, clip: !!g.pic.clip, mesh: !!g.net }); }   // gets ready, so the first time doesn't stutter
    }
    // When it's too much for this computer: a little less sharp, rather than jerky.
    if (busy && [...all.values()].some(g => g.on)) { frames++; slow = slow * .96 + dt * .04; if (frames > 90 && slow > .03 && coarse > .4) { coarse *= .75; frames = 0; slow = 0; for (const g of all.values()) measure(g); } }
    return busy;
  }

  /* ---------- pulling jelly, and smearing with the button down ---------- */
  function down(id, mouse) {
    for (const g of all.values()) if (g.it.id === id) { g.pressed = { x: mouse.x, y: mouse.y, far: 0 }; const j = g.parts.find(q => q.f.do === "jelly" && q.on === "always"); if (j && g.pic) { const m = mouseOn(g, mouse, .016); g.net ||= makeNet(g); if (!g.net.awake) for (let i = 0; i < g.net.N; i++) { g.net.data[i * 4] = g.net.x[i]; g.net.data[i * 4 + 1] = g.net.y[i]; } if (m) { const i = nearest(g.net, m.x, m.y); g.net.grab = { i, x: m.x - g.net.data[i * 4], y: m.y - g.net.data[i * 4 + 1] }; g.net.awake = true; poke(g, g.net, m); } } } wake();
  }
  function poke(g, net, m) { const r = clamp(Math.max(g.hx, g.hy) * .5, 20, 110); for (let i = 0; i < net.N; i++) { const dx = net.x[i] - m.x, dy = net.y[i] - m.y, d = Math.hypot(dx, dy), w = Math.exp(-d * d / (r * r)); net.vx[i] += dx / (d + 8) * 380 * w; net.vy[i] += dy / (d + 8) * 380 * w; } }   // a finger that presses in
  function up() {
    for (const g of all.values()) if (g.pressed) { if (g.pressed.far > 6 && g.parts.some(q => mousy(q.f) && q.on === "always")) { const no = e => { e.preventDefault(); e.stopPropagation(); }; addEventListener("click", no, { capture: true, once: true }); setTimeout(() => removeEventListener("click", no, { capture: true }), 60); } g.pressed = null; if (g.net) g.net.grab = null; } wake();   // pulling something isn't clicking it
  }
  // It's being thrown around, or it ran into something: its edges want to go on the way they went. x, y: how much faster it goes now, in px a second. a: how far it's turned.
  function jerk(id, x, y, a) {
    for (const g of all.values()) if (g.it.id === id && g.pic && g.parts.some(q => q.f.do === "jelly" && q.on === "always")) {
      const net = g.net ||= makeNet(g), t = -g.it.rot * D - a, X = (x * Math.cos(t) - y * Math.sin(t)) * Math.sign(g.it.sx) * .45, Y = (x * Math.sin(t) + y * Math.cos(t)) * Math.sign(g.it.sy) * .45, far = Math.hypot(g.hx, g.hy) || 1; net.awake = true;
      for (let i = 0; i < net.N; i++) { const w = Math.min(1, Math.hypot(net.x[i], net.y[i]) / far); net.vx[i] = clamp(net.vx[i] - X * w, -900, 900); net.vy[i] = clamp(net.vy[i] - Y * w, -900, 900); }
    } wake();
  }
  function moved(mouse) { for (const g of all.values()) if (g.pressed) g.pressed.far = Math.max(g.pressed.far, Math.hypot(mouse.x - g.pressed.x, mouse.y - g.pressed.y)); }
  function off() { for (const g of [...all.values()]) forget(g); eye.disconnect(); for (const b of boards) b.canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext(); boards.length = 0; if (small && !--sharing) { shared?.gl.getExtension("WEBGL_lose_context")?.loseContext(); shared = null; } }
  const ready = el => { const g = all.get(el); return !g || !!g.pic || !!goo.never || !g.busy && g.key === g.want; };   // whether there's a picture of it to bend, or there won't be one
  return { refresh, step, down, up, moved, jerk, off, ready, gooeys: all, waits: id => [...all.values()].some(g => g.it.id === id && g.waits) };
}
const jellyRoom = it => gooRoom({ ...it, fx: it.fx.filter(f => f.do === "jelly") });
