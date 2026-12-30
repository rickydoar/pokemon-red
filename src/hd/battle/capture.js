import { clock } from '../../core.js';
import { stageOf } from '../vfx/stage.js';
import { V, TAU, seg, rdir, anim, wait, ease, clamp, lerp, rand, SH, PAL, play, act, mid, size, rad, speciesPal, sigil, beam, camRight, camUp, unpulse } from './fx.js';
import { snd, ring, groundRing, star, flare, sparks, glints, dust, gather, streak } from '../vfx/kit.js';
import { GL, glyph, rays } from './glyphs.js';
import { takeBall } from './ball.js';
import { extents } from './framing.js';

// Throws, recalls and the full capture sequence.

const BALLPAL = { pokeball: [0xc04030, 0xffb090, 0xffe8d8, 0xffffff], greatball: [0x2040c0, 0x6090ff, 0xc0d8ff, 0xffffff], ultraball: [0xb07800, 0xffc820, 0xfff0a0, 0xffffff], masterball: [0x5a20b0, 0xb060ff, 0xffa0e0, 0xffffff] };
// The Master Ball draws its catch in with its own violet light.
const MASTER = { pal: [0x6a18b0, 0xc050ff, 0xff90e8, 0xfff0ff], core: 0xd080ff, light: 0xb040ff, flash: 0xa030ff };
const coachOf = (B, s) => B.humans?.[s.mine ? 0 : 1] || null;
const handOf = (h, out = V()) => {
  if (h.hand) { try { h.hand(out); if (Number.isFinite(out.x + out.y + out.z)) return out; } catch (e) { /* fall back */ } }
  return out.copy(h.obj.position).setY(h.obj.position.y + 1.5);
};
const heightOf = (h) => h.height || 1.62 * (h.look?.scale || 1);
function cutTo(B, pos, look, o = {}) {
  const D = B.director;
  if (D?.hd && D.hold) { D.hold(pos, look, o); if (o.cut !== false) { B.camera.position.copy(B.camPos); B.camera.lookAt(B.camLook); B.camera.updateMatrixWorld(); } }
  else stageOf(B).camSet(pos, look, o.fov || 40, o.cut !== false, 6);
}

// Quadratic arc matching a parabola of height h.
const arcCtl = (a, b, h) => a.clone().lerp(b, 0.5).add(V(0, h * 2, 0));
async function fly(S, ball, a, b, h, dur, pal, onTick) {
  const c = arcCtl(a, b, h), len = 0.45;
  const trail = S.band('energy', { a, b, c1: c, pal, life: dur + 0.3, r0: 0.02, r1: ball.r * 0.9, taper: 0.8, cap: 0.1, round: 0, glow: 0.9, mask: [1, 0.8, 0.05, 0.5], ext: [0, 0.7, 0, 0], flow: [0.5, 0.15, 0, -2] });
  trail.win(0, 0);
  let acc = 0;
  await anim(dur, (k) => {
    trail.at(k, ball.obj.position); trail.win(Math.max(0, k - len), k);
    ball.body.rotation.x = k * 14;
    if (k - acc > 0.06) { acc = k; S.P.add(SH.glint, ball.obj.position, rdir(0.4), { c: pal[2], s: 0.16, life: 0.35, I: 1.4 }); }
    onTick?.(k, ball.obj.position);
  }, ease.lin);
  trail.fn = (f) => { const u = seg(f.t, dur, dur + 0.3); f.win(lerp(1 - len, 1, u), 1); };
  ball.body.rotation.x = 0;
}

// Wind up with the ball in hand and release it. Returns the release point.
async function windup(S, h, ball, target, dur) {
  const o = h.obj, yaw0 = o.rotation.y;
  o.rotation.y = Math.atan2(target.x - o.position.x, target.z - o.position.z);
  h.cheer = 0; h.reach = 0;
  const d = act(h, 'throw', { dur });
  const p = handOf(h), full = ball.r;
  ball.obj.position.copy(p); ball.obj.scale.setScalar(0.09);
  if (d > 0) await anim(d * 0.5, (k) => { handOf(h, ball.obj.position); ball.obj.position.y += 0.03; }, ease.lin);
  else { h.reach = 1; await wait(0.15); }
  S.after(Math.max(0.3, d * 0.6), () => { h.reach = 0; if (o.parent) o.rotation.y = yaw0; });
  const from = handOf(h);
  anim(0.2, (k) => ball.obj.scale.setScalar(lerp(0.09, full, k)), ease.out);
  snd('whoosh');
  return from;
}
// Three-quarter front view of a thrower, on the throwing-arm side.
function throwCam(B, h, target, o = {}) {
  const p = h.obj.position, H = heightOf(h), f = target.clone().sub(p).setY(0).normalize(), right = V(-f.z, 0, f.x);
  const pos = p.clone().addScaledVector(f, (o.f ?? 2.7) * H / 1.6).addScaledVector(right, (o.r ?? 1.9) * H / 1.6).setY(p.y + H * (o.y ?? 0.7));
  const at = p.clone().setY(p.y + H * 0.56);
  cutTo(B, pos, at, { fov: 38, ap: 0.5, focus: at, featured: h, kind: 'trainer', move: f.clone().multiplyScalar(-0.3), life: 1, roll: o.roll || 0, sx: o.sx ?? 0.5, sy: 0.5 });
}

