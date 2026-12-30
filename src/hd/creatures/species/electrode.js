// Electrode: a big, grinning ball with sky-high brows, always one spark from going off.
import { machine, BALL as K, clipSet, ballRig, ballShell, ballLats, groove, envelope, scalePose, smooth, TAU } from '../families/magneton.js';

const R = 0.5;

// Cheeks pushed up at the corners of the grin.
function bump(d) {
  let h = groove(d);
  if (d.z < 0.3) return h;
  const lat = Math.asin(d.y), x = Math.abs(Math.atan2(d.x, d.z)) * (1 + (Math.cos(lat) - 1) * 0.55);
  const cx = (x - 0.8) / 0.16, cy = (lat + 0.2) / 0.12;
  h += 0.02 * Math.exp(-(cx * cx + cy * cy)) * smooth(0.03, 0.1, -lat);
  const mx = x / 0.55, my = (lat + 0.36) / 0.1;
  h -= 0.012 * Math.exp(-(mx * mx * mx * mx + my * my));
  return h;
}

const glsl = ballShell(false) + /* glsl */`
  if (d.z > .15 && abs(fc.y) < 1.05) {
    float wide = uEye2.z, brow = uFx.w;
    vec2 look = vec2(uEye2.x + uFx2.x, uEye2.y + uFx2.y);
    // ---- grin
    float op = clamp(uFace.x, 0., 1.3), grit = uFx2.z;
    float W = .7 + happy*.05 - hurt*.12 - grit*.06;
    float t = clamp(abs(fc.x)/W, 0., 1.2), tc = min(t, 1.);
    float smile = .09*(1.-angry*.5) + happy*.05 - hurt*.16 - dizzy*.12;
    float topY = -.24 + smile*(tc*tc-.25) + .012*op;
    float depth = (.25 + op*.16 + happy*.04)*(1.-grit*.45)*(1.-hurt*.35);
    float prof = pow(max(1.-pow(tc, 2.6), 0.), .62);
    float botY = topY - depth*prof;
    float slope = clamp(depth/W*1.6*pow(tc,1.6)/max(pow(prof,.6),.3), 0., 4.);
    float dT = fc.y-topY, dB = (botY-fc.y)*inversesqrt(1.+slope*slope);
    float md = max(max(dT, dB), (t-1.)*W);
    float inM = gFill(md);
    // corners of the smile
    float cy = -.24 + smile*.75 + .012*op;
    float corner = gStroke(m, vec2(W-.08, cy-.012), vec2(W+.02, cy), vec2(W+.09, cy+.035*sign(smile+.001)), vec3(.014,.012,.003));
    col = mix(col, ink, max(gFill(md-.017), gFill(corner)));
    gKeep *= 1.-gFill(md-.02);
    if (inM > 0.) {
      float gap = depth*prof, v = clamp((topY-fc.y)/max(gap,1e-3), 0., 1.);
      vec3 teeth = mix(vec3(.97,.96,.95), vec3(.66,.66,.80), (1.-smoothstep(.0,.05,-dT))*.8);
      teeth *= 1.-.18*smoothstep(.6,1.,tc);
      // two gaps between the lower teeth
      float g1 = gCap(fc, vec2(.14, botY-.02), vec2(.145, botY+min(.14,gap*.6)), .013, .007);
      float g2 = gCap(fc, vec2(-.12, botY-.02), vec2(-.125, botY+min(.08,gap*.4)), .012, .006);
      float g3 = gCap(m, vec2(.36, botY-.02), vec2(.37, botY+gap*.7), .009, .005) + (1.-grit)*.1;
      teeth = mix(teeth, ink, gFill(min(min(g1,g2),g3)));
      // opening the mouth parts the teeth
      float part = smoothstep(.15, 1., op);
      float row = .085;
      float cav = max(max((fc.y-(topY-row)), (botY+row*.75)-fc.y), (t-.92)*W) + (1.-part)*.08;
      float inC = gFill(cav)*step(.01,part);
      vec3 inner = mix(vec3(.36,.04,.06), vec3(.10,.01,.02), smoothstep(.3,.8,v));
      inner = mix(inner, vec3(.85,.25,.28), gFill(cEll(fc-vec2(0., botY+row*.6), vec2(.26,.09))));
      vec3 mc = mix(teeth, ink, gFill(cav-.01)*step(.01,part));
      mc = mix(mc, inner, inC);
      col = mix(col, mc, inM); gIn = inM;
    }

    // ---- eyes
    float wink = side_ > 0. ? uFx2.w : 0.;
    float bl = max(blink, wink);
    vec2 ec0 = vec2(.31 + look.x*side_*.04, .17 + look.y*.03);
    vec2 e = fc*vec2(side_,1.) - ec0;
    vec2 er = vec2(.037, .08)*(1.+wide*.35);
    er.y *= 1.-bl*.85; er.x *= 1.+bl*.6;
    float ed = cEll(e, er);
    ed = max(ed, (e.y - er.y*(1.1-angry*.9) - e.x*angry*1.2));
    float eye = gFill(ed)*(1.-shut);
    col = mix(col, ink, eye); gKeep *= 1.-eye;
    float ex = gFill(gBow(e+vec2(0.,.03), .1, .08, .02))*happy;
    ex = max(ex, gFill(gChevron(e, .085, .02))*hurt);
    ex = max(ex, gFill(gSpiral(cRot(uFace.w*3.)*e, .1, .012))*dizzy);
    col = mix(col, ink, ex); gKeep *= 1.-ex;

    // ---- brows: a high arch rising out of a pinched V
    float lift = brow*.08 + wide*.06 + happy*.05 - angry*.04;
    vec2 b0 = vec2(.06, .29 + lift*.6 - angry*.08 + hurt*.14 + happy*.06);
    vec2 pk = vec2(.44, .66 + lift - angry*.06 - hurt*.06);
    vec2 b2 = vec2(.74, .42 + lift - hurt*.1);
    vec2 hk = vec2(.075, .47 + lift*.6 - angry*.06 + hurt*.12);
    float br = gStroke(m, b0, mix(b0, pk, .5)+vec2(-.03,.07), pk, vec3(.013,.019,.022));
    br = min(br, gStroke(m, pk, vec2(mix(pk.x,b2.x,.7), pk.y-.01), b2, vec3(.022,.017,.005)));
    br = min(br, gStroke(m, b0, b0+vec2(-.015,.08), hk, vec3(.013,.012,.004)));
    float bl_ = gFill(br);
    col *= 1.-.08*(1.-smoothstep(0.,.06,br))*step(m.y, pk.y);
    col = mix(col, ink, bl_); gKeep *= 1.-bl_;
    float blush = (1.-smoothstep(.0,.13,length((m-vec2(.5,.1))*vec2(.8,1.6))))*uFace.y;
    col = mix(col, vec3(1.,.4,.45), blush*.4);
  }`;

