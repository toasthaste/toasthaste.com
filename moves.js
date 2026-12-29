/* Movements, and changes that something sets off: the list of them, and how each becomes CSS. live.js does what CSS can't: noticing the mouse, clicks and scrolling.

   A layer's fx is a list of these. Each one carries along the ones before it, so a wobble after a flight swings the whole flight. Only what's different from usual is in there:
     do      which one: see MOVES
     on      when: see WHENS. Nothing means always, or for a change: while the mouse is on it.
     from    what sets it off, if it isn't the layer itself: another layer's number, or "page" for anywhere on the page. For the ones that are steered across the window, "me" is the layer
     who     what it goes after, if it isn't the mouse: a layer's number. For one that's stuck to a layer: that layer
     near    how close the mouse has to be, in px
     secs    how long one round takes, or how long it takes to get there. pace: how fast, in px a second
     by      how far, how much, or how many degrees. dir: which way: 0 is up, then clockwise. lean: the middle of a wobble, in degrees
     at      the spot it turns or grows around: [x, y] from its middle, as parts of its size
     way, back, of   which kind of it, the other way around, and what a rainbow is on
     times, wait     how many rounds, and how long it rests in between, or waits before it starts
     each, gap       "letter" or "word": one after another, gap seconds apart
     path, closed, turn, mine   the line it goes along, as spots seen from its own place; whether that's a loop, whether it turns along with it, and whether it goes at the speed it was drawn
     bouncy  overshoots a little
     tune    the color settings it changes to, see TUNE in looks.js
     src     the other picture, or a sound: one from sounds.js, or a file. vary: a little different each time. loop: over and over
     faces, away, leash   for following: which way the picture faces ("left" or "right"), how far from it to stay, and how far to go at most
     again   goes back when it scrolls out of view, and comes in again
     size    for goo, which goo.js draws: how big its lumps, drips, waves or brush are
     strokes for one that's pushed into shape by hand: see goo.js
     far, pull, kick, stiff, ghost, pushed, edge, home   for things that can be thrown: see toss.js
     sway, vary, room, mood, tumble, wide   for crowds, and copies that burst out: see crowd.js
     ink     the paint it leaves behind: a color, "water" for just water, or nothing for the watercolor's own colors, one after another */

import { tuneCSS, strip } from "./looks.js?v=8";

export const round = (v, k = 100) => Math.round(v * k) / k + 0;
const D = Math.PI / 180;
export const toward = deg => [round(Math.sin(deg * D), 1e6), round(-Math.cos(deg * D), 1e6)];   // one step in that direction

/* ---------- when ---------- */
export const WHENS = {
  "": "Always", hover: "The mouse is on it", near: "The mouse is nearby", press: "Held down", toggle: "A click: on, then off", click: "Every click", view: "It scrolls into view", load: "The page opens", bump: "It bumps into something",
  "mouse-x": "Mouse left and right", "mouse-y": "Mouse up and down", close: "How close the mouse is", scroll: "Scrolling",
};
export const STEERS = ["mouse-x", "mouse-y", "close", "scroll"], ONCE = ["click", "view", "load", "bump"];
export const when = f => f.on || (MOVES[f.do]?.only ? "hover" : "");
export const steered = f => STEERS.includes(when(f));
export const reacting = f => ["hover", "press", "toggle", "click"].includes(when(f));   // the mouse has to be able to touch what sets it off
export const single = f => ONCE.includes(when(f)) || f.wait > 0;   // goes once from start to end, instead of on and on

/* ---------- the list ----------
   secs, by, dir, near, pace: what's usual. once: how long it takes when it only goes once. most: where its slider ends. unit, what: what "by" is.
   ways: the first one is usual. pivot: it has a spot it turns or grows around. each: also letter by letter. only: it's a change, that lasts as long as what sets it off.
   mid: its place is in the middle of the movement. rate: near the mouse it gets faster instead of bigger. live: live.js moves it. toss: toss.js does. many: crowd.js does, with copies. steer: false if it can't be steered.
   for each way: what's usual then, where that's different. */
