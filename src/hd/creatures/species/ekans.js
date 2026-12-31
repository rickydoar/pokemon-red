// Ekans: a coiled rattlesnake that sways, hisses and strikes.
import * as THREE from 'three';
import { ratCreature, mix, norm, g2, f5, surf, keys, curve, chainSkin, gape, eyeGLSL, full, clip, fastClip, Spring, poser, euler, basis, burst, Motion, clamp, lerp, smooth, damp } from '../families/rattata.js';

// The body is bound straight behind the head and posed entirely at runtime.
const NB = 50, LEN = 3.9, SEG = LEN / NB;
const J0 = [0, 0.8, -0.02]; // where the body leaves the head in bind space
const bodyR = keys([[0, 0.112], [0.08, 0.112], [0.2, 0.12], [0.45, 0.124], [0.7, 0.114], [0.88, 0.085], [1, 0.055]]);
const FLAT = 0.9;
const bindAt = (s) => [0, J0[1], J0[2] - s];

const G = gape({ hinge: [0, 0.775, 0.07], pitch: 0.05, open: 0.55, len: 0.29 });
const F = {};
const names = Array.from({ length: NB }, (_, i) => 'sp' + i);

const def = {
  id: 'ekans', size: 0.9, bounds: [[-0.6, 0, -0.6], [0.6, 1.1, 0.6]], height: 1.0, radius: 0.45, center: 0.45,
  res: 0.0045, tris: 8000, blend: 0.04, skinSoft: 0.02, aoReach: 0.1,
  base: { c: 0xa874cc, c2: 0x9a68c2, lo: 0, hi: 1 },
  colors: { gold: { c: 0xf6d23a, c2: 0xe8b82c, lo: 0, hi: 1 }, rattle: { c: 0xf8d84a, spec: 0.15 } },
  shiny: { base: { c: 0x4cb878, c2: 0x34986a }, gold: { c: 0xffb070, c2: 0xf08a50 }, rattle: 0xff8a5a },
  shinyEyes: { color: 0xff7a3a, color2: 0xffc070, color3: 0xc04020 },
  line: 0x34183e, ao: 0xb098c8, glow: 0xd890ff,
  mouthBone: 'skull', glslHead: G.glsl,
  build(S) {
    for (let i = 0; i < NB; i++) S.bone(names[i], 'root', bindAt(i * SEG));
    S.bone('skull', 'root', J0);
    S.bone('maw', 'skull', G.hinge);
    S.bone('tongue', 'maw', G.L(0.12, -0.01));
    S.bone('rattle', 'root', bindAt(LEN));
    S.on('skull');
    // cranium flowing into the neck
    S.limb([0, 0.8, -0.22], [0, 0.8, -0.05], 0.112, 0.112, { flat: 0.9 });
    S.limb([0, 0.8, -0.14], [0, 0.83, 0.12], 0.112, 0.165, { flat: 0.9, k: 0.08 });
    S.ball([0, 0.845, 0.13], [0.172, 0.145, 0.19], { k: 0.1 });
    S.limb([0, 0.85, 0.17], [0, 0.815, 0.31], 0.155, 0.105, { k: 0.08, flat: 0.78 });
    S.both(() => {
      S.ball([0.06, 0.8, 0.1], [0.105, 0.1, 0.14], { k: 0.1 }); // jaw hinge bulge
      S.ball([0.095, 0.885, 0.18], [0.07, 0.055, 0.1], { k: 0.07 }); // brow
    });
    // lower jaw
    S.limb(G.L(-0.02, -0.02), G.L(0.21, -0.03), 0.115, 0.092, { flat: 0.68, k: 0.08 });
    S.limb([0, 0.795, -0.12], G.L(0.12, -0.03), 0.105, 0.1, { flat: 0.8, k: 0.1 }); // throat
    G.wedge(S, { from: 0.09, k: 0.02, half: 0.4 });
    S.carve(() => S.ball(G.C(0.11, 0), [0.1, 0.055, 0.09], { rot: [G.md.a, 0, 0] }), 0.02);
    S.carve(() => S.ball(G.L(0.15, 0.008), [0.08, 0.025, 0.1], { rot: [G.lo.a, 0, 0] }), 0.012);

    F.eye = surf(S, [0, 0.86, 0.14], [0.85, 0.25, 0.6]);
    F.nose = surf(S, [0, 0.815, 0.27], [0, 0.1, 1]).p;

    S.eyes({ at: [0, -9, 0], n: [0, 0, 1], depth: 0.01, color: 0xffd82a, color2: 0xfff07a, color3: 0xe8a81a });
    S.mouth({ at: G.C(0.28), none: true, inside: 0x8a2448, tongue: 0xf08a98 });
    def.glsl = glsl();
    def.glslFace = faceGLSL();
  },
  edit(v) {
    const s = J0[2] - v.p[2];
    const w = G.weight(v.p, { reach: 0.14, behind: 0.12 }) * (1 - smooth(-0.1, 0.0, s));
    const b = smooth(-0.08, 0.12, s);
    // conform the back of the skull onto the body tube so the join is seamless
    const c = smooth(0.0, 0.14, s);
    if (c > 0) {
      const x = v.p[0], y = (v.p[1] - J0[1]) / FLAT, l = Math.hypot(x, y) || 1e-4, rr = bodyR(Math.max(0, s) / LEN) * (1 - 0.1 * smooth(0.17, 0.22, s));
      v.p[0] = lerp(x, (x / l) * rr, c); v.p[1] = J0[1] + lerp(y, (y / l) * rr, c) * FLAT;
      const n = norm(mix(v.n, norm([x / l, y / l / FLAT, 0]), c)); v.n[0] = n[0]; v.n[1] = n[1]; v.n[2] = n[2];
      v.ao = lerp(v.ao, 1, c);
    }
    const sk = [['skull', (1 - w) * (1 - b)], ['maw', w * (1 - b)]];
    if (b > 0) for (const [n, k] of chainSkin(names, Math.max(0, s) / SEG)) sk.push([n, k * b]);
    v.skin = sk;
    v.y[0] = 1 - smooth(0.13, 0.17, s);
  },
  mesh(M) {
    const pts = []; const s0 = 0.06, S_ = (t) => s0 + t * (LEN - s0);
    for (let i = 0; i <= 20; i++) pts.push(bindAt(S_(i / 20)));
    M.tube(pts, (t) => bodyR(Math.max(0, S_(t)) / LEN) * lerp(0.9, 1.0, smooth(0.06, 0.14, S_(t))), {
      id: 1, seg: 250, nu: 22, up: [0, 1, 0], flat: FLAT, cap1: 3,
      skin: (t) => { const s = S_(t), b = smooth(-0.08, 0.12, s); return [['skull', 1 - b], ...chainSkin(names, Math.max(0, s) / SEG).map(([n, k]) => [n, k * b])]; },
    });
    // rattle: five beads
    let s = LEN + 0.01;
    const beads = [0.058, 0.055, 0.049, 0.041, 0.032];
    beads.forEach((r, i) => {
      const c = bindAt(s + r * 0.8);
      M.ball(c, [r, r * 0.95, r * 1.08], { id: 2, skin: 'rattle', nu: 16, seg: 12 });
      s += r * 1.8;
    });
    // tongue
    const t0 = G.L(0.1, -0.008), t1 = G.L(0.2, 0.0);
    M.ball(G.L(0.15, -0.006), [0.068, 0.022, 0.1], { id: 3, skin: 'maw', rot: [G.lo.a, 0, 0], line: 0 });
    M.tube([t0, t1, G.L(0.36, 0.01)], (t) => lerp(0.016, 0.012, t), { id: 4, skin: 'tongue', seg: 8, nu: 6, flat: 0.6, line: 0.5 });
    for (const sg of [1, -1]) M.tube([G.L(0.35, 0.01), G.L(0.4, 0.012, sg * 0.018), G.L(0.45, 0.005, sg * 0.042)], (t) => lerp(0.011, 0.004, t), { id: 4, skin: 'tongue', seg: 5, nu: 6, line: 0.5 });
  },
};

