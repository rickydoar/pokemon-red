import { noise, fbm } from '../../../../../core.js';
import { RockGeo } from '../../../../../hd/world/regions/pewter/rock.js';
import { lantern } from '../../../../../hd/town/parts.js';
import { barrel, crate } from '../../../../../hd/town/props.js';
import { gateway } from '../../../../build/props.js';
import { M, C, HP, PI, LOW, mul, lit, lerp, smooth, pane, shift, eaveRoof, paperLamp, disc, curve, sag, archPts, chamferRect, stateOf, within, glowAt, poolAt } from './kit.js';

// Gates out of town. Each is built in a frame 1.5 m behind its portal, +Z facing into town.
// The arrival camera sits just in front of that frame, so solid masses stay behind z = 0.

const ROCK = 0xa8a0b0, ROCK2 = 0x9c96a8, ROCK3 = 0xb0a4ac;

// ---------------- Rock Tunnel ----------------
function cave(S, K, Cc) {
  const o = K.world(0, 0, 0), e = K.M.elements, ry = Math.atan2(e[8], e[10]);
  const G = new RockGeo(1919); G.frame(o.x, o.y, o.z, ry);
  const HW = 3.3, HH = 5.6, LIP = -0.6, BACK = -9;
  const rim = (u) => {
    if (u < 0.15) return [-HW - 0.1, lerp(-0.8, 2, u / 0.15)];
    if (u > 0.85) return [HW + 0.1, lerp(2, -0.8, (u - 0.85) / 0.15)];
    const t = (u - 0.15) / 0.7, a = t * PI, x = -Math.cos(a), y = Math.max(0, Math.sin(a)), w = 1 + 0.05 * Math.sin(t * 13 + 2);
    return [Math.sign(x) * Math.abs(x) ** 0.8 * HW * w - 0.25 * y, 2 + y ** 0.85 * (HH - 2) * w];
  };
  const nu = LOW ? 20 : 32;
  // the passage falls away into darkness
  K.mat([0.13, 0.1, 0.15], 'plain', M.dark);
  K.grid(nu, 10, (u, v) => {
    const [x, y] = rim(u), k = lerp(1.05, 0.8, v), n = (noise(u * 9, v * 5) - 0.5) * (1 - v);
    return [x * k * (1 + n * 0.15), y * lerp(1.03, 0.8, v) + n * 0.5, lerp(LIP, BACK, v), 0.03 + 0.97 * (1 - v) ** 3 * (0.8 + 0.4 * noise(u * 20, v * 6))];
  }, { n: (p) => [-p[0], 1.5 - p[1], 0.3] });
  // shell from the lip back into the hillside
  G.surface(nu, 8, (u, v) => {
    const [x, y] = rim(u); let dx = x, dy = y - 0.5; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const sp = 1.2 + v * 10, px = x + dx * sp * 1.2, py = Math.max(-1, y + Math.max(dy, -0.1) * sp);
    return [px, py, LIP - 0.8 - v * 9 + (fbm(px * 0.2, py * 0.2, 2) - 0.5) * 3 * v, lerp(0.5, 0.85, v), 0];
  }, ROCK2, (p) => [p[0] * 0.05, 0.2, 1]);
  // heavy brow
  G.surface(LOW ? 26 : 44, LOW ? 6 : 10, (u, v) => {
    const [x, y] = rim(u); let dx = x, dy = y - 1.2; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const n = fbm(u * 7 + 1, 2.3, 3) - 0.5, n2 = noise(u * 19, v * 3) - 0.5, crown = smooth(0.25, 0.5, u) * smooth(0.8, 0.55, u), foot = smooth(0.25, 0.05, u) + smooth(0.75, 0.95, u);
    const thick = 2.2 + crown * 1.4 + foot + n * 2, out = 1.0 + crown * 0.9 + foot * 0.6 + n * 1.2;
    const a = v * PI * 1.05 - 0.25, rad = thick * (0.5 - 0.5 * Math.cos(a)) - 0.15 + n2 * 0.35 + smooth(0.75, 1, v) * 1.5;
    const z = LIP - 1.0 + Math.max(Math.sin(a), -0.2) * (out + 0.5) - smooth(0.8, 1, v) * 3 + n2 * 0.3;
    return [x + dx * rad, y + dy * rad, z, lerp(0.35, 1, smooth(0.05, 0.4, v)) * lerp(0.6, 1, smooth(0, 3, y)), 0.4 * smooth(0.5, 0.75, v)];
  }, ROCK, (p, u, v) => { const [x, y] = rim(u), a = v * PI * 1.05 - 0.25, l = Math.hypot(x, y - 1.2) || 1; return [(-x / l) * Math.cos(a), (-(y - 1.2) / l) * Math.cos(a), Math.sin(a)]; });

  const crag = (x, y, z, r, h, q = {}) => G.crag(x, y, z, r, h, { col: [ROCK, ROCK2, ROCK3][Math.floor(G.R() * 3)], turf: 0.45, g: y, aoH: 5, crown: 0.4, ...q });
  S.cragTops = [];
  for (const s of [-1, 1]) {
    crag(s * 7.6, -0.5, -2.6, 3.0, 9 + s, { beds: 2, taper: 0.8, lean: [s * 0.4, -0.8] });
    S.cragTops.push(crag(s * 11.5, -0.5, -2.5, 3.6, 13 + s * 1.5, { beds: 3, lean: [s * 0.6, -1.2] }));
    crag(s * 16, -0.5, -1.5, 4, 17 - s, { beds: 3, lean: [s, -1.5] });
    crag(s * 21, -0.5, -1, 4.2, s < 0 ? 10 : 14, { beds: 3, lean: [s, -1.5] });
    if (s > 0) crag(s * 26, -0.5, 1, 4, 10, { beds: 2 });
    crag(s * 9.5, -0.5, -8, 4, 14, { beds: 2 });
    crag(s * 8, 8, -13, 5.5, 14 + s * 2, { beds: 2, lean: [s, -3], taper: 0.65, crown: 0.5 });
    crag(s * 15, 6, -10, 5.5, 15, { beds: 2, lean: [s, -3], taper: 0.7 });
    for (const [x, z, r] of [[5.4, 1.2, 1.0], [6.8, 2.2, 0.6], [9.5, 1.6, 1.5], [13.5, 2.4, 1.6], [18.5, 3.6, 1.8]]) G.chunk(s * x, r * 0.4, z + (s > 0 ? 0.4 : 0), r * 1.25, r, r, { col: ROCK2, turf: 0.4, g: 0 });
  }
  S.cragTops.push(crag(-1, 6.8, -7.5, 5.2, 8, { sx: 1.3, ry: 0.2, taper: 0.8, beds: 2, lean: [0, -2], sink: 0.5, turf: 0.6 }));
  crag(3.5, 6.5, -8.5, 4.5, 11, { beds: 2, lean: [0.5, -2], sink: 0.5 });
  crag(0, 0, -21, 8, 20, { beds: 2, taper: 0.7 });
  S.cragTops = S.cragTops.map((p) => K.world(...p));
  S.culled.add(G.mesh({ name: 'lav-cliff' }));

  // darkness at the end of the passage, floor and timbers
  K.mat(0x050408, 'plain', M.dark); K.face([[-4, -1, BACK + 0.3], [4, -1, BACK + 0.3], [4, 6, BACK + 0.3], [-4, 6, BACK + 0.3]], [0, 0, 1]);
  K.mat([0.16, 0.12, 0.14], 'plain', M.dark);
  K.grid(8, 10, (u, v) => { const ed = Math.abs(u - 0.5) * 2; return [(u - 0.5) * 8, lerp(-0.1, 0.05, smooth(0, 0.15, v)), lerp(LIP + 2 - ed * ed * 2, BACK, v), 0.04 + 0.96 * (1 - v) ** 3]; }, { su: 8, sv: 10, n: () => [0, 1, 0] });
  for (const [z, k, sh] of [[LIP - 0.5, 1, 1], [LIP - 3.6, 0.93, 0.05]]) {
    K.mat(mul(0x7a5a4c, sh), 'wood');
    for (const s of [-1, 1]) { K.beam([s * 2.8 * k, -0.3, z], [s * 2.6 * k, 4.0 * k, z], 0.4, 0.4, { b: 0.05 }); K.beam([s * 2.65 * k, 3.1 * k, z], [s * 1.8 * k, 4.0 * k, z], 0.25, 0.25); }
    K.box(0, 4.1 * k, z, 6.6 * k, 0.45, 0.5, { b: 0.06 });
  }
  for (const s of [-1, 1]) {
    K.mat(C.iron); K.box(s * 1.6, 3.8, LIP - 0.2, 0.03, 0.3, 0.03, { b: 0 });
    lantern(K, s * 1.6, 3.4, LIP - 0.2, 1.4);
    glowAt(S, K, s * 1.6, 3.4, LIP, 1.4);
  }
  poolAt(S, K, 0, 1.5, 4.5);
  K.mat(C.woodDark, 'wood'); K.box(0, 4.15, LIP - 0.2, 2.5, 0.62, 0.12, { b: 0.04 });
  Cc.label('ROCK TUNNEL', 0, 4.15, LIP - 0.13, 2.36, 0.52, { bg: '#3e3040', fg: '#f0e0c8', edge: '#b8a0c8' });

  Cc.rect(0, -5.6, 12, 4.4, 0, 12);
  for (const s of [-1, 1]) Cc.rect(s * 8.5, 0, 4.5, 2.2, 0, 10);
  Cc.mow(0, -4, 5, 7);
}

