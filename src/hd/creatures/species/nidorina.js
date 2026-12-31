import { add, mix, f, v2, field, palette, maw, tail, horn, frame, mittClaws, thorn, ear, skinGLSL, nidoEye, nostrils, bipedAnim, bipedRig, nido } from '../families/nido.js';

// Nidorina: a stout, half-upright bruiser with tufted dish ears, fangs and a spiked back.

const HC = [0, 0.64, 0.2];
const SH = [0.17, 0.45, 0.07], EL = [0.25, 0.37, 0.11], WR = [0.25, 0.29, 0.2];
const HIP = [0.16, 0.27, -0.12], KNEE = [0.215, 0.17, -0.05], ANK = [0.215, 0.065, -0.13];
const THIGH = [0.215, 0.21, -0.12];
const TAIL = { pts: [[0, 0.29, -0.22], [0, 0.28, -0.36], [0, 0.29, -0.48], [0, 0.32, -0.58], [0, 0.36, -0.66]], r: [0.15, 0.115, 0.08, 0.048, 0.014] };
const HAND = frame(WR, [0.0, -0.6, 0.8], [0.4, 0.8, 0.5]);

const EAR = ear({
  at: [0.13, 0.73, 0.17], x: [0.78, 0.42, -0.48], n: [0.5, 0.05, 0.85], scale: 1.0,
  center: [0.16, 0.02], rim: 0.026, depth: 0.05, thick: 0.018, bend: 0.05, cup: 0.015,
  outline: [[-0.04, -0.02], [0.0, 0.08], [0.06, 0.15], [0.14, 0.185], [0.23, 0.18], [0.3, 0.13], [0.33, 0.05], [0.32, -0.04], [0.28, -0.11], [0.2, -0.14], [0.11, -0.135], [0.04, -0.1], [-0.02, -0.06]],
  tufts: [
    { a: 0.8, len: 0.12, w0: 0.28, w1: 0.6, skew: -0.25 },
    { a: 0.12, len: 0.085, w0: 0.28, w1: 0.32, skew: -0.15 },
  ],
  prongs: [{ from: [-0.03, 0.0], to: [0.07, 0.27], r: 0.036, bend: [-0.03, 0.03], flat: 0.85 }],
});

const MAW = maw({
  hinge: [0.61, 0.22], cz: 0.27, sx: 1.1, y: 0.56, end: 1.5, smile: 0.035, hook: 0.012,
  bumps: [[0.2, 0.17, 0.014], [0.5, 0.15, 0.01]],
  open: 0.5, low: [0.41, 0.48], chinZ: [0.2, 0.3], hold: 0.85, line: 0.0032, tongueT: 0.018,
});

const SPOTS = [ // z, y, radii, tilt, minX
  [-0.14, 0.44, 0.022, 0.03, 0.3, 0.12],
  [-0.16, 0.25, 0.045, 0.055, -0.2, 0.22],
  [-0.11, 0.15, 0.02, 0.024, 0.4, 0.22],
];
const spot = ([z, y, a, b, r, mx]) => `sd = min(sd, max(cTri(cRot(${f(r)}) * (q.zy - ${v2(z, y)}), ${v2(-a * 0.6, b * 0.5)}, ${v2(a * 0.6, b * 0.4)}, ${v2(0.1 * a, -b * 0.6)}) - ${f(a * 0.5)}, ${f(mx)} - q.x));`;

