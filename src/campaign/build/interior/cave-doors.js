import * as THREE from 'three';
import { clamp, lerp, smooth, rng } from '../../../core.js';
import { Kit, rgb, mix, mul, FX } from '../../../hd/town/kit.js';
import { Mesh3, n3, f3 } from '../../../hd/cave/geo.js';
import { boulder, crag, crystal } from '../../../hd/cave/forms.js';
import { lamp, WOOD, WOOD_D, IRON } from '../../../hd/cave/props.js';
import { CFX } from '../../../hd/cave/mats.js';
import { stairDir, leadsOut, wallBehind } from './common.js';
import { frame, slab, icicle, iceSpire, seg } from './cave-forms.js';

// Ways in and out of a cave: daylight mouths, tunnels, rock stairs and ladders.

const safe = (fn, d) => { try { return fn(); } catch { return d; } };

/** Decides where each portal's scenery goes and carves the rock for it. */
export function planDoors(F, D, L) {
  const out = [];
  for (const p of Object.values(D.portals || {})) {
    if (!p || p.bare || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    const yaw = p.yaw || 0, dir = safe(() => stairDir(p), 0), day = !!safe(() => leadsOut(p), false);
    const f0 = frame(p.x, 0, p.z, yaw);
    const wetAt = (x, z) => F.hasWater && F.wet.at(x, z) < 0;
    const onWater = wetAt(p.x, p.z);
    const march = (ang, max) => {
      const dx = -Math.sin(ang), dz = -Math.cos(ang);
      for (let t = 0, i = 0; t <= max && i < 80; i++) { const e = F.open.at(p.x + dx * t, p.z + dz * t); if (e > -0.02) return t; t += Math.max(0.15, -e * 0.8); }
      return Infinity;
    };
    const wetWay = F.hasWater && (onWater || wetAt(f0.wx(0, -3), f0.wz(0, -3)));
    let back = wetWay ? march(yaw, 9) : safe(() => wallBehind(D, p, 9), Infinity);
    if (back > 4.5 && Number.isFinite(back)) {
      // further off, only the end of a corridor counts as a wall behind
      const l = march(yaw + Math.PI / 2, 9), r = march(yaw - Math.PI / 2, 9);
      if (!(l < 8 && r < 8) && !(dir === 0 && back < 7.5)) back = Infinity;
      else if (dir !== 0 && !(l < 7 && r < 7)) back = Infinity;
    }
    // how much solid rock stands behind
    let solid = 0;
    if (Number.isFinite(back)) for (let t = back + 0.3; t < back + 8; t += 0.3) { if (F.open.at(f0.wx(0, -t), f0.wz(0, -t)) < 0) break; solid = t - back; }
    const y = onWater ? F.level.at(p.x, p.z) + 0.18 : F.base.at(p.x, p.z);
    const hideable = typeof p.hidden === 'function';
    const style = p.ladder ? 'ladder' : p.stairs === 'ladder' ? 'ladder' : p.steps ? 'stairs' : L.opt('stairs');
    const d = { p, dir, day, y, back, solid, hideable, onWater, style, kind: '' };
    const hw = clamp((p.r || 2.2) * 1.0, 1.5, 2.3);
    d.hw = hw;
    const wall = Number.isFinite(back) && solid > 3.2 && !hideable;
    if (wall) {
      d.kind = dir > 0 ? (style === 'ladder' ? 'wallLadder' : 'up') : dir < 0 ? (style === 'ladder' ? 'pit' : 'down') : 'mouth';
      d.depth = clamp(solid - 1.2, 2.4, d.kind === 'mouth' ? 3.0 : 4.6) + (d.kind === 'down' ? 1.2 : 0);
      // mouth plane sits a little inside the rock
      // descending steps start in front of the wall so they can be seen from above
      const z0 = -(d.kind === 'down' ? Math.max(-0.8, back - 2.2) : back + (d.kind === 'mouth' ? 0.2 : 0.1));
      d.f = frame(f0.wx(0, z0), y, f0.wz(0, z0), yaw); d.front = -z0;
    } else {
      d.kind = dir > 0 ? (style === 'stairs' ? 'freeUp' : 'ladder') : dir < 0 ? (style === 'stairs' && !hideable ? 'freeDown' : 'pit') : 'arch';
      const near = Number.isFinite(back);
      const z0 = d.kind === 'pit' ? -0.5 : d.kind === 'freeDown' ? 0.6 : near ? -Math.max(0, back - (d.kind === 'arch' ? 2.2 : 1.5)) : -0.6;
      d.f = frame(f0.wx(0, z0), y, f0.wz(0, z0), yaw); d.front = -z0; d.depth = d.kind === 'arch' ? 2.0 : 3.6;
      d.near = near;
    }
    if (d.kind === 'pit') { d.f = frame(f0.wx(0, -0.4), y, f0.wz(0, -0.4), yaw); d.front = 0.4; }
    if (onWater && d.kind !== 'mouth' && d.kind !== 'arch') d.kind = wall ? 'mouth' : 'arch';
    carveFor(F, d);
    out.push(d);
  }
  return out;
}

const RISE = 0.5; // slope of the stairs
const DOWN_AT = 0.72; // share of a descending flight left open to view

function carveFor(F, d) {
  const { f, hw, depth } = d, H = F.mode === 'low' ? 12 : F.L.height;
  const cx = f.wx(0, -depth / 2), cz = f.wz(0, -depth / 2), R = depth / 2 + hw + 6;
  const box = (a, b, w, len) => { const qx = Math.abs(a) - w, qz = Math.max(b - 3, -len - b); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0); };
  if (d.kind === 'mouth' || d.kind === 'up' || d.kind === 'down' || d.kind === 'wallLadder') {
    const lift = d.kind === 'up' ? RISE : d.kind === 'down' ? -RISE * 1.15 : 0;
    d.lift = lift;
    const need = Math.max(Math.min(H, 5), 4.8) + Math.max(0, lift * depth) + (d.kind === 'wallLadder' ? 1.5 : 0);
    // rock closes over the end of a descending flight
    const len = lift < 0 ? depth * DOWN_AT + 0.6 : depth + 0.4;
    F.carve(cx, cz, R, (x, z, c) => {
      const [a, b] = f.local(x, z);
      const q = box(a, b, hw + 0.1, len);
      if (q > 5) return null;
      const floor = lift ? lift * clamp(-b, 0, depth + 1) - 0.3 * smooth(0.5, -0.3, b) : 0;
      const k = 1 - smooth(0, 1.0, q);
      // a mass of rock around and behind the passage
      const m = (1 - smooth(2, 5, q)) * smooth(2.5, 0, b + (lift < 0 ? 2.5 : 0));
      return [k, floor, q, Math.max(c, lerp(c, need, m)), smooth(1, 3.5, q) * 0.7 + 0.3 * smooth(0, 1, q)];
    });
  } else if (d.kind === 'pit' && !d.hideable) {
    F.carve(f.x, f.z, 3, (x, z) => { const r = Math.hypot(x - f.x, z - f.z); return r < 2 ? [1 - smooth(1.25, 1.8, r), -3.4] : null; });
  } else if (d.kind === 'freeDown') {
    F.carve(cx, cz, R, (x, z) => { const [a, b] = f.local(x, z); const q = Math.max(Math.abs(a) - hw * 0.8, Math.max(b, -depth - b)); return q < 0.6 ? [1 - smooth(-0.2, 0.5, q), -RISE * 1.3 * clamp(-b, 0, depth) - 0.3] : null; });
  }
}

