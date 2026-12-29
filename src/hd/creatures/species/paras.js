// Paras: a squat orange bug with heavy claws and two spotted mushrooms on its back.
import * as THREE from 'three';
import { mon, clip, action, stance, V, arr, v3, f, curve, keys, chainW, place, facing, Spring, Limb, turn, rot, ground, pivotAbout, clamp, smooth } from '../families/oddish.js';

// Palette slots (1-based in uPal).
const COL = { cap: 1, spot: 2, stem: 3, gill: 4, eye: 5, dark: 6, tooth: 7, seam: 8 };
const TAG = { body: 0.2, cap: 0.4, stem: 0.6, eye: 0.8, tooth: 1 };

// Shell plates from front to back: [center, radii].
const PLATES = [
  [[0, 0.32, 0.13], [0.29, 0.215, 0.22]],
  [[0, 0.325, -0.02], [0.305, 0.228, 0.2]],
  [[0, 0.312, -0.14], [0.282, 0.21, 0.18]],
  [[0, 0.29, -0.24], [0.228, 0.172, 0.15]],
  [[0, 0.265, -0.31], [0.15, 0.12, 0.1]],
];
const EYE = [0.172, 0.36, 0.292], EYEDIR = [0.55, 0.1, 1], EYER = 0.08;
const MOUTH = [0, 0.235, 0.33];
const MUSH = [0.15, 0.47, -0.09], MUSHUP = [0.6, 1, -0.1];
const SH = [0.21, 0.28, 0.15], EL = [0.31, 0.3, 0.21], WR = [0.35, 0.29, 0.27];
const CLAW = [[0.33, 0.35, 0.22], [0.36, 0.305, 0.29], [0.375, 0.24, 0.37], [0.37, 0.175, 0.44], [0.35, 0.125, 0.49], [0.325, 0.095, 0.525], [0.3, 0.085, 0.555]];
const LEGS = [
  { h: [0.21, 0.26, -0.03], k: [0.39, 0.31, 0.0], a: [0.455, 0.17, 0.03], t: [0.465, 0.005, 0.05] },
  { h: [0.2, 0.26, -0.16], k: [0.36, 0.3, -0.25], a: [0.42, 0.17, -0.3], t: [0.43, 0.005, -0.33] },
];
const mushM = place(MUSH, MUSHUP, 0.4);
const CAPY = 0.075;
const capM = mushM.clone().multiply(new THREE.Matrix4().makeTranslation(0, CAPY, 0));

function build(S) {
  S.bone('hips', 'root', [0, 0.28, -0.05]);
  S.bone('skull', 'hips', [0, 0.3, 0.06]);
  S.ball(...PLATES[0]);
  S.ball([0, 0.26, 0.16], [0.26, 0.14, 0.19], { k: 0.05 });
  // eye sockets
  S.both(() => S.ball([0.155, 0.352, 0.262], [0.088, 0.09, 0.07], { k: 0.025 }));
  // mouth recess and the snout above it
  S.carve(() => S.ball([0, 0.228, 0.355], [0.072, 0.052, 0.065]), 0.012);
  S.ball([0, 0.3, 0.345], [0.09, 0.05, 0.065], { k: 0.015 });

  S.on('hips');
  for (const P of PLATES.slice(1)) S.ball(...P, { k: 0.01 });
  S.ball([0, 0.23, -0.1], [0.23, 0.11, 0.24], { k: 0.04 });

  S.both(() => {
    S.bone('mushL', 'hips', MUSH);
    S.bone('capL', 'mushL', arr(new THREE.Vector3(0, CAPY, 0).applyMatrix4(mushM)));
    S.bone('shL', 'hips', SH); S.bone('elL', 'shL', EL); S.bone('clawL', 'elL', WR);
    S.bone('jawL', 'skull', [0.07, 0.235, 0.32]);
    LEGS.forEach((L, i) => { S.bone(`l${i}aL`, 'hips', L.h); S.bone(`l${i}bL`, `l${i}aL`, L.k); S.bone(`l${i}cL`, `l${i}bL`, L.a); });
  });
  S.mouth({ at: MOUTH, none: true });
}

