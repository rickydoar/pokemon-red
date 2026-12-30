import * as THREE from 'three';
import { Kit, FX, rgb, sag } from '../../../../hd/town/kit.js';
import { clothMat } from '../../../../hd/town/mat.js';
import { shader } from '../../../../hd/shared.js';
import { CFX } from '../../../../hd/world/civic/mat.js';
import * as c from '../../../../hd/world/civic/common.js';
import { rowboat, trawler, sailboat, buoy, piling } from '../../../../hd/world/regions/cape/boats.js';
import { gulls } from '../../../../hd/world/regions/cape/fx.js';
import { rng } from '../../../../core.js';
import { fbm, noise } from '../util.js';
import { COL, TAU, HP, Q, LANTERNS, paperLantern, torch, box, keg, ropeCoil, lifeRing, columns, boulder, spire } from './town-kit.js';

// Piers, boats, sea stacks and the far shore.

const WY = -0.9;
const PLANKS = [0xc4925e, 0xb07c4c, 0xd2a470, 0xbf9468, 0xa87850];

function flag(W, x, y, z, w, h, cols, pennant = false) {
  const F = W.cloth; F.M.identity(); F.NM.identity(); F.push(x, y, z, -0.64);
  F.mat(cols[0], 'cloth'); F.phase = F.R();
  cols.forEach((col, k) => {
    F.col(col); const v0 = k / cols.length, v1 = (k + 1) / cols.length;
    c.clothGrid(F, 8, 1, (u, v) => { const t = v0 + (v1 - v0) * v, s = pennant ? 1 - u * 0.9 : 1; return [u * w, -h / 2 + (0.5 - t) * h * s - u * u * 0.1, 0]; }, (u) => u * w * 0.12, (u) => u * w);
  });
  F.pop();
}

