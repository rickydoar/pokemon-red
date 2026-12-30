import { smooth, lerp, clamp, noise } from '../../../../core.js';
import { TRAILS, alongTrail, trailDist } from '../../../../explore/trails.js';
import { SITES } from '../../../../explore/areas/pewter.js';

// Reshapes the baked terrain around the Pewter trails: lifts Ember Ridge onto a shelf above
// Route 3, cuts stepped walls around the quarry and paints the ground of each clearing.

const b8 = (v) => Math.round(clamp(v, 0, 1) * 255);
const trail = (id) => TRAILS.find((t) => t.id === id);

const SHELF = SITES.lookout.h;
/** Box [x0, z0, x1, z1] holding every cell this module edits. */
export const SHAPED = [-50, -305, 135, -155];

function samples(id) {
  const t = trail(id), S = alongTrail(t, 1.5), last = t.pts[t.pts.length - 1];
  return [...S, { x: last[0], z: last[1], w: last[2] ?? t.w }].map((p, i) => ({ x: p.x, z: p.z, w: p.w, s: i * 1.5, h: 0 }));
}

/** Elevation along the ridge: flat across each clearing, an even grade between them. */
function ridgeSamples(G) {
  const S = samples('pewter_ridge'), keys = [];
  const inside = S.map((p) => G.roadDist(p.x, p.z) > 1);
  keys.push([S[inside.indexOf(true)].s - 4, 0]);
  for (const c of [SITES.camp, SITES.lookout]) {
    const on = S.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) < c.r - 3);
    keys.push([on[0].s, c.h], [on[on.length - 1].s, c.h]);
  }
  keys.push([S[inside.lastIndexOf(true)].s + 4, 0]);
  for (const p of S) {
    let k = 0; while (k < keys.length - 2 && keys[k + 1][0] < p.s) k++;
    const [s0, h0] = keys[k], [s1, h1] = keys[k + 1], u = clamp((p.s - s0) / (s1 - s0), 0, 1);
    p.h = lerp(h0, h1, lerp(u, u * u * (3 - 2 * u), 0.35));
  }
  const all = [...S];
  for (const [id, c] of [['pewter_dig', SITES.dig], ['pewter_grotto', SITES.grotto]]) {
    const B = samples(id), h0 = S.reduce((a, b) => (Math.hypot(b.x - B[0].x, b.z - B[0].z) < Math.hypot(a.x - B[0].x, a.z - B[0].z) ? b : a)).h;
    const end = (B.find((p) => Math.hypot(p.x - c.x, p.z - c.z) < c.r) || B[B.length - 1]).s;
    for (const p of B) { p.h = lerp(h0, c.h, smooth(2, end, p.s)); if (p.s > 2) all.push(p); }
  }
  return all;
}

/** Builds the elevation function of the ridge. */
function ridgeField(G) {
  const S = ridgeSamples(G), flat = [SITES.camp, SITES.lookout, SITES.dig, SITES.grotto];
  // The shelf behind the crest. Its front edge follows the crest line.
  const F0 = [[56, -228, 3.2], [66, -227, 3.4], [80, -233, 4], [90, -230, SHELF], [98, -225, SHELF], [108, -224, 3.8], [114, -232, 3.8]];
  const shelf = (x, z) => {
    let k = 0; while (k < F0.length - 2 && F0[k + 1][0] < x) k++;
    const u = clamp((x - F0[k][0]) / (F0[k + 1][0] - F0[k][0]), 0, 1), f = lerp(F0[k][1], F0[k + 1][1], u), top = lerp(F0[k][2], F0[k + 1][2], u);
    const side = smooth(40, 56, x) * smooth(128, 112, x), back = smooth(-300, -275, z);
    return lerp(top, SHELF, smooth(-238, -250, z)) * side * back * smooth(7, 0.5, z - f + (noise(x * 0.12, 3.3) - 0.5) * 2.5);
  };
  const out = { h: 0, d: 0 };
  return (x, z) => {
    let sw = 0, sh = 0, dmin = 1e9;
    for (let i = 0; i < S.length; i++) {
      const p = S[i], dx = x - p.x, dz = z - p.z;
      if (dx > 24 || dx < -24 || dz > 24 || dz < -24) continue;
      const c = Math.sqrt(dx * dx + dz * dz), d = c - p.w;
      if (d < dmin) dmin = d;
      const q = Math.max(0, c - p.w * 0.5) + 2, w = 1 / (q * q * q);
      sw += w; sh += w * p.h;
    }
    let e = sw ? sh / sw : 0;
    for (const c of flat) { const k = smooth(c.r + 3, c.r - 3, Math.hypot(x - c.x, z - c.z)); if (k > 0) e = lerp(e, c.h, k); }
    const P = shelf(x, z);
    // a short shoulder, then the drop
    let h = sw ? lerp(e, P, smooth(0.8, 7, dmin)) : P;
    h *= smooth(-5, 1, G.roadDist(x, z));
    out.h = h; out.d = dmin;
    return out;
  };
}

