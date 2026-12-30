// Exeggutor: a walking palm with three dopey coconut heads under a crown of long fronds.
import * as THREE from 'three';
import { mon, clip, action, stance, V, arr, f, v2, v3, curve, frames, chainW, eggHead, eggMesh, eggLocal, EGG_GLSL, Spring, Limb, turn, rot, ground, pivotAbout, clamp, smooth, AX, AY, AZ } from '../families/rapidash.js';

const HIP = [0, 0.2, 0], SPINE = [0, 0.3, 0], NECK = [0, 0.4, 0], CROWN = [0, 0.59, -0.01];
const LEG = [[0.09, 0.17, 0], [0.135, 0.12, 0.04], [0.155, 0.07, 0.03]];
const FOOT = [0.165, 0.065, 0.075], FYAW = 0.35;

const HEADS = [
  { c: [-0.115, 0.505, 0.105], yaw: -0.35, pitch: -0.05, roll: 0.12, face: { lid: [0.45, -0.35], low: -0.75, pup: [0.15, -0.15], mouth: [0.5, 0.6, 1.0, 0], teeth: 1, my: -0.2, depth: 0.55, ey: 0.3 } },
  { c: [0.125, 0.53, 0.095], yaw: 0.4, pitch: -0.12, roll: -0.14, face: { lid: [0.15, 0.2], low: -0.65, pup: [-0.15, -0.25], mouth: [0.42, 0.9, 0.35, 0.05], teeth: 0, my: -0.3, depth: 0.42, ey: 0.2 } },
  { c: [0, 0.535, -0.135], yaw: 2.7, pitch: -0.05, roll: 0.1, face: { lid: [0.3, 0.45], low: -0.7, pup: [-0.2, -0.2], mouth: [0.36, -0.5, 0.45, 0], teeth: 0, my: -0.32, depth: 0.42, ey: 0.2 } },
].map((o, i) => eggHead({ ...o, i, bone: 'nut' + i, r: [0.125, 0.138, 0.12], taper: 0.06 }));

// az, length, launch elevation, curl
const FR = [
  [0.6, 0.5, 1.4, 0.45], [-0.8, 0.48, 1.38, 0.5], [2.2, 0.5, 1.4, 0.45], [-2.4, 0.47, 1.36, 0.5],
  [1.35, 0.56, 1.2, 0.75], [-1.5, 0.56, 1.2, 0.75], [2.9, 0.52, 1.2, 0.75], [-0.1, 0.46, 1.32, 0.55],
  [0.95, 0.56, 1.0, 1.0], [1.9, 0.58, 0.98, 1.05], [-1.05, 0.56, 1.0, 1.0], [-2.0, 0.56, 0.98, 1.05], [2.5, 0.54, 1.0, 1.0], [-2.9, 0.52, 1.0, 1.0],
];
const JOINTS = [0, 0.35, 0.68];
const fronds = FR.map(([az, len, el, curl], i) => {
  const out = new THREE.Vector3(Math.sin(az), 0, Math.cos(az));
  const root = V(CROWN).addScaledVector(out, 0.02).setY(CROWN[1] - 0.04);
  const pts = [root.clone()]; let r = 0, y = 0;
  for (let k = 1; k <= 6; k++) { const t = (k - 0.5) / 6, a = el - curl * Math.pow(t, 1.5) * 1.5; r += (Math.cos(a) * len) / 6; y += (Math.sin(a) * len) / 6; pts.push(root.clone().addScaledVector(out, r).setY(root.y + y)); }
  const c = curve(pts);
  const up = out.clone().multiplyScalar(-0.6).setY(0.8).lerp(new THREE.Vector3(Math.sin(az) * 0.3, 0.4, 1), 0.4).normalize();
  const lift = new THREE.Vector3().crossVectors(out, AY).normalize();
  return { i, az, out, c, up, w: 0.05, lift, tw: (i % 2 ? 1 : -1) * 0.3, bones: JOINTS.map((_, j) => `fr${i}_${j}`), low: smooth(0.5, 1.0, curl) };
});

