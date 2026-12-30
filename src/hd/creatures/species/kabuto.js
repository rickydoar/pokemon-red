import * as THREE from 'three';
import { fossil, channels, Spring, Limb, turn, probes, ground, modelMatrix, pivotAbout, lowest, chainW, keys, gauss, clamp, lerp, smooth, TAU, f5, v3 } from '../families/fossils.js';

// Kabuto: a glossy dome shell hiding a dark body, two glowing eyes and four hooked legs.

// ---------------------------------------------------------------- shell
const RX = 0.61, RY = 0.49, RZ = 0.66, Y0 = 0.25;
const WALL = 0.058;
const TILT = -0.13, PY = 0.34; // the dome sits tipped back so the face shows
const ct = Math.cos(TILT), st = Math.sin(TILT);
const tilt = (p) => { const y = p[1] - PY, z = p[2]; return [p[0], PY + y * ct - z * st, y * st + z * ct]; };
const tiltN = (n) => new THREE.Vector3(n.x, n.y * ct - n.z * st, n.y * st + n.z * ct);
const frame = (p, n) => { const X = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), n).normalize(); return { p: new THREE.Vector3(...p), n, X, Y: new THREE.Vector3().crossVectors(n, X) }; };

// polar angle from the apex at which the rim sits, by |azimuth|
const RIM = [[0, 1.175], [0.10, 1.165], [0.26, 1.10], [0.42, 1.10], [0.62, 1.19], [0.84, 1.36], [1.08, 1.57], [1.4, 1.74], [2.2, 1.78], [Math.PI, 1.76]];
const rimAt = (a) => keys(RIM, Math.abs(a));
// Two arched hollows on the back of the shell, measured around the dome's vertical axis.
const archD = (x, y, z) => {
  const s = Math.atan2(Math.abs(x), -z) * 0.6;
  const dx = (s - 0.40) / 0.33, dy = Math.max((y - 0.24) / 0.27, 0);
  return (Math.hypot(dx, dy) - 1) * 0.29;
};

function dome(a, th) {
  const s = Math.sin(th), c = Math.cos(th);
  const rr = Math.abs(s) ** 0.94 + 0.05 * smooth(1.0, 1.9, th);
  let x = Math.sin(a) * rr * RX; const z = Math.cos(a) * rr * RZ, y = Y0 + c * RY;
  x *= 1 - 0.11 * smooth(0.1, -0.65, z);
  return [x, y, z];
}
function domeN(a, th) {
  if (th < 0.02) return new THREE.Vector3(0, 1, 0);
  const e = 0.01, P = new THREE.Vector3(...dome(a, th)), U = new THREE.Vector3(...dome(a + e, th)).sub(P), V = new THREE.Vector3(...dome(a, th + e)).sub(P);
  return V.cross(U).normalize();
}

function buildShell(G) {
  const nu = 128, nOut = 34, nRim = 6, nIn = 5, nv = nOut + nRim + nIn;
  const hollow = (P) => (P.z < 0.1 ? smooth(0.03, -0.08, archD(P.x, P.y, P.z)) : 0);
  const surf = (a, th, tm, front) => {
    const P = new THREE.Vector3(...dome(a, th)), n = domeN(a, th), h = hollow(P);
    // the brow swells over the eyes; the rear recesses fade out at the rim so the lip stays one smooth curve
    return { P: P.addScaledVector(n, -0.04 * h * smooth(0, 0.3, tm - th) + 0.012 * front * gauss(tm - th - 0.1, 0.12)), h };
  };
  G.grid(nu, nv, (u, v, i, j) => {
    const a = (u * 2 - 1) * Math.PI;
    const tm = rimAt(a), front = 1 - smooth(0.3, 1.2, Math.abs(a));
    const wall = WALL * (1 + 0.3 * front);
    let p, inside = 0, lip = 0, ao = 1, edge = 0;
    if (j <= nOut) {
      const th = tm * (1 - (1 - j / nOut) ** 1.2);
      const S = surf(a, th, tm, front);
      p = S.P.toArray(); ao = 1 - 0.3 * S.h;
      edge = (tm - th) * 0.6;
    } else if (j <= nOut + nRim) {
      const b = ((j - nOut) / nRim) * Math.PI;
      const S = surf(a, tm, tm, front), p0 = S.P, n0 = domeN(a, tm), T = p0.clone().sub(surf(a, tm - 0.02, tm, front).P).normalize();
      p = p0.addScaledVector(n0, -wall / 2 + (Math.cos(b) * wall) / 2).addScaledVector(T, (Math.sin(b) * wall) / 2).toArray();
      inside = smooth(0.62, 1, b / Math.PI); lip = smooth(0, 0.5, b / Math.PI); ao = 1 - 0.35 * (b / Math.PI);
    } else {
      const k = (j - nOut - nRim) / nIn, th = tm * (1 - k * 0.7);
      const S = surf(a, th, tm, front); p = S.P.addScaledVector(domeN(a, th), -wall).toArray(); inside = 1; lip = 1;
    }
    return { p: tilt(p), ao, d: [inside, clamp(edge / 0.3, 0, 1), lip, 0] };
  }, { wrap: true, w: 'shell', part: 0, flip: true });
}
const DOT = (() => { const a = 0.70, th = 0.66; return frame(tilt(dome(a, th)), tiltN(domeN(a, th))); })();