// ---------------- Saffron checkpoint ----------------
function checkpoint(S, K, Cc) {
  const wall = 0xe6dccb, gold = 0xd8a848, navy = 0x3c4468, roof = 0xc08a3a, hw = 3.6, D = 7, H = 4.6, z0 = -0.4, zc = z0 - D / 2;
  for (const s of [-1, 1]) {
    const cx = s * (hw + 2.6);
    K.mat(0x9a94a0, 'masonry'); K.box(cx, 0.1, zc, 5.4, 1.4, D + 0.2, { b: 0.05, ao: 0.2 });
    K.mat(wall, 'plaster'); K.box(cx, H / 2 + 0.4, zc, 5.2, H - 0.8, D, { b: 0.05, ao: 0.15 });
    K.mat(navy, 'plain', M.enamel); K.box(cx, 1.0, zc, 5.3, 0.4, D + 0.1, { b: 0.03 }); K.box(cx, H - 0.3, zc, 5.35, 0.5, D + 0.15, { b: 0.03 });
    K.mat(gold, 'plain', M.gloss); K.box(cx, H - 0.62, zc, 5.4, 0.1, D + 0.2, { b: 0 });
    // front windows
    for (const o of [-1.2, 1.2]) {
      K.push(cx + o, 0, z0);
      pane(K, shift(archPts(1.4, 2.0, 0.4, 6), 0, 1.6), 0.03, [1.2, 0.8, 0.45]);
      K.mat(navy, 'plain', M.enamel); K.box(0, 2.6, 0.06, 0.08, 2.0, 0.06, { b: 0 }); K.box(0, 2.7, 0.06, 1.4, 0.08, 0.06, { b: 0 });
      for (const q of [-1, 1]) K.box(q * 0.76, 2.45, 0.06, 0.14, 1.8, 0.14, { b: 0 });
      K.box(0, 1.52, 0.12, 1.8, 0.16, 0.3, { b: 0.03 });
      K.pop();
    }
    // guard window inside the passage
    K.push(s * hw, 0, zc, -s * HP);
    pane(K, [[-2, 1.4], [2, 1.4], [2, 3.0], [-2, 3.0]], 0.03, [1.1, 0.85, 0.6]);
    K.mat(navy, 'plain', M.enamel); for (const x of [-2, -0.7, 0.7, 2]) K.box(x, 2.2, 0.06, 0.1, 1.7, 0.08, { b: 0 });
    K.box(0, 3.05, 0.06, 4.2, 0.14, 0.1, { b: 0 });
    K.mat(C.woodLight, 'wood'); K.box(0, 1.35, 0.25, 4.4, 0.12, 0.5, { b: 0.03 });
    K.pop();
    // pilasters
    for (const o of [-2.6, 2.6]) { K.mat(0xf4eee4, 'plaster'); K.box(cx + o, H / 2, z0 + 0.05, 0.5, H, 0.5, { b: 0.05, ao: 0.15 }); }
    // perimeter wall running off into the trees
    K.mat(0xa8a0a8, 'masonry'); K.box(s * (hw + 5.2 + 7), 1.0, zc, 14, 4.4, 0.8, { b: 0, ao: 0.3 });
    K.mat(navy, 'plain', M.enamel); K.box(s * (hw + 5.2 + 7), 3.3, zc, 14.2, 0.25, 1.1, { b: 0.04 });
    for (let k = 1; k <= 3; k++) { K.mat(wall, 'plaster'); K.box(s * (hw + 5.2 + k * 4.5), 1.3, zc, 1.1, 5, 1.1, { b: 0.05 }); K.mat(gold, 'plain', M.gloss); K.ball(s * (hw + 5.2 + k * 4.5), 4.05, zc, 0.3, 0.3, 0.3, 8, 6); }
    // lamp posts and bollards
    K.mat(navy, 'plain', M.gloss); K.cyl(s * (hw + 0.6), -0.2, 2.2, 0.12, 0.08, 3.6, 8);
    K.mat(lit(0xffe0a0, 2), 'plain', M.emit); K.ball(s * (hw + 0.6), 3.65, 2.2, 0.3, 0.3, 0.3, 10, 7);
    glowAt(S, K, s * (hw + 0.6), 3.65, 2.2, 1.8, [0.45, 0.32, 0.15]);
    Cc.circ(s * (hw + 0.6), 2.2, 0.2);
    // banner
    K.mat(gold, 'cloth'); K.grid(2, 5, (u, v) => [cx + (u - 0.5) * 0.7, H - 0.7 - v * 2.2 + (v === 1 && u === 0.5 ? 0.3 : 0), z0 + 0.12], { two: true });
    K.mat(0x8a6a30, 'plain', M.gloss); disc(K, cx, H - 1.6, z0 + 0.13, 0.22, 0.03, 12);
    Cc.rect(cx, zc, 2.7, D / 2 + 0.1, 0, 8);
  }
  // passage roof and upper storey
  K.mat(0x8a8494, 'stone'); K.box(0, -0.1, zc, hw * 2, 0.3, D + 1, { b: 0.02 });
  K.mat(wall, 'plaster'); K.box(0, H + 0.5, zc, (hw + 5.2) * 2 + 0.4, 1.2, D + 0.5, { b: 0.06 });
  K.mat(navy, 'plain', M.enamel); K.box(0, H + 1.2, zc, (hw + 5.2) * 2 + 0.9, 0.3, D + 1.0, { b: 0.05 });
  K.mat(gold, 'plain', M.gloss); K.box(0, H - 0.05, zc, (hw + 5.2) * 2 + 0.6, 0.14, D + 0.7, { b: 0 });
  K.mat(wall, 'plaster'); K.box(0, H + 2.6, zc, 9, 2.6, D - 1.5, { b: 0.05 });
  for (let i = -2; i <= 2; i++) {
    K.push(i * 1.7, 0, zc + (D - 1.5) / 2);
    pane(K, [[-0.6, H + 1.9], [0.6, H + 1.9], [0.6, H + 3.3], [-0.6, H + 3.3]], 0.03, i === 1 ? [0.3, 0.25, 0.4] : [1.1, 0.8, 0.45]);
    K.mat(navy); K.box(0, H + 2.6, 0.06, 0.07, 1.4, 0.05, { b: 0 });
    K.pop();
  }
  eaveRoof(K, 0, H + 3.9, zc, 7.6, 2.2, 2.4, { n: 4, a0: PI / 4, sz: 0.68, col: roof, ridge: 0x8a5a28, edge: navy, lift: 0.5, th: 0.25 });
  K.mat(navy, 'plain'); K.box(0, H + 6.3, zc, 3.3, 0.3, 2.3, { b: 0.05 });
  K.mat(0xe8e4dc, 'plain', M.gloss); K.cyl(0, H + 6.3, zc, 0.08, 0.06, 3.5, 6);
  K.mat(gold, 'cloth'); K.swayFn = (x) => x * 0.15; K.grid(6, 2, (u, v) => [u * 2.2, H + 9.6 - v * 1.2, zc], { two: true }); K.swayFn = null;
  // sign over the passage
  K.mat(navy, 'plain', M.enamel); K.box(0, H + 0.5, z0 + 0.3, 6.4, 1.15, 0.2, { b: 0.05 });
  Cc.label('SAFFRON CITY', 0, H + 0.5, z0 + 0.42, 6.1, 0.95, { bg: '#2e3658', fg: '#ffd878', edge: '#d8a848', icon: 'ball' });
  // ceiling lights and a striped barrier arm, raised
  for (const z of [zc + 2, zc - 1.5]) { K.mat(lit(0xfff0d0, 1.8), 'plain', M.emit); K.box(0, H - 0.14, z, 2.4, 0.08, 0.4, { b: 0 }); }
  K.mat(navy, 'plain', M.enamel); K.box(-hw + 0.5, 0.6, z0 - 1.2, 0.5, 1.2, 0.5, { b: 0.05 });
  for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0xf4f0e8 : 0xd84a3a, 'plain', M.enamel); const t = (i + 0.5) / 8; K.rbox(-hw + 0.6 + t * 1.0, 1.1 + t * 3.0, z0 - 0.9, 0.12, 0.4, 0.1, 0, 0, -0.32, { b: 0 }); }
  poolAt(S, K, 0, 1.5, 5, [0.3, 0.22, 0.12]);
  Cc.mow(0, zc, hw + 5, D / 2 + 1);
}

