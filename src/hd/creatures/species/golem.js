import { f, v3 } from '../families/onix.js';
import { rockWalker, rockClips, handFrame, slitEyes } from '../families/golem.js';

// Golem: a boulder shell of fitted stone plates with a reptilian head and clawed limbs.
// Geometry is built offline by tools/bake/golem.mjs.

const C = [0, 0.52, -0.06], R = [0.45, 0.43, 0.42];
const HC = [0, 0.53, 0.37], HK = 1.3;
const H = (x, y, z) => [HC[0] + x * HK, HC[1] + y * HK, HC[2] + z * HK];
const HEAD = {
  HC, HK, EYE_L: [0.095, 0.035, 0.09], EN: [0.75, 0.2, 0.9], ES: 0.048,
  QUAD: [[-1.05, -0.1], [0.95, 0.62], [0.9, -0.35], [-0.6, -0.5]],
  CUT: [[0.3, -0.45], [0.95, -0.1]],
  lipY: (z) => -0.045 - z * 0.1,
  HINGE: [0, -0.05, -0.03],
};
const SH = [0.31, 0.56, 0.16], EL = [0.5, 0.52, 0.25], WR = [0.53, 0.69, 0.33];
const HIP = [0.25, 0.32, 0.06], KNEE = [0.33, 0.21, 0.16], ANK = [0.33, 0.08, 0.12];
const HAND = handFrame(EL, WR, [-0.35, 0.1, 1], 1.2);

function build(S) {
  S.bone('hips', 'root', C);
  S.bone('skull', 'hips', H(0, 0, -0.08));
  S.bone('maw', 'skull', H(...HEAD.HINGE));
  S.both(() => {
    S.bone('upperL', 'hips', SH); S.bone('lowerL', 'upperL', EL); S.bone('fistL', 'lowerL', WR);
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('pawL', 'calfL', ANK);
  });
  S.eyes({ at: [0, -50, 0], n: [0, 0, 1], w: 0.01, color: 0xd8261e, color2: 0xff6a40, white: 0xfffaf2 });
  S.mouth({ at: H(0, -0.08, 0.2), n: [0, 0, 1], none: true });
}

const face = slitEyes({ at: H(...HEAD.EYE_L), n: HEAD.EN, s: HEAD.ES * HK, depth: 0.6, quad: HEAD.QUAD, cut: HEAD.CUT, pupil: [-0.3, -0.02], pr: [0.4, 0.6], round: 0.25, line: 0.1, mood: -0.15, emote: 0.75, lift: 0.5 });

// vAux: x occlusion, y face mask, z curvature, w per-plate tint. vP0: x hide, y mouth, z claw, w dark seam.
const TONE = /* glsl */`{
  float hide = cLayer(vP0.x);
  vec4 n = rkNoise(p*1.5);
  vec3 stoneC = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y));
  stoneC *= mix(vec3(.95,.95,1.), vec3(1.05,1.04,1.0), smoothstep(.4,.6,n.r));
  stoneC *= mix(vec3(.9,.9,.96), vec3(1.08,1.07,1.03), vAux.w);
  float cv = (vAux.z-.5)*2.;
  stoneC *= 1. + smoothstep(.05,.7,cv)*.14*vec3(1.,.97,.92);
  stoneC = mix(stoneC, uPal[4], cLayer(vP0.w));
  vec3 hideC = mix(uPal2[1], uPal[1], smoothstep(uMat[1].z, uMat[1].w, p.y));
  hideC *= mix(vec3(1.), vec3(.8,.72,.76), smoothstep(.1,.8,-cv)*.6);
  col = mix(stoneC, hideC, hide);
  gMouth = cLayer(vP0.y); gIn = gMouth;
  vec3 h = (p - ${v3(HC)})/${f(HK)};
  float deep = smoothstep(-.02,.16,h.z);
  vec3 mc = mix(uPal[2]*.45, uPal[2]*1.1, deep);
  col = mix(col, mc, gMouth);
  float cl = cLayer(vP0.z);
  col = mix(col, uPal[3]*mix(.78,1.,vAux.w), cl);
  gSpec = cl*.25;
}`;