// Trainer throws the ball that releases s. Resolves when the ball arrives.
export async function toss(B, s, o = {}) {
  const S = stageOf(B), h = coachOf(B, s), to = s.home.clone().setY(1), pal = BALLPAL.pokeball;
  const ball = takeBall('pokeball', 0.2); S.root.add(ball.obj);
  try {
    let from;
    const show = h && o.show;
    if (show) { throwCam(B, h, to, { sx: 0.45 }); from = await windup(S, h, ball, to, o.dur || 0.8); }
    else if (h) {
      h.cheer = 0; act(h, 'throw', { dur: 0.6 }); from = handOf(h);
      // Start partway along so a hidden thrower doesn't cost time.
      if (!h.obj.visible || from.distanceTo(to) > 9) from.lerp(to, 0.35).setY(2.6);
      snd('whoosh');
    } else { from = s.home.clone().add(V(0, 2, 6)); snd('whoosh'); }
    if (show) {
      // Over the thrower's shoulder toward the landing spot, then cut in close.
      const p = h.obj.position, f = to.clone().sub(p).setY(0).normalize(), right = V(-f.z, 0, f.x);
      const pos = p.clone().addScaledVector(f, -2.6).addScaledVector(right, 1.1).setY(1.9);
      cutTo(B, pos, to.clone().lerp(from, 0.25).setY(1.5), { fov: 46, featured: h, kind: 'trainer', move: f.clone().multiplyScalar(0.6), life: 0.6 });
    }
    let cut = !show;
    await fly(S, ball, from, to, show ? 1.2 : 1.6, show ? 0.55 : 0.38, pal, (k) => { if (!cut && k > 0.45) { cut = true; B.shot('face', s, { home: V(0, 0, -s.home.z), h: s.h }); } });
  } finally { ball.release(); }
}

export async function recall(B, s) {
  const S = stageOf(B), o = s.c.obj, K = size(s), R = rad(s), c = mid(s), pal = PAL.red, h = coachOf(B, s);
  unpulse(s);
  const src = h ? handOf(h) : c.clone().add(V(0, 1, 10));
  if (h) { h.reach = 1; }
  // Pull the beam's origin in so it reads on screen even when the trainer is far away.
  const dir = src.clone().sub(c).normalize(), end = c.clone().addScaledVector(dir, Math.min(src.distanceTo(c), 14));
  if (B.director?.hd) {
    // Look across the beam so it sweeps through the frame.
    const side = V(-dir.z, 0, dir.x).normalize(); if (side.x < 0) side.negate();
    const at = c.clone().addScaledVector(dir, 0.6 * K), d = (Math.max(s.h, R * 1.4, 1.3) / 0.45) * 1.5;
    cutTo(B, at.clone().addScaledVector(side, d).addScaledVector(dir, -d * 0.25).setY(s.cy + 0.4), at, { fov: 38, focus: c, move: side.clone().multiplyScalar(-0.4), life: 1.2 });
  }
  const core = c.clone();
  beam(S, end, () => core, 0.04, 0.35 * K, pal, 0.75, { rev: true, a: 0.5, glow: 0.8 });
  beam(S, end, () => core, 0.03, 0.08, pal, 0.7, { rev: true, hel: [0.1, 0.8 * K, 3, 0] });
  gather(S, () => core, 30, 1.6 * K, { pal, over: 0.4 });
  groundRing(S, s.home, R + 2, { pal, life: 0.5 });
  try {
    await anim(0.18, (k) => s.c.flash(0xff3020, k * 2.2));
    snd('pop');
    await anim(0.45, (k) => {
      core.copy(c).addScaledVector(dir, k * 1.5);
      const sc = Math.max(0.01, 1 - k); o.scale.setScalar(s.s * sc); o.position.copy(core); o.position.y -= s.cy * sc;
      s.c.flash(0xff3020, 2.5);
    }, ease.in);
  } finally { o.visible = false; o.scale.setScalar(s.s); o.position.copy(s.home); s.c.flash(); if (h) h.reach = 0; }
  flare(S, core, 1.6 * K, { pal, life: 0.3 });
  streak(S, core, end, { pal, r: 0.25, life: 0.35, len: 0.5 });
  sparks(S, core, 16, 7, { pal, g: 0 });
  await wait(0.15);
}

