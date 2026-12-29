import * as THREE from 'three';
import { rng, fbm, smooth, lerp, clamp } from '../../core.js';
import { createSky } from '../sky.js';
import { shader } from '../shared.js';
import { Leaves, SolidGeo, tube, canopy, surface, V, UP, TAU, dirA, lin, glc, count, at, at3, toView, VIEW, clearance, worn, arenaField, ground, leafMaterial, barkMaterial, mesh, planter, hasKind, assemble, halos, T } from './wild/kit.js';
import { godRays, pools, fireflies, motes, mist, fallingLeaves } from './wild/fx.js';
import { glowMaterial, mushroom, shelf, lanternBud, bulb } from './wild/glow.js';
import { giant, fin, vines, log, fern } from './wild/trees.js';

// Forest battle arena: an enchanted clearing beneath old-growth giants. See ./index.js for the contract.

const HF = 31;
const [HX, HZ] = at(HF, 0); // the elder tree
const SUN = (() => { const [x, z] = at(0.45, 0.75); return new THREE.Vector3(x, 0.95, z).normalize(); })();
const CAPS = { teal: [0x50f0d8, 0x1c78c8], blue: [0x70b0ff, 0x5040d0], violet: [0xe090ff, 0x7040c8], gold: [0xffd070, 0xe07030] };

function height(x, z) {
  const r = Math.hypot(x, z), c = clearance(x, z), n = fbm(x * 0.04 + 3, z * 0.04, 3);
  let h = smooth(c, c + 40, r) * (3 + n * 10) + (fbm(x * 0.12, z * 0.12, 2) - 0.4) * 1.8 * smooth(c, c + 6, r);
  // a low mound carries the elder
  const dh = Math.hypot(x - HX, z - HZ);
  h = lerp(h, 1.2 + smooth(14, 4, dh) * 0.8, smooth(20, 10, dh));
  return h * smooth(15.5, 19, r);
}