export const MOVES = {
  spin: { label: "Spin", secs: 6, once: .8, back: true, pivot: true, each: true, rate: true, ways: { "": "Flat, like a wheel", coin: "Like a coin" } },
  wobble: { label: "Wobble", secs: .8, once: 1.1, by: 6, most: 90, unit: "°", pivot: true, lean: true, each: true, mid: true },
  float: { label: "Float up and down", secs: 1.8, once: 1.2, by: 14, most: 200, unit: "px", dir: 0, each: true, mid: true },
  sway: { label: "Sway side to side", secs: 1.8, once: 1.2, by: 20, most: 300, unit: "px", dir: 90, each: true, mid: true },
  pulse: { label: "Grow and shrink", secs: .9, once: .8, by: 12, most: 200, unit: "%", pivot: true, each: true, ways: { "": "Evenly", wide: "Only wider", tall: "Only taller", squash: "Squashed and stretched" } },
  bounce: { label: "Bounce", secs: .9, once: 1.1, by: 40, most: 400, unit: "px", dir: 0, each: true },
  shake: { label: "Shake", secs: .4, once: .6, by: 5, most: 60, unit: "px", ways: { "": "All over", line: "In one direction" }, dir: 90, each: true, steer: false },
  circle: { label: "Go in circles", secs: 4, once: 1.6, by: 60, most: 600, unit: "px", what: "To the middle", dir: 180, back: true, turns: true, each: true, rate: true },
  path: { label: "Follow a line you draw", secs: 5, once: 3, back: true, turns: true, rate: true },
  fly: { label: "Fly across the page", secs: 12, once: 6, dir: 90, rate: true },
  scroll: { label: "Scrolling text", pace: 90, ways: { left: "To the left", right: "To the right", up: "Upwards", down: "Downwards" }, for: ["text", "box"], rate: true, steer: false },
  blink: { label: "Blink", secs: 1, once: .7, least: .7, each: true, rate: true, steer: false },   // never faster than 3 flashes a second
  rainbow: { label: "Rainbow", secs: 5, once: 2, least: 1, of: true, each: true, rate: true },
  grow: { label: "Grow", secs: .2, by: 15, most: 200, least_by: -90, unit: "%", only: true, pivot: true, each: true },
  nudge: { label: "Move over", secs: .2, by: 30, most: 600, unit: "px", dir: 0, only: true, each: true },
  lean: { label: "Lean or turn", secs: .2, by: 15, most: 180, least_by: -180, unit: "°", only: true, pivot: true, each: true },
  see: { label: "Turn see-through", secs: .2, by: 40, most: 100, unit: "%", only: true, each: true },
  tint: { label: "Change its colors", secs: .2, only: true, tune: { hue: 120 }, each: true },
  appear: { label: "Appear", secs: .2, once: .8, by: 80, most: 1000, unit: "px", dir: 0, only: true, each: true, ways: { "": "Fades", slide: "Slides", grow: "Grows", drop: "Drops in", spin: "Twirls", blur: "Out of a blur", type: "Letter by letter" } },
  hide: { label: "Disappear", secs: .2, by: 80, most: 1000, unit: "px", dir: 0, only: true, each: true, ways: { "": "Fades", slide: "Slides", grow: "Shrinks", drop: "Falls", spin: "Twirls", blur: "Into a blur" } },
  swap: { label: "Swap the picture", secs: 0, only: true, for: ["image"], steer: false },
  sound: { label: "Make a sound", by: 70, most: 100, unit: "%", what: "Loudness", only: true, steer: false },
  follow: { label: "Follow", live: true, secs: .5, by: 100, most: 100, unit: "%", what: "How much", ways: { "": "Glides", walk: "Walks" }, pace: 160, near: 0, bouncy: true, faces: true, each: true },
  look: { label: "Look at it", live: true, secs: .25, by: 25, most: 90, unit: "°", what: "At most", ways: { "": "Leans over", turn: "Turns all the way", flip: "Faces left or right" }, dir: 90, pivot: true, near: 0, bouncy: true, each: true },
  shy: { label: "Run away", live: true, secs: .3, by: 140, most: 800, unit: "px", near: 220, bouncy: true, each: true },
  depth: { label: "Depth", live: true, secs: .4, by: 24, most: 300, least_by: -300, unit: "px", ways: { "": "With the mouse", scroll: "With scrolling" }, near: 0 },
  tip: { label: "Tip in 3D", live: true, secs: .25, by: 18, most: 60, least_by: -60, unit: "°", near: 0, bouncy: true, each: true },
  stick: { label: "Stuck to a layer", live: true, glue: true, near: 0, steer: false },   // goes along with everything that one does
  loose: { label: "Can be grabbed", live: true, toss: true, by: 55, most: 100, least_by: 0, unit: "%", what: "Bouncy", far: 50, pull: 100, dir: 0, near: 0, each: true, steer: false, ways: { "": "Slides until it stops", fall: "Falls down", back: "Springs back to its place", stay: "Stays where it's put" } },
  trail: { label: "Leaves paint behind", live: true, paint: true, by: 40, most: 300, least_by: 4, unit: "px", what: "How wide", near: 0, pivot: true, steer: false },   // on a background that's watercolor. "at" is the spot it comes out of
  solid: { label: "Solid", live: true, toss: true, by: 0, most: 200, least_by: 0, unit: "%", what: "Kicks", near: 0, steer: false },   // what's thrown bumps into it
  crowd: { label: "A whole crowd", live: true, many: true, by: 14, most: 60, least_by: 1, what: "How many", pace: 190, dir: 180, sway: 14, vary: 25, near: 170, home: 5, steer: false, ways: { "": "Fly around together", sit: "Sit there, and peck", wander: "Wander around", line: "One behind the other", rain: "Fall like rain", rise: "Rise like bubbles" },
    usual: { by: { sit: 8, wander: 9, line: 9, rain: 30, rise: 20 }, pace: { sit: 420, wander: 60, line: 230, rain: 260, rise: 90 }, dir: { rise: 0 }, sway: { rise: 24 }, near: { rain: 110, rise: 110, line: 0 } } },
  burst: { label: "Burst of copies", many: true, by: 14, most: 60, least_by: 1, what: "How many", secs: 1.6, pace: 700, dir: 0, wide: 120, pull: 100, vary: 40, size: 45, sized: ["How big", 5, 200, "%"], steer: false },
  // Goo: bends the picture itself. sized: what "size" is, from where to where, and whether that's in px or % of the layer. long: how long it goes on when it only goes once. map: it needs a grid.
  jelly: { label: "Jelly", goo: true, secs: 2, by: 50, most: 100, unit: "%", what: "Floppy", steer: false },
  smear: { label: "Smear", goo: true, map: true, secs: 5, size: 70, sized: ["Brush", 10, 300, "px"], ways: { "": "Where the mouse goes", drag: "Press and drag" }, steer: false },
  pond: { label: "Ripples", goo: true, map: true, secs: 5, by: 50, most: 100, unit: "%", size: 36, sized: ["Waves", 12, 200, "px"], ways: { "": "Where the mouse goes", rain: "Like rain" }, steer: false },
  bulge: { label: "Bulge", goo: true, secs: .4, once: 1.2, by: 55, most: 90, least_by: -200, unit: "%", size: 130, sized: ["Reach", 20, 600, "px"], ways: { "": "Where the mouse is", spot: "In one spot" }, pivot: true },
  blob: { label: "Blobby", goo: true, secs: 3, long: 3, by: 35, most: 100, unit: "%", size: 35, sized: ["Lumps", 5, 100, "%"] },
  melt: { label: "Melt", goo: true, secs: 6, once: 4, by: 70, most: 500, unit: "px", dir: 180, size: 12, sized: ["Drips", 3, 60, "%"] },
  swirl: { label: "Swirl", goo: true, secs: 5, once: 2, by: 160, most: 720, least_by: -720, unit: "°", size: 60, sized: ["Reach", 10, 150, "%"], pivot: true },
  flag: { label: "Flap like a flag", goo: true, secs: 1.4, long: 3, by: 9, most: 40, unit: "%", dir: 90, size: 60, sized: ["Waves", 10, 200, "%"] },
  shiver: { label: "Shivery lines", goo: true, secs: .12, long: 1, by: 3, most: 40, unit: "px", size: 8, sized: ["Lumps", 1, 60, "%"] },
  split: { label: "Colors apart", goo: true, secs: .3, once: .8, by: 8, most: 100, unit: "px", dir: 90 },
  glitch: { label: "Glitch", goo: true, secs: 1, long: 1, by: 24, most: 200, unit: "px", size: 7, sized: ["Slices", 1, 50, "%"] },
  pixel: { label: "Big pixels", goo: true, secs: .8, once: 1.6, by: 12, most: 100, unit: "px", what: "Pixels" },
  push: { label: "Push into shape", goo: true, map: true, secs: 1.5, once: 1.5, ways: { "": "Stays like that", swing: "Back and forth" } },
};
export const GROUPS = {   // how the editor sorts them
  "By themselves, or set off by something": ["spin", "wobble", "float", "sway", "pulse", "bounce", "shake", "circle", "path", "fly", "scroll", "blink", "rainbow"],
  "With the mouse, or another layer": ["follow", "look", "shy", "depth", "tip", "stick"],
  "Throwing things around": ["loose", "solid"],
  "More than one": ["crowd", "burst"],
  "On a watercolor background": ["trail"],
  "When something sets them off": ["grow", "nudge", "lean", "see", "tint", "appear", "hide", "swap", "sound"],
  "Goo: these bend the picture itself": ["jelly", "smear", "pond", "bulge", "blob", "melt", "swirl", "flag", "shiver", "split", "glitch", "pixel", "push"],
};
export const usual = (f, k) => f[k] ?? (k === "near" && f.do === "crowd" && f.mood === "tame" && f.way !== "line" ? 700 : MOVES[f.do].usual?.[k]?.[f.way]) ?? (k === "near" ? MOVES[f.do].near ?? 200 : k === "secs" && single(f) && MOVES[f.do].once || (k === "kick" ? { fall: 0, stay: 0 }[f.way] ?? 900 : k === "dir" && f.do === "fly" && f.way === "left" ? 270 : MOVES[f.do][k]));   // flights used to have ways instead of a direction
export const wayOf = f => f.way ?? Object.keys(MOVES[f.do].ways || { "": 0 })[0];
export const rainbowOf = (it, f) => f.of || (it.kind === "text" ? "words" : it.kind === "box" ? "fill" : "all");
export const fitsMove = (k, it) => MOVES[k].goo ? !["embed", "hole"].includes(it.kind) && !it.style?.lens : MOVES[k].toss ? it.kind !== "embed" : MOVES[k].many ? !["embed", "hole"].includes(it.kind) : !MOVES[k].for || MOVES[k].for.includes(it.kind);
export const splits = f => f.each && MOVES[f.do]?.each || f.do === "appear" && f.way === "type" && "letter";   // goes letter by letter or word by word
export const eachOf = f => f.way === "type" ? "letter" : f.each;
export const stays = f => ["scroll", "blink", "rainbow", "see", "tint", "swap", "sound"].includes(f.do) || MOVES[f.do].goo;   // the others can take the layer out from under the mouse
export const mousy = f => ["jelly", "smear"].includes(f.do) || ["pond", "bulge"].includes(f.do) && !f.way;   // goo that answers to the mouse all by itself
export const grabby = f => !when(f) && (f.do === "jelly" || f.do === "smear" && f.way === "drag");   // and goo that can be pulled
export const spell = f => MOVES[f.do].long || usual(f, "secs");   // how long goo goes on when it only goes once
// How long one that goes once takes from start to end, in seconds. count: how many letters or words go one after another.
export const lasts = (f, count = 0) => (f.wait || 0) + (MOVES[f.do].goo ? spell(f) : 0) + (MOVES[f.do].goo ? 0 : 1) * speed(f) * (MOVES[f.do].only ? 1 : (f.times || 1) * (f.do === "blink" ? 3 : f.do === "path" && !f.closed ? 2 : 1)) + (count ? (f.gap ?? .06) * count : 0);
const speed = f => Math.max(MOVES[f.do].least || 0, usual(f, "secs"), MOVES[f.do].only ? 0 : .1);

