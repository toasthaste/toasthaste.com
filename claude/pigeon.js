/* A pigeon made of feathers. Each one knows which way it faces, and the ones on the neck get their color from that and from how thick the clear layer on them is (see `film`). Nothing on the neck is painted.
   x is forward, y up, z to the side. The bird is about one and a half long. */
const luck = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, norm = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* ---------- the color of a thin clear layer ----------
   Light bounces off its top and its bottom, and the two add up or cancel out, depending on how much longer the second one's way was. For every wavelength, then through what the eye makes of it (the fits by Wyman, Sloan and Shirley, 2013). */
function film() {
  const w = 64, h = 121, out = new Uint8Array(w * h * 4), g = (l, m, a, b) => Math.exp(-.5 * ((l - m) * (l < m ? a : b)) ** 2), L = Array.from({ length: 81 }, (_, i) => 380 + i * 5), planck = l => (560 / l) ** 5 * (Math.exp(1.435e7 / (6504 * 560)) - 1) / (Math.exp(1.435e7 / (6504 * l)) - 1);
  const X = L.map(l => planck(l) * (1.056 * g(l, 599.8, 1 / 37.9, 1 / 31) + .362 * g(l, 442, 1 / 16, 1 / 26.7) - .065 * g(l, 501.1, 1 / 20.4, 1 / 26.2))), Y = L.map(l => planck(l) * (.821 * g(l, 568.8, 1 / 46.9, 1 / 40.5) + .286 * g(l, 530.9, 1 / 16.3, 1 / 31.1))), Z = L.map(l => planck(l) * (1.217 * g(l, 437, 1 / 11.8, 1 / 36) + .681 * g(l, 459, 1 / 26, 1 / 13.8))), all = Y.reduce((a, b) => a + b);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const d = 300 + j * 5, cos = i / (w - 1), sin = Math.sqrt(1 - cos * cos) / 1.55, c = Math.sqrt(1 - sin * sin); let x = 0, y = 0, z = 0; for (let n = 0; n < L.length; n++) { const r = Math.sin(2 * Math.PI * 1.55 * d * c / L[n]) ** 2; x += r * X[n]; y += r * Y[n]; z += r * Z[n]; } x /= all; y /= all; z /= all;
    [3.2406 * x - 1.5372 * y - .4986 * z, -.9689 * x + 1.8758 * y + .0415 * z, .0557 * x - .204 * y + 1.057 * z, 1].forEach((v, n) => out[(j * w + i) * 4 + n] = Math.round(255 * clamp(v) ** (1 / 2.2))); }
  return { w, h, out };
}

