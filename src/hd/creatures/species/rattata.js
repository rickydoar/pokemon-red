// Rattata: a cautious, quick little rodent that never stops sniffing.
import * as THREE from 'three';
import { ratCreature, OWN_GAIT, add, mix, norm, cross, g2, f5, surf, keys, boneChain, chainSkin, radial, gape, eyeGLSL, full, clip, fastClip, Spring, Leg, Chain, poser, euler, step, Motion, poseTail, keepAbove, burst, clamp, lerp, smooth } from '../families/rattata.js';

// Tail: rises behind the rump and curls forward into a thick, tight spiral.
const TAIL = (() => {
  const p = [[0, 0.38, -0.3], [0, 0.37, -0.44], [0, 0.42, -0.55], [0, 0.53, -0.62], [0, 0.66, -0.645]];
  const cy = 0.78, cz = -0.545, R0 = 0.105;
  for (let i = 0; i <= 18; i++) {
    const t = i / 18, a = -0.25 + t * 6.3, r = R0 * (1 - 0.75 * t);
    p.push([0, cy + Math.sin(a) * r, cz - Math.cos(a) * r]);
  }
  return p;
})();
const tailR = keys([[0, 0.055], [0.1, 0.036], [0.35, 0.032], [0.55, 0.048], [0.68, 0.066], [0.8, 0.062], [0.92, 0.045], [1, 0.022]]);

const G = gape({ hinge: [0, 0.49, 0.3], pitch: 0.04, open: 0.62, len: 0.3 });
const F = {};
let TL;

