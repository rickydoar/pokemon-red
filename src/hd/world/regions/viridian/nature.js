import { rng, fbm, noise, smooth, clamp, lerp } from '../../../../core.js';
import { TAU, QK, hasKind } from './util.js';

// Woods, undergrowth, wildflowers and the planting around the lakes and the waterfall.

// Coarse cache of the expensive geography queries.
function survey(V) {
  const { G, F, box } = V, S = 2, [x0, z0, x1, z1] = box, nx = Math.ceil((x1 - x0) / S) + 1, nz = Math.ceil((z1 - z0) / S) + 1;
  const E = new Float32Array(nx * nz), W = new Float32Array(nx * nz), O = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * S, z = z0 + j * S, k = j * nx + i;
    E[k] = G.edgeDist(x, z); W[k] = G.waterDist(x, z); O[k] = V.owns(x, z) ? 1 : 0;
  }
  const at = (A, x, z) => {
    const fx = clamp((x - x0) / S, 0, nx - 1.001), fz = clamp((z - z0) / S, 0, nz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    return lerp(lerp(A[k], A[k + 1], u), lerp(A[k + nx], A[k + nx + 1], u), v);
  };
  return {
    e: (x, z) => at(E, x, z), w: (x, z) => at(W, x, z),
    own: (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && O[Math.round((z - z0) / S) * nx + Math.round((x - x0) / S)] === 1 && !(z > 51 && Math.abs(x) < 101),
    slope: (x, z) => Math.hypot(F.height(x + 1, z) - F.height(x - 1, z), F.height(x, z + 1) - F.height(x, z - 1)) / 2,
  };
}

// True when (x,z) lies in the wedge between a viewer and a landmark.
const inView = (x, z, vx, vz, tx, tz, w0, w1) => {
  const dx = tx - vx, dz = tz - vz, l = Math.hypot(dx, dz), t = ((x - vx) * dx + (z - vz) * dz) / (l * l);
  if (t < 0 || t > 1) return false;
  return Math.abs((x - vx) * dz - (z - vz) * dx) / l < lerp(w0, w1, t);
};

export function buildNature(V) {
  const { G, F, fol } = V, S = survey(V), R = rng(4242), D = rng(808);
  const f = G.FALLS.league, gate = G.LEAGUE_GATE;
  const lakes = G.LAKES.filter(([x, z]) => x > V.box[0] && x < V.box[2] && z > V.box[1] && z < V.box[3]);
  const east = lakes.find(([x]) => x > 0) || [38, -34, 15, 11];
  const west = lakes.filter(([x]) => x < 0).sort((a, b) => b[0] - a[0])[0] || [-50, -14, 12, 8];
  const dens = clamp(QK, 0.5, 1.3);
  const add = (k, x, z, s, o) => V.add(k, x, z, s, { r: R() * TAU, ...o });

  const vista = (x, z) =>
    inView(x, z, -62, 14, f.x, f.z + 4, 16, 11) || inView(x, z, -80, 10, f.x, f.z + 6, 10, 9) ||
    inView(x, z, -50, 12, west[0], west[1], 13, 12) || inView(x, z, 6, -34, east[0], east[1], 10, 16) ||
    inView(x, z, -78, 11, gate.x - 4, gate.z, 13, 26) || (z > 40 && inView(x, z, 0, 30, 40, 62, 6, 10));

  const feeder = (x, z, m = 0) => { const ox = x - f.x, oz = z - f.z, a = ox * f.dx + oz * f.dz, c = Math.abs(-ox * f.dz + oz * f.dx); return a < 4 && a > -44 && c < f.width * 0.8 + m; };
  const fp = (a, c) => [f.x + f.dx * a - f.dz * c, f.z + f.dz * a + f.dx * c];

  // ---------------- hero trees ----------------
  const hero = (kind, x, z, s, r, o) => {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, d = i * 0.8, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d;
      if (S.own(X, Z) && V.free(X, Z, r * 0.6) && S.w(X, Z) > 3 && S.slope(X, Z) < 0.6) { add(kind, X, Z, s, { space: r, ...o }); return true; }
    }
    return false;
  };
  hero('great', 56, 22, 0.95, 10); // the old tree that watches over the city
  const big = hasKind('ancient') ? 'ancient' : 'tree';
  hero(big, 97, -52, hasKind('ancient') ? 0.9 : 1.9, 7); // behind Bluebell Hollow
  hero(big, -66, 44, hasKind('ancient') ? 0.85 : 1.8, 7);
  hero('tree', -86, -14, 1.5, 4, { variant: 1 });
  hero('tree', 52, -16, 1.5, 4, { variant: 1 });

  // a few solid boulders and lone trees inside the outer band of the routes (placed first so colliders ignore quality)
  for (const [k, x, z, s] of [['boulder', -38, 23, 0.8], ['tree', -44, 25.5, 0.95], ['birch', -71, 25.5, 1], ['boulder', -94, 19.5, 0.75], ['tree', -11, 50.5, 0.85]]) {
    const m = k === 'boulder' ? 1.4 * s : 0.8;
    if (!V.ok(x, z, m) || G.pathDist(x, z) < 5) continue;
    add(k, x, z, s, { solid: k === 'boulder' ? 1.3 * s : 0.5, space: 2 });
  }

  // ---------------- waterfall ----------------
  {
    // find the lip and foot of the escarpment across from the falls
    const scan = (c) => {
      let lip = null, foot = null, prev = null;
      for (let a = -26; a <= 8; a += 0.5) {
        const [x, z] = fp(a, c), h = F.height(x, z);
        if (prev !== null && prev - h > 0.35 && !lip) lip = { a: a - 1, h: prev };
        if (lip && prev - h < 0.25 && prev - h > -0.25 && lip.h - h > 3) { foot = { a, h }; break; }
        prev = h;
      }
      return lip && foot ? { lip, foot } : null;
    };
    for (const sd of [-1, 1]) {
      for (let c = f.width * 0.5 + 2.2; c < f.span + 6; c += 1.6 + R() * 1.4) {
        const q = scan(sd * c); if (!q) continue;
        const drop = q.lip.h - q.foot.h, [bx, bz] = fp(q.foot.a, sd * c);
        const near = c < 16;
        // boulders and crags at the foot
        if (R() < (near ? 0.8 : 0.45)) {
          const [x, z] = fp(q.foot.a + R() * 1.2, sd * c);
          add('boulder', x, z, 0.7 + R() * 0.8 + (near ? 0.3 : 0), { y: Math.max(F.height(x, z), G.WATER_Y - 1) - 0.4, space: 1.5 });
        }
        if (hasKind('cliff') && c > 9 && Math.floor(c / 2.3) % 4 === 0) {
          const [x, z] = fp(lerp(q.lip.a, q.foot.a, 0.7), sd * c);
          add('cliff', x, z, clamp(drop / 9, 0.8, 1.3), { y: q.foot.h - 1.0, r: Math.atan2(f.dx, f.dz) + (R() - 0.5) * 0.4 });
        }
        // greenery spilling over the lip, draped along the face
        const patchy = noise(c * 0.25 + sd * 7, 3.3);
        if (patchy > 0.3 && D() < 0.9 * dens) {
          const len = Math.min(drop * 0.75, 2.5 + patchy * 6 + D() * 2);
          fol.drape(Array.from({ length: 6 }, (_, i) => { const t = i / 5, [x, z] = fp(q.lip.a + 0.3 + (q.foot.a - q.lip.a) * (len / drop) * t + 0.5, sd * c); return [x, Math.max(F.height(x, z) + 0.3, q.lip.h + 0.1 - len * t), z]; }), f.dx, f.dz, 2.2 + D() * 1.8, D() < 0.5 ? 7 : 2);
        }
        if (D() < 0.75 * dens) { const [x, z] = fp(q.lip.a + 0.3, sd * c); fol.clump(x, q.lip.h - 0.3, z, 1.2 + D() * 0.9, { pal: D() < 0.5 ? 7 : 2, size: 1.1, sy: 0.6 }); }
        // ferns and bushes along the rim and the foot
        const [rx, rz] = fp(q.lip.a - 1 - R() * 2, sd * c);
        if (!feeder(rx, rz, 0.5)) add(R() < 0.5 ? 'bush' : 'fern', rx, rz, 1 + R() * 0.8);
        if (G.waterDist(bx, bz) > 0.5) for (let i = 0; i < 3; i++) { const [x, z] = fp(q.foot.a + 1 + R() * 3, sd * (c + R() * 2)); add(i ? 'fern' : 'bush', x, z, 1 + R() * 0.7); }
      }
      // framing trees on the rim
      for (const [a, c, k, s] of [[-7, 10, 'willow', 1.15], [-5, 17, 'tree', 1.3], [-12, 13, 'pine', 1.3], [-9, 23, 'birch', 1.2], [-16, 20, 'pine', 1.4]]) {
        const [x, z] = fp(a - Math.max(0, c - 10) * 0.5, sd * c);
        if (S.slope(x, z) < 0.7 && !feeder(x, z, 1)) add(k, x, z, s, { space: 2.5 });
      }
      // rocks in the plunge pool
      for (let i = 0; i < 4; i++) { const [x, z] = fp(3 + R() * 6, sd * (f.width * 0.6 + 1 + R() * 4)); add(i ? 'rock' : 'boulder', x, z, i ? 1.4 + R() : 1.1, { y: G.WATER_Y - 0.35 }); }
    }
  }

  // ---------------- lakes ----------------
  for (const [cx, cz, rx, rz] of lakes) {
    const per = TAU * (rx + rz) / 2, n = Math.round(per / 1.1);
    // which side faces the player
    const toward = cx > 0 ? Math.PI : Math.PI / 2;
    // willows ringing the flanks and far shore
    for (const o of [-1.3, 1.35, -2.0, 2.1, 2.8]) {
      for (let k = 0; k < 6; k++) {
        const a = toward + o + (k % 2 ? 0.12 : -0.12) * (k >> 1), off = 3.5 + (k >> 1), x = cx + Math.cos(a) * (rx + off), z = cz + Math.sin(a) * (rz + off);
        if (S.e(x, z) > 3 && V.free(x, z, 1.5) && G.waterDist(x, z) > 2 && S.slope(x, z) < 0.8 && !vista(x, z) && !feeder(x, z, 2)) { add('willow', x, z, 1.05 + R() * 0.3, { space: 2.5 }); break; }
      }
    }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 0.05, ca = Math.cos(a), sa = Math.sin(a);
      // march to the shoreline
      let d = 0.7; for (let k = 0; k < 30 && G.waterDist(cx + ca * rx * d, cz + sa * rz * d) < 0; k++) d += 0.04;
      const sx = cx + ca * rx * d, sz = cz + sa * rz * d;
      if (G.waterDist(sx, sz) < -0.2 || F.height(sx, sz) > 3) continue;
      const P = (o) => [sx + ca * o, sz + sa * o];
      const front = Math.cos(a - toward), clump = noise(sx * 0.18 + 5, sz * 0.18);
      const nearFall = Math.hypot(sx - f.x, sz - f.z) < f.width + 3;
      if (nearFall) continue;
      const r = R(), r2 = R();
      if (clump > (front > 0.6 ? 0.58 : 0.4) && r < 0.8 * Math.min(1, dens + 0.2)) { const [x, z] = P(-1.2 + r2 * 2); if (V.free(x, z, 0.3)) add('reeds', x, z, (front > 0.6 ? 0.7 : 1.0) + r2 * 0.7, { y: Math.max(F.height(x, z), G.WATER_Y - 0.3) }); }
      else if (r < 0.22) { const [x, z] = P(-0.4 + r2 * 1.6); if (V.free(x, z, 0.5)) add('rock', x, z, 0.5 + r2 * 0.9); }
      if (clump > 0.42 && r2 < 0.5 * dens) { const [x, z] = P(-2 - R() * 3); if (G.waterDist(x, z) < -1.2 && V.free(x, z, 0.5)) add('lily', x, z, 0.8 + R() * 0.7, { y: G.WATER_Y }); }
      if (hasKind('pebbles') && clump < 0.45 && r2 < 0.5) { const [x, z] = P(0.8 + R()); add('pebbles', x, z, 1 + R() * 0.6); }
      // bank planting
      const [bx, bz] = P(2.2 + R() * 3.5);
      if (V.free(bx, bz, 0.6) && S.e(bx, bz) > 0.5) {
        const q = R();
        if (q < 0.35) add('fern', bx, bz, 1 + R() * 0.8);
        else if (q < 0.6) add('flowers', bx, bz, 1.1 + R() * 0.5, { tint: cx > 0 ? [1, 3, 0][Math.floor(clump * 6) % 3] : [3, 4, 7][Math.floor(clump * 6) % 3] });
        else if (q < 0.85 && front < 0.5) add('bush', bx, bz, 0.9 + R() * 0.8, { space: 0.8 });
      }
      // trees framing the far shore
      if (front < 0.35 && i % 2 === 0) {
        const [tx, tz] = P(4 + R() * 4);
        if (V.free(tx, tz, 1.8) && S.e(tx, tz) > 3 && S.slope(tx, tz) < 0.8 && G.waterDist(tx, tz) > 2.5 && !vista(tx, tz)) {
          const q = R(); add(q < 0.5 ? 'willow' : q < 0.7 ? 'birch' : q < 0.8 ? 'blossom' : 'tree', tx, tz, 1 + R() * 0.4, { space: 2.6 });
        }
      }
    }
  }

  // rocky islets give the lakes a focal point from the road
  for (const [x, z, s] of [[east[0] + 5, east[1] - 3, 1.5], [west[0] + 3, west[1] - 2.5, 1.1]]) {
    add('boulder', x, z, s, { y: G.WATER_Y - 0.9 * s, variant: 1 });
    add('boulder', x + 1.8 * s, z + 0.8, s * 0.7, { y: G.WATER_Y - 0.7 * s, variant: 0 });
    add('rock', x - 1.9 * s, z + 1.0, 2.0, { y: G.WATER_Y - 0.5 });
    fol.clump(x - 0.2, G.WATER_Y + 1.25 * s, z, 0.9 * s, { pal: 7, size: 0.8, sy: 0.7 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; add(i % 2 ? 'lily' : 'reeds', x + Math.cos(a) * 2.6 * s, z + Math.sin(a) * 2.2 * s, 1.1, { y: G.WATER_Y - (i % 2 ? 0 : 0.2) }); }
  }

  // ---------------- woods ----------------
  const [x0, z0, x1, z1] = V.box;
  const step = 3.6;
  for (let gz = z0; gz < z1; gz += step) for (let gx = x0; gx < x1; gx += step) {
    const x = gx + R() * step, z = gz + R() * step, r = R(), r2 = R(), r3 = R();
    if (!S.own(x, z)) continue;
    const e = S.e(x, z); if (e < 3.5) continue;
    const w = S.w(x, z); if (w < 4 || feeder(x, z, 3)) continue;
    const seam = smooth(22, 48, z) * smooth(110, 90, Math.abs(x)); // 1 near the Pallet slice
    const town = smooth(60, 36, Math.hypot(x, z - 15));
    const north = smooth(-15, -50, z);
    const nz = fbm(x * 0.05, z * 0.05);
    const thresh = lerp(0.34 - north * 0.14 - town * 0.06, 0.36, seam);
    if (nz < thresh) continue;
    if (e > 45 && r3 > lerp(0.8, 0.45, smooth(45, 90, e)) * Math.min(1, dens + 0.2)) continue;
    if (e <= 45 && dens < 1 && r3 > 0.55 + dens * 0.45) continue;
    if (vista(x, z)) continue;
    if (Math.hypot(x - gate.x, z - gate.z) < 22) continue;
    if (F.mask('rock', x, z) > 0.25 || S.slope(x, z) > 0.75) continue;
    const far = e > 40, sp = far ? 3.2 : 2.3;
    if (!V.free(x, z, sp)) continue;
    const h = F.height(x, z);
    // mix: evergreens ring the city and thicken toward the forest; the seam matches Route 1
    const pine = lerp(0.3 + town * 0.2 + north * 0.1 + (h > 12 ? 0.2 : 0), h > 12 ? 0.45 : 0.1, seam);
    const bloom = lerp(0.03 + town * 0.04, 0.12, seam);
    let kind = 'tree', s = 0.9 + r2 * 0.6 + (far ? 0.3 : 0), o = { space: sp };
    if (r < pine) kind = 'pine';
    else if (r < pine + bloom) kind = 'blossom';
    else if (seam < 0.5 && r > 0.86) kind = 'birch';
    else if (north > 0.4 && e > 8 && r > 0.7 && hasKind('canopy')) { kind = 'canopy'; s = 0.8 + r2 * 0.3; o.space = 4; }
    else if (town > 0.5 && r2 < 0.5) o.variant = 2;
    if (e < 6) s *= 0.9;
    add(kind, x, z, s, o);
  }

  // ---------------- undergrowth ----------------
  const nU = Math.round(7000 * dens);
  for (let i = 0; i < nU; i++) {
    const x = -115 + D() * 165, z = -60 + D() * 112, r = D(), r2 = D();
    if (!S.own(x, z)) continue;
    const e = S.e(x, z); if (e > 16) continue;
    const w = S.w(x, z); if (w < 2.5) continue;
    if (Math.hypot(x - gate.x, z - gate.z) < 16 || feeder(x, z, 1)) continue;
    const inTown = Math.hypot(x, z - 15) < 33;
    if (e > 0.3) {
      if (V.spurDist(x, z) < 1.5) continue;
      if (F.mask('rock', x, z) > 0.3 || !V.free(x, z, 1)) continue;
      const open = vista(x, z), cl = fbm(x * 0.1 + 7, z * 0.1, 2);
      if (e > 7 && r2 < 0.6) continue;
      if (r < (open ? (x > 0 && Math.abs(z - east[1]) < 7 ? 0 : 0.12) : 0.4)) add('bush', x, z, (open ? 0.6 : 0.85) + r2 * 0.7, { space: 1 });
      else if (r < 0.5 && !open) add('rock', x, z, 0.7 + r2 * 0.9, { space: 0.8 });
      else if (r < 0.72) add('fern', x, z, 0.9 + r2 * 0.7, { space: 0.6 });
      else if (r < 0.76 && !open && e > 2) add(hasKind('log') && r2 < 0.5 ? 'log' : hasKind('stump') ? 'stump' : 'boulder', x, z, hasKind('log') ? 0.8 + r2 * 0.4 : 0.6 + r2 * 0.4, { space: 2 });
      else if (r < 0.82 && z < -15 && hasKind('mushroom')) add('mushroom', x, z, 1.2 + r2 * 0.8, { glow: false, space: 0.4 });
      else if (cl > 0.5) add('flowers', x, z, 0.9 + r2 * 0.6, { tint: Math.floor(fbm(x * 0.05, z * 0.05 + 9) * 10), space: 0.5 });
    } else if (e < -1) {
      // inside the corridors: only soft, walk-through planting
      if (F.mask('grass', x, z) < 0.8 || V.nearGrass(x, z, 1.5) || V.nearSpot(x, z, 2.2) || !V.free(x, z, 0.5)) continue;
      if (G.pathDist(x, z) < 1.2 || G.buildingDist(x, z) < 1.5 || V.spurDist(x, z) < 0.8) continue;
      const cl = fbm(x * 0.12 + 40, z * 0.12);
      if (cl > (inTown ? 0.56 : 0.53)) add('flowers', x, z, 0.8 + r2 * 0.6, { tint: Math.floor(fbm(x * 0.05, z * 0.05 + 9) * 10), space: 0.5 });
      else if (e > -3 && !inTown && r < 0.3) add('fern', x, z, 0.8 + r2 * 0.5, { space: 0.6 });
    }
  }

  // seam with the Pallet slice: echo its meadow planting on both sides of the border
  for (let i = 0; i < 160 * dens; i++) {
    const x = -60 + D() * 120, z = 40 + D() * 11.5;
    if (!S.own(x, z) || V.nearSpot(x, z, 2.5)) continue;
    if (G.pathDist(x, z) < 2 || !V.free(x, z, 0.8) || V.spurDist(x, z) < 1) continue;
    const e = S.e(x, z), r = D();
    if (e > 1 && e < 8) add(r < 0.6 ? 'bush' : r < 0.8 ? 'rock' : 'fern', x, z, 0.8 + D() * 0.7, { space: 1 });
    else if (e < 0 && r < 0.5) add('flowers', x, z, 0.9 + D() * 0.5, { tint: Math.floor(fbm(x * 0.05, z * 0.05 + 9) * 10), space: 0.5 });
  }
}
