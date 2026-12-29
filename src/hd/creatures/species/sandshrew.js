import { add, sub, mul, mix, norm, cross, dot, clamp, lerp, smooth, pulse, f, v2, v3, field, eyes, mouth, clipSet, mirror, clip, rot, turn, Spring, pivotAbout, Limb, stepCycle, spline, make } from '../families/sandshrew.js';

// Sandshrew: a stocky armadillo mouse in a brick-plated hide.

const SH = [0.165, 0.52, 0.05], EL = [0.235, 0.455, 0.12], WR = [0.2, 0.425, 0.205];
const HIP = [0.14, 0.27, -0.01], KNEE = [0.205, 0.17, 0.07], ANK = [0.21, 0.065, 0.02];
const THIGH = [0.2, 0.205, 0.035];
const TAIL = [[0, 0.28, -0.1], [0, 0.215, -0.26], [0, 0.2, -0.39], [0, 0.225, -0.5], [0, 0.285, -0.585], [0, 0.35, -0.64]];
const TAILR = [0.14, 0.12, 0.09, 0.06, 0.033, 0.01];
const EAR_A = [0.12, 0.835, -0.01], EAR_B = [0.245, 0.955, -0.05];

// Arc along the hide from the snout, over the crown and down the back.
const SPINE = [[0, 0.6, 0.36], [0, 0.75, 0.29], [0, 0.88, 0.17], [0, 0.93, 0.02], [0, 0.85, -0.13], [0, 0.7, -0.22], [0, 0.54, -0.27], [0, 0.38, -0.28], [0, 0.22, -0.25], [0, 0.1, -0.15]];
const ARC = [0, 0.47, 0.2];

const HEADGLSL = /* glsl */`
// u across in cells, v along in rows, sz cell size in model units. Returns (seam distance, hash, cell y, cell x).
vec4 sBrick(vec2 c, vec2 sz){
  float row = floor(c.y); float uu = c.x + mod(row, 2.) * .5;
  vec2 id = vec2(floor(uu), row), fc = vec2(fract(uu), fract(c.y));
  vec2 d = min(fc, 1. - fc) * sz;
  float r = .016; vec2 dd = max(vec2(r) - d, 0.);
  float dist = (d.x < r && d.y < r) ? r - length(dd) : min(d.x, d.y);
  return vec4(dist, fHash(id + 7.), fc.y, fc.x);
}
vec4 sCyl(vec3 p, vec3 a, vec3 b, vec3 up, float n, float rowH, float rad, float off){
  vec3 ax = normalize(b - a); vec3 X = normalize(cross(up, ax)); vec3 Y = cross(ax, X);
  vec3 d = p - a; float ang = atan(dot(d, X), dot(d, Y) + 1e-6) / 6.2831853;
  return sBrick(vec2(ang * n + .5, dot(d, ax) / rowH + off), vec2(6.2831853 * rad / n, rowH));
}
`;

function arcGLSL() {
  // Piecewise map from the angle about ARC to arc length along SPINE.
  const sp = spline(SPINE), N = 14; let acc = 0, prev = sp(0); const tab = [];
  for (let i = 0; i <= 200; i++) {
    const p = sp(i / 200); acc += Math.hypot(...sub(p, prev)); prev = p;
    let a = Math.atan2(p[2] - ARC[2], p[1] - ARC[1]); if (a > 1) a -= Math.PI * 2; tab.push([a, acc]);
  }
  // angle decreases from snout (positive) to lower back (negative)
  let g = 'float sArc(float a){ float s = 0.;\n';
  const pick = Array.from({ length: N + 1 }, (_, i) => tab[Math.round((i / N) * 200)]);
  g += `if (a > ${f(pick[0][0])}) s = -(a - ${f(pick[0][0])}) * .5;\n`;
  for (let i = 0; i < N; i++) {
    const [a0, s0] = pick[i], [a1, s1] = pick[i + 1];
    g += `else if (a > ${f(a1)}) s = mix(${f(s0)}, ${f(s1)}, (${f(a0)} - a) / ${f(a0 - a1)});\n`;
  }
  const [ae, se] = pick[N];
  return g + `else s = ${f(se)} + (${f(ae)} - a) * .5; return s; }\n`;
}

