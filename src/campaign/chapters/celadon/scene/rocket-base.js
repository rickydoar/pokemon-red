import { rng } from '../../../../core.js';
import { planter, ball } from '../../../../hd/rooms/civic/props.js';
import { crate } from '../../../../hd/town/props.js';
import * as furn from '../../../../hd/rooms/cozy/furn.js';
import * as sci from '../../../../hd/rooms/cozy/science.js';
import { M, Q, LOW, seg, PI, TAU, HP, mul, C, FXM, FLOOR, floorCode, createRoom, paintTex, floorGeo, floorMaterial, mesh, rBadge, rGlyph, rFlat, hazard, hazardFlat, flat, pipe, valve, framed, curve } from './rocket-kit.js';
import * as art from './rocket-art.js';

// Shell, machinery and furniture shared by both floors of the Rocket Hideout.

const ST = 0.5;
export const SCREEN = [0x50f0a0, 0x50c8ff, 0xff5040, 0xffb040];

// ---------------------------------------------------------------- plan
/** Rasterises a set of rooms and finds the walls around their union. */
export function floorPlan(rooms, margin = 14) {
  const list = Object.entries(rooms);
  const box = [Math.min(...list.map(([, r]) => r[0])), Math.min(...list.map(([, r]) => r[1])), Math.max(...list.map(([, r]) => r[2])), Math.max(...list.map(([, r]) => r[3]))];
  const x0 = box[0] - margin, z0 = box[1] - margin, W = Math.ceil((box[2] - box[0] + margin * 2) / ST), D = Math.ceil((box[3] - box[1] + margin * 2) / ST);
  const cell = new Int16Array(W * D).fill(-1);
  list.forEach(([, r], n) => { for (let j = Math.round((r[1] - z0) / ST); j < Math.round((r[3] - z0) / ST); j++) for (let i = Math.round((r[0] - x0) / ST); i < Math.round((r[2] - x0) / ST); i++) cell[j * W + i] = n; });
  const at = (i, j) => (i < 0 || j < 0 || i >= W || j >= D ? -1 : cell[j * W + i]);
  const ci = (x) => Math.floor((x - x0) / ST), cj = (z) => Math.floor((z - z0) / ST);
  const inside = (x, z) => at(ci(x), cj(z)) >= 0;
  const roomAt = (x, z) => { const n = at(ci(x), cj(z)); return n < 0 ? null : list[n][0]; };

  /** Non-overlapping rectangles covering the union. */
  const cover = [];
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    if (at(i, j) < 0) continue;
    let e = i; while (at(e, j) >= 0) e++;
    const a = x0 + i * ST, b = x0 + e * ST, z = z0 + j * ST, prev = cover.find((r) => r[0] === a && r[2] === b && r[3] === z);
    if (prev) prev[3] = z + ST; else cover.push([a, z, b, z + ST]);
    i = e;
  }

  /** Distance from (x, z) along (dx, dz) to the next floor cell. */
  const reach = (x, z, dx, dz, max = 12) => { for (let d = ST / 2; d < max; d += ST) if (inside(x + dx * d, z + dz * d)) return d; return max; };
  /** Tallest thing that may stand at (x, z) without hiding floor to its north. */
  const clear = (x, z, max = 6) => {
    let h = max;
    for (const s of [0, -0.45, 0.45]) { const d = reach(x, z, s, -1, 10); if (d < 10) h = Math.min(h, 0.45 + d * 0.75); }
    return h;
  };

  /** Wall runs. Each has a frame whose +Z faces into the room and whose X runs along the wall. */
  function walls(heightOf) {
    const out = [];
    for (const [nx, nz, side] of [[0, -1, 'n'], [0, 1, 's'], [-1, 0, 'w'], [1, 0, 'e']]) {
      const horiz = nz !== 0, A = horiz ? D : W, Bn = horiz ? W : D;
      for (let a = 0; a < A; a++) {
        let run = null;
        const flush = () => {
          if (!run) return;
          const len = (run.b1 - run.b0) * ST, mid = ((run.b0 + run.b1) / 2) * ST, edge = (a + (nx + nz > 0 ? 1 : 0)) * ST;
          const x = horiz ? x0 + mid : x0 + edge, z = horiz ? z0 + edge : z0 + mid;
          out.push({ side, room: run.room, h: run.h, len, x, z, ry: Math.atan2(-nx, -nz), nx, nz });
          run = null;
        };
        for (let b = 0; b <= Bn; b++) {
          const i = horiz ? b : a, j = horiz ? a : b, n = b < Bn ? at(i, j) : -1;
          if (n < 0 || at(i + nx, j + nz) >= 0) { flush(); continue; }
          const x = x0 + (i + 0.5 + nx / 2) * ST, z = z0 + (j + 0.5 + nz / 2) * ST, room = list[n][0];
          const h = heightOf(side, room, x, z, nx, nz);
          if (run && (run.h !== h || run.room !== room)) flush();
          if (!run) run = { b0: b, h, room };
          run.b1 = b + 1;
        }
      }
    }
    return out;
  }
  return { box, cover, inside, roomAt, reach, clear, walls };
}

// ---------------------------------------------------------------- shell
/**
 * Builds the base: lighting, floor, walls and the dark mass between rooms.
 * o: { rooms, pal, light, floors: { room: [color, style] }, paint(g), mask(g), height(side, room, x, z), gaps, dress(wall) }
 */
export function createBase(ctx, o) {
  const P = { wall: 0x7c8498, panel: 0x98a0b4, dark: 0x3c4256, cap: 0x262a38, trim: C.red, floor: '#6c7286', void: 0x1a1c28, lamp: 0xcfe4ff, ...o.pal };
  const plan = floorPlan(o.rooms);
  const room = createRoom(ctx, {
    seed: o.seed || 7, atlas: [2048, 2048],
    light: { background: 0x0c0d16, sunDir: [0.35, 1, 0.6], sunColor: 0xe4ecff, sunPower: 1.7, ambSky: [0.5, 0.54, 0.72], ambGround: [0.36, 0.34, 0.44], charFill: [0.3, 0.3, 0.38], bloom: 1.25, vignette: 0.14, grade: 0.75, ...o.light },
    lights: o.lights || [],
  });
  const { B, K, A } = room;
  Object.assign(room, { plan, P });

  // floor
  const box = plan.box, ppm = LOW ? 12 : 20;
  const each = (g, fn) => { for (const [k, r] of Object.entries(o.rooms)) { const f = o.floors?.[k] || [P.floor, FLOOR.plate]; fn(g, r, f, k); } };
  const tex = paintTex(box, ppm, (g) => { each(g, (g, r, f) => { g.fillStyle = f[0]; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); }); o.paint?.(g); });
  const mask = paintTex(box, 8, (g) => { each(g, (g, r, f) => { g.fillStyle = floorCode(f[1]); g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); }); o.mask?.(g); }, true);
  room.floor = mesh(floorGeo(plan.cover, box), floorMaterial(room, tex, mask, { spinCol: o.spinCol }), false, true);
  A.scene.add(room.floor);

  // walls
  const TALL = o.tall || 3.8, SIDE = o.side || 1.3, LOWH = 0.5;
  const heightOf = (side, rm, x, z, nx, nz) => {
    const own = o.height?.(side, rm, x, z);
    if (own !== undefined) return own;
    if (side === 's') return LOWH;
    if (side === 'n') { const d = plan.reach(x, z, 0, -1, 12); return d >= 8 ? TALL : d >= 4 ? 2.4 : d >= 2 ? 1.2 : LOWH; }
    const d = plan.reach(x, z, nx, 0, 8);
    return d >= 6 ? SIDE + 0.5 : SIDE;
  };
  const gaps = o.gaps || [];
  const walls = (room.walls = plan.walls((side, rm, x, z, nx, nz) => (gaps.some((g) => x > g[0] && x < g[2] && z > g[1] && z < g[3]) ? -1 : heightOf(side, rm, x, z, nx, nz))).filter((w) => w.h >= 0));
  const R = rng(o.seed || 7);
  let n = 0;
  for (const w of walls) {
    B.at(w.x, 0, w.z, w.ry, () => {
      B.blob(...wallBlob(w));
      if (o.dress?.(w, B) === true) return;
      steelWall(B, w, P);
      if (w.h >= 2.2 && w.side === 'n') n = dressWall(B, w, P, n, R, o.reserved || []);
    });
  }
  // corner posts where walls meet
  for (const w of walls) {
    if (w.side !== 'n' && w.side !== 's') continue;
    for (const s of [-1, 1]) {
      const x = w.x + s * w.len / 2;
      if (plan.inside(x + s * 0.25, w.z - w.nz * 0.25) && !plan.inside(x + s * 0.25, w.z + w.nz * 0.25)) continue;
      if (!plan.inside(x + s * 0.25, w.z - w.nz * 0.25)) { K.m(P.dark); K.box(x + s * 0.3, w.h / 2 - 0.5, w.z + w.nz * 0.3, 0.6, w.h + 1, 0.6, { b: 0, skip: 'y' }); K.m(P.cap); K.box(x + s * 0.3, w.h + 0.05, w.z + w.nz * 0.3, 0.66, 0.12, 0.66, { b: 0.02 }); }
    }
  }
  underworks(room, o);
  return room;
}
function wallBlob(w) { return w.nz ? [w.x, w.z, w.len / 2, 0.05, 0.9, 0.4, 0.045] : [w.x, w.z, 0.05, w.len / 2, 0.9, 0.4, 0.045]; }