// ---------------------------------------------------------------- body and legs
const BC = [0, 0.315, 0.02], BR = [0.54, 0.235, 0.575];
function bodyPt(d) {
  const l = new THREE.Vector3(d.x * BR[0], d.y * BR[1], d.z * BR[2]);
  if (d.y > 0) l.y *= 1.45;
  if (d.z > 0) l.z *= 0.97 - 0.05 * smooth(0.5, 1, d.z);
  l.x *= 1 - 0.12 * smooth(0.1, -0.65, l.z + BC[2]);
  if (d.z < 0) { l.z *= 0.95; l.x *= 1 + 0.04 * d.z; }
  return tilt(l.add(new THREE.Vector3(...BC)).toArray());
}
const EYE = (() => { const d = new THREE.Vector3(0.30, -0.08, 1).normalize(); return frame(bodyPt(d), tiltN(new THREE.Vector3(d.x * 0.75, 0.0, 1).normalize())); })();

// Each leg is a claw: `o` is the root, `out` the direction it reaches. It drops from the body and hooks back inward.
function hook(o, out, k, w) {
  const O = new THREE.Vector3(...o), D = new THREE.Vector3(out[0], 0, out[1]).normalize(), N = new THREE.Vector3(-D.z, 0, D.x);
  const P = (d, y, f = 0) => O.clone().addScaledVector(D, d * k).addScaledVector(N, f * k).setY(o[1] + y * k).toArray();
  const pts = [P(-0.12, 0.10), P(-0.04, 0.055), P(0.04, 0.015), P(0.11, -0.02, 0.01), P(0.16, -0.08, 0.03), P(0.165, -0.15, 0.05), P(0.135, -0.21, 0.08), P(0.08, -0.245, 0.11), P(0.02, -0.245, 0.135), P(-0.02, -0.225, 0.15)];
  return { w, pts, n: N.toArray() };
}
const LEGS = [hook([0.235, 0.272, 0.31], [0.85, 0.55], 0.95, 0.084), hook([0.12, 0.250, 0.12], [0.8, 0.6], 0.87, 0.076)];
for (const L of LEGS) {
  L.c = new THREE.CatmullRomCurve3(L.pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  L.j = [0.16, 0.42, 0.66];
  L.jp = L.j.map((t) => L.c.getPointAt(t).toArray());
  L.tip = L.c.getPointAt(1).toArray();
}
const lname = (i, j) => `l${i}_${j}L`;

function buildBody(G) {
  G.grid(48, 28, (u, v) => {
    const a = u * TAU, b = (v - 0.5) * Math.PI;
    return { p: bodyPt(new THREE.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b))) };
  }, { wrap: true, w: 'shell', part: 0.5 });
  G.both(() => LEGS.forEach((L, i) => {
    const bones = L.j.map((_, j) => lname(i, j));
    const prof = (t) => (t < 0.45 ? lerp(0.7, 1.0, smooth(0.05, 0.45, t)) : 0.03 + 0.97 * (1 - ((t - 0.45) / 0.55) ** 1.7)) * (t > 0.98 ? Math.sqrt(Math.max(0, (1 - t) / 0.02)) : 1);
    G.tube(L.pts, {
      nu: 16, nv: 30, part: 1, up: L.n,
      w: (t) => L.w * prof(t), h: (t) => L.w * 0.8 * prof(t),
      // a keel along the outer edge of the claw
      shape: (cu, sv, t) => [cu * (1 + 0.12 * smooth(0.2, 0.6, t) * Math.max(0, cu) ** 3), sv * (1 - 0.15 * Math.abs(cu))],
      at: (t, cu) => ({ w: chainW(bones, L.j.slice(1), t, 0.1), d: [t, i, cu * 0.5 + 0.5, 0], ao: 0.4 + 0.6 * smooth(0.12, 0.46, t) }),
    });
  }));
}

