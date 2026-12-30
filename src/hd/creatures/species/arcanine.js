import { add, sub, norm, lerp, rng, f, v2, v3, field, aim, ramp, path, chain, nose, plume, tuft, flowLock, ear, legs, partsGLSL, canineEyes, jaw, decal, quadAnim, quadRig, canine, clip } from '../families/arcanine.js';

// Arcanine: a great striped hound with a shaggy cream mane, plumed tail and hock tufts.

const HC = [0, 0.75, 0.31];
const H = (x, y, z) => add(HC, [x, y, z]);
const FRONT = { j: [[0.1, 0.47, 0.15], [0.11, 0.27, 0.12], [0.11, 0.075, 0.16]], r: [0.09, 0.07, 0.062], paw: [0.074, 0.045, 0.082], toes: 3,
  thigh: [[0.1, 0.42, 0.15], [0.075, 0.11, 0.09]] };
const HIND = { j: [[0.1, 0.48, -0.24], [0.115, 0.2, -0.34], [0.115, 0.075, -0.29]], r: [0.09, 0.056, 0.055], paw: [0.07, 0.043, 0.08], toes: 3,
  thigh: [[0.105, 0.4, -0.22], [0.092, 0.145, 0.13], [-0.35, 0, 0]], via: [[0.115, 0.33, -0.18], 0.07] };
const TAIL = path([[0, 0.54, -0.32], [0, 0.66, -0.43], [0, 0.8, -0.5], [0, 0.87, -0.61], [0, 0.82, -0.73], [0, 0.71, -0.81], [0, 0.6, -0.9]]);
const JAW = jaw({ hinge: H(0, -0.07, 0.07), wMax: 0.075, depth: 0.052, open: 0.55, fangs: 0.026, smile: 0.016, cut: 0.06 });
const EAR_A = H(0.1, 0.035, 0.0), EAR_B = H(0.3, 0.11, -0.05);

function build(S, def) {
  S.bone('hips', 'root', [0, 0.5, -0.22]);
  S.ball([0, 0.5, -0.23], [0.135, 0.135, 0.16]);
  S.bone('spine', 'hips', [0, 0.5, -0.1]);
  S.ball([0, 0.5, -0.07], [0.135, 0.135, 0.18], { k: 0.08 });
  S.bone('chest', 'spine', [0, 0.5, 0.05]);
  S.ball([0, 0.5, 0.12], [0.15, 0.17, 0.17], { k: 0.08 });
  S.bone('neck', 'chest', [0, 0.58, 0.2]);
  S.limb([0, 0.55, 0.16], H(0, -0.05, -0.05), 0.11, 0.09, { k: 0.06 });
  S.bone('head', 'neck', H(0, -0.06, -0.04));
  S.with({ color: 'mHead' }, () => {
    S.ball(HC, [0.135, 0.12, 0.125], { k: 0.04 });
    S.both(() => S.ball(H(0.065, -0.045, 0.04), [0.085, 0.075, 0.085], { k: 0.04 }));
    S.ball(H(0, -0.035, 0.12), [0.08, 0.055, 0.085], { k: 0.04 });
    S.both(() => S.ball(H(0.035, -0.05, 0.14), [0.055, 0.045, 0.065], { k: 0.03 }));
  });
  JAW.carve(S);
  const F = field(S);
  S.both(() => legs(S, FRONT, HIND));

  S.with({ color: 'fur', group: 'fur' }, () => {
    // chest mane
    S.ball([0, 0.5, 0.2], [0.165, 0.17, 0.14], { bone: 'chest', k: 0.05 });
    S.ball([0, 0.41, 0.24], [0.12, 0.12, 0.1], { bone: 'chest', k: 0.07 });
    S.ball([0, 0.62, 0.2], [0.16, 0.13, 0.15], { bone: 'neck', k: 0.06 });
    S.ball([0, 0.64, 0.11], [0.13, 0.1, 0.13], { bone: 'neck', k: 0.06 });
    // head mane
    S.ball(H(0, 0.03, -0.08), [0.165, 0.15, 0.12], { bone: 'head', k: 0.04 });
    S.both(() => S.ball(H(0.12, -0.075, -0.05), [0.07, 0.075, 0.075], { bone: 'head', k: 0.05 }));
    S.ball(H(0, 0.12, -0.02), [0.115, 0.085, 0.115], { bone: 'head', k: 0.05 });
    S.limb(H(0, 0.13, 0.04), H(0, 0.025, 0.118), 0.07, 0.014, { bone: 'head', k: 0.04, flat: 0.6, up: [0, 0.5, 1] });
    S.R = field(S);
  });

  S.both(() => S.bone('earL', 'head', EAR_A));

  S.tail = chain(S, 'tail', 'hips', TAIL, 5, { end: 0.9 });

  const from = H(0, 0.01, 0.02), dir = aim(0.52, 0.08);
  const E = canineEyes(S, F, {
    from, dir, w: 0.042, h: 0.035, tilt: -0.1, kind: 'fierce', front: 0.3,
    color: 0x2a1c20, color2: 0x6a3a30, color3: 0x100a0c, iris: [0.42, 1.2], look: [-0.35, -0.15], anger: 0.4, blushAt: false, glintY: 0.1,
  });
  S.noseAt = F.out(H(0, -0.02, 0.08), [0, 0.05, 1]);
  JAW.register(S);
  def.glslFace = E;
  def.glsl = bodyGLSL(decal(F, 'mk', from, dir, 0.3));
}

