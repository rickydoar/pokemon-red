import { rng } from '../../../../../core.js';
import { C, FX, HP, TAU, Q, HI } from './kit.js';
import { art } from './art.js';
import { LOW } from './shell.js';
import * as p from './props.js';

// Team Rocket's occupation, and the tidier touches that replace it once the tower is free.

const RED = 0xff2a1a;

function banner(B, x, top, w, h, z = 0.3, tilt = 0) {
  const K = B.K;
  B.at(x, top, z, 0, () => {
    K.mt(0x3a3c48); K.rod([-w / 2 - 0.15, 0, 0], [w / 2 + 0.15, 0, 0], 0.04, 0.04, 6);
    K.m(C.red, FX.gloss); for (const s of [-1, 1]) K.ball(s * (w / 2 + 0.17), 0, 0, 0.08);
    B.poly(art('banner'), [[-w / 2, -h], [0, -h + w * 0.3], [w / 2, -h], [w / 2, 0], [-w / 2, 0]], 0.01, 0, 1.25);
  }, 0, tilt);
}
function beacon(B, x, y, z, big = 1) {
  const K = B.K;
  K.m(0x2a2c38, FX.metal); K.cyl(x, y, z, 0.2 * big, 0.18 * big, 0.12, 10);
  K.br(RED, 2.6, (x * 0.13) % 1); K.lathe(x, y + 0.12, z, [[0.15 * big, 0], [0.15 * big, 0.14 * big], [0.1 * big, 0.24 * big], [0, 0.27 * big]], 10);
}
function supply(B, s = 1) {
  const K = B.K, box = (x, y, z, w, ry) => B.at(x, y, z, ry, () => {
    K.m(0x30323e, FX.metal); K.b(0, 0, 0, w, w * 0.75, w * 0.8, 0.04, { ao: 0.3 });
    K.m(0xc82a2a, FX.gloss); K.q(0, w * 0.75, 0, w * 0.9, 0.03, w * 0.16);
    for (const e of [-1, 1]) K.q(e * w * 0.42, 0, 0, 0.08, w * 0.77, w * 0.83);
    B.decal(art('rmark'), 0, w * 0.38, w * 0.4 + 0.006, w * 0.5, w * 0.5, 0, 1.2);
  });
  box(-0.5 * s, 0, 0, 1.0 * s, 0.06); box(0.55 * s, 0, 0.05, 0.9 * s, -0.12); box(-0.4 * s, 0.76 * s, 0, 0.75 * s, 0.35);
}
function barricade(B, w = 2.4) {
  const K = B.K;
  for (const s of [-1, 1]) { K.m(0x30323e, FX.metal); K.beam([s * w * 0.4, 0, -0.3], [s * w * 0.4, 1.05, 0], 0.08); K.beam([s * w * 0.4, 0, 0.3], [s * w * 0.4, 1.05, 0], 0.08); }
  for (const y of [0.55, 0.92]) { K.m(0xe8e8e8); K.box(0, y, 0.12, w, 0.22, 0.06, { b: 0.01 }); K.m(0xd82a2a); for (let i = 0; i < 6; i++) K.rbox(-w / 2 + 0.2 + (i * (w - 0.4)) / 5, y, 0.125, 0.16, 0.23, 0.065, 0, 0, 0.5, { b: 0 }); }
  beacon(B, w * 0.4, 1.05, 0, 0.8);
}
function scatter(K, x, z, n, R, spread = 1.4) {
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * spread, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, k = R();
    K.push(px, 0.018 + i * 0.0015, pz, R() * TAU);
    if (k < 0.08) { K.m([0x3a6ab8, 0xd8a040, 0xc84a4a][i % 3]); K.q(0, 0, 0, 0.36, 0.03, 0.46); }
    else if (k < 0.2) { K.m(C.paper); K.ball(0, 0.06, 0, 0.08, 0.07, 0.08, 5, 3, { wob: 0.3 }); }
    else { K.m(k < 0.35 ? 0xf4e2a0 : C.paper); K.top(0, 0, 0, 0.3, 0.4); if (HI) { K.m(0x8a94a8); for (let j = 0; j < 3; j++) K.top(0, 0.002, -0.1 + j * 0.09, 0.2, 0.025); } }
    K.pop();
  }
}
function flowers(K) {
  // a celebratory arrangement in the same footprint as the Rocket supplies
  K.gl(C.white); K.block(0, 0, 0, 2.0, 0.6, 0.8, 0.2, { seg: 2 });
  K.au(); K.q(0, 0.42, 0, 2.02, 0.05, 0.82);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const x = -0.72 + i * 0.48 + (j % 2) * 0.1 - 0.05, z = (j - 1) * 0.22, y = 0.78 + ((i + j) % 2) * 0.14;
    K.m(j % 2 ? 0x4f9a48 : 0x3f8a50, FX.leaf); K.ball(x, y - 0.1, z, 0.26, 0.2, 0.22, 7, 5, { wob: 0.15 });
    K.m([0xffd84a, 0xffffff, 0xff8aa0, 0x8ab8ff][(i + j) % 4], FX.soft); K.ball(x + 0.05, y + 0.08, z + 0.03, 0.11, 0.08, 0.11, 6, 4);
  }
}

