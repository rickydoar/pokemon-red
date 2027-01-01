import * as THREE from 'three';
import { G } from '../../../../../state.js';
import { anim, ease, rng, rand, clock } from '../../../../../core.js';
import { mul } from '../../../../../hd/town/kit.js';
import { has } from '../../shared.js';
import { dirOf, segD } from './plan.js';
import { K2 } from './mats.js';
import { PAL, stone, metal, chan, crest, star, surf, boulder, bowl, rubble, loft, ngon } from './kit.js';

// Strength puzzles: boulders, grooves, pressure plates and the barriers they open.

const PI = Math.PI, TAU = PI * 2, OCT = { a0: PI / 8, crease: 0.95 };
const SOCKET = 1.6, GATE_H = 4.2;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clampTo = (v, m) => Math.max(-m, Math.min(m, v));
const quiet = () => clock.skip || G.noRender;
const fx = (A) => (quiet() ? null : A.fx);

/** A chunky trial boulder: a chiselled monolith bound with bronze and marked on its crown. */
export function trialBoulder(K, ch = -1, s = 1, seed = 1) {
  const R = rng(seed * 97), n = 8, rot = PI / 8 + (R() - 0.5) * 0.3;
  const ol = ngon(n, rot).map(([u, v]) => { const k = 0.93 + R() * 0.12; return [u * k, v * k]; });
  const prof = [[-0.1, 0.86, 0.55], [0.3, 1.14, 0.72], [0.95, 1.22, 0.92], [1.45, 1.08, 1.05], [1.78, 0.74, 1.15]];
  const at = (y) => { for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) { const [y0, r0] = prof[i - 1], [y1, r1] = prof[i]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); } return prof[prof.length - 1][1]; };
  const o = { chamfer: 0.12, fold: 0.97 };
  K.push(0, 0, 0, 0, 0, 0, s);
  surf(K, 0xb8a894, K2.rock, 0.7);
  loft(K, ol, prof.map(([y, r, k]) => ({ y, s: r, k })), o);
  // bronze girdle
  metal(K, PAL.bronze);
  loft(K, ol, [[0.86, -0.02], [0.9, 0.06], [1.12, 0.06], [1.16, -0.02]].map(([y, e]) => ({ y, s: at(y) + e })), { ...o, cap: false });
  const face = (i, y, e = 0) => {
    const a = ol[i % n], b = ol[(i + 1) % n], r = at(y), mx = ((a[0] + b[0]) / 2) * r, mz = ((a[1] + b[1]) / 2) * r;
    let nx = b[1] - a[1], nz = a[0] - b[0]; const l = Math.hypot(nx, nz) * (nx * mx + nz * mz < 0 ? -1 : 1); nx /= l; nz /= l;
    return { x: mx + nx * e, z: mz + nz * e, ry: Math.atan2(nx, nz), w: Math.abs(l) * r };
  };
  for (let i = 0; i < n; i++) {
    const f = face(i, 1.01, 0.06);
    metal(K); K.ball(f.x, 1.01, f.z, 0.07, 0.07, 0.07, 6, 4);
    if (i % 2 === 0) {
      // grip holes, as on every Strength boulder
      const g = face(i, 0.56);
      K.push(g.x, 0.56, g.z, g.ry);
      for (const q of [-1, 1]) {
        surf(K, 0x8a7c70); K.ball(q * 0.19, 0, 0, 0.15, 0.17, 0.04, 8, 6);
        surf(K, 0x2e2832); K.ball(q * 0.19, 0, 0.02, 0.1, 0.12, 0.04, 8, 6);
      }
      K.pop();
    } else {
      // straps over the shoulder
      metal(K, PAL.bronze);
      const S = [1.14, 1.45, 1.78, 1.8].map((y, j) => {
        const g = face(i, Math.min(y, 1.78)), k = j === 3 ? 0.6 : 1, c = Math.cos(g.ry), d = Math.sin(g.ry), out = j === 3 ? 0 : 0.04;
        return [-0.1, 0.1].map((w) => [g.x * k + d * out + c * w, y + 0.04, g.z * k + c * out - d * w, 1]);
      });
      for (let j = 0; j < 3; j++) K.face([S[j][0].slice(0, 3), S[j][1].slice(0, 3), S[j + 1][1].slice(0, 3), S[j + 1][0].slice(0, 3)], [S[j][0][0] * 0.6, 1, S[j][0][2] * 0.6]);
    }
  }
  // crown mark
  const top = 1.78;
  surf(K, 0x4a4454); K.lathe(0, top - 0.06, 0, [[0.52, 0], [0.52, 0.12], [0, 0.12]], 16);
  metal(K); K.lathe(0, top - 0.02, 0, [[0.56, 0], [0.56, 0.11], [0.48, 0.12], [0.46, 0.06]], 20);
  if (ch >= 0) chan(K, ch, 0.05, 0xffb040); else metal(K, PAL.gold);
  K.push(0, top + 0.06, 0, 0, -PI / 2); star(K, 0.42, 0.13, 0, 0.12); K.pop();
  K.pop();
}

