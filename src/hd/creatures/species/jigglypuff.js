import * as THREE from 'three';
import { mon, channels, mixPose, PUFF_CH, puffRig, envelope, f, v3, spot, aim, decal, sphereDecal, eyeRig, mouthRig, V, arr, earFrame, roll, rollSeam, chainW, makeFx, clamp, lerp, smooth, TAU } from '../families/pikachu.js';

const C = [0, 0.43, 0], R = 0.38;
const EAR = earFrame([0.18, 0.67, -0.01], [0.35, 0.9, -0.03], [0.3, 0.15, 1]);
const CURL = { c: [-0.01, 0.765, 0.255], X: [0.94, 0, -0.34], Y: [0.2, 0.82, -0.54], r0: 0.1, r1: 0.035, a0: Math.PI * 0.75, turns: -1.2, push: 0.03, wide: 0.95, core: 0.85,
  lead: [[-0.06, 0.7, -0.06], [-0.1, 0.78, 0.06], [-0.11, 0.825, 0.15]],
  r: [[0, 0.1], [0.15, 0.1], [0.32, 0.07], [0.55, 0.05], [0.8, 0.036], [1, 0.016]] };
const SH = [0.33, 0.38, 0.05], TIP = [0.505, 0.35, 0.12];

function build(S, def) {
  S.bone('hips', 'root', C);
  S.ball(C, [R * 1.04, R * 0.97, R * 0.98]);
  S.ball([0, C[1] - 0.06, 0.01], [R * 1.0, R * 0.8, R * 0.95], { k: 0.08 });

  const eye = spot(S, C, aim(0.46, 0.06));
  const mouth = spot(S, C, aim(0, -0.36), 0.4);
  const cheek = spot(S, C, aim(0.72, -0.3));
  S.mouth({ at: mouth.at, n: mouth.n, none: true, inside: 0xb02a48, tongue: 0xff8fa6 });

  S.both(() => {
    const at = (t, d = 0) => arr(EAR.A.clone().addScaledVector(EAR.D, t * EAR.L).addScaledVector(EAR.N, d));
    const eb = S.chain('ear', 'hips', [at(0.25), at(0.6), at(1)], null, { kind: 'custom', sided: true, bare: true });
    S.with({ group: 'ear' }, () => {
      const o = { flat: 0.62, up: arr(EAR.N) };
      S.limb(at(0), at(0.55), 0.15, 0.085, { ...o, bone: eb[0], k: 0.04 });
      S.limb(at(0.55), at(0.95), 0.085, 0.018, { ...o, bone: eb[1], k: 0.012 });
      S.carve(() => S.ball(at(0.58, 0.085), [0.062, 0.035, 0.08], { dir: arr(EAR.D), up: arr(EAR.N) }), 0.02);
    });
    S.shell({ group: 'limb', res: 0.005, tris: 1200 }, () => {
      S.bone('armL', 'hips', SH);
      S.tube([[0.28, 0.385, 0.04], [0.39, 0.372, 0.075], [0.455, 0.36, 0.1], TIP], [0.09, 0.082, 0.058, 0.022], { k: 0.01, inner: 0.01 });
    });
    S.shell({ group: 'limb', res: 0.005, tris: 1200, floor: 0 }, () => {
      S.bone('pawL', 'root', [0.15, 0.07, 0.02]);
      S.ball([0.16, 0.06, 0.08], [0.105, 0.07, 0.175], { rot: [0, 0.35, 0] });
      S.ball([0.14, 0.11, 0.02], [0.085, 0.08, 0.1], { k: 0.04 });
    });
  });
  S.chain('tuft', 'hips', [[0, 0.78, 0.02], [0.0, 0.86, 0.14], [0.02, 0.76, 0.3]], null, { kind: 'custom', bare: true });

  def.glsl = /* glsl */`
    if (vP0.w > .5 && q.y > .68) {
      ${EAR.glsl}
      float tt = (ef.y-.36)/.5;
      float hw = .085*(1.-clamp(tt,0.,1.))*smoothstep(-.4,.5,tt+.1);
      float d = max(abs(ef.x)-hw, max(-tt, tt-1.)*.15);
      d = max(d-.006, .01-ef.z);
      col = mix(col, uPal[1], cFill(d));
    }
    if (vP0.w < .5) {
      col *= mix(vec3(1.), vec3(.92,.8,.9), clamp(1.-vP0.z,0.,1.));
      float sd = ${rollSeam(CURL, 0.1, 1.2)};
      col *= mix(vec3(.9,.76,.88), vec3(1.), smoothstep(0.,.018,sd));
      col = mix(col, uLine*1.6, cFill(sd-.003)*.5);
    }`;
  def.glslFace = /* glsl */`
  if (p.z > .05) {
    ${decal('ck', cheek)}
    if (abs(ckD) < .1) col = mix(col, uPal[2], (1.-smoothstep(-.03,.03,cEll(ck, vec2(.06,.035))))*(.25+.5*uFace.y));
    {
      ${decal('m', mouth, 'p')}
      if (abs(mD) < .1 && abs(m.x) < .14 && abs(m.y) < .16) ${mouthRig({
        w: 0.062, open: 0.07, line: 0.0034, narrow: 0.95, lift: 0.15,
        curve: `float sm = 1.-uEye.y*2.-uEye.w*1.6; curve = .022*sm*(tc*tc-.4)*(1.-uFx.x*.8) + .006*clamp(op,0.,1.);`,
        post: `if (uFx.x > .01) { // singing "o"
          float od = cEll(m-vec2(0.,-.012), vec2(.026,.032)*(.75+.35*clamp(op,0.,1.2)));
          col = mix(col, uLine, cFill(od-ML)*uFx.x); float im = cFill(od)*uFx.x;
          col = mix(col, mix(uTongue, uMouth*.7, smoothstep(-.03,-.01,m.y)), im); gIn = max(gIn, im); }`,
      }).replace('float op = clamp(max(uFace.x, 0.), 0., 1.3);', 'float op = clamp(uFace.x, 0., 1.3)*(1.-uFx.x);').replace('float lw_ = mix(MW, ow_, ok*.85);', 'float lw_ = mix(MW, ow_, ok*.85)*(1.-uFx.x*.98);')}
    }
    {
      ${sphereDecal('e', eye, C, R)}
      if (eD > .5 && length(e) < .24) {
        vec2 er = vec2(.108,.118)*(1.+uEye2.z*.06);
        float shape = cEll(e, er);
        ${eyeRig({ line: 0.0022, lineTop: 0.006, angryK: 0.75, lookK: 0.1, expr: 0.75, exprR: 0.085, inner: `
          ec = mix(uWhite, uWhite*vec3(.78,.74,.9), smoothstep(.2,1.,e.y/er.y)*.6);
          vec2 g = e - ip - vec2(-.01,-.004); vec2 ir = er*vec2(.86,.89)*(1.-uEye2.z*.12);
          float id = cEll(g, ir), gy = g.y/ir.y;
          vec3 ic = mix(uIris2, uIris, smoothstep(-.9,.1,gy)); ic = mix(ic, uIris3, smoothstep(-.1,.85,gy));
          ic = mix(ic, uIris3*.6, smoothstep(-.012,-.002,id)*.8);
          float pd = cEll(g-vec2(0.,.004), ir*vec2(.46,.52)*uEye2.w);
          ic = mix(ic, uIris3*.28, cFill(pd)*.92);
          ic += uIris2*.35*(1.-smoothstep(-.01,.0,cEll(g-vec2(0.,-ir.y*.62), vec2(ir.x*.5, ir.y*.16))));
          ec = mix(ec, ic, cFill(id));
          vec2 gp = vec2(g.x*side, g.y);
          float gl = cFill(cEll(cRot(-.5)*(gp-vec2(ir.x*.3, ir.y*.36-angry*ir.y*.3)), vec2(ir.x*.42, ir.y*.32)*(1.-angry*.2)));
          gl = max(gl, cFill(length(gp-vec2(-ir.x*.38,-ir.y*.4))-ir.x*.11));
          ec = mix(ec, vec3(1.), gl); gGlint = gl;` })}
      }
    }
  }`;
}

