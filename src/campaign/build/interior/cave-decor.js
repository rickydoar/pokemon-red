import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core.js';
import { mix, mul } from '../../../hd/town/kit.js';
import { n3, f3 } from '../../../hd/cave/geo.js';
import { stalagmite, stalactite, boulder, crag, buttress, column, glowgrass } from '../../../hd/cave/forms.js';
import { lampPost } from '../../../hd/cave/props.js';
import { menhir } from '../../../hd/cave/relics.js';
import { CFX } from '../../../hd/cave/mats.js';
import { MAX_SHAFTS } from '../../../hd/cave/light.js';
import * as fx from '../../../hd/cave/fx.js';
import { mound, icicle, iceSpire, spike, floe, root, chips, pillar, cornice } from './cave-forms.js';
import { hexOf } from './cave-style.js';

// Dresses a cave: formations along the walls, lights, shafts and small life.

/** Occupancy of our own, separate from the chapter's. */
export function claims() {
  const cells = new Map(), S = 8, key = (i, j) => i * 8192 + j;
  const span = (x, z, r, fn) => { for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) if (fn(key(i, j))) return true; return false; };
  return {
    add(x, z, r) { if (!(r >= 0) || !Number.isFinite(x + z)) return; r = Math.min(r, 60); span(x, z, r, (k) => { let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push([x, z, r]); }); },
    free(x, z, r = 0) { return !span(x, z, r, (k) => cells.get(k)?.some(([a, b, q]) => (a - x) ** 2 + (b - z) ** 2 < (q + r) ** 2)); },
  };
}