/** A pier running along local +Z from its landward end. */
function pier(W, deck, ry, o) {
  const [cx, cz, hx, hz] = deck.rect, along = Math.abs(Math.sin(ry)) > 0.5;
  const len = (along ? hx : hz) * 2, hw = along ? hz : hx, y = deck.y;
  const fx = Math.sin(ry), fz = Math.cos(ry), ox = cx - fx * len / 2, oz = cz - fz * len / 2;
  const wx = (a, b) => ox + a * fz + b * fx, wz = (a, b) => oz - a * fx + b * fz;
  const gy = (a, b) => W.gy(wx(a, b), wz(a, b)) - y;
  W.chunk((K, C) => {
    K.push(ox, y, oz, ry);
    const n = Math.round(len / (Q < 0.6 ? 0.6 : 0.4)), pw = len / n;
    for (let i = 0; i < n; i++) {
      K.mat(K.vary(K.pick(PLANKS), 0.08), 'wood');
      K.rbox(K.rnd(-0.03, 0.03), -0.06, (i + 0.5) * pw, hw * 2 + K.rnd(0, 0.12), 0.12, pw - 0.03, 0, K.rnd(-0.006, 0.006), 0, { b: 0.015, skip: 'y' });
    }
    K.mat(0x5a3c2a, 'wood'); K.box(0, -0.15, len / 2, hw * 2 - 0.1, 0.05, len, { b: 0 });
    K.mat(0x7a5034, 'wood'); for (const x of [-hw + 0.2, 0, hw - 0.2]) K.box(x, -0.32, len / 2, 0.2, 0.3, len, { b: 0, grain: 2 });
    // ramp where the deck meets the beach
    for (let i = 0; i < 4; i++) { const z = -0.25 - i * 0.5, g = gy(0, z); if (g > -0.12) break; K.mat(K.vary(0xb88858, 0.06), 'wood'); K.box(0, Math.max(g + 0.04, -0.1 - i * 0.1) - 0.1, z, hw * 2, 0.2, 0.48, { b: 0.02 }); }

    const bays = Math.round(len / 3.3), st = (len - 0.6) / bays, start = o.railFrom ?? 1;
    for (let i = 0; i <= bays; i++) {
      const z = 0.3 + i * st, last = i === bays, lampAt = i === start || i === bays - 2;
      K.mat(0x7a5034, 'wood'); K.box(0, -0.55, z, hw * 2 + 0.6, 0.26, 0.26, { b: 0 });
      for (const s of [-1, 1]) {
        const x = s * (hw + 0.15), top = last ? 4.6 : lampAt ? 2.8 : i >= start ? 1.05 : 0.3, r = last ? 0.26 : 0.17;
        piling(K, x, z, Math.min(-1, gy(x, z) - 0.6), top, r, WY - y);
        if (i < start) continue;
        K.mat(COL.rope, 'rope'); for (let k = 0; k < 2; k++) K.lathe(x, 0.8 + k * 0.09, z, [[r + 0.04, 0], [r + 0.04, 0.08]], 8);
        if (lampAt) {
          K.mat(COL.woodDark, 'wood'); K.box(x - s * 0.35, top - 0.15, z, 0.9, 0.12, 0.12, { b: 0 });
          K.beam([x, top - 0.7, z], [x - s * 0.45, top - 0.2, z], 0.08, 0.08, { b: 0 });
          paperLantern(K, x - s * 0.7, top - 0.6, z, 1.2, LANTERNS[i % 2]);
        }
        const gap = o.gap === i && s === o.side;
        if (i < bays && !gap) {
          K.mat(COL.rope, 'rope');
          K.tube(sag([x, 0.9, z], [x, 0.9, z + st], 0.3, 8), 0.035, 4);
          K.tube(sag([x, 0.5, z], [x, 0.5, z + st], 0.18, 6), 0.025, 3);
        }
        if (i === start + 1 && s === -o.side) { K.push(x - s * 0.05, 0.62, z + st / 2, HP); lifeRing(K, 0, 0, 0, 0.34); K.pop(); }
      }
    }
    for (const s of [-1, 1]) { const z0 = 0.3 + start * st, zm = (z0 + len) / 2; W.rect(wx(s * (hw + 0.2), zm), wz(s * (hw + 0.2), zm), 0.12, (len - z0) / 2, ry); }

    // gateway at the seaward end
    const gz = len - 0.3;
    K.mat(COL.woodDark, 'wood'); K.box(0, 4.3, gz, hw * 2 + 1.6, 0.3, 0.34, { b: 0.04 }); K.box(0, 3.75, gz, hw * 2 + 0.6, 0.16, 0.2, { b: 0.02 });
    K.mat(o.col, 'clay'); for (const s of [-1, 1]) K.rbox(0, 4.62, gz + s * 0.32, hw * 2 + 2.2, 0.12, 0.85, s * 0.4, 0, 0, { b: 0.03 });
    K.mat(COL.woodDark, 'wood'); K.box(0, 3.95, gz, 3.0, 0.75, 0.4, { b: 0.03 });
    for (const [a, text] of [[Math.PI, o.out], [0, 'CINNABAR']]) { K.push(0, 3.95, gz, a); C.label(text, 0, 0, 0.21, 2.85, 0.62, { bg: '#6a3a24', fg: '#ffe8b8' }, 112); K.pop(); }
    for (const s of [-1, 1]) {
      paperLantern(K, s * (hw - 0.45), 3.3, gz, 1.2, LANTERNS[0]);
      K.mat(COL.brass, 'plain', FX.gloss); K.ball(s * (hw + 0.15), 4.95, gz, 0.16, 0.16, 0.16, 8, 6);
      K.mat(COL.woodDark, 'wood'); K.cyl(s * (hw + 0.15), 4.5, gz, 0.06, 0.04, 1.8, 5);
      const p = K.world(s * (hw + 0.15), 6.25, gz); flag(W, p.x, p.y, p.z, 1.5, 0.6, [o.col, 0xfff0d0], true);
    }
    // steps down into the water
    K.mat(0x8a5c3c, 'wood'); for (let i = 0; i < 4; i++) K.box(0, -0.35 - i * 0.35, len + 0.25 + i * 0.4, 2.0, 0.12, 0.45, { b: 0.02 });
    for (const s of [-1, 1]) K.beam([s * 1.0, -0.1, len], [s * 1.0, -1.6, len + 1.7], 0.1, 0.25, { b: 0 });

    // side platform with cargo
    if (o.gap !== undefined) {
      const s = o.side, z0 = 0.3 + o.gap * st, px = s * (hw + 1.5);
      for (let i = 0; i < 8; i++) { K.mat(K.vary(K.pick(PLANKS), 0.07), 'wood'); K.box(px, -0.08, z0 + 0.2 + i * (st / 8), 2.8, 0.12, st / 8 - 0.03, { b: 0.01 }); }
      K.mat(0x7a5034, 'wood'); K.box(px, -0.3, z0 + st / 2, 2.8, 0.3, st, { b: 0 });
      for (const z of [z0 + 0.1, z0 + st - 0.1]) piling(K, s * (hw + 2.85), z, Math.min(-1, gy(s * (hw + 2.85), z) - 0.5), 0.6, 0.16, WY - y);
      box(K, s * (hw + 2.1), 0, z0 + 0.8, 1.0, 0.2); box(K, s * (hw + 2.1), 1.0, z0 + 0.8, 0.65, -0.3); box(K, s * (hw + 1.1), 0, z0 + 0.6, 0.7, 0.5, 0xa88058);
      keg(K, s * (hw + 2.2), 0, z0 + 2.2); keg(K, s * (hw + 2.1), 0, z0 + 2.9, 0.85, 0x9a6440); keg(K, s * (hw + 1.4), 0, z0 + 2.6, 0.9);
      ropeCoil(K, s * (hw + 0.8), 0, z0 + 1.7);
      K.mat(0x5a8a80, 'thatch'); K.ball(s * (hw + 1.2), 0.1, z0 + 1.2 + 0.0, 0.4, 0.25, 0.4, 7, 4, { wob: 0.2 });
      W.rect(wx(px, z0 + st / 2), wz(px, z0 + st / 2), 1.4, st / 2, ry);
    }
    // moored boats
    for (const [a, b, r, kind, col] of o.boats || []) {
      K.push(a, WY - y + 0.05, b, r);
      if (kind === 'trawler') trawler(K, col); else rowboat(K, col);
      K.pop();
      K.mat(COL.rope, 'rope'); K.tube(sag([Math.sign(a) * (hw + 0.15), 0.9, b - 1.5], [a, WY - y + 0.6, b - 1.2], 0.3, 6), 0.025, 3);
      W.foam.ellipse(wx(a, b), wz(a, b), kind === 'trawler' ? 1.4 : 0.8, kind === 'trawler' ? 3.3 : 2, 1.0, ry + r, 0.6);
      W.circ(wx(a, b), wz(a, b), kind === 'trawler' ? 1.6 : 1.0);
    }
    for (const [a, b, col] of [[-7, len + 10, 0xe8503a], [7, len + 10, 0x3aa860], [-9, len + 24, 0xe8503a], [9, len + 24, 0x3aa860]]) { K.push(a, WY - y, b); buoy(K, col); K.pop(); }
    K.pop();
  });
  for (let b = 0; b <= len; b += 4) W.take(wx(0, b), wz(0, b), hw + 1.5);
}

