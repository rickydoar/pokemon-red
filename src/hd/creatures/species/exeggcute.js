// Exeggcute: six squabbling eggs that hop about as one cluster.
import * as THREE from 'three';
import { mon, clip, action, stance, arr, f, v2, v3, eggHead, eggMesh, eggLocal, EGG_GLSL, crack, Spring, rot, clamp, smooth } from '../families/rapidash.js';

const R = [0.155, 0.18, 0.155];
const EGGS = [
  // front left: scowling, crack over the brow
  { c: [-0.15, 0.175, 0.16], yaw: -0.25, pitch: -0.12, roll: 0.1, face: { lid: [0.3, 0.6], low: -0.7, pup: [-0.3, -0.2], mouth: [0.24, -0.7, 0, 0.05], my: -0.42 }, cracks: [[[0.15, 1], [0.05, 0.75], [0.2, 0.6], [0.08, 0.42], [0.14, 0.3]]] },
  // front right: grumbling with an open mouth
  { c: [0.155, 0.175, 0.18], yaw: 0.25, pitch: -0.12, roll: -0.1, face: { lid: [0.3, 0.65], low: -0.7, pup: [-0.35, -0.2], mouth: [0.2, -0.7, 0.35, -0.1], my: -0.4 }, cracks: [[[-0.1, 1], [-0.02, 0.8], [-0.14, 0.66], [-0.04, 0.5], [-0.1, 0.36]], [[-0.14, 0.66], [-0.45, 0.6], [-0.6, 0.45], [-0.8, 0.42]]] },
  // center, raised: the smirking leader
  { c: [-0.03, 0.395, 0.05], yaw: -0.05, pitch: -0.08, roll: 0.04, s: 1.05, face: { lid: [0.3, 0.65], low: -0.7, pup: [-0.3, -0.2], mouth: [0.34, 0.5, 0, 0.2], my: -0.34 }, cracks: [[[2.6, 1], [2.5, 0.6], [2.7, 0.4], [2.55, 0.1]], [[2.7, 0.4], [3.0, 0.3]]] },
  // right: side-eye
  { c: [0.29, 0.175, -0.1], yaw: 0.65, pitch: -0.1, roll: -0.12, face: { lid: [0.25, 0.55], low: -0.7, pup: [0.1, -0.25], mouth: [0.22, -0.7, 0, 0], my: -0.42 }, cracks: [[[0.6, -1], [0.5, -0.7], [0.7, -0.55], [0.62, -0.35]], [[1.9, 1], [1.8, 0.6], [2.0, 0.4], [1.9, 0.1]]] },
  // raised behind on the right: weary
  { c: [0.21, 0.4, -0.13], yaw: 0.45, pitch: -0.12, roll: -0.18, face: { lid: [0.0, -0.15], low: -0.5, pup: [0, -0.25], mouth: [0.2, -0.6, 0.32, 0], my: -0.42 }, cracks: [[[0.85, 1], [0.75, 0.7], [0.88, 0.5], [0.8, 0.2], [0.9, -0.1]], [[-2.2, 0.9], [-2.1, 0.5], [-2.3, 0.3], [-2.2, 0]]] },
  // back left: cracked open
  { c: [-0.24, 0.22, -0.12], yaw: -0.6, pitch: 0.3, roll: 0.5, s: 1.12, broken: true, face: null, cracks: [[[0.2, 0.7], [0.1, 0.2], [0.25, 0.0], [0.15, -0.25]], [[-1.2, 0.7], [-1.3, 0.25], [-1.15, 0.05]], [[2.2, 0.7], [2.3, 0.2], [2.15, 0.0], [2.25, -0.3]]] },
].map((o, i) => eggHead({ ...o, i, bone: 'egg' + i, r: R.map((x) => x * (o.s || 1)) }));

const JAG = [0.2, 0.55, 0.3, 0.65, 0.25, 0.45, 0.7, 0.35, 0.5, 0.2, 0.6, 0.4];
const cut = (a) => { const x = ((a + Math.PI) / (Math.PI * 2)) * JAG.length, n = JAG.length, i = ((Math.floor(x) % n) + n) % n, k = x - Math.floor(x); return JAG[i] + (JAG[(i + 1) % JAG.length] - JAG[i]) * k; };

