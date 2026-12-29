import * as THREE from 'three';
import { K, hsl } from './geo.js';
import { castLook } from './cast.js';

// Lift very dark or dull source colours so they sit well in the stylized palette.
function grade(c, minL = 0.16, sat = 0.05) {
  const k = new THREE.Color(c), o = {}; k.getHSL(o, THREE.SRGBColorSpace);
  k.setHSL(o.h, Math.min(1, o.s + (o.s > 0.08 ? sat : 0)), Math.min(0.95, Math.max(minL, o.l + 0.03)), THREE.SRGBColorSpace);
  return k.getHex();
}
const skinify = (c) => { const k = new THREE.Color(c), o = {}; k.getHSL(o, THREE.SRGBColorSpace); if (o.l > 0.7) k.setHSL(o.h, o.s, Math.min(0.84, o.l + 0.04), THREE.SRGBColorSpace); return k.getHex(); };

// Resolve a LOOKS entry into a full character description.
export function resolveLook(name, d) {
  const cast = name && castLook(name);
  if (cast) return cast;
  d ||= {};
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
};
