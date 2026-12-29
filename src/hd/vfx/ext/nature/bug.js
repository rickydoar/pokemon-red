import { towardCam, ring, star, flare, glowAt, sparks, glints, dust, slash, chevrons } from '../../kit.js';
import { tube, strands, props, sprites, card } from './core.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL, SP, NC, orient, snd, NP, Q, qbez, env, outBack, toCam, camRight, camUp, wide, two, close, surgeOn, surgeHit, hitPost, dash, motes, helix, decal, heal } from './common.js';

const _p = V(), _d = V(), _q = Q(), _s = V();

function swarm(S, n, life, center, R, o = {}) {
  const N = cnt(n), B0 = Array.from({ length: N }, () => ({ a: rand(TAU), w: rand(3, 7) * (rand() < 0.5 ? -1 : 1), r: rand(0.6, 1.2), y: rand(-1, 1), ph: rand(6), s: (o.s || 0.16) * rand(0.7, 1.3) }));
  return sprites(S, N, { life, fn: (B, t, k) => {
    const c = center(), e = env(k, 0.15, 0.25);
    for (const b of B0) { const a = b.a + t * b.w, r = R * b.r * (1 + (1 - e)); _p.set(c.x + Math.cos(a) * r, c.y + b.y * R * 0.7 + Math.sin(t * 13 + b.ph) * 0.15, c.z + Math.sin(a) * r); B.put(SP.bug, _p, b.s * e, o.c || 0xd8e040, 1, 0.6, Math.sin(t * 9 + b.ph) * 0.4, k, b.ph); }
  } });
}

// ---------- Bug Bite ----------
// A pair of hooked mandibles that pinch shut sideways.
function pincers(S, p, size, o = {}) {
  const { open = 0.16, snap = 0.07, bites = 2, every = 0.24, roll = 0, hold = 0.15 } = o;
  const life = open + (bites - 1) * every + snap + hold + 0.2;
  const c = towardCam(S, p, o.fwd ?? 1); c.y = Math.max(c.y, size * 0.95);
  const rt = camRight(S), up = camUp(S), fw = toCam(S, c);
  const X = rt.clone().multiplyScalar(Math.cos(roll)).addScaledVector(up, Math.sin(roll)), Y = up.clone().multiplyScalar(Math.cos(roll)).addScaledVector(rt, -Math.sin(roll));
  const ql = Q(), qr = Q(), hinge = V();
  const shut = (t) => { let s = 0; for (let i = 0; i < bites; i++) { const t0 = open + i * every; const last = i === bites - 1; const v = ease.in(seg(t, t0, t0 + snap)) * (last ? 1 : 1 - ease.out(seg(t, t0 + snap + 0.04, t0 + every - 0.02)) * 0.75); if (t >= t0) s = v; } return s; };
  props(S, 'mandible', 'chitin', 2, { life, order: 24, fn: (P, t) => {
    const g = outBack(seg(t, 0, open * 0.8)), s = shut(t), ero = seg(t, life - 0.2, life);
    for (const side of [-1, 1]) {
      // mandibles hook toward local +X; mirror the right one with negative X scale
      const ang = lerp(0.4, -0.15, s);
      _d.copy(Y).multiplyScalar(Math.cos(ang)).addScaledVector(X, side * Math.sin(ang));
      hinge.copy(c).addScaledVector(X, side * size * lerp(0.55, 0.5, s)).addScaledVector(Y, -size * 0.6);
      orient(side < 0 ? ql : qr, _d, fw);
      P.put(hinge, side < 0 ? ql : qr, _s.set(-side * size * 1.25 * g, size * 1.25 * g, size * g), 0x3c5a14, 0xd8ec50, 0.3 + s * 0.4, ero, side);
    }
  } });
  for (let i = 0; i < bites; i++) S.after(open + i * every + snap, () => o.onBite?.(i, c, X, Y));
  return open + (bites - 1) * every + snap + hold;
}

