import * as THREE from 'three';
import { mon, mixPose, channels, PUFF_CH, puffRig, envelope, f, spot, aim, decal, eyeRig, mouthRig, V, arr, earFrame, curve, ramp, tubeGeo, roll, rollSdf, rollSeam, chainW, makeFx, clamp, lerp, smooth, TAU } from '../families/pikachu.js';

const C = [0, 0.42, 0];
const EAR = earFrame([0.16, 0.64, -0.02], [0.43, 0.965, -0.05], [0.2, 0.1, 1]);
const SH = [0.27, 0.4, 0.04], EL = [0.35, 0.375, 0.08], HA = [0.405, 0.355, 0.12];
const TIP = arr(V(HA).add(V(HA).sub(V(EL)).normalize().multiplyScalar(0.06)));
const WING = [0.14, 0.5, -0.23];
const TAIL = [0, 0.25, -0.25];
const CURL = { c: [0.0, 0.725, 0.215], X: [0.95, 0, -0.3], Y: [0.15, 0.85, -0.5], r0: 0.085, r1: 0.03, a0: Math.PI * 0.65, turns: -1.4, push: 0.03,
  lead: [[-0.01, 0.68, 0.0], [-0.04, 0.755, 0.08], [-0.06, 0.79, 0.14]],
  r: [[0, 0.08], [0.15, 0.078], [0.32, 0.056], [0.55, 0.042], [0.8, 0.032], [1, 0.018]] };
const TX = new THREE.Vector3(Math.sin(0.45), 0, -Math.cos(0.45));
const tat = (a, b) => V(TAIL).addScaledVector(TX, a).add(new THREE.Vector3(0, b, 0));
const COIL = { c: tat(0.15, 0.07), X: TX, Y: [0, 1, 0], r0: 0.115, r1: 0.04, a0: -Math.PI * 0.5, turns: 1.5, wide: 1.3, core: 0.9, nu: 14, nv: 56,
  lead: [tat(-0.1, -0.02), tat(0.03, -0.04)],
  r: [[0, 0.085], [0.2, 0.08], [0.45, 0.064], [0.7, 0.05], [1, 0.032]] };

function claw(S, a, d, len, r, o = {}) { S.spike(arr(a), arr(V(a).addScaledVector(V(d).normalize(), len)), r, { color: 'claw', nu: 8, seg: 5, pow: 1.3, r1: 0.003, ...o }); }

