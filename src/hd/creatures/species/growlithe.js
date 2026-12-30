import { add, norm, lerp, smooth, rng, f, v2, v3, field, aim, ramp, path, chain, nose, shagPlume, tuft, sub, ear, legs, toeTips, partsGLSL, canineEyes, canineMouth, flowLock, quadAnim, quadRig, canine, clip } from '../families/arcanine.js';

// Growlithe: a sturdy striped pup with a cream crest, ruff and plume tail.

const HC = [0, 0.64, 0.22];
const H = (x, y, z) => add(HC, [x, y, z]);
const FRONT = { j: [[0.105, 0.34, 0.12], [0.115, 0.2, 0.1], [0.115, 0.07, 0.13]], r: [0.088, 0.074, 0.068], paw: [0.072, 0.045, 0.075], toes: 2 };
const HIND = { j: [[0.11, 0.34, -0.17], [0.125, 0.16, -0.24], [0.125, 0.07, -0.2]], r: [0.09, 0.064, 0.06], paw: [0.068, 0.043, 0.075], toes: 3,
  thigh: [[0.12, 0.27, -0.16], [0.09, 0.14, 0.125], [-0.25, 0, 0]] };
const TAIL = path([[0, 0.39, -0.27], [0, 0.5, -0.37], [0, 0.62, -0.43], [0, 0.7, -0.52], [0, 0.69, -0.63], [0, 0.62, -0.7]]);
const RUFF = [0, 0.4, 0.16];
const EAR_A = H(0.12, 0.03, -0.02), EAR_B = H(0.29, 0.06, -0.08);

