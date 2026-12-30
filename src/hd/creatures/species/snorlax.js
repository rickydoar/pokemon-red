// Snorlax: a vast, drowsy bear. Stands and waddles in battle; the `sleep` clip drops it
// into the seated sprawl it blocks roads with and holds there, breathing, until woken.
//   c.play('sleep')  loops until another clip plays. Right after spawning, or with { snap: true },
//                    it starts already seated.
//   c.play('wake')   (or 'stop', 'idle') gets back up.
import * as THREE from 'three';
import { shader } from '../../shared.js';
import { add, sub, mul, mix, norm, clamp, lerp, smooth, damp, f, v2, TAU, field, mouth, rot, pivotAbout, basis, skin, blob,
  claw, channels, jiggle, beast } from '../families/rhydon.js';

const HC = [0, 0.745, 0.085];
const SH = [0.23, 0.6, -0.02], EL = [0.37, 0.55, 0.0], WR = [0.48, 0.47, 0.04];
const FOOT = [0.22, 0.0, 0.06]; // sole center in the standing pose
const FYAW = 0.3;
const FR = [0.125, 0.1, 0.145]; // foot half width, height, half length
const FX = [Math.cos(FYAW), 0, -Math.sin(FYAW)], FZ = [Math.sin(FYAW), 0, Math.cos(FYAW)];
const footPt = (x, y, z) => add(add(add(FOOT, FX, x), [0, y, 0]), FZ, z);
const ANK = footPt(0, 0.07, -0.03);
const ARMDIR = norm(sub(WR, EL));
const [AX, AY] = basis(ARMDIR, [0.6, 0.8, 0.3]);
const handPt = (a, x, y) => add(add(add(WR, ARMDIR, a), AX, x), AY, y);

