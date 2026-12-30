// Arbok: a towering cobra whose flared hood wears a glaring false face.
import * as THREE from 'three';
import { ratCreature, mix, norm, g2, f5, surf, curve, chainSkin, gape, eyeGLSL, clip, fastClip, Spring, poser, euler, basis, burst, Motion, clamp, lerp, smooth, damp } from '../families/rattata.js';
import { stance, profile, polyGLSL, strokeGLSL, arc, STROKE_GLSL } from '../families/arbok.js';

// Like Ekans, the body is bound straight behind the head and posed entirely at runtime.
const NB = 46, LEN = 4.4, SEG = LEN / NB, NN = 14, NR = NB - NN;
const J0 = [0, 0.8, -0.02];
const bodyR = profile([[0, 0.1], [0.5, 0.11], [1.05, 0.145], [1.6, 0.165], [2.6, 0.16], [3.4, 0.13], [4.0, 0.085], [4.4, 0.03]]);
const FLAT = 0.9;
const bindAt = (s) => [0, J0[1], J0[2] - s];

// hood half width along the neck
const H0 = 0.03, H1 = 1.04;
const hoodW = profile([[H0, 0.1], [0.09, 0.24], [0.18, 0.37], [0.3, 0.44], [0.46, 0.455], [0.6, 0.43], [0.74, 0.35], [0.88, 0.24], [H1, 0.145]]);
const widthAt = (s) => (s > H0 && s < H1 ? Math.max(bodyR(s), hoodW(s)) : bodyR(s));
const flareAt = (s) => clamp((widthAt(s) - bodyR(s)) / 0.3, 0, 1);
const NH = Math.ceil(H1 / SEG) + 1; // segments carrying a hood bone

/** Cross-section offset [x, y] at distance s and angle a (y+ is the back). */
function section(s, a) {
  const r = bodyR(s), W = widthAt(s), k = flareAt(s), c0 = Math.cos(a), sn = Math.sin(a);
  // pull vertices toward the middle of the hood so the spine stays round
  const c = Math.sign(c0) * lerp(Math.abs(c0), Math.abs(c0) ** 1.5, k);
  const x = W * c;
  const core = Math.exp(-((x / (r * 1.5)) ** 2));
  const flatY = r * FLAT * sn;
  const e = Math.sign(sn) * Math.abs(sn) ** 0.75;
  const th = sn > 0 ? lerp(0.05, r * 1.0, core) : lerp(0.045, r * 0.65, core);
  const cup = -0.09 * k * (x / 0.45) ** 2;
  return [x, lerp(flatY, e * th, smooth(0, 0.5, k)) + cup];
}

const G = gape({ hinge: [0, 0.775, 0.06], pitch: 0.06, open: 0.6, len: 0.27 });
const F = {};
const names = Array.from({ length: NB }, (_, i) => 'sp' + i);
const hoods = Array.from({ length: NH }, (_, i) => 'hd' + i);

function skinAt(s, x = 0) {
  const b = smooth(-0.08, 0.12, s), ch = chainSkin(names, Math.max(0, s) / SEG);
  const hw = smooth(0.07, 0.3, Math.abs(x)) * (s < H1 + 0.05 ? 1 : 0);
  if (hw > 0.01 && b > 0.99) {
    const out = [];
    for (const [n, k] of ch) { const h = hoods[names.indexOf(n)]; if (h) out.push([n, k * (1 - hw)], [h, k * hw]); else out.push([n, k]); }
    return out;
  }
  return [['skull', 1 - b], ...ch.map(([n, k]) => [n, k * b])];
}

