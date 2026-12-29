// Kakuna: a rigid golden cocoon balanced on its tip, arms folded tight against its chest.
import { creature } from '../kit/index.js';
import { add, sub, mix, norm, controls, Spring, state, turn, place, ground, f, v3, polyFn, EYE_LIB, clamp, smooth } from '../families/weedle.js';

const HEAD = [0, 0.765, 0.03], HR = [0.255, 0.24, 0.24];
// abdomen plates from top to tip: [y, z, r, half height]
const RINGS = [[0.37, -0.01, 0.212, 0.11], [0.265, 0.0, 0.185, 0.095], [0.175, 0.025, 0.145, 0.08], [0.105, 0.055, 0.1, 0.065]];
const TIP = [0, 0.04, 0.095];
const ARM_A = [0.175, 0.565, 0.08], ARM_B = [0.035, 0.32, 0.215];

const K = controls(['bend', 'curl', 'sway', 'arms', 'wiggle', 'rock']);
const cl = K.clip;

const wind = { z: -0.08, tilt: -0.35, bend: -0.4, curl: -0.3, sq: 0.06, angry: 1, arms: 0.6 };
const bash = { z: 0.18, y: 0.06, tilt: 0.6, bend: 0.4, curl: 0.4, sq: -0.05, angry: 1 };
const coil = { z: -0.06, tilt: -0.3, bend: -0.5, curl: -0.4, sq: 0.06, angry: 0.8, glow: 0.5, arms: 0.5 };
const spit = { z: 0.08, tilt: 0.3, bend: 0.4, curl: 0.3, angry: 1, glow: 0.7, shake: 0.6, arms: 0.8 };
const ouch = { z: -0.1, tilt: -0.4, roll: 0.15, bend: -0.4, sq: 0.08, hurt: 1, arms: 1, wiggle: 1 };
const brace = { bend: 0.35, curl: 0.5, sq: 0.07, arms: -0.5, angry: 1, blink: 0.35 };
const ko = { down: 1, blink: 1, curl: 0.3, arms: 0.15 };
const joy = { happy: 1, blush: 1, wiggle: 1, arms: 0.8 };