// How far around its place a crowd goes, in px. 0 is everywhere in the window. The ones that sit need as much room as they take.
export const roomOf = (it, f) => f.room ?? { sit: Math.round(Math.max(60, (Math.abs(it.w * it.sx) + Math.abs(it.h * it.sy)) / 2 * Math.sqrt(usual(f, "by")) * .85)), wander: 300 }[f.way] ?? 0;

/* ---------- where on the layer it goes ---------- */
// Most movements get their own wrapper, .m0 for the first in the list and so on. Scrolling and some rainbows go on the words or the fill.
export const onWrap = (it, f) => !(["scroll", "swap", "sound"].includes(f.do) || MOVES[f.do].goo || MOVES[f.do].many || f.do === "rainbow" && !splits(f) && rainbowOf(it, f) !== "all");
export const wraps = it => (it.fx || []).map((f, n) => [f, n]).filter(([f]) => MOVES[f.do] && !splitsHere(it, f) && onWrap(it, f)).sort(byThrown);   // [[the movement, its number], ...], from the inside out
export const byThrown = ([a], [b]) => (a.do === "loose") - (b.do === "loose");   // something that's thrown takes all its other movements along, wherever it is in the list
export const splitsHere = (it, f) => (it.kind === "text" || it.kind === "box") && !!splits(f);
const placeOf = (it, f, n) => onWrap(it, f) ? ` .m${n}` : f.do === "rainbow" && rainbowOf(it, f) === "fill" ? " .look" : " .words";

