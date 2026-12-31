import * as THREE from 'three';
import { lerp } from '../../../../core.js';
import { FX, rgb, mix, sag } from '../../../../hd/town/kit.js';
import { lamp, support, WOOD, WOOD_D } from '../../../../hd/cave/props.js';
import { ICE, GEM, icicle, lump, slab, drift } from './foam-forms.js';
import { count } from './foam-fx.js';

// Ways between the floors of the Seafoam Islands: steps hewn into the ice, and the survey team's floor markers.

/** Frame at a portal whose yaw faces into the floor. `out` runs away from the floor. */
export function frameAt(x, z, yaw) {
  const ox = -Math.sin(yaw), oz = -Math.cos(yaw);
  return { x, z, ox, oz, yaw, at: (out, side = 0) => [x + ox * out - oz * side, z + oz * out + ox * side] };
}

/** One hewn step: a bevelled block in the gate's frame. */
function step(M, g, o0, o1, hw, y0, y1, col, glow, wob = 0) {
  const c = rgb(col), b = 0.08;
  const P = (o, s, y, n, k, snow, fl = 0) => { const [x, z] = g.at(o, s); return M.v(x, y, z, n[0], n[1], n[2], c, k, snow, fl, glow, 0.3); };
  const back = [-g.ox, 0, -g.oz], up = [0, 1, 0], bev = [-g.ox * 0.7, 0.7, -g.oz * 0.7];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const s0 = lerp(-hw, hw, i / n), s1 = lerp(-hw, hw, (i + 1) / n);
    const e = (k) => o0 + Math.sin(k * 2.1 + wob) * 0.06;
    const a = e(i), d = e(i + 1);
    M.quad(P(a, s0, y0, back, 0.6, 0.1), P(d, s1, y0, back, 0.6, 0.1), P(d, s1, y1 - b, back, 0.95, 0.2), P(a, s0, y1 - b, back, 0.95, 0.2));
    M.quad(P(a, s0, y1 - b, bev, 1.15, 0.6), P(d, s1, y1 - b, bev, 1.15, 0.6), P(d + b, s1, y1, bev, 1.15, 0.6), P(a + b, s0, y1, bev, 1.15, 0.6));
    M.quad(P(a + b, s0, y1, up, 1.1, 0.75), P(d + b, s1, y1, up, 1.1, 0.75), P(o1, s1, y1, up, 0.85, 0.75), P(o1, s0, y1, up, 0.85, 0.75));
  }
}

function rope(C, g, pts, side) {
  const K = C.K, tops = [];
  for (const [o, y] of pts) {
    const [x, z] = g.at(o, side);
    K.mat(K.vary(WOOD_D, 0.1), 'wood'); K.cyl(x, y - 0.3, z, 0.09, 0.08, 1.35, 6);
    K.mat(0xd8b888, 'rope'); K.cyl(x, y + 0.85, z, 0.11, 0.11, 0.1, 6);
    tops.push([x, y + 0.92, z]);
  }
  K.mat(0xd8b888, 'rope');
  for (let i = 0; i < tops.length - 1; i++) K.tube(sag(tops[i], tops[i + 1], 0.18, 6), 0.035, 4);
}

function jambs(C, g, o, hw, h, col) {
  for (const s of [-1, 1]) {
    const [x, z] = g.at(o, s * (hw + 0.9));
    slab(C.ice, C.R, x, -0.5, z, 1.1, h, 1.2, { taper: 0.7, glow: 0.15, lean: [0, 0] });
    const [a, b] = g.at(o + 0.6, s * (hw + 0.1));
    C.gemsAt(a, 0.1, b, 1.1, col, [-g.ox * 0.4, 1, -g.oz * 0.4], { n: 5, power: 0.9, reach: 7, base: false });
    C.claim(x, z, 2.5);
  }
}