const def = {
  id: 'rattata', size: 0.75, height: 0.93, radius: 0.5, center: 0.46,
  res: 0.0055, tris: 12000, floor: 0, blend: 0.05, skinSoft: 0.03, aoReach: 0.13,
  base: { c: 0xa56cc4, c2: 0x8c58b2, lo: 0.1, hi: 0.8 },
  colors: {
    cream: { c: 0xfbf0c0, c2: 0xefdca4, lo: 0, hi: 0.5 },
    ear: { c: 0xf3d6bc, c2: 0xe2b8a4, lo: 0.65, hi: 0.95 },
    limb: 0xa56cc4,
  },
  shiny: { base: { c: 0xb4c47c, c2: 0x9cae68 }, cream: { c: 0xf8eed0, c2: 0xecdcbc }, ear: { c: 0xf0d8c0, c2: 0xe0c0a8 } },
  shinyEyes: { color: 0x4a5ad8, color2: 0x8a9cff, color3: 0x1c2478 },
  line: 0x3a1c40, ao: 0xb898c8, glow: 0xffe0f0,
  mouthBone: 'skull', glslHead: G.glsl,
  build(S) {
    // torso
    S.bone('pelvis', 'root', [0, 0.34, -0.2]);
    S.ball([0, 0.37, -0.18], [0.19, 0.205, 0.2]);
    S.bone('torso', 'pelvis', [0, 0.35, -0.05]);
    S.ball([0, 0.35, -0.01], [0.17, 0.175, 0.19], { k: 0.1 });
    S.ball([0, 0.37, 0.09], [0.16, 0.165, 0.14], { k: 0.08 });
    // head
    S.bone('skull', 'torso', [0, 0.46, 0.13]);
    S.bone('maw', 'skull', G.hinge);
    S.on('skull');
    S.limb([0, 0.4, 0.08], [0, 0.52, 0.2], 0.15, 0.17, { k: 0.08, bone: 'torso', bone2: 'skull' });
    S.ball([0, 0.6, 0.27], [0.245, 0.205, 0.22], { k: 0.06 });
    // broad snout
    S.limb([0, 0.61, 0.34], [0, 0.555, 0.54], 0.185, 0.11, { k: 0.07, flat: 0.82 });
    S.ball([0, 0.55, 0.555], [0.105, 0.075, 0.07], { k: 0.04 });
    S.both(() => {
      S.ball([0.13, 0.52, 0.31], [0.145, 0.14, 0.15], { k: 0.07 }); // cheeks
      S.limb([0.1, 0.525, 0.36], [0.06, 0.52, 0.53], 0.105, 0.065, { k: 0.05 }); // upper lip
    });
    // lower jaw, open
    S.limb(G.L(0.0, -0.05), G.L(0.225, -0.035), 0.135, 0.075, { flat: 0.7, k: 0.05 });
    S.both(() => S.limb(G.L(0.02, -0.04, 0.085), G.L(0.19, -0.03, 0.045), 0.07, 0.042, { k: 0.04 }));
    G.wedge(S, { from: 0.11, k: 0.016 });
    S.carve(() => S.ball(G.C(0.12, 0), [0.1, 0.07, 0.1], { rot: [G.md.a, 0, 0] }), 0.02);
    S.carve(() => S.ball(G.L(0.15, 0.005), [0.08, 0.03, 0.09], { rot: [G.lo.a, 0, 0] }), 0.012);

    F.eye = surf(S, [0, 0.6, 0.33], [0.72, 0.04, 0.85]);
    F.nose = surf(S, [0, 0.56, 0.5], [0, 0.05, 1]).p;
    F.wk = surf(S, [0, 0.535, 0.4], [1, -0.1, 0.25]);

    S.both(() => {
      S.bone('earL', 'skull', [0.15, 0.72, 0.22]);
      S.bone('wkL', 'skull', F.wk.p);
      S.with({ group: 'limb' }, () => {
        const sh = [0.1, 0.34, 0.12], el = [0.13, 0.2, 0.1], wr = [0.135, 0.075, 0.16];
        S.bone('fUpL', 'torso', sh); S.bone('fLoL', 'fUpL', el); S.bone('fPawL', 'fLoL', wr);
        S.limb(sh, el, 0.075, 0.055, { bone: 'fUpL', k: 0.045 });
        S.limb(el, wr, 0.055, 0.046, { bone: 'fLoL', k: 0.02 });
        S.ball([0.135, 0.042, 0.18], [0.052, 0.042, 0.06], { bone: 'fPawL', k: 0.025 });

        const hp = [0.12, 0.34, -0.22], kn = [0.175, 0.22, -0.13], an = [0.175, 0.075, -0.24];
        S.bone('hUpL', 'pelvis', hp); S.bone('hLoL', 'hUpL', kn); S.bone('hPawL', 'hLoL', an);
        S.ball([0.15, 0.3, -0.21], [0.105, 0.15, 0.125], { bone: 'hUpL', k: 0.045, rot: [-0.5, 0, 0] });
        S.limb(kn, an, 0.065, 0.046, { bone: 'hLoL', k: 0.035 });
        S.ball([0.175, 0.042, -0.2], [0.054, 0.042, 0.07], { bone: 'hPawL', k: 0.025 });
      });
    });
    S.paint('limb', () => S.ball([0, 0.3, 0], 3), { only: ['limb'] });

    TL = boneChain(S, 'tl', 'pelvis', TAIL, 12);

    S.eyes({ at: [0, -9, 0], n: [0, 0, 1], depth: 0.01, color: 0xe02a38, color2: 0xff7058, color3: 0x900c22 });
    S.mouth({ at: G.C(0.3), none: true, inside: 0x8a2440, tongue: 0xf28a90 });
    def.glsl = glsl();
    def.glslFace = faceGLSL();
  },
  edit(v) {
    if (v.paint[2] > 0.01 && v.p[2] > 0.1) {
      const w = G.weight(v.p, { reach: 0.16, behind: 0.1 });
      if (w > 0.004) v.skin = [...v.weights.map(([b, k]) => [b, k * (1 - w)]), ['maw', w]];
    }
  },
  soften: {
    iters: 14, amount: 0.6, mask: (p) => (p[1] < 0.06 ? 0.2 : 1 - smooth(0.36, 0.46, p[2]) * 0.8),
    // hand leg influence back to the body along the midline and between the front and hind legs
    adjust([x, y, z], W, bi) {
      const hi = smooth(0.1, 0.17, y);
      for (const [s, sg] of [['L', 1], ['R', -1]]) {
        const side = lerp(1, smooth(0, 0.08, x * sg), hi);
        const give = (b, to, k) => { const d = W[bi[b + s]] * (1 - k); W[bi[b + s]] -= d; W[bi[to]] += d; };
        const kf = side * lerp(1, smooth(-0.06, 0.06, z), hi), kh = side * lerp(1, 1 - smooth(-0.1, 0.02, z), hi);
        give('fUp', 'torso', kf); give('fLo', 'torso', kf * lerp(1, 0.5, smooth(0.16, 0.24, y)));
        give('hUp', 'pelvis', kh); give('hLo', 'pelvis', kh * lerp(1, 0.5, smooth(0.18, 0.26, y)));
      }
    },
  },
  mesh(M) {
    M.tube(TAIL, tailR, { id: 1, seg: 100, nu: 12, up: [1, 0, 0], flat: 0.8, skin: (t) => chainSkin(TL.names, t * 12, 'pelvis', 0.8), ao: (t) => lerp(0.8, 1, smooth(0, 0.15, t)) });
    M.both(() => {
      const o = [0.14, 0.69, 0.22], Y = norm([0.66, 0.75, -0.08]), N = norm([0.5, 0.05, 0.86]);
      const X = cross(Y, N), Y2 = cross(N, X);
      const c = [0.0, 0.13];
      const out = radial([[-0.09, -0.06], [0.09, -0.06], [0.145, 0.05], [0.13, 0.16], [0.07, 0.26], [0.02, 0.315], [-0.02, 0.3], [-0.1, 0.21], [-0.14, 0.08]], c);
      M.ear(o, X, Y2, out, { id: 2, skin: 'earL', center: c, depth: 0.03, thick: 0.035, back: 0.02, rim: 0.74, warp: (x, y) => -0.5 * Math.max(0, y) ** 2 });
      const w = add(F.wk.p, F.wk.n, -0.02);
      M.tube([w, add(w, [0.1, 0.01, -0.02]), add(w, [0.21, 0.02, -0.07]), add(w, [0.3, 0.02, -0.13])], (t) => lerp(0.022, 0.005, t), { id: 3, skin: 'wkL', seg: 12, nu: 8, line: 0.6, flat: 0.8 });
      M.tooth(G.U(0.285, 0.035, 0.029), { w: 0.058, h: 0.135, d: 0.034, yaw: 0.12, lean: -0.08, curl: 0.06, taper: 0.8, slant: 0.1, id: 4, skin: 'skull', line: 0.7 });
      for (const [b, at, s] of [['fPawL', [0.135, 0.036, 0.2], 1], ['hPawL', [0.175, 0.036, -0.17], 1.1]]) {
        for (const i of [-1, 0, 1]) {
          const a = i * 0.5, L = (i ? 0.09 : 0.105) * s, d = [Math.sin(a), 0, Math.cos(a)];
          M.tube([at, add(add(at, d, L * 0.55), [0, 0.004, 0]), add(add(at, d, L), [0, -0.024, 0])], (t) => lerp(0.028, 0.007, t ** 1.6) * s, { id: 3, skin: b, seg: 6, nu: 8, cap1: 2 });
        }
      }
    });
    M.ball(G.L(0.135, -0.012), [0.064, 0.022, 0.09], { id: 5, skin: 'maw', rot: [G.lo.a, 0, 0], line: 0 });
  },
};