function steelWall(B, w, P) {
  const K = B.K, { len, h } = w, th = 0.6;
  K.m(P.wall, 0, 'plain'); K.box(0, h / 2 - 0.6, -th / 2, len, h + 1.2, th, { b: 0, skip: 'y', ao: 0.4 });
  K.m(P.cap); K.box(0, h + 0.05, -th / 2, len, 0.12, th + 0.08, { b: 0.02 });
  if (h < 1) { // low curb with a lit edge
    K.m(P.trim, M.gloss); flat(K, 0, h + 0.115, -th / 2, len, 0.16);
    return;
  }
  K.m(P.dark, M.metal); K.box(0, 0.2, 0.04, len, 0.4, 0.08, { b: 0 });
  const n = Math.max(1, Math.round(len / 2)), pw = len / n;
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + (i + 0.5) * pw;
    K.m(K.vary(P.panel, 0.05, 0.01), M.gloss); K.box(x, 0.45 + (h - 0.6) / 2, 0.03, pw - 0.16, h - 0.6, 0.06, { b: 0.03, skip: 'z', ao: 0.25 });
    if (!LOW && h > 2) { K.m(mul(P.panel, 0.82)); K.box(x, 0.95, 0.065, pw - 0.6, 0.5, 0.02, { b: 0 }); }
  }
  K.m(P.dark, M.metal);
  for (let i = 0; i <= n; i += h > 2 ? 2 : 3) K.box(Math.max(-len / 2 + 0.12, Math.min(len / 2 - 0.12, -len / 2 + i * pw)), h / 2, 0.08, 0.24, h, 0.16, { b: 0.03, skip: 'zy' });
  K.m(P.trim, M.gloss); K.box(0, h > 2 ? 1.45 : h - 0.3, 0.07, len, 0.2, 0.03, { b: 0 });
  if (h <= 2) { K.m(P.trim, M.gloss); flat(K, 0, h + 0.115, -th / 2, len, 0.14); }
}

const isFree = (res, x, z, r) => !res.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r);

function dressWall(B, w, P, n, R, res) {
  const K = B.K, { len, h } = w;
  // pipes along the top
  if (len > 3 && h > 3) {
    pipe(K, [[-len / 2 + 0.2, h - 0.35, 0.28], [len / 2 - 0.2, h - 0.35, 0.28]], 0.11, 0x8a94a8, { flange: 3 });
    if (!LOW) pipe(K, [[-len / 2 + 0.2, h - 0.62, 0.22], [len / 2 - 0.2, h - 0.62, 0.22]], 0.06, 0xc07848, { flange: 0 });
  }
  const slots = Math.floor(len / (LOW ? 4.5 : 3.2));
  for (let i = 0; i < slots; i++) {
    const x = -len / 2 + ((i + 0.5) * len) / slots;
    if (!isFree(res, w.x + x, w.z, 1.2)) continue;
    const y = Math.min(2.25, h - 0.9), kind = n++ % 6;
    if (kind === 0) monitorBank(B, x, y, 3, n);
    else if (kind === 1) { rBadge(K, x, y, 0.06, 0.62, { glow: 1.5 }); B.glowHalo(x, y, 0.08, 1.4, 1.4, 0xff3020, 0.3); }
    else if (kind === 2) { vent(K, x, y, 1.6, 0.9); wallLamp(B, x, h - (h > 3 ? 0.95 : 0.3), P.lamp); }
    else if (kind === 3) { for (const d of [-0.5, 0, 0.5]) pipe(K, [[x + d, 0, 0.25], [x + d, h - 0.4, 0.25]], d ? 0.09 : 0.14, d ? 0x7a8498 : 0xb04a40, { flange: 1.6 }); valve(K, x, 1.3, 0.55, 0.22); furn.gauge(B.Z, x + 0.5, 1.9, 0.34, 0.13); }
    else if (kind === 4) { B.dec(B.art('prop' + (n % 2), 160, 224, art.propaganda(n % 2)), x - 0.6, y, 0.1, 1.0, 1.4); breaker(B, x + 0.7, 1.5); }
    else { monitorBank(B, x, y, 1, n); wallLamp(B, x, h - (h > 3 ? 0.95 : 0.3), P.lamp); }
  }
  return n;
}

/** Machinery, ducts and pipes filling the dark between rooms. */
function underworks(room, o) {
  const { B, K, plan, P } = room, R = rng(31), [x0, z0, x1, z1] = plan.box, m = 16, y = -1.2;
  const S = B.S;
  S.m(P.void, 0, 'stone'); S.us = 0.15;
  S.grid(24, 24, (u, v) => { const x = x0 - m * 2 + u * (x1 - x0 + m * 4), z = z0 - m * 2 + v * (z1 - z0 + m * 4); return [x, y, z, 0.8 + 0.3 * Math.sin(x * 0.2 + z * 0.13)]; }, { flip: true, su: 100, sv: 100 });
  const taken = [...(o.keepOut || [])];
  const free = (x, z, r) => {
    for (const [a, b] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (plan.inside(x + a * (r + 0.7), z + b * (r + 0.7))) return false;
    return !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r);
  };
  // long ducts
  for (let z = z0 - 3.5; z < z1 + 6; z += 11) {
    let a = null;
    for (let x = x0 - m; x <= x1 + m; x += 1) {
      const ok = x < x1 + m && free(x, z, 0.6) && (a === null || x - a < 14);
      if (ok && a === null) a = x;
      if (!ok && a !== null) {
        if (x - a > 4) { S.m(0x343a4c, M.metal); S.box((a + x) / 2, y + 0.4, z, x - a - 1, 0.8, 1.1, { b: 0.05, skip: 'y' }); S.m(0x262a38); for (let q = a + 1; q < x - 1; q += 2.5) S.box(q, y + 0.42, z, 0.15, 0.86, 1.2, { b: 0, skip: 'y' }); }
        a = null;
      }
    }
  }
  const count = Math.round((((x1 - x0 + 20) * (z1 - z0 + 20)) / 40) * Math.max(0.5, Q));
  let made = 0;
  for (let i = 0; i < count * 8 && made < count; i++) {
    const x = x0 - 10 + R() * (x1 - x0 + 20), z = z0 - 8 + R() * (z1 - z0 + 16), r = 1 + R() * 1.3, kind = Math.floor(R() * 5);
    if (plan.reach(x, z, 1, 0, 9) >= 9 && plan.reach(x, z, -1, 0, 9) >= 9 && plan.reach(x, z, 0, 1, 9) >= 9 && plan.reach(x, z, 0, -1, 9) >= 9) continue;
    if (!free(x, z, r)) continue;
    taken.push([x, z, r + 0.8]); made++;
    const top = Math.min(plan.clear(x, z - r, 3.5), 0.6 + R() * 2.6), h = top - y;
    if (kind === 0) { // tank
      S.m(0x4a5268, M.metal); S.lathe(x, y, z, [[r * 0.9, 0, 0.6], [r * 0.9, h], [r * 0.7, h + 0.3], [0, h + 0.4]], seg(14, 8));
      S.m(0x8a2a30); S.cyl(x, y + h - 0.5, z, r * 0.92, r * 0.92, 0.25, seg(14, 8), { top: false });
      S.m(0x2a2e3c, M.metal); S.cyl(x, top + 0.3, z, 0.3, 0.3, 0.3, 8);
    } else if (kind === 1) { // fan housing
      S.m(0x3a4054, M.metal); S.box(x, y + h / 2, z, r * 1.7, h, r * 1.7, { b: 0.06, skip: 'y', ao: 0.4 });
      S.m(0x14161e); S.cyl(x, top, z, r * 0.7, r * 0.7, 0.03, 16, { b: 0 });
      S.m(0x6a7288, M.metal); S.ring(x, top + 0.05, z, r * 0.7, 0.07, 16, 4);
      if (!LOW && B.movers.length < 5) B.mover(x, top + 0.08, z, (k) => { k.m(0x8a92a8, M.metal); for (let b = 0; b < 5; b++) { k.push(0, 0, 0, (b / 5) * TAU, 0.4); k.box(r * 0.33, 0, 0, r * 0.6, 0.03, r * 0.28, { b: 0 }); k.pop(); } k.cyl(0, -0.05, 0, 0.15, 0.12, 0.15, 8); }, (mm, t) => { mm.rotation.y = t * 3 + i; });
      else { S.m(0x6a7288); for (let b = -2; b <= 2; b++) S.box(x, top + 0.06, z + b * r * 0.25, r * 1.2, 0.04, 0.08, { b: 0 }); }
    } else if (kind === 2) { // transformer with lights
      S.m(0x444a60, M.metal); S.box(x, y + h / 2, z, r * 1.8, h, r * 1.2, { b: 0.06, skip: 'y', ao: 0.4 });
      S.m(0x2a2e3c); for (let b = -3; b <= 3; b++) S.box(x + b * r * 0.24, top + 0.12, z, 0.08, 0.24, r, { b: 0 });
      for (let b = 0; b < 3; b++) B.E.set(b ? 0x50f0a0 : 0xff4030, 1.8, FXM.blink, R(), 0.5 + R()).box(x - 0.5 + b * 0.5, top - 0.3, z + r * 0.6 + 0.01, 0.14, 0.1, 0.04, { b: 0 });
    } else if (kind === 3) { // pipe bundle
      for (let b = -1; b <= 1; b++) pipe(S, [[x + b * 0.5, y, z + r], [x + b * 0.5, top - 0.3 + b * 0.1, z + r], [x + b * 0.5, top - 0.3 + b * 0.1, z - r], [x + b * 0.5, y, z - r]], 0.18, [0x5a6278, 0x7a4a3a, 0x4a5268][b + 1], { flange: 0, n: 8 });
    } else { // girder block
      S.m(0x2e3244, 0, 'stone'); S.box(x, y + h / 2, z, r * 1.6, h, r * 1.6, { b: 0.08, skip: 'y', ao: 0.5 });
      hazardFlat(S, x, top + 0.01, z, r * 1.3, 0.4, 0, 0x9a7a30, 0x22242e);
      B.E.set(0xff3020, 2, FXM.blink, R(), 0.6).bulb(x, top + 0.15, z + r * 0.5, 0.1);
      B.orb(x, top + 0.2, z + r * 0.5, 0xff3020, 0.8, 0.35);
    }
  }
}

