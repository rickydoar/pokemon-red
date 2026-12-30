import * as THREE from 'three';
import { rng, smooth, lerp } from '../../../../core.js';
import { shader } from '../../../../hd/shared.js';
import { SEA } from '../layout/sea.js';
import { STONE } from './sea-rock.js';
import { C, SFX, WY, TAU, HP, Q, count, shard, cluster, icicle, piling, flag } from './sea-kit.js';

// The twin Seafoam crags: mirrored frosted crags, glacier ice, drifting floes and the icy cave mouth.

const ICE = [0x8fd4f8, 0xa8e4ff, 0x78c4f0];
const GLOW_ICE = [0x3a8ae0, 0x4ab0f0, 0x5a78e8];
const COLD = [0.55, 0.85, 1.0];

// Massif plan in units of the twin's radius: [outward, south, radius, height, lean outward, ridges, seed]
const PEAKS = [
  [0.02, -0.12, 1.05, 1.0, -0.14, 7, 11],
  [0.22, -0.05, 0.5, 0.82, 0.04, 5, 17],
  [0.5, 0.05, 0.62, 0.66, 0.1, 6, 23],
  [-0.48, -0.15, 0.6, 0.56, -0.1, 6, 37],
  [0.1, -0.55, 0.6, 0.6, 0.0, 6, 41],
  [-0.1, 0.45, 0.58, 0.46, -0.04, 6, 53],
  [0.45, 0.5, 0.42, 0.36, 0.05, 5, 61],
];

export function buildTwins(B) {
  const g = B.region('twins', 500);
  g.rocks.pal = STONE.cold;
  // the two crags share most of their size so they read as a pair
  const H = (SEA.rocks[0][3] + SEA.rocks[1][3]) / 2, Rm = (SEA.rocks[0][2] + SEA.rocks[1][2]) / 2;
  SEA.rocks.forEach(([cx, cz, r, h], i) => twin(B, g, cx, cz, lerp(r, Rm, 0.7), lerp(h, H, 0.8), i ? 1 : -1));
  cave(B, g);
  floes(B);
  shores(B, g);
  // cold air pooling between the twins
  for (let i = 0; i < count(8); i++) B.fx.puff(-2 + B.rnd(-6, 6), 0.5 + B.rnd(0, 1.2), -2 + B.rnd(-14, 12), B.rnd(5, 7), { d: [3, 0.6, 8], a: 0.25, speed: 0.05 });
}