// ---------------- Route 12 ----------------
function coastGate(S, K, Cc) {
  const wood = 0x8a6a58, dark = 0x5e4848, pale = 0xb89a80, hw = 4.0, H = 5.4;
  for (const s of [-1, 1]) {
    const x = s * hw;
    K.mat(C.stone2, 'masonry'); K.box(x, 0.3, 0, 1.3, 1.4, 2.6, { b: 0.06, ao: 0.3 });
    K.mat(C.pale, 'stone'); K.box(x, 1.05, 0, 1.45, 0.16, 2.75, { b: 0.04 });
    for (const q of [-0.8, 0.8]) {
      K.mat(wood, 'wood'); K.box(x, (1 + H) / 2, q, 0.5, H - 1, 0.5, { b: 0.06, ao: 0.2 });
      K.mat(0xc8b890, 'rope'); for (const y of [1.5, 1.65, 3.6]) K.box(x, y, q, 0.58, 0.1, 0.58, { b: 0.02 });
      K.mat(dark, 'wood'); K.sweep(curve([[x, H - 1.5, q], [x - s * 0.4, H - 0.6, q], [x - s * 1.4, H - 0.1, q]], 6), chamferRect(0.24, 0.24, 0.04), { up: [0, 0, 1] });
    }
    K.mat(dark, 'wood'); K.beam([x, 1.4, -0.8], [x, 4.6, 0.8], 0.18, 0.2); K.beam([x, 1.4, 0.8], [x, 4.6, -0.8], 0.18, 0.2);
    // open leaves
    K.push(x - s * 0.35, 0, -1.0, -s * 1.4);
    for (let i = 0; i < 7; i++) { K.mat(K.vary(pale, 0.08), 'wood'); const h = 2.6 - i * 0.08; K.box(-s * (0.25 + i * 0.45), 0.3 + h / 2, 0, 0.38, h, 0.08, { b: 0.02 }); }
    K.mat(dark, 'wood'); for (const y of [0.8, 2.2]) K.box(-s * 1.6, y, 0.07, 3.2, 0.16, 0.08, { b: 0.02 });
    K.beam([-s * 0.2, 0.8, 0.08], [-s * 3.0, 2.2, 0.08], 0.14, 0.07, { up: [0, 0, 1] });
    K.pop();
    // fence running out to the trees
    for (let i = 0; i < 6; i++) {
      const fx = s * (hw + 1.5 + i * 2), y = Cc.gy(fx, 0), y2 = Cc.gy(fx + s * 2, 0);
      K.mat(K.vary(dark, 0.1), 'wood'); K.box(fx, y + 0.5, 0, 0.22, 1.8, 0.22, { b: 0.03 });
      if (i < 5) { K.mat(wood, 'wood'); for (const h of [0.6, 1.1]) K.beam([fx, y + h, 0], [fx + s * 2, y2 + h, 0], 0.08, 0.14, { b: 0 }); }
    }
    paperLamp(K, x - s * 0.9, 3.7, 1.1, 1.1, 0xffc080, 0.9);
    glowAt(S, K, x - s * 0.9, 3.7, 1.2, 1.8);
    // fishing floats hung on the post
    for (let i = 0; i < 3; i++) { K.mat([0x6aa8b8, 0xd87a6a, 0xe8e0d0][i], 'plain', M.gloss); K.ball(x + s * 0.1 + (i - 1) * 0.25, 2.6 - (i % 2) * 0.4, 1.2, 0.17, 0.2, 0.17, 8, 6); }
    Cc.rect(x, 0, 0.7, 1.4, 0, 6);
    Cc.rect(s * (hw + 6.5), 0, 6, 0.2);
  }
  for (const q of [-0.8, 0.8]) { K.mat(wood, 'wood'); K.box(0, H, q, hw * 2 + 2.2, 0.55, 0.45, { b: 0.06 }); }
  K.mat(dark, 'wood'); K.box(0, H + 0.45, 0, hw * 2 + 1.2, 0.4, 2.4, { b: 0.05 });
  eaveRoof(K, 0, H + 0.6, 0, 8.2, 4.6, 1.9, { n: 4, a0: PI / 4, sz: 0.42, col: 0x4e6a80, ridge: 0x34485c, lift: 0.7, th: 0.25, nu: 8 });
  K.mat(0x34485c, 'clay'); K.box(0, H + 2.55, 0, 6.8, 0.3, 2.9, { b: 0.08 });
  // sign and a carved fish
  K.mat(dark, 'wood'); K.box(0, H - 0.95, 1.05, 4.0, 1.05, 0.16, { b: 0.05 });
  for (const s of [-1, 1]) K.box(s * 1.5, H - 0.35, 1.05, 0.08, 0.5, 0.08, { b: 0 });
  Cc.label('ROUTE 12', 0, H - 0.95, 1.14, 3.7, 0.85, { bg: '#2f4a60', fg: '#f4ecd8', edge: '#9ac8d0' });
  K.push(0, H + 3.3, 0);
  K.mat(dark, 'wood'); K.box(0, -0.5, 0, 0.12, 0.8, 0.12);
  K.mat(0x7ab0c0, 'wood'); K.ball(0, 0.2, 0, 0.9, 0.42, 0.14, 12, 8); K.extrude([[0.7, 0.2], [1.4, 0.65], [1.25, 0.2], [1.4, -0.25]], -0.06, 0.06, { b: 0.02 });
  K.mat(0x20202a); K.ball(-0.5, 0.3, 0.12, 0.07, 0.07, 0.05, 6, 4);
  K.pop();
  // boardwalk leading away toward the coast
  for (let i = 0; i < 40; i++) { const z = 1.5 - i * 0.5, y = Math.max(Cc.gy(0, z), 0) + 0.06; K.mat(K.vary(0xa08878, 0.1), 'wood'); K.box(K.rnd(-0.05, 0.05), y - 0.1, z, 4.4, 0.24, 0.45, { b: 0, skip: 'y' }); }
  for (let z = -4; z > -18; z -= 3) for (const s of [-1, 1]) {
    const y = Math.max(Cc.gy(0, z), 0);
    K.mat(dark, 'wood'); K.cyl(s * 2.3, y - 0.5, z, 0.1, 0.1, 1.5, 6);
    K.mat(0xc8b890, 'rope'); K.tube(sag([s * 2.3, y + 0.9, z], [s * 2.3, Math.max(Cc.gy(0, z - 3), 0) + 0.9, z - 3], 0.2, 5), 0.03, 4);
  }
  K.push(hw + 1.6, Cc.gy(hw + 1.6, 1.8), 1.8); barrel(K, 1, 0x8a6a58); K.pop(); Cc.circ(hw + 1.6, 1.8, 0.4);
  K.push(-hw - 1.7, Cc.gy(-hw - 1.7, 1.6), 1.6, 0.3); crate(K, 0.8, 0xa08868); K.pop(); Cc.circ(-hw - 1.7, 1.6, 0.5);
  poolAt(S, K, 0, 1.5, 5);
  Cc.mow(0, -8, 2.4, 10);
}

const GATES = { tunnel_s: cave, saffron_e: checkpoint, route12: coastGate };

export function gate(K0, Cc, p) {
  const fn = GATES[p.link];
  if (!fn) return gateway(K0, 3);
  const S = stateOf(Cc.area);
  within(S, K0, (K) => fn(S, K, Cc));
}
