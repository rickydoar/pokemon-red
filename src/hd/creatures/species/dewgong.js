import { mon, V, A, f, clamp, lerp, smooth, profile, spine, body, chainW, mixW, paddleFrame, scallopFin, fang, darkEye, channels, clipSet, Spring, rot, turn, twist, ground, place } from '../families/dewgong.js';

// Dewgong: a sleek white sea lion that glides through the air with its tail curled high.

const HOVER = 0.14;
const H = [0, 0.64, 0.36], HR = [0.168, 0.152, 0.162];
const hp = (x, y, z) => [H[0] + x, H[1] + y, H[2] + z];

const SP = spine([[0, 0.6, 0.33], [0, 0.5, 0.29], [0, 0.39, 0.21], [0, 0.31, 0.08], [0.01, 0.28, -0.08], [0.03, 0.3, -0.24], [0.06, 0.37, -0.39], [0.1, 0.49, -0.5], [0.14, 0.62, -0.51], [0.17, 0.71, -0.45]]);
const RAD = profile([[0, 0.128], [0.1, 0.165], [0.2, 0.212], [0.3, 0.212], [0.42, 0.172], [0.55, 0.124], [0.7, 0.082], [0.85, 0.054], [1, 0.034]]);
const BONES = ['neck', 'chest', 'core', 'tail0', 'tail1', 'tail2', 'tail3', 'tail4'];
const AT = [0.05, 0.16, 0.29, 0.42, 0.55, 0.68, 0.81, 0.94];
const J = (i) => (i < 2 ? (AT[i] + AT[i + 1]) / 2 : i === 2 ? AT[2] : (AT[i - 1] + AT[i]) / 2);
const bodyW = chainW(BONES, AT);
const TAIL = BONES.slice(3);
// Per tail joint: the axis that curls it and the axis that sways it sideways.
const TAX = TAIL.map((n, i) => { const T = SP.tan(J(i + 3)), X = V(1, 0, 0); X.addScaledVector(T, -X.dot(T)).normalize(); return { X, Y: V().crossVectors(X, T).normalize() }; });
const P_FIN = 1, P_FANG = 2, P_FLUKE = 3;

// Fore flipper: leading edge outward, trailing edge toward the tail.
const FIN = paddleFrame([0.14, 0.43, 0.22], [0.82, -0.36, -0.44], [0.25, 0.65, 0.72]);
const FS = FIN.X.z > 0 ? 1 : -1; // sign of across pointing forward
const FIN_EDGE = [[0.52, 0.06], [0.51, -0.04], [0.47, -0.13], [0.41, -0.21], [0.33, -0.26]].map(([a, b]) => [a, b * FS]);
const FIN_T = SP.at(FIN.O);

// Fluke.
const TIP = SP(1), TT = SP.tan(1);
const FLUKE = paddleFrame(TIP.clone().addScaledVector(TT, -0.08), TT, [1, 0.15, 0.75]);
const LS = FLUKE.X.z > 0 ? 1 : -1; // across sign pointing into the curl
const FLUKE_EDGE = [[0.4, -0.02], [0.42, 0.1], [0.4, 0.21], [0.34, 0.3], [0.25, 0.35]].map(([a, b]) => [a, b * LS]);

let EYE, EYEN, NOSE, MOUTH;

