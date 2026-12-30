import { V, UP, TAU, seg, rdir, ease, clamp, lerp, rand } from '../../../stage.js';
import { snd, flare, glowAt, sparks, gather, groundRing, cracks, faceCam } from '../../../kit.js';
import { scr, tint, camRight } from '../../mind/core.js';
import { E, emblem, place, wave, arcs, ripples, seal, glintLine, glow, veil, burst } from '../../mind/cards.js';
import { R, PROF, ribbon, bez, helix, basis } from '../../mind/ribbons.js';
import { skyDome, hoop } from '../../mind/solids.js';
import { ghostSource } from '../../mind/ghost.js';
import { bolt, crackle, loop } from '../../earth/bolt.js';
import { blaze, strike, behind, inShot, headOf, mouthOf, sizeOf, scaleOf, radOf, bodyH, baseOf, flash, expr, onEnd, frame, surgeOn, impact, spiral, feed } from '../../mind/common.js';
import { FP } from './core.js';
import { SP, sp } from './sprites.js';
import { GC, gcard, shadowPool, nova, gloom } from './cards.js';
import { VX, vortex, tongue } from './flow.js';
import { pop, facing, viewOf, hold, dFlash, burstOf, motes, souls, wisps, fog, orbit, wisp, duel, chaseCam, meleeAt, dash, clashCam, retreat, jolt, shiver } from './common.js';

const kOf = (s) => clamp(scaleOf(s), 0.85, 1.5);
const MURK = [0x2a1450, 0x3c1c70, 0x1c0c38];
const murk = (S, p, n, o = {}) => fog(S, p, n, { cols: MURK, a: 0.6, I: 0.5, ...o });
const foot = (s) => s.home.clone().setY(baseOf(s));
const ZAP = [0x5a20c0, 0xb070ff];
// Push a point deeper into the shot while keeping its place on screen.
const loom = (F, p, d) => { const v = p.clone().sub(F.pos); return p.clone().addScaledVector(v, d / Math.max(1, v.length())); };

// Tendrils of shadow bursting from a point.
function tendrils(S, p, n, len, o = {}) {
  const rt = camRight(S), up = V(0, 1, 0).applyQuaternion(S.cam.quaternion);
  for (let i = 0; i < n; i++) {
    const an = (i / n) * TAU + rand(0.5), d = rt.clone().multiplyScalar(Math.cos(an)).addScaledVector(up, Math.sin(an)), t = rt.clone().multiplyScalar(-Math.sin(an)).addScaledVector(up, Math.cos(an));
    const L = len * rand(0.7, 1.2), e = p.clone().addScaledVector(d, L); e.y = Math.max(0.15, e.y);
    const c = p.clone().addScaledVector(d, L * 0.5).addScaledVector(t, L * 0.4 * (o.curl ?? 1));
    ribbon(S, bez(p.clone(), c, e), { st: R.smoke, pal: o.pal || FP.ghost, w: (o.w || 0.3) * rand(0.8, 1.2), life: o.life || 0.55, win: 0.9, n: 20, delay: rand(0, 0.06), I: 1 });
  }
}

// ---------- Lick: a long spectral tongue slurps up the target ----------
export async function lick(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = FP.hex, kd = kOf(D), ka = kOf(A);
  surgeOn(C, pal, 0.25);
  chaseCam(C); expr(C, A, 'happy');
  murk(S, foot(A).add(V(0, 0.3, 0)), 5, { r: radOf(A), s: 0.7 * ka, l: 0.7 });
  await C.windup(0.2, 0.4);
  const W = clamp(sizeOf(D) * 0.2, 0.3, 0.75) * (Sg ? 1.3 : 1);
  const spot = meleeAt(C, 1.2 + W * 2, 0.5).setY(clamp((D.cy - A.cy) * 0.5, 0, 1.5));
  await dash(C, spot, { pal: FP.ghost, st: R.smoke, w: 0.28, n: 3, hop: 0.5, quiet: true });
  const p = C.target(), H = clamp(bodyH(D), 1, 3.4), y0 = baseOf(D) + H * 0.3;
  const F = clashCam(C, p, Math.max(H * 0.8, 1.3) * (Sg ? 1.4 : 1), { ang: 1.2 });
  const sd = facing(C), vw = viewOf(S);
  const near = Math.min(radOf(D), 2) * 0.75;
  const up = vw.b.clone().addScaledVector(UP, 0.7).normalize();

  // One slurp from low on the near side up over the head.
  const slurp = async (w, { out = 0.12, drag = 0.3, back = 0.16, from = () => mouthOf(C), flip = 1, first = true } = {}) => {
    const st = { reach: 0, u: 0 };
    const tipAt = (u, o) => {
      const y = lerp(y0, y0 + H * 0.85, flip > 0 ? u : 1 - u);
      return o.copy(p).setY(y).addScaledVector(vw.r, sd * lerp(-0.25, 0.35, u) * Math.min(radOf(D), 1.8) + sd * Math.sin(u * Math.PI) * 0.2).addScaledVector(vw.b, near);
    };
    const tip = V(), c1 = V(), c2 = V();
    const f = hold(C, tongue(S, { life: 3, fn: (f) => {
      const a = from(); tipAt(st.u, tip);
      const L = a.distanceTo(tip);
      c1.copy(a).lerp(tip, 0.5); c1.y = Math.max(w, c1.y - L * (0.15 + 0.25 * st.u) * flip);
      c2.copy(tip).addScaledVector(vw.r, -sd * L * lerp(0.25, 0.12, st.u)); c2.y = Math.max(w * 0.8, c2.y - H * (0.3 + 0.4 * st.u) * flip);
      f.set(a, c1, c2, tip, w, st.reach, up, 0.3);
    } }));
    snd('pop');
    await C.tw(out, (k) => { st.reach = k; if (first) C.lunge(1); }, ease.out);
    let hit = C.connected;
    if (first) { hit = strike(C); impact(C, p, FP.tongue, 0.7); } else jolt(C);
    const mid = tipAt(0.5, V());
    // glistening trail left on the target
    const t0 = tipAt(0, V()), t1 = tipAt(1, V());
    for (let i = 0; i < 3; i++) { const o = vw.r.clone().multiplyScalar((i - 1) * w * 0.6); ribbon(S, bez(t0.clone().add(o), mid.clone().add(o).addScaledVector(vw.r, sd * 0.3), t1.clone().add(o)), { st: R.line, pal: FP.drool, c2: 0xffffff, w: w * (i === 1 ? 0.16 : 0.1), life: drag + 0.5, n: 16, prof: PROF.leaf, I: 0.6, fn: (r, k, t) => { r.b = ease.io(seg(t, 0, drag)); r.a = seg(t, drag, drag + 0.5) * 0.6; r.op = 0.8 * (1 - seg(t, drag, drag + 0.5)); } }); }
    S.emit(drag, 40, () => sp(S, SP.goo, tipAt(st.u, V()), { v: rdir(2.5).add(V(0, 2, 0)), c: 0xc8d8ff, s: rand(0.1, 0.18) * kd, life: 0.5, g: 12 }));
    await C.tw(drag, (k, t) => { st.u = k; if (hit) { D.c.wobble = 0.5; dFlash(C, pal[1], 0.2 * t); D.c.obj.rotation.z = C.drot0.z - sd * 0.08 * Math.sin(t * Math.PI); } }, ease.io);
    burstOf(S, SP.goo, tip, 7, 4, { c: 0xc8d8ff, s: 0.16 * kd, g: 12, drag: 1, up: 2, upright: true, life: 0.6 });
    C.tw(back, (k) => { st.reach = 1 - k; }, ease.in).then(() => f.kill());
    return hit;
  };
  const hit = await slurp(W);
  if (Sg) {
    await slurp(W * 0.9, { out: 0.08, drag: 0.22, back: 0.12, flip: -1, first: false });
    // extra tongues reaching out of rifts on either side
    const depth = -p.clone().sub(F.pos).dot(F.back) + 0.3;
    const extra = [-1, 1].map((s) => {
      const o = inShot(F, s * 0.72, 0.55, depth).p, w = W * 0.8;
      gcard(S, GC.pool, { pal: FP.ghost, life: 0.6, order: 17, glow: 1, z: rand(0, 5), w: 8, fn: (f, k) => { place(S, f.mesh, o, 'cam', f.t * 3); f.mesh.scale.setScalar(w * 2.6); f.A.y = ease.out(seg(k, 0, 0.25)); f.ero = seg(k, 0.65, 1); } });
      wave(S, o, w * 2.4, { pal, life: 0.4, w: 0.05 }); murk(S, o, 4, { r: 0.4, s: w * 2 });
      return slurp(w, { out: 0.1, drag: 0.26, back: 0.14, from: () => o, flip: s, first: false });
    });
    await Promise.all(extra);
    nova(S, p, 3.5 * kd, { pal: FP.ghost }); tendrils(S, p, 8, 3.5, { w: 0.45 });
    shadowPool(S, C.dh, 4, 1.2);
  }
  if (hit) {
    // a numbing shiver
    expr(C, D, 'hurt');
    crackle(S, p, Math.max(radOf(D), H * 0.5), 0.4, { pal: [FP.zap[0], FP.zap[1]], rate: 16, w: 0.03 });
    for (const s of [-1, 1]) sp(S, SP.goo, scr(S, headOf(D), s * radOf(D) * 0.7, -H * 0.1, 0.4), { v: vw.r.clone().multiplyScalar(s * 1.5).setY(2.5), c: 0x80c8ff, s: 0.24 * kd, g: 7, drag: 1, life: 0.6, rot: -s * 0.5 });
    wave(S, C.dh, radOf(D) + 1.5, { pal, face: 'ground', life: 0.45, order: 4 });
  }
  await C.tw(0.36, (k, t) => { C.lunge(1 - t); if (hit) { shiver(C, 0.07 * (1 - t), t); dFlash(C, pal[1], 0.25 * (1 - t)); } }, ease.lin);
  S.setDim(0, 4);
  await retreat(C, F, 0.32);
}