/** Small beacon tower on a rock. */
function beacon(W, K, x, z, h = 9) {
  columns(K, x, WY, z, 4, 3, { r: 0.8, col: 0x4a444c, sink: 5 });
  const y = WY + 2.6;
  K.mat(COL.white, 'plaster'); K.cyl(x, y, z, 1.7, 1.15, h, 14, { k0: 0.8 });
  K.mat(0xd8452e, 'plaster'); for (const t of [0.25, 0.6]) { const r = 1.7 - 0.55 * t; K.cyl(x, y + h * t, z, r + 0.03, r - 0.55 * 0.16 + 0.03, h * 0.16, 14, { top: false }); }
  K.mat(COL.iron, 'plain'); K.cyl(x, y + h, z, 1.7, 1.7, 0.25, 14, { bottom: true });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.rod([x + Math.cos(a) * 1.6, y + h + 0.2, z + Math.sin(a) * 1.6], [x + Math.cos(a) * 1.6, y + h + 1.0, z + Math.sin(a) * 1.6], 0.03, 0.03, 3); }
  c.hring(K, x, y + h + 1.0, z, 1.6, 0.04, 14, 3);
  K.mat(0xffc060, 'plain', FX.glow); K.cyl(x, y + h + 0.25, z, 0.8, 0.8, 1.5, 10);
  K.mat(0xd8452e, 'plain', CFX.enamel); K.lathe(x, y + h + 1.75, z, [[1.2, 0], [1.0, 0.4], [0.4, 1.0], [0, 1.5]], 12);
  W.fx.glow(x, y + h + 1, z, 5, [0.6, 0.35, 0.1], 500);
  W.foam.ellipse(x, z, 4.3, 4.3, 3);
}

