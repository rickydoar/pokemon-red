// Scyther: a lean green mantis warrior with twin scythe blades and buzzing wings.
import * as THREE from 'three';
import { add, sub, mul, mix, len, norm, cross, V, f, v3, clamp, lerp, damp, smooth, curve, spline, spline2, frame, mouthModel, ground, Spring, aimQ, relTo, Limb, arm, clipSet, capsule, clearBlade, trails, make } from '../families/scyther.js';
import { field } from '../families/sandshrew.js';

// ---------- proportions (model units, about 1 tall) ----------
const HIPS = [0, 0.47, 0], WAIST = [0, 0.53, 0.005], CHEST = [0, 0.6, 0.012], NECK = [0, 0.725, 0.015], HEAD = [0, 0.795, 0.035];
const HC = [0, 0.862, 0.045], HS = 1.18; // skull center and scale
const h = (x, y, z) => [HC[0] + x * HS, HC[1] + y * HS, HC[2] + z * HS];
const SH = [0.128, 0.685, 0.012], EL = [0.245, 0.615, -0.02], WR = [0.28, 0.575, 0.115];
const HIP = [0.075, 0.455, 0.0], KNEE = [0.17, 0.365, 0.085], HOCK = [0.205, 0.26, -0.035], FOOT = [0.23, 0.03, 0.055];
const AB = [[0, 0.535, 0.0], [0, 0.475, -0.005], [0, 0.405, -0.02], [0, 0.335, -0.05], [0, 0.275, -0.09]];
const W0 = [0.035, 0.695, -0.055], W1 = [0.035, 0.655, -0.06];
const SEGS = 3.4;

const K = { green: 1, cream: 2, blade: 3, claw: 4, wing: 5, boot: 6, dark: 7 };

// ---------- blade outline: x toward the cutting edge, y from root to tip ----------
const BS = 1.15;
const bs = (pts) => spline2(pts.map(([x, y]) => [x * BS, y * BS]));
const SPINE = bs([[-0.016, -0.01], [-0.028, 0.05], [-0.056, 0.11], [-0.094, 0.165], [-0.112, 0.22], [-0.106, 0.28], [-0.076, 0.335], [-0.034, 0.378], [0.012, 0.4]]);
const EDGE = bs([[0.016, -0.01], [0.022, 0.04], [0.04, 0.085], [0.07, 0.118], [0.056, 0.142], [0.034, 0.185], [0.018, 0.24], [0.01, 0.3], [0.008, 0.355], [0.01, 0.4]]);
const bladeAt = (t, u) => { const a = SPINE(t), b = EDGE(t); return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; };
// Bind orientation of the left blade.
const BD = norm([0.15, -0.75, 0.65]), BE = norm([0, -0.6, -0.75]);
const BQ = aimQ(new THREE.Quaternion(), V(BD), V(BE));
const bladeW = (x, y, z) => add(WR, new THREE.Vector3(x, y, z).applyQuaternion(BQ).toArray());
const PROBES = [[0.08, 0.5, 0.03], [0.25, 0.5, 0.04], [0.33, 1, 0.015], [0.45, 0.1, 0.025], [0.5, 0.6, 0.035], [0.65, 0.15, 0.025], [0.68, 0.85, 0.02], [0.82, 0.5, 0.022], [0.97, 0.5, 0.012]]
  .map(([t, u, r]) => [...bladeAt(t, u), 0, r]);
const THIN = PROBES.map(([x, y, z, r]) => [x, y, z, r * 0.6]);

// ---------- face ----------
const MOUTH = mouthModel({ cz: HC[2] + 0.02 * HS, sx: 1.15, y: HC[1] - 0.05 * HS, rise: 0.016, hook: 0.006, end: 1.5, band: 0.004, hold: 0.5, z0: HC[2] - 0.015, z1: HC[2] + 0.04 });
const JAW = h(0, -0.035, -0.005);

function build(S, def) {
  S.bone('hips', 'root', HIPS);
  S.bone('waist', 'hips', WAIST);
  S.bone('chest', 'waist', CHEST);
  S.bone('neck', 'chest', NECK);
  S.bone('head', 'neck', HEAD);
  S.bone('jaw', 'head', JAW);
  S.bone('ab0', 'hips', AB[1]); S.bone('ab1', 'ab0', AB[2]);

  // thorax
  S.with({ group: 'trunk', bone: 'chest' }, () => {
    S.ball([0, 0.665, 0.015], [0.105, 0.085, 0.078]);
    S.ball([0, 0.63, 0.02], [0.08, 0.062, 0.066], { k: 0.03 });
    S.limb([0, 0.64, 0.015], [0, 0.58, 0.01], 0.066, 0.038, { k: 0.03 });
    S.ball([0, 0.68, -0.035], [0.068, 0.065, 0.045], { k: 0.03 }); // back plate
    S.both(() => S.ball([0.05, 0.675, 0.045], [0.055, 0.06, 0.048], { k: 0.025 }));
  });

  // abdomen: overlapping plates tapering to a point
  S.shell({ res: 0.004, tris: 2800, group: 'trunk', color: 'abd' }, () => {
    const sp = spline(AB), R = curve([[0, 0.04], [0.15, 0.09], [0.32, 0.112], [0.5, 0.108], [0.7, 0.085], [0.88, 0.05], [1, 0.016]]);
    const n = 36;
    for (let i = 0; i <= n; i++) {
      const t = i / n, seg = (t * SEGS + 0.2) % 1, lip = 0.95 + 0.07 * smooth(0.0, 0.8, seg) - 0.05 * smooth(0.85, 1, seg);
      const r = R(t) * lerp(1, lip, smooth(0.1, 0.25, t) * (1 - smooth(0.8, 0.9, t))), d = norm(sub(sp(Math.min(1, t + 0.03)), sp(Math.max(0, t - 0.03))));
      S.ball(sp(t), [r, r * 0.92, Math.max(0.018, r * 0.4)], { dir: d, up: [0, 0, 1], k: 0.012, bone: t < 0.3 ? 'hips' : t < 0.6 ? 'ab0' : 'ab1' });
    }
  });

  // head
  const r = (x) => x * HS, rr = (a) => a.map(r);
  S.shell({ res: 0.0034, tris: 6000 }, () => S.with({ bone: 'head' }, () => {
    S.ball(h(0, 0.008, -0.012), rr([0.084, 0.062, 0.076]));
    // wedge-shaped snout
    S.limb(h(0, 0.0, 0.005), h(0, -0.036, 0.112), r(0.078), r(0.027), { k: 0.03, flat: 0.74 });
    S.limb(h(0, 0.035, 0.015), h(0, -0.018, 0.11), r(0.044), r(0.017), { k: 0.025 });
    S.ball(h(0, -0.037, 0.113), rr([0.028, 0.022, 0.024]), { k: 0.02 });
    // lower jaw
    S.limb(h(0, -0.04, -0.005), h(0, -0.062, 0.096), r(0.06), r(0.02), { k: 0.02, flat: 0.62 });
    // crown crest
    S.tube([h(0, 0.02, 0.04), h(0, 0.058, 0.0), h(0, 0.092, -0.05), h(0, 0.118, -0.108)], rr([0.05, 0.04, 0.024, 0.005]), { k: 0.035, flat: 0.6, up: [1, 0, 0], sub: 4 });
    S.both(() => {
      S.ball(h(0.052, -0.014, -0.008), rr([0.044, 0.046, 0.06]), { k: 0.025 }); // cheek
      S.limb(h(0.02, 0.012, 0.09), h(0.072, 0.042, 0.02), r(0.011), r(0.02), { k: 0.025 }); // brow
      // side crests
      S.tube([h(0.045, 0.015, 0.01), h(0.085, 0.035, -0.03), h(0.12, 0.058, -0.072), h(0.15, 0.08, -0.118)], rr([0.05, 0.038, 0.022, 0.005]), { k: 0.035, flat: 0.68, up: [0.3, 1, 0.3], sub: 4 });
    });
  }));
  S.cur.shell = S.shells.length - 1; const F = field(S); S.cur.shell = 0;

  S.both(() => {
    S.bone('padL', 'chest', SH); S.bone('shL', 'chest', SH); S.bone('elL', 'shL', EL); S.bone('wrL', 'elL', WR);
    S.bone('thL', 'hips', HIP); S.bone('knL', 'thL', KNEE); S.bone('hkL', 'knL', HOCK);
    S.bone('wa0L', 'chest', W0); S.bone('wa1L', 'wa0L', add(W0, WING[0].dir, WING[0].len * 0.5));
    S.bone('wb0L', 'chest', W1); S.bone('wb1L', 'wb0L', add(W1, WING[1].dir, WING[1].len * 0.5));
  });

  // thigh armor: a teardrop with an upswept spike
  S.shell({ res: 0.004, tris: 3000, group: 'armor', color: 'armor' }, () => S.both(() => S.with({ bone: 'thL' }, () => {
    const c = THC, d = norm(sub(KNEE, HIP));
    S.ball(c, [0.066, 0.072, 0.078], { dir: d, up: [0.4, 1, 0] });
    S.limb(c, add(KNEE, d, 0.01), 0.058, 0.034, { k: 0.02 });
    S.tube([add(c, [0.01, 0.02, 0]), add(c, [0.045, 0.08, -0.012]), add(c, [0.07, 0.128, -0.03]), add(c, THS)], [0.055, 0.036, 0.019, 0.005], { k: 0.03, flat: 0.72, up: [1, 0, 0], sub: 3 });
    S.limb(add(c, [0.0, 0.04, 0.0]), add(c, [0.0, 0.105, 0.0]), 0.028, 0.006, { k: 0.015 });
  })));

  def.glslFace = faceCode(F);
  // palette for the custom eyes
  S.eyes({ at: [0, -50, 0], n: [0, 0, 1], w: 0.01, h: 0.01, color: 0x3a4a40, color2: 0x6a8a70, color3: 0x101814 });
}
const THC = mix(HIP, KNEE, 0.65), THS = [0.085, 0.165, -0.045];

