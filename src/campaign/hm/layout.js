import { smooth, lerp, noise } from '../../core.js';
import { AREA_INFO, LINKS, LINK } from '../world.js';
import { shapeSet } from '../geo.js';
import { BOARDS } from './boards.js';
import { parse, rotate } from './sokoban.js';
import { flagOf, has, live } from './common.js';

// Turns challenge descriptions into changes on the raw area definitions. Safe in Node.

/** Every installed challenge, by area id. */
export const SITES = {};
export const siteOf = (area) => (SITES[area] ||= { area, puzzles: [], gaps: [], flows: [], dark: null, locks: [], cuts: [], gates: [], mouths: [], keep: [], carve: [], flat: [] });
export const find = (kind, id) => { for (const s of Object.values(SITES)) { const q = s[kind].find((o) => o.id === id); if (q) return q; } return null; };

const add = (D, k, ...v) => { D[k] = [...(D[k] || []), ...v]; };

/** Registers an area of our own, entered from `from` through a link named like the area. */
export function addArea(DEFS, id, from, name, def) {
  const P = AREA_INFO[from];
  AREA_INFO[id] = { id, chapter: P.chapter, name, kind: 'dungeon', x: P.x, z: P.z, parent: from };
  const l = { id, a: from, b: id };
  LINKS.push(l); LINK[id] = l;
  DEFS[id] = { name, ...def };
  return DEFS[id];
}

// ---------- Strength ----------
const FACE = { n: 0, e: 1, s: 2, w: 3 };

/**
 * A boulder puzzle. spec: { id, board, at: [x, z] centre, face: 'n'|'e'|'s'|'w' direction of the exit,
 * cell, style, main, gate: { at, hw, yaw } | false, carve, reward: [item, n], vault, approach, y }.
 * With `carve`, the chamber, its approach and a vault behind the exit are added to the ground.
 */
