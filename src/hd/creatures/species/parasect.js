// Parasect: a hollow-eyed crab-like bug swallowed by one great bell-shaped mushroom.
import * as THREE from 'three';
import { mon, clip, action, stance, V, arr, f, curve, keys, chainW, facing, Spring, Limb, turn, rot, ground, pivotAbout, clamp, smooth, AX, AY, AZ, TAU, enc, tube, segment, GLSL_HEAD } from '../families/vileplume.js';

const COL = { cap: 1, spot: 2, gill: 3, eye: 4, dark: 5, seam: 6, leg: 7 };
const TAG = { body: 0.2, leg: 0.4, cap: 0.6, eye: 0.8 };

const EYE = [0.082, 0.435, 0.375], EYEDIR = [0.3, 0.1, 1], EYER = 0.066;
const SNOUT = [[0, 0.36, 0.3], [0.175, 0.095, 0.125]];
const SH = [0.17, 0.37, 0.2], EL = [0.27, 0.41, 0.27], WR = [0.32, 0.42, 0.33];
const CLAW = [[0.29, 0.5, 0.27], [0.335, 0.45, 0.33], [0.375, 0.36, 0.4], [0.385, 0.26, 0.455], [0.372, 0.17, 0.5], [0.345, 0.1, 0.53], [0.315, 0.05, 0.55]];
const LEGS = [
  { h: [0.17, 0.36, 0.06], k: [0.36, 0.38, 0.14], a: [0.5, 0.25, 0.2], t: [0.49, 0.08, 0.21], e: [0.43, 0.008, 0.25] },
  { h: [0.17, 0.36, -0.12], k: [0.36, 0.38, -0.22], a: [0.5, 0.25, -0.31], t: [0.49, 0.08, -0.34], e: [0.44, 0.008, -0.31] },
];

// Cap profile: [r, y] from the middle of the underside, around the brim, up to the apex.
const CAPC = new THREE.Vector3(0, 0.47, -0.03);
const UNDER = [[0, 0.07], [0.15, 0.065], [0.3, 0.035], [0.43, -0.025], [0.48, -0.048]];
const OVER = [[0.48, -0.048], [0.51, -0.035], [0.518, -0.005], [0.5, 0.035], [0.45, 0.08], [0.39, 0.13], [0.335, 0.195], [0.29, 0.27], [0.245, 0.35], [0.195, 0.425], [0.135, 0.485], [0.065, 0.518], [0, 0.527]];
const capCurve = new THREE.CatmullRomCurve3([...UNDER, ...OVER.slice(1)].map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
const RIMV = (UNDER.length - 1) / (UNDER.length + OVER.length - 2);

function capPoint(r, y, a) {
  // a = 0 faces front. The brim lifts over the eyes and the apex leans back and aside.
  const front = Math.cos(a), brim = 1 - smooth(0.0, 0.32, y), top = smooth(0.05, 0.53, y);
  const wob = 1 + 0.035 * Math.sin(a * 3 + 0.7) * brim + 0.018 * Math.sin(a * 5 + 2) * brim;
  const rr = r * wob;
  const lift = (0.085 * Math.max(front, 0) ** 2 - 0.04 * Math.max(-front, 0) + 0.015 * Math.sin(a * 4 + 1)) * brim * smooth(0.1, 0.45, r);
  return new THREE.Vector3(CAPC.x + Math.sin(a) * rr * 1.04 + 0.05 * top * top, CAPC.y + y + lift, CAPC.z + front * rr * 0.96 - 0.08 * top);
}

function build(S) {
  S.bone('hips', 'root', [0, 0.34, -0.05]);
  S.ball([0, 0.4, -0.06], [0.25, 0.14, 0.3]);
  S.ball([0, 0.36, -0.22], [0.2, 0.1, 0.16], { k: 0.02 });
  S.ball([0, 0.345, 0.08], [0.22, 0.1, 0.2], { k: 0.03 });
  S.bone('skull', 'hips', [0, 0.38, 0.15]);
  S.ball([0, 0.42, 0.2], [0.2, 0.12, 0.16], { k: 0.04 });
  S.ball(...SNOUT, { k: 0.03 });
  S.ball([0, 0.305, 0.275], [0.13, 0.055, 0.1], { k: 0.03 });
  S.bone('cap', 'hips', arr(CAPC));
  S.bone('capTop', 'cap', arr(capPoint(0, 0.25, 0)));
  S.both(() => {
    S.bone('shL', 'hips', SH); S.bone('elL', 'shL', EL); S.bone('clawL', 'elL', WR);
    LEGS.forEach((L, i) => { S.bone(`l${i}aL`, 'hips', L.h); S.bone(`l${i}bL`, `l${i}aL`, L.k); S.bone(`l${i}cL`, `l${i}bL`, L.a); });
  });
  S.mouth({ at: [0, 0.335, 0.42], none: true });
}

function clawR(t) {
  if (t <= 0 || t >= 1) return 0;
  const u = clamp(t / 0.84, 0, 1);
  const body = t < 0.84 ? 0.132 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.78)), 0.6) : 0;
  const tip = t > 0.5 ? 0.1 * Math.pow(clamp((1 - t) / 0.5, 0, 1), 0.9) : 0;
  const k = 0.02, h = Math.max(k - Math.abs(body - tip), 0) / k;
  return Math.max(body, tip) + (tip > 0 && body > 0 ? h * h * k * 0.25 : 0);
}