// ---------- capture ----------
// o: { item, ok, n } . Resolves after the outcome has played. On success returns a cleanup function.
export async function capture(B, E, { item = 'pokeball', ok, n }) {
  const S = stageOf(B), o = E.c.obj, K = size(E), R = rad(E), c = mid(E), e = extents(E), h = B.humans?.[0];
  const own = item === 'masterball' ? MASTER : null, pal = BALLPAL[item] || BALLPAL.pokeball, red = own?.pal || PAL.red, D = B.director;
  const ball = takeBall(item, 0.24); S.root.add(ball.obj); ball.core(own?.core ?? 0xff8070, 3);
  const reset = () => { o.scale.setScalar(E.s); o.position.copy(E.home); E.c.flash(); E.c.lunge = 0; };
  let keep = false;
  unpulse(E);
  try {
    // 1. throw
    const hitAt = c.clone().add(V(0, e.body * 0.1, Math.min(e.front, 1.5) * 0.8));
    let from;
    if (h) {
      throwCam(B, h, hitAt, { f: 2.7, r: 2.0, y: 0.62, roll: -0.05 });
      from = await windup(S, h, ball, hitAt, 0.85);
    } else { from = V(0, 2, 10); snd('whoosh'); }

    const dist = from.distanceTo(hitAt), dur = clamp(dist / 22, 0.6, 0.85), look = V(), pos = V();
    // Track from outside the player's fighter, keeping the ball in frame the whole way.
    const lane = Math.max(from.x + 3, (B.P ? B.P.home.x + extents(B.P).w : 1) + 4.5);
    const track = (k, p) => {
      pos.set(lane, lerp(2.4, 2.4 + E.h * 0.3, k), lerp(from.z + 1.5, hitAt.z + 6, k));
      look.copy(p).lerp(hitAt, 0.12 + k * 0.5);
      S.camLock(pos, look, lerp(50, 44, k));
    };
    S.camSet(V(lane, 2.4, from.z + 1.5), from, 50);
    if (D) D.featured = null;
    await fly(S, ball, from, hitAt, 1.8, dur, pal, track);

    // 2. strike and absorb
    snd('pop'); clock.stop = 0.08; S.shake(0.25);
    const top = E.home.clone().add(V(0.2, Math.min(E.h, 3.6) + 0.7, 0.8 + Math.min(e.front, 1.5) * 0.5));
    const cd = Math.max((top.y + 0.8) / 0.5, (e.w * 2 + 1) / 0.8, e.front * 2 + 3) + 1;
    const at = V(E.home.x, top.y * 0.52, E.home.z + 0.4);
    cutTo(B, at.clone().add(V(Math.sin(0.75) * cd, 0.3, Math.cos(0.75) * cd)), at, { fov: 38, ap: 0, focus: at, move: V(-0.4, 0.1, -0.3), life: 1.2 });
    star(S, hitAt, 0.9, { pal, life: 0.22, glow: 0.7 }); sparks(S, hitAt, 14, 8, { pal });
    play(E, 'hit', { power: 0.4 }); E.c.wobble = 0.8;
    const yaw = Math.atan2(c.x - top.x, c.z - top.z) + 0.5;
    await anim(0.35, (k, t) => { ball.obj.position.lerpVectors(hitAt, top, k); ball.obj.position.y += Math.sin(t * Math.PI) * 0.5; ball.obj.rotation.set(0.35 * k, yaw, 0); ball.open(seg(t, 0.5, 1)); }, ease.out);
    flare(S, top, 1.3, { pal: red, life: 0.3 });
    S.light(c, own?.light ?? 0xff4030, 120);
    const core = c.clone();
    beam(S, top, () => core, 0.08, 0.6 * K, red, 0.75, { rev: true, a: 0.5, glow: 0.8 });
    for (let i = 0; i < 3; i++) beam(S, top, () => core, 0.03, 0.07, red, 0.7, { rev: true, hel: [0.1, (R + 0.3), 2, (i / 3) * TAU] });
    gather(S, top, 40, 2.5 * K, { pal: red, over: 0.5 });
    await anim(0.2, (k) => E.c.flash(own?.flash ?? 0xff3020, k * 2.5));
    await anim(0.45, (k) => {
      core.lerpVectors(c, top, k); const sc = Math.max(0.01, 1 - k);
      o.scale.set(E.s * sc * (1 - k * 0.4), E.s * Math.max(0.01, sc * (1 + k * 0.8)), E.s * sc * (1 - k * 0.4));
      o.position.copy(core); o.position.y -= E.cy * sc; E.c.flash(own?.light ?? 0xff4030, 2.5 + k);
    }, ease.in);
    o.visible = false; reset();
    await anim(0.08, (k) => ball.open(1 - k), ease.in);
    snd('shake'); flare(S, top, 1.0, { pal: red, life: 0.25 }); ring(S, top, 1.0, { pal: red, face: 'cam', life: 0.3 });

    // 3. drop and bounce
    const g = V(top.x, ball.r, top.z), ca = 0.55, cdist = 2.5;
    const camG = (a, d, y) => V(g.x + Math.sin(a) * d, y, g.z + Math.cos(a) * d);
    const lookG = g.clone().setY(0.3);
    cutTo(B, camG(ca, cdist * 1.25, 0.75), lookG.clone().setY(0.55), { fov: 34, ap: 0.7, focus: g, life: 1 });
    ball.obj.rotation.set(0, ca, 0);
    const fall = 0.42, bounces = [[0.3, 0.55], [0.2, 0.22], [0.12, 0.07]];
    await anim(fall, (k) => { ball.obj.position.y = lerp(top.y, g.y, k * k); if (D?.cur) B.tLook.y = lerp(0.55, 0.3, k); }, ease.lin);
    const land = (s) => { snd('weak'); dust(S, V(g.x, 0, g.z), 5, { r: 0.15, sp: 1.4 * s + 0.4, s: 0.16 + s * 0.1, life: 0.5, a: 0.5 }); };
    land(1); S.grassWave(g, 3, 0.5);
    for (const [t, hh] of bounces) {
      await anim(t, (k) => { ball.obj.position.y = g.y + 4 * hh * k * (1 - k); const sq = Math.max(0, 1 - k * 5) * hh; ball.body.scale.set(1 + sq * 0.3, 1 - sq * 0.3, 1 + sq * 0.3); }, ease.lin);
      if (hh > 0.1) land(hh);
    }
    ball.body.scale.setScalar(1);
    if (D?.hd) cutTo(B, camG(ca - 0.15, cdist, 0.6), lookG, { fov: 32, ap: 0.75, focus: g, cut: false, dur: 0.6, move: V(-0.25, -0.05, -0.3), life: 4 });
    S.setVig(0.5); S.setDim(0.25, 3);

    // 4. shakes
    for (let i = 0; i < n; i++) {
      await wait(0.4);
      snd('shake');
      const amp = 0.55 - i * 0.08;
      groundRing(S, g, 0.9, { pal: red, life: 0.45, w: 0.2, glow: 0.5 });
      await anim(0.55, (k) => {
        const w = Math.sin(k * TAU * 1.5) * amp * (1 - k) ** 1.2;
        ball.body.rotation.z = w; ball.body.position.x = -w * 0.8; ball.body.position.y = Math.abs(Math.sin(k * TAU * 1.5)) * 0.25 * (1 - k);
        const l = Math.sin(Math.PI * k); ball.light(own?.light ?? 0xff2010, l * 1.6); ball.glow(own?.flash ?? 0xff3020, l * 0.35);
      }, ease.lin);
      ball.body.rotation.z = 0; ball.body.position.set(0, 0, 0); ball.light(0xffffff, 0.1); ball.glow(0, 0);
    }
    await wait(ok ? 0.5 : 0.3);

    if (ok) {
      // 5a. click
      const gold = PAL.gold; S.setVig(S.vig0); S.setDim(0, 4); if (D?.cur) D.apGoal = 0;
      snd('select'); ball.light(0xffd060, 1.5);
      await anim(0.18, (k) => { const q = Math.sin(k * Math.PI); ball.body.scale.set(1 + q * 0.12, 1 - q * 0.15, 1 + q * 0.12); }, ease.lin);
      snd('catch'); ball.light(0xffe0a0, 0.5);
      const Rt = camRight(S), U = camUp(S);
      flare(S, g, 0.6, { pal: gold, life: 0.3, sx: 1.4, glow: 0.8 });
      ring(S, g, 0.9, { pal: gold, face: 'cam', life: 0.45, w: 0.15 });
      groundRing(S, g, 2.6, { pal: gold, life: 0.8 });
      sigil(S, g, 0.9, gold, 3, 1.2, { glow: 0.5, op: 0.6 });
      rays(S, g.clone().addScaledVector(V(Math.sin(ca), 0, Math.cos(ca)), -0.6).setY(0.4), 2.2, gold[1], 2.6, 0.5);
      [[-1, 0.42], [0, 0.62], [1, 0.42]].forEach(([x, y], i) => glyph(S, GL.star, g, { c: 0xffd040, life: 1.4, delay: i * 0.06, I: 0.8, fn: (it, k) => {
        const u = ease.out(seg(k, 0, 0.4)); it.p.copy(g).addScaledVector(Rt, x * 0.7 * u).addScaledVector(U, 0.25 + y * u + Math.sin(u * Math.PI) * 0.1);
        it.size = 0.14 * ease.back(seg(k, 0, 0.3)) * (1 - seg(k, 0.8, 1)); it.rot = (1 - u) * 5 - x * 0.3;
      } }));
      sparks(S, g, 24, 5, { pal: gold, g: 3, l: 1.5, s: 0.02 });
      glints(S, g.clone().setY(0.5), 22, 1.1, { pal: gold, over: 1.6, s: 0.12, rise: 0.4 });
      S.post({ flash: 0.15, col: 0xfff0c8 }); S.light(g, 0xffc040, 60);
      if (D?.hd) cutTo(B, camG(ca + 0.25, cdist * 1.4, 0.9), lookG.clone().setY(0.62), { fov: 34, ap: 0, focus: g, cut: false, dur: 1.2, move: V(0.3, 0.05, 0.1), life: 3 });
      if (h) h.cheer = 1;
      keep = true;
      await wait(0.35);
      return () => ball.release();
    }
    // 5b. breakout
    S.setVig(S.vig0); S.setDim(0, 6);
    await anim(0.3, (k) => { ball.body.rotation.z = Math.sin(k * 60) * 0.2 * k; ball.glow(0xffffff, k * 0.8); ball.light(0xffffff, k * 2); ball.open(k * 0.15); }, ease.lin);
    ball.body.rotation.z = 0; ball.open(1);
    snd('pop'); S.shake(0.5); S.post({ flash: 0.3, ab: 0.4, shock: 0.6, at: g });
    const tp = speciesPal(E);
    if (D?.hd) D.beat(E, B.P, { fill: 0.45, ang: 0.6, push: -0.1, life: 1 }); else B.shot('face', E, B.P);
    B.camera.position.copy(B.camPos); B.camera.lookAt(B.camLook); B.camera.updateMatrixWorld();
    star(S, g.clone().setY(0.6), 1.8 * K, { pal: PAL.ball, life: 0.3 });
    ring(S, c, 3 * K, { pal: PAL.ball, face: 'cam', life: 0.45 });
    groundRing(S, E.home, R + 3.5, { pal: tp, life: 0.6 });
    sparks(S, g, 36, 14, { pal: PAL.ball, up: 3 });
    for (let i = 0; i < 16; i++) S.P.add(SH.shard, g, rdir(7).setY(rand(3, 8)), { c: i % 2 ? 0xffffff : pal[1], s: 0.1, s1: 0.05, life: 0.7, g: 14, spin: 12, I: 0.6 });
    ball.release();
    o.visible = true;
    await anim(0.45, (k, t) => { o.scale.setScalar(Math.max(0.01, E.s * ease.back(seg(t, 0, 0.7)))); o.position.lerpVectors(V(g.x, 0, g.z), E.home, ease.out(t)); o.position.y = Math.sin(t * Math.PI) * 0.7; E.c.flash(0xffffff, 3 * (1 - seg(t, 0.2, 1))); }, ease.lin);
    reset(); dust(S, E.home, 8, { r: R * 0.8 });
    if (!play(E, 'taunt', { dur: 0.9 })) play(E, 'intro', { dur: 0.8 });
    return null;
  } finally {
    if (!keep) ball.release();
    reset(); S.setVig(S.vig0); S.setDim(0, 5);
  }
}