function faceCode(F) {
  const at = F.out(h(0, -0.002, 0.03), [0.6, 0.05, 0.8]);
  const n = norm(mix(F.n(at), norm([0.55, 0.05, 0.83]), 0.55));
  const R = norm(cross([0, 1, 0], n)), U = cross(n, R);
  const nose = F.out(h(0, -0.035, 0.095), [0.45, 0.35, 1]);
  const nn = F.n(nose), nR = norm(cross([0, 1, 0], nn)), nU = cross(nn, nR);
  return /* glsl */`{
    float ma = sMouthA(p), s = p.y - sMouthY(ma), mt = ma / ${f(MOUTH.end)};
    if (p.z > ${f(MOUTH.cz - 0.02)} && abs(s) < .04) {
      float ok = smoothstep(.03, .22, uFace.x), taper = 1. - smoothstep(.7, 1.02, mt);
      float lineD = max(abs(s) - .0019 * (.35 + .65 * taper), (mt - 1.) * .08);
      float band = ${f(MOUTH.band)} * (1. - .85 * smoothstep(.6, .95, mt));
      float inD = max(abs(s) - band, (mt - .95) * .08), inM = cFill(inD) * ok;
      float v = clamp(s / ${f(MOUTH.band)}, -1., 1.), v01 = .5 - .5 * v;
      vec3 inner = mix(vec3(.42, .06, .06), vec3(.14, .015, .02), smoothstep(-.8, .8, v));
      inner = mix(inner, mix(vec3(.95, .36, .33), vec3(.7, .17, .2), smoothstep(-.9, -.1, v)), sFill(length(vec2((mt - .3) * 1.8, (v + 1.) * 1.15)) - .6));
      float teeth = max(sFill(abs(mt - .42) * .1 - .007 * (1. - v01 / .6)), sFill(abs(mt - .7) * .1 - .005 * (1. - (1. - v01) / .4)));
      inner = mix(inner, vec3(.97, .95, .9), teeth);
      col = mix(col, uLine, max(cFill(lineD), cFill(max(abs(s) - band - .0007, (mt - .97) * .08)) * ok) * .92);
      col = mix(col, inner, inM); gIn = inM;
      // small fang over the closed lip
      vec2 fp = vec2((mt - .5) * .09, s);
      float fd = cTri(fp, vec2(-.008, 0.), vec2(.008, 0.), vec2(0., -.017));
      col = mix(col, uLine, cFill(fd - .0014) * (1. - ok));
      col = mix(col, vec3(.97, .95, .9), cFill(fd) * (1. - ok));
    }
    vec3 nd = q - ${v3(nose)};
    if (abs(dot(nd, ${v3(nn)})) < .02) col = mix(col, uLine * 1.4, cFill(cEll(cRot(-.4) * vec2(dot(nd, ${v3(nR)}), dot(nd, ${v3(nU)})), vec2(.003, .006))) * .85);

    vec3 ed = q - ${v3(at)}; vec2 e = vec2(dot(ed, ${v3(R)}), dot(ed, ${v3(U)})) / .043;
    if (abs(dot(ed, ${v3(n)})) < .06 && length(e) < 2.6) {
      const float H = .78;
      float blink = uEye.x, angry = uEye.y, happy = uEye.z, hurt = uEye.w, wide = uEye2.z;
      float bl = 1. - smoothstep(0., .8, length((e - vec2(.3, -1.25)) * vec2(.7, 1.5)));
      col = mix(col, vec3(1., .18, .14), bl * .35 * uFace.y);
      e /= 1. + wide * .08;
      float ux = clamp(e.x, -1.3, 1.3), bow = max(1. - ux * ux, 0.);
      float brow = H * (.3 + .62 * ux) + H * .08 * bow + H * (wide * .45 - angry * (.3 - .22 * ux));
      float low = -H * .6 + H * .28 * ux + H * .55 * ux * ux + H * angry * .1;
      float outer = cEll(e - vec2(-.05, 0.), vec2(1.1, H * 1.35));
      float closeY = -H * .3 + H * .3 * ux - H * .12 * bow;
      float top = mix(brow, closeY, blink), bot = mix(low, closeY, blink);
      float ap = -cSmin(-outer, -max(e.y - top, bot - e.y), .08);
      float emo = smoothstep(.35, .6, max(happy, hurt));
      float vis = (1. - emo) * (1. - smoothstep(.86, 1., blink));
      float inside = sFill(ap) * vis;
      vec3 ec = mix(uWhite, uWhite * vec3(.62, .66, .8), smoothstep(-.35, -.05, e.y - top) * .5);
      vec2 ir = vec2(.32, .48) * (1. - wide * .12);
      vec2 ip = e - vec2(-.28, -.16) - vec2(uEye2.x * side * .22, uEye2.y * .1);
      float id = cEll(ip, ir), gy = ip.y / ir.y;
      vec3 ic = mix(uIris2, uIris, smoothstep(-.8, -.1, gy)); ic = mix(ic, uIris3, smoothstep(0., .7, gy));
      ec = mix(ec, ic, sFill(id));
      ec = mix(ec, vec3(.008, .01, .02), sFill(cEll(ip - vec2(0., .02), ir * vec2(.55, .72) * uEye2.w)));
      vec2 gp = vec2(ip.x * side, ip.y);
      float gl = sFill(cEll(gp - vec2(ir.x * .35, ir.y * .3 - angry * .08), vec2(ir.x * .3, ir.y * .2)));
      ec = mix(ec, vec3(1.), gl); gGlint = gl * inside;
      float ow = mix(.05, .17, smoothstep(-.12, .05, e.y - top));
      float outline = sFill(ap - ow) * vis;
      float closed = sFill(max(abs(e.y - closeY) - .09 * (.35 + .65 * bow), abs(e.x) - .95)) * smoothstep(.8, .95, blink) * (1. - emo);
      col = mix(col, uLine * .4, max(outline, closed));
      col = mix(col, ec, inside); gEye = inside;
      vec2 hp = e - vec2(0., -.7);
      col = mix(col, uLine * .4, sFill(max(abs(length(hp * vec2(1., .9)) - .78) - .12, -hp.y + .3)) * smoothstep(.35, .6, happy));
      float hd = min(cSeg(e, vec2(.62, .48), vec2(-.6, 0.)), cSeg(e, vec2(.62, -.48), vec2(-.6, 0.))) - .13;
      col = mix(col, uLine * .4, sFill(hd) * smoothstep(.35, .6, hurt));
    }
  }`;
}

// ---------- wings ----------
const WING = [
  { o: W0, dir: norm([0.8, 0.52, -0.3]), len: 0.54, wid: 0.145, b: ['wa0L', 'wa1L'] },
  { o: W1, dir: norm([0.9, 0.1, -0.42]), len: 0.44, wid: 0.13, b: ['wb0L', 'wb1L'] },
];
const wingW = curve([[0, 0.1], [0.15, 0.52], [0.35, 0.92], [0.52, 1], [0.72, 0.74], [0.88, 0.36], [1, 0]]);

function wing(G, W, i) {
  const D = W.dir, up = norm(cross([0, 0, 1], D)), N = norm(cross(D, up)); // up: leading edge side, N: forward
  const at = (t, c, s) => {
    const w = W.wid * Math.max(0, wingW(t)), lead = w * 0.28 + 0.02 * Math.sin(Math.PI * t), y = lead - c * w;
    const cam = 0.014 * Math.sin(Math.PI * c) * Math.sin(Math.PI * t) - 0.035 * t * t;
    const th = s * 0.004 * Math.sin(Math.PI * c) * (1 - t * 0.7);
    return add(add(add(W.o, D, t * W.len), up, y), N, cam + th);
  };
  for (const s of [1, -1]) G.grid(8, 18, (c, t) => {
    const k = smooth(0.25, 0.75, t);
    return { p: at(t, c, s), w: [[W.b[0], 1 - k], [W.b[1], k]], ext: [t, c, i, K.wing], n: norm(add(mul(N, s), [0, 0.35, 0])), ao: 0.8 + 0.2 * smooth(0, 0.3, t) };
  }, { face: mul(N, s) });
}

// ---------- hand-built parts ----------
const line = (a, b) => (t) => mix(a, b, t);
const solid = (k) => (c, s, t) => [c, t, s, k];

