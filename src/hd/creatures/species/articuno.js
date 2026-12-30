// Articuno: the frost bird, hovering on broad raised wings with a long ribbon tail.
import { legend, PART, add, mixv, norm, bez, spline, keys, vane, blade, chainW, jointW, mixW, spineSkin, withThighs, beak, legBones, talons, ruff, wingChart, wingBones, WING, chartPath, drape, motes, smooth, lerp, sat } from '../families/legends.js';

const { sin, cos, PI, abs, max } = Math;
const HEAD = [0, 0.75, 0.075];
const H = (x, y, z) => add(HEAD, [x, y, z]);
const BEAK = H(0, -0.016, 0.074);
const HIP = [0.07, 0.36, -0.01], KNEE = [0.088, 0.225, 0.0], ANK = [0.098, 0.125, 0.03];

const W = wingChart({ at: [0.075, 0.56, -0.05], back: 0.3, tilt: 0.32, camber: 0.035, chord: 0.36, bow: 0.15 });
// leading edge in chart space (v < 0 is up)
const LEAD = spline([[-0.05, 0.03], [0.09, -0.03], [0.18, -0.11], [0.23, -0.23], [0.27, -0.35], [0.36, -0.45]]);
const JOINTS = [0.1, 0.4, 0.66].map((t) => LEAD(t));
const wW = jointW(['torso', ...WING], [0.0, 0.4, 0.66], 0.09);

const TAILP = [[0, 0.37, -0.1], [0.03, 0.33, -0.28], [0.14, 0.38, -0.46], [0.32, 0.47, -0.56], [0.52, 0.47, -0.54], [0.64, 0.36, -0.44], [0.62, 0.22, -0.3], [0.48, 0.14, -0.17], [0.32, 0.14, -0.04], [0.2, 0.15, 0.1], [0.13, 0.09, 0.2], [0.12, 0.0, 0.24]];
const TAIL = spline(TAILP);
const NT = 12, TB = Array.from({ length: NT }, (_, i) => 'tl' + i);

const skin = withThighs(spineSkin([['hips', 0.36, -0.03], ['torso', 0.46, 0.0, 0.07], ['nk0', 0.6, 0.03, 0.04], ['nk1', 0.66, 0.05, 0.035], ['head', 0.705, 0.065, 0.03]]), HIP, KNEE, 0.06, 0.1);

// Articuno's flight feathers end in a slanted chisel tip.
const chisel = (w) => (s) => w * lerp(0.75, 1, smooth(0, 0.4, s)) * (s < 0.84 ? 1 : max(0, 1 - ((s - 0.84) / 0.16) ** 1.5));
const tipMap = (x) => (x < 0.6 ? x * 1.3 : 0.78 + (x - 0.6) * 0.55);

