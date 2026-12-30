import { classCast } from './cast-classes.js';
import { K, hsl } from './geo.js';
import { heroCast } from './cast-heroes.js';

// Hand-authored designs for everyone besides Red and Blue.
const SK = { fair: 0xfad6bc, light: 0xf5c8a8, warm: 0xeab48c, tan: 0xd29a70, bronze: 0xb87c54, deep: 0x8e5a3c };
const EYE = { brown: [0x3a1a14, 0xc07a40], amber: [0x4a2a10, 0xe0a040], green: [0x14402a, 0x60b870], teal: [0x0e4a48, 0x50c8a8], blue: [0x16285a, 0x5a98e8], grey: [0x2a2e3a, 0x8a94a8], violet: [0x301a50, 0xa070d8], red: [0x4a1018, 0xd05050], dark: [0x1e1614, 0x6a5040] };
const HAIR = { black: [0x2e2c38, 0x4a4a66], brown: [0x6a4028, 0xa06a40], dark: [0x46302a, 0x7a5440], auburn: [0x9a4a2a, 0xd07a48], blond: [0xe0b050, 0xf8dc88], grey: [0xa8a8b4, 0xd8d8e0], white: [0xdcdce4, 0xf8f8ff], ginger: [0xc8602a, 0xf09a48] };
const WHITE = 0xf6f3ec;

const BASE = {
  boy: { build: 'boy', scale: 1, headScale: 1, stance: 'neutral', face: { tilt: 0.08, smile: 0.004, bt: 0.0032 }, o: {} },
  kid: { build: 'boy', scale: 0.87, headScale: 1.08, stance: 'eager', face: { eh: 0.025, smile: 0.006, blush: 0.45, tilt: 0.04 }, o: { legEnd: 0.54, short: 1, socks: WHITE, sockTop: 0.22 } },
  girl: { build: 'girl', scale: 0.97, headScale: 1.02, stance: 'soft', face: { style: 1, lash: 1.4, eh: 0.025, blush: 0.5, bt: 0.0022, tilt: 0.03, smile: 0.005 }, o: { shoeStyle: 'flat', sole: 0x6a4a40 } },
  woman: { build: 'girl', scale: 1.05, headScale: 0.95, stance: 'soft', face: { style: 1, lash: 1.35, eh: 0.021, ew: 0.026, blush: 0.4, bt: 0.0024, tilt: 0.08, lid: 0.12, smile: 0.005, by: 0.037 }, o: { shoeStyle: 'loafer', sole: 0x4a3a34, shoe2: 0xc8a060 } },
  man: { build: 'man', scale: 1.09, headScale: 0.92, jaw: 1.1, armOut: 0.012, stance: 'neutral', face: { style: 2, eh: 0.018, ew: 0.025, iris: 0.9, blush: 0.15, bt: 0.0042, lash: 0.85, mw: 0.018, by: 0.035, smile: 0.003 }, o: { shoeStyle: 'loafer', sole: 0x3a3030, shoe2: 0x8a6a50 } },
  strong: { build: 'athletic', scale: 1.1, headScale: 0.93, jaw: 1.1, armOut: 0.02, muscle: 1, stance: 'proud', face: { style: 2, eh: 0.019, ew: 0.025, iris: 0.92, blush: 0.12, bt: 0.0045, lash: 0.9, mw: 0.018, by: 0.036, smile: 0.003 }, o: {} },
  stout: { build: 'stout', scale: 1.06, headScale: 0.96, jaw: 1.2, armOut: 0.035, stance: 'proud', face: { style: 2, eh: 0.017, ew: 0.024, bt: 0.0048, blush: 0.3, smile: 0.005, mw: 0.02, by: 0.034 }, o: { shoeStyle: 'boot', sole: 0x4a3a30, shoe2: 0xa07a58 } },
};

function make(base, skin, hair, eyes, L, o = {}) {
  const B = BASE[base], [h1, h2] = Array.isArray(hair) ? hair : HAIR[hair], [c1, c2] = EYE[eyes];
  const outfit = { shirt: 0x888888, pants: 0x444a5a, shoe: 0x5a4034, sleeve: 1.0, ...B.o, ...o };
  if (outfit.crew === undefined) outfit.crew = outfit.coat || outfit.vest || outfit.shirtCollar || outfit.peterpan || outfit.sailor || outfit.scarf || outfit.sleeve > 1.12 ? 0 : hsl(outfit.shirt, 0, 0, -0.08);
  if (outfit.skirt) Object.assign(outfit, { pants: outfit.skirt, bareLegs: 1, fit: 0, folds: 0, shirtHem: 0.9, loose: 0 });
  if (outfit.coat) { outfit.sleeveC ??= outfit.coat; outfit.sleeve = o.sleeve ?? 0.745; }
  if (outfit.vest) { outfit.sleeveC ??= outfit.shirt; outfit.vestTrim ??= hsl(outfit.vest, 0, 0, -0.1); outfit.vestPat ??= 2; }
  if (outfit.belt) outfit.shirtHem ??= 0.86;
  if (outfit.pat) { outfit.shirtK = K.garb; outfit.shirtPat = outfit.pat; }
  if (outfit.vpat) { outfit.vestK = K.garb; outfit.vestPat = outfit.vpat; }
  if (outfit.legs) { outfit.pantsK = K.limb; outfit.pantsE = outfit.legs; }
  if (outfit.arms) { outfit.sleeveK = K.limb; outfit.sleeveE = outfit.arms; }
  const { face, ...rest } = L;
  return { build: B.build, scale: B.scale, headScale: B.headScale, jaw: B.jaw, armOut: B.armOut, muscle: B.muscle, stance: B.stance, skin: SK[skin] ?? skin, hair: h1, hair2: h2, hairStyle: 'messy', cast: 1,
    ...rest, face: { ...B.face, c1, c2, browC: hsl(h1, 0, 0, -0.08), ...face }, outfit };
}
const denim = (c, c2 = hsl(c, 0, -0.1, 0.15)) => ({ pants: c, pants2: c2, pantsK: K.denim });

