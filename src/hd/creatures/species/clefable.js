import * as THREE from 'three';
import {
  evolved, mixPose, channels, PUFF_CH, puffRig, envelope, f, spot, aim, decal, eyeRig, mouthRig, V, arr, earFrame, rollSdf, rollSeam, makeFx, Leg,
  clamp, lerp, smooth, TAU, plane, fan, lock, joints, pair, SHOOT,
} from '../families/raichu.js';

const C = [0, 0.4, 0];
const EAR = earFrame([0.12, 0.65, -0.02], [0.48, 0.95, -0.06], [0.15, 0.1, 1]);
const SH = [0.21, 0.44, 0.04], EL = [0.32, 0.47, 0.09], HA = [0.4, 0.51, 0.14];
const HD = V(HA).sub(V(EL)).normalize();
const TIP = arr(V(HA).addScaledVector(HD, 0.07));
const TH = [0.14, 0.19, 0.01], KN = [0.15, 0.12, 0.05], AN = [0.15, 0.06, 0.02];
const WING = [0.1, 0.52, -0.2];
const CURL = { c: [0.0, 0.775, 0.17], X: [0.95, 0, -0.3], Y: [0.15, 0.85, -0.5], r0: 0.082, r1: 0.029, a0: Math.PI * 0.65, turns: -1.4, push: 0.03,
  lead: [[-0.01, 0.72, -0.03], [-0.035, 0.8, 0.04], [-0.058, 0.84, 0.1]],
  r: [[0, 0.078], [0.15, 0.076], [0.32, 0.056], [0.55, 0.042], [0.8, 0.031], [1, 0.017]] };

const TAIL = [0.0, 0.27, -0.17];
const TYAW = 0.85;
const TF = plane(TAIL, [Math.sin(TYAW), 0, -Math.cos(TYAW)], [0, 1, 0]);
const COIL = lock({ F: TF, cx: 0.2, cy: 0.03, r0: 0.12, r1: 0.04, a0: -Math.PI * 0.62, turns: 1.6, wide: 1.15,
  lead: [[-0.02, -0.04, -0.06], [0.07, -0.08, -0.02]],
  r: [[0, 0.08], [0.2, 0.088], [0.45, 0.076], [0.7, 0.062], [1, 0.042]] });

const WF = plane(WING, [0.92, 0, -0.38], [0, 1, 0]);
const LOBES = [[0.82, 0.56], [0.4, 0.58], [-0.02, 0.49]];
const wingReach = (a) => {
  let r = 0.27 * Math.sqrt(Math.cos(clamp((a - 0.4) * 1.4, -1.5, 1.5)));
  for (const [c, L] of LOBES) { const d = Math.abs(a - c) / 0.27; if (d < 1) r = Math.max(r, lerp(0.24, L, (1 - d) ** 0.8)); }
  return r;
};

