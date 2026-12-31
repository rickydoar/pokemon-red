import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { clamp, lerp, smooth } from '../../../core.js';
import { f, v2, add, norm, project, LIB, Spring, strikeClips, clipSet, ground, turnAbout, once, Geo, extendSkin, curve, polyG } from '../families/caterpie.js';

const H = [0, 0.6, 0.02], HR = [0.172, 0.14, 0.145];
const BODY = [0, 0.385, -0.005];
const ROOT = [0.05, 0.45, -0.1];
const EYE_D = norm([0.6, 0.12, 0.79]);
const EYE = add(H, [EYE_D[0] * HR[0], EYE_D[1] * HR[1], EYE_D[2] * HR[2]]);
const EYE_N = norm([EYE_D[0] / HR[0], EYE_D[1] / HR[1], EYE_D[2] / HR[2]]);
const NOSE = [0, 0.528, 0.146];
const HAND = [0.1, 0.415, 0.092];
const LEG = [0.055, 0.3, 0.0];
const ANT = [0.04, 0.715, 0.05];
const HOVER = 0.3;

// ---------- wings, in a 2D frame: x outward, y up ----------
const loop = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], 0)), true, 'centripetal');
const line = (pts) => new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(p[0], p[1])));
const xy = (p) => [p.x, p.y];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// rim: [x, y, border thickness]. cell: closed outline. veins: polylines ending near the rim.
function layout(rim, cell, veins, cap) {
  const c = loop(rim), N = rim.length;
  const thick = (t) => { const x = (t % 1) * N, i = Math.floor(x); return lerp(rim[i][2], rim[(i + 1) % N][2], x - i); };
  const R = []; for (let i = 0; i < 360; i++) { const t = i / 360; R.push([...xy(c.getPoint(t)), thick(t)]); }
  const near = (q) => R.reduce((b, p) => (dist(p, q) < dist(b, q) ? p : b));
  const V = veins.map(([pts, w = 1, k = 1]) => {
    const b = near(pts[pts.length - 1]).slice(0, 2), P = line([...pts.slice(0, -1), b]).getSpacedPoints(5).map(xy);
    const a = P[4]; P.push([b[0] + (b[0] - a[0]) * 1.5, b[1] + (b[1] - a[1]) * 1.5]);
    return { P, b, w, k, a: P[0], l: dist(P[0], b) };
  });
  const cc = loop(cell);
  return { c, veins: V, cap, rim: R.filter((_, i) => i % 6 === 0), cell: cc.getSpacedPoints(28).slice(0, -1).map(xy) };
}

