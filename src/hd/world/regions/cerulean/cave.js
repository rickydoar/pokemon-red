import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { noise, lerp, smooth } from '../../../../core.js';
import { FX, curve, mul } from '../../../town/kit.js';
import { lantern } from '../../../town/parts.js';
import { barrel, crate } from '../../../town/props.js';

/** Faceted hexagonal crystal. */
function crystal(K, x, y, z, h, r, rx, rz, colr) {
  K.push(x, y, z, K.R() * 6, rx, rz);
  K.mat(colr, 'plain', FX.glow);
  const P = (i, rr, yy) => [Math.cos((i / 6) * 6.2832) * rr, yy, Math.sin((i / 6) * 6.2832) * rr];
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * 6.2832, k = [1, 0.6, 0.8, 0.5, 0.9, 0.7][i], n = [Math.cos(a), 0, Math.sin(a)];
    K.face([P(i, r * 0.8, -0.3), P(i + 1, r * 0.8, -0.3), P(i + 1, r, h * 0.7), P(i, r, h * 0.7)], n, [k * 0.35, k * 0.35, k, k]);
    K.face([P(i, r, h * 0.7), P(i + 1, r, h * 0.7), [0, h, 0]], [n[0], 0.6, n[2]], [k, k, k * 1.4]);
  }
  K.pop();
}
export function crystals(K, x, y, z, s = 1, colr = 0x2f62d8) {
  crystal(K, x, y, z, 1.3 * s, 0.2 * s, 0.08, 0.1, colr);
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + K.R() * 0.5, h = K.rnd(0.45, 0.9) * s; crystal(K, x + Math.cos(a) * 0.22 * s, y - 0.05, z + Math.sin(a) * 0.22 * s, h, h * 0.18, Math.sin(a) * 0.6, -Math.cos(a) * 0.6, i % 2 ? 0x5a50d0 : colr); }
}

const HW = 2.7, SPRING = 2.5, FRONT = 2.0, BACK = -0.7;
const arch = (u, k = 1) => { // 0..1 from left foot over the crown to the right foot
  const side = 0.2;
  if (u < side) return [-HW * k, lerp(-0.2, SPRING, u / side)];
  if (u > 1 - side) return [HW * k, lerp(SPRING, -0.2, (u - (1 - side)) / side)];
  const a = Math.PI * (1 - (u - side) / (1 - 2 * side));
  return [Math.cos(a) * HW * k, SPRING + Math.sin(a) * HW * k * 0.9];
};

