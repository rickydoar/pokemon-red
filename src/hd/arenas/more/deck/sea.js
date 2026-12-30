import * as THREE from 'three';
import { fbm, rng, smooth, clamp } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { makeField } from '../../../field.js';
import { createWater } from '../../../water.js';
import { waveTex, foamTex, strokeTex } from '../../../water/textures.js';
import { Kit, paint, matte, glow, mix, seg, mesh, deckMat, TAU, f3, gl } from './kit.js';
import { SHIP, MID, SEA, STERN, BOW, BEAM_GLSL, outline } from './ship-layout.js';
import { C } from './ship-props.js';

// Open sea around the liner: the shared ocean, the ship's wake, islands and passing sails.

const SPEED = 5;

export function openSea() {
  const F = makeField({ x0: -128, z0: -128, w: 256, d: 256, step: 4, waterY: SEA, sample: (x, z, o) => { o.h = SEA - 9; o.grass = 0; } });
  return createWater(F, { extent: 4000, sea: true, reflections: false, palette: { preset: 'tropical', mid: 0x16a8cc, deep: 0x0c6cc0, abyss: 0x0a4aa4 }, waves: 1.3, sparkle: 1.5, reflectivity: 0.6 });
}

/** Foam streaming aft along the hull and a long wake astern. */
export function wake() {
  const O = outline(100).filter(([, f]) => f > STERN + 6);
  const pos = [], uv = [], idx = [];
  const quadStrip = (rows) => {
    const b = pos.length / 3;
    rows.forEach((r, i) => { for (const [s, f, u, v] of r) { pos.push(SHIP.x(s, f), SEA + 0.12, SHIP.z(s, f)); uv.push(u, v); } if (i) { const k = b + i * 2; idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } });
  };
  for (const sd of [1, -1]) {
    const side = O.filter(([s]) => (s - MID) * sd > 0).sort((a, b) => b[1] - a[1]);
    quadStrip(side.map(([s, f]) => [[s - sd * 1.5, f, 0, f], [s + sd * 9, f, 1, f]]));
  }
  const rows = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20, f = STERN + 14 - t * 320, w = 14 + t * 50; rows.push([[MID - w, f, 2, t], [MID + w, f, 4, t]]); }
  quadStrip(rows);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { uFoam: { value: foamTex() }, uStroke: { value: strokeTex() } },
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`${SHIP.glsl}
      uniform sampler2D uFoam; uniform sampler2D uStroke; varying vec2 vU; varying vec3 vW;
      void main(){
        vec2 L = toF(vW.xz); vec2 q = vec2(L.x, L.y + uTime*${f3(SPEED)});
        vec4 a = texture2D(uFoam, q/vec2(7.,12.)), b = texture2D(uFoam, q/vec2(17.,40.)+.3);
        float st = texture2D(uStroke, q/vec2(9.,40.)).r;
        float cov;
        if (vU.x > 1.5) {
          float x = abs(vU.x-3.), t = vU.y;
          float core = (1.-smoothstep(.2,.75,x+(b.b-.5)*.4))*(1.-t);
          float arm = (1.-smoothstep(.0,.12,abs(x-.85)))*(1.-t)*.6;
          cov = max(core*.85, arm)*smoothstep(0.,.04,t);
        } else {
          float v = vU.x;
          cov = (1.-smoothstep(.12,.6,v+(b.b-.5)*.5))*.62 + st*.2*(1.-v);
          cov *= smoothstep(${f3(STERN + 6)}, ${f3(STERN + 20)}, L.y);
        }
        float n = a.r*.6+b.g*.4, th = 1.-cov;
        float foam = smoothstep(th-.08, th+.08, n)*step(.02,cov);
        float aer = clamp(cov*1.3,0.,1.)*.45;
        vec3 light = uAmbSky + uSunCol*.75;
        vec3 c = mix(${gl(0x7fe0e8)}, vec3(1.), foam)*light;
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), max(foam*.92, aer));
      }`,
  }));
  m.renderOrder = 2; m.frustumCulled = false; m.name = 'deck-wake'; m.userData.noReflect = true;
  return m;
}

