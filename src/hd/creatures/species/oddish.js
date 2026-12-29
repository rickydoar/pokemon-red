// Oddish: a round blue bulb on stubby feet, crowned with five springy leaves.
import * as THREE from 'three';
import { mon, clip, action, stance, V, arr, v3, f, curve, frames, chainW, faceFrame, Spring, Limb, turn, rot, ground, pivotAbout, clamp, smooth } from '../families/oddish.js';

const CROWN = [0, 0.475, -0.02];
const HIP = [0.09, 0.21, 0], KNEE = [0.106, 0.132, 0.02], ANKLE = [0.116, 0.064, 0.008];

// az: direction around the crown (0 = front, + toward +X). path: [out, up] from the crown.
// face: how far the blade turns to show its face forward.
const LEAVES = [
  { az: -1.75, path: [[0, 0], [0.04, 0.14], [0.12, 0.3], [0.2, 0.43], [0.28, 0.52]], w: 0.118, face: 0.55, tw: -0.35 },
  { az: 2.8, path: [[0, 0], [0.04, 0.15], [0.12, 0.3], [0.23, 0.42], [0.35, 0.46]], w: 0.12, face: 0.3, tw: 0.5 },
  { az: 1.85, path: [[0, 0], [0.06, 0.15], [0.18, 0.3], [0.34, 0.37], [0.47, 0.34], [0.54, 0.25]], w: 0.128, face: 0.5, tw: 0.3 },
  { az: 1.25, path: [[0, 0], [0.08, 0.12], [0.22, 0.2], [0.38, 0.21], [0.52, 0.14]], w: 0.12, face: 0.55, tw: 0.25 },
  { az: -2.55, path: [[0, 0], [0.07, 0.12], [0.2, 0.22], [0.35, 0.25], [0.49, 0.19]], w: 0.12, face: 0.35, tw: -0.4 },
];
const JOINTS = [0, 0.3, 0.62];

const leaves = LEAVES.map((L, i) => {
  const out = new THREE.Vector3(Math.sin(L.az), 0, Math.cos(L.az));
  const root = V(CROWN).addScaledVector(out, 0.012).add(new THREE.Vector3(0, -0.02, 0));
  const c = curve(L.path.map(([r, y]) => root.clone().addScaledVector(out, r).setY(root.y + y)));
  // blade normal starts facing up and inward, then rolls toward the viewer
  const up = out.clone().multiplyScalar(-0.8).setY(0.6).lerp(new THREE.Vector3(0, 0.35, 1), L.face).normalize();
  const bones = JOINTS.map((_, j) => `lf${i}_${j}`);
  // axis that lifts the leaf (positive angle raises it)
  const lift = new THREE.Vector3().crossVectors(out, new THREE.Vector3(0, 1, 0)).normalize();
  const tip = L.path[L.path.length - 1];
  return { ...L, i, out, c, up, bones, lift, low: 1 - smooth(0.15, 0.45, tip[1]) };
});

const profile = (t) => {
  const a = Math.pow(t, 0.82), s = Math.sin(Math.PI * a);
  return Math.max(0.16 * (1 - t) ** 3, Math.pow(s, 0.85) * (1 - 0.12 * t));
};