function tailGLSL() {
  const sp = spline(TAIL), N = 8; let acc = 0, g = '';
  for (let i = 0; i < N; i++) {
    const a = sp(i / N), b = sp((i + 1) / N), L = Math.hypot(...sub(b, a));
    g += `{ vec3 ta=${v3(a)}, ba=${v3(sub(b, a))}; float h=clamp(dot(p-ta,ba)/dot(ba,ba),0.,1.); vec3 r=p-(ta+ba*h); float dl=dot(r,r); if(dl<best){best=dl; ts=${f(acc)}+h*${f(L)}; vec3 ax=normalize(ba); tang=atan(r.x, dot(r, vec3(0.,-ax.z,ax.y))+1e-6);} }\n`;
    acc += L;
  }
  return g;
}

const bodyGLSL = () => /* glsl */`{
  vec3 hide = fPal(0, p.y);
  if (vExt.w > .5) {
    if (vExt.w < 1.5) { // claws
      col = mix(uPal2[5], uPal[5], smoothstep(.15, .6, vExt.y)); gSheen = 1.2; gSpec = .18;
    } else { // ears
      float inner = cFill(vExt.z);
      col = mix(hide, mix(uPal2[6], uPal[6], smoothstep(0., .7, vExt.y)), inner);
      gSheen = .5 * (1. - inner);
    }
  } else {
  float mArm = cLayer(vP0.x);
  vec3 tq = (q - ${v3(THIGH)}) / vec3(.125, .14, .145);
  float mLeg = fFill(min((length(tq) - 1.04) * .13, max(p.y - .16, .13 - q.x)));
  float tailD = p.z + .3 + (p.y - .2) * .25;
  float mTail = fFill(max(tailD, p.y - .5));
  float limb = max(max(mArm, mLeg), mTail);

  // cream underside
  float capY = .65 + .6 * (sqrt(q.x * q.x + .002) - .0447) + .2 * max(.22 - p.z, 0.);
  capY = cSmin(capY, .775, .04);
  float face = fSmax(p.y - capY, (.1 - p.z) + (p.y - .7) * 1.1, .05);
  face = max(face, .55 - p.y);
  float bang = atan(q.x, p.z + .0 + 1e-6);
  float bw = .95 - 3.5 * (p.y - .3) * (p.y - .3);
  float belly = fSmax((bang - bw) * .25, .06 - p.y, .04);
  belly = max(belly, p.y - .66);
  float skinD = cSmin(face, belly, .06);
  float skin = fFill(skinD) * (1. - limb);

  vec3 bc = p - ${v3(ARC)};
  float aa = atan(bc.z, bc.y + 1e-6); if (aa > 1.) aa -= 6.2831853;
  float s = sArc(aa);
  float rr = max(length(bc.yz), .1);
  float across = atan(bc.x, rr) * mix(.3, .4, smoothstep(.2, .7, s));
  const float RH = .13, CW = .2;
  vec2 bcell = vec2(across / CW + .5, s / RH - .3);
  vec4 br = sBrick(bcell, vec2(CW, RH));
  if (bcell.y < 0.) br = vec4(-bcell.y * RH, .5, 1. + bcell.y, .5);
  float fade = 1.;
  if (mArm > .5) {
    br = sCyl(q, ${v3(SH)}, ${v3(add(WR, [-0.01, -0.01, 0.04]))}, vec3(.2, 1., -.2), 4., .1, .075, .55);
  } else if (mLeg > .5) {
    vec3 d = q - ${v3(THIGH)};
    float la = atan(d.y, length(d.xz) + 1e-6), lo = atan(d.x, d.z + 1e-6);
    br = sBrick(vec2(lo / 6.2831853 * 4. + .2, la / .8 + .5), vec2(.18, .11));
    fade = smoothstep(.08, .11, p.y) * (1. - smoothstep(1.1, 1.3, la));
  } else if (mTail > .5) {
    float best = 9., ts = 0., tang = 0.;
    ${tailGLSL()}
    br = sBrick(vec2(tang / 6.2831853 * 4. + .5, ts / .115), vec2(.14, .115));
    fade = 1. - smoothstep(.52, .6, ts);
  }
  float plate = (1. - skin) * fade;
  br.x = min(br.x, mix(1., abs(tailD), step(p.y, .5) * (1. - mLeg)));
  float seam = fLine(br.x, .0026) * plate;
  float bev = mix(1., smoothstep(0., .02, br.x), plate);
  vec3 hc = hide * mix(1., .965 + .06 * br.y, plate) * mix(.92, 1.02, bev);
  hc = mix(hc, uPal[4], seam * .7);
  float edge = skinD + limb;
  hc = mix(hc, uPal[4], fLine(skinD, .003) * (1. - limb) * .7);
  hc *= mix(.9, 1., smoothstep(0., .025, edge));
  vec3 sc = fPal(7, p.y);
  sc *= mix(vec3(.86, .8, .8), vec3(1.), smoothstep(0., .035, -skinD));
  col = mix(hc, sc, skin);
  gSheen = mix(.7 * (1. - seam), .15, skin);
  gSpec = .05 * (1. - skin) * (1. - seam);
  gBump = bev * .0022 + (1. - smoothstep(-.01, .012, -edge)) * .004 * (1. - limb);
  }
}`;