// ---------- Night Shade: darkness falls and a towering phantom engulfs the target ----------
function wraith(S, at, s, life, o = {}) {
  const st = { rise: 0, eyes: 0, reach: 0, flash: 0, s: 1 };
  const f = gcard(S, GC.wraith, { pal: o.pal || FP.shade, life, order: o.order ?? 6, glow: 1.1, pull: o.pull, fn: (f) => {
    const sc = s * st.s;
    f.mesh.position.copy(scr(S, at, (o.x || 0) * s, (st.rise - 1) * s * 0.9 + Math.sin(f.t * 4) * 0.04 * s));
    faceCam(S, f.mesh, (o.roll || 0) + Math.sin(f.t * 3) * 0.03);
    f.mesh.scale.set(sc * (0.7 + 0.3 * st.rise), sc * (0.5 + 0.5 * st.rise), 1);
    f.A.y = st.eyes; f.A.z = st.reach; f.A.w = st.flash; f.op = Math.min(1, st.rise * 2) * (o.op ?? 1);
  } });
  f.st = st; return f;
}
export async function nightshade(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = FP.shade2, ka = kOf(A), kd = kOf(D), K = Sg ? 1.4 : 1;
  S.setDim(0.85, 8); S.setVig(0.6);
  const ch = Sg ? 0.6 : 0.5, rise = 0.55, crush = 0.14, tail = Sg ? 0.7 : 0.5, all = ch + rise + crush + tail;
  const F = frame(C, A, { ang: 0.6, pad: 0.7, top: 1.2 * K, ground: true, push: 0.1 });
  const dome = skyDome(S, all + 0.4, { pal: [0x030208, 0x120a28, 0x2c1c58, 0x8070ff], alpha: 0.9, inn: 0.3, out: 0.6, r: 40, pull: behind(F, A) + 1, fade: 0.25, floor: 1 });
  gloom(S, all + 0.2, { density: 0.75 });
  C.play('charge', ch); expr(C, A, 'determined'); snd('psychic');
  shadowPool(S, C.home, radOf(A) + 2 * K, ch + 0.6, { pal: FP.shade });
  blaze(S, A, radOf(A) + 0.4, bodyH(A) * 1.6, ch + 0.2, { pal: FP.shade, speed: 1.3, follow: true });
  // the attacker's shadow swells up behind it
  const src = ghostSource(A.c); onEnd(C, () => src.release());
  const back = loom(F, C.home, radOf(A) + 1.5).setY(0), gs = clamp(3.2 / Math.max(1, sizeOf(A)), 1.5, 2.6) * (Sg ? 1.2 : 1);
  src.spawn(S, [0, 0x0c0620, 0x7a60ff], ch + 0.05, (f, k) => { const e = ease.out(k); f.obj.position.copy(C.home).lerp(back, e); f.obj.scale.setScalar(A.s * lerp(1, gs, e)); f.op = Math.min(1, k * 3) * 0.95; });
  S.after(ch * 0.4, () => glintLine(S, mouthOf(C).add(V(0, bodyH(A) * 0.15, 0)), 1.4 * ka, { pal, life: 0.3 }));
  souls(S, C.mid(), 5 * K, 3, [0x8a78ff, 0xb0a0ff], { r: radOf(A), s: 0.3 * ka, life: 0.7, over: 0.2 });
  await C.tw(ch, (k) => { C.lunge(-0.6 * k); flash(A, 0x3020a0, 0.3 * k); tint(C, 0xb0a0e8, k * 0.8); }, ease.out);
  flash(A); C.lunge(0); expr(C, A, null);

  const s = clamp(sizeOf(D) * 1.5, 2.6, 4.6) * (Sg ? 1.25 : 1);
  const p = C.target(), ctr = C.dh.clone().setY(Math.max(s * 0.85, D.cy + s * 0.45));
  const F2 = frame(C, D, { ang: 0.7, pitch: -0.02, fov: 44, pad: 0.4, ground: true, push: 0.08, wide: s * (Sg ? 1.2 : 0.6), pts: [ctr.clone().setY(ctr.y + s * 0.95)] });
  const pull = (dome.pull = behind(F2, D) + 0.5);
  const at = loom(F2, ctr, radOf(D) + 1.5);
  veil(S, at, s * 2.2, rise + crush + tail, { pal: FP.shade, alpha: 0.7, glow: 0.8, pull });
  shadowPool(S, C.dh, s * 1.5, rise + crush + tail + 0.5, { pal: FP.shade, n: 11, grow: 0.5 });
  const W = [wraith(S, at, s, rise + crush + tail, { pull, pal: [0x07040f, 0x2a1860, 0x8a70ff, 0xff4060] })];
  if (Sg) for (const d of [-1, 1]) W.push(wraith(S, at, s * 0.7, rise + crush + tail, { pull, x: d * 1.5, roll: -d * 0.25, order: 5, op: 0.85, pal: [0x07040f, 0x2a1860, 0x6a50e0, 0xff4060] }));
  // shadows crawling in from the attacker
  for (let i = 0; i < 5; i++) {
    const an = (i / 5) * TAU, e = C.dh.clone().add(V(Math.cos(an) * s * 1.6, 0.15, Math.sin(an) * s * 1.6)), m = e.clone().lerp(p, 0.5).setY(0.2);
    ribbon(S, bez(e, m, p), { st: R.smoke, pal: FP.shade, c2: pal[1], w: 0.35 * kd, life: rise + 0.1, delay: i * 0.04, win: 0.8, ease: ease.in, n: 20 });
  }
  murk(S, C.dh.clone().setY(0.3), 8, { r: s * 0.8, s: 1.3 * kd, over: 0.4 });
  expr(C, D, 'surprised');
  S.after(rise * 0.55, () => { snd('faint'); S.post({ ab: 0.5, at: p }); });
  await C.tw(rise, (k, t) => {
    for (const w of W) { w.st.rise = ease.out(seg(t, 0, 0.6)); w.st.eyes = ease.out(seg(t, 0.4, 0.7)); w.st.reach = ease.io(seg(t, 0.6, 1)) * 0.3 + Math.sin(t * 12) * 0.04; }
    shiver(C, 0.03 * t, t); dFlash(C, 0x201040, 0.3 * t);
  }, ease.lin);
  await C.tw(crush, (k) => { for (const w of W) { w.st.reach = 0.3 + 0.7 * k; w.st.s = 1 - 0.18 * k; w.st.flash = k * 0.5; } }, ease.in);

  const hit = strike(C); impact(C, p, pal, 1.5); S.shake(0.9);
  S.post({ impact: Sg ? 0.5 : 0, ab: 0.8, blur: 0.5, shock: 0.9, at: p });
  nova(S, p, s * 0.9, { pal: FP.shade, life: 0.55 });
  nova(S, scr(S, p, 0, 0, -radOf(D)), s * 1.5, { pal: FP.void, life: 0.7, delay: 0.08, depthTest: true, order: 7, pull });
  tendrils(S, p, Sg ? 12 : 8, s * 1.1, { pal: FP.shade, w: 0.16 * s });
  wave(S, p, s * 1.1, { pal, life: 0.5, wob: 0.03, lobes: 9, w: 0.04 });
  wave(S, C.dh, s * 1.8, { pal, face: 'ground', life: 0.6, order: 4 });
  souls(S, p, 8 * K, 7 * kd, [0x8a78ff, 0xc0b0ff], { s: 0.36 * kd });
  if (Sg) { vortex(S, C.dh, radOf(D) + 1, 9, 1, { st: VX.shadow, pal: FP.shade, top: 1.8, spin: 1.6 }); cracks(S, C.dh, 5, { pal, glow: 2 }); }
  S.after(0.2, () => S.setDim(0, 3));
  await C.tw(tail, (k, t) => {
    for (const w of W) { w.ero = ease.out(seg(t, 0, 0.8)); w.st.flash = 0.5 * (1 - seg(t, 0, 0.3)); w.st.s = 0.82 + 0.3 * ease.out(t); }
    tint(C, 0xb0a0e8, 0.8 * (1 - t)); shiver(C, 0, 0);
    if (hit) { dFlash(C, 0x4020c0, 0.4 * (1 - t)); D.c.obj.position.y = Math.sin(Math.PI * t) * (Sg ? 1.2 : 0.3); } else dFlash(C);
  }, ease.lin);
}