function build(S) {
  S.bone('hips', 'root', HIP);
  S.ball([0, 0.195, 0], [0.165, 0.12, 0.155]);
  S.bone('spine', 'hips', SPINE);
  S.ball([0, 0.3, 0], [0.155, 0.1, 0.146], { k: 0.02 });
  S.bone('neck', 'spine', NECK);
  S.ball([0, 0.395, 0], [0.135, 0.09, 0.128], { k: 0.02 });
  S.limb([0, 0.42, 0], [0, 0.56, -0.01], 0.1, 0.06, { k: 0.04 });
  S.both(() => {
    S.bone('thighL', 'hips', LEG[0]); S.bone('calfL', 'thighL', LEG[1]); S.bone('footL', 'calfL', LEG[2]);
    S.with({ group: 'leg' }, () => {
      S.limb(LEG[0], LEG[1], 0.075, 0.068, { bone: 'thighL', k: 0.025 });
      S.limb(LEG[1], LEG[2], 0.068, 0.066, { bone: 'calfL', k: 0.015 });
      S.ball(FOOT, [0.088, 0.072, 0.108], { bone: 'footL', k: 0.015, rot: [0, FYAW, 0] });
    });
  });
  S.bone('head', 'neck', [0, 0.53, 0]);
  for (const E of HEADS) S.bone(E.bone, 'head', arr(E.c.clone().lerp(V([0, 0.53, 0]), 0.4)));
  S.bone('crown', 'head', CROWN);
  for (const L of fronds) L.bones.forEach((b, j) => S.bone(b, j ? L.bones[j - 1] : 'crown', arr(L.c.getPointAt(JOINTS[j]))));
  S.mouth({ at: [0, 0.5, 0.24], none: true, inside: 0x9a3444, tongue: 0xf49a9a });
}

const profile = (t) => Math.max(0.3 * (1 - t) ** 3, Math.pow(Math.sin(Math.PI * Math.pow(t, 0.65)), 0.7));

function surfaces(X) {
  for (const E of HEADS) eggMesh(X, E, { nu: 28, nv: 20, ao: (p, d) => 0.65 + 0.35 * smooth(-0.6, 0.3, d.z) - 0.12 * smooth(0.5, 1, d.y) });
  // leafy core where the fronds meet
  X.ball([0, 0.59, -0.01], [0.075, 0.07, 0.075], 12, 8, () => ({ w: [['crown', 1]], tag: 1, d: [0.5, 0.05, 1, 0], ao: 0.5 }));
  for (const L of fronds) {
    const nv = 16, nu = 3, F = frames(L.c, nv, L.up, (t) => L.tw * t);
    for (const sd of [1, -1]) {
      const ring = nu * 2;
      X.grid(ring, nv, (u, v, i, j) => {
        const { C, S, N } = F[j], top = i <= nu, s = top ? i / nu : (ring - i) / nu;
        const w = Math.max(L.w * profile(v), 0.001), th = (0.008 * (1 - v * 0.7) + 0.002) * Math.min(1, 0.3 + profile(v) * 1.5);
        const lens = Math.sqrt(Math.max(0, 1 - s * s));
        const y = -0.25 * w * s * s + (top ? th : -th) * lens;
        const p = C.clone().addScaledVector(S, sd * s * w).addScaledVector(N, y);
        const wts = v < 0.1 ? [['crown', 1 - v / 0.1], [L.bones[0], v / 0.1 + 0.001]] : chainW(L.bones, JOINTS, v, 0.14);
        return { p, w: wts, tag: 1, d: [(sd * s + 1) / 2, v, top ? 1 : 0, L.i / 16], ao: 0.5 + 0.5 * smooth(0.05, 0.35, v) };
      }, { flip: sd > 0 });
    }
  }
  // two claws on each foot
  X.both(() => {
    const q = new THREE.Quaternion().setFromAxisAngle(AY, FYAW), C = V(FOOT);
    for (const sx of [-1, 1]) {
      const a = V([sx * 0.04, 0.015, 0.075]).applyQuaternion(q).add(C), d = V([sx * 0.3, 0.35, 1]).normalize().applyQuaternion(q);
      const c = curve([a, a.clone().addScaledVector(d, 0.04).add(V([0, 0.008, 0])), a.clone().addScaledVector(d, 0.08).add(V([0, -0.004, 0]))]);
      X.sweep(c, 10, 6, [0, 1, 0], (an, t) => { const r = 0.028 * Math.pow(1 - t, 0.8) + 0.001; return [Math.cos(an) * r, Math.sin(an) * r]; }, (t) => ({ w: [['footL', 1]], tag: 0.6, d: [t, 1, 1, 1] }));
    }
  });
}