const crouch = { sq: 0.2, lean: 0.15, blink: 0.5, shut: 1 };
const roar = { y: 0.14, sq: -0.1, lean: -0.15, mouth: 1.1, brow: 1, puffK: 0.7, zap: 1, shake: 0.5, glow: 0.5 };
const wind = { z: -0.12, lean: -0.4, sq: 0.18, angry: 1, twist: -0.3, shut: 0.6 };
const strike = { z: 0.24, y: 0.08, lean: 0.35, sq: -0.12, angry: 1, mouth: 0.8, zap: 0.5, twist: 0.2 };
const inhale = { z: -0.08, y: 0.1, lean: -0.3, puffK: 1.2, wide: 1, brow: 1, glow: 0.4, zap: 0.6, shut: 0.5 };
const exhale = { z: 0.12, y: 0.08, lean: 0.2, sq: -0.1, puffK: 0.2, angry: 0.8, mouth: 1.2, glow: 0.6, zap: 1.2, shake: 0.6 };
const hit = { z: -0.14, y: 0.06, lean: -0.3, roll: 0.3, sq: 0.15, hurt: 1, mouth: 0.7 };
const joy = { happy: 1, blush: 1, mouth: 0.6 };
const air = { ...joy, y: 0.28, sq: -0.15, lean: -0.08, zap: 0.4, mouth: 1 };
const land = { ...joy, sq: 0.25 };
const ko = { down: 1, tilt: -0.25, roll: 0.8, spin: 0.35, dizzy: 1, mouth: 0.5 };
const guard = { sq: 0.2, lean: 0.15, angry: 1, shut: 1, sheen: 1, puffK: -0.3 };

const laugh = (k, n = 5) => { const e = envelope(k, 0.12, 0.88), b = Math.abs(Math.sin(k * Math.PI * n)); return { ...scalePose({ happy: 1, lean: -0.2, brow: 0.6, blush: 0.6 }, e), mouth: (0.5 + 0.6 * b) * e, y: b * 0.06 * e, sq: (0.1 - b * 0.2) * e, roll: Math.sin(k * TAU) * 0.15 * e }; };