const { quarry: Q0, falls: F0, camp: C0, lookout: L0, dig: D0, grotto: G0, dock: K0, shrine: S0 } = SITES;
/** Anchors of the main structures, shared with the scenery. */
export const AT = {
  derrick: [-1.2, -253.4], scaffold: [7.6, -256.8], cart: [-4.2, -248.4], stack: [7.4, -251.2], carving: [-1.2, -243.8],
  gazebo: [-38.5, -219.8],
  tent: [60.2, -236.8], fire: [61.8, -230.8], table: [66.2, -237.6], tent2: [60.6, -225.6],
  cairn: [100.2, -237.2],
  bones: [61.5, -265.6], awning: [66.4, -252.2], slab: [60.4, -252.2],
  moon: [105.4, -264.6],
  jetty: [65.6, -164.2], rack: [55.6, -166.5],
  shrine: [111.2, -161.6], picnic: [102.2, -171.6],
};
const PADS = [
  [Q0, ...AT.derrick, 3], [Q0, ...AT.scaffold, 3], [F0, ...AT.gazebo, 3.2], [F0, F0.x, F0.z, 5.2],
  [C0, ...AT.tent, 3.5], [C0, ...AT.tent2, 2.8], [C0, ...AT.table, 2], [L0, ...AT.cairn, 3], [L0, L0.x - 1, L0.z + 0.5, 5.5],
  [D0, D0.x, D0.z - 1.5, 10.5], [G0, ...AT.moon, 3], [G0, G0.x, G0.z - 1, 6.5], [K0, ...AT.rack, 2], [S0, ...AT.shrine, 3.5], [S0, ...AT.picnic, 2],
];

const done = new WeakSet();