function build(S, def) {
  S.bone('hips', 'root', [0, 0.32, 0]);
  S.bone('chest', 'hips', [0, 0.5, -0.01]);
  S.bone('head', 'chest', [0, 0.66, 0.02]);

  // pear-shaped trunk
  S.ball([0, 0.33, 0.0], [0.4, 0.27, 0.33], { bone: 'hips' });
  S.ball([0, 0.3, 0.07], [0.34, 0.235, 0.28], { bone: 'hips', k: 0.08 });
  S.ball([0, 0.24, -0.04], [0.33, 0.16, 0.27], { bone: 'hips', k: 0.1 });
  S.ball([0, 0.5, -0.03], [0.33, 0.2, 0.27], { bone: 'chest', k: 0.12 });
  S.ball([0, 0.58, -0.04], [0.3, 0.11, 0.2], { bone: 'chest', k: 0.08 });
  S.both(() => S.ball([0.22, 0.585, -0.03], [0.12, 0.1, 0.12], { bone: 'chest', k: 0.06 }));
  // head, sunk into the shoulders
  S.with({ bone: 'head' }, () => {
    S.ball(HC, [0.235, 0.165, 0.19], { k: 0.025 });
    S.ball(add(HC, [0, -0.05, 0.04]), [0.215, 0.115, 0.17], { k: 0.05 });
    S.ball(add(HC, [0, 0.06, -0.01]), [0.16, 0.135, 0.165], { k: 0.06 });
    S.ball(add(HC, [0, 0.0, -0.1]), [0.2, 0.15, 0.15], { k: 0.06 });
    S.both(() => {
      S.limb(add(HC, [0.125, 0.06, -0.01]), add(HC, [0.215, 0.19, -0.02]), 0.105, 0.022, { k: 0.03, flat: 0.72, up: [0.2, 0, 1] });
    });
  });
  const F = field(S);

  S.both(() => {
    // haunch
    S.ball([0.23, 0.19, 0.0], [0.13, 0.12, 0.15], { bone: 'hips', k: 0.06 });
    S.bone('footL', 'hips', ANK);
  });
  S.shell({ res: 0.006, tris: 3200, color: 'arm', group: 'arm' }, () => S.both(() => {
    S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', WR);
    S.tube([add(SH, [-0.08, 0.0, 0]), SH, mix(SH, EL, 0.5), EL, mix(EL, WR, 0.5), WR], [0.08, 0.105, 0.115, 0.108, 0.096, 0.08],
      { bones: ['armL', 'armL', 'armL', 'foreL', 'foreL'], k: 0.03, inner: 0.02 });
    S.ball(handPt(0.035, 0, 0), [0.086, 0.064, 0.072], { bone: 'handL', dir: ARMDIR, up: AY, k: 0.03 });
  }));

  const eyeAt = F.out(add(HC, [0.098, -0.005, 0]), [0, 0, 1]);
  const mAt = F.out(add(HC, [0, -0.078, 0]), [0, 0, 1]);
  S.eyes({ at: [0, -50, 0], n: [0, 0, 1], w: 0.01, h: 0.01 });
  const M = mouth(S, {
    at: mAt, w: 0.08, open: 0.058, line: 0.004, round: 0.7, lift: 0.2, inside: 0x8a3038, tongue: 0xf09088,
    coords: `m = vec2(p.x, p.y - ${f(mAt[1])}); gate = step(${f(mAt[2] - 0.08)}, p.z);`,
    curve: '.018 * t * t * (1. - 1.8 * uEye.y)',
    inner: `inner = mix(inner, vec3(.97, .95, .9), cFill(cTri(vec2(abs(m.x), s), vec2(MW * .5, lo - .004), vec2(MW * .78, lo - .004), vec2(MW * .64, lo + .026 * min(op * 1.5, 1.)))));`,
    over: `{ float fang = cTri(vec2(abs(m.x), s), vec2(MW * .5, -.001), vec2(MW * .8, -.001), vec2(MW * .66, .024)) - .0008;
      float shut = (1. - ok) * gate; col = mix(col, uLine, cFill(fang - .0026) * shut * .9); col = mix(col, vec3(.97, .95, .9), cFill(fang) * shut); }`,
  });
  def.glslFace = M + /* glsl */`{
    vec2 e = q.xy - ${v2(eyeAt[0], eyeAt[1])};
    if (p.z > ${f(eyeAt[2] - 0.07)} && length(e) < .1) {
      float ang = uEye.y, hap = uEye.z, hurt = uEye.w, wide = uEye2.z, doze = uEye2.w;
      float bl = 1. - smoothstep(0., .04, length((e - vec2(.035, -.04)) * vec2(.8, 1.3)));
      col = mix(col, vec3(1., .3, .22), bl * .4 * uFace.y);
      vec3 ink = uLine * .7;
      float calm = (1. - step(.5, max(hap, hurt))) * (1. - step(.5, wide));
      vec2 r = cRot(.42 * ang) * e;
      float w = .052, x = clamp(r.x / w, -1., 1.), bow = 1. - x * x;
      float sag = mix(.011, .004, ang) + doze * .006;
      float ln = max(abs(r.y + bow * sag - sag * .5) - .0048 * (.4 + .6 * bow), abs(r.x) - w);
      col = mix(col, ink, fFill(ln) * calm);
      // startled: small round eyes
      float op = step(.5, wide) * (1. - step(.5, max(hap, hurt)));
      col = mix(col, ink, fFill(cEll(e, vec2(.013, .017))) * op);
      gGlint = fFill(length(e - vec2(.004 * side, .007)) - .0045) * op; col = mix(col, vec3(1.), gGlint);
      float hx = clamp(e.x / .036, -1., 1.);
      col = mix(col, ink, fFill(max(abs(e.y - ((1. - hx * hx) * .026 - .012)) - .0052 * (1. - .5 * hx * hx), abs(e.x) - .036)) * step(.5, hap));
      float hd = min(fStroke(e, vec2(.026, .022), vec2(-.024, 0.), .0035, .0055), fStroke(e, vec2(.026, -.022), vec2(-.024, 0.), .0035, .0055));
      col = mix(col, ink, fFill(hd) * step(.5, hurt) * (1. - step(.5, hap)));
    }
  }`;
}