let eye, mouth;
function build(S) {
  S.bone('hips', 'root', [0, 0.21, 0]);
  // plump bulb, heavier toward the bottom
  S.ball([0, 0.315, 0], [0.228, 0.192, 0.208]);
  S.ball([0, 0.275, 0.004], [0.236, 0.118, 0.214], { k: 0.07 });
  S.both(() => S.ball([0.1, 0.28, 0.07], [0.115, 0.1, 0.115], { k: 0.06 }));
  S.carve(() => S.plane([0, 0.17, 0], [0, 1, 0]), 0.07);
  // shallow socket where the leaves sprout
  S.carve(() => S.ball([0, 0.525, -0.02], [0.035, 0.03, 0.035]), 0.025);
  S.bone('crown', 'hips', CROWN);
  for (const L of leaves) L.bones.forEach((b, j) => S.bone(b, j ? L.bones[j - 1] : 'crown', arr(L.c.getPointAt(JOINTS[j]))));

  S.both(() => {
    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('toeL', 'calfL', ANKLE);
    S.with({ group: 'leg' }, () => {
      S.limb(HIP, KNEE, 0.062, 0.064, { bone: 'thighL', k: 0.022 });
      S.limb(KNEE, ANKLE, 0.064, 0.067, { bone: 'calfL', k: 0.02 });
      S.ball([0.117, 0.06, 0.03], [0.068, 0.064, 0.088], { bone: 'toeL', k: 0.035, rot: [0, 0.25, 0] });
    });
  });

  const at = S.surf([0, 0.335, 0], [0.44, 0.06, 1]);
  const n = V(S.normal(at)).lerp(new THREE.Vector3(0, 0.05, 1), 0.25).normalize();
  eye = { at, ...faceFrame(n) };
  mouth = S.surf([0, 0.305, 0], [0, -0.1, 1]);
  S.eyes({ at, n: arr(n), w: 0.02, h: 0.03, color: 0xe8323c, color2: 0xff8a70, color3: 0x8a1028 });
  S.mouth({ at: mouth, none: true, inside: 0x9a2c48, tongue: 0xff9aa6 });
}

function surfaces(X) {
  for (const L of leaves) {
    const nv = 26, nu = 7, F = frames(L.c, nv, L.up, (t) => L.tw * t);
    for (const sd of [1, -1]) {
      // each half runs from the midrib on top, around the edge, back to the midrib underneath
      const ring = nu * 2;
      X.grid(ring, nv, (u, v, i, j) => {
        const { C: c, S, N } = F[j];
        const top = i <= nu, s = top ? i / nu : (ring - i) / nu;
        const w = Math.max(L.w * profile(v), 0.0012), th = (0.013 * (1 - v * 0.7) + 0.002) * Math.min(1, 0.3 + profile(v) * 1.5);
        const lens = Math.sqrt(Math.max(0, 1 - s * s));
        const fold = 0.3 * w * Math.pow(s, 1.25) - 0.06 * w * s * s * s;
        const wave = 0.006 * Math.sin(v * 9 + L.i * 2 + sd) * s * s;
        const y = fold + wave + (top ? th * 0.55 : -th) * lens * (top ? 1 : 0.6 + 0.4 * (1 - s));
        const p = c.clone().addScaledVector(S, sd * s * w).addScaledVector(N, y);
        const wts = v < 0.08 ? [['crown', 1 - v / 0.08], [L.bones[0], v / 0.08 + 0.001]] : chainW(L.bones, JOINTS, v, 0.13);
        return { p, w: wts, d: [(sd * s + 1) / 2, v, top ? 1 : 0, L.i / 4], ao: 0.35 + 0.65 * smooth(0.02, 0.3, v) - (top ? 0 : 0.12) };
      }, { flip: sd > 0 });
    }
  }
}

