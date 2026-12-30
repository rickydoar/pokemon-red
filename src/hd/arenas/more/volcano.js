import * as THREE from 'three';
import { rng, clamp, lerp, smooth, angDiff, fbm } from '../../../core.js';
import { createIndoorLight } from '../../light.js';
import { Kit, K8, Q, seg, count, TAU, HERO, at, at3, place, local, revolve, surf, glow, metal, addMesh, prism, basalt, horn, boulder, crag, cliff, rockTube, crystals, flameBadge, plaque, excitement, curve, circlePts } from './magma/kit.js';
import { makeField, sceneryMat } from './magma/mat.js';
import { lavaLake, Flows, basaltFloor } from './magma/lava.js';
import { makeFlames, makeHalos, makeSparks, makeMist, makeSmoke, makeEmbers, makeSpouts, makeBubbles } from './magma/fx.js';
import { Cloth } from './magma/cloth.js';
import { makeCrowd } from './magma/crowd.js';
import { volcanoDome, cone, brazier, VC } from './magma/forge.js';

// Cinnabar Gym: a basalt platform adrift in the lava lake of an active caldera.
export const meta = { gym: 1, dust: 0x8a7478 };

const FLOOR = 15.3, LY = -0.22, SHORE = 46, GATE = 38;

export function build(A) {
  const S = A.scene, R = rng(7071), rnd = (a, b) => a + R() * (b - a);
  const sunDir = new THREE.Vector3(0.55, 0.75, 0.42).normalize();
  A.light = createIndoorLight(S, {
    sunDir, sunColor: 0xffdcc0, sunPower: 2.5, ambSky: [0.36, 0.33, 0.50], ambGround: [0.60, 0.30, 0.20],
    zenith: 0x24163a, horizon: 0xc8502a, fog: 0x4a2228, fogDensity: 0.0045, background: 0x2a1420,
    far: 70, wind: 0.6, charFill: [0.26, 0.23, 0.25], bloom: 1.15, vignette: 0.12, grade: 0.8,
  });
  S.add(volcanoDome(at3(HERO, 1, 0.12)));

  const near = new Kit(11), mid = new Kit(12), hero = new Kit(13), far = new Kit(14);
  const flows = new Flows(), cloth = new Cloth();
  const flames = [], fires = [], halos = [], smoke = [], spouts = [], seats = [], isles = [], churns = [];
  const fire = (K, x, y, z, s, h = 1.2, o = {}) => {
    const f = brazier(K, x, y, z, s, h, o); flames.push(f);
    fires.push({ x: f.x, y: Math.max(0, f.y), z: f.z, r: 6 * s, i: 0.8 });
    halos.push({ x: f.x, y: f.y + 1.1 * s, z: f.z, r: 3 * s, c: [0.4, 0.14, 0.03], push: 1.2 * s });
    return f;
  };
  const isle = (x, z, r) => isles.push([x, z, r]);
  const churn = (x, z, r, k = 1) => churns.push([x, z, r, k]);
  const fall = (x, top, z, w, dx, dz, reach = 1.6, bottom = LY - 0.1) => {
    flows.fall(x, top, z, bottom, w, dx, dz, reach);
    const fx = x + dx * reach, fz = z + dz * reach;
    churn(fx, fz, w * 1.3 + 3);
    halos.push({ x: fx, y: bottom + 1.2, z: fz, r: w * 1.3 + 2, c: [0.35, 0.11, 0.02], push: 2 });
    fires.push({ x: fx, y: (top + bottom) / 2, z: fz, r: w + 7, i: 0.9 });
    spouts.push({ x: fx, y: bottom, z: fz, h: 1.6 + w * 0.3, spread: w * 0.8 + 1, n: 14, s: 0.12 + w * 0.02, rate: 0.5, always: true });
    smoke.push({ x: fx, y: bottom + 0.5, z: fz, s: w * 0.5 + 1, rise: 8 + w, n: 5, spread: w, a: 0.6 });
  };

  // ---- platform rim: a skirt of short basalt columns
  surf(near, VC.dark, K8.cut);
  near.lathe(0, 0, 0, [[FLOOR + 0.25, -1.5, 0.7], [FLOOR + 0.25, -0.12], [FLOOR + 0.1, -0.005], [FLOOR - 0.05, -0.005]], 96);
  for (let i = 0, n = 92; i < n; i++) {
    const a = (i / n) * TAU, wob = fbm(Math.cos(a) * 3 + 4, Math.sin(a) * 3, 2);
    for (let k = 0; k < 2; k++) {
      if (k && (i % 2 || wob < 0.5)) continue;
      const [x, z] = at(a + k * 0.03, FLOOR + 0.45 + k * 0.85);
      surf(near, near.vary(VC.basalt, 0.12), K8.rock, 0.3);
      prism(near, x, -1.5, z, 0.6, 1.5 - 0.05 - k * 0.08 - R() * 0.06, { rot: a, b: 0.08, k0: 0.8 });
    }
  }

  // ---- the forge shrine
  place(hero, HERO, GATE);
  const K = hero, W = (x, y, z) => local(HERO, GATE, x, y, z);
  const hexSlab = (x, z, r, top, sx = 1, col = VC.dark, kind = K8.cut) => { surf(K, col, kind); K.push(x, 0, z, 0, 0, 0, [sx, 1, 1]); prism(K, 0, -2, 0, r, top + 2, { b: 0.15, k0: 0.75 }); K.pop(); };
  hexSlab(0, -2, 8, 0.7, 1.5); hexSlab(0, -2.5, 7, 1.4, 1.45, VC.basalt);
  { const [x, , z] = W(0, 0, -2); isle(x, z, 7.5); for (const s of [-1, 1]) { const [a, , b] = W(s * 6, 0, -2); isle(a, b, 6.5); } }
  const DY = 1.4;
  // altar with a recessed gate, kept dark behind the foe
  surf(K, VC.dark, K8.brick); K.extrude([[-6, DY], [6, DY], [4.6, DY + 4], [-4.6, DY + 4]], -6, 1.5, { b: 0.2 });
  surf(K, VC.obsidian, K8.glass); K.extrude([[-2.3, DY], [2.3, DY], [2.0, DY + 1.9], [0, DY + 2.9], [-2.0, DY + 1.9]], 1.4, 1.56, { b: 0, back: false });
  glow(K, 0xff5a18, 0.5);
  for (const s of [-1, 1]) { K.beam([s * 2.4, DY, 1.6], [s * 2.1, DY + 1.95, 1.6], 0.13, 0.13, { b: 0 }); K.beam([s * 2.1, DY + 1.95, 1.6], [0, DY + 3.0, 1.6], 0.13, 0.13, { b: 0 }); }
  flameBadge(K, 0, DY + 1.25, 1.6, 0.8, { lit: 0.55 });
  for (const s of [-1, 1]) {
    surf(K, VC.basalt, K8.cut); K.extrude([[s * 3.3, DY], [s * 7, DY], [s * 5.8, DY + 4.4], [s * 3.9, DY + 4.4]], 0.5, 2.5, { b: 0.18 });
    metal(K, VC.bronze); K.box(s * 5.05, DY + 0.45, 2.52, 3.3, 0.28, 0.12, { b: 0.04 }); K.box(s * 4.9, DY + 3.7, 2.52, 2.2, 0.24, 0.12, { b: 0.04 });
    glow(K, 0xff6a20, 0.65); for (let i = 0; i < 3; i++) K.extrude([[s * 5, DY + 1.0 + i * 0.85], [s * 5.3, DY + 1.35 + i * 0.85], [s * 5, DY + 1.7 + i * 0.85], [s * 4.7, DY + 1.35 + i * 0.85]], 2.5, 2.56, { b: 0, back: false });
  }
  surf(K, VC.light, K8.cut); K.box(0, DY + 4.3, -2, 11, 0.6, 8.4, { b: 0.15 });
  const TY = DY + 4.6;
  // plaque set into the lintel
  surf(K, VC.obsidian, K8.plain); K.box(0, DY + 3.85, 2.55, 8.6, 1.55, 0.3, { b: 0.06 });
  metal(K, VC.bronze); K.box(0, DY + 3.85, 2.45, 9, 1.85, 0.3, { b: 0.06 });
  const sign = plaque('CINNABAR GYM', 8.3, { bg: '#1e1418', fg0: '#fff0b0', fg1: '#ff8a30', edge: '#e0883a', gain: 1.1 });
  sign.position.set(...W(0, DY + 3.85, 2.72)); sign.rotation.y = HERO + Math.PI; S.add(sign);
  // cradle and the great badge
  const BY = TY + 4.3;
  surf(K, VC.iron, K8.metal); K.lathe(0, TY, -1, [[2.4, 0], [1.8, 0.4], [3.0, 1.1], [3.1, 1.35], [2.7, 1.35], [2.4, 1.0, 0.6]], seg(18, 12));
  metal(K, VC.gold); K.lathe(0, TY, -1, [[3.0, 1.1], [3.2, 1.2], [3.2, 1.4], [3.0, 1.45]], seg(18, 12));
  surf(K, VC.ember, K8.lava); K.lathe(0, TY, -1, [[2.7, 1.2], [0, 1.4]], 12);
  { const [x, y, z] = W(0, TY + 1.2, -2.4); flames.push({ x, y, z, s: 3.4, tall: 1.15 }); }
  // dark backing disc so the crest reads against the fire
  surf(K, VC.obsidian, K8.glass); K.extrude(circlePts(3.9, 32).map(([x, y]) => [x, y + BY]), -1.3, -1.0, { b: 0.1 });
  flameBadge(K, 0, BY - 0.15, -0.7, 2.9, { lit: 0.8 });
  metal(K, VC.iron); K.torus(0, BY, -1.1, 4.05, 0.34, seg(40, 24), 6);
  metal(K, VC.gold); K.torus(0, BY, -0.8, 4.05, 0.15, seg(40, 24), 5);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + TAU / 32, l = i % 2 ? 1.0 : 1.9;
    if (Math.sin(a) < -0.6) continue;
    metal(K, i % 2 ? VC.bronze : VC.gold); K.push(0, BY, -1.1, 0, 0, a);
    K.extrude([[4.2, -0.38], [4.2 + l, 0], [4.2, 0.38]], -0.15, 0.15, { b: 0.06 }); K.pop();
  }
  { const [x, y, z] = W(0, BY, 0); halos.push({ x, y, z, r: 10, c: [0.26, 0.09, 0.02], push: 3 }); fires.push({ x, y, z, r: 16, i: 0.9 }); }
  for (const s of [-1, 1]) {
    // twin horns sweeping around the badge
    const pts = [[s * 6, 0, -4], [s * 10, 4, -4.5], [s * 11, 9.5, -5], [s * 9, 14.5, -5], [s * 5, 18.5, -4.5]];
    surf(K, VC.obsidian, K8.glass); horn(K, pts, 2.6, { n: seg(24, 14), sides: 8, pow: 1.1 });
    const C = curve(pts, 24), rad = (t) => lerp(2.6, 0.03, t ** 1.1);
    glow(K, 0xff6a20, 0.75); K.tube(C.slice(3, 21).map(([x, y, z], i) => { const r = rad((i + 3) / 24); return [x - s * r * 0.5, y, z + r * 0.82]; }), (t) => 0.2 * (1 - t) + 0.04, 5);
    for (const t of [0.3, 0.5, 0.68]) {
      const i = Math.round(t * 24), p = C[i], q = C[i + 1], r = rad(t) * 1.1;
      metal(K, VC.bronze); K.rod(p, [lerp(p[0], q[0], 0.7), lerp(p[1], q[1], 0.7), lerp(p[2], q[2], 0.7)], r, r * 0.97, 8);
    }
    surf(K, VC.obsidian, K8.glass); horn(K, [[s * 13, 0, -7], [s * 17, 5, -8], [s * 18, 10, -8.5], [s * 16.5, 14, -8.5]], 2.0, { n: 14, sides: 7 });
    // stepped lava terraces flanking the altar
    const [cx, , cz] = W(s * 15, 0, 2.5), dir = Math.atan2(-cz, -cx);
    terrace(K, cx, cz, dir, [[5.4, 1.6], [3.8, 4.4], [2.4, 7.4]], 1.15);
    basalt(K, s * 9, -1.5, 1.5, 2.6, 5, VC.basalt, { cell: 0.9 });
    crystals(K, s * 6.8, 0.7, 4.6, 1.8, 0xff5a2a, 5);
  }
  // columns massed behind the shrine
  for (let i = -3; i <= 3; i++) if (i) basalt(K, i * 6.5, -2, -13, 4.5, 9 + (3 - Math.abs(i)) * 2.5, i % 2 ? VC.dark : VC.basalt, { cell: 1.6 });
  K.pop();

  // Terraced fountain of lava: drums stacked backward, each spilling onto the one below.
  function terrace(Kt, cx, cz, dir, tiers, arc0) {
    const c = Math.cos(dir), d = Math.sin(dir);
    isle(cx, cz, tiers[0][0]);
    tiers.forEach(([r, top], j) => {
      const off = j * tiers[0][0] * 0.22, x = cx - c * off, z = cz - d * off, bot = j ? tiers[j - 1][1] - 0.1 : LY - 0.1;
      Kt.pushM(Kt.M.clone().invert());
      surf(Kt, VC.dark, K8.rock, 0.6); Kt.lathe(x, 0, z, [[r + 0.4, -2, 0.7], [r, top - 0.3], [r - 0.25, top + 0.05], [r - 0.7, top - 0.2, 0.7]], seg(24, 14), { crease: 0.8 });
      surf(Kt, VC.ember, K8.lava); Kt.lathe(x, 0, z, [[r - 0.5, top - 0.05], [0, top - 0.05]], 16);
      const arc = arc0 - j * 0.12;
      flows.arc(x, top + 0.08, z, r - 0.15, dir - arc / 2, arc, bot, 0.9 + (top - bot) * 0.12);
      const n = Math.round(r * 2.4);
      for (let k = 0; k < n; k++) {
        const t = dir + arc / 2 + 0.12 + (k / (n - 1)) * (TAU - arc - 0.24), back = 0.5 - 0.5 * Math.cos(t - dir);
        surf(Kt, Kt.vary(k % 2 ? VC.basalt : VC.dark, 0.12), K8.rock, 0.5);
        prism(Kt, x + Math.cos(t) * r, -2, z + Math.sin(t) * r, (r * 2.6) / n + 0.2, top + 2.3 + back * r * 0.5 + rnd(0, 0.8), { b: 0.12, rot: k });
      }
      Kt.pop();
      const fx = x + c * (r + 1), fz = z + d * (r + 1);
      halos.push({ x: fx, y: bot + 1.2, z: fz, r: r * 1.2, c: [0.26, 0.08, 0.02], push: 2 });
      if (!j) {
        churn(fx, fz, r + 2); fires.push({ x: fx, y: 3, z: fz, r: r + 7, i: 0.9 });
        spouts.push({ x: fx, y: LY, z: fz, h: 2.2, spread: r * 0.7, n: 16, s: 0.16, rate: 0.5, always: true });
        smoke.push({ x: fx, y: 0, z: fz, s: r * 0.4, rise: 9, n: 5, spread: r, a: 0.45 });
      }
      if (j === tiers.length - 1) { flames.push({ x, y: top, z, s: r * 0.9 }); spouts.push({ x, y: top, z, h: 5, spread: 4, n: 20, s: 0.25, rate: 0.2 }); }
    });
  }

  // ---- the volcano beyond the caldera rim
  const [vx, vz] = at(HERO + 0.05, 200);
  const V = cone(far, vx, -10, vz, 125, 92, { seed: 3 });
  for (let i = 0; i < 5; i++) {
    const a = Math.atan2(-vz, -vx) + (i - 2) * 0.5 + rnd(-0.15, 0.15), end = i === 2 ? 0.95 : rnd(0.4, 0.8);
    const pts = []; for (let k = 0; k <= 10; k++) { const t = (k / 10) * end; pts.push(V.surf(a + (Math.sin(k * 0.9 + i * 2) * 0.1 + Math.sin(k * 2.3 + i) * 0.03) * t, t, 1.5)); }
    const wk = rnd(0.7, 1.3); flows.stream(pts, (t) => (2 + t * 4.5) * wk * (1 - smooth(0.8, 1, t) * 0.7), (t, p) => { const l = Math.hypot(p.x - vx, p.z - vz) || 1; return [-(p.z - vz) / l, 0, (p.x - vx) / l]; }, 0.9);
  }
  flames.push({ x: vx, y: V.top - 4, z: vz, s: 15, tall: 1.1 });
  halos.push({ x: vx, y: V.top + 6, z: vz, r: 70, c: [0.4, 0.13, 0.03], push: 20 });
  smoke.push({ x: vx, y: V.top + 10, z: vz, s: 22, rise: 110, n: 14, spread: 20, drift: 60, a: 1.3 });
  spouts.push({ x: vx, y: V.top, z: vz, h: 34, spread: 34, n: 40, s: 1.3, rate: 0.16 });
  spouts.push({ x: vx, y: V.top, z: vz, h: 18, spread: 14, n: 24, s: 0.9, rate: 0.25, always: true });

  // ---- galleries, cascades and the causeway around the lake
  const PLAN = [[0.95, 'stand'], [1.6, 'fall'], [2.2, 'stand'], [Math.PI, 'gate'], [-2.25, 'stand'], [-1.6, 'fall'], [-0.98, 'stand']];
  PLAN.forEach(([da, kind], i) => {
    const a = HERO + da;
    if (kind === 'stand') stand(a, i);
    else if (kind === 'fall') cascade(a);
    else causeway(a);
  });

  function stand(a, i) {
    const hw = 0.24, r0 = 32, rows = 4, n = seg(10, 6), y0 = 3.2;
    surf(mid, VC.dark, K8.brick); revolve(mid, [[r0, -2, 0.7], [r0, y0, 1]], a - hw, a + hw, n);
    glow(mid, 0xff5a18, 0.6); revolve(mid, [[r0 - 0.05, 1.3], [r0 - 0.05, 1.5]], a - hw, a + hw, n);
    surf(mid, VC.light, K8.cut); revolve(mid, [[r0, y0 - 0.3, 0.8], [r0 - 0.3, y0 - 0.15], [r0 - 0.3, y0 + 0.6], [r0 + 0.4, y0 + 0.6], [r0 + 0.5, y0]], a - hw, a + hw, n);
    metal(mid, VC.bronze); revolve(mid, [[r0 - 0.33, y0 + 0.1], [r0 - 0.33, y0 + 0.28]], a - hw, a + hw, n);
    const prof = [[r0 + 0.5, y0, 0.7]];
    for (let j = 0; j < rows; j++) { const r = r0 + 0.6 + (j + 1) * 1.6, y = y0 + j * 0.95; prof.push([r, y, 0.6], [r, y + 0.95, 0.95]); }
    prof.push([r0 + 12, y0 + rows * 0.95]);
    surf(mid, 0x5a4e5c); revolve(mid, prof, a - hw, a + hw, n);
    const gap = 1.15 / Math.sqrt(clamp(Q, 0.5, 1.2));
    for (let j = 0; j < rows; j++) {
      const r = r0 + 1.4 + j * 1.6, cnt = Math.floor((2 * hw * r - 3) / gap);
      for (let k = 0; k < cnt; k++) { if (R() < 0.1) continue; const t = a + ((k + 0.5) / cnt - 0.5) * (2 * hw - 3 / r); seats.push([...at3(t, r, y0 + j * 0.95), t + Math.PI, i]); }
    }
    for (let k = -2; k <= 2; k++) { const [x, z] = at(a + k * hw * 0.45, r0 + 5); isle(x, z, 5.2); }
    for (const e of [-1, 1]) {
      const t = a + e * hw;
      mid.push(0, 0, 0, t - Math.PI / 2);
      surf(mid, VC.basalt, K8.brick); mid.extrude([[r0 - 0.4, -2], [r0 + 12, -2], [r0 + 12, y0 + 6], [r0 + 7, y0 + 5], [r0 - 0.4, y0 + 1.2]], -0.6, 0.6, { b: 0.1 });
      mid.pop();
      const [x, z] = at(t, r0 + 0.4);
      surf(mid, VC.dark, K8.rock, 0.4); prism(mid, x, -1.5, z, 1.6, y0 + 3.2, { b: 0.15 });
      fire(mid, x, y0 + 1.7, z, 1.7, 0.5);
      const [bx, bz] = at(t, r0 + 8);
      surf(mid, VC.basalt, K8.rock, 0.4); prism(mid, bx, y0, bz, 1.3, 13, { top: 0.8, b: 0.15 });
      metal(mid, VC.bronze); prism(mid, bx, y0 + 13, bz, 1.15, 2.4, { top: 0.05, b: 0, cap: false });
      place(mid, t, r0 + 6.6, 0); cloth.hang(mid, 0, y0 + 12, 0, 2.6, 6.5, i % 2 ? 0x8a1c1c : 0x2a2230, 0, 0.8, VC.bronze); mid.pop();
    }
    // back wall with a row of columns
    for (let k = 0; k <= 8; k++) {
      const t = a - hw + (k / 8) * 2 * hw, [x, z] = at(t, r0 + 9.5);
      surf(mid, mid.vary(VC.dark, 0.12), K8.rock, 0.6); prism(mid, x, 0, z, 1.6, y0 + 7 + 3 * Math.sin((k / 8) * Math.PI) + rnd(0, 1.5), { b: 0.2, rot: k });
    }
  }

  function cascade(a) {
    const [cx, cz] = at(a, 37);
    terrace(mid, cx, cz, Math.atan2(-cz, -cx), [[8, 2.6], [5.6, 6.6], [3.6, 10.6]], 1.6);
  }

  function causeway(a) {
    place(mid, a, FLOOR);
    // walkway running outward (-Z in this frame)
    surf(mid, VC.basalt, K8.brick); mid.box(0, -1.05, -16, 6, 2, 33, { b: 0.1 });
    for (const s of [-1, 1]) {
      surf(mid, VC.dark, K8.cut); mid.box(s * 3.1, 0.15, -20, 0.6, 0.5, 24, { b: 0.08 });
      for (let k = 0; k < 4; k++) { const z = -10 - k * 6; surf(mid, VC.dark, K8.rock, 0.4); prism(mid, s * 4.2, -1.5, z, 1.1, 3 + k * 0.3, { b: 0.12 }); fire(mid, s * 4.2, 1.5 + k * 0.3, z, 1.3, 0.5); }
    }
    for (let k = 0; k < 8; k++) { const [x, , z] = local(a, FLOOR, 0, 0, -2 - k * 4); isle(x, z, 3.2); }
    // entrance arch
    mid.push(0, 0, -27);
    for (const s of [-1, 1]) {
      surf(mid, VC.dark, K8.brick); mid.extrude([[s * 4, -2], [s * 9, -2], [s * 8, 12], [s * 4.5, 12]], -2.5, 2.5, { b: 0.25 });
      surf(mid, VC.obsidian, K8.glass); horn(mid, [[s * 6.3, 11, 0], [s * 7.5, 15, 0], [s * 5, 19, 0]], 1.8, { sides: 6 });
      cloth.hang(mid, s * 6.4, 10.5, 2.8, 2.6, 7, 0x8a1c1c, 0, 0.4, VC.bronze);
      basalt(mid, s * 12, -2, -2, 5, 12, VC.basalt, { cell: 1.4 });
    }
    surf(mid, VC.basalt, K8.cut); mid.box(0, 11, 0, 18, 3, 5.4, { b: 0.25 });
    metal(mid, VC.bronze); mid.box(0, 9.8, 2.75, 17, 0.3, 0.15, { b: 0 }); mid.box(0, 12.2, 2.75, 17, 0.3, 0.15, { b: 0 });
    surf(mid, 0x120c10, K8.plain); mid.box(0, 4, -2.4, 10, 12, 0.5, { b: 0 });
    glow(mid, 0xff6a20, 1); mid.grid(1, 4, (u, v) => [(u - 0.5) * 9, v * 9.5, -2.1, lerp(0.22, 0.01, v)], { n: () => [0, 0, 1] });
    metal(mid, VC.iron); for (let i = -4; i <= 4; i++) mid.box(i * 1.0, 6.5, -1, 0.22, 6.5, 0.22, { b: 0 });
    for (const y of [4.5, 7]) mid.box(0, y, -1, 9, 0.22, 0.26, { b: 0 });
    flameBadge(mid, 0, 15, 0.5, 2.6, { lit: 0.8 });
    mid.pop(); mid.pop();
  }

  // ---- braziers standing in the lake
  const ringA = [0.7, 1.28, 1.9, 2.62, -2.68, -1.93, -1.29, -0.7];
  ringA.forEach((da, i) => {
    const a = HERO + da, [x, z] = at(a, 26.5);
    isle(x, z, 2.2);
    basalt(near, x, -1.5, z, 2.4, 2.6, VC.dark, { cell: 0.7 });
    surf(near, VC.basalt, K8.rock, 0.4); prism(near, x, -1.5, z, 1.35, 3.6 + (i % 2) * 0.8, { b: 0.15, top: 0.9 });
    fire(near, x, 2.1 + (i % 2) * 0.8, z, 1.8, 0.8);
  });
  // scattered stacks and crust floes
  for (let i = 0; i < 26; i++) {
    const da = 0.55 + (i / 26) * (TAU - 1.1) + rnd(-0.05, 0.05), a = HERO + da, d = rnd(27, 31), [x, z] = at(a, d);
    if (isles.some(([ix, iz, ir]) => Math.hypot(ix - x, iz - z) < ir + 2.5)) continue;
    const s = rnd(1.2, 2.2); isle(x, z, s);
    basalt(mid, x, -1.5, z, s, rnd(2.2, 5), VC.basalt, { cell: 0.65, lean: 0.15, dir: R() * 6 });
    if (i % 4 === 0) crystals(mid, x, 0.6, z, 1.4, 0xff6a2a, 4);
  }
  for (let i = 0; i < count(40); i++) {
    const [x, z] = at(R() * TAU, rnd(22, 42));
    if (isles.some(([ix, iz, ir]) => Math.hypot(ix - x, iz - z) < ir + 1)) continue;
    boulder(mid, x, LY - 0.3, z, rnd(0.4, 1.1), rnd(0.3, 0.45), VC.dark, { lo: true, kind: K8.cut });
  }
  // vents that spit lava
  for (const [da, d] of [[0.95, 24], [-0.95, 25], [1.1, 27.5], [-1.15, 28], [1.75, 23], [-2.5, 26], [2.45, 27]]) {
    const [x, z] = at(HERO + da, d); churn(x, z, 4, 0.8);
    spouts.push({ x, y: LY, z, h: rnd(4, 7), spread: 3, n: 22, s: 0.22, rate: rnd(0.14, 0.24) });
  }

  // ---- caldera wall
  const wallR = (a) => SHORE + 6 + 10 * (1 - smooth(0.3, 0.9, Math.abs(angDiff(HERO, a))));
  const wallH = (a) => { const d = Math.abs(angDiff(HERO, a)); return lerp(4, 26, smooth(0.4, 1.1, d)) + 16 * fbm(Math.cos(a) * 2.5 + 3, Math.sin(a) * 2.5, 3); };
  const NS = 8;
  for (let i = 0; i < NS; i++) {
    const a0 = (i / NS) * TAU, a1 = a0 + TAU / NS;
    cliff(far, (u) => { const a = lerp(a0, a1, u), [x, z] = at(a, wallR(a) + 4); return { x, z, nx: -Math.sin(a), nz: -Math.cos(a), h: wallH(a) }; }, { len: 44, y0: -3, col: VC.dark, col2: 0x5a4450, depth: 4, seed: 30 + i, cap: 20, lean: 0.25, jag: 0.35, k0: 0.7 });
  }
  for (let i = 0; i < 22; i++) {
    const a = HERO + 0.5 + (i / 21) * (TAU - 1.0), [x, z] = at(a, wallR(a) + rnd(-1, 2));
    basalt(far, x, -3, z, rnd(4, 6), rnd(10, 24), i % 2 ? VC.dark : VC.basalt, { cell: 1.8 });
  }
  // falls down the caldera wall between the galleries
  for (const da of [0.6, -0.62, 1.28, -1.29, 1.9, -1.93, 2.6, -2.66]) {
    const a = HERO + da, r = wallR(a) - 3, [x, z] = at(a, r), top = rnd(13, 19);
    place(far, a, r);
    surf(far, VC.dark, K8.rock, 0.8); far.push(0, 0, -5); prism(far, 0, -3, 0, 5.6, top + 3, { n: 7, top: 0.85, b: 0.5, rot: Math.PI / 2 - Math.PI / 7 }); far.pop();
    for (const s of [-1, 1]) { surf(far, VC.basalt, K8.rock, 0.6); prism(far, s * 3.6, -3, -1, 1.5, top + 4.5 + rnd(0, 2), { b: 0.2 }); }
    for (const s of [-1, 1]) basalt(far, s * 5.5, -3, -2, 3.5, top + 8, VC.basalt, { cell: 1.5 });
    basalt(far, 0, top - 2, -9, 5, 12, VC.dark, { cell: 1.8 });
    far.pop();
    fall(x, top, z, 4.2, -Math.sin(a), -Math.cos(a), 3);
  }
  // distant spires
  for (let i = 0; i < 16; i++) {
    const a = HERO + 0.7 + (i / 15) * (TAU - 1.4), [x, z] = at(a, rnd(110, 160));
    crag(far, x, -10, z, rnd(14, 22), rnd(50, 90), 0x4a3a4a, { n: 2 });
  }
  // a natural arch off to the left
  { const p = (da, r, y) => at3(HERO + da, r, y); rockTube(far, [p(0.75, 70, -5), p(0.85, 72, 30), p(1.1, 74, 42), p(1.35, 72, 30), p(1.45, 70, -5)], (t) => 4 + 6 * Math.abs(t - 0.5) * 2, VC.dark, { n: 9, seed: 4 }); }

  // ---- assemble
  const F = makeField({ fires, pools: [{ x: 0, z: 0, r: 17, core: 0.7 }], half: 64, shade: [0.55, 0, 20, 0.9], yRange: 30, fireH: 6, wobble: 6,
    haze: [60, 0.005, 80, 0.35], hazeCol: [0.32, 0.11, 0.09], fireCol: [1.0, 0.4, 0.1] });
  const common = { under: [LY, 3.0, 1.3], veins: 0.5, brick: [2.4, 1.2], scale: 0.6, rockScale: 18 };
  const mat = sceneryMat(F, common), heroMat = sceneryMat(F, { ...common, lift: 0.7, veins: 0.3 }), farMat = sceneryMat(F, { ...common, under: [LY, 8, 1.2], scale: 0.35, rockScale: 45, veins: 0.4 });
  const shore = (x, z) => {
    const r = Math.hypot(x, z); let d = Math.min(r - FLOOR - 0.8, wallR(Math.atan2(x, z)) - r), c = 0;
    for (const [ix, iz, ir] of isles) d = Math.min(d, Math.hypot(x - ix, z - iz) - ir);
    for (const [cx, cz, cr, k] of churns) { const q = Math.hypot(x - cx, z - cz) / cr; if (q < 1) c = Math.max(c, (1 - q) * k); }
    return [d, c];
  };
  const lake = lavaLake({ y: LY, r0: FLOOR, r1: 75, shore, excite: F.uExcite, gain: 0.85 });
  S.add(basaltFloor(F, FLOOR, lake.u.uPulse), lake.mesh, flows.build(F.uExcite));
  addMesh(S, near, mat, true, true); addMesh(S, mid, mat, false, false); addMesh(S, hero, heroMat, false, false); addMesh(S, far, farMat, false, false);
  S.add(cloth.build(F, { crest: [0.9, 0.25, 0.04], trim: [0.9, 0.5, 0.12] }));
  S.add(makeCrowd(seats, F, { teams: [[0xd8502a, 0xf0a030, 0x8a2a2a], [0xe8d8c0, 0xc8402a, 0x4a3a48], [0xf0c040, 0xe86a2a, 0x6a3a5a]], sticks: [0xff7a2a, 0xffc040], gain: 1.1 }));
  const big = flames.filter((f) => f.s < 10);
  S.add(makeFlames(flames, F), makeHalos(halos, F), makeSparks(big, { per: 8, rise: 5, size: 0.06, drift: 2 }));
  S.add(makeEmbers(600, { r0: 7, r1: 45, y0: -0.5, rise: 16, size: 0.07, speed: 0.09, swirl: 0.04, excite: F.uExcite }));
  S.add(makeSmoke(smoke, { dark: [0.09, 0.06, 0.09], lit: [0.9, 0.28, 0.06], alpha: 0.55 }));
  S.add(makeSpouts(spouts, F.uExcite));
  const bub = []; for (let i = 0; i < count(60); i++) { const [x, z] = at(R() * TAU, rnd(17.5, 40)); if (shore(x, z)[0] > 1) bub.push([x, LY, z, rnd(0.25, 0.7)]); }
  S.add(makeBubbles(bub));
  S.add(makeMist(Array.from({ length: 16 }, (_, i) => { const [x, z] = at((i / 16) * TAU, 46); return { x, y: 3, z, w: 18, h: 6, a: 0.35 }; }), [0.9, 0.3, 0.1]));

  const [gx, gz] = at(HERO, GATE);
  A.focus = new THREE.Vector3(gx, 8, gz);
  A.camLimit = 21;
  A.floorAt = () => 0;
  A.vfxLook = { veil: 0.25, dimK: 0.75, calm: 0.1 };
  // Impacts on the court send a pulse through the seams and out across the lake.
  A.water = { ripple: (x, z, s) => lake.pulse(x, z, s), setReflections() {} };
  A.waterCarry = false;
  A.intro = {
    pos: [at3(HERO - 0.55, 12, 4), at3(HERO - 1.4, 16, 9), at3(HERO - 2.3, 15, 6), [8.5, 2.8, 11]],
    look: [at3(HERO, 40, 12), at3(HERO, 30, 8), [-4, 2.5, -8], [-0.5, 1.3, -1.5]],
  };
  excitement(A, F.uExcite, (dt) => lake.update(dt));
  return true;
}
