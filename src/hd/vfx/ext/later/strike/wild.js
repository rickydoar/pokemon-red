import * as THREE from 'three';
import { solid as rock, setGlow } from '../../earth/core.js';
import { fissure as eFissure, crater as eCrater } from '../../earth/cards.js';
import { bolt as arc } from '../../earth/bolt.js';
import { shatter, debris as rubble, puff, slam, grit, levitate, camAngle, angDiff, around } from '../../earth/common.js';
import { shell, lightColumn } from '../../mind/solids.js';
import { V, TAU, PI, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL, snd, faceCam, star, flare, sparks, dust, gather, cracks, squash, spring, burst, thrust, smear,
  popStars, surgeHit, orient, topOf, bodyH, sizeOf, flash, expr, motes, shards, puffs, orbiters, spiral, feed, scatter, twinkles, blaze, R, bez, SPR, spr, wave, arcs,
  veil, crackGlass, shoot, hull, GEO, CARD, acc2, pop, mk, over, plane, aimY, size, cam2, camD, spot, lift, pose, midOf, dash, home, knock, charge, hitFx, land, cut,
  rune, emblem, trail, chips, glyph } from './common.js';

const BONE = [0x8a6a58, 0xe8d8b8, 0xfff6e4, 0xffffff];
const BONE_FX = [0x9a4c22, 0xe8a048, 0xffd898, 0xfff6e4];
const BONE_G = [0xb04a08, 0xff9a1c, 0xffe070, 0xffffff];
const STONE = [0x3e3040, 0x8c7468, 0xd0b898, 0xfff4e4];
const ANCIENT = [0x5a3a9a, 0xa888ff, 0xe0d4ff, 0xffffff];
const ANCIENT_G = [0x8a4a10, 0xffb040, 0xfff0b0, 0xffffff];
const EDGE = [0x8a4a1a, 0xe89a40, 0xffd890, 0xffffff];
const EDGE_G = [0xa02a10, 0xff6a20, 0xffc860, 0xffffff];
const DARK = [0x12060e, 0x4a1030, 0xff2a50, 0xffe0e8];
const DARK_FX = [0x5a0a28, 0xe0204a, 0xff8090, 0xffffff];
const DARK_G = [0x10061e, 0x3a1470, 0xc050ff, 0xf4e0ff];
const DARK_GFX = [0x4a1a90, 0xa850ff, 0xe0b0ff, 0xffffff];
const FAIRY = [0xb02a80, 0xff68b8, 0xffc0e4, 0xffffff];
const FAIRY_G = [0x7a40d0, 0xc080ff, 0xffd0f4, 0xffffff];
const CANDY = [0xff68b8, 0xffa0d8, 0xffd860, 0x90d8ff, 0xc8a0ff];

// ---------- Bonemerang: out and back, striking twice ----------
function bone(C, s, pal, path, dur, o = {}) {
  const S = C.S, pos = V(), st = { a: 0 };
  const f = mk(C, GEO.bone(), { pal: BONE, skin: 'gloss', glow: 1, charge: o.charge ?? 0.3, life: dur, order: 22, over: 1.5, ink: 0.025, fn: (f, k, dt) => {
    path(k, pos); st.a -= 26 * dt; f.mesh.position.copy(pos);
    faceCam(S, f.mesh, st.a); f.mesh.rotateX(0.35); size(f.mesh, s * pop(f.t / 0.08 + 0.3));
  } });
  // whirling disc and trail
  arcs(S, pos, 1.15 * s, { pal, life: dur, r0: 1, n: 2, spin: 14, w: 0.07, len: 0.6, order: 21, depthTest: false });
  trail(S, path, dur, { st: R.air, pal, w: 0.45 * s, len: 0.22, tail: 0.15, n: 30 });
  trail(S, path, dur, { st: R.line, pal, w: 0.14 * s, len: 0.3, tail: 0.15, n: 30 });
  return f;
}

