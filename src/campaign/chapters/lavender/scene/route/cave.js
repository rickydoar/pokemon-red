import * as THREE from 'three';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { FX, mul, sag } from '../../../../../hd/town/kit.js';
import { PAL, lantern } from '../../../../../hd/town/parts.js';
import { barrel, crate, woodpile } from '../../../../../hd/town/props.js';
import { brazier } from '../../../../../hd/world/regions/pewter/stone.js';
import { railCart, pickaxe } from '../../../../../hd/world/trails/pewter/props.js';
import { lerp, smooth, noise, fbm } from '../../../../../core.js';
import { CAVE, CAVE_FACE as FZ, CAVE_DEPTH } from './plan.js';
import { lin, GRANITE } from './rock.js';

// The north mouth of Rock Tunnel, cut into the foot of a granite massif.

const HW = 4.1, HH = 7.2, BACK = -CAVE_DEPTH;

/** Jagged opening, u from the left foot over the crown to the right foot. */
function ring(u) {
  if (u < 0.16) return [-HW - 0.2 * (1 - u / 0.16), lerp(-0.8, 2.2, u / 0.16)];
  if (u > 0.84) return [HW + 0.2 * ((u - 0.84) / 0.16), lerp(2.2, -0.8, (u - 0.84) / 0.16)];
  const t = (u - 0.16) / 0.68, a = t * Math.PI, x = -Math.cos(a), y = Math.max(0, Math.sin(a));
  const wob = 1 + 0.06 * Math.sin(t * 9 + 2) + 0.035 * Math.sin(t * 21 + 1);
  return [Math.sign(x) * Math.pow(Math.abs(x), 0.85) * HW * wob - 0.4 * y, 2.2 + Math.pow(y, 0.8) * (HH - 2.2) * wob];
}