function parts(P, S) {
  JAW.build(P);
  plume(P, TAIL, ramp([[0, 0.05], [0.2, 0.13], [0.42, 0.185], [0.62, 0.17], [0.82, 0.11], [1, 0.005]]), { w: S.tail.w, up: [0, 0.4, 1], flat: 0.85, locks: [
    [0.36, 0, 0.2, 0.1, 0.45], [0.44, 1.0, 0.2, 0.1, 0.32], [0.44, -1.0, 0.2, 0.1, 0.32], [0.54, 0, 0.22, 0.1, 0.4],
    [0.62, 1.5, 0.2, 0.1, 0.32], [0.62, -1.5, 0.2, 0.1, 0.32], [0.7, 0.6, 0.2, 0.09, 0.38], [0.7, -0.6, 0.2, 0.09, 0.38],
    [0.76, 2.3, 0.17, 0.08, 0.38], [0.76, -2.3, 0.17, 0.08, 0.38], [0.58, 2.8, 0.17, 0.09, 0.35], [0.58, -2.8, 0.17, 0.09, 0.35],
  ] });
  const R = S.R, rnd = rng(59);
  const L = (from, d, flow, l, r, o = {}) => flowLock(P, R, R.out(from, d), flow, l, r, { w: 'chest', center: from, flat: 0.65, nb: 0.5, ...o });
  // crown swept up and back
  const C = (a, m, b, r, n) => tuft(P, H(...a), H(...m), H(...b), r, { w: 'head', n, sn: norm(sub(H(...m), H(0, 0.06, -0.02))), flat: 0.7, full: 0.35, base: 0.7, pow: 1.15, belly: 1, nb: 0.5, ao0: 0.92, nu: 8, nv: 7 });
  C([0, 0.1, 0.07], [0, 0.26, 0.06], [0, 0.33, -0.06], 0.09, [0, 0.5, 1]);
  C([0, 0.13, 0.02], [0, 0.27, -0.08], [0, 0.29, -0.22], 0.09, [0, 1, 0.2]);
  C([0, 0.12, -0.04], [0, 0.2, -0.16], [0, 0.18, -0.29], 0.085, [0, 1, -0.2]);
  C([0, 0.08, -0.08], [0, 0.11, -0.2], [0, 0.06, -0.3], 0.08, [0, 1, -0.4]);
  for (const s of [-1, 1]) {
    C([s * 0.04, 0.1, 0.05], [s * 0.12, 0.22, 0.02], [s * 0.17, 0.26, -0.09], 0.08, [s * 0.5, 0.6, 0.7]);
    C([s * 0.07, 0.1, 0.02], [s * 0.15, 0.17, -0.01], [s * 0.21, 0.2, -0.1], 0.065, [s * 0.8, 0.5, 0.5]);
    C([s * 0.05, 0.12, -0.01], [s * 0.13, 0.21, -0.1], [s * 0.18, 0.22, -0.23], 0.075, [s * 0.6, 0.8, 0]);
    C([s * 0.08, 0.1, -0.04], [s * 0.16, 0.15, -0.1], [s * 0.22, 0.14, -0.2], 0.065, [s, 0.5, 0]);
    C([s * 0.06, 0.08, -0.08], [s * 0.12, 0.11, -0.18], [s * 0.15, 0.07, -0.28], 0.07, [s * 0.6, 0.6, -0.5]);
  }
  // cheeks
  for (const s of [-1, 1]) for (const [a, z, l] of [[-0.25, 0.3, 0.13], [-0.6, 0.35, 0.14], [-0.95, 0.3, 0.12], [-0.3, -0.3, 0.15], [-0.7, -0.3, 0.15], [-1.1, -0.1, 0.12]]) {
    L(H(0, -0.02, -0.04), [s * Math.cos(a), Math.sin(a), z], [s, -0.8, -0.4], l, 0.065, { w: 'head', lift: 0.75, flat: 0.6 });
  }
  // back of the neck
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.6;
    L([0, 0.63, 0.15], [Math.sin(a), 0.25 + (i & 1) * 0.2, -Math.cos(a)], [Math.sin(a) * 0.5, -0.8, -1], 0.15 + rnd() * 0.03, 0.08, { w: 'neck', lift: 0.4 });
  }
  // collar and chest
  const nc = [0, 0.6, 0.2], cc = [0, 0.5, 0.2], lc = [0, 0.45, 0.22];
  for (const s of [-1, 1]) for (const a of [1.0, 1.5, 2.0]) {
    const d = [s * Math.sin(a), -0.1, Math.cos(a)];
    L(nc, d, [d[0] * 0.6, -1, -0.3], 0.15 + rnd() * 0.03, 0.075, { w: 'neck', lift: 0.5 });
  }
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.52, d = [Math.sin(a), -0.1 - (i & 1) * 0.2, Math.cos(a)];
    L(cc, d, [d[0] * 0.5, -1, 0], 0.17 + rnd() * 0.04, 0.085, { lift: 0.42 });
  }
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.65, d = [Math.sin(a), -0.5, Math.cos(a)];
    L(lc, d, [d[0] * 0.3, -1, 0.1], 0.18 - Math.abs(i) * 0.03, 0.075, { lift: 0.3 });
  }
  nose(P, S.noseAt, 0.022, { wide: 1.35, tall: 0.85, sink: 0.35 });
  P.both(() => {
    // hock tufts
    const k = HIND.j[1];
    const T = (a, m, b, r, n = [1, 0, 0]) => tuft(P, add(k, a), add(k, m), add(k, b), r, { w: 'hLoL', n, sn: norm(add(n, [0, 0.3, 0])), flat: 0.8, full: 0.35, base: 0.3, pow: 1.1, belly: 1, nb: 0.35, ao0: 0.85, nu: 8, nv: 7 });
    T([0.0, -0.12, 0.03], [0.01, 0.04, -0.07], [0.02, 0.24, -0.23], 0.11);
    T([0.0, -0.08, 0.0], [0.015, 0.03, -0.14], [0.03, 0.1, -0.28], 0.085);
    T([0.0, -0.1, 0.0], [0.01, -0.05, -0.12], [0.02, -0.01, -0.22], 0.065);
    T([0.0, -0.07, 0.0], [0.08, 0.05, -0.07], [0.12, 0.17, -0.16], 0.075, [1, 0.3, 0.5]);
    T([0.0, -0.06, 0.0], [-0.04, 0.06, -0.08], [-0.05, 0.16, -0.18], 0.06, [-1, 0.3, 0.3]);
    ear(P, EAR_A, EAR_B, [0.2, 0.1, 1], { W: 0.07, T: 0.026, cup: 0.025, rim: 0.66, end: 0.82, start: 0.15, w: 'earL', nu: 18, nv: 12,
      prof: (t) => (t < 0.45 ? lerp(0.6, 1, Math.sin((t / 0.45) * 1.57)) : Math.pow(Math.max(0, 1 - (t - 0.45) / 0.55), 0.9) * (1 + 0.2 * Math.sin(((t - 0.45) / 0.55) * Math.PI))) });
  });
}