function twin(B, { K, rocks }, cx, cz, r, H, side) {
  const R = rng(4242), rnd = (a, b) => a + (b - a) * R();
  rocks.R = rng(99); // the same chisel marks on both twins
  const at = (u, v) => [cx + u * r * side, cz + v * r];
  const west = side < 0;
  const nearCave = (x, z, m) => west && Math.abs(x - SEA.cave[0]) < 4 + m && z + m > SEA.cave[1] - 7;
  // snow lies deepest in the gullies and runs down them
  const snowAt = (y, t, g) => -(0.1 + smooth(H * 0.32, H * 0.66, y + g * 6) * 0.68 + smooth(0.88, 1, t) * 0.15);
  const iceAt = (y, t, g) => 0.25 + g * 0.6 * (1 - smooth(H * 0.35, H * 0.55, y));
  // keep the passage behind the cave mouth clear
  const limit = west ? (x, z) => {
    const dx = Math.abs(x - SEA.cave[0]), lim = SEA.cave[1] - 6.5 + Math.max(0, dx - 4) * 1.2;
    return [x, Math.min(z, lim)];
  } : null;
  let tip = null;
  PEAKS.forEach(([u, v, rr, hh, ln, ridges, seed], i) => {
    let [x, z] = at(u, v);
    if (west && v > 0.3) z -= 2;
    const top = rocks.peak(x, z, WY - 3, H * hh, rr * r * 1.15, { mirror: side, lean: [ln * H * side * hh, 0], ridges, seed, a0: seed, pow: i ? 1.0 : 1.1, col: STONE.cold[i % 4], cover: snowAt, glaze: iceAt, limit });
    if (!i) tip = top;
  });
  // buttresses around the foot
  const nb = 14;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU + rnd(-0.1, 0.1), u = Math.cos(a), v = Math.sin(a), d = rnd(0.78, 0.9), hh = rnd(3.5, 8), rr = rnd(2.6, 3.6) * (r / 13);
    const [x, z] = at(u * d, v * d);
    if (B.edge(x, z) < rr + 1 || (west && Math.abs(x - SEA.cave[0]) < 10 && z > cz)) continue;
    rocks.col(x, z, WY - 3, hh, rr, { taper: 0.65, crown: 0.55, ledges: 1, tilt: 0.35, lean: [(cx - x) * 0.12, (cz - z) * 0.12], cover: (y, t) => -(0.1 + smooth(0.7, 1, t) * 0.4), glaze: () => 0.3, scale: 0.7 });
  }
  // skirt of boulders in the surf
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU + rnd(-0.08, 0.08), d = r + rnd(1.5, 4.5), s = rnd(1.0, 2.3);
    const x = cx + Math.cos(a) * d * side, z = cz + Math.sin(a) * d;
    if (B.edge(x, z) < s + 2 || B.surf(x, z) < s + 0.5) continue;
    rocks.stone(x, WY, z, s, { snow: 0.5 });
  }

  // great ice crystals bursting from the flanks
  for (const [a, y, d, s] of [[0.5, 0.3, 0.78, 2.8], [2.6, 0.26, 0.8, 2.6], [3.9, 0.3, 0.75, 2.8], [5.3, 0.24, 0.85, 2.4], [1.2, 0.04, 1.1, 1.9], [3.3, 0.04, 1.12, 2.1], [4.6, 0.04, 1.12, 1.8], [0.0, 0.04, 1.2, 1.8]]) {
    const u = Math.cos(a) * side, v = Math.sin(a), x = cx + u * d * r, z = cz + v * d * r;
    if (B.edge(x, z) < 4 || nearCave(x, z, 3)) continue;
    cluster(K, x, H * y - 1, z, s, ICE, SFX.ice, Q < 0.6 ? 3 : 5, [u * 0.6, v * 0.6]);
  }

  // mist wreathing the waist and snow streaming off the summit
  for (let i = 0; i < count(10); i++) {
    const a = (i / 10) * TAU, d = r * 0.95;
    B.fx.puff(cx + Math.cos(a) * d, H * B.rnd(0.35, 0.5), cz + Math.sin(a) * d, B.rnd(5, 7), { d: [-Math.sin(a) * 10, 1, Math.cos(a) * 10], a: 0.3, speed: 0.04, flat: 0.4 });
  }
  for (let i = 0; i < count(12); i++) {
    const a = (i / 12) * TAU, d = r + 4;
    B.fx.puff(cx + Math.cos(a) * d, 0.3, cz + Math.sin(a) * d, B.rnd(4, 6), { d: [Math.cos(a) * 6, 0.6, Math.sin(a) * 6], a: 0.3, speed: 0.06, flat: 0.35 });
  }
  for (let i = 0; i < count(6); i++) B.fx.puff(tip[0] + 5, tip[1] - 1.5, tip[2] + 3.5, 3, { d: [12, -1, 9], a: 0.35, speed: 0.1, flat: 0.45, grow: 1.2 });
  B.fx.halo(cx, 6, cz + r + 3, 0, [0.25, 0.3, 0.35], 40, { spread: 13, fall: 10, size: 0.08 });
}

// ---------------- cave ----------------

const HW = 2.9, SPRING = 2.6, RISE = 2.6;
const arch = (u, k = 1) => {
  const side = 0.22;
  if (u < side) return [-HW * k, lerp(-0.6, SPRING, u / side)];
  if (u > 1 - side) return [HW * k, lerp(SPRING, -0.6, (u - (1 - side)) / side)];
  const a = Math.PI * (1 - (u - side) / (1 - 2 * side));
  return [Math.cos(a) * HW * k, SPRING + Math.sin(a) * RISE * k];
};