/** Drifting flecks of foam that sell the ship's headway. */
export function drift() {
  const g = new THREE.RingGeometry(18, 260, 64, 6).rotateX(-Math.PI / 2).translate(0, SEA + 0.2, 0);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, uniforms: { uFoam: { value: foamTex() }, uWaveT: { value: waveTex() } },
    vertexShader: 'varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`${SHIP.glsl}${BEAM_GLSL}
      uniform sampler2D uFoam; uniform sampler2D uWaveT; varying vec3 vW;
      void main(){
        vec2 L = toF(vW.xz);
        if (L.y > ${f3(STERN)} && L.y < ${f3(BOW)} && abs(L.x-${f3(MID)}) < halfBeam(L.y)) discard;
        vec2 q = vec2(L.x, L.y + uTime*${f3(SPEED)});
        float big = texture2D(uNoise, q/160.).r;
        vec4 w = texture2D(uWaveT, q/vec2(38.,26.));
        vec4 fm = texture2D(uFoam, q/vec2(14.,10.));
        float cap = smoothstep(.72,.9,w.b)*smoothstep(.45,.65,big);
        float a = smoothstep(.75,.9, fm.r*.5+fm.b*.5+cap*.35)*cap;
        float r = length(vW.xz);
        a *= (1.-smoothstep(120.,250.,r))*.7;
        gl_FragColor = vec4(hdDim(hdFog(vec3(.95,1.,1.)*(uAmbSky+uSunCol*.8), vW)), a);
      }`,
  }));
  m.renderOrder = 1; m.name = 'deck-drift'; m.userData.noReflect = true;
  return m;
}

// ---------------------------------------------------------------- islands
/** A heightfield island: beaches, wooded slopes and rocky cliffs. */
function island(K, x, z, R, H, seed, { sx = 1.6, rot = 0, green = 0x3f8a50, rock = 0xa89a90, cliff = 0.5, peaks = 2 } = {}) {
  const n = seg(44, 26), c = Math.cos(rot), s = Math.sin(rot), Rn = rng(seed);
  const P = Array.from({ length: peaks }, (_, i) => [peaks === 1 ? 0 : (i / (peaks - 1) - 0.5) * 1.0 + (Rn() - 0.5) * 0.2, (Rn() - 0.5) * 0.3, 0.45 + Rn() * 0.25, i === 0 || Rn() < 0.5 ? 1 : 0.6 + Rn() * 0.3]);
  const hgt = (u, v) => {
    const w = fbm(u * 1.8 + seed * 3.1, v * 1.8 + seed, 3) - 0.5;
    const e = 1 - Math.hypot(u, v) + w * 0.7;
    if (e <= 0) return -0.08 + e * 0.3;
    let pk = 0; for (const [pu, pv, pr, ph] of P) { const d = Math.hypot((u - pu) * 1.1, v - pv) / (pr * 1.5); pk = Math.max(pk, ph * Math.max(0, 1 - d) ** 1.3); }
    const ridge = 1 - Math.abs(fbm(u * 4 + seed, v * 4 - seed, 3) * 2 - 1);
    const base = smooth(0, 0.12, e) * 0.05 + smooth(0.08, 0.08 + 0.5 * (1 - cliff) + 0.08, e) * 0.3;
    return base + pk * smooth(0.05, 0.5, e) * (0.75 + ridge * 0.5) * 0.85;
  };
  const world = (u, v, h) => { const lx = u * R * sx, lz = v * R; return [x + lx * c - lz * s, SEA + h * H, z + lx * s + lz * c]; };
  const G = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = (i / n) * 2.5 - 1.25, v = (j / n) * 2.5 - 1.25; G.push(world(u, v, hgt(u, v))); }
  const at = (i, j) => G[clamp(j, 0, n) * (n + 1) + clamp(i, 0, n)];
  matte(K, 0xffffff);
  const ids = G.map((p, k) => {
    const i = k % (n + 1), j = (k / (n + 1)) | 0, a = at(i + 1, j), b = at(i - 1, j), d = at(i, j + 1), e = at(i, j - 1);
    const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = d[0] - e[0], vy = d[1] - e[1], vz = d[2] - e[2];
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const t = (p[1] - SEA) / H, nz2 = fbm(p[0] * 0.05 + seed, p[2] * 0.05, 2);
    let col = mix(green, 0x9cc456, clamp(t * 0.7 + (nz2 - 0.5) * 1.2, 0, 1));
    col = mix(col, mix(rock, 0xd8c8b0, nz2), smooth(0.82, 0.62, ny + (nz2 - 0.5) * 0.2));
    col = mix(0xeedcb0, col, smooth(0.03, 0.07, t));
    K.col(col);
    return K.v(p[0], p[1], p[2], nx, ny, nz, 0, 0, 0.8 + 0.3 * clamp(t, 0, 1));
  });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * (n + 1) + i;
    if (Math.max(G[k][1], G[k + 1][1], G[k + n + 1][1], G[k + n + 2][1]) < SEA - 0.5) continue;
    K.quad(ids[k], ids[k + 1], ids[k + n + 2], ids[k + n + 1]);
  }
  return (u, v) => world(u, v, hgt(u, v));
}

function lighthouse(K, x, y, z, h) {
  const r = h * 0.12;
  matte(K, 0x9a9088); K.cyl(x, y - h * 0.4, z, r * 2.2, r * 1.6, h * 0.45, 10);
  for (let i = 0; i < 5; i++) { paint(K, i % 2 ? C.red : C.white); K.cyl(x, y + (i * h) / 5, z, r * (1 - i * 0.07), r * (1 - (i + 1) * 0.07), h / 5, 12, { top: false }); }
  paint(K, C.navy); K.cyl(x, y + h, z, r * 0.95, r * 0.95, h * 0.03, 12, { bottom: true });
  glow(K, 0xffe0a0, 1.2); K.cyl(x, y + h * 1.03, z, r * 0.5, r * 0.5, h * 0.1, 10);
  paint(K, C.red); K.lathe(x, y + h * 1.13, z, [[r * 0.7, 0], [r * 0.4, h * 0.06], [0, h * 0.1]], 12);
  return [x, y + h * 1.08, z];
}

/** Distant land. Bearings are radians left of -Z. */
export function islands(fx) {
  const K = new Kit(77), at = (b, d) => [-Math.sin(b) * d, -Math.cos(b) * d];
  const foam = [];
  const add = (b, d, R, H, seed, o = {}) => { const [x, z] = at(b, d), sx = o.sx || 1.6; foam.push([x, z, R, sx, -b]); return island(K, x, z, R, H, seed, { ...o, sx, rot: -b }); };
  // a low headland with a lighthouse off the port side
  const head = add(0.9, 640, 60, 26, 3, { sx: 1.8, cliff: 0.8 });
  const lp = head(0.3, 0.1);
  fx.halo(lighthouse(K, lp[0], lp[1], lp[2], 32), 9, 0xffd890, 0.5, { mode: 1, push: 8 });
  add(1.12, 1100, 170, 95, 8, { sx: 2.2, green: 0x4a8090, rock: 0x8898b8, peaks: 3 });
  add(0.6, 1300, 130, 60, 12, { sx: 2.4, green: 0x5a88a8, rock: 0x90a4c8 });
  add(-0.36, 700, 70, 38, 5, { sx: 1.7, cliff: 0.7 });
  add(-0.62, 1200, 190, 110, 21, { sx: 2, green: 0x4a8090, rock: 0x8898b8, peaks: 3 });
  add(-1.5, 900, 120, 60, 30, { sx: 2 });
  add(2.3, 800, 110, 55, 40, { sx: 1.8 });
  add(3.0, 1200, 180, 90, 50, { sx: 2.2, green: 0x5a88a8, rock: 0x90a4c8, peaks: 3 });
  add(1.7, 700, 70, 36, 60, { sx: 1.6, peaks: 1 });
  const mat = deckMat('isles', { amb: 1.15, rim: 0 });
  const G = new THREE.Group(); G.name = 'deck-isles';
  G.add(mesh(K, mat, { cast: false, receive: false, name: 'deck-isles' }));
  // surf rings
  const pos = [], uv = [], idx = [];
  for (const [x, z, R, sx, rot] of foam) {
    const b = pos.length / 3, n = 32, c = Math.cos(rot), s = Math.sin(rot);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU;
      for (const v of [0, 1]) { const rr = R * (0.75 + v * 0.75) + v * 6, lx = Math.cos(a) * rr * sx, lz = Math.sin(a) * rr; pos.push(x + lx * c - lz * s, SEA + 0.3, z + lx * s + lz * c); uv.push(v, 0); }
      if (i) { const k = b + i * 2; idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const surf = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: 'varying float vV; varying vec3 vW; void main(){ vV=uv.x; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying float vV; varying vec3 vW; void main(){ float n = texture2D(uNoise, vW.xz*.02+uTime*.01).r; float a = (1.-smoothstep(.2,1.,vV+(n-.5)*.4));
      vec3 c = mix(${gl(0x50d0d0)}, vec3(1.), smoothstep(.6,.8,a+(n-.5)*.5))*(uAmbSky+uSunCol*.7); gl_FragColor = vec4(hdDim(hdFog(c,vW)), a*.6); }`,
  }));
  surf.renderOrder = 1; G.add(surf); G.userData.noReflect = true;
  return G;
}