export function puzzle(D, area, spec) {
  const S = siteOf(area), src = BOARDS[spec.board], q = FACE[spec.face || 'n'];
  const B = parse(rotate(src.rows, q)), cell = spec.cell || 2.2;
  const [cx, cz] = spec.at, hw = (B.w * cell) / 2, hd = (B.h * cell) / 2;
  const fwd = [[0, -1], [1, 0], [0, 1], [-1, 0]][q];
  const P = { cell, style: 'stone', ...spec, area, B, name: spec.name || src.name, level: src.level, flag: flagOf(spec.id), hw, hd, fwd };
  P.pos = (c) => [cx - hw + ((c % B.w) + 0.5) * cell, cz - hd + (((c / B.w) | 0) + 0.5) * cell];
  P.cellAt = (x, z) => { const i = Math.floor((x - cx + hw) / cell), j = Math.floor((z - cz + hd) / cell); return i < 0 || j < 0 || i >= B.w || j >= B.h ? -1 : j * B.w + i; };
  P.near = (x, z, m = 0) => Math.abs(x - cx) < hw + m && Math.abs(z - cz) < hd + m;
  P.done = () => has(P.flag);
  P.start = P.pos(B.start);
  P.exit = P.pos(B.exits[0]);
  const bk = cell * (spec.back ?? 1.3);
  P.entry = [P.start[0] - fwd[0] * bk, P.start[1] - fwd[1] * bk];
  P.out = [P.exit[0] + fwd[0] * cell * 1.4, P.exit[1] + fwd[1] * cell * 1.4];
  const side = [-fwd[1], fwd[0]];
  P.lever = spec.lever || [P.entry[0] + side[0] * 2.6, P.entry[1] + side[1] * 2.6];
  if (spec.guide && !spec.guide.at) P.guide = { ...spec.guide, at: [P.entry[0] - side[0] * 2.8 - fwd[0] * 0.8, P.entry[1] - side[1] * 2.8 - fwd[1] * 0.8] };

  if (spec.carve) {
    const m = spec.margin ?? 0.6, back = (fwd[0] ? hw : hd), wide = (fwd[0] ? hd : hw);
    const box = (x, z, along, across, round = 1) => ({ rect: fwd[0] ? [x, z, along, across, 0, round] : [x, z, across, along, 0, round] });
    const ap = spec.apron ?? 2.5, ax = cx - fwd[0] * (back + ap - 0.5), az = cz - fwd[1] * (back + ap - 0.5);
    const vr = spec.vault ?? 5, vx = P.exit[0] + fwd[0] * (cell / 2 + 3 + vr - 1), vz = P.exit[1] + fwd[1] * (cell / 2 + 3 + vr - 1);
    P.vaultAt = [vx, vz];
    add(D, 'ground', box(cx, cz, back + m, wide + m), box(ax, az, ap + 0.5, Math.min(wide, 5), 1.5),
      { path: [P.exit, [vx, vz]], w: 2.2, sharp: true }, { disc: [vx, vz, vr] });
    if (spec.approach) add(D, 'ground', { path: [...spec.approach, [ax, az]], w: spec.lane ?? 2.6 });
    if (spec.y !== undefined) S.flat.push({ x: cx, z: cz, r: Math.hypot(hw, hd) + 2, y: spec.y, fade: spec.fade ?? 10 }, { x: vx, z: vz, r: vr + 2, y: spec.y, fade: spec.fade ?? 10 }, { x: ax, z: az, r: 5, y: spec.y, fade: spec.fade ?? 10 });
    if (spec.title) add(D, 'places', { id: 'hmc_' + spec.id, at: [cx, cz], r: Math.max(hw, hd), name: spec.title, sub: spec.sub || '' });
  }
  if (spec.out) P.out = spec.out;
  if (spec.gate !== false) {
    const g = spec.gate || {}, at = g.at || [P.exit[0] + fwd[0] * (cell / 2 + 0.6), P.exit[1] + fwd[1] * (cell / 2 + 0.6)];
    const gw = g.hw ?? (spec.carve ? 3 : cell * 0.75);
    P.gate = { at, hw: gw, yaw: g.yaw ?? Math.atan2(fwd[0], fwd[1]) };
    add(D, 'blocks', { id: 'hmc_' + spec.id, kind: 'gate', style: spec.gateStyle || (spec.style === 'wood' ? 'wood' : 'stone'), at, yaw: P.gate.yaw, r: 1.8, box: [gw, 0.5], until: P.flag, label: 'Inspect gate', use: (api) => useGate(api, P) });
  }
  if (spec.reward) {
    const at = spec.rewardAt || P.vaultAt;
    add(D, 'finds', { id: 'hmc_f_' + spec.id, at, item: spec.reward[0], n: spec.reward[1] || 1, ...(spec.hide ? { hide: spec.hide } : {}) });
  }
  S.keep.push([cx, cz, Math.hypot(hw, hd) + 1.5], [...P.entry, 4], [...P.out, 3], [...P.lever, 1.5]);
  if (P.vaultAt) S.keep.push([...P.vaultAt, (spec.vault ?? 5) - 0.5]);
  S.puzzles.push(P);
  return P;
}

async function useGate(api, P) {
  if (P.done()) return true;
  if (api.auto && live.act) { await live.act('solve', P.id); return P.done(); }
  const holes = P.B.holes.length, sw = P.B.switches.length;
  await api.say('', P.gateText || `Heavy chains run from this gate into the floor. ${sw > 1 ? 'Each floor switch needs' : sw ? 'The floor switch needs' : 'Something needs'} the weight of a boulder${holes ? ', and the way across the pit must be filled' : ''}.`);
  return false;
}

// ---------- Fly ----------
/**
 * A gap crossed with Fly. spec: { id, a, b, edge, style, bridge, width, height, main, name,
 * cut: half length of the chasm across the path (cuts the ground between a and b),
 * carve: { floor, len: [left, right], lift, ramp } shapes terrain into a chasm }.
 */
