// Slowbro: an upright, vacant Slowpoke with a striped belly and a Shellder clamped on its tail.
import * as THREE from 'three';
import { make, slowHead, channels, claw, horn, ramp, makeFx, Lag, PART, Leg, keepAbove, euler, burst, step, clamp, lerp, smooth, add, sub, mul, mix, norm, cross, dot, grid, f5, TAU } from '../families/lapras.js';

const HC = [0, 0.75, 0.03];
const H = slowHead(HC, 0.9, { gap: 0.1, zc: 0.1, rz: 0.18, rx: 0.22, lip: 0.1, eyeW: 0.058, eyeH: 0.074, eyeDir: [0.6, 0.27, 0.8], py: 0.3, tilt: 0.18, ear: { at: [0.215, 0.175, -0.01], n: [0.35, 0.1, 1], r: 0.082 } });

const SH = [0.17, 0.55, 0.03], EL = [0.27, 0.45, 0.07], WR = [0.29, 0.35, 0.15];
const HIP = [0.16, 0.26, 0.0], KNEE = [0.23, 0.17, 0.08], ANK = [0.22, 0.07, 0.04];

// Shellder frame: O at the mouth, Y toward the apex, Z toward its face.
const SO = [0.27, 0.27, -0.26], SY = norm([0.45, 0.82, -0.36]), FACE = [0.45, 0.15, 0.9];
const SZ = norm(sub(FACE, mul(SY, dot(FACE, SY)))), SX = cross(SY, SZ);
const SL = 0.5, SRAD = 0.2;
const sp = (x, y, z) => add(add(add(SO, SX, x), SY, y), SZ, z);
const TAILP = [[0.02, 0.21, -0.14], [0.13, 0.16, -0.25], sp(0, -0.08, 0), sp(0, 0.07, 0)];

