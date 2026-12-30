import { mon, V, A, f, clamp, lerp, smooth, gauss, profile, spine, body, chainW, mixW, paddleFrame, fang, nose, darkEye, channels, clipSet, Spring, rot, turn, ground, place } from '../families/dewgong.js';

// Seel: a plump white seal pup with a cream muzzle, upturned tusks and its tongue out.

const H = [0, 0.43, 0.25], HR = [0.205, 0.178, 0.185];
const hp = (x, y, z) => [H[0] + x, H[1] + y, H[2] + z];

// Spine from the neck to the tail root.
const SP = spine([[0, 0.39, 0.2], [0, 0.28, 0.13], [0, 0.215, 0.01], [0, 0.2, -0.12], [0, 0.205, -0.24], [0, 0.26, -0.34], [0, 0.36, -0.4], [0, 0.45, -0.415]]);
const RAD = profile([[0, 0.15], [0.14, 0.185], [0.3, 0.225], [0.46, 0.22], [0.6, 0.165], [0.73, 0.1], [0.86, 0.06], [1, 0.048]]);
const BONES = ['neck', 'chest', 'core', 'tail0', 'tail1', 'tail2'];
const AT = [0.07, 0.23, 0.4, 0.58, 0.75, 0.92];
const JOINT = { neck: 0.15, chest: 0.32, core: 0.4, tail0: 0.49, tail1: 0.665, tail2: 0.835 };
const bodyW = chainW(BONES, AT);

const P_TUSK = 2, P_TONGUE = 3, P_NOSE = 4;

const FORE = { F: paddleFrame([0.16, 0.15, 0.1], [0.8, -0.38, 0.4], [0.25, 1, 0.2]), L: 0.32, W: 0.11, r0: 0.07, b: ['fin0', 'fin1'], bend: 0.1, droop: 0 };
const TIP = SP(1);
const HIND = { F: paddleFrame([0.0, TIP.y - 0.03, TIP.z], [0.7, 0.7, -0.15], [0.1, 0.4, 1]), L: 0.32, W: 0.125, r0: 0.045, b: ['hind0', 'hind1'], bend: 0.03, droop: 0.42, slim: 1 };
for (const P of [FORE, HIND]) {
  P.sgn = P.F.X.y < 0 ? 1 : -1;
  P.at = (a, b, c = 0) => { const k = (a / P.L) ** 2; return P.F.at(a, b + P.droop * P.sgn * P.L * k, c + P.bend * P.L * k); };
}

/** Puffy mitten-like flipper with three shallow lobes, sculpted into the body. */
function paddle(S, P) {
  const { F, L, W, r0, at } = P, n = A(F.N);
  const o = (bone, k = 0.03, flat = 0.5) => ({ bone: bone + 'L', k, flat, up: n, group: 'fin' });
  const [b0, b1] = P.b;
  const rm = lerp(r0, W * 0.9, P.slim ? 0.3 : 0.5);
  S.limb(A(at(-0.02, 0)), A(at(L * 0.25, 0)), r0, rm, o(b0, 0.04, 0.7));
  S.limb(A(at(L * 0.25, 0)), A(at(L * 0.48, 0)), rm, W * 0.9, o(b0, 0.02, 0.55));
  S.limb(A(at(L * 0.48, 0)), A(at(L * 0.62, 0)), W * 0.9, W * 0.98, o(b1, 0.03, 0.5));
  for (const s of [-1, 0, 1]) {
    // On the hind flippers the lobes step down from a smooth upper arch.
    const d = s * P.sgn, len = P.slim ? [0.93, 0.9, 0.78][d + 1] : s ? 0.83 : 0.92;
    S.limb(A(at(L * 0.58, s * W * 0.4)), A(at(L * len, s * W * (P.slim ? 0.78 : 0.72))), W * 0.45, W * 0.4, o(b1, 0.014, 0.7));
  }
}
function paddleAt(P, p) {
  const d = p.clone().sub(P.F.O), a = d.dot(P.F.F) / P.L, k = Math.max(0, a) ** 2;
  return [a, (d.dot(P.F.X) - P.droop * P.sgn * P.L * k) / P.W, d.dot(P.F.N) - P.bend * P.L * k];
}