function glsl() {
  const e = F.eye.p;
  return /* glsl */`
  vec3 skin = uPal[0], gold = uPal[1];
  float id = floor(vX.w+.5);
  gSpec = uMat[0].x;
  if (id < .5) {
    col = skin;
    vec2 gu = gU(p), gl = gL(p), gc = gC(p);
    float lw = mix(.1, .068, smoothstep(.06,.26,gc.x));
    float cav = max(max(gu.y-.006, -gl.y-.03), max((length(vec2(q.x/lw, max(gc.x-.19,0.)/.075))-1.)*.07, .01-gc.x));
    float ck = cFill(cav);
    col = mix(col, uMouth*mix(.55,1.25,smoothstep(.02,.25,gc.x)), ck); gIn = ck; gSpec *= 1.-ck;
    // brow line sweeping from the eye down the snout
    float bl = ${f5(e[1] + 0.005)} - .28*max(p.z-${f5(e[2])},0.);
    float fade = 1.-smoothstep(${f5(e[2] + 0.04)}, ${f5(F.nose[2] - 0.02)}, p.z);
    float bd = abs(p.y-bl)-.004*fade;
    if (p.z > ${f5(e[2])} && q.x > .03) col = mix(col, skin*.5, cFill(bd)*.7*fade);
  } else if (id < 1.5) {
    float s = ${f5(J0[2])}-p.z;
    float up = (p.y-${f5(J0[1])})/max(length(vec2(p.x,(p.y-${f5(J0[1])})/${f5(FLAT)})),1e-4);
    float band = abs(s-.27)-.06;
    float belly = max((up+.4+.5*(1.-smoothstep(.95,1.4,s)))*.1, .95-s);
    float g = cFill(min(band, belly));
    col = mix(skin, gold, g);
    float ring = abs(fract(s/.24)-.5)*.24;
    float rk = cFill(ring-.004)*smoothstep(.6,.7,s)*(1.-smoothstep(3.4,3.7,s));
    col = mix(col, col*vec3(.72,.66,.78), rk*.65);
  } else if (id < 2.5) { col = uPal[2]; gSpec = uMat[2].x; }
  else if (id < 3.5) { col = uTongue; gIn = .8; gSpec = 0.; }
  else { col = vec3(.75,.08,.15); gIn = .5; gSpec = 0.; }`;
}