function build(S, def) {
  S.bone('hips', 'root', C);
  S.ball([0, 0.31, 0.015], [0.31, 0.25, 0.28]);
  S.ball([0, 0.25, 0.04], [0.25, 0.17, 0.23], { k: 0.08 });
  S.ball([0, 0.57, 0.0], [0.24, 0.22, 0.228], { k: 0.14 });
  S.ball([0, 0.45, 0.01], [0.265, 0.22, 0.25], { k: 0.12 });

  const F = [0, 0.6, 0.0];
  const eye = spot(S, F, aim(0.34, 0.05), 0.2);
  const mouth = spot(S, F, aim(0, -0.24), 0.5);
  const cheek = spot(S, F, aim(0.62, -0.17), 0.1);
  S.mouth({ at: mouth.at, n: mouth.n, none: true, inside: 0xa82840, tongue: 0xff8a9a });

  S.both(() => {
    const at = (t, d = 0) => arr(EAR.A.clone().addScaledVector(EAR.D, t * EAR.L).addScaledVector(EAR.N, d));
    const eb = S.chain('ear', 'hips', [at(0.2), at(0.55), at(1)], null, { kind: 'custom', sided: true, bare: true });
    S.with({ group: 'ear' }, () => {
      const o = { flat: 0.62, up: arr(EAR.N) };
      const r = (t) => 0.012 + 0.15 * (1 - t) ** 0.85;
      const N = 8;
      for (let i = 0; i < N; i++) S.limb(at(i / N), at((i + 1) / N), r(i / N), r((i + 1) / N), { ...o, bone: i < 4 ? eb[0] : eb[1], k: i ? 0.012 : 0.08 });
    });
    S.shell({ group: 'limb', res: 0.0045, tris: 1300 }, () => {
      S.bone('armL', 'hips', SH); S.bone('foreL', 'armL', EL);
      S.limb([0.13, 0.43, 0.03], EL, 0.085, 0.072, { bone: 'armL' });
      S.limb(EL, HA, 0.072, 0.058, { bone: 'foreL', k: 0.015 });
      const up = new THREE.Vector3(0, 1, 0); up.addScaledVector(HD, -up.dot(HD)).normalize();
      const sd = new THREE.Vector3().crossVectors(up, HD).normalize();
      S.ball(HA, 0.058, { bone: 'foreL', k: 0.015 });
      for (const [u, s, l] of [[0.1, 0, 0.08], [1.0, 0.15, 0.065], [-0.8, 0.4, 0.06]]) {
        const fd = HD.clone().addScaledVector(up, u).addScaledVector(sd, s).normalize(), a = V(HA).addScaledVector(fd, 0.025);
        S.limb(arr(a), arr(a.clone().addScaledVector(fd, l)), 0.037, 0.012, { bone: 'foreL', k: 0.014 });
      }
    });
    S.bone('pawL', 'root', AN);
    S.with({ group: 'limb' }, () => {
      S.bone('thighL', 'hips', TH); S.bone('calfL', 'thighL', KN); S.bone('toeL', 'calfL', AN);
      S.limb([0.14, 0.21, 0.01], KN, 0.125, 0.105, { bone: 'thighL', k: 0.05 });
      S.limb(KN, [AN[0], 0.06, AN[2] + 0.015], 0.105, 0.082, { bone: 'calfL', bone2: 'toeL', k: 0.02 });
      S.ball([AN[0], 0.042, AN[2] + 0.035], [0.085, 0.055, 0.1], { bone: 'toeL', k: 0.03 });
      for (const k of [-1, 1]) S.gem([AN[0] + k * 0.03 + 0.006, 0.026, AN[2] + 0.122], [0.03, 0.027, 0.024], { color: 'claw', bone: 'toeL', nu: 10, seg: 6 });
    });
    S.bone('wingL', 'hips', WING); S.bone('wingTipL', 'wingL', arr(WF.at(0.18, 0.05)));
  });
  S.chain('tuft', 'hips', [[0, 0.74, 0.04], [-0.02, 0.79, 0.12], [0, 0.77, 0.23]], null, { kind: 'custom', bare: true });
  rollSdf(S, CURL, ['hips', 'tuft0', 'tuft1', 'tuft1'], { k: 0.035 });
  S.paint('shade', () => S.ball(CURL.c, 0.14), { only: ['tuft'] });
  S.chain('tail', 'hips', [TAIL, arr(TF.at(0.1, -0.05)), arr(TF.at(0.2, 0.06))], null, { kind: 'custom', bare: true });

  def.glsl = /* glsl */`
    int part = PART;
    vec3 deep = uPal[0]*vec3(.86,.62,.74);
    if (part == 1) {
      col = mix(uPal2[2], uPal[2], smoothstep(.0,.9,PU));
      col = mix(col, uPal[2]*1.1, smoothstep(.5,1.,PV)*.5);
    } else if (part == 2) {
      float sd = ${COIL.seam(0.25, 1.15)}*.8;
      col = mix(col, deep, (1.-vP0.z)*.6);
      col = mix(col, deep, (1.-smoothstep(0.,.018,sd))*.7);
      col = mix(col, uLine*1.6, cFill(sd-.003)*.55);
    } else if (vP0.z < .99 && p.y > .65 && p.z > -.05) {
      col = fPal(0, p.y);
      float sd = ${rollSeam(CURL, 0.05, 1.15)};
      col = mix(col, deep, (1.-smoothstep(0.,.016,sd))*.7);
      col = mix(col, uLine*1.6, cFill(sd-.0028)*.55);
    } else if (part == 0 && q.y > .7 && q.x > .2) {
      ${EAR.glsl}
      float d = (.74-ef.y)*${f(EAR.L)} - ef.x*ef.x*7. + ef.x*.12;
      col = mix(col, uPal[1], cFill(d));
    }`;
  def.glslFace = /* glsl */`
  if (p.z > .08 && p.y > .45) {
    ${decal('ck', cheek)}
    if (abs(ckD) < .08) col = mix(col, vec3(1.,.35,.5), (1.-smoothstep(-.02,.02,cEll(ck, vec2(.04,.022))))*.5*uFace.y);
    {
      ${decal('m', mouth, 'p')}
      if (abs(mD) < .08 && abs(m.x) < .1 && abs(m.y) < .12) ${mouthRig({
        w: 0.058, open: 0.05, line: 0.0028, narrow: 1.0, lift: 0.08, rest: '.3*(1.-uEye.y)',
        curve: `float sm = 1.-uEye.y*2.-uEye.w*1.6; curve = .016*sm*(tc*tc-.4);`,
      })}
    }
    {
      ${decal('e', eye)}
      if (abs(eD) < .07 && length(e) < .1) {
        vec2 er = vec2(.019,.034)*(1.+uEye2.z*.12);
        float shape = cEll(e, er);
        float wink = side > 0. ? uFx.y : 0.;
        // creases either side of each eye
        float shutK = 1.-smoothstep(.35,.6,max(uEye.z,uEye.w));
        vec2 cr = vec2(abs(e.x), e.y);
        float cd = abs(length((cr-vec2(-.004,0.))*vec2(1.,.85))-.045)-.0024*(1.-smoothstep(.0,.034,abs(cr.y)));
        col = mix(col, uLine, cFill(max(max(cd, .024-cr.x), abs(cr.y)-.034))*.75*shutK);
        ${eyeRig({ line: 0.0008, lineTop: 0.0025, angryK: 0.7, lookK: 0.15, exprR: 0.033, expr: 1.1, pre: 'if (wink > .5) { happy = 1.; shut = 1.; vis = 0.; inside = 0.; }', inner: `
          vec2 g = e - ip;
          ec = mix(uIris2, uIris, smoothstep(-.9,-.1,g.y/er.y)); ec = mix(ec, uIris3, smoothstep(0.,.8,g.y/er.y));
          vec2 gp = vec2(g.x*side, g.y);
          float gl = cFill(cEll(gp-vec2(er.x*.25, er.y*.38-angry*er.y*.3), vec2(er.x*.5, er.y*.28)));
          ec = mix(ec, vec3(1.), gl); gGlint = gl;` })}
      }
    }
  }`;
}