/** The massive slab that seals a passage. Local X spans it. */
function stoneGate(K, hw, chans, gch) {
  const w = hw * 2 + 0.5, H = GATE_H, d = 1.3;
  surf(K, 0x8a8494, K2.brick); K.box(0, H / 2 - 0.3, 0, w, H + 0.6, d, { b: 0.1, ao: 0.35 });
  surf(K, PAL.slate); K.box(0, 0.25, 0, w + 0.1, 0.9, d + 0.2, { b: 0.08, ao: 0.3 });
  surf(K, PAL.stoneL); K.box(0, H - 0.2, 0, w + 0.15, 0.5, d + 0.25, { b: 0.08 });
  surf(K, PAL.slate); K.box(0, H + 0.15, 0, w - 0.6, 0.3, d - 0.2, { b: 0.06 });
  // crown stones
  for (let i = -2; i <= 2; i++) { stone(K, PAL.stone); K.box(i * 0.85, H + 0.45 - Math.abs(i) * 0.08, 0, 0.6, 0.4, 0.7, { b: 0.06 }); }
  chan(K, gch, 0.3); K.box(0, H + 0.31, 0.42, w - 1, 0.04, 0.1, { b: 0 });
  for (const side of [0, PI]) {
    K.push(0, 0, 0, side); K.push(0, 0, d / 2);
    // frame
    for (const q of [-1, 1]) {
      surf(K, PAL.stone); K.box(q * (hw - 0.15), H / 2, 0.06, 0.55, H - 0.8, 0.2, { b: 0.05, ao: 0.3 });
      metal(K, PAL.iron); for (const y of [1.0, 3.3]) K.box(q * (hw - 0.5), y, 0.12, 1.3, 0.26, 0.14, { b: 0.03 });
      metal(K); for (const y of [1.0, 3.3]) for (const o of [0.1, 0.55, 1.0]) K.ball(q * (hw - o), y, 0.2, 0.07, 0.07, 0.05, 6, 4);
    }
    // seam between the leaves
    surf(K, 0x24222e); K.box(0, H / 2, 0.01, 0.08, H - 0.9, 0.04, { b: 0 });
    chan(K, gch, 0.5); K.box(0, H / 2, 0.03, 0.05, H - 1.1, 0.04, { b: 0 });
    crest(K, 0, 2.55, 0.12, 0.72, { ch: gch, rays: 12 });
    // one socket per switch
    const n = chans.length;
    chans.forEach((c, i) => {
      const x = (i - (n - 1) / 2) * 1.5 * (side ? -1 : 1);
      metal(K, PAL.bronze); K.push(x, 1.15, 0.05, 0, PI / 2); K.lathe(0, 0, 0, [[0.36, 0], [0.36, 0.1], [0.27, 0.14], [0, 0.1]], 8, OCT); K.pop();
      chan(K, c, 0.9); K.push(x, 1.15, 0.15); star(K, 0.26, 0.14, 0, 0.14); K.pop();
      chan(K, c, 0.8); K.box(x, 0.75, 0.12, 0.1, 0.3, 0.06, { b: 0 });
    });
    K.pop(); K.pop();
  }
}