const FW = layout(
  [[-0.05, 0.07, 0.004], [0.0, 0.18, 0.01], [0.046, 0.275, 0.011], [0.108, 0.371, 0.013], [0.185, 0.462, 0.016], [0.271, 0.544, 0.02], [0.363, 0.616, 0.026], [0.456, 0.663, 0.036], [0.539, 0.676, 0.05], [0.616, 0.66, 0.068], [0.665, 0.618, 0.07], [0.694, 0.544, 0.058], [0.7, 0.454, 0.048], [0.69, 0.357, 0.044], [0.675, 0.261, 0.046], [0.666, 0.165, 0.052], [0.656, 0.069, 0.056], [0.63, -0.022, 0.056], [0.59, -0.088, 0.05], [0.526, -0.137, 0.036], [0.447, -0.165, 0.022], [0.363, -0.17, 0.012], [0.277, -0.157, 0.009], [0.191, -0.129, 0.008], [0.108, -0.096, 0.007], [0.02, -0.07, 0.004], [-0.05, -0.04, 0]],
  [[-0.04, 0.07], [0.018, 0.16], [0.068, 0.242], [0.129, 0.316], [0.2, 0.38], [0.271, 0.418], [0.333, 0.423], [0.376, 0.396], [0.385, 0.352], [0.357, 0.308], [0.293, 0.264], [0.216, 0.217], [0.139, 0.17], [0.068, 0.121], [0.0, 0.06]],
  [
    [[[0.35, 0.43], [0.4, 0.475], [0.462, 0.522], [0.53, 0.57], [0.6, 0.64]], 0.85, 0.4],
    [[[0.372, 0.405], [0.425, 0.45], [0.49, 0.496], [0.56, 0.542], [0.64, 0.605]], 0.85, 0.4],
    [[[0.38, 0.37], [0.45, 0.398], [0.539, 0.426], [0.62, 0.45], [0.7, 0.47]]],
    [[[0.0, 0.07], [0.154, 0.17], [0.308, 0.236], [0.462, 0.28], [0.68, 0.325]]],
    [[[-0.02, 0.05], [0.154, 0.088], [0.308, 0.107], [0.462, 0.121], [0.67, 0.137]]],
    [[[-0.02, 0.0], [0.154, -0.005], [0.308, -0.027], [0.462, -0.055], [0.62, -0.09]]],
  ],
  { dir: norm([0.82, 0.57, 0]), len: 0.05, grow: 0.014, from: 0.36, to: 0.5 },
);
const HW = layout(
  [[-0.04, 0.02, 0], [0.154, -0.02, 0], [0.339, -0.07, 0.005], [0.45, -0.14, 0.02], [0.465, -0.21, 0.03], [0.435, -0.28, 0.034], [0.37, -0.335, 0.036], [0.285, -0.372, 0.036], [0.2, -0.388, 0.034], [0.12, -0.372, 0.03], [0.06, -0.33, 0.022], [0.015, -0.25, 0.016], [-0.02, -0.16, 0.008], [-0.04, -0.07, 0]],
  [[-0.02, -0.01], [0.123, -0.077], [0.216, -0.124], [0.28, -0.172], [0.305, -0.225], [0.278, -0.27], [0.22, -0.292], [0.162, -0.276], [0.108, -0.235], [0.055, -0.17], [0.0, -0.09]],
  [
    [[[0.29, -0.215], [0.36, -0.235], [0.45, -0.275]]],
    [[[0.27, -0.265], [0.315, -0.305], [0.36, -0.35]]],
    [[[0.22, -0.285], [0.218, -0.335], [0.212, -0.39]]],
    [[[0.165, -0.27], [0.135, -0.32], [0.11, -0.375]]],
  ],
);

function wing(g, L, o) {
  const n = o.n || 110, C = o.c, O = [];
  for (let i = 0; i <= n; i++) {
    const p = xy(L.c.getPoint((i % n) / n)); let d = 1;
    for (const v of L.veins) d = Math.min(d, dist(p, v.b));
    const k = 1 - 0.016 * Math.exp(-((d / 0.025) ** 2));
    O.push([lerp(C[0], p[0], k), lerp(C[1], p[1], k)]);
  }
  const camber = (x, y) => -0.12 * (x * x + y * y * 0.4);
  const to3 = (x, y, d) => [ROOT[0] + x, ROOT[1] + y + o.dy, ROOT[2] + o.dz + camber(x, y) + d];
  const wts = (x) => { const t = smooth(0.12, 0.52, x); return [[o.b0, 1 - t], [o.b1, t]]; };
  for (const s of [1, -1]) {
    const at = (u, v) => { const [x, y] = O[Math.round(u * n)]; return [lerp(C[0], x, v), lerp(C[1], y, v)]; };
    g.grid(n, 6, (u, v) => { const [x, y] = at(u, v); return to3(x, y, s * 0.005 * (1 - v * v)); },
      (u, v) => { const [x, y] = at(u, v); return { w: wts(x), uv: [x, y, s, o.id] }; },
      { mirror: true, flip: s < 0, normal: (u, v) => { const [x, y] = at(u, v); return norm([0.24 * x * s, 0.1 * y * s + 0.3, s]); } });
  }
}