const body = /* glsl */`
  float sd = 1.;
  ${SPOTS.map(spot).join('\n  ')}
  col = mix(col, fPal(4, p.y), fFill(sd));
  vec3 bc = q - vec3(0., .22, .0);
  float belly = cEll(vec2(bc.x, bc.y), vec2(.22, .17));
  belly = cSmin(belly, max(q.x - .16, max(bc.y, -.25 - bc.z)), .04);
  belly = max(belly, -.22 - bc.z + bc.y * .6);
  belly = max(belly, (.5 - vP0.x) * .08);
  float bm = fFill(belly);
  col = mix(col, fPal(3, p.y) * mix(.9, 1., smoothstep(0., .03, -belly)), bm);
  gSheen = mix(gSheen, .2, bm);`;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.3, -0.12]);
  S.ball([0, 0.31, -0.13], [0.23, 0.21, 0.23]);
  S.ball([0, 0.27, -0.02], [0.21, 0.18, 0.2], { k: 0.08 });
  S.bone('chest', 'hips', [0, 0.38, -0.05]);
  S.ball([0, 0.43, 0.0], [0.21, 0.19, 0.2], { k: 0.1 });
  S.ball([0, 0.49, -0.08], [0.18, 0.15, 0.18], { k: 0.1 });
  S.bone('head', 'chest', [0, 0.56, 0.12]);
  S.limb([0, 0.47, 0.04], [0, 0.6, 0.15], 0.16, 0.14, { k: 0.08, bone: 'chest', bone2: 'head' });
  S.ball(HC, [0.195, 0.175, 0.18], { k: 0.07 });
  S.ball([0, 0.69, 0.23], [0.155, 0.14, 0.15], { k: 0.06 });
  S.both(() => S.ball([0.1, 0.59, 0.25], [0.1, 0.1, 0.13], { k: 0.06 }));
  // muzzle sloping down from the brow
  S.limb([0, 0.68, 0.27], [0, 0.615, 0.42], 0.13, 0.07, { k: 0.07 });
  S.ball([0, 0.605, 0.425], [0.08, 0.058, 0.065], { k: 0.04 });
  S.both(() => S.ball([0.06, 0.59, 0.36], [0.085, 0.055, 0.1], { k: 0.05 }));
  // lower jaw
  S.limb([0, 0.535, 0.26], [0, 0.53, 0.38], 0.12, 0.068, { k: 0.03, flat: 0.75 });
  const F = field(S);
  S.F = F;

  // back spikes
  S.both(() => {
    const b = F.out([0, 0.44, -0.1], [0.6, 0.6, -0.5]);
    horn(S, b, [0.55, 0.65, -0.5], 0.17, 0.08, { bone: 'chest', tip: 0.014 });
    const c = F.out([0, 0.38, -0.2], [0.55, 0.35, -0.8]);
    horn(S, c, [0.5, 0.45, -0.75], 0.09, 0.05, { bone: 'hips', tip: 0.012 });
  });

  tail(S, TAIL);
  S.both(() => {
    EAR.bones(S);
    S.with({ group: 'leg', color: 'limb' }, () => {
      S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('pawL', 'calfL', ANK);
      S.ball(THIGH, [0.11, 0.165, 0.15], { bone: 'thighL', k: 0.04, rot: [-0.2, 0, 0] });
      S.limb(add(KNEE, [0, -0.02, -0.05]), ANK, 0.095, 0.072, { bone: 'calfL', k: 0.04 });
      S.ball(add(ANK, [0, -0.03, 0.035]), [0.075, 0.042, 0.09], { bone: 'pawL', k: 0.025 });
    });
  });
  S.shell({ tris: 1800, group: 'arm', color: 'limb' }, () => S.both(() => {
    S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', WR);
    S.limb(add(SH, [-0.06, 0.01, -0.01]), SH, 0.06, 0.08, { bone: 'armL' });
    S.ball(mix(SH, EL, 0.3), [0.088, 0.088, 0.092], { bone: 'armL', k: 0.02 });
    S.limb(SH, EL, 0.08, 0.07, { bone: 'armL' });
    S.limb(EL, WR, 0.068, 0.058, { bone: 'foreL', k: 0.012 });
    S.ball(HAND.at(0, 0, 0.015), [0.058, 0.05, 0.05], { bone: 'handL', dir: HAND.F, up: HAND.U, k: 0.02 });
  }));

  const E = nidoEye(S, F, {
    from: [0, 0.665, 0.26], dir: [0.64, 0.02, 0.77], front: 0.25, w: 0.054, h: 0.046, tilt: -0.3, anger: 0.35,
    color: 0xd8283a, color2: 0xff7a6a, color3: 0x6a0c20, iris: [0.72, 1.3], look: [-0.12, 0.0], pupil: [0.3, 0.5],
  });
  def.glslFace = nostrils(F.out([0, 0.61, 0.41], [0.4, 0.15, 1]), [0.004, 0.009], 0.6) + E;
}

function parts(P, S) {
  const F = S.F;
  P.both(() => {
    EAR.build(P);
    mittClaws(P, HAND, { reach: 0.05, spread: 0.032, len: 0.04, r: 0.016, fan: 0.35 });
    for (const s of [-1, 0, 1]) {
      P.claw(add(ANK, [s * 0.04, -0.04, 0.11 - Math.abs(s) * 0.015]), [s * 0.3, -0.2, 1], s ? 0.035 : 0.05, s ? 0.02 : 0.03, { w: 'pawL', curl: 0.12, nu: 8, nv: 5, wide: s ? 1 : 1.3 });
    }
    const fp = MAW.lip(F, 0.62, 0.0, -0.013);
    thorn(P, fp, [0.15, -1, 0.12], 0.05, 0.021, { w: 'head', up: [0.7, 0, 0.7], flat: 0.7, sink: 0.012, pow: 0.7 });
  });
}

export default nido({
  id: 'nidorina', size: 1.35, height: 1.0, radius: 0.45, center: 0.48,
  res: 0.0055, tris: 8000, floor: 0, skinSoft: 0.03,
  base: { c: 0xb4d4ec, c2: 0x9cc0e0, lo: 0.0, hi: 0.8 },
  colors: palette({
    belly: { c: 0xe4e8f0, c2: 0xc8d0e0, lo: 0.1, hi: 0.4 }, seam: { c: 0x4c58b0, c2: 0x44509e, lo: 0, hi: 0.5 },
    deep: { c: 0x4a4cb0, c2: 0x3c3c98 }, lite: { c: 0x6aa8e0, c2: 0x5088cc },
  }),
  shiny: { base: { c: 0xf0a8dc, c2: 0xdc8ccc }, belly: { c: 0xf8e0f0, c2: 0xe8c0dc }, seam: { c: 0x9a2c88, c2: 0x842478 }, deep: { c: 0x4e7a48, c2: 0x3e683c }, lite: { c: 0xa0c860, c2: 0x80ac48 } },
  line: 0x2a2448, lineCol: [0x3c4c78, 0x6a3478], ao: 0xb0b0e0, glow: 0xd8a0ff,
  shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xf0f0ff },
  glsl: skinGLSL({ inner: 'nBox(cRot(-.35) * (e - vec2(.14, .0)), vec2(.1, .075), .05)', body }),
  maw: MAW, mouthAt: [0, 0.56, 0.48], tail: TAIL,
  build, parts,
  anim: bipedAnim({ hop: 0.14, cadence: 12, energy: 1 }),
  rig: bipedRig({ stride: 0.08, lift: 0.06, arm: { fw: 1.2, up: 0.9 } }),
});