// ---------- heroes ----------
const HEROES = {
  brock: () => make('strong', 0xc48a5e, [0x5a3a28, 0x8e6040], 'dark', { hero: 1, hairStyle: 'brock', scale: 1.12, stance: 'cross', seed: 31, fringe: 0, acc: 0xf0d080, jaw: 1.14,
    face: { style: 3, ew: 0.028, eh: 0.02, tilt: 0.14, lash: 1.35, bt: 0.0062, by: 0.03, brow: 0.1, smile: 0.004, mw: 0.02, blush: 0.06, lashC: 0x2a1810 } },
  { shirt: 0x4e6a3a, vest: 0xf08a2c, vestTrim: 0x7aa040, vpat: 21, vestOpen: 0.17, vestV: 0.75, vestPuff: 0.024, vestHem: 0.895, collarC2: 0x7aa040, collarH: 0.03, sleeve: 1.01, sleeveLoose: 0.008,
    pants: 0x8a6444, pants2: 0x7a5638, legs: 3, baggy: 0.008, taper: 1, legEnd: 0.15, belt: 0x4a3024, buckle: 0xd8b050, balls: 2, pouches: 0x6a4a30,
    shoe: 0x6a7a58, shoe2: 0xf0ece0, shoeStyle: 'high' }),
  misty: () => make('girl', SK.fair, [0xf07a28, 0xffb050], 'teal', { hero: 1, hairStyle: 'misty', tie: 0x3a78d8, stance: 'hip', seed: 41, acc: 0xf0a830,
    face: { tilt: 0.12, lid: 0.1, brow: 0.08, smile: 0.007, mw: 0.017, browC: 0xc05a20 } },
  { shirt: 0xf8d040, shirt2: SK.fair, pat: 7, shirtHem: 0.955, loose: 0.002, sleeve: 1.2, suspenders: 0xdc3438, ...denim(0x3a68b8, 0x7aa0dc), legEnd: 0.63, short: 1, roll: 0x8aaee0, waist: 0.9, waistband: 0x34589e,
    socks: WHITE, sockTop: 0.2, socks2: 0xdc3438, shoe: 0xdc3438, shoe2: WHITE, shoeStyle: 'high', sole: 0xf0ece4 }),
  oak: () => make('man', SK.light, [0xb4a48c, 0xdccfb8], 'dark', { hero: 1, hairStyle: 'oak', scale: 1.1, stance: 'behind', seed: 51, fringe: 0.1, jaw: 1.14,
    face: { bt: 0.0075, by: 0.033, browC: 0x6e5e4e, smile: 0.006, mw: 0.022, age: 1, eh: 0.016, ew: 0.024, lid: 0.2, blush: 0.15 } },
  { coat: 0xf6f5f0, coat2: 0xb4b8c8, coatHem: 0.46, shirt: 0xb83a3a, shirt2: 0x9a2e30, pat: 1, shirtCollar: 0xa83232, pens: 1, pants: 0xb8a078, legs: 7, belt: 0x5a3a28, shoe: 0x7a4a30, shoe2: 0x6a3e28, cuffC: 0xe4e4e8 }),
  mom: () => make('woman', SK.fair, [0x8e4a2c, 0xc87a4c], 'brown', { hero: 1, hairStyle: 'mom', tie: 0xe86a80, stance: 'soft', clasp: 1, seed: 61, earrings: 0xf8f0e0,
    face: { smile: 0.006, blush: 0.5, lid: 0.08 } },
  { shirt: 0xf8dc80, shirt2: WHITE, pat: 22, peterpan: WHITE, vest: 0xe87890, vestTrim: 0xf6a8b8, vpat: 16, vestOpen: 0.42, vestPuff: 0.014, collar: false, vestHem: 0.93, sleeveC: 0xe87890, sleeve: 0.86, cuffC: 0xf6a8b8, sash: 0x5e4488,
    skirt: 0x7a5aa8, skirtHem: 0.42, skirtFlare: 0.11, pleats: 0.6, skirt2: 0xa88ad0, skirtPat: 4, shoe: 0xc85a70, shoeStyle: 'mary', shoe2: SK.fair, sole: 0x7a4a50 }),
  nurse: () => make('woman', SK.fair, [0xf48aa8, 0xffc0d0], 'blue', { hero: 1, hairStyle: 'joy', hatStyle: 'nurse', stance: 'soft', clasp: 1, seed: 71, scale: 1.03,
    face: { browC: 0xd06a88, smile: 0.006, eh: 0.024, lid: 0.05, blush: 0.6 } },
  { shirt: 0xf48aa4, peterpan: 0xffffff, bowtie: 0xe8506e, sleeve: 1.04, puff: 0.018, cuffC: 0xffffff, cuffH: 0.02, skirt: 0xf48aa4, skirtHem: 0.55, skirtFlare: 0.12, pleats: 0.4, petticoat: 0xffffff,
    apron: 0xfdfbfb, apron2: 0xf8b8c8, apronTop: 1.1, apronPocket: 0xf8b8c8, apronMark: 6, markC: 0xffffff, markC2: 0xe8405a, socks: 0xffffff, sockTop: 0.24, shoe: 0xfdfbfb, shoeStyle: 'mary', shoe2: 0xffffff, sole: 0xe8b0c0 }),
  bill: () => make('boy', SK.light, [0x7a4a2c, 0xb87a48], 'green', { hero: 1, hairStyle: 'bill', scale: 1.04, stance: 'hip', seed: 81, acc: 0xf0c850,
    face: { smile: 0.007, eh: 0.024, brow: -0.05 } },
  { shirt: 0xf4f2ec, shirtCollar: 0xf4f2ec, vest: 0x3f9a78, vestTrim: 0x2e7a5e, vpat: 15, vestOpen: 0.12, collar: false, tie: 0xe0a030, sleeve: 0.84, cuffC: 0xe0e0e0, cuffH: 0.04,
    ...denim(0x4a5a8a), legEnd: 0.15, roll: 0x8090c0, shoe: 0x3f9a78, shoe2: WHITE, wrist: 0x303848, watch: 0x60c0f0, pouch: 0xc8783a }),
};
Object.assign(HEROES, heroCast({ make, SK, HAIR, EYE }));

