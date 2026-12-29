import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core.js';
import { fireCreature, frame, claw, add, sub, mul, mix3, norm, cross, dot, zclip, retimed, tubeMesh, KIND, Spring } from '../families/charizard.js';

const SH = [0.105, 0.52, 0.01], EL = [0.225, 0.5, 0.03], WR = [0.3, 0.46, 0.1];
const HIP = [0.12, 0.21, -0.01], KNEE = [0.21, 0.135, 0.06], ANK = [0.215, 0.06, 0.0];
const TAIL = [[0, 0.235, -0.08], [0, 0.195, -0.2], [0, 0.165, -0.32], [0, 0.155, -0.44], [0, 0.17, -0.55], [0, 0.215, -0.645], [0, 0.29, -0.71], [0, 0.37, -0.745]];
const TR = [0.15, 0.128, 0.104, 0.082, 0.062, 0.046, 0.034, 0.025];

const eye = { at: [0, 0, 0], n: [1, 0, 0], w: 0.035, h: 0.03, ir: [0.44, 0.64], look: [-0.28, -0.08], pupil: [0.32, 0.7], brow: 0.32, slant: 0.55, arch: 0.12, low: 0.68, lowBow: 0.5, lowSlant: 0.2, rx: 1.1, ry: 1.5, ox: -0.05, lash: 0.16 };
const nose = { at: [0, 0, 0], n: [0, 0, 1], r: [0.0032, 0.0058], rot: -0.6 };
const mouth = { cz: 0.06, sx: 2.0, y: 0.826, smile: 0.0, hook: 0.012, end: 1.42, band: 0.0045, low: [0.74, 0.785], chinZ: [0.11, 0.16], scale: 0.16, hold: 0.5, line: 0.002, recess: 0.02,
  fangs: [[0.45, 0.009, 0.45], [0.64, 0.0065, 0.28], [0.55, 0.0065, 0.28, true], [0.75, 0.005, 0.22, true]], tongueAt: 0.45, tongueW: 2.0, fireAt: 0.4 };

// ---------------------------------------------------------------- wings
// Authored flat in a 2D wing plane (u outward, v up), then placed behind the shoulders.
const W2 = { root: [0, 0], elbow: [0.2, 0.06], wrist: [0.38, 0.34], spike: [0.395, 0.435], kink: [0.66, 0.27], tip: [0.85, -0.12], inner: [0.5, -0.13], low: [0.03, -0.16] };
const WO = [0.06, 0.54, -0.075];
const WU = norm([1, 0.05, -0.3]);
const WV = norm(add([0, 1, -0.12], WU, -dot([0, 1, -0.12], WU)));
const WN = cross(WU, WV); // faces forward
const wp = (p, d = 0) => add(add(add(WO, WU, p[0]), WV, p[1]), WN, d);
const l2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const bez = (a, c, b, t) => l2(l2(a, c, t), l2(c, b, t), t);
const leadAt = (t) => (t < 0.45 ? bez(W2.wrist, [0.52, 0.315], W2.kink, t / 0.45) : bez(W2.kink, [0.82, 0.13], W2.tip, (t - 0.45) / 0.55));
const innerAt = (t) => bez(W2.wrist, [0.49, 0.12], W2.inner, t);
const armAt = (t) => (t < 0.4 ? bez(W2.root, [0.1, 0.01], W2.elbow, t / 0.4) : bez(W2.elbow, [0.32, 0.13], W2.wrist, (t - 0.4) / 0.6));

function wingBones(S) {
  S.bone('wArmL', 'chest', wp(W2.root));
  S.bone('wForeL', 'wArmL', wp(W2.elbow));
  S.bone('wHandL', 'wForeL', wp(W2.wrist));
  S.bone('wF1L', 'wHandL', wp(W2.wrist));
  S.bone('wF1bL', 'wF1L', wp(W2.kink));
  S.bone('wF2L', 'wHandL', wp(W2.wrist));
  S.bone('wF2bL', 'wF2L', wp(innerAt(0.5)));
}

function wmix(...pairs) { // [[weights, k], ...]
  const m = new Map();
  for (const [w, k] of pairs) if (k > 1e-4) for (const [b, v] of w) m.set(b, (m.get(b) || 0) + v * k);
  return m;
}
const one = (b) => new Map([[b, 1]]);
const two = (a, b, t) => wmix([one(a), 1 - t], [one(b), t]);

