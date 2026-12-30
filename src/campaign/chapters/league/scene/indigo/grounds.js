import { bush } from '../../../../../hd/town/parts.js';
import { bench } from '../../../../../hd/town/props.js';
import { FX, P, BLOOMS, BADGE_LIST, TAU, HP, seg, qn, c, mix, rgb, curve, prism, stone, gold, glaze, globe, lamp, bowl, brazier, urn, crest, banner, flagPole, standard, badge, badgeMark, starPts, balustrade, contours, resample, face, INDIGO, LAND, rise } from './kit.js';

// The ceremonial grounds: rim balustrade, avenue of badges, plaza and ornamental basins.

const glowOf = (col, k = 0.22) => rgb(col).map((v) => v * k);

// ---------------------------------------------------------------- rim
export function buildRim(S) {
  const L = INDIGO.league, gate = S.gate;
  const loops = contours(LAND.table, [-75, -85, 75, 95], 1, -0.5);
  const open = ([x, z]) => z > L.z + L.d / 2 - 6 && !(z > gate.z - 3 && Math.abs(x - gate.x) < 17);
  for (const loop of loops) {
    let pts = resample(loop, 1.5, true);
    // ease out the stair steps of the trace
    for (let it = 0; it < 3; it++) pts = pts.map((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4]; });
    const s0 = Math.max(0, pts.findIndex((p) => !open(p)));
    pts = [...pts.slice(s0), ...pts.slice(0, s0)];
    let run = [];
    const flush = () => {
      // split into pieces so each lands in its own region mesh
      for (let i = 0; i < run.length - 1; i += 16) {
        const part = run.slice(i, Math.min(run.length, i + 17)); if (part.length < 2) continue;
        const { K } = S.at(part[0][0], part[0][1]);
        balustrade(K, part, (x, z) => rise(z), {
          every: 6, skirt: 2.5,
          post: (K, b, n, y) => {
            if (b === n && i + 17 < run.length) return;
            const k = (i / 16) * 4 + b;
            if (k % 4 === 1) { K.mat(P.iron, 'plain', FX.gloss); K.cyl(0, y, 0, 0.1, 0.06, 0.5, 6); globe(K, 0, y + 0.75, 0, 0.24); }
            else { gold(K); K.lathe(0, y, 0, [[0.18, 0], [0.09, 0.12], [0.2, 0.3], [0.14, 0.45], [0, 0.52]], 8); }
          },
        });
        // retaining wall under the rail
        K.mat(P.stone, 'masonry'); K.us *= 0.6;
        K.sweep(part.map(([x, z]) => [x, rise(z) - 4, z]), [[-0.5, -4, 0.6], [0.5, -4, 0.6], [0.35, 3.6], [-0.35, 3.6]], { cap: false });
      }
      run = [];
    };
    for (const p of pts) { if (open(p)) run.push(p); else flush(); }
    flush();
    S.rim = pts;
  }
}

