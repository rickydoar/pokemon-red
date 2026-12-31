import { F, mix, mul, archPts, roundRect, PI } from './kit.js';
import { gothic } from './dress.js';
import * as art from './art.js';

// Doorways, thresholds and stairs. Local +z points into the room; the wall face is z = 0.

const BRASS = 0xe0aa48, IRON = 0x3a3e4c;
const LOOK = {
  room: { shape: 'rect', frame: (S) => S.trim, leaf: (S) => mul(S.wains, 0.95), tex: 'wood', step: (S) => S.floor, stepTex: 'wood', rail: (S) => S.trim, mat: (S) => [S.accent, 0xf4e4c4] },
  gym: { shape: 'arch', frame: (S) => S.trim, leaf: (S) => mul(S.accent, 0.7), tex: 'stone', step: (S) => S.floor, stepTex: 'stone', rail: (S) => S.accent2, metal: 1, mat: (S) => [S.accent, 0xfff4e0], wide: 3.0 },
  ship: { shape: 'round', frame: (S) => S.wains, leaf: (S) => mix(S.wains, 0xffffff, 0.1), tex: 'wood', step: (S) => S.floor, stepTex: 'wood', rail: () => BRASS, metal: 1, mat: (S) => [S.trim, 0xf0d080] },
  hideout: { shape: 'chamfer', frame: () => 0x3a3c48, leaf: () => 0x6a7084, tex: 'plain', fx: F.metal, step: () => 0x6a6e7c, stepTex: 'plain', rail: (S) => S.accent2, metal: 1, slide: 1, mat: (S) => [0x2a2c36, S.accent2] },
  tower: { shape: 'gothic', frame: (S) => mix(S.wall, 0xffffff, 0.2), leaf: () => 0x4a3a48, tex: 'stone', leafTex: 'planks', step: (S) => S.wall, stepTex: 'stone', rail: (S) => mul(S.wall, 0.8), mat: (S) => [S.trim, 0xc8b8f0] },
  office: { shape: 'rect', frame: () => 0x8a94a8, leaf: () => 0xb8c4d4, tex: 'plain', fx: F.metal, step: () => 0xc8ccd4, stepTex: 'stone', rail: () => 0xb8c0cc, metal: 1, slide: 1, glass: 1, mat: (S) => [S.trim, 0xffffff] },
  mansion: { shape: 'arch', frame: (S) => S.trim, leaf: (S) => S.wains, tex: 'wood', step: (S) => S.floor, stepTex: 'wood', rail: (S) => S.trim, mat: (S) => [S.accent, S.accent2], wide: 2.6 },
};
const doorLook = (S) => LOOK[S.kind] || LOOK.room;