function build(S) {
  S.bone('hips', 'root', [0, 0.2, 0]);
  S.bone('head', 'hips', arr(EGGS[2].c));
  for (const E of EGGS) S.bone(E.bone, E.i === 2 ? 'head' : 'hips', arr(E.c));
  // the yolk showing in the broken egg; the shells themselves are built at load
  const B = EGGS[5];
  S.with({ bone: B.bone, color: 'yolk' }, () => {
    S.ball(arr(B.world(new THREE.Vector3(0, 0.0, 0))), [0.133, 0.117, 0.133]);
    S.ball(arr(B.world(new THREE.Vector3(0.02, 0.06, 0.01))), [0.08, 0.07, 0.08], { k: 0.03 });
  });
  S.mouth({ at: [0, 0.36, 0.24], none: true, inside: 0x8a2c3c, tongue: 0xf08a90 });
}

function surfaces(X) {
  for (const E of EGGS) {
    eggMesh(X, E, {
      nu: E.broken ? 36 : 32, nv: E.broken ? 14 : 22, cut: E.broken ? cut : null,
      ao: (p, d) => {
        let o = 0.55 + 0.45 * smooth(-1, -0.2, d.y);
        for (const F of EGGS) if (F !== E) o -= 0.35 * (1 - smooth(0.13, 0.24, p.distanceTo(F.c)));
        return Math.max(0.3, o);
      },
    });
  }
}

function code() {
  const one = (E) => {
    let s = `if (abs(vAux.w * 8. - ${f(E.i)}) < .5) {\n vec3 l = ${eggLocal(E)}; vec2 uv = eggUV(l, ${v3([E.rx, E.ry, E.rz])});\n`;
    s += ` col = mix(uPal2[0], uPal[0], smoothstep(-.9, .6, uv.y)); gSpec = .12;\n`;
    if (E.face) {
      const F = E.face;
      s += ` if (abs(uv.x) < 1.3) { vec4 M = eggMood(${f(E.i)}); vec2 lk = eggLook(${f(E.i)});
  float sd = uv.x < 0. ? -1. : 1.; vec2 e = vec2(abs(uv.x) - .4, uv.y - .1);
  float bl = 1. - smoothstep(0., .2, length((e - vec2(.15, -.3)) * vec2(.8, 1.3))); col = mix(col, vec3(1., .25, .3), bl * .4 * uFace.y);
  eggEye(col, e, sd, vec2(.27, .24), ${v2(...F.lid)}, ${f(F.low)}, ${v2(...F.pup)}, .04, M, lk, .024);
  eggMouth(col, uv - vec2(0., ${f(F.my)}), ${F.mouth.map(f).join(', ')}, 0., M, .026, .32); }\n`;
    }
    if (E.cracks.length) s += ` { float cd = ${E.cracks.map((c) => crack(c, 0.02)).reduce((a, b) => `min(${a}, ${b})`)}; col = mix(col, uLine * 1.3, eggFill(cd) * .85); }\n`;
    return s + '}\n';
  };
  return {
    head: EGG_GLSL,
    frag: `if (vAux.z > .4) { col = mix(uPal[2], uPal[3], vP0.x); gSpec = 0.; }
else if (vAux.z > .1) { ${EGGS.map(one).join(' else ')} }`,
  };
}