// ---------------------------------------------------------------- avenue
function monument(S, plan, x, z, i) {
  const b = BADGE_LIST[i % BADGE_LIST.length], s = Math.sign(x - INDIGO.plaza[0]) || 1;
  const ry = -s * 1.05; // turned toward the avenue and the arriving challenger
  S.put(x, z, ry, (K, C) => {
    stone(K, P.stone); prism(K, 0, -0.5, 0, [[1.75, 0, 0.7], [1.75, 0.75], [1.65, 0.85], [0, 0.85]]);
    stone(K, P.cream); prism(K, 0, 0.35, 0, [[1.4, 0, 0.85], [1.4, 0.25], [1.3, 0.35], [0, 0.35]]);
    stone(K); prism(K, 0, 0.7, 0, [[1.05, 0, 0.85], [1.0, 0.2], [0.88, 0.35], [0.82, 1.9], [1.0, 2.1], [1.12, 2.2], [1.12, 2.4], [1.0, 2.5], [0, 2.5]]);
    glaze(K, P.indigoDeep); prism(K, 0, 1.15, 0, [[0.9, 0], [0.86, 1.3]]);
    gold(K); prism(K, 0, 1.08, 0, [[0.93, 0], [0.93, 0.1]]); prism(K, 0, 2.42, 0, [[0.9, 0], [0.9, 0.1]]);
    prism(K, 0, 2.95, 0, [[1.15, 0], [1.15, 0.12]]);
    for (let k = 0; k < 8; k++) { const a = 0.3927 + (k / 8) * TAU; stone(K); K.cyl(Math.cos(a) * 0.88, 1.1, Math.sin(a) * 0.88, 0.08, 0.07, 1.4, 6, { top: false }); }
    // name plaque
    K.push(0, 0, 0.86);
    gold(K); K.box(0, 1.8, 0.02, 1.5, 0.62, 0.16, { b: 0.03 });
    C.text(b.name.replace(' Badge', '').toUpperCase(), 0, 1.8, 0.11, 1.36, 0.48, { bg: '#2a2470', fg: '#ffd870', style: 'serif', size: 0.7, track: 0.06 }, 72);
    K.pop();
    // cradle
    gold(K); K.lathe(0, 3.2, 0, [[0.7, 0], [0.6, 0.15], [0.25, 0.35], [0.18, 0.6], [0.4, 0.8], [0, 0.85]], 12);
    for (const q of [-1, 1]) K.tube(curve([[q * 0.2, 3.8, 0], [q * 1.0, 4.1, 0], [q * 1.35, 4.9, 0], [q * 1.15, 5.8, 0], [q * 0.7, 6.3, 0]], 12), (t) => 0.11 - t * 0.07, 6, { cap: true });
    C.spin(0, 5.05, 0, [0, 1, 0], 0.9, (R) => badge(R, b.id, 0.85, b.col), 0.45);
    C.glow(0, 5.05, 0, 2.0, glowOf(b.col, 0.16), 5);
  });
  S.circ(x, z, 1.6);
  // a standard in the badge's colours behind each monument
  const fx = x + s * 3.0, fz = [z - 3.5, z + 3.5, z - 1.5].find((q) => plan.walk(fx, q) > 1.2 && S.ok(fx, q, 0.6));
  if (fz === undefined) return;
  S.put(fx, fz, -s * 0.5, (K, C) => {
    standard(C, 8, mix(b.col, 0x302060, 0.25), { w: 1.4, len: 3.8, mark: badgeMark(b.id), markCol: 0xfff4dc, trim: P.goldPale });
    flagPole(C, 0, 8.6, 0, 2.6, 3.2, 1.2, [b.col, P.ivory, b.col], { fr: [0.4, 0.2, 0.4], pennant: true, pole: P.gold, r: 0.06 });
  });
  S.circ(fx, fz, 0.5);
}

export function buildAvenue(S, plan) {
  INDIGO.plinths.forEach(([x, z], i) => monument(S, plan, x, z, i));
  const ax = INDIGO.plaza[0], W = plan.avenue;
  const rows = [...new Set(INDIGO.plinths.map((p) => p[1]))].sort((a, b) => b - a);

  // twin pylons where the avenue begins
  const gz = rows[0] + 6.5;
  for (const s of [-1, 1]) {
    let x = ax + s * (W + 1.6), z = gz;
    if (s > 0) { x = ax + s * (W + 3.2); z = gz - 1.5; }
    pylon(S, x, z, s);
  }
  // lamps and standards down the southern stretch
  for (const s of [-1, 1]) for (const z of [S.gate.z - 8, S.gate.z - 17]) {
    const x = ax + s * (W + 1.4);
    if (S.edge(x, z) < -0.5 && !S.ok(x, z, 0.6)) continue;
    if (S.D.trailSet.d(x, z) < 1) continue;
    S.put(x, z, 0, (K, C) => standard(C, 7.5, P.indigo, { w: 1.4 }));
    S.circ(x, z, 0.5);
  }
  // hedges and cypresses outside the southern avenue
  for (const s of [-1, 1]) {
    const x = ax + s * (W + 2.6);
    for (let z = rows[0] + 9; z < S.gate.z - 5; z += 4.5) {
      if (S.D.trailSet.d(x, z) < 2.5 || !S.free(x, z, 1.2) || LAND.table(x, z) > -1.5) continue;
      S.fol.cypress(x, S.h(x, z), z, 6.5, 0.85); S.take(x, z, 1);
    }
  }
}