function glsl() {
  const e = F.eye.p;
  return /* glsl */`
  vec3 fur = rPal(0, p.y), cream = rPal(1, p.y);
  float id = floor(vX.w+.5);
  gSpec = 0.;
  if (id < .5) {
    vec2 gu = gU(p), gl = gL(p), gc = gC(p);
    float edge = max(${f5(e[1] - 0.05)} - .3*max(p.z-${f5(e[2] + 0.03)},0.) - .15*max(${f5(e[2])}-p.z,0.), p.y - gu.y + .036);
    float back = ${f5(e[2] - 0.19)} + .8*max(${f5(e[1] - 0.15)}-p.y, 0.) + .8*max(p.y-${f5(e[1] - 0.1)},0.);
    float dFace = rSmax(p.y - edge, back-p.z, .07);
    dFace = cSmin(dFace, rEll3(vec3(q.x, gl.y+.04, gl.x-.17), vec3(.24,.15,.22)), .03);
    float dBelly = rEll3(p-vec3(0.,.2,-.05), vec3(.13,.11,.32));
    float dThroat = rEll3(p-vec3(0.,.36,.2), vec3(.11,.17,.13));
    float d = cSmin(cSmin(dFace, dBelly, .05), dThroat, .06);
    float sock = cFill(p.y-.1);
    float legTop = mix(.3, .36, smoothstep(.0,-.15,p.z));
    float legIn = rSmax(mix(.075,.1,smoothstep(.2,.32,p.y))-q.x, p.y-legTop, .04);
    d = rSmax(d, -legIn, .03);
    col = mix(fur, cream, max(cFill(d), sock));
    float lw = mix(.115, .07, smoothstep(.06,.24,gc.x));
    float deep = .05*(1.-smoothstep(.14,.22,gc.x));
    float cav = max(max(gu.y-.008-deep, -gl.y-.036-deep*.25), max((length(vec2(q.x/lw, max(gc.x-.19,0.)/.07))-1.)*.07, .0-gc.x));
    float ck = cFill(cav);
    col = mix(col, uMouth*mix(.55,1.25,smoothstep(.03,.3,gc.x)), ck); gIn = ck;
  } else if (id < 1.5) col = fur;
  else if (id < 2.5) {
    float s = length(vX.xy);
    float inner = max(s-.7, -vX.z*.2);
    col = mix(fur, rPal(2, p.y), cFill(inner*.1));
  } else if (id < 3.5) col = cream;
  else if (id < 4.5) { col = mix(vec3(.8,.78,.88), vec3(1.,.99,.97), smoothstep(.2,.6,vX.y)); gSpec = .3; }
  else { col = uTongue; gIn = .8; }`;
}

