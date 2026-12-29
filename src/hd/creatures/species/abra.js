// Abra: a dozing fox-like psychic that floats in a loose seated pose.
import * as THREE from 'three';
import { mon, clip, action, stance, V, arr, v2, v3, curve, keys, chainW, faceFrame, Spring, Limb, rootXf, turn, rot, ground, pivotAbout, clamp, smooth } from '../families/oddish.js';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dir = (a, b) => arr(V(b).sub(V(a)).normalize());

const HOVER = 0.26;
const HC = [0, 0.695, 0.0];
const BRIDGE = [0, 0.71, 0.06], SNOUT = [0, 0.575, 0.215];
const SDIR = dir(BRIDGE, SNOUT);
const EAR0 = [0.1, 0.77, -0.01], EAR1 = [0.225, 0.91, -0.04], EARN = [0.5, 0.2, 1];
// The right leg stretches out to the side and the left folds in front, as in the official art.
// fwd: the way the sole faces. up: the way the two front toes point. side: outer side of the foot.
const LEGS = {
  R: { hip: [-0.09, 0.2, 0.03], knee: [-0.23, 0.2, 0.12], ank: [-0.31, 0.165, 0.22], fwd: [-0.8, 0.1, 0.6], up: [0.1, 1, 0.0], side: -1, heel: 1 },
  L: { hip: [0.09, 0.2, 0.03], knee: [0.255, 0.215, 0.12], ank: [0.2, 0.155, 0.25], fwd: [-0.55, -0.35, 0.75], up: [-0.8, 0.7, 0.0], side: 1, heel: 0.75 },
};
// Authored on +X for both sides; each hand rests over its knee.
const ARMS = {
  L: { sho: [0.13, 0.455, 0.0], elb: [0.205, 0.36, 0.02], wri: [0.215, 0.338, 0.155] },
  R: { sho: [0.13, 0.455, 0.0], elb: [0.2, 0.355, 0.02], wri: [0.205, 0.316, 0.155] },
};
const TAIL = [[0, 0.22, 0.0], [0.01, 0.16, -0.17], [0.07, 0.15, -0.32], [0.17, 0.2, -0.44], [0.26, 0.32, -0.5], [0.31, 0.46, -0.51], [0.32, 0.6, -0.48]];
const tailC = curve(TAIL), TJ = [0, 0.2, 0.4, 0.6, 0.8], TB = TJ.map((_, i) => 'tl' + i);

