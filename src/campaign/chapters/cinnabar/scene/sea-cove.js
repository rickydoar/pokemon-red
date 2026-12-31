import * as THREE from 'three';
import { shader } from '../../../../hd/shared.js';
import { curve as path } from '../../../geo.js';
import { SEA } from '../layout/sea.js';
import { STONE } from './sea-rock.js';
import { SFX, WY, HP, TAU, Q, count, seg, mix, hring, shard, cluster, scallop } from './sea-kit.js';
import { coral } from './sea-props.js';
import { palm, leafy, bloom, blade, cycad } from './sea-flora.js';

// Moonpool Cove: a hidden lagoon ringed by violet rock, with a crescent arch, a glowing pool,
// crystals and drifting lights.

const GEMS = [0x6a48d8, 0x3a88e0, 0xb050c8, 0x40c0c0];
const MOONLEAF = [[0x2a6a78, 0x4aa8a8, 0x9ae0d0], [0x3a5a90, 0x6a90c8, 0xb0c8f0]];
const MARBLE = 0xe4e0f4;

export function buildCove(B) {
  const { K, L, rocks } = B.region('cove', 300), [mx, mz, ry] = SEA.coveMon;
  rocks.pal = STONE.moon;
  const fx = Math.sin(ry), fz = Math.cos(ry), rx = fz, rz = -fx; // forward and right of the resident
  const at = (a, b) => [mx + rx * a + fx * b, mz + rz * a + fz * b];

  // ---- the ring of rock ----
  const walls = B.D.water.filter((s) => s.cut && s.path && s.path[0][0] < -60 && s.path[0][1] < 0);
  // close the gap on the far side so the lagoon feels enclosed
  walls.push({ path: [[-100, -46], [-104, -39], [-104, -32]], w: 3.2 });
  for (const w of walls) {
    const P = path(w.path, w.w);
    P.forEach(([x, z], i) => {
      const back = Math.min(1, Math.max(0, (Math.hypot(x + 70, z - 10) - 24) / 30));
      const h = 5 + back * 7 + B.rnd(0, 3), r = w.w * B.rnd(1.0, 1.25);
      const dx = -85 - x, dz = -35 - z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d;
      // ordinary stone outside and violet stone inside, so the cove hides from passing surfers
      rocks.pal = STONE.warm;
      const top = rocks.col(x - ux * 1.2 + B.rnd(-0.6, 0.6), z - uz * 1.2 + B.rnd(-0.6, 0.6), WY - 3, h, r, { taper: B.rnd(0.6, 0.8), crown: B.rnd(0.2, 0.5), turf: 0.55 });
      if (i % 2 === 0) rocks.stone(x - ux * r + B.rnd(-2, 2), WY, z - uz * r + B.rnd(-2, 2), B.rnd(1, 1.8));
      rocks.pal = STONE.moon;
      rocks.col(x + ux * 1.6, z + uz * 1.6, WY - 3, h - 1.5, r * 0.85, { taper: 0.7, crown: 0.4, turf: 0.3 });
      // crystals on the inner face
      const ix = x + ux * r * 1.25, iz = z + uz * r * 1.25;
      if (i % 2 === 1 && B.surf(ix, iz) > 0.5) {
        cluster(K, ix, WY + 0.2, iz, B.rnd(1.4, 2.4), [GEMS[i % 4], GEMS[(i + 1) % 4]], SFX.gem, 4, [ux * 0.5, uz * 0.5]);
        if (i % 4 === 1) B.fx.halo(ix, 1.5, iz, 4, [0.16, 0.1, 0.32], 6);
      }
      if (i % 5 === 0) palm(K, L, top[0], top[1] - 0.5, top[2], { h: B.rnd(4, 6), dir: Math.atan2(-uz, -ux) + B.rnd(-1, 1), lean: 1.8, lite: Q < 0.6 });
    });
  }
  // the way in: a low cleft under a heavy span of ordinary rock, screened by staggered stacks
  rocks.pal = STONE.warm;
  {
    const a = [-86, -14.5], b = [-70, -19];
    const top = rocks.arch(a, b, 10, 3.4, { turf: 0.6, roof: [5.0, 5.5, 3.6] });
    for (const [t, o, s, hh] of [[0.22, 0.8, 3.2, 2.2], [0.45, -0.6, 3.0, 0.8], [0.66, 0.6, 3.4, 3.2], [0.86, -0.4, 2.8, 1.4]]) {
      const x = a[0] + (b[0] - a[0]) * t + o * 0.27, z = a[1] + (b[1] - a[1]) * t + o;
      const s0 = rocks.col(x, z, top - 4.5, top + hh, s, { taper: 0.65, crown: 0.45, turf: 0.6, ground: top - 6 });
      if (hh > 3) palm(K, L, s0[0], s0[1] - 0.6, s0[2], { h: 5, dir: 1.6, lean: 2.2, lite: Q < 0.6 });
      else if (hh > 2) cycad(L, s0[0], s0[1] - 0.4, s0[2], 2);
    }
    // shoulders that narrow the view from the lane, kept clear of the channel
    for (const [x, z, r, h] of [[-83.8, -7.5, 3.2, 7], [-89, -10, 3.4, 5.5], [-81.5, 0.5, 2.6, 4.5], [-69, -14.5, 2.6, 6.5], [-66.5, -17, 2.6, 4.5]]) {
      const s = rocks.stack(x, z, r, h, { turf: 0.55, n: 3, skirt: 0 });
      if (h > 6.8) palm(K, L, s[0], s[1] - 0.5, s[2], { h: 5, dir: 0.3, lean: 2.4, lite: Q < 0.6 });
      B.fx.foam(x, z, r, r, 2);
    }
    B.fx.halo(-80, 2.5, -22, 0, [0.1, 0.08, 0.25], 10, { spread: 4 });
  }
  rocks.pal = STONE.moon;

  // ---- crescent arch behind the resident ----
  const [ax, az] = at(0, -5.8), ay = B.h(mx, mz) - 0.1;
  B.at(K, ax, az, ry, (K, S) => {
    // stepped dais
    K.mat(0xb8b0d8, 'stone'); K.lathe(0, -1.5, 0, [[3.2, -2, 0.7], [3.2, 1.8], [2.9, 1.85], [2.9, 2.1], [0, 2.1]], 28);
    for (let i = 0; i < 2; i++) K.lathe(0, -1.5, 0, [[3.6 + i * 0.4, -2, 0.7], [3.6 + i * 0.4, 1.6 - i * 0.2], [3.0, 1.6 - i * 0.2]], 28, { a0: 0.9, arc: 1.35 });
    K.mat(0x80c0ff, 'plain', SFX.lamp); K.lathe(0, 0.4, 0, [[2.92, 0], [2.92, 0.08]], 28);
    // the moonpool itself
    K.mat(MARBLE, 'stone'); K.lathe(0, 0.6, 0.6, [[2.2, 0], [2.25, 0.35], [2.05, 0.45], [1.9, 0.35], [1.9, 0.1]], 28);
    K.mat(0x5a70e0, 'plain', SFX.water);
    K.grid(24, 3, (u, v) => { const t = u * TAU, r = 1.95 * (1 - v); return [Math.cos(t) * r, 0.92, 0.6 + Math.sin(t) * r, 0.7 + v * 0.9]; }, { n: () => [0, 1, 0] });
    // great crescent
    crescent(K, 0, 4.6, -1.2, 3.5);
    K.mat(MARBLE, 'stone'); K.lathe(0, 0.5, -1.2, [[0.9, 0], [0.6, 0.4], [0.4, 0.8], [0.7, 1.1], [0, 1.2]], 12);
    // flanking pillars with floating orbs
    for (const s of [-1, 1]) {
      K.mat(MARBLE, 'stone'); K.lathe(s * 4.6, -1.2, 1.2, [[0.7, -1.5], [0.6, 1.6], [0.35, 1.9], [0.3, 4.2], [0.55, 4.5], [0.5, 4.7], [0, 4.6]], 10);
      K.mat(0x9a80ff, 'plain', SFX.lamp); hring(K, s * 4.6, 2.2, 1.2, 0.34, 0.05, 12, 4);
      K.mat(0x7090ff, 'plain', SFX.gem); K.phase = s; K.ball(s * 4.6, 4.2, 1.2, 0.4, 0.4, 0.4, 12, 8, { ao: 0 });
      S.circ(s * 4.6, 1.2, 0.7);
      cluster(K, s * 3.0, -0.3, -0.5, 1.8, [GEMS[s > 0 ? 0 : 1], GEMS[2]], SFX.gem, 5, [s * 0.4, 0]);
    }
    S.circ(0, 0, 3.1);
    // giant shell cradling a pearl in the pool
    K.push(0, 0.9, -0.2, 0, -0.2); scallop(K, 1.5, 0xe8d8ff, SFX.pearl, 11, 5); K.pop();
    K.mat(0xc8c0ff, 'plain', SFX.gem); K.ball(0, 1.35, 0.3, 0.38, 0.38, 0.38, 14, 10, { ao: 0 });
  }, ay);
  B.fx.halo(ax, ay + 5, az, 8, [0.14, 0.12, 0.3], 40, { spread: 8, fall: -4, size: 0.1 });
  const [px, pz] = at(0, -5.2);
  B.fx.halo(px, ay + 1.4, pz, 3.5, [0.1, 0.16, 0.4], 16, { spread: 2.5, fall: -4, size: 0.08 });

  // ---- inlaid moon phases on the sand around the resident ----
  const [sx, sz] = at(0, 1.5);
  B.object(sigil(B, sx, sz, 4));
  // small lights ringing the inlay
  for (let i = 0; i < 12; i++) {
    const t = ((i + 0.5) / 12) * TAU, [x, z] = at(Math.cos(t) * 4.5, 1.5 + Math.sin(t) * 4.5), y = B.h(x, z);
    if (Math.hypot(x - ax, z - az) < 3.8 || Math.sin(t) > 0.8) continue;
    K.mat(MARBLE, 'stone'); K.lathe(x, y - 0.2, z, [[0.24, 0], [0.17, 0.45], [0, 0.48]], 7);
    shard(K, x, y + 0.25, z, 0.6, 0.13, 0, 0, GEMS[i % 2 ? 1 : 0], SFX.gem);
  }

  // ---- palms, flowers and stones on the islet ----
  for (const [a, b, h] of [[-6.8, 2.5, 6.5], [7, 3.5, 7], [-5, 6.8, 5.5]]) {
    const [x, z] = at(a, b);
    palm(K, L, x, B.h(x, z), z, { h, pal: MOONLEAF[a > 0 ? 1 : 0], dir: Math.atan2(z - mz, x - mx), lean: 2, bark: 0xa89cb8, nut: 0xd0b0ff });
    B.circ(x, z, 0.35);
  }
  for (const [a, b, s] of [[6.5, 6.5, 1.0], [-4.2, 8.6, 0.9], [8, 0.5, 1.2], [-7, 0.5, 1.0]]) {
    const [x, z] = at(a, b), y = B.h(x, z);
    rocks.stone(x, y, z, s * 0.7);
    cluster(K, x, y + 0.2, z, s, [GEMS[a > 0 ? 2 : 3], GEMS[0]], SFX.gem, 4);
    B.circ(x, z, s * 0.7);
    B.fx.halo(x, y + 1, z, 2.2, [0.14, 0.1, 0.3]);
  }
  for (let i = 0; i < count(70); i++) {
    const t = B.R() * TAU, d = B.rnd(3.5, 9), x = -85 + Math.cos(t) * d, z = -35 + Math.sin(t) * d * 0.8, y = B.h(x, z);
    const side = Math.abs((x - mx) * rx + (z - mz) * rz);
    if (y < -0.5 || side < 2.6 || Math.hypot(x - sx, z - sz) < 5 || Math.hypot(x - ax, z - az) < 3.8) continue;
    if (i % 4 === 0) leafy(L, x, y, z, 1, { c0: 0x2a5a80, c1: 0x60c0c0 });
    else moonflower(K, L, x, y, z, GEMS[i % 4]);
  }

  // ---- lotus lights and coral in the lagoon ----
  for (let i = 0, n = 0; i < 200 && n < count(26); i++) {
    const t = B.R() * TAU, d = B.rnd(10, 17), x = -85 + Math.cos(t) * d * 1.1, z = -35 + Math.sin(t) * d * 0.9;
    if (B.coast(x, z) < 1.2) continue;
    n++;
    if (B.surf(x, z) < 0.5 && n % 3) { coral(K, x, B.h(x, z), z, B.rnd(0.8, 1.3), [0xff80b0, 0xb090ff, 0x70d0ff][n % 3]); continue; }
    B.float(x, z, t, (K) => lotus(K, GEMS[n % 4], B.rnd(0.8, 1.3)), { amp: 0.04 });
  }
  // a couple of lights just outside the cleft, the only hint from outside
  for (const [x, z] of [[-80.5, -10], [-70.5, -7]]) B.float(x, z, 0, (K) => lotus(K, GEMS[1], 0.8), { amp: 0.05 });
  for (let i = 0; i < count(10); i++) {
    const t = (i / 10) * TAU;
    B.fx.puff(-85 + Math.cos(t) * 13, -0.2, -35 + Math.sin(t) * 11, 5, { d: [-Math.sin(t) * 6, 0.3, Math.cos(t) * 6], a: 0.22, speed: 0.05, flat: 0.35, col: [0.85, 0.8, 1.2] });
  }
  B.fx.halo(-85, 3, -35, 0, [0.2, 0.18, 0.4], 60, { spread: 14, fall: -5, size: 0.1 });
  B.object(lagoon(-85, -35));
}

