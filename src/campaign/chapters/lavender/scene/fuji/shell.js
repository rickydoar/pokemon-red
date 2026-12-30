import { wall, hole } from '../../../../../hd/town/parts.js';
import { GROUND } from '../../../../../hd/rooms/cozy/room.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { mul } from '../../../../../hd/town/kit.js';
import { C, F, HP, mix } from './props.js';
import { PAINT } from './art.js';

// Tatami floor, timber-framed plaster walls and shoji windows.

const RAIL = 3.05; // nageshi beam over the windows

/** Shoji window. `open` slides one panel aside to show the dusk outside. */
export function shoji(R, side, x, y, w, h, o = {}) {
  const panels = o.panels ?? Math.max(2, Math.round(w / 1.1));
  return R.win(side, x, y, w, h, { panes: [panels * 2, Math.max(2, Math.round(h / 0.6))], panels, dapple: 0.2, ...o });
}

function buildShoji(R, W, i) {
  const { S: K } = R, { lx: x, y0, w, h, panels } = W, rec = 0.22, pw = w / panels, x0 = x - w / 2, y1 = y0 + h;
  K.mat(C.wood, 'wood');
  for (const s of [-1, 1]) K.face([[x + s * w / 2, y0, 0], [x + s * w / 2, y0, -rec - 0.05], [x + s * w / 2, y1, -rec - 0.05], [x + s * w / 2, y1, 0]], [-s, 0, 0], 0.85);
  K.face([[x0, y1, 0], [x0 + w, y1, 0], [x0 + w, y1, -rec - 0.05], [x0, y1, -rec - 0.05]], [0, -1, 0], 0.8);
  K.face([[x0, y0, 0], [x0 + w, y0, 0], [x0 + w, y0, -rec - 0.05], [x0, y0, -rec - 0.05]], [0, 1, 0]);
  // frame
  K.mat(C.beam, 'wood');
  for (const s of [-1, 1]) K.box(x + s * (w / 2 + 0.06), W.y, 0.03, 0.13, h + 0.1, 0.1, { b: 0.02, skip: 'z' });
  K.box(x, y1 + 0.07, 0.04, w + 0.4, 0.14, 0.12, { b: 0.02, skip: 'z' });
  K.mat(C.wood, 'wood'); K.box(x, y0 - 0.05, -0.02, w + 0.4, 0.1, 0.42, { b: 0.02 });

  const warm = W.beam > 0 ? 1 : 0;
  for (let p = 0; p < panels; p++) {
    let cx = x0 + (p + 0.5) * pw, z = -rec + (p % 2) * 0.06;
    if (W.open === p) {
      R.art('dusk' + i, PAINT.dusk, cx, W.y, -rec - 0.04, pw + 0.02, h + 0.02, { glow: true, px: 384, tint: [0.95, 0.9, 0.95] });
      cx += p ? -pw * 0.92 : pw * 0.92; z = -rec + 0.12;
    }
    const v = (p + i) % 2;
    R.art(`shoji${warm}${v}`, PAINT.shoji(warm, v ? 0.8 : 0.2), cx, W.y, z - 0.01, pw, h, { glow: true, px: 256, tint: warm ? [0.82, 0.74, 0.72] : [0.62, 0.6, 0.7] });
    K.mat(C.woodL, 'wood');
    for (const s of [-1, 1]) { K.box(cx + s * (pw / 2 - 0.03), W.y, z, 0.06, h, 0.05, { b: 0.01 }); K.box(cx, W.y + s * (h / 2 - 0.03), z, pw, 0.06, 0.05, { b: 0.01 }); }
    const kick = h > 1.8 ? 0.35 : 0;
    if (kick) { K.mat(C.wood, 'wood'); K.box(cx, y0 + kick / 2, z, pw - 0.06, kick, 0.035, { b: 0.005, grain: 0 }); }
    K.mat(C.woodL, 'wood');
    const nx = 3, ny = Math.max(3, Math.round((h - kick) / 0.36));
    for (let a = 1; a < nx; a++) K.box(cx - pw / 2 + (a * pw) / nx, W.y + kick / 2, z + 0.005, 0.022, h - kick, 0.025, { b: 0 });
    for (let b = kick ? 0 : 1; b < ny; b++) K.box(cx, y0 + kick + (b * (h - kick)) / ny, z + 0.005, pw, 0.022, 0.025, { b: 0 });
  }
}

