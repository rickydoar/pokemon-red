// Moltres: the flame bird. Crest, wing plumes and tail are living fire.
import * as THREE from 'three';
import { legend, PART, add, sub, mad, mul, norm, bez, spline, keys, blade, jointW, mixW, spineSkin, withThighs, beak, legBones, talons, ruff, wingChart, wingBones, WING, chartPath, drape, motes, fire, polyFn, smooth, lerp, damp } from '../families/legends.js';

const { sin, cos, PI, abs, max } = Math;
const HEAD = [0, 0.79, 0.16];
const H = (x, y, z) => add(HEAD, [x, y, z]);
const BEAK = H(0, -0.014, 0.082);
const HIP = [0.065, 0.36, -0.02], KNEE = [0.085, 0.24, 0.0], ANK = [0.095, 0.13, 0.02];
const NECK = [[0, 0.52, 0.04], [0, 0.6, 0.095], [0, 0.67, 0.1], [0, 0.735, 0.115], [0, 0.775, 0.14]];

const W = wingChart({ at: [0.07, 0.54, -0.05], back: 0.3, tilt: 0.35, camber: 0.03, chord: 0.4, bow: 0.1 });
const LEAD = spline([[-0.05, 0.02], [0.1, -0.04], [0.22, -0.13], [0.32, -0.25], [0.46, -0.33], [0.62, -0.4], [0.74, -0.5]]);
const JA = [0.0, 0.3, 0.52];
const wW = jointW(['torso', ...WING], JA, 0.08);
const fireW = (t, s) => {
  const w = wW(t), n = (b) => b.replace(/L$/, s);
  return typeof w === 'string' ? n(w) : [n(w[0][0]), n(w[1][0]), w[1][1]];
};

const TAILP = [[0, 0.38, -0.12], [0, 0.36, -0.28], [0, 0.4, -0.45], [0, 0.5, -0.6], [0, 0.64, -0.7]];
const TAIL = spline(TAILP), TB = ['tl0', 'tl1', 'tl2', 'tl3'];

const skin = withThighs(spineSkin([['hips', 0.36, -0.04], ['torso', 0.46, 0.0, 0.07], ['nk0', 0.57, 0.08, 0.035], ['nk1', 0.64, 0.1, 0.03], ['nk2', 0.7, 0.11, 0.03], ['head', 0.755, 0.14, 0.025]]), HIP, KNEE, 0.06, 0.1);

const MASK = [[-1.2, -0.3, 1], [0, 0.4], [1.8, 1.1, 1], [1.1, 0.0], [0.6, -0.75], [-0.4, -0.8]];
const ang = keys([[0, 0.25], [0.35, 0.75], [0.65, 1.25], [1, 1.85]]);
const lng = keys([[0, 0.28], [0.3, 0.38], [0.6, 0.42], [0.85, 0.38], [1, 0.28]]);

function flames() {
  const T = [], Sh = [];
  for (const [s, g] of [['L', 1], ['R', -1]]) {
    const m = (p) => [p[0] * g, p[1], p[2]];
    const col = (k, o = {}) => {
      const t = lerp(0.1, 0.98, k), [u, v] = LEAD(t), a = ang(k) + (o.da || 0), L = lng(k) * (o.k || 1), h = o.h || 0;
      const at = W.P(u, v + 0.015, h);
      return { at: m(at), dir: m(sub(W.P(u + sin(a) * L, v + cos(a) * L, h + (o.dh ?? -0.05)), at)), bone: fireW(t, s), heat: o.heat ?? 0.7 };
    };
    Sh.push({ n: 18, span: 0.9, freq: 7, rise: 0.12, seed: 0.3 + g * 0.1, at: (k) => col(k) });
    // licks rising off the leading edge and streaming from the tip
    for (let i = 0; i < 7; i++) {
      const k = i / 6, t = lerp(0.35, 0.97, k), [u, v] = LEAD(t), a = lerp(2.8, 2.0, k), L = lerp(0.13, 0.24, k);
      const at = W.P(u, v, -0.012);
      T.push({ at: m(at), dir: m(sub(W.P(u + sin(a) * L, v + cos(a) * L, -0.07), at)), w: lerp(0.045, 0.06, k), bone: fireW(t, s), rise: 0.35, heat: 0.4 });
    }
    // a second, shorter curtain set back from the first gives the wing depth
    Sh.push({ n: 12, span: 0.9, freq: 9, rise: 0.16, seed: 0.6 + g * 0.1, at: (k) => col(k, { k: 0.82, h: -0.012, dh: -0.13, da: 0.08, heat: 0.5 }) });
  }
  // crest
  const cr = (o, d, w, heat = 0.7) => T.push({ at: H(...o), dir: d, w, bone: 'cr0', rise: 0.3, heat });
  cr([0, 0.035, 0.0], [0, 0.25, -0.17], 0.08, 0.9);
  cr([0, 0.03, -0.05], [0, 0.14, -0.28], 0.07);
  cr([0.02, 0.03, -0.01], [0.09, 0.15, -0.15], 0.05, 0.5);
  cr([-0.02, 0.03, -0.01], [-0.09, 0.15, -0.15], 0.05, 0.5);
  cr([0, 0.045, 0.04], [0, 0.16, -0.07], 0.05, 0.6);
  // tail: a full train of fire
  for (let i = 0; i < 11; i++) {
    const c = ((i * 7) % 11) / 5 - 1, r = i / 10, t = 0.05 + r * 0.45, L = lerp(0.62, 0.36, r) * (1 - abs(c) * 0.2);
    const d = norm([c * 0.5, lerp(0.15, 0.6, r) + (i % 3) * 0.08, -1]);
    T.push({ at: add(TAIL(t), [c * 0.03, 0, 0]), dir: mul(d, L), w: lerp(0.1, 0.075, r), bone: TB[Math.min(3, Math.floor(t * 4))], rise: 0.22, heat: lerp(0.9, 0.5, r) });
  }
  return { tongues: T, sheets: Sh };
}