function buildWing(m, S, side) {
  const sg = side === 'L' ? 1 : -1, b = (n) => S.bi[n + side], ch = S.bi.chest;
  const P = (p) => [p[0] * sg, p[1], p[2]];
  const armW = (t) => {
    const r = two(ch, b('wArm'), smooth(0, 0.15, t));
    return wmix([wmix([r, 1 - smooth(0.3, 0.5, t)], [one(b('wFore')), smooth(0.3, 0.5, t)]), 1 - smooth(0.85, 1, t)], [one(b('wHand')), smooth(0.85, 1, t)]);
  };
  const leadW = (t) => wmix([two(b('wF1'), b('wF1b'), smooth(0.35, 0.55, t)), smooth(0, 0.12, t)], [one(b('wHand')), 1 - smooth(0, 0.12, t)]);
  const innerW = (t) => wmix([two(b('wF2'), b('wF2b'), smooth(0.35, 0.65, t)), smooth(0, 0.12, t)], [one(b('wHand')), 1 - smooth(0, 0.12, t)]);

  // membrane columns: each is a function v -> { p, w }
  const cols = [];
  const NI = 12, NO = 12, NV = 9;
  const inTrail = (u) => bez(W2.low, [0.3, 0.06], W2.inner, u);
  const outTrail = (u) => bez(W2.inner, [0.64, 0.15], W2.tip, u);
  const inTrailW = (u) => {
    const a = wmix([one(ch), 1 - smooth(0, 0.5, u)], [one(b('wArm')), smooth(0, 0.5, u) * (1 - smooth(0.4, 0.8, u))], [one(b('wFore')), smooth(0.4, 0.8, u)]);
    return wmix([a, 1 - smooth(0.3, 1, u)], [innerW(1), smooth(0.3, 1, u)]);
  };
  for (let i = 0; i < NI; i++) {
    const u = i / NI;
    cols.push((v) => {
      const top = armAt(u), bot = inTrail(u);
      const straight = l2(top, bot, v), rib = innerAt(v);
      const p = l2(straight, rib, smooth(0.4, 1, u));
      const w = wmix([wmix([armW(u), 1 - v], [inTrailW(u), v]), 1 - smooth(0.4, 1, u)], [innerW(v), smooth(0.4, 1, u)]);
      const bil = Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.8));
      return { p, w, u: u * 0.5, d: -0.035 * bil };
    });
  }
  for (let i = 0; i <= NO; i++) {
    const u = i / NO;
    cols.push((v) => {
      const a = innerAt(v), c = leadAt(v);
      const base = l2(a, c, u);
      const off = [outTrail(u)[0] - l2(W2.inner, W2.tip, u)[0], outTrail(u)[1] - l2(W2.inner, W2.tip, u)[1]];
      const k = v * v;
      const p = [base[0] + off[0] * k, base[1] + off[1] * k];
      const bil = Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.8));
      return { p, w: wmix([innerW(v), 1 - u], [leadW(v), u]), u: 0.5 + u * 0.5, d: -0.04 * bil };
    });
  }
  const G = cols.map((c) => Array.from({ length: NV + 1 }, (_, j) => { const v = j / NV, r = c(v); return { ...r, v, P: wp(r.p, r.d) }; }));
  const nc = G.length;
  const nrm = (i, j) => {
    const jj = Math.max(j, 1);
    const du = sub(G[Math.min(nc - 1, i + 1)][jj].P, G[Math.max(0, i - 1)][jj].P), dv = sub(G[i][Math.min(NV, jj + 1)].P, G[i][jj - 1].P);
    let n = norm(cross(du, dv)); if (dot(n, WN) < 0) n = mul(n, -1); return n;
  };
  for (const s of [1, -1]) {
    const I = G.map((c, i) => c.map((r, j) => { const n = mul(nrm(i, j), s); return m.vert(P(add(r.P, n, 0.002)), P(n), r.w, { kind: KIND.wing, u: r.u, v: r.v, side: s > 0 ? 1 : 0, ao: 0.8 + 0.2 * smooth(0, 0.4, r.v) }); }));
    for (let i = 0; i < nc - 1; i++) for (let j = 0; j < NV; j++) m.quad(I[i][j], I[i + 1][j], I[i + 1][j + 1], I[i][j + 1]);
  }

  // spar
  const pts = [], rad = [], ws = [];
  pts.push(P(add(wp(W2.root), [-0.03, -0.02, 0.04]))); rad.push(0.03); ws.push(one(ch));
  for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push(P(wp(armAt(t)))); rad.push(lerp(0.026, 0.019, t) + 0.006 * Math.exp(-(((t - 0.4) / 0.08) ** 2)) + 0.006 * smooth(0.85, 1, t)); ws.push(armW(t)); }
  for (let i = 1; i <= 20; i++) { const t = i / 20; pts.push(P(wp(leadAt(t)))); rad.push(lerp(0.02, 0.004, Math.pow(t, 1.3)) + 0.004 * Math.exp(-(((t - 0.45) / 0.06) ** 2))); ws.push(leadW(t)); }
  pts.push(P(wp(l2(W2.kink, W2.tip, 1.04)))); rad.push(0.0005); ws.push(leadW(1));
  tubeMesh(m, pts, rad, ws, WN, KIND.spar);
  // thumb spike
  const sp = [], sr = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; sp.push(P(wp(bez(l2(W2.wrist, W2.elbow, 0.06), [W2.wrist[0] + 0.0, W2.wrist[1] + 0.06], W2.spike, t)))); sr.push(t < 1 ? lerp(0.027, 0.009, Math.pow(t, 0.7)) : 0.002); }
  tubeMesh(m, sp, sr, one(b('wHand')), WN, KIND.spar);
}