const enc = (x) => x * 0.5 + 0.5;

// Fat oval body of the claw, then a short separate point.
function clawR(t) {
  const u = clamp(t / 0.84, 0, 1);
  const body = t < 0.84 ? 0.118 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.62) : 0;
  const tip = t > 0.55 ? 0.062 * Math.pow(clamp((1 - t) / 0.45, 0, 1), 0.75) : 0;
  const k = 0.02, h = Math.max(k - Math.abs(body - tip), 0) / k;
  return t <= 0 || t >= 1 ? 0 : Math.max(body, tip) + h * h * k * 0.25 * (tip > 0 && body > 0 ? 1 : 0);
}

function surfaces(X) {
  X.both((sg) => {
    const mw = (y) => { const k = smooth(0.0, CAPY, y); return [['mushL', 1 - k], ['capL', k + 1e-4]]; };
    X.lathe([[0.0, -0.05], [0.07, -0.04], [0.06, 0.02], [0.055, 0.06], [0.06, 0.1], [0, 0.11]], 14, mushM,
      (v, a, l) => ({ w: mw(l.y), tag: TAG.stem, ao: 0.5 + 0.3 * Math.sin(v * Math.PI) }), { nv: 10 });
    const R = 0.19;
    const prof = [[0, 0.0], [0.08, -0.012], [0.15, -0.032], [0.182, -0.024], [R, 0.0], [0.183, 0.055], [0.155, 0.115], [0.105, 0.158], [0.048, 0.178], [0, 0.181]];
    X.lathe(prof, 36, capM, (v, a, l) => ({ w: [['capL', 1]], tag: TAG.cap, tag2: sg > 0 ? 1 : 0, d: [enc(l.x / 0.2), enc(l.y / 0.2), enc(l.z / 0.2), v], ao: v < 0.3 ? 0.7 : 1 }), { nv: 26 });

    const q = facing(EYEDIR);
    X.ball(EYE, [EYER, EYER * 1.05, EYER * 0.62], 24, 16, (d) => ({ w: [['skull', 1]], tag: TAG.eye, tag2: sg > 0 ? 1 : 0, d: [enc(d.x), enc(d.y), enc(d.z)] }), q);

    // serrated mandibles
    for (let i = 0; i < 3; i++) {
      const y = 0.25 - i * 0.026 - (sg < 0 ? 0.006 : 0), len = [0.056, 0.064, 0.05][i], z = 0.36 - i * 0.011, x0 = 0.08 - i * 0.005;
      const c = curve([[x0 + 0.01, y + 0.004, z - 0.03], [x0 - 0.015, y, z], [x0 - len - 0.01, y - 0.01, z + 0.006]]);
      X.sweep(c, 8, 8, [0, 0, 1], (a, t) => { const r = 0.018 * Math.pow(1 - t, 0.55) * Math.min(1, t * 6 + 0.3); return [Math.cos(a) * r, Math.sin(a) * r * 0.75]; },
        (t) => ({ w: [['jawL', 1]], tag: TAG.tooth, ao: 0.7 + 0.3 * t }));
    }

    const arm = curve([[0.18, 0.28, 0.13], EL, WR, [0.365, 0.28, 0.3]]);
    X.sweep(arm, 12, 10, [0, 1, 0], (a, t) => { const r = keys([0.055, 0.06, 0.062, 0.05], t); return [Math.cos(a) * r, Math.sin(a) * r]; },
      (t) => ({ w: chainW(['shL', 'elL', 'clawL'], [0, 0.35, 0.75], t, 0.15), tag: TAG.body, ao: 0.6 + 0.3 * t }));

    const cl = curve(CLAW);
    X.sweep(cl, 22, 36, [1, 0.2, 0.3], (a, t) => {
      const r = clawR(t), ca = Math.cos(a), sa = Math.sin(a);
      return [ca * r * 1.05, sa * r * (sa > 0 ? 0.9 : 0.78)];
    }, (t) => ({ w: [['clawL', 1]], tag: TAG.body, tag2: 1, d: [t], ao: 0.75 + 0.25 * smooth(0, 0.3, t) }));

    LEGS.forEach((L, i) => {
      const pts = [V(L.h), V(L.k), V(L.a), V(L.t)];
      const names = [`l${i}aL`, `l${i}bL`, `l${i}cL`];
      const radii = [[0.04, 0.046, 0.04], [0.042, 0.042, 0.034], [0.037, 0.028, 0.008]];
      for (let j = 0; j < 3; j++) {
        const A = pts[j], B = pts[j + 1], d = B.clone().sub(A).normalize();
        const a0 = A.clone().addScaledVector(d, -0.035), b0 = j < 2 ? B.clone().addScaledVector(d, 0.035) : B.clone();
        const c = new THREE.LineCurve3(a0, b0), [r0, r1, r2] = radii[j];
        X.sweep(c, 10, 12, [0, 0, 1], (a, t) => {
          const e = 0.2, capA = t < e ? Math.sqrt(1 - (1 - t / e) ** 2) : 1, capB = j < 2 && t > 1 - e ? Math.sqrt(Math.max(0, 1 - (1 - (1 - t) / e) ** 2)) : 1;
          const r = keys([r0, r1, r2], t) * capA * capB * (t >= 1 ? 0 : 1);
          return [Math.cos(a) * r, Math.sin(a) * r];
        }, () => ({ w: [[names[j], 1]], tag: TAG.body, ao: j ? 0.95 : 0.75 }));
      }
    });
  });
}

