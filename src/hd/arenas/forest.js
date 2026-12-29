import * as THREE from 'three';
import { rng, fbm, noise, smooth, lerp, clamp } from '../../core.js';
import { createSky } from '../sky.js';
import { shader, QUALITY } from '../shared.js';
import { LeafGeo, SolidGeo, tube, canopy, surface, V, UP, TAU, dirA, lin, glc, count, at, VIEW, worn, arenaField, ground, leafMaterial, barkMaterial, mesh, planter, assemble, halos } from './wild/kit.js';
import { godRays, fireflies, motes, mist, fallingLeaves } from './wild/fx.js';
import { glowMaterial, mushroom, shelf, pod, bulb } from './wild/glow.js';
import { giant, vines, log } from './wild/trees.js';

// Forest battle arena: an enchanted clearing beneath old-growth giants. See ./index.js for the contract.

const [HX, HZ] = at(34, 0); // the elder tree
const SUN = new THREE.Vector3(0.62, 0.78, -0.3).normalize();
const TEAL = 0x2fe0c8, BLUE = 0x4a8cff, VIOLET = 0xb070ff;

function height(x, z) {
  const r = Math.hypot(x, z), n = fbm(x * 0.04 + 3, z * 0.04, 3);
  let h = smooth(17, 60, r) * (3 + n * 9) + (fbm(x * 0.12, z * 0.12, 2) - 0.5) * 1.6 * smooth(15.5, 22, r);
  const dh = Math.hypot(x - HX, z - HZ);
  h = lerp(h, 0.8, smooth(16, 7, dh)) * smooth(15.5, 19, r);
  return h;
}

