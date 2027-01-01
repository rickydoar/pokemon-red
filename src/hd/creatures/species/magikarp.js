// Magikarp: a vacant, floppy carp that hovers and thrashes with great enthusiasm.
import * as THREE from 'three';
import { clamp, lerp, smooth, damp } from '../../../core.js';
import { creature } from '../kit/index.js';
import { V, f, v3, curve, poly, profile, chainW, mixW, Geo, spikes, FX_HEAD, install, withSurface, channels, Spring, Dangle, Probes, refresh, setBounds } from '../families/gyarados.js';

const TAU = Math.PI * 2;
const CY = 0.5, CZ = 0.12;          // body center
const LEN = 0.68, Z0 = 0.43, Z1 = Z0 - LEN;
const HOVER = 0.2;
// half height and half width along the body, t = 0 at the nose
const HH = profile([[0, 0.105], [0.05, 0.145], [0.14, 0.195], [0.28, 0.235], [0.45, 0.255], [0.6, 0.252], [0.74, 0.215], [0.86, 0.15], [0.95, 0.09], [1, 0.065]]);
const HW = profile([[0, 0.072], [0.05, 0.105], [0.14, 0.142], [0.28, 0.17], [0.45, 0.182], [0.6, 0.175], [0.74, 0.14], [0.86, 0.092], [0.95, 0.055], [1, 0.038]]);
const zAt = (t) => lerp(Z0, Z1, t), tAt = (z) => clamp((Z0 - z) / LEN, 0, 1);
const GILL = 0.58;
const gillT = (a) => GILL + 0.04 * Math.cos(a) ** 2; // a = 0 on the flank
const MY = CY - 0.03; // mouth height
const SQ = 0.9;

function bodyAt(t, a, out = V()) {
  // a: 0 = +X flank, PI/2 = back
  const ca = Math.cos(a), sa = Math.sin(a);
  const g = t - gillT(a);
  // raised gill plate with a step down behind it
  const ridge = (0.02 * Math.exp(-((g / (g < 0 ? 0.05 : 0.025)) ** 2)) - 0.012 * smooth(0.0, 0.03, g) * (1 - smooth(0.04, 0.3, g))) * (0.35 + 0.65 * smooth(-1, -0.3, sa));
  const w = HW(t) + ridge * 0.8, h = HH(t) + ridge;
  const x = Math.sign(ca) * Math.abs(ca) ** SQ * w, y = Math.sign(sa) * Math.abs(sa) ** SQ * h;
  return out.set(x, CY + y * (sa < 0 ? 0.96 : 1) - 0.03 * (1 - smooth(0, 0.3, t)), zAt(t));
}
/** Point on the +X flank at height y and depth z. */
function flank(y, z, off = 0) {
  const t = tAt(z), s = clamp((y - CY + 0.03 * (1 - smooth(0, 0.3, t))) / HH(t), -0.99, 0.99), a = Math.asin(Math.sign(s) * Math.abs(s) ** (1 / SQ));
  const p = bodyAt(t, a); p.x += off; return p;
}
function flankN(y, z) {
  const t = tAt(z), s = clamp((y - CY) / HH(t), -0.99, 0.99), a = Math.asin(s);
  const du = bodyAt(t, a + 0.02).sub(bodyAt(t, a - 0.02)), dv = bodyAt(t + 0.01, a).sub(bodyAt(t - 0.01, a));
  return V().crossVectors(dv, du).normalize();
}

const SPINE = ['core', 'mid', 'tail0', 'tail1', 'tail2'];
const spineW = chainW(SPINE, [0.52, 0.76, 1.0, 1.22, 1.45]);
const bodyW = (z) => spineW((Z0 - z) / LEN);

const EYE_R = 0.09;
const EYE = flank(CY + 0.085, zAt(0.34), -0.006);
const EYE_N = flankN(CY + 0.085, zAt(0.34)).add(V(0, -0.1, 0.28)).normalize();
const EYE_X = V().crossVectors(V(0, 1, 0), EYE_N).normalize(), EYE_Y = V().crossVectors(EYE_N, EYE_X);

const BARB = (() => {
  const r = flank(CY - 0.06, zAt(0.27), -0.015);
  const o = (x, y, z) => V(r.x + x, r.y + y, r.z + z);
  return [r, o(0.06, -0.015, -0.03), o(0.105, -0.09, -0.07), o(0.12, -0.19, -0.09), o(0.125, -0.29, -0.11), o(0.14, -0.37, -0.15), o(0.165, -0.42, -0.22)];
})();
const BARB_B = ['barb0L', 'barb1L', 'barb2L', 'barb3L', 'barb4L', 'barb5L'];
const PEC = flank(CY - 0.04, zAt(0.52), -0.015);
const PEC_D = V(0.3, 0.08, -1).normalize(), PEC_U = V(0, 1, 0.08).normalize();
const PEC_N = V().crossVectors(PEC_U, PEC_D).normalize(); // outward
const pec = (d, u, n = 0) => PEC.clone().addScaledVector(PEC_D, d).addScaledVector(PEC_U, u).addScaledVector(PEC_N, n);