function code() {
  const one = (E) => {
    const F = E.face;
    return `if (abs(vAux.w * 8. - ${f(E.i)}) < .5) {
 vec3 l = ${eggLocal(E)}; vec2 uv = eggUV(l, ${v3([E.rx, E.ry, E.rz])});
 col = mix(uPal2[1], uPal[1], smoothstep(-.9, .6, uv.y)); gSpec = .06;
 if (abs(uv.x) < 1.3) { vec4 M = eggMood(${f(E.i * 1.7)}); vec2 lk = eggLook(${f(E.i + 3)}) * .6;
  float sd = uv.x < 0. ? -1. : 1.; vec2 e = vec2(abs(uv.x) - .42, uv.y - ${f(F.ey)});
  float bl = 1. - smoothstep(0., .2, length((e - vec2(.25, -.3)) * vec2(.8, 1.3))); col = mix(col, vec3(1., .3, .25), bl * .4 * uFace.y);
  eggEye(col, e, sd, vec2(.28, .22), ${v2(...F.lid)}, ${f(F.low)}, ${v2(...F.pup)}, .04, M, lk, .026);
  eggMouth(col, uv - vec2(0., ${f(F.my)}), ${F.mouth.map(f).join(', ')}, ${f(F.teeth)}, M, .028, ${f(F.depth)}); }
}`;
  };
  return {
    head: EGG_GLSL,
    frag: `if (vAux.z > .8) {
  float u = vP0.x * 2. - 1., v = vP0.y, au = abs(u), topS = smoothstep(.3, .7, vP0.z), id = vP0.w * 16.;
  vec3 lc = mix(uPal2[2], uPal[2], smoothstep(.1, .7, v));
  float nz = texture2D(uNoise, vec2(v * .5 + id * .37, u * .08 + id)).r;
  lc = mix(lc, uPal[3], cFill((.68 - v + (nz - .5) * .4 + au * .08) * .2) * .8);
  float sv = abs(fract(v * 12. - au * 1.3) - .5);
  lc *= 1. - .1 * (1. - smoothstep(.03, .1, sv)) * smoothstep(.1, .3, au) * (1. - smoothstep(.7, 1., au));
  lc = mix(lc, uPal2[2] * .8, cFill((au - mix(.09, .02, v)) * .05) * (1. - smoothstep(.8, .95, v)) * .7);
  lc = mix(mix(lc, uPal2[3], .45), lc, topS);
  gIn = .1 * (1. - topS);
  col = lc; gSpec = .04 * topS;
  gGlow = uFace.z * .3 * smoothstep(.2, 1., v) * (.6 + .4 * sin(v * 10. - uFace.w * 9.));
} else if (vAux.z > .5) {
  col = mix(uPal2[4], uPal[4], smoothstep(0., .7, vP0.x)); gSpec = .15;
} else if (vAux.z > .1) {
  ${HEADS.map(one).join(' else ')}
} else {
  // trunk rings
  float a = atan(p.x, p.z + 1e-5);
  float wob = sin(a * 3.) * .004 - .012 * cos(a);
  float ring = min(abs(p.y - .255 - wob), abs(p.y - .35 + wob * .5));
  float onT = 1. - smoothstep(.17, .2, length(p.xz));
  col = mix(col, col * .55, cFill(ring - .0035) * onT);
  col *= 1. - .12 * (1. - smoothstep(.0, .03, ring)) * onT;
  // leg creases and pale soles
  vec3 ld = q - ${v3(LEG[0])}; vec3 la = normalize(${v3(LEG[2])} - ${v3(LEG[0])});
  float along = dot(ld, la), off = length(ld - la * along);
  float cr = abs(along - .1);
  col = mix(col, col * .6, cFill(cr - .003) * (1. - smoothstep(.08, .1, off)) * step(.1, q.x));
  vec3 fd = q - ${v3(FOOT)}; fd.xz = cRot(${f(FYAW)}) * fd.xz;
  float sole = cEll(fd.xz - vec2(0., .01), vec2(.062, .082));
  col = mix(col, uPal[5], cFill(sole) * (1. - smoothstep(.015, .03, p.y)));
}`,
  };
}

