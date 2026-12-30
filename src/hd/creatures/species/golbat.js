import { bird, field, PART, ss, mix, add, sub, mul, mad, mixv, norm, len, cross, dot, bez, spline, chainW, glf, tr, bump, env, polyFn, eyeGLSL } from '../families/birds.js';

// Golbat: Zubat grown into a towering maw. Built on the bird family's rig and baked by
// `node tools/bake/birds.mjs golbat`.

const { sin, cos, PI, abs, max, min, pow, sqrt } = Math;
const C = [0, 0.52, 0];
// Mouth cavity: a vertical capsule with an elliptical section, shared by sculpt and shader.
const MY0 = 0.355, MY1 = 0.55, MZ = 0.2, MRX = 0.165, MRZ = 0.2;
const EAR0 = [0.105, 0.875, 0.0], EAR1 = [0.16, 0.995, -0.02];
const SH = [0.16, 0.52, -0.05], EL = [0.33, 0.56, -0.09], WR = [0.42, 0.92, -0.13];
const TIP = [1.04, 1.14, -0.27], F1 = [0.95, 0.66, -0.25], F2 = [0.68, 0.33, -0.18], LOW = [0.15, 0.36, -0.06];
const HIP = [0.16, 0.28, 0.0], ANK = [0.31, 0.25, 0.04];
const EYE = [0.088, 0.8];

function skin(p) {
  // The lower half of the body works as the jaw.
  const below = ss(0.6, 0.36, p[1]);
  const front = ss(-0.14, 0.06, p[2]);
  const wj = below * front;
  return [['hips', 1 - wj + 1e-4], ['jaw', wj]];
}

const arm = (t) => (t < 0.4 ? bez(SH, [0.26, 0.5, -0.07], EL, t / 0.4) : bez(EL, [0.4, 0.62, -0.11], WR, (t - 0.4) / 0.6));
const outer = (t) => bez(WR, [0.68, 1.15, -0.19], TIP, t);
const fin1 = (t) => bez(WR, [0.72, 0.86, -0.2], F1, t);
const fin2 = (t) => bez(WR, [0.58, 0.67, -0.16], F2, t);

function flapG(P, ph, amp = 1, base = 0.1) {
  const a = ph * 2 * PI, w = a + 0.35 * sin(a);
  P.lift = base + sin(w) * 0.5 * amp; P.drag = -cos(w) * 0.5 * amp; P.sweep = 0.12 + (cos(w) * 0.28 - sin(w) * 0.12) * amp; P.twist = cos(w) * 0.18 * amp;
  P.aux = max(0, cos(w)) * amp;
  return sin(w);
}

const eyePts = [[-0.052, -0.014, 1], [0.0, 0.006], [0.052, 0.032, 1], [0.048, 0.002], [0.024, -0.02], [-0.015, -0.023]].map(([x, y, s]) => [EYE[0] + x, EYE[1] + y, s]);

