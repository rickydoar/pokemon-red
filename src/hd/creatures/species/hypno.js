import * as THREE from 'three';
import { add, sub, mix, norm, cross, clamp, lerp, f, field, eyes, mouth, clip, rng, slitFill, ear, torus, biped, bipedClips, stance, boneQ, Spring, make } from '../families/persian.js';

// Hypno: a stooped hypnotist in a white ruff, swinging a ring pendulum from its left fist.

const HC = [0, 0.775, 0.05];
const ARM = [[0.14, 0.57, 0.0], [0.29, 0.52, 0.03], [0.35, 0.64, 0.1]];
const LEG = [[0.09, 0.32, 0.0], [0.2, 0.21, 0.08], [0.2, 0.07, 0.02]];
const EAR_A = add(HC, [0.095, 0.1, -0.02]);
const RUFF = [0, 0.585, 0.01];

function handFrame() {
  const F = norm(sub(ARM[2], ARM[1])), X = norm(cross([0, 0, 1], F)), U = cross(F, X);
  return { F, X, U, at: (x, y, z) => add(add(add(ARM[2], X, x), U, y), F, z) };
}
const HF = handFrame();
const PEND = HF.at(-0.01, 0.04, 0.06);
const PLEN = 0.17;

const bodyGLSL = /* glsl */`{
  vec3 skin = fPal(0, p.y);
  col = skin; gSheen = .5;
  if (vExt.w > 5.5) { // pendulum ring
    col = mix(uPal2[4], uPal[4], .5 + .5 * cos(vExt.x * 6.2832 + .8));
    gSpec = .7; gSheen = 1.; gGlow = uFace.z * .7;
  } else if (vExt.w > 4.5) { // string
    col = vec3(.12, .1, .1); gFlat = .6;
  } else if (vExt.w > 2.5) {
    col = mix(skin, mix(uPal2[3], uPal[3], smoothstep(0., .15, vExt.y)), cFill(vExt.z));
  } else {
    float ruff = cLayer(vP0.y);
    vec3 fur = mix(uPal2[1], uPal[1], smoothstep(.5, .66, p.y));
    col = mix(col, fur, ruff); gSheen = mix(gSheen, .2, ruff);
    // navel
    col = mix(col, uLine, cFill(cEll(p.xy - vec2(0., .4), vec2(.006, .011))) * step(.08, p.z) * (1. - cLayer(vP1.x)) * .6);
  }
}`;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.34, 0]);
  S.ball([0, 0.34, 0], [0.16, 0.12, 0.13]);
  S.bone('chest', 'hips', [0, 0.43, 0]);
  S.ball([0, 0.44, 0.015], [0.145, 0.13, 0.125], { k: 0.06 });
  S.ball([0, 0.54, 0.0], [0.15, 0.1, 0.12], { k: 0.06 });
  // fluffy ruff
  S.shell({ tris: 3200, res: 0.005, group: 'ruff', color: 'core' }, () => {
    const R = rng(97);
    S.ball(RUFF, [0.2, 0.095, 0.175]);
    S.ball(add(RUFF, [0, 0.045, 0.0]), [0.16, 0.08, 0.15], { k: 0.05 });
    S.ball(add(RUFF, [0, -0.05, 0.04]), [0.165, 0.09, 0.145], { k: 0.05 });
    const tiers = [[16, 0.035, 0.16, 0.14, 0.075, -0.45], [18, -0.01, 0.165, 0.145, 0.09, -0.9], [14, -0.055, 0.145, 0.13, 0.08, -1.6]];
    tiers.forEach(([n, y, rx, rz, L, drop], ti) => {
      for (let i = 0; i < n; i++) {
        const a = ((i + ti * 0.5) / n) * Math.PI * 2 + (R() - 0.5) * 0.15;
        const d = [Math.sin(a), 0, Math.cos(a)], front = Math.max(0, d[2]);
        const base = add(RUFF, [d[0] * rx, y - front * 0.015 * ti, d[2] * rz + (ti === 2 ? 0.03 : 0)]);
        const dir = norm([d[0], drop - front * 0.4, d[2]]);
        const l = L * (0.8 + R() * 0.4) * (1 + front * 0.2);
        S.limb(base, add(base, dir, l), 0.045, 0.011, { k: 0.03, flat: 0.7, up: [d[0], 1, d[2]] });
      }
    });
  });
  S.bone('head', 'chest', [0, 0.66, 0.03]);
  S.ball(HC, [0.158, 0.148, 0.155], { k: 0.03 });
  S.both(() => S.ball(add(HC, [0.065, -0.05, 0.035]), [0.1, 0.092, 0.11], { k: 0.05 }));
  const F = (S.F = field(S));
  // long drooping nose
  S.tube([add(HC, [0, -0.015, 0.11]), add(HC, [0, -0.04, 0.2]), add(HC, [0, -0.095, 0.265])], [0.052, 0.046, 0.035], { k: 0.025, group: 'nose', sub: 4 });

  S.both(() => {
    S.bone('earL', 'head', EAR_A);
    S.with({ group: 'leg', color: 'limb' }, () => {
      S.bone('thighL', 'hips', LEG[0]); S.bone('calfL', 'thighL', LEG[1]); S.bone('footL', 'calfL', LEG[2]);
      S.limb(LEG[0], LEG[1], 0.095, 0.085, { bone: 'thighL', k: 0.06 });
      S.limb(LEG[1], LEG[2], 0.085, 0.07, { bone: 'calfL', k: 0.03 });
      S.with({ bone: 'footL' }, () => {
        const [x, , z] = LEG[2];
        S.ball([x + 0.01, 0.048, z + 0.04], [0.088, 0.058, 0.105], { k: 0.03, rot: [0, 0.3, 0] });
        for (const k of [-1, 0, 1]) {
          const a = 0.3 + k * 0.42, d = [Math.sin(a), 0, Math.cos(a)];
          S.limb(add([x + 0.01, 0.035, z + 0.04], d, 0.05), add([x + 0.01, 0.03, z + 0.04], d, 0.12), 0.037, 0.033, { k: 0.01 });
        }
      });
    });
  });
  S.shell({ tris: 3800, res: 0.0045, group: 'arm', color: 'limb' }, () => S.both((sg) => {
    S.bone('shL', 'chest', ARM[0]); S.bone('elbL', 'shL', ARM[1]); S.bone('handL', 'elbL', ARM[2]);
    S.limb(add(ARM[0], [-0.04, 0, 0]), ARM[1], 0.062, 0.052, { bone: 'shL' });
    S.limb(ARM[1], ARM[2], 0.052, 0.048, { bone: 'elbL', k: 0.02 });
    S.with({ bone: 'handL' }, () => {
      const H = (x, y, z) => HF.at(x * 1.2, y * 1.2, z * 1.2);
      S.limb(ARM[2], H(0, 0, 0.04), 0.048, 0.062, { k: 0.02 });
      S.ball(H(0, 0, 0.05), [0.082, 0.064, 0.07], { dir: HF.F, up: HF.U, k: 0.02 });
      for (const k of [-1, 0, 1]) {
        S.limb(H(k * 0.04, 0.0, 0.095), H(k * 0.04, 0.05, 0.075), 0.031, 0.031, { k: 0.007 });
        S.limb(H(k * 0.04, 0.05, 0.075), H(k * 0.04, 0.055, 0.035), 0.031, 0.027, { k: 0.007 });
      }
      S.limb(H(-0.06, 0.01, 0.03), H(-0.03, 0.07, 0.04), 0.031, 0.026, { k: 0.01 });
    });
    if (sg > 0) S.bone('pend', 'handL', PEND);
  }));

  const E = eyes(S, F, {
    from: add(HC, [0, 0.0, 0.02]), dir: [0.7, 0.14, 1], front: 0.4, w: 0.047, h: 0.025, tilt: -0.3, line: 0.004, lineLo: 0.7,
    color: 0x1c1414, color2: 0x3a2c2c, anger: 0.5, closedW: 0.036, closedT: 0.005, blushAt: [0.02, -0.05],
    shape: `shape = pAlmond(e, er.x, er.y * 1., er.y * .95, .2);`,
    fill: slitFill({ at: [-0.2, -0.05], r: [0.15, 0.8], glint: 0.4 }) + `ec = mix(ec, uGlowC * 1.2, clamp(uFace.z, 0., 1.) * .6);`,
    extra: `col = mix(col, uLine, fLine(cSeg(e, vec2(-er.x * .7, -er.y * 1.6), vec2(er.x * .7, -er.y * 1.5)), .0022) * .45);`,
  });
  const mAt = F.out(add(HC, [0, -0.1, 0.02]), [0, -0.1, 1]);
  const M = mouth(S, {
    at: mAt, w: 0.05, open: 0.04, line: 0.003, round: 0.7, lift: 0.1, inside: 0x7a2a40, tongue: 0xee98a8,
    coords: `float ma = atan(p.x, p.z - ${f(HC[2])} + 1e-6); m = vec2(ma * .14, p.y - ${f(mAt[1])}); gate = step(${f(HC[2] + 0.05)}, p.z);`,
    curve: '-.008 * t * t * (1. - 2.5 * uEye.z)',
  });
  def.glslFace = M + E;
}

