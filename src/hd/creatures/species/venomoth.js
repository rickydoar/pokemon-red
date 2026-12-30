// Venomoth: a lavender moth with a three-pronged crest, big pale eyes, a zigzag-banded
// abdomen and broad veined wings.
import * as THREE from 'three';
import { mon, K, A, add, norm, path, on, chain, toward, tube, taper, HEAD, Sway, body, rot, AX, ground, stance, strikeClips, clipSet, clip, clamp, lerp, smooth, f, v2, project } from '../families/victreebel.js';

const HOVER = 0.16;
const H = [0, 0.56, 0.08];
const THORAX = [0, 0.5, -0.02];
const ROOT = [0.05, 0.53, -0.06];
const EYE = add(H, [0.08, 0.012, 0.064]), EYE_R = 0.062, EYE_N = norm([0.5, 0.04, 0.86]);
const EYE_AT = add(EYE, EYE_N, EYE_R);

// ---------- abdomen ----------
const ABD = path([add(THORAX, [0, 0.04, 0.04]), [0, 0.46, -0.05], [0, 0.36, -0.11], [0, 0.25, -0.15], [0, 0.14, -0.17]]);
const abd = chain('ab', ABD, [0.1, 0.45, 0.72], 0.15);
const abdR = (t) => 0.135 * Math.pow(Math.sin(Math.PI * clamp(0.12 + t * 0.88, 0, 1)), 0.62) * (t < 0.1 ? Math.sqrt(t / 0.1) : 1) * (1 + 0.03 * Math.sin(t * 3.6 * Math.PI * 2 - 2));

// ---------- wings ----------
// Outlines in a 2D frame: x outward, y up.
const loop = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.5);
const FW = {
  c: loop([[-0.03, 0.04], [0.06, 0.15], [0.18, 0.28], [0.33, 0.4], [0.48, 0.49], [0.62, 0.55], [0.72, 0.57], [0.785, 0.55], [0.81, 0.495], [0.8, 0.42], [0.755, 0.34], [0.7, 0.275], [0.67, 0.21], [0.665, 0.14], [0.65, 0.07], [0.6, 0.015], [0.5, -0.02], [0.36, -0.04], [0.2, -0.045], [0.08, -0.04], [-0.03, -0.03]]),
  o: [0.38, 0.2],
  veins: [
    [[0.0, 0.03], [0.12, 0.17], [0.3, 0.33], [0.5, 0.465], [0.66, 0.53], [0.8, 0.545]],
    [[0.0, 0.015], [0.14, 0.13], [0.3, 0.25], [0.48, 0.36], [0.64, 0.43], [0.82, 0.475]],
    [[0.42, 0.325], [0.54, 0.355], [0.66, 0.365], [0.8, 0.36]],
    [[0.0, 0.0], [0.16, 0.08], [0.34, 0.16], [0.52, 0.225], [0.72, 0.265]],
    [[0.0, -0.012], [0.18, 0.05], [0.36, 0.11], [0.52, 0.15], [0.7, 0.15]],
    [[0.36, 0.11], [0.48, 0.1], [0.57, 0.06], [0.64, -0.01]],
  ],
};
const HW = {
  c: loop([[-0.03, 0.02], [0.12, 0.0], [0.26, -0.03], [0.37, -0.07], [0.43, -0.13], [0.435, -0.19], [0.41, -0.24], [0.42, -0.28], [0.455, -0.32], [0.45, -0.36], [0.41, -0.37], [0.375, -0.34], [0.355, -0.3], [0.32, -0.295], [0.27, -0.32], [0.2, -0.315], [0.13, -0.27], [0.07, -0.19], [0.02, -0.1], [-0.03, -0.04]]),
  o: [0.22, -0.15],
  veins: [
    [[0.0, -0.01], [0.15, -0.05], [0.3, -0.1], [0.45, -0.16]],
    [[0.0, -0.02], [0.14, -0.1], [0.28, -0.19], [0.38, -0.28], [0.44, -0.36]],
    [[0.0, -0.03], [0.1, -0.13], [0.18, -0.23], [0.25, -0.34]],
    [[0.0, -0.04], [0.06, -0.14], [0.12, -0.28]],
  ],
};
const WS = 0.92;