function crescent(K, x, y, z, R) {
  // a thick tapered crescent opening up and to the right
  const n = seg(28, 16), a0 = 0.9, a1 = 0.9 + TAU - 1.9;
  const pts = [], rad = (t) => 0.04 + Math.pow(Math.sin(t * Math.PI), 0.8) * R * 0.2;
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([x + Math.cos(a) * R, y + Math.sin(a) * R, z]); }
  K.push(x, y, z, 0, 0, 0, [1, 1, 0.6]);
  const loc = pts.map(([a, b]) => [a - x, b - y, 0]);
  K.mat(0xb8a070, 'plain', SFX.gem); K.phase = 0.2;
  K.tube(loc, rad, 10, { k: (t) => 0.8 + 0.3 * Math.sin(t * Math.PI) });
  K.pop();
  // stars caught in the curve
  for (const [sx, sy, s] of [[0.8, 0.5, 0.7], [1.9, -0.5, 0.4], [0.2, 1.7, 0.35], [2.2, 1.5, 0.5]]) {
    K.push(x + sx, y + sy, z, 0, 0, 0.3 * s);
    K.mat(0x90b0ff, 'plain', SFX.gem); K.phase = s;
    for (let k = 0; k < 4; k++) { K.push(0, 0, 0, 0, 0, k * HP); K.lathe(0, 0, 0, [[s * 0.28, 0, 0.7], [0, s, 1.3]], 4, { crease: 2 }); K.pop(); }
    K.pop();
  }
}