function faceGLSL() {
  const { eye, nose } = F;
  return /* glsl */`
  {
    vec2 np = vec2(q.x, p.y) - ${g2(0.032, nose[1] + 0.0)};
    if (p.z > ${f5(nose[2] - 0.06)}) col = mix(col, uLine*.6, cFill(cEll(cRot(.6)*np, vec2(.006,.012))));
  }
  ${eyeGLSL({ at: eye.p, n: norm(mix(eye.n, [0.45, 0.1, 1], 0.35)), w: 0.088, h: 0.056, tilt: -0.2, depth: 0.1,
    shape: 'rSmax(rSmax(cEll(e-vec2(.01,0.), er*vec2(1.05,1.25)), dot(e, vec2(-.3,.954)) - er.y*.62, .008), -e.y - er.y*.75 - e.x*.25, .01)', ir: [0.045, 0.058], io: [-0.3, -0.12], pr: [0, 0], gy: 0.25, glint: 1.15 })}`;
}

// ---------- animation ----------
// aux: rear up on the hind legs. aux2: rapid sniffing. flap: chattering teeth. fold: tuck the legs in the air.
const crouch = { hy: -0.07, hz: -0.04, lean: 0.12, hp: 0.05, sq: 0.08, ear: -0.6, angry: 0.7 };
const wind = { z: -0.04, hz: -0.06, hy: -0.06, lean: -0.12, hp: 0.12, sq: 0.1, angry: 1, mouth: 0.35, ear: -0.8, tLift: 0.5, fz: -0.02, bz: -0.03, tCurl: -0.5 };
const strike = { z: 0.1, hz: 0.08, hy: 0.02, lean: 0.1, hp: -0.12, sq: -0.1, angry: 1, mouth: 1.25, ear: -0.5, fz: 0.14, fy: 0.09, bz: -0.02, by: 0.03, tLift: -0.2, tCurl: 0.6 };
const chomp = { z: 0.1, hz: 0.07, hy: -0.03, lean: 0.18, hp: 0.12, sq: 0.06, angry: 1, mouth: -1, ear: 0.3, fz: 0.1, bz: 0.02, tCurl: 0.3 };
const inhale = { hz: -0.08, aux: 0.45, hp: -0.25, sq: 0.06, angry: 0.8, mouth: 0.1, ear: -0.3, glow: 0.4, tLift: 0.4 };
const exhale = { hz: 0.1, hy: -0.04, lean: 0.15, hp: -0.15, sq: -0.05, angry: 1, mouth: 1.3, ear: -0.8, glow: 0.6, shake: 0.5, tLift: 0.5, fz: 0.06, fx: 0.03 };
const hitP = { z: -0.1, hz: -0.06, hy: 0.02, lean: -0.3, hp: -0.3, hr: 0.2, sq: 0.1, hurt: 1, mouth: 0.9, ear: -1, fy: 0.08, fz: 0.05, tLift: -0.4 };
const cheer = { y: 0.22, sq: -0.1, lean: -0.2, hp: -0.2, happy: 1, mouth: 1, blush: 1, wag: 1.6, tLift: 0.6, fold: 1, ear: 0.6 };
const land = { hy: -0.07, sq: 0.14, happy: 1, mouth: 0.6, blush: 1, wag: 1.6, ear: -0.4 };
const ko = { down: 1, blink: 1, mouth: 0.1, ear: -0.8, hp: 0.1 };
const whip = (s) => ({ spin: 2.0, twist: -0.5 * s * 0.4 - 0.3, hyaw: 1.1, hr: 0.15, hy: 0.03, lean: 0.2, hp: -0.2, tCurl: s, wag: 1.5, tLift: 0.3, angry: 0.3, mouth: 0.3, hx: 0.03 * s, side: 0.15 * s });
const brace = { hy: -0.07, hz: -0.04, lean: 0.2, hp: 0.15, sq: 0.1, fx: 0.05, fz: 0.05, ear: -1, angry: 1, blink: 0.25, mouth: -0.6, tCurl: 1.2, tLift: -0.3 };
const focus = { hy: -0.08, lean: 0.1, hp: 0.05, sq: 0.08, fx: 0.04, angry: 1, mouth: 0.2, flap: 1, ear: -0.6, glow: 0.8, shake: 0.8, tLift: 0.8, wag: 0.5 };