function outline(shape, w, h) {
  if (shape === 'arch') return archPts(w, h, Math.min(w / 2, h * 0.4), 12);
  if (shape === 'gothic') return gothic(w, h);
  if (shape === 'round') return roundRect(w, h, 0.4, 4).map(([x, y]) => [x, y + h / 2]);
  if (shape === 'chamfer') { const c = 0.45; return [[-w / 2, 0], [w / 2, 0], [w / 2, h - c], [w / 2 - c, h], [-w / 2 + c, h], [-w / 2, h - c]]; }
  return [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
}
/** Height of the straight part of an opening. */
const jamb = (shape, w, h) => (shape === 'arch' ? h - Math.min(w / 2, h * 0.4) : shape === 'gothic' ? h - w * 0.74 : shape === 'chamfer' ? h - 0.45 : shape === 'round' ? h - 0.3 : h);

export function doorSize(S, H) { const L = doorLook(S); const w = L.wide || 2.3; return { w, h: Math.min(H - 0.5, L.shape === 'gothic' ? 3.9 : L.shape === 'arch' ? 3.7 : 3.1) }; }

function frame(K, S, L, w, h, t = 0.28, d = 0.3) {
  const col = L.frame(S), fx = L.fx || 0;
  K.m(col, fx, L.tex);
  const o = outline(L.shape, w + t * 2, h + t);
  K.extrude(o, 0, d * 0.6, { back: false, b: 0.04 });
  // raised moulding around the opening
  const inner = outline(L.shape, w + t * 0.7, h + t * 0.35);
  const path = L.shape === 'round' ? inner : [...inner.slice(1), inner[0]];
  K.m(L.metal && !L.fx ? L.rail(S) : mix(col, 0xffffff, 0.12), L.metal ? F.metal : 0, L.metal ? 'plain' : L.tex);
  K.tube(path.map(([x, y]) => [x, y, d * 0.62]), t * 0.28, 6);
  if (L.shape === 'arch' || L.shape === 'gothic') { K.m(mix(col, 0xffffff, 0.2), 0, L.tex); K.extrude([[-0.16, h - 0.05], [0.16, h - 0.05], [0.24, h + t + 0.12], [-0.24, h + t + 0.12]], 0, d * 0.9, { back: false }); }
  for (const s of [-1, 1]) { K.m(mul(col, 0.85), fx, L.tex); K.box(s * (w / 2 + t / 2), 0.2, d * 0.45, t + 0.14, 0.4, d * 0.9, { b: 0.03 }); }
}

function leaf(K, S, L, w, h, s) {
  // one leaf spanning x 0..w*s
  const cx = (s * w) / 2, col = L.leaf(S);
  K.m(col, L.fx || 0, L.leafTex || L.tex); K.box(cx, h / 2, 0, w, h, 0.1, { b: 0.02, ao: 0.15 });
  for (const f of [-1, 1]) {
    const z = f * 0.055;
    if (L.glass) { K.m(0x9ac8e8, F.glass); K.box(cx, h * 0.55, z, w - 0.24, h * 0.75, 0.01, { b: 0 }); K.m(S.trim, F.gloss); K.box(cx, 1.1, z * 1.2, w - 0.24, 0.12, 0.01, { b: 0 }); }
    else if (L.slide) { K.m(S.trim, F.gloss); K.box(cx, h * 0.62, z, w, 0.3, 0.012, { b: 0 }); K.m(S.accent2, F.hazard); K.box(cx, 0.2, z, w, 0.3, 0.012, { b: 0 }); K.m(0x22242c); K.box(cx, h * 0.35, z, w * 0.6, 0.05, 0.012, { b: 0 }); }
    else {
      K.m(mul(col, 0.75), 0, 'wood');
      K.box(cx, h * 0.27, z, w * 0.66, h * 0.32, 0.02, { b: 0.008 });
      if (S.kind === 'ship') { K.m(BRASS, F.metal); K.torus(cx, h * 0.7, z, w * 0.22, 0.04, 14, 4); K.m(0x80b8e0, F.glass); K.push(cx, h * 0.7, 0, f < 0 ? PI : 0); K.disc(0, 0, 0.04, w * 0.2, 0.02, 14, { b: 0 }); K.pop(); }
      else K.box(cx, h * 0.7, z, w * 0.66, h * 0.36, 0.02, { b: 0.008 });
      K.m(BRASS, F.metal); K.ball(s * (w - 0.14), 1.1, z * 1.8, 0.05);
    }
  }
}

function mat(B, S, L, z, w = 2.2) {
  const [a, b] = L.mat(S);
  B.K.m(mul(a, 0.7), F.cloth, 'cloth'); B.K.box(0, 0.015, z, w + 0.04, 0.03, 1.24, { b: 0.01, skip: 'y' });
  B.flat(B.art('mat', 256, 144, art.doormat(a, b)), 0, 0.035, z, w, 1.2);
}

const beyond = (S, out) => (out ? 0xffe8c0 : S.kind === 'tower' ? 0x9070e0 : S.kind === 'hideout' ? 0xff6050 : S.kind === 'mansion' ? 0xc88a50 : S.kind === 'office' ? 0xc0d8ff : 0xffc880);

/**
 * Doorway in a wall. `lock` is a kit for the closed leaves, shown only while the way is shut.
 */
export function doorway(B, S, { H, out, reach, lock, label }) {
  const L = doorLook(S), K = B.K, { w, h } = doorSize(S, H), col = beyond(S, out);
  frame(K, S, L, w, h);
  const o = outline(L.shape, w, h);
  if (out && (S.kind === 'room' || S.kind === 'ship' || S.kind === 'office' || S.kind === 'gym')) {
    const v = S.view || (S.kind === 'ship' ? 'sea' : S.kind === 'office' ? 'city' : 'meadow');
    B.decalPoly(B.art('door-' + v, 192, 256, art.VIEW[v] || art.VIEW.meadow), o, 0.19, 2, 1.35);
  } else { K.e(col, out ? 0.9 : 0.55, F.portal); B.pane(o, 0.19); }
  const jh = jamb(L.shape, w, h);
  // open leaves
  if (!L.slide) for (const s of [-1, 1]) { K.push(s * w / 2, 0, 0.22, s * (PI / 2 - 0.35)); leaf(K, S, L, w / 2 - 0.02, jh, -s); K.pop(); }
  else {
    K.m(0x22242c, F.metal); for (const s of [-1, 1]) K.box(s * (w / 2 + 0.02), jh / 2, 0.22, 0.12, jh, 0.12, { b: 0.01 });
    K.e(0x50e080, 1.2); K.box(w / 2 + 0.55, 1.4, 0.06, 0.16, 0.24, 0.1, { b: 0.01 });
  }
  if (lock) {
    lock.m(mul(L.leaf(S), 0.6), L.fx || 0, L.leafTex || L.tex); lock.extrude(o, 0.2, 0.24, { back: false, b: 0 });
    for (const s of [-1, 1]) { lock.push(s * w / 2, 0, 0.3); leaf(lock, S, L, w / 2, jh, -s); lock.pop(); }
    padlock(lock, 0, 1.3, 0.42);
  }
  // threshold
  K.m(L.step(S), 0, L.stepTex); K.box(0, 0.03, 0.25, w + 0.3, 0.06, 0.5, { b: 0.02 });
  if (!label && S.kind === 'office' && out && h + 0.9 < H) { K.m(0x30343c); K.box(0, h + 0.55, 0.08, 1.0, 0.42, 0.14); B.decal(B.art('exit', 192, 80, art.exitSign), 0, h + 0.55, 0.155, 0.92, 0.36, 1, 1.3); }
  else if (label && h + 1.0 < H) { K.m(L.frame(S), L.fx || 0, L.tex); K.box(0, h + 0.68, 0.08, 2.6, 0.5, 0.14); B.decal(B.art('dl' + label, 512, 96, art.plaque(label.toUpperCase())), 0, h + 0.68, 0.155, 2.5, 0.42, 1, 0.9); }
  mat(B, S, L, Math.max(1.2, reach));
  B.card([[-w / 2, 0.05, 0.3], [w / 2, 0.05, 0.3], [w / 2 + 0.8, 0.05, 3.6], [-w / 2 - 0.8, 0.05, 3.6]], col, 1, out ? 0.22 : 0.14);
  B.light(0, 1.8, 1.2, col, (out ? 0.8 : 0.5) * Math.max(0.7, B.lampK), 6);
  B.halo(0, h * 0.5, 0.5, w * 0.9, col, out ? 0.18 : 0.1);
}

function padlock(K, x, y, z) {
  K.m(0xd8a040, F.metal); K.box(x, y, z, 0.36, 0.3, 0.12, { b: 0.03 }); K.torus(x, y + 0.15, z, 0.12, 0.03, 10, 5, PI);
  K.e(0xff4030, 1.2); K.ball(x, y, z + 0.07, 0.05, 0.05, 0.02, 8, 5);
}

/** Exit through a low front wall. */
export function threshold(B, S, { low, th, reach, lock, ground = -0.5 }) {
  const L = doorLook(S), K = B.K, w = 2.8;
  K.m(L.step(S), 0, L.stepTex); K.box(0, -0.2, -th / 2, w, 0.42, th + 0.1, { b: 0.02 });
  for (let i = 0; i < 2; i++) { const y = -0.16 - i * 0.16; if (y < ground) break; K.box(0, (y + ground) / 2, -th - 0.25 - i * 0.4, w + 0.3 + i * 0.3, y - ground, 0.45, { b: 0.03 }); }
  for (const s of [-1, 1]) {
    const x = s * (w / 2 + 0.22), ph = Math.max(1.0, low + 0.5);
    K.m(L.frame(S), L.fx || 0, L.tex); K.box(x, (ph + ground) / 2, -th / 2, 0.44, ph - ground, th + 0.14, { b: 0.04, ao: 0.2 });
    K.m(mix(L.frame(S), 0xffffff, 0.2), L.fx || 0, L.tex); K.box(x, ph + 0.05, -th / 2, 0.56, 0.12, th + 0.26, { b: 0.03 });
    K.m(BRASS, F.metal); K.cyl(x, ph + 0.1, -th / 2, 0.1, 0.08, 0.08, 8);
    K.e(S.lamp, 0.9, F.lamp); K.ball(x, ph + 0.32, -th / 2, 0.15, 0.16, 0.15, 10, 8, { ao: 0 });
    B.halo(x, ph + 0.32, -th / 2, 0.7, S.lamp, 0.25);
  }
  mat(B, S, L, Math.max(0.8, reach));
  if (lock) barrier(lock, w, -th / 2);
}

function barrier(K, w, z) {
  K.m(0xc83a30, F.gloss); for (const y of [0.5, 0.9]) K.box(0, y, z, w, 0.14, 0.1, { b: 0.02 });
  K.m(0xf0f0f0); for (let i = -2; i <= 2; i++) K.box(i * w * 0.2, 0.9, z, 0.18, 0.15, 0.11, { b: 0 });
  padlock(K, 0, 0.7, z + 0.12);
}

/** Free-standing gate for a portal away from any wall. */
export function gate(B, S, { out, lock }) {
  const L = doorLook(S), K = B.K, w = 2.6, h = 3.2, col = beyond(S, out);
  for (const s of [-1, 1]) {
    K.m(L.frame(S), L.fx || 0, L.tex); K.box(s * (w / 2 + 0.2), h / 2, -0.6, 0.4, h, 0.5, { b: 0.05, ao: 0.2 });
    K.m(mul(L.frame(S), 0.8), L.fx || 0, L.tex); K.box(s * (w / 2 + 0.2), 0.2, -0.6, 0.6, 0.4, 0.7, { b: 0.04 });
  }
  K.m(L.frame(S), L.fx || 0, L.tex); K.box(0, h + 0.2, -0.6, w + 1.2, 0.45, 0.6, { b: 0.05 });
  K.m(L.rail(S), L.metal ? F.metal : 0, 'wood'); K.box(0, h - 0.06, -0.6, w + 0.2, 0.1, 0.64, { b: 0.02 });
  K.e(col, 0.6, F.portal); K.quadUV([0, 0, 1, 1], 0, h / 2, -0.6, w, h); K.push(0, 0, -0.61, PI); K.quadUV([0, 0, 1, 1], 0, h / 2, 0, w, h); K.pop();
  mat(B, S, L, 0.3);
  B.light(0, 1.8, 0.4, col, 0.7 * Math.max(0.7, B.lampK), 6); B.halo(0, 1.6, -0.4, 2.2, col, 0.15);
  if (lock) barrier(lock, w, -0.5);
}

function railing(K, S, L, x, z0, y0, z1, y1, n = 5) {
  const col = L.rail(S);
  K.m(col, L.metal ? F.metal : 0, L.metal ? 'plain' : L.stepTex === 'stone' ? 'stone' : 'wood');
  K.beam([x, y0 + 0.95, z0], [x, y1 + 0.95, z1], 0.09, 0.09, { b: 0.02 });
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t, big = i === 0 || i === n;
    K.box(x, y + 0.47, z, big ? 0.16 : 0.05, 0.95, big ? 0.16 : 0.05, { b: big ? 0.02 : 0 });
    if (big) { K.m(L.metal ? col : BRASS, F.metal); K.ball(x, y + 1.04, z, 0.1); K.m(col, L.metal ? F.metal : 0, L.metal ? 'plain' : 'wood'); }
  }
}