function faceGLSL() {
  const { eye, nose } = F;
  return /* glsl */`
  {
    vec2 np = vec2(q.x, p.y) - ${g2(0.03, nose[1] + 0.005)};
    if (p.z > ${f5(nose[2] - 0.06)}) col = mix(col, uLine*.6, cFill(cEll(cRot(.6)*np, vec2(.006,.011))));
  }
  ${eyeGLSL({ at: eye.p, n: norm(mix(eye.n, [0.5, 0.2, 1], 0.25)), w: 0.054, h: 0.05, tilt: -0.1, depth: 0.07, blush: false, angryK: 0.45,
    shape: 'rSmax(cEll(e, er), dot(e, vec2(-.3,.954)) - er.y*.95, .015)', ir: [0.066, 0.062], io: [0, 0], pr: [0.16, 0.85], slit: true, py: 0, gx: 0.4, gy: 0.4, glint: 0.9, line: 1.1 })}`;
}

// ---------- body shapes ----------
const NN = 9, NR = NB - NN;
const R = (i) => bodyR(i / NB);
const floorAt = (i) => R(i) * 0.96;
const NECK_LEN = NN * SEG;

/** Fit NR equal segments along a curve through pts. */
function fit(pts) {
  const dense = curve(pts).getSpacedPoints(1200), out = [dense[0].clone()];
  let k = 0; const last = dense[dense.length - 1].clone().sub(dense[dense.length - 8]).normalize();
  for (let j = 0; j < NR; j++) {
    const a = out[j];
    while (k < dense.length - 1 && dense[k].distanceTo(a) < SEG) k++;
    const d = dense[k].distanceTo(a) < SEG * 0.9 ? last.clone() : dense[k].clone().sub(a);
    out.push(a.clone().add(d.setLength(SEG)));
  }
  return out;
}
function headings(P) {
  const H = P.slice(1).map((p, j) => { const d = p.clone().sub(P[j]).normalize(); return { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(clamp(d.y, -1, 1)) }; });
  for (let j = 1; j < H.length; j++) { const d = H[j].yaw - H[j - 1].yaw; H[j].yaw = H[j - 1].yaw + Math.atan2(Math.sin(d), Math.cos(d)); }
  return H;
}