// ---------------------------------------------------------------- shading
const fr = (n, F) => `const vec3 ${n}P=${v3(F.p.toArray())}, ${n}N=${v3(F.n.toArray())}, ${n}X=${v3(F.X.toArray())}, ${n}Y=${v3(F.Y.toArray())};`;
const GLSL_HEAD = /* glsl */`
${fr('E', EYE)}
${fr('D', DOT)}
const float CT=${f5(ct)}, ST=${f5(st)};
vec3 untilt(vec3 p){ float y=p.y-${f5(PY)}; return vec3(p.x, ${f5(PY)}+y*CT+p.z*ST, -y*ST+p.z*CT); }
vec3 retilt(vec3 n){ return vec3(n.x, n.y*CT-n.z*ST, n.y*ST+n.z*CT); }
float archD(vec3 l){ float s=atan(l.x,-l.z)*.6; return (length(vec2((s-.40)/.33, max((l.y-.24)/.27,0.)))-1.)*.29; }
float eAA(float d){ float w = clamp(fwidth(d), .004, .25)*.8; return 1.-smoothstep(-w, w, d); }
`;
const GLSL = /* glsl */`
if (vAux.z < .25) {
  vec3 l = untilt(q);
  float edge = vP0.y*.3;
  col = mix(uPal[1], uPal[0], smoothstep(.12,.72,l.y));
  float nz = texture2D(uNoise, untilt(p).xz*.9+l.y*.4).g;
  col *= .95+.09*nz;
  // arched hollows on the back
  float ad = l.z < .1 ? archD(l) : 1.;
  float onRim = vP0.z;
  float hol = smoothstep(.01,-.02,ad);
  col = mix(col, col*vec3(.80,.72,.74), hol);
  col = mix(col, col*.8, hol*(1.-smoothstep(0.,.09,-ad)));
  // brow crease above the central point
  float g3 = max(l.x+.002, max(edge-.08, .3-l.z)) + smoothstep(.0,.08,edge)*.006;
  float gd = min(abs(ad), g3) + onRim*.03;
  col = mix(col, col*vec3(.84,.76,.76), (1.-smoothstep(0.,.03,gd))*.8);
  float line = fAA(gd-.005);
  gBump = retilt(vec3((1.-smoothstep(0.,.025,g3))*.35*side*(1.-onRim), 0., 0.));
  // lighter worn lip
  col = mix(col, col*1.12+vec3(.02,.012,0.), (1.-smoothstep(0.,.05,edge))*.6*(1.-hol));
  col = mix(col, uPal[2], line*.9);
  gGloss = .65*(1.-line); gGlossP = 34.; gSheen = 1.-line;
  // the two small eyes on top of the shell
  vec3 dd = q-DP; vec2 de = vec2(dot(dd,DX)/.046, dot(dd,DY)/.036);
  float dm = step(abs(dot(dd,DN)),.08);
  float dsh = length(de)-1.;
  col = mix(col, col*.7, (1.-smoothstep(0.,.5,dsh))*dm*.6);
  float dot1 = eAA(dsh)*dm;
  vec3 dc = mix(vec3(.012,.01,.012), vec3(.5,.5,.55), eAA(length(vec2(de.x*side,de.y)-vec2(.3,.35))-.28));
  col = mix(col, dc, dot1); gEye = dot1*.7; gGloss*=1.-dot1;
  if (uFx.x > 0.) {
    float w = mix(.9,-.9,fract(uFx.y));
    float s = l.z*.8 + (l.y-.4)*.6 + p.x*.3;
    gEmit += uGlowC*(fG(s-w,.07)+.5*fG(s-w-.16,.025))*uFx.x*.8;
  }
  gEmit += uGlowC*line*uFace.z*.7;
  float ins = smoothstep(.3,.7,vP0.x);
  col = mix(col, uPal[2]*.22, ins); gGloss*=1.-ins; gSheen*=1.-ins; gIn=ins*.8; gEmit*=1.-ins; gBump*=1.-ins; gEye*=1.-ins;
} else if (vAux.z < .75) {
  vec3 l = untilt(p);
  // near-black body with a cool sheen along the lower front
  float low = smoothstep(.235,.19,l.y-l.x*l.x*.4)*smoothstep(-.2,.4,l.z);
  col = mix(uPal[3], uPal[4], low*.75*smoothstep(.08,.16,l.y));
  col = mix(col, uPal[4]*.5, .4*smoothstep(.2,.1,l.y));
  // faint belly plates, seen only when flipped
  float belly = smoothstep(.15,.10,l.y)*(1.-smoothstep(.12,.2,abs(l.x)))*(1.-smoothstep(.05,.2,l.z));
  float seg = abs(fract(l.z*7.+abs(l.x)*1.5)-.5);
  col += uPal[4]*.25*belly*smoothstep(.02,.12,seg);
  gIn = .95; gForm = 0.;
  vec3 ed = q-EP;
  vec2 e = vec2(dot(ed,EX)/.080, dot(ed,EY)/.076);
  if (dot(ed,EN) > -.2 && p.z > .1) {
    float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w, wide=uEye2.z;
    e -= vec2(uEye2.x*side*.28, uEye2.y*.22);
    e /= 1.+.14*wide;
    float shut = step(.5,max(happy,hurt));
    float ux = clamp(e.x,-1.2,1.2), bow = max(1.-ux*ux,0.);
    float r = length(e);
    float top = min(mix(1.3,-.1,blink), mix(1.6, .30+.55*ux, angry));
    float bot = max(mix(-1.3,-.1,blink), mix(-1.6, -.72, angry));
    float ap = max(r-1., max(e.y-top, bot-e.y));
    float open = eAA(ap)*(1.-shut)*step(blink,.9);
    float cl = eAA(max(abs(e.y+.1+.12*bow)-.12*(.4+.6*bow), abs(e.x)-.85))*step(.9,blink)*(1.-shut);
    vec2 hp = e-vec2(0.,-.55);
    float hdist = max(abs(length(hp)-.85)-.2, -hp.y+.2);
    float xdist = min(cSeg(e, vec2(.65,.62), vec2(-.6,0.)), cSeg(e, vec2(.65,-.62), vec2(-.6,0.)))-.19;
    float hw = step(.5,hurt);
    float alt = mix(hdist, xdist, hw);
    float altM = eAA(alt)*shut;
    float m = max(max(open, cl), altM);
    vec3 ec = mix(mix(uPal[7],uPal[8],.25), uPal[7], smoothstep(0.,.7,r));
    ec = mix(ec, uPal[8], smoothstep(.76,.93,r)*.85);
    ec = mix(mix(uPal[7], uPal[8], .35), ec, open);
    float dim = 1.-uFx.z*.75;
    float I = (.55 + uFx.w*.6 + .06*sin(uFace.w*3.))*dim;
    col = mix(col, ec*(.55+.45*dim), m);
    gEye = m;
    float halo = max(mix(ap, alt, shut), 0.);
    halo = mix(halo, 2., step(.9,blink)*(1.-shut));
    gEmit += uPal[7]*(exp(-halo*4.)*.22*(1.-m) + m*.25)*I;
  }
} else {
  float tt = vP0.x;
  col = mix(uPal[6], uPal[5], smoothstep(.18,.55,tt));
  col = mix(col, uPal[5]*1.08+vec3(.03,.03,.01), smoothstep(.6,1.,tt)*.6);
  col *= mix(vec3(1.), vec3(.74,.64,.62), vP0.y);
  gGloss=.45; gGlossP=36.; gSheen=.6;
}
`;