// The elder: a colossal twisted trunk whose roots part around a glowing hollow.
function elder(W, L, G, R, halo) {
  const y0 = height(HX, HZ) - 0.3, o = V(HX, y0, HZ), face = V(-HX, 0, -HZ).normalize(), side = V(-face.z, 0, face.x);
  const P = (f, s, y) => o.clone().addScaledVector(face, f).addScaledVector(side, s).add(V(0, y, 0));
  const D = (a) => face.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
  const Q = (a, r, y) => o.clone().addScaledVector(D(a), r).add(V(0, y, 0));
  const col = lin(0x8a7260);
  const sway = (p) => 0.3 * Math.pow(clamp((p.y - 12) / 24, 0, 1.2), 2);
  const attr = (t, p, n, m = 1) => [sway(p), lerp(1, 0.7, smooth(13, 20, p.y)) * clamp(0.95 + (m - 1) * 0.8, 0.75, 1.05), 0.5, smooth(11, 2, p.y - y0)];
  const opt = (seg, sides) => ({ seg, sides, col, attr, seed: R(), uvScale: 0.5, shape: (t, a) => 1 + 0.12 * Math.sin(a * 4 + t * 8) });
  const core = (y) => 4.6 + 2.0 * Math.exp(-Math.max(y, -1) / 5);
  const HH = 9.8, HW = 0.74;
  const hw = (y) => HW * Math.sqrt(Math.max(0, 1 - (Math.max(y - 1, 0) / (HH - 1)) ** 2.2));
  const hollow = (a, y) => { const w = hw(y); return w <= 0 ? 0 : smooth(w + 0.1, w - 0.12, Math.abs(a)); };
  const ang = (u) => (u - 0.5) * TAU;
  const flute = (a, y) => 1 + (0.08 + 0.1 * smooth(12, 0, y)) * Math.sin(a * 9 + y * 0.16) + 0.03 * Math.sin(a * 17 + y * 0.3);
  surface(W, 96, 44, (u, v) => {
    const a = ang(u), y = lerp(-3, 30, v ** 1.3), h = hollow(a, y);
    return Q(a, core(y) * lerp(flute(a, y), 1, h) * (1 - 0.62 * h) * lerp(1, 0.55, smooth(20, 30, y)), y);
  }, (p, n, u, v) => { const a = ang(u), y = p.y - y0, h = hollow(a, y); return [col, [0, lerp(1, 0.15, h) * lerp(1, 0.7, smooth(13, 20, y)), 0.5 * (1 - h), smooth(11, 2, y) * (1 - h)], [u * 12 + y * 0.03, y / 5]]; }, { wrap: true, inside: (u, v) => o.clone().setY(y0 + lerp(-3, 30, v ** 1.3)) });

  // braided lips of the arch that run on as roots and up into the trunk
  for (const sg of [-1, 1]) for (let k = 0; k < 2; k++) {
    const pts = [], off = 0.1 + k * 0.2;
    const g = (a, r, y) => { const p = Q(a, r, 0); p.y = height(p.x, p.z) + y; return p; };
    pts.push(g(sg * (1.15 + k * 0.35), 14 - k * 2, -1), g(sg * (1.12 + k * 0.3), 11.5 - k, 0.0), g(sg * (0.95 + k * 0.25), 9.3 - k * 0.5, 0.5), g(sg * (HW + off + 0.1), core(0) + 1.2, 1.0));
    for (const y of [2.5, 4.5, 6.3, 7.6]) pts.push(Q(sg * (hw(y) + off), core(y), y + k * 0.5));
    pts.push(Q(sg * (0.02 + k * 0.16), core(10.5) * 0.98, 10.4 + k * 0.9), Q(sg * (0.25 + k * 0.3) + 0.3, core(14) * 0.97, 14.5), Q(sg * (0.4 + k * 0.3) + 0.8, core(19) * 0.8, 19.5));
    tube(W, pts, (t) => (k ? 0.75 : 1.05) * (0.3 + 0.8 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.5) * lerp(1, 0.1, smooth(0.85, 1, t)), opt(40, 12));
  }
  // buttresses and twisting strands around the flanks
  for (let i = 0; i < 7; i++) {
    const a = 1.55 + (i / 6) * (TAU - 3.1) + (R() - 0.5) * 0.2, d = D(a), wa = Math.atan2(d.z, d.x);
    fin(W, o, wa, 4.6, 6 + R() * 3, 6 + R() * 3, 1.2, col, attr, { wig: (R() - 0.5) * 0.4, ground: height, seg: 12, sides: 10 });
    const pts = []; for (let k = 0; k <= 6; k++) { const y = 2 + k * 3.3; pts.push(Q(a + k * 0.28, core(y) * (k === 6 || k === 0 ? 0.75 : 0.95), y)); }
    tube(W, pts, (t) => (0.4 + 0.7 * Math.sin(Math.PI * clamp(t, 0.05, 0.95))) * lerp(1, 0.1, smooth(0.8, 1, t)), opt(20, 10));
  }
  // great limbs
  const lobes = [], hang = [];
  const limb = (a, y, sp, rise, th, lr) => {
    const st = Q(a, 1.5, y), m1 = Q(a + 0.1, sp * 0.4, y + rise * 0.55), m2 = Q(a - 0.05, sp * 0.72, y + rise * 0.7), end = Q(a, sp, y + rise);
    const c = tube(W, [st, m1, m2, end], (t) => th * lerp(1, 0.22, t), opt(16, 12));
    for (const t of [0.4, 0.55, 0.7, 0.85]) hang.push(c.getPointAt(t).add(V(0, -th * 0.3, 0)));
    lobes.push({ c: end.clone().add(V(0, 1.4, 0)), r: V(lr, lr * 0.55, lr), pal: 1 }, { c: m2.clone().add(V(0, 2.6, 0)), r: V(lr * 0.85, lr * 0.5, lr * 0.85), pal: 2 });
    for (const s of [-1, 1]) {
      const e2 = Q(a + s * 0.45, sp * (s > 0 ? 1.05 : 0.85), y + rise + (s > 0 ? -0.8 : 2));
      tube(W, [m2, m2.clone().lerp(e2, 0.5).add(V(0, -0.5, 0)), e2], (t) => th * lerp(0.4, 0.12, t), opt(6, 7));
      lobes.push({ c: e2.add(V(0, 0.9, 0)), r: V(lr * 0.7, lr * 0.42, lr * 0.7), pal: s > 0 ? 3 : 1 });
    }
  };
  limb(1.1, 10.5, 16, 3, 1.7, 5.2); limb(-1.05, 11, 16, 3.5, 1.7, 5.2);
  limb(0.5, 14, 12, 4, 1.4, 5.5); limb(-0.55, 15, 12, 4.5, 1.4, 5.5);
  for (let i = 0; i < 4; i++) limb(2 + i * 0.75, 14 + (i % 2) * 3, 14, 6, 1.5, 6);
  lobes.push({ c: P(0, 0, 30), r: V(11, 5.5, 11), pal: 2 });
  canopy(L, lobes, R, { size: 3.4, density: 0.9, sway, minY: -0.95, aoMin: 0.5 });

  // one great cap lights the hollow
  const base = P(4.0, 0, 0); base.y = height(base.x, base.z) - 0.2;
  const great = mushroom(G, R, base, { h: 4.8, r: 2.6, col: 0x40e8d8, col2: 0x1848c0, glow: 1.0, lean: face.clone().multiplyScalar(0.8), seg: 36, cap: 'dome', skirt: true, sway: 0 });
  halo(great, 6.5, 0x30e0d0, 0.35); halo(P(3.5, 0, 4.5), 7, 0x20c0c0, 0.3); halo(P(5, 0, 4), 13, 0x20c0c0, 0.14);
  for (const [f, s, h, r, c, cap] of [[5.0, 3.0, 2.9, 1.1, 'blue', 'bell'], [4.9, -3.1, 3.3, 1.2, 'blue', 'bell'], [6.0, 1.9, 1.5, 0.85, 'violet', 'dome'], [6.1, -1.8, 1.8, 0.95, 'teal', 'dome'], [6.6, 3.6, 1.0, 0.6, 'teal', 'dome'], [6.6, -3.7, 1.2, 0.65, 'violet', 'dome'], [6.8, 0.5, 0.8, 0.5, 'blue', 'dome']]) {
    const p = P(f, s, 0); p.y = height(p.x, p.z) - 0.1;
    const top = mushroom(G, R, p, { h, r, col: CAPS[c][0], col2: CAPS[c][1], glow: 1.0, lean: D(Math.sign(s) * 1.3).multiplyScalar(h * 0.22), seg: 24, cap, skirt: h > 2.5 });
    halo(top, r * 2.6, CAPS[c][0], 0.25);
  }
  // small caps climbing the inner walls
  for (let i = 0; i < 10; i++) { const sg = i % 2 ? 1 : -1, y = 1.5 + (i >> 1) * 1.3 + R() * 0.5, a = sg * (hw(y) - 0.02); shelf(G, R, Q(a, core(y) * 0.72, y), D(a - sg * 1.3), 0.45 + R() * 0.3, i % 3 ? CAPS.teal[0] : CAPS.blue[0], 1.1); }
  for (let i = 0; i < 3; i++) { const a = (i - 1) * 0.28, y = 9.2 - Math.abs(i - 1) * 0.9; lanternBud(G, R, Q(a, core(y) * 0.92, y), i === 1 ? 0.5 : 0.9, 0.2, 0x80c0ff); }
  for (const [sg, c] of [[1, 'gold'], [-1, 'teal']]) for (let i = 0; i < 4; i++) {
    const y = 4 + i * 0.8 + R() * 0.3, a = sg * (1.4 + (i % 2) * 0.2);
    shelf(G, R, Q(a, core(y) * 1.05, y), D(a), 1.0 - i * 0.15, CAPS[c][0], 0.8);
  }
  return { hang, heart: great, P };
}