function moonflower(K, L, x, y, z, col) {
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + x, h = 0.4 + i * 0.15, tx = x + Math.cos(a) * 0.2, tz = z + Math.sin(a) * 0.2;
    K.mat(0x3a8a80); K.tube([[x, y - 0.1, z], [x + Math.cos(a) * 0.1, y + h * 0.6, z + Math.sin(a) * 0.1], [tx, y + h, tz]], 0.015, 3);
    bloom(L, tx, y + h, tz, 0.2, mix(col, 0xffffff, 0.3), Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4, SFX.lamp, 5, 0xffffff);
    blade(L, x, y, z, a + 1, 0.45, 0.14, 1.0, 0.8, 0x2a6a80, 0x60b0b0, 0.03, 3);
  }
}

function lotus(K, col, s) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(0x3a9a88); K.lathe(0, 0.02, 0, [[0.6, 0], [0, 0.03]], 10, { arc: TAU * 0.9 });
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + r * 0.5, c = Math.cos(a), d = Math.sin(a), o = r ? 0.22 : 0.38, h = r ? 0.45 : 0.28;
    K.mat(mix(col, 0xffffff, r ? 0.4 : 0.15), 'plain', SFX.lamp);
    const P = (u, v, w) => [c * u - d * w, v, d * u + c * w];
    const q = [P(0.05, 0.05, 0), P(o * 0.7, h * 0.5, 0.12), P(o, h, 0), P(o * 0.7, h * 0.5, -0.12)];
    K.face(q, [c * 0.5, 1, d * 0.5], [0.5, 0.8, 1.1, 0.8]); K.face(q, [-c * 0.5, -0.2, -d * 0.5], 0.7);
  }
  K.mat(0xffe0a0, 'plain', SFX.lamp); K.ball(0, 0.2, 0, 0.1, 0.1, 0.1, 6, 4);
  K.pop();
}

