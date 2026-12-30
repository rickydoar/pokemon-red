import {
  evolved, mixPose, channels, PUFF_CH, puffRig, envelope, f, spot, aim, decal, sphereDecal, eyeRig, mouthRig, arr, makeFx,
  clamp, lerp, smooth, TAU, plane, edges, ease, blade, joints, rollSdf, rollSeam, pair, SHOOT,
} from '../families/raichu.js';

const C = [0, 0.4, 0], R = 0.3;
const F = [0, 0.53, 0.0];

// ---------- ears ----------
const EAR_L = 0.47;
const EAR_F = plane([0.125, 0.655, -0.02], [0.72, 0.68, -0.12], [-0.68, 0.72, 0], 1);
const earW = (t) => 0.088 * Math.sin(Math.PI * (0.18 + 0.82 * t ** 1.15)) ** 0.75;
const earC = (t) => 0.03 * Math.sin(Math.PI * t) - 0.015 * t;
const [EAR_A, EAR_B] = edges(EAR_L, earC, earW, 1.05);
const earBend = (t, k) => -0.035 * Math.sin(Math.PI * k) * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)) - 0.06 * t * t;
const earPt = (t) => arr(EAR_F.at(t * EAR_L, earC(t), earBend(t, 0.5)));
const earThick = ease([[0, 0.04], [0.3, 0.03], [0.7, 0.022], [1, 0.004]]);

// ---------- tuft ----------
// A plump puff that grows out of the crown and curls over at the front.
const CURL = { c: [0.0, 0.815, 0.165], X: [0.96, 0, -0.28], Y: [0.16, 0.88, -0.45], r0: 0.07, r1: 0.026, a0: Math.PI * 0.5, turns: -1.35, push: 0.04,
  lead: [[0.0, 0.72, 0.04], [-0.01, 0.8, 0.07], [-0.012, 0.86, 0.1]],
  r: [[0, 0.09], [0.15, 0.095], [0.32, 0.076], [0.55, 0.058], [0.8, 0.042], [1, 0.02]] };

const SH = [0.25, 0.41, 0.04], TIP = [0.425, 0.4, 0.12];