async function bugbite(C) {
  const S = C.S, G = C.G, pal = NP.bug, D = C.d;
  surgeOn(C, pal);
  const size = clamp(Math.max(D.h, D.r * 1.5) * 0.75, 1.1, 2.6) * (G ? 1.5 : 1);
  if (G) swarm(S, 24, 0.7, () => C.mid(), C.a.r + 1.2, { s: 0.25 });
  await dash(C, C.meleeSpot(0.4, 1.2), { w: G ? 0.35 : 0.2, d: 0.24, hop: G ? 1.5 : 0.6, pal });
  close(C, C.D, size * (G ? 1.6 : 1.8), { ang: 0.75, h: 0.3, lead: 0.4 });
  const p = C.target();
  const bite = (i, c, X, Y) => {
    snd('hit');
    if (!C.fired) { C.hit(); hitPost(C, p, 1.1); surgeHit(C, pal); }
    C.D.c.wobble = 1; S.shake(0.3);
    star(S, c, size * 0.5, { pal, life: 0.14, glow: 0.5, n: 8 });
    for (const s of [-1, 1]) { sparks(S, c, 10, 12, { pal, dir: Y.clone().multiplyScalar(s), spread: 0.5 }); }
    for (let j = 0; j < cnt(8); j++) S.P.add(SH.shard, c, rdir(7), { c: pal[1 + (j % 2)], s: 0.1 * size, s1: 0.05, life: 0.5, g: 14, drag: 2, spin: 12, I: 0.5 });
    slash(S, c, size * 1.2, { pal, roll: i % 2 ? 0.6 : 2.5, w: 0.2, span: 1.8, life: 0.25, flip: !!(i % 2) });
  };
  const t = pincers(S, p, size, { bites: G ? 3 : 2, roll: -0.95 * C.flip, fwd: D.r + 0.4, onBite: bite });
  if (G) {
    swarm(S, 40, 1.4, () => p, D.r + 2.2, { s: 0.32 });
    S.after(0.3, () => pincers(S, p, size * 0.8, { bites: 1, roll: 0.3, fwd: D.r + 0.2, onBite: bite }));
    S.after(0.5, () => pincers(S, p, size * 0.8, { bites: 1, roll: 2.2, fwd: D.r + 0.2, onBite: bite }));
  } else swarm(S, 6, 0.8, () => p, D.r + 0.6, { s: 0.14 });
  const base = C.o.position.clone();
  await C.tw(t, (k, u) => { C.o.position.copy(base).addScaledVector(C.dir, Math.max(0, Math.sin(u * Math.PI * 4)) * 0.3); }, ease.lin);
  dust(S, C.dh, 5, { s: 0.45 });
  if (G) { ring(S, p, 6, { pal, face: 'cam', life: 0.5 }); S.setDim(0, 3); await C.wait(0.35); }
  await C.back(0.36, 0.5);
}

