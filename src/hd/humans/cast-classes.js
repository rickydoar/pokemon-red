import { K, hsl } from './geo.js';
import { PAT, FACE } from './classes-paint.js';
import { hasHair, hasHat, buildClassHair } from './classes-head.js';
import { dressClass, hasProp, TAG } from './classes-kit.js';

// Trainer classes met beyond Cerulean. cast.js merges these into its class table.
export const CLASS_NAMES = [];

const GOLD = 0xe8b840, INK = 0x2e2e3a, NAVY = 0x2a3e78, RED = 0xd8343c, ROCKET = 0x3a3a48, RRED = 0xe82838;
const dk = (c, d = 0.1) => hsl(c, 0, 0, -d);

export function classCast({ make, SK, WHITE, denim }) {
  // `x` carries the parts built by classes-kit.js.
  const def = (base, skin, hair, eyes, L, o = {}, x = {}) => {
    const sk = SK[skin] ?? skin, fix = (p) => p && [p[0], p[1] === 'skin' ? sk : p[1], p[2]];
    x = { ...x, top: fix(x.top) };
    o = { ...o };
    if (x.top) o.shirtPat = TAG.top;
    if (x.legs) { o.pantsK = K.limb; o.pantsE = TAG.legs; }
    if (x.arms) { o.sleeveK = K.limb; o.sleeveE = TAG.arms; }
    if (x.skirt) o.skirtPat = TAG.skirt;
    if (x.coat) { o.coatK = K.garb; o.coatPat = TAG.coat; }
    if (x.barefoot) Object.assign(o, { shoeStyle: 'sandal', shoeK: 0.95 });
    if (x.hakama) Object.assign(o, { pants: x.hakama.c, legEnd: 0.8, bareLegs: 1 });
    const look = make(base, sk, hair, eyes, L, o);
    look.x = x; look.dress = dressClass; look.classProp = hasProp(look.prop);
    if (hasHair(look.hairStyle) || hasHat(look.hatStyle)) look.hairBuild = buildClassHair;
    return look;
  };
  const boots = (c, c2, top = 0.3) => ({ shoe: c, shoe2: c2, shoeStyle: 'boot', bootTop: top, boot2: c2, sole: dk(c, 0.08) });
  const gi = (c, c2, o = {}) => ({ c, c2, top: 0.9, bot: 0.72, flare: 0.035, ...o });

  const T = {
    sailor: [
      () => def('strong', 'tan', 'black', 'blue', { hairStyle: 'crop', hatStyle: 'dixie', hat: WHITE, hat2: NAVY, acc: NAVY, stance: 'proud', face: { smile: 0.006, brow: 0.1 } },
        { shirt: WHITE, sailor: NAVY, sailor2: WHITE, sleeve: 1.02, sleeveLoose: 0.012, cuffC: NAVY, cuffH: 0.025, pants: WHITE, legs: 7, belt: NAVY, shoe: INK, shoeStyle: 'loafer', shoe2: INK, sole: 0x1e1e24 },
        { neckerchief: RED, flares: WHITE, chest: [PAT.anchor, WHITE, NAVY, -0.09, 1.06, 0.022] }),
      () => def('stout', 'light', 'ginger', 'green', { hairStyle: 'crop', beardStyle: 'full', hatStyle: 'knit', hat: 0xc83a3a, hat2: 0xa82e30, stance: 'proud', muscle: 1, face: { smile: 0.007 } },
        { shirt: WHITE, shirt2: 0x2e5aa8, shirtPat: 10, crew: 0x2e5aa8, sleeve: 0.9, sleeveC: WHITE, sleeve2: 0x2e5aa8, arms: 5, sleeveLoose: 0.01, pants: 0x34405e, legs: 7, legEnd: 0.2, roll: 0x4a5a80, belt: 0x6a4a30, shoe: 0x6a4a34 },
        { neckerchief: 0xf0b030, coil: { c: 0xd8c090, s: -1 } }),
    ],
    gentleman: [
      () => def('man', 'fair', 'white', 'grey', { hairStyle: 'swept', hatStyle: 'tophat', hat: 0x34343f, hat2: 0x8a2a3a, handlebar: 1, monocle: GOLD, prop: 'stick', stance: 'poise', scale: 1.12, face: { age: 0.8, browC: 0xd8d8e0, bt: 0.006, lid: 0.25, smile: 0.004 } },
        { shirt: 0x3a3c4c, shirtCollar: WHITE, sleeve: 0.76, cuffC: WHITE, cuffH: 0.02, glove: WHITE, pants: 0x6a6c7a, shoe: 0x24242c, shoe2: 0x24242c },
        { top: [PAT.suit, WHITE], cravat: 0xa82a3a, tails: 0x3a3c4c, legs: [PAT.pin, 0x9a9caa], corsage: RED }),
      () => def('stout', 'warm', 'grey', 'brown', { hairStyle: 'parted', hatStyle: 'bowler', hat: 0x5a4034, hat2: 0x2e2420, beardStyle: 'walrus', specs: GOLD, specsR: 0.028, stance: 'behind', acc: GOLD, scale: 1.04, face: { age: 0.9, smile: 0.006, blush: 0.45 } },
        { coat: 0x7a5a40, coat2: 0x5a4030, coatK: K.garb, coatPat: 20, coatHem: 0.74, coatOpen: 0.42, lapelC: 0x5a4030, shirt: 0xd8c8a0, shirtCollar: WHITE, bowtie: 0x3a6a50, pants: 0x5a4a40, legs: 7, shoe: 0x4a3024 },
        { corsage: 0xf0c040 }),
    ],
    engineer: [
      () => def('stout', 'warm', 'dark', 'brown', { hairStyle: 'crop', hatStyle: 'hardhat', hat: 0xf4c020, hatMark: [PAT.bolt, 0xf4c020, INK, 0.085, 0.172], prop: 'wrench', stance: 'neutral', muscle: 1, face: { stubble: 0.35, smile: 0.006, open: 0.3 } },
        { shirt: 0xe8e4d8, shirt2: 0x4a6aa8, pat: 13, sleeve: 1.0, glove: 0xc89a58, gloveTop: 0.78, ...denim(0x4a6aa8), shoe: 0x6a4a30 },
        { tools: 0x7a4a2a }),
      () => def('woman', 'bronze', 'black', 'amber', { hairStyle: 'ponytail', tie: 0xf08a20, hatStyle: 'hardhat', hat: 0xf4f4f0, goggles: 0xf08a20, goggleFit: 1.12, lens: 0x3a4a5a, acc: 0xf8d030, stance: 'hip', face: { smile: 0.007 } },
        { shirt: 0xe8742a, crew: 0xc85a20, sleeve: 0.86, sleeveC: 0xe8742a, cuffC: 0xc85a20, glove: 0x4a4a58, gloveTop: 0.78, glove2: 0xf8d030, pants: 0xe8742a, pants2: 0xe8ecf0, legs: 2, legEnd: 0.24, ...boots(0x4a3a34, 0x7a5a48, 0.26) },
        { top: [PAT.hivis, 0xe8ecf0], tools: 0x5a4034, kneepads: 0x4a4a58 }),
    ],
    gambler: [
      () => def('man', 'light', 'dark', 'green', { hairStyle: 'swept', hatStyle: 'visor', hat: 0x3aa86a, hat2: 0x1e5a3a, prop: 'cards', stance: 'poise', acc: GOLD, fringe: 0.3, face: { smile: 0.006, asym: 0.005, brow: 0.15, lid: 0.2 } },
        { shirt: WHITE, shirtCollar: WHITE, vest: 0x8a2a3a, vestTrim: GOLD, vpat: 15, vestOpen: 0.12, collar: false, bowtie: INK, sleeve: 0.84, cuffC: WHITE, pants: INK, legs: 7, shoe: 0x24242c, shoe2: 0x24242c },
        { armband: { c: RED, y: 0.99 }, fob: GOLD }),
      () => def('stout', 'tan', 'grey', 'dark', { hairStyle: 'crop', hatStyle: 'flatcap', hat: 0x8a7458, hat2: 0x5a4a3a, beardStyle: 'stache', prop: 'chips', stance: 'neutral', acc: 0xf8d040, face: { age: 0.7, smile: 0.008, open: 0.35, stubble: 0.3 } },
        { shirt: 0x2e8a8a, shirtCollar: 0x2e8a8a, sleeve: 1.0, sleeveLoose: 0.014, flare: 0.012, shirtHem: 0.78, loose: 0.012, pants: 0xd8c8a8, legs: 7, shoe: 0x8a5a38 },
        { top: [PAT.shirt, 0xf8f0d8], arms: [PAT.floral, 0xf8f0d8], beads: { c: GOLD, n: 13, r: 0.008, low: 1.08, k: K.metal } }),
    ],
    beauty: [
      () => def('woman', 'fair', [0x8a3a5a, 0xd0708a], 'violet', { hairStyle: 'waves', hairLen: 1.06, hairFlower: 0xffe0ec, flowerFit: 1.3, hoops: GOLD, prop: 'handbag', propC: 0xf4e8d8, stance: 'poise', acc: 0xfff0f4, scale: 1.07, face: { lash: 1.6, lid: 0.18, smile: 0.006 } },
        { shirt: 0xe8507a, sleeve: 1.2, skirt: 0xe8507a, skirtHem: 0.4, skirtFlare: 0.13, pleats: 0.35, sash: 0xfff0f4, shoe: 0xc83a64, shoeStyle: 'flat', sole: 0x8a2a48 },
        { top: [PAT.dress, 'skin', 1], skirt: [PAT.dots, 0xfff0f4], face: [FACE.lips, 0xd8405a], bangles: GOLD, beads: { c: 0xfffaf0, n: 13, r: 0.008, low: 1.12 } }),
      () => def('woman', 'warm', 'black', 'amber', { hairStyle: 'updo', tie: 0xf0c040, hairFlower: 0xf06a80, flowerFit: 1.18, prop: 'fan', propC: 0xf6c8d8, propC2: GOLD, stance: 'neutral', acc: 0xf6c8d8, face: { lash: 1.5, smile: 0.005, lid: 0.15 } },
        { shirt: 0x3a5aa8, crew: 0, sleeve: 0.8, skirt: 0x3a5aa8, skirtHem: 0.17, skirtFlare: 0.06, pleats: 0, socks: WHITE, sockTop: 0.3, shoe: RED, shoeStyle: 'sandal', sole: 0x8a5a38 },
        { top: [PAT.kimono, 'skin', 1], skirt: [PAT.floral, 0xf6c8d8], sleeves: { c: 0x3a5aa8, c2: 0xf6c8d8, print: PAT.floral, end: 0.78, wide: 0.035, hang: 0.12 }, obi: { c: 0xe8a030, c2: RED, knot: 0xe8a030 }, face: [FACE.lips, 0xc83040] }),
    ],
    channeler: [
      () => def('woman', 0xf6dcc8, [0x2a2838, 0x4a4a70], 'violet', { hairStyle: 'hime', tie: WHITE, prop: 'juzu', propC: 0x5a3a6a, propC2: 0xb080ff, stance: 'neutral', acc: 0x4a6ac8, fringe: 0.8, face: { smile: -0.001, lid: 0.3, blush: 0.1, iris: 0.85 } },
        { shirt: 0xf4f4f8, crew: 0, sleeve: 0.8, socks: WHITE, sockTop: 0.25, shoe: 0x4a6ac8, shoeStyle: 'sandal', sole: 0xc8b088 },
        { top: [PAT.kimono, 'skin', 0], sleeves: { c: 0xf4f4f8, c2: 0x4a6ac8, end: 0.78, wide: 0.04, hang: 0.14 }, hakama: { c: 0x4a6ac8, c2: 0x3a56a8 }, obi: { c: 0x4a6ac8, c2: WHITE, y0: 0.86, y1: 0.95 } }),
      () => def('woman', 0xe8c8b0, [0x4a3a5a, 0x8a70a8], 'red', { hairStyle: 'veil', prop: 'gohei', stance: 'neutral', acc: 0x7a4aa8, fringe: 1, face: { smile: 0.004, lid: 0.35, blush: 0.1, iris: 0.8 } },
        { shirt: 0xe8e4f0, crew: 0, sleeve: 0.8, skirt: 0x6a4a98, skirtHem: 0.16, skirtFlare: 0.1, pleats: 1, socks: WHITE, sockTop: 0.25, shoe: 0x6a4a98, shoeStyle: 'sandal', sole: 0x5a4a40 },
        { top: [PAT.kimono, 'skin', 0], skirt: [PAT.pleat, 0xc8a8f0], sleeves: { c: 0xe8e4f0, c2: 0x7a4aa8, end: 0.78, wide: 0.04, hang: 0.14 }, obi: { c: 0x6a4a98, c2: 0xc8a8f0, y0: 0.88, y1: 0.96 }, beads: { c: 0x3a2a40, n: 15, r: 0.013, low: 1.06 }, chest: [PAT.moon, 0x3a2a40, 0xd8b0ff, 0, 1.03, 0.028] }),
    ],
    blackbelt: [
      () => def('strong', 'tan', 'black', 'dark', { hairStyle: 'flattop', headband: RED, bandTails: 1, stance: 'guard', acc: RED, scale: 1.12, face: { brow: 0.3, bt: 0.006, smile: 0, tilt: 0.18 } },
        { shirt: 0xf4f2ea, crew: 0, sleeve: 0.86, sleeveLoose: 0.02, flare: 0.015, pants: 0xf4f2ea, baggy: 0.018, legEnd: 0.22, folds: 1.2 },
        { top: [PAT.gi, 'skin'], drape: gi(0xf4f2ea), knot: { c: 0x26262e }, bracer: { c: 0xe8dcc0, print: PAT.wrap, y1: 0.8, e: 0.006 }, barefoot: 1 }),
      () => def('strong', 'deep', 'dark', 'amber', { hairStyle: 'bald', beardStyle: 'goatee', stance: 'cross', acc: 0xf0a030, fringe: 0, scale: 1.14, muscle: 1.3, face: { brow: 0.25, bt: 0.006, smile: 0.002, browC: 0x2a1a14 } },
        { shirt: 0x3e4a78, crew: 0, sleeve: 1.2, pants: 0x3e4a78, baggy: 0.02, taper: 1, legEnd: 0.26 },
        { top: [PAT.gi, 'skin'], drape: gi(0x3e4a78), knot: { c: 0x222228 }, bracer: { c: 0xf0a030, y1: 0.8, k: K.knit }, wraps: { c: 0xe8dcc0, y1: 0.28 }, barefoot: 1 }),
    ],
    psychic: [
      () => def('boy', 'fair', [0x5a3a8a, 0xa070d8], 'violet', { hairStyle: 'mystic', prop: 'spoon', propC: 0xff70d0, stance: 'focus', acc: 0xff70c8, scale: 1.04, face: { lid: 0.3, smile: 0, brow: 0.15, blush: 0.1 } },
        { shirt: 0x4a3a8a, crew: 0, sleeve: 0.76, cuffC: 0xe0c060, glove: WHITE, pants: 0x4a3a8a, pants2: 0xe0c060, legs: 1, fit: 0.4, ...boots(0x2e2a48, 0xe0c060, 0.28) },
        { top: [PAT.robe, 0xe0c060], cape: { c: 0x8a4ab8, inner: 0x3a2a68, bot: 0.5, wide: 0.32, clasp: GOLD }, highCollar: 0x8a4ab8, drape: gi(0x4a3a8a, 0xe0c060, { bot: 0.74, k: K.stripe, e: 4 }) }),
      () => def('woman', 'bronze', [0xd8d0f0, 0xffffff], 'red', { hairStyle: 'bobcut', hairLen: 1.3, circlet: GOLD, gem: 0xff50b0, prop: 'orb', propC: 0xd070ff, stance: 'focus', acc: 0xff70c8, face: { lid: 0.3, smile: 0.002, browC: 0x8a80a8 } },
        { shirt: 0x2e3a78, crew: 0, sleeve: 0.8, skirt: 0x2e3a78, skirtHem: 0.5, skirtFlare: 0.1, pleats: 0.5, sash: GOLD, socks: 0x2a2a48, sockTop: 0.55, ...boots(0x6a3a8a, GOLD, 0.3) },
        { top: [PAT.robe, GOLD], skirt: [PAT.stars, 0xf0d070], sleeves: { c: 0x2e3a78, c2: GOLD, end: 0.8, wide: 0.03, hang: 0.03 }, shawl: { c: 0x8a3a8a, c2: GOLD, k: K.stripe, e: 4, drop: 0.11, pin: GOLD }, orbit: 0xe080ff }),
    ],
    biker: [
      () => def('strong', 'light', 'black', 'grey', { hairStyle: 'pomp', shades: 0x1e1e28, lens: 0x5a6a8a, stance: 'cross', acc: 0xf08a30, fringe: 0.1, face: { smile: 0.005, asym: 0.006, brow: 0.25, stubble: 0.25 } },
        { shirt: 0x34343e, crew: 0, sleeve: 0.76, sleeveLoose: 0.012, glove: 0x2a2a30, fingerless: 1, gloveTop: 0.76, ...denim(0x3a4a6a), legEnd: 0.26, belt: 0x2a2a30, buckle: 0xc8ccd8, ...boots(0x2e2a30, 0x6a6a78, 0.28) },
        { top: [PAT.biker, 0xe8e8e8], highCollar: 0x34343e, chain: 0xc8ccd8 }),
      () => def('stout', 'bronze', [0xd83a3a, 0xff8a40], 'amber', { hairStyle: 'mohawk', beardStyle: 'goatee', stance: 'proud', muscle: 1.2, acc: 0xf0c040, fringe: 0, earrings: 0xc8ccd8, face: { brow: 0.3, smile: 0.006, open: 0.4, bandage: 1 } },
        { shirt: SK.bronze, pat: 19, sleeve: 1.2, vest: 0x3a3440, vestTrim: 0xc8ccd8, vestOpen: 0.45, vestPuff: 0.018, collarC2: 0x3a3440, glove: 0x2a2a30, fingerless: 1, gloveTop: 0.78, pants: 0x4a4a3a, pants2: 0x3a3a2e, legs: 3, legEnd: 0.26, belt: 0x2a2a30, buckle: 0xc8ccd8, ...boots(0x3a2e2a, 0x8a8a98, 0.28) },
        { pads: { c: 0x5a5a68, c2: 0xc8ccd8, one: 1, r: 0.062, k: K.metal }, bracer: { c: 0x2a2a30, y0: 0.76, y1: 0.84 }, chain: 0xc8ccd8, kneepads: 0x2a2a30 }),
    ],
    birdkeeper: [
      () => def('boy', 'light', 'brown', 'blue', { hairStyle: 'messy', hatStyle: 'beret', hat: 0x4a8a6a, hat2: 0x2e5a48, plume: [0xf8f0d8, 0xe8503a], prop: 'cage', stance: 'neutral', scale: 1.0, face: { smile: 0.007, freckles: 0.6 } },
        { shirt: 0xf0e6cc, shirtCollar: 0xf0e6cc, vest: 0x5a9ac8, vestTrim: 0xf0e6cc, vpat: 21, vestOpen: 0.25, collar: false, scarf: 0xe8a030, sleeve: 0.9, pants: 0x8a7a58, pants2: 0x7a6a4a, legs: 3, legEnd: 0.48, short: 1, socks: 0xf0e6cc, socks2: 0x5a9ac8, sockTop: 0.34, shoe: 0x8a5a38, shoeStyle: 'boot', shoe2: 0xc89a68, sole: 0x4a3a30 },
        { binoculars: 0x3a4a5a, chest: [PAT.wing, 0x2e5aa8, WHITE, 0.085, 1.1, 0.02] }),
      () => def('strong', 'warm', 'auburn', 'amber', { hairStyle: 'rake', stance: 'proud', scale: 1.06, acc: GOLD, face: { brow: 0.12, smile: 0.005 } },
        { shirt: 0xe8dcc0, vest: 0x6a8a50, vestTrim: 0xc89a58, vpat: 14, vestOpen: 0.3, collar: false, scarf: 0xc8503a, sleeve: 0.84, pants: 0x6a5a48, legs: 7, legEnd: 0.34, belt: 0x5a3a28, ...boots(0x6a4a30, 0xa87a50, 0.36) },
        { bracer: { c: 0x8a5a34, y1: 0.88, e: 0.02 }, perch: [0x4a8ad8, 0x2e5aa8], binoculars: 0x3a4a5a, pads: { c: 0x8a5a34, one: -1, r: 0.06 } }),
    ],
    cooltrainer: [
      () => def('strong', 'light', [0x3a4a8a, 0x6a80c8], 'blue', { hairStyle: 'rake', stance: 'cool', acc: GOLD, scale: 1.08, muscle: 0.5, face: { style: 0, eh: 0.021, tilt: 0.16, lid: 0.25, brow: 0.2, smile: 0.004, asym: 0.004, bt: 0.0036 } },
        { shirt: 0xd83a3a, crew: 0, sleeve: 0.77, sleeveC: 0xd83a3a, sleeve2: INK, arms: 1, cuffC: INK, glove: INK, fingerless: 1, gloveTop: 0.77, pants: 0x3a3e50, pants2: 0xd83a3a, legs: 1, fit: 0.6, legEnd: 0.3, belt: INK, balls: 3, ...boots(0x3a3a48, 0xd83a3a, 0.32) },
        { top: [PAT.ace, INK], highCollar: INK, pads: { c: INK, c2: GOLD, r: 0.058 } }),
      () => def('man', 'deep', [0xe8e0c8, 0xffffff], 'teal', { hairStyle: 'quiff', stance: 'cross', acc: 0x40d0c0, fringe: 0.1, face: { style: 0, eh: 0.021, tilt: 0.16, lid: 0.25, brow: 0.2, smile: 0.003, browC: 0x8a8070 } },
        { coat: 0x2e6a8a, coat2: 0xe8ecf0, coatK: K.garb, coatPat: 20, coatHem: 0.5, coatOpen: 0.5, lapelC: 0xe8ecf0, coatCollar: 0x2e6a8a, shirt: INK, cuffC: 0xe8ecf0, glove: 0xe8ecf0, gloveTop: 0.8, glove2: 0x40d0c0, pants: INK, fit: 0.4, legEnd: 0.3, belt: 0x8a8a98, ...boots(0x2e4a6a, 0xe8ecf0, 0.34) },
        { top: [PAT.ace, 0x4a5a7a], hipBalls: 0xf0b020 }),
    ],
    acetrainer: [
      () => def('woman', 'fair', [0xc8502a, 0xf09048], 'green', { hairStyle: 'highpony', tie: INK, stance: 'hip', acc: GOLD, face: { tilt: 0.16, lid: 0.18, brow: 0.18, smile: 0.005, asym: 0.003, eh: 0.023 } },
        { shirt: 0xd83a3a, crew: 0, sleeve: 1.2, skirt: INK, skirt2: 0xd83a3a, skirtPat: 4, skirtHem: 0.6, skirtFlare: 0.07, glove: INK, fingerless: 1, gloveTop: 0.84, gauntlet: 0.008, glove2: 0xd83a3a, socks: 0x3a3a48, sockTop: 0.52, socks2: 0xd83a3a, ...boots(0xd83a3a, INK, 0.36) },
        { top: [PAT.ace, INK], highCollar: INK, hipBalls: 0xe03030, pads: { c: INK, c2: GOLD, r: 0.05, one: -1 } }),
      () => def('woman', 'tan', [0x2e6a6a, 0x60b0a0], 'amber', { hairStyle: 'waves', hairLen: 1.1, clipC: GOLD, stance: 'cross', acc: 0xf0c040, face: { tilt: 0.16, lid: 0.22, brow: 0.18, smile: 0.003, eh: 0.022 } },
        { shirt: 0x5a4ab8, crew: 0, sleeve: 0.8, sleeve2: WHITE, arms: 4, cuffC: WHITE, glove: WHITE, gloveTop: 0.8, pants: 0x2e3050, pants2: 0xf0c040, legs: 1, fit: 0.1, folds: 0, legEnd: 0.36, belt: WHITE, balls: 2, ...boots(0xf0f0f4, 0x5a4ab8, 0.4) },
        { top: [PAT.ace, 0x2e3050], cape: { c: 0xf0f0f4, inner: 0x5a4ab8, bot: 0.55, wide: 0.3, clasp: GOLD }, highCollar: 0x2e3050 }),
    ],
    juggler: [
      () => def('boy', 'fair', 'ginger', 'green', { hairStyle: 'messy', hatStyle: 'jester', hat: 0x7a3ab8, hat2: 0x3aa86a, acc: 0xf8c830, prop: 'juggle', stance: 'showman', scale: 1.05, face: { open: 0.5, smile: 0.008, blush: 0.6 } },
        { shirt: 0x7a3ab8, crew: 0, sleeve: 0.78, puff: 0.02, cuffC: 0xf8c830, glove: WHITE, pants: 0x3aa86a, fit: 0.3, folds: 0.2, legEnd: 0.2, belt: 0xf8c830, shoe: 0x7a3ab8, shoeStyle: 'flat', sole: 0xf8c830, shoeK: 1.15 },
        { top: [PAT.diamond, 0x3aa86a], legs: [PAT.diamond, 0x7a3ab8], ruff: WHITE, drape: gi(0x7a3ab8, 0x3aa86a, { print: PAT.diamond, top: 0.87, bot: 0.77, flare: 0.025, jag: 0.05, jags: 10, nu: 40 }) }),
      () => def('man', 'tan', 'dark', 'blue', { hairStyle: 'curly', hatStyle: 'tophat', hatH: 0.17, hat: 0x2e6ac8, hat2: 0xf8c830, prop: 'clubs', stance: 'showman', acc: 0xf8c830, handlebar: 1, face: { open: 0.4, smile: 0.008 } },
        { shirt: WHITE, shirt2: RED, shirtPat: 10, vest: 0x2e6ac8, vestTrim: 0xf8c830, vpat: 15, vestOpen: 0.3, collar: false, bowtie: 0xf8c830, sleeve: 0.8, sleeveC: WHITE, sleeve2: RED, arms: 5, pants: RED, baggy: 0.03, taper: 1, legEnd: 0.2, shoe: 0x2e6ac8, shoe2: 0xf8c830, shoeK: 1.25 },
        { legs: [PAT.hoops, 0xf8c830], ruff: 0xf8c830 }),
    ],
    tamer: [
      () => def('strong', 'bronze', [0x8a4a20, 0xd08a40], 'amber', { hairStyle: 'wild', prop: 'whip', stance: 'poise', acc: 0x4a2a18, scale: 1.12, muscle: 1.2, face: { brow: 0.25, smile: 0.007, open: 0.4 } },
        { shirt: 0xe0a040, crew: 0, sleeve: 1.2, pants: 0x6a4a30, baggy: 0.012, taper: 1, legEnd: 0.3, ...boots(0x5a3a28, 0xc8a070, 0.32) },
        { top: [PAT.tunic, 'skin'], drape: gi(0xe0a040, 0x4a2a18, { print: PAT.tiger, bot: 0.66, jag: 0.06, jags: 8, nu: 32 }), knot: { c: 0x5a3a28, w: 0.018, len: 0.12 }, fangs: 0xf8f0dc, bracer: { c: 0x6a4a30, e: 0.012 }, face: [FACE.paint, 0xc83a2a] }),
      () => def('man', 'light', 'dark', 'blue', { hairStyle: 'swept', hatStyle: 'tophat', hat: 0xb82a34, hat2: GOLD, handlebar: 1, prop: 'whip', propC: INK, stance: 'poise', scale: 1.12, face: { smile: 0.007, brow: 0.15 } },
        { shirt: 0xc82e38, crew: INK, sleeve: 0.76, cuffC: GOLD, cuffH: 0.05, glove: WHITE, epaulet: GOLD, pants: 0xf0e8d8, fit: 0.4, legEnd: 0.38, belt: INK, ...boots(0x2a2a32, GOLD, 0.42) },
        { top: [PAT.tux, GOLD], tails: 0xc82e38, fringeEpaulet: GOLD, highCollar: INK, collarH: 0.04 }),
    ],
    burglar: [
      () => def('man', 'light', 'brown', 'grey', { hairStyle: 'crop', hatStyle: 'knit', hat: 0x3a3e50, hat2: 0x4e5468, stance: 'sneak', face: { smile: 0.006, asym: 0.005, stubble: 0.5, brow: 0.2 } },
        { shirt: 0xf0f0f0, crew: INK, sleeve: 0.78, glove: INK, gloveTop: 0.76, pants: 0x4a4e60, legs: 7, belt: 0x2a2a30, shoe: INK, shoe2: 0x6a6a78 },
        { top: [PAT.hoops, INK], arms: [PAT.hoops, INK], face: [FACE.mask, 0x24242e], sack: 0xc8a878 }),
      () => def('stout', 'warm', 'black', 'green', { hairStyle: 'crop', hatStyle: 'bandana', hat: 0x3a7a5a, hat2: 0xe8f0e0, prop: 'loot', stance: 'sneak', scale: 1.03, face: { brow: 0.25, lid: 0.2, stubble: 0.6, smile: 0.007, open: 0.3 } },
        { shirt: 0x5a5a6a, shirt2: 0x3a3a48, pat: 12, hood: 0x5a5a6a, sleeve: 0.78, cuffC: 0x3a3a48, glove: 0x2a2a30, pants: 0x3a4a44, pants2: 0x2e3a36, legs: 3, shoe: 0x2a2a30, shoe2: 0x3a7a5a },
        { face: [FACE.mask, 0x24242e], tools: 0x4a3a30, neckerchief: 0x3a7a5a }),
    ],
    researcher: [
      () => def('man', 'fair', 'grey', 'red', { hairStyle: 'mad', goggles: 0x5a5a68, goggleFit: 0.9, lens: 0x2a8a4a, specs: 1, specsR: 0.03, prop: 'flask', stance: 'neutral', acc: RRED, fringe: 0, face: { brow: 0.3, smile: 0.007, open: 0.35, age: 0.5, blush: 0.05, browC: 0x6a6a78 } },
        { coat: 0xeef0f2, coatHem: 0.48, coatOpen: 0.6, lapelC: ROCKET, coatCollar: ROCKET, shirt: ROCKET, shirt2: RRED, pat: 11, glove: 0x5a5a68, gloveTop: 0.8, glove2: RRED, pants: ROCKET, legs: 7, belt: 0x8a8a98, shoe: 0x2a2a34, shoe2: RRED },
        { coat: [PAT.lab, ROCKET] }),
      () => def('woman', 'tan', [0x6a4a8a, 0xa080c8], 'green', { hairStyle: 'pixie', shades: 0x2a2a34, lens: 0xd84a5a, prop: 'clip', propC: ROCKET, stance: 'poise', acc: RRED, face: { smile: 0.005, asym: 0.004, brow: 0.2 } },
        { coat: 0xe4e6ec, coatHem: 0.56, coatOpen: 0.6, lapelC: RRED, coatCollar: ROCKET, shirt: ROCKET, shirt2: RRED, pat: 11, pens: 1, glove: 0x60b890, pants: ROCKET, fit: 0.2, folds: 0.2, legEnd: 0.36, belt: 0x8a8a98, ...boots(0x2a2a34, RRED, 0.4) },
        { coat: [PAT.lab, RRED] }),
    ],
    swimmerf: [
      () => def('woman', 'tan', [0x2a4a8a, 0x5a8ad0], 'teal', { hairStyle: 'ponytail', tie: 0xffc030, goggles: 0xffc030, goggleStrap: WHITE, stance: 'hip', acc: 0xffc030, face: { smile: 0.007, eh: 0.023, lid: 0.05 } },
        { shirt: 0x1e8ac8, shirtHem: 0.78, loose: 0, crew: 0, sleeve: 1.2, pants: 0x1e8ac8, pants2: 0xffc030, legs: 1, legEnd: 0.62, fit: 0, folds: 0, shoe: 0x1e8ac8, shoeStyle: 'sandal', sole: WHITE, wrist: WHITE },
        { top: [PAT.swim, 'skin'] }),
      () => def('woman', 'deep', 'black', 'brown', { hairStyle: 'bald', hatStyle: 'swimcap', hat: 0xf05a8a, hat2: WHITE, goggles: WHITE, goggleFit: 1.0, goggleStrap: 0x3a3a58, stance: 'eager', acc: WHITE, fringe: 0.1, face: { smile: 0.008, open: 0.3, eh: 0.023, lid: 0.05 } },
        { shirt: 0xf05a8a, shirt2: SK.deep, pat: 6, shirtHem: 0.78, loose: 0, crew: 0, sleeve: 1.2, pants: 0xf05a8a, pants2: WHITE, legs: 1, legEnd: 0.62, fit: 0, folds: 0, shoe: 0x40c0a0, shoeStyle: 'sandal', sole: WHITE },
        { ring: [0xf8c030, WHITE] }),
    ],
    granny: [
      () => def('woman', 'light', 'white', 'brown', { hairStyle: 'updo', bunY: 0.19, tie: 0x8a5aa8, specs: 0x8a6a50, specsR: 0.03, prop: 'cane', stance: 'elder', scale: 0.95, headScale: 1.0, face: { age: 1, lid: 0.3, smile: 0.007, blush: 0.5, browC: 0xb0b0b8, bt: 0.003, eh: 0.018 } },
        { shirt: 0xf4ecd8, peterpan: WHITE, sleeve: 0.78, sleeveC: 0x8a6aa8, cuffC: 0xb8a0c8, skirt: 0x6a5a80, skirtHem: 0.3, skirtFlare: 0.08, pleats: 0.4, apronSkirt: 0xf8f4ec, sash: 0xf8f4ec, socks: 0xd8c8b8, sockTop: 0.4, shoe: 0x6a4a40, shoeStyle: 'flat' },
        { shawl: { c: 0x8a6aa8, c2: 0xc8b0d8, k: K.stripe, e: 4, drop: 0.16, pin: GOLD, point: 0.8 } }),
      () => def('woman', 'bronze', 'grey', 'dark', { hairStyle: 'perm', prop: 'basket', stance: 'elder', scale: 0.94, headScale: 1.02, earrings: 0xfffaf0, acc: 0xf0c040, face: { style: 3, lash: 1.3, age: 1, smile: 0.008, blush: 0.5, browC: 0x8a8a94, bt: 0.003 } },
        { shirt: 0xf8e0c0, shirt2: WHITE, pat: 22, vest: 0x5a9a78, vestTrim: 0xe8dcc0, vpat: 16, vestOpen: 0.35, collar: false, vestHem: 0.9, sleeveC: 0x5a9a78, sleeve: 0.78, cuffC: 0xe8dcc0, skirt: 0xc86a5a, skirtHem: 0.32, skirtFlare: 0.09, pleats: 0.4, socks: 0xe8dcc0, sockTop: 0.4, shoe: 0x7a4a3a, shoeStyle: 'mary', shoe2: 0xe8dcc0 },
        { skirt: [PAT.floral, 0xfbe8d0], beads: { c: 0xfffaf0, n: 13, r: 0.009, low: 1.1 } }),
    ],
  };
  CLASS_NAMES.length = 0;
  for (const [k, v] of Object.entries(T)) v.forEach((_, i) => CLASS_NAMES.push(i ? k + (i + 1) : k));
  return T;
}