export function gap(D, area, spec) {
  const S = siteOf(area), [ax, az] = spec.a, [bx, bz] = spec.b;
  const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
  const g = { edge: 2, style: 'stone', width: 3, height: 7, ...spec, area, len, ux, uz, flag: flagOf(spec.id) };
  g.half = len / 2 - g.edge; g.cx = (ax + bx) / 2; g.cz = (az + bz) / 2;
  g.yaw = Math.atan2(ux, uz);
  /** [along, across] from the middle of the gap. */
  g.local = (x, z) => { const dx = x - g.cx, dz = z - g.cz; return [dx * ux + dz * uz, dx * uz - dz * ux]; };
  g.world = (u, v) => [g.cx + ux * u + uz * v, g.cz + uz * u - ux * v];
  if (spec.cut) add(D, 'ground', { rect: [g.cx, g.cz, spec.cut, g.half, g.yaw], cut: true });
  if (spec.isle) {
    const [x, z, r] = spec.isle;
    add(D, 'ground', { disc: [x, z, r] });
    if (spec.title) add(D, 'places', { id: 'hmc_' + spec.id, at: [x, z], r, name: spec.title, sub: spec.sub || '' });
    S.keep.push([x, z, r * 0.6]);
  } else if (spec.title) add(D, 'places', { id: 'hmc_' + spec.id, at: spec.a, r: 8, name: spec.title, sub: spec.sub || '' });
  if (spec.reward) add(D, 'finds', { id: 'hmc_f_' + spec.id, at: spec.rewardAt || spec.isle.slice(0, 2), item: spec.reward[0], n: spec.reward[1] || 1, ...(spec.hide ? { hide: spec.hide } : {}) });
  if (spec.carve) S.carve.push(g);
  S.keep.push([ax, az, 4], [bx, bz, 4]);
  if (spec.carve) { const [l, r] = spec.carve.len; for (let v = -l; v <= r; v += g.half) S.keep.push([...g.world(0, v), g.half + 1]); }
  for (let u = -g.half; u <= g.half; u += 4) S.keep.push([...g.world(u, 0), 4]);
  S.gaps.push(g);
  return g;
}

function carveAt(g, x, z, h) {
  const C = g.carve, [u, v] = g.local(x, z), [l, r] = C.len, ramp = C.ramp ?? 18, lift = C.lift || 0;
  const out = Math.max(-l - v, v - r, 0), au = Math.abs(u) - g.half;
  if (out > 30 || au > ramp + 20) return h;
  let y = h;
  if (lift) y += lift * smooth(ramp, 2, au) * smooth(24, 0, out) * (C.mask ? C.mask(x, z) : 1);
  const wob = (noise(v * 0.15 + g.cx, u > 0 ? 3 : 9) - 0.5) * 2.2 * smooth(3, 9, Math.abs(v));
  const taper = smooth(0, 10, out);
  const inside = -(au + wob) - taper * (g.half + 2);
  if (inside <= -0.6) return y;
  const floor = C.floor + (noise(x * 0.2, z * 0.2) - 0.5) * 1.2;
  return lerp(y, Math.min(y, floor), smooth(-0.6, C.wall ?? 2.2, inside));
}

// ---------- Surf ----------
/**
 * A stretch of moving water. spec: { id, lanes, whirls, rocks, buoys, calm, way: [[x, z], ...] safe route
 * from the first end to the last, box: [x0, z0, x1, z1], main, text, water, surf, y }.
 */
export function flow(D, area, spec) {
  const S = siteOf(area);
  const f = { lanes: [], whirls: [], rocks: [], buoys: [], calm: [], ...spec, area, flag: flagOf(spec.id) };
  if (spec.water) add(D, 'water', ...spec.water);
  if (spec.surf) add(D, 'surf', ...spec.surf);
  if (!f.box) {
    const pts = [...f.way, ...f.lanes.flatMap((l) => l.pts), ...f.whirls.map((w) => w.at), ...f.rocks];
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    f.box = [Math.min(...xs) - 10, Math.min(...zs) - 10, Math.max(...xs) + 10, Math.max(...zs) + 10];
  }
  f.inside = (x, z, m = 0) => x > f.box[0] - m && x < f.box[2] + m && z > f.box[1] - m && z < f.box[3] + m;
  f.zone = spec.zone ? shapeSet(spec.zone, 10) : null;
  if (spec.reward) add(D, 'finds', { id: 'hmc_f_' + spec.id, at: spec.rewardAt, item: spec.reward[0], n: spec.reward[1] || 1, ...(spec.hide ? { hide: spec.hide } : {}) });
  if (spec.title) add(D, 'places', { id: 'hmc_' + spec.id, at: spec.titleAt || f.way[f.way.length >> 1], r: 12, name: spec.title, sub: spec.sub || '' });
  for (const [x, z, r] of f.rocks) S.keep.push([x, z, r + 1]);
  S.flows.push(f);
  return f;
}

