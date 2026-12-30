import { mul } from '../../../../../hd/town/kit.js';
import { grave, toro, candelabra, rubble, petals, HP, stone } from './props.js';
import { LOW } from './core.js';

// Fills the cut-out rectangles of a floor with grave plots.

/** Raised plot with a kerb, in a frame whose long axis is X. */
function plot(C, K, L, D, st) {
  const c = st.kerb || 0x8a849c;
  stone(K, mul(c, 0.8), 0.03); K.box(0, 0.08, 0, L - 0.1, 0.16, D - 0.1, { b: 0.02, skip: 'y' });
  K.mat(st.bed || 0x6e6878, 'soil'); K.face([[-L / 2 + 0.2, 0.17, -D / 2 + 0.2], [L / 2 - 0.2, 0.17, -D / 2 + 0.2], [L / 2 - 0.2, 0.17, D / 2 - 0.2], [-L / 2 + 0.2, 0.17, D / 2 - 0.2]], [0, 1, 0]);
  const n = Math.max(2, Math.round(L / 1.6)), l = L / n;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    if (st.ruin && C.chance(st.ruin * 0.3)) continue;
    stone(K, c); K.rbox(-L / 2 + (i + 0.5) * l, 0.16, s * (D / 2 - 0.12), l - 0.04, 0.32, 0.24, 0, st.ruin ? C.r(-0.04, 0.04) : 0, 0, { b: LOW ? 0 : 0.03, ao: 0.25, skip: 'y' });
  }
  for (const s of [-1, 1]) { stone(K, c); K.box(s * (L / 2 - 0.12), 0.16, 0, 0.24, 0.32, D - 0.5, { b: 0.03, skip: 'y' }); }
}

/** Low tomb wall along X with capped posts. */
export function tombWall(C, K, L, h, st, d = 0.5) {
  const c = st.kerb || 0x8a849c;
  K.mat(mul(c, 0.85), 'masonry'); K.box(0, h / 2, 0, L, h, d, { ao: 0.35, b: 0.03, skip: 'y' });
  const n = Math.max(1, Math.round(L / 2)), l = L / n;
  for (let i = 0; i < n; i++) {
    if (st.ruin && C.chance(st.ruin * 0.25)) continue;
    stone(K, mul(c, 1.08)); K.rbox(-L / 2 + (i + 0.5) * l, h + 0.07, 0, l - 0.05, 0.14, d + 0.16, 0, 0, st.ruin ? C.r(-0.05, 0.05) : 0, { b: 0.03 });
  }
}

/**
 * One row of graves in rect g. st as for grave(), plus { face: 1 | -1, gap, lamp: 'toro'|'candelabra', every, spine }.
 * `special(i, n, x)` may return a builder to replace plot i.
 */
export function graveRow(C, g, st, special) {
  const [x0, z0, x1, z1] = g, alongX = x1 - x0 >= z1 - z0;
  const L = alongX ? x1 - x0 : z1 - z0, D = alongX ? z1 - z0 : x1 - x0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const ry = (alongX ? 0 : HP) + ((st.face ?? 1) < 0 ? Math.PI : 0);
  C.at(cx, 0, cz, ry, (K) => {
    plot(C, K, L, D, st);
    const n = Math.max(1, Math.floor((L - 0.3) / (st.gap || 1.65))), step = (L - 0.3) / n;
    if (st.spine) {
      // back-to-back rows either side of a low wall
      C.at(0, 0.15, 0, 0, () => tombWall(C, K, L - 0.4, st.spine, st, 0.3));
    }
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + 0.15 + (i + 0.5) * step, w = K.world(x, 0, 0);
      const sp = special?.(i, n, w.x, w.z);
      const lamp = !sp && st.every && (i % st.every === (st.phase ?? 0) % st.every);
      const sc = st.spine ? 0.85 : Math.min(1.2, step / 1.35);
      const one = (side, zz) => C.at(x + (st.tilt ? C.r(-0.08, 0.08) : 0), 0.16, zz, side, () => {
        if (sp) return sp(C, K, side);
        if (lamp) { if (st.lamp === 'candelabra') candelabra(C, 1.4, { col: st.flame, reach: 6.5, power: st.power }); else toro(C, 1.05, { col: st.flame, stone: st.cols[0], reach: 6.5, power: st.power }); return; }
        grave(C, st);
      }, K, sc);
      if (st.spine) { one(0, D * 0.3); if (sp) continue; if (!lamp) one(Math.PI, -D * 0.3); else C.at(x, 0.16, -D * 0.3, Math.PI, () => grave(C, st), K, sc); }
      else one(0, 0);
    }
    // soft fill along the row
    if (st.fill !== 0) for (let x = -L / 2 + 2; x < L / 2; x += 5) C.light(x, 1.0, D * 0.6, st.flame || C.o.flame || 0xffa050, st.fill ?? 0.55, 4.5);
  });
  if (st.ruin) for (let i = 0; i < L / 4; i++) rubble(C, C.r(x0, x1), C.r(z0, z1) + (alongX ? C.pick([-1, 1]) * (D / 2 + 0.4) : 0), 0.6, 4, st.kerb, 0.16);
  if (st.petals) for (let i = 0; i < L / 3; i++) petals(C, C.r(x0, x1), alongX ? (st.face ?? 1) > 0 ? z1 + 0.5 : z0 - 0.5 : C.r(z0, z1), 0.8, 8, st.petals);
}
