import * as THREE from 'three';
import { add, sub, mul, mix, norm, cross, dot, len, clamp, lerp, smooth, pulse, f, v2, v3, field, eyes, mouth, clipSet, clip, rot, turn, turnMore, Spring, pivotAbout, Limb, stepCycle, bez, make } from '../families/sandshrew.js';

// Nidoran♀: a small, wary quadruped with great dish ears, whiskers and a buck tooth.

const HC = [0, 0.48, 0.16];
const BC = [0, 0.265, -0.15];
const FLEG = [[0.11, 0.24, 0.14], [0.12, 0.14, 0.14], [0.125, 0.055, 0.18]];
const HLEG = [[0.14, 0.23, -0.17], [0.18, 0.14, -0.1], [0.175, 0.055, -0.19]];
const HAUNCH = [0.16, 0.205, -0.175];
const EAR_O = [0.15, 0.53, 0.07];
const EAR_X = norm([0.85, 0.38, -0.5]);
const EAR_N = norm(cross(EAR_X, cross([0.55, 0.15, 0.85], EAR_X)));
const EAR_Y = cross(EAR_N, EAR_X);

// Ear outline in ear space (x outward, y up).
const EAR_PTS = [[-0.05, 0.0], [-0.01, 0.09], [0.06, 0.155], [0.15, 0.195], [0.24, 0.195], [0.32, 0.16], [0.39, 0.11], [0.45, 0.075], [0.455, 0.06], [0.41, 0.03], [0.375, -0.03], [0.34, -0.1], [0.29, -0.15], [0.24, -0.168], [0.15, -0.165], [0.06, -0.13], [-0.02, -0.07]];
const EAR_C = [0.18, 0.01];

function earOutline(n) {
  const c = new THREE.CatmullRomCurve3(EAR_PTS.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
  const pts = c.getSpacedPoints(n).slice(0, n).map((p) => [p.x, p.y]);
  let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
  if (area < 0) pts.reverse();
  return pts;
}
const BOWL = [[0.02, 0.0], [0.05, 0.08], [0.11, 0.135], [0.19, 0.16], [0.27, 0.145], [0.34, 0.1], [0.37, 0.06], [0.35, -0.02], [0.31, -0.09], [0.26, -0.13], [0.16, -0.132], [0.08, -0.1], [0.03, -0.05]];
function polyDist(poly, x, y) {
  let d = 1e9, inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i], ex = bx - ax, ey = by - ay;
    const h = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1);
    d = Math.min(d, Math.hypot(x - ax - ex * h, y - ay - ey * h));
    if ((ay > y) !== (by > y) && x < ax + ((y - ay) / ey) * ex) inside = !inside;
  }
  return inside ? -d : d;
}

const SPOTS = [ // center, radii, tilt
  [[0.18, 0.32, -0.03], [0.032, 0.042], 0.4],
  [[0.2, 0.235, 0.03], [0.022, 0.028], 0.3],
  [[0.26, 0.215, -0.22], [0.042, 0.056], -0.3],
  [[0.25, 0.125, -0.14], [0.016, 0.018], 0],
  [[0.14, 0.4, -0.17], [0.028, 0.036], 0.6],
];

const bodyGLSL = /* glsl */`{
  vec3 skin = fPal(0, p.y);
  col = skin; gSheen = .45;
  if (vExt.w > 2.5) { // ear
    vec2 e = vExt.xy;
    float inner = cFill(vExt.z);
    vec2 d = e - vec2(.15, .005);
    float disc = cEll(cRot(.25) * d, vec2(.125, .13));
    vec3 deep = mix(uPal2[2], uPal[2], smoothstep(-.15, .15, e.y));
    vec3 lite = mix(uPal2[3], uPal[3], smoothstep(-.1, .12, e.y));
    lite *= mix(.85, 1.05, smoothstep(.0, .2, e.x));
    vec3 ic = mix(deep, lite, cFill(disc));
    ic *= mix(.8, 1., smoothstep(0., .03, -vExt.z));
    col = mix(skin, ic, inner);
    gSheen = .3;
  } else if (vExt.w > 1.5) { // whiskers
    col = uPal[4]; gFlat = .5;
  } else if (vExt.w > .5) { // claws and tooth
    col = mix(uPal2[5], uPal[5], smoothstep(.1, .6, vExt.y)); gSheen = 1.; gSpec = .15;
  } else {
    float sd = 1.;
    ${SPOTS.map(([c, r, a]) => `sd = min(sd, max(cEll(cRot(${f(a)}) * (q.zy - ${v2(c[2], c[1])}), ${v2(r[0], r[1])}), ${f(c[0] - 0.08)} - q.x));`).join('\n    ')}
    col = mix(col, fPal(1, p.y), fFill(sd));
  }
}`;

