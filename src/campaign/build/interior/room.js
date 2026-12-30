import * as THREE from 'three';
import { clamp, rng } from '../../../core.js';
import { G } from '../../../state.js';
import { QUALITY } from '../../../hd/shared.js';
import { townMat } from '../../../hd/town/mat.js';
import { canvasTexture, L as LAYERS } from '../../../hd/town/tex.js';
import { chunk } from '../../../hd/cave/geo.js';
import * as cfx from '../../../hd/cave/fx.js';
import { Flora } from '../../../hd/rooms/civic/flora.js';
import { LINK, AREA_INFO } from '../../world.js';
import { shapeSet } from '../../geo.js';
import { seedOf, occupancy } from '../util.js';
import { makePlan, nearestEdge } from './plan.js';
import { makeUniforms, bakeLights, shellMat, floorMat, decalMat, glowMat, adoptProps, leafMat } from './mat.js';
import { Builder, IKit, F, mix, mul } from './kit.js';
import { resolveStyle, moodOf } from './styles.js';
import { DRESS } from './dress.js';
import * as doors from './doors.js';
import * as art from './art.js';
import * as fx from './fx.js';
import { stairDir, leadsOut, portalLocked, portalHidden, keepClear, wallBehind } from './common.js';

// Builds floors, walls, dressing and doorways for any floor plan.

const OUTSIDE_BG = { garden: 0x5a7a48, plaza: 0x6a6a70, sea: 0x2a6a9a, city: 0x5a6070, gloom: 0x1c1a1e };

function outsideOf(D, S) {
  const over = D.shell || {};
  if (over.outside !== undefined) return over.outside || 'void';
  if (over.bg !== undefined) return 'void';
  if (D.kind === 'dungeon') return 'void';
  return S.outside || 'void';
}

/** Light for a built interior. */
export function roomEnv(D, S) {
  const o = resolveStyle(S.kind, S, D), M = moodOf(o), out = outsideOf(D, o);
  const env = { ...M.env, background: OUTSIDE_BG[out] ?? o.bg };
  if (D.kind !== 'dungeon') { delete env.fog; delete env.fogDensity; }
  return env;
}

