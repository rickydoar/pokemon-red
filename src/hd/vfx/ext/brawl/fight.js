import * as THREE from 'three';
import { GEO } from '../../geo.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, ring, flare, sparks, dust, gather, streak } from '../../kit.js';
import { G } from './geo.js';
import { P, prop, view, side, orient, bulk, scaleOf, closeUp, tilt, spot, reach, dash, retreat, jolt, burst, thrust, smear, cleave, fissure, debris, shockSkirt, spikes, impact, surgeOn, surgeHit } from './kit.js';

const PI = Math.PI;
const _m = new THREE.Matrix4(), _p = V(), _s = V();

// A limb swung about a pivot in the view plane. `tip` is how far along local +X the striking point lies.
function limb(C, geo, p, s, pal, o = {}) {
  const S = C.S, sd = o.sd ?? side(C), q = p.clone(), v = view(S), size = s;
  const arm = (o.arm ?? 1.6) * size, end = o.end ?? 0, tip = (o.tip ?? 0.5) * size;
  const along = (a, out = V()) => out.copy(v.r).multiplyScalar(sd * Math.cos(a)).addScaledVector(v.u, Math.sin(a));
  const pivot = q.clone().addScaledVector(along(end), -arm - tip);
  const st = { a: o.start ?? 1.5, g: 0, x: 0 }, push = (o.push || 0) * size;
  const f = prop(S, geo, { pal, acc: 0xfff4e0, glow: 0.9, order: 26, over: 3 + Math.min(C.D.r, 3) });
  const place = () => { f.mesh.position.copy(pivot).addScaledVector(along(st.a, _p), arm - st.x); orient(S, f.mesh, st.a + (o.cock || 0), size * st.g, { flip: sd < 0, yaw: o.yaw ?? -0.3 }); };
  f.fn = place; place();
  const start = st.a, a0 = start + (start - end) * 0.15;
  return {
    f, st, q,
    async swing(wind, hitT) {
      await C.tw(wind, (k) => { st.g = ease.back(k); st.a = lerp(start, a0, k); st.x = push * k; }, ease.lin);
      snd('whoosh');
      if (Math.abs(end - a0) > 0.5) {
        const lead = end + Math.sign(end - a0) * (o.lead ?? 0.12);
        smear(S, pivot, arm + tip + (o.reach ?? 0.5) * size, sd > 0 ? lead : PI - lead, Math.min(3.2, Math.abs(lead - a0) + (o.extra ?? 0.4)), { pal, ccw: (end - a0) * sd > 0, w: o.w ?? 0.32, grow: hitT, life: 0.3 });
      } else streak(S, pivot.clone().addScaledVector(along(a0), arm - push * 2), pivot.clone().addScaledVector(along(end), arm), { pal, r: 0.4 * size, life: hitT + 0.25, len: 1, ease: ease.in, order: 24 });
      await C.tw(hitT, (k) => { st.a = lerp(a0, end, k); st.x = push * (1 - k); }, (t) => t * t);
    },
    done(d = 0.35, follow = 0.3) { f.release(d, (f, k) => { st.a = end + Math.sign(end - start) * follow * ease.out(k); f.flash = 0.35 * (1 - seg(f.t, 0, 0.1)); place(); f.fade(k, 0.4); }); },
  };
}

