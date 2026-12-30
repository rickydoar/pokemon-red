// Golduck: a lean, powerful swimmer with a crested head, a red brow gem and webbed claws.
import * as THREE from 'three';
import { psychic, poser, makeFx, K, V, f, curve, keys, clamp, lerp, smooth, add, mul, mix, norm, dir, frame, cast, eyeCode, softenSkin, addClaws, TAU } from '../families/alakazam.js';

const HIP = [0.09, 0.32, -0.02], KNEE = [0.185, 0.21, 0.09], ANK = [0.19, 0.075, 0.0];
const SHO = [0.12, 0.585, 0.01], ELB = [0.26, 0.54, 0.0], WRI = [0.32, 0.52, 0.13];
const H = frame(WRI, [0.4, -0.45, 0.8], [0.5, 0.6, 0.6]);
const HC = [0, 0.765, 0.05];
const BY = 0.722, BZ0 = 0.09, BZ1 = 0.345;
const TAIL = [[0, 0.33, -0.05], [0, 0.28, -0.16], [0.02, 0.24, -0.28], [0.06, 0.24, -0.4], [0.12, 0.29, -0.5], [0.17, 0.38, -0.56], [0.2, 0.48, -0.58]];
const TR = [0.1, 0.09, 0.074, 0.058, 0.042, 0.026, 0.007];
const TB = TAIL.slice(0, -1).map((_, i) => 'tl' + i);

let claws = [], webs = [], gemAt, gemN;
const eye = { w: 0.04, h: 0.03, brow: 0.35, slant: 0.7, arch: 0.0, low: 0.75, lowSlant: 0.3, lowBow: 0.3, rx: 1.08, ox: 0.12, ir: [0.36, 0.62], look: [-0.25, -0.12], pupil: [0.4, 0.65], lash: 0.17, rim: 0.06, round: 0.06 };

/** Webbed digits fanning from frame F. */
function digits(S, F, bone, angs, lens, r, o = {}) {
  const tips = [];
  angs.forEach((a, i) => {
    const d = F.dir(Math.sin(a), 0, Math.cos(a)), L = lens[i];
    const p0 = F.at(Math.sin(a) * 0.02, 0, o.root ?? 0.03), p1 = add(add(p0, d, L * 0.55), F.U, o.arch ?? 0.008), p2 = add(add(p0, d, L), F.U, -(o.curl ?? 0.02));
    if (o.floor) { p0[1] = Math.max(p0[1], r); p1[1] = r * 0.95; p2[1] = r * 0.75; }
    S.tube([p0, p1, p2], [r * 1.1, r, r * 0.78], { bone, k: o.k ?? 0.012 });
    claws.push({ at: add(p2, d, r * 0.3), d: norm(add(dir(p1, p2), F.U, o.floor ? 0.1 : 0)), down: mul(F.U, -1), len: o.claw ?? 0.045, r: r * 0.8, w: bone, hook: o.hook ?? 0.35 });
    tips.push([p0, p1, p2]);
  });
  for (let i = 0; i < tips.length - 1; i++) webs.push({ a: tips[i], b: tips[i + 1], n: F.U, w: bone, reach: o.web ?? 0.85 });
}