function blade(G) {
  const NT = 34, us = [0, 0.03, 0.07, 0.12, 0.2, 0.32, 0.5, 0.7, 0.8, 0.9, 1];
  const thick = (t, u) => {
    const base = lerp(0.02, 0.005, Math.pow(t, 0.8));
    // rounded spine, flat face, honed edge
    const prof = u < 0.12 ? Math.sqrt(Math.max(0, 1 - ((0.12 - u) / 0.12) ** 2)) : u < 0.7 ? lerp(1, 0.62, (u - 0.12) / 0.58) : 0.62 * Math.pow(Math.max(0, (1 - u) / 0.3), 0.9);
    return base * prof * (t > 0.97 ? (1 - t) / 0.03 : 1);
  };
  const N = new THREE.Vector3(0, 0, 1).applyQuaternion(BQ).toArray();
  for (const s of [1, -1]) G.grid(us.length - 1, NT, (_, t, i) => {
    const u = us[i], [x, y] = bladeAt(t, u), a = SPINE(t), b = EDGE(t);
    return { p: bladeW(x, y, s * thick(t, u)), w: 'wrL', ext: [u * Math.hypot(b[0] - a[0], b[1] - a[1]), t, u, K.blade] };
  }, { face: mul(N, s) });
  // cuff gripping the blade root
  const cr = curve([[0, 0], [0.08, 0.7], [0.25, 1], [0.6, 0.95], [0.85, 0.7], [1, 0]]);
  G.tube((t) => bladeW(lerp(0, -0.016, t), lerp(-0.04, 0.075, t), 0), (t) => [0.036 * cr(t), 0.029 * cr(t)], { up: N, nu: 14, nv: 10, w: 'wrL', ext: solid(K.green) });
}

function parts(G) {
  // neck and waist
  G.tube(spline([[0, 0.7, 0.01], [0, 0.76, 0.015], [0, 0.83, 0.035]]), (t) => lerp(0.03, 0.026, t) + 0.014 * (1 - smooth(0, 0.3, t)),
    { nu: 12, nv: 10, w: (t) => [['chest', 1 - smooth(0.1, 0.4, t)], ['neck', smooth(0.1, 0.4, t) * (1 - smooth(0.6, 0.95, t))], ['head', smooth(0.6, 0.95, t)]], ext: solid(K.green), ao: (t) => 0.95 - 0.3 * smooth(0.5, 1, t) });
  G.tube(line([0, 0.5, 0.0], [0, 0.62, 0.012]), (t) => 0.038 + 0.004 * Math.cos(t * Math.PI * 8),
    { nu: 16, nv: 16, w: (t) => [['hips', 1 - smooth(0.1, 0.4, t)], ['waist', smooth(0.1, 0.4, t) * (1 - smooth(0.6, 0.9, t))], ['chest', smooth(0.6, 0.9, t)]], ext: solid(K.cream), ao: (t) => 0.75 + 0.2 * Math.sin(Math.PI * t) });

  G.both(() => {
    // shoulder pauldron with a socket for the arm
    const pd = norm([0.75, -0.6, 0.1]), PF = frame(SH, pd, [0, 0, 1]), PR = 0.074;
    G.grid(24, 16, (u, v) => {
      const a = u * Math.PI * 2; let r, z, k = 0;
      if (v <= 0.75) { const th = lerp(Math.PI, 0.62, v / 0.75); r = Math.sin(th) * PR; z = Math.cos(th) * PR; }
      else { const s = (v - 0.75) / 0.25, r0 = Math.sin(0.62) * PR, z0 = Math.cos(0.62) * PR; r = lerp(r0, 0.014, s); z = z0 + 0.007 * Math.sin(Math.PI * Math.min(1, s * 2.5)) - 0.045 * smooth(0.2, 1, s); k = s; }
      if (v === 0) r = 0;
      return { p: PF.at(Math.cos(a) * r, Math.sin(a) * r, z), w: 'padL', ext: [k, v, 0, K.dark], ao: 1 - 0.6 * smooth(0.2, 0.8, k) };
    }, { wrap: true, out: SH });

    // upper arm and forearm
    G.tube(line(SH, EL), curve([[0, 0.026], [0.5, 0.022], [1, 0.021]]), { nu: 12, nv: 6, w: 'shL', ext: solid(K.green), ao: (t) => 0.6 + 0.4 * smooth(0.25, 0.65, t) });
    G.ball(EL, [0.024, 0.024, 0.024], { w: 'elL', ext: () => [0, 0.5, 0, K.green], nu: 12, nv: 8 });
    G.tube(line(EL, WR), curve([[0, 0.021], [0.4, 0.023], [0.8, 0.028], [1, 0.024]]), { nu: 12, nv: 6, w: 'elL', ext: solid(K.green) });
    blade(G);

    // hip joint and shin
    G.tube(line(add(HIP, [-0.03, 0, 0]), mix(HIP, KNEE, 0.6)), () => 0.036, { nu: 12, nv: 4, w: 'thL', ext: solid(K.cream), ao: () => 0.8 });
    const sd = norm(sub(HOCK, KNEE));
    G.tube(line(add(KNEE, sd, -0.02), add(HOCK, sd, 0.03)), () => 0.024, { nu: 12, nv: 4, w: 'knL', ext: solid(K.cream), ao: (t) => 0.75 + 0.25 * Math.sin(Math.PI * t) });

    // flared greave: narrow at the hock, broad at the ground
    const top = add(HOCK, sd, -0.012), bot = [FOOT[0], 0.004, FOOT[2]];
    const yaw = 0.3, fw = [Math.sin(yaw), 0, Math.cos(yaw)], rt = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const br = curve([[0, 0.031], [0.06, 0.039], [0.3, 0.047], [0.6, 0.063], [0.85, 0.08], [0.95, 0.082], [1, 0.07]]);
    const ring = (t, a) => {
      const C = mix(top, bot, t), r = br(t), c = Math.cos(a), s = Math.sin(a);
      const tilt = 0.4 * (1 - smooth(0.0, 1, t));
      const fwd = s * r * lerp(1, 1.2, t) + 0.01 * t;
      return add(add(add(C, rt, c * r), fw, fwd), [0, 1, 0], -fwd * tilt);
    };
    G.grid(24, 18, (u, v) => {
      const a = u * Math.PI * 2;
      if (v < 0.12) { const s = v / 0.12, c0 = add(top, sd, 0.03); return { p: v === 0 ? c0 : mix(c0, ring(0, a), s), w: 'hkL', ext: [Math.cos(a), -1 + s, Math.sin(a), K.boot], ao: 0.5 + 0.4 * s }; }
      if (v > 0.9) { const s = (v - 0.9) / 0.1; return { p: mix(ring(1, a), bot, s), w: 'hkL', ext: [Math.cos(a), 1, Math.sin(a), K.boot], ao: 0.5 }; }
      const t = (v - 0.12) / 0.78;
      return { p: ring(t, a), w: 'hkL', ext: [Math.cos(a), t, Math.sin(a), K.boot], ao: 1 - 0.15 * smooth(0.8, 1, t) };
    }, { wrap: true, out: mix(top, bot, 0.5) });
    for (const k of [-1, 0, 1]) {
      const a = Math.PI / 2 + k * 0.72, d = norm(add(mul(rt, Math.cos(a)), fw, Math.sin(a) * 1.2));
      const at = add(ring(0.86, a), d, -0.014);
      G.claw([at[0], 0.038, at[2]], norm(add(d, [0, -0.28, 0])), k ? 0.08 : 0.092, 0.023, { w: 'hkL', kind: K.claw, curl: 0.1 });
    }

    WING.forEach((W, i) => wing(G, W, i));
  });
}