// ---------------------------------------------------------------- body
function build(S) {
  S.bone('hips', 'root', [0, 0.22, -0.01]);
  S.bone('spine', 'hips', [0, 0.33, 0.0]);
  S.bone('chest', 'spine', [0, 0.45, 0.0]);
  S.bone('neck', 'chest', [0, 0.57, 0.0]);
  S.bone('neck2', 'neck', [0, 0.66, 0.01]);
  S.bone('neck3', 'neck2', [0, 0.74, 0.025]);
  S.bone('head', 'neck3', [0, 0.82, 0.04]);
  S.bone('jaw', 'head', [0, 0.83, 0.06]);

  S.with({ group: 'torso' }, () => {
    S.ball([0, 0.265, 0.0], [0.205, 0.165, 0.185], { bone: 'hips' });
    S.ball([0, 0.31, 0.055], [0.185, 0.185, 0.17], { bone: 'spine', k: 0.07 });
    S.limb([0, 0.28, 0.0], [0, 0.5, 0.0], 0.175, 0.105, { bone: 'spine', bone2: 'chest', k: 0.07 });
    S.ball([0, 0.5, 0.0], [0.13, 0.09, 0.105], { bone: 'chest', k: 0.06 });
    S.limb([0, 0.52, 0.0], [0, 0.62, 0.005], 0.1, 0.07, { bone: 'chest', bone2: 'neck', k: 0.06 });
    S.limb([0, 0.62, 0.005], [0, 0.7, 0.015], 0.07, 0.06, { bone: 'neck', bone2: 'neck2', k: 0.02 });
    S.limb([0, 0.7, 0.015], [0, 0.78, 0.03], 0.06, 0.056, { bone: 'neck2', bone2: 'neck3', k: 0.02 });
    S.limb([0, 0.78, 0.03], [0, 0.85, 0.04], 0.056, 0.06, { bone: 'neck3', bone2: 'head', k: 0.02 });
  });

  S.with({ bone: 'head' }, () => {
    S.ball([0, 0.878, 0.065], [0.086, 0.082, 0.095], { k: 0.03 });
    // snout
    S.limb([0, 0.858, 0.1], [0, 0.852, 0.212], 0.072, 0.05, { k: 0.035, flat: 0.82 });
    // upturned nose
    S.ball([0, 0.864, 0.218], [0.045, 0.034, 0.038], { k: 0.035, rot: [-0.3, 0, 0] });
    S.limb([0, 0.91, 0.11], [0, 0.875, 0.185], 0.042, 0.026, { k: 0.03 });
    // heavy lower jaw, deep at the back
    S.limb([0, 0.808, 0.08], [0, 0.812, 0.2], 0.066, 0.04, { k: 0.025, flat: 0.72 });
    S.ball([0, 0.802, 0.12], [0.058, 0.036, 0.075], { k: 0.025 });
    S.both(() => {
      S.ball([0.04, 0.835, 0.09], [0.05, 0.055, 0.085], { k: 0.05 });
      S.limb([0.036, 0.908, 0.158], [0.066, 0.93, 0.085], 0.014, 0.024, { k: 0.022 });
      S.tube([[0.04, 0.92, 0.05], [0.058, 0.958, -0.02], [0.072, 0.99, -0.09], [0.082, 1.008, -0.15]], [0.036, 0.027, 0.019, 0.011], { k: 0.04 });
    });
  });
  eye.at = S.surf([0, 0.888, 0.09], [0.76, 0.05, 0.68]);
  eye.n = norm(mix3(S.normal(eye.at), norm([0.7, 0.1, 0.72]), 0.5));
  nose.at = S.surf([0, 0.868, 0.215], [0.6, 0.45, 1]); nose.n = S.normal(nose.at);

  S.chain('tail', 'hips', TAIL, TR, { kind: 'none', k: 0.07, group: 'torso' });

  S.both(() => {
    S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', WR);
    S.bone('thighL', 'hips', HIP); S.bone('shinL', 'thighL', KNEE); S.bone('footL', 'shinL', ANK);
    wingBones(S);
    S.with({ group: 'limb', color: 'limb' }, () => {
      S.limb(add(SH, [-0.02, 0, 0]), EL, 0.044, 0.029, { bone: 'armL', k: 0.03 });
      const H = frame(WR, sub(WR, EL));
      S.limb(EL, WR, 0.029, 0.025, { bone: 'foreL', k: 0.012 });
      S.ball(H.at(0, 0, 0.022), [0.042, 0.026, 0.036], { bone: 'handL', dir: H.F, up: H.U, k: 0.018 });
      for (const k of [-1, 1, 0]) {
        const b = H.at(k * 0.022, 0, 0.036), d = H.dir(k * 0.62, -0.15, 1), mid = add(b, d, 0.03), d2 = H.dir(k * 0.5, -0.6, 1), t = add(mid, d2, 0.026);
        S.limb(b, mid, 0.017, 0.0145, { bone: 'handL', k: 0.007 }); S.limb(mid, t, 0.0145, 0.012, { bone: 'handL', k: 0.004 });
        claw(S, add(t, d2, 0.006), d2, H.dir(0, -1, 0), 0.034, 0.011, 'handL', { nu: 7, seg: 4 });
      }
      S.ball(mix3(HIP, KNEE, 0.55), [0.1, 0.115, 0.12], { bone: 'thighL', rot: [-0.6, 0, 0.6], k: 0.04 });
      S.limb(KNEE, ANK, 0.075, 0.055, { bone: 'shinL', k: 0.04 });
      const Ft = frame([ANK[0], 0.042, 0.04], [0.25, 0, 1]);
      S.ball(Ft.o, [0.068, 0.048, 0.09], { bone: 'footL', dir: Ft.F, k: 0.03 });
      for (const k of [-1, 1, 0]) {
        const b = Ft.at(k * 0.032, -0.01, 0.045), d = Ft.dir(k * 0.32, -0.05, 1), t = add(b, d, k ? 0.05 : 0.06);
        S.limb(b, t, 0.026, 0.022, { bone: 'footL', k: 0.01 });
        claw(S, add(t, d, 0.01), norm(add(d, [0, 0.1, 0])), [0, -1, 0], 0.05, 0.02, 'footL', { hook: 0.35 });
      }
    });
  });
}