function wing(G, W, o) {
  const n = o.n, O = [];
  for (let i = 0; i <= n; i++) { const p = W.c.getPoint((i % n) / n); O.push([p.x, p.y]); }
  const at = (u, v) => { const [x, y] = O[Math.round(u * n)]; return [lerp(W.o[0], x, v), lerp(W.o[1], y, v)]; };
  const camber = (x, y) => -0.14 * (x * x + y * y * 0.5);
  const wts = (x) => { const t = smooth(0.15, 0.55, x); return [[o.b0, 1 - t], [o.b1, t]]; };
  for (const s of [1, -1]) {
    G.grid(n, 5, (u, v) => { const [x, y] = at(u, v); return [ROOT[0] + x * WS, ROOT[1] + y * WS + o.dy, ROOT[2] + o.dz + camber(x, y) + s * 0.006 * (1 - v * v)]; },
      (u, v) => { const [x, y] = at(u, v); return { w: wts(x), uv: [x, y, v, o.kind] }; },
      { mirror: true, flip: s < 0, normal: (u, v) => { const [x, y] = at(u, v); return norm([0.28 * x * s, 0.14 * y * s + 0.3, s]); } });
  }
}
const veinCode = (W) => W.veins.map((pts) => {
  const P = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getSpacedPoints(6);
  return `vd = min(vd, ${P.slice(1).map((p, i) => `cSeg(w, ${v2(P[i].x, P[i].y)}, ${v2(p.x, p.y)})`).reduce((a, b) => `min(${a}, ${b})`)});`;
}).join('\n      ');

// ---------- legs ----------
const LEGS = [0, 1, 2].map((i) => {
  const z = 0.115 - i * 0.028, y = 0.515 - i * 0.008, x = 0.1 + i * 0.006;
  return path([[0.06, y + 0.02, z - 0.05], [x, y + 0.0, z - 0.02], [x + 0.004, y - 0.035, z + 0.005], [x - 0.018, y - 0.062, z + 0.028], [x - 0.05, y - 0.07, z + 0.04]]);
});
const CREST = path([add(H, [0, 0.03, 0.06]), add(H, [0, 0.12, 0.05]), add(H, [0, 0.23, 0.03]), add(H, [0, 0.33, 0.0]), add(H, [0, 0.4, -0.035])]);
const PRONG = path([add(H, [0.03, 0.03, 0.035]), add(H, [0.07, 0.11, 0.03]), add(H, [0.115, 0.19, 0.01]), add(H, [0.155, 0.26, -0.015])]);

function build(S) {
  S.bone('hips', 'root', THORAX);
  S.ball(THORAX, [0.08, 0.08, 0.085]);
  S.bone('head', 'hips', [0, 0.52, 0.03]);
  S.ball(H, [0.108, 0.1, 0.1], { k: 0.05 });
  S.ball(add(H, [0, -0.04, 0.005]), [0.09, 0.07, 0.085], { k: 0.03 });
  // central ridge running down into the snout
  S.tube([add(H, [0, 0.14, 0.046]), add(H, [0, 0.09, 0.058]), add(H, [0, 0.03, 0.1]), add(H, [0, -0.035, 0.115]), add(H, [0, -0.085, 0.108])], [0.024, 0.041, 0.032, 0.025, 0.011], { k: 0.025 });
  S.bone('cr0', 'head', add(H, [0, 0.07, 0.05]));
  S.bone('cr1', 'cr0', on(CREST, 0.5));
  S.both(() => {
    S.limb(add(H, [0.04, 0.05, 0.033]), add(H, [0.07, 0.11, 0.03]), 0.04, 0.022, { k: 0.03, bone: 'head' });
    S.bone('fw0L', 'hips', ROOT); S.bone('fw1L', 'fw0L', add(ROOT, [0.32, 0.15, -0.01]));
    S.bone('hw0L', 'hips', add(ROOT, [0, -0.03, -0.01])); S.bone('hw1L', 'hw0L', add(ROOT, [0.25, -0.14, -0.02]));
    S.bone('lgL', 'hips', [0.07, 0.52, 0.05]);
  });
  abd.bones(S, 'hips');
}

