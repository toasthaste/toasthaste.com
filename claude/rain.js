/* Rain on a window, from the inside. A drop sticks until it's heavy enough, then it runs, swallows what's in its way and leaves small ones behind.
   What's on the glass is a field: every drop is a little hill in it, and wherever hills add up to more than a half, there's water. So drops that touch flow into one. */
const VS = `#version 300 es
in vec2 a; out vec2 uv; void main() { uv = a * .5 + .5; gl_Position = vec4(a, 0, 1); }`;
const DROP_VS = `#version 300 es
in vec2 a; in vec4 d; in vec2 e; uniform vec2 size; out vec2 q; out float r; out float k; void main() { q = a * 2.4; r = d.z; k = e.x; vec2 p = d.xy + q * d.z * vec2(1., q.y < 0. ? 1. + d.w : 1.); gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0, 1); }`;   // d: x, y, how big, how long its tail is. e.x: how strong
const DROP_FS = `#version 300 es
precision highp float; in vec2 q; in float r; in float k; out vec4 o; void main() { vec2 p = q; if (p.y < 0.) p.x *= 1. - p.y * .28; float f = exp2(-dot(p, p)); if (f < .03) discard; o = vec4(f * k, f * k * r / 64., 0, 1); }`;
const BEAD_FS = `#version 300 es
precision highp float; in vec2 q; in float r; in float k; out vec4 o; void main() { float f = exp2(-dot(q, q)); if (f < .2) discard; o = vec4(f, r / 64., 0, 1); }`;
const WIPE_FS = `#version 300 es
precision highp float; in vec2 q; in float r; in float k; out vec4 o; void main() { float a = smoothstep(1.15, .75, length(q)); o = vec4(0, 0, 0, a * k); }`;
const FOG_FS = `#version 300 es
precision highp float; uniform float add; out vec4 o; void main() { o = vec4(add); }`;
const GLASS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D WATER, BEADS, FOG, SHARP, SOFT; uniform vec2 px; uniform vec4 L[10]; uniform vec3 C[10]; uniform float wide;
float field(vec2 p) { return max(texture(WATER, p).r, texture(BEADS, p).r); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 moving(vec2 p, float blur) {   // cars and traffic lights. The rest of the street stands still, in two pictures
  vec3 c = vec3(0); for (int i = 0; i < 10; i++) { vec2 d = (p - L[i].xy) * vec2(1.6, 1.); float r = L[i].z * mix(1., 7., blur), l = length(d); c += C[i] * mix(smoothstep(r, r * .3, l) * 2.4 + .05 * exp(-l * 22.), smoothstep(r, r * .86, l) * (.42 + .3 * smoothstep(r * .5, r, l)), blur); vec2 m = vec2(d.x, (p.y - (.76 - L[i].y) ) * .16); c += C[i] * L[i].w * mix(.5, .13, blur) * smoothstep(r * 1.1, 0., length(m)) * step(p.y, .38); } return c;
}
vec2 street(vec2 p) { return vec2(.5 + (p.x - .5) * wide, p.y); }
void main() {
  vec2 w = texture(WATER, uv).rg, b = texture(BEADS, uv).rg; float F = max(w.r, b.r), r = 64. * (w.r > b.r ? w.g / max(w.r, .01) : b.g);
  vec2 g = vec2(field(uv + vec2(px.x, 0)) - field(uv - vec2(px.x, 0)), field(uv + vec2(0, px.y)) - field(uv - vec2(0, px.y))) * .5; float soft = max(length(g), .012), in_ = smoothstep(.5 - soft, .5 + soft, F);
  float grain = noise(uv / px * .035) * .6 + noise(uv / px * .11) * .4, fog = clamp(texture(FOG, uv).r, 0., 1.) * (.8 + .2 * smoothstep(.95, .1, uv.y)) * (.86 + .14 * grain); fog = smoothstep(.04, .95, fog);
  vec2 s = street(uv); vec3 clear = textureLod(SOFT, s, 0.).rgb + moving(s, 1.) , foggy = textureLod(SOFT, s, 5.2).rgb * .95 + vec3(.17, .205, .27) * (.74 + .3 * uv.y + .06 * hash(uv / px));
  vec3 c = mix(clear, foggy, fog * .93);
  float under = smoothstep(.12, .5, texture(WATER, uv + vec2(0, px.y * 5.)).r) * (1. - in_); c *= 1. - .22 * under;   // a hint of a shadow
  if (in_ > 0.) {
    vec2 q = clamp(-g * r * (1. / 1.386) / max(F, .5) , -1.4, 1.4); float l = length(q);   // where in its drop this is, from its middle to its edge
    vec2 at = vec2(s.x + q.x * .4, .47 + q.y * .5); vec3 d = textureLod(SHARP, at, 1.).rgb * 1.5 + moving(at, 0.) + vec3(.012, .02, .035);
    float big = smoothstep(1.6, 7., r); d = mix(c * .8 + .03, d, .35 + .65 * big); d *= 1. - mix(.4, .8, big) * smoothstep(.55, 1.12, l); d += vec3(.62, .72, .9) * .42 * big * smoothstep(.55, 1., q.y) * smoothstep(1.25, .8, l);
    d += vec3(1., .98, .92) * mix(.3, .8, big) * smoothstep(.24, .05, length((q - vec2(.36, -.46)) * vec2(1., 1.5))); c = mix(c, d, in_);
  }
  c *= 1. - .35 * pow(length((uv - .5) * vec2(1.05, 1.)) * 1.25, 3.); o = vec4(pow(clamp(c, 0., 1.), vec3(.94)), 1);
}`;
const luck = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* The street, twice: sharp, for what's upside down in the drops, and out of focus, for what's behind the glass. */
function street(blur) {
  const W = 1024, H = 640, c = document.createElement("canvas"), R = luck(29); c.width = W; c.height = H; const x = c.getContext("2d"), sky = x.createLinearGradient(0, 0, 0, H * .62); sky.addColorStop(0, "#0a1024"); sky.addColorStop(.75, "#2b2547"); sky.addColorStop(1, "#4d3550"); x.fillStyle = sky; x.fillRect(0, 0, W, H);
  const lights = []; let at = -30; while (at < W) { const w = 70 + R() * 110, h = 150 + R() * 210, top = H * .62 - h, shade = 12 + R() * 14; x.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 14})`; if (!blur) x.fillRect(at, top, w, h); else { x.globalAlpha = .9; x.filter = "blur(9px)"; x.fillRect(at, top, w, h); x.filter = "none"; x.globalAlpha = 1; } const cols = Math.floor(w / 17), rows = Math.floor(h / 24); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (R() < .27) { const col = R() < .74 ? [255, 190 + R() * 40, 100 + R() * 60] : R() < .6 ? [150, 195, 255] : [255, 120, 170]; lights.push({ x: at + 9 + i * 17 + 4, y: top + 10 + j * 24 + 6, w: 9, h: 13, c: col, a: .35 + R() * .6 }); } at += w + 2 + R() * 14; }
  for (let i = 0; i < 9; i++) lights.push({ x: 40 + i * 122 + R() * 20, y: H * .62 - 96 - R() * 12, r: 7, c: [255, 208, 130], a: 1, lamp: true }); lights.push({ x: 236, y: 300, w: 26, h: 8, c: [60, 255, 150], a: 1 }, { x: 245, y: 291, w: 8, h: 26, c: [60, 255, 150], a: 1 }, { x: 640, y: 318, w: 60, h: 14, c: [255, 50, 120], a: 1 }, { x: 860, y: 296, w: 16, h: 52, c: [90, 140, 255], a: 1 });
  const g = x.createLinearGradient(0, H * .62, 0, H); g.addColorStop(0, "#171428"); g.addColorStop(1, "#07090f"); x.fillStyle = g; x.fillRect(0, H * .62, W, H); x.globalCompositeOperation = "lighter";
  for (const l of lights) { const [r, gg, b] = l.c, col = a => `rgba(${r}, ${gg}, ${b}, ${a})`, cx = l.x + (l.w || 0) / 2, cy = l.y + (l.h || 0) / 2;
    if (!blur) { x.fillStyle = col(l.a); if (l.r) { x.beginPath(); x.arc(l.x, l.y, l.r, 0, 7); x.fill(); x.fillStyle = "rgba(20, 20, 30, 1)"; x.fillRect(l.x - 1.5, l.y + 6, 3, 90); } else x.fillRect(l.x, l.y, l.w, l.h); }
    else { const q = l.lamp ? 30 : l.w > 30 || l.h > 30 ? 25 : 12 + 8 * l.a, a = l.lamp ? .55 : l.w > 14 || l.h > 20 ? .5 : .2 * l.a, f = x.createRadialGradient(cx, cy, 0, cx, cy, q); f.addColorStop(0, col(a * .75)); f.addColorStop(.82, col(a)); f.addColorStop(.93, col(a * 1.15)); f.addColorStop(1, col(0)); x.fillStyle = f; x.beginPath(); x.arc(cx, cy, q, 0, 7); x.fill(); }
    const far = H * .62 + (H * .62 - cy) * .55; if (l.lamp || l.w > 14) { const f = x.createLinearGradient(0, H * .62, 0, far + 120); f.addColorStop(0, col(0)); f.addColorStop(.35, col(blur ? .13 : .3)); f.addColorStop(1, col(0)); x.fillStyle = f; const w = blur ? 34 : 9; x.fillRect(cx - w / 2, H * .62, w, far + 120 - H * .62); } }
  return c;
}

