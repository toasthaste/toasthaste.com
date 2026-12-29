/* How sharp a machine can draw and still move smoothly. Hand it the time since the last picture, and it calls change(1, .7, .49 or .34 of the full size). When less sharp isn't any quicker, it was something else that's slow (a screen that only shows 30 pictures a second, for instance), and it goes back to the way it was. */
export function pace(change) {
  let sharp = 1, times = [], before = 0, done = false;
  return ms => {
    if (done || !(ms > 0) || ms > 1000) return; times.push(ms); if (times.length < 50) return; const usual = times.sort((a, b) => a - b)[25]; times = [];
    if (before && usual > before * .88) { sharp = Math.min(1, sharp / .7); done = true; change(sharp); return; }
    if (usual > 24 && sharp > .4) { before = usual; sharp *= .7; change(sharp); } else before = 0;
  };
}
