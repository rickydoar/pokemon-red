// Raticate: a stout, scrappy rodent with an enormous set of incisors.
import * as THREE from 'three';
import { ratCreature, OWN_GAIT, add, mix, norm, cross, g2, f5, surf, boneChain, chainSkin, radial, gape, eyeGLSL, full, clip, fastClip, Spring, Leg, Chain, poser, euler, burst, step, Motion, poseTail, keepAbove, clamp, lerp, smooth } from '../families/rattata.js';

const TAIL = [[0, 0.2, -0.18], [0.03, 0.12, -0.35], [0.11, 0.12, -0.47], [0.21, 0.2, -0.54], [0.28, 0.35, -0.56], [0.31, 0.52, -0.54], [0.3, 0.66, -0.48], [0.27, 0.75, -0.41]];
const tailR = (t) => lerp(0.075, 0.018, t ** 0.85);

const G = gape({ hinge: [0, 0.6, 0.1], pitch: -0.15, open: 0.9, len: 0.3 });
const F = {};
let TL;

const def = {
  id: 'raticate', size: 1.15, height: 0.96, radius: 0.45, center: 0.48,
  res: 0.0055, tris: 13000, floor: 0, blend: 0.05, skinSoft: 0.035, aoReach: 0.14,
  base: { c: 0xcc8a34, c2: 0xb47630, lo: 0.1, hi: 0.9 },
  colors: {
    cream: { c: 0xfbeaae, c2: 0xf0d898, lo: 0.05, hi: 0.6 },
    ear: { c: 0xe6b49c, c2: 0xd29c88, lo: 0.65, hi: 0.95 },
    skin: { c: 0xd6a68c, c2: 0xc4927a, lo: 0, hi: 0.6 },
    limb: 0xcc8a34,
  },
  shiny: { base: { c: 0xd03a50, c2: 0xa82844 }, cream: { c: 0xf8eee6, c2: 0xe8d6cc }, ear: { c: 0xf0a8b8, c2: 0xdc88a0 }, skin: { c: 0xe0a0a8, c2: 0xcc8894 } },
  line: 0x4a2410, ao: 0xc89888, glow: 0xffd890,
  mouthBone: 'skull', glslHead: G.glsl,
  build(S) {
    S.bone('pelvis', 'root', [0, 0.24, -0.03]);
    S.ball([0, 0.27, -0.03], [0.29, 0.25, 0.265]);
    S.bone('torso', 'pelvis', [0, 0.36, -0.02]);
    S.ball([0, 0.45, -0.03], [0.24, 0.23, 0.22], { k: 0.14 });
    S.bone('skull', 'torso', [0, 0.58, 0.0]);
    S.bone('maw', 'skull', G.hinge);
    S.bone('fang', 'maw', G.L(0.32, -0.04));
    S.on('skull');
    S.ball([0, 0.7, 0.02], [0.215, 0.185, 0.21], { k: 0.12 });
    // snout
    S.limb([0, 0.73, 0.12], [0, 0.7, 0.33], 0.16, 0.09, { k: 0.08, flat: 0.8 });
    S.ball([0, 0.7, 0.35], [0.09, 0.062, 0.06], { k: 0.035 });
    S.both(() => {
      S.ball([0.12, 0.62, 0.08], [0.13, 0.15, 0.16], { k: 0.09 });
      S.limb([0.08, 0.67, 0.16], [0.05, 0.675, 0.32], 0.09, 0.055, { k: 0.05 });
    });
    // lower jaw
    S.limb(G.L(0.0, -0.06), G.L(0.29, -0.05), 0.15, 0.095, { flat: 0.8, k: 0.08 });
    S.ball([0, 0.35, 0.16], [0.12, 0.1, 0.1], { k: 0.08 }); // chin into chest
    S.both(() => S.limb(G.L(0.02, -0.03, 0.09), G.L(0.28, -0.03, 0.065), 0.075, 0.045, { k: 0.04 }));
    G.hollow(S, { from: 0.1, to: 0.55, w0: 0.06, w1: 0.094, k: 0.035, flare: 0.04, flareAt: 0.62, n: 18 });
    S.carve(() => S.ball(G.L(0.19, 0.01), [0.07, 0.035, 0.11], { rot: [G.lo.a, 0, 0] }), 0.012);

    F.eye = surf(S, [0, 0.735, 0.1], [0.62, 0.1, 0.8]);
    F.nose = surf(S, [0, 0.7, 0.25], [0, 0.1, 1]).p;
    F.wk = surf(S, [0, 0.665, 0.2], [1, -0.1, 0.45]);

    // shaggy fur, blended into the body
    const tuft = (from, dir, out, r, bone, up = [1, 0, 0], flat = 0.6) => {
      const h = surf(S, from, dir);
      S.limb(add(h.p, h.n, -r * 0.6), add(h.p, out), r, 0.011, { bone, k: 0.03, flat, up });
    };
    const crown = [[0.25, 0.0], [0.02, 0.04], [-0.06, -0.04], [-0.3, 0.0], [-0.55, 0.045], [-0.62, -0.045], [-0.88, 0.0], [-1.15, 0.02]];
    for (const [a, x] of crown) tuft([x, 0.68, 0.02], [x * 2, Math.cos(a), Math.sin(a)], [x * 0.4, 0.038 * Math.cos(a) - 0.02 * Math.sin(a), 0.038 * Math.sin(a) - 0.055 * Math.max(0.3, Math.cos(a))], 0.052, 'skull', [1, 0, 0], 0.65);
    for (const [a, x] of [[-1.45, 0.03], [-1.7, -0.03], [-1.95, 0.02]]) tuft([x, 0.55, -0.02], [x * 2, Math.cos(a), Math.sin(a)], [x * 0.5, -0.06, -0.04], 0.052, 'torso', [1, 0, 0], 0.65);

    S.both(() => {
      S.bone('earL', 'skull', [0.17, 0.76, 0.0]);
      S.bone('wkL', 'skull', F.wk.p);
      const sh = [0.19, 0.45, 0.07], el = [0.275, 0.39, 0.13], wr = [0.265, 0.4, 0.22];
      S.bone('aUpL', 'torso', sh); S.bone('aLoL', 'aUpL', el); S.bone('aHandL', 'aLoL', wr);
      S.with({ group: 'limb' }, () => {
        S.limb(sh, el, 0.07, 0.05, { bone: 'aUpL', k: 0.04 });
        S.limb(el, wr, 0.05, 0.038, { bone: 'aLoL', k: 0.02 });
      });
      const hp = [0.14, 0.18, -0.02], kn = [0.165, 0.11, 0.06], an = [0.165, 0.05, 0.02];
      S.bone('lUpL', 'pelvis', hp); S.bone('lLoL', 'lUpL', kn); S.bone('lFootL', 'lLoL', an);
    });
    S.paint('limb', () => S.ball([0, 0.4, 0], 3), { only: ['limb'] });
    TL = boneChain(S, 'tl', 'pelvis', TAIL, 10);

    S.eyes({ at: [0, -9, 0], n: [0, 0, 1], depth: 0.01, color: 0x241614, color2: 0x4a2e28, color3: 0x100808 });
    S.mouth({ at: G.C(0.3), none: true, inside: 0x8a2a3a, tongue: 0xf09090 });
    def.glsl = glsl();
    def.glslFace = faceGLSL();
  },
  edit(v) {
    if (v.paint[3] > 0.01) {
      const w = G.weight(v.p, { reach: 0.13, behind: 0.08 });
      if (w > 0.004) v.skin = [...v.weights.map(([b, k]) => [b, k * (1 - w)]), ['maw', w]];
    }
  },
  soften: { iters: 12, amount: 0.6, mask: (p) => 1 - 0.7 * smooth(0.25, 0.35, p[2]) * smooth(0.4, 0.5, p[1]) },
  mesh(M) {
    M.tube(TAIL, tailR, { id: 6, seg: 56, nu: 10, up: [0, 1, 0], skin: (t) => chainSkin(TL.names, t * 10, 'pelvis', 0.8), ao: (t) => lerp(0.75, 1, smooth(0, 0.15, t)) });
    M.both(() => {
      const o = [0.16, 0.74, 0.0], Y = norm([0.82, 0.56, -0.15]), N = norm([0.4, 0.05, 0.92]);
      const X = cross(Y, N), Y2 = cross(N, X);
      const c = [0.0, 0.12];
      const out = radial([[-0.08, -0.06], [0.08, -0.06], [0.14, 0.03], [0.165, 0.12], [0.175, 0.19], [0.165, 0.205], [0.115, 0.2], [0.105, 0.215], [0.11, 0.26], [0.06, 0.32], [0.01, 0.36], [-0.01, 0.355], [-0.07, 0.28], [-0.13, 0.17], [-0.14, 0.06]], c);
      M.ear(o, X, Y2, out, { id: 2, skin: 'earL', center: c, depth: 0.03, thick: 0.03, back: 0.02, rim: 0.8, nu: 48, warp: (x, y) => -0.4 * Math.max(0, y) ** 2 });
      const w = add(F.wk.p, F.wk.n, -0.025);
      for (const [dy, L, dz] of [[0.08, 0.36, -0.1], [-0.015, 0.21, -0.02], [-0.14, 0.3, -0.05]]) {
        const r0 = add(w, [0, dy * 0.06, 0]);
        M.tube([r0, add(r0, [L * 0.3, dy * 0.25 + 0.02, dz * 0.15 + 0.025]), add(r0, [L * 0.68, dy * 0.68 + 0.012, dz * 0.55]), add(r0, [L, dy, dz])], (t) => lerp(0.024, 0.006, t), { id: 3, skin: 'wkL', seg: 10, nu: 6, line: 0.6, flat: 0.8 });
      }
      M.tooth(G.U(0.285, 0.04, 0.037), { w: 0.072, h: 0.155, d: 0.04, yaw: 0.08, lean: -0.02, taper: 0.86, slant: 0.05, curl: 0.06, id: 4, skin: 'skull', line: 0.7 });
      M.tooth(G.L(0.32, -0.04, 0.034), { w: 0.066, h: 0.15, d: 0.038, dir: 1, yaw: 0.08, lean: 0.12, taper: 0.88, slant: 0.05, curl: 0.04, id: 4, skin: 'fang', line: 0.7 });
      // hand
      const hc = [0.265, 0.4, 0.245];
      M.ball(hc, [0.042, 0.038, 0.048], { id: 7, skin: 'aHandL' });
      for (const i of [-1, 0, 1]) {
        const r0 = add(hc, [i * 0.024, 0.008, 0.02]);
        M.tube([r0, add(r0, [i * 0.018, 0.018, 0.045]), add(r0, [i * 0.026, -0.03, 0.075])], (t) => lerp(0.019, 0.008, t ** 1.5), { id: 7, skin: 'aHandL', seg: 6, nu: 8, cap1: 2 });
      }
      // leg and foot
      M.tube([[0.14, 0.18, -0.02], [0.165, 0.11, 0.06], [0.165, 0.05, 0.02]], (t) => lerp(0.07, 0.045, t), { id: 7, seg: 10, nu: 10, skin: (t) => chainSkin(['lUpL', 'lLoL', 'lFootL'], t * 2 + 0.3) });
      M.ball([0.168, 0.038, 0.08], [0.062, 0.038, 0.11], { id: 7, skin: 'lFootL', rot: [0, 0.15, 0] });
      for (const i of [-1, 0, 1]) {
        const a = 0.2 + i * 0.38, L = i ? 0.12 : 0.145, d = [Math.sin(a), 0, Math.cos(a)], r0 = add([0.18, 0.034, 0.13], d, 0.02);
        M.tube([r0, add(add(r0, d, L * 0.55), [0, 0.01, 0]), add(add(r0, d, L), [0, -0.024, 0])], (t) => lerp(0.029, 0.008, t ** 1.6), { id: 7, skin: 'lFootL', seg: 6, nu: 8, cap1: 2 });
      }
    });
    M.ball(G.L(0.17, -0.012), [0.06, 0.022, 0.11], { id: 5, skin: 'maw', rot: [G.lo.a, 0, 0], line: 0 });
  },
};