// ---------------------------------------------------------------- wall fittings (local frame, wall at z = 0)
export function monitorBank(B, x, y, n = 3, seed = 0) {
  const K = B.K;
  if (n === 1) {
    K.m(C.ink, M.gloss); K.box(x, y, 0.15, 1.9, 1.25, 0.2, { b: 0.04 });
    const c = SCREEN[seed % 4]; B.screen(x, y, 0.256, 1.7, 1.05, 1 + (seed % 5), c);
    B.glowHalo(x, y, 0.1, 1.8, 1.4, c, 0.22); return;
  }
  K.m(C.ink, M.gloss); K.box(x, y, 0.13, 2.7, 1.5, 0.16, { b: 0.04 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) B.screen(x + (i - 1) * 0.86, y + (j - 0.5) * 0.68, 0.216, 0.78, 0.58, 1 + ((i + j * 2 + seed) % 5), SCREEN[(i + j + seed) % 4]);
  B.glowHalo(x, y, 0.1, 2.4, 1.6, 0x50c0ff, 0.22);
}
export function vent(K, x, y, w, h) {
  K.m(C.dark, M.metal); K.box(x, y, 0.1, w, h, 0.1, { b: 0.02 });
  K.m(0x15171f); K.box(x, y, 0.155, w - 0.16, h - 0.16, 0.01, { b: 0 });
  K.m(C.steel, M.metal); for (let i = 0; i < 5; i++) K.rbox(x, y - h / 2 + 0.18 + (i * (h - 0.36)) / 4, 0.17, w - 0.2, 0.08, 0.04, 0.5, 0, 0, { b: 0 });
}
export function wallLamp(B, x, y, col = 0xcfe4ff, w = 1.4) {
  B.K.m(C.dark, M.metal); B.K.box(x, y, 0.15, w + 0.15, 0.2, 0.2, { b: 0.03 });
  B.K.e(col, 2.2); B.K.box(x, y - 0.02, 0.26, w, 0.1, 0.04, { b: 0 });
  B.glowHalo(x, y - 0.3, 0.12, w * 1.3, 1.5, col, 0.25);
  B.glowPool(x, 1.6, w * 1.8, 2.2, col, 0.16, 0.05);
}
export function breaker(B, x, y) {
  const K = B.K;
  K.m(0x6a7288, M.metal); K.box(x, y, 0.18, 0.8, 1.0, 0.26, { b: 0.03 });
  hazard(K, x, y + 0.38, 0.315, 0.7, 0.12);
  for (let i = 0; i < 4; i++) B.E.set(SCREEN[i], 1.8, FXM.blink, i * 0.27 + x, 0.7 + i * 0.3).box(x - 0.24 + i * 0.16, y + 0.12, 0.32, 0.08, 0.08, 0.03, { b: 0 });
  K.m(C.red, M.gloss); K.rbox(x + 0.15, y - 0.2, 0.36, 0.06, 0.3, 0.06, 0.5);
  pipe(K, [[x - 0.2, y - 0.5, 0.15], [x - 0.2, 0, 0.15]], 0.04, C.dark, { flange: 0, n: 6 });
}
export function sign(B, label, x, y, w = 3, h = 0.7, o = {}, z = 0.22) {
  const r = B.art('sg' + label + (o.bg || ''), Math.round((96 * w) / h), 96, art.plate(label, o));
  B.K.m(C.ink, M.metal); B.K.box(x, y, z, w + 0.12, h + 0.12, 0.1, { b: 0.02 });
  B.dec(r, x, y, z + 0.056, w, h, 1, 1.15);
}
export function banner(B, x, top, w = 1.3, h = 2.6, z = 0.3) {
  const K = B.K;
  K.m(C.gold, M.metal); K.rod([x - w / 2 - 0.15, top, z], [x + w / 2 + 0.15, top, z], 0.04, 0.04, 6);
  for (const s of [-1, 1]) K.ball(x + s * (w / 2 + 0.15), top, z, 0.07);
  B.decalPoly(B.art('banner', 160, 320, art.banner), [[x - w / 2, top], [x - w / 2, top - h], [x, top - h + w * 0.3], [x + w / 2, top - h], [x + w / 2, top]], z, 0, 1.1);
}
export function stencil(B, label, x, z, w, h, fg = '#f2b632', ry = 0) { B.paintOn(label + fg, Math.min(480, Math.round((80 * w) / h)), 80, art.stencil(label, fg, null), x, 0.012, z, w, h, ry); }

// ---------------------------------------------------------------- furniture
export function steelCrate(K, x, y, z, w, h, d, col = 0x5a6478, ry = 0, mark = true) {
  K.push(x, y, z, ry);
  K.m(col, M.gloss); K.box(0, h / 2, 0, w - 0.06, h - 0.04, d - 0.06, { b: 0.04, ao: 0.25 });
  K.m(mul(col, 0.6), M.metal);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (w / 2 - 0.06), h / 2, b * (d / 2 - 0.06), 0.12, h, 0.12, { b: 0.01 });
  for (const e of [0.06, h - 0.06]) K.box(0, e, 0, w, 0.12, d, { b: 0.02 });
  K.m(C.red, M.gloss); K.box(0, h * 0.72, 0, w - 0.03, h * 0.1, d - 0.03, { b: 0 });
  if (mark) { K.m(C.white); rGlyph(K, 0, h * 0.4, d / 2 - 0.03, h * 0.36, 0.015); }
  K.m(C.steelLight, M.metal); for (const a of [-1, 1]) K.box(a * w * 0.3, h * 0.72, d / 2, 0.08, 0.16, 0.04, { b: 0 });
  K.pop();
}
export function drum(K, x, y, z, col = 0xc03a30, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(col, M.gloss); K.cyl(0, 0, 0, 0.36, 0.36, 1.05, seg(14, 8), { k0: 0.7 });
  K.m(mul(col, 0.65), M.metal); for (const e of [0.33, 0.7, 1.0]) K.cyl(0, e, 0, 0.38, 0.38, 0.06, seg(14, 8), { b: 0, top: false });
  K.m(C.hazard); K.cyl(0, 0.45, 0, 0.365, 0.365, 0.16, seg(14, 8), { top: false });
  K.m(C.dark); K.cyl(0.15, 1.05, 0.1, 0.06, 0.06, 0.03, 6, { b: 0 });
  K.pop();
}