function cave(B, { K, rocks }) {
  const [cx, cz] = SEA.cave, y0 = B.h(cx, cz), front = cz + 0.6, back = cz - 5;
  rocks.R = rng(7);
  const look = { cover: (y, t) => -(0.12 + smooth(0.6, 1, t) * 0.45), glaze: () => 0.45, scale: 0.6, ground: y0 };

  // jambs and the mass over the passage
  for (const s of [-1, 1]) {
    rocks.col(cx + s * 5.4, cz - 0.6, y0 - 1.5, y0 + 7.5, 2.0, { taper: 0.85, crown: 0.3, ledges: 1, lean: [0, 0], ...look });
    rocks.col(cx + s * 6.0, cz - 4, y0 - 1.5, y0 + 10, 2.5, { taper: 0.8, crown: 0.4, lean: [0, 0], ...look });
    rocks.col(cx + s * 7.6, cz - 2.2, y0 - 1.5, y0 + 9, 2.8, { taper: 0.7, crown: 0.4, ...look });
    rocks.col(cx + s * 10.5, cz - 4.5, y0 - 2, y0 + 8, 3, { taper: 0.7, crown: 0.4, ...look });
    rocks.stone(cx + s * 6.6, y0, cz + 0.9, 1.3, { snow: 0.55 });
    B.rect(cx + s * 6.5, cz - 1.5, 3.4, 2.6, 0, 8);
  }
  rocks.col(cx, cz - 4.0, y0 + 5.6, y0 + 13, 5.4, { taper: 0.7, crown: 0.4, sz: 0.9, sx: 1.2, ry: 0, lean: [0, -1], ledges: 1, ...look, ground: y0 + 3 });
  rocks.col(cx, cz - 9.5, y0 - 1, y0 + 15, 3.8, { taper: 0.6, crown: 0.5, lean: [0, 0], ...look });
  B.rect(cx, cz - 4.5, 3.2, 1.5);

  // arch of ice blocks framing the mouth
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI, key = i === 5, rr = HW + 0.55;
    const x = cx + Math.cos(a) * rr, y = y0 + SPRING + Math.sin(a) * (RISE + 0.55);
    K.push(x, y, front - 0.3, 0, 0, a - HP);
    K.mat(ICE[i % 3], 'plain', SFX.ice);
    const w = key ? 0.75 : 0.6, h = key ? 1.3 : 0.85 + (i % 2) * 0.2;
    K.extrude([[-w * 0.8, -0.6], [w * 0.8, -0.6], [w, h * 0.4], [0, h], [-w, h * 0.4]], -1.6, key ? 0.75 : 0.5, { b: 0.15 });
    K.pop();
  }
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
    K.mat(ICE[(j + 1) % 3], 'plain', SFX.ice);
    K.rbox(cx + s * (HW + 0.5), y0 + 0.3 + j * 0.95, front - 0.5, 1.1, 1.0, 2.0 - j * 0.1, 0, K.rnd(-0.1, 0.1), K.rnd(-0.05, 0.05), { b: 0.18 });
  }
  // icicles along the lip
  for (let i = 0; i < count(22); i++) {
    const a = 0.25 + (i / count(22)) * (Math.PI - 0.5) + K.rnd(-0.05, 0.05);
    const x = cx + Math.cos(a) * (HW + 0.05), y = y0 + SPRING + Math.sin(a) * (RISE + 0.05);
    icicle(K, x, y + 0.1, front + K.rnd(-0.4, 0.25), K.rnd(0.4, 1.3) * (0.5 + Math.abs(Math.cos(a)) * 0.8), K.rnd(0.08, 0.16));
  }
  // radiating crown of crystals over the arch
  for (let i = 0; i < 7; i++) {
    const a = 0.35 + (i / 6) * (Math.PI - 0.7), len = 1.6 + Math.sin(a) * 1.8 + (i % 2 ? 0 : 1.0);
    shard(K, cx + Math.cos(a) * (HW + 1.2), y0 + SPRING + Math.sin(a) * (RISE + 1.1), front - 1.0, len, 0.45 + (i % 2) * 0.1, 0.25, a - HP, ICE[i % 3]);
  }
  for (const s of [-1, 1]) {
    cluster(K, cx + s * 4.6, y0, cz + 1.6, 1.7, ICE, SFX.ice, 5, [s * 0.3, 0.2]);
    cluster(K, cx + s * 8.2, y0 - 0.2, cz + 0.6, 1.4, GLOW_ICE, SFX.gem, 4, [s * 0.3, 0.2]);
    B.circ(cx + s * 4.6, cz + 1.6, 0.9);
    B.fx.halo(cx + s * 8.2, y0 + 1, cz + 1, 2.6, [0.08, 0.2, 0.4], 8);
    // glowing crystals inside the passage
    for (let k = 0; k < 3; k++) cluster(K, cx + s * (HW - 0.4), y0 + 0.2 + k * 0.3, cz - 1.2 - k * 1.3, 0.7, GLOW_ICE, SFX.gem, 3, [-s * 0.6, 0]);
  }
  B.object(tunnel(cx, y0, front, back));
  B.fx.halo(cx, y0 + 2.2, cz - 3.5, 3.2, [0.06, 0.18, 0.4], 24, { spread: 4 });
  // cold breath rolling out over the sand
  for (let i = 0; i < count(14); i++) B.fx.puff(cx + B.rnd(-2, 2), y0 + B.rnd(0.3, 0.8), cz + 3, B.rnd(1.6, 2.6), { d: [B.rnd(-3, 3), -0.2, 9], a: 0.3, speed: 0.12, flat: 0.4, grow: 1.2, col: [0.85, 0.97, 1.15] });
  frost(B, cx, cz + 3, 12, 7);
}

