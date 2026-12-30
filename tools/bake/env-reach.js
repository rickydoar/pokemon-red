// Checks that every door, cave entrance, NPC, sign, pickup and story trigger can be walked to.
import { buildOverworld, groundSign, BUILDINGS, CAVES, ZONES } from '/src/world.js';
import { buildInterior } from '/src/interiors.js';
import { preloadWorld } from '/src/hd/world/geo.js';
import { NPCS } from '/src/story.js';
import { findPath } from '/src/nav.js';
import * as THREE from 'three';
import { ctx, installFog } from '/src/hd/shared.js';
import { setRenderer } from '/src/env.js';
import { G } from '/src/state.js';
import { TRAILS, WORLD_BOX, alongTrail } from '/src/explore/trails.js';
import { CAVE_BOX } from '/src/hd/cave/path.js';

const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function freeSpot(area, x, z, r = 0.6) {
  const ok = (a, b) => area.inside(a, b) && !area.blocked(a, b, r);
  if (ok(x, z)) return { x, z };
  for (let q = 0.5; q < 14; q += 0.5) for (let i = 0; i < 16; i++) { const a = x + Math.cos(i * 0.3927) * q, b = z + Math.sin(i * 0.3927) * q; if (ok(a, b)) return { x: a, z: b }; }
  return { x, z };
}
// Walk the path the way the autopilot does.
function walk(A, from, path, goal, r) {
  const p = { x: from.x, z: from.z }, pth = [...path, goal]; let still = 0;
  for (let k = 0; k < 20000; k++) {
    if (d(p, goal) < r) return { ok: true, p };
    while (pth.length > 1 && d(p, pth[0]) < 0.8) pth.shift();
    const n = pth[0], l = d(p, n) || 1, s = Math.min(0.3, l), ox = p.x, oz = p.z;
    A.move(p, ((n.x - p.x) / l) * s, ((n.z - p.z) / l) * s, 0.4);
    const m = Math.hypot(p.x - ox, p.z - oz);
    if (m < 0.03) { if (++still > 30) return { ok: false, p }; } else still = 0;
  }
  return { ok: false, p };
}
// Fine flood fill of physically walkable ground.
function flood(A, from, [x0, z0, x1, z1], s) {
  const W = Math.ceil((x1 - x0) / s), H = Math.ceil((z1 - z0) / s), g = new Uint8Array(W * H), q = [];
  const X = (i) => x0 + (i + 0.5) * s, Z = (j) => z0 + (j + 0.5) * s;
  const c0 = Math.floor((from.z - z0) / s) * W + Math.floor((from.x - x0) / s); g[c0] = 1; q.push(c0);
  while (q.length) { const c = q.pop(), i = c % W; for (const e of [i > 0 ? c - 1 : -1, i < W - 1 ? c + 1 : -1, c - W, c + W]) { if (e < 0 || e >= g.length || g[e]) continue; const x = X(e % W), z = Z((e / W) | 0); if (A.inside(x, z) && !A.blocked(x, z, 0.4)) { g[e] = 1; q.push(e); } else g[e] = 2; } }
  return (t, r) => { let best = 1e9; for (let j = Math.max(0, Math.floor((t.z - r - z0) / s)); j <= Math.min(H - 1, Math.floor((t.z + r - z0) / s)); j++) for (let i = Math.max(0, Math.floor((t.x - r - x0) / s)); i <= Math.min(W - 1, Math.floor((t.x + r - x0) / s)); i++) if (g[j * W + i] === 1) best = Math.min(best, Math.hypot(X(i) - t.x, Z(j) - t.z)); return best; };
}