function skin(sk, S) {
  const comp = sk.shells();
  sk.blur(6);
  sk.soften(3, (p, i) => (!comp[i] && p.y < 0.68 ? 1 : 0));
  sk.graft((p, i) => (comp[i] && p.y > 0.3 ? 0.9 * (1 - smooth(0, 0.08, S.dist(p, 0))) : 0));
  sk.ao((a, p, i) => Math.max(a, comp[i] ? 0.75 : p.y > 0.66 && p.z > 0.05 && Math.abs(p.x) < 0.15 ? 0.7 : p.y > 0.15 ? 0.85 : 0.65));
}

function extra(G) {
  const TW = joints(['hips', 'tail0', 'tail1'], [0, 0.08, 0.4], 0.08);
  COIL.build(G, (t, g) => ({ w: TW(t), tag: 2, paint: { shade: lerp(0.04, 0.0, clamp(g * 0.6)) }, ao: (1 - g * 0.25) * lerp(0.85, 1, smooth(0, 0.2, t)) }), { nu: 14, nv: 60, core: 0.9 });
  for (const sg of [1, -1]) {
    const s = sg > 0 ? 'L' : 'R', W = joints(['wing' + s, 'wingTip' + s], [0, 0.45], 0.2);
    fan(G, WF, -0.45, 1.25, wingReach, { na: 60, nr: 6, sg, thick: (a, k, r, R) => 0.03 * lerp(1, 0.5, smooth(0.1, 0.55, r)) * lerp(0.4, 1, smooth(0.05, 0.3, R)), bend: (a, k, r) => -0.12 * r * r },
      (a, k, r) => ({ w: W(r / 0.5), tag: 1, u: r / 0.56, v: k, ao: lerp(0.8, 1, smooth(0.05, 0.25, r)) }));
  }
}