function crates(B, s) {
  const K = B.K, w = s.hw * 2, d = s.hd * 2, nx = Math.max(1, Math.round(w / 1.25)), nz = Math.max(1, Math.round(d / 1.25)), cw = w / nx, cd = d / nz;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = s.x - s.hw + (i + 0.5) * cw, z = s.z - s.hd + (j + 0.5) * cd, k = (i + j * 2) % 3;
    if (k === 1) { K.at(x, 0, z, K.rnd(-0.08, 0.08), () => crate(K, Math.min(cw, cd) - 0.1, 0xb88a58)); }
    else if (k === 2 && j === nz - 1) { drum(K, x - 0.25, 0, z + 0.2, 0x3a6aa8, 0.9); drum(K, x + 0.28, 0, z - 0.25, 0xc8a030, 0.9); continue; }
    else steelCrate(K, x, 0, z, cw - 0.08, 1.1, cd - 0.08, k ? 0x6a5a50 : 0x56627a, K.rnd(-0.05, 0.05));
    if (j < nz - 1 || (nz === 1 && i === 0)) steelCrate(K, x + 0.05, 1.1, z, cw * 0.8, 0.85, cd * 0.8, k === 1 ? 0x8a3a3a : 0x6a7488, K.rnd(-0.2, 0.2));
  }
}

export function papers(B, x, y, z, n = 3) {
  const r = B.art('notes', 96, 128, art.notes);
  for (let i = 0; i < n; i++) B.flatDec(r, x + B.K.rnd(-0.25, 0.25), y + 0.006 + i * 0.004, z + B.K.rnd(-0.15, 0.15), 0.3, 0.4, 0, 1, B.K.rnd(-0.7, 0.7));
}

function table(B, s) {
  framed(B, s, 0, (w, d) => {
    const K = B.K, tw = w - 0.2, td = d - 0.7;
    K.m(C.dark, M.metal); for (const a of [-1, 1]) K.box(a * (tw / 2 - 0.5), 0.42, 0, 0.3, 0.84, td * 0.7, { b: 0.04 });
    K.m(0x4a5068, M.gloss); K.block(0, 0.82, 0, tw, 0.1, td, 0.2);
    K.m(C.red, M.gloss); K.block(0, 0.78, 0, tw - 0.1, 0.05, td - 0.1, 0.18);
    B.flatDec(B.art('ops', 384, 256, art.opsMap(true)), 0, 0.926, 0, 1.7, td - 0.2, 1, 1.3);
    B.glowPool(0, 0, 1.6, 1, 0x40c0ff, 0.3, 0.95);
    papers(B, -1.35, 0.92, 0); furn.mug(B.Z, 1.3, 0.92, 0.3, 0xf0f0f0); furn.mug(B.Z, -1.6, 0.92, -0.35, 0xc03030);
    ball(K, 1.4, 1.03, -0.2, 0.11); ball(K, 1.62, 1.03, -0.05, 0.11, 0x3a7ad8);
    for (const a of [-1, 1]) for (const b of [-1, 1]) B.at(a * 1.0, 0, b * (d / 2 - 0.22), b > 0 ? PI : 0, () => { K.m(C.dark, M.metal); K.cyl(0, 0, 0, 0.2, 0.05, 0.45, 8); K.m(0xb02a30, M.cloth); K.puff(0, 0.5, 0, 0.5, 0.12, 0.42, 0.4, 10); });
  });
}

function desk(B, s) {
  framed(B, s, 0, (w, d) => {
    const K = B.K, dd = Math.min(1.1, d - 0.8), z = -d / 2 + dd / 2 + 0.05;
    K.m(0x5a6278, M.gloss);
    for (const a of [-1, 1]) { K.box(a * (w / 2 - 0.5), 0.42, z, 0.8, 0.84, dd - 0.1, { b: 0.03 }); K.m(0x7a8298, M.gloss); for (let i = 0; i < 3; i++) K.box(a * (w / 2 - 0.5), 0.18 + i * 0.25, z + dd / 2 - 0.04, 0.7, 0.2, 0.03, { b: 0.01 }); K.m(0x5a6278, M.gloss); }
    K.m(C.dark); K.box(0, 0.5, z - dd / 2 + 0.1, w - 1.6, 0.6, 0.05, { b: 0 });
    K.m(0x8a90a4, M.gloss); K.box(0, 0.88, z, w - 0.05, 0.08, dd, { b: 0.02 });
    furn.monitor(B.R, -0.9, 0.92, z - 0.1, 0.75, 0.52, 2, 0x50f0a0, 0x4a5064, 0.15);
    furn.monitor(B.R, 0.15, 0.92, z - 0.15, 0.75, 0.52, 3, 0xff5040, 0x4a5064, -0.1);
    furn.keyboard(B.Z, -0.4, 0.92, z + 0.35, 0x3a3e50);
    furn.paperStack(B.Z, 1.3, 0.92, z - 0.1, 6); papers(B, 0.8, 0.92, z + 0.25, 2); furn.mug(B.Z, -1.65, 0.92, z + 0.3, 0xc03030);
    // key hook board
    K.m(C.wood, 0, 'wood'); K.box(1.2, 1.9, -d / 2 + 0.12, 1.0, 0.6, 0.06);
    K.m(C.gold, M.metal); for (let i = 0; i < 4; i++) if (i !== 2) { K.torus(0.9 + i * 0.2, 1.95, -d / 2 + 0.17, 0.05, 0.015, 8, 4); K.box(0.9 + i * 0.2, 1.82, -d / 2 + 0.17, 0.025, 0.16, 0.02, { b: 0 }); }
    B.at(-0.4, 0, d / 2 - 0.4, PI + 0.3, () => sci.officeChair(B.Z, 0x8a2a30));
  });
}

function lockers(B, s, ry) {
  framed(B, s, ry, (w, d) => {
    const K = B.K, n = Math.round(w / 0.66), lw = w / n, h = 2.2, dd = Math.min(d, 0.8), z = -d / 2 + dd / 2;
    K.m(C.dark, M.metal); K.box(0, h / 2, z, w, h, dd, { b: 0.03, ao: 0.2 });
    K.m(C.red, M.gloss); K.box(0, h + 0.06, z, w + 0.04, 0.12, dd + 0.04, { b: 0.02 });
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * lw, f = z + dd / 2;
      K.m(i % 3 === 1 ? 0xa83a3a : 0x7a86a0, M.gloss); K.box(x, h / 2 + 0.05, f + 0.01, lw - 0.06, h - 0.25, 0.04, { b: 0.015 });
      K.m(C.ink); for (let v = 0; v < 4; v++) K.box(x, h - 0.35 - v * 0.08, f + 0.035, lw * 0.55, 0.03, 0.01, { b: 0 });
      K.m(C.steelLight, M.metal); K.box(x + lw * 0.3, 1.1, f + 0.05, 0.04, 0.2, 0.04, { b: 0 });
      K.m(C.white); K.box(x, 1.5, f + 0.035, 0.2, 0.08, 0.01, { b: 0 });
    }
  });
}