// ---------- Shadow Claw: a phantom hand rakes rifts through the dark ----------
function rake(S, c, L, roll, flip, o = {}) {
  const sweep = o.sweep || 0.13, life = o.life || 0.6, pal = o.pal || FP.claw;
  const vw = viewOf(S), ax = vw.r.clone().applyAxisAngle(vw.b, roll), dn = vw.u.clone().applyAxisAngle(vw.b, roll).negate();
  gcard(S, GC.rift, { pal, life, order: 27, depthTest: false, glow: 1.1, w: rand(0, 5), fn: (f, k) => {
    place(S, f.mesh, c, 'cam', roll); f.mesh.scale.set(L * 1.05 * flip, L * 1.1, 1);
    f.A.y = ease.out(seg(f.t, 0.02, sweep + 0.04)); f.A.z = ease.in(seg(k, 0.45, 1)); f.op = 1 - seg(k, 0.8, 1);
  } });
  if (o.hand !== false) gcard(S, GC.hand, { pal, life: sweep + 0.16, order: 29, depthTest: false, glow: 1, z: flip, fn: (f) => {
    const u = ease.out(seg(f.t, 0, sweep + 0.04));
    f.mesh.position.copy(c).addScaledVector(dn, lerp(-L * 1.2, L * 0.6, u)).addScaledVector(ax, flip * Math.sin(u * Math.PI) * L * 0.15);
    faceCam(S, f.mesh, roll + flip * lerp(0.3, -0.2, u)); f.mesh.scale.setScalar(L * 0.95);
    f.A.y = u; f.op = Math.min(1, f.t / 0.04); f.ero = seg(f.t, sweep * 0.8, sweep + 0.1);
  } });
  for (let i = 0; i < 3; i++) {
    const off = (i - 1) * L * 0.38, a = c.clone().addScaledVector(ax, off).addScaledVector(dn, -L), b = c.clone().addScaledVector(ax, off).addScaledVector(dn, L * 1.2);
    ribbon(S, bez(a, c.clone().addScaledVector(ax, off + flip * L * 0.3), b), { st: R.smoke, pal, w: L * 0.12, life: 0.45, delay: 0.05 + i * 0.02, win: 0.8, n: 16 });
  }
  sparks(S, c, 16, 13, { pal: FP.claw2, dir: dn, spread: 0.6, g: 3 });
  motes(S, c, 8, 4, [FP.claw[2], FP.claw2[1]], { r: L * 0.6, s: 0.12 * L, life: 0.6, g: -3, over: 0.15 });
}
export async function shadowclaw(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = FP.claw2, ka = kOf(A), kd = kOf(D);
  surgeOn(C, pal, 0.5);
  const L = clamp(sizeOf(D) * 0.8, 1.3, 2.8) * (Sg ? 1.3 : 1), hs = clamp(sizeOf(A) * 0.62, 1, 2) * (Sg ? 1.3 : 1), w = Sg ? 0.4 : 0.34;
  const F = frame(C, A, { ang: 0.9, pad: 0.5, lead: hs * 0.6, top: hs * 0.8, wide: hs * 0.6 });
  const sd = facing(C), hp = scr(S, C.mid(), sd * (Math.min(radOf(A), 1.8) * 0.9 + hs * 0.7), hs * 0.35, 0.6);
  expr(C, A, 'determined'); snd('psychic');
  blaze(S, A, radOf(A) + 0.3, bodyH(A) * 1.4, w + 0.1, { pal: FP.claw, follow: true, speed: 1.5 });
  veil(S, scr(S, C.mid(), 0, 0, -radOf(A) - 1), sizeOf(A) * 2.5, w + 0.05, { pal: FP.claw, alpha: 0.5, pull: behind(F, A), inn: 0.1 });
  gcard(S, GC.hand, { pal: FP.claw, life: w + 0.02, order: 26, depthTest: false, glow: 1, z: sd, fn: (f, k) => {
    const g = pop(k / 0.5); place(S, f.mesh, scr(S, hp, 0, (1 - g) * -0.5 * hs), 'cam', sd * (2.4 + Math.sin(f.t * 20) * 0.05));
    f.mesh.scale.setScalar(hs * Math.max(0.01, g)); f.A.y = 0.5 + 0.5 * Math.sin(f.t * 14);
  } });
  S.after(w * 0.55, () => { flare(S, scr(S, hp, sd * hs * 0.55, hs * 0.55), hs * 0.45, { pal, life: 0.2, sx: 1.6 }); snd('grass'); });
  murk(S, hp, 4, { r: hs * 0.5, s: hs * 0.7, l: 0.5 });
  await C.windup(w, 0.5, (k) => flash(A, pal[1], 0.2 * k));
  flash(A);
  const spot = meleeAt(C, 1.0, 1.1);
  chaseCam(C);
  shadowPool(S, C.home, radOf(A) + 1, 0.6, { pal: FP.claw });
  await dash(C, spot, { pal: FP.claw, st: R.smoke, w: 0.35, n: 3, hop: 0.3, d: 0.2, quiet: true });
  const p = C.target().setY(Math.max(D.cy, L * 0.8));
  const F2 = clashCam(C, p, L * (Sg ? 1.7 : 1.3), { ang: 1.1, roll: 0.04 });
  const m = facing(C), c = scr(S, p, 0, 0, Math.min(radOf(D), 2) * 0.6);
  veil(S, scr(S, p, 0, 0, -radOf(D) - 1), L * 3, Sg ? 1.4 : 0.9, { pal: FP.claw, alpha: 0.6, glow: 0.5, inn: 0.1, pull: behind(F2, D) + 1 });
  snd('whoosh'); rake(S, c, L, 0.6 * m, m, { life: Sg ? 0.45 : 0.42 });
  await C.wait(0.08);
  const hit = strike(C); impact(C, p, pal, 1.3); S.shake(0.7);
  glintLine(S, c, L * 1.6, { pal, life: 0.2, roll: 0.6 * m + Math.PI / 2, h: 0.1 });
  if (Sg) {
    for (let i = 1; i < 5; i++) { await C.wait(0.11); snd('grass'); const d = i % 2 ? -m : m; rake(S, c.clone().add(rdir(0.5)), L * 0.9, d * (0.4 + i * 0.35), d, { life: 0.4, hand: i % 2 === 0 }); jolt(C, 1); }
    await C.wait(0.14); snd('bighit');
    rake(S, c, L * 1.4, 0.75, 1, { life: 0.7 }); rake(S, c, L * 1.4, -0.75, -1, { life: 0.7 });
    S.post({ impact: 0.4, flash: 0.2, col: pal[2], shock: 1, at: p }); S.shake(1.3);
    nova(S, p, L * 2, { pal: FP.claw, order: 24 }); tendrils(S, p, 10, L * 2, { pal: FP.claw, w: 0.5 });
    shadowPool(S, C.dh, 4.5, 1.4, { pal: FP.claw });
  } else {
    await C.wait(0.22); snd('whoosh'); rake(S, c, L * 0.95, -0.65 * m, -m); await C.wait(0.07); jolt(C, 0.9);
    shadowPool(S, C.dh, radOf(D) + 1.2, 1.1, { pal: FP.claw });
  }
  murk(S, C.dh.clone().setY(0.3), 5, { r: radOf(D), s: 0.9 * kd, sp: 2.5 });
  S.setDim(0, 3);
  await C.tw(Sg ? 0.5 : 0.34, (k, t) => { if (hit) dFlash(C, pal[1], 0.3 * (1 - t)); }, ease.lin);
  await retreat(C, F2, 0.32);
}