function parts(P) {
  P.both(() => {
    ear(P, {
      at: EAR_A, dir: [0.5, 0.86, -0.1], face: [0.3, 0.05, 1],
      pts: [[-0.07, -0.05], [-0.062, 0.04], [-0.034, 0.13], [0.0, 0.22], [0.012, 0.22], [0.045, 0.13], [0.07, 0.04], [0.07, -0.05]],
      center: [0.003, 0.05], bowl: [[-0.046, -0.06], [-0.042, 0.04], [-0.019, 0.12], [0.006, 0.18], [0.03, 0.11], [0.048, 0.04], [0.046, -0.06]],
      depth: 0.022, thick: 0.022, rim: 0.01, w: 'earL', part: 3, nu: 32, soft: 0.025,
    });
  });
  // pendulum
  const end = add(PEND, [0, -PLEN, 0]);
  P.sweep((t) => mix(PEND, end, t), () => 0.0045, { nu: 5, nv: 3, w: 'pend', part: 5, up: [0, 0, 1] });
  torus(P, add(end, [0, -0.035, 0]), [1, 0, 0], [0, 1, 0], 0.036, 0.016, { w: 'pend', part: 6, nu: 10, nv: 24 });
}

const sway = { lean: -0.05, side: 0.08, hr: 0.12, fwL: 0.7, upL: 0.8, angry: 0.4, glow: 0.3, tCurl: 1 };
const anim = {
  plan: 'biped', fall: 'none', stride: 0, lift: 0, cadence: 9, waddle: 0.08, energy: 0.9, breath: 2.4, headAmp: 0.8, reach: 0.8,
  battle: stance({ hy: -0.03, lean: 0.08, hp: -0.06, fwL: 0.25, upL: 0.3, fzL: 0.04, fzR: -0.04, angry: 0.4, wag: 0.6 }),
  windup: stance({ hz: -0.06, hy: -0.04, lean: -0.15, hp: 0.1, sq: 0.06, fw: -1 }),
  strike: stance({ hz: 0.1, hy: -0.02, lean: 0.3, hp: -0.2, sq: -0.05, fw: 1 }),
  ...bipedClips({
    roar: { lean: -0.15, hp: -0.2, sq: -0.05, aux2: 0.8, flap: 0.4, mouth: 1, angry: 0.8, wag: 1, ear: 0.4 },
    strike: { hz: 0.12, hy: -0.03, twist: 0.45, lean: 0.22, hyaw: -0.35, hp: -0.15, sq: -0.05, fwR: 1, fwL: -0.6, angry: 1, mouth: 1, fzL: 0.08, ear: 0.3 },
    cheer: { y: 0.12, sq: -0.06, lean: -0.12, hp: -0.2, aux2: 1, happy: 1, mouth: 0.9, blush: 1, fy: 0.04, wag: 1 },
    inhale: { hz: -0.05, hy: -0.04, lean: -0.2, hp: -0.2, sq: 0.05, fw: -0.8, angry: 0.8, mouth: 0.3, glow: 0.3 },
    exhale: { hz: 0.06, hy: -0.03, lean: 0.2, hp: -0.15, sq: -0.03, beat: 1, angry: 1, mouth: 1, glow: 0.5, shake: 0.3, wag: 1.5 },
    charge: { hy: -0.06, lean: 0.15, hp: 0.1, sq: 0.06, aux: 0.8, angry: 1, mouth: 0.4, glow: 0.5, shake: 1, wag: 1.5 },
    ko: { down: 1, blink: 1, mouth: 0.4, flap: 1, jaw: 1, ear: -0.8, hp: -0.1 },
  }, {
    taunt: [1.6, [[0, {}], [0.2, sway, 'out'], [0.4, { ...sway, side: -0.08, hr: -0.12, tCurl: -1 }], [0.6, sway], [0.8, { ...sway, side: -0.08, hr: -0.12, tCurl: -1 }], [1, {}]]],
  }),
  fidgets: [
    clip(3.0, [[0, {}], [0.15, { ...sway, angry: 0, glow: 0 }], [0.35, { ...sway, angry: 0, glow: 0, side: -0.06, hr: -0.1, tCurl: -1 }], [0.55, { ...sway, angry: 0, glow: 0 }], [0.75, { ...sway, angry: 0, glow: 0, side: -0.06, hr: -0.1, tCurl: -1 }], [1, {}]]),
    clip(2.6, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.1, twist: 0.15 }], [0.45, { hyaw: 0.6, hr: 0.1, twist: 0.15 }], [0.65, { hyaw: -0.5, hr: -0.1, twist: -0.1 }], [0.85, { hyaw: -0.5, hr: -0.1 }], [1, {}]]),
    clip(2.2, [[0, {}], [0.3, { lean: -0.2, hp: -0.3, aux2: 1, sq: -0.05, blink: 1, mouth: 1 }], [0.65, { lean: -0.22, hp: -0.3, aux2: 1, sq: -0.05, blink: 1, mouth: 0.8 }], [1, {}]]),
  ],
};