const clips = {
  intro: K.clip(1.3, [[0, { ...crouch, sq: 0.3, blink: 1, tilt: -5.5 }], [0.28, { y: 0.25, sq: -0.12, tilt: -0.5, wide: 1 }, 'out'], [0.42, { ...crouch, sq: 0.28, angry: 1 }, 'in'],
    [0.56, roar, 'back'], [0.82, { ...roar, shake: 0.3, puffK: 0.4 }], [1, {}]]),
  charge: K.clip(1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, zap: 0.5, shake: 0.4, puffK: 0.3 }, 'out'], [0.85, { y: 0.14, puffK: 1.5, wide: 1, brow: 1, mouth: 0.9, glow: 1, zap: 1.3, shake: 1.2, rattle: 1 }], [1, {}]]),
  hit: K.clip(0.6, [[0, { ...hit, z: -0.05, sq: 0.3 }], [0.2, { ...hit, sq: -0.1 }, 'snap'], [0.5, { z: -0.05, lean: 0.2, roll: -0.2, sq: 0.15, hurt: 1, mouth: 0.3 }], [0.75, { angry: 1, rattle: 0.5 }], [1, {}]], { scaled: true }),
  faint: K.clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.08, sq: 0, roll: 0.4, zap: 0.6 }, 'out'], [0.42, { roll: -0.35, tilt: -0.15, dizzy: 1, puffK: -0.2, mouth: 0.4 }],
    [0.72, { ...ko, sq: 0.2 }, 'in'], [0.85, { ...ko, y: 0.07, roll: 0.68, sq: -0.05 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: K.clip(0.9, [[0, {}], [0.08, { wide: 1, sq: -0.1 }], [0.22, { ...guard, sq: 0.28, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]),
  happy: K.clip(1.4, [[0, {}], [0.1, land, 'out'], [0.3, { ...air, roll: 0.3 }, 'out'], [0.45, land, 'in'], [0.62, { ...air, roll: -0.3, twirl: 1 }, 'out'], [0.78, land, 'in'], [0.88, { ...joy, roll: 0.15 }], [1, {}]]),
  taunt: K.gen(1.2, 30, (k) => laugh(k, 5)),
};
const set = clipSet(K, clips,
  { dur: 0.75, fast: 0.55, t0: 0.3, wind, keys: [[0.48, strike, 'snap'], [0.68, { ...strike, z: 0.18, y: 0, sq: 0.15, zap: 0.2, mouth: 0.3 }, 'out']] },
  { dur: 1.0, fast: 0.8, t0: 0.28, wind: inhale, keys: [[0.42, exhale, 'snap'], [0.78, { ...exhale, z: 0.08, shake: 0.3 }]] });

const fidgets = [
  K.gen(2.4, 48, (k) => laugh(k, 8)),
  // wiggling brows and a wink
  K.clip(2.2, [[0, {}], [0.12, { brow: 1.2, roll: 0.1 }], [0.22, { brow: -0.6 }], [0.32, { brow: 1.2, roll: 0.1 }], [0.42, { brow: -0.6 }], [0.6, { wink: 1, roll: 0.2, brow: 0.5, mouth: 0.4 }], [0.85, { wink: 1, roll: 0.2, brow: 0.5, mouth: 0.4 }], [1, {}]]),
  // a rolling hop
  K.clip(1.5, [[0, {}], [0.15, { sq: 0.2 }], [0.35, { y: 0.3, sq: -0.1, whirl: 1, mouth: 0.8 }, 'out'], [0.6, { y: 0.15, whirl: 0.6, mouth: 0.6 }, 'in'], [0.75, { sq: 0.2 }, 'in'], [1, {}]]),
  // overheating
  K.clip(2.4, [[0, {}], [0.5, { puffK: 1.3, shut: 1, angry: 1, rattle: 1, zap: 0.9, glow: 0.6, shake: 0.8 }, 'in'], [0.65, { puffK: 1.4, wide: 1, rattle: 1, zap: 1, glow: 0.7, shake: 1 }], [0.8, { puffK: -0.4, sq: 0.15, happy: 1, mouth: 0.8 }, 'out'], [1, {}]]),
];

export default machine({
  id: 'electrode', size: 1.35, height: R * 2 + 0.06, radius: R, center: R + 0.05,
  mouthBone: 'core', mouthAt: [0, R - 0.15, R],
  pal: { red: { c: 0xf23a32, c2: 0xc8202c }, white: { c: 0xf6f4f0, c2: 0xd8dae6 }, ink: 0x2a1418 },
  shiny: { red: { c: 0x3c78f0, c2: 0x2a48c0 }, ink: 0x141a34 },
  lines: [0x4a1820], shinyLines: [0x18244e], ao: 0xc0b0d0, glow: 0xffd84a,
  shade: { shade: 0xf0ecff, rim: 0.45, soft: 0.16 },
  glsl,
  bones(S) { S.bone('core', 'root', [0, R, 0]); },
  mesh(G) { G.sphere([0, R, 0], R, { bone: 'core', nu: 96, lats: ballLats(56), bump }); },
  rig: (ctx) => ballRig(ctx, { r: R, lift: 0.06, squash: 0.55 }),
  anim: {
    battle: K.battle({ angry: 0.4, lean: 0.05 }),
    windup: K.windup(wind), strike: K.strike({ ...strike, z: 0.12 }),
    ...set, fidgets,
  },
});