function build(S, def) {
  S.bone('hips', 'root', C);
  S.ball([0, 0.35, 0.01], [0.335, 0.285, 0.3]);
  S.ball([0, 0.53, 0.0], [0.3, 0.24, 0.275], { k: 0.12 });
  S.both(() => S.ball([0.14, 0.45, 0.06], [0.18, 0.16, 0.2], { k: 0.1 }));

  const F = [0, 0.52, 0.0];
  const eye = spot(S, F, aim(0.4, 0.08), 0.2);
  const cheek = spot(S, F, aim(0.62, -0.2), 0.1);
  const mouth = spot(S, F, aim(0, -0.24), 0.5);
  S.mouth({ at: mouth.at, n: mouth.n, none: true, inside: 0xa82840, tongue: 0xff8a9a });

  S.both(() => {
    const at = (t, d = 0) => arr(EAR.A.clone().addScaledVector(EAR.D, t * EAR.L).addScaledVector(EAR.N, d));
    const eb = S.chain('ear', 'hips', [at(0.2), at(0.55), at(1)], null, { kind: 'custom', sided: true, bare: true });
    S.with({ group: 'ear' }, () => {
      const o = { flat: 0.68, up: arr(EAR.N) };
      const r = (t) => 0.012 + 0.15 * (1 - t) ** 0.85;
      const N = 6;
      for (let i = 0; i < N; i++) S.limb(at(i / N), at((i + 1) / N), r(i / N), r((i + 1) / N), { ...o, bone: i < 3 ? eb[0] : eb[1], k: i ? 0.012 : 0.05 });
    });
    S.shell({ group: 'limb', res: 0.0045, tris: 1800 }, () => {
      S.bone('armL', 'hips', SH); S.bone('foreL', 'armL', EL);
      S.limb([0.22, 0.41, 0.03], EL, 0.09, 0.075, { bone: 'armL' });
      S.limb(EL, HA, 0.075, 0.062, { bone: 'foreL', k: 0.015 });
      const d = V(HA).sub(V(EL)).normalize(), up = new THREE.Vector3(0, 1, 0); up.addScaledVector(d, -up.dot(d)).normalize();
      const sd = new THREE.Vector3().crossVectors(up, d).normalize();
      S.ball(HA, 0.062, { bone: 'foreL', k: 0.015 });
      for (const k of [-1, 1]) {
        const fd = d.clone().addScaledVector(sd, k * 0.35).normalize(), a = V(HA).addScaledVector(fd, 0.03), b = a.clone().addScaledVector(fd, 0.035);
        S.limb(arr(a), arr(b), 0.034, 0.026, { bone: 'foreL', k: 0.012 });
        claw(S, b.clone().addScaledVector(fd, 0.014), fd.clone().addScaledVector(up, -0.3), 0.032, 0.015, { bone: 'foreL' });
      }
      const td = d.clone().multiplyScalar(0.6).addScaledVector(up, 0.8).normalize(), ta = V(HA).addScaledVector(td, 0.03);
      S.limb(arr(ta), arr(ta.clone().addScaledVector(td, 0.045)), 0.03, 0.02, { bone: 'foreL', k: 0.012 });
    });
    S.shell({ group: 'limb', res: 0.005, tris: 1400, floor: 0 }, () => {
      S.bone('pawL', 'root', [0.17, 0.1, 0.03]);
      const yaw = 0.4, fw = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), o = new THREE.Vector3(0.17, 0, 0.03);
      const at2 = (a, y) => arr(o.clone().addScaledVector(fw, a).setY(y));
      S.ball(at2(0, 0.11), [0.12, 0.1, 0.125]);
      S.limb(at2(0.02, 0.07), at2(0.14, 0.058), 0.098, 0.07, { k: 0.04 });
      claw(S, V(at2(0.195, 0.06)), fw.clone().setY(-0.3), 0.04, 0.024, { bone: 'pawL' });
    });
    S.bone('wingL', 'hips', WING);
  });
  S.chain('tuft', 'hips', [[0, 0.7, 0.08], [-0.02, 0.74, 0.17], [0, 0.72, 0.28]], null, { kind: 'custom', bare: true });
  rollSdf(S, CURL, ['hips', 'tuft0', 'tuft1', 'tuft1'], { k: 0.035 });
  S.paint('shade', () => S.ball(CURL.c, 0.14), { only: ['tuft'] });
  S.chain('tail', 'hips', [TAIL, [0, 0.3, -0.36], [0, 0.36, -0.45]], null, { kind: 'custom', bare: true });

  def.glsl = /* glsl */`
    if (vP0.z < .99) {
      col = mix(fPal(0, p.y), (uPal[0]*vec3(.86,.6,.74)), p.y > .6 && p.z > 0. ? 0. : clamp(1.-vP0.z,0.,1.));
      float sd = 1.;
      if (p.y > .6 && p.z > 0.) sd = ${rollSeam(CURL, 0.05, 1.15)};
      else if (p.z < -.2 && vP0.w > .5) sd = ${rollSeam(COIL, 0.0, 1.12)}*.8;
      col = mix(col, (uPal[0]*vec3(.86,.6,.74)), (1.-smoothstep(0.,.016,sd))*.7);
      col = mix(col, uLine*1.6, cFill(sd-.0028)*.55);
    } else if (q.y > .7 && q.x > .2) {
      ${EAR.glsl}
      float d = (.58-ef.y)*${f(EAR.L)} + ef.x*.25;
      col = mix(col, uPal[1], cFill(d));
    }`;
  def.glslFace = /* glsl */`
  if (p.z > .08 && p.y > .36) {
    ${decal('ck', cheek)}
    if (abs(ckD) < .08) col = mix(col, uPal[2], cFill(cEll(cRot(.25)*ck, vec2(.042,.024)))*(.8+.2*uFace.y));
    {
      ${decal('m', mouth, 'p')}
      if (abs(mD) < .08 && abs(m.x) < .1 && abs(m.y) < .12) ${mouthRig({
        w: 0.05, open: 0.055, line: 0.003, narrow: 0.95, lift: 0.1, rest: '.32*(1.-uEye.y)', fang: [0.022, 0.009, 0.016],
        curve: `float sm = 1.-uEye.y*2.-uEye.w*1.6; curve = .016*sm*(tc*tc-.4);`,
      })}
    }
    {
      ${decal('e', eye)}
      if (abs(eD) < .07 && length(e) < .12) {
        vec2 er = vec2(.027,.043)*(1.+uEye2.z*.12);
        e = cRot(.08)*e;
        float shape = cEll(e, er);
        float wink = side > 0. ? uFx.y : 0.;
        // the little crease beside each eye
        vec2 cr = e - vec2(.012, .004);
        float cd = abs(length(cr*vec2(1.,.8))-.044)-.0022*(1.-smoothstep(.0,.03,abs(cr.y)));
        col = mix(col, uLine, cFill(max(max(cd, 0.034-cr.x), abs(cr.y)-.032))*.8);
        ${eyeRig({ line: 0.0008, lineTop: 0.003, angryK: 0.7, lookK: 0.15, exprR: 0.036, expr: 1.1, pre: 'if (wink > .5) { happy = 1.; shut = 1.; vis = 0.; inside = 0.; }', inner: `
          vec2 g = e - ip;
          ec = mix(uIris2, uIris, smoothstep(-.9,-.1,g.y/er.y)); ec = mix(ec, uIris3, smoothstep(0.,.8,g.y/er.y));
          vec2 gp = vec2(g.x*side, g.y);
          float gl = cFill(cEll(gp-vec2(er.x*.25, er.y*.38-angry*er.y*.3), vec2(er.x*.42, er.y*.28)));
          ec = mix(ec, vec3(1.), gl); gGlint = gl;` })}
      }
    }
  }`;
}