// ---------- String Shot ----------
async function stringshot(C) {
  const S = C.S, G = C.G, pal = NP.silk, D = C.d, K = G ? 1.5 : 1;
  surgeOn(C, pal);
  if (G) wide(C, 7, { bias: 0.6 }); else two(C, { d: 1, bias: 0.55 });
  C.play('charge', 0.2);
  await C.windup(0.2, 0.3);
  C.play('shoot', 0.8); C.lunge(1); snd('whoosh');
  const src = C.mouth(), dst = C.front(0.5);
  const n = G ? 12 : 6, fly = 0.2, w = 0.03 * clamp(C.sz, 1, 1.4) * (G ? 1.5 : 1);
  const T = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return { d: (i / n) * 0.2, e: C.target().add(V(Math.cos(a) * D.r * 0.8, Math.sin(a) * D.h * 0.35, Math.sin(a * 2) * D.r * 0.5)), c: src.clone().lerp(dst, 0.5).add(V(Math.cos(a) * 1.5 * K, 0.8 + Math.sin(a) * 1.2 * K, 0)), ph: rand(6) }; });
  const tl = 0.6;
  strands(S, 'silk', n, { segs: 30, pal, life: tl, glow: 0.8, fn: (B, t) => T.forEach((s, i) => {
    const h = ease.out(seg(t, s.d, s.d + fly)), tail = ease.in(seg(t, 0.35, tl)); if (h <= 0) return B.hide(i);
    const slack = 1 - seg(t, s.d + fly, s.d + fly + 0.2);
    B.set(i, (u, out) => { const q = lerp(tail, h, u); qbez(src, _d.copy(s.c).lerp(_p.lerpVectors(src, s.e, 0.5), 1 - slack * 0.8), s.e, q, out); out.y += Math.sin(q * 14 - t * 40 + s.ph) * 0.12 * (0.3 + slack) * Math.sin(Math.PI * q); return w * (u > 0.97 && h < 1 ? 2.2 : 1); });
  }) });
  flare(S, src, 0.7, { pal, life: 0.2, glow: 0.6 });
  await C.wait(fly);
  C.hit(); await C.wait(0.07);
  const ok = C.D.c.obj.position.distanceTo(C.dh) < 0.05;
  close(C, C.D, (Math.max(D.h, D.r * 1.6) * 0.85 + 0.6) * (G ? 1.9 : 1.1), { h: 0.8, ang: 0.7 });
  decal(S, NC.web, C.dh, (D.r + 1.6) * (G ? 1.8 : 1), pal, { life: 3, glow: 0.4, grow: 0.4 });
  C.back(0.3);
  if (!ok) { await C.wait(0.45); return; }

  // coils wind around the body, anchored to the ground
  const life = 1.5, nc = G ? 9 : 5, na = G ? 8 : 5, R = Math.min(D.r, D.h * 0.5 + 0.2) * 0.95 + 0.1;
  const coils = Array.from({ length: nc }, (_, i) => ({ a: (i / nc) * TAU, dir: i % 2 ? 1 : -1, y0: D.h * (0.15 + (i / nc) * 0.5), y1: D.h * (0.85 - (i / nc) * 0.45), turns: 1.3 + (i % 3) * 0.3, d: i * 0.05 }));
  const anchors = Array.from({ length: na }, (_, i) => { const a = (i / na) * TAU + 0.4; return { a, g: V(C.dh.x + Math.cos(a) * (R + 1.3 * K), 0.02, C.dh.z + Math.sin(a) * (R + 1.3 * K)), y: D.h * rand(0.4, 0.75) }; });
  const tight = (t) => lerp(1.35, 1, ease.out(seg(t, 0.2, 0.5)));
  strands(S, 'silk', nc + na, { segs: 56, pal, life, glow: 0.7, fn: (B, t, k) => {
    B.u.uP.value.w = 1 - seg(k, 0.75, 1);
    const rr = R * tight(t);
    coils.forEach((c, i) => {
      const h = ease.out(seg(t, c.d, c.d + 0.35)); if (h <= 0) return B.hide(i);
      B.set(i, (u, out) => { const q = u * h, a = c.a + q * c.turns * TAU * c.dir, y = lerp(c.y0, c.y1, q), prof = 0.75 + 0.3 * Math.sin(Math.PI * clamp(y / D.h, 0, 1)); out.set(C.dh.x + Math.cos(a) * rr * prof, y, C.dh.z + Math.sin(a) * rr * prof); return w * 1.2; });
    });
    anchors.forEach((c, i) => {
      const h = ease.out(seg(t, 0.2 + i * 0.03, 0.4 + i * 0.03)); if (h <= 0) return B.hide(nc + i);
      _p.set(C.dh.x + Math.cos(c.a) * rr * 0.9, c.y, C.dh.z + Math.sin(c.a) * rr * 0.9);
      B.set(nc + i, (u, out) => { out.lerpVectors(_p, c.g, u * h); out.y -= Math.sin(Math.PI * u) * 0.1; return w * (u > 0.9 ? 1 + (u - 0.9) * 20 : 1); });
    });
  } });
  if (G) {
    // a great web strung up behind the target
    const back = toCam(S, C.target()).setY(0).normalize().negate(), at = C.dh.clone().addScaledVector(back, D.r + 1.5).setY(3.6);
    card(S, NC.web, { pal, life: 1.8, glow: 0.8, order: 5, fn: (f, k) => { f.mesh.position.copy(at); f.mesh.lookAt(_d.copy(at).sub(back)); f.mesh.scale.setScalar(5); f.kk.y = ease.out(seg(f.t, 0, 0.4)); f.e.y = 1 - seg(k, 0.7, 1); } });
    S.post({ flash: 0.15, shock: 0.6, at: C.target() });
  }
  glints(S, C.target(), 10 * K, R + 0.5, { pal, over: 0.6, rise: 0 });
  await C.wait(0.3);
  snd('debuff'); chevrons(S, C.D, false, PAL.down, 5);
  const o = C.D.c.obj; C.dFlash = true;
  await C.tw(G ? 0.9 : 0.6, (k, t) => { const e = Math.sin(Math.PI * t); o.rotation.z = Math.sin(t * 30) * 0.05 * e; o.scale.set(C.D.s * (1 - 0.06 * e), C.D.s, C.D.s * (1 - 0.06 * e)); C.D.c.flash?.(0xffffff, 0.15 * e); }, ease.lin);
  C.D.c.flash?.(); S.setDim(0, 3);
}

