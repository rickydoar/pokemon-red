import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { clamp, lerp, smooth } from '../../../core.js';
import { f, v2, add, norm, project, LIB, Spring, strikeClips, clipSet, ground, turnAbout, once, Geo, extendSkin, curve, polyG } from '../families/caterpie.js';

const H = [0, 0.6, 0.02], HR = [0.162, 0.14, 0.142];
const BODY = [0, 0.385, -0.005];
const ROOT = [0.06, 0.44, -0.1];
const EYE_D = norm([0.62, 0.16, 0.77]);
const EYE = add(H, [EYE_D[0] * HR[0], EYE_D[1] * HR[1], EYE_D[2] * HR[2]]);
const EYE_N = norm([EYE_D[0] / HR[0], EYE_D[1] / HR[1], EYE_D[2] / HR[2]]);
const NOSE = [0, 0.535, 0.148];
const HAND = [0.09, 0.425, 0.098];
const LEG = [0.055, 0.3, 0.0];
const ANT = [0.035, 0.72, 0.05];
const HOVER = 0.32;

// ---------- wings, in a 2D frame: x outward, y up ----------
const FORE = [[-0.01, 0.06], [0.09, 0.21], [0.24, 0.38], [0.38, 0.51], [0.5, 0.575], [0.59, 0.575], [0.645, 0.52], [0.665, 0.42], [0.66, 0.3], [0.64, 0.18], [0.605, 0.07], [0.55, -0.01], [0.46, -0.07], [0.32, -0.09], [0.16, -0.08], [-0.01, -0.05]];
const HIND = [[-0.01, 0.03], [0.15, 0.04], [0.32, 0.02], [0.45, -0.03], [0.51, -0.12], [0.495, -0.23], [0.44, -0.31], [0.35, -0.365], [0.25, -0.385], [0.16, -0.36], [0.09, -0.29], [0.035, -0.18], [-0.01, -0.07]];
const spline = (pts) => new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p)));
const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

// Each wing: a discal cell (center, radii, angle) and veins [from on the cell, to beyond the rim].
function layout(pts, ang, cell, ends) {
  const c = spline(pts), rim = c.getSpacedPoints(200).map((p) => [p.x, p.y]);
  const near = (q) => rim.reduce((b, p) => (Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(b[0] - q[0], b[1] - q[1]) ? p : b));
  const onCell = (t) => rot([cell[0] + Math.cos(t) * cell[2], cell[1] + Math.sin(t) * cell[3]], ang);
  const veins = ends.map(([t, q]) => { const a = onCell(t), b = near(q), d = [b[0] - a[0], b[1] - a[1]]; return { a, b, e: [b[0] + d[0] * 0.3, b[1] + d[1] * 0.3] }; });
  return { c, ang, cell, veins, poly: c.getSpacedPoints(48).slice(0, -1).map((p) => [p.x, p.y]) };
}
const FW = layout(FORE, 0.78, [0.21, 0.0, 0.2, 0.06], [[0.75, [0.5, 0.58]], [0.25, [0.64, 0.53]], [-0.2, [0.67, 0.4]], [-0.6, [0.66, 0.26]], [-1.0, [0.62, 0.12]], [-1.45, [0.52, -0.04]]]);
const HW = layout(HIND, -0.62, [0.16, 0.0, 0.15, 0.07], [[0.9, [0.5, -0.12]], [0.35, [0.5, -0.23]], [-0.2, [0.42, -0.33]], [-0.75, [0.3, -0.39]], [-1.3, [0.18, -0.37]]]);

