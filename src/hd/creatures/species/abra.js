// Abra: a dozing fox-like psychic that floats in a loose seated pose.
import * as THREE from 'three';
import { mon, clip, action, stance, V, arr, v2, v3, curve, keys, chainW, faceFrame, Spring, Limb, rootXf, turn, rot, ground, pivotAbout, clamp, smooth } from '../families/oddish.js';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dir = (a, b) => arr(V(b).sub(V(a)).normalize());

const HOVER = 0.26;
const HC = [0, 0.68, 0.02];
const BRIDGE = [0, 0.69, 0.09], SNOUT = [0, 0.56, 0.228];
const SDIR = dir(BRIDGE, SNOUT);
const EAR0 = [0.095, 0.765, -0.01], EAR1 = [0.21, 0.905, -0.035], EARN = [0.35, 0.15, 1];
const SHO = [0.125, 0.455, 0.0], ELB = [0.19, 0.355, 0.03], WRI = [0.15, 0.325, 0.15];
// One leg stretched out to the side, the other bent in front.
const LEGS = {
  R: { hip: [-0.09, 0.2, 0.03], knee: [-0.23, 0.215, 0.15], ank: [-0.27, 0.16, 0.3], fwd: [-0.6, 0.15, 0.8], up: [0.2, 1, 0.0], flip: 1 },
  L: { hip: [0.09, 0.2, 0.03], knee: [0.27, 0.2, 0.1], ank: [0.2, 0.15, 0.27], fwd: [-0.15, 0.35, 1], up: [-0.1, 1, -0.3], flip: 1 },
};
const TAIL = [[0, 0.21, -0.02], [0.02, 0.15, -0.2], [0.1, 0.16, -0.35], [0.21, 0.25, -0.45], [0.29, 0.4, -0.48], [0.32, 0.56, -0.46]];
const tailC = curve(TAIL), TJ = [0, 0.2, 0.4, 0.6, 0.8], TB = TJ.map((_, i) => 'tl' + i);