function machines(B, s, ry) {
  framed(B, s, ry, (w, d) => {
    const K = B.K, n = Math.max(1, Math.round(w / 2)), mw = w / n;
    for (let i = 0; i < n; i++) B.at(-w / 2 + (i + 0.5) * mw, 0, -0.1, 0, () => {
      const kind = i % 3, bw = mw - 0.12, bd = d - 0.5;
      if (kind === 0) sci.mainframe(B.R, bw, 2.3, bd, 0x6a7288, { band: C.red, glow: 0xff5040, reels: i === 0 && !LOW, mode: 4 });
      else if (kind === 1) { // containment tank of confiscated balls
        K.m(C.dark, M.metal); K.cyl(0, 0, 0, 0.85, 0.8, 0.5, seg(20)); K.cyl(0, 2.2, 0, 0.8, 0.7, 0.3, seg(20));
        K.m(C.red, M.gloss); K.cyl(0, 0.3, 0, 0.84, 0.83, 0.12, seg(20), { top: false });
        K.e(0x40c0ff, 1.6); K.cyl(0, 0.5, 0, 0.65, 0.65, 0.03, seg(20), { b: 0 });
        for (let b = 0; b < 7; b++) ball(K, Math.cos(b * 2.4) * 0.38, 0.75 + b * 0.2, Math.sin(b * 2.4) * 0.38, 0.17, [0xe8483c, 0x3a7ad8, 0xf0b030][b % 3], b);
        B.G.mat(0x90d8ff); B.G.cyl(0, 0.5, 0, 0.7, 0.7, 1.7, seg(20), { top: false });
        K.m(C.steelLight, M.metal); for (let b = 0; b < 4; b++) K.rod([Math.cos(b * HP + 0.78) * 0.74, 0.5, Math.sin(b * HP + 0.78) * 0.74], [Math.cos(b * HP + 0.78) * 0.74, 2.2, Math.sin(b * HP + 0.78) * 0.74], 0.04, 0.04, 6);
        pipe(K, [[0, 2.5, 0], [0, 2.9, 0], [0, 2.9, -d / 2]], 0.1, 0x8a94a8, { flange: 0 });
        B.orb(0, 1.4, 0, 0x40b0ff, 1.6, 0.4); B.glowPool(0, 1.3, 1.4, 1.4, 0x40b0ff, 0.3, 0.05);
      } else { // coin sorter
        K.m(0x56607a, M.gloss); K.box(0, 0.6, 0, bw, 1.2, bd, { b: 0.06, ao: 0.2 });
        K.m(C.steelLight, M.metal); K.lathe(0, 1.2, -0.1, [[0.3, 0], [0.7, 0.6], [0.75, 0.7], [0.68, 0.7], [0.3, 0.2]], seg(16));
        K.m(0xffc23a, M.metal); K.ball(0, 1.75, -0.1, 0.6, 0.2, 0.6, 12, 6);
        hazard(K, 0, 0.2, bd / 2 + 0.005, bw - 0.2, 0.2);
        K.m(C.ink); K.box(0, 0.75, bd / 2, bw * 0.6, 0.5, 0.04, { b: 0.01 });
        B.screen(0, 0.75, bd / 2 + 0.025, bw * 0.55, 0.42, 2, 0xffb040);
        for (let b = 0; b < 3; b++) B.glint(Math.cos(b * 2) * 0.3, 2.0, Math.sin(b * 2) * 0.3, 0xffe080, 0.35, 2, b / 3, 0.6);
      }
    });
  });
}

function bunks(B, s, ry) {
  framed(B, s, ry, (w, d) => {
    const K = B.K, n = Math.max(1, Math.round(w / 2.3)), bw = w / n, L = Math.min(2.3, d - 0.1), D = 1.2;
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + (i + 0.5) * bw;
      // head against the wall
      B.at(cx - 0.3, 0, -d / 2 + L / 2 + 0.05, -HP, () => {
        K.m(C.steelDark, M.metal);
        for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * L / 2, 1.05, b * D / 2, 0.09, 2.1, 0.09, { b: 0.01 });
        for (const a of [-1, 1]) for (const y of [0.9, 2.0]) K.box(a * L / 2, y, 0, 0.06, 0.06, D, { b: 0 });
        for (const y of [0.4, 1.5]) {
          const top = (y > 1) !== (i % 2 === 1);
          K.m(C.steelDark, M.metal); K.box(0, y, 0, L, 0.08, D, { b: 0.02 });
          K.m(0xe8e4dc, M.cloth, 'cloth'); K.puff(0, y + 0.13, 0, L - 0.1, 0.2, D - 0.1, 0.3, 12);
          K.m(top ? 0x4a4e66 : 0xb02a30, M.cloth, 'cloth'); K.puff(0.3, y + 0.17, 0, L - 0.7, 0.22, D - 0.04, 0.3, 12);
          K.m(top ? C.red : 0x2a2c3a, M.cloth); K.box(0.7, y + 0.285, 0, 0.2, 0.01, D - 0.2, { b: 0 });
          K.m(0xffffff, M.cloth); K.puff(-0.82, y + 0.3, 0, 0.4, 0.16, 0.7, 0.5, 10);
        }
        K.m(C.steel, M.metal); for (let r = 0; r < 5; r++) K.box(0.75, 0.3 + r * 0.35, -D / 2 - 0.05, 0.4, 0.04, 0.04, { b: 0 });
        for (const a of [0.55, 0.95]) K.box(a, 1.0, -D / 2 - 0.05, 0.05, 1.9, 0.05, { b: 0 });
      });
      steelCrate(K, cx + 0.75, 0, -d / 2 + 0.4, 0.6, 0.7, 0.6, 0x4a5064, 0, false);
      K.m(0x1e1e28, M.gloss); for (const a of [0, 0.2]) K.box(cx + 0.65 + a, 0.14, 0.4, 0.14, 0.28, 0.28, { b: 0.04 });
      if (i % 2 === 0) { K.m(0x1e1e28, M.cloth); K.ball(cx + 0.75, 0.72, -d / 2 + 0.4, 0.18, 0.12, 0.18, 10, 6); K.box(cx + 0.75, 0.72, -d / 2 + 0.58, 0.26, 0.03, 0.16, { b: 0 }); }
      else { K.e(0xffc880, 1.6); K.ball(cx + 0.75, 0.85, -d / 2 + 0.4, 0.12, 0.14, 0.12, 8, 6, { ao: 0 }); B.orb(cx + 0.75, 0.9, -d / 2 + 0.4, 0xffb060, 1, 0.4); }
    }
  });
}

function files(B, s, ry) {
  framed(B, s, ry, (w, d) => {
    const K = B.K, n = Math.floor(w / 0.75), fw = w / n, z = -d / 2 + 0.45;
    for (let i = 0; i < n; i++) B.at(-w / 2 + (i + 0.5) * fw, 0, z, 0, () => {
      if (i % 4 === 3) { // shelf of ledgers
        K.m(C.steelDark, M.metal); for (const a of [-1, 1]) K.box(a * (fw / 2 - 0.04), 1.0, 0, 0.06, 2.0, 0.6, { b: 0 });
        for (let r = 0; r < 4; r++) { K.m(C.steel, M.metal); K.box(0, 0.15 + r * 0.58, 0, fw, 0.04, 0.6, { b: 0 }); if (r < 3) furn.bookRow(B.Z, -fw / 2 + 0.08, fw / 2 - 0.08, 0.17 + r * 0.58, 0.05, 0.45, 0.4, [0x8a2a30, 0x3a3e50, 0x6a5a48, 0x4a5a70]); }
        return;
      }
      const rows = i % 3 === 2 ? 3 : 4;
      B.at(0, 0, 0, 0, () => {
        const h = sci.filing(B.Z, i % 2 ? 0x6e7890 : 0x7c8498, rows);
        if (i % 3 === 0) furn.paperStack(B.Z, 0, h, 0, 4);
        else if (i % 3 === 2) { K.m(0xc8a070); K.box(0, h + 0.2, 0, 0.5, 0.4, 0.5, { b: 0.02 }); K.m(C.red); K.box(0, h + 0.22, 0.255, 0.3, 0.08, 0.01, { b: 0 }); }
      }, 0, 0, [fw / 0.62, 1.15, 1.2]);
    });
    if (d > 1.2) for (let i = 0; i < 3; i++) { const x = -w / 2 + 1 + i * (w - 2) / 2; K.m(0xc09a68); K.rbox(x, 0.22, d / 2 - 0.28, 0.6, 0.44, 0.45, 0, K.rnd(-0.2, 0.2)); K.m(0xe8dcc0); K.box(x, 0.445, d / 2 - 0.28, 0.6, 0.01, 0.1, { b: 0 }); }
  });
}