// Signed distance inside the rim minus the local border thickness.
function rimG(name, P) {
  const n = P.length;
  return `float ${name}(vec2 p){ vec3 v[${n}] = vec3[${n}](${P.map((p) => `vec3(${f(p[0])},${f(p[1])},${f(p[2])})`).join(',')});
  float d = 1e3, s = 1., th = 0.;
  for (int i=0, j=${n - 1}; i<${n}; j=i, i++) { vec2 e = v[j].xy-v[i].xy, w = p-v[i].xy; float t = clamp(dot(w,e)/max(dot(e,e),1e-9),0.,1.); vec2 b = w-e*t; float q = dot(b,b);
    if (q < d) { d = q; th = mix(v[i].z, v[j].z, t); }
    bvec3 c = bvec3(p.y>=v[i].y, p.y<v[j].y, e.x*w.y>e.y*w.x); if (all(c)||all(not(c))) s = -s; }
  return -s*sqrt(d) - th; }\n`;
}
const wingHead = (L, nm) => rimG(nm + 'R', L.rim) + polyG(nm + 'C', L.cell);
const wingCode = (L, nm, k) => `{
      float cell = ${nm}C(w);
      float vein = abs(cell) - .0045;
      ${L.cap ? `{ vec2 cd = ${v2(L.cap.dir[0], L.cap.dir[1])}; float al = dot(w, cd);
        float g = smoothstep(${f(L.cap.from)}, ${f(L.cap.to)}, al);
        float cp = min(${nm}C(w - cd*${f(L.cap.len)}*g), ${nm}C(w - cd*${f(L.cap.len * 0.5)}*g)) - ${f(L.cap.grow)}*g;
        vein = min(vein, max(cp, -cell)); }` : ''}
      float border = ${nm}R(w);
      // Round off the ends of the cells where veins meet the border.
      ink = cSmin(vein, border, ${f(k)});
      ${L.veins.map((v) => `{ float d = ${v.P.slice(1).map((p, i) => `cSeg(w, ${v2(...v.P[i])}, ${v2(...p)})`).reduce((a, b) => `min(${a}, ${b})`)};
        float t = clamp(length(w - ${v2(...v.a)})/${f(v.l)}, 0., 1.); ink = min(ink, cSmin(d - mix(.0042, .0062, t*t)*${f(v.w)}, border, ${f(k * v.k)})); }`).join('\n      ')}
      shade = (1.-smoothstep(0., .045, ink))*.4;
    }`;

function build(g) {
  wing(g, FW, { c: [0.4, 0.22], dy: 0, dz: 0.014, b0: 'fw0L', b1: 'fw1L', id: 1 });
  wing(g, HW, { c: [0.24, -0.2], dy: -0.01, dz: -0.014, b0: 'hw0L', b1: 'hw1L', id: 2, n: 80 });
  // Antennae with clubbed tips.
  const A = [ANT, [0.052, 0.84, 0.07], [0.085, 0.95, 0.085], [0.14, 1.03, 0.092], [0.185, 1.075, 0.092]];
  const R = curve([[0, 0.0085], [0.6, 0.0068], [0.78, 0.0075], [0.87, 0.015], [0.93, 0.019], [0.975, 0.014], [1, 0.002]]);
  g.tube(A, R, (u, v) => ({ w: [['an0L', 1 - smooth(0.3, 0.7, v)], ['an1L', smooth(0.3, 0.7, v)]], layer: 1 }), { seg: 28, nu: 8, mirror: true, up: [0, 0, 1] });
  // Legs.
  const LR = curve([[0, 0.03], [0.15, 0.047], [0.4, 0.054], [0.7, 0.047], [0.88, 0.036], [0.96, 0.022], [1, 0.003]]);
  g.tube([add(LEG, [0, 0.03, 0]), add(LEG, [0.012, -0.1, 0.012]), add(LEG, [0.03, -0.21, 0.008]), add(LEG, [0.042, -0.295, -0.005])], LR,
    (u, v) => ({ w: [['lg0L', 1 - smooth(0.35, 0.65, v)], ['lg1L', smooth(0.35, 0.65, v)]], layer: 0, ao: 0.65 + 0.35 * smooth(0.05, 0.35, v) }), { seg: 22, nu: 16, mirror: true, up: [0, 0, 1] });
  // Fangs.
  g.tube([add(NOSE, [0.028, -0.01, 0.008]), add(NOSE, [0.029, -0.028, 0.01]), add(NOSE, [0.03, -0.046, 0.008])], (t) => 0.012 * (1 - t * 0.92), () => ({ w: 'head', layer: 2 }), { seg: 4, nu: 8, mirror: true, up: [0, 0, 1] });
}