function tunnel() {
  const pos = [], dep = [], idx = [], NA = 24, ND = 8;
  for (let j = 0; j <= ND; j++) {
    const t = j / ND, z = lerp(FRONT, BACK, t);
    for (let i = 0; i <= NA; i++) {
      const [px, py] = arch(i / NA, 1.06 - t * 0.06), w = j === ND ? 0 : (noise(i * 0.6, j * 0.7) - 0.5) * 0.35;
      pos.push(px * (1 + w * 0.25), py + w * smooth(0, 2, py), z); dep.push(t);
    }
  }
  for (let j = 0; j < ND; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const c = pos.length / 3; pos.push(0, 2, BACK); dep.push(2);
  for (let i = 0; i <= NA; i++) { const [px, py] = arch(i / NA); pos.push(px, py, BACK); dep.push(2); }
  for (let i = 0; i <= NA; i++) idx.push(c, c + 1 + i, c + 1 + ((i + 1) % (NA + 1)));
  const fl = pos.length / 3; pos.push(-HW * 1.1, 0.04, FRONT + 0.8, HW * 1.1, 0.04, FRONT + 0.8, -HW * 1.1, 0.04, BACK, HW * 1.1, 0.04, BACK); dep.push(-0.4, -0.4, 1, 1);
  idx.push(fl, fl + 1, fl + 2, fl + 1, fl + 3, fl + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx);
  return new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, transparent: true, depthWrite: true, uniforms: { uInv: { value: new THREE.Matrix4() } },
    vertexShader: `uniform mat4 uInv; attribute float aT; varying float vT; varying vec3 vL; varying vec3 vW; varying vec3 vE;
      void main(){ vT = aT; vL = position; vE = (uInv*vec4(cameraPosition, 1.)).xyz; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying float vT; varying vec3 vL; varying vec3 vW; varying vec3 vE;
      vec3 wallC(float d, vec2 q){
        float n = texture2D(uNoise, q*.25).r, n2 = texture2D(uNoise, q*.7).g;
        vec3 c = mix(vec3(.32, .28, .27), vec3(.025, .03, .06), smoothstep(-.8, 3.5, d));
        c *= .6 + .8*n;
        vec2 cell = floor(q*1.3); float h = hdHash(cell);
        vec2 o = fract(q*1.3) - .5 - (vec2(hdHash(cell + 3.), hdHash(cell + 7.)) - .5)*.4;
        float glint = step(.86, h)*smoothstep(.2, .03, length(o*vec2(1.8, .7)));
        c += mix(vec3(.2, .5, 1.4), vec3(.6, .4, 1.4), fract(h*17.))*glint*(.6 + .4*sin(uTime*2. + h*50.))*smoothstep(2., 4., d);
        c += vec3(.02, .06, .16)*smoothstep(3., 16., d)*(.4 + n2);
        return c;
      }
      void main(){
        float d = ${FRONT.toFixed(2)} - vL.z; vec3 c; float a = 1.;
        if (vT > 1.5) {
          // trace the view ray down an imagined passage behind the back wall
          vec3 D = normalize(vL - vE); D.z = min(D.z, -.05);
          vec2 ctr = vec2(0., 2.2), p = (vL.xy - ctr)/2.9, dd = D.xy/2.9;
          float A = max(dot(dd, dd), 1e-5), B = dot(p, dd), Cc = min(dot(p, p) - 1., 0.);
          float t = min((-B + sqrt(max(B*B - A*Cc, 0.)))/A, 60.);
          float tf = D.y < -1e-3 ? (vL.y)/-D.y : 1e3;
          bool fl = tf < t; t = min(t, tf);
          vec3 hp = vL + D*t; float depth = d - D.z*t;
          vec2 q = fl ? vec2(hp.x, depth) : vec2(atan(hp.y - 2.2, hp.x + 1e-4)*2.9, depth);
          c = wallC(depth, q);
          if (fl) c *= .8;
          else c *= mix(.7, 1., smoothstep(0., .12, abs(fract(depth/4.5) - .5)));
          vec2 far = vL.xy + D.xy*(24./-D.z) - vec2(1., 2.);
          float gl = exp(-dot(far, far)*.25)*(.85 + .15*sin(uTime*1.2));
          c += vec3(.08, .22, .6)*gl;
        } else {
          c = wallC(d, vL.y < .1 ? vec2(vL.x, d) : vec2(atan(vL.y - 2.2, vL.x + 1e-4)*2.9, d));
          if (vT < 0.) a = smoothstep(-.4, 0., vT);
        }
        if (a < .02) discard;
        gl_FragColor = vec4(hdFog(hdDim(c), vW), a);
      }`,
  }));
}

