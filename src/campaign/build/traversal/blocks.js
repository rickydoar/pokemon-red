import * as THREE from 'three';
import { G } from '../../../state.js';
import { clamp, smooth, ease, rand } from '../../../core.js';
import { shader } from '../../../hd/shared.js';
import { tuft, leaf } from '../../../hd/town/parts.js';
import { seedOf } from '../util.js';
import { TAU, HP, CFX, FX, mul, model, limb, boulder, leaves, count } from './kit.js';
import { fxOf, quiet, slash, leafBurst, chips, puffs, timeline, PREMULT } from './fx.js';
import { gesture } from './rider.js';

// Cut trees, Strength boulders and barriers.

const CUT_Y = 0.55;
const BARK = 0x8a6448, WOOD = 0xe8c890;
const CROWNS = {
  green: { pal: 18, cols: [0x9ccc48, 0xc8e070, 0x6aac44], kit: 0x6aac44 },
  autumn: { pal: 10, cols: [0xf0a030, 0xffc850, 0xd8702a], kit: 0xe8962a },
  forest: { pal: 6, cols: [0x7cc060, 0xa8d870, 0x5aa860], kit: 0x4f9a3c },
};
const LOBES = [[0, 1.6, 0, 0.95, 0.75, 0.95], [0.85, 1.2, 0.2, 0.68, 0.55, 0.66], [-0.85, 1.28, -0.15, 0.68, 0.56, 0.66], [0.1, 1.22, 0.82, 0.64, 0.52, 0.62], [-0.1, 1.28, -0.82, 0.64, 0.52, 0.62], [0.12, 2.2, 0.05, 0.62, 0.5, 0.62]];

function cap(K, y, r, up = 1) {
  K.mat(WOOD, 'endgrain'); K.uo = K.vo = 0.5; K.us = 0.5 / r;
  const c = K.v(0, y, 0, 0, up, 0, 0, 0), n = 12, ids = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; ids.push(K.v(Math.cos(a) * r, y, Math.sin(a) * r, 0, up, 0, Math.cos(a) * r, Math.sin(a) * r)); }
  for (let i = 0; i < n; i++) K.otri(c, ids[i], ids[(i + 1) % n]);
}

function stump(K) {
  K.mat(BARK, 'wood'); K.lathe(0, -0.3, 0, [[0.34, 0, 0.6], [0.27, 0.4, 0.85], [0.22, 0.6], [0.21, CUT_Y + 0.3]], 12);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3, c = Math.cos(a), s = Math.sin(a); limb(K, [[c * 0.1, 0.25, s * 0.1], [c * 0.3, 0.06, s * 0.3], [c * 0.55, -0.08, s * 0.55]], 0.1, 0.03, { n: 4, seg: 5 }); }
  cap(K, CUT_Y, 0.205);
  // a pale notch marks where the blade should go
  K.mat(0xf0d8a0, 'plain'); K.lathe(0, CUT_Y - 0.07, 0, [[0.216, 0], [0.222, 0.04], [0.214, 0.08]], 12);
  K.mat(0x7a5a40, 'soil'); K.lathe(0, -0.05, 0, [[0.75, 0, 0.8], [0.5, 0.1], [0, 0.12]], 12);
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.4; leaf(K, Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.3, a, 0.42, 0.16, 0.9, 0.7, i % 2 ? 0x5aa040 : 0x78b848); }
}

function crownWood(K) {
  // built around the cut
  K.mat(BARK, 'wood');
  limb(K, [[0, 0, 0], [0.04, 0.4, 0], [-0.03, 0.8, 0.03], [0.05, 1.5, 0]], 0.21, 0.08, { n: 8, seg: 10, cap: false });
  for (const [x, y, z] of LOBES.slice(1, 5)) limb(K, [[0, 0.45 + Math.abs(x) * 0.2, 0], [x * 0.5, y - 0.5, z * 0.5], [x * 0.9, y - 0.05, z * 0.9]], 0.11, 0.04, { n: 5, seg: 6 });
  cap(K, 0.005, 0.205, -1);
  // thorny twigs low on the trunk: the classic look of a tree that bars the way
  K.mat(0x6e4c38, 'wood');
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, y = 0.25 + (i % 4) * 0.1, c = Math.cos(a), s = Math.sin(a), l = 0.7 + (i % 3) * 0.15;
    limb(K, [[c * 0.15, y, s * 0.15], [c * l * 0.6, y + 0.12, s * l * 0.6], [c * l, y + 0.4, s * l]], 0.045, 0.008, { n: 4, seg: 4 });
    K.rod([c * l * 0.6, y + 0.12, s * l * 0.6], [c * l * 0.85 - s * 0.15, y + 0.1, s * l * 0.85 + c * 0.15], 0.02, 0.004, 3);
  }
}