const P_BODY = 1, P_LIP = 2, P_MOUTH = 3, P_EYE = 4, P_CROWN = 5, P_BARB = 6, P_PEC = 7, P_TAIL = 8, P_RAY = 9;

function crown(G, root, edge, o) {
  const R = curve(root), S = spikes(R, edge, { bow: o.bow ?? 0.05, n: 4, center: o.center });
  G.fin(0, 7, S.fn, { us: S.us, part: P_CROWN, thick: (u, v) => lerp(o.thick || 0.024, 0.012, v), rim: 0.35, sideK: 4, bevel: 0.6, w: o.w, ao: (u, v) => 0.8 + 0.2 * smooth(0, 0.4, v) });
}

function buildGeo() {
  const G = new Geo();
  // body
  let ts = []; for (let i = 0; i <= 40; i++) ts.push(i / 40);
  ts = ts.filter((t) => t < GILL - 0.06 || t > GILL + 0.12);
  for (let i = 0; i <= 12; i++) ts.push(GILL - 0.06 + i * 0.015);
  ts.sort((a, b) => a - b);
  const ang = (u) => u * TAU - Math.PI / 2;
  G.grid(44, 0, (u, t) => bodyAt(t, ang(u)), {
    vs: ts, wrap: true, flip: true, part: P_BODY, w: (u, t) => spineW(t), uv: (u, t) => [t, ang(u)],
    ao: (u, t) => { const g = t - gillT(ang(u)); return 1 - 0.25 * Math.exp(-(((g - 0.04) / 0.025) ** 2)); },
  });
  G.grid(22, 3, (u, v) => { const p = bodyAt(1, u * TAU); p.x *= 1 - v; p.y = CY + (p.y - CY) * (1 - v); p.z -= 0.025 * v; return p; }, { wrap: true, flip: true, part: P_BODY, w: 'tail0', uv: (u) => [1, u * TAU] });

  // lips: a tall rounded ring, and the throat inside
  const lipPath = (a, k = 1) => {
    const ca = Math.cos(a), sa = Math.sin(a), e = 0.8;
    const x = Math.sign(ca) * Math.abs(ca) ** e * 0.068 * k, y = Math.sign(sa) * Math.abs(sa) ** e * 0.108 * k;
    return V(x, MY + y, Z0 + 0.004 - 0.035 * ca * ca * k);
  };
  G.grid(40, 12, (u, v) => {
    const a = u * TAU, c = lipPath(a), o = lipPath(a, 1.2).sub(c); o.z = 0; o.normalize();
    const b = v * TAU, r = 0.022 + 0.006 * Math.abs(Math.sin(a));
    return c.addScaledVector(o, Math.cos(b) * r).add(V(0, 0, Math.sin(b) * r * 1.35));
  }, { wrap: true, part: P_LIP, w: 'lip' });
  G.grid(24, 6, (u, v) => { const p = lipPath(u * TAU, 0.95 - v * 0.93); p.z -= 0.08 * Math.sin(v * 1.57); return p; }, { wrap: true, part: P_MOUTH, w: 'lip' });
  G.grid(44, 3, (u, v) => { const a = ang(u); return bodyAt(0, a).lerp(lipPath(a, 1.1).add(V(0, 0, -0.015)), v); }, { wrap: true, part: P_BODY, w: (u, v) => mixW([['core', 1]], [['lip', 1]], v), uv: (u) => [0, ang(u)] });

  // eyes: shallow domes
  G.both(() => {
    const th = (v) => v * 1.9;
    G.grid(32, 9, (u, v) => {
      const a = u * TAU, r = EYE_R * Math.sin(th(v)), h = 0.034 * Math.cos(th(v)) - 0.006;
      return EYE.clone().addScaledVector(EYE_X, Math.cos(a) * r).addScaledVector(EYE_Y, Math.sin(a) * r).addScaledVector(EYE_N, h);
    }, { wrap: true, flip: true, part: P_EYE, w: 'core', uv: (u, v) => [Math.cos(u * TAU) * th(v) / 1.57, Math.sin(u * TAU) * th(v) / 1.57] });
  });

  // dorsal crown and ventral fin
  const top = (t, d = 0.035) => V(0, CY + HH(t) - d, zAt(t)), bot = (t, d = 0.035) => V(0, CY - HH(t) * 0.96 + d, zAt(t));
  const T = top(0.7, 0);
  const tp = (z, y) => V(0, T.y + y, T.z + z);
  crown(G, [top(0.59), top(0.72), top(0.87)], [tp(0.085, -0.01), tp(0.065, 0.25), tp(0.01, 0.135), tp(-0.15, 0.28), tp(-0.1, 0.075), tp(-0.27, 0.1), tp(-0.14, -0.11)], { center: tp(-0.02, -0.1), bow: 0.03, w: (u, v) => mixW(bodyW(lerp(zAt(0.59), zAt(0.87), u)), [['crown', 1]], 0.5 * smooth(0.1, 1, v)) });
  const B = bot(0.62, 0);
  const bp = (z, y) => V(0, B.y - y, B.z + z);
  crown(G, [bot(0.42), bot(0.62), bot(0.82)], [bp(0.13, -0.01), bp(0.13, 0.075), bp(0.095, 0.06), bp(0.07, 0.14), bp(0.02, 0.075), bp(-0.04, 0.15), bp(-0.06, 0.065), bp(-0.18, 0.1), bp(-0.13, -0.05)], { center: bp(0, -0.1), thick: 0.022, w: (u, v) => mixW(bodyW(lerp(zAt(0.42), zAt(0.82), u)), [['belly', 1]], 0.4 * smooth(0.1, 1, v)) });

  // tail
  const tz = Z1 + 0.02;
  const q = (d, y) => V(0, CY + y, tz - d);
  const upper = curve([q(-0.02, 0.04), q(0.05, 0.13), q(0.15, 0.21), q(0.3, 0.26)]);
  const lower = curve([q(-0.02, -0.04), q(0.02, -0.12), q(0.06, -0.21), q(0.14, -0.29)]);
  const tEdge = curve([q(0.3, 0.26), q(0.275, 0.19), q(0.27, 0.1), q(0.225, 0.0), q(0.2, -0.09), q(0.19, -0.19), q(0.14, -0.29)]);
  const tW = (u, v, p) => bodyW(p.z);
  G.fin(22, 10, (u, v) => {
    const r = q(-0.02, lerp(0.04, -0.04, u)), e = tEdge(u), p = r.lerp(e, v);
    const side = u < 0.5 ? upper(v).sub(q(-0.02, 0.04).lerp(upper(1), v)) : lower(v).sub(q(-0.02, -0.04).lerp(lower(1), v));
    return p.addScaledVector(side, Math.abs(u * 2 - 1) ** 1.5);
  }, { part: P_TAIL, thick: (u, v) => lerp(0.012, 0.005, v), sides: false, rim: 0.2, w: tW, ao: (u, v) => 0.8 + 0.2 * smooth(0, 0.3, v) });
  for (const c of [upper, lower]) G.tube(c, (t) => lerp(0.022, 0.007, t ** 0.8), { seg: 14, nu: 8, part: P_RAY, w: tW });

  G.both(() => {
    // pectoral fin
    const cw = chainW(['pec0L', 'pec1L'], [0.08, 0.24]);
    const pw = (u, v, p) => cw(p.clone().sub(PEC).dot(PEC_D));
    const lead = curve([pec(-0.02, 0.055), pec(0.14, 0.1, 0.012), pec(0.34, 0.15, 0.0)]);
    const edge = curve([pec(0.31, 0.14), pec(0.285, 0.05, 0.01), pec(0.27, -0.06, 0.012), pec(0.275, -0.17, 0.0)]);
    const root = poly([pec(-0.01, 0.055), pec(-0.02, -0.06)]);
    G.fin(12, 10, (u, v) => { const p = root(u).lerp(edge(u), v); p.addScaledVector(PEC_N, 0.012 * Math.sin(v * 3.14)); return p; }, { part: P_PEC, thick: 0.006, rim: 0.2, w: pw, ao: (u, v) => 0.8 + 0.2 * smooth(0, 0.35, v) });
    G.tube(lead, (t) => lerp(0.018, 0.007, t), { seg: 12, nu: 8, part: P_RAY, w: pw });
    // barbel
    const bc = curve(BARB), bw = chainW(BARB_B);
    G.tube(bc, (t) => lerp(0.019, 0.013, t), { seg: 30, nu: 8, part: P_BARB, w: (u, t) => bw(t) });
  });
  return G;
}

