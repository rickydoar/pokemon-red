// Slowpoke: a dopey pink loafer with a thick cream muzzle and a long, white-tipped tail.
import * as THREE from 'three';
import { make, slowHead, softTail, channels, claw, ramp, makeFx, Lag, Chain, poseTail, keepAbove, burst, step, clamp, add } from '../families/lapras.js';

const HC = [0, 0.37, 0.3];
const H = slowHead(HC, 1.1, { gap: 0.125, ear: { at: [0.225, 0.155, -0.02], n: [0.6, 0.15, 1], r: 0.085 } });

const TAIL = [[0, 0.22, -0.38], [0, 0.27, -0.55], [0.04, 0.41, -0.67], [0.09, 0.6, -0.7], [0.14, 0.77, -0.63], [0.18, 0.87, -0.48], [0.2, 0.88, -0.31], [0.2, 0.83, -0.18]];
const tailR = ramp([[0, 0.17], [0.15, 0.15], [0.35, 0.125], [0.55, 0.098], [0.75, 0.066], [0.92, 0.036], [1, 0.02]]);
let TL;

const FORE = [0.21, 0.2, 0.16], PAW = [0.16, 0.075, 0.5];
const HIND = [0.21, 0.16, -0.3], HPAW = [0.31, 0.07, -0.42];

const def = {
  id: 'slowpoke', size: 1.3, height: 0.9, radius: 0.6, center: 0.42,
  res: 0.006, tris: 10000, floor: 0, blend: 0.06, skinSoft: 0.04, aoReach: 0.14,
  base: { c: 0xffa3bb, c2: 0xf690ad, lo: 0.0, hi: 0.6 },
  colors: { cream: { c: 0xfff0b4, c2: 0xf6dc98, lo: 0.15, hi: 0.45 }, limb: 0xffa3bb },
  shiny: { base: { c: 0xd59cf0, c2: 0xc084e6 }, cream: { c: 0xfff6dc, c2: 0xf0e4c4 } },
  line: 0x6a2a40, ao: 0xd8a0b8, shinyAO: 0xb8a0d8, shinyLine: 0x4a2a6a, glow: 0xe090ff,
  mouthBone: 'skull', mouthAt: H.mouthAt,
  build(S) {
    S.bone('pelvis', 'root', [0, 0.22, -0.18]);
    S.ball([0, 0.23, -0.22], [0.3, 0.25, 0.3]);
    S.ball([0, 0.14, -0.15], [0.31, 0.16, 0.36], { k: 0.1 });
    S.bone('torso', 'pelvis', [0, 0.24, 0.0]);
    S.ball([0, 0.24, 0.04], [0.29, 0.25, 0.28], { k: 0.12 });
    S.bone('skull', 'torso', [0, 0.3, 0.18]);
    S.ball([0, 0.27, 0.2], [0.25, 0.21, 0.2], { k: 0.1 });
    H.sculpt(S);
    H.bones(S);
    H.carve(S);
    S.both(() => {
      S.bone('foreL', 'torso', FORE);
      S.with({ group: 'limb' }, () => {
        S.tube([FORE, [0.27, 0.11, 0.27], [0.23, 0.08, 0.42], PAW], [0.11, 0.11, 0.09, 0.072], { k: 0.06, inner: 0.03 });
      });
      S.bone('hindL', 'pelvis', HIND);
      S.with({ group: 'limb' }, () => {
        S.ball([0.24, 0.14, -0.3], [0.12, 0.14, 0.17], { k: 0.07 });
        S.limb([0.26, 0.09, -0.33], HPAW, 0.09, 0.07, { k: 0.05 });
      });
    });
    S.paint('limb', () => S.ball([0, 0.3, 0], 3), { only: ['limb'] });
    TL = softTail(S, 'pelvis', TAIL, tailR, 8, { k: 0.08 });
    S.eyes({ at: [0, -9, 0], n: [0, 0, 1], depth: 0.01 });
    S.mouth({ at: H.mouthAt, none: true, inside: 0xd0606a, tongue: 0xf79292 });
    def.glsl = glsl(); def.glslFace = H.face();
  },
  edit(v) {
    if (v.bone.startsWith('tl')) {
      const t = TL.along(v.p);
      v.x[0] = t;
      if (t > 0.08) v.skin = TL.skin(t);
    } else if (v.paint[1] > 0.01) {
      const w = H.weight(v.p);
      if (w > 0.01) v.skin = [...v.weights.map(([b, k]) => [b, k * (1 - w)]), ['maw', w]];
    }
  },
  soften: { iters: 8, amount: 0.5 },
  mesh(M) {
    H.mesh(M);
    M.both(() => {
      claw(M, add(PAW, [-0.025, -0.025, 0.05]), [-0.4, -0.3, 1], 0.075, 0.036, 'foreL');
      claw(M, add(HPAW, [0.03, -0.02, -0.05]), [0.5, -0.3, -1], 0.065, 0.032, 'hindL');
    });
  },
};