// ---------- shading ----------
const ABD = norm(sub(AB[4], AB[0])), ABL = len(sub(AB[4], AB[0]));
const GLSL_HEAD = /* glsl */`
uniform vec4 uS; // blade glint position, glint strength, blade charge
float gH = 0., gSoft = 0., gWing = 0.;
float sFill(float d){ float w = clamp(fwidth(d), 1e-4, .5) * .75; return 1. - smoothstep(-w, w, d); }
float sLine(float d, float w){ float fw = max(fwidth(d), 1e-5), ww = max(w, fw * .6); return (1. - smoothstep(ww - fw * .7, ww + fw * .7, abs(d))) * clamp(w / ww * 1.3, 0., 1.); }
vec3 sGreen(float y){ return mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, y)); }
// Segmented cream plating. s runs down the plates; returns color and sets gH.
vec3 sPlates(float s, float k){
  float c = fract(s), d = min(c, 1. - c);
  vec3 cr = mix(uPal2[1], uPal[1], smoothstep(.0, .55, c));
  cr = mix(cr, uPal[7], (1. - smoothstep(.0, .22, c)) * .45 * k);
  gH = (smoothstep(0., .25, d) * .004) * k;
  return mix(cr, uPal[7] * .8, sLine(d, .035) * .8 * k);
}
`;
const GLSL = /* glsl */`{
  float kind = floor(vK.w + .5);
  vec3 gr = sGreen(p.y);
  col = gr; gSpec = uMat[0].x; gGlow = 0.;
  if (kind < .5) {
    if (vP0.y < .5) { // abdomen
      vec3 r = p - ${v3(AB[0])}; float t = dot(r, ${v3(ABD)}) / ${f(ABL)};
      vec3 fr = normalize(cross(${v3(ABD)}, vec3(1., 0., 0.)));
      float front = dot(r, fr), ang = abs(atan(q.x, front + 1e-6));
      float s = t * ${f(SEGS)} + .2, c = fract(s), d = min(c, 1. - c);
      float w = mix(.85, .5, smoothstep(.15, .85, t)) + .12 * (c - .5);
      float plate = cFill((ang - w) * .08) * (1. - smoothstep(.86, .9, t));
      vec3 g2 = mix(gr * .9, gr, smoothstep(0., .6, c));
      g2 = mix(g2, uPal[8], sLine(d, .03) * .7 * step(.15, t));
      col = mix(g2, sPlates(s, 1.), plate);
      gH = mix(smoothstep(0., .2, d) * .003, gH, plate);
      gSpec = mix(gSpec, 0., plate);
    } else if (vP0.z < .5) {
      col = mix(gr, uPal[8], smoothstep(.46, .36, p.y) * .25);
    } else if (vAux.y < .5) { // thorax
      float y = p.y - .585;
      float w = .024 + .026 * smoothstep(0., .1, y) - .01 * smoothstep(.11, .16, y);
      float s = y / .042 - q.x * 8.;
      float d = max(q.x - w - .004 * (fract(s) - .5), .0 - p.z);
      d = max(d, y - .165);
      float plate = cFill(d);
      col = mix(gr, uPal[8], sLine(d - .002, .0025) * .6);
      col = mix(col, sPlates(s, 1.), plate);
      gH *= plate; gSpec *= 1. - plate;
      // seam down the back
      float bk = step(p.z, -.02);
      col = mix(col, uPal[8], sLine(p.x, .002) * bk * smoothstep(.6, .64, p.y) * .5);
      col = mix(col, uPal[8], sLine(p.y - .64 - q.x * .6, .002) * bk * (1. - smoothstep(.04, .07, q.x)) * .4);
    }
  } else if (kind < 1.5) {
    col = gr;
  } else if (kind < 2.5) {
    col = mix(uPal2[1], uPal[1], .6);
    if (q.x < .05) col = sPlates(vK.y * 4., .8);
    gSpec = 0.;
  } else if (kind < 3.5) { // blade: x distance from spine, y along, z across
    float x = vK.x, t = vK.y, u = vK.z;
    float sw = mix(.04, .024, smoothstep(0., .5, t)) * (1. - .6 * smoothstep(.75, 1., t));
    float g = cFill(min(x - sw, (t - .1) * .3));
    vec3 bl = mix(uPal2[4], uPal[4], smoothstep(.1, .75, u));
    bl = mix(bl, vec3(1.), smoothstep(.78, .84, u) * .7);
    bl = mix(bl, uPal2[4] * .8, sLine(u - .8, .012) * .5 * smoothstep(.3, .4, t));
    // the fuller line following the spine
    float fl = sLine(u - mix(.42, .5, t), .014) * smoothstep(.22, .32, t) * (1. - smoothstep(.8, .92, t));
    bl = mix(bl, uPal2[4] * .45, fl * .8);
    col = mix(bl, gr, g);
    col = mix(col, uPal[8], sLine(x - sw, .0018) * step(.1, t) * .7);
    gSpec = mix(.35, uMat[0].x, g); gSoft = (1. - g) * .35;
    float glint = exp(-pow((t - u * .15 - uS.x) * 9., 2.)) * uS.y;
    float charge = min(uS.z, 1.) * (.3 + .7 * smoothstep(.3, 1., u)) * (.8 + .2 * sin(t * 16. - uFace.w * 14.));
    col = mix(col, uGlowC * uGlowC, charge * (1. - g) * .85);
    gGlow = max(glint * 1.2, charge * .7) * (1. - g * .7);
  } else if (kind < 4.5) {
    col = mix(uPal2[4], uPal[4], smoothstep(.1, .6, vK.y)); gSpec = .25; gSoft = .2;
  } else if (kind < 5.5) { // wing: x along, y across from the leading edge
    float t = vK.x, c = vK.y;
    vec3 m = mix(uPal2[5], uPal[5], smoothstep(.05, .6, t));
    m = mix(m, uPal2[5], smoothstep(.6, 1., c) * .5);
    float vein = 0.;
    for (int i = 0; i < 4; i++) {
      float fi = float(i), t0 = .08 + fi * .17;
      float vc = .12 + (t - t0) * (2.6 - fi * .35) + .1 * sin((t - t0) * 5.);
      vein = max(vein, sLine((c - vc) * .12, .0016) * step(t0, t));
    }
    vein = max(vein, sLine((c - .3 - .05 * sin(t * 4.)) * .12, .0014) * (1. - smoothstep(.7, .9, t)));
    m = mix(m, uPal[6], vein * .32);
    m = mix(m, uPal[6], smoothstep(.93, .99, c) * .5);
    float lead = cFill((c - mix(.26, .14, t)) * .12) * step(vK.z, .5);
    col = mix(m, gr, lead);
    gWing = 1. - lead; gSpec = 0.;
    gGlow = uS.z * .25 * gWing;
  } else if (kind < 6.5) { // greave
    col = mix(gr, uPal[8], (1. - smoothstep(-.6, .1, vK.y)) * .6);
    col = mix(col, uPal[8], sLine(vK.y - .08, .012) * .5);
  } else { // pauldron
    col = mix(gr, uPal[8] * .7, smoothstep(.25, .6, vK.x));
  }
}`;
const FNORM = `{ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1); vec2 dh = clamp(vec2(dFdx(gH), dFdy(gH)), -.003, .003); vec3 g = sign(det) * (dh.x * r1 + dh.y * r2); vec3 nn = abs(det) * normal - g;
  float l = length(nn); if (l > 1e-14 && gEye < .5) normal = nn / l; }`;
const OUTC = `{
  vec3 fl = uFlash.rgb * uFlash.a, lit = outgoingLight - fl;
  float lum = dot(lit, vec3(.33));
  lit = mix(lit, diffuseColor.rgb * clamp(lum * 1.1, .78, 1.15), gWing * .55);
  lit = mix(lit, max(lit, diffuseColor.rgb * .8), gSoft);
  outgoingLight = lit + fl;
}`;

// ---------- blade poses (left arm; +x outward, +z forward) ----------
// arm(wrist, blade direction, cutting edge direction)
const P = {
  // poised guard: lead blade raised before the chest, rear blade held low and wide
  lead: arm([0.33, 0.68, 0.12], [0.52, 0.78, 0.34], [-0.82, 0.42, 0.38], { pole: [0.9, -0.7, -0.3] }),
  guardUp: arm([0.3, 0.79, 0.11], [0.35, 0.92, 0.18], [-0.9, 0.32, 0.2], { pole: [0.9, -0.6, -0.3] }),
  rear: arm([0.3, 0.62, 0.14], [0.55, -0.55, 0.62], [-0.7, -0.6, 0.1], { pole: [0.8, 0.2, -0.6] }),
  ready: arm([0.25, 0.6, 0.16], [0.3, 0.2, 0.93], [-0.3, -0.95, 0.3], { pole: [0.8, -0.6, -0.4] }),
  high: arm([0.32, 0.82, 0.08], [0.6, 0.78, -0.15], [-0.75, 0.5, 0.4], { pole: [1, -0.3, -0.3], aim: 0.3 }),
  cut: arm([0.12, 0.72, 0.27], [-0.6, 0.05, 0.8], [-0.65, -0.6, -0.45], { pole: [0.8, -0.3, -0.4], aim: 0.3 }),
  low: arm([0.06, 0.66, 0.27], [-0.88, -0.25, 0.4], [-0.25, -0.95, 0.1], { pole: [0.6, -0.6, -0.5], aim: 0.3 }),
  out: arm([0.3, 0.6, 0.2], [0.55, -0.2, 0.8], [0.3, -0.95, 0.0], { pole: [0.8, -0.5, -0.4], aim: 0.6 }),
  wide: arm([0.36, 0.7, 0.08], [0.85, 0.45, 0.25], [-0.45, 0.85, 0.2], { pole: [0.3, -1, -0.3] }),
  flare: arm([0.33, 0.7, 0.12], [0.72, 0.62, 0.3], [-0.65, 0.7, 0.25], { pole: [0.5, -1, -0.3] }),
  up: arm([0.24, 0.9, 0.08], [0.25, 0.96, 0.1], [-0.9, 0.2, 0.3], { pole: [1, -0.2, -0.2] }),
  sheathe: arm([0.27, 0.56, 0.02], [0.3, -0.3, -0.9], [0, -0.95, 0.3], { pole: [0.8, 0.5, 0.3] }),
  crossL: arm([0.2, 0.73, 0.26], [-0.74, -0.63, 0.22], [-0.63, -0.74, 0.0], { pole: [0.9, -0.6, -0.2] }),
  crossR: arm([0.2, 0.73, 0.21], [-0.74, -0.63, 0.22], [-0.63, -0.74, 0.0], { pole: [0.9, -0.6, -0.2] }),
  thrust: arm([0.16, 0.66, 0.28], [-0.1, 0.05, 1], [-0.5, -0.85, 0], { pole: [0.8, -0.6, -0.2], aim: 0.8 }),
  sweep: arm([0.35, 0.64, 0.14], [0.88, 0.1, 0.46], [-0.1, -0.95, 0.3], { pole: [0.3, -1, -0.4], aim: 0.5 }),
  limp: arm([0.33, 0.6, 0.05], [0.7, -0.7, 0.1], [-0.7, -0.7, 0], { pole: [0.5, 0, -1] }),
  ninja: arm([0.3, 0.62, -0.08], [0.45, -0.35, -0.82], [0.1, -0.92, 0.4], { pole: [0.7, 0.6, 0.2], aim: 1 }),
  carry: arm([0.3, 0.58, 0.14], [0.4, -0.35, 0.85], [-0.6, -0.75, -0.1], { pole: [0.8, -0.4, -0.5] }),
};
const X = { L: P.crossL, R: P.crossR };