// ---------- pieces ----------

/** Point on an arch outline: u 0..1 from the left foot over the crown to the right foot. */
function archAt(u, w, h) {
  const spring = Math.max(0.2, h - w), sl = spring + 0.4, arc = Math.PI * w, tot = sl * 2 + arc;
  let d = u * tot;
  if (d < sl) return [-w, d - 0.4];
  d -= sl;
  if (d < arc) { const a = Math.PI - d / w; return [Math.cos(a) * w, spring + Math.sin(a) * w]; }
  return [w, spring - (d - arc)];
}

/** Arched passage running back from z=0 to z=-len. */
function tunnel(M, f, hw, h, len, lift, col, inner, o = {}) {
  const nu = seg(14, 10), nv = seg(7, 5), c = rgb(col), sd = f.x * 0.7 + f.z;
  const prof = (u, grow, t) => archAt(u, hw * (1 - 0.1 * t) + grow, h * (1 - 0.08 * t) + grow);
  const shell = (grow, inward) => {
    const v0 = M.n, i0 = M.ni;
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, b = -t * len + (inward ? 0 : 0.25);
      for (let i = 0; i <= nu; i++) {
        const u = i / nu; let [a, y] = prof(u, grow, t);
        const nz = f3(a * 0.7 + sd, y * 0.7, b * 0.6) - 0.5;
        const k = inward ? 0.5 : 1.3;
        a += Math.sign(a) * nz * k * Math.min(1, Math.abs(a)); y += nz * k * smooth(0.5, 2, y);
        const p = f.at(a, y + lift * t * len, b);
        const shade = inward ? lerp(0.75, inner, smooth(0, 0.8, t)) : lerp(0.7, 1.08, smooth(0, h, y));
        M.v(p[0], p[1], p[2], 0, 1, 0, c, shade, 0.4, 0, 0, 0);
      }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = v0 + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
      if (inward) { M.tri(a, d, b); M.tri(b, d, e); } else { M.tri(a, b, d); M.tri(b, e, d); }
    }
    M.smooth(v0, i0);
    return v0;
  };
  const vi = shell(0, true);
  const vo = shell(o.thick ?? 0.9, false);
  // lip joining both
  const v0 = M.n, i0 = M.ni;
  for (let r = 0; r < 3; r++) for (let i = 0; i <= nu; i++) {
    const A = (vi + i) * 3, B = (vo + i) * 3, t = r / 2, bulge = r === 1 ? 0.35 : 0, fw = f.dir(0, 0, bulge);
    M.v(lerp(M.P[A], M.P[B], t) + fw[0], lerp(M.P[A + 1], M.P[B + 1], t), lerp(M.P[A + 2], M.P[B + 2], t) + fw[2], 0, 1, 0, c, lerp(0.8, 1.05, t), 0.5, 0, 0, 0);
  }
  for (let r = 0; r < 2; r++) for (let i = 0; i < nu; i++) { const a = v0 + r * (nu + 1) + i; M.tri(a, a + 1, a + nu + 1); M.tri(a + 1, a + nu + 2, a + nu + 1); }
  M.smooth(v0, i0);
  if (o.cap) { // close the back of a free-standing mound
    const last = vo + nv * (nu + 1), ctr = f.at(0, h * 0.3, -len - 1.0), ci = M.v(ctr[0], ctr[1], ctr[2], -f.s, 0.3, -f.c, c, 0.8, 0.4);
    const ids = []; for (let i = 0; i <= nu; i++) { const A = (last + i) * 3; ids.push(M.v(M.P[A], M.P[A + 1], M.P[A + 2], -f.s, 0.3, -f.c, c, 0.85, 0.4)); }
    for (let i = 0; i < nu; i++) M.otri(ids[i], ids[i + 1], ci);
  }
}