function pylon(S, x, z, s) {
  S.put(x, z, 0, (K, C) => {
    stone(K, P.stone); K.box(0, 0.2, 0, 3.2, 1.6, 3.2, { b: 0.1, ao: 0.3 });
    stone(K, P.cream); K.box(0, 1.15, 0, 2.8, 0.4, 2.8, { b: 0.08 });
    K.mat(P.ivory2, 'masonry'); K.box(0, 5.3, 0, 2.1, 8, 2.1, { b: 0.08, ao: 0.15 });
    for (let i = 0; i < 4; i++) {
      K.push(0, 0, 0, i * HP);
      glaze(K, P.indigoDeep); K.box(0, 5.4, 1.06, 1.2, 6.4, 0.05, { b: 0 });
      gold(K); for (const q of [-1, 1]) K.box(q * 0.65, 5.4, 1.08, 0.1, 6.6, 0.08, { b: 0 });
      for (let k = 0; k < (i ? 4 : 3); k++) K.extrude(starPts(0.4, 4, 0.35).map(([a, b]) => [a, b + 3.2 + k * 1.5]), 1.08, 1.16, { b: 0.02, back: false });
      K.pop();
    }
    stone(K); K.box(0, 9.5, 0, 2.7, 0.5, 2.7, { b: 0.08 });
    gold(K); K.box(0, 9.2, 0, 2.3, 0.18, 2.3, { b: 0.03 });
    stone(K, P.cream); K.box(0, 10.1, 0, 1.9, 0.8, 1.9, { b: 0.08 });
    bowl(C, 0, 10.5, 0, 1.0);
    K.push(0, 7.7, 1.2); crest(K, 0.42); K.pop();
    // banner arm reaching over the avenue
    gold(K); K.rod([-s * 1.0, 8.6, 0], [-s * 4.0, 8.6, 0], 0.08, 0.06, 6);
    K.ball(-s * 4.1, 8.6, 0, 0.16, 0.16, 0.16, 8, 6);
    banner(C, -s * 2.9, 8.5, 0, 1.7, 4.6, P.indigo, { amp: 0.25 });
  });
  S.rect(x, z, 1.6, 1.6, 0, 10);
}

// ---------------------------------------------------------------- fountains
function fluted(K, prof, n, amp, N) {
  const m = prof.length - 1;
  K.grid(N, m, (u, v) => { const a = u * TAU, [r, py, k = 1, w = 1] = prof[Math.round(v * m)], rr = r + amp * w * Math.cos(a * n); return [Math.cos(a) * rr, py, Math.sin(a) * rr, k]; }, { flip: true, su: 12, sv: 2 });
}
function tier(K, y, r, depth) {
  const N = seg(60, 30), pr = [];
  for (let i = 0; i <= 5; i++) { const t = i / 5; pr.push([r * (0.22 + 0.78 * Math.sin(t * HP)), y - depth * Math.cos(t * HP), 0.65 + t * 0.35, t]); }
  K.mat(P.ivory, 'plain');
  fluted(K, [...pr, [r + 0.08, y + 0.04, 1.05, 1], [r + 0.06, y + 0.13, 1.1, 1], [r - 0.1, y + 0.13, 1, 1], [r - 0.13, y - 0.1, 0.7, 1]], 10, r * 0.04, N);
  glaze(K); fluted(K, [2, 3, 4].map((i) => [pr[i][0] + 0.025, pr[i][1] - 0.02, 1, pr[i][3]]), 10, r * 0.04, N);
  gold(K); fluted(K, [[r * 0.97, y - 0.16, 1, 0.95], [r + 0.06, y - 0.1, 1, 1], [r + 0.07, y - 0.02, 1, 1]], 10, r * 0.04, N);
}