function build(S, def) {
  S.bone('hips', 'root', C);
  S.ball([0, 0.29, 0.0], [0.315, 0.23, 0.29]);
  S.ball([0, 0.52, 0.0], [0.255, 0.25, 0.245], { k: 0.16 });
  S.ball([0, 0.41, 0.0], [0.29, 0.25, 0.27], { k: 0.12 });

  const eye = spot(S, F, aim(0.5, 0.05));
  const mouth = spot(S, F, aim(0, -0.24), 0.4);
  const cheek = spot(S, F, aim(0.85, -0.16));
  S.mouth({ at: mouth.at, n: mouth.n, none: true, inside: 0xb02a48, tongue: 0xff8fa6 });

  S.both(() => {
    S.chain('ear', 'hips', [0.15, 0.42, 0.7, 1].map(earPt), null, { kind: 'custom', sided: true, bare: true });
    S.shell({ group: 'limb', res: 0.005, tris: 900 }, () => {
      S.bone('armL', 'hips', SH);
      S.tube([[0.18, 0.415, 0.03], [0.305, 0.41, 0.07], [0.375, 0.405, 0.1], TIP], [0.075, 0.068, 0.05, 0.02], { k: 0.01, inner: 0.01 });
    });
    S.shell({ group: 'limb', res: 0.005, tris: 900, floor: 0 }, () => {
      S.bone('pawL', 'root', [0.13, 0.07, 0.02]);
      S.ball([0.14, 0.042, 0.085], [0.08, 0.05, 0.135], { rot: [0, 0.4, 0] });
      S.ball([0.12, 0.09, 0.02], [0.07, 0.075, 0.085], { k: 0.04 });
    });
  });
  S.chain('tuft', 'hips', [[0, 0.73, 0.04], [-0.02, 0.8, 0.14], [0.01, 0.78, 0.24]], null, { kind: 'custom', bare: true });
  S.with({ group: 'tuft', bone: 'tuft0' }, () => S.ball([0.0, 0.8, 0.125], [0.115, 0.108, 0.1], { k: 0.03 }));
  rollSdf(S, CURL, ['hips', 'tuft0', 'tuft1', 'tuft1'], { k: 0.04, inner: 0.008 });
  S.paint('mask', () => S.ball(CURL.c, 0.22), { only: ['tuft'] });

  const top = mouth.at[1] + 0.02;
  def.glsl = /* glsl */`
    int part = PART;
    if (part == 1) {
      float fr = 1.-cLayer(vP0.w);
      float tip = mix(.68, .76, fr) - .14*(PV-.5)*(PV-.5)*4.;
      col = mix(fPal(0, p.y), uPal[1], cFill((tip-PU)*.4));
      float tt = (PU-.14)/.72;
      float hw = .37*pow(max(sin(3.14159*pow(clamp(tt,0.,1.),.85)),0.), .8);
      float zz = (fTri(PV*7.)-.5)*.05*(1.-smoothstep(0.,.3,tt));
      float d = max((abs(PV-.5)-hw)*.17, max(-tt+zz, tt-1.)*.3);
      d = max(d, (.5-fr)*.05);
      col = mix(col, uPal[2], cFill(d));
    } else if (vP0.w < .5) {
      float sd = ${rollSeam(CURL, 0.12, 1.2)};
      col = fPal(0, p.y);
      col *= mix(vec3(.9,.76,.88), vec3(1.), smoothstep(0.,.016,sd));
      col = mix(col, uLine*1.8, cFill(sd-.003)*.6);
    } else if (part == 0 && p.z > -.08) {
      vec2 b = vec2(atan(p.x, p.z)*.28, p.y-${f(top - 0.3)});
      col = mix(col, fPal(1, p.y), cFill(fEgg(b, vec2(.265,.3), .2)));
    }`;
  def.glslFace = /* glsl */`
  if (p.z > .05 && p.y > .3) {
    ${decal('ck', cheek)}
    if (abs(ckD) < .1) col = mix(col, uPal[3], (1.-smoothstep(-.03,.03,cEll(ck, vec2(.05,.03))))*(.2+.5*uFace.y));
    {
      ${decal('m', mouth, 'p')}
      if (abs(mD) < .1 && abs(m.x) < .12 && abs(m.y) < .14) ${mouthRig({
        w: 0.055, open: 0.06, line: 0.003, narrow: 0.95, lift: 0.12, hide: 'uFx.x', rest: '.38*(1.-uEye.y)',
        curve: `float sm = 1.-uEye.y*2.-uEye.w*1.6; curve = .016*sm*(tc*tc-.4)*(1.-uFx.x*.8) + .008*clamp(op,0.,1.);`,
        post: `if (uFx.x > .01) {
          float od = cEll(m-vec2(0.,-.012), vec2(.023,.029)*(.75+.35*clamp(op,0.,1.2)));
          col = mix(col, uLine, cFill(od-ML)*uFx.x); float im = cFill(od)*uFx.x;
          col = mix(col, mix(uTongue, uMouth*.7, smoothstep(-.03,-.01,m.y)), im); gIn = max(gIn, im); }`,
      })}
    }
    {
      ${sphereDecal('e', eye, F, 0.26)}
      if (eD > .5 && length(e) < .18) {
        vec2 er = vec2(.084,.092)*(1.+uEye2.z*.06);
        float shape = cEll(e, er);
        ${eyeRig({ line: 0.002, lineTop: 0.005, angryK: 0.75, lookK: 0.1, expr: 0.8, exprR: 0.064, inner: `
          ec = mix(uWhite, uWhite*vec3(.78,.74,.9), smoothstep(.2,1.,e.y/er.y)*.6);
          vec2 g = e - ip - vec2(-.014,-.003); vec2 ir = er*vec2(.76,.86)*(1.-uEye2.z*.12);
          float id = cEll(g, ir), gy = g.y/ir.y;
          vec3 ic = mix(uIris2, uIris, smoothstep(-.9,.1,gy)); ic = mix(ic, uIris3, smoothstep(-.1,.85,gy));
          ic = mix(ic, uIris3*.6, smoothstep(-.01,-.002,id)*.8);
          float pd = cEll(g-vec2(0.,.004), ir*vec2(.44,.5)*uEye2.w);
          ic = mix(ic, uIris3*.3, cFill(pd)*.85);
          ic += uIris2*.35*(1.-smoothstep(-.008,.0,cEll(g-vec2(0.,-ir.y*.62), vec2(ir.x*.5, ir.y*.16))));
          ec = mix(ec, ic, cFill(id));
          vec2 gp = vec2(g.x*side, g.y);
          float gl = cFill(cEll(cRot(-.5)*(gp-vec2(ir.x*.3, ir.y*.38-angry*ir.y*.3)), vec2(ir.x*.4, ir.y*.3)*(1.-angry*.2)));
          gl = max(gl, cFill(length(gp-vec2(-ir.x*.38,-ir.y*.4))-ir.x*.11));
          ec = mix(ec, vec3(1.), gl); gGlint = gl;` })}
      }
    }
  }`;
}