/** Glowing end of a passage: a curved backdrop that sweeps down onto the floor, so it reads from above. */
function endWall(G, f, hw, h, b, y0, lean, kind, col, seed, reach = 1.6) {
  const c = rgb(col), nu = 12, nv = 8, nrm = f.dir(0, 0, 1), v0 = G.n, sweep = Math.min(reach, kind === 1 || kind === 2 ? 1.6 : 1.0, Math.max(0.3, -b - 0.2));
  h = Math.max(h, hw);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = (i / nu) * 2 - 1, v = j / nv;
    // v 0 on the floor in front, 1 at the top of the backdrop
    const bend = smooth(0, 0.45, v), y = Math.max(0.04, (v - 0.12) / 0.88) * h;
    const z = b + sweep * (1 - bend) - lean * v - (1 - u * u) * 0.3 * (lean > 0.6 ? 1 : 0.3);
    const spring = Math.max(0.2, h - hw), wk = y > spring ? Math.sqrt(Math.max(0.02, 1 - ((y - spring) / hw) ** 2)) : 1;
    const p = f.at(u * hw * wk, y0 + (v < 0.12 ? 0 : y) + 0.04, z);
    G.v(p[0], p[1], p[2], nrm[0], 0, nrm[2], c, 1, u * wk, v * 2.3 - 1.3, kind, seed);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v0 + j * (nu + 1) + i; G.quad(a, a + 1, a + nu + 2, a + nu + 1); }
}

function disc(G, x, y, z, r, kind, col, seed, rz = r, f) {
  const c = rgb(col), n = 18, v0 = G.n;
  G.v(x, y, z, 0, 1, 0, c, 1, 0, 0, kind, seed);
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 6.2832, u = Math.cos(a), v = Math.sin(a);
    const p = f ? f.at(u * r, 0, v * rz) : [x + u * r, y, z + v * rz];
    G.v(p[0], y, p[2], 0, 1, 0, c, 1, u, v, kind, seed);
    if (i) G.tri(v0, v0 + i, v0 + i + 1);
  }
}

function spill(S, F, f, hw, b0, len, col, k, seed) {
  const c = rgb(col), v0 = S.n, n = 6;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= 4; i++) {
    const u = i / 2 - 1, t = j / n, p = f.at(u * hw * (1 + t * 0.9), 0, b0 + t * len);
    const y = Math.max(F.height(p[0], p[2]), F.hasWater && F.wet.at(p[0], p[2]) < 0 ? F.level.at(p[0], p[2]) : -1e9);
    S.v(p[0], Math.min(y, f.y + 0.6) + 0.05, p[2], 0, 1, 0, c, k, u, t, 0, seed);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { const a = v0 + j * 5 + i; S.quad(a, a + 1, a + 6, a + 5); }
}

function ladder(K, f, a, b, y0, y1, lean = 0, w = 0.42) {
  K.push(f.x, f.y, f.z, f.yaw);
  const zAt = (y) => b - lean * ((y - y0) / (y1 - y0));
  for (const s of [-1, 1]) { K.mat(K.vary(WOOD_D, 0.08), 'wood'); K.beam([a + s * w, y0, zAt(y0)], [a + s * w, y1, zAt(y1)], 0.13, 0.15, { b: 0.02 }); }
  for (let y = y0 + 0.35; y < y1 - 0.15; y += 0.42) { K.mat(K.vary(0xc09060, 0.1), 'wood'); K.rod([a - w, y, zAt(y)], [a + w, y, zAt(y)], 0.05, 0.05, 6); }
  K.mat(0xd8b888, 'rope'); for (const s of [-1, 1]) for (const y of [y0 + 0.35, y1 - 0.5]) K.cyl(a + s * w, y - 0.08, zAt(y), 0.11, 0.11, 0.16, 8);
  K.pop();
}