function skin(sk, S) {
  const comp = sk.shells();
  sk.blur(6, (i) => !comp[i]);
  sk.graft((p, i) => (comp[i] && p.y > 0.2 ? 0.8 * (1 - smooth(0, 0.06, S.dist(p, 0))) : 0));
  sk.ao((a, p, i) => Math.max(a, comp[i] ? 0.7 : p.y > 0.2 ? 0.85 : 0.6));
}

function extra(G) {
  // The forelock sweeps up from the crown, rolls over the brow and curls inward.
  roll(G, CURL, (t, g) => ({ w: t < 0.15 ? [['hips', 1 - t / 0.15], ['tuft0', t / 0.15]] : chainW(['tuft0', 'tuft1'], (t - 0.1) * 1.5), paint: { mask: -1, shade: lerp(0.04, -0.02, g) }, ao: (1 - g * 0.25) * lerp(0.88, 1, smooth(0, 0.2, t)) }));
}

const K = channels(PUFF_CH), { clip, gen } = K;
const crouch = { sq: 0.16, lean: 0.2, up: -0.3, fw: 0.3, ear: -0.5 };
const wind = { hz: -0.08, sq: 0.14, twist: -0.6, hyaw: 0.4, lean: -0.1, upR: 0.8, fwR: -0.8, upL: 0.2, fwL: 0.6, angry: 1, ear: -0.4 };
const strike = { hz: 0.12, y: 0.06, sq: -0.1, twist: 0.7, hyaw: -0.4, lean: 0.35, upR: 0.4, fwR: 1.3, upL: 0.3, fwL: -0.8, angry: 1, mouth: 1, ear: -0.5, fzL: 0.06, fyL: 0.04 };
const inhale = { sq: -0.04, puffK: 1.3, lean: -0.3, hp: -0.2, up: 0.6, fw: -0.2, angry: 0.6, wide: 0.5, ear: 0.4, glow: 0.3 };
const blow = { hz: 0.06, sq: 0.04, puffK: 0.3, lean: 0.35, hp: -0.15, up: 0.3, fw: -0.7, angry: 1, mouth: 1.15, ear: -0.6, shake: 0.4, glow: 0.3, fxK: 0.6 };
const hit = { z: -0.08, sq: 0.16, lean: -0.4, hr: 0.25, up: 0.9, fw: 0.3, hurt: 1, mouth: 0.8, ear: -1, fyL: 0.05, fzL: 0.06 };
const joy = { happy: 1, mouth: 0.9, blush: 1, fxK: 0.7 };
const air = { ...joy, y: 0.22, sq: -0.12, lean: -0.15, up: 1.1, toe: 0.3, ear: 0.4 };
const land = { ...joy, sq: 0.2, up: 0.4, ear: -0.5, mouth: 0.7 };
const ko = { down: 1, tilt: -0.55, roll: 0.55, spin: 0.2, puffK: -0.5, sq: 0.12, up: -0.1, fw: 0.1, free: 1, fx: 0.03, blink: 1, mouth: 0.35, ear: -0.8 };
const guard = { sq: 0.14, puffK: 0.5, lean: 0.2, hp: 0.15, up: 0.3, fw: 1.2, angry: 1, blink: 0.4, ear: -0.9 };
const sing = (k, e = 1, base = {}) => { const s = Math.sin(k * TAU * 2); return { ...mixPose({ sing: 1, mouth: 0.8, happy: 1, blush: 1, fxK: 1, lean: -0.2, up: 0.6, fw: 0.5, puffK: 0.4, ear: 0.2 }, e), mouth: (0.6 + 0.4 * Math.sin(k * TAU * 5)) * e, side: s * 0.25 * e, hr: s * 0.2 * e, upL: (0.6 + s * 0.4) * e, upR: (0.6 - s * 0.4) * e, ...base }; };