function skin(sk, S) {
  const comp = sk.shells();
  sk.blur(6, (i) => !comp[i]);
  sk.soften(3, (p, i) => (!comp[i] && p.y < 0.66 ? 1 : 0));
  sk.graft((p, i) => (comp[i] && p.y > 0.25 ? 0.9 * (1 - smooth(0, 0.08, S.dist(p, 0))) : 0));
  sk.ao((a, p, i) => Math.max(a, comp[i] ? 0.72 : p.y > 0.64 && Math.abs(p.x) < 0.17 ? 0.7 : p.y > 0.2 ? 0.85 : 0.62));
}

function extra(G) {
  for (const sg of [1, -1]) {
    const s = sg > 0 ? 'L' : 'R';
    const W = joints(['hips', 'ear0' + s, 'ear1' + s, 'ear2' + s], [0, 0.15, 0.42, 0.7], 0.1);
    blade(G, EAR_F, EAR_A, EAR_B, { nv: 22, nu: 10, sg, round: 0.5, thick: (t) => earThick(t), bend: earBend },
      (t, k, side) => ({ w: W(t), tag: 1, u: t, v: k, paint: { mask: side > 0 ? 0.04 : -0.04 }, ao: lerp(0.8, 1, smooth(0.1, 0.35, t)) }));
  }
}

const K = channels(PUFF_CH), { clip, gen } = K;
const crouch = { sq: 0.15, lean: 0.2, up: -0.3, fw: 0.3, ear: -0.5 };
const wind = { hz: -0.08, sq: 0.13, twist: -0.6, hyaw: 0.4, lean: -0.1, upR: 0.8, fwR: -0.8, upL: 0.2, fwL: 0.6, angry: 1, ear: -0.4 };
const strike = { hz: 0.12, y: 0.06, sq: -0.1, twist: 0.7, hyaw: -0.4, lean: 0.35, upR: 0.3, fwR: 1.3, upL: 0.3, fwL: -0.8, angry: 1, mouth: 1, ear: -0.5, fzL: 0.06, fyL: 0.04 };
const inhale = { sq: -0.04, puffK: 1.3, lean: -0.3, hp: -0.2, up: 0.6, fw: -0.2, angry: 0.6, wide: 0.5, ear: 0.4, glow: 0.3 };
const blow = { hz: 0.06, sq: 0.04, puffK: 0.3, lean: 0.35, hp: -0.15, up: 0.3, fw: -0.7, angry: 1, mouth: 1.15, ear: -0.6, shake: 0.4, glow: 0.3, fxK: 0.6 };
const hit = { z: -0.08, sq: 0.15, lean: -0.4, hr: 0.25, up: 0.9, fw: 0.3, hurt: 1, mouth: 0.8, ear: -1, fyL: 0.05, fzL: 0.06 };
const joy = { happy: 1, mouth: 0.9, blush: 1, fxK: 0.7 };
const air = { ...joy, y: 0.2, sq: -0.12, lean: -0.15, up: 1.0, toe: 0.3, ear: 0.4 };
const land = { ...joy, sq: 0.18, up: 0.4, ear: -0.5, mouth: 0.7 };
const ko = { down: 1, tilt: -1.1, roll: 0.3, spin: 0.5, puffK: -0.4, sq: 0.08, up: -0.2, fw: 0.0, free: 1, fx: 0.03, blink: 1, mouth: 0.35, ear: -0.8 };
const guard = { sq: 0.13, puffK: 0.5, lean: 0.2, hp: 0.15, up: 0.3, fw: 1.2, angry: 1, blink: 0.4, ear: -0.9 };
const sing = (k, e = 1) => { const s = Math.sin(k * TAU * 2); return { ...mixPose({ sing: 1, mouth: 0.8, happy: 1, blush: 1, fxK: 1, lean: -0.2, up: 0.6, fw: 0.5, puffK: 0.4, ear: 0.2 }, e), mouth: (0.6 + 0.4 * Math.sin(k * TAU * 5)) * e, side: s * 0.25 * e, hr: s * 0.2 * e, upL: (0.6 + s * 0.4) * e, upR: (0.6 - s * 0.4) * e, ear: (0.2 + 0.3 * Math.sin(k * TAU * 4)) * e }; };
const [attack, attackF] = pair(clip, wind, strike, { ...strike, y: 0, sq: 0.08, fyL: 0, mouth: 0.6 });
const [shoot, shootF] = pair(clip, inhale, blow, { ...blow, puffK: 0, hz: 0.04, shake: 0.25 }, SHOOT);

