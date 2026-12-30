// Voltorb: a scowling, overcharged ball that rolls into anything that comes near.
import { machine, BALL as K, clipSet, ballRig, ballShell, ballLats, groove, envelope, scalePose, smooth, TAU } from '../families/magneton.js';

const R = 0.45;

// A low brow ridge above each eye and a shallow socket beneath it.
function bump(d) {
  let h = groove(d);
  if (d.z < 0.3 || d.y < 0) return h;
  const lat = Math.asin(d.y), x = Math.abs(Math.atan2(d.x, d.z)) * (1 + (Math.cos(lat) - 1) * 0.55);
  const lid = 0.14 + (x - 0.11) * 0.9, s = lat - lid;
  const span = smooth(0.02, 0.2, x) * (1 - smooth(0.6, 0.8, x));
  h += 0.016 * Math.exp(-(((s - 0.08) / 0.09) ** 2)) * span;
  h -= 0.012 * Math.exp(-(((s + 0.08) / 0.08) ** 2)) * span * smooth(0.1, 0.2, lat);
  return h;
}

const glsl = ballShell(true) + /* glsl */`
  if (d.z > .2 && fc.y > -.05 && fc.y < 1.) {
    float wide = uEye2.z, brow = uFx.w;
    float wink = side_ > 0. ? uFx2.w : 0.;
    float bl = max(blink, wink);
    // corners: inner, outer low, outer high
    vec2 I = vec2(.11, .12 - angry*.015 + wide*.04 + brow*.03);
    vec2 O = vec2(.66, .2 + angry*.02);
    vec2 T = vec2(.6 + wide*.02, .58 - angry*.07 + wide*.08 + brow*.05);
    I.x -= wide*.01;
    // lids: top edge from I to T, bottom edge from I to O, outer edge from O to T
    float ux = clamp((m.x-I.x)/(O.x-I.x), 0., 1.2);
    float botY = mix(I.y-.01, O.y, ux) - .025*sin(min(ux,1.)*3.14159);
    float topY = mix(I.y+.03+wide*.1, T.y, clamp((m.x-I.x)/(T.x-I.x),0.,1.3)) + .02*sin(min(ux,1.)*3.14159);
    float closeY = botY + .01;
    float lidY = mix(topY, closeY, bl);
    float slT = (T.y-I.y-.05)/(T.x-I.x)*(1.-bl), nT = inversesqrt(1.+slT*slT);
    float dTop = (m.y-lidY)*nT;
    float dBot = botY-m.y;
    float vy = clamp((m.y-O.y)/(T.y-O.y), 0., 1.);
    float outX = mix(O.x, T.x, vy) + .03*sin(vy*3.14159);
    float dOut = m.x-outX;
    float dIn = I.x-m.x;
    float shape = gSmax(gSmax(dBot, dOut, .07), gSmax(dTop, dIn, .03), .02);
    float vis = (1.-shut)*(1.-smoothstep(.85,1.,bl));

    // brow shadow and furrow
    float above = (m.y-topY)*nT;
    float sh = (1.-smoothstep(0.,.2,above))*smoothstep(-.03,.02,above)*(1.-smoothstep(.45,.8,m.x))*smoothstep(.0,.15,m.x);
    col *= mix(vec3(1.), vec3(.86,.78,.86), sh*.8*(1.-shut));
    float fur = gStroke(m, vec2(.075,.16), vec2(.03,.25), vec2(.075,.37), vec3(.003,.011,.002));
    float fur2 = gStroke(m, vec2(.14,.26), vec2(.11,.32), vec2(.15,.39), vec3(.002,.007,.002));
    float fk = (1.-shut)*(1.-wide*.8);
    col = mix(col, ink, max(gFill(fur), gFill(fur2)*smoothstep(.2,.8,angry))*.85*fk);

    // eye
    float inside = gFill(shape)*vis;
    col = mix(col, ink, gFill(shape-.016)*vis);
    vec3 ec = mix(vec3(1.), vec3(.62,.64,.80), smoothstep(-.09,-.005,dTop)*.75);
    vec2 look = vec2(uEye2.x + uFx2.x, uEye2.y + uFx2.y);
    float px = .31 + look.x*side_*.05;
    float pu = clamp((px-I.x)/(T.x-I.x),0.,1.);
    float py = mix(I.y+.03+wide*.1, T.y, pu) + .02*sin(pu*3.14159) - .055 + look.y*.02 - wide*.03;
    vec2 pp = cRot(-.25)*(m-vec2(px, py));
    vec2 pr = vec2(.026,.064)*(1.-angry*.15)*(1.-wide*.3);
    ec = mix(ec, ink*.5, gFill(cEll(pp, pr)));
    ec = mix(ec, uGlowC*1.1, min(zap,1.)*.25);
    col = mix(col, ec, inside); gEye = inside;
    gEmit += uGlowC*zap*inside*.3;

    // heavy upper lid running past both corners
    vec2 A0 = I+vec2(-.03,-.01), A1 = T+vec2(.07,.07);
    A0.y = mix(A0.y+.02, closeY, bl); A1.y = mix(A1.y, O.y+.03, bl);
    vec2 Am = mix(A0, A1, .5)+vec2(-.012,.035)*(1.-bl);
    float lid = gStroke(m, A0, Am, A1, vec3(.008,.022,.006));
    float ln = gFill(lid)*(1.-shut);
    col = mix(col, ink, ln); gKeep *= 1.-ln;

    // expressions
    vec2 e = m-vec2(.38,.28);
    float ex = gFill(gBow(e+vec2(0.,.05), .17, .13, .026))*happy;
    ex = max(ex, gFill(gChevron(e, .15, .026))*hurt);
    ex = max(ex, gFill(gSpiral(cRot(uFace.w*3.)*e, .15, .016))*dizzy);
    col = mix(col, ink, ex); gKeep *= 1.-ex;
    float blush = (1.-smoothstep(.0,.14,length((m-vec2(.62,.08))*vec2(.8,1.6))))*uFace.y;
    col = mix(col, vec3(1.,.45,.5), blush*.35);
  }`;