function harbour(W) {
  const [east, north] = W.D.decks;
  pier(W, east, HP, { col: 0xd8452e, out: 'ROUTE 20', side: -1, gap: 3, railFrom: 2, boats: [[5.0, 15.5, 0.1, 'trawler', 0x2a8a8a], [-4.2, 16.5, -0.1, 'row', 0xe8603a]] });
  pier(W, north, Math.PI, { col: 0x2a8a8a, out: 'PALLET TOWN', side: 1, gap: 3, railFrom: 2, boats: [[-4.0, 15, 0.15, 'row', 0x3a7ac0], [6.5, 17, 0.4, 'row', 0xf0a030]] });

  W.chunk((K) => {
    // cargo and a net rack by the east landing
    const put = (x, z, r, fn, ry = 0) => { if (!W.ok(x, z, r, { wall: 0.5 })) return; W.at(x, z, ry, fn); W.circ(x, z, r); W.take(x, z, r + 0.5); };
    put(66, 15.5, 1.2, () => { box(K, 0, 0, 0, 1.1, 0.2); box(K, 0.1, 1.1, 0, 0.7, 0.7); box(K, 1.1, 0, 0.4, 0.8, -0.3); keg(K, -1.0, 0, 0.5); keg(K, -0.6, 0, -0.8, 0.9); });
    put(65, 29.5, 1.0, () => { keg(K, 0, 0, 0); keg(K, 0.8, 0, 0.2, 0.9); ropeCoil(K, -0.8, 0, 0.3, 1.3); });
    put(68, 11, 1.2, () => {
      K.mat(COL.wood, 'wood'); for (const s of [-1.6, 1.6]) K.cyl(s, -0.3, 0, 0.08, 0.07, 2.6, 6); K.rod([-1.7, 2.2, 0], [1.7, 2.2, 0], 0.06, 0.06, 5);
      K.mat(0x6a8a80, 'rope');
      for (let i = 0; i <= 10; i++) { const x = -1.5 + i * 0.3; K.rod([x, 2.2, 0], [x, 0.6 + 0.2 * Math.sin(i), 0.1], 0.012, 0.012, 3, { top: false }); }
      for (let j = 1; j < 6; j++) K.tube(sag([-1.5, 2.2 - j * 0.28, 0.05], [1.5, 2.2 - j * 0.28, 0.05], 0.1, 4), 0.012, 3);
      for (let i = 0; i < 5; i++) { K.mat(i % 2 ? 0xfff0e0 : 0xf06a3a, 'plain', FX.gloss); K.ball(-1.2 + i * 0.6, 2.05, 0.1, 0.12, 0.12, 0.12, 6, 4); }
    }, 1.2);
    // beached rowboat
    put(70, 6, 1.4, () => { K.push(0, 0.25, 0, 0, 0.05, 0.15); rowboat(K, 0x3aa860); K.pop(); }, 0.6);
    // lookout on the north shore
    const [lx, lz] = [45, -80];
    if (W.ok(lx, lz, 1.5)) {
      W.at(lx, lz, Math.PI + 0.3, () => {
        K.mat(COL.basalt, 'stone'); K.cyl(0, -0.5, 0, 1.6, 1.5, 0.8, 10);
        K.mat(COL.brass, 'plain', FX.gloss); K.cyl(0, 0.3, 0, 0.08, 0.06, 1.1, 6);
        K.rod([0, 1.4, -0.4], [0, 1.6, 0.5], 0.1, 0.15, 8, { bottom: true });
      });
      W.circ(lx, lz, 0.5); W.take(lx, lz, 2);
    }
    put(25, -79, 1.0, () => { box(K, 0, 0, 0, 0.9, 0.4); keg(K, 0.9, 0, 0.3); ropeCoil(K, -0.9, 0, 0.2, 1.2); });
    for (const [x, z] of [[29.5, -85.5], [38.5, -85.5], [67.5, 18.6], [67.5, 25.4]]) {
      if (!W.clearOf(x, z, 0)) continue;
      const f = W.at(x, z, 0, () => torch(K, 2.3)); W.fx.fire(f.x, f.y, f.z, 0.7); W.circ(x, z, 0.15); W.take(x, z, 0.8);
    }
    beacon(W, K, 62, -112, 10);
  }, 400);
}