function steps(M, R, f, hw, len, lift, col, L, n) {
  n ||= Math.max(4, Math.round(len / 0.62));
  const run = len / n;
  for (let i = 0; i < n; i++) {
    const b = -(i + 0.5) * run, top = lift > 0 ? (i + 1) * run * lift : -(i + 0.4) * run * -lift;
    const c = mul(col, (i % 2 ? 1.08 : 0.94) * (0.96 + R() * 0.08) * (lift < 0 ? lerp(1.15, 0.5, i / n) * (i % 2 ? 1.1 : 0.85) : 1));
    slab(M, R, f, (R() - 0.5) * 0.08, b - 0.1, hw * (0.98 + R() * 0.06), run * 0.5 + 0.14, top, top - 1.2, c, { wob: 0.06, bev: 0.07, n: 14, d2: L.ice ? -0.2 : 0 });
  }
}

function jambs(B, R, f, hw, h, L, col, o = {}) {
  const M = B.rock;
  for (const s of [-1, 1]) {
    const p = f.at(s * (hw + 0.55), -0.4, -0.1);
    if (L.ice) { iceSpire(M, R, p[0], p[1] + 0.3, p[2], h * 0.9, 0.6, col, [f.c * s * 0.08, -f.s * s * 0.08]); }
    else crag(M, R, p[0], p[1], p[2], 0.75, h * (0.75 + R() * 0.3), 0.8, mul(col, 0.95 + R() * 0.1), { taper: 0.75, lean: [-f.c * s * 0.08, f.s * s * 0.08], form: 0.5 });
    const q = f.at(s * (hw + 0.9), 0.1, 0.6);
    if (!o.tight) boulder(M, R, q[0], q[1], q[2], 0.7, 0.55, 0.6, col);
  }
  if (L.ice) for (let i = 0; i < 9; i++) {
    const u = (i / 8) * 2 - 1, a = u * hw * 0.85, y = h - (1 - Math.sqrt(Math.max(0, 1 - u * u * 0.75))) * hw * 0.85;
    const p = f.at(a, y + 0.05, 0.35); icicle(M, p[0], p[1], p[2], 0.3 + R() * 0.6 * (1 - Math.abs(u) * 0.5), 0.07 + R() * 0.05, col);
  }
}

function timber(B, f, hw, h, lit) {
  const K = B.kit; K.push(f.x, f.y, f.z, f.yaw);
  const w = hw - 0.05, top = h - 0.55;
  for (const s of [-1, 1]) {
    K.mat(K.vary(WOOD_D, 0.1), 'wood'); K.beam([s * (w + 0.1), -0.2, 0.3], [s * (w - 0.1), top, 0.3], 0.32, 0.32, { b: 0.04 });
    K.mat(K.vary(WOOD, 0.1), 'wood'); K.beam([s * (w - 0.1), top - 1.0, 0.3], [s * (w - 0.9), top, 0.3], 0.18, 0.18);
    K.mat(IRON, 'plain', FX.gloss); K.box(s * (w - 0.08), top - 0.3, 0.3, 0.38, 0.1, 0.38, { b: 0.01 });
  }
  K.mat(K.vary(WOOD, 0.1), 'wood'); K.box(0, top + 0.12, 0.3, w * 2 + 1.0, 0.36, 0.38, { b: 0.04 });
  if (lit) { K.mat(IRON, 'plain', FX.gloss); K.rod([w * 0.45, top, 0.55], [w * 0.45, top - 0.3, 0.55], 0.015, 0.015, 4); lamp({ ...B.lights, K }, w * 0.45, top - 0.62, 0.55, 1.05, { power: 1.8, reach: 8 }); }
  K.pop();
}

function lantern(B, f, a, b) {
  const K = B.kit; K.push(f.x, f.y, f.z, f.yaw);
  K.mat(WOOD_D, 'wood'); K.box(a, 1.1, b, 0.18, 2.6, 0.18, { ao: 0.3 });
  const s = a > 0 ? -1 : 1;
  K.mat(WOOD, 'wood'); K.box(a + s * 0.3, 2.3, b, 0.8, 0.13, 0.13);
  lamp({ ...B.lights, K }, a + s * 0.58, 1.85, b, 1.0, { power: 1.8, reach: 8 });
  K.pop();
}

function beacon(B, R, f, a, b, col, L) {
  // a light marker beside a passage: lantern in worked caves, crystals elsewhere
  if (L.timber && !L.ice) return lantern(B, f, a, b);
  const p = f.at(a, 0, b);
  for (let i = 0; i < 5; i++) {
    const an = i * 1.3 + R(), d = i ? 0.25 : 0, len = i ? 0.5 + R() * 0.5 : 1.3;
    crystal(B.gems, R, new THREE.Vector3(p[0] + Math.cos(an) * d, p[1] - 0.1, p[2] + Math.sin(an) * d), new THREE.Vector3(Math.cos(an) * (i ? 0.5 : 0.1), 1, Math.sin(an) * (i ? 0.5 : 0.1)), len, len * 0.18, col);
  }
  B.lights.lightAt(p[0], p[1] + 1.2, p[2], col, 1.5, 7); B.lights.halo(p[0], p[1] + 0.8, p[2], 1.6, col, 0.2);
}

