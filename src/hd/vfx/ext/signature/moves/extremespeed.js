// Extreme Speed: time stops and the color drains out of the world. The attacker breaks the sound
// barrier, weaves a web of cuts through the target, lands behind it, and every cut goes off at once.
import { camLimit } from '../../../../battle/framing.js';
import { sparks, dust, flare, glints, gather } from '../../../kit.js';
import { R, PROF, ribbon, line } from '../../mind/ribbons.js';
import { glintLine, glow, wave } from '../../mind/cards.js';
import { G as SPR, spr } from '../../mind/sprites.js';
import { ghostSource, warmGhost } from '../../mind/ghost.js';
import { bolt, crackle } from '../../earth/bolt.js';
import { tilt } from '../../brawl/kit.js';
import { still, web, dial, cone, burst, warmFx } from '../extremespeed-fx.js';
import * as K from '../common.js';

const { V, UP, TAU, seg, lerp, clamp, ease, rand, rdir, cnt, lod, rich, cine, sound, hold, later, during } = K;
// accent, body, light, core
const BOLT = [0x8a2cff, 0x0a6cff, 0x30d0ff, 0xf0faff];
const BOLT_G = [0xff2a5a, 0xffa010, 0xffe060, 0xfffbe8];
const zap = (p) => [p[1], p[2], p[3], p[3]];

export function warm(S) { warmFx(S); warmGhost(S); bolt(S, V(), V(0, 1, 0)); }

K.defineSound('sig-extremespeed-charge', (v) => {
  // a clock winding down, then a held breath
  [0, 0.1, 0.22, 0.37, 0.56].forEach((at, i) => { v.tone(1900 - i * 180, 0.05, { type: 'square', vol: 0.06, at, lp: 5000 }); v.noise(0.03, { hp: 3000, vol: 0.2, at }); });
  v.tone(420, 0.85, { type: 'sawtooth', to: 50, vol: 0.12, att: 0.05, hold: 0.5, lp: 2400, fto: 150 });
  v.tone(70, 0.9, { to: 40, vol: 0.4, att: 0.2, hold: 0.6 });
  v.noise(0.8, { bp: 4000, fto: 300, q: 2, vol: 0.25, att: 0.1, hold: 0.4 });
  v.tone(3200, 0.5, { vol: 0.04, at: 0.45, att: 0.3 });
});
K.defineSound('sig-extremespeed-boom', (v) => {
  v.boom(0.9, 0, 0.7); v.boom(0.5, 0.07, 0.4);
  v.noise(0.08, { hp: 1500, vol: 0.6, drive: true });
  v.noise(0.5, { bp: 6000, fto: 500, q: 1, vol: 0.5 });
  v.tone(2400, 0.25, { type: 'sawtooth', to: 200, vol: 0.08, lp: 5000 });
});
K.defineSound('sig-extremespeed-cut', (v) => {
  const f = 2500 + Math.random() * 2500;
  v.noise(0.1, { bp: f, fto: f * 1.8, q: 3, vol: 0.4 });
  v.tone(f * 0.7, 0.12, { type: 'triangle', to: f, vol: 0.05 });
});
K.defineSound('sig-extremespeed-sheath', (v) => {
  v.tone(3400, 0.4, { vol: 0.06 }); v.tone(5100, 0.3, { vol: 0.03, at: 0.02 });
  v.noise(0.04, { hp: 4000, vol: 0.3, at: 0.22 }); v.tone(1800, 0.06, { type: 'square', vol: 0.05, at: 0.22, lp: 6000 });
});
K.defineSound('sig-extremespeed-burst', (v) => {
  v.boom(1.1, 0, 1.4);
  for (let i = 0; i < 9; i++) { const at = i * 0.018; v.noise(0.25, { bp: 2000 + i * 500, fto: 800, q: 1.5, vol: 0.3, at }); v.tone(1500 + Math.random() * 3000, 0.5, { vol: 0.035, at }); }
  v.noise(0.9, { hp: 3000, vol: 0.25, at: 0.03 });
  v.tone(220, 0.8, { type: 'sawtooth', to: 55, vol: 0.15, lp: 1500, fto: 200, drive: true });
});