function mesh(G) {
  wing(G, FW, { n: 84, dy: 0, dz: 0.014, b0: 'fw0L', b1: 'fw1L', kind: K.WING });
  wing(G, HW, { n: 72, dy: -0.01, dz: -0.014, b0: 'hw0L', b1: 'hw1L', kind: K.HIND });
  // abdomen with its angle stored for the zigzag bands
  const nv = 26, nu = 24;
  const F = []; for (let j = 0; j <= nv; j++) { const t = j / nv, T = ABD.getTangentAt(Math.min(t, 0.999)); F.push([ABD.getPointAt(t), new THREE.Vector3().crossVectors(T, AX)]); }
  G.grid(nu, nv, (u, v) => { const [C, U] = F[Math.round(v * nv)], a = u * Math.PI * 2, r = v >= 1 ? 0 : abdR(v); return A(C.clone().addScaledVector(AX, Math.sin(a) * r).addScaledVector(U, Math.cos(a) * r * 0.95)); },
    (u, v) => ({ w: toward(abd.w(v), 'hips', 1 - smooth(0.05, 0.25, v)), uv: [u, v, 0, K.FUZZ], ao: 0.7 + 0.3 * smooth(0.1, 0.35, v) }), { wrap: true, flip: true, cap1: true });
  // eyes
  G.ball(EYE, [EYE_R, EYE_R, EYE_R], () => ({ w: 'head', uv: [0, 0, 0, K.EYE] }), { nu: 22, seg: 14, mirror: true });
  // fangs
  const f0 = add(H, [0.03, -0.055, 0.092]);
  tube(G, path([f0, add(f0, [0.004, -0.028, 0.012]), add(f0, [-0.003, -0.055, 0.012])]), (t) => 0.013 * (1 - t) ** 0.7 + 0.001, 'head', { seg: 6, nu: 8, kind: K.TOOTH, mirror: true });
  for (const L of LEGS) tube(G, L, taper([[0, 0.012], [0.5, 0.0115], [1, 0.007]], 0, 0.15), 'lgL', { seg: 10, nu: 8, kind: K.LEG, mirror: true });
  const horn = (r) => (t) => { const k = r * (1 - t) ** 0.85 + 0.0015; return [k * (t > 0.98 ? 0.3 : 1), k * 0.8 * (t > 0.98 ? 0.3 : 1)]; };
  tube(G, CREST, horn(0.05), (t) => toward(toward([['cr0', 1]], 'cr1', smooth(0.35, 0.65, t)), 'head', 1 - smooth(0.05, 0.3, t)), { seg: 16, nu: 12, kind: 0, up: [0, 0, 1] });
  tube(G, PRONG, horn(0.04), (t) => toward([['cr0', 1]], 'head', 1 - smooth(0.05, 0.35, t)), { seg: 12, nu: 10, kind: 0, up: [0, 0, 1], mirror: true });
}