const clips = {
  intro: cl(1.3, [[0, { ...brace, sq: 0.14, blink: 1, angry: 0 }], [0.15, { ...brace, blink: 0 }], [0.32, { y: 0.16, sq: -0.08, tilt: -0.15, bend: -0.3, arms: 1, wide: 0.8 }, 'out'], [0.45, { ...brace, sq: 0.12 }, 'in'],
    [0.6, { tilt: -0.12, bend: -0.4, arms: 1, angry: 1, shake: 0.6, wiggle: 0.6, glow: 0.4 }, 'back'], [0.82, { tilt: -0.1, bend: -0.3, arms: 0.8, angry: 1, shake: 0.3 }], [1, {}]]),
  attack: cl(0.75, [[0, {}], [0.3, wind, 'out'], [0.46, bash, 'snap'], [0.66, { ...bash, z: 0.14, y: 0, tilt: 0.45 }], [1, {}]]),
  shoot: cl(1.0, [[0, {}], [0.28, coil, 'out'], [0.4, spit, 'snap'], [0.78, { ...spit, z: 0.05, shake: 0.3 }], [1, {}]]),
  charge: cl(1.1, [[0, {}], [0.25, { ...brace, glow: 0.4, shake: 0.4 }, 'out'], [0.85, { ...brace, sq: 0.1, glow: 1, shake: 1.2, wiggle: 0.5 }], [1, { ...wind, glow: 0.6 }]]),
  hit: cl(0.6, [[0, { ...ouch, sq: 0.12 }], [0.2, ouch, 'out'], [0.45, { z: -0.04, tilt: 0.15, roll: -0.1, angry: 0.6, blink: 0.4 }], [0.7, { tilt: -0.06, roll: 0.05, angry: 0.5 }], [1, {}]], { scaled: true }),
  faint: cl(1.1, [[0, ouch], [0.22, { ...ouch, hurt: 0.5, blink: 0.5, roll: 0.25 }, 'out'], [0.42, { down: 0.15, blink: 0.8, roll: -0.2, tilt: 0 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.04, sq: 0.06 }, 'out'], [1, ko]], { hold: true }),
  // Harden: clench tight and let a sheen run down the shell
  guard: cl(1.0, [[0, {}], [0.15, { ...brace, sq: 0.1, glow: 0.8, shake: 0.6 }, 'back'], [0.4, { ...brace, glow: 0.6 }], [0.8, { ...brace, glow: 0.4 }], [1, {}]]),
  happy: cl(1.4, [[0, {}], [0.12, { ...joy, sq: 0.1, curl: 0.4 }, 'out'], [0.3, { ...joy, y: 0.18, sq: -0.07, roll: 0.25, sway: 0.5, spin: 0.3 }, 'out'], [0.46, { ...joy, sq: 0.1, curl: 0.4 }, 'in'],
    [0.64, { ...joy, y: 0.18, sq: -0.07, roll: -0.25, sway: -0.5, spin: -0.3 }, 'out'], [0.8, { ...joy, sq: 0.08 }, 'in'], [1, {}]]),
  taunt: cl(1.2, [[0, {}], [0.2, { tilt: -0.15, roll: 0.2, sway: 0.5, angry: 0.6, wiggle: 1, arms: 0.6 }, 'back'], [0.4, { tilt: -0.15, roll: -0.2, sway: -0.5, angry: 0.6, wiggle: 1, arms: 0.6 }],
    [0.6, { tilt: -0.15, roll: 0.2, sway: 0.5, angry: 0.6, wiggle: 1, arms: 0.6 }], [0.8, { angry: 0.5 }], [1, {}]]),
};
const fast = {
  attack: cl(0.55, [[0, wind], [0.3, bash, 'snap'], [0.58, { ...bash, z: 0.14, y: 0, tilt: 0.45 }], [1, {}]]),
  shoot: cl(0.8, [[0, coil], [0.15, spit, 'snap'], [0.7, { ...spit, z: 0.05, shake: 0.3 }], [1, {}]]),
};
const fidgets = [
  // a slow, suspicious look around
  cl(3, [[0, {}], [0.25, { twist: 0.6, blink: 0.3 }], [0.45, { twist: 0.6, blink: 0.3 }], [0.65, { twist: -0.5, blink: 0.3 }], [0.85, { twist: -0.5, blink: 0.3 }], [1, {}]]),
  // something inside wriggles
  cl(1.6, [[0, {}], [0.15, { wiggle: 1.4, rock: 1, arms: 1, wide: 1 }], [0.6, { wiggle: 1.2, rock: 1, arms: 0.8, wide: 0.6 }], [0.8, { blink: 1 }], [1, {}]]),
  // dozes off and nearly topples
  cl(3.2, [[0, {}], [0.3, { tilt: 0.1, bend: 0.3, blink: 0.7 }], [0.6, { tilt: 0.35, bend: 0.5, blink: 1 }, 'in'], [0.68, { tilt: -0.15, y: 0.06, wide: 1, arms: 1 }, 'out'], [0.8, { tilt: 0.05, wide: 0.5 }], [1, {}]]),
];