function build(S) {
  claws = []; webs = [];
  S.bone('hips', 'root', [0, 0.33, -0.02]);
  S.bone('spine', 'hips', [0, 0.41, -0.01]);
  S.bone('chest', 'spine', [0, 0.51, 0.005]);
  S.bone('neck', 'chest', [0, 0.63, 0.02]);
  S.bone('head', 'neck', [0, 0.7, 0.04]);
  S.bone('jaw', 'head', [0, BY, 0.12]);

  S.with({ group: 'torso' }, () => {
    S.ball([0, 0.34, -0.015], [0.135, 0.12, 0.12], { bone: 'hips' });
    S.ball([0, 0.41, 0.03], [0.128, 0.13, 0.118], { bone: 'spine', k: 0.06 });
    S.ball([0, 0.545, 0.02], [0.135, 0.105, 0.108], { bone: 'chest', k: 0.07 });
    S.both(() => S.ball([0.058, 0.565, 0.075], [0.068, 0.055, 0.05], { bone: 'chest', k: 0.045 }));
    S.limb([0, 0.58, 0.01], [0, 0.72, 0.04], 0.095, 0.076, { bone: 'chest', bone2: 'neck', k: 0.05 });
    S.limb([0, 0.64, 0.02], [0, 0.75, 0.045], 0.078, 0.084, { bone: 'neck', bone2: 'head', k: 0.04 });
  });
  TB.forEach((b, i) => S.bone(b, i ? TB[i - 1] : 'hips', TAIL[i]));
  S.tube(TAIL, TR, { bones: TB, k: 0.06, group: 'torso' });

  S.with({ bone: 'head' }, () => {
    S.ball(HC, [0.112, 0.105, 0.118], { k: 0.04 });
    S.ball([0, 0.785, 0.095], [0.092, 0.085, 0.085], { k: 0.04 });
    S.both(() => S.ball([0.055, 0.735, 0.07], [0.062, 0.06, 0.075], { k: 0.04 }));
  });
  gemAt = cast(S, [0, 0.85, 0.5], [0, -0.08, -1]); gemN = norm(mix(S.normal(gemAt), [0, 0.3, 1], 0.4));
  eye.at = cast(S, [0.056, 0.792, 0.5], [0, 0, -1]);
  eye.n = norm(mix(S.normal(eye.at), norm([0.55, 0.15, 1]), 0.5));
  S.with({ bone: 'head', group: 'crest' }, () => S.both(() => {
    S.tube([[0.035, 0.82, 0.04], [0.062, 0.92, -0.02], [0.095, 1.02, -0.11]], [0.068, 0.04, 0.004], { k: 0.04, flat: 0.75, up: [0.3, 0.3, 1] });
    S.tube([[0.07, 0.785, 0.02], [0.145, 0.84, -0.05], [0.225, 0.9, -0.15]], [0.066, 0.038, 0.004], { k: 0.04, flat: 0.7, up: [0.3, 0.4, 1] });
  }));

  S.both((sg) => {
    const c0 = claws.length, w0 = webs.length;
    S.bone('uarmL', 'chest', SHO); S.bone('farmL', 'uarmL', ELB); S.bone('palmL', 'farmL', WRI);
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('soleL', 'calfL', ANK);
    S.with({ group: 'limb' }, () => {
      S.ball(add(SHO, [0.01, 0.005, 0]), 0.055, { bone: 'uarmL', k: 0.035 });
      S.limb(SHO, ELB, 0.05, 0.04, { bone: 'uarmL', k: 0.025 });
      S.ball(mix(SHO, ELB, 0.5), [0.046, 0.046, 0.065], { bone: 'uarmL', dir: dir(SHO, ELB), k: 0.02 });
      S.limb(ELB, WRI, 0.041, 0.036, { bone: 'farmL', k: 0.03 });
      S.ball(mix(ELB, WRI, 0.42), [0.046, 0.044, 0.06], { bone: 'farmL', dir: dir(ELB, WRI), k: 0.03 });
      S.ball(H.at(0, 0, 0.04), [0.055, 0.026, 0.052], { bone: 'palmL', dir: H.F, up: H.U, k: 0.02 });
      digits(S, H, 'palmL', [-0.68, 0, 0.68], [0.11, 0.13, 0.11], 0.018, { root: 0.05, curl: 0.028, arch: 0.012, claw: 0.052, web: 0.95, k: 0.01, hook: 0.35 });

      S.limb(HIP, KNEE, 0.085, 0.062, { bone: 'thighL', k: 0.04 });
      S.ball(mix(HIP, KNEE, 0.45), [0.088, 0.09, 0.11], { bone: 'thighL', dir: dir(HIP, KNEE), k: 0.03 });
      S.limb(KNEE, ANK, 0.062, 0.045, { bone: 'calfL', k: 0.025 });
      S.ball(add(mix(KNEE, ANK, 0.35), [0, 0, -0.015]), [0.062, 0.064, 0.075], { bone: 'calfL', dir: dir(KNEE, ANK), k: 0.025 });
      const Ft = frame([ANK[0], 0.032, ANK[2]], [0.3, 0, 1]);
      S.limb(ANK, Ft.at(0, 0.005, 0.02), 0.045, 0.05, { bone: 'soleL', k: 0.025 });
      S.ball(Ft.at(0, 0, 0.035), [0.062, 0.035, 0.068], { bone: 'soleL', dir: Ft.F, k: 0.025 });
      S.limb(Ft.at(0, 0, 0), Ft.at(0, -0.01, -0.065), 0.032, 0.02, { bone: 'soleL', k: 0.02 });
      claws.push({ at: Ft.at(0, -0.012, -0.078), d: Ft.dir(0, -0.1, -1), down: [0, -1, 0], len: 0.038, r: 0.015, w: 'soleL' });
      digits(S, Ft, 'soleL', [-0.62, -0.21, 0.21, 0.62], [0.12, 0.15, 0.15, 0.12], 0.022, { root: 0.045, floor: true, claw: 0.05, hook: 0.25, k: 0.015, web: 0.92 });
    });
    if (sg < 0) { claws.length = c0; webs.length = w0; }
  });
  S.mouth({ at: [0, BY, BZ1], n: [0, 0, 1], none: true });
}