// ---------------------------------------------------------------- animation
const K = channels({
  lift: 'y', fwd: 'z', shift: 'x', pitch: 'tilt', yaw: 'spin', crouch: 'hy',
  tuck: 'aux', open: 'aux2', reach: 'fold', raise: 'flap', scrL: 'fyL', scrR: 'fyR',
  kick: 'fx', sheen: 'puff', dim: 'jaw', flare: 'ear', splay: 'by',
});
const hid = { tuck: 1, crouch: 0.2, pitch: 0.1, blink: 1 };
const wind = { fwd: -0.1, crouch: 0.05, pitch: -0.18, yaw: -0.25, raise: 0.8, open: 0.8, angry: 1, flare: 0.5 };
const strike = { fwd: 0.2, lift: 0.05, pitch: -0.06, yaw: 0.25, reach: 0.7, raise: 0.4, open: -0.2, scrL: 0.8, scrR: 0.3, angry: 1, flare: 1 };
const inhale = { fwd: -0.07, crouch: 0.04, pitch: 0.12, tuck: 0.3, angry: 0.8, glow: 0.5, flare: 0.6 };
const exhale = { fwd: 0.08, crouch: 0.04, pitch: -0.24, raise: 0.6, open: 0.9, splay: 0.4, angry: 1, glow: 0.6, shake: 0.5, flare: 1.2 };
const hit = { fwd: -0.12, lift: 0.03, pitch: -0.26, roll: 0.15, raise: 0.6, open: 1, kick: 1, hurt: 1 };
const cheer = { lift: 0.24, pitch: -0.19, raise: 0.9, open: 0.8, kick: 1.5, happy: 1, flare: 0.6 };
const land = { crouch: 0.06, pitch: 0.05, splay: 0.6, open: 0.3, happy: 1, kick: 0.6 };
const ko = { down: 1, roll: 2.75, pitch: -0.15, crouch: 0.3, open: 0.1, tuck: 0.12, blink: 1, dim: 1 };
const roar = { crouch: 0.05, pitch: -0.22, raise: 1, open: 1, kick: 1, angry: 1, flare: 1.2 };