function sculpt(S) {
  S.bone('core', 'root', A(SP(J(2))));
  S.bone('chest', 'core', A(SP(J(1))));
  S.bone('neck', 'chest', A(SP(J(0))));
  S.bone('head', 'neck', hp(0, -0.07, -0.04));
  for (let i = 3; i < BONES.length; i++) S.bone(BONES[i], BONES[i - 1], A(SP(J(i))));
  S.bone('fluke0', 'tail4', A(FLUKE.at(0.09, 0.01 * LS))); S.bone('fluke1', 'fluke0', A(FLUKE.at(0.22, 0.1 * LS)));
  S.both(() => { S.bone('fin0L', 'chest', A(FIN.at(0.05, 0))); S.bone('fin1L', 'fin0L', A(FIN.at(0.22, -0.04 * FS))); S.bone('fin2L', 'fin1L', A(FIN.at(0.35, -0.07 * FS))); });

  body(S, SP, RAD, (t) => BONES[Math.min(BONES.length - 1, Math.floor(t * BONES.length))], { n: 40 });
  S.ball([0, 0.37, 0.2], [0.2, 0.21, 0.2], { bone: 'core', k: 0.07 });
  S.with({ bone: 'head' }, () => {
    S.ball(H, HR, { k: 0.07 });
    S.both(() => S.ball(hp(0.055, -0.045, 0.01), [0.118, 0.105, 0.135], { k: 0.04 }));
    S.limb(hp(0, 0.125, 0.0), hp(0, 0.215, -0.005), 0.036, 0.006, { k: 0.025 });
    // broad muzzle
    S.both(() => S.ball(hp(0.066, -0.064, 0.115), [0.096, 0.05, 0.078], { k: 0.035, rot: [0, 0.35, -0.1] }));
    S.ball(hp(0, -0.058, 0.14), [0.078, 0.046, 0.066], { k: 0.03 });
    // chin
    S.ball(hp(0, -0.122, 0.07), [0.092, 0.055, 0.092], { k: 0.03 });
  });
  EYE = S.surf(hp(0, 0.022, 0), [0.62, 0.05, 1]);
  EYEN = A(V(S.normal(EYE)).lerp(V(0, 0, 1), 0.25).normalize());
  NOSE = S.surf(hp(0, -0.012, 0), [0, -0.02, 1]);
  MOUTH = S.surf(hp(0, -0.104, 0), [0, -0.05, 1]);
}

function mesh(G, S) {
  G.both(() => {
    const root = bodyW(FIN_T), ch = chainW(['fin0L', 'fin1L', 'fin2L'], [0.25, 0.55, 0.85]);
    scallopFin(G, FIN, {
      edge: FIN_EDGE, root: 0.035, lobes: 3, notch: 0.07, fold: 0.01, bend: -0.1, cup: 0.03, lead: 0.18, trail: -0.12, thick: [0.034, 0.011], nu: 36,
      part: P_FIN, w: (u, v) => mixW(root, ch(v), smooth(0.0, 0.25, v)), ao: (u, v) => lerp(0.65, 1, smooth(0.05, 0.35, v)),
    });
    const a = V(S.surf(hp(0.085, -0.088, 0.07), [0.15, -0.4, 1], -0.012));
    fang(G, a, a.clone().add(V(0.004, -0.054, 0.008)), 0.021, { bow: [0.002, 0, 0.006], part: P_FANG, layer: 0, w: 'head', pow: 0.75, bulge: 0.15, line: 0.6 });
  });
  const ch = chainW(['tail4', 'fluke0', 'fluke1'], [0.1, 0.42, 0.82]);
  scallopFin(G, FLUKE, {
    edge: FLUKE_EDGE, root: 0.03, lobes: 3, notch: 0.08, fold: 0.011, bend: 0.04, cup: -0.04, lead: 0.16, trail: -0.14, thick: [0.036, 0.011], nu: 36,
    part: P_FLUKE, w: (u, v) => ch(v), ao: (u, v) => lerp(0.85, 1, smooth(0, 0.3, v)),
  });
}

function edit(p) {
  const t = SP.at(p);
  let w = bodyW(t);
  const d = Math.hypot(p.x / 0.18, (p.y - H[1] + 0.02) / 0.17, (p.z - H[2] - 0.02) / 0.19);
  if (t < 0.2) w = mixW(w, 'head', Math.max(smooth(1.3, 0.95, d), smooth(0.06, -0.04, t)));
  return { w, uv: [t, 0, 0], face: t < 0.15 };
}

// ---------- animation ----------
const K = channels(['fwd', 'lift', 'shift', 'pitch', 'yaw', 'bank', 'squash', 'rear', 'reach', 'bend', 'nod', 'look', 'cant', 'upL2', 'upR2', 'fwL2', 'fwR2', 'beat2', 'curl', 'sway', 'wave', 'shiver', 'fall', 'twirl']);

