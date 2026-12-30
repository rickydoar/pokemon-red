import { noise, smooth, lerp } from '../../../../../core.js';
import { bush, flower, FLOWERS } from '../../../../../hd/town/parts.js';
import { balustrade, slab, column, dome, rock } from '../../../../../hd/world/civic/common.js';
import { ROUTE23, SCENERY } from '../../layout/route23.js';
import { L, LOW, seg, count, mul, mix, gold, stone, masonry, prism, HP, TAU, wedges, finial, lampHead, inlay, standard, fireBowl } from './kit.js';
import { pedestal, guardian } from './statues.js';

// The stone bridge over the lake and the islet east of it.

export function buildBridge(B) {
  const { x, z0, z1, hw, y } = ROUTE23.bridge, zc = (z0 + z1) / 2, half = (z1 - z0) / 2, wy = B.WATER_Y;
  // stretch of deck that stands over water
  let wet = 0; while (wet < half && SCENERY.shore(x, zc + wet) < 1.5) wet += 0.25;
  const spans = 3, span = (wet * 2) / spans, out = hw + 0.55, pier = 0.55;

  B.landmark('bridge', x, 0, zc, 0, (C) => {
    const { K } = C;
    // ---- deck ----
    stone(K, 0xa89c8a); K.box(0, y - 0.2, 0, out * 2, 0.36, half * 2, { b: 0.04 });
    const rows = Math.round((half * 2) / (LOW ? 1.6 : 1.0)), rl = (half * 2) / rows;
    for (let j = 0; j < rows; j++) {
      const zz = -half + (j + 0.5) * rl, n = 5, w = (hw * 2) / n, off = j % 2 ? 0.5 : 0;
      for (let i = -1; i < n; i++) {
        const a = Math.max(-hw, -hw + (i + off) * w), b = Math.min(hw, -hw + (i + 1 + off) * w);
        if (b - a < 0.1) continue;
        const mid = Math.abs((a + b) / 2) < 0.6;
        K.mat(K.vary(mid ? 0xc9a98a : 0xd8ccb4, 0.07, 0.03), 'stone');
        K.box((a + b) / 2, y - 0.03, zz, b - a - 0.04, 0.08, rl - 0.04, { b: LOW ? 0 : 0.02, skip: 'y' });
      }
    }
    gold(K); for (const s of [-1, 1]) K.box(s * 0.56, y + 0.012, 0, 0.08, 0.02, half * 2, { b: 0 });
    // compass inlay at mid span
    K.mat(L.roofD, 'stone'); inlay(K, 0, y + 0.025, 0, 0, 1.9, 32);
    gold(K); inlay(K, 0, y + 0.03, 0, 1.8, 1.95, 32);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, l = i % 2 ? 1.0 : 1.6, P = (t, r) => [Math.cos(t) * r, y + 0.032, Math.sin(t) * r];
      K.mat(i % 2 ? L.pale : L.gold, 'stone'); K.face([P(a, 0), P(a - 0.39, 0.55), P(a, l)], [0, 1, 0]);
      K.mat(i % 2 ? L.red : 0xb8862e, 'stone'); K.face([P(a, 0), P(a, l), P(a + 0.39, 0.55)], [0, 1, 0]);
    }
    // threshold slabs where the deck meets the banks
    for (const e of [-1, 1]) { stone(K, L.pale); K.box(0, y - 0.2, e * (half + 0.3), out * 2, 0.42, 0.7, { b: 0.04 }); }

    // ---- arches ----
    const crown = y - 0.4, spring = wy - 0.1, ar = span / 2 - pier;
    for (const s of [-1, 1]) {
      K.push(s * (out - 0.05), 0, 0, s * HP);
      for (let i = 0; i < spans; i++) {
        const cx = -wet + (i + 0.5) * span;
        K.push(cx, 0, 0);
        const pts = [[-span / 2, wy - 4], [-span / 2, y - 0.3], [span / 2, y - 0.3], [span / 2, wy - 4], [ar, wy - 4]];
        for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI; pts.push([Math.cos(a) * ar, spring + Math.sin(a) * (crown - spring)]); }
        pts.push([-ar, wy - 4]);
        masonry(K, L.warm, 0.8); K.extrude(pts, -out + 0.05, 0, { b: 0, ks: 0.4, back: false, smooth: 0.8 });
        wedges(K, ar, spring, 0, 0.28, 0.14, L.pale, { n: 15, rise: crown - spring });
        K.pop();
      }
      // string course
      stone(K, L.pale); K.box(0, y - 0.14, 0.12, half * 2, 0.26, 0.36, { b: 0.05 });
      gold(K); K.box(0, y - 0.3, 0.1, wet * 2, 0.07, 0.24, { b: 0 });
      K.pop();
      // abutments
      for (const e of [-1, 1]) { masonry(K, L.warm, 0.8); K.box(s * (out / 2), y - 1.6, e * (wet + (half - wet) / 2), out, 2.6, half - wet, { b: 0.05, ao: 0.4 }); }
    }

    // ---- parapets, piers and lamps ----
    for (const s of [-1, 1]) {
      const px = s * (hw + 0.25);
      for (let i = 0; i < spans; i++) balustrade(K, [px, y, -wet + i * span + 0.5], [px, y, -wet + (i + 1) * span - 0.5], 0.95, L.pale);
      for (let i = 0; i <= spans; i++) {
        const pz = -wet + i * span, end = i === 0 || i === spans;
        // cutwater
        if (!end) {
          masonry(K, L.dark, 0.8);
          slab(K, [[s * (out - 0.2), pz - 0.8], [s * (out + 0.9), pz - 0.6], [s * (out + 1.6), pz], [s * (out + 0.9), pz + 0.6], [s * (out - 0.2), pz + 0.8]], wy - 4, y - 0.1, { b: 0.05 });
          stone(K, L.pale); slab(K, [[s * (out - 0.2), pz - 0.9], [s * (out + 0.95), pz - 0.68], [s * (out + 1.72), pz], [s * (out + 0.95), pz + 0.68], [s * (out - 0.2), pz + 0.9]], y - 0.15, y + 0.05, { b: 0.04 });
        }
        const w = end ? 1.1 : 0.95, h = end ? 2.0 : 1.5, bx = px + s * 0.25;
        stone(K, L.stone); K.box(bx, y + h / 2 - (end ? 0.6 : 0), pz, w, h + (end ? 1.2 : 0), w, { b: 0.06, ao: 0.25 });
        stone(K, L.pale); K.box(bx, y + h + 0.08, pz, w + 0.25, 0.2, w + 0.25, { b: 0.05 });
        gold(K); K.box(bx, y + h - 0.25, pz, w + 0.06, 0.1, w + 0.06, { b: 0.02 });
        if (end) fireBowl(B, K, bx, y + h + 0.18, pz, 0.55);
        else { stone(K, L.pale); prism(K, bx, y + h + 0.18, pz, [[0.45, 0], [0.28, 1.6], [0.4, 1.7], [0, 1.7]], 4, 0.785); lampHead(B, K, bx, y + h + 1.85, pz, 1.4); }
        if (!end) bush(K, s * (out + 0.85), y + 0.3, pz, 0.5, { n: 3, flowers: FLOWERS[i % 2 ? 0 : 1], nf: 9, fs: 0.12 });
        if (end) C.rect(bx, pz, w / 2, w / 2);
      }
      C.rect(px, 0, 0.2, wet);
    }
  });
  for (let zz = z0; zz <= z1; zz += 4) B.take(x, zz, hw + 2.5);

  // guardians and standards on the banks
  for (const e of [-1, 1]) for (const s of [-1, 1]) {
    const gz = zc + e * (half + (e > 0 ? -1.5 : 0.5)), gx = x + s * (hw + 3.2);
    if (e > 0) B.prop(gx, gz, 0, 1.3, (C, K) => { const t = pedestal(K, 1.8, 1.5); K.push(0, t, 0); guardian(K, 0.85); K.pop(); }, { force: true, r: 1.3, sink: true, tall: 4 });
    else B.prop(gx, gz, 0, 0.7, (C) => standard(C, 5.5, L.red, -s), { force: true, r: 0.7, sink: true });
  }
  buildIsle(B);
}

