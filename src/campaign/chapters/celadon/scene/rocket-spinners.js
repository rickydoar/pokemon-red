import { smooth } from '../../../../core.js';
import { has } from '../layout/common.js';
import { G, M, LOW, PI, HP, C, FXM, ADD, FLOOR, floorCode, chamferRect, circlePts, hazard, hazardFlat, flat, clock, mul, mix } from './rocket-kit.js';

// Spinner halls: one continuous tiled floor, safe pads fenced by low energy barriers, and lit
// arrow tracks between them. Everything powered goes dark once `scope` is held.

const TRACK = 0.46, GAP = 0.8;
const inR = (r, x, z, m = 0) => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m;
const rects = (maze) => Object.values(maze.islands).flat();

/** Paints the hall into the floor canvases. */
export function paintHall(maze, { field = '#4a5068', pad = '#c4c8d4', edge = '#e8b040' } = {}) {
  const [x0, z0, x1, z1] = maze.hall;
  return {
    color(g) {
      g.fillStyle = field; g.fillRect(x0, z0, x1 - x0, z1 - z0);
      // broad diagonal bands keep the field from looking uniform
      g.save(); g.beginPath(); g.rect(x0, z0, x1 - x0, z1 - z0); g.clip();
      g.fillStyle = 'rgba(255,255,255,.06)';
      for (let i = -40; i < 60; i += 8) { g.beginPath(); g.moveTo(x0 + i, z0); g.lineTo(x0 + i + 4, z0); g.lineTo(x0 + i - 28, z1); g.lineTo(x0 + i - 32, z1); g.fill(); }
      g.restore();
      for (const [a, b, c, d] of rects(maze)) {
        g.fillStyle = 'rgba(10,10,20,.35)'; g.fillRect(a - 0.9, b - 0.9, c - a + 1.8, d - b + 1.8);
      }
      for (const [a, b, c, d] of rects(maze)) {
        g.fillStyle = pad; g.fillRect(a, b, c - a, d - b);
        g.strokeStyle = edge; g.lineWidth = 0.22; g.strokeRect(a + 0.25, b + 0.25, c - a - 0.5, d - b - 0.5);
        g.strokeStyle = 'rgba(60,70,100,.25)'; g.lineWidth = 0.08; g.strokeRect(a + 0.6, b + 0.6, c - a - 1.2, d - b - 1.2);
      }
    },
    mask(g) {
      g.fillStyle = floorCode(FLOOR.spin); g.fillRect(x0, z0, x1 - x0, z1 - z0);
      g.fillStyle = floorCode(FLOOR.pad); for (const [a, b, c, d] of rects(maze)) g.fillRect(a, b, c - a, d - b);
    },
  };
}

const ARROW = [[0, 0.62], [0.55, 0.05], [0.22, 0.05], [0.22, -0.55], [-0.22, -0.55], [-0.22, 0.05], [-0.55, 0.05]];
/** Flat polygon from XY points, lying on the floor with +Y of the outline toward local +Z. */
function decalPoly(K, pts, y, s = 1) {
  // outline +Y maps to -Z after rx = -90°, so flip to point along +Z
  K.push(0, y, 0, 0, -HP); K.extrude(pts.map(([x, v]) => [x * s, -v * s]), 0, 0.004, { b: 0, back: false }); K.pop();
}