def.anim = {
  plan: 'quad', ...OWN_GAIT, fall: 'custom', energy: 1.2, breath: 4.5, squash: 0.7,
  battle: full({ hy: -0.04, lean: 0.1, hp: -0.08, fzL: 0.06, fzR: -0.02, fx: 0.02, angry: 0.55, mouth: 0.25, tLift: 0.3, wag: 0.4, ear: 0.2 }),
  windup: full(wind), strike: full({ ...strike, hy: 0, fy: 0.05, by: 0, mouth: 1.1 }),
  clips: {
    intro: clip(1.3, [[0, { ...crouch, sq: 0.2, blink: 1, mouth: -1 }], [0.14, crouch], [0.28, { y: 0.16, sq: -0.12, lean: -0.2, hp: -0.15, fold: 1, mouth: 0.8, angry: 0.6, ear: 0.5, tLift: 0.5 }, 'out'], [0.4, crouch, 'in'],
      [0.55, { aux: 0.55, hp: -0.2, mouth: 1.3, angry: 1, shake: 0.6, ear: 0.5, tLift: 0.6, wag: 1, flap: 0.6 }, 'back'], [0.8, { aux: 0.5, hp: -0.15, mouth: 1.1, angry: 1, shake: 0.3, ear: 0.4, tLift: 0.5, wag: 1, flap: 1 }], [1, {}]]),
    attack: clip(0.75, [[0, {}], [0.3, wind, 'out'], [0.44, strike, 'snap'], [0.54, chomp, 'snap'], [0.72, { ...chomp, hz: 0.05 }], [1, {}]]),
    shoot: clip(1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.07, shake: 0.3 }], [1, {}]]),
    charge: clip(1.1, [[0, {}], [0.25, { ...focus, glow: 0.4, shake: 0.4 }, 'out'], [0.8, { ...focus, hy: -0.1, glow: 1, shake: 1 }], [1, {}]]),
    hit: clip(0.6, [[0, { ...hitP, sq: 0.16 }], [0.2, hitP, 'out'], [0.55, { hz: -0.02, hy: -0.04, lean: 0.1, hp: 0.1, angry: 0.7, blink: 0.4 }], [1, {}]], { scaled: true }),
    faint: clip(1.1, [[0, hitP], [0.25, { ...hitP, hurt: 0.6, blink: 0.5, side: 0.2, fy: 0 }, 'out'], [0.45, { ...ko, down: 0.25, hy: -0.06, hp: 0.3, blink: 0.8 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.04, sq: 0.06 }, 'out'], [1, ko]], { hold: true }),
    guard: clip(0.9, [[0, {}], [0.2, { ...brace, glow: 0.3 }, 'back'], [0.75, brace], [1, {}]]),
    happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.25, spin: 0.4 }, 'out'], [0.8, land, 'in'], [1, {}]]),
    taunt: clip(1.2, [[0, {}], [0.1, { ...crouch, angry: 0.3 }], [0.22, { ...whip(0), y: 0.08, fold: 0.6 }, 'out'], [0.3, whip(1)], [0.42, whip(-1)], [0.54, whip(1)], [0.66, whip(-1)], [0.78, whip(0.6)], [0.9, { spin: 0.6, y: 0.05, fold: 0.4 }], [1, {}]]),
  },
  fast: {
    attack: clip(0.6, [[0, wind], [0.3, strike, 'out'], [0.45, chomp, 'snap'], [0.7, { ...chomp, hz: 0.05 }], [1, {}]]),
    shoot: fastClip(0.8, inhale, exhale, { ...exhale, hz: 0.07, shake: 0.3 }, 0.15, 0.7),
  },
  fidgets: [
    // stand up and sniff the air
    clip(3.2, [[0, {}], [0.15, { aux: 0.75, hp: -0.25, aux2: 1, ear: 0.6 }, 'out'], [0.35, { aux: 0.75, hp: -0.2, hyaw: 0.6, aux2: 1, ear: 0.6 }], [0.5, { aux: 0.75, hp: -0.2, hyaw: 0.6, aux2: 0.3, ear: 0.6 }], [0.65, { aux: 0.75, hp: -0.25, hyaw: -0.6, aux2: 1, ear: 0.6 }], [0.82, { aux: 0.75, hp: -0.1, hyaw: -0.5, aux2: 1, ear: 0.4 }], [1, {}]]),
    // gnaw at the ground
    clip(2.4, [[0, {}], [0.15, { hy: -0.03, lean: 0.15, hp: 0.28, flap: 1, mouth: 0.1, ear: 0.2 }], [0.5, { hy: -0.03, lean: 0.15, hp: 0.28, hr: 0.2, flap: 1, mouth: 0.1 }], [0.8, { hy: -0.03, lean: 0.15, hp: 0.26, hr: -0.2, flap: 1, mouth: 0.1, wag: 0.6 }], [1, {}]]),
    // nervous glance
    clip(2.0, [[0, {}], [0.1, { hyaw: 0.8, twist: 0.2, wide: 1, ear: 0.8, hy: 0.02 }, 'snap'], [0.4, { hyaw: 0.8, twist: 0.2, wide: 0.6, ear: 0.8, aux2: 1 }], [0.5, { hyaw: -0.7, twist: -0.2, wide: 1, ear: 0.8 }, 'snap'], [0.8, { hyaw: -0.7, twist: -0.2, ear: 0.5, aux2: 1 }], [1, {}]]),
    // shake off the dust
    clip(1.4, [[0, {}], [0.15, { side: 0.25, hr: 0.35, blink: 1, ear: 0.8, wag: 1.5, mouth: -0.5 }], [0.3, { side: -0.25, hr: -0.35, blink: 1, ear: -0.8, wag: 1.5, mouth: -0.5 }], [0.45, { side: 0.22, hr: 0.3, blink: 1, ear: 0.8, wag: 1.5, mouth: -0.5 }], [0.6, { side: -0.18, hr: -0.25, blink: 1, ear: -0.6, wag: 1.2, mouth: -0.5 }], [0.78, { hr: 0.1, ear: 0.4 }], [1, {}]]),
  ],
  pose: poser(setup, pose),
};

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3();
const ID = new THREE.Quaternion();