// The spot it turns or grows around, in page units from the layer's middle.
export function pivotOf(it, f) { const [x, y] = f.at || [0, 0], a = it.rot * D, X = x * it.w * it.sx, Y = y * it.h * it.sy; return [X * Math.cos(a) - Y * Math.sin(a), X * Math.sin(a) + Y * Math.cos(a)]; }
const px = v => round(v) + "px";
function originOf(it, f) {
  if (!f.at || !MOVES[f.do].pivot) return {};
  if (splitsHere(it, f)) return { "transform-origin": `${round(50 + f.at[0] * 100)}% ${round(50 + f.at[1] * 100)}%` };
  const [x, y] = pivotOf(it, f); return { "transform-origin": `calc(50% + ${px(x)}) calc(50% + ${px(y)})` };
}

/* ---------- how much room goo needs ---------- */
const ROOM = { jelly: big => Math.max(40, Math.min(240, big * .45)), smear: (big, f) => usual(f, "size") * .7, pond: (big, f) => usual(f, "by") * .3, bulge: (big, f) => usual(f, "size") * .4, blob: (big, f) => big * usual(f, "size") * usual(f, "by") / 12000, melt: (big, f) => usual(f, "by"), swirl: big => big * .2, flag: (big, f) => big * usual(f, "by") / 90, shiver: (big, f) => usual(f, "by"), split: (big, f) => usual(f, "by"), glitch: (big, f) => usual(f, "by") * 1.3, pixel: (big, f) => usual(f, "by"), push: big => big * .4 };
export const padOf = it => Math.ceil(3 + (strip(it.css || "").trim() ? 40 : 0) + (it.kind === "text" ? Math.min(40, 8 + .12 * it.h) : 0) + (it.style?.stroke?.w || 0) + (it.style?.border?.w || 0));   // letters, borders and typed CSS can stick out of a layer
export function gooRoom(it) {   // how far past a layer's edges it can reach, in page units
  const list = (it.fx || []).filter(f => MOVES[f.do]?.goo && fitsMove(f.do, it)); if (!list.length) return 0; const big = Math.max(it.w * Math.abs(it.sx), it.h * Math.abs(it.sy));
  return Math.ceil(padOf(it) * Math.max(Math.abs(it.sx), Math.abs(it.sy)) + Math.min(420, list.reduce((n, f) => n + ROOM[f.do](big, f), 0)));
}