// Face layout.
const TONGUE = [hp(0, -0.12, 0.11), hp(0, -0.135, 0.18), hp(0, -0.158, 0.222), hp(0, -0.198, 0.232)];
let EYE, EYEN, NOSE, NOSEN;

function sculpt(S) {
  S.bone('core', 'root', A(SP(JOINT.core)));
  S.bone('chest', 'core', A(SP(JOINT.chest)));
  S.bone('neck', 'chest', A(SP(JOINT.neck)));
  S.bone('head', 'neck', hp(0, -0.07, -0.07));
  S.bone('tongue', 'head', TONGUE[1]);
  S.bone('tail0', 'core', A(SP(JOINT.tail0))); S.bone('tail1', 'tail0', A(SP(JOINT.tail1))); S.bone('tail2', 'tail1', A(SP(JOINT.tail2)));
  S.both(() => {
    S.bone('fin0L', 'chest', A(FORE.at(FORE.L * 0.15, 0))); S.bone('fin1L', 'fin0L', A(FORE.at(FORE.L * 0.48, 0)));
    S.bone('hind0L', 'tail2', A(HIND.at(HIND.L * 0.15, 0))); S.bone('hind1L', 'hind0L', A(HIND.at(HIND.L * 0.48, 0)));
  });

  body(S, SP, RAD, (t) => BONES[Math.max(0, AT.findIndex((a) => a >= t - 0.09))], { n: 30 });
  S.ball([0, 0.17, 0.02], [0.225, 0.17, 0.24], { bone: 'core', k: 0.06 });
  S.with({ bone: 'head' }, () => {
    S.ball(H, HR, { k: 0.06 });
    S.both(() => S.ball(hp(0.07, -0.05, 0.01), [0.14, 0.12, 0.155], { k: 0.05 }));
    S.limb(hp(0, 0.15, 0.05), hp(0, 0.25, 0.07), 0.046, 0.007, { k: 0.03 });
    S.ball(hp(0, -0.135, 0.06), [0.12, 0.065, 0.11], { k: 0.04 });
  });
  S.both(() => { paddle(S, FORE); paddle(S, HIND); });
  EYE = S.surf(hp(0, 0.035, 0), [0.52, 0.0, 1]);
  EYEN = A(V(S.normal(EYE)).lerp(V(0, 0, 1), 0.3).normalize());
  S.with({ bone: 'head', color: 'muzzle' }, () => {
    S.both(() => {
      S.ball(hp(0.08, -0.082, 0.14), [0.102, 0.062, 0.078], { k: 0.012, rot: [0, 0.35, -0.2] });
      S.ball(hp(0.14, -0.112, 0.105), [0.056, 0.056, 0.062], { k: 0.03 });
    });
    S.ball(hp(0, -0.078, 0.165), [0.07, 0.045, 0.058], { k: 0.03 });
  });
  NOSE = S.surf(hp(0, -0.035, 0.05), [0, 0.02, 1], -0.004);
  NOSEN = A(V(0, 0.35, 1).normalize());
}

