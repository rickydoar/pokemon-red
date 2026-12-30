import * as THREE from 'three';
import { mon, V, f, v2, v3, curve, ramp, gauss, clamp, lerp, smooth, TAU, frame, frameG, JP, bell, crystal, tentacle, tentacleBones, tentacleMesh, JELLY_GLSL, jellyAnim, jellyRig, spline, chainW, turn, AX } from '../families/tentacruel.js';

// Tentacool: a tall blue bell set with three red crystals, a pointed brow over two peeking eyes,
// a flared skirt and a pair of paddle-tipped tentacles.

const C = V(0, 0.75, 0), RX = 0.225, RY = 0.25, RZ = 0.235;
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Rim height by |azimuth|: a sharp central point, arches over the eyes, then a cape round the back.
const ARCH = curve([[0.26, 0.598], [0.4, 0.622], [0.56, 0.626], [0.72, 0.608], [0.9, 0.575], [1.02, 0.565], [1.2, 0.5], [1.45, 0.49], [1.9, 0.46], [2.5, 0.435], [Math.PI, 0.43]]);
const rimY = (a) => { const x = Math.abs(wrapA(a)); return x < 0.26 ? lerp(0.515, 0.598, (x / 0.26) ** 0.9) : ARCH(x); };
// How far the cape flares out beyond the wall.
const FLARE = curve([[0.95, 0], [1.1, 0.05], [1.4, 0.15], [1.8, 0.15], [2.4, 0.12], [Math.PI, 0.11]]);
const WALL = 0.6;

/** Dome point for azimuth a and polar angle th. */
function dome(a, th) {
  const s = Math.sin(th), c = Math.cos(th), x = Math.abs(wrapA(a));
  // below the equator the wall falls almost straight
  const rr = th < Math.PI / 2 ? s ** 0.9 : 1 - 0.12 * smooth(Math.PI / 2, 2.3, th);
  const y = th < Math.PI / 2 ? C.y + c * RY : C.y - (th - Math.PI / 2) * 0.24;
  // the brow juts forward into a keeled beak
  const beak = Math.max(0, 1 - x / 0.45) ** 1.5 * smooth(1.7, 2.5, th);
  const r = rr + beak * 0.22;
  return V(Math.sin(a) * r * RX, y, Math.cos(a) * r * RZ);
}
const thAt = (y) => (y > C.y ? Math.acos(clamp((y - C.y) / RY, -1, 1)) : Math.PI / 2 + (C.y - y) / 0.24);
function surf(a, s) {
  const x = Math.abs(wrapA(a)), y1 = rimY(a), L = FLARE(x);
  if (y1 >= WALL || L <= 0) return dome(a, thAt(y1) * s);
  // wall down to WALL, then the cape sweeps outward
  const t0 = thAt(WALL), span = (WALL - y1) / 0.24 + L * 2.5, split = t0 / (t0 + span);
  if (s <= split) return dome(a, (s / split) * t0);
  const k = (s - split) / (1 - split), P = dome(a, t0), r0 = Math.hypot(P.x, P.z);
  const r = r0 + L * k ** 1.5, y = lerp(WALL, y1, 1 - (1 - k) ** 1.5) + Math.sin(x * 7) * 0.01 * k * k + 0.02 * smooth(0.7, 1, k) * gauss(x - 1.45, 0.3);
  return V(Math.sin(a) * r, y, Math.cos(a) * r);
}
function domeN(a, th) { const e = 0.01, P = dome(a, th); return dome(a, th + e).sub(P).cross(dome(a + e, th).sub(P)).normalize(); }

/** Map tangent offsets around (a, th) onto the dome. */
const onDome = (a0, th0, tilt = 0) => (x, y) => {
  const cx = x * Math.cos(tilt) - y * Math.sin(tilt), cy = x * Math.sin(tilt) + y * Math.cos(tilt);
  const th = th0 - cy / 0.25, P = dome(a0, th), r = Math.max(0.08, Math.hypot(P.x, P.z));
  const a = a0 + cx / r;
  return { p: dome(a, th), n: domeN(a, th) };
};
const BIG = { a: 1.08, th: 1.1, rx: 0.135, ry: 0.158 }, SMALL = { a: 0, th: 1.52, rx: 0.042, ry: 0.052 };
const gemF = (g) => frame(dome(g.a, g.th), domeN(g.a, g.th));