function build(S, def) {
  S.bone('hips', 'root', [0, 0.35, -0.16]);
  S.ball([0, 0.35, -0.16], [0.155, 0.155, 0.17]);
  S.bone('chest', 'hips', [0, 0.36, -0.02]);
  S.ball([0, 0.355, -0.03], [0.15, 0.15, 0.16], { k: 0.08 });
  S.ball([0, 0.37, 0.09], [0.16, 0.165, 0.16], { k: 0.08 });
  S.bone('neck', 'chest', [0, 0.46, 0.14]);
  S.limb([0, 0.42, 0.12], H(0, -0.06, -0.05), 0.125, 0.115, { k: 0.06 });
  S.bone('head', 'neck', H(0, -0.08, -0.04));
  S.with({ color: 'mHead' }, () => {
    S.ball(HC, [0.17, 0.155, 0.16], { k: 0.05 });
    S.both(() => S.ball(H(0.075, -0.055, 0.05), [0.11, 0.1, 0.11], { k: 0.05 }));
    // broad muzzle and chin
    S.ball(H(0, -0.04, 0.15), [0.105, 0.06, 0.095], { k: 0.05 });
    S.both(() => S.ball(H(0.055, -0.055, 0.155), [0.078, 0.06, 0.085], { k: 0.04 }));
    S.ball(H(0, -0.12, 0.125), [0.098, 0.07, 0.1], { k: 0.035 });
  });
  const F = field(S);
  S.both(() => legs(S, FRONT, HIND));

  S.with({ color: 'fur', group: 'fur' }, () => {
    // ruff
    S.ball(RUFF, [0.165, 0.15, 0.135], { bone: 'chest', k: 0.04 });
    S.ball([0, 0.32, 0.2], [0.11, 0.12, 0.1], { bone: 'chest', k: 0.06 });
    S.ball([0, 0.48, 0.13], [0.155, 0.1, 0.145], { bone: 'neck', k: 0.05 });
    S.R = field(S);

    // crest
    S.bone('crest', 'head', H(0, 0.11, 0.03));
    S.ball(H(0, 0.16, 0.03), [0.11, 0.085, 0.12], { k: 0.02, rot: [0.3, 0, 0] });
    S.ball(H(0, 0.15, 0.09), [0.07, 0.07, 0.065], { k: 0.06 });
    S.limb(H(0, 0.17, 0.05), H(0, 0.25, -0.02), 0.085, 0.04, { k: 0.06 });
    S.limb(H(0, 0.16, 0.0), H(0, 0.17, -0.12), 0.07, 0.04, { k: 0.06 });
  });
  S.both(() => S.bone('earL', 'head', EAR_A));
  S.tail = chain(S, 'tail', 'hips', TAIL, 4, { end: 0.9 });
  S.shell({ tris: 2600, res: 0.006, color: 'fur', group: 'fur' }, () => {
    shagPlume(S, S.tail, ramp([[0, 0.05], [0.25, 0.11], [0.5, 0.14], [0.75, 0.11], [1, 0.03]]), { up: [0, 0.5, 1], flat: 0.9, end: 0.9, lk: 0.05, locks: [
      [0.45, 0, 0.15, 0.075, 0.45], [0.6, 1.3, 0.16, 0.075, 0.35], [0.6, -1.3, 0.16, 0.075, 0.35], [0.68, 0, 0.16, 0.075, 0.3],
      [0.72, 2.5, 0.15, 0.07, 0.35], [0.72, -2.5, 0.15, 0.07, 0.35], [0.82, 0.9, 0.13, 0.06, 0.25], [0.82, -0.9, 0.13, 0.06, 0.25],
    ] });
  });

  const E = canineEyes(S, F, {
    from: H(0, 0.01, 0.02), dir: aim(0.5, 0.1), w: 0.052, h: 0.047, tilt: -0.08, kind: 'dog',
    color: 0x2a2028, color2: 0x5a4650, color3: 0x120c10, iris: [0.56, 1.1], look: [-0.3, -0.05], glintY: 0.3, anger: 0.5, blushAt: [0.03, -0.07],
  });
  S.noseAt = F.out(H(0, -0.012, 0.1), [0, 0.02, 1]);
  const mAt = F.out(H(0, -0.078, 0.05), [0, 0, 1]);
  const M = canineMouth(S, { at: mAt, axis: HC[2] + 0.1, w: 0.11, open: 0.065, smile: 0.026, cat: 0.006, fangs: 0.5, line: 0.0034, philtrum: 0.045, curve: '-.006 * sin(t * 3.14)', round: 0.6 });
  def.glslFace = M + E;
}