function wing(g, L, o) {
  const n = o.n || 80, C = o.c, O = [];
  for (let i = 0; i <= n; i++) {
    const p = L.c.getPointAt(i / n); let d = 1;
    for (const v of L.veins) d = Math.min(d, Math.hypot(p.x - v.b[0], p.y - v.b[1]));
    const k = 1 - 0.025 * Math.exp(-((d / 0.03) ** 2));
    O.push([lerp(C[0], p.x, k), lerp(C[1], p.y, k)]);
  }
  const camber = (x, y) => -0.12 * (x * x + y * y * 0.4);
  const to3 = (x, y, d) => [ROOT[0] + x, ROOT[1] + y + o.dy, ROOT[2] + o.dz + camber(x, y) + d];
  const wts = (x) => { const t = smooth(0.15, 0.45, x); return [[o.b0, 1 - t], [o.b1, t]]; };
  for (const s of [1, -1]) {
    const at = (u, v) => { const [x, y] = O[Math.round(u * n)]; return [lerp(C[0], x, v), lerp(C[1], y, v)]; };
    g.grid(n, 5, (u, v) => { const [x, y] = at(u, v); return to3(x, y, s * 0.005 * (1 - v * v)); },
      (u, v) => { const [x, y] = at(u, v); return { w: wts(x), uv: [x, y, s, o.id] }; },
      { mirror: true, flip: s < 0, normal: (u, v) => { const [x, y] = at(u, v); return norm([0.24 * x * s, 0.1 * y * s + 0.3, s]); } });
  }
}
const wingCode = (L, nm, cap) => `{
      vec2 c = cRot(${f(-L.ang)})*w - ${v2(L.cell[0], L.cell[1])};
      float cell = cEll(c, ${v2(L.cell[2], L.cell[3])});
      float vein = abs(cell) - .0055, knot = 1.;
      ${L.veins.map((v) => `vein = min(vein, cSeg(w, ${v2(...v.a)}, ${v2(...v.e)}) - mix(.0045, .009, smoothstep(0., .25, length(w - ${v2(...v.a)})))); knot = min(knot, length(w - ${v2(...v.b)}));`).join('\n      ')}
      float edge = -${nm}(w);
      float border = edge - mix(.012, ${f(cap ? 0.04 : 0.032)}, smoothstep(.15, .55, r)) ${cap ? '- .03*smoothstep(.55, .8, r)' : ''} - .012*(1.-smoothstep(0., .07, knot));
      ink = cSmin(vein, border, .015);
      ${cap ? `float cp = max(cEll(c - vec2(.035, -.004), ${v2(L.cell[2] + 0.012, L.cell[3] + 0.016)}), -cell); ink = min(ink, max(cp, .06 - c.x + abs(c.y)*.8));` : ''}
    }`;

function build(g) {
  wing(g, FW, { c: [0.36, 0.22], dy: 0, dz: 0.014, b0: 'fw0L', b1: 'fw1L', id: 1 });
  wing(g, HW, { c: [0.25, -0.18], dy: -0.02, dz: -0.014, b0: 'hw0L', b1: 'hw1L', id: 2, n: 64 });
  // Antennae with clubbed tips.
  const A = [ANT, [0.05, 0.83, 0.07], [0.09, 0.93, 0.085], [0.15, 1.0, 0.09], [0.195, 1.035, 0.088]];
  const R = curve([[0, 0.008], [0.6, 0.0065], [0.78, 0.008], [0.9, 0.019], [0.96, 0.017], [1, 0.002]]);
  g.tube(A, R, (u, v) => ({ w: [['an0L', 1 - smooth(0.3, 0.7, v)], ['an1L', smooth(0.3, 0.7, v)]], layer: 1 }), { seg: 20, nu: 8, mirror: true, up: [0, 0, 1] });
  // Legs.
  const LR = curve([[0, 0.03], [0.15, 0.045], [0.4, 0.05], [0.75, 0.04], [0.92, 0.027], [0.98, 0.015], [1, 0.002]]);
  g.tube([add(LEG, [0, 0.03, 0]), add(LEG, [0.015, -0.1, 0.012]), add(LEG, [0.035, -0.21, 0.005]), add(LEG, [0.045, -0.285, -0.01])], LR,
    (u, v) => ({ w: [['lg0L', 1 - smooth(0.35, 0.65, v)], ['lg1L', smooth(0.35, 0.65, v)]], layer: 0, ao: 0.7 + 0.3 * smooth(0, 0.3, v) }), { seg: 18, nu: 14, mirror: true, up: [0, 0, 1] });
  // Fangs.
  g.tube([add(NOSE, [0.027, -0.01, 0.004]), add(NOSE, [0.028, -0.03, 0.006]), add(NOSE, [0.029, -0.048, 0.004])], (t) => 0.012 * (1 - t) + 0.001, () => ({ w: 'head', layer: 2 }), { seg: 4, nu: 8, mirror: true, up: [0, 0, 1] });
}