// Core under the bell, carrying the eyes.
const BC = V(0, 0.585, 0.012), BR = V(0.19, 0.16, 0.198);
const core = (d) => {
  const p = V(d.x * BR.x, d.y * BR.y, d.z * BR.z);
  if (d.y < 0) p.y *= 0.85;
  return p.add(BC);
};
const EYE = (() => { const d = V(0.5, 0.07, 1).normalize(), p = core(d); return frame(p, V(d.x / BR.x, 0.0, d.z / BR.z)); })();

// Lower face plate, hugging the core and arching up in the middle.
const FL = 1.35;
function flap(a, s) {
  const aa = Math.abs(a), bot = lerp(0.505, 0.46, smooth(0, 0.9, aa)) + 0.08 * smooth(1.0, FL, aa);
  const top = lerp(0.575, 0.6, smooth(0.6, 1.05, aa)), y = lerp(top, bot, s);
  const dy = (y - BC.y) / (BR.y * (y < BC.y ? 0.85 : 1)), rc = Math.sqrt(Math.max(0.05, 1 - dy * dy)) * 0.196;
  const r = lerp(rc - 0.012, Math.max(rc + 0.012, 0.2 - 0.02 * s), smooth(0.15, 0.7, s)) + 0.016 * Math.max(0, 1 - aa / 0.35) * smooth(0.2, 0.8, s) - 0.04 * smooth(1.05, FL, aa);
  return V(Math.sin(a) * r * 0.98, y, Math.cos(a) * r * 1.02 + 0.012);
}

const ARM = tentacle('arm', [[0.09, 0.52, 0.08], [0.13, 0.42, 0.12], [0.2, 0.33, 0.1], [0.27, 0.25, 0.04], [0.31, 0.15, 0.06], [0.3, 0.07, 0.13], [0.26, 0.04, 0.2]], { sided: true, n: 6, r: 0.013, club: 0.05, clubAt: 0.55, flat: 0.45, cap: 0.1, groove: 0.5, nu: 14, nv: 36, up: [0.6, 0.3, 1], twist: 0.3 });

function mesh(M) {
  bell(M, { nu: 88, nOut: 26, nIn: 6, surf, wall: (a, s) => lerp(0.03, 0.015, s), inner: 0.4, len: () => 0.55,
    sAt: (v) => 1 - (1 - v) ** 1.25,
    az: (u) => { const x = u * 2 - 1; return Math.sign(x) * Math.PI * (0.7 * Math.abs(x) + 0.3 * x * x); },
    weight: (a, s) => { const k = smooth(0.6, 0.95, s) * smooth(1.0, 1.5, Math.abs(a)); return [['bell', 1 - k], ['skirt', k]]; } });
  M.both(() => crystal(M, onDome(BIG.a, BIG.th, -0.25), BIG.rx, BIG.ry, 0.045, { nu: 32, nv: 10, egg: 0.08 }));
  crystal(M, onDome(SMALL.a, SMALL.th), SMALL.rx, SMALL.ry, 0.02, { nu: 20, nv: 7, small: true });
  M.blob(null, null, { nu: 40, nv: 20, shape: core, part: JP.body, w: 'body', at: (d) => ({ ao: lerp(1, 0.6, smooth(0.1, 0.6, d.y)) }) });
  bell(M, { nu: 36, nOut: 8, nIn: 4, surf: flap, a0: -FL, a1: FL, wrap: false, wall: (a, s) => lerp(0.03, 0.014, s), inner: 0.9, len: () => 0.12, part: JP.beak, weight: () => 'body' });
  M.both(() => tentacleMesh(M, ARM));
}