/** Tiered fountain standing in water at height wy. */
function fountain(S, x, y0, z, wy, k = 1) {
  const W = S.water, T1 = wy + 1.7 * k, R1 = 2.0 * k, T2 = T1 + 1.6 * k, R2 = 1.15 * k;
  const Pt = (a, d, y) => [x + Math.cos(a) * d, y0 + y, z + Math.sin(a) * d];
  S.put(x, z, 0, (K) => {
    stone(K, P.ivory2);
    K.lathe(0, wy - 0.3, 0, [[1.2, 0, 0.7], [1.15, 0.5], [0.95, 0.6], [0.9, 0.9], [0.6, 1.1, 0.9], [0.5, 1.5, 0.85], [0.7, 1.7, 0.75]].map(([a, b, q]) => [a * k, b * k + (b > 0 ? 0.2 : 0), q ?? 1]), seg(24, 14));
    glaze(K); K.lathe(0, wy + 0.55 * k, 0, [[0.95 * k, 0], [0.93 * k, 0.22 * k]], seg(24, 14));
    for (let i = 0; i < 4; i++) {
      K.push(0, wy, 0, (i / 4) * TAU + 0.78, 0, 0, k);
      K.mat(P.ivory, 'plain'); K.tube(curve([[0, 0, 1.5], [0, 0.5, 1.45], [0, 0.8, 1.0], [0, 1.2, 0.8], [0, 1.5, 1.2]], 10), (t) => 0.2 - t * 0.08, 7);
      gold(K); K.ball(0, 0.5, 1.62, 0.14, 0.14, 0.14, 8, 5);
      K.pop();
    }
    tier(K, T1, R1, 0.7 * k);
    K.mat(P.ivory2, 'plain'); K.lathe(0, T1 - 0.1, 0, [[0.6, 0, 0.8], [0.55, 0.3], [0.36, 0.45], [0.28, 0.8], [0.4, 1.0], [0.28, 1.2], [0.4, 1.5, 0.7]].map(([a, b, q]) => [a * k, b * k, q ?? 1]), 16);
    tier(K, T2, R2, 0.45 * k);
    gold(K); K.lathe(0, T2, 0, [[0.35 * k, 0], [0.3 * k, 0.3 * k], [0.14 * k, 0.5 * k], [0.3 * k, 0.75 * k], [0.32 * k, 0.85 * k], [0, 0.85 * k]], 12);
  }, y0);
  W.disc(x, y0 + T1 + 0.06, z, R1 - 0.08, { r0: 0.5 * k, seg: 36, rings: 4, depth: 0.5, petals: 0, ring: [[R2 + 0.3, 0.8, 0.3]], fountain: 1 });
  W.disc(x, y0 + T2 + 0.06, z, R2 - 0.08, { r0: 0.3 * k, seg: 28, rings: 3, depth: 0.4, petals: 0, ring: [[0.8 * k, 0.7, 0.3]], fountain: 1 });
  const curtain = (r, y, fall, reach, n, fill) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU, span = (TAU / n) * fill;
      W.sheet((u, v) => Pt(a0 + (u - 0.5) * span * (1 + v * 0.3), r + reach * Math.sqrt(v), y + 0.02 - fall * v * (0.3 + 0.7 * v)), r * span, fall, { kind: 2, nu: 3, nv: 6 });
    }
  };
  curtain(R1 + 0.1, T1 + 0.13, T1 + 0.15 - wy, 0.35, 10, 0.45);
  curtain(R2 + 0.1, T2 + 0.13, T2 - T1 + 0.1, 0.25, 10, 0.5);
  const top = T2 + 0.85 * k;
  W.plume(x, y0 + top, z, 1.6 * k, 0.07 * k, { pulse: 0.5, phase: x });
  for (let i = 0; i < 6; i++) W.jet(Pt((i / 6) * TAU, 0.1, top + 1.0 * k), Pt((i / 6) * TAU, 0.95 * k, T2 + 0.06), 1.1 * k, 0.025, { n: 12, seg: 4, taper: 2.2 });
  W.drops(x, y0 + top + 1.3 * k, z, 36, { up: 1.8, out: 1.0, spread: 0.1, size: 0.028, floor: y0 + T2 });
  for (let i = 0; i < 10; i++) W.drops(...Pt((i / 10) * TAU, R1 + 0.45, wy), 3, { up: 1.4, out: 0.6, spread: 0.3 });
  W.mist(x, y0 + wy + 0.5, z, 5, 1.1 * k, { spread: 2.4 * k, rise: 1, alpha: 0.1 });
  return R1 + 0.45;
}