const clips = {
  intro: clip(1.3, [[0, { ...crouch, sq: 0.24, blink: 1, puffK: -0.4, ear: -1 }], [0.12, { ...crouch, sq: 0.2, wide: 0.6 }], [0.3, { y: 0.2, sq: -0.14, up: 1, mouth: 0.8, wide: 0.6, twist: 0.3, ear: 0.4 }, 'out'],
    [0.45, { ...crouch, sq: 0.2, angry: 0.5 }, 'in'], [0.6, { ...inhale, mouth: 1, angry: 0.8, puffK: 1.0, up: 0.9, ear: 0.8 }, 'back'], [0.85, { ...inhale, mouth: 0.8, angry: 0.8, puffK: 0.6, up: 0.8 }], [1, {}]]),
  attack, shoot,
  charge: clip(1.1, [[0, {}], [0.25, { ...crouch, angry: 1, blink: 0.4, glow: 0.4, puffK: 0.3, shake: 0.3 }, 'out'], [0.85, { y: 0.08, puffK: 1.4, sq: -0.03, up: 0.5, fw: 0.2, angry: 1, glow: 1, shake: 0.9, ear: 0.6, fxK: 1 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, z: -0.03, sq: 0.22 }], [0.18, { ...hit, sq: -0.08 }, 'snap'], [0.5, { z: -0.03, sq: 0.1, lean: 0.15, hr: -0.15, hurt: 1, mouth: 0.4, ear: -0.6 }], [0.75, { angry: 0.9, puffK: 0.3 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.05, sq: 0, fyL: 0, hr: 0.4 }, 'out'], [0.42, { hr: -0.4, side: -0.2, blink: 0.6, mouth: 0.4, up: -0.4, ear: -0.8, puffK: -0.2 }],
    [0.75, { ...ko, sq: 0.18 }, 'in'], [0.87, { ...ko, y: 0.05, tilt: -1.0, sq: -0.05 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.08, { wide: 0.8, sq: -0.06 }], [0.22, { ...guard, sq: 0.18, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.1, land, 'out'], [0.27, { ...air, hr: 0.3, spin: 0.3 }, 'out'], [0.42, land, 'in'], [0.58, { ...air, hr: -0.3, spin: -0.3 }, 'out'], [0.73, land, 'in'], [0.85, { ...joy, hr: 0.3, up: 0.5, fw: 0.8 }, 'back'], [1, {}]]),
  taunt: gen(1.4, 28, (k) => sing(k, envelope(k, 0.15, 0.85))),
  sing: gen(1.6, 32, (k) => sing(k, envelope(k, 0.12, 0.88))),
};
const fast = { attack: attackF, shoot: shootF };
const fidgets = [
  gen(3.2, 48, (k) => sing(k * 1.5, envelope(k, 0.12, 0.88))),
  // wiggle the long ears
  gen(2.2, 36, (k) => { const e = envelope(k, 0.15, 0.85), r = Math.sin(k * TAU * 4); return { ...mixPose({ happy: 1, mouth: 0.6, up: 0.3, fw: 0.8 }, e), ear: r * 0.9 * e, hr: r * 0.12 * e, sq: r * 0.03 * e }; }),
  // huffy pout
  clip(2.6, [[0, {}], [0.15, { puffK: 1.2, angry: 1, up: 0.1, fw: 1.1, hyaw: 0.6, hp: -0.3, blush: 1, ear: -0.3 }, 'back'], [0.5, { puffK: 1.3, angry: 1, up: 0.1, fw: 1.1, hyaw: 0.65, hp: -0.35, blush: 1, blink: 1, ear: -0.3 }],
    [0.75, { puffK: 1.2, angry: 1, up: 0.1, fw: 1.1, hyaw: 0.6, hp: -0.3, blush: 1, ear: -0.3 }], [0.88, { sq: 0.08, puffK: -0.2 }], [1, {}]]),
  clip(2.4, [[0, {}], [0.2, { hyaw: 0.7, hr: 0.3, wide: 0.5, ear: 0.5 }], [0.45, { hyaw: 0.7, hr: 0.3, ear: 0.3 }], [0.62, { hyaw: -0.6, hr: -0.3, mouth: 0.5 }], [0.85, { hyaw: -0.6, hr: -0.3, mouth: 0.4 }], [1, {}]]),
];

function rig(ctx) {
  const { B, o } = ctx;
  const notes = makeFx('note', [[0, 0.4, 0.05]], { n: 8, size: 0.065, spread: 0.5, c0: ctx.shiny ? [0.6, 0.35, 1.0] : [1.0, 0.25, 0.5], c1: ctx.shiny ? [0.25, 0.8, 0.4] : [0.2, 0.55, 1.0] });
  ctx.bones[0].add(notes.mesh);
  return puffRig(ctx, K, {
    cy: 0.42, r: R, armTip: TIP, hop: 0.11, slide: 0.5, reach: 0.6, inflate: 0.12, earAmp: 0.6, jelly: 0.8, fx: [notes],
    extra(c, st) {
      const b0 = Math.sin(c.t * 2.4) * 0.03;
      B.tuft0.rotation.set(st.lagY.x * 0.2 - st.lagZ.x * 0.15 + b0, 0, st.lagX.x * 0.2);
      B.tuft1.rotation.set(st.lagY.x * 0.15, 0, st.lagX.x * 0.2 + b0);
      // Long ears droop and sway a little more than the shared rig gives them.
      const perk = clamp(o.ear, -1.2, 1);
      for (const S of st.sides) S.ear.forEach((b, i) => {
        b.rotation.z += S.sg * ((perk < 0 ? perk * 0.1 : 0) + Math.sin(c.t * 1.8 + S.sg - i) * 0.02 * (i + 1)) * (1 - st.dn);
        b.rotation.x += clamp(st.lagY.x, -0.4, 0.4) * 0.12;
      });
      notes.set(c.t, st.fx);
    },
  });
}

export default evolved({
  id: 'wigglytuff', size: 1.5, height: 1.0, radius: 0.4, center: 0.48,
  res: 0.005, tris: 9500, blend: 0.04, skinSoft: 0.025,
  base: { c: 0xffc8d8, c2: 0xf8aec6, lo: 0.1, hi: 0.8 },
  colors: { white: { c: 0xfffafc, c2: 0xf2e6f0, lo: 0.05, hi: 0.5 }, dark: 0x3a2a3c, blush: 0xff7fa6, mask: 0xffc8d8 },
  shiny: { base: { c: 0xc4a8f8, c2: 0xa88cf0 }, white: { c: 0xf6f2ff, c2: 0xe0d8f8 }, dark: 0x34284a, blush: 0xd878e8, mask: 0xc4a8f8 },
  shinyLook: { line: 0x3e2458, ao: 0xb8a0d8, glow: 0xd8b0ff },
  face: { iris: [0x1a9ab8, 0x70e4e4, 0x104878], shinyIris: [0x2fae5a, 0xa8f08a, 0x145a3a], white: 0xfffaff },
  line: 0x5a2038, outline: 0x8a3a5c, outlineShiny: 0x5a3a8a, ao: 0xd8a0c8, glow: 0xffb0d8,
  shade: { shade: 0xffe0f0, rim: 0.45, soft: 0.24, ramp: -0.1 },
  build, skin, extra, rig,
  tag: (p, comp) => (comp ? 2 : 0),
  anim: {
    plan: 'float', fall: 'custom', cadence: 8.5,
    battle: K.battle({ lean: 0.1, up: 0.35, fw: 0.4, angry: 0.5, ear: 0.1 }),
    windup: K.windup({ ...inhale, angry: 0.4, puffK: 1 }),
    strike: K.strike({ ...blow, angry: 0.5, mouth: 1, shake: 0.2 }),
    clips, fast, fidgets,
  },
});