function pose(ctx) {
  const { B, o, t, dt, mv, bat, gait, pivot } = ctx;
  const s = state(ctx, () => ({ c: {}, lag: new Spring(110, 7, 1), lagR: new Spring(110, 7, 1), wig: 0 }));
  const c = K.read(o, s.c), dn = clamp(o.down, 0, 1), live = 1 - dn;
  s.wig += dt * (3 + c.wiggle * 14);
  const lag = s.lag.step(o.tilt + c.bend * 0.5, dt) - (o.tilt + c.bend * 0.5);
  const lagR = s.lagR.step(o.roll + c.sway * 0.5, dt) - (o.roll + c.sway * 0.5);

  // locomotion: stiff little hops, rocking side to side
  const g = Math.sin(gait), hop = Math.abs(g) * mv, land = (1 - smooth(0, 0.35, Math.abs(g))) * mv;
  const sq = clamp(o.sq + land * 0.06 - hop * 0.03, -0.2, 0.25);
  pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  const rock = Math.sin(s.wig) * 0.08 * c.rock;
  const idleR = Math.sin(t * 1.3) * 0.025 * live + Math.sin(t * 4) * 0.03 * bat * live;
  const sh = o.shake * 0.005;
  const tilt = o.tilt - 0.06 * live + mv * 0.22 + Math.sin(t * 1.7) * 0.015 * live - dn * 0.15;
  const roll = o.roll + g * 0.14 * mv + idleR + rock + dn * 1.45;
  place(pivot, [0, 0.12 + dn * 0.35, 0.03], o.x + Math.sin(t * 71) * sh + dn * 0.3, 0, o.z, tilt, o.spin + o.twist * 0.5 - dn * 0.35, roll);

  // the shell flexes only a little
  const bend = clamp(c.bend + o.hp * 0.6 + o.lean * 0.5, -0.8, 0.8) * 0.22;
  B.core.rotation.set(0, 0, 0);
  turn(B.chest, bend * 0.5, o.twist * 0.2 + o.hyaw * 0.2, (c.sway * 0.15 + lagR * 0.2) * 0.5);
  turn(B.head, bend * 0.5 + lag * 0.15 + Math.sin(t * 2) * 0.012 * live, o.hyaw * 0.35 + o.twist * 0.2, o.hr * 0.4 + c.sway * 0.08);
  for (let i = 0; i < 3; i++) {
    const w = Math.sin(s.wig - i * 1.1) * c.wiggle;
    turn(B['ab' + i], -(c.curl * 0.14 + lag * 0.25) - hop * 0.06, 0, w * 0.12 - c.sway * 0.08 - lagR * 0.2 - g * 0.06 * mv);
  }
  for (const [sd, sg] of [['L', 1], ['R', -1]]) {
    const a = c.arms + Math.sin(s.wig * 1.2 + sg) * 0.3 * c.wiggle + Math.sin(t * 2.2) * 0.05 * live;
    turn(B['sheath' + sd], -Math.max(a, -0.5) * 0.12, 0, sg * a * 0.14);
  }
  ground(ctx, 1);
  pivot.position.y += Math.max(0, o.y) + hop * 0.1;
}

// Eye outline in face-chart units (x outward along the head, y up)
const EYE = [[-0.075, -0.03, 1], [-0.015, 0.0], [0.058, 0.05, 1], [0.07, 0.012], [0.048, -0.028], [-0.005, -0.04]];
const EYE_AT = [0.13, 0.725];

const ringDir = (i) => { const r = RINGS[i], n = RINGS[i + 1]; return norm(sub([0, r[0], r[1]], n ? [0, n[0], n[1]] : TIP)); };
const seams = RINGS.slice(0, 3).map((r, i) => {
  const d = ringDir(i), c = add([0, r[0], r[1]], d, -(r[3] * 0.72));
  return `{ float sd = dot(p-${v3(c)}, ${v3(d)}); sm = min(sm, abs(sd)); if (sd < 0.) under = max(under, 1.-smoothstep(0., .05, -sd)); }`;
}).join('\n');