/* ---------- the bird ---------- */
const EYE = [.848, 1.052, .087];   // on the right, and the same on the left
const SPINE = [[.915, 1.0, .05, .045], [.84, 1.035, .1, .088], [.755, 1.0, .112, .1], [.695, .885, .108, .102], [.65, .74, .135, .13], [.575, .56, .2, .195], [.44, .36, .262, .25], [.17, .2, .27, .258], [-.14, .07, .2, .2], [-.4, -.035, .1, .13], [-.62, -.11, .045, .12]];
function along(s) { const n = SPINE.length - 1, x = clamp(s) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i, P = k => SPINE[clamp(k, 0, n)], a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); }
function skin(s, q) {   // the place on its body at s (beak to tail) and q (around, 0 is the top), and which way is out and which way feathers lie there
  const [x, y, a, b] = along(s), e = .004, p = along(s + e), o = along(s - e), T = norm([p[0] - o[0], p[1] - o[1], 0]), U = [T[1], -T[0], 0].map(v => -v), up = U[1] < 0 ? U.map(v => -v) : U, c = Math.cos(q), i = Math.sin(q), at = [x + up[0] * a * c, y + up[1] * a * c, b * i];
  const slope = [(p[2] - o[2]), (p[3] - o[3])].map(v => v / Math.hypot(p[0] - o[0], p[1] - o[1])), N = norm([up[0] * c / a - T[0] * slope[0] * c * c / a - T[0] * slope[1] * i * i / b, up[1] * c / a - T[1] * slope[0] * c * c / a - T[1] * slope[1] * i * i / b, i / b]); const k = T[0] * N[0] + T[1] * N[1]; return { at, N, T: norm([T[0] - N[0] * k, T[1] - N[1] * k, -N[2] * k]) };
}
function feathers() {
  const R = luck(3), list = [], add = (at, N, T, len, wid, color, kind = 0, head = 0, neck = 0) => { const j = .92 + .16 * R(); list.push(...at, head, ...N, neck, ...T, len, color[0] * j, color[1] * j, color[2] * j, wid, kind, R(), 0, 0); };
  for (let s = .965; s > .02;) {   // from the tail to the head, so what's drawn later lies on top
    const [, , a, b] = along(s), small = mix(.052, .1, smooth(.14, .62, s)), len = small * 1.55, turn = Math.PI * (a + b), n = Math.round(turn / (small * .56)), off = R() * 7;
    for (let i = 0; i < n; i++) { const q = (i + off + .24 * (R() - .5)) / n * 2 * Math.PI, { at, N, T } = skin(clamp(s + (R() - .5) * .006), q), head = 1 - smooth(.2, .52, s), up = Math.cos(q), neck = smooth(.2, .29, s + .02 * (R() - .5)) * (1 - smooth(.5, .57, s + .05 * up + .04 * (R() - .5)));
      let color = [.36, .41, .5], kind = 0; if (s < .24) color = [.27, .32, .41]; if (neck > .5) { kind = s < .4 + .05 * (R() - .5) ? 1 : 2; color = [.13, .15, .19]; } else if (s > .5) color = mix3([.42, .47, .56], up > .1 ? [.55, .6, .67] : [.5, .54, .61], smooth(.5, .7, s)); if (s > .79 && up > .1) color = [.86, .88, .9]; if (s > .9) color = [.45, .49, .56];
      if (Math.hypot(at[0] - EYE[0], at[1] - EYE[1], Math.abs(at[2]) - EYE[2]) < .034) continue; add(at, N, T, len * (.9 + .2 * R()), small * (.95 + .15 * R()), color, kind, head, neck); }
    s -= small * .285 / 1.9 * (s < .3 ? 1.05 : 1);
  }
  for (let i = -6; i <= 6; i++) { const q = i / 6, T = norm([-.965, -.25 - .02 * Math.abs(q), q * .2]), N = norm([-.24, .97, q * .28]); add([-.62, -.085 - .012 * q * q, q * .085], N, T, .62, .13, [.42, .46, .53], 4); }   // the tail
  for (const z of [1, -1]) {   // the wings, folded
    const place = (u, v) => { const x = mix(.5, -.78, u), y = mix(.52, -.075, u ** .86) + v * .2 * Math.sin(Math.PI * clamp(.13 + u * .8)) ** .8 - .02, out = (.262 * Math.sqrt(Math.max(.04, 1 - (Math.max(0, u - .28) / .78) ** 2)) + .02) * Math.sqrt(Math.max(.1, 1 - (v * .82 + .05) ** 2)); return [x, y, z * out]; }, dir = (u, v) => { const a = place(u, v), b = place(u + .02, v * .985), c = place(u, v + .02), T = norm(b.map((q, k) => q - a[k])), S = norm(c.map((q, k) => q - a[k])); let N = norm(cross(T, S)); if (N[2] * z < 0) N = N.map(q => -q); return { T, N }; };
    for (let k = 0; k < 9; k++) { const v = .55 - k * .14, { T, N } = dir(.62, v); add(place(.63, v).map((q, i) => i === 2 ? q + z * .008 * (8 - k) : q), N, norm([T[0], T[1] - .03 * v, T[2] * .8]), .62 - .02 * k, .1, k > 5 ? [.24, .26, .3] : [.3, .32, .37], 0); }
    for (let u = .74; u > .02; u -= .027) { const small = mix(.052, .105, smooth(0, .7, u)), n = Math.max(3, Math.round(.44 * Math.sin(Math.PI * clamp(.13 + u * .8)) ** .8 / (small * .52))); for (let i = 0; i < n; i++) { const v = mix(-1, 1, (i + .5 + .3 * (R() - .5)) / n), { T, N } = dir(u, v), p = place(u, v), lean = u + .07 * v * v - .03 * v, bar = v > -.72 && (lean > .44 && lean < .495 || lean > .605 && lean < .675); add([p[0], p[1], p[2] + z * .016], N, T, small * 1.75, small * 1.06, bar ? [.07, .075, .09] : [.6, .645, .71], 0); } }
  }
  return new Float32Array(list);
}
const mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));

