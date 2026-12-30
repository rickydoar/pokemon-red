// 2D emblems of the five halls, drawn around the origin with radius R.

const TAU = Math.PI * 2;
const each = (g, n, fn) => { for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU); fn(i); g.restore(); } };
const line = (g, ...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
const poly = (g, p) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const ring = (g, r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); };
let back = null;
const cut = (g, fn) => { g.save(); g.shadowBlur = 0; if (back) g.fillStyle = g.strokeStyle = back; else g.globalCompositeOperation = 'destination-out'; fn(); g.restore(); };
/** Draw an emblem over an opaque background of color `bg`. */
export function onBg(bg, fn) { back = bg; try { fn(); } finally { back = null; } }

export function flake(g, R) {
  g.lineWidth = R * 0.11;
  each(g, 6, () => {
    line(g, 0, 0, 0, -R);
    for (const [y, l] of [[0.45, 0.3], [0.72, 0.2]]) line(g, -l * R, -(y + l * 0.8) * R, 0, -y * R, l * R, -(y + l * 0.8) * R);
  });
  poly(g, Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * TAU) * R * 0.22, Math.sin((i / 6) * TAU) * R * 0.22]));
}

export function fist(g, R) {
  const s = (v) => v * R;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(s(-0.72 + i * 0.37), s(-0.75 + (i === 0 || i === 3 ? 0.1 : 0)), s(0.32), s(0.62), s(0.14)); g.fill(); }
  g.beginPath(); g.roundRect(s(-0.7), s(-0.3), s(1.42), s(0.85), s(0.25)); g.fill();
  g.fillRect(s(-0.42), s(0.4), s(0.86), s(0.5));
  cut(g, () => { g.lineWidth = s(0.08); g.beginPath(); g.moveTo(s(-0.8), s(-0.12)); g.lineTo(s(0.15), s(-0.12)); g.arc(s(0.15), s(0.06), s(0.18), -Math.PI / 2, Math.PI / 2); g.lineTo(s(-0.3), s(0.24)); g.stroke(); g.fillRect(s(-0.6), s(0.6), s(1.2), s(0.08)); });
}

export function ghost(g, R) {
  g.beginPath(); g.moveTo(0, -R);
  g.bezierCurveTo(R * 0.3, -R * 0.6, R * 0.85, -R * 0.3, R * 0.8, R * 0.3);
  g.bezierCurveTo(R * 0.75, R * 0.8, R * 0.3, R * 0.95, 0, R * 0.95);
  g.bezierCurveTo(-R * 0.3, R * 0.95, -R * 0.75, R * 0.8, -R * 0.8, R * 0.3);
  g.bezierCurveTo(-R * 0.85, -R * 0.3, -R * 0.1, -R * 0.4, 0, -R);
  g.fill();
  cut(g, () => { for (const s of [-1, 1]) poly(g, [[s * R * 0.12, R * 0.3], [s * R * 0.5, R * 0.08], [s * R * 0.42, R * 0.42], [s * R * 0.2, R * 0.45]]); });
}

export function moon(g, R) { disc(g, 0, 0, R * 0.9); cut(g, () => disc(g, R * 0.38, -R * 0.2, R * 0.75)); }

export function dragon(g, R) {
  const s = (p) => p.map(([x, y]) => [x * R, y * R]);
  // head in profile facing right, with swept horns
  poly(g, s([[-0.55, 0.95], [-0.6, 0.3], [-0.45, -0.1], [-0.95, -0.55], [-0.3, -0.35], [-0.7, -0.95], [-0.05, -0.48], [0.25, -0.45], [0.4, -0.25], [0.95, -0.12], [1.0, 0.08], [0.75, 0.12], [0.3, 0.1], [0.8, 0.38], [0.7, 0.5], [0.15, 0.45], [-0.05, 0.6], [0.05, 0.95]]));
  poly(g, s([[0.8, 0.1], [0.74, 0.24], [0.66, 0.1]])); poly(g, s([[0.6, 0.1], [0.55, 0.2], [0.48, 0.1]]));
  cut(g, () => poly(g, s([[0.0, -0.22], [0.32, -0.14], [0.12, -0.06]])));
}

export function claws(g, R) {
  for (let i = -1; i <= 1; i++) { g.save(); g.rotate(0.5); g.translate(i * R * 0.45, 0); g.beginPath(); g.moveTo(0, -R); g.quadraticCurveTo(R * 0.28, 0, 0, R); g.quadraticCurveTo(-R * 0.08, 0, 0, -R); g.fill(); g.restore(); }
}

export function crown(g, R) {
  poly(g, [[-0.8, 0.45], [-1, -0.45], [-0.45, -0.02], [0, -0.8], [0.45, -0.02], [1, -0.45], [0.8, 0.45]].map(([x, y]) => [x * R, y * R]));
  g.fillRect(-R * 0.8, R * 0.55, R * 1.6, R * 0.2);
  for (const [x, y] of [[-1, -0.52], [1, -0.52], [0, -0.88]]) disc(g, x * R, y * R, R * 0.1);
  cut(g, () => { disc(g, 0, R * 0.2, R * 0.13); disc(g, -R * 0.45, R * 0.25, R * 0.08); disc(g, R * 0.45, R * 0.25, R * 0.08); });
}

export function ballMark(g, R) {
  disc(g, 0, 0, R);
  cut(g, () => { g.fillRect(-R * 1.1, -R * 0.1, R * 2.2, R * 0.2); disc(g, 0, 0, R * 0.4); });
  disc(g, 0, 0, R * 0.26);
}

export function starMark(g, R, n = 5, inner = 0.45) {
  poly(g, Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + (i / (n * 2)) * TAU, r = i % 2 ? R * inner : R; return [Math.cos(a) * r, Math.sin(a) * r]; }));
}

export function laurel(g, R) {
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    const a = Math.PI / 2 - s * (0.25 + i * 0.3);
    g.save(); g.translate(Math.cos(a) * R, Math.sin(a) * R); g.rotate(a + (s > 0 ? -0.6 : 0.6) + Math.PI / 2);
    g.beginPath(); g.ellipse(0, 0, R * 0.2, R * 0.08, 0, 0, TAU); g.fill(); g.restore();
  }
}
export { ring as ringMark, each as around, poly as polyMark, disc as discMark };