export default creature({
  id: 'kakuna', size: 0.95, height: 1.0, radius: 0.3, center: 0.5, res: 0.005, tris: 9000, skinSoft: 0.025, aoReach: 0.1,
  base: { c: 0xf6cc3e, c2: 0xe6a02c, lo: 0.05, hi: 0.8, spec: 0.05 },
  colors: { sheath: { c: 0xf4c63a, c2: 0xe09c2a, lo: 0.3, hi: 0.62, spec: 0.06 }, deep: 0xb06a1c, shell: { c: 0xf9d648, c2: 0xf0b434, lo: 0.6, hi: 0.95, spec: 0.07 } },
  shiny: { base: { c: 0xa6d44c, c2: 0x68a43c }, sheath: { c: 0x9ccd46, c2: 0x609c38 }, deep: 0x3c7430, shell: { c: 0xb2de56, c2: 0x8cc042 } },
  line: 0x2a1a10, ao: 0xd0a080, glow: 0xfff0b0, shade: { shade: 0xffe8d8 },
  mouthAt: [0, 0.64, 0.27], mouthBone: 'head',
  glslHead: EYE_LIB + polyFn('sdEye', EYE, 5) + polyFn('sdCase', [[0.012, 0.66, 1], [0.2, 0.66, 1], [0.25, 0.52], [0.2, 0.4], [0.09, 0.33, 1], [0.03, 0.42], [0.012, 0.52]], 5),
  glsl: /* glsl */`
  float sh = cLayer(vP0.x), hd = cLayer(vP0.z);
  if (sh < .5 && hd < .5) {
    float sm = 1., under = 0.; ${seams}
    col = mix(col, uPal[2], under*.45);
    col = mix(col, uPal[2]*.75, (1.-smoothstep(.001, .006, sm))*.6);
    // crease down the chest between the folded arms
    float mid = max(abs(p.x)-.0035, max(.44-p.y, p.y-.6));
    if (p.z > .05) col = mix(col, uPal[2]*.8, cFill(mid)*.7);
    // outline of the wing cases on the back
    if (p.z < -.02) {
      vec2 w = vec2(atan(q.x, -q.z+1e-5)*.22, p.y);
      float wc = sdCase(w);
      col = mix(col, uPal[2], (1.-smoothstep(0., .04, wc))*step(0., wc)*.3);
      col = mix(col, uPal[2], (1.-smoothstep(0., .008, abs(wc)))*.45);
      col = mix(col, col*1.05, cFill(wc)*.8);
    }
  }
  if (sh > .5) {
    vec3 ax = ${v3(norm(sub(ARM_B, ARM_A)))}; float u = dot(q-${v3(ARM_A)}, ax);
    col = mix(col, uPal[2], smoothstep(.12, .3, u)*.35);
  }
  // Harden sheen sweeping down the shell
  float gl = clamp(uFace.z, 0., 1.);
  if (gl > .01) { float b = fract(p.y*.8 + p.x*.6 + uFace.w*1.4); float st = smoothstep(.0,.02,b)*(1.-smoothstep(.05,.07,b)) + smoothstep(.1,.11,b)*(1.-smoothstep(.12,.13,b))*.7; col = mix(col, vec3(1.,.98,.9), st*gl*.55); gGlow = st*gl*.25; gSpec += gl*.3; }
  `,
  glslFace: /* glsl */`{
    vec3 d = q - ${v3(HEAD)};
    vec2 fc = vec2(atan(d.x, d.z+1e-5)*${f(HR[0])}, p.y);
    vec2 e = fc - vec2(${f(EYE_AT[0])}, ${f(EYE_AT[1])});
    if (d.z > 0. && length(e) < .18) {
      float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w, wide=uEye2.z;
      float alt = smoothstep(.35,.6,max(happy,hurt));
      vec2 ee = e / (1.+wide*.18);
      float shape = sdEye(ee) - .004;
      // recessed socket
      col = mix(col, uPal[2], (1.-smoothstep(0., .016, shape))*.45);
      float top = mix(.075, -.022, blink) + ee.x*.5 - angry*(.016 - ee.x*.25)*(1.-blink);
      float bot = mix(-.06, -.022, blink) + angry*.006;
      float vis = (1.-alt)*(1.-smoothstep(.85,.97,blink));
      float ap = max(shape, max(ee.y-top, bot-ee.y));
      float ins = cFill(ap)*vis;
      vec3 ec = mix(vec3(.05,.035,.04), vec3(.012,.01,.014), smoothstep(-.03,.02,ee.y));
      vec2 pc = ee - vec2(-.002, -.012) - vec2(uEye2.x*side*.014, uEye2.y*.006);
      float pu = cFill(cEll(pc, vec2(.012,.0145)*(1.-angry*.25+wide*.2)));
      ec = mix(ec, vec3(1.), pu);
      col = mix(col, ec, ins); gEye = ins; gGlint = pu*ins*.8;
      float shut = smoothstep(.8,.95,blink)*(1.-alt);
      float mk = cFill(wShut(cRot(-.3)*(e-vec2(0.,-.015)), .062, .007))*shut;
      mk = max(mk, cFill(wArc(e, .04, .0085))*smoothstep(.35,.6,happy));
      mk = max(mk, cFill(wChev(e, .045, .0085))*smoothstep(.35,.6,hurt));
      col = mix(col, vec3(.02,.012,.01), mk);
      float bl = 1.-smoothstep(0., .04, length((e-vec2(.03,-.065))*vec2(.7,1.4)));
      col = mix(col, vec3(1.,.25,.15), bl*.4*uFace.y);
    }
  }`,
  build(S) {
    const R = (i) => [0, RINGS[i][0], RINGS[i][1]];
    S.bone('core', 'root', R(0));
    S.bone('chest', 'core', [0, 0.42, 0]);
    S.bone('head', 'chest', [0, 0.62, 0.01]);
    S.bone('ab0', 'core', mix(R(0), R(1), 0.5));
    S.bone('ab1', 'ab0', mix(R(1), R(2), 0.5));
    S.bone('ab2', 'ab1', mix(R(2), R(3), 0.5));

    S.with({ group: 'trunk' }, () => {
      // thorax
      S.ball([0, 0.5, 0], [0.225, 0.19, 0.205], { bone: 'chest' });
      S.ball([0, 0.62, 0.01], [0.19, 0.1, 0.18], { bone: 'chest', k: 0.04 });
      const bn = ['core', 'ab0', 'ab1', 'ab2'];
      RINGS.forEach(([y, z, r, h], i) => {
        const dir = ringDir(i);
        S.ball([0, y, z], [r, r * 0.93, h], { dir, up: [0, 0, 1], bone: bn[i], k: i ? 0.012 : 0.04 });
        // flared lip so each plate overlaps the next
        if (i < 3) S.ball(add([0, y, z], dir, -h * 0.3), [r * 0.98, r * 0.91, h * 0.45], { dir, up: [0, 0, 1], bone: bn[i], k: 0.02 });
      });
      S.limb(R(3), TIP, 0.085, 0.035, { bone: 'ab2', k: 0.025 });
      // gentle swell of the wing cases on the back
      S.with({ bone: 'chest' }, () => S.both(() => S.ball([0.1, 0.48, -0.12], [0.1, 0.15, 0.08], { k: 0.05 })));
    });

    // dome head with a crisp lower rim
    S.shell({ res: 0.005, tris: 5000, color: 'shell' }, () => {
      S.with({ bone: 'head' }, () => {
        S.ball(HEAD, HR);
        S.ball(add(HEAD, [0, -0.07, 0.01]), [HR[0] * 1.01, 0.14, HR[2] * 1.0], { k: 0.07 });
        S.ball(add(HEAD, [0, -0.12, 0.13]), [0.12, 0.08, 0.09], { k: 0.06 });
        S.trim(() => S.ball(add(HEAD, [0, 0.16, 0.06]), [0.55, 0.36, 0.55], { rot: [0.1, 0, 0] }), 0.025);
      });
    });

    // folded arms: a shoulder at the side, then the long drill sheath tucked down the chest
    S.both(() => {
      S.bone('sheathL', 'chest', ARM_A);
      S.shell({ res: 0.004, tris: 2000, color: 'sheath', group: 'sheath' }, () => {
        S.ball(ARM_A, [0.065, 0.065, 0.06]);
        S.tube([ARM_A, [0.155, 0.49, 0.165], [0.1, 0.405, 0.21], ARM_B], [0.062, 0.072, 0.055, 0.018], { k: 0.02, sub: 4, flat: 0.8, up: [0.5, -0.1, 0.85] });
      });
    });
  },
  anim: {
    plan: 'serpent', cadence: 8, energy: 0.3,
    battle: K.stance({ tilt: 0.08, bend: 0.2, angry: 0.5, curl: 0.2 }),
    windup: K.stance(wind), strike: K.stance(bash),
    clips, fast, fidgets, pose,
  },
});