export function shapeGround(F, G) {
  if (done.has(F)) return false;
  done.add(F);
  const cells = (x0, z0, x1, z1, fn) => {
    for (let j = Math.max(0, Math.floor(z0 - F.z0)); j <= Math.min(F.nz - 1, Math.ceil(z1 - F.z0)); j++)
      for (let i = Math.max(0, Math.floor(x0 - F.x0)); i <= Math.min(F.nx - 1, Math.ceil(x1 - F.x0)); i++) fn(j * F.nx + i, F.x0 + i, F.z0 + j);
  };
  const { H, A, B, C } = F;

  // ---- Ember Ridge ----
  const box = [36, -305, 132, -200], lift = ridgeField(G), touched = [];
  cells(...box, (k, x, z) => {
    const L = lift(x, z), d = trailDist(x, z);
    let h = H[k];
    // keep the open ground below the crest low so the view south stays clear
    const below = smooth(76, 82, x) * smooth(110, 104, x) * smooth(-234, -228, z) * smooth(-204, -210, z);
    if (below > 0 && d > 0) h = lerp(h, Math.min(h, 0.4 + Math.max(0, d) * 0.12), below);
    // flatten the walkable floor
    if (d < 2 && L.h > 0.01) h = lerp(h * 0.3, h, smooth(0, 2, d));
    if (L.h > 0.001 || below > 0) { H[k] = h + L.h; touched.push(k); }
  });

  // ---- Old Quarry: steep stepped walls ----
  const q = SITES.quarry;
  cells(q.x - 30, q.z - 30, q.x + 30, q.z + 22, (k, x, z) => {
    const d = Math.hypot(x - q.x, z - q.z) - q.r, t = trailDist(x, z);
    if (d > 22 || t < 0.5) return;
    const north = smooth(6, -2, z - q.z);
    const wall = (smooth(1.5, 4, d) * 4 + smooth(6, 8.5, d) * 4 + smooth(11, 14, d) * 4) * north * smooth(1, 6, t);
    const h = Math.max(H[k], lerp(H[k], wall, smooth(22, 14, d)));
    if (h > H[k] + 0.01) { H[k] = h; touched.push(k); }
  });

  // ---- dig and grotto: close the bowls in with banks ----
  for (const [c, up] of [[SITES.dig, 4], [SITES.grotto, 5]]) cells(c.x - 24, c.z - 24, c.x + 24, c.z + 24, (k, x, z) => {
    const d = Math.hypot(x - c.x, z - c.z) - c.r, t = trailDist(x, z);
    if (t < 1 || d > 16) return;
    const add = up * smooth(1.2, 5, t) * smooth(16, 8, d) * (c === SITES.dig ? 0.7 + 0.3 * smooth(8, 0, z - c.z) : smooth(8, 0, z - c.z)) * (0.8 + 0.4 * noise(x * 0.2, z * 0.2));
    if (add > 0.01) { H[k] += add; touched.push(k); }
  });

  // level pads for structures standing on the rim of a clearing
  for (const [c, x, z, r] of PADS) {
    const y = H[(Math.round(c.z) - F.z0) * F.nx + Math.round(c.x) - F.x0];
    cells(x - r - 4, z - r - 4, x + r + 4, z + r + 4, (k, px, pz) => {
      const v = smooth(r + 4, r, Math.hypot(px - x, pz - z));
      if (v > 0) { H[k] = lerp(H[k], y, v); touched.push(k); }
    });
  }

  // bare rock on the new steep faces
  for (const k of new Set(touched)) {
    const x = F.x0 + (k % F.nx), z = F.z0 + ((k / F.nx) | 0);
    if (trailDist(x, z) < 0.5) continue;
    const s = Math.hypot(H[k + 1] - H[k - 1], H[k + F.nx] - H[k - F.nx]) / 2, r = smooth(0.6, 1.1, s);
    if (r > 0) { A[k * 4 + 2] = Math.max(A[k * 4 + 2], b8(r)); B[k * 4] = Math.min(B[k * 4], b8(1 - smooth(0.1, 0.5, r))); }
  }

  // ---- ground paint ----
  const paint = (cx, cz, rx, rz, ch, amt = 1, wob = 2) => cells(cx - rx - 3, cz - rz - 3, cx + rx + 3, cz + rz + 3, (k, x, z) => {
    const d = (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz) + (noise(x * 0.35, z * 0.35) - 0.5) * wob;
    const v = smooth(0.8, -0.8, d) * amt; if (v <= 0) return;
    A[k * 4 + ch] = Math.max(A[k * 4 + ch], b8(v)); B[k * 4] = Math.min(B[k * 4], b8(1 - smooth(0.1, 0.5, v)));
  });
  const stroke = (pts, w, ch = 0) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az));
      for (let s = 0; s <= n; s++) paint(lerp(ax, bx, s / n), lerp(az, bz, s / n), w, w, ch, 1, 0.6);
    }
  };
  // lead-ins from the main road, so each mouth shows a path without announcing the trail early
  stroke([[9.6, -201.5], [10.2, -204.5]], 1.1);
  stroke([[77, -199], [76.3, -206.5]], 1.1);
  stroke([[112.5, -196.5], [112.5, -203.5]], 1.1);
  stroke([[56.5, -196], [57, -188.5]], 1.1);
  stroke([[105.5, -194.5], [106, -183.5]], 1.1);
  stroke([[-19, -208], [-25.5, -211.1]], 1.0);

  // quarry floor: gravel and worn earth
  paint(q.x, q.z, q.r + 1.5, q.r + 1.5, 0, 1, 3);
  cells(q.x - 14, q.z - 14, q.x + 14, q.z + 14, (k, x, z) => {
    const d = Math.hypot(x - q.x, z - q.z);
    if (d < q.r + 4) { C[k * 4 + 2] = 255; C[k * 4 + 1] = Math.min(C[k * 4 + 1], b8(smooth(q.r - 2, q.r + 4, d))); }
  });
  const { camp, lookout, dig, grotto, dock, shrine, falls } = SITES;
  paint(camp.x - 1.5, camp.z, 5.5, 5, 0);
  paint(dig.x, dig.z - 1.5, 9.5, 9, 0, 1, 3);
  paint(grotto.x, grotto.z - 1, 8, 8, 0, 1, 2);
  cells(grotto.x - 12, grotto.z - 12, grotto.x + 12, grotto.z + 12, (k, x, z) => { const v = smooth(11, 6, Math.hypot(x - grotto.x, z - grotto.z)); C[k * 4 + 1] = Math.min(C[k * 4 + 1], b8(1 - v)); C[k * 4 + 2] = Math.max(C[k * 4 + 2], b8(v)); });
  paint(dock.x + 2, dock.z + 1, 4.5, 4, 1, 1, 2);
  paint(lookout.x, lookout.z + 1, 4.6, 4.6, 0, 0.8);
  paint(falls.x, falls.z, 3.4, 3.4, 0, 0.8);
  stroke([[shrine.x, shrine.z], [AT.shrine[0] - 1.5, AT.shrine[1] - 1]], 1.2);
  paint(AT.shrine[0], AT.shrine[1], 3, 3, 0, 0.9);

  return true;
}