/* ---------- the line someone drew ---------- */
// Rounds off the corners, then goes along it in even steps: [[how far along it is, x, y, which way it's heading], ...]
export function along(f) {
  let pts = (f.path || []).map(p => p.slice(0, 2)); if (pts.length < 2) return [[0, 0, 0, 0], [1, 0, 0, 0]];
  for (let i = 0; i < 2; i++) pts = pts.flatMap((p, n) => { const q = pts[n + 1] || (f.closed ? pts[0] : null), mix = k => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; return q ? [...(n || f.closed ? [] : [p]), mix(.25), mix(.75)] : [p]; });
  if (f.closed) pts.push(pts[0]);
  const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const long = at.at(-1) || 1, n = Math.round(Math.min(90, Math.max(24, long / 14))), out = []; let i = 1, was = 0;
  for (let s = 0; s <= n; s++) {
    const d = s / n * long; while (i < pts.length - 1 && at[i] < d) i++;
    const [a, b] = [pts[i - 1], pts[i]], k = (d - at[i - 1]) / (at[i] - at[i - 1] || 1); let head = Math.atan2(b[0] - a[0], a[1] - b[1]) / D; if (s) head = was + ((head - was + 540) % 360 + 360) % 360 - 180; was = head;   // never the long way around
    out.push([s / n, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, head]);
  }
  return out;
}

/* ---------- how each one goes ---------- */
const INKS = ["#f03", "#f70", "#dc0", "#0b3", "#07f", "#a2f", "#f03"];
const OUT = "cubic-bezier(.39, .575, .565, 1)", IN = "cubic-bezier(.47, 0, .745, .715)", UP = "cubic-bezier(.2, .6, .4, 1)", DOWN = "cubic-bezier(.6, 0, .8, .4)";
const SWING = [[0, 0, 0], [14, 1, 1], [34, -.65, .65], [53, .4, .4], [71, -.22, .22], [87, .1, .1], [100, 0, 0]];   // dying down: when, how far to a side, and how much of the lean is left
const HOP = [[0, 0, UP], [26, 1, DOWN], [52, 0, UP], [68, .35, DOWN], [83, 0, UP], [92, .1, DOWN], [100, 0]];
const JITTER = [[0, 0, 0], [20, -1, .4], [40, .9, -.6], [60, -.7, -.4], [80, .8, .7], [100, 0, 0]];

/* One round, as [[percent, { css }, how it gets to the next one], ...], and the rest of what the animation needs.
   kind: "loop" goes on and on, "rest" too but it starts where the layer is, "once" also ends there, "steer" is for being moved along by hand. */