const stripe = (a, b, w, bow = 0.01, s = 1) => `sd = min(sd, aStripe(sp, ${v2(...a)}, ${v2(...b)}, ${f(w)}, ${f(bow)}, ${f(s)}));`;
const bodyGLSL = (mk) => /* glsl */`{
  vec3 coat = fPal(0, p.y), fur = fPal(1, p.y);
  col = coat; gSheen = .2;
  ${partsGLSL({ fur: 'fur', coat: 'coat' })}
  else {
    float mFur = cLayer(vP0.x), mLeg = cLayer(vP1.y), mHind = cLayer(vP1.z), mHead = cLayer(vP1.w);
    float sd = 1.;
    vec2 sp = vec2(atan(q.x, q.y - .5 + 1e-6) * .14, q.z);
    ${stripe([-0.02, 0.06], [0.24, -0.02], 0.03, 0.02, 1)}
    ${stripe([-0.02, -0.05], [0.28, -0.14], 0.032, 0.02, 2)}
    ${stripe([-0.02, -0.16], [0.26, -0.25], 0.032, 0.02, 3)}
    ${stripe([-0.02, -0.27], [0.2, -0.36], 0.028, 0.015, 7)}
    vec2 fl = aLimb(q, ${v3(FRONT.j[2])}, ${v3(FRONT.j[0])});
    float zz = abs(fract(fl.x / 3.14159 + .5) - .5) * 2.;
    float chev = abs(fl.y - (.07 + .07 * zz)) - .026;
    float chev2 = abs(fl.y - (.22 + .06 * zz)) - .024 * (1. - smoothstep(1.2, 2.6, abs(fl.x)));
    sd = mix(sd, min(chev, chev2), mLeg);
    float hd = 1.;
    { vec2 sp = q.zy; float sd = 1.;
      ${stripe([-0.38, 0.52], [-0.14, 0.42], 0.03, -0.02, 4)}
      ${stripe([-0.38, 0.41], [-0.15, 0.33], 0.028, -0.02, 5)}
      hd = sd; }
    sd = mix(sd, hd, mHind);
    col = mix(col, uPal[2], fFill(sd) * (1. - mHead));
    vec3 h = q - ${v3(HC)};
    // orange mask around the eyes; everything else on the head is cream
    ${mk}
    float mask = cEll(cRot(-.25) * (mk - vec2(.008, .004)), vec2(.068, .046));
    mask = cSmin(mask, fStroke(mk, vec2(.03, .01), vec2(.075, .03), .032, .02), .02);
    mask = max(mask, .014 + max(0., h.y + .01) * .75 - h.x);
    mask = max(mask, -mkD - .05);
    float head = fFill(-mask) * max(mHead, step(-.2, h.z) * step(-.12, h.y));
    float belly = aEll3(p, vec3(0., .37, -.05), vec3(.09, .06, .22)) + (aJag(p.z * 30., 3.) - .5) * .02;
    col = mix(col, fur, max(max(head, fFill(belly + mLeg + mHind)), mFur));
  }
}`;