let eyeF;
function build(S) {
  // ---- torso ----
  S.bone('hips', 'root', [0, 0.22, 0]);
  S.bone('spine', 'hips', [0, 0.3, 0]);
  S.bone('chest', 'spine', [0, 0.4, 0]);
  S.bone('neck', 'chest', [0, 0.49, 0.0]);
  S.bone('head', 'neck', [0, 0.55, 0.01]);
  S.on('hips');
  S.ball([0, 0.215, 0.0], [0.115, 0.1, 0.105]);
  S.ball([0, 0.285, 0.04], [0.122, 0.12, 0.112], { bone: 'spine', k: 0.05 });
  S.ball([0, 0.4, 0.0], [0.105, 0.09, 0.09], { bone: 'chest', k: 0.05 });
  S.ball([0, 0.465, 0.0], [0.108, 0.07, 0.095], { bone: 'chest', color: 'dark', k: 0.02 });
  S.paint('dark', () => S.plane([0, 0.41, 0], [0, -1, 0]), { only: ['body'] });
  S.limb([0, 0.47, 0], [0, 0.6, 0.01], 0.065, 0.06, { bone: 'neck', bone2: 'head', color: 'dark', k: 0.03 });
  S.both(() => S.ball([0.088, 0.2, 0.035], 0.06, { color: 'dark', k: 0.008, bone: 'hips' }));
  TB.forEach((b, i) => S.bone(b, i ? TB[i - 1] : 'hips', arr(tailC.getPointAt(TJ[i]))));

  // ---- head ----
  S.shell({ res: 0.0045, tris: 6000, group: 'head' }, () => {
    S.on('head');
    S.ball(HC, [0.168, 0.155, 0.155]);
    S.ball([0, 0.7, 0.06], [0.135, 0.12, 0.115], { k: 0.05 });
    S.both(() => {
      S.ball([0.09, 0.645, 0.03], [0.098, 0.085, 0.11], { k: 0.06 });
      S.limb([0.152, 0.632, 0.04], [0.03, 0.572, 0.19], 0.042, 0.03, { k: 0.05 });
    });
    S.limb(BRIDGE, SNOUT, 0.1, 0.034, { k: 0.05 });
    S.limb([0, 0.61, 0.05], add(SNOUT, [0, 0.0, -0.015]), 0.075, 0.03, { k: 0.04 });
    S.both(() => {
      S.bone('earL', 'head', EAR0);
      S.limb(EAR0, EAR1, 0.085, 0.013, { flat: 0.55, up: EARN, k: 0.02, group: 'ear' });
      S.carve(() => S.limb(add(mix(EAR0, EAR1, 0.35), EARN, 0.04), add(mix(EAR0, EAR1, 0.75), EARN, 0.022), 0.04, 0.008, { flat: 0.5, up: EARN }), 0.01);
    });
  });

  // ---- armor ----
  S.shell({ res: 0.005, tris: 1400, color: 'armor', group: 'armor' }, () => {
    S.on('chest');
    S.ball([0, 0.4, 0.01], [0.126, 0.12, 0.112]);
    S.ball([0, 0.35, 0.03], [0.13, 0.08, 0.118], { k: 0.03 });
    S.trim(() => S.plane([0, 0.35, 0.02], [0, -1, 0.15]), 0.012);
    S.carve(() => S.plane([0, 0.455, 0.0], [0, -1, -0.25]), 0.012);
  });
  S.both(() => {
    S.bone('padL', 'chest', [0.12, 0.47, 0]);
    S.shell({ res: 0.005, tris: 1100, color: 'armor', group: 'armor' }, () => {
      S.ball([0.155, 0.455, 0.0], [0.11, 0.088, 0.112], { rot: [0, 0, -0.5] });
      S.trim(() => S.plane([0.155, 0.44, 0], [-0.55, -1, 0]), 0.018);
      S.carve(() => S.ball([0.17, 0.405, 0.0], [0.082, 0.06, 0.087], { rot: [0, 0, -0.5] }), 0.01);
    });
  });

  // ---- arms ----
  S.both(() => {
    S.bone('uarmL', 'chest', SHO); S.bone('farmL', 'uarmL', ELB); S.bone('palmL', 'farmL', WRI);
    S.shell({ res: 0.004, tris: 1600, group: 'limb' }, () => {
      S.limb(SHO, ELB, 0.028, 0.026, { bone: 'uarmL' });
      const d = dir(ELB, WRI);
      S.limb(add(ELB, d, 0.01), WRI, 0.04, 0.03, { bone: 'farmL', k: 0.008 });
      const pc = add(WRI, d, 0.035);
      S.ball(pc, [0.04, 0.026, 0.042], { bone: 'palmL', k: 0.012, dir: d });
      const sd = arr(new THREE.Vector3().crossVectors(V([0, 1, 0]), V(d)).normalize());
      for (const i of [-1, 0, 1]) {
        const a = add(add(pc, d, 0.02), sd, i * 0.024);
        const b = add(add(add(a, d, 0.035), sd, i * 0.013), [0, -0.005, 0]);
        const c = add(add(add(b, d, 0.02), sd, i * 0.005), [0, -0.03, 0]);
        S.tube([a, b, c], [0.017, 0.015, 0.008], { bone: 'palmL', k: 0.006 });
      }
    });
  });

  // ---- legs ----
  for (const [n, G] of Object.entries(LEGS)) {
    const { hip, knee, ank } = G, th = 'thigh' + n, ca = 'calf' + n, so = 'sole' + n;
    S.bone(th, 'hips', hip); S.bone(ca, th, knee); S.bone(so, ca, ank);
    S.shell({ res: 0.0045, tris: 2600, group: 'limb' }, () => {
      const cd = dir(knee, ank);
      S.limb(hip, knee, 0.042, 0.04, { bone: th });
      S.limb(mix(hip, knee, 0.3), mix(hip, knee, 0.7), 0.05, 0.056, { bone: th, k: 0.015 });
      // bulbous knee cuff
      S.ball(add(knee, cd, 0.035), [0.072, 0.072, 0.068], { bone: ca, k: 0.008, dir: cd });
      S.limb(add(knee, cd, 0.05), ank, 0.058, 0.032, { bone: ca, k: 0.02 });
      // broad three-toed foot
      const fwd = V(G.fwd).normalize();
      const up = V(G.up); up.addScaledVector(fwd, -up.dot(fwd)).normalize();
      const nrm = new THREE.Vector3().crossVectors(up, fwd).normalize().multiplyScalar(G.flip);
      const P = (u, w, k = 0) => arr(V(ank).addScaledVector(up, u).addScaledVector(fwd, w).addScaledVector(nrm, k));
      const o = { bone: so, flat: 0.72, up: arr(nrm) };
      S.limb(P(0, -0.005), P(0, 0.05), 0.032, 0.042, { bone: so, k: 0.015 });
      S.limb(P(-0.05, 0.06), P(0.07, 0.07), 0.038, 0.048, { ...o, k: 0.02 });
      S.tube([P(0.06, 0.07), P(0.13, 0.085), P(0.18, 0.11), P(0.205, 0.14)], [0.044, 0.036, 0.027, 0.012], { ...o, k: 0.02 });
      S.tube([P(0.03, 0.075), P(0.09, 0.12, 0.035), P(0.125, 0.16, 0.055), P(0.135, 0.195, 0.065)], [0.042, 0.035, 0.026, 0.012], { ...o, k: 0.02 });
      S.tube([P(-0.04, 0.06), P(-0.1, 0.065), P(-0.14, 0.085), P(-0.16, 0.11)], [0.037, 0.03, 0.023, 0.011], { ...o, k: 0.02 });
    });
  }

  const at = S.surf([0, 0.68, 0.02], [0.55, 0.02, 1]);
  eyeF = { at, ...faceFrame(V(S.normal(at)).lerp(V([0.3, 0.3, 1]).normalize(), 0.3)) };
  S.mouth({ at: SNOUT, none: true });
}

