import { add, sub, mul, mix, norm, cross, clip, lerp, smooth, v3, prof, track, chainW, tailTube, body, earBones, ring, membrane, eye, muzzle, skin, anims, rig, evo, withMotes, PART, bez } from '../families/eevee.js';

// Vaporeon: a sleek blue swimmer with finned ears, a frilled white collar and a long mermaid tail.

const HC = [0, 0.65, 0.21];
const B = {
  hip: { c: [0, 0.33, -0.16], r: [0.128, 0.128, 0.16] },
  chest: { c: [0, 0.37, 0.1], r: [0.115, 0.13, 0.14] },
  waist: [0.108, 0.11, 0.15, 0.0],
  neck: [[0, 0.43, 0.14], [0, 0.58, 0.2], 0.092, 0.078],
  head: {
    c: HC, r: [0.14, 0.128, 0.138], pivot: [0, 0.57, 0.2],
    cheek: [[0.055, -0.04, 0.02], [0.09, 0.082, 0.105], 0.05],
    snout: [[0, -0.045, 0.06], [0, -0.05, 0.15], 0.068, 0.033, 0.05],
    chin: [[0, -0.08, 0.06], [0.075, 0.042, 0.08]],
  },
  fore: { j: [[0.075, 0.34, 0.12], [0.078, 0.2, 0.108], [0.078, 0.052, 0.135]], r: [0.056, 0.043, 0.038], paw: [0.046, 0.036, 0.058] },
  hind: { j: [[0.088, 0.32, -0.16], [0.1, 0.2, -0.1], [0.1, 0.052, -0.18]], r: [0.07, 0.047, 0.038], paw: [0.045, 0.035, 0.06], haunch: [[0.08, 0.29, -0.16], [0.072, 0.11, 0.12], [0.3, 0, 0]] },
};

