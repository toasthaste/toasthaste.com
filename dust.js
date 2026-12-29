/* What the mouse leaves behind on a page: sparkles, hearts, a picture, or words, one letter after the other. Only loaded for a page that has a cursor.trail:
     what     a shape from looks.js, "bubble", "words" or "picture"
     text     for words. Emojis are words, too
     src      for a picture
     color    without one, it's all the colors, one after the other
     size     in px
     many     how many for every 100 px
     secs     how long each one stays
     way      see WAYS
     click    a click makes a whole handful
   Each one is an element of its own that lies on the page, so it scrolls along with it. The browser moves them by itself. */

import { shapePoints } from "./looks.js?v=8";

export const WAYS = { fall: "Fall down", rise: "Float up", apart: "Fly apart", stay: "Stay there" };
export const DUST = { sparkle: "Sparkles", star: "Stars", heart: "Hearts", flower: "Flowers", bubble: "Bubbles", circle: "Dots", words: "Words or emoji…", picture: "A picture…" };
export const usualDust = (q, k) => q[k] ?? (q.what === "words" ? { size: 24, secs: 2, way: "stay", many: Math.max(1, Math.min(20, Math.round((/\p{L}/u.test(q.text) ? 150 : 80) / (q.size || 24)))) } : { size: q.what === "picture" ? 40 : 22, secs: 1.2, way: q.what === "bubble" ? "rise" : "fall", many: q.what === "picture" ? 3 : 7 })[k];
const MOST = 220, rand = (a, b) => a + Math.random() * (b - a), STEPS = [0, .15, .3, .45, .6, .8, 1];

export function makeDust(page, art = s => s) {
  const box = document.createElement("div"); box.className = "dust"; box.setAttribute("aria-hidden", "true"); page.append(box);
  let from = null, since = 0, n = 0, last = 0, text = null, letters = [];
  function put(q, x, y, way, t) {
    const now = k => usualDust(q, k), size = now("size"), secs = now("secs") * rand(.8, 1.2), words = q.what === "words", plain = words || q.what === "picture", big = plain ? size : size * rand(.5, 1.25), el = document.createElement(q.what === "picture" ? "img" : "i"), css = el.style;
    if (words && t - last > 1200) n = 0; last = t; const letter = letters[n++ % (letters.length || 1)]; if (words && !letter?.trim() || q.what === "picture" && !q.src) return;   // after a rest it starts at the beginning again
    css.color = q.color || `hsl(${n * 23 % 360} 95% 66%)`; css.left = x + "px"; css.top = y + "px";
    if (words) { el.textContent = letter; css.fontSize = size + "px"; } else if (q.what === "picture") { el.alt = ""; el.src = art(q.src); css.width = size + "px"; }
    else { css.width = css.height = big + "px"; if (q.what === "bubble") el.className = "bubble"; else { css.background = "currentColor"; css.clipPath = `polygon(${shapePoints(shapePoints(q.what) ? q.what : "sparkle").map(([a, b]) => `${a}% ${b}%`).join(",")})`; } }
    // Where it goes: sideways, and up or down. All of it depends on how long it stays.
    const a = rand(0, Math.PI * 2), far = (30 + size) * Math.sqrt(secs), vx = rand(-.5, .5) * far, amp = rand(.1, .35) * far, spin = plain && way !== "fall" ? 0 : rand(-140, 140), at = p => way === "rise" ? [Math.sin(a + p * 5) * amp - Math.sin(a) * amp, -far * 1.6 * p] : way === "apart" ? [Math.cos(a) * far * 1.7 * (1 - (1 - p) ** 3), Math.sin(a) * far * 1.7 * (1 - (1 - p) ** 3)] : way === "fall" ? [vx * p, far * (2.4 * p * p - .5 * p)] : [0, 0];
    const grown = p => plain ? 1 : p < .2 ? .2 + 4 * p : way === "stay" && p < .7 ? 1 - .35 * Math.sin(p * 18) ** 2 : 1 - (p - .2) / .8 * .85;
    const go = el.animate(STEPS.map(p => { const [dx, dy] = at(p); return { offset: p, transform: `translate(-50%, -50%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${(spin * p).toFixed(1)}deg) scale(${grown(p).toFixed(2)})`, opacity: p < .6 ? 1 : p < 1 ? .6 : 0 }; }), { duration: secs * 1000, fill: "both" }); go.onfinish = () => el.remove();
    box.append(el); while (box.childElementCount > MOST) box.firstChild.remove();
  }
  const read = q => { if (text === (q.text || "")) return; text = q.text || ""; n = 0; const all = /\p{L}/u.test(text) && text.length > 1 ? text + " " : text; letters = Intl.Segmenter ? [...new Intl.Segmenter().segment(all)].map(s => s.segment) : [...all]; };   // words get a space before they start over
  return {
    // at: [x, y] on the page in px, or nothing while the mouse is away
    step(q, at, t) {
      read(q); if (!at || !from) { from = at; since = 0; return; } const dx = at[0] - from[0], dy = at[1] - from[1], far = Math.hypot(dx, dy); if (!far) return; const gap = 100 / Math.max(.1, usualDust(q, "many")), loose = ["words", "picture"].includes(q.what) ? 0 : usualDust(q, "size") * .4;
      if (far < 700) { let d = gap - since; for (; d <= far; d += gap) put(q, from[0] + dx * d / far + rand(-loose, loose), from[1] + dy * d / far + rand(-loose, loose), usualDust(q, "way"), t); since = far - (d - gap); } from = at;   // further than that, it jumped
    },
    handful(q, at, t) { read(q); for (let i = 0; i < 14; i++) put(q, ...at, "apart", t); },
    off() { box.remove(); },
  };
}
