import { rng } from '../../../../../core.js';
import { along } from '../../../../geo.js';
import { lantern } from '../../../../../hd/town/parts.js';
import { barrel, crate, bench } from '../../../../../hd/town/props.js';
import { FX, CFX, P, BLOOMS, TAU, seg, qn, c, curve, stone, gold, glaze, finial, lamp, column, crest, face, INDIGO, LAND } from './kit.js';

// The supply stall, the lookout on Painters' Ledge and the garden walk.

// ---------------------------------------------------------------- stall
function potion(K, x, y, z, col) {
  K.mat(col, 'plain', FX.gloss); K.lathe(x, y, z, [[0.07, 0], [0.09, 0.05], [0.09, 0.2], [0.04, 0.26], [0.04, 0.3]], 8);
  K.mat(0xf4f4f4, 'plain'); K.box(x + 0.02, y + 0.34, z, 0.12, 0.07, 0.06, { b: 0.01 });
  K.lathe(x, y + 0.08, z, [[0.095, 0], [0.095, 0.08]], 8);
}

export function buildStall(S) {
  const { x, z, ry } = INDIGO.stall, clerk = INDIGO.spots.clerk;
  const fx = Math.sin(ry), fz = Math.cos(ry);
  // the counter stands just behind the clerk
  const gap = clerk ? (clerk[0] - x) * fx + (clerk[1] - z) * fz : 2.5;
  const front = Math.max(0.6, gap - 1.0), hw = 3.0, dep = 3.2, back = front - dep, mid = front - dep / 2;
  const W = (a, b) => [x + a * fz + b * fx, z - a * fx + b * fz];
  S.put(x, z, ry, (K, C) => {
    stone(K, P.stone); K.box(0, -0.1, mid, hw * 2 + 0.8, 0.5, dep + 0.8, { b: 0.06 });
    // back and side walls
    K.mat(P.ivory2, 'plaster'); K.box(0, 1.7, back + 0.1, hw * 2, 3.2, 0.25, { ao: 0.2 });
    for (const s of [-1, 1]) {
      K.mat(P.ivory2, 'plaster'); K.box(s * hw, 0.7, mid, 0.25, 1.2, dep, { ao: 0.2 });
      glaze(K); K.box(s * (hw + 0.13), 0.75, mid, 0.04, 0.5, dep - 0.6, { b: 0 });
      for (const q of [front, back]) {
        stone(K); K.box(s * hw, 1.75, q, 0.4, 3.4, 0.4, { b: 0.05, ao: 0.2 });
        gold(K); K.box(s * hw, 3.2, q, 0.52, 0.2, 0.52, { b: 0.03 }); K.box(s * hw, 0.3, q, 0.52, 0.3, 0.52, { b: 0.03 });
      }
      stone(K); K.box(s * hw, 1.35, mid, 0.36, 0.12, dep, { b: 0.03 });
    }
    // counter
    glaze(K); K.box(0, 0.6, front - 0.3, hw * 2 - 0.4, 1.0, 0.6, { b: 0.04, ao: 0.2 });
    K.mat(P.wood, 'wood'); K.box(0, 1.15, front - 0.3, hw * 2 - 0.2, 0.12, 0.85, { b: 0.03 });
    gold(K); K.box(0, 0.95, front + 0.01, hw * 2 - 0.4, 0.07, 0.04, { b: 0 });
    for (const u of [-1.8, 0, 1.8]) c.ballBadge(K, u, 0.58, front, 0.22, { rim: P.gold, d: 0.04 });
    // shelves of goods
    const cols = [0xb060e0, 0xf08a40, 0xf070b0, 0x50b0f0, 0x60c070];
    for (let r = 0; r < 3; r++) {
      const y = 1.1 + r * 0.65;
      K.mat(P.wood, 'wood'); K.box(0, y, back + 0.45, hw * 2 - 0.6, 0.08, 0.5, { b: 0.02 });
      for (let i = 0; i < 12; i++) {
        const u = -2.4 + i * 0.44;
        if (r === 1) c.pokeBall(K, u, y + 0.17, back + 0.5, 0.13, { top: [0xe8402f, 0x3a70e0, 0x3a3a44][Math.floor(i / 4)] });
        else potion(K, u, y + 0.04, back + 0.5, cols[(Math.floor(i / 3) + r) % 5]);
      }
    }
    // goods on the counter
    for (const s of [-1, 1]) {
      K.mat(P.woodDark, 'wood'); K.box(s * 1.7, 1.25, front - 0.3, 1.3, 0.08, 0.55, { b: 0.02 });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
        if (s < 0) c.pokeBall(K, s * 1.7 - 0.45 + i * 0.3, 1.4, front - 0.42 + j * 0.26, 0.11, { top: j ? 0x3a3a44 : 0x3a70e0 });
        else potion(K, s * 1.7 - 0.45 + i * 0.3, 1.29, front - 0.42 + j * 0.26, cols[(i + j) % 5]);
      }
    }
    for (let i = 0; i < 3; i++) { K.push(-0.5 + i * 0.5, 1.36, front - 0.3, 0.3 * i); c.gem(K, [[0, -0.14], [0.12, 0], [0, 0.14], [-0.12, 0]], 0.06, 0xffd860, CFX.lamp); K.pop(); }
    // roof
    stone(K); K.box(0, 3.55, mid, hw * 2 + 0.7, 0.35, dep + 0.7, { b: 0.06 });
    gold(K); K.box(0, 3.36, mid, hw * 2 + 0.6, 0.1, dep + 0.6, { b: 0.02 });
    K.push(0, 0, mid);
    c.hipRoof(K, hw + 0.6, dep / 2 + 0.6, 3.8, 1.7, { col: P.roof, alt: P.roof2, ridge: P.gold, trim: P.gold, under: P.roofDark, tw: 0.6, step: 0.45, rr: 0.1 });
    K.pop();
    for (const s of [-1, 1]) finial(K, s * 1.4, 5.5, mid, 0.9);
    K.push(0, 0, front + 0.3);
    c.awning(C, 0, hw * 2 - 0.2, 3.3, 1.7, 0.55, P.indigo, 0xfff4e0, { arm: P.gold });
    K.pop();
    // sign over the eave
    K.push(0, 0, front + 0.75);
    c.sign(C, 'LEAGUE SUPPLIES', 0, 4.25, 0, 4.4, 0.8, { bg: '#2a2470', fg: '#ffd870', edge: '#e0aa40', style: 'serif', size: 0.75, track: 0.06, frame: P.gold, f: 0.08 });
    c.ballBadge(K, 0, 5.15, 0.02, 0.38, { rim: P.gold, top: 0x3a70e0 });
    K.pop();
    for (const s of [-1, 1]) { gold(K); K.rod([s * 2.5, 3.4, front + 0.2], [s * 2.5, 2.9, front + 0.2], 0.02, 0.02, 4); lantern(K, s * 2.5, 2.65, front + 0.2, 1.3, P.goldDeep); }
    // stores beside the stall
    K.push(hw + 1.0, 0, mid - 0.4, 0.2); crate(K, 0.9); K.pop();
    K.push(hw + 1.1, 0.9, mid - 0.4, -0.3); crate(K, 0.65); K.pop();
    K.push(hw + 0.9, 0, mid + 0.7); barrel(K, 0.9); K.pop();
    K.push(hw + 1.8, 0, mid + 0.3); barrel(K, 0.8); K.pop();
    K.push(-hw - 0.9, 0, back + 0.6); barrel(K, 0.9); K.pop();
  });
  const [cx, cz] = W(0, mid); S.rect(cx, cz, hw + 0.3, dep / 2 + 0.3, ry, 5);
  const [sx, sz] = W(hw + 1.3, mid); S.rect(sx, sz, 0.9, 1.1, ry);
  const [bx, bz] = W(-hw - 0.9, back + 0.6); S.circ(bx, bz, 0.4);
  S.take(cx, cz, 4.5);
}