// ---------- clips ----------
const stance = { hy: -0.05, yaw: -0.35, twist: 0.1, lean: 0.22, hp: -0.18, hyaw: 0.25, fzL: 0.1, fzR: -0.08, fx: 0.03, angry: 0.6, spread: 0.4, buzz: 0.5, L: P.guardUp, R: P.rear };
const wind = { hz: -0.06, hy: -0.08, lean: 0.05, hp: 0.05, twist: -0.2, A: P.high, angry: 1, mouth: 0.3, spread: 0.8, buzz: 1, fzL: 0.06, fzR: -0.06, fx: 0.03, glint: 0.01 };
const cut1 = { trailR: 1, hz: 0.12, hy: -0.07, lean: 0.38, hp: -0.34, twist: 0.35, hyaw: -0.32, R: P.cut, L: P.high, angry: 1, mouth: 1, fzL: 0.14, fzR: -0.06, spread: 0.6, buzz: 1, glint: 0.5 };
const cut1b = { ...cut1, R: P.low, twist: 0.45, hyaw: -0.4, glint: 0.8 };
const cut2 = { trailL: 1, hz: 0.14, hy: -0.08, lean: 0.38, hp: -0.34, twist: -0.35, hyaw: 0.32, L: P.cut, R: P.out, angry: 1, mouth: 1, fzL: 0.14, fzR: -0.04, spread: 0.6, buzz: 1, glint: 0.6 };
const cut2b = { ...cut2, L: P.low, R: P.out, twist: -0.45, hyaw: 0.4, mouth: 0.6, glint: 0.99 };
const xcut = { trail: 1, hz: 0.14, hy: -0.09, lean: 0.3, hp: -0.3, L: arm([0.18, 0.78, 0.27], [-0.7, -0.62, 0.35], [-0.65, -0.7, -0.05], { aim: 0.4 }), R: arm([0.18, 0.78, 0.22], [-0.7, -0.62, 0.35], [-0.65, -0.7, -0.05], { aim: 0.4 }), angry: 1, mouth: 1, fzL: 0.14, fzR: -0.08, fx: 0.03, spread: 1, buzz: 1, glint: 0.7 };
const gather = { hz: -0.05, hy: -0.04, y: 0.06, lean: -0.25, hp: 0.1, A: arm([0.33, 0.8, 0.06], [0.65, 0.72, -0.2], [-0.7, 0.6, 0.3], { pole: [1, -0.3, -0.3] }), air: 1, angry: 1, mouth: 0.2, spread: 1, gust: -1, buzz: 1, charge: 0.8, glow: 0.5 };
const release = { trail: 1, hz: 0.08, hy: -0.05, y: 0.08, lean: 0.4, hp: -0.4, A: P.sweep, air: 1, angry: 1, mouth: 1.1, spread: 1, gust: 1, buzz: 1.5, charge: 1, glow: 0.6, shake: 0.4 };
const ouch = { z: -0.06, hz: -0.06, hy: -0.03, lean: -0.4, hp: -0.3, hr: 0.25, twist: 0.25, A: P.wide, hurt: 1, mouth: 0.9, fyL: 0.06, fzL: 0.06, spread: 0.8, gust: -0.6 };
const focus = { hy: -0.1, lean: 0.22, hp: -0.12, ...X, fx: 0.05, fzL: 0.06, fzR: -0.06, angry: 1, blink: 0.4, spread: 0.7, buzz: 1, charge: 0.5, glow: 0.4, shake: 0.3 };
const brace = { hy: -0.08, hz: -0.03, lean: 0.15, hp: -0.1, ...X, fx: 0.04, fzL: 0.06, fzR: -0.06, angry: 1, blink: 0.15, spread: -0.6 };
const joy = { happy: 1, mouth: 0.9, blush: 0.6, buzz: 1.3, spread: 1, lean: -0.12, hp: -0.15 };
const kneel = { hy: -0.16, lean: 0.5, hp: 0.2, A: P.limp, blink: 1, mouth: 0.3, spread: -0.5, droop: 1, fx: 0.06 };
const ko = { down: 1, hy: -0.06, lean: 0.0, hp: -0.75, hyaw: 0.7, hr: 0.2, A: arm([0.36, 0.7, 0.1], [0.75, 0.6, 0.1], [0.6, -0.75, 0], { pole: [0.3, -1, 0] }), blink: 1, mouth: 0.25, spread: 0.8, droop: 1, free: 1, fx: 0.05 };
const beckon = { yaw: -0.5, hyaw: 0.45, lean: -0.12, hp: -0.15, hr: 0.15, L: arm([0.3, 0.64, 0.2], [0.45, 0.2, 0.87], [-0.75, 0.6, 0.25], { aim: 0.5 }), R: P.rear, angry: 0.6, mouth: 0.3, spread: 0.6, buzz: 0.6, fzL: 0.08, fzR: -0.06 };
const beckon2 = { ...beckon, L: arm([0.3, 0.64, 0.17], [0.35, 0.9, 0.25], [-0.9, 0.4, -0.15], { aim: 0.5 }), hp: -0.25 };
const hidden = { hy: -0.14, lean: 0.55, hp: 0.1, A: P.sheathe, blink: 1, spread: -1, fx: 0.05, fzL: 0.08, fzR: -0.08 };

const INSPECT = { twist: 0.15, hyaw: 0.45, hp: 0.12, hr: 0.15, L: arm([0.27, 0.6, 0.2], [0.05, 0.88, 0.47], [-0.9, 0.2, -0.3]) };
const INSPECT2 = arm([0.27, 0.62, 0.2], [0.2, 0.92, 0.34], [-0.85, 0.3, -0.4]);
const HONE = { hp: 0.15, lean: 0.12, hy: -0.03, L: arm([0.24, 0.7, 0.25], [-0.8, -0.55, 0.22], [-0.55, -0.8, 0.0]), R: arm([0.24, 0.7, 0.2], [-0.8, -0.55, 0.22], [-0.55, -0.8, 0.0]) };