// Arc length along the outer profile, used to lay out the spots.
const outer = new THREE.CatmullRomCurve3(OVER.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
const OLEN = outer.getLength();
function outerV(r, y) {
  let best = 0, bd = 1e9;
  for (let i = 0; i <= 400; i++) { const q = outer.getPointAt(i / 400), d = (q.x - r) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; best = i / 400; } }
  return best;
}

function surfaces(X) {
  const nu = 52, rows = [];
  for (let j = 0; j <= 6; j++) rows.push((j / 6) * RIMV);
  for (let j = 1; j <= 30; j++) rows.push(RIMV + (j / 30) * (1 - RIMV));
  const prof = rows.map((v, j) => { const q = capCurve.getPoint(v); return { r: Math.max(0, q.x), y: q.y, s: j < 6 ? -1 : outerV(q.x, q.y) }; });
  X.grid(nu, rows.length - 1, (u, v, i, j) => {
    const a = u * TAU, P = prof[j], p = capPoint(P.r, P.y, a);
    const w = chainW(['cap', 'capTop'], [0, 0.25], P.y, 0.15);
    const under = j < 6;
    return { p, w, tag: TAG.cap, d: [enc(Math.sin(a)), enc(Math.cos(a)), under ? 0 : 0.1 + 0.9 * P.s, P.r / 0.6], ao: under ? 0.55 + 0.3 * (j / 6) : 0.85 + 0.15 * smooth(0, 0.1, P.s) };
  }, { wrap: true });

  X.both((sg) => {
    X.ball(EYE, [EYER, EYER * 1.02, EYER * 0.85], 28, 18, (d) => ({ w: [['skull', 1]], tag: TAG.eye, tag2: sg > 0 ? 1 : 0, d: [enc(d.x), enc(d.y), enc(d.z)] }), facing(EYEDIR));

    const arm = curve([[0.1, 0.37, 0.13], SH, EL, WR, [0.35, 0.4, 0.37]]);
    tube(X, arm, 10, 10, [0, 1, 0], (t) => keys([0.04, 0.044, 0.045, 0.05], t),
      (t) => ({ w: chainW(['shL', 'elL', 'clawL'], [0, 0.6, 0.85], t, 0.12), tag: TAG.body, ao: 0.55 + 0.3 * t }), { cap1: 0, nc: 2 });

    X.sweep(curve(CLAW), 22, 30, [0.7, 0.3, 0.8], (a, t) => {
      const r = clawR(t), ca = Math.cos(a), sa = Math.sin(a);
      return [ca * r * 1.05, sa * r * (sa > 0 ? 0.85 : 0.72)];
    }, (t, a) => ({ w: [['clawL', 1]], tag: TAG.body, tag2: 1, d: [t, enc(Math.sin(a))], ao: 0.7 + 0.3 * smooth(0, 0.3, t) }));

    LEGS.forEach((L, i) => {
      const at = (k) => (t) => ({ tag: TAG.leg, ao: k ? 0.95 : 0.6 + 0.3 * t });
      segment(X, L.h, L.k, [0.03, 0.028, 0.026], `l${i}aL`, at(0), { nu: 10, nv: 3, nc: 2 });
      segment(X, L.k, L.a, [0.028, 0.03, 0.026], `l${i}bL`, at(0.5), { nu: 10, nv: 3, nc: 2 });
      const c = curve([L.a, V(L.a).lerp(V(L.t), 0.5), L.t, V(L.t).lerp(V(L.e), 0.5), L.e]);
      tube(X, c, 10, 10, [0, 0, 1], (t) => keys([0.028, 0.025, 0.022, 0.018, 0.006], t), () => ({ w: [[`l${i}cL`, 1]], tag: TAG.leg, ao: 0.95 }), { cap1: 0.5, nc: 2 });
    });
  });
}