// ---------- animation ----------
function pose(ctx) {
  const { B, o, t, dt, mv, bat, k } = ctx;
  const st = ctx.st || (ctx.st = { ph: Math.random() * 6, a: new Spring(90, 6), b: new Spring(90, 6), l: new Spring(60, 6), py: 0, pz: 0, px: 0, kp: 0, turn: 0 });
  const dn = clamp(o.down, 0, 1), live = 1 - dn;
  st.ph += dt * (6.5 + mv * 3 + bat * 1.2 + o.beat * 6) * live;
  st.kp += dt * (2.4 + o.wag * 6);
  const ph = st.ph, amp = (0.36 + mv * 0.15 + o.beat * 0.12) * live * (1 - clamp(Math.max(o.fold, o.aux * 0.7), 0, 1) * 0.85);
  const fl = Math.sin(ph) + 0.15 * Math.sin(2 * ph), fl2 = Math.sin(ph - 0.8);
  const sh = o.shake * 0.005, sq = clamp(o.sq, -0.2, 0.2) * 0.6;
  ctx.pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  const drift = (Math.sin(t * 1.1) * 0.03 + Math.sin(t * 2.3) * 0.04 * mv) * live;
  const y = HOVER * (1 - dn) + o.y + o.hy + Math.sin(ph + 2.2) * (0.018 + mv * 0.015) * live;
  const pitch = o.tilt + o.lean * 0.7 + Math.sin(ph + 1) * 0.03 * live - dn * 1.5;
  // tCurl counts full turns; the kit fades it back out at the end of a clip, so hold it there.
  const tc = Math.max(0, o.tCurl);
  if (ctx.clip && k < 0.8 && tc > 0 && tc >= st.turn - 0.05) st.turn = tc;
  else if (st.turn > 0) { st.turn = Math.min(1, Math.max(tc, st.turn + dt * 2.5)); if (st.turn >= 1 && (!ctx.clip || tc < 0.01)) st.turn = 0; }
  const yaw = clamp(o.hyaw, -0.8, 0.8);
  turnAbout(ctx.pivot, [0, 0.45, 0], pitch, o.spin + st.turn * Math.PI * 2 + o.twist * 0.6 + yaw * 0.4, o.roll + o.side * 0.6 + drift, o.x + o.hx + drift + Math.sin(t * 71) * sh, y, o.z + o.hz - dn * 0.05);

  B.hips.position.copy(B.hips.userData.rest); B.hips.rotation.set(0, 0, 0); B.hips.scale.setScalar(1);
  B.head.rotation.set(clamp(o.hp, -0.5, 0.5), yaw * 0.45, o.hr * 0.85);
  B.head.scale.setScalar(1 + o.puff * 0.04);

  if (dt > 0) {
    const vy = clamp((y - st.py) / dt, -3, 3), vz = clamp((o.z + o.hz + pitch * 0.3 - st.pz) / dt, -3, 3), vx = clamp((o.roll + o.hyaw * 0.3 + o.x - st.px) / dt, -4, 4);
    st.a.v += (vy * 0.6 - vz) * dt * 10; st.b.v += vx * dt * 8; st.l.v += vz * dt * 10;
  }
  st.py = y; st.pz = o.z + o.hz + pitch * 0.3; st.px = o.roll + o.hyaw * 0.3 + o.x;
  const sa = clamp(st.a.step(0, dt), -0.4, 0.4), sb = clamp(st.b.step(0, dt), -0.4, 0.4), sl = clamp(st.l.step(0, dt), -0.5, 0.5);

  // Wings: positive sweep moves them backward.
  const base = lerp(0.32 + o.flap * 0.5 + o.fold * 0.75 - o.aux * 0.9, -0.12, dn);
  for (const [s, sg, up, fw] of [['L', 1, o.upL, o.fwL], ['R', -1, o.upR, o.fwR]]) {
    const sw = clamp(base + fl * amp, -0.75, 1.4), fwd = clamp(-sw, 0, 1), wrap = smooth(1, 1.7, o.aux) * live;
    // Slide the hinge outward as the wings come forward so they clear the body.
    for (const n of ['fw0', 'hw0']) { B[n + s].position.x += sg * fwd * 0.09 * live; B[n + s].position.z += fwd * 0.05 * live; }
    B['fw0' + s].rotation.set(wrap * 0.35, sg * sw, sg * (0.05 + o.aux2 * 0.3 - wrap * 0.4), 'YZX');
    B['fw1' + s].rotation.set(0, sg * (fl2 * amp * 0.45 - fwd * 0.4 * live - wrap * 0.6), 0, 'YZX');
    const fh = Math.sin(ph - 0.5), fh2 = Math.sin(ph - 1.3);
    B['hw0' + s].rotation.set(0, sg * clamp(base + 0.08 * live + fh * amp * 0.9, -0.7, 1.45), sg * (-o.aux2 * 0.2), 'YZX');
    B['hw1' + s].rotation.set(0, sg * (fh2 * amp * 0.4 - wrap * 0.5), 0, 'YZX');
    // antennae
    const tw = Math.sin(t * 2.3 + sg) * 0.05 * live;
    B['an0' + s].rotation.set(-o.ear * 0.3 + sa * 0.5 + fl2 * 0.04 * live + dn * -0.3, 0, -sg * (o.ear * 0.2 + dn * 0.4) + sb * 0.5 + tw);
    B['an1' + s].rotation.set(sa * 0.6 + Math.sin(ph - 1.6) * 0.06 * live, 0, sb * 0.6 + tw);
    // hands
    const wig = Math.sin(st.kp * 2.2 + sg * 1.5) * 0.25 * o.wag * live;
    B['hd' + s].rotation.set(-fw * 0.25 + wig * 0.3, sg * up * 0.2, sg * (up * 0.3 + wig * 0.8 + fl * 0.05 * live));
    B['hd' + s].position.z += fw * 0.006; B['hd' + s].position.y += up * 0.01;
    // legs
    const kick = Math.sin(st.kp + sg * 1.6) * (0.08 + o.wag * 0.25) * live;
    B['lg0' + s].rotation.set(0.15 * live + sl * 0.8 + kick + mv * 0.35 - o.fzL * 2 * (sg > 0 ? 1 : 0) - o.fzR * 2 * (sg < 0 ? 1 : 0), 0, sg * (0.05 + dn * 0.12 + o.fx));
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
  id: 'butterfree', size: 1.12, height: 1.12, hover: HOVER, radius: 0.55, center: 0.52, res: 0.005, tris: 9000, blend: 0.05, skinSoft: 0.035, aoReach: 0.08,
  base: { c: 0x8c7cb8, c2: 0x6c5c9a, lo: 0.25, hi: 0.72 },
  colors: {
    blue: { c: 0x6cc8ec, c2: 0x48a8dc, lo: 0, hi: 0.5, spec: 0.06 },
    ink: 0x262a36,
    white: 0xfbfbff,
    shade: 0xc8d0e8,
  },
  shiny: { base: { c: 0xa868c8, c2: 0x8448ac }, blue: { c: 0x68d8b0, c2: 0x40b48c }, ink: 0x3a1e40, white: 0xffbce2, shade: 0xe488c4 },
  shinyEyes: { color: 0x5cc850, color2: 0xa8ec78, color3: 0x2c8a3c },
  line: 0x2a2040, ao: 0xb0a8d0, glow: 0xe8d8ff,
  mouthAt: [0, 0.53, 0.19], mouthBone: 'head',
  build(S) {
    S.bone('hips', 'root', BODY);
    S.ball(BODY, [0.142, 0.135, 0.128]);
    S.ball(add(BODY, [0, -0.03, 0.01]), [0.132, 0.112, 0.124], { k: 0.04 });
    S.bone('head', 'hips', [0, 0.49, 0.01]);
    S.ball(H, HR, { k: 0.02 });
    S.both(() => S.ball(add(EYE, EYE_N, -0.048), [0.068, 0.092, 0.06], { dir: EYE_N, roll: 0.4, k: 0.012 }));
    S.gem(NOSE, [0.056, 0.031, 0.034], { color: 'blue', bone: 'head', nu: 20, seg: 12 });
    S.both(() => {
      S.bone('fw0L', 'hips', ROOT); S.bone('fw1L', 'fw0L', add(ROOT, [0.3, 0.1, 0]));
      S.bone('hw0L', 'hips', add(ROOT, [0, -0.03, -0.01])); S.bone('hw1L', 'hw0L', add(ROOT, [0.25, -0.15, -0.01]));
      S.bone('an0L', 'head', ANT); S.bone('an1L', 'an0L', [0.068, 0.895, 0.078]);
      S.bone('lg0L', 'hips', LEG); S.bone('lg1L', 'lg0L', add(LEG, [0.018, -0.15, 0.005]));
      S.bone('hdL', 'hips', add(HAND, [-0.005, 0, -0.025]));
    });
    S.shell({ res: 0.0035, tris: 2400, color: 'blue', group: 'hand' }, () => S.both(() => S.with({ bone: 'hdL' }, () => {
      S.ball(HAND, [0.034, 0.048, 0.036], { k: 0.01, rot: [0, 0.6, 0] });
      S.limb(add(HAND, [0.004, 0, -0.006]), add(HAND, [-0.03, 0.0, -0.07]), 0.03, 0.03, { k: 0.012 });
      for (const k of [-1, 0, 1]) S.tube([add(HAND, [-0.008, k * 0.025, 0.006]), add(HAND, [-0.032, k * 0.034 - 0.004, 0.026]), add(HAND, [-0.054 + Math.abs(k) * 0.01, k * 0.042 - 0.01, 0.036])], [0.017, 0.0155, 0.012], { k: 0.005 });
    })));
    S.eyes({ at: EYE, n: EYE_N, w: 0.001, h: 0.001, color: 0xf0505e, color2: 0xff9488, color3: 0xb02444, depth: 0.0001, blush: false });
  },
  attach(ctx) {
    once(ctx, (g, bi) => { const G = new Geo(bi); build(G); G.install(g); });
    extendSkin(ctx, 'butterfree', { outc: `if (gWing > 0.) outgoingLight = mix(outgoingLight, diffuseColor.rgb*max(dot(outgoingLight, vec3(.33)), .72)*1.05 + uFlash.rgb*uFlash.a, gWing*.6);` });
    return {};
  },
  glslHead: LIB + 'float gWing = 0.;\n' + wingHead(FW, 'wF') + wingHead(HW, 'wH'),
  glsl: /* glsl */`
  if (vK.w > .5) {
    vec2 w = vK.xy; float r = length(w), ink = 1., shade = 0.;
    if (vK.w < 1.5) ${wingCode(FW, 'wF', 0.06)} else ${wingCode(HW, 'wH', 0.035)}
    vec3 mem = mix(uPal[4], uPal[3], smoothstep(.05, .4, r));
    mem = mix(mem, uPal[4], shade);
    float k = kFill(ink);
    col = mix(mem, uPal[2], k);
    gWing = 1.-k; gSpec = 0.;
    gGlow = uFace.z*(.18 + .22*(.5+.5*sin(r*14.-uFace.w*9.)))*(1.-k);
  }`,
  glslFace: /* glsl */`{
    ${project(EYE, EYE_N)}
    if (ed > -.1 && length(e) < .16) {
      e = cRot(-.4)*e;
      vec2 er = vec2(.07, .096)*(1.+uEye2.z*.05);
      float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w);
      vec2 ee = e; ee.x *= 1. + .1*(e.y/er.y);
      float shape = cEll(ee, er);
      float ux = clamp(e.x/er.x, -1.2, 1.2), bow = max(1.-ux*ux, 0.), cy = -er.y*.2;
      float top = mix(er.y*1.15, cy, blink) - angry*(er.y*.55 - er.y*.5*ux)*(1.-blink) - bow*er.y*.15*blink;
      float bot = mix(-er.y*1.15, cy, blink) - bow*er.y*.15*blink + angry*er.y*.15*(1.-blink);
      float sp = max(happy, hurt);
      // Expressions are drawn over a dimmed compound eye so they read against the purple head.
      top = mix(top, er.y*1.15, sp); bot = mix(bot, -er.y*1.15, sp);
      float ap = max(shape, max(e.y-top, bot-e.y));
      float open = max(sp, 1.-smoothstep(.9,1.,blink));
      col = mix(col, uIris3*.5, kFill(shape)*(1.-open)*.45);
      col = mix(col, uIris3*.35, kFill(ap-.005)*open);
      float inside = kFill(ap)*open;
      float gy = e.y/er.y;
      vec3 ec = mix(uIris2, uIris, smoothstep(-.9,-.1,gy)); ec = mix(ec, uIris3, smoothstep(.1,1.,gy)*.8);
      ec = mix(ec, uIris3*.7, smoothstep(-.016,0.,shape)*.6);
      vec2 g = vec2(e.x*side, e.y) - vec2(uEye2.x, uEye2.y)*er*.12;
      float gl = max(kFill(cEll(g-vec2(er.x*.28, er.y*.38-angry*er.y*.35), vec2(er.x*.3, er.y*.26))), kFill(length(g-vec2(-er.x*.3,-er.y*.45))-er.x*.13))*(1.-sp);
      ec = mix(ec, vec3(1.), gl*.95);
      vec2 me = cRot(.4)*e + vec2(.004, -.004);
      float mark = max(kFill(kHappy(me, er.x*.66, .01))*happy, kFill(kHurt(me, er.x*.66, .0105))*hurt);
      ec = mix(ec, mix(uIris3*.8, uIris, .35), sp);
      ec = mix(ec, vec3(1.,.96,.92), mark);
      col = mix(col, ec, inside); gEye = inside*.8; gGlint = gl*inside;
      float shut = kFill(max(abs(e.y-(cy-bow*er.y*.15))-.007*(.4+.6*bow), abs(e.x)-er.x*.95))*smoothstep(.8,.95,blink)*(1.-sp);
      col = mix(col, uIris2, shut);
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
      happy: clip(1.4, [[0, {}], [0.12, { ...joy, y: -0.06, sq: 0.1 }, 'out'], [0.3, { ...joy, y: 0.16, roll: 0.2, tCurl: 0.5 }, 'out'], [0.5, { ...joy, y: 0.06, tCurl: 1 }], [0.68, { ...joy, y: 0.16, roll: -0.2, tCurl: 1, hr: 0.2 }, 'out'], [0.85, { ...joy, y: 0, tCurl: 1 }], [1, { tCurl: 1 }]]),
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