let eyeF;
function build(S) {
  // ---- torso ----
  S.bone('hips', 'root', [0, 0.22, 0]);
  S.bone('spine', 'hips', [0, 0.3, 0]);
  S.bone('chest', 'spine', [0, 0.4, 0]);
  S.bone('neck', 'chest', [0, 0.49, 0.0]);
  S.bone('head', 'neck', [0, 0.56, 0.01]);
  S.on('hips');
  S.ball([0, 0.225, 0.01], [0.118, 0.1, 0.115]);
  S.ball([0, 0.28, 0.04], [0.125, 0.12, 0.115], { bone: 'spine', k: 0.05 });
  S.ball([0, 0.4, 0.0], [0.1, 0.09, 0.09], { bone: 'chest', k: 0.05 });
  S.ball([0, 0.475, 0.0], [0.11, 0.06, 0.09], { bone: 'chest', color: 'dark', k: 0.02 });
  S.paint('dark', () => S.plane([0, 0.42, 0], [0, -1, 0]), { only: ['body'] });
  S.limb([0, 0.47, 0], [0, 0.61, 0.01], 0.062, 0.06, { bone: 'neck', bone2: 'head', color: 'dark', k: 0.03 });
  S.both(() => S.ball([0.09, 0.2, 0.035], 0.058, { color: 'dark', k: 0.008, bone: 'hips' }));
  TB.forEach((b, i) => S.bone(b, i ? TB[i - 1] : 'hips', arr(tailC.getPointAt(TJ[i]))));

  // ---- head ----
  S.shell({ res: 0.0045, tris: 5800, group: 'head' }, () => {
    S.on('head');
    S.ball(HC, [0.168, 0.145, 0.15]);
    S.ball([0, 0.72, 0.055], [0.13, 0.11, 0.11], { k: 0.05 });
    S.both(() => {
      // wide cheeks sweeping down into the muzzle
      S.ball([0.09, 0.67, 0.03], [0.095, 0.085, 0.105], { k: 0.08 });
      S.limb([0.15, 0.66, 0.05], [0.01, 0.59, 0.195], 0.045, 0.026, { k: 0.06 });
    });
    S.limb(BRIDGE, SNOUT, 0.12, 0.042, { k: 0.06 });
    S.limb([0, 0.625, 0.06], add(SNOUT, [0, 0.0, -0.004]), 0.08, 0.04, { k: 0.06 });
    S.both(() => {
      S.bone('earL', 'head', EAR0);
      S.limb(EAR0, EAR1, 0.095, 0.012, { flat: 0.55, up: EARN, k: 0.035, group: 'ear' });
      S.carve(() => S.limb(add(mix(EAR0, EAR1, 0.45), EARN, 0.045), add(mix(EAR0, EAR1, 0.78), EARN, 0.024), 0.04, 0.008, { flat: 0.5, up: EARN }), 0.01);
    });
  });

  // ---- armor ----
  S.shell({ res: 0.005, tris: 1500, color: 'armor', group: 'armor' }, () => {
    S.on('chest');
    S.ball([0, 0.4, 0.01], [0.132, 0.14, 0.122]);
    S.ball([0, 0.45, -0.03], [0.11, 0.1, 0.1], { k: 0.04 });
    S.ball([0, 0.355, 0.03], [0.136, 0.08, 0.126], { k: 0.04 });
    S.trim(() => S.plane([0, 0.34, 0.02], [0, -1, 0.2]), 0.016);
    S.carve(() => S.plane([0, 0.495, 0.0], [0, -1, -0.25]), 0.014);
    // scooped neckline
    S.carve(() => S.ball([0, 0.5, 0.11], [0.085, 0.055, 0.08]), 0.015);
  });
  S.both(() => {
    S.bone('padL', 'chest', [0.12, 0.47, 0]);
    S.shell({ res: 0.0045, tris: 1200, color: 'armor', group: 'armor' }, () => {
      S.ball([0.16, 0.45, 0.0], [0.105, 0.1, 0.115], { rot: [0, 0, -0.55] });
      S.trim(() => S.plane([0.16, 0.435, 0], [-0.6, -1, 0]), 0.014);
      S.carve(() => S.ball([0.18, 0.4, 0.0], [0.085, 0.07, 0.095], { rot: [0, 0, -0.55] }), 0.008);
    });
  });

  // ---- arms ----
  S.both((sg) => {
    const { sho: SHO, elb: ELB, wri: WRI } = ARMS[sg > 0 ? 'L' : 'R'];
    S.bone('uarmL', 'chest', SHO); S.bone('farmL', 'uarmL', ELB); S.bone('palmL', 'farmL', WRI);
    S.shell({ res: 0.004, tris: 1600, group: 'limb' }, () => {
      S.limb(SHO, ELB, 0.03, 0.027, { bone: 'uarmL' });
      const d = dir(ELB, WRI);
      S.limb(add(ELB, d, 0.012), WRI, 0.043, 0.033, { bone: 'farmL', k: 0.008 });
      const pc = add(WRI, d, 0.035);
      S.ball(pc, [0.044, 0.028, 0.044], { bone: 'palmL', k: 0.012, dir: d });
      const sd = arr(new THREE.Vector3().crossVectors(V([0, 1, 0]), V(d)).normalize());
      for (const i of [-1, 0, 1]) {
        const a = add(add(pc, d, 0.02), sd, i * 0.026);
        const b = add(add(add(a, d, 0.036), sd, i * 0.013), [0, -0.004, 0]);
        const c = add(add(add(b, d, 0.022), sd, i * 0.005), [0, -0.032, 0]);
        S.tube([a, b, c], [0.0185, 0.0165, 0.0095], { bone: 'palmL', k: 0.006 });
      }
    });
  });

  // ---- legs ----
  for (const [n, G] of Object.entries(LEGS)) {
    const { hip, knee, ank } = G, th = 'thigh' + n, ca = 'calf' + n, so = 'sole' + n;
    S.bone(th, 'hips', hip); S.bone(ca, th, knee); S.bone(so, ca, ank);
    const cd = dir(knee, ank);
    S.shell({ res: 0.0045, tris: 1900, group: 'limb' }, () => {
      S.limb(hip, knee, 0.042, 0.045, { bone: th });
      S.limb(mix(hip, knee, 0.3), mix(hip, knee, 0.85), 0.05, 0.062, { bone: th, k: 0.025 });
      S.limb(add(knee, cd, 0.06), ank, 0.052, 0.036, { bone: ca, k: 0.01 });
      // broad three-toed foot: two front toes splay up, one rear toe hooks down
      const fwd = V(G.fwd).normalize();
      const up = V(G.up); up.addScaledVector(fwd, -up.dot(fwd)).normalize();
      const nrm = new THREE.Vector3().crossVectors(up, fwd).normalize().multiplyScalar(G.side);
      const sc = 0.9;
      const P = (u, w, k = 0) => arr(V(ank).addScaledVector(up, u * sc).addScaledVector(fwd, w * sc).addScaledVector(nrm, k * sc));
      const o = { bone: so };
      S.limb(P(0, -0.01), P(0, 0.05), 0.036, 0.044, { bone: so, k: 0.015 });
      S.limb(P(-0.04, 0.062), P(0.06, 0.072), 0.036, 0.046, { ...o, k: 0.02 });
      S.tube([P(0.06, 0.072, -0.008), P(0.125, 0.08, -0.022), P(0.17, 0.105, -0.032), P(0.185, 0.145, -0.036)], [0.04, 0.035, 0.029, 0.017], { ...o, k: 0.018 });
      S.tube([P(0.03, 0.08, 0.015), P(0.075, 0.125, 0.05), P(0.095, 0.17, 0.07), P(0.09, 0.205, 0.078)], [0.039, 0.034, 0.028, 0.017], { ...o, k: 0.016 });
      const hl = G.heel;
      S.tube([P(-0.035, 0.062), P(-0.09 * hl - 0.005, 0.068), P(-0.12 * hl - 0.005, 0.09), P(-0.128 * hl - 0.005, 0.122)], [0.035, 0.03, 0.024, 0.015], { ...o, k: 0.018 });
    });
    // flared knee cuff
    S.shell({ res: 0.0045, tris: 900, group: 'limb' }, () => {
      S.on(ca);
      S.limb(add(knee, cd, -0.02), add(knee, cd, 0.1), 0.088, 0.05);
      S.ball(add(knee, cd, 0.02), [0.086, 0.086, 0.06], { dir: cd, k: 0.03 });
      S.trim(() => S.plane(add(knee, cd, -0.02), cd), 0.045);
    });
  }

  const at = S.surf([0, 0.685, 0.02], [0.55, -0.02, 1]);
  eyeF = { at, ...faceFrame(V(S.normal(at)).lerp(V([0.3, 0.3, 1]).normalize(), 0.3)) };
  S.mouth({ at: SNOUT, none: true });
}

