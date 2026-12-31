// Generators for surf courses. Pure geometry, usable in Node.

/** A frame running from `a` to `b`: at(t, v) is the point t (0..1) along and v metres to the left. */
export function frame(a, b) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
  const at = (t, v = 0) => [+(a[0] + ux * len * t + uz * v).toFixed(2), +(a[1] + uz * len * t - ux * v).toFixed(2)];
  return { len, ux, uz, at, yaw: Math.atan2(ux, uz) };
}

/**
 * A slalom through cross currents. Each stage is a band of water rushing across the course toward a
 * whirlpool, with a gap in a line of rocks on the upstream side. `w` is the half width of the water.
 * Stages alternate sides, so the course reads the same from either end.
 */
export function rapids(a, b, w, { stages = 3, speed = 5, swing = 0.45, whirl = 0.26, rock = 1.6 } = {}) {
  const F = frame(a, b), lanes = [], whirls = [], rocks = [], buoys = [], way = [a];
  const R = Math.max(2.4, w * whirl);
  for (let i = 0; i < stages; i++) {
    const t = (i + 1) / (stages + 1), s = i % 2 ? -1 : 1, gapV = s * w * swing, half = (F.len / (stages + 1)) * 0.42;
    lanes.push({ pts: [F.at(t, s * (w + 2)), F.at(t, -s * (w + 2))], w: half, speed });
    whirls.push({ at: F.at(t, -s * (w - R * 0.9)), r: R });
    // rocks narrow the way to the upstream side
    const open = Math.max(3.2, w * 0.24);
    for (let v = gapV - s * (open + rock); Math.abs(v - -s * (w - R * 0.9)) > R + rock * 0.6 && Math.abs(v) < w; v -= s * rock * 1.7) rocks.push([...F.at(t, v), rock]);
    for (let v = gapV + s * (open + rock); Math.abs(v) < w + rock * 0.5; v += s * rock * 1.7) rocks.push([...F.at(t, v), rock]);
    const dt = (half + 1) / F.len;
    way.push(F.at(t - dt * 0.6, gapV), F.at(t + dt * 0.6, gapV));
    buoys.push(F.at(t - dt, gapV - s * (open + 0.4)), F.at(t + dt, gapV - s * (open + 0.4)));
  }
  way.push(b);
  return { lanes, whirls, rocks, buoys, way };
}

/**
 * A ring of fast water around an island that shoves riders outward. One calm channel, `safe` metres
 * to either side of `way`, winds in from angle `from` (radians).
 */
export function moat(c, r0, r1, from, { speed = 9, turn = 1.2, segs = 18, safe = 3 } = {}) {
  const P = (a, r) => [+(c[0] + Math.cos(a) * r).toFixed(2), +(c[1] + Math.sin(a) * r).toFixed(2)];
  const mid = (r0 + r1) / 2, lanes = [], buoys = [], way = [];
  for (let i = 0; i <= 8; i++) { const k = i / 8; way.push(P(from + turn * k, r1 + 4 - (r1 - r0 + 7) * k)); }
  const near = ([x, z]) => way.some(([a, b]) => Math.hypot(a - x, b - z) < safe + 1);
  for (let i = 0; i < segs; i++) {
    const a = from + ((i + 0.5) / segs) * Math.PI * 2;
    // keep the drawn current off the calm channel
    let lo = r0, hi = r1;
    while (lo < hi && near(P(a, lo))) lo += 1;
    while (hi > lo && near(P(a + 0.3, hi))) hi -= 1;
    if (hi - lo < 4 || near(P(a + 0.15, (lo + hi) / 2))) continue;
    lanes.push({ pts: [P(a, lo), P(a + 0.3, hi)], w: ((Math.PI * mid) / segs) * 1.1, speed });
  }
  for (const i of [2, 4, 6]) {
    const [x, z] = way[i], [x2, z2] = way[i + 1], l = Math.hypot(x2 - x, z2 - z), nx = -(z2 - z) / l, nz = (x2 - x) / l;
    buoys.push([x + nx * (safe + 0.6), z + nz * (safe + 0.6)], [x - nx * (safe + 0.6), z - nz * (safe + 0.6)]);
  }
  return { lanes, buoys, way, ring: { c, r0, r1, speed, safe } };
}