const SPOTS = [[0.1, 0.95, 0.2, 0.3], [0.85, 0.45, 0.3, 0.36], [-0.7, 0.55, 0.45, 0.25], [0.1, 0.5, 0.86, 0.2], [-0.3, 0.45, -0.85, 0.32], [0.6, 0.4, -0.7, 0.2], [-0.95, 0.3, -0.2, 0.22], [0.55, 0.2, 0.8, 0.16], [-0.35, 0.25, 0.9, 0.15]];
const spotCode = SPOTS.map(([x, y, z, r], i) => `sd = min(sd, length(cd-${v3(arr(V([x, y, z]).normalize()))})-${f(r)}*(1.+.1*sin(cd.x*9.+cd.y*7.+${f(i * 2)})));`).join('\n');
const plateCode = PLATES.map(([c, r], i) => `float d${i} = segD(p, ${v3(c)}, ${v3(r)});`).join('\n');

const glslHead = /* glsl */`
float segD(vec3 p, vec3 c, vec3 r){ vec3 d=(p-c)/r; return (length(d)-1.)*min(r.x,min(r.y,r.z)); }
`;
const glsl = /* glsl */`
  vec3 skin = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y)); col = skin; gGlow = 0.;
  float tag = vAux.z;
  if (tag < .1) {
    ${plateCode}
    float sm = min(min(abs(d0-d1), abs(d1-d2)), min(abs(d2-d3), abs(d3-d4)));
    float upper = smoothstep(.2,.3,p.y);
    col = mix(col, uPal[${COL.seam}], (1.-smoothstep(.001,.008,sm))*.6*upper);
    col *= 1. - .1*(1.-smoothstep(0.,.04,sm))*upper;
    col = mix(col, uPal2[${COL.stem}]*vec3(1.,.85,.7), (1.-smoothstep(.15,.22,p.y))*.5);
    if (p.z > .15 && d0 < d1) {
      vec2 h = vec2(q.x, p.y);
      float dd = min(min(length(h-vec2(0.,.455)), length(h-vec2(.078,.44))), length(h-vec2(.046,.392)));
      col = mix(col, uPal[${COL.seam}], cFill(abs(dd-.0075)-.0026)*.85);
      col = mix(col, uPal[${COL.seam}], cFill(dd-.006)*.2);
    }
    float md = cEll(vec2(p.x, p.y-.228), vec2(.076,.054));
    float sn = segD(p, vec3(0.,.3,.345), vec3(.09,.05,.065));
    float mm = cFill(max(md, .004-sn))*step(.26,p.z);
    col = mix(col, uPal[${COL.dark}], mm); gIn = mm*.8;
    gSpec = .05*(1.-mm);
  } else if (tag < .3) {
    if (vAux.w > .5) { col = mix(col, uPal[${COL.seam}], smoothstep(.78,.84,vP0.x)*.35); }
    gSpec = .06;
  } else if (tag < .5) {
    vec3 l = vP0.xyz*2.-1.; float v = vP0.w;
    if (vAux.w < .5) l.z = -l.z;
    vec3 cd = normalize(l - vec3(0.,-.05,0.));
    float sd = 9.;
    ${spotCode}
    vec3 cc = mix(uPal2[${COL.cap}], uPal[${COL.cap}], smoothstep(0.,.8,l.y));
    cc = mix(cc, uPal[${COL.spot}], cFill(sd*.18));
    float ang = atan(l.z, l.x);
    vec3 gc = uPal[${COL.gill}]*(.85+.15*smoothstep(-.3,.3,sin(ang*28.)));
    float under = 1.-smoothstep(.3,.34,v);
    col = mix(cc, gc, under);
    gSpec = .12*(1.-under);
    gGlow = uFace.z*.5*cFill(sd*.18)*(1.-under);
  } else if (tag < .7) {
    col = uPal[${COL.stem}]; gSpec = 0.;
  } else if (tag < .9) {
    vec3 d = normalize(vP0.xyz*2.-1.);
    float blink=uEye.x, ang=uEye.y, hap=uEye.z, hurt=uEye.w;
    float sx = vAux.w > .5 ? 1. : -1.;
    vec2 e = d.xy;
    vec3 ec = mix(uPal2[${COL.eye}], uPal[${COL.eye}], smoothstep(-.9,.3,e.y));
    vec2 pc = vec2(-.1 + uEye2.x*sx*.12, -.02 + uEye2.y*.12);
    float pr = .63*(1.-uEye2.z*.3)*(1.-ang*.12);
    vec2 pp = e-pc;
    float pd = length(pp*vec2(1.05,.95))-pr;
    ec = mix(ec, vec3(.012,.012,.02), cFill(pd*.08));
    vec2 g = vec2(pp.x*sx, pp.y);
    float gl = max(cFill((length(g-vec2(-.28,.3))-.23)*.08), cFill((length(g-vec2(.28,-.3))-.09)*.08));
    ec = mix(ec, vec3(1.), gl);
    // lids
    float expr = smoothstep(.35,.6,max(hap,hurt));
    float lid = mix(1.2, -.15, blink) - ang*(.55 - .45*e.x)*(1.-blink);
    float low = mix(-1.2, -.15, blink) + ang*.15;
    float open = cFill(max(e.y-lid, low-e.y)*.08)*(1.-expr)*(1.-smoothstep(.9,1.,blink));
    open *= step(-.2, d.z);
    vec3 lc = skin;
    float edge = cFill((abs(e.y-lid)-.06)*.08)*step(lid,1.)*(1.-expr)*step(-.2,d.z)*(1.-smoothstep(.8,.9,blink));
    float closed = cFill((max(abs(e.y+.05+.2*(1.-e.x*e.x*1.6))-.09, abs(e.x)-.72))*.08)*smoothstep(.85,1.,blink)*(1.-expr);
    vec2 hp = e-vec2(0.,-.3);
    float happy = cFill(max(abs(length(hp)-.5)-.1, -hp.y)*.08)*smoothstep(.35,.6,hap);
    float hd = min(cSeg(e, vec2(.4,.4), vec2(-.35,0.)), cSeg(e, vec2(.4,-.4), vec2(-.35,0.)))-.1;
    lc = mix(lc, uLine, max(max(edge,closed), max(happy, cFill(hd*.08)*smoothstep(.35,.6,hurt)))*step(0.,d.z));
    col = mix(lc, ec, open); gEye = open; gGlint = gl*open; gSpec = .06*(1.-open);
  } else {
    col = uPal[${COL.tooth}]; gSpec = .05; gIn = .3;
  }`;

