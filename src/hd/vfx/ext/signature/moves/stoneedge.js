// Stone Edge: the earth heaves and monoliths tear loose to orbit the attacker. A line of spires
// marches to the target, a crown of colossal stone blades erupts around it, cracks, and shatters.
import * as THREE from 'three';
import { sparks, dust, flare, glints } from '../../../kit.js';
import { R, PROF, ribbon } from '../../mind/ribbons.js';
import { glintLine, glow } from '../../mind/cards.js';
import { quarry, aim, fault, crater, shaft, warmFx } from '../stoneedge-fx.js';
import * as K from '../common.js';

const { V, UP, TAU, SH, seg, lerp, clamp, ease, rand, rdir, cnt, lod, rich, cine, sound, later, during } = K;
// stone: shadow, mid, lit, molten
const ROCK = [0x1e1a26, 0x5e4c48, 0xa88a6c, 0xff6a0c];
const ROCK_G = [0x120e1c, 0x3a3254, 0x8478a8, 0x20e0c0];
const FIRE = [0x8a2a08, 0xff6a10, 0xffb030, 0xfff0c0];
const JADE = [0x0a4a50, 0x10c8a8, 0x80ffd8, 0xf0fff8];
const SKY = [0x0c0a14, 0x3c2224, 0xe0702a, 0xffc890];
const SKY_G = [0x06060f, 0x1c2a40, 0x20d0b0, 0xc0fff0];
const DUST = [0x3a2c2c, 0x6a5448, 0x9a8068, 0xc8b098];

export function warm(S) { warmFx(S); }

const crunch = (v, at, k = 1, n = 6) => { for (let i = 0; i < n; i++) v.noise(0.05 + Math.random() * 0.08, { bp: 300 + Math.random() * 1800, q: 1.5, vol: 0.35 * k, at: at + Math.random() * 0.25 }); };
K.defineSound('sig-stoneedge-charge', (v) => {
  v.noise(1.3, { lp: 160, fto: 500, vol: 0.9, att: 0.3, hold: 0.9, am: 12 });
  v.tone(40, 1.3, { type: 'sawtooth', to: 70, vol: 0.25, att: 0.3, hold: 0.9, lp: 220, drive: true });
  v.boom(0.6, 0.12, 0.6);
  for (let i = 0; i < 5; i++) { crunch(v, 0.2 + i * 0.15, 0.7, 3); v.tone(196 * 2 ** (i / 6), 0.5, { type: 'triangle', vol: 0.05, at: 0.25 + i * 0.15 }); }
});
K.defineSound('sig-stoneedge-march', (v) => {
  for (let i = 0; i < 7; i++) { const at = i * 0.065; v.tone(120 + i * 15, 0.18, { to: 40, vol: 0.5, at }); v.noise(0.14, { bp: 500 + i * 150, q: 1, vol: 0.5, at, drive: true }); }
});
K.defineSound('sig-stoneedge-erupt', (v) => {
  v.boom(1.2, 0, 1.4); crunch(v, 0, 1.2, 12);
  v.noise(0.9, { lp: 2500, fto: 120, vol: 0.7, drive: true });
  v.tone(1300, 0.6, { type: 'triangle', to: 1250, vol: 0.05 }); v.tone(1950, 0.5, { vol: 0.04, at: 0.02 });
});
K.defineSound('sig-stoneedge-crack', (v) => { crunch(v, 0, 1, 5); v.noise(0.06, { hp: 2000, vol: 0.4 }); v.tone(90, 0.2, { to: 50, vol: 0.4 }); });
K.defineSound('sig-stoneedge-shatter', (v) => {
  v.boom(1.2, 0, 1.6);
  v.noise(0.3, { hp: 1200, vol: 0.7, drive: true });
  for (let i = 0; i < 18; i++) v.noise(0.06 + Math.random() * 0.1, { bp: 400 + Math.random() * 3000, q: 2, vol: 0.4 * (1 - i / 22), at: 0.05 + i * 0.05 + Math.random() * 0.04 });
  for (let i = 0; i < 6; i++) v.tone(1500 + Math.random() * 2500, 0.4, { type: 'triangle', vol: 0.04, at: i * 0.04 });
});