// ---------------------------------------------------------------- wing animation
const _q = new THREE.Quaternion(), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
/** lift: in-plane raise. sweep: backward about the vertical. stroke: raise about the forward axis. */
function rot(bone, W, lift, sweep, stroke = 0) {
  const q = bone.quaternion.setFromAxisAngle(AY, W.sg * sweep);
  if (stroke) q.multiply(_q.setFromAxisAngle(AZ, W.sg * stroke));
  q.multiply(_q.setFromAxisAngle(W.n, W.sg * lift));
}

const basis = (x, y, z) => { const m = new THREE.Matrix4().makeBasis(x, y, z); if (m.determinant() < 0) m.makeBasis(x, y.clone().negate(), z); return m; };
function wingInit(ctx, G) {
  G.wings = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1, B = (n) => ctx.B[n + s];
    const M = (a) => new THREE.Vector3(a[0] * sg, a[1], a[2]);
    const n = M(WN), u = M(WU), v = M(WV);
    // fallen: wings splay out flat beside the body (body -Z is up when lying face down)
    const u2 = M([0.8, -0.6, 0.22]).normalize(), n2 = M([0.1, 0.1, 0.99]); n2.addScaledVector(u2, -n2.dot(u2)).normalize();
    const v2 = new THREE.Vector3().crossVectors(n2, u2).multiplyScalar(sg);
    const rest = new THREE.Quaternion().setFromRotationMatrix(basis(u2, v2, n2)).multiply(new THREE.Quaternion().setFromRotationMatrix(basis(u, v, n)).invert());
    return { sg, n, rest, arm: B('wArm'), fore: B('wFore'), hand: B('wHand'), f1: B('wF1'), f1b: B('wF1b'), f2: B('wF2'), f2b: B('wF2b') };
  });
  G.ph = Math.random() * 6; G.fold = new Spring(110, 13); G.lift = new Spring(100, 11); G.beat = 0; G.drag = new Spring(70, 8);
}
function wingPose(ctx, G, st) {
  const { o, dt, t, mv, bat } = ctx, dn = st.down;
  const fold = G.fold.follow(clamp(lerp(0.15 - bat * 0.15 - mv * 0.1, 0, clamp(Math.abs(o.fold) * 3, 0, 1)) + o.fold, -1.1, 1.2), dt);
  const lift = G.lift.follow(o.flap + Math.sin(t * 2.2) * 0.05, dt);
  G.drag.v -= (st.vy || 0) * dt * 8;
  const drag = clamp(G.drag.step(0, dt), -0.4, 0.4);
  const want = Math.max(o.beat, mv * 0.4) * (1 - dn);
  G.beat = dt > 0 ? lerp(G.beat, want, 1 - Math.exp(-9 * dt)) : want;
  G.ph += dt * (5.5 + G.beat * 4.5);
  const A = Math.min(G.beat, 1.3) * 0.45;
  // downstroke is quicker than the recovery
  const wv = (k) => { const p = G.ph - k; return Math.sin(p + 0.35 * Math.sin(p)); };
  const w0 = wv(0), w1 = wv(0.7), w2 = wv(1.3), w3 = wv(1.9);
  const tuck = Math.max(0, Math.cos(G.ph)) * G.beat * 0.35; // fold a little on the upstroke
  const f = Math.max(0, fold) + tuck, g = Math.max(0, -fold); // f: fold back, g: wrap forward
  // keep the downstroke clear of the legs and tail
  const up = Math.max(lift, -0.35) + drag + G.beat * 0.45;
  for (const W of G.wings) {
    const idle = Math.sin(t * 1.3 + W.sg) * 0.02;
    const k = 1 - dn;
    rot(W.arm, W, up * 0.45 - f * 0.3 + g * 0.3, f * 0.75 - g * 0.95 - w0 * A * 0.35, w0 * A + up * 0.25);
    if (dn > 0) W.arm.quaternion.slerp(W.rest, dn);
    rot(W.fore, W, (f * 0.4 + up * 0.15 - g * 0.45) * k - dn * 0.3, (f * 0.15 - g * 0.6) * k, w1 * A * 0.35);
    rot(W.hand, W, (-f * 1.0 - g * 0.3 + up * 0.1 + idle) * k - dn * 0.15, (f * 0.2 - g * 0.75) * k, w2 * A * 0.45);
    rot(W.f1, W, -f * 0.15 * k, 0);
    rot(W.f1b, W, (-f * 0.25 + w3 * A * 0.25) * k, -g * 0.4 * k, w3 * A * 0.35);
    rot(W.f2, W, (f * 0.5 + g * 0.2) * k, 0);
    rot(W.f2b, W, w3 * A * 0.1, 0, w3 * A * 0.2);
  }
}