export default bird({
  id: 'golbat', size: 1.3, height: 1.1, hover: 0.25, radius: 0.62, center: 0.6, tris: 6000, res: 0.0055, mouthAt: [0, 0.48, 0.24], mouthBone: 'hips', aoReach: 0.12,
  aoTint: 'vec3(.55,.5,.75)', shade: { rim: 0.45, trans: 0.25 }, fluff: [0, 0.01],
  pal: { blue: 0x4a80d8, blueD: 0x3656b0, blueL: 0x78b0f0, mem: 0xa070d0, memD: 0x6c48a8, memL: 0xc8a0ec, mouth: 0x1e0c28, tongue: 0x6e2c5a, mask: 0x1a1838 },
  shinyPal: { blue: 0x6aa84a, blueD: 0x467a3a, blueL: 0x9cd070, mem: 0xe0a0a0, memD: 0xb06a78, memL: 0xf6c8c0, mouth: 0x2a1618, tongue: 0xa85a58, mask: 0x1e2a18 },
  build(S) {
    S.bone('hips', 'root', C);
    S.ball([0, 0.34, 0.0], [0.24, 0.23, 0.22]);
    S.ball([0, 0.52, -0.01], [0.228, 0.26, 0.215], { k: 0.12 });
    S.ball([0, 0.73, 0.0], [0.21, 0.18, 0.205], { k: 0.12 });
    S.ball([0, 0.81, 0.03], [0.18, 0.105, 0.165], { k: 0.08 });
    S.both(() => S.limb([0.13, 0.29, 0], [0.225, 0.275, 0.01], 0.06, 0.032, { k: 0.05 }));
    S.carve(() => {
      S.limb([0, MY0, MZ], [0, MY1, MZ], MRX, MRX, { flat: MRZ / MRX, up: [0, 0, 1] });
    }, 0.022);
    S.bone('jaw', 'hips', [0, 0.56, -0.12]);
    S.both(() => {
      S.bone('ear0L', 'hips', EAR0); S.bone('ear1L', 'ear0L', mixv(EAR0, EAR1, 0.5));
      S.bone('lg0L', 'hips', HIP); S.bone('lg1L', 'lg0L', ANK);
      S.bone('waL', 'hips', SH); S.bone('wbL', 'waL', WR); S.bone('wcL', 'wbL', WR); S.bone('wdL', 'wcL', WR);
    });
  },
  skin,
  plumage(G) {
    // fangs sit just inside the rim of the cavity
    const hullF = field(G.S, (p) => p.op === 0);
    const rim = (x, up) => {
      const dy = sqrt(MRX * MRX - x * x) * (up ? 1 : -1), y = (up ? MY1 : MY0) + dy;
      return hullF.out([x, y, 0], [0, 0, 1]);
    };
    G.both(() => {
      const u = rim(0.1, true), d = rim(0.092, false);
      const fang = (r, dir, L, R, w) => G.tube((t) => add(mad(r, dir, L * t), [0, 0, 0.006 * sin(t * PI * 0.8)]), (t) => R * pow(1 - t, 0.8) * mix(0.5, 1, ss(0, 0.15, t)) + 0.001, { part: PART.CLAW, ns: 7, nr: 10, w, up: [0, 0, 1] });
      fang(add(u, [0.0, 0.035, -0.06]), norm([-0.1, -1, 0.1]), 0.13, 0.032, 'hips');
      fang(add(d, [0.0, -0.018, -0.055]), norm([-0.12, 1, 0.12]), 0.1, 0.03, skin(d));
    });
    G.blob([0, 0.225, 0.07], [0.085, 0.024, 0.07], { part: PART.TONGUE, w: skin([0, 0.22, 0.08]), ns: 10, nr: 14, ax: [[1, 0, 0], [0, 0.95, 0.31], [0, -0.31, 0.95]] });

    G.both(() => {
      // ear: a small cupped triangle
      const ax = norm(sub(EAR1, EAR0)), L = len(sub(EAR1, EAR0)), fwd = norm([0.35, 0.1, 1]);
      const side = norm(cross(ax, fwd)), nrm = cross(side, ax);
      const wid = (t) => 0.062 * pow(1 - t, 0.8) * (0.85 + 0.3 * sin(PI * t)) + 0.001;
      const mid = (t, c) => {
        const w = wid(t), depth = 0.03 * (1 - t);
        return mad(mad(mad(add(EAR0, [0, -0.03, 0]), ax, (L + 0.03) * t), side, c * w), nrm, depth * (c * c - 0.6) - 0.01 * t * t);
      };
      const ew = (t) => chainW(['hips', 'ear0L', 'ear1L'], t, 0.0, 0.8);
      for (const f of [1, -1]) G.surf(10, 9, (t, v) => {
        const c = v * 2 - 1, e = 0.02;
        let n = norm(cross(sub(mid(t, c + e), mid(t, c - e)), sub(mid(min(1, t + e), c), mid(max(0, t - e), c))));
        if (dot(n, nrm) < 0) n = mul(n, -1);
        const th = f > 0 ? 0 : 0.03 * sqrt(max(0, 1 - c * c)) * (1 - t * 0.7) * (t > 0.99 ? 0 : 1);
        return { p: mad(mid(t, c), n, -th), n: norm(mad(mul(n, f), side, f < 0 ? c * 0.6 : 0)), part: PART.EAR, s: t, c, face: f, w: ew(t), ao: f > 0 ? mix(0.6, 1, ss(0, 0.5, t)) : 1 };
      });

      // leg and paddle foot
      G.tube((t) => bez(add(HIP, [-0.02, 0, 0]), [0.25, 0.28, 0.02], ANK, t), (t) => mix(0.036, 0.028, t), { part: PART.RIB, ns: 6, nr: 10, up: [0, 0, 1], ex: 1, mod: (v, t) => { v.w = chainW(['hips', 'lg0L', 'lg1L'], t, 0.0, 1.0); } });
      const foot = spline([add(ANK, [-0.03, -0.16, 0.06]), add(ANK, [-0.005, -0.08, 0.03]), add(ANK, [0.012, 0.0, 0.0]), add(ANK, [0.04, 0.075, -0.02]), add(ANK, [0.09, 0.125, -0.035])]);
      G.tube(foot, (t) => {
        const cap = sqrt(max(0.02, 1 - pow(abs(t * 2 - 1), 6)));
        const r = (0.034 + 0.006 * sin(PI * t) + 0.008 * ss(0.5, 0.85, t)) * cap;
        return [r * 0.8, r * 1.3];
      }, { part: PART.RIB, ns: 20, nr: 10, up: [0, 0, 1], ex: 1, w: 'lg1L', map: (t) => 0.5 - 0.5 * cos(PI * t) });

      // wing spars
      G.tube(arm, (t) => mix(0.034, 0.022, t), { part: PART.RIB, ns: 14, nr: 8, up: [0, 0, 1], mod: (v, t) => { v.w = chainW(['hips', 'waL'], t, 0, 0.25); } });
      G.tube(outer, (t) => mix(0.022, 0.004, pow(t, 1.2)), { part: PART.RIB, ns: 16, nr: 8, up: [0, 0, 1], w: 'wbL' });
      G.tube(fin1, (t) => mix(0.015, 0.004, t), { part: PART.RIB, ns: 12, nr: 6, up: [0, 0, 1], w: 'wcL' });
      G.tube(fin2, (t) => mix(0.015, 0.004, t), { part: PART.RIB, ns: 12, nr: 6, up: [0, 0, 1], w: 'wdL' });
      G.blob(WR, [0.027, 0.027, 0.025], { part: PART.RIB, w: [['waL', 0.5], ['wbL', 0.5]], ns: 6, nr: 8 });
      G.tube((t) => bez(WR, add(WR, [-0.01, 0.03, 0]), add(WR, [-0.005, 0.05, 0.005]), t), (t) => 0.018 * (1 - t) + 0.002, { part: PART.RIB, ns: 4, nr: 6, up: [0, 0, 1], w: 'wbL' });

      // membranes
      const panel = (A, Bf, edge, wfn, nu, nv, ex) => {
        const P = (u, v) => {
          const a = A(v), b = Bf(v), lin = mixv(a, b, u), tr_ = edge(u), linE = mixv(A(1), Bf(1), u);
          const p = mad(lin, sub(tr_, linE), v * v);
          p[2] -= 0.05 * sin(PI * u) * sin(PI * min(1, v * 0.85));
          return p;
        };
        for (const f of [1, -1]) G.surf(nv + 1, nu + 1, (v, u) => {
          const e = 0.02, vv = max(v, 0.01);
          let n = norm(cross(sub(P(min(1, u + e), vv), P(max(0, u - e), vv)), sub(P(u, min(1, vv + e)), P(u, max(0, vv - e)))));
          if (n[2] < 0) n = mul(n, -1);
          return { p: mad(P(u, v), n, 0.003 * f), n: mul(n, f), part: PART.MEMBRANE, s: v, c: u * 2 - 1, face: f, ex, w: wfn(u, v), ao: mix(0.7, 1, ss(0, 0.5, v)) };
        });
      };
      const blendW = (a, b) => (u) => { const k = ss(0.1, 0.9, u); return [[a, 1 - k + 1e-3], [b, k]]; };
      panel(outer, fin1, (u) => bez(TIP, [0.88, 0.9, -0.25], F1, u), blendW('wbL', 'wcL'), 10, 12, 0);
      panel(fin1, fin2, (u) => bez(F1, [0.74, 0.6, -0.21], F2, u), blendW('wcL', 'wdL'), 10, 12, 0.5);
      const inner = spline([WR, arm(0.7), arm(0.45), arm(0.25), add(SH, [0.02, -0.03, 0]), LOW]);
      panel(fin2, inner, (u) => bez(F2, [0.44, 0.5, -0.12], LOW, u), (u, v) => {
        const wc = 1 - ss(0.0, 0.8, u), body = ss(0.6, 1, u) * ss(0.6, 1, v) * 0.8;
        return [['wdL', wc + 1e-3], ['waL', (1 - wc) * (1 - body)], ['hips', (1 - wc) * body]];
      }, 12, 14, 1);
    });
  },
  head: polyFn('sdWhite', eyePts, 4),
  parts: {
    BODY: `vec3 m = vec3(p.x, p.y - clamp(p.y, ${glf(MY0)}, ${glf(MY1)}), p.z - ${glf(MZ)});
  vec3 mr = m/vec3(${glf(MRX)}, ${glf(MRX)}, ${glf(MRZ)});
  float inside = fill((length(mr)-1.06)*.13);
  col = mix(cBlueD, cBlue, smoothstep(.12, .55, p.y)); col = mix(col, cBlueL, smoothstep(.62,.92,p.y)*.4);
  float lipm = fill((length(mr)-1.18)*.13);
  col = mix(col, cBlueL, lipm*.35);
  vec3 mc = mix(cMouth, cMouth*2.6 + vec3(.04,0.,.02), smoothstep(-.9, .0, mr.z));
  col = mix(col, mc, inside); gDark = inside; gEmit = inside*.6; ao = mix(ao, 1., inside);
  if (p.z > 0. && p.y > .68) {
    vec2 fc = vec2(atan(abs(p.x), p.z)*.19, p.y);
    ${eyeGLSL({ at: [EYE[0] - 0.01, EYE[1]], size: 0.034, pupil: [0.012, -0.004], pr: [0.009, 0.017], lidDrop: 0.35, lidTilt: 0.4, line: 0.13, lineCol: 'cMask', mark: 'cMask', shut: 1 })}
    gEmit *= .8;
  }`,
    CLAW: `col = mix(vec3(.7,.68,.8), vec3(.95,.94,.95), smoothstep(0.,.6,s)); gSpec = .8; gEmit = .5;`,
    TONGUE: `col = mix(cTongue*.5, cTongue, smoothstep(-.5,1.,c)); gEmit = .4;`,
    RIB: `col = mix(cBlueD, cBlue, .75); if (ex > .5) col = mix(cBlueD, cBlue, .55); col = mix(col, cBlueL, smoothstep(.3,1.,c)*.25);`,
    EAR: `col = mix(cBlueD, cBlue, .6+.4*s);
  if (face > 0.) { float d = max(abs(c)-.6, max(.2-s, s-.8)); col = mix(col, mix(cMemD, cMem, smoothstep(.2,.8,s)), fill(d*.06)); }`,
    MEMBRANE: `float a = abs(c);
  col = mix(cMemD, cMem, smoothstep(.0, .6, s)); col = mix(col, cMemL, smoothstep(.4,1.,s)*(1.-a)*.5);
  col = mix(col, cMemD, smoothstep(.6,1.,a)*.6);
  float vein = 1.-smoothstep(0.,.05,abs(fract(c*1.5+.5)-.5));
  col *= 1.-.06*vein*smoothstep(.3,.8,s);
  gLift = .35;`,
  },
  tune: { rate: 2.3, gaze: 0.6, snap: 7, idles: ['listen', 'swoop', 'screech', 'chomp'], floor: 0.005, glow: [0.8, 0.5, 1], fluff: 0 },
  base(P, S) {
    const t = S.t, f = flapG(P, S.flapPh);
    P.y = -f * 0.035 + sin(t * 1.4) * 0.04 + sin(t * 2.6) * 0.01;
    P.x = sin(t * 1.1) * 0.04; P.z = sin(t * 0.8) * 0.02;
    P.roll = -cos(t * 1.1) * 0.08; P.pitch = 0.04 + f * 0.04 + S.look.p * 0.5; P.yaw = S.look.y * 0.6;
    P.jaw = 0.4 + 0.12 * sin(t * 2.0); P.crest = sin(t * 4) * 0.2; P.fpitch = 0.2; P.anger = 0.15;
    P.crestS = 0.8 * bump(0, 0.4, S.flick) + 0.6 * bump(0.4, 0.8, S.flick);
  },
  battle(Q, S) {
    const t = S.t, f = flapG(Q, S.flapPh * 1.3, 1.1);
    Q.y = -f * 0.04 + sin(t * 2.2) * 0.04; Q.x = sin(t * 1.8) * 0.07; Q.roll = -cos(t * 1.8) * 0.14;
    Q.pitch = 0.14 + f * 0.05; Q.jaw = 0.6 + 0.15 * sin(t * 7); Q.crest = 0.6; Q.fpitch = 0.5; Q.fx = 0.08; Q.anger = 0.6;
    const b = bump(0.1, 0.9, S.burst); Q.jaw += 0.6 * b * (0.8 + 0.2 * sin(t * 50)); Q.z += 0.1 * b; Q.pitch += 0.15 * b;
  },
  move(Q, S) {
    const f = flapG(Q, S.flapPh * 1.1, 1.15);
    Q.pitch = 0.5 + f * 0.05; Q.fpitch = 0.9; Q.crest = -0.6; Q.roll = 0.12 * sin(S.t * 2.2); Q.x *= 0.5; Q.twist += 0.25;
  },
  idles: {
    listen: { dur: 2.0, fn(P, k, t) {
      const g = env(k, 0.15, 0.2), y = tr(k, [[0, 0], [0.2, 0.6], [0.4, 0.6], [0.6, -0.6], [0.8, -0.6], [1, 0]]);
      P.yaw += y; P.roll += y * 0.3; P.crestS += g * (0.6 + 0.4 * sin(t * 20)); P.crest += 0.8 * g; P.jaw -= 0.3 * g; P.wide += 0.5 * g;
    } },
    swoop: { dur: 1.8, fn(P, k) {
      const a = k * 2 * PI, g = env(k, 0.2, 0.2);
      P.x += 0.25 * sin(a) * g; P.y += 0.12 * sin(2 * a) * g; P.z += 0.1 * cos(a) * g; P.roll -= 0.4 * cos(a) * g; P.yaw += 0.5 * cos(a) * g; P.jaw += 0.4 * g; P.fpitch += 0.5 * g;
    } },
    screech: { dur: 1.2, fn(P, k, t) {
      const g = env(k, 0.2, 0.3);
      P.jaw += g * (0.7 + 0.15 * sin(t * 50)); P.pitch -= 0.22 * g; P.x += sin(t * 60) * 0.006 * g; P.crest -= 0.6 * g; P.squash -= 0.05 * g; P.fx += 0.1 * g; P.anger += 0.8 * g;
    } },
    chomp: { dur: 1.4, fn(P, k) {
      const c = bump(0.15, 0.35, k) + bump(0.4, 0.6, k) + bump(0.65, 0.85, k);
      P.jaw -= 1.2 * c; P.squash += 0.06 * c; P.pitch += 0.08 * c; P.anger += 0.5 * env(k);
    } },
  },
  actions: {
    intro: { dur: 1.3, in: 0, fn(P, k, t) {
      const d = tr(k, [[0, 1], [0.35, 0, 'o']]), cry = env(ss(0.3, 0.92, k), 0.15, 0.3);
      flapG(P, t * 3.6, 1.1 - 0.6 * cry, 0.1 + 0.3 * cry);
      P.y = 0.6 * d + 0.05 * cry; P.z = -0.4 * d; P.x = 0.2 * sin(k * 9) * d; P.roll = 0.4 * cos(k * 9) * d; P.pitch = 0.45 * d - 0.2 * cry;
      P.jaw = -0.4 * d + 0.4 * (1 - d) + cry * (0.8 + 0.12 * sin(t * 50)); P.x += sin(t * 60) * 0.006 * cry; P.crest = 0.8 * cry; P.crestS = cry; P.fx = 0.15 * cry; P.fpitch = 0.8 * d + 0.2;
      P.anger = 0.9 * cry; P.squash = -0.06 * cry;
    } },
    attack: { dur: 0.75, skip: 0.25, fn(P, k, t, o) {
      // lunge and chomp twice
      const wind = tr(k, [[0, 0], [0.3, 1, 'o'], [0.45, 0]]), go = tr(k, [[0.3, 0], [0.46, 1, 'o'], [0.65, 1], [1, 0]]);
      flapG(P, t * 5, 1 - 0.6 * go);
      P.z = (-0.15 * wind + 0.4 * go) * (o.windup === false ? 0.5 : 1); P.y = 0.1 * wind - 0.06 * go; P.x = 0.04 * sin(k * 14) * go;
      P.pitch = -0.3 * wind + 0.35 * go; P.roll = 0.15 * sin(k * 14) * go;
      P.jaw = tr(k, [[0, 0.4], [0.3, 1.1], [0.44, 1.3], [0.5, -1, 'i'], [0.54, -1], [0.59, 1.1], [0.64, -1, 'i'], [0.68, -1], [0.82, 0.4]]);
      P.sweep -= 0.5 * go; P.aux2 = 0.6 * go; P.fpitch = 0.2 + 0.9 * go; P.crest = -0.8 * go + 0.5 * wind; P.anger = 1;
      P.squash = -0.08 * bump(0.3, 0.5, k) + 0.1 * bump(0.48, 0.6, k) + 0.08 * bump(0.62, 0.74, k);
    } },
    shoot: { dur: 1.0, skip: 0.26, fn(P, k, t) {
      // screech with a gust from both wings
      const inh = tr(k, [[0, 0], [0.28, 1, 'o'], [0.38, 0]]), out = tr(k, [[0.28, 0], [0.4, 1, 'o'], [0.78, 1], [1, 0]]), sh = sin(t * 70) * out;
      flapG(P, t * 4.5, 0.6, 0.15 + 0.35 * inh);
      P.sweep += 0.4 * out - 0.3 * inh; P.z = -0.1 * inh + 0.08 * out; P.y = 0.06 * inh; P.x = sh * 0.008;
      P.pitch = -0.35 * inh + 0.12 * out; P.jaw = 0.4 - 0.8 * inh + out * (0.9 + 0.1 * sh);
      P.squash = -0.06 * inh + 0.03 * out + 0.015 * sh; P.crest = 0.8 * inh - 0.8 * out; P.crestS = out; P.fx = 0.15 * out; P.fpitch = 0.2 + 0.4 * out; P.glow = 0.08 * out; P.anger = 1;
    } },
    charge: { dur: 1.1, fn(P, k, t) {
      const g = tr(k, [[0, 0], [0.7, 1], [0.8, 1], [1, 0]]), burst = bump(0.72, 1, k), sh = sin(t * 70) * g;
      flapG(P, t * 6, 0.4, 0.1 + 0.4 * burst);
      P.sweep = 0.7 * g * (1 - burst); P.aux2 = 0.8 * g * (1 - burst); P.lift -= 0.2 * g;
      P.y = -0.06 * g + 0.1 * burst; P.x = sh * 0.008; P.squash = 0.08 * g - 0.08 * burst; P.pitch = 0.25 * g - 0.45 * burst;
      P.jaw = -0.5 * g + 0.3 + 1.2 * burst; P.crest = -0.6 * g + burst; P.fpitch = -0.3 * g; P.fx = 0.15 * burst; P.anger = 1;
      P.glow = 0.14 * g * (0.7 + 0.3 * sin(t * 25)) + 0.2 * burst;
    } },
    hit: { dur: 0.6, in: 0.04, fn(P, k, t, o) {
      const pw = 0.45 + 0.55 * (o.power ?? 0.6), r = tr(k, [[0, 0], [0.12, 1, 'o'], [0.35, 0.8], [1, 0]]) * pw;
      P.z -= 0.2 * r; P.y += 0.05 * r; P.pitch -= 0.5 * r; P.roll += 0.35 * r * sin(k * 10); P.squash = 0.12 * bump(0, 0.3, k) * pw;
      P.lift += 0.5 * r; P.sweep += 0.5 * r; P.asym = 0.3 * r; P.jaw = 0.9 * r + 0.3; P.crest = -1 * r; P.fpitch -= 0.8 * r; P.fx = 0.2 * r;
      P.pain = ss(0, 0.06, k) * (1 - ss(0.6, 0.8, k));
    } },
    faint: { dur: 1.3, hold: true, in: 0.06, fn(P, k, t) {
      const stag = tr(k, [[0, 0], [0.12, 1, 'o'], [0.4, 0.5], [0.6, 0]]), fall = tr(k, [[0.25, 0], [0.72, 1, 'i']]), bnc = bump(0.72, 0.9, k);
      flapG(P, t * 4.5, 1 - ss(0.2, 0.5, k), 0.1);
      P.lift = mix(P.lift, 0.0, fall); P.sweep = mix(P.sweep, -0.3, fall); P.twist *= 1 - fall; P.aux2 = 0.5 * fall;
      P.y = -1.2 * fall + 0.08 * bnc + 0.05 * bump(0, 0.25, k); P.z = -0.1 * stag; P.x = 0.07 * sin(k * 14) * (1 - fall) * stag;
      P.pitch = -0.35 * stag - 1.25 * fall; P.roll = 0.35 * sin(k * 14) * stag * (1 - fall) + 0.12 * fall; P.yaw = 0.3 * fall;
      P.squash = 0.12 * bump(0.7, 0.82, k); P.jaw = 0.8 * stag + 0.1; P.crest = -0.8 * fall; P.crestS = -0.8 * fall; P.fpitch = -0.3 * fall; P.fx = 0.2 * fall; P.down = fall;
      P.pain = 1 - ss(0.3, 0.4, k); P.blink = ss(0.3, 0.45, k); P.anger = 0;
    } },
    happy: { dur: 1.4, fn(P, k, t) {
      const g = env(k, 0.1, 0.15), a = k * 4 * PI;
      flapG(P, t * 4.2, 1, 0.25);
      P.x = 0.15 * sin(a * 0.5) * g; P.y = 0.12 * abs(sin(a * 0.5)) * g + 0.05 * g; P.roll = -0.3 * cos(a * 0.5) * g; P.yaw = 0.35 * cos(a * 0.5) * g;
      P.pitch = -0.12 * g; P.jaw = 0.6 + 0.4 * sin(t * 16); P.crestS = sin(t * 25); P.crest = 0.6; P.fx = 0.1 + 0.1 * sin(t * 15); P.fkick = 0.8 * sin(t * 14);
      P.happy = 1; P.anger = 0;
    } },
    guard: { dur: 0.9, fn(P, k, t) {
      const g = tr(k, [[0, 0], [0.18, 1, 'o'], [1, 1]]);
      flapG(P, t * 5, 0.12, 0.0);
      P.sweep = 1.35 * g; P.aux2 = 1.0 * g; P.lift = -0.05 * g; P.twist = 0.15 * g;
      P.y = -0.05 * g; P.z = -0.06 * g; P.pitch = 0.22 * g; P.squash = 0.06 * g; P.jaw = -0.8; P.crest = -0.8 * g; P.fpitch = -0.4 * g; P.fx = -0.08 * g;
      P.x = sin(t * 50) * 0.004 * bump(0.1, 0.4, k); P.anger = 1;
    } },
    taunt: { dur: 1.2, fn(P, k, t) {
      const g = env(k, 0.12, 0.2), a = k * 6 * PI, c = bump(0.15, 0.45, k) + bump(0.5, 0.85, k);
      flapG(P, t * 4.2, 1, 0.25);
      P.x = 0.12 * sin(a) * g; P.roll = 0.3 * sin(a) * g; P.z = 0.12 * c; P.y = 0.05 * g; P.pitch = 0.22 * c - 0.1 * g;
      P.jaw = 0.2 + c * (0.9 + 0.12 * sin(t * 50)); P.crestS = g; P.crest = g; P.fx = 0.15 * g; P.fpitch = 0.5 * c; P.anger = 0.8;
    } },
  },
  pose(R, P, t) {
    const B = R.B, live = 1 - P.down;
    // The jaw both hinges and slides, so the tall mouth gapes and snaps shut.
    const j = Math.max(-1, Math.min(P.jaw, 1.3)) - 0.4;
    B.jaw.rotation.x = j * (j < 0 ? 0.16 : 0.16);
    B.jaw.position.y -= j * (j < 0 ? 0.11 : 0.06);
    B.jaw.position.z += j < 0 ? -j * 0.01 : 0;
    B.hips.rotation.x += P.hpitch * 0.5; B.hips.rotation.y += P.hyaw * 0.5;
    for (const [s, sx] of [['L', 1], ['R', -1]]) {
      const lift = P.lift + P.asym * sx, fold = P.aux * 0.6 + P.aux2;
      const a = B['wa' + s], b = B['wb' + s], c = B['wc' + s], d = B['wd' + s];
      a.rotation.set(P.twist, -sx * P.sweep, sx * (lift - 0.1));
      b.rotation.set(0, -sx * (P.drag * 0.5 + P.aux2 * 0.5), sx * (P.drag * 0.6 - fold * 0.6));
      c.rotation.set(0, -sx * P.drag * 0.15, sx * (P.drag * 0.2 + fold * 0.22));
      d.rotation.set(0, -sx * P.drag * 0.15, sx * (P.drag * 0.2 + fold * 0.22));
      for (let i = 0; i < 2; i++) B[`ear${i}${s}`].rotation.set(-P.crest * 0.2 * (i + 0.5), 0, -sx * (P.crestS * 0.15 + sin(t * 6 + i + sx) * 0.03 * live));
      const ph = t * 3.4 + (sx > 0 ? 0 : 1.7), kick = P.fkick * sx;
      B['lg0' + s].rotation.set(P.fpitch * 0.5 + sin(ph) * 0.1 * live + P.tpitch * 0.3 + kick * 0.5, -sx * P.fpitch * -0.4, sx * (P.fx * 1.5 + sin(ph * 0.8) * 0.08 * live) + P.tyaw * 0.3);
      B['lg1' + s].rotation.set(P.fpitch * 0.5 + sin(ph - 0.8) * 0.12 * live + kick * 0.3, 0, sx * sin(ph - 1) * 0.06 * live);
    }
  },
});
