import { FX, CFX, curve, parts, tp, c, qp, dummy, target, gearRack, campTent, HP, V } from './lib.js';
import { anchor, hedge, flagPole, bunting, planter } from './props.js';
import { tesla, insulator, hazard, sandbags, boltPts, GYM_COILS } from './gym.js';
import { arcs } from './fx.js';
import { YARD, AT } from '../../layout/vermilion.js';
import { TY } from '../../look/vermilion-plan.js';

const enamel = (K, col) => K.mat(col, 'plain', CFX.enamel);
const metal = (K, col = 0x5c6676) => K.mat(col, 'plain', FX.gloss);

/** Rounded outline offset outward from the yard. */
function outline(o) {
  const r = 4, pts = [], { x0, x1, z0, z1 } = YARD;
  const corner = (cx, cz, a0) => { for (let i = 0; i <= 4; i++) { const a = a0 + (i / 4) * HP; pts.push([cx + Math.cos(a) * (r + o), cz + Math.sin(a) * (r + o)]); } };
  pts.push([x1 + o, 3.2]);
  corner(x1 - r, z1 - r, 0); corner(x0 + r, z1 - r, HP); corner(x0 + r, z0 + r, Math.PI); corner(x1 - r, z0 + r, 3 * HP);
  pts.push([x1 + o, -3.2]);
  return pts;
}

function post(K, x, z, h = 3.6) {
  K.mat(0xa8a898, 'stone'); K.box(x, TY + h / 2 - 0.2, z, 1.1, h + 0.4, 1.1, { b: 0.06, ao: 0.3 });
  enamel(K, V.olive); K.box(x, TY + h + 0.1, z, 1.35, 0.35, 1.35, { b: 0.05 });
  insulator(K, x, TY + h + 0.25, z, 0.8, 0.25);
  K.mat(0xffd040, 'plain', CFX.pulse); K.ball(x, TY + h + 1.25, z, 0.22, 0.22, 0.22, 8, 6);
}

function watchtower(C) {
  const { K } = C, h = 5;
  metal(K, V.oliveDark);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.beam([a * 1.5, -0.5, b * 1.5], [a * 1.1, h, b * 1.1], 0.22);
  for (const s of [-1, 1]) { K.beam([-1.4, 0.5, s * 1.4], [1.2, h - 1, s * 1.2], 0.1, 0.1, { b: 0 }); K.beam([s * 1.4, 0.5, -1.4], [s * 1.2, h - 1, 1.2], 0.1, 0.1, { b: 0 }); }
  K.mat(V.wood, 'planks'); K.box(0, h, 0, 3.2, 0.2, 3.2);
  enamel(K, V.olive); for (const s of [-1, 1]) { K.box(0, h + 0.6, s * 1.55, 3.2, 1.0, 0.1, { b: 0 }); K.box(s * 1.55, h + 0.6, 0, 0.1, 1.0, 3.2, { b: 0 }); }
  metal(K); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 1.5, h + 1.4, b * 1.5, 0.12, 2.8, 0.12, { b: 0 });
  enamel(K, V.volt); K.lathe(0, h + 2.8, 0, [[2.7, 0], [0, 1.4]], 4, { a0: Math.PI / 4, crease: 0.95 });
  K.mat(V.oliveDark); K.lathe(0, h + 2.8, 0, [[0, 0], [2.7, 0]], 4, { a0: Math.PI / 4 });
  C.spin(0, h + 1.6, 0.8, [0, 1, 0], 0.5, (S) => { metal(S, 0x363c48); S.rod([0, 0, -0.3], [0, 0, 0.3], 0.3, 0.38, 10, { bottom: true }); S.mat(0xfff0b0, 'plain', FX.glow); c.disc(S, 0, 0, 0.3, 0.32, 0.03, 10, 0); }, 0.8);
  flagPole(C, 0, h + 4, 0, 2.2, 1.6, 1.0, [V.olive, V.volt], { pole: 0x5c6676 });
}