const rig = biped({
  pole: [0.6, -1, -0.2], knee: [1, 0.2, 0.6], stride: 0.09, lift: 0.06, swing: 0.04, raise: 0.08, earK: 0.7,
  fall: { c: [0, 0.4, 0], tilt: -1.4, roll: 0.15 },
  arms: {
    rest: { p: [0.34, 0.62, 0.12] },
    restL: { p: [0.36, 0.68, 0.16] },
    low: { p: [0.28, 0.4, 0.08], pole: [0.5, 0, -1] },
    wide: { p: [0.43, 0.62, 0.06], pole: [0, -1, -0.5] },
    guard: { p: [0.15, 0.66, 0.3], pole: [1, -1, 0] },
    cheer: { p: [0.37, 0.8, 0.06], pole: [1, -0.3, -0.3] },
    cast: { p: [0.3, 0.6, 0.2], pole: [1, -0.8, 0] },
    castL: { p: [0.22, 0.72, 0.32], pole: [1, -0.8, 0] },
    strike: { p: [0.14, 0.7, 0.33], pole: [1, -0.6, 0] },
    wind: { p: [0.35, 0.66, -0.12], pole: [0.5, -1, -0.5] },
  },
  extra(ctx, st) {
    const { B } = ctx;
    const hq = new THREE.Quaternion(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const sx = new Spring(40, 4), sz = new Spring(40, 4);
    let px = 0, pz = 0, ph = 0;
    return {
      post(c) {
        const { o, dt, mv } = c;
        ph += dt * (3 + o.wag * 2.5);
        const x = o.hx + o.twist * 0.3 + o.fwL * 0.1, z = o.z + o.hz + o.lean * 0.3 + o.fwL * 0.15;
        if (dt > 0) { sx.v -= clamp((x - px) / dt, -4, 4) * dt * 25; sz.v += clamp((z - pz) / dt, -4, 4) * dt * 25; }
        px = x; pz = z;
        const amp = (0.35 + 0.3 * o.wag) * st.live;
        const roll = Math.sin(ph) * amp + o.tCurl * 0.4 + clamp(sx.step(0, dt), -0.8, 0.8);
        const pitch = mv * 0.4 + clamp(sz.step(0, dt), -0.8, 0.8) - 0.05;
        // hang in world space whatever the fist is doing
        boneQ(c, B.handL, hq); hq.premultiply(c.pivot.quaternion);
        q.setFromEuler(e.set(pitch * st.live, 0.3, lerp(roll, 1.45, st.dn), 'ZXY'));
        B.pend.quaternion.copy(hq.invert()).multiply(q);
      },
    };
  },
});

export default make({
  id: 'hypno', size: 1.7, height: 1.06, radius: 0.4, center: 0.5,
  res: 0.0055, tris: 6800, floor: 0, skinSoft: 0.025, aoReach: 0.1, relax: 5,
  base: { c: 0xf8cc3a, c2: 0xecae2c, lo: 0.0, hi: 0.95 },
  colors: {
    ruff: { c: 0xffffff, c2: 0xdcd8e4 },
    core: 0xeeeeee,
    inner: { c: 0x9a7a70, c2: 0x6e5650 },
    ring: { c: 0xd8dce4, c2: 0x7a808c },
    limb: 0xf8cc3a,
  },
  shiny: {
    base: { c: 0xf59cc4, c2: 0xe880b0 }, ruff: { c: 0xfff6ec, c2: 0xe8d4cc }, inner: { c: 0xb07a88, c2: 0x8a5868 },
  },
  line: 0x4a2c14, lineCol: [0x6a4418, 0x7a3a58], ao: 0xd0a0a0, glow: 0xff70d0,
  shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xfff0e8 },
  glsl: bodyGLSL, build, parts, anim, rig,
});