// ---------- animation ----------
// up: raise claws. fw: reach claws forward. bend: draw claws inward.
// aux: mushroom bounce. aux2: mushroom shake. wag: mandible chatter. ear: leg skitter.
const wind = { hz: -0.08, hy: -0.03, lean: -0.25, twist: -0.25, upR: 1.0, fwR: -0.3, upL: 0.3, fwL: 0.2, bend: -0.3, angry: 1, wag: 1, aux: -0.5 };
const strike = { hz: 0.14, hy: -0.02, lean: 0.2, twist: 0.3, upR: 0.4, fwR: 1.2, bend: 0.3, upL: 0.2, fwL: -0.3, angry: 1, wag: 1, aux: 1 };
const inhale = { hz: -0.06, hy: -0.04, lean: -0.2, sq: 0.08, up: 0.3, fw: -0.2, angry: 0.7, aux: -1, glow: 0.5 };
const exhale = { hz: 0.06, hy: 0.02, lean: 0.15, sq: -0.06, up: 0.6, fw: 0.3, bend: -0.4, angry: 1, aux: 1.2, aux2: 1, glow: 0.8, shake: 0.4, wag: 1 };
const atk = action(0.75, 0.55, wind, strike, { ...strike, hz: 0.1, upL: 0.6, fwL: 0.8, fwR: 0.7, bend: 0.15, twist: 0.05, aux: 0.2 });
const sht = action(1.0, 0.8, inhale, exhale, { ...exhale, hz: 0.04, aux: 0.6, shake: 0.3 }, [0.28, 0.4, 0.78]);
const hit = { z: -0.08, hz: -0.04, lean: -0.35, hr: 0.2, sq: 0.1, up: 0.8, fw: 0.2, bend: -0.5, hurt: 1, aux: 1, aux2: 1 };
const land = { hy: -0.04, sq: 0.12, up: 0.4, happy: 1, aux: -0.6, wag: 1 };
const cheer = { y: 0.16, sq: -0.08, lean: -0.15, up: 1.1, bend: -0.6, happy: 1, aux: 1, aux2: 1, wag: 1, ear: 1 };
const ko = { down: 1, blink: 1, up: 0.35, bend: -0.5, fw: 0.3, aux: -0.8 };
const crouch = { hy: -0.05, sq: 0.12, lean: 0.15, up: 0.25, bend: 0.4, aux: -0.6 };
const guard = { hy: -0.05, sq: 0.08, lean: 0.12, up: 0.35, fw: 0.6, bend: 1.0, angry: 0.8, blink: 0.3, aux: -0.5 };
const charge = { hy: -0.05, sq: 0.08, lean: 0.1, up: 0.4, bend: 0.2, angry: 1, glow: 0.5, shake: 0.4, aux: -0.6, aux2: 0.5 };
const roar = { hy: 0.02, lean: -0.25, up: 1.2, bend: -0.4, angry: 0.9, wag: 1.5, aux: 1, aux2: 0.8 };
const taunt = (s) => ({ side: 0.25 * s, twist: 0.3 * s, upL: s > 0 ? 1.2 : 0.4, upR: s > 0 ? 0.4 : 1.2, fw: 0.4, bend: -0.2, angry: 0.6, wag: 1.5, aux2: 0.6 });