// ---------- Flash ----------
/**
 * Makes an area dark until Flash is used. spec: { group, region: shapes, text, guides, greet }.
 * Floors of one group stay lit together. A scene with its own light modes (Rock Tunnel) lights itself.
 */
export function darken(D, area, spec = {}) {
  const S = siteOf(area), m = D.look?.modes?.dark;
  S.dark = { group: area, own: !!m, ...spec, area, set: spec.region ? shapeSet(spec.region, 20) : null };
  if (m) {
    const dark = { ...m,
      env: { ...m.env, sunPower: 0.12, ambSky: [0.03, 0.035, 0.05], ambGround: [0.02, 0.02, 0.03], charFill: [0.16, 0.18, 0.26], fog: 0x020204, fogDensity: 0.05, vignette: 0.4 },
      key: [0.004, 0.005, 0.008], sky: [0.006, 0.007, 0.011], ground: [0.004, 0.004, 0.006],
      pool: [0.42, 0.45, 0.6], reach: 4.2, core: 0.2, lamps: 0.35, glow: 0.25, halo: 0.4 };
    D.look = { ...D.look, modes: { ...D.look.modes, dark } };
  }
  return S.dark;
}

/**
 * An obstacle that needs light.
 * kind 'path': a pit crossed only along `path` (a polyline of half width `w`), visible when lit. `pit` is a list of shapes.
 * kind 'switch': hidden switches `at: [[x, z], ...]` that open `gate: { at, hw, yaw }`.
 * Both take `ends: [[x, z], [x, z]]`, the near and far side.
 */