/** Ornamental basin filling one pond cut-out. */
function basin(S, [x, z, rx, rz], idx) {
  const y0 = S.h(x, z), W = S.water, wy = 0.5, N = seg(72, 40);
  const rad = (a, o = 0) => { const ca = Math.cos(a), sa = Math.sin(a), r = 1 / Math.hypot(ca / rx, sa / rz); return r + o; };
  const ring = (prof, mat) => S.put(x, z, 0, (K) => {
    mat(K);
    K.grid(N, prof.length - 1, (u, v) => { const a = u * TAU, [o, y, k = 1] = prof[Math.round(v * (prof.length - 1))], r = rad(a, o); return [Math.cos(a) * r, y, Math.sin(a) * r, k]; }, { flip: true, su: 36, sv: 2 });
  }, y0);
  ring([[0.55, -0.2, 0.8], [0.55, 0.12], [0.48, 0.17], [0, 0.17]], (K) => stone(K, P.stone));
  ring([[0.2, 0.15, 0.8], [0.16, 0.4], [0.2, 0.62]], (K) => K.mat(P.ivory2, 'masonry'));
  ring([[0.19, 0.3], [0.215, 0.32], [0.215, 0.5], [0.19, 0.52]], (K) => glaze(K));
  ring([[0.225, 0.5], [0.225, 0.55]], (K) => gold(K));
  ring([[0.18, 0.6, 0.8], [0.32, 0.64, 0.9], [0.34, 0.74], [0.28, 0.8, 1.05], [-0.25, 0.8, 1.05], [-0.3, 0.74], [-0.3, 0.3, 0.6]], (K) => stone(K));

  const hit = fountain(S, x, y0, z, wy, 1.15);
  // side jets along the long axis
  for (const s of [-1, 1]) {
    const jx = x + s * rx * 0.66;
    S.put(jx, z, 0, (K) => { stone(K); K.lathe(0, 0.2, 0, [[0.6, 0, 0.8], [0.55, 0.45], [0.3, 0.6], [0.2, 0.8]], 12); gold(K); K.lathe(0, 1.0, 0, [[0.2, 0], [0.3, 0.15], [0.1, 0.3], [0, 0.35]], 10); }, y0);
    W.plume(jx, y0 + 1.3, z, 2.2, 0.08, { pulse: 0.8, phase: s + idx });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; W.jet([jx, y0 + 1.25, z], [jx + Math.cos(a) * 1.3, y0 + wy, z + Math.sin(a) * 1.3], 1.3, 0.035, { phase: i, pulse: 0.8, n: 12, seg: 4 }); }
    W.splash(jx, z, 1.5, 0.7);
    W.drops(jx, y0 + wy, z, 14, { up: 1.8, out: 0.8, spread: 1.2 });
  }
  // piers with urns and lamps
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU, r = rad(a), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    S.put(px, pz, Math.atan2(px - x, pz - z), (K) => {
      stone(K, P.ivory2); K.box(0, 0.5, 0, 0.8, 1.3, 0.8, { b: 0.06, ao: 0.2 });
      stone(K); K.box(0, 1.2, 0, 0.95, 0.15, 0.95, { b: 0.04 });
      glaze(K); c.disc(K, 0, 0.65, 0.39, 0.26, 0.04, 14, 0); gold(K); K.torus(0, 0.65, 0.43, 0.26, 0.04, 14, 4);
      if (i % 2) { const y = urn(K, 0, 1.27, 0, 0.9); bush(K, 0, y + 0.15, 0, 0.42, { n: 2, flowers: BLOOMS[(i + idx) % 4], nf: 9, fs: 0.11 }); }
      else { K.mat(P.iron, 'plain', FX.gloss); K.cyl(0, 1.27, 0, 0.12, 0.06, 0.6, 8); globe(K, 0, 2.12, 0, 0.22); }
    }, y0);
    // rim jets leaping inward
    const b = (i / 8) * TAU, e = rad(b, -0.35), t = 3.3;
    if (Math.abs(Math.cos(b)) > 0.9) continue;
    W.jet([x + Math.cos(b) * e, y0 + 0.7, z + Math.sin(b) * e], [x + Math.cos(b + 0.3) * t, y0 + wy, z + Math.sin(b + 0.3) * t], 1.5, 0.04, { phase: i * 0.8, pulse: 1.2, n: 12, seg: 4 });
  }
  W.disc(x, y0 + wy, z, rx, { rad: (a) => rad(a, -0.25), r0: 1.2, seg: N, rings: 12, depth: 0.85, petals: 0.5, ring: [[hit, 0.85, 0.45], [3.4, 0.4, 0.3]], fountain: 1 });
  for (let i = 0; i < 4; i++) W.koi(x, y0 + wy, z, HP, rx * (0.55 + i * 0.07), rz * (0.68 + (i % 2) * 0.1));
  for (let i = 0; i < qn(7); i++) { const a = 0.6 + i * 1.9 + idx, r = rad(a, -1.1); if (Math.abs(Math.cos(a)) < 0.85) S.add('lily', x + Math.cos(a) * r, z + Math.sin(a) * r, 0.9, { y: y0 + wy }); }
  S.take(x, z, rx + 1);
}