// ---------- Karate Chop: one clean vertical cut ----------
export async function karatechop(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.surge, pal = sg ? P.ki : P.chop, K = scaleOf(D) * (sg ? 1.5 : 1.15);
  surgeOn(C, pal);
  const to = spot(C, 1.3 * scaleOf(D), 1.0).setY(reach(C, 0.6));
  await dash(C, to, { w: 0.2, d: 0.22, hop: 0.5, pal });
  closeUp(C, { room: sg ? 4.3 : 3.2, up: sg ? 0.75 : 0.5, ang: 70, lead: sg ? 0.3 : 0.6 });
  const p = C.target(), sd = side(C);
  if (sg) for (let i = 0; i < 2; i++) {
    const h = limb(C, G.hand(), p.clone().add(V(0, 0.4, 0)), 1.3 * scaleOf(D), pal, { sd: i ? -sd : sd, start: 0.9, end: -0.25, arm: 1.0 });
    await h.swing(0.08, 0.07); h.done(0.18); snd('hit'); jolt(C);
    cleave(S, p, 3.5, 0.2, i ? 1.0 : 2.1, { pal }); burst(S, p, 1.4, { pal, life: 0.2 });
  }
  const h = limb(C, G.hand(), p.clone().add(V(0, 0.15 * K, 0)), 1.15 * K, pal, { start: 0.95, end: -0.3, arm: 0.9, tip: 0.35, yaw: -0.25, w: 0.36 });
  S.after(0.1, () => flare(S, h.f.mesh.localToWorld(V(1.1, 0, 0)), 0.7 * K, { pal, life: 0.22 }));
  const body = C.tw(0.3, (k, t) => { C.o.position.copy(to); C.o.position.y += Math.sin(t * PI) * 0.6; tilt(C, A, lerp(-0.25, 0.4, ease.in(t))); }, ease.lin);
  await h.swing(sg ? 0.3 : 0.21, 0.08); await body;
  C.hit(); h.done(0.36, 0.15);
  if (sg) closeUp(C, { room: 4.6, up: 0.5, ang: 70, lead: -0.9 });
  const ang = -PI / 2 + sd * 0.18;
  // the cut runs from above the target down to the floor
  const len = Math.min(2.3 * K, (p.y + 2.4 * K) / 2), cutAt = h.q.clone().setY(len);
  cleave(S, cutAt, len, 0.24 * K, ang, { pal, life: 0.45, glow: 1.1, order: 25 });
  cleave(S, cutAt, len * 1.15, 0.06 * K, ang + 0.08, { pal: PAL.gold, life: 0.35 });
  impact(C, p, K, pal, { sx: 0.8, sy: 1.3, roll: 0, post: 1.3 });
  sparks(S, p, 16, 16, { pal, dir: V(0, -1, 0), spread: 0.6 });
  const g0 = C.dh.clone().addScaledVector(C.dir, -1.5 * K), g1 = C.dh.clone().addScaledVector(C.dir, (sg ? 9 : 3) * (sg ? 1 : K));
  fissure(S, g0, g1, 0.7 * K, { pal, heat: 1.2 });
  debris(S, C.dh.clone().setY(0.2), 8, { s: 0.13 * K, sp: 3, up: 7 });
  dust(S, C.dh, 8, { sp: 4, s: 0.5 * Math.min(K, 1.6) });
  surgeHit(C, pal, p, { crater: false });
  if (sg) {
    // a towering crescent of force runs on through the arena
    const wave = (dl, r, pl) => {
      const base = new THREE.Quaternion().copy(S.cam.quaternion); base.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), sd > 0 ? 0 : PI));
      S.shape('energy', GEO.arc(2.2, 0.5), { pal: pl, life: 0.75 + dl, glow: 1.2, order: 25, depthTest: false, flow: [0.5, 0.8, 0, -1.6], mask: [1, 0.3, 0.3, 0.6], ext: [1, 0.85, 0, 0], fn: (f) => {
        const k = seg(f.t, dl, 0.75 + dl); f.mesh.visible = k > 0;
        f.mesh.position.copy(p).addScaledVector(C.dir, lerp(0, 6.5, 1 - (1 - k) ** 2)); f.mesh.position.y = Math.max(p.y, r * 0.75);
        f.mesh.quaternion.copy(base); f.mesh.scale.set(r * 0.8, r * (0.7 + 0.5 * ease.out(k)), r); f.ero = seg(k, 0.35, 1);
      } });
    };
    wave(0, 3.6, pal); wave(0.1, 2.8, PAL.gold);
    for (let i = 0; i < 6; i++) S.after(i * 0.05, () => { const c = g0.clone().lerp(g1, i / 6); spikes(S, c, 3, 3.4, { pal, w: 0.4, up: 2.2, life: 0.5 }); debris(S, c.clone().setY(0.2), 4, { s: 0.22, up: 9 }); });
  }
  await C.tw(sg ? 0.6 : 0.3, (k) => { C.o.position.copy(to); tilt(C, A, 0.4 * (1 - k)); });
  await retreat(C, 0.34, 0.5);
}

