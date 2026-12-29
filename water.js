/* Watercolor for a page's background: paint on paper, which visitors can wet, push around and add to.

   It's a small simulation. Water flows over the paper and creeps into it. Paint floats in the water or sticks to the paper. Colors mix by how much light they take away, like real paint, so
   blue over yellow is green. On dark paper it's the other way around, and paint adds light.
   Nothing runs until something gets wet, and once it's dry it sleeps again. Only pages that use this load it. Without a graphics chip, the background is just its color.

   A page's ground.paint is, with only what's different from usual in there:
     colors   up to five of them, for the washes. seed: which painting it is, size: how big the washes are in %, k: how strong the paint is in %, full: how much of the paper they cover in %, free: true leaves the edges free
     of       "ground" when the background itself is the paint (its pattern, gradient or picture), instead of washes
     mouse    "" (press and drag), "move" (wherever the mouse goes) or "none"
     brush    how wide it is, in px. ink: what's on it: nothing for just water, a color, or "all" for its colors, one after another
     dries    how many seconds it takes to dry
     by       what it does by itself: "" nothing, "drops" (one falls now and then) or "turn" (it becomes another painting). every: about how many seconds are in between
   The paper is the background's own color. */

export const PAINT = { colors: ["#fa8c6b", "#fccc59", "#8cc79e", "#5999cc", "#a880cc"], seed: 4, size: 100, k: 85, full: 34, mouse: "", brush: 46, dries: 12, by: "" };
export const wash = (p, k) => p?.[k] ?? PAINT[k], often = p => p?.every ?? (p?.by === "drops" ? 4 : 20);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MOST = 1.5e6, CELL = 2.9, MANY = 8;   // MOST: how many pixels the paint has at most, CELL: how big the water's squares are, in px
export function rgb(c) { let h = /^#([0-9a-f]{3,8})$/i.exec(c || "")?.[1] || "ffffff"; if (h.length < 6) h = [...h].map(q => q + q).join(""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); }
const bright = ([r, g, b]) => .3 * r + .59 * g + .11 * b;

/* ---------- for the graphics chip ---------- */
const ALL = `#version 300 es
in vec2 a; out vec2 uv; uniform float flip; void main() { uv = vec2(a.x, a.y * flip) * .5 + .5; gl_Position = vec4(a, 0, 1); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 uv;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float hills(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
uniform vec3 sheet; uniform float dark;
vec3 soak(vec3 c) { return max(dark > .5 ? -log(clamp(1. - c, .015, 1.) / max(1. - sheet, .015)) : -log(clamp(c, .015, 1.) / max(sheet, .015)), 0.); }   // how much light it takes away (or adds, on dark paper)
vec3 seen(vec3 d) { return dark > .5 ? 1. - (1. - sheet) * exp(-d) : sheet * exp(-d); }
uniform vec4 seg[${MANY}], tip[${MANY}]; uniform float strokes;   // brushes: where they came from and got to, and how fast, wide and wet they are
float under(vec2 p, int i) { vec2 ab = seg[i].zw - seg[i].xy; float k = clamp(dot(p - seg[i].xy, ab) / max(dot(ab, ab), 1e-3), 0., 1.); vec2 e = p - seg[i].xy - ab * k; return tip[i].w * exp(-dot(e, e) / (tip[i].z * tip[i].z)); }
`;
const CODE = {
  paper: `uniform vec2 res; out vec4 o; void main() { vec2 p = uv * res; o = vec4(hills(p / 5.) * .55 + hills(p / 1.7 + 40.) * .25 + noise(p / 90.) * .2, hills(p / 70. + 9.), 0, 1); }`,
  picture: `uniform sampler2D pic; out vec4 o; void main() { o = vec4(soak(texture(pic, uv).rgb), 1); }`,
  // Washes over each other. at: which spot of the page the middle is, unit: how many px one step of the pattern is
  washes: `uniform vec2 res; uniform float seed, unit, strong, edges, many, full; uniform vec3 inks[5]; out vec4 o; void main() {
    vec2 p = (uv - vec2(.5, 0)) * res / unit + seed * 7.13; vec3 d = vec3(0); p += (vec2(hills(p * 1.3 + 3.), hills(p * 1.3 + 17.)) - .5) * 1.5;
    for (int i = 0; i < 5; i++) { float f = float(i); if (f >= many) break;
      float had = smoothstep(.08, .55, dot(d, vec3(.333))), k = hills(p * (.8 + .12 * f) + f * 13.7 + seed), from = mix(.87, .30, pow(full, .6)) + .085 * had, body = smoothstep(from - .035, from + .035, k), rim = exp(-pow((k - from) / .016, 2.)), in_ = smoothstep(from, from + .22, k);   // paint gathers at the edge of a wash, and thins out toward its middle
      d += inks[i] * (body * (.18 + 1.1 * pow(hills(p * 2.2 + f * 5.), 1.5)) * (1. - .35 * in_) + rim * .30) * (1. - .55 * had); }   // had: a wash mostly flows around the paint that's there already, and is thinner on top of it. Otherwise three of them make mud
    vec2 q = uv - .5; if (edges > .5) d *= smoothstep(.62, .30, length(q * vec2(1., 1.1)) + .22 * (hills(p * 1.7) - .5)); o = vec4(d * strong, 1);
  }`,
  // x: how deep the water is, y and z: how fast it flows
  water: `uniform sampler2D water, paper; uniform vec2 res, cell; uniform float dt, h, dry, falling; uniform vec4 drop[${MANY}]; out vec4 o;
    vec4 W(vec2 p) { return texture(water, p); } float P(vec2 p) { return texture(paper, p).x; }
    void main() {
      vec2 X = vec2(cell.x, 0), Y = vec2(0, cell.y), p = uv * res; vec4 w = W(uv), q = W(uv - dt * w.yz / res), l = W(uv - X), r = W(uv + X), t = W(uv - Y), b = W(uv + Y); float pa = P(uv);
      vec2 v = mix(q.yz, (l.yz + r.yz + t.yz + b.yz) * .25, .30); float d = q.x;
      v -= 6400. * dt * .5 * vec2(r.x - l.x + .10 * (P(uv + X) - P(uv - X)), b.x - t.x + .10 * (P(uv + Y) - P(uv - Y))); d -= d * .5 * (r.y - l.y + b.z - t.z) / h * dt;
      float around = (l.x + r.x + t.x + b.x) * .25; d += (around - d) * (d > .02 ? .12 : .30 * smoothstep(.05, .16, around - .16 * (pa - .35)));   // creeps into dry paper, faster where it's low
      for (int i = 0; i < ${MANY}; i++) { if (float(i) >= strokes) break; float g = under(p, i); d += g * 7. * dt * max(0., 1. - d); v += (tip[i].xy * .7 - v) * g * .22; }
      for (int i = 0; i < ${MANY}; i++) { if (float(i) >= falling) break; vec2 f = p - drop[i].xy; float s = drop[i].z * (1. + .5 * (texture(paper, uv).y - .5)); d += drop[i].w * smoothstep(s, s * .55, length(f)); v += drop[i].w * f / (length(f) + 6.) * 90. * smoothstep(s * 1.3, 0., length(f)); }
      d = min(d, 1.6) - dry * dt * (.7 + .6 * pa); float wet = smoothstep(0., .05, d); v = clamp(v * exp(-dt * 3.2) * wet, -900., 900.); o = vec4(max(d, 0.), v, 0);
    }`,
  // Two pictures at once: what floats (and how far this spot has turned into the next painting, until it's dry or gets smeared), and what's stuck to the paper
  paint: `uniform sampler2D water, paper, floating, stuck, next; uniform vec2 res, cell; uniform float dt, turning, keep, finish, falling; uniform vec3 ink[${MANY}], dye[${MANY}]; uniform vec4 drop[${MANY}]; layout(location = 0) out vec4 f; layout(location = 1) out vec4 s;
    void main() {
      vec4 w = texture(water, uv), here = texture(floating, uv), st = texture(stuck, uv); float pa = texture(paper, uv).x, wet = smoothstep(.0, .11, w.x + (pa - .5) * .07 * step(.001, w.x)); vec2 X = vec2(cell.x, 0), Y = vec2(0, cell.y), at = uv * res;
      vec3 p = texture(floating, uv - dt * w.yz / res).rgb, av = (texture(floating, uv - X).rgb + texture(floating, uv + X).rgb + texture(floating, uv - Y).rgb + texture(floating, uv + Y).rgb) * .25; p = mix(p, av, .35 * wet);
      float touched = here.a; if (turning > .5) { touched = max(touched, smoothstep(.03, .16, w.x + (pa - .5) * .12)); touched = max(touched, smoothstep(.55, 1., (texture(floating, uv - X * 2.).a + texture(floating, uv + X * 2.).a + texture(floating, uv - Y * 2.).a + texture(floating, uv + Y * 2.).a) * .25) * .9); touched = max(touched, finish); }
      float rub = 0.; for (int i = 0; i < ${MANY}; i++) { if (float(i) >= strokes) break; rub += under(at, i); }   // a brush rubs the paint loose
      touched *= 1. - min(1., rub * dt * 14.);
      vec3 up = st.rgb * min(1., dt * (wet * mix(1.5, 5., touched) + 7. * rub) * (1.2 - .5 * pa)), down = p * min(1., dt * mix(9., .55, wet) * (.75 + .6 * (1. - pa)));
      p += up - down; vec3 c = st.rgb - up + down;
      p *= exp(-dt * 1.6 * touched); c = mix(c, max(texture(next, uv).rgb - p, 0.), (1. - exp(-dt * mix(3.2, .9, wet) * (1. + 3. * finish))) * touched);
      for (int i = 0; i < ${MANY}; i++) { if (float(i) >= strokes) break; float g = smoothstep(.33, .47, under(at, i) / max(tip[i].w, .01) + (pa - .5) * .12) * tip[i].w; p += max(ink[i] * 1.05 - p - c * .6, 0.) * min(1., g * dt * 9.); }   // up to the brush's own color, not darker and darker
      for (int i = 0; i < ${MANY}; i++) { if (float(i) >= falling) break; p += dye[i] * smoothstep(drop[i].z, drop[i].z * .3, length(at - drop[i].xy)); }
      f = vec4(min(p, 6.), touched * keep); s = vec4(min(c, 6.), 1);
    }`,
  put: `uniform sampler2D pic, had; uniform vec4 at; layout(location = 0) out vec4 f; layout(location = 1) out vec4 s; void main() { vec2 q = uv * at.xy + at.zw; f = vec4(0); s = vec4(q.x >= 0. && q.y >= 0. && q.x <= 1. && q.y <= 1. ? texture(had, q).rgb : texture(pic, uv).rgb, 1); }`,
  show: `uniform sampler2D water, paper, floating, stuck; uniform vec2 cell; uniform float grain; out vec4 o; void main() {
    float pa = texture(paper, uv).x; vec4 w = texture(water, uv); vec3 d = (texture(stuck, uv).rgb + texture(floating, uv).rgb) * (1. + grain * .42 * (.5 - pa)); vec2 g = vec2(texture(water, uv + vec2(cell.x, 0)).x - texture(water, uv - vec2(cell.x, 0)).x, texture(water, uv + vec2(0, cell.y)).x - texture(water, uv - vec2(0, cell.y)).x);
    vec3 c = seen(d) * (1. + grain * .03 * (pa - .5)); float wet = smoothstep(0., .1, w.x); c *= 1. - .035 * wet; c += .22 * wet * clamp(dot(g, vec2(-1.2, -1.6)), 0., 1.); o = vec4(c, 1);
  }`,
};

/* host: the element with the background. It gets a canvas right behind everything, that stays put while the page scrolls. Gives back nothing when this browser can't do it. */
export function makeWater(host) {
  const canvas = document.createElement("canvas"); canvas.className = "water"; canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true }); if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
  const programs = {}, all = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, all); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  function program(name) {
    if (programs[name]) return programs[name]; const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, ALL], [gl.FRAGMENT_SHADER, HEAD + CODE[name]]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); }
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) console.error("water:", name, gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join("\n"));
    const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace("[0]", "")] = [gl.getUniformLocation(p, u.name), u.type]; } return programs[name] = { p, at };
  }
  // Runs one of them for every pixel of a target, or of the canvas.
  function run(name, to, vals) {
    const { p, at } = program(name); gl.useProgram(p); let unit = 0; vals = { flip: to ? 1 : -1, sheet: W.sheet, dark: W.dark, ...vals };
    for (const k in vals) { if (!at[k]) continue; const [u, type] = at[k], v = vals[k]; if (type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u, unit++); } else if (type === gl.FLOAT) gl.uniform1f(u, v); else if (type === gl.FLOAT_VEC2) gl.uniform2fv(u, v); else if (type === gl.FLOAT_VEC3) gl.uniform3fv(u, v); else gl.uniform4fv(u, v); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function texture(w, h, { src, fine } = {}) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, fine ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, fine ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t;
  }
  function target(w, h, { n = 1, fine = true } = {}) { const fb = gl.createFramebuffer(), t = Array.from({ length: n }, () => texture(w, h, { fine })); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); t.forEach((q, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, q, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { fb, w, h, t }; }
  const drop = q => { if (!q) return; for (const t of q.t) gl.deleteTexture(t); gl.deleteFramebuffer(q.fb); }, two = (w, h, how) => ({ now: target(w, h, how), other: target(w, h, how) }), swap = q => { [q.now, q.other] = [q.other, q.now]; };

  /* W: what it's like right now. All places are in px of the canvas on screen, from its top left corner. */
  const W = { canvas, sheet: [1, 1, 1], dark: 0, lost: false, wide: 0, high: 0, left: 0, turning: 0, drops: [], strokes: [], next: null }; let paint = {}, coarse = 1, slow = 0, frames = 0, turns = 0, wait = 2, scale = 1, view = 1, pic = null, shown = "", soon = 0;
  canvas.addEventListener("webglcontextlost", () => { W.lost = true; });
  const inkOf = c => { const q = rgb(c); return q.map(v => W.dark ? -Math.log(clamp(1 - v, .02, 1)) : -Math.log(clamp(v, .02, 1))); };

  function size() {   // makes room for this window. What's been painted stays where it is
    const wide = Math.max(1, host.clientWidth), high = Math.max(1, canvas.clientHeight || innerHeight), k = Math.min(1, Math.sqrt(MOST / (wide * high))) * coarse; if (W.stuck && wide === W.wide && high === W.high && k === scale) return false;
    const had = W.paint, was = [W.wide, W.high]; W.wide = wide; W.high = high; scale = k; const w = Math.max(2, Math.round(wide * k)), h = Math.max(2, Math.round(high * k)); canvas.width = w; canvas.height = h;
    drop(W.paper); W.paper = target(w, h, { fine: false }); run("paper", W.paper, { res: [wide, high] }); drop(W.next); W.next = target(w, h); if (W.water) { drop(W.water.now); drop(W.water.other); } W.water = two(Math.max(2, Math.round(wide / CELL)), Math.max(2, Math.round(high / CELL))); W.paint = two(w, h, { n: 2 });
    plan(); const keep = had && !W.fresh; run("put", W.paint.now, { pic: W.next.t[0], had: keep ? had.now.t[1] : W.next.t[0], at: keep ? [wide / was[0], high / was[1], .5 - .5 * wide / was[0], 0] : [1, 1, 0, 0] }); if (had) { drop(had.now); drop(had.other); } W.stuck = true; W.fresh = false; W.left = 0; return true;
  }
  function plan() {   // the painting it should be, into W.next
    if (wash(paint, "of") === "ground" && pic) { const t = texture(0, 0, { src: pic }); run("picture", W.next, { pic: t }); gl.deleteTexture(t); return; }
    const list = wash(paint, "of") === "ground" ? [] : wash(paint, "colors").slice(0, 5), inks = new Float32Array(15); list.forEach((c, i) => inks.set(inkOf(c), i * 3)); run("washes", W.next, { res: [W.wide, W.high], seed: wash(paint, "seed") + turns * 1.37, unit: 4.2 * wash(paint, "size") * view, strong: wash(paint, "full") ? wash(paint, "k") / 100 : 0, edges: paint.free ? 1 : 0, full: wash(paint, "full") / 100, many: list.length, inks });
  }
  const start = () => run("put", W.paint.now, { pic: W.next.t[0], had: W.next.t[0], at: [1, 1, 0, 0] }), dryIn = () => soon || Math.max(.5, wash(paint, "dries"));
  function show(to = null) { const w = W.water.now; run("show", to, { water: w.t[0], paper: W.paper.t[0], floating: W.paint.now.t[0], stuck: W.paint.now.t[1], cell: [1 / w.w, 1 / w.h], grain: 1 }); }

  /* What the page says it should be. color: the paper's. of: a picture of the background, when that's the paint. k: how much the editor is zoomed in. Says whether anything's different. */
  W.set = (p, color, { of, k = 1, slowly } = {}) => {
    const look = JSON.stringify([color, k, ...["of", "colors", "seed", "size", "k", "full", "free"].map(q => wash(p, q)), !!of]), same = look === shown && of === pic, first = !shown; paint = p; if (same) return false; shown = look; view = k; pic = of; turns = 0;
    const now = slowly && !first && W.stuck && target(canvas.width, canvas.height, { fine: false }); if (now) show(now); W.sheet = rgb(color).map(v => clamp(v, .015, .985)); W.dark = bright(W.sheet) < .32 ? 1 : 0;
    if (now) { const q = target(now.w, now.h); run("picture", q, { pic: now.t[0] }); run("put", W.paint.now, { pic: q.t[0], had: q.t[0], at: [1, 1, 0, 0] }); drop(q); drop(now); W.turn(slowly); }   // from this painting to that one, even when the paper's another color
    else if (W.stuck) { plan(); start(); W.turning = W.left = 0; W.drops = []; clearWater(); } else W.fresh = true; W.stale = true; return true;
  };
  function clearWater() { for (const q of [W.water.now, W.water.other]) { gl.bindFramebuffer(gl.FRAMEBUFFER, q.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }
  W.hurry = () => { wait = .3; };   // whatever it does by itself, soon
  W.reset = () => { turns = 0; wait = 2; W.strokes = []; if (!W.stuck) return; plan(); start(); clearWater(); W.turning = W.left = 0; W.drops = []; W.stale = true; };   // back to how it was before anyone touched it

  /* It becomes the next painting (another: true), the one from the settings again (false), or the one it's supposed to be by now: drops fall, and every spot they wet dries as the new one. from: where they start, if not everywhere at once. dries: how fast it's dry this time. */
  W.turn = ({ secs = 6, another, from, dries } = {}) => {
    turns = another ? turns + 1 : another === false ? 0 : turns; size(); plan(); const step = clamp(Math.sqrt(W.wide * W.high) / 9, 60, 170), spots = []; for (let x = 0; x <= W.wide + step / 2; x += step) for (let y = 0; y <= W.high + step / 2; y += step) spots.push([x + (Math.random() - .5) * step * .8, y + (Math.random() - .5) * step * .8]);
    if (from) spots.sort((a, b) => Math.hypot(a[0] - from[0], a[1] - from[1]) - Math.hypot(b[0] - from[0], b[1] - from[1])); else spots.sort(() => Math.random() - .5);
    W.drops = spots.map(([x, y], i) => ({ t: .03 + (i / spots.length) ** .8 * secs * .35, x, y, r: step * (.45 + Math.random() * .65), much: .75 })); soon = dries || 0; W.turning = W.whole = secs + .5; W.left = secs + dryIn(); W.over = W.turned; W.turned = true;
  };
  W.splash = (x, y, r = 60, ink = null, much = .75) => { W.drops.push({ t: 0, x, y, r, much, ink: ink && inkOf(ink).map(v => v * .5) }); W.left = dryIn() + 2; };
  // A brush that goes from one spot to another, at a speed (px a second). Several can be busy at once. wet: 0 to 1
  W.stroke = (x0, y0, x, y, { size = wash(paint, "brush"), ink = null, dt = .016, wet = 1, speed = [(x - x0) / dt, (y - y0) / dt] } = {}) => { if (W.strokes.length >= MANY) return; W.strokes.push({ seg: [x0, y0, x, y], tip: [clamp(speed[0], -2600, 2600), clamp(speed[1], -2600, 2600), size, wet], ink: ink ? inkOf(ink) : [0, 0, 0] }); W.left = dryIn() + 1; };

  /* One step further. Says whether it's still busy. calm: nothing happens by itself. */
  W.step = (dt, { calm } = {}) => {
    if (W.lost) return false; const other = size(); if (!calm) { const by = wash(paint, "by"); if (by) { wait -= dt; if (wait < 0) { if (by === "turn") { wait = Math.max(2, often(paint)); if (!W.turning) W.turn({ another: true }); } else { wait = often(paint) * (.4 + 1.2 * Math.random()); W.splash(Math.random() * W.wide, Math.random() * W.high, 24 + 90 * Math.random() ** 2, null, .5 + .5 * Math.random()); } } } }
    if (W.left <= 0 && !W.strokes.length && !W.turning) { if (other || W.stale) { W.stale = false; show(); } return !calm && !!wash(paint, "by"); }
    const res = [W.wide, W.high], w = W.water, cell = [1 / w.now.w, 1 / w.now.h], drops = new Float32Array(MANY * 4), dye = new Float32Array(MANY * 3), seg = new Float32Array(MANY * 4), tip = new Float32Array(MANY * 4), ink = new Float32Array(MANY * 3); let n = 0;
    W.drops = W.drops.filter(d => { d.t -= dt; if (d.t > 0 || n >= MANY) return true; drops.set([d.x, d.y, d.r, d.much], n * 4); if (d.ink) dye.set(d.ink, n * 3); n++; return false; }); W.strokes.forEach((s, i) => { seg.set(s.seg, i * 4); tip.set(s.tip, i * 4); ink.set(s.ink, i * 3); });
    const many = clamp(Math.ceil(dt * 130), 2, 7), strokes = W.strokes.length, dry = 1.6 / dryIn(); for (let i = 0; i < many; i++) { run("water", w.other, { water: w.now.t[0], paper: W.paper.t[0], res, cell, dt: dt / many, h: CELL, dry, drop: drops, falling: i ? 0 : n, seg, tip, strokes }); swap(w); }
    const was = W.turning, over = W.over; W.over = false; W.turning = Math.max(0, was - dt); const end = was ? clamp(1 - W.turning / Math.min(1.4, W.whole * .3), 0, 1) : 0;
    run("paint", W.paint.other, { water: w.now.t[0], paper: W.paper.t[0], floating: W.paint.now.t[0], stuck: W.paint.now.t[1], next: W.next.t[0], res, cell: [1 / W.paint.now.w, 1 / W.paint.now.h], dt, turning: was && !over ? 1 : 0, finish: end, keep: over || W.left <= dt ? 0 : 1,   // over: another turn starts, so no spot has turned yet
      seg, tip, ink, strokes, drop: drops, dye, falling: n }); swap(W.paint);
    W.strokes = []; W.left -= dt; if (W.left <= 0) soon = 0; W.stale = false; show();
    // When it's too much for this computer: a little less sharp, rather than jerky.
    frames++; slow = slow * .95 + dt * .05; if (frames > 80 && slow > .032 && coarse > .35) { coarse *= .7; frames = 0; slow = 0; } return true;
  };
  W.move = to => { host = to; host.prepend(canvas); };   // to another page, with everything on it
  W.picture = () => { if (!W.stuck) return null; show(); return canvas; };   // to be drawn somewhere else right away
  W.off = () => { canvas.remove(); gl.getExtension("WEBGL_lose_context")?.loseContext(); };
  host.prepend(canvas); return W;
}