export async function bonemerang(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? BONE_G : BONE_FX, ka = C.ka, K = C.kd * (sg ? 1.4 : 1.05);
  const s = clamp(0.8 + 0.5 * Math.sqrt(ka * C.kd), 1.2, 1.8) * (sg ? 1.25 : 1);
  charge(C, pal, 0.15);
  const p = C.target().setY(Math.max(D.cy, 1)), hand = C.mid().addScaledVector(C.dir, C.ra * 0.6).add(V(0, 0.4 * ka, 0));
  const far = C.rd + 1.0 * s;
  // loop: out low through the target, around behind it, back high through it again
  const loop = (m, lift2 = 0, wide = 1) => {
    const a = hand.clone(), b1 = p.clone().add(V(0, -0.2 * K, 0)), b2 = p.clone().add(V(0, 0.3 * K, 0));
    const turn = p.clone().addScaledVector(C.dir, far * wide).add(V(-1.2 * m, 1.0 * K * m + lift2, 0));
    const out = bez(a, a.clone().lerp(b1, 0.5).add(V(0.8 * m, -0.3 + lift2 * 0.5, 0)), b1);
    const r1 = bez(b1, b1.clone().addScaledVector(C.dir, far * wide * 1.1).add(V(0, -0.3, 0)), turn);
    const r2 = bez(turn, b2.clone().addScaledVector(C.dir, far * wide * 0.6).add(V(-0.6 * m, 1.6 * K, 0)), b2);
    const ret = bez(b2, b2.clone().lerp(a, 0.5).add(V(-1.5 * m, 1.8 * K + lift2, 0)), a);
    const segs = [[0, 0.3, out], [0.3, 0.45, r1], [0.45, 0.62, r2], [0.62, 1, ret]];
    return (u, o) => { for (const [x, y, f] of segs) if (u <= y) return f(clamp((u - x) / (y - x), 0, 1), o); return ret(1, o); };
  };
  const main = loop(1);
  cam2(C, { yaw: 1.2, pts: [0.38, 0.45, 0.52, 0.8].flatMap((u) => { const q = main(u, V()); return [q.clone().add(V(0, s, 0)), q.clone().addScaledVector(C.dir, s)]; }).concat(sg ? [C.at(C.dist * 0.5, 0, 6)] : []), push: 0.02, orbit: 0.05, fill: 0.98 });
  // wind up with the bone in hand
  const w = sg ? 0.35 : 0.26;
  const F0 = plane(C, hand);
  mk(C, GEO.bone(), { pal: BONE, skin: 'gloss', glow: 1, charge: 0.3, life: w, order: 22, over: 1.5, ink: 0.025, fn: (f, k) => {
    f.mesh.position.copy(hand).addScaledVector(C.dir, -0.8 * ka * ease.out(k)).add(V(0, 0.5 * ka * k, 0)); orient(S, f.mesh, 1 + k * 1.2, s * pop(k * 2), { flip: F0.sd < 0 });
  } });
  C.play('attack', 0.6, A, { windup: true });
  await C.windup(w, 0.5);
  snd('whoosh'); C.play('attack', 0.5); C.lunge(1.2);
  const dur = sg ? 1.4 : 1.25;
  const strike = (q, first, dir) => {
    if (first) { land(C); hitFx(C, q, 1.0 * K, pal, { post: 1.2 }); }
    else { knock(C, 1); snd('hit'); hitFx(C, q, 0.9 * K, pal, { post: 0.8, life: 0.24 }); }
    const F = plane(C, q);
    smear(S, q, 1.5 * K, F.ang(dir > 0 ? -0.8 : PI + 0.8), 2.6, { pal, ccw: (dir > 0) !== (F.sd > 0), w: 0.25, life: 0.28 });
    chips(S, q, 10, 8, 0.1 * C.kd, [BONE[1], BONE[2]], { I: 0.2 });
    grit(S, q, 10, 7); dust(S, C.dh, 6, { sp: 4, s: 0.45 * Math.min(K, 1.6) });
  };
  bone(C, s, pal, main, dur, { charge: sg ? 1 : 0.3 });
  S.after(dur * 0.3, () => { strike(p, true, 1); surgeHit(C, pal, p, { beam: true }); });
  S.after(dur * 0.45, () => snd('whoosh'));
  S.after(dur * 0.62, () => strike(p, false, -1));
  if (sg) {
    [[-1, 2.5, 1.3, 0.08], [1.6, 3.5, 0.8, 0.16], [-1.5, 1, 1.6, 0.24]].forEach(([m, l, wd, dl]) => S.after(dl, () => {
      const path = loop(m, l, wd); bone(C, s * 0.75, pal, path, dur - dl);
      for (const u of [0.3, 0.62]) S.after((dur - dl) * u, () => { burst(S, p.clone().add(rdir(0.6)), 1.3, { pal, life: 0.2 }); sparks(S, p, 10, 12, { pal }); knock(C, 0.6); });
    }));
    S.after(dur * 0.62, () => { slam(S, C.dh, 2, { pal, glow: 1.3 }); S.shake(1); });
  }
  await C.tw(dur, (k, t) => { C.o.position.copy(C.home).addScaledVector(C.dir, lerp(-0.5, 0.4, ease.out(seg(t, 0, 0.15)))); C.o.position.lerp(C.home, seg(t, 0.2, 0.6)); C.lunge(1 - seg(t, 0, 0.4)); }, ease.lin);
  // catch
  C.o.position.copy(C.home);
  flare(S, hand, 1 * ka, { pal, life: 0.2 }); snd('weak');
  mk(C, GEO.bone(), { pal: BONE, skin: 'gloss', glow: 1, life: 0.3, order: 22, over: 1.5, ink: 0.025, fn: (f, k) => { f.mesh.position.copy(hand); orient(S, f.mesh, 1.2, s, { flip: F0.sd < 0 }); f.fade(k, 0.3); } });
  S.setDim(0, 4);
  await C.recoil(0.3, 0.25);
}