function setup(r) {
  const B = r.B;
  r.legs = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    r.legs.push(Object.assign(new Leg(r, 'fUp' + s, 'fLo' + s, 'fPaw' + s, [0.15 * sg, 0, -1]), { s, sg, hind: false }));
    r.legs.push(Object.assign(new Leg(r, 'hUp' + s, 'hLo' + s, 'hPaw' + s, [0.3 * sg, 0, 1]), { s, sg, hind: true }));
  }
  r.tail = new Chain(r, TL.names, TL.tip);
  r.core = ['pelvis', 'torso', 'skull', 'maw', 'earL', 'earR', 'hUpL', 'hUpR', 'fUpL', 'fUpR'].map((n) => B[n]);
  r.mo = new Motion();
  r.sy = new Spring(90, 7); r.sp = new Spring(90, 7); r.se = new Spring(160, 9); r.sh = new Spring(140, 11);
  r.last = new THREE.Vector3(); r.wag = 0; r.gait = 0; r.chat = 0;
  r.tq = new THREE.Quaternion(); r.flat = new THREE.Vector3();
}

function pose(r, ctx, o) {
  const B = r.B, t = ctx.t, dt = ctx.dt, mv = ctx.mv, dn = clamp(o.down, 0, 1), live = 1 - dn;
  r.mo.update(ctx);
  const run = smooth(2.5, 7, r.mo.speed);
  r.gait += dt * lerp(2.6, 3.6, run) * (mv > 0.01 ? 1 : 0);
  r.wag += dt * (2.5 + o.wag * 7 + mv * 9);
  r.chat += dt * 38;
  const g = r.gait * Math.PI * 2, gs = Math.sin(g), gc = Math.cos(g);
  const rear = clamp(o.aux, 0, 1.2) * live;

  // secondary motion
  _v.set(o.hx + o.twist * 0.2 + o.spin * 0.15 - r.mo.turn * 0.05, o.y + o.hy + rear * 0.15 - o.sq * 0.3 + gs * 0.03 * mv, o.z + o.hz + o.lean * 0.1);
  if (dt > 0) {
    _w.subVectors(_v, r.last).divideScalar(dt).clampLength(0, 4);
    r.sy.v -= _w.x * dt * 16; r.sp.v -= (_w.y + _w.z * 0.5) * dt * 14; r.se.v += (_w.y - _w.z * 0.6) * dt * 18; r.sh.v += (_w.y - _w.z * 0.5) * dt * 8;
  }
  r.last.copy(_v);
  const sy = clamp(r.sy.step(0, dt), -0.6, 0.6), sp = clamp(r.sp.step(0, dt), -0.6, 0.6), se = clamp(r.se.step(0, dt), -0.6, 0.6), sh = clamp(r.sh.step(0, dt), -0.2, 0.2);

  // body
  const sniff = Math.max(o.aux2, burst(t, 3.1, 0.7) * (1 - mv) * (1 - ctx.bat)) * live;
  const sn = Math.sin(t * 34) * sniff;
  const bound = mv * (0.5 + 0.5 * run);
  const P = B.pelvis;
  P.position.x += o.hx; P.position.y += o.hy - rear * 0.03 + (0.01 + 0.035 * gs) * bound; P.position.z += o.hz - rear * 0.02;
  const pitch = (o.lean + 0.06 * mv) * 0.6 - rear * 0.65 + gc * 0.12 * bound;
  r.rot(P, pitch * live, o.twist * 0.4 + gs * 0.04 * mv, o.side * 0.5 + dn * 1.45);
  r.rot(B.torso, (o.lean * 0.5 - rear * 0.2 - gc * 0.08 * bound) * live + dn * 0.15, o.twist * 0.6 - gs * 0.06 * mv, o.side * 0.5);

  // head
  const hp = o.hp + sh + rear * 0.7 - o.lean * 0.5 * 0.6 + sn * 0.025 - gc * 0.08 * bound - 0.12 * mv;
  r.rot(B.skull, hp * live + dn * 0.1, clamp(o.hyaw, -1.2, 1.2) * live, o.hr * live - dn * 0.45);

  // jaw
  const chat = Math.max(o.flap, ctx.bat * burst(t, 2.3, 0.5) * 0.8) * live;
  const open = clamp(0.68 + o.mouth * 0.6 + Math.sin(r.chat) * 0.22 * chat + 0.15 * mv + sn * 0.03, 0.12, 1.15);
  r.rot(B.maw, G.rot(lerp(open, 0.3, dn)), 0, 0);

  // ears and whiskers
  for (const [s, sg, ph] of [['L', 1, 0], ['R', -1, 1.7]]) {
    const tw = burst(t, 2.7 + ph * 0.4, 0.25, ph) * live;
    const e = o.ear - 0.5 * mv;
    r.rot(B['ear' + s], -e * 0.35 - se * 0.6 + tw * 0.1 - dn * 0.3, sg * (tw * 0.35 - Math.max(0, -e) * 0.3), sg * (e * 0.25 - 0.05 + se * 0.2) - sg * tw * 0.15 + (sg < 0 ? dn * 0.7 : 0));
    r.rot(B['wk' + s], 0, sg * (0.25 * mv + Math.max(0, -e) * 0.2 + se * 0.3 + dn * 0.9), sg * (sn * 0.07 + Math.sin(t * 3 + ph) * 0.02 + se * 0.3) + dn * 0.9);
  }

  // keep the body out of the floor; when fainted, rest on it
  const lift = Math.max(0, o.y);
  if (dn > 0) {
    r.fkAll(1); let lo = 1e9; for (const b of r.core) lo = Math.min(lo, r.low(b));
    P.position.y += (0.005 - lo) * smooth(0.2, 1, dn); P.position.x += 0.12 * dn;
  }
  keepAbove(r, P, r.core, 0.005 - lift);

  // legs
  const fold = clamp(o.fold, 0, 1);
  for (const L of r.legs) {
    const par = L.up.parent;
    r.fk(L.up);
    let fz = (L.hind ? o.bz : o['fz' + L.s]) * (1 - 0.8 * mv * ctx.bat), fy = Math.max(0, L.hind ? o.by : o['fy' + L.s]);
    // bounding gait: front pair and hind pair alternate, slightly offset left/right
    const off = (L.hind ? 0.5 : 0) + (L.sg > 0 ? 0 : lerp(0.5, 0.12, run));
    const [st, lf] = step(r.gait + off, 0.45);
    const stride = lerp(0.1, 0.12, run);
    const gm = mv * (1 - clamp(Math.abs(o.hz) * 10, 0, 0.6));
    fz += st * stride * gm; fy += lf * 0.08 * gm;
    L.t.copy(L.rest); L.t.x += L.sg * o.fx * (1 - 0.8 * mv * ctx.bat); L.t.y += fy; L.t.z += fz;
    euler(L.q, clamp((fy - 0.02) * 5, 0, 0.45), 0, 0);
    _q3.identity();
    if (L.hind) _q3.slerp(P.userData.wq, 0.6 * Math.min(rear, 1));
    // airborne tuck
    let free = fold;
    if (L.hind) _t.set(L.rest.x, L.rest.y + 0.1, L.rest.z - 0.08); else _t.set(L.rest.x, L.rest.y + 0.12, L.rest.z + 0.1);
    if (!L.hind && rear > 0.01) {
      free = Math.max(free, smooth(0, 0.7, rear));
      _t.set(0.11 * L.sg, 0.18, 0.27 + Math.sin(t * 5 + L.sg) * 0.01);
    }
    if (dn > 0.01) { free = Math.max(free, smooth(0, 0.6, dn)); _t.set(L.rest.x * 1.1, 0.13, L.rest.z + (L.hind ? -0.06 : 0.08)); }
    if (free > 0) {
      r.at(par, _t, _w); _w.y = Math.max(_w.y, 0.07 - lift);
      L.t.lerp(_w, free);
      _q2.copy(par.userData.wq).multiply(euler(_q, L.hind ? 0.5 : 0.9, 0, 0));
      L.q.slerp(_q2, free); _q3.slerp(par.userData.wq, free);
    }
    L.plant(_q3, -lift);
  }

  // tail
  r.tq.slerpQuaternions(ID, P.userData.wq, 0.35 * (1 - Math.min(rear, 1) * 0.7) * live + dn);
  const n = r.tail.n;
  poseTail(r.tail, r.tq, (i, f, b) => {
    const base = i < 6 ? 1 : 0.25;
    b.yaw = (Math.sin(r.wag - i * 0.6) * (0.05 + 0.16 * o.wag + 0.1 * mv) + o.tCurl * 0.22 + sy * 0.25) * base * live;
    b.pitch = i < 5 ? (-0.08 * mv * run + 0.03 * rear + o.tLift * 0.08 + sp * 0.12 + Math.sin(g - i * 0.7) * 0.05 * mv) * live : 0;
    if (dn > 0) { r.flat.set(-0.3 - f * 0.6, -0.25 + f * 0.3, -1 + f * 0.8).normalize(); b.mixTo = r.flat; b.mix = dn * (i < 6 ? 0.8 : 0.15); }
  }, (i) => tailR(i / n) * 0.9 - lift);
}

export default ratCreature(def);
