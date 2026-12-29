import { bird, PART, ss, mix, sat, add, sub, mul, mad, mixv, norm, len, cross, dot, bez, spline, chainW, gl3, glf, tr, bump, env } from '../families/birds.js';

const { sin, cos, PI, abs, max, min, pow, sqrt } = Math;
const C = [0, 0.6, 0];
const MOUTH = [0, 0.67, 0.15];
const MR = [0.13, 0.104, 0.14];
// wing layout in the frontal plane
const SH = [0.12, 0.6, -0.06], WR = [0.36, 0.95, -0.12], TIP = [0.84, 0.7, -0.2], FIN = [0.58, 0.52, -0.16], LOW = [0.1, 0.5, -0.06];
const LEG = [[0.06, 0.48, -0.01], [0.09, 0.36, -0.01], [0.12, 0.24, -0.02], [0.15, 0.12, -0.03], [0.18, 0.0, -0.04]];
const EAR0 = [0.07, 0.76, 0.0], EAR1 = [0.27, 1.02, -0.02];

function skin(p) {
  // lower jaw: everything in front below the mouth midline
  const below = ss(0.05, -0.06, p[1] - MOUTH[1]);
  const front = ss(-0.1, 0.1, p[2]);
  const wj = below * front * ss(0.43, 0.6, p[1]);
  const wl = ss(0.48, 0.41, p[1]) * ss(0.02, 0.06, abs(p[0])) * (1 - ss(0.03, 0.08, abs(p[2] + 0.01)));
  const k = 1 - wl;
  return [['hips', (1 - wj) * k + 1e-4], ['jaw', wj * k], [p[0] > 0 ? 'lg0L' : 'lg0R', wl]];
}

const arm = (t) => bez(SH, [0.2, 0.84, -0.09], WR, t);
const outer = (t) => bez(WR, [0.7, 1.1, -0.16], TIP, t);
const finger = (t) => bez(WR, [0.52, 0.78, -0.15], FIN, t);

function flapZ(P, ph, amp = 1, base = 0.15) {
  const a = ph * 2 * PI, w = a + 0.3 * sin(a);
  P.lift = base + sin(w) * 0.55 * amp; P.drag = -cos(w) * 0.5 * amp; P.sweep = 0.15 + (cos(w) * 0.3 - sin(w) * 0.1) * amp; P.twist = cos(w) * 0.2 * amp;
  P.aux = max(0, cos(w)) * amp; // fold on the upstroke
  return sin(w);
}