const clips = {
  intro: clip(1.3, [[0, { ...crouch, sq: 0.25, blink: 1, puffK: -0.4 }], [0.12, { ...crouch, sq: 0.22, wide: 0.6 }], [0.3, { y: 0.22, sq: -0.14, up: 1, mouth: 0.8, wide: 0.6, twist: 0.5, ear: 0.3 }, 'out'],
    [0.45, { ...crouch, sq: 0.2, angry: 0.5 }, 'in'], [0.6, { ...inhale, mouth: 1, angry: 0.8, puffK: 0.8, up: 0.9 }, 'back'], [0.85, { ...inhale, mouth: 0.8, angry: 0.8, puffK: 0.5, up: 0.8 }], [1, {}]]),
  attack: clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.66, { ...strike, y: 0, sq: 0.08, fyL: 0, mouth: 0.6 }, 'out'], [1, {}]]),
  shoot: clip(1.0, [[0, {}], [0.3, inhale, 'out'], [0.42, blow, 'snap'], [0.78, { ...blow, puffK: 0, hz: 0.04, shake: 0.25 }], [1, {}]]),
  charge: clip(1.1, [[0, {}], [0.25, { ...crouch, angry: 1, blink: 0.4, glow: 0.4, puffK: 0.3, shake: 0.3 }, 'out'], [0.85, { y: 0.08, puffK: 1.4, sq: -0.03, up: 0.5, fw: 0.2, angry: 1, glow: 1, shake: 0.9, ear: 0.5, fxK: 1 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, z: -0.03, sq: 0.24 }], [0.18, { ...hit, sq: -0.08 }, 'snap'], [0.5, { z: -0.03, sq: 0.1, lean: 0.15, hr: -0.15, hurt: 1, mouth: 0.4, ear: -0.6 }], [0.75, { angry: 0.9, puffK: 0.3 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.05, sq: 0, fyL: 0, hr: 0.4 }, 'out'], [0.42, { hr: -0.4, side: -0.2, blink: 0.6, mouth: 0.4, up: -0.4, ear: -0.8, puffK: -0.2 }],
    [0.75, { ...ko, sq: 0.2 }, 'in'], [0.87, { ...ko, y: 0.05, tilt: -0.48, sq: -0.05 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.08, { wide: 0.8, sq: -0.06 }], [0.22, { ...guard, sq: 0.2, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.1, land, 'out'], [0.27, { ...air, hr: 0.3, spin: 0.3 }, 'out'], [0.42, land, 'in'], [0.58, { ...air, hr: -0.3, spin: -0.3 }, 'out'], [0.73, land, 'in'], [0.85, { ...joy, hr: 0.3, up: 0.5, fw: 0.8 }, 'back'], [1, {}]]),
  taunt: gen(1.4, 28, (k) => sing(k, envelope(k, 0.15, 0.85))),
  sing: gen(1.6, 32, (k) => sing(k, envelope(k, 0.12, 0.88))),
};
const fast = {
  attack: clip(0.55, [[0, wind], [0.25, strike, 'snap'], [0.55, { ...strike, y: 0, sq: 0.08, fyL: 0, mouth: 0.6 }, 'out'], [1, {}]]),
  shoot: clip(0.8, [[0, inhale], [0.15, blow, 'snap'], [0.72, { ...blow, puffK: 0, hz: 0.04, shake: 0.25 }], [1, {}]]),
};
const fidgets = [
  gen(3.2, 48, (k) => sing(k * 1.5, envelope(k, 0.12, 0.88))),
  // huffy pout
  clip(2.6, [[0, {}], [0.15, { puffK: 1.2, angry: 1, up: 0.1, fw: 1.1, hyaw: 0.6, hp: -0.3, blush: 1, ear: -0.3 }, 'back'], [0.5, { puffK: 1.3, angry: 1, up: 0.1, fw: 1.1, hyaw: 0.65, hp: -0.35, blush: 1, blink: 1, ear: -0.3 }],
    [0.75, { puffK: 1.2, angry: 1, up: 0.1, fw: 1.1, hyaw: 0.6, hp: -0.3, blush: 1, ear: -0.3 }], [0.88, { sq: 0.08, puffK: -0.2 }], [1, {}]]),
  // doze off and wake with a start
  clip(3.4, [[0, {}], [0.2, { blink: 0.6, lean: 0.15, ear: -0.4 }], [0.3, { blink: 0.3, lean: 0.05 }], [0.55, { blink: 1, lean: 0.4, hr: 0.3, sq: 0.1, up: -0.5, ear: -0.9, mouth: 0.3 }], [0.72, { blink: 1, lean: 0.45, hr: 0.35, sq: 0.12, up: -0.5, ear: -0.9, mouth: 0.3 }],
    [0.78, { y: 0.1, sq: -0.12, wide: 1, up: 1, ear: 0.8, mouth: 0.6 }, 'snap'], [0.88, { sq: 0.1, wide: 0.6 }, 'in'], [1, {}]]),
  clip(2.4, [[0, {}], [0.2, { hyaw: 0.7, hr: 0.3, wide: 0.5 }], [0.45, { hyaw: 0.7, hr: 0.3 }], [0.62, { hyaw: -0.6, hr: -0.3, mouth: 0.5 }], [0.85, { hyaw: -0.6, hr: -0.3, mouth: 0.4 }], [1, {}]]),
];

function rig(ctx) {
  const { B } = ctx;
  const notes = makeFx('note', [[0, 0.4, 0.05]], { n: 7, size: 0.07, spread: 0.56, c0: [1.0, 0.25, 0.5], c1: [0.2, 0.55, 1.0] });
  ctx.bones[0].add(notes.mesh);
  return puffRig(ctx, K, {
    cy: 0.43, r: R, armTip: TIP, hop: 0.13, inflate: 0.13, fx: [notes],
    extra(c, st) {
      const b0 = Math.sin(c.t * 2.4) * 0.03;
      B.tuft0.rotation.set(st.lagY.x * 0.35 - st.lagZ.x * 0.3 + b0, 0, st.lagX.x * 0.4);
      B.tuft1.rotation.set(st.lagY.x * 0.3, 0, st.lagX.x * 0.4 + b0);
      notes.set(c.t, st.fx);
    },
  });
}

export default mon({
  id: 'jigglypuff', size: 1, height: 0.95, radius: 0.45, center: 0.46,
  res: 0.0055, tris: 11000, blend: 0.04, skinSoft: 0.025,
  base: { c: 0xffc4d6, c2: 0xf7a9c4, lo: 0.1, hi: 0.8 },
  colors: { dark: 0x3a2a3c, blush: 0xff7fa6, shade: 0xffc4d6, mask: 0xffc4d6 },
  shiny: { base: { c: 0xffb8c4, c2: 0xf59aae }, blush: 0xff7088 },
  face: { iris: [0x1f8fc4, 0x6fe0e8, 0x123a78], shinyIris: [0x2fae5a, 0xa8f08a, 0x145a3a], white: 0xfffaff },
  line: 0x5a2038, outline: 0x8a3a5c, ao: 0xd8a0c8, glow: 0xffb0d8,
  shade: { shade: 0xffe0f0, rim: 0.45, soft: 0.24, ramp: -0.1 },
  build, skin, extra, rig,
  anim: {
    plan: 'float', fall: 'custom', cadence: 9,
    battle: K.battle({ lean: 0.1, up: 0.35, fw: 0.4, angry: 0.5, ear: 0.1 }),
    windup: K.windup({ ...inhale, angry: 0.4, puffK: 1 }),
    strike: K.strike({ ...blow, angry: 0.5, mouth: 1, shake: 0.2 }),
    clips, fast, fidgets,
  },
});