// ---------------------------------------------------------------- animation
const crouch = { hy: -0.04, lean: 0.25, hp: 0.1, sq: 0.06, el: -0.1, az: 0.2, bd: 0.5, fold: 0.7 };
const roar = { lean: -0.25, hp: -0.38, sq: -0.05, el: 0.45, az: 0.1, bd: 0.8, cu: 0.1, wr: -0.3, mouth: 1.2, angry: 1, flare: 1.1, fire: 0.5, tLift: 0.5, wag: 1, fx: 0.02, flap: 0.6, fold: -0.12 };
const wind = { hz: -0.06, hy: -0.03, yaw: -0.2, twist: -0.5, lean: -0.1, hyaw: 0.55, hp: 0.05, sq: 0.05, elR: 0.8, azR: -0.6, bdR: 0.8, elL: 0.3, azL: 0.7, bdL: 0.4, cu: -0.2, wr: -0.4, angry: 1, mouth: 0.4, tCurl: -0.5, flap: 0.7, fold: 0.1, flare: 0.3 };
const slash = { hz: 0.11, hy: -0.03, yaw: 0.2, twist: 0.55, lean: 0.45, hyaw: -0.6, hp: -0.3, sq: -0.06, elR: 0.55, azR: 1.0, bdR: 0.3, elL: 0.2, azL: -0.9, bdL: 0.3, cu: -0.25, wr: -0.3, angry: 1, mouth: 1.15, flare: 0.8, tCurl: 0.35, tLift: 0.4, fzL: 0.09, fyR: 0.02, fpR: 0.4, flap: -0.1, fold: -0.15 };
const follow = { ...slash, hz: 0.1, yaw: 0.22, twist: 0.62, hyaw: -0.7, sq: 0.02, elR: 0.15, azR: 1.1, bdR: 0.4, cu: 0.1, mouth: 0.6, flare: 0.5, fyR: 0, fpR: 0, flap: 0.0, fold: -0.1 };
const inhale = { hz: -0.05, hy: -0.01, lean: -0.35, hp: -0.32, sq: -0.04, el: 0.35, az: -0.3, bd: 0.7, angry: 0.8, mouth: 0.25, fire: 1, flare: 0.8, tLift: 0.4, flap: 0.6, fold: 0.15 };
const exhale = { hz: 0.07, hy: -0.035, lean: 0.5, hp: -0.4, sq: -0.03, el: 0.25, az: -1.0, bd: 0.3, cu: -0.3, wr: -0.2, angry: 1, mouth: 1.25, fire: 1, flare: 1.2, tLift: 0.5, fzL: 0.07, fzR: -0.04, shake: 0.6, flap: 0.1, fold: -0.2, beat: 0.35 };
const gather = { hy: -0.045, lean: 0.3, hp: 0.3, sq: 0.08, el: 0.1, az: 0.6, bd: 1.0, cu: 0.5, wr: 0.2, fx: 0.03, blink: 0.5, angry: 1, flare: 0.5, heat: 0.4, shake: 0.4, fold: 0.8 };
const hit = { hz: -0.08, hy: -0.02, lean: -0.4, hp: -0.4, hr: 0.25, twist: 0.25, sq: 0.08, el: 0.5, az: 0.2, bd: 0.5, cu: -0.3, hurt: 1, mouth: 0.9, fyL: 0.03, fzL: 0.04, fpL: -0.3, flap: 0.5, fold: -0.3 };
const ko = { down: 1, lean: 0.05, hp: -0.85, hyaw: 0.5, hr: 0.1, el: 0.6, az: -0.3, bd: 0.5, cu: -0.1, wr: -0.4, fz: -0.05, fx: 0.04, fp: 1.2, blink: 1, mouth: 0.25 };
const guard = { hy: -0.04, hz: -0.03, lean: 0.25, hp: 0.15, sq: 0.04, el: -0.1, az: 0.6, bd: 1.1, cu: 0.6, wr: -0.2, fx: 0.03, fzL: 0.04, fzR: -0.04, angry: 1, blink: 0.25, tCurl: 0.6, tLift: 0.15, fold: -1, flap: 0.1 };
const hover = { y: 0.16, sq: -0.05, lean: -0.1, hp: -0.25, el: 0.6, az: 0.2, bd: 0.8, wr: -0.2, fy: 0.02, fp: 0.6, happy: 1, mouth: 1, blush: 0.5, flare: 0.8, wag: 1.5, tLift: 0.4, beat: 1.2, flap: 0.2 };
const land = { ...crouch, fold: 0.2, flap: 0.2, el: 0.3, bd: 0.8, happy: 1, mouth: 0.7, blush: 0.5, flare: 0.5, wag: 1.5 };
const loom = { lean: -0.2, hp: 0.15, el: 0.5, az: 0.3, bd: 0.9, cu: 0, wr: -0.4, angry: 1, mouth: 0.5, flap: 0.7, fold: -0.15, flare: 0.6, wag: 1, tLift: 0.4 };
const snarl = { hy: -0.03, lean: 0.45, hp: -0.35, el: 0.35, az: 0.2, bd: 0.9, cu: 0.1, wr: -0.4, angry: 1, mouth: 1.15, fire: 1, flare: 1.1, tLift: 0.5, wag: 1.3, shake: 0.6, fx: 0.02, flap: 0.4, fold: -0.15 };