// ---- bill ----
const billW = (t) => keys([0.08, 0.08, 0.07, 0.06, 0.052, 0.046], t);
const billH = (t) => keys([0.074, 0.068, 0.05, 0.037, 0.031, 0.03], t);
const billY = (t) => BY - 0.018 * t * t - 0.02 * smooth(0.75, 1, t);
const capW = (t, s = 0.62) => (t < s ? 1 : Math.sqrt(Math.max(0, 1 - ((t - s) / (1 - s)) ** 1.8)));
const billZ = (t) => lerp(BZ0, BZ1, t);

function bill(G) {
  const NT = 20, NB = 6, NU = NT + NB;
  // upper bill
  G.grid(NU, 16, (u, v, i) => {
    const t = 1 - (1 - v) ** 1.3, k = capW(t), kh = capW(t, 0.78) * (0.55 + 0.45 * k), W = billW(t) * k, y0 = billY(t);
    if (i <= NT) {
      const th = (i / NT) * Math.PI, c = Math.cos(th), s = Math.max(0, Math.sin(th));
      // a peaked bridge near the root easing into a rounded bill
      const pk = 1 - smooth(0.2, 0.7, t);
      const x = W * Math.sign(c) * Math.abs(c) ** lerp(0.9, 1.25, pk), y = billH(t) * kh * s ** lerp(0.85, 1.5, pk);
      return { p: new THREE.Vector3(x, y0 + y, billZ(t)), w: 'head', k: K.bill, d: [t, 0, 0], ao: lerp(0.85, 1, smooth(0.2, 0.4, t)) };
    }
    const c = -1 + (2 * (i - NT)) / NB, ax = Math.abs(c);
    return { p: new THREE.Vector3(c * W, y0 + 0.008 * (1 - ax * ax) * kh, billZ(t)), w: 'head', k: K.bill, d: [t, clamp((0.85 - ax) * 4, 0, 1) * (1 - smooth(0.85, 0.95, t)), 0], ao: 0.7 };
  }, { wrap: true });
  // lower bill
  G.grid(18, 12, (u, v) => {
    const t = 1 - (1 - v) ** 1.3, tt = t * 0.92, th = u * TAU, c = Math.cos(th), s = Math.sin(th), ax = Math.abs(c);
    const k = capW(t, 0.66), kh = capW(t, 0.76) * (0.6 + 0.4 * k), W = billW(tt) * 0.92 * k;
    const y = s < 0 ? -lerp(0.05, 0.024, t) * kh * Math.pow(Math.max(0, 1 - ax ** 2.5), 0.55) : -0.005 * (1 - ax * ax) * kh;
    return { p: new THREE.Vector3(c * W, billY(tt) - 0.004 + y, billZ(tt)), w: 'jaw', k: K.bill, d: [tt, s > 0.05 ? clamp((0.85 - ax) * 4, 0, 1) * (1 - smooth(0.85, 0.95, t)) : 0, 1], ao: 0.85 };
  }, { wrap: true });
  // throat stretched between the jaws
  G.grid(12, 6, (u, v) => {
    const th = u * TAU, c = Math.cos(th), s = Math.sin(th), e = v > 0.99 ? 0 : 1, tt = lerp(0.05, 0.42, v);
    return { p: new THREE.Vector3(c * billW(tt) * 0.7 * e, billY(tt) - 0.004 + s * 0.004 * e, billZ(tt)), w: s < 0 ? 'jaw' : 'head', k: K.mouth, d: [v], ao: 0.6 };
  }, { wrap: true });
}