// ---------------------------------------------------------------- plaza
function parterre(S, x, z, r, pal, kind = 'cone') {
  S.put(x, z, 0, (K) => {
    const n = seg(28, 16);
    K.mat(P.ivory2, 'masonry'); K.lathe(0, -0.3, 0, [[r, 0, 0.8], [r, 0.75]], n);
    glaze(K); K.lathe(0, 0.18, 0, [[r + 0.02, 0], [r + 0.02, 0.16]], n);
    stone(K); K.lathe(0, 0.42, 0, [[r, 0], [r + 0.1, 0.04], [r + 0.1, 0.16], [r - 0.25, 0.18], [r - 0.28, 0.05]], n);
    K.mat(0x6a4a38, 'soil'); K.lathe(0, 0.5, 0, [[r - 0.25, 0], [0, 0.1]], n);
  });
  const y = S.h(x, z) + 0.5, m = Math.round(r * 5);
  for (let i = 0; i < m; i++) { const a = (i / m) * TAU; S.fol.ball(x + Math.cos(a) * (r - 0.65), y + 0.2, z + Math.sin(a) * (r - 0.65), 0.45, { bloom: pal, nb: 0.3, pal: 7 }); }
  if (kind === 'cone') S.fol.cone(x, y, z, r * 0.45, r * 1.9, { pal: 5 });
  else if (kind === 'tree') { S.fol.ball(x, y + 0.2, z, r * 0.5, { bloom: pal, nb: 0.25 }); S.add(pal === BLOOMS[1] ? 'ginkgo' : 'blossom', x, z, 0.75, { y }); }
  else { S.fol.ball(x, y + 0.5, z, r * 0.5); S.fol.ball(x, y + 0.5 + r * 0.65, z, r * 0.3); }
  S.circ(x, z, r);
}