// ---------- Shadow Ball: a crackling orb of darkness ----------
function shadowOrb(C, at, o = {}) {
  const S = C.S, st = { r: 0.01, k: 0, flare: 0 };
  st.f = hold(C, gcard(S, GC.ball, { pal: o.pal || FP.void, life: 5, order: 21, depthTest: false, glow: 1.1, z: o.spin || 3, fn: (f) => {
    place(S, f.mesh, at); f.mesh.scale.setScalar(Math.max(0.01, (st.r / 0.42) * (1 + Math.sin(f.t * 30) * 0.03))); f.A.y = st.k; f.A.w = st.flare;
  } }));
  return st;
}
export async function shadowball(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = FP.hex, ka = kOf(A), kd = kOf(D), K = Sg ? 1.5 : 1;
  surgeOn(C, pal, 0.55); S.setVig(0.45);
  const ch = Sg ? 0.75 : 0.6, fly = Sg ? 0.36 : 0.3, R0 = (Sg ? 1.05 : 0.7) * clamp(ka, 0.9, 1.3), lift = Sg ? 0.8 : 0.2;
  const src = C.at(Math.min(radOf(A), 2) + R0 + 0.2, 0, Math.max(A.cy + lift + (Sg ? 0.8 : 0.2), R0 + 0.4)), at = src.clone();
  const F = frame(C, A, { ang: 1.0, pad: 0.5, lead: 0.6, top: lift + 0.3, pts: [src.clone().addScaledVector(C.dir, R0 * 1.8), src.clone().setY(src.y + R0 * 1.8)] });
  C.play('charge', ch); snd('psychic'); expr(C, A, 'determined');
  const O = shadowOrb(C, at);
  veil(S, scr(S, src, 0, 0, -2), R0 * 6, ch + 0.05, { pal: FP.void, alpha: 0.5, pull: behind(F, A) + 1 });
  shadowPool(S, C.home, radOf(A) + 1.6 * K, ch + 0.6, { pal: FP.void });
  feed(S, src, Sg ? 10 : 7, R0 * 4, ch * 0.8, { pal: FP.ghost, st: R.smoke, w: R0 * 0.4 });
  gather(S, src, 36 * K, R0 * 4.5, { pal, over: ch * 0.6, s: 0.05 });
  for (let i = 0; i < 3; i++) arcs(S, src, R0 * 1.1, { pal, r0: 2.4, ease: ease.in, life: 0.3, delay: i * ch * 0.25, spin: 8, w: 0.035 });
  crackle(S, at, R0 * 1.3, ch + fly, { pal: ZAP, rate: 22, w: 0.025 * K, out: true });
  const ring = loop(S, at, R0, { pal: ZAP, w: 0.025, life: ch + fly, quat: S.cam.quaternion.clone(), jag: R0 * 0.2 });
  await C.tw(ch, (k, t) => { O.r = R0 * (0.15 + 0.85 * ease.out(t)) * (1 - 0.15 * Math.sin(Math.PI * seg(t, 0.8, 1))); O.k = t; ring.st.r = O.r * 1.25; C.o.position.copy(C.home).addScaledVector(C.dir, -0.4 * k).setY(lift * k); C.lunge(-k); flash(A, pal[1], 0.2 * k); S.shake(0.06 * k); S.light(src, pal[1], 80 * k); tint(C, 0xd0c0f0, k * 0.6); }, ease.out);

  flash(A); C.play('shoot', 0.7); C.lunge(1.2); snd('whoosh'); snd('fire');
  const F2 = duel(C, { ang: 0.32, top: Sg ? 3 : 1.4, topA: lift + 0.5, extra: Sg ? 1 : 0.3, room: 2.0 * K * kd, recoil: 0.8 });
  ring.kill();
  const b = C.front(0.2), path = bez(src.clone(), src.clone().lerp(b, 0.5).add(V(0, 0.5 * K, 0)), b), go = (t) => t * 0.6 + t * t * 0.4;
  const follow = (len) => (r, k, t) => { r.b = go(seg(t, 0, fly)); r.a = Math.max(r.b - len, ease.in(seg(t, fly, fly * 2))); };
  ribbon(S, path, { st: R.smoke, pal: FP.ghost, w: R0 * 1.3, life: fly * 2, fn: follow(0.8), I: 1.2 });
  ribbon(S, path, { st: R.line, pal, w: R0 * 0.5, life: fly * 2, fn: follow(0.5) });
  for (let i = 0; i < 3; i++) ribbon(S, helix(path, src, b, R0 * 1.6, R0 * 1.1, 2, (i / 3) * TAU, 16), { st: i ? R.smoke : R.line, pal: i ? FP.ghost : pal, w: R0 * (i ? 0.35 : 0.12), life: fly * 2, fn: follow(0.9), n: 48 });
  S.emit(fly, 60, () => { wisps(S, at, 1.2, 1.5, [pal[1], FP.ghost[2]], { r: R0, s: R0 * 0.7, life: 0.4 }); });
  wave(S, src, R0 * 3, { pal, face: C.dir, life: 0.3 });
  // satellite orbs on a Surge
  const sats = [];
  if (Sg) for (let i = 0; i < 4; i++) {
    const q = src.clone(), o = shadowOrb(C, q, { spin: -4 }), an = (i / 4) * TAU + 0.78, { X, Y } = basis(src, b);
    const c = src.clone().lerp(b, 0.5).addScaledVector(X, Math.cos(an) * 5).addScaledVector(Y, 2 + Math.sin(an) * 2), pth = bez(src.clone(), c, b);
    ribbon(S, pth, { st: R.smoke, pal: FP.ghost, w: 0.5, life: fly * 2, fn: follow(0.7) });
    sats.push({ q, o, pth });
  }
  S.post({ blur: 0.4, at: b });
  await C.tw(fly, (k) => { path(k, at); O.flare = 0.5; for (const s of sats) { s.pth(k, s.q); s.o.r = 0.4 * Math.min(1, k * 4); s.o.k = 1; } }, go);
  sats.forEach((s) => s.o.f.kill());
  // a heartbeat of implosion before the blast
  const p = C.target(), KR = kd * K;
  wave(S, p, R0, { pal, r0: 4, ease: ease.in, life: 0.1, w: 0.05 });
  await C.tw(0.1, (k) => { at.lerpVectors(b, p, k); O.r = R0 * (1 - 0.6 * k); O.flare = 1; }, ease.in);
  O.f.kill();

  const hit = strike(C); impact(C, p, pal, 1.7); S.shake(1);
  S.post({ flash: Sg ? 0.25 : 0.15, col: 0x9060ff, blur: 0.6, ab: 0.8, shock: 1, at: p });
  nova(S, p, 2.8 * KR, { pal: FP.void, life: 0.6 });
  nova(S, scr(S, p, 0, 0, -radOf(D) - 0.3), 4 * KR, { pal: FP.ghost, life: 0.7, delay: 0.07, order: 8, depthTest: true, pull: behind(F2, D) });
  burst(S, scr(S, p, 0, 0, -radOf(D) - 0.5), 3.4 * KR, { pal, life: 0.4, n: 16, depthTest: true, order: 7, pull: behind(F2, D) });
  glintLine(S, p, 5 * KR, { pal, life: 0.35 });
  tendrils(S, p, Sg ? 12 : 9, 3.4 * KR, { w: 0.45 * KR, life: 0.6 });
  for (let i = 0; i < 6; i++) { const e = p.clone().add(rdir(3 * KR)); e.y = Math.max(0.1, e.y); bolt(S, p, e, { pal: ZAP, w: 0.05 * K, life: 0.3, delay: i * 0.03, branches: 2 }); }
  wave(S, p, 3.6 * KR, { pal, life: 0.5, w: 0.05 });
  wave(S, C.dh, 5 * KR, { pal, face: 'ground', life: 0.6, order: 4 });
  shadowPool(S, C.dh, 3.2 * KR, 2.2, { pal: FP.void, grow: 0.25 });
  sparks(S, p, 36 * K, 18 * K, { pal, g: 2, l: 1.3 });
  wisps(S, p, 12 * K, 8 * KR, [pal[1], FP.ghost[2], 0x7040e0], { s: 0.5 * KR, life: 0.7 });
  murk(S, p.clone().add(V(0, -0.5, 0)), 8 * K, { r: 1 * KR, s: 1.4 * KR, sp: 3.5, h: 1, l: 1.2 });
  glowAt(S, C.dh, 6 * K, { pal, ground: true, life: 1, glow: 0.7 });
  if (Sg) {
    vortex(S, C.dh, radOf(D) + 0.8, 11, 1.2, { st: VX.shadow, pal: FP.ghost, top: 1.7, spin: 1.8 });
    vortex(S, C.dh, radOf(D) + 1.6, 8, 1.1, { st: VX.shadow, pal: FP.void, top: 2, spin: -1.3 });
    cracks(S, C.dh, 5, { pal, glow: 2.5 });
    for (let i = 0; i < 4; i++) S.after(0.12 + i * 0.1, () => nova(S, p.clone().add(rdir(2.5)).setY(rand(1, 4)), 2.2, { pal: FP.ghost }));
  }
  S.after(0.3, () => S.setDim(0, 3));
  const from = C.o.position.clone();
  await C.tw(Sg ? 0.8 : 0.6, (k, t) => { tint(C, 0xd0c0f0, 0.6 * (1 - t)); C.o.position.lerpVectors(from, C.home, ease.io(t)); C.lunge(1 - t); if (hit) { dFlash(C, pal[1], 0.35 * (1 - t)); D.c.obj.position.y = Math.sin(Math.PI * Math.min(1, t * 1.4)) * (Sg ? 1.5 : 0.4); } }, ease.lin);
}