export function lock(D, area, spec) {
  const S = siteOf(area);
  const L = { w: 1.3, group: S.dark?.group || area, ...spec, area, flag: flagOf(spec.id) };
  L.done = () => has(L.flag);
  if (L.kind === 'path') {
    L.pitSet = shapeSet(L.pit, 10);
    L.waySet = shapeSet([{ path: L.path, w: L.w, sharp: true }], 10);
    // an invisible barrier keeps the reach check and old tooling aware of the pit
    add(D, 'blocks', { id: 'hmc_' + L.id, kind: 'none', at: L.ends[0], r: 0.01, box: [0.01, 0.01], until: L.flag, map: false, label: 'Peer into the dark', use: (api) => useLock(api, L) });
    for (const s of L.pitSet.shapes) S.keep.push([(s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2, Math.hypot(s.box[2] - s.box[0], s.box[3] - s.box[1]) / 2]);
  } else {
    const g = L.gate;
    add(D, 'blocks', { id: 'hmc_' + L.id, kind: 'gate', style: g.style || 'stone', color: g.color, at: g.at, yaw: g.yaw || 0, r: 2, box: [g.hw, 0.6], until: L.flag, label: 'Inspect sealed door', use: (api) => useLock(api, L) });
    for (const a of L.at) S.keep.push([...a, 2.5]);
  }
  if (spec.reward) add(D, 'finds', { id: 'hmc_f_' + spec.id, at: spec.rewardAt, item: spec.reward[0], n: spec.reward[1] || 1, ...(spec.hide ? { hide: spec.hide } : {}) });
  S.locks.push(L);
  return L;
}
async function useLock(api, L) {
  if (L.done()) return true;
  if (live.act) await live.act('lock', L.id);
  return L.done();
}

// ---------- Cut and plain gates ----------
/** A thicket that Cut clears. spec: { id, at, yaw, hw, approach, grove: [x, z, r], reward }. */
export function thicket(D, area, spec) {
  const S = siteOf(area), c = { hw: 2.4, ...spec, area };
  if (spec.grove) {
    add(D, 'ground', { path: spec.approach, w: spec.lane ?? 2 }, { disc: spec.grove });
    if (spec.title) add(D, 'places', { id: 'hmc_' + spec.id, at: spec.grove.slice(0, 2), r: spec.grove[2], name: spec.title, sub: spec.sub || '', kind: spec.hidden ? 'hidden' : undefined });
  }
  add(D, 'blocks', { id: 'hmc_' + spec.id, kind: 'cut', at: spec.at, yaw: spec.yaw || 0, r: 1.8, box: [c.hw + 0.6, 0.6], label: 'Cut thicket', text: spec.text || 'A tangle of thorny brambles chokes the way. Cut would clear it.', model: (A, b) => live.model?.('thicket', A, b) || null, use: (api, b) => live.act?.('cut', spec.id, b) });
  if (spec.reward) add(D, 'finds', { id: 'hmc_f_' + spec.id, at: spec.rewardAt || spec.grove.slice(0, 2), item: spec.reward[0], n: spec.reward[1] || 1, ...(spec.hide ? { hide: spec.hide } : {}) });
  S.keep.push([...spec.at, 3]);
  if (spec.grove) S.keep.push([...spec.grove.slice(0, 2), 3]);
  S.cuts.push(c);
  return c;
}

/** A gate that unlatches only from its far side. `far(x, z)` says which side that is. */
export function oneWay(D, area, spec) {
  const S = siteOf(area), g = { ...spec, area, flag: flagOf(spec.id) };
  add(D, 'blocks', { id: 'hmc_' + spec.id, kind: 'gate', style: spec.style || 'wood', at: spec.at, yaw: spec.yaw || 0, r: 2.2, box: [spec.hw, 0.6], until: g.flag, bump: true, label: 'Inspect gate',
    use: async (api) => {
      const p = api.G.player;
      if (!g.far(p.x, p.z)) { await api.say('', g.text); return false; }
      await api.say('', g.open);
      api.sfx('door'); api.setFlag(g.flag);
      return true;
    } });
  S.gates.push(g);
  return g;
}

// ---------- finishing ----------
/** Applies terrain shaping, clearance and hooks gathered for each area. */
export function finish(DEFS) {
  for (const S of Object.values(SITES)) {
    const D = DEFS[S.area]; if (!D) continue;
    add(D, 'keep', ...S.keep);
    if (S.carve.length || S.flat.length) {
      const t = (D.terrain = { ...(D.terrain || {}) }), shape = t.shape, paint = t.paint;
      t.shape = (x, z, h, e) => {
        let y = shape ? shape(x, z, h, e) : h;
        for (const f of S.flat) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + f.fade) y = lerp(f.y, y, smooth(f.r, f.r + f.fade, d)); }
        for (const g of S.carve) y = carveAt(g, x, z, y);
        return y;
      };
      t.paint = (x, z, o, e, wd) => {
        paint?.(x, z, o, e, wd);
        for (const f of S.flat) if (Math.hypot(x - f.x, z - f.z) < f.r) { o.rock = 0; o.tall = 0; }
        for (const P of S.puzzles) if (P.near(x, z, 1.2)) { o.grass = 0; o.tall = 0; o.path = 1; }
        for (const g of S.carve) {
          const [u, v] = g.local(x, z), [l, r] = g.carve.len;
          if (v < -l - 6 || v > r + 6 || Math.abs(u) > g.half + 2.5) continue;
          const k = smooth(g.half + 2.5, g.half, Math.abs(u));
          o.rock = Math.max(o.rock, k); o.path *= 1 - k; o.grass *= 1 - k; o.pave = (o.pave || 0) * (1 - k); o.tall *= 1 - k; o.sand *= 1 - k;
          o.rocky = Math.max(o.rocky || 0, k * 0.6);
          o.ao = Math.min(o.ao, lerp(1, 0.45, smooth(g.half, g.half - 5, Math.abs(u))));
        }
      };
    }
    for (const P of S.puzzles) {
      const clear = (list) => list && list.filter(([x, z, r]) => !P.near(x, z, r + 1));
      if (D.grass) D.grass = clear(D.grass);
      for (const zn of D.zones || []) if (zn.grass) zn.grass = clear(zn.grass);
      if (Array.isArray(D.roam)) D.roam = clear(D.roam.map(([x, z, r = 3]) => [x, z, r]));
    }
    const via = D.via, noWild = D.noWild;
    D.via = (w, p) => { const v = via?.(w, p) || null; return live.via?.(S.area, v || w, p) || v; };
    D.noWild = () => !!noWild?.() || !!live.calm?.();
  }
}