function mesh(G, S) {
  G.both(() => {
    const a = V(S.surf(hp(0.1, -0.13, 0.1), [0.05, -0.6, 1], -0.01));
    const b = V(S.surf(hp(0.12, -0.055, 0.1), [0.2, 0.05, 1], 0.014));
    fang(G, a, b, 0.028, { bow: [0.008, -0.01, 0.032], part: P_TUSK, layer: 1, w: 'head', pow: 0.65, bulge: 0.3, flat: 0.8, line: 0.6 });
  });
  nose(G, NOSE, NOSEN, [0.03, 0.019, 0.018], { part: P_NOSE, w: 'head', line: 0.5 });
  const tw = (t) => (t < 0.5 ? lerp(0.062, 0.08, smooth(0, 0.5, t)) : 0.08 * Math.sqrt(Math.max(0.01, 1 - ((t - 0.5) / 0.5) ** 2.2)));
  const tt = (t) => 0.021 * Math.sqrt(Math.max(0.02, 1 - Math.max(0, (t - 0.5) / 0.5) ** 3));
  G.tube(TONGUE, (t) => [tw(t), tt(t)], {
    seg: 16, nu: 24, up: [0, 1, 0.6], part: P_TONGUE, layer: 2, cap: 1, line: 0.6,
    shape: (c, s) => [c, s > 0 ? s * (1 - 0.4 * gauss(c, 0.2)) : s],
    w: (u, t) => mixW('head', 'tongue', smooth(0.2, 0.6, t)),
    ao: (u, t) => lerp(0.4, 1, smooth(0.3, 0.6, t)),
  });
}

const mirW = (w, s) => (s > 0 ? w : w.map(([n, k]) => [n.replace(/L$/, 'R'), k]));
const foreW = chainW(['fin0L', 'fin1L'], [0.3, 0.72]), hindW = chainW(['hind0L', 'hind1L'], [0.3, 0.72]);
function edit(p) {
  const t = SP.at(p), s = p.x < 0 ? -1 : 1, q = V(Math.abs(p.x), p.y, p.z);
  let w = bodyW(t);
  const d = Math.hypot(p.x / 0.22, (p.y - H[1] + 0.02) / 0.2, (p.z - H[2]) / 0.21);
  if (t < 0.4) w = mixW(w, 'head', Math.max(smooth(1.45, 0.95, d), smooth(0.12, -0.04, t)));
  // flippers take over smoothly outside the trunk
  const out = q.distanceTo(SP(clamp(t, 0, 1))) - RAD(clamp(t, 0, 1));
  const F = paddleAt(FORE, q), T = paddleAt(HIND, q);
  if (t < 0.6) {
    const k = smooth(-0.03, 0.07, out) * smooth(0.05, 0.35, F[0]) * smooth(0.16, 0.1, Math.abs(F[2]));
    if (k > 0) {
      const base = mixW(w, 'chest', smooth(0, 0.5, k));
      return { w: mirW(mixW(base, foreW(F[0]), smooth(0.3, 1, k)), s), uv: F, face: false };
    }
  } else if (t > 0.8) {
    const k = smooth(0.08, 0.4, T[0]) * smooth(0.82, 0.95, t);
    return { w: mirW(mixW(w, hindW(T[0]), k), s), uv: T, face: false };
  }
  return { w, uv: [-1, 0, 0] };
}

// ---------- animation ----------
const K = channels(['fwd', 'lift', 'shift', 'pitch', 'yaw', 'bank', 'squash', 'rear', 'reach', 'bend', 'nod', 'look', 'cant', 'upL2', 'upR2', 'fwL2', 'fwR2', 'beat2', 'tail', 'wag2', 'curl', 'lick', 'shiver', 'fall', 'clap']);