function surfaces(X) {
  const R = [0.085, 0.108, 0.112, 0.104, 0.088, 0.068, 0.045, 0.022, 0.0];
  X.sweep(tailC, 20, 44, [0, 1, 0], (a, t) => { const r = Math.max(0, keys(R, t)) * (t >= 1 ? 0 : 1); return [Math.cos(a) * r, Math.sin(a) * r]; },
    (t) => ({ w: t < 0.1 ? [['hips', 1 - t * 10], [TB[0], t * 10 + 1e-3]] : chainW(TB, TJ, t, 0.1), d: [t], ao: 0.6 + 0.4 * smooth(0.05, 0.25, t) }));
}

// ---------- shading ----------
function earCode() {
  const a = V(EAR0), b = V(EAR1), d = b.clone().sub(a), L = d.length(); d.normalize();
  const n = V(EARN); n.addScaledVector(d, -n.dot(d)).normalize();
  const s = new THREE.Vector3().crossVectors(d, n).normalize();
  return `if (p.y > .74) { vec3 ed = q-${v3(a)}; float al = dot(ed, ${v3(d)}), ac = dot(ed, ${v3(s)}), fr = dot(ed, ${v3(n)});
    float tri = cTri(vec2(ac, al), vec2(-.036,.065), vec2(.036,.065), ${v2(0, L - 0.035)}) - .006;
    col = mix(col, uPal[3], cFill(tri)*smoothstep(-.005,.008,fr)); }`;
}
function faceCode() {
  const E = eyeF, sd = V(SDIR), su = new THREE.Vector3(0, sd.z, -sd.y);
  return /* glsl */`
  { // muzzle
    vec3 m = p-${v3(SNOUT)}; float along = dot(m, ${v3(sd)});
    float mz = cFill(-along-.036 + abs(p.x)*.2);
    col = mix(col, uPal[3], mz);
    vec2 nz = vec2(q.x-.019, dot(m, ${v3(su)})-.016);
    col = mix(col, uLine*.8, cFill(cEll(nz, vec2(.0042,.0065)))*step(-.005, along));
  }
  { // eyes
    vec3 ed = q - ${v3(E.at)}; vec2 e = vec2(dot(ed, ${v3(E.R)}), dot(ed, ${v3(E.U)}));
    if (abs(dot(ed, ${v3(E.N)})) < .09 && length(e) < .14) {
      float ang=uEye.y, hap=uEye.z, hurt=uEye.w, glow=uFace.z;
      float bl = 1.-smoothstep(.0,.045,length((e-vec2(.035,-.045))*vec2(.8,1.3)));
      col = mix(col, vec3(1.,.3,.2), bl*.4*uFace.y);
      vec2 cc = mix(vec2(.06,-.075), vec2(.1,-.16), ang*.6); float R = length(cc);
      vec2 r = e-cc; float a = atan(r.y, r.x), am = atan(-cc.y, -cc.x), span = .062/R;
      float t = clamp((a-am+span)/(2.*span),0.,1.), prof = pow(max(sin(t*3.14159),0.),.6);
      float ends = (abs(a-am)-span)*R;
      float line = cFill(max(abs(length(r)-R)-(.0062*prof+.0008), ends));
      float calm = 1.-smoothstep(.35,.6,max(hap,hurt));
      float g = smoothstep(.35,1.,glow);
      float slit = cFill(max(abs(length(r)-R)-.012*prof*g, ends+.008))*calm*step(.01,g);
      col = mix(col, uGlowC, (1.-smoothstep(0.,.03,abs(length(r)-R)))*(1.-smoothstep(-.01,.02,ends))*g*.35*calm);
      col = mix(col, uLine, line*calm);
      col = mix(col, mix(uGlowC, vec3(1.), .4), slit); gGlow = max(gGlow, slit*1.2);
      vec2 hp = e-vec2(0.,-.03);
      float happy = cFill(max(abs(length(hp*vec2(1.,1.1))-.042)-.006, -hp.y+.012))*smoothstep(.35,.6,hap);
      float hd = min(cSeg(e, vec2(.032,.03), vec2(-.028,0.)), cSeg(e, vec2(.032,-.03), vec2(-.028,0.)))-.0062;
      col = mix(col, uLine, max(happy, cFill(hd)*smoothstep(.35,.6,hurt)));
    }
  }`;
}
const glsl = () => `{
  vec3 skin = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y));
  if (vAux.z > .5) {
    float t = vP0.x;
    col = mix(skin, uPal[1], cFill((abs(t-.7)-.04)*.6)); gSpec = 0.;
  } else {
    float arm = cLayer(vP0.x);
    ${earCode()}
    col = mix(col, mix(uPal2[1], uPal[1], smoothstep(.33,.52,p.y)), arm); gSpec = .015*arm;
  }
}`;