// ---------- face and leaf shading ----------
function faceCode() {
  const E = eye, M = mouth;
  return /* glsl */`
  { // mouth
    vec2 m = vec2(p.x, p.y - ${f(M[1])});
    if (p.z > .1 && abs(m.x) < .09 && abs(m.y) < .09) {
      float op = uFace.x, ang = uEye.y, hap = uEye.z, hurt = uEye.w;
      float W = .032 + .012*op + .006*hap;
      float H = .038 + .026*op + .008*hap;
      H *= 1. - .55*ang*(1.-smoothstep(.2,.6,op));
      float t = clamp(m.x/W, -1.5, 1.5);
      float smile = mix(.005, -.008, ang*(1.-hap));
      float topY = .012 + smile*t*t + .006*op;
      float botY = topY - H*pow(max(1.-t*t, 0.), .62) - .002;
      float d = max(max(m.y-topY, botY-m.y), (abs(t)-1.)*W);
      d = max(d, abs(m.x)-W);
      float v = clamp((m.y-botY)/max(topY-botY,1e-4),0.,1.);
      vec3 inner = mix(uMouth*1.25, uMouth*.7, smoothstep(.3,1.,v));
      vec2 tg = vec2(m.x/W, (m.y-(topY-H))/max(H,.01));
      inner = mix(inner, uTongue, cFill((length(tg*vec2(1.05,1.25)-vec2(0.,.05))-.72)*.03));
      col = mix(col, uLine*.7, cFill(d-.0032)*.9);
      float inM = cFill(d); col = mix(col, inner, inM); gIn = inM; gSpec *= 1.-inM;
    }
  }
  { // eyes
    vec3 ed = q - ${v3(E.at)}; vec2 e = vec2(dot(ed, ${v3(E.R)}), dot(ed, ${v3(E.U)}));
    if (abs(dot(ed, ${v3(E.N)})) < .06 && length(e) < .1) {
      float bl = 1.-smoothstep(.0,.04,length((e-vec2(.03,-.045))*vec2(.8,1.3)));
      col = mix(col, vec3(1.,.25,.3), bl*.45*uFace.y);
      float blink=uEye.x, ang=uEye.y, hap=uEye.z, hurt=uEye.w;
      vec2 er = vec2(.0215,.032)*(1.+uEye2.z*.18);
      e -= vec2(uEye2.x*side, uEye2.y)*.004;
      float shape = cEll(e, er);
      float ux = e.x/er.x;
      float top = mix(er.y*1.15, -er.y*.25, blink) - ang*(er.y*.62 - er.y*.55*ux)*(1.-blink);
      float bot = mix(-er.y*1.15, -er.y*.25, blink) + ang*er.y*.12*(1.-blink);
      float ap = max(shape, max(e.y-top, bot-e.y));
      float vis = (1.-smoothstep(.35,.6,max(hap,hurt)))*(1.-smoothstep(.85,1.,blink));
      float gy = e.y/er.y;
      vec3 ic = mix(uIris2, uIris, smoothstep(-.95,-.2,gy)); ic = mix(ic, uIris3, smoothstep(.1,.95,gy));
      ic = mix(ic, uIris3*.6, smoothstep(-.006,-.001,shape)*.6);
      vec2 g = vec2(e.x*side, e.y);
      float gl = max(cFill(cEll(g-vec2(er.x*.25, er.y*(.38-ang*.3)), er*vec2(.42,.3))), cFill(length(g-vec2(-er.x*.35,-er.y*.5))-er.x*.17));
      ic = mix(ic, vec3(1.), gl);
      float inside = cFill(ap)*vis;
      col = mix(col, uLine*.5, cFill(ap-.0038)*vis);
      col = mix(col, ic, inside); gEye = inside; gGlint = gl*inside; gSpec *= 1.-inside;
      float bow = max(1.-ux*ux*.6, 0.);
      float closed = cFill(max(abs(e.y-(-er.y*.2-bow*.006))-.0042*(.4+.6*bow), abs(e.x)-er.x*1.25))*smoothstep(.8,.95,blink)*(1.-smoothstep(.35,.6,max(hap,hurt)));
      vec2 hp = e-vec2(0.,-.014); float R=.023;
      float happy = cFill(max(abs(length(hp*vec2(1.,.9))-R)-.0048, -hp.y+R*.2))*smoothstep(.35,.6,hap);
      float hd = min(cSeg(e, vec2(.018,.019), vec2(-.016,0.)), cSeg(e, vec2(.018,-.019), vec2(-.016,0.)))-.0048;
      col = mix(col, uLine*.5, max(closed, max(happy, cFill(hd)*smoothstep(.35,.6,hurt))));
    }
  }`;
}