// [angle, position up the cap 0..1, half length, half height, tilt]
const SPOTS = [
  [0.1, 0.36, 0.06, 0.038, 0.1], [-0.6, 0.6, 0.035, 0.03, -0.2], [0.4, 0.72, 0.03, 0.03, 0.15], [0.85, 0.5, 0.055, 0.028, -0.25],
  [-0.7, 0.22, 0.06, 0.034, 0.05], [0.85, 0.2, 0.045, 0.032, -0.1], [-0.3, 0.86, 0.025, 0.028, 0], [1.55, 0.34, 0.065, 0.036, 0.15],
  [1.7, 0.68, 0.03, 0.028, 0.2], [2.2, 0.17, 0.05, 0.032, 0], [2.4, 0.5, 0.045, 0.034, -0.2], [3.05, 0.32, 0.07, 0.038, 0.1],
  [3.2, 0.7, 0.035, 0.03, -0.1], [3.75, 0.17, 0.045, 0.03, 0.1], [4.05, 0.48, 0.055, 0.034, 0.2], [4.7, 0.28, 0.06, 0.036, -0.1],
  [4.9, 0.7, 0.025, 0.028, 0], [5.1, 0.12, 0.03, 0.024, 0], [1.3, 0.88, 0.015, 0.022, 0], [5.25, 0.42, 0.02, 0.026, 0.3], [2.6, 0.88, 0.015, 0.022, 0],
  [1.25, 0.12, 0.025, 0.02, 0],
];
const spotCode = SPOTS.map(([a, s, l, h, tl]) => {
  const r = outer.getPointAt(s).x;
  return `{ float da = mod(ang-(${f(a)})+3.14159, 6.28318)-3.14159; vec2 sp = cRot(${f(tl)})*vec2(da*${f(r)}, (s-${f(s)})*${f(OLEN)}); sp.x -= clamp(sp.x, -${f(l)}, ${f(l)}); sd = min(sd, length(sp)-${f(h)}); }`;
}).join('\n');