function glsl() {
  return /* glsl */`
  vec3 skin = rPal(0, p.y), cream = rPal(1, p.y);
  float id = floor(vX.w+.5);
  gSpec = 0.;
  if (id < .5) col = mix(skin, vec3(1.,.97,.97), smoothstep(.72, .88, vX.x));
  else { ${H.glsl()} }`;
}

const K = channels({ psy: 'aux', huh: 'aux2', dizzy: 'fold', rear: 'flap', tuck: 'beat' });
const C = K.clip;
const crouch = { hy: -0.02, lean: 0.1, hp: 0.15, sq: 0.08, mouth: -0.6 };
const wind = { z: -0.06, hz: -0.03, lean: -0.2, hp: -0.15, sq: 0.08, rear: 0.7, angry: 0.7, mouth: 0.6, tLift: 0.5, up: 0.5 };
const strike = { z: 0.2, hz: 0.04, y: 0.06, lean: 0.15, hp: -0.15, sq: -0.08, angry: 0.9, mouth: 1, tCurl: 0.6, tLift: 0.4, up: 0.8, fw: 1 };
const inhale = { hz: -0.03, lean: -0.2, hp: -0.2, sq: 0.05, rear: 0.3, psy: 0.6, glow: 0.3, mouth: -0.5, tLift: 0.4, puff: 1 };
const exhale = { hz: 0.04, lean: 0.15, hp: -0.12, sq: -0.04, psy: 1, glow: 0.5, mouth: 0.8, wide: 1, shake: 0.4, tLift: 0.3 };
const hitP = { z: -0.06, lean: -0.2, hp: -0.25, hr: 0.2, sq: 0.1, hurt: 1, mouth: 0.5, tLift: -0.4, up: 0.4 };
const cheer = { y: 0.12, sq: -0.08, lean: -0.15, hp: -0.2, happy: 1, mouth: 0.7, wag: 1.5, tLift: 0.4, up: 0.8, rear: 0.3 };
const land = { sq: 0.12, happy: 1, mouth: 0.4, wag: 1.5 };
const ko = { down: 1, dizzy: 1, mouth: 0.2 };
const brace = { sq: 0.14, hp: 0.22, lean: 0.1, tuck: 1, blink: 1, mouth: -0.8, tCurl: 1.2, tLift: -0.6, up: 0.5 };
const focus = { sq: 0.06, lean: -0.1, hp: -0.15, rear: 0.25, psy: 1, glow: 0.8, shake: 0.6, mouth: 0.3, tLift: 0.5, wide: 1 };
const atk = K.act(0.8, 0.6, wind, strike, { ...strike, z: 0.16, y: 0, hp: 0.12, sq: 0.08, mouth: -0.8, up: 0.1 });
const sht = K.act(1.0, 0.8, inhale, exhale, { ...exhale, shake: 0.2 }, [0.28, 0.4, 0.78], [0.15, 0.7]);