const set = clipSet({
  names: ['y', 'z', 'hy', 'hz', 'lean', 'twist', 'side', 'yaw', 'roll', 'turn', 'hp', 'hyaw', 'hr', 'fx', 'air', 'free', 'spread', 'buzz', 'gust', 'droop', 'glint', 'charge'],
  pairs: ['fz', 'fy', 'trail'], rest: { L: P.lead, R: P.rear }, shoulder: SH,
}, (clip) => ({
  idle: { hy: -0.035, yaw: -0.2, lean: 0.14, hp: -0.1, hyaw: 0.16, fzL: 0.06, fzR: -0.05, fx: 0.02, angry: 0.15 },
  battle: stance,
  windup: { ...wind, glint: 0 },
  strike: { ...xcut, glint: 0 },
  clips: {
    // Drops in low with the blades sheathed, draws them, snaps into a crossed guard and flares open.
    intro: clip(1.5, [
      [0, { ...hidden, y: 0.3, air: 1, hy: -0.04, lean: 0.2 }],
      [0.13, hidden, 'in2'],
      [0.24, { ...hidden, blink: 0, angry: 1, hp: -0.4 }],
      [0.36, { hy: -0.02, lean: -0.15, hp: -0.15, A: P.wide, angry: 1, mouth: 0.8, spread: 1, buzz: 1.5, glint: 0.01, fx: 0.04, trail: 1 }, 'snap'],
      [0.5, { ...brace, ...X, trail: 1, glint: 0.5, spread: 0.8, buzz: 1.2, blink: 0 }, 'cut'],
      [0.64, { ...brace, ...X, hy: -0.09, glint: 0.99, spread: 0.8, buzz: 1.2, blink: 0, charge: 0.4 }],
      [0.74, { trail: 1, hy: -0.07, lean: 0.05, hp: -0.25, A: P.flare, angry: 1, mouth: 1.1, spread: 1.2, buzz: 1.5, shake: 0.5, fx: 0.05, charge: 0.3 }, 'cut'],
      [0.86, { hy: -0.07, lean: 0.07, hp: -0.22, A: P.flare, angry: 1, mouth: 0.8, spread: 1.1, buzz: 1.2, shake: 0.2, fx: 0.05 }],
      [1, stance],
    ]),
    // Right slash, left slash, then a crossing X-scissor.
    attack: clip(0.95, [[0, {}], [0.2, wind, 'out'], [0.3, cut1, 'cut'], [0.36, cut1b, 'out'], [0.46, cut2, 'cut'], [0.52, cut2b, 'out'],
      [0.64, { ...wind, hz: 0.08, hy: -0.04, glint: 0.3, trail: 0.3 }, 'io'], [0.74, xcut, 'cut'], [0.85, { ...xcut, mouth: 0.5, glint: 0.99 }], [1, {}]]),
    // Lifts off, cocks both blades and throws a blade wave on a gust of the wings.
    shoot: clip(1.0, [[0, {}], [0.28, gather, 'out'], [0.36, { ...release, A: P.thrust, gust: 0.3 }, 'in2'], [0.44, release, 'out'],
      [0.58, { ...release, gust: -0.5, shake: 0.3 }], [0.7, { ...release, gust: 1, hz: 0.06 }], [0.82, { ...release, gust: 0, hz: 0.05, mouth: 0.6, charge: 0.5 }], [1, {}]]),
    charge: clip(1.1, [[0, {}], [0.22, focus, 'out'], [0.6, { ...focus, hy: -0.11, charge: 1, glow: 0.8, shake: 0.7, glint: 0.5 }],
      [0.85, { ...focus, hy: -0.12, blink: 0, mouth: 0.5, charge: 1, glow: 1, shake: 1, buzz: 1.5, spread: 1, glint: 0.99 }], [1, { ...focus, charge: 0.6 }]]),
    hit: clip(0.6, [[0, { hz: -0.03, lean: -0.2, hp: -0.15, hurt: 1, mouth: 0.6 }], [0.16, ouch, 'snap'],
      [0.48, { hz: -0.04, hy: -0.07, lean: 0.3, hp: -0.1, hr: -0.1, A: P.ready, hurt: 1, mouth: 0.4, spread: -0.3 }, 'out'], [0.72, { hz: -0.02, hy: -0.05, lean: 0.2, hp: -0.15, angry: 1, buzz: 0.8 }], [1, {}]], { scaled: true }),
    faint: clip(1.3, [[0, { hz: -0.04, lean: -0.25, hp: -0.25, hurt: 1, mouth: 0.7 }], [0.14, { ...ouch, side: 0.15 }, 'out'],
      [0.34, { hy: -0.08, lean: 0.2, side: -0.2, hr: -0.25, hp: 0.2, A: P.limp, blink: 0.6, mouth: 0.4, droop: 0.6 }],
      [0.5, kneel, 'in2'], [0.76, ko, 'in'], [0.86, { ...ko, y: 0.025, hp: -0.6 }, 'out'], [1, ko, 'in2']], { hold: true }),
    guard: clip(1.0, [[0, {}], [0.1, { lean: -0.05, A: P.wide, wide: 0.4, spread: 0.5 }, 'out'], [0.24, { ...brace, hy: -0.1, glint: 0.05, glow: 0.4 }, 'snap'],
      [0.5, { ...brace, glint: 0.99 }], [0.8, brace], [1, {}]]),
    happy: clip(1.5, [[0, {}], [0.1, { ...joy, hy: -0.08, lean: 0.2, A: P.ready }],
      [0.3, { ...joy, y: 0.16, air: 1, A: P.up, turn: 0.5, roll: 0.1 }, 'in2'], [0.5, { ...joy, y: 0.13, air: 1, A: P.wide, turn: 1 }, 'lin'],
      [0.62, { ...joy, hy: -0.08, lean: 0.2, A: P.ready, turn: 1 }, 'in2'],
      [0.76, { ...joy, y: 0.1, air: 0.8, R: P.up, L: P.wide, hr: 0.2, turn: 1 }, 'out'], [0.88, { ...joy, hy: -0.04, R: P.up, turn: 1 }, 'in2'], [1, { turn: 1 }]]),
    // Beckons with one blade, then hones the two together.
    taunt: clip(1.4, [[0, {}], [0.16, beckon, 'back'], [0.27, beckon2], [0.37, beckon], [0.47, beckon2],
      [0.53, { ...brace, A: P.ready, mouth: 0.3 }, 'io'], [0.61, { ...brace, ...X, glint: 0.05, mouth: 0.4 }, 'cut'], [0.7, { ...brace, L: HONE.L, R: HONE.R, glint: 0.5, mouth: 0.8, buzz: 1.2, spread: 1 }],
      [0.84, { ...brace, A: P.wide, lean: 0.3, hp: -0.35, mouth: 1, glint: 0.99, buzz: 1.2, spread: 1 }, 'snap'], [1, {}]]),
  },
  fast: {
    attack: clip(0.65, [[0, wind], [0.22, { ...wind, hz: 0.04 }], [0.34, cut1, 'cut'], [0.4, cut1b, 'out'], [0.52, cut2, 'cut'], [0.58, cut2b, 'out'],
      [0.68, { ...wind, hz: 0.08, glint: 0.3, trail: 0.3 }, 'io'], [0.78, xcut, 'cut'], [0.87, { ...xcut, mouth: 0.5, glint: 0.99 }], [1, {}]]),
    shoot: clip(0.8, [[0, gather], [0.08, { ...release, A: P.thrust, gust: 0.3 }, 'in2'], [0.18, release, 'out'],
      [0.38, { ...release, gust: -0.5, shake: 0.3 }], [0.56, { ...release, gust: 1, hz: 0.06 }], [0.76, { ...release, gust: 0, hz: 0.05, mouth: 0.6, charge: 0.5 }], [1, {}]]),
  },
  fidgets: [
    // inspects an edge as light runs along it
    clip(2.8, [[0, {}], [0.2, { ...INSPECT }], [0.3, { ...INSPECT, glint: 0.02 }], [0.6, { ...INSPECT, L: INSPECT2, hr: 0.2, glint: 0.98 }], [0.8, { ...INSPECT, L: INSPECT2, hr: 0.1 }], [1, {}]]),
    // hones the blades
    clip(2.2, [[0, {}], [0.18, { ...X, hp: 0.15, lean: 0.15, hy: -0.03 }], [0.3, HONE], [0.42, { ...X, hp: 0.15, lean: 0.15, hy: -0.03, glint: 0.05 }], [0.54, { ...HONE, glint: 0.6 }],
      [0.66, { ...X, hp: 0.15, lean: 0.15, hy: -0.03, glint: 0.98 }], [0.8, { A: P.ready, angry: 0.6, hp: -0.05 }, 'out'], [1, {}]]),
    // scans the surroundings with quick head turns
    clip(2.4, [[0, {}], [0.1, { hyaw: 0.8, twist: 0.3, hr: 0.1, angry: 0.5, hy: -0.04 }, 'snap'], [0.4, { hyaw: 0.85, twist: 0.3, hr: 0.15, angry: 0.5, hy: -0.04 }],
      [0.5, { hyaw: -0.8, twist: -0.3, hr: -0.1, angry: 0.5, hy: -0.04 }, 'snap'], [0.82, { hyaw: -0.85, twist: -0.3, angry: 0.5, hy: -0.04 }], [1, {}]]),
    // stretches and tests the wings with a short hover
    clip(2.4, [[0, {}], [0.15, { hy: -0.08, lean: 0.25, spread: 0.6, buzz: 1 }], [0.35, { y: 0.14, air: 1, A: P.wide, spread: 1, buzz: 1.5, lean: -0.1, hp: -0.15, blink: 1 }, 'out'],
      [0.65, { y: 0.17, air: 1, A: P.wide, spread: 1, buzz: 1.5, lean: -0.1, hp: -0.1, blink: 0.6 }], [0.82, { hy: -0.08, lean: 0.25, spread: 0.3 }, 'in2'], [1, {}]]),
    // a quick practice cut
    clip(1.4, [[0, {}], [0.25, { ...wind, L: P.lead, glint: 0, mouth: 0 }, 'out'], [0.38, { ...cut1, L: P.out, hz: 0.06, mouth: 0.3 }, 'cut'], [0.48, { ...cut1b, L: P.out, hz: 0.06, mouth: 0.2 }, 'out'], [0.75, { ...cut1b, L: P.out, hz: 0.05, mouth: 0, glint: 0 }], [1, {}]]),
  ],
}));

// ---------- rig ----------
const mirQ = (out, q) => out.set(q.x, -q.y, -q.z, q.w);
const YAX = new THREE.Vector3(0, 1, 0), XAX = new THREE.Vector3(1, 0, 0);
const GREAVE = sub(HOCK, FOOT);
const CAP = [[0, 0.64, 0.015], [0, 0.69, 0.01], [0, 0.52, 0], [0, 0.6, 0.01], mix(AB[2], AB[3], 0.6), h(0, -0.03, 0.09), h(-0.1, 0.05, -0.06), h(0.1, 0.05, -0.06)];