// ---------- animation ----------
// aux: rear up. aux2: kick. fold: crouch flat. flap: bristle. bz/by hind feet.
const crouch = { hy: -0.04, lean: 0.1, hp: 0.1, sq: 0.08, ear: -0.5 };
const roar = { aux: 0.5, lean: -0.2, hp: -0.35, sq: -0.05, mouth: 1.1, angry: 0.8, ear: 0.6, flap: 1, fy: 0.05 };
const wind = { hz: -0.05, hy: -0.04, lean: 0.05, hp: 0.05, sq: 0.08, angry: 1, mouth: 0.4, ear: -0.7, flap: 0.5 };
const strike = { hz: 0.08, y: 0.08, lean: 0.15, hp: -0.1, sq: -0.08, angry: 1, mouth: 1.2, ear: -0.8, flap: 1, fz: 0.07, fy: 0.05, bz: -0.05, by: 0.04 };
const bite = { hz: 0.08, hy: -0.03, lean: 0.15, hp: 0.15, sq: 0.06, angry: 1, mouth: 0, ear: -0.4, flap: 1, fz: 0.08 };
const inhale = { hz: -0.05, hy: -0.03, lean: -0.15, hp: -0.2, sq: 0.06, angry: 0.8, mouth: 0.3, ear: -0.4, glow: 0.4, flap: 0.6 };
const exhale = { hz: 0.06, hy: -0.02, lean: 0.12, hp: -0.2, sq: -0.04, angry: 1, mouth: 1.2, ear: -0.6, glow: 0.5, shake: 0.4, flap: 1, fzL: 0.05 };
const hit = { z: -0.07, hz: -0.04, aux: 0.3, lean: -0.2, hp: -0.3, hr: 0.15, sq: 0.1, hurt: 1, mouth: 0.8, ear: -1 };
const cheer = { y: 0.16, sq: -0.08, aux: 0.3, hp: -0.25, happy: 1, mouth: 0.9, blush: 1, fy: 0.05, by: 0.04, ear: 0.8 };
const land = { hy: -0.05, sq: 0.12, happy: 1, mouth: 0.6, blush: 1, ear: -0.4 };
const ko = { down: 1, blink: 1, mouth: 0.4, ear: -0.8, hp: 0.1, hr: -0.2, jaw: 1 };
const growl = { hy: -0.04, hz: 0.04, lean: 0.15, hp: -0.15, angry: 1, mouth: 0.8, ear: -0.5, flap: 1, shake: 0.4, fzL: 0.06 };
const guard = { hy: -0.06, lean: 0.1, hp: 0.25, sq: 0.08, angry: 0.8, blink: 0.3, ear: -1, flap: 1, fold: 1 };