function parts(P) {
  P.both(() => {
    // five small hand claws
    for (let i = 0; i < 5; i++) {
      const a = lerp(-1.25, 1.25, i / 4), sx = Math.sin(a), cz = Math.cos(a);
      const at = handPt(0.035 + cz * 0.062, sx * 0.078, -0.022);
      claw(P, at, norm(add(add(mul(ARMDIR, 0.5 + cz * 0.6), AX, sx * 0.7), AY, -0.45)), 0.042, 0.017, { w: 'handL', hook: mul(AY, -1), nu: 8, nv: 5 });
    }
    // foot: a domed oval with a flat sole
    const rings = [[0, 0], [0.3, 0], [0.55, 0], [0.7, 0], [0.86, 0.02], [0.96, 0.1], [1, 0.25], [0.99, 0.45], [0.93, 0.65], [0.8, 0.82], [0.6, 0.94], [0.33, 1], [0, 1.02]];
    skin(P, 24, rings.length - 1, (u, v, i, j) => {
      const [r, h] = rings[j], a = u * TAU, c = Math.cos(a), s = Math.sin(a);
      const egg = 1 + 0.08 * s; // broader at the toes
      const x = c * r * FR[0] * egg, z = s * r * FR[2];
      const y = h * FR[1] * (1 - 0.25 * s * r);
      const pad = (Math.hypot(x / (FR[0] * 0.56), (z + 0.025) / (FR[2] * 0.56)) - 1) * 0.07 + (j > 4 ? 0.05 : 0);
      return { p: footPt(x, y, z), w: 'footL', ext: [x, z, pad, 2], ao: 0.85 + 0.15 * smooth(0.2, 0.8, h) };
    }, footPt(0, 0.04, 0), { wrap: true });
    // ankle stub that bridges foot and haunch when seated
    blob(P, footPt(0, 0.1, -0.03), [0.1, 0.09, 0.11], { w: 'footL', part: 3, nu: 12, nv: 7, ao: 0.8 });
    for (const a of [-0.62, 0, 0.62]) {
      const d = norm(add(mul(FZ, Math.cos(a * 0.6)), FX, Math.sin(a * 0.6)));
      const at = footPt(Math.sin(a) * FR[0] * 1.0, 0.04, Math.cos(a) * FR[2] * 0.93);
      claw(P, at, norm(add(d, [0, -0.12, 0])), 0.062, 0.033, { w: 'footL', curl: 0.1, nu: 10, nv: 5 });
    }
  });
}

const GLSL = /* glsl */`{
  vec3 fur = fPal(0, p.y);
  gSheen = .35;
  if (vExt.w > 2.5) {
    col = fur;
  } else if (vExt.w > 1.5) {
    col = mix(uPal[2], uPal2[2], smoothstep(.0, -.12, vExt.y) * .6);
    float pad = cFill(vExt.z);
    col = mix(col, mix(uPal[3], uPal2[3], smoothstep(.02, -.08, vExt.y)), pad);
  } else if (vExt.w > .5) {
    col = mix(uPal2[4], uPal[4], smoothstep(.15, .6, vExt.y)); gSheen = 1.; gSpec = .12;
  } else if (cLayer(vP0.x) > .5) {
    col = fur;
  } else {
    // face mask: two lobes meeting in a widow's peak
    vec2 h = (q.xy - ${v2(0, HC[1])}) / 1.15;
    float lobe = cEll(h - vec2(.0, -.045), vec2(.18, .115));
    float brow = cEll(cRot(.35) * (h - vec2(.085, .0)), vec2(.095, .088));
    float face = cSmin(lobe, brow, .025);
    float peak = h.x * .62 - (h.y - .028) * .78; // V notch
    face = fSmax(face, -peak, .006);
    face = fSmax(face, (${f(HC[2] - 0.02)} - p.z) + (h.y + .04) * (h.y + .04) * 6., .03);
    // belly
    vec2 b = vec2(q.x, p.y - .345);
    float belly = cEll(b * vec2(1. + .14 * clamp(b.y / .3, 0., 1.), 1.), vec2(.335, .295));
    belly = max(belly, -.02 - p.z);
    float d = min(face, belly);
    float k = fFill(d);
    vec3 cream = fPal(2, p.y);
    cream *= mix(vec3(.93, .88, .84), vec3(1.), smoothstep(0., .05, -d));
    // soft crease under the chin
    float chin = cEll(h - vec2(.0, -.045), vec2(.18, .118));
    float under = step(h.y, -.07) * step(${f(HC[2])}, p.z);
    cream *= 1. - .16 * under * (1. - smoothstep(0., .05, chin)) * step(0., chin);
    cream = mix(cream, uLine * 2., fLine(chin, .0022) * under * .5);
    col = mix(fur, cream, k);
    gSheen = mix(.35, .2, k);
  }
}`;