function rig(ctx) {
  const { B, pivot, u } = ctx;
  if (ctx.shiny) { u.uGlowC.value.set(0xffa040); u.uLine.value.set(0x3a3a10); }
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1, m = (a) => [a[0] * sg, a[1], a[2]];
    const bq = i ? mirQ(new THREE.Quaternion(), BQ) : BQ.clone();
    return {
      s, sg, i, bqi: bq.invert(),
      arm: new Limb(B['sh' + s], B['el' + s], B['wr' + s], m([0.6, -0.3, -0.7])),
      leg: new Limb(B['th' + s], B['kn' + s], B['hk' + s], m([0.45, 0.2, 1])),
      pad: B['pad' + s], foot: V(m(FOOT)), greave: V(m(GREAVE)), greaveN: V(m(GREAVE)).normalize(),
      W: new THREE.Vector3(), Q: new THREE.Quaternion(), pole: new THREE.Vector3(),
      wings: WING.map((W) => ({ b0: B[W.b[0].replace(/L$/, s)], b1: B[W.b[1].replace(/L$/, s)] })),
    };
  });
  // body colliders the blades must avoid
  const caps = { chest: capsule(0.11), waist: capsule(0.06), abd: capsule(0.115), head: capsule(0.1), crest: capsule(0.07) };
  const legCaps = sides.map(() => ({ th: capsule(0.085), sp: capsule(0.045), sh: capsule(0.045), gr: capsule(0.08) }));
  const other = [capsule(0.012), capsule(0.012)];
  const body = [...Object.values(caps), ...legCaps.flatMap((c) => Object.values(c))];
  const fx = (ctx.fx = trails([...bladeAt(0.45, 0.6), 0], [...bladeAt(0.97, 0.5), 0], ctx.shiny ? 0xffc070 : 0xb8ffc8));
  pivot.add(fx.mesh);
  const floor = { n: new THREE.Vector3(0, 1, 0), d: 0.01 };

  const cp = new THREE.Vector3(), cq = new THREE.Quaternion(), hp = new THREE.Vector3(), hq = new THREE.Quaternion(), tq = new THREE.Quaternion(), aq = new THREE.Quaternion(), fq = new THREE.Quaternion(), iq = new THREE.Quaternion();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ft = new THREE.Vector3(), eu = new THREE.Euler(0, 0, 0, 'YXZ');
  const lagY = new Spring(90, 8, 0.15), lagZ = new Spring(80, 8, 0.2), lagX = new Spring(80, 8, 0.4), lagA = new Spring(160, 12, 0.3);
  const last = new THREE.Vector3(); let pace = 0;
  let gait = 0, ph = Math.random() * 6, turn = 0, glintT = 1, glintWas = 0, run = 0, burst = 0, burstT = 2, calm = 1;
  const [SL, SR] = sides;
  const seg = (C, i0, i1) => { C.a.set(PROBES[i0][0], PROBES[i0][1], 0).applyQuaternion(SL.Q).add(SL.W); C.b.set(PROBES[i1][0], PROBES[i1][1], 0).applyQuaternion(SL.Q).add(SL.W); };
  const on = (out, bone, pos, q, p) => out.set(p[0], p[1], p[2]).sub(bone.userData.bind).applyQuaternion(q).add(pos);

  return (st) => {
    const { o, t, dt, mv, bat } = st;
    if (st.fresh) { for (const s of [lagY, lagZ, lagX, lagA]) s.reset(); turn = 0; glintT = 1; fx.clear(); }
    const dn = clamp(o.down, 0, 1), live = 1 - dn, act = clamp(st.act, 0, 1);
    calm = damp(calm, 1 - act, 10, dt);

    // Locomotion: a light run that lifts into a skimming ninja dash at speed. `move` alone says
    // little about pace, so the gait follows how fast the body actually travels.
    const ob = ctx.c.obj;
    if (dt > 0) {
      const sp = Math.hypot(ob.position.x - last.x, ob.position.z - last.z) / dt / Math.max(ob.scale.x, 1e-3);
      last.copy(ob.position); pace = damp(pace, sp > 30 ? pace : sp, 8, dt);
    }
    run = damp(run, smooth(2.2, 3.4, pace) * smooth(0.3, 0.8, mv), 6, dt);
    gait += dt * clamp(6 + pace * 4, 7, 15) * (mv > 0.01 ? 1 : 0);
    const walk = mv * (1 - act * 0.8), dash = run * (1 - act);
    const gs = Math.sin(gait);

    // full turns: the fade-out at the end of a clip must not unwind them
    if (st.clip && o.turn > 0 && st.k < 0.84) turn = o.turn;
    else if (turn > 0) { turn = Math.min(1, Math.max(turn, o.turn) + dt * 2); if (turn >= 1 && (!st.clip || o.turn < 0.01)) turn = 0; }

    const br = Math.sin(t * 2.6), bounce = Math.sin(t * 5.2) * 0.008 * bat * calm * (1 - mv);
    const air = clamp(Math.max(o.air, dash * 0.85), 0, 1);
    const y = Math.max(0, o.y) + dash * (0.07 + Math.sin(t * 4) * 0.012);
    const shk = o.shake * 0.004;

    // whole body
    const tilt = dn * 1.45 + dash * 0.12, roll = o.roll + dn * 0.05 + Math.sin(t * 38) * 0.05 * st.wobble;
    pivot.rotation.set(tilt, turn * Math.PI * 2, roll, 'YXZ');
    c.set(0, 0.45, 0); a.copy(c).applyQuaternion(pivot.quaternion);
    pivot.position.set(c.x - a.x + Math.sin(t * 71) * shk, y + c.y - a.y - dn * 0.33, o.z + c.z - a.z - dn * 0.25);

    const yaw = o.yaw * (1 - walk);
    const lean = o.lean + walk * 0.25 + dash * 0.3 + br * 0.012 * live;
    const hy = o.hy + br * 0.004 * live + bounce - walk * 0.03 + Math.abs(Math.cos(gait)) * 0.018 * walk * (1 - dash);
    const twist = o.twist + gs * 0.12 * walk * (1 - dash) + st.lookY * 0.25;

    const ly = lagY.lag(y + hy, dt, 0.12), lz = lagZ.lag(o.z + o.hz + lean * 0.2, dt, 0.15), lx = lagX.lag(twist + yaw, dt, 0.4);

    B.hips.position.set(gs * 0.008 * walk, HIPS[1] + hy, HIPS[2] + o.hz);
    B.hips.rotation.set(lean * 0.35, yaw + twist * 0.3, o.side * 0.4 + gs * 0.03 * walk);
    B.waist.rotation.set(lean * 0.35, twist * 0.35, o.side * 0.3);
    B.chest.rotation.set(lean * 0.35 + br * 0.01, twist * 0.35, o.side * 0.3);
    const hpit = clamp(o.hp + st.lookP * 0.7 - walk * 0.2 - dash * 0.35 + ly * 1.2, -0.9, 0.7), hyaw = clamp(o.hyaw * (1 - walk) + st.lookY * 0.6 + st.glance * 0.45, -1.2, 1.2);
    B.neck.rotation.set(hpit * 0.35, hyaw * 0.35, o.hr * 0.3);
    B.head.rotation.set(hpit * 0.65, hyaw * 0.65, o.hr * 0.7);
    B.jaw.rotation.set(clamp(o.mouth, 0, 1.2) * 0.3, 0, 0);

    // abdomen sways behind the hips
    const sw = (lean * 0.25 + lz * 2.2 - ly * 1.5 + air * 0.15) * live;
    B.ab0.rotation.set(sw * 0.6 + dn * 0.2, 0, lx * 0.5 * live + Math.sin(t * 1.7) * 0.02 * live);
    B.ab1.rotation.set(sw * 0.6, 0, lx * 0.6 * live + Math.sin(t * 1.7 - 0.8) * 0.03 * live);

    // legs
    relTo(B.hips, hp, hq);
    const free = clamp(o.free, 0, 1);
    for (const S of sides) {
      const { s, sg, i, leg } = S;
      const u01 = (((gait / (Math.PI * 2)) + i * 0.5) % 1 + 1) % 1, duty = 0.5;
      let stp, lift = 0;
      if (u01 < duty) stp = 1 - (2 * u01) / duty; else { const k = (u01 - duty) / (1 - duty); stp = -1 + 2 * k * k * (3 - 2 * k); lift = Math.sin(k * Math.PI); }
      const g = walk * (1 - dash);
      ft.copy(S.foot); ft.x += sg * o.fx; ft.y += Math.max(0, o['fy' + s]) + lift * 0.07 * g; ft.z += o['fz' + s] * (1 - walk) + stp * 0.13 * g;
      leg.root();
      // airborne: legs trail beneath the hips
      if (air > 0) {
        a.set(sg * 0.16, -0.36 + (i ? 0.04 : 0), -0.06 - dash * 0.14 + (i ? -0.05 : 0.04) + Math.sin(t * 3 + i * 2) * 0.012).applyAxisAngle(YAX, yaw).add(hp);
        a.y = Math.max(a.y, 0.05); ft.lerp(a, air);
      }
      if (free > 0) { a.set(sg * 0.34, -0.34, -0.02).applyQuaternion(hq).add(hp); ft.lerp(a, free); }
      // the greave leans with the reach of the leg
      b.subVectors(leg.H, ft);
      const reach = b.length(), pitch = clamp((ft.z - leg.H.z - 0.045) * 2.2, -0.5, 0.6) * -1 + lift * 0.35 * g + air * 0.55 + Math.max(0, reach - 0.46) * 3;
      fq.setFromEuler(eu.set(pitch * (1 - free), sg * 0.1 * (1 - free) + yaw * 0.5, -sg * o.fx * 2 * (1 - free)));
      if (free > 0) fq.slerp(tq.copy(hq).multiply(aq.setFromUnitVectors(S.greaveN, b.set(-sg * 0.5, 0.8, 0.2).normalize())), free);
      c.copy(S.greave).applyQuaternion(fq).add(ft);
      if (free > 0) c.lerp(a.set(sg * 0.3, -0.14, -0.03).applyQuaternion(hq).add(hp), free);
      if (free > 0) leg.solve(c, fq, S.pole.copy(leg.pole).lerp(b.set(sg, 0.3, -0.2), free).normalize()); else leg.solve(c, fq);
      const L = legCaps[i];
      L.th.a.lerpVectors(leg.H, leg.K, 0.4); L.th.b.copy(leg.K);
      L.sp.a.copy(L.th.a).lerp(leg.K, 0.4); L.sp.b.set(THS[0] * 0.9 * sg, THS[1] * 0.85, THS[2]).applyQuaternion(tq.copy(hq).multiply(leg.up.quaternion)).add(L.sp.a);
      L.sh.a.copy(leg.K); L.sh.b.copy(leg.A);
      L.gr.a.lerpVectors(leg.A, ft, 0.3); L.gr.b.copy(S.greave).applyQuaternion(fq).multiplyScalar(-0.85).add(leg.A);
    }

    // colliders
    relTo(B.chest, cp, cq);
    on(caps.chest.a, B.chest, cp, cq, CAP[0]); on(caps.chest.b, B.chest, cp, cq, CAP[1]);
    on(caps.waist.a, B.hips, hp, hq, CAP[2]); on(caps.waist.b, B.chest, cp, cq, CAP[3]);
    relTo(B.ab1, a, tq); on(caps.abd.a, B.hips, hp, hq, AB[1]); on(caps.abd.b, B.ab1, a, tq, CAP[4]);
    relTo(B.head, a, tq); on(caps.head.a, B.head, a, tq, HC); on(caps.head.b, B.head, a, tq, CAP[5]);
    on(caps.crest.a, B.head, a, tq, CAP[6]); on(caps.crest.b, B.head, a, tq, CAP[7]);

    // floor plane in root space
    iq.copy(pivot.quaternion).invert();
    floor.n.set(0, 1, 0).applyQuaternion(iq); floor.d = 0.012 - pivot.position.y;

    // arms
    const la = lagA.lag(lean + y * 2, dt, 0.25);
    aq.setFromAxisAngle(YAX, yaw * 0.3);
    for (const S of sides) {
      const { s, sg, i, arm: L, W, Q } = S, A = o[s];
      L.root();
      let px = A.p.x, py = A.p.y, pz = A.p.z, aim = A.aim;
      tq.copy(A.q); S.pole.copy(A.pole);
      // idle sway of the guard
      const idle = calm * live, k = (0.006 + 0.008 * bat) * idle;
      py += Math.sin(t * 2.6 + i * 1.7) * k + Math.sin(t * 5.2 + i * 2) * 0.008 * bat * idle + ly * 0.3;
      pz += Math.cos(t * 1.9 + i) * k * 0.7 + gs * sg * 0.03 * walk * (1 - dash);
      if (walk > 0.01) {
        for (let j = 0; j < 2; j++) {
          const N = j ? P.ninja : P.carry, w = clamp(j ? dash : walk, 0, 1); if (w < 0.01) continue;
          px = lerp(px, N.p.x, w); py = lerp(py, N.p.y, w); pz = lerp(pz, N.p.z + (j ? 0 : gs * sg * 0.03), w); tq.slerp(N.q, w); S.pole.lerp(N.pole, w).normalize(); aim = lerp(aim, N.aim, w);
        }
      }
      tq.multiply(fq.setFromAxisAngle(XAX, la * 0.8));
      if (sg < 0) { px = -px; S.pole.x = -S.pole.x; mirQ(tq, tq); }
      W.set(px, py, pz).sub(B.chest.userData.bind);
      a.copy(W).applyQuaternion(aq).add(cp);
      W.applyQuaternion(cq).add(cp).lerp(a, aim);
      Q.copy(cq).slerp(aq, aim).multiply(tq);
      S.pole.applyQuaternion(cq);
      L.limit(W);
      clearBlade(W, Q, PROBES, body, floor, L);
    }
    // keep the right blade off the left one
    seg(other[0], 0, 4); seg(other[1], 4, 8);
    clearBlade(SR.W, SR.Q, THIN, other, null, SR.arm, 3); clearBlade(SR.W, SR.Q, PROBES, body, floor, SR.arm, 2);

    for (const S of sides) {
      const { arm: L, W, Q } = S;
      L.solve(W, fq.copy(Q).multiply(S.bqi));
      fx.push(S.i, L.A, Q, dt, clamp(o['trail' + S.s], 0, 1));
      // pauldrons follow the upper arm partway
      S.pad.quaternion.identity().slerp(L.up.quaternion, 0.45);
    }
    fx.end();

    // wings
    if ((burstT -= dt) < 0) { burstT = 2.5 + Math.random() * 4; burst = 1; }
    burst = Math.max(0, burst - dt * 1.6);
    const droop = clamp(Math.max(o.droop, dn), 0, 1);
    const buzz = clamp(Math.max(o.buzz, walk * 1.1, Math.sin(burst * Math.PI) * 0.8 * calm, air), 0, 1.6) * (1 - droop);
    ph += dt * (34 + buzz * 22);
    const spread = o.spread + walk * 0.4 - droop * 0.3;
    for (const S of sides) S.wings.forEach((w, j) => {
      const beat = Math.sin(ph + j * 1.1), beat2 = Math.sin(ph + j * 1.1 - 1.2);
      const amp = (0.03 + 0.3 * buzz) * (1 - droop);
      const sweep = 0.25 - spread * 0.35 - o.gust * 0.55 + beat * amp + lz * 1.5 * live + (j ? 0.12 : 0);
      const raise = (j ? -0.1 : 0.15) * spread - droop * 0.45 * (1 - dn) + Math.sin(t * 2.6 + j) * 0.03 * live + beat * amp * 0.4 + ly * 2 * live;
      w.b0.rotation.set(0, S.sg * lerp(clamp(sweep, -0.5, 1.3), -0.5, dn), S.sg * raise, 'YZX');
      w.b1.rotation.set(0, S.sg * (beat2 * amp * 0.5 + droop * 0.2 * (1 - dn) - o.gust * 0.15), 0, 'YZX');
    });

    // a glint runs down the blades whenever a clip calls for one
    if (o.glint > 0.02 && glintWas <= 0.02) glintT = 0;
    glintWas = o.glint; glintT = Math.min(1, glintT + dt / 0.45);
    u.uS.value.set(lerp(-0.2, 1.2, glintT), glintT < 1 ? 1 : 0, clamp(o.charge, 0, 1.2), 0);

    ground(ctx, smooth(0.5, 1, dn), Math.max(0, o.y));
  };
}