def.anim = {
  plan: 'serpent', fall: 'custom', squash: 0.8, energy: 0.6, breath: 1.8,
  battle: K.full({ lean: -0.05, hp: -0.05, wag: 0.3, rear: 0.1 }),
  windup: K.full(wind), strike: K.full(strike),
  clips: {
    intro: C(1.4, [[0, { ...crouch, sq: 0.16, blink: 1 }], [0.2, { ...crouch, blink: 0.5 }], [0.4, { rear: 0.6, lean: -0.2, hp: -0.3, mouth: 1, blink: 1, sq: -0.06, tLift: 0.5 }, 'out'], [0.62, { rear: 0.6, lean: -0.2, hp: -0.28, mouth: 1, blink: 1, tLift: 0.5, wag: 1 }], [0.8, { hr: 0.2, wide: 0.6, mouth: 0.2 }], [1, {}]]),
    attack: atk.slow, shoot: sht.slow,
    charge: C(1.1, [[0, {}], [0.25, { ...focus, glow: 0.4, psy: 0.5 }, 'out'], [0.85, focus], [1, {}]]),
    hit: C(0.6, [[0, { ...hitP, sq: 0.14 }], [0.2, hitP, 'out'], [0.6, { hp: 0.1, hr: -0.1, blink: 0.5 }], [1, {}]], { scaled: true }),
    faint: C(1.2, [[0, hitP], [0.25, { ...hitP, hurt: 0, dizzy: 1, hr: -0.2 }, 'out'], [0.45, { dizzy: 1, hr: 0.2, down: 0.2 }], [0.75, ko, 'in'], [0.85, { ...ko, sq: 0.06 }, 'out'], [1, ko]], { hold: true }),
    guard: C(0.9, [[0, {}], [0.2, { ...brace, glow: 0.3 }, 'back'], [0.75, brace], [1, {}]]),
    happy: C(1.5, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]),
    taunt: C(1.6, [[0, {}], [0.25, { hr: 0.3, huh: 1 }], [0.75, { hr: 0.3, huh: 1, mouth: 0.3 }], [1, {}]]),
  },
  fast: { attack: atk.fast, shoot: sht.fast },
  fidgets: [
    C(3.2, [[0, {}], [0.3, { lean: -0.15, hp: -0.3, rear: 0.3, blink: 1, mouth: 1 }], [0.6, { lean: -0.16, hp: -0.3, rear: 0.3, blink: 1, mouth: 1 }], [0.8, { mouth: -0.6, blink: 0.5 }], [1, {}]]),
    C(3.0, [[0, {}], [0.25, { hr: -0.3, huh: 1 }], [0.75, { hr: -0.3, huh: 1 }], [1, {}]]),
    C(3.2, [[0, {}], [0.25, { hyaw: 0.6, wag: 1.2 }], [0.7, { hyaw: 0.6, wag: 1.2, hr: 0.15 }], [1, {}]]),
  ],
};

def.fx = (ctx) => [makeFx('psy', ctx.B.skull, [0, 0.1, 0.12], { R: 0.3, size: 0.1, c0: [1.2, 0.5, 1.4], c1: [0.6, 0.6, 1.6] })];
def.post = (ctx, r, dt) => {
  const o = ctx.o, psy = ctx.fx[0].set(ctx.t, K.get(o, 'psy'), K.get(o, 'huh'), dt);
  ctx.u.uFx.value.set(psy, clamp(K.get(o, 'dizzy'), 0, 1), 0, 0);
  ctx.u.uEye2.value.x *= 0.7;
};