// ---------- animation ----------
// aux: spread apart (+) / huddle (-). aux2: hop in sequence. beat: rattle. up: front eggs lift.
// jaw: lunge the leader.
function rig(ctx) {
  const { B } = ctx;
  const FALL = [[-0.2, 0.3], [0.22, 0.3], [-0.02, 0.02], [0.42, -0.12], [0.18, -0.32], [-0.36, -0.14]];
  const eggs = EGGS.map((E) => ({ E, b: B[E.bone], out: new THREE.Vector3(E.c.x, 0, E.c.z), fall: FALL[E.i], sx: new Spring(110 + E.i * 15, 9, 0.5), sz: new Spring(110 + E.i * 12, 9, 0.5), sy: new Spring(140 + E.i * 20, 10, 0.3) }));
  let hopT = 0;
  return {
    pose({ o, t, dt, mv, bat, gait, vel, pivot }) {
      const dn = clamp(o.down, 0, 1), live = 1 - dn;
      pivot.position.set(o.x + Math.sin(t * 71) * o.shake * 0.005, Math.max(0, o.y) * 0.6, o.z);
      pivot.rotation.set(0, o.spin + o.twist * 0.4 + clamp(o.hyaw, -1, 1) * 0.25 * live, 0);
      pivot.scale.set(1, 1, 1);
      B.hips.position.copy(B.hips.userData.rest); B.hips.position.x += o.hx; B.hips.position.z += o.hz;
      rot(B.hips, 0, 0, 0); rot(B.head, 0, 0, 0); B.hips.scale.setScalar(1);
      hopT += dt * (5 + o.aux2 * 6);
      for (const g of eggs) {
        const { E, b, out } = g, i = E.i, ph = i * 1.9;
        g.sx.v -= vel.x * dt * 10; g.sz.v -= vel.z * dt * 10; g.sy.v -= vel.y * dt * 3;
        const lx = g.sx.step(0, dt), lz = g.sz.step(0, dt), ly = g.sy.step(0, dt);
        // idle: each egg takes a little hop now and then
        const cyc = (t * 0.45 + i * 0.37) % 1, idleHop = cyc < 0.12 ? Math.sin((cyc / 0.12) * Math.PI) * 0.035 : 0;
        const batHop = Math.max(0, Math.sin(t * 6 + ph)) * 0.02 * bat;
        const walk = Math.max(0, Math.sin(gait + ph * 1.3)) * 0.07 * mv;
        const seq = Math.max(0, Math.sin(hopT + ph)) * 0.1 * o.aux2;
        const front = i < 2 ? 1 : 0;
        let y = (idleHop + batHop + walk) * live + seq + Math.max(0, o.y) * (0.3 + 0.25 * ((i * 7) % 3)) + front * o.upL * 0.08 + Math.max(0, ly) * 0.5;
        const spread = Math.max(-0.1, o.aux * 0.28) + o.puff * 0.1;
        let x = out.x * spread, z = out.z * spread;
        if (i === 2) { z += o.jaw * 0.1; y += Math.max(0, o.jaw) * 0.08; }
        if (front) z += o.upL * 0.06;
        const rat = o.beat * 0.012;
        x += Math.sin(t * 40 + ph) * rat; z += Math.cos(t * 37 + ph) * rat;
        // fainted eggs drop to the floor and roll outward
        const restY = E.c.y, floorY = E.rx * 1.02;
        y = y * live + (floorY - restY) * dn;
        x = x * live + (g.fall[0] - E.c.x) * dn; z = z * live + (g.fall[1] - E.c.z) * dn;
        b.position.x += x; b.position.y += y; b.position.z += z;
        const wob = Math.sin(t * 2.2 + ph) * 0.05 * live + Math.sin(gait + ph) * 0.12 * mv + Math.sin(t * 30 + ph) * 0.08 * o.beat;
        const ol = Math.hypot(g.fall[0], g.fall[1]) || 1, ox = g.fall[0] / ol, oz = g.fall[1] / ol;
        const lean = o.lean * 0.8 + o.hp * 0.4;
        const tip = dn * 1.0 + Math.max(0, o.aux) * 0.3;
        rot(b, lean + lz * 0.8 + oz * tip + Math.sin(t * 1.7 + ph) * 0.03 * live, clamp(o.hyaw, -1, 1) * 0.35 * live + Math.sin(t * 0.8 + ph * 2) * 0.12 * live, wob - lx * 0.8 - ox * tip + o.hr * 0.6 + o.side);
        const sq = clamp(o.sq, -0.2, 0.3) * 0.5;
        b.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      }
    },
  };
}