const HEAD = FX_HEAD + /* glsl */`
float hexD(vec2 p, float r){ p = abs(p); return max(dot(p, vec2(.5,.866)), p.x) - r; }
// distance to the nearest edge of a hex grid
float hexEdge(vec2 p){
  const vec2 s = vec2(1., 1.7320508);
  vec4 hc = floor(vec4(p, p-vec2(.5,1.))/s.xyxy)+.5;
  vec4 h = vec4(p-hc.xy*s, p-(hc.zw+.5)*s);
  vec2 c = dot(h.xy,h.xy) < dot(h.zw,h.zw) ? h.xy : h.zw;
  return -hexD(c, .5);
}
`;

const FRAG = /* glsl */`
float part = floor(vFx.z+.5); vec2 uv = vFx.xy;
vec3 skin = uPal[0], deep = uPal2[0], ink = uPal[5];
if (part < 1.5) {
  float t = uv.x, a = uv.y;
  float hgt = (p.y-${f(CY)})/.25;
  col = mix(deep, skin, smoothstep(-1., .5, hgt));
  float g = t - (${f(GILL)} + .04*cos(a)*cos(a));
  // side projection for markings
  vec2 s = vec2(t*${f(LEN)}, (p.y-${f(CY)}));
  float sideM = smoothstep(.02,.06,q.x);
  // scale lattice behind the gill
  vec2 hp = vec2(s.y, s.x)/.15 + vec2(.5,.2);
  float he = hexEdge(hp)*.15;
  float lat = fAA(he-.0034)*smoothstep(.02,.03,g)*(1.-smoothstep(.8,.9,t));
  // belly seam and a short tick
  float seamY = -.165 + .5*(s.x-.3)*(s.x-.3) + .03*smoothstep(.3,.6,s.x);
  float seam = fLine(s.y-seamY, .0032)*smoothstep(.06,.1,s.x)*(1.-smoothstep(.5,.56,s.x));
  float tick = fAA(cSeg(s, vec2(.2,-.165), vec2(.185,-.24))-.0032);
  float tick2 = fAA(cSeg(s, vec2(.32,-.165), vec2(.33,-.26))-.0032);
  float lines = max(lat, max(seam, max(tick,tick2))*sideM);
  col = mix(col, ink, lines*.8);
  gBump = -.004*lines;
  // shadow tucked behind the gill plate
  col = mix(col, ink, fAA(abs(g-.03)*.68-.003)*.5*smoothstep(-1.,-.4,sin(a)));
  col = mix(col, ink, (1.-smoothstep(${f(EYE_R)}, ${f(EYE_R + 0.02)}, length(q-${v3(EYE)})))*.35);
  gGloss = 1.;
} else if (part < 2.5) {
  col = mix(uPal2[1], uPal[1], smoothstep(-.1,.1,p.y-${f(MY)}));
  gGloss = .8;
} else if (part < 3.5) {
  col = mix(uMouth*1.3, uMouth*.35, smoothstep(0.,.7,uv.y));
  gIn = .8;
} else if (part < 4.5) {
  vec2 e = uv;
  float blink = uEye.x, hurt = uEye.w;
  vec3 ec = mix(uWhite, uWhite*vec3(.78,.8,.92), smoothstep(.55,1.,length(e))*.8);
  vec2 ip = e - vec2(-.12, .02) - vec2(uEye2.x*side, uEye2.y)*.22 - uFx.xy;
  float pr = .115*(1.-uEye2.z*.3-uEye.y*.2+uEye.z*.4);
  ec = mix(ec, vec3(.01), fAA(length(ip)-pr));
  // X eyes when struck
  float xd = min(abs(e.x-e.y), abs(e.x+e.y))*.707-.07;
  xd = max(xd, length(e)-.55);
  ec = mix(ec, mix(uWhite, vec3(.02), fAA(xd)), smoothstep(.3,.6,hurt));
  // lid slides down in body color
  float lid = mix(1.3, -1.4, blink);
  float lidM = fAA(lid - e.y + .25*e.x*e.x*blink);
  vec3 lc = mix(skin, deep, .3);
  lc = mix(lc, ink, fAA(abs(lid - e.y + .25*e.x*e.x*blink)-.06));
  lc = mix(lc, ink, fAA(max(abs(e.y+.1-.3*e.x*e.x)-.07, abs(e.x)-.75))*smoothstep(.8,1.,blink));
  col = mix(ec, lc, lidM);
  gEye = (1.-lidM)*.55; gGloss = .6;
} else if (part < 5.5) {
  col = mix(uPal2[2], uPal[2], smoothstep(0.,.8,uv.y));
  gGloss = .4; gSoft = .3;
} else if (part < 6.5) {
  col = mix(uPal2[3], uPal[3], smoothstep(0.,.6,uv.y));
  gGloss = .4; gSoft = .3;
} else if (part < 8.5) {
  col = mix(uPal2[4], uPal[4], smoothstep(0.,.5,uv.y));
  float l1 = part < 7.5 ? .36 : .2, l2 = part < 7.5 ? .66 : .74;
  float len = part < 7.5 ? .72 : .8;
  float w = .016*(1.-smoothstep(len*.5,len,uv.y));
  float d = min(abs(uv.x-l1-.05*uv.y*uv.y), abs(uv.x-l2+.03*uv.y*uv.y));
  col = mix(col, uPal[6], fAA(d-w)*step(.001,w)*.9);
  gSoft = .6;
} else {
  col = mix(deep, skin, .6); gGloss = .8;
}
`;