// ---------- hood markings, in (x across, y up) ----------
const HY = 0.52, HK = 1.22; // center of the marking along the neck, and its scale
const rotP = (pts, cx, cy, a, k = 1) => pts.map(([x, y]) => [cx + (x * Math.cos(a) - y * Math.sin(a)) * k, cy + (x * Math.sin(a) + y * Math.cos(a)) * k]);
// teardrop pointing along +x
const drop = (L, R, n) => {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pts.push(c > 0 ? [c * L, s * R * Math.sqrt(1 - c)] : [c * R, s * R]);
  }
  return pts;
};
const EYE_C = [0.16, -0.01], EYE_A = 0.78;
const eyeOuter = rotP(drop(0.16, 0.084, 20), ...EYE_C, EYE_A);
const eyeMid = rotP(drop(0.132, 0.062, 18), EYE_C[0] + 0.004, EYE_C[1] + 0.002, EYE_A);
const eyeIn = rotP([[0.1, 0.004], [0.06, 0.022], [0.02, 0.03], [-0.012, 0.026], [-0.026, 0.012], [-0.014, 0.0], [-0.028, -0.012], [-0.014, -0.026], [0.02, -0.028], [0.06, -0.016]], EYE_C[0] + 0.006, EYE_C[1] + 0.006, EYE_A, 1.08);
// false mouth: a wide black grin with a peak in the middle and a point below
const grin = [[-0.01, -0.1], [0.06, -0.13], [0.13, -0.142], [0.2, -0.13], [0.26, -0.095], [0.258, -0.14], [0.225, -0.185], [0.17, -0.212], [0.11, -0.222], [0.06, -0.23], [0.025, -0.25], [-0.01, -0.28]];
// round off the outline, keeping the tips sharp
const round = (pts) => pts.flatMap((a, i) => { const b = pts[(i + 1) % pts.length]; return [0.25, 0.75].map((t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); });
const grinR = round(grin.map(([x, y]) => [x < 0 ? -0.03 : x, y]));

const MARK_GLSL = STROKE_GLSL + polyGLSL('aEye0', eyeOuter) + polyGLSL('aEye1', eyeMid) + polyGLSL('aEye2', eyeIn) + polyGLSL('aGrin', grinR) + /* glsl */`
float aCrest(vec2 m){
  float d = ${strokeGLSL('m', [[0, 0.06, 0.004], [0, 0.1, 0.022], [0, 0.17, 0.016], [0, 0.3, 0.012]])};
  d = min(d, ${strokeGLSL('m', arc([0.005, 0.085], [0.07, 0.17], [0.17, 0.2], 0.018, 0.003, 5))});
  d = min(d, ${strokeGLSL('m', arc([0.0, 0.11], [0.03, 0.18], [0.075, 0.235], 0.014, 0.003, 4))});
  return d;
}`;

const def = {
  id: 'arbok', size: 1.15, bounds: [[-0.7, 0, -0.7], [0.7, 1.6, 0.7]], height: 1.56, radius: 0.55, center: 0.75,
  res: 0.0045, tris: 6000, blend: 0.04, skinSoft: 0.02, aoReach: 0.1,
  base: { c: 0xa474c8, c2: 0x9664be, lo: 0, hi: 1 },
  colors: { ink: 0x2a2234, red: 0xe8506a, gold: 0xf8d83a, fang: 0xfff8ec },
  shiny: { base: { c: 0xe8c040, c2: 0xd8a830 }, ink: 0x3a3230, red: 0x5a78d8, gold: 0xd8b060 },
  line: 0x34183e, ao: 0xb098c8, glow: 0xd890ff,
  mouthBone: 'skull', glslHead: G.glsl + '\n' + MARK_GLSL,
  build(S) {
    for (let i = 0; i < NB; i++) S.bone(names[i], 'root', bindAt(i * SEG));
    for (let i = 0; i < NH; i++) S.bone(hoods[i], names[i], bindAt(i * SEG));
    S.bone('skull', 'root', J0);
    S.bone('maw', 'skull', G.hinge);
    S.bone('tongue', 'maw', G.L(0.12, -0.01));
    S.on('skull');
    // broad, flat cranium flowing into the neck
    S.limb([0, 0.8, -0.2], [0, 0.8, -0.05], 0.1, 0.1, { flat: 0.9 });
    S.limb([0, 0.8, -0.12], [0, 0.825, 0.1], 0.1, 0.15, { flat: 0.85, k: 0.08 });
    S.ball([0, 0.835, 0.12], [0.155, 0.11, 0.18], { k: 0.1 });
    S.limb([0, 0.84, 0.16], [0, 0.805, 0.3], 0.135, 0.085, { k: 0.08, flat: 0.72 });
    S.both(() => {
      S.ball([0.07, 0.8, 0.08], [0.1, 0.09, 0.13], { k: 0.1 }); // jaw hinge bulge
      S.limb([0.06, 0.865, 0.25], [0.12, 0.895, 0.13], 0.035, 0.05, { k: 0.06 }); // brow ridge
    });
    S.limb(G.L(-0.02, -0.02), G.L(0.21, -0.028), 0.11, 0.082, { flat: 0.62, k: 0.08 });
    S.limb([0, 0.795, -0.12], G.L(0.1, -0.03), 0.095, 0.09, { flat: 0.8, k: 0.1 });
    G.wedge(S, { from: 0.08, k: 0.02, half: 0.4 });
    S.carve(() => S.ball(G.C(0.11, 0), [0.095, 0.055, 0.09], { rot: [G.md.a, 0, 0] }), 0.02);
    S.carve(() => S.ball(G.L(0.15, 0.008), [0.075, 0.022, 0.1], { rot: [G.lo.a, 0, 0] }), 0.012);

    F.eye = surf(S, [0, 0.845, 0.14], [0.85, 0.12, 0.62]);
    F.nose = surf(S, [0, 0.805, 0.26], [0, 0.15, 1]).p;
    // lip edges for the teeth
    const lipU = (d) => surf(S, G.U(d, 0.02), [1, 0, 0]).p[0], lipL = (d) => surf(S, G.L(d, -0.02), [1, 0, 0]).p[0];
    F.teethU = [0.13, 0.165, 0.2].map((d) => [d, lipU(d)]);
    F.teethL = [0.12, 0.155, 0.19, 0.225].map((d) => [d, lipL(d)]);
    F.fang = lipU(0.235);

    S.eyes({ at: [0, -9, 0], n: [0, 0, 1], depth: 0.01, color: 0x2a2030, color2: 0x4a3a50, color3: 0x140e18 });
    S.mouth({ at: G.C(0.28), none: true, inside: 0x8a2448, tongue: 0xf08a98 });
    def.glsl = glsl();
    def.glslFace = faceGLSL();
  },
  edit(v) {
    const s = J0[2] - v.p[2];
    const w = G.weight(v.p, { reach: 0.14, behind: 0.12 }) * (1 - smooth(-0.1, 0.0, s));
    const b = smooth(-0.08, 0.12, s);
    const c = smooth(0.0, 0.12, s);
    if (c > 0) {
      const x = v.p[0], y = (v.p[1] - J0[1]) / FLAT, l = Math.hypot(x, y) || 1e-4, rr = bodyR(Math.max(0, s)) * (1 - 0.12 * smooth(0.13, 0.2, s));
      v.p[0] = lerp(x, (x / l) * rr, c); v.p[1] = J0[1] + lerp(y, (y / l) * rr, c) * FLAT;
      const n = norm(mix(v.n, norm([x / l, y / l / FLAT, 0]), c)); v.n[0] = n[0]; v.n[1] = n[1]; v.n[2] = n[2];
      v.ao = lerp(v.ao, 1, c);
    }
    const sk = [['skull', (1 - w) * (1 - b)], ['maw', w * (1 - b)]];
    if (b > 0) for (const [n, k] of chainSkin(names, Math.max(0, s) / SEG)) sk.push([n, k * b]);
    v.skin = sk;
    v.y[0] = 1 - smooth(0.1, 0.15, s);
  },
  mesh(M) {
    // body and hood as one continuous surface, denser through the hood
    const rows = [];
    for (let s = 0.05; s < H1 + 0.1; s += 0.04) rows.push(s);
    for (let s = rows[rows.length - 1] + 0.048; s < LEN; s += 0.048) rows.push(s);
    rows.push(LEN, LEN + 0.03);
    const NU = 32;
    M.grid(NU, rows.length - 1, (u, v) => {
      const j = Math.round(v * (rows.length - 1)), s = rows[j], a = u * Math.PI * 2;
      let [x, y] = section(Math.min(s, LEN), a);
      const k = lerp(0.9, 1, smooth(0.05, 0.13, s)) * (j === rows.length - 1 ? 0 : 1);
      x *= k; y *= k;
      return { p: [x, J0[1] + y, J0[2] - s], x: [s, Math.cos(a), Math.sin(a)], skin: skinAt(s, x) };
    }, { base: { id: 1 }, flip: true });

    // teeth
    const tooth = (at, dir, L, r, bone) => {
      const tip = [at[0] + dir[0] * L, at[1] + dir[1] * L, at[2] + dir[2] * L];
      const mid = [lerp(at[0], tip[0], 0.5), lerp(at[1], tip[1], 0.5), lerp(at[2], tip[2], 0.5) + L * 0.08];
      M.tube([at, mid, tip], (t) => lerp(r, 0.002, t), { id: 2, skin: bone, seg: 4, nu: 6, cap1: 1, line: 0.4 });
    };
    const dn = G.up.U.map((c) => -c), up = G.lo.U;
    for (const sg of [1, -1]) {
      tooth(G.U(0.235, 0.015, sg * (F.fang - 0.022)), dn, 0.085, 0.016, 'skull');
      for (const [d, w] of F.teethU) tooth(G.U(d, 0.012, sg * (w - 0.02)), dn, 0.036, 0.011, 'skull');
      for (const [d, w] of F.teethL) tooth(G.L(d, -0.012, sg * (w - 0.02)), up, 0.034, 0.011, 'maw');
    }
    // tongue
    M.ball(G.L(0.15, -0.006), [0.062, 0.02, 0.095], { id: 3, skin: 'maw', rot: [G.lo.a, 0, 0], line: 0 });
    M.tube([G.L(0.1, -0.008), G.L(0.22, 0.004), G.L(0.34, 0.01), G.L(0.42, -0.01)], (t) => lerp(0.016, 0.011, t), { id: 4, skin: 'tongue', seg: 10, nu: 6, flat: 0.6, line: 0.5 });
    for (const sg of [1, -1]) M.tube([G.L(0.41, -0.008), G.L(0.46, -0.02, sg * 0.02), G.L(0.51, -0.04, sg * 0.045)], (t) => lerp(0.01, 0.003, t), { id: 4, skin: 'tongue', seg: 5, nu: 6, line: 0.5 });
  },
};

function glsl() {
  const e = F.eye.p;
  return /* glsl */`
  vec3 skin = uPal[0];
  float id = floor(vX.w+.5);
  gSpec = uMat[0].x;
  if (id < .5) {
    col = skin;
    vec2 gu = gU(p), gl = gL(p), gc = gC(p);
    float lw = mix(.098, .064, smoothstep(.06,.26,gc.x));
    float cav = max(max(gu.y-.006, -gl.y-.03), max((length(vec2(q.x/lw, max(gc.x-.19,0.)/.075))-1.)*.07, .01-gc.x));
    float ck = cFill(cav);
    col = mix(col, uMouth*mix(.55,1.25,smoothstep(.02,.25,gc.x)), ck); gIn = ck; gSpec *= 1.-ck;
    float bl = ${f5(e[1] - 0.005)} - .25*max(p.z-${f5(e[2])},0.);
    float fade = 1.-smoothstep(${f5(e[2] + 0.04)}, ${f5(F.nose[2] - 0.02)}, p.z);
    float bd = abs(p.y-bl)-.004*fade;
    if (p.z > ${f5(e[2])} && q.x > .03) col = mix(col, skin*.5, cFill(bd)*.7*fade);
  } else if (id < 1.5) {
    float s = ${f5(J0[2])}-p.z;
    col = skin;
    // segment rings, closer together toward the tail
    float rs = s < 2.5 ? (s - 1.12) / .26 : (2.5 - 1.12) / .26 + (s - 2.5) / .26 + (s - 2.5) * (s - 2.5) * 1.2;
    float per = s < 2.5 ? .26 : 1. / (1. / .26 + 2.4 * (s - 2.5));
    float ring = abs(fract(rs+.5)-.5)*per;
    float rk = cFill(ring-.0045)*smoothstep(1.05,1.1,s)*(1.-smoothstep(4.1,4.3,s));
    col = mix(col, col*vec3(.7,.64,.76), rk*.7);
    if (s < ${f5(H1)} && vX.z < 0.) {
      vec2 m = vec2(q.x, ${f5(HY)} - s) / ${f5(HK)};
      float front = smoothstep(-.05, -.35, vX.z);
      vec3 ink = uPal[1];
      float d0 = min(min(aEye0(m), aGrin(m) - .004), aCrest(m));
      vec3 mc = mix(col, ink, cFill(d0));
      mc = mix(mc, uPal[2], cFill(aEye1(m)));
      mc = mix(mc, uPal[3], cFill(aEye2(m) - .003));
      mc = mix(mc, uPal[2], cFill(cEll(cRot(-.3) * (m - vec2(.016, .125)), vec2(.005, .012))));
      col = mix(col, mc, front);
      gGlow = uFace.z * .5 * cFill(aEye2(m)) * front;
    }
  } else if (id < 2.5) { col = uPal[4]; gSpec = .1; gIn = .3; }
  else if (id < 3.5) { col = uTongue; gIn = .8; gSpec = 0.; }
  else { col = vec3(.75,.08,.15); gIn = .5; gSpec = 0.; }`;
}

function faceGLSL() {
  const { eye, nose } = F;
  return /* glsl */`
  {
    vec2 np = vec2(q.x, p.y) - ${g2(0.028, nose[1] + 0.005)};
    if (p.z > ${f5(nose[2] - 0.06)}) col = mix(col, uLine*.6, cFill(cEll(cRot(.6)*np, vec2(.005,.01))));
  }
  ${eyeGLSL({ at: eye.p, n: norm(mix(eye.n, [0.5, 0.2, 1], 0.3)), w: 0.064, h: 0.04, tilt: -0.35, depth: 0.07, blush: false, angryK: 0.35,
    shape: 'rSmax(cTri(e, vec2(-er.x, -er.y*.45), vec2(er.x*.95, -er.y*.75), vec2(er.x*.9, er.y*1.05)) - er.y*.15, cEll(e - vec2(er.x*.1, 0.), er*vec2(1.3,1.3)), .01)',
    ir: [0.017, 0.028], io: [-0.2, -0.1], pr: [0.6, 0.8], py: 0, gx: 0.3, gy: 0.3, glint: 0.5, line: 1.3 })}`;
}

// ---------- body shapes ----------
const R = (i) => bodyR(i * SEG);
const floorAt = (i) => R(i) * 0.92;
const NECK_LEN = NN * SEG;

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

// One broad loop on the ground, starting under the neck and ending with the tail curled up at the side.
const TURNS = 1.2, A0 = 0.0;
function coilShape({ spread = 1, lift = 1, tail = 1, turns = TURNS } = {}) {
  const pts = [], n = 90;
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = A0 + u * turns * Math.PI * 2;
    const rad = lerp(0.16, 0.3, smooth(0, 0.3, u)) * spread + 0.16 * smooth(0.6, 1, u);
    const rise = Math.max(0, 1 - u / 0.18);
    const y = 0.145 + 0.22 * rise * rise * lift;
    pts.push([Math.sin(a) * rad, y, Math.cos(a) * rad - 0.1]);
  }
  const e = pts[n], a = A0 + turns * Math.PI * 2, tx = Math.cos(a), tz = -Math.sin(a), ox = Math.sin(a), oz = Math.cos(a);
  const T = (fw, o, y, f2) => pts.push([e[0] + tx * lerp(f2, fw, tail) + ox * o, lerp(0.07, y, tail), e[2] + tz * lerp(f2, fw, tail) + oz * o]);
  T(0.15, 0.05, 0.12, 0.15); T(0.28, 0.08, 0.18, 0.3); T(0.36, 0.08, 0.33, 0.45); T(0.35, 0.06, 0.5, 0.6); T(0.27, 0.04, 0.62, 0.75); T(0.2, 0.03, 1.6, 1.8);
  return fit(pts);
}
const COIL = coilShape(), COIL_H = headings(COIL);
const LOOSE = coilShape({ spread: 1.1, lift: 0.85, turns: TURNS * 0.93 }), LOOSE_H = headings(LOOSE);
const TIGHT = coilShape({ spread: 0.93, lift: 1.05, turns: TURNS * 1.06 }), TIGHT_H = headings(TIGHT);
const LIMP = coilShape({ spread: 1.1, lift: 0.5, tail: 0, turns: TURNS * 0.95 }), LIMP_H = headings(LIMP);
for (const p of LIMP) p.z += 0.1;
for (const H of [LOOSE_H, TIGHT_H, LIMP_H]) { const off = Math.round((COIL_H[0].yaw - H[0].yaw) / (Math.PI * 2)) * Math.PI * 2; for (const h of H) h.yaw += off; }