const clips = {
  intro: K.clip(1.3, [
    [0, hid], [0.12, { ...hid, roll: 0.1 }], [0.2, { ...hid, roll: -0.1 }], [0.28, { ...hid, blink: 0, tuck: 0.8, crouch: 0.12, pitch: -0.04, flare: 1 }],
    [0.42, { lift: 0.18, pitch: -0.22, raise: 1, open: 1, wide: 1, flare: 1.2, kick: 1 }, 'out'],
    [0.54, { crouch: 0.06, splay: 0.6, angry: 0.8 }, 'in'],
    [0.66, { ...roar, shake: 0.5 }, 'back'], [0.84, { ...roar, shake: 0.2 }], [1, {}],
  ]),
  attack: K.clip(0.75, [[0, {}], [0.28, wind, 'out'], [0.44, strike, 'snap'], [0.58, { ...strike, yaw: -0.25, scrL: 0.2, scrR: 0.8, fwd: 0.18 }, 'out'], [0.74, { ...strike, yaw: -0.15, fwd: 0.14, scrR: 0.7 }], [1, {}]]),
  shoot: K.clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, fwd: 0.05, shake: 0.3 }], [1, {}]]),
  charge: K.clip(1.1, [
    [0, {}], [0.25, { crouch: 0.06, pitch: 0.12, tuck: 0.35, splay: 0.5, angry: 1, glow: 0.4, shake: 0.4, sheen: 0.6, flare: 0.5 }, 'out'],
    [0.8, { crouch: 0.07, pitch: 0.05, splay: 0.7, open: 0.5, angry: 1, glow: 1, shake: 1, sheen: 1, flare: 1.5 }], [1, {}],
  ]),
  hit: K.clip(0.6, [[0, { ...hit, pitch: -0.19 }], [0.2, hit, 'out'], [0.55, { fwd: -0.04, crouch: 0.05, pitch: 0.12, tuck: 0.4, angry: 0.7, blink: 0.4 }], [1, {}]], { scaled: true }),
  faint: K.clip(1.1, [
    [0, hit], [0.2, { ...hit, lift: 0.1, roll: 0.4 }, 'out'], [0.4, { lift: 0.35, roll: 1.6, pitch: -0.15, kick: 1.5, open: 1, hurt: 1, down: 0.3 }, 'out'],
    [0.62, { ...ko, blink: 0.3, dim: 0.2, kick: 1.5 }, 'in'], [0.72, { ...ko, crouch: 0, lift: 0.06, roll: 2.6, blink: 0.3, dim: 0.3, kick: 1.2 }, 'out'],
    [0.82, { ...ko, blink: 0.4, dim: 0.5, kick: 0.8 }, 'in'], [1, ko],
  ], { hold: true }),
  guard: K.clip(0.9, [
    [0, {}], [0.08, { lift: 0.04, pitch: -0.08, wide: 1 }],
    [0.22, { tuck: 0.85, crouch: 0.16, pitch: 0.16, angry: 1, blink: 0.3, glow: 0.4, sheen: 1 }, 'out'],
    [0.32, { tuck: 0.85, crouch: 0.16, pitch: 0.14, roll: 0.05, angry: 1, blink: 0.3, sheen: 1 }],
    [0.76, { tuck: 0.85, crouch: 0.16, pitch: 0.14, angry: 1, blink: 0.3, sheen: 0.8 }], [1, {}],
  ]),
  happy: K.clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, roll: 0.18, yaw: 0.3 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, roll: -0.18, yaw: -0.3 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: K.clip(1.2, [
    [0, {}], [0.18, { pitch: -0.22, roll: 0.15, scrL: 1, raise: 0.4, open: 0.8, angry: 0.7, flare: 0.8 }, 'back'],
    [0.34, { pitch: -0.19, roll: -0.15, scrR: 1, raise: 0.4, open: 0.8, angry: 0.7, flare: 0.8, shift: -0.05 }],
    [0.5, { pitch: -0.22, roll: 0.15, scrL: 1, raise: 0.4, open: 0.8, angry: 0.7, flare: 0.8, shift: 0.05 }],
    [0.66, { pitch: -0.19, roll: -0.15, scrR: 1, raise: 0.4, open: 0.8, angry: 0.7, flare: 0.8, shift: -0.04 }],
    [0.82, { pitch: -0.08, angry: 0.6 }], [1, {}],
  ]),
};
const fast = {
  attack: K.clip(0.55, [[0, wind], [0.28, strike, 'snap'], [0.5, { ...strike, yaw: -0.25, scrL: 0.2, scrR: 0.8, fwd: 0.18 }, 'out'], [0.68, { ...strike, yaw: -0.15, fwd: 0.14 }], [1, {}]]),
  shoot: K.clip(0.8, [[0, inhale], [0.15, exhale, 'snap'], [0.7, { ...exhale, fwd: 0.05, shake: 0.3 }], [1, {}]]),
};
const fidgets = [
  // scuttle sideways and back
  K.clip(2.4, [[0, {}], [0.15, { shift: 0.08, kick: 1, roll: -0.06, yaw: 0.2 }], [0.3, { shift: 0.16, yaw: 0.3, pitch: -0.08 }], [0.5, { shift: 0.16, yaw: 0.3, pitch: -0.09, wide: 0.5 }], [0.7, { shift: 0.04, kick: 1, roll: 0.06 }], [0.85, { shift: 0 }], [1, {}]]),
  // hide, then peek
  K.clip(2.8, [[0, {}], [0.08, { wide: 1, lift: 0.03 }], [0.2, hid, 'out'], [0.45, { ...hid, roll: 0.04 }], [0.6, { tuck: 0.6, crouch: 0.1, pitch: -0.06, yaw: 0.25, wide: 0.6 }], [0.75, { tuck: 0.6, crouch: 0.1, pitch: -0.06, yaw: -0.25, wide: 0.6 }], [0.88, { lift: 0.03, pitch: -0.08 }, 'back'], [1, {}]]),
  // tap a claw
  K.clip(1.8, [[0, {}], [0.2, { scrL: 0.8, pitch: -0.11, roll: -0.08 }], [0.32, { scrL: 0, pitch: -0.06, roll: -0.05 }, 'in'], [0.45, { scrL: 0.8, pitch: -0.11, roll: -0.08 }], [0.57, { scrL: 0, pitch: -0.06, roll: -0.05 }, 'in'], [0.7, { scrL: 0.8, pitch: -0.11, roll: -0.08 }], [0.82, { pitch: -0.04 }, 'in'], [1, {}]]),
  // shake off dust
  K.clip(1.3, [[0, {}], [0.15, { roll: 0.14, yaw: 0.15, blink: 1 }], [0.3, { roll: -0.14, yaw: -0.15, blink: 1 }], [0.45, { roll: 0.12, yaw: 0.12, blink: 1 }], [0.6, { roll: -0.1, yaw: -0.1, blink: 1 }], [0.78, { roll: 0.04 }], [1, {}]]),
];