// ---------- animation ----------
const K = channels(['lift', 'fwd', 'shift', 'pitch', 'yaw', 'bank', 'bend', 'arch', 'thrash', 'spread', 'gape', 'squash', 'droop', 'flare', 'shiver', 'twirl']);

const clips = {
  intro: K.clip(1.3, [
    [0, { lift: -0.12, squash: 0.2, bend: 1, blink: 1, spread: -1 }],
    [0.18, { lift: 0.16, squash: -0.12, pitch: -0.5, arch: 0.6, thrash: 1.5, gape: 1, wide: 1, spread: 1 }, 'out'],
    [0.36, { lift: -0.06, squash: 0.15, pitch: 0.3, arch: -0.5, thrash: 1, gape: 0.4 }, 'in'],
    [0.5, { lift: 0.06, bend: -0.8, bank: 0.4, thrash: 1.5, gape: 1, spread: 1 }, 'out'],
    [0.64, { lift: 0.02, bend: 0.8, bank: -0.4, thrash: 1.5, gape: 0.3, spread: 0.5 }],
    [0.8, { bend: -0.3, bank: 0.1, thrash: 0.6, gape: 0.8 }],
    [1, {}],
  ]),
};
const wind = { fwd: -0.14, lift: 0.02, pitch: -0.35, bend: 1, squash: 0.12, spread: -0.6, gape: -0.3, angry: 1 };
const strike = { fwd: 0.3, lift: 0.03, pitch: 0.3, bend: -0.6, squash: -0.12, spread: -1, gape: 1, thrash: 1.5, angry: 1, wide: 0.5 };
clips.attack = K.clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.6, { ...strike, fwd: 0.26, bend: 0.7, bank: 0.3 }], [0.75, { ...strike, fwd: 0.15, bend: -0.3, gape: 0.4 }], [1, {}]]);
const inhale = { fwd: -0.1, pitch: -0.4, arch: 0.5, squash: 0.1, gape: -0.4, spread: 1, glow: 0.5, angry: 0.6 };
const exhale = { fwd: 0.06, pitch: 0.1, arch: -0.3, squash: -0.08, gape: 1.4, spread: 0.6, thrash: 1, glow: 0.6, shiver: 1, wide: 1, flare: 1 };
clips.shoot = K.clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, fwd: 0.02, shiver: 0.6 }], [1, {}]]);
const fast = {
  attack: K.clip(0.55, [[0, wind], [0.3, strike, 'snap'], [0.5, { ...strike, fwd: 0.26, bend: 0.7, bank: 0.3 }], [0.7, { ...strike, fwd: 0.15, bend: -0.3, gape: 0.4 }], [1, {}]]),
  shoot: K.clip(0.8, [[0, inhale], [0.15, exhale, 'snap'], [0.75, { ...exhale, fwd: 0.02, shiver: 0.6 }], [1, {}]]),
};
const charge = { lift: -0.05, fwd: -0.06, pitch: 0.15, squash: 0.1, gape: 0.5, thrash: 2, spread: 1, glow: 1, shiver: 1.5, angry: 1, flare: 1 };
clips.charge = K.clip(1.1, [[0, {}], [0.25, { ...charge, glow: 0.4, shiver: 0.6 }, 'out'], [0.85, charge], [1, { ...charge, glow: 0.5 }]]);
const hit = { fwd: -0.16, lift: 0.06, pitch: -0.5, bank: 0.5, bend: 1, squash: 0.12, hurt: 1, gape: 1.2, spread: 1, flare: 1 };
clips.hit = K.clip(0.6, [[0, { ...hit, squash: 0.2 }], [0.2, hit, 'out'], [0.45, { fwd: -0.1, bank: -0.4, bend: -0.8, hurt: 1, gape: 0.6, thrash: 1 }], [0.7, { fwd: -0.04, bank: 0.15, bend: 0.3, blink: 0.5 }], [1, {}]], { scaled: true });
const ko = { down: 1, lift: -0.6, bank: 1.5, yaw: 0.5, hurt: 1, gape: 0.5, droop: 1, spread: -0.3 };
clips.faint = K.clip(1.1, [
  [0, hit], [0.22, { ...hit, lift: 0.14, pitch: -0.7, bank: 0.3 }, 'out'],
  [0.4, { lift: 0.12, bank: 0.9, yaw: 0.3, hurt: 1, gape: 0.8, thrash: 1, droop: 0.4 }],
  [0.68, ko, 'in'], [0.8, { ...ko, lift: -0.36, arch: 0.5, bend: 0.6 }, 'out'], [0.92, ko, 'in'], [1, ko],
], { hold: true });
const guard = { fwd: -0.08, lift: -0.05, yaw: 0.9, bend: -1.2, squash: 0.1, spread: -1, blink: 0.7, gape: -0.5, shiver: 0.8, glow: 0.2 };
clips.guard = K.clip(0.9, [[0, {}], [0.2, guard, 'back'], [0.75, { ...guard, glow: 0 }], [1, {}]]);
const air = { lift: 0.22, pitch: -0.6, arch: 0.7, thrash: 2, gape: 1.2, spread: 1, flare: 1, happy: 1, squash: -0.1 };
const low = { lift: -0.1, squash: 0.18, arch: -0.5, thrash: 1, gape: 0.3, happy: 1 };
clips.happy = K.clip(1.4, [
  [0, {}], [0.1, low, 'out'], [0.26, { ...air, bank: 0.6, bend: 1 }, 'out'], [0.42, { ...low, bank: -0.2 }, 'in'],
  [0.6, { ...air, lift: 0.28, bank: -0.6, bend: -1, twirl: 0.6 }, 'out'], [0.78, { ...low, twirl: 1 }, 'in'], [1, { twirl: 1 }],
]);
const taunt = { yaw: 1.2, lift: 0.05, bank: 0.3, thrash: 2, spread: 1, gape: 1, angry: 0.5 };
clips.taunt = K.clip(1.2, [[0, {}], [0.18, { ...taunt, bend: 1 }, 'back'], [0.36, { ...taunt, bend: -1, lift: 0.1, bank: -0.2 }], [0.54, { ...taunt, bend: 1, gape: 0.2 }], [0.72, { ...taunt, bend: -1, lift: 0.1, bank: -0.2 }], [1, {}]]);
// Splash: one grand leap, three flops on its side, then back up. Landings at 0.36, 0.52 and 0.68
// are timed to the water in src/hd/vfx/ext/later/splash.js.
const flop = { lift: -0.6, bank: 1.4, bend: -0.9, gape: 0.6, droop: 0.3, thrash: 1 };
const flail = { lift: -0.3, bank: 0.9, bend: 1.3, thrash: 2.2, gape: 1.2, spread: 1, flare: 1 };
clips.splash = K.clip(2, [
  [0, {}], [0.08, { lift: -0.15, squash: 0.18, arch: -0.6, pitch: 0.2 }, 'out'],
  [0.22, { lift: 0.6, pitch: -0.8, arch: 0.9, bank: 0.3, squash: -0.12, thrash: 2.2, gape: 1.3, spread: 1, flare: 1 }, 'out'],
  [0.29, { lift: 0.5, pitch: 0.5, arch: -0.6, bank: 0.9, thrash: 2.2, gape: 1.2, spread: 1 }],
  [0.36, flop, 'in'], [0.44, flail, 'out'], [0.52, { ...flop, yaw: 0.4 }, 'in'],
  [0.6, { ...flail, lift: -0.36, yaw: 0.2 }, 'out'], [0.68, { ...flop, yaw: -0.2 }, 'in'],
  [0.82, { lift: 0.1, bank: -0.2, pitch: -0.3, thrash: 1.5, spread: 1, gape: 1 }, 'out'],
  [0.9, { gape: 1.2, pitch: -0.15 }], [1, {}],
]);
const fidgets = [
  // the famous splash: drop, flop on one side, flail back up
  K.clip(2.4, [[0, {}], [0.1, { lift: 0.1, pitch: -0.5, gape: 1 }, 'out'], [0.25, { lift: -0.6, bank: 1.35, droop: 0.6, gape: 0.6 }, 'in'],
    [0.33, { lift: -0.42, bank: 1.1, bend: 1.2, thrash: 2, gape: 1 }, 'out'], [0.41, { lift: -0.6, bank: 1.4, bend: -1, droop: 0.5 }, 'in'],
    [0.5, { lift: -0.4, bank: 1.0, bend: 1.2, thrash: 2, gape: 1 }, 'out'], [0.58, { lift: -0.6, bank: 1.4, bend: -0.8, droop: 0.5 }, 'in'],
    [0.75, { lift: 0.12, bank: -0.2, pitch: -0.4, thrash: 2, spread: 1, gape: 1 }, 'out'], [1, {}]]),
  // blank stare and a slow gulp
  K.clip(2.6, [[0, {}], [0.2, { yaw: 0.7, bank: 0.15, gape: -0.5 }], [0.35, { yaw: 0.7, bank: 0.15, gape: 1.2, pitch: -0.15 }], [0.45, { yaw: 0.7, bank: 0.15, gape: -0.5 }], [0.6, { yaw: 0.7, bank: 0.2, gape: 1.2, pitch: -0.15 }], [0.8, { yaw: 0.6, bank: 0.1 }], [1, {}]]),
  // sudden pointless leap
  K.clip(1.3, [[0, {}], [0.15, { lift: -0.08, squash: 0.15, arch: -0.5 }], [0.4, { lift: 0.25, pitch: -0.7, arch: 0.8, thrash: 2, gape: 1.2, wide: 1, spread: 1 }, 'out'], [0.6, { lift: 0.15, pitch: 0.6, arch: -0.6, thrash: 2, gape: 1 }], [0.78, { lift: -0.06, pitch: 0.2, squash: 0.12 }, 'in'], [1, {}]]),
];