// ---------- animation ----------
function rig(ctx) {
  const { B } = ctx;
  const sway = new Sway(B, abd.names, { amp: 0.8 });
  const crest = new Sway(B, ['cr0', 'cr1'], { amp: 0.5, k: 120 });
  let ph = Math.random() * 6, kp = 0, spin = 0;
  return (c) => {
    const { o, t, dt, mv, bat, k } = c, dn = clamp(o.down, 0, 1), live = 1 - dn;
    ph += dt * (7 + mv * 3 + bat * 1.2 + o.beat * 6) * live; kp += dt * (2.4 + o.wag * 6);
    const amp = (0.34 + mv * 0.15 + o.beat * 0.12) * live * (1 - clamp(Math.max(o.fold, o.aux * 0.7), 0, 1) * 0.85);
    const fl = Math.sin(ph) + 0.15 * Math.sin(2 * ph), fl2 = Math.sin(ph - 0.8);
    // tCurl counts full turns; hold it while the clip fades out.
    const tc = Math.max(0, o.tCurl);
    if (c.clip && k < 0.8 && tc > 0 && tc >= spin - 0.05) spin = tc;
    else if (spin > 0) { spin = Math.min(1, Math.max(tc, spin + dt * 2.5)); if (spin >= 1 && (!c.clip || tc < 0.01)) spin = 0; }
    const yaw = clamp(o.hyaw, -0.8, 0.8), drift = (Math.sin(t * 1.1) * 0.03 + Math.sin(t * 2.3) * 0.04 * mv) * live;
    body(c, [0, 0.48, 0], { x: o.hx + drift, y: HOVER * live + o.hy + Math.sin(ph + 2.2) * (0.018 + mv * 0.015) * live, z: o.hz, rx: o.lean * 0.7 + Math.sin(ph + 1) * 0.03 * live - dn * 1.45, ry: spin * Math.PI * 2 + o.twist * 0.6 + yaw * 0.4, rz: o.side * 0.6 + drift, k: 0.6 });
    rot(B.head, clamp(o.hp, -0.5, 0.5), yaw * 0.45, o.hr * 0.85);
    B.head.scale.setScalar(1 + o.puff * 0.04);
    const base = lerp(0.3 + o.flap * 0.5 + o.fold * 0.75 - o.aux * 0.9, 0.25, dn);
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      const sw = clamp(base + fl * amp, -0.75, 1.4), fwd = clamp(-sw, 0, 1), wrap = smooth(1, 1.7, o.aux) * live;
      for (const n of ['fw0', 'hw0']) { B[n + s].position.x += sg * fwd * 0.07 * live; B[n + s].position.z += fwd * 0.05 * live; }
      B['fw0' + s].rotation.set(wrap * 0.35, sg * sw, sg * (0.03 + o.aux2 * 0.3 - wrap * 0.4), 'YZX');
      B['fw1' + s].rotation.set(0, sg * (fl2 * amp * 0.45 - fwd * 0.4 * live - wrap * 0.6), 0, 'YZX');
      B['hw0' + s].rotation.set(0, sg * clamp(base + 0.08 * live + Math.sin(ph - 0.5) * amp * 0.9, -0.7, 1.45), sg * (-o.aux2 * 0.2), 'YZX');
      B['hw1' + s].rotation.set(0, sg * (Math.sin(ph - 1.3) * amp * 0.4 - wrap * 0.5), 0, 'YZX');
      const up = o['up' + s], fw = o['fw' + s], wig = Math.sin(kp * 2.2 + sg * 1.5) * (0.04 + 0.2 * o.wag) * live;
      B['lg' + s].rotation.set(-fw * 0.3 + wig * 0.5, sg * up * 0.25, sg * (up * 0.25 + wig + dn * 0.3));
    }
    sway.pose(c, -o.lean * 0.3 + mv * 0.3 - o.tLift * 0.5 + Math.sin(ph - 1.5) * 0.06 * live + dn * 0.5, 0, 0);
    crest.pose(c, -o.ear * 0.15, 0, 0);
    ground(c, smooth(0.7, 1, dn), 0.004);
  };
}