// ---------- Double Kick: a driving low kick, then a rising high kick ----------
async function kick(C, p, K, pal, high, to, quick = 1) {
  const S = C.S, sd = side(C);
  const L = limb(C, G.foot(), p, 1.15 * K, pal, high
    ? { start: -0.15, end: 0.55, arm: 1.0, push: 0.3, cock: -0.12, yaw: -0.3, tip: 0.35, reach: 0.4, w: 0.3, extra: 0.1, lead: 0.45 }
    : { start: -0.12, end: -0.08, arm: 1.5, push: 1.0, cock: 0.05, yaw: -0.4, tip: 0.35 });
  const wind = 0.13 * quick, hitT = 0.08;
  const body = C.tw(wind + hitT + 0.04, (k, t) => { C.o.position.copy(to).addScaledVector(C.dir, Math.sin(t * PI) * 0.4); C.o.position.y += Math.sin(t * PI) * (high ? 0.7 : 0.15); tilt(C, C.A, -0.3 * Math.sin(t * PI), 0, (high ? -1 : 1) * t * TAU * (C.A.c.hd || bulk(C.A) > 2.6 ? 0 : 1)); }, ease.lin);
  await L.swing(wind, hitT);
  const roll = (sd > 0 ? 0 : PI) + (high ? 0.75 * sd : 0);
  if (!high) { thrust(S, p, 1.8 * K, roll, { pal, n: 5, spread: 0.45, life: 0.3 }); ring(S, p, 1.6 * K, { pal, face: C.dir, life: 0.28, w: 0.3, depthTest: false, order: 25 }); }
  return { body, L, roll };
}
export async function doublekick(C) {
  const S = C.S, D = C.D, sg = C.surge, pal = sg ? P.fangG : P.kick, K = scaleOf(D) * (sg ? 1.45 : 1.05);
  surgeOn(C, pal);
  const to = spot(C, 1.8 * scaleOf(D), 1.1).setY(reach(C, 0.6));
  await dash(C, to, { w: 0.2, d: 0.22, hop: 0.6, pal });
  closeUp(C, { room: sg ? 4.1 : 3.0, ang: 72, up: sg ? 0.4 : 0.2, lead: 0.75 });
  const low = C.target().setY(Math.max(0.75 * K, D.cy * 0.75)), high = C.target().setY(Math.max(1.35 * K, D.cy + D.h * 0.2));
  for (let i = 0; i < (sg ? 3 : 1); i++) {
    const hi = i % 2 === 1, at = hi ? high : low;
    const { body, L } = await kick(C, at, K, pal, hi, to, sg ? 0.8 : 1);
    L.done(0.16, hi ? 0.25 : 0);
    snd('hit'); jolt(C, 1); burst(S, at, 1.15 * K, { pal, life: 0.25 }); sparks(S, at, 14, 13, { pal });
    dust(S, C.dh, 6, { sp: 4, s: 0.45 * K, dir: C.dir }); S.post({ ab: 0.2, at });
    await body; await C.wait(sg ? 0.06 : 0.1);
  }
  const { body, L, roll } = await kick(C, high, 1.15 * K, sg ? PAL.gold : pal, true, to);
  L.done(0.3, 0.2);
  const landed = C.hit();
  impact(C, high, 1.1 * K, pal, { post: 1.3 });
  thrust(S, high, 2.1 * K, roll, { pal, n: 7 });
  surgeHit(C, pal, high, { beam: true });
  if (sg) {
    // a whirlwind of afterimage kicks
    const c = C.target().setY(high.y + 0.2), sd = side(C);
    for (let i = 0; i < 4; i++) S.after(0.05 + i * 0.08, () => {
      const a = i * 1.7 + 0.6;
      smear(S, c, 2.6 + (i % 2) * 0.6, a, 2.6, { pal: i % 2 ? PAL.gold : pal, ccw: sd > 0, w: 0.25, life: 0.4 });
      const v = view(S); burst(S, c.clone().addScaledVector(v.r, Math.cos(a) * 2.3).addScaledVector(v.u, Math.sin(a) * 1.8), 1.2, { pal, life: 0.2 });
    });
  }
  await body;
  await C.tw(sg ? 0.6 : 0.34, (k, t) => { if (landed) D.c.obj.position.y = Math.sin(t * PI) * (sg ? 2.5 : 0.6); }, ease.lin);
  D.c.obj.position.y = 0;
  await retreat(C, 0.34, 0.5);
}