function rig(ctx) {
  install(ctx, def);
  const probes = new Probes(ctx, 400, (i, A) => A.aFx.getZ(i) !== P_BARB);
  const mir = (s) => BARB.map((p) => V(p.x * s, p.y, p.z));
  const barbs = [1, -1].map((s) => new Dangle(ctx, BARB_B.map((n) => (s > 0 ? n : n.replace(/L$/, 'R'))), mir(s), { k: 220, fall: 0.5, c: 14, floor: 0.015, bend: 0.4 }));
  ctx.st = { k: K.view(ctx.o), probes, barbs, swim: Math.random() * 6, flap: 0, lag: new Spring(90, 8), lagA: new Spring(90, 8), fin: new Spring(120, 9), look: V(), lookT: 0, lookC: V(), burst: 0, burstT: 3, twirl: 0, keepOut: (p) => keepOut(p, ctx.B.core.matrix) };
}

const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _o = V(), _inv = new THREE.Matrix4();
// Push a barbel point out of the body ellipsoid.
function keepOut(p, M) {
  _o.copy(p).applyMatrix4(_inv); _o.z += 0.04;
  const rx = 0.21, ry = 0.28, rz = 0.37, d = Math.hypot(_o.x / rx, _o.y / ry, _o.z / rz);
  if (d < 1 && d > 1e-4) { _o.multiplyScalar(1 / d); _o.z -= 0.04; p.copy(_o.applyMatrix4(M)); }
}
function pose(ctx) {
  const { B, o, t, dt, mv, bat, pivot, st } = ctx, k = st.k;
  pivot.position.set(0, 0, 0); pivot.rotation.set(0, 0, 0); pivot.scale.set(1, 1, 1);
  const live = 1 - clamp(k.droop, 0, 1);
  // occasional idle flurries
  st.burstT -= dt; if (st.burstT < 0) { st.burst = 1; st.burstT = 2.5 + Math.random() * 4 - bat * 1.5; }
  st.burst = Math.max(0, st.burst - dt * 1.3);
  const burst = Math.sin(st.burst * Math.PI) * live;
  const thrash = Math.max(0, k.thrash) + burst * 0.8 + mv * 0.9 + bat * 0.35;
  st.swim += dt * (4 + thrash * 9) * live; st.flap += dt * (7 + thrash * 8) * live;
  const sw = st.swim, amp = (0.1 + 0.16 * Math.min(thrash, 2)) * live;

  // whole body
  const hop = Math.abs(Math.sin(sw * 0.5));
  const bob = (Math.sin(t * 2.2) * 0.03 + hop * 0.07 * mv + hop * 0.025 * burst) * live;
  const sh = k.shiver * 0.008;
  const core = B.core;
  core.position.set(k.shift + Math.sin(t * 67) * sh, CY + HOVER + k.lift + bob + Math.sin(t * 79) * sh, CZ + k.fwd);
  st.twirl = ctx.clip !== 'happy' ? 0 : ctx.k > 0.8 ? 1 : k.twirl;
  const yaw = k.yaw + st.twirl * TAU + o.hyaw * 0.6 + Math.sin(sw) * amp * 0.5;
  const pitch = k.pitch + o.hp * 0.5 - 0.08 * live + Math.sin(t * 1.6) * 0.05 * live + Math.cos(sw) * 0.12 * mv + 0.12 * mv;
  const bank = k.bank + Math.sin(t * 1.3) * 0.06 * live + Math.sin(sw * 0.5) * (0.25 * mv + 0.2 * burst);
  core.quaternion.setFromEuler(_e.set(pitch, yaw, bank));
  const sq = clamp(k.squash, -0.25, 0.25); core.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.4);

  // spine
  const lag = st.lag.step(k.bend, dt), lagA = st.lagA.step(k.arch, dt);
  for (let i = 1; i < SPINE.length; i++) {
    const b = B[SPINE[i]], w = Math.sin(sw - i * 1.1);
    const bend = lerp(k.bend, lag, i / 4);
    b.rotation.set((lerp(k.arch, lagA, i / 4) * 0.16 + (i > 2 ? -0.05 * (1 - live) : 0)) * (0.5 + i * 0.2), (w * amp + bend * 0.24) * (0.6 + i * 0.25), 0);
  }
  B.crown.rotation.z = Math.sin(sw - 1.5) * amp * 0.5 + lag * 0.1;
  B.belly.rotation.z = -Math.sin(sw - 1.5) * amp * 0.6;

  // pectoral fins
  const spread = st.fin.step(k.spread, dt);
  for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
    const ph = st.flap + (s > 0 ? 0 : 1.3), fl = Math.sin(ph) * (0.22 + 0.15 * Math.min(thrash, 1.5)) * live;
    // the fin underneath folds flat when lying down
    const under = clamp(-s * k.bank, 0, 1.3) * smooth(-0.1, -0.4, k.lift);
    const open = lerp(clamp(0.12 + spread * 0.45 + fl, -0.3, 1.1), -0.25, under);
    B['pec0' + n].rotation.set(0, -s * open, s * Math.sin(ph + 1) * 0.08 * live);
    B['pec1' + n].rotation.set(0, -s * (Math.sin(ph - 1.2) * 0.3 * live + spread * 0.1), 0);
  }

  // gulping lips
  const gulp = (Math.sin(t * 3.1) * 0.5 + 0.5) ** 2;
  const gape = clamp(k.gape + gulp * 0.6 * live + o.mouth * 0.5, -0.6, 1.3);
  B.lip.scale.set(1 + gape * 0.12, 1 + gape * 0.08 - (gape < 0 ? -gape * 0.25 : 0), 1 + gape * 0.2);

  // keep above ground
  refresh(B.root);
  const lo = st.probes.minY();
  if (lo < 0.005) { core.position.y += 0.005 - lo; refresh(B.root); }
  if (!st.boxed) { st.boxed = true; const b = st.probes.box(new THREE.Box3()); b.min.y -= 0.1; setBounds(ctx, b); }

  // barbels
  _inv.copy(core.matrix).invert();
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1;
    st.barbs[i].update(dt, (j, p) => {
      p.x += s * (0.004 + k.flare * 0.03 + Math.sin(t * 2.3 - j * 0.8 + i) * 0.008 * live);
      p.z += Math.sin(t * 1.9 - j * 0.7 + i * 2) * 0.01 * live - mv * 0.02 - k.flare * 0.015;
    }, st.keepOut);
  }
  // darting pupils
  st.lookT -= dt; if (st.lookT < 0) { st.lookT = 0.8 + Math.random() * 2.5; st.look.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, 0); }
  st.lookC.x = damp(st.lookC.x, st.look.x, 18, dt); st.lookC.y = damp(st.lookC.y, st.look.y, 18, dt);
  ctx.u.uFx.value.set(st.lookC.x, st.lookC.y, 0, 0);
}