def.setup = (r) => {
  r.tail = new Chain(r, TL.names, TL.tip);
  r.core = ['pelvis', 'torso', 'skull', 'maw', 'foreL', 'foreR'].map((n) => r.B[n]);
  r.lag = new Lag(60, 7); r.wag = 0; r.gait = 0; r.flat = new THREE.Vector3(); r.tq = new THREE.Quaternion();
};
const ID = new THREE.Quaternion(), RUMP = new THREE.Vector3(0, 0.02, -0.3), _a = new THREE.Vector3(), _b = new THREE.Vector3();
def.pose = (r, ctx, o) => {
  const B = r.B, t = ctx.t, dt = ctx.dt, mv = ctx.mv, dn = clamp(o.down, 0, 1), live = 1 - dn;
  const rear = K.get(o, 'rear'), tuck = K.get(o, 'tuck');
  r.gait += dt * 1.6 * (mv > 0.01 ? 1 : 0); r.wag += dt * (1.6 + o.wag * 4 + mv * 3);
  const g = r.gait * Math.PI * 2, gs = Math.sin(g), gc = Math.cos(g);
  const L = r.lag.step(o.hx + o.hr * 0.2 + o.hyaw * 0.1, o.y + o.hy - o.sq * 0.3, o.z + o.hz + o.lean * 0.2, dt);
  const P = B.pelvis;
  P.position.x += o.hx; P.position.y += Math.max(0, o.hy) + Math.abs(gs) * 0.025 * mv; P.position.z += o.hz;
  r.rot(P, (clamp(o.lean, -0.3, 0.1) * 0.15 - rear * 0.2) * live, o.twist * 0.4 + gs * 0.06 * mv, (o.side * 0.5 + gs * 0.04 * mv) * live + dn * 0.08);
  // rear up about the rump
  _a.subVectors(RUMP, P.userData.bind); _b.copy(_a).applyQuaternion(P.quaternion); P.position.addScaledVector(_a.sub(_b), live);
  const tp = (Math.min(o.lean, 0.12) * 0.4 - rear * 0.3) * live;
  r.rot(B.torso, tp, o.twist * 0.5 + clamp(o.hyaw, -1, 1) * 0.15 * live - gs * 0.08 * mv, o.side * 0.4 * live);
  const br = 1 + Math.sin(t * 1.8) * 0.012 * live + o.puff * 0.05;
  B.torso.scale.set(br, 1, 1); B.skull.scale.set(1 / br, 1, 1);
  B.skull.position.z -= tuck * 0.04;
  r.rot(B.skull, (o.hp * 0.7 + rear * 0.3 + L.y * 0.3) * live + dn * 0.22, clamp(o.hyaw, -1, 1) * 0.55 * live + dn * 0.25, o.hr * live - gs * 0.05 * mv + dn * 0.2);
  const open = clamp(0.95 + o.mouth * 0.25 + (o.mouth < 0 ? o.mouth * 0.4 : 0) + Math.sin(t * 1.8) * 0.03, 0.45, 1.22);
  r.rot(B.maw, H.jaw(open), 0, 0);
  for (const [s, sg, ph] of [['L', 1, 0], ['R', -1, 1.7]]) {
    const tw = burst(t, 4 + ph, 0.3, ph) * live;
    r.rot(B['ear' + s], L.z * 0.5, 0, sg * (tw * 0.2 + L.y * 0.4 - dn * 0.3));
    const [st, lf] = step(r.gait + (sg > 0 ? 0 : 0.5), 0.6);
    const up = o['up' + s], fw = o['fw' + s];
    const f = B['fore' + s];
    f.position.z += st * 0.05 * mv + fw * 0.03; f.position.y += lf * 0.035 * mv;
    r.rot(f, Math.min(0.12, -up * 0.35 + rear * 0.3 - Math.max(0, tp) - lf * 0.12 * mv), sg * (up * 0.15 - tuck * 0.2 + dn * 0.25), sg * tuck * 0.15);
    const h = B['hind' + s];
    h.position.z -= st * 0.04 * mv; h.position.y += Math.max(0, -gc * sg) * 0.02 * mv;
    r.rot(h, st * 0.1 * mv, 0, 0);
  }
  keepAbove(r, P, r.core, -0.012 - Math.max(0, o.y));
  r.tq.slerpQuaternions(ID, P.userData.wq, 0.6);
  const n = r.tail.n;
  poseTail(r.tail, r.tq, (i, f, b) => {
    b.yaw = (Math.sin(r.wag - i * 0.6) * (0.025 + 0.07 * o.wag + 0.05 * mv) + o.tCurl * 0.1 + L.x * 0.15) * live;
    b.pitch = (o.tLift * 0.05 + L.z * 0.1 + Math.sin(t * 1.3 - i * 0.5) * 0.012) * live;
    if (dn > 0) { r.flat.set(0.3 + f * 1.2, -0.4, -1 + f * 1.3).normalize(); b.mixTo = r.flat; b.mix = dn * 0.9; }
  }, (i) => tailR(i / n) * 0.95 + 0.005);
};

export default make(def);