function glsl() {
  const e = F.eye.p;
  return /* glsl */`
  vec3 fur = rPal(0, p.y), cream = rPal(1, p.y);
  float id = floor(vX.w+.5);
  gSpec = 0.;
  if (id < .5) {
    float limbK = cLayer(vP0.w);
    vec2 gu = gU(p), gl = gL(p), gc = gC(p);
    float ang = atan(q.x, p.z+.02);
    float wdt = mix(1.2, .85, smoothstep(.12,.42,p.y));
    wdt = mix(wdt, 1.2, smoothstep(.45,.62,p.y));
    float shag = (pow(rTri(p.y*11.+.2),1.5)-.35)*.1*smoothstep(.1,.2,p.y)*(1.-smoothstep(.55,.65,p.y));
    float d = (ang - wdt - shag)*.25;
    float edge = ${f5(e[1] - 0.028)} + .015*smoothstep(.0,.1,.1-q.x) - .45*max(${f5(e[2])}-p.z,0.);
    d = rSmax(d, p.y-edge, .06);
    d = rSmax(d, (.5-vP0.w)*.12, .02);
    col = mix(fur, cream, cFill(d));
    // shaggy chest ruff
    if (p.z > .05 && p.y < .5) {
      float rx = q.x/.16, ry = .29 + .07*rx*rx;
      float zig = abs(fract(p.x/.08+.5)-.5)*2.;
      float rd = p.y - (ry - .035*(1.-zig)*(1.-.6*rx));
      float inR = (1.-smoothstep(.6,1.,rx))*(1.-limbK);
      col = mix(col, cream*vec3(.88,.8,.72), (1.-smoothstep(0.,.045,-rd))*cFill(rd)*inR*.75);
    }
    float cav = rSmax(rSmax(gu.y-.006, -gl.y-.04, .02), max((length(vec2(q.x/.098, max(mix(gl.x-.26, gu.x-.26, smoothstep(-.05,.05,gc.y)),0.)/.07))-1.)*.08, .07-gc.x), .03);
    float ck = cFill(cav)*(1.-limbK);
    col = mix(col, uMouth*mix(.55,1.25,smoothstep(.05,.3,gc.x)), ck); gIn = ck;
  } else if (id < 2.5) {
    float s = length(vX.xy);
    col = mix(fur, rPal(2, p.y), cFill(max(s-.78, -vX.z*.2)*.1));
  } else if (id < 3.5) col = cream;
  else if (id < 4.5) { col = mix(vec3(.8,.78,.86), vec3(1.,.99,.97), smoothstep(.2,.6,vX.y)); gSpec = .3; }
  else if (id < 5.5) { col = uTongue; gIn = .8; }
  else if (id < 6.5) {
    col = rPal(3, p.y);
    float rg = abs(fract(vX.x*14.)-.5);
    col = mix(col, col*vec3(.74,.64,.62), cFill((rg-.05)*.05)*smoothstep(.05,.15,vX.x));
  } else col = rPal(3, p.y);`;
}