// ---------- trainer classes, with variants ----------
const kid = (skin, hair, eyes, shirt, c2, pants, L = {}, o = {}) => make('kid', skin, hair, eyes, { hatStyle: 'cap', hat: c2, capLogo: 2, acc: WHITE, ...L, face: { open: 0.45, ...L.face } },
  { shirt, shirt2: c2, shirtPat: 4, crew: c2, cuffC: c2, cuffH: 0.02, ...denim(pants), socks2: c2, shoe: c2, shoe2: WHITE, ...o });
const bug = (skin, hair, eyes, c, c2, L = {}, o = {}) => make('kid', skin, hair, eyes, { hatStyle: 'straw', hat: 0xecca78, hat2: c2, prop: 'net', propC: c2, stance: 'neutral', ...L },
  { shirt: WHITE, shirtPat: 5, shirt2: 0x8a8a90, shirtCollar: WHITE, pants: c, legs: 3, pants2: hsl(c, 0, 0, -0.06), legEnd: 0.52, roll: hsl(c, 0, 0, 0.1), belt: 0x6a4a30, socks: 0xf0ece0, sockTop: 0.3, socks2: c, shoe: 0x7a5a40, shoe2: 0xe8dcc0, bugbox: 0x58b868, ...o });
const lass = (skin, hair, eyes, c, c2, L = {}, o = {}) => make('girl', skin, hair, eyes, { hairStyle: 'bobcut', scale: 0.94, ...L },
  { shirt: WHITE, sailor: c, sailor2: WHITE, bigBow: c2, cuffC: c, cuffH: 0.025, skirt: c, skirt2: WHITE, skirtPat: 4, socks: 0x3a3a50, sockTop: 0.4, shoe: 0x7a4a34, shoeStyle: 'loafer', shoe2: 0x6a3e2c, ...o });
const hiker = (skin, hair, eyes, shirt, c2, L = {}, o = {}) => make('stout', skin, hair, eyes, { hairStyle: 'crop', beardStyle: 'full', pack: 0xc8603a, pack2: 0x8a4030, flap: 0xa84a34, strap: 0x5a4030, bigPack: 0x4a8a9a, prop: 'pole', stance: 'neutral', ...L },
  { shirt, shirt2: c2, pat: 8, shirtCollar: c2, sleeve: 0.95, cuffC: c2, pants: 0x8a7a58, pants2: 0x7a6a4a, legs: 3, legEnd: 0.5, short: 1, belt: 0x5a3a28, canteen: 0x8aa0b0, socks: 0xe8e0d0, socks2: c2, sockTop: 0.3, shoe: 0x8a5a38, shoe2: 0xc89a68, shoeK: 1.1, ...o });