function web(G, { a, b, n, w, reach }) {
  const A = curve(a), B = curve(b), N = V(n);
  for (const s of [1, -1]) {
    G.grid(4, 4, (u, v) => {
      const t = v * reach * (1 - 0.22 * Math.sin(Math.PI * u));
      const p = A.getPoint(t).lerp(B.getPoint(t), u).addScaledVector(N, s * 0.0025 - 0.004 * Math.sin(Math.PI * u));
      return { p, w, k: K.web, d: [v, u], ao: 0.8 + 0.2 * v };
    }, { flip: webFlip(A, B, N) !== (s < 0) });
  }
}
function webFlip(A, B, N) {
  const du = B.getPoint(0.5).sub(A.getPoint(0.5)), dv = A.getPoint(1).sub(A.getPoint(0));
  return du.cross(dv).dot(N) < 0;
}

function geo(G) {
  bill(G);
  const fr = frame(add(gemAt, gemN, -0.002), gemN, [0, 1, 0]);
  G.ball(fr, [0.019, 0.021, 0.013], 14, 8, () => ({ w: 'head', k: K.gem }));
  G.both(() => { addClaws(G, claws); for (const w of webs) web(G, w); });
}

function prep(geo, S) {
  const fade = [['tl0', 'hips', (x, y, z) => smooth(-0.2, -0.08, z)]], after = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    // hands and feet stay rigid so claws and webbing keep their grip
    const hand = (x, y, z) => { const dx = x * sg - WRI[0], dy = y - WRI[1], dz = z - WRI[2]; return Math.hypot(dx, dy, dz) < 0.3 ? smooth(0.0, 0.04, dx * H.F[0] + dy * H.F[1] + dz * H.F[2]) : 0; };
    after.push(['farm' + s, 'palm' + s, hand], ['uarm' + s, 'palm' + s, hand]);
    after.push(['calf' + s, 'sole' + s, (x, y, z) => (z > -0.15 ? 1 - smooth(0.035, 0.075, y) : 0)]);
    fade.push(['uarm' + s, 'chest', (x) => 1 - smooth(SHO[0] - 0.03, SHO[0] + 0.06, x * sg)]);
    fade.push(['thigh' + s, 'hips', (x, y) => Math.max(smooth(HIP[1] - 0.04, HIP[1] + 0.08, y) * 0.8, (1 - smooth(0.03, 0.11, x * sg)) * smooth(0.15, 0.25, y))]);
  }
  softenSkin(geo, S, { fade, after, iters: 20 });
}

