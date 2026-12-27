/* Draws hand-drawn strokes. A stroke is { kind, color, size, pts: [[x, y, pressure], ...], erase }.
   kind is "smooth" or "pixel"; erase rubs out instead of drawing. Kept as points, so drawings stay sharp at any size.
   The editor draws a stroke bit by bit while it's being made: from is the first new point, and open means more are coming. */

export const erases = s => !!s.erase || s.kind === "erase";   // "erase" as a kind is how the first version saved it

export function drawStroke(c, s, from = 1, open = false) {
  const p = s.pts, g = s.size;
  c.save();
  c.globalCompositeOperation = erases(s) ? "destination-out" : "source-over";
  c.fillStyle = c.strokeStyle = s.color;
  c.lineCap = c.lineJoin = "round";
  if (s.kind === "pixel") {
    // Fill every grid square the line passes through.
    const cell = v => Math.floor(v / g), put = (x, y) => c.fillRect(x * g, y * g, g, g);
    if (from === 1) put(cell(p[0][0]), cell(p[0][1]));
    for (let i = from; i < p.length; i++) {
      let x = cell(p[i - 1][0]), y = cell(p[i - 1][1]);
      const X = cell(p[i][0]), Y = cell(p[i][1]), dx = Math.abs(X - x), dy = -Math.abs(Y - y), ix = x < X ? 1 : -1, iy = y < Y ? 1 : -1;
      let e = dx + dy;
      while (x !== X || y !== Y) {
        const t = 2 * e;
        if (t >= dy) { e += dy; x += ix; }
        if (t <= dx) { e += dx; y += iy; }
        put(x, y);
      }
    }
  } else if (p.length === 1) {
    c.beginPath(); c.arc(p[0][0], p[0][1], g * p[0][2] / 2, 0, 7); c.fill();
  } else {
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let i = from; i < p.length; i++) {
      const a = p[i - 1], b = p[i], start = i === 1 ? a : mid(p[i - 2], a), end = i === p.length - 1 && !open ? b : mid(a, b);
      c.lineWidth = Math.max(.5, g * (a[2] + b[2]) / 2);
      c.beginPath(); c.moveTo(start[0], start[1]); c.quadraticCurveTo(a[0], a[1], end[0], end[1]); c.stroke();
    }
  }
  c.restore();
}