/** Glowing rings and moon phases laid over the sand. */
function sigil(B, cx, cz, R) {
  const N = 16, pos = [], uv = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const u = (i / N) * 2 - 1, v = (j / N) * 2 - 1, x = cx + u * R, z = cz + v * R;
    pos.push(x, B.h(x, z) + 0.14, z); uv.push(u, v);
    if (i < N && j < N) { const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `varying vec2 vQ; void main(){ vQ=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vQ; void main(){
      float r = length(vQ), a = atan(vQ.y, vQ.x);
      float ring = (1.-smoothstep(.025,.045,abs(r-.94))) + (1.-smoothstep(.02,.035,abs(r-.62)));
      float k = (a/6.2832+.5)*8., id = floor(k), f = fract(k)-.5;
      vec2 q = vec2(f*.785*0.78, r-.78);
      float disc = 1.-smoothstep(.09,.11,length(q));
      float cut = 1.-smoothstep(.09,.11,length(q-vec2((id-3.5)*.05,0.)));
      float moon = disc*(1.-cut*(1.-step(7.,id)));
      float ticks = step(.8, fract(a*7.64+uTime*.1))*(1.-smoothstep(.02,.03,abs(r-.55)));
      float pulse = .7+.3*sin(uTime*1.5 - r*6.);
      float line = clamp(ring+moon+ticks*.6, 0., 1.);
      float pool = (1.-smoothstep(.9,.98,r))*.5;
      vec3 c = mix(vec3(.16,.14,.5), vec3(.75,.9,1.9)*pulse, line);
      gl_FragColor = vec4(hdDim(c), max(pool, line*.95));
    }`,
  }));
  m.renderOrder = 1; m.userData.noReflect = true; m.name = 'sea-sigil';
  return m;
}