function planks(K, x0, x1, z0, z1, col, alongZ = false) {
  const L = alongZ ? z1 - z0 : x1 - x0, D = alongZ ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(D / (QUALITY.low ? 0.45 : 0.3))), w = D / n;
  K.push((x0 + x1) / 2, 0, (z0 + z1) / 2, alongZ ? HP : 0);
  for (let i = 0; i < n; i++) {
    let a = -L / 2, first = true;
    while (a < L / 2 - 0.01) {
      let l = first ? K.rnd(0.8, 2.6) : K.rnd(1.8, 3.4); first = false; if (L / 2 - (a + l) < 0.7) l = L / 2 - a;
      K.mat(K.vary(col, 0.09, 0.04), 'wood', F.floor); K.box(a + l / 2, -0.02, -D / 2 + (i + 0.5) * w, l - 0.008, 0.04, w - 0.008, { b: 0.012, skip: 'y' });
      a += l;
    }
  }
  K.pop();
}

export function buildShell(R, o) {
  const { S: K, O, hw, hd, H } = R, th = 0.4;
  // ---- floor ----
  const [tx0, tz0, tx1, tz1] = o.tatami, fl = o.floor;
  K.mat(mul(fl, 0.4), 'wood'); K.face([[-hw, -0.03, hd], [hw, -0.03, hd], [hw, -0.03, -hd], [-hw, -0.03, -hd]], [0, 1, 0]);
  planks(K, -hw, hw, -hd, tz0, fl); planks(K, -hw, hw, tz1, hd, fl); planks(K, -hw, tx0, tz0, tz1, fl, true); planks(K, tx1, hw, tz0, tz1, fl, true);
  // mats in a woven pattern of 2:1 pairs
  const cols = Math.round((tx1 - tx0) / 2.4), rows = Math.round((tz1 - tz0) / 2.4), cw = (tx1 - tx0) / cols, cd = (tz1 - tz0) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const cx = tx0 + (i + 0.5) * cw, cz = tz0 + (j + 0.5) * cd, turn = (i + j) % 2;
    for (const s of [-1, 1]) {
      const tint = K.vary([1, 0.97, 0.9], 0.05, 0.03);
      R.at(cx + (turn ? (s * cw) / 4 : 0), 0, cz + (turn ? 0 : (s * cd) / 4), turn ? HP : 0, () => {
        const L = turn ? cd : cw, D = (turn ? cw : cd) / 2;
        K.mat(0x8a8058, 'plain'); K.box(0, -0.015, 0, L, 0.04, D, { b: 0, skip: 'y' });
        R.flat('tatami', PAINT.tatami, 0, 0.008, 0, L - 0.01, D - 0.01, { px: 512, tint });
      });
    }
  }
  K.mat(C.beam, 'wood', F.floor);
  for (const z of [tz0, tz1]) K.box((tx0 + tx1) / 2, 0.005, z, tx1 - tx0 + 0.16, 0.03, 0.1, { b: 0.01, skip: 'y' });
  for (const x of [tx0, tx1]) K.box(x, 0.005, (tz0 + tz1) / 2, 0.1, 0.03, tz1 - tz0, { b: 0.01, skip: 'y' });

  // ---- walls ----
  let wi = 0;
  for (const [side, half] of [['b', hw], ['l', hd], ['r', hd]]) R.onWall(side, () => {
    const ws = R.wins.filter((w) => w.side === side);
    K.mat(o.wall, 'plaster'); wall(K, -half, half, 0, H, ws.map((w) => hole(w.lx, w.y, w.w, w.h)), [0.9, 1, 0.95]);
    // wainscot of vertical boards, broken by low windows
    const cuts = ws.filter((w) => w.y0 < 1).map((w) => [w.lx - w.hw, w.lx + w.hw, w.y0 - 0.1]).sort((a, b) => a[0] - b[0]);
    let a = -half; const segs = [];
    for (const [c0, c1, top] of cuts) { segs.push([a, c0, 0.9]); if (top > 0.15) segs.push([c0, c1, top]); a = c1; }
    segs.push([a, half, 0.9]);
    for (const [s0, s1, top] of segs) {
      const L = s1 - s0; if (L < 0.05) continue;
      const n = Math.max(1, Math.round(L / (QUALITY.low ? 0.4 : 0.24))), bw = L / n;
      K.mat(C.wood, 'wood');
      for (let i = 0; i < n; i++) { K.col(K.vary(mix(C.wood, C.woodL, 0.3), 0.08)); K.box(s0 + (i + 0.5) * bw, top / 2, 0.025, bw - 0.01, top, 0.05, { b: 0.008, skip: 'zy', grain: 1, ao: 0.2 }); }
      K.mat(C.beam, 'wood'); K.box((s0 + s1) / 2, top, 0.05, L, 0.07, 0.1, { b: 0.015, skip: 'z' });
    }
    // posts, rails and crown
    K.mat(C.beam, 'wood');
    for (const px of o.posts[side] || []) K.box(px, H / 2, 0.07, 0.22, H, 0.14, { b: 0.02, skip: 'zy' });
    K.box(0, RAIL + 0.12, 0.09, half * 2, 0.16, 0.12, { b: 0.02, skip: 'z' });
    K.box(0, H - 0.14, 0.1, half * 2, 0.28, 0.2, { b: 0.03, skip: 'z' });
    K.mat(mul(C.beam, 1.15), 'wood'); K.box(side === 'l' ? -0.05 : side === 'r' ? 0.05 : 0, H + 0.06, -th / 2 + 0.1, side === 'b' ? half * 2 + th * 2 + 0.1 : half * 2 + 0.1, 0.14, th + 0.3, { b: 0.03 });
    // transom lattice above each window
    for (const w of ws) {
      buildShoji(R, w, wi++);
      const y0 = RAIL + 0.3, y1 = H - 0.38; if (y1 - y0 < 0.3) continue;
      K.mat(mul(C.woodD, 0.8), 'wood'); K.box(w.lx, (y0 + y1) / 2, 0.01, w.w, y1 - y0, 0.02, { b: 0, skip: 'z' });
      K.mat(C.woodL, 'wood');
      const n = Math.round(w.w / 0.16);
      for (let i = 0; i <= n; i++) K.box(w.lx - w.hw + (i * w.w) / n, (y0 + y1) / 2, 0.04, 0.03, y1 - y0, 0.03, { b: 0 });
      for (const y of [y0, (y0 + y1) / 2, y1]) K.box(w.lx, y, 0.045, w.w + 0.04, 0.04, 0.04, { b: 0 });
    }
    // rafter ends peeking under the crown
    K.mat(mul(C.beam, 1.1), 'wood');
    for (let x = -half + 0.5; x < half - 0.3; x += 0.8) K.box(x, H - 0.2, 0.3, 0.12, 0.14, 0.3, { b: 0.02, skip: 'z' });
  });
  for (const sx of [-1, 1]) {
    K.mat(C.beam, 'wood');
    K.box(sx * (hw - 0.12), H / 2, -hd + 0.12, 0.26, H, 0.26, { skip: 'y' });
    K.box(sx * (hw + th / 2 - 0.08), H / 2, hd, th + 0.16, H + 0.02, 0.3, { skip: 'y' });
    K.mat(C.stone, 'stone'); K.box(sx * (hw + th / 2 - 0.08), 0.15, hd, th + 0.26, 0.3, 0.4, { skip: 'y' });
  }

  // ---- gable over the back wall ----
  const rise = 2.3, Y = (x) => H + rise * (1 - Math.abs(x) / (hw + 0.3));
  R.onWall('b', () => {
    K.mat(o.wall, 'plaster'); K.face([[-hw, H, 0], [hw, H, 0], [0, H + rise, 0]], [0, 0, 1], [0.95, 0.95, 1]);
    K.mat(C.beam, 'wood');
    for (const s of [-1, 1]) {
      K.beam([s * (hw + 0.2), Y(hw + 0.2), 0.1], [0, H + rise, 0.1], 0.24, 0.26, { up: [0, 0, 1], b: 0.03 });
      for (const px of [2.2, 4.6]) K.box(s * px, (H + Y(px)) / 2, 0.07, 0.18, Y(px) - H, 0.14, { b: 0.02, skip: 'z' });
    }
    K.box(0, H + 1.05, 0.08, 8.6, 0.18, 0.16, { b: 0.02, skip: 'z' });
    K.box(0, H + 1.05 + (rise - 1.05) / 2, 0.07, 0.18, rise - 1.05, 0.14, { b: 0.02, skip: 'z' });
    // round lattice vent
    R.art('vent', PAINT.shoji(1, 0.5), 0, H + 0.58, 0.03, 0.8, 0.8, { round: true, glow: true, px: 128, tint: [0.8, 0.72, 0.7] });
    K.mat(C.beam, 'wood'); K.torus(0, H + 0.58, 0.06, 0.42, 0.06, 28, 6);
    K.mat(C.woodL, 'wood'); for (const d of [-0.2, 0, 0.2]) { const l = Math.sqrt(0.16 - d * d) * 2; K.box(d, H + 0.58, 0.05, 0.03, l, 0.03, { b: 0 }); K.box(0, H + 0.58 + d, 0.05, l, 0.03, 0.03, { b: 0 }); }
  });

  // ---- front cutaway and threshold ----
  const gap = 1.7;
  for (const sx of [-1, 1]) {
    const L = hw + th - gap, cx = sx * (gap + L / 2);
    K.mat(C.wood, 'wood'); K.box(cx, 0.16, hd + 0.15, L, 0.32, 0.3, { skip: 'y' });
    K.mat(C.beam, 'wood'); K.box(cx, 0.36, hd + 0.15, L + 0.04, 0.1, 0.4, { b: 0.03 });
    K.box(sx * (gap + 0.05), 0.4, hd + 0.15, 0.28, 0.8, 0.4, { b: 0.03 });
    K.col(mul(C.beam, 1.2)); K.box(sx * (gap + 0.05), 0.83, hd + 0.15, 0.36, 0.07, 0.48, { b: 0.02 });
  }
  K.mat(C.beam, 'wood', F.floor); K.box(0, -0.04, hd + 0.15, gap * 2, 0.1, 0.34, { b: 0.02 });
  K.mat(0x5a4e80, 'cloth'); K.box(0, 0.012, hd - 0.7, 2.3, 0.025, 1.05, { b: 0.01 });
  R.flat('doormat', PAINT.doormat, 0, 0.028, hd - 0.7, 2.3, 1.05, { px: 320 });

  // ---- outside skin ----
  O.mat(0xd8c8b0, 'plaster');
  O.box(0, H / 2 - 0.3, -hd - th + 0.04, hw * 2 + th * 2, H + 0.6, 0.08, { b: 0 });
  for (const sx of [-1, 1]) {
    O.mat(0xd8c8b0, 'plaster'); O.box(sx * (hw + th - 0.04), H / 2 - 0.3, 0, 0.08, H + 0.6, hd * 2, { b: 0 });
    O.mat(0x6a5048, 'planks'); O.box(sx * (hw + th), 0.6, 0, 0.06, 1.4, hd * 2, { b: 0 });
    O.mat(C.beam, 'wood'); for (let z = -hd; z <= hd; z += 3) O.box(sx * (hw + th), H / 2, z, 0.16, H, 0.22, { b: 0 });
    // eave
    O.mat(0x5a5878, 'shingle'); O.rbox(sx * (hw + th + 0.3), H + 0.05, 0, 1.3, 0.14, hd * 2 + 0.8, 0, 0, -sx * 0.4, { b: 0.03 });
  }
  O.mat(0x5a5878, 'shingle');
  const ang = Math.atan2(rise, hw + 0.3), len = Math.hypot(rise, hw + 0.3) + 1.2;
  for (const s of [-1, 1]) O.rbox(s * (hw / 2 + 0.4), H + rise / 2 + 0.12, -hd - 1.3, len, 0.2, 2.8, 0, 0, -s * ang, { b: 0.04 });
  O.mat(0x4a4868, 'plain'); O.rod([0, H + rise + 0.3, -hd - 2.8], [0, H + rise + 0.3, -hd + 0.15], 0.2, 0.2, 8, { bottom: true });
  // foundation and veranda
  O.mat(0x8a8490, 'stone'); O.box(0, GROUND / 2 - 0.2, 0, hw * 2 + 0.7, -GROUND + 0.2, hd * 2 + 0.5, { b: 0.04 });
  O.mat(0x9a7458, 'planks'); O.box(0, -0.12, hd + 0.75, hw * 2 + 0.6, 0.12, 0.9, { b: 0.02 });
  O.mat(C.woodD, 'wood'); for (let x = -hw; x <= hw; x += 2) O.box(x, -0.4, hd + 1.1, 0.14, 0.5, 0.14, { b: 0 });
  O.mat(0xa8a0a4, 'stone'); O.ball(0, GROUND + 0.12, hd + 1.9, 1.3, 0.3, 0.6, 12, 6, { wob: 0.06 });
}