function surfaces(X) {
  const R = [0.08, 0.1, 0.106, 0.1, 0.086, 0.068, 0.046, 0.024, 0.0];
  X.sweep(tailC, 20, 44, [0, 1, 0], (a, t) => { const r = Math.max(0, keys(R, t)) * (t >= 1 ? 0 : 1); return [Math.cos(a) * r, Math.sin(a) * r]; },
    (t) => ({ w: t < 0.1 ? [['hips', 1 - t * 10], [TB[0], t * 10 + 1e-3]] : chainW(TB, TJ, t, 0.1), d: [t], ao: 0.7 + 0.3 * smooth(0.05, 0.25, t) }));
}

// ---------- shading ----------
function earCode() {
  const a = V(EAR0), b = V(EAR1), d = b.clone().sub(a), L = d.length(); d.normalize();
  const n = V(EARN); n.addScaledVector(d, -n.dot(d)).normalize();
  const s = new THREE.Vector3().crossVectors(d, n).normalize();
  return `if (p.y > .74) { vec3 ed = q-${v3(a)}; float al = dot(ed, ${v3(d)}), ac = dot(ed, ${v3(s)}), fr = dot(ed, ${v3(n)});
    float tri = cTri(vec2(ac, al), vec2(-.04,.07), vec2(.04,.07), ${v2(0, L - 0.03)}) - .006;
    float skull = (length((q-${v3(HC)})/vec3(.168,.145,.15))-1.04)*.15;
    col = mix(col, uPal[3], cFill(max(tri,-skull))*smoothstep(-.005,.008,fr)); }`;
}
function faceCode() {
  const E = eyeF, sd = V(SDIR), su = new THREE.Vector3(0, sd.z, -sd.y);
  const mn = V([0, -1.1, 1]).normalize();
  return /* glsl */`
  { // muzzle
    vec3 m = p-${v3(SNOUT)}; float along = dot(m, ${v3(sd)});
    float mz = cFill(max(-dot(m, ${v3(mn)})-.004 + q.x*.1, -along-.075));
    col = mix(col, uPal[3], mz);
    vec2 nz = vec2(q.x-.022, dot(m, ${v3(su)})-.012);
    col = mix(col, uLine*.8, cFill(cEll(nz, vec2(.0045,.0068)))*step(.0, along));
  }
  { // eyes
    vec3 ed = q - ${v3(E.at)}; vec2 e = vec2(dot(ed, ${v3(E.R)}), dot(ed, ${v3(E.U)}));
    if (abs(dot(ed, ${v3(E.N)})) < .1 && length(e) < .14) {
      float ang=uEye.y, hap=uEye.z, hurt=uEye.w, glow=uFace.z*2.5;
      float bl = 1.-smoothstep(.0,.045,length((e-vec2(.04,-.04))*vec2(.8,1.3)));
      col = mix(col, vec3(1.,.3,.2), bl*.4*uFace.y);
      vec2 cc = mix(vec2(.1,-.115), vec2(.11,-.2), ang*.6); float R = length(cc);
      vec2 r = e-cc; float a = atan(r.y, r.x), am = atan(-cc.y, -cc.x), span = .07/R;
      float t = clamp((a-am+span)/(2.*span),0.,1.), prof = pow(max(sin(t*3.14159),0.),.6);
      float ends = (abs(a-am)-span)*R;
      float line = cFill(max(abs(length(r)-R)-(.0055*prof+.0008), ends));
      float calm = 1.-step(.5,max(hap,hurt));
      float g = smoothstep(.35,1.,glow);
      float slit = cFill(max(abs(length(r)-R)-.012*prof*g, ends+.008))*calm*step(.01,g);
      col = mix(col, uGlowC, (1.-smoothstep(0.,.03,abs(length(r)-R)))*(1.-smoothstep(-.01,.02,ends))*g*.35*calm);
      col = mix(col, uLine, line*calm);
      col = mix(col, mix(uGlowC, vec3(1.), .4), slit); gGlow = max(gGlow, slit*1.2);
      vec2 hp = e-vec2(0.,-.03);
      float happy = cFill(max(abs(length(hp*vec2(1.,1.1))-.042)-.006, -hp.y+.012))*step(.5,hap);
      float hd = min(cSeg(e, vec2(.032,.03), vec2(-.028,0.)), cSeg(e, vec2(.032,-.03), vec2(-.028,0.)))-.0062;
      col = mix(col, uLine, max(happy, cFill(hd)*step(.5,hurt)*(1.-step(.5,hap))));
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
    col = mix(col, mix(uPal2[1], uPal[1], smoothstep(.33,.52,p.y)), arm); gSpec = 0.;
  }
}`;

// ---------- animation ----------
// up/fw/bend: arms. fy/fz/fx: legs. aux: meditative focus, hands held out to the sides.
// ear: ear perk. tLift/tCurl/wag: tail. glow peaks at 0.4 so the body rim stays subtle.
const wind = { hz: -0.06, lean: -0.2, up: 0.3, fw: 0.6, bend: 1, aux: 0.6, angry: 1, glow: 0.12, ear: 0.5, tLift: 0.4 };
const strike = { hz: 0.1, lean: 0.25, up: 0.5, fw: 1.4, bend: 0, angry: 1, glow: 0.4, ear: 0.6, tLift: -0.2, fz: -0.05 };
const inhale = { y: 0.04, lean: -0.15, hp: 0.15, aux: 1, glow: 0.2, ear: 0.4, tLift: 0.5 };
const exhale = { y: 0.06, hz: 0.05, lean: 0.15, hp: -0.15, up: 0.6, fw: 1.3, glow: 0.4, shake: 0.4, ear: 0.8, tLift: 0.6, fx: 0.05 };
const atk = action(0.75, 0.55, wind, strike, { ...strike, hz: 0.07, glow: 0.24 });
const sht = action(1.0, 0.8, inhale, exhale, { ...exhale, shake: 0.2, glow: 0.32 }, [0.28, 0.4, 0.78]);
const hit = { z: -0.08, lean: -0.35, hp: -0.3, hr: 0.2, sq: 0.08, up: 0.8, fw: 0.4, hurt: 1, ear: -1, fy: 0.06, fz: 0.05, tLift: -0.3 };
const land = { y: -0.04, sq: 0.08, up: 0.4, happy: 1, blush: 1, wag: 1.5, ear: 0.3 };
const cheer = { y: 0.12, sq: -0.06, lean: -0.15, hp: -0.2, up: 1.3, fw: 0.2, happy: 1, blush: 1, wag: 1.5, tLift: 0.5, fy: 0.05, fx: 0.05, ear: 0.8 };
const ko = { down: 1, hp: 0.35, hr: 0.3, lean: 0.2, side: 0.15, ear: -1, tLift: -1, fx: 0.02 };
const guard = { lean: 0.1, hp: 0.05, up: 0.15, fw: 0.7, bend: 1.0, glow: 0.16, ear: -0.6, fy: 0.05, fx: -0.04, tCurl: 0.8 };
const charge = { y: 0.05, hp: 0.2, aux: 1, glow: 0.2, shake: 0.3, ear: 0.6, tLift: 0.5 };
const focus = { y: 0.08, lean: -0.1, hp: -0.15, up: 0.9, fw: 0.5, glow: 0.4, ear: 0.8, tLift: 0.6, fx: 0.04 };

const clips = {
  intro: clip(1.3, [[0, { y: 0.1, sq: 0.15, aux: 1, glow: 0.4, spin: -1.5 }], [0.25, { y: 0.08, aux: 0.6, glow: 0.32 }, 'out'], [0.45, { ...focus, shake: 0.3 }, 'back'], [0.78, focus], [1, {}]]),
  attack: atk.slow, shoot: sht.slow,
  charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, y: 0.08, glow: 0.4, shake: 0.8 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, sq: 0.12 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.6 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, roll: 0.1 }, 'out'], [0.45, { down: 0.3, hp: 0.4, hr: -0.2, ear: -0.6 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03, sq: 0.06 }, 'out'], [1, ko]], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.28 }, 'back'], [0.75, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.25, spin: 0.4 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: clip(1.2, [[0, {}], [0.2, { lean: -0.2, hp: -0.2, hr: 0.25, upR: 0.6, fwR: 0.9, bend: 0.5, glow: 0.2, wag: 1, ear: 0.5 }, 'back'], [0.4, { lean: -0.2, hp: -0.2, hr: 0.25, upR: 0.6, fwR: 0.75, bend: 1.0, glow: 0.24, wag: 1 }], [0.6, { lean: -0.2, hp: -0.2, hr: 0.2, upR: 0.6, fwR: 0.9, bend: 0.5, glow: 0.2, wag: 1 }], [0.8, { lean: -0.15, hp: -0.1, hr: 0.15, upR: 0.55, fwR: 0.75, bend: 0.9, wag: 1 }], [1, {}]]),
};
const fidgets = [
  // nod off, then jerk awake
  clip(3.0, [[0, {}], [0.5, { hp: 0.45, lean: 0.15, y: -0.05, ear: -0.8, up: 0.15 }], [0.7, { hp: 0.55, lean: 0.2, y: -0.07, ear: -1, up: 0.2 }], [0.76, { hp: -0.2, y: 0.04, ear: 1, up: 0.4, glow: 0.2 }, 'snap'], [1, {}]]),
  // drowsy stretch
  clip(2.4, [[0, {}], [0.35, { lean: -0.2, hp: -0.3, up: 1.4, sq: -0.05, tLift: 0.5, fz: 0.06, ear: -0.3 }], [0.65, { lean: -0.22, hp: -0.3, up: 1.5, sq: -0.05, tLift: 0.5, fz: 0.06, shake: 0.2 }], [1, {}]]),
  // slow meditative turn
  clip(3.2, [[0, {}], [0.3, { aux: 1, glow: 0.2, y: 0.05, spin: 0.6 }], [0.7, { aux: 1, glow: 0.24, y: 0.06, spin: -0.6 }], [1, {}]]),
  // ear twitch and head tilt
  clip(1.6, [[0, {}], [0.25, { hr: 0.3, hyaw: 0.4, ear: 1 }], [0.4, { hr: 0.3, hyaw: 0.4, ear: -0.3 }], [0.55, { hr: 0.3, hyaw: 0.4, ear: 1 }], [1, {}]]),
];