function stacks(W) {
  W.chunk((K) => {
    const list = [[-118, -70, 5, 14], [-112, -40, 3, 7], [-95, -128, 5, 16], [-60, -155, 4, 10], [-5, -150, 3.5, 9], [-104, 10, 3, 6], [-92, 52, 3.5, 7], [-40, 82, 3, 5], [10, 86, 2.5, 4], [92, -30, 3.5, 8], [70, -62, 3, 6], [98, -8, 2.2, 4]];
    list.forEach(([x, z, r, h], i) => {
      if (W.coast(x, z) < 4 || W.D.surfSet.d(x, z, 10) < r + 3) return;
      if (i % 2) columns(K, x, WY, z, r, h, { r: 0.9, col: 0x4a444c, sink: 5 });
      else { spire(K, x, WY - 2, z, r, h + 2, 0x4e4850); spire(K, x + r * 0.9, WY - 2, z + r * 0.4, r * 0.6, h * 0.6, 0x463f48); boulder(K, x - r, WY - 0.5, z - r * 0.5, r * 0.6, r * 0.6, r * 0.6, 0x4a444c); }
      W.foam.ellipse(x, z, r * 1.1, r * 1.1, 3.5);
    });
  }, 500);
}

function sails(W) {
  // two sailboats circling far out, each a single double-sided mesh
  for (const [cx, cz, rx, rz, sp, ph, a, b] of [[170, 60, 40, 70, 3, 0.5, 0xe85a44, 0x2c5c9a], [-60, 170, 90, 30, -3, 2, 0xf0a030, 0x2a8a8a]]) {
    const K = new Kit(ph * 10); sailboat(K, K, a, b);
    const m = new THREE.Mesh(K.geometry(), clothMat()); K.release();
    m.scale.setScalar(1.6); W.group.add(m);
    const dir = Math.sign(sp), om = sp / ((rx + rz) / 2);
    const f = (dt, t) => { const q = ph + t * om; m.position.set(cx + Math.cos(q) * rx, WY + 0.1 + Math.sin(t + ph) * 0.1, cz + Math.sin(q) * rz); m.rotation.set(0, Math.atan2(-Math.sin(q) * rx * dir, Math.cos(q) * rz * dir), 0.06 * dir, 'YXZ'); };
    f(0, 0); W.anim(f);
  }
}