export function buildYard(X) {
  const [tx, tz] = AT.tree;
  X.chunk((C, K) => {
    // tall hedge all the way round, lined with a rail fence on the town side
    const ring = outline(1.1);
    // lower on the south side, where the camera often sits
    hedge(C, ring.slice(0, 4), 3.2, 1.6, { col: 0x3a7a3c, step: 1.3, tall: 3.2 });
    hedge(C, ring.slice(3, 9), 1.7, 1.6, { col: 0x3a7a3c, step: 1.3 });
    hedge(C, ring.slice(8), 3.2, 1.6, { col: 0x3a7a3c, step: 1.3, tall: 3.2 });
    // iron railing carries the enclosure on above the low hedge
    for (let i = 3; i < 8; i++) { const [ax, az] = ring[i], [bx, bz] = ring[i + 1]; c.railing(K, [ax, TY + 1.5, az], [bx, TY + 1.5, bz], 1.5, 0x454c5a, { gap: 0.5, t: 0.07 }); }
    for (const x of [-80, -70, -60]) post(K, x, YARD.z1 + 1.1, 3.0);
    // the passage itself is walled by hedge
    for (const s of [-1, 1]) {
      hedge(C, [[YARD.x1 + 1.1, tz + s * 3.1], [-45.6, tz + s * 3.1]], 3.0, 1.5, { col: 0x3a7a3c, step: 1.2, tall: 3 });
      post(K, tx, tz + s * 2.9, 3.8);
      post(K, -45.4, tz + s * 3.0, 3.2);
      X.rect(tx, tz + s * 2.9, 0.55, 0.55); X.rect(-45.4, tz + s * 3.0, 0.55, 0.55);
      // hedge closes in around the tree so only its gap remains
      K.mat(0x3a7a3c, 'leaf', FX.leaf);
      for (let i = 0; i < 3; i++) parts.tuft(K, tx + (i - 1) * 0.7, TY + 0.8 + i * 0.7, tz + s * 2.25, 0.8, 0.9, 0.5, 10);
    }
    // iron arch over the gap
    metal(K, 0x363c48);
    const arch = Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [tx, TY + 4.0 + Math.sin(a) * 1.4, tz + Math.cos(a) * 2.9]; });
    K.tube(arch, 0.1, 6);
    K.push(tx, TY + 5.5, tz, HP); metal(K, 0x363c48); c.disc(K, 0, 0, -0.1, 0.8, 0.2, 16); K.mat(0xffc020, 'plain', CFX.pulse); K.extrude(boltPts(0.65), -0.2, 0.2, { b: 0.03 }); K.pop();
    // sign over the entrance from town
    K.push(-45.4, TY + 4.6, tz, HP);
    metal(K, 0x363c48); K.box(0, -0.7, 0, 6.4, 0.14, 0.14, { b: 0 }); for (const s of [-1, 1]) K.box(s * 3, -1.1, 0, 0.14, 1.0, 0.14, { b: 0 });
    enamel(K, 0x2c3038); K.box(0, 0, 0, 3.6, 1.1, 0.16, { b: 0.04 });
    c.sign(C, 'GYM', 0, 0, 0.08, 3.3, 0.9, { bg: '#2c3038', fg: '#ffc820', edge: '#f6b81c', f: 0, style: 'sans', track: 0.15, size: 0.8 });
    K.pop();
    X.at(C, -88.5, 10, 0.8, (k, p) => watchtower(p));
    X.at(C, -52, -34, -0.6, (k, p) => watchtower(p));
    X.take(-88.5, 10, 3); X.take(-52, -34, 3);

    // ---- inside ----
    const P = (x, z, r, f, col, o) => X.put(C, x, z, r, f, col, o);
    // keep the way from the gap to the door open
    for (let i = 0; i <= 8; i++) { const t = i / 8; X.keep(-56 - 14 * t, -12 * Math.max(0, (t - 0.3) / 0.7), 2.6); }
    // drill ground
    for (let i = 0; i < 3; i++) P(-81 + i * 2.6, -3 + (i % 2), 0.3, dummy, 0.4);
    for (let i = 0; i < 2; i++) P(-80.5 + i * 3, 4.5, Math.PI, target, 0.6);
    P(-75.5, 6, Math.PI, gearRack, [1, 0.3]);
    P(-82.3, -9, HP, (k, p) => qp.blockStack(k, { rect() {} }), [1.5, 0.8], { r: 1 });
    // camp corner
    P(-60, -9, -0.5, (k) => campTent(k, 0x8a9a58, 0xc8b888, 3.2, 3.6, 2.6), [1.6, 1.8], { r: 1.6 });
    P(-60.5, 5.5, 2.6, (k) => { tp.crate(k, 1.0, 0x7a8a50); k.push(1.1, 0, 0.2, 0.3); tp.crate(k, 0.8, 0x7a8a50); k.pop(); k.push(0, 1.0, 0, 0.4); tp.crate(k, 0.7, 0x8a9a58); k.pop(); k.push(-1.0, 0, 0.3); tp.barrel(k, 1, 0x6a7a48); k.pop(); }, [1.5, 0.6]);
    P(-66, 5.8, 0, (k) => sandbags(k, 4, 3), [2, 0.35]);
    P(-58.5, -16, -HP, (k) => sandbags(k, 3.5, 3), [1.7, 0.35]);
    // tyre course
    for (let i = 0; i < 6; i++) { K.mat(0x2e3036); c.hring(K, -76 + (i % 2) * 1.1 - 1, TY + 0.12, 0.5 + Math.floor(i / 2) * 1.1, 0.38, 0.14, 10, 5); }
    // flag and flanking coils
    P(-81.5, -6.5, 0, (k, p) => { k.mat(0xa8a898, 'stone'); k.cyl(0, -0.2, 0, 0.8, 0.7, 0.7, 8); flagPole(p, 0, 0.5, 0, 7, 2.0, 1.2, [V.olive, V.volt, V.olive], { r: 0.1 }); }, 0.8);
    for (const [x, z] of [[-77, -6.5]]) P(x, z, 0, (k) => { k.mat(0x9c9e90, 'stone'); k.box(0, 0.3, 0, 1.3, 0.8, 1.3, { b: 0.05 }); k.push(0, 0, 0.66); hazard(k, -0.6, 0.6, 0.2, 0.3, 0); k.pop(); tesla(k, 0, 0.7, 0, 0.55); }, 0.7, { r: 0.6 });
  }, { name: 'yard' });
  const g = X.D.buildings.find((b) => b.kind === 'gym');
  if (g) {
    const [a, b] = GYM_COILS.map(([x, y, z]) => [g.x + x, TY + y - 0.9, g.z + z]);
    X.object(arcs([[[a[0] + 0.8, a[1], a[2]], [b[0] - 0.8, b[1], b[2]], 0.16], [[tx, TY + 5.3, tz - 2.9], [tx, TY + 5.3, tz + 2.9], 0.06]]));
  }
  for (const [x, z] of outline(2)) X.take(x, z, 3);
  for (let x = YARD.x0; x <= YARD.x1; x += 4) { X.take(x, YARD.z0 - 1.5, 3); X.take(x, YARD.z1 + 1.5, 3); }
  for (let z = YARD.z0; z <= YARD.z1; z += 4) { X.take(YARD.x0 - 1.5, z, 3); X.take(YARD.x1 + 1.5, z, 3); }
  for (const [x, z] of [[-89, -25], [-89, -12], [-70, -35], [-80, -35], [-60, -35]]) X.add('cypress', x, z, 1.1, { variant: 0, space: 2 });
}