/** Violet shimmer over the lagoon water. */
function lagoon(cx, cz) {
  const g = new THREE.CircleGeometry(24, 40).rotateX(-HP).translate(cx, WY + 0.08, cz);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, uniforms: { uC: { value: new THREE.Vector2(cx, cz) } },
    vertexShader: `varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec2 uC; varying vec3 vW; void main(){
      vec2 p = vW.xz-uC; float r = length(p*vec2(.9,1.15))/20.;
      float a = texture2D(uNoise, p*.08+vec2(uTime*.02,uTime*.01)).b, b = texture2D(uNoise, p*.11-vec2(uTime*.015,-uTime*.02)).b;
      float caus = smoothstep(.6,.95,1.-min(a,b)*1.6);
      float n = texture2D(uNoise, p*.03+uTime*.01).r;
      vec3 c = mix(vec3(.35,.25,.95), vec3(.2,.7,1.), n) + caus*vec3(.5,.6,1.);
      float wave = (1.-smoothstep(0.,.03,abs(fract(r*3.-uTime*.08)-.5)))*.3;
      gl_FragColor = vec4(hdDim(c+wave), (1.-smoothstep(.6,1.,r))*(.38+caus*.3));
    }`,
  }));
  m.renderOrder = 1; m.userData.noReflect = true; m.name = 'sea-lagoon';
  return m;
}