const FOOT = [0, 0.1, -0.12]; // lean about a point behind the legs so the rear rim stays off the floor
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);

function rig(ctx) {
  const { B, o, u } = ctx;
  const shellP = probes(ctx, ['shell'], 400);
  const limbs = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) LEGS.forEach((T, i) => {
    const L = new Limb(T.j.map((_, j) => B[lname(i, j).replace(/L$/, s)]), [T.tip[0] * sg, T.tip[1], T.tip[2]], [0.1, 0.08, 0.03]);
    L.pr = probes(ctx, L.b.map((b) => b.name), 80);
    L.i = i; L.sg = sg; L.ph = (i + (sg > 0 ? 0 : 1)) % 2 ? Math.PI : 0;
    limbs.push(L);
  });
  const sN = new Spring(110, 8), sR = new Spring(90, 8);
  const M = new THREE.Matrix4(), inv = new THREE.Matrix3(), up3 = new THREE.Vector3();
  let gph = 0, kph = 0, sheenT = 0, prevF = 0, prevY = 0, prevX = 0;

  return {
    pose(c) {
      const { t, dt, mv, bat } = c;
      const tuck = clamp(o.aux, 0, 1), down = clamp(o.down, 0, 1), alive = 1 - down, kick = Math.max(0, o.fx);
      gph += dt * 17 * (mv > 0.01 ? 1 : 0); kph += dt * (6 + kick * 14);
      sheenT = o.puff > 0.02 ? sheenT + dt * 1.4 : 0;
      c.pivot.position.set(0, 0, 0); c.pivot.rotation.set(0, 0, 0); c.pivot.scale.set(1, 1, 1);
      for (const b of c.bones) { b.position.copy(b.userData.rest); b.quaternion.identity(); b.scale.set(1, 1, 1); }

      const br = Math.sin(t * 2.6) * alive, g = Math.sin(gph), g2 = Math.abs(Math.cos(gph));
      const bob = Math.abs(Math.sin(t * 5)) * bat * (1 - mv) * alive;
      const sh = o.shake * 0.007, look = o.hyaw * alive;
      const y = Math.max(0, o.y) - o.hy + br * 0.006 + g2 * 0.03 * mv + bob * 0.015;
      const z = o.z, x = o.x;
      const pitch = o.tilt * lerp(0.75, 1, Math.max(down, smooth(0.02, 0.15, o.y))) + o.lean * 0.6 + clamp(o.hp, -0.4, 0.4) * 0.25 * alive + mv * 0.1 + br * 0.015;
      const roll = o.roll + g * 0.08 * mv + Math.sin(t * 1.4) * 0.015 * alive;
      const yaw = o.spin + look * 0.6 + g * 0.05 * mv;
      if (dt > 0) {
        sN.v += (clamp((z - prevF) / dt, -4, 4) * 5 - clamp((y - prevY) / dt, -4, 4) * 3) * dt;
        sR.v += clamp((x - prevX) / dt, -4, 4) * 5 * dt;
      }
      prevF = z; prevY = y; prevX = x;
      const nS = clamp(sN.step(0, dt), -0.25, 0.25), rS = clamp(sR.step(0, dt), -0.25, 0.25);

      const H = B.hips;
      H.position.x += x + Math.sin(t * 71) * sh; H.position.y += y + Math.sin(t * 83) * sh * 0.5; H.position.z += z;
      H.rotation.set(pitch, yaw, roll);
      pivotAbout(H, FOOT, (1 - down) * (1 - smooth(0.02, 0.15, o.y)));
      B.shell.rotation.set(nS * 0.4, 0, rS * 0.4);
      ground(c, H, shellP, 0.012);
      modelMatrix(c, B.shell, M); inv.setFromMatrix4(M).invert();

      const air = smooth(0.03, 0.15, o.y);
      for (const L of limbs) {
        const { sg, i } = L, [a, b, d] = L.b, front = i === 0 ? 1 : 0.45 * (0.3 + 0.7 * Math.max(air, down));
        const scr = (sg > 0 ? o.fyL : o.fyR) * (i === 0 ? 1 : 0.3);
        const step = Math.sin(gph + L.ph), up = Math.max(0, Math.cos(gph + L.ph)) * mv;
        const kk = Math.sin(kph + i * 2 + sg) * kick;
        const idle = Math.sin(t * 2.6 + i + sg) * 0.03 * alive;
        const raise = (o.flap * front + scr * 0.8);
        const open = o.aux2 * (0.5 + 0.5 * front) + scr * 0.4;
        // keep feet planted while the body bobs or leans
        const plant = (1 - air) * (1 - down) * (1 - clamp(raise, 0, 1));
        const splay = o.by * 0.4 + Math.max(0, -y) * 3 * plant;

        const ext = clamp(raise + Math.max(0, o.fold) * front * 0.7, 0, 1);
        a.position.y += tuck * 0.16 + up * 0.07 - ext * 0.02; a.position.x += sg * (ext * 0.02 - tuck * 0.08); a.position.z += ext * 0.06 - tuck * 0.04 + step * 0.06 * mv;
        a.scale.setScalar(1 - tuck * 0.45);
        turn(a, AX, -ext * 0.55 - step * 0.3 * mv - pitch * plant * 0.8 - up * 0.15 + kk * 0.2);
        turn(a, AZ, sg * (splay + open * 0.25 + ext * 0.3 + up * 0.12 - tuck * 0.6) - roll * plant * 0.8);
        turn(a, AY, sg * (open * 0.2 + ext * 0.35 - o.fold * front * 0.6));
        turn(b, AZ, sg * (open * 0.25 + idle - tuck * 0.5 + kk * 0.2));
        turn(b, AX, air * 0.15);
        turn(d, AZ, sg * (open * 0.3 + idle * 1.5 - tuck * 0.4 + kk * 0.3));
        L.solve(M, 0.004);
        const lo = lowest(ctx, L.pr);
        const dy = lo < 0.008 ? 0.008 - lo : -Math.min(lo - 0.008, 0.07) * plant * (1 - mv) * (1 - tuck) * (1 - clamp(o.fold * 2, 0, 1));
        if (dy) { up3.set(0, dy, 0).applyMatrix3(inv); a.position.add(up3); }
      }
    },
    face() { u.uFx.value.set(clamp(o.puff, 0, 1), sheenT, clamp(o.jaw, 0, 1), clamp(o.ear, 0, 2)); },
  };
}