const rocket = (base, skin, hair, L = {}, o = {}) => make(base, skin, hair, 'grey', { hatStyle: 'cap', hat: 0x34343f, hat2: 0x4a4a58, capLogo: 3, acc: 0xe82838, stance: 'proud', ...L, face: { tilt: 0.18, brow: 0.25, lid: 0.22, smile: -0.002, blush: 0.1, ...L.face } },
  { shirt: 0x3a3a48, shirt2: 0xe82838, pat: 11, sleeve: 0.8, crew: 0x50505e, glove: 0xe4e4ea, gloveTop: 0.82, gauntlet: 0.012, glove2: 0xb8b8c4, pants: 0x3a3a48, fit: 0.3, folds: 0.3, belt: 0x8a8a98, buckle: 0xe8c050, balls: 2,
    shoe: 0xd8d8e0, shoe2: 0xb8b8c4, shoeStyle: 'boot', bootTop: 0.36, boot2: 0xa8a8b8, sole: 0x4a4a55, ...o });
const nerd = (skin, hair, eyes, tie, L = {}, o = {}) => make('boy', skin, hair, eyes, { hairStyle: 'bowl', specs: 1, specsR: 0.036, stance: 'shy', scale: 1.02, ...L },
  { shirt: 0xf4f4f2, shirtPat: 5, shirt2: 0x9a9aa8, shirtCollar: 0xf4f4f2, tie, pens: 1, pants: 0x5a5a78, legs: 7, legEnd: 0.17, socks: WHITE, sockTop: 0.2, belt: 0x3a3038, waist: 0.93, shoe: 0x4a3a34, shoeStyle: 'loafer', shoe2: 0x3a2e2a, sole: 0x2a2424, ...o });
const swimmer = (skin, hair, eyes, c, c2, L = {}, o = {}) => make('strong', skin, hair, eyes, { hairStyle: 'swept', goggles: c2, fringe: 0.1, acc: 0xffffff, ...L, face: { smile: 0.006, ...L.face } },
  { shirt: SK[skin] ?? skin, pat: 19, shirtHem: 0.86, loose: 0, sleeve: 1.2, pants: c, pants2: c2, legs: 8, legEnd: 0.55, short: 1, shoe: c, shoeStyle: 'sandal', sole: 0xf0ece4, ...o });
const clerk = (base, skin, hair, eyes, L = {}) => make(base, skin, hair, eyes, { hairStyle: 'parted', hatStyle: 'cap', hat: 0x3a6ac0, hat2: WHITE, capLogo: 4, acc: 0x3a6ac0, stance: 'behind', ...L },
  { shirt: 0xf4f4f2, shirtCollar: 0xf4f4f2, sleeve: 1.0, cuffC: 0x3a6ac0, cuffH: 0.02, apron: 0x3a6ac0, apron2: 0x6a9ae0, apronMark: 4, markC: 0xe03030, markC2: 0xffffff, apronHem: 0.62, apronPocket: 0x2e58a8, apronW: 0.9, pants: 0x4a5068, legs: 7, shoe: 0x3a3a48 });
const camper = (skin, hair, eyes, c, c2, L = {}, o = {}) => make('kid', skin, hair, eyes, { scale: 0.92, headScale: 1.04, hatStyle: 'bucket', hat: 0xd8c090, hat2: c, pack: 0x5a8a50, pack2: 0x3e6a40, flap: 0x4a7a48, strap: 0x6a4a30, ...L },
  { shirt: c, shirt2: hsl(c, 0, 0, 0.2), shirtPat: 5, shirtCollar: c, scarf: c2, pants: 0xb89a68, pants2: 0xa88a58, legs: 3, belt: 0x6a4a30, socks: 0xe8dcc0, socks2: c, sockTop: 0.3, shoe: 0x8a5a38, shoeStyle: 'boot', shoe2: 0xc89a68, sole: 0x4a3a30, ...o });

