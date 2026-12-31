import { C, PX, HP, PI, Q, conc, paint, steel, glow, plain, bx, quadZ, pipe, cable, gauge, ivy, mul } from '../../../scene/plant/kit.js';
import { ROOMS, HALLS, WALLS, VAULT_WAY } from '../layout.js';
import { IX } from './mat.js';

// Floors, walls and wall dressing raised from the floor plan.

// Look of each room: floor colour and pattern, wall colour, dado colour, lamp colour.
const THEME = {
  lobby: { floor: 0xb4a898, fx: IX.tile, wall: C.brick, dado: C.tealDark, lamp: 0xffd8a0 },
  store: { floor: 0x9a948a, fx: IX.floor, wall: C.concrete, dado: C.green, lamp: 0xffd8a0 },
  turbine: { floor: 0xa8a49c, fx: IX.floor, wall: C.brick, dado: C.teal, lamp: 0xffd090, line: 1 },
  yard: { floor: 0x9c9a96, fx: IX.floor, wall: C.concrete, dado: C.ochre, lamp: 0xffe0b0, line: 1 },
  nook: { floor: 0x8a847c, fx: IX.floor, wall: C.concreteDark, dado: C.iron, lamp: 0xffb070 },
  coil: { floor: 0x7c8494, fx: IX.plate, wall: 0x8c94a4, dado: C.blue, lamp: 0x90c0ff, line: 1 },
  control: { floor: 0x9aa8a0, fx: IX.tile, wall: 0xc0b8a4, dado: C.green, lamp: 0xd8f0e0 },
  nest: { floor: 0x9a8c80, fx: IX.floor, wall: C.brickDark, dado: C.red, lamp: 0xffa860 },
  pump: { floor: 0x8e948e, fx: IX.floor, wall: 0x9aa49c, dado: C.red, lamp: 0xffc890, line: 1 },
  storm: { floor: 0x6e7280, fx: IX.plate, wall: 0x7a7e8c, dado: C.iron, lamp: 0xffc860, line: 1 },
  lockers: { floor: 0x9c9a94, fx: IX.tile, wall: 0xa8a69e, dado: C.blue, lamp: 0xffe4c0 },
  lift: { floor: 0x80848c, fx: IX.plate, wall: C.concreteDark, dado: C.ochre, lamp: 0x80e0a0 },
  vault: { floor: 0x84888e, fx: IX.plate, wall: 0x8a8e96, dado: C.iron, lamp: 0xa0b0c8, bare: true },
};
const HALL = { floor: 0x98948e, fx: IX.floor, wall: 0xa8a298, dado: C.tealDark, lamp: 0xffd8a0, line: 1, hall: true };
const VAULT_HALL = { ...THEME.vault, hall: true };
export const WALL_H = 5;

export function makeGrid() {
  const all = [...Object.values(ROOMS), ...HALLS];
  const x0 = Math.min(...all.map((r) => r[0])) - 8, z0 = Math.min(...all.map((r) => r[1])) - 8;
  const w = Math.max(...all.map((r) => r[2])) + 8 - x0, d = Math.max(...all.map((r) => r[3])) + 8 - z0;
  const cells = new Array(w * d).fill(null);
  const fill = ([a, b, c, e], v, keep) => { for (let z = b; z < e; z++) for (let x = a; x < c; x++) { const i = (z - z0) * w + (x - x0); if (!keep || !cells[i]) cells[i] = v; } };
  for (const [k, r] of Object.entries(ROOMS)) fill(r, { ...THEME[k], room: k });
  const shared = {};
  for (const c of cells) if (c) shared[c.room] ||= c;
  for (let i = 0; i < cells.length; i++) if (cells[i]) cells[i] = shared[cells[i].room];
  for (const r of HALLS) fill(r, r === VAULT_WAY ? VAULT_HALL : HALL, true);
  for (const r of WALLS) fill(r, null);
  const at = (x, z) => { const i = Math.floor(x) - x0, j = Math.floor(z) - z0; return i < 0 || j < 0 || i >= w || j >= d ? null : cells[j * w + i]; };
  return { box: { x0, z0, w, d }, at, themes: shared };
}

/** Straight runs of wall. n points into the room. */
function runs(G) {
  const { x0, z0, w, d } = G.box, out = [];
  for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const horiz = nz !== 0, A = horiz ? d : w, B = horiz ? w : d;
    for (let i = 0; i < A; i++) {
      let cur = null;
      for (let j = 0; j <= B; j++) {
        const x = x0 + (horiz ? j : i), z = z0 + (horiz ? i : j);
        const t = j < B ? G.at(x + 0.5, z + 0.5) : null, edge = t && !G.at(x + 0.5 - nx, z + 0.5 - nz) ? t : null;
        if (cur && cur.t !== edge) { out.push(cur); cur = null; }
        if (edge) { if (!cur) cur = { t: edge, nx, nz, j0: j, i }; cur.j1 = j + 1; }
      }
    }
  }
  return out.map(({ t, nx, nz, j0, j1, i }) => {
    const len = j1 - j0;
    if (nz) { const z = z0 + i + (nz < 0 ? 1 : 0); return { t, nx, nz, len, x: x0 + j0 + len / 2, z, ry: nz > 0 ? 0 : PI }; }
    const x = x0 + i + (nx < 0 ? 1 : 0); return { t, nx, nz, len, x, z: z0 + j0 + len / 2, ry: nx > 0 ? HP : -HP };
  });
}

