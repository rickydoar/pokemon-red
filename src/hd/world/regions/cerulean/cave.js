import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { noise, lerp } from '../../../../core.js';
import { FX, curve } from '../../../town/kit.js';
import { lantern, leaf } from '../../../town/parts.js';
import { barrel, crate } from '../../../town/props.js';
import { C } from './common.js';

function crystal(K, x, y, z, s, rx, rz, colr = 0x3c78d8) {
  K.push(x, y, z, K.R() * 6, rx, rz, s);
  K.mat(colr, 'plain', FX.glow);
  K.lathe(0, -0.2, 0, [[0.16, 0, 0.5], [0.2, 0.8, 0.9], [0, 1.2, 1.3]], 5, { crease: 2 });
  K.pop();
}
function cluster(K, x, y, z, s, colr) {
  crystal(K, x, y, z, s, 0.1, 0.1, colr);
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + K.R(); crystal(K, x + Math.cos(a) * 0.2 * s, y - 0.05, z + Math.sin(a) * 0.2 * s, s * K.rnd(0.4, 0.7), Math.sin(a) * 0.6, -Math.cos(a) * 0.6, colr); }
}

export function buildCave(X) {
  const cv = X.G.CAVES.east, y0 = X.h(cv.x, cv.z), c = Math.cos(cv.ry), s = Math.sin(cv.ry), Rk = X.rocks;
  const W = (a, b) => [cv.x + a * c + b * s, cv.z - a * s + b * c];
  const gy = (a, b) => X.h(...W(a, b)) - y0;
  const HW = 2.5, SPRING = 2.6, FRONT = 1.3, BACK = -1.0;

  // ---------- rock mass ----------
  Rk.setFrame(cv.x, y0, cv.z, cv.ry);
  const rock = 0xa39c94;
  for (const sd of [-1, 1]) {
    Rk.add(sd * 4.6, 2.2, -0.6, 2.0, 3.4, 2.4, { ry: 0.3 * sd, col: rock, moss: 0.3 });
    Rk.add(sd * 7.6, 3.0, -1.2, 2.8, 4.6, 3.0, { col: rock });
    Rk.add(sd * 11, 3.5, -1.5, 3.2, 5.5, 3.4, { col: rock });
    Rk.add(sd * 14, 4, 0.5, 3.4, 6.5, 3.6, { col: rock });
    Rk.add(sd * 6.2, 0.6, 1.9, 1.3, 1.2, 1.1, { col: rock });
    Rk.add(sd * 9.5, 0.8, 1.8, 1.8, 1.5, 1.4, { col: rock });
    Rk.add(sd * 5.5, 8.5, -2.6, 3.4, 3.6, 3.0, { col: rock });
    Rk.add(sd * 10.5, 10.5, -3.5, 3.8, 4.5, 3.4, { col: rock });
    Rk.add(sd * 4.5, 14, -6, 4.2, 4, 3.5, { col: rock });
  }
  Rk.add(0, 7.6, -1.0, 5.2, 2.3, 3.0, { ry: 0, col: rock, tilt: 0.04 });
  Rk.add(0.5, 11.5, -4.2, 5, 3.4, 3.4, { col: rock });
  // arch stones around the mouth
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI, r = HW + 0.95;
    Rk.add(Math.cos(a) * r, SPRING + Math.sin(a) * r, FRONT - 0.5 + (i % 2) * 0.25, 1.05, 1.0 + (i === 4 ? 0.3 : 0), 1.1, { ry: 0, rz: a - Math.PI / 2, col: 0xb0a89c, moss: 0.25, tilt: 0.15 });
  }
  for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) Rk.add(sd * (HW + 0.95), 0.6 + i * 1.4, FRONT - 0.4, 1.0, 0.95, 1.1, { ry: 0.2, col: 0xb0a89c, moss: 0.2 });
  Rk.setFrame(0, 0, 0, 0);

  // ---------- tunnel ----------
  const pos = [], dep = [], idx = [], NA = 16, ND = 6;
  const prof = (u, k = 1) => { // u 0..1 left foot -> right foot
    const a = Math.PI * (1 - u);
    if (u <= 0) return [-HW * k, -0.3]; if (u >= 1) return [HW * k, -0.3];
    return [Math.cos(a) * HW * k, SPRING + Math.sin(a) * HW * k];
  };
  for (let j = 0; j <= ND; j++) {
    const t = j / ND, z = lerp(FRONT + 0.2, BACK, t), k = 1.08 - t * 0.2;
    for (let i = 0; i <= NA; i++) { const [px, py] = prof(i / NA, k), w = (noise(i * 0.7, j * 0.9) - 0.5) * 0.3; pos.push(px * (1 + w * 0.3), py + w, z); dep.push(t); }
  }
  for (let j = 0; j < ND; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const ctr = pos.length / 3; pos.push(0, 2, BACK - 0.05); dep.push(1.5);
  for (let i = 0; i <= NA; i++) idx.push(ctr, ND * (NA + 1) + i, ND * (NA + 1) + ((i + 1) % (NA + 1)));
  const fl = pos.length / 3; pos.push(-HW, 0.06, FRONT + 1.2, HW, 0.06, FRONT + 1.2, -HW, 0.06, BACK, HW, 0.06, BACK); dep.push(-1, -1, 1, 1); idx.push(fl, fl + 1, fl + 2, fl + 1, fl + 3, fl + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx);
  const tunnel = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, transparent: true, depthWrite: true,
    vertexShader: 'attribute float aT; varying float vT; varying vec3 vL; varying vec3 vW; void main(){ vT = aT; vL = position; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying float vT; varying vec3 vL; varying vec3 vW;
      void main(){
        float n = texture2D(uNoise, vL.xy*.35 + vL.z*.2).r;
        float t = clamp(vT, 0., 1.);
        vec3 c = mix(vec3(.16, .14, .15), vec3(.012, .016, .035), smoothstep(0., .7, t))*(.7 + .6*n);
        // moonlight glow deep inside
        vec2 q = (vL.xy - vec2(.3, 1.8))*vec2(.55, .45);
        float gl = exp(-dot(q, q)*1.6)*smoothstep(.5, 1.4, vT)*(.85 + .15*sin(uTime*1.3));
        c += vec3(.05, .16, .38)*gl;
        vec2 cell = floor(vL.xy*5.); float h = hdHash(cell);
        float star = step(.93, h)*smoothstep(.25, 0., length(fract(vL.xy*5.) - .5))*(.5 + .5*sin(uTime*2. + h*90.));
        c += vec3(.5, .8, 1.4)*star*step(1.2, vT);
        float a = vT < 0. ? smoothstep(-1., -.2, vT) : 1.;
        if (a < .02) discard;
        gl_FragColor = vec4(hdFog(hdDim(c), vW), a);
      }`,
  }));
  tunnel.position.set(cv.x, y0, cv.z); tunnel.rotation.y = cv.ry; tunnel.renderOrder = -2; X.obj(tunnel, 300);

  // ---------- timber frame and camp clutter ----------
  X.site.chunk(cv.x, y0, cv.z, cv.ry, (Cc) => {
    const { K } = Cc, wood = 0x8a5a38, dark = 0x6a4430, fz = FRONT + 0.55;
    for (const sd of [-1, 1]) {
      K.mat(wood, 'wood'); K.beam([sd * 2.75, -0.3, fz], [sd * 2.5, 4.6, fz], 0.42, 0.42, { b: 0.06 });
      K.mat(dark, 'wood'); K.beam([sd * 2.55, 3.3, fz], [sd * 1.5, 4.4, fz], 0.26, 0.26, { b: 0.04 });
      K.mat(0x9a9088, 'stone'); K.box(sd * 2.75, 0.15, fz, 0.7, 0.7, 0.7, { b: 0.1 });
      K.mat(0x3d4350, 'plain', FX.gloss); K.box(sd * 2.55, 4.0, fz, 0.5, 0.12, 0.5, { b: 0.02 });
      K.tube(curve([[sd * 2.6, 3.0, fz + 0.2], [sd * 2.6, 3.3, fz + 0.6], [sd * 2.6, 3.15, fz + 0.95]], 6), 0.03, 5);
      lantern(K, sd * 2.6, 2.82, fz + 0.95, 1.4);
      // inner frame
      K.mat(mul3(dark), 'wood'); K.box(sd * 2.1, 1.6, 0.0, 0.3, 3.6, 0.3, { b: 0 });
      Cc.circ(sd * 2.8, fz, 0.35);
    }
    K.box(0, 3.45, 0.0, 4.8, 0.32, 0.32, { b: 0 });
    K.mat(wood, 'wood'); K.box(0, 4.6, fz, 7.0, 0.5, 0.5, { b: 0.07 });
    K.mat(dark, 'wood'); K.box(0, 4.95, fz - 0.1, 5.6, 0.22, 0.9, { b: 0.04 });
    // sign
    K.mat(dark, 'wood'); K.box(0, 5.55, fz + 0.1, 3.3, 0.95, 0.16, { b: 0.05 });
    Cc.label('MT. MOON', 0, 5.55, fz + 0.19, 3.1, 0.8, { bg: '#34405e', fg: '#f4ecd8', edge: '#e8c060' });
    // crescent above the sign
    K.mat(0xc8a040, 'plain', FX.glow);
    const cr = []; for (let i = 0; i <= 14; i++) { const a = 0.9 + (i / 14) * 4.5; cr.push([Math.cos(a) * 0.75, 7.0 + Math.sin(a) * 0.75]); }
    for (let i = 14; i >= 0; i--) { const a = 1.25 + (i / 14) * 3.8; cr.push([0.32 + Math.cos(a) * 0.6, 7.0 + Math.sin(a) * 0.6]); }
    K.extrude(cr, fz - 0.1, fz + 0.15, { b: 0.05 });

    // crystals
    cluster(K, -1.6, 0, -0.6, 1.1, 0x3c78d8); cluster(K, 1.5, 0, -0.5, 0.9, 0x6a60d8); cluster(K, 0.2, 4.5, -0.4, 0.01);
    K.push(0.8, 4.55, -0.3, 0, Math.PI); cluster(K, 0, 0, 0, 0.7, 0x3c78d8); K.pop();
    cluster(K, -4.3, 0, 2.3, 1.0, 0x3c78d8); cluster(K, 8.2, 0, 2.6, 1.2, 0x6a60d8); cluster(K, -8.5, 6.6, 0.5, 1.3, 0x3c78d8);
    Cc.circ(-4.3, 2.3, 0.5); Cc.circ(8.2, 2.6, 0.6);

    // hanging ivy over the lintel
    for (let i = 0; i < 18; i++) {
      const x = K.rnd(-5, 5), len = K.rnd(0.5, 1.6);
      if (Math.abs(x) < 2) continue;
      for (let k = 0; k < len * 5; k++) leaf(K, x + K.rnd(-0.1, 0.1), 6.4 - k * 0.2, 1.9 + K.rnd(0, 0.2), Math.PI / 2 + K.rnd(-1.2, 1.2), 0.35, 0.25, -0.6, 0.4, K.pick([0x4f9a3c, 0x6aae44, 0x3a8040]), 0.03);
    }
    // miner's clutter on the north side
    K.push(5.0, 0, 3.6, 0.3); crate(K, 0.9); K.push(0.05, 0.9, 0, 0.5); crate(K, 0.6); K.pop(); K.pop();
    K.push(6.3, 0, 4.0); barrel(K); K.pop();
    K.push(4.6, 0, 4.8); barrel(K, 0.8); K.pop();
    Cc.circ(5.4, 4.1, 1.3);
    // pickaxe leaning on the crate
    K.mat(0xb08050, 'wood'); K.rod([4.3, 0, 4.0], [4.55, 1.0, 3.9], 0.03, 0.03, 5);
    K.mat(0x8a909c, 'plain', FX.gloss); K.tube(curve([[4.5, 0.9, 3.5], [4.55, 1.02, 3.9], [4.6, 0.9, 4.3]], 5), (t) => 0.05 * Math.sin(t * 3.14) + 0.01, 5);

    // collision: the rock face stops at the cave origin, leaving cv.door open
    Cc.rect(0, -5, 16, 5, 0, 12);
    for (const sd of [-1, 1]) { Cc.rect(sd * 9.6, 0.8, 6.6, 1.6, 0, 10); }
    Cc.mow(0, 0.5, 3, 2.5);
  }, 500);
  for (let a = -16; a <= 16; a += 4) X.take(...W(a, 0), 4.5);
  for (const [a, b, k, sc] of [[-10, 4, 'fern', 1.3], [-7.5, 3.8, 'bush', 1.0], [10.5, 4.5, 'fern', 1.2], [-3.5, 3.6, 'rock', 0.6], [11.5, 6, 'bush', 1.1]]) X.add(k, ...W(a, b), sc);
  for (const [a, y, b, k, sc] of [[-6, 11, -2.5, 'pine', 0.8], [7, 11.2, -3, 'pine', 0.7], [3.5, 9.2, -1.2, 'bush', 1.4], [-3, 9.3, -0.8, 'bush', 1.2]]) X.add(k, ...W(a, b), sc, { y: y0 + y });
}
const mul3 = (c) => { const k = new THREE.Color(c).multiplyScalar(0.35); return [k.r, k.g, k.b]; };