function rig(ctx) {
  const k = K.view(ctx.o);
  const st = { ph: Math.random() * 6, sw: 0, curl: new Spring(70, 8), sway: new Spring(60, 7), rear: new Spring(120, 11), fin: [new Spring(110, 10), new Spring(110, 10)], fw: [new Spring(110, 10), new Spring(110, 10)], twirl: 0 };
  const Y = V(0, 1, 0);
  const fins = [1, -1].map((s) => { const F = V(FIN.F.x * s, FIN.F.y, FIN.F.z); return { s, n: s > 0 ? 'L' : 'R', F, up: V().crossVectors(F, Y).normalize() }; });
  return (ctx) => {
    const { B, o, t, dt, mv, bat, pivot } = ctx;
    const fall = clamp(k.fall, 0, 1), live = 1 - fall;
    const wave = Math.max(0, k.wave) + mv * 1.0 + bat * 0.25 + o.wag * 0.3;
    st.ph += dt * (2.2 + wave * 4.5) * live; st.sw += dt * (3 + k.beat2 * 9 + mv * 3) * live;
    const ph = st.ph, br = Math.sin(t * 2.0) * live;
    const sh = (k.shiver + o.shake) * 0.006;
    const sq = clamp(k.squash + o.sq * 0.5, -0.2, 0.25);
    pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.4);
    st.twirl = ctx.clip !== 'happy' ? 0 : ctx.k > 0.8 ? 1 : k.twirl;
    const bob = Math.sin(t * 1.8) * 0.03 * live;
    const yaw = k.yaw + st.twirl * Math.PI * 2 - 0.3 * bat * live * (1 - mv);
    place(pivot, [0, 0.35, 0.08], k.pitch + 0.22 * mv * live + Math.sin(ph) * 0.05 * mv, yaw, k.bank + o.roll + Math.sin(t * 1.1) * 0.03 * live + fall * 1.2,
      k.shift + Math.sin(t * 70) * sh, (HOVER + k.lift + bob) * live + Math.sin(t * 83) * sh * 0.5, k.fwd);

    const rear = clamp(k.rear - o.lean * 0.5, -0.8, 1.2), rearL = st.rear.step(rear, dt);
    const bend = k.bend + o.twist * 0.4, look = clamp(k.look + o.hyaw + 0.28 * bat * live * (1 - mv) - k.yaw * 0.5, -1.1, 1.1);
    const arch = rear * 0.4 + br * 0.015;
    rot(B.core, -arch * 0.3, bend * 0.1, 0);
    rot(B.chest, -arch * 0.6 + k.reach, bend * 0.3, 0);
    B.chest.position.z += k.reach * 0.4;
    rot(B.neck, -arch * 0.5 + k.reach * 1.5, bend * 0.3 + look * 0.35, k.cant * 0.3);
    rot(B.head, k.nod + o.hp * 0.6 + arch * 1.1 - k.reach * 2 - 0.15 * mv * live + br * 0.02, look * 0.6, k.cant * 0.7 + o.hr);

    // Tail: curl > 0 tightens the arc.
    const curl = st.curl.step(k.curl + o.tLift * 0.3 - mv * 0.5, dt), sway = st.sway.step(k.sway, dt);
    const amp = (0.035 + 0.07 * Math.min(wave, 1.8)) * live;
    TAIL.forEach((n, i) => {
      const g = 0.5 + i * 0.25, w = Math.sin(ph - i * 0.8);
      turn(B[n], TAX[i].X, (clamp(curl, -1.2, 1.2) * 0.12 + w * amp) * g - fall * 0.2 * g);
      turn(B[n], TAX[i].Y, (sway * 0.14 + Math.sin(ph * 0.5 - i * 0.7) * amp * 0.8) * g - bend * 0.12);
    });
    const fl = Math.sin(ph - 5 * 0.8) * amp * 2.2;
    turn(B.fluke0, FLUKE.X, fl + curl * 0.15);
    turn(B.fluke1, FLUKE.X, Math.sin(ph - 5) * amp * 3 + (k.curl - curl) * -0.3);

    fins.forEach(({ s, n, F, up }, i) => {
      const stroke = Math.sin(st.sw + i * 0.3), beat = (0.12 + 0.3 * Math.min(1, k.beat2) + 0.2 * mv) * live;
      let u = st.fin[i].step(i ? k.upR2 : k.upL2, dt) + stroke * beat - arch * 0.3;
      let fw = st.fw[i].step(i ? k.fwR2 : k.fwL2, dt) + Math.cos(st.sw + i * 0.3) * 0.08 * live - mv * 0.2;
      if (fall > 0) { u = lerp(u, s > 0 ? -0.5 : 0.9, fall); fw = lerp(fw, -0.4, fall); }
      u = clamp(u, -0.7, 1.1); fw = clamp(fw, -0.45, 0.9);
      const b0 = B['fin0' + n], b1 = B['fin1' + n], b2 = B['fin2' + n];
      turn(b0, up, u * 0.8); turn(b0, Y, -s * fw * 0.8);
      twist(b0, F, s * 0.15 * stroke * live);
      const lag = (rear - rearL) * 0.6;
      turn(b1, up, u * 0.2 + Math.sin(st.sw + i * 0.3 - 1) * beat * 0.7 - lag); turn(b1, Y, -s * fw * 0.2);
      turn(b2, up, u * 0.1 + Math.sin(st.sw + i * 0.3 - 2) * beat * 0.8 - lag);
    });
    ground(ctx, fall);
  };
}