// ---------- animation ----------
// up/fw/bend: arms. fy/fz/fx: legs. aux: meditative focus, hands held out to the sides.
// ear: ear perk. tLift/tCurl/wag: tail.
const wind = { hz: -0.06, lean: -0.2, up: 0.3, fw: 0.6, bend: 1, aux: 0.6, angry: 1, glow: 0.3, ear: 0.5, tLift: 0.4 };
const strike = { hz: 0.1, lean: 0.25, up: 0.5, fw: 1.4, bend: 0, angry: 1, glow: 1, ear: 0.6, tLift: -0.2, fz: -0.05 };
const inhale = { y: 0.04, lean: -0.15, hp: 0.15, aux: 1, glow: 0.5, ear: 0.4, tLift: 0.5 };
const exhale = { y: 0.06, hz: 0.05, lean: 0.15, hp: -0.15, up: 0.6, fw: 1.3, glow: 1, shake: 0.4, ear: 0.8, tLift: 0.6, fx: 0.05 };
const atk = action(0.75, 0.55, wind, strike, { ...strike, hz: 0.07, glow: 0.6 });
const sht = action(1.0, 0.8, inhale, exhale, { ...exhale, shake: 0.2, glow: 0.8 }, [0.28, 0.4, 0.78]);
const hit = { z: -0.08, lean: -0.35, hp: -0.3, hr: 0.2, sq: 0.08, up: 0.8, fw: 0.4, hurt: 1, ear: -1, fy: 0.06, fz: 0.05, tLift: -0.3 };
const land = { y: -0.04, sq: 0.08, up: 0.4, happy: 1, blush: 1, wag: 1.5, ear: 0.3 };
const cheer = { y: 0.12, sq: -0.06, lean: -0.15, hp: -0.2, up: 1.3, fw: 0.2, happy: 1, blush: 1, wag: 1.5, tLift: 0.5, fy: 0.05, fx: 0.05, ear: 0.8 };
const ko = { down: 1, hp: 0.45, hr: 0.3, lean: 0.35, side: 0.25, up: 0.1, ear: -1, tLift: -1, fx: 0.04 };
const guard = { lean: 0.15, hp: 0.2, up: 0.2, fw: 0.5, bend: 1.3, glow: 0.4, ear: -0.6, fy: 0.05, fx: -0.04, tCurl: 0.8 };
const charge = { y: 0.05, hp: 0.2, aux: 1, glow: 0.5, shake: 0.3, ear: 0.6, tLift: 0.5 };
const focus = { y: 0.08, lean: -0.1, hp: -0.15, up: 0.9, fw: 0.5, glow: 1, ear: 0.8, tLift: 0.6, fx: 0.04 };