// ---------- Brick Break: smash straight through a wall ----------
export async function brickbreak(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.surge, pal = sg ? P.ki : P.brk, kd = scaleOf(D), K = kd * (sg ? 1.45 : 1.1);
  surgeOn(C, pal);
  const to = spot(C, (sg ? 3.8 : 3.5) * kd, 0.9).setY(reach(C, 0.6));
  await dash(C, to, { w: 0.2, d: 0.22, hop: 0.4, pal });
  closeUp(C, { room: sg ? 4.1 : 3.1, ang: 74, lead: sg ? 1.7 : 1.35, up: sg ? 0.4 : 0.15 });
  // The wall stands between the fighters, turned a little toward the camera so its courses read.
  const nrm = C.dir.clone().negate().add(V(0.75, 0, 0)).normalize(), across = V(-nrm.z, 0, nrm.x);
  const bs = 0.6 * kd * (sg ? 1.3 : 1), rows = sg ? 8 : 6, cols = sg ? 4 : 3;
  const base = C.dh.clone().addScaledVector(C.dir, -(Math.min(D.r, 2.4) + 0.9 * kd)).add(V((sg ? -0.8 : -0.3) * kd, 0, 0));
  const wq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), nrm.clone().negate(), V(0, 1, 0)));
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = (c - (cols - 1) / 2 + (r % 2 ? 0.25 : -0.25)) * bs * 1.04;
    cells.push({ p: base.clone().addScaledVector(across, x).setY((r + 0.5) * bs * 0.53), d: r * 0.025 + c * 0.01 });
  }
  const build = 0.28;
  const wall = prop(S, G.brick(), { n: cells.length, pal: P.clay, style: 'matte', glow: 0.15, order: 14, ink: 0.012, fn: (f) => {
    cells.forEach((b, i) => { const k = seg(f.t, b.d * 0.6, b.d * 0.6 + 0.14); _p.copy(b.p); _p.y += (1 - ease.out(k)) * 1.2 * bs; f.mesh.setMatrixAt(i, _m.compose(_p, wq, _s.setScalar(Math.max(0.001, bs * ease.back(k))))); });
    f.mesh.instanceMatrix.needsUpdate = true; f.flash = 0.5 * (1 - seg(f.t, 0, build));
  } });
  snd('rock'); dust(S, base, 6, { s: 0.45 * kd });
  const hitP = base.clone().setY(clamp(D.cy, bs * 1.2, rows * bs * 0.4));
  // fist cocks back, then drives through
  const sd = side(C), v = view(S), q = hitP, size = 0.9 * K;
  const fwd = v.r.clone().multiplyScalar(sd).addScaledVector(v.f, -0.35).normalize();
  const st = { x: -2, g: 0 };
  const fist = prop(S, G.fist(), { pal, acc: 0xfff4e0, glow: 1, order: 26, over: 3.5 });
  const place = () => { fist.mesh.position.copy(q).addScaledVector(fwd, st.x * size); orient(S, fist.mesh, 0, size * st.g, { flip: sd < 0, yaw: 0.4, pitch: 0.2 }); };
  fist.fn = place; place();
  gather(S, () => fist.mesh.position, 20, 1.8 * K, { pal, over: 0.15, life: 0.22 });
  await C.tw(sg ? 0.45 : build, (k) => { st.g = ease.back(seg(k, 0, 0.6)); st.x = lerp(-1.0, -1.35, k); C.o.position.copy(to).addScaledVector(C.dir, -0.4 * k); tilt(C, A, -0.2 * k); }, ease.out);
  snd('whoosh');
  streak(S, fist.mesh.position.clone().addScaledVector(fwd, -1), q, { pal, r: 0.5 * size, life: 0.3, len: 1, ease: ease.in });
  await C.tw(0.07, (k) => { st.x = lerp(-1.35, -0.4, k); C.o.position.copy(to).addScaledVector(C.dir, lerp(-0.4, 0.6, k)); tilt(C, A, 0.35); }, (t) => t * t);
  wall.kill();
  C.hit();
  const through = C.dir.clone().add(V(0.25, 0, 0)).normalize();
  debris(S, hitP, cells.length, { exact: true, geo: G.brick(), pal: P.clay, glow: 0, flash: 0.6, life: 1.4, floor: 0.25, init: (i) => {
    const b = cells[i], off = b.p.clone().sub(hitP), near = 1 / (0.6 + off.length() / kd);
    return { p: b.p.clone(), q: wq.clone(), s: V(1, 1, 1).multiplyScalar(bs * rand(0.75, 1)), v: off.multiplyScalar(3).addScaledVector(through, (3 + 7 * near) * (sg ? 1.5 : 1)).add(V(rand(-1, 2), rand(2, 6), rand(-1, 1))) };
  } });
  debris(S, hitP, 14, { pal: P.clay, dir: through, sp: 7, up: 5, s: 0.12 * kd });
  for (let i = 0; i < 6; i++) S.P.add(SH.puff, hitP.clone().add(rdir(0.6 * kd)), rdir(3).addScaledVector(through, 3), { c: 0xe8b090, s: 0.3 * K, s1: 0.7 * K, grow: 1, life: 0.7, drag: 3, a: 0.6 });
  fist.release(0.4, (f, k) => { st.x = lerp(-0.4, 0.9, ease.out(seg(k, 0, 0.4))); f.flash = 0.4 * (1 - seg(f.t, 0, 0.12)); place(); f.fade(k, 0.4); });
  impact(C, hitP, 1.05 * K, pal, { post: 1.5, n: 12 });
  thrust(S, hitP, 2.6 * K, sd > 0 ? 0 : PI, { pal, n: 8, spread: 0.5, life: 0.4 });
  ring(S, hitP, 2.6 * K, { pal, face: nrm, life: 0.4, w: 0.25 });
  // a guard shattering behind the bricks
  S.shape('energy', GEO.dome(), { pal: PAL.guard, life: 0.3, glow: 1, order: 15, flow: [2, 1, 0, 0], ext: [0, 0.5, 0, 1], fn: (f, k) => { f.mesh.position.copy(C.dh); f.mesh.scale.setScalar((Math.max(D.h, Math.min(D.r, 2.4) * 1.3) + 0.3) * (1 + k * 0.3)); f.ero = 0.35 + k * 0.65; f.op = 0.6; } });
  for (let i = 0; i < cnt(14); i++) S.P.add(SH.shard, C.target().add(rdir(0.8 * kd)), rdir(6).addScaledVector(through, 4), { c: PAL.guard[1 + (i % 2)], s: 0.16 * kd, s1: 0.05, life: 0.6, g: 10, drag: 2, spin: 10, I: 0.8 });
  S.shake(0.9);
  surgeHit(C, pal, C.target());
  if (sg) {
    const end = hitP.clone().addScaledVector(C.dir, 12);
    S.tube('fire', { a: hitP, b: end, pal, life: 0.7, r0: 1, r1: 2.6, cap: 0.2, flow: [2, 0.2, 0.3, -3], mask: [0, 0.2, 0.5, 0], ext: [0.1, 0.3, 0, 0], wob: [0.3, 2, 14, 0.8], fn: (f, k) => { f.win(seg(k, 0.3, 1), ease.out(seg(k, 0, 0.25))); f.ero = seg(k, 0.3, 1); } });
    shockSkirt(S, C.dh, 8, 1.5, pal, 0.6);
  }
  await C.wait(sg ? 0.65 : 0.4);
  await retreat(C, 0.36, 0.5);
}