const bodyCode = /* glsl */`
  if (vAux.z > .5) {
    float u = vP0.x*2.-1., v = vP0.y, topS = smoothstep(.3,.7,vP0.z), id = vP0.w;
    float au = abs(u);
    vec3 lc = mix(uPal2[1], uPal[1], smoothstep(.05,.85,v));
    lc *= .94 + .1*fract(id*2.7+.3);
    // one half of the blade catches more light
    lc *= mix(.9, 1.06, smoothstep(-.05,.05,u));
    // soft painterly highlight band along the lit half
    float band = smoothstep(.15,.45,u)*(1.-smoothstep(.55,.85,u))*smoothstep(.3,.5,v)*(1.-smoothstep(.7,.9,v));
    lc = mix(lc, uPal[2], band*.22*topS);
    // side veins
    float sv = (v*7. - au*.9); float sd = abs(fract(sv)-.5);
    float sideV = (1.-smoothstep(.03,.07,sd))*smoothstep(.08,.2,au)*(1.-smoothstep(.55,.85,au))*smoothstep(.15,.3,v)*(1.-smoothstep(.75,.9,v));
    lc = mix(lc, uPal[3], sideV*.22);
    // midrib
    float mw = mix(.075,.012,smoothstep(.05,.95,v));
    float rib = cFill((au-mw)*.1)*(1.-smoothstep(.86,.96,v));
    lc = mix(lc, mix(uPal[2], uPal[3], topS), rib*.85);
    // underside is paler and cooler
    lc = mix(mix(lc, uPal2[2], .55), lc, topS);
    lc *= mix(.7, 1., smoothstep(0.,.25,v));
    col = lc; gSpec = .05*topS;
    gGlow = uFace.z*.35*smoothstep(.2,1.,v)*(.6+.4*sin(v*10.-uFace.w*9.));
  } else {
    // gentle mottling and a soft sheen on the bulb
    float n = texture(uNoise, p.xy*1.7+p.z*.9).r;
    col *= .95 + .1*n;
    float crownD = length(p-vec3(0.,.5,-.02));
    col *= mix(.62, 1., smoothstep(.04,.11,crownD));
    gSpec = 0.;
  }`;

// ---------- animation ----------
// aux: leaves spread (+) / gather (-). aux2: leaves whip forward (+) / back (-).
// ear: leaf flutter. flap: leaves lift (+) / droop (-). fold: leaves curl over the face.
// wag: leaf wiggle. beat: feet kick.
const wind = { hz: -0.05, hy: -0.035, lean: -0.3, sq: 0.12, angry: 1, aux: -0.4, aux2: -1, flap: 0.2, fzL: 0.03 };
const strike = { hz: 0.1, hy: -0.01, y: 0.03, lean: 0.3, sq: -0.1, angry: 1, mouth: 1, aux: 0.1, aux2: 0.8, flap: 0.3, fzL: 0.1, fzR: -0.06, fyR: 0.04 };
const inhale = { hz: -0.04, hy: -0.03, lean: -0.3, sq: 0.1, puff: 1, angry: 0.8, aux: -0.8, aux2: -0.6, glow: 0.5 };
const exhale = { hz: 0.06, hy: -0.02, lean: 0.25, sq: -0.06, angry: 1, mouth: 1.2, aux: 0.6, aux2: 0.5, flap: 0.3, glow: 0.7, shake: 0.5, ear: 0.8, fx: 0.02 };
const atk = action(0.75, 0.55, wind, strike, { ...strike, hz: 0.07, y: 0, mouth: 0.6, aux2: 0.6, fyR: 0 });
const sht = action(1.0, 0.8, inhale, exhale, { ...exhale, hz: 0.04, shake: 0.3 }, [0.28, 0.4, 0.78]);
const hit = { z: -0.07, hz: -0.03, lean: -0.4, hr: 0.25, sq: 0.12, hurt: 1, mouth: 0.8, aux: 0.5, aux2: 0.5, flap: 0.3, fyL: 0.05, fzL: 0.06, ear: 1 };
const land = { hy: -0.035, sq: 0.14, happy: 1, mouth: 0.6, blush: 1, aux: 0.6, flap: -0.3, wag: 1 };
const cheer = { y: 0.17, sq: -0.1, lean: -0.15, happy: 1, mouth: 1, blush: 1, aux: 1, flap: 0.6, wag: 1.5, fy: 0.04, fx: 0.03, beat: 1 };
const ko = { down: 1, blink: 1, mouth: 0.3, flap: -0.2, aux: -0.5, sq: 0.04 };
const crouch = { hy: -0.04, sq: 0.14, lean: 0.15, aux: -1, flap: 0.3 };
const taunt = (s) => ({ side: 0.3 * s, hx: -0.03 * s, hr: 0.2 * s, lean: -0.15, mouth: 0.6, angry: 0.4, wag: 1.5, aux: 0.5, [s > 0 ? 'fyL' : 'fyR']: 0.05, fx: 0.02 });
const guard = { hy: -0.045, sq: 0.14, lean: 0.2, fold: 1, aux: -0.7, blink: 0.6, angry: 0.8, fx: 0.02 };
const charge = { hy: -0.04, sq: 0.1, lean: 0.1, angry: 1, glow: 0.5, shake: 0.4, aux: -0.9, flap: 0.5, fx: 0.02 };