export default fossil({
  id: 'kabuto', size: 0.72, height: 0.76, radius: 0.6, center: 0.38,
  mouthAt: [0, 0.36, 0.66], mouthBone: 'shell',
  //        shell     shell low  groove    body      sheen     leg       leg dark  eye       eye core
  pal: [0xcf9450, 0x9a6032, 0x55301a, 0x0d0c14, 0x22346c, 0xffd45c, 0xd8962c, 0xff5c78, 0xffc4cc],
  shinyPal: [0x68c0a0, 0x388c78, 0x1a4c44, null, 0x1e4a50, 0xffe066, 0xe0a030, 0xff5a50, 0xffc0a8],
  lines: [0x4a2810, 0x0c0a12, 0x7a4a14], shinyLines: [0x1a4430, 0x0c0a12, 0x7a4a14],
  ao: 0xb09090, glow: 0xffe2a0,
  bones(S) {
    S.bone('hips', 'root', [0, 0.36, 0]); S.bone('shell', 'hips', [0, 0.36, 0]);
    S.both(() => LEGS.forEach((L, i) => L.jp.forEach((p, j) => S.bone(lname(i, j), j ? lname(i, j - 1) : 'shell', p))));
  },
  mesh(G) { buildShell(G); buildBody(G); },
  glslHead: GLSL_HEAD, glsl: GLSL, rig,
  anim: {
    clips, fast, fidgets,
    battle: K.battle({ angry: 0.75, crouch: 0.02, open: 0.35, raise: 0.15, splay: 0.3, flare: 0.3 }),
    windup: K.windup(wind), strike: K.strike(strike),
  },
});