const glslHead = GLSL_HEAD + /* glsl */`
float segD(vec3 p, vec3 c, vec3 r){ vec3 d=(p-c)/r; return (length(d)-1.)*min(r.x,min(r.y,r.z)); }
`;
const glsl = /* glsl */`
  vec3 skin = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y)); col = skin; gGlow = 0.; gSpec = .03;
  float tag = vAux.z;
  if (tag < .1) {
    col *= mix(1., .7, smoothstep(.4,.52,p.y));
    // shell seams
    float d0 = segD(p, vec3(0.,.4,-.06), vec3(.25,.14,.3)), d1 = segD(p, vec3(0.,.36,-.22), vec3(.2,.1,.16)), d2 = segD(p, vec3(0.,.345,.08), vec3(.22,.1,.2));
    float sm = min(abs(d0-d1), abs(d0-d2));
    col = mix(col, uPal[${COL.seam}], (1.-smoothstep(.001,.007,sm))*.5*(1.-smoothstep(.1,.2,p.z)));
    if (p.z > .24) {
      // wide mouth line across the snout
      float x = p.x/.14, ax = abs(x);
      float y = .33 + .035*x*x;
      float op = uFace.x;
      float gap = .026*op*sqrt(max(1.-x*x*1.3,0.));
      float d = max(abs(p.y-y+gap*.5)-gap*.5-.004*(1.-.6*ax*ax), (ax-1.)*.15);
      float m = cFill(d)*smoothstep(.26,.31,p.z);
      col = mix(col, mix(uPal[${COL.seam}]*.8, uPal[${COL.dark}], smoothstep(0.,.3,op)), m*.9); gIn = m*.6;
    }
  } else if (tag < .3) {
    if (vAux.w > .5) {
      float t = vP0.x, n = vP0.y*2.-1.;
      col = mix(col, uPal[${COL.seam}], smoothstep(.78,.84,t)*.3);
      col = mix(col, uPal[${COL.seam}], (1.-smoothstep(-.9,-.3,n))*.18);
    }
    gSpec = .04;
  } else if (tag < .5) {
    col = mix(uPal2[${COL.leg}], uPal[${COL.leg}], smoothstep(0.,.35,p.y));
  } else if (tag < .7) {
    vec2 dir = vP0.xy*2.-1.; float ang = atan(dir.x, dir.y); float s = (vP0.z-.1)/.9, r = vP0.w*.6;
    float sd = 9.;
    ${spotCode}
    vec3 cc = mix(uPal2[${COL.cap}], uPal[${COL.cap}], smoothstep(0.,.7,s));
    float spot = cFill(sd);
    cc = mix(cc, uPal[${COL.spot}], spot);
    // tiny pores beside the eyes
    float pore = 1e3;
    for (int i = 0; i < 3; i++) { float fi = float(i); vec2 pp = vec2((abs(ang)-.36-fi*.035)*.48, (s-.1-.012*mod(fi,2.))*${f(OLEN)}); pore = min(pore, length(pp)-.0045); }
    cc = mix(cc, uPal2[${COL.cap}]*.45, cFill(pore)*.8);
    vec3 gc = mix(uPal2[${COL.gill}], uPal[${COL.gill}], smoothstep(.1,.5,r))*(.88+.12*smoothstep(-.3,.3,sin(ang*48.)));
    float under = 1.-smoothstep(.04,.09,vP0.z);
    col = mix(cc, gc, under);
    gSpec = .035*(1.-under); gIn = under*.3;
    gGlow = uFace.z*.55*spot*(1.-under);
  } else {
    vec3 d = normalize(vP0.xyz*2.-1.);
    float blink=uEye.x, ang=uEye.y, hap=uEye.z, hurt=uEye.w;
    float sx = vAux.w > .5 ? 1. : -1.;
    vec2 e = d.xy;
    vec3 ec = mix(uPal2[${COL.eye}], uPal[${COL.eye}], smoothstep(-.9,.2,e.y));
    float gl = cFill((length(vec2(e.x*sx, e.y)-vec2(-.3,.35))-.2)*.07);
    float expr = step(.5,max(hap,hurt));
    float lid = mix(1.2, -.15, blink) - ang*(.45 - .4*e.x)*(1.-blink);
    float low = mix(-1.2, -.15, blink) + ang*.1;
    float open = cFill(max(e.y-lid, low-e.y)*.07)*(1.-expr)*(1.-smoothstep(.9,1.,blink))*step(-.3, d.z);
    float edge = cFill((abs(e.y-lid)-.06)*.07)*step(lid,1.)*(1.-expr)*step(-.2,d.z)*(1.-smoothstep(.8,.9,blink));
    float closed = cFill((max(abs(e.y+.05+.2*(1.-e.x*e.x*1.6))-.09, abs(e.x)-.72))*.07)*smoothstep(.85,1.,blink)*(1.-expr);
    vec2 hp = e-vec2(0.,-.3);
    float happy = cFill(max(abs(length(hp)-.5)-.1, -hp.y)*.07)*step(.5,hap);
    float hd = min(cSeg(e, vec2(.4,.4), vec2(-.35,0.)), cSeg(e, vec2(.4,-.4), vec2(-.35,0.)))-.1;
    vec3 lc = mix(skin, uLine, max(max(edge,closed), max(happy, cFill(hd*.07)*step(.5,hurt)*(1.-step(.5,hap))))*step(0.,d.z));
    col = mix(lc, ec, open); gEye = open; gGlint = gl*open*.6; gSpec = .06*(1.-open);
  }`;