export default async function stoneedge(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, M = C.M, rock = G ? ROCK_G : ROCK, pal = G ? JADE : FIRE;
  const ch = 1.0, br = 0.16, march = 0.45, holdT = G ? 1.05 : 0.95, tail = G ? 1.0 : 0.95, total = ch + br + march + holdT + tail;
  const ra = K.radOf(A), rd = K.radOf(D), sa = K.sizeOf(A), sd = K.sizeOf(D);
  const Q = quarry(C, rock); let linger = false; K.onEnd(C, () => { if (!linger) Q.kill(); });
  const dustC = G ? 0x8a88a0 : 0xb09880;
  const _q = new THREE.Quaternion(), _d = V();

  const chips = (p, n, sp, o = {}) => {
    for (let i = 0, N = cnt(n); i < N; i++) {
      const v = rdir(sp * rand(0.4, 1)); if (o.dir) v.multiplyScalar(0.6).addScaledVector(o.dir, sp * 0.7);
      v.y = Math.abs(v.y) * 0.6 + (o.up ?? 6) * rand(0.5, 1.2);
      const ax = rdir(1).normalize(), s0 = (o.s || 0.15) * rand(0.5, 1.5), life = rand(0.7, 1.2), p0 = p.clone().add(rdir((o.r || 0.3) * rand()));
      p0.y = Math.max(0.2, p0.y);
      Q.add('chip', (s, dt) => {
        if (!s.init) { s.init = 1; s.pos.copy(p0); s.glow = o.glow ?? 0.3; }
        v.y -= 22 * dt; s.pos.addScaledVector(v, dt);
        if (s.pos.y < 0.1) { s.pos.y = 0.1; v.y *= -0.3; v.x *= 0.6; v.z *= 0.6; }
        s.quat.setFromAxisAngle(ax, s.t * 9 + i); s.scale.setScalar(s0 * (1 - seg(s.t, life * 0.7, life)));
        if (s.t > life) s.dead = true;
      });
    }
  };
  const puff = (p, n, o = {}) => dust(S, p, n, { c: dustC, a: 0.5, ...o });
  // A stone driven up out of the ground along d.
  const erupt = (kind, at, d, size, o = {}) => {
    const H = (kind.startsWith('blade') ? 4 : 3) * size, dir = d.clone().normalize(), base = at.clone().setY(-0.3);
    const q = aim(new THREE.Quaternion(), dir, o.face || V(1, 0, 0));
    const rise = o.rise || 0.16;
    return Q.add(kind, (s) => {
      if (s.boom >= 0) return;
      const e = ease.back(seg(s.t, 0, rise)), sink = o.hold ? ease.in(seg(s.t, rise + o.hold, rise + o.hold + 0.3)) : 0;
      if (sink >= 1) { s.dead = true; return; }
      s.pos.copy(base).addScaledVector(dir, -H * (1 - e + sink) * 0.95);
      if (s.shake) { s.pos.x += rand(-1, 1) * s.shake; s.pos.z += rand(-1, 1) * s.shake; }
      s.quat.copy(q); s.scale.set(size * (o.wide || 1), size, size * (o.wide || 1));
      s.glow = Math.max(s.heat || 0, (o.glow ?? 0.6) + 0.6 * Math.exp(-s.t * 6));
    }, o.delay || 0);
  };
  const bladeK = (i) => 'blade' + (i % 3), spireK = (i) => 'spire' + (i % 2);

  // ---- the earth heaves ----
  K.darken(C, 0.75);
  const orbitR = ra + 2.4 * M, monoS = clamp(0.5 + sa * 0.18, 0.7, 1.2) * (G ? 1.15 : 1);
  const ring = (c, r, y0, y1) => [0, 1, 2, 3, 4, 5].flatMap((i) => [V(c.x + Math.cos(i) * r, y0, c.z + Math.sin(i) * r), V(c.x + Math.cos(i) * r, y1, c.z + Math.sin(i) * r)]);
  cine(C, { on: 'A', dur: ch + br, pad: 1, pts: ring(C.home, orbitR * 0.85, 0, K.topOf(A) * 0.7 + 1.6 + 3.2 * monoS), e: ease.io, from: { ang: 1.6, pitch: 0.3, fov: 48, zoom: 1.3, roll: -0.06 }, to: { ang: 0.9, pitch: 0.0, fov: 46, zoom: 1.1, roll: 0.08 } });
  const dome = K.sky(C, total + 0.2, G ? SKY_G : SKY, { style: G ? 'rays' : 'heat', spin: 1.2, src: V(-1, 0.25, C.dir.z * 0.5), alpha: 0.9, glow: 0.5, srcI: 0.4 });
  sound('sig-stoneedge-charge');
  C.play('attack', 0.4, A, { windup: true }); K.expr(C, A, 'determined');
  await C.tw(0.1, (k) => { C.o.position.y = 0.7 * k; }, ease.out);
  await C.tw(0.06, (k) => { C.o.position.y = 0.7 * (1 - k); }, ease.in);
  C.o.position.y = 0;
  const ch2 = ch - 0.16;
  S.shake(1.3); K.punch(C, 8); S.post({ shock: 0.8, ab: 0.5, at: C.home }); S.grassWave(C.home, 16, 1);
  crater(S, C.home, (orbitR + 2.5) * M, pal, { life: ch + march + 1.2, grow: 0.4, hold: ch + march * 0.5 });
  puff(C.home, 14, { r: ra + 0.5, sp: 7, s: 1 }); chips(C.home.clone().setY(0.3), 16, 6, { r: ra + 1, up: 8 });

  // slabs of ground tilt up around the attacker
  const slabs = [], nSl = lod(10, 6);
  for (let i = 0; i < nSl; i++) {
    const a = (i / nSl) * TAU + rand(-0.2, 0.2), out = V(Math.cos(a), 0, Math.sin(a)), at = C.home.clone().addScaledVector(out, ra + 1.3 + rand(0, 0.8));
    const near = out.x > 0.3 ? 0.6 : 1, s0 = rand(0.8, 1.3) * near * M, ax = V().crossVectors(UP, out).negate();
    slabs.push(Q.add('slab', (s) => {
      const e = ease.back(seg(s.t, 0, 0.25)) * (1 - ease.in(s.down || 0));
      s.pos.copy(at).setY(-1.0 * s0 + e * 1.1 * s0 + Math.sin(s.t * 50 + i) * 0.02);
      s.quat.setFromAxisAngle(ax, -0.45 * e); s.scale.set(s0 * 1.2, s0, s0 * 1.2); s.glow = 0.3;
    }, i * 0.02));
  }
  // monoliths tear free and circle
  const _c = V(), orb = { a: 0, w: 1, lift: 0, out: 0 }, monos = [], nM = lod(G ? 7 : 5, 3);
  const orbitAt = (i, a, out) => { const an = a + (i / nM) * TAU; return out.set(C.home.x + Math.cos(an) * orbitR * (1 + orb.out), 0, C.home.z + Math.sin(an) * orbitR * (1 + orb.out)); };
  for (let i = 0; i < nM; i++) {
    const dl = 0.05 + (i / nM) * 0.35, hgt = K.topOf(A) * 0.7 + 1.0 + (i % 2) * 0.7, s0 = monoS * rand(0.85, 1.15);
    const foot = orbitAt(i, 0, V());
    later(C, dl, () => { puff(foot, 5, { r: 0.6, sp: 4, s: 0.8 }); chips(foot.clone().setY(0.3), 5, 4, { up: 7 }); S.shake(0.6); });
    const m = Q.add('mono' + (i % 2), (s) => {
      if (s.boom >= 0) return;
      const e = ease.out(seg(s.t, 0, 0.45));
      orbitAt(i, orb.a, s.pos);
      // the orbit tilts up toward the lens so the attacker stays in view
      const near = Math.max(0, _d.subVectors(s.pos, C.home).setY(0).normalize().dot(_c.subVectors(S.cam.position, C.home).setY(0).normalize()));
      const tiltY = near * 1.0 * monoS;
      s.pos.y = lerp(-1.8 * s0, hgt + orb.lift + tiltY, e) + Math.sin(s.t * 5 + i) * 0.15;
      _d.subVectors(s.pos, C.home).setY(0).normalize();
      const face = _d.clone();
      aim(s.quat, V(_d.x * 0.35, 1, _d.z * 0.35).applyAxisAngle(UP, 0.5 * e), face);
      if (s.fly) s.fly(s);
      s.scale.setScalar(s0 * (s.fly ? 1 : 1 - 0.45 * near * near * e)); s.glow = 0.4 + 0.6 * e;
    }, dl);
    monos.push(m);
    if (rich() || G) ribbon(S, (u, out) => { orbitAt(i, orb.a - (1 - u) * 1.6 * Math.sign(orb.w), out); out.y = m.pos.y; return out; }, { st: R.silk, pal, w: 0.18 * M, life: ch2 + br, n: 20, prof: PROF.comet, I: 1, delay: dl, fn: (r, k) => { r.op = seg(k, 0.3, 0.6); } });
  }
  // gravel floats up
  for (let i = 0, N = cnt(26); i < N; i++) {
    const a = rand(0, TAU), r = rand(ra, orbitR + 2), h = rand(0.8, 3.5), s0 = rand(0.06, 0.18), ax = rdir(1).normalize();
    Q.add('chip', (s) => {
      const an = a + orb.a * 0.6; s.pos.set(C.home.x + Math.cos(an) * r, h * ease.out(seg(s.t, 0, 0.8)), C.home.z + Math.sin(an) * r);
      s.quat.setFromAxisAngle(ax, s.t * 3); s.scale.setScalar(s0 * (1 - seg(s.t, ch2 + br, ch2 + br + 0.2))); s.glow = 0.4; if (s.t > ch2 + br + 0.2) s.dead = true;
    }, rand(0, 0.2));
  }
  if (G) K.grandSeal(S, C.home, orbitR + 1, ch + br + 0.3, { pal: K.PAL.gold, n: 6, spin: -1, op: 0.6 });
  S.emit(ch2, 40, () => { const a = rand(0, TAU), r = rand(ra, orbitR + 1); S.P.add(SH.spark, V(C.home.x + Math.cos(a) * r, 0.2, C.home.z + Math.sin(a) * r), V(0, rand(4, 9), 0), { c: pal[2], c2: pal[1], s: 0.05, life: 0.7, str: 0.04, I: 2 }); });
  during(C, ch2 + br + march + 0.5, (k, dt) => { orb.a += orb.w * dt; });
  C.play('charge', ch2);
  await C.tw(ch2, (k, t) => { orb.w = 0.5 + 4.5 * t * t; K.placeA(C, 0, Math.sin(t * 60) * 0.03, G ? 0.6 * ease.out(t) : 0); K.flash(A, pal[1], 0.15 * t); S.shake(0.3 + 0.3 * t); S.light(C.mid(), pal[1], 150); }, ease.lin);
  // held breath: the orbit locks
  orb.w = 0.0001; sound('sig-glint'); K.punch(C, -5);
  glintLine(S, C.face(), 6, { pal, life: br + 0.15, h: 0.1 });
  await C.tw(br, (k) => { orb.lift = 0.6 * k; orb.out = -0.12 * k; }, ease.out);

  // ---- the march ----
  const y0 = C.o.position.y;
  cine(C, { on: 'both', dur: march + 0.1, pad: 0.8, top: 2, from: { ang: 0.7, pitch: 0.2, fov: 52, zoom: 1.15, roll: -0.1 }, to: { ang: 0.35, pitch: 0.08, fov: 50, zoom: 1.15, roll: -0.04 } });
  sound('sig-stoneedge-march'); C.play('attack', 0.6); K.flash(A); C.lunge(1.3);
  S.post({ blur: 0.6, ab: 0.6, shock: 0.7, at: C.mid() }); K.punch(C, 8); S.shake(1.2); dome.C.x = 0.3;
  const f0 = Math.min(ra + 0.5, C.dist * 0.3), f1 = C.missed ? C.dist + 3 : C.dist - rd * 0.6, off = C.missed ? -rd - 1.8 : 0;
  const lanes = G ? [0, -2.6, 2.6] : [0];
  const laneX = (l, u) => off * u + l * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) * 1.2;
  for (const l of lanes) {
    if (!l) fault(S, C.at(f0 * 0.6), C.at(f1 + 1, off), 1.6 * M, pal, { grow: march, hold: march + holdT, life: total });
    const n = lod(l ? 6 : 9, 5);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), side = i % 2 ? 1 : -1, at = C.at(lerp(f0, f1, u), laneX(l, u) + side * 0.45);
      const size = (0.85 + 0.6 * u) * M * (l ? 0.75 : 1) * (side > 0 ? 0.8 : 1.1);
      const d = V(side * 0.35, 1, 0).addScaledVector(C.dir, 0.55);
      erupt(i % 3 === 2 ? bladeK(i) : spireK(i), at, d, i % 3 === 2 ? size * 0.75 : size, { delay: u * march, hold: 0.4, rise: 0.12, glow: 0.7 });
      if (!l && rich()) erupt(spireK(i + 1), at.clone().add(V(-side * 1.1, 0, 0)), V(-side * 0.8, 1, 0).addScaledVector(C.dir, 0.4), size * 0.5, { delay: u * march + 0.03, hold: 0.25, rise: 0.1 });
      later(C, u * march, () => { chips(at.clone().setY(0.3), l ? 2 : 4, 5, { up: 7, dir: C.dir }); if (i % 2 === 0) puff(at, 4, { r: 0.6, sp: 4, s: 0.8 * size + 0.3 }); sparks(S, at.clone().setY(0.5), 5, 10, { pal, up: 6, s: 0.06 }); });
    }
  }
  during(C, 0.5, (k) => slabs.forEach((s) => (s.down = k)));
  // the monoliths are hurled after the spires
  const p = C.target().setY(Math.max(D.cy, 1.1));
  const goal = C.missed ? C.at(C.dist + 4, off, 0.5) : p;
  monos.forEach((m, i) => {
    const a = m.pos.clone(), dl = (i / nM) * 0.15, b = goal.clone().add(V(rand(-1, 1) * rd, rand(0, 1), rand(-1, 1) * rd)), c = a.clone().lerp(b, 0.5).setY(Math.min(C.roof - 2, a.y + 2.5)); c.x -= 2;
    const t0 = m.t, dir = V();
    m.fly = (s) => {
      const u = ease.in(seg(s.t - t0, dl, march - 0.02 + dl * 0.3)), w = 1 - u;
      s.pos.set(0, 0, 0).addScaledVector(a, w * w).addScaledVector(c, 2 * w * u).addScaledVector(b, u * u);
      dir.subVectors(b, c).lerp(_d.subVectors(c, a), w); aim(_q, dir, UP); s.quat.slerp(_q, Math.min(1, (s.t - t0) * 8));
    };
    ribbon(S, (u, out) => { const w = 1 - u; return out.set(0, 0, 0).addScaledVector(a, w * w).addScaledVector(c, 2 * w * u).addScaledVector(b, u * u); }, { st: R.line, pal, w: 0.25 * M, life: march + 0.2, n: 16, I: 1, fn: (r, k, t) => { r.b = ease.in(seg(t, dl, march)); r.a = r.b - 0.5; r.op = 1 - seg(t, march, march + 0.2); } });
  });
  K.screen(S, 'streak', march, { pal, dir: C.dir, op: 0.45, inner: 0.55 });
  await C.tw(march, (k, t) => { K.placeA(C, 0.6 * Math.sin(Math.PI * Math.min(1, t * 1.5)), 0, y0 * (1 - t)); S.shake(0.6); }, ease.lin);
  monos.forEach((m) => (m.dead = true)); slabs.forEach((s) => (s.dead = true));

  // ---- the crown ----
  const H = clamp(K.topOf(D) * 1.6 + 4, 7, 11) * (G ? 1.2 : 1), Hc = Math.min(H, C.roof - 1.5);
  const Rc = Math.max(rd, Math.min(K.spanOf(D), 2.6) * 0.85) + 0.9;
  const crownRoom = ring(C.dh, Rc + Hc * 0.25, 0, Hc * 0.85);
  const shot = cine(C, { on: 'D', dur: 0.5, pad: 1, pts: crownRoom, from: { ang: 1.0, pitch: -0.15, fov: 56, zoom: 1.2, roll: 0.1 }, to: { ang: 1.2, pitch: -0.02, fov: 54, zoom: 1.1, roll: 0.04 } });
  const hit = K.smash(C, p, pal, { sound: 'sig-stoneedge-erupt', burst: false, impact: 0.42, flash: 0.15, ground: false, pal2: G ? K.PAL.gold : pal });
  if (!hit) {
    chips(goal, 20, 7, { up: 7, s: 0.25 }); puff(goal.clone().setY(0), 10, { sp: 6, s: 1 });
    dome.t = Math.max(dome.t, dome.life - 0.5);
    await C.wait(0.35);
    return K.finish(C, 0.4);
  }
  chips(p, 24, 10, { up: 6, s: 0.25, glow: 0.8 });
  dome.C.x = 0.35; Q.st.center.copy(C.dh);
  const ca = Math.atan2(shot.pos.z - C.dh.z, shot.pos.x - C.dh.x);
  const crown = [];
  const tier = (n, r, h, lean, gapA, delay, o = {}) => {
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5, a = ca + gapA + u * (TAU - 2 * gapA), mid = 1 - Math.abs(u - 0.5) * 2;
      const out = V(Math.cos(a), 0, Math.sin(a)), at = C.dh.clone().addScaledVector(out, r);
      const hh = h * lerp(o.edge ?? 0.55, 1, Math.pow(mid, 0.7)) * (i % 2 ? 0.75 : 1.05);
      const d = out.clone().multiplyScalar(lean).setY(1);
      // broad faces turned toward the lens
      const face = V(Math.cos(ca), 0, Math.sin(ca)).lerp(V(-out.z, 0, out.x).multiplyScalar(u < 0.5 ? 1 : -1), 0.3);
      const kind = o.spire ? spireK(i) : bladeK(i);
      crown.push(erupt(kind, at, d, hh / (o.spire ? 3 : 4), { delay: delay + (1 - mid) * 0.08 * (o.rev ? -1 : 1) + 0.08, face, glow: 0.55, wide: o.wide || 1.1, rise: 0.18 }));
    }
  };
  tier(lod(G ? 9 : 7, 5), Rc, Hc, 0.32, 1.2, 0, { edge: 0.62, wide: 1.25 });
  // low teeth in front frame the target without hiding it
  for (const s of [-1, 1]) for (let j = 0; j < 2; j++) {
    const a = ca + s * (0.8 + j * 0.3), out = V(Math.cos(a), 0, Math.sin(a));
    crown.push(erupt(spireK(j), C.dh.clone().addScaledVector(out, Rc + 0.3), out.clone().multiplyScalar(0.9).setY(1), (0.4 + j * 0.2) * clamp(sd / 2, 0.7, 1.3), { delay: 0.05, glow: 0.6 }));
  }
  const pit = crater(S, C.dh, Rc + Hc * 0.7, pal, { life: holdT + tail + 1.8, grow: 0.25, hold: holdT + 0.3, n: 11 });
  if (rich() || G) shaft(S, C.dh, Rc, Math.min(C.roof, Hc * 1.4), holdT + 0.3, pal, { glow: 0.3, flare: 1.8 });
    puff(C.dh, 12, { r: Rc + 1, sp: 10, s: 1.1, life: 1, a: 0.4 });
  chips(C.dh.clone().setY(0.5), 20, 9, { r: Rc, up: 12, s: 0.22 });
  flare(S, p, 3 * M, { pal, life: 0.3 });

  // Surge: a colossal blade drops out of the sky behind the crown
  if (G) {
    const backD = V(-Math.cos(ca), 0, -Math.sin(ca)), at = C.dh.clone().addScaledVector(backD, Rc + 1.5), size = Math.min(C.roof + 2, Hc * 1.5) / 4;
    const d = V(0, -1, 0).addScaledVector(backD, -0.12).normalize(), q = aim(new THREE.Quaternion(), d, backD.clone().negate());
    const tip = at.clone().setY(-2), top = tip.clone().addScaledVector(d, -4 * size);
    crown.push(Q.add('blade1', (s) => {
      if (s.boom >= 0) return;
      const e = ease.in(seg(s.t, 0, 0.22)); s.pos.copy(top).addScaledVector(d, -(1 - e) * 14);
      if (s.shake) s.pos.x += rand(-1, 1) * s.shake;
      s.quat.copy(q); s.scale.set(size * 1.5, size, size * 1.5); s.glow = Math.max(s.heat || 0, 0.9);
    }, 0.3));
    later(C, 0.52, () => { sound('sig-stoneedge-erupt'); K.jolt(C, p, pal, 1.4); K.hitStop(0.06); dome.C.x = 0.6; K.shock(S, at, 14, { pal, face: 'ground', life: 0.6 }); chips(at.clone().setY(0.5), 24, 10, { up: 12, s: 0.3, glow: 1 }); puff(at, 14, { r: 2, sp: 10, s: 1.5 }); });
  }

  const lift = G ? 1.8 : 1.2;
  const first = 0.45;
  await C.tw(first, (k, t) => { D.c.obj.position.y = lift * ease.out(t); S.shake(0.5); }, ease.lin);

  // ---- second tier, then the cracks spread ----
  const second = holdT - first;
  cine(C, { on: 'D', dur: second, pad: 1, pts: crownRoom, from: { ang: 1.5, pitch: 0.45, fov: 50, zoom: 1.1, roll: -0.1 }, to: { ang: 1.2, pitch: 0.25, fov: 48, zoom: 1.2, roll: -0.03 } });
  tier(lod(G ? 9 : 7, 5), Rc + 1.8 * M, Hc * 0.5, 0.9, 1.3, -0.08, { spire: true, edge: 0.6, rev: true });
  sound('sig-stoneedge-crack'); sound('sig-thud'); K.jolt(C, p, pal, 1.1);
  chips(C.dh.clone().setY(0.5), 16, 10, { r: Rc + 1.5, up: 9, s: 0.2 });
  later(C, second * 0.4, () => { sound('sig-stoneedge-crack'); K.jolt(C, p, pal, 0.7); });
  later(C, second * 0.7, () => { sound('sig-stoneedge-crack'); K.jolt(C, p, pal, 0.9); });
  S.emit(second, 50, () => { const a = ca + rand(1, TAU - 1); S.P.add(SH.spark, V(C.dh.x + Math.cos(a) * Rc, rand(0.5, Hc * 0.6), C.dh.z + Math.sin(a) * Rc), rdir(3).setY(rand(3, 8)), { c: pal[2], c2: pal[1], s: 0.06, life: 0.6, str: 0.04, I: 2.2 }); });
  await C.tw(second, (k, t) => {
    D.c.obj.position.y = lift + Math.sin(t * 40) * 0.05; D.c.wobble = 1;
    pit.st.heat = 1 + t * 0.4;
    for (const s of crown) { s.crack = t; s.heat = 0.55 + t * 0.6; s.shake = 0.06 * t * t; }
    S.shake(0.3 + 0.5 * t); S.light(p, pal[1], 180);
  }, ease.lin);

  // ---- shatter ----
  cine(C, { on: 'D', dur: tail + 0.2, pad: 1.5, pts: ring(C.dh, Rc + Hc * 0.5, 0, Hc * 0.8), from: { ang: 1.2, pitch: 0.05, fov: 56, zoom: 1.2, roll: 0.08 }, to: { ang: 1.0, pitch: 0.15, fov: 54, zoom: 1.0, roll: 0 } });
  sound('sig-stoneedge-shatter'); K.hitStop(0.1);
  S.post({ flash: 0.15, col: pal[2], shock: 1, ab: 1, blur: 0.8, at: p }); S.shake(1.8); K.punch(C, 12); dome.C.x = 0.4;
  Q.st.force = 10 * M; Q.st.flash = 0.6;
  S.task(0.2, (k) => { Q.st.flash = 0.6 * (1 - k); });
  for (const s of crown) { s.boom = 0.001; s.glow = 1; }
  const pc = p.clone().setY(p.y + lift);
  K.nova(S, pc, 2.6 * C.kd * M, { pal, life: 0.3, n: 14 });
  glow(S, pc, Hc * 0.6, 0.4, { pal, glow: 0.35 });
  K.screen(S, 'focus', 0.45, { pal, at: pc, op: 0.55 });
  K.shock(S, C.dh, 16 * M, { pal, face: 'ground', life: 0.7 });
  K.shockWall(S, C.dh, 14 * M, 2.2 * M, { pal: DUST, life: 0.7, glow: 0.1, op: 0.7 });
  shaft(S, C.dh, Rc * 1.2, Math.min(C.roof, 14), 0.7, pal, { glow: 0.5, flare: 2.2 });
  sparks(S, pc, 70, 32, { pal, s: 0.09, l: 1.8 });
  chips(pc, 24, 14, { r: Rc + 1, up: 10, s: 0.35, glow: 0.9 });
  puff(C.dh, 12, { r: Rc + 1, sp: 12, s: 1.3, life: 1.1, a: 0.4 });
  glints(S, pc, 20, Hc * 0.6, { pal, over: 0.7, s: 0.45 });
  if (G) K.tower(S, K.COL.energy, C.dh.clone().add(V(-Math.cos(ca), 0, -Math.sin(ca)).multiplyScalar(Rc + 1)), 1.8, Math.min(C.roof, 14), 0.8, { pal, r1: 1.2, rise: 2.5 });
  // fragments keep falling for a moment after the move hands back control
  linger = true; S.after(tail + 0.5, () => Q.kill());
  await K.finish(C, tail, { toss: 1.2 });
}
