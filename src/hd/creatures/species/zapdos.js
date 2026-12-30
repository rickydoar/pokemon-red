// Zapdos: the thunder bird, a bristling starburst of jagged plumage with crackling arcs.
import { legend, PART, add, sub, mad, mul, mixv, norm, cross, bez, mixW, jointW, spineSkin, withThighs, beak, legBones, talons, wingChart, wingBones, WING, chartPath, motes, polyFn, smooth, lerp, turn } from '../families/legends.js';

const { sin, cos, PI, abs, max } = Math;
const HEAD = [0, 0.66, 0.1];
const H = (x, y, z) => add(HEAD, [x, y, z]);
const BEAK = H(0, -0.02, 0.07);
const HIP = [0.06, 0.43, 0.0], KNEE = [0.115, 0.35, 0.04], ANK = [0.19, 0.28, 0.13];
const TAIL = [0, 0.35, -0.08];

const W = wingChart({ at: [0.06, 0.56, -0.05], back: 0.28, tilt: 0.25, camber: 0.02, chord: 0.4, bow: 0.1 });
const JOINTS = [[0.02, 0], [0.18, -0.04], [0.32, -0.1]];
const wW = jointW(['torso', ...WING], [-0.02, 0.18, 0.32], 0.1);
const byU = (s, c, p) => wW(p[0] - W.at[0]);

const skin = withThighs(spineSkin([['hips', 0.38, -0.05], ['torso', 0.48, 0.0, 0.06], ['nk0', 0.58, 0.05, 0.035], ['head', 0.625, 0.08, 0.03]]), HIP, KNEE, 0.05, 0.08);

// spike profile: broad shoulder, long straight taper
const spike = (w, k = 1.05) => (s) => w * (s < 0.15 ? lerp(0.8, 1, s / 0.15) : max(0, 1 - (s - 0.15) / 0.85) ** k);

const MASK = [[-1.25, -0.35, 1], [-0.2, 0.35], [1.9, 1.25, 1], [1.15, 0.1], [0.7, -0.75], [-0.3, -0.85]];