const clips = {
  intro: zclip(1.6, [
    [0, { y: 0.3, fold: 0.1, flap: 0.8, beat: 1.3, fp: 0.6, fy: 0.02, el: 0.3, hp: 0.1, angry: 0.6 }],
    [0.2, { y: 0.06, fold: -0.1, flap: -0.3, beat: 1.2, fp: 0.2, el: 0.4, angry: 0.8, flare: 0.4 }, 'in'],
    [0.3, { ...crouch, fold: 0.2, flap: -0.2, sq: 0.1, angry: 1, flare: 0.6 }, 'out'],
    [0.48, { ...roar, shake: 0.8, beat: 0.3 }, 'back'],
    [0.62, { ...roar, shake: 0.7, hyaw: 0.25 }],
    [0.8, { ...roar, shake: 0.5, hyaw: -0.2, lean: -0.26 }],
    [1, {}],
  ]),
  attack: zclip(0.8, [[0, {}], [0.3, wind, 'out'], [0.45, slash, 'snap'], [0.65, follow, 'out'], [1, {}]]),
  shoot: zclip(1.1, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.6, { ...exhale, hyaw: 0.12 }], [0.78, { ...exhale, hz: 0.05, hyaw: -0.1, lean: 0.45, fire: 0.8, flare: 0.9, shake: 0.4 }], [1, {}]]),
  charge: zclip(1.3, [
    [0, {}], [0.2, gather, 'out'],
    [0.55, { ...gather, hy: -0.05, lean: 0.35, sq: 0.1, blink: 0.7, tLift: 0.3, flare: 1.1, heat: 0.9, shake: 1, fold: 0.9 }],
    [0.68, { ...roar, flare: 1.5, heat: 1.2, shake: 1, sq: -0.08, flap: 0.8 }, 'snap'],
    [0.86, { ...roar, flare: 1.3, heat: 0.9, shake: 0.7, beat: 0.4 }],
    [1, {}],
  ]),
  hit: zclip(0.65, [
    [0, { hz: -0.04, lean: -0.2, hp: -0.2, hurt: 1, mouth: 0.6, sq: 0.06 }],
    [0.14, hit, 'snap'],
    [0.45, { hz: -0.05, hy: -0.035, lean: 0.2, hp: 0.2, hr: -0.1, sq: 0.03, el: 0, az: 0.5, bd: 0.8, hurt: 1, mouth: 0.4, fold: 0.4 }, 'out'],
    [0.72, { hz: -0.02, hy: -0.02, lean: 0.1, hyaw: 0.2, angry: 1, flare: 0.5, flap: 0.2 }],
    [1, {}],
  ], { scaled: true }),
  faint: zclip(1.6, [
    [0, { hz: -0.04, lean: -0.25, hp: -0.3, hurt: 1, mouth: 0.7 }],
    [0.14, { hz: -0.06, lean: -0.3, hp: -0.45, hr: 0.3, side: 0.12, el: 0.4, az: 0.2, hurt: 1, mouth: 0.9, flap: 0.5 }, 'out'],
    [0.32, { hy: -0.03, lean: 0.1, hp: 0.25, hr: -0.3, side: -0.15, el: -0.5, az: 0, cu: -0.3, blink: 0.6, mouth: 0.4, flap: -0.4, fold: 0.3 }],
    [0.46, { hy: -0.045, lean: 0.3, hp: 0.35, hr: 0.1, side: 0.08, el: -0.4, az: 0.3, cu: -0.3, blink: 1, mouth: 0.2, flap: -0.4, fold: 0.3 }],
    [0.7, { ...ko, sq: 0.08 }, 'in'],
    [0.8, { ...ko, y: 0.025, tilt: -0.08, fy: 0.03, hp: -0.95, el: 0.7 }, 'out'],
    [1, ko, 'in'],
  ], { hold: true }),
  guard: zclip(1.0, [[0, {}], [0.1, { lean: -0.1, sq: -0.03, el: 0.3, flap: 0.5, wide: 0.5 }, 'out'], [0.28, { ...guard, sq: 0.08, blink: 0.35 }, 'snap'], [0.42, guard, 'out'], [0.78, guard], [1, {}]]),
  happy: zclip(1.8, [
    [0, {}], [0.1, { ...land, flap: 0.7 }],
    [0.28, { ...hover, hr: 0.15 }, 'out'],
    [0.45, { ...hover, y: 0.12, hr: -0.15, hyaw: 0.2 }],
    [0.62, { ...hover, y: 0.18, hr: 0.1, hyaw: -0.2, el: 0.8 }],
    [0.8, land, 'in'],
    [1, {}],
  ]),
  taunt: zclip(1.7, [
    [0, {}], [0.1, { hy: -0.03, sq: 0.05, lean: 0.15, angry: 0.6, fold: 0.4 }, 'out'],
    [0.28, { ...loom, sq: -0.04 }, 'back'],
    [0.42, { ...loom, flap: 0.2, fold: -0.3, mouth: 0.7 }],
    [0.54, { ...loom, flap: 0.8 }],
    [0.68, snarl, 'snap'],
    [0.86, { ...snarl, shake: 0.3, fire: 0.7, flare: 0.9 }],
    [1, {}],
  ]),
};
const fast = { attack: retimed(clips.attack, [0, 0.3, 0.55, 1], 0.6), shoot: retimed(clips.shoot, [0, 0.1, 0.4, 0.72, 1], 0.9) };