// Invisible canopy that only casts shade, open over the clearing and where the rays land.
function canopyShade(holes, inner) {
  const H = 30, R = rng(5), pos = [], ox = (SUN.x / SUN.y) * H, oz = (SUN.z / SUN.y) * H;
  for (let x = -70; x <= 70; x += 3.2) for (let z = -70; z <= 70; z += 3.2) {
    const px = x + (R() - 0.5) * 2.5, pz = z + (R() - 0.5) * 2.5, n = fbm(px * 0.13, pz * 0.13, 2);
    const r = Math.hypot(px, pz * 0.85) + (n - 0.5) * 12;
    if (r < inner || (r < inner + 5 && R() < 0.5) || n > 0.64) continue;
    if (holes.some((h) => Math.hypot(px - h.x, pz - h.z) < h.w + 2.4)) continue;
    const rr = r < inner + 5 ? 1.3 + R() : 2.7 + R() * 0.8, cx = px + ox, cz = pz + oz;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, b = ((i + 1) / 8) * TAU; pos.push(cx, H, cz, cx + Math.cos(a) * rr, H, cz + Math.sin(a) * rr, cx + Math.cos(b) * rr, H, cz + Math.sin(b) * rr); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
  m.castShadow = true; m.material.shadowSide = THREE.DoubleSide; m.name = 'canopy-shade'; m.frustumCulled = false;
  return m;
}

// Painted ranks of distant trunks closing off the woods.
function deepWood() {
  const g = new THREE.CylinderGeometry(92, 92, 110, 64, 1, true).translate(0, 40, 0);
  const m = new THREE.Mesh(g, shader({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vW;
      void main(){
        float a = atan(vW.z, vW.x)/6.2832+.5, y = vW.y;
        vec3 d = normalize(vW-cameraPosition);
        float s = pow(max(dot(d,uSunDir),0.),4.);
        vec3 air = uFogCol*(1.05+.5*s) + uSunCol*s*.12;
        vec3 deep = ${glc(0x163c3c)};
        vec3 c = air*mix(1.2,.7,smoothstep(4.,40.,y));
        for (int i=0;i<3;i++){
          float fi = float(i), cells = 80.-fi*22.;
          float u = a*cells + fi*.37, id = mod(floor(u),cells), h = hdHash(vec2(id,fi));
          float w = .1+.18*h + .12*smoothstep(14.,4.,y), cx = .5+(fract(h*7.1)-.5)*.3;
          float tr = (1.-smoothstep(w,w+.04,abs(fract(u)-cx)))*step(.25,fract(h*3.3));
          c = mix(c, mix(air, deep, .2+fi*.17), tr);
        }
        float leaf = texture2D(uNoise, vec2(a*14., y/45.)).b*.5 + texture2D(uNoise, vec2(a*6., y/80.)).r*.6;
        c = mix(c, mix(air, deep, .6), smoothstep(.55,.7,leaf + (y-24.)*.035));
        c = mix(c, mix(air, deep, .55), smoothstep(12.,5.,y + leaf*7.));
        gl_FragColor = vec4(hdDim(mix(hdFog(c, vW), c, .6)), 1.);
      }`,
  }));
  m.name = 'deep-wood';
  return m;
}

export function build(A) {
  const S = A.scene, R = rng(2024);
  const sky = createSky(S, { far: 80, env: {
    sunDir: SUN.toArray(), sunColor: 0xffecb8, sunPower: 3.2, ambSky: [0.24, 0.37, 0.44], ambGround: [0.19, 0.24, 0.2],
    zenith: 0x3a7a80, horizon: 0x8fb89a, fog: 0x4a8478, fogDensity: 0.0135, cloudShadow: 0, wind: 0.6,
    charFill: [0.2, 0.22, 0.2], bloom: 1.3, vignette: 0.14, shafts: 1.5, ao: 1.1,
  } });
  const F = arenaField({ x0: -80, z0: -80, w: 160, d: 160, step: 0.8, biome: { forest: 1 }, mask: (x, z, o) => {
    const r = Math.hypot(x, z), c = clearance(x, z);
    o.path = r < 14 ? worn(x, z) : 0;
    o.forest = lerp(0.72, 1, smooth(8, 18, r));
    o.ao = lerp(1, 0.55, smooth(c + 4, c + 30, r));
    o.grass = r > 60 ? 0 : 1 - smooth(0.15, 0.6, o.path);
    o.tall = r > c - 1 && r < 45 ? smooth(0.55, 0.68, fbm(x * 0.09 + 20, z * 0.09, 2)) * smooth(c - 1, c + 3, r) * smooth(10, 16, Math.hypot(x - HX, z - HZ)) : 0;
  }, height });
  const { terrain, grass, legacy } = ground(F, 'forest', 'c = mix(c*vec3(.6,.55,.52), c*vec3(.5,.72,.8), green);');

  const W = new SolidGeo(), L = new Leaves(), G = new SolidGeo(), Wf = new SolidGeo(), Lf = new Leaves();
  const glowList = [], flies = [], spores = [], lightPools = [], tmp = new THREE.Color();
  const halo = (p, size, hex, k) => { tmp.set(hex); glowList.push([p.x, p.y, p.z, size, tmp.r * k, tmp.g * k, tmp.b * k, R() * 6]); };
  const pool = (x, z, r, hex, k) => { tmp.set(hex); lightPools.push([x, z, r, tmp.r * k, tmp.g * k, tmp.b * k]); };
  const P = planter(F, 12, (kind, x, y, z, s) => {
    if (kind === 'ancient' || kind === 'canopy') { giant(Wf, Lf, R, x, y, z, { H: (kind === 'ancient' ? 20 : 15) * s, r: (kind === 'ancient' ? 1.6 : 0.8) * s, fork: 0.5, lod: 1, ground: F.height, spread: 7 * s, pal: 1, pal2: 2, limbs: 4 }); return true; }
    if (kind === 'mushroom' || kind === 'glowshroom') { cluster(x, z, 0.45 * s, 'teal', 3); return true; }
    return kind === 'log' || kind === 'stump';
  });
  const cluster = (x, z, s, c = 'teal', n = 5) => {
    const [c1, c2] = CAPS[c], cap = ['dome', 'bell', 'flat'][(R() * 3) | 0];
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + R(), d = i ? (0.45 + R() * 0.75) * s : 0, k = i ? 0.3 + R() * 0.5 : 1, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      const tall = cap === 'bell' ? 1.5 : cap === 'flat' ? 0.8 : 1.1;
      const top = mushroom(G, R, V(px, F.height(px, pz), pz), { h: tall * s * k, r: (cap === 'bell' ? 0.45 : 0.65) * s * k, col: c1, col2: c2, cap, lean: dirA(a).multiplyScalar(0.4 * s * k * (i ? 1 : 0.35)), seg: s * k > 0.9 ? 22 : 12, skirt: !i && s > 1.2 });
      if (!i) halo(top, 2.6 * s, c1, 0.3);
    }
    pool(x, z, 2.6 * s + 0.8, c1, 0.1);
    P.take(x, z, s);
  };

  const E = elder(W, L, G, R, halo);
  P.take(HX, HZ, 11);
  { const p = E.P(9, 0, 0); pool(p.x, p.z, 8, 0x30e0d0, 0.16); }

  const dress = (pts, nv, nb) => {
    if (!pts.length) return;
    for (let i = 0; i < nv; i++) {
      const p = pts[(R() * pts.length) | 0].clone().add(V((R() - 0.5) * 2, 0.4, (R() - 0.5) * 2)), f = V(-p.x, 0, -p.z).normalize().applyAxisAngle(UP, (R() - 0.5) * 1.4);
      const mossy = i % 2 === 0;
      vines(L, R, p, mossy ? 2.4 + R() * 1.5 : 3 + R() * 1.5, 3 + R() * 4, f, mossy ? 5 : 1 + (i % 3), mossy ? T.moss : T.vine);
    }
    for (let i = 0; i < nb; i++) {
      const j = (i * 5 + 2) % pts.length, c = i % 3 === 2 ? 0xffc860 : i % 3 ? 0xa0a0ff : 0x60f0d8;
      for (let k = 0; k < 2; k++) { const p = pts[(j + k) % pts.length]; const e = lanternBud(G, R, p.clone().add(V(0, 0.3, 0)), 1.1 + k * 0.7 + R() * 1.2, 0.2 + R() * 0.08, c); halo(e, 1.8, c, 0.3); }
    }
  };
  dress(E.hang.filter((p) => Math.hypot(p.x, p.z) < HF + 2 && Math.abs(toView(p.x, p.z)[1]) > 6), 14, 4);

  // ring of giants, closer on the far side
  const ring = [[0.78, 31, 2.5], [-0.8, 30, 2.6], [1.4, 34, 2.7], [-1.42, 30, 2.8], [2.0, 35, 2.5], [-2.05, 32, 2.8], [2.6, 35, 2.6], [3.2, 35, 3.0]];
  ring.forEach(([da, d, r], i) => {
    const a = VIEW + da, x = Math.cos(a) * d, z = Math.sin(a) * d, sg = da > 0 ? 1 : -1, inw = a + Math.PI;
    const t = giant(W, L, R, x, F.height(x, z), z, { H: 34, r, fork: 0.45, ground: F.height, spread: 11, lean: dirA(inw).multiplyScalar(2), pal: 1 + (i % 3), pal2: 1 + ((i + 1) % 3), glow: i < 2 ? 0.7 : 0,
      low: [[inw + sg * 1.0, 8 + R() * 2, 10], [inw - sg * 0.8, 10.5 + R() * 2, 9]] });
    P.take(x, z, r * 2.8);
    dress(t.hang.filter((p) => Math.hypot(p.x, p.z) < d), 6, i % 2 ? 1 : 2);
    const c = i % 2 ? CAPS.gold[0] : CAPS.teal[0], a1 = inw + (R() - 0.5);
    if (i % 2 === 0) for (let k = 0; k < 3; k++) { const hy = 3.5 + k * 0.7, dd = dirA(a1 + (k % 2) * 0.4); shelf(G, R, t.at(hy).addScaledVector(dd, t.core(hy) * 1.02), dd, 0.85 - k * 0.15, c, 0.7); }
    const fp = V(x, 0, z).addScaledVector(dirA(inw), 9); flies.push([fp.x, F.height(fp.x, fp.z) + 0.5, fp.z, 6, count(9)]);
  });

  // deeper ranks
  for (let i = 0, n = 0; i < 500 && n < count(34, 20); i++) {
    const a = R() * TAU, d = 44 + R() * 32, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!P.free(x, z, 4.5)) continue; P.take(x, z, 4.5); n++;
    if (n % 2 && d < 60) { P.add(n % 4 === 1 ? 'ancient' : 'canopy', x, z, 1.1 + R() * 0.3, { h: n % 4 === 1 ? 20 : 15 }); continue; }
    giant(Wf, Lf, R, x, F.height(x, z), z, { H: 36 + R() * 10, r: 1.6 + R() * 1.3, fork: 0.5, lod: d < 56 ? 1 : 2, ground: F.height, spread: 10, pal: 1 + (n % 3), pal2: 4, limbs: 4 });
  }
  // mid-storey trees in the gaps of the ring
  for (const [da, d, k] of [[0.45, 42, 'canopy'], [-0.47, 42, 'canopy'], [0.3, 52, 'ancient'], [-0.3, 52, 'ancient'], [1.1, 40, 'ancient'], [-1.12, 38, 'canopy'], [1.7, 42, 'canopy'], [-1.75, 38, 'ancient'], [2.3, 42, 'ancient'], [2.9, 42, 'canopy']]) {
    const a = VIEW + da, x = Math.cos(a) * d, z = Math.sin(a) * d; P.take(x, z, 5); P.add(k, x, z, 1.15, { h: k === 'ancient' ? 20 : 15 });
  }
  for (let i = 0; i < 28; i++) {
    const a = VIEW + (i / 28) * TAU + R() * 0.1, d = 52 + R() * 12, x = Math.cos(a) * d, z = Math.sin(a) * d, y = F.height(x, z), hy = i % 3 ? 2.5 : 10 + R() * 5, rr = 5 + R() * 3;
    Lf.pal = 4;
    canopy(Lf, [{ c: V(x, y + hy, z), r: V(rr, rr * 0.65, rr) }, { c: V(x - Math.sin(a) * rr, y + hy - 1.5, z + Math.cos(a) * rr), r: V(rr * 0.8, rr * 0.55, rr * 0.8) }], R, { size: 3.4, density: 0.7, sway: () => 0.15, far: true, aoMin: 0.5, bias: -0.1 });
  }
  // undergrowth closing the gaps on either side of the elder
  for (const [f, s, hy, rr] of [[40, 13, 2, 4.5], [42, 19, 3, 5], [45, 11, 8, 4.5], [46, 18, 10, 5], [40, -13, 2, 4.5], [42, -19, 3, 5], [45, -11, 8, 4.5], [46, -18, 10, 5], [35, 19, 1.5, 3.5], [35, -19, 1.5, 3.5], [35, 10, 1.5, 3.6], [37, 14, 4, 4], [35, -10, 1.5, 3.6], [37, -14, 4, 4]]) {
    const p = at3(f, 0, s); p.y = F.height(p.x, p.z) + hy; Lf.pal = hy > 5 ? 4 : 3;
    canopy(Lf, [{ c: p, r: V(rr, rr * 0.7, rr) }, { c: p.clone().add(V(rr * 0.6, -0.6, rr * 0.5)), r: V(rr * 0.75, rr * 0.55, rr * 0.75) }], R, { size: 2.6, density: 0.9, sway: () => 0.12, aoMin: 0.45, bias: -0.15, minY: -0.9 });
  }
  // canopy roof, leaving a gap toward the sun
  const roof = [], gap = at(8, 13);
  for (let i = 0; i < 30; i++) {
    const a = i * 2.4, d = 6 + (i / 30) * 30, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.hypot(x - gap[0], z - gap[1]) < 12) continue;
    roof.push({ c: V(x, 25 + R() * 5, z), r: V(7, 3, 7), pal: 1 + (i % 3) });
  }
  canopy(L, roof, R, { size: 4, density: 0.6, sway: () => 0.25, minY: -1, aoMin: 0.55, sprigs: false });

  // hero mushroom groves
  const groves = [[14, -15, 2.0, 'blue'], [19, 16, 1.8, 'violet'], [26, 12, 1.7, 'gold'], [26, -12, 1.7, 'violet'], [20, -15, 1.1, 'gold'], [6, -20, 2.2, 'blue'], [-7, -20, 1.9, 'teal'], [12, 25, 1.8, 'gold'], [-18, -15, 2.1, 'violet'], [-24, 12, 2.0, 'blue'], [-2, 27, 1.8, 'teal'], [-27, -2, 1.6, 'gold']];
  for (const [f, s, k, c] of groves) {
    const [x, z] = at(f, s), y = F.height(x, z); cluster(x, z, k, c, 7);
    spores.push([x, y + 0.5, z, 2.5, count(14)]); flies.push([x, y + 0.4, z, 4, count(7)]);
    for (let i = 0; i < 3; i++) { const a = Math.atan2(z, x) + (i - 1) * 1.1, fx = x + Math.cos(a) * k * 1.3, fz = z + Math.sin(a) * k * 1.3; fern(L, R, fx, F.height(fx, fz), fz, 1.3 + R() * 0.6, 2); }
  }
  // a fallen giant, hollowed out
  for (const [f0, s0, f1, s1, r] of [[-1, -23, 9, -26, 1.5], [-25, 5, -29, -6, 1.3]]) {
    const [x0, z0] = at(f0, s0), [x1, z1] = at(f1, s1), a = V(x0, F.height(x0, z0) + r * 0.55, z0), b = V(x1, F.height(x1, z1) + r * 0.5, z1);
    const lg = log(W, R, a, b, r);
    for (let i = 0; i <= 6; i++) { const p = lg.axis(i / 6); P.take(p.x, p.z, r + 0.6); }
    for (const t of [0.25, 0.32, 0.7, 0.76, 0.82]) mushroom(G, R, lg.top(t), { h: 0.4 + R() * 0.5, r: 0.28 + R() * 0.2, col: CAPS.teal[0], col2: CAPS.teal[1], seg: 10, lean: lg.side.clone().multiplyScalar((R() - 0.5) * 0.4) });
    halo(lg.top(0.75), 2, CAPS.teal[0], 0.25);
    fern(L, R, lg.top(0.45).x, lg.top(0.45).y - 0.1, lg.top(0.45).z, 1.2, 2, 7);
  }
  for (let i = 0, n = 0; i < 400 && n < count(24, 12); i++) {
    const a = R() * TAU, d0 = dirA(a), d = clearance(d0.x, d0.z) + R() * 10, x = d0.x * d, z = d0.z * d;
    if (!P.free(x, z, 1) || Math.hypot(x - HX, z - HZ) < 17) continue; n++;
    if (n % 2 && hasKind('glowshroom')) { P.take(x, z, 0.8); P.add('glowshroom', x, z, 1.6 + R() * 0.8); }
    else cluster(x, z, 0.55 + R() * 0.5, ['teal', 'blue', 'violet', 'teal', 'gold'][n % 5], 4);
  }
  // drifts of glowing buds
  for (let i = 0; i < count(20, 10); i++) {
    const a = R() * TAU, d = 12.5 + R() * 9, cx = Math.cos(a) * d, cz = Math.sin(a) * d, c = ['#50f0d8', '#80b0ff', '#d8f080'][i % 3];
    for (let k = 0; k < 6; k++) { const x = cx + (R() - 0.5) * 3, z = cz + (R() - 0.5) * 3; bulb(G, R, V(x, F.height(x, z), z), 0.4 + R() * 0.45, c); }
  }

  // shared undergrowth
  for (let i = 0; i < 1600; i++) {
    const a = R() * TAU, d0 = dirA(a), e = -3 + R() * 30, d = clearance(d0.x, d0.z) + e, x = d0.x * d, z = d0.z * d, q = R();
    if (Math.hypot(x - E.heart.x, z - E.heart.z) < 8) continue;
    if (e > 5 && q < 0.3 && P.free(x, z, 1.4)) { P.take(x, z, 1.4); P.add(q < 0.22 ? 'bush' : q < 0.26 ? 'boulder' : 'stump', x, z, 1.1 + R() * 0.9 + (e > 12 ? 0.7 : 0), q < 0.22 ? { tint: 0xb8d8d0 } : {}); }
    else if (e > 0 && e < 16 && q > 0.3 && q < 0.6 && fbm(x * 0.12, z * 0.12, 2) > 0.42) P.add(q < 0.56 ? 'fern' : 'mushroom', x, z, 1.1 + R() * 1.0, q < 0.56 ? {} : { glow: false });
    else if (e < 4 && q > 0.86 && fbm(x * 0.15 + 5, z * 0.15, 2) > 0.55) P.add('flowers', x, z, 1, { tint: q > 0.94 ? 3 : q > 0.9 ? 4 : 0 });
  }
  for (const [f, s] of [[22, 11], [13, -19], [-14, -24], [-12, 26]]) { const [x, z] = at(f, s); P.add(f > 20 ? 'stump' : 'log', x, z, 1.3); }

  // light shafts, each a main beam with a companion
  const rays = [];
  for (const [f, s, w, k] of [[13, 10, 3.2, 1.2], [15, -11, 2.8, 1.2], [22, 19, 3.2, 1.2], [22, -20, 3, 1.1], [28, 24, 3.4, 1], [6, -17, 3, 1], [34, -26, 3.6, 1], [-10, -17, 3, 0.9], [8, 22, 3, 0.9], [-22, -6, 3, 0.9], [-20, 16, 3, 0.9], [3, -1, 4.5, 0.25]]) {
    const [x, z] = at(f, s); rays.push({ x, y: F.height(x, z), z, w, k, len: 42 });
    if (k > 0.5) { const [x2, z2] = at(f + 1, s + w * 1.5); rays.push({ x: x2, y: F.height(x2, z2), z: z2, w: w * 0.4, k: k * 0.8, len: 42 }); pool(x, z, w * 1.8, 0xffe0a0, 0.1); }
  }
  const dust = rays.filter((r) => r.k > 0.5 && r.w > 1.5).map((r) => [r.x + SUN.x * 4, r.y + 0.5, r.z + SUN.z * 4, r.w * 1.2, count(10)]);

  flies.push([E.heart.x, 0.8, E.heart.z, 8, count(28)], [0, 0.6, 0, 15, count(22)]);
  spores.push([E.heart.x, 1.5, E.heart.z, 3.5, count(50)]);
  const fogCards = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + R() * 0.2, d = 30 + R() * 22, x = Math.cos(a) * d, z = Math.sin(a) * d; fogCards.push([x, F.height(x, z) + 1.5, z, 14, 4.5, 0.22]); }

  const pals = [[0x123e4a, 0x1d5e4c, 0x3a8044, 0x86b04e, 0x6a9a40], [0x16464e, 0x24684a, 0x4a8c40, 0x9cc050, 0x8aae44], [0x143a50, 0x1c5a58, 0x327c52, 0x78b060, 0x4a9a70], [0x0f3440, 0x164a4a, 0x24664c, 0x4a8a50], [0x2a5c4c, 0x4c8450, 0x7aa45c, 0xb0c878]];
  const leaf = leafMaterial(pals, { offset: 3, shadow: 0.45, lift: 1.15 }), bark = barkMaterial({ veins: [0.08, 1.1, 1.0], lift: 0.5, amb: 1.4 });
  const heartLight = new THREE.PointLight(0x40e8d8, 45, 22, 1.6); heartLight.position.copy(E.P(8, 0, 4));
  const nature = P.build();
  // the invisible canopy already shades the floor; keep big shared crowns from blacking out the fighters
  nature.object.traverse((o) => { if (/ancient|canopy/.test(o.name)) o.castShadow = false; });

  const v3 = (f, y, s) => at3(f, y, s).toArray();
  return assemble(A, {
    sky, F, terrain, dust: 0x7a7a58, camLimit: 24,
    parts: [grass, nature],
    objects: [mesh(W.build(), bark, { name: 'giants', cast: false }), mesh(L.build(), leaf, { name: 'canopy', cast: false }), mesh(Wf.build(), bark, { cast: false, name: 'deep-trunks' }), mesh(Lf.build(), leaf, { cast: false, receive: false, name: 'deep-canopy' }),
      mesh(G.build(), glowMaterial(), { cast: false, name: 'glowcaps' }), canopyShade(rays, legacy ? 12 : 17), deepWood(), heartLight,
      godRays(rays, SUN, [0.22, 0.185, 0.09]), pools(F, lightPools), fireflies(flies), motes(spores, [0.3, 1.8, 1.6]), motes(dust, [1.6, 1.3, 0.7], { size: 0.05, rise: 7, speed: 0.6 }),
      halos(glowList), mist(fogCards, [0.22, 0.42, 0.38]),
      fallingLeaves(F, count(36), [0x6aa040, 0x9ab848, 0x4a8a48], { maple: false, size: 0.09, drift: 4 })],
    focus: V(E.heart.x, 4, E.heart.z),
    intro: { pos: [v3(10, 7.5, 9), v3(4, 6.5, 14), v3(-6, 4.2, 13), [8.5, 2.8, 11]], look: [[HX, 6.5, HZ], [HX * 0.6, 4.5, HZ * 0.6], [-3, 1.8, -8], [-0.5, 1.3, -1.5]] },
  });
}