const anim = {
  plan: 'quad', fall: 'none', headAmp: 0.8, stride: 0, lift: 0, cadence: 13, waddle: 0.03, squash: 0.7,
  battle: { hy: -0.02, lean: 0.06, hp: -0.08, fzL: 0.03, fzR: -0.03, angry: 0.45, ear: -0.2, flap: 0.4, mouth: 0.15, up: 0, fw: 0, bend: 0, tLift: 0, wag: 0 },
  windup: { ...wind, hz: -0.04, hy: -0.03, up: 0, fw: 0, bend: 0, tLift: 0, aux: 0 },
  strike: { hz: 0.08, hy: -0.01, lean: 0.12, hp: -0.1, sq: -0.05, mouth: 1, ear: -0.6, flap: 1, up: 0, fw: 0, tLift: 0, aux: 0 },
  ...clipSet({
    intro: [1.4, [[0, { ...crouch, sq: 0.15, blink: 1 }], [0.14, { ...crouch, angry: 0.5 }], [0.3, { y: 0.12, sq: -0.1, aux: 0.3, hp: -0.2, mouth: 0.8, angry: 0.6, fy: 0.05, by: 0.04, ear: 0.5 }, 'out'], [0.42, { ...crouch, angry: 0.8 }, 'in'], [0.56, { ...roar, shake: 0.5 }, 'back'], [0.82, { ...roar, shake: 0.3 }], [1, {}]]],
    attack: [0.75, [[0, {}], [0.3, wind, 'out'], [0.45, strike, 'snap'], [0.55, bite, 'snap'], [0.72, { ...bite, hz: 0.08, hp: 0.05 }], [1, {}]]],
    shoot: [0.95, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.78, { ...exhale, hz: 0.04, shake: 0.25 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, shake: 0.4, flap: 0.6 }, 'out'], [0.8, { ...crouch, hy: -0.05, angry: 1, mouth: 0.5, glow: 1, shake: 1, flap: 1 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.14 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.08, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]]],
    faint: [1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.06 }, 'out'], [0.45, { ...ko, down: 0.25, hp: 0.3, jaw: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03 }, 'out'], [1, ko]]],
    guard: [1.0, [[0, {}], [0.2, { ...guard, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.25 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    taunt: [1.2, [[0, {}], [0.2, growl, 'back'], [0.4, { ...growl, hr: 0.15, fzL: 0.06, fzR: 0.06 }], [0.6, { ...growl, hr: -0.15, mouth: 1 }], [0.8, { ...growl, mouth: 0.6 }], [1, {}]]],
  }),
  fidgets: [
    // sniff upward
    clip(2.4, [[0, {}], [0.2, { aux: 0.35, hp: -0.35, ear: 0.6, fy: 0.03 }], [0.3, { aux: 0.35, hp: -0.28, ear: 0.6, fy: 0.03 }], [0.4, { aux: 0.35, hp: -0.38, ear: 0.6, fy: 0.03, hyaw: 0.2 }], [0.5, { aux: 0.35, hp: -0.28, ear: 0.6, fy: 0.03, hyaw: 0.2 }], [0.7, { aux: 0.35, hp: -0.35, ear: 0.4, fy: 0.03, hyaw: -0.2 }], [1, {}]]),
    // curious head tilt
    clip(2.2, [[0, {}], [0.2, { hr: 0.35, hyaw: 0.3, wide: 1, ear: 0.5 }, 'back'], [0.5, { hr: 0.35, hyaw: 0.3, ear: 0.5 }], [0.65, { hr: -0.3, hyaw: -0.25 }], [0.85, { hr: -0.3, hyaw: -0.25 }], [1, {}]]),
    // shake off
    clip(1.3, [[0, {}], [0.2, { hr: 0.3, side: 0.12, blink: 1, ear: 0.8 }], [0.35, { hr: -0.3, side: -0.12, blink: 1, ear: -0.8 }], [0.5, { hr: 0.25, side: 0.1, blink: 1, ear: 0.7 }], [0.65, { hr: -0.18, side: -0.06, blink: 1, ear: -0.5 }], [0.8, { hr: 0.08 }], [1, {}]]),
  ],
};

function rig(ctx) {
  const { B } = ctx;
  const legs = ['L', 'R'].map((s) => ({ f: new Limb(ctx, 'fUp' + s, 'fLo' + s, 'fPaw' + s, [0, 0, -1]), h: new Limb(ctx, 'hUp' + s, 'hLo' + s, 'hPaw' + s, [0.2, 0, 1]) }));
  const ey = new Spring(140, 8), ex = new Spring(140, 8); let py = 0, pz = 0;
  return (c) => {
    const { o, t, dt, mv, gait } = c;
    const dn = clamp(o.down, 0, 1), free = clamp(o.jaw, 0, 1);
    const y = o.y + o.hy + o.aux * 0.1, z = o.z + o.hz;
    if (dt > 0) { ey.v += clamp((y - py) / dt, -3, 3) * dt * 40; ex.v += clamp((z - pz) / dt, -3, 3) * dt * 40; }
    py = y; pz = z;
    const sy = clamp(ey.step(0, dt), -0.6, 0.6), sz = clamp(ex.step(0, dt), -0.6, 0.6);

    // bounding gait
    const g = Math.sin(gait), gc = Math.cos(gait);
    B.hips.position.y += (0.012 + 0.02 * g) * mv;
    B.hips.rotation.x += gc * 0.08 * mv - o.aux * 0.45;
    B.hips.position.y += o.aux * 0.06;
    B.chest.rotation.x += -gc * 0.05 * mv;
    B.head.rotation.x += -0.06 - gc * 0.06 * mv + o.aux * 0.3;

    ['L', 'R'].forEach((s, i) => {
      const sg = i ? -1 : 1;
      const tw = pulse(t, 3.7 + i * 0.9, 0.22, i * 1.3) + 0.7 * pulse(t, 3.7 + i * 0.9, 0.2, i * 1.3 - 0.28);
      const ear = clamp(o.ear, -1.2, 1.2);
      // ear+: perk up and forward, ear-: sweep back and down
      const back = -ear * 0.35 + sz * 0.5 + mv * 0.15 + tw * 0.2;
      const lift = ear * 0.2 - sy * 0.5 + Math.sin(t * 2 + i) * 0.025 + gc * 0.06 * mv - (i ? 0 : 0);
      rot(B['ear' + s], sg, 0, back, lift + (i === 0 ? -0.1 : 0.5) * dn, 'YZX');
      rot(B['earTip' + s], sg, 0, back * 0.4 + tw * 0.15, lift * 0.5 - sy * 0.3, 'YZX');
      rot(B['whisk' + s], sg, Math.sin(t * 9) * 0.02 * pulse(t, 2.5, 0.6, 0.4), -o.flap * 0.15 + o.mouth * 0.05, o.mouth * 0.08 + sy * 0.2);

      const L = legs[i];
      const [fs, fl] = stepCycle(gait + i * 0.7, 0.5), [hs, hl] = stepCycle(gait + Math.PI + i * 0.5, 0.5);
      rot(L.f.up, sg, -0.3 * free, 0, 0.1 * free); rot(L.f.lo, sg, 0.2 * free, 0, 0); rot(L.f.end, sg, 0.4 * free, 0, 0);
      rot(L.h.up, sg, 0.2 * free, 0, 0.1 * free); rot(L.h.lo, sg, -0.2 * free, 0, 0); rot(L.h.end, sg, 0.4 * free, 0, 0);
      const fy = o['fy' + s] + fl * 0.06 * mv + o.aux * 0.08;
      L.f.place(o.fx, fy, o['fz' + s] + fs * 0.08 * mv + o.aux * 0.03, fl * 0.4 * mv + o['fy' + s] * 5 + o.aux * 0.6, 0, 0, free);
      L.h.place(o.fx, o.by + hl * 0.05 * mv, o.bz + hs * 0.08 * mv, hl * 0.4 * mv + o.by * 5, 0, 0, free);
    });
    if (dn > 0) { pivotAbout(c, [0, 0.28, 0], 0, 0, dn * 1.4); c.pivot.position.x += dn * 0.15; }
  };
}

function build(S, def) {
  S.bone('hips', 'root', [0, 0.25, -0.15]);
  S.ball(BC, [0.21, 0.18, 0.215]);
  S.ball([0, 0.28, -0.03], [0.18, 0.16, 0.18], { k: 0.08 });
  S.bone('chest', 'hips', [0, 0.27, 0.0]);
  S.ball([0, 0.28, 0.08], [0.175, 0.16, 0.18], { k: 0.08 });
  S.ball([0, 0.36, 0.1], [0.14, 0.13, 0.14], { k: 0.07 });
  S.bone('head', 'chest', [0, 0.39, 0.11]);
  S.ball(HC, [0.2, 0.175, 0.19], { k: 0.06 });
  S.both(() => S.ball([0.09, 0.43, 0.2], [0.125, 0.11, 0.135], { k: 0.06 }));
  // muzzle
  S.limb([0, 0.495, 0.23], [0, 0.5, 0.36], 0.13, 0.075, { k: 0.07 });
  S.both(() => S.ball([0.035, 0.48, 0.365], [0.052, 0.046, 0.055], { k: 0.035 }));
  S.ball([0, 0.405, 0.3], [0.1, 0.08, 0.115], { k: 0.06 });
  const F = field(S);
  S.F = F;
  // horn
  const hb = F.out(HC, [0, 1, 0.5]);
  S.limb(add(hb, [0, -0.03, 0]), add(hb, [0, 0.06, -0.005]), 0.042, 0.013, { k: 0.025 });
  // back spikes
  for (const [d, L, r] of [[[0, 0.8, -0.6], 0.1, 0.05], [[0, 0.35, -1], 0.085, 0.045], [[0, -0.1, -1], 0.06, 0.036]]) {
    const b = F.out(BC, d), dir = norm(add(norm(d), [0, 0.3, -0.35]));
    S.limb(add(b, dir, -0.04), add(b, dir, L), r, 0.012, { k: 0.025, bone: 'hips' });
  }

  S.both(() => {
    S.bone('earL', 'head', EAR_O); S.bone('earTipL', 'earL', add(EAR_O, EAR_X, 0.16));
    S.bone('whiskL', 'head', F.out([0, 0.45, 0.25], [0.8, -0.1, 0.6]));
    S.with({ group: 'leg' }, () => {
      S.bone('fUpL', 'chest', FLEG[0]); S.bone('fLoL', 'fUpL', FLEG[1]); S.bone('fPawL', 'fLoL', FLEG[2]);
      S.limb(add(FLEG[0], [-0.005, 0.02, 0]), FLEG[1], 0.078, 0.066, { bone: 'fUpL', k: 0.04 });
      S.limb(FLEG[1], FLEG[2], 0.066, 0.055, { bone: 'fLoL', k: 0.02 });
      S.ball(add(FLEG[2], [0, -0.02, 0.02]), [0.057, 0.042, 0.066], { bone: 'fPawL', k: 0.02 });
      S.bone('hUpL', 'hips', HLEG[0]); S.bone('hLoL', 'hUpL', HLEG[1]); S.bone('hPawL', 'hLoL', HLEG[2]);
      S.ball(HAUNCH, [0.1, 0.13, 0.14], { bone: 'hUpL', k: 0.03 });
      S.limb(HLEG[1], HLEG[2], 0.065, 0.052, { bone: 'hLoL', k: 0.03 });
      S.ball(add(HLEG[2], [0, -0.02, 0.035]), [0.058, 0.042, 0.082], { bone: 'hPawL', k: 0.02 });
    });
  });

  const E = eyes(S, F, {
    from: [0, 0.515, 0.19], dir: [0.7, 0.1, 0.7], front: 0.2, w: 0.06, h: 0.038, tilt: -0.25, line: 0.0045, lineLo: 0.5,
    color: 0xd8283a, color2: 0xff7a6a, color3: 0x6a0c20, anger: 0.6, closedW: 0.045, closedT: 0.005, blushAt: [0.01, -0.075],
    shape: `float tri = cTri(e, vec2(-er.x, -er.y * .1), vec2(er.x * .85, -er.y * .75), vec2(er.x * .8, er.y * .9)) - er.y * .22;
      shape = fSmax(tri, cEll(e - vec2(er.x * .1, 0.), er * vec2(1.25, 1.15)), er.y * .3);`,
    fill: `ec = mix(uWhite, uWhite * vec3(.7, .72, .85), smoothstep(-er.y * .5, 0., ap) * step(0., e.y) * .5);
      vec2 ic = ip - vec2(-er.x * .12, -er.y * .05); vec2 ir = vec2(er.y * .85, er.y * 1.15);
      float id = cEll(ic, ir), gy = ic.y / ir.y;
      vec3 icol = mix(uIris2, uIris, smoothstep(-.8, -.1, gy)); icol = mix(icol, uIris3, smoothstep(0., .7, gy));
      icol = mix(icol, uIris3 * .5, smoothstep(-.006, -.001, id));
      ec = mix(ec, icol, cFill(id));
      ec = mix(ec, uIris3 * .25, cFill(cEll(ic, ir * vec2(.36, .55) * uEye2.w)) * .8);
      vec2 gp = vec2(ic.x * side, ic.y);
      gl = max(cFill(length(gp - vec2(ir.x * .3, ir.y * .3)) - ir.x * .3), cFill(length(gp - vec2(-ir.x * .35, -ir.y * .4)) - ir.x * .14));`,
    extra: `col = mix(col, ink, cFill(fStroke(e, vec2(-er.x * 1.15, -er.y * .05), vec2(er.x * 1.05, er.y * 1.05 - angry * er.y * .2), .002, .006)) * vis);`,
  });
  const mAt = F.out([0, 0.45, 0.25], [0, -0.05, 1]);
  S.mAt = mAt;
  const M = mouth(S, {
    at: mAt, w: 0.056, open: 0.085, rest: 0.0, line: 0.0032, round: 0.45, lift: 0.1, inside: 0x8a2434, tongue: 0xf08a90,
    coords: `float ma = atan(p.x, p.z - .24 + 1e-6); m = vec2(ma * .17, p.y - ${f(mAt[1])}); gate = step(.25, p.z);`,
    curve: '.01 * t * t * (1. - 1.6 * uEye.y) - .004 * smoothstep(0., .4, t)',
  });
  const nAt = F.out([0, 0.515, 0.3], [0.3, 0.15, 1]);
  def.glslFace = `col = mix(col, uLine, cFill(cEll(cRot(.5) * (q.xy - ${v2(nAt[0], nAt[1])}), vec2(.004, .008))) * step(.35, p.z) * .8);\n` + M + E;
}

function parts(P, S) {
  const F = S.F;
  // buck teeth
  for (const s of [-1, 1]) {
    const a = add(S.mAt, [s * 0.0125, 0.012, -0.01]);
    P.sweep(bez(a, add(a, [0, -0.03, 0.012]), add(a, [0, -0.052, 0.006])), (t) => { const k = t < 0.75 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.75) / 0.25) ** 2)) * 0.5 + 0.5; return [0.0135 * k, 0.011 * k]; }, { up: [0, 0, 1], nu: 10, nv: 7, w: 'head', part: 1 });
  }
  const NU = 72, out = earOutline(NU);
  const bowl = new THREE.CatmullRomCurve3(BOWL.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getSpacedPoints(60).slice(0, 60).map((p) => [p.x, p.y]);
  // rings from the front center over the rim to the back center: [fraction of radius, side]
  const rings = [[0, 1], [0.25, 1], [0.45, 1], [0.6, 1], [0.7, 1], [0.77, 1], [0.82, 1], [0.87, 1], [0.92, 1], [0.96, 1], [0.99, 1], [1, 0], [0.97, -1], [0.88, -1], [0.7, -1], [0.4, -1], [0, -1]];
  P.both(() => {
    const W = (x, y, z) => add(add(add(EAR_O, EAR_X, x), EAR_Y, y), EAR_N, z);
    const wt = (x) => { const k = smooth(0.08, 0.28, x); return [['earL', 1 - k], ['earTipL', k]]; };
    P.grid(NU, rings.length - 1, (u, v, i, j) => {
      const o = out[i], dx = o[0] - EAR_C[0], dy = o[1] - EAR_C[1], R = Math.hypot(dx, dy);
      const [r, side] = rings[j];
      const x = EAR_C[0] + dx * r, y = EAR_C[1] + dy * r, edge = (1 - r) * R;
      const bd = polyDist(bowl, x, y);
      const k = smooth(0.12, 0.47, x), bend = -0.07 * k * k;
      let z = 0.004;
      if (side > 0) z = 0.004 + 0.026 * Math.sqrt(clamp(edge / 0.02, 0, 1)) - 0.055 * smooth(-0.012, 0.05, -bd);
      if (side < 0) z = 0.004 - 0.016 * Math.sqrt(clamp(edge / 0.02, 0, 1)) - 0.05 * smooth(-0.03, 0.1, -bd);
      return { p: W(x, y, z + bend), w: wt(x), ext: [x, y, side > 0 ? bd : 0.04, 3], ao: side > 0 ? 1 - 0.25 * smooth(0, 0.05, -bd) : 0.95 };
    }, { wrap: true, flip: true });
    // upper tuft
    {
      const bz = (x) => { const k = smooth(0.12, 0.47, x); return -0.07 * k * k; };
      const A = W(0.13, 0.17, 0.006 + bz(0.13)), M = W(0.22, 0.2, 0.006 + bz(0.22)), T = W(0.3, 0.225, 0.004 + bz(0.3));
      P.sweep(bez(A, M, T), (t) => { const r = 0.03 * Math.pow(1 - t, 1.1) + 0.002; return [r, r * 0.55]; }, { up: EAR_N, nu: 10, nv: 8, w: (t) => wt(0.13 + 0.17 * t), ext: () => [0.2, 0.2, 0.04, 3] });
    }
    // whiskers
    for (const [dy, dz, L, drop] of [[0.005, 0.02, 0.21, -0.12], [-0.028, 0.01, 0.16, -0.36]]) {
      const a = F.out([0, 0.455 + dy, 0.28 + dz], [0.75, -0.05, 0.65]);
      const d = norm([0.9, drop, -0.36]);
      const b = add(a, d, L), m = add(mix(a, b, 0.4), [0.05, 0.015, 0.05]);
      P.sweep(bez(add(a, d, -0.012), m, b), (t) => 0.0068 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.75)), 0.7) + 0.001, { nu: 6, nv: 9, w: 'whiskL', part: 2 });
    }
    // claws
    for (const [L, bone, off] of [[FLEG[2], 'fPawL', 0.072], [HLEG[2], 'hPawL', 0.102]]) for (const s of [-1, 1]) {
      P.claw(add(L, [s * 0.022, -0.028, off]), [s * 0.15, -0.25, 1], 0.04, 0.019, { w: bone, curl: 0.15, nu: 8, nv: 5 });
    }
  });
}

