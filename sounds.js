/* Sounds. The ones in the list are made here on the spot, out of plain waves. Others are files.
   Browsers stay silent until someone has clicked or typed on the page once. */

export const SOUNDS = { pop: "Pop", bubble: "Bubble", click: "Click", knock: "Knock", thud: "Thud", boing: "Boing", squeak: "Squeak", coo: "Pigeon", beep: "Beep", coin: "Coin", chime: "Chime", zap: "Zap", whoosh: "Whoosh", womp: "Womp womp" };

let ctx = null, busy = 0; const files = new Map();
// Loudness over time: [[seconds, how loud], ...]. It always ends silent.
function shape(node, at, points) { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, at); for (const [t, v] of points) g.gain.exponentialRampToValueAtTime(Math.max(.0001, v), at + t); node.connect(g); return g; }
function wave(type, at, secs, pitches) {   // pitches: [[seconds, Hz], ...]
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(pitches[0][1], at); for (const [t, hz] of pitches.slice(1)) o.frequency.exponentialRampToValueAtTime(hz, at + t); o.start(at); o.stop(at + secs + .05); return o;
}
let hissing = null; function hiss(at, secs) { if (!hissing) { hissing = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = hissing.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const n = ctx.createBufferSource(); n.buffer = hissing; n.loop = true; n.start(at, Math.random()); n.stop(at + secs + .05); return n; }
function through(node, kind, hz, q = 1) { const f = ctx.createBiquadFilter(); f.type = kind; f.frequency.value = hz; f.Q.value = q; node.connect(f); return f; }
function wobbling(o, at, secs, hz, much, end = much) { const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = hz; g.gain.setValueAtTime(much, at); g.gain.linearRampToValueAtTime(end, at + secs); l.connect(g).connect(o.frequency); l.start(at); l.stop(at + secs + .05); return o; }

// Each gets where to send it, when, and how high (1 is as usual).
const MAKE = {
  pop(out, t, k) { shape(wave("sine", t, .09, [[0, 380 * k], [.06, 1050 * k]]), t, [[.006, .9], [.09, .0001]]).connect(out); },
  bubble(out, t, k) { for (const [d, a, b] of [[0, 300, 900], [.09, 420, 1300]]) shape(wave("sine", t + d, .13, [[0, a * k], [.12, b * k]]), t + d, [[.03, .55], [.13, .0001]]).connect(out); },
  click(out, t, k) { shape(through(hiss(t, .03), "bandpass", 2600 * k, 3), t, [[.002, 1], [.028, .0001]]).connect(out); shape(wave("square", t, .02, [[0, 1500 * k], [.02, 500 * k]]), t, [[.001, .25], [.02, .0001]]).connect(out); },
  knock(out, t, k) { for (const d of [0, .17]) { shape(wave("sine", t + d, .12, [[0, 240 * k], [.1, 130 * k]]), t + d, [[.003, .9], [.12, .0001]]).connect(out); shape(through(hiss(t + d, .04), "bandpass", 900 * k, 2), t + d, [[.002, .6], [.04, .0001]]).connect(out); } },
  thud(out, t, k) { shape(wave("sine", t, .26, [[0, 150 * k], [.18, 42 * k]]), t, [[.005, 1], [.26, .0001]]).connect(out); shape(through(hiss(t, .06), "lowpass", 500 * k), t, [[.003, .5], [.06, .0001]]).connect(out); },
  boing(out, t, k) { const o = wobbling(wave("triangle", t, .85, [[0, 150 * k], [.1, 260 * k], [.85, 190 * k]]), t, .85, 17, 95 * k, 4); shape(o, t, [[.01, .8], [.3, .4], [.85, .0001]]).connect(out); },
  squeak(out, t, k) { shape(through(wave("sawtooth", t, .2, [[0, 750 * k], [.07, 1500 * k], [.13, 1150 * k], [.2, 1750 * k]]), "bandpass", 1500 * k, 2), t, [[.02, .8], [.12, .6], [.2, .0001]]).connect(out); },
  coo(out, t, k) {   // coo, ROO-coo-coo, with a purr in it
    for (const [d, secs, from, top, to, loud] of [[0, .3, 330, 365, 340, .5], [.42, .5, 350, 470, 400, .9], [.98, .24, 380, 400, 350, .6], [1.28, .34, 370, 385, 320, .55]]) {
      const at = t + d, purr = ctx.createGain(), l = ctx.createOscillator(), much = ctx.createGain(); l.frequency.value = 27 * k; much.gain.value = .33; purr.gain.value = .67; l.connect(much).connect(purr.gain); l.start(at); l.stop(at + secs + .05);
      for (const [n, v] of [[1, 1], [2, .16], [3, .05]]) shape(wave("sine", at, secs, [[0, from * n * k], [secs * .35, top * n * k], [secs, to * n * k]]), at, [[.05, loud * v], [secs * .7, loud * v * .8], [secs, .0001]]).connect(purr); purr.connect(out);
    }
  },
  beep(out, t, k) { shape(through(wave("square", t, .14, [[0, 660 * k]]), "lowpass", 3200), t, [[.004, .4], [.12, .35], [.14, .0001]]).connect(out); },
  coin(out, t, k) { shape(wave("square", t, .08, [[0, 988 * k]]), t, [[.003, .3], [.08, .25]]).connect(out); shape(wave("square", t + .08, .4, [[0, 1319 * k]]), t + .08, [[.003, .32], [.4, .0001]]).connect(out); },
  chime(out, t, k) { [[1, 1, 2], [2.76, .5, 1.3], [5.4, .3, .8], [8.93, .14, .5]].forEach(([n, v, secs]) => shape(wave("sine", t, secs, [[0, 523 * n * k]]), t, [[.004, .5 * v], [secs, .0001]]).connect(out)); },
  zap(out, t, k) { shape(through(wave("sawtooth", t, .28, [[0, 1900 * k], [.28, 90 * k]]), "lowpass", 4200), t, [[.004, .5], [.28, .0001]]).connect(out); },
  whoosh(out, t, k) { const f = through(hiss(t, .6), "bandpass", 300, 1.6); f.frequency.setValueAtTime(260 * k, t); f.frequency.exponentialRampToValueAtTime(2200 * k, t + .26); f.frequency.exponentialRampToValueAtTime(320 * k, t + .6); shape(f, t, [[.24, 1], [.6, .0001]]).connect(out); },
  womp(out, t, k) { [[0, 294, .3], [.34, 277, .3], [.68, 262, .3], [1.02, 247, .9]].forEach(([d, hz, secs], i) => { const o = wave("sawtooth", t + d, secs, [[0, hz * k], [secs, hz * (i === 3 ? .93 : .985) * k]]); if (i === 3) wobbling(o, t + d, secs, 6, 7, 9); const f = through(o, "lowpass", 500, 3); f.frequency.setValueAtTime(420, t + d); f.frequency.linearRampToValueAtTime(1150, t + d + secs * .35); f.frequency.linearRampToValueAtTime(420, t + d + secs); shape(f, t + d, [[.03, .55], [secs * .8, .45], [secs, .0001]]).connect(out); }); },
};
const load = src => { if (!files.has(src)) files.set(src, fetch(src).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).catch(err => { files.delete(src); throw err; })); return files.get(src); };

/* f: { src: one of the list, or a file, by: how loud, vary, loop }. Gives back a way to stop it. */
export function play(f, art = s => s) {
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive || busy > 15) return null;
  ctx ||= new AudioContext(); if (ctx.state !== "running") ctx.resume();
  const out = ctx.createGain(), k = f.vary ? 2 ** (Math.random() * .6 - .3) : 1, src = f.src || "pop"; out.gain.value = ((f.by ?? 70) / 100) ** 1.6; out.connect(ctx.destination); busy++; let node = null, over = false; const end = () => { busy--; out.disconnect(); };
  if (!src.includes("/")) { (MAKE[src] || MAKE.pop)(out, ctx.currentTime + .01, k); setTimeout(end, 2600); return null; }
  load(art(src)).then(buffer => { if (over) return end(); node = ctx.createBufferSource(); node.buffer = buffer; node.playbackRate.value = k; node.loop = !!f.loop; node.connect(out); node.onended = end; node.start(); }).catch(end);
  return () => { over = true; if (!node || !node.loop && node.buffer.duration < 1.5) return; out.gain.setTargetAtTime(0, ctx.currentTime, .06); node.stop(ctx.currentTime + .4); };   // short ones ring out
}