const SET = rockClips({
  battle: { dy: -0.03, pitch: 0.06, yaw: 0.1, hyaw: -0.1, hy: -0.04, hz: 0.06, hx: -0.03, angry: 0.45 },
  wind: { dz: -0.1, dy: -0.03, yaw: -0.45, pitch: -0.14, roll: 0.08, hyaw: 0.3, rx: 0.04, ry: 0.08, rz: -0.25, rtw: -0.4, lx: -0.02, ly: -0.25, lz: 0.15, ltw: -0.6, angry: 1, mouth: 0.4 },
  strike: { dz: 0.2, yaw: 0.35, pitch: 0.14, roll: -0.1, hyaw: -0.3, hp: -0.05, rx: -0.15, ry: -0.1, rz: 0.45, rreach: 1, rtw: -0.4, rbend: 0.2, lx: 0.02, ly: -0.25, lz: -0.1, rfz: 0.1, angry: 1, mouth: -0.5 },
  follow: { dz: 0.17, yaw: 0.4, mouth: 0.3, rx: -0.2, ry: -0.16 },
  inhale: { dy: 0.03, dz: -0.08, pitch: -0.25, hp: -0.3, hx: 0.04, hy: 0.12, hz: -0.12, el: 0.6, angry: 1, mouth: 0.1, glow: 0.4 },
  blast: { dy: -0.04, dz: 0.1, pitch: 0.16, hp: -0.12, hx: 0.02, hy: -0.18, hz: 0.3, reach: 0.6, tw: -0.4, bend: -0.5, angry: 1, mouth: 0.8, shake: 0.6, glow: 0.3 },
  settle: { dz: 0.08, pitch: 0.12, shake: 0.2 },
  crouch: { dy: -0.06, pitch: 0.15, tuck: 1, hx: -0.15, hy: -0.18, hz: 0.2, tw: -0.6, jaw: -0.5 },
  roar: { dy: 0.03, pitch: -0.16, hp: -0.25, hx: 0.06, hy: 0.1, hz: 0.0, angry: 1, mouth: 0.8, flex: 1 },
  strain: { dy: -0.06, hx: -0.06, hy: -0.22, hz: 0.18, pitch: 0.12, tw: -0.3, el: 0.4, angry: 1, glow: 0.5, shake: 0.5, flex: 1, tuck: 0.3 },
  hit: { dz: -0.13, dy: 0.02, pitch: -0.32, roll: 0.16, yaw: 0.2, hp: -0.3, hr: 0.25, hx: 0.08, hy: 0.02, hz: 0.15, hurt: 1, mouth: 0.5 },
  recover: { dz: -0.03, pitch: 0.1, roll: -0.06, hp: 0.1, angry: 0.8, blink: 0.4, hy: -0.1 },
  stagger: { down: 0.15, dy: -0.05, roll: -0.18, blink: 0.6, pitch: 0.1, hp: 0.3, hx: 0.04, hy: -0.35, hz: 0.1, mouth: -0.1 },
  ko: { down: 1, pitch: -0.8, roll: 0.35, yaw: 0.2, hp: 0.45, hr: 0.3, blink: 1, mouth: -0.1, hx: 0.1, hy: -0.2, hz: 0.1, tw: -0.6, fy: 0.05, fz: 0.08, fx: 0.06 },
  block: { dy: -0.07, pitch: 0.14, tuck: 0.7, hp: 0.15, hx: -0.14, hy: -0.16, hz: 0.25, reach: 0.8, tw: -0.3, angry: 0.9, blink: 0.25, glow: 0.2, jaw: -0.5 },
  cheer: { hop: 0.14, pitch: -0.16, hp: -0.25, hx: 0.05, hy: 0.15, hz: -0.04, el: 0.6, happy: 1, mouth: 0.5, blush: 1, fy: 0.03 },
  dip: { dy: -0.06, pitch: 0.1, hx: -0.02, hy: -0.1, hz: 0.06, happy: 1, mouth: 0.3, blush: 1 },
  tauntA: { roll: -0.12, yaw: 0.2, ly: 0.12, lx: -0.06, ry: -0.25, rz: 0.12, rtw: -0.8, hr: 0.2, angry: 0.5, mouth: 0.4, flex: 1, pitch: -0.12 },
  tauntB: { roll: 0.12, yaw: -0.2, ry: 0.12, rx: -0.06, ly: -0.25, lz: 0.12, ltw: -0.8, hr: -0.2, angry: 0.5, mouth: 0.4, flex: 1, pitch: -0.12 },
  stretch: { hx: 0.06, hy: 0.15, hz: -0.08, pitch: -0.2, hp: -0.3, el: 0.6 },
  fidgets: [
    // ducks into its shell and peeks out again
    [2.8, [[0.15, { tuck: 1, dy: -0.06, hx: -0.15, hy: -0.3, hz: 0.1, jaw: -0.5 }, 'out'], [0.5, { tuck: 1, dy: -0.06, hx: -0.15, hy: -0.3, hz: 0.1, jaw: -0.5 }], [0.65, { tuck: 0.4, dy: -0.04, hyaw: 0.4, hy: -0.2 }], [0.8, { tuck: 0.3, dy: -0.03, hyaw: -0.4, hy: -0.15 }]]],
    [2.0, [[0.2, { lfz: 0.05, lfy: 0.08, roll: 0.1 }], [0.32, { lfz: 0.05, dy: -0.04, shake: 0.8, angry: 0.6 }, 'in'], [0.5, { rfz: 0.05, rfy: 0.08, roll: -0.1 }], [0.62, { rfz: 0.05, dy: -0.04, shake: 0.8, angry: 0.6 }, 'in'], [0.8, { angry: 0.4 }]]],
  ],
});

export default rockWalker({
  bake: { C, R, SH, EL, WR, HIP, KNEE, ANK, HEAD, HAND },
  id: 'golem', size: 2.1, height: 0.98, center: 0.48, radius: 0.55, mouthBone: 'skull',
  base: { c: 0xa3a29a, c2: 0x82807e, lo: 0.1, hi: 1.0 },
  colors: { hide: { c: 0xbf9a80, c2: 0x9a7868, lo: 0.0, hi: 0.8 }, maw: 0xd8606a, claw: 0xf6f2ea, seam: 0x4a4546 },
  shiny: { base: { c: 0xb8925a, c2: 0x8a6a3c }, hide: { c: 0xd8cc9c, c2: 0xb0a478 }, seam: 0x5a3e22 },
  line: 0x3a2626, ao: 0x8c8090,
  glsl: TONE, glslFace: face,
  build,
}, {
  set: SET,
  skin: { form: 0.6, shadow: 0.45, sky: 0.12, model: 0.16, sweep: [-0.5, 1.5] },
  body: { c: C, r: [0.47, 0.45, 0.44] },
  arm: { rest: WR, axis: HAND.L, palm: HAND.P, pole: [0.6, -1, -0.4], reach: [0.04, -0.02, 0.14], pad: 0.08, grip: 0.1, gap: 0.2 },
  gait: { rate: 6.5, stride: 0.08, lift: 0.06, sway: 0.08 },
  head: { tuck: 0.22, rest: 0.5, gape: 0.6 },
});