function trisOf(o) {
  let n = 0;
  o.traverseVisible((m) => { const g = m.isMesh && !m.material?.transparent && m.material?.side !== 1 ? m.geometry : null; if (g?.attributes?.position) n += (g.index ? g.index.count : g.attributes.position.count) / 3; });
  return Math.max(1000, n);
}

export default async function extremespeed(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, M = C.M, pal = G ? BOLT_G : BOLT, Z = zap(pal), Z2 = [pal[0], pal[2], pal[3], pal[3]];
  const ch = 0.8, br = 0.15, run = 0.16, dud = C.missed || C.immune, flurry = dud ? 0.3 : G ? 0.72 : 0.6, hush = dud ? 0.12 : 0.4, tail = G ? 1.0 : 0.85;
  const ra = K.radOf(A), rd = K.radOf(D), ha = K.bodyH(A), hd = K.bodyH(D), sa = K.sizeOf(A), sd = K.sizeOf(D);
  const back = C.dir.clone().negate();
  const src = ghostSource(A.c); K.onEnd(C, () => src.release());
  const maxG = clamp(Math.floor((180000 * Math.min(1, K.detail())) / trisOf(C.o)), 1, lod(G ? 5 : 4, 2));
  const live = [];
  const ghost = (at, yaw, life, pp = pal, move) => {
    while (live.length && live[0].dead) live.shift();
    while (live.length >= maxG) live.shift().kill();
    const g = src.spawn(S, pp, life, (f, k) => { f.obj.position.copy(at); if (yaw !== null) f.obj.rotation.set(0, yaw, 0); move?.(f, k); f.op = 0.9 * (1 - k * k); });
    live.push(g); return g;
  };
  const yaw0 = Math.atan2(C.dir.x, C.dir.z);
  const pose = (p, pitch = 0, yaw = 0) => { C.o.position.copy(p); tilt(C, A, pitch, 0, yaw); };

  // ---- time stops ----
  K.darken(C, 0.25, 0.6);
  cine(C, { on: 'A', dur: ch + br, pad: 1.1 * M, top: 0.8, lead: 0.4, e: ease.out, from: { ang: 1.7, pitch: 0.25, fov: 46, zoom: 0.8, roll: -0.08 }, to: { ang: 0.85, pitch: -0.1, fov: 40, zoom: 1.08, roll: 0.1 } });
  sound('sig-extremespeed-charge');
  const mid0 = C.mid();
  const W = still(S, pal, G); hold(C, W);
  Object.assign(W.st, { at: mid0, keepAt: mid0, keepR: sa * 0.85, keep: 0.9 });
  S.post({ shock: 0.8, ab: 0.4, at: mid0 });

  // a clock face behind the attacker winds down
  const dialR = (sa * 0.95 + 1.2) * M, dialAt = V();
  const clockFace = dial(S, pal, 6, (f) => {
    const c = C.mid(); K.camBack(S, dialAt); dialAt.multiplyScalar(-(ra + 1.2)).add(c); dialAt.y = Math.max(c.y + sa * 0.25, dialR * 0.55);
    f.mesh.position.copy(dialAt); f.mesh.quaternion.copy(S.cam.quaternion); f.mesh.scale.setScalar(dialR);
    f.A.x = ease.out(seg(f.t, 0, 0.3)); f.A.y = 9 * ease.out(seg(f.t, 0, ch));
    f.op = 0.9;
  });
  hold(C, clockFace);

  // motes caught mid-flight hang in the frozen air
  const frozen = { go: -1, c: C.target() };
  const hang = (c, n, spread, life) => {
    for (let i = 0, N = cnt(n); i < N; i++) {
      const p0 = c.clone().add(V(rand(-1, 1) * spread, rand(-0.6, 1.2) * spread * 0.6, rand(-1, 1) * spread)); p0.y = Math.max(0.3, p0.y);
      const v0 = rdir(rand(3, 7)), s0 = rand(0.04, 0.1), col = i % 3 === 0 ? pal[2] : 0xd8dce8;
      spr(S, i % 2 ? SPR.shard : SPR.mote, p0, { c: col, s: s0, life, I: i % 3 === 0 ? 1 : 0.2, rot: rand(0, 6), fn: (s, k, t) => {
        s.p.copy(p0).addScaledVector(v0, 0.25 * ease.out(seg(t, 0, 0.5)) + t * 0.01);
        s.size = s0 * seg(t, 0, 0.15) * (1 - seg(k, 0.85, 1));
        if (frozen.go >= 0) { const e = S.time - frozen.go; s.p.addScaledVector(_o.subVectors(s.p, frozen.c).normalize(), e * 14); s.size *= 1 - seg(e, 0.1, 0.5); }
      } });
    }
  };
  const _o = V();
  hang(mid0, 40, sa + 3, ch + br + 0.3);

  crackle(S, () => C.mid(), Math.min(sa, 3) * 0.6, ch, { pal: Z, rate: 22, w: 0.05, out: true });
  gather(S, () => C.mid(), 40, 3.5 + ra, { pal: Z, over: ch * 0.7, s: 0.05, life: 0.25 });
  C.play('charge', ch + br); K.expr(C, A, 'determined');
  const start = C.at(-0.5);
  await C.tw(ch, (k, t) => {
    const e = ease.out(t);
    W.st.r = 0.05 + 4.5 * ease.in(seg(t, 0, 0.75)) + 0.6 * e;
    pose(C.at(-0.5 * e, Math.sin(t * 80) * 0.03 * t), 0.25 * e);
    K.flash(A, pal[1], 0.25 * t); S.shake(0.15 * t); S.light(mid0, pal[1], 120 * t);
  }, ease.lin);
  W.st.r = 6;
  // the held breath
  sound('sig-glint');
  const eye = C.face();
  glintLine(S, eye, 5 * M, { pal: Z, life: br + 0.15, h: 0.1 });
  flare(S, eye, 1.3 * C.ka, { pal: Z, life: br + 0.1 });
  K.punch(C, -6);
  await C.tw(br, (k) => pose(C.at(-0.5 - 0.2 * k), 0.25 + 0.1 * k), ease.out);

  // ---- sonic boom ----
  const p = C.target().setY(Math.max(D.cy, 1.0));
  const reach = Math.min(K.reachOf(A, back), 2.4) * 0.8 + Math.min(K.reachOf(D, C.dir), 2.4) * 0.8;
  const lim = (camLimit(C.B.arena) || 26) - 6;
  const beyond = clamp(reach + 2.4, 3.8, Math.max(2.5, Math.min(7, lim - Math.hypot(C.dh.x, C.dh.z))));
  const end = C.at(C.dist + beyond, -0.3);
  const endMid = end.clone().setY(A.cy);
  cine(C, { on: 'both', dur: run + 0.1, pad: 0.8, top: 1, from: { ang: 0.75, pitch: 0.05, fov: 54, zoom: 1.05, roll: -0.12 }, to: { ang: 0.45, pitch: 0.08, fov: 50, zoom: 1.1, roll: -0.06 } });
  sound('sig-extremespeed-boom');
  W.st.keep = 0; W.st.inv = 0.8;
  during(C, 0.08, (k) => { W.st.inv = 0.8 * (1 - k); });
  const a0 = C.mid();
  K.flash(A); C.play('attack', 0.8);
  S.post({ blur: 1, ab: 0.9, shock: 1, flash: 0.12, col: pal[2], at: a0 }); S.shake(1.2); K.punch(C, 10); S.grassWave(start, 16, 1);
  const cr = clamp(sa, 1.8, 3) * M;
  const booms = [cone(S, a0, C.dir, cr * 1.3, cr * 1.8, { pal, life: 0.4 }), wave(S, a0, cr * 2.2, { pal: Z, face: C.dir, life: 0.35, w: 0.06 })];
  if (rich() || G) booms.push(cone(S, a0.clone().addScaledVector(C.dir, 2.5), C.dir, cr, cr * 1.4, { pal, life: 0.35, delay: 0.04 }));
  K.shock(S, start, 8 * M, { pal: Z, face: 'ground', life: 0.5, w: 0.15 });
  dust(S, start, 14, { dir: back, sp: 10, s: 0.8 * C.ka, c: 0xb8bcc8 });
  sparks(S, a0, 30, 24, { pal: Z, dir: back, spread: 0.5, s: 0.06 });
  C.o.visible = false;
  const through = C.missed ? p.clone().add(V(-rd - 1, 0.5, 0)) : p;
  const streak = (a, b, w, life, pp = Z, st = R.beam) => ribbon(S, line(a, b), { st, pal: pp, w, life, n: 8, prof: PROF.leaf, I: 1.2, fn: (r, k) => { r.b = ease.out(seg(k, 0, 0.3)); r.a = ease.in(seg(k, 0.2, 1)); r.w = w * (1 - k * 0.8); } });
  streak(a0, through, Math.min(ha, 2.5) * 0.4, 0.25); streak(a0, through, Math.min(ha, 2.5) * 0.7, 0.28, Z, R.air);
  for (let i = 0; i < Math.min(3, maxG); i++) { const q = start.clone().lerp(C.dh, (i / 3) * 0.8); ghost(q, yaw0, run + 0.02, Z, (f, k) => f.obj.position.addScaledVector(C.dir, k * 1.5)); }
  K.screen(S, 'streak', run + 0.05, { pal: Z, dir: C.dir, op: 0.7, inner: 0.45 });
  await C.wait(run);
  booms.forEach((b) => b.kill()); clockFace.kill();

  // ---- the web ----
  const R0 = (Math.max(sd, 1.6) * 0.9 + 2.2) * M;
  const room = [p.clone().add(V(0, R0 * 0.75, 0)), p.clone().addScaledVector(C.dir, R0 * 0.9), p.clone().addScaledVector(C.dir, -R0 * 0.9)];
  cine(C, { on: 'D', dur: flurry, pad: 1, pts: room, e: ease.lin, from: { ang: 0.7, pitch: 0.12, fov: 50, zoom: 1.15, roll: 0.14 }, to: { ang: 1.9, pitch: 0.3, fov: 50, zoom: 1.0, roll: -0.1 } });
  hang(p, 50, R0 * 1.6, flurry + hush + 0.6);
  const n = dud ? 5 : lod(G ? 18 : 15, 9), cuts = [];
  const rt = V().crossVectors(UP, V(1, 0, 0).addScaledVector(back, -0.2).normalize()).normalize(); // roughly screen-right for these shots
  const fw = V().crossVectors(rt, UP).normalize();
  for (let i = 0; i < n; i++) {
    const an = i * 2.39996 + rand(-0.2, 0.2);
    const d = V().addScaledVector(rt, Math.cos(an)).addScaledVector(UP, Math.sin(an) * 0.85).addScaledVector(fw, rand(-0.7, 0.7)).normalize();
    const c = through.clone().addScaledVector(rt, rand(-0.5, 0.5) * rd).addScaledVector(UP, rand(-0.35, 0.35) * hd);
    const L = R0 * rand(0.9, 1.5);
    const a = c.clone().addScaledVector(d, -L), b = c.clone().addScaledVector(d, L);
    a.y = Math.max(0.1, a.y); b.y = Math.max(0.1, b.y);
    cuts.push({ a, b, t: (i / n) * flurry * 0.95, w: (0.07 + 0.03 * C.kd) * M * rand(0.8, 1.3), bend: rand(-0.3, 0.3), acc: i % 3 === 1, heavy: i % 4 === 0 ? 1 : 0 });
  }
  const net = web(S, cuts, through, pal, { push: 1.2, burn: G ? 0.85 : 0.75 }); hold(C, net);
  // Surge: a second, wider lattice caging the whole field
  let cage = null;
  if (G && !dud) {
    const cc = [];
    const nc = lod(10, 6); for (let i = 0; i < nc; i++) {
      const an = (i / nc) * TAU, r1 = R0 * 1.5, a = through.clone().add(V(Math.cos(an) * r1, -through.y + 0.2, Math.sin(an) * r1));
      const b = through.clone().add(V(Math.cos(an + 2.4) * r1, Math.min(C.roof - 4, R0 * 1.1), Math.sin(an + 2.4) * r1));
      cc.push({ a, b, t: 0.1 + (i / nc) * flurry * 0.8, w: 0.07, acc: true });
    }
    cage = web(S, cc, through, pal, { push: 0.8, burn: 0.9, depthTest: true, order: 18 }); hold(C, cage);
  }
  let next = 0;
  await C.tw(flurry, (k, t) => {
    while (next < n && cuts[next].t <= t * flurry) {
      const c = cuts[next], i = next++, d = c.b.clone().sub(c.a).normalize();
      streak(c.a, c.b, 0.22 * M + Math.min(ha, 2.5) * 0.08, 0.14, c.acc ? [pal[0], pal[0], pal[2], pal[3]] : Z);
      if (i % 2 === 0) sound('sig-extremespeed-cut');
      if (i % 3 === 0) {
        // afterimages dash in from the far half of the ring, clear of the lens
        const ga = (i * 2.4) % 2.6 - 1.3, gd = V(-Math.cos(ga), 0, Math.sin(ga)), q = through.clone().addScaledVector(gd, rd + ra * 1.3 + 1.2);
        q.y = Math.max(0, q.y - A.cy + (i % 2 ? 1.2 : 0));
        ghost(q, Math.atan2(-gd.x, -gd.z), 0.3, c.acc ? Z2 : Z, (f, kk) => f.obj.position.addScaledVector(gd, -ease.out(kk) * 1.4));
        S.post({ ab: 0.5, at: p }); K.punch(C, 3);
      }
      if (G && i % 4 === 1) bolt(S, c.a, c.b, { pal: Z2, w: 0.08, life: 0.2, jag: 0.6, branches: 2 });
      sparks(S, through, 6, 16, { pal: Z, dir: d, spread: 0.3, s: 0.05 });
      S.shake(0.45); W.st.shear = 1;
      if (!C.missed && !C.immune) { D.c.wobble = 0.6; K.flash(D, pal[2], 0.35); }
    }
    W.st.shear *= 0.8; W.st.dim = 0.3 + 0.4 * t;
    if (!C.missed && !C.immune) K.flash(D, pal[2], 0.15);
  }, ease.lin);
  W.st.shear = 0; K.flash(D);

  // ---- reappear behind, one silent beat ----
  C.o.visible = true; pose(end, 0.3);
  cine(C, { on: 'D', withA: true, at: end.clone().addScaledVector(C.dir, 0.6), dur: hush, pad: 0.8, top: 0.8, e: ease.out, from: { ang: 1.6, pitch: -0.04, fov: 40, zoom: 1.0, roll: -0.05 }, to: { ang: 1.8, pitch: 0.0, fov: 38, zoom: 1.12, roll: -0.03 } });
  sound('sig-extremespeed-sheath');
  streak(through, endMid, Math.min(ha, 2.5) * 0.3, 0.2);
  glintLine(S, endMid, 6, { pal: Z, life: 0.25, h: 0.08 });
  dust(S, end, 10, { dir: C.dir, sp: 6, s: 0.6 * C.ka, c: 0xb8bcc8 });
  Object.assign(W.st, { keepAt: endMid, keepR: sa * 0.85, keep: 0.9 });
  K.expr(C, A, 'closed');
  const rest = end.clone().addScaledVector(C.dir, 0.6);
  await C.tw(hush, (k, t) => {
    pose(end.clone().lerp(rest, ease.out(seg(t, 0, 0.6))), lerp(0.3, -0.08, ease.out(t)));
    net.st.tension = t; if (cage) cage.st.tension = t;
    W.st.dim = 0.7 + 0.3 * t;
  }, ease.lin);

  // ---- every cut detonates ----
  const hit = K.smash(C, p, Z, { sound: 'sig-extremespeed-burst', burst: false, ground: false, impact: 0.42, flash: 0.1, pal2: G ? [0xa01030, 0xff2a5a, 0xff8090, 0xfff0f0] : Z });
  K.expr(C, A, null);
  if (!hit) {
    during(C, 0.25, (k) => { net.op = 1 - k; if (cage) cage.op = 1 - k; W.st.k = 1 - k; });
    await C.wait(0.25);
    C.o.visible = false; C.o.position.copy(C.home); C.o.rotation.copy(C.rot0);
    streak(endMid, C.mid(), ha * 0.3, 0.25, Z, R.air);
    await C.wait(0.08); C.o.visible = true;
    return K.finish(C, 0.2);
  }
  net.st.det = 0; if (cage) cage.st.det = 0;
  frozen.go = S.time;
  Object.assign(W.st, { at: p, r: 5, keep: 0 });
  burst(S, p, R0 * 1.4, { pal, life: 0.55, n: 11 });
  glintLine(S, p, 14 * M, { pal: Z, life: 0.4, h: 0.07 });
  glow(S, p, R0 * 1.3, 0.5, { pal: Z, glow: 0.5 });
  K.shock(S, C.dh, 11 * M, { pal: Z, face: 'ground', life: 0.6, w: 0.14 });
  for (let i = 0; i < n; i += 2) { const c = cuts[i]; sparks(S, p, 5, 28, { pal: c.acc ? [0, pal[0], pal[0]] : Z, dir: c.b.clone().sub(c.a).normalize(), spread: 0.2, s: 0.07, l: 1.4 }); }
  for (let i = 0, N = cnt(40 * M); i < N; i++) spr(S, SPR.shard, p.clone().add(rdir(rd)), { v: rdir(rand(8, 20)), c: i % 3 ? pal[2] : pal[0], s: rand(0.12, 0.3), life: rand(0.5, 0.9), drag: 3.5, g: 3, spin: rand(-12, 12), rot: rand(0, 6), I: 1 });
  dust(S, C.dh, 14, { r: rd, sp: 9, s: 0.9 });
  if (G) { // a second storm of cuts across the sky
    const cc = [];
    for (let i = 0; i < 6; i++) { const d = K.scr(S, V(), Math.cos(i * 0.52 + 0.2), Math.sin(i * 0.52 + 0.2)).normalize(); cc.push({ a: p.clone().addScaledVector(d, -R0 * 2), b: p.clone().addScaledVector(d, R0 * 2), t: 0, w: 0.1, acc: i % 2 === 0, heavy: 1 }); }
    later(C, 0.22, () => { const w2 = web(S, cc, p, pal, { burn: 0.6, push: 0 }); w2.st.det = 0; K.jolt(C, p, Z, 1.2); sound('sig-extremespeed-cut'); for (let i = 0; i < 5; i++) bolt(S, p, p.clone().add(rdir(R0 * 1.8)).setY(rand(0.2, R0 * 1.5)), { pal: Z, w: 0.1, life: 0.3, branches: 2 }); });
  }
  cine(C, { on: 'D', withA: true, at: rest, dur: tail, pad: 1.2, top: 1.5, pts: room, from: { ang: 1.5, pitch: 0.02, fov: 52, zoom: 1.0, roll: 0.1 }, to: { ang: 1.25, pitch: 0.12, fov: 50, zoom: 0.9, roll: 0 } });
  K.punch(C, 10);
  glints(S, p, 24, R0, { pal: Z, over: 0.6, s: 0.4 });

  // color floods back out from the blast while the attacker blinks home
  const toss = G ? 2.6 : 1.6, blink = tail * 0.68; let gone = 0;
  S.setDim(0, 5); S.setVig(S.vig0);
  await C.tw(tail, (k, t) => {
    const s = t * tail;
    W.st.k = 1 - ease.out(seg(s, 0.05, 0.4));
    const up = seg(s, 0, tail * 0.75);
    D.c.obj.position.y = Math.max(0, Math.sin(Math.PI * up)) * toss;
    if (s < blink) pose(rest, -0.08 * (1 - seg(s, 0, blink)));
    else if (!gone) {
      gone = 1; ghost(rest, null, 0.3, Z); streak(C.mid(), C.home.clone().setY(A.cy), ha * 0.35, 0.25, Z, R.air);
      C.o.visible = false; sound('sig-whoosh');
    }
    if (gone === 1 && s > blink + 0.1) { gone = 2; C.o.position.copy(C.home); C.o.rotation.copy(C.rot0); C.o.visible = true; }
  }, ease.lin);
  D.c.obj.position.y = 0; C.o.position.copy(C.home); C.o.rotation.copy(C.rot0); C.o.visible = true;
}