const K = channels(PUFF_CH), { clip, gen } = K;
const crouch = { sq: 0.12, lean: 0.2, up: -0.4, fw: 0.4, bend: 0.4, ear: -0.5 };
const wind = { hz: -0.07, sq: 0.1, twist: -0.6, hyaw: 0.4, lean: -0.1, upR: 0.6, fwR: -0.6, upL: 0.0, fwL: 0.7, bend: 0.4, angry: 1, mouth: 0.4, ear: -0.4 };
const strike = { hz: 0.12, y: 0.06, sq: -0.08, twist: 0.7, hyaw: -0.4, lean: 0.35, upR: -0.35, fwR: 1.3, upL: 0.0, fwL: -0.7, angry: 1, mouth: 1, ear: -0.5, fzL: 0.07, fyL: 0.04, flut: 1 };
const inhale = { y: 0.1, sq: -0.05, lean: -0.3, up: 0.6, fw: -0.1, bend: 0.3, angry: 0.6, ear: 0.4, glow: 0.5, fxK: 1, flut: 1.5, free: 1, toe: 0.5 };
const blow = { y: 0.12, hz: 0.06, sq: 0.03, lean: 0.3, hp: -0.1, up: -0.15, fw: 1.2, angry: 1, mouth: 1.1, ear: -0.5, shake: 0.3, glow: 0.6, fxK: 1, flut: 1.5, free: 1, toe: 0.5 };
const hit = { z: -0.08, sq: 0.12, lean: -0.4, hr: 0.25, up: 0.6, fw: 0.3, hurt: 1, mouth: 0.8, ear: -1, fyL: 0.05, fzL: 0.06 };
const joy = { happy: 1, mouth: 0.9, blush: 1, fxK: 0.8, flut: 1.2, wag: 1 };
const air = { ...joy, y: 0.2, sq: -0.1, lean: -0.15, up: 0.7, toe: 0.3, ear: 0.4 };
const land = { ...joy, sq: 0.14, up: 0.1, ear: -0.5, mouth: 0.7 };
const ko = { down: 1, tilt: -0.55, roll: -0.75, spin: 0.2, sq: 0.08, up: -0.5, fw: 0.5, free: 1, blink: 1, mouth: 0.4, ear: -1 };
const guard = { sq: 0.1, lean: 0.25, hp: 0.15, twist: 0.3, hyaw: -0.3, up: 0.1, fw: 1.25, bend: 0.9, angry: 1, blink: 0.4, ear: -0.9 };
const metro = (k, e, n = 3) => { const s = Math.sin(k * TAU * n); return { ...mixPose({ up: 0.8, fw: 0.3, bend: 0.2, fxK: 1, mouth: 0.6, wide: 0.4, flut: 0.8, ear: 0.3 }, e), side: s * 0.22 * e, hr: s * 0.2 * e, upL: (0.8 + s * 0.2) * e, upR: (0.8 - s * 0.2) * e }; };
const dance = (k, e) => { const s = Math.sin(k * TAU * 2), b = Math.abs(Math.sin(k * TAU * 4)); return { ...mixPose({ happy: 1, mouth: 0.8, blush: 1, flut: 1, fxK: 0.6, wag: 1.5 }, e), side: s * 0.2 * e, twist: s * 0.4 * e, y: b * 0.05 * e, upL: (0.2 + s * 0.5) * e, upR: (0.2 - s * 0.5) * e, fyL: Math.max(0, s) * 0.05 * e, fyR: Math.max(0, -s) * 0.05 * e, fzL: Math.max(0, s) * 0.04 * e, fzR: Math.max(0, -s) * 0.04 * e }; };
const [attack, attackF] = pair(clip, wind, strike, { ...strike, y: 0, sq: 0.08, fyL: 0, upR: -0.5, mouth: 0.6 });
const [shoot, shootF] = pair(clip, inhale, blow, { ...blow, y: 0.08, hz: 0.04, shake: 0.2 }, SHOOT);