const def = {
  id: 'slowbro', size: 1.8, height: 1.0, radius: 0.42, center: 0.5,
  res: 0.0055, tris: 7000, floor: 0, blend: 0.06, skinSoft: 0.035, aoReach: 0.13,
  base: { c: 0xffa0b8, c2: 0xf58aa8, lo: 0.05, hi: 0.8 },
  colors: {
    cream: { c: 0xfff0bc, c2: 0xf2d898, lo: 0.1, hi: 0.8 }, limb: 0xffa0b8,
    shell: { c: 0xb8c8d4, c2: 0x98a8b8, lo: 0.2, hi: 0.7 }, spot: 0x6c7c90,
  },
  shiny: { base: { c: 0xb4a4f4, c2: 0xa08ce8 }, cream: { c: 0xf4ecdc, c2: 0xe2d6c0 }, shell: { c: 0xd8b860, c2: 0xb89440 }, spot: 0x8a6a2a },
  line: 0x6a2a40, ao: 0xd8a0b8, shinyAO: 0xb0a0d8, shinyLine: 0x40306a, glow: 0xe090ff,
  mouthBone: 'skull', mouthAt: H.mouthAt,
  build(S) {
    S.bone('pelvis', 'root', [0, 0.28, 0]);
    S.ball([0, 0.29, 0.02], [0.27, 0.225, 0.25]);
    S.ball([0, 0.26, 0.07], [0.235, 0.2, 0.22], { k: 0.08 });
    S.bone('torso', 'pelvis', [0, 0.4, 0.0]);
    S.ball([0, 0.48, 0.01], [0.225, 0.19, 0.205], { k: 0.12 });
    S.ball([0, 0.6, 0.0], [0.205, 0.14, 0.19], { k: 0.1 });
    S.bone('skull', 'torso', [0, 0.63, 0.01]);
    H.sculpt(S); H.bones(S); H.carve(S);
    S.both(() => {
      S.bone('aUpL', 'torso', SH); S.bone('aLoL', 'aUpL', EL);
      S.with({ group: 'limb' }, () => S.shell({ res: 0.006, tris: 900 }, () => {
        S.tube([add(SH, [-0.03, 0.01, 0]), mix(SH, EL, 0.5), EL, mix(EL, WR, 0.5), WR], [0.07, 0.08, 0.082, 0.08, 0.066], { bones: ['aUpL', 'aUpL', 'aLoL', 'aLoL'], inner: 0.02 });
      }));
      S.bone('lUpL', 'pelvis', HIP); S.bone('lLoL', 'lUpL', KNEE); S.bone('lFootL', 'lLoL', ANK);
      S.with({ group: 'limb' }, () => {
        S.ball([0.21, 0.21, 0.03], [0.125, 0.14, 0.145], { bone: 'lUpL', k: 0.05 });
        S.limb(KNEE, ANK, 0.1, 0.085, { bone: 'lLoL', k: 0.04 });
        S.ball([0.225, 0.05, 0.09], [0.1, 0.06, 0.13], { bone: 'lFootL', k: 0.04, rot: [0, 0.2, 0] });
      });
    });
    S.bone('tl0', 'pelvis', TAILP[0]); S.bone('tl1', 'tl0', TAILP[1]); S.bone('shell', 'tl1', SO);
    S.with({ group: 'limb' }, () => {
      S.limb(TAILP[0], TAILP[1], 0.13, 0.11, { bone: 'tl0', k: 0.07 });
      S.limb(TAILP[1], TAILP[2], 0.11, 0.1, { bone: 'tl1', k: 0.04 });
      S.limb(TAILP[2], TAILP[3], 0.1, 0.09, { bone: 'shell', k: 0.03 });
    });
    S.paint('limb', () => S.ball([0, 0.5, 0], 3), { only: ['limb'] });
    S.eyes({ at: [0, -9, 0], n: [0, 0, 1], depth: 0.01 });
    S.mouth({ at: H.mouthAt, none: true, inside: 0xd0606a, tongue: 0xf79292 });
    def.glsl = glsl(); def.glslFace = H.face();
  },
  edit(v) {
    if (v.bone.startsWith('a')) v.ao = Math.max(v.ao, 0.85);
    else if (Math.abs(v.p[0]) > 0.12 && v.p[1] > 0.3 && v.p[1] < 0.62) v.ao = Math.max(v.ao, 0.8);
    if (v.paint[1] > 0.01) {
      const w = H.weight(v.p);
      if (w > 0.01) v.skin = [...v.weights.map(([b, k]) => [b, k * (1 - w)]), ['maw', w]];
    }
  },
  soften: { iters: 8, amount: 0.5 },
  mesh(M) {
    H.mesh(M);
    M.both(() => {
      const d = norm(sub(WR, EL)), side = cross(d, [0, 0, 1]), fw = cross(side, d);
      for (const i of [-1, 0, 1]) {
        const o = add(add(add(WR, d, 0.04), side, i * 0.035), fw, i ? 0 : 0.012);
        claw(M, o, add(d, side, i * 0.3), 0.045, 0.018, 'aLoL', { down: mul(fw, -1), nu: 8, seg: 5 });
      }
      for (const i of [-1, 1]) {
        const a = 0.2 + i * 0.3, dir = [Math.sin(a), -0.2, Math.cos(a)];
        claw(M, add([0.225, 0.045, 0.09], [Math.sin(a), 0, Math.cos(a)], 0.11), dir, 0.085, 0.036, 'lFootL');
      }
    });
    shellder(M);
  },
};

// ---- Shellder ----
const TURNS = 2.8;
const coneR = ramp([[0, 0.8], [0.12, 1.0], [0.3, 0.95], [0.5, 0.78], [0.7, 0.55], [0.88, 0.3], [1, 0.08]]);
// whorl phase in 0..1
const whorl = (a, t) => t * TURNS - a / TAU;
function shellR(a, t) {
  const w = whorl(a, t), f = w - Math.floor(w);
  const bulge = Math.sin(Math.PI * Math.pow(f, 0.7)) ** 0.7 * 0.17 - 0.08;
  const k = smooth(0.12, 0.3, t);
  return SRAD * coneR(t) * (1 + bulge * k);
}
const shellAt = (a, t, k = 1) => { const r = shellR(a, t) * k; return sp(Math.sin(a) * r, t * SL, Math.cos(a) * r); };