// ---------- animation ----------
// sit: drop onto the rump with soles forward. doze: asleep. pat: hands on the belly. tuck: arms in.
const A = channels({ sit: 'aux', doze: 'aux2', pat: 'fold', tuck: 'flap', lie: 'beat' });
const crouch = { hy: -0.03, lean: 0.15, hp: 0.1, sq: 0.08, up: -0.2, fw: 0.3 };
const roar = { lean: -0.18, hp: -0.3, sq: -0.05, up: 0.9, fw: 0.3, mouth: 1.2, angry: 0.8 };
const wind = { hz: -0.06, hy: -0.03, lean: -0.3, hp: -0.1, sq: 0.08, up: 0.7, fw: -0.3, angry: 1, mouth: 0.4 };
const slam = { hz: 0.14, y: 0.07, lean: -0.25, hp: 0.15, sq: -0.06, up: 0.8, fw: -0.5, angry: 1, mouth: 1.1, fz: 0.06, fy: 0.04 };
const slam2 = { hz: 0.12, hy: -0.03, lean: 0.05, hp: 0.1, sq: 0.1, up: 0.4, fw: 0.2, angry: 1, mouth: 0.6, fzL: 0.06 };
const inhale = { hz: -0.04, lean: -0.25, hp: -0.25, sq: -0.04, puff: 1, up: 0.5, fw: -0.2, angry: 0.8, mouth: 0.3, glow: 0.3 };
const exhale = { hz: 0.05, hy: -0.02, lean: 0.22, hp: -0.2, sq: 0.03, up: 0.3, fw: -0.6, angry: 1, mouth: 1.3, glow: 0.4, shake: 0.5, fzL: 0.05, fzR: -0.03 };
const hit = { z: -0.06, hz: -0.03, lean: -0.25, hp: -0.25, hr: 0.15, sq: 0.12, up: 0.7, fw: 0.4, hurt: 1, mouth: 0.8 };
const cheer = { y: 0.1, sq: -0.07, lean: -0.1, hp: -0.2, up: 1.2, fw: 0.2, happy: 1, mouth: 1, blush: 1, fy: 0.03 };
const land = { hy: -0.03, sq: 0.12, up: 0.5, happy: 1, mouth: 0.6, blush: 1 };
const ko = { down: 1, sit: 1, lie: 0.75, hp: 0.15, hr: 0.4, hyaw: 0.3, up: 0.9, fw: -0.1, mouth: 0.7, hurt: 1 };
const guard = { hy: -0.03, lean: 0.15, hp: 0.2, sq: 0.08, up: 0.0, fw: 1.0, tuck: 0.6, angry: 0.8 };
const charge = { hy: -0.03, lean: 0.12, hp: 0.1, sq: 0.06, up: 0.2, fw: 0.7, tuck: 0.5, angry: 1, glow: 0.4, shake: 0.4, fx: 0.03 };
const asleep = { sit: 1, lie: 0.42, doze: 1, hp: 0.12, hr: 0.14, up: -0.05, fw: 0.2 };