const { C, stance, fast } = poser(1, { sho: SHO, elb: ELB, wri: WRI });
const crouch = { hy: -0.05, lean: 0.3, hp: -0.2, sq: 0.06, to: [0.5, -0.5, 0.5], flex: -0.2 };
const roar = { lean: -0.25, hp: -0.3, sq: -0.05, to: [0.8, 0.3, 0.35], aim: [0.7, 0.6, 0.3], mouth: 1.2, angry: 1, psy: 0.7, tLift: 0.6, wag: 1.2, splay: 0.03 };
const wind = { hz: -0.07, hy: -0.04, twist: -0.6, lean: -0.05, hyaw: 0.5, sq: 0.05, toR: [0.65, 0.55, -0.3], aimR: [0.3, 0.9, -0.2], toL: [0.3, -0.1, 0.8], angry: 1, mouth: 0.5, tCurl: -0.6, stepL: 0.05 };
const slash = { hz: 0.14, hy: -0.04, twist: 0.55, lean: 0.25, hyaw: -0.5, hp: -0.3, sq: -0.06, toR: [0.2, 0.25, 0.95], aimR: [-0.3, 0.0, 1], flexR: -0.3, toL: [0.6, -0.3, -0.5], angry: 1, mouth: 1.1, tCurl: 0.6, tLift: 0.3, stepL: 0.12, stepR: -0.03 };
const follow = { ...slash, hz: 0.12, hy: -0.05, twist: 0.75, hyaw: -0.65, sq: 0.02, toR: [-0.2, -0.3, 0.85], aimR: [-0.6, -0.4, 0.7], mouth: 0.6 };
const inhale = { hz: -0.06, hy: -0.02, lean: -0.3, hp: -0.3, sq: -0.04, to: [0.7, 0.1, -0.2], flex: 0.3, angry: 0.8, mouth: 0.3, psy: 0.7, tLift: 0.4 };
const exhale = { hz: 0.09, hy: -0.04, lean: 0.35, hp: -0.35, sq: -0.03, to: [0.6, -0.3, -0.55], aim: [0.5, -0.3, -0.8], angry: 1, mouth: 1.25, psy: 1, tLift: 0.5, stepL: 0.1, stepR: -0.05, shake: 0.5 };
const gather = { hy: -0.06, lean: 0.3, hp: 0.05, sq: 0.06, to: [0.5, 0.5, 0.4], aim: [-0.2, 0.95, 0.2], pole: 0.6, splay: 0.03, blink: 0.6, angry: 1, psy: 0.6, shake: 0.4, tLift: 0.3 };
const hit = { z: -0.06, hz: -0.07, hy: -0.03, lean: -0.4, hp: -0.3, hr: 0.22, twist: 0.25, sq: 0.08, to: [0.75, 0.3, 0.4], aim: [0.6, 0.7, 0.3], hurt: 1, mouth: 0.9, liftL: 0.05, stepL: 0.06, pitchL: -0.25, tLift: -0.2 };
const ko = { down: 1, hy: 0.05, lean: -0.1, hp: -0.3, hyaw: 0.5, hr: 0.1, to: [0.9, 0.2, -0.1], aim: [0.8, 0.5, 0], blink: 1, mouth: 0.4, splay: 0.07, stepL: -0.02, stepR: -0.05, pitch: 0.4, knee: 0.6 };
const guard = { hy: -0.06, hz: -0.03, yaw: 0.25, lean: 0.2, hp: -0.05, hyaw: -0.2, sq: 0.04, toL: [0.05, -0.2, 0.85], toR: [0.1, -0.3, 0.9], aim: [-0.6, 0.6, 0.5], splay: 0.03, stepL: 0.06, stepR: -0.05, angry: 1, blink: 0.3, tCurl: 0.7 };
const cheer = { y: 0.13, sq: -0.07, lean: -0.15, hp: -0.2, to: [0.6, 0.75, 0.2], aim: [0.4, 1, 0.1], lift: 0.03, pitch: 0.4, happy: 1, mouth: 1, blush: 0.6, wag: 1.8, tLift: 0.5 };
const land = { ...crouch, to: [0.7, -0.1, 0.4], happy: 1, mouth: 0.7, blush: 0.6, wag: 1.8 };
const beckon = { yaw: 0.35, lean: -0.18, hp: -0.2, hyaw: -0.3, hr: 0.15, toL: [0.3, 0.1, 0.9], aimL: [0.1, 0.5, 0.9], swivelL: 1.6, toR: [0.5, -0.7, 0.0], poleR: 0.8, angry: 0.6, mouth: 0.3, wag: 1, tCurl: 0.4 };