/** Facing for a solid: away from the wall it stands against. */
export function facing(plan, s) {
  const opts = [[0, s.x, s.z - s.hd - 0.4], [HP, s.x - s.hw - 0.4, s.z], [-HP, s.x + s.hw + 0.4, s.z], [PI, s.x, s.z + s.hd + 0.4]];
  const order = s.hd > s.hw ? [opts[1], opts[2], opts[0], opts[3]] : opts;
  return (order.find(([, x, z]) => !plan.inside(x, z)) || order[0])[0];
}

const KINDS = { crates, table, desk, lockers, machines, bunks, files };
export function furnish(room, extra = {}) {
  const { B, K, plan } = room;
  for (const s of room.ctx.D.solids) {
    if (s.kind === 'rail') continue;
    if (s.r) B.blob(s.x, s.z, s.r * 0.6, s.r * 0.6, 0.5, 0.4, 0.05); else B.blob(s.x, s.z, s.hw, s.hd, 0.6, 0.45, 0.05);
    const fn = extra[s.kind] || KINDS[s.kind];
    if (fn) fn(B, s, s.r ? 0 : facing(plan, s));
    else if (s.kind === 'plant') planter(K, s.x, s.z, 1.2, 0x3a3e50, 4);
    else if (s.r) { K.m(C.steel, M.metal); K.cyl(s.x, 0, s.z, s.r, s.r, 1.2, 16); }
    else steelCrate(K, s.x, 0, s.z, s.hw * 2, 1.2, s.hd * 2);
  }
}

/** A low generator block filling a gap between corridors. */
export function generator(B, [x0, z0, x1, z1], col = 0xff5030) {
  const K = B.K, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0 - 1.6, d = z1 - z0 - 1.6;
  K.m(0x2a2e3c, M.metal); K.box(cx, -0.5, cz, w + 0.6, 1.4, d + 0.6, { b: 0.05 });
  hazardFlat(K, cx, 0.21, cz + d / 2 + 0.1, w, 0.3); hazardFlat(K, cx, 0.21, cz - d / 2 - 0.1, w, 0.3);
  const along = w >= d, L = along ? w : d, r = Math.min(0.9, (along ? d : w) / 2 - 0.2), e = L < 8 ? 0.5 : 0.8;
  B.at(cx, 0.2, cz, along ? 0 : HP, () => {
    K.m(0x6a7488, M.metal); K.rod([-L / 2 + e * 1.8, r, 0], [L / 2 - e * 1.8, r, 0], r, r, seg(18, 10), { bottom: true });
    for (let x = -L / 2 + e * 2 + 0.3; x <= L / 2 - e * 2 - 0.3; x += 1.2) {
      K.m(C.dark, M.metal); K.rod([x - 0.1, r, 0], [x + 0.1, r, 0], r * 1.12, r * 1.12, seg(18, 10), { b: 0, bottom: true });
      if (x + 1.2 <= L / 2 - e * 2 - 0.3) B.E.set(col, 2, FXM.chase, (x / L) * 2, 0.8).rod([x + 0.45, r, 0], [x + 0.75, r, 0], r * 1.03, r * 1.03, seg(18, 10), { top: false });
    }
    for (const s of [-1, 1]) {
      K.m(0x4a5268, M.gloss); K.box(s * (L / 2 - e), 0.8, 0, e * 1.9, 1.6, r * 2.4, { b: 0.08 });
      K.m(C.red, M.gloss); K.box(s * (L / 2 - e), 1.62, 0, e * 1.5, 0.06, r * 2, { b: 0.02 });
      pipe(K, [[s * (L / 2 - e), 1.6, -r * 0.6], [s * (L / 2 - e), 2.0, -r * 0.6], [s * (L / 2 - e * 2 - 0.6), 2.0, -r * 0.6], [s * (L / 2 - e * 2 - 0.6), r * 1.5, -r * 0.4]], 0.1, 0xc07848, { flange: 0 });
    }
    B.glowPool(0, 0, L / 2, r * 3, col, 0.35, 0.03, 2);
  });
}

// ---------------------------------------------------------------- lifts and stairs
function liftDoors(room, x, z, w, h) {
  return [-1, 1].map((s) => {
    const g = room.piece((b, K) => {
      K.m(0xa8b0c4, M.metal); K.box((s * w) / 4, h / 2, 0, w / 2 - 0.02, h, 0.12, { b: 0.02 });
      K.m(C.red, M.gloss); K.box((s * w) / 4, h * 0.5, 0.065, w / 2 - 0.1, 0.3, 0.02, { b: 0 });
      hazard(K, (s * w) / 4, 0.2, 0.065, w / 2 - 0.1, 0.25);
      K.m(C.dark); K.box(s * 0.04, h / 2, 0.07, 0.06, h, 0.02, { b: 0 });
    });
    g.position.set(x, 0, z); return g;
  });
}

/** Lift set into a north wall at (x, z). Returns apply(k) where k = 1 is open. */
export function wallLift(room, x, z, label = 'B2') {
  const { B, K } = room, w = 3.4, h = 3.0, d = 2.6;
  B.at(x, 0, z, 0, () => {
    // shaft housing
    K.m(0x5a6278, M.gloss);
    for (const s of [-1, 1]) K.box(s * (w / 2 + 0.9), 2.2, -d / 2 - 0.1, 1.8, 6.4, d + 0.2, { b: 0.05, ao: 0.3 });
    K.box(0, h + 1.2, -d / 2 - 0.1, w, 2.4, d + 0.2, { b: 0.05 });
    K.box(0, 1.5, -d - 0.2, w + 0.4, 5, 0.4, { b: 0 });
    K.m(C.ink); K.box(0, 5.45, -d / 2 - 0.1, w + 3.8, 0.16, d + 0.4, { b: 0.03 });
    // car interior
    K.m(0xc8ccd8, M.metal); K.box(0, h / 2, -d + 0.03, w, h, 0.06, { b: 0 });
    for (const s of [-1, 1]) K.box(s * (w / 2 - 0.03), h / 2, -d / 2, 0.06, h, d, { b: 0 });
    K.m(0x6a6e80, M.gloss); K.box(0, -0.05, -d / 2, w, 0.1, d, { b: 0 });
    K.m(C.gold, M.metal); K.rod([-w / 2 + 0.2, 1.1, -d + 0.2], [w / 2 - 0.2, 1.1, -d + 0.2], 0.04, 0.04, 6);
    rBadge(K, 0, 2.0, -d + 0.06, 0.5);
    K.e(0xfff0d0, 2); K.box(0, h - 0.05, -d / 2, w - 0.8, 0.06, 0.8, { b: 0 });
    B.glowHalo(0, 1.6, -d + 0.1, 2, 1.8, 0xffe0b0, 0.4);
    // frame
    K.m(C.steelLight, M.metal);
    for (const s of [-1, 1]) K.box(s * (w / 2 + 0.2), h / 2, 0.1, 0.4, h, 0.4, { b: 0.05 });
    K.box(0, h + 0.2, 0.1, w + 0.8, 0.4, 0.4, { b: 0.05 });
    for (const s of [-1, 1]) { K.push(s * (w / 2 + 0.2), 1.5, 0.305, 0, 0, HP); hazard(K, 0, 0, 0, h - 0.2, 0.26); K.pop(); }
    rBadge(K, 0, h + 1.5, 0, 0.75, { glow: 1.7, d: 0.1 });
    B.glowHalo(0, h + 1.5, 0.03, 2, 1.8, 0xff3020, 0.35);
    // call panel with key slot
    K.m(C.ink, M.gloss); K.box(w / 2 + 1.0, 1.5, 0.08, 0.8, 1.3, 0.16, { b: 0.03 });
    B.dec(B.art('lk', 192, 64, art.stencil('LIFT KEY', '#f2b632', '#2a2c3a')), w / 2 + 1.0, 1.95, 0.166, 0.7, 0.23, 1, 1.2);
    K.m(C.gold, M.metal); K.disc(w / 2 + 1.0, 1.55, 0.16, 0.16, 0.04, 14); K.m(0x000000); K.box(w / 2 + 1.0, 1.55, 0.205, 0.04, 0.18, 0.01, { b: 0 });
    sign(B, 'LIFT ' + label, -w / 2 - 1.05, 2.4, 1.5, 0.5, { mark: false }, 0.05);
    hazardFlat(K, 0, 0.012, 0.35, w + 0.6, 0.5);
    K.m(0x4a5064, M.metal); flat(K, 0, 0.008, 1.5, w, 1.8);
  });
  const doors = liftDoors(room, x, z - 0.15, w, h);
  const state = (col, txt) => room.piece((b) => b.at(x, 0, z, 0, () => {
    b.E.set(col, 2.4, FXM.breathe, 0, 3).bulb(w / 2 + 1.0, 1.15, 0.2, 0.1);
    b.orb(w / 2 + 1.0, 1.15, 0.3, col, 0.8, 0.6, 3);
    for (const s of [-1, 1]) { b.E.set(col, 2.4, FXM.blink, s > 0 ? 0.5 : 0, 1).bulb(s * (w / 2 + 0.2), h + 0.55, 0.2, 0.14); b.orb(s * (w / 2 + 0.2), h + 0.55, 0.3, col, 0.9, 0.5); }
    b.K.m(C.ink); b.K.box(-w / 2 - 1.05, 1.6, 0.08, 1.3, 0.6, 0.12, { b: 0.02 });
    b.dec(b.art('ld' + txt, 192, 80, art.liftDial(txt, art.css(col))), -w / 2 - 1.05, 1.6, 0.146, 1.2, 0.5, 1, 1.6);
    b.glowPool(0, 1.4, 2.6, 2.2, col, 0.35, 0.05);
  }), { cast: false });
  const off = state(0xff3020, 'LOCKED'), on = state(0x40f080, 'READY');
  return (k) => {
    doors.forEach((g, i) => { g.position.x = x + (i ? 1 : -1) * k * (w / 2 - 0.05); });
    off.visible = k < 0.1; on.visible = k >= 0.1;
  };
}