// ---------- animation ----------
// aux: curl. aux2: draw arms inward. fold: roll in. flap: wrap tail. jaw: tuck legs.
const crouch = { hy: -0.05, lean: 0.2, hp: 0.1, sq: 0.1, fw: 0.1, bend: 0.3 };
const curl = { aux: 1, hy: -0.08, lean: 0.45, hp: 0.45, fw: 0.2, up: 0.25, aux2: 0.5, bend: 0.4, blink: 1, flap: 1, jaw: 1, sq: 0.05 };
const roar = { lean: -0.2, hp: -0.25, sq: -0.06, up: 0.6, fw: 0.5, aux2: -0.2, mouth: 1, angry: 0.8, tLift: 0.5, wag: 1, ear: 0.4 };
const wind = { hz: -0.06, hy: -0.04, twist: -0.45, lean: -0.1, hyaw: 0.35, sq: 0.08, upR: 0.9, fwR: 0.8, fwL: 0.3, aux2: 0, angry: 1, mouth: 0.3, tCurl: -0.5 };
const strike = { hz: 0.11, hy: -0.03, twist: 0.5, lean: 0.3, hyaw: -0.4, hp: -0.25, sq: -0.06, upR: 0.15, fwR: 0.85, aux2: 0.45, fwL: -0.4, upL: 0.4, angry: 1, mouth: 1, fzL: 0.07, tCurl: 0.6 };
const scoop = { hy: -0.06, hz: -0.04, lean: 0.4, hp: -0.15, fw: -0.6, up: 0.3, sq: 0.08, angry: 0.8, glow: 0.3 };
const fling = { hz: 0.05, lean: -0.12, hp: -0.15, fw: 1.0, up: 0.35, sq: -0.06, angry: 1, mouth: 1, tLift: 0.5, glow: 0.4 };
const hit = { z: -0.07, hz: -0.04, lean: -0.3, hp: -0.25, hr: 0.15, sq: 0.1, up: 0.6, fw: 0.4, hurt: 1, mouth: 0.7, ear: -0.6 };
const cheer = { y: 0.16, sq: -0.08, lean: -0.12, hp: -0.2, up: 1.0, fw: 0.6, happy: 1, mouth: 0.9, blush: 1, wag: 1.5, tLift: 0.6, fy: 0.04, ear: 0.5 };
const land = { hy: -0.05, sq: 0.12, up: 0.4, fw: 0.2, happy: 1, mouth: 0.6, blush: 1, wag: 1.5, ear: -0.3 };
const ko = { down: 1, blink: 1, mouth: 0.3, up: 0.7, fw: 0.1, hp: -0.15, hr: 0.25, jaw: 0.6, tCurl: 0.9, ear: -0.5 };
const flick = { hy: -0.05, lean: 0.35, twist: -0.3, hyaw: 0.2, hp: -0.3, fwR: -0.5, upR: 0.3, angry: 0.8, mouth: 0.3 };
const toss = { hy: -0.02, lean: 0.12, twist: 0.35, hyaw: -0.25, hp: -0.15, fwR: 1.0, upR: 0.3, angry: 0.8, mouth: 0.7, wag: 1 };