/** Stairs climbing away from the room, from z0 (front) back to z1. */
export function stairsUp(B, S, { H, z0, z1, wall, lock, w = 2.6, squat = false, upper }) {
  const L = doorLook(S), K = B.K, len = z0 - z1, n = Math.max(4, Math.round(len / 0.36)), rise = Math.min(0.24, (squat ? 0.9 : Math.max(0.8, H - 1.8)) / n), run = len / n;
  const top = n * rise, col = L.step(S), carpet = S.kind === 'mansion' || S.kind === 'ship' || S.kind === 'room' || S.kind === 'gym';
  for (let i = 0; i < n; i++) {
    const y = (i + 1) * rise, z = z0 - (i + 0.5) * run;
    K.m(mul(col, 0.85), 0, L.stepTex); K.box(0, y / 2 - 0.02, z, w, y - 0.04, run, { b: 0, skip: 'yz', ao: 0.3 });
    K.m(mix(col, 0xffffff, 0.1), L.fx ? F.metal : 0, L.stepTex); K.box(0, y - 0.03, z + 0.02, w + 0.04, 0.06, run + 0.04, { b: 0.015 });
    if (carpet) { K.m(S.kind === 'ship' ? S.trim : S.accent, F.cloth, 'cloth'); K.box(0, y + 0.008, z + 0.02, w * 0.6, 0.016, run + 0.05, { b: 0 }); K.box(0, y - rise / 2, z + run / 2 + 0.012, w * 0.6, rise, 0.016, { b: 0 }); }
    else if (S.kind === 'hideout') { K.m(S.accent2); K.box(0, y + 0.005, z + run / 2 - 0.03, w, 0.012, 0.06, { b: 0 }); }
    else if (S.kind === 'office' || S.kind === 'tower') { K.e(S.kind === 'tower' ? S.accent : 0x80c0ff, 0.8, F.soft); K.box(0, y - 0.08, z + run / 2 + 0.01, w * 0.8, 0.025, 0.01, { b: 0 }); }
  }
  for (const s of [-1, 1]) {
    K.m(mul(L.frame(S), 0.9), L.fx || 0, L.tex);
    K.push(s * (w / 2 + 0.08), 0, 0, -PI / 2); K.extrude([[z0 + 0.05, 0], [z0 + 0.05, rise + 0.1], [z1 + run, top + 0.1], [z1, top + 0.1], [z1, 0]], -0.08, 0.08, { b: 0.02 }); K.pop();
    railing(K, S, L, s * (w / 2 + 0.08), z0 - 0.1, rise, z1 + 0.2, top, Math.max(3, n >> 1));
  }
  const c = beyond(S, false);
  if (squat) {
    K.e(c, 0.8, F.soft); K.box(0, top + 0.01, z1 + run / 2, w * 0.8, 0.02, run * 0.6, { b: 0 });
    B.halo(0, top + 0.4, z1 + 0.3, 1.6, c, 0.2);
  } else if (wall) {
    upper?.();
    const dh = Math.max(1.4, Math.min(2.6, H - top - 0.25));
    K.push(0, top, z1); frame(K, S, L, w - 0.4, dh, 0.2, 0.2); K.e(c, 0.6, F.portal); B.pane(outline(L.shape, w - 0.4, dh), 0.13); K.pop();
  } else {
    K.m(mul(col, 0.7), 0, L.stepTex); K.box(0, top / 2, z1 - 0.06, w + 0.3, top, 0.1);
    upper?.();
    K.m(L.frame(S), L.fx || 0, L.tex);
    for (const s of [-1, 1]) K.box(s * (w / 2 + 0.08), top + 1.2, z1 + 0.1, 0.24, 2.4, 0.24);
    K.box(0, top + 2.5, z1 + 0.1, w + 0.6, 0.3, 0.34);
    K.e(c, 0.5, F.portal); K.quadUV([0, 0, 1, 1], 0, top + 1.18, z1 + 0.05, w, 2.35);
    K.m(mul(col, 0.7), 0, L.stepTex); K.box(0, top + 1.2, z1 - 0.06, w + 0.3, 2.4, 0.1);
  }
  B.light(0, top + 1.2, z1 + 1, c, 0.7 * Math.max(0.7, B.lampK), 6); if (!squat) B.halo(0, top + 1, z1 + 0.4, 1.6, c, 0.15);
  if (lock) barrier(lock, w, z0 + 0.1);
  return top;
}