/** Steps climbing away from the portal into a lit passage. */
export function stairsUp(C, g, { from = 3.5, n = 12, hw = 3.2, col = 0x90c8ff, gem = GEM.ice } = {}) {
  const run = 0.75, rise = 0.36, end = from + n * run;
  for (let i = 0; i < n; i++) {
    const o = from + i * run, y = (i + 1) * rise;
    step(C.ice, g, o, i === n - 1 ? end + 6 : o + run + 0.1, hw + 0.6 + (i % 2) * 0.1, i ? y - rise - 0.1 : -0.4, y, mix(ICE.blue, ICE.pale, 0.35 + (i / n) * 0.4), 0.25 + (i / n) * 0.5, i);
  }
  const posts = [0, 4, 8, 12].filter((i) => i <= n).map((i) => [from + i * run + 0.3, Math.min(n, i + 1) * rise]);
  for (const s of [-1, 1]) {
    rope(C, g, posts, s * (hw - 0.5));
    for (let i = 0; i < 5; i++) { const o = from + 1 + i * 2, [x, z] = g.at(o, s * (hw + 1)); lump(C.ice, C.R, x, ((o - from) / run) * rise, z, 1.3, 1.6, 1.3, ICE.blue, { glow: 0.15 }); }
  }
  jambs(C, g, from - 0.3, hw, 6, gem);
  const [lx, lz] = g.at(end + 1.5), ty = n * rise;
  C.lightAt(lx, ty + 3, lz, col, 2.6, 16);
  C.halo(lx, ty + 2.5, lz, 5, col, 0.3);
  const [mx, mz] = g.at(from + 3);
  C.lightAt(mx, 4, mz, col, 0.9, 10);
  C.beamL.push({ a: [lx, ty + 5, lz], b: [g.x, 0.5, g.z], r0: 1.8, r1: 3, col, k: 0.07, fade: 0.8 });
  for (let i = 0; i < count(30); i++) { const [x, z] = g.at(C.r(from, end), C.r(-2, 2)); C.mote(x, C.r(1, 5), z, col, { rise: 1.2, drift: 0.6, k: 1.6 }); }
  for (let o = 0; o < end + 4; o += 3) C.claim(...g.at(o), hw + 1);
}