function rig(ctx) {
  const k = K.view(ctx.o);
  const st = { ph: Math.random() * 6, fl: 0, tail: new Spring(90, 8), curl: new Spring(80, 8), lick: new Spring(160, 9), rear: new Spring(140, 12), fin: [new Spring(150, 12), new Spring(150, 12)] };
  const foreAx = [1, -1].map((s) => {
    const F = V(FORE.F.F.x * s, FORE.F.F.y, FORE.F.F.z);
    return { s, up: V().crossVectors(F, V(0, 1, 0)).normalize() };
  });
  const hindAx = [1, -1].map((s) => { const F = V(HIND.F.F.x * s, HIND.F.F.y, HIND.F.F.z), N = V(HIND.F.N.x * s, HIND.F.N.y, HIND.F.N.z); return { s, ax: V().crossVectors(F, N).normalize() }; });
  const Y = V(0, 1, 0);
  return (ctx) => {
    const { B, o, t, dt, mv, bat, gait, pivot } = ctx;
    const fall = clamp(k.fall, 0, 1), live = 1 - fall;
    const wag = Math.max(0, k.wag2) + o.wag * 0.5 + mv * 0.6 + bat * 0.3;
    st.ph += dt * (2.4 + wag * 6) * live; st.fl += dt * 16;
    const br = Math.sin(t * 2.4) * live;
    const g = Math.sin(gait), gc = Math.cos(gait), crawl = mv * live;
    const sh = (k.shiver + o.shake) * 0.006;
    const sq = clamp(k.squash + o.sq * 0.6, -0.25, 0.3);
    pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.3);
    const hop = Math.max(0, g) * 0.05 * crawl;
    place(pivot, [0, 0.2, 0], k.pitch - gc * 0.08 * crawl, k.yaw, k.bank + o.roll + fall * 0.35,
      k.shift + Math.sin(t * 70) * sh, Math.max(0, k.lift) + hop + Math.sin(t * 83) * sh * 0.5, k.fwd + gc * 0.03 * crawl);

    // Upper body: rear > 0 lifts the chest.
    const rear = clamp(k.rear - o.lean * 0.6, -0.6, 1.2), rearL = st.rear.step(rear, dt);
    const bend = k.bend + o.twist * 0.5;
    const arch = rear * 0.5 + br * 0.015 + g * 0.08 * crawl;
    rot(B.core, -arch * 0.25, bend * 0.1, 0);
    rot(B.chest, -arch * 0.6, bend * 0.3, 0);
    B.chest.position.z += k.reach * 0.3;
    rot(B.neck, -arch * 0.5 + k.reach * 1.2 + fall * 0.1, bend * 0.3 + (k.look + o.hyaw) * 0.3, k.cant * 0.3);
    const nod = k.nod + o.hp * 0.6;
    rot(B.head, nod + arch * 1.0 - k.reach * 1.0 + br * 0.02, clamp(k.look + o.hyaw, -1, 1) * 0.6, k.cant * 0.7 + o.hr + Math.sin(st.ph) * 0.05 * Math.min(1, k.wag2));

    // Tail.
    const tl = st.tail.step(k.tail + o.tLift * 0.4, dt), tc = st.curl.step(k.curl, dt);
    const wa = (0.05 + 0.13 * Math.min(wag, 1.6)) * live;
    ['tail0', 'tail1', 'tail2'].forEach((n, i) => {
      const w = Math.sin(st.ph - i * 0.9);
      rot(B[n], clamp(tl, -0.8, 1.5) * [0.1, 0.25, 0.3][i] + Math.sin(st.ph * 0.7 - i) * 0.03 * live + Math.sin(gait - 1.5 - i) * 0.1 * crawl - fall * [0.05, 0.12, 0.15][i],
        w * wa * (0.6 + i * 0.4) + tc * 0.3 - bend * 0.2, 0);
    });
    for (const { s, ax } of hindAx) {
      const n = s > 0 ? 'L' : 'R', w = Math.sin(st.ph * 1.3 - 2.5 + s * 0.6) * (0.06 + 0.2 * Math.min(wag, 1.5)) * live;
      const flap = Math.sin(st.fl) * 0.3 * k.beat2;
      turn(B['hind0' + n], ax, w + flap + fall * 0.2);
      turn(B['hind1' + n], ax, w * 1.3 + Math.sin(st.fl - 1) * 0.3 * k.beat2);
    }

    // Fore flippers.
    foreAx.forEach(({ s, up }, i) => {
      const n = s > 0 ? 'L' : 'R';
      const beat = Math.sin(st.fl + i * 0.4) * k.beat2;
      const step = Math.sin(gait + i * Math.PI) * crawl, stepC = Math.cos(gait + i * Math.PI) * crawl;
      let u = st.fin[i].step((i ? k.upR2 : k.upL2), dt) + (beat * 0.4 + 0.3) * Math.min(1, k.beat2) + Math.max(0, stepC) * 0.2 + br * 0.02;
      let fw = clamp((i ? k.fwR2 : k.fwL2) + step * 0.25, -0.25, 0.6);
      const clap = k.clap * (0.5 + 0.5 * Math.sin(st.fl * 0.9));
      fw += k.clap * 0.4 + clap * 0.3; u += k.clap * 0.5;
      // keep planted flippers on the floor as the chest rises
      u -= arch * 0.8 * (1 - smooth(0.1, 0.5, u));
      u = clamp(u, -0.3, 1.1);
      if (fall > 0) { u = lerp(u, s > 0 ? -0.1 : 0.35, fall); fw = lerp(fw, 0.3, fall); }
      const b0 = B['fin0' + n], b1 = B['fin1' + n];
      turn(b0, up, u * 0.8);
      turn(b0, Y, -s * fw * 0.8);
      turn(b1, up, u * 0.25 + Math.sin(st.fl - 1.2 + i * 0.4) * 0.3 * k.beat2 - (rear - rearL) * 0.4);
      turn(b1, Y, -s * (fw * 0.25 + clap * 0.25));
    });

    // Tongue.
    const lk = st.lick.step(clamp(k.lick + o.mouth * 0.2, -0.5, 1), dt);
    const idle = Math.sin(t * 2.4 + 1) * 0.04 * live;
    rot(B.tongue, -lk * 0.06 + idle + clamp((rear - rearL) * 0.4, -0.1, 0.1) + fall * 0.1, Math.sin(st.ph * 1.5) * 0.22 * Math.max(0, k.lick) * live, 0);
    B.tongue.scale.set(1 + lk * 0.05, 1 + lk * 0.12, 1 + lk * 0.1);

    ground(ctx, Math.max(fall, 1 - smooth(0, 0.05, k.lift + hop)), 0.0);
  };
}