// flap: sweep wings back. fold: close behind. aux: sweep forward. aux2: spread. beat: faster flapping.
const proud = { y: 0.05, lean: -0.2, hp: -0.15, angry: 0.8, beat: 1, aux2: 0.8, up: 1, fw: 0.4, ear: 0.6, wag: 0.6 };
const wind = { z: -0.14, y: 0.08, lean: -0.45, hp: 0.15, sq: 0.06, angry: 1, flap: 1, up: 0.5, fw: -0.4, ear: -0.6, tLift: 0.6 };
const strike = { z: 0.25, y: -0.06, lean: 0.7, hp: -0.2, sq: -0.06, angry: 1, aux: 0.9, up: 0.4, fw: 1.2, ear: 0.4, tLift: -0.5 };
const inhale = { z: -0.08, y: 0.08, lean: -0.35, hp: -0.2, angry: 0.8, flap: 1.2, glow: 0.5, up: 0.8, ear: -0.4, puff: 1 };
const exhale = { z: 0.1, lean: 0.3, hp: -0.15, angry: 1, aux: 0.6, beat: 1, glow: 0.8, up: 0.6, fw: 1, ear: 0.5, shake: 0.3 };
const hit = { z: -0.12, y: -0.03, lean: -0.4, hp: -0.1, hr: 0.25, roll: 0.15, sq: 0.08, hurt: 1, flap: 0.8, up: 1, fw: 0.5, ear: -1 };
const joy = { happy: 1, beat: 1.2, up: 1.2, fw: 0.3, wag: 1.5, ear: 0.7, hp: -0.15, aux2: 0.5 };
const ko = { down: 1, blink: 1, up: 0.8, hr: 0.2, ear: -1 };
const guard = { z: -0.04, lean: 0.2, hp: 0.25, sq: 0.06, aux: 1.7, angry: 0.8, blink: 0.4, fw: 1, ear: -0.8, glow: 0.3 };
const charge = { lean: 0.15, hp: 0.1, sq: 0.06, angry: 1, glow: 0.5, shake: 0.4, beat: 1, fw: 0.8, up: 0.3, aux2: 0.5 };

const code = /* glsl */`
  float kind = vK.w;
  gSpec = .03;
  if (kind > 6.5 && kind < 8.5) {
    vec2 w = vK.xy; float r = length(w), vd = 1.;
    if (kind < 7.5) { ${veinCode(FW)} } else { ${veinCode(HW)} }
    vec3 mem = pal(1, smoothstep(.05, .55, r));
    if (kind > 7.5) mem *= .95;
    // soft shading beside each vein and a paler rim
    mem = mix(mem, uPal[2], (1.-smoothstep(0., .03, vd))*.18);
    mem = mix(mem, uPal[3], smoothstep(.8, 1., vK.z)*.35);
    float dust = texture2D(uNoise, w*1.7).r;
    mem *= .96 + .08*dust;
    float ink = kFill(vd - mix(.0045, .0028, smoothstep(.1,.7,r)))*smoothstep(.02,.1,r);
    col = mix(mem, uPal[2], ink*.85);
    gSoft = .55; gSpec = 0.;
    gGlow = uFace.z*(.2 + .25*(.5+.5*sin(r*14.-uFace.w*9.)))*(1.-ink);
  } else if (kind > 8.5 && kind < 9.5) {
    float u = vK.x, v = vK.y;
    float zz = abs(fract(u*12.)-.5)*2.;
    float b = (v - .1)*3.8 + zz*.2;
    float fb = fract(b);
    vec3 fc = pal(4, smoothstep(.0,.8,fb));
    fc = mix(fc, uPal[4], (1.-smoothstep(.1,.3,v))*.6);
    float ln = abs(fb-.5); ln = (.5-ln)/3.8;
    float on = smoothstep(.15,.25,v)*(1.-smoothstep(.85,.95,v));
    col = mix(fc, uPal[5], kFill(ln-.0045)*on*.9);
    gSpec = 0.;
  } else if (kind > 9.5) {
    col = mix(uPal[6]*.8, uPal[6], smoothstep(0.,.5,vK.x)); gIn = .3; gSpec = .05;
  } else if (kind > 3.5 && kind < 4.5) {
    col = vec3(.97,.96,.94); gIn = .5;
  } else if (kind > 5.5 && kind < 6.5) {
    ${project(EYE_AT, EYE_N)}
    float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w)*(1.-happy);
    const float R = ${f(EYE_R)};
    vec2 en = e/R; float ux = clamp(en.x,-1.,1.), bow = max(1.-ux*ux,0.);
    vec3 lidc = uPal[0]*.92;
    vec3 ec = mix(uIris2, uIris, smoothstep(-.8,.6,en.y));
    ec = mix(ec, uIris3, smoothstep(.55,1.,length(en))*.7);
    vec2 pp = e - vec2(-.1, -.04)*R - vec2(uEye2.x*side, uEye2.y)*R*.14;
    float pr = R*.58*(1.-uEye2.z*.25)*uEye2.w;
    ec = mix(ec, vec3(.012,.012,.02), kFill(length(pp)-pr));
    vec2 g = vec2(pp.x*side, pp.y);
    float gl = max(kFill(length(g-vec2(-pr*.4, pr*.5))-pr*.36), kFill(length(g-vec2(pr*.4,-pr*.45))-pr*.14));
    ec = mix(ec, vec3(1.), gl);
    float sp = max(happy, hurt);
    float cy = -.2*R - bow*.12*R;
    float top = mix(1.2*R, cy, blink) - angry*(.62*R - .55*R*ux)*(1.-blink);
    float bot = mix(-1.2*R, cy, blink) + angry*.15*R*(1.-blink);
    float ap = max(e.y-top, bot-e.y);
    if (ed < -.06) ap = 1.;
    float open = kFill(ap)*(1.-smoothstep(.9,1.,blink))*(1.-sp);
    col = mix(lidc, ec, open);
    col = mix(col, uLine, kFill(abs(ap)-.0035)*(1.-sp)*step(-.06, ed)*(1.-smoothstep(.9,1.,blink))*.8);
    gEye = open*.9; gGlint = gl*open; gSpec = 0.;
    float shut = kFill(max(abs(e.y-cy)-.005*(.4+.6*bow), abs(e.x)-R*.85))*smoothstep(.8,.95,blink)*(1.-sp);
    float mk = max(shut, max(kFill(kHappy(e, R*.62, .0065))*happy, kFill(kHurt(e, R*.6, .0065))*hurt))*step(-.06, ed);
    col = mix(col, uLine*.6, mk);
  }`;