function crownKit(K, col) {
  K.mat(col, 'leaf', FX.leaf);
  for (const [x, y, z, rx, ry, rz] of LOBES) { K.col(K.vary(col, 0.1)); tuft(K, x, y, z, rx, ry, rz, count(40, 16)); }
}

function crownOf(A) {
  const t = A.camp?.theme;
  return t === 'autumn' ? 'autumn' : t === 'forest' ? 'forest' : 'green';
}

/** Direction from the player through the block. */
function away(b, fallback) {
  const P = G.player;
  if (P && G.area) { const dx = b.x - P.x, dz = b.z - P.z, d = Math.hypot(dx, dz); if (d > 0.2 && d < 8) return [dx / d, dz / d]; }
  return fallback;
}
const toLocal = (yaw, [x, z]) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [x * c - z * s, x * s + z * c]; };

function cutTree(A, b, s) {
  const obj = new THREE.Group(), kind = crownOf(A), C = CROWNS[kind];
  const base = model('stump', stump), top = new THREE.Group(), tilt = new THREE.Group();
  top.position.y = CUT_Y; top.add(tilt);
  tilt.add(model('crownwood', crownWood));
  tilt.add(A.indoor ? model('crownkit' + kind, (K) => crownKit(K, C.kit)) : leaves('crown' + kind, (L) => L.canopy(LOBES, { pal: C.pal, size: 0.62, sway: 0.05, bias: 0.04 })));
  tilt.rotation.y = (seedOf(b.id || 'x') % 628) / 100;
  obj.add(base, top);
  const axis = new THREE.Vector3();
  return {
    obj,
    reset() { top.visible = true; top.position.set(0, CUT_Y, 0); top.quaternion.identity(); top.scale.setScalar(1); base.scale.setScalar(1); },
    async clear(y) {
      const [ax, az] = away(b, [0, 1]), w = [ax * 0.6 - az * 0.8, az * 0.6 + ax * 0.8], [lx, lz] = toLocal(obj.rotation.y, w), fx = fxOf(A), cy = y + CUT_Y * s;
      axis.set(lz, 0, -lx);
      gesture('command');
      await timeline(1.15, (t) => {
        const sh = t < 0.3 ? Math.sin(t * 70) * 0.05 * smooth(0.05, 0.15, t) : 0;
        const fall = ease.in(clamp((t - 0.25) / 0.55, 0, 1)), gone = smooth(0.72, 1.0, t);
        top.quaternion.setFromAxisAngle(axis, sh + fall * 1.35);
        const slide = smooth(0.2, 0.4, t) * 0.12;
        top.position.set(lx * slide, CUT_Y + Math.sin(clamp((t - 0.2) / 0.25, 0, 1) * Math.PI) * 0.08 - gone * 0.3, lz * slide);
        top.scale.setScalar(Math.max(0.001, 1 - gone));
        base.scale.set(1, Math.max(0.001, 1 - smooth(0.9, 1.15, t)), 1);
      }, [
        [0.08, () => { slash(A, b.x, cy + 0.1, b.z, 0.35, 1.5 * s); slash(A, b.x, cy + 0.5, b.z, 2.6, 1.3 * s, 0xc8ffd8, 0.1); fx.flash(b.x, cy, b.z, 0xd8ffe0, 1.4); chips(fx, b.x, cy, b.z, y, [WOOD, BARK], 16, 3); leafBurst(fx, b.x, y + 2.2 * s, b.z, y, C.cols, 18, 2.5); }],
        [0.75, () => { const x = b.x + w[0] * 1.4 * s, z = b.z + w[1] * 1.4 * s; leafBurst(fx, x, y + 0.8, z, y, C.cols, 34, 3.4); puffs(fx, x, y, z, 0xe8f0d8, 8, 1.1 * s, 0.7, 0.55); }],
      ]);
    },
  };
}