const clips = {
  intro: clip(1.3, [[0, { y: 0.1, sq: 0.15, aux: 1, glow: 1, spin: -1.5 }], [0.25, { y: 0.08, aux: 0.6, glow: 0.8 }, 'out'], [0.45, { ...focus, shake: 0.3 }, 'back'], [0.78, focus], [1, {}]]),
  attack: atk.slow, shoot: sht.slow,
  charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, y: 0.08, glow: 1, shake: 0.8 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, sq: 0.12 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.6 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, roll: 0.1 }, 'out'], [0.45, { down: 0.3, hp: 0.4, hr: -0.2, ear: -0.6 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03, sq: 0.06 }, 'out'], [1, ko]], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.7 }, 'back'], [0.75, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.25, spin: 0.4 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: clip(1.2, [[0, {}], [0.2, { lean: -0.2, hp: -0.2, hr: 0.25, upR: 0.8, fwR: 0.9, bend: 0.6, glow: 0.5, wag: 1, ear: 0.5 }, 'back'], [0.4, { lean: -0.2, hp: -0.2, hr: 0.25, upR: 0.8, fwR: 0.7, bend: 1.2, glow: 0.6, wag: 1 }], [0.6, { lean: -0.2, hp: -0.2, hr: 0.2, upR: 0.8, fwR: 0.9, bend: 0.6, glow: 0.5, wag: 1 }], [0.8, { lean: -0.15, hp: -0.1, hr: 0.15, upR: 0.7, fwR: 0.7, bend: 1.1, wag: 1 }], [1, {}]]),
};
const fidgets = [
  // nod off, then jerk awake
  clip(3.0, [[0, {}], [0.5, { hp: 0.45, lean: 0.15, y: -0.05, ear: -0.8, up: -0.1 }], [0.7, { hp: 0.55, lean: 0.2, y: -0.07, ear: -1, up: -0.1 }], [0.76, { hp: -0.2, y: 0.04, ear: 1, up: 0.4, glow: 0.5 }, 'snap'], [1, {}]]),
  // drowsy stretch
  clip(2.4, [[0, {}], [0.35, { lean: -0.2, hp: -0.3, up: 1.4, sq: -0.05, tLift: 0.5, fz: 0.06, ear: -0.3 }], [0.65, { lean: -0.22, hp: -0.3, up: 1.5, sq: -0.05, tLift: 0.5, fz: 0.06, shake: 0.2 }], [1, {}]]),
  // slow meditative turn
  clip(3.2, [[0, {}], [0.3, { aux: 1, glow: 0.5, y: 0.05, spin: 0.6 }], [0.7, { aux: 1, glow: 0.6, y: 0.06, spin: -0.6 }], [1, {}]]),
  // ear twitch and head tilt
  clip(1.6, [[0, {}], [0.25, { hr: 0.3, hyaw: 0.4, ear: 1 }], [0.4, { hr: 0.3, hyaw: 0.4, ear: -0.3 }], [0.55, { hr: 0.3, hyaw: 0.4, ear: 1 }], [1, {}]]),
];