// ---------------- gateways ----------------
/** City gate on the road from Route 6. Local +Z faces into town. */
function cityGate(C) {
  const { K } = C, w = 5.2;
  K.push(0, 0, -3); // stand back so the arriving camera clears it
  for (const s of [-1, 1]) {
    const x = s * w;
    K.mat(V.stone, 'stone'); K.box(x, 0.3, 0, 2.2, 1.6, 2.2, { b: 0.08, ao: 0.3 });
    K.mat(V.brick, 'masonry'); K.us *= 2.4; K.box(x, 3.6, 0, 1.7, 5.2, 1.7, { b: 0.05, grain: 0 });
    K.push(x, 0, 0); c.quoins(K, 0.85, 0.85, 1.1, 6.2, V.stoneLight, 0.8); K.pop();
    K.mat(V.stoneLight, 'stone'); K.box(x, 6.35, 0, 2.3, 0.4, 2.3, { b: 0.06 });
    parts.coneRoof(K, x, 6.6, 0, 1.6, 2.2, { seg: 4, a0: Math.PI / 4, flat: true, col: V.navyLight, alt: 0x44649c, ridge: V.gold, lite: true, tw: 0.5, step: 0.4 });
    for (const f of [0, Math.PI]) { K.push(x, 0, 0, f); K.push(0, 0, 0.86); enamel(K, V.navy); c.disc(K, 0, 4.2, 0, 0.6, 0.08, 16); anchor(K, 0, 3.75, 0.12, 0.42, V.gold); parts.wallLantern(K, 0, 2.6); K.pop(); K.pop(); }
    // wing walls
    K.mat(V.brick, 'masonry'); K.us *= 2.4; K.box(x + s * 4, 0.8, 0, 6, 2.6, 0.7, { b: 0, ao: 0.3 });
    K.mat(V.stoneLight, 'stone'); K.box(x + s * 4, 2.15, 0, 6.2, 0.25, 0.95, { b: 0.04 }); K.box(x + s * 7.2, 1.2, 0, 1.1, 3.4, 1.1, { b: 0.05 }); K.ball(x + s * 7.2, 3.2, 0, 0.4, 0.4, 0.4, 10, 7);
    K.push(x + s * 3.2, 0, 1.2); planter(K, 3.2, 1.0); K.pop();
    C.rect(x, -3, 1.1, 1.1, 0, 7); C.rect(x + s * 4.2, -3, 3.5, 0.5);
  }
  const arch = (o) => Array.from({ length: 17 }, (_, i) => { const t = (i / 16) * 2 - 1; return [t * (w - 0.8), 5.6 + (1 - t * t) * 1.6 + o, 0]; });
  metal(K, V.navy); K.tube(arch(0), 0.14, 6); K.tube(arch(0.8), 0.1, 6);
  const A = arch(0), B = arch(0.8);
  for (let i = 0; i < 16; i++) if (Math.abs(A[i][0]) > 2.8) K.rod(A[i], B[i + 1], 0.04, 0.04, 4);
  enamel(K, V.navy); K.box(0, 7.3, 0, 6.2, 1.5, 0.3, { b: 0.08 });
  c.sign(C, 'ROUTE 6', 0, 7.3, 0.15, 5.8, 1.2, { bg: '#243e70', fg: '#fff0d0', edge: '#f0b440', f: 0, style: 'serif', track: 0.1, size: 0.8, px: 160 });
  K.push(0, 0, 0, Math.PI); c.sign(C, 'VERMILION CITY', 0, 7.3, 0.15, 5.8, 1.2, { bg: '#243e70', fg: '#fff0d0', edge: '#f0b440', f: 0, style: 'serif', size: 0.8, px: 160 }); K.pop();
  anchor(K, 0, 8.1, 0, 0.9, V.gold);
  bunting(C, [-w + 0.9, 5.4, 0.2], [w - 0.9, 5.4, 0.2], 0.7);
  K.pop();
}