export default mon({
  id: 'venomoth', keep: true, size: 1.4, height: 1.05, hover: HOVER, radius: 0.55, center: 0.55, res: 0.004, tris: 4000, blend: 0.03, skinSoft: 0.03, aoReach: 0.08,
  base: { c: 0xa898d0, c2: 0x8474b4, lo: 0.45, hi: 0.9 },
  colors: {
    wing: { c: 0xd4c4ec, c2: 0xb09ad4 },
    vein: 0x7a68a8,
    rim: 0xece4f8,
    fuzz: { c: 0xe4dcea, c2: 0xb8acc8 },
    band: 0x7c7090,
    leg: 0xf6f2f4,
  },
  shiny: { base: { c: 0x5aa8f0, c2: 0x3a80d8 }, wing: { c: 0xa8d8f8, c2: 0x70b0ec }, vein: 0x3a70b8, rim: 0xd8f0ff, fuzz: { c: 0xe0e4f0, c2: 0xb0b8d0 }, band: 0x6a7490 },
  eyes: { color: 0xa8c8e8, color2: 0xd8ecf8, color3: 0x6a88c0 },
  shinyEyes: { color: 0xc8d8f0, color2: 0xf0f4ff, color3: 0x8090c0 },
  line: 0x2a2040, ao: 0xb0a8d0, glow: 0xe0b0ff,
  mouthAt: add(H, [0, -0.08, 0.16]), mouthBone: 'head',
  build, mesh, rig,
  glslHead: HEAD, glsl: code,
  anim: {
    plan: 'flyer', fall: 'none', bob: 0.04, energy: 0.5,
    battle: stance({ lean: 0.12, hp: -0.08, angry: 0.5, beat: 0.3, up: 0.3, fw: 0.5 }),
    windup: stance(wind), strike: stance({ ...strike, aux: 0.3 }),
    ...clipSet({
      intro: clip(1.3, [[0, { y: -0.1, fold: 1, sq: 0.12, blink: 1, hp: 0.3, ear: -0.6 }], [0.15, { y: -0.12, fold: 1, sq: 0.1, hp: 0.2 }], [0.45, { y: 0.18, tCurl: 1, beat: 1, aux2: 0.5, up: 1, ear: 0.6, wide: 1 }, 'out'], [0.6, { ...proud, tCurl: 1 }, 'back'], [0.82, { ...proud, tCurl: 1 }], [1, { tCurl: 1 }]]),
      charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.8, { ...charge, glow: 1, shake: 1, beat: 1.5, y: 0.05 }], [1, {}]]),
      hit: clip(0.6, [[0, { ...hit, sq: 0.15 }], [0.2, hit, 'out'], [0.55, { z: -0.04, lean: 0.1, hp: 0.1, angry: 0.6, blink: 0.4, beat: 1 }], [1, {}]], { scaled: true }),
      faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.7, blink: 0.5, roll: 0.25 }, 'out'], [0.45, { ...ko, down: 0.25, roll: -0.2, hp: 0.3 }], [0.78, ko, 'in'], [0.88, { ...ko, y: 0.05 }, 'out'], [1, ko]], { hold: true }),
      guard: clip(0.9, [[0, {}], [0.2, guard, 'back'], [0.75, { ...guard, glow: 0 }], [1, {}]]),
      happy: clip(1.4, [[0, {}], [0.12, { ...joy, y: -0.06, sq: 0.1 }, 'out'], [0.3, { ...joy, y: 0.16, roll: 0.2, tCurl: 0.5 }, 'out'], [0.5, { ...joy, y: 0.06, tCurl: 1 }], [0.68, { ...joy, y: 0.16, roll: -0.2, tCurl: 1, hr: 0.2 }, 'out'], [0.85, { ...joy, y: 0, tCurl: 1 }], [1, { tCurl: 1 }]]),
      taunt: clip(1.2, [[0, {}], [0.2, { x: 0.1, y: 0.08, roll: -0.25, hr: 0.25, angry: 0.5, beat: 1, upL: 1.2, fwL: 1, wag: 1 }, 'back'], [0.42, { x: -0.1, y: 0.1, roll: 0.25, hr: -0.25, angry: 0.5, beat: 1, upR: 1.2, fwR: 1, wag: 1 }], [0.64, { x: 0.08, y: 0.06, roll: -0.2, hr: 0.2, angry: 0.5, beat: 1, up: 1, wag: 1, aux2: 0.6 }], [0.82, { angry: 0.5, beat: 0.5 }], [1, {}]]),
    }, strikeClips('attack', 0.75, 0.55, [[0.3, wind, 'out']], [[0.46, strike, 'snap'], [0.68, { ...strike, z: 0.14, aux: 0.1 }]]),
    strikeClips('shoot', 1.0, 0.8, [[0.28, inhale, 'out']], [[0.4, exhale, 'snap'], [0.52, { ...exhale, flap: 0.8, aux: 0 }], [0.64, exhale], [0.8, { ...exhale, z: 0.06, flap: 0.5, aux: 0 }]])),
    fidgets: [
      clip(2.4, [[0, {}], [0.2, { hyaw: 0.6, hr: 0.2 }], [0.45, { hyaw: 0.6, hr: 0.2 }], [0.65, { hyaw: -0.5, hr: -0.15 }], [0.85, { hyaw: -0.5, hr: -0.1 }], [1, {}]]),
      clip(2.2, [[0, {}], [0.15, { y: -0.05, sq: 0.06 }], [0.8, { y: 0.12, tCurl: 1, beat: 1, happy: 1, up: 0.8, wag: 1 }], [1, { tCurl: 1 }]]),
      // shake off a puff of scales
      clip(1.8, [[0, {}], [0.2, { beat: 1.5, shake: 0.8, glow: 0.4, blink: 0.6, aux2: 0.6 }], [0.7, { beat: 1.5, shake: 0.8, glow: 0.5, blink: 0.6, aux2: 0.6, y: 0.05 }], [1, {}]]),
    ],
  },
});
