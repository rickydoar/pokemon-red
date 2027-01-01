// Hydro Pump: the sea is wrung out of the ground into a crushing sphere, then fired as a spiralling
// high-pressure torrent that ends in a towering geyser.
import { drops, mist, puddle, glints, crown, tendrils, splash, glowAt } from '../../../kit.js';
import { orb, halo, feed, vortex } from '../../../water.js';
import { R, PROF, ribbon, line, helix, basis, bez3 } from '../../mind/ribbons.js';
import { wave, glow, glintLine } from '../../mind/cards.js';
import { defMat, fx, once, grid } from '../mats.js';
import * as K from '../common.js';

const { V, lerp, TAU, seg, rdir, ease, rand, SH, lod, rich, cine, sound, hold, later, during } = K;
const DEEP = [0x041c70, 0x0a58e0, 0x28b4ff, 0xe8faff];
const FOAM = [0x0c40b0, 0x2a90f8, 0x80d8ff, 0xf0fcff];
const ABYSS = [0x0c0c78, 0x1848ff, 0x20e0ff, 0xf0ffff];
const SKY = [0x030c2c, 0x0c3a80, 0x40b8ff, 0xe0f8ff];

// ---------- torrent: a churning column of pressurized water along local Z ----------
// uA: tail, head, radius, length. uB: layer (0 core, 1 sheath), flare, spin, start radius.
const VS = /* glsl */`
void main(){
  float l = uv.y, t = mix(uA.x, uA.y, l), T = uEro.z, an = uv.x*6.28318;
  float z = t*uA.w;
  float r = uA.z*mix(uB.w, 1., smoothstep(0., .25, t))*(1.+uB.y*smoothstep(.6,1.,t));
  r *= 1.+.12*sin(z*1.6-T*38.)+.25*pow(.5+.5*sin(z*.7-T*22.),6.);
  float n = textureLod(uTex, vec2(uv.x*2.+t, z*.06-T*2.2), 1.5).r-.5;
  r *= 1.+n*(uB.x>.5?.7:.4);
  float cap = clamp((1.-l)*uA.w*(uA.y-uA.x)/(uA.z*1.4+.01),0.,1.); r *= sqrt(1.-(1.-cap)*(1.-cap))*.85+.15;
  r *= mix(.3,1.,smoothstep(0.,.06,l));
  vec3 d = vec3(cos(an), sin(an), 0.);
  vUv = vec2(uv.x, z); vO = vec3(l, t, 0.);
  vW = (modelMatrix*vec4(d*r+vec3(0.,0.,z),1.)).xyz; vN = normalize(mat3(modelMatrix)*d);
  gl_Position = project(vW);
}`;
const FS = /* glsl */`
void main(){
  float T = uEro.z, I = uEro.w, l = vO.x;
  vec3 V = snorm(cameraPosition-vW); vec3 N = snorm(vN); float ndv = abs(dot(N,V)); float fr = 1.-ndv;
  float u = vUv.x + vUv.y*.06 - T*uB.z;
  vec4 a = texture2D(uTex, vec2(u*2., vUv.y*.05-T*2.6));
  vec4 b = texture2D(uTex, vec2(u*3.+.3, vUv.y*.09-T*3.7)+(a.r-.5)*.2);
  float n = a.b*.55+b.r*.45;
  float ends = smoothstep(0.,.08,l);
  if (uB.x>.5) {
    float f = (n-.5)*1.8 + fr*.45 - .5 - uEro.x*1.2 - (1.-ends);
    float cov = aa(0.,f);
    vec3 c = mix(uC1, uC2, aa(.2,f)); c = mix(c, uC3, aa(.55,f));
    float back = gl_FrontFacing?1.:.5;
    gl_FragColor = outc(c, cov*.6*back*uEro.y, c*cov*I*.2*back*uEro.y); return;
  }
  float f = ndv*1.3 + (n-.5)*.8 - .12 - uEro.x*1.4 - (1.-ends)*.8;
  if (f<0.) discard;
  float lit = dot(N,uSunDir)*.5+.5;
  float k = ndv*.7 + (a.r-.5)*.8 + (b.b-.5)*.5;
  vec3 c = mix(uC0,uC1,aa(.35,k)); c = mix(c,uC2,aa(.72,k));
  float web = aa(.68, b.g*.8+a.r*.35);
  c = mix(c,uC2,web*.35);
  float jet = aa(.8, a.b*.7+b.b*.5);
  c = mix(c,uC3,jet*.8);
  float core = smoothstep(.88,1.,ndv+(b.r-.5)*.3);
  c = mix(c,uC3,core*.5);
  float foam = aa(.0, (b.a*.5+a.b*.5+fr*.4)-.9) ;
  foam = max(foam, 1.-aa(.07,f));
  c = mix(c, mix(uC2,uC3,.4+lit*.6), foam*.9);
  float pulse = pow(.5+.5*sin(vUv.y*.7-T*22.),6.);
  vec3 g = uC2*(core*.35+jet*.3+web*.1+pulse*.25)*I + uC1*fr*.2*I;
  gl_FragColor = outc(c, .96*uEro.y, g*uEro.y);
}`;
defMat('sig-torrent', VS, FS, { depthWrite: true });
defMat('sig-spray', VS, FS);
export function warm(S) { fx(S, 'sig-torrent', null); fx(S, 'sig-spray', null); }