function steps(it, f, n, kind) {
  const m = MOVES[f.do], by = usual(f, "by") || 0, way = wayOf(f), near = when(f) === "near" && !m.rate, p = `var(--p${n}, 0)`, once = kind === "once", [x, y] = toward(usual(f, "dir") || 0);
  const num = (v, unit) => near ? `calc(${round(v)}${unit} * ${p})` : round(v) + unit, big = v => near ? `calc(1 + ${round(v, 1000)} * ${p})` : round(1 + v, 1000), go = k => ({ translate: `${num(x * by * k, "px")} ${num(y * by * k, "px")}` });
  const swing = at => once ? { list: SWING.map(([t, k, l]) => [t, at(k, l)]) } : kind === "rest" ? { list: [[0, at(0, 0), OUT], [25, at(1, 1)], [75, at(-1, 1), IN], [100, at(0, 0)]], twice: true } : { list: [[0, at(-1, 1)], [100, at(1, 1)]], alternate: true };
  switch (f.do) {
    case "spin": return way === "coin" ? { list: [0, 360].map((a, i) => [i * 100, { transform: `perspective(${Math.round(Math.max(300, 2 * Math.max(it.w || 0, it.h || 0)))}px) rotate3d(${round(toward(f.dir || 0)[0], 1000)}, ${round(toward(f.dir || 0)[1], 1000)}, 0, ${a}deg)` }]), ease: once ? "ease-in-out" : "linear" } : { list: [[0, { rotate: "0deg" }], [100, { rotate: "360deg" }]], ease: once ? "ease-in-out" : "linear" };
    case "wobble": return swing((k, l) => ({ rotate: num((f.lean || 0) * l + by * k, "deg") }));
    case "float": case "sway": return swing(k => go(once ? k : k / 2));
    case "pulse": { const q = k => { const a = big(by / 100 * k); return { scale: way === "wide" ? `${a} 1` : way === "tall" ? `1 ${a}` : way === "squash" ? `${a} ${big(by / 100 * k * (by * k > 0 ? -.6 : -1))}` : `${a}` }; }; return once ? { list: SWING.map(([t, k]) => [t, q(k * (k < 0 ? .6 : 1))]) } : { list: [[0, q(0)], [100, q(1)]], alternate: true }; }
    case "bounce": return kind === "steer" ? { list: [[0, go(0)], [100, go(1)]] } : { list: (once ? HOP : [[0, 0, UP], [50, 1, DOWN], [100, 0]]).map(([t, k, e]) => [t, go(k), e]), ease: "linear" };
    case "shake": {
      const at = ([t, a, b], k = 1) => [t, way === "line" ? go(a * k) : { translate: `${num(a * by * k, "px")} ${num(b * by * k, "px")}` }];
      return { list: once ? [0, 1, 2].flatMap(r => JITTER.slice(r ? 1 : 0).map(([t, a, b]) => { const T = (r * 100 + t) / 3; return at([round(T), a, b], 1 - T / 100); })) : JITTER.map(q => at(q)), ease: "linear" };
    }
    case "blink": return { list: [[0, { opacity: 1 }], [50, { opacity: 0 }], [100, { opacity: 1 }]], ease: "steps(1)", rounds: 3 };
    case "rainbow": { const of = splits(f) ? "words" : rainbowOf(it, f); return { list: of === "all" ? [[0, { filter: "hue-rotate(0deg)" }], [100, { filter: "hue-rotate(360deg)" }]] : INKS.map((c, i) => [round(i * 100 / 6), { [of === "fill" ? "background-color" : "color"]: c }]), ease: "linear" }; }
    case "circle": { const X = px(x * by), Y = px(y * by), at = a => ({ transform: `translate(${X}, ${Y}) rotate(${a}deg) translate(${px(-x * by)}, ${px(-y * by)}) rotate(${f.turn ? 0 : -a}deg)` }); return { list: [[0, at(0)], [100, at(360)]], ease: "linear" }; }
    case "path": {
      const line = along(f), front = f.dir ?? 90, at = ([, X, Y, head]) => ({ translate: `${px(X)} ${px(Y)}`, ...(f.turn && { rotate: round(head - front) + "deg" }) });
      const both = once && !f.closed, home = list => ({ list: both ? [...list.map(([t, css]) => [round(t / 2), css]), ...list.slice(0, -1).reverse().map(([t, css]) => [round(100 - t / 2), css])] : list, ease: "linear", alternate: !f.closed && !once, twice: both });   // once: there, and back the same way
      if (f.mine && f.path?.[0]?.length > 2 && kind !== "steer") { const t0 = f.path[0][2], T = f.path.at(-1)[2] - t0 || 1; return home(f.path.map((q, i) => [round((q[2] - t0) / T * 100), at([0, q[0], q[1], line[Math.round(i / (f.path.length - 1) * (line.length - 1))][3]])])); }
      return home(line.map(q => [round((f.closed || kind === "steer" ? q[0] : Math.acos(1 - 2 * q[0]) / Math.PI) * 100), at(q)]));
    }
    case "fly": return { list: [[0, { translate: `var(--from${n}, 0 0)` }], [100, { translate: `var(--to${n}, 0 0)` }]], ease: "linear", from: `var(--begin${n}, 0)` };
    case "scroll": { const [a, b] = { left: ["var(--room) 0", "-100% 0"], right: ["-100% 0", "var(--room) 0"], up: ["0 var(--room)", "0 -100%"], down: ["0 -100%", "0 var(--room)"] }[way]; return { list: [[0, { translate: a }], [100, { translate: b }]], ease: "linear" }; }
  }
}