function parts(P, S) {
  const rnd = rng(58), R = S.R;
  // crest swept back
  const C = (a, m, b, r, n = [1, 0, 0]) => tuft(P, H(...a), H(...m), H(...b), r, { w: 'crest', n, flat: 0.7, full: 0.3, nb: 0.35, ao0: 0.9, sn: norm(sub(H(...m), H(0, 0.15, 0.02))), nv: 7 });
  C([0, 0.17, 0.08], [0, 0.31, 0.08], [0, 0.34, -0.05], 0.085, [0.3, 0.5, 1]);
  C([0, 0.18, 0.03], [0, 0.3, -0.05], [0, 0.29, -0.18], 0.085, [0, 1, 0.3]);
  C([0, 0.16, -0.02], [0, 0.23, -0.13], [0, 0.2, -0.24], 0.075);
  C([0, 0.13, -0.05], [0, 0.16, -0.15], [0, 0.12, -0.23], 0.06);
  for (const s of [-1, 1]) {
    C([s * 0.03, 0.17, 0.06], [s * 0.1, 0.27, 0.02], [s * 0.14, 0.28, -0.1], 0.07, [s * 0.5, 0.6, 0.6]);
    C([s * 0.05, 0.15, 0.0], [s * 0.12, 0.21, -0.08], [s * 0.15, 0.19, -0.18], 0.065, [s, 0.6, 0.2]);
  }
  const L = (from, d, flow, l, r, o = {}) => flowLock(P, R, R.out(from, d), flow, l, r, { w: 'chest', center: from, ...o });
  for (const s of [-1, 1]) for (const a of [1.05, 1.6, 2.15]) {
    const d = [s * Math.sin(a), -0.1, Math.cos(a)];
    L([0, 0.47, 0.13], d, [d[0] * 0.6, -1, -0.2], 0.11 + rnd() * 0.03, 0.07, { w: 'neck', lift: 0.6 });
  }
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.5, d = [Math.sin(a), -0.15 - (i & 1) * 0.15, Math.cos(a)];
    L(RUFF, d, [d[0] * 0.4, -1, 0.05], 0.14 + rnd() * 0.03, 0.075, { lift: 0.4 });
  }
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.62, d = [Math.sin(a), -0.5, Math.cos(a)];
    L([0, 0.36, 0.18], d, [d[0] * 0.3, -1, 0.1], 0.14 - Math.abs(i) * 0.022, 0.07, { lift: 0.3 });
  }
  nose(P, S.noseAt, 0.024, { wide: 1.35, tall: 0.85, sink: 0.35 });
  P.both(() => {
    ear(P, EAR_A, EAR_B, [0.3, 0.15, 1], { W: 0.09, T: 0.03, cup: 0.03, rim: 0.7, end: 0.8, w: 'earL', skew: 0.1,
      prof: (t) => (t < 0.3 ? lerp(0.85, 1, smooth(0, 0.3, t)) : Math.pow(Math.max(0, 1 - (t - 0.3) / 0.7), 0.85) * (1 + 0.15 * Math.sin(((t - 0.3) / 0.7) * Math.PI))) });
    for (const T of toeTips(FRONT)) P.claw(T.p, [T.u * 0.2, -0.35, 1], 0.036, 0.019, { w: 'fPawL', part: 4, nu: 8, nv: 5, curl: 0.15 });
  });
}

const stripe = (a, b, w, bow = 0.01, s = 1) => `sd = min(sd, aStripe(sp, ${v2(...a)}, ${v2(...b)}, ${f(w)}, ${f(bow)}, ${f(s)}));`;
const glsl = /* glsl */`{
  vec3 coat = fPal(0, p.y), fur = fPal(1, p.y);
  col = coat; gSheen = .2;
  ${partsGLSL({ fur: 'fur', coat: 'coat' })}
  else {
    float mFur = cLayer(vP0.x), mLeg = cLayer(vP1.y), mHind = cLayer(vP1.z), mHead = cLayer(vP1.w);
    float sd = 1.;
    vec2 sp = vec2(atan(q.x, q.y - .35 + 1e-6) * .15, q.z);
    ${stripe([-0.02, -0.06], [0.24, -0.1], 0.028, 0.015, 1)}
    ${stripe([-0.02, -0.15], [0.26, -0.2], 0.03, 0.015, 2)}
    ${stripe([-0.02, -0.24], [0.2, -0.3], 0.027, 0.01, 3)}
    vec2 fl = aLimb(q, ${v3(FRONT.j[2])}, ${v3(FRONT.j[1])});
    float chev = abs(fl.y - (.06 + .08 * abs(fl.x) / 3.14)) - .026 * (1. - .4 * smoothstep(1.5, 3., abs(fl.x)));
    sd = mix(sd, chev, mLeg);
    float hd = 1.;
    { vec2 sp = q.zy; float sd = 1.;
      ${stripe([-0.32, 0.33], [-0.1, 0.26], 0.028, -0.015, 4)}
      ${stripe([-0.32, 0.23], [-0.13, 0.18], 0.025, -0.012, 5)}
      hd = sd; }
    sd = mix(sd, hd, mHind);
    col = mix(col, uPal[2], fFill(sd) * (1. - mHead));
    vec3 h = q - ${v3(HC)};
    // muzzle: top edge runs under the eyes and curves down behind the cheek
    float back = max(0., .17 - h.z); float top = h.y - (.012 - 4.5 * back * back - .08 * h.x);
    float muz = max(fSmax(top, -(h.z + .01) + min(0., h.y + .08) * 1.5, .05), -h.y - .25);
    float throat = aEll3(p, vec3(0., .48, .24), vec3(.12, .16, .12));
    float belly = aEll3(p, vec3(0., .2, -.02), vec3(.11, .08, .22)) + (aJag(p.z * 30., 3.) - .5) * .02;
    float cream = fFill(min(min(muz, throat), belly + mLeg + mHind));
    col = mix(col, fur, max(cream, mFur));
  }
}`;