const SLEEP = 4.2; // one breath
const anim = {
  plan: 'biped', fall: 'none', headAmp: 0.7, stride: 0, lift: 0, cadence: 7, waddle: 0.12, squash: 0.7, energy: 0.6, breath: 1.8, reach: 0.8,
  battle: A.stance({ hy: -0.01, lean: 0.06, hp: -0.05, up: 0.25, fw: 0.5, angry: 0.5, fzL: 0.03, fzR: -0.03 }),
  windup: A.stance({ ...wind, hz: -0.04 }), strike: A.stance({ ...slam, y: 0, hz: 0.08, fy: 0 }),
  ...A.clips({
    // lands heavily, yawns and roars
    intro: [1.6, [[0, { y: 0.25, sq: -0.08, up: 0.8, fy: 0.03 }], [0.16, { y: 0, up: 0.6 }, 'in'], [0.26, { ...crouch, sq: 0.2, shake: 0.6 }, 'out'], [0.4, { ...crouch, angry: 0.6 }],
      [0.56, { ...roar, shake: 0.6 }, 'back'], [0.84, { ...roar, shake: 0.3, hr: 0.1 }], [1, {}]]],
    // belly-first body slam
    attack: [0.85, [[0, {}], [0.3, wind, 'out'], [0.48, slam, 'snap'], [0.64, slam2, 'out'], [0.78, { ...slam2, sq: 0.02, hz: 0.1 }], [1, {}]]],
    shoot: [1.1, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.8, { ...exhale, hz: 0.03, shake: 0.3 }], [1, {}]]],
    charge: [1.2, [[0, {}], [0.25, charge, 'out'], [0.82, { ...charge, hy: -0.04, mouth: 0.5, glow: 0.9, shake: 1, up: 0.35 }], [1, {}]]],
    hit: [0.65, [[0, { ...hit, sq: 0.18 }], [0.2, hit, 'out'], [0.55, { hz: -0.01, lean: 0.1, hp: 0.1, angry: 0.7, sq: 0.03 }], [1, {}]]],
    faint: [1.5, [[0, hit], [0.2, { ...hit, hurt: 1, roll: 0.06, wide: 0 }, 'out'], [0.42, { sit: 1, sq: 0.12, hp: 0.25, up: 0.2, hurt: 1, mouth: 0.3 }, 'in'],
      [0.55, { sit: 1, lie: 0.1, hp: 0.2, hr: -0.15, up: 0.1, hurt: 1, mouth: 0.3 }, 'out'], [0.8, { ...ko, sq: 0.1 }, 'in'], [0.9, { ...ko, lie: 0.68, y: 0.015 }, 'out'], [1, ko]]],
    guard: [1.0, [[0, {}], [0.2, { ...guard, glow: 0.35, sq: 0.12 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.7, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hr: 0.15 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: -0.15 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    // pats its belly
    taunt: [1.6, [[0, {}], [0.18, { pat: 1, lean: -0.12, hp: -0.15, mouth: 0.6, happy: 1 }, 'out'], [0.3, { pat: 1, upL: 0.25, lean: -0.12, hp: -0.15, mouth: 0.6, happy: 1 }],
      [0.4, { pat: 1, sq: 0.06, lean: -0.1, hp: -0.1, mouth: 0.8, happy: 1 }, 'in'], [0.52, { pat: 1, upR: 0.25, lean: -0.12, hp: -0.15, mouth: 0.6, happy: 1 }],
      [0.62, { pat: 1, sq: 0.06, lean: -0.1, hp: -0.1, mouth: 0.8, happy: 1 }, 'in'], [0.82, { pat: 1, lean: -0.12, hp: -0.15, hr: 0.15, mouth: 0.5, happy: 1 }], [1, {}]]],
    // held forever; the rig supplies the breathing loop
    sleep: [SLEEP, [[0, asleep], [1, asleep]], { hold: true, loop: true }],
    wake: [1.4, [[0, asleep], [0.2, { sit: 1, lie: 0.2, wide: 1, up: 0.6, hp: -0.1, sq: -0.05 }, 'out'], [0.45, { sit: 1, wide: 1, up: 0.4, mouth: 0.5 }], [0.7, { ...crouch, angry: 0.8, up: 0.3 }], [1, {}]]],
  }),
  fidgets: [
    // enormous yawn and stretch
    A.clip(3.2, [[0, {}], [0.25, { lean: -0.15, hp: -0.3, up: 1.3, fw: 0.1, mouth: 1.3, sq: -0.05 }], [0.6, { lean: -0.18, hp: -0.32, up: 1.4, fw: 0.1, mouth: 1.2, sq: -0.05, shake: 0.15 }], [0.8, { hp: 0.05, mouth: 0.2 }], [1, {}]]),
    // rubs its belly
    A.clip(3.0, [[0, {}], [0.2, { pat: 1, hp: 0.25 }], [0.35, { pat: 1, hp: 0.25, upL: 0.15, upR: -0.1 }], [0.5, { pat: 1, hp: 0.25, upL: -0.1, upR: 0.15, mouth: 0.3 }], [0.65, { pat: 1, hp: 0.25, upL: 0.15, upR: -0.1 }], [0.8, { pat: 1, hp: 0.2 }], [1, {}]]),
    // nods off and jerks awake
    A.clip(3.4, [[0, {}], [0.4, { hp: 0.4, lean: 0.1, up: -0.3, doze: 0.6, mouth: 0.25 }], [0.7, { hp: 0.5, lean: 0.14, up: -0.35, doze: 1, mouth: 0.4 }], [0.76, { hp: -0.15, wide: 1, up: 0.4, y: 0.03 }, 'snap'], [0.88, { wide: 1 }], [1, {}]]),
    // smacks its lips
    A.clip(2.2, [[0, {}], [0.2, { hr: 0.2, mouth: 0.5 }], [0.35, { hr: 0.2 }], [0.5, { hr: 0.22, mouth: 0.5 }], [0.65, { hr: 0.2 }], [0.8, { hr: 0.15, mouth: 0.4 }], [1, {}]]),
  ],
};

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4();
const SIT_AT = [0.36, 0.15, 0.27]; // sole center when seated

function rig(ctx) {
  const { B } = ctx, lag = jiggle(90, 7);
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1, foot = B['foot' + s];
    const sole = new THREE.Vector3(FOOT[0] * sg, FOOT[1], FOOT[2]).sub(foot.userData.bind);
    // seated: sole faces forward and a little outward, toes up
    const fwd0 = new THREE.Vector3(FZ[0] * sg, 0, FZ[2]), up0 = new THREE.Vector3(0, 1, 0);
    const m0 = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up0, fwd0), up0, fwd0);
    const n1 = new THREE.Vector3(0.35 * sg, 0.3, 1).normalize(); // sole normal
    const up1 = n1.clone().negate(), f1 = new THREE.Vector3(0.3 * sg, 1, 0); f1.addScaledVector(up1, -f1.dot(up1)).normalize();
    const m1 = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up1, f1), up1, f1);
    const sitQ = new THREE.Quaternion().setFromRotationMatrix(_m.multiplyMatrices(m1, m0.invert()));
    return { s, sg, i, foot, sole, sitQ, arm: B['arm' + s], fore: B['fore' + s], hand: B['hand' + s] };
  });
  const st = (ctx.snore = { sit: 0, lie: 0, doze: 0, snap: true, waking: false });
  return (c) => {
    const { o, t, dt, mv, gait, u, pivot } = c;
    const ch = (k) => clamp(A.ch(o, k), 0, 1.2);
    // ease in and out of the sprawl so waking and dozing off never pop
    const ease = (k, v, r) => (st[k] = st.snap ? v : damp(st[k], v, r, dt));
    const sit = ease('sit', clamp(ch('sit'), 0, 1), c.clip === 'sleep' || c.clip === 'wake' || st.waking ? 7 : 30);
    const lie = ease('lie', clamp(ch('lie'), 0, 1), c.clip === 'sleep' || st.waking ? 6 : 30);
    const doze = ease('doze', clamp(ch('doze'), 0, 1), 6);
    st.snap = false; if (st.waking && sit < 0.02) st.waking = false;
    const stand = 1 - sit, pat = clamp(ch('pat'), 0, 1), tuck = clamp(ch('tuck'), 0, 1);
    const [jy, jx] = lag(o, dt);

    // breathing: slow and deep asleep
    const ph = (t / SLEEP) * TAU, br = Math.sin(ph);
    const idle = Math.sin(t * 1.8);
    const swell = 1 + lerp(idle * 0.008, br * 0.035, doze) + o.puff * 0.04 + jy * 0.06;
    B.hips.scale.setScalar(swell);
    B.chest.scale.setScalar(1 / swell + (swell - 1) * 0.4);

    // trunk
    const g = Math.sin(gait), gc = Math.cos(gait);
    const h = B.hips, r = h.userData.rest;
    const drop = clamp(-o.hy, -0.03, 0.035);
    h.position.set(r.x + o.hx, r.y - drop * stand - 0.065 * sit + Math.abs(gc) * 0.012 * mv * stand, r.z + clamp(o.hz, -0.08, 0.14));
    h.rotation.set(o.lean * 0.25 * stand - 0.12 * sit, o.twist * 0.3, o.side * 0.4 + g * 0.05 * mv);
    B.chest.rotation.set(o.lean * 0.6 * (1 - sit * 0.5) + br * -0.03 * doze, o.twist * 0.6, o.side * 0.5);
    B.head.rotation.set(clamp(B.head.rotation.x, -0.35, 0.4) - br * 0.05 * doze, clamp(B.head.rotation.y, -0.6, 0.6), B.head.rotation.z + Math.sin(ph * 0.5) * 0.04 * doze);
    B.head.scale.setScalar(1 / (swell * B.chest.scale.x));
    B.chest.rotation.z += jx * 0.05;

    for (const S of sides) {
      const { sg, s, i } = S, up = o['up' + s], fw = o['fw' + s];
      // arms hang out to the sides in the bind pose
      const sway = Math.sin(t * 1.8 + i * 0.7) * 0.04 + br * 0.06 * doze;
      let lift = -0.05 + up * 0.8 + sway + jy * 0.5, fwd = 0.15 + fw * 0.95 + tuck * 0.3, bend = o.bend * 0.5 + 0.15 + tuck * 0.5;
      lift = lerp(lift, -0.35 + up * 0.8, pat); fwd = lerp(fwd, 1.05, pat); bend = lerp(bend, 0.75, pat);
      rot(S.arm, sg, 0, -fwd, lift, 'YZX');
      rot(S.fore, sg, 0, -bend, -0.1 + Math.max(0, up - 0.6) * 0.3, 'YZX');
      rot(S.hand, sg, 0, -0.1 - pat * 0.3, Math.sin(t * 2 + i) * 0.05, 'YZX');

      // feet: planted while standing, soles forward when seated
      const step = Math.sin(gait + i * Math.PI), lf = Math.max(0, Math.cos(gait + i * Math.PI)) * mv;
      const fy = Math.max(0, o['fy' + s]) + lf * 0.05, fz = o['fz' + s] + step * 0.07 * mv;
      const sc = 1 + 0.18 * sit;
      _q.setFromEuler(_e.set(lf * 0.2 + o['fy' + s] * 3, 0, 0));
      _q2.setFromEuler(_e.set(Math.sin(ph * 0.5 + i * 2) * 0.04 * doze, 0, 0)).premultiply(S.sitQ);
      _q.slerp(_q2, sit);
      _v.set(FOOT[0] * sg + sg * o.fx, FOOT[1] + fy, FOOT[2] + fz + h.position.z * 0.5 * stand);
      _v.lerp(_w.set(SIT_AT[0] * sg, SIT_AT[1], SIT_AT[2] + h.position.z), sit);
      const arc = Math.sin(sit * Math.PI); _v.y += arc * 0.04; _v.x += sg * arc * 0.1; _v.z += arc * 0.1;
      // place so the sole center lands on _v, then express in hip space
      _v.sub(_w.copy(S.sole).multiplyScalar(sc).applyQuaternion(_q)).sub(h.position).applyQuaternion(_q2.copy(h.quaternion).invert()).divideScalar(swell);
      S.foot.position.copy(_v); S.foot.quaternion.copy(_q2).multiply(_q); S.foot.scale.setScalar(sc / swell);
    }
    if (lie > 0.001) { pivotAbout(c, [0, 0.3, -0.02], -lie * 1.15, 0, 0.22 * clamp(o.down, 0, 1)); pivot.position.z += lie * 0.12; }

    u.uEye2.value.w = doze;
    if (doze > 0.01) u.uFace.value.x = Math.max(u.uFace.value.x, doze * (0.12 + 0.3 * smooth(-0.6, 1, br)));
  };
}