// Coiled: from the base of the neck the body winds down through two loops and the tail rises at the back.
const TURNS = 1.74, A0 = Math.PI * (1.1 + 2 * (1.8 - TURNS));
function coilShape({ spread = 1, lift = 1, tail = 1, turns = TURNS } = {}) {
  const pts = [], n = 100;
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = A0 + u * turns * Math.PI * 2;
    const rad = (lerp(0.1, 0.21, smooth(0, 0.3, u)) + 0.09 * smooth(0.28, 0.62, u)) * spread;
    const rise = Math.max(0, 1 - u / 0.24);
    const y = 0.11 + (lerp(0.19, 0, smooth(0.32, 0.62, u)) + 0.13 * rise * rise) * lift;
    pts.push([Math.sin(a) * rad, y, Math.cos(a) * rad]);
  }
  const e = pts[n], a = A0 + turns * Math.PI * 2, tx = Math.cos(a), tz = -Math.sin(a), ox = Math.sin(a), oz = Math.cos(a);
  const T = (f, o, y, f2) => pts.push([e[0] + tx * lerp(f2, f, tail) + ox * o, lerp(0.08, y, tail), e[2] + tz * lerp(f2, f, tail) + oz * o]);
  T(0.1, 0.06, 0.1, 0.14); T(0.18, 0.11, 0.15, 0.3); T(0.22, 0.14, 0.27, 0.45); T(0.23, 0.14, 0.42, 0.6); T(0.21, 0.12, 1.5, 1.6);
  return fit(pts);
}
const COIL = coilShape(), COIL_H = headings(COIL);
const LOOSE = coilShape({ spread: 1.12, lift: 0.8, turns: TURNS * 0.92 }), LOOSE_H = headings(LOOSE);
const TIGHT = coilShape({ spread: 0.93, lift: 1.05, turns: TURNS * 1.05 }), TIGHT_H = headings(TIGHT);
// Limp: the coil sags outward and the tail drops to the ground.
const LIMP = coilShape({ spread: 1.12, lift: 0.55, tail: 0, turns: TURNS * 0.95 }), LIMP_H = headings(LIMP);
for (const p of LIMP) p.z += 0.12;
for (const H of [LOOSE_H, TIGHT_H, LIMP_H]) { const off = Math.round((COIL_H[0].yaw - H[0].yaw) / (Math.PI * 2)) * Math.PI * 2; for (const h of H) h.yaw += off; }

// ---------- animation ----------
// hx, hy, hz move the head; lean pushes it forward. aux tightens (+) or loosens (-) the coil.
// beat rattles the tail. flap flicks the tongue. aux2 adds a travelling ripple through the coil.
const wind = { z: -0.05, hz: -0.16, hy: 0.04, lean: -0.2, hp: 0.1, angry: 1, mouth: 0.4, aux: 1, beat: 1, tLift: 0.5 };
const strike = { z: 0.15, hz: 0.42, hy: -0.12, lean: 0.3, hp: -0.15, angry: 1, mouth: 1.3, aux: -1, tLift: -0.3 };
const bite = { ...strike, hz: 0.38, mouth: -0.6, hp: 0.1 };
const inhale = { hz: -0.12, hy: 0.08, hp: -0.3, angry: 0.8, mouth: 0.2, glow: 0.5, aux: 0.8, beat: 0.6 };
const exhale = { hz: 0.2, hy: -0.04, hp: -0.15, angry: 1, mouth: 1.3, glow: 0.6, shake: 0.5, beat: 1, aux: -0.4 };
const hitP = { z: -0.06, hz: -0.16, hy: -0.06, hp: -0.35, hr: 0.3, hx: 0.06, hurt: 1, mouth: 0.8, sq: 0.1, tLift: -0.5 };
const cheer = { y: 0.1, hy: 0.1, hp: -0.3, happy: 1, mouth: 1, wag: 2, beat: 1, tLift: 0.6, aux: -0.5, sq: -0.1 };
const land = { hy: -0.08, sq: 0.15, happy: 1, mouth: 0.6, wag: 2, beat: 1, aux: 0.5 };
const ko = { down: 1, blink: 1, mouth: -0.4 };
const brace = { hy: -0.2, hz: -0.1, hp: 0.2, aux: 1, angry: 1, blink: 0.3, mouth: -0.8, tLift: -0.8, sq: 0.1 };
const focus = { hy: -0.1, hz: -0.08, aux: 1, angry: 1, mouth: 0.5, glow: 0.8, shake: 0.7, beat: 1, tLift: 0.6, aux2: 1 };
const hiss = { hy: 0.1, hz: 0.05, hp: -0.15, mouth: 1.3, angry: 1, beat: 1, tLift: 0.8, flap: 1, aux: -0.3 };
const leer = (s) => ({ hx: 0.16 * s, hz: 0.12, hy: -0.05, hyaw: -0.4 * s, hr: -0.25 * s, angry: 1, blink: 0.25, mouth: 0.6, flap: 1, beat: 1, tLift: 0.6 });