/** The passage behind the mouth, deepening into a blue glow. */
function tunnel(cx, y0, front, back) {
  const pos = [], dep = [], idx = [], NA = 28, ND = 8;
  for (let j = 0; j <= ND; j++) {
    const t = j / ND, z = lerp(front - 0.2, back, t);
    for (let i = 0; i <= NA; i++) {
      const [px, py] = arch(i / NA, 1.08 - t * 0.12), w = Math.sin(i * 1.7 + j * 2.3) * 0.18;
      pos.push(px * (1 + w * 0.3), py + w, z - front); dep.push(t);
    }
  }
  for (let j = 0; j < ND; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const c = pos.length / 3, zb = back - front; pos.push(0, 2.2, zb); dep.push(2);
  for (let i = 0; i <= NA; i++) { const [px, py] = arch(i / NA, 1.0); pos.push(px, py, zb); dep.push(2); }
  for (let i = 0; i < NA; i++) idx.push(c, c + 1 + i, c + 2 + i);
  idx.push(c, c + 1 + NA, c + 1);
  const fl = pos.length / 3; pos.push(-HW * 1.1, 0.12, 0.3, HW * 1.1, 0.12, 0.3, -HW * 1.1, 0.12, zb, HW * 1.1, 0.12, zb); dep.push(0, 0, 1, 1);
  idx.push(fl, fl + 1, fl + 2, fl + 1, fl + 3, fl + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, uniforms: { uO: { value: new THREE.Vector3(cx, y0, front) } },
    vertexShader: `attribute float aT; varying float vT; varying vec3 vL; varying vec3 vW;
      void main(){ vT = aT; vL = position; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uO; varying float vT; varying vec3 vL; varying vec3 vW;
      vec3 wallC(float d, vec2 q){
        float n = texture2D(uNoise, q*vec2(.3,.12)).r, n2 = texture2D(uNoise, q*.6).b;
        float facet = floor(n*5.)/5.;
        vec3 c = mix(vec3(.22,.45,.72), vec3(.02,.06,.18), smoothstep(0., 5., d));
        c *= .65 + .7*facet;
        c += vec3(.05,.2,.4)*smoothstep(.55,.9,n2)*smoothstep(1.,5.,d);
        vec2 cell = floor(q*1.6); float h = hdHash(cell);
        vec2 o = fract(q*1.6)-.5-(vec2(hdHash(cell+3.),hdHash(cell+7.))-.5)*.4;
        c += vec3(.5,.9,1.6)*step(.85,h)*smoothstep(.18,.02,length(o))*(.6+.4*sin(uTime*2.+h*50.))*smoothstep(1.5,4.,d);
        return c;
      }
      void main(){
        float d = -vL.z; vec3 c;
        if (vT > 1.5) {
          vec3 D = normalize(vL - (cameraPosition - uO)); D.z = min(D.z, -.05);
          vec2 p = (vL.xy - vec2(0.,2.2))/2.8, dd = D.xy/2.8;
          float A = max(dot(dd,dd),1e-5), Bq = dot(p,dd), Cq = min(dot(p,p)-1.,0.);
          float t = min((-Bq + sqrt(max(Bq*Bq-A*Cq,0.)))/A, 60.);
          float tf = D.y < -1e-3 ? vL.y/-D.y : 1e3; t = min(t, tf);
          vec3 hp = vL + D*t; float depth = d - D.z*t;
          c = wallC(depth, vec2(atan(hp.y-2.2, hp.x+1e-4)*2.8, depth));
          c *= mix(.75, 1., smoothstep(0., .15, abs(fract(depth/3.5)-.5)));
          vec2 far = vL.xy + D.xy*(20./-D.z) - vec2(.5, 2.);
          c += vec3(.15,.5,1.1)*exp(-dot(far,far)*.18)*(.85+.15*sin(uTime*1.2));
        } else c = wallC(d, vL.y < .2 ? vec2(vL.x, d) : vec2(atan(vL.y-2.4, vL.x+1e-4)*3., d));
        gl_FragColor = vec4(hdFog(hdDim(c), vW), 1.);
      }`,
  }));
  m.position.set(cx, y0, front); m.name = 'sea-cave';
  return m;
}