// ---------------------------------------------------------------- lookout
function painting(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#3a78d8'); sky.addColorStop(0.6, '#bfe0f8'); sky.addColorStop(1, '#fff0e0');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const peak = (x, y, s, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x - s, h * 0.7); g.lineTo(x, y); g.lineTo(x + s, h * 0.7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - s * 0.3, y + (h * 0.7 - y) * 0.3); g.lineTo(x, y); g.lineTo(x + s * 0.3, y + (h * 0.7 - y) * 0.3); g.fill(); };
  peak(w * 0.3, h * 0.2, w * 0.3, '#6a70b0'); peak(w * 0.68, h * 0.3, w * 0.28, '#8088c0');
  g.fillStyle = '#fffaf4'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc((i / 11) * w, h * (0.72 + (i % 3) * 0.06), h * 0.13, 0, 7); g.fill(); }
  g.fillRect(0, h * 0.8, w, h * 0.2);
  g.fillStyle = '#f0c050'; g.beginPath(); g.arc(w * 0.85, h * 0.18, h * 0.08, 0, 7); g.fill();
}

function easel(C) {
  const { K } = C;
  K.mat(P.wood, 'wood');
  for (const s of [-1, 1]) K.beam([s * 0.5, 0, 0.2], [s * 0.08, 2.0, -0.05], 0.06, 0.06);
  K.beam([0, 0, -0.7], [0, 1.9, -0.08], 0.06, 0.06);
  K.box(0, 0.95, 0.14, 1.3, 0.06, 0.16);
  K.push(0, 1.45, 0.1, 0, -0.12);
  K.mat(0xf4ecdc, 'cloth'); K.box(0, 0, 0, 1.3, 0.95, 0.05, { b: 0.01 });
  C.text('painting', 0, 0, 0.03, 1.24, 0.9, { art: painting, id: 'painting' }, 180);
  K.pop();
  // stool and paint box
  K.mat(P.woodDark, 'wood'); K.box(0.95, 0.2, 0.3, 0.5, 0.4, 0.35, { b: 0.03 });
  [0xe84040, 0xf0c040, 0x4080e0, 0x50b060].forEach((col, i) => { K.mat(col, 'plain', FX.gloss); K.cyl(0.8 + (i % 2) * 0.25, 0.4, 0.22 + (i >> 1) * 0.16, 0.07, 0.07, 0.1, 8); });
}