export function buildShell(P, G, keep) {
  const { K, F } = P, { x0, z0, w, d } = G.box;

  // floor, merged along rows
  for (let j = 0; j < d; j++) for (let i = 0; i < w;) {
    const t = G.at(x0 + i + 0.5, z0 + j + 0.5); let e = i + 1;
    while (e < w && G.at(x0 + e + 0.5, z0 + j + 0.5) === t) e++;
    if (t) {
      F.mat(t.floor, 'plain', t.fx); F.phase = t.line ? 1 : 0;
      F.face([[x0 + i, 0, z0 + j], [x0 + e, 0, z0 + j], [x0 + e, 0, z0 + j + 1], [x0 + i, 0, z0 + j + 1]], [0, 1, 0]);
    }
    i = e;
  }
  F.phase = 0;

  // dark cap over the solid ground between rooms, fading away from the floor
  const near = (x, z) => { let b = 9; for (let a = -4; a <= 4; a++) for (let c = -4; c <= 4; c++) if (G.at(x + a + 0.5, z + c + 0.5)) b = Math.min(b, Math.hypot(a, c)); return b; };
  const dist = new Float32Array(w * d);
  for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) dist[j * w + i] = G.at(x0 + i + 0.5, z0 + j + 0.5) ? 0 : near(x0 + i, z0 + j);
  const capK = (x, z) => { let m = 9; for (const [a, c] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { const i = x - x0 + a, j = z - z0 + c; if (i >= 0 && j >= 0 && i < w && j < d) m = Math.min(m, dist[j * w + i]); } return Math.max(0.3, 1 - m * 0.16); };
  P.wall(0, 0, () => {
    K.mat(0x4a4e5c, 'plain', IX.cap); K.phase = 0;
    for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const v = dist[j * w + i]; if (!v || v > 4.5) continue;
      const x = x0 + i, z = z0 + j, H = WALL_H;
      K.face([[x, H, z], [x + 1, H, z], [x + 1, H, z + 1], [x, H, z + 1]], [0, 1, 0], [capK(x, z), capK(x + 1, z), capK(x + 1, z + 1), capK(x, z + 1)]);
    }
  });

  // walls
  let n = 0;
  for (const R of runs(G)) {
    const segs = Math.max(1, Math.round(R.len / 4)), L = R.len / segs, c = Math.cos(R.ry), s = Math.sin(R.ry);
    for (let i = 0; i < segs; i++) {
      const o = -R.len / 2 + (i + 0.5) * L, x = R.x + o * c, z = R.z - o * s;
      const ax = x - R.nx * 0.5, az = z - R.nz * 0.5, H = R.t.h || WALL_H;
      const busy = keep.some(([kx, kz, kr]) => Math.hypot(kx - x, kz - z) < kr + L / 2);
      P.wall(ax, az, () => {
        K.push(x, 0, z, R.ry);
        wallSeg(P, R.t, L, H, n++, busy);
        K.pop();
      });
    }
  }
}

