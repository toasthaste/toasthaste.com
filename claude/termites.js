/* Termites that carry letters. The rule is Mitchel Resnick's, with letters instead of wood chips: walk around. If you bump into a letter and have none, take it. If you bump into one and have one, put yours down next to it.
   Every letter sits on a square of a grid, and so does every termite. */
const INK = "#17130f", clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function start(section, { less }) {
  const sheet = section.querySelector(".paper"), rules = section.querySelector("#rules"), box = section.querySelector(".crawl"), told = section.querySelector(".told"), canvas = document.createElement("canvas"), x = canvas.getContext("2d"), R = Math.random, say = [...rules.querySelectorAll("p")].map(p => p.textContent.trim());
  box.append(canvas); sheet.classList.add("eaten"); canvas.className = "touch"; let W = 0, H = 0, w = 0, h = 0, cw = 0, ch = 0, grid = [], home = [], mites = [], words = null, kind = false, on = false, frame = 0, last = 0, wait = 5, going = null, most = 0, mouse = null, k = 1;
  const at = (i, j) => i < 0 || j < 0 || i >= w || j >= h ? undefined : grid[j * w + i];
  /* The words, laid out on the grid. A title in letters twice as big, then the text. */
  function lay() {
    W = sheet.clientWidth; if (!W) return; k = Math.min(devicePixelRatio || 1, 2); const pad = W < 600 ? 1 : 3; cw = W < 600 ? 10.2 : 11.8; ch = W < 600 ? 21 : 24; w = Math.floor(W / cw); cw = W / w; const lines = [], wide = w - pad * 2;
    for (const p of words ? [words] : say) { let line = ""; for (const q of p.split(/\s+/)) { if (line && line.length + 1 + q.length > wide) { lines.push(line); line = ""; } line = line ? line + " " + q : q; while (line.length > wide) { lines.push(line.slice(0, wide)); line = line.slice(wide); } } lines.push(line, ""); }
    h = Math.max(Math.ceil(420 / ch), lines.length + 5 + (words ? 0 : 3)); H = Math.round(h * ch); canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); canvas.style.aspectRatio = `${W} / ${H}`; grid = new Array(w * h).fill(null); let n = 2;
    if (!words) { [..."Termites"].forEach((c, i) => { if (pad + i * 2 < w) grid[n * w + pad + i * 2] = { c, big: true }; }); n += 3; } for (const l of lines) { [...l].forEach((c, i) => { if (c !== " ") grid[n * w + pad + i] = { c }; }); n++; } home = grid.slice(); most = piles(); going = null;
  }
  const mite = () => { const e = R() < .5; return { i: e ? (R() < .5 ? 0 : w - 1) : Math.floor(R() * w), j: e ? Math.floor(R() * h) : (R() < .5 ? 0 : h - 1), a: R() * 6.28, has: null, x: 0, y: 0, p: R(), rest: 0 }; };
  function enter(n) { for (let i = 0; i < n; i++) { const m = mite(); m.x = m.i; m.y = m.j; mites.push(m); } }
  const next = m => { const i = m.i + Math.round(Math.cos(m.a)), j = m.j + Math.round(Math.sin(m.a)); return [i, j]; };
  function free(i, j) { const l = []; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if ((a || b) && at(i + a, j + b) === null && !mites.some(m => m.i === i + a && m.j === j + b && false)) l.push([i + a, j + b]); return l.length ? l[Math.floor(R() * l.length)] : null; }
  function step(m) {
    if (m.rest > 0) { m.rest--; return; } m.a += (R() - .5) * 1.1; let [i, j] = next(m); const there = at(i, j); if (there === undefined) { m.a = Math.atan2(h / 2 - m.j, w / 2 - m.i) + (R() - .5) * 2; return; }
    if (there && !m.has) { m.has = there; grid[j * w + i] = null; m.i = i; m.j = j; m.a += Math.PI; m.rest = 1; m.shy = 5; return; }
    if (there && m.has && !(m.shy > 0) && (!kind || there.c.toLowerCase() === m.has.c.toLowerCase())) { const q = free(i, j); if (q) { grid[q[1] * w + q[0]] = m.has; m.has.from = [m.x, m.y]; m.has.t = 1; m.has = null; m.a += Math.PI + (R() - .5); m.shy = 0; m.rest = 1; for (let n = 0; n < 9; n++) { const [a, b] = next(m); if (at(a, b) === null) { m.i = a; m.j = b; } else m.a += 1; } return; } }
    if (there) { m.a += (R() - .5) * 3; if (R() < .5) return; } m.shy--; m.i = i; m.j = j;   // they climb over whatever's in the way
  }
  function piles() { const seen = new Uint8Array(w * h); let n = 0; for (let s = 0; s < w * h; s++) { if (!grid[s] || seen[s]) continue; n++; const todo = [s]; seen[s] = 1; while (todo.length) { const q = todo.pop(), i = q % w, j = (q - i) / w; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const t = (j + b) * w + i + a; if (at(i + a, j + b) && !seen[t]) { seen[t] = 1; todo.push(t); } } } } return n; }
  /* Everything back to where it was, all at once. */
  function back() { const now = new Map(); grid.forEach((q, n) => { if (q) now.set(q, [n % w, Math.floor(n / w)]); }); for (const m of mites) if (m.has) { now.set(m.has, [m.x, m.y]); m.has = null; } grid = home.slice(); grid.forEach(q => { if (q) { q.from = now.get(q) || null; q.t = 1; } }); mites = []; more = 0; wait = 6; count(); }
  const count = () => { const n = piles(); told.textContent = !mites.length ? "" : `${mites.length} termites, ${n} ${n === 1 ? "pile" : "piles"}${most > n ? `, down from ${most}` : ""}`; };
  function draw(dt) {
    x.setTransform(k, 0, 0, k, 0, 0); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.fillStyle = INK; x.textAlign = "center"; x.textBaseline = "middle"; const small = `${ch * .8}px Consolas, "DejaVu Sans Mono", Menlo, monospace`, big = `bold ${ch * 1.75}px Consolas, "DejaVu Sans Mono", Menlo, monospace`; x.font = small; let is = false;
    const put = (q, i, j) => { if (!!q.big !== is) { is = !!q.big; x.font = is ? big : small; } x.fillText(q.c, (i + .5) * cw, (j + .54) * ch); };
    for (let n = 0; n < grid.length; n++) { const q = grid[n]; if (!q) continue; let i = n % w, j = (n - i) / w; if (q.t > 0) { q.t = Math.max(0, q.t - dt * 2.2); if (q.from) { const e = q.t * q.t * (3 - 2 * q.t); i += (q.from[0] - i) * e; j += (q.from[1] - j) * e; } } put(q, i, j); }
    for (const m of mites) {
      const e = 1 - Math.exp(-dt * 14); const dx = m.i - m.x, dy = m.j - m.y; m.x += dx * e; m.y += dy * e; m.p += Math.hypot(dx, dy) * e * 1.4; const px = (m.x + .5) * cw, py = (m.y + .5) * ch; if (Math.hypot(dx, dy) > .05) { const to = Math.atan2(dy * ch, dx * cw); let d = to - (m.look ?? to); d = Math.atan2(Math.sin(d), Math.cos(d)); m.look = (m.look ?? to) + d * (1 - Math.exp(-dt * 12)); }
      x.save(); x.translate(px, py); x.rotate(m.look || 0); const s = ch / 24; x.scale(s, s); x.strokeStyle = "#7a4a1f"; x.lineWidth = 1.3; x.beginPath(); for (const side of [-1, 1]) for (let l = 0; l < 3; l++) { const sw = Math.sin(m.p * 6.28 + l * 2.1 + (side > 0 ? 3.14 : 0)) * 2.2; x.moveTo(3 - l * 2.6, 0); x.lineTo(4.4 - l * 3.4 + sw, side * 6.4); } x.moveTo(8.5, -1); x.quadraticCurveTo(12, -2.4, 13, -5); x.moveTo(8.5, 1); x.quadraticCurveTo(12, 2.4, 13, 5); x.stroke();
      x.fillStyle = "#f3dcae"; x.strokeStyle = INK; x.lineWidth = 1.2; x.beginPath(); x.ellipse(-4.6, 0, 5.4, 3.5, 0, 0, 7); x.fill(); x.stroke(); x.beginPath(); x.ellipse(1.8, 0, 2.5, 2.2, 0, 0, 7); x.fill(); x.stroke(); x.fillStyle = "#c9803a"; x.beginPath(); x.ellipse(6.4, 0, 3.1, 2.8, 0, 0, 7); x.fill(); x.stroke(); x.restore();
      if (m.has) { x.fillStyle = INK; const a = m.look || 0; put(m.has, m.x + Math.cos(a) * .95, m.y + Math.sin(a) * .5 - .08); }
    }
  }
  let owed = 0, shown = 0, more = 0, due = 1, busy = 0;
  function live(dt) {
    // A few at first, then more and more, so there's time to read what they're about to carry off.
    if (wait > 0) { wait -= dt; if (wait <= 0) { enter(2); more = Math.round(clamp(w * h / 26, 24, 90)); busy = 0; } } else if (more > 0 && (due -= dt) < 0) { due = clamp(2.6 - busy * .07, .35, 2.6); enter(1); more--; } busy += dt;
    if (going) return; owed += dt * clamp(18 + busy * .5, 18, 62); let n = Math.min(4, Math.floor(owed)); owed -= n; while (n-- > 0) for (const m of mites) step(m); shown -= dt; if (shown < 0 && mites.length) { shown = .5; count(); }
    if (mouse) for (const m of mites) { const d = Math.hypot((m.x + .5) * cw - mouse[0], (m.y + .5) * ch - mouse[1]); if (d < 60) m.a = Math.atan2((m.y + .5) * ch - mouse[1], (m.x + .5) * cw - mouse[0]); }   // they don't like fingers
  }
  const tick = now => { frame = 0; if (!on) return; const dt = clamp((now - last) / 1000, 0, .05); last = now; live(dt); draw(dt); if (!less || mites.length || grid.some(q => q && q.t > 0)) frame = requestAnimationFrame(tick); }, wake = () => { if (on && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  canvas.onpointermove = e => { const r = canvas.getBoundingClientRect(); mouse = [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }; canvas.onpointerleave = () => { mouse = null; };
  const by = n => section.querySelector(`[data-do="${n}"]`); by("back").onclick = () => { back(); if (less) wait = 0; wake(); }; by("kind").onclick = () => { kind = !kind; by("kind").setAttribute("aria-pressed", kind); }; by("more").onclick = () => { wait = 0; busy = Math.max(busy, 40); if (mites.length < 400) enter(24); if (less) { on = true; } wake(); };
  by("words").oninput = e => { words = e.target.value.trim() || null; mites = []; more = 0; lay(); wait = 2.5; told.textContent = ""; };
  lay(); draw(0); if (less) wait = 0; new ResizeObserver(() => { if (Math.abs(sheet.clientWidth - W) > 2) { const had = mites.length; mites = []; lay(); if (had) wait = 1; draw(0); } }).observe(sheet);
  return { play() { on = true; wake(); }, stop() { on = false; } };
}