function telescope(K) {
  stone(K, P.cream); K.lathe(0, -0.2, 0, [[0.45, 0, 0.8], [0.42, 0.4], [0.2, 0.55], [0.14, 1.3], [0.22, 1.4], [0, 1.45]], 10);
  gold(K); K.cyl(0, 1.2, 0, 0.06, 0.06, 0.3, 8);
  K.push(0, 1.55, 0, 0, -0.12);
  gold(K, P.goldDeep); K.rod([0, 0, -0.6], [0, 0, 0.7], 0.09, 0.15, 12, { bottom: true });
  gold(K); for (const q of [-0.5, 0.1, 0.65]) K.rod([0, 0, q], [0, 0, q + 0.08], 0.12 + (q + 0.6) * 0.04, 0.12 + (q + 0.6) * 0.04, 12);
  K.mat(0x80c0ff, 'plain', CFX.dome); K.rod([0, 0, 0.73], [0, 0, 0.75], 0.13, 0.13, 12);
  K.pop();
}

export function buildLookout(S, plan) {
  const [x, z, r] = plan.look, t = S.D.trails.find((q) => q.kind === 'spur');
  const entry = t ? Math.atan2(t.raw[0][1] - z, t.raw[0][0] - x) : 0;
  const out = entry + Math.PI; // direction of the view
  const at = (a, d) => [x + Math.cos(a) * d, z + Math.sin(a) * d];
  // an open crescent of columns framing the view, crowned by an architrave
  const n = 6, span = 2.5, R = r + 0.5, H = 4.6, y0 = S.h(x, z);
  const cols = Array.from({ length: n }, (_, i) => at(out - span / 2 + (i / (n - 1)) * span, R));
  const C = S.at(x, z), { K } = C;
  for (const [cx, cz] of cols) {
    stone(K, P.stone); K.box(cx, y0 - 1.5, cz, 1.1, 4.4, 1.1, { b: 0.06, ao: 0.3 });
    column(K, cx, y0 + 0.7, cz, 0.28, H - 0.7, { lite: true });
    S.circ(cx, cz, 0.5);
  }
  const arc = Array.from({ length: 21 }, (_, i) => at(out - span / 2 - 0.08 + (i / 20) * (span + 0.16), R));
  const prof = (w, h) => [[-w, -h, 0.8], [w, -h, 0.8], [w, h], [-w, h]];
  stone(K); K.sweep(arc.map(([a, b]) => [a, y0 + H + 0.3, b]), prof(0.42, 0.3));
  glaze(K, P.indigoDeep); K.sweep(arc.map(([a, b]) => [a, y0 + H + 0.3, b]), prof(0.44, 0.14));
  gold(K); K.sweep(arc.map(([a, b]) => [a, y0 + H + 0.66, b]), prof(0.52, 0.07));
  stone(K); K.sweep(arc.map(([a, b]) => [a, y0 + H + 0.85, b]), prof(0.58, 0.12));
  // flowering garlands between the columns
  for (let i = 0; i < n - 1; i++) {
    const [ax, az] = cols[i], [bx, bz] = cols[i + 1], pts = [];
    for (let k = 0; k <= 6; k++) { const u = k / 6; pts.push([ax + (bx - ax) * u, y0 + H - 0.1 - Math.sin(u * Math.PI) * 0.7, az + (bz - az) * u]); }
    S.fol.wrap(pts, 0.18, { bloom: BLOOMS[i % 2 ? 0 : 2], nb: 0.3, size: 0.4 });
  }
  for (const i of [0, n - 1]) finial(K, cols[i][0], y0 + H + 0.95, cols[i][1], 1.4);
  const [mx, mz] = at(out, R);
  K.push(mx, y0 + H + 2.0, mz, face(mx, mz, x, z)); crest(K, 0.6); K.pop();
  stone(K); K.push(mx, y0 + H + 1.3, mz, face(mx, mz, x, z)); K.box(0, 0, -0.15, 1.6, 0.8, 0.5); K.pop();
  // bastion under the crescent
  K.mat(P.stone, 'masonry'); K.us *= 0.6;
  K.lathe(x, y0 - 12, z, [[r - 2, 0, 0.6], [r + 0.6, 8, 0.85], [r + 1.2, 11.2], [r + 1.2, 11.98], [r - 0.3, 12.02]], seg(40, 24), { a0: out - 2.2, arc: 4.4 });

  for (let i = 0; i <= 10; i++) S.mow(...at(out - 1.8 + i * 0.36, r), 2.2);

  // telescope and the painter's easel
  const [tx, tz] = at(out - 0.25, r - 1.3);
  if (S.ok(tx, tz, 0.3)) { S.put(tx, tz, face(x, z, tx, tz), telescope); S.circ(tx, tz, 0.4); }
  const pt = INDIGO.spots.painter;
  if (pt) {
    // beside the painter, clear of the spot itself
    let best = null, score = -1e9;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU, [ex, ez] = at(a, r - 1.5), d = Math.hypot(ex - pt[0], ez - pt[1]);
      const sc = Math.hypot(ex - x, ez - z) - d * 0.5 - Math.max(0, 1.2 - Math.abs(Math.atan2(Math.sin(a - entry), Math.cos(a - entry)))) * 10;
      if (S.ok(ex, ez, 0.5) && sc > score) { score = sc; best = [ex, ez]; }
    }
    if (best) { S.put(best[0], best[1], face(best[0], best[1], x, z), (K, C2) => easel(C2)); S.circ(best[0], best[1], 0.55); }
  }
  for (const s of [-1, 1]) {
    const [bx, bz] = at(out + s * 1.75, r - 1.2);
    if (S.ok(bx, bz, 0.8)) { const ry = face(x, z, bx, bz); S.put(bx, bz, ry, (K) => bench(K, 0xb07a50)); S.rect(bx, bz, 1, 0.35, ry); }
  }
}