const def = {
  id: 'magikarp', size: 1, height: 1.0, hover: HOVER, radius: 0.45, center: CY,
  base: { c: 0xff4a14, c2: 0xe02c10 },
  colors: {
    lip: { c: 0xff7a94, c2: 0xee5a7c }, fin: { c: 0xfff45a, c2: 0xf6d030 }, barb: { c: 0xfff46a, c2: 0xf8d840 },
    web: { c: 0xffffff, c2: 0xdfe4f2 }, ink: 0x9a1c08, ray: 0x98a2bc,
  },
  shiny: { base: { c: 0xffc83a, c2: 0xf0a020 }, lip: { c: 0xf4f0a0, c2: 0xdcd878 }, fin: { c: 0xffb84a, c2: 0xf0902a }, barb: { c: 0xffc060, c2: 0xf4a040 }, ink: 0xb86a10 },
  line: 0x5a1408, ao: 0xd8a0a8, glow: 0x80d0ff,
  shade: { rim: 0.35, soft: 0.2, ramp: -0.1, spec: 0 },
  mouthAt: [0, MY, Z0 + 0.05], mouthBone: 'core',
  glslHead: HEAD, glsl: FRAG,
  build(S) {
    S.bone('core', 'root', [0, CY, CZ]);
    S.bone('mid', 'core', [0, CY, zAt(0.62)]);
    S.bone('tail0', 'mid', [0, CY, zAt(0.86)]);
    S.bone('tail1', 'tail0', [0, CY, zAt(1.1)]);
    S.bone('tail2', 'tail1', [0, CY, zAt(1.33)]);
    S.bone('crown', 'mid', [0, CY + 0.2, zAt(0.7)]);
    S.bone('belly', 'mid', [0, CY - 0.22, zAt(0.62)]);
    S.bone('lip', 'core', [0, MY, Z0]);
    S.both(() => {
      S.bone('pec0L', 'core', PEC.toArray()); S.bone('pec1L', 'pec0L', pec(0.17, 0).toArray());
      BARB_B.forEach((n, i) => S.bone(n, i ? BARB_B[i - 1] : 'core', BARB[i].toArray()));
    });
    S.mouth({ at: [0, MY, Z0], n: [0, 0, 1], none: true, inside: 0x7a1830 });
  },
  surfaceGeo: buildGeo,
  // Magikarp never blinks on its own.
  attach(ctx) { rig(ctx); return { update: () => { ctx.u.uEye.value.x = clamp(ctx.o.blink, 0, 1); } }; },
  anim: {
    plan: 'float', pose, clips, fast, fidgets, fall: 'none',
    battle: K.pose({ pitch: 0.1, spread: 0.3, angry: 0.3 }),
    windup: K.pose(wind), strike: K.pose(strike),
  },
};
export default withSurface(creature(def));