// ---------- poser ----------
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const BIND_INV = basis(new THREE.Quaternion(), new THREE.Vector3(0, 0, -1), UP).invert();

function setup(r) {
  r.P = Array.from({ length: NB + 1 }, () => new THREE.Vector3());
  r.mo = new Motion();
  r.sx = new Spring(110, 14); r.sz = new Spring(140, 15); r.sy = new Spring(110, 14);
  r.ph = 0; r.sway = Math.random() * 6; r.glide = 0; r.rat = 0; r.rip = 0;
  r.hq = new THREE.Quaternion(); r.H = new THREE.Vector3(); r.base = new THREE.Vector3();
  r.b1 = new THREE.Vector3(); r.b2 = new THREE.Vector3(); r.back = new THREE.Vector3(); r.inDir = new THREE.Vector3();
  r.bez = Array.from({ length: 33 }, () => new THREE.Vector3()); r.acc = new Float32Array(33);
}

function bez(r, a, b, c, d) {
  let L = 0;
  for (let i = 0; i <= 32; i++) {
    const t = i / 32, u = 1 - t;
    r.bez[i].set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
    if (i) L += r.bez[i].distanceTo(r.bez[i - 1]);
    r.acc[i] = L;
  }
  return L;
}

function pose(r, ctx, o) {
  const B = r.B, t = ctx.t, dt = ctx.dt, P = r.P, dn = clamp(o.down, 0, 1), live = 1 - dn;
  r.mo.update(ctx);
  r.glide = damp(r.glide, ctx.mv * (ctx.clip ? 0.3 : 1), 6, dt);
  const gl = r.glide * live;
  r.ph += dt * (5 + clamp(r.mo.speed, 0, 8) * 0.8);
  r.rip += dt * (1.5 + 6 * Math.max(gl, clamp(o.aux2, 0, 1)));
  r.sway += dt * (1.5 + ctx.bat * 1.3 + o.wag * 3);
  r.rat += dt * 55;

  // ---- rear body ----
  const tight = clamp(o.aux - gl * 0.6, -1, 1), S2 = tight > 0 ? TIGHT : LOOSE, H2 = tight > 0 ? TIGHT_H : LOOSE_H, k2 = Math.abs(tight);
  const base = r.base.lerpVectors(COIL[0], S2[0], k2).lerp(LIMP[0], dn);
  P[NN].copy(base);
  const rattle = Math.max(o.beat, ctx.bat * burst(t, 3.5, 0.8) * 0.7) * live;
  const ripple = (0.012 + 0.05 * gl + 0.04 * o.aux2) * live;
  for (let j = 0; j < NR; j++) {
    const u = (j + 0.5) / NR, i = NN + j;
    let yaw = lerp(lerp(COIL_H[j].yaw, H2[j].yaw, k2), LIMP_H[j].yaw, dn);
    let pitch = lerp(lerp(COIL_H[j].pitch, H2[j].pitch, k2), LIMP_H[j].pitch, dn);
    const tailK = smooth(0.82, 0.92, u) * live;
    const wave = Math.sin(j * 0.55 - r.rip);
    yaw += wave * ripple * (1 - tailK) + Math.sin(r.ph * 0.5) * 0.25 * gl;
    pitch += Math.cos(j * 0.55 - r.rip) * ripple * 0.6 * (1 - tailK);
    pitch = clamp(pitch + o.tLift * 0.3 * tailK - gl * 0.35 * tailK, -1.4, 1.45);
    yaw += (Math.sin(r.sway * 1.3 - j * 0.5) * (0.12 + 0.2 * o.wag) + o.tCurl * 0.6 + Math.sin(r.rat - j) * 0.1 * rattle) * tailK;
    _d.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const a = P[i], c = P[i + 1], f = floorAt(i + 1);
    c.copy(a).addScaledVector(_d, SEG);
    if (c.y < f) {
      const dy = clamp(Math.max(c.y, f) - a.y, -SEG * 0.95, SEG * 0.95), hz = Math.hypot(c.x - a.x, c.z - a.z) || 1e-4, k = Math.sqrt(SEG * SEG - dy * dy) / hz;
      c.set(a.x + (c.x - a.x) * k, a.y + dy, a.z + (c.z - a.z) * k);
    }
  }

  // ---- head target ----
  const sw = (Math.sin(r.sway) * (0.045 + 0.05 * o.wag + 0.03 * ctx.bat) + Math.sin(r.ph * 0.5) * 0.06 * gl) * live;
  const tx = o.hx - o.side * 0.3 + sw, ty = o.hy - o.lean * 0.1 - gl * 0.08, tz = o.hz + o.lean * 0.3 + gl * 0.12;
  if (!r.init) { r.sx.x = tx; r.sy.x = ty; r.sz.x = tz; r.init = true; }
  const hx = r.sx.step(tx, dt), hy = r.sy.step(ty, dt), hz = r.sz.step(tz, dt);
  const H = r.H.set(hx, 0.82 + hy + Math.sin(t * 2.2) * 0.012, 0.04 + hz);
  if (dn > 0) { _w.set(-0.1, 0.21, 0.62); H.lerp(_w, smooth(0, 1, dn)); H.y += Math.sin(dn * Math.PI) * 0.08; }
  _d.subVectors(H, base); const dist = _d.length(), lim = clamp(dist, NECK_LEN * 0.62, NECK_LEN * 0.94);
  if (lim !== dist) H.copy(base).addScaledVector(_d, lim / dist);
  H.y = Math.max(H.y, 0.2);

  const yawH = (clamp(o.hyaw, -1, 1) * 0.8 + o.twist * 0.6 - sw * 2.5 + hx * 0.8) * live - dn * 0.5;
  euler(r.hq, (o.hp + 0.1 + o.lean * 0.15) * live, yawH, o.hr * live + dn * 0.7);

  // ---- neck: an S-bend whose slack is taken up by pushing the middle backward ----
  const back = r.back.set(0, -0.2, -1).normalize().applyQuaternion(r.hq);
  const inDir = r.inDir.subVectors(P[NN], P[NN + 2]).normalize();
  inDir.y = Math.max(inDir.y, lerp(0.7, 0.6, dn)); inDir.normalize();
  const chord = H.distanceTo(base);
  _c.set(0, 0, -1).applyAxisAngle(UP, yawH * 0.5).lerp(UP, dn * 0.8).normalize();
  let slack = 0.12;
  const build = () => {
    r.b1.copy(H).addScaledVector(back, 0.1 + slack * 0.5).addScaledVector(_c, slack * 0.6);
    r.b2.copy(base).addScaledVector(inDir, Math.min(0.28, chord * 0.4) + slack * 0.3).addScaledVector(_c, slack * 0.8);
    r.b1.y = Math.max(r.b1.y, 0.12); r.b2.y = Math.max(r.b2.y, 0.12);
    return bez(r, H, r.b1, r.b2, base);
  };
  let lo = 0, hi = 0.6;
  for (let it = 0; it < 9; it++) { slack = (lo + hi) / 2; if (build() < NECK_LEN) lo = slack; else hi = slack; }
  const L = build();
  P[0].copy(H);
  for (let i = 1, m = 0; i < NN; i++) {
    const want = (L * i) / NN;
    while (m < 31 && r.acc[m + 1] < want) m++;
    P[i].lerpVectors(r.bez[m], r.bez[m + 1], clamp((want - r.acc[m]) / Math.max(r.acc[m + 1] - r.acc[m], 1e-6), 0, 1));
  }

  // round off the bend where the neck meets the coil
  for (let it = 0; it < 3; it++) for (let i = NN - 3; i <= NN + 4; i++) {
    _w.addVectors(P[i - 1], P[i + 1]).multiplyScalar(0.5); P[i].lerp(_w, 0.5);
    P[i].y = Math.max(P[i].y, floorAt(i));
  }

  // ---- frames ----
  _n.set(0, 1, 0).applyQuaternion(r.hq);
  for (let i = 0; i < NB; i++) {
    _d.subVectors(P[i + 1], P[i]).normalize();
    _n.addScaledVector(_d, -_n.dot(_d));
    if (_n.lengthSq() < 1e-6) _n.set(1, 0, 0);
    _n.normalize();
    if (i >= 3) {
      const horiz = 1 - smooth(0.5, 0.9, Math.abs(_d.y));
      _w.set(-P[i].x, 0, -P[i].z); const rl = _w.length(); if (rl > 1e-3) _w.divideScalar(rl);
      _s.copy(UP).addScaledVector(_w, 0.5);
      _s.lerp(_w.negate(), 1 - horiz);
      _s.addScaledVector(_d, -_s.dot(_d));
      if (_s.lengthSq() > 1e-4) {
        _s.normalize();
        _n.lerp(_s, i < NN ? smooth(2, NN + 2, i) * 0.4 * horiz : lerp(0.3, 0.6, smooth(NN, NN + 6, i))); _n.addScaledVector(_d, -_n.dot(_d)).normalize();
      }
    }
    const b = B[names[i]];
    b.position.copy(P[i]);
    basis(b.quaternion, _d, _n).multiply(BIND_INV);
    b.scale.set(1, 1, P[i].distanceTo(P[i + 1]) / SEG);
  }
  const rb = B.rattle; rb.position.copy(P[NB]); rb.quaternion.copy(B[names[NB - 1]].quaternion);
  if (rattle > 0.01) rb.rotateY(Math.sin(r.rat) * 0.18 * rattle);

  B.skull.position.copy(H); B.skull.quaternion.copy(r.hq);
  const open = clamp(1.0 + o.mouth * 0.55 + Math.sin(t * 2.2) * 0.04 * live, 0.04, 1.45);
  euler(B.maw.quaternion, G.rot(open), 0, 0);
  const flick = clamp(Math.max(o.flap, burst(t, 3.4, 0.7) * (ctx.clip ? 0 : 1)), 0, 1) * live;
  B.tongue.scale.setScalar(Math.max(0.01, flick));
  euler(B.tongue.quaternion, Math.sin(t * 38) * 0.12 * flick - 0.2, 0, 0);
}