const CLASSES = {
  kid: [
    () => kid(SK.light, 'dark', 'brown', 0xf4c030, 0x3a6ad0, 0x3a5a9a),
    () => kid(SK.tan, 'black', 'dark', 0x58b868, 0xf08a30, 0x6a6a80, { hatStyle: 'redcap', hat2: WHITE, stance: 'proud', face: { bandage: 1 } }, { shirtPat: 10, arms: 5, sleeve2: 0xf08a30 }),
    () => kid(SK.fair, 'ginger', 'green', 0xe85a50, 0x3a4a7a, 0xb89a68, { capLogo: 4, hat2: WHITE, acc: 0xe85a50, face: { freckles: 0.8 } }, { pat: 10, pantsK: K.limb, legs: 3, pants2: 0xa88a58, wrist: WHITE }),
    () => kid(SK.deep, 'black', 'amber', 0x40a8c8, 0xf4c030, 0x4a4a6a, { hatStyle: null, hairStyle: 'curly' }, { pat: 4, sleeveC: 0xf4c030 }),
    () => kid(SK.warm, 'brown', 'blue', 0x8a6ad0, 0xf4f0e8, 0x4a5a7a, { hat: 0x6a4ab0, hatStyle: 'beanie', hat2: 0xf4f0e8, acc: 0xf0c040 }, { pat: 12, hood: 0xf4f0e8, sleeve: 0.8, shoe: 0x6a4ab0, socks2: 0x8a6ad0 }),
  ],
  bug: [
    () => bug(SK.light, 'dark', 'brown', 0x4a7a50, 0x3f78c0),
    () => bug(SK.warm, 'black', 'dark', 0x6a6a9a, 0xd85a40, { specs: 1, face: { smile: 0.002 } }, { shirt: 0xd8ecd8, shirtCollar: 0xd8ecd8 }),
    () => bug(SK.fair, 'brown', 'green', 0x8a6a48, 0x48a060, { face: { freckles: 0.8, open: 0.4 } }, { shirt: 0xf8e8a0, shirtCollar: 0xf8e8a0, bugbox: 0xe8a030 }),
    () => bug(SK.bronze, 'black', 'amber', 0x3a6a8a, 0xe8a030, { scale: 0.9 }, { shirt: 0xe0ecf8, shirtCollar: 0xe0ecf8, scarf: 0x58b868, bugbox: 0x58b868 }),
  ],
  lass: [
    () => lass(SK.fair, 'brown', 'brown', 0x34509a, 0xd83a48, { hairBow: 0xd83a48 }),
    () => lass(SK.light, 'black', 'violet', 0x8a4a8a, 0xf0b040, { hairStyle: 'twintails', tie: 0xf0b040, stance: 'hip' }, { socks: WHITE }),
    () => lass(SK.tan, 'auburn', 'green', 0x3a7a6a, 0xf08a70, { hairStyle: 'ponytail', tie: 0xf08a70, clipC: 0xf0c040 }, { socks: WHITE, socks2: 0x3a7a6a, sockTop: 0.3 }),
    () => lass(SK.fair, 'blond', 'blue', 0xc8506a, 0x3a4a8a, { hairStyle: 'flowing', alice: 0xc8506a }, { socks: WHITE, sockTop: 0.26 }),
  ],
  hiker: [
    () => hiker(SK.tan, 'dark', 'brown', 0xd8a050, 0xa84a30),
    () => hiker(SK.light, 'ginger', 'blue', 0x6a8ac0, 0x3a4a8a, { hatStyle: 'hardhat', hat: 0xf0c030, lamp: 1, pack: 0x5a8a60, pack2: 0x3e6a48, flap: 0x4a7a50, bigPack: 0xd8a040, prop: null, stance: 'proud' }),
    () => hiker(SK.deep, 'black', 'amber', 0x70a878, 0x3a6a50, { hatStyle: 'ranger', hat: 0xb89868, beardStyle: 'trim', pack: 0x4a78b0, pack2: 0x34588a, flap: 0x3e68a0, bigPack: 0xd86a50 }),
    () => hiker(SK.warm, 'grey', 'grey', 0xb87a9a, 0x6a4a7a, { hatStyle: 'beanie', hat: 0x6a4a7a, hat2: 0xe8d8c0, pack: 0xc89a40, pack2: 0x9a7030, flap: 0xb0843a, bigPack: 0x6a8a50, prop: null, stance: 'proud' }),
  ],
  rocket: [
    () => rocket('man', SK.light, 'black', { hairStyle: 'crop' }),
    () => rocket('woman', SK.fair, [0xa83a50, 0xe06a78], { hairStyle: 'pixie', stance: 'hip', face: { blush: 0.25, smile: 0.003 } }, { skirt: 0x3a3a48, skirtHem: 0.6, skirtFlare: 0.06, pleats: 0.3, bootTop: 0.45 }),
  ],
  nerd: [
    () => nerd(SK.fair, 'dark', 'dark', 0xc03a3a),
    () => nerd(SK.warm, 'black', 'blue', 0x3a8a5a, { hairStyle: 'parted', specs: 0x6a4a30, specsSq: 1, prop: 'book', stance: 'neutral' }, { vest: 0xc8a060, vestTrim: 0x8a6a40, vpat: 16, collar: false, pens: 0, pants: 0x7a6a58 }),
  ],
  swimmer: [
    () => swimmer(SK.tan, 'black', 'blue', 0x2a7ad0, 0xf8c030, {}, { wrist: 0xf8c030 }),
    () => swimmer(SK.bronze, 'blond', 'teal', 0xe8503a, 0xffffff, { stance: 'hip' }, { towel: WHITE, towel2: 0xe8503a, shirt: 0x2a3a5a, shirt2: 0xe8503a, pat: 5, sleeve: 1.0, sleeveC: 0xe8503a, sleeveLoose: 0.004, crew: 0x2a3a5a }),
  ],
  clerk: [
    () => clerk('man', SK.light, 'brown', 'brown'),
    () => clerk('woman', SK.tan, 'dark', 'amber', { hairStyle: 'ponytail' }),
  ],
  oldman: [
    () => make('man', SK.warm, 'white', 'grey', { hairStyle: 'elder', beardStyle: 'long', stance: 'old', scale: 1.03, fringe: 0, prop: 'cane', face: { browC: 0xf4f4f4, bt: 0.0065, lid: 0.35, blush: 0.4, age: 0.8 } },
      { vest: 0x8a6a8a, vestTrim: 0xb8a0b8, vpat: 16, collar: false, shirt: 0xf0e8d4, shirtCollar: 0xf0e8d4, sleeveC: 0x8a6a8a, sleeve: 0.75, cuffC: 0xb8a0b8, pants: 0x6a6478, legs: 7, shoe: 0x6a4a38 }),
  ],
  camper: [
    () => camper(SK.warm, 'brown', 'brown', 0x5a8a58, 0xf0a030),
    () => camper(SK.tan, 'black', 'dark', 0xb8783a, 0x4a8ac0, { hat: 0x8a7a60, pack: 0x8a5a40, pack2: 0x6a4030, flap: 0x7a4a36, stance: 'proud', face: { brow: 0.15 } }),
    () => camper(SK.light, 'blond', 'blue', 0x4a78a8, 0xe85a40, { hatStyle: null, hairStyle: 'quiff', fringe: 0.1, pack: 0xc86a3a, pack2: 0x9a4a30, flap: 0xb05a34, face: { brow: 0.15, asym: 0.003 } }, { wrist: 0xe85a40, balls: 2 }),
  ],
};
Object.assign(CLASSES, classCast({ make, SK, WHITE, denim }));