const TAIL = [[0, 0.325, -0.2], [0, 0.295, -0.34], [0.05, 0.24, -0.46], [0.16, 0.21, -0.54], [0.29, 0.24, -0.56], [0.39, 0.33, -0.53], [0.44, 0.43, -0.49]];
const TT = track(TAIL);
const TR = prof([[0, 0.105], [0.15, 0.122], [0.35, 0.112], [0.6, 0.082], [0.85, 0.048], [1, 0.034]]);
const TB = ['tail0', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
const TJ = TB.map((_, i) => TT.joints[i]);

// yaw that straightens each tail joint
const UNCURL = TB.map((_, i) => { const yaw = (k) => { const d = sub(TAIL[k + 1], TAIL[k]); return Math.atan2(-d[0], -d[2]); }; return i ? yaw(i) - yaw(i - 1) : yaw(0); });

// ear fin: spines fan out from the root
const EO = add(HC, [0.1, 0.025, -0.02]);
const EX = norm([1, 0.3, -0.45]);
const EY = norm(add([0, 1, 0], EX, -EX[1]));
const EN = cross(EX, EY);
const SPINES = [[0.4, 0.4], [0.05, 0.32], [-0.32, 0.28], [-0.7, 0.22]]; // [angle, length]
const fin = (ang, r, h = 0) => add(add(add(EO, EX, Math.cos(ang) * r), EY, Math.sin(ang) * r), EN, h - 0.3 * r * r);

const RC = [0, 0.55, 0.18];
const RA = norm([0, 0.62, 0.8]);
const R = ring(RA);

function build(S, def) {
  body(S, B);
  earBones(S, { c: (t) => fin(0, t * 0.3) });
  TB.forEach((n, i) => S.bone(n, i ? TB[i - 1] : 'hips', TT.p(TJ[i])));
  S.with({ group: 'tail', color: 'tail' }, () => tailTube(S, TT, TR, TB, TJ, 24, 1));
  S.bone('ruff', 'neck', RC);
  const E = eye(S, { from: add(HC, [0, -0.008, 0.01]), dir: [0.6, 0.0, 1], w: 0.044, h: 0.04, tilt: -0.3, almond: 0.6, cut: 0.25, cutAt: 0.78, color: 0x2c1c48, color2: 0x7048a8, color3: 0x100c1c, glint: 0.4, glintAt: [0.28, 0.28], glint2: false });
  const M = muzzle(S, { from: add(HC, [0, -0.05, 0.05]), nose: [0, 0.14, 1], mouth: [0, -0.26, 1], w: 0.05, open: 0.038, cat: 0.006, smile: 0.012, nw: 0.01, nh: 0.007 });
  def.glslFace = M + E;
}

function parts(P, S) {
  // crest
  const c0 = S.F.out(HC, [0, 0.75, 0.65]), c1 = S.F.out(HC, [0, 1, -0.5]);
  const tip = add(HC, [0, 0.31, -0.07]);
  P.grid(8, 10, (u, t) => {
    const a = u * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a);
    const lead = bez(add(c0, [0, -0.03, 0]), add(HC, [0, 0.22, 0.07]), tip)(t), trail = bez(add(c1, [0, -0.03, 0]), add(HC, [0, 0.17, -0.04]), tip)(t);
    const m = mix(lead, trail, 0.5), half = mul(sub(lead, trail), 0.5);
    const th = t >= 1 ? 0 : 0.022 * (1 - t) + 0.002;
    const p = t >= 1 ? tip : add(add(m, half, cs), [th * sn, 0, 0]);
    return { p, w: 'head', ext: [cs, t, sn, PART.ear], ao: 1 };
  }, { wrap: true, flip: true });

  // ear fins
  P.both(() => {
    const w = (r) => { const k = smooth(0.08, 0.22, r); return [['earL', 1 - k], ['earTipL', k]]; };
    const n = SPINES.length - 1;
    membrane(P, n * 6, 8, (u, v) => {
      const g = Math.min(n - 1e-4, u * n), i = Math.floor(g), s = g - i;
      const [a0, l0] = SPINES[i], [a1, l1] = SPINES[i + 1];
      const L = lerp(l0, l1, s) * (1 - 0.13 * Math.sin(Math.PI * s));
      const r = lerp(-0.02, L, v), ang = lerp(a0, a1, s);
      return { p: fin(ang, r, 0.008 * Math.sin(Math.PI * s) * v), w: w(r), ext: [u * n, v, 0, PART.extra], ao: 0.8 + 0.2 * smooth(0, 0.3, v) };
    }, 0.008);
    const [a0, l0] = SPINES[0];
    P.sweep((t) => fin(a0 - 0.25 * (1 - t) ** 2, lerp(-0.06, l0 + 0.01, t)), (t) => { const r = lerp(0.034, 0.004, Math.pow(t, 0.8)); return [r * 1.3, r * 0.8]; }, { up: EN, nu: 10, nv: 12, w: (t) => w(lerp(-0.06, l0, t)), ext: (u, t, c, s) => [c, t, s, PART.ear] });
  });

  // frilled collar
  const NF = 12;
  membrane(P, NF * 6, 6, (u, v) => {
    const a = u * Math.PI * 2, d = R(a), front = Math.cos(a);
    const s = (u * NF) % 1, sc = Math.sin(Math.PI * s);
    const L = (0.235 + 0.02 * front) * (1 - 0.1 * sc);
    const r = lerp(0.06, L, v);
    const p = add(add(add(RC, d, r), RA, -0.05 * v * v + 0.014 * sc * v), [0, 0, 1], 0.07 * Math.max(front, 0) * Math.sin(v * 2.2));
    return { p, w: 'ruff', ext: [u * NF, v, 0, PART.fluff], ao: 0.7 + 0.3 * smooth(0.1, 0.6, v) };
  }, 0.01);

  // tail
  const w = (t) => chainW(TB, TJ, t);
  // fluke
  const end = TT.p(1), T = TT.t(1);
  const side = norm(cross(T, norm([0.6, 0.2, 1])));
  for (const sg of [1, -1]) {
    const a = add(end, T, -0.04), b = add(add(end, T, 0.19), side, sg * 0.19), m = add(add(end, T, 0.14), side, sg * 0.06);
    const nrm = norm(cross(T, side));
    P.sweep(bez(a, m, b), (t) => { const r = 0.075 * Math.pow(Math.sin(Math.PI * (0.08 + 0.92 * t)), 0.9) * (1 - 0.3 * t); return [r, r * 0.3 + 0.004 * (1 - t)]; }, { up: nrm, nu: 12, nv: 12, w: TB[5], part: PART.extra2 });
  }
  // dorsal ridge along the tail and back
  const ridge = (pts, wts, teeth) => {
    const N = teeth * 4;
    const path = track(pts.map((q) => q[0]), [0, 1, 0], 64);
    membrane(P, N, 2, (u, v) => {
      const k = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), s = k - i;
      const base = mix(pts[i][0], pts[i + 1][0], s), up = norm(mix(pts[i][1], pts[i + 1][1], s)), hgt = lerp(pts[i][2], pts[i + 1][2], s);
      const ph = (u * teeth) % 1, saw = ph < 0.75 ? ph / 0.75 : (1 - ph) / 0.25;
      const h = hgt * (0.45 + 0.55 * saw);
      return { p: add(add(base, up, lerp(-0.015, h, v)), path.t(u), v * h * 0.5), w: wts(u), ext: [u, v, 0, PART.ear], ao: 1 };
    }, 0.012);
  };
  const tp = [];
  for (let i = 0; i <= 24; i++) { const t = lerp(0.1, 0.97, i / 24); tp.push([add(TT.p(t), TT.y(t), TR(t) * 0.97), TT.y(t), 0.05 * (1 - t * 0.6) * (1 - smooth(0.9, 1, i / 24))]); }
  ridge(tp, (u) => w(lerp(0.1, 0.97, u)), 12);
  const bp = [];
  for (let i = 0; i <= 10; i++) {
    const z = lerp(0.06, -0.27, i / 10), from = [0, 0.35, z], q = S.B.out(from, [0, 1, 0]);
    bp.push([q, S.B.n(q), 0.045 * smooth(0, 0.3, i / 10)]);
  }
  ridge(bp, (u) => { const z = lerp(0.06, -0.27, u); const k = smooth(0.08, -0.04, z); return [['chest', 1 - k], ['hips', k]]; }, 6);
}