// The elder: a colossal fluted trunk whose roots part around a glowing hollow.
function elder(W, L, G, R, glowList) {
  const y0 = height(HX, HZ), o = V(HX, y0, HZ), face = V(-HX, 0, -HZ).normalize(), side = V(-face.z, 0, face.x);
  const P = (f, s, y) => o.clone().addScaledVector(face, f).addScaledVector(side, s).add(V(0, y, 0));
  const col = lin(0x8a7060);
  const sway = (p) => 0.3 * Math.pow(clamp((p.y - 14) / 26, 0, 1.2), 2);
  const attr = (t, p, n, m = 1) => [sway(p), lerp(1, 0.7, smooth(14, 22, p.y)) * clamp(0.95 + (m - 1) * 0.7, 0.8, 1.05), 0.45, 0.8 * smooth(12, 2, p.y)];
  const opt = (seg, sides) => ({ seg, sides, col, attr, seed: R(), uvScale: 0.45, shape: (t, a) => 1 + 0.1 * Math.sin(a * 5 + t * 6) });
  const core = (y) => 3.6 + 2.6 * Math.exp(-Math.max(y, -1) / 4);
  // hollow mask in (angle from front, height)
  const hollow = (a, y) => { const w = 0.62 * Math.sqrt(Math.max(0, 1 - (Math.max(y, 0) / 8.5) ** 2)); return w <= 0 ? 0 : smooth(w + 0.12, w - 0.1, Math.abs(a)); };
  const ang = (u) => (u - 0.5) * TAU;
  surface(W, 72, 36, (u, v) => {
    const a = ang(u), y = lerp(-3, 28, v), h = hollow(a, y);
    const flute = 1 + (0.07 + 0.12 * smooth(10, 0, y)) * Math.sin(a * 9 + y * 0.12) * (1 - h);
    const r = core(y) * flute * (1 - 0.62 * h) * lerp(1, 0.6, smooth(20, 28, y));
    return P(Math.cos(a) * r, Math.sin(a) * r, y);
  }, (p, n, u, v) => { const a = ang(u), y = p.y - y0, h = hollow(a, y); return [col, [0, lerp(1, 0.3, h) * lerp(1, 0.7, smooth(14, 22, y)), 0.45 * (1 - h), 0.8 * smooth(12, 2, y) * (1 - h)], [u * 10, y / 5]]; }, { wrap: true });
  // lip of the arch
  for (const sg of [-1, 1]) {
    const pts = [];
    for (const [k, y] of [[1.9, -1], [1.45, 0.6], [1.12, 2.5], [1.0, 5], [0.75, 7.3], [0.3, 9], [-0.15, 11.5], [-0.5, 16]]) {
      const a = sg * 0.72 * k, r = core(y) * (y < 1 ? 1 + (1 - y) * 0.25 : 0.98);
      pts.push(P(Math.cos(a) * r, Math.sin(a) * r, y));
    }
    tube(W, pts, (t) => lerp(1.5, 0.7, t), opt(24, 12));
  }
  // buttress roots and twisting strands
  for (let i = 0; i < 8; i++) {
    const a = 1.25 + (i / 7) * (TAU - 2.5) + (R() - 0.5) * 0.2, th = 1.1 + R() * 0.4, len = 11 + R() * 4;
    const Q = (d, da, y) => { const p = P(Math.cos(a + da) * d, Math.sin(a + da) * d, 0); p.y = height(p.x, p.z) + y; return p; };
    const S2 = (y, da, k = 0.92) => P(Math.cos(a + da) * core(y) * k, Math.sin(a + da) * core(y) * k, y);
    tube(W, [Q(len, 0.2, -1.2), Q(len * 0.8, 0.15, 0), Q(core(1) + 1.5, 0.05, 0.8), S2(3.5, 0), S2(8, 0.25), S2(13, 0.55), S2(18, 0.8), S2(22, 0.9, 1.3)],
      (t) => th * (0.2 + 0.9 * Math.sin(Math.PI * clamp(t * 0.9 + 0.04, 0, 1)) ** 0.6), opt(30, 10));
  }
  // low roots reaching toward the clearing
  for (const sg of [-1, 1]) {
    const Q = (f, s, y) => { const p = P(f, s * sg, 0); p.y = height(p.x, p.z) + y; return p; };
    tube(W, [Q(4, 5, 2), Q(6.5, 6.5, 0.8), Q(9, 7, 0.1), Q(11.5, 9.5, -0.1), Q(13, 12, -1)], (t) => lerp(1.3, 0.2, t), opt(16, 10));
  }
  // limbs and crown
  const lobes = [], hang = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3, d = dirA(a), st = P(-0.3, 0, 13 + (i % 3) * 2.5), sp = 13 + R() * 4;
    const end = st.clone().addScaledVector(d, sp).add(V(0, 5 + R() * 4, 0)), mid = st.clone().lerp(end, 0.5).add(V(0, -1.5, 0));
    tube(W, [st, mid, end], (t) => lerp(1.8, 0.4, t), opt(10, 10));
    hang.push(mid.clone().lerp(end, 0.4), end.clone().lerp(mid, 0.15));
    lobes.push({ c: end.clone().add(V(0, 1.5, 0)), r: V(7, 4.2, 7) }, { c: mid.clone().add(V(0, 4, 0)), r: V(6, 3.6, 6) });
  }
  lobes.push({ c: P(0, 0, 30), r: V(10, 5, 10) });
  L.pal = 2; canopy(L, lobes, R, { size: 3.6, density: 0.8, sway, minY: -0.95, aoMin: 0.5 });

  // luminous lining of the hollow
  surface(G, 16, 12, (u, v) => {
    const y = lerp(-0.5, 8.3, v), w = 0.6 * Math.sqrt(Math.max(0.0004, 1 - (Math.max(y, 0) / 8.5) ** 2)), a = (u - 0.5) * 2 * w * 0.95, r = core(y) * 0.42 + 0.1;
    return P(Math.cos(a) * r, Math.sin(a) * r, y);
  }, (p, n, u, v) => { const k = Math.max(0, 1 - Math.hypot((u - 0.5) * 2, (v - 0.3) * 1.6)); return [lin(0x30d8d0), [0.1 + 0.9 * k * k, 0, 0.2, 0], [u, v]]; });
  const caps = [[3.6, 0.2, 4.2, 1.9, TEAL, 0x2a60d8], [4.4, 1.9, 2.5, 1.2, BLUE, 0x7040d0], [4.3, -1.9, 3.0, 1.3, TEAL, 0x3050c8], [5.6, -0.8, 1.3, 0.7, VIOLET, 0x6030c0], [5.8, 1.0, 1.0, 0.55, TEAL, BLUE], [5.4, 2.8, 1.1, 0.55, VIOLET, 0x6030c0], [6.2, -2.6, 0.8, 0.45, BLUE, 0x7040d0]];
  for (const [f, s, h, r, c, c2] of caps) {
    const p = P(f, s, -0.1), lean = side.clone().multiplyScalar(s * 0.2).addScaledVector(face, 0.6);
    const c3 = mushroom(G, R, p, { h, r, col: c, col2: c2, glow: 1.2, lean, seg: 24, bell: 0.65 });
    const k = new THREE.Color(c); glowList.push([c3.x, c3.y, c3.z, r * 3, k.r * 0.35, k.g * 0.35, k.b * 0.35, R() * 6]);
  }
  const heart = P(4, 0, 3.5); glowList.push([heart.x, heart.y, heart.z, 9, 0.02, 0.16, 0.18, 0]);
  for (let i = 0; i < 10; i++) {
    const sg = i % 2 ? 1 : -1, y = 2.5 + (i >> 1) * 1.5 + R(), a = sg * (1.05 + R() * 0.35 - (i >> 1) * 0.05), r = core(y) * 1.02;
    shelf(G, R, P(Math.cos(a) * r, Math.sin(a) * r, y), face.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).normalize(), 0.6 + R() * 0.6, sg > 0 ? 0xffb050 : TEAL, 1.0);
  }
  return { hang, heart, P, face };
}