const anim = {
  plan: 'biped', fall: 'none', headAmp: 0.7, stride: 0, lift: 0, cadence: 12, waddle: 0.1, wagRate: 2.4, squash: 0.7,
  battle: { hy: -0.025, lean: 0.12, hp: -0.1, up: 0.1, fw: 0.25, bend: 0.2, fzL: 0.04, fzR: -0.04, angry: 0.4, tLift: 0.15, wag: 0.2 },
  windup: { hz: -0.06, hy: -0.05, lean: -0.1, hp: 0.1, sq: 0.08, up: 0.4, fw: -0.3, bend: 0.2, tLift: 0.3, aux: 0, flap: 0 },
  strike: { hz: 0.1, hy: -0.02, lean: 0.25, hp: -0.15, sq: -0.06, up: 0.2, fw: 0.7, tLift: 0.1, aux: 0, flap: 0 },
  ...clipSet({
    // rolls in curled up, then pops open
    intro: [1.5, [[0, { ...curl, fold: 0.5 }], [0.28, { ...curl, fold: 0 }, 'out'], [0.4, { ...crouch, angry: 0.6 }], [0.55, { ...roar, y: 0.08, shake: 0.4 }, 'back'], [0.82, { ...roar, shake: 0.2 }], [1, {}]]],
    attack: [0.85, [[0, {}], [0.25, wind, 'out'], [0.4, strike, 'snap'], [0.5, { ...strike, upL: 0.8, fwL: 0.5, aux2: 0.2 }], [0.62, mirror(strike), 'snap'], [0.78, { ...mirror(strike), hz: 0.09, mouth: 0.5 }], [1, {}]]],
    shoot: [0.9, [[0, {}], [0.3, scoop, 'out'], [0.45, fling, 'snap'], [0.75, { ...fling, fw: 0.9, mouth: 0.7 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, shake: 0.4, fw: 0.3, aux2: 0.4 }, 'out'], [0.8, { ...crouch, hy: -0.06, angry: 1, mouth: 0.4, glow: 1, shake: 1, fw: 0.35, aux2: 0.5, tLift: 0.5 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.14 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]]],
    faint: [1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.08 }, 'out'], [0.45, { ...ko, down: 0.25, roll: -0.05, hp: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03 }, 'out'], [1, ko]]],
    guard: [1.0, [[0, {}], [0.22, { ...curl, glow: 0.4 }, 'out'], [0.5, { ...curl, shake: 0.3, glow: 0.2 }], [0.78, curl], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.2, [[0, {}], [0.18, flick, 'out'], [0.32, toss, 'snap'], [0.48, flick], [0.62, toss, 'snap'], [0.82, { ...toss, fwR: 0.6 }], [1, {}]]],
  }),
  fidgets: [
    clip(2.6, [[0, {}], [0.2, { lean: 0.35, hp: 0.3, hy: -0.03 }], [0.3, { lean: 0.35, hp: 0.18, hy: -0.03 }], [0.4, { lean: 0.35, hp: 0.32, hy: -0.03, hyaw: 0.2 }], [0.5, { lean: 0.35, hp: 0.18, hy: -0.03, hyaw: 0.2 }], [0.72, { lean: 0.05, hp: -0.2, hyaw: -0.3, hr: 0.2, ear: 0.5 }], [1, {}]]),
    clip(2.0, [[0, {}], [0.18, { aux2: 0.6, fwL: 0.4, fwR: 0.15, hp: 0.3 }], [0.3, { aux2: 0.6, fwL: 0.15, fwR: 0.4, hp: 0.3 }], [0.42, { aux2: 0.6, fwL: 0.4, fwR: 0.15, hp: 0.3 }], [0.54, { aux2: 0.6, fwL: 0.15, fwR: 0.4, hp: 0.3 }], [0.66, { aux2: 0.6, fwL: 0.4, fwR: 0.15, hp: 0.3 }], [0.82, { aux2: 0.2, happy: 1, wag: 1 }], [1, {}]]),
    clip(2.4, [[0, {}], [0.2, { hyaw: 0.55, hr: 0.15, twist: 0.25, ear: 0.4 }], [0.45, { hyaw: 0.55, hr: 0.15, twist: 0.25 }], [0.65, { hyaw: -0.5, hr: -0.12, twist: -0.2, ear: 0.4 }], [0.85, { hyaw: -0.5, hr: -0.12, twist: -0.2 }], [1, {}]]),
  ],
};