// ---------- Strength boulder ----------
const STONE = { out: [0xb4a690, 0x6a9a40, 0.4], cave: [0x9a94a0, 0, 0], ice: [0xa8c8e0, 0xf0f8ff, 0.8], fire: [0x7a6a68, 0x4a3a3a, 0.3] };
function stoneOf(A) {
  const D = A.camp || {}, k = `${D.id} ${D.biome} ${D.theme} ${D.style}`;
  if (/ice|seafoam/.test(k)) return 'ice';
  if (/volcan/.test(k)) return 'fire';
  return A.indoor ? 'cave' : 'out';
}
function rock(K, kind) {
  const [col, moss, m] = STONE[kind], o = { round: true, moss: m, mossCol: moss, bev: 0.22 };
  boulder(K, 0, 0, 0, 1.32, 1.12, 1.25, col, { ...o, shape: 1, ry: 0.4 });
  boulder(K, 0.55, -0.25, 0.5, 0.8, 0.72, 0.75, mul(col, 0.95), { ...o, shape: 3, moss: m * 0.6 });
  boulder(K, -0.6, -0.3, -0.35, 0.78, 0.7, 0.8, mul(col, 1.04), { ...o, shape: 4, moss: m * 0.6 });
  boulder(K, -0.35, 0.55, 0.45, 0.7, 0.55, 0.65, mul(col, 1.06), { ...o, shape: 2 });
}
function rubble(K, kind) {
  const [col] = STONE[kind];
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.5, r = 1.25 + K.rnd(0, 0.25), s = K.rnd(0.12, 0.24); boulder(K, Math.cos(a) * r, s * 0.3, Math.sin(a) * r, s * 1.2, s, s, col); }
  K.mat(mul(col, 0.7), 'soil'); K.lathe(0, -0.04, 0, [[1.5, 0, 0.7], [1.1, 0.08, 0.8], [0, 0.1, 0.6]], 14);
}

/** Where a boulder rolls when the chapter gives no direction: onward, or aside if that is shut. */
function pushDir(A, b) {
  const [dx, dz] = away(b, [Math.sin(b.yaw || 0), Math.cos(b.yaw || 0)]);
  const free = (x, z) => { for (let d = 2.2; d <= 4; d += 0.6) { const px = b.x + x * d, pz = b.z + z * d; if (!(A.navInside || A.inside)(px, pz) || A.blocked(px, pz, 0.3)) return false; } return true; };
  for (const a of [0, 0.5, -0.5, 1.0, -1.0, 1.57, -1.57]) { const c = Math.cos(a), s = Math.sin(a), x = dx * c - dz * s, z = dx * s + dz * c; if (free(x, z)) return [x * 3.2, z * 3.2]; }
  return [dx * 2.5, dz * 2.5];
}