// Invisible canopy that only casts shade, with openings over the clearing and where rays land.
function canopyShade(holes) {
  const H = 32, R = rng(5), pos = [], ox = (SUN.x / SUN.y) * H, oz = (SUN.z / SUN.y) * H;
  const blob = (x, z, r) => {
    const n = 9, cx = x + ox, cz = z + oz;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; pos.push(cx, H, cz, cx + Math.cos(a) * r, H, cz + Math.sin(a) * r, cx + Math.cos(b) * r, H, cz + Math.sin(b) * r); }
  };
  for (let x = -75; x <= 75; x += 3) for (let z = -75; z <= 75; z += 3) {
    const px = x + (R() - 0.5) * 2.5, pz = z + (R() - 0.5) * 2.5, n = fbm(px * 0.13, pz * 0.13, 2);
    const r = Math.hypot(px, pz * 0.8) + (n - 0.5) * 14;
    if (r < 12 || (r < 17 && R() < 0.45)) continue;
    if (n > 0.66) continue;
    if (holes.some((h) => Math.hypot(px - h.x, pz - h.z) < h.w + 2.2)) continue;
    blob(px, pz, r < 17 ? 1.4 + R() : 2.6 + R() * 0.8);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
  m.castShadow = true; m.material.shadowSide = THREE.DoubleSide; m.name = 'canopy-shade'; m.frustumCulled = false;
  return m;
}