const clips = {
  // Skip in with a fluttering bound.
  intro: clip(1.3, [[0, { ...crouch, sq: 0.2, blink: 1 }], [0.12, { ...crouch, sq: 0.18, wide: 0.6 }], [0.32, { y: 0.26, sq: -0.1, up: 0.7, mouth: 0.9, flut: 1.5, fxK: 1, free: 1, toe: 0.5, ear: 0.3, fzL: 0.06 }, 'out'],
    [0.52, { y: 0.22, up: 0.5, mouth: 0.8, flut: 1.5, fxK: 1, free: 1, toe: 0.5, hr: 0.25, wink: 1, fzL: 0.06 }], [0.68, { ...crouch, sq: 0.15, angry: 0.5 }, 'in'], [0.82, { lean: -0.15, up: 0.5, fw: 0.3, mouth: 1, angry: 0.7, ear: 0.4, flut: 0.8 }, 'back'], [1, {}]]),
  attack, shoot,
  charge: gen(1.1, 24, (k) => { const e = smooth(0, 0.2, k); return { ...metro(k, e, 2.5), glow: k, y: 0.08 * k, free: e, flut: 1.4 * e, shake: 0.3 * k, angry: 0.8 * e, wide: 0, mouth: 0.8 * e }; }),
  hit: clip(0.6, [[0, { ...hit, z: -0.03, sq: 0.16 }], [0.18, hit, 'snap'], [0.5, { z: -0.03, sq: 0.08, lean: 0.15, hr: -0.15, hurt: 1, mouth: 0.4, ear: -0.6, fw: 0.6, up: -0.3 }], [0.75, { angry: 0.8 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.05, fyL: 0, hr: 0.4 }, 'out'], [0.42, { hr: -0.4, side: -0.2, blink: 0.6, mouth: 0.4, up: -0.6, ear: -0.8 }],
    [0.75, { ...ko, sq: 0.12 }, 'in'], [0.87, { ...ko, y: 0.04, roll: -0.66 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.08, { wide: 0.8, sq: -0.05 }], [0.22, { ...guard, sq: 0.14, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.1, land, 'out'], [0.27, { ...air, hr: 0.3, twist: 0.4 }, 'out'], [0.42, land, 'in'], [0.58, { ...air, hr: -0.3, twist: -0.4 }, 'out'], [0.73, land, 'in'], [0.85, { ...joy, hr: 0.3, upL: 0.7, upR: -0.1, fwR: 0.8 }, 'back'], [1, {}]]),
  taunt: gen(1.3, 26, (k) => ({ ...dance(k, envelope(k)), happy: 0, wink: envelope(k) })),
  sing: gen(1.6, 32, (k) => { const e = envelope(k), s = Math.sin(k * TAU * 2); return { ...mixPose({ happy: 1, blush: 1, lean: -0.2, up: 0.0, fw: 1, bend: 0.8, fxK: 0.8, flut: 0.6 }, e), mouth: (0.6 + 0.35 * Math.sin(k * TAU * 6)) * e, side: s * 0.2 * e }; }),
};
const fast = { attack: attackF, shoot: shootF };
const fidgets = [
  gen(3.0, 48, (k) => dance(k, envelope(k))),
  gen(2.6, 40, (k) => metro(k, envelope(k), 4)),
  // a long, floating skip
  clip(3.0, [[0, {}], [0.12, crouch], [0.4, { y: 0.28, up: 0.4, flut: 1.5, free: 1, toe: 0.6, happy: 1, mouth: 0.7, fxK: 0.8, twist: 0.4, fzL: 0.06, fzR: -0.04 }, 'out'], [0.65, { y: 0.3, up: 0.5, flut: 1.5, free: 1, toe: 0.6, happy: 1, mouth: 0.7, fxK: 0.8, twist: -0.4, fzL: 0.06, fzR: -0.04 }], [0.88, { sq: 0.1, up: 0.0, flut: 0.3 }], [1, {}]]),
  clip(2.4, [[0, {}], [0.2, { hyaw: 0.7, hr: 0.3, wide: 0.5, fw: 0.6, bend: 0.6 }], [0.45, { hyaw: 0.7, hr: 0.3, fw: 0.6, bend: 0.6 }], [0.62, { hyaw: -0.6, hr: -0.3, mouth: 0.6, fw: 0.6, bend: 0.6 }], [0.85, { hyaw: -0.6, hr: -0.3, mouth: 0.5, fw: 0.6, bend: 0.6 }], [1, {}]]),
];

function rig(ctx) {
  const { B, o } = ctx;
  const glints = makeFx('glint', [[0, 0.25, 0]], { n: 16, size: 0.05, spread: 0.62, c0: ctx.shiny ? [0.9, 2.2, 1.5] : [2.2, 0.9, 1.6], c1: [2.2, 1.9, 1.0] });
  ctx.bones[0].add(glints.mesh);
  const legs = ['L', 'R'].map((s) => new Leg(B['thigh' + s], B['calf' + s], B['toe' + s], [0.2, 0, 1]));
  let ph = 0, wag = 0;
  return puffRig(ctx, K, {
    cy: 0.45, r: 0.3, reach: 0.7, slide: 0.3, armTip: TIP, waddle: 0.1, squash: 0.6, jelly: 0.5, earAmp: 0.7, leanK: 0.75, fx: [glints],
    extra(c, st) {
      // Legs are fused to the body, so drive them with IK from the shared rig's foot targets.
      const free = Math.max(0.35, clamp(st.g('free')), st.dn, st.air * 0.8), toe = clamp(st.g('toe'), -0.4, 0.6);
      const s = Math.sin(c.gait), co = Math.cos(c.gait);
      st.sides.forEach((S, i) => {
        const fz = clamp(o['fz' + S.s] + s * S.sg * 0.06 * st.mv, -0.08, 0.08), fy = clamp(o['fy' + S.s] + Math.max(0, co * S.sg) * 0.045 * st.mv, 0, 0.06);
        legs[i].solve(o.fx, fy + st.air * 0.02, fz, toe * 0.6 + fy * 4 * st.mv, 0, free);
      });
      for (const S of st.sides) {
        const el = clamp(o['up' + S.s] + 0.25 * st.mv, -0.7, 0.45), az = clamp(o['fw' + S.s], -0.8, 1.3) * 0.7 + Math.max(0, el) * 0.6;
        S.arm.pose(el, az, clamp(o.bend, -0.5, 1) * 0.6);
      }
      const fl = clamp(st.g('flut') + st.mv * 0.5 + st.air * 0.5, 0, 1.6) * (1 - st.dn);
      ph += c.dt * (3.5 + fl * 11);
      const amp = 0.05 + 0.2 * Math.min(fl, 1);
      for (const S of st.sides) {
        B['wing' + S.s].rotation.set(0, S.sg * (0.08 * fl + Math.sin(ph) * amp + st.dn * 1.1), S.sg * (Math.sin(ph) * 0.1 * fl - st.dn * 0.3));
        B['wingTip' + S.s].rotation.set(0, S.sg * Math.sin(ph - 0.9) * amp * 0.6, 0);
      }
      const b0 = Math.sin(c.t * 2.4) * 0.025;
      B.tuft0.rotation.set(st.lagY.x * 0.18 - st.lagZ.x * 0.15 + b0, 0, st.lagX.x * 0.2);
      B.tuft1.rotation.set(st.lagY.x * 0.12, 0, st.lagX.x * 0.15 + b0);
      wag += c.dt * (2.5 + o.wag * 6);
      B.tail0.rotation.set(st.lagY.x * 0.12, Math.sin(wag) * (0.05 + 0.12 * Math.min(o.wag, 1.5)) * (1 - st.dn) + st.lagX.x * 0.25, 0);
      B.tail1.rotation.set(Math.sin(wag - 1) * 0.04, 0, 0);
      glints.set(c.t, st.fx);
    },
  });
}

export default evolved({
  id: 'clefable', size: 1.7, height: 1.0, radius: 0.42, center: 0.48,
  res: 0.005, tris: 7600, floor: 0, blend: 0.04, skinSoft: 0.03,
  base: { c: 0xffc8d2, c2: 0xf8b0c0, lo: 0.05, hi: 0.8 },
  colors: { brown: 0x6a4038, wing: { c: 0xf6a6c2, c2: 0xe488aa }, shade: 0xffc8d2, claw: { c: 0xfff6f2, spec: 0.1 } },
  shiny: { base: { c: 0xc8ecd4, c2: 0xa4dcc0 }, brown: 0x3c7a68, wing: { c: 0x7cd0b0, c2: 0x54b494 }, shade: 0xc8ecd4 },
  shinyLook: { line: 0x1e4a3c, ao: 0xa0c8c0, glow: 0xc0ffd8 },
  face: { iris: [0x2a1c2a, 0x5c4a68, 0x140c14] },
  line: 0x5a2434, outline: 0x8a4058, outlineShiny: 0x2e6a58, ao: 0xd8a0bc, glow: 0xffc0e0,
  shade: { shade: 0xffe0ec, rim: 0.45, soft: 0.22, ramp: -0.08 },
  build, skin, extra, rig,
  tag: (p, comp) => (comp ? 3 : 0),
  anim: {
    plan: 'float', fall: 'custom', cadence: 10,
    battle: K.battle({ lean: 0.12, up: 0.0, fw: 0.5, bend: 0.5, angry: 0.5, flut: 0.2 }),
    windup: K.windup({ ...inhale, y: 0.04, angry: 0.4 }),
    strike: K.strike({ ...blow, y: 0.04, angry: 0.5, mouth: 1, shake: 0.2 }),
    clips, fast, fidgets,
  },
});
