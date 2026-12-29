/* How one page gives way to another. The old page becomes a picture that lies on top of the new one, and that picture melts, burns, dissolves...
   The new page is already there and alive underneath. layout.js decides when, snap.js takes the picture.

   A page's `arrive` says how it comes in when someone clicks a link to it on another page: { how, secs, dir }. how: one of TURNS. dir: which way things go, 0 is up, then clockwise. */

// name: what the editor calls it. secs: how long it usually takes. dir: which way it usually goes, if that can be picked
export const TURNS = {
  fade: { name: "Fades", secs: .8 }, slide: { name: "Slides away", secs: .8, dir: 270 }, peel: { name: "Turns over like paper", secs: 1.3, dir: 315 }, hole: { name: "A hole opens", secs: 1 },
  drops: { name: "Drops of water", secs: 2.4 }, melt: { name: "Melts", secs: 1.9, dir: 180 }, swirl: { name: "Down the drain", secs: 1.7 }, ripple: { name: "Ripples", secs: 1.4 },
  burn: { name: "Burns away", secs: 2 }, shatter: { name: "Falls to pieces", secs: 1.8, dir: 180 }, pixel: { name: "Big pixels", secs: 1 }, glitch: { name: "Glitches", secs: .7 },
};
export const turnSecs = a => Math.max(.1, a.secs ?? TURNS[a.how]?.secs ?? .8), turnDir = a => a.dir ?? TURNS[a.how]?.dir ?? 180;