export default bird({
  id: 'zubat', size: 1.05, height: 1.0, hover: 0.43, radius: 0.55, center: 0.6, tris: 5000, res: 0.005, mouthAt: [0, 0.65, 0.2], mouthBone: 'hips', aoReach: 0.1,
  aoTint: 'vec3(.55,.5,.75)', shade: { rim: 0.45, trans: 0.25 },
  pal: { blue: 0x4f86e0, blueD: 0x3a5cb8, blueL: 0x7cb4f4, mem: 0xa070d0, memD: 0x6c48a8, memL: 0xc8a0ec, mouth: 0x2a1030, tongue: 0xa84870 },
  shinyPal: { blue: 0x6aa84a, blueD: 0x467a3a, blueL: 0x9cd070, mem: 0xe6d6a8, memD: 0xb8a47c, memL: 0xfaf0d0, mouth: 0x2a2018, tongue: 0xa85a58 },
  build(S) {
    S.bone('hips', 'root', C);
    S.ball([0, 0.565, 0], [0.15, 0.14, 0.142]);
    S.ball([0, 0.675, 0.0], [0.168, 0.145, 0.155], { k: 0.1 });
    S.both(() => S.limb([0.055, 0.5, -0.01], [0.08, 0.41, -0.01], 0.05, 0.024, { k: 0.045 }));
    S.carve(() => S.ball(MOUTH, MR, { rot: [-0.25, 0, 0] }), 0.018);
    S.bone('jaw', 'hips', [0, 0.66, -0.06]);
    S.both(() => {
      S.bone('ear0L', 'hips', EAR0); S.bone('ear1L', 'ear0L', mixv(EAR0, EAR1, 0.5));
      for (let i = 0; i < 4; i++) S.bone(`lg${i}L`, i ? `lg${i - 1}L` : 'hips', LEG[i]);
      S.bone('waL', 'hips', SH); S.bone('wbL', 'waL', WR); S.bone('wcL', 'wbL', WR);
    });
  },
  skin,
  plumage(G) {
    // fangs
    const lip = (x, up) => {
      // find the rim of the mouth cavity at x
      let best = null;
      for (let i = 0; i <= 60; i++) {
        const y = MOUTH[1] + (up ? 1 : -1) * i * 0.0025;
        const p = G.f.out([x, y, -0.05], [0, 0, 1]);
        if (!best || p[2] > best[2]) best = p;
        if (best && p[2] < best[2] - 0.004 && i > 10) break;
      }
      return best;
    };
    G.both(() => {
      const u = lip(0.066, true), d = lip(0.072, false);
      const fang = (r, dir, L, w) => G.tube((t) => add(mad(r, dir, L * t), [0, 0, 0.008 * sin(t * PI * 0.8)]), (t) => 0.02 * pow(1 - t, 0.8) + 0.001, { part: PART.CLAW, ns: 6, nr: 8, w, up: [0, 0, 1] });
      fang(add(u, [0, 0.016, -0.024]), norm([-0.2, -1, 0.1]), 0.075, skin(u));
      fang(add(d, [0, -0.016, -0.024]), norm([-0.25, 1, 0.15]), 0.062, skin(d));
    });
    G.blob([0, 0.585, 0.07], [0.065, 0.02, 0.05], { part: PART.TONGUE, w: skin([0, 0.58, 0.08]), ns: 8, nr: 12, ax: [[1, 0, 0], [0, 0.95, 0.31], [0, -0.31, 0.95]] });

    G.both(() => {
      // ear: a cupped leaf
      const ax = norm(sub(EAR1, EAR0)), L = len(sub(EAR1, EAR0)), fwd = norm([0.3, 0.15, 1]);
      const side = norm(cross(ax, fwd)), nrm = cross(side, ax);
      const wid = (t) => 0.11 * pow(sin(PI * pow(sat(t * 0.9 + 0.1), 0.85)), 0.8) * (t > 0.5 ? 1 - 0.3 * (t - 0.5) : 1) + 0.001;
      const mid = (t, c) => {
        const w = wid(t), depth = 0.05 * sin(PI * sat(t * 0.9 + 0.1));
        return mad(mad(mad(add(EAR0, [0, -0.03, 0]), ax, (L + 0.03) * t), side, c * w), nrm, depth * (c * c - 0.6) - 0.03 * t * t);
      };
      const ew = (t) => chainW(['hips', 'ear0L', 'ear1L'], t, 0.0, 0.75);
      for (const f of [1, -1]) G.surf(13, 11, (t, v) => {
        const c = v * 2 - 1, e = 0.02;
        let n = norm(cross(sub(mid(t, c + e), mid(t, c - e)), sub(mid(min(1, t + e), c), mid(max(0, t - e), c))));
        if (dot(n, nrm) < 0) n = mul(n, -1);
        const th = f > 0 ? 0 : 0.03 * sqrt(max(0, 1 - c * c)) * (1 - t * 0.7) * (t > 0.99 ? 0 : 1);
        return { p: mad(mid(t, c), n, -th), n: norm(mad(mul(n, f), side, f < 0 ? c * 0.6 : 0)), part: PART.EAR, s: t, c, face: f, w: ew(t), ao: f > 0 ? mix(0.6, 1, ss(0, 0.5, t)) : 1 };
      });

      // legs
      const lp = spline([add(LEG[0], [0, 0.03, 0]), ...LEG.slice(1)]);
      G.tube(lp, (t) => mix(0.028, 0.008, pow(t, 0.7)) * (t > 0.97 ? sqrt(max(0.05, 1 - ((t - 0.97) / 0.03) ** 2)) : 1), { part: PART.RIB, ns: 16, nr: 8, up: [0, 0, 1], ex: 1, mod: (v, t) => { v.w = t < 0.2 ? chainW(['hips', 'lg0L'], t, 0.02, 0.16) : chainW(['lg0L', 'lg1L', 'lg2L', 'lg3L'], t, 0.2, 0.9); } });

      // wing spars
      const wIn = (t) => chainW(['hips', 'waL'], t, 0, 0.3);
      G.tube((t) => arm(t), (t) => mix(0.026, 0.018, t), { part: PART.RIB, ns: 10, nr: 8, up: [0, 0, 1], mod: (v, t) => { v.w = wIn(t); } });
      G.tube((t) => outer(t), (t) => mix(0.018, 0.004, pow(t, 1.2)), { part: PART.RIB, ns: 14, nr: 8, up: [0, 0, 1], w: 'wbL' });
      G.tube((t) => finger(t), (t) => mix(0.014, 0.004, t), { part: PART.RIB, ns: 10, nr: 6, up: [0, 0, 1], w: 'wcL' });
      G.blob(WR, [0.024, 0.024, 0.022], { part: PART.RIB, w: [['waL', 0.5], ['wbL', 0.5]], ns: 6, nr: 8 });
      G.tube((t) => bez(WR, add(WR, [0.0, 0.035, 0]), add(WR, [0.015, 0.05, 0.005]), t), (t) => 0.016 * (1 - t) + 0.002, { part: PART.RIB, ns: 4, nr: 6, up: [0, 0, 1], w: 'wbL' });

      // membranes
      const panel = (A, Bf, edge, wfn, nu, nv, ex) => {
        const P = (u, v) => {
          // u: 0 at edge A .. 1 at edge B; v: 0 at wrist .. 1 at trailing edge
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
      // outer panel between outer spar and finger
      panel(outer, finger, (u) => bez(TIP, [0.67, 0.74, -0.18], FIN, u), (u) => [['wbL', 1 - ss(0.1, 0.9, u) + 1e-3], ['wcL', ss(0.1, 0.9, u)]], 10, 10, 0);
      // inner panel between finger and arm/body
      const inner = (v) => (v < 0.75 ? arm(1 - v / 0.75) : mixv(SH, LOW, (v - 0.75) / 0.25));
      panel(finger, inner, (u) => bez(FIN, [0.33, 0.68, -0.11], LOW, u), (u, v) => {
        const wc = 1 - ss(0.0, 0.85, u), body = ss(0.6, 1, u) * ss(0.55, 1, v) * 0.8;
        return [['wcL', wc + 1e-3], ['waL', (1 - wc) * (1 - body)], ['hips', (1 - wc) * body]];
      }, 12, 12, 1);
    });
  },
  parts: {
    BODY: `vec3 m = p - ${gl3(MOUTH)}; m.yz = mat2(.9689,.2474,-.2474,.9689)*m.yz;
  vec3 mr = m/vec3(${glf(MR[0])}, ${glf(MR[1])}, ${glf(MR[2])});
  float inside = fill((length(mr)-1.07)*.1);
  col = mix(cBlueD, cBlue, smoothstep(.42, .7, p.y)); col = mix(col, cBlueL, smoothstep(.68,.82,p.y)*.4);
  float lipm = fill((length(mr)-1.2)*.1);
  col = mix(col, cBlueL, lipm*.35);
  vec3 mc = mix(cMouth, cMouth*2.2 + vec3(.03,0.,.01), smoothstep(-.9, -.2, mr.z));
  col = mix(col, mc, inside); gDark = inside; gEmit = inside*.6; ao = mix(ao, 1., inside);`,
    CLAW: `col = mix(vec3(.7,.68,.8), vec3(.95,.94,.95), smoothstep(0.,.6,s)); gSpec = .8; gEmit = .5;`,
    TONGUE: `col = mix(cTongue*.6, cTongue, smoothstep(-.5,1.,c)); gEmit = .4;`,
    RIB: `col = mix(cBlueD, cBlue, .75); if (ex > .5) col = mix(cBlueD, cBlue, .3+.4*s); col = mix(col, cBlueL, smoothstep(.3,1.,c)*.25);`,
    EAR: `col = mix(cBlueD, cBlue, .5+.5*s);
  if (face > 0.) { float d = max(abs(c)-.68, max(.12-s, s-.84)); col = mix(col, mix(cMemD, cMem, smoothstep(.1,.8,s)), fill(d*.08)); }`,
    MEMBRANE: `float a = abs(c);
  col = mix(cMemD, cMem, smoothstep(.0, .6, s)); col = mix(col, cMemL, smoothstep(.4,1.,s)*(1.-a)*.5);
  col = mix(col, cMemD, smoothstep(.6,1.,a)*.6);
  float vein = 1.-smoothstep(0.,.05,abs(fract(c*1.5+.5)-.5));
  col *= 1.-.06*vein*smoothstep(.3,.8,s);
  gLift = .35;`,
  },
  tune: { rate: 3.4, gaze: 0.7, snap: 8, idles: ['listen', 'swoop', 'screech', 'listen'], floor: 0.005, glow: [0.8, 0.5, 1] },
  base(P, S) {
    const t = S.t, f = flapZ(P, S.flapPh);
    P.y = -f * 0.025 + sin(t * 1.7) * 0.05 + sin(t * 2.9) * 0.015;
    P.x = sin(t * 1.3) * 0.06 + sin(t * 3.1) * 0.012;
    P.z = sin(t * 0.9) * 0.03;
    P.roll = -cos(t * 1.3) * 0.12; P.pitch = 0.05 + f * 0.04 + S.look.p * 0.5; P.yaw = S.look.y * 0.6;
    P.jaw = 0.3 + 0.1 * sin(t * 2.3); P.crest = sin(t * 5) * 0.2; P.fpitch = 0.3;
    P.crestS = 0.8 * bump(0, 0.4, S.flick) + 0.6 * bump(0.4, 0.8, S.flick);
  },
  battle(Q, S) {
    const t = S.t, f = flapZ(Q, S.flapPh * 1.35, 1.1);
    Q.y = -f * 0.03 + sin(t * 2.6) * 0.05; Q.x = sin(t * 2.1) * 0.1 + sin(t * 5.3) * 0.015; Q.roll = -cos(t * 2.1) * 0.2;
    Q.pitch = 0.18 + f * 0.05; Q.jaw = 0.55 + 0.15 * sin(t * 9); Q.crest = 0.6; Q.fpitch = 0.6; Q.fx = 0.08;
    const b = bump(0.1, 0.9, S.burst); Q.jaw += 0.6 * b * (0.8 + 0.2 * sin(t * 50)); Q.z += 0.12 * b; Q.pitch += 0.2 * b;
  },
  move(Q, S) {
    const f = flapZ(Q, S.flapPh * 1.1, 1.15);
    Q.pitch = 0.6 + f * 0.05; Q.fpitch = 1.0; Q.crest = -0.6; Q.roll = 0.15 * sin(S.t * 2.5); Q.x *= 0.5; Q.twist += 0.3;
  },
  idles: {
    listen: { dur: 2.0, fn(P, k, t) {
      const g = env(k, 0.15, 0.2), y = tr(k, [[0, 0], [0.2, 0.7], [0.4, 0.7], [0.6, -0.7], [0.8, -0.7], [1, 0]]);
      P.yaw += y; P.roll += y * 0.4; P.crestS += g * (0.6 + 0.4 * sin(t * 20)); P.crest += 0.8 * g; P.jaw -= 0.2 * g;
    } },
    swoop: { dur: 1.6, fn(P, k) {
      const a = k * 2 * PI, g = env(k, 0.2, 0.2);
      P.x += 0.3 * sin(a) * g; P.y += 0.15 * sin(2 * a) * g; P.z += 0.1 * cos(a) * g; P.roll -= 0.5 * cos(a) * g; P.yaw += 0.6 * cos(a) * g; P.jaw += 0.4 * g; P.fpitch += 0.5 * g;
    } },
    screech: { dur: 1.1, fn(P, k, t) {
      const g = env(k, 0.2, 0.3);
      P.jaw += g * (0.7 + 0.2 * sin(t * 50)); P.pitch -= 0.25 * g; P.x += sin(t * 60) * 0.006 * g; P.crest -= 0.6 * g; P.squash -= 0.05 * g; P.fx += 0.1 * g;
    } },
  },
  actions: {
    intro: { dur: 1.3, in: 0, fn(P, k, t) {
      const d = tr(k, [[0, 1], [0.35, 0, 'o']]), cry = env(ss(0.3, 0.9, k), 0.15, 0.3);
      flapZ(P, t * 5, 1.1 - 0.5 * cry, 0.15 + 0.3 * cry);
      P.y = 0.6 * d + 0.05 * cry; P.z = -0.4 * d; P.x = 0.25 * sin(k * 9) * d; P.roll = 0.5 * cos(k * 9) * d; P.pitch = 0.5 * d - 0.25 * cry;
      P.jaw = 0.3 + cry * (0.8 + 0.15 * sin(t * 50)); P.x += sin(t * 60) * 0.006 * cry; P.crest = 0.8 * cry; P.crestS = cry; P.fx = 0.15 * cry; P.fpitch = 0.8 * d + 0.2;
    } },
    attack: { dur: 0.75, skip: 0.25, fn(P, k, t, o) {
      // dart in and chomp
      const wind = tr(k, [[0, 0], [0.3, 1, 'o'], [0.45, 0]]), go = tr(k, [[0.3, 0], [0.46, 1, 'o'], [0.65, 1], [1, 0]]);
      flapZ(P, t * 7, 1 - 0.6 * go);
      P.z = (-0.15 * wind + 0.45 * go) * (o.windup === false ? 0.5 : 1); P.y = 0.12 * wind - 0.08 * go; P.x = 0.06 * sin(k * 14) * go;
      P.pitch = -0.35 * wind + 0.45 * go; P.roll = 0.2 * sin(k * 14) * go;
      P.jaw = tr(k, [[0, 0.3], [0.3, 1], [0.44, 1.2], [0.5, -0.4, 'i'], [0.53, -0.4], [0.58, 0.9], [0.63, -0.4, 'i'], [0.67, -0.4], [0.8, 0.3]]);
      P.sweep -= 0.5 * go; P.aux2 = 0.6 * go; P.fpitch = 0.3 + 0.9 * go; P.crest = -0.8 * go + 0.5 * wind; P.squash = -0.08 * bump(0.3, 0.5, k) + 0.1 * bump(0.48, 0.6, k);
    } },
    shoot: { dur: 1.0, skip: 0.26, fn(P, k, t) {
      // supersonic screech
      const inh = tr(k, [[0, 0], [0.28, 1, 'o'], [0.38, 0]]), out = tr(k, [[0.28, 0], [0.4, 1, 'o'], [0.78, 1], [1, 0]]), sh = sin(t * 70) * out;
      flapZ(P, t * 6, 0.5, 0.2 + 0.3 * inh);
      P.sweep += 0.35 * out - 0.3 * inh; P.z = -0.1 * inh + 0.08 * out; P.y = 0.06 * inh; P.x = sh * 0.008;
      P.pitch = -0.4 * inh + 0.15 * out; P.jaw = 0.1 + 0.2 * (1 - inh) + out * (0.9 + 0.12 * sh);
      P.squash = -0.08 * inh + 0.04 * out + 0.02 * sh; P.crest = 0.8 * inh - 0.8 * out; P.crestS = out; P.fx = 0.15 * out; P.fpitch = 0.3 + 0.4 * out; P.glow = 0.08 * out;
    } },
    charge: { dur: 1.1, fn(P, k, t) {
      const g = tr(k, [[0, 0], [0.7, 1], [0.8, 1], [1, 0]]), burst = bump(0.72, 1, k), sh = sin(t * 70) * g;
      flapZ(P, t * 8, 0.4, 0.1 + 0.4 * burst);
      P.sweep = 0.7 * g * (1 - burst); P.aux2 = 0.8 * g * (1 - burst); P.lift -= 0.2 * g;
      P.y = -0.06 * g + 0.1 * burst; P.x = sh * 0.008; P.squash = 0.08 * g - 0.08 * burst; P.pitch = 0.3 * g - 0.5 * burst;
      P.jaw = 0.1 + burst; P.crest = -0.6 * g + burst; P.fpitch = -0.3 * g; P.fx = 0.15 * burst;
      P.glow = 0.14 * g * (0.7 + 0.3 * sin(t * 25)) + 0.2 * burst;
    } },
    hit: { dur: 0.55, in: 0.04, fn(P, k, t, o) {
      const pw = 0.45 + 0.55 * (o.power ?? 0.6), r = tr(k, [[0, 0], [0.12, 1, 'o'], [0.35, 0.8], [1, 0]]) * pw;
      P.z -= 0.2 * r; P.y += 0.06 * r; P.pitch -= 0.6 * r; P.roll += 0.4 * r * sin(k * 10); P.squash = 0.14 * bump(0, 0.3, k) * pw;
      P.lift += 0.5 * r; P.sweep += 0.5 * r; P.asym = 0.3 * r; P.jaw = 1.0 * r + 0.2; P.crest = -1 * r; P.fpitch -= 0.8 * r; P.fx = 0.2 * r;
    } },
    faint: { dur: 1.3, hold: true, in: 0.06, fn(P, k, t) {
      const stag = tr(k, [[0, 0], [0.12, 1, 'o'], [0.4, 0.5], [0.6, 0]]), fall = tr(k, [[0.25, 0], [0.72, 1, 'i']]), bnc = bump(0.72, 0.9, k);
      flapZ(P, t * 6, 1 - ss(0.2, 0.5, k), 0.15);
      P.lift = mix(P.lift, 0.1, fall); P.sweep = mix(P.sweep, -0.45, fall); P.twist *= 1 - fall; P.aux2 = 0.5 * fall;
      P.y = -1.0 * fall + 0.08 * bnc + 0.05 * bump(0, 0.25, k); P.z = -0.1 * stag; P.x = 0.08 * sin(k * 14) * (1 - fall) * stag;
      P.pitch = -0.4 * stag - 1.05 * fall; P.roll = 0.4 * sin(k * 14) * stag * (1 - fall) + 0.2 * fall; P.yaw = 0.3 * fall;
      P.squash = 0.12 * bump(0.7, 0.82, k); P.jaw = 0.8 * stag + 0.1; P.crest = -0.8 * fall; P.crestS = -0.8 * fall; P.fpitch = -0.3 * fall; P.fx = 0.2 * fall; P.down = fall;
    } },
    happy: { dur: 1.4, fn(P, k, t) {
      const g = env(k, 0.1, 0.15), a = k * 4 * PI;
      flapZ(P, t * 6, 1, 0.3);
      P.x = 0.18 * sin(a * 0.5) * g; P.y = 0.12 * abs(sin(a * 0.5)) * g + 0.05 * g; P.roll = -0.4 * cos(a * 0.5) * g; P.yaw = 0.4 * cos(a * 0.5) * g;
      P.pitch = -0.15 * g; P.jaw = 0.6 + 0.3 * sin(t * 20); P.crestS = sin(t * 25); P.crest = 0.6; P.fx = 0.1 + 0.1 * sin(t * 15); P.tyaw = 0.8 * sin(t * 15);
    } },
    guard: { dur: 0.9, fn(P, k, t) {
      const g = tr(k, [[0, 0], [0.18, 1, 'o'], [1, 1]]);
      flapZ(P, t * 6, 0.15, 0.0);
      P.sweep = 1.3 * g; P.aux2 = 1.1 * g; P.lift = -0.05 * g; P.twist = 0.2 * g;
      P.y = -0.05 * g; P.z = -0.06 * g; P.pitch = 0.25 * g; P.squash = 0.06 * g; P.jaw = -0.3; P.crest = -0.8 * g; P.fpitch = -0.4 * g; P.fx = -0.08 * g;
      P.x = sin(t * 50) * 0.004 * bump(0.1, 0.4, k);
    } },
    taunt: { dur: 1.2, fn(P, k, t) {
      const g = env(k, 0.12, 0.2), a = k * 6 * PI, c = bump(0.15, 0.45, k) + bump(0.5, 0.85, k);
      flapZ(P, t * 6, 1, 0.3);
      P.x = 0.15 * sin(a) * g; P.roll = 0.35 * sin(a) * g; P.z = 0.12 * c; P.y = 0.05 * g; P.pitch = 0.25 * c - 0.1 * g;
      P.jaw = 0.3 + c * (0.8 + 0.15 * sin(t * 50)); P.crestS = g; P.crest = g; P.fx = 0.15 * g; P.fpitch = 0.5 * c;
    } },
  },
  pose(R, P, t) {
    const B = R.B, live = 1 - P.down;
    const j = Math.min(P.jaw, 1.1) - 0.45; B.jaw.rotation.x = j * (j < 0 ? 0.5 : 0.3);
    B.hips.rotation.x += P.hpitch * 0.5; B.hips.rotation.y += P.hyaw * 0.5;
    for (const [s, sx] of [['L', 1], ['R', -1]]) {
      const lift = P.lift + P.asym * sx, fold = P.aux * 0.6 + P.aux2;
      const a = B['wa' + s], b = B['wb' + s], c = B['wc' + s];
      a.rotation.set(P.twist, -sx * P.sweep, sx * (lift - 0.15));
      b.rotation.set(0, -sx * (P.drag * 0.5 + P.aux2 * 0.5), sx * (P.drag * 0.7 - fold * 0.6));
      c.rotation.set(0, -sx * (P.drag * 0.3 + P.aux2 * 0.3), sx * (P.drag * 0.35 - fold * 0.2));
      for (let i = 0; i < 2; i++) B[`ear${i}${s}`].rotation.set(-P.crest * 0.2 * (i + 0.5), 0, -sx * (P.crestS * 0.15 + sin(t * 7 + i + sx) * 0.03 * live));
      for (let i = 0; i < 4; i++) {
        const ph = t * 4 - i * 0.8 + (sx > 0 ? 0 : 1.7), w = i ? 0.45 : 0.7;
        B[`lg${i}${s}`].rotation.set(P.fpitch * 0.6 * w + sin(ph) * 0.08 * live + P.tpitch * 0.4 * w, 0, sx * (P.fx + 0.03) * w + (sin(ph * 0.7) * 0.07 * live + P.tyaw * 0.4 * w));
      }
    }
  },
});
