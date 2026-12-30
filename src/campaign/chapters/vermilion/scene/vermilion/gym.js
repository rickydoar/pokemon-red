import { FX, CFX, mul, curve, parts, tp, c, HP, TAU } from './lib.js';
import { flagPole } from './props.js';

// Vermilion Gym: a fortified power station in olive drab and steel, crowned with coils.

const { hole, glass } = parts;
const CONC = [0xa8a898, 0x9c9e90, 0xb2b0a0, 0x94988c], OLIVE = 0x6e7c4a, OLIVE2 = 0x56623a, STEEL = 0x5c6676, DARK = 0x363c48, VOLT = 0xf6b81c, COPPER = 0xd07a3c, SPARK = 0xffd040;
const enamel = (K, col) => K.mat(col, 'plain', CFX.enamel);
const metal = (K, col = STEEL) => K.mat(col, 'plain', FX.gloss);

export const BOLT = [[0.25, 1], [-0.55, -0.1], [-0.05, -0.1], [-0.3, -1], [0.55, 0.2], [0.08, 0.2], [0.5, 1]];
export const boltPts = (s, x = 0, y = 0) => BOLT.map(([a, b]) => [x + a * s, y + b * s]);

/** Eight-pointed Thunder Badge. */
export function thunderBadge(K, r) {
  const star = (q, k) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU + HP, rr = i % 2 ? q * k : q; return [Math.cos(a) * rr, Math.sin(a) * rr]; });
  K.mat(0xf0a020, 'plain', FX.gloss); K.extrude(star(r, 0.62), -r * 0.1, r * 0.1, { b: r * 0.04, smooth: 1 });
  for (const s of [0, Math.PI]) { K.push(0, 0, 0, s); K.push(0, 0, r * 0.1); c.gem(K, c.polyPts(r * 0.5, 8, Math.PI / 8), r * 0.2, 0xff7a20); K.pop(); K.pop(); }
}

/** Tesla coil standing on y. Returns the height of its terminal. */
export function tesla(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  metal(K, DARK); K.lathe(0, 0, 0, [[0.9, 0, 0.8], [0.9, 0.3], [0.7, 0.45], [0.6, 0.9], [0.75, 1.0], [0.75, 1.15], [0, 1.15]], 12);
  enamel(K, VOLT); K.lathe(0, 0.55, 0, [[0.7, 0], [0.66, 0.2]], 12);
  // primary winding
  metal(K, COPPER); for (let i = 0; i < 3; i++) c.hring(K, 0, 1.3 + i * 0.16, 0, 0.62 - i * 0.06, 0.05, 16, 4);
  K.mat(0xe8e0d0, 'plain'); K.cyl(0, 1.1, 0, 0.26, 0.24, 2.6, 10);
  metal(K, COPPER); for (let i = 0; i < 12; i++) K.lathe(0, 1.35 + i * 0.18, 0, [[0.25, 0], [0.3, 0.07], [0.25, 0.14]], 10);
  metal(K, 0xc8d0dc); c.hring(K, 0, 3.85, 0, 0.62, 0.26, 20, 8);
  K.cyl(0, 3.6, 0, 0.4, 0.4, 0.3, 10); K.rod([0, 3.9, 0], [0, 4.5, 0], 0.06, 0.04, 6);
  K.mat(SPARK, 'plain', CFX.pulse); K.phase = K.R(); K.ball(0, 4.6, 0, 0.22, 0.22, 0.22, 10, 8);
  K.pop();
  return y + 4.6 * s;
}

/** Stack of ceramic insulators. */
export function insulator(K, x, y, z, h = 1.2, r = 0.25) {
  metal(K, DARK); K.cyl(x, y, z, r * 0.4, r * 0.4, h, 6);
  enamel(K, 0xe8dcc8);
  const n = Math.max(2, Math.round(h / 0.25));
  for (let i = 0; i < n; i++) K.lathe(x, y + (i + 0.2) * (h / n), z, [[r * 0.4, 0], [r, 0.04], [r * 0.5, (h / n) * 0.7]], 8);
}