const both = (u, fw = 0) => ({ upL2: u, upR2: u, fwL2: fw, fwR2: fw });
const crouch = { lift: -0.08, rear: -0.3, nod: 0.2, squash: 0.1, curl: 0.8, ...both(-0.3, 0.3) };
const call = { lift: 0.08, rear: 0.8, nod: -0.4, squash: -0.05, mouth: 1, ...both(0.7, 0.1), curl: 0.8, wave: 1.2, beat2: 0.6, angry: 0.3 };
const wind = { fwd: -0.12, lift: 0.04, rear: 0.7, pitch: -0.15, nod: -0.1, curl: 0.8, squash: 0.06, angry: 1, ...both(0.6, 0.4) };
const strike = { fwd: 0.26, lift: 0.0, rear: -0.3, reach: 0.08, pitch: 0.25, nod: 0.3, curl: -1, squash: -0.08, angry: 1, mouth: 0.6, wave: 1.5, ...both(0.1, -0.6) };
const inhale = { fwd: -0.08, lift: 0.04, rear: 0.8, nod: -0.35, squash: 0.06, angry: 0.7, glow: 0.4, curl: 0.8, ...both(0.6, 0.2), mouth: 0.2 };
const exhale = { fwd: 0.08, rear: 0.1, reach: 0.08, pitch: 0.08, nod: -0.1, squash: -0.04, angry: 1, mouth: 1.2, glow: 0.5, shiver: 0.5, curl: -0.5, wave: 1, ...both(0.4, -0.5) };
const hit = { fwd: -0.12, lift: 0.03, rear: 0.6, pitch: -0.15, nod: -0.4, cant: 0.3, bank: 0.2, squash: 0.08, hurt: 1, mouth: 0.8, ...both(0.7, 0.5), curl: 0.6, wave: 1.2 };
const joy = { lift: 0.14, rear: 0.6, nod: -0.25, squash: -0.06, happy: 1, blush: 1, mouth: 0.9, ...both(0.7, 0.2), beat2: 1, curl: 0.6, wave: 1.5 };
const low = { lift: -0.04, rear: 0, squash: 0.08, happy: 1, blush: 1, mouth: 0.5, ...both(0.2, 0), beat2: 1, curl: 0.2, wave: 1.2 };
const ko = { down: 1, fall: 1, blink: 1, mouth: 0, rear: -0.4, nod: 0.1, cant: 0.2, yaw: 0.4 };
const guard = { fwd: -0.06, lift: -0.04, yaw: 0.7, rear: -0.35, nod: 0.3, curl: 0.9, sway: 0.6, squash: 0.08, angry: 0.8, blink: 0.5, ...both(-0.6, -0.45), glow: 0.3 };
const charge = { lift: -0.03, rear: 0.1, nod: 0.2, squash: 0.06, angry: 1, glow: 0.4, shiver: 0.5, curl: 1, wave: 0.8, ...both(0.4, 0.2), beat2: 0.5 };