function skin(sk, S) {
  const comp = sk.shells();
  sk.blur(6);
  sk.soften(3, (p, i) => (!comp[i] && p.y < 0.6 ? 1 : 0));
  sk.graft((p, i) => (comp[i] && p.y > 0.28 ? 0.8 * (1 - smooth(0, 0.06, S.dist(p, 0))) : 0));
  sk.ao((a, p, i) => Math.max(a, comp[i] ? 0.72 : p.y > 0.6 && p.z > 0.1 && Math.abs(p.x) < 0.16 ? 0.7 : p.y > 0.2 ? 0.85 : 0.65));
}

function extra(G) {
  const shadeOf = (g) => ({ shade: lerp(0.035, 0.0, clamp(g)) });
  roll(G, COIL, (t, g) => ({ w: t < 0.1 ? [['hips', 1 - t / 0.1], ['tail0', t / 0.1]] : chainW(['tail0', 'tail1'], t * 1.5), paint: shadeOf(g * 0.6), ao: (1 - g * 0.25) * lerp(0.85, 1, smooth(0, 0.2, t)) }));
  // three-lobed wings
  for (const sg of [1, -1]) {
    const o = new THREE.Vector3(WING[0] * sg, WING[1], WING[2]), bone = sg > 0 ? 'wingL' : 'wingR';
    const out = new THREE.Vector3(sg * 0.85, 0, -0.52).normalize(), up = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3().crossVectors(out, up);
    for (const [ang, len, w] of [[0.9, 0.27, 0.07], [0.42, 0.25, 0.064], [-0.05, 0.19, 0.055]]) {
      const d = out.clone().multiplyScalar(Math.cos(ang)).addScaledVector(up, Math.sin(ang));
      const a = o.clone().addScaledVector(d, -0.05), b = o.clone().addScaledVector(d, len);
      const cv = curve([a, a.clone().lerp(b, 0.5).addScaledVector(up, 0.015), b]);
      tubeGeo(G, cv, (t) => w * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.1))), () => ({ w: bone, paint: { shade: 0.02, claw: -1 } }), { nu: 10, nv: 12, up: arr(N), flat: 0.38 });
    }
  }
}