function rig(ctx) {
  const { B } = ctx;
  const legs = ['L', 'R'].map((s) => new Limb(ctx, 'thigh' + s, 'calf' + s, 'paw' + s, [0.3, 0, 1]));
  const tail = [0, 1, 2, 3, 4].map((i) => B['tail' + i]);
  const earS = new Spring(160, 9); let prevY = 0, wag = 0;
  return (c) => {
    const { o, t, dt, mv, gait } = c;
    const cu = clamp(o.aux, 0, 1), dn = clamp(o.down, 0, 1), tuck = clamp(o.jaw, 0, 1);
    const y = o.y + o.hy; if (dt > 0) earS.v += clamp((y - prevY) / dt, -3, 3) * dt * 30; prevY = y;
    const es = clamp(earS.step(0, dt), -0.5, 0.5);
    wag += dt * (2.4 + o.wag * 5 + mv * 4);

    B.hips.rotation.x += cu * 0.2 - mv * 0.03;
    B.chest.rotation.x += cu * 0.15;
    B.head.rotation.x += cu * 0.15;
    B.hips.position.y += Math.abs(Math.cos(gait)) * 0.012 * mv;

    ['L', 'R'].forEach((s, i) => {
      const sg = i ? -1 : 1, up = o['up' + s], fw = o['fw' + s];
      const idle = Math.sin(t * 2.6 + i) * 0.04;
      // arms rest forward: fw lifts them, up spreads them, aux2 draws them in
      rot(B['arm' + s], sg, -fw * 0.85 + idle, up * 0.55 - o.aux2 * 0.45, up * 0.55, 'YXZ');
      rot(B['fore' + s], sg, -o.bend * 0.45, -o.aux2 * 0.25, 0);
      rot(B['hand' + s], sg, Math.sin(t * 2.1 + sg) * 0.07 + cu * 0.3, 0, 0);
      const tw = pulse(t, 4.3, 0.25, i * 1.7) + pulse(t, 4.3, 0.2, i * 1.7 - 0.3);
      rot(B['ear' + s], sg, -o.ear * 0.3 - es * 0.4 - cu * 0.4, 0, o.ear * 0.15 - tw * 0.25);

      const [st, lf] = stepCycle(gait + i * Math.PI);
      const L = legs[i];
      rot(L.up, sg, -0.9 * tuck, 0, 0.25 * dn); rot(L.lo, sg, 0.6 * tuck, 0, 0); rot(L.end, sg, 0.5 * tuck, 0, 0);
      L.up.position.y += 0.05 * cu; L.up.scale.setScalar(1 - 0.12 * cu);
      const lift = o['fy' + s] + lf * 0.05 * mv;
      L.place(o.fx, lift, o['fz' + s] + st * 0.075 * mv, lf * 0.25 * mv + o['fy' + s] * 4, 0, 0, tuck);
    });
    tail.forEach((b, i) => {
      const k = (i + 1) / 5;
      const w = Math.sin(wag - i * 0.7) * (0.06 + 0.16 * o.wag) * (0.6 + k * 0.6) * (1 - dn);
      b.rotation.set(Math.max(o.tLift, -0.1) * 0.12 + (i === 0 ? cu * 0.3 : 0) + Math.sin(wag * 0.5 - i) * 0.015, w + o.tCurl * 0.16 * (1 - dn) + o.flap * 0.42 + dn * (i === 0 ? 0.9 : 0.12), 0);
    });
    if (o.fold > 0.001) { pivotAbout(c, [0, 0.36, 0], -o.fold * Math.PI * 2, 0, 0); c.pivot.position.z -= o.fold * 0.8; }
    if (dn > 0) { pivotAbout(c, [0, 0.3, 0], -dn * 1.4, 0, dn * 0.12); c.pivot.position.z += dn * 0.1; }
  };
}