async function check() {
  const renderer = new THREE.WebGLRenderer(); installFog(); ctx.renderer = renderer; setRenderer(renderer);
  await preloadWorld();
  const out = { fails: [], notes: [], count: 0, routes: 0, rescued: 0 };
  const W = buildOverworld();
  for (const n of NPCS) if (n.prop === 'sign') groundSign(W, n.x, n.z, n.yaw, n.text);
  let t = performance.now(); findPath(W, { x: 0, z: 150 }, { x: 150, z: -200 }); out.grid = performance.now() - t; t = performance.now(); findPath(W, { x: 0, z: 150 }, { x: 150, z: -200 }); out.search = performance.now() - t;
  const areas = { world: W };
  for (const b of BUILDINGS) if (b.to) areas[b.to] = buildInterior(b.to);
  areas.cave = buildInterior('cave');
  const T = {
    world: [['trig:oak', 0, 129], ['trig:dex', 0, -23], ['trig:brock', 37, -191.5], ['trig:misty', 292, -249], ...[0, 1, 2, 3, 4].map((i) => ['trig:nb' + i, 292, -254 - i * 9]), ['trig:nbr', 300, -306]],
    cave: [['trig:c2', 10, -9], ['trig:c3', 10, -25], ['trig:c4', -3, -34], ['trig:fossil', -4, -44]],
    lab: [['trig:rival1', 0, 3], ['goal:partner', 4, -1.5], ['goal:leave', -2, -1.5]],
  };
  for (const [id, A] of Object.entries(areas)) {
    if (id !== 'world' && !A.cave && !(Number.isFinite(A.hd) && Number.isFinite(A.hw))) out.fails.push(`${id} has no numeric hd`);
    if (id !== 'world' && !A.upgraded) out.notes.push(`${id} uses its legacy build`);
    const targets = [];
    const add = (name, x, z, r, kind) => targets.push({ name, x, z, r, kind });
    for (const n of NPCS) if (n.area === id) {
      let p = { x: n.x, z: n.z };
      if (n.prop === 'item') p = freeSpot(A, n.x, n.z, 0.8); else if (!n.prop && id === 'world') p = freeSpot(A, n.x, n.z);
      if (d(p, n) > 0.01) out.notes.push(`${id}/${n.id} moved ${d(p, n).toFixed(1)}m to ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
      if (!n.prop && id !== 'world' && A.blocked(n.x, n.z, 0.2) && !['nurse', 'clerk'].includes(n.id)) out.notes.push(`${id}/${n.id} stands inside a collider`);
      add(n.id, p.x, p.z, n.r - 0.2, n.prop || 'npc');
    }
    for (const [n, x, z] of T[id] || []) add(n, x, z, n.startsWith('goal') ? 1.8 : 1.5, 'trigger');
    let starts;
    if (id === 'world') {
      for (const b of BUILDINGS) add('door:' + (b.id || `${b.x},${b.z}`), b.door.x, b.door.z, b.to ? 1.0 : 2.4, 'door');
      for (const t of TRAILS) { const S = alongTrail(t, 12), e = t.pts[t.pts.length - 1]; for (const p of [...S, { x: e[0], z: e[1] }]) add('trail:' + t.id, p.x, p.z, 2, 'trail'); }
      for (const k in CAVES) add('cave:' + k, CAVES[k].door.x, CAVES[k].door.z, 1.9, 'cave');
      const h = BUILDINGS[0], e = CAVES.east;
      starts = [{ x: h.door.x + h.fx * 1.2, z: h.door.z + h.fz * 1.2 }, { x: e.door.x + Math.sin(e.ry) * 2, z: e.door.z + Math.cos(e.ry) * 2 }];
      const w = CAVES.west; if (!A.inside(w.door.x + Math.sin(w.ry) * 2, w.door.z + Math.cos(w.ry) * 2) || A.blocked(w.door.x + Math.sin(w.ry) * 2, w.door.z + Math.cos(w.ry) * 2, 0.4)) out.fails.push('world exit spawn of the west cave blocked');
      for (const b of BUILDINGS) if (b.to) { const x = b.door.x + b.fx * 1.2, z = b.door.z + b.fz * 1.2; if (!A.inside(x, z) || A.blocked(x, z, 0.4)) out.fails.push(`world exit spawn of ${b.id} blocked`); }
    } else if (A.cave) { starts = [A.ends.west.spawn]; for (const k in A.ends) add('end:' + k, A.ends[k].x, A.ends[k].z, 2.9, 'exit'); }
    else { starts = [A.spawn]; add('exit', A.exit.x, A.exit.z, 0.75, 'exit'); }
    for (const s of starts) if (!A.inside(s.x, s.z) || A.blocked(s.x, s.z, 0.4)) out.fails.push(`${id} spawn blocked`);
    const box = id === 'world' ? WORLD_BOX : A.cave ? CAVE_BOX : [-A.hw, -A.hd, A.hw, A.hd];
    const F = starts.map((s) => flood(A, s, box, id === 'world' ? 0.5 : 0.1));
    if (id === 'world') {
      if (F[0](starts[1], 2) < 2) out.fails.push('the two sides of Mt. Moon are joined on foot');
      // story gates must not be bypassable
      const shut = (closed) => Object.create(A, { inside: { value: (x, z) => A.inside(x, z) && !closed(x, z) } });
      const gates = [['brock', 0, (x, z) => x > 36 && z < -150 && x < 170, (x, z) => x > 120 && z > -150], ['misty', 1, (x, z) => z < -248 && x > 270, (x, z) => z < -290], ['nbr', 1, (x, z) => (z < -305 ? x > 200 : z < -285 && x > 200 && x < 284), (x, z) => x < 280 && z < -290]];
      for (const [g, si, closed, beyond] of gates) {
        const H = flood(shut(closed), starts[si], box, 0.5);
        const leak = TRAILS.flatMap((t) => alongTrail(t, 4).map((p) => ({ ...p, id: t.id }))).find((p) => beyond(p.x, p.z) && H(p, 2) < 2);
        if (leak) out.fails.push(`story gate ${g} can be bypassed on trail ${leak.id}`);
      }
    }
    for (const t of targets) {
      out.count++;
      const si = id === 'world' && t.x > 183 ? 1 : 0, s = starts[si];
      const phys = F[si](t, t.r + 1);
      const path = findPath(A, s, t);
      const end = path[path.length - 1] || s;
      const w = walk(A, s, path, t, t.r);
      const msg = `${id}/${t.name} (${t.x.toFixed(1)},${t.z.toFixed(1)}) r=${t.r.toFixed(1)} phys=${phys.toFixed(2)} navEnd=${d(end, t).toFixed(1)}`;
      if (phys > t.r) out.fails.push('UNREACHABLE ' + msg);
      else if (!path.length && d(s, t) > 3) out.fails.push('NOPATH ' + msg);
      else if (!w.ok) out.fails.push(`STUCK ${msg} at ${w.p.x.toFixed(1)},${w.p.z.toFixed(1)}`);
    }
    // extra routes between arbitrary points, to catch obstacles the grid misses
    let seed = 7; const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
    const pick = (si) => { for (let i = 0; i < 5000; i++) { const x = box[0] + rnd() * (box[2] - box[0]), z = box[1] + rnd() * (box[3] - box[1]); if (F[si]({ x, z }, 0.3) < 0.4 && A.inside(x, z) && !A.blocked(x, z, 0.8) && A.inside(x + 0.6, z) && A.inside(x - 0.6, z) && A.inside(x, z + 0.6) && A.inside(x, z - 0.6)) return { x, z }; } };
    const N = id === 'world' ? 400 : A.cave ? 80 : 15;
    for (let i = 0; i < N; i++) {
      const si = i % starts.length, a = pick(si); let b = pick(si);
      if (id === 'world' && i % 4) for (let k = 0; k < 50 && d(a, b) > 80; k++) b = pick(si);
      const path = findPath(A, a, b), w = walk(A, a, path, b, 1.2); out.routes++;
      if (!w.ok) out.fails.push(`ROUTE ${id} ${a.x.toFixed(1)},${a.z.toFixed(1)} -> ${b.x.toFixed(1)},${b.z.toFixed(1)} stuck at ${w.p.x.toFixed(1)},${w.p.z.toFixed(1)}`);
    }
    // a saved position inside a collider must come free
    for (const c of A.cols.filter((_, i) => i % Math.max(1, Math.floor(A.cols.length / 40)) === 0)) {
      if (!A.inside(c.x, c.z)) continue;
      const P = (G.player = { x: c.x, z: c.z }); A.move(P, 0, 0, 0.4); out.rescued++;
      if (!A.inside(P.x, P.z) || A.blocked(P.x, P.z, 0.3)) out.fails.push(`RESCUE ${id} ${c.x.toFixed(1)},${c.z.toFixed(1)} stays stuck`);
    }
    G.player = null;

  }
  return out;
}
check().then((o) => (window.captured = o), (e) => (window.failed = String(e.stack || e)));