/** Open freight lift at a south edge, kept low so the camera sees past it. */
export function deckLift(room, x, z, label = 'B1') {
  const { B, K } = room, w = 4, d = 3.2;
  B.at(x, 0, z, 0, () => {
    // deck spans the portal and runs out past the wall line
    K.m(C.dark, M.metal); K.box(0, -0.6, 0.4, w + 0.4, 1.2, d + 0.4, { b: 0.04 });
    K.m(0x8a92a8, M.metal); K.box(0, 0.015, 0.4, w, 0.03, d, { b: 0 });
    hazardFlat(K, 0, 0.035, 0.4 - d / 2 + 0.2, w, 0.4); hazardFlat(K, 0, 0.035, 0.4 + d / 2 - 0.2, w, 0.4);
    for (const s of [-1, 1]) hazardFlat(K, s * (w / 2 - 0.2), 0.036, 0.4, d - 0.8, 0.4, HP);
    K.m(C.red, M.gloss); rFlat(K, 0, 0.03, 0.5, 1.5);
    for (const s of [-1, 1]) {
      const px = s * (w / 2 + 0.35);
      // guide masts with counterweights
      K.m(C.hazard, M.gloss); K.box(px, 0.6, 1.6, 0.35, 3.6, 0.35, { b: 0.04 });
      K.m(C.dark, M.metal); K.box(px, 0.6, 1.6, 0.45, 0.3, 0.45); K.box(px, 2.4, 1.6, 0.5, 0.2, 0.5);
      B.E.set(0xffa020, 2.4, FXM.blink, s > 0 ? 0.5 : 0, 0.9).bulb(px, 2.62, 1.6, 0.16); B.orb(px, 2.65, 1.6, 0xffa020, 1.0, 0.5);
      K.m(C.steelLight, M.metal); K.rod([px, 1.0, 0.1], [px, 1.0, 2.1], 0.05, 0.05, 6); K.rod([px, 0.55, 0.1], [px, 0.55, 2.1], 0.04, 0.04, 6);
      for (const q of [0.1, 2.1]) K.rod([px, 0, q], [px, 1.0, q], 0.05, 0.05, 6);
      K.m(0x20222c); K.rod([px - s * 0.25, 0, 1.9], [px - s * 0.25, 2.4, 1.9], 0.025, 0.025, 4);
    }
    K.m(C.steelLight, M.metal); K.rod([-w / 2 - 0.35, 1.0, 2.1], [w / 2 + 0.35, 1.0, 2.1], 0.05, 0.05, 6);
    K.m(C.dark, M.metal); K.box(0, 0.3, 2.1, w + 0.6, 0.6, 0.12, { b: 0.02 });
    // control pedestal
    K.m(C.dark, M.metal); K.box(w / 2 + 0.9, 0.6, 0.3, 0.6, 1.2, 0.5, { b: 0.05 });
    B.at(w / 2 + 0.9, 1.21, 0.3, 0, () => B.screen(0, 0, 0, 0.45, 0.35, 4, 0x50f0a0), -HP);
    B.E.set(0x40f080, 1.8, FXM.chevron, 0, 1.2).flat(0, 0.04, -1.9, 1.0, 1.2, 1, 1.2);
  });
  stencil(B, 'LIFT ' + label, x - 3.9, z - 1.0, 2.6, 0.7);
}

/** Stairs climbing out through a south edge. */
export function stairsUp(room, x, z) {
  const { B, K } = room, w = 3.6;
  B.at(x, 0, z, 0, () => {
    hazardFlat(K, 0, 0.012, -0.4, w, 0.5);
    for (let i = 0; i < 9; i++) {
      const y = 0.16 * (i + 1), zz = 0.25 + i * 0.5;
      K.m(0x8a92a8, M.metal); K.box(0, y / 2 - 0.6, zz, w, y + 1.2, 0.5, { b: 0.02, skip: 'y' });
      K.m(C.hazard); flat(K, 0, y + 0.005, zz - 0.18, w - 0.1, 0.1);
    }
    for (const s of [-1, 1]) {
      K.m(C.dark, M.metal); K.beam([s * (w / 2 + 0.15), 0.3, 0], [s * (w / 2 + 0.15), 1.75, 4.5], 0.3, 0.6);
      K.m(C.steelLight, M.metal); K.rod([s * (w / 2 + 0.15), 1.1, 0], [s * (w / 2 + 0.15), 2.5, 4.5], 0.05, 0.05, 6);
      for (let i = 0; i < 4; i++) { const t = i / 3; K.rod([s * (w / 2 + 0.15), 0.4 + t * 1.4, t * 4.4], [s * (w / 2 + 0.15), 1.1 + t * 1.37, t * 4.4], 0.04, 0.04, 6); B.E.set(0xff60b0, 2, FXM.chase, i / 4, 0.8).bulb(s * (w / 2 + 0.15), 0.75 + t * 1.4, t * 4.4 + 0.1, 0.07); }
    }
    B.glowPool(0, 0.5, 3, 3, 0xff60b0, 0.3, 0.05);
    B.glowPool(0, 4, 3, 2, 0xc060ff, 0.4, 1.6);
  });
}

// ---------------------------------------------------------------- extra clutter
/**
 * Adds a piece of clutter with its own collider, but only where it clears every keep point,
 * find and portal. Returns false when the spot is taken.
 */