export function plate(K, ch, worn = false) {
  surf(K, worn ? 0xa89c90 : PAL.stoneL); K.lathe(0, -0.2, 0, [[1.08, 0, 0.7], [1.08, 0.32], [1.0, 0.38], [0, 0.38]], 8, OCT);
  surf(K, worn ? 0x6a6470 : 0x5a5678); K.lathe(0, 0.185, 0, [[0.84, 0], [0, 0]], 8, OCT);
  metal(K, worn ? 0x7a6450 : PAL.bronze); K.lathe(0, 0.18, 0, [[0.95, 0], [0.93, 0.03], [0.85, 0.03], [0.83, 0]], 8, OCT);
  if (worn) surf(K, 0x8a7a68); else chan(K, ch, 0.05);
  K.push(0, 0.19, 0, 0, -PI / 2); star(K, 0.64, 0.22, 0, 0.06); K.pop();
}

export function buildPuzzles(W) {
  const { P, K, area: A } = W, U = W.U, CH = U.uVrCh.value;
  const boulders = new Map(), gates = new Map();
  let ch = 0;
  const octR = SOCKET / Math.cos(PI / 8);

  // corner stones around each socket
  const socketRim = (x, z, broken) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + PI / 8, px = x + Math.cos(a) * (octR + 0.12), pz = z + Math.sin(a) * (octR + 0.12);
      if (P.grooves.some((g) => segD(px, pz, g.a[0], g.a[1], g.c[0], g.c[1]) < 1.05)) continue;
      if (broken && W.R() < 0.35) continue;
      metal(K, broken ? 0x8a6a50 : PAL.bronze);
      K.rbox(px, 0.06, pz, 0.3, 0.16, 0.3, broken ? W.r(-0.3, 0.3) : 0, -a + PI / 4, 0, { b: 0.04 });
    }
  };

  for (const p of P.puzzles) {
    const gch = 4 + p.i, chans = [];
    p.boulders.forEach((b, bi) => {
      const c = ch++; chans.push(c);
      const g = P.grooves.find((q) => q.b === b && q.real);
      W.grooves.push({ a: g.a, c: g.c, kind: 0, ch: c, r: SOCKET, hint: b.ways ? 0.25 : 0.8 });
      socketRim(b.to[0], b.to[1], false);
      // conduit to the barrier, routed square
      const n = p.boulders.length, tx = p.gate[0] + (bi - (n - 1) / 2) * 1.5, tz = p.gate[1] + 0.8;
      let mz = Math.min(b.to[1], p.hall.z - p.hall.rz + 3 + bi * 0.6);
      while (mz < b.to[1] && P.walk(b.to[0], mz) > -2.4) mz = Math.min(b.to[1], mz + 0.25);
      const bend = p.hall.z - p.hall.rz + 3 + bi * 0.6, run1 = Math.max(0, mz - bend);
      const kx = b.to[0] + clampTo(tx - b.to[0], run1);
      const pts = [b.to, [b.to[0], mz], [kx, Math.min(mz, bend)], [tx, Math.min(mz, bend)], [tx, tz]].filter((q, i, l) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 0.05);
      const lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])), tot = lens.reduce((s, l) => s + l, 0);
      let acc = 0;
      lens.forEach((l, i) => { W.lines.push({ a: pts[i], c: pts[i + 1], ch: c, t0: 0.15 + (0.7 * acc) / tot, t1: 0.15 + (0.7 * (acc + l)) / tot }); acc += l; });

      const obj = new THREE.Group(), body = W.mover((M) => trialBoulder(M, c, 1, c + 1), 20 + c);
      obj.add(body); obj.position.set(b.at[0], 0, b.at[1]); W.extra.push(obj);
      const pl = W.mover((M) => plate(M, c), 30 + c); pl.castShadow = false; pl.position.set(b.to[0], 0, b.to[1]); W.extra.push(pl);
      W.spark(b.to[0], 0.1, b.to[1], { n: 14, spread: 1.6, rise: 2.6, speed: 0.35, size: 0.07, col: 0xffc050, ch: c, a: [0, 0, 2] });
      W.halo(b.to[0], 0.6, b.to[1], 3, 0xffb040, 0.22, { ch: c, a: [0, 0, 2] });
      boulders.set(b.id, { b, p, ch: c, obj, body, pl, on: false, seen: false, busy: null, gen: 0 });
    });
    for (const g of P.grooves) if (g.p === p && !g.real) {
      W.grooves.push({ a: g.a, c: g.c, kind: 1, ch: -1, r: SOCKET });
      socketRim(g.c[0], g.c[1], true);
      // a sunken, cracked plate choked with rubble
      K.push(g.c[0], 0, g.c[1], Math.atan2(g.dir[0], g.dir[1]));
      K.push(0.05, -0.06, 0.05, 0.3, 0.07, -0.06); plate(K, -1, true);
      surf(K, 0x2e2830);
      for (const [x, z, a, l] of [[-0.3, 0.1, 0.4, 1.3], [0.35, -0.2, -0.7, 1.0], [0.2, 0.5, 1.2, 0.7]]) K.rbox(x, 0.2, z, 0.06, 0.04, l, 0, a, 0, { b: 0 });
      K.pop();
      for (let i = 0; i < 10; i++) { const s = W.r(0.13, 0.3) * (i < 3 ? 1.5 : 1), a = W.r(-1.3, 1.3), d = W.r(0.7, 1.5); boulder(K, Math.sin(a) * d, 0.02, Math.cos(a) * d, s, s * 1.1, i % 3 ? 0x9a8c80 : 0xa89c90); }
      for (let i = 0; i < 4; i++) boulder(K, W.r(-0.5, 0.5), 0, -W.r(1.5, 2.3), 0.11, 0.12, 0x9a8c80);
      K.pop();
    }

    // barrier and its frame
    const [gx, gz] = p.gate, hw = p.hw;
    const gate = W.mover((M) => stoneGate(M, hw, chans, gch), 40 + p.i);
    gate.position.set(gx, 0, gz); W.extra.push(gate);
    W.plazas.push({ x: p.hall.x, z: p.hall.z, rx: p.hall.rx - 0.8, rz: p.hall.rz - 0.8, style: 4, ch: gch, wear: 0.3 });
    for (const s of [-1, 1]) {
      const x = gx + s * (hw + 1.05);
      W.piece(x, gz, () => {
        surf(K, PAL.slate); K.box(x, 0.4, gz, 2.0, 1.2, 2.8, { b: 0.1, ao: 0.3 });
        surf(K, PAL.stone, K2.brick); K.box(x, 2.9, gz, 1.6, 4.2, 2.3, { b: 0.08, ao: 0.3 });
        surf(K, PAL.stoneL); K.box(x, 5.15, gz, 2.1, 0.45, 2.8, { b: 0.08 });
        metal(K); K.box(x, 4.8, gz, 1.72, 0.16, 2.42, { b: 0.03 });
        for (const f of [1, -1]) {
          K.push(x, 0, gz + f * 1.16, f > 0 ? 0 : PI);
          surf(K, PAL.indigo); K.box(0, 2.9, 0.02, 0.9, 2.6, 0.05, { b: 0 });
          chan(K, gch, 0.4); K.box(0, 2.9, 0.06, 0.12, 2.2, 0.04, { b: 0 });
          K.push(0, 2.9, 0.08); star(K, 0.4, 0.14, 0, 0.1); K.pop();
          K.pop();
        }
        bowl(K, x, 5.37, gz, 1.25);
        W.fire(x, 5.8, gz, 1.0, { power: 2.4, reach: 11 });
      }, 0);
      // buttress walls into the rock
      W.piece(x + s * 2, gz, () => { surf(K, mul(PAL.stone, 0.9), K2.brick); K.box(x + s * 2.2, 1.8, gz, 3, 4, 1.6, { b: 0.08, ao: 0.4 }); surf(K, PAL.stoneL); K.box(x + s * 2.2, 3.9, gz, 3.1, 0.3, 1.8, { b: 0.05 }); }, 0);
    }
    // slot the slab sinks into
    surf(K, 0x6a6470, K2.brick); K.box(gx, 0.005, gz, hw * 2 + 0.6, 0.02, 1.5, { b: 0 });
    chan(K, gch, 0.9); K.box(gx, 0.02, gz, hw * 2, 0.01, 0.08, { b: 0 });
    for (const f of [-1, 1]) { surf(K, PAL.slate); K.box(gx, 0.02, gz + f * 0.9, hw * 2 + 0.4, 0.06, 0.3, { b: 0.02 }); }
    W.halo(gx, 2.5, gz + 1, 4.5, 0xffb040, 0.2, { ch: gch, a: [0, 0, 2] });
    W.spark(gx, 0.2, gz, { n: 16, spread: 2, rise: 3.5, speed: 0.3, size: 0.07, col: 0xffc050, ch: gch, a: [0, 0, 2] });
    gates.set(p.flag, { p, ch: gch, obj: gate, on: false, seen: false, busy: null, gen: 0 });
  }

  // the boulder in the side tunnel
  const S = P.side, sblock = W.D.blocks.find((b) => b.id === S.id);
  W.grooves.push({ a: S.at, c: S.rest, kind: 2, ch: -1 });
  const sobj = new THREE.Group(), sbody = W.mover((M) => trialBoulder(M, -1, 1.45, 9), 50);
  sobj.add(sbody); W.extra.push(sobj);
  for (const s of [-1, 1]) { const x = S.at[0] - S.dir[1] * s * 1.9, z = S.at[1] + S.dir[0] * s * 1.9; rubble(K, x, z, 0.6, 5, 0xa89c90, 0.6); }
  const side = { on: false, seen: false, busy: null, gen: 0 };

  // ---------- state ----------
  const seat = (B, on) => {
    B.on = on; B.gen++; B.busy = null;
    const [x, z] = on ? B.b.to : B.b.at;
    B.obj.position.set(x, 0, z); B.body.position.set(0, 0, 0); B.body.rotation.set(0, 0, 0);
    B.pl.position.y = on ? -0.14 : 0; CH[B.ch] = on ? 1 : 0;
  };
  const setGate = (Gt, on) => { Gt.on = on; Gt.gen++; Gt.busy = null; Gt.obj.position.set(Gt.p.gate[0], on ? -GATE_H - 1 : 0, Gt.p.gate[1]); Gt.obj.visible = !on; CH[Gt.ch] = on ? 1 : 0; };
  const setSide = (on) => { side.on = on; side.gen++; side.busy = null; const [x, z] = on ? S.rest : S.at; sobj.position.set(x, 0, z); sbody.rotation.set(0, 0, 0); };
  const bFlag = (B) => has(B.b.id) || has(B.p.flag);
  const gFlag = (Gt) => has(Gt.p.flag) || has('b_' + Gt.p.id);
  const sFlag = () => !!sblock && (has(sblock.key) || (!!sblock.until && has(sblock.until)));

  const run = (o, fn) => { const gen = ++o.gen; const pr = fn(() => gen === o.gen).finally(() => { if (gen === o.gen) o.busy = null; }); if (gen === o.gen) o.busy = pr; return pr; };

  async function slide(obj, body, to, live, dur = 1) {
    const x0 = obj.position.x, z0 = obj.position.z, dx = to[0] - x0, dz = to[1] - z0, L = Math.hypot(dx, dz);
    if (L < 0.01) return;
    const ux = dx / L, uz = dz / L; let puff = 0;
    await anim(dur, (k, t) => {
      if (!live()) return;
      obj.position.set(x0 + dx * k, 0, z0 + dz * k);
      const sh = Math.sin(t * PI);
      body.rotation.set(uz * 0.06 * sh + Math.sin(t * 60) * 0.012 * sh, 0, -ux * 0.06 * sh + Math.cos(t * 53) * 0.012 * sh);
      body.position.y = Math.abs(Math.sin(t * 30)) * 0.03 * sh;
      const F = fx(A);
      if (F && t - puff > 0.08) { puff = t; F.dust(V3(obj.position.x - ux * 0.8, 0, obj.position.z - uz * 0.8), 3, 0xb8a890, 1.6, 0.7); }
    }, (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2));
    if (live()) { body.rotation.set(0, 0, 0); body.position.y = 0; }
  }

  function push(arg) {
    const id = typeof arg === 'string' ? arg : arg?.id;
    if (id === S.id) return pushSide();
    const B = boulders.get(id); if (!B) return Promise.resolve();
    let to = arg?.to; to = Array.isArray(to) ? to : to && to.x !== undefined ? [to.x, to.z] : B.b.to;
    const home = Math.hypot(to[0] - B.b.to[0], to[1] - B.b.to[1]) < 0.6;
    if (home && B.on) return B.busy || Promise.resolve();
    B.on = home;
    return run(B, async (live) => {
      await slide(B.obj, B.body, to, live);
      if (!live() || !home) return;
      const F = fx(A);
      if (F) { F.dust(V3(to[0], 0, to[1]), 14, 0xb8a890, 2.2, 1); F.ring(V3(to[0], 0.15, to[1]), 0xffc050, 4.5, 0.7); F.burst(V3(to[0], 0.6, to[1]), 0xffc050, 30, 6, { l: 1.3 }); }
      anim(0.2, (k) => { if (live()) { B.pl.position.y = -0.14 * k; B.body.position.y = -0.06 * k; } }, ease.out);
      anim(0.9, (k) => { if (live()) CH[B.ch] = k; }, ease.lin);
    });
  }

  function nudge(arg) {
    const B = boulders.get(arg?.id); if (!B || B.busy) return B?.busy || Promise.resolve();
    const d = dirOf(arg.dir) || [0, -1], x0 = B.obj.position.x, z0 = B.obj.position.z;
    return run(B, async (live) => {
      let hit = false;
      await anim(0.8, (k, t) => {
        if (!live()) return;
        const out = t < 0.4 ? ease.out(t / 0.4) : 1 - ease.io((t - 0.4) / 0.6), wob = t > 0.4 ? Math.sin((t - 0.4) * 40) * (1 - t) * 0.12 : 0;
        B.obj.position.set(x0 + d[0] * out * 0.55, 0, z0 + d[1] * out * 0.55);
        const tilt = out * 0.1 + wob;
        B.body.rotation.set(d[1] * tilt, 0, -d[0] * tilt);
        if (!hit && t >= 0.4) { hit = true; fx(A)?.dust(V3(x0 + d[0] * 1.3, 0, z0 + d[1] * 1.3), 8, 0xb8a890, 1.4, 0.8); }
      }, ease.lin);
      if (live()) { B.obj.position.set(x0, 0, z0); B.body.rotation.set(0, 0, 0); }
    });
  }

  function pushSide() {
    if (side.on) return side.busy || Promise.resolve();
    side.on = true;
    return run(side, async (live) => { await slide(sobj, sbody, S.rest, live, 0.9); if (live()) fx(A)?.dust(V3(S.rest[0], 0, S.rest[1]), 14, 0xb8a890, 2.6, 1.2); });
  }

  function solve(arg) {
    const id = typeof arg === 'string' ? arg : arg?.flag ?? arg?.id;
    const Gt = gates.get(id) || [...gates.values()].find((g) => g.p.id === id);
    if (!Gt) return Promise.resolve();
    if (Gt.on) return Gt.busy || Promise.resolve();
    Gt.on = true;
    for (const B of boulders.values()) if (B.p === Gt.p && !B.on) push({ id: B.b.id, to: B.b.to });
    const [gx, gz] = Gt.p.gate;
    return run(Gt, async (live) => {
      await anim(0.25, (k) => { if (live()) CH[Gt.ch] = k; }, ease.out);
      if (!live()) return;
      const F = fx(A);
      if (F) { F.burst(V3(gx, 2.5, gz + 0.9), 0xffc050, 40, 7, { l: 1.4 }); F.ring(V3(gx, 0.2, gz), 0xffc050, 7, 0.8); }
      let puff = -1;
      await anim(1.0, (k, t) => {
        if (!live()) return;
        Gt.obj.position.set(gx + Math.sin(t * 70) * 0.05 * (1 - t), -(GATE_H + 1) * k, gz);
        const f = fx(A);
        if (f && t - puff > 0.1) { puff = t; for (const s of [-1, 1]) f.dust(V3(gx + rand(-2, 2), 0, gz + s * 0.9), 3, 0xb8a890, 1.2, 1); }
      }, (t) => t * t * (3 - 2 * t));
      if (live()) { Gt.obj.visible = false; Gt.obj.position.x = gx; }
    });
  }

  function sync() {
    for (const B of boulders.values()) { B.seen = bFlag(B); seat(B, B.seen); }
    for (const Gt of gates.values()) { Gt.seen = gFlag(Gt); setGate(Gt, Gt.seen); }
    side.seen = sFlag(); setSide(side.seen);
  }
  sync();

  // The framework's own views only report state; the visible pieces live here so that a flag
  // set before or after the event still plays the animation.
  let hooked = false;
  const hook = () => {
    if (hooked || !A.blockViews) return; hooked = true;
    for (const [b, v] of A.blockViews) {
      if (b === sblock) { v.obj.removeFromParent(); v.clear = () => pushSide(); continue; }
      const Gt = [...gates.values()].find((g) => g.p.id === b.id);
      if (Gt) v.clear = () => solve(Gt.p.flag);
    }
  };

  const light = (i, x, y, z, r, k) => { U.uVrLP.value[i].set(x, y, z, r); U.uVrLC.value[i].setRGB(1.6 * k, 0.95 * k, 0.35 * k); };
  W.ups.push((dt, t) => {
    hook();
    // follow changes of the flags; an event may run ahead of its flag
    for (const B of boulders.values()) { const f = bFlag(B); if (f !== B.seen) { B.seen = f; if (f) push({ id: B.b.id, to: B.b.to }); else seat(B, false); } }
    for (const Gt of gates.values()) { const f = gFlag(Gt); if (f !== Gt.seen) { Gt.seen = f; if (f) solve(Gt.p.flag); else setGate(Gt, false); } }
    const f = sFlag(); if (f !== side.seen) { side.seen = f; if (f) pushSide(); else setSide(false); }
    // light from the nearest lit switches and barrier
    const px = G.player?.x ?? 0, pz = G.player?.z ?? 0;
    const near = [...boulders.values()].filter((B) => CH[B.ch] > 0).sort((a, b) => Math.hypot(a.b.to[0] - px, a.b.to[1] - pz) - Math.hypot(b.b.to[0] - px, b.b.to[1] - pz));
    for (let i = 0; i < 2; i++) { const B = near[i]; if (B) light(i, B.b.to[0], 1.2, B.b.to[1], 6, CH[B.ch] * (0.8 + 0.1 * Math.sin(t * 3 + i))); else light(i, 0, -50, 0, 1, 0); }
    const Gt = [...gates.values()].find((g) => CH[g.ch] > 0 && Math.hypot(g.p.gate[0] - px, g.p.gate[1] - pz) < 25);
    if (Gt) light(2, Gt.p.gate[0], 2, Gt.p.gate[1] + 1.5, 9, CH[Gt.ch] * (Gt.busy ? 1.6 : 0.6)); else light(2, 0, -50, 0, 1, 0);
  });
  return { push, nudge, solve, sync() { hook(); sync(); } };
}
