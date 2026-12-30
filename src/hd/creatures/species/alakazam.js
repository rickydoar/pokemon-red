// Alakazam: a gaunt psychic sage with a spoon in each fist and a long, flaring mustache.
import { psychic, mageMoves, mageSkin, mir, makeFx, K, keys, lerp, smooth, add, mix, norm, dir, frame, cast, onFace, eyeCode, spoon, fist, cuff, whiskerRig, whisker, pauldron, scaled, foot, addClaws } from '../families/alakazam.js';

const HIP = [0.065, 0.33, -0.01], KNEE = [0.19, 0.25, 0.085], ANK = [0.205, 0.1, 0.0];
const SHO = [0.11, 0.565, 0.0], ELB = [0.22, 0.46, -0.01], WRI = [0.31, 0.47, 0.1];
const HC = [0, 0.755, 0.03], HR = [0.122, 0.1, 0.108];
const BRIDGE = [0, 0.775, 0.09], SNOUT = [0, 0.612, 0.232];
const EAR0 = [0.055, 0.79, 0.02], EAR1 = [0.265, 0.975, -0.07], EARN = [0.3, 0.4, 1];
const H = frame(WRI, dir(ELB, WRI), [0.35, 1, 0.15]);
// The head is authored around HC and then enlarged.
const HK = 1.12, HP = [0, 0.69, 0.03], HS = [0, -0.03, 0.01];
const hm = (p) => [HP[0] + (p[0] - HP[0]) * HK + HS[0], HP[1] + (p[1] - HP[1]) * HK + HS[1], HP[2] + (p[2] - HP[2]) * HK + HS[2]];
const ST = whiskerRig([[0.0, 0.655, 0.19], [0.05, 0.638, 0.212], [0.12, 0.648, 0.218], [0.19, 0.69, 0.21], [0.25, 0.745, 0.185], [0.31, 0.8, 0.16], [0.36, 0.835, 0.14]].map(hm), [0.08, 0.36, 0.62]);

let claws = [], grip, bowl, noseAt;
const eye = { w: 0.036 * HK, h: 0.024 * HK, brow: 0.3, slant: 0.8, arch: 0.0, low: 0.8, lowSlant: 0.45, lowBow: 0.45, rx: 1.15, ox: 0.1, ir: [0.12, 0.32], look: [-0.28, -0.15], lash: 0.18, rim: 0.06, glint: 0.5, round: 0.06 };