const both = (u, fw = 0) => ({ upL2: u, upR2: u, fwL2: fw, fwR2: fw });
const crouch = { rear: -0.3, nod: 0.15, squash: 0.12, tail: -0.3, ...both(0, 0.2) };
const bark = { rear: 0.9, nod: -0.35, squash: -0.06, ...both(0.7, 0.3), tail: 0.8, wag2: 1.2, lick: 0.8, angry: 0.5, beat2: 0.6 };
const wind = { fwd: -0.08, rear: 0.7, reach: -0.05, nod: -0.15, squash: 0.08, angry: 1, tail: 0.6, ...both(0.4, -0.3) };
const strike = { fwd: 0.2, lift: 0.03, rear: -0.15, reach: 0.1, nod: 0.4, pitch: 0.1, squash: -0.08, angry: 1, tail: 1, ...both(0.45, -0.4), lick: 0.5 };
const inhale = { fwd: -0.05, rear: 0.8, nod: -0.35, squash: 0.07, angry: 0.7, glow: 0.4, ...both(0.5, -0.2), tail: 0.5, lick: -0.4 };
const exhale = { fwd: 0.06, rear: 0.15, reach: 0.08, nod: -0.05, squash: -0.05, angry: 1, mouth: 1, glow: 0.5, shiver: 0.6, ...both(0.5, -0.35), tail: 0.9, lick: 0.7 };
const hit = { fwd: -0.1, rear: 0.6, nod: -0.4, cant: 0.3, bank: 0.12, squash: 0.1, hurt: 1, ...both(0.8, 0.3), tail: 0.6, lick: 1 };
const joy = { lift: 0.16, rear: 0.8, nod: -0.25, squash: -0.08, happy: 1, blush: 1, ...both(0.6, 0), clap: 1, tail: 1, wag2: 1.6, lick: 0.8 };
const land = { rear: 0.2, squash: 0.14, happy: 1, blush: 1, ...both(0.4, 0), clap: 1, tail: 0.5, wag2: 1.6, lick: 0.4 };
const ko = { down: 1, fall: 1, blink: 1, rear: -0.6, nod: 0.2, cant: 0.35, look: 0.5, squash: 0.08, tail: -0.6, curl: -0.6, lick: 0.6 };
const guard = { rear: -0.2, nod: 0.3, squash: 0.1, angry: 0.8, blink: 0.4, ...both(1.0, 0.6), tail: 0.6, curl: 0.8, glow: 0.3, lick: -0.5 };
const charge = { rear: 0.1, nod: 0.2, squash: 0.1, angry: 1, glow: 0.4, shiver: 0.5, ...both(0.3, 0.1), tail: 0.8, wag2: 0.8 };