/** Patches of rime draped over the sand. */
function frost(B, cx, cz, rx, rz) {
  const N = 24, pos = [], uv = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1, v = (j / N) * 2 - 1, x = cx + u * rx, z = cz + v * rz;
    pos.push(x, B.h(x, z) + 0.12, z); uv.push(u, v);
    if (i < N && j < N) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vW; void main(){
      float n = texture2D(uNoise, vW.xz*.12).r, n2 = texture2D(uNoise, vW.xz*.5).g;
      float f = 1.-length(vQ) + (n-.5)*.6 + (n2-.5)*.2;
      float a = smoothstep(.15,.55,f)*.7*smoothstep(${(WY + 0.3).toFixed(2)}, ${(WY + 0.7).toFixed(2)}, vW.y);
      if (a < .02) discard;
      vec3 c = mix(vec3(.62,.78,.95), vec3(.92,.96,1.), smoothstep(.2,.7,f+(n2-.5)*.5));
      float gl = step(.985, hdHash(floor(vW.xz*14.)))*(.5+.5*sin(uTime*3.+n2*40.));
      gl_FragColor = vec4(hdDim(hdFog(c*(uAmbSky*.9+uSunCol*.75) + gl, vW)), a);
    }`,
  }));
  m.renderOrder = 1; m.userData.noReflect = true; m.name = 'sea-frost';
  B.object(m);
}

// ---------------- floes and shores ----------------

function floe(K, r, berg) {
  const n = 7, pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, q = r * K.rnd(0.7, 1.15); return [Math.cos(a) * q, Math.sin(a) * q]; });
  K.push(0, 0, 0, 0, -HP);
  K.mat(0x9ad8f8, 'plain', SFX.ice); K.extrude(pts, -0.5, 0.22, { b: 0.08 });
  K.mat(0xf4faff, 'plain'); K.extrude(pts.map(([a, b]) => [a * 0.85, b * 0.85]), 0.2, 0.3, { b: 0.05, back: false });
  K.pop();
  if (berg) cluster(K, 0, 0.2, 0, r * 0.9, ICE, SFX.ice, 4);
}

function floes(B) {
  const R = rng(31); let placed = 0;
  const spots = [];
  for (let i = 0; i < 400 && placed < count(34); i++) {
    const [cx, cz, r] = SEA.rocks[i % 2], a = R() * TAU, d = r + 6 + R() * 12, s = 0.8 + R() * 1.8;
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (B.surf(x, z) < s + 0.8 || B.coast(x, z) < s + 1.5 || spots.some(([px, pz, ps]) => Math.hypot(px - x, pz - z) < ps + s + 0.8)) continue;
    spots.push([x, z, s]); placed++;
    B.float(x, z, R() * TAU, (K) => floe(K, s, s > 1.8 && R() < 0.6), { amp: 0.05 });
    if (s > 1.5) B.fx.foam(x, z, s * 0.9, s * 0.9, 0.8, { k: 0.6, col: COLD });
  }
}

function shores(B, { K, rocks }) {
  // west beach: ice clusters at the ends, clear of the landing
  for (const [x, z, s] of [[-29.5, 19, 1.6], [-7, 16.5, 1.4], [-27, 16.5, 1.2], [-31, 22, 1.0]]) {
    const y = B.h(x, z);
    rocks.stone(x, y, z, s * 0.9, { snow: 0.6 });
    cluster(K, x + 0.4, y + 0.3, z + 0.3, s, ICE, SFX.ice, 5);
    B.circ(x, z, s);
  }
  // east beach, where the bird keeper watches
  for (const [x, z, s] of [[12.5, 9.5, 1.5], [27.5, 9.8, 1.6], [15, 7.5, 1.2], [25, 7.6, 1.3], [11, 12.5, 0.9]]) {
    const y = B.h(x, z);
    rocks.stone(x, y, z, s * 0.9, { snow: 0.6 });
    cluster(K, x, y + 0.3, z + 0.3, s, ICE, SFX.ice, 5);
    B.circ(x, z, s);
  }
  frost(B, 20, 8, 10, 4.5);
  // wind-bent marker poles with pennants for the bird keeper
  for (const [x, z, c] of [[14.5, 10, C.sky], [25.5, 10.5, C.coral]]) {
    const y = B.h(x, z);
    piling(K, x, z, y - 0.5, y + 4.2, 0.1, WY);
    K.mat(0xf4faff); K.ball(x, y + 4.2, z, 0.16, 0.1, 0.16, 6, 4);
    flag(K, B.W, x, y + 4.0, z, 1.6, 0.6, [c, C.white], { pennant: true });
    B.circ(x, z, 0.2);
  }
  // a nest on a ledge above the beach
  for (const [x, y, z] of [[17, 7.5, 5.2], [23.5, 6, 4.6]]) {
    rocks.col(x, z - 0.8, WY - 1, y, 1.8, { taper: 0.9, crown: 0.05, snow: 0.5, tilt: 0.05, ledges: 1 });
    K.mat(0x9a7a50, 'thatch'); K.lathe(x, y - 0.1, z - 0.8, [[0.5, 0], [0.9, 0.3], [0.85, 0.5], [0.6, 0.45], [0, 0.3, 0.6]], 10);
    K.mat(0xd8f0ff, 'plain', SFX.gloss); for (let i = 0; i < 3; i++) K.ball(x + Math.cos(i * 2.1) * 0.2, y + 0.35, z - 0.8 + Math.sin(i * 2.1) * 0.2, 0.16, 0.2, 0.16, 6, 4);
  }
}