function strengthRock(A, b, s) {
  const kind = stoneOf(A), obj = new THREE.Group(), roll = new THREE.Group(), R = 1.0;
  const bed = model('rubble' + kind, (K) => rubble(K, kind));
  roll.add(model('rock' + kind, (K) => rock(K, kind))); roll.position.y = R * 0.85;
  const spin = (seedOf(b.id || 'x') % 628) / 100; roll.children[0].rotation.y = spin;
  obj.add(bed, roll);
  const dust = kind === 'ice' ? 0xe8f4ff : kind === 'cave' ? 0xb8b0c0 : 0xd8c8a8, axis = new THREE.Vector3(), q = new THREE.Quaternion();
  return {
    obj,
    reset() { roll.position.set(0, R * 0.85, 0); roll.quaternion.identity(); roll.scale.setScalar(1); bed.scale.setScalar(1); },
    async clear(y) {
      const [dx, dz] = b.push || pushDir(A, b), len = Math.hypot(dx, dz) || 1, [lx, lz] = toLocal(obj.rotation.y, [dx / s, dz / s]);
      const fx = fxOf(A), [col] = STONE[kind];
      axis.set(lz, 0, -lx).normalize();
      gesture('push', 1.3);
      let last = 0;
      await timeline(1.5, (t) => {
        // strain, then two heavy shoves
        const k = 0.5 * ease.io(clamp((t - 0.25) / 0.4, 0, 1)) + 0.5 * ease.io(clamp((t - 0.72) / 0.4, 0, 1));
        const strain = t < 0.3 ? Math.sin(t * 60) * 0.025 : 0, gone = smooth(1.15, 1.5, t);
        const gy = (A.ground(b.x + dx * k, b.z + dz * k) - y) / s;
        roll.position.set(lx * k + strain, gy + R * 0.85 - gone * 1.6 + Math.abs(Math.sin(k * 9)) * 0.03, lz * k);
        roll.quaternion.copy(q.setFromAxisAngle(axis, ((k * len) / (R * s)) * 0.55));
        roll.scale.setScalar(1 - gone * 0.6);
        bed.scale.set(1 - k * 0.5, Math.max(0.001, 1 - k), 1 - k * 0.5);
        if (fx && k - last > 0.12) {
          last = k; const x = b.x + dx * k, z = b.z + dz * k, gyw = A.ground(x, z);
          for (const sd of [-1, 1]) fx.spawn('dust', x - (dz / len) * sd * s - (dx / len) * 0.5, gyw + 0.2, z + (dx / len) * sd * s - (dz / len) * 0.5, { vx: (-dz / len) * sd * 1.2, vy: 0.7, vz: (dx / len) * sd * 1.2, drag: 3, c: dust, s: 0.25, s1: 0.75 * s, a: 0.6, life: 0.8, fout: 0.6 });
          if (rand() < 0.4) chips(fx, x, gyw + 0.2, z, gyw, [col], 3, 2.5);
        }
      }, [
        [0.05, () => { fx.ring(b.x, y, b.z, 0xffc070, 2.6 * s, 0.6); fx.rise(b.x, y, b.z, 0xffb060, 1.4 * s, 12); puffs(fx, b.x, y, b.z, dust, 8, 1.3 * s); }],
        [1.15, () => { const x = b.x + dx, z = b.z + dz, g = A.ground(x, z); puffs(fx, x, g + 0.3, z, dust, 14, 1.4 * s, 1.1, 0.75); chips(fx, x, g + 0.8, z, g, [col, 0x8a8078], 14, 3.5, 0.12); }],
      ]);
    },
  };
}

// ---------- barriers ----------
const GATES = {
  wood: { post: 0x8a5a38, beam: 0xb07a4c, trim: 0x6a4430, lamp: 0xff5040, ok: 0x70e080, stone: 0xb0a898 },
  iron: { post: 0x6a7080, beam: 0x8a92a4, trim: 0x3a3e4c, lamp: 0xff4030, ok: 0x50e890, acc: 0xf0b830 },
  force: { post: 0x5a6070, beam: 0x9aa4b8, trim: 0x34384a, lamp: 0xff5040, ok: 0x60f0a0, acc: 0x60c8ff },
  stone: { post: 0x8e8690, beam: 0x4a4450, trim: 0x2e2a36, lamp: 0xc080ff, ok: 0x90f0d0, acc: 0xd8b060 },
};
function gateStyle(A, b) {
  if (GATES[b.style]) return b.style;
  const D = A.camp || {}, k = `${D.style || ''} ${D.id || ''} ${D.biome || ''}`;
  if (D.cave || /cave|tunnel|victory|diglett|seafoam/.test(k)) return 'wood';
  if (/tower|mansion|ghost/.test(k)) return 'stone';
  if (/electric|verm_gym/.test(k) || /electric|barrier|force|energy/i.test(b.name || '')) return b.card ? 'iron' : 'force';
  if (b.card || /silph|office|lab/.test(k)) return 'iron';
  if (/hideout|gym|dojo|ship|ssanne|e4_/.test(k) || (!D.land && D.id)) return 'iron';
  return 'wood';
}