const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0);
const PIV = new THREE.Vector3(0, 0.4, 0);

function rig(ctx) {
  const { B } = ctx;
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1, G = LEGS[s], { elb: ELB, wri: WRI } = ARMS[s];
    const out = V([G.knee[0] - G.hip[0], 0, G.knee[2] - G.hip[2]]).normalize();
    return {
      s, sg, WRI, pad: B['pad' + s], th: B['thigh' + s], ca: B['calf' + s], so: B['sole' + s], ear: B['ear' + s],
      arm: new Limb(B['uarm' + s], B['farm' + s], B['palm' + s], [sg * 0.8, -0.5, -0.3]),
      lift: new THREE.Vector3().crossVectors(out, AY).normalize(),
      handDir: V(dir(ELB, WRI)).setX(dir(ELB, WRI)[0] * sg),
      // in the faint pose the feet roll over so their broad side lies nearer the floor
      flop: new THREE.Quaternion().setFromAxisAngle(V(G.fwd).normalize(), sg > 0 ? 0.5 : -1.1),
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
      pivot.rotation.set(o.tilt - 0.05 * mv - 0.08 * live + dn * 0.05, o.spin, o.roll + Math.sin(t * 1.3) * 0.03 * live + dn * 0.08);
      const sq = clamp(o.sq, -0.25, 0.3) * 0.6;
      pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      pivotAbout(ctx, PIV);
      lag.v -= (vel.y + vel.z) * dt * 8; lagX.v -= vel.x * dt * 8;
      const lg = lag.step(0, dt), lx = lagX.step(0, dt);

      const h = B.hips, r = h.userData.rest;
      h.position.set(r.x + o.hx, r.y + o.hy, r.z + o.hz);
      const br = Math.sin(t * 1.6) * live;
      const lean = o.lean - 0.15 * mv;
      rot(h, lean * 0.3, o.twist * 0.3, o.side * 0.3);
      rot(B.spine, lean * 0.4 + br * 0.02, o.twist * 0.35, o.side * 0.35);
      rot(B.chest, lean * 0.4, o.twist * 0.35, o.side * 0.35);
      const nod = (0.1 + Math.sin(t * 0.8) * 0.05) * (1 - bat * 0.7) * live;
      rot(B.neck, clamp(o.hp * 0.25, -0.08, 0.12), o.hyaw * 0.3, 0);
      rot(B.head, clamp(o.hp * 0.55, -0.22, 0.32) + nod - 0.15 * mv + lg * 0.3, clamp(o.hyaw * 0.6, -0.7, 0.7), o.hr * 0.8);
      rootXf(B.chest, cp, cq);

      for (const S of sides) {
        const { sg, WRI } = S, ph = sg > 0 ? 0 : 2.1;
        const idle = Math.sin(t * 2 - 0.8 + ph * 0.3) * live;
        const foc = clamp(o.aux, 0, 1), up = o['up' + S.s], fw = o['fw' + S.s], bend = o.bend;
        // hand target in bind space, carried by the chest
        let x = WRI[0] + up * 0.1 - fw * 0.05 - bend * 0.045, y = WRI[1] + up * 0.2 + fw * 0.1 + bend * 0.04 + clamp(lean, 0, 0.3) * 0.15 * (1 - dn) + idle * 0.006 + Math.abs(lg) * 0.04 + mv * 0.04, z = WRI[2] + fw * 0.12 - up * 0.04 + bend * 0.03 - mv * 0.04;
        x += (0.29 - x) * foc; y += (0.39 - y) * foc + Math.sin(foc * Math.PI) * 0.03; z += (0.14 - z) * foc;
        x += (0.13 - x) * dn; y += (0.38 - y) * dn; z += (0.19 - z) * dn;
        onChest(tgt, x * sg, y, z);
        // aim the hand: fingers lift as the arm reaches out
        const act = clamp(Math.max(up, fw, foc, bend * 0.8), 0, 1);
        hd.set(sg * (0.35 * up - 0.8 * bend + 0.6 * foc), 0.9 * act - 0.2 - foc * 0.6 - bend * 0.3, 0.7 - foc * 0.2).normalize().applyQuaternion(cq);
        q.setFromUnitVectors(S.handDir, hd);
        q2.copy(cq).slerp(q, act);
        q.setFromAxisAngle(AX, idle * 0.1 + dn * 0.9); q2.multiply(q);
        S.arm.solve(tgt, q2);
        rot(S.pad, -fw * 0.12, 0, sg * (clamp(up, -0.3, 1.5) * 0.25 + foc * 0.15));
        // legs
        const fy = o['fy' + S.s], fz = o['fz' + S.s];
        const sw = Math.sin(t * 1.7 + ph) * 0.05 * live;
        S.th.quaternion.identity();
        turn(S.th, S.lift, fy * 3.5 + sw - lg * 0.25 + dn * (sg > 0 ? 0.1 : 0.15));
        turn(S.th, AY, sg * (o.fx * 3 + mv * 0.1));
        S.ca.quaternion.identity();
        turn(S.ca, AY, sg * (fz * 3 + sw * 0.6));
        turn(S.ca, S.lift, -mv * 0.06 + dn * 0.05);
        rot(S.so, Math.sin(t * 1.7 + ph - 1) * 0.1 * live, 0, 0);
        if (dn > 0) S.so.quaternion.slerp(S.flop, dn);
        // ears
        const tw = Math.max(0, Math.sin(t * 0.9 + ph * 2) - 0.97) * 8 * live;
        rot(S.ear, -o.ear * 0.25 + lg * 0.4, 0, sg * (o.ear * 0.22 - tw * 0.3));
      }
      wag += dt * (1.5 + o.wag * 6 + mv * 3);
      tail.forEach((b, i) => {
        const w = Math.sin(wag - i * 0.7) * (0.05 + 0.1 * o.wag + 0.06 * mv) * live;
        rot(b, (o.tLift * 0.1 + lg * 0.25) * (i ? 0.8 : 0.5) - dn * (i ? 0.14 : -0.15), w + o.tCurl * 0.15 + lx * 0.25 + dn * 0.1, 0);
      });
    },
    post({ o }) { ground(ctx, smooth(0.3, 1, o.down)); },
  };
}