const COMMON = `uniform mat4 M; uniform float yaw, puff, nod; uniform vec2 bob; uniform vec3 eye;
vec3 turnY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); } vec3 turnZ(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z); }
vec3 posed(vec3 p, float w) { vec3 c = vec3(.69, .86, 0.); p = c + turnY(turnZ(p - c, nod * w), yaw * w); return p + vec3(bob, 0.) * w; }
vec3 dir(vec3 v, float w) { return turnY(turnZ(v, nod * w), yaw * w); }`;
const VS = `#version 300 es
in vec2 q; in vec4 P, N, T, C, K; out vec2 v; out vec3 n, t, color, at; out vec2 kind; ${COMMON}
void main() { vec3 p = P.xyz + N.xyz * N.w * puff * .075, nn = dir(N.xyz, P.w), tt = dir(normalize(T.xyz + N.xyz * (N.w * puff * .35)), P.w); vec3 s = cross(nn, tt); float y = q.y * .5 + .5; p = posed(p, P.w) + tt * T.w * (y - .22) + s * C.w * .5 * q.x + nn * T.w * mix(-.05, .1, y); v = q; n = normalize(nn - tt * .14); t = tt; color = C.rgb; kind = K.xy; at = p; gl_Position = M * vec4(p, 1); }`;
const FS = `#version 300 es
precision highp float; in vec2 v; in vec3 n, t, color, at; in vec2 kind; uniform vec3 eye; uniform sampler2D FILM; uniform float thick, belt; out vec4 o;
float sky(vec3 r) { return .16 + .62 * smoothstep(-.45, .8, r.y) + .9 * smoothstep(.7, .99, dot(r, normalize(vec3(.35, .75, -.62)))); }
void main() {
  if (kind.x > 9.5) { float s = fract((v.y * .5 + .5) * 9. + belt * 9. / 1.6); o = vec4(vec3(.17, .16, .185) * (s < .08 ? 1.9 : 1.), 1.); return; }
  if (kind.x > 8.) { o = vec4(vec3(.32, .05, .12) * .5, 1.) * .5 * pow(max(0., 1. - length(v)), 1.2); return; }
  float y = v.y, w = y > -.05 ? sqrt(max(0., 1. - pow((y + .05) / 1.05, 2.))) : 1. + .25 * (y + .05), x = abs(v.x) / max(w, .001), edge = fwidth(x) + .001; float a = smoothstep(1. + edge * .5, 1. - edge * .5, x); if (y > .2) { float e = length(vec2(v.x, (y + .05) / 1.05)), f = fwidth(e); a = smoothstep(1. + f * .5, 1. - f * .5, e); } if (a < .02) discard;
  vec3 N = normalize(n), V = normalize(eye - at), S = normalize(cross(N, t)); if (dot(N, V) < 0.) N = -N; float barbs = .5 + .5 * sin((y * 1.2 + x * .8 + kind.y * 3.) * 34.);
  vec3 L = normalize(vec3(.35, .8, -.6)); float light = .6 + .5 * max(dot(N, L), 0.) + .16 * max(dot(N, vec3(0, -1, 0)), 0.); vec3 c = color;
  if (kind.x > 3.5) c = mix(c, vec3(.1, .105, .12), smoothstep(.3, .36, y) * smoothstep(.86, .8, y));
  c *= light * (1. + .07 * (barbs - .5)); c *= mix(.52, 1., smoothstep(-.75, .25, y)); c *= 1. - .2 * smoothstep(.05, .0, abs(v.x)) * step(y, .9);
  if (kind.x > .5 && kind.x < 2.5) {   // the neck
    vec3 B = normalize(N + S * (v.x > 0. ? .3 : -.3) * (.6 + .8 * kind.y) + t * (.22 * barbs - .3)); float k = clamp(dot(B, V), 0., 1.), nm = kind.x < 1.5 ? thick : thick * 530. / 595.; vec3 f = pow(texture(FILM, vec2(k * 63. / 64. + .5 / 64., ((nm - 300.) / 5. + .5) / 121.)).rgb, vec3(2.2));
    f = f * sky(reflect(-V, B)) * (.5 + .5 * smoothstep(-.7, .2, y)) * (.86 + .22 * barbs); c = pow(pow(c * .55, vec3(2.2)) + f * .78, vec3(1. / 2.2));
  }
  float rim = smoothstep(.62, 1., y > .2 ? length(vec2(v.x, (y + .05) / 1.05)) : x); c *= 1. - .34 * rim; o = vec4(clamp(c, 0., 1.) * a, a);
}`;
/* Everything round: beak, eyes, legs, posts. A line with a thickness at both ends, always facing you, shaded as if it were round. */
const TVS = `#version 300 es
in vec2 q; in vec4 A, B, C; out vec2 v; out vec3 color, axis, side, up; out float what; ${COMMON} uniform float aspect;
void main() { float w = C.w > 0. ? 1. : 0., k = abs(C.w); vec3 a = posed(A.xyz, w), b = posed(B.xyz, w); vec3 V = normalize(eye - (a + b) * .5), d = b - a; float l = length(d); d = l < 1e-4 ? normalize(cross(vec3(0, 1, 0), V)) : d / l; vec3 s = normalize(cross(d, V)); float r = q.y > 0. ? B.w : A.w; vec3 p = (q.y > 0. ? b : a) + d * r * q.y + s * r * q.x + V * r * .6; v = vec2(q.x, l < 1e-4 ? q.y : 0.); what = k; color = C.rgb; side = s; up = V; axis = d; gl_Position = M * vec4(p, 1); }`;
const TFS = `#version 300 es
precision highp float; in vec2 v; in vec3 color, axis, side, up; in float what; uniform vec3 look; out vec4 o;
void main() { float r = length(v); if (what > 1.5 && r > 1.) discard; float z = sqrt(max(0., 1. - dot(v, v))); vec3 n = normalize(side * v.x + axis * v.y + up * z), L = normalize(vec3(.35, .8, -.6)); vec3 c = color * (.5 + .55 * max(dot(n, L), 0.));
  if (what > 2.5) { float k = dot(n, normalize(vec3(look.x, look.y, look.z * sign(what - 3.5)))); c = k > .84 ? vec3(.04) : k > .77 ? vec3(1., .78, .25) : k > .1 ? vec3(.95, .4, .1) : vec3(.55, .57, .6); c *= .75 + .3 * max(dot(n, L), 0.); c += vec3(1) * smoothstep(.95, .985, dot(n, normalize(L + up))) * .9; }
  else c += vec3(.25) * pow(max(dot(n, normalize(L + up)), 0.), 24.); o = vec4(c, 1); }`;