// ---------- animation ----------
// aux: fronds spread. aux2: fronds whip forward. flap: fronds lift. fold: gather. wag: rustle. beat: heads bob. jaw: heads thrust.
function rig(ctx) {
  const { B } = ctx;
  const legs = ['L', 'R'].map((s, i) => ({ s, sg: i ? -1 : 1, L: new Limb(B['thigh' + s], B['calf' + s], B['foot' + s], [0.3 * (i ? -1 : 1), 0.3, 1]) }));
  const lf = fronds.map((L) => ({ L, b: L.bones.map((n) => B[n]), sx: new Spring(70 + (L.i % 5) * 10, 7, 0.5), sz: new Spring(70 + (L.i % 4) * 10, 7, 0.5), sy: new Spring(80 + (L.i % 6) * 8, 7, 0.5) }));
  const nuts = HEADS.map((E) => { const out = new THREE.Vector3(Math.sin(E.yaw), 0, Math.cos(E.yaw)); return { E, out, ax: new THREE.Vector3().crossVectors(AY, out), b: B[E.bone], s: new Spring(120 + E.i * 25, 8, 0.5) }; });
  const tgt = new THREE.Vector3(), rest = new THREE.Vector3(), q = new THREE.Quaternion(), PIV = new THREE.Vector3(0, 0.3, 0);
  let wig = 0;
  return {
    pose({ o, t, dt, mv, bat, gait, vel, pivot }) {
      const dn = clamp(o.down, 0, 1), live = 1 - dn, s = Math.sin(gait), co = Math.cos(gait);
      pivot.position.set(o.x + Math.sin(t * 71) * o.shake * 0.005, Math.max(0, o.y) + Math.abs(co) * 0.02 * mv, o.z - dn * 0.25);
      pivot.rotation.set(o.tilt - dn * 1.25, o.spin, o.roll + dn * 0.15);
      const sq = clamp(o.sq, -0.2, 0.25) * 0.5; pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      if (dn > 0) pivotAbout(ctx, PIV);
      const h = B.hips;
      h.position.set(o.hx + s * 0.015 * mv, HIP[1] + o.hy - 0.01 * mv, o.hz);
      const yaw = clamp(o.hyaw, -1, 1) * live;
      rot(h, o.lean * 0.3, o.twist * 0.3 + s * 0.1 * mv, o.side * 0.4 + s * 0.1 * mv);
      rot(B.spine, o.lean * 0.35 + o.hp * 0.2, o.twist * 0.3 + yaw * 0.15, o.side * 0.4 + o.hr * 0.3);
      rot(B.neck, o.lean * 0.3 + o.hp * 0.3, o.twist * 0.3 + yaw * 0.2, o.hr * 0.4);
      rot(B.head, o.hp * 0.3 + dn * 0.3, yaw * 0.2, 0);
      h.scale.setScalar(1 + o.puff * 0.04);

      for (const { E, b, s: sp, out, ax } of nuts) {
        sp.v -= (vel.y + vel.z) * dt * 8; const k = sp.step(0, dt), ph = E.i * 2.1;
        const bob = Math.sin(t * 2.3 + ph) * 0.06 * live + Math.sin(t * 14 + ph) * 0.15 * o.beat + Math.sin(gait * 2 + ph) * 0.08 * mv;
        const look = Math.sin(t * 0.9 + ph * 1.7) * 0.15 * live;
        b.quaternion.identity();
        turn(b, ax, bob + k * 0.5 + o.jaw * 0.12 + dn * 0.2);
        turn(b, AY, look + Math.sin(t * 9 + ph) * 0.15 * o.beat);
        turn(b, out, Math.sin(t * 1.6 + ph) * 0.07 * live);
        b.position.addScaledVector(out, Math.max(0, o.jaw) * 0.02);
      }

      wig += dt * (2 + o.wag * 8 + mv * 4);
      rot(B.crown, o.aux2 * 0.08 + o.fold * 0.1 - mv * 0.08 - o.lean * 0.3 + dn * 0.5, 0, 0);
      for (const F of lf) {
        const { L, b } = F, ph = L.i * 1.9;
        F.sx.v -= vel.x * dt * 7; F.sz.v -= vel.z * dt * 7; F.sy.v -= vel.y * dt * 7;
        const lx = F.sx.step(0, dt), lz = F.sz.step(0, dt), ly = F.sy.step(0, dt);
        const amp = 0.1 * o.wag + 0.05 * mv;
        const bob = Math.sin(t * 2.2 + ph * 1.3) * 0.03 * live + Math.sin(gait * 2 - 1 + ph * 0.3) * 0.06 * mv + Math.sin(wig * 1.3 + ph) * 0.06 * o.wag;
        const spread = Math.max(-o.aux * 0.2 + o.flap * 0.22 + o.fold * 0.35, -0.3 + 0.15 * L.low);
        for (let j = 0; j < 3; j++) {
          const k = [0.8, 0.6, 0.6][j], bn = b[j]; bn.quaternion.identity();
          turn(bn, L.lift, (spread + bob + ly * 0.7) * k - (j ? o.fold * 0.1 : 0));
          turn(bn, AY, (Math.sin(wig + ph - j * 0.9) * amp + Math.sin(t * 1.6 + ph - j) * 0.035 * live) * k);
          turn(bn, AX, (lz * 0.6 + o.aux2 * 0.07) * k);
          turn(bn, AZ, -lx * 0.8 * k);
        }
      }

      for (const { s: n, sg, L } of legs) {
        const ph = s * sg, up = Math.max(0, co * sg);
        tgt.copy(L.rest);
        tgt.x += sg * o.fx; tgt.z += o['fz' + n] + o.hz * 0.5 + ph * 0.07 * mv; tgt.y += Math.max(0, o['fy' + n]) + up * 0.05 * mv;
        if (dn > 0) tgt.lerp(rest.set(sg * 0.2, 0.1, 0.12), dn);
        q.setFromAxisAngle(AX, -up * 0.3 * mv - Math.max(0, o['fy' + n]) * 5 - dn * 0.8);
        L.solve(tgt, q);
      }
    },
    post({ o }) { if (o.down > 0.01) ground(ctx, smooth(0.3, 1, o.down), 0.03); },
  };
}