const _e = V();
function torrent(S, src, dst, r, dur, o = {}) {
  const travel = o.travel ?? 0.2, out = 0.3, sheath = !!o.sheath;
  return fx(S, sheath ? 'sig-spray' : 'sig-torrent', once('torrent', () => grid(32, 72)), { pal: o.pal, life: dur + out, order: sheath ? 12 : 10, glow: o.glow ?? 1,
    a: [0, 0.01, r, 1], b: [sheath ? 1 : 0, o.flare ?? 0.35, o.spin ?? 0.8, o.r0 ?? 0.6], fn: (f) => {
      const a = src(), b = dst(); f.mesh.position.copy(a); f.mesh.lookAt(_e.copy(b)); f.A.w = Math.max(0.3, a.distanceTo(b));
      f.A.x = Math.min(0.98, ease.in(seg(f.t, dur - 0.05, dur + out))); f.A.y = Math.max(f.A.x + 0.01, ease.out(seg(f.t, 0, travel * 1.2)));
      f.A.z = r * (1 + 0.7 * Math.exp(-f.t * 9) + Math.sin(f.t * 30) * 0.05) * (1 - 0.6 * seg(f.t, dur - 0.1, dur + out));
      f.ero = seg(f.t, dur, dur + out) * 0.8;
    } });
}

K.defineSound('sig-hydro-charge', (v) => {
  v.noise(1.2, { lp: 200, fto: 2400, vol: 0.6, att: 0.9, q: 2 });
  v.tone(55, 1.2, { type: 'sawtooth', to: 160, vol: 0.14, att: 0.9, lp: 600, am: 14 });
  for (let i = 0; i < 12; i++) v.tone(250 + i * 45 + Math.random() * 80, 0.09, { to: 700 + i * 80, vol: 0.1, at: i * 0.09 });
});
K.defineSound('sig-hydro-fire', (v) => {
  v.boom(0.8, 0, 0.9);
  v.noise(1.7, { lp: 3200, fto: 900, vol: 0.75, att: 0.03, hold: 1.2, am: 23 });
  v.noise(1.6, { bp: 900, fto: 500, q: 0.8, vol: 0.6, att: 0.05, hold: 1.2 });
  v.noise(1.5, { hp: 4500, vol: 0.16, att: 0.1, hold: 1.1 });
  v.tone(62, 1.6, { type: 'sawtooth', to: 48, vol: 0.3, hold: 1.1, lp: 320, drive: true });
});
K.defineSound('sig-hydro-burst', (v) => {
  v.boom(1, 0, 1.5);
  v.noise(1.6, { bp: 2400, fto: 400, q: 0.6, vol: 0.7, att: 0.02, hold: 0.3 });
  for (let i = 0; i < 10; i++) v.tone(500 + Math.random() * 900, 0.07, { to: 1800, vol: 0.05, at: 0.4 + i * 0.07 });
});