/** Hazard stripes on the XY plane. */
export function hazard(K, x0, x1, y, h = 0.4, z = 0.03) {
  enamel(K, VOLT); K.face([[x0, y, z], [x1, y, z], [x1, y + h, z], [x0, y + h, z]], [0, 0, 1]);
  K.mat(0x2a2c32);
  for (let x = x0; x + h * 1.5 <= x1 + 0.01; x += h * 1.6) K.face([[x, y, z + 0.01], [x + h * 0.8, y, z + 0.01], [x + h * 1.5, y + h, z + 0.01], [x + h * 0.7, y + h, z + 0.01]], [0, 0, 1]);
}

export function sandbags(K, len = 3, rows = 3, bend = 0) {
  for (let r = 0; r < rows; r++) {
    const n = Math.max(1, Math.round(len / 0.7) - (r === rows - 1 ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * 0.68, a = u * bend;
      K.push(bend ? Math.sin(a) / bend : u, 0.16 + r * 0.27, bend ? (1 - Math.cos(a)) / bend : 0, -a);
      K.mat(K.vary(0xc8b088, 0.08), 'cloth'); K.ball(0, 0, 0, 0.4, 0.18, 0.28, 8, 5, { ao: 0.4, wob: 0.06 });
      K.pop();
    }
  }
}

function slit(K, h, lit) {
  K.mat(DARK, 'stone'); c.reveal(K, h, 0.35);
  glass(K, [[h.x0, h.y0], [h.x1, h.y0], [h.x1, h.y1], [h.x0, h.y1]], -0.35, lit, 0xffe080);
  metal(K, DARK); for (let i = 1; i < 4; i++) K.box(h.x0 + (h.w * i) / 4, h.y, -0.2, 0.07, h.h, 0.07, { b: 0 });
  K.mat(0xc0bcaa, 'stone'); K.box(h.x, h.y1 + 0.18, 0.15, h.w + 0.6, 0.36, 0.5, { b: 0.05 }); K.box(h.x, h.y0 - 0.12, 0.1, h.w + 0.4, 0.24, 0.3, { b: 0.04 });
}

/** Riveted blast door. */
function blastDoor(K, h) {
  metal(K, DARK); c.reveal(K, h, 0.4);
  for (const s of [-1, 1]) {
    const cx = h.x + (s * h.w) / 4;
    enamel(K, OLIVE); K.box(cx, h.y, -0.4, h.w / 2 - 0.04, h.h, 0.15, { b: 0.03 });
    metal(K, STEEL); for (const t of [0.2, 0.5, 0.8]) K.box(cx, h.y0 + h.h * t, -0.3, h.w / 2 - 0.2, 0.18, 0.08, { b: 0.02 });
    K.push(0, 0, -0.32); hazard(K, cx - h.w / 4 + 0.1, cx + h.w / 4 - 0.1, h.y0 + 0.15, 0.35, 0.01); K.pop();
    metal(K, 0x9aa4b4); for (let i = 0; i < 5; i++) for (const t of [0.35, 0.65]) K.ball(cx - 0.6 + i * 0.3, h.y0 + h.h * t, -0.32, 0.04, 0.04, 0.03, 5, 3);
    K.mat(SPARK, 'plain', CFX.lamp); K.extrude(boltPts(0.5, cx, h.y0 + h.h * 0.65), -0.33, -0.27, { b: 0.01, back: false });
  }
  metal(K, STEEL);
  for (const s of [-1, 1]) K.box(h.x + s * (h.w / 2 + 0.2), h.y, 0.1, 0.4, h.h + 0.2, 0.4, { b: 0.05 });
  K.box(h.x, h.y1 + 0.2, 0.12, h.w + 0.9, 0.45, 0.45, { b: 0.05 });
}

export function gym(C, b) {
  const { K } = C, hw = b.w / 2 - 0.4, hd = b.d / 2 - 0.3, H = 6.4;
  const D = hole(0, 2.2, 3.4, 4.2);
  K.mat(0x7c7e74, 'stone'); K.box(0, -0.4, -0.4, hw * 2 + 0.6, 1.2, hd * 2 - 0.2, { b: 0.1 });
  c.allSides(K, hw, hd, (w, i) => {
    const xs = i === 0 ? [-5.2, 5.2] : i === 2 ? [-4.5, 0, 4.5] : [-2.6, 2.6];
    const ws = xs.map((x) => hole(x, 3.6, 2.0, 1.3));
    c.ashlarWall(K, -w, w, 0, H, { col: CONC[0], cols: CONC, holes: i === 0 ? [D, ...ws] : ws, row: 0.8, aspect: 2.4, d: 0.08, bev: 0.08, margin: 0.02 });
    ws.forEach((h, k) => slit(K, h, (i + k) % 2 === 0));
    const spans = i === 0 ? [[-w, -2.1], [2.1, w]] : [[-w, w]];
    for (const [a, e] of spans) {
      enamel(K, OLIVE2); K.box((a + e) / 2, 0.6, 0.15, e - a, 1.4, 0.4, { b: 0.06, ao: 0.3 });
      hazard(K, a + 0.1, e - 0.1, 1.3, 0.4, 0.12);
      // conduit
      metal(K, COPPER); K.tube([[a + 0.3, 5.3, 0.25], [e - 0.3, 5.3, 0.25]], 0.1, 6);
      metal(K, DARK); for (let x = a + 0.8; x < e - 0.4; x += 2) K.box(x, 5.3, 0.18, 0.15, 0.36, 0.3, { b: 0 });
    }
    // pilasters
    const px = i === 0 ? [-3.4, 3.4] : i === 2 ? [-2.25, 2.25] : [0];
    for (const x of px) {
      enamel(K, OLIVE); K.box(x, H / 2, 0.25, 1.0, H, 0.6, { b: 0.08, ao: 0.25, skip: 'z' });
      metal(K, STEEL); for (const y of [2.2, 4.6]) K.box(x, y, 0.28, 1.12, 0.25, 0.66, { b: 0.04, skip: 'z' });
      K.mat(SPARK, 'plain', CFX.lamp); K.box(x, 3.4, 0.56, 0.14, 1.8, 0.04, { b: 0 });
    }
    if (i % 2) { K.push(0, 0, 0.6); c.banner(C, 0, 5.6, 0.2, 1.3, 3.2, OLIVE2, { trim: VOLT, mark: c.polyPts(1, 8, Math.PI / 8), markCol: VOLT }); K.pop(); }
  });
  // parapet
  enamel(K, OLIVE); c.band(K, hw, hd, H - 0.2, [[0.2, 0, 0.7], [0.3, 0.2, 0.8], [0.5, 0.4], [0.5, 1.1, 1.05], [0.4, 1.2, 1.05]]);
  enamel(K, VOLT); c.band(K, hw, hd, H + 0.4, [[0.53, 0], [0.53, 0.25]]);
  K.mat(0x6a6e70, 'stone'); K.box(0, H + 0.5, 0, hw * 2 + 0.6, 0.3, hd * 2 + 0.6, { b: 0 });
  c.allSides(K, hw + 0.2, hd + 0.2, (w) => { K.mat(CONC[2], 'stone'); for (let x = -w + 1; x < w - 0.5; x += 1.8) K.box(x, H + 1.3, 0, 1.0, 0.7, 0.6, { b: 0.08 }); });

  // upper hall with a barrel vault
  const y1 = H + 0.6, a = 5.0, d = 4.2;
  enamel(K, OLIVE); K.box(0, y1 + 1.2, -0.5, a * 2, 2.4, d * 2, { b: 0.1, ao: 0.2 });
  K.push(0, 0, -0.5);
  c.allSides(K, a, d, (w) => { for (let x = -w + 1.2; x < w - 0.8; x += 1.6) { glass(K, [[x - 0.5, y1 + 0.9], [x + 0.5, y1 + 0.9], [x + 0.5, y1 + 1.9], [x - 0.5, y1 + 1.9]], 0.03, true, 0xffe080); } metal(K, STEEL); K.box(0, y1 + 2.4, 0.1, w * 2 + 0.5, 0.35, 0.4, { b: 0.05 }); });
  const vy = y1 + 2.5, vr = 2.6, vault = (u, e = 0) => { const t = u * Math.PI; return [Math.cos(t) * (a + e), vy + Math.sin(t) * (vr + e)]; };
  enamel(K, VOLT); K.grid(16, 1, (u, v) => [...vault(u), (v - 0.5) * (d * 2 + 0.6), 0.85 + 0.2 * Math.sin(u * Math.PI)], { flip: true });
  metal(K, STEEL); for (let k = 0; k <= 5; k++) { const z = -d - 0.3 + (k / 5) * (d * 2 + 0.6); K.tube(Array.from({ length: 17 }, (_, i) => [...vault(i / 16, 0.05), z]), 0.14, 5); }
  for (const s of [-1, 1]) { enamel(K, OLIVE2); K.face(Array.from({ length: 17 }, (_, i) => [...vault(i / 16), s * d]), [0, 0, s]); }
  K.pop();

  // corner bastions carrying coils
  const tops = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (hw - 0.6), z = sz * (hd - 0.6), th = H + (sz > 0 ? 2.6 : 2.0);
    K.mat(CONC[1], 'stone'); K.lathe(x, -0.5, z, [[1.9, 0, 0.75], [1.6, 2.0], [1.5, th - 0.5], [1.5, th + 0.5]], 8, { a0: Math.PI / 8, crease: 0.95 });
    enamel(K, OLIVE); K.lathe(x, th - 0.4, z, [[1.5, 0], [1.85, 0.3], [1.85, 1.1], [1.7, 1.25], [0, 1.25]], 8, { a0: Math.PI / 8, crease: 0.95 });
    enamel(K, VOLT); K.lathe(x, th + 0.15, z, [[1.88, 0], [1.88, 0.3]], 8, { a0: Math.PI / 8, crease: 0.95 });
    enamel(K, OLIVE2); K.lathe(x, 0, z, [[1.92, -0.2], [1.75, 1.4]], 8, { a0: Math.PI / 8, crease: 0.95 });
    K.push(x, 0, z, Math.atan2(sx, sz)); K.push(0, 0, 1.42);
    K.mat(DARK); K.box(0, 4.2, 0, 1.0, 0.35, 0.1, { b: 0 }); K.mat(SPARK, 'plain', CFX.lamp); K.box(0, 4.2, 0.05, 0.8, 0.12, 0.04, { b: 0 });
    K.pop(); K.pop();
    if (sz > 0) tops.push([x, tesla(K, x, th + 0.85, z, 1.25), z]);
    else { for (let k = 0; k < 3; k++) insulator(K, x + Math.cos(k * 2.1) * 0.7, th + 0.85, z + Math.sin(k * 2.1) * 0.7, 1.6, 0.3); flagPole(C, x, th + 0.85, z, 5, 2.4, 1.5, [OLIVE, VOLT, OLIVE], { pole: STEEL, r: 0.09 }); }
  }

  // central mast with the turning badge
  const my = vy + vr;
  metal(K, DARK); K.lathe(0, my - 0.4, -0.5, [[1.6, 0], [1.4, 0.8], [0.8, 1.2], [0.5, 2.2], [0, 2.3]], 12);
  metal(K, COPPER); for (let i = 0; i < 4; i++) c.hring(K, 0, my + 0.9 + i * 0.25, -0.5, 0.95 - i * 0.1, 0.08, 16, 4);
  C.spin(0, my + 4.0, -0.5, [0, 1, 0], 0.8, (S) => { thunderBadge(S, 1.9); metal(S, COPPER); S.push(0, 0, 0, 0, 1.2); S.torus(0, 0, 0, 2.4, 0.07, 32, 5); S.mat(SPARK, 'plain', CFX.pulse); S.ball(2.4, 0, 0, 0.25, 0.25, 0.25, 8, 6); S.ball(-2.4, 0, 0, 0.25, 0.25, 0.25, 8, 6); S.pop(); });
  // cables from the coils to the mast
  metal(K, DARK); for (const [x, y, z] of tops) K.tube(curve([[x, y - 5.2, z], [x * 0.6, y - 5.6, z * 0.5], [x * 0.15, my + 0.5, -0.3]], 10), 0.08, 5);

  // gatehouse
  K.push(0, 0, hd);
  blastDoor(K, D);
  for (const s of [-1, 1]) {
    K.mat(CONC[2], 'stone'); K.extrude([[s * 2.1, -0.3], [s * 3.6, -0.3], [s * 3.1, 5.4], [s * 2.1, 5.4]], -0.2, 1.0, { b: 0.08 });
    enamel(K, OLIVE); K.box(s * 2.75, 0.6, 0.45, 1.8, 1.4, 1.4, { b: 0.06 });
    K.push(s * 2.62, 0, 1.0); c.banner(C, 0, 4.9, 0.12, 0.8, 2.8, OLIVE2, { trim: VOLT, amp: 0.04 }); K.pop();
    C.rect(s * 2.85, hd + 0.45, 0.8, 0.65, 0, 6);
  }
  enamel(K, OLIVE); K.box(0, 5.75, 0.4, 7.6, 1.5, 1.8, { b: 0.1, ao: 0.15 });
  metal(K, STEEL); K.box(0, 6.6, 0.4, 8.0, 0.3, 2.1, { b: 0.06 });
  c.sign(C, b.label || 'VERMILION GYM', 0, 5.75, 1.3, 6.8, 1.05, { bg: '#2c3038', fg: '#ffc820', edge: '#f6b81c', frame: STEEL, r: 0.05, style: 'sans', track: 0.06, size: 0.75, shadow: 'rgba(0,0,0,0.7)' });
  // great lightning emblem
  K.push(0, 9.3, 0.6);
  metal(K, DARK); K.extrude(c.polyPts(2.5, 8, Math.PI / 8), -0.5, 0.1, { b: 0.1, smooth: 1 });
  enamel(K, VOLT); K.extrude(c.polyPts(2.25, 8, Math.PI / 8), 0.05, 0.2, { b: 0.05, smooth: 1 });
  enamel(K, OLIVE2); K.extrude(c.polyPts(1.95, 8, Math.PI / 8), 0.15, 0.28, { b: 0.04, smooth: 1 });
  for (let i = 0; i < 16; i++) { const t = (i / 16) * TAU; K.push(0, 0, 0, 0, 0, t); enamel(K, i % 2 ? VOLT : 0xf09020); K.extrude([[-0.3, 2.3], [0.3, 2.3], [0, i % 2 ? 3.0 : 3.5]], -0.35, -0.15, { b: 0.03 }); K.pop(); }
  metal(K, DARK); K.extrude(boltPts(3.0), 0.25, 0.45, { b: 0.05 });
  K.mat(0xffc020, 'plain', CFX.pulse); K.extrude(boltPts(2.7), 0.4, 0.62, { b: 0.06 });
  K.pop();
  metal(K, STEEL); for (const s of [-1, 1]) K.beam([s * 2.2, 6.6, 0.2], [s * 1.2, 8.2, 0.2], 0.4, 0.4);
  K.pop();
  c.steps(K, hd, 3.8, 0xb8b4a4, { flare: 0.4 });

  // transformer yard flanking the door
  for (const s of [-1, 1]) {
    const x = s * 5.3, z = hd + 1.6;
    K.mat(CONC[1], 'stone'); K.box(x, 0.3, z, 1.8, 1.0, 1.8, { b: 0.08, ao: 0.3 });
    K.push(x, 0, z + 0.9); hazard(K, -0.85, 0.85, 0.3, 0.3, 0.01); K.pop();
    tesla(K, x, 0.8, z, 0.75);
    C.rect(x, z, 0.95, 0.95);
    K.push(s * 8.3, 0, hd + 1.4, s * 0.5); sandbags(K, 3, 3, 0.25); K.pop(); C.circ(s * 8.3, hd + 1.5, 1.2);
    // generator on the flank
    K.push(s * (hw + 1.1), 0, -1.5, s * HP);
    enamel(K, OLIVE); K.box(0, 1.0, 0, 3.2, 2.0, 1.6, { b: 0.1, ao: 0.25 });
    metal(K, STEEL); for (let i = 0; i < 8; i++) K.box(-1.3 + i * 0.37, 1.0, 0.9, 0.08, 1.6, 0.3, { b: 0 });
    for (const q of [-0.9, 0, 0.9]) insulator(K, q, 2.0, 0, 1.0, 0.22);
    metal(K, COPPER); K.tube(curve([[0, 3.0, 0], [0, 4.2, -0.5], [0, 5.3, -0.9]], 6), 0.07, 5);
    K.pop(); C.rect(s * (hw + 1.1), -1.5, 1.0, 1.7);
    K.push(s * (hw + 1.0), 0, 1.8, 0.2); tp.crate(K, 1.0, mul(OLIVE, 1.1)); K.pop(); C.circ(s * (hw + 1.0), 1.8, 0.65);
  }
  return 12;
}
export const GYM_COILS = [[-7, 6.4 + 2.6 + 0.85 + 4.6 * 1.25, 5.1], [7, 6.4 + 2.6 + 0.85 + 4.6 * 1.25, 5.1]];