// ---------------------------------------------------------------- garden walk
function arch(S, x, z, ry, pal, span = 2.3, h = 2.6) {
  const ca = Math.cos(ry), sa = Math.sin(ry), y0 = S.h(x, z);
  const W = (a, y, b = 0) => [x + a * ca + b * sa, y0 + y, z - a * sa + b * ca];
  const path = (b) => { const p = [[-span, 0, b], [-span, h, b]]; for (let i = 1; i < 12; i++) { const a = Math.PI - (i / 12) * Math.PI; p.push([Math.cos(a) * span, h + Math.sin(a) * span * 0.7, b]); } p.push([span, h, b], [span, 0, b]); return p; };
  S.put(x, z, ry, (K) => {
    for (const s of [-1, 1]) { stone(K, P.cream); K.box(s * span, 0.2, 0, 0.6, 1.0, 1.0, { b: 0.05, ao: 0.25 }); stone(K); K.box(s * span, 0.75, 0, 0.7, 0.12, 1.1, { b: 0.03 }); }
    K.mat(P.ivory, 'plain', CFX.enamel);
    for (const b of [-0.35, 0.35]) K.tube(path(b), 0.06, 5);
    const A = path(-0.35), B = path(0.35);
    gold(K); for (let i = 1; i < A.length - 1; i++) K.rod(A[i], B[i], 0.035, 0.035, 4, { top: false });
    finial(K, 0, h + span * 0.7, 0, 0.8);
  }, y0);
  S.fol.wrap(path(0).map(([a, y]) => W(a, Math.max(0.9, y))), 0.32, { bloom: pal, nb: 0.28 });
  for (const s of [-1, 1]) { const [px, , pz] = W(s * span, 0); S.circ(px, pz, 0.4); }
}