/** Burrowed mouth of Diglett's Cave. Local +Z faces out. */
function burrow(C) {
  const { K } = C, E1 = 0x9a6a44, E2 = 0x7e5436, E3 = 0xb88458;
  const S = 1.25; K.push(0, 0, -1.0, 0, 0, 0, S);
  const R = 2.7, H = 3.6;
  // tunnel
  const T = (u, v, e = 0) => { const a = u * Math.PI, k = 1 - v * 0.25; return [Math.cos(a) * (R + e) * k, Math.sin(a) * (H + e) * k - 0.3, -v * 7]; };
  K.mat(E2, 'soil'); K.grid(14, 6, (u, v) => [...T(u, v), Math.max(0.03, 0.8 - v * 1.6)], { two: true, su: 8, sv: 7 });
  K.mat(0x0c0806); K.box(0, 1, -7.3, 8, 8, 0.4, { b: 0 });
  K.mat(0x6a4a30, 'soil'); K.grid(2, 4, (u, v) => [(u - 0.5) * 6, 0.06 + Math.min(1, v * 4) * 0.06, 0.5 - v * 7.5, Math.max(0.05, 0.9 - v * 1.5)], { n: () => [0, 1, 0] });
  // heaped earth shell
  K.mat(E1, 'soil');
  K.grid(18, 8, (u, v) => {
    const a = u * Math.PI, lump = 1 + 0.08 * Math.sin(u * 17 + v * 5) + 0.05 * Math.sin(u * 31);
    const rr = (R + 0.2 + Math.sin(Math.min(1, v * 1.6) * HP) * 4.5) * lump, hh = (H + 0.2 + Math.sin(Math.min(1, v * 1.5) * HP) * 3.2) * lump;
    return [Math.cos(a) * rr * (1 + v * 0.4), Math.sin(a) * hh - 0.4 - Math.max(0, v - 0.7) * 6, 0.3 - v * 12 + Math.sin(a) * 0.6 * (1 - v), 0.75 + 0.3 * Math.sin(a)];
  }, { flip: true, su: 16, sv: 12 });
  // clods ringing the lip
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI, s = K.rnd(0.7, 1.1);
    K.mat(K.vary(K.pick([E1, E2, E3]), 0.08), 'soil');
    K.ball(Math.cos(a) * (R + 0.6), Math.sin(a) * (H + 0.5) - 0.2, 0.1 + K.rnd(-0.2, 0.3), s, s * 0.85, s, 8, 6, { wob: 0.18, ao: 0.4 });
  }
  for (let i = 0; i < 16; i++) {
    const a = K.rnd(0.1, Math.PI - 0.1), v = K.rnd(0.2, 0.7), s = K.rnd(1.0, 1.8), k = Math.sin(Math.min(1, v * 1.6) * HP);
    K.mat(K.vary(K.pick([E1, E3]), 0.08), 'soil');
    K.ball(Math.cos(a) * (R + k * 4.3) * (1 + v * 0.4), Math.sin(a) * (H + k * 3) - 0.6, 0.3 - v * 12, s * 1.2, s * 0.8, s, 8, 5, { wob: 0.2, ao: 0.4 });
  }
  // grassy cap and dangling roots
  for (let i = 0; i < 9; i++) { K.mat(K.vary(0x6a9440, 0.1), 'leaf', FX.leaf); parts.tuft(K, K.rnd(-2.5, 2.5), H + 2.9, -5.5 - K.rnd(0, 2.5), 1.6, 0.5, 1.5, 10); }
  K.mat(0x5a3c28, 'wood');
  for (let i = 0; i < 7; i++) { const x = K.rnd(-1.8, 1.8), y = Math.sqrt(1 - (x / R) ** 2) * H - 0.3, l = K.rnd(0.5, 1.2); K.tube(curve([[x, y + 0.2, -0.3], [x + 0.1, y - l * 0.5, -0.2], [x - 0.05, y - l, -0.35]], 5), (t) => 0.06 * (1 - t) + 0.01, 4); }
  // timber props
  K.mat(V.woodDark, 'wood');
  for (const z of [-0.6, -3]) { const k = 1 + (z / 7) * 0.25; for (const s of [-1, 1]) K.beam([s * 2.2 * k, -0.5, z], [s * 1.8 * k, 2.7 * k, z], 0.3); K.beam([-2.3 * k, 2.75 * k, z], [2.3 * k, 2.75 * k, z], 0.32); }
  parts.lantern(K, 1.5, 1.9, -0.2, 1.2);
  // spoil heaps and stones
  for (const s of [-1, 1]) {
    K.mat(E3, 'soil'); K.lathe(s * 5.5, -0.3, 2.2, [[2.4, 0, 0.8], [1.5, 0.9], [0.6, 1.5], [0, 1.7, 1.1]], 12, { crease: 0 });
    for (let i = 0; i < 6; i++) { K.mat(K.vary(i % 2 ? 0xa89880 : E2, 0.1), i % 2 ? 'stone' : 'soil'); const r = K.rnd(0.2, 0.5); K.ball(s * K.rnd(3.2, 7.5), 0.05, K.rnd(2, 5.5), r, r * 0.7, r, 6, 4, { wob: 0.2 }); }
    C.circ(s * 5.5 * S, -1 + 2.2 * S, 2.0 * S);
    C.rect(s * 6.5 * S, -1 - 5 * S, 3.8 * S, 5.5 * S, 0, 8);
  }
  qp.pickaxe(K, 4.2, 0.6, 3.4, 0.6, 0.5);
  K.push(-3.6, 0, 3.6); tp.barrel(K, 0.9); K.pop(); C.circ(-3.6 * S, -1 + 3.6 * S, 0.5);
  C.rect(0, -1 - 4 * S, 3 * S, 2 * S, 0, 8);
  K.pop();
}

export function gate(K, C, p) {
  if (p.link === 'route6') cityGate(C);
  else if (p.link === 'dig_e') burrow(C);
  // the harbour gate is the gangway drawn with the ship
}