// ---------- Ancient Power: rune stones rise, circle, and fly in a spiral volley ----------
export async function ancientpower(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? ANCIENT_G : ANCIENT, ka = C.ka, K = C.kd * (sg ? 1.5 : 1.05);
  const n = sg ? 10 : 6, rs = clamp(0.3 + 0.22 * Math.sqrt(ka * C.kd), 0.45, 0.8) * (sg ? 1.25 : 1), Rr = C.ra + 0.9 + rs;
  const top = Math.max(topOf(A), 1.6), rise = sg ? 0.75 : 0.62, fly = 0.3, gap = sg ? 0.05 : 0.07;
  setGlow('rock0', pal[1]);
  shoot(C, [...hull(C.home, Rr + rs, 0, top + 1.2)], { yaw: PI - 1.0, pitch: 0.15, fov: 42, orbit: -0.15, push: 0.06, k: 2 });
  charge(C, pal, 0.45);
  C.play('charge', rise); snd('psychic'); snd('rock');
  rune(S, C.home, Rr + 1.0, rise + 0.8, { pal, spin: 2 });
  lightColumn(S, C.home, Rr * 0.8, top + 4, rise + 0.5, { pal, glow: 0.8 });
  levitate(S, C.home, Rr, rise + 0.3, { n: 14, glow: 1, h: 1.5 });
  orbiters(S, SPR.mote, C.home, 16, Rr, { cols: [pal[1], pal[2]], rise: top + 1, life: rise + 0.4, s: 0.16, w: 4 });
  const p = C.target();
  const stones = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, dl = i * 0.03, t0 = rise + 0.12 + i * gap, y = top * (0.45 + (i % 3) * 0.3) + 0.3;
    const pos = V(), from = V(), hitAt = p.clone().add(i ? rdir(0.6 * C.kd) : V());
    const ctl = V(); let launched = false;
    const orbit = (t, o) => { const a = a0 + t * 3.2, g = ease.out(seg(t, dl, dl + 0.4)); return o.set(C.home.x + Math.cos(a) * Rr, lerp(-rs, y, g) + Math.sin(t * 6 + i) * 0.1, C.home.z + Math.sin(a) * Rr); };
    const relic = i % 2 === 0;
    const upd = (t, o) => {
      if (t < t0) return orbit(t, o);
      if (!launched) {
        launched = true; orbit(t0, from);
        const an = i * 2.4; ctl.copy(from).lerp(hitAt, 0.5).add(V(Math.cos(an) * 2.5, 1 + Math.abs(Math.sin(an)) * 2.2, 0));
        const path = bez(from.clone(), ctl.clone(), hitAt);
        trail(S, path, fly, { st: R.beam, pal, w: rs * 0.7, len: 0.6, e: acc2, n: 20 });
        trail(S, path, fly, { st: R.line, pal, w: rs * 0.25, len: 0.9, e: acc2, n: 20 });
        if (i % 2 === 0) snd('whoosh');
      }
      return bez(from, ctl, hitAt)(acc2(seg(t, t0, t0 + fly)), o);
    };
    const life = t0 + fly;
    if (relic) mk(C, GEO.relic(), { pal: STONE, acc: pal[1], skin: 'stone', glow: 1.3, charge: 1, life, ink: 0.015, fn: (f) => {
      upd(f.t, pos); f.mesh.position.copy(pos); faceCam(S, f.mesh, f.t * (launched ? 14 : 2) + i); f.mesh.rotateY(Math.sin(f.t * 3 + i) * 0.5); size(f.mesh, rs);
    } });
    else rock(S, 'rock', { pos, s: rs * 0.85, glow: 1, life, col: 0x9a90a8, fn: (it) => { upd(it.t, pos); it.pos.copy(pos); it.quat.setFromEuler(_e.set(it.t * 3 + i, it.t * 4, 0)); } });
    shell(S, { pal, life, glow: 0.8, op: 0.6, fn: (f) => { f.mesh.position.copy(pos); size(f.mesh, rs * 1.3); } });
    stones.push(pos);
    S.after(dl, () => puff(S, around(C.home, a0, Rr), 3, { r: 0.3, s: 0.4, sp: 2 }));
    S.after(life, () => {
      shatter(S, hitAt, rs * 0.8, { pal, glow: 0.7, star: false, dir: C.dir.clone().multiplyScalar(0.5) });
      if (i === 0) {
        land(C); hitFx(C, p, 1.1 * K, pal, { post: 1.3 }); surgeHit(C, pal, p, { beam: true });
        rune(S, C.dh, C.rd + 1.8 * K, 1.0, { pal, spin: -3 });
      } else { star(S, hitAt, 1.1 * K, { pal, life: 0.18 }); knock(C, 0.6); if (i % 2 === 0) snd('hit'); }
      if (i === n - 1) {
        snd('bighit'); wave(S, p, 3.2 * K, { pal, w: 0.06, life: 0.45, depthTest: false });
        motes(S, p, 24, 9, pal, { s: 0.2 }); spiral(S, C.dh, C.rd + 0.5, topOf(D) + 2.5 * K, 0.7, { pal, n: 3, st: R.line, w: 0.14 * K, spin: 9 });
        if (sg) { eCrater(S, C.dh, 6, { pal, glow: 1.5 }); lightColumn(S, C.dh, 2.5, 14, 0.9, { pal }); S.shake(1.1); }
      }
    });
  }
  for (let i = 0; i < n; i += 2) arc(S, stones[i], stones[(i + 1) % n], { pal, w: 0.04, life: rise, delay: 0.25, every: 0.08, jag: 0.25 });
  await C.tw(rise, (k) => { C.o.position.y = 0.35 * ka * k; C.lunge(-0.5 * k); flash(A, pal[1], 0.25 * k); S.shake(0.08); }, ease.out);
  cam2(C, { yaw: 1.1, top: 2.2, pad: 0.5, push: 0.04, k: 3, pts: hull(C.home, Rr + rs, 0, top + 0.5) });
  C.play('shoot', 0.8); flash(A);
  const total = 0.12 + (n - 1) * gap + fly;
  await C.tw(total + 0.03, (k, t) => { C.o.position.y = 0.35 * ka * (1 - t); C.lunge(1); }, ease.lin);
  C.o.position.y = 0; C.lunge(0);
  S.setDim(0, 3);
  await C.wait(sg ? 0.6 : 0.4);
}
const _e = new THREE.Euler();