const stretch = { lean: -0.2, hp: -0.4, sq: -0.04, el: 0.5, az: -0.2, bd: 0.6, cu: -0.2, blink: 1, mouth: 1.1, flap: 0.8, fold: -0.1, tLift: 0.4 };
const scan = { twist: 0.2, hyaw: 0.8, hp: -0.1, fold: 0.5 };
const fidgets = [
  zclip(2.6, [[0, {}], [0.25, stretch], [0.5, { ...stretch, flap: 0.9, hr: 0.1 }], [0.65, { flap: 0, beat: 0.9, mouth: 0.2, blink: 0.3 }], [0.85, { beat: 0.5 }], [1, {}]]), // stretch, yawn and shake out the wings
  zclip(2.8, [[0, {}], [0.2, scan], [0.4, { ...scan, hp: 0 }], [0.6, { twist: -0.2, hyaw: -0.8, hp: -0.1, fold: 0.5 }], [0.8, { twist: -0.2, hyaw: -0.75, hp: 0.05, fold: 0.5 }], [1, {}]]), // surveys the area
  zclip(2.0, [ // breathes a little fire skyward
    [0, {}], [0.3, { ...inhale, angry: 0.4, flap: 0.3 }],
    [0.45, { lean: -0.25, hp: -0.7, mouth: 1.1, fire: 1, flare: 1, el: 0.3, bd: 0.7, flap: 0.5, angry: 0.6 }, 'snap'],
    [0.75, { lean: -0.22, hp: -0.65, hyaw: 0.2, mouth: 1, fire: 0.8, flare: 0.8, el: 0.3, bd: 0.7, flap: 0.4, angry: 0.5 }], [1, {}],
  ]),
  zclip(2.4, [ // glances back at its flame
    [0, {}], [0.25, { twist: -0.35, hyaw: -1.1, hp: 0.35, tCurl: 1.3, tLift: 0.4, flap: 0.8, fold: -0.3 }],
    [0.5, { twist: -0.35, hyaw: -1.1, hp: 0.3, tCurl: 1.3, tLift: 0.6, flap: 0.8, fold: -0.3, flare: 0.9, wag: 1, mouth: 0.3 }],
    [0.78, { twist: -0.3, hyaw: -1.0, hp: 0.3, tCurl: 1.2, tLift: 0.5, flap: 0.8, fold: -0.3, flare: 0.4, wag: 0.6 }], [1, {}],
  ]),
];