/** Stairwell sinking into the floor between z0 (front) and z1. */
export function stairsDown(B, S, { z0, z1, lock, w = 2.6 }) {
  const L = doorLook(S), K = B.K, len = z0 - z1, n = Math.max(5, Math.round(len / 0.34)), rise = 0.26, run = len / n, depth = n * rise, col = L.step(S);
  const c = beyond(S, false);
  for (let i = 0; i < n; i++) {
    const y = -(i + 1) * rise, z = z0 - (i + 0.5) * run, k = 1 - (i / n) * 0.75;
    K.m(mul(col, k), 0, L.stepTex); K.box(0, y - 0.2, z, w, 0.4, run, { b: 0.01, skip: 'y' });
    if (S.kind === 'hideout' || S.kind === 'office' || S.kind === 'tower') { K.e(mul(S.kind === 'hideout' ? S.accent : S.kind === 'tower' ? S.accent : 0x80c0ff, k), 0.9, F.soft); K.box(0, y + 0.005, z + run / 2 - 0.04, w * 0.8, 0.01, 0.05, { b: 0 }); }
    else if (S.kind !== 'gym') { K.m(mul(S.kind === 'ship' ? S.trim : S.accent, k), F.cloth, 'cloth'); K.box(0, y + 0.006, z, w * 0.6, 0.012, run, { b: 0 }); }
  }
  K.m(mul(L.frame(S), 0.8), 0, L.tex);
  for (const s of [-1, 1]) K.face([[s * w / 2, 0, z0], [s * w / 2, 0, z1], [s * w / 2, -depth - 0.5, z1], [s * w / 2, -depth - 0.5, z0]], [-s, 0, 0], [0.9, 0.9, 0.2, 0.2]);
  K.face([[-w / 2, 0, z0], [w / 2, 0, z0], [w / 2, -0.5, z0], [-w / 2, -0.5, z0]], [0, 0, -1]);
  K.e(c, 0.7, F.pit); K.quadUV([0, 1, 1, 0], 0, -depth / 2 - 0.25, z1, w, depth + 0.5);
  // curb and rails
  K.m(L.frame(S), L.fx || 0, L.tex);
  for (const s of [-1, 1]) K.box(s * (w / 2 + 0.1), 0.06, (z0 + z1) / 2, 0.2, 0.14, len + 0.2, { b: 0.03 });
  K.box(0, 0.06, z1 - 0.1, w + 0.4, 0.14, 0.2, { b: 0.03 });
  for (const s of [-1, 1]) railing(K, S, L, s * (w / 2 + 0.1), z0 - 0.1, 0.1, z1 - 0.1, 0.1, 4);
  K.push(0, 0, z1 - 0.1, PI / 2); railing(K, S, L, 0, -w / 2 - 0.1, 0.1, w / 2 + 0.1, 0.1, 4); K.pop();
  B.halo(0, -depth * 0.6, z1 + 0.6, 1.8, c, 0.25); B.light(0, 0.8, (z0 + z1) / 2, c, 0.6 * Math.max(0.7, B.lampK), 5);
  if (lock) barrier(lock, w, z0 + 0.1);
}