const wind = { hz: -0.05, hy: -0.02, lean: -0.3, sq: 0.1, angry: 1, aux: -0.4, aux2: -1, flap: 0.2 };
const strike = { hz: 0.1, y: 0.03, lean: 0.35, sq: -0.08, angry: 1, mouth: 1, aux: 0.2, aux2: 1, jaw: 1, fzL: 0.08, fzR: -0.04 };
const inhale = { hz: -0.04, hy: -0.02, lean: -0.3, sq: 0.08, puff: 1, angry: 0.8, aux: -0.8, aux2: -0.6, glow: 0.5 };
const exhale = { hz: 0.06, hy: -0.02, lean: 0.25, sq: -0.05, angry: 1, mouth: 1.2, aux: 0.8, aux2: 0.5, flap: 0.3, glow: 0.7, shake: 0.5, wag: 1, beat: 0.6, jaw: 0.6 };
const atk = action(0.8, 0.55, wind, strike, { ...strike, hz: 0.08, y: 0, mouth: 0.6, aux2: 0.6, jaw: 0.5 });
const sht = action(1.0, 0.8, inhale, exhale, { ...exhale, hz: 0.04, shake: 0.3 }, [0.28, 0.4, 0.78]);
const hit = { z: -0.07, hz: -0.03, lean: -0.4, hr: 0.25, sq: 0.1, hurt: 1, mouth: 0.8, aux: 0.6, aux2: 0.5, flap: 0.3, fyL: 0.05, fzL: 0.06, wag: 1 };
const land = { hy: -0.03, sq: 0.12, happy: 1, mouth: 0.6, blush: 1, aux: 0.6, flap: -0.3, wag: 1 };
const cheer = { y: 0.12, sq: -0.08, lean: -0.15, happy: 1, mouth: 1, blush: 1, aux: 1, flap: 0.6, wag: 1.5, fy: 0.04, beat: 1 };
const ko = { down: 1, blink: 1, mouth: 0.3, aux: -0.6, flap: 0.3 };
const crouch = { hy: -0.03, sq: 0.12, lean: 0.15, aux: -1, fold: 0.8 };
const guard = { hy: -0.03, sq: 0.1, lean: 0.2, fold: 0.8, aux: -0.8, aux2: 0.8, blink: 0.5, angry: 0.8 };
const charge = { hy: -0.03, sq: 0.08, lean: 0.1, angry: 1, glow: 0.5, shake: 0.4, aux: -0.8, flap: 0.5, beat: 0.5 };
const taunt = (s) => ({ side: 0.3 * s, hx: -0.02 * s, hr: 0.2 * s, lean: -0.1, mouth: 0.7, wag: 1.5, aux: 0.5, beat: 1, [s > 0 ? 'fyL' : 'fyR']: 0.05 });
const clips = {
  intro: clip(1.3, [[0, { ...crouch, sq: 0.18, blink: 1, fold: 1.2 }], [0.14, crouch], [0.3, { y: 0.12, sq: -0.1, aux: 1.2, flap: 0.5, mouth: 1, wide: 1, fy: 0.04 }, 'out'], [0.44, { ...land, happy: 0, blush: 0, mouth: 0.4 }, 'in'], [0.58, { lean: -0.2, aux: 1, mouth: 1, angry: 0.6, wag: 1.5, shake: 0.4, beat: 1 }, 'back'], [0.82, { lean: -0.15, aux: 0.8, mouth: 0.8, angry: 0.6, wag: 1.2, beat: 0.8 }], [1, {}]]),
  attack: atk.slow, shoot: sht.slow,
  charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, glow: 1, shake: 1, mouth: 0.5, wag: 1, beat: 1, aux: -0.4 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, sq: 0.15 }], [0.2, hit, 'out'], [0.55, { hz: -0.01, lean: 0.12, angry: 0.6, blink: 0.4, aux2: -0.3 }], [1, {}]], { scaled: true }),
  faint: clip(1.2, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, side: 0.3, fyL: 0 }, 'out'], [0.45, { down: 0.2, blink: 0.8, side: -0.3, flap: -0.5, mouth: 0.3 }], [0.78, ko, 'in'], [0.88, { ...ko, y: 0.03, sq: 0.08 }, 'out'], [1, ko]], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.3, twist: 0.3 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: clip(1.2, [[0, {}], [0.18, taunt(1), 'back'], [0.38, taunt(-1)], [0.58, taunt(1)], [0.78, taunt(-1)], [1, {}]]),
};
const fidgets = [
  clip(2.4, [[0, {}], [0.2, { hyaw: 0.9, hr: 0.2 }], [0.45, { hyaw: 0.9, hr: 0.2 }], [0.65, { hyaw: -0.8, hr: -0.2 }], [0.85, { hyaw: -0.8 }], [1, {}]]),
  clip(1.4, [[0, {}], [0.15, { side: 0.25, blink: 1, wag: 2, aux: 0.6 }], [0.3, { side: -0.25, blink: 1, wag: 2, aux: 0.6 }], [0.45, { side: 0.22, blink: 1, wag: 2, aux: 0.6 }], [0.6, { side: -0.18, blink: 1, wag: 1.5 }], [0.8, { happy: 1, mouth: 0.5 }], [1, {}]]),
  clip(2.0, [[0, {}], [0.2, taunt(1)], [0.4, taunt(-1)], [0.6, taunt(1)], [0.8, taunt(-1)], [1, {}]]),
];