const clips = {
  intro: clip(1.3, [[0, { ...crouch, sq: 0.2, blink: 1, aux: -1.3 }], [0.14, { ...crouch, aux: -1.2 }], [0.3, { y: 0.16, sq: -0.12, aux: 1.2, flap: 0.5, mouth: 1, wide: 1, fy: 0.04, fx: 0.03 }, 'out'], [0.44, { ...land, happy: 0, blush: 0, mouth: 0.4, angry: 0.6 }, 'in'], [0.58, { lean: -0.2, sq: -0.06, aux: 1, mouth: 1, angry: 0.8, wag: 1.5, shake: 0.4 }, 'back'], [0.82, { lean: -0.15, aux: 0.8, mouth: 0.8, angry: 0.8, wag: 1.2 }], [1, {}]]),
  attack: atk.slow, shoot: sht.slow,
  charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, hy: -0.05, glow: 1, shake: 1, mouth: 0.4, ear: 1, aux: -0.6 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, sq: 0.18 }], [0.2, hit, 'out'], [0.55, { hz: -0.01, lean: 0.12, angry: 0.6, blink: 0.4, aux2: -0.3 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, side: 0.3, fyL: 0, aux: 0.3 }, 'out'], [0.45, { down: 0.25, blink: 0.8, side: -0.3, flap: -0.6, mouth: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.035, sq: 0.1 }, 'out'], [1, ko]], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.3, twist: 0.5 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: clip(1.2, [[0, {}], [0.18, taunt(1), 'back'], [0.38, taunt(-1)], [0.58, taunt(1)], [0.78, taunt(-1)], [1, {}]]),
};
const fidgets = [
  // look around curiously
  clip(2.4, [[0, {}], [0.2, { hyaw: 0.9, hr: 0.25, wide: 0.6 }], [0.45, { hyaw: 0.9, hr: 0.25 }], [0.65, { hyaw: -0.8, hr: -0.2 }], [0.85, { hyaw: -0.8, hr: -0.2 }], [1, {}]]),
  // shake out the leaves
  clip(1.4, [[0, {}], [0.15, { side: 0.25, hr: 0.3, blink: 1, wag: 2, aux: 0.6 }], [0.3, { side: -0.25, hr: -0.3, blink: 1, wag: 2, aux: 0.6 }], [0.45, { side: 0.22, hr: 0.25, blink: 1, wag: 2, aux: 0.6 }], [0.6, { side: -0.18, hr: -0.2, blink: 1, wag: 1.5, aux: 0.4 }], [0.8, { happy: 1, mouth: 0.5 }], [1, {}]]),
  // stretch up toward the sun
  clip(2.2, [[0, {}], [0.3, { hy: 0.015, lean: -0.25, sq: -0.1, happy: 1, mouth: 0.5, aux: 1, flap: 0.4, blush: 0.6 }], [0.7, { hy: 0.015, lean: -0.25, side: 0.15, sq: -0.1, happy: 1, mouth: 0.4, aux: 1, flap: 0.4, blush: 0.6 }], [1, {}]]),
  // little hop in place
  clip(1.0, [[0, {}], [0.25, { hy: -0.03, sq: 0.12, aux: -0.4 }], [0.5, { y: 0.1, sq: -0.08, mouth: 0.7, aux: 0.8, fy: 0.03, happy: 1 }, 'out'], [0.72, { hy: -0.03, sq: 0.1, happy: 1 }, 'in'], [1, {}]]),
];