const def = {
  id: 'abra', size: 1.02, height: 0.92, hover: HOVER, radius: 0.42, center: 0.45, mouthBone: 'head', mouthAt: [0, 0.68, 0.2],
  res: 0.006, tris: 3000, skinSoft: 0.02, aoReach: 0.12, faceGroups: ['head'],
  base: { c: 0xf8c43a, c2: 0xeaa62a, lo: 0.1, hi: 0.8 },
  colors: { armor: { c: 0x9a7468, c2: 0x7c5a54 }, dark: 0x352a2c, cream: 0xfff0b8 },
  shiny: { base: { c: 0xfbea7a, c2: 0xf4d060 }, armor: { c: 0x9c7466, c2: 0x7e5a52 }, cream: 0xfff8dc },
  line: 0x3a2410, outline: 0x5a3a14, ao: 0xd8b0a0, glow: 0xff70d0, shade: { spec: 0 },
  build, surfaces, rig,
  anim: {
    plan: 'float', fall: 'none', bob: 0, energy: 0.5,
    battle: stance({ up: 0.25, fw: 0.4, bend: 0.5, glow: 0.06, ear: 0.3, tLift: 0.2 }),
    windup: stance(wind), strike: stance(strike),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
};
Object.defineProperty(def, 'glsl', { get: glsl });
Object.defineProperty(def, 'glslFace', { get: faceCode });
export default mon(def);
