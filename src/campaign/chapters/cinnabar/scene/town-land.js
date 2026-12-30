import { curve, shapeSet } from '../../../geo.js';
import { smooth, lerp, clamp, fbm, noise, shore, SEA_Y } from '../util.js';

// Shape and ground cover of Cinnabar Island. Node-safe: layout/town.js imports it.

export const VOLCANO = [-34, -80, 62, 43];
// Lava flows, from the rim downhill. Each ends in a cooling pool or in the sea.
export const LAVA = [
  // main flow through the breach, facing the town
  [[-31, -74], [-27, -66], [-22, -58], [-21, -50], [-14, -43], [-12, -36], [-7, -31]],
  // branch off the main flow toward the gym
  [[-21, -51], [-27, -44], [-30, -37], [-36, -31]],
  // southwest, past the grove and into the sea
  [[-40, -76], [-48, -70], [-55, -60], [-64, -54], [-70, -45], [-80, -41], [-88, -37], [-99, -36]],
  // east, seen from the north road
  [[-27, -82], [-18, -84], [-10, -80], [-2, -82], [6, -76], [12, -70]],
  // north, down to the sea
  [[-36, -87], [-38, -98], [-33, -108], [-36, -120], [-30, -132], [-27, -147]],
];

const RIM = 0.2;
const angd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Half width of a flow at fraction t. */
export const flowWidth = (i, t) => (i === 1 ? 1.5 : i === 0 ? 2.7 : 2.2) * (0.75 + 0.55 * t) + (i === 0 || i === 1 || i === 3 ? 2.2 * smooth(0.86, 1, t) : 0);