export default canine({
  id: 'arcanine', size: 2.2, height: 1.08, radius: 0.6, center: 0.52, tris: 6200, res: 0.0055,
  base: { c: 0xf5923e, c2: 0xe67a30, lo: 0.0, hi: 0.7 },
  colors: { fur: { c: 0xfff0d4, c2: 0xeed2aa, lo: 0.2, hi: 0.9 }, mark: 0x2c2a30, ear: { c: 0xf0dcc4, c2: 0xc0a48c } },
  shiny: { base: { c: 0xc8382c, c2: 0xa42424 }, fur: { c: 0xf4c860, c2: 0xe0a040 }, mark: 0x3a2a30, ear: { c: 0xe8c8a0, c2: 0xb89070 } },
  line: 0x4a2414, lineCol: [0x6a3418, 0x5a1c14], ao: 0xd8a898,
  build, parts,
  embers: { at: [[0.2, 0.5, 0.3], [-0.2, 0.5, 0.3], [0.22, 0.7, 0.2], [-0.22, 0.7, 0.2], [0, 0.95, 0.25], [0.1, 0.85, -0.55], [-0.1, 0.85, -0.55], [0.15, 0.55, -0.1], [-0.15, 0.55, -0.1]], n: 26, size: 0.045, rise: 0.5, idle: 0.25 },
  anim: quadAnim({ cadence: 9, energy: 0.8, breath: 2.4, hop: 0.8, k: 1.1,
    battle: { hy: -0.03, fzL: 0.07, fzR: -0.05, angry: 0.6, mouth: 0.2 },
    clips: (P) => {
      const howl = { aux: 0.25, lean: -0.2, hp: -0.5, sq: -0.05, mouth: 1.2, angry: 0.7, ear: -0.3, aux2: 1, tLift: 0.6, glow: 1, shake: 0.5 };
      const glare = { hy: -0.04, hz: 0.04, lean: 0.12, hp: -0.12, mouth: 0.6, angry: 1, ear: -0.5, fzL: 0.08, fzR: -0.04, tLift: 0.4, glow: 0.5 };
      const swipeUp = { aux: 0.55, hz: -0.04, lean: -0.1, twist: -0.3, hyaw: 0.25, fyR: 0.2, fzR: 0.14, angry: 1, mouth: 0.9, ear: -0.6, tLift: 0.4 };
      const swipe = { z: 0.08, hz: 0.14, hy: -0.04, lean: 0.12, twist: 0.35, hyaw: -0.3, hp: -0.1, fzR: 0.22, fyR: 0.05, fzL: 0.06, angry: 1, mouth: 1.2, ear: -0.8, tLift: 0.2 };
      return {
        intro: [1.9, [[0, { ...P.crouch, sq: 0.12, blink: 1 }], [0.12, { ...P.crouch, angry: 0.6 }], [0.26, { y: 0.12, sq: -0.06, aux: 0.3, hp: -0.2, mouth: 0.6, angry: 0.6, fy: 0.07, by: 0.05, glow: 0.4 }, 'out'], [0.36, { ...P.crouch, angry: 1, glow: 0.6 }, 'in'],
          [0.48, howl, 'back'], [0.7, { ...howl, shake: 0.4, hp: -0.55 }], [0.84, glare, 'out'], [1, {}]]],
        attack: [0.85, [[0, {}], [0.3, swipeUp, 'out'], [0.46, swipe, 'snap'], [0.56, { ...swipe, fyR: 0, mouth: 0.3, hp: 0.1 }, 'snap'], [0.75, { ...swipe, fyR: 0, mouth: 0.4, twist: 0.2 }], [1, {}]]],
        taunt: [1.5, [[0, {}], [0.2, { ...howl, glow: 0.6 }, 'out'], [0.6, { ...howl, glow: 0.6, hp: -0.55, shake: 0.3 }], [0.8, glare], [1, {}]]],
        happy: [1.5, [[0, {}], [0.15, P.land, 'out'], [0.35, { ...P.cheer, y: 0.1, aux: 0.5, hp: -0.4, glow: 0.5 }, 'out'], [0.55, P.land, 'in'], [0.75, { ...P.land, hy: 0, sq: 0, hr: 0.25, hp: -0.2 }], [1, {}]]],
      };
    },
    fidgets: [
      // a proud look over the shoulder, then a short howl
      clip(3.2, [[0, {}], [0.15, { hyaw: 0.7, twist: 0.2, ear: 0.4 }], [0.35, { hyaw: 0.7, twist: 0.2 }], [0.5, { hp: -0.55, lean: -0.15, mouth: 1, blink: 1, tLift: 0.4 }], [0.8, { hp: -0.6, lean: -0.15, mouth: 1, blink: 1, tLift: 0.4 }], [1, {}]]),
    ],
  }),
  rig: quadRig({ jaw: JAW, rear: 0.4, center: [0, 0.5, 0], stride: 0.13, lift: 0.08, wagRate: 2.5, wagAmp: 0.1,
    tails: [{ names: ['tail0', 'tail1', 'tail2', 'tail3', 'tail4'], tip: TAIL(0.5), rest: [0.6, 0.05, -1], fold: 0.6 }] }),
});