// ---------- animation ----------
// hx, hy, hz move the head; lean pushes it forward. aux tightens (+) or loosens (-) the coil.
// fold narrows the hood, puff flares it. flap flicks the tongue. aux2 ripples the coil.
const wind = { z: -0.08, hz: -0.28, hy: 0.04, lean: -0.2, hp: 0.1, angry: 1, mouth: 0.4, aux: 1, puff: 1, tLift: 0.5 };
const strike = { z: 0.3, hz: 0.7, hy: -0.3, lean: 0.2, hp: -0.25, angry: 1, mouth: 1.3, aux: -1, tLift: -0.3, puff: 0.5 };
const bite = { ...strike, hz: 0.66, mouth: -0.8, hp: -0.05 };
const inhale = { hz: -0.16, hy: 0.08, hp: -0.3, angry: 0.8, mouth: 0.2, glow: 0.5, aux: 0.8, puff: 1 };
const exhale = { hz: 0.4, hy: -0.1, hp: -0.15, angry: 1, mouth: 1.3, glow: 0.6, shake: 0.5, aux: -0.4, puff: 1 };
const hitP = { z: -0.06, hz: -0.2, hy: -0.08, hp: -0.35, hr: 0.3, hx: 0.08, hurt: 1, mouth: 0.8, sq: 0.1, tLift: -0.5, fold: 0.6 };
const cheer = { y: 0.1, hy: 0.1, hp: -0.3, happy: 1, mouth: 1, wag: 2, tLift: 0.6, aux: -0.5, sq: -0.1, puff: 1 };
const land = { hy: -0.1, sq: 0.15, happy: 1, mouth: 0.6, wag: 2, aux: 0.5 };
const ko = { down: 1, blink: 1, mouth: -1.2, fold: 0.4 };
const brace = { hy: -0.18, hz: -0.12, hp: 0.25, aux: 1, angry: 1, blink: 0.3, mouth: -1, tLift: -0.8, sq: 0.1, puff: 1 };
const focus = { hy: -0.12, hz: -0.1, aux: 1, angry: 1, mouth: 0.5, glow: 0.8, shake: 0.7, tLift: 0.6, aux2: 1, puff: 1 };
const hiss = { hy: 0.1, hz: 0.06, hp: -0.12, mouth: 1.3, angry: 1, tLift: 0.8, flap: 1, aux: -0.3, puff: 1.2 };
const leer = (s) => ({ hx: 0.2 * s, hz: 0.14, hy: -0.06, hyaw: -0.4 * s, hr: -0.25 * s, angry: 1, blink: 0.25, mouth: 0.6, flap: 1, tLift: 0.6, puff: 1 });