function build(S, def) {
  S.bone('hips', 'root', [0, 0.27, -0.02]);
  S.ball([0, 0.31, -0.01], [0.25, 0.22, 0.245]);
  S.ball([0, 0.3, 0.07], [0.2, 0.19, 0.19], { k: 0.06 });
  S.bone('chest', 'hips', [0, 0.42, -0.03]);
  S.ball([0, 0.49, -0.04], [0.215, 0.21, 0.225], { k: 0.1 });
  S.ball([0, 0.62, -0.06], [0.18, 0.18, 0.18], { k: 0.1 });
  S.ball([0, 0.58, 0.12], [0.14, 0.12, 0.13], { k: 0.1 });
  S.bone('head', 'chest', [0, 0.62, 0.02]);
  S.ball([0, 0.75, 0.07], [0.205, 0.18, 0.205], { k: 0.1 });
  // snout sloping down and forward
  S.limb([0, 0.775, 0.13], [0, 0.655, 0.31], 0.16, 0.045, { k: 0.07 });
  S.limb([0, 0.69, 0.12], [0, 0.632, 0.28], 0.14, 0.04, { k: 0.08 });
  S.both(() => S.ball([0.085, 0.7, 0.14], [0.11, 0.1, 0.12], { k: 0.07 }));
  const F = field(S);

  S.both(() => {
    S.bone('earL', 'head', EAR_A);
    S.with({ group: 'leg', color: 'leg' }, () => {
      S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('pawL', 'calfL', ANK);
      S.ball(THIGH, [0.125, 0.14, 0.145], { bone: 'thighL', k: 0.03 });
      S.limb(add(KNEE, [0.005, -0.03, -0.03]), ANK, 0.08, 0.055, { bone: 'calfL', k: 0.03 });
      S.ball(add(ANK, [0.005, -0.028, 0.04]), [0.064, 0.042, 0.08], { bone: 'pawL', k: 0.025, rot: [0, 0.3, 0] });
    });
  });
  S.with({ group: 'tail', color: 'tail' }, () => {
    const names = S.chain('tail', 'hips', TAIL, TAILR, { kind: 'none', bare: true });
    S.tube(TAIL, TAILR, { bones: names, k: 0.08, sub: 3 });
  });
  S.shell({ tris: 3600, group: 'arm', color: 'arm' }, () => S.both(() => {
    S.bone('armL', 'chest', SH); S.bone('foreL', 'armL', EL); S.bone('handL', 'foreL', WR);
    S.limb(add(SH, [-0.06, 0.02, -0.03]), SH, 0.06, 0.078, { bone: 'armL' });
    S.limb(SH, EL, 0.078, 0.076, { bone: 'armL' });
    S.limb(EL, WR, 0.077, 0.07, { bone: 'foreL', k: 0.03 });
    S.ball(add(WR, [-0.012, -0.012, 0.03]), [0.072, 0.068, 0.072], { bone: 'handL', k: 0.03 });
  }));

  const eyeAt = F.out([0, 0.748, 0.1], [0.66, 0.0, 0.75]);
  const E = eyes(S, F, {
    at: eyeAt, front: 0.25, w: 0.04, h: 0.074, tilt: 0.15, line: 0.003, lineLo: 1,
    color: 0x18203c, color2: 0x2f62b0, color3: 0x0b0d18, closedW: 0.036, closedT: 0.0055, blushAt: [0.02, -0.085], blushGate: 'smoothstep(.62, .65, p.y)',
    shape: 'vec2 ee = e; ee.x *= 1. + .12 * (e.y / er.y); shape = cEll(ee, er);',
    fill: `ec = mix(uIris, uIris3, smoothstep(-.4, .3, ip.y / er.y));
      ec = mix(ec, uIris2, cFill(cEll(ip - vec2(-er.x * .12, -er.y * .66), er * vec2(.7, .3))));
      ec = mix(ec, uIris2 * 1.5, cFill(cEll(ip - vec2(-er.x * .1, -er.y * .74), er * vec2(.45, .16))) * .6);
      vec2 gp = vec2(ip.x * side, ip.y);
      gl = max(cFill(cEll(gp - vec2(er.x * .12, er.y * (.5 - angry * .3)), er * vec2(.56, .32))), cFill(length(gp - vec2(-er.x * .35, -er.y * .5)) - er.x * .14));`,
  });
  const mAt = F.out([0, 0.62, 0.1], [0, -0.1, 1]);
  const M = mouth(S, {
    at: mAt, w: 0.065, open: 0.045, hidden: true, line: 0.003,
    coords: `float ma = atan(p.x, p.z - .1 + 1e-6); m = vec2(ma * .2, p.y - ${f(mAt[1])}); gate = step(.15, p.z) * (1. - cLayer(vP0.x));`,
    curve: '.012 * t * t * (1. - 2. * uEye.y)',
  });
  def.glslFace = M + E;
}