export default legend({
  id: 'articuno', size: 2.1, height: 1.12, hover: 0.14, radius: 0.5, center: 0.56, mouthAt: add(BEAK, [0, -0.01, 0.06]), tris: 3600,
  pal: { body: 0x62b8f0, bodyD: 0x3a86d6, bodyL: 0xa4dafa, breast: 0xf4fbff, breastD: 0xc0d8f2, crest: 0x1c74d0, crestD: 0x134ca6, crestL: 0x48a8ee, beak: 0xa8a4a8, beakD: 0x7c7682, mouth: 0xb04a5a, foot: 0xb4aeac, footD: 0x88808a, claw: 0xf2f2f6, iris: 0xd8283a, iris2: 0xff7a60, iris3: 0x6a0c24, line: 0x1c2440, glow: 0x9fe4ff, ao: 0xa8b4e0, outline: 0x1e4488 },
  shinyPal: { body: 0xd6eaf4, bodyD: 0x98c0da, bodyL: 0xffffff, breast: 0xffffff, breastD: 0xd8e4f0, crest: 0x14aab4, crestD: 0x0c7896, crestL: 0x7ae8e0, beak: 0x9aa0b4, beakD: 0x6c7290, foot: 0xa4a8bc, footD: 0x747a94, iris: 0x8a3ad8, iris2: 0xd8a0ff, iris3: 0x3a1470, glow: 0x80fff0, ao: 0xb8c0e0, outline: 0x3a6888 },
  shade: { shade: 0xeef4ff },
  eye(S) {
    const at = S.surf(HEAD, [0.7, 0.1, 0.8]);
    return { at, n: norm(add(S.normal(at), [0, 0, 0.4])), w: 0.026, h: 0.02, brow: 0.5, slant: 0.45, ir: [0.52, 0.7], look: [-0.22, -0.05], pupil: [0.42, 0.6] };
  },
  build(S) {
    S.bone('hips', 'root', [0, 0.42, -0.02]);
    S.ball([0, 0.43, -0.01], [0.128, 0.165, 0.122], { rot: [0.3, 0, 0] });
    S.ball([0, 0.5, 0.04], [0.115, 0.125, 0.108], { k: 0.06 });
    S.limb([0, 0.4, -0.05], [0, 0.37, -0.14], 0.085, 0.035, { k: 0.05 });
    S.both(() => { S.limb(HIP, [0.086, 0.245, 0.0], 0.072, 0.036, { k: 0.04 }); S.ball([0.09, 0.535, -0.04], [0.055, 0.055, 0.048], { k: 0.04 }); });
    S.bone('torso', 'hips', [0, 0.47, 0.0]);
    S.bone('nk0', 'torso', [0, 0.59, 0.03]); S.bone('nk1', 'nk0', [0, 0.655, 0.05]);
    S.tube([[0, 0.55, 0.02], [0, 0.64, 0.048], [0, 0.72, 0.068]], [0.085, 0.062, 0.06], { k: 0.05 });
    S.bone('head', 'nk1', [0, 0.705, 0.065]);
    S.ball(HEAD, [0.074, 0.07, 0.084], { k: 0.03 });
    S.ball(H(0, -0.016, 0.042), [0.05, 0.046, 0.05], { k: 0.03 });
    S.bone('bill', 'head', add(BEAK, [0, -0.004, -0.015]));
    S.bone('cr0', 'head', H(0, 0.05, 0.03));
    S.both(() => legBones(S, HIP, KNEE, ANK, add(ANK, [0, -0.012, 0.025])));
    wingBones(S, W, JOINTS);
    TB.forEach((b, i) => S.bone(b, i ? TB[i - 1] : 'hips', TAIL(i / NT)));
  },
  skin,
  plumage(G) {
    const B = (x, y, z) => add(BEAK, [x, y, z]);
    beak(G, { up: [B(0, 0, -0.03), B(0, 0.01, 0.055), B(0, -0.024, 0.075)], lo: [B(0, -0.003, -0.03), B(0, -0.004, 0.035), B(0, -0.013, 0.058)], w: 0.03, hU: 0.03, hL: 0.015, ph: 0.55 });
    talons(G, { r: 0.015, tr: 0.014, fwd: [0.1, -0.6, 1], sole: [0, -1, -0.55], toes: [[-0.42, 0.075], [0, 0.088], [0.42, 0.075]], back: 0.045, claw: 0.03 });

    // crest: three swept crystal blades
    const cw = (s) => mixW('head', 'cr0', smooth(0.1, 0.6, s));
    const crest = (pts, w, up, ex) => G.shard(spline(pts.map((p) => H(...p))), { part: PART.CREST, ns: 9, nc: 2, width: blade(w, 0.5, 0.38, 1.0), thick: (t) => w * 0.55 * (1 - t * 0.85), up, soft: 0.5, w: cw, ex, ao0: 0.9 });
    crest([[0, 0.0, 0.08], [0, 0.07, 0.082], [0, 0.135, 0.045], [0, 0.195, -0.04]], 0.032, [0, 0.5, 1], 0);
    G.both(() => {
      crest([[0.0, 0.012, 0.078], [0.045, 0.05, 0.062], [0.095, 0.08, 0.01], [0.15, 0.125, -0.1]], 0.034, [0.6, 0.4, 1], 1);
      ruff(G, [0.087, 0.228, 0.0], [0.1, -1, 0.1], 0.037, { n: 9, len: 0.065, w: 0.017, attr: { w: 'thighL', ex: 1 } });
    });

    // breast plumage: a few long, soft plumes
    const tuft = (az, y0, y1, w, lift) => {
      const pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5, y = lerp(y0, y1, t), a = az * lerp(1, 0.7, t), zc = lerp(0.04, 0.0, sat((0.6 - y) / 0.3)); pts.push(G.f.out([0, y, zc], [sin(a), 0, cos(a)], lerp(-0.014, lift, smooth(0, 0.9, t)))); }
      G.plume(spline(pts, 16), { part: PART.TUFT, ns: 7, nc: 4, width: blade(w, 0.7, 0.45, 0.75), thick: 0.007, up: [sin(az), 0.05, cos(az)], w: (s, c, p) => skin(p), ao0: 1, line: (s) => smooth(0.5, 0.9, s) * 0.5, ridge: 0.3 });
    };
    for (const i of [2, -2, 1, -1, 0]) tuft(i * 0.36, 0.56 - abs(i) * 0.02, 0.285 + abs(i) * 0.04, 0.045, 0.016 - abs(i) * 0.003);

    // wings
    G.both(() => {
      const up = (u, v) => W.N(u, v);
      const arm = (t) => { const [u, v] = LEAD(t); return W.P(u, v + 0.025 * (1 - t)); };
      arm.len = LEAD.len;
      G.tube(arm, (t) => { const e = t > 0.9 ? Math.sqrt(max(0.02, (1 - t) / 0.1)) : 1; return [lerp(0.062, 0.024, t) * e, lerp(0.036, 0.012, t) * e]; }, { part: PART.ARM, ns: 16, nr: 10, up: [0, 0.3, 1], w: (t) => wW(t) });
      const ang = keys([[0, -0.1], [0.35, 0.6], [0.65, 1.35], [1, 2.2]]);
      const lng = keys([[0, 0.2], [0.3, 0.27], [0.6, 0.36], [0.85, 0.46], [1, 0.44]]);
      const N = 13;
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1), t = lerp(0.12, 0.95, k), [u, v] = LEAD(t), h = -0.012 + (1 - k) * 0.014;
        G.plume(chartPath(W, u, v + 0.015, ang(k), lng(k), { h0: h, h1: h - 0.035, curve: -0.05 }), { part: PART.FLIGHT, ns: 8, nc: 4, width: chisel(lerp(0.04, 0.052, k)), slant: 0.035, thick: 0.006, cup: 0.12, up: up(u, v), w: wW(t), ex: k, ao0: 0.65, aoEnd: 0.6, map: tipMap, line: 0.75 });
      }
      for (const side of [1, -1]) {
        const M = 10;
        for (let i = 0; i < M; i++) {
          const k = i / (M - 1), t = lerp(0.08, 0.86, k), [u, v] = LEAD(t), h = side * (0.017 + (1 - k) * 0.008);
          const L = lerp(0.13, 0.2, k) * (i % 2 ? 0.93 : 1);
          G.plume(chartPath(W, u, v, ang(k * 0.92), L, { h0: h, h1: h * 0.85, curve: -0.05 }), { part: PART.COVERT, ns: 4, nc: 4, width: vane(0.045, 0.8, 0.55, 0.6), thick: 0.005, cup: 0.1 * side, up: up(u, v), w: wW(t), ex: k, ao0: 1, line: 0.35 });
        }
      }
    });

    // ribbon tail
    const tw = (s) => chainW(['hips', ...TB], s * NT + 0.5, 0, NT);
    const wid = keys([[0, 0.028], [0.12, 0.05], [0.4, 0.074], [0.65, 0.066], [0.82, 0.05], [0.93, 0.028], [1, 0.0]]);
    G.plume(TAIL, { part: PART.TAIL, ns: 64, nc: 6, width: (s) => max(0, wid(s)), thick: (t) => 0.006 * (1 - t * 0.6), flat: true, cup: 0.18, ridge: 0.3, up: (t) => mixv([0.1, 1, 0.3], [0.55, 0.75 - 0.5 * sin(t * PI * 2), 0.8], smooth(0, 0.3, t)), w: tw, ao0: 0.7, aoEnd: 0.15, map: (x) => x, line: 0.8 });
    for (let i = -1; i <= 1; i++) G.plume(bez([i * 0.03, 0.41, -0.08], [i * 0.05, 0.4, -0.18], [i * 0.06 + 0.01, 0.375, -0.27 + abs(i) * 0.03]), { part: PART.TUFT, ns: 5, nc: 4, width: blade(0.04, 0.8, 0.3), thick: 0.008, up: [0, 1, 0], w: (s) => mixW('hips', 'tl0', s), ex: 1 });
  },
  parts: {
    BODY: `col = mix(cBodyD, cBody, smoothstep(.22,.62,p.y));
  col = mix(col, cBodyL, smoothstep(.7,.82,p.y)*.35);
  float az = atan(q.x, p.z+.01);
  float yy = (p.y-.465)/.17;
  float wd = .95*sqrt(max(0.,1.-yy*yy))*(1.+.25*yy);
  float d = (az-wd)*.1 + (lZig(az*4.)-.5)*.008*smoothstep(.3,.9,yy);
  if (abs(yy)>1.) d = 1.;
  vec3 br = mix(cBreastD, cBreast, smoothstep(.3,.55,p.y));
  col = mix(col, br, cFill(d));
  col *= 1.-.05*lScallop(vec2(az*5., p.y*22.))*(1.-smoothstep(.6,.68,p.y));`,
    TUFT: `if (ex > .5) col = mix(cBodyD, cBody, .5+.5*s); else col = mix(cBreastD, cBreast, smoothstep(.0,.7,s)*.7+smoothstep(.3,.5,p.y)*.3);
  col *= 1.-.06*smoothstep(.5,1.,abs(c));`,
    CREST: `col = mix(cCrestD, cCrest, smoothstep(0.,.5,s)); col = mix(col, cCrestL, smoothstep(.5,1.,s)*.6); col = mix(col, cCrestL, (1.-smoothstep(0.,.25,abs(c)))*.5); gSpec = .15; gRim = .3+uL.x;`,
    TAIL: `col = mix(cCrestD, cCrest, smoothstep(0.,.35,s)); col = mix(col, cCrestL, smoothstep(.6,1.,s)*.5);
  float st = abs(abs(c)-.38); col = mix(col, cCrestD, (1.-smoothstep(.02,.07,st))*.7*smoothstep(.1,.3,s));
  col = mix(col, cCrestD, smoothstep(.75,1.,abs(c))*.5);
  float sx = (fract(s*.8-uL.w*.25)-.5)*8.; float sh = exp(-sx*sx); gAdd += cCrestL*sh*(.12+uL.x*.6); gLift = .4; gRim = .2;`,
    FLIGHT: `col = mix(cBodyD, cBody, smoothstep(.2,.65,s)); col = mix(col, cBodyL, smoothstep(.6,1.,s)*.7);
  col = mix(col, cBodyD, (1.-smoothstep(0.,.08,abs(c)))*.35*(1.-s) + smoothstep(.6,1.,abs(c))*.35);
  gLift = .45; gAdd += cBodyL*smoothstep(.6,1.,s)*uL.x*.35;`,
    COVERT: `col = mix(cBody, cBodyL, smoothstep(.4,1.,s)*.35); col = mix(col, cBodyD, smoothstep(.6,1.,abs(c))*.3*s); gLift = .45;`,
    ARM: `col = mix(cBody, cBodyL, .2); gLift = .45;`,
  },
  moves: { poses: { guard: { lift: -0.3 }, strike: { sweep: -0.5 }, exhale: { sweep: 0.45 } } },
  rig: {
    rate: 3.6, amp: 0.38, wing: { lift: -0.12, sweep: 0.05, up: 0.5 }, tail: { wave: 0.035, speed: 1.8, lift: 0.3, lag: 0.08, comp: 0.5, beat: 0.4 },
    noProbe: (n) => n.startsWith('tl'),
    fall: { pitch: 1.3, sweep: 0.4, lift: -0.35, hp: -1.0, hyaw: 0.7, leg: 0.3 },
    after(ctx, R, st) { drape(ctx, R.tail, TAILP[TAILP.length - 1], 0.08, st.down * 0.8); },
  },
  fx(ctx, R, pal) {
    const anchors = [[0.5, 0.8, -0.2], [-0.5, 0.8, -0.2], [0.35, 0.5, -0.2], [-0.35, 0.5, -0.2], [0.5, 0.3, -0.45], [0, 0.8, 0.05], [0, 0.4, 0.1]];
    const m = motes(0, anchors, { n: 30, size: 0.035, spread: 0.3, drift: [0, -0.3, -0.1], c0: ctx.shiny ? [0.6, 2.0, 1.8] : [0.7, 1.5, 2.4], c1: [1.8, 2.2, 2.6] });
    m.mesh.position.copy(ctx.B.hips.userData.bind).negate(); ctx.B.hips.add(m.mesh);
    return { update(dt, c, st) { m.set(c.t, (0.4 + st.flare * 0.7) * st.alive); }, flash(c, v) { m.flash(v); }, dispose() { m.dispose(); } };
  },
});