export function dressOccupation(B, L, F) {
  const R = rng(F.seed + 31), RC = rng(F.seed + 32); // RC places colliders, so it must not depend on quality
  for (const r of L.rooms) {
    const f = r.f, area = r.w * r.d, tech = ['servers', 'vault', 'padroom'].includes(r.kind) || !!r.look.tech;

    // shared footprints: Rocket supplies before, flowers after
    const caches = ['gallery', 'care', 'board'].includes(r.kind) || r.look.tidy ? 0 : area > 300 ? 2 : 1;
    for (let i = 0; i < caches; i++) {
      const bar = (r.i + i) % 3 === 2;
      f.wall(i ? 'esw' : 'wse', 2.3, 1.0, () => {
        B.on(B.rocket, () => (bar ? barricade(B, 2.2) : supply(B, 0.95)));
        B.on(B.calm, (K) => flowers(K));
      }, { at: 0.2 + RC() * 0.6, off: 0.25, gap: 0.5 });
    }

    B.on(B.rocket, (K) => {
      // banners on the north walls
      const walls = r.north.filter((w) => w.h >= 2.2 && w.len > 2);
      let hung = 0; const want = r.kind === 'board' ? 4 : Math.max(1, Math.round(r.w / 9));
      const slots = [];
      for (const w of walls) for (let x = w.a0 + 1; x <= w.a1 - 1; x += 0.5) slots.push({ x, w });
      const chosen = [];
      for (let i = 0; i < want && slots.length; i++) {
        const target = r.kind === 'board' ? r.cx + [-12.8, -5.9, 5.9, 12.8][i] : r.x0 + (r.w * (i + 0.5 + (R() - 0.5) * 0.5)) / want;
        const ok = slots.filter((s) => !r.shield?.some(([a, b]) => s.x > a - 0.8 && s.x < b + 0.8)).filter((s) => r.faceFree(s.x - 0.7, s.x + 0.7) || (!['care', 'board', 'lobby', 'lift', 'vault'].includes(r.kind) && !L.cuts.some((c) => c.side === 'n' && Math.abs(c.fixed - r.z0) < 0.1 && s.x > c.a0 - 1 && s.x < c.a1 + 1)));
        const cost = (s) => Math.abs(s.x - target) + (r.faceFree(s.x - 0.8, s.x + 0.8) ? 0 : 5);
        const s = ok.filter((q) => chosen.every((c) => Math.abs(c - q.x) > 3)).sort((a, b) => cost(a) - cost(b))[0];
        if (!s) break;
        chosen.push(s.x); hung++;
        const h = Math.min(r.kind === 'board' ? 3.6 : 2.8, s.w.h - 0.7), w = h * 0.5;
        B.at(s.x, 0, s.w.fixed, 0, () => banner(B, 0, s.w.h - 0.25, w, h, 0.55, (R() - 0.5) * 0.08));
      }
      if (r.kind === 'board' && walls[0]) for (const s of [-1, 1]) B.at(r.cx + s * 9.3, 0, r.z0, 0, () => {
        const y = walls[0].h - 0.5;
        K.mt(0x3a3c48); K.rod([-2.8, y, 0.6], [2.8, y, 0.6], 0.05, 0.05, 6);
        B.decal(art('rbanner'), 0, y - 0.7, 0.6, 5.4, 1.35, 0, 1.3);
      });
      // standing flags where no wall was free, and beside guarded spots
      const guard = r.spots.find((s) => s.guard);
      if ((!hung || guard) && !['gallery', 'lobby', 'board'].includes(r.kind)) {
        const gx = guard ? guard.x - Math.sin(guard.yaw) * 2.6 : r.cx, gz = guard ? guard.z - Math.cos(guard.yaw) * 2.6 - 0.5 : r.z0 + 1;
        const c = r.around(gx, gz, 4, 0.5).find((q) => r.free(q.x, q.z, 0.6) && r.anchors.every((a) => Math.hypot(a.x - q.x, a.z - q.z) > 2.2) && r.clearAt(q.x, q.z) < 1.6);
        if (c) B.at(c.x, 0, c.z, 0, () => {
          K.m(0x2a2c38, FX.metal); K.cyl(0, 0, 0, 0.3, 0.22, 0.12, 10); K.cyl(0, 0, -0.08, 0.035, 0.035, 3.1, 6);
          K.m(C.red, FX.gloss); K.ball(0, 3.15, -0.08, 0.08);
          banner(B, 0, 2.95, 1.0, 2.0, 0);
        });
      }

      // alert beacons on walls and jambs
      const bw = r.north.filter((w) => w.h > 1.5);
      for (const w of bw) {
        const n = Math.max(1, Math.round(w.len / 12));
        for (let i = 0; i < n; i++) {
          const x = w.a0 + (w.len * (i + 0.5)) / n + (n === 1 ? Math.min(1.5, w.len / 4) : 0);
          if (r.shield?.some(([a, b]) => x > a - 0.3 && x < b + 0.3)) continue;
          K.m(0x2a2c38); K.box(x, w.h - 0.75, w.fixed + 0.2, 0.3, 0.1, 0.45, { b: 0 });
          beacon(B, x, w.h - 0.7, w.fixed + 0.3, 1.1);
          B.fxWall(3, x, w.h - 0.6, w.fixed + 0.62, 3, 2.4, RED, 0.4, 0, 0, r.i * 0.21);
        }
      }
      const side = r.walls.filter((w) => w.side !== 'n' && w.len > 5);
      side.forEach((w, i) => {
        if ((i + r.i) % 2 && r.kind !== 'board') return;
        const x = w.x + w.nx * 0.2, z = w.z + w.nz * 0.2;
        beacon(B, x, LOW + 0.07, z, 1.2);
        B.fxFlat(4, x - w.nx * 0.3, 0.04, z - w.nz * 0.3, 3.2, 3.2, RED, 0.4, 0, 0, (r.i * 0.37 + i * 0.2) % 1);
      });
      // red wash over the floor
      const n = Math.max(1, Math.round(Math.max(r.w, r.d) / 14));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = r.w >= r.d ? r.x0 + r.w * t : r.cx, z = r.w >= r.d ? r.cz : r.z0 + r.d * t;
        B.fxFlat(3, x, 0.035, r.w >= r.d ? r.z0 + Math.min(3.5, r.d / 2) : z, Math.min(7, r.w / 2), Math.min(3.5, r.d / 2.5), RED, 0.16, 0, 0, r.i * 0.21);
        B.light(x, 3, z - 1, 10, 0xff2a1a, 0.5, { alert: true, ph: r.i * 2.1 });
      }

      // scattered papers and knocked-over things
      const clusters = Math.max(1, Math.round((area / (tech ? 140 : r.kind === 'board' || r.kind === 'care' ? 160 : 75)) * Math.max(0.6, Math.min(1.2, Q))));
      for (let i = 0; i < clusters; i++) {
        const it = r.items[(R() * r.items.length) | 0];
        let x = r.x0 + 1.5 + R() * (r.w - 3), z = r.z0 + 1.5 + R() * (r.d - 3);
        if (it && i % 2) { x += (it.x - x) * 0.6; z += (it.z - z) * 0.6; }
        x = Math.min(r.x1 - 1.6, Math.max(r.x0 + 1.6, x)); z = Math.min(r.z1 - 1.6, Math.max(r.z0 + 1.6, z));
        if (r.pads.some((q) => Math.hypot(q.at[0] - x, q.at[1] - z) < 2.6)) continue;
        if (r.clean?.some(([cx, cz, cr]) => Math.hypot(cx - x, cz - z) < cr + 1.6)) continue;
        scatter(K, x, z, 7, R, 1.1);
      }
      if (!tech && r.kind !== 'care') {
        let placed = 0;
        for (let i = 0; i < 30 && placed < (area > 250 ? 3 : 1); i++) {
          const x = r.x0 + 1 + R() * (r.w - 2), z = r.z0 + 1 + R() * (r.d - 2), c = r.clearAt(x, z);
          if (c < 0.7 || c > 1.8 || !r.free(x, z, 0.7) || r.anchors.some((a) => Math.hypot(a.x - x, a.z - z) < 2.6)) continue;
          placed++;
          const k = (placed + r.i) % 3;
          if (k === 0) p.chair(B, x, z, R() * TAU, 0x3a4a6a, { tip: 'only' });
          else if (k === 1) { K.push(x, 0.2, z, R() * TAU, 0, HP); K.push(0, -0.2, 0); p.bin(K, 0, 0); K.pop(); K.pop(); scatter(K, x, z, 5, R, 0.7); }
          else { K.push(x, 0.25, z, R() * TAU, 0, 1.57); p.cardboard(K, 0, -0.3, 0, 0.6); K.pop(); scatter(K, x, z, 6, R, 0.9); }
        }
      }
    });
  }

  // corridors
  B.on(B.rocket, (K) => {
    L.halls.forEach((h, i) => {
      const ax = h.along === 'x';
      if (!L.busy.some((q) => h.cx > q[0] && h.cx < q[2] && h.cz > q[1] && h.cz < q[3])) {
        const x = ax ? h.cx : h.x0 - 0.2, z = ax ? h.z0 - 0.2 : h.cz;
        beacon(B, x, LOW + 0.07, z, 1.1);
        B.fxFlat(3, h.cx, 0.035, h.cz, 2.4, 2.4, RED, 0.25, 0, 0, i * 0.3);
        if (i % 2 === 0) scatter(K, h.cx, h.cz, 6, R, 1.2);
      }
    });
  });
}
