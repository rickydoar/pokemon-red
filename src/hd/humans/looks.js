import * as THREE from 'three';
import { K, hsl } from './geo.js';

// Lift very dark or dull source colours so they sit well in the stylized palette.
function grade(c, minL = 0.16, sat = 0.05) {
  const k = new THREE.Color(c), o = {}; k.getHSL(o, THREE.SRGBColorSpace);
  k.setHSL(o.h, Math.min(1, o.s + (o.s > 0.08 ? sat : 0)), Math.min(0.95, Math.max(minL, o.l + 0.03)), THREE.SRGBColorSpace);
  return k.getHex();
}
const skinify = (c) => { const k = new THREE.Color(c), o = {}; k.getHSL(o, THREE.SRGBColorSpace); if (o.l > 0.7) k.setHSL(o.h, o.s, Math.min(0.84, o.l + 0.04), THREE.SRGBColorSpace); return k.getHex(); };

// Resolve a LOOKS entry into a full character description.
export function resolveLook(name, d) {
  const skin = skinify(d.skin ?? 0xf0c09a), top = grade(d.top ?? 0x888888), top2 = d.top2 != null ? grade(d.top2) : null;
  const legs = grade(d.shorts || d.legs || 0x444444), hair = grade(d.hair ?? 0x2a1a10, 0.14);
  let seed = 7; for (const ch of name || 'x') seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
  const L = { name, skin, hair, hair2: hsl(hair, 0.01, 0.05, 0.07), build: 'boy', scale: 1, headScale: 1, seed, face: {}, outfit: {}, stance: 'neutral' };
  const O = L.outfit;
  Object.assign(O, { shirt: top, pants: legs, shoe: grade(d.shoe ?? 0x333333), sleeve: 1.0, crew: hsl(top, 0, 0, -0.06) });
  L.hairStyle = d.spiky ? 'spiky' : d.long ? 'long' : d.pony ? 'pony' : 'short';
  if (d.long || d.skirt || d.pony) { L.build = 'girl'; L.face = { style: 1, lash: 1.4, eh: 0.025, blush: 0.55, bt: 0.0022, tilt: 0.02, smile: 0.005 }; L.stance = 'soft'; O.shoeStyle = 'flat'; O.sole = 0x6a4a40; O.sleeve = 1.04; }
  if (d.squat) { L.build = 'stout'; L.jaw = 1.18; L.armOut = 0.035; L.face = { eh: 0.017, bt: 0.0045, blush: 0.2, smile: 0.002 }; O.shoeStyle = 'boot'; O.sole = 0x4a3a30; O.shoe2 = 0x8a6a50; }
  if (d.short) { L.scale = 0.86; L.headScale = 1.08; Object.assign(O, { legEnd: 0.53, short: 1, socks: 0xf2f2f2, sockTop: 0.21 }); }
  if (d.shorts) Object.assign(O, { legEnd: 0.6, short: 1 });
  if (d.skirt && !d.shorts) {
    O.skirt = grade(d.skirt); O.pants = O.skirt; O.shirtHem = 0.9; O.loose = 0;
    if (d.legs === d.skin) O.bareLegs = 1; else Object.assign(O, { pants: legs, fit: 0, folds: 0 });
  }
  if (d.coat) { Object.assign(O, { coat: top, shirt: top2 ?? 0x884444, sleeve: 0.745, sleeveC: top, crew: 0, shirtHem: 0.86 }); }
  else if (top2 != null && !d.R) Object.assign(O, { vest: top, shirt: top2, sleeveC: top2, vestTrim: hsl(top, 0, 0, -0.1), vestPat: 2, crew: 0 });
  if (d.R) Object.assign(O, { shirtPat: 7, shirt2: top2 ?? 0xd01020, sleeve: 0.78, glove: 0xe8e8e8, crew: 0x3a3a48, shoeStyle: 'boot', shoe2: 0x55555e, sole: 0x333338, belt: 0x55555e, shirtHem: 0.86 });
  if (d.hat && !d.nurse) { L.hatStyle = 'redcap'; L.hat = grade(d.hat); L.hat2 = 0xf6f4ee; L.acc = 0x2f9a58; }
  if (d.nurse) L.hatStyle = 'nurse';
  if (d.cap) { L.hatStyle = 'cap'; L.hat = grade(d.cap); }
  if (d.straw) { L.hatStyle = 'straw'; L.hat = 0xeacb7a; L.hat2 = 0x3f78c0; }
  if (d.pack) { L.pack = grade(d.pack); L.pack2 = hsl(L.pack, -0.02, 0, -0.1); L.flapTrim = 0xe8dcc0; }
  if (d.beard) { L.beard = 1; L.face.blush = 0.25; }
  if (d.glasses) L.glasses = 1;
  PRESET[name]?.(L, O, d);
  return L;
}
const adult = (L, O) => { L.build = 'man'; L.scale = 1.08; L.headScale = 0.92; L.jaw = 1.1; L.armOut = 0.012; Object.assign(L.face, { style: 2, eh: 0.018, ew: 0.025, iris: 0.9, blush: 0.15, bt: 0.004, lash: 0.85, mw: 0.018 }); Object.assign(O, { shoeStyle: 'boot', sole: 0x3a3030, shoe2: hsl(O.shoe, 0, 0, 0.08) }); };