const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const PIV = new THREE.Vector3(0, 0.3, 0);

function rig(ctx) {
  const { B } = ctx;
  const legs = ['L', 'R'].map((s, i) => ({ s, sg: i ? -1 : 1, L: new Limb(B['thigh' + s], B['calf' + s], B['toe' + s], [0, 0, 1]) }));
  const lf = leaves.map((L) => ({ L, b: L.bones.map((n) => B[n]), sx: new Spring(90 + L.i * 12, 7, 0.5), sz: new Spring(90 + L.i * 10, 7, 0.5), sy: new Spring(100 + L.i * 9, 7, 0.5) }));
  const tgt = new THREE.Vector3(), rest = new THREE.Vector3(), q = new THREE.Quaternion();
  let wig = 0;
  return {
    pose({ o, t, dt, mv, bat, gait, vel, pivot }) {
      const dn = clamp(o.down, 0, 1), live = 1 - dn;
      const s = Math.sin(gait), co = Math.cos(gait), hop = Math.abs(co);
      // whole body
      pivot.position.set(o.x + Math.sin(t * 71) * o.shake * 0.005, o.y + hop * 0.035 * mv, o.z);
      pivot.rotation.set(o.tilt - dn * 0.35, o.spin + dn * 0.5, o.roll + dn * 1.15);
      const sq = clamp(o.sq + (0.03 - hop * 0.06) * mv, -0.25, 0.3) * 0.8;
      pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      pivotAbout(ctx, PIV); pivot.position.y += (1 - pivot.scale.y) * -PIV.y;

      const h = B.hips;
      h.position.set(h.userData.rest.x + o.hx + s * 0.012 * mv, h.userData.rest.y + o.hy - 0.012 * mv, h.userData.rest.z + o.hz);
      rot(h, clamp(o.lean * 0.75 + o.hp * 0.5, -0.5, 0.5) + 0.06 * mv, o.twist * 0.6 + clamp(o.hyaw * 0.5, -0.45, 0.45) + s * 0.12 * mv, o.side * 0.7 + o.hr * 0.6 + s * 0.16 * mv);
      const pf = 1 + o.puff * 0.05; h.scale.setScalar(pf);

      // leaves
      wig += dt * (2.2 + o.wag * 9 + o.ear * 10 + mv * 5);
      rot(B.crown, o.aux2 * 0.2 + o.fold * 0.3 - mv * 0.12, 0, -dn * 0.45);
      for (const F of lf) {
        const { L, b } = F, ph = L.i * 1.9;
        F.sx.v -= vel.x * dt * 9; F.sz.v -= vel.z * dt * 9; F.sy.v -= vel.y * dt * 9;
        const lx = F.sx.step(0, dt), lz = F.sz.step(0, dt), ly = F.sy.step(0, dt);
        const sway = Math.sin(t * 1.9 + ph) * 0.05 * live + Math.sin(wig + ph) * (0.16 * o.wag + 0.06 * o.ear + 0.07 * mv);
        const bob = Math.sin(t * 2.6 + ph * 1.3) * 0.035 * live + Math.sin(gait * 2 - 1 + ph * 0.3) * 0.08 * mv + Math.sin(wig * 1.3 + ph) * 0.08 * o.ear;
        let spread = -o.aux * 0.28 + o.flap * 0.28 - 0.04 * bat;
        spread = Math.max(spread, -0.22 + 0.1 * L.low);
        for (let j = 0; j < 3; j++) {
          const k = [0.8, 0.6, 0.6][j], lag = j ? Math.sin(wig + ph - j * 0.9) * (0.12 * o.wag + 0.05 * o.ear) + Math.sin(t * 1.9 + ph - j) * 0.04 * live : sway;
          const bn = b[j]; bn.quaternion.identity();
          const curl = (o.fold * 0.16 + Math.max(0, -o.flap) * 0.2) * j;
          turn(bn, L.lift, Math.max((spread + bob * (j ? 0.7 : 1) + ly * 0.8) * k, j ? -0.3 : -0.2 + 0.1 * L.low) - curl);
          turn(bn, AY, lag * k);
          turn(bn, AX, (lz * 0.8 + o.aux2 * 0.1) * k * (1 - 0.5 * L.low));
          turn(bn, AZ, -lx * 0.9 * k);
        }
      }

      for (const { s: n, sg, L } of legs) {
        const ph = sg > 0 ? s : -s, up = Math.max(0, sg > 0 ? co : -co);
        tgt.copy(L.rest);
        tgt.x += sg * o.fx; tgt.z += o['fz' + n] + ph * 0.075 * mv; tgt.y += Math.max(0, o['fy' + n]) + up * 0.06 * mv;
        tgt.z += Math.sin(t * 16 + sg) * 0.03 * o.beat;
        if (dn > 0) tgt.lerp(rest.set(sg * 0.14, 0.07, 0.06), dn);
        q.setFromAxisAngle(AX, -ph * 0.3 * mv * up - o['fy' + n] * 4);
        L.solve(tgt, q);
      }
    },
    post({ o }) { ground(ctx, smooth(0.2, 1, o.down)); },
  };
}