/** Steps dropping away from the portal. The floor beneath must already fall away. */
export function stairsDown(C, g, { from = 2.6, n = 11, hw = 3, col = 0x50a8ff, gem = GEM.azure } = {}) {
  const run = 0.62, rise = 0.38;
  // each tread is built facing back up the flight
  const flip = { ...g, ox: -g.ox, oz: -g.oz, at: (o, s) => g.at(-o, -s) };
  for (let i = 0; i < n; i++) {
    const o = from + i * run, y = -i * rise + 0.02;
    step(C.ice, flip, -(o + run), -o + 0.05, hw + 1.2, y - rise - 0.3, y, mix(ICE.pale, ICE.deep, 0.3 + (i / n) * 0.6), 0.3 + (i / n) * 0.6, i);
  }
  const posts = [0, 4, 8].map((i) => [from + i * run + 0.3, -i * rise]);
  for (const s of [-1, 1]) rope(C, g, posts, s * (hw - 0.4));
  // timber frames step down into the dark, so the descent reads from across the hall
  for (const [i, o] of [from - 0.2, from + 2.6, from + 5.2].entries()) {
    const y = -Math.max(0, (o - from) / run) * rise;
    support(C, ...g.at(o), g.yaw, hw * 2 - 0.6, 4.6, { y, lamp: i === 1 ? 0 : undefined });
  }
  const K = C.K;
  K.at(...(([x, z]) => [x, 0, z])(g.at(from - 0.5)), g.yaw, () => {
    K.mat(0x3a5a90, 'wood'); K.box(0, 4.75, 0, 1.5, 1.1, 0.12);
    K.mat(0x90d8ff, 'plain', FX.glow);
    for (const y of [4.95, 4.55]) for (const s of [-1, 1]) K.rbox(s * 0.2, y, 0.08, 0.55, 0.11, 0.04, 0, 0, s * 0.6, { b: 0 });
    K.mat(0xe8f0ff); K.box(0, 5.05, -0.3, hw * 2 + 0.6, 0.1, 0.5, { b: 0.04 });
  });
  for (const s of [-1, 1]) {
    const [x, z] = g.at(from + 1.4, s * (hw + 1.3));
    slab(C.ice, C.R, x, -1.5, z, 1.3, 8, 1.6, { taper: 0.7, glow: 0.15, lean: [0, 0] });
    const [a, b] = g.at(from + 3.5, s * (hw - 0.2));
    C.gemsAt(a, -1.8, b, 1.6, gem, [-g.ox * 0.3, 1, -g.oz * 0.3], { n: 5, power: 1, reach: 7, base: false });
  }
  const [ax, az] = g.at(from + 3);
  lump(C.ice, C.R, ax, 6.4, az, hw + 3, 1.5, 3, ICE.blue, { rot: g.yaw, glow: 0.1 });
  for (let i = 0, m = count(16); i < m; i++) {
    const s = C.r(-hw, hw), [x, z] = g.at(from + C.r(1, 2.5), s), l = C.r(0.4, 1.2);
    icicle(C.ice, x, 5.4, z, l, 0.07 + l * 0.07, { glow: 0.5 });
  }
  const [lx, lz] = g.at(from + n * run + 0.5);
  C.lightAt(lx, -1.5, lz, col, 3, 14);
  C.halo(lx, -0.5, lz, 5, col, 0.4);
  C.mist(lx, -2, lz, 4, col, 0.14);
  const [mx, mz] = g.at(from + 2.5);
  C.lightAt(mx, 2.5, mz, col, 1, 9);
  for (let i = 0; i < count(30); i++) { const [x, z] = g.at(C.r(from + 2, from + 7), C.r(-2, 2)); C.flake(x, -3, z, -C.r(3, 5), col, { s: 0.05, k: 2, speed: 1.2 }); }
  for (let o = 0; o < 12; o += 3) C.claim(...g.at(o), hw + 1);
}

// ---------- floor markers ----------
function markerTex(text, sub) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d');
  g.fillStyle = '#5a3a26'; g.fillRect(0, 0, 512, 320);
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#6e4a30' : '#7a5236'; g.fillRect(0, i * 80 + 3, 512, 74); }
  g.strokeStyle = 'rgba(40,22,12,.35)'; g.lineWidth = 3;
  for (let i = 0; i < 14; i++) { const y = (i * 53) % 320, x = (i * 137) % 400; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 90, y + 4); g.stroke(); }
  g.strokeStyle = '#f0a040'; g.lineWidth = 10; g.strokeRect(14, 14, 484, 292);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '900 170px "Avenir Next", "Trebuchet MS", sans-serif';
  g.lineWidth = 14; g.strokeStyle = '#2a1810'; g.strokeText(text, 256, 132, 440);
  g.fillStyle = '#fff4dc'; g.fillText(text, 256, 132, 440);
  g.font = '800 44px "Avenir Next", "Trebuchet MS", sans-serif'; g.fillStyle = '#ffc870'; g.fillText(sub, 256, 258, 430);
  // frost creeping over the top edge
  g.fillStyle = 'rgba(225,240,255,.9)'; g.beginPath(); g.moveTo(0, 0);
  for (let x = 0; x <= 512; x += 32) g.lineTo(x, 14 + ((x * 7) % 23)); g.lineTo(512, 0); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** A painted survey board naming the floor, readable from both sides. Returns the mesh of its faces. */
