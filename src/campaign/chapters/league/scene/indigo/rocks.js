import { lerp, smooth } from '../../../../../core.js';
import { RockGeo, lin } from '../../../../../hd/world/regions/pewter/rock.js';
import { rockMat } from '../../../../../hd/world/regions/pewter/rockmat.js';
import { lantern } from '../../../../../hd/town/parts.js';
import { CFX, P, HP, QK, c, mul, chamferRect, stone, gold, glaze, finial, brazier, crest, banner, INDIGO, LAND, rise } from './kit.js';

// Rock of the plateau: the cliffs under the rim, the crags behind the League and the mouth of Victory Road.

const ROCK = [0xa8a2a8, 0xb0a8a4, 0x9e9aa8];
let mat;
/** The Pewter rock material with green turf. */
function greenRock() {
  if (mat) return mat;
  const base = rockMat(); mat = base.clone();
  mat.userData = base.userData;
  mat.customProgramCacheKey = () => 'hd|indigo-rock';
  mat.onBeforeCompile = (s, r) => { base.onBeforeCompile(s, r); s.fragmentShader = s.fragmentShader.replace(/float gold = [^;]+;/, 'float gold = .12;'); };
  return mat;
}
const rockMesh = (R, o) => { const m = R.mesh(o); m.material = greenRock(); return m; };

export function buildCliffs(S) {
  const R = new RockGeo(71, { big: 0.6 }), col = () => ROCK[Math.floor(R.R() * 3)];
  // buttresses under the rim
  const rim = S.rim || [], step = QK < 0.6 ? 7 : 5;
  for (let i = 0; i < rim.length; i += step) {
    const [x, z] = rim[i];
    const gx = LAND.table(x + 1, z) - LAND.table(x - 1, z), gz = LAND.table(x, z + 1) - LAND.table(x, z - 1), l = Math.hypot(gx, gz) || 1;
    const r = R.rnd(3, 5), px = x + (gx / l) * r * 0.75, pz = z + (gz / l) * r * 0.75;
    if (LAND.land(px + (gx / l) * 6, pz + (gz / l) * 6) < 0) continue;
    const top = rise(z) - R.rnd(1.5, 5);
    R.crag(px, -34, pz, r, top + 34, { col: col(), beds: 3, taper: 0.75, lod: 1, turf: 0.5, g: -30, aoH: 20, lean: [(-gx / l) * 1.5, (-gz / l) * 1.5] });
  }
  // wooded foothills stepping up behind the League
  const L = INDIGO.league, back = L.z - L.d / 2;
  const crags = [[-44, -14, 8, 12], [45, -16, 8, 14], [-30, -26, 10, 20], [31, -28, 10, 22], [-10, -32, 11, 22], [12, -36, 11, 26], [-58, -30, 10, 18], [60, -32, 10, 16]];
  crags.forEach(([x, dz, r, h], i) => {
    const z = back + dz, y = rise(z);
    const top = R.crag(L.x + x, y - 30, z, r, h + 30, { col: col(), beds: 3, taper: 0.7, sx: 1.4, turf: 0.9, g: y - 4, aoH: 14, crown: 0.3, tilt: 0.15, lean: [0, -r * 0.4], lod: i > 5 ? 1 : 0 });
    for (let k = 0; k < 3; k++) S.add(k === 2 ? 'tree' : 'pine', top[0] + R.rnd(-0.4, 0.4) * r, top[2] + R.rnd(-0.2, 0.25) * r, 1.0 + R.R() * 0.7, { y: top[1] - 2.4 });
  });
  S.solids.add(rockMesh(R, { cast: false, name: 'indigo-cliffs' }));
}