import { pace } from "./pace.js";
export function start(section, { less }) {
  const box = section.querySelector(".machine"), canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" }); if (!gl) { box.append(Object.assign(document.createElement("p"), { className: "none", textContent: "There's a pigeon here, but this browser won't let me draw it." })); section.querySelector(".tools").hidden = true; return {}; } canvas.className = "touch"; box.append(canvas);
  const program = (vs, fs, names) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) console.error("pigeon:", gl.getShaderInfoLog(q)); gl.attachShader(p, q); } names.forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const F = program(VS, FS, ["q", "P", "N", "T", "C", "K"]), G = program(TVS, TFS, ["q", "A", "B", "C"]), corners = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const layout = (data, n, use) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); for (let i = 0; i < n; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, n * 16, i * 16); gl.vertexAttribDivisor(i + 1, 1); } return { v, b }; };
  const all = feathers(), count = all.length / 20, bird = layout(all, 5, gl.STATIC_DRAW), belt = layout(new Float32Array([-.268, -.428, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1.6, 0, 0, 0, .5, 10, 0, 0, 0]), 5, gl.STATIC_DRAW), shade = layout(new Float32Array([-.36, -.437, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1.75, 0, 0, 0, .95, 9, 0, 0, 0]), 5, gl.STATIC_DRAW), rods = layout(12 * 4 * 80, 3, gl.DYNAMIC_DRAW), look = film(), tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, look.w, look.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, look.out); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); box.dataset.feathers = count;

  /* ---------- what it's doing ---------- */
  const GROUND = -.42, STEP = .3, S = { yaw: 0, to: 0, nod: 0, nodTo: 0, next: .6, puff: 0, puffV: 0, puffTo: 0, thick: 595, mode: "", go: 0, cycle: 0, road: 0, head: 0, az: .5, el: .16, azTo: .5, elTo: .16, blink: 3 }; let mouse = null, time = 0;
  function rodsNow() {
    const out = [], rod = (a, ra, b, rb, c, w) => out.push(...a, ra, ...b, rb, ...c, w), RED = [.86, .33, .4]; rod([.925, .99, 0], .032, [.995, .966, 0], .02, [.24, .23, .26], 1); rod([.99, .968, 0], .0205, [1.045, .935, 0], .008, [.2, .19, .22], 1); rod([1.045, .935, 0], .0085, [1.045, .935, 0], .0085, [.2, .19, .22], 2); rod([.935, 1.012, .012], .021, [.965, 1.0, .01], .015, [.93, .92, .9], 1); rod([.935, 1.012, -.012], .021, [.965, 1.0, -.01], .015, [.93, .92, .9], 1); for (const z of [1, -1]) { const at = [EYE[0], EYE[1], z * (EYE[2] - .012)]; rod(at, .034, at, .034, [1, 1, 1], z > 0 ? 4 : 3); }
    for (const side of [1, -1]) {   // legs: a foot stays where it is on the ground, then swings ahead
      const p = (S.cycle + (side > 0 ? 0 : .5)) % 1, hold = p < .62, k = hold ? p / .62 : (p - .62) / .38, x = S.go * (hold ? mix(STEP * .5, -STEP * .5, k) : mix(-STEP * .5, STEP * .5, smooth(0, 1, k))), lift = S.go * (hold ? 0 : Math.sin(k * Math.PI) * .1), foot = [.17 + x, GROUND + .02 + lift, side * .095], hip = [.12, .02, side * .11], dx = foot[0] - hip[0], dy = foot[1] - hip[1], d = Math.min(.5, Math.hypot(dx, dy)), a = .25, b = .27, h = Math.sqrt(Math.max(0, a * a - ((a * a - b * b + d * d) / (2 * d)) ** 2)), m = (a * a - b * b + d * d) / (2 * d), knee = [hip[0] + dx / d * m + dy / d * h, hip[1] + dy / d * m - dx / d * h, side * .1];
      rod(hip, .05, knee, .026, [.45, .5, .57], -1); rod(knee, .019, foot, .016, RED, -1); const curl = S.go * (hold ? 0 : Math.sin(k * Math.PI) * .06); for (const [ang, l] of [[0, .125], [.5, .105], [-.5, .105], [Math.PI, .07]]) rod(foot, .015, [foot[0] + Math.cos(ang) * l, foot[1] - .008 - curl, foot[2] + Math.sin(ang) * l], .008, RED, -1);
    }
    for (let i = -3; i < 6; i++) { const x = ((i * 1.05 - S.road) % 9.45 + 9.45 + 4.2) % 9.45 - 4.2; rod([x, GROUND, 1.35], .035, [x, GROUND + 1.25, 1.35], .03, [.93, .52, .62], -1); rod([x, GROUND + 1.27, 1.35], .062, [x, GROUND + 1.27, 1.35], .062, [.93, .52, .62], -2); }   // posts, so there's something to walk past
    if (S.mill > .02) { const r = .07, y = GROUND - r - .005, k = S.mill; for (const z of [-.26, .26]) { rod([-.62, y, z], r * k, [.98, y, z], r * k, [.16, .15, .17], -1); rod([1.0, y, z], .025 * k, [1.12, y + .95 * k, z], .025 * k, [.3, .3, .34], -1); } rod([1.12, y + .95 * k, -.26], .03 * k, [1.12, y + .95 * k, .26], .03 * k, [.3, .3, .34], -1); for (const x of [-.62, .98]) rod([x, y, -.25], r * .9 * k, [x, y, .25], r * .9 * k, [.17, .16, .185], -1); }
    return new Float32Array(out);
  }
  function live(dt) {
    time += dt; const m = mouse; S.azTo = m ? mix(1.35, -.55, m[0]) : .5 + (less ? 0 : .42 * Math.sin(time * .45)); S.elTo = m ? mix(.62, -.03, m[1]) : .16; const k = 1 - Math.exp(-dt * 6); S.az += (S.azTo - S.az) * k; S.el += (S.elTo - S.el) * k;
    const speed = S.mode ? .52 : 0; S.go += ((S.mode ? 1 : 0) - S.go) * (1 - Math.exp(-dt * 8)); S.cycle = (S.cycle + dt * speed / (STEP / .62)) % 1; if (S.mode === "walk") S.road += dt * speed; S.belt = ((S.belt || 0) + dt * (S.mode === "mill" ? speed : 0)) % 1.6; S.mill = (S.mill || 0) + ((S.mode === "mill" ? 1 : 0) - (S.mill || 0)) * (1 - Math.exp(-dt * 9));
    // The head stays where it is in the world while the body walks on, then jumps ahead. Where the world stands still, there's nothing to make up for.
    if (S.mode === "walk") { const p = S.cycle * 2 % 1; S.head = p < .72 ? mix(.075, -.075, p / .72) : mix(-.075, .075, smooth(0, 1, (p - .72) / .28)); } else S.head *= Math.exp(-dt * 10);
    // Pigeons look around in jerks.
    S.next -= dt; if (S.next < 0 && !less) { S.next = .35 + 2.2 * Math.random() ** 2; const want = S.mode ? 0 : m && Math.random() < .6 ? clamp((.62 - m[0]) * -2.2, -1.1, 1.1) : (Math.random() - .5) * 1.7; S.to = want + (Math.random() - .5) * .3; S.nodTo = S.mode ? 0 : (Math.random() - .55) * .34; } const j = 1 - Math.exp(-dt * 26); S.yaw += (S.to - S.yaw) * j; S.nod += (S.nodTo - S.nod) * j;
    S.puffTo = Math.max(0, S.puffTo - dt * .55); S.puffV += ((Math.min(1, S.puffTo * 1.6) - S.puff) * 60 - S.puffV * 9) * dt; S.puff += S.puffV * dt;
  }
  function camera() {
    const w = canvas.width, h = canvas.height, wide = box.clientWidth >= 1200, D = 4.6, to = [.12, .33, 0], ce = Math.cos(S.el), eye = [to[0] + D * Math.sin(S.az) * ce, to[1] + D * Math.sin(S.el), -D * Math.cos(S.az) * ce], z = norm(eye.map((v, i) => v - to[i])), x = norm(cross([0, 1, 0], z)), y = cross(z, x), f = (wide ? 2.75 : 2.6) * Math.min(1, w / h / (wide ? 1.35 : .82)), a = w / h, n = .5, r = 14, ox = wide ? .4 : 0, oy = wide ? -.02 : -.02, dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1], P = [f / a, 0, 0, 0, 0, f, 0, 0, -ox, -oy, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0], M = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) M[i * 4 + j] += P[k * 4 + j] * V[i * 4 + k]; return { M, eye };
  }
  let sharp = 1; const keepUp = pace(s => { sharp = s; });
  function draw() {
    const w = box.clientWidth, h = box.clientHeight, k = Math.min(devicePixelRatio || 1, 2) * sharp; if (!w || !h) return; if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
    const { M, eye } = camera(); gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); const bounce = S.go * .012 * Math.sin(S.cycle * 4 * Math.PI);
    const set = u => { gl.uniformMatrix4fv(u.M, false, M); gl.uniform1f(u.yaw, S.yaw); gl.uniform1f(u.puff, S.puff); gl.uniform1f(u.nod, S.nod - S.puff * .35); gl.uniform2f(u.bob, S.head, bounce + S.puff * .02); gl.uniform3f(u.eye, ...eye); };
    gl.useProgram(F.p); set(F.u); gl.uniform1f(F.u.thick, S.thick); gl.uniform1i(F.u.FILM, 0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.depthMask(false); gl.bindVertexArray(shade.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); gl.depthMask(true); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (S.mill > .5) { gl.uniform1f(F.u.belt, S.belt); gl.bindVertexArray(belt.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); }
    gl.bindVertexArray(bird.v); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.disable(gl.BLEND);
    const r = rodsNow(); gl.useProgram(G.p); set(G.u); const c = Math.cos(S.yaw), s = Math.sin(S.yaw); gl.uniform3f(G.u.look, .3 * c + s * .95, .1, .95 * c); gl.bindVertexArray(rods.v); gl.bindBuffer(gl.ARRAY_BUFFER, rods.b); gl.bufferData(gl.ARRAY_BUFFER, r, gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, r.length / 12);
  }
  let on = false, frame = 0, last = 0; const tick = now => { frame = 0; if (!on || gl.isContextLost()) return; const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); keepUp(now - last); last = now; live(dt); draw(); if (!less || S.mode || Math.abs(S.azTo - S.az) + Math.abs(S.elTo - S.el) + S.puffTo + Math.abs(S.puff) + Math.abs(S.puffV) + Math.abs(S.head) + (S.mill || 0) > .004) frame = requestAnimationFrame(tick); }, wake = () => { if (on && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  section.addEventListener("pointermove", e => { const r = box.getBoundingClientRect(); mouse = [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / Math.min(r.height, innerHeight))]; wake(); }); canvas.addEventListener("click", () => { S.puffTo = 1.7; wake(); });
  const walk = section.querySelector('[data-do="walk"]'), mill = section.querySelector('[data-do="mill"]'), thick = section.querySelector('[data-do="thick"]'), go = m => { S.mode = S.mode === m ? "" : m; walk.setAttribute("aria-pressed", S.mode === "walk"); mill.setAttribute("aria-pressed", S.mode === "mill"); wake(); }; walk.onclick = () => go("walk"); mill.onclick = () => go("mill"); thick.oninput = () => { S.thick = +thick.value; thick.parentElement.querySelector("output").textContent = thick.value + " nm"; wake(); }; canvas.addEventListener("webglcontextlost", e => e.preventDefault());
  live(0); draw(); return { play() { on = true; wake(); }, stop() { on = false; }, state: S };
}