export function floorMarker(C, text, sub, spots) {
  const K = C.K, geos = [], W = 1.9, H = 1.19, Y = 2.0;
  for (const [x, z, ry] of spots) {
    K.at(x, 0, z, ry, () => {
      K.mat(WOOD_D, 'wood'); for (const s of [-1, 1]) K.box(s * (W / 2 + 0.08), 1.5, 0, 0.18, 3.6, 0.18, { ao: 0.3 });
      K.mat(WOOD, 'wood'); K.box(0, Y, 0, W + 0.1, H + 0.1, 0.1); K.box(0, Y + H / 2 + 0.16, 0, W + 0.7, 0.16, 0.3);
      K.mat(0xe8f0ff); K.box(0, Y + H / 2 + 0.28, 0, W + 0.6, 0.1, 0.28, { b: 0.04 });
      K.mat(0xf0a040, 'plain', FX.matte); for (const s of [-1, 1]) K.box(s * (W / 2 + 0.08), 0.9, 0, 0.2, 0.25, 0.2);
      lamp(C, W / 2 + 0.08, Y + H / 2 + 0.62, 0, 0.9, { power: 1.3, reach: 6 });
    });
    for (const f of [0, Math.PI]) geos.push(new THREE.PlaneGeometry(W, H).translate(0, Y, 0.065).rotateY(ry + f).translate(x, 0, z));
    drift(C.ice, x, 0, z, 1.3, 0.25, 0.6, ry);
    C.claim(x, z, 3.5);
  }
  const pos = [], uv = [], idx = [];
  geos.forEach((q, i) => { pos.push(...q.attributes.position.array); uv.push(...q.attributes.uv.array); idx.push(...[...q.index.array].map((k) => k + i * 4)); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: markerTex(text.toUpperCase(), sub.toUpperCase()), color: new THREE.Color(0.85, 0.85, 0.9) }));
  m.matrixAutoUpdate = false;
  return m;
}

/** The sea mouth, opening toward +Z behind (x, z). */
export function seaMouth(C, x, z, view) {
  const { R, ice } = C;
  view.position.set(x, 4.5, z + 1); view.rotation.y = Math.PI;
  for (const k of [-1, 1]) {
    slab(ice, R, x + k * 5.2, -0.5, z - 1.5, 2, 9, 2.2, { rot: 0, taper: 0.8, lean: [-k * 0.1, 0] });
    slab(ice, R, x + k * 4.4, -0.5, z - 0.5, 1.3, 3 + C.r(0, 1.5), 1.4, { lean: [-k * 0.1, 0] });
  }
  lump(ice, R, x, 8.6, z - 1.2, 6.5, 2.2, 2.6, ICE.blue, { rot: 0 });
  for (let i = 0, n = count(22); i < n; i++) { const u = C.r(-4.5, 4.5), l = C.r(0.5, 1.8) + Math.abs(u) * 0.3; icicle(ice, x + u, 6.9 - Math.abs(u) * 0.15, z - 2.5 + C.r(-0.5, 0.5), l, 0.08 + l * 0.07, { glow: 0.7, col: ICE.cyan, top: ICE.white }); }
  C.lightAt(x, 3.5, z - 3, 0xffe8c8, 3.2, 18);
  C.lightAt(x, 3, z - 12, 0xffe4c0, 1.3, 13);
  C.lightAt(x, 3, z - 19, 0xffe0c0, 0.45, 11);
  C.halo(x, 3.5, z - 3, 7, 0xffe8c8, 0.2);
  C.beamL.push({ a: [x + 0.5, 6, z], b: [x, 0.3, z - 20], r0: 3, r1: 4.8, col: 0xffe6c0, k: 0.08, fade: 0.8 });
  C.beamL.push({ a: [x - 2, 6.5, z], b: [x - 2.5, 0.3, z - 15], r0: 0.8, r1: 1.6, col: 0xffe6c0, k: 0.07, fade: 0.8 });
  for (let i = 0; i < count(60); i++) C.mote(x + C.r(-3, 3), C.r(0.5, 5), C.r(z - 17, z - 3), 0xfff0d0, { rise: 1, drift: 0.8, k: 1.6 });
  return view;
}