const def = {
  id: 'oddish', size: 1, height: 1.0, radius: 0.36, center: 0.48, res: 0.005, tris: 7000, floor: 0, skinSoft: 0.018, aoReach: 0.1,
  base: { c: 0x5b93c8, c2: 0x3d68aa, lo: 0.05, hi: 0.5 },
  colors: {
    leaf: { c: 0x6cc23e, c2: 0x2f8f3c },
    sheen: { c: 0xb4e46a, c2: 0x8ccf7a },
    rib: 0x1f6a34,
  },
  shiny: { base: { c: 0x6cbf4a, c2: 0x3f9a3e }, leaf: { c: 0xd6e83a, c2: 0x9cc42a }, sheen: { c: 0xf4fa9a, c2: 0xd8ec80 }, rib: 0x6f8f1c },
  line: 0x1c1a3a, outline: 0x1e2a3c, ao: 0xb0a8d0, glow: 0x9cff70,
  shade: { trans: 0.25, spec: 0.015 },
  build, surfaces, rig, glsl: bodyCode,
  anim: {
    plan: 'custom', fall: 'none', cadence: 13, energy: 1.2,
    battle: stance({ hy: -0.015, lean: 0.08, angry: 0.5, aux: 0.3, fzL: 0.03, fzR: -0.03, fx: 0.01 }),
    windup: stance(wind), strike: stance({ ...strike, y: 0 }),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
};
Object.defineProperty(def, 'glslFace', { get: faceCode });
export default mon(def);