const crouch = { sq: 0.2, lean: 0.2, blink: 0.5 };
const roar = { y: 0.14, sq: -0.1, lean: -0.15, angry: 1, puffK: 0.8, zap: 1, shake: 0.6, glow: 0.5 };
const wind = { z: -0.12, lean: -0.45, sq: 0.18, angry: 1, twist: -0.3 };
const strike = { z: 0.24, y: 0.08, lean: 0.35, sq: -0.15, angry: 1, zap: 0.5, twist: 0.2 };
const inhale = { z: -0.08, y: 0.1, lean: -0.35, puffK: 1.2, angry: 0.8, glow: 0.4, zap: 0.6 };
const exhale = { z: 0.12, y: 0.08, lean: 0.2, sq: -0.1, puffK: 0.2, angry: 1, glow: 0.6, zap: 1.2, shake: 0.6 };
const hit = { z: -0.14, y: 0.06, lean: -0.3, roll: 0.3, sq: 0.15, hurt: 1 };
const joy = { happy: 1, blush: 1 };
const air = { ...joy, y: 0.28, sq: -0.15, lean: -0.08, zap: 0.4 };
const land = { ...joy, sq: 0.25 };
const ko = { down: 1, tilt: -0.3, roll: 0.75, spin: 0.35, dizzy: 1 };
const guard = { sq: 0.2, lean: 0.18, angry: 1, blink: 0.45, sheen: 1, puffK: -0.3 };