// ---------- animation ----------
function pose(ctx) {
  const { B, o, t, dt, mv, bat, k } = ctx;
  const st = ctx.st || (ctx.st = { ph: Math.random() * 6, a: new Spring(90, 6), b: new Spring(90, 6), l: new Spring(60, 6), py: 0, pz: 0, px: 0 });
  const dn = clamp(o.down, 0, 1), live = 1 - dn;
  st.ph += dt * (6.5 + mv * 3 + bat * 1.2 + o.beat * 6) * live;
  const ph = st.ph, amp = (0.36 + mv * 0.15 + o.beat * 0.12) * live * (1 - clamp(Math.max(o.fold, o.aux * 0.7), 0, 1) * 0.85);
  const fl = Math.sin(ph), fl2 = Math.sin(ph - 0.8);
  const sh = o.shake * 0.005, sq = clamp(o.sq, -0.2, 0.2) * 0.6;
  ctx.pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  const drift = Math.sin(t * 1.1) * 0.03 * live;
  const y = HOVER * (1 - dn) + o.y + o.hy + Math.sin(ph + 2.2) * 0.018 * live;
  const pitch = o.tilt + o.lean * 0.7 + Math.sin(ph + 1) * 0.03 * live - dn * 1.5;
  // tCurl counts full turns; the kit fades it back out at the end of a clip, so hold it there.
  if (k < 0.8 || !ctx.clip) st.turn = ctx.clip ? o.tCurl : 0; else st.turn = Math.max(st.turn || 0, o.tCurl);
  if (k >= 0.8 && st.turn > 0.9) st.turn = 1;
  turnAbout(ctx.pivot, [0, 0.45, 0], pitch, o.spin + (st.turn || 0) * Math.PI * 2 + o.twist * 0.6, o.roll + o.side * 0.6 + drift, o.x + o.hx + drift + Math.sin(t * 71) * sh, y, o.z + o.hz - dn * 0.05);

  B.hips.position.copy(B.hips.userData.rest); B.hips.rotation.set(0, 0, 0); B.hips.scale.setScalar(1);
  B.head.rotation.set(clamp(o.hp, -0.5, 0.5), clamp(o.hyaw, -0.8, 0.8) * 0.8, o.hr);
  B.head.scale.setScalar(1 + o.puff * 0.04);

  if (dt > 0) {
    const vy = clamp((y - st.py) / dt, -3, 3), vz = clamp((o.z + o.hz + pitch * 0.3 - st.pz) / dt, -3, 3), vx = clamp((o.roll + o.hyaw * 0.3 + o.x - st.px) / dt, -4, 4);
    st.a.v += (vy * 0.6 - vz) * dt * 10; st.b.v += vx * dt * 8; st.l.v += vz * dt * 10;
  }
  st.py = y; st.pz = o.z + o.hz + pitch * 0.3; st.px = o.roll + o.hyaw * 0.3 + o.x;
  const sa = clamp(st.a.step(0, dt), -0.5, 0.5), sb = clamp(st.b.step(0, dt), -0.5, 0.5), sl = clamp(st.l.step(0, dt), -0.6, 0.6);

  // Wings: positive sweep moves them backward.
  const base = lerp(0.38 + o.flap * 0.5 + o.fold * 0.75 - o.aux * 0.9, -0.12, dn);
  for (const [s, sg, up, fw] of [['L', 1, o.upL, o.fwL], ['R', -1, o.upR, o.fwR]]) {
    const sw = clamp(base + fl * amp, -1.1, 1.4), fwd = clamp(-sw, 0, 1);
    // Slide the hinge outward as the wings come forward so they clear the body.
    for (const n of ['fw0', 'hw0']) { B[n + s].position.x += sg * fwd * 0.1 * live; B[n + s].position.z += fwd * 0.04 * live; }
    B['fw0' + s].rotation.set(0, sg * sw, sg * (0.05 + o.aux2 * 0.3), 'YZX');
    B['fw1' + s].rotation.set(0, sg * (fl2 * amp * 0.45 - fwd * 0.35 * live), 0, 'YZX');
    const fh = Math.sin(ph - 0.5), fh2 = Math.sin(ph - 1.3);
    B['hw0' + s].rotation.set(0, sg * clamp(base + 0.08 * live + fh * amp * 0.9, -0.85, 1.45), sg * (-o.aux2 * 0.2), 'YZX');
    B['hw1' + s].rotation.set(0, sg * fh2 * amp * 0.4, 0, 'YZX');
    // antennae
    const tw = Math.sin(t * 2.3 + sg) * 0.05 * live;
    B['an0' + s].rotation.set(-o.ear * 0.3 + sa * 0.5 + fl2 * 0.04 * live + dn * -0.3, 0, -sg * (o.ear * 0.2 + dn * 0.4) + sb * 0.5 + tw);
    B['an1' + s].rotation.set(sa * 0.6 + Math.sin(ph - 1.6) * 0.06 * live, 0, sb * 0.6 + tw);
    // hands
    const wig = Math.sin(t * 16 + sg * 1.5) * 0.25 * o.wag * live;
    B['hd' + s].rotation.set(-fw * 0.3 + wig * 0.4, sg * up * 0.25, sg * (up * 0.45 + wig + fl * 0.05 * live));
    B['hd' + s].position.z += fw * 0.008; B['hd' + s].position.y += up * 0.012;
    // legs
    const kick = Math.sin(t * (2.4 + o.wag * 6) + sg * 1.6) * (0.08 + o.wag * 0.25) * live;
    B['lg0' + s].rotation.set(0.15 * live + sl * 0.8 + kick + mv * 0.35 - o.fzL * 2 * (sg > 0 ? 1 : 0) - o.fzR * 2 * (sg < 0 ? 1 : 0), 0, sg * (0.05 + dn * 0.2 + o.fx));
    B['lg1' + s].rotation.set(0.12 * live + sl * 0.5 + kick * 0.6 + mv * 0.2, 0, 0);
  }
  ground(ctx, smooth(0.7, 1, dn), 0.004);
}