const clips = {
  intro: clip(1.3, [[0, { ...crouch, blink: 1 }], [0.14, { ...crouch, wide: 1 }], [0.3, { y: 0.12, sq: -0.08, up: 1, bend: -0.4, wide: 1, aux: 1.2, ear: 1 }, 'out'], [0.44, { ...crouch, angry: 0.8 }, 'in'], [0.58, { ...roar, shake: 0.5 }, 'back'], [0.82, roar], [1, {}]]),
  attack: atk.slow, shoot: sht.slow,
  charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, glow: 1, shake: 1, aux: 0.6, aux2: 1.2, up: 0.5 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, sq: 0.15 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, angry: 0.6, up: 0.2, aux: -0.4 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, side: 0.3 }, 'out'], [0.45, { down: 0.3, blink: 0.8, side: -0.3, up: 0.3, aux: -0.4 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03, sq: 0.08 }, 'out'], [1, ko]], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, twist: 0.4 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: clip(1.2, [[0, {}], [0.18, taunt(1), 'back'], [0.38, taunt(-1)], [0.58, taunt(1)], [0.78, taunt(-1)], [1, {}]]),
};
const fidgets = [
  clip(2.2, [[0, {}], [0.2, { twist: 0.5, hyaw: 0.6, wide: 0.5 }], [0.45, { twist: 0.5, hyaw: 0.6 }], [0.65, { twist: -0.5, hyaw: -0.6 }], [0.85, { twist: -0.5, hyaw: -0.6 }], [1, {}]]),
  // groom with one claw
  clip(2.0, [[0, {}], [0.25, { upR: 0.75, fwR: 0.3, bend: 1.3, hr: 0.2, wag: 1 }], [0.4, { upR: 0.6, fwR: 0.4, bend: 1.3, hr: 0.2, wag: 1 }], [0.55, { upR: 0.8, fwR: 0.3, bend: 1.3, hr: 0.2, wag: 1 }], [0.7, { upR: 0.6, fwR: 0.4, bend: 1.3, hr: 0.2, wag: 1 }], [1, {}]]),
  // shake the mushrooms
  clip(1.4, [[0, {}], [0.2, { side: 0.3, blink: 1, aux2: 1.5, aux: 0.6 }], [0.4, { side: -0.3, blink: 1, aux2: 1.5, aux: 0.6 }], [0.6, { side: 0.25, blink: 1, aux2: 1.5, aux: 0.4 }], [0.8, { side: -0.1, aux2: 0.5 }], [1, {}]]),
  // skitter in place
  clip(1.2, [[0, {}], [0.2, { ear: 1, hy: 0.02, up: 0.4, wag: 1, wide: 0.6 }], [0.8, { ear: 1, hy: 0.02, up: 0.4, wag: 1 }], [1, {}]]),
];