function gatePost(K, st, H) {
  const S = GATES[st];
  if (st === 'wood') {
    K.mat(S.stone, 'stone'); K.box(0, 0.1, 0, 0.7, 0.8, 0.7, { b: 0.08, ao: 0.3 });
    K.mat(S.post, 'wood'); K.box(0, H / 2, 0, 0.4, H, 0.4, { b: 0.05, ao: 0.2 });
    K.mat(S.trim, 'wood'); for (const y of [0.7, H - 0.5]) K.box(0, y, 0, 0.48, 0.16, 0.48, { b: 0.03 });
    K.mat(0x8a4a34, 'clay'); K.lathe(0, H, 0, [[0.42, 0], [0.42, 0.06], [0, 0.4]], 4, { a0: 0.785 });
    K.mat(0xdcc08a, 'rope'); for (let i = 0; i < 3; i++) K.box(0, 1.5 + i * 0.07, 0, 0.45, 0.06, 0.45, { b: 0.02 });
  } else if (st === 'stone') {
    for (let i = 0; i < 4; i++) { K.mat(K.vary(S.post, 0.06), 'stone'); K.box(0, (i + 0.5) * (H / 4), 0, 0.56 - (i % 2) * 0.05, H / 4 - 0.02, 0.56 - (i % 2) * 0.05, { b: 0.06, ao: 0.15 }); }
    K.mat(mul(S.post, 1.15), 'stone'); K.box(0, H + 0.08, 0, 0.72, 0.18, 0.72, { b: 0.04 }); K.box(0, 0.15, 0, 0.74, 0.3, 0.74, { b: 0.05 });
    K.mat(S.acc, 'plain', FX.gloss); K.lathe(0, H + 0.17, 0, [[0.2, 0], [0.1, 0.1], [0.16, 0.16], [0, 0.16]], 8);
  } else {
    K.mat(S.trim, 'plain', CFX.enamel); K.box(0, 0.15, 0, 0.66, 0.3, 0.66, { b: 0.05 });
    K.mat(S.post, 'plain', CFX.enamel); K.box(0, H / 2, 0, 0.42, H, 0.46, { b: 0.06, ao: 0.2 });
    K.mat(S.beam, 'plain', CFX.enamel); K.box(0, H, 0, 0.54, 0.16, 0.58, { b: 0.04 });
    for (const f of [-1, 1]) {
      K.mat(S.trim, 'plain'); K.box(0, H * 0.55, f * 0.235, 0.24, 0.5, 0.03, { b: 0.01 });
      K.mat(S.acc, 'plain', CFX.enamel); for (let i = 0; i < 3; i++) K.rbox(0, 0.5 + i * 0.22, f * 0.235, 0.36, 0.09, 0.03, 0, 0, 0.5, { b: 0 });
    }
    K.mat(S.trim, 'plain', FX.gloss); K.cyl(0, H + 0.08, 0, 0.16, 0.14, 0.08, 10);
  }
}
const lampY = (st, H) => (st === 'wood' ? H - 0.85 : st === 'stone' ? H + 0.48 : H + 0.26);

/** One leaf hinged at x = 0 and reaching to x = w. */
function gateLeaf(K, st, w, H) {
  const S = GATES[st], top = H - 0.35, n = Math.max(2, Math.round(w / 0.32));
  if (st === 'wood') {
    K.mat(S.trim, 'wood'); for (const y of [0.45, top - 0.2]) K.box(w / 2, y, 0, w, 0.16, 0.12);
    K.beam([0.15, 0.5, -0.02], [w - 0.15, top - 0.25, -0.02], 0.13, 0.08, { up: [0, 0, 1] });
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n) * w, h = top + (i / n) * 0.25 + K.rnd(-0.04, 0.04), hw = (w / n) * 0.42;
      K.mat(K.vary(S.beam, 0.08), 'wood');
      K.extrude([[x - hw, 0.2], [x + hw, 0.2], [x + hw, h - 0.15], [x, h], [x - hw, h - 0.15]], 0.05, 0.13, { b: 0.02, swap: true });
    }
    K.mat(0x3d4350, 'plain', FX.gloss); for (const y of [0.45, top - 0.2]) K.box(0.25, y, 0.14, 0.5, 0.08, 0.03, { b: 0 });
    K.torus(w - 0.2, 1.15, 0.17, 0.09, 0.02, 10, 4);
  } else if (st === 'stone') {
    K.mat(S.trim, 'plain', FX.gloss);
    for (const y of [0.25, 0.6, top - 0.5]) K.box(w / 2, y, 0, w, 0.08, 0.08, { b: 0.01 });
    const m = Math.max(3, Math.round(w / 0.24));
    for (let i = 0; i <= m; i++) {
      const x = 0.06 + (i / m) * (w - 0.12), h = top - 0.3 + Math.sin((i / m) * HP) * 0.5;
      K.mat(S.beam, 'plain', FX.gloss); K.cyl(x, 0.15, 0, 0.03, 0.03, h - 0.15, 5, { top: false });
      K.mat(S.acc, 'plain', FX.gloss); K.lathe(x, h, 0, [[0.03, 0], [0.07, 0.06], [0, 0.24]], 4);
      if (i < m && i % 2 === 0) { K.mat(S.trim, 'plain', FX.gloss); K.torus(x + (w - 0.12) / m / 2, 0.42, 0, 0.12, 0.02, 10, 4); }
    }
  } else {
    K.mat(S.beam, 'plain', CFX.enamel); K.box(w / 2, (top + 0.1) / 2, 0, w - 0.04, top - 0.1, 0.16, { b: 0.04, ao: 0.2 });
    for (const f of [-1, 1]) {
      K.mat(S.post, 'plain', CFX.enamel); K.box(w / 2, top * 0.68, f * 0.085, w - 0.4, top * 0.36, 0.04, { b: 0.02 });
      K.mat(S.trim, 'plain'); K.box(w / 2, 0.55, f * 0.085, w - 0.2, 0.36, 0.03, { b: 0 });
      K.mat(S.acc, 'plain', CFX.enamel); for (let x = 0.3; x < w - 0.2; x += 0.4) K.rbox(x, 0.55, f * 0.1, 0.14, 0.36, 0.02, 0, 0, -0.6, { b: 0 });
      K.mat(S.trim, 'plain', FX.gloss); for (const x of [0.15, w - 0.15]) for (const y of [0.25, top - 0.12]) K.ball(x, y, f * 0.09, 0.04, 0.04, 0.03, 6, 3);
    }
    K.mat(S.trim, 'plain'); K.box(w - 0.03, (top + 0.1) / 2, 0, 0.06, top - 0.1, 0.2, { b: 0 });
  }
}