export default mon({
  id: 'exeggutor', size: 2.2, height: 1.05, radius: 0.45, center: 0.5, res: 0.005, tris: 7000, floor: 0, skinSoft: 0.025, aoReach: 0.1, mouthBone: 'head',
  base: { c: 0xb08a68, c2: 0x8e6a50, lo: 0.05, hi: 0.45 },
  colors: {
    nut: { c: 0xf2e6a0, c2: 0xd8c47a },
    leaf: { c: 0x4fae4a, c2: 0x2a7a3a },
    tip: { c: 0x9ccc5a, c2: 0x8cc070 },
    claw: { c: 0xfffcf0, c2: 0xd8d0c0 },
    sole: 0xe8d8a0,
  },
  shiny: { base: { c: 0xc8b45a, c2: 0xa08c40 }, nut: { c: 0xf6ecc0, c2: 0xdccf98 }, leaf: { c: 0xb0604a, c2: 0x7a3a30 }, tip: { c: 0xd89a78, c2: 0xc89080 }, sole: 0xf0e4b0 },
  line: 0x3a2a1c, outline: 0x2e2a1c, ao: 0xc0a8a0, glow: 0xc0ff80, shinyGlow: 0xffb090,
  shade: { trans: 0.25, rim: 0.4 },
  build, surfaces, code, rig,
  anim: {
    plan: 'custom', fall: 'none', cadence: 10, energy: 0.8, stride: 0, lift: 0,
    battle: stance({ hy: -0.01, lean: 0.06, angry: 0.3, aux: 0.2, fzL: 0.03, fzR: -0.03 }),
    windup: stance(wind), strike: stance({ ...strike, y: 0 }),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
});