import { pace } from "./pace.js";
export function start(section, { less }) {
  const box = section.querySelector(".machine"), told = section.querySelector(".told"), canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" }); if (!gl) { box.append(street(false)); section.querySelector(".tools").hidden = true; return {}; }
  canvas.className = "touch"; canvas.style.cursor = "crosshair"; box.append(canvas); const float = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"), R = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const program = (vs, fs) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) console.error("rain:", gl.getShaderInfoLog(q)); gl.attachShader(p, q); } ["a", "d", "e"].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace("[0]", "")] = gl.getUniformLocation(p, n); } return { p, u }; };
  const P = { drop: program(DROP_VS, DROP_FS), bead: program(DROP_VS, BEAD_FS), wipe: program(DROP_VS, WIPE_FS), fog: program(VS, FOG_FS), glass: program(VS, GLASS) };
  const whole = gl.createVertexArray(), quads = gl.createVertexArray(), corners = gl.createBuffer(), data = gl.createBuffer(); let list = new Float32Array(6 * 512);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); for (const v of [whole, quads]) { gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
  gl.bindBuffer(gl.ARRAY_BUFFER, data); gl.bufferData(gl.ARRAY_BUFFER, list.byteLength, gl.DYNAMIC_DRAW); [[1, 4, 0], [2, 2, 16]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, o); gl.vertexAttribDivisor(i, 1); });
  const picture = c => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const SHARP = picture(street(false)), SOFT = picture(street(true));
  const board = () => ({ t: gl.createTexture(), f: gl.createFramebuffer() }), water = board(), beads = board(), fog = board(); let W = 0, H = 0, k = 1;   // W and H in page pixels, k how many of the canvas's go in one
  const sized = (b, w, h, start) => { gl.bindTexture(gl.TEXTURE_2D, b.t); gl.texImage2D(gl.TEXTURE_2D, 0, float ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, b.t, 0); gl.clearColor(start, start, start, start); gl.clear(gl.COLOR_BUFFER_BIT); b.w = w; b.h = h; };

  /* ---------- what's on the glass ---------- */
  let drops = [], stamps = [], wipes = [], mists = [], much = .45, breath = 0, wind = 0, cellOf = new Map(); const LIMIT = 13;   // drops bigger than about this let go
  const drop = (x, y, r, more = {}) => { const d = { x, y, r, v: 0, side: 0, hold: LIMIT * (.82 + .4 * R()), next: 0, wait: 0, ...more }; drops.push(d); return d; }, bead = (x, y, r) => stamps.push([x, y, r, 0, 1]);
  function hit(n) { for (let i = 0; i < n; i++) { const x = R() * W, y = R() * H; bead(x, y, .8 + 2.1 * R() ** 2); if (R() < .2 && drops.length < 420) drop(x, y, 3 + 4.6 * R()); } }
  function swallow(a, b) { const m = a.r ** 3 + b.r ** 3; if (b.v > a.v) { a.x += (b.x - a.x) * .5; } a.r = Math.cbrt(m); a.v = Math.max(a.v, b.v * .8); b.gone = true; if (b.lane) { a.lane ||= b.lane; } }
  function move(dt) {
    hit(poisson(dt * (8 + 330 * much) * W * H / 1e6)); cellOf.clear(); const S = 38; for (const d of drops) { const key = (d.x / S | 0) + (d.y / S | 0) * 4096; const c = cellOf.get(key); c ? c.push(d) : cellOf.set(key, [d]); }
    for (const d of drops) {
      if (d.gone) continue; if (d.wait > 0) { d.wait -= dt; continue; }
      if (d.r > d.hold || d.lane) {
        const pull = Math.max(d.lane ? 30 : 0, 26 * (d.r - d.hold * .8)) + 12; d.v += (Math.min(420, pull * 2.2) - d.v) * Math.min(1, dt * 3.4); d.next -= dt * d.v; if (d.next < 0) { d.next = 14 + 44 * R(); d.lean = (R() - .5) * (R() < .3 ? 1.5 : .5); if (R() < .055 && !d.lane) d.hold = d.r * 1.03; if (d.lane && R() < .16) d.wait = .12 + .5 * R(); }   // now and then it snags
        d.side += ((d.lean || 0) * d.v - d.side) * Math.min(1, dt * 7); d.x += d.side * dt; const far = d.v * dt; d.y += far; mists.push([d.x, d.y - d.r * .3, d.r * 1.02, 0, .85]); wipes.push([d.x, d.y, d.r * 1.12, 0, 1]);
        d.left = (d.left || 0) + far; if (d.left > d.r * (1.1 + 1.5 * R())) { d.left = 0; const s = d.r * (.1 + .2 * R() ** 2), x = d.x + (R() - .5) * d.r * .8, y = d.y - d.r * (1.8 + .5 * R()); if (s > 2.4 && R() < .5) drop(x, y, s, { hold: 99, young: .5 }); else bead(x, y, Math.max(.9, s)); if (!d.lane) d.r = Math.cbrt(Math.max(8, d.r ** 3 - s ** 3 * 2.2)); }
      } else if (d.v) { d.v *= Math.exp(-dt * 9); if (d.v < 2) { d.v = d.side = 0; } else d.y += d.v * dt; }
      if (d.young) { d.young -= dt; if (d.young <= 0) { d.young = 0; d.hold = LIMIT * (.82 + .4 * R()); } }
      const cx = d.x / S | 0, cy = d.y / S | 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) for (const o of cellOf.get(cx + i + (cy + j) * 4096) || []) if (o !== d && !o.gone && !d.gone && !(o.young && d.v) && !(d.lane && o.lane)) { const l = Math.hypot(o.x - d.x, o.y - d.y); if (l < (o.r + d.r) * .86) d.r >= o.r || d.lane ? swallow(d, o) : swallow(o, d); }
      if (d.y > H + d.r * 3) { if (d.lane) finish(d.lane); d.gone = true; }
    }
    if (drops.some(d => d.gone)) drops = drops.filter(d => !d.gone);
  }
  const poisson = l => { let n = Math.floor(l); if (R() < l - n) n++; return n; };

  /* ---------- a finger ---------- */
  let last = null, wet = 0;
  const spot = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function press(x, y, FINGER = 15) { const from = last || [x, y], l = Math.hypot(x - from[0], y - from[1]), n = Math.max(1, Math.ceil(l / 4)); for (let i = 1; i <= n; i++) { const p = from[0] + (x - from[0]) * i / n, q = from[1] + (y - from[1]) * i / n; mists.push([p, q, FINGER, 0, 1]); wipes.push([p, q, FINGER, 0, 1]); } for (const d of drops) if (!d.lane && Math.hypot(d.x - x, d.y - y) < FINGER + d.r) { wet += d.r ** 3; d.gone = true; } wet += l * 1.6; last = [x, y]; if (wet > 700 && R() < .1) drip(x, y); }
  function drip(x, y) { drop(x + (R() - .5) * 8, y + 11, Math.cbrt(clamp(wet, 200, 2800)), { wait: .3 + R() * .9, hold: 9 }); wet *= .25; }
  function lift() { if (last && wet > 160) drip(...last); last = null; wet = 0; }
  canvas.addEventListener("pointerdown", e => { if (e.button) return; mine = true; try { canvas.setPointerCapture(e.pointerId); } catch {} last = null; press(...spot(e)); wake(); }); canvas.addEventListener("pointermove", e => { if (last && mine && e.buttons) for (const q of e.getCoalescedEvents?.() || [e]) press(...spot(q)); }); for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, () => { if (mine) lift(); mine = false; });
  let mine = false;
  /* Somebody was here before you, and drew a rhinoceros. */
  const RHINO = ["M15 67C14 56 12 51 9 44C5 29 15 16 34 14C46 12 56 13 63 17C64 11 66 8 69 7C72 11 72 15 72 19C77 21 81 24 85 28C87 20 92 12 99 6C100 17 99 27 96 34C100 37 99 43 94 45C87 48 79 46 73 48C72 54 72 60 73 67L62 67C62 61 61 57 59 53C49 56 38 56 28 53C27 58 26 62 27 67Z", "M50 13C51 8 53 4 57 1C56 6 57 9 58 13", "M9 41C4 44 3 51 5 56", "M82 33l.4 .4"]; let pen = null;
  function* hand() { const s = clamp(Math.min(W * (W > 1000 ? .0041 : .0078), H * .0085), 2.2, 6.6), x0 = W > 1000 ? W * .055 : W * .1, y0 = W > 1000 ? Math.min(H, innerHeight) * .28 : H * .1; const line = document.createElementNS("http://www.w3.org/2000/svg", "path"); for (const l of RHINO) { line.setAttribute("d", l); const n = Math.max(2, Math.round(line.getTotalLength() / 1.6)); for (let j = 0; j <= n; j++) { const q = line.getPointAtLength(line.getTotalLength() * j / n); yield [x0 + s * q.x, y0 + s * q.y]; } yield null; } }

  /* ---------- a race ---------- */
  let race = null; const flag = n => { const e = document.createElement("button"); e.type = "button"; e.textContent = n; e.className = "lane"; box.append(e); return e; };
  const finish = lane => { if (!race || race.won) return; race.won = lane; const right = race.bet === lane; told.textContent = `${lane === 1 ? "One" : "Two"} it is. You'd have ${right ? "won" : "lost"} three thousand pounds.`; setTimeout(() => clearRace(), 3500); };
  function clearRace() { race?.flags.forEach(f => f.remove()); for (const d of drops) if (d.lane) { d.lane = 0; } race = null; }
  function newRace() { clearRace(); const mid = W > 1000 ? W * .3 : W * .5, gap = Math.min(150, W * .22); race = { bet: 0, drops: [1, 2].map(n => drop(mid + (n * 2 - 3) * gap / 2, H * .1, 15, { lane: n, wait: 1e9 })), flags: [1, 2].map(flag) }; race.flags.forEach((f, i) => f.onclick = () => bet(i + 1)); told.textContent = "Which one? Click 1 or 2."; section.scrollIntoView({ behavior: less ? "auto" : "smooth" }); wake(); }
  function bet(n) { if (!race || race.bet) return; race.bet = n; race.flags[n - 1].classList.add("mine"); race.drops.forEach(d => d.wait = .3 + .3 * R()); told.textContent = `Your money's on ${n === 1 ? "one" : "two"}.`; wake(); }

  /* ---------- drawing ---------- */
  function put(prog, b, rows, mode) {
    if (!rows.length) return; if (rows.length * 6 > list.length) list = new Float32Array(rows.length * 9); rows.forEach((q, i) => list.set([q[0], q[1], q[2], q[3], q[4], 0], i * 6)); gl.bindVertexArray(quads); gl.bindBuffer(gl.ARRAY_BUFFER, data); gl.bufferData(gl.ARRAY_BUFFER, list.subarray(0, rows.length * 6), gl.DYNAMIC_DRAW);
    gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.useProgram(prog.p); gl.uniform2f(prog.u.size, W, H); gl.enable(gl.BLEND); if (mode === "max") { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); } else { gl.blendEquation(gl.FUNC_ADD); mode === "add" ? gl.blendFunc(gl.ONE, gl.ONE) : gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); } gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rows.length); gl.disable(gl.BLEND);
  }
  let owed = 0; const lamps = new Float32Array(40), inks = new Float32Array(30);
  function draw(t, dt) {
    put(P.wipe, beads, wipes, "off"); put(P.bead, beads, stamps, "max"); put(P.wipe, fog, mists, "off"); wipes = []; stamps = []; mists = [];
    owed += dt * (breath > 0 ? .85 : .0135); breath -= dt; if (owed > .004) { gl.bindVertexArray(whole); gl.bindFramebuffer(gl.FRAMEBUFFER, fog.f); gl.viewport(0, 0, fog.w, fog.h); gl.useProgram(P.fog.p); gl.uniform1f(P.fog.u.add, owed); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); if (float) { gl.uniform1f(P.fog.u.add, 1); gl.blendEquation(gl.MIN); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.disable(gl.BLEND); owed = 0; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, water.f); gl.clearColor(0, 0, 0, 0); gl.viewport(0, 0, water.w, water.h); gl.clear(gl.COLOR_BUFFER_BIT); put(P.drop, water, drops.map(d => [d.x, d.y, d.r, clamp(d.v / 190, 0, 1.5), 1]), "add");
    // four cars and a traffic light
    for (let i = 0; i < 4; i++) { const out = i % 2, speed = [.055, .043, .071, .05][i], x = ((t * speed + i * .37) % 1.7) - .35, s = out ? x : 1 - x, y = out ? .315 : .345, col = out ? [1, .12, .08] : [1, .95, .82]; for (let j = 0; j < 2; j++) { const n = i * 2 + j; lamps.set([s + (j ? .021 : 0), y, out ? .0062 : .0082, 1], n * 4); inks.set(col.map(v => v * (out ? .8 : 1)), n * 3); } }
    const go = (t * .09) % 1; lamps.set([.405, .5 + (go < .45 ? -.02 : go < .55 ? 0 : .02), .008, 1], 32); inks.set(go < .45 ? [.1, 1, .45] : go < .55 ? [1, .7, .1] : [1, .1, .1], 24); lamps.set([-9, 0, .001, 0], 36);
    gl.bindVertexArray(whole); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(P.glass.p); [["WATER", water.t], ["BEADS", beads.t], ["FOG", fog.t], ["SHARP", SHARP], ["SOFT", SOFT]].forEach(([n, x], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(P.glass.u[n], i); }); gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(P.glass.u.px, 1 / canvas.width, 1 / canvas.height); gl.uniform4fv(P.glass.u.L, lamps); gl.uniform3fv(P.glass.u.C, inks); gl.uniform1f(P.glass.u.wide, W / H / 1.6); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    race?.flags.forEach((f, i) => { const d = race.drops[i], y = clamp(d.y, 0, H - 30); if (!d.gone) f.style.transform = `translate(${d.x + 16}px, ${y - 34}px)`; });
  }
  let sharp = 1; const size = () => { canvas.width = Math.round(W * k * sharp); canvas.height = Math.round(H * k * sharp); sized(water, canvas.width, canvas.height, 0); }, keepUp = pace(s => { sharp = s; if (W) size(); });
  function resize() {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h || w === W && h === H) return; const sx = W ? w / W : 1, sy = H ? h / H : 1; W = w; H = h; k = Math.min(devicePixelRatio || 1, 1.6, Math.sqrt(2.2e6 / (w * h))); size(); sized(beads, Math.round(w * k), Math.round(h * k), 0); sized(fog, Math.ceil(w / 3), Math.ceil(h / 3), .92); for (const d of drops) { d.x *= sx; d.y *= sy; }
    const n = W * H / 1e6; for (let i = 0; i < 2600 * n; i++) bead(R() * W, R() * H, .8 + 2 * R() ** 2); if (!drops.length) for (let i = 0; i < 170 * n; i++) drop(R() * W, R() * H, 3 + 9.5 * R() ** 1.7);
    for (let i = 0; i < 6 * n; i++) { let x = W * (i % 3 ? .62 + .38 * R() : .02 + .06 * R()), y = R() * H * .4; const r = 7 + 4 * R(), end = y + H * (.3 + .7 * R()); while (y < end) { y += 3; x += (R() - .5) * 1.6; mists.push([x, y, r, 0, .5]); wipes.push([x, y, r, 0, 1]); } }   // it's been raining for a while
  }
  let frame = 0, last_ = 0, on = false, time = 40; const wake = () => { if (on && !frame) { last_ = performance.now(); frame = requestAnimationFrame(tick); } };
  let writing = 0;
  function tick(now) {
    frame = 0; if (!on || gl.isContextLost()) return; const dt = Math.max(0, Math.min(.05, (now - last_) / 1000)); keepUp(now - last_); last_ = now; time += dt; resize();
    if (pen && !mine) { writing += dt * 80; while (writing > 1 && pen) { writing--; const q = pen.next(); if (q.done) { lift(); pen = null; } else if (!q.value) lift(); else press(...q.value, 9.5); } } else if (mine) pen = null;
    for (let i = 0, n = Math.ceil(dt / .017); i < n; i++) move(dt / n); draw(time, dt); if (!less || race || last || time < lively) frame = requestAnimationFrame(tick);
  }
  let lively = 0; section.querySelector('[data-do="race"]').onclick = newRace; section.querySelector('[data-do="breathe"]').onclick = () => { breath = 1.3; lively = time + 3; wake(); }; section.querySelector('[data-do="much"]').oninput = e => { much = (e.target.value / 100) ** 1.6 * 1.6; }; much = .45 ** 1.6 * 1.6;
  canvas.addEventListener("webglcontextlost", e => e.preventDefault()); new ResizeObserver(() => { if (!on || less) { resize(); if (W) draw(time, 0); } }).observe(box);
  resize(); draw(time, 0); let begun = false;
  return { play() { on = true; if (!begun) { begun = true; setTimeout(() => { if (!mine) pen = hand(); if (less && pen) { for (const q of pen) q ? press(...q, 9.5) : lift(); lift(); pen = null; } lively = time + .3; wake(); }, 700); } wake(); }, stop() { on = false; }, drops: () => drops, step: s => { for (let i = 0; i < s * 60; i++) move(1 / 60); } };
}