export default canine({
  id: 'growlithe', size: 1.1, height: 0.98, radius: 0.5, center: 0.47, tris: 8500, res: 0.0055,
  base: { c: 0xf59a48, c2: 0xe8843a, lo: 0.0, hi: 0.7 },
  colors: { fur: { c: 0xfff0d2, c2: 0xf0d8b0, lo: 0.2, hi: 0.9 }, mark: 0x2e2a30, ear: { c: 0xd8c0a8, c2: 0xa88c78 }, pale: { c: 0xfffcf4, c2: 0xd8d0c8 } },
  shiny: { base: { c: 0xc8382c, c2: 0xa42424 }, fur: { c: 0xf4c860, c2: 0xe0a040 }, mark: 0x3c2a30, ear: { c: 0xe0b890, c2: 0xb08868 } },
  line: 0x4a2414, lineCol: [0x6a3418, 0x5a1c14], ao: 0xd8a898,
  glsl, build, parts,
  embers: { at: [[0, 0.5, 0.3], [0, 0.45, 0.15], [0, 0.6, -0.5]], n: 14, size: 0.05, rise: 0.4 },
  anim: quadAnim({ cadence: 13, energy: 1.2, idle: { wag: 0.25 },
    clips: (P) => {
      const bark = { ...P.roar, aux: 0.25, hp: -0.3, fy: 0.03 };
      const shut = { ...bark, mouth: 0.1, hp: -0.1, aux: 0.05, fy: 0 };
      return {
        intro: [1.5, [[0, { ...P.crouch, sq: 0.14, blink: 1 }], [0.14, { ...P.crouch, angry: 0.5 }], [0.28, { y: 0.14, sq: -0.08, aux: 0.3, hp: -0.2, mouth: 0.7, angry: 0.6, fy: 0.06, by: 0.04, ear: 0.5, wag: 1.5 }, 'out'], [0.4, { ...P.crouch, angry: 0.8 }, 'in'],
          [0.5, bark, 'back'], [0.6, shut], [0.7, { ...bark, glow: 0.6 }, 'back'], [0.84, bark], [1, {}]]],
        taunt: [1.2, [[0, {}], [0.15, P.growl, 'back'], [0.3, { ...P.growl, mouth: 1.2, y: 0.04 }, 'out'], [0.42, { ...P.growl, mouth: 0.2 }], [0.55, { ...P.growl, mouth: 1.2, y: 0.04 }, 'out'], [0.68, { ...P.growl, mouth: 0.2 }], [0.82, P.growl], [1, {}]]],
      };
    },
    fidgets: [
      // panting happily
      clip(2.6, [[0, {}], ...[0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85].map((t, i) => [t, { happy: 1, mouth: i % 2 ? 0.6 : 0.9, hp: i % 2 ? 0 : -0.06, hr: 0.15, wag: 1.5, tLift: 0.4 }]), [1, {}]]),
    ],
  }),
  rig: quadRig({ center: [0, 0.4, 0], stride: 0.09, lift: 0.06, gait: 'bound', mane: ['crest'], maneAmp: 0.6, wagRate: 4,
    tails: [{ names: ['tail0', 'tail1', 'tail2', 'tail3'], tip: TAIL(0.6), rest: [0.6, 0.05, -1], fold: 0.6 }] }),
});