// What a change does: how the layer is before, and how it is then. Properties with nothing to say before are left out there.
function change(it, f) {
  const by = usual(f, "by") || 0, [x, y] = toward(usual(f, "dir") || 0), far = k => `${px(x * by * k)} ${px(y * by * k)}`;
  if (f.do === "grow") return { then: { scale: String(round(1 + by / 100, 1000)) } };
  if (f.do === "nudge") return { then: { translate: far(1) } };
  if (f.do === "lean") return { then: { rotate: by + "deg" } };
  if (f.do === "see") return { then: { opacity: round(1 - by / 100) } };
  if (f.do === "tint") { const t = f.tune || MOVES.tint.tune; return { then: { filter: [tuneCSS(t), t.blur ? `blur(${px(t.blur)})` : ""].filter(Boolean).join(" ") || "none" } }; }
  const inn = f.do === "appear", gone = { opacity: 0, ...{ slide: { translate: far(inn ? -1 : 1) }, grow: { scale: "0" }, drop: { translate: inn ? "0 -60vh" : "0 60vh", rotate: inn ? "none" : "20deg" }, spin: { scale: "0", rotate: "-270deg" }, blur: { filter: "blur(24px)", scale: "1.15" } }[wayOf(f)] };
  const back = Object.fromEntries(Object.keys(gone).map(k => [k, k === "opacity" ? 1 : "none"])); return inn ? { now: gone, then: back } : { now: back, then: gone };
}