// flap: sweep wings back. fold: close behind. aux: sweep forward. aux2: spread. beat: faster flapping.
const proud = { y: 0.05, lean: -0.2, hp: -0.15, angry: 0.7, beat: 1, aux2: 0.8, up: 1, fw: 0.4, ear: 0.6, wag: 0.6 };
const wind = { z: -0.14, y: 0.08, lean: -0.45, hp: 0.15, sq: 0.06, angry: 1, flap: 1, up: 0.5, fw: -0.4, ear: -0.6 };
const strike = { z: 0.25, y: -0.06, lean: 0.7, hp: -0.25, sq: -0.06, angry: 1, aux: 0.9, up: 0.4, fw: 1.2, ear: 0.4, fz: 0.3 };
const inhale = { z: -0.08, y: 0.08, lean: -0.35, hp: -0.2, angry: 0.8, flap: 1.2, glow: 0.5, up: 0.8, ear: -0.4, puff: 1 };
const exhale = { z: 0.1, lean: 0.3, hp: -0.15, angry: 1, aux: 0.6, beat: 1, glow: 0.7, up: 0.6, fw: 1, ear: 0.5, shake: 0.3 };
const hit = { z: -0.12, y: -0.03, lean: -0.4, hp: -0.1, hr: 0.25, roll: 0.15, sq: 0.08, hurt: 1, flap: 0.8, up: 1, fw: 0.5, ear: -1, fz: 0.3 };
const joy = { happy: 1, beat: 1.2, up: 1.2, fw: 0.3, wag: 1.5, ear: 0.7, hp: -0.15, aux2: 0.5 };
const ko = { down: 1, blink: 1, up: 0.8, hr: 0.2, ear: -1 };
const guard = { z: -0.04, lean: 0.2, hp: 0.25, sq: 0.06, aux: 1.7, angry: 0.8, blink: 0.4, fw: 1, ear: -0.8, glow: 0.3, fz: 0.3 };
const charge = { y: 0, lean: 0.15, hp: 0.1, sq: 0.06, angry: 1, glow: 0.5, shake: 0.4, beat: 1, fw: 0.8, up: 0.3, aux2: 0.5 };