const clips = {
  intro: K.clip(1.3, [[0, { ...crouch, sq: 0.3, blink: 1, spin: -5.5 }], [0.25, { y: 0.25, sq: -0.15, spin: -0.6, wide: 1 }, 'out'], [0.4, { ...crouch, sq: 0.28, angry: 1 }, 'in'],
    [0.55, roar, 'back'], [0.82, { ...roar, shake: 0.3, puffK: 0.5 }], [1, {}]]),
  charge: K.clip(1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, zap: 0.5, shake: 0.4, puffK: 0.3 }, 'out'], [0.85, { y: 0.14, puffK: 1.5, angry: 1, wide: 0.4, glow: 1, zap: 1.3, shake: 1.2, rattle: 1 }], [1, {}]]),
  hit: K.clip(0.6, [[0, { ...hit, z: -0.05, sq: 0.3 }], [0.2, { ...hit, sq: -0.1 }, 'snap'], [0.5, { z: -0.05, lean: 0.2, roll: -0.2, sq: 0.15, hurt: 1 }], [0.75, { angry: 1, rattle: 0.6 }], [1, {}]], { scaled: true }),
  faint: K.clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.08, sq: 0, roll: 0.4, zap: 0.6 }, 'out'], [0.42, { roll: -0.35, tilt: -0.2, dizzy: 1, puffK: -0.2 }],
    [0.72, { ...ko, sq: 0.2 }, 'in'], [0.85, { ...ko, y: 0.07, roll: 0.5, sq: -0.05 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: K.clip(0.9, [[0, {}], [0.08, { wide: 1, sq: -0.1 }], [0.22, { ...guard, sq: 0.28, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]),
  happy: K.clip(1.4, [[0, {}], [0.1, land, 'out'], [0.3, { ...air, roll: 0.3 }, 'out'], [0.45, land, 'in'], [0.62, { ...air, roll: -0.3, twirl: 1 }, 'out'], [0.78, land, 'in'], [0.88, { ...joy, roll: 0.15 }], [1, {}]]),
  taunt: K.gen(1.2, 24, (k) => ({ ...scalePose({ angry: 1, rattle: 1, puffK: 0.8, zap: 0.8, glow: 0.3 }, envelope(k)), roll: Math.sin(k * TAU * 3) * 0.25 * envelope(k), y: Math.abs(Math.sin(k * TAU * 1.5)) * 0.1 * envelope(k) })),
};
const set = clipSet(K, clips,
  { dur: 0.75, fast: 0.55, t0: 0.3, wind, keys: [[0.48, strike, 'snap'], [0.68, { ...strike, z: 0.18, y: 0, sq: 0.15, zap: 0.2 }, 'out']] },
  { dur: 1.0, fast: 0.8, t0: 0.28, wind: inhale, keys: [[0.42, exhale, 'snap'], [0.78, { ...exhale, z: 0.08, shake: 0.3 }]] });

const fidgets = [
  // suspicious glance
  K.clip(2.6, [[0, {}], [0.15, { look: 1.2, hyaw: 0.3, angry: 0.5 }], [0.4, { look: 1.2, hyaw: 0.35, angry: 0.5 }], [0.55, { look: -1.2, hyaw: -0.3, angry: 0.5 }], [0.8, { look: -1.2, hyaw: -0.35, angry: 0.5 }], [1, {}]]),
  // a forward somersault
  K.clip(1.4, [[0, {}], [0.15, { sq: 0.2 }], [0.35, { y: 0.3, sq: -0.1, whirl: 1 }, 'out'], [0.6, { y: 0.15, whirl: 0.6 }, 'in'], [0.75, { sq: 0.2 }, 'in'], [1, {}]]),
  // about to blow, then calms down
  K.clip(2.4, [[0, {}], [0.5, { puffK: 1.3, angry: 1, rattle: 1, zap: 0.9, glow: 0.6, shake: 0.8 }, 'in'], [0.65, { puffK: 1.4, wide: 1, rattle: 1, zap: 1, glow: 0.7, shake: 1 }], [0.8, { puffK: -0.4, sq: 0.15, blink: 1 }, 'out'], [1, {}]]),
  // rocking side to side
  K.gen(2.0, 30, (k) => { const s = Math.sin(k * TAU * 2) * envelope(k); return { roll: s * 0.4, x: -s * 0.15, happy: envelope(k) }; }),
];

export default machine({
  id: 'voltorb', size: 0.95, height: R * 2 + 0.08, radius: R, center: R + 0.06,
  mouthBone: 'core', mouthAt: [0, R, R + 0.02],
  pal: { red: { c: 0xf23a32, c2: 0xc8202c }, white: { c: 0xf6f4f0, c2: 0xd4d6e4 }, ink: 0x2a1418 },
  shiny: { red: { c: 0x3c78f0, c2: 0x2a48c0 }, ink: 0x141a34 },
  lines: [0x4a1820], shinyLines: [0x18244e], ao: 0xc0b0d0, glow: 0xffd84a,
  shade: { shade: 0xf0ecff, rim: 0.45, soft: 0.16 },
  glsl,
  bones(S) { S.bone('core', 'root', [0, R, 0]); },
  mesh(G) { G.sphere([0, R, 0], R, { bone: 'core', nu: 96, lats: ballLats(56), bump }); },
  rig: (ctx) => ballRig(ctx, { r: R, lift: 0.08 }),
  anim: {
    battle: K.battle({ angry: 0.6, lean: 0.05 }),
    windup: K.windup(wind), strike: K.strike({ ...strike, z: 0.12 }),
    ...set, fidgets,
  },
});