/* ---------- as CSS ---------- */
const lines = css => Object.entries(css).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${v};`).join(" ");
const rule = (sel, css) => Object.keys(css).length ? `${sel} { ${lines(css)} }\n` : "";
const keys = (name, list) => `@keyframes ${name} { ${list.map(([t, css, ease]) => `${t}% { ${lines({ ...css, "animation-timing-function": ease })} }`).join(" ")} }\n`;
const SPRING = "cubic-bezier(.3, 1.7, .5, 1)";
const usualEase = f => ({ drop: "linear(0, .06, .25, .56, 1 40%, .82, .75, .82, 1 70%, .94, 1 88%, .985, 1)", grow: SPRING, spin: "cubic-bezier(.2, .8, .3, 1)" })[f.do === "appear" ? wayOf(f) : ""] || (f.do === "hide" && wayOf(f) === "drop" ? "cubic-bezier(.5, 0, 1, .6)" : "ease");

/* The CSS of one of a layer's movements. n: its number in the list. sel: how to find the layer. live.js puts the class go0, go1 and so on on the layer while something sets it off.
   edit: in the editor, what's hidden until something happens can still be seen a little. */
export function moveSheet(it, f, n, sel, edit) {
  const m = MOVES[f.do]; if (!m || !fitsMove(f.do, it)) return "";
  const on = when(f), split = splitsHere(it, f), still = sel + placeOf(it, f, n), going = `${sel}.go${n}` + placeOf(it, f, n), name = `fx-${f.do}-${it.id}-${n}`, origin = originOf(it, f), secs = speed(f), gap = split ? f.gap ?? .06 : 0, nth = eachOf(f) === "word" ? "var(--w)" : "var(--l)";
  if (f.do === "swap") return rule(`${sel} .look > img`, { transition: secs ? `opacity ${secs}s` : undefined }) + rule(`${sel}.go${n} .look > img`, { opacity: 0 }) + rule(`${sel}.go${n} .look > img.swap`, { opacity: 1 });
  if (m.live) return rule(still, origin); if (f.do === "sound" || m.goo || m.many) return "";
  if (m.only) {
    const { now = {}, then } = change(it, f), from = Object.fromEntries(Object.keys(then).map(k => [k, now[k] ?? (k === "opacity" ? 1 : "none")])), arrives = f.do === "appear", typed = wayOf(f) === "type";
    if (steered(f)) return rule(still, { ...origin, animation: `${name} 1s linear 1 both paused`, "animation-delay": `calc(var(--p${n}, ${edit && arrives ? 1 : 0}) * -1s)` }) + keys(name, [[0, from], [100, then]]);
    const wait = [f.wait ? `${f.wait}s` : "", split ? `${nth} * ${gap}s` : ""].filter(Boolean).join(" + "), hidden = now.opacity === 0 && (f.from !== undefined || !reacting(f)) ? { visibility: "hidden" } : {}, ease = f.bouncy ? SPRING : usualEase(f);
    const move = { "transition-property": [...Object.keys(then), "visibility"].join(", "), "transition-duration": (typed ? .01 : secs) + "s", "transition-timing-function": ease, ...(wait && { "transition-delay": `calc(${wait})` }) };
    if (edit && arrives) return rule(still, { ...origin, ...(["view", "load"].includes(on) ? {} : { opacity: .35 }), ...move }) + rule(going, { opacity: 1 }) + rule(`${sel}.redo${n}` + placeOf(it, f, n), { ...now, transition: "none" });
    return rule(still, { ...origin, ...now, ...hidden, ...move }) + rule(going, { ...then, ...(hidden.visibility && { visibility: "visible" }) });
  }
  const kind = steered(f) ? "steer" : single(f) && f.do !== "scroll" ? "once" : on ? "rest" : "loop", { list, ease = "ease-in-out", alternate, rounds = 1, twice, from } = steps(it, f, n, kind);
  if (kind === "steer") return rule(still, { ...origin, animation: `${name} 1s linear 1 ${f.back ? "reverse " : ""}both paused`, "animation-delay": `calc(var(--p${n}, ${m.mid ? .5 : f.do === "fly" ? `var(--begin${n}, .5)` : 0}) * -1s)` }) + keys(name, list.map(([t, css]) => [t, css]));
  const rest = kind === "once" && !on || kind === "once" && f.wait && !ONCE.includes(on) ? f.wait || 0 : 0, round_ = secs * (twice ? 2 : 1), long = f.do === "scroll" ? "var(--secs, 10s)" : round(round_ + rest, 1000) + "s", part = round_ / (round_ + rest), count = ONCE.includes(on) ? (f.times || 1) * rounds : "infinite";
  const shown = rest ? [...list.map(([t, css, e]) => [round(t * part), css, e]), [100, list.at(-1)[1]]] : list, begin = from && on ? from : 0;   // a flight that something sets off starts where the layer is
  const run = { ...origin, animation: `${name} ${long} ${ease} infinite ${[f.back && "reverse", alternate && "alternate"].filter(Boolean).reverse().join("-") || "normal"}`, "animation-iteration-count": count === "infinite" ? undefined : begin ? `calc(${count} + ${begin})` : count };
  const late = ONCE.includes(on) ? f.wait || 0 : 0, delay = [begin && `${begin} * -${long}`, split && `${nth} * ${on ? "" : "-"}${gap}s`, late && late + "s"].filter(Boolean).join(" + "); if (delay) run["animation-delay"] = `calc(${delay})`;
  return (on ? rule(still, origin) : "") + rule(on ? going : still, run) + keys(name, shown);
}

// The same thing as text someone can change by hand. Only the ones that plain CSS can do on its own.
export function moveAsText(it, f) {
  const m = MOVES[f.do], on = when(f); if (!m || m.live || m.goo || m.many || splitsHere(it, f) || f.from !== undefined || !["", "hover", "press"].includes(on) || ["scroll", "fly", "swap", "sound"].includes(f.do)) return "";
  const text = moveSheet(it, { ...f, on: on || undefined }, 0, "&"), sel = on === "press" ? "&:active" : "&:hover", name = `fx-${f.do}-${it.id}-0`, neat = s => s.replaceAll(name, f.do).replace(/visibility: visible; /g, "").replace(/, visibility/g, "");
  const body = (s, deep = "") => [...s.matchAll(/([\w-]+): ([^;]+);/g)].map(q => `${deep}${q[1]}: ${q[2].replace(/ infinite normal$/, " infinite")};`).join("\n"), parts = text.trim().split("\n").map(neat), out = [];
  for (const p of parts) {
    if (p.startsWith("@keyframes")) out.push(p.replace(/^(@keyframes [\w-]+ \{) /, "$1\n  ").replace(/\} (?=[\d.]+%)/g, "}\n  ").replace(/ \}$/, "\n}"));
    else { const [, where, css] = /^(\S+)[^{]*\{ (.*) \}$/.exec(p) || []; if (css) out.push(where === "&" ? body(css) : `${sel} {\n${body(css, "  ")}\n}`); }
  }
  return out.join("\n");
}