// ---------- poser ----------
const _w = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const BIND_INV = basis(new THREE.Quaternion(), new THREE.Vector3(0, 0, -1), UP).invert();
const HEAD_AT = [0, 1.46, 0.14];
const NK = 6, NS = 48;

function setup(r) {
  r.P = Array.from({ length: NB + 1 }, () => new THREE.Vector3());
  r.mo = new Motion();
  r.sx = new Spring(100, 14); r.sz = new Spring(130, 15); r.sy = new Spring(100, 14); r.sh = new Spring(120, 12);
  r.ph = 0; r.sway = Math.random() * 6; r.glide = 0; r.rip = 0;
  r.hq = new THREE.Quaternion(); r.nq = new THREE.Quaternion(); r.H = new THREE.Vector3(); r.base = new THREE.Vector3();
  r.back = new THREE.Vector3(); r.inDir = new THREE.Vector3(); r.up = new THREE.Vector3();
  r.K = Array.from({ length: NK }, () => new THREE.Vector3());
  r.S = Array.from({ length: NS + 1 }, () => new THREE.Vector3()); r.acc = new Float32Array(NS + 1);
}

// uniform Catmull-Rom through r.K, sampled into r.S
function spline(r) {
  const K = r.K; let L = 0;
  for (let i = 0; i <= NS; i++) {
    const g = (i / NS) * (NK - 1), k = Math.min(NK - 2, Math.floor(g)), t = g - k;
    const a = K[Math.max(0, k - 1)], b = K[k], c = K[k + 1], d = K[Math.min(NK - 1, k + 2)];
    const t2 = t * t, t3 = t2 * t, o = r.S[i];
    o.set(0, 0, 0).addScaledVector(a, -0.5 * t3 + t2 - 0.5 * t).addScaledVector(b, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(c, -1.5 * t3 + 2 * t2 + 0.5 * t).addScaledVector(d, 0.5 * t3 - 0.5 * t2);
    if (i) L += o.distanceTo(r.S[i - 1]);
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
  r.sway += dt * (1.3 + ctx.bat * 1.1 + o.wag * 3);

  // ---- rear body ----
  const tight = clamp(o.aux - gl * 0.6, -1, 1), S2 = tight > 0 ? TIGHT : LOOSE, H2 = tight > 0 ? TIGHT_H : LOOSE_H, k2 = Math.abs(tight);
  const base = r.base.lerpVectors(COIL[0], S2[0], k2).lerp(LIMP[0], dn);
  P[NN].copy(base);
  const ripple = (0.012 + 0.05 * gl + 0.04 * o.aux2) * live;
  for (let j = 0; j < NR; j++) {
    const u = (j + 0.5) / NR, i = NN + j;
    let yaw = lerp(lerp(COIL_H[j].yaw, H2[j].yaw, k2), LIMP_H[j].yaw, dn);
    let pitch = lerp(lerp(COIL_H[j].pitch, H2[j].pitch, k2), LIMP_H[j].pitch, dn);
    const tailK = smooth(0.75, 0.88, u) * live;
    yaw += Math.sin(j * 0.6 - r.rip) * ripple * (1 - tailK) + Math.sin(r.ph * 0.5) * 0.25 * gl;
    pitch += Math.cos(j * 0.6 - r.rip) * ripple * 0.6 * (1 - tailK);
    pitch = clamp(pitch + o.tLift * 0.25 * tailK - gl * 0.3 * tailK, -1.4, 1.45);
    yaw += (Math.sin(r.sway * 1.3 - j * 0.5) * (0.1 + 0.18 * o.wag) + o.tCurl * 0.5) * tailK;
    _d.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const a = P[i], c = P[i + 1], fl = floorAt(i + 1);
    c.copy(a).addScaledVector(_d, SEG);
    if (c.y < fl) {
      const dy = clamp(Math.max(c.y, fl) - a.y, -SEG * 0.95, SEG * 0.95), hz = Math.hypot(c.x - a.x, c.z - a.z) || 1e-4, k = Math.sqrt(SEG * SEG - dy * dy) / hz;
      c.set(a.x + (c.x - a.x) * k, a.y + dy, a.z + (c.z - a.z) * k);
    }
  }

  // ---- head target ----
  const sw = (Math.sin(r.sway) * (0.05 + 0.06 * o.wag + 0.035 * ctx.bat) + Math.sin(r.ph * 0.5) * 0.07 * gl) * live;
  const tx = o.hx - o.side * 0.3 + sw, ty = o.hy - o.lean * 0.1 - gl * 0.1, tz = o.hz + o.lean * 0.35 + gl * 0.15;
  if (!r.init) { r.sx.x = tx; r.sy.x = ty; r.sz.x = tz; r.init = true; }
  const hx = r.sx.step(tx, dt), hy = r.sy.step(ty, dt), hz = r.sz.step(tz, dt);
  const H = r.H.set(HEAD_AT[0] + hx, HEAD_AT[1] + hy + Math.sin(t * 2.2) * 0.012, HEAD_AT[2] + hz);
  if (dn > 0) { _w.set(-0.5, 0.22, 1.05); H.lerp(_w, smooth(0, 1, dn)); H.y += Math.sin(dn * Math.PI) * 0.1; }
  _d.subVectors(H, base); const dist = _d.length(), reach = 1 + 0.22 * smooth(0.15, 0.7, hz) * live, lim = clamp(dist, NECK_LEN * 0.74, NECK_LEN * 0.94 * reach); // a lunge stretches the neck a little
  if (lim !== dist) H.copy(base).addScaledVector(_d, lim / dist);
  H.y = Math.max(H.y, 0.22);

  const yawH = (clamp(o.hyaw, -1, 1) * 0.7 + o.twist * 0.6 - sw * 2.2 + hx * 0.7) * live - dn * 0.5;
  euler(r.hq, (o.hp + 0.18 + o.lean * 0.15) * live + dn * 0.05, yawH, o.hr * live + dn * 0.15);
  euler(r.nq, 0, yawH * 0.6, 0);

  // ---- neck: an arch behind the head, a tall straight hood, and a forward bow below it ----
  const back = r.back.set(0, -0.3, -1).normalize().applyQuaternion(r.hq);
  const inDir = r.inDir.subVectors(P[NN], P[NN + 2]).normalize().lerp(UP, 0.75 * live).normalize();
  const up = r.up.subVectors(H, base); const chord = up.length(); up.divideScalar(chord);
  _c.set(0, 0, -1).applyQuaternion(r.nq); // behind the hood
  _f.set(1, 0, 0).applyQuaternion(r.nq);
  _c.lerp(_f, dn).addScaledVector(up, -_c.dot(up)).normalize();
  if (dn > 0) { back.lerp(_w.copy(up).negate(), dn).normalize(); inDir.lerp(up, dn).normalize(); }
  let slack = 0.1;
  // when lunging the whole hood tips forward as one piece
  const lunge = smooth(0.1, 0.6, hz) * live, K = r.K, bow = 0.15 * live * (1 - lunge);
  back.lerp(_w.copy(up).negate(), lunge * 0.6).normalize();
  inDir.lerp(up, lunge * 0.7).normalize();
  const build = () => {
    K[0].copy(H);
    K[1].copy(H).addScaledVector(back, 0.13).addScaledVector(up, -0.07).addScaledVector(_c, slack * 0.3);
    K[2].lerpVectors(H, base, 0.3).addScaledVector(_c, bow * 1.15 + slack * 0.8);
    K[3].lerpVectors(H, base, 0.6).addScaledVector(_c, bow * 0.85 + slack * 0.7);
    K[4].copy(base).addScaledVector(inDir, Math.min(0.24, chord * 0.22)).addScaledVector(_c, -slack * 0.4);
    K[5].copy(base);
    for (let i = 1; i < 5; i++) K[i].y = Math.max(K[i].y, 0.14);
    return spline(r);
  };
  let lo = 0, hi = 0.7;
  for (let it = 0; it < 10; it++) { slack = (lo + hi) / 2; if (build() < NECK_LEN) lo = slack; else hi = slack; }
  const L = build();
  P[0].copy(H);
  for (let i = 1, m = 0; i < NN; i++) {
    const want = (L * i) / NN;
    while (m < NS - 1 && r.acc[m + 1] < want) m++;
    P[i].lerpVectors(r.S[m], r.S[m + 1], clamp((want - r.acc[m]) / Math.max(r.acc[m + 1] - r.acc[m], 1e-6), 0, 1));
  }
  for (let it = 0; it < 3; it++) for (let i = NN - 3; i <= NN + 4; i++) {
    _w.addVectors(P[i - 1], P[i + 1]).multiplyScalar(0.5); P[i].lerp(_w, 0.5);
    P[i].y = Math.max(P[i].y, floorAt(i));
  }

  // ---- frames ----
  const spread = r.sh.step(clamp(o.puff, 0, 1.3) * 0.12 - clamp(o.fold, 0, 1) * 0.4 + Math.sin(t * 2.2) * 0.015 * live, dt);
  _n.set(0, 1, 0).applyQuaternion(r.hq);
  for (let i = 0; i < NB; i++) {
    _d.subVectors(P[i + 1], P[i]).normalize();
    _n.addScaledVector(_d, -_n.dot(_d));
    if (_n.lengthSq() < 1e-6) _n.set(1, 0, 0);
    _n.normalize();
    if (i >= 1 && i < NN) {
      // keep the hood facing forward: its width stays along the body's lateral axis
      _s.set(1, 0, 0).applyQuaternion(r.nq);
      _s.crossVectors(_s, _d); // lateral x dir = dorsal
      if (dn > 0) _s.normalize().lerp(UP, dn);
      if (_s.lengthSq() > 1e-3) { _s.normalize(); _n.lerp(_s, smooth(0, 3, i) * 0.8); _n.addScaledVector(_d, -_n.dot(_d)).normalize(); }
    } else if (i >= NN) {
      const horiz = 1 - smooth(0.5, 0.9, Math.abs(_d.y));
      _w.set(-P[i].x, 0, -P[i].z - 0.1); const rl = _w.length(); if (rl > 1e-3) _w.divideScalar(rl);
      _s.copy(UP).addScaledVector(_w, 0.4);
      _s.lerp(_w.negate(), 1 - horiz);
      _s.addScaledVector(_d, -_s.dot(_d));
      if (_s.lengthSq() > 1e-4) { _s.normalize(); _n.lerp(_s, lerp(0.3, 0.6, smooth(NN, NN + 6, i))); _n.addScaledVector(_d, -_n.dot(_d)).normalize(); }
    }
    const b = B[names[i]];
    b.position.copy(P[i]);
    basis(b.quaternion, _d, _n).multiply(BIND_INV);
    b.scale.set(1, 1, P[i].distanceTo(P[i + 1]) / SEG);
    if (i < NH) B[hoods[i]].scale.x = 1 + spread;
  }

  B.skull.position.copy(H); B.skull.quaternion.copy(r.hq);
  const open = clamp(0.85 + o.mouth * 0.5 + Math.sin(t * 2.2) * 0.04 * live, 0.04, 1.4);
  euler(B.maw.quaternion, G.rot(open), 0, 0);
  const flick = clamp(Math.max(o.flap, burst(t, 3.2, 0.8) * (ctx.clip ? 0 : 1)), 0, 1) * live;
  B.tongue.scale.setScalar(Math.max(0.01, flick));
  euler(B.tongue.quaternion, Math.sin(t * 34) * 0.1 * flick - 0.25, 0, 0);
}

def.anim = {
  plan: 'serpent', fall: 'custom', squash: 0.5, energy: 0.6,
  battle: stance({ hz: -0.03, hy: 0.02, hp: 0.05, angry: 0.5, mouth: 0.15, wag: 0.5, tLift: 0.3, puff: 0.5 }),
  windup: stance(wind), strike: stance({ ...strike, mouth: 1.1 }),
  clips: {
    intro: clip(1.4, [[0, { hy: -0.3, hz: -0.1, hp: 0.3, aux: 1, blink: 1, mouth: -1.5, sq: 0.2, tLift: -1, fold: 1 }], [0.15, { hy: -0.26, hz: -0.1, hp: 0.2, aux: 1, angry: 0.6, mouth: -1, tLift: -0.5, fold: 1 }],
      [0.4, { ...hiss, shake: 0.5 }, 'back'], [0.6, { ...hiss, hx: 0.07, shake: 0.3 }], [0.8, { ...hiss, hx: -0.06 }], [1, {}]]),
    attack: clip(0.75, [[0, {}], [0.32, wind, 'out'], [0.45, strike, 'snap'], [0.56, bite, 'snap'], [0.7, { ...bite, hz: 0.55 }], [1, {}]]),
    shoot: clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.32, shake: 0.3 }], [1, {}]]),
    charge: clip(1.1, [[0, {}], [0.25, { ...focus, glow: 0.4, shake: 0.4 }, 'out'], [0.8, { ...focus, glow: 1, shake: 1 }], [1, {}]]),
    hit: clip(0.6, [[0, { ...hitP, sq: 0.16 }], [0.2, hitP, 'out'], [0.55, { hz: 0.03, hp: 0.1, angry: 0.8, blink: 0.4 }], [1, {}]], { scaled: true }),
    faint: clip(1.1, [[0, hitP], [0.25, { ...hitP, hurt: 0.6, blink: 0.5, hx: -0.1 }, 'out'], [0.45, { down: 0.3, blink: 0.8, hp: 0.3, fold: 0.5 }], [0.78, ko, 'in'], [0.88, { ...ko, y: 0.02, sq: 0.08 }, 'out'], [1, ko]], { hold: true }),
    guard: clip(0.9, [[0, {}], [0.2, { ...brace, glow: 0.3 }, 'out'], [0.75, brace], [1, {}]]),
    happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hx: 0.12, hr: -0.2 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hx: -0.12, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]),
    taunt: clip(1.2, [[0, {}], [0.2, leer(1), 'out'], [0.45, leer(-1)], [0.7, leer(1)], [0.85, { ...leer(0), mouth: 1 }], [1, {}]]),
  },
  fast: {
    attack: clip(0.6, [[0, wind], [0.3, strike, 'out'], [0.45, bite, 'snap'], [0.68, { ...bite, hz: 0.55 }], [1, {}]]),
    shoot: fastClip(0.8, inhale, exhale, { ...exhale, hz: 0.32, shake: 0.3 }, 0.15, 0.7),
  },
  fidgets: [
    // taste the air, looking around
    clip(3.0, [[0, {}], [0.2, { hyaw: 0.7, hx: 0.1, hy: 0.05, flap: 1, mouth: -0.4 }], [0.45, { hyaw: 0.7, hx: 0.1, hy: 0.05, flap: 0.2, mouth: -0.4 }], [0.65, { hyaw: -0.7, hx: -0.1, flap: 1, mouth: -0.4 }], [0.85, { hyaw: -0.6, hx: -0.08, flap: 0.8, mouth: -0.4 }], [1, {}]]),
    // unhinged yawn
    clip(2.6, [[0, {}], [0.3, { hy: 0.08, hz: -0.08, hp: -0.35, mouth: 1.3, blink: 1 }], [0.6, { hy: 0.08, hz: -0.08, hp: -0.35, hr: 0.15, mouth: 1.3, blink: 1 }], [0.8, { mouth: -1.5, blink: 0.5 }], [1, {}]]),
    // flash the hood
    clip(2.4, [[0, {}], [0.2, { fold: 0.8, hy: -0.08, hz: -0.05, mouth: -1 }], [0.35, { ...hiss, glow: 0.4 }, 'back'], [0.7, { ...hiss, hx: 0.08, flap: 0.5 }], [1, {}]]),
    // doze off, then start awake
    clip(3.6, [[0, {}], [0.3, { hy: -0.15, hz: 0.02, hp: 0.3, blink: 1, mouth: -1.5, tLift: -0.8, aux: 0.5, fold: 0.6 }], [0.75, { hy: -0.2, hz: 0.04, hp: 0.45, hr: 0.15, blink: 1, mouth: -1.5, tLift: -0.8, aux: 0.5, fold: 0.7 }], [0.82, { hy: 0.06, hp: -0.1, wide: 1, mouth: 0.2, tLift: 0.5, puff: 1 }, 'snap'], [1, {}]]),
  ],
  pose: poser(setup, pose),
};
export default ratCreature(def);
