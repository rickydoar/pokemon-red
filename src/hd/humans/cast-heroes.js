import { HK, P, paintHero } from './hero-paint.js';
import { HAIRSTYLES } from './hero-hair.js';
import { buildHero } from './hero-outfits.js';
import { PROPS } from './hero-poses.js';

// Gym leaders, Elite Four and story characters beyond the first chapter.
const top = (name, c, c2 = c) => ({ shirt: c, shirt2: c2, shirtK: HK, shirtPat: P[name] });
const arms = (name, c, c2 = c) => ({ sleeveC: c, sleeve2: c2, sleeveK: HK, sleeveE: P[name] });
const legs = (name, c, c2 = c) => ({ pants: c, pants2: c2, pantsK: HK, pantsE: P[name] });
const WHITE = 0xf6f3ec, GOLD = 0xe8b840;

export function heroCast({ make, SK }) {
  let seed = 100;
  const hero = (id, base, skin, hair, eyes, L, o, post) => {
    const s = (seed += 10);
    return () => {
      const R = make(base, skin, hair, eyes, { hero: 1, seed: s, hairStyle: id, heroId: id, heroHair: HAIRSTYLES[id], heroKit: buildHero, heroPaint: paintHero, heroProp: PROPS[L.prop], ...L }, o);
      post?.(R.outfit);
      return R;
    };
  };
  // Long robes keep the standing defeat pose and hide the legs in dark stockings.
  const robed = (c) => (O) => Object.assign(O, { socks: c, sockTop: 0.76 });

  return {
    surge: hero('surge', 'strong', 0xe8b088, [0xe8c040, 0xfff0a0], 'blue', { scale: 1.2, headScale: 0.88, jaw: 1.25, muscle: 2, armOut: 0.04, stance: 'heroDrill', fringe: 0, acc: 0xf8d030,
      paint: { pal: [0xf8d030, 0x8a7a50, 0x4e5430] },
      face: { bt: 0.006, by: 0.036, brow: 0.25, browC: 0xa8802a, smile: 0.008, asym: 0.004, mw: 0.024, blush: 0.05, stubble: 0.15 } },
    { ...top('tank', 0x5a6a3a, 0x3e4a2a), shirtHem: 0.87, loose: 0, sleeve: 1.2, crew: 0, glove: 0x34342e, fingerless: 1,
      ...legs('camo', 0x6e7444, 0x46502e), baggy: 0.012, taper: 1, legEnd: 0.24, shoe: 0x3a342c, shoe2: 0x4e4638, shoeStyle: 'boot', sole: 0x24201c, sole2: 0x1a1816, shoeK: 1.1 }),

    erika: hero('erika', 'woman', SK.fair, [0x2c3040, 0x56607e], 'brown', { scale: 1.03, stance: 'heroGrace', tie: 0xd8343c, acc: 0xf0d070,
      paint: { pal: [0xf0d070, 0xe8607a, 0xfff4d8], lip: 0xd85a68, lipK: 0.5 },
      face: { c1: 0x2a2030, c2: 0x8a7a90, lid: 0.28, tilt: -0.02, smile: 0.005, blush: 0.55, eh: 0.022, brow: -0.06, browC: 0x2c3040, by: 0.036 } },
    { ...top('kimono', 0xf4c848, 0xc8323c), sleeve: 1.04, crew: 0, skirt: 0xc8323c, skirtHem: 0.7, skirtFlare: 0, pleats: 0,
      shoe: WHITE, shoe2: 0xc8323c, shoeStyle: 'mary', sole: 0xc8a070, sole2: 0x8a6a48 }, robed(0x8a2028)),

    koga: hero('koga', 'strong', SK.light, [0x2e2c40, 0x5a5680], 'grey', { scale: 1.12, stance: 'heroNinja', tie: 0x7a4aa8, acc: 0xc060f0, fringe: 0.3, jaw: 1.05,
      paint: { pal: [0xb8324a, 0x7a4aa8, 0x2a2634] },
      face: { tilt: 0.22, lid: 0.3, eh: 0.017, ew: 0.027, iris: 0.85, brow: 0.3, bt: 0.005, by: 0.03, smile: -0.002, blush: 0.03, c1: 0x1e1a2a, c2: 0x7a70a0 } },
    { ...top('gi', 0x3a3650, 0x7a4aa8), shirtHem: 0.88, loose: 0.004, crew: 0, ...arms('mesh', 0x2a2634, 0x2a2634), sleeve: 0.88, sleeveLoose: 0.002, flare: 0, glove: 0x2e2a3a,
      ...legs('ninjaLeg', 0x3a3650, 0x7a4aa8), baggy: 0.022, taper: 1, legEnd: 0.36, shoe: 0x2e2a3a, shoeStyle: 'flat', sole: 0x4a4458, sole2: 0x2e2a3a }),

    sabrina: hero('sabrina', 'woman', 0xf8dccb, [0x22343a, 0x3e6670], 'red', { scale: 1.08, headScale: 0.93, stance: 'heroPsychic', acc: GOLD,
      paint: { pal: [GOLD, 0xe040a0], lip: 0xb83048, shadow: 0x9060a0, shadowK: 0.5 },
      face: { c1: 0x5a0a20, c2: 0xf05070, tilt: 0.16, lid: 0.25, eh: 0.021, ew: 0.027, lash: 1.6, brow: 0.12, smile: 0, mw: 0.014, blush: 0.2, browC: 0x1e2c32 } },
    { ...top('psychic', 0xc02838, 0x2e2634), shirtHem: 0.86, loose: 0, crew: 0, ...arms('psychicSleeve', 0xc02838, 0x2e2634), sleeve: 0.74, sleeveLoose: 0.004, flare: 0, glove: 0x2e2634,
      ...legs('psychicLeg', 0x2e2634, GOLD), fit: 0, folds: 0, legEnd: 0.45, shoe: 0xc02838, shoe2: GOLD, shoeStyle: 'boot', sole: 0x2e2634, sole2: 0x1e1824, shoeK: 0.92 }),

    blaine: hero('blaine', 'man', SK.light, [0xe4e2e8, 0xffffff], 'dark', { scale: 1.08, headScale: 0.95, jaw: 1.15, nose: 1.6, stance: 'hip', fringe: 0, acc: 0xf8b030,
      paint: { pal: [0x8a2a24, 0xe86a30], lines: 0.7 },
      face: { bt: 0.004, browC: 0xd8d8e0, smile: 0.009, mw: 0.022, open: 0.45, my: -0.113, age: 1, blush: 0.3, brow: 0.1 } },
    { ...top('vest', 0xb8402c, WHITE), shirtCollar: WHITE, crew: 0, shirtHem: 0.86, sleeveC: 0xf6f5f0, sleeve: 0.745, sleeveLoose: 0.012, cuffC: 0xe4e4e8,
      ...legs('slacks', 0x5a5464), belt: 0x3a2a24, shoe: 0x4a3028, shoe2: 0x3a2620 }),

    giovanni: hero('giovanni', 'man', 0xeec0a0, [0x2e2628, 0x5a4a4a], 'dark', { scale: 1.15, headScale: 0.9, jaw: 1.2, armOut: 0.02, stance: 'heroBoss', fringe: 0, acc: GOLD,
      paint: { pal: [GOLD] },
      face: { tilt: 0.18, lid: 0.38, eh: 0.017, ew: 0.026, iris: 0.85, brow: 0.28, bt: 0.0058, by: 0.03, smile: 0.002, asym: 0.005, mw: 0.02, blush: 0.02, age: 0.6 } },
    { shirt: 0x3a3036, shirt2: 0x2a242a, shirtPat: 5, shirtCollar: 0x3a3036, crew: 0, shirtHem: 0.86, ...arms('suitSleeve', 0xd86a2a, 0x3a3036), sleeve: 0.745, sleeveLoose: 0.012,
      ...legs('slacks', 0xc8602a), belt: 0x2a2428, buckle: GOLD, shoe: 0x3a2a28, shoe2: 0x2a2020, sole: 0x1e1a1a }),

    lorelei: hero('lorelei', 'woman', SK.fair, [0xc8382c, 0xf07a50], 'red', { scale: 1.08, headScale: 0.93, stance: 'hip', tie: 0x2e3a6a, acc: 0x8ad0f0, earrings: 0x8ad0f0,
      paint: { pal: [0x8ad0f0, 0x4a6ab8], lip: 0xc83040 },
      face: { c1: 0x5a1a20, c2: 0xd86a50, tilt: 0.12, lid: 0.2, lash: 1.5, brow: 0.1, smile: 0.005, asym: 0.002, browC: 0x9a2a24, blush: 0.35 } },
    { ...top('frost', 0x2e3450, WHITE), sleeve: 1.2, crew: 0, skirt: 0x2e3450, skirtHem: 0.7, skirtFlare: 0, pleats: 0,
      shoe: 0x2a2c40, shoe2: SK.fair, shoeStyle: 'mary', sole: 0xc82838, sole2: 0x8a1a28 }),

    bruno: hero('bruno', 'strong', 0xd09a70, [0x34303e, 0x6a6488], 'dark', { scale: 1.22, headScale: 0.86, jaw: 1.25, muscle: 2.5, armOut: 0.055, stance: 'heroBrawl', tie: 0xc83a2a, fringe: 0.2, acc: 0xc83a2a,
      face: { tilt: 0.2, lid: 0.25, eh: 0.017, ew: 0.026, iris: 0.85, brow: 0.32, bt: 0.0068, by: 0.03, smile: -0.003, mw: 0.021, blush: 0.02 } },
    { ...top('brawn', 0xd09a70), shirtHem: 0.87, loose: 0, crew: 0, sleeve: 1.2,
      ...legs('giPants', 0xeeeae0, 0x2c2a34), baggy: 0.03, taper: 1, legEnd: 0.22, shoe: 0x2c2a34, shoeStyle: 'sandal', sole: 0x5a4a40, sole2: 0x3a302a, shoeK: 1.1 }),

    agatha: hero('agatha', 'woman', 0xf0c8a8, [0xd8c8a0, 0xf4ecd4], 'violet', { scale: 0.96, headScale: 1.0, jaw: 1.1, nose: 1.5, armOut: 0.02, stance: 'heroCrone', prop: 'heroCane', fringe: 0.1, acc: 0xc8a0e8, earrings: GOLD,
      paint: { pal: [GOLD], shadow: 0x8060a0, shadowK: 0.6, lines: 0.8, lip: 0x8a4a6a, lipK: 0.5 },
      face: { style: 2, eh: 0.016, ew: 0.025, tilt: 0.16, lid: 0.35, lash: 1.1, iris: 0.85, brow: 0.25, bt: 0.004, by: 0.032, browC: 0x9a8a70, smile: 0.004, asym: 0.005, mw: 0.02, age: 1, blush: 0.25 } },
    { ...top('dress', 0x6e4a9a, 0xe8e0f0), crew: 0, ...arms('band', 0x6e4a9a, 0xe8e0f0), sleeve: 0.76, sleeveLoose: 0.012, flare: 0.012, skirt: 0x6e4a9a, skirtHem: 0.7, skirtFlare: 0, pleats: 0,
      shoe: 0x3a2a48, shoe2: 0x3a2a48, shoeStyle: 'loafer', sole: 0x2a2030 }, robed(0x3e2a5a)),

    lance: hero('lance', 'strong', SK.light, [0xc83a2a, 0xf88a48], 'amber', { scale: 1.16, headScale: 0.9, jaw: 1.05, stance: 'heroChamp', fringe: 0.3, acc: GOLD,
      paint: { pal: [GOLD, 0x1e2440] },
      face: { c1: 0x3a1a14, c2: 0xc87840, tilt: 0.2, lid: 0.25, eh: 0.019, ew: 0.027, lash: 1.2, brow: 0.22, bt: 0.0048, by: 0.032, browC: 0x8a2a20, smile: 0.004, asym: 0.004, blush: 0.05 } },
    { ...top('dragon', 0x2e3a6e, 0xf07a28), shirtHem: 0.87, loose: 0, crew: 0, ...arms('dragonSleeve', 0x2e3a6e, 0xf07a28), sleeve: 0.74, sleeveLoose: 0.006, flare: 0, glove: 0x2c2c3c,
      ...legs('dragonLeg', 0x2e3a6e, 0xf07a28), fit: 0.4, folds: 0.4, legEnd: 0.32, shoe: 0x2c2c3c, shoe2: 0xf07a28, shoeStyle: 'boot', sole: 0x1e1e28, sole2: 0x14141c }),

    fuji: hero('fuji', 'man', SK.warm, [0xe0e0e6, 0xffffff], 'brown', { scale: 1.02, headScale: 0.97, jaw: 1.1, nose: 1.4, armOut: 0.02, stance: 'heroElder', fringe: 0, acc: 0xe8d8a8,
      paint: { pal: [0xe8d8a8, 0xf4f0e4], lines: 0.8 },
      face: { style: 3, ew: 0.026, eh: 0.03, tilt: -0.1, lash: 1.2, bt: 0.003, browC: 0xd8d8e0, brow: -0.1, smile: 0.007, mw: 0.02, age: 1, blush: 0.4 } },
    { ...top('robe', 0x7a9a84, 0xf4f0e4), sleeve: 1.04, sleeveC: 0x6a5a8a, crew: 0, skirt: 0x7a9a84, skirtHem: 0.7, skirtFlare: 0, pleats: 0,
      shoe: WHITE, shoe2: 0x6a5a8a, shoeStyle: 'mary', sole: 0xc8a070, sole2: 0x8a6a48 }, robed(0x5a7a66)),

    captain: hero('captain', 'stout', SK.light, [0xdcdce4, 0xffffff], 'blue', { scale: 1.12, hat: 0xf8f8f4, hat2: 0x26325e, beardStyle: 'full', stance: 'behind', fringe: 0.6, acc: GOLD, nose: 1.5,
      paint: { pal: [GOLD] },
      face: { bt: 0.004, browC: 0xc8c8d0, smile: 0.006, lid: 0.2, age: 0.8, blush: 0.4, brow: 0.05 } },
    { ...top('naval', 0x2e3c70, WHITE), shirtCollar: WHITE, shirtHem: 0.86, loose: 0.004, crew: 0, ...arms('cuffs', 0x2e3c70, GOLD), sleeve: 0.745, sleeveLoose: 0.012, glove: WHITE,
      ...legs('trim', 0xf0f0ec, 0x2e3c70), shoe: 0x24242e, shoe2: 0x24242e, shoeStyle: 'loafer', sole: 0x1a1a20 }),

    president: hero('president', 'stout', SK.light, [0x9a9aa6, 0xcacad4], 'brown', { scale: 1.06, headScale: 0.97, stance: 'heroBelly', fringe: 0, acc: GOLD, nose: 1.5,
      paint: { pal: [GOLD], lines: 0.6 },
      face: { bt: 0.006, browC: 0x7a7a86, brow: -0.08, smile: 0.007, lid: 0.2, age: 1, blush: 0.4, eh: 0.017 } },
    { ...top('waistcoat', 0xb89a68, WHITE), shirtCollar: WHITE, shirtHem: 0.84, crew: 0, ...arms('suitSleeve', 0x4e5a70, WHITE), sleeve: 0.745, sleeveLoose: 0.012,
      ...legs('slacks', 0x46506a), shoe: 0x3a2820, shoe2: 0x2a1e18, shoeStyle: 'loafer', sole: 0x241a16 }),

    safariman: hero('safariman', 'stout', 0xdca07a, [0x7a5a40, 0xa8845e], 'green', { scale: 1.08, hat: 0xe0cc98, hat2: 0x7a4a2a, stance: 'proud', fringe: 0.6, acc: GOLD, nose: 1.6,
      paint: { pal: [GOLD, 0xa89860], tooth: 1 },
      face: { bt: 0.004, browC: 0x6a4a34, smile: 0.009, open: 0.7, mw: 0.026, my: -0.118, lid: 0.15, age: 0.7, blush: 0.4, brow: -0.05 } },
    { ...top('safari', 0xc8b07a, 0x8a7a50), shirtCollar: 0xc8b07a, shirtHem: 0.87, crew: 0, sleeve: 1.0, sleeveLoose: 0.012, cuffC: 0xb09a68, cuffH: 0.03,
      ...legs('safariShorts', 0x8a7a50, 0x6e6040), legEnd: 0.52, short: 1, socks: 0x6a7a48, socks2: 0xc8b07a, sockTop: 0.36, shoe: 0x7a4a2a, shoe2: 0xa87a50, shoeStyle: 'boot', shoeK: 1.1 }),
  };
}