export function buildPlaza(S, plan) {
  const [px, pz, pr] = plan.plaza;
  INDIGO.ponds.forEach((p, i) => basin(S, p, i));

  // parterres in the southern quarters, clear of every walking line
  for (const s of [-1, 1]) {
    parterre(S, px + s * 15.5, pz + 9.5, 2.3, BLOOMS[s < 0 ? 0 : 1], 'cone');
    // standards ringing the plaza
    for (const a of [0.62, 1.05, 2.2, 2.62]) {
      const x = px + s * Math.sin(a) * (pr + 1.0), z = pz - Math.cos(a) * (pr + 1.0);
      if (!S.ok(x, z, 0.8) || plan.formal(x, z) < 0.3) continue;
      S.put(x, z, face(x, z, px, pz), (K, C) => {
        standard(C, 8, a < 1.5 ? P.indigo : P.indigoDeep, { w: 1.5, len: 4 });
        flagPole(C, 0, 8.6, 0, 2.8, 3.6, 1.4, [P.indigo, P.gold, P.ivory], { fr: [0.45, 0.2, 0.35], swallow: true, pole: P.gold, r: 0.06 });
      });
      S.circ(x, z, 0.5);
    }
  }
  // curved flower beds in the northern quarters
  for (const s of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 8; i++) { const a = 0.72 + (i / 8) * 0.5; pts.push([px + s * Math.sin(a) * 17.6, pz - Math.cos(a) * 17.6]); }
    if (!pts.every(([x, z]) => S.ok(x, z, 0.8))) continue;
    const { K } = S.at(...pts[0]);
    stone(K, P.ivory2); K.sweep(pts.map(([x, z]) => [x, S.h(x, z) + 0.15, z]), [[-0.8, -0.6, 0.8], [0.8, -0.6, 0.8], [0.8, 0.3], [0.7, 0.4], [-0.7, 0.4], [-0.8, 0.3]]);
    const g = S.fol.ground; S.fol.ground = (x, z) => g(x, z) + 0.45;
    S.fol.hedge(pts.slice(1, -1), { h: 0.7, w: 0.55, bloom: BLOOMS[s < 0 ? 2 : 3], pal: 7 });
    S.fol.ground = g;
    for (let i = 0; i < pts.length - 1; i += 2) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 2]; S.A.rect((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 0.3, 0.8, Math.atan2(-(z1 - z0), x1 - x0)); S.take(x0, z0, 1.2); }
    S.take(...pts[8], 1.2);
  }

  // forecourt: braziers and planted beds before the League
  const [fx, fz, , fd] = plan.fore;
  for (const s of [-1, 1]) {
    const bx = fx + s * 9.5, bz = fz + fd + 1.2;
    if (S.ok(bx, bz, 1)) { S.put(bx, bz, 0, (K, C) => brazier(C, 1.15)); S.circ(bx, bz, 0.95); }
    parterre(S, fx + s * 23.5, fz - 1.5, 2.2, BLOOMS[s < 0 ? 3 : 2], 'tree');
    // lamps along the cross walk
    for (const v of [-1, 1]) {
      const x = px + s * 22.5, z = plan.cross[1] + v * (plan.cross[3] + 0.9);
      if (!S.ok(x, z, 0.5) || plan.formal(x, z) < 0.2) continue;
      S.put(x, z, 0, (K) => lamp(K)); S.circ(x, z, 0.3);
    }
  }
  // benches facing the basins
  for (const [x, z, rx, rz] of INDIGO.ponds) for (const a of [-1.2, 1.9, -2.2, 1.1]) {
    const bx = x + Math.cos(a) * (rx + 4.3), bz = z + Math.sin(a) * (rz + 4.3);
    if (!S.ok(bx, bz, 1.2) || plan.d(bx, bz) < 0.4) continue;
    const ry = face(bx, bz, x, z);
    S.put(bx, bz, ry, (K) => bench(K, 0xb07a50)); S.rect(bx, bz, 1, 0.35, ry);
  }
}