export function clutter(room, kind, x, z, ry = 0) {
  const { B, K, A, ctx } = room, D = ctx.D;
  const [hw, hd] = { shelf: [1.1, 0.4], console: [1.0, 0.45], drums: [0.8, 0.45], crate: [0.6, 0.6], bench: [1.0, 0.35], cooler: [0.35, 0.35], server: [0.6, 0.5], gold: [0.8, 0.5], mess: [1.3, 0.9], study: [1.3, 0.8] }[kind];
  const side = Math.abs(Math.sin(ry)) > 0.5, ex = side ? hd : hw, ez = side ? hw : hd;
  const dist = (px, pz) => Math.hypot(Math.max(Math.abs(px - x) - ex, 0), Math.max(Math.abs(pz - z) - ez, 0));
  if ((D.keep || []).some(([a, b, r]) => dist(a, b) < r) || D.spots.some(([a, b, r]) => dist(a, b) < Math.min(r, 2.2))) return false;
  A.rect(x, z, ex, ez);
  B.blob(x, z, ex, ez, 0.4, 0.4, 0.05);
  B.at(x, 0, z, ry, () => {
    if (kind === 'shelf') {
      K.m(C.steelDark, M.metal); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 1.05, 1.0, b * 0.35, 0.07, 2.0, 0.07, { b: 0 });
      for (let r = 0; r < 4; r++) {
        K.m(C.steel, M.metal); K.box(0, 0.15 + r * 0.6, 0, 2.2, 0.05, 0.78, { b: 0 });
        if (r === 3) break;
        for (let i = 0; i < 4; i++) {
          const px = -0.78 + i * 0.52, y = 0.175 + r * 0.6, q = K.R();
          if (q < 0.4) { K.m(K.vary(0xc09a68, 0.1)); K.box(px, y + 0.2, 0, 0.44, 0.4, 0.55, { b: 0.02 }); K.m(C.red); K.box(px, y + 0.22, 0.28, 0.2, 0.08, 0.01, { b: 0 }); }
          else if (q < 0.7) { K.m(C.dark); K.box(px, y + 0.06, 0, 0.44, 0.12, 0.5, { b: 0.01 }); for (let b = 0; b < 2; b++) ball(K, px - 0.1 + b * 0.2, y + 0.2, 0.1, 0.09, K.pick([0xe8483c, 0x3a7ad8, 0xf0b030])); }
          else { K.m(K.pick([0x8a3a3a, 0x4a6a8a, 0x5a7a5a]), M.gloss); K.box(px, y + 0.16, 0, 0.42, 0.32, 0.5, { b: 0.03 }); }
        }
      }
    } else if (kind === 'console') {
      K.m(0x4a5268, M.gloss); K.box(0, 0.45, 0, 2.0, 0.9, 0.9, { b: 0.05, ao: 0.2 });
      K.m(C.red, M.gloss); K.box(0, 0.6, 0.455, 1.9, 0.1, 0.02, { b: 0 });
      K.m(C.ink, M.gloss); K.box(0, 1.35, -0.3, 1.9, 0.9, 0.25, { b: 0.04 });
      B.screen(-0.46, 1.37, -0.17, 0.82, 0.66, 1 + (Math.abs(Math.round(x)) % 5), SCREEN[Math.abs(Math.round(z)) % 4]);
      B.screen(0.46, 1.37, -0.17, 0.82, 0.66, 1 + (Math.abs(Math.round(z)) % 5), SCREEN[(Math.abs(Math.round(x)) + 1) % 4]);
      K.m(C.dark); K.box(0, 0.92, 0.15, 1.8, 0.05, 0.5, { b: 0.01 });
      for (let i = 0; i < 10; i++) B.E.set(SCREEN[i % 4], 1.6, FXM.blink, i * 0.37 + x, 0.6 + (i % 3) * 0.4).box(-0.75 + (i % 5) * 0.16, 0.96, 0.05 + Math.floor(i / 5) * 0.18, 0.1, 0.03, 0.1, { b: 0 });
      K.m(C.red, M.gloss); K.ball(0.5, 0.97, 0.15, 0.12, 0.08, 0.12, 10, 6);
      B.glowPool(0, 1.1, 1.5, 1.0, 0x50c0ff, 0.25, 0.05);
    } else if (kind === 'drums') { drum(K, -0.4, 0, 0, 0xc03a30); drum(K, 0.4, 0, 0.05, 0x3a6aa8); }
    else if (kind === 'crate') { steelCrate(K, 0, 0, 0, 1.15, 1.0, 1.15); steelCrate(K, 0, 1.0, 0, 0.8, 0.7, 0.8, 0x8a3a3a, 0.3); }
    else if (kind === 'bench') {
      K.m(C.dark, M.metal); for (const a of [-1, 1]) K.box(a * 0.8, 0.22, 0, 0.1, 0.44, 0.5, { b: 0.01 });
      K.m(0xb02a30, M.cloth, 'cloth'); K.puff(0, 0.5, 0, 2.0, 0.16, 0.62, 0.35, 12);
    } else if (kind === 'cooler') {
      K.m(0xe0e4ec, M.gloss); K.box(0, 0.55, 0, 0.5, 1.1, 0.5, { b: 0.05 });
      K.e(0x60b0ff, 0.8, M.soft); K.lathe(0, 1.1, 0, [[0.08, 0], [0.22, 0.12], [0.22, 0.5], [0.15, 0.58], [0, 0.58]], 12);
      K.m(C.red); K.box(-0.08, 0.8, 0.26, 0.06, 0.08, 0.05, { b: 0 }); K.m(0x3a7ad8); K.box(0.08, 0.8, 0.26, 0.06, 0.08, 0.05, { b: 0 });
    } else if (kind === 'server') {
      K.m(C.ink, M.gloss); K.box(0, 1.1, 0, 1.1, 2.2, 0.95, { b: 0.05 });
      for (let r = 0; r < 8; r++) { K.m(0x4a5068, M.metal); K.box(0, 0.3 + r * 0.23, 0.48, 0.9, 0.17, 0.02, { b: 0 }); for (let i = 0; i < 3; i++) B.E.set(i === 2 && r % 3 === 0 ? 0xff4030 : 0x50f0a0, 1.8, FXM.blink, K.R(), 0.8 + K.R() * 2).box(-0.3 + i * 0.14, 0.3 + r * 0.23, 0.5, 0.07, 0.05, 0.02, { b: 0 }); }
    } else if (kind === 'mess' || kind === 'study') {
      const mess = kind === 'mess';
      K.m(C.dark, M.metal); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 1.1, 0.42, b * 0.4, 0.08, 0.84, 0.08, { b: 0 });
      K.m(mess ? 0x8a90a4 : 0x7a5040, M.gloss, mess ? 'plain' : 'wood'); K.box(0, 0.86, 0, 2.6, 0.08, 1.1, { b: 0.02 });
      for (const b of [-1, 1]) { K.m(mess ? 0xa82a30 : 0x4a3a34, M.cloth); K.box(0, 0.48, b * (hd - 0.12), 2.2, 0.08, 0.26, { b: 0.02 }); K.m(C.dark); for (const a of [-0.9, 0.9]) K.box(a, 0.22, b * (hd - 0.12), 0.08, 0.44, 0.2, { b: 0 }); }
      if (mess) {
        for (let i = 0; i < 4; i++) { const px = -0.8 + i * 0.55, pz = i % 2 ? 0.25 : -0.25; furn.plate(B.Z, px, 0.9, pz, 0.17); K.m([0xd8a050, 0x80b050, 0xc05040, 0xe8d080][i]); K.ball(px, 0.96, pz, 0.09, 0.05, 0.09, 8, 5); furn.mug(B.Z, px + 0.22, 0.9, -pz * 0.6, i % 2 ? 0xc03030 : 0xf0f0f0); }
      } else {
        furn.bookStack(B.Z, -0.9, 0.9, -0.1, 5, [0x8a2a30, 0x3a3e50, 0x6a5a48]); furn.paperStack(B.Z, 0.9, 0.9, 0.1, 6); papers(B, 0, 0.9, 0.05, 4);
        sci.deskLamp(B.R, 0.5, 0.9, -0.3, 0, false); B.glowPool(0.4, 0, 1.2, 0.7, 0xffc070, 0.4, 0.93);
      }
    } else if (kind === 'gold') {
      K.m(0x8a6a48, 0, 'planks'); K.box(0, 0.08, 0, 1.6, 0.16, 1.0, { b: 0.02 });
      K.m(0xffc23a, M.metal);
      for (let l = 0; l < 4; l++) for (let i = 0; i < 4 - l; i++) for (let j = 0; j < 2; j++) K.box((i - (3 - l) / 2) * 0.36, 0.25 + l * 0.17, (j - 0.5) * 0.46, 0.32, 0.16, 0.42, { b: 0.04 });
      for (let b = 0; b < 3; b++) B.glint(-0.5 + b * 0.5, 0.9, 0.1, 0xfff0b0, 0.35, 2, b / 3, 0.5);
    }
  });
  return true;
}

/** Cable run lying on the floor. */
export function cables(K, pts, cols = [0x22242e, 0xa82a30, 0xc89a30]) {
  cols.slice(0, LOW ? 1 : 3).forEach((c, i) => { K.m(c, M.gloss); K.tube(curve(pts.map(([x, z], j) => [x + i * 0.12 + Math.sin(j * 3 + i) * 0.08, 0.04, z + i * 0.1]), pts.length * 6), 0.04, 5); });
}
/** Grated vent set in the floor. */
export function floorVent(B, x, z, w = 1.6, d = 1.0, col = 0) {
  const K = B.K;
  K.m(C.dark, M.metal); flat(K, x, 0.01, z, w + 0.16, d + 0.16);
  if (col) B.E.set(col, 0.45, FXM.breathe, x, 1.5).flat(x, 0.014, z, w, d); else { K.m(0x15171f); flat(K, x, 0.014, z, w, d); }
  K.m(C.steel, M.metal); for (let i = 0; i < 7; i++) flat(K, x - w / 2 + ((i + 0.5) * w) / 7, 0.02, z, 0.08, d);
}