const K = channels(PUFF_CH), { clip, gen } = K;
const crouch = { sq: 0.12, lean: 0.2, up: -0.2, fw: 0.4, bend: 0.4, ear: -0.5 };
const wind = { hz: -0.07, sq: 0.1, twist: -0.6, hyaw: 0.4, lean: -0.1, upR: 0.9, fwR: -0.6, upL: 0.3, fwL: 0.7, bend: 0.4, angry: 1, mouth: 0.4, ear: -0.4 };
const strike = { hz: 0.12, y: 0.06, sq: -0.08, twist: 0.7, hyaw: -0.4, lean: 0.35, upR: 0.3, fwR: 1.3, upL: 0.3, fwL: -0.7, angry: 1, mouth: 1, ear: -0.5, fzL: 0.07, fyL: 0.04, flut: 1 };
const inhale = { y: 0.08, sq: -0.05, lean: -0.3, up: 0.9, fw: -0.1, bend: 0.3, angry: 0.6, ear: 0.4, glow: 0.5, fxK: 1, flut: 1.5, free: 1, toe: 0.5 };
const blow = { y: 0.1, hz: 0.06, sq: 0.03, lean: 0.3, hp: -0.1, up: 0.4, fw: 1.2, angry: 1, mouth: 1.1, ear: -0.5, shake: 0.3, glow: 0.6, fxK: 1, flut: 1.5, free: 1, toe: 0.5 };
const hit = { z: -0.08, sq: 0.12, lean: -0.4, hr: 0.25, up: 0.9, fw: 0.3, hurt: 1, mouth: 0.8, ear: -1, fyL: 0.05, fzL: 0.06 };
const joy = { happy: 1, mouth: 0.9, blush: 1, fxK: 0.8, flut: 1.2, wag: 1 };
const air = { ...joy, y: 0.2, sq: -0.1, lean: -0.15, up: 1.1, toe: 0.3, ear: 0.4 };
const land = { ...joy, sq: 0.15, up: 0.4, ear: -0.5, mouth: 0.7 };
const ko = { down: 1, tilt: -0.5, roll: 0.45, spin: 0.2, sq: 0.1, up: -0.3, fw: 0.5, free: 1, blink: 1, mouth: 0.4, ear: -0.8 };
const guard = { sq: 0.1, lean: 0.25, hp: 0.15, twist: 0.3, hyaw: -0.3, up: 0.45, fw: 1.25, bend: 0.9, angry: 1, blink: 0.4, ear: -0.9 };
// Metronome: both arms up, swaying side to side.
const metro = (k, e, n = 3) => { const s = Math.sin(k * TAU * n); return { ...mixPose({ up: 1.25, fw: 0.3, bend: 0.2, fxK: 1, mouth: 0.6, wide: 0.4, flut: 0.8, ear: 0.3 }, e), side: s * 0.22 * e, hr: s * 0.2 * e, upL: (1.2 + s * 0.15) * e, upR: (1.2 - s * 0.15) * e }; };
const dance = (k, e) => { const s = Math.sin(k * TAU * 2), b = Math.abs(Math.sin(k * TAU * 4)); return { ...mixPose({ happy: 1, mouth: 0.8, blush: 1, flut: 1, fxK: 0.6, wag: 1.5 }, e), side: s * 0.2 * e, twist: s * 0.4 * e, y: b * 0.05 * e, upL: (0.6 + s * 0.5) * e, upR: (0.6 - s * 0.5) * e, fyL: Math.max(0, s) * 0.05 * e, fyR: Math.max(0, -s) * 0.05 * e, fzL: Math.max(0, s) * 0.04 * e, fzR: Math.max(0, -s) * 0.04 * e }; };