// ---------- animation ----------
// up: raise claws. fw: reach claws forward. bend: draw claws inward. fold: draw in the right claw only.
// aux: cap bounce. aux2: cap shake. tLift: cap tips back. ear: leg skitter.
const wind = { hz: -0.08, hy: -0.03, lean: -0.22, twist: -0.3, upR: 0.9, fwR: -0.3, upL: 0.15, fwL: 0.2, bend: -0.3, angry: 1, mouth: 0.5, aux: -0.5 };
const strike = { hz: 0.14, hy: -0.03, lean: 0.2, twist: 0.3, upR: 0.25, fwR: 1.2, bend: 0.3, upL: 0.1, fwL: -0.3, angry: 1, mouth: 1, aux: 1 };
const inhale = { hz: -0.06, hy: -0.05, lean: -0.2, sq: 0.08, up: 0.1, fw: -0.2, bend: -0.3, angry: 0.7, aux: -1, glow: 0.5, tLift: 0.5 };
const exhale = { hz: 0.06, hy: 0.03, lean: 0.12, sq: -0.06, up: 0.5, fw: 0.1, bend: -0.6, angry: 1, mouth: 1, aux: 1.3, aux2: 1, glow: 0.8, shake: 0.4 };
const atk = action(0.8, 0.6, wind, strike, { ...strike, hz: 0.1, upL: 0.3, fwL: 1.0, fwR: 0.7, bend: 0.2, twist: -0.1, aux: 0.2 });
const sht = action(1.05, 0.8, inhale, exhale, { ...exhale, hz: 0.04, aux: 0.6, shake: 0.3 }, [0.28, 0.4, 0.78]);
const hit = { z: -0.08, hz: -0.04, lean: -0.3, hr: 0.2, sq: 0.1, up: 0.6, fw: -0.2, bend: -0.7, hurt: 1, mouth: 0.8, aux: 1, aux2: 1 };
const land = { hy: -0.05, sq: 0.1, up: 0.4, happy: 1, mouth: 0.5, aux: -0.7 };
const cheer = { y: 0.14, sq: -0.07, lean: -0.15, up: 1.0, bend: -0.6, happy: 1, mouth: 1, aux: 1, aux2: 0.6, ear: 1 };
const ko = { down: 1, blink: 1, up: 0.2, bend: -0.5, fw: 0.3, aux: -0.8, mouth: 0.3 };
const crouch = { hy: -0.06, sq: 0.1, lean: 0.15, up: 0.25, bend: 0.4, aux: -0.6 };
const guard = { hy: -0.06, sq: 0.08, lean: 0.12, up: 0.2, fw: 0.7, bend: 0.8, angry: 0.8, blink: 0.3, aux: -0.5, tLift: -0.6 };
const charge = { hy: -0.06, sq: 0.08, lean: 0.1, up: 0.2, bend: -0.2, angry: 1, glow: 0.5, shake: 0.4, aux: -0.7, aux2: 0.5 };
const roar = { hy: 0.03, lean: -0.22, up: 1.0, bend: -0.4, angry: 0.9, mouth: 1, aux: 1, aux2: 0.7, tLift: 0.5 };
const taunt = (s) => ({ side: 0.25 * s, twist: 0.3 * s, upL: s > 0 ? 1.0 : 0.2, upR: s > 0 ? 0.2 : 1.0, fw: 0.3, bend: -0.4, angry: 0.6, mouth: 0.6, aux2: 0.5 });