// ---------- named townsfolk ----------
const FOLK = {
  vale: () => make('woman', SK.bronze, [0x3a3448, 0x6a6488], 'amber', { hairStyle: 'topbun', tie: 0x30a0a0, specs: 0x2e2a30, goggles: 0xc89040, goggleFit: 0.95, goggleStrap: 0x6a4a30, prop: 'fossil', stance: 'neutral', face: { smile: 0.006, eh: 0.024, lid: 0.05, iris: 1.05 } },
    { coat: 0xeef0f0, coat2: 0xa8b8c0, coatHem: 0.5, shirt: 0x2e8a8a, shirtPat: 10, shirt2: 0x3aa0a0, crew: 0x2e8a8a, pens: 1, lanyard: 0xc89040, glove: 0x6ab8d8, pants: 0x5a5068, legs: 7, shoe: 0x5a4a50 }),
  aide: () => make('man', SK.tan, 'black', 'dark', { hairStyle: 'crop', specs: 0x3a4a6a, specsSq: 1, prop: 'clip', scale: 1.06 },
    { coat: 0xf0f2f4, coat2: 0xb0b8c8, coatHem: 0.66, shirt: 0x5a80b8, shirtCollar: 0x5a80b8, tie: 0x2e4a7a, lanyard: 0xd84a3a, pants: 0x5a6070, legs: 7, shoe: 0x4a4048 }),
  officer: () => make('woman', SK.light, [0x2a8a90, 0x60c0b8], 'red', { hairStyle: 'bobcut', hairLen: 1.3, hatStyle: 'peaked', hat: 0x2e4a8a, hat2: 0x1e2a4a, acc: 0xf0c040, stance: 'hip', face: { brow: 0.12, smile: 0.004 } },
    { shirt: 0x3a5aa8, shirt2: 0x2a3e78, pat: 3, shirtCollar: 0x3a5aa8, tie: 0xc83a3a, badge: 3, epaulet: 0xf0c040, sleeve: 1.0, glove: WHITE, gloveTop: 0.78, belt: 0x2a2a34, pouches: 0x3a3a48, skirt: 0x2a3e78, skirtHem: 0.56, skirtFlare: 0.06, pleats: 0.6, shoe: 0x2a2a34, shoeStyle: 'boot', shoe2: 0x4a4a58, bootTop: 0.3, sole: 0x1e1e24 }),
  guard: () => make('strong', SK.warm, 'dark', 'grey', { hairStyle: 'crop', hatStyle: 'peaked', hat: 0x5a3a8a, hat2: 0x2a2040, acc: 0xf0c040, prop: 'staff', propC: 0x7a4ac0, stance: 'neutral', scale: 1.13, face: { brow: 0.15, smile: 0 } },
    { shirt: 0x5a3a8a, shirt2: 0x3e2a68, pat: 3, sleeve: 0.75, arms: 2, sleeve2: 0xf0c040, crew: 0xf0c040, epaulet: 0xf0c040, badge: 9, badgeC: 0xf0c040, badgeC2: 0xc8a0ff, glove: WHITE, gloveTop: 0.8, belt: WHITE, pants: 0x3e2a68, pants2: 0xf0c040, legs: 1, shoe: 0x2a2434, shoeStyle: 'boot', shoe2: 0x4a4060, bootTop: 0.34, sole: 0x1e1a24 }),
  warden: () => make('man', SK.tan, 'brown', 'blue', { hairStyle: 'crop', beardStyle: 'stache', hatStyle: 'peaked', hat: 0xf4f4f0, hat2: 0x2a6aa8, acc: 0xf0c040, hatEmblem: 12, prop: 'baton' },
    { shirt: 0xf4f4f0, vest: 0x2a8ac8, vestTrim: 0xf8d040, vpat: 14, collarC2: 0x2a8ac8, sleeve: 0.95, whistle: 0xf0c040, pants: 0x2e4a78, pants2: WHITE, legs: 1, belt: 0x2a2a34, shoe: 0x2e3a50 }),
  coach: () => make('strong', SK.bronze, 'black', 'dark', { hairStyle: 'crop', headband: 0xe84040, prop: 'clip', stance: 'neutral', face: { smile: 0.008, mw: 0.021, stubble: 0.3 } },
    { shirt: 0xd8403a, shirt2: 0x2e3a6a, pat: 2, sleeve: 0.76, arms: 4, sleeve2: WHITE, cuffC: 0x2e3a6a, crew: 0x2e3a6a, whistle: 0xf8d040, pants: 0x2e3a6a, pants2: WHITE, legs: 4, shoe: WHITE, shoe2: 0xd8403a }),
  gardener: () => make('woman', SK.warm, 'auburn', 'green', { hairStyle: 'braids', tie: 0x6ab060, hatStyle: 'sun', hat: 0xf0d898, hat2: 0x6ab060, hatFlower: 0xf06a80, prop: 'can', stance: 'neutral', face: { freckles: 0.7 } },
    { shirt: 0xf8ecd0, shirt2: 0x5a9a58, pat: 13, sleeve: 0.98, puff: 0.01, glove: 0xe8c060, gloveTop: 0.77, pants: 0x5a9a58, pants2: 0x4a8a4a, legs: 3, legEnd: 0.3, roll: 0x8ac080, shoe: 0xe8b040, shoeStyle: 'boot', shoe2: 0xd09a30, bootTop: 0.3, boot2: 0xf0d070, sole: 0x6a5a40 }),
  cyclist: () => make('boy', SK.tan, 'black', 'amber', { hairStyle: 'messy', hatStyle: 'helmet', hat: 0xe8403a, hat2: WHITE, shades: 0x2a3a6a, lens: 0xf08a40, acc: 0xf8d040, scale: 1.04, stance: 'hip' },
    { shirt: 0xf4f4f0, shirt2: 0xe8403a, pat: 4, sleeve: 0.99, sleeveC: 0xe8403a, sleeveLoose: 0.004, flare: 0, loose: 0.002, glove: 0x2e3040, fingerless: 1, gloveTop: 0.75, pants: 0x2e3040, pants2: 0xe8403a, legs: 1, fit: 0, folds: 0, legEnd: 0.5, socks: WHITE, socks2: 0xe8403a, sockTop: 0.24, shoe: 0x2e3040, shoe2: 0xf8d040 }),
  angler: () => make('man', SK.tan, 'grey', 'blue', { hairStyle: 'crop', beardStyle: 'trim', hatStyle: 'bucket', hat: 0x8a9a68, hat2: 0x5a6a48, lure: 1, prop: 'rod', face: { age: 0.5, smile: 0.005 } },
    { shirt: 0x6a9ac8, shirt2: 0x3a5a8a, pat: 8, vest: 0xc8b080, vestTrim: 0x8a7a58, vpat: 14, vestOpen: 0.25, collar: false, sleeve: 0.86, cuffC: 0x6a9ac8, pants: 0x5a6a78, legs: 3, pants2: 0x4e5e6c, shoe: 0x3e6a50, shoeStyle: 'boot', shoe2: 0x3e6a50, bootTop: 0.38, boot2: 0x5a8a68, sole: 0x2e3a30 }),
  merchant: () => make('stout', SK.warm, 'dark', 'dark', { hairStyle: 'swept', headband: WHITE, bandTails: 1, beardStyle: 'walrus', prop: 'bucket', stance: 'neutral', fringe: 0.1, scale: 1.03, face: { lid: 0.3, smile: 0.008, asym: 0.004, age: 0.4 } },
    { shirt: 0xf0e8d8, coat: 0x2e4a8a, coat2: 0xf08a40, coatK: K.garb, coatPat: 18, coatHem: 0.62, lapels: false, coatCollar: 0xf08a40, sleeve: 0.88, sleeveLoose: 0.018, flare: 0.015, cuffC: 0xf08a40, sash: 0xe8b040, pants: 0x4a4a58, baggy: 0.01, taper: 1, legEnd: 0.18, shoe: 0x6a4a30, shoeStyle: 'sandal', sole: 0xc8a070 }),
  coral: () => make('girl', SK.tan, [0x3a2a40, 0x6a4a80], 'teal', { hairStyle: 'topbun', tie: 0xff7a6a, goggles: 0xff7a6a, goggleStrap: 0xffffff, goggleFit: 0.95, acc: 0xffe0a0, stance: 'hip', face: { smile: 0.007 } },
    { shirt: 0xf0606a, shirt2: SK.tan, pat: 6, shirtHem: 0.8, loose: 0, sleeve: 1.2, skirt: 0x40b8c8, skirtHem: 0.68, skirtFlare: 0.04, pleats: 0.5, skirt2: WHITE, skirtPat: 7, sash: WHITE, shoe: 0xff7a6a, shoeStyle: 'sandal', sole: WHITE, wrist: 0xffe0a0 }),
  elle: () => make('girl', SK.light, 'blond', 'green', { hairStyle: 'twintails', tailLen: 0.16, tie: 0xe85a40, hatStyle: 'bucket', hat: 0x6a9a58, hat2: 0xf0d060, pack: 0xe8803a, pack2: 0xb85a30, flap: 0xd06a34, strap: 0x6a4a30, bedroll: 0x5a90c0, scale: 0.93, stance: 'eager', face: { freckles: 0.7, smile: 0.007 } },
    { shirt: 0xf4ecd8, shirtCollar: 0xf4ecd8, scarf: 0xe85a40, ...denim(0x5a7ab0), legEnd: 0.58, short: 1, roll: 0x9ab4dc, belt: 0x7a4a2a, socks: 0xf4ecd8, socks2: 0x6a9a58, sockTop: 0.32, shoe: 0x9a6a40, shoeStyle: 'boot', shoe2: 0xd0a070, sole: 0x4a3a30 }),
  recruiter: () => make('man', SK.light, [0x4a3a6a, 0x8a70b0], 'violet', { hairStyle: 'swept', hatStyle: 'fedora', hat: 0x3a3a48, hat2: 0xd82838, shades: 0x1e1e28, lens: 0x6a4a7a, prop: 'nugget', stance: 'hip', acc: 0xf0c040, scale: 1.11, face: { smile: 0.006, asym: 0.005, brow: 0.2, blush: 0.05 } },
    { shirt: 0x2e2e3a, shirt2: 0xe82838, pat: 11, coat: 0x4a4a5a, coat2: 0xd82838, coatK: K.garb, coatPat: 20, coatHem: 0.6, coatOpen: 0.62, lapelC: 0x2e2e3a, coatCollar: 0x2e2e3a, glove: 0xe4e4ea, pants: 0x2e2e3a, legs: 7, belt: 0x8a8a98, shoe: 0x2a2a34, shoe2: 0xd82838 }),
  guide: () => make('man', SK.light, 'brown', 'green', { hairStyle: 'parted', specs: 1, scale: 1.07, stance: 'behind', face: { smile: 0.006 } },
    { shirt: WHITE, shirtCollar: WHITE, vest: 0x3a8a50, vestTrim: 0xf0c040, vpat: 15, collar: false, bowtie: 0xd84040, badge: 4, badgeC: 0xe03030, badgeC2: WHITE, sleeve: 0.76, pants: 0x6a6a78, legs: 7, shoe: 0x5a4034 }),
  mason: () => make('stout', SK.bronze, 'black', 'dark', { hairStyle: 'crop', hatStyle: 'hardhat', hat: 0xf08a30, beardStyle: 'goatee', prop: 'hammer', stance: 'neutral', muscle: 1 },
    { shirt: 0xd8d0c0, shirt2: 0x6a7a90, pat: 13, sleeve: 1.02, glove: 0xa87848, gloveTop: 0.78, pants: 0x6a7a90, pants2: 0x5a6a80, legs: 3, shoe: 0x6a5040 }),
  scout: () => make('girl', SK.warm, 'dark', 'amber', { hairStyle: 'ponytail', tie: 0xf0a030, hatStyle: 'ranger', hat: 0xa88a58, hat2: 0x6a4a30, stance: 'eager' },
    { shirt: 0xc8b080, shirtPat: 5, shirt2: 0x7a6a48, shirtCollar: 0xc8b080, scarf: 0x4a9a58, satchel: 0xa86a3a, skirt: 0x5a7a48, skirtHem: 0.58, socks: 0xe8dcc0, socks2: 0x5a7a48, sockTop: 0.34, shoe: 0x8a5a38, shoeStyle: 'boot', shoe2: 0xc89a68, sole: 0x4a3a30 }),
};
const ALIAS = { scientist: 'vale', dana: 'officer', joy: 'nurse', youngster: 'kid', bugcatcher: 'bug', grunt: 'rocket', junior: 'camper2', picnicker: 'elle', fisherman: 'angler' };

// 'kid' is the first design of a class, 'kid2', 'kid3'... its variants (wrapping around).
export function castLook(name) {
  const n = Object.hasOwn(ALIAS, name) ? ALIAS[name] : name;
  let L = null;
  const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : null);
  if (own(HEROES, n)) L = HEROES[n]();
  else if (own(FOLK, n)) L = FOLK[n]();
  else {
    const m = /^([a-z]+?)(\d*)$/.exec(n), list = m && own(CLASSES, m[1]);
    if (list) L = list[(Math.max(1, +m[2] || 1) - 1) % list.length]();
  }
  if (!L) return null;
  L.name = name;
  if (L.seed == null) { let s = 7; for (const ch of n) s = (s * 31 + ch.charCodeAt(0)) % 9973; L.seed = s; }
  return L;
}
export const castNames = () => [...Object.keys(HEROES), ...Object.entries(CLASSES).flatMap(([k, v]) => v.map((_, i) => (i ? k + (i + 1) : k))), ...Object.keys(FOLK)];