const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const PIV = new THREE.Vector3(0, 0.28, 0);

function rig(ctx) {
  const { B } = ctx;
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1;
    return {
      s, sg, sh: B['sh' + s], el: B['el' + s], claw: B['claw' + s], jaw: B['jaw' + s], mush: B['mush' + s], cap: B['cap' + s],
      legs: LEGS.map((_, j) => ({ L: new Limb(B[`l${j}a${s}`], B[`l${j}b${s}`], B[`l${j}c${s}`]), ph: (j + i) % 2 ? Math.PI : 0 })),
      sx: new Spring(140 + i * 20, 8), sz: new Spring(140 + i * 15, 8), sy: new Spring(160 + i * 20, 9, 1.5),
    };
  });
  const tgt = new THREE.Vector3(), tmp = new THREE.Vector3(), q = new THREE.Quaternion();
  let chat = 0;
  return {
    pose({ o, t, dt, mv, bat, gait, vel, pivot }) {
      const dn = clamp(o.down, 0, 1), live = 1 - dn;
      const s = Math.sin(gait), co = Math.cos(gait);
      pivot.position.set(o.x + Math.sin(t * 71) * o.shake * 0.005, o.y, o.z);
      pivot.rotation.set(o.tilt + dn * 0.08, o.spin, o.roll + dn * 0.15);
      const sq = clamp(o.sq, -0.25, 0.3) * 0.7;
      pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      pivotAbout(ctx, PIV); pivot.position.y -= (1 - pivot.scale.y) * PIV.y;

      const h = B.hips, r = h.userData.rest;
      h.position.set(r.x + o.hx, r.y + o.hy + Math.abs(co) * 0.015 * mv - dn * 0.1, r.z + o.hz);
      rot(h, clamp(o.lean * 0.6, -0.3, 0.25), o.twist * 0.5 + s * 0.06 * mv, o.side * 0.5 + s * 0.05 * mv);
      rot(B.skull, clamp(o.hp * 0.4, -0.15, 0.15), clamp(o.hyaw * 0.3, -0.25, 0.25), o.hr * 0.4);
      chat += dt * (6 + o.wag * 18);

      for (const S of sides) {
        const { sg } = S, ph = sg > 0 ? 0 : 1.7;
        // claws
        const idle = Math.sin(t * 2.2 + ph) * 0.06 * live + Math.sin(t * 7 + ph) * 0.08 * bat * live;
        const walk = s * sg * 0.12 * mv;
        const up = o['up' + S.s] + idle + 0.3 * mv + walk, fw = o['fw' + S.s], bend = o.bend;
        S.sh.quaternion.identity();
        turn(S.sh, AX, -up * 0.6 - fw * 0.3);
        turn(S.sh, AY, -sg * (bend * 0.35 - Math.max(up, 0) * 0.12));
        turn(S.sh, AZ, sg * (up * 0.3));
        S.sh.position.z += fw * 0.05; S.sh.position.y += Math.max(up, 0) * 0.03;
        rot(S.el, -fw * 0.25 - up * 0.15, -sg * bend * 0.2, 0);
        rot(S.claw, -up * 0.15 + Math.sin(t * 2.2 + ph - 0.8) * 0.05 * live, -sg * bend * 0.15, 0);
        // mandibles
        const ch = (0.5 + 0.5 * Math.sin(chat + ph * 0.3)) * (0.25 + o.wag) * live;
        rot(S.jaw, 0, sg * ch * 0.25, 0);
        // mushrooms
        S.sx.v -= vel.x * dt * 10; S.sz.v -= vel.z * dt * 10;
        const bx = S.sx.step(0, dt), bz = S.sz.step(0, dt), by = S.sy.step(o.aux, dt);
        const shake = Math.sin(t * 30 + ph) * 0.12 * o.aux2;
        const sway = Math.sin(t * 2 + ph) * 0.04 * live + Math.sin(gait + ph) * 0.08 * mv;
        rot(S.mush, bz * 0.6 + shake * 0.5, 0, -bx * 0.6 + sway + shake - sg * dn * 0.25);
        rot(S.cap, bz * 0.5, 0, -bx * 0.5 + shake);
        const k = clamp(by, -1.2, 1.4) * 0.1;
        S.cap.scale.set(1 - k * 0.6, 1 + k, 1 - k * 0.6);
        // legs
        for (const { L, ph: lp } of S.legs) {
          const g = gait + lp, sk = t * 22 + lp;
          tgt.copy(L.rest);
          tgt.z += Math.sin(g) * 0.08 * mv + o.hz * 0.3; tgt.y += Math.max(0, Math.cos(g)) * 0.07 * mv;
          tgt.y += Math.max(0, Math.sin(sk)) * 0.06 * o.ear; tgt.z += Math.cos(sk) * 0.03 * o.ear;
          if (dn > 0) tgt.lerp(tmp.set(L.rest.x * 1.12, L.rest.y - 0.04 - sg * 0.06, L.rest.z * 1.05), dn);
          q.setFromAxisAngle(AZ, sg * dn * 0.7);
          L.solve(tgt, q);
        }
      }
    },
    post({ o }) { ground(ctx, smooth(0.3, 1, o.down)); },
  };
}