const clips = {
  intro: clip(1.4, [[0, { ...crouch, blink: 1 }], [0.14, { ...crouch, wide: 1 }], [0.3, { y: 0.1, sq: -0.07, up: 0.9, bend: -0.4, wide: 1, aux: 1.2, ear: 1 }, 'out'], [0.44, { ...crouch, angry: 0.8 }, 'in'], [0.58, { ...roar, shake: 0.5 }, 'back'], [0.82, roar], [1, {}]]),
  attack: atk.slow, shoot: sht.slow,
  charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, glow: 1, shake: 1, aux: 0.8, aux2: 1.2, up: 0.35, mouth: 0.5 }], [1, {}]]),
  hit: clip(0.6, [[0, { ...hit, sq: 0.14 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, angry: 0.6, up: 0.2, aux: -0.4 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, side: 0.3 }, 'out'], [0.45, { down: 0.3, blink: 0.8, side: -0.3, up: 0.3, aux: -0.4 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03, sq: 0.08 }, 'out'], [1, ko]], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]),
  happy: clip(1.5, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, twist: 0.4 }, 'out'], [0.8, land, 'in'], [1, {}]]),
  taunt: clip(1.2, [[0, {}], [0.18, taunt(1), 'back'], [0.38, taunt(-1)], [0.58, taunt(1)], [0.78, taunt(-1)], [1, {}]]),
};
const fidgets = [
  clip(2.6, [[0, {}], [0.2, { twist: 0.4, hyaw: 0.6, fw: 0.2 }], [0.45, { twist: 0.4, hyaw: 0.6, fw: 0.2 }], [0.65, { twist: -0.4, hyaw: -0.6, fw: 0.2 }], [0.85, { twist: -0.4, hyaw: -0.6, fw: 0.2 }], [1, {}]]),
  clip(2.0, [[0, {}], [0.25, { upR: 0.35, fwR: 0.4, fold: 0.7, hr: 0.2, mouth: 0.6 }], [0.4, { upR: 0.2, fwR: 0.5, fold: 0.7, hr: 0.2 }], [0.55, { upR: 0.4, fwR: 0.4, fold: 0.7, hr: 0.2, mouth: 0.6 }], [0.7, { upR: 0.2, fwR: 0.5, fold: 0.7, hr: 0.2 }], [1, {}]]),
  // puff out spores
  clip(2.0, [[0, {}], [0.35, { hy: -0.04, aux: -1, sq: 0.06 }], [0.5, { hy: 0.03, aux: 1.3, aux2: 1, glow: 0.4, up: 0.4, mouth: 0.6 }, 'snap'], [0.75, { aux: 0.3, aux2: 0.3, up: 0.2 }], [1, {}]]),
  // slow, vacant sway
  clip(3.0, [[0, {}], [0.25, { side: 0.3, hr: 0.4, hx: -0.02 }], [0.55, { side: -0.3, hr: -0.4, hx: 0.02 }], [0.8, { side: 0.15, hr: 0.2 }], [1, {}]]),
];

const PIV = new THREE.Vector3(0, 0.35, 0);