function shellder(M) {
  const base = { id: PART.shell, skin: 'shell' };
  const NU = 32, NV = 28;
  // outer coil. The lip of the opening rides higher on the face side.
  const lipT = (a) => 0.1 * Math.max(0, Math.cos(a)) ** 2;
  grid(M, NU, NV, (u, v) => {
    const a = (u - 0.5) * TAU, t = lerp(lipT(a), 1, v);
    const p = v >= 1 ? sp(0, SL * 1.01, 0) : shellAt(a, t);
    return { p, x: [Math.sin(a), t, Math.cos(a)], ao: 1 };
  }, (p) => { const l = sub(p, SO); return sub(l, mul(SY, dot(l, SY))); }, { wrap: true, base });
  // rolled lip and inner wall
  grid(M, NU, 6, (u, v) => {
    const a = (u - 0.5) * TAU, t0 = lipT(a), r0 = shellR(a, t0);
    const prof = [[1, 0], [1.0, -0.018], [0.93, -0.03], [0.82, -0.028], [0.74, -0.01], [0.66, 0.04], [0.3, 0.12]][Math.round(v * 6)];
    const r = r0 * prof[0];
    return { p: sp(Math.sin(a) * r, t0 * SL + prof[1], Math.cos(a) * r), x: [v, 0, 0], ao: lerp(1, 0.6, v) };
  }, () => mul(SY, -1), { wrap: true, base: { id: PART.extra, skin: 'shell' } });
  // lower jaw of the shell, cupping the tail
  grid(M, 12, 6, (u, v) => {
    const a = Math.PI + (u - 0.5) * 3.4, k = Math.sin(u * Math.PI);
    const r = SRAD * lerp(0.8, 0.5, v) * (1 + 0.1 * Math.sin(v * Math.PI)), y = 0.02 - v * 0.13 * (0.3 + 0.7 * k);
    return { p: sp(Math.sin(a) * r, y, Math.cos(a) * r), x: [0.1, 0, 0] };
  }, (p) => { const l = sub(p, SO); return sub(l, mul(SY, dot(l, SY))); }, { base: { id: PART.extra, skin: 'shell' } });
  grid(M, 12, 6, (u, v) => {
    const a = Math.PI + (u - 0.5) * 3.4, k = Math.sin(u * Math.PI);
    const r = SRAD * lerp(0.8, 0.5, v) * (1 + 0.1 * Math.sin(v * Math.PI)) - 0.02 * Math.sin(v * Math.PI), y = 0.02 - v * 0.13 * (0.3 + 0.7 * k);
    return { p: sp(Math.sin(a) * r, y, Math.cos(a) * r), x: [0.9, 0, 0], ao: 0.7 };
  }, (p) => { const l = sub(p, SO); return mul(sub(l, mul(SY, dot(l, SY))), -1); }, { base: { id: PART.extra, skin: 'shell', line: 0 } });
  // teeth
  for (const a of [-0.7, -0.25, 0.25, 0.7, -1.2, 1.2]) {
    const t0 = lipT(a), p = shellAt(a, t0, 0.84), out = norm(sub(shellAt(a, t0), sp(0, t0 * SL, 0)));
    horn(M, p, add(add(p, SY, -0.065), out, -0.02), 0.02, { id: PART.tooth, skin: 'shell', pow: 0.5, nu: 8, seg: 4, line: 0.5 });
  }
  // spikes
  const spikes = [[1.4, 0.2, 1.2], [-1.4, 0.24, 1.2], [2.7, 0.27, 1.1], [0.4, 0.48, 1.1], [-1.0, 0.55, 1.05], [1.9, 0.53, 1.05], [-2.4, 0.6, 1.0], [1.1, 0.76, 0.9], [-0.6, 0.8, 0.85], [2.8, 0.78, 0.85]];
  for (const [a, t, k] of spikes) {
    const p = shellAt(a, t, 0.85), out = norm(sub(shellAt(a, t), sp(0, t * SL, 0)));
    const dir = norm(add(out, SY, 0.6)), len = 0.14 * k;
    horn(M, p, add(p, dir, len), 0.052 * k, { id: PART.extra2, skin: 'shell', pow: 0.2, blunt: 0.12, bend: mul(SY, -0.015), nu: 9, seg: 5, line: 1 });
  }
  horn(M, sp(0, SL * 0.93, 0), sp(0.01, SL * 1.16, 0), 0.03, { id: PART.extra2, skin: 'shell', pow: 0.3, nu: 10, seg: 5, line: 1 });
}