// Painted wall of distant trunks closing off the woods.
function deepWood() {
  const g = new THREE.CylinderGeometry(95, 95, 90, 64, 1, true).translate(0, 30, 0);
  const m = new THREE.Mesh(g, shader({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vW;
      void main(){
        float a = atan(vW.z, vW.x)/6.2832+.5, y = vW.y;
        vec3 c = uFogCol*mix(1.15,.8,smoothstep(0.,40.,y));
        for (int i=0;i<3;i++){
          float fi = float(i), cells = 70.-fi*18.;
          float u = a*cells + fi*.37, id = mod(floor(u),cells), h = hdHash(vec2(id,fi));
          float w = .1+.16*h, cx = .5+(fract(h*7.1)-.5)*.4 + (y-10.)*.004*(h-.5);
          float tr = 1.-smoothstep(w,w+.03,abs(fract(u)-cx));
          c = mix(c, mix(uFogCol, ${glc(0x1e4a44)}, .25+fi*.18), tr*step(.2,fract(h*3.3)));
        }
        float leaf = texture2D(uNoise, vec2(a*12., y/50.)).b*.5 + texture2D(uNoise, vec2(a*6., y/80.)).r*.6;
        c = mix(c, mix(uFogCol, ${glc(0x1c4a40)}, .55), smoothstep(.55,.7,leaf + (y-22.)*.03 + (6.-y)*.0));
        c = mix(c, mix(uFogCol, ${glc(0x1c4a40)}, .5), smoothstep(8.,2.,y + leaf*6.));
        gl_FragColor = vec4(hdDim(hdFog(c, vW)*.5+c*.5), 1.);
      }`,
  }));
  m.name = 'deep-wood';
  return m;
}

export function build(A) {
  const S = A.scene, R = rng(2024);
  const sky = createSky(S, { far: 80, env: {
    sunDir: SUN.toArray(), sunColor: 0xffeec0, sunPower: 3.1, ambSky: [0.25, 0.38, 0.5], ambGround: [0.2, 0.25, 0.22],
    zenith: 0x6aa8a0, horizon: 0x9cc8a8, fog: 0x5c9c94, fogDensity: 0.0125, cloudShadow: 0, wind: 0.6,
    charFill: [0.16, 0.17, 0.16], bloom: 1.3, vignette: 0.12, shafts: 1.2,
  } });
  const F = arenaField({ x0: -80, z0: -80, w: 160, d: 160, step: 0.8, biome: { forest: 1 }, height, mask: (x, z, o) => {
    const r = Math.hypot(x, z);
    o.path = r < 14 ? worn(x, z) : 0;
    o.ao = lerp(1, 0.6, smooth(24, 50, r));
    o.grass = r > 62 ? 0 : 1 - smooth(0.15, 0.6, o.path);
    o.tall = r > 16 && r < 45 ? smooth(0.56, 0.7, fbm(x * 0.09 + 20, z * 0.09, 2)) * smooth(16, 20, r) * smooth(8, 14, Math.hypot(x - HX, z - HZ)) : 0;
  } });
  const { terrain, grass } = ground(F, 'forest', `c = mix(c*vec3(.72,.68,.68), c*vec3(.7,.9,.92), green);`);

  const W = new SolidGeo(), L = new LeafGeo(), G = new SolidGeo(), Wf = new SolidGeo(), Lf = new LeafGeo();
  const glowList = [], flies = [], spores = [];
  const P = planter(F, 12, (kind) => kind === 'mushroom' || kind === 'log' || kind === 'stump');
  const E = elder(W, L, G, R, glowList);
  P.take(HX, HZ, 13);

  const cluster = (x, z, s, c = TEAL, c2 = 0x2a60d8, n = 5) => {
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = i ? (0.4 + R() * 0.7) * s : 0, k = i ? 0.35 + R() * 0.45 : 1, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      const top = mushroom(G, R, V(px, F.height(px, pz), pz), { h: 1.3 * s * k, r: 0.62 * s * k, col: c, col2: c2, lean: dirA(a).multiplyScalar(0.35 * s * k * (i ? 1 : 0.3)), seg: s * k > 1 ? 18 : 10, bell: 0.5 + R() * 0.4 });
      if (!i) { const q = new THREE.Color(c); glowList.push([top.x, top.y, top.z, 2.6 * s, q.r * 0.35, q.g * 0.35, q.b * 0.35, R() * 6]); }
    }
    P.take(x, z, s);
  };
  const hangFrom = (pts, n, pods) => {
    for (let i = 0; i < n; i++) {
      const p = pts[(R() * pts.length) | 0].clone().add(V((R() - 0.5) * 3, 0.5, (R() - 0.5) * 3)), f = V(-p.x, 0, -p.z).normalize();
      vines(L, R, p, 3 + R() * 2, 4 + R() * 5, f, 1 + (i % 2));
    }
    for (let i = 0; i < pods; i++) {
      const p = pts[(i * 3 + 1) % pts.length].clone().add(V((R() - 0.5) * 4, 0, (R() - 0.5) * 4));
      const len = clamp(p.y - (7 + R() * 5), 2, 12), c = i % 3 === 2 ? 0xffc860 : 0x60f0d0;
      const e = pod(G, R, p, len, 0.16 + R() * 0.1, c); const q = new THREE.Color(c);
      glowList.push([e.x, e.y, e.z, 1.6, q.r * 0.4, q.g * 0.4, q.b * 0.4, R() * 6]);
    }
  };
  hangFrom(E.hang.filter((p) => Math.hypot(p.x, p.z) < 36), 12, 7);

  // ring of giants
  const ring = [[0.62, 34, 2.6], [-0.66, 33, 2.4], [1.25, 36, 2.8], [-1.3, 34, 2.7], [1.9, 37, 2.5], [-1.95, 36, 2.8], [2.55, 36, 2.6], [3.14, 38, 3.0]];
  ring.forEach(([da, d, r], i) => {
    const a = VIEW + da, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const t = giant(W, L, R, x, F.height(x, z), z, { H: 40, r, fork: 0.45, ground: F.height, spread: 11, lean: V(-x, 0, -z).normalize().multiplyScalar(2), pal: 1 + (i % 3), glow: i < 2 ? 0.6 : 0, low: [[a + Math.PI + (da > 0 ? 0.9 : -0.9), 8.5 + R() * 2, 9], [a + Math.PI - (da > 0 ? 0.7 : -0.7), 12 + R() * 2, 8]] });
    P.take(x, z, r * 3);
    hangFrom(t.hang.filter((p) => Math.hypot(p.x, p.z) < d), 5, i < 4 ? 3 : 1);
    const inw = V(-x, 0, -z).normalize();
    for (let k = 0; k < 4; k++) { const dd = inw.clone().applyAxisAngle(UP, (R() - 0.5) * 1.6), y = 1.5 + R() * 4; shelf(G, R, V(x, F.height(x, z) + y, z).addScaledVector(dd, r * 1.05), dd, 0.45 + R() * 0.4, i % 2 ? 0xffb050 : TEAL, 0.8); }
    flies.push([x + inw.x * 8, F.height(x, z) + 0.5, z + inw.z * 8, 6, count(10)]);
  });
  // deeper ranks
  for (let i = 0, n = 0; i < 400 && n < count(46, 26); i++) {
    const a = R() * TAU, d = 46 + R() * 34, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!P.free(x, z, 4)) continue; P.take(x, z, 4); n++;
    const near = d < 60;
    giant(near ? W : Wf, near ? L : Lf, R, x, F.height(x, z), z, { H: 38 + R() * 10, r: 1.6 + R() * 1.3, fork: 0.5, lod: near ? 1 : 2, ground: F.height, spread: 10, pal: 1 + (n % 3), limbs: 4 });
  }
  // mid-storey foliage filling the gaps between trunks
  for (let i = 0; i < 30; i++) {
    const a = VIEW + (i / 30) * TAU + R() * 0.1, d = 50 + R() * 14, x = Math.cos(a) * d, z = Math.sin(a) * d, y = F.height(x, z);
    const hy = i % 3 ? 2.5 : 11 + R() * 5, rr = 5 + R() * 3;
    L.pal = 4;
    canopy(L, [{ c: V(x, y + hy, z), r: V(rr, rr * 0.65, rr) }, { c: V(x - Math.sin(a) * rr, y + hy - 1.5, z + Math.cos(a) * rr), r: V(rr * 0.8, rr * 0.55, rr * 0.8) }], R, { size: 3.4, density: 0.7, sway: () => 0.15, far: true, aoMin: 0.5, bias: -0.1 });
  }
  // canopy roof overhead, leaving a gap for the sun
  const roof = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, d = 8 + (i / 26) * 26, x = Math.cos(a) * d + 6, z = Math.sin(a) * d - 3;
    if (Math.hypot(x - 14, z + 7) < 11) continue;
    roof.push({ c: V(x, 27 + R() * 5, z), r: V(7, 3, 7), pal: 1 + (i % 3) });
  }
  canopy(L, roof, R, { size: 4, density: 0.6, sway: () => 0.25, minY: -1, aoMin: 0.55, sprigs: false });

  // hero mushroom groves
  const groves = [[21, -15, 2.0, TEAL, 0x2a60d8], [24, 14, 1.7, VIOLET, 0x6030c0], [26, -11, 1.0, BLUE, 0x7040d0], [8, -24, 2.0, BLUE, 0x7040d0], [-10, -23, 2.0, TEAL, 0x2a60d8], [14, 24, 1.8, TEAL, 0x2a60d8], [-26, -8, 2.4, VIOLET, 0x6030c0], [-22, 16, 2.0, BLUE, 0x7040d0], [-4, 27, 1.8, VIOLET, 0x6030c0]];
  for (const [f, s, k, c, c2] of groves) { const [x, z] = at(f, s); cluster(x, z, k, c, c2, 7); spores.push([x, F.height(x, z) + 0.5, z, 2.5, count(16)]); flies.push([x, F.height(x, z) + 0.4, z, 4, count(8)]); }
  for (let i = 0, n = 0; i < 300 && n < count(26, 12); i++) {
    const a = R() * TAU, d = 17 + R() * 14, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!P.free(x, z, 1)) continue; n++;
    const [c, c2] = [[TEAL, 0x2a60d8], [BLUE, 0x7040d0], [VIOLET, 0x6030c0]][n % 3];
    cluster(x, z, 0.5 + R() * 0.5, c, c2, 4);
  }
  // fallen logs
  for (const [f0, s0, f1, s1, r] of [[20, 15, 26, 24, 1.3], [2, -27, -8, -30, 1.5], [-27, 4, -30, -6, 1.2]]) {
    const [x0, z0] = at(f0, s0), [x1, z1] = at(f1, s1), a = V(x0, F.height(x0, z0) + r * 0.6, z0), b = V(x1, F.height(x1, z1) + r * 0.5, z1);
    log(W, R, a, b, r);
    for (let i = 0; i <= 6; i++) { const p = a.clone().lerp(b, i / 6); P.take(p.x, p.z, r + 0.5); if (i % 2) mushroom(G, R, p.add(V(0, r * 0.75, 0)), { h: 0.5 + R() * 0.4, r: 0.3 + R() * 0.15, col: TEAL, seg: 10 }); }
  }
  // glowing bulbs in drifts around the edge
  for (let i = 0; i < count(22, 10); i++) {
    const a = R() * TAU, d = 15 + R() * 10, cx = Math.cos(a) * d, cz = Math.sin(a) * d, c = [TEAL, BLUE, 0xd0f080][i % 3];
    for (let k = 0; k < 6; k++) { const x = cx + (R() - 0.5) * 3, z = cz + (R() - 0.5) * 3; bulb(G, R, V(x, F.height(x, z), z), 0.35 + R() * 0.45, c, 1.6); }
  }

  // shared undergrowth
  for (let i = 0; i < 1400; i++) {
    const a = R() * TAU, d = 14 + R() * 36, x = Math.cos(a) * d, z = Math.sin(a) * d, q = R();
    if (d > 38 && q < 0.07 && P.free(x, z, 3)) { P.take(x, z, 3); P.add(q < 0.035 ? 'canopy' : 'ancient', x, z, 1.2 + R() * 0.5, { h: 11 }); }
    else if (d > 22 && d < 46 && q < 0.4 && P.free(x, z, 1.4)) { P.take(x, z, 1.4); P.add(q < 0.33 ? 'bush' : q < 0.37 ? 'boulder' : 'stump', x, z, 1.1 + R() * 1.0 + (d > 30 ? 0.8 : 0)); }
    else if (d > 16 && d < 34 && q < 0.62 && fbm(x * 0.12, z * 0.12, 2) > 0.42) P.add(q < 0.6 ? 'fern' : 'mushroom', x, z, 1.1 + R() * 1.0);
    else if (d < 22 && q > 0.85 && fbm(x * 0.15 + 5, z * 0.15, 2) > 0.55) P.add('flowers', x, z, 1, { tint: q > 0.93 ? 3 : 0 });
  }
  for (const [f, s] of [[24, 20], [16, -20], [-14, -28]]) { const [x, z] = at(f, s); P.add('log', x, z, 1.2); }

  // light shafts
  const rays = [[24, 8, 3.2, 1.3], [20, -8, 2.4, 1.1], [30, 20, 3.5, 1.2], [12, -20, 3, 1.1], [36, -22, 4, 1.2], [4, -2, 4.5, 0.25], [-6, -22, 3, 1], [40, 4, 4, 1], [10, 24, 3, 1], [-20, -14, 3, 1], [-24, 12, 3, 1], [26, -2, 1.6, 1.2], [16, 16, 1.5, 1]]
    .map(([f, s, w, k]) => { const [x, z] = at(f, s); return { x, y: F.height(x, z), z, w, k, len: 48 }; });

  flies.push([E.heart.x, 0.5, E.heart.z, 8, count(30)], [0, 0.6, 0, 16, count(26)]);
  spores.push([E.heart.x, 1, E.heart.z, 4, count(50)]);
  const fogCards = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + R() * 0.2, d = 30 + R() * 22, x = Math.cos(a) * d, z = Math.sin(a) * d; fogCards.push([x, F.height(x, z) + 1.5, z, 14, 4.5, 0.22]); }

  const pals = [[0x123f48, 0x1f6450, 0x3f8a44, 0x8cc050], [0x14444a, 0x256c48, 0x4c9440, 0xa4cc50], [0x163e50, 0x1e5e58, 0x34804e, 0x78b858], [0x0f3440, 0x164a4a, 0x24664c, 0x4a8a50]];
  const leaf = leafMaterial(pals, { offset: 3, shadow: 0.5 }), bark = barkMaterial({ veins: [0.08, 1.0, 0.9], lift: 0.45 });
  const heartLight = new THREE.PointLight(0x40e8d8, 40, 22, 1.6); heartLight.position.copy(E.P(8, 0, 4));

  const [ix, iz] = at(14, 12), [jx, jz] = at(4, 15), [kx, kz] = at(-6, 13);
  return assemble(A, {
    sky, F, terrain, dust: 0x7a7a58,
    parts: [grass, P.build()],
    objects: [mesh(W.build(), bark, { name: 'giants', cast: false }), mesh(L.build(), leaf, { name: 'canopy', cast: false }), mesh(Wf.build(), bark, { cast: false }), mesh(Lf.build(), leaf, { cast: false, receive: false }),
      mesh(G.build(), glowMaterial(), { cast: false, name: 'glowcaps' }), canopyShade(rays), deepWood(), heartLight,
      godRays(rays, SUN, [0.15, 0.13, 0.06]), fireflies(flies), motes(spores, [0.3, 1.8, 1.6]), halos(glowList), mist(fogCards, [0.3, 0.5, 0.45]),
      fallingLeaves(F, count(40), [0x6aa040, 0x9ab848, 0x4a8a48], { maple: false, size: 0.09, drift: 4 })],
    focus: V(E.heart.x, 4, E.heart.z),
    intro: { pos: [[ix, 9, iz], [jx, 7, jz], [kx, 4.5, kz], [8.5, 2.8, 11]], look: [[HX, 8, HZ], [HX * 0.6, 4.5, HZ * 0.6], [-3, 1.8, -8], [-0.5, 1.3, -1.5]] },
  });
}
