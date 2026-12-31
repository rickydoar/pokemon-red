// Block lettering for floor numbers, built from strokes so it batches with the stone around it.

const STROKES = {
  1: [[[0.15, 0.75], [0.5, 1], [0.5, 0]], [[0.15, 0], [0.85, 0]]],
  2: [[[0, 0.8], [0.25, 1], [0.75, 1], [1, 0.8], [1, 0.6], [0, 0], [1, 0]]],
  3: [[[0, 1], [1, 1], [0.45, 0.58], [0.8, 0.55], [1, 0.35], [1, 0.18], [0.75, 0], [0.25, 0], [0, 0.15]]],
  B: [[[0, 0], [0, 1], [0.7, 1], [0.95, 0.85], [0.95, 0.68], [0.7, 0.53], [0, 0.53]], [[0.7, 0.53], [1, 0.38], [1, 0.15], [0.75, 0], [0, 0]]],
  F: [[[1, 1], [0, 1], [0, 0]], [[0, 0.52], [0.75, 0.52]]],
};

/** Writes `text` centred on the origin in the XY plane, `h` tall, using the kit's current material. */
export function lettering(K, text, h, { t = h * 0.13, d = 0.05, z = 0 } = {}) {
  const w = h * 0.58, gap = h * 0.26, total = text.length * w + (text.length - 1) * gap;
  [...text].forEach((ch, i) => {
    const x0 = -total / 2 + i * (w + gap);
    for (const s of STROKES[ch] || []) for (let k = 0; k < s.length - 1; k++) {
      const ax = x0 + s[k][0] * w, ay = (s[k][1] - 0.5) * h, bx = x0 + s[k + 1][0] * w, by = (s[k + 1][1] - 0.5) * h;
      const len = Math.hypot(bx - ax, by - ay);
      K.rbox((ax + bx) / 2, (ay + by) / 2, z, len + t * 0.8, t, d, 0, 0, Math.atan2(by - ay, bx - ax), { b: 0 });
    }
  });
  return total;
}