export function makeLand(T, coast) {
  const [cx, cz, R, H] = T.volcano;
  const flows = T.lava.map((p, i) => {
    const pts = curve(p, 1);
    // subdivide for smooth distances
    const out = [];
    for (let k = 0; k < pts.length - 1; k++) for (let s = 0; s < 2; s++) out.push([lerp(pts[k][0], pts[k + 1][0], s / 2), lerp(pts[k][1], pts[k + 1][1], s / 2)]);
    out.push(pts[pts.length - 1].slice(0, 2));
    let L = 0; const acc = [0];
    for (let k = 1; k < out.length; k++) acc.push((L += Math.hypot(out[k][0] - out[k - 1][0], out[k][1] - out[k - 1][1])));
    return { len: L, pts: out.map(([x, z], k) => [x, z, flowWidth(i, acc[k] / L), acc[k]]) };
  });
  // signed distance to the lava edge, baked
  const box = [cx - 90, cz - 90, cx + 90, cz + 90];
  const segs = [];
  for (const f of flows) for (let k = 0; k < f.pts.length - 1; k++) segs.push([...f.pts[k], ...f.pts[k + 1]]);
  let lavaGrid = null;
  function bakeLava() {
    const st = 1, n = Math.ceil((box[2] - box[0]) / st) + 1, G = new Float32Array(n * n).fill(16);
    for (const [ax, az, aw, , bx, bz, bw] of segs) {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, m = 16 + Math.max(aw, bw);
      const i0 = Math.max(0, Math.floor(Math.min(ax, bx) - m - box[0])), i1 = Math.min(n - 1, Math.ceil(Math.max(ax, bx) + m - box[0]));
      const j0 = Math.max(0, Math.floor(Math.min(az, bz) - m - box[1])), j1 = Math.min(n - 1, Math.ceil(Math.max(az, bz) + m - box[1]));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = box[0] + i - ax, z = box[1] + j - az, u = clamp((x * dx + z * dz) / l2, 0, 1);
        const d = Math.hypot(x - dx * u, z - dz * u) - (aw + (bw - aw) * u), k = j * n + i;
        if (d < G[k]) G[k] = d;
      }
    }
    return (x, z) => {
      const fx = clamp(x - box[0], 0, n - 1.001), fz = clamp(z - box[1], 0, n - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * n + i;
      return (G[k] * (1 - u) + G[k + 1] * u) * (1 - v) + (G[k + n] * (1 - u) + G[k + n + 1] * u) * v;
    };
  }
  const lava = (x, z) => (x < box[0] || z < box[1] || x > box[2] || z > box[3] ? 16 : (lavaGrid ||= bakeLava())(x, z));

  const notches = flows.filter((f) => Math.hypot(f.pts[0][0] - cx, f.pts[0][1] - cz) < R * RIM).map((f) => {
    const p = f.pts.find(([x, z]) => Math.hypot(x - cx, z - cz) > R * RIM) || f.pts[1];
    return Math.atan2(p[1] - cz, p[0] - cx);
  });
  const breach = notches[0] ?? 1.1;

  /** Height of the cone above the island floor. */
  function cone(x, z) {
    const dx = x - cx, dz = z - cz, dist = Math.hypot(dx, dz);
    if (dist > R * 1.25) return 0;
    const a = Math.atan2(dz, dx), ca = dx / (dist || 1), sa = dz / (dist || 1);
    // irregular footprint
    const wob = (noise(ca * 1.6 + 3.1, sa * 1.6 + 7.7) - 0.5) * 0.22 + 0.05 * Math.sin(a * 3 + 1);
    const d0 = dist / R, d = d0 / (1 + wob * smooth(0.25, 0.9, d0));
    // jagged rim, lower on the town side and notched where flows leave
    let rim = 1 + 0.07 * Math.sin(a * 2 + 2.2) + 0.05 * (noise(ca * 5 + 11, sa * 5 + 4) - 0.5) * 2 + 0.025 * Math.sin(a * 11);
    rim -= 0.1 * Math.exp(-((angd(a, breach) / 0.55) ** 2));
    let cut = 0;
    for (const n of notches) cut = Math.max(cut, Math.exp(-((angd(a, n) / 0.22) ** 2)));
    const top = H * lerp(rim, 0.8, cut), floor = H * 0.76;
    if (d < RIM) {
      const t = d / RIM;
      return floor + (Math.max(top, floor + 1) - floor) * smooth(0.55, 1, t) + (t > 0.6 ? (noise(x * 0.4, z * 0.4) - 0.5) * 1.2 : 0);
    }
    const t = clamp((d - RIM) / (1.08 - RIM), 0, 1);
    if (t >= 1) return 0;
    let y = top * Math.pow(1 - t, 1.45);
    // radial ridges and gullies
    const warp = (fbm(x * 0.035 + 5, z * 0.035) - 0.5) * 0.9;
    const g1 = Math.abs(Math.sin(a * 7 + warp * 2.2 + 0.4)), g2 = Math.abs(Math.sin(a * 13 - warp * 3 + 1.3));
    const ridge = Math.pow(g1, 0.7) * 0.75 + Math.pow(g2, 1.2) * 0.25;
    const amp = smooth(0.0, 0.18, t) * (1 - smooth(0.7, 1, t));
    y += (ridge - 0.55) * (3 + 7 * (1 - t)) * amp;
    // shoulders and ledges
    const n = fbm(x * 0.06 + 20, z * 0.06 + 3);
    y += (n - 0.5) * 7 * amp;
    const step = 7, q = y / step + n * 0.8, f = q - Math.floor(q);
    y += (smooth(0.25, 0.75, f) - f) * step * 0.45 * amp;
    // a parasitic cinder cone on the northeast shoulder
    const px = x - (cx + 24), pz = z - (cz - 20), pd = Math.hypot(px, pz) / 13;
    if (pd < 1) y += pd > 0.25 ? 9 * Math.pow(1 - (pd - 0.25) / 0.75, 1.2) : 9 - (0.25 - pd) * 14;
    return Math.max(0, y);
  }

  const [nx, nz] = T.north;
  // an inlet under the north pier so its deck stands over water
  const inlet = (x, z, e) => {
    const k = Math.hypot((x - nx - 4) * 0.8, z - (nz - 6)) - 13;
    const under = Math.max(Math.abs(x - nx) - 2.6, z - (nz + 9));
    return Math.min(Math.max(k, 1.5 - e), under);
  };

  function shape(x, z, h, e) {
    let c = coast(x, z);
    if (z < nz + 24 && Math.abs(x - nx) < 40) { const k = inlet(x, z, e); if (k < 10) c = Math.max(c, -k); }
    let y = shore(c, 1.0, 10, 7);
    if (c < 0) {
      const inland = smooth(4, 16, -c);
      y += (fbm(x * 0.05, z * 0.05) - 0.5) * 0.6 * inland * smooth(10, 22, Math.hypot(x - T.plaza[0], z - T.plaza[1]));
      const v = cone(x, z);
      const wild = smooth(1, 16, e);
      // gentler ground along the southern shore, rougher toward the mountain
      const north = smooth(20, -20, z);
      const rise = wild * (1.2 + fbm(x * 0.06, z * 0.06) * (2 + 4 * north)) * inland;
      let add = Math.max(rise, v * smooth(0, 22, e));
      // basalt cliffs where the mountain meets the sea
      const cliff = smooth(0.95, 0.6, Math.hypot(x - cx, z - cz) / R) * smooth(4, 14, e);
      add *= smooth(0, lerp(10, 3, cliff), -c);
      y += add + cliff * 3 * smooth(0, 4, -c);
      if (e > 2) {
        const l = lava(x, z);
        if (l < 7) {
          const k = smooth(2, 8, e);
          const cut = 1.6 * smooth(2.5, -1.5, l), levee = 0.9 * smooth(0, 1.8, l) * smooth(5, 2, l);
          y = Math.max(Math.min(y, 0.3), y + (levee - cut) * k);
        }
      }
    }
    // keep the beach below the east pier's planks
    const [ex, ez] = T.east, under = Math.max(Math.abs(z - ez) - 3, ex - 18.5 - x);
    if (under < 4 && y > 0.45) y = lerp(0.45, y, smooth(0, 4, under));
    return y;
  }

  // ---- zones ----
  const dist = (p, x, z) => Math.hypot(x - p[0], z - p[1]);
  const ash = shapeSet([{ path: [[-54, 46], [-72, 40], [-78, 20], [-64, 2], [-50, 3]], w: 5 }], 12);
  const townRoads = shapeSet([
    { path: [[67, 22], [50, 22], [20, 16]], w: 2.1 }, { path: [[0, 12], [-16, 8], [-30, 4]], w: 2 },
    { path: [[14, 10], [30, 6], [36, 2]], w: 1.8 }, { path: [[40, 20], [52, 15]], w: 1.6 },
    { path: [[16, 20], [20, 36], [24, 46], [30, 46]], w: 1.8 }, { path: [[-2, 18], [-24, 28], [-34, 29.5]], w: 1.7 },
    { path: [[2, 22], [-6, 42]], w: 1.4 }, { path: [[24, 10], [24, -10]], w: 1.8 },
    { path: [[-10, -4], [-9, 2], [-12, 9]], w: 1.1 }, { path: [[10, -4], [9, 5]], w: 1.2 }, { path: [[12, 40], [13, 37], [19, 35]], w: 1.1 },
    { oval: [-30, 4, 6, 3.5] }, { oval: [36, 2, 5, 3] }, { disc: [-6, 44, 4.5] }, { disc: [30, 45, 4] },
  ], 4);

  /** 0..1 weights of the island's ground covers. */
  function cover(x, z, e) {
    const n = fbm(x * 0.09 + 40, z * 0.09) - 0.5, c = coast(x, z);
    const v = Math.hypot(x - cx, z - cz) / R + n * 0.25;
    const mount = smooth(1.12, 0.92, v) * smooth(-2, 6, e);
    const grove = smooth(17, 10, dist(T.grove, x, z) + n * 8);
    const walk = smooth(9, 2, ash.d(x, z, 12) + n * 8) * smooth(-46, -54, x);
    const manor = smooth(20, 13, Math.hypot((x - T.mansion[0] - 6) * 1.0, (z - T.mansion[1]) * 0.95) + n * 8);
    const vent = smooth(17, 9, dist(T.vent, x, z) + n * 8) + 0.5 * smooth(8, 3, Math.abs(z + 31) + n * 4) * smooth(44, 56, x);
    const point = smooth(26, 14, Math.hypot(x - 60, z - 50) + n * 6);
    const cinder = Math.max(smooth(1.45, 1.05, v), walk, grove, mount, Math.min(1, vent));
    return { c, n, v, mount, grove, walk, manor, vent: Math.min(1, vent), point, cinder };
  }

  function paint(x, z, o, e) {
    const C = cover(x, z, e), { c, n } = C;
    const fine = noise(x * 0.2, z * 0.2) - 0.5;
    const pd = Math.hypot(x - T.plaza[0], z - T.plaza[1]);
    const pave = Math.max(smooth(0.8, -0.8, pd - 10.5), c < -1.5 ? smooth(0.5, -0.5, townRoads.d(x, z, 3) + fine * 0.5) : 0);
    o.pave = pave;
    const beach = smooth(-9, -4, c + n * 5);
    const burnt = Math.max(C.cinder, C.manor * 0.95);
    o.sand = Math.max(beach, C.point * 1.1, 0) * (1 - C.mount);
    o.rock = Math.max(C.mount, smooth(0.3, 0.75, burnt) * (1 - C.point));
    if (C.walk > 0.3 || C.grove > 0.3 || C.vent > 0.3) o.sand *= 1 - Math.max(C.walk, C.grove, C.vent);
    o.autumn = 0;
    o.rocky = 0;
    o.forest = 0;
    if (o.tall > 0) {
      o.rock *= 1 - o.tall; o.sand *= 1 - o.tall; o.pave *= 1 - o.tall;
      o.autumn = C.cinder > 0.4 ? 1 : 0;
    }
    if (pave > 0.5 || (c < -1.5 && townRoads.d(x, z, 3) < 2.5 && C.cinder < 0.3 && C.manor < 0.5)) o.path = 0;
    // trails dissolve into the clearings at their ends
    o.path *= smooth(5, 9, dist(T.grove, x, z) + n * 3) * smooth(6, 10, dist(T.vent, x, z) + n * 3);
    if (C.vent > 0.5) o.path *= 0.3;
    const open = 1 - smooth(0.15, 0.6, Math.max(o.path, o.sand, o.rock, o.pave));
    // warm, sun-dried turf with lusher pockets
    const tufts = 0.3 + 0.4 * smooth(0.4, 0.65, fbm(x * 0.1 + 3, z * 0.1));
    const onDeck = (Math.abs(z - T.east[1]) < 3.5 && x > T.east[0] - 19) || (Math.abs(x - nx) < 3.2 && z < nz + 17);
    o.grass = c < -1 && !onDeck ? open * tufts * (1 - smooth(6, 14, e) * 0.7) : 0;
    o.ao = 1 - smooth(0, 12, e) * 0.15;
  }

  return { cone, shape, paint, cover, lava, flows, rim: R * RIM, floor: H * 0.76, breach, SEA_Y, townRoads };
}