/** Builds the scenery of one planned portal into batch B. */
export function buildDoor(B, F, L, d, seed) {
  const R = rng(seed), { f, hw, depth } = d, col = L.rock, stepCol = L.ice ? L.rock2 : mix(L.rock, L.path, 0.45);
  const glowCol = d.day ? L.day : L.tunnel, kind = d.day ? (L.ice ? 2 : 1) : 0, sd = R() * 10, li = B.lights;
  const H = Math.max(3.6, hw * 1.75);
  const light = (a, y, b, c, pw, r) => { const q = f.at(a, y, b); li.lightAt(q[0], q[1], q[2], c, pw, r); };
  const halo = (a, y, b, r, c, k) => { const q = f.at(a, y, b); li.halo(q[0], q[1], q[2], r, c, k); };
  const mark = L.ice ? 0x70d0ff : L.gemK ? L.gems[0] : L.tunnel;
  d.block = { a: 0, b: 0.2, y: 0, w: hw, h: H, flat: false };

  const mouthFx = (b, y0, len) => {
    if (d.day) {
      light(0, y0 + 2, b + 1.5, glowCol, y0 < 0 ? 1.4 : 2.4, 11); light(0, 1.8, 2.5, glowCol, y0 < 0 ? 0.6 : 1.2, 9);
      halo(0, y0 + 1.6, b + 1, 3.6, glowCol, 0.3);
      const s = f.at(0, 0, 0);
      spill(B.spill, F, f, hw * 1.1, y0 ? 0 : b, 7 + Math.max(0, d.front) + (y0 ? 0 : -b), glowCol, y0 < 0 ? 0.15 : 0.4, sd);
      if (y0 >= 0) li.beam({ a: f.at(0, y0 + 2.6, b + 0.5), b: [s[0] + f.s * 6, s[1] + 0.2, s[2] + f.c * 6], r0: hw * 0.8, r1: hw * 1.5, col: glowCol, k: 0.07, fade: 0.8 });
      for (let i = 0; i < 14; i++) { const q = f.at((R() - 0.5) * hw * 2, 0.5 + R() * 2.5, b + R() * (len + 4)); li.mote(q[0], q[1], q[2], glowCol, { rise: 0.8, drift: 0.4, k: 2.2 }); }
    } else {
      light(0, y0 + 1.5, b + 1, glowCol, 0.9, 6); halo(0, y0 + 1.2, b + 0.8, 2.4, glowCol, 0.12);
      if (y0 >= 0) spill(B.spill, F, f, hw, -0.5, 4 + d.front, glowCol, 0.1, sd);
    }
  };

  switch (d.kind) {
    case 'mouth': {
      tunnel(B.rock, f, hw, H, depth, 0, col, d.day ? 1.25 : 0.3);
      endWall(B.glow, f, hw * 1.15, H * 1.1, -depth + 1.5, 0, 1.3, kind, glowCol, sd);
      jambs(B, R, f, hw, H, L, col);
      const t = f.at(0, H + 0.7, -depth * 0.6); boulder(B.rock, R, t[0], t[1], t[2], hw + 1.2, 1.0, depth * 0.6, col, { rot: f.yaw, form: 0.5 });
      if (L.timber && !L.ice) timber(B, f, hw, H, !d.day);
      else if (!d.day) beacon(B, R, f, hw + 1.3, 1.0, mark, L);
      mouthFx(-depth + 1, 0, depth);
      break;
    }
    case 'up': case 'down': {
      const lift = d.lift, y1 = lift * depth;
      steps(B.rock, R, f, hw + 0.15, lift < 0 ? depth * DOWN_AT + 0.6 : depth, lift, stepCol, L);
      const at = lift < 0 ? DOWN_AT : 0.45, g = frame(f.wx(0, -depth * at), f.y + y1 * at, f.wz(0, -depth * at), f.yaw);
      if (lift < 0) {
        const hh = -y1 * at + 1.3;
        tunnel(B.rock, g, hw, hh, 1.6, 0, col, 0.25, { thick: 0.8 });
        endWall(B.glow, g, hw * 1.05, hh, -0.45, 0, 0.1, d.day ? kind : 0, glowCol, sd, 0.3);
        const t = g.at(0, hh + 0.5, -1.6); boulder(B.rock, R, t[0], t[1], t[2], hw + 1.4, 1.2, 1.8, col, { rot: f.yaw, form: 0.5 });
      } else {
        tunnel(B.rock, g, hw, H, depth * (1 - at) + 0.3, lift, col, d.day ? 1.1 : 0.25);
        endWall(B.glow, f, hw * 1.15, H * 1.1, -depth + 1.0, y1 - 0.1, 0.9, kind, glowCol, sd, 0.5);
        const t = f.at(0, y1 + H + 0.6, -depth - 0.3); boulder(B.rock, R, t[0], t[1], t[2], hw + 1.3, 1.1, 1.6, col, { rot: f.yaw, form: 0.5 });
      }
      for (const s of [-1, 1]) {
        if (lift < 0) {
          // kerb and retaining wall along the sunken flight
          for (let i = 0; i < 5; i++) { const b = -(i + 0.5) * (depth * at) / 5; slab(B.rock, R, f, s * (hw + 0.45), b, 0.5, (depth * at) / 10 + 0.08, 0.25 + R() * 0.12 + i * 0.1, lift * -b - 1, mul(col, 0.9 + R() * 0.15), { n: 10, wob: 0.1, round: 0.45 }); }
          const q = f.at(s * (hw + 0.8), -0.5, -depth * at);
          crag(B.rock, R, q[0], q[1], q[2], 0.8, 2.6 + R() * 0.8, 0.9, col, { taper: 0.8, form: 0.5, lean: [0, 0] });
          continue;
        }
        for (let i = 0; i < 3; i++) {
          const b = -0.4 - i * depth * 0.3, q = f.at(s * (hw + 0.6), lift * -b - 0.8, b);
          crag(B.rock, R, q[0], q[1], q[2], 0.7, 1.8 + i * 0.9 + R() * 0.5, 0.9, mul(col, 0.92 + R() * 0.14), { taper: 0.8, form: 0.5, lean: [0, 0] });
        }
      }
      if (L.ice) for (let i = 0; i < 7; i++) { const u = i / 3 - 1, q = g.at(u * hw * 0.8, (lift < 0 ? -y1 * at + 1.3 : H) - u * u * 0.8, 0.35); icicle(B.rock, q[0], q[1], q[2], 0.3 + R() * 0.5, 0.08, col); }
      beacon(B, R, f, -(hw + (lift < 0 ? 1.5 : 1.2)), lift < 0 ? -0.6 : 0.9, mark, L);
      if (lift < 0) mouthFx(-depth * at, y1 * at, depth * at); else mouthFx(-depth + 1, y1, depth);
      if (lift < 0) light(0, 0.5, -2, glowCol, 0.9, 6);
      break;
    }
    case 'wallLadder': {
      tunnel(B.rock, f, hw, H + 1.5, depth, 0, col, 0.5);
      ladder(B.kit, f, 0, -depth + 0.9, 0, H + 1.6, 0.5);
      const q = f.at(0, H + 0.6, -depth + 0.8); disc(B.glow, q[0], q[1], q[2], hw * 0.8, 4, d.day ? glowCol : L.shaft, sd);
      jambs(B, R, f, hw, H, L, col);
      light(0, 3, -1, d.day ? glowCol : L.shaft, 1.8, 8); halo(0, H, -depth + 0.8, 2.5, L.shaft, 0.25);
      break;
    }
    case 'arch': {
      const w = Math.min(hw * 0.8, 1.6), h = 3.0;
      tunnel(B.rock, f, w, h, depth, 0, col, d.day ? 1.1 : 0.3, { cap: true, thick: 0.8 });
      endWall(B.glow, f, w * 0.95, h * 0.95, -depth + 0.75, 0.06, 0.5, kind, glowCol, sd);
      slab(B.rock, R, f, 0, -depth * 0.4, w + 0.4, depth * 0.6 + 0.3, 0.06, -0.3, stepCol, { round: 0.5 });
      const bk = f.at(0, 1.0, -depth - 0.6); boulder(B.rock, R, bk[0], bk[1], bk[2], w + 1.3, 2.6, 1.5, col, { rot: f.yaw, form: 0.5 });
      const tp = f.at(0.2, h + 0.5, -depth * 0.6); boulder(B.rock, R, tp[0], tp[1], tp[2], w + 0.5, 0.8, depth * 0.6, mul(col, 1.05), { rot: f.yaw, form: 0.5 });
      for (const s of [-1, 1]) {
        const q = f.at(s * (w + 0.6), -0.3, -0.4);
        if (L.ice) iceSpire(B.rock, R, q[0], q[1], q[2], 3.4, 0.7, col);
        else crag(B.rock, R, q[0], q[1], q[2], 0.75, 2.8 + R() * 0.8, 0.9, col, { taper: 0.7, form: 0.5, lean: [0, 0] });
        const r2 = f.at(s * (w + 0.8), 0.6, -depth); boulder(B.rock, R, r2[0], r2[1], r2[2], 1.0, 1.6, 1.2, col, { rot: f.yaw });
      }
      if (L.timber && !L.ice) timber(B, f, w, h, !d.day); else if (!d.day) beacon(B, R, f, w + 1.6, 0.5, mark, L);
      mouthFx(-depth + 0.8, 0, depth);
      d.block.w = w; d.block.h = h;
      break;
    }
    case 'ladder': case 'freeUp': {
      const lc = d.day ? glowCol : L.shaft;
      if (d.kind === 'freeUp') {
        steps(B.rock, R, f, hw * 0.8, depth, 0.75, stepCol, L);
        for (const s of [-1, 1]) { const q = f.at(s * (hw * 0.8 + 0.4), -0.3, -depth * 0.7); crag(B.rock, R, q[0], q[1], q[2], 0.6, 3, 1.2, col, { rot: f.yaw, lean: [0, 0] }); }
        d.block.w = hw * 0.8;
      } else {
        // the ladder climbs a stack of rock to a ledge bathed in light
        const top = 4.2;
        slab(B.rock, R, f, 0, -1.9, 1.5, 1.25, top - 0.6, -0.4, col, { n: 12, round: 0.55, wob: 0.1, bev: 0.15 });
        for (const s of [-1, 1]) { const q = f.at(s * 1.5, -0.3, -2.1); crag(B.rock, R, q[0], q[1], q[2], 0.8, 2 + R() * 1.5, 1.0, mul(col, 0.95), { taper: 0.75, lean: [0, 0], form: 0.5 }); }
        const bq = f.at(0, -0.3, -3.0); crag(B.rock, R, bq[0], bq[1], bq[2], 1.5, top + 1.6, 0.9, mul(col, 0.92), { rot: f.yaw, taper: 0.7, lean: [0, 0], form: 0.5 });
        ladder(B.kit, f, 0, -0.15, -0.1, top + 0.3, 0.45);
        slab(B.rock, R, f, 0, 0.2, 1.0, 0.7, 0.06, -0.3, stepCol, { round: 0.7, wob: 0.12 });
        d.block.w = 0.9; d.block.h = 2.4; d.block.b = 0;
      }
      const q = f.at(0, 0, d.kind === 'freeUp' ? -depth : -1.6), y0 = d.kind === 'freeUp' ? 2.4 : 3.6;
      li.beam({ a: [q[0], q[1] + 11, q[2]], b: [q[0], q[1] + y0 - 0.2, q[2]], r0: 0.9, r1: 1.5, col: lc, k: 0.16, fade: 0.15 });
      li.lightAt(q[0], q[1] + y0 + 1.5, q[2], lc, 1.8, 8); light(0, 2, 1.5, lc, 1.0, 7); li.halo(q[0], q[1] + y0 + 0.8, q[2], 2.2, lc, 0.2);
      for (let i = 0; i < 16; i++) li.mote(q[0] + (R() - 0.5) * 2, q[1] + y0 + 0.3 + R() * 4, q[2] + (R() - 0.5) * 2, lc, { rise: 1.2, drift: 0.3, k: 2.5 });
      break;
    }
    case 'pit': {
      const r = 1.35, deep = d.hideable ? 0 : 3;
      if (deep) {
        // lining of the shaft
        const n = 18, v0 = B.rock.n, i0 = B.rock.ni, rows = [[r + 0.75, -0.05, 0.9], [r + 0.3, 0.22, 1.1], [r, 0.12, 1.0], [r - 0.08, -0.8, 0.55], [r - 0.15, -deep, 0.12]];
        for (const [rr, y, k] of rows) for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.2832, w = 1 + (n3(Math.cos(a) * 1.5 + sd, y, Math.sin(a) * 1.5) - 0.5) * 0.18;
          B.rock.v(f.x + Math.cos(a) * rr * w, f.y + y, f.z + Math.sin(a) * rr * w, 0, 1, 0, stepCol, k, 0.6, 0, L.ice ? -0.3 : 0, 0);
        }
        for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = v0 + j * n + i, b = v0 + j * n + ((i + 1) % n); B.rock.tri(a, a + n, b); B.rock.tri(b, a + n, b + n); }
        B.rock.smooth(v0, i0);
        disc(B.glow, f.x, f.y - deep + 0.4, f.z, r + 0.3, d.day ? 4 : 3, glowCol, sd);
        ladder(B.kit, f, 0, -r + 0.35, -deep, 1.3, 0.15);
      } else {
        disc(B.glow, f.x, f.y + 0.04, f.z, r, d.day ? 4 : 3, glowCol, sd);
        ladder(B.kit, f, 0, -r + 0.35, 0, 1.3, 0.1);
      }
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * 6.2832 + R() * 0.2, s = 0.25 + R() * 0.2;
        boulder(B.rock, R, f.x + Math.cos(a) * (r + 0.4), f.y + 0.12, f.z + Math.sin(a) * (r + 0.4), s * 1.3, s * 0.8, s, mul(col, 0.9 + R() * 0.2), { rot: -a });
      }
      beacon(B, R, f, r + 1.0, -0.6, mark, L);
      li.lightAt(f.x, f.y + 0.5, f.z, glowCol, 1.0, 5); li.halo(f.x, f.y + 0.2, f.z, 2, glowCol, 0.12);
      d.block = { a: 0, b: 0, y: 0.2, w: r, h: 0, flat: true };
      break;
    }
    case 'freeDown': {
      const w = hw * 0.8, lift = -RISE * 1.3;
      steps(B.rock, R, f, w + 0.1, depth, lift, stepCol, L);
      const g = frame(f.wx(0, -depth + 0.6), f.y, f.wz(0, -depth + 0.6), f.yaw);
      disc(B.glow, g.x, f.y + lift * depth + 0.5, g.z, w, d.day ? 4 : 3, glowCol, sd, 0.9, g);
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) slab(B.rock, R, f, s * (w + 0.35), -0.5 - i * (depth / 4), 0.3, depth / 8, 0.35 + i * 0.08, lift * depth - 0.5, mul(col, 0.9 + R() * 0.15), { n: 10 });
      slab(B.rock, R, f, 0, -depth - 0.3, w + 0.65, 0.35, 0.7, lift * depth - 0.5, col, { n: 12 });
      beacon(B, R, f, w + 1.1, -0.3, mark, L);
      light(0, 0.5, -depth * 0.6, glowCol, 1.0, 5);
      d.block = { a: 0, b: 0.1, y: 0, w, h: 1.6, flat: false };
      break;
    }
  }
}