// ---------- Leech Life ----------
async function leechlife(C) {
  const S = C.S, G = C.G, pal = NP.leech, A = C.a, D = C.d, K = G ? 1.7 : 1;
  surgeOn(C, pal); if (!G) S.setDim(0.3);
  await dash(C, C.meleeSpot(1.6, 0.6), { w: G ? 0.35 : 0.22, d: 0.26, hop: 1.0, pal });
  close(C, C.D, (Math.max(D.h, A.h) * 0.7 + 1.2) * (G ? 1.6 : 1.05), { ang: 1.25, h: 0.4, lead: 1.3 });
  const p = C.target();
  // twin fangs sink in
  const fc = towardCam(S, p, D.r + 0.3), rt = camRight(S), up = camUp(S), fw = toCam(S, fc), fs = clamp(D.k, 0.9, 1.6) * (G ? 1.8 : 1.1);
  const fsz = fs * (G ? 0.6 : 0.8), ks = G ? 1.25 : 1;
  props(S, 'fang', 'chitin', 2, { life: 0.45, order: 24, fn: (P, t, k) => {
    const drop = ease.in(seg(t, 0, 0.12));
    for (const s of [-1, 1]) {
      _p.copy(fc).addScaledVector(rt, s * 0.4 * fsz).addScaledVector(up, lerp(1.6, 0.55, drop) * fsz);
      orient(_q, _d.copy(up).negate().addScaledVector(rt, -s * 0.15), fw);
      P.put(_p, _q, _s.set(-s * fsz, fsz * 1.2, fsz), 0xfff0e8, 0xff4060, 0.5, seg(k, 0.6, 1));
    }
  } });
  await C.wait(0.12);
  const landed = C.hit();
  star(S, fc, 1.2 * fs, { pal, life: 0.2, glow: 0.8 }); sparks(S, fc, 20, 12, { pal }); hitPost(C, p, 1.1); surgeHit(C, pal);
  if (!landed) { S.setDim(0); await C.wait(0.2); await C.back(0.35, 0.6); return; }

  // throbbing siphons
  const beats = G ? 4 : 3, beat = 0.18, dur = beats * beat + 0.1, nt = G ? 6 : 4;
  const bk = ks * clamp(D.k, 0.9, 1.4);
  const sip = Array.from({ length: nt }, (_, i) => { const u = i / (nt - 1); return { off: V((u - 0.5) * D.r, (u - 0.5) * D.h * 0.6, 0), bow: V((i % 2 ? 1 : -1) * 0.9 * bk, lerp(-0.6, 2.2, u) * bk, 0).addScaledVector(C.dir, (u - 0.5) * 1.2 * bk) }; });
  const a0 = V(), b0 = V(), c0 = V();
  const throb = (t) => { const x = (t / beat) % 1; return Math.exp(-x * 5); };
  strands(S, 'flesh', nt, { segs: 28, sides: 8, pal: [0x50082a, 0xb01848, 0xff7090, 0xffe0e0], life: dur, glow: 0.5, fn: (B, t, k) => {
    const g = env(k, 0.12, 0.2), ph = (t / beat) % 1;
    sip.forEach((s, i) => {
      a0.copy(C.mid(C.D)).add(s.off); b0.copy(C.mouth()); c0.lerpVectors(a0, b0, 0.5).add(s.bow);
      const pulse = (u) => Math.exp(-(((u - ph * 1.2) * 5) ** 2));
      B.set(i, (u, out) => { qbez(a0, c0, b0, u, out); out.y = Math.max(0.08, out.y + Math.sin(u * 8 - t * 15 + i) * 0.08 * Math.sin(Math.PI * u)); return (0.06 + 0.1 * pulse(u)) * (0.6 + 0.4 * Math.sin(Math.PI * u)) * clamp(D.k, 0.9, 1.6) * 1.1 * ks * g; }, (u) => pulse(u) * 0.6);
    });
  } });
  for (let i = 0; i < beats; i++) S.after(i * beat, () => {
    snd('pop');
    S.card(0, { pal, life: 0.2, glow: 1, ext: [0.25, 0.85, 0, 0], order: 26, depthTest: false, fn: (f, k) => { f.mesh.position.copy(p); f.mesh.quaternion.copy(S.cam.quaternion); f.mesh.scale.setScalar(lerp(2.2, 0.5, k) * fsz * 1.25); f.k = 0.4; f.op = 0.7; } });
    motes(S, p, 8, pal, { r: D.r, sp: 3, s: 0.18, sh: SP.orb, life: 0.5, over: 0 });
    C.D.c.wobble = 1; C.dFlash = true;
  });
  if (G) {
    swarm(S, 30, dur + 0.5, () => p, D.r + 2, { s: 0.28, c: 0xff4060 });
    helix(S, C.dh, D.r + 1, 5, dur + 0.3, pal, { n: 3, w: 0.22, r1: 0.6, spin: -12, glow: 0.6 });
    decal(S, NC.bloom, C.dh, 5, pal, { life: dur + 0.5, glow: 1 });
  }
  glowAt(S, C.dh, 3 * K, { pal, ground: true, life: dur, glow: 0.6 });
  await C.tw(dur, (k, t) => { const th = throb(t * dur); C.D.c.flash?.(pal[1], th * 0.4); C.A.c.flash?.(pal[1], 0.1 + th * 0.25); C.lunge(1 - th * 0.8); }, ease.lin);
  C.D.c.flash?.(); C.A.c.flash?.();

  // carry the stolen life home
  const from = C.mid(), to = C.home.clone().setY(A.cy), ret = 0.36;
  if (!G) two(C, { d: 1, bias: 0.4 }); else wide(C, 5, { bias: 0.4 });
  tube(S, 'life', { a: from, b: to, c1: from.clone().lerp(to, 0.5).add(V(0, 2.4, 0)), lo: true, pal, life: ret + 0.3, r: 0.18 * K, taper: 0.6, cap: 0.2, fn: (f) => { const h = ease.io(seg(f.t, 0, ret)); f.win(clamp(h - 0.5 + seg(f.t, ret, ret + 0.3) * 0.5, 0, 1), h); } });
  await C.moveTo(C.home, ret, { hop: 1.2 });
  heal(C, NP.life, G ? 1.6 : 1);
  ring(S, to, 2.2 * K, { pal, face: 'cam', life: 0.35 });
  S.setDim(0, 3);
  await C.wait(G ? 0.5 : 0.25);
}

export const BUG = { bugbite, stringshot, leechlife };