export default fireCreature({
  id: 'charizard', size: 2.3, height: 1.0, radius: 0.55, center: 0.5,
  res: 0.0045, tris: 16000, floor: 0.002, blend: 0.04, skinSoft: 0.02,
  base: { c: 0xf98a2c, c2: 0xee7024, lo: 0.1, hi: 0.9 },
  shiny: { base: { c: 0x4a4850, c2: 0x3a3842 } },
  pal: { belly: 0xffeaa8, belly2: 0xf8d48a, claw: 0xfff8ee, iris: 0x1f8fb8, iris2: 0x78dcdc, iris3: 0x0c3a62, line: 0x4a160c, outline: 0x7a2a14, ao: 0xdab9c5, x1: 0x2a9aa8, x2: 0x1a6a88 },
  palShiny: { belly: 0xf4e6c4, belly2: 0xe6d2a8, iris: 0xd02a2a, iris2: 0xff8a60, iris3: 0x5a0a10, line: 0x14121a, outline: 0x18161c, ao: 0xc0b8d0, x1: 0xc02838, x2: 0x801428 },
  mouth, eye, nose, tail: { pts: TAIL, radii: TR },
  mouthAt: [0, 0.815, 0.28],
  build,
  extra(m, S) { buildWing(m, S, 'L'); buildWing(m, S, 'R'); },
  belly: `
    float y = q.y, x = q.x;
    float g = (y-.27)/.205;
    float w = .165*sqrt(max(1.-g*g,0.))*(1.-.22*max(g,0.));
    float d = max(x-w, (abs(g)-1.)*.2);
    d = max(d, -.02-q.z);
    d = cSmin(d, max(x-.1, max(y-.13, abs(q.z+.02)-.14)), .03);
    if (q.z < .15 && y < .5) d = cSmin(d, max(zTail(q), q.z-.06), .05);
    return d;`,
  glslExtra: `
    if (gKind > .6) {
      float u = vP1.x, v = vP1.y;
      float pu = fract(u*2.), crease = abs(u-.5);
      if (vAux.w > .5) {
        float edge = min(crease, min(1.-u, u)*1.5);
        float mid = sin(pu*3.1416);
        vec3 mc = mix(uZc[4], uZc[3], smoothstep(.0,.75,v)*(.55+.45*mid));
        mc = mix(mc, uZc[3]*1.18, smoothstep(.7,1.,v)*.5*mid);
        // soft shade beside the inner finger and under the spar
        mc *= 1.-.28*(1.-smoothstep(0.,.07,edge));
        mc *= 1.-.18*(1.-smoothstep(0.,.12,v));
        col = mc;
      } else {
        col = mix(col, uPal2[0], .5);
        col *= 1.-.14*(1.-smoothstep(0.,.06,crease));
        col *= 1.-.08*(1.-smoothstep(0.,.15,v));
      }
    }`,
  // a little light passes through the membrane
  outc: 'if (gKind>.6 && gKind<.85 && vAux.w>.5) outgoingLight += diffuseColor.rgb*.12;',
  rig: {
    neck: ['neck', 'neck2', 'neck3'], neckShare: 0.55, chin: -0.12, jaw: 0.42, pole: 0.6, breath: 2.2,
    arm: { el: -0.22, az: 0.35, bd: -0.25, cu: 0.45, wr: 0.45 },
    fall: { tilt: 1.5, y: 0.185, z: -0.35 },
    tail: { sweep: 0.3, sweep2: 0.04, wag: 0.05, radii: TR, downY: [0.1, 0.15, 0.2, 0.2, 0.2, 0.15, 0.1], downP: [-0.6, -0.6, -0.45, -0.3, -0.3, -0.3, -0.2] },
    init: wingInit, pose: wingPose,
  },
  flame: { scale: 0.9 },
  anim: {
    clips, fast, fidgets, cadence: 8, stride: 0.075, lift: 0.045, squash: 0.6, waddle: 0.06, energy: 0.7, breath: 2.2,
    battle: { hy: -0.025, yaw: 0.15, twist: -0.05, lean: 0.15, hp: -0.1, hyaw: -0.1, el: 0.2, az: 0.4, bd: 0.8, cu: 0.1, wr: -0.2, fx: 0.02, fzL: 0.04, fzR: -0.04, angry: 0.7, tLift: 0.2, wag: 0.5, flare: 0.25, flap: 0.2, beat: 0.18 },
    windup: { hz: -0.06, hy: -0.02, lean: -0.25, hp: -0.15, sq: 0.06, el: 0.15, az: -0.6, bd: 0.5, angry: 1, mouth: 0.2, flare: 0.5, tLift: 0.3, flap: 0.6 },
    strike: { hz: 0.08, hy: -0.02, lean: 0.4, hp: -0.3, sq: -0.04, el: 0.4, az: 0.9, bd: 0.2, cu: -0.2, angry: 1, mouth: 1, flare: 0.6, tLift: 0.3, fzL: 0.06, flap: -0.1, fold: -0.12 },
  },
});