// ---------------- far shore ----------------
/** Hazy silhouettes: the Kanto mainland to the north and the Seafoam twins to the east. */
function farShore(W) {
  const P = [], Cc = [], I = [];
  const v = (x, y, z, col, k = 1) => { const q = rgb(col); P.push(x, y, z); Cc.push(q[0] * k, q[1] * k, q[2] * k); return P.length / 3 - 1; };
  const R = rng(12);
  // A ridge seen from the island: a strip of columns with a lit and a shaded face.
  const ridge = (cx, cz, width, height, seed, o = {}) => {
    const n = o.n ?? 60, ang = Math.atan2(cx, cz), tx = Math.cos(ang), tz = -Math.sin(ang), nx = -Math.sin(ang), nz = -Math.cos(ang);
    const rows = 5; let prev = -1;
    for (let i = 0; i <= n; i++) {
      const u = i / n, s = (u - 0.5) * width, env = o.env ? o.env(u) : Math.pow(Math.sin(u * Math.PI), 0.7);
      const h = height * env * (0.55 + 0.9 * fbm(u * (o.f ?? 6) + seed, seed, 4));
      const base = P.length / 3;
      for (let j = 0; j <= rows; j++) {
        const t = j / rows, d = (1 - t) * (o.depth ?? 120) + (noise(u * 20 + seed, j) - 0.5) * 30;
        const x = cx + tx * s + nx * d, z = cz + tz * s + nz * d, y = j === 0 ? -8 : h * Math.pow(t, 1.3);
        let col = t < 0.3 ? o.low ?? 0x6a9a70 : o.high ?? 0x7a8aa0;
        if (o.snow && t > 0.7 && h > height * 0.6) col = 0xf4f8ff;
        if (j === 0) col = o.shore ?? 0xd8c8a8;
        const lit = 0.8 + 0.35 * noise(u * 14 + seed * 3, t * 2);
        v(x, y, z, col, lit);
      }
      if (prev >= 0) for (let j = 0; j < rows; j++) { const a = prev + j, b = base + j; I.push(a, b, b + 1, a, b + 1, a + 1); }
      prev = base;
    }
    return (u, d = 100) => { const s = (u - 0.5) * width; return [cx + tx * s + nx * d, cz + tz * s + nz * d]; };
  };
  const hut = (x, z, s, roof) => {
    const q = (pts, col, k) => { const ids = pts.map((p) => v(...p, col, k)); for (let i = 1; i < ids.length - 1; i++) I.push(ids[0], ids[i], ids[i + 1]); };
    const w = s, h = s * 0.8;
    q([[x - w, 0, z], [x + w, 0, z], [x + w, h, z], [x - w, h, z]], 0xfff4e4, 1.1);
    q([[x + w, 0, z], [x + w, 0, z - w * 1.5], [x + w, h, z - w * 1.5], [x + w, h, z]], 0xfff4e4, 0.8);
    q([[x - w * 1.2, h, z + 1], [x + w * 1.2, h, z + 1], [x, h + s, z + 1]], roof, 1.1);
    q([[x + w * 1.2, h, z + 1], [x + w * 1.2, h, z - w * 1.5], [x, h + s, z - w * 1.5], [x, h + s, z + 1]], roof, 0.85);
  };
  // mainland
  ridge(-150, -1150, 2200, 300, 3, { n: 80, f: 9, low: 0x7a90b0, high: 0x8a98b8, snow: true, depth: 200 });
  ridge(500, -1000, 1100, 110, 8, { n: 50, low: 0x6a9a78, high: 0x7a9a88 });
  ridge(-600, -980, 900, 120, 5, { n: 50, low: 0x6a9a78, high: 0x8090a0 });
  const shoreAt = ridge(60, -700, 700, 70, 11, { n: 50, f: 5, low: 0x5a9a58, high: 0x6aa860, depth: 80 });
  // Pallet Town on the near shore
  for (let i = 0; i < 9; i++) { const [x, z] = shoreAt(0.4 + i * 0.025 + R() * 0.01, 70 + R() * 15); hut(x, z, 9 + R() * 4, i % 3 ? 0xd8503a : 0x4a70c0); }
  { const [x, z] = shoreAt(0.66, 60); hut(x, z, 16, 0x8a8a9a); }
  // a lighthouse on the point
  { const [x, z] = shoreAt(0.2, 80); const a = v(x - 4, 0, z, 0xffffff), b = v(x + 4, 0, z, 0xffffff, 0.8), c2 = v(x + 2.5, 40, z, 0xffffff, 0.8), d = v(x - 2.5, 40, z, 0xffffff); I.push(a, b, c2, a, c2, d);
    const e = v(x - 3.5, 40, z, 0xd8452e), f = v(x + 3.5, 40, z, 0xd8452e), g = v(x, 48, z, 0xd8452e); I.push(e, f, g); }
  // Seafoam twins to the east
  const twin = (u) => Math.max(Math.max(0, 1 - Math.abs(u - 0.35) / 0.22), Math.max(0, 1 - Math.abs(u - 0.68) / 0.2) * 0.85);
  ridge(1000, -150, 520, 150, 21, { n: 50, env: (u) => Math.pow(twin(u), 1.1) * 1.1, low: 0x8aa0b8, high: 0xa8c0d8, snow: true, shore: 0xc8d8e8 });
  // low islets elsewhere
  ridge(-1000, 300, 400, 50, 31, { n: 30 }); ridge(300, 1050, 500, 60, 41, { n: 30 }); ridge(-500, 950, 300, 35, 51, { n: 24 });

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, vertexColors: true,
    vertexShader: 'varying vec3 vC; varying vec3 vW; void main(){ vC = color; vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vC; varying vec3 vW;
      void main(){
        vec3 d = vW - cameraPosition; float L = length(d);
        float s = pow(max(dot(d/L, uSunDir), 0.), 6.);
        vec3 haze = uFogCol + uSunCol*s*.25;
        vec3 c = vC*(uAmbSky*.9 + uSunCol*.75);
        float f = clamp(.12 + L/3200., 0., .7) + (1. - smoothstep(0., 40., vW.y))*.18;
        gl_FragColor = vec4(hdDim(mix(c, haze, min(f, .92))), 1.);
      }`,
  }));
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.name = 'cin-farshore'; m.userData.keep = true;
  W.group.add(m);
}

export function buildCoast(W) {
  harbour(W); stacks(W); sails(W); farShore(W);
  W.group.add(gulls([[80, 16, 22, 14, 5], [34, 14, -100, 12, 4], [0, 18, 70, 20, 4], [64, 14, 55, 10, 3]]));
}