// ---------------------------------------------------------------- sailboats
function sailboat(K, hullC, sailC, stripe) {
  const n = 8;
  paint(K, hullC);
  K.grid(n, 4, (u, v) => { const t = u * 2 - 1, w = 1.5 * Math.sqrt(Math.max(0.02, 1 - Math.max(0, t) ** 2 - Math.max(0, -t) ** 4 * 0.5)), a = (v - 0.5) * Math.PI; return [Math.sin(a) * w, 1.0 - Math.cos(a) * 1.5 + t * t * 0.3, t * 5]; }, { n: (p) => [p[0], p[1] - 1.2, p[2] * 0.1] });
  matte(K, 0xd8b080); K.grid(n, 1, (u, v) => { const t = u * 2 - 1, w = 1.5 * Math.sqrt(Math.max(0.02, 1 - Math.max(0, t) ** 2 - Math.max(0, -t) ** 4 * 0.5)); return [(v * 2 - 1) * w, 1.0 + t * t * 0.3, t * 5]; }, { n: () => [0, 1, 0] });
  paint(K, C.white); K.box(0, 1.4, -0.5, 1.6, 0.8, 3, { b: 0.15 });
  matte(K, 0xdddddd); K.cyl(0, 1, 0.6, 0.12, 0.08, 12, 5);
  const sail = (A, B, Cc, belly, col) => {
    matte(K, col);
    K.grid(4, 6, (u, v) => { const vv = v * 0.98, bx = B[0] + (Cc[0] - B[0]) * u, by = B[1] + (Cc[1] - B[1]) * u, bz = B[2] + (Cc[2] - B[2]) * u; return [bx + (A[0] - bx) * vv + Math.sin(u * Math.PI) * belly * (1 - vv), by + (A[1] - by) * vv, bz + (A[2] - bz) * vv]; },
      { two: true, col: (u, v) => (stripe && v > 0.3 && v < 0.55 ? stripe : col) });
  };
  sail([0, 12.6, 0.4], [0, 2.4, 0.4], [0.8, 2.4, -4.2], 0.6, sailC);
  sail([0, 11, 0.9], [0, 1.6, 4.8], [1.0, 2.0, 0.9], 0.6, stripe || sailC);
}