const clips = {
  intro: C(1.4, [[0, { ...crouch, hy: -0.07, sq: 0.12, blink: 1 }], [0.14, { ...crouch, angry: 0.6 }], [0.28, { y: 0.12, sq: -0.08, lean: -0.15, hp: -0.2, to: [0.8, 0.4, 0.2], lift: 0.03, pitch: 0.4, mouth: 0.8, angry: 0.8 }, 'out'],
    [0.4, { ...crouch, angry: 1, tLift: 0.3 }, 'in'], [0.55, { ...roar, shake: 0.6 }, 'back'], [0.8, { ...roar, shake: 0.3, psy: 0.4 }], [1, {}]]),
  attack: C(0.75, [[0, {}], [0.3, wind, 'out'], [0.45, slash, 'snap'], [0.66, follow, 'out'], [1, {}]]),
  shoot: C(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.06, shake: 0.3, psy: 0.8 }], [1, {}]]),
  charge: C(1.3, [[0, {}], [0.22, gather, 'out'], [0.6, { ...gather, hy: -0.07, psy: 1, shake: 0.9, mouth: 0.3 }], [0.72, { ...roar, psy: 1, glow: 0.4, shake: 0.8 }, 'snap'], [0.88, { ...roar, psy: 0.9, shake: 0.5 }], [1, {}]]),
  hit: C(0.6, [[0, { ...hit, sq: 0.12, lean: -0.25 }], [0.18, hit, 'out'], [0.55, { hz: -0.03, hy: -0.04, lean: 0.2, hp: 0.05, angry: 0.9, mouth: 0.3 }], [1, {}]], { scaled: true }),
  faint: C(1.4, [[0, hit], [0.18, { ...hit, roll: 0.06 }, 'out'], [0.36, { hy: -0.05, lean: 0.15, hp: 0.25, hr: -0.25, side: -0.15, to: [0.5, -0.8, 0.15], blink: 0.6, mouth: 0.4, tLift: -0.2 }],
    [0.48, { hy: -0.07, lean: 0.25, hp: 0.3, hr: 0.15, side: 0.1, to: [0.45, -0.8, 0.2], blink: 1, mouth: 0.3, down: 0.08 }], [0.74, { ...ko, sq: 0.06 }, 'in'], [0.84, { ...ko, y: 0.03, down: 0.95, lift: 0.04 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: C(0.9, [[0, {}], [0.2, { ...guard, sq: 0.08 }, 'back'], [0.75, guard], [1, {}]]),
  happy: C(1.5, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hr: 0.15 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: -0.15 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: C(1.4, [[0, {}], [0.2, beckon, 'back'], [0.35, { ...beckon, flexL: -0.9 }], [0.48, beckon], [0.6, { ...beckon, flexL: -0.9 }], [0.8, { ...beckon, mouth: 0.6 }], [1, {}]]),
};
const temple = { toR: [0.2, 0.6, 0.45], aimR: [-0.6, 0.75, 0.2], poleR: 0.6, hr: -0.15, hp: 0.1 };
const stroke = { hy: -0.03, lean: 0.3, hp: -0.25 };
const fidgets = [
  // touches its brow and lets the gem glimmer, an echo of Psyduck's old habit
  C(3.0, [[0, {}], [0.2, { ...temple, blink: 0.5 }], [0.4, { ...temple, blink: 1, psy: 0.6 }], [0.7, { ...temple, blink: 0, wide: 0.6, psy: 0.8, hp: -0.05 }], [0.85, { ...temple, psy: 0.2 }], [1, {}]]),
  // practices a swimming stroke
  C(2.4, [[0, {}], [0.15, { ...stroke, toL: [0.2, 0.2, 0.95], toR: [0.6, -0.4, -0.3], twist: -0.3 }], [0.35, { ...stroke, toR: [0.2, 0.2, 0.95], toL: [0.6, -0.4, -0.3], twist: 0.3 }],
    [0.55, { ...stroke, toL: [0.2, 0.2, 0.95], toR: [0.6, -0.4, -0.3], twist: -0.3 }], [0.75, { ...stroke, toR: [0.2, 0.2, 0.95], toL: [0.6, -0.4, -0.3], twist: 0.3, mouth: 0.5 }], [1, {}]]),
  C(2.4, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.1, twist: 0.15 }], [0.45, { hyaw: 0.6, hr: 0.1, twist: 0.15, mouth: 0.4 }], [0.65, { hyaw: -0.5, hr: -0.1, twist: -0.1 }], [0.85, { hyaw: -0.5, hr: -0.1, wag: 1 }], [1, {}]]),
];
const moves = {
  clips, fidgets, fast: { attack: fast(clips.attack, [0, 0.25, 0.6, 1], 0.55), shoot: fast(clips.shoot, [0, 0.15, 0.7, 1], 0.8) },
  idle: stance({ hand: [-0.03, -0.07, 0.0] }),
  battle: stance({ hy: -0.03, lean: 0.15, hp: -0.12, hand: [0.02, 0.08, 0.04], stepL: 0.06, stepR: -0.05, splay: 0.02, angry: 0.6, tLift: 0.2, wag: 0.4, mouth: 0.3 }),
  windup: stance({ hz: -0.07, hy: -0.04, lean: -0.2, hp: -0.1, sq: 0.05, hand: [0.03, 0.08, -0.12], angry: 1, mouth: 0.2, tLift: 0.3 }),
  strike: stance({ hz: 0.1, hy: -0.03, lean: 0.35, hp: -0.3, sq: -0.04, hand: [-0.1, 0.12, 0.12], angry: 1, mouth: 1, tLift: 0.3, stepL: 0.08 }),
};

export default psychic({
  id: 'golduck', size: 1.95, height: 1.03, radius: 0.36, center: 0.5, mouthBone: 'head', mouthAt: [0, BY - 0.03, BZ1],
  res: 0.0045, tris: 11500, floor: 0.002, skinSoft: 0.02, aoReach: 0.1,
  base: { c: 0x6aa8e0, c2: 0x4f8cd0, lo: 0.05, hi: 0.85 },
  colors: {},
  shiny: { base: { c: 0x7a78e0, c2: 0x5a58c4 } },
  pal: { c: [0xfffaf0, 0xffffff, 0xfff0c4, 0xf0d8a0, 0xe8302c, 0xa83c48, 0xf08a90], iris: 0xe0483a, iris2: 0xff8a60, iris3: 0x8a1a20, outline: 0x1c3460, ao: 0x98a8d8 },
  palShiny: { c: [0xfffaf0, 0xffffff, 0xffb8c8, 0xf090a8, 0xffb020, 0xa83c48, 0xf08a90], iris: 0xf0a020, iris2: 0xffd060, iris3: 0x9a5a10, outline: 0x2a2460 },
  line: 0x1a2440, glow: 0x70c8ff, shade: { spec: 0.04 },
  build, geo, prep,
  parts: `
  if (kind == ${K.bill}) {
    col = mix(uC[2], uC[3], vP0.z*.8 + smoothstep(.0,.3,1.-vP0.x)*.3); gSpec = .08;
    vec2 n = cRot(.4)*vec2(q.x-.018, (q.z-${f(billZ(0.45))}));
    col = mix(col, col*vec3(.35,.25,.2), cFill(cEll(n, vec2(.003,.008)))*(1.-vP0.z)*step(.5, 1.-vP0.y));
    float inn = smoothstep(.35,.65,vP0.y);
    vec3 mc = mix(uC[5]*.55, uC[5], smoothstep(.2,.8,vP0.x));
    mc = mix(mc, uC[6], vP0.z*cFill(cEll(vec2(p.x, vP0.x-.55), vec2(.034,.3))));
    col = mix(col, mc, inn); gIn = inn*.7; gSpec *= 1.-inn;
  } else if (kind == ${K.web}) col = mix(uC[3], uC[2], vP0.x);
  else if (kind == ${K.gem}) { col = uC[4]; gGem = 1.; gEmit = uC[4]*(.15+uX.x*1.5); }
  else if (kind == ${K.mouth}) { col = uC[5]*.5; gIn = .8; }`,
  face: () => eyeCode(eye),
  moves,
  fx: () => [{ fx: makeFx({ size: 0.16, col: 0x60c0ff, col2: 0xb080ff, front: 0.05, star: 0.8 }), bone: 'head', at: gemAt, gain: (G) => G.psy * 0.9 }],
  rig: {
    arms: { F: H.F, U: H.U }, jaw: 0.5, gape: 0.3, hipTwist: 0.1, stoop: 0.1, chin: -0.08, stride: 0.1, lift: 0.055, cadence: 10, toe: 0.2, heel: 0.1,
    fall: { tilt: -1.4, y: -0.25, z: -0.1, at: [0, 0.4, 0] },
    tail: { names: TB, tip: TAIL[TAIL.length - 1], radii: TR, lay: [1, 0, 0.6], layCurl: -0.15, layRoot: 0.35 },
  },
});