const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
const PIV = new THREE.Vector3(0, 0.4, 0);

function rig(ctx) {
  const { B } = ctx;
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1, G = LEGS[s];
    const out = V([G.knee[0] - G.hip[0], 0, G.knee[2] - G.hip[2]]).normalize();
    return {
      s, sg, ua: B['uarm' + s], fa: B['farm' + s], pa: B['palm' + s], pad: B['pad' + s], th: B['thigh' + s], ca: B['calf' + s], so: B['sole' + s], ear: B['ear' + s],
      arm: new Limb(B['uarm' + s], B['farm' + s], B['palm' + s], [sg * 0.8, -0.5, -0.3]),
      lift: new THREE.Vector3().crossVectors(out, AY).normalize(),
      handDir: V(dir(ELB, WRI)).setX(dir(ELB, WRI)[0] * sg),
    };
  });
  const tail = TB.map((n) => B[n]);
  const lag = new Spring(80, 8), lagX = new Spring(80, 8);
  const tgt = new THREE.Vector3(), hd = new THREE.Vector3(), cp = new THREE.Vector3(), cq = new THREE.Quaternion(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  // place a chest-relative bind point into root space
  const onChest = (v, x, y, z) => v.set(x, y, z).sub(B.chest.userData.bind).applyQuaternion(cq).add(cp);
  let wag = 0;
  return {
    pose({ o, t, dt, mv, bat, vel, pivot }) {
      const dn = clamp(o.down, 0, 1), live = 1 - dn;
      const bob = Math.sin(t * 2) * 0.035 * live;
      pivot.position.set(o.x + Math.sin(t * 71) * o.shake * 0.005, HOVER * (1 - dn) + o.y + bob, o.z);
      pivot.rotation.set(o.tilt + 0.14 * mv - 0.08 * live + dn * 0.05, o.spin, o.roll + Math.sin(t * 1.3) * 0.03 * live + dn * 0.22);
      const sq = clamp(o.sq, -0.25, 0.3) * 0.6;
      pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      pivotAbout(ctx, PIV);
      lag.v -= (vel.y + vel.z) * dt * 8; lagX.v -= vel.x * dt * 8;
      const lg = lag.step(0, dt), lx = lagX.step(0, dt);

      const h = B.hips, r = h.userData.rest;
      h.position.set(r.x + o.hx, r.y + o.hy, r.z + o.hz);
      const br = Math.sin(t * 1.6) * live;
      rot(h, o.lean * 0.3, o.twist * 0.3, o.side * 0.3);
      rot(B.spine, o.lean * 0.4 + br * 0.02, o.twist * 0.35, o.side * 0.35);
      rot(B.chest, o.lean * 0.4, o.twist * 0.35, o.side * 0.35);
      const nod = (0.1 + Math.sin(t * 0.8) * 0.05) * (1 - bat * 0.7) * live;
      rot(B.neck, clamp(o.hp * 0.25, -0.08, 0.12), o.hyaw * 0.3, 0);
      rot(B.head, clamp(o.hp * 0.55, -0.22, 0.32) + nod - 0.15 * mv + lg * 0.3, clamp(o.hyaw * 0.6, -0.7, 0.7), o.hr * 0.8);
      rootXf(B.chest, cp, cq);

      for (const S of sides) {
        const { sg } = S, ph = sg > 0 ? 0 : 2.1;
        const idle = Math.sin(t * 2 - 0.8 + ph * 0.3) * live;
        const foc = clamp(o.aux, 0, 1), up = o['up' + S.s], fw = o['fw' + S.s], bend = o.bend;
        // hand target in bind space, carried by the chest
        let x = WRI[0] + up * 0.12 - bend * 0.035 + dn * 0.1, y = WRI[1] + up * 0.2 + fw * 0.08 + bend * 0.05 + idle * 0.008 - lg * 0.05 - dn * 0.04, z = WRI[2] + fw * 0.1 - up * 0.06 + bend * 0.04 - mv * 0.06 - dn * 0.06;
        x += (0.27 - x) * foc; y += (0.4 - y) * foc; z += (0.12 - z) * foc;
        onChest(tgt, x * sg, y, z);
        // aim the hand: fingers lift as the arm reaches out
        const act = clamp(Math.max(up, fw, foc, bend * 0.8), 0, 1);
        hd.set(sg * (0.45 * up - 0.9 * bend + 0.8 * foc), 0.9 * act - 0.2 - foc * 0.5 - bend * 0.3, 0.7 - foc * 0.3).normalize().applyQuaternion(cq);
        q.setFromUnitVectors(S.handDir, hd);
        q2.copy(cq).slerp(q, act);
        q.setFromAxisAngle(AX, idle * 0.1); q2.multiply(q);
        S.arm.solve(tgt, q2);
        rot(S.pad, -fw * 0.12, 0, sg * (clamp(up, -0.3, 1.5) * 0.25 + foc * 0.15));
        // legs
        const fy = o['fy' + S.s], fz = o['fz' + S.s];
        const sw = Math.sin(t * 1.7 + ph) * 0.05 * live;
        S.th.quaternion.identity();
        turn(S.th, S.lift, fy * 3.5 + sw - lg * 0.25 + dn * (sg > 0 ? 0.2 : 0.1));
        turn(S.th, AY, sg * (o.fx * 3 + mv * 0.1));
        S.ca.quaternion.identity();
        turn(S.ca, AY, sg * (fz * 3 + sw * 0.6));
        turn(S.ca, S.lift, -mv * 0.12);
        rot(S.so, Math.sin(t * 1.7 + ph - 1) * 0.1 * live, 0, 0);
        // ears
        const tw = Math.max(0, Math.sin(t * 0.9 + ph * 2) - 0.97) * 8 * live;
        rot(S.ear, -o.ear * 0.25 + lg * 0.4, 0, sg * (o.ear * 0.22 - tw * 0.3));
      }
      wag += dt * (1.5 + o.wag * 6 + mv * 3);
      tail.forEach((b, i) => {
        const w = Math.sin(wag - i * 0.7) * (0.05 + 0.1 * o.wag + 0.06 * mv) * live;
        rot(b, (o.tLift * 0.1 + lg * 0.25) * (i ? 0.8 : 0.5) - dn * (i ? 0.12 : 0.1), w + o.tCurl * 0.15 + lx * 0.25, 0);
      });
    },
    post({ o }) { ground(ctx, smooth(0.3, 1, o.down)); },
  };
}