export default make({
  id: 'nidoran', size: 1.05, height: 0.86, radius: 0.42, center: 0.4,
  res: 0.0055, tris: 13000, floor: 0, skinSoft: 0.03,
  base: { c: 0xc4d2f4, c2: 0xa8b8e8, lo: 0.0, hi: 0.7 },
  colors: {
    spot: { c: 0x5a64b8, c2: 0x5058a8, lo: 0, hi: 0.5 },
    deep: { c: 0x5c5cb8, c2: 0x4a48a0 }, lite: { c: 0x58c0d8, c2: 0x3c9cc8 },
    whisker: 0xf4f6ff, claw: { c: 0xfffcf4, c2: 0xd8d8e8 },
  },
  shiny: { base: { c: 0xe8c0ec, c2: 0xd4a4dc }, spot: { c: 0x8a3a98, c2: 0x7a3088 }, deep: { c: 0xa83a98, c2: 0x8a2c84 }, lite: { c: 0xa8c860, c2: 0x88ac48 } },
  line: 0x2a2448, lineCol: [0x3c3c78, 0x6a3478], ao: 0xb0a8e0, glow: 0xd8a0ff,
  shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xf0f0ff },
  glsl: bodyGLSL, build, parts, anim, rig, smoothSkin: 6,
});