const clips = {
  intro: clip(1.3, [[0, { ...crouch, sq: 0.2, blink: 1 }], [0.12, { ...crouch, sq: 0.18, wide: 0.6 }], [0.32, { y: 0.24, sq: -0.1, up: 1.1, mouth: 0.9, flut: 1.5, fxK: 1, free: 1, toe: 0.5, ear: 0.3 }, 'out'],
    [0.5, { y: 0.18, up: 0.8, mouth: 0.8, flut: 1.5, fxK: 1, free: 1, toe: 0.5, hr: 0.25, wink: 1 }], [0.66, { ...crouch, sq: 0.16, angry: 0.5 }, 'in'], [0.8, { lean: -0.15, up: 0.8, fw: 0.3, mouth: 1, angry: 0.7, ear: 0.4 }, 'back'], [1, {}]]),
  attack: clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.66, { ...strike, y: 0, sq: 0.08, fyL: 0, upR: 0, mouth: 0.6 }, 'out'], [1, {}]]),
  shoot: clip(1.0, [[0, {}], [0.3, inhale, 'out'], [0.42, blow, 'snap'], [0.78, { ...blow, y: 0.07, hz: 0.04, shake: 0.2 }], [1, {}]]),
  charge: gen(1.1, 24, (k) => { const e = smooth(0, 0.2, k); return { ...metro(k, e, 2.5), glow: k, y: 0.06 * k, free: e, shake: 0.3 * k, angry: 0.8 * e, wide: 0, mouth: 0.8 * e }; }),
  hit: clip(0.6, [[0, { ...hit, z: -0.03, sq: 0.18 }], [0.18, hit, 'snap'], [0.5, { z: -0.03, sq: 0.08, lean: 0.15, hr: -0.15, hurt: 1, mouth: 0.4, ear: -0.6, fw: 0.6 }], [0.75, { angry: 0.8 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.05, fyL: 0, hr: 0.4 }, 'out'], [0.42, { hr: -0.4, side: -0.2, blink: 0.6, mouth: 0.4, up: -0.4, ear: -0.8 }],
    [0.75, { ...ko, sq: 0.14 }, 'in'], [0.87, { ...ko, y: 0.04, tilt: -0.42 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.08, { wide: 0.8, sq: -0.05 }], [0.22, { ...guard, sq: 0.15, glow: 0.3 }, 'back'], [0.78, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.1, land, 'out'], [0.27, { ...air, hr: 0.3, twist: 0.4 }, 'out'], [0.42, land, 'in'], [0.58, { ...air, hr: -0.3, twist: -0.4 }, 'out'], [0.73, land, 'in'], [0.85, { ...joy, hr: 0.3, upL: 1.1, upR: 0.3, fwR: 0.8 }, 'back'], [1, {}]]),
  taunt: gen(1.3, 26, (k) => ({ ...dance(k, envelope(k)), happy: 0, wink: envelope(k) })),
  sing: gen(1.6, 32, (k) => { const e = envelope(k), s = Math.sin(k * TAU * 2); return { ...mixPose({ happy: 1, blush: 1, lean: -0.2, up: 0.3, fw: 1, bend: 0.8, fxK: 0.8, flut: 0.6 }, e), mouth: (0.6 + 0.35 * Math.sin(k * TAU * 6)) * e, side: s * 0.2 * e }; }),
};
const fast = {
  attack: clip(0.55, [[0, wind], [0.25, strike, 'snap'], [0.55, { ...strike, y: 0, sq: 0.08, fyL: 0, upR: 0, mouth: 0.6 }, 'out'], [1, {}]]),
  shoot: clip(0.8, [[0, { ...inhale, y: 0.03 }], [0.15, blow, 'snap'], [0.72, { ...blow, y: 0.07, hz: 0.04, shake: 0.2 }], [1, {}]]),
};
const fidgets = [
  gen(3.0, 48, (k) => dance(k, envelope(k))),
  gen(2.6, 40, (k) => metro(k, envelope(k), 4)),
  // flutter up and drift down
  clip(2.8, [[0, {}], [0.12, crouch], [0.4, { y: 0.22, up: 0.7, flut: 1.5, free: 1, toe: 0.6, happy: 1, mouth: 0.7, fxK: 0.8, twist: 0.4 }, 'out'], [0.65, { y: 0.25, up: 0.8, flut: 1.5, free: 1, toe: 0.6, happy: 1, mouth: 0.7, fxK: 0.8, twist: -0.4 }], [0.88, { sq: 0.1, up: 0.3, flut: 0.3 }], [1, {}]]),
  clip(2.4, [[0, {}], [0.2, { hyaw: 0.7, hr: 0.3, wide: 0.5, fw: 0.6, bend: 0.6 }], [0.45, { hyaw: 0.7, hr: 0.3, fw: 0.6, bend: 0.6 }], [0.62, { hyaw: -0.6, hr: -0.3, mouth: 0.6, fw: 0.6, bend: 0.6 }], [0.85, { hyaw: -0.6, hr: -0.3, mouth: 0.5, fw: 0.6, bend: 0.6 }], [1, {}]]),
];