/** Round temple in the garden enclosed by the walk. */
function temple(S, x, z, ry) {
  const r = 3.4, H = 4.2;
  S.put(x, z, ry, (K, C) => {
    const n = seg(32, 20);
    stone(K, P.stone); K.lathe(0, -1.5, 0, [[r + 1.2, 0, 0.7], [r + 1.2, 1.8], [r + 0.8, 1.85], [r + 0.8, 2.15], [r + 0.4, 2.2], [r + 0.4, 2.5], [0, 2.5]], n);
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; column(K, Math.cos(a) * r, 1.0, Math.sin(a) * r, 0.26, H, { lite: true }); }
    const y = 1 + H;
    stone(K); K.lathe(0, y, 0, [[r - 0.4, 0, 0.7], [r + 0.45, 0, 0.8], [r + 0.5, 0.8], [r + 0.8, 1.0], [r + 0.8, 1.25], [r, 1.3]], n);
    K.lathe(0, y, 0, [[0, 0, 0.7], [r, 0, 0.7]], n);
    glaze(K, P.indigoDeep); K.lathe(0, y + 0.25, 0, [[r + 0.52, 0], [r + 0.53, 0.4]], n);
    c.dome(K, 0, y + 1.35, 0, r + 0.4, 3.2, { col: P.roof, ribs: 8, rib: P.gold, rw: 0.09, base: P.gold, point: 0.3 });
    finial(K, 0, y + 4.4, 0, 2.2);
    // a gilded trophy inside
    stone(K, P.ivory2); K.box(0, 1.6, 0, 1.2, 1.2, 1.2, { b: 0.06 });
    gold(K); K.lathe(0, 2.2, 0, [[0.4, 0], [0.35, 0.12], [0.12, 0.3], [0.1, 0.6], [0.45, 0.9], [0.55, 1.5], [0.48, 1.5], [0, 1.1, 0.6]], 14);
    for (const s of [-1, 1]) K.tube(curve([[s * 0.4, 2.95, 0], [s * 0.85, 3.2, 0], [s * 0.8, 3.55, 0], [s * 0.52, 3.55, 0]], 8), 0.05, 5);
    C.glow(0, 3.3, 0, 2.2, [0.2, 0.14, 0.05], 6);
  });
  S.circ(x, z, r + 1);
  S.mow(x, z, r + 1);
}

export function buildWalk(S, plan) {
  const t = S.D.trails.find((q) => q.kind === 'loop'); if (!t) return;
  const P2 = (u, off) => along(t.pts, u, off);
  // which side faces outward
  const mid = P2(0.5, 0), o1 = P2(0.5, 3), outward = Math.hypot(o1.x, o1.z - 15) > Math.hypot(mid.x, mid.z - 15) ? 1 : -1;

  // a run of flowering arches
  [0.2, 0.235, 0.27, 0.62, 0.655, 0.69].forEach((u, i) => {
    const p = P2(u, 0);
    if (!S.clear(p.x, p.z, 2.5) || plan.formal(p.x, p.z) < 3) return;
    arch(S, p.x, p.z, p.fwd, BLOOMS[i < 3 ? 1 : 2]);
  });
  // lamps and benches
  for (let i = 0; i < 12; i++) {
    const u = 0.12 + i * 0.068, side = i % 2 ? outward : -outward, p = P2(u, side * 2.6);
    if (!S.ok(p.x, p.z, 2.0) || plan.formal(p.x, p.z) < 1.5) continue;
    if (i % 3 === 1 && side !== outward) { S.put(p.x, p.z, p.yaw, (K) => bench(K, 0xb07a50)); S.rect(p.x, p.z, 1, 0.35, p.yaw); }
    else { S.put(p.x, p.z, p.fwd, (K) => lamp(K, 3.2, false)); S.circ(p.x, p.z, 0.3); }
  }
  // flower borders along both sides
  const n = qn(150), R = rng(311);
  for (let i = 0; i < n; i++) {
    const u = 0.08 + (i / n) * 0.86, side = i % 2 ? 1 : -1, p = P2(u, side * (2.3 + R() * 1.6));
    if (plan.d(p.x, p.z) < 0.4 || !S.ok(p.x, p.z, 0.2) || LAND.table(p.x, p.z) > -1.2) continue;
    S.add('flowers', p.x, p.z, 0.9 + R() * 0.5, { tint: [1, 4, 0, 3, 7, 4][Math.floor(u * 9) % 6] });
  }
  // temple in the enclosed garden
  for (const [x, z] of [[27, 40.5], [25, 40], [29, 40]]) if (S.edge(x, z) > 3.5 && LAND.table(x, z) < -4) { temple(S, x, z, face(x, z, 30, 50)); break; }
}