const PRESET = {
  red(L, O) {
    Object.assign(L, { skin: 0xf7cdb0, hair: 0x34303f, hair2: 0x4a4a6a, hairStyle: 'red', hero: 1, seed: 7, stance: 'hero',
      hat: 0xdc2c32, hat2: 0xf8f4ec, brimUnder: 0x7e2034, acc: 0x2e9e5c, strapCap: 0xb02030,
      pack: 0xf8c83c, pack2: 0xc9782a, flap: 0xe58a2a, pocket: 0xf8c83c, flapTrim: 0x7a4428, badge: 1, strap: 0x8a5230, strap2: 0xc08a50, charm: 1,
      face: { c1: 0x3a1a14, c2: 0xc07a40, browC: 0x2e2630, tilt: 0.1, smile: 0.0035, mw: 0.015, brow: 0.1, lid: 0.12, bt: 0.0034 } });
    Object.assign(O, { vest: 0xd82c34, vestTrim: 0xf7f3ec, vestPat: 1, collarC2: 0xf7f3ec, shirt: 0x30303e, sleeveC: 0xf7f3ec, sleeve: 1.0, pants: 0x3d62a6, pants2: 0x7a9cd4, pantsK: K.denim, legEnd: 0.14, roll: 0x7f9fd0, shoe: 0xd82c34, shoe2: 0xf7f3ec, shoeStyle: 'high', wrist: 0x30303e, shirtHem: 0.80, crew: 0 });
  },
  blue(L, O) {
    Object.assign(L, { skin: 0xf5c8a8, hair: 0xb8692e, hair2: 0xe09a48, hairStyle: 'blue', hero: 1, seed: 21, stance: 'cool', scale: 1.03, jaw: 0.97,
      face: { c1: 0x2e2418, c2: 0xb08a48, browC: 0x7a4020, tilt: 0.16, lid: 0.3, eh: 0.021, smile: 0.004, asym: 0.004, mw: 0.017, brow: 0.18, blush: 0.15, bt: 0.0032 } });
    Object.assign(O, { shirt: 0x6c4aa8, shirt2: 0x46307a, shirtPat: 11, sleeve: 0.76, sleeveLoose: 0.011, flare: 0.002, cuffC: 0x46307a, crew: 0x46307a, shirtHem: 0.79, loose: 0.012,
      pants: 0x4c4658, pants2: 0x6a6480, fit: 1, cuffAdd: 0.0, shoe: 0x6a4a3a, shoe2: 0x9a7458, shoeStyle: 'boot', sole: 0x2e2630, sole2: 0x1e1a22, pendant: 0xd8dce8, pouch: 0x5a8a50 });
  },
  oak(L, O) {
    adult(L, O); L.hairStyle = 'neat'; L.hair = 0xb8a890; L.hair2 = 0xd8ccb8; L.stance = 'neutral';
    Object.assign(L.face, { bt: 0.0055, browC: 0x8a7a68, smile: 0.005, c1: 0x2a2018, c2: 0x7a6048 });
    Object.assign(O, { coat: 0xf4f4f0, coat2: 0xb8bcc8, shirt: 0xa83a3a, shirtPat: 5, shirt2: 0xf0e0d0, sleeveC: 0xf4f4f0, pants: 0xa8946e, belt: 0x5a3a28 });
  },
  mom(L, O) {
    L.hairStyle = 'bun'; L.scale = 1.03; L.headScale = 0.95; L.clasp = 1; L.face.eh = 0.021;
    Object.assign(O, { shirtPat: 6, shirt2: 0xfaf4ea, apronSkirt: 0xfaf4ea, skirtHem: 0.5, pleats: 0.4, sleeve: 0.95, puff: 0.008 });
  },
  nurse(L, O) {
    L.hairStyle = 'loops'; L.clasp = 1; Object.assign(L.face, { c1: 0x1e3a6a, c2: 0x6aa8e8, browC: 0xc06080 });
    Object.assign(O, { vest: 0, shirt: 0xf27a9a, sleeveC: 0xf27a9a, shirtPat: 6, shirt2: 0xffffff, apronSkirt: 0xffffff, puff: 0.014, crew: 0xffffff, pleats: 0.3, sole: 0xe8c0c8 });
  },
  clerk(L, O) {
    adult(L, O); L.hairStyle = 'neat';
    Object.assign(O, { vest: 0, shirt: 0xf2f2f0, sleeveC: 0xf2f2f0, shirtPat: 6, shirt2: grade(0x3a6ab0), crew: 0x3a6ab0, belt: 0x2a2a30, shirtHem: 0.86 });
  },
  bug(L, O) { Object.assign(O, { shirtPat: 5, shirt2: 0x8a8a80, crew: 0x5a8a5a, roll: 0x5a7a5a }); L.face.open = 0.0; },
  kid(L, O) {
    L.capLogo = 2; L.acc = 0xf6f2ea; L.face.open = 0.5; L.face.smile = 0.006;
    Object.assign(O, { shirtPat: 4, shirt2: 0x3a6ad0, socks2: 0xd84a3a, shoe: 0x3a6ad0 });
  },
  lass(L, O) {
    L.hairStyle = 'bob'; L.ribbon = 0xf4f4f4; Object.assign(L.face, { c1: 0x3a2014, c2: 0xc08048 });
    Object.assign(O, { shirtPat: 9, shirt2: 0x34509a, bow: 0xd83a40, crew: 0x34509a, cuffC: 0x34509a, cuffH: 0.02, skirt2: 0xf4f4f4, socks: 0xf6f6f6, sockTop: 0.36 });
  },
  brock(L, O) {
    L.hairStyle = 'brock'; L.scale = 1.08; L.headScale = 0.95; L.stance = 'cross'; L.face.style = 3; L.face.bt = 0.005;
    Object.assign(O, { vest: 0xe88a34, vestOpen: 0.22, vestPuff: 0.02, vestTrim: 0x6a8a3a, collarC2: 0x6a8a3a, shirt: 0x5e7a3a, sleeveC: 0x5e7a3a, sleeve: 1.02, pants: 0x7a5e48, belt: 0x3a2a20, shirtHem: 0.86 });
  },
  hiker(L, O) {
    L.scale = 1.06; L.headScale = 0.95; L.bedroll = 0xb85a3a; L.pack = 0x7a8a48; L.pack2 = 0x5a6a38;
    Object.assign(O, { shirt: 0xb07a48, shirtPat: 5, shirt2: 0xf0e0c0, legEnd: 0.5, short: 1, socks: 0xd8d0c0, sockTop: 0.26, belt: 0x4a3020, shirtHem: 0.86 });
  },
  rocket(L, O) { L.scale = 1.04; L.headScale = 0.96; L.capLogo = 2; L.acc = 0xd82030; Object.assign(L.face, { tilt: 0.18, brow: 0.25, lid: 0.25, smile: -0.002, blush: 0.1 }); O.shirt = 0x34343f; O.pants = 0x34343f; L.hat = 0x2e2e3a; },
  nerd(L, O) { L.hairStyle = 'neat'; Object.assign(O, { vest: 0, shirt: 0xf4f4f4, sleeveC: 0xf4f4f4, shirtPat: 5, shirt2: 0x999999, tie: 0xb02a2a, crew: 0xe0e0e0, belt: 0x333333, shirtHem: 0.86 }); },
  misty(L, O) {
    Object.assign(L.face, { c1: 0x14504a, c2: 0x50c0a0, browC: 0xb85a20 });
    Object.assign(O, { shirtPat: 8, shirt2: L.skin, sleeve: 1.2, crew: 0, suspenders: 0xd83a3a, shoeStyle: 'sneaker', sole: 0xf0ece4, legEnd: 0.62, roll: 0x6a90d0, pantsK: K.denim });
  },
  swimmer(L, O) { L.build = 'man'; L.armOut = 0.012; L.face.blush = 0.15; Object.assign(O, { sleeve: 1.2, shirtPat: 4, shirt2: 0xf4f4f4, legEnd: 0.56 }); },
  oldman(L, O) {
    adult(L, O); L.hairStyle = 'old'; L.stance = 'old'; L.scale = 1.02; L.beard = 0.8;
    Object.assign(L.face, { browC: 0xeeeeee, bt: 0.006, lid: 0.35, blush: 0.35 });
    Object.assign(O, { vest: 0x8a7458, vestTrim: 0x6a5840, vestPat: 2, collar: false, shirt: 0xe8e0cc, sleeveC: 0xe8e0cc, sleeve: 0.75, crew: 0xe8e0cc });
  },
  bill(L, O) { Object.assign(O, { vest: 0, shirt: 0x46a878, shirtPat: 4, shirt2: 0xf4f4f4, crew: 0xf4f4f4, sleeveC: 0x46a878, sleeve: 0.8, cuffC: 0xf4f4f4 }); },
};