const G1 = gemF(BIG), G2 = gemF(SMALL);
const glslHead = JELLY_GLSL + frameG('E', EYE) + frameG('G', G1) + frameG('S', G2) + /* glsl */`
float gemD(vec3 q, vec3 P, vec3 N, vec3 X, vec3 Y, vec2 r){ vec3 d = q-P; return (length(vec2(dot(d,X), dot(d,Y))/r)-1.)*r.x + max(-dot(d,N)-.12, 0.); }
`;
const glsl = /* glsl */`
if (part == ${JP.bell} || part == ${JP.beak}) {
  float ins = vP0.x, edge = vP0.y*.25;
  col = jBell((p.y-.45)/.5);
  if (part == ${JP.bell}) {
    float gd = min(gemD(q, GP, GN, GX, GY, ${v2(BIG.rx, BIG.ry)}), gemD(q, SP, SN, SX, SY, ${v2(SMALL.rx, SMALL.ry)}));
    col = mix(col, uPal[8], (1.-smoothstep(0., .03, gd))*.35);
    // crease lines beside the brow point
    float az = atan(q.x, q.z);
    float cr = abs(az - (.2 + (p.y-.6)*2.6))*.2;
    col = mix(col, uPal[8], tAA(cr-.0025)*smoothstep(.59, .61, p.y)*(1.-smoothstep(.66, .69, p.y))*.6);
  }
  if (part == ${JP.beak}) {
    col = mix(col, uPal[8], tAA(q.x-.0025)*(1.-smoothstep(.56, .6, p.y))*.6);
    col *= mix(.9, 1., smoothstep(.6, .54, p.y));
  }
  jSkin(col, ins, edge);
  if (part == ${JP.bell}) col = mix(col, uPal[5], smoothstep(.3, .7, ins)*smoothstep(.1, -.05, p.z)*.7);
} else if (part == ${JP.gem}) {
  col = jGem(vP0.xy*2.-1., vP0.z, side);
} else if (part == ${JP.body}) {
  col = mix(uPal[1]*.95, uPal[5], smoothstep(.5, .45, p.y)*.7);
  col = mix(col, uPal[5], smoothstep(.0, -.12, p.z));
  vec3 ed = q-EP; vec2 e = vec2(dot(ed, EX)/.058, dot(ed, EY)/.056);
  if (dot(ed, EN) > -.06 && length(e) < 1.6) {
    vec3 ec; float ol = tEye(e, .6, .28, -1.2, vec2(-.25, -.25), vec2(.13, .3), .1, ec, side);
    float m = tEye(e, .6, .28, -1.2, vec2(-.25, -.25), vec2(.13, .3), 0., ec, side);
    col = mix(col, uPal[8]*.35, ol); col = mix(col, ec, m); gEye = m;
  }
} else {
  col = jArm(vP0.x, vP0.y*2.-1., vP0.z*2.-1., 1.);
}
`;

export default mon({
  id: 'tentacool', size: 1.08, height: 1.0, hover: 0.14, radius: 0.36, center: 0.55, replace: true,
  mouthAt: [0, 0.52, 0.26], mouthBone: 'body',
  pal: [0x8adcf8, 0x58b4e8, 0x2c4c80, 0xd8284a, 0xff8aa0, 0x1c2238, 0xb4aaa4, 0x7a706e, 0x2a6aa8],
  shinyPal: [0xc8b8ff, 0x9a84e8, 0x4a3a88, 0x2cb04a, 0xa8f0a0, 0x241c38, null, null, 0x6a54b8],
  lines: [0x1a3a66, 0x1a3a66, 0x5a0c20, 0x1a3a66, 0x3a3230, 0x1a3a66, 0x1a3a66],
  shinyLines: [0x3a2a70, 0x3a2a70, 0x0c4a1c, 0x3a2a70, 0x3a3230, 0x3a2a70, 0x3a2a70],
  ao: 0x8890c8, glow: 0xff7090,
  build(S) {
    S.bone('hips', 'root', [0, 0.6, 0]); S.bone('body', 'hips', [0, 0.6, 0]); S.bone('bell', 'hips', [0, 0.62, 0]);
    S.ball([0, 0.6, 0], 0.1);
    S.bone('skirt', 'bell', [0, 0.56, -0.05]);
    S.both(() => tentacleBones(S, ARM));
  },
  mesh, glslHead, glsl, anim: jellyAnim(1),
  rig: (ctx) => jellyRig(ctx, {
    hover: 0.14, center: [0, 0.68, 0], body: ['bell', 'body', 'skirt'], drop: 0.42,
    arms: [{ T: ARM, side: 1 }, { T: ARM, side: -1 }],
    brims: [{ bone: 'skirt', out: [0, 0, -1], amp: 0.2, grow: 0.12 }],
  }),
});