function wallSeg(P, t, L, H, n, busy) {
  const K = P.K, h = L / 2, brick = t.wall === C.brick || t.wall === C.brickDark;
  K.mat(t.wall, 'plain', brick ? PX.brick : PX.concrete); K.phase = 1;
  quadZ(K, -h, 1.3, h, H, 0, [0.85, 0.85, 1, 1]);
  paint(K, t.dado, 0.3); quadZ(K, -h, 0, h, 1.3, 0.01, [0.7, 0.7, 1, 1]);
  steel(K, C.iron, 0.3); bx(K, 0, 1.32, 0.05, L, 0.1, 0.1);
  conc(K, C.concreteDark); K.phase = 1; bx(K, 0, 0.1, 0.05, L, 0.2, 0.1);
  // cornice
  conc(K, mul(C.concrete, 0.9)); K.phase = 1; bx(K, 0, H - 0.2, 0.12, L, 0.4, 0.3);
  if (L < 2.5 || busy) return;
  // pilaster at the left end
  if (brick) { K.mat(mul(t.wall, 0.92), 'plain', PX.brick); K.phase = 1; } else { conc(K, mul(t.wall, 0.9)); K.phase = 1; }
  K.box(-h + 0.3, H / 2, 0.15, 0.6, H, 0.3, { b: 0.04, skip: 'zy' });
  if (t.bare) return;

  const kind = t.hall ? [0, 1, 0, 2][n % 4] : [3, 1, 0, 4, 1, 2][n % 6];
  if (kind === 0) {
    // conduit along the wall
    pipe(K, [[-h, 3.3, 0.3], [h, 3.3, 0.3]], 0.14, t.hall ? C.teal : C.red, { n: 6, flange: false });
    pipe(K, [[-h, 3.7, 0.25], [h, 3.7, 0.25]], 0.09, C.ochre, { n: 6, flange: false });
    steel(K, C.iron); for (const x of [-h * 0.5, h * 0.5]) bx(K, x, 3.5, 0.15, 0.08, 0.7, 0.3);
    if (n % 3 === 0) { paint(K, C.tealDark, 0.4); K.box(0.3, 1.9, 0.15, 0.8, 1, 0.3, { b: 0.03 }); P.sign('warn', 0.3, 1.95, 0.31, 0.45, 0.45); glow(K, 0x60e080, PX.flicker); K.ball(0.55, 1.55, 0.31, 0.05, 0.05, 0.03, 6, 4); }
  } else if (kind === 1) {
    lamp(P, 0.2, 3.4, t);
    if (!t.hall && n % 4 === 1) P.sign(n % 8 === 1 ? 'hv' : 'warn', 0.2, 2.1, 0.03, 0.8, 0.8);
  } else if (kind === 2) {
    // sagging cable bundle
    for (let i = 0; i < 3; i++) cable(K, [-h + 0.3, 4.1 - i * 0.12, 0.35], [h - 0.1, 4.1 - i * 0.1, 0.35], 0.5 + i * 0.25, 0.05, i === 1 ? C.volt : C.dark, i === 1 ? PX.flow : 0);
    if (Q > 0.5) { paint(K, 0x8a9a8c, 0.5); K.box(-0.2, 2, 0.12, 1.1, 1.1, 0.24, { b: 0.03 }); gauge(K, -0.45, 2.15, 0.25, 0.16); gauge(K, 0.05, 2.15, 0.25, 0.16); }
  } else if (kind === 3) {
    // high factory window
    const ww = Math.min(2.4, L - 1.4), y0 = 2.2, y1 = H - 0.8;
    plain(K, mul(0x8aa8c8, 0.32), PX.glow); quadZ(K, -ww / 2, y0, ww / 2, y1, 0.03, [0.7, 0.7, 1.2, 1.2]);
    steel(K, 0x3e4a50, 0.3);
    for (let i = 0; i <= 3; i++) bx(K, -ww / 2 + (i * ww) / 3, (y0 + y1) / 2, 0.07, 0.08, y1 - y0, 0.08);
    const rows = Math.round((y1 - y0) / 0.9);
    for (let i = 0; i <= rows; i++) bx(K, 0, y0 + ((y1 - y0) * i) / rows, 0.07, ww, 0.08, 0.08);
    conc(K, C.stone); K.phase = 1; bx(K, 0, y0 - 0.1, 0.12, ww + 0.4, 0.16, 0.26);
    if (n % 12 === 0) ivy(K, -ww / 2, 0.2, 2.6, 1.2, 0.12, { s: 0.26, d: 7 });
  } else {
    // vent grille
    steel(K, C.iron, 0.4); bx(K, 0.2, 2.6, 0.06, 1.8, 1.3, 0.12);
    plain(K, 0x15161c); quadZ(K, -0.6, 2.05, 1.0, 3.15, 0.13);
    steel(K, C.steel, 0.4); for (let i = 0; i < 6; i++) K.rbox(0.2, 2.15 + i * 0.18, 0.16, 1.6, 0.1, 0.03, 0.5, 0, 0, { b: 0 });
  }
  K.phase = 0;
}

/** Caged wall lamp. */
export function lamp(P, x, y, t) {
  const K = P.K, ph = K.R(), col = t.lamp ?? t;
  steel(K, C.iron, 0.2); bx(K, x, y, 0.1, 0.5, 0.7, 0.2);
  if (K.R() < 0.3) { glow(K, col, PX.flicker, ph); P.lamps.push({ p: K.world(x, y, 0.4).toArray(), ph, col, size: 1.6 }); }
  else { plain(K, col, PX.glow); P.glows.push({ p: K.world(x, y, 0.4).toArray(), col, size: 1.5, k: 0.45, steady: true }); }
  K.ball(x, y, 0.28, 0.16, 0.24, 0.14, 8, 6); K.phase = 0;
  steel(K, C.iron); for (const o of [-0.1, 0.1]) bx(K, x, y + o, 0.3, 0.4, 0.03, 0.3);
  const p = K.world(x, y, 1.5); P.light(p.x, p.z, col, 0.9, 8);
}