// distance from the dorsal line of the tail
const stripe = (() => {
  let g = 'float sd = 9.;', prev = [0, 0.46, -0.16];
  for (let i = 0; i <= 14; i++) {
    const t = lerp(0.14, 1, i / 14), q = add(TT.p(t), TT.y(t), TR(t));
    g += `{ vec3 a = ${v3(prev)}, ba = ${v3(sub(q, prev))}; sd = min(sd, length(p - a - ba * clamp(dot(p - a, ba) / dot(ba, ba), 0., 1.))); }`;
    prev = q;
  }
  return g;
})();
const back = `{ float k = fFill(q.x - .024) * step(.38, p.y) * (1. - step(.1, p.z)) * step(-.2, p.z) * (1. - mLeg);
  if (p.z < -.15) { ${stripe} k = max(k, fFill(sd - .03)); }
  col = mix(col, fPal(3, p.y), k); }`;

export default evo({
  id: 'vaporeon', size: 1.5, height: 0.98, radius: 0.48, center: 0.48, tris: 8500,
  base: { c: 0x6cc8f0, c2: 0x4aa8e0, lo: 0.0, hi: 0.7, spec: 0.08 },
  colors: { fluff: { c: 0xffffff, c2: 0xd4e0f0, lo: 0.3, hi: 0.6 }, ear: { c: 0xfff4c0, c2: 0xf0dc98 }, accent: { c: 0x2e5aa8, c2: 0x24488c } },
  shiny: { base: { c: 0xe0a0ec, c2: 0xc880dc }, ear: { c: 0xfff8d8, c2: 0xf4e4b0 }, accent: { c: 0x8a3c98, c2: 0x702c80 } },
  shinyEyes: { color: 0x3a1438, color2: 0xa04090, color3: 0x180818 },
  line: 0x1a2448, lineCol: [0x1e3c70, 0x5a2468], ao: 0xa8b0e0, glow: 0x80d8ff,
  glsl: skin({
    b: B, sheen: 0.7,
    body: `${back}
    { vec3 h = q - ${v3(HC)};
      // dark cap with a V on the forehead
      float edge = .062 + .7 * min(h.x, .055) - 1.3 * max(h.x - .055, 0.) * smoothstep(.11, .03, h.z);
      edge = max(edge, -.01) - 1.6 * max(-h.z - .01, 0.);
      float cap = fFill(edge - h.y) * step(-.15, h.y) * step(-.25, h.z);
      col = mix(col, fPal(3, p.y), cap); }`,
    ear: 'col = fPal(3, p.y);',
    fluff: `{ float s = abs(fract(vExt.x + .5) - .5); col = mix(uPal2[1], uPal[1], smoothstep(.1, .8, vExt.y)); col = mix(col, uPal2[1] * .7, fLine(s * .1, .003) * smoothstep(.2, .5, vExt.y) * .8); }`,
    extra: `{ float s = abs(fract(vExt.x + .5) - .5); col = mix(uPal2[2], uPal[2], smoothstep(0., .8, vExt.y)); col = mix(col, uPal2[2] * .65, fLine(s * .1, .003) * .8); }`,
    extra2: 'col = base;',
  }),
  build, parts,
  anim: anims({
    cute: 0.4, k: 1.0, cadence: 11, fx: true, breath: 2.5, hop: 0.8,
    poses: { cry: { aux: 0.6, hp: -0.35 }, wind: { twist: -0.3, tCurl: -0.6 }, strike: { twist: 0.3, tCurl: 0.6 } },
    fidgets: [
      // blow a few bubbles
      clip(2.6, [[0, {}], [0.25, { hp: -0.35, aux2: 0.9, mouth: 0.4, happy: 1, flap: 0.8, wag: 1 }], [0.7, { hp: -0.3, hr: 0.2, aux2: 0.8, mouth: 0.3, happy: 1, flap: 0.6, wag: 1 }], [1, {}]]),
    ],
  }),
  rig: rig({
    b: B, tail: TB, wag: 0.6, wagRate: 2.2, liftAmp: 0.5, earAmp: 0.6, flare: 0.1, lieEar: 0.9, lieSquash: 0.35,
    tailPose: (tail, c, st) => tail.forEach((b, i) => { b.rotation.y -= st.dn * UNCURL[i] * 0.75; }),
    extra: withMotes('bubble', 'chest', [[0.25, 0.35, 0.2], [-0.25, 0.35, 0.2], [0.3, 0.3, -0.5], [-0.22, 0.3, -0.2], [0.22, 0.3, -0.15]], { n: 16, size: 0.04, spread: 0.2, c0: [0.4, 0.9, 1.6], c1: [1.6, 2.0, 2.2], shiny: { c0: [1.3, 0.6, 1.5], c1: [2.2, 1.7, 2.2] } }),
  }),
});