// ---------- Stone Edge: a ring of stone lances closes in as blades erupt below ----------
function eruptBlade(C, q, dir, s, o = {}) {
  const { delay = 0, hold = 0.5, pal = EDGE, charge: ch = 0.5 } = o, life = delay + 0.1 + hold + 0.3, yaw = rand(0, TAU);
  return mk(C, GEO.shard(o.kind ?? 1), { pal: STONE, acc: pal[1], skin: 'stone', glow: 1.1, charge: ch, life, ink: o.ink || 0, order: 12, fn: (f) => {
    const t = f.t - delay; f.mesh.visible = t >= 0;
    const up = ease.back(seg(t, 0, 0.1)), dn = ease.in(seg(t, 0.1 + hold, 0.4 + hold));
    f.mesh.position.copy(q).addScaledVector(dir, -3 * s * (1 - up) - 3.2 * s * dn);
    aimY(f.mesh, dir, V(0, 0, 1), yaw); size(f.mesh, s); f.charge = ch * (1 - seg(t, 0.1, 0.1 + hold) * 0.7);
    f.flash = 0.4 * (1 - seg(t, 0, 0.12));
  } });
}
export async function stoneedge(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? EDGE_G : EDGE, ka = C.ka, K = C.kd * (sg ? 1.45 : 1.1);
  charge(C, pal, 0.3); setGlow('rock0', pal[1]);
  cam2(C, { yaw: 1.15, top: 1.5, push: 0.05, k: 4, fill: 1.0 });
  C.play('attack', 0.5, A, { windup: true });
  await C.tw(0.14, (k) => { C.o.position.y = 0.6 * ka * k; }, ease.out);
  await C.tw(0.07, (k) => { C.o.position.y = 0.6 * ka * (1 - k); }, acc2);
  C.o.position.y = 0; snd('rock'); S.shake(0.5); slam(S, C.home, 1 * ka, { pal, crater: false });
  // a seam of blades races across the ground
  const run = 0.3, m = sg ? 8 : 6;
  eFissure(S, C.at(C.ra), C.dh, 1.0 * K, { pal, glow: 1.3, grow: run, hold: 1 });
  for (let i = 0; i < m; i++) {
    const u = (i + 0.5) / m, q = C.at(lerp(C.ra + 0.6, C.dist - C.rd - 0.6, u), (i % 2 ? 0.4 : -0.4) * ka);
    const d = V(i % 2 ? 0.25 : -0.25, 1, 0).addScaledVector(C.dir, 0.45).normalize();
    eruptBlade(C, q, d, (0.45 + u * 0.4) * Math.sqrt(K) * (sg ? 1.3 : 1), { delay: u * run, hold: 0.18, pal, kind: i % 2 });
    S.after(u * run, () => { puff(S, q, 2, { r: 0.3, s: 0.4 }); rubble(S, q.clone().setY(0.2), 2, 3, { s: 0.1 }); });
  }
  await C.wait(run * 0.8);

  // lances gather in a ring around the target
  const p = C.target().setY(Math.max(D.cy, 1.1)), Rr = Math.max(sizeOf(D) * 0.8, 1.6) + 0.6 * K, ls = 1.15 * K;
  const H = Math.max(topOf(D) * 1.4, 3.2) * (sg ? 1.35 : 1);
  shoot(C, [...hull(C.dh, Rr + ls * 0.5, 0, Math.max(H, p.y + Rr + ls * 0.7))], { yaw: 1.05, pitch: 0.12, fov: 44, orbit: 0.12, push: 0.08, k: 3, fill: 1.0 });
  const F = plane(C, p), n = sg ? 10 : 7, form = sg ? 0.45 : 0.36, go = 0.09;
  eCrater(S, C.dh, Rr * 1.3, { pal, glow: 1.2, grow: form, hold: form + 0.3 });
  for (let i = 0; i < n; i++) {
    const a0 = lerp(-0.25, PI + 0.25, i / (n - 1)), dl = i * 0.025, out = V();
    mk(C, GEO.spike(), { pal: STONE, acc: pal[1], skin: 'stone', glow: 1.2, charge: 0.8, life: form + go + 0.02, order: 20, over: 1, ink: 0.018, fn: (f) => {
      const k = seg(f.t, 0, form), a = a0 + (1 - ease.out(k)) * 2.2;
      out.copy(F.v.r).multiplyScalar(Math.cos(a)).addScaledVector(F.v.u, Math.sin(a)).addScaledVector(F.v.f, (i % 2 ? 0.3 : -0.3)).normalize();
      const r = lerp(Rr * 0.4, Rr, ease.out(k)) + 0.4 * seg(k, 0.7, 1) - (Rr + 0.4 - ls * 0.6) * acc2(seg(f.t, form, form + go));
      f.mesh.position.copy(p).addScaledVector(out, r); aimY(f.mesh, out.clone().negate(), F.v.f, i);
      size(f.mesh, ls * pop(seg(f.t, dl, dl + 0.15)));
    } });
  }
  gather(S, p, 16, Rr * 1.3, { pal, over: 0.15, life: 0.25 });
  snd('rock');
  await C.tw(form, () => S.shake(0.12), ease.lin);
  snd('whoosh');
  await C.wait(go);

  land(C); snd('bighit'); snd('rock');
  hitFx(C, p, 1.3 * K, pal, { post: 1.7, n: 12 });
  shatter(S, p, 0.9 * K, { pal, glow: sg ? 0.8 : 0.3, star: false });
  for (let i = 0; i < 4; i++) cut(S, p, 2.4 * K, 0.1 * K, 0.4 + i * 0.8, { pal, life: 0.35, delay: i * 0.02 });
  // the crown of blades
  const ca = camAngle(S, C.dh), nb = sg ? 11 : 8, hold = sg ? 0.6 : 0.45;
  for (let i = 0; i < nb; i++) {
    const a = ca + 0.7 + (i / (nb - 1)) * (TAU - 1.4), near = 1 - seg(angDiff(a, ca), 0.7, 2.2);
    const out = V(Math.cos(a), 0, Math.sin(a)), q = around(C.dh, a, C.rd * 0.8 + 0.4);
    const d = out.multiplyScalar(0.55).setY(1).normalize();
    eruptBlade(C, q, d, (H / 3) * lerp(1.15, 0.6, near) * rand(0.85, 1.15), { delay: (i % 3) * 0.03, hold, pal, kind: i % 3, charge: sg ? 1 : 0.6, ink: 0.015 });
  }
  if (sg) for (let i = 0; i < 10; i++) {
    const a = ca + 0.9 + (i / 9) * (TAU - 1.8), q = around(C.dh, a, C.rd + 3.2);
    eruptBlade(C, q, V(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4).normalize(), 1.3 + rand(0, 0.6), { delay: 0.12 + i * 0.02, hold: 0.45, pal, kind: 1 + (i % 2), charge: 1 });
  }
  slam(S, C.dh, 1.5 * K, { pal, crater: false });
  rubble(S, C.dh.clone().setY(0.3), 14, 7, { s: 0.18 * Math.sqrt(K), up: 8, r: C.rd });
  S.shake(1.2);
  surgeHit(C, pal, p, { crater: false });
  S.setDim(0, 3);
  await C.tw(hold + 0.1, (k, t) => { if (C.landed) D.c.obj.position.y = Math.sin(PI * seg(t, 0, 0.7)) * (sg ? 1.8 : 0.8); }, ease.lin);
  D.c.obj.position.y = 0;
  await C.wait(0.12);
}