function build(S) {
  claws = [];
  S.bone('hips', 'root', [0, 0.33, -0.01]);
  S.bone('spine', 'hips', [0, 0.4, -0.005]);
  S.bone('chest', 'spine', [0, 0.48, 0]);
  S.bone('neck', 'chest', [0, 0.6, 0.01]);
  S.bone('head', 'neck', hm(HP));

  S.on('hips');
  S.ball([0, 0.35, -0.005], [0.085, 0.072, 0.072]);
  S.limb([0, 0.35, 0.015], [0, 0.3, 0.025], 0.06, 0.036, { k: 0.04 });
  S.limb([0, 0.37, 0], [0, 0.46, 0], 0.064, 0.06, { bone: 'spine', k: 0.03 });
  S.limb([0, 0.57, 0.01], hm([0, 0.72, 0.03]), 0.045, 0.045, { bone: 'neck', bone2: 'head', k: 0.02 });

  S.shell({ res: 0.004, tris: 3000, group: 'head' }, () => {
    scaled(S, HP, HK, HS, () => {
      S.on('head');
      S.ball(HC, HR);
      S.ball([0, 0.785, 0.075], [0.085, 0.075, 0.08], { k: 0.04 });
      S.both(() => {
        S.ball([0.06, 0.74, 0.06], [0.065, 0.055, 0.075], { k: 0.05 });
        // cheek spurs
        S.limb([0.07, 0.745, 0.06], [0.172, 0.718, 0.06], 0.05, 0.008, { k: 0.025, flat: 0.65, up: [0, 0.3, 1] });
        S.limb([0.11, 0.725, 0.08], [0.012, 0.64, 0.205], 0.028, 0.016, { k: 0.035 });
      });
      S.limb(BRIDGE, SNOUT, 0.07, 0.022, { k: 0.04 });
      S.limb([0, 0.8, 0.12], add(SNOUT, [0, 0.012, 0.004]), 0.03, 0.016, { k: 0.03 });
      S.limb([0, 0.71, 0.06], add(SNOUT, [0, 0.0, -0.012]), 0.055, 0.02, { k: 0.04 });
      S.both(() => {
        S.bone('earL', 'head', EAR0);
        S.tube([EAR0, add(mix(EAR0, EAR1, 0.3), [0, -0.005, 0]), mix(EAR0, EAR1, 0.65), EAR1], [0.085, 0.058, 0.03, 0.005], { flat: 0.55, up: EARN, k: 0.045, group: 'ear' });
      });
    });
    const e = hm([0.052, 0.735, 0.5]);
    eye.at = cast(S, e, [0, 0, -1]);
    eye.n = norm(mix(S.normal(eye.at), norm([0.45, 0.4, 1]), 0.5));
    noseAt = S.surf(hm(add(SNOUT, [0, 0.008, -0.012])), [0.55, 0.35, 1]);
  });
  ST.bones(S);

  S.shell({ res: 0.0045, tris: 950, color: 'armor', group: 'armor' }, () => {
    S.on('chest');
    S.ball([0, 0.525, 0.01], [0.112, 0.11, 0.092]);
    S.limb([0, 0.54, 0.005], [0, 0.42, 0.0], 0.098, 0.075, { k: 0.04 });
    S.both(() => S.ball([0.05, 0.54, 0.058], [0.06, 0.05, 0.05], { k: 0.03 }));
    S.trim(() => S.plane([0, 0.425, 0], [0, -1, 0.15]), 0.012);
    S.carve(() => S.plane([0, 0.62, 0.01], [0, -1, -0.2]), 0.012);
  });

  S.both((sg) => {
    S.bone('padL', 'chest', SHO);
    pauldron(S, [0.158, 0.585, 0], [0.095, 0.08, 0.1], 0.5, 520);
    S.bone('uarmL', 'chest', SHO); S.bone('farmL', 'uarmL', ELB); S.bone('palmL', 'farmL', WRI);
    S.shell({ res: 0.0035, tris: 1050, group: 'limb' }, () => {
      S.limb(SHO, ELB, 0.026, 0.023, { bone: 'uarmL' });
      S.limb(ELB, WRI, 0.024, 0.024, { bone: 'farmL', k: 0.01 });
      const g = fist(S, H, 1.2, 'palmL', [-0.3, 0.25, 1]);
      if (sg > 0) grip = g;
    });
    S.bone('spoonL', 'palmL', grip.o);

    S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('soleL', 'calfL', ANK);
    const list = [], cd = dir(KNEE, ANK);
    S.shell({ res: 0.004, tris: 1150, group: 'limb', floor: 0 }, () => {
      S.limb(HIP, KNEE, 0.038, 0.033, { bone: 'thighL' });
      S.limb(KNEE, mix(KNEE, ANK, 0.4), 0.036, 0.042, { bone: 'calfL', k: 0.01 });
      S.limb(mix(KNEE, ANK, 0.4), ANK, 0.046, 0.058, { bone: 'calfL', k: 0.01 });
      S.limb(ANK, [ANK[0], 0.045, ANK[2] + 0.015], 0.058, 0.075, { bone: 'soleL', k: 0.04 });
      foot(S, frame([ANK[0], 0, ANK[2] + 0.015], [0.35, 0, 1]), 1.25, 'soleL', list, { r: 0.037, len: 0.125, spread: 0.62, k: 0.045, w: 1.3, claw: 0.042, rise: 1.5 });
    });
    if (sg > 0) claws.push(...list);
    // knee guard
    S.shell({ res: 0.004, tris: 400, color: 'armor', group: 'armor' }, () => {
      S.on('calfL');
      S.ball(add(KNEE, [0, 0.005, 0.008]), [0.06, 0.062, 0.058], { dir: cd });
      S.limb(KNEE, add(KNEE, cd, 0.12), 0.058, 0.07, { k: 0.02 });
      S.trim(() => S.plane(add(KNEE, cd, 0.07), cd), 0.01);
    });
  });
  S.mouth({ at: hm(SNOUT), n: [0, 0, 1], none: true });
}

function geo(G) {
  G.both(() => {
    addClaws(G, claws);
    bowl = spoon(G, grip, 0.3, 'spoonL');
    whisker(G, ST, {
      up: [0.2, 0.5, 1], cup: 0.014,
      W: (t) => keys([0.008, 0.009, 0.0105, 0.017, 0.03, 0.046, 0.058, 0.06], t),
      Th: (t) => lerp(0.008, 0.014, smooth(0.2, 0.7, t)),
      tips: [[-1, 0.86], [-0.7, 0.96], [-0.42, 0.88], [-0.1, 1.0], [0.22, 0.9], [0.52, 0.98], [0.78, 0.89], [1, 0.92]],
    });
    const d = dir(ELB, WRI);
    cuff(G, mix(ELB, WRI, 0.35), add(WRI, d, -0.004), [[0.015, 0.03], [0.031, 0], [0.036, 0.08], [0.038, 0.5], [0.04, 0.92], [0.036, 1], [0.015, 0.97]], 'farmL', { nu: 12, nv: 9 });
  });
}