/** Unlit depth beyond the passage, with one faint ember far inside. */
function depths(z0) {
  const P = [], A = [], I = [], nu = 24, nv = 12;
  for (let j = 0; j <= nv; j++) {
    const t = j / nv, s = lerp(1, 0.45, t), z = lerp(z0, BACK - 1, t);
    for (let i = 0; i <= nu + 1; i++) {
      const u = i > nu ? 0 : i / nu; let [x, y] = ring(u);
      P.push(x * 0.9 * s + t * 1.2, Math.max(0.12, y * 0.92 * s), z); A.push(t, u);
    }
  }
  const W2 = nu + 2;
  for (let j = 0; j < nv; j++) for (let i = 0; i <= nu; i++) { const a = j * W2 + i; I.push(a, a + 1, a + W2 + 1, a, a + W2 + 1, a + W2); }
  const c = P.length / 3; P.push(1.2, 1.2, BACK - 1.1); A.push(1.5, 0.5);
  for (let i = 0; i <= nu; i++) I.push(c, nv * W2 + i, nv * W2 + i + 1);
  // veil that eases the lit floor and walls into the dark
  const base = P.length / 3, vr = 6;
  for (let j = 0; j <= vr; j++) {
    const f = j / vr, z = lerp(FZ - 1.2, z0, f), k = lerp(1.0, 0.9, smooth(FZ, z0, z)) * 0.97;
    for (let i = 0; i <= nu + 1; i++) {
      let [x, y] = ring(i > nu ? 0 : i / nu); y = Math.max(y, 0.12);
      P.push(x * k, y < 0.2 ? 0.12 : y * lerp(1, 0.92, f) * 0.97, z); A.push(-1 + f, Math.min(1, i / nu));
    }
  }
  for (let j = 0; j < vr; j++) for (let i = 0; i <= nu; i++) { const a = base + j * (nu + 2) + i; I.push(a, a + 1, a + nu + 3, a, a + nu + 3, a + nu + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, transparent: true,
    vertexShader: 'attribute vec2 aD; varying vec2 vD; varying vec3 vW; void main(){ vD=aD; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`
      varying vec2 vD; varying vec3 vW;
      void main(){
        float n = texture2D(uNoise, vec2(vD.y*2., vD.x*.8)).r;
        vec3 c = vec3(.012,.010,.014)*(.6+.8*n);
        float fl = .85+.15*sin(uTime*6.)*sin(uTime*2.3);
        c += vec3(.3,.13,.04)*smoothstep(.55,1.4,vD.x)*(.5+n)*fl;
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), smoothstep(-1., -.1, vD.x));
      }`,
  }));
  m.name = 'r9-cave-depth'; m.renderOrder = 1; m.userData.noReflect = true;
  return m;
}

export function buildCave(W) {
  const { x, z, ry } = CAVE, y0 = W.F.height(x, z), G = W.rocks(x, z);
  const gy = (a, b) => W.F.height(...CAVE.at(a, b)) - y0;
  G.frame(x, y0, z, ry);
  const nu = QUALITY.low ? 22 : 36, col = lin(GRANITE[1]), MID = -5;

  // passage walls
  const inner = [];
  for (let j = 0; j <= 10; j++) {
    const v = j / 10, row = [];
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, [px, py] = ring(u), n = (noise(u * 10, v * 4) - 0.5) * smooth(0, 0.3, v);
      const k = lerp(1.04, 0.9, v) + n * 0.12;
      row.push([px * k, py * lerp(1.03, 0.92, v) + n * 0.5, lerp(FZ, MID - 0.2, v), lerp(0.9, 0.2, v), 0, 0, lerp(1, 0.3, v), -0.05 - 0.95 * smooth(0, 0.9, v)]);
    }
    inner.push(row);
  }
  G.sheet(inner, false, col, 0, (p) => [-p[0], 1.5 - p[1], 0.2], 0.3);

  // heavy brow of rock around the opening, running back over the passage
  const brow = [], nb = QUALITY.low ? 7 : 10;
  for (let j = 0; j <= nb; j++) {
    const v = j / nb, row = [];
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, [px, py] = ring(u);
      let dx = px + 0.2, dy = py - 1.2; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const n = fbm(u * 8 + 1, 4.2, 3) - 0.5, crown = smooth(0.2, 0.5, u) * smooth(0.8, 0.5, u);
      const th = 3 + crown * 1.5 + n * 2.5;
      let rad, zz, ao;
      if (v <= 0.6) { const a = (v / 0.6) * Math.PI * 0.62; rad = th * (1 - Math.cos(a)) * 0.8; zz = FZ - 0.4 + Math.sin(a * 1.4) * (1.3 + crown * 0.9 + n); ao = lerp(0.4, 1, smooth(0, 0.35, v)); }
      else { const w = (v - 0.6) / 0.4; rad = th * 0.9 + w * 5; zz = lerp(FZ + 0.4, BACK - 6, w); ao = 0.9; }
      const q = (noise(u * 16, v * 5) - 0.5) * 0.6;
      row.push([px + dx * (rad + q), py + Math.max(dy, -0.2) * (rad + q), zz + q, ao * lerp(0.6, 1, smooth(0, 3, py)), v > 0.45 ? 0.4 : 0, v > 0.3 && v < 0.6 ? 0.6 : 0, 1, 0.8]);
    }
    brow.push(row);
  }
  G.sheet(brow, false, col, 0.8, (p, i, j) => { const [rx, ry2] = ring(i / nu); return j < nb * 0.2 ? [rx - p[0], ry2 - p[1], 0.6] : [p[0] * 0.3, p[1] * 0.3, j < nb * 0.6 ? 2 : 0.5]; }, 0.5);

  // voussoir-like boulders ringing the mouth
  for (let i = 0; i < 9; i++) {
    const u = 0.2 + (i / 8) * 0.6, [px, py] = ring(u), l = Math.hypot(px, py - 1.5), dx = px / l, dy = (py - 1.5) / l, s = 1.3 + G.R() * 0.6 + (i === 4 ? 0.6 : 0);
    G.block(px + dx * s * 0.95, py + dy * s * 0.8, FZ + 0.3 + G.R() * 0.5, s * 1.15, s * 0.9, 1.5, { g: 0, aoH: 4, w: 0.85, col: GRANITE[i % 3], az: Math.atan2(dy, dx) - Math.PI / 2, ay: 0, turf: 0.35, tilt: 0.15 });
  }
  for (const sd of [-1, 1]) {
    G.block(sd * 6.0, 1.8, FZ + 0.2, 1.7, 2.8, 2.0, { g: 0, w: 0.85, col: GRANITE[0], ay: 0.2 * sd, turf: 0.3 });
    G.block(sd * 7.8, 3.5, FZ - 0.6, 2.2, 4.5, 2.6, { g: 0, w: 0.85, col: GRANITE[2], ay: 0, turf: 0.4 });
  }

  // the massif: tiers of granite columns stepping up and back
  const S = (a, b, y, r, h, o = {}) => G.stack(a, y, b, r, h, { w: 0.85, col: GRANITE[Math.floor(G.R() * 3)], turf: 0.4, g: y, aoH: 6, sink: 3, ...o });
  const tops = [];
  for (const sd of [-1, 1]) {
    S(sd * 10.5, -2.5, -0.5, 3.6, sd < 0 ? 12 : 14, { beds: 4, lean: [sd * 0.5, -1] });
    tops.push(S(sd * 14.5, -1.5 + sd, -0.5, 4.2, sd < 0 ? 17 : 13, { beds: 5 }));
    S(sd * 20, 0.5, -0.5, 4.6, 18, { beds: 5, sx: 1.3, ry: 0 });
    S(sd * 26, 1.5, Math.min(0, gy(sd * 26, 1.5)) - 1, 4.5, 14, { beds: 4 });
    S(sd * 13, -10, 0, 5, 22, { beds: 4 });
    S(sd * 19, -9, 0, 5.5, 26, { beds: 4 });
  }
  tops.push(S(-1, -8.5, 10.5, 6.5, 9, { sx: 1.4, sz: 0.9, ry: 0.1, beds: 3, sink: 1.5, turf: 0.55, g: 8 }));
  S(5, -10, 10.5, 5, 14, { beds: 4, sink: 1.5, g: 9 });
  S(-6, -11, 11, 5, 13, { beds: 4, sink: 1.5, g: 10 });
  S(0, -24, 0, 9, 32, { beds: 5, sx: 1.4, ry: 0 });
  S(0, -17, 12, 8, 14, { beds: 3, sx: 1.5, sz: 0.8, ry: 0, sink: 1, g: 12 });
  G.crag(-8, 14, -26, 8, 28, { w: 0.85, col: GRANITE[0], taper: 0.55, beds: 3, crown: 0.5, turf: 0.3, sink: 14, g: 14 });
  G.crag(9, 14, -28, 9, 34, { w: 0.85, col: GRANITE[2], taper: 0.5, beds: 3, crown: 0.5, turf: 0.3, sink: 14, g: 14 });
  G.crag(22, 8, -18, 7, 24, { w: 0.8, col: GRANITE[1], taper: 0.55, beds: 3, crown: 0.5, sink: 10 });
  G.crag(-22, 8, -16, 7, 22, { w: 0.8, col: GRANITE[1], taper: 0.55, beds: 3, crown: 0.5, sink: 10 });
  // talus
  for (const [a, b, s] of [[-8.5, 2.2, 1.3], [8.8, 2.6, 1.5], [-10.5, 3, 1.8], [11, 3.4, 1.1], [-6.6, 3, 0.6], [6.9, 3.3, 0.7], [13, 4, 1.6], [-13, 4.2, 1.4]]) G.rock(a, Math.max(-0.5, gy(a, b)), b, s, { w: 0.85 });
  for (let i = 0; i < 12; i++) { const sd = i % 2 ? 1 : -1, a = sd * G.rnd(4.5, 9), b = G.rnd(2, 6); G.rock(a, gy(a, b), b, G.rnd(0.15, 0.4), { w: 0.85 }); }
  G.xf = null;

  const d = depths(MID); d.position.set(x, y0, z); d.rotation.y = ry; W.fx.add(d);
  tops.forEach(([a, y, b], i) => W.add('pine', ...CAVE.at(a, b), 0.8 + i * 0.1, { y: y0 + y - 0.4 }));

  // collision: the jambs and everything behind the mouth
  W.A.rect(...CAVE.at(0, -8), 26, 6.5, ry, 14);
  for (const sd of [-1, 1]) W.A.rect(...CAVE.at(sd * 14.4, 0), 10.2, 2.2, ry, 14);
  for (let a = -26; a <= 26; a += 4) { W.ctx.take(...CAVE.at(a, 2), 3.5); W.ctx.take(...CAVE.at(a, -8), 6); }
  W.ctx.take(...CAVE.at(0, 6), 5);
}

/** Timberwork and gear at the mouth. Built in the gate frame, 1.5 m behind the portal. */
export function caveGate(W, K, C) {
  const o = 1.5, fz = FZ + o + 0.6;
  C.mow(0, o + 2, 5, 4);
  // floor running into the dark
  K.mat(0x9a8a78, 'soil');
  K.grid(12, 12, (u, v) => { const e = Math.abs(u - 0.5) * 2, front = fz + 2.5 - e * e * 2.5 + (noise(u * 6, 1.3) - 0.5); return [(u - 0.5) * 2 * lerp(4.6, 5, v), lerp(-0.1, 0.05, smooth(0, 0.15, v)), lerp(front, BACK + o, v), 0.01 + 0.99 * Math.pow(1 - v, 3.5)]; }, { su: 8, sv: 10 });

  const timber = 0x7c5236;
  // three sets of shoring, fading into the dark
  [[fz, 1.12, 1], [fz - 2.8, 1.06, 0.35], [fz - 5.2, 1.0, 0.1]].forEach(([z, k, sh], i) => {
    K.mat(mul(timber, sh), 'wood');
    for (const sd of [-1, 1]) {
      K.beam([sd * 3.15 * k, -0.3, z], [sd * 2.95 * k, 4.5 * k, z], 0.5, 0.5, { b: 0.06 });
      K.beam([sd * 3.0 * k, 3.3 * k, z], [sd * 2.0 * k, 4.4 * k, z], 0.3, 0.3, { b: 0.04 });
    }
    K.box(0, 4.6 * k, z, 7.6 * k, 0.55, 0.6, { b: 0.07 });
    if (!i) {
      // lagging boards over the lintel
      for (let b = -6; b <= 6; b++) { K.mat(K.vary(0x8e6444, 0.12), 'wood'); K.rbox(b * 0.62, 5.0 * k, z - 0.6, 0.56, 0.14, 2.2, 0.12, 0, 0, { b: 0.02 }); }
      K.mat(PAL.iron, 'plain', FX.gloss);
      for (const sd of [-1, 1]) for (const y of [0.7, 2.6, 4.4]) K.box(sd * (3.15 * k - y * 0.04), y, z, 0.6, 0.14, 0.6, { b: 0.02 });
    }
  });
  // name board
  K.push(0, 0.6, 0);
  K.mat(0x5e3c28, 'wood'); K.box(0, 5.55, fz + 0.45, 4.6, 1.05, 0.16, { b: 0.04 });
  C.label('ROCK TUNNEL', 0, 5.55, fz + 0.54, 4.3, 0.85, { bg: '#5e3c28', fg: '#ffd890', edge: '#c89048', size: 0.66 }, 128);
  // crossed picks crest
  for (const sd of [-1, 1]) { K.push(sd * 0.0, 6.05, fz + 0.45, 0, 0, sd * 0.7, 1.3); pickaxe(K, 0, -0.3, sd * 0.04, 0, 0); K.pop(); }
  K.pop();
  // lanterns on a chain across the opening
  const line = sag([-3.2, 4.85, fz + 0.35], [3.2, 4.85, fz + 0.35], 0.4, 10);
  K.mat(PAL.iron, 'plain', FX.gloss); K.tube(line, 0.025, 4);
  for (const i of [2, 5, 8]) { const p = line[i]; lantern(K, p[0], p[1] - 0.38, p[2], 1.3); W.glow(K, p[0], p[1] - 0.38, p[2] + 0.3, 1.2); }
  // one last lantern deep inside
  lantern(K, 1.6, 3.3, fz - 4.6, 1.0); W.glow(K, 1.6, 3.3, fz - 4.4, 1.4, [0.2, 0.09, 0.03], 6);

  // braziers guarding the approach
  for (const sd of [-1, 1]) C.put(sd * 5.0, o + 5.4, 0, (c) => { brazier(W, c.K, 1.4, 1.15); c.circ(0, 0, 0.6); });

  // siding with an ore cart on the left, supplies on the right
  C.put(-6.2, o + 9, Math.PI / 2 + 0.12, (c) => { railCart(c.K, c, 7); c.mow(0, 0, 3.5, 0.8); });
  C.put(6.3, o + 8, -Math.PI / 2, (c) => {
    woodpile(c.K, 2.2); c.rect(0, 0, 1.1, 0.4);
    c.K.push(1.9, 0, 0.3); barrel(c.K); c.K.pop(); c.circ(1.9, 0.3, 0.4);
    c.K.push(-1.8, 0, 0.4, 0.3); crate(c.K, 0.8); c.K.pop(); c.circ(-1.8, 0.4, 0.5);
    pickaxe(c.K, -1.5, 0, 1.0, 0.3, -0.3); pickaxe(c.K, 0.4, 0, 0.7, -0.2, -0.35);
  });
  // lantern rack: spares for travellers
  C.put(5.6, o + 12.5, -Math.PI / 2 - 0.3, (c) => {
    const k = c.K; k.mat(timber, 'wood');
    for (const s of [-1, 1]) k.box(s * 1.1, 1.1, 0, 0.16, 2.6, 0.16, { ao: 0.3 });
    k.box(0, 2.3, 0, 2.8, 0.14, 0.16);
    k.mat(0x8a4a34, 'shingle'); for (const s of [-1, 1]) k.rbox(0, 2.62, s * 0.3, 3.1, 0.08, 0.8, s * 0.5, 0, 0);
    for (let i = 0; i < 4; i++) { const lx = -0.75 + i * 0.5; k.mat(PAL.iron); k.rod([lx, 2.25, 0], [lx, 2.05, 0], 0.012, 0.012, 3); lantern(k, lx, 1.85 - (i % 2) * 0.1, 0, 1.0); }
    W.glow(k, 0, 1.8, 0.3, 1.6);
    c.rect(0, 0, 1.2, 0.25);
  });
}