// ---------- Crunch: a monstrous maw crushes down and shatters the guard ----------
function maw(C, F, s, pal, roll = 0) {
  const S = C.S, st = { open: 1, g: 0, shake: 0, flash: 0 };
  // near the ground the lower jaw opens less, so the bite stays centred on the target
  const low = clamp(F.o.y / s - 0.7, 0.62, 1.5);
  const up = F.v.u.clone().applyAxisAngle(F.v.f, roll), rt = F.v.r.clone().applyAxisAngle(F.v.f, roll);
  const parts = [1, -1].map((d) => {
    const f = mk(C, GEO.maw(), { pal, acc: 0xf4e8f0, skin: 'shadow', glow: 1.1, charge: 0.3, order: 27, over: over(C), ink: 0.03 });
    f.fn = () => {
      f.mesh.position.copy(F.o).addScaledVector(up, d * (d < 0 ? Math.min(st.open, low) : st.open) * s).addScaledVector(rt, rand(-1, 1) * st.shake * s + (d < 0 ? 0.18 * s : 0)).addScaledVector(F.v.f, d < 0 ? -0.15 * s : 0);
      orient(S, f.mesh, roll + (d < 0 ? PI : 0), s * st.g * (d < 0 ? 0.92 : 1), { yaw: 0.2 * F.sd * d, pitch: -0.15 });
      f.flash = st.flash;
    };
    f.fn(); return f;
  });
  return {
    st, up, rt,
    async bite(wind, snap, wide = 1.5, shut = 0.62) {
      await C.tw(wind, (k, t) => { st.g = pop(seg(t, 0, 0.6)); st.open = lerp(wide * 0.55, wide, k); st.shake = 0.02 * t; }, ease.out);
      st.shake = 0;
      await C.tw(snap, (k) => { st.open = lerp(wide, shut, k); }, acc2);
    },
    done(d = 0.35) { const o0 = st.open; parts.forEach((f) => { const fn = f.fn; f.held = false; f.release(d, (f, k) => { st.open = o0 + 0.4 * ease.in(k); st.shake = 0; fn(); f.fade(k, 0.2); }); }); },
  };
}
export async function crunch(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, skin = sg ? DARK_G : DARK, pal = sg ? DARK_GFX : DARK_FX, ka = C.ka;
  const s = clamp(sizeOf(D) * 0.6, 0.95, 1.9) * (sg ? 1.4 : 1.05);
  charge(C, pal, 0.55); S.setVig(0.5); expr(C, A, 'determined');
  const to = spot(C, 1.3 * s, 1.1);
  blaze(S, A, C.ra + 0.4, bodyH(A) * 1.5, 0.55, { follow: true, pal: skin, speed: 1.6 });
  puffs(S, C.home.clone().setY(0.3), 6, { r: C.ra, s: 0.6 * ka, c: skin[1], a: 0.5, l: 0.7 });
  await dash(C, to, { w: sg ? 0.3 : 0.22, d: 0.22, hop: 0.5, pal: skin, st: R.smoke, tw: 0.18 });
  const p = C.target().setY(Math.max(D.cy, 1.3 * s));
  camD(C, { at: p, r: 2.5 * s, rx: 2.2 * s, with: to, yaw: 1.1, push: 0.06 });
  const F = plane(C, p);
  veil(S, F.at(0, 0, -C.rd - 1.5), 4.5 * s, sg ? 1.8 : 1.2, { pal: skin, alpha: 0.7, glow: 0.8, inn: 0.12 });
  if (sg) for (let i = 0; i < 2; i++) {
    const m = maw(C, F, s * 0.75, DARK, i ? -0.8 : 0.8); await m.bite(0.12, 0.07); m.done(0.2);
    snd('hit'); knock(C); burst(S, p, 1.8, { pal: DARK_FX, life: 0.2 }); shards(S, p, 10, 9, DARK_FX, { s: 0.2 });
  }
  const roll = -0.1 * F.sd, M = maw(C, F, s, skin, roll), wind = 0.28;
  feed(S, p, 6, 3.2 * s, wind + 0.1, { pal: skin, st: R.smoke, w: 0.3 * s });
  // a guard to be crushed
  const guard = shell(S, { pal: PAL.guard, life: wind + 0.1, glow: 0.8, fn: (f, k) => { f.mesh.position.copy(C.target()); size(f.mesh, Math.max(sizeOf(D) * 0.65, 1) * pop(k * 3)); } });
  snd('psychic');
  const body = C.tw(wind + 0.08, (k, t) => pose(C, to.clone().addScaledVector(C.dir, 0.6 * ease.in(t)), lerp(-0.25, 0.4, ease.in(t))), ease.lin);
  await M.bite(wind, 0.08); await body;
  guard.kill();
  const ok = land(C); snd('bighit');
  hitFx(C, p, 1.4 * s, pal, { sx: 1.4, sy: 0.9, roll, post: 1.6, n: 14, order: 24 });
  cut(S, p, 3.2 * s, 0.14 * s, roll, { pal, life: 0.35 });
  for (const d of [1, -1]) { thrust(S, p, 2.6 * s, roll + (d > 0 ? 0 : PI), { pal, n: 6, spread: 0.4 }); sparks(S, p, 14, 18, { pal, dir: M.rt.clone().multiplyScalar(d), spread: 0.3 }); }
  if (ok) { crackGlass(S, p, 2.4 * s, { pal, life: 0.6, order: 25 }); shards(S, p, 18, 10, PAL.guard, { s: 0.18 * s }); }
  shards(S, p, 14, 10, pal, { s: 0.18 * s });
  wave(S, p, 3.4 * s, { pal, w: 0.06, jag: 1, wob: 0.05, lobes: 14, life: 0.4, depthTest: false, order: 24 });
  puffs(S, p.clone().add(V(0, -0.6 * s, 0)), 8, { r: s, s: 0.8 * s, h: s, sp: 3, c: skin[1], a: 0.55 });
  cracks(S, C.dh, 2.8 * s, { pal, glow: 2 });
  S.shake(1);
  surgeHit(C, pal, p, { crater: false });
  if (sg) {
    blaze(S, D, C.rd + 1.5, bodyH(D) * 2.6, 1.0, { pal: skin, speed: 1.8 });
    spiral(S, C.dh, C.rd + 1, 9, 1, { n: 4, pal: skin, st: R.smoke, w: 0.5, spin: 8 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; arc(S, p, p.clone().addScaledVector(F.dir(a), 5), { pal, w: 0.08, life: 0.35, branches: 2 }); }
  }
  // grind
  const grind = 0.3;
  S.emit(grind, 50, () => sparks(S, p.clone().addScaledVector(M.rt, rand(-1.2, 1.2) * s), 1.5, 10, { pal }));
  await C.tw(grind, (k, t) => {
    M.st.flash = 0.5 * (1 - seg(t, 0, 0.35)); M.st.shake = 0.05; M.st.open = 0.62 - 0.14 * Math.abs(Math.sin(t * PI * 3));
    if (C.landed) { D.c.wobble = 1; squash(D, 0.25 * Math.sin(t * PI)); } S.shake(0.4);
  }, ease.lin);
  D.c.obj.scale.setScalar(D.s);
  M.done(0.3); S.setDim(0, 3);
  await C.wait(0.15);
  await home(C, 0.34, 0.5);
}

// ---------- Play Rough: a pink cartoon scuffle bursting with hearts ----------
function hearts(S, p, n, sp, s, o = {}) {
  scatter(S, SPR.heart, p, n, sp, { cols: [0xff58a8, 0xff90c8, 0xff3a80], s, life: 0.8, up: 1.5, drag: 3, g: -0.5, I: 0.6, ...o });
}
export async function playrough(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? FAIRY_G : FAIRY, ka = C.ka;
  const s = clamp(Math.max(sizeOf(D), sizeOf(A) * 0.8) * 1.4, 2.3, 4.2) * (sg ? 1.4 : 1);
  charge(C, pal, 0.1);
  const to = spot(C, -0.3, 0.3);
  cam2(C, { yaw: 1.2, top: 1.5, push: 0.05, k: 4, fill: 1.0 });
  emblem(S, CARD.heart, () => C.mid().add(V(0, topOf(A) - A.cy + 0.5 * ka, 0)), 0.7 * ka, { pal: FAIRY, life: 0.5, pulse: 0.1 });
  snd('pop'); C.play('taunt', 0.3);
  await C.tw(0.24, (k, t) => { pose(C, C.home, 0, Math.sin(t * TAU * 1.5) * 0.2); squash(A, 0.12 * Math.abs(Math.sin(t * TAU))); }, ease.lin);
  C.o.scale.setScalar(A.s); C.o.rotation.copy(C.rot0);
  // bouncy approach
  snd('whoosh'); C.play('attack', 0.6);
  const a0 = C.mid(), b0 = midOf(A, to);
  for (let i = 0; i < 2; i++) trail(S, bez(a0, a0.clone().lerp(b0, 0.5).add(V(i ? 1 : -1, 2.5, 0)), b0), 0.3, { st: R.silk, pal: i ? FAIRY_G : FAIRY, w: 0.25 * ka, len: 0.7 });
  S.emit(0.3, 30, () => spr(S, SPR.heart, C.mid().add(rdir(0.5)), { v: V(0, 1, 0), c: CANDY[Math.floor(rand(0, 2))], s: 0.22 * ka, life: 0.5 }));
  await C.tw(0.3, (k, t) => { const q = C.home.clone().lerp(to, t); q.y = Math.abs(Math.sin(t * PI * 2)) * 0.8 * ka + (t > 0.5 ? lift(C) * (t - 0.5) * 2 : 0); pose(C, q, 0.25); }, ease.lin);

  const p = C.target().addScaledVector(C.dir, -0.3).setY(Math.max(D.cy, s * 0.62)), dur = sg ? 0.95 : 0.7;
  camD(C, { at: p, r: s * 1.05, rx: s * 1.3, yaw: 1.1, push: 0.05 });
  const F = plane(C, p);
  land(C); snd('pop');
  S.post({ ab: 0.25, shock: 0.4, at: p });
  const acc = new THREE.Color(0x8ad0ff);
  glyph(S, CARD.brawl, { pal: FAIRY, life: dur + 0.1, glow: 0.4, order: 25, b: [acc.r, acc.g, acc.b, 0], fn: (f, k) => {
    f.mesh.position.copy(p).addScaledVector(F.v.r, Math.sin(f.t * 9) * 0.15 * s).addScaledVector(F.v.u, Math.abs(Math.sin(f.t * 12)) * 0.08 * s);
    faceCam(S, f.mesh, Math.sin(f.t * 25) * 0.07);
    const g = Math.max(0.001, s * pop(f.t / 0.12) * (1 - ease.in(seg(k, 0.85, 1)))), w = Math.sin(f.t * 38) * 0.06;
    f.mesh.scale.set(g * (1 + w), g * (1 - w), 1);
  } });
  const n = sg ? 12 : 8;
  for (let i = 0; i < n; i++) S.after((i / n) * dur, () => {
    const an = -0.2 + ((i * 0.618 + 0.1) % 1) * (PI + 0.4), o = F.o.clone().addScaledVector(F.v.r, Math.cos(an) * 0.75 * s).addScaledVector(F.v.u, Math.sin(an) * 0.65 * s);
    const pp = [FAIRY, PAL.gold, FAIRY_G][i % 3];
    burst(S, o, 0.38 * s, { pal: pp, life: 0.18, n: 8, order: i % 3 === 2 ? 27 : 24 });
    if (i % 2) emblem(S, CARD.heart, o.clone().addScaledVector(F.v.u, 0.25 * s), 0.2 * s, { pal: FAIRY, life: 0.35, roll: rand(-0.5, 0.5), pulse: 0.1 });
    else popStars(S, o, 2, 0.5 * s, { pal: pp, s: 0.13 * s, a0: an - 0.6, span: 1.2, life: 0.45 });
    hearts(S, o, 2, 4, 0.14 * s);
    if (i) { knock(C, 0.6); if (i % 2 === 0) snd(i % 4 ? 'pop' : 'weak'); }
    if (sg && i % 3 === 0) smear(S, p, 1.15 * s, an, 2.2, { pal: pp, ccw: i % 2 === 0, w: 0.18, life: 0.25, order: 24 });
  });
  S.emit(dur, 14, () => { const a = rand(0, TAU); S.P.add(SH.puff, V(p.x + Math.cos(a) * s * 0.5, 0.3, p.z + Math.sin(a) * s * 0.5), V(Math.cos(a) * 3, 0.5, Math.sin(a) * 3), { c: 0xffd0e8, s: 0.3, s1: 0.6, grow: 1, life: 0.6, drag: 3, a: 0.7 }); });
  if (sg) orbiters(S, SPR.heart, C.dh, 10, s * 0.9, { cols: CANDY, rise: s * 1.3, life: dur + 0.2, s: 0.35, w: 6 });
  await C.tw(dur, (k, t) => { const q = to.clone().addScaledVector(C.dir, 0.3 + Math.sin(t * 30) * 0.2); q.y = Math.max(0, p.y - A.cy) * 0.6; pose(C, q, 0.3, Math.sin(t * 40) * 0.4); }, ease.lin);

  // pop
  snd('bighit'); snd('pop');
  for (let i = 0, N = cnt(12); i < N; i++) { const o = rdir(0.5 * s); S.P.add(SH.puff, p.clone().add(o), o.clone().multiplyScalar(3), { c: i % 2 ? 0xffe0f0 : 0xffb0d8, s: 0.25 * s, s1: 0.4 * s, grow: 1, life: rand(0.4, 0.6), drag: 4, a: 0.85, spin: 2 }); }
  hitFx(C, p, 0.6 * s, pal, { post: 1.2, n: 10 });
  hearts(S, p, sg ? 30 : 14, 5 * s * 0.6, 0.16 * s, { life: 1 });
  popStars(S, p, sg ? 12 : 6, s, { pal: PAL.gold, s: 0.13 * s });
  scatter(S, SPR.petal, p, sg ? 24 : 10, 7, { cols: CANDY, s: 0.18, life: 1.1, g: 2, flip: 8, spin: 6 });
  twinkles(S, p, 14, s, CANDY, { over: 0.5, s: 0.35 });
  emblem(S, CARD.heart, F.at(0, 0.5 * s), 0.45 * s, { pal: FAIRY, life: 0.5, pulse: 0.08 });
  surgeHit(C, pal, p, { crater: false, dust: false, beam: true });
  if (sg) { for (let i = 0; i < 3; i++) wave(S, p, s * (1.6 + i * 0.5), { pal, hue: 0.1 + i * 0.3, w: 0.05, delay: i * 0.08, life: 0.5 }); spiral(S, C.dh, C.rd + 1, 8, 0.9, { n: 4, st: R.prism, pal, w: 0.35 }); }
  S.setDim(0, 3);
  const from = C.o.position.clone(), rb = to.clone().addScaledVector(C.dir, -1.2);
  await C.tw(sg ? 0.45 : 0.3, (k, t) => { const q = from.clone().lerp(rb, k); q.y += Math.sin(t * PI) * 0.6; pose(C, q, -0.2 * Math.sin(t * PI)); if (C.landed) squash(D, 0.2 * spring(t * 0.3, 28, 8)); }, ease.out);
  D.c.obj.scale.setScalar(D.s);
  await home(C, 0.34, 0.6);
}