export default make({
  id: 'scyther', size: 1.7, height: 1.0, radius: 0.4, center: 0.5, zoff: 0, eyeY: 0.85,
  res: 0.004, tris: 2200, blend: 0.03, skinSoft: 0.015, aoReach: 0.08,
  base: { c: 0x6cc25a, c2: 0x4c9e4a, lo: 0.0, hi: 0.9, spec: 0.05 },
  colors: {
    cream: { c: 0xf6ecc4, c2: 0xe2d2a0 }, abd: 0x000000, armor: 0x000000,
    blade: { c: 0xf8fbff, c2: 0xc4d2e4 }, wing: { c: 0xfff6dc, c2: 0xeedcae }, vein: 0xc8ae78, seam: 0xb89a60, deep: 0x3a7a3a,
  },
  shiny: { base: { c: 0xc4e23c, c2: 0x9cc42a }, cream: { c: 0xfff0d8, c2: 0xf0d0a8 }, wing: { c: 0xffc070, c2: 0xf29438 }, vein: 0xc8681e, seam: 0xc89060, deep: 0x6c8c1c },
  shinyEyes: { color: 0xd8402a, color2: 0xff9a50, color3: 0x6a1410 },
  line: 0x1e3418, lineCol: [0x2c5a28, 0x5a6a10], ao: 0xa8b8c0, glow: 0x70ff80,
  shade: { rim: 0.45, soft: 0.18, spec: 0.015, shade: 0xf0f8ff },
  lineWidth: 'aK.w > 4.5 && aK.w < 5.5 ? .6 : aK.w > 2.5 && aK.w < 4.5 ? .7 : 1.',
  mouthAt: h(0, -0.05, 0.15), mouthBone: 'head',
  glslHead: GLSL_HEAD, glsl: GLSL, fnorm: FNORM, outc: OUTC,
  uniforms: () => ({ uS: { value: new THREE.Vector4() } }),
  mouth: MOUTH, set, build, parts, rig,
});