// Drifting Zs while asleep.
let zGeo = null;
function fx(ctx) {
  if (!zGeo) {
    const c = [], k = [], idx = [];
    for (let i = 0; i < 3; i++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.push(x, y); k.push(i / 3); } const n = i * 4; idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    zGeo = new THREE.BufferGeometry();
    zGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(36), 3));
    zGeo.setAttribute('aC', new THREE.Float32BufferAttribute(c, 2)); zGeo.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1)); zGeo.setIndex(idx);
  }
  const u = { uA: { value: new THREE.Vector4() }, uO: { value: new THREE.Vector3() } };
  const mat = shader({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`
attribute vec2 aC; attribute float aK; uniform vec4 uA; uniform vec3 uO; varying vec2 vC; varying float vK;
void main(){
  float S = length(modelMatrix[0].xyz), l = fract(uA.x / ${f(SLEEP)} + aK);
  vec4 mv = viewMatrix * modelMatrix * vec4(uO, 1.);
  float a = .25 * sin(l * 5. + aK * 9.) - .15; vC = aC;
  vec2 c = mat2(cos(a), sin(a), -sin(a), cos(a)) * aC;
  vec2 off = vec2(.18 + .2 * l + .03 * sin(l * 7.), .1 + .34 * l);
  mv.xy += (off + c * mix(.035, .085, l)) * S; mv.z += .25 * S;
  vK = uA.y * smoothstep(0., .15, l) * (1. - smoothstep(.7, 1., l));
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */`
varying vec2 vC; varying float vK;
float sg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
void main(){
  float d = min(min(sg(vC, vec2(-.45, .5), vec2(.45, .5)), sg(vC, vec2(.45, .5), vec2(-.45, -.5))), sg(vC, vec2(-.45, -.5), vec2(.45, -.5)));
  float fill = 1. - smoothstep(.13, .19, d), edge = (1. - smoothstep(.28, .35, d)) * vK;
  if (edge < .01) discard;
  gl_FragColor = vec4(mix(vec3(.08, .14, .3), vec3(.95, 1., 1.1), fill) * edge, edge);
}`,
  });
  const mesh = new THREE.Mesh(zGeo, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 6; mesh.visible = false;
  ctx.pivot.parent.add(mesh);
  let hidden = false;
  return {
    update(c) {
      const k = c.clip === 'sleep' && !c.bat ? smooth(0.5, 1, c.snore.doze) : 0;
      mesh.visible = k > 0.01 && !hidden;
      if (!mesh.visible) return;
      u.uA.value.set(c.t, k, 0, 0);
      u.uO.value.set(0, 0.1, 0.05);
      for (let b = c.B.head; b !== mesh.parent; b = b.parent) { b.updateMatrix(); u.uO.value.applyMatrix4(b.matrix); }
    },
    flash(v) { hidden = v > 1.5; if (hidden) mesh.visible = false; },
    dispose() { mat.dispose(); },
  };
}

function wrap(c, ctx) {
  const play = c.play; let fresh = true;
  const update = c.update;
  c.update = (dt) => { if (dt > 0) fresh = false; update(dt); };
  c.play = (name, opts) => {
    const st = ctx.snore, sleeping = ctx.clip === 'sleep';
    if (name === 'sleep') {
      if (sleeping) return SLEEP; // already asleep: keep the loop running
      const d = play(name, opts);
      st.waking = false;
      // spawned asleep, or asked to: start in the pose
      if (fresh || opts?.snap) { for (let i = 0; i < 3; i++) { st.snap = true; update(0.05); } }
      else update(0);
      return d;
    }
    if (sleeping && (name === 'stop' || name === 'idle')) name = 'wake';
    if (name === 'wake' && !sleeping) return 0;
    const d = play(name, opts);
    if (d && sleeping) st.waking = true;
    return d;
  };
}

export default beast({
  id: 'snorlax', size: 2.5, height: 0.98, radius: 0.45, center: 0.48,
  res: 0.006, tris: 8500, blend: 0.05, skinSoft: 0.06, aoReach: 0.14,
  base: { c: 0x2f7f96, c2: 0x256a84, lo: 0.1, hi: 0.9 },
  colors: {
    arm: 0x2f7f96,
    cream: { c: 0xf8ecd2, c2: 0xeedcb8, lo: 0.1, hi: 0.8 },
    pad: { c: 0x9a7c66, c2: 0x84685a },
    claw: { c: 0xfffcf4, c2: 0xd8d4d0 },
  },
  shiny: { base: { c: 0x4a50d8, c2: 0x3a3cbc }, cream: { c: 0xfff0c0, c2: 0xf4dca0 }, pad: { c: 0xb89478, c2: 0xa07c64 } },
  line: 0x3a2a24, lineCol: [0x12384a, 0x182a6a], ao: 0xa8b4d0, glow: 0xfff0c0,
  shade: { rim: 0.45, soft: 0.2, ramp: -0.08, shade: 0xf4f4ff },
  glsl: GLSL, build, parts, anim, rig, fx, wrap,
  fixAO: (ao, x, y, z, c) => (c[0] < 128 ? Math.max(ao, 0.8) : lerp(ao, Math.max(ao, 0.85), smooth(0.18, 0.26, Math.abs(x)) * smooth(0.3, 0.4, y) * (1 - smooth(0.68, 0.74, y)))),
  settle: (c) => smooth(0.2, 0.9, Math.max(c.o.down, c.snore.lie * 2)),
});