export default mon({
  id: 'paras', size: 0.95, height: 0.735, radius: 0.52, center: 0.36, mouthBone: 'skull',
  res: 0.006, tris: 8000, skinSoft: 0.03, aoReach: 0.14,
  base: { c: 0xf47a34, c2: 0xe05a26, lo: 0.1, hi: 0.55 },
  colors: {
    cap: { c: 0xe8344a, c2: 0xc01e3c }, spot: 0xffc83a, stem: { c: 0xf6e6c8, c2: 0xf0c8a0 }, gill: 0xd8b48c,
    eye: { c: 0xeef4fc, c2: 0xa8bcdc }, dark: 0x2a1014, tooth: 0xfff8ec, seam: 0xa83a1c,
  },
  shiny: { base: { c: 0xf68a44, c2: 0xe46c34 }, cap: { c: 0xf48aa0, c2: 0xdc6a88 }, spot: 0xfff23a, seam: 0xb0482a },
  line: 0x4a1a10, outline: 0x5a2014, ao: 0xd0a0a0, glow: 0xffe070,
  build, surfaces, rig, glsl, glslHead,
  anim: {
    plan: 'custom', fall: 'none', cadence: 16,
    battle: stance({ hy: -0.02, lean: 0.08, up: 0.35, fw: 0.2, angry: 0.5, wag: 0.4 }),
    windup: stance(wind), strike: stance(strike),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
});