export default mon({
  id: 'dewgong', size: 1.5, height: 1.0, hover: HOVER, radius: 0.5, center: 0.45, res: 0.006, tris: 7500, blend: 0.04, skinSoft: 0.04, aoReach: 0.12,
  base: { c: 0xf2f5fb, c2: 0xd6e0f0, lo: 0.1, hi: 0.7 },
  colors: { fang: { c: 0xffffff, spec: 0.2 }, tip: 0xc4d4f0 },
  shiny: { base: { c: 0xf4e2b8, c2: 0xe4c698 }, tip: 0xe0aa80 },
  iris: [0x16141a, 0x6a5048], shinyIris: [0x1a1418, 0x3a78b0],
  shinyLook: { outline: 0x7a5428, ao: 0xd8a888, shade: 0xffe8d0, line: 0x4a2c18 },
  line: 0x2a3448, outline: 0x4a5a78, ao: 0xa8b4d8, glow: 0x90e0ff,
  shade: { shade: 0xd0dcff, rim: 0.35, soft: 0.22, ramp: -0.05, amb: 1.15 },
  mouthAt: hp(0, -0.1, 0.19), mouthBone: 'head',
  build: sculpt, mesh, edit, rig, relax: 6,
  glsl: /* glsl */`
  gGloss = .8;
  if ((vK.w > .5 && vK.w < 1.5) || vK.w > 2.5) {
    float n = 3.;
    float x = vK.x*n, d = abs(fract(x+.5)-.5);
    float on = step(.5, x)*step(x, n-.5);
    float cr = (1.-smoothstep(.0, .035, d))*smoothstep(.3, .6, vK.y)*(1.-smoothstep(.8, .97, vK.y))*on;
    col = mix(col, uPal[2], smoothstep(.4, 1., vK.y)*.5);
    col = mix(col, uLine, cr*.3);
  }`,
  get glslFace() {
    return darkEye({ at: EYE, n: EYEN, w: 0.032, h: 0.045, tilt: 0.06, glint: [0.1, 0.45, 0.42, 0.3], blush: [0.035, -0.05],
      shape: 'kSmax(cEll(e + vec2(0., er.y*.45), vec2(er.x, er.y*1.45)), -e.y - er.y*.8 + e.x*e.x*4., .014)' }) + `{
      if (p.z > ${f(H[2] + 0.04)}) {
        vec2 nz = vec2(p.x, p.y - ${f(NOSE[1])});
        col = mix(col, vec3(.02,.02,.03), kFill(cEll(nz, vec2(.022, .007))));
        // mouth under the muzzle
        float R = ${f(MOUTH[2] - H[2])};
        vec2 m = vec2(atan(p.x, p.z - ${f(H[2])})*R, p.y - ${f(MOUTH[1])});
        const float MW = .17;
        float tt = clamp(abs(m.x)/MW, 0., 1.3);
        float s = m.y - (.03*(1.-uEye.y*.9))*tt*tt*tt + .004;
        float op = uFace.x*smoothstep(.1,.3,uFace.x);
        float ow = .07, to = clamp(abs(m.x)/ow, 0., 1.2), pr = sqrt(max(1.-to*to, 0.));
        float lo = -.036*op*pr, hi = .006*op*pr;
        float inD = max(max(lo-s, s-hi), (to-1.)*ow);
        float ok = smoothstep(.02,.15,op);
        float lineD = max(abs(s)-.0032*(1.-.6*smoothstep(.6,1.,tt)), (tt-1.)*MW);
        col = mix(col, uLine, max(kFill(lineD), kFill(inD-.003)*ok)*.85);
        float v = clamp((s-lo)/max(hi-lo,1e-4),0.,1.);
        vec3 inner = mix(vec3(.45,.06,.1), vec3(.2,.02,.05), v);
        inner = mix(inner, vec3(.9,.3,.35), kFill(length(vec2(m.x/ow*1.1, (v+.05)*1.3))-.75));
        float inM = kFill(inD)*ok; col = mix(col, inner, inM); gIn = inM;
      }
    }`;
  },
  anim: {
    battle: K.stance({ rear: 0.1, angry: 0.35, curl: 0.2, ...both(0.15, 0.1) }),
    windup: K.stance(wind), strike: K.stance(strike),
    ...clipSet({
      intro: K.clip(1.3, [[0, { ...crouch, lift: -0.14, squash: 0.15, blink: 1 }], [0.15, crouch], [0.35, { lift: 0.16, rear: 0.5, pitch: -0.2, nod: -0.2, curl: -0.8, wave: 1.5, ...both(0.8), wide: 1, mouth: 0.5 }, 'out'], [0.55, { ...call, cant: 0.12 }, 'back'], [0.8, { ...call, cant: -0.1 }], [1, {}]]),
      charge: K.clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.8, { ...charge, glow: 0.9, shiver: 1, lift: 0.03, mouth: 0.3, beat2: 0.8 }], [1, {}]]),
      hit: K.clip(0.6, [[0, { ...hit, squash: 0.14 }], [0.2, hit, 'out'], [0.55, { fwd: -0.04, nod: 0.1, bank: -0.08, angry: 0.6, blink: 0.4 }], [1, {}]], { scaled: true }),
      faint: K.clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.7, blink: 0.5, lift: 0.08 }, 'out'], [0.45, { ...ko, fall: 0.3, blink: 0.6 }], [0.75, ko, 'in'], [0.85, { ...ko, fall: 0.9, lift: 0.3 }, 'out'], [1, ko]], { hold: true }),
      guard: K.clip(0.9, [[0, {}], [0.2, guard, 'back'], [0.75, { ...guard, glow: 0 }], [1, {}]]),
      happy: K.clip(1.4, [[0, {}], [0.12, low, 'out'], [0.3, { ...joy, cant: 0.2, twirl: 0.1 }, 'out'], [0.55, { ...joy, lift: 0.2, twirl: 0.8, cant: -0.1 }], [0.72, { ...low, twirl: 1 }, 'in'], [0.84, { ...low, lift: 0.03, twirl: 1 }], [1, { twirl: 1 }]]),
      taunt: K.clip(1.2, [[0, {}], [0.2, { rear: 0.5, nod: -0.3, cant: 0.3, upL2: 0.9, fwL2: 0.4, sway: 0.8, wave: 1, angry: 0.4, mouth: 0.5 }, 'back'], [0.45, { rear: 0.5, nod: -0.3, cant: -0.3, upL2: 0.5, fwL2: 0.4, sway: -0.8, wave: 1, angry: 0.4, mouth: 0.7 }], [0.7, { rear: 0.5, nod: -0.3, cant: 0.3, upL2: 0.9, fwL2: 0.4, sway: 0.8, wave: 1, angry: 0.4 }], [1, {}]]),
    }, K.action(0.75, 0.55, 0.3, wind, [[0.46, strike, 'snap'], [0.68, { ...strike, fwd: 0.2, nod: 0.2, curl: -0.5, mouth: 0.2 }]]),
    K.action(1.0, 0.8, 0.28, inhale, [[0.4, exhale, 'snap'], [0.78, { ...exhale, fwd: 0.05, shiver: 0.3 }]])),
    fidgets: [
      K.clip(2.8, [[0, {}], [0.2, { look: 0.8, cant: 0.2, sway: 0.6 }], [0.45, { look: 0.8, cant: 0.25, sway: 0.6 }], [0.65, { look: -0.8, cant: -0.2, sway: -0.6 }], [0.85, { look: -0.7, sway: -0.5 }], [1, {}]]),
      K.clip(2.6, [[0, {}], [0.3, { rear: 0.7, nod: -0.45, blink: 1, mouth: 1, ...both(0.8, -0.2), curl: -0.8 }], [0.65, { rear: 0.75, nod: -0.45, blink: 1, mouth: 0.8, ...both(0.85, -0.2), curl: -0.8, shiver: 0.2 }], [1, {}]]),
      K.clip(2.4, [[0, {}], [0.25, { lift: 0.1, pitch: -0.25, bank: 0.3, wave: 1.5, beat2: 0.8, curl: -0.6 }], [0.55, { lift: 0.12, pitch: 0.3, bank: -0.3, wave: 1.5, beat2: 0.8, curl: 0.8, happy: 1 }], [0.8, { lift: 0, pitch: 0.1, wave: 1, happy: 1 }], [1, {}]]),
    ],
  },
});
