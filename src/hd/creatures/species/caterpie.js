import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { clamp, lerp, smooth } from '../../../core.js';
import { f, v3, add, norm, project, LIB, Spring, strikeClips, clipSet, ground, turnAbout, once, Geo, extendSkin, curve } from '../families/caterpie.js';

const H = [0, 0.73, 0.1];            // head center
const HR = [0.258, 0.222, 0.238];
const SN = [0, 0.645, 0.24];         // snout root
const SND = norm([0, -0.5, 1]);
const SNU = [0, SND[2], -SND[1]];
const SNL = 0.158;                    // distance from SN to the snout face
const EYE_D = norm([0.8, 0.17, 0.58]);
const EYE = [H[0] + EYE_D[0] * HR[0], H[1] + EYE_D[1] * HR[1], H[2] + EYE_D[2] * HR[2]];
const EYE_N = norm([EYE_D[0] / HR[0], EYE_D[1] / HR[1], EYE_D[2] / HR[2]]);
const ANT = [0, 0.81, 0.318];
const NECK = [0, 0.61, 0.05];

// Trunk: boundaries between segments in (y, z). Segment i spans s in [i, i+1].
const BND = [[0.61, 0.02], [0.405, 0.03], [0.255, 0.025], [0.16, -0.045], [0.125, -0.16], [0.132, -0.27], [0.178, -0.365], [0.27, -0.43]];
const NS = BND.length - 1, HIP = 3;
const spine = new THREE.CatmullRomCurve3(BND.map(([y, z]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
const RAD = curve([[0, 0.195], [0.6, 0.2], [1.5, 0.172], [2.5, 0.148], [3.5, 0.13], [4.5, 0.116], [5.5, 0.1], [6.5, 0.076], [7, 0.05]]);
const LEN = []; for (let i = 0; i < NS; i++) LEN.push(Math.hypot(BND[i + 1][0] - BND[i][0], BND[i + 1][1] - BND[i][1]));
const BN = (i) => (i === HIP ? 'hips' : 'seg' + i);

// Tabulate the spine frame.
const NT = 280, TAB = [];
for (let i = 0; i <= NT; i++) {
  const t = i / NT, c = spine.getPoint(t), d = spine.getTangent(clamp(t, 0.001, 0.999));
  TAB.push([c.y, c.z, d.y, d.z]);
}
function at(s) {
  const x = clamp(s / NS, 0, 1) * NT, i = Math.min(NT - 1, Math.floor(x)), t = x - i, A = TAB[i], B = TAB[i + 1];
  const ty = lerp(A[2], B[2], t), tz = lerp(A[3], B[3], t), l = Math.hypot(ty, tz);
  return { y: lerp(A[0], B[0], t), z: lerp(A[1], B[1], t), ty: ty / l, tz: tz / l, vy: tz / l, vz: -ty / l };
}
const pt = (s, v = 0, x = 0) => { const F = at(s); return [x, F.y + F.vy * v, F.z + F.vz * v]; };
const TIP = pt(NS);

// Angle from the ventral midline where the cream belly ends. Mirrored in the shader.
const bellyA = (s) => {
  const fr = s - Math.floor(s), bulge = Math.sin(Math.PI * fr);
  return lerp(1.2 - 0.24 * bulge, 1.12 - 0.1 * bulge, smooth(1.8, 2.5, s)) - 1.3 * smooth(6.0, 6.8, s);
};

function trunk(s, th) {
  const i = Math.min(NS - 1, Math.floor(s)), fr = s - i, r = RAD(s);
  const upper = 1 - smooth(1.7, 2.8, s);
  // Each segment swells between creases; the two upper ones are rounder.
  const sn1 = Math.max(0, Math.sin(Math.PI * fr));
  const sw = Math.pow(sn1, 0.6);
  const depth = lerp(0.085, 0.15, upper);
  const k = 1 - depth * (1 - sw);
  const cs = Math.cos(th), sn = Math.sin(th), a = Math.abs(th), A = bellyA(s);
  let cap = 1, ext = 0;
  if (s < 0.3) { const u = 1 - s / 0.3; cap = Math.sqrt(Math.max(0, 1 - u * u * 0.75)); ext = -u * 0.05; }
  if (s > NS - 0.5) { const u = (s - (NS - 0.5)) / 0.5; cap = Math.sqrt(Math.max(0.02, 1 - u * u * 0.96)); ext = u * 0.012; }
  const F = at(s), R = r * k * cap;
  // The shell stands proud of the belly, which swells forward on the upper segments.
  const lip = smooth(A - 0.14, A + 0.14, a);
  const belly = 1 - smooth(A * 0.35, A + 0.1, a);
  const pad = Math.pow(sn1, 0.9);
  const rr = R * (1 + upper * 0.07 * (lip - 1) + upper * belly * (0.08 * pad - 0.06));
  const front = cs > 0 ? lerp(0.92, 1.0, upper) : 1;
  const x = sn * rr * 1.08, v = cs * rr * front + upper * belly * (0.025 + 0.055 * pad) * cap;
  return [x, F.y + F.vy * v + F.ty * ext, F.z + F.vz * v + F.tz * ext];
}

function weights(s) {
  const c = clamp(s - 0.5, 0, NS - 1.0001), i = Math.floor(c), w = smooth(0.15, 0.85, c - i);
  return [[BN(i), 1 - w], [BN(i + 1), w]];
}
// Suction feet: [s, angle, radius].
const NUBS = [[0.74, 0.6, 0.05], [1.64, 0.6, 0.047]].map(([s, a, r]) => {
  const p = trunk(s, a), c = pt(s), n = norm([p[0] - c[0], 0, p[2] - c[2]]);
  return { s, r, n, c: add(p, n, -r * 0.2) };
});

function build(g) {
  const S = (v) => v * NS;
  g.grid(52, 112, (u, v) => trunk(S(v), (u * 2 - 1) * Math.PI), (u, v) => {
    const s = S(v), th = Math.abs(u * 2 - 1) * Math.PI, i = Math.min(NS - 1, Math.floor(s)), fr = s - i;
    const sw = Math.sin(Math.PI * fr), upper = 1 - smooth(1.7, 2.8, s);
    const ao = (0.72 + 0.28 * smooth(0, 0.5, sw)) * lerp(0.5, 1, smooth(0.15, 0.55, s)) * (1 - upper * 0.2 * Math.exp(-(((th - bellyA(s) + 0.08) / 0.12) ** 2)));
    return { w: weights(s), ao, uv: [th, s, 0, 1] };
  }, { wrap: true, cap0: true, cap1: true, flip: true });
  g.noLine = true;
  NUBS.forEach(({ c, r, n }, i) => {
    g.ball(c, [r, r, r * 1.1], (u, v, p) => ({ w: 'nub' + i + 'L', layer: 0, ao: 0.4 + 0.6 * smooth(-0.3, 0.7, ((p[0] - c[0]) * n[0] + (p[2] - c[2]) * n[2]) / r), uv: [((p[0] - c[0]) * n[0] + (p[2] - c[2]) * n[2]) / r, 0, 0, 2] }), { nu: 18, seg: 12, mirror: true, dir: n });
  });
  g.noLine = false;
  // Tail club.
  g.ball(add(TIP, [0, 0.012, -0.006]), [0.026, 0.026, 0.026], () => ({ w: 'club', layer: 3, uv: [0, 0, 0, 3] }), { nu: 12, seg: 8 });
  const CR = curve([[0, 0.012], [0.2, 0.017], [0.45, 0.034], [0.68, 0.05], [0.82, 0.05], [0.92, 0.039], [0.98, 0.02], [1, 0.002]]);
  g.tube([add(TIP, [0, 0.02, -0.008]), add(TIP, [0, 0.12, -0.025]), add(TIP, [0, 0.22, -0.035]), add(TIP, [0, 0.3, -0.035])], CR, () => ({ w: 'club', layer: 3, uv: [0, 0, 0, 3] }), { seg: 20, nu: 16, up: [0, 0, 1] });
}

// ---------- animation ----------
// Channels: lean (curl forward), hz (reach), hy (raise), tLift (tail up), tCurl, wag, ear (antenna), up (feet), aux (wiggle), aux2 (antenna flare), fold (curl up).
function pose(ctx) {
  const { B, o, t, dt, mv, bat, gait } = ctx;
  const st = ctx.st || (ctx.st = { a: new Spring(160, 7), b: new Spring(120, 7), c: new Spring(110, 8), d: new Spring(90, 8), py: 0, pz: 0, px: 0, ph: 0 });
  const dn = clamp(o.down, 0, 1), live = 1 - dn;
  st.ph += dt * (5 + o.wag * 6 + o.aux * 10);
  const ph = st.ph, br = Math.sin(t * 2.6) * live;
  const sh = o.shake * 0.005;
  const sq = clamp(o.sq, -0.2, 0.25) * 0.7;
  ctx.pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  const bounce = Math.max(0, Math.sin(t * 5.5)) * bat * (1 - mv) * live;
  turnAbout(ctx.pivot, [0, 0.3, -0.05], o.tilt, o.spin, o.roll + dn * 1.45, o.x + Math.sin(t * 71) * sh + dn * 0.2, Math.max(0, o.y), o.z);

  // Crawl: an arch travels from tail to head.
  const crawl = mv * live;
  const wave = (i) => Math.sin(gait + i * 1.1);
  const surge = Math.sin(gait - 1) * crawl;

  const hip = B.hips;
  hip.position.set(hip.userData.rest.x, hip.userData.rest.y + Math.max(0, wave(HIP)) * 0.04 * crawl, hip.userData.rest.z + o.hz * 0.5 + surge * 0.035);
  hip.rotation.set(wave(HIP + 1) * 0.16 * crawl, 0, 0);
  hip.scale.set(1, 1, 1);

  const curl = clamp(o.fold, 0, 1.2);
  const lean = o.lean - dn * 0.35, reach = o.hz, lift = o.hy;
  const yaw = clamp(o.hyaw + o.twist, -1, 1), side = o.side + Math.sin(t * 1.3) * 0.04 * live;
  const wig = o.aux;
  // Upper body. Positive x rotation tips it forward.
  const bend = clamp(lean * 0.95 + reach * 1.4 - lift * 0.7, -0.55, 0.8) + (0.12 + surge * 0.1) * crawl + curl * 0.45 + bounce * 0.05;
  const up = [[2, 0.3], [1, 0.38], [0, 0.32]];
  up.forEach(([i, k], n) => {
    const b = B[BN(i)];
    const c = wave(i) * crawl;
    b.rotation.set(bend * k + c * 0.1 + br * 0.015, yaw * 0.55 * k, (side * 0.8 + Math.sin(ph - n) * 0.12 * wig) * k * 1.6 - dn * 0.1);
    b.position.z += reach * 0.06; b.position.y += clamp(lift, -0.08, 0.08) * 0.1 + c * 0.008 + bounce * 0.004;
  });
  const head = B.head;
  head.rotation.set(clamp(o.hp - bend * 0.7 + curl * 0.4 + br * 0.02 - wave(0) * 0.1 * crawl, -0.5, 0.55), yaw * 0.4, clamp(o.hr + side * 0.3, -0.35, 0.35));
  head.scale.setScalar(1 + o.puff * 0.05);

  // Tail. Positive x rotation raises it.
  const tl = o.tLift * live, wg = (0.05 + o.wag * 0.16) * live;
  for (let i = 4; i < NS; i++) {
    const b = B[BN(i)], n = i - 4, c = wave(i);
    const tk = [0.05, 0.22, 0.3][n];
    b.rotation.set(clamp(tl, -0.5, 1.2) * tk + curl * tk * 0.7 + c * 0.2 * crawl + Math.sin(t * 2.6 - n) * 0.02 * live - dn * 0.15, (o.tCurl * 0.3 * live + Math.sin(ph * 0.6 - n * 0.9) * wg + Math.sin(gait * 0.5 + i) * 0.08 * crawl) * (0.7 + n * 0.25) + dn * 0.16, 0);
    b.position.y += Math.max(0, c) * 0.012 * crawl;
  }
  // Follow-through on antenna and tail club.
  const my = o.y + o.hy - o.sq * 0.3, mz = o.z + o.hz + o.lean * 0.2 + o.hp * 0.1, mx = yaw * 0.2 + o.x + o.side * 0.2 + o.hr * 0.1;
  if (dt > 0) {
    const vy = clamp((my - st.py) / dt, -3, 3), vz = clamp((mz - st.pz) / dt, -3, 3), vx = clamp((mx - st.px) / dt, -3, 3);
    st.a.v += (vy - vz * 0.8) * dt * 16; st.b.v += vx * dt * 14; st.c.v += (vy + vz * 0.5) * dt * 12; st.d.v -= vx * dt * 12;
  }
  st.py = my; st.pz = mz; st.px = mx;
  const a = clamp(st.a.step(0, dt), -0.5, 0.5) * live, b2 = clamp(st.b.step(0, dt), -0.5, 0.5) * live, c2 = clamp(st.c.step(0, dt), -0.6, 0.6) * live, d2 = clamp(st.d.step(0, dt), -0.6, 0.6) * live;
  const flick = Math.sin(t * 22) * 0.06 * clamp(o.aux2, 0, 1);
  B.ant.rotation.set(clamp(-o.ear * 0.18 + a * 0.4, -0.22, 0.25) * live + dn * 0.4, 0, clamp(b2 * 0.4, -0.12, 0.12) + flick + Math.sin(t * 3.1) * 0.03 * live);
  B.ant.scale.setScalar(1 + clamp(o.aux2, -0.5, 1.5) * 0.16 * live);
  B.ant.scale.x *= 1 - dn * 0.3;
  B.club.rotation.set(-tl * 0.25 + c2 * 0.7 + Math.sin(t * 2.2) * 0.05 * live - curl * 0.8 - Math.max(0, -bend) * 0.6, 0, d2 + Math.sin(ph * 0.6 - 3.2) * wg * 1.8 + dn * 0.6);
  for (const [s, sg, u] of [['L', 1, o.upL], ['R', -1, o.upR]]) for (let i = 0; i < 2; i++) {
    const n = B['nub' + i + s], k = Math.sin(gait + i * 1.5 + (sg > 0 ? 0 : 3.14)) * crawl * 0.7 + Math.sin(ph * 1.6 + i * 2 + sg) * 0.7 * (wig + o.wag * 0.3) * live;
    n.position.y += (clamp(u, -0.5, 1.2) * 0.014 + k * 0.012) * (1 - i * 0.2); n.position.z += clamp(u, 0, 1.2) * 0.008 + k * 0.006;
  }
  ground(ctx, Math.max(dn, 1 - smooth(0, 0.04, o.y)), 0.004);
}

const crouch = { hy: -0.07, lean: 0.25, hp: 0.15, sq: 0.14, ear: -0.6, tLift: -0.2 };
const cheerUp = { hy: 0.08, lean: -0.25, hp: -0.2, sq: -0.08, mouth: 1, angry: 0.7, up: 1, tLift: 0.8, wag: 1.2, aux2: 1.2, aux: 0.6, puff: 0.5 };
const wind = { z: -0.05, hz: -0.12, hy: 0.04, lean: -0.45, hp: -0.05, sq: 0.08, angry: 1, ear: -0.8, tLift: 0.5, twist: -0.25, up: 0.6 };
const strike = { z: 0.14, hz: 0.2, hy: 0, lean: 0.5, hp: 0.05, sq: -0.08, angry: 1, mouth: 1, ear: 1, tLift: 0.9, twist: 0.2, up: 1, aux2: 0.6 };
const inhale = { hz: -0.07, hy: 0.06, lean: -0.35, hp: -0.25, sq: 0.06, angry: 0.8, mouth: 0.2, puff: 1.2, glow: 0.4, tLift: 0.3, ear: -0.5 };
const exhale = { hz: 0.12, hy: 0.02, lean: 0.3, hp: -0.05, sq: -0.05, angry: 1, mouth: 1.2, glow: 0.5, tLift: 0.8, ear: -0.6, shake: 0.5, aux: 0.5, aux2: 0.5 };
const hit = { z: -0.08, hz: -0.08, lean: -0.4, hp: -0.3, hr: 0.25, sq: 0.1, hurt: 1, mouth: 0.8, ear: -1, tLift: 0.4, up: 1 };
const joy = { y: 0.2, hy: 0.06, sq: -0.1, lean: -0.15, hp: -0.2, happy: 1, mouth: 1, blush: 1, wag: 1.6, tLift: 1, up: 1.2, aux: 1, aux2: 0.8, ear: 0.6 };
const land = { hy: -0.06, sq: 0.16, happy: 1, mouth: 0.6, blush: 1, wag: 1.6, ear: -0.6, aux: 0.6 };
const ko = { down: 1, blink: 1, mouth: 0.4, lean: -0.1, hp: 0.1, tLift: -0.5, ear: -1 };
const guard = { hy: -0.06, lean: 0.1, hp: 0.1, sq: 0.12, angry: 0.8, blink: 0.5, fold: 0.8, ear: -0.8, glow: 0.3 };
const charge = { hy: -0.06, lean: 0.2, hp: 0.1, sq: 0.12, angry: 1, glow: 0.5, shake: 0.4, tLift: 0.8, aux2: 0.6, ear: -0.4 };

const arr = (a) => `float[${a.length}](${a.map(f).join(',')})`;
const MID = LEN.map((_, i) => RAD(i + 0.5));

export default creature({
  id: 'caterpie', size: 0.68, height: 0.97, radius: 0.42, center: 0.48, res: 0.005, tris: 6000, blend: 0.03, aoReach: 0.1,
  base: { c: 0x7fd064, c2: 0x5cb45a, lo: 0.05, hi: 0.85, spec: 0.03 },
  colors: {
    cream: { c: 0xfff0b8, c2: 0xf2d48a, lo: 0.05, hi: 0.5 },
    red: { c: 0xf05e64, c2: 0xd84454, lo: 0.78, hi: 0.95, spec: 0.1 },
    ring: { c: 0xffd85a, c2: 0xf4c048 },
    club: { c: 0xfbe890, c2: 0xe8c46a, lo: 0.28, hi: 0.55, spec: 0.08 },
  },
  shiny: { base: { c: 0xfcd84a, c2: 0xf0b83a }, cream: { c: 0xfff2c0, c2: 0xf6dc94 }, red: { c: 0xee5a36, c2: 0xd8462c }, ring: { c: 0xfff8e0, c2: 0xffeec0 }, club: { c: 0xfff0b0, c2: 0xf2d27e } },
  line: 0x24401e, ao: 0xa8b0c0, glow: 0xd8ffa0,
  mouthAt: add(SN, SND, SNL + 0.02), mouthBone: 'head',
  build(S) {
    S.bone('hips', 'root', pt(HIP + 0.5));
    for (let i = HIP - 1; i >= 0; i--) S.bone(BN(i), BN(i + 1), pt(i + 1));
    S.bone('head', BN(0), NECK);
    for (let i = HIP + 1; i < NS; i++) S.bone(BN(i), BN(i - 1), pt(i));
    S.bone('club', BN(NS - 1), TIP);
    S.bone('ant', 'head', ANT);
    S.both(() => NUBS.forEach(({ c }, i) => S.bone('nub' + i + 'L', BN(i), c)));

    S.with({ bone: 'head' }, () => {
      S.ball(H, HR);
      S.both(() => S.ball(add(H, [0.1, -0.07, -0.01]), [0.15, 0.13, 0.17], { k: 0.06 }));
      // Short, broad muzzle with a softly flattened face.
      S.limb(add(SN, SND, -0.04), add(SN, SND, 0.085), 0.146, 0.132, { k: 0.03, flat: 0.84, up: SNU });
      S.carve(() => S.box(add(SN, SND, SNL + 0.1), [0.2, 0.18, 0.1], { dir: SND, up: SNU, round: 0.02 }), 0.07);
    });
    // Red Y-shaped osmeterium.
    S.shell({ res: 0.004, tris: 1600, color: 'red', group: 'ant' }, () => S.with({ bone: 'ant' }, () => {
      const J = add(ANT, [0, 0.045, 0.035]);
      S.limb(add(ANT, [0, -0.05, -0.02]), J, 0.024, 0.026, { k: 0.02 });
      S.both(() => S.tube([J, add(J, [0.06, 0.02, 0.008]), add(J, [0.12, 0.048, 0.01]), add(J, [0.172, 0.08, 0.005])], [0.023, 0.025, 0.032, 0.04], { k: 0.025, sub: 4 }));
    }));
  },
  attach(ctx) {
    once(ctx, (g, bi) => { const G = new Geo(bi); build(G); G.install(g); });
    extendSkin(ctx, 'caterpie');
    return {};
  },
  glslHead: LIB + `const float SL[${NS}] = ${arr(LEN)}; const float SR[${NS}] = ${arr(MID)};\n`,
  glsl: /* glsl */`
  if (vK.w > .5 && vK.w < 1.5) {
    float th = vK.x, s = clamp(vK.y, 0., ${f(NS - 0.001)});
    int i = int(floor(s)); float fr = s - float(i), L = SL[i], R = SR[i];
    float al = (fr-.5)*L, bulge = sin(3.14159*fr);   // along the segment
    float A = mix(1.2-.24*bulge, 1.12-.1*bulge, smoothstep(1.8, 2.5, s)) - 1.3*smoothstep(6., 6.8, s);
    float ar = (th - A)*R;                      // around, > 0 on the green shell
    float seam = (.5-abs(fr-.5))*L, upper = 1.-smoothstep(1.9, 2.6, s);
    // side ring
    float rr = i == 0 ? .056 : min(R*.3, L*.3);
    vec2 rc = vec2(al - (i == 0 ? .02 : 0.), (th - (i == 0 ? 1.75 : 1.72))*R);
    float ring = abs(length(rc) - rr) - max(.0065, rr*.17);
    col = mix(col, mix(uPal[3], uPal[1], .45), kFill(ring)*.95);
    col *= 1. - .16*(1.-smoothstep(0., .012, seam))*step(.5, s);
    vec3 cream = mix(uPal2[1], uPal[1], smoothstep(uMat[1].z, uMat[1].w, p.y));
    cream = mix(cream, cream*vec3(.72,.6,.5), kFill(seam-.0035)*.75);
    float nd = min(length(q - ${v3(NUBS[0].c)}) - ${f(NUBS[0].r)}, length(q - ${v3(NUBS[1].c)}) - ${f(NUBS[1].r)});
    cream *= mix(vec3(.74,.62,.52), vec3(1.), smoothstep(0., .03, nd));
    cream *= mix(vec3(1.), vec3(.8,.72,.64), upper*(1.-smoothstep(0., .04, -ar)));
    col = mix(col, cream, kFill(ar));
    // dark gaps where the belly meets the shell
    float gap = length(vec2(seam*1.3, (ar + .01)*.8)) - .022*upper;
    gap = max(gap, .5 - s);
    col = mix(col, uPal2[0]*vec3(.2,.24,.22), kFill(gap)*upper*.9);
  } else if (vK.w > 1.5 && vK.w < 2.5) {
    col = mix(col, uPal[3], .38)*mix(vec3(.8,.7,.6), vec3(1.), smoothstep(.0, .5, vK.x));
  }`,
  glslFace: /* glsl */`{
    ${project(EYE, EYE_N)}
    if (ed > -.14 && length(e) < .24) {
      float bl = 1.-smoothstep(0., .07, length((e-vec2(-.02,-.135))*vec2(.8,1.5)));
      col = mix(col, vec3(1.,.3,.25), bl*.4*uFace.y);
      e = cRot(-.15)*e;
      vec2 er = vec2(.078, .095);
      float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w);
      float outer = cEll(e + vec2(.008, .004), er + vec2(.026, .024));
      col = mix(col, mix(uPal2[3], uPal[3], smoothstep(-.1,.06,e.y)), kFill(outer));
      er *= 1.+uEye2.z*.06;
      float ux = clamp(e.x/er.x, -1.2, 1.2), bow = max(1.-ux*ux, 0.);
      float cy = -er.y*.25;
      float top = mix(er.y*1.15, cy, blink) - angry*(er.y*.5 - er.y*.45*ux)*(1.-blink) - bow*er.y*.15*blink;
      float bot = mix(-er.y*1.15, cy, blink) - bow*er.y*.15*blink + angry*er.y*.12*(1.-blink);
      float vis = 1.-max(happy,hurt);
      float ap = max(cEll(e, er), max(e.y-top, bot-e.y));
      float inside = kFill(ap)*vis*(1.-smoothstep(.9,1.,blink));
      vec2 g = vec2(e.x*side, e.y) - vec2(uEye2.x, uEye2.y)*er*.15;
      vec3 ec = mix(vec3(.07,.09,.1), vec3(.012,.014,.02), smoothstep(-.9,-.1,e.y/er.y));
      float gl = max(kFill(cEll(g-vec2(er.x*.25, er.y*.4-angry*er.y*.3), vec2(er.x*.36, er.y*.3))), kFill(length(g-vec2(-er.x*.35,-er.y*.45))-er.x*.14));
      ec = mix(ec, vec3(1.), gl);
      col = mix(col, ec, inside); gEye = inside; gGlint = gl*inside;
      float shut = kFill(max(abs(e.y-(cy-bow*er.y*.15))-.007*(.4+.6*bow), abs(e.x)-er.x*.95))*smoothstep(.8,.95,blink)*vis;
      col = mix(col, vec3(.03,.03,.03), max(shut, max(kFill(kHappy(e, er.x*.8, .011))*happy, kFill(kHurt(e, er.x*.85, .011))*hurt)));
    }
    // snout crease and a small mouth that only shows when open
    vec3 so = p - ${v3(SN)}; vec3 sd = ${v3(SND)}; vec3 su = ${v3(SNU)};
    vec2 m = vec2(so.x, dot(so, su)); float mz = dot(so, sd);
    if (mz > .08) {
      float cr = abs(cEll(m, vec2(.1, .084))) - .003;
      col = mix(col, uLine, kFill(cr)*.32);
      float op = uFace.x;
      vec2 mm = m - vec2(0., -.004); float mw = .03+.018*min(op,1.2), mh = .006+.036*op;
      float md = kSmax(cEll(mm, vec2(mw, mh)), mm.y - mh*.6 + mm.x*mm.x*4., .012);
      float ok = smoothstep(.22,.4,op);
      col = mix(col, uLine*.5, kFill(md-.004)*ok);
      float inn = kFill(md)*ok;
      col = mix(col, mix(vec3(.9,.32,.32), vec3(.32,.05,.07), smoothstep(-.004,.004,cEll(mm+vec2(0.,mh*.9), vec2(mw*.7, mh*.6)))), inn); gIn = inn;
    }
  }`,
  anim: {
    plan: 'serpent', cadence: 10, energy: 0.6, fall: 'none', pose,
    battle: { hy: 0.02, lean: 0.08, hp: -0.05, angry: 0.5, tLift: 0.4, wag: 0.4, fzL: 0, fzR: 0, up: 0.3, fw: 0, bend: 0 },
    windup: { ...wind, fw: 0, bend: 0, flap: 0, aux: 0 },
    strike: { ...strike, fw: 0, flap: 0, aux: 0 },
    ...clipSet({
      intro: clip(1.3, [[0, { ...crouch, sq: 0.2, blink: 1, aux2: -0.5 }], [0.14, { ...crouch, angry: 0.4 }], [0.28, { y: 0.16, sq: -0.1, hy: 0.06, lean: -0.15, hp: -0.2, mouth: 0.8, wide: 1, tLift: 0.8, up: 1 }, 'out'], [0.4, { ...crouch, angry: 0.8 }, 'in'], [0.55, { ...cheerUp, shake: 0.5 }, 'back'], [0.8, cheerUp], [1, {}]]),
      charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.8, { ...charge, hy: -0.08, glow: 1, shake: 1, aux2: 1.3, mouth: 0.3 }], [1, {}]]),
      hit: clip(0.6, [[0, { ...hit, sq: 0.16 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]], { scaled: true }),
      faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.7, blink: 0.5, roll: 0.1 }, 'out'], [0.45, { ...ko, down: 0.2, roll: -0.1, hp: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.05, sq: 0.06 }, 'out'], [1, ko]], { hold: true }),
      guard: clip(0.9, [[0, {}], [0.2, guard, 'back'], [0.75, { ...guard, glow: 0 }], [1, {}]]),
      happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...joy, hr: -0.2 }, 'out'], [0.46, land, 'in'], [0.64, { ...joy, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]),
      taunt: clip(1.2, [[0, {}], [0.2, { hy: 0.07, lean: -0.25, hp: -0.2, hr: 0.25, side: 0.15, angry: 0.5, mouth: 0.5, aux2: 1.2, wag: 1.2, tLift: 0.8, upL: 1 }, 'back'], [0.4, { hy: 0.06, lean: -0.2, hp: -0.15, hr: -0.25, side: -0.15, angry: 0.5, mouth: 0.8, aux2: 1, wag: 1.2, tLift: 0.8, upR: 1 }], [0.6, { hy: 0.07, lean: -0.25, hp: -0.2, hr: 0.25, side: 0.15, angry: 0.5, mouth: 0.5, aux2: 1.2, wag: 1.2, tLift: 0.8, upL: 1 }], [0.8, { hy: 0.03, angry: 0.5, aux2: 0.5 }], [1, {}]]),
    }, strikeClips('attack', 0.75, 0.55, [[0.3, wind, 'out']], [[0.46, strike, 'snap'], [0.68, { ...strike, z: 0.1, hz: 0.15, lean: 0.4, mouth: 0.5 }]]),
    strikeClips('shoot', 1.0, 0.8, [[0.28, inhale, 'out']], [[0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.09, shake: 0.3 }]])),
    fidgets: [
      clip(2.6, [[0, {}], [0.2, { hy: 0.1, lean: -0.1, hyaw: 0.7, hr: 0.15, aux2: 0.4 }], [0.45, { hy: 0.1, lean: -0.1, hyaw: 0.7, hr: 0.15, aux2: 0.6 }], [0.65, { hy: 0.1, lean: -0.1, hyaw: -0.7, hr: -0.15, aux2: 0.4 }], [0.85, { hy: 0.1, hyaw: -0.6, hr: -0.1 }], [1, {}]]),
      clip(2.0, [[0, {}], [0.2, { lean: 0.55, hp: 0.35, hz: 0.05, mouth: 0.8, tLift: 0.3 }], [0.35, { lean: 0.55, hp: 0.45, hz: 0.05, mouth: 0, tLift: 0.3, wag: 0.6 }], [0.5, { lean: 0.55, hp: 0.35, hz: 0.05, mouth: 0.8, tLift: 0.3, wag: 0.6 }], [0.65, { lean: 0.55, hp: 0.45, hz: 0.05, mouth: 0, tLift: 0.3, wag: 0.6 }], [0.82, { happy: 1, puff: 0.8, hp: -0.1 }], [1, {}]]),
      clip(1.6, [[0, {}], [0.25, { hr: 0.3, side: 0.15, wide: 1, aux2: 1, tLift: 0.8, wag: 1 }], [0.55, { hr: -0.3, side: -0.15, wide: 1, aux2: 1, tLift: 0.8, wag: 1 }], [0.8, { hr: 0.1, aux2: 0.3 }], [1, {}]]),
    ],
  },
});