function forceField(w, h, col) {
  const mat = shader({ ...PREMULT, uniforms: { uC: { value: new THREE.Color(col) }, uA: { value: 1 }, uS: { value: new THREE.Vector2(w, h) } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform vec3 uC; uniform float uA; uniform vec2 uS;
      void main(){ vec2 p = vU*uS*1.8; vec2 r = vec2(1., 1.732); vec2 a = mod(p, r)-r*.5, b = mod(p-r*.5, r)-r*.5; vec2 g = dot(a,a) < dot(b,b) ? a : b;
        vec2 q = abs(g); float hex = smoothstep(.40, .48, max(dot(q, normalize(vec2(1.,1.732))), q.x));
        float scan = smoothstep(.25, 0., abs(fract(vU.y*.8 - uTime*.5)-.5));
        float edge = smoothstep(.25, 0., min(min(vU.x,1.-vU.x)*uS.x, min(vU.y,1.-vU.y)*uS.y));
        float n = texture2D(uNoise, p*.08 + vec2(0., -uTime*.1)).r;
        float al = (.08 + hex*(.22+.4*scan) + edge*.6 + n*.12) * uA * (.9+.1*sin(uTime*30.));
        gl_FragColor = vec4(uC*al*1.3, al*.25); }` });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.renderOrder = 5; m.userData.noReflect = true;
  return m;
}

function barrier(A, b, s) {
  const st = gateStyle(A, b), S = GATES[st], obj = new THREE.Group(), frame = new THREE.Group();
  obj.add(frame);
  let half = clamp(b.r || 1.6, 1.2, 6);
  if (b.box) { half = Math.max(b.box[0], b.box[1]); if (b.box[1] > b.box[0]) frame.rotation.y = HP; }
  // colliders often run on into the walls; the model stops at the edge of the passage
  const walk = A.camp?.walk;
  if (walk && !walk.empty) {
    const a = (b.yaw || 0) + frame.rotation.y, ux = Math.cos(a), uz = -Math.sin(a);
    const reach = (sd) => { let d = 0; while (d < half && (walk.d(b.x + ux * sd * d, b.z + uz * sd * d, 4) < 0 || A.camp.deckSet.d(b.x + ux * sd * d, b.z + uz * sd * d) < 0)) d += 0.25; return d; };
    const span = Math.max(reach(1), reach(-1));
    if (span > 0.5) half = Math.min(half, span + 0.25);
  }
  half = Math.round(clamp(half / s, 1, 12) * 4) / 4;
  const H = A.indoor && !A.cave ? 2.5 : 2.6, px = half - 0.2, w = px - 0.2, key = st + half;
  frame.add(model('posts' + key, (K) => { for (const sd of [-1, 1]) { K.push(sd * px, 0, 0); gatePost(K, st, H); K.pop(); } }));
  const lamps = (c) => model('lamp' + key + c, (K) => {
    K.mat(c, 'plain', CFX.pulse);
    for (const sd of [-1, 1]) {
      if (st === 'wood') for (const f of [-1, 1]) K.ball(sd * px, lampY(st, H), f * 0.26, 0.11, 0.14, 0.08, 8, 6);
      else K.ball(sd * px, lampY(st, H), 0, 0.14, 0.16, 0.14, 10, 7);
    }
  }, { cast: false });
  const red = lamps(S.lamp), green = lamps(S.ok); green.visible = false; frame.add(red, green);

  const parts = []; let field = null;
  if (st === 'force') { field = forceField(w * 2, H - 0.3, b.color ?? (/electric|verm_gym/.test(`${A.camp?.id} ${A.camp?.biome} ${b.name}`.toLowerCase()) ? 0xffc830 : S.acc)); field.position.y = (H - 0.3) / 2 + 0.1; frame.add(field); }
  else for (const sd of [-1, 1]) {
    const hinge = new THREE.Group(), m = model('leaf' + key, (K) => gateLeaf(K, st, w, H));
    hinge.position.x = sd * w; if (sd > 0) m.rotation.y = Math.PI;
    hinge.add(m); frame.add(hinge); parts.push({ hinge, sd });
  }
  const slide = st === 'iron';
  return {
    obj,
    reset() { red.visible = true; green.visible = false; frame.position.y = 0; if (field) { field.visible = true; field.material.uniforms.uA.value = 1; field.scale.y = 1; } for (const p of parts) { p.hinge.rotation.y = 0; p.hinge.position.x = p.sd * w; p.hinge.scale.x = 1; } },
    async clear(y) {
      const fx = fxOf(A), yaw = obj.rotation.y + frame.rotation.y, [lx, lz] = toLocal(yaw, away(b, [0, -1])), dir = lz > 0 ? 1 : -1;
      await timeline(1.25, (t) => {
        const on = t > 0.15; red.visible = !on; green.visible = on;
        const k = ease.io(clamp((t - 0.3) / 0.6, 0, 1));
        if (field) { field.material.uniforms.uA.value = (1 - k) * (t > 0.3 && t < 0.5 ? (Math.sin(t * 90) > 0 ? 1.4 : 0.4) : 1); field.scale.y = Math.max(0.01, 1 - k); }
        for (const p of parts) {
          if (slide) { p.hinge.scale.x = Math.max(0.02, 1 - k); }
          else p.hinge.rotation.y = p.sd * dir * k * 1.6 + (t < 0.3 ? Math.sin(t * 60) * 0.01 : 0);
        }
        frame.position.y = -ease.in(clamp((t - 0.9) / 0.35, 0, 1)) * (H + 0.8);
      }, [
        [0.15, () => { fx.sparkle(b.x, y + 1.3, b.z, S.ok, 14, 3); fx.flash(b.x, y + 1.3, b.z, S.ok, 1.6); }],
        [0.95, () => { for (const sd of [-1, 1]) puffs(fx, b.x + Math.cos(yaw) * sd * px * s, y, b.z - Math.sin(yaw) * sd * px * s, 0xd8d0c8, 6, 0.6, 0.6, 0.5); }],
      ]);
    },
  };
}

const KINDS = { cut: cutTree, strength: strengthRock, gate: barrier };
export const hasBlock = (kind) => !!KINDS[kind];

/** Scale that fits the shared models to a block's radius. */
function fit(b) {
  if (b.scale) return b.scale;
  if (b.kind === 'gate') return 1;
  return clamp((b.r || 1.6) / 1.8, 0.85, 1.35);
}

export function blockView(A, b) {
  const s = fit(b), v = KINDS[b.kind](A, b, s), obj = v.obj, y = A.ground(b.x, b.z);
  obj.name = 'block:' + b.id; obj.scale.setScalar(s);
  const place = () => { obj.position.set(b.x, y, b.z); obj.rotation.set(0, b.yaw || 0, 0); obj.scale.setScalar(s); v.reset(); };
  place(); A.scene.add(obj);
  let busy = null, seen = false;
  const view = {
    obj, b, y, s,
    clear() { return (busy ||= v.clear(y).finally(() => { busy = null; obj.visible = false; })); },
    reset(open) {
      if (busy) return;
      // opened by a script or a story flag while the player watches
      const P = G.player;
      if (open && seen && obj.visible && G.area === A && G.zone && P && !quiet() && Math.hypot(P.x - b.x, P.z - b.z) < 30) { view.clear(); return; }
      seen = true; obj.visible = !open; place();
    },
  };
  (A.travBlocks ||= []).push(view);
  return view;
}
