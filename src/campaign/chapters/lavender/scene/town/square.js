import * as THREE from 'three';
import { shader } from '../../../../../hd/shared.js';
import { along } from '../../../../geo.js';
import { M, C, STONES, BLOOMS, WHITE, HP, TAU, PI, LOW, Q, seg, mul, mix, lit, prism, faces, lancet, shift, ring, disc, flame, candles, bouquet, bloom, stoneBench, ballRelief, curve, face, TOWN, lerp } from './kit.js';
import { lanes, SQUARE_R, APPROACH_W, COURT, paved, approach } from './plan.js';

const A8 = PI / 8;

/** Water of the memorial fountain: two pools and the streams between them. */
function fountainWater(pools, streams) {
  const P = [], U = [], D = [], I = [];
  const v = (x, y, z, u, w, d) => { P.push(x, y, z); U.push(u, w); D.push(...d); return P.length / 3 - 1; };
  for (const [y, r, hit] of pools) {
    const n = 40, d = [0, r, hit], c = v(0, y, 0, 0, 0, d);
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; v(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a) * r, Math.sin(a) * r, d); if (i) I.push(c, c + i + 1, c + i); }
  }
  streams.forEach(([a, r0, y0, r1, y1, w], k) => {
    const ca = Math.cos(a), sa = Math.sin(a), d = [1, k * 0.37, 0];
    for (const side of [0, 1]) {
      let prev;
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, r = lerp(r0, r1, Math.sqrt(t)), y = lerp(y0, y1, t * t * 0.8 + t * 0.2), ww = w * (0.8 + t * 0.5);
        const o = side ? [ca * ww * 0.6, 0, sa * ww * 0.6] : [-sa * ww, 0, ca * ww];
        const A = v(ca * r - o[0], y, sa * r - o[2], -1, t, d), B = v(ca * r + o[0], y, sa * r + o[2], 1, t, d);
        if (prev) I.push(prev[0], prev[1], B, prev[0], B, A); prev = [A, B];
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 aD; varying vec2 vU; varying vec3 vD; varying vec3 vW; void main(){ vU = uv; vD = aD; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 vU; varying vec3 vD; varying vec3 vW;
      void main(){
        vec3 V = normalize(cameraPosition - vW), c; float a = 1.;
        if (vD.x < .5) {
          float r = length(vU), dd = abs(r - vD.z);
          float n1 = texture2D(uNoise, vU * .3 + uTime * vec2(.03, .02)).b, n2 = texture2D(uNoise, vU * .41 - uTime * vec2(.02, -.03)).b;
          float wob = texture2D(uNoise, vU * .9 + uTime * .1).a - .5;
          float rip = smoothstep(.7, 1., sin(dd * 12. - uTime * 4. + wob * 2.)) * exp(-dd * 2.2);
          c = mix(vec3(.10, .10, .32), vec3(.22, .22, .52), smoothstep(0., vD.y, r)) + smoothstep(.62, .95, (n1 + n2) * .5 + .1) * vec3(.2, .18, .4);
          c += vec3(.35, .25, .6) * exp(-r * .9) * .6;
          c = mix(c, hdSky(reflect(-V, vec3(0., 1., 0.))), pow(1. - max(V.y, 0.), 3.) * .5);
          c = mix(c, vec3(.85, .85, 1.1), clamp(rip * .3 + (1. - smoothstep(0., .15, dd + wob * .15)) * .6 + smoothstep(vD.y - .1, vD.y, r) * .3, 0., 1.));
        } else {
          float e = 1. - abs(vU.x), n = texture2D(uNoise, vec2(vU.x * .15 + vD.y, vU.y * 1.2 - uTime * 1.5)).r;
          c = mix(vec3(.35, .4, .7), vec3(.75, .78, .95), smoothstep(.3, .9, e * .5 + n * .7));
          a = smoothstep(0., .7, e) * (.3 + .4 * n);
        }
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), a);
      }`,
  }));
  m.renderOrder = 3; m.userData.noReflect = true; m.name = 'lav-fountain';
  return m;
}

/** Stone lotus. */
function lotus(K, x, y, z, r, col, n = 8, open = 1) {
  for (let ringI = 0; ringI < 2; ringI++) for (let i = 0; i < n; i++) {
    const a = ((i + ringI * 0.5) / n) * TAU, L = r * (ringI ? 0.75 : 1), up = ringI ? 1.1 : 0.55 * (2 - open);
    K.push(x, y, z, -a);
    K.mat(mul(col, ringI ? 1.08 : 0.95), 'stone');
    K.grid(2, 4, (u, v) => { const w = Math.sin(PI * Math.min(0.98, v * 0.9 + 0.1)) * L * 0.32; return [L * v * Math.cos(up * v * 1.2 + 0.2), L * v * Math.sin(up * (0.5 + v)) + Math.abs(u - 0.5) * w * 0.6, (u - 0.5) * 2 * w, 0.75 + v * 0.35]; }, { two: true });
    K.pop();
  }
}

function memorial(B) {
  const [x, z, R] = TOWN.memorial, y = B.h(x, z), K = B.K;
  K.push(x, y, z);
  const n = seg(40, 24);
  // stepped basin
  K.mat(C.stone2, 'stone'); K.lathe(0, -0.3, 0, [[R + 0.35, 0, 0.7], [R + 0.35, 0.42], [R + 0.25, 0.48], [R - 0.2, 0.48]], n);
  K.mat(C.stone, 'masonry'); K.lathe(0, 0.15, 0, [[R - 0.15, 0, 0.75], [R - 0.2, 0.45]], n);
  const caps = 20;
  for (let i = 0; i < caps; i++) {
    const a = (i / caps) * TAU;
    K.mat(K.vary(C.pale, 0.05), 'stone'); K.rbox(Math.cos(a) * (R - 0.3), 0.68, Math.sin(a) * (R - 0.3), (TAU * (R - 0.3)) / caps - 0.03, 0.18, 0.55, 0, -a + HP, 0, { b: 0.04 });
  }
  K.mat(C.dark, 'stone'); K.lathe(0, 0.2, 0, [[R - 0.5, 0.45, 0.8], [R - 0.55, 0, 0.5], [0, 0, 0.4]], n);
  // pedestal and upper bowl
  K.mat(C.stone3, 'stone');
  prism(K, 0, 0.2, 0, [[1.25, 0, 0.7], [1.2, 0.5], [0.95, 0.65], [0.85, 1.5], [1.0, 1.6]], 8, A8);
  faces(K, 0.9, 8, (hw, j) => { if (j % 2) ballRelief(K, 0, 1.3, -0.02, 0.24, C.pale, 0.06); else { K.mat(C.gold, 'plain', M.gloss); for (let k = 0; k < 3; k++) K.box(0, 1.45 - k * 0.15, 0.0, 0.4 - k * 0.08, 0.04, 0.06, { b: 0 }); } }, A8);
  K.mat(C.pale, 'stone'); K.lathe(0, 1.75, 0, [[0.8, 0, 0.7], [1.3, 0.2, 0.85], [1.75, 0.5], [1.85, 0.62], [1.7, 0.66], [1.6, 0.5, 0.6], [0, 0.45, 0.5]], n);
  // four spouts
  const streams = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; streams.push([a, 1.8, 2.36, 2.15, 0.55, 0.07]); }
  // the monument: a slender shrine of four arches around a spirit flame
  K.mat(C.stone3, 'stone'); prism(K, 0, 2.2, 0, [[0.75, 0, 0.8], [0.7, 0.5], [0.55, 0.65], [0.55, 1.3], [0.75, 1.45], [0.75, 1.6], [0, 1.6]], 8, A8);
  K.mat(C.gold, 'plain', M.gloss); prism(K, 0, 3.0, 0, [[0.57, 0], [0.57, 0.1]], 8, A8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI / 4, ca = Math.cos(a), sa = Math.sin(a);
    K.mat(C.pale, 'stone'); K.cyl(ca * 0.62, 3.8, sa * 0.62, 0.1, 0.08, 1.3, 8);
    K.tube(curve([[ca * 0.62, 5.05, sa * 0.62], [ca * 0.6, 5.5, sa * 0.6], [ca * 0.3, 5.95, sa * 0.3], [0, 6.3, 0]], 8), (t) => 0.1 - t * 0.04, 6);
  }
  lotus(K, 0, 3.8, 0, 0.55, C.pale, 8, 0.9);
  flame(K, 0, 4.0, 0, 0.24, 0.95, [0.75, 0.6, 1.7]);
  K.mat(C.gold, 'plain', M.gloss); K.lathe(0, 6.2, 0, [[0.14, 0], [0.08, 0.15], [0.16, 0.32], [0.05, 0.5], [0, 1.1]], 8);
  ring(K, 0, 5.1, 0, 0.66, 0.04, 20, 4);
  B.glow(0, 4.4, 0, 2.6, [0.3, 0.22, 0.65]);
    // floating candle boats and offerings on the rim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2, r = 2.0 + (i % 2) * 0.25, px = Math.cos(a) * r, pz = Math.sin(a) * r;
    if (i % 2) { K.mat(0x4e7a5a, 'plain'); K.cyl(px, 0.55, pz, 0.2, 0.2, 0.02, 8, { b: 0 }); bloom(K, px, 0.6, pz, 0.13, i % 4 === 1 ? 0xf4eeff : 0xd0b0ff, [0, 1, 0]); }
    else { K.mat(0xe8dcc8); K.cyl(px, 0.55, pz, 0.1, 0.14, 0.05, 6, { b: 0 }); candles(K, px, 0.6, pz, 1, 0.7); }
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + PI / 4, px = Math.cos(a) * (R - 0.3), pz = Math.sin(a) * (R - 0.3);
    K.mat(C.stone2, 'stone'); K.rbox(px, 0.5, pz, 0.7, 1.1, 0.7, 0, -a, 0, { b: 0.05, ao: 0.2 });
    K.mat(C.pale, 'stone'); K.rbox(px, 1.08, pz, 0.82, 0.12, 0.82, 0, -a, 0, { b: 0.03 });
    candles(K, px, 1.14, pz, 3, 1.2);
    B.glow(px, 1.5, pz, 0.8, [0.4, 0.2, 0.07]);
  }
  K.pop();
  const w = fountainWater([[0.56, R - 0.5, 2.2], [2.33, 1.68, 0.8]], streams);
  w.position.set(x, y, z); B.add(w);
  B.A.circ(x, z, R, 0); B.ctx.take(x, z, R + 1);
  B.wisps.push([x, y + 0.5, z, 4, 5, 0]);
}

/** Curved raised bed of lavender around the square. */
function arcBed(B, a0, a1, r0, r1) {
  const [cx, cz] = TOWN.square, K = B.K, rm = (r0 + r1) / 2, n = Math.max(2, Math.round(((a1 - a0) * rm) / 0.9));
  const P = (a, r) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  for (let i = 0; i < n; i++) {
    const a = lerp(a0, a1, (i + 0.5) / n), len = ((a1 - a0) / n) * rm;
    const [mx, mz] = P(a, rm), y = B.h(mx, mz);
    K.push(mx, y, mz, -a + HP);
    K.mat(0x5a4650, 'soil'); K.box(0, 0.1, 0, len + 0.08, 0.5, r1 - r0, { b: 0 });
    for (const s of [-1, 1]) { K.mat(K.vary(K.pick(STONES), 0.06), 'stone'); K.box(0, 0.15, s * (r1 - r0) / 2, len * (1 + (s * (r1 - r0)) / 2 / rm) + 0.02, 0.7, 0.26, { b: LOW ? 0 : 0.04, ao: 0.25 }); }
    if (i === 0 || i === n - 1) { K.mat(C.stone2, 'stone'); K.box((i ? -1 : 1) * len / 2, 0.15, 0, 0.26, 0.7, r1 - r0 + 0.26, { b: 0.04 }); }
    K.pop();
    B.A.rect(mx, mz, len / 2 + 0.05, (r1 - r0) / 2 + 0.1, -a + HP);
    B.ctx.take(mx, mz, 1.2);
    for (const o of [-0.3, 0.3]) { const [px, pz] = P(a + o / rm * 0.5, rm + o * (r1 - r0) * 0.8); B.flora.lavender(px, y + 0.33, pz, 0.95); }
  }
}

/** Ceremonial arch where the approach leaves the square. */
function arch(B, x, z, ry) {
  const hw = 4.4, H = 7.4;
  B.put(x, z, ry, (K) => {
    for (const s of [-1, 1]) {
      K.mat(C.stone2, 'stone'); K.box(s * hw, 0.3, 0, 1.3, 1.2, 1.3, { b: 0.06, ao: 0.25 });
      K.mat(C.pale, 'stone'); K.box(s * hw, 0.98, 0, 1.1, 0.18, 1.1, { b: 0.04 });
      K.mat(0x6a5a78, 'wood'); K.cyl(s * hw, 1.0, 0, 0.34, 0.28, H - 1.0, 12, { k0: 0.8 });
      K.mat(C.gold, 'plain', M.gloss); for (const y of [1.3, H - 1.6]) K.cyl(s * hw, y, 0, 0.39, 0.39, 0.14, 12);
      // side strut
      K.mat(0x5a4c68, 'wood'); K.cyl(s * (hw + 1.3), -0.3, 0, 0.18, 0.16, 3.3, 8);
      for (const y of [1.4, 2.6]) K.box(s * (hw + 0.65), y, 0, 1.5, 0.18, 0.18, { b: 0.03 });
      K.mat(C.slateDark, 'clay'); K.lathe(s * (hw + 1.3), 3.0, 0, [[0.35, 0], [0, 0.4]], 4, { a0: PI / 4 });
      // hanging lantern
      K.mat(C.iron); K.box(s * (hw - 1.1), H - 1.55, 0, 0.03, 0.7, 0.03, { b: 0 });
      K.mat(lit(0xffb868, 1.7), 'plain', M.emit); K.ball(s * (hw - 1.1), H - 2.25, 0, 0.3, 0.4, 0.3, 10, 7, { ao: 0.3 });
      K.mat(C.iron); for (const q of [-1, 1]) K.cyl(s * (hw - 1.1), H - 2.25 + q * 0.4 - 0.05, 0, 0.16, 0.16, 0.1, 8);
      B.glow(s * (hw - 1.1), H - 2.25, 0, 1.8);
    }
    const beam = (y, ext, lift, th, dp, col, tex = 'wood') => {
      K.mat(col, tex);
      const pts = Array.from({ length: 13 }, (_, i) => { const u = (i / 12) * 2 - 1; return [u * (hw + ext), y + lift * u ** 4, 0]; });
      K.sweep(pts, [[-dp, -th], [dp, -th], [dp, th], [-dp, th]]);
    };
    beam(H - 1.2, 0.9, 0.05, 0.18, 0.16, 0x6a5a78);
    beam(H, 1.5, 0.5, 0.24, 0.26, 0x6a5a78);
    beam(H + 0.36, 1.9, 0.65, 0.14, 0.42, C.slateDark, 'clay');
    K.mat(C.deep, 'wood'); K.box(0, H - 0.6, 0, 1.3, 1.2, 0.3, { b: 0.04 });
    for (const f of [0, PI]) { K.push(0, 0, 0, f); ballRelief(K, 0, H - 0.6, 0.16, 0.38, C.gold, 0.06); K.pop(); }
    // paper streamers
    for (let i = -3; i <= 3; i++) {
      if (!i || Math.abs(i) === 3) continue;
      K.mat(0xf0ecf8, 'cloth'); K.phase = K.R(); K.swayFn = (a, b) => Math.max(0, H - 1.4 - b) * 0.25;
      for (let k = 0; k < 3; k++) K.face([[i * 0.9 + (k % 2) * 0.1 - 0.08, H - 1.4 - k * 0.22, 0.05], [i * 0.9 + (k % 2) * 0.1 + 0.08, H - 1.4 - k * 0.22, 0.05], [i * 0.9 + (k % 2) * 0.1 + 0.08, H - 1.62 - k * 0.22, 0.08], [i * 0.9 + (k % 2) * 0.1 - 0.08, H - 1.62 - k * 0.22, 0.08]], [0, 0, 1]);
      K.swayFn = null;
    }
  }, { space: 0 });
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const sd of [-1, 1]) for (const o of [hw, hw + 1.3]) { const px = x + sd * o * c, pz = z - sd * o * s; B.A.circ(px, pz, o === hw ? 0.65 : 0.25); B.ctx.take(px, pz, 1.2); }
}

export function buildSquare(B) {
  const [cx, cz] = TOWN.square;
  memorial(B);
  // find the stretches of the rim that no path crosses
  const rim = SQUARE_R + 1.3, N = 120, free = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, x = cx + Math.cos(a) * rim, z = cz + Math.sin(a) * rim;
    free.push(lanes.d(x, z) > 1.6 && paved.d(x, z) > 1.0 && B.clear(x, z, 1.2) && !B.inBuilding(x, z, 2.5));
  }
  const start = free.indexOf(false);
  const runs = [];
  for (let i = 0, s = -1; i <= N; i++) {
    const on = i < N && free[(start + i) % N];
    if (on && s < 0) s = i;
    if (!on && s >= 0) { if (i - s > 4) runs.push([((start + s + 0.5) / N) * TAU, ((start + i - 1.5) / N) * TAU]); s = -1; }
  }
  for (const [a0, a1] of runs) {
    const len = (a1 - a0) * rim, mid = (a0 + a1) / 2;
    for (const a of [a0 - 0.06, a1 + 0.06]) B.lamp(cx + Math.cos(a) * (rim - 0.3), cz + Math.sin(a) * (rim - 0.3), -a, 1.15);
    if (len > 9) {
      const g = 2.2 / rim;
      arcBed(B, a0 + 0.05, mid - g, rim - 0.7, rim + 0.7); arcBed(B, mid + g, a1 - 0.05, rim - 0.7, rim + 0.7);
      const bx = cx + Math.cos(mid) * (rim + 0.2), bz = cz + Math.sin(mid) * (rim + 0.2);
      B.put(bx, bz, face(bx, bz, cx, cz), stoneBench, { box: [1.05, 0.35], space: 1.3 });
    } else arcBed(B, a0 + 0.05, a1 - 0.05, rim - 0.7, rim + 0.7);
  }

  // the approach
  let L = 0; for (let i = 0; i < approach.length - 1; i++) L += Math.hypot(approach[i + 1][0] - approach[i][0], approach[i + 1][1] - approach[i][1]);
  const at = (d, o) => along(approach, d / L, o);
  const g0 = at(17, 0);
  arch(B, g0.x, g0.z, g0.fwd);
  for (let d = 21.5; d < L - 6; d += 5) for (const s of [-1, 1]) {
    const p = at(d, s * (APPROACH_W + 1.1));
    if (B.clear(p.x, p.z, 0.4)) B.lamp(p.x, p.z, p.yaw, 1.1);
  }
  // lavender borders between the lanterns
  for (const s of [-1, 1]) for (let d = 19; d < L - 7; d += 0.7 / Math.sqrt(Math.max(0.5, Q))) {
    for (const o of [2.3, 3.1]) {
      const p = at(d + Math.sin(d * 12.9 + o) * 0.2, s * (APPROACH_W + o));
      if (B.clear(p.x, p.z, -0.6) && paved.d(p.x, p.z) > 0.8) B.flora.lavender(p.x, B.h(p.x, p.z), p.z, 1.0);
    }
  }
  // forecourt: braziers of remembrance and flanking stones
  const [fx, fz, fhw, fhd] = COURT;
  for (const s of [-1, 1]) {
    B.put(fx + s * (fhw + 0.6), fz + fhd - 1.2, 0, (K) => {
      K.mat(C.stone2, 'stone'); prism(K, 0, -0.3, 0, [[0.9, 0, 0.7], [0.85, 0.7], [0.6, 0.85]], 8, A8);
      K.mat(C.pale, 'stone'); prism(K, 0, 0.5, 0, [[0.5, 0, 0.8], [0.4, 1.2], [0.7, 1.4], [0.7, 1.55], [0, 1.55]], 8, A8);
      K.mat(C.bronze, 'plain', M.gloss); K.lathe(0, 2.05, 0, [[0.25, 0], [0.7, 0.35], [0.8, 0.5], [0.7, 0.5], [0.5, 0.35, 0.5]], 12);
      flame(K, 0, 2.35, 0, 0.42, 1.2, [0.7, 0.55, 1.7]);
      B.glow(0, 2.9, 0, 3, [0.28, 0.2, 0.6]); B.pool(0, 0, 5, [0.16, 0.12, 0.36]);
    }, { r: 0.85, space: 1.6 });
    // rows of small memorial tablets along the sides of the court
    for (let k = 0; k < 4; k++) {
      const x = fx + s * (fhw + 3.2), z = fz - 2.5 + k * 1.9;
      if (!B.clear(x, z, 0.5)) continue;
      B.put(x, z, -s * HP, (K) => tablet(K, k + (s > 0 ? 1 : 0)), { r: 0.45, space: 0.9 });
    }
  }
  B.wisps.push([fx, B.h(fx, fz), fz, 9, 6, 0]);
}

/** Small memorial tablet facing +Z. */
export function tablet(K, v = 0, s = 1) {
  const col = K.vary(K.pick(STONES), 0.06), kind = v % 5;
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(mul(col, 0.85), 'stone'); K.box(0, 0.05, 0, 1.05, 0.4, 0.7, { b: 0.04, ao: 0.3 });
  K.mat(col, 'stone');
  const bv = LOW ? 0 : 0.04;
  if (kind === 0) { // rounded headstone
    K.extrude(shift([[-0.38, 0], [0.38, 0], ...Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * PI) * 0.38, 0.75 + Math.sin((i / 8) * PI) * 0.38])], 0, 0.25), -0.12, 0.12, { b: bv });
    ballRelief(K, 0, 1.0, 0.12, 0.15, mul(col, 1.1), 0.03);
    K.mat(mul(col, 0.55)); for (let i = 0; i < 3; i++) K.box(0, 0.72 - i * 0.11, 0.125, 0.4 - i * 0.07, 0.035, 0.01, { b: 0 });
  } else if (kind === 1) { // stacked pillar
    K.box(0, 0.38, 0, 0.75, 0.26, 0.55, { b: bv });
    K.box(0, 1.0, 0, 0.46, 1.0, 0.42, { b: bv, ao: 0.15 });
    prism(K, 0, 1.5, 0, [[0.33, 0], [0, 0.22]], 4, PI / 4);
    K.mat(mul(col, 0.5)); for (let i = 0; i < 4; i++) K.box(0, 1.3 - i * 0.16, 0.215, 0.1, 0.1, 0.01, { b: 0 });
  } else if (kind === 2) { // five-element stupa
    K.box(0, 0.45, 0, 0.6, 0.4, 0.6, { b: bv });
    K.ball(0, 0.88, 0, 0.28, 0.25, 0.28, 10, 6);
    prism(K, 0, 1.08, 0, [[0.36, 0], [0.36, 0.06], [0.12, 0.3]], 4, PI / 4);
    K.lathe(0, 1.36, 0, [[0.1, 0], [0.2, 0.12], [0.18, 0.18]], 8); K.lathe(0, 1.52, 0, [[0.08, 0], [0.14, 0.12], [0, 0.36]], 8);
  } else if (kind === 3) { // pointed slab
    K.extrude(shift(lancet(0.8, 1.35, 4), 0, 0.25), -0.11, 0.11, { b: bv });
    K.mat(mul(col, 0.7), 'stone'); K.extrude(shift(lancet(0.56, 1.05, 4), 0, 0.38), 0.1, 0.125, { b: 0, back: false });
    K.mat(C.gold, 'plain', M.gloss); K.extrude(shift([[0, 0.16], [0.08, 0], [0, -0.16], [-0.08, 0]], 0, 1.05), 0.12, 0.15, { b: 0, back: false });
  } else { // ball on a plinth
    K.box(0, 0.55, 0, 0.6, 0.6, 0.5, { b: bv, ao: 0.15 }); K.box(0, 0.9, 0, 0.72, 0.1, 0.6, { b: bv });
    K.mat(mul(col, 1.08), 'stone'); K.ball(0, 1.25, 0, 0.3, 0.3, 0.3, 12, 8);
    K.mat(mul(col, 0.6), 'stone'); K.cyl(0, 1.22, 0, 0.31, 0.31, 0.06, 12, { b: 0, top: false });
    disc(K, 0, 1.25, 0.26, 0.1, 0.07, 8);
  }
  if (!LOW && v % 2) { K.mat(C.moss, 'leaf', M.leaf); K.ball(0.3, 0.26, 0.15, 0.25, 0.06, 0.2, 6, 3, { wob: 0.2 }); }
  if (v % 3 !== 2) bouquet(K, -0.32, 0.25, 0.24, 0.9, v % 2 ? WHITE : BLOOMS);
  if (v % 3 === 0 || v % 3 === 2) candles(K, 0.3, 0.25, 0.24, 2, 0.8);
  K.pop();
}