function glsl() {
  return /* glsl */`
  vec3 skin = rPal(0, p.y), cream = rPal(1, p.y);
  float id = floor(vX.w+.5);
  gSpec = 0.;
  if (id < .5) {
    col = skin;
    // striped belly
    float limb = (.5-vP0.y)*.08;
    vec3 b = p - vec3(0.,.26,.1);
    float bd = rEll3(b, vec3(.2,.21,.3));
    bd = rSmax(bd, p.y - (.42 - .5*q.x*q.x), .03);
    bd = rSmax(bd, limb+.006, .02);
    float bk = lFill(bd);
    vec3 bc = cream;
    float sy = (p.y - .1 + .9*q.x*q.x - .15*max(p.z-.2,0.)) / .085;
    float ln = (abs(fract(sy)-.5))*.085;
    bc = mix(bc, cream*vec3(.62,.52,.42), lFill(ln-.0035)*step(.15,p.y)*step(p.y,.4)*.8);
    col = mix(col, bc, bk);
  } else if (id < 5.5) { ${H.glsl()} }
  else if (id < 7.5) {
    col = rPal(3, p.y); gSpec = .08;
    float a = atan(vX.x, vX.z+1e-6), t = vX.y;
    float w = t*${f5(TURNS)} - a/6.28318;
    float f = fract(w);
    float seam = min(f, 1.-f)/${f5(TURNS)}*${f5(SL)};
    float k = smoothstep(.12,.3,t);
    col = mix(col, col*.5, lFill(seam-.005)*k*.85);
    col *= mix(1., .78+.22*smoothstep(0.,.4,f), k);
    // spots
    vec2 g = vec2(a*1.3, t*7.);
    vec2 ci = floor(g), cf = fract(g)-.5;
    float h = hdHash(ci+3.1);
    vec2 off = (vec2(hdHash(ci+7.), hdHash(ci+11.))-.5)*.4;
    float sd = length((cf-off)*vec2(1.,1.3)) - (.12+.14*hdHash(ci+5.));
    float face = smoothstep(.9,.6,abs(a))*(1.-smoothstep(.33,.4,t));
    col = mix(col, uPal[4], lFill(sd*.05)*step(.6,h)*(1.-face)*.85);
    // angry eyes
    vec2 e = vec2((abs(a)-.36)*.2, (t-.23)*${f5(SL)})*.85;
    float ed = cTri(e, vec2(-.04,-.012), vec2(.045,.03), vec2(.03,-.02));
    ed -= .003;
    col = mix(col, vec3(.05,.05,.08), lFill(ed-.004));
    float ei = lFill(ed);
    vec3 ec = mix(vec3(1.), vec3(.05), lFill(length(e-vec2(-.012,-.004))-.008));
    col = mix(col, ec, ei); gEye = ei;
    col = mix(col, vec3(.05,.05,.08), lFill(cSeg(e, vec2(-.05,.0), vec2(.05,.042))-.004));
  } else if (id < 8.5) {
    float inner = smoothstep(.5,.62,vX.x);
    col = mix(rPal(3,p.y), uMouth*.8, inner); gIn = inner*.8; gSpec = .08*(1.-inner);
  } else {
    col = mix(rPal(3,p.y), rPal(3,p.y)*1.15, vX.x); gSpec = .08;
  }`;
}