function faceGLSL() {
  const { eye, nose } = F;
  return /* glsl */`
  {
    vec2 np = vec2(q.x, p.y) - ${g2(0.032, nose[1])};
    if (p.z > ${f5(nose[2] - 0.06)}) col = mix(col, uLine*.7, cFill(cEll(cRot(.7)*np, vec2(.006,.014))));
  }
  ${eyeGLSL({ at: eye.p, n: norm(mix(eye.n, [0.4, 0.1, 1], 0.35)), w: 0.074, h: 0.036, tilt: -0.1, depth: 0.09, blush: false, angryK: 0.35,
    shape: 'rSmax(rSmax(rSmax(cEll(e-vec2(.02,0.), er*vec2(1.3,1.6)), dot(e, vec2(-.25,.968)) - er.y*.55, .004), -e.y - er.y*.7 - e.x*.18, .005), e.x-er.x*.85, .006)', ir: [0.032, 0.042], io: [-0.25, -0.05], pr: [0, 0], gy: 0.15, glint: 1.2, line: 1.4 })}`;
}

// ---------- animation ----------
// flap: chattering teeth. fold: tuck the feet. aux2: belly heave.
const crouch = { hy: -0.05, lean: 0.2, hp: 0.05, sq: 0.1, ear: -0.5, angry: 0.7, fw: -0.2 };
const wind = { z: -0.04, hz: -0.04, hy: -0.03, lean: -0.3, hp: -0.15, twist: -0.3, sq: 0.06, angry: 1, mouth: 0.8, ear: -0.7, up: 0.5, fw: -0.5, tLift: 0.4, tCurl: -0.5 };
const strike = { z: 0.1, hz: 0.05, hy: -0.02, lean: 0.4, hp: -0.1, twist: 0.2, sq: -0.08, angry: 1, mouth: 1.3, ear: -0.5, up: 0.5, fw: 0.1, fzL: 0.1, fyL: 0.04, tCurl: 0.6 };
const chomp = { z: 0.1, hz: 0.05, hy: -0.04, lean: 0.45, hp: 0.15, twist: 0.15, sq: 0.08, angry: 1, mouth: -1.2, ear: 0.3, up: 0.4, fw: 0.0, fzL: 0.1, tCurl: 0.3 };
const inhale = { hz: -0.03, lean: -0.3, hp: -0.25, sq: -0.04, aux2: 1, angry: 0.8, mouth: 0, up: 0.4, fw: -0.3, ear: -0.3, glow: 0.4, tLift: 0.4 };
const exhale = { hz: 0.04, hy: -0.03, lean: 0.3, hp: -0.2, sq: 0.04, angry: 1, mouth: 1.3, up: 0.4, fw: -0.6, ear: -0.8, glow: 0.6, shake: 0.5, tLift: 0.5, fx: 0.03 };
const hitP = { z: -0.08, hz: -0.03, lean: -0.35, hp: -0.25, hr: 0.2, sq: 0.1, hurt: 1, mouth: 0.8, up: 0.6, fw: 0.4, ear: -1, tLift: -0.3, fyL: 0.06, fzL: 0.08 };
const cheer = { y: 0.16, sq: -0.1, lean: -0.15, hp: -0.2, happy: 1, mouth: 1, up: 1.1, fw: 0.2, wag: 1.5, tLift: 0.5, fold: 1, ear: 0.6 };
const land = { hy: -0.05, sq: 0.14, up: 0.4, happy: 1, mouth: 0.6, wag: 1.5, ear: -0.4 };
const ko = { down: 1, blink: 1, mouth: -0.3, ear: -0.8, up: 0.9, fw: -0.5 };
const whip = (s) => ({ spin: 1.9, twist: -0.1, hyaw: 0.7, hr: 0.1, lean: 0.2, hp: -0.1, tCurl: s * 1.2, wag: 1.5, tLift: 0.2, angry: 0.4, mouth: 0.2, side: 0.2 * s, hx: 0.03 * s, up: 0.2, fw: 0.2 });
const brace = { hy: -0.05, lean: 0.2, hp: 0.15, sq: 0.1, fx: 0.04, up: 0.3, fw: 0.0, bend: 0.6, ear: -1, angry: 1, blink: 0.3, mouth: -0.8, tCurl: 1 };
const focus = { hy: -0.05, lean: 0.1, hp: 0.05, sq: 0.08, fx: 0.05, up: 0.4, fw: 0.0, bend: 0.6, angry: 1, mouth: 0.3, flap: 1, ear: -0.6, glow: 0.8, shake: 0.8, tLift: 0.6, aux2: 0.6 };
const roar = { lean: -0.25, hp: -0.3, sq: -0.06, up: 1.0, fw: -0.1, mouth: 1.3, angry: 1, tLift: 0.5, wag: 1, ear: 0.5, aux2: 0.6 };