const def = {
  id: 'abra', size: 1.02, height: 0.92, hover: HOVER, radius: 0.42, center: 0.45, mouthBone: 'head', mouthAt: [0, 0.68, 0.2],
  res: 0.006, tris: 3000, skinSoft: 0.02, aoReach: 0.12, faceGroups: ['head'],
  base: { c: 0xf8c43a, c2: 0xeaa62a, lo: 0.1, hi: 0.8 },
  colors: { armor: { c: 0x96684e, c2: 0x7a5240 }, dark: 0x2a2024, cream: 0xfff0b8 },
  shiny: { base: { c: 0xfbea7a, c2: 0xf4d060 }, armor: { c: 0xb8767c, c2: 0x9a5c66 }, cream: 0xfff8dc },
  line: 0x3a2410, outline: 0x5a3a14, ao: 0xd8b0a0, glow: 0xff70d0,
  build, surfaces, rig,
  anim: {
    plan: 'float', fall: 'none', bob: 0, energy: 0.5,
    battle: stance({ up: 0.25, fw: 0.4, bend: 0.5, glow: 0.15, ear: 0.3, tLift: 0.2 }),
    windup: stance(wind), strike: stance(strike),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
};
Object.defineProperty(def, 'glsl', { get: glsl });
Object.defineProperty(def, 'glslFace', { get: faceCode });
export default mon(def);