export default mon({
  id: 'seel', size: 1.3, height: 0.7, radius: 0.48, center: 0.33, res: 0.006, tris: 11000, floor: 0, blend: 0.04, skinSoft: 0.04, aoReach: 0.12,
  base: { c: 0xeef3fa, c2: 0xcfdcee, lo: 0.0, hi: 0.5 },
  colors: { muzzle: { c: 0xf4e6bc, c2: 0xe6d0a0, lo: 0.33, hi: 0.47 }, tusk: { c: 0xffffff, spec: 0.2 }, tongue: { c: 0xf29aa6, c2: 0xe07c90, lo: 0.3, hi: 0.38 } },
  shiny: { base: { c: 0xf3e0b6, c2: 0xe2c496 }, muzzle: { c: 0xe8b49c, c2: 0xd69c88 }, tongue: { c: 0xe6a8d8, c2: 0xd08cc4 } },
  shinyLook: { outline: 0x7a5428, ao: 0xd8a888, shade: 0xffe8d0, line: 0x4a2c18 },
  line: 0x2a3448, outline: 0x4a5a78, ao: 0xa8b4d8, glow: 0x90e0ff,
  shade: { shade: 0xd0dcff, rim: 0.35, soft: 0.22, ramp: -0.05, amb: 1.15 },
  iris: [0x14161c, 0x3f8f8c], shinyIris: [0x1c1218, 0xb0508a],
  mouthAt: hp(0, -0.12, 0.22), mouthBone: 'head',
  build: sculpt, mesh, edit, rig, relax: 8,
  glsl: /* glsl */`
  gGloss = .5;
  if (vK.w < .5) {
    float d = abs(abs(vK.y) - mix(.22, .42, smoothstep(.65, 1., vK.x)));
    float cr = (1.-smoothstep(.015, .05, d))*smoothstep(.72, .9, vK.x)*step(.005, abs(vK.z));
    col = mix(col, uLine, cr*.35);
  } else if (vK.w > 2.5 && vK.w < 3.5) {
    float cr = (1.-smoothstep(.02, .09, abs(vK.x)))*step(0., vK.z)*smoothstep(.3,.45,vK.y)*(1.-smoothstep(.7,.85,vK.y));
    col = mix(col, col*vec3(.6,.35,.45), cr*.8); gGloss = 1.;
  } else if (vK.w > 3.5) { col = vec3(.02,.02,.025); gGloss = 2.; }`,
  get glslFace() {
    return darkEye({ at: EYE, n: EYEN, w: 0.021, h: 0.031, glint: [0.05, 0.42, 0.5, 0.34], blush: [0.03, -0.035],
      extra: `vec2 bw = e - vec2(.004, .03 + uEye2.z*.01 - angry*.012 + happy*.006); bw = cRot(-angry*.5 + hurt*.4)*bw;
      float bd = abs(length(bw*vec2(1.,1.15)) - .03) - .0035; bd = max(bd, .012 - bw.y);
      col = mix(col, uLine, kFill(bd));` }) + `{
      // mouth shadow under the muzzle
      vec2 m = vec2(p.x, p.y - ${f(H[1] - 0.14)});
      if (p.z > ${f(H[2] + 0.08)}) col = mix(col, vec3(.35,.08,.12), kFill(cEll(m, vec2(.07, .025)))*(1.-cLayer(vP0.x)));
    }`;
  },
  anim: {
    cadence: 9,
    battle: K.stance({ rear: 0.15, angry: 0.4, tail: 0.3, wag2: 0.3 }),
    windup: K.stance(wind), strike: K.stance(strike),
    ...clipSet({
      intro: K.clip(1.3, [[0, { ...crouch, squash: 0.2, blink: 1 }], [0.14, crouch], [0.28, { lift: 0.14, rear: 0.5, squash: -0.1, nod: -0.2, ...both(0.8), tail: 0.8, wide: 1 }, 'out'], [0.4, crouch, 'in'], [0.55, { ...bark, cant: 0.15 }, 'back'], [0.68, { ...bark, cant: -0.15, nod: -0.2 }], [0.8, { ...bark, cant: 0.1 }], [1, {}]]),
      charge: K.clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.8, { ...charge, glow: 0.9, shiver: 1, rear: 0.3, tail: 1.1, beat2: 0.4 }], [1, {}]]),
      hit: K.clip(0.6, [[0, { ...hit, squash: 0.16 }], [0.2, hit, 'out'], [0.55, { fwd: -0.03, nod: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]], { scaled: true }),
      faint: K.clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.7, blink: 0.5, bank: -0.1 }, 'out'], [0.45, { ...ko, fall: 0.25, blink: 0.6 }], [0.75, ko, 'in'], [0.85, { ...ko, lift: 0.04, fall: 0.92 }, 'out'], [1, ko]], { hold: true }),
      guard: K.clip(0.9, [[0, {}], [0.2, guard, 'back'], [0.75, { ...guard, glow: 0 }], [1, {}]]),
      happy: K.clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...joy, cant: 0.2 }, 'out'], [0.46, land, 'in'], [0.64, { ...joy, cant: -0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]),
      taunt: K.clip(1.2, [[0, {}], [0.2, { rear: 0.5, cant: 0.3, lick: 1, upL2: 0.9, fwL2: 0.5, wag2: 1, angry: 0.4 }, 'back'], [0.4, { rear: 0.5, cant: -0.3, lick: 1, upL2: 0.6, fwL2: 0.5, wag2: 1, angry: 0.4 }], [0.6, { rear: 0.5, cant: 0.3, lick: 1, upL2: 0.9, fwL2: 0.5, wag2: 1, angry: 0.4 }], [0.8, { rear: 0.3, lick: 0.5 }], [1, {}]]),
    }, K.action(0.75, 0.55, 0.3, wind, [[0.46, strike, 'snap'], [0.68, { ...strike, fwd: 0.15, nod: 0.25, lift: 0 }]]),
    K.action(1.0, 0.8, 0.28, inhale, [[0.4, exhale, 'snap'], [0.78, { ...exhale, fwd: 0.04, shiver: 0.3 }]])),
    fidgets: [
      K.clip(2.4, [[0, {}], [0.2, { look: 0.8, cant: 0.2, rear: 0.3 }], [0.45, { look: 0.8, cant: 0.2, rear: 0.3 }], [0.65, { look: -0.7, cant: -0.2, rear: 0.3 }], [0.85, { look: -0.7, rear: 0.2 }], [1, {}]]),
      K.clip(2.0, [[0, {}], [0.2, { rear: 0.8, clap: 1, happy: 1, wag2: 1, tail: 0.6 }], [0.8, { rear: 0.8, clap: 1, happy: 1, wag2: 1, tail: 0.6, nod: -0.2 }], [1, {}]]),
      K.clip(2.2, [[0, {}], [0.3, { rear: -0.4, nod: -0.1, blink: 1, squash: 0.08, tail: -0.5, lick: 0.5 }], [0.7, { rear: -0.4, nod: -0.1, blink: 1, squash: 0.08, tail: -0.5, lick: 0.5 }], [1, {}]]),
    ],
  },
});