def.anim = {
  plan: 'biped', ...OWN_GAIT, fall: 'custom', breath: 3, squash: 0.8,
  battle: full({ hy: -0.02, lean: 0.15, hp: -0.1, up: 0.2, fw: 0.3, fzL: 0.05, fzR: -0.04, fx: 0.02, angry: 0.5, mouth: 0.15, tLift: 0.2, wag: 0.3 }),
  windup: full(wind), strike: full({ ...strike, fyL: 0, mouth: 1.1 }),
  clips: {
    intro: clip(1.3, [[0, { ...crouch, sq: 0.2, blink: 1, mouth: -1 }], [0.14, crouch], [0.28, { y: 0.12, sq: -0.1, lean: -0.15, hp: -0.15, up: 0.8, fold: 1, mouth: 0.8, angry: 0.6 }, 'out'], [0.4, crouch, 'in'],
      [0.55, { ...roar, shake: 0.6 }, 'back'], [0.8, { ...roar, shake: 0.3, flap: 0.5 }], [1, {}]]),
    attack: clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.44, strike, 'snap'], [0.54, chomp, 'snap'], [0.72, { ...chomp, lean: 0.35 }], [1, {}]]),
    shoot: clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, lean: 0.25, shake: 0.3 }], [1, {}]]),
    charge: clip(1.1, [[0, {}], [0.25, { ...focus, glow: 0.4, shake: 0.4 }, 'out'], [0.8, { ...focus, glow: 1, shake: 1 }], [1, {}]]),
    hit: clip(0.6, [[0, { ...hitP, sq: 0.16 }], [0.2, hitP, 'out'], [0.55, { hz: -0.01, lean: 0.12, hp: 0.1, angry: 0.7, blink: 0.4 }], [1, {}]], { scaled: true }),
    faint: clip(1.1, [[0, hitP], [0.25, { ...hitP, hurt: 0.6, blink: 0.5, side: 0.2, fyL: 0 }, 'out'], [0.45, { ...ko, down: 0.25, hp: 0.3, blink: 0.8 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.04, sq: 0.06 }, 'out'], [1, ko]], { hold: true }),
    guard: clip(0.9, [[0, {}], [0.2, { ...brace, glow: 0.3 }, 'back'], [0.75, brace], [1, {}]]),
    happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]),
    taunt: clip(1.2, [[0, {}], [0.1, { ...crouch, angry: 0.3 }], [0.22, { ...whip(0), y: 0.07, fold: 0.6 }, 'out'], [0.3, whip(1)], [0.42, whip(-1)], [0.54, whip(1)], [0.66, whip(-1)], [0.78, whip(0.6)], [0.9, { spin: 0.6, y: 0.04, fold: 0.4 }], [1, {}]]),
  },
  fast: {
    attack: clip(0.6, [[0, wind], [0.3, strike, 'out'], [0.45, chomp, 'snap'], [0.7, { ...chomp, lean: 0.35 }], [1, {}]]),
    shoot: fastClip(0.8, inhale, exhale, { ...exhale, lean: 0.25, shake: 0.3 }, 0.15, 0.7),
  },
  fidgets: [
    // grind the incisors
    clip(2.4, [[0, {}], [0.15, { flap: 1, mouth: -0.5, hp: 0.1, hr: 0.15, fw: 0.0, up: 0.2, bend: 0.3, blink: 0.4 }], [0.5, { flap: 1, mouth: -0.5, hp: 0.12, hr: -0.15, fw: 0.0, up: 0.2, bend: 0.3, blink: 0.4 }], [0.85, { flap: 1, mouth: -0.5, hp: 0.1, fw: 0.0, up: 0.2, bend: 0.3 }], [1, {}]]),
    // big yawn
    clip(2.6, [[0, {}], [0.3, { lean: -0.25, hp: -0.3, up: 1.1, sq: -0.06, blink: 1, mouth: 1.3, aux2: 1, tLift: 0.4 }], [0.6, { lean: -0.27, hp: -0.3, up: 1.2, sq: -0.06, blink: 1, mouth: 1.2, aux2: 1, shake: 0.2 }], [0.8, { mouth: -0.5, blink: 0.6, flap: 0.6 }], [1, {}]]),
    // look around
    clip(2.6, [[0, {}], [0.2, { hyaw: 0.7, twist: 0.3, hr: 0.1, ear: 0.5 }], [0.45, { hyaw: 0.7, twist: 0.3, hr: 0.1, ear: 0.5 }], [0.65, { hyaw: -0.6, twist: -0.3, hr: -0.1 }], [0.85, { hyaw: -0.6, twist: -0.3 }], [1, {}]]),
    // pat the belly
    clip(2.4, [[0, {}], [0.2, { beat: 1, hp: 0.2, happy: 1, mouth: 0.2, aux2: 0.5 }], [0.8, { beat: 1, hp: 0.2, happy: 1, mouth: 0.2, aux2: 0.5, wag: 0.6 }], [1, {}]]),
  ],
  pose: poser(setup, pose),
};

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3();
const ID = new THREE.Quaternion();