function rig(ctx) {
  const { B, o } = ctx;
  const glints = makeFx('glint', [[0, 0.2, 0]], { n: 14, size: 0.055, spread: 0.58, c0: [2.2, 0.9, 1.6], c1: [2.2, 1.9, 1.0] });
  ctx.bones[0].add(glints.mesh);
  let ph = 0, wag = 0;
  return puffRig(ctx, K, {
    cy: 0.42, r: 0.32, tuck: 0.05, reach: 0.7, armTip: TIP, stride: 0.07, lift: 0.05, waddle: 0.12, squash: 0.8, jelly: 0.6, earAmp: 0.7, fx: [glints],
    extra(c, st) {
      const fl = clamp(st.g('flut') + st.mv * 0.5 + st.air * 0.5, 0, 1.6) * (1 - st.dn);
      ph += c.dt * (4 + fl * 16);
      for (const S of st.sides) { const w = B['wing' + S.s]; w.rotation.set(0, S.sg * (Math.sin(ph) * (0.08 + 0.35 * Math.min(fl, 1)) + st.dn * 0.4), S.sg * (0.1 * fl + Math.sin(ph) * 0.1 * fl)); }
      const b0 = Math.sin(c.t * 2.4) * 0.025;
      B.tuft0.rotation.set(st.lagY.x * 0.18 - st.lagZ.x * 0.15 + b0, 0, st.lagX.x * 0.2);
      B.tuft1.rotation.set(st.lagY.x * 0.12, 0, st.lagX.x * 0.15 + b0);
      wag += c.dt * (2.5 + o.wag * 6);
      B.tail0.rotation.set(st.lagY.x * 0.15, Math.sin(wag) * (0.06 + 0.15 * Math.min(o.wag, 1.5)) * (1 - st.dn) + st.lagX.x * 0.3, 0);
      B.tail1.rotation.set(Math.sin(wag - 1) * 0.05, 0, 0);
      glints.set(c.t, st.fx);
    },
  });
}

export default mon({
  id: 'clefairy', size: 1, height: 1.0, radius: 0.45, center: 0.48,
  res: 0.005, tris: 12000, blend: 0.04, skinSoft: 0.025,
  base: { c: 0xffbccb, c2: 0xf6a0b6, lo: 0.1, hi: 0.8 },
  colors: { brown: 0x6e4034, blush: 0xf47c9c, shade: 0xffbccb, claw: { c: 0xfff4f0, spec: 0.1 } },
  shiny: { base: { c: 0xffc6dc, c2: 0xfaa8c8 }, brown: 0x7d9c58, blush: 0xf584b0 },
  face: { iris: [0x2a1c22, 0x5c3c48, 0x140c10] },
  line: 0x5a2434, outline: 0x8a3a50, ao: 0xd8a0bc, glow: 0xffc0e0,
  shade: { shade: 0xffe0ec, rim: 0.45, soft: 0.22, ramp: -0.08 },
  build, skin, extra, rig,
  anim: {
    plan: 'float', fall: 'custom', cadence: 11,
    battle: K.battle({ lean: 0.12, up: 0.3, fw: 0.5, bend: 0.5, angry: 0.5, flut: 0.2 }),
    windup: K.windup({ ...inhale, y: 0.04, angry: 0.4 }),
    strike: K.strike({ ...blow, y: 0.04, angry: 0.5, mouth: 1, shake: 0.2 }),
    clips, fast, fidgets,
  },
});