// ---------------------------------------------------------------- animation
const K = channels({ psy: 'aux', huh: 'aux2', dizzy: 'fold', chomp: 'flap', free: 'beat' });
const C = K.clip;
const crouch = { hy: -0.04, lean: 0.15, hp: 0.15, sq: 0.08, mouth: -0.5 };
const wind = { hz: -0.05, hy: -0.03, lean: -0.3, hp: -0.15, sq: 0.06, up: 0.9, fw: -0.1, bend: 0.4, angry: 0.7, mouth: 0.5, tLift: 0.4 };
const strike = { z: 0.12, hz: 0.07, hy: -0.03, lean: 0.4, hp: -0.2, sq: -0.06, up: 0.5, fw: 0.6, angry: 0.9, mouth: 0.8, fzL: 0.08, fzR: -0.04, tLift: 0.5, chomp: 1 };
const inhale = { hz: -0.04, lean: -0.2, hp: -0.2, up: 0.5, fw: 0.2, bend: 0.5, psy: 0.6, glow: 0.3, mouth: -0.5, puff: 1 };
const exhale = { hz: 0.04, hy: -0.03, lean: 0.25, hp: -0.2, up: 0.6, fw: 0.4, psy: 1, glow: 0.5, mouth: 0.9, wide: 1, shake: 0.4, tLift: 0.4 };
const hitP = { z: -0.07, hz: -0.03, lean: -0.3, hp: -0.25, hr: 0.2, sq: 0.1, hurt: 1, mouth: 0.6, up: 0.6, fw: 0.4, chomp: 1 };
const cheer = { y: 0.13, sq: -0.08, lean: -0.12, hp: -0.2, happy: 1, mouth: 0.8, up: 1.2, fw: 0.2, wag: 1.5, tLift: 0.5, free: 1 };
const land = { hy: -0.05, sq: 0.12, happy: 1, mouth: 0.4, up: 0.4, wag: 1.5 };
const ko = { down: 1, dizzy: 1, mouth: 0.3, upL: 0.6, fwL: 0.5, upR: 0, fwR: 1.0 };
const brace = { hy: -0.05, lean: 0.2, hp: 0.2, sq: 0.08, up: 0.4, fw: 1.0, bend: 1.0, blink: 0.7, mouth: -0.8, tCurl: 0.5 };
const focus = { hy: -0.05, lean: 0.05, hp: -0.1, fx: 0.03, up: 0.5, fw: 0.5, bend: 0.8, psy: 1, glow: 0.9, shake: 0.7, mouth: 0.4, wide: 1, tLift: 0.5, chomp: 1 };
const atk = K.act(0.8, 0.6, wind, strike, { ...strike, hz: 0.05, sq: 0.06, mouth: 0.3 });
const sht = K.act(1.0, 0.8, inhale, exhale, { ...exhale, shake: 0.2 }, [0.28, 0.4, 0.78], [0.15, 0.7]);

def.anim = {
  plan: 'serpent', fall: 'custom', squash: 0.8, energy: 0.7, breath: 2,
  battle: K.full({ hy: -0.02, lean: 0.06, hp: -0.05, up: 0.15, fw: 0.3, bend: 0.3, wag: 0.2 }),
  windup: K.full(wind), strike: K.full(strike),
  clips: {
    intro: C(1.4, [[0, { ...crouch, sq: 0.16, blink: 1 }], [0.15, crouch], [0.3, { y: 0.08, sq: -0.08, up: 0.7, mouth: 0.6, free: 1, wide: 1 }, 'out'], [0.42, crouch, 'in'],
      [0.58, { lean: -0.2, hp: -0.25, up: 0.9, fw: 0.2, mouth: 1, angry: 0.5, tLift: 0.6, chomp: 1, shake: 0.4 }, 'back'], [0.8, { lean: -0.18, hp: -0.22, up: 0.85, fw: 0.2, mouth: 0.9, angry: 0.5, tLift: 0.5, chomp: 1 }], [1, {}]]),
    attack: atk.slow, shoot: sht.slow,
    charge: C(1.1, [[0, {}], [0.25, { ...focus, glow: 0.4, psy: 0.5 }, 'out'], [0.85, focus], [1, {}]]),
    hit: C(0.6, [[0, { ...hitP, sq: 0.14 }], [0.2, hitP, 'out'], [0.55, { lean: 0.1, hp: 0.1, blink: 0.5 }], [1, {}]], { scaled: true }),
    faint: C(1.2, [[0, hitP], [0.22, { ...hitP, hurt: 0, dizzy: 1, side: -0.15, hr: -0.2 }, 'out'], [0.42, { dizzy: 1, side: 0.15, hr: 0.2, down: 0.15, hy: -0.04 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03, sq: 0.06 }, 'out'], [1, ko]], { hold: true }),
    guard: C(0.9, [[0, {}], [0.2, { ...brace, glow: 0.3 }, 'back'], [0.75, brace], [1, {}]]),
    happy: C(1.5, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]),
    taunt: C(1.6, [[0, {}], [0.25, { hr: 0.3, huh: 1, chomp: 1 }], [0.75, { hr: 0.3, huh: 1, mouth: 0.3 }], [1, {}]]),
  },
  fast: { attack: atk.fast, shoot: sht.fast },
  fidgets: [
    C(3.2, [[0, {}], [0.3, { lean: -0.15, hp: -0.3, up: 0.9, blink: 1, mouth: 1 }], [0.6, { lean: -0.16, hp: -0.3, up: 1, blink: 1, mouth: 1 }], [0.8, { mouth: -0.6, blink: 0.5 }], [1, {}]]),
    C(3.0, [[0, {}], [0.25, { hr: -0.3, huh: 1 }], [0.75, { hr: -0.3, huh: 1 }], [1, {}]]),
    // glance back at the Shellder
    C(3.2, [[0, {}], [0.2, { hyaw: 1.1, twist: 0.5, hp: 0.15, chomp: 1, tCurl: -0.4 }], [0.7, { hyaw: 1.1, twist: 0.5, hp: 0.15, chomp: 1, tCurl: -0.4, hr: 0.15 }], [1, {}]]),
  ],
};