const RANDOM = `float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;
const FLAT = `#version 300 es
out vec2 uv; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); uv = vec2(p.x, -p.y) * .5 + .5; gl_Position = vec4(p, 0, 1); }`;
/* In all of these: uv goes from the top left corner (0, 0) to the bottom right (1, 1). T goes from 0 (only the old page) to 1 (nothing of it left). at: where it starts, res: the size in px,
   far: how far the farthest corner is from there, dir: which way it goes, span: how far that is until it's out of sight. Colors have their see-through multiplied in. */
const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D pic; uniform vec2 res, at, dir; uniform float T, far, span, seed;
${RANDOM}
float noise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float hills(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
float ease(float t) { return t * t * (3. - 2. * t); }
vec4 old(vec2 q, float blur) { vec2 a = min(q, 1. - q) * res; return textureLod(pic, clamp(q, 0., 1.), blur) * clamp(min(a.x, a.y) + .5, 0., 1.); }
vec4 old(vec2 q) { return old(q, 0.); }
`;
const CODE = {
  fade: `void main() { o = old(uv) * (1. - ease(T)); }`,
  slide: `void main() { float e = ease(T); vec2 q = uv - dir * e * (span + 40.) / res, b = max(max(-q, q - 1.), 0.) * res; o = old(q); o.a = max(o.a, .35 * exp(-length(b) / 26.) * (1. - e)); }`,
  // The edges bend what's right behind them, like a drop of glass.
  hole: `void main() { vec2 d = (uv - at) * res; float r = length(d), R = ease(T) * (far + 60.), k = 1. - clamp((r - R) / 50., 0., 1.); vec2 n = d / max(r, 1.); k *= k; o = old(uv - n * k * 36. / res); o.rgb *= 1. - .3 * k * max(dot(n, vec2(.6, .8)), 0.); o.rgb += .35 * k * max(dot(n, vec2(-.6, -.8)), 0.) * o.a; o *= smoothstep(R - 1., R + 1., r + .001); }`,
  ripple: `void main() { vec2 d = (uv - at) * res; float r = length(d), x = r - T * (far + 420.), w = sin(x / 17.) * exp(-pow((x + 120.) / 105., 2.)); vec2 n = d / max(r, 1.); o = old(uv - n * w * 17. / res); o.rgb *= 1. + .22 * w * dot(n, vec2(-.6, -.8)); o *= smoothstep(-270., -110., x); }`,
  swirl: `void main() { vec2 d = (uv - at) * res; float r = length(d), e = ease(T), a = e * 8. * exp(-r / (far * .45)), c = cos(a), s = sin(a); d = mat2(c, s, -s, c) * d; vec2 q = d * (1. + 2.5 * e) + d / max(r, 1.) * e * e * far * 1.25; o = old(at + q / res, e * 1.6); o.rgb *= 1. - .75 * e * exp(-r / 150.); }`,
  melt: `void main() { vec2 p = uv * res, s = vec2(-dir.y, dir.x); float v = dot(p, s) / 130., w = .5 * noise(vec2(v * .5, seed)) + .35 * noise(vec2(v * 1.7, seed + 5.)) + .15 * noise(vec2(v * 6., seed + 9.)), e = max(T * 1.75 - w * .75, 0.), run = pow(e, 2.2) * span * 1.15;
    p -= dir * run + s * sin(dot(p, dir) / 70. + v * 3.) * min(run, 60.) * .1; vec2 a = min(p, res - p); float edge = dot(p - res * .5, dir) + span * .5; o = old(p / res); o.rgb *= 1. - .3 * smoothstep(16., 0., edge) * step(1., run); o.rgb += .16 * smoothstep(7., 0., abs(edge - 9.)) * step(1., run) * o.a; }`,
  // Paper that curls around a cylinder, which rolls over it. f: where that is, r: how thick. Behind it is the new page, on top the back of the paper.
  peel: `vec4 paper(float s, float u) { return old(uv + dir * (s - u) / res); }
    void main() { vec2 p = uv * res; float u = dot(p, dir), from = min(0., res.x * dir.x) + min(0., res.y * dir.y), r = .075 * (res.x + res.y) * .5 + 20., f = from + (span + r * 1.3) * ease(T); vec4 back = vec4(0); float shade = 1.;
      if (u < f - r) { o = vec4(0); return; }
      if (u < f) { float t = asin((f - u) / r); back = paper(f - r * (3.14159 - t), u); shade = .74 + .26 * cos(t); o = paper(f - r * t, u); o.rgb *= 1. - .35 * (1. - cos(t)); }
      else { back = paper(f - 3.14159 * r - (u - f), u); shade = 1.; o = old(uv); float near = paper(f - 3.14159 * r, u).a; o.rgb *= 1. - .38 * near * exp(-(u - f) / 38.); }
      back.rgb = mix(vec3(.965, .955, .93) * back.a, back.rgb, .16) * shade; o = back + o * (1. - back.a); }`,
  burn: `void main() { vec2 p = uv * res; float r = length((uv - at) * res), e = T * 1.42 - (r / far * .8 + hills(p / 150. + seed) * .55 - .1), dark = smoothstep(-.17, -.02, e), glow = smoothstep(-.05, -.012, e) * (.55 + .45 * noise(p / 3. + T * 60.));
    o = old(uv); o.rgb = mix(o.rgb, vec3(.07, .03, .015) * o.a, dark * .93); o.rgb += (vec3(1., .4, .07) * glow + vec3(.9, .8, .5) * smoothstep(-.016, -.003, e)) * o.a; o = min(o, 1.) * (1. - smoothstep(-.004, .004, e)); }`,
  // Drops land, spread, and wash the old colors out. m: how far inside the nearest drop's edge this spot is, wash: how much is gone
  drops: `void main() { vec2 p = uv * res, bend = vec2(0); float m = -1e3, wash = 0., now = T * 1.25, rough = (noise(p / 24. + seed) - .5) * 26.;
      for (int layer = 0; layer < 2; layer++) { float S = layer == 0 ? 230. : 130.; vec2 c = floor(p / S); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
        vec2 b = c + vec2(i, j), k = b + seed + float(layer) * 31.; float h = hash(k), start = .5 * length((b + .5) * S - at * res) / far + .32 * hash(k + 7.), age = now - start; if (age <= 0.) continue;
        vec2 d = p - (b + .5 + .8 * (vec2(hash(k + 3.), h) - .5)) * S; float R = S * (.6 + .6 * h) * (1. - exp(-age * 9.)) * 1.2, e = R - length(d) + rough * min(1., age * 6.); if (e > m) { m = e; bend = d / max(length(d), 1.); } wash = max(wash, smoothstep(0., 46., e) * smoothstep(.05, .42, age)); } }
      wash = max(wash, smoothstep(.76, .99, T)); float in_ = smoothstep(0., 60., m); o = old(uv - bend * in_ * (1. - in_) * 26. / res, in_ * 4.); o.rgb *= 1. - .24 * smoothstep(0., 2., m) * (1. - smoothstep(3., 15., m)); o.rgb += .2 * o.a * smoothstep(0., 4., m) * (1. - smoothstep(4., 12., m)) * max(dot(bend, vec2(-.6, -.8)), 0.); o *= 1. - wash; }`,
  pixel: `void main() { vec2 p = uv * res; float L = floor(mix(2., 6.7, min(T / .62, 1.))), s = pow(2., L); vec2 c = floor(p / s); o = textureLod(pic, clamp((c + .5) * s / res, 0., 1.), L - 1.); if (hash(c + seed) < smoothstep(.45, 1., T) * 1.02) o = vec4(0); }`,
  glitch: `void main() { vec2 p = uv * res; float k = floor(T * 22.), row = floor(p.y / mix(10., 60., hash(vec2(k, 3.)))), on = step(1. - (.25 + .6 * T), hash(vec2(row, k))); vec2 q = uv + vec2((hash(vec2(row * 1.3, k + 7.)) - .5) * .5 * on * T, 0), sp = vec2((.004 + .02 * T) * step(.4, hash(vec2(k, 9.))), 0);
    vec4 a = old(q + sp), b = old(q), c = old(q - sp); o = vec4(a.r, b.g, c.b, max(a.a, max(b.a, c.a))); if (hash(vec2(floor(p.x / 160.), row) + floor(T * 9.) * 3.) < pow(T, 1.6) * 1.1) o = vec4(0); }`,
  shatter: `in float lit; void main() { o = old(uv); o.rgb *= lit; }`,
};
// Torn into triangles that fit together, and each of them falls and tumbles.
const PIECES = `#version 300 es
precision highp float; uniform vec2 res, at, dir; uniform float T, far, seed; uniform vec2 grid; out vec2 uv; out float lit; ${RANDOM}
const vec2 Q[12] = vec2[12](vec2(0, 0), vec2(1, 0), vec2(1, 1), vec2(0, 0), vec2(1, 1), vec2(0, 1), vec2(0, 0), vec2(1, 0), vec2(0, 1), vec2(1, 0), vec2(1, 1), vec2(0, 1));
vec2 corner(vec2 c) { vec2 j = (vec2(hash(c + seed), hash(c * 1.7 + 9. + seed)) - .5) * .8; if (c.x < .5 || c.x > grid.x - .5) j.x = 0.; if (c.y < .5 || c.y > grid.y - .5) j.y = 0.; return (c + j) / grid; }
void main() {
  int cell = gl_VertexID / 6, k = gl_VertexID % 6; vec2 c = vec2(cell % int(grid.x), cell / int(grid.x)); int from = hash(c + 40. + seed) < .5 ? 6 : 0, first = from + k / 3 * 3; uv = corner(c + Q[from + k]); vec2 mid = (corner(c + Q[first]) + corner(c + Q[first + 1]) + corner(c + Q[first + 2])) / 3. * res, id = c + float(k / 3) * .5 + seed;
  vec2 away = mid - at * res; float t = max(0., T * 1.55 - .5 * length(away) / far - .12 * hash(id)), spin = (hash(id + 3.) - .5) * 11. * t, w = hash(id + 5.) * 6.283, cs = cos(spin), sn = sin(spin); vec3 ax = vec3(cos(w), sin(w), .35), v = vec3(uv * res - mid, 0); ax = normalize(ax); v = v * cs + cross(ax, v) * sn + ax * dot(ax, v) * (1. - cs);
  vec2 p = mid + v.xy / (1. - v.z / 900.) + away / (length(away) + 60.) * 190. * t * (1. + hash(id + 8.)) + dir * max(res.x, res.y) * 1.7 * t * t; lit = 1. - .45 * abs(sn) * min(t * 5., 1.); gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0, 1);
}`;