export default legend({
  id: 'moltres', size: 2.2, height: 1.08, hover: 0.15, radius: 0.5, center: 0.55, mouthAt: add(BEAK, [0, -0.04, 0.14]), tris: 4200,
  pad: [[-0.15, 0, -0.2], [0.15, 0.05, 0]],
  pal: { body: 0xffcc2e, bodyD: 0xf7a01c, bodyL: 0xffe46a, ember: 0xff7a14, beak: 0xd8742a, beakD: 0xa84a1c, mouth: 0xa83a28, foot: 0xc8703a, footD: 0x94502c, claw: 0xfaf0e0, iris: 0x1e1414, iris2: 0x4a2a20, iris3: 0x0a0606, line: 0x2a1410, glow: 0xffa040, ao: 0xe0a080, outline: 0x7a3410 },
  shinyPal: { body: 0xff9cc4, bodyD: 0xec6aa0, bodyL: 0xffd0e2, ember: 0xf04a78, beak: 0xc83a5a, beakD: 0x96203e, foot: 0xc8405e, footD: 0x90283e, glow: 0xff70b0, ao: 0xd898b8, outline: 0x6a1838 },
  shade: { shade: 0xfff0e8 },
  head: polyFn('sdMask', MASK, 3) + 'uniform vec4 uFire[3]; uniform vec3 uFireC;',
  uniforms: (pal, ctx) => ({ uFire: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uFireC: { value: ctx.shiny ? new THREE.Color().setRGB(1.3, 0.35, 0.6) : new THREE.Color().setRGB(1.3, 0.55, 0.12) } }),
  eye(S) {
    const at = S.surf(HEAD, [0.72, 0.15, 0.8]);
    return { at, n: norm(add(S.normal(at), [0, 0, 0.4])), w: 0.029, h: 0.022, brow: 0.4, slant: 0.65, ir: [0.24, 0.45], look: [-0.25, -0.08], mask: 'sdMask(e)', mark: 'uWhite' };
  },
  build(S) {
    S.bone('hips', 'root', [0, 0.42, -0.03]);
    S.ball([0, 0.43, -0.02], [0.128, 0.155, 0.13], { rot: [0.5, 0, 0] });
    S.ball([0, 0.495, 0.045], [0.118, 0.115, 0.112], { k: 0.06 });
    S.limb([0, 0.41, -0.06], [0, 0.38, -0.15], 0.08, 0.035, { k: 0.05 });
    S.both(() => { S.limb(HIP, [0.083, 0.255, 0.0], 0.068, 0.035, { k: 0.04 }); S.ball([0.085, 0.52, -0.04], [0.05, 0.05, 0.045], { k: 0.04 }); });
    S.bone('torso', 'hips', [0, 0.47, 0.0]);
    S.bone('nk0', 'torso', NECK[1]); S.bone('nk1', 'nk0', [0, 0.64, 0.1]); S.bone('nk2', 'nk1', [0, 0.7, 0.11]);
    S.tube(NECK, [0.085, 0.058, 0.049, 0.049, 0.055], { k: 0.04 });
    S.bone('head', 'nk2', [0, 0.755, 0.14]);
    S.ball(HEAD, [0.074, 0.071, 0.09], { k: 0.03 });
    S.limb(H(0, 0, 0.025), H(0, -0.014, 0.082), 0.057, 0.031, { k: 0.03 });
    S.bone('bill', 'head', add(BEAK, [0, -0.004, -0.015]));
    S.bone('cr0', 'head', H(0, 0.04, 0.0));
    S.both(() => legBones(S, HIP, KNEE, ANK, add(ANK, [0, -0.012, 0.025])));
    wingBones(S, W, [0.08, 0.3, 0.52].map((t) => LEAD(t)));
    TB.forEach((b, i) => S.bone(b, i ? TB[i - 1] : 'hips', TAIL(i / 4)));
  },
  skin,
  plumage(G) {
    const B = (x, y, z) => add(BEAK, [x, y, z]);
    beak(G, { up: [B(0, 0, -0.03), B(0, -0.015, 0.08), B(0, -0.05, 0.165)], lo: [B(0, -0.004, -0.03), B(0, -0.02, 0.07), B(0, -0.05, 0.15)], w: 0.032, hU: 0.034, hL: 0.017, pw: 0.85, ph: 0.85, bulge: 0.05, pinch: 0.3 });
    talons(G, { r: 0.015, tr: 0.014, fwd: [0.1, -0.6, 1], sole: [0, -1, -0.55], toes: [[-0.42, 0.075], [0, 0.088], [0.42, 0.075]], back: 0.045, claw: 0.032 });
    G.both(() => {
      ruff(G, [0.084, 0.24, 0.0], [0.1, -1, 0.1], 0.036, { n: 9, len: 0.065, w: 0.017, attr: { w: 'thighL' } });
      const arm = (t) => { const [u, v] = LEAD(t); return W.P(u, v + 0.02 * (1 - t)); };
      arm.len = LEAD.len;
      G.tube(arm, (t) => { const e = t > 0.8 ? max(0.03, ((1 - t) / 0.2) ** 0.8) : 1, r = lerp(0.058, 0.026, t); return [r * e, r * 0.5 * e]; }, { part: PART.ARM, ns: 20, nr: 10, up: [0, 0.3, 1], w: (t) => wW(t), line: (t) => 1 - smooth(0.7, 1, t) });
      // flame-shaped coverts streaming off the arm
      for (const side of [1, -1]) for (let i = 0; i < 10; i++) {
        const k = i / 9, t = lerp(0.1, 0.9, k), [u, v] = LEAD(t), h = side * (0.016 - k * 0.007 + (i % 2) * 0.004);
        const L = lerp(0.17, 0.18, k) * (i % 2 ? 0.78 : 1.1);
        G.plume(chartPath(W, u, v - 0.01, ang(k) + 0.45, L, { h0: h, h1: h * 0.8, curve: 0.22 }), { part: PART.COVERT, ns: 6, nc: 4, width: blade(0.046 - k * 0.012, 0.8, 0.3, 1.1), thick: 0.007, up: W.N(u, v), w: wW(t), ex: k, ao0: 1, line: (s) => 0.45 * (1 - s) });
      }
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * PI, d = [cos(a), sin(a), 0], c = [0, 0.39, -0.1];
      G.plume(bez(mad(c, d, 0.04), mad(add(c, [0, 0, -0.08]), d, 0.07), mad(add(c, [0, 0.01, -0.17 - (i % 2) * 0.04]), d, 0.06)), { part: PART.COVERT, ns: 5, nc: 4, width: blade(0.04, 0.8, 0.3), thick: 0.007, up: d, w: (s) => mixW('hips', 'tl0', s), ao0: 1, line: (s) => 0.4 * (1 - s) });
    }
  },
  parts: {
    BODY: `col = mix(cBodyD, cBody, smoothstep(.25,.6,p.y)); col = mix(col, cBodyL, smoothstep(.0,.14,p.z)*.4*(1.-smoothstep(.55,.65,p.y)));
  col *= 1.-.04*lScallop(vec2(atan(q.x,p.z)*4., p.y*18.))*(1.-smoothstep(.5,.6,p.y));
  float hot = smoothstep(-.08,-.17,p.z)*(1.-smoothstep(.5,.6,p.y)); col = mix(col, cEmber, hot*.7); gGlow = hot*.3;`,
    TUFT: 'col = mix(mix(cBodyD, cBody, smoothstep(.25,.6,p.y)), cBodyL, smoothstep(.3,1.,s)*.4);',
    ARM: 'col = mix(cBody, cBodyL, .3); col = mix(col, cEmber, smoothstep(.6,1.,s)*.5); gGlow = .15+smoothstep(.5,1.,s)*.3; gLift = .4;',
    COVERT: 'col = mix(cBody, cBodyL, smoothstep(0.,.4,s)*.4); col = mix(col, cEmber, smoothstep(.45,1.,s)*.85); gGlow = .1+smoothstep(.4,1.,s)*.5; gLift = .4;',
  },
  outc: `{ vec3 wn2 = transformDirectionByInverseViewMatrix(normal, viewMatrix); float acc = 0.;
  for (int i=0;i<3;i++){ vec3 L = uFire[i].xyz-vHdW; float d2 = dot(L,L); float r = uFire[i].w; acc += clamp(dot(wn2,L*inversesqrt(max(d2,1e-8)))*.6+.5,0.,1.)/(1.+d2/max(r*r,1e-6)); }
  outgoingLight += diffuseColor.rgb*uFireC*acc*.25*(1.-uL.y*.7)*(1.-gEye); }`,
  rig: {
    rate: 3.8, amp: 0.4, wing: { lift: 0.0, sweep: 0.05, up: 0.7 }, neckShare: 0.6, neckK: 0.3, jaw: 0.28,
    tail: { wave: 0.08, speed: 2.2, lift: 0.4, lag: 0.15 },
    noProbe: (n) => n.startsWith('tl'),
    fall: { pitch: 1.25, sweep: 0.5, hp: -1.5, hyaw: 0.7, leg: 0.3 },
    after(ctx, R, st) { drape(ctx, R.tail, TAILP[4], 0.06, st.down * 0.7); },
  },
  fx(ctx, R) {
    const pal = ctx.shiny
      ? [[0.95, 0.02, 0.16], [1.4, 0.16, 0.3], [1.8, 0.62, 0.5], [2.2, 1.4, 1.0]]
      : [[1.1, 0.06, 0.0], [1.35, 0.3, 0.0], [1.6, 0.8, 0.02], [1.9, 1.35, 0.25]];
    const F = fire(ctx, flames(), pal);
    const anchors = [[0.5, 0.7, -0.25], [-0.5, 0.7, -0.25], [0.75, 0.95, -0.3], [-0.75, 0.95, -0.3], [0, 0.5, -0.6], H(0, 0.15, -0.1), [0.3, 0.5, -0.2], [-0.3, 0.5, -0.2]];
    const E = motes(2, anchors, { n: 40, size: 0.012, spread: 0.25, drift: [0, 0.4, -0.15], c0: ctx.shiny ? [3, 1.2, 1.6] : [3.2, 1.5, 0.2], c1: ctx.shiny ? [2, 0.2, 0.6] : [2, 0.3, 0.02] });
    E.mesh.position.copy(ctx.B.hips.userData.bind).negate(); ctx.B.hips.add(E.mesh);
    const lights = [[R.sides[0].w[1], W.P(0.35, 0.0)], [R.sides[1].w[1], W.P(0.35, 0.0).map((v, i) => (i ? v : -v))], [R.B.tl1, TAIL(0.5)]];
    const v = new THREE.Vector3(); let life = 1;
    return {
      update(dt, c, st) {
        const target = 1 - st.down * 0.6; life = dt > 0 ? damp(life, target, 5, dt) : target;
        F.update(dt, c.t, life, st.flare);
        E.set(c.t, (0.45 + st.flare * 0.6) * st.alive);
        const S = c.pivot.matrixWorld.getMaxScaleOnAxis();
        lights.forEach(([b, p], i) => { v.set(p[0], p[1], p[2]).sub(b.userData.bind).applyMatrix4(F.all[ctx.bones.indexOf(b)]).applyMatrix4(c.pivot.matrixWorld); c.u.uFire.value[i].set(v.x, v.y, v.z, 0.3 * S * (1 + 0.08 * sin(c.t * 13 + i * 2) + st.flare * 0.3)); });
      },
      flash(c, a) { E.flash(a); },
      dispose() { F.dispose(); E.dispose(); },
    };
  },
});