/** Yachts reaching across the bay, all in one mesh animated on the GPU. */
export function sailboats(list) {
  const K = new Kit(9), looks = [[C.navy, 0xfff8ec, C.red], [C.red, 0xfff8ec, 0], [C.white, 0xffc860, C.coral], [C.teal, 0xffffff, C.blue]];
  const ranges = [];
  list.forEach((b, i) => {
    const v0 = K.n; K.push(0, 0, 0, 0, 0, 0.12, b.s || 1); sailboat(K, ...looks[i % 4]); K.pop(); ranges.push([v0, K.n, b]);
  });
  const g = K.geometry(); K.release();
  const A = new Float32Array(g.attributes.position.count * 4), B = new Float32Array(g.attributes.position.count * 4);
  for (const [v0, v1, b] of ranges) for (let i = v0; i < v1; i++) { A.set([b.x, b.z, b.r, b.a], i * 4); B.set([b.speed, b.a * 3, 0, 0], i * 4); }
  g.setAttribute('aA', new THREE.BufferAttribute(A, 4)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4));
  const m = new THREE.Mesh(g, shader({
    vertexShader: /* glsl */`attribute vec3 color; attribute vec4 aA; attribute vec4 aB; varying vec3 vC; varying vec3 vW;
      void main(){
        float a = aA.w + uTime*aB.x/aA.z, dir = sign(aB.x);
        vec2 c = aA.xy + vec2(cos(a), sin(a))*aA.z, fw = vec2(-sin(a), cos(a))*dir, rt = vec2(fw.y, -fw.x);
        float roll = sin(uTime*1.1+aB.y)*.06;
        vec3 l = position; l.xy = mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*l.xy;
        vec3 n = normal; n.xy = mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*n.xy;
        vW = vec3(c.x + rt.x*l.x + fw.x*l.z, ${f3(SEA)} + l.y + sin(uTime*1.3+aB.y)*.25, c.y + rt.y*l.x + fw.y*l.z);
        vec3 N = normalize(vec3(rt.x*n.x+fw.x*n.z, n.y, rt.y*n.x+fw.y*n.z));
        float lit = .45+.55*abs(dot(N,uSunDir));
        vC = color*(uAmbSky*1.1 + uSunCol*lit*.85);
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: 'varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(vC, vW)),1.); }',
  }));
  m.frustumCulled = false; m.name = 'deck-sails'; m.userData.noReflect = true;
  return m;
}

/** Dolphins porpoising alongside. spots: [[x, z, heading, phase]] */
export function dolphins(spots) {
  const K = new Kit(4);
  matte(K, 0x5a78a8);
  const body = []; for (let i = 0; i <= 10; i++) body.push([0, 0, -1.6 + (i / 10) * 3.2]);
  K.tube(body, (t) => 0.06 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.8 * (t > 0.85 ? 0.6 : 1), 8);
  const fin = (pts) => { for (const s of [1, -1]) K.face(pts, [s, 0.2, 0]); };
  fin([[0, 0.3, 0.3], [0, 0.3, -0.3], [0, 0.85, -0.5]]);
  for (const s of [-1, 1]) for (const u of [1, -1]) {
    K.face([[0, 0, -1.4], [s * 0.7, 0, -1.95], [0, 0, -1.8]], [0, u, 0]);
    K.face([[s * 0.3, -0.1, 0.7], [s * 0.8, -0.4, 0.2], [s * 0.3, -0.15, 0.3]], [0, u, 0]);
  }
  const base = K.geometry(), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal); g.setIndex(base.index);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(spots.flat()), 4)); g.instanceCount = spots.length;
  const m = new THREE.Mesh(g, shader({
    vertexShader: /* glsl */`attribute vec4 aA; varying vec3 vC; varying vec3 vW;
      void main(){
        float cyc = fract(uTime*.16 + aA.w), k = clamp(cyc/.32, 0., 1.);
        float L = 11., H = 3.4, x = (k-.5)*L, y = 4.*H*k*(1.-k) - 1.;
        float pitch = atan(4.*H*(1.-2.*k), L);
        vec3 p = position*1.5; p.y += sin(uTime*9.+aA.w*20.)*.12*max(-p.z,0.);
        float c = cos(pitch), s = sin(pitch);
        vec3 q = vec3(p.x, p.y*c + p.z*s, p.z*c - p.y*s), n = vec3(normal.x, normal.y*c+normal.z*s, normal.z*c-normal.y*s);
        vec2 fw = vec2(cos(aA.z), sin(aA.z)), rt = vec2(fw.y, -fw.x);
        vec2 o = aA.xy + fw*(x+q.z) + rt*q.x;
        vW = vec3(o.x, ${f3(SEA)} + y - (cyc > .32 ? 20. : 0.), o.y);
        vec3 N = vec3(rt.x*n.x+fw.x*n.z, n.y, rt.y*n.x+fw.y*n.z);
        vec3 alb = mix(vec3(.75,.82,.9), vec3(.16,.26,.45), smoothstep(-.15,.1,position.y));
        vC = alb*(uAmbSky*1.2 + uSunCol*smoothstep(-.1,.3,dot(N,uSunDir)));
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: 'varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(vC, vW)),1.); }',
  }));
  m.frustumCulled = false; m.name = 'deck-dolphins'; m.userData.noReflect = true;
  return m;
}