export default legend({
  id: 'zapdos', size: 2.3, height: 1.0, hover: 0.18, radius: 0.5, center: 0.52, mouthAt: add(BEAK, [0, -0.1, 0.18]), tris: 3200,
  pal: { body: 0xffd92e, bodyD: 0xf0a818, bodyL: 0xfff07a, dark: 0x2a2634, darkL: 0x4a4458, thigh: 0x9a8a80, thighD: 0x6e605c, beak: 0xf59a2a, beakD: 0xd06a18, mouth: 0xa83a30, foot: 0xf59a2a, footD: 0xc8661c, claw: 0xfaf6ee, iris: 0x1a1620, iris2: 0x3a3444, iris3: 0x0a080e, line: 0x1a1620, glow: 0xfff27a, ao: 0xd8a890, outline: 0x6a3a10 },
  shinyPal: { body: 0xff9a1e, bodyD: 0xe05a14, bodyL: 0xffc850, dark: 0x1e2a4a, darkL: 0x3a4c80, thigh: 0x7a5a50, thighD: 0x543a36, beak: 0xd8541c, beakD: 0xa83414, foot: 0xd8541c, footD: 0x9a3014, glow: 0xffb050, ao: 0xd09080, outline: 0x5a1e0c },
  shade: { shade: 0xfff0e0 },
  head: polyFn('sdMask', MASK, 3),
  eye(S) {
    const at = S.surf(HEAD, [0.62, 0.1, 0.9]);
    return { at, n: norm(add(S.normal(at), [0, 0, 0.4])), w: 0.029, h: 0.021, brow: 0.4, slant: 0.75, lowBow: 0.75, ir: [0.22, 0.45], look: [-0.25, -0.1], mask: 'sdMask(e)', maskCol: 'cDark', mark: 'uWhite', reach: 3.2 };
  },
  build(S) {
    S.bone('hips', 'root', [0, 0.46, -0.02]);
    S.ball([0, 0.47, -0.01], [0.1, 0.13, 0.1], { rot: [0.45, 0, 0] });
    S.ball([0, 0.53, 0.03], [0.095, 0.1, 0.09], { k: 0.05 });
    S.limb([0, 0.44, -0.03], [0, 0.32, -0.09], 0.075, 0.04, { k: 0.04 });
    S.both(() => S.limb(HIP, KNEE, 0.052, 0.04, { k: 0.03 }));
    S.bone('torso', 'hips', [0, 0.5, 0.0]);
    S.bone('nk0', 'torso', [0, 0.58, 0.05]);
    S.limb([0, 0.56, 0.04], [0, 0.64, 0.09], 0.07, 0.06, { k: 0.04 });
    S.bone('head', 'nk0', [0, 0.625, 0.08]);
    S.ball(HEAD, [0.078, 0.07, 0.085], { k: 0.03 });
    S.limb(H(0, 0.0, 0.02), H(0, -0.025, 0.075), 0.058, 0.026, { k: 0.03 });
    S.both(() => S.limb(H(0.02, 0.03, 0.05), H(0.06, 0.05, -0.01), 0.02, 0.03, { k: 0.03 }));
    S.bone('bill', 'head', add(BEAK, [0, -0.004, -0.015]));
    S.bone('cr0', 'head', H(0, 0.03, -0.02));
    S.both(() => legBones(S, HIP, KNEE, ANK, add(ANK, [0.02, 0.01, 0.02])));
    wingBones(S, W, JOINTS);
    S.bone('tl0', 'hips', TAIL); S.bone('tl1', 'tl0', [0, 0.22, -0.14]);
  },
  skin,
  plumage(G) {
    const B = (x, y, z) => add(BEAK, [x, y, z]);
    beak(G, { up: [B(0, 0, -0.03), B(0, -0.05, 0.1), B(0, -0.12, 0.22)], lo: [B(0, -0.004, -0.03), B(0, -0.055, 0.09), B(0, -0.118, 0.2)], w: 0.03, hU: 0.034, hL: 0.016, pw: 0.85, ph: 0.85, bulge: 0.05, pinch: 0.35, ns: 10 });
    talons(G, { r: 0.017, tr: 0.016, fwd: [0.8, 0.45, 0.35], sole: [0.2, 0.2, -1], droop: 0.22, toes: [[-0.8, 0.105], [0, 0.125], [0.8, 0.105]], back: 0.085, backA: 0.35, claw: 0.04 });

    const sh = (a, b, w, o = {}) => {
      const m = add(mixv(a, b, 0.5), o.bend || [0, 0, 0]);
      G.shard(bez(a, m, b), { part: PART.CREST, ns: 4, width: spike(w, o.k), thick: o.th ?? 0.4, soft: 0.55, ao0: 0.85, aoEnd: 0.4, line: 0.8, ...o });
    };
    const cw = (s) => mixW('head', 'cr0', smooth(0.1, 0.7, s));
    // crown: spikes burst straight out of the brow
    sh(H(0, 0.02, 0.05), H(0, 0.2, -0.12), 0.06, { up: [0, 0.6, 1], w: cw, th: 0.6 });
    sh(H(0, 0.02, -0.02), H(0, 0.1, -0.27), 0.06, { up: [0, 1, 0.2], w: cw, th: 0.6 });
    sh(H(0, -0.02, -0.03), H(0, -0.05, -0.22), 0.05, { up: [0, 1, 0], w: cw, th: 0.5 });
    G.both(() => {
      sh(H(0.01, 0.035, 0.065), H(0.07, 0.13, -0.02), 0.035, { up: [0.3, 0.8, 0.8], w: cw, th: 0.6 });
      sh(H(0.015, 0.025, 0.05), H(0.1, 0.27, -0.06), 0.05, { up: [0.2, 0.3, 1], w: cw, th: 0.55 });
      sh(H(0.03, 0.025, 0.04), H(0.25, 0.13, -0.06), 0.052, { up: [0.1, 0.3, 1], w: cw, th: 0.5 });
      sh(H(0.04, -0.01, 0.04), H(0.22, -0.04, -0.01), 0.046, { up: [0.1, 0.2, 1], w: cw, th: 0.5 });
      sh(H(0.03, -0.035, 0.04), H(0.12, -0.14, 0.03), 0.038, { up: [0.2, 0, 1], w: cw, th: 0.5 });
      sh(H(0.03, 0.02, -0.02), H(0.15, 0.12, -0.22), 0.05, { up: [0.5, 0.8, 0.4], w: cw, th: 0.5 });
      sh(H(0.04, -0.02, -0.02), H(0.17, -0.04, -0.17), 0.045, { up: [0.6, 0.6, 0.5], w: cw, th: 0.5 });
      // thigh plumage
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 2 * PI, ax = norm(sub(KNEE, HIP)), X = norm([0, 1, 0].map((v, j) => v - ax[j] * ax[1])), Y = cross(ax, X);
        const d = mad(mul(X, cos(a)), Y, sin(a)), c = mixv(HIP, KNEE, 0.5);
        sh(mad(c, d, 0.03), mad(mad(KNEE, ax, 0.04 + (i % 2) * 0.015), d, 0.04), 0.03, { part: PART.EXTRA, up: d, w: 'thighL', ns: 3, th: 0.5 });
      }
    });
    // chest and belly ruff
    for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) {
      const a = ((i + r * 0.5) / 8) * 2 * PI, d = [sin(a), 0, cos(a)], y = 0.6 - r * 0.09, zc = 0.05 - r * 0.05;
      const p0 = G.f.out([0, y, zc], d, -0.03), p1 = add(G.f.out([0, y - 0.09, zc - 0.035], d, 0.015 + (i % 2) * 0.008), [0, -0.05, 0]);
      sh(p0, p1, 0.05, { part: PART.TUFT, up: d, w: skin(p0), ns: 3, th: 0.35, ao0: 1, line: (s) => s * 0.5 });
    }

    // wings: great yellow spikes over black ones
    G.both(() => {
      const ws = (u, v, a, L, w, o = {}) => {
        const path = chartPath(W, u, v, a, L, { h0: o.h || 0, h1: (o.h || 0) + (o.h1 ?? -0.02), curve: o.curve || 0 });
        G.shard(path, { part: PART.FLIGHT, ns: 7, nc: 2, width: spike(w, 1.0), thick: (t) => w * 0.28 * (1 - t) + 0.002, soft: 0.6, up: W.N(u, v), w: byU, ao0: 0.8, aoEnd: 0.35, ...o });
      };
      // black layer sandwiched between the yellow blades
      ws(0.16, -0.03, 2.4, 0.52, 0.075, { part: PART.DARK, h: -0.022 });
      ws(0.2, -0.02, 1.86, 0.62, 0.08, { part: PART.DARK, h: -0.022 });
      ws(0.16, 0.03, 1.36, 0.44, 0.065, { part: PART.DARK, h: -0.022 });
      ws(0.1, -0.02, 2.62, 0.54, 0.08, { h: -0.008, ex: 0.2 });
      ws(0.06, 0.0, 2.1, 0.78, 0.15, { h: 0.004, ex: 0.5, curve: 0.04 });
      ws(0.08, 0.05, 1.6, 0.66, 0.125, { h: -0.004, ex: 0.7 });
      ws(0.06, 0.07, 1.1, 0.5, 0.095, { h: -0.008, ex: 0.9 });
      for (const sd of [1, -1]) {
        const o = sd > 0 ? 0.034 : -0.05;
        ws(0.0, 0.0, 2.15, 0.46, 0.12, { part: PART.COVERT, h: o, h1: -sd * 0.016, ns: 5 });
        ws(0.0, 0.04, 1.6, 0.4, 0.105, { part: PART.COVERT, h: o * 0.95, h1: -sd * 0.016, ns: 5 });
        ws(0.0, 0.06, 1.08, 0.3, 0.08, { part: PART.COVERT, h: o * 0.9, h1: -sd * 0.014, ns: 5 });
      }
    });

    // tail fan
    const tw = (s) => mixW(mixW('hips', 'tl0', smooth(0, 0.3, s)), 'tl1', smooth(0.3, 0.8, s));
    const T0 = [0, 0.38, -0.07], dn = norm([0, -0.9, -0.45]), fw = norm([0, -0.45, 0.9]);
    const tf = (a, L, w, o = {}) => {
      const d = norm(mad(mul(dn, cos(a)), [1, 0, 0], sin(a))), r = mad(mad(T0, [1, 0, 0], sin(a) * 0.04), fw, o.h || 0);
      sh(r, mad(mad(r, d, L), fw, -0.03), w, { part: PART.TAIL, ns: 6, nc: 2, up: fw, w: tw, th: 0.25, bend: mul(fw, 0.03), ...o });
    };
    for (const a of [-0.62, -0.22, 0.22, 0.62]) tf(a, 0.4, 0.055, { part: PART.DARK, h: -0.022 });
    for (const a of [-0.85, 0.85, -0.42, 0.42, 0]) tf(a, 0.46 - abs(a) * 0.14, 0.078, { h: -abs(a) * 0.012 });
    for (const sd of [1, -1]) for (const a of [-0.5, 0.5, 0]) tf(a, 0.26, 0.065, { part: PART.COVERT, h: sd > 0 ? 0.025 : -0.045 });
  },
  parts: {
    BODY: `col = mix(cBodyD, cBody, smoothstep(.35,.6,p.y));
  float th = smoothstep(.05,.075,q.x)*(1.-smoothstep(.4,.43,p.y+(lZig(atan(p.z,p.y-.4)*3.)-.5)*.03));
  col = mix(col, mix(cThighD,cThigh,smoothstep(.3,.42,p.y)), th);`,
    EXTRA: 'col = mix(cThighD, cThigh, smoothstep(0.,.8,s));',
    TUFT: 'col = mix(cBodyD, cBody, .45+.55*smoothstep(0.,.7,s)); col = mix(col, cBodyL, smoothstep(.6,1.,s)*.3);',
    CREST: 'col = mix(cBodyD, cBody, .5+.5*smoothstep(0.,.5,s)); col = mix(col, cBodyL, smoothstep(.5,1.,s)*.5); gAdd += cBodyL*uL.x*.25*s;',
    FLIGHT: `col = mix(cBodyD, cBody, .3+.7*smoothstep(0.,.5,s)); col = mix(col, cBodyL, smoothstep(.5,1.,s)*.5);
  col = mix(col, cBodyD, smoothstep(.0,1.,-c)*.35);
  float z = lZig(s*6.+ex*3.); float arc = (1.-smoothstep(.0,.08,abs(c-(z-.5)*.9)))*step(.5,fract(uL.w*7.+ex*5.+floor(s*3.)*.37));
  gAdd += vec3(1.6,1.5,.8)*arc*smoothstep(.6,1.1,uL.x)*.6; gLift = .35;`,
    COVERT: 'col = mix(cBody, cBodyL, smoothstep(.3,1.,s)*.4); col = mix(col, cBodyD, smoothstep(.0,1.,-c)*.3); gLift = .35;',
    TAIL: 'col = mix(cBodyD, cBody, smoothstep(0.,.6,s)); col = mix(col, cBodyL, smoothstep(.6,1.,s)*.4); col = mix(col, cBodyD, smoothstep(.0,1.,-c)*.3); gLift = .35;',
    DARK: 'col = mix(cDark, cDarkL, smoothstep(.2,1.,s)*.6 + (1.-smoothstep(0.,.3,abs(c)))*.3); gAdd += vec3(.9,.8,.3)*uL.x*.25*s;',
  },
  moves: { battle: { angry: 0.8, flare: 0.35 }, poses: { guard: { sweep: 0.9, curlW: 0.6 }, strike: { pitch: 0.4 } } },
  rig: {
    rate: 5.2, amp: 0.32, wing: { lift: 0.0, sweep: 0.0 }, legs: { grip: 0.0, k: 0.45, gripK: 0.5 }, jaw: 0.3, crestK: 0.1, neckShare: 0.4,
    tail: { wave: 0.04, speed: 2.6, lift: 0.4 },
    fall: { pitch: 1.2, sweep: 0.45, lift: 0.0, leg: 1.2, hp: -1.1, hyaw: 0.6, droop: 0 },
    pose(ctx, R, st) {
      // electric shivers run through the plumage
      const j = st.flare * st.alive;
      for (const S of R.sides) turn(S.w[2], 0, 0, S.sg * sin(ctx.t * 60 + S.sg) * 0.02 * j);
      R.B.cr0.scale.setScalar(1 + 0.06 * max(0, st.crest) + 0.03 * j * sin(ctx.t * 40));
      R.B.tl0.scale.x = 1 + 0.25 * st.fan * st.alive;
    },
  },
  fx(ctx, R) {
    const c0 = ctx.shiny ? [2.4, 1.0, 0.2] : [2.2, 1.7, 0.2], c1 = [3, 3, 2.4];
    const mk = (bone, pts, n, seed) => { const m = motes(1, pts.map((p) => sub(p, bone.userData.bind.toArray())), { n, size: 0.08, spread: 0.12, drift: [0, 0, 0], c0, c1, seed }); bone.add(m.mesh); return m; };
    const list = [];
    for (const S of R.sides) {
      const P = (u, v) => { const p = W.P(u, v, 0.04); return [p[0] * S.sg, p[1], p[2]]; };
      list.push(mk(S.w[2], [P(0.55, -0.3), P(0.6, -0.02), P(0.4, -0.15), P(0.4, 0.18)], 8, 3 + S.sg));
    }
    list.push(mk(R.B.tl1, [[0, 0.08, -0.22], [0.17, 0.15, -0.18], [-0.17, 0.15, -0.18]], 5, 9));
    list.push(mk(R.B.head, [H(0.14, 0.2, -0.12), H(-0.14, 0.2, -0.12), H(0, 0.18, -0.2)], 4, 11));
    return {
      update(dt, c, st) {
        // idle crackle comes in short bursts
        const burst = max(0, sin(c.t * 1.3) * sin(c.t * 2.9 + 1) - 0.35) * 1.2;
        const a = (0.1 + burst * 0.6 + st.flare * 0.7) * st.alive;
        for (const m of list) m.set(c.t, a);
      },
      flash(c, v) { for (const m of list) m.flash(v); }, dispose() { for (const m of list) m.dispose(); },
    };
  },
});