function buildIsle(B) {
  const [ix, iz, r] = ROUTE23.isle, y = B.D.decks.find((d) => d.disc)?.y ?? 0.3, wy = B.WATER_Y;
  const find = B.D.finds.find((f) => Math.hypot(f.at[0] - ix, f.at[1] - iz) < r);
  const rim = (a) => r + 0.5 + (noise(Math.cos(a) * 1.5 + 3, Math.sin(a) * 1.5 + 7) - 0.5) * 1.6;
  // a wooded spur on the far side carries the tree and the shrine, off the walkable disc
  const spur = 0.15, sx = ix + Math.cos(spur) * (r + 2.6), sz = iz + Math.sin(spur) * (r + 2.6);

  B.landmark('isle', ix, 0, iz, 0, (C) => {
    const { K } = C, n = seg(40, 24);
    const mound = (cx, cz, R, top, seed) => {
      K.mat(0xffffff, 'plain');
      const P = (u, v) => {
        const a = u * TAU, e = R(a), rr = e * (v < 0.6 ? (v / 0.6) * 0.86 : 0.86 + ((v - 0.6) / 0.4) * 0.6);
        const h = v < 0.6 ? top : lerp(top, wy - 1.4, Math.pow((v - 0.6) / 0.4, 1.2));
        return [cx + Math.cos(a) * rr, h, cz + Math.sin(a) * rr, 1 - smooth(0.75, 1, v) * 0.3];
      };
      K.grid(n, 12, P, { col: (u, v) => { const [px, , pz] = P(u, v), g = mix(0x5a8a3c, 0x86a848, noise(px * 0.6 + seed, pz * 0.6)); return mix(g, 0xc8b48c, smooth(0.76, 0.84, v + (noise(px, pz) - 0.5) * 0.08)); } });
    };
    mound(0, 0, (a) => rim(a) * 1.1, y, 1);
    mound(sx - ix, sz - iz, (a) => 4.6 + (noise(Math.cos(a) + 9, Math.sin(a)) - 0.5) * 1.5, y + 0.25, 5);
    // stepping stones from the landing to the find
    if (find) {
      const fx = find.at[0] - ix, fz = find.at[1] - iz;
      for (let i = 0; i < 6; i++) {
        const t = i / 6, px = lerp(-r + 0.6, fx, t), pz = lerp(1.2, fz, t) + Math.sin(t * 3) * 0.5;
        K.mat(K.vary(0xd6ccb8, 0.08), 'stone'); K.push(px, y - 0.05, pz, i, 0, 0, [1.2, 1, 0.9]); K.lathe(0, 0, 0, [[0.42, 0], [0.4, 0.09], [0, 0.1]], 9); K.pop();
      }
      K.mat(L.stone, 'stone'); K.lathe(fx, y - 0.05, fz, [[1.0, 0], [0.95, 0.1], [0, 0.1]], 16);
      gold(K); inlay(K, fx, y + 0.06, fz, 0.75, 0.85, 24);
    }
    // shore rocks, leaving the western landing open
    for (let i = 0; i < count(22); i++) {
      const a = (i / count(22)) * TAU + K.rnd(-0.1, 0.1);
      if (Math.cos(a) < -0.8) continue;
      const d = rim(a) + 0.9, s = K.rnd(0.35, 0.75);
      rock(K, Math.cos(a) * d, wy + 0.25, Math.sin(a) * d, s * 1.3, s * 0.9, s, 0xb0aa9c);
    }
    for (let i = 0; i < count(110); i++) {
      const a = K.R() * TAU, d = Math.sqrt(K.R()) * (r + 0.3), px = Math.cos(a) * d, pz = Math.sin(a) * d;
      if (find && Math.hypot(px - (find.at[0] - ix), pz - (find.at[1] - iz)) < 1.6) continue;
      if (Math.abs(pz + 0.4 + px * 0.45) < 0.9 && px < 1) continue;
      if (d < r - 1.5 && K.R() < 0.5) continue;
      flower(K, px, y + 0.3, pz, 0.12, K.pick(FLOWERS[i % 4]), [0, 1, 0.2]);
    }
    // little rotunda on the spur
    K.push(sx - ix + 0.4, y + 0.25, sz - iz - 1.4, -HP);
    stone(K, L.warm); prism(K, 0, -1.5, 0, [[2.0, 0, 0.7], [2.0, 1.7], [1.8, 1.8], [0, 1.8]], 8);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; column(K, Math.cos(a) * 1.45, 0.3, Math.sin(a) * 1.45, 0.13, 2.5, L.pale, { ionic: false }); }
    stone(K, L.pale); K.lathe(0, 2.8, 0, [[1.4, 0], [1.75, 0], [1.8, 0.35], [1.5, 0.4]], 16);
    dome(K, 0, 3.25, 0, 1.65, 1.5, { col: L.roof, ribs: 8, rib: L.gold, base: L.gold, point: 0.3, seg: seg(16, 12) });
    finial(K, 0, 4.7, 0, 0.8);
    stone(K, L.stone); K.lathe(0, 0.3, 0, [[0.4, 0], [0.25, 0.3], [0.2, 0.8], [0.4, 1.0], [0, 1.0]], 10);
    lampHead(B, K, 0, 1.3, 0, 1.1, 0x8ad8ff);
    K.pop();
    for (let i = 0; i < 5; i++) { const a = [-1.3, -0.9, 1.2, 1.6, 2.0][i], d = r + 0.9; bush(K, Math.cos(a) * d, y + 0.3, Math.sin(a) * d, 0.6 + (i % 3) * 0.15, { flowers: FLOWERS[(i + 2) % 4], nf: 8, fs: 0.13 }); }
  });
  for (let i = 0; i < count(700); i++) {
    const a = B.Rn() * TAU, d = Math.sqrt(B.Rn()) * (r + 0.2), px = ix + Math.cos(a) * d, pz = iz + Math.sin(a) * d;
    if (find && Math.hypot(px - find.at[0], pz - find.at[1]) < 1.3) continue;
    if (px < ix + 1 && Math.abs(pz - iz + 0.4 + (px - ix) * 0.45) < 0.7) continue;
    B.fol.tuft(px, y, pz, 0.8, 0.22 + B.Rn() * 0.2);
  }
  B.add('blossom', sx + 1.2, sz + 2.4, 0.9, { y: y + 0.1 });
  for (let i = 0; i < count(14); i++) { const a = B.Rn() * TAU, d = rim(a) + 1.2; if (Math.cos(a) > -0.7) B.add('reeds', ix + Math.cos(a) * d, iz + Math.sin(a) * d, 0.8 + B.Rn() * 0.5, { y: wy - 0.1 }); }
  for (let i = 0; i < count(10); i++) { const a = B.Rn() * TAU, d = r + 2.5 + B.Rn() * 2.5; B.add('lily', ix + Math.cos(a) * d, iz + Math.sin(a) * d, 0.9 + B.Rn() * 0.5, { y: wy }); }
}