// ---------- Confuse Ray: an eerie light drifts over and dazzles the target ----------
function lure(C, at, size) {
  const S = C.S, st = { s: 0, flash: 0 };
  st.f = hold(C, gcard(S, GC.lure, { pal: [0x8a30c0, 0xffa020, 0xffe060, 0xfffff0], life: 5, order: 26, depthTest: false, glow: 1.1, z: 5, fn: (f) => {
    place(S, f.mesh, at); f.mesh.scale.setScalar(Math.max(0.01, size * st.s * (1 + Math.sin(f.t * 18) * 0.08))); f.A.y = st.flash;
  } }));
  return st;
}
export async function confuseray(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = FP.ray, pal2 = FP.ray2, ka = kOf(A), kd = kOf(D), K = Sg ? 1.4 : 1;
  surgeOn(C, pal, 0.5);
  const ch = 0.35, fly = 0.65, size = 1.35 * ka * K;
  const F = duel(C, { ang: 0.3, top: 2.2 * K, extra: 0.2, room: 1, drift: 0.4 });
  C.play('charge', ch); snd('psychic');
  const a = mouthOf(C).addScaledVector(C.dir, 0.5 * ka).add(V(0, 0.4 * ka, 0)), at = a.clone();
  const L = lure(C, at, size);
  gather(S, a, 16, 1.6 * ka, { pal, life: 0.25, over: 0.1 });
  await C.tw(ch, (k) => { L.s = pop(k); C.lunge(-0.6 * k); flash(A, pal[1], 0.15 * k); }, ease.lin);
  flash(A); C.play('shoot', 0.6); C.lunge(0.8);
  const b = scr(S, C.target().setY(baseOf(D) + bodyH(D) * 0.7), 0, 0, Math.min(radOf(D), 2) + 0.3).addScaledVector(C.dir, -0.3);
  // a wandering, looping flight
  const wander = (ph, amp) => (u, out) => {
    out.lerpVectors(a, b, u); const e = Math.sin(Math.PI * u);
    out.y += e * (1.1 * K) + Math.sin(u * TAU * 1.5 + ph) * 0.7 * amp * e;
    return out.addScaledVector(F.r, Math.cos(u * TAU * 1.5 + ph) * 0.6 * amp * e * facing(C)).addScaledVector(F.back, Math.sin(u * TAU + ph) * 0.8 * e);
  };
  const path = wander(0, 1), ease2 = (t) => t * t * (3 - 2 * t) * 0.5 + t * 0.5;
  const trail = (pth, w) => {
    const fn = (len) => (r, k, t) => { r.b = ease2(seg(t, 0, fly)); r.a = Math.max(r.b - len, seg(t, fly, fly + 0.3)); };
    ribbon(S, pth, { st: R.line, pal, c2: pal[3], w: 0.16 * w, life: fly + 0.3, fn: fn(0.45), n: 48, I: 1.1 });
    ribbon(S, (u, o) => { pth(u, o); o.y += Math.sin(u * 20) * 0.15; return o; }, { st: R.line, pal: pal2, w: 0.14 * w, life: fly + 0.3, fn: fn(0.6), n: 64, op: 0.8 });
  };
  trail(path, ka * K);
  const extra = [];
  for (let i = 0; i < (Sg ? 4 : 0); i++) { const q = a.clone(), o = lure(C, q, size * 0.6), pth = wander(1.5 + i * 1.4, 1.8); trail(pth, 0.8); extra.push({ q, o, pth }); }
  S.emit(fly, 40, () => motes(S, at, 1.2, 1.2, [pal[1], pal2[2], pal[2]], { s: 0.16 * ka, life: 0.6, g: 1 }));
  for (let i = 1; i < 5; i++) S.after((i / 5) * fly, () => wave(S, at.clone(), 0.9 * ka, { pal: i % 2 ? pal : pal2, life: 0.4, w: 0.04, wob: 0.03 }));
  await C.tw(fly, (k) => { path(k, at); C.lunge(0.8 * (1 - k)); for (const e of extra) { e.pth(k, e.q); e.o.s = Math.min(1, k * 5); } }, ease2);
  extra.forEach((e) => e.o.f.kill());

  const hs = clamp(sizeOf(D) * 0.3, 0.5, 1.0);
  const F2 = frame(C, D, { ang: 0.8, pad: 0.55, top: hs * 2.4, wide: Sg ? 1.2 : 0.3, roll: 0.05 });
  const p = C.target(); at.copy(scr(S, p, 0, bodyH(D) * 0.15, Math.min(radOf(D), 2) + 0.2));
  await C.tw(0.12, (k) => { L.flash = k; L.s = 1 + k * 0.8; }, ease.in);
  L.f.kill();
  if (!strike(C)) { S.setDim(0, 4); motes(S, at, 10, 3, [pal[1], pal2[1]]); wave(S, at, 1.2, { pal, life: 0.3, op: 0.6 }); return C.wait(0.4); }
  snd('psychic'); expr(C, D, 'dizzy');
  S.post({ flash: 0.18, col: 0xffe090, ab: 0.8, shock: 0.6, at: p });
  flare(S, at, 1.8 * kd * K, { pal, life: 0.25 });
  const linger = 1.5;
  ripples(S, scr(S, p, 0, 0, -radOf(D) - 0.3), sizeOf(D) * 1.7 * K, 1.0, { pal: pal2, n: 4, speed: 3, order: 6, pull: behind(F2, D) });
  emblem(S, E.swirl, { pal: [0x3a1470, 0xffb030, 0xd080ff, 0xfff4c0], life: 1.0, z: 3, w: -2.5, order: 7, glow: 0.7, pull: behind(F2, D), fn: (f, k) => {
    place(S, f.mesh, scr(S, p, 0, 0.2, -radOf(D) - 0.5)); f.mesh.scale.setScalar(sizeOf(D) * 1.25 * K * pop(k * 4) + 0.01); f.op = 0.6 * (1 - seg(k, 0.6, 1));
  } });
  for (let i = 0; i < 2; i++) wave(S, p, sizeOf(D) * (1 + i * 0.3) * K, { pal: i % 2 ? pal2 : pal, life: 0.4, delay: i * 0.1, wob: 0.04, lobes: 5, w: 0.035 });
  spiral(S, foot(D), radOf(D) + 0.3, bodyH(D) + 0.4, 0.8, { n: Sg ? 4 : 2, pals: [pal, pal2], st: R.line, w: 0.07 * kd, spin: -10, turns: 1.4, op: 0.8 });
  // chicks circling the head
  const hd = headOf(D, V()), over = () => D.c.obj.position.clone().add(hd);
  const orr = clamp(D.r, 0.6, 1.6) * 0.8 + 0.25;
  orbit(S, SP.chick, over, Sg ? 5 : 3, orr, { exact: true, cols: [0xffd830], y: 0.35 * kd, rise: 0, w: 6, s: 0.42 * Math.sqrt(kd), life: linger, bob: 0.08, face: true, I: 0.6 });
  hoop(S, { pal, life: linger, th: 0.02, glow: 0.8, fn: (f, k) => { f.mesh.position.copy(over()); f.mesh.position.y += 0.35 * kd; f.mesh.rotation.x = Math.PI / 2; f.mesh.scale.setScalar(orr * pop(k * 5) + 0.01); f.op = 0.6 * (1 - seg(k, 0.75, 1)); } });
  for (const s of [-1, 1]) sp(S, SP.what, scr(S, headOf(D), s * (orr + 0.55 * kd), 0.1 * kd + (s > 0 ? 0.3 : -0.2), 0.3), { v: V(0, 0.6, 0), c: s > 0 ? 0xffc040 : 0xd080ff, s: 0.4 * kd, life: 0.9, delay: s > 0 ? 0.1 : 0.25, rot: -s * 0.25, I: 0.8 });
  if (Sg) { groundRing(S, C.dh, 7, { pal, life: 0.6 }); burstOf(S, SP.what, p, 8, 7, { cols: [0xffc040, 0xd080ff], s: 0.4, upright: true, life: 0.9 }); }
  S.setDim(0.15, 4);
  await C.tw(0.85, (k, t) => {
    const e = Math.sin(Math.PI * t), o = D.c.obj;
    o.rotation.z = C.drot0.z + Math.sin(t * 13) * 0.14 * e; o.rotation.y = C.drot0.y + Math.sin(t * 9) * 0.4 * e;
    C.B.roll = 0.05 + Math.sin(t * 8) * 0.04 * e; dFlash(C, Math.floor(t * 10) % 2 ? pal[1] : pal2[1], 0.22 * e);
  }, ease.lin);
}