/* Lays pic (a canvas, as big as the window or as big as host) on top of everything. Gives back { canvas, run(), stop() }: until run() it looks like nothing has changed.
   at: where it starts, from 0 to 1 in both directions. host: goes in there instead of over the window. run() is done when nothing's left. */
export function cover(pic, { how = "fade", secs, dir, at = [.5, .5], host } = {}) {
  if (!TURNS[how]) how = "fade"; const canvas = document.createElement("canvas"), long = turnSecs({ how, secs }) * 1000; canvas.className = "turning"; canvas.setAttribute("aria-hidden", "true"); if (host) canvas.style.position = "absolute"; else canvas.style.width = document.documentElement.clientWidth + "px"; canvas.width = pic.width; canvas.height = pic.height;
  let gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: how === "shatter", depth: false, stencil: false, failIfMajorPerformanceCaveat: true }), draw = null, over = false, end;
  if (gl) try {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, how === "shatter" ? PIECES : FLAT], [gl.FRAGMENT_SHADER, HEAD + CODE[how]]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join("\n")); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray());
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const w = host ? host.clientWidth : document.documentElement.clientWidth, h = host ? host.clientHeight : innerHeight, a = turnDir({ how, dir }) * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), u = n => gl.getUniformLocation(p, n), far = Math.max(...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => Math.hypot((x - at[0]) * w, (y - at[1]) * h))), grid = [Math.max(3, Math.round(w / 105)), Math.max(3, Math.round(h / 95))];
    // How far it is until it's out of sight: sliding straight out of the window, or all the way across it from corner to corner.
    const span = how === "slide" ? Math.min(Math.abs(dx) > 1e-3 ? w / Math.abs(dx) : 1e9, Math.abs(dy) > 1e-3 ? h / Math.abs(dy) : 1e9) : Math.abs(dx) * w + Math.abs(dy) * h;
    gl.uniform2f(u("res"), w, h); gl.uniform2f(u("at"), ...at); gl.uniform2f(u("dir"), dx, dy); gl.uniform1f(u("far"), far); gl.uniform1f(u("span"), span); gl.uniform1f(u("seed"), Math.floor(Math.random() * 90)); gl.uniform2f(u("grid"), ...grid); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0);
    const T = u("T"); draw = t => { gl.uniform1f(T, t); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, how === "shatter" ? grid[0] * grid[1] * 6 : 3); }; draw(0); if (gl.isContextLost()) draw = null;
  } catch (e) { console.warn("turn:", e); draw = null; }
  let shown = canvas; if (!draw) { shown = pic; pic.className = "turning"; pic.style.cssText = canvas.style.cssText; pic.setAttribute("aria-hidden", "true"); }   // without a graphics chip it just fades
  (host || document.body).append(shown);
  const stop = () => { if (over) return; over = true; shown.remove(); gl?.getExtension("WEBGL_lose_context")?.loseContext(); end?.(); };
  return { canvas: shown, stop, draw, run: () => new Promise(ok => {
    end = ok; if (over) return ok(); if (!draw) { const a = shown.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.min(long, 700), fill: "forwards" }); a.onfinish = a.oncancel = stop; return; }
    let start = 0, last = 0, t = 0; const step = now => { if (over) return; if (last) t += Math.min(now - last, 50); last = now; start ||= now; if (t >= long || gl.isContextLost()) return stop(); draw(t / long); requestAnimationFrame(step); }; requestAnimationFrame(step); setTimeout(stop, long * 3 + 3000);   // in case nobody's looking: a hidden tab draws nothing
  }) };
}