const shuffle = (a, R) => { for (let i = a.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function dress(C, F, L, env) {
  const R = C.R, r = (a, b) => a + (b - a) * R(), { free, own, q } = env;
  const dens = L.decor, low = F.mode === 'low', rock = L.rock;
  const y0 = (x, z) => F.height(x, z), edge = (x, z) => F.open.at(x, z), wet = (x, z) => (F.hasWater ? F.wet.at(x, z) : 99);
  const ok = (x, z, rad) => free(x, z, rad) && own.free(x, z, rad);
  const claim = (x, z, rad) => own.add(x, z, rad);
  // a thing of radius rad may reach 0.4 m into the walkable floor
  const fits = (x, z, rad) => edge(x, z) - rad > -0.4;
  const southK = (x, z) => (F.south ? F.south.at(x, z) : 0);
  const gemAt = (x, z) => { const g = L.gems; const i = Math.floor(clamp((f3(x * 0.035 + F.ox, 2.2, z * 0.035) - 0.3) / 0.4, 0, 0.999) * g.length); return g[i]; };
  const pick = (a) => a[(R() * a.length) | 0];

  const rim = shuffle(F.rim(1.2, 0), R);
  const perim = rim.length * 1.2;
  const [bx0, bz0, bx1, bz1] = F.inner;
  let area = 0; { const a = F.open.a; for (let k = 0; k < a.length; k += 3) if (a[k] < 0) area++; area *= 3 * F.s * F.s; }
  // big caves thin out so the triangle budget holds
  const cap = clamp(Math.sqrt(500 / Math.max(perim, 1)), 0.45, 1);
  const budget = (per, k = 1, max = 400) => Math.min(max, Math.round(perim * per * k * dens * cap * lerp(0.6, 1.1, clamp((q - 0.4) / 1, 0, 1))));
  const veins = (env.veins = []);

  // spot on the apron in front of the wall foot, pushed back until it fits
  const apron = (p, rad, inset = 0.3, sink = 1.2) => {
    for (let t = -inset; t < 2.5; t += 0.25) {
      const x = p.x + p.nx * t, z = p.z + p.nz * t;
      if (fits(x, z, rad)) return F.rel.at(x, z) < sink ? [x, z] : null;
    }
    return null;
  };
  const foot = (x, z) => Math.min(y0(x, z), F.base.at(x, z) + 0.3);
  // spot just in front of the real rock face, never deeper than allowed into the floor
  const atFace = (p, rad, out = 0.3) => {
    const f = F.face(p.x, p.z, p.nx, p.nz, 0.8); if (f === null) return null;
    let t = f - out; const e = edge(p.x + p.nx * t, p.z + p.nz * t);
    if (e - rad < -0.4) t += rad - 0.4 - e;
    if (t > f + rad * 0.8) return null;
    return [p.x + p.nx * t, p.z + p.nz * t];
  };

  // ---------- chambers: the roomiest spots ----------
  const halls = [];
  {
    const cand = [], st = 2;
    for (let x = bx0; x <= bx1; x += st) for (let z = bz0; z <= bz1; z += st) { const e = -edge(x, z); if (e > 3) cand.push([x, z, e]); }
    cand.sort((a, b) => b[2] - a[2]);
    for (const c of cand) { if (halls.length > 24) break; if (halls.every((h) => Math.hypot(h[0] - c[0], h[1] - c[1]) > Math.max(14, h[2] + c[2]))) halls.push(c); }
  }

  // ---------- light shafts ----------
  const sdir = new THREE.Vector3(0.22, 1, -0.28).normalize();
  const shaft = (x, z, rad, col = L.shaft, o = {}) => {
    if (C.bake.shafts.length >= MAX_SHAFTS) return;
    const y = wet(x, z) < 0 ? F.level.at(x, z) : F.base.at(x, z);
    const len = low ? Math.max(6, (F.ceil(x, z) - y) / sdir.y + 0.5) : 13;
    C.bake.shaft(x, y, z, rad, sdir, hexOf(col), o.power ?? (L.ice ? 0.6 : 1.2), !low && !L.shaftList && L.soft > 0.7);
    const top = [x + sdir.x * len, y + sdir.y * len, z + sdir.z * len];
    C.beamL.push({ a: top, b: [x, y - 0.3, z], r0: rad * 0.65, r1: rad * 1.05, col, k: o.k ?? (low ? 0.18 : L.ice ? 0.08 : 0.11), fade: 0.12, soft: !low });
    C.lightAt(x, y + 1.2, z, col, 0.6, rad * 3.4);
    C.refl.push({ x: top[0], y: top[1], z: top[2], col, size: 2, k: 1.2 });
    for (let i = 0, n = fx.count(24 + rad * 10); i < n; i++) {
      const t = r(0.03, 0.7), a = r(0, 6.28), d = Math.sqrt(R()) * rad * 0.9;
      C.mote(x + sdir.x * len * t + Math.cos(a) * d, y + sdir.y * len * t, z + sdir.z * len * t + Math.sin(a) * d, 0xf0f4ff, { rise: L.ice ? -1.5 : 1.2, drift: 0.5, k: 2.6, s: r(0.03, 0.06) });
    }
    C.mist(x, y + 0.6, z, rad * 1.6, col, 0.08);
  };
  if (L.shaftList) for (const s of L.shaftList) { const [x, z, rad, col] = Array.isArray(s) ? s : [s.x ?? s.at?.[0], s.z ?? s.at?.[1], s.r, s.col ?? s.color]; if (Number.isFinite(x + z)) shaft(x, z, rad || 2.2, col ?? L.shaft, Array.isArray(s) ? {} : s); }
  for (const s of env.shafts) shaft(...s);

  // ---------- pillars left standing in the floor ----------
  for (const p of F.pillars) {
    const y = F.base.at(p.x, p.z), h = low ? F.ceil(p.x, p.z) - y : clamp(2.6 + p.r * 1.1, 3, F.H0 * 1.05) * (southK(p.x, p.z) > 0.5 ? 0.5 : 1);
    if (!env.bare(p.x, p.z, p.r)) continue;
    if (low && !L.ice) column(C.forms, p.x, p.z, h, p.r * 0.75, rock, { y });
    else pillar(C.forms, R, p.x, y, p.z, Math.max(0.6, p.r), h, rock, L.ice);
    claim(p.x, p.z, p.r + 0.5);
  }

  // ---------- hero formations ----------
  const hero = (x, z, size, col, dir) => {
    let y = Math.min(y0(x, z), F.base.at(x, z) + 0.6) + 0.1;
    if (wet(x, z) < 1) {
      y = F.level.at(x, z) + 0.5;
      boulder(C.forms, R, x, y - 0.9, z, size * 0.55, 1.4, size * 0.5, rock, { vein: L.ice ? 0 : 1, caus: 0.5 });
    }
    veins.push([x, z, size * 2.2]); claim(x, z, size * 0.6);
    const alt = L.gems[(L.gems.indexOf(col) + 1) % L.gems.length];
    return C.gemsAt(x, y, z, size, col, dir, { n: 10, alt, power: (1.6 + size * 0.2) * (L.ice ? 0.6 : L.gemK > 1.2 ? 0.8 : 1), reach: 7 + size * 1.6, glow: L.ice ? 0.1 : 0.16 });
  };

  if (dens > 0) {
    const nHero = L.gemK > 0 ? Math.round(clamp((perim / 70) * L.gemK * Math.min(dens, 1.5), L.gemK >= 0.4 ? 1 : 0, 30)) : 0;
    const heroes = [];
    // prefer walls of the larger halls
    const scored = rim.map((p) => [Math.min(8, F.wide.at(p.x - p.nx * 3, p.z - p.nz * 3)) + Math.min(4, F.thick.at(p.x + p.nx * 2, p.z + p.nz * 2)) * 0.5 + R() * 5 - southK(p.x, p.z) * 20, p]).sort((a, b) => b[0] - a[0]);
    for (const [, p] of scored) {
      if (heroes.length >= nHero) break;
      if (heroes.some(([a, b]) => Math.hypot(a - p.x, b - p.z) < 16 / Math.sqrt(Math.max(0.6, L.gemK)))) continue;
      const room = F.thick.at(p.x + p.nx * 2, p.z + p.nz * 2), hall = F.wide.at(p.x - p.nx * 3, p.z - p.nz * 3);
      const size = clamp(r(2.6, 3.8) * L.gemSize * lerp(0.7, 1.1, smooth(2, 9, hall)) * (low ? 1.5 : 1), 1.6, low ? 8 : 5.2);
      if (room < 1.0) continue;
      // rooted in the foot of the wall, leaning out over the apron
      const spot = atFace(p, size * 0.28, size * 0.15); if (!spot) continue;
      const [x, z] = spot;
      if (F.surf && F.surf.at(x, z) < size * 0.4) continue;
      if (!ok(x, z, size * 0.5)) continue;
      hero(x, z, size, gemAt(x, z), [-p.nx * 0.5, 1, -p.nz * 0.5]); heroes.push(spot);
      if (L.shards > 0 && R() < L.shards) C.shards(x + p.nx, y0(x, z) + size + 1.2, z + p.nz, size * 0.5, 4, size * 0.22, gemAt(x, z));
    }
    // islands of crystal in water nobody can surf
    if (F.hasWater && L.gemK > 0.3) {
      let n = 0;
      for (let i = 0; i < 400 && n < Math.min(3, 1 + L.gemK * 1.5); i++) {
        const x = r(bx0 - 10, bx1 + 10), z = r(bz0 - 10, bz1 + 10);
        if (wet(x, z) > -3.5 || (F.surf && F.surf.at(x, z) < 3) || !ok(x, z, 4)) continue;
        hero(x, z, r(2.4, 3.4) * L.gemSize, gemAt(x, z), [r(-0.2, 0.2), 1, r(-0.2, 0.2)]); claim(x, z, 8); n++;
      }
    }
  }

  if (!L.shaftList && L.shaftK > 0 && L.autoLight) {
    const n = Math.min(MAX_SHAFTS - C.bake.shafts.length, Math.round(clamp((area / 700) * L.shaftK, L.shaftK > 0.3 ? 1 : 0, 5)));
    let m = 0;
    for (const [x, z, e] of halls) {
      if (m >= n) break;
      const px = x + r(-0.3, 0.3) * e, pz = z + r(-0.3, 0.3) * e;
      if (env.noShaft(px, pz)) continue;
      shaft(px, pz, clamp(e * 0.35, 1.5, 3)); m++;
    }
  }

  if (dens > 0) scatter();
  water();
  ambient();

  function scatter() {
    // ---------- buttresses and crags that break up the walls ----------
    let n = 0, max = budget(0.09, L.crags, 90);
    for (const p of rim) {
      if (n >= max) break;
      const T = F.thick.at(p.x + p.nx * 1.5, p.z + p.nz * 1.5);
      if (T < 1.6 || southK(p.x, p.z) > 0.3) continue;
      const rad = clamp(r(0.9, 1.6) * (L.crags > 1.2 ? 1.15 : 1), 0.6, T * 0.7);
      const fa = F.face(p.x, p.z, p.nx, p.nz, 1.2); if (fa === null) continue;
      // stand proud of the face; half-buried pillars only leave slivers
      let t = fa + rad * 0.15; const e = edge(p.x + p.nx * t, p.z + p.nz * t);
      if (e - rad * 1.05 < -0.4) t += rad * 1.05 - 0.4 - e;
      if (t > fa + rad * 0.45) continue;
      const x = p.x + p.nx * t, z = p.z + p.nz * t;
      if (!ok(x, z, rad)) continue;
      const base = F.base.at(x, z), wallH = F.rel.at(x + p.nx * 2.4, z + p.nz * 2.4);
      if (wallH < 1.5) continue;
      const h = wallH * r(0.7, 1.1) * (low ? 0.8 : 1), w = wet(x, z) < 2;
      const yb = w ? Math.min(base, F.level.at(x, z)) - 1 : base;
      const c = mix(rock, L.rock2, R());
      if (L.ice) {
        for (let i = 0; i < 2; i++) {
          const s = (i - 0.5) * rad * 1.3, hh = h * (i === 1 ? 1.1 : r(0.5, 0.8));
          crag(C.forms, R, x - p.nz * s + p.nx * (i === 1 ? 0.4 : 0), yb - 0.5, z + p.nx * s + p.nz * (i === 1 ? 0.4 : 0), rad * (i === 1 ? 1 : 0.75), hh + (base - yb), rad * 0.85, c, { sides: 6, taper: r(0.55, 0.8), tilt: 0.5, lean: [p.nx * 0.08, p.nz * 0.08], form: 0.5 });
        }
      } else if (L.crags > 1.2 && R() < 0.5) {
        spike(C.forms, R, x, yb, z, h + (base - yb), rad * 1.1, c, { lean: [p.nx * 0.08, p.nz * 0.08] });
        const sx = x - p.nz * rad * 1.2, sz = z + p.nx * rad * 1.2;
        if (fits(sx, sz, rad * 0.8)) spike(C.forms, R, sx, yb, sz, h * 0.55 + (base - yb), rad * 0.8, c, { lean: [p.nx * 0.06, p.nz * 0.06] });
      } else buttress(C.forms, R, x, yb, z, h + (base - yb), rad, c, { dx: p.nx, dz: p.nz, n: R() < 0.5 ? 2 : 3, caus: w ? 0.5 : 0 });
      claim(x, z, rad * 1.8); n++;
    }

    // ---------- thin ridges between corridors ----------
    n = 0; max = budget(0.12, 1, 80);
    for (const p of rim) {
      if (n >= max) break;
      const e = edge(p.x, p.z);
      let t = 0, best = e, bx = p.x, bz = p.z;
      for (t = 0.2; t < 3; t += 0.2) { const x = p.x + p.nx * t, z = p.z + p.nz * t, d = edge(x, z); if (d > best) { best = d; bx = x; bz = z; } else if (d < best - 0.1) break; }
      if (best > 1.3 || best < 0.05 || t >= 3 || !ok(bx, bz, 0.6) || southK(bx, bz) > 0.5) continue;
      const rad = clamp(best + 0.25, 0.4, 1.2), h = clamp(F.rel.at(bx, bz), 1.6, 3.5) * r(0.8, 1.25);
      crag(C.forms, R, bx, F.base.at(bx, bz) - 0.3, bz, rad * 1.5, h, rad, mix(rock, L.rock2, R()), { rot: Math.atan2(-p.nx, -p.nz) + 0, taper: 0.7, lean: [0, 0], tilt: 0.3, form: 0.5 });
      claim(bx, bz, rad * 1.3); n++;
    }

    // ---------- things along the foot of the wall ----------
    const lim = { g: budget(0.06, L.gemK, 110), s: budget(0.05, L.spikes, 70), c: budget(0.03, L.capK, 40), b: budget(0.07, L.rubble, 100), l: budget(0.012, L.lamps, 14), m: budget(0.03, L.mounds, 30), u: budget(0.012, L.runes, 10), d: budget(0.05, L.ice ? (L.opt('drifts') ?? 1) : 0, 60) };
    const lamps = [];
    for (const p of rim) {
      const roll = R(), sk = southK(p.x, p.z), hk = sk > 0.4 ? 0.4 : 1;
      if (wet(p.x, p.z) < 0.8) continue;
      const T = F.thick.at(p.x + p.nx, p.z + p.nz);
      if (lim.l > 0 && roll < 0.2 && !L.ice) {
        const s = atFace(p, 0.3, 0.5);
        if (s && ok(s[0], s[1], 1) && lamps.every(([a, b]) => Math.hypot(a - s[0], b - s[1]) > 16)) {
          lampPost(C, s[0], s[1], Math.atan2(p.nz, -p.nx) + (R() < 0.5 ? 1.2 : -1.2), y0(s[0], s[1]));
          lamps.push(s); claim(s[0], s[1], 1.2); lim.l--; continue;
        }
      }
      if (lim.u > 0 && roll > 0.9) {
        const s = atFace(p, 0.6, 0.5);
        if (s && ok(s[0], s[1], 2)) { menhir(C, s[0], s[1], Math.atan2(-p.nx, -p.nz), r(2.2, 3.2) * hk, L.glowVein); claim(s[0], s[1], 6); lim.u--; continue; }
      }
      if (lim.g > 0 && roll < 0.3 + Math.max(0, L.gemK - 1) * 0.3) {
        const size = r(1.0, 2.0) * L.gemSize * (hk < 1 ? 0.6 : 1) * (low ? 1.3 : 1), s = atFace(p, size * 0.3, 0.25);
        if (s && free(s[0], s[1], 1) && own.free(s[0], s[1], 2.2)) {
          const col = R() < 0.8 ? gemAt(s[0], s[1]) : pick(L.gems);
          C.gemsAt(s[0], foot(s[0], s[1]) + 0.05, s[1], size, col, [-p.nx * 0.55, 1, -p.nz * 0.55], { n: 6, power: (1.2 + size * 0.3) * (L.ice ? 0.6 : L.gemK > 1.2 ? 0.75 : 1), reach: 5 + size * 2.4 });
          veins.push([s[0], s[1], 3.5]); claim(s[0], s[1], 3); lim.g--; continue;
        }
      }
      if (lim.s > 0 && roll < 0.55) {
        const h = r(1.1, 3.0) * hk * (low ? 1.4 : 1), rad = h * r(0.2, 0.27), s = atFace(p, rad * 1.2, rad * 1.1);
        if (s && ok(s[0], s[1], 1.1)) {
          const [x, z] = s, y = foot(x, z);
          if (L.ice) {
            iceSpire(C.forms, R, x, y, z, h * 1.1, rad * 1.3, mix(rock, L.rock2, R()), [r(-0.1, 0.1), r(-0.1, 0.1)]);
            for (let k = 0; k < 3; k++) { const a = r(0, 6.28), d = rad * 1.6; const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (fits(px, pz, 0.2)) iceSpire(C.decor, R, px, y0(px, pz), pz, h * r(0.3, 0.55), rad * 0.7, rock, [Math.cos(a) * 0.3, Math.sin(a) * 0.3]); }
          } else if (L.crags > 1.2) spike(C.forms, R, x, y, z, h, rad * 1.5, rock);
          else {
            stalagmite(C.forms, x, y, z, h, rad, rock, { top: mix(rock, L.dust, 0.5) });
            for (let k = 0; k < 2; k++) { const a = r(0, 6.28), d = rad * r(1.5, 2.3), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (fits(px, pz, rad * 0.5)) stalagmite(C.decor, px, y0(px, pz), pz, h * r(0.25, 0.5), rad * 0.55, rock, { top: mix(rock, L.dust, 0.5) }); }
          }
          claim(x, z, 1.3); lim.s--; continue;
        }
      }
      if (lim.c > 0 && roll < 0.7 && L.caps.length) {
        const s = atFace(p, 0.4, 0.6);
        if (s && ok(s[0], s[1], 1.5)) {
          const col = L.caps[Math.floor(n3(s[0] * 0.05, 1, s[1] * 0.05) * 7) % L.caps.length];
          C.caps(s[0], s[1], col, 6, L.capK > 1.1 && T > 2 && R() < 0.3 ? r(0.5, 0.65) : r(0.25, 0.42));
          claim(s[0], s[1], 1.8); lim.c--; continue;
        }
      }
      if (lim.m > 0 && roll < 0.8) {
        const rad = r(0.7, 1.2), s = atFace(p, rad * 0.8, rad * 0.6);
        if (s && ok(s[0], s[1], rad)) {
          mound(C.decor, R, s[0], y0(s[0], s[1]), s[1], rad, rad * 0.55, rad * 0.9, mul(L.soil, 0.95), { dip: 0.5, skew: 0, ao: 0.8 });
          for (let k = 0; k < 4; k++) { const a = r(0, 6.28); boulder(C.decor, R, s[0] + Math.cos(a) * rad, y0(s[0], s[1]) + 0.05, s[1] + Math.sin(a) * rad, 0.18, 0.13, 0.16, L.soil2, { planes: 4 }); }
          claim(s[0], s[1], rad * 1.5); lim.m--; continue;
        }
      }
      if (lim.d > 0 && roll < 0.85) {
        const rad = r(1.0, 1.8), f = F.face(p.x, p.z, p.nx, p.nz, 0.5) ?? 0, x = p.x + p.nx * (f + 0.1), z = p.z + p.nz * (f + 0.1);
        if (ok(x, z, rad * 0.6)) {
          mound(C.decor, R, x, F.base.at(x, z) - 0.02, z, rad * 1.7, r(0.45, 0.85), rad * 0.75, L.dust, { rot: Math.atan2(p.nx, p.nz), d2: 1, ao: 0.95, skew: 0 });
          claim(x, z, rad); lim.d--; continue;
        }
      }
      if (lim.b > 0) {
        const s0 = r(0.35, 0.95), s = atFace(p, s0 * 0.9, s0 * 0.5);
        if (s && ok(s[0], s[1], s0)) {
          if (L.ice) { crag(C.decor, R, s[0], y0(s[0], s[1]) - 0.2, s[1], s0, s0 * 1.1, s0 * 0.8, mul(rock, 1.1), { sides: 5, taper: 0.7, tilt: 0.5, form: 1 }); claim(s[0], s[1], s0); lim.b--; continue; }
          boulder(C.decor, R, s[0], y0(s[0], s[1]) + s0 * 0.15, s[1], s0 * 1.2, s0 * 0.8, s0, mul(mix(rock, L.rock2, R()), r(0.9, 1.1)));
          if (R() < 0.5) { const a = r(0, 6.28), px = s[0] + Math.cos(a) * s0 * 1.4, pz = s[1] + Math.sin(a) * s0 * 1.4; boulder(C.decor, R, px, y0(px, pz) + 0.05, pz, s0 * 0.45, s0 * 0.35, s0 * 0.4, rock, { sides: 7, rings: 4 }); }
          claim(s[0], s[1], s0); lim.b--;
        }
      }
    }

    // ---------- icicles fringing the ledges ----------
    if (L.ice) {
      n = 0; max = budget(0.07, 1, 70);
      for (const p of rim) {
        if (n >= max) break;
        const x = p.x + p.nx * 2.5, z = p.z + p.nz * 2.5, top = F.crown.at(x, z);
        if (top < 3 || F.wall.at(x, z) < 1.5 || southK(x, z) > 0.3 || !free(p.x, p.z, 1)) continue;
        const h = Math.min(top, low ? 7 : top) * r(0.62, 0.8), base = F.base.at(p.x, p.z), len = r(1.8, 3.2);
        const face = F.face(p.x, p.z, p.nx, p.nz, h);
        if (face === null) continue;
        // a cornice of packed snow with icicles beneath
        const cx = p.x + p.nx * (face + 0.35), cz = p.z + p.nz * (face + 0.35);
        cornice(C.forms, R, cx, base + h, cz, len, p.nx, p.nz, L.dust);
        const cnt = Math.round(len * 3.5);
        for (let i = 0; i < cnt; i++) {
          const u = (i / (cnt - 1) - 0.5) * len * 0.85, q = 1 - Math.abs(u) / (len * 0.5), o = -0.75 * Math.sqrt(Math.max(0, 1 - (u / (len * 0.5)) ** 2)) + 0.12;
          icicle(C.decor, cx - p.nz * u + p.nx * o, base + h - 0.05, cz + p.nx * u + p.nz * o, r(0.5, 1.6) * (0.4 + q * 0.8), r(0.08, 0.15), rock);
        }
        n++;
      }
    }

    // ---------- roots creeping down the walls ----------
    if (L.roots) {
      n = 0; max = budget(0.03, L.roots, 24);
      for (const p of rim) {
        if (n >= max) break;
        const top = Math.min(F.crown.at(p.x + p.nx * 3.5, p.z + p.nz * 3.5), low ? 6 : 9), base = F.base.at(p.x, p.z);
        if (top < 2.5 || F.wall.at(p.x + p.nx * 3.5, p.z + p.nz * 3.5) < 2 || !free(p.x, p.z, 1.5)) continue;
        let made = 0;
        for (let k = 0; k < 3; k++) {
          const pts = [], end = k ? r(0.6, 1.6) : 0.1, ph = r(0, 6); let s0 = (k - 1) * 0.3;
          for (let i = 0; i <= 8; i++) {
            const h = lerp(top * 0.6, end, i / 8); s0 += (k - 1) * 0.1 + Math.sin(i * 0.9 + ph) * 0.12;
            const ox = p.x - p.nz * s0, oz = p.z + p.nx * s0, f = F.face(ox, oz, p.nx, p.nz, h);
            if (f === null) break;
            pts.push([ox + p.nx * (f + 0.02), base + h, oz + p.nz * (f + 0.02)]);
          }
          if (pts.length < 9 || pts.some((q, i) => i && Math.hypot(q[0] - pts[i - 1][0], q[2] - pts[i - 1][2]) > 0.6)) continue;
          pts.unshift([pts[0][0] + p.nx * 0.8, pts[0][1] + 0.3, pts[0][2] + p.nz * 0.8]);
          root(C.K, R, pts, k ? r(0.07, 0.11) : r(0.13, 0.19)); made++;
        }
        if (made) n++;
      }
    }

    // ---------- crowns of the rock ----------
    n = 0; max = low ? 0 : budget(0.06, 0.6 + L.crags * 0.5, 70);
    for (let i = 0; i < max * 12 && n < max; i++) {
      const p = rim[(R() * rim.length) | 0]; if (!p) break;
      const t = r(2, 6), x = p.x + p.nx * t, z = p.z + p.nz * t;
      if (F.wall.at(x, z) < 1.8 || southK(x, z) > 0.3 || !ok(x, z, 1.5)) continue;
      const y = y0(x, z), s = r(0.8, 1.8);
      if (L.ice) { if (R() < 0.5) iceSpire(C.decor, R, x, y - 0.3, z, s * 1.8, s * 0.6, rock, [r(-0.2, 0.2), r(-0.2, 0.2)]); else mound(C.decor, R, x, y - 0.3, z, s * 1.6, s * 0.6, s * 1.3, L.dust, { d2: 1 }); }
      else if (L.soft > 0.7) boulder(C.decor, R, x, y, z, s * 1.3, s * 0.8, s * 1.1, mix(rock, L.rockTop, 0.5));
      else if (L.gemK > 1 && R() < 0.15 && t < 3.5) C.gemsAt(x, y - 0.2, z, r(1.6, 2.4), gemAt(x, z), [r(-0.3, 0.3), 1, r(-0.3, 0.3)], { n: 6, power: 1.0, base: false });
      else crag(C.decor, R, x, y - 0.8, z, s, s * r(1, 1.8) + 0.8, s * 0.8, mix(rock, L.rockTop, 0.5), { taper: 0.7, tilt: 0.4, form: 0.5 });
      claim(x, z, s * 1.5); n++;
    }

    // ---------- glowing grass ----------
    if (L.grassK > 0) {
      n = 0; max = budget(0.35, L.grassK, 260);
      for (let i = 0; i < max * 8 && n < max; i++) {
        const p = rim[(R() * rim.length) | 0]; if (!p) break;
        const t = r(-1.6, 0.2), x = p.x + p.nx * t + r(-1, 1), z = p.z + p.nz * t + r(-1, 1);
        if (edge(x, z) < -1.0 || F.rel.at(x, z) > 0.6 || wet(x, z) < 0.6 || f3(x * 0.2, 4, z * 0.2) < 0.48 || !free(x, z, 0.2)) continue;
        glowgrass(C.G, x, y0(x, z) - 0.02, z, r(0.3, 0.6), L.gemK > 1 ? mix(L.grass, gemAt(x, z), 0.5) : L.grass, CFX.soft); n++;
      }
    }

    // ---------- pebbles on the floor ----------
    n = 0; max = Math.min(350, Math.round(area * 0.1 * dens * clamp(q, 0.4, 1.2) * (L.ice ? 0.4 : 1)));
    for (let i = 0; i < max * 6 && n < max; i++) {
      const x = r(bx0, bx1), z = r(bz0, bz1), e = edge(x, z);
      if (e > 0 || e < -5 || wet(x, z) < 1.2 || (F.trail && F.trail.at(x, z) < 1.6) || !free(x, z, 0.2)) continue;
      if (R() < smooth(-1, -5, e) * 0.7) continue;
      const s = r(0.06, 0.2), y = y0(x, z);
      if (L.ice) { if (e < -1.2) continue; if (R() < 0.3) chips(C.gems, R, x, y, z, 2, 0.3, pick(L.gems)); else boulder(C.small, R, x, y, z, s * 1.4, s * 0.6, s, L.dust, { planes: 4, vein: 1 }); }
      else boulder(C.small, R, x, y + 0.02, z, s * 1.3, s * 0.7, s, mix(rock, L.dust, 0.5), { planes: 4 });
      n++;
    }

    // ---------- roof dressing ----------
    if (low) {
      n = 0; max = Math.min(260, Math.round(area * 0.08 * dens * clamp(q, 0.4, 1.2)));
      for (let i = 0; i < max * 4 && n < max; i++) {
        const cx = r(bx0, bx1), cz = r(bz0, bz1); if (edge(cx, cz) > -1.5) continue;
        for (let k = 0; k < 5; k++) {
          const x = cx + r(-2, 2), z = cz + r(-2, 2), c = F.ceil(x, z), room = c - F.base.at(x, z) - 5.5;
          if (room < 1) continue;
          const h = Math.min(room, k ? r(0.8, 2.2) : r(2, 3.6));
          if (L.ice) icicle(C.roofM, x, c, z, h, h * 0.12, rock); else stalactite(C.roofM, x, c, z, h, h * r(0.15, 0.22), rock, { top: mix(rock, L.dust, 0.4) });
          n++;
        }
      }
      // columns hug the walls of the widest halls
      n = 0;
      for (const p of rim) {
        if (n > 8) break;
        const s = apron(p, 1.6, 0.5); if (!s || F.wide.at(p.x, p.z) < 7 || !ok(s[0], s[1], 6) || wet(s[0], s[1]) < 1) continue;
        const y = y0(s[0], s[1]); column(C.forms, s[0], s[1], F.ceil(s[0], s[1]) - y, 0.9, rock, { y }); claim(s[0], s[1], 8); n++;
      }
      if (!L.ice && L.gemK > 0.5) for (const [x, z, e] of halls.slice(0, 4)) C.threads(x, F.ceil(x, z), z, Math.min(6, e), 40, 2.5, gemAt(x, z));
    }
  }

  function water() {
    if (!F.hasWater) return;
    const pts = [], shore = [];
    for (let i = 0; i < 3000; i++) {
      const x = r(bx0, bx1), z = r(bz0, bz1), w = wet(x, z);
      if (w < -2) pts.push([x, z, w]); else if (w > -0.1 && w < 0.8 && F.rel.at(x, z) < 0.5) shore.push([x, z]);
    }
    const glows = [];
    for (const [x, z] of pts) {
      if (glows.length > 16) break;
      if (glows.some(([a, b]) => Math.hypot(a - x, b - z) < 11)) continue;
      glows.push([x, z]); const y = F.level.at(x, z);
      if (L.autoLight) C.lightAt(x, y + 1, z, L.water, 0.7, 11);
      if (L.mistK > 0) for (let k = 0; k < 2; k++) C.mist(x + r(-3, 3), y + 0.5, z + r(-3, 3), r(3, 5), L.water, 0.06 * Math.min(1.5, L.mistK));
    }
    if (dens <= 0) return;
    let n = 0;
    for (const [x, z] of shore) {
      if (n > 120 * dens * clamp(q, 0.5, 1)) break;
      if (!free(x, z, 0.3) || (F.surf && F.surf.at(x, z) < 0.5 && R() < 0.93)) continue;
      const s = r(0.15, 0.45); boulder(C.small, R, x, y0(x, z) + 0.03, z, s * 1.3, s * 0.55, s, mix(rock, L.dust, 0.3), { sides: 8, rings: 4 }); n++;
    }
    if (L.ice) {
      n = 0;
      for (const [x, z, w] of pts) {
        if (n > 16 * dens) break;
        const surfable = F.surf && F.surf.at(x, z) < 1;
        if (surfable && (w < -4 || F.walk.at(x, z) < 3)) continue; // keep the lanes and landings open
        const s = surfable ? r(0.6, 1.0) : r(0.8, 1.8);
        if (!ok(x, z, s)) continue;
        floe(C.decor, R, x, F.level.at(x, z), z, s, L.rock2); claim(x, z, s * 3); n++;
      }
    }
    // a waterfall or two where cliffs meet water
    if (L.falls > 0) {
      let m = 0; const used = [];
      for (const p of rim) {
        if (m >= Math.min(3, Math.ceil(L.falls * (1 + pts.length / 600)))) break;
        const fx0 = p.x - p.nx * 2.5, fz0 = p.z - p.nz * 2.5;
        if (wet(fx0, fz0) > -1.5 || wet(p.x - p.nx, p.z - p.nz) > 0 || southK(p.x, p.z) > 0.2 || !free(p.x, p.z, 3)) continue;
        if (used.some(([a, b]) => Math.hypot(a - p.x, b - p.z) < 25)) continue;
        const lv = F.level.at(fx0, fz0), top = Math.min(y0(p.x + p.nx * 2.5, p.z + p.nz * 2.5), lv + (low ? 9 : 7)) - 0.4;
        if (top - lv < 3) continue;
        const w = r(1.8, 2.8), bh = F.base.at(p.x, p.z), fa = F.face(p.x, p.z, p.nx, p.nz, top - bh - 0.5), fb = F.face(p.x, p.z, p.nx, p.nz, 1);
        if (fa === null || fb === null) continue;
        const fo = Math.min(fa, fb) - 0.2, x = p.x + p.nx * fo, z = p.z + p.nz * fo;
        if (L.ice) { // frozen fall
          for (let i = 0; i < 9; i++) { const u = (i / 8 - 0.5) * w; const px = x - p.nz * u, pz = z + p.nx * u; iceSpire(C.forms, R, px - p.nx * 0.6, lv - 0.3, pz - p.nz * 0.6, (top - lv) * r(0.7, 1.05), 0.5, L.rock2, [p.nx * 0.12, p.nz * 0.12]); }
          C.lightAt(fx0, lv + 2, fz0, L.water, 1, 8);
        } else {
          const fall = fx.waterfall(C.U, x, top, z, lv, w, -p.nx, -p.nz, hexOf(mix(L.water, 0xffffff, 0.15)), 1.3);
          C.extra.push(fall); C.fallL.push([fall, x, z]);
          C.lightAt(fx0, lv + 2.5, fz0, L.water, 1.2, 9); C.halo(x - p.nx * 1.5, lv + 0.5, z - p.nz * 1.5, w * 1.3, L.water, 0.22);
          for (let i = 0; i < 3; i++) C.mist(x - p.nx * 1.8 + r(-1, 1), lv + 0.6 + i * 0.3, z - p.nz * 1.8 + r(-1, 1), w + 1, L.water, 0.1);
          for (let i = 0; i < fx.count(14); i++) C.mote(x - p.nx * 1.6 + r(-1, 1) * w * 0.5, lv + r(0.3, 1.4), z - p.nz * 1.6 + r(-1, 1) * w * 0.5, 0xc0e8ff, { rise: 0.8, drift: 0.5 });
        }
        boulder(C.forms, R, x + p.nx * 2.0, top - 0.8, z + p.nz * 2.0, w * 0.8, 1.0, 2.4, rock, { rot: Math.atan2(p.nx, p.nz) });
        for (const s of [-1, 1]) crag(C.forms, R, x - p.nz * s * (w * 0.5 + 0.9) + p.nx * 0.6, lv - 1, z + p.nx * s * (w * 0.5 + 0.9) + p.nz * 0.6, 1.1, top - lv + 1.8, 1.1, rock, { form: 0.5, caus: L.ice ? 0 : 0.6, taper: 0.75 });
        used.push([p.x, p.z]); claim(p.x, p.z, w + 1); m++;
      }
    }
  }

  function ambient() {
    for (const t of L.tints) if (t.glow !== undefined && t.glow !== false) {
      C.lightAt(t.x, F.base.at(t.x, t.z) + 3, t.z, t.glow === true ? t.col : t.glow, 1.1, t.r * 1.4, { through: true });
      for (let i = 0; i < fx.count(t.r * 4); i++) { const a = r(0, 6.28), d = Math.sqrt(R()) * t.r * 0.8; C.mote(t.x + Math.cos(a) * d, F.base.at(t.x, t.z) + r(0.4, 4), t.z + Math.sin(a) * d, t.glow === true ? t.col : t.glow, { rise: 1.5, drift: 0.6 }); }
    }
    // soft bounce keeps every chamber readable
    if (L.autoLight) {
      const st = 13;
      for (let x = bx0; x <= bx1 + st / 2; x += st) for (let z = bz0; z <= bz1 + st / 2; z += st) {
        let best = null;
        for (let i = 0; i < 6; i++) { const px = x + r(-5, 5), pz = z + r(-5, 5), e = edge(px, pz); if (e < 0 && (!best || e < best[2])) best = [px, pz, e]; }
        if (!best) continue;
        const c = L.gemK > 0.5 ? mix(L.bounce, gemAt(best[0], best[1]), 0.3) : L.bounce;
        C.lightAt(best[0], F.base.at(best[0], best[1]) + 4.5, best[1], hexOf(c), L.bounceK, 16, { through: true });
      }
    }
    const nm = Math.min(1000, Math.round(area * 0.2 * L.moteK * clamp(q, 0.4, 1.3)));
    for (let i = 0, n = 0; i < nm * 6 && n < nm; i++) {
      const x = r(bx0, bx1), z = r(bz0, bz1); if (edge(x, z) > -0.5) continue;
      C.mote(x, F.base.at(x, z) + r(0.5, low ? 6 : 4), z, L.gemK > 0.5 && R() < 0.5 ? gemAt(x, z) : L.mote, { rise: 1.3, drift: 1, k: 1.8 }); n++;
    }
    const nMist = Math.min(L.ice ? 90 : 40, Math.round((area / (L.ice ? 60 : 160)) * L.mistK * clamp(q, 0.5, 1.2)));
    for (let i = 0, n = 0; i < nMist * 8 && n < nMist; i++) {
      const x = r(bx0, bx1), z = r(bz0, bz1), e = edge(x, z); if (e > -1.5) continue;
      const y = wet(x, z) < 0 ? F.level.at(x, z) : F.base.at(x, z), rad = clamp(-e + 2, 3, 7);
      C.groundMist.push({ x, y: y + r(0.25, 0.9), z, r: rad, col: L.mist, k: L.ice ? 0.07 : 0.05 });
      if (n % 4 === 0) C.mist(x, y + 0.8, z, rad * 0.8, L.mist, L.ice ? 0.05 : 0.04);
      n++;
    }
  }
}