export function buildRoom(ctx, { doors: withDoors = true, defer = false, bare = false } = {}) {
  const { A, D } = ctx;
  if (D.walk.empty) return null;
  const S = resolveStyle(ctx.S.kind || 'room', ctx.S, D), M = moodOf(S, D.env), DR = DRESS[S.kind];
  const big = D.kind === 'dungeon' || !!A.dungeon;
  // a camera held to the south sees over statically lowered front walls
  const fixed = !big || (A.cam || D.cam)?.maxYaw !== undefined;
  const H = S.height ?? S.tall ?? 4.5, low = S.low ?? 0.5, th = S.thick ?? 0.45;
  const seed = seedOf(D.id || 'room');
  const ground = A.ground || (() => 0), hilly = !!D.floorY;
  const portals = Object.values(D.portals || {});

  const wet = [D.waterSet, D.surfSet].filter((s) => s && !s.empty);
  const wetD = wet.length ? (x, z) => Math.min(...wet.map((s) => s.d(x, z, 12))) : () => 99;
  const set = D.surfSet && !D.surfSet.empty ? shapeSet([...D.walk.shapes, ...D.surfSet.shapes].map((s) => s.src)) : D.walk;
  const box = D.box || D.walk.box;
  const plan = makePlan(set, box, 10);
  const edgeD = (x, z) => plan.F.at(x, z);

  // floor height range
  let y0 = 0, y1 = 0;
  if (hilly) { y0 = 1e9; y1 = -1e9; for (const e of plan.edges) for (let t = 0; t <= e.len; t += 2) { const y = ground(e.ax + e.tx * t + e.nx * 0.3, e.az + e.tz * t + e.nz * 0.3); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (y0 > y1) y0 = y1 = 0; }
  const baseAt = (e, t) => (hilly ? ground(e.ax + e.tx * t + e.nx * 0.4, e.az + e.tz * t + e.nz * 0.4) : 0);

  const out = bare ? 'void' : outsideOf(D, S);
  const bg = OUTSIDE_BG[out] ?? S.bg;
  const cutOn = S.cutaway ?? (big || plan.edges.length > 4);
  const u = makeUniforms(plan.F, { low, height: H, key: bare ? 1 : M.key, sheen: M.sheen, void: bg, voidRange: [2, 8, bare ? 0 : 0.85], accent: S.accent, accent2: S.accent2, floor: S.floor, trim: S.trim, ao: bare ? 0 : 1 });
  u.uInAt = { value: new THREE.Vector3() };
  const B = new Builder(seed, `${S.kind}|${S.accent}|${S.accent2}|${S.trim}|${S.view || ''}|${S.emblem || ''}`);
  B.lampK = bare ? 0.6 : M.lampK;
  const root = new THREE.Group(); root.name = 'interior'; A.scene.add(root);

  const clear = occupancy();
  for (const [x, z, r] of keepClear(D)) clear.add(x, z, r);

  // ---------------------------------------------------------------- walls
  // How much of the cutaway a wall takes. In fixed-camera rooms only walls with floor behind them move.
  const behind = (e, t, max) => { for (let d = 0.6; d <= max; d += 0.6) if (edgeD(e.ax + e.tx * t - e.nx * d, e.az + e.tz * t - e.nz * d) < 0) return d; return Infinity; };
  for (const e of plan.edges) {
    e.low = fixed && e.nz < -0.5 && S.cutFront !== false;
    let gap = Infinity; for (let t = 0.25; t < e.len; t += Math.max(0.5, e.len / 12)) gap = Math.min(gap, behind(e, t, 14));
    e.gap = gap; e.th = Math.min(th, Math.max(0.08, gap / 2));
    e.share = !cutOn || e.low ? 0 : !fixed ? 1 : gap < 14 ? 1 : 0;
    e.taken = []; e.holes = [];
  }
  if (fixed && !plan.exact && cutOn) {
    // on curves, lower the whole camera-facing arc and let the cutaway handle what is left standing
    for (const e of plan.edges) {
      if (e.len >= 3.5) continue;
      e.low = e.nz < -0.3 && S.cutFront !== false;
      e.share = e.low ? 0 : 1;
    }
    const seen = new Set();
    for (const e0 of plan.edges) {
      if (seen.has(e0) || e0.low === e0.prev.low) continue;
      const run = []; let len = 0, e = e0;
      while (e.low === e0.low && !seen.has(e)) { seen.add(e); run.push(e); len += e.len; e = e.next; }
      if (len < 2.5 && run.every((q) => q.len < 3.5) && S.cutFront !== false) for (const q of run) { q.low = !e0.low; q.share = q.low ? 0 : 1; }
    }
  }
  if (fixed && S.cutFront !== false) {
    // short jambs of a passage through a front wall stay low with it
    const jambs = plan.edges.filter((e) => !e.low && e.len < 2.6 && ((e.turnA < -0.5 && e.prev.low) || (e.turnB < -0.5 && e.next.low)));
    for (const e of jambs) { e.low = true; e.share = 0; }
  }
  // Walls drop in rigid blocks, so a cut never shears them.
  const nominal = S.tall ?? 4.5, scale = H < nominal - 0.2 ? Math.max(0.55, H / nominal) : 1;
  const bay = (S.bay || 4.5) * Math.max(0.8, scale) * (plan.total > 500 ? 1.3 : 1) / clamp(S.decor || 1, 0.5, 1.5);
  for (const e of plan.edges) { e.nb = e.share ? Math.max(1, Math.round(e.len / bay)) : 1; e.bl = e.len / e.nb; }
  // the showpiece wall keeps one wide block in its middle
  const heroEdge = DR.hero && S.hero !== false ? plan.edges.filter((e) => !e.low && e.len >= 8 && (!fixed || e.nz > 0.7)).sort((a, b) => b.len - a.len)[0] : null;
  if (heroEdge?.share) { const n = Math.max(1, Math.floor(heroEdge.len / 7.6)); heroEdge.nb = n % 2 ? n : n - 1; if (heroEdge.nb === 1 && heroEdge.len > 16) heroEdge.nb = 3; heroEdge.bl = heroEdge.len / heroEdge.nb; }
  // facets of a curve drop together in blocks about a bay long
  if (!plan.exact) {
    const done = new Set();
    for (const e0 of plan.edges) {
      if (done.has(e0) || !e0.share || e0.len >= 3) continue;
      let s = e0; for (let i = 0; i < 400 && s.prev !== e0 && s.prev.share && s.prev.len < 3; i++) s = s.prev;
      let grp = [], len = 0;
      const flush = () => {
        if (!grp.length) return;
        const m = grp[grp.length >> 1]; let nx = 0, nz = 0;
        for (const q of grp) { nx += q.nx * q.len; nz += q.nz * q.len; }
        const l = Math.hypot(nx, nz), pin = [m.ax + m.tx * m.len / 2, m.az + m.tz * m.len / 2], n = l > len * 0.5 ? [nx / l, nz / l] : [0, 0];
        for (const q of grp) { q.pin = pin; q.pinN = n; }
        grp = []; len = 0;
      };
      for (let e = s; e.share && e.len < 3 && !done.has(e); e = e.next) { done.add(e); grp.push(e); len += e.len; if (len >= bay) flush(); }
      flush();
    }
  }
  // solid pillars carved out of the floor get a lid and drop as one piece
  const pillars = [];
  plan.loops.forEach((l, li) => {
    const es = plan.edges.filter((q) => q.loop === li);
    if (!es[0]?.hole) return;
    let ar = 0, cx = 0, cz = 0;
    l.forEach((p, i) => { const q = l[(i + 1) % l.length]; ar += (p[0] * q[1] - q[0] * p[1]) / 2; cx += p[0] / l.length; cz += p[1] / l.length; });
    if (-ar > 60 || (fixed && es.some((q) => q.low))) return;
    if (cutOn) for (const q of es) { q.pin = [cx, cz]; q.pinN = [0, 0]; q.share = 1; q.nb = 1; q.bl = q.len; }
    pillars.push({ l, e: es[0] });
  });
  const cutN = (e) => e.pinN || [e.nx, e.nz];
  const blockAt = (e, t) => { if (e.pin) return e.pin; const m = (clamp(Math.floor(t / e.bl), 0, e.nb - 1) + 0.5) * e.bl; return [e.ax + e.tx * m, e.az + e.tz * m]; };

  // ---------------------------------------------------------------- portals
  const spots = [];
  if (withDoors) for (const p of portals) {
    if (p.bare) continue;
    const fx_ = Math.sin(p.yaw), fz_ = Math.cos(p.yaw), dir = stairDir(p);
    const back = wallBehind(D, p, 4.5);
    let hit = back < 4.5 ? nearestEdge(plan, p.x - fx_ * back, p.z - fz_ * back, 1.5, [fx_, fz_]) : null;
    const { w } = doors.doorSize(S, H);
    if (hit && plan.exact && hit.e.len < 1.6) hit = null;
    const s = { p, dir, out: leadsOut(p), x: p.x, z: p.z, ry: p.yaw, reach: 0 };
    if (hit) {
      const e = hit.e, half = Math.min(w / 2 + 0.4, e.len / 2), t = e.len > half * 2 ? clamp(hit.t, half, e.len - half) : e.len / 2;
      Object.assign(s, { e, t, x: e.ax + e.tx * t, z: e.az + e.tz * t, ry: e.ry, reach: Math.max(0, (p.x - e.ax) * e.nx + (p.z - e.az) * e.nz) });
      if (!plan.exact && e.len < w) { s.x = p.x - fx_ * back; s.z = p.z - fz_ * back; s.ry = p.yaw; s.reach = back; s.curved = true; }
      e.taken.push([t - half - 0.3, t + half + 0.3]);
      if (e.low && (p.look ? p.look === 'exit' : !dir)) e.holes.push([t - 1.4, t + 1.4]);
      if (s.curved) for (const q of plan.edges) if (Math.hypot((q.ax + q.bx) / 2 - s.x, (q.az + q.bz) / 2 - s.z) < half + 0.5) q.taken.push([0, q.len]);
    }
    s.y = ground(p.x, p.z);
    s.kind = ['door', 'exit', 'gate', 'up', 'down'].includes(p.look) ? p.look : dir > 0 ? 'up' : dir < 0 ? 'down' : !hit ? 'gate' : hit.e.low ? 'exit' : 'door';
    if (!hit && (s.kind === 'door' || s.kind === 'exit')) s.kind = 'gate';
    // a custom shell keeps its own floor, so nothing can sink into it
    if (bare && s.kind === 'down') s.kind = hit ? 'door' : 'gate';
    if (s.kind === 'up' || s.kind === 'down') {
      const r = Math.min(p.r || 2, 2.2);
      if (hit) { s.z1 = s.kind === 'down' ? 0.35 : 0.05; s.z0 = clamp(Math.max(s.reach + r * 0.5, s.z1 + 2.6), 2.6, 4.5); }
      else { s.z0 = r * 0.5; s.z1 = s.z0 - 3.2; }
      // keep the flight on the floor
      const c = Math.cos(s.ry), n = Math.sin(s.ry);
      s.w = 2.6;
      for (const side of [-1, 1]) { const lx = side * 1.5, lz = (s.z0 + s.z1) / 2; if (edgeD(s.x + lx * c + lz * n, s.z - lx * n + lz * c) > 0.1) s.w = 2.0; }
    }
    spots.push(s);
  }

  let holes = 0;
  for (const s of spots) if (s.kind === 'down') {
    if (holes >= 4) { s.kind = s.e ? 'door' : 'gate'; continue; }
    const c = Math.cos(s.ry), n = Math.sin(s.ry), m = (s.z0 + s.z1) / 2;
    s.hole = holes; s.holeW = s.w / 2;
    u.uInHoles.value[holes].set(s.x + m * n, s.z + m * c, s.w / 2, (s.z0 - s.z1) / 2); u.uInHoleR.value[holes].set(c, -n); holes++;
  }

  const floorKind = !S.customFloor ? S.kind : S.tex === 'planks' || S.tex === 'cloth' ? S.tex : 'custom' + (LAYERS[S.tex] ?? 0);
  const wallKind = S.customWall ? 'custom' : S.kind;

  if (!bare) buildWalls();

  function buildWalls() {
    const W = B.W, trim = DR.trim(S), pipes = DR.pipes?.(S) || [], panels = DR.panels?.(S);
    const step = hilly ? 1.25 : 1e3;
    const skirt = hilly ? 1.5 : 0.7;
    for (const e of plan.edges) {
      const h = e.low ? low : H, T = e.th;
      // extend into inside corners so neighbours close the gap
      const extA = e.turnA > 0.05 ? T * Math.min(1.5, Math.tan(e.turnA / 2)) : 0, extB = e.turnB > 0.05 ? T * Math.min(1.5, Math.tan(e.turnB / 2)) : 0;
      let runs = []; let a = 0;
      for (const [h0, h1] of e.holes.sort((p, q) => p[0] - q[0])) { if (h0 > a) runs.push([a, h0]); a = Math.max(a, h1); }
      if (a < e.len) runs.push([a, e.len]);
      if (e.nb > 1) runs = runs.flatMap(([p, q]) => { const o = []; for (let i = 0; i < e.nb; i++) { const u0 = Math.max(p, i * e.bl), u1 = i === e.nb - 1 ? q : Math.min(q, (i + 1) * e.bl); if (u1 - u0 > 1e-3) o.push([u0, u1]); } return o; });
      B.onEdge(e, 0, e.share);
      if (hilly) W.baseFn = (x, z) => baseAt(e, clamp((x - e.ax) * e.tx + (z - e.az) * e.tz, 0, e.len));
      for (const k of B.kits) k.push(e.ax, 0, e.az, e.ry);
      for (const [r0, r1] of runs) {
        if (e.share) { const [bx, bz] = blockAt(e, (r0 + r1) / 2); B.anchor(bx, bz, 0, ...cutN(e), 1, 0, e.share); }
        const n = Math.max(1, Math.ceil((r1 - r0) / step - 0.01)), L = (r1 - r0) / n;
        const X = (i) => r0 + i * L, Y = (i) => baseAt(e, clamp(X(i), 0, e.len));
        const strip = (K, ya, yb, z, { back = false, top = true, bottom = false, z0 = 0, ea = 0, eb = 0, ao = 0.25 } = {}) => {
          const xs = (i) => X(i) + (i === 0 ? -ea : i === n ? eb : 0);
          let prev = null;
          for (let i = 0; i <= n; i++) {
            const x = xs(i), b = Y(i), lo = b + ya, hi = b + yb, cur = [];
            cur.push(K.v(x, lo, z, 0, 0, 1, x, ya, 1 - ao), K.v(x, hi, z, 0, 0, 1, x, yb, 1));
            if (top) cur.push(K.v(x, hi, z, 0, 1, 0, x, z, 1.05), K.v(x, hi, z0, 0, 1, 0, x, z0, 1.05));
            if (bottom) cur.push(K.v(x, lo, z, 0, -1, 0, x, z, 0.7), K.v(x, lo, z0, 0, -1, 0, x, z0, 0.7));
            if (back) cur.push(K.v(x, lo, z0, 0, 0, -1, x, ya, 0.7), K.v(x, hi, z0, 0, 0, -1, x, yb, 0.9));
            if (prev) for (let q = 0; q < cur.length; q += 2) K.quad(prev[q], cur[q], cur[q + 1], prev[q + 1]);
            prev = cur;
          }
          const capEnd = (i, s) => { const x = xs(i), b = Y(i); K.face([[x, b + ya, z0], [x, b + ya, z], [x, b + yb, z], [x, b + yb, z0]], [s, 0, 0], 0.85); };
          if (r0 > 0 || e.turnA < -0.05) capEnd(0, -1);
          if (r1 < e.len || e.turnB < -0.05) capEnd(n, 1);
        };
        const ea = r0 === 0 ? extA : 0, eb = r1 === e.len ? extB : 0;
        const tk = Math.min(1, H / 4.2), wh = Math.min(DR.wains * tk, h);
        // body
        W.m(mul(S.cap, 1.3), 0, 'stone'); strip(W, -skirt, 0, -0.01, { top: false, back: true, z0: -T, ea, eb });
        W.m(mul(S.wall, e.low ? 0.6 : 0.8), 0, S.wallTex);
        { let prev = null; for (let i = 0; i <= n; i++) { const x = X(i) + (i === 0 ? -ea : i === n ? eb : 0), b = Y(i), cur = [W.v(x, b, -T, 0, 0, -1, x, 0, 0.65), W.v(x, b + h, -T, 0, 0, -1, x, h, 0.95)]; if (prev) W.quad(prev[0], cur[0], cur[1], prev[1]); prev = cur; } }
        W.m(S.wains, S.customWall ? 0 : F.wains, S.customWall ? S.wallTex : 'plain'); strip(W, 0, wh, 0, { top: false, z0: -T, ao: 0.2 });
        if (h > wh) { W.m(S.wall, S.customWall ? 0 : F.wall, S.wallTex); strip(W, wh, h, 0, { top: false, z0: -T, ao: 0.08 }); }
        W.m(S.cap, F.cap); strip(W, h - 0.02, h + 0.1, 0.06, { back: true, bottom: true, z0: -T - (e.gap < 2 * th ? 0 : 0.05), ea: ea && ea + 0.05, eb: eb && eb + 0.05, ao: 0 });
        for (const [ta, tb, d, col, f, layer] of trim) {
          const ya = (ta < 0 ? h + ta * tk : ta * tk), yb = tb <= 0 && ta < 0 ? h + tb * tk : tb * tk;
          if (e.low && ta < 0) continue;
          if (ya >= h) continue;
          W.m(col, f, layer || 'plain'); strip(W, ya, Math.min(yb, h), d, { bottom: ya > 0.1, ao: ya < 0.1 ? 0.3 : 0.1 });
        }
        if (e.low) { W.m(mix(S.cap, S.wall, 0.3), F.gloss); strip(W, h + 0.1, h + 0.16, 0.09, { back: true, bottom: true, z0: -T - 0.08, ea, eb, ao: 0 }); continue; }
        for (const [py, pz, r, col] of pipes) {
          W.m(col, F.metal);
          const pts = []; for (let i = 0; i <= n; i++) pts.push([X(i), Y(i) + h + py * tk, pz]);
          W.tube(pts, r, 6);
        }
        if (panels && e.len > 1.5 && r1 - r0 > 0.8) {
          const [pa, pb, pw, col] = panels, m = Math.max(1, Math.round((r1 - r0 - 0.2) / pw)), sp = (r1 - r0) / Math.max(1, m);
          W.m(col, F.gloss, 'wood');
          for (let i = 0; i < m; i++) { const x = r0 + (i + 0.5) * sp; W.box(x, baseAt(e, x) + ((pa + pb) / 2) * tk, 0.03, sp - 0.3, (pb - pa) * tk, 0.06, { b: 0.025, skip: 'z' }); }
        }
      }
      for (const k of B.kits) k.pop();
    }
    W.baseFn = null;
    // fill the wedge outside sharp outer corners
    for (const e of plan.edges) {
      if (e.turnA > -0.05) continue;
      const p = e.prev, h = Math.min(e.low ? low : H, p.low ? low : H), b = baseAt(e, 0);
      if (e.share) { const [bx, bz] = blockAt(e, 0); B.anchor(bx, bz, b, ...cutN(e), 1, 0, e.share); } else if (p.share) { const [bx, bz] = blockAt(p, p.len); B.anchor(bx, bz, b, ...cutN(p), 1, 0, p.share); } else B.anchor(e.ax, e.az, b, 0, 0, 1, 0, Math.max(e.share, p.share));
      const q = [[e.ax, e.az], [e.ax - p.nx * p.th, e.az - p.nz * p.th], [e.ax - (p.nx + e.nx) * e.th, e.az - (p.nz + e.nz) * e.th], [e.ax - e.nx * e.th, e.az - e.nz * e.th]];
      if (Math.abs(e.turnA) < 1.2) q.splice(2, 1);
      W.m(mul(S.wall, 0.8), 0, S.wallTex); W.slab(q, b - skirt, b + h, { b: 0 });
      W.m(S.cap, F.cap); W.slab(q, b + h - 0.02, b + h + 0.1, { b: 0 });
    }
    for (const { l, e } of pillars) {
      const b = baseAt(e, 0), [bx, bz] = blockAt(e, 0);
      B.anchor(bx, bz, b, ...cutN(e), 1, 0, e.share);
      W.m(mul(S.cap, 0.85), F.cap); W.slab(l, b + H - 0.1, b + H + 0.04, { b: 0 });
    }
    B.free(0);
  }

  // ---------------------------------------------------------------- doorways
  const live = [];
  for (const s of spots) {
    const p = s.p, e = s.e, share = e ? e.share : cutOn && !fixed ? 1 : 0;
    const nx = Math.sin(s.ry), nz = Math.cos(s.ry);
    const gated = !!(p.gate || p.open || p.locked || portalLocked(p) || (LINK[p.link]?.gate && LINK[p.link].a === p.area));
    const lock = gated ? new IKit(seed + 9) : null;
    const up = s.kind === 'up';
    const [ax, az] = e ? blockAt(e, s.t) : [s.x, s.z];
    const anchor = () => (s.kind === 'down' || s.kind === 'exit' ? B.free(s.y) : B.anchor(ax, az, s.y, ...(e ? e.pinN || [nx, nz] : [0, 0]), up ? 3 : 2, up ? 0.45 : 3, share));
    anchor();
    if (lock) lock.tag = [...B.K.tag];
    const main = B.K, mainT = B.T;
    let own = null;
    if (p.hidden) { own = [new IKit(seed + 11), new IKit(seed + 12)]; own[1].m(0xffffff); for (const k of own) k.tag = [...main.tag]; B.K = own[0]; B.T = own[1]; B.kits = [B.W, own[0], own[1], B.G]; }
    B.at(s.x, s.y, s.z, s.ry, () => {
      lock?.push(s.x, s.y, s.z, s.ry);
      const o = { H, out: s.out, reach: s.reach, lock, low, th: e?.th ?? th, z0: s.z0, z1: s.z1, w: s.w, wall: !!e, squat: !!e?.low, ground: -0.5, label: p.sign, upper: () => { B.K.tag = [ax, az, s.y, share ? 2 : 0, ...(e ? e.pinN || [nx, nz] : [0, 0]), H, share]; } };
      if (s.kind === 'up') doors.stairsUp(B, S, o);
      else if (s.kind === 'down') doors.stairsDown(B, S, o);
      else if (s.kind === 'exit') doors.threshold(B, S, o);
      else if (s.kind === 'gate') doors.gate(B, S, o);
      else doors.doorway(B, S, o);
    });
    if (own) { B.K = main; B.T = mainT; B.kits = [B.W, B.K, B.T, B.G]; }
    if (lock || own) live.push({ p, lock, own, s });
    clear.add(s.x + nx * 1.5, s.z + nz * 1.5, 2.2);
  }
  B.free(0);

  // ---------------------------------------------------------------- public handle
  const api = {
    kind: S.kind, style: S, height: (x, z) => ground(x, z), wallHeight: H, walls: plan.edges, object: root, uniforms: u, mat: null,
    light(x, y, z, col = S.lamp, power = 1, r = 6) { B.lights.push({ x, y, z, col, power, r }); },
    clear(x, z, r = 2) { clear.add(x, z, r); },
    finish,
  };
  if (Array.isArray(S.lights)) for (const l of S.lights) { if (Array.isArray(l) && l.length <= 5 && (l[2] > 255 || typeof l[2] === 'string')) api.light(l[0], ground(l[0], l[1]) + 3, l[1], l[2], l[3], l[4]); else if (Array.isArray(l)) api.light(...l); else if (l) api.light(l.x, l.y ?? 3, l.z, l.col, l.power, l.r); }

  let done = false;
  function finish(site) {
    if (done) return api; done = true;
    // what the chapter put against the walls
    const blocked = (x, z, r) => !!A.cols?.length && A.blocked(x, z, r);
    // tall chapter geometry hugging a wall
    const hug = new Set(), key = (x, z) => Math.floor(x) * 4096 + Math.floor(z);
    if (site && !bare) site.traverse((o) => {
      const P = o.geometry?.attributes?.position; if (!P || !o.isMesh) return;
      const a = P.array, st = Math.max(1, Math.floor(P.count / 20000)) * 3;
      for (let i = 0; i < a.length; i += st) { const d = edgeD(a[i], a[i + 2]); if (d > -1.2 && d < 0.3 && a[i + 1] - ground(a[i], a[i + 2]) > 1.3) hug.add(key(a[i], a[i + 2])); }
    });
    const hugged = (x, z) => hug.size > 0 && (hug.has(key(x, z)) || hug.has(key(x + 0.6, z)) || hug.has(key(x - 0.6, z)) || hug.has(key(x, z + 0.6)) || hug.has(key(x, z - 0.6)));

    if (!bare) {
      const dens = S.decor === false ? 0 : +S.decor || (S.decor === 0 ? 0 : 1);
      if (dens > 0) dress(dens, blocked, hugged);
      fillLight();
      surround();
    }
    const lights = B.lights;
    const occl = plan.edges.length > 4 ? (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 0.8);
      for (let i = 1; i < n; i++) { const t = i / n; if (edgeD(ax + (bx - ax) * t, az + (bz - az) * t) > 0.5 && L * (1 - t) > 1.2) return 0.1; }
      return 1;
    } : null;
    bakeLights(u, [box[0] - 3, box[1] - 3, box[2] + 3, box[3] + 3], y0, y1 + H, lights, occl);

    const mat = (api.mat = shellMat(u, wallKind));
    const span = Math.max(box[2] - box[0], box[3] - box[1]), cs = span > 70 ? 48 : 0;
    const add = (g, m, cast = false, recv = true, order = 0) => {
      for (const part of cs && g.index.count > 60000 ? chunk(g, cs) : [g]) {
        const me = new THREE.Mesh(part, m); me.castShadow = cast; me.receiveShadow = recv; me.renderOrder = order; me.matrixAutoUpdate = false; root.add(me);
      }
    };
    if (!bare) add(floorGeo(), floorMat(u, floorKind, ...overlay(), !plan.exact), false, true);
    if (B.W.n) add(B.W.geometry(), mat);
    if (B.K.n) add(B.K.geometry(), mat, false);
    if (B.O.n) add(B.O.geometry(), mat, false, false);
    let dm = null;
    const decal = () => { if (!dm) { const t = B.atlas.texture(); if (B.atlas.dirty) { t.needsUpdate = true; B.atlas.dirty = false; } dm = decalMat(u, t); } return dm; };
    if (B.T.n) add(B.T.geometry(), decal());
    if (B.G.n) add(B.G.geometry(), glowMat(u), false, false, 3);
    const fl = B.K.flora.build(); if (fl) add(fl, leafMat(u), false, true);
    if (B.floraOut) { const g = B.floraOut.build(); if (g) add(g, leafMat(u), false, false); }
    if (B.halos.length) root.add(fx.halos(u, B.halos));
    if (B.motes.length) root.add(cfx.motes({}, B.motes, B.R));
    if (B.mists.length) root.add(cfx.mist({}, B.mists, B.R));
    if (B.beams.length) root.add(cfx.beams({}, B.beams));
    if (!bare) {
      if (S.outside !== false) root.add(fx.backdrop(u, out, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2, y0 - (out === 'sea' ? 1.2 : 0.5), span + 160, bg, S.accent));
      if (S.motes !== false) { const m = M.motes; root.add(fx.drift(u, { n: Math.round(110 * m.n * QUALITY.k), col: m.col, k: m.k, s: 0.035 * (m.s || 1), span: big ? 30 : 22, h: H, seed })); }
      if (wet.length) { A.water = fx.water(u, waterGeo(), S.water ?? (S.kind === 'tower' ? 0x5040a0 : 0x3a90c8)); root.add(A.water.mesh); }
    }
    for (const l of live) {
      const mk = (k, m) => { if (!k?.n) return null; const me = new THREE.Mesh(k.geometry(), m); me.receiveShadow = true; root.add(me); return me; };
      l.lockM = mk(l.lock, mat); l.ownM = l.own ? [mk(l.own[0], mat), l.own[1].n ? mk(l.own[1], decal()) : null].filter(Boolean) : [];
    }
    if (site && !bare && S.adopt !== false) {
      const base = townMat(); let pm = null;
      site.traverse((o) => { if (o.isMesh && o.material === base) o.material = pm ||= adoptProps(u, base, { cut: cutOn && big && S.cutProps !== false, key: 1 - (1 - M.key) * 0.6 }); });
    }
    if (M.follow && !bare) u.uInFollowC.value.setRGB(...M.follow);

    let poll = 0;
    const sync = () => { for (const l of live) { const hid = portalHidden(l.p); for (const m of l.ownM) m.visible = !hid; if (l.s.hole !== undefined) u.uInHoles.value[l.s.hole].z = hid ? 0 : l.s.holeW; if (l.lockM) l.lockM.visible = !hid && portalLocked(l.p); } };
    sync();
    const start = D.start || { x: 0, z: 0 };
    u.uInAt.value.set(start.x, ground(start.x, start.z), start.z);
    A.updaters.push((dt, t, cam) => {
      if (live.length && (poll -= dt || 0) <= 0) { poll = 0.25; sync(); }
      if (G.area !== A || !G.player || !cam) return;
      const P = G.player, gy = ground(P.x, P.z);
      let tx = P.x, tz = P.z;
      const look = G.cam?.look;
      if (look && big) { tx = look.x; tz = look.z; }
      u.uInEye.value.copy(cam.position);
      u.uInAt.value.set(tx, gy, tz);
      u.uInFollow.value.set(P.x, gy + 3, P.z, 9);
      u.uInCut.value.set(tx, gy + 1.2, tz, cutOn && !G.freeCam ? 1 : 0);
    });
    B.W = B.K = B.T = B.G = B.O = null;
    return api;
  }

  // ---------------------------------------------------------------- dressing
  function dress(dens, blocked, hugged) {
    const R = rng(seed + 77);
    const budget = Math.round(110000 * clamp(QUALITY.k, 0.5, 1.2)) * (big ? 1.5 : 1);
    B.lite = big || QUALITY.low;
    const tall = plan.edges.reduce((s, e) => s + (e.low ? 0 : e.len), 0) || 1; let walked = 0;
    const P = (e, t, d = 0) => [e.ax + e.tx * t + e.nx * d, e.az + e.tz * t + e.nz * d];
    const isTaken = (e, a, b) => e.taken.some(([p, q]) => b > p && a < q);
    const depthAt = (e, t) => { for (let d = 0.5; d < 12; d += 0.5) if (edgeD(...P(e, t, d)) > 0) return d; return 12; };
    const place = (e, t, mode, top, fn, off = 0, k = 1) => { const [x, z] = P(e, t), [bx, bz] = blockAt(e, t), y = baseAt(e, t); B.anchor(bx, bz, y, ...cutN(e), mode, top * k, e.share); B.at(x + e.nx * off, y, z + e.nz * off, e.ry, fn, k); };
    const lamp = (e, t, i) => place(e, t, 2, 3, () => DR.lamp(B, S, H / scale, i), 0, scale);

    // runs: straight edges, or chains of gently curving ones
    const runs = [];
    const seen = new Set();
    for (const e0 of plan.edges) {
      if (seen.has(e0) || e0.low) continue;
      const smoothJ = (e) => Math.abs(e.turnA) < 0.5 && !e.prev.low && e.len < 3 && e.prev.len < 3;
      let s = e0; for (let i = 0; i < 400 && smoothJ(s) && s.prev !== e0; i++) s = s.prev;
      const list = []; let len = 0, e = s;
      do { seen.add(e); list.push({ e, o: len }); len += e.len; e = e.next; } while (!seen.has(e) && !e.low && smoothJ(e));
      runs.push({ list, len, at(t) { let q = list[0]; for (const c of list) { if (c.o <= t) q = c; else break; } return [q.e, t - q.o]; } });
    }
    runs.sort((a, b) => (b.len + (fixed ? b.list[0].e.nz * 6 : 0)) - (a.len + (fixed ? a.list[0].e.nz * 6 : 0)));

    // the showpiece on the most prominent wall
    let heroDone = !DR.hero || S.hero === false;
    if (!heroDone) {
      const cand = runs.filter((r) => r.list.length === 1 && r.len >= 8 && (!fixed || r.list[0].e.nz > 0.7)).sort((a, b) => (b.len + (fixed ? b.list[0].e.nz * 20 : 0)) - (a.len + (fixed ? a.list[0].e.nz * 20 : 0)));
      for (const r of cand.slice(0, 4)) {
        const e = r.list[0].e, t = e.len / 2;
        if (e.share && e !== heroEdge) continue;
        if (isTaken(e, t - 3.6, t + 3.6) || depthAt(e, t) < 7) continue;
        if ([-2.5, 0, 2.5].some((o) => hugged(...P(e, t + o, 0.4)) || blocked(...P(e, t + o, 0.6), 0.4))) continue;
        place(e, t, 2, (H / scale) * 0.8, () => DR.hero(B, S, { H: H / scale, w: Math.min(7, e.len - 2), label: S.title ?? (D.name || AREA_INFO[D.id]?.name) }), 0, scale);
        e.taken.push([t - 3.8, t + 3.8]); heroDone = true; break;
      }
    }

    let fi = big ? Math.floor(R() * DR.features.length) : 0, li = 0;
    const feats = DR.features;
    for (const r of runs) {
      walked += r.len;
      if (r.len < 2.2) continue;
      const n = Math.max(1, Math.round(r.len / bay)), w = r.len / n;
      for (let i = 0; i <= n; i++) {
        const t = clamp(i * w, 0.3, r.len - 0.3), [e, lt] = r.at(t);
        if ((i === 0 || i === n) && (r.len < 5 || (i === 0 ? e.turnA : e.turnB) < 0.5)) continue;
        if (isTaken(e, lt - 0.4, lt + 0.4)) continue;
        const [x, z] = P(e, lt, 0.3);
        if (hugged(x, z)) continue;
        place(e, lt, 1, 0, () => DR.post(B, S, H));
        if (i > 0 && i < n && (li++ % (n > 4 ? 2 : 1) === 0)) lamp(e, lt, li);
      }
      for (let i = 0; i < n; i++) {
        // spread the budget along every wall
        if (B.K.n > budget * Math.min(1.15, 0.25 + walked / tall)) continue;
        const t = (i + 0.5) * w, [e, lt] = r.at(t);
        const depth = depthAt(e, lt);
        const room = Math.min(w, depth < 3 ? 2.6 : 9);
        const [x, z] = P(e, lt, 0.5);
        const deep = depth >= 6 && clear.free(x, z, 0.8) && !blocked(x, z, 0.6) && ![-1, 1].some((o) => blocked(...P(e, lt + o, 0.5), 0.5)) && wetD(x, z) > 1 && S.furniture !== false;
        let f = null, off = 0;
        // how far a flat piece must stand off a curving wall
        const bend = (fw) => {
          if (r.list.length === 1) return 0;
          let o = 0;
          for (const sd of [-1, 1]) {
            const [q, qt] = r.at(clamp(t + (sd * fw) / 2, 0, r.len));
            if (q.nx * e.nx + q.nz * e.nz < 0.9) return -1;
            const [qx, qz] = P(q, qt), [ex, ez] = P(e, lt), dd = (qx - ex) * e.nx + (qz - ez) * e.nz;
            if (dd < -0.12) return -1;
            o = Math.max(o, dd);
          }
          return o > 0.45 ? -1 : o;
        };
        for (let k = 0; k < feats.length; k++) {
          const c = feats[(fi + k) % feats.length];
          const cw = c.w * scale;
          if (cw > room - 0.3 && !(cw <= room + 0.4 && w > 3 * scale)) continue;
          if (c.deep && !deep) continue;
          if (c.win && S.kind !== 'gym' && (S.windows === false || (e.gap < 6 && S.kind !== 'tower'))) continue;
          if (c.win && S.kind === 'gym' && D.shell?.windows === false) continue;
          if (isTaken(e, lt - cw / 2, lt + cw / 2)) continue;
          if ([-0.4, 0, 0.4].some((o) => hugged(...P(e, lt + o * cw, 0.3)))) continue;
          off = bend(cw); if (off < 0) continue;
          f = c; fi += k + 1; break;
        }
        if (!f) { if (n === 1 && !isTaken(e, lt - 0.5, lt + 0.5) && !hugged(x, z) && li++ % 2 === 0) lamp(e, lt, li); continue; }
        const idx = fi;
        const fw = f.w * scale;
        place(e, lt, 2, Math.min(f.top, H / scale - 0.3), () => {
          if (off > 0.05 && !f.deep) { B.K.m(mul(S.wall, 0.92), 0, S.wallTex); B.K.box(0, (H / scale - 0.4) / 2, -off / scale / 2 - 0.02, f.w, H / scale - 0.4, off / scale + 0.04, { b: 0.02, skip: 'z' }); }
          f.fn(B, S, { H: H / scale, w: w / scale, i: idx, deep });
        }, off, scale);
        // a lone bay still gets a lamp beside it
        if (n === 1 && w > fw + 1.6 && !isTaken(e, lt + fw / 2, lt + fw / 2 + 0.8)) { const [e2, t2] = r.at(Math.min(r.len - 0.3, t + fw / 2 + 0.5)); lamp(e2, t2, li++); }
      }
    }

    // corners
    let nc = 0;
    for (const e of plan.edges) {
      if (e.turnA < 1.2 || e.turnA > 2 || e.low || e.prev.low || e.len < 3 || e.prev.len < 3) continue;
      let dx = e.nx + e.prev.nx, dz = e.nz + e.prev.nz; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
      if (DR.web && R() < 0.7) place(e, 0.02, 2, H, () => DR.web(B, S, H));
      const x = e.ax + dx * 0.85, z = e.az + dz * 0.85;
      if (!DR.corner || S.furniture === false || nc > 10 || !clear.free(x, z, 0.6) || blocked(x, z, 0.7) || hugged(x, z) || isTaken(e, 0, 1.2) || isTaken(e.prev, e.prev.len - 1.2, e.prev.len)) continue;
      if (edgeD(e.ax + dx * 4, e.az + dz * 4) > -1.5 || wetD(x, z) < 1) continue;
      const y = ground(x, z);
      { const q = e.share ? e : e.prev, [bx, bz] = blockAt(q, q === e ? 0 : q.len); B.anchor(bx, bz, y, ...cutN(q), 2, 1.6, q.share); }
      B.at(x, y, z, Math.atan2(dx, dz), () => DR.corner(B, S)); nc++;
    }
    B.free(0);
  }

  function fillLight() {
    // soft pools over open floor keep wide halls readable
    const sp = big ? 9 : 7, R = rng(seed + 5);
    let n = 0;
    for (let x = box[0] + sp / 2; x < box[2]; x += sp) for (let z = box[1] + sp / 2; z < box[3]; z += sp) {
      let px = x, pz = z, d = edgeD(px, pz);
      if (d > -1.2) { let best = d; for (let k = 0; k < 8; k++) { const qx = x + (R() - 0.5) * sp, qz = z + (R() - 0.5) * sp, q = edgeD(qx, qz); if (q < best) { best = q; px = qx; pz = qz; } } d = best; }
      if (d > -1) continue;
      const y = ground(px, pz);
      if (S.lights !== false) B.lights.push({ x: px, y: y + Math.min(3.5, H - 0.5), z: pz, col: S.lamp, power: M.fill, r: sp * 1.1 });
      if (M.mist && S.mist !== false && n < 40) B.mists.push({ x: px, y: y + 0.5, z: pz, r: 4 + R() * 2, col: M.mist[0], k: M.mist[1] });
      if (S.kind === 'gym' && d < -4 && S.shafts !== false && n % 2 === 0 && B.beams.length < 5) {
        B.beams.push({ a: [px + 1.5, y + 11, pz - 1], b: [px, y, pz], r0: 0.8, r1: 2.4, col: S.lamp, k: 0.07, fade: 0.4 });
        B.lights.push({ x: px, y: y + 1, z: pz, col: S.lamp, power: 0.5 * B.lampK, r: 5 });
      }
      if (S.kind === 'tower' && d < -2.5 && R() < 0.35 && S.wisps !== false) {
        const wx = px + (R() - 0.5) * 3, wz = pz + (R() - 0.5) * 3, wy = y + 2.6 + R();
        B.free(y); B.K.e(S.accent2, 1, F.wisp); B.K.ball(wx, wy, wz, 0.12, 0.16, 0.12, 8, 6, { ao: 0 });
        B.halos.push({ x: wx, y: wy, z: wz, r: 1.1, col: S.accent2, k: 0.35, flicker: 1 });
        B.lights.push({ x: wx, y: wy, z: wz, col: S.accent2, power: 0.6, r: 5 });
      }
      n++;
    }
  }

  // ---------------------------------------------------------------- surroundings
  function surround() {
    if (out === 'void' || S.outside === false || S.decor === false) return;
    const O = B.O, R = rng(seed + 3), y = y0 - 0.5;
    if (out === 'sea') {
      // hull below the deck
      for (const e of plan.edges) { if (e.hole) continue; O.push(e.ax, 0, e.az, e.ry); O.m(0x24345e, F.outer); O.box(e.len / 2, y0 - 0.9, -0.3, e.len + 0.6, 1.6, 0.6, { b: 0 }); O.m(S.accent, F.outer); O.box(e.len / 2, y0 - 1.0, -0.32, e.len + 0.64, 0.25, 0.64, { b: 0 }); O.pop(); }
      return;
    }
    const exits = spots.filter((s) => s.kind === 'exit');
    for (const s of exits) {
      O.push(s.x, y, s.z, s.ry);
      for (let i = 0; i < 8; i++) for (let k = -1; k <= 1; k++) { O.m(O.vary(out === 'gloom' ? 0x6a6670 : 0xd8c8a8, 0.08), F.outer, 'stone'); O.box(k * 1.0, 0.03, -1.6 - i * 1.0, 0.94, 0.06, 0.94, { b: 0, skip: 'y' }); }
      O.pop();
    }
    if (out === 'city' || out === 'plaza') {
      if (out === 'plaza') {
        const Fl = (B.floraOut = new Flora(O, seed));
        for (const e of plan.edges) for (let t = 1.5; t < e.len - 1; t += 4) {
          const x = e.ax + e.tx * t - e.nx * 1.4, z = e.az + e.tz * t - e.nz * 1.4;
          if (edgeD(x, z) < 1.2 || exits.some((s) => Math.hypot(s.x - x, s.z - z) < 3.5)) continue;
          O.push(x, y, z, e.ry); O.m(0xb8b0a4, F.outer, 'stone'); O.box(0, 0.25, 0, 2.4, 0.5, 0.8, { b: 0.05 }); O.pop();
          for (const o of [-0.7, 0, 0.7]) Fl.clump(x + e.tx * o, y + 0.75, z + e.tz * o, 0.5, 0.38, 0.5, { pal: 'green', flowers: [S.accent, 0xfff4e0], nf: 2, minY: -0.3 });
        }
      }
      return;
    }
    const Fl = (B.floraOut = new Flora(O, seed)), gloom = out === 'gloom';
    const pal = gloom ? 0x3e5048 : 'green';
    let count = 0; const max = Math.round(60 * clamp(QUALITY.k, 0.5, 1));
    for (const e of plan.edges) for (let t = 0.8; t < e.len && count < max; t += 1.5 + R() * 0.8) {
      const d = 2.3 + R() * 0.5, x = e.ax + e.tx * t - e.nx * d, z = e.az + e.tz * t - e.nz * d;
      if (edgeD(x, z) < 2 || exits.some((s) => Math.hypot(s.x - x, s.z - z) < 3.2)) continue;
      const r = 0.5 + R() * 0.35; count++;
      Fl.clump(x, y + r * 0.5, z, r, r * 0.8, r, { pal: gloom ? pal : R() < 0.5 ? 'green' : 'warm', flowers: gloom ? null : [[0xff7a8a, 0xfff4e0, 0xffc93a, 0xc8a0ff][count % 4]], nf: 3, minY: -0.4 });
    }
    if (!big && !gloom) {
      const cx = (box[0] + box[2]) / 2, hw = (box[2] - box[0]) / 2;
      for (let i = 0; i < 9; i++) {
        const side = i < 5 ? 0 : i % 2 ? 1 : -1;
        const x = side ? cx + side * (hw + 5.5 + R() * 2) : cx - hw - 4 + ((i + 0.5) / 5) * (hw * 2 + 8), z = side ? box[1] + (i - 5) * 3 : box[1] - 4.5 - R() * 2;
        if (edgeD(x, z) < 3.5) continue;
        Fl.outdoor(i % 3 === 2 ? 'blossom' : 'green', x, y, z, 0.7 + R() * 0.25, R() * 6, i % 2, O);
      }
      for (let i = 0; i < O.n; i++) O.S[i * 4 + 2] = F.outer;
    }
  }

  // ---------------------------------------------------------------- floor
  function floorGeo() {
    const P = [], N = [], I = [];
    const st = hilly ? Math.max(0.5, Math.sqrt(plan.area / 20000)) : 1e9;
    for (const [x0, z0, x1, z1] of plan.cells) {
      const nx = Math.max(1, Math.ceil((x1 - x0) / st)), nz = Math.max(1, Math.ceil((z1 - z0) / st)), b = P.length / 3;
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz, y = hilly ? ground(x, z) : 0;
        P.push(x, y, z);
        if (hilly) { const dx = ground(x + 0.3, z) - ground(x - 0.3, z), dz = ground(x, z + 0.3) - ground(x, z - 0.3), l = Math.hypot(dx, 0.6, dz); N.push(-dx / l, 0.6 / l, -dz / l); } else N.push(0, 1, 0);
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = b + j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setIndex(I); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }

  function waterGeo() {
    const F2 = plan.F, P = [], Dp = [], I = [], map = new Map();
    const dep = (i, j) => { const x = F2.x0 + i * F2.step, z = F2.z0 + j * F2.step; return F2.a[j * F2.W + i] > 0.6 ? -1 : -wetD(x, z); };
    const vid = (i, j) => { const k = j * F2.W + i; let v = map.get(k); if (v === undefined) { v = P.length / 3; map.set(k, v); const x = F2.x0 + i * F2.step, z = F2.z0 + j * F2.step; P.push(x, ground(x, z) + 0.04, z); Dp.push(dep(i, j)); } return v; };
    for (let j = 0; j < F2.H - 1; j++) for (let i = 0; i < F2.W - 1; i++) {
      if (Math.max(dep(i, j), dep(i + 1, j), dep(i, j + 1), dep(i + 1, j + 1)) <= 0) continue;
      const a = vid(i, j), b = vid(i + 1, j), c = vid(i + 1, j + 1), d = vid(i, j + 1); I.push(a, c, b, a, d, c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aDep', new THREE.Float32BufferAttribute(Dp, 1)); g.setIndex(I); g.computeBoundingSphere();
    return g;
  }

  function overlay() {
    const w = box[2] - box[0] + 2, d = box[3] - box[1] + 2, ppm = Math.min(48, 2048 / Math.max(w, d));
    const c = document.createElement('canvas'); c.width = Math.max(4, Math.ceil(w * ppm)); c.height = Math.max(4, Math.ceil(d * ppm));
    const g = c.getContext('2d'); g.setTransform(ppm, 0, 0, ppm, -(box[0] - 1) * ppm, -(box[1] - 1) * ppm);
    if (S.marks !== false && S.decor !== false && S.decor !== 0) paintFloor(g);
    S.paint?.(g, api);
    const t = canvasTexture(c); t.flipY = false; t.anisotropy = 4;
    return [t, new THREE.Vector4(box[0] - 1, box[1] - 1, ppm / c.width, ppm / c.height)];
  }

  function paintFloor(g) {
    const rooms = [], halls = [];
    for (const s of D.walk.shapes) {
      if (s.cut) continue;
      const q = s.src;
      if (q.rect && !q.rect[4]) {
        const [x, z, hw, hd] = q.rect, mn = Math.min(hw, hd), mx = Math.max(hw, hd);
        if (mn <= 3.2 && mx > mn * 1.8) halls.push(hw > hd ? [x - hw, z, x + hw, z, hd] : [x, z - hd, x, z + hd, hw]);
        else if (mn >= 3) rooms.push({ x, z, hw, hd });
      } else if (q.disc && q.disc[2] >= 3.5) rooms.push({ x: q.disc[0], z: q.disc[1], hw: q.disc[2] * 0.75, hd: q.disc[2] * 0.75, round: q.disc[2] });
      else if (q.oval && Math.min(q.oval[2], q.oval[3]) >= 3.5) rooms.push({ x: q.oval[0], z: q.oval[1], hw: q.oval[2] * 0.72, hd: q.oval[3] * 0.72, round: Math.min(q.oval[2], q.oval[3]) });
      else if (s.pts && !q.trail) for (let i = 0; i < s.pts.length - 1; i++) halls.push([s.pts[i][0], s.pts[i][1], s.pts[i + 1][0], s.pts[i + 1][1], Math.min(s.pts[i][2], s.pts[i + 1][2])]);
    }
    rooms.sort((a, b) => b.hw * b.hd - a.hw * a.hd);
    const busy = (r) => (A.cols || []).filter((c) => Math.abs(c.x - r.x) < r.hw * 0.6 && Math.abs(c.z - r.z) < r.hd * 0.6).length;
    const ok = (r) => edgeD(r.x, r.z) < -Math.min(r.hw, r.hd) * 0.6 && wetD(r.x, r.z) > 2 && (S.kind === 'gym' || (!(A.blocked?.(r.x, r.z, 1)) && busy(r) < 3));
    if (S.customFloor && S.tex === 'cloth') return;
    const pads = (D.pads || []).length + (D.slides || []).length;
    const a = S.accent, b = S.accent2, k = S.kind;
    const used = [];
    const free = (r) => !used.some((o) => Math.abs(o.x - r.x) < o.hw + r.hw * 0.5 && Math.abs(o.z - r.z) < o.hd + r.hd * 0.5);
    const clipped = [];
    for (const [x0, z0, x1, z1, hw] of halls) {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.5)); let a0 = -1;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        const inside = i < n && !rooms.some((r) => (r.round ? Math.hypot(x - r.x, z - r.z) < r.round - 0.5 : Math.abs(x - r.x) < r.hw + 0.3 && Math.abs(z - r.z) < r.hd + 0.3));
        if (inside && a0 < 0) a0 = t;
        if (!inside && a0 >= 0) { if ((t - a0) * L > 1 || L < 5) clipped.push([x0 + (x1 - x0) * a0, z0 + (z1 - z0) * a0, x, z, hw]); a0 = -1; }
      }
    }
    for (const [x0, z0, x1, z1, hw] of clipped) {
      if (k === 'room' || k === 'mansion' || k === 'ship' || k === 'gym') art.runner(g, x0, z0, x1, z1, Math.min(2.4, hw * 1.1), k === 'ship' ? S.trim : a, k === 'room' ? 0xe8c070 : b);
      else if (k === 'hideout') art.lane(g, x0, z0, x1, z1, 0.18, art.tone(b, 0.9, 0.7), true);
      else if (k === 'tower') art.lane(g, x0, z0, x1, z1, Math.min(2, hw), art.tone(S.trim, 1.1, 0.35));
    }
    let shown = 0;
    rooms.forEach((r, i) => {
      if (!ok(r) || !free(r)) return; used.push(r);
      if ((k === 'hideout' || k === 'tower' || k === 'ship' || k === 'gym') && i > 0 && (shown >= 4 || (rooms.length > 6 && i % 3))) return;
      shown++;
      const m = Math.min(r.hw, r.hd);
      if (k === 'room') art.rug(g, r.x, r.z, Math.min(r.hw * 1.05, 7), Math.min(r.hd * 1.05, 5.5), a, 0xe0b060, 0xf0e0c0);
      else if (k === 'mansion') { g.globalAlpha = 0.92; art.rug(g, r.x, r.z, Math.min(r.hw * 1.2, 10), Math.min(r.hd * 1.2, 8), a, b, 0xc8b090); g.globalAlpha = 1; }
      else if (k === 'gym') { if (pads > 3) { if (i === 0) art.medallion(g, r.x, r.z, Math.min(m * 0.4, 3), a, b, S.emblem); } else if (i === 0 && !r.round && m >= 5 && busy(r) < 6 && r.hd < 20 && [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a1, b1]) => edgeD(r.x + a1 * r.hw * 0.7, r.z + b1 * r.hd * 0.7) < 0)) art.court(g, r.x, r.z, Math.min(r.hw * 2 - 5, 16), Math.min(r.hd * 2 - 5, 18), a, b, S.emblem); else art.medallion(g, r.x, r.z, Math.min(m * 0.6, 5), a, b, S.emblem); }
      else if (k === 'ship') { if (i === 0 || m > 6) art.medallion(g, r.x, r.z, Math.min(m * 0.5, 4), S.trim, b, i ? 'anchor' : 'compass', S.trim); else art.rug(g, r.x, r.z, Math.min(r.hw, 6), Math.min(r.hd, 5), S.trim, a); }
      else if (k === 'hideout') { if (m > 4.5) art.medallion(g, r.x, r.z, Math.min(m * 0.45, 4), 0x2a2c36, a, 'rocket', 0x3a3c48); }
      else if (k === 'tower') { g.globalAlpha = 0.75; art.medallion(g, r.x, r.z, Math.min(m * 0.55, 5), S.trim, 0xa898d8, 'sigil', 0x4e4668); g.globalAlpha = 1; }
      else if (k === 'office') { if (i === 0 && m > 4) art.medallion(g, r.x, r.z, Math.min(m * 0.4, 3), a, 0xf4f6fa, 'ball', a); }
    });
  }

  if (!defer) finish(null);
  return api;
}