export function buildCave(X) {
  const cv = X.G.CAVES.east, y0 = X.h(cv.x, cv.z), c = Math.cos(cv.ry), s = Math.sin(cv.ry), Rk = X.rocks, R = Rk.R;
  const W = (a, b) => [cv.x + a * c + b * s, cv.z - a * s + b * c];
  const rock = 0xa69e96;

  // ---------- cliff ----------
  Rk.setFrame(cv.x, y0, cv.z, cv.ry);
  for (const sd of [-1, 1]) {
    Rk.column(sd * 5.6, -0.4, -1, 8.5, 2.3, { col: rock, ry: 0.4 });
    Rk.column(sd * 8.8, -0.8, -1, 11 + R() * 2, 2.8, { col: rock });
    Rk.column(sd * 12.5, -0.5, -1, 13 + R() * 3, 3.2, { col: rock });
    Rk.column(sd * 16, 1.5, -1, 16 + R() * 4, 3.6, { col: rock });
    Rk.column(sd * 6.5, -4.5, 6, 15 + R() * 2, 3.2, { col: rock });
    Rk.column(sd * 11.5, -5, 8, 19 + R() * 3, 3.6, { col: rock });
    Rk.add(sd * 7.3, 0.7, 2.2, 1.5, 1.3, 1.2, { col: rock });
    Rk.add(sd * 10.8, 1.2, 2.4, 2.2, 2.0, 1.6, { col: rock });
    Rk.add(sd * 13.5, 1.5, 4.2, 2.0, 2.4, 1.8, { col: rock });
  }
  // mass over the mouth
  Rk.add(0, 8.4, -1.6, 5.6, 3.0, 2.6, { ry: 0, col: rock, tilt: 0.03, column: true });
  Rk.add(0, 6.6, -0.2, 4.2, 1.6, 1.6, { ry: 0, col: rock, tilt: 0.02, column: true, moss: 0.3 });
  Rk.column(0.5, -5.5, 8, 17, 4, { col: rock });
  Rk.column(-3, -9, 12, 24, 4.5, { col: rock, bed: 6 });
  Rk.setFrame(0, 0, 0, 0);

  const T = tunnel(); T.position.set(cv.x, y0, cv.z); T.rotation.y = cv.ry; T.updateMatrixWorld();
  T.material.uniforms.uInv.value.copy(T.matrixWorld).invert(); T.renderOrder = -2; X.obj(T, 300);

  X.site.chunk(cv.x, y0, cv.z, cv.ry, (Cc) => {
    const { K } = Cc, stones = [0xc4bcae, 0xb6aea4, 0xcec4b2, 0xaea8a4], wood = 0x8a5a38, dark = 0x6a4430;
    // dressed voussoirs
    const n = 11, r0 = HW, r1 = HW + 1.0;
    const ap = (a, r) => [Math.cos(a) * r, SPRING + Math.sin(a) * r * 0.9];
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI + 0.008, a1 = ((i + 1) / n) * Math.PI - 0.008, key = i === 5, ro = r1 + (key ? 0.45 : K.rnd(-0.05, 0.12));
      K.mat(key ? 0xd8ccb4 : K.vary(K.pick(stones), 0.05), 'stone');
      K.extrude([ap(a0, r0), ap(a0, ro), ap((a0 + a1) / 2, ro), ap(a1, ro), ap(a1, r0), ap((a0 + a1) / 2, r0)], -0.5, FRONT + 0.35 + (key ? 0.2 : K.rnd(0, 0.08)), { b: 0.07 });
    }
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const w = i % 2 ? 1.0 : 1.25;
        K.mat(K.vary(K.pick(stones), 0.05), 'stone'); K.box(sd * (HW + w / 2), -0.2 + 0.34 + i * 0.675, 0.9, w, 0.66, 2.9 + (i % 2) * 0.1, { b: 0.07, ao: i ? 0 : 0.25 });
      }
      K.mat(0xd8ccb4, 'stone'); K.box(sd * (HW + 0.6), SPRING, 1.0, 1.5, 0.25, 3.2, { b: 0.05 });
      // lantern on an iron bracket
      K.mat(0x3d4350, 'plain', FX.gloss);
      K.tube(curve([[sd * (HW + 0.6), 3.0, FRONT + 0.3], [sd * (HW + 0.6), 3.4, FRONT + 0.8], [sd * (HW + 0.6), 3.25, FRONT + 1.2]], 6), 0.035, 5);
      lantern(K, sd * (HW + 0.6), 2.9, FRONT + 1.2, 1.5);
    }
    // crescent moon on the keystone
    const cr = [];
    for (let i = 0; i <= 16; i++) { const a = 0.75 + (i / 16) * 4.78; cr.push([Math.cos(a) * 0.42, Math.sin(a) * 0.42]); }
    for (let i = 15; i >= 1; i--) { const a = 1.15 + (i / 16) * 3.98; cr.push([0.2 + Math.cos(a) * 0.34, Math.sin(a) * 0.34]); }
    K.push(0, SPRING + (HW + 0.7) * 0.9, FRONT + 0.55, 0, 0, 0.5); K.mat(0xd8a838, 'plain', FX.glow); K.extrude(cr, 0, 0.1, { b: 0.03 }); K.pop();

    // timber sets receding inside
    for (const [z, k] of [[0.3, 0.45]]) {
      K.mat(mul(dark, k), 'wood');
      for (const sd of [-1, 1]) { K.beam([sd * 2.45, -0.2, z], [sd * 2.25, 3.4, z], 0.3, 0.3, { b: 0 }); K.beam([sd * 2.3, 2.7, z], [sd * 1.6, 3.4, z], 0.18, 0.18, { b: 0 }); }
      K.box(0, 3.5, z, 5.0, 0.32, 0.32, { b: 0 });
    }
    crystals(K, -2.1, 0, -0.3, 0.9); crystals(K, 2.1, 0, 1.0, 0.7, 0x5a50d0);

    // name board on posts beside the mouth
    K.push(-7.2, 0, 5.2, 0.5);
    K.mat(wood, 'wood'); for (const sd of [-1, 1]) K.box(sd * 1.5, 1.3, 0, 0.24, 3.2, 0.24, { b: 0.04, ao: 0.3 });
    K.mat(dark, 'wood'); K.box(0, 2.1, 0, 3.0, 1.0, 0.16, { b: 0.05 });
    Cc.label('MT. MOON', 0, 2.1, 0.09, 2.8, 0.8, { bg: '#34405e', fg: '#f4ecd8', edge: '#e8c060' });
    K.mat(0x4a5a80, 'wood'); for (const sd of [-1, 1]) K.rbox(0, 3.0, sd * 0.28, 3.8, 0.1, 0.7, sd * 0.5, 0, 0, { b: 0.03 });
    K.pop();
    Cc.rect(-7.2, 5.2, 1.7, 0.3, 0.5);

    // crystals breaking out of the rock
    crystals(K, 4.9, 0, 2.6, 1.1); Cc.circ(4.9, 2.6, 0.5);
    crystals(K, -9.0, 0, 2.4, 1.3); crystals(K, 9.2, 0, 3.0, 1.0, 0x5a50d0);
    crystals(K, -5.6, 8.2, 0.2, 1.5); crystals(K, 5.8, 8.2, 0.0, 1.2, 0x5a50d0); crystals(K, 1.5, 10.6, -1.0, 1.8);

    // miners' clutter
    K.push(6.6, 0, 4.4, 0.3); crate(K, 0.9); K.push(0.05, 0.9, 0, 0.5); crate(K, 0.6); K.pop(); K.pop();
    K.push(7.9, 0, 4.6); barrel(K); K.pop();
    K.push(6.2, 0, 5.5); barrel(K, 0.8); K.pop();
    Cc.circ(7.0, 4.8, 1.3);
    K.mat(0xb08050, 'wood'); K.rod([5.95, 0, 4.9], [6.15, 1.05, 4.75], 0.03, 0.03, 5);
    K.mat(0x8a909c, 'plain', FX.gloss); K.tube(curve([[6.1, 0.92, 4.35], [6.15, 1.07, 4.75], [6.2, 0.92, 5.15]], 5), (t) => 0.05 * Math.sin(t * 3.14) + 0.01, 5);

    // the face stops short of cv.door (local z = 1.5)
    Cc.rect(0, -4.8, 18, 5.2, 0, 12);
    for (const sd of [-1, 1]) Cc.rect(sd * 10.4, 1.2, 7.7, 1.3, 0, 10);
    Cc.mow(0, 1, 3.2, 2.5);
  }, 500);

  // vines over the arch
  const L = X.leaves;
  for (const [a, y, b, w, h] of [[-3.3, 5.6, FRONT + 0.5, 1.3, 1.8], [3.4, 5.5, FRONT + 0.5, 1.2, 1.5], [-1.9, 6.3, FRONT + 0.5, 1.0, 1.0], [-5.2, 8.6, 1.7, 2.2, 2.8], [5.4, 8.6, 1.7, 2.2, 2.4], [-8.8, 10.5, 1.8, 2.6, 3.5], [8.8, 10.5, 1.8, 2.6, 3]]) {
    const [x, z] = W(a, b); L.hang(x, y0 + y, z, cv.ry, w, h, { col: 0x5a9a44 });
    L.clump(x, y0 + y, z, w * 0.5, 0.35, w * 0.5, { n: 6, size: 0.9 });
  }
  for (let a = -16; a <= 16; a += 4) X.take(...W(a, 1), 5);
  for (const [a, b, k, sc] of [[-11.5, 5, 'fern', 1.3], [10.5, 5, 'fern', 1.3], [-4.4, 3.4, 'rock', 0.6], [11, 7, 'bush', 1.1], [-10.5, 7, 'bush', 0.9]]) X.add(k, ...W(a, b), sc);
  for (const [a, y, b, k, sc] of [[-6.5, 14.5, -4.5, 'pine', 0.8], [7, 14.5, -4.5, 'pine', 0.75], [-2.5, 10.8, -1.2, 'bush', 1.5], [-6.2, 8.4, -1, 'bush', 1.1], [6.2, 8.4, -1.2, 'bush', 1.0]]) X.add(k, ...W(a, b), sc, { y: y0 + y });
}