/** The mouth of Victory Road: a carved portal set into a crag. */
export function buildGate(S) {
  const g = S.gate, ry = g.yaw, ca = Math.cos(ry), sa = Math.sin(ry);
  // keep the mouth behind the default camera of an arriving player
  const back = 3.2, ox = g.x - sa * back, oz = g.z - ca * back, y0 = S.h(g.x, g.z);
  const W = (a, b) => [ox + a * ca + b * sa, oz - a * sa + b * ca];
  const R = new RockGeo(23, { big: 0.3 }); R.frame(ox, y0, oz, ry);
  const HW = 3.4, HH = 5.8, col = () => ROCK[Math.floor(R.R() * 3)];

  // tunnel
  const ring = (u) => { return u < 0.2 ? [-HW, lerp(-0.5, HH - HW, u / 0.2)] : u > 0.8 ? [HW, lerp(HH - HW, -0.5, (u - 0.8) / 0.2)] : [-Math.cos(((u - 0.2) / 0.6) * Math.PI) * HW, HH - HW + Math.sin(((u - 0.2) / 0.6) * Math.PI) * HW]; };
  const inner = lin(0x8a8494);
  R.surface(24, 10, (u, v) => { const [x, y] = ring(u), k = 0.03 + 0.97 * Math.pow(1 - v, 2); return [x * 1.02, y, lerp(-0.5, -12, v), 0.2 + 0.8 * (1 - v), 0, inner.map((q) => q * k), -smooth(0, 0.7, v)]; }, ROCK[0], (p) => [-p[0], 2 - p[1], 0.2]);
  R.surface(4, 4, (u, v) => [(u - 0.5) * 9, -4 + v * 12, -12, 0, 0, [0.01, 0.01, 0.015], -1], ROCK[0], () => [0, 0, 1]);

  // the crag around it
  const C = (x, y, z, r, h, o = {}) => R.crag(x, y, z, r, h, { col: col(), turf: 0.6, g: 0, aoH: 6, crown: 0.4, ...o });
  const tops = [];
  for (const s of [-1, 1]) {
    C(s * 9.5, -20, -4, 4.2, 31 + s, { beds: 3, taper: 0.8, lean: [s * 0.5, -1] });
    tops.push(C(s * 15, -24, -6, 5, 39 - s * 2, { beds: 3, taper: 0.75, lean: [s, -1.5] }));
    C(s * 20, -28, -11, 5.5, 38, { beds: 3, taper: 0.7 });
    C(s * 8, -20, -13, 6, 36, { beds: 2 });
    C(s * 12.5, -6, 0.5, 2.6, 10 + s, { beds: 2, taper: 0.8 });
    R.chunk(s * 10.5, 0.8, 2.6, 1.8, 1.4, 1.5, { col: col(), turf: 0.5, g: 0 });
    R.chunk(s * 14.5, 0.6, 3.5, 1.4, 1.1, 1.2, { col: col(), turf: 0.5, g: 0 });
  }
  tops.push(C(0, 7.5, -9, 7, 10, { sx: 1.3, beds: 2, taper: 0.75, g: 7, sink: 1, turf: 0.7, lean: [0, -2] }));
  C(3, -24, -20, 9, 48, { beds: 3, taper: 0.6, crown: 0.5, lean: [1, -3] });
  C(-8, -24, -18, 7, 42, { beds: 3, taper: 0.65 });
  R.block(0, 8.2, -3.6, 7, 2.2, 3, { col: ROCK[1], turf: 0.6, ay: 0, g: 5, tilt: 0.1 });
  S.solids.add(rockMesh(R, { name: 'indigo-cave' }));
  tops.forEach(([a, y, b], i) => { const [x, z] = W(a, b + 1); S.add('pine', x, z, 0.9 + i * 0.1, { y: y0 + y - 1.2 }); });

  for (let b = 0; b > -14; b -= 3) S.mow(...W(0, b), 6);
  // collision around the mouth
  const [bx, bz] = W(0, -7); S.A.rect(bx, bz, 24, 6.5, ry, 14);
  for (const s of [-1, 1]) { const [x, z] = W(s * 14, 0.5); S.A.rect(x, z, 9.5, 2.5, ry, 12); }

  S.put(ox, oz, ry, (K, Cc) => {
    // floor running into the dark, scored like a stair
    for (let i = 0; i < 16; i++) { K.mat(mul(P.stone, Math.max(0.04, 1 - i / 13)), 'stone'); K.box(0, 0.0, -0.35 - i * 0.7, HW * 2, 0.12, 0.62, { b: 0.03 }); }
    // carved facade
    const ow = 7.0, top = 9.0, sy = HH - HW;
    K.mat(P.ivory2, 'masonry'); K.us *= 0.6;
    for (const s of [-1, 1]) {
      const pts = [[s * ow, -1], [s * HW, -1]];
      for (let i = 0; i <= 10; i++) { const a = (i / 10) * HP; pts.push([s * Math.cos(a) * HW, sy + Math.sin(a) * HW]); }
      pts.push([0, top], [s * ow, top]);
      K.extrude(pts, -2.5, 0, { b: 0, ks: 0.7 });
    }
    for (let k = 0; k < 2; k++) {
      const rr = HW + 0.25 + k * 0.55, path = [[rr, 0, 0.1 + k * 0.15]];
      for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; path.push([Math.cos(a) * rr, sy + Math.sin(a) * rr, 0.1 + k * 0.15]); }
      path.push([-rr, 0, 0.1 + k * 0.15]);
      if (k) stone(K); else gold(K);
      K.sweep(path, chamferRect(k ? 0.6 : 0.4, 0.5, 0.08), { up: [0, 0, 1] });
    }
    gold(K); K.extrude([[-0.4, HH - 0.1], [0.4, HH - 0.1], [0.65, HH + 1.3], [-0.65, HH + 1.3]], 0, 0.7, { b: 0.06 });
    for (const s of [-1, 1]) {
      stone(K, P.stone); K.box(s * 6.3, 0.5, 0.5, 2.0, 2.0, 1.8, { b: 0.1, ao: 0.3 });
      stone(K); K.box(s * 6.3, 5.2, 0.4, 1.5, 7.6, 1.2, { b: 0.08 });
      K.push(s * 6.3, 0, 1.0); banner(Cc, 0, 8.4, 0.2, 1.2, 4.8, P.indigo, { amp: 0.08, reach: 0.2 }); K.pop();
      gold(K); K.rod([s * 2.2, 5.2, -0.8], [s * 2.2, 4.5, -0.8], 0.03, 0.03, 4); lantern(K, s * 2.2, 4.1, -0.8, 1.8, P.goldDeep);
      Cc.glow(s * 2.2, 4.1, -0.6, 1.6, [0.25, 0.14, 0.05]);
    }
    c.sign(Cc, 'VICTORY ROAD', 0, 7.95, 0, 8.4, 1.3, { bg: '#2a2470', fg: '#ffd870', edge: '#e0aa40', style: 'serif', track: 0.12, size: 0.8, frame: P.gold, f: 0.1, r: 0.04 }, 128);
    stone(K); K.box(0, top + 0.3, -1, ow * 2 + 1.2, 0.6, 4.2, { b: 0.1 });
    gold(K); K.box(0, top - 0.05, -1, ow * 2 + 0.8, 0.16, 3.9, { b: 0.03 });
    stone(K, P.ivory2); K.extrude([[-5, top + 0.6], [5, top + 0.6], [0, top + 3.6]], -1.5, 0.6, { b: 0.08 });
    glaze(K, P.indigoDeep); K.extrude([[-3.8, top + 0.95], [3.8, top + 0.95], [0, top + 3.1]], 0.6, 0.65, { b: 0, back: false });
    K.push(0, top + 1.75, 0.7); crest(K, 0.6); K.pop();
    for (const s of [-1, 1]) finial(K, s * 6.6, top + 0.6, 0.4, 1.8);
    // lamps receding into the dark
    for (let i = 1; i < 4; i++) for (const s of [-1, 1]) { K.mat(mul(0xffa850, 1 - i * 0.2), 'plain', CFX.lamp); K.ball(s * (HW - 0.3), 3.4, -i * 3, 0.15, 0.22, 0.15, 6, 4); }
  }, y0);
  for (const s of [-1, 1]) { const [x, z] = W(s * 7.6, 4.2); S.put(x, z, 0, (K, Cc) => brazier(Cc, 1.0)); S.circ(x, z, 0.85); }
}