const moves = mageMoves({
  twin: true, arms: { sho: SHO, elb: ELB, wri: WRI },
  tweak: {
    // the signature pose: aloft, knees out, spoons crossed before the chest
    pose: { lev: 0.8, lean: -0.05, toR: [0.35, -0.45, 0.8], toL: [0.35, -0.45, 0.82], aimR: [-0.85, 0.2, 0.5], aimL: [-0.85, 0.2, 0.55], splay: 0.06, lift: 0.05, knee: 0.7, flare: 0.5, psy: 0.6 },
    cast: { drift: 0.5, lev: 1 },
    gather: { lev: 0.8, drift: 0.4 },
    guard: { toR: [0.3, -0.4, 0.85], toL: [0.35, -0.45, 0.85], aim: [-0.8, 0.4, 0.45] },
  },
  fidgets: (C) => [
    // lets both spoons orbit on their own
    C(3.4, [[0, {}], [0.2, { to: [0.6, -0.2, 0.5], aim: [0.2, 1, 0.2], drift: 1, twirl: 0.5, psy: 0.5, hp: -0.1 }], [0.5, { to: [0.6, -0.15, 0.5], aim: [-0.3, 1, 0.3], drift: 1.3, twirl: 0.8, psy: 0.6, hp: -0.15, flare: 0.6 }], [0.8, { to: [0.6, -0.2, 0.5], aim: [0.2, 1, 0.2], drift: 0.8, twirl: 0.4, psy: 0.4 }], [1, {}]]),
  ],
});

export default psychic({
  id: 'alakazam', size: 1.95, height: 1.0, radius: 0.36, center: 0.5, mouthBone: 'head', mouthAt: [0, 0.7, 0.25],
  res: 0.005, tris: 800, skinSoft: 0.015, aoReach: 0.1, faceGroups: ['head'],
  base: { c: 0xf6c23a, c2: 0xe6a22a, lo: 0.05, hi: 0.8 },
  colors: { armor: { c: 0x8e6a66, c2: 0x74544f, lo: 0.2, hi: 0.7 } },
  shiny: { base: { c: 0xf8a0c8, c2: 0xec80b4 }, armor: { c: 0x8a58b0, c2: 0x6c3e94 } },
  pal: { c: [0xfffaf0, 0xd8dce6, 0xfff0b0], iris: 0x2a1c14, iris2: 0x3a2818, iris3: 0x1a100c, outline: 0x5a3a14 }, palShiny: { c: [0xfffaf0, 0xd8dce6, 0xffe4f0], outline: 0x5a1c44 },
  line: 0x3a2410, ao: 0xd8b0a0, glow: 0xff70d0, shade: { spec: 0 },
  build, geo, prep: (g, S) => mageSkin(g, S, { ear0: 0.07, ear1: 0.16, ankle: 0.09, iters: 8 }),
  parts: `if (kind == ${K.hair}) { col = mix(uPal[0], uC[2], smoothstep(.45, .85, vP0.x)); col *= 1.-.08*smoothstep(.6,1.,sin(vP0.y*18.))*smoothstep(.6,.8,vP0.x); }`,
  face: () => eyeCode(eye) + `{ ${onFace(noseAt, [0.4, 0.5, 1])} if (abs(edp) < .02) col = mix(col, uLine, cFill(cEll(e, vec2(.0035, .006)))*.8); }`,
  moves,
  fx: () => [
    ...['L', 'R'].map((s, i) => ({ fx: makeFx({ size: 0.11, seed: i * 1.3, star: 0.6 }), bone: 'spoon' + s, at: i ? mir(bowl) : bowl, gain: (G) => G.psy })),
    { fx: makeFx({ size: 0.32, rings: 0.6, star: 0, front: -0.25, seed: 2 }), bone: 'head', at: hm(HC), gain: (G) => smooth(0.6, 1, G.psy) * 0.7 },
  ],
  rig: {
    arms: { F: H.F, U: H.U, spoon: true, reach: 1.3, drift: [0.03, 0.08, 0.06] }, stache: ST.names, stacheK: { up: 0.1, lag: 0.25, droop: -0.45, sweep: 0.2, out: 0.5 },
    stoop: 0.08, chin: -0.06, glide: 0.08, levH: 0.16, hangY: 0.05, hangP: 0.35, earK: 0.6, toe: 0.17, heel: 0.12,
    fall: { tilt: -1.4, z: -0.1, at: [0, 0.4, 0] },
  },
});