def.anim = {
  plan: 'serpent', fall: 'custom', squash: 0.5, energy: 0.6,
  battle: full({ hz: -0.03, hy: 0.02, hp: 0.05, angry: 0.5, mouth: 0.15, wag: 0.5, tLift: 0.3 }),
  windup: full(wind), strike: full({ ...strike, mouth: 1.1 }),
  clips: {
    intro: clip(1.3, [[0, { hy: -0.25, hz: -0.1, hp: 0.3, aux: 1, blink: 1, mouth: -1, sq: 0.2, tLift: -1 }], [0.15, { hy: -0.22, hz: -0.1, hp: 0.2, aux: 1, angry: 0.6, mouth: -0.8, tLift: -0.5 }],
      [0.4, { ...hiss, shake: 0.5 }, 'back'], [0.6, { ...hiss, hx: 0.06, shake: 0.3 }], [0.8, { ...hiss, hx: -0.05 }], [1, {}]]),
    attack: clip(0.75, [[0, {}], [0.32, wind, 'out'], [0.45, strike, 'snap'], [0.56, bite, 'snap'], [0.7, { ...bite, hz: 0.3 }], [1, {}]]),
    shoot: clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.16, shake: 0.3 }], [1, {}]]),
    charge: clip(1.1, [[0, {}], [0.25, { ...focus, glow: 0.4, shake: 0.4 }, 'out'], [0.8, { ...focus, glow: 1, shake: 1 }], [1, {}]]),
    hit: clip(0.6, [[0, { ...hitP, sq: 0.16 }], [0.2, hitP, 'out'], [0.55, { hz: 0.03, hp: 0.1, angry: 0.8, blink: 0.4 }], [1, {}]], { scaled: true }),
    faint: clip(1.1, [[0, hitP], [0.25, { ...hitP, hurt: 0.6, blink: 0.5, hx: -0.08 }, 'out'], [0.45, { down: 0.3, blink: 0.8, hp: 0.3 }], [0.78, ko, 'in'], [0.88, { ...ko, y: 0.02, sq: 0.08 }, 'out'], [1, ko]], { hold: true }),
    guard: clip(0.9, [[0, {}], [0.2, { ...brace, glow: 0.3 }, 'out'], [0.75, brace], [1, {}]]),
    happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hx: 0.1, hr: -0.2 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hx: -0.1, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]),
    taunt: clip(1.2, [[0, {}], [0.2, leer(1), 'out'], [0.45, leer(-1)], [0.7, leer(1)], [0.85, { ...leer(0), mouth: 1 }], [1, {}]]),
  },
  fast: {
    attack: clip(0.6, [[0, wind], [0.3, strike, 'out'], [0.45, bite, 'snap'], [0.68, { ...bite, hz: 0.3 }], [1, {}]]),
    shoot: fastClip(0.8, inhale, exhale, { ...exhale, hz: 0.16, shake: 0.3 }, 0.15, 0.7),
  },
  fidgets: [
    // taste the air, looking around
    clip(3.0, [[0, {}], [0.2, { hyaw: 0.7, hx: 0.08, hy: 0.05, flap: 1, mouth: -0.3 }], [0.45, { hyaw: 0.7, hx: 0.08, hy: 0.05, flap: 0.2, mouth: -0.3 }], [0.65, { hyaw: -0.7, hx: -0.08, flap: 1, mouth: -0.3 }], [0.85, { hyaw: -0.6, hx: -0.06, flap: 0.8, mouth: -0.3 }], [1, {}]]),
    // unhinged yawn
    clip(2.6, [[0, {}], [0.3, { hy: 0.08, hz: -0.06, hp: -0.35, mouth: 1.3, blink: 1 }], [0.6, { hy: 0.08, hz: -0.06, hp: -0.35, hr: 0.15, mouth: 1.3, blink: 1 }], [0.8, { mouth: -1, blink: 0.5 }], [1, {}]]),
    // rattle and resettle the coils
    clip(2.4, [[0, {}], [0.2, { beat: 1, tLift: 0.8, hyaw: 0.9, hx: 0.05, aux2: 1, aux: -0.6 }], [0.6, { beat: 1, tLift: 0.8, hyaw: 0.8, aux2: 1, aux: 0.6 }], [0.8, { aux: 0.2, tLift: 0.3 }], [1, {}]]),
    // doze off, then start awake
    clip(3.6, [[0, {}], [0.3, { hy: -0.12, hz: 0.02, hp: 0.3, blink: 1, mouth: -1, tLift: -0.8, aux: 0.5 }], [0.75, { hy: -0.16, hz: 0.04, hp: 0.45, hr: 0.15, blink: 1, mouth: -1, tLift: -0.8, aux: 0.5 }], [0.82, { hy: 0.06, hp: -0.1, wide: 1, mouth: 0.2, beat: 1, tLift: 0.5 }, 'snap'], [1, {}]]),
  ],
  pose: poser(setup, pose),
};
export default ratCreature(def);