const wind = { hz: -0.06, lean: -0.25, sq: 0.12, angry: 1, aux: -0.2, jaw: -0.3 };
const strike = { hz: 0.12, y: 0.05, lean: 0.35, sq: -0.08, angry: 1, mouth: 1, aux: 0.25, jaw: 1, up: 0.8 };
const inhale = { hz: -0.04, lean: -0.25, sq: 0.1, angry: 0.8, aux: -0.25, glow: 0.5, y: 0.04 };
const exhale = { hz: 0.06, lean: 0.3, sq: -0.06, angry: 1, mouth: 1.2, aux: 0.5, glow: 0.7, shake: 0.5, beat: 0.5, y: 0.05 };
const atk = action(0.75, 0.55, wind, strike, { ...strike, hz: 0.09, y: 0, mouth: 0.6, jaw: 0.7, up: 0.4 });
const sht = action(1.0, 0.8, inhale, exhale, { ...exhale, hz: 0.04, shake: 0.3, aux: 0.4 }, [0.28, 0.4, 0.78]);
const hit = { z: -0.07, lean: -0.35, hr: 0.2, sq: 0.12, hurt: 1, aux: 0.6, y: 0.05 };
const land = { sq: 0.14, happy: 1, mouth: 0.6, blush: 1, aux: 0.1 };
const cheer = { y: 0.14, sq: -0.1, lean: -0.15, happy: 1, mouth: 1, blush: 1, aux: 0.4, aux2: 0.6 };
const ko = { down: 1, blink: 1, mouth: 0.3 };
const guard = { lean: 0.15, sq: 0.12, aux: -0.3, angry: 1, blink: 0.3 };
const charge = { sq: 0.1, aux: -0.2, angry: 1, glow: 0.5, shake: 0.4, beat: 0.6, y: 0.03 };
const clips = {
  intro: clip(1.3, [[0, { sq: 0.2, blink: 1, aux: -0.3 }], [0.12, { sq: 0.15, aux: -0.3 }], [0.3, { y: 0.16, sq: -0.1, aux: 0.7, wide: 1, mouth: 0.8 }, 'out'], [0.45, { sq: 0.15, aux: 0.1, angry: 0.6 }, 'in'], [0.6, { lean: -0.15, aux: 0.3, mouth: 1, angry: 1, beat: 1, aux2: 0.5 }, 'back'], [0.82, { lean: -0.1, aux: 0.2, mouth: 0.8, angry: 1, beat: 0.6, aux2: 0.4 }], [1, {}]]),
  attack: atk.slow, shoot: sht.slow,
  charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, glow: 1, shake: 1, beat: 1, mouth: 0.5, y: 0.08, aux: 0.3 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, sq: 0.18 }], [0.2, hit, 'out'], [0.55, { lean: 0.1, angry: 0.7, blink: 0.4, aux: 0.1 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, y: 0 }, 'out'], [0.45, { down: 0.3, blink: 0.8, beat: 0.5 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03, down: 0.95 }, 'out'], [1, ko]], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2, twist: 0.4 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: clip(1.2, [[0, {}], [0.2, { aux2: 1, angry: 0.6, mouth: 0.7, hr: 0.2 }, 'back'], [0.5, { aux2: 1, angry: 0.6, mouth: 0.7, hr: -0.2 }], [0.8, { aux2: 0.8, angry: 0.6, mouth: 0.5 }], [1, {}]]),
};
const fidgets = [
  clip(2.4, [[0, {}], [0.2, { hyaw: 0.9 }], [0.45, { hyaw: 0.9 }], [0.65, { hyaw: -0.8 }], [0.85, { hyaw: -0.8 }], [1, {}]]),
  clip(1.6, [[0, {}], [0.2, { aux2: 0.7, happy: 1, mouth: 0.5 }], [0.8, { aux2: 0.7, happy: 1, mouth: 0.5 }], [1, {}]]),
  clip(1.2, [[0, {}], [0.2, { beat: 1, angry: 1, mouth: 0.6, aux: 0.2 }], [0.7, { beat: 1, angry: 1, mouth: 0.6, aux: 0.2 }], [1, {}]]),
];

export default mon({
  id: 'exeggcute', size: 1.25, height: 0.62, radius: 0.5, center: 0.3, res: 0.008, tris: 800, mouthBone: 'egg2',
  base: { c: 0xf6c8cc, c2: 0xe0a0ac },
  colors: { yolk: { c: 0xffd23a, spec: 0.3 }, shellIn: 0x8a5a66, rim: 0xfff0ee },
  shiny: { base: { c: 0xf4d27a, c2: 0xdca84e }, yolk: 0xfff08a, shellIn: 0x8a6430, rim: 0xfff4d0 },
  line: 0x3a1c24, outline: 0x6a3a44, ao: 0xc898b0, glow: 0xff90d0,
  shade: { rim: 0.4, soft: 0.18 },
  build, surfaces, code, rig,
  anim: {
    plan: 'custom', fall: 'none', cadence: 12, energy: 0.5, stride: 0, lift: 0,
    battle: stance({ angry: 0.3, lean: 0.05 }), windup: stance(wind), strike: stance({ ...strike, y: 0 }),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
});