function parts(P) {
  P.both(() => {
    // hand claws: three in a fan
    const hc = add(WR, [-0.012, -0.012, 0.03]), fwd = norm([-0.5, -0.4, 1]);
    const ax = norm(cross(fwd, [0.8, 1, 0])), upv = cross(ax, fwd);
    for (const [a, b] of [[-0.62, 0.1], [0, 0.42], [0.62, 0.1]]) {
      const off = add(mul(ax, a * 0.05), mul(upv, b * 0.05));
      const dir = norm(add(fwd, off, 6));
      P.claw(add(add(hc, off), fwd, 0.055), dir, 0.06, 0.022, { hook: [0, -1, -0.3], w: 'handL', curl: 0.18 });
    }
    // two toe claws
    const fd = norm([0.3, 0, 1]), fx = [fd[2], 0, -fd[0]];
    for (const s of [-1, 1]) {
      const at = add(add(add(ANK, [0.005, -0.032, 0.04]), fd, 0.06), fx, s * 0.028);
      P.claw(at, norm(add(add(fd, [0, -0.12, 0]), fx, s * 0.08)), 0.075, 0.028, { hook: [0, -1, 0], w: 'pawL', curl: 0.15, flat: 0.95 });
    }
    // ear: a cupped triangular wedge
    const ax2 = norm(sub(EAR_B, EAR_A)), L = Math.hypot(...sub(EAR_B, EAR_A));
    let n = norm([0.35, 0.15, 1]); const X = norm(cross(ax2, n)); n = cross(X, ax2);
    const root = add(EAR_A, ax2, -0.04);
    P.grid(20, 10, (u, t) => {
      const a = u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const w = t >= 1 ? 0 : 0.095 * Math.pow(1 - t, 0.8) * (1 + 0.1 * Math.sin(t * 3));
      const th = t >= 1 ? 0 : 0.05 * Math.pow(1 - t, 0.8);
      const cup = s > 0 ? -0.03 * (1 - c * c) * Math.pow(1 - t, 1) : 0;
      const p = add(add(add(root, ax2, t * (L + 0.04)), X, c * w), n, s * th + cup + 0.012 * c * c * (1 - t));
      const inner = Math.max((Math.abs(c) - 0.68) * 0.08, (t - 0.8) * 0.15, -s * 0.05);
      return { p, w: 'earL', ext: [c, t, inner, 2], ao: 0.75 + 0.25 * smooth(0.1, 0.5, t) };
    }, { wrap: true, flip: true });
  });
}

export default make({
  id: 'sandshrew', size: 1.02, height: 0.98, radius: 0.42, center: 0.48,
  res: 0.006, tris: 15000, floor: 0, skinSoft: 0.03,
  base: { c: 0xf6cf4a, c2: 0xe8b23a, lo: 0.05, hi: 0.9 },
  colors: {
    arm: 0xf0c040, leg: 0xf0c040, tail: 0xf0c040, seam: 0xa8742a,
    claw: { c: 0xfffaf0, c2: 0xd8d0c8 }, ear: { c: 0xf6e6cc, c2: 0xd8b8a0 },
    skin: { c: 0xfbeed6, c2: 0xf0d8b8, lo: 0.1, hi: 0.7 },
  },
  shiny: { base: { c: 0xb4dc78, c2: 0x94c060 }, seam: 0x5c8a3a, ear: { c: 0xf4f0d8, c2: 0xc8c8a8 }, skin: { c: 0xfbf6e0, c2: 0xe8e4c4 } },
  line: 0x4a2c14, lineCol: [0x6a4418, 0x3a5424], ao: 0xd8a890, glow: 0xffd070,
  shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xfff0e0 },
  bump: true, glslHead: HEADGLSL + arcGLSL(), glsl: bodyGLSL(),
  build, parts, anim, rig,
  // the arms leave the chest when raised, so keep their baked shadow faint
  fixAO: (ao, x, y, z, c) => (c[0] > 127 ? lerp(ao, Math.max(ao, 0.9), smooth(0.3, 0.36, y) * (1 - smooth(0.6, 0.66, y)) * smooth(0.0, 0.08, z)) : ao),
  settle: (c) => Math.max(smooth(0.2, 0.9, c.o.down), c.o.fold > 0.001 ? 1 : 0),
});