function geyser(C, p, r, h, life, pal) {
  const S = C.S, top = V(p.x, h, p.z), base = V(p.x, -0.3, p.z);
  torrent(S, () => base, () => top, r, life * 0.6, { pal, travel: 0.18, flare: 0.7, r0: 1.1 });
  K.tower(S, K.COL.water, p, r * 1.5, h * 1.05, life, { pal, r1: r * 2.6, curve: 1.6, spin: 1.2, rise: 2.2, density: 0.6, ero: 0.15 });
  crown(S, V(p.x, 0, p.z), r * 3.4, r * 2.2, { pal, life: life * 0.9, glow: 0.6 });
  S.emit(life * 0.6, 110, () => drops(S, V(p.x + rand(-r, r), rand(h * 0.3, h), p.z + rand(-r, r)), 1.5, 11, { up: 8, s: 0.13, life: 1.6 }));
}

export default async function hydropump(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, M = C.M, pal = G ? ABYSS : DEEP;
  const ch = 1.05, br = 0.18, travel = 0.2, dur = G ? 1.45 : 1.3, tail = 0.85, total = ch + br + dur + tail;
  const r = (0.8 + 0.3 * C.ka) * M, ra = K.radOf(A), rd = K.radOf(D), lift = G ? 1.0 : 0;
  const src = K.muzzle(C, 0.6 + r * 0.9);

  // ---- windup: the tide gathers ----
  K.darken(C, 0.8);
  cine(C, { on: 'A', dur: ch + br, pad: 1.2 * M, top: 1.0 + lift, lead: 0.6, e: ease.io, from: { ang: 1.5, pitch: 0.3, fov: 46, zoom: 0.85, roll: -0.05 }, to: { ang: 0.95, pitch: -0.08, fov: 42, zoom: 1.05, roll: 0.09 } });
  const dome = K.sky(C, total + 0.2, SKY, { style: 'storm', spin: 2.5, src: V(-1, 0.25, -C.dir.z * 0.6), alpha: 0.88 });
  sound('sig-hydro-charge');
  const pool = K.maelstrom(S, C.home, (ra + 3.5) * M, ch + br + 0.7, { pal, spin: 4, arms: 6 });
  if (G) K.grandSeal(S, C.home, (ra + 2.2) * M, ch + br + 0.4, { pal: FOAM, n: 8, spin: -1.5, op: 0.7 });
  crown(S, C.home, ra + 2.2, 1.8 * M, { pal, life: 0.9, glow: 0.6 });
  vortex(S, C.home, ra + 1.1, K.topOf(A) + 2.5 + lift, ch + 0.3, { n: lod(3, 2), w: 0.16 * M, pal, r1: ra * 0.9, turns: 1.1, glow: 0.9, spin: 9 });
  S.ripple(C.home, 2.5); S.grassWave(C.home, 12, 1);

  // pillars of water burst up around the attacker and bend into the sphere
  const goal = src().addScaledVector(C.dir, -0.6).add(V(0, lift, 0));
  const nP = lod(G ? 7 : 5, 3);
  for (let i = 0; i < nP; i++) {
    // fanned out behind the attacker, away from the lens
    const an = lerp(2.5, 4.7, i / (nP - 1)), d = (ra + 2.2 + K.reachOf(A, C.dir.clone().negate()) * 0.5) * (G ? 1.2 : 1);
    const foot = C.at(Math.cos(an) * d, Math.sin(an) * d, 0);
    const hgt = K.topOf(A) + 2 + rand(0, 1.5) + lift, delay = (i / nP) * 0.45;
    later(C, delay, () => {
      const c1 = foot.clone().setY(hgt * 1.3), c2 = goal.clone().lerp(foot, 0.4).setY(hgt * 1.2);
      S.tube('water', { a: foot, b: goal, c1, c2, pal, life: ch - delay + 0.15, r0: 0.36 * M, r1: 0.14 * M, taper: 0.1, cap: 0.2, wob: [0.12, 1.5, 14, 0.4], flow: [1, 0.2, 0.3, -2.6], mask: [0, 0.1, 0, 0.4], glow: 0.9,
        fn: (f, k) => { f.win(ease.in(seg(k, 0.6, 1)), ease.out(seg(k, 0, 0.5))); f.ero = seg(k, 0.7, 1) * 0.7; } });
      crown(S, foot, 1.3 * M, 1.2 * M, { pal, life: 0.6 });
      drops(S, foot.clone().setY(0.5), 14, 5, { up: 7, s: 0.09 });
    });
  }
  let g = 0.01;
  const ball = orb(S, 1, { pal, glow: 1.1, life: 8, foam: 0.3 });
  ball.fn = (f, k, dt) => { f.mesh.position.copy(src()); f.mesh.scale.setScalar(Math.max(0.01, g * (1 + Math.sin(f.t * 34) * 0.05))); f.mesh.rotation.y += dt * 9; f.mesh.rotation.x += dt * 5; };
  const hoops = [0, 1, 2].slice(0, rich() ? 3 : 2).map((i) => { const h = halo(S, { pal: i % 2 ? FOAM : pal, th: 0.06, glow: 1.1, life: 8 }); h.fn = (f) => { f.mesh.position.copy(src()); f.mesh.scale.setScalar(Math.max(0.01, g * (1.5 + i * 0.35))); f.mesh.rotation.set(f.t * (5 + i * 2) + i * 1.3, f.t * 4 * (i % 2 ? -1 : 1) + i * 2, i); }; return h; });
  const drop = hold(C, ball, hoops, glow(S, src, () => g * 3.5 + 0.01, 8, { pal, glow: 0.7, out: 1 }));
  feed(S, goal, lod(8, 4), 4.5, ch, { r: 0.16, pal, glow: 0.9 });
  for (let i = 0; i < 3; i++) wave(S, src, r * 0.9, { pal: FOAM, r0: 3.5, ease: ease.in, life: 0.3, delay: 0.2 + i * 0.25, w: 0.04 });
  S.emit(ch, 70, () => { const an = rand(0, TAU), d = rand(ra, ra + 4); S.P.add(SH.drop, V(C.home.x + Math.cos(an) * d, 0.1, C.home.z + Math.sin(an) * d), V(0, rand(3, 8), 0), { c: 0x8fdcff, s: rand(0.06, 0.13), life: 0.7, g: -4, str: 0.03, I: 0.8 }); });
  K.screen(S, 'focus', ch, { pal: FOAM, at: goal, inner: 1.05, level: (t, k) => 0.6 * k * k });
  await K.windup(C, ch, pal, { lift, shake: 0.35, fn: (e, t) => { g = r * 0.8 * (0.15 + 0.85 * t); K.tint(C, 0xc0dcff, 0.4 * t); } });
  during(C, br, (k) => { g = r * 0.8 * (1 - 0.45 * ease.in(k)); });
  await K.brace(C, src(), FOAM, br, 3 * M);

  // ---- release ----
  C.play('shoot', dur + 0.2); C.lunge(1.4); sound('sig-hydro-fire');
  const end = K.aimAt(C, 0.1), a0 = src().clone(), { X, Y, T } = basis(a0, end);
  const blastR = 4.5 * C.kd * M;
  const room = [C.dh.clone().addScaledVector(C.dir, blastR * 0.6).setY(1), C.dh.clone().setY(blastR * 0.8)];
  cine(C, { on: 'both', dur: travel + 0.55, pad: 0.8, topA: lift + 0.5, recoil: 1.2, pts: room, from: { ang: 0.85, pitch: 0.14, fov: 52, zoom: 1.1, roll: -0.1 }, to: { ang: 0.35, pitch: 0.03, fov: 46, zoom: 1.05, roll: -0.04 } });
  K.release(C, a0, FOAM, 1.1); dome.C.x = 0.4;
  const dst = () => end;
  const jets = [torrent(S, src, dst, r, dur, { pal, travel }), torrent(S, src, dst, r * 1.4, dur, { pal, travel, sheath: true, flare: 0.6, spin: -1.2, glow: 1 })];
  const nS = lod(G ? 4 : 3, 2), parts = [pool], live = V().copy(a0);
  during(C, dur + 0.3, () => live.copy(src()));
  for (let i = 0; i < nS; i++) {
    const ph = (i / nS) * TAU;
    parts.push(ribbon(S, helix(line(live, end), a0, end, r * 1.0, r * 1.9, 1.1 + i * 0.2, ph, -14), { st: i % 2 ? R.line : R.silk, pal: i % 2 ? FOAM : pal, c2: 0xffffff, w: r * (i % 2 ? 0.1 : 0.24), prof: PROF.leaf, n: 64, I: 1.1, life: dur + 0.3,
      fn: (rb, k, t) => { rb.b = ease.out(seg(t, 0, travel * 1.2)); rb.a = ease.in(seg(t, dur - 0.05, dur + 0.3)); } }));
  }
  if (G) for (const sd of [-1, 1]) { // twin flanking torrents
    const s0 = () => C.mid().add(V(sd * (ra + 1.2), 1.2, 0)).addScaledVector(C.dir, -0.5), q = s0();
    const c1 = q.clone().add(V(sd * 5, 4, 0)).addScaledVector(C.dir, 2), c2 = end.clone().add(V(sd * 4, 3, 0)).addScaledVector(C.dir, -3);
    S.tube('water', { a: q, b: end, c1, c2, pal, life: dur + 0.3, r0: 0.3, r1: 0.75, cap: 0.1, wob: [0.15, 2, 18, 0.5], flow: [2, 0.08, 0.3, -2.6], mask: [0, 0.05, 0, 0.4], glow: 1,
      fn: (f) => { f.path(s0(), end, c1, c2); f.win(ease.in(seg(f.t, dur - 0.05, dur + 0.3)), ease.out(seg(f.t, 0.1, 0.5))); f.ero = seg(f.t, dur, dur + 0.3) * 0.8; } });
    ribbon(S, bez3(q, c1, c2, end), { st: R.line, pal: FOAM, w: 0.5, life: 0.6, win: 0.5 });
  }
  let flowing = true;
  for (let i = 0; i < 6; i++) later(C, i * (dur / 6), () => { if (!flowing) return; const u = 0.1 + (i % 3) * 0.25; wave(S, a0.clone().lerp(end, u), r * (2.2 + u * 1.2), { pal: FOAM, face: T, life: 0.4, w: 0.05 }); });
  S.emit(dur, 120, () => { const an = rand(0, TAU), q = a0.clone().lerp(end, rand(0.05, 0.95)).addScaledVector(X, Math.cos(an) * r * 1.2).addScaledVector(Y, Math.sin(an) * r * 1.2); drops(S, q, 1.4, 12, { dir: T, spread: 0.35, up: 2, s: 0.1, life: 0.6 }); });
  S.emit(dur, 16, () => mist(S, C.at(C.dist * rand(0.2, 1), rand(-1, 1), 0.4), 1.4, { s: 1.3, sp: 4, a: 0.35 }));
  parts.push(K.screen(S, 'streak', dur, { pal: FOAM, dir: C.dir, op: 0.5, inner: 0.5 }));
  crown(S, C.home, ra + 2.5, 1.6, { pal, life: 0.7 });
  K.shock(S, C.home, 8, { pal: FOAM, face: 'ground' });
  glowAt(S, C.at(C.dist / 2), 10, { pal, ground: true, life: dur + 0.4, glow: 0.9 });
  await C.tw(travel, (k) => { g = r * (0.45 + 0.2 * k); K.placeA(C, -0.6 - 0.6 * k, 0, lift); }, ease.out);

  // ---- impact ----
  const p = C.target();
  hoops.forEach((h) => h.kill());
  const hit = K.smash(C, p, FOAM, { wet: 1, pal2: G ? K.PAL.gold : pal });
  if (!hit) {
    splash(S, C.missed ? end.clone().setY(0.5) : p, 1.2, { pal, dir: C.dir });
    await K.sustain(C, 0.5, pal, { shake: 0.3 });
    for (const f of jets) f.t = Math.max(f.t, dur);
    g = 0; drop(); flowing = false; for (const f of parts) if (f.kill) f.kill(); else f.dead = true; dome.t = Math.max(dome.t, dome.life - 0.5);
    return K.finish(C, 0.5, { tint: 0xc0dcff, tintK: 0.4 });
  }
  dome.C.x = 0.5;
  splash(S, p, 2.4 * M, { pal, dir: C.dir });
  K.shockWall(S, C.dh, 10 * M, 2.2 * M, { pal, life: 0.7 });
  puddle(S, C.at(C.dist * 0.6), 4, 5); puddle(S, C.dh, 6 * M, 5.5);
  const back = C.dir.clone().negate();
  const hold1 = dur - travel, cutAt = 0.5;
  const n = Math.floor(hold1 / 0.18);
  for (let i = 0; i < n; i++) later(C, 0.1 + i * 0.18, () => {
    crown(S, end, r * 2.1, r * 1.8, { pal, dir: back.clone().add(rdir(0.35)).normalize(), life: 0.4, glow: 0.6 });
    tendrils(S, p, lod(3, 2), 4.5 * M, { pal, r: 0.32, dir: C.dir, spread: 1.1, up: 0.6, life: 0.5 });
    drops(S, p, 22, 16, { dir: C.dir, spread: 1, up: 6, s: 0.12, life: 1.2 });
    if (i % 2) wave(S, p, blastR * 0.8, { pal: FOAM, life: 0.4, w: 0.05 });
    if (i % 3 === 2) { K.jolt(C, p, pal, 0.8); mist(S, p, 3, { s: 1.8, r: 2, sp: 6, a: 0.35 }); }
  });
  await K.sustain(C, cutAt, pal, { shake: 0.6, slide: 0.3 });
  // reverse angle from behind the target, looking up the torrent
  cine(C, { on: 'both', dur: hold1 - cutAt, pad: 0.6, pts: room, from: { ang: -0.6, pitch: 0.22, fov: 50, zoom: 1.1, roll: 0.1 }, to: { ang: -0.3, pitch: 0.12, fov: 48, zoom: 1.05, roll: 0.05 } });
  K.jolt(C, p, pal, 1.2);
  await K.sustain(C, hold1 - cutAt, pal, { shake: 0.65, slide: 0.3, push: 1.3, now: true });

  // ---- eruption ----
  drop();
  const H = Math.min(C.roof, 12 * M);
  cine(C, { on: 'D', crowd: true, dur: tail + 0.3, pad: 2, top: H * 0.45, pts: [C.dh.clone().addScaledVector(C.dir, 5), C.dh.clone().addScaledVector(C.dir, -6)], from: { ang: 0.9, pitch: 0.02, fov: 54, zoom: 1.1, roll: -0.08 }, to: { ang: 1.2, pitch: 0.1, fov: 54, zoom: 0.95, roll: 0 } });
  sound('sig-hydro-burst'); K.hitStop(0.08);
  S.post({ flash: 0.25, col: 0xcff0ff, shock: 1, ab: 0.9, blur: 0.7, wet: 1, at: p }); S.shake(1.6); K.punch(C, 10); dome.C.x = 0.5;
  geyser(C, C.dh, 1.5 * C.kd * M, H, 1.25, pal);
  vortex(S, C.dh, rd + 1.6, H * 0.9, 1.1, { n: lod(3, 2), w: 0.35, pal: FOAM, r1: rd + 4, turns: 1, glow: 1, spin: 10 });
  K.nova(S, p, 3.5 * C.kd * M, { pal: FOAM, life: 0.32, n: 16 });
  K.shock(S, C.dh, 14 * M, { pal: FOAM, face: 'ground', life: 0.8 });
  K.shockWall(S, C.dh, 12 * M, 2.4 * M, { pal, life: 0.8 });
  K.screen(S, 'focus', 0.5, { pal: FOAM, at: p, op: 0.7 });
  glintLine(S, p, 12, { pal: FOAM, life: 0.4, h: 0.1 });
  drops(S, p, 90, 18, { up: 9, s: 0.12, life: 1.8, jit: 1.5 });
  mist(S, C.dh.clone().setY(1), 8, { s: 2.2, r: 3, sp: 8, l: 1.4, a: 0.4 });
  S.after(0.2, () => { const q = V(C.dh.x, H * 0.8, C.dh.z); crown(S, q, 4.5 * M, 3 * M, { pal, life: 0.8, dir: V(0, -1, 0) }); tendrils(S, q, lod(6, 3), 4.5 * M, { pal, r: 0.4, life: 0.8, up: 0.5 }); });
  if (G) for (let i = 0; i < 4; i++) { const an = Math.PI * (0.6 + i * 0.27); S.after(0.06 * i, () => geyser(C, C.dh.clone().add(V(Math.cos(an) * 5, 0, Math.sin(an) * 5)), 0.6, H * 0.55, 1, pal)); }
  // rain falls out of the burst
  S.emit(1.2, 70, () => S.P.add(SH.drop, V(C.dh.x + rand(-7, 2), rand(7, 11), C.dh.z + rand(-6, 6)), V(0, -14, 0), { c: 0x9fdcff, s: 0.04, life: 1, g: 10, str: 0.04, I: 0.6, floor: 2 }));
  glints(S, p.clone().setY(3), 30, 6, { pal: FOAM, over: 1.2, s: 0.45 });
  await K.finish(C, tail, { toss: G ? 3.2 : 2.4, tint: 0xc0dcff, tintK: 0.4 });
}