/** What bars a locked portal. */
export function buildLock(B, L, d, seed) {
  const R = rng(seed + 7), { f } = d, k = d.block, K = B.kit, col = mul(L.rock, 0.95);
  if (k.flat) {
    K.push(f.x, f.y, f.z, f.yaw);
    for (let i = -3; i <= 3; i++) { K.mat(K.vary(WOOD, 0.12), 'wood'); K.rbox(i * 0.42, 0.32 + (i % 2) * 0.03, (R() - 0.5) * 0.2, 0.38, 0.1, 3.3 - Math.abs(i) * 0.25, 0, (R() - 0.5) * 0.08, 0); }
    for (const s of [-1, 1]) { K.mat(WOOD_D, 'wood'); K.rbox(0, 0.42, s * 0.8, 3.2, 0.1, 0.3, 0, s * 0.2, 0); }
    K.mat(0xff5040, 'plain', CFX.soft); K.cyl(0, 0.45, 0, 0.22, 0.22, 0.08, 10);
    K.pop();
    return;
  }
  if (d.kind !== 'ladder' && d.kind !== 'freeDown' && d.kind !== 'freeUp') {
    // rockfall
    const n = 9;
    for (let i = 0; i < n; i++) {
      const row = i < 4 ? 0 : i < 7 ? 1 : 2, idx = row === 0 ? i / 3 : row === 1 ? (i - 4) / 2 : (i - 7), span = k.w * (1 - row * 0.3);
      const s = (row === 0 ? 0.85 : 0.75) * (0.85 + R() * 0.3), q = f.at(lerp(-span, span, idx) * 0.85, 0.4 + row * 0.95, k.b - 0.3 + (R() - 0.5) * 0.4);
      if (L.ice && row === 2) iceSpire(B.rock, R, q[0], q[1] - 1.5, q[2], 3, 0.8, col);
      else boulder(B.rock, R, q[0], q[1], q[2], s * 1.15, s, s * 0.9, mul(col, 0.85 + R() * 0.25));
    }
  }
  // crossed planks with a warning lamp
  K.push(f.x, f.y, f.z, f.yaw);
  const w = Math.min(k.w, 1.8), z = k.b + 0.75;
  for (const s of [-1, 1]) { K.mat(WOOD_D, 'wood'); K.box(s * w, 0.8, z, 0.2, 1.8, 0.2); }
  K.mat(K.vary(0xc89868, 0.08), 'wood'); K.beam([-w - 0.2, 0.4, z + 0.14], [w + 0.2, 1.4, z + 0.14], 0.08, 0.3);
  K.mat(K.vary(0xc89868, 0.08), 'wood'); K.beam([-w - 0.2, 1.4, z + 0.22], [w + 0.2, 0.4, z + 0.22], 0.08, 0.3);
  K.mat(0xd84838, 'wood'); K.box(0, 0.9, z + 0.3, 0.7, 0.5, 0.06);
  K.mat(0xfff0d8, 'plain'); K.box(0, 0.9, z + 0.34, 0.45, 0.1, 0.02, { b: 0 });
  K.phase = R(); K.mat(0xff6030, 'plain', CFX.blink); K.ball(w, 1.85, z, 0.14, 0.16, 0.14, 8, 6); K.phase = 0;
  K.pop();
}

export function doorBatch(C, live = true) {
  const lights = live
    ? { lightAt: (...a) => C.lightAt(...a), halo: (...a) => C.halo(...a), mote: (...a) => C.mote(...a), beam: (b) => C.beamL.push(b), refl: C.refl }
    : { lightAt() {}, halo() {}, mote() {}, beam() {}, refl: [] };
  return live ? { rock: C.forms, kit: C.K, gems: C.gems, glow: C.glow, spill: C.spill, lights } : { rock: new Mesh3(2048), kit: new Kit(5), gems: new Mesh3(256), glow: new Mesh3(64), spill: new Mesh3(64), lights };
}
