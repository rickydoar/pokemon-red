import * as THREE from 'three';
import { lerp, smooth, noise, fbm } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { RockGeo, lin } from '../../../../../hd/world/regions/pewter/rock.js';
import { BADGES } from '../../../../../data.js';
import { SCENERY } from '../../layout/route23.js';
import { L, CFX, LOW, mul, mix, gold, iron, stone, masonry, prism, disc, archWall, archivolt, wedges, quoins, cornice, crest, sunburst, plaque, banner, fireBowl, rockMesh, lantern } from './kit.js';
import { badge } from './badges.js';
import { pedestal, guardian, raptor } from './statues.js';

// The mouth of Victory Road: a colossal carved portal driven into the mountainside.

const ROCK = 0xa8a2a0, ROCK2 = 0x9e9ca4, ROCK3 = 0xb0a69c;
const HW = 5, SY = 6.5, DEPTH = 12;
const ring = (u) => {
  if (u < 0.25) return [-HW, (u / 0.25) * SY];
  if (u > 0.75) return [HW, ((1 - u) / 0.25) * SY];
  const a = ((u - 0.25) / 0.5) * Math.PI; return [-Math.cos(a) * HW, SY + Math.sin(a) * HW];
};

/** Unlit depths beyond the portal, ending in a far amber glow. */
function depths() {
  const P = [], A = [], I = [], nu = 28, nv = 16, cols = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= cols; i++) {
    const t = j / nv, u = Math.min(1, i / nu), k = lerp(1, 0.35, t), wob = 1 + (noise(u * 6, t * 5) - 0.5) * 0.3 * t;
    const [x, y] = i > nu ? [-HW, 0] : ring(u);
    P.push(x * k * wob + t * t * 2, Math.max(0.05, y * k * wob) + t * t * 1.5, lerp(-4, -DEPTH, t)); A.push(t, i / cols);
    if (i && j) { const a = (j - 1) * (cols + 1) + i - 1, b = a + cols + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const c = P.length / 3; P.push(2, 4, -DEPTH - 0.2); A.push(1.3, 0.5);
  for (let i = 0; i < cols; i++) I.push(c, nv * (cols + 1) + i, nv * (cols + 1) + i + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide,
    vertexShader: 'attribute vec2 aD; varying vec2 vD; varying vec3 vW; void main(){ vD=aD; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`
      varying vec2 vD; varying vec3 vW;
      void main(){
        float t = vD.x, u = vD.y;
        float n = texture2D(uNoise, vec2(u*1.5, t)).r;
        float rib = smoothstep(.2, 1., sin(t*22.));
        vec3 glow = vec3(.42,.20,.07)*(.9+.1*sin(uTime*1.7));
        vec3 c = vec3(.012,.012,.02) + vec3(.05,.05,.08)*(1.-smoothstep(0.,.4,t))*(.5+n);
        c += glow*smoothstep(.4,1.,t)*(.15+.6*rib)*(.4+n)*.8;
        if (t > 1.05) c = glow*.9;
        c += glow*smoothstep(.8,1.,t)*.4;
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), 1.);
      }`,
  }));
  m.userData.noReflect = true; m.name = 'r23-depths';
  return m;
}

export function buildCave(B) {
  const { x, z } = SCENERY.cave, y0 = B.h(x, z + 6);
  const gy = (a, b) => B.h(x + a, z + b) - y0;
  B.court(x, z + 18, 10.4);

  // ---- rock ----
  const R = new RockGeo(2323, { big: 0.7 }); R.frame(x, y0, z, 0);
  const nu = LOW ? 24 : 36, inner = lin(0x9a9290);
  R.surface(nu, 8, (u, v) => { const [a, b] = ring(u), d = 1 - v * 0.9; return [a * 1.02, b * 1.02 - 0.3, lerp(0.5, -4.4, v), 0.3 + 0.6 * (1 - v), 0, inner.map((q) => q * d), -smooth(0, 1, v)]; }, ROCK, (p) => [-p[0], 3 - p[1], 0.2]);
  // shell over the carved recess
  R.surface(nu, 10, (u, v) => {
    const [a, b] = ring(u); let dx = a, dy = b - 1; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const sp = 3 + v * 16, px = a + dx * sp * 1.2, py = Math.max(-2, b + Math.max(dy, -0.1) * sp);
    return [px, py, -1.5 - v * 8 + (fbm(px * 0.15, py * 0.15, 3) - 0.5) * 4, 0.6 + v * 0.3, 0];
  }, ROCK2, (p) => [p[0] * 0.05, 0.2, 1]);
  const C = (cx, cy, cz, r, h, o) => R.crag(cx, cy, cz, r, h, { col: ROCK, turf: 0.15, g: cy, aoH: 8, crown: 0.5, ...o });
  for (const s of [-1, 1]) {
    C(s * 15, -1, -4, 5, 26 + s * 2, { beds: 3, taper: 0.7, lean: [s * 1, -2] });
    C(s * 21, -1, 0, 6, 34 - s * 3, { beds: 3, taper: 0.65, col: ROCK2, lean: [s * 1.5, -2] });
    C(s * 28, -2, 6, 7, 40 + s * 4, { beds: 3, taper: 0.6, col: ROCK3, lean: [s * 2, -3] });
    C(s * 36, -2, 12, 8, 44, { beds: 3, taper: 0.6, lean: [s * 2, -3] });
    C(s * 17, -1, 8, 3.5, 12 + s, { beds: 2, taper: 0.6, col: ROCK3, lean: [s, -1] });
    C(s * 20, -1, 16, 4, 16, { beds: 2, taper: 0.6, col: ROCK2, lean: [s, -1] });
    C(s * 12, 10, -12, 7, 34, { beds: 3, taper: 0.6, col: ROCK2, lean: [s * 2, -4] });
    for (let i = 0; i < 6; i++) { const bx = s * R.rnd(12, 22), bz = R.rnd(4, 22), r = R.rnd(0.8, 2.2); if (B.edge(x + bx, z + bz) > r) R.chunk(bx, gy(bx, bz) + r * 0.3, bz, r * 1.3, r, r, { col: ROCK, turf: 0.2, g: gy(bx, bz) }); }
  }
  C(0, 14, -10, 8, 26, { sx: 1.4, sz: 0.8, ry: 0, beds: 3, taper: 0.7, lean: [0, -4], g: 12 });
  // a heavy brow of rock overhanging the portal
  for (let i = -3; i <= 3; i++) R.block(i * 5.5, 22 + Math.abs(i) * 2.5 + R.rnd(-1, 1), -7 + Math.abs(i) * 1.5, 4, 4, 4, { col: i % 2 ? ROCK : ROCK3, turf: 0.2, g: 20, aoH: 6, az: -i * 0.12 });
  C(-5, 20, -18, 9, 40, { beds: 3, taper: 0.6, col: ROCK3, lean: [-2, -5], g: 18 });
  C(7, 22, -20, 9, 46, { beds: 3, taper: 0.6, lean: [2, -5], g: 20 });
  B.rocks.add(rockMesh(R, { name: 'r23-cave' }));
  const deep = depths(); deep.position.set(x, y0, z); B.root.add(deep);

  // ---- carved portal ----
  const S = 0xc8c4c4, T = 0xe0dcd6, D = 0x6e6c7c;
  B.landmark('cave', x, y0, z, 0, (F) => {
    const { K } = F;
    masonry(K, S, 0.5); archWall(K, HW, SY, 17, 10.5, -3, 0.6, { n: 20, y0: -2 });
    // floor
    K.mat(0xa8a4a4, 'masonry'); K.us *= 0.7;
    K.grid(2, 6, (u, v) => [(u * 2 - 1) * (HW + 0.5), 0.04, lerp(3, -5, v), 1 - v * 0.95], { n: () => [0, 1, 0], su: 10, sv: 8 });
    // receding ribs
    for (let i = 0; i < 3; i++) { K.mat(mul(T, 0.8 - i * 0.3), 'stone'); archivolt(K, HW - 0.1, SY, -0.8 - i * 1.6, 0.6, 0.6, { y0: 0 }); }
    wedges(K, HW, SY, 0.6, 1.6, 0.8, T, { n: 17 });
    gold(K); archivolt(K, HW + 0.15, SY, 1.45, 0.3, 0.25, { y0: 0 });
    stone(K, D); archivolt(K, HW + 2.0, SY, 0.9, 0.7, 0.8, { y0: 0 });
    // eight badges set around the arch
    BADGES.slice(0, 8).forEach(([id], i) => {
      const a = Math.PI - ((i + 0.5) / 8) * Math.PI, rr = HW + 0.85, bx = Math.cos(a) * rr, by = SY + Math.sin(a) * rr;
      K.mat(L.roofD, 'plain', CFX.enamel); disc(K, bx, by, 1.4, 0.62, 0.2, 16);
      gold(K); K.torus(bx, by, 1.6, 0.62, 0.07, 16, 4);
      badge(K, id, bx, by, 1.6, 0.45);
    });
    plaque(F, 'VICTORY ROAD', 0, 15.3, 0.7, 12, 2.0);
    const top = cornice(K, 0, 17, -1.2, 10.5, 2.0, 1.6, T);
    // crowning pediment with the crest
    stone(K, S); K.extrude([[-9, top], [9, top], [0, top + 6.5]], -3, 0.6, { b: 0.15 });
    K.mat(L.roofD, 'plain', CFX.enamel); K.extrude([[-6.8, top + 0.6], [6.8, top + 0.6], [0, top + 5.4]], 0.6, 0.7, { b: 0, back: false });
    gold(K); for (const s of [-1, 1]) K.beam([s * 9.2, top, 0.7], [0, top + 6.6, 0.7], 0.5, 0.5);
    sunburst(K, 0, top + 0.7, 0.7, 1.2, 4.2, 13, L.gold, 0.2, Math.PI - 0.4);
    crest(K, 0, top + 2.2, 0.85, 1.0);
    K.push(0, top + 6.2, -0.5); raptor(K, 2.2, T); K.pop();

    for (const s of [-1, 1]) {
      // massive pylons
      const px = s * 10.2;
      masonry(K, D, 0.6); K.box(px, 0.5, 1.2, 5.4, 5, 5.4, { b: 0.12, ao: 0.35 });
      stone(K, T); K.box(px, 3.2, 1.2, 5.0, 0.5, 5.0, { b: 0.1 });
      K.mat(S, 'stone'); prism(K, px, 3.4, 1.2, [[3.2, 0, 0.85], [2.5, 17], [0, 17]], 4, 0.785);
      for (const yy of [8, 14]) { gold(K); prism(K, px, yy, 1.2, [[3.2 - (yy - 3.4) * 0.041 + 0.08, 0], [3.2 - (yy - 3.4) * 0.041 + 0.06, 0.4]], 4, 0.785); }
      const pt = cornice(K, px, 20.2, 1.2, 1.9, 1.9, 1.4, T);
      fireBowl(B, K, px, pt, 1.2, 1.9);
      banner(F, px, 19.4, 3.9, 2.8, 11, L.red, { amp: 0.16, one: true, back: 1.2 });
      quoins(K, s * (HW + 2.4), 0.6, 0, SY, -s, 1, T, 1.1);
      // hanging lanterns in the mouth
      iron(K); K.rod([s * (HW - 0.2), 6, -0.2], [s * (HW - 1.2), 6, -0.2], 0.07, 0.07, 5);
      lantern(K, s * (HW - 1.2), 5.4, -0.2, 2.4, L.iron); B.glow(K, s * (HW - 1.2), 5.4, 0.2, 2.4);
      F.rect(s * (HW + 5), -2, 5, 6, 0, 30);
      // colossal guardians before the pylons
      K.push(s * 8.6, 0, 6.2, -s * 0.35);
      const t = pedestal(K, 3.0, 2.2, S); K.push(0, t, 0); guardian(K, 1.6, mix(T, 0xffffff, 0.1)); K.pop();
      K.pop();
      F.circ(s * 8.6, 6.2, 2.0, 8);
    }
    F.rect(0, -8, HW + 1, 3.5, 0, 30);
  });
  B.lintel(x, z - 2, HW + 0.5, 4, y0 + SY + 2, y0 + 60);
  B.glows.push({ x: x + 1.5, y: y0 + 4, z: z - 9, r: 4, c: [0.3, 0.15, 0.04], motes: 16 });
  for (let a = -36; a <= 36; a += 6) { B.take(x + a, z - 2, 8); if (Math.abs(a) > 14) B.take(x + a, z + 10, 9); }
  for (const s of [-1, 1]) B.take(x + s * 8.6, z + 6.2, 3);
}