export function spinnerHall(room, maze, { colors = [0x30d0ff, 0xffb020, 0x50f080, 0xff50b0, 0xa080ff, 0xff7040], back = 0xff4a40, field = 0xff3a30, stop = 0xffffff } = {}) {
  const { B, K } = room;
  const power = { value: has('scope') ? 0 : 1 };
  const names = Object.keys(maze.islands);
  const rides = maze.slides.map((s) => {
    const pts = [s.at, ...s.path], segs = [];
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
      if (l < 0.01) continue;
      segs.push({ ax, az, bx, bz, l, dx: (bx - ax) / l, dz: (bz - az) / l, acc }); acc += l;
    }
    return { s, segs, end: pts[pts.length - 1], col: s.to === 'start' ? back : colors[names.indexOf(s.to) % colors.length] };
  });
  // return rides go underneath
  rides.sort((a, b) => (b.s.to === 'start') - (a.s.to === 'start'));

  // ---- static floor markings: track beds, tile frames, pads, barrier slots
  const ends = new Map();
  rides.forEach((r, i) => {
    const y = 0.006 + i * 0.0006;
    for (const g of r.segs) {
      K.push((g.ax + g.bx) / 2, 0, (g.az + g.bz) / 2, Math.atan2(g.dx, g.dz));
      K.m(0x262a38, M.gloss); flat(K, 0, y, 0, TRACK * 2 + 0.16, g.l + TRACK * 2 + 0.16);
      K.pop();
    }
    ends.set(r.end.join(), r.end);
  });
  for (const r of rides) {
    const [x, z] = r.s.at, g = r.segs[0];
    K.push(x, 0, z, Math.atan2(g.dx, g.dz));
    K.m(C.ink, M.metal); K.slab(chamferRect(2.0, 2.0, 0.28), 0, 0.03, { b: 0.01 });
    K.m(mul(r.col, 0.35)); decalPoly(K, ARROW, 0.031, 1.15);
    K.pop();
  }
  for (const [x, z] of ends.values()) { K.m(C.ink, M.metal); K.cyl(x, 0, z, 1.05, 1.05, 0.03, 24, { b: 0 }); }

  // split each rail around the places rides cross it
  const runs = [], gaps = [];
  for (const s of maze.rails) {
    const alongX = s.hw >= s.hd, half = alongX ? s.hw : s.hd, c0 = alongX ? s.x : s.z, cc = alongX ? s.z : s.x;
    const cuts = [];
    for (const r of rides) for (const g of r.segs) {
      const [a, b, o, p] = alongX ? [g.az, g.bz, g.ax, g.bx] : [g.ax, g.bx, g.az, g.bz];
      if (Math.min(a, b) <= cc + 0.3 && Math.max(a, b) >= cc - 0.3 && Math.abs(o - p) < 0.01 && Math.abs(o - c0) < half + GAP) cuts.push([o - GAP - c0, o + GAP - c0]);
    }
    cuts.sort((p, q) => p[0] - q[0]);
    let at = -half;
    const put = (list, a, b) => { if (b - a > 0.05) list.push({ x: alongX ? c0 + (a + b) / 2 : cc, z: alongX ? cc : c0 + (a + b) / 2, l: b - a, ry: alongX ? 0 : HP }); };
    for (const [a, b] of cuts) { if (a > at) put(runs, at, Math.min(a, half)); put(gaps, Math.max(a, at), Math.min(b, half)); at = Math.max(at, b); }
    if (at < half) put(runs, at, half);
    // flush slot under every rail, visible when powered down
    K.push(s.x, 0, s.z, alongX ? 0 : HP); K.m(0x2e3242); flat(K, 0, 0.004, 0, half * 2, 0.5); K.pop();
  }
  // corner blocks
  const corners = [];
  for (const [a, b, c, d] of rects(maze)) for (const [x, z, sx, sz] of [[a, b, -1, -1], [c, b, 1, -1], [a, d, -1, 1], [c, d, 1, 1]]) {
    const px = x + sx * 0.25, pz = z + sz * 0.25;
    if (inR(maze.hall, px, pz)) corners.push([px, pz]);
  }

  // ---- powered layer
  const lit = room.piece((b) => {
    rides.forEach((r, i) => {
      const y = 0.02 + i * 0.0005;
      for (const g of r.segs) {
        const nx = -g.dz * TRACK, nz = g.dx * TRACK;
        const { ax, az } = g, v0 = g.acc / 1.0, v1 = (g.acc + g.l) / 1.0;
        b.E.set(r.col, r.s.to === 'start' ? 0.8 : 1.05, FXM.chevron, i * 0.17, 1.6).pts([[ax - nx, y, az - nz], [ax + nx, y, az + nz], [g.bx + nx, y, g.bz + nz], [g.bx - nx, y, g.bz - nz]], [[0, v0], [1, v0], [1, v1], [0, v1]]);
        if (!LOW) b.X.set(r.col, 0.16, ADD.strip).pts([[ax - nx * 2.4, y + 0.02, az - nz * 2.4], [g.bx - nx * 2.4, y + 0.02, g.bz - nz * 2.4], [g.bx + nx * 2.4, y + 0.02, g.bz + nz * 2.4], [ax + nx * 2.4, y + 0.02, az + nz * 2.4]]);
        if (g.acc > 0) { // turning tile
          b.E.push(g.ax, 0, g.az, Math.atan2(g.dx, g.dz));
          b.E.set(mul(r.col, 0.12), 1, FXM.steady).flat(0, y + 0.0002, 0, TRACK * 2, TRACK * 2);
          b.E.set(r.col, 1.3, FXM.breathe, g.acc * 0.1, 4); decalPoly(b.E, circlePts(0.3, 12), y + 0.012);
          b.E.pop();
        }
      }
    });
    rides.forEach((r, i) => {
      const [x, z] = r.s.at, g = r.segs[0];
      b.E.push(x, 0, z, Math.atan2(g.dx, g.dz));
      b.E.set(r.col, 1.9, FXM.breathe, i * 0.3, 3); decalPoly(b.E, chamferRect(1.84, 1.84, 0.24), 0.036);
      b.E.set(mul(r.col, 0.16), 1, FXM.steady); decalPoly(b.E, chamferRect(1.56, 1.56, 0.18), 0.044);
      b.E.set(mix(r.col, 0xffffff, 0.35), 2.6, FXM.breathe, i * 0.3, 3); decalPoly(b.E, ARROW, 0.052, 1.12);
      b.E.pop();
      b.glowPool(x, z, 2.1, 2.1, r.col, 0.6, 0.07, 3);
    });
    for (const [x, z] of ends.values()) {
      b.E.set(stop, 1.3, FXM.pad, 0, 0.15);
      const ids = [], n = 24, c = b.E.v(x, 0.04, z, 0, 1, 0, 0.5, 0.5);
      for (let k = 0; k <= n; k++) { const a = (k / n) * PI * 2; ids.push(b.E.v(x + Math.cos(a) * 0.95, 0.04, z + Math.sin(a) * 0.95, 0, 1, 0, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5)); }
      for (let k = 0; k < n; k++) b.E.otri(c, ids[k], ids[k + 1]);
    }
    // a faint shimmer across each gap keeps the boundary legible
    for (const g of gaps) b.at(g.x, 0, g.z, g.ry, () => b.X.set(field, 0.45, ADD.field, g.x * 0.1, 1).q(0, 0.2, 0, g.l, 0.4, g.l));
  }, { cast: false, power });

  const bars = room.piece((b, k) => {
    for (const g of runs) b.at(g.x, 0, g.z, g.ry, () => {
      k.m(C.dark, M.metal); k.box(0, 0.11, 0, g.l, 0.22, 0.46, { b: 0.03, skip: 'y' });
      hazardFlat(k, 0, 0.222, 0, g.l - 0.04, 0.4);
      if (!LOW) for (const s of [-1, 1]) { k.push(0, 0, 0, s > 0 ? 0 : PI); hazard(k, 0, 0.11, 0.232, g.l - 0.04, 0.14); k.pop(); }
      b.E.set(field, 2.2, FXM.flow, 0, 0.7); b.E.push(0, 0.232, 0, 0, -HP); b.E.q(0, 0, 0, g.l, 0.12, g.l); b.E.pop();
      b.X.set(field, 1.3, ADD.field, (g.x + g.z) * 0.13, 1).q(0, 0.62, 0, g.l, 0.8, g.l);
      b.E.set(field, 1.8, FXM.steady).box(0, 0.98, 0, g.l, 0.035, 0.035, { b: 0 });
      b.E.set(field, 1.2, FXM.steady).box(0, 0.62, 0, g.l, 0.025, 0.025, { b: 0 });
      const n = Math.max(1, Math.round(g.l / 3));
      for (let i = 0; i <= n; i++) {
        const x = -g.l / 2 + 0.12 + ((g.l - 0.24) * i) / n;
        k.m(C.steelLight, M.metal); k.box(x, 0.55, 0, 0.2, 1.1, 0.24, { b: 0.03, skip: 'y' });
        b.E.set(field, 2.4, FXM.breathe, i * 0.25, 3).box(x, 1.14, 0, 0.16, 0.1, 0.2, { b: 0 });
      }
    });
    for (const [x, z] of corners) {
      k.m(C.dark, M.metal); k.box(x, 0.6, z, 0.5, 1.2, 0.5, { b: 0.05, skip: 'y' });
      k.m(C.hazard); k.box(x, 0.9, z, 0.52, 0.14, 0.52, { b: 0 });
      b.E.set(field, 2.4, FXM.breathe, 0, 3).box(x, 1.26, z, 0.3, 0.12, 0.3, { b: 0 });
      b.orb(x, 1.3, z, field, 0.9, 0.5, 3);
    }
  }, { cast: true, power });

  // Keep the rail colliders in step with the barriers. The shared refresh in common.js is
  // installed before the area defines syncBlocks, so it never runs on its own.
  const { A } = room, sw = A.switches || [];
  let gen = 0, last = '';
  const sync = () => {
    for (const [c, f] of sw) c.off = has(f);
    const now = sw.map(([c]) => +c.off).join('') + room.ctx.D.blocks.map((b) => +(has(b.key) || (!!b.until && has(b.until)))).join('');
    if (now !== last) { last = now; gen++; }
  };
  const key = A.navKey; A.navKey = () => { sync(); return gen * 2 + (key ? key() : 0); };
  sync(); room.arrive(sync); room.up(sync);

  let k = power.value;
  const apply = (v, dim = 1) => {
    power.value = v * dim;
    bars.visible = v > 0.02; bars.scale.y = Math.max(0.01, smooth(0, 0.8, v));
    lit.children.forEach((m) => { if (m.material.transparent) m.visible = v > 0.02; });
    if (room.floor) room.floor.material.userData.u.uPow.value = v * dim;
  };
  apply(k);
  room.arrive(() => { k = has('scope') ? 0 : 1; apply(k); });
  room.up((dt) => {
    const want = G.S && has('scope') ? 0 : 1;
    if (k === want) return;
    k = clock.skip ? want : want > k ? Math.min(1, k + dt) : Math.max(0, k - dt / 1.6);
    apply(k, !want && k > 0.5 && Math.sin(k * 60) > 0.3 ? 0.4 : 1);
  });
  return power;
}