def.fx = (ctx) => [makeFx('psy', ctx.B.skull, [0, 0.12, 0.04], { R: 0.26, size: 0.09, c0: [1.2, 0.5, 1.4], c1: [0.6, 0.6, 1.6] })];
def.post = (ctx, r, dt) => {
  const o = ctx.o, psy = ctx.fx[0].set(ctx.t, K.get(o, 'psy'), K.get(o, 'huh'), dt);
  ctx.u.uFx.value.set(psy, clamp(K.get(o, 'dizzy'), 0, 1), 0, 0);
  ctx.u.uEye2.value.x *= 0.7;
};

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _t = new THREE.Vector3(), _w = new THREE.Vector3();
def.setup = (r) => {
  r.legs = [['L', 1], ['R', -1]].map(([s, sg]) => Object.assign(new Leg(r, 'lUp' + s, 'lLo' + s, 'lFoot' + s, [0.5 * sg, 0, 1]), { s, sg }));
  r.core = ['pelvis', 'torso', 'skull', 'maw', 'shell'].map((n) => r.B[n]);
  r.lag = new Lag(70, 7); r.wag = 0; r.gait = 0;
};
def.pose = (r, ctx, o) => {
  const B = r.B, t = ctx.t, dt = ctx.dt, mv = ctx.mv, dn = clamp(o.down, 0, 1), live = 1 - dn;
  r.gait += dt * 1.5 * (mv > 0.01 ? 1 : 0); r.wag += dt * (1.8 + o.wag * 4 + mv * 3);
  const g = r.gait * TAU, gs = Math.sin(g), gc = Math.cos(g);
  const L = r.lag.step(o.hx + o.twist * 0.2 + o.side * 0.2, o.y + o.hy - o.sq * 0.3, o.z + o.hz + o.lean * 0.2, dt);
  const P = B.pelvis, lean = o.lean + 0.08 * mv, yaw = clamp(o.hyaw, -1.2, 1.2) * live;
  P.position.x += o.hx + gs * 0.02 * mv; P.position.y += Math.max(-0.06, o.hy) + (Math.abs(gc) * 0.025 - 0.015) * mv; P.position.z += o.hz;
  // topple onto the flank away from the Shellder
  r.rot(P, lean * 0.4 * live + dn * 0.25, o.twist * 0.4 + gs * 0.1 * mv + dn * 0.4, (o.side * 0.5 + gs * 0.1 * mv) * live + dn * 1.35);
  r.rot(B.torso, lean * 0.6 * live, o.twist * 0.6 + yaw * 0.2 - gs * 0.15 * mv, o.side * 0.5 * live);
  const br = 1 + Math.sin(t * 2) * 0.01 * live + o.puff * 0.05;
  B.torso.scale.set(br, 1, br); B.skull.scale.set(1 / br, 1, 1 / br);
  r.rot(B.skull, (o.hp * 0.8 - lean * 0.3 + L.y * 0.3) * live + dn * 0.1, yaw * 0.6, o.hr * live - gs * 0.06 * mv + dn * 0.15);
  const open = clamp(0.95 + o.mouth * 0.3 + (o.mouth < 0 ? o.mouth * 0.4 : 0) + Math.sin(t * 2) * 0.03, 0.45, 1.28);
  r.rot(B.maw, H.jaw(open), 0, 0);
  for (const [s, sg, ph] of [['L', 1, 0], ['R', -1, 1.7]]) {
    const tw = burst(t, 4 + ph, 0.3, ph) * live;
    r.rot(B['ear' + s], L.z * 0.5, 0, sg * (tw * 0.2 + L.y * 0.4 - dn * 0.3));
    // rest: hands hang in front of the belly
    const up = o['up' + s], fw = o['fw' + s] - gs * sg * 0.4 * mv, bend = o.bend;
    const a = B['aUp' + s];
    a.rotation.order = 'ZXY';
    a.rotation.set(-0.15 - fw * 0.9, -sg * 0.3 * (1 - clamp(up, 0, 1)), sg * (-0.1 + up * 1.1));
    r.fk(a);
    r.rot(B['aLo' + s], -0.1 - bend * 0.5, -sg * (0.35 + bend * 0.4) * (1 - clamp(up, 0, 1) * 0.7), 0);
  }
  const chomp = clamp(K.get(o, 'chomp'), 0, 1) + burst(t, 5, 0.8) * 0.6 * live;
  const wag = Math.sin(r.wag) * (0.05 + 0.12 * o.wag + 0.08 * mv) * live;
  r.rot(B.tl0, (o.tLift * 0.3 + L.y * 0.3) * live, (o.tCurl * 0.4 + wag + L.x * 0.3) * live - dn * 0.3, dn * 0.2);
  r.rot(B.tl1, o.tLift * 0.2 * live, wag, 0);
  r.rot(B.shell, Math.sin(t * 22) * 0.06 * chomp + L.z * 0.2, 0, Math.sin(t * 17) * 0.05 * chomp);
  B.shell.scale.setScalar(1 + Math.sin(t * 22) * 0.03 * chomp);

  const lift = Math.max(0, o.y);
  if (dn > 0) {
    r.fkAll(1); let lo = 1e9; for (const b of r.core) lo = Math.min(lo, r.low(b));
    P.position.y += (0.02 - lo) * smooth(0.3, 1, dn);
  }
  keepAbove(r, P, r.core, -lift);
  const free = Math.max(clamp(K.get(o, 'free'), 0, 1), smooth(0, 0.6, dn));
  for (const Lg of r.legs) {
    const [st, lf] = step(r.gait + (Lg.sg > 0 ? 0 : 0.5), 0.55);
    const fz = o['fz' + Lg.s] + st * 0.09 * mv, fy = Math.max(0, o['fy' + Lg.s]) + lf * 0.06 * mv;
    Lg.t.copy(Lg.rest); Lg.t.x += Lg.sg * o.fx; Lg.t.y += fy; Lg.t.z += fz;
    euler(Lg.q, clamp((fy - 0.02) * 4, 0, 0.3), 0, 0);
    _q3.identity();
    if (free > 0) {
      _t.set(Lg.rest.x * (1.1 - 0.3 * dn), Lg.rest.y + 0.03, Lg.rest.z + 0.04 + 0.04 * dn);
      r.at(P, _t, _w); Lg.t.lerp(_w, free);
      _q2.copy(P.userData.wq).multiply(euler(_q, 0.3, 0, 0));
      Lg.q.slerp(_q2, free); _q3.slerp(P.userData.wq, free);
    }
    Lg.plant(_q3, -lift);
  }
};

export default make(def);