// ---------- Will-O-Wisp: ghost flames drift in and set the target alight ----------
export async function willowisp(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = FP.wisp, ka = kOf(A), kd = kOf(D), K = Sg ? 1.3 : 1;
  surgeOn(C, pal, 0.55); S.setVig(0.45);
  const n = Sg ? 6 : 3, ch = 0.45, fly = 0.6, circle = 0.3, size = 0.95 * clamp((ka + kd) / 2, 0.9, 1.3) * K;
  const cols = [pal[1], pal[2], FP.wisp2[1]];
  duel(C, { ang: 0.3, top: 2.2 * K, topA: 1.4, extra: 0.3, room: 1.4, drift: 0.4 });
  C.play('charge', ch); expr(C, A, 'determined');
  const ra = radOf(A) + 0.8, rd = radOf(D) + 0.7, ca = C.mid(), cd = C.target();
  const st = { t: 0, close: 0 };
  const fl = Array.from({ length: n }, (_, i) => {
    const an0 = (i / n) * TAU + 0.5, q = V(), from = V();
    const home = (o) => { const an = an0 + st.t * 3; return o.set(ca.x + Math.cos(an) * ra, ca.y + 0.3 * ka + Math.sin(st.t * 5 + i * 2) * 0.15 + (i % 2) * 0.3, ca.z + Math.sin(an) * ra); };
    const ring = (o) => { const an = an0 + st.t * 9, r = rd * (1 - st.close); return o.set(cd.x + Math.cos(an) * r, cd.y + Math.sin(st.t * 7 + i) * 0.2, cd.z + Math.sin(an) * r); };
    const w = { q, home, ring, from, d: i * (0.24 / n), i }; home(q);
    w.f = hold(C, wisp(S, () => q, size, 5, { s: 0, pal: i % 3 === 2 ? FP.wisp2 : pal }));
    S.after(w.d, () => { snd(i ? 'blip' : 'fire'); wisps(S, q, 4, 2.5, cols, { s: 0.3 * ka, life: 0.4 }); wave(S, q.clone(), 0.8 * ka, { pal, life: 0.3 }); });
    return w;
  });
  shadowPool(S, C.home, ra + 0.8, ch + 0.6, { pal: [0x0c0830, 0x2a2a90, 0x60a0ff, 0xffffff] });
  await C.tw(ch, (k, t) => { st.t = t * ch; for (const w of fl) { w.home(w.q); w.f.s = pop((t * ch - w.d) / 0.2); } C.lunge(-0.5 * k); flash(A, pal[1], 0.18 * k); S.light(ca, pal[1], 80 * k); tint(C, 0xc0c8ff, k * 0.6); }, ease.lin);
  flash(A); C.play('shoot', 0.7); C.lunge(1); snd('whoosh');
  const lag = 0.24 / n, T1 = fly - 0.24;
  for (const w of fl) {
    w.from.copy(w.q);
    const fixed = w.ring(V()), m = (w.i / (n - 1)) * 2 - 1, i = w.i;
    w.path = (u, o) => { const e = Math.sin(Math.PI * clamp(u, 0, 1)); o.lerpVectors(w.from, fixed, u); o.y += e * (0.9 + m * 0.9 + (i > 2 ? 0.4 : 0)) * K + Math.sin(u * 9 + i * 2) * 0.3 * e; o.x += e * m * 1.5 * K; return o; };
    ribbon(S, w.path, { st: R.line, pal: i % 3 === 2 ? FP.wisp2 : pal, w: size * 0.22, life: T1, delay: i * lag, n: 40, fn: (r, k, t) => { r.b = ease.io(seg(t, 0, T1)); r.a = r.b - 0.4 * (1 - seg(t, T1 * 0.7, T1)); } });
  }
  S.emit(fly + circle, 50, () => { const w = fl[Math.floor(rand(0, n))]; motes(S, w.q, 1.2, 1, cols, { s: 0.13, life: 0.5, g: -2 }); });
  await C.tw(fly, (k, t) => { for (const w of fl) w.path(ease.io(seg(t * fly, w.i * lag, w.i * lag + T1)), w.q); C.lunge(1 - t); }, ease.lin);

  const F = frame(C, D, { ang: 0.85, pad: 0.6, top: 1.0 * K, wide: 0.5 * K, ground: true });
  await C.tw(circle, (k, t) => { st.t = ch + t * circle; st.close = ease.in(seg(t, 0.4, 1)) * 0.75; for (const w of fl) w.ring(w.q); }, ease.lin);
  fl.forEach((w) => w.f.kill());
  const p = C.target();
  if (!strike(C)) { S.setDim(0, 4); wisps(S, p, 6, 3, cols, { s: 0.35 }); fog(S, p, 3, { c: 0x606890, s: 0.7 }); return C.tw(0.4, (k) => tint(C, 0xc0c8ff, 0.6 * (1 - k))); }
  snd('fire'); C.play('hit', 0.5, D, { power: 0.3 }); D.c.wobble = 0.8;
  S.post({ flash: 0.12, col: 0x80b0ff, ab: 0.4, shock: 0.4, at: p });
  const life = 1.25, H = bodyH(D), fd = foot(D);
  blaze(S, D, radOf(D) + 0.35, H * 1.6 * K, life, { pal: [pal[0], pal[1], pal[2], pal[3]], dark: 0.15, speed: 1.4, glow: 1.2 });
  vortex(S, C.dh.clone().setY(baseOf(D) * 0.5), radOf(D) + 0.3, H + 0.8 * K, 0.8, { st: VX.flame, pal, top: 0.7, spin: 1.5, glow: 1, op: 0.85 });
  // tongues of blue fire around the body
  const nt = Sg ? 10 : 6;
  for (let i = 0; i < nt; i++) {
    const an = (i / nt) * TAU, r = radOf(D) * 0.85, q = V(fd.x + Math.cos(an) * r, fd.y, fd.z + Math.sin(an) * r), h = H * rand(0.6, 1.1) * K;
    S.tube('fire', { lo: true, a: q, b: q.clone().setY(q.y + h), pal: i % 3 ? pal : FP.wisp2, r0: 0.24 * kd * K, r1: 0.06, bulge: 0.08, life: rand(0.8, 1.2), wob: [0.1, 1, 9, 0.5], flow: [1, 0.6, 0.1, -1.8], mask: [0, 0.1, 0.9, 0], ext: [0.25, 0.6, 0, 0], glow: 1,
      fn: (f, k) => { f.ero = seg(k, 0.45, 1); f.win(0, ease.out(seg(k, 0, 0.2))); } });
  }
  S.emit(0.8, 30 * K, () => { const an = rand(0, TAU), r = radOf(D) * rand(0.6, 1.1); wisps(S, V(fd.x + Math.cos(an) * r, fd.y + rand(0.2, H), fd.z + Math.sin(an) * r), 1.2, 1, cols, { s: 0.4 * kd, life: 0.55, up: 1.5 }); });
  motes(S, p, 24 * K, 6 * kd, cols, { s: 0.14 * kd, life: 1, g: -3, r: radOf(D), over: 0.5, wob: 6 });
  wave(S, p, sizeOf(D) * 1.3 * K, { pal, life: 0.45, w: 0.05 });
  wave(S, C.dh, radOf(D) + 2.5 * K, { pal, face: 'ground', life: 0.6, order: 4 });
  glowAt(S, C.dh, radOf(D) + 3, { pal, ground: true, life: 1.3, glow: 0.9 });
  glow(S, scr(S, p, 0, 0, -radOf(D)), sizeOf(D) * 1.6, 1.1, { pal, glow: 0.8, pull: behind(F, D) });
  // the wisps linger a moment over their victim
  for (let i = 0; i < n; i++) {
    const q = V(), an0 = (i / n) * TAU;
    wisp(S, () => q, size * 0.6, 1.3, { face: 1, pal: i % 3 === 2 ? FP.wisp2 : pal, drive: (f, k) => { const an = an0 + f.t * 4; q.set(fd.x + Math.cos(an) * rd, fd.y + H * (0.5 + k * 0.7), fd.z + Math.sin(an) * rd); f.s = pop(k * 4) * (1 - seg(k, 0.7, 1)); } });
  }
  if (Sg) { seal(S, C.dh, rd + 2, 1.3, { pal, n: 5 }); spiral(S, fd, rd, 7, 1, { n: 4, pals: [pal, FP.wisp2], st: R.line, w: 0.2, spin: 9 }); }
  S.after(0.4, () => S.setDim(0, 3));
  await C.tw(0.75, (k, t) => { dFlash(C, Math.floor(t * 8) % 2 ? pal[1] : 0xff6030, 0.3 * Math.sin(Math.PI * t)); shiver(C, 0.05 * (1 - t), t); S.light(p, pal[1], 100 * (1 - t)); tint(C, 0xc0c8ff, 0.6 * (1 - t)); }, ease.lin);
}