function rig(ctx) {
  const { B } = ctx;
  const sides = ['L', 'R'].map((s, i) => ({
    s, sg: i ? -1 : 1, sh: B['sh' + s], el: B['el' + s], claw: B['claw' + s],
    legs: LEGS.map((_, j) => ({ L: new Limb(B[`l${j}a${s}`], B[`l${j}b${s}`], B[`l${j}c${s}`], [i ? -0.3 : 0.3, 1, 0]), ph: (j + i) % 2 ? Math.PI : 0 })),
  }));
  const sx = new Spring(90, 8, 0.5), sz = new Spring(90, 8, 0.5), sy = new Spring(130, 9, 1.6);
  const tgt = new THREE.Vector3(), tmp = new THREE.Vector3(), q = new THREE.Quaternion();
  return {
    pose({ o, t, dt, mv, bat, gait, vel, pivot }) {
      const dn = clamp(o.down, 0, 1), live = 1 - dn, s = Math.sin(gait), co = Math.cos(gait);
      pivot.position.set(o.x + Math.sin(t * 71) * o.shake * 0.005, o.y, o.z);
      pivot.rotation.set(o.tilt + dn * 0.05, o.spin, o.roll + dn * 0.1);
      const sq = clamp(o.sq, -0.25, 0.3) * 0.6;
      pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      pivotAbout(ctx, PIV); pivot.position.y -= (1 - pivot.scale.y) * PIV.y;

      const h = B.hips, r = h.userData.rest;
      h.position.set(r.x + o.hx, r.y + o.hy + Math.abs(co) * 0.015 * mv - dn * 0.19, r.z + o.hz);
      rot(h, clamp(o.lean * 0.5, -0.25, 0.2), o.twist * 0.5 + s * 0.06 * mv, o.side * 0.45 + s * 0.05 * mv);
      const yaw = clamp(o.hyaw * 0.25, -0.2, 0.2);
      rot(B.skull, clamp(o.hp * 0.4, -0.15, 0.15), yaw, o.hr * 0.4);

      // cap
      sx.v -= vel.x * dt * 6; sz.v -= vel.z * dt * 6;
      const bx = sx.step(0, dt), bz = sz.step(0, dt), by = sy.step(o.aux, dt);
      const shake = Math.sin(t * 28) * 0.06 * o.aux2;
      const sway = Math.sin(t * 1.6) * 0.02 * live + Math.sin(gait - 0.7) * 0.05 * mv;
      rot(B.cap, bz * 0.3 + shake * 0.5 - o.tLift * 0.12 + dn * 0.12, 0, -bx * 0.3 + sway + shake + dn * 0.12);
      rot(B.capTop, bz * 0.4 + shake * 0.5 + dn * 0.15, 0, -bx * 0.4 + sway * 1.5 + shake + dn * 0.15);
      const k = clamp(by, -1.2, 1.5) * 0.07 + Math.sin(t * 2) * 0.008 * live;
      B.cap.scale.set(1 - k * 0.5 + Math.max(by, 0) * 0.04, 1 + k, 1 - k * 0.5 + Math.max(by, 0) * 0.04);

      for (const S of sides) {
        const { sg } = S, ph = sg > 0 ? 0 : 1.7;
        const idle = Math.sin(t * 2 + ph) * 0.05 * live + Math.sin(t * 6 + ph) * 0.07 * bat * live;
        const up = o['up' + S.s] + idle + 0.2 * mv + s * sg * 0.1 * mv, fw = o['fw' + S.s] + (0.25 + s * sg * 0.6) * mv, bend = o.bend - 0.4 * mv + (sg < 0 ? o.fold : 0);
        const lift = Math.max(up, 0) + Math.max(fw, 0) * 0.5;
        S.sh.quaternion.identity();
        // raised claws reach out from under the brim and pivot mostly at the wrist
        const hi = clamp(up, 0, 1.2);
        turn(S.sh, AX, -hi * 0.2 - fw * 0.18);
        turn(S.sh, AY, -sg * (bend * 0.35 - lift * 0.3) + Math.max(0, yaw * sg) * 0.8);
        turn(S.sh, AZ, sg * (up * 0.15));
        S.sh.position.z += fw * 0.05 + hi * 0.07; S.sh.position.y -= hi * 0.02; S.sh.position.x += sg * lift * 0.04;
        rot(S.el, -fw * 0.2 - hi * 0.2, -sg * bend * 0.2, 0);
        rot(S.claw, -hi * 0.45 + Math.sin(t * 2 + ph - 0.8) * 0.04 * live - dn * 0.75, -sg * bend * 0.15, sg * hi * 0.2);
        for (const { L, ph: lp } of S.legs) {
          const g = gait + lp, sk = t * 20 + lp;
          tgt.copy(L.rest);
          tgt.z += Math.sin(g) * 0.09 * mv + o.hz * 0.3; tgt.y += Math.max(0, Math.cos(g)) * 0.07 * mv;
          tgt.y += Math.max(0, Math.sin(sk)) * 0.06 * o.ear; tgt.z += Math.cos(sk) * 0.03 * o.ear;
          if (dn > 0) tgt.lerp(tmp.set(L.rest.x * 1.25, 0.2 - sg * 0.07, L.rest.z * 1.2), dn);
          q.setFromAxisAngle(AZ, sg * dn * 1.25);
          L.solve(tgt, q);
        }
      }
    },
    post({ o }) { ground(ctx, smooth(0.3, 1, o.down)); },
  };
}

export default mon({
  id: 'parasect', size: 1.5, height: 1.0, radius: 0.55, center: 0.48, mouthBone: 'skull',
  res: 0.007, tris: 4000, skinSoft: 0.03, aoReach: 0.14,
  base: { c: 0xf4843a, c2: 0xdc5e28, lo: 0.05, hi: 0.5 },
  colors: {
    cap: { c: 0xe8344e, c2: 0xbc2040 }, spot: 0xffc83a, gill: { c: 0x8a4a48, c2: 0x4a2428 },
    eye: { c: 0xf6f8ff, c2: 0xb4c0dc }, dark: 0x2a1014, seam: 0xa83a1c, leg: { c: 0xe87434, c2: 0xc85a28 },
  },
  shiny: { base: { c: 0xf0cc3a, c2: 0xd0a020 }, cap: { c: 0xe8762e, c2: 0xb84a20 }, spot: 0xfff27a, gill: { c: 0x8a5a30, c2: 0x4a2c18 }, seam: 0x9a6a14, leg: { c: 0xe0b830, c2: 0xc09020 } },
  line: 0x4a1a10, outline: 0x4a1a18, ao: 0xd0a0a0, glow: 0xffe070,
  build, surfaces, rig, glsl, glslHead,
  anim: {
    plan: 'custom', fall: 'none', cadence: 13, energy: 0.8,
    battle: stance({ hy: -0.02, lean: 0.08, up: 0.25, fw: 0.2, bend: -0.2, angry: 0.4 }),
    windup: stance(wind), strike: stance(strike),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  },
});