function setup(r) {
  const B = r.B;
  r.legs = [['L', 1], ['R', -1]].map(([s, sg]) => Object.assign(new Leg(r, 'lUp' + s, 'lLo' + s, 'lFoot' + s, [0.3 * sg, 0, 1]), { s, sg }));
  r.tail = new Chain(r, TL.names, TL.tip);
  r.core = ['pelvis', 'torso', 'skull', 'maw', 'aLoL', 'aLoR', 'aHandL', 'aHandR'].map((n) => B[n]);
  r.mo = new Motion();
  r.sy = new Spring(80, 7); r.sp = new Spring(80, 7); r.se = new Spring(150, 9); r.sh = new Spring(130, 11); r.sb = new Spring(120, 8);
  r.last = new THREE.Vector3(); r.wag = 0; r.gait = 0; r.chat = 0;
  r.tq = new THREE.Quaternion(); r.flat = new THREE.Vector3();
}

function pose(r, ctx, o) {
  const B = r.B, t = ctx.t, dt = ctx.dt, mv = ctx.mv, dn = clamp(o.down, 0, 1), live = 1 - dn;
  r.mo.update(ctx);
  const run = smooth(2, 6, r.mo.speed);
  r.gait += dt * lerp(2.2, 3.4, run) * (mv > 0.01 ? 1 : 0);
  r.wag += dt * (2.2 + o.wag * 7 + mv * 6);
  r.chat += dt * 34;
  const g = r.gait * Math.PI * 2, gs = Math.sin(g), gc = Math.cos(g);

  _v.set(o.hx + o.twist * 0.2 + o.spin * 0.15 - r.mo.turn * 0.05, o.y + o.hy - o.sq * 0.3 + Math.abs(gc) * 0.03 * mv, o.z + o.hz + o.lean * 0.15);
  if (dt > 0) {
    _w.subVectors(_v, r.last).divideScalar(dt).clampLength(0, 4);
    r.sy.v -= _w.x * dt * 16; r.sp.v -= (_w.y + _w.z * 0.5) * dt * 14; r.se.v += (_w.y - _w.z * 0.6) * dt * 18; r.sh.v += (_w.y - _w.z * 0.5) * dt * 8; r.sb.v += _w.y * dt * 6;
  }
  r.last.copy(_v);
  const sy = clamp(r.sy.step(0, dt), -0.6, 0.6), sp = clamp(r.sp.step(0, dt), -0.6, 0.6), se = clamp(r.se.step(0, dt), -0.6, 0.6), sh = clamp(r.sh.step(0, dt), -0.2, 0.2), sb = clamp(r.sb.step(0, dt), -0.3, 0.3);

  // body
  const P = B.pelvis, lean = o.lean + (0.3 + 0.2 * run) * mv;
  P.position.x += o.hx + gs * 0.015 * mv; P.position.y += o.hy + (Math.abs(gc) * 0.03 - 0.01) * mv; P.position.z += o.hz + dn * 0.3;
  r.rot(P, lean * 0.45 * live - dn * 1.5, o.twist * 0.4 + gs * 0.15 * mv, (o.side * 0.5 + gc * 0.1 * mv) * live + dn * 0.15);
  r.rot(B.torso, lean * 0.55 * live, o.twist * 0.6 + clamp(o.hyaw, -1.1, 1.1) * 0.25 * live - gs * 0.25 * mv, o.side * 0.5 * live);
  const heave = 1 + o.aux2 * 0.05 + sb * 0.08 + Math.sin(t * 3) * 0.008 * live;
  P.scale.set(heave, 1, heave);

  r.rot(B.skull, (o.hp + sh - lean * 0.35 - 0.1 * mv) * live + dn * 0.15, clamp(o.hyaw, -1.1, 1.1) * 0.5 * live + dn * 0.3, o.hr * live - gc * 0.06 * mv);

  const chat = Math.max(o.flap, ctx.bat * burst(t, 2.6, 0.6) * 0.8) * live;
  const open = clamp(0.95 + o.mouth * 0.3 + Math.sin(r.chat) * 0.15 * chat + Math.sin(t * 3) * 0.02, 0.55, 1.1);
  r.rot(B.maw, G.rot(open), 0, 0);
  // slide the lower incisors back behind the upper row as the jaw shuts
  const tuck = 1 - smooth(0.55, 0.95, open);
  B.fang.scale.setScalar(1 - tuck * 0.2); B.fang.position.y -= tuck * 0.01; B.fang.position.z -= tuck * 0.06; r.fk(B.fang);

  for (const [s, sg, ph] of [['L', 1, 0], ['R', -1, 1.3]]) {
    const tw = burst(t, 3.3 + ph * 0.5, 0.25, ph) * live, e = o.ear - 0.4 * mv;
    r.rot(B['ear' + s], (-e * 0.3 - se * 0.5) * live + dn * 0.3, sg * (tw * 0.3 + Math.max(0, -e) * 0.4 * live - dn * 0.5), sg * ((e * 0.2 + se * 0.25) * live - dn * 0.3) - sg * tw * 0.12);
    r.rot(B['wk' + s], 0, sg * (0.3 * mv + Math.max(0, -e) * 0.15 + se * 0.3), sg * (Math.sin(t * 2.5 + ph) * 0.03 + se * 0.4 + Math.sin(r.chat) * 0.04 * chat));

    // arms
    const swing = -gc * sg * 0.6 * mv, pat = o.beat, bend = o.bend + 0.3 * mv;
    const up = o['up' + s] + 0.15 * mv, fw = o['fw' + s] + swing + Math.sin(t * 3 + ph) * 0.04;
    const a = B['aUp' + s];
    a.rotation.order = 'ZXY'; a.rotation.set(-fw * 0.8 + pat * (0.45 + Math.sin(t * 12 + sg * 1.5) * 0.18), -sg * pat * 0.15, sg * up * 0.8);
    r.fk(a);
    r.rot(B['aLo' + s], -bend * 0.3, -sg * (bend * 0.45 + pat * 0.35), 0);
    r.rot(B['aHand' + s], 0.1 * Math.sin(t * 4 + ph) + se * 0.5, 0, 0);
  }

  const lift = Math.max(0, o.y);
  if (dn > 0) {
    r.fkAll(1); let lo = 1e9; for (const b of r.core) lo = Math.min(lo, r.low(b));
    P.position.y += (0.005 - lo) * smooth(0.3, 1, dn);
  }
  keepAbove(r, P, r.core, 0.015 - lift);

  const fold = clamp(o.fold, 0, 1);
  for (const L of r.legs) {
    const [st, lf] = step(r.gait + (L.sg > 0 ? 0 : 0.5), 0.5);
    const fz = o['fz' + L.s] + st * lerp(0.11, 0.14, run) * mv, fy = Math.max(0, o['fy' + L.s]) + lf * 0.07 * mv;
    L.t.copy(L.rest); L.t.x += L.sg * o.fx; L.t.y += fy; L.t.z += fz;
    euler(L.q, clamp((fy - 0.02) * 5, 0, 0.4), 0, 0);
    _q3.identity();
    const free = Math.max(fold, smooth(0, 0.6, dn));
    if (free > 0) {
      _t.set(L.rest.x * (1 + dn * 0.2), L.rest.y + 0.04 * fold + 0.03 * dn, L.rest.z + 0.04 + 0.03 * dn);
      r.at(P, _t, _w); L.t.lerp(_w, free);
      _q2.copy(P.userData.wq).multiply(euler(_q, 0.4 * fold + 0.3 * dn, 0, 0));
      L.q.slerp(_q2, free); _q3.slerp(P.userData.wq, free);
    }
    L.plant(_q3, -lift);
  }

  r.tq.slerpQuaternions(ID, P.userData.wq, 0.5);
  const n = r.tail.n;
  poseTail(r.tail, r.tq, (i, f, b) => {
    b.yaw = (Math.sin(r.wag - i * 0.6) * (0.04 + 0.14 * o.wag + 0.1 * mv) + o.tCurl * 0.16 + sy * 0.2) * live;
    b.pitch = (o.tLift * 0.04 + sp * 0.1 - 0.04 * mv) * live * (i < 6 ? 1 : 0.5);
    if (dn > 0) { r.flat.set(0.5 + f, -0.3, -1 + f * 1.2).normalize(); b.mixTo = r.flat; b.mix = dn * 0.85; }
  }, (i) => tailR(i / n) + 0.006 - lift);
}

export default ratCreature(def);