export default creature({
  id: 'butterfree', size: 1.16, height: 1.05, hover: HOVER, radius: 0.55, center: 0.5, res: 0.005, tris: 9000, blend: 0.03, aoReach: 0.08,
  base: { c: 0x8a78c0, c2: 0x6a5aa4, lo: 0.25, hi: 0.72 },
  colors: {
    blue: { c: 0x7ccdf0, c2: 0x58b0e4, lo: 0, hi: 0.5, spec: 0.06 },
    ink: 0x2c2a38,
    white: 0xfbfbff,
    shade: 0xc8d0e8,
  },
  shiny: { base: { c: 0x9484c4, c2: 0x7466a8 }, blue: { c: 0xff9a9a, c2: 0xf07c88 }, white: 0xfff0f2, shade: 0xe8c4d4 },
  shinyEyes: { color: 0x5cc850, color2: 0xa8ec78, color3: 0x2c8a3c },
  line: 0x2a2040, ao: 0xb0a8d0, glow: 0xe8d8ff,
  mouthAt: [0, 0.53, 0.19], mouthBone: 'head',
  build(S) {
    S.bone('hips', 'root', BODY);
    S.ball(BODY, [0.135, 0.135, 0.125]);
    S.ball(add(BODY, [0, -0.03, 0.01]), [0.125, 0.11, 0.12], { k: 0.04 });
    S.bone('head', 'hips', [0, 0.49, 0.01]);
    S.ball(H, HR, { k: 0.02 });
    S.both(() => S.ball(add(EYE, EYE_N, -0.05), [0.064, 0.09, 0.06], { dir: EYE_N, roll: -0.45, k: 0.012 }));
    S.gem(NOSE, [0.048, 0.031, 0.032], { color: 'blue', bone: 'head', nu: 16, seg: 10 });
    S.both(() => {
      S.bone('fw0L', 'hips', ROOT); S.bone('fw1L', 'fw0L', add(ROOT, [0.3, 0.1, 0]));
      S.bone('hw0L', 'hips', add(ROOT, [0, -0.03, -0.01])); S.bone('hw1L', 'hw0L', add(ROOT, [0.25, -0.15, -0.01]));
      S.bone('an0L', 'head', ANT); S.bone('an1L', 'an0L', [0.07, 0.88, 0.078]);
      S.bone('lg0L', 'hips', LEG); S.bone('lg1L', 'lg0L', add(LEG, [0.018, -0.15, 0.005]));
      S.bone('hdL', 'hips', add(HAND, [0.015, 0, -0.015]));
    });
    S.shell({ res: 0.0035, tris: 2400, color: 'blue', group: 'hand' }, () => S.both(() => S.with({ bone: 'hdL' }, () => {
      S.ball(HAND, [0.034, 0.05, 0.032], { k: 0.01 });
      S.limb(add(HAND, [0.01, 0, -0.01]), add(HAND, [0.0, 0.01, -0.06]), 0.028, 0.025, { k: 0.01 });
      for (const k of [-1, 0, 1]) S.limb(add(HAND, [-0.012, k * 0.026, 0.01]), add(HAND, [-0.046 + Math.abs(k) * 0.008, k * 0.04, 0.03]), 0.017, 0.0145, { k: 0.006 });
    })));
    S.eyes({ at: EYE, n: EYE_N, w: 0.001, h: 0.001, color: 0xe8404e, color2: 0xff8a80, color3: 0xa01c3c, depth: 0.0001, blush: false });
  },
  attach(ctx) {
    once(ctx, (g, bi) => { const G = new Geo(bi); build(G); G.install(g); });
    extendSkin(ctx, 'butterfree', { outc: `if (gWing > 0.) outgoingLight = mix(outgoingLight, diffuseColor.rgb*max(dot(outgoingLight, vec3(.33)), .72)*1.05 + uFlash.rgb*uFlash.a, gWing*.6);` });
    return {};
  },
  glslHead: LIB + 'float gWing = 0.;\n' + polyG('wFore', FW.poly) + polyG('wHind', HW.poly),
  glsl: /* glsl */`
  if (vK.w > .5) {
    vec2 w = vK.xy; float r = length(w), ink = 1.;
    if (vK.w < 1.5) ${wingCode(FW, 'wFore', true)} else ${wingCode(HW, 'wHind', false)}
    vec3 mem = mix(uPal[4], uPal[3], smoothstep(.05, .35, r));
    float k = kFill(ink);
    col = mix(mem, uPal[2], k);
    gWing = 1.-k; gSpec = 0.;
    gGlow = uFace.z*.25*(1.-k);
  }`,
  glslFace: /* glsl */`{
    ${project(EYE, EYE_N)}
    if (ed > -.1 && length(e) < .16) {
      e = cRot(.45)*e;
      vec2 er = vec2(.066, .094)*(1.+uEye2.z*.05);
      float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w);
      vec2 ee = e; ee.x *= 1. - .12*(e.y/er.y);
      float shape = cEll(ee, er);
      float ux = clamp(e.x/er.x, -1.2, 1.2), bow = max(1.-ux*ux, 0.), cy = -er.y*.2;
      float top = mix(er.y*1.15, cy, blink) - angry*(er.y*.55 - er.y*.5*ux)*(1.-blink) - bow*er.y*.15*blink;
      float bot = mix(-er.y*1.15, cy, blink) - bow*er.y*.15*blink + angry*er.y*.15*(1.-blink);
      float sp = max(happy, hurt);
      // Expressions are drawn over a dimmed compound eye so they read against the purple head.
      top = mix(top, er.y*1.15, sp); bot = mix(bot, -er.y*1.15, sp);
      float ap = max(shape, max(e.y-top, bot-e.y));
      float open = max(sp, 1.-smoothstep(.9,1.,blink));
      col = mix(col, uIris3*.3, kFill(shape-.004)*(1.-open)*.5);
      col = mix(col, uIris3*.35, kFill(ap-.005)*open);
      float inside = kFill(ap)*open;
      float gy = e.y/er.y;
      vec3 ec = mix(uIris2, uIris, smoothstep(-.9,-.1,gy)); ec = mix(ec, uIris3, smoothstep(.1,1.,gy)*.8);
      ec = mix(ec, uIris3*.7, smoothstep(-.016,0.,shape)*.6);
      vec2 g = vec2(e.x*side, e.y) - vec2(uEye2.x, uEye2.y)*er*.12;
      float gl = max(kFill(cEll(g-vec2(er.x*.28, er.y*.38-angry*er.y*.35), vec2(er.x*.3, er.y*.26))), kFill(length(g-vec2(-er.x*.3,-er.y*.45))-er.x*.13))*(1.-sp);
      ec = mix(ec, vec3(1.), gl*.95);
      vec2 me = cRot(-.45)*e + vec2(.006, -.004);
      float mark = max(kFill(kHappy(me, er.x*.66, .01))*happy, kFill(kHurt(me, er.x*.66, .0105))*hurt);
      ec = mix(ec, mix(uIris3*.8, uIris, .35), sp);
      ec = mix(ec, vec3(1.,.96,.92), mark);
      col = mix(col, ec, inside); gEye = inside*.8; gGlint = gl*inside;
      float shut = kFill(max(abs(e.y-(cy-bow*er.y*.15))-.007*(.4+.6*bow), abs(e.x)-er.x*.95))*smoothstep(.8,.95,blink)*(1.-sp);
      col = mix(col, mix(uIris, vec3(1.), .45), shut);
    }
  }`,
  anim: {
    plan: 'flyer', pose, bob: 0.04, energy: 0.5,
    battle: { hy: 0, lean: 0.12, hp: -0.08, angry: 0.5, beat: 0.3, up: 0.3, fw: 0.5, bend: 0, fzL: 0, fzR: 0, tLift: 0, wag: 0 },
    windup: { ...wind, hy: 0, hz: 0, bend: 0, tLift: 0, aux: 0 },
    strike: { ...strike, hy: 0, hz: 0, tLift: 0, mouth: 0, aux: 0.3 },
    ...clipSet({
      intro: clip(1.3, [[0, { y: -0.1, fold: 1, sq: 0.12, blink: 1, hp: 0.3, ear: -0.6 }], [0.15, { y: -0.12, fold: 1, sq: 0.1, hp: 0.2 }], [0.45, { y: 0.18, tCurl: 1, beat: 1, aux2: 0.5, up: 1, ear: 0.6, wide: 1 }, 'out'], [0.6, { ...proud, tCurl: 1 }, 'back'], [0.82, { ...proud, tCurl: 1 }], [1, { tCurl: 1 }]]),
      charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.8, { ...charge, glow: 1, shake: 1, beat: 1.5, y: 0.05 }], [1, {}]]),
      hit: clip(0.6, [[0, { ...hit, sq: 0.15 }], [0.2, hit, 'out'], [0.55, { z: -0.04, lean: 0.1, hp: 0.1, angry: 0.6, blink: 0.4, beat: 1 }], [1, {}]], { scaled: true }),
      faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.7, blink: 0.5, roll: 0.25 }, 'out'], [0.45, { ...ko, down: 0.25, roll: -0.2, hp: 0.3 }], [0.78, ko, 'in'], [0.88, { ...ko, y: 0.05 }, 'out'], [1, ko]], { hold: true }),
      guard: clip(0.9, [[0, {}], [0.2, guard, 'back'], [0.75, { ...guard, glow: 0 }], [1, {}]]),
      happy: clip(1.4, [[0, {}], [0.12, { ...joy, y: -0.06, sq: 0.1 }, 'out'], [0.3, { ...joy, y: 0.16, roll: 0.2, spin: Math.PI }, 'out'], [0.5, { ...joy, y: 0.06, tCurl: 1 }], [0.68, { ...joy, y: 0.16, roll: -0.2, tCurl: 1, hr: 0.2 }, 'out'], [0.85, { ...joy, y: 0, tCurl: 1 }], [1, { tCurl: 1 }]]),
      taunt: clip(1.2, [[0, {}], [0.2, { x: 0.1, y: 0.08, roll: -0.25, hr: 0.25, angry: 0.5, beat: 1, upL: 1.2, fwL: 1, wag: 1, ear: 0.6 }, 'back'], [0.42, { x: -0.1, y: 0.1, roll: 0.25, hr: -0.25, angry: 0.5, beat: 1, upR: 1.2, fwR: 1, wag: 1, ear: 0.6 }], [0.64, { x: 0.08, y: 0.06, roll: -0.2, hr: 0.2, angry: 0.5, beat: 1, up: 1, wag: 1, aux2: 0.6 }], [0.82, { angry: 0.5, beat: 0.5 }], [1, {}]]),
    }, strikeClips('attack', 0.75, 0.55, [[0.3, wind, 'out']], [[0.46, strike, 'snap'], [0.68, { ...strike, z: 0.14, aux: 0.1 }]]),
    strikeClips('shoot', 1.0, 0.8, [[0.28, inhale, 'out']], [[0.4, exhale, 'snap'], [0.52, { ...exhale, flap: 0.8, aux: 0 }], [0.64, exhale], [0.8, { ...exhale, z: 0.06, flap: 0.5, aux: 0 }]])),
    fidgets: [
      clip(2.4, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.2, ear: 0.5 }], [0.45, { hyaw: 0.6, hr: 0.2 }], [0.65, { hyaw: -0.5, hr: -0.15, ear: 0.5 }], [0.85, { hyaw: -0.5, hr: -0.1 }], [1, {}]]),
      clip(2.2, [[0, {}], [0.15, { y: -0.05, sq: 0.06 }], [0.8, { y: 0.12, tCurl: 1, beat: 1, happy: 1, up: 0.8, wag: 1 }], [1, { tCurl: 1 }]]),
      clip(2.0, [[0, {}], [0.3, { fold: 0.9, blink: 0.5, hp: 0.1, ear: -0.3 }], [0.55, { fold: 1, blink: 0.6, hp: 0.1 }], [0.75, { flap: -0.4, aux2: 0.6, beat: 0.8, ear: 0.6, wide: 0.6 }, 'out'], [1, {}]]),
    ],
  },
});
