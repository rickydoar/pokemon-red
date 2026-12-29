import * as THREE from 'three';
import { rng, lerp, clamp, smooth, fbm } from '../../../core.js';
import { toon, QUALITY } from '../../shared.js';
import { Kit, rgb, mix, mul, archPts } from '../../town/kit.js';

// Shared stone kit for the Pewter Gym hall and the rock stadium.
// Vertex channel aS: x = surface kind, y = edge wear, z = unused, w = per-piece seed.

export { Kit, rgb, mix, mul, archPts };
export const Q = QUALITY.k;
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(0.5 + 0.5 * Q, 0.65, 1.15)));
export const KIND = { cut: 0, rock: 1, brick: 2, metal: 3, glow: 4, leaf: 5, plain: 6, crystal: 7 };

export const C = {
  stone: 0xc4b29a, stoneWarm: 0xd2b48e, stoneLight: 0xe6d6ba, stoneCool: 0x9c9aa4, slate: 0x6c6e82, slateDark: 0x4a4c62,
  rock: 0xb89c84, rockWarm: 0xc99a74, rockCool: 0x9a8e94, rockDark: 0x7c7078,
  gold: 0xe8b04a, bronze: 0x9a6a40, iron: 0x45465a, red: 0xb8343a, teal: 0x2a7f8c, ember: 0xff7a28, moss: 0x6f9a44,
};

export function surf(K, col, kind = KIND.cut) { K.c = rgb(col); K.layer = kind; K.sway = 0; K.fx = 0; K.k = 1; K.phase = K.R(); return K; }

// ---------------------------------------------------------------- lighting field
/**
 * Per-scene lighting extras shared by every material in a scene.
 * fires: [{x,y,z,r,i}] baked into a top-down field.
 * pools: [{x,z,r,i}] spots of sunlight.
 * shade: [base, top0, top1, topAmt] sunlight reaching scenery = base, rising to topAmt between heights top0 and top1.
 */
export function makeField({ fires = [], pools = [], half = 48, shade = [1, 0, 1, 1], fireCol = [1.0, 0.42, 0.12], haze = [0, 0, 0, 0], hazeCol = [0.5, 0.45, 0.6], yRange = 30, fireH = 7, wobble = 0 } = {}) {
  const N = 128, data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = ((i + 0.5) / N * 2 - 1) * half, z = ((j + 0.5) / N * 2 - 1) * half;
    let f = 0, wy = 0, w = 0, p = 0;
    for (const L of fires) {
      const d = Math.hypot(x - L.x, z - L.z) / L.r; if (d >= 1) continue;
      const v = (1 - d * d) ** 2 * (L.i ?? 1); f += v; wy += L.y * v * v; w += v * v;
    }
    for (const L of pools) { const d = Math.hypot(x - L.x, z - L.z) / L.r; p = Math.max(p, smooth(1, L.core ?? 0.55, d) * (L.i ?? 1)); }
    const o = (j * N + i) * 4;
    data[o] = clamp(f / 2, 0, 1) * 255; data[o + 1] = clamp(w ? wy / w / yRange : 0, 0, 1) * 255; data[o + 2] = clamp(p, 0, 1) * 255; data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return {
    uField: { value: t }, uFieldK: { value: new THREE.Vector4(0.5 / half, yRange, fireH, wobble) },
    uShade: { value: new THREE.Vector4(...shade) }, uFireCol: { value: new THREE.Color().setRGB(...fireCol) },
    uHaze: { value: new THREE.Vector4(...haze) }, uHazeC: { value: new THREE.Color().setRGB(...hazeCol) },
    uExcite: { value: 0 },
  };
}

export const FIELD_GLSL = /* glsl */`
uniform sampler2D uField; uniform vec4 uFieldK; uniform vec4 uShade; uniform vec3 uFireCol; uniform vec4 uHaze; uniform vec3 uHazeC; uniform float uExcite;
vec4 rkField(vec3 w){ return textureLod(uField, w.xz*uFieldK.x + .5, 0.); }
float rkSun(vec3 w, vec4 f){
  float n = textureLod(uNoise, w.xz*.012 + w.y*.01, 0.).r - .5;
  return max(mix(uShade.x, uShade.w, smoothstep(uShade.y, uShade.z, w.y + n*uFieldK.w)), f.b);
}
vec3 rkFire(vec3 w, vec4 f){
  float dy = (w.y - f.g*uFieldK.y)/uFieldK.z;
  float fl = .86 + .14*sin(uTime*9. + w.x*.7 + w.z*.4)*sin(uTime*5.3 + w.z*.9);
  return uFireCol * f.r*2. * exp(-dy*dy) * fl * (1. + uExcite*.5);
}
vec3 rkHaze(vec3 c, vec3 w){
  float d = length(w - cameraPosition);
  float h = (1.-exp(-max(d-uHaze.x,0.)*uHaze.y)) * (1.-smoothstep(0., max(uHaze.z,1.), w.y)*.6);
  return mix(c, uHazeC, min(h, uHaze.w));
}
`;

// ---------------------------------------------------------------- material
export function stoneMat(F, { brick = [1.6, 0.8], strata = 1, moss = 0, scale = 1, ring = false } = {}) {
  return toon({
    vertexColors: true, key: 'rk-stone', ramp: 0.04, soft: 0.16, rim: 0.1, shade: 0xdcdcf4, amb: 1.1,
    uniforms: { ...F, uBrick: { value: new THREE.Vector4(brick[0], brick[1], strata, moss) }, uSc: { value: scale }, uRing: { value: ring ? 1 : 0 } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec3 vNw;',
    vert: 'vS = aS; vNw = normalize(mat3(modelMatrix)*objectNormal);',
    fhead: FIELD_GLSL + 'uniform vec4 uBrick; uniform float uSc; uniform float uRing; varying vec4 vS; varying vec3 vNw;',
    frag: /* glsl */`
      float kind = floor(vS.x+.5);
      vec3 Nw = normalize(vNw);
      vec3 q = vHdW*uSc;
      vec3 bw = abs(Nw)+1e-3; bw *= bw*bw; bw /= bw.x+bw.y+bw.z;
      vec4 t1 = texture2D(uNoise, q.zy*.16)*bw.x + texture2D(uNoise, q.xz*.16)*bw.y + texture2D(uNoise, q.xy*.16)*bw.z;
      vec4 t2 = texture2D(uNoise, (q.xz + q.y*.7)*.55);
      vec3 alb = diffuseColor.rgb;
      float seam = 0.;
      if (kind < 2.5) {
        alb *= .9 + .2*t1.r;
        alb *= .96 + .08*t2.a;
        alb *= mix(vec3(.93,.93,1.05), vec3(1.05,1.02,.96), smoothstep(-.3,.8,Nw.y));
      }
      if (kind == 1.) {
        // broad painted strata
        float sy = q.y*.11 + q.x*.012 + (t1.g-.5)*.12;
        float s1 = texture2D(uNoise, vec2((q.x+q.z)*.01, sy)).g;
        float s2 = texture2D(uNoise, vec2((q.x-q.z)*.02, sy*3.1)).r;
        float band = smoothstep(.42,.5,s1) - smoothstep(.62,.7,s1)*.5;
        vec3 warm = alb*vec3(1.12,.98,.88), cool = alb*vec3(.9,.92,1.04);
        alb = mix(alb, mix(cool, warm, band)*(.93+.14*smoothstep(.35,.65,s2)), uBrick.z);
        // soft chisel streaks running down faces
        float st = texture2D(uNoise, vec2((q.x*bw.z+q.z*bw.x)*.35, q.y*.05)).a;
        alb *= 1. + (st-.5)*.16*(1.-bw.y);
        alb *= 1. + vS.y*.22;
        float mv = (Nw.y-.72)*3. + (t1.g-.5)*1.6 + (t2.r-.5)*.6 + (uBrick.w-.5)*1.5;
        float moss = smoothstep(0.,.12,mv)*step(.01,uBrick.w);
        alb = mix(alb, mix(vec3(.13,.25,.06), vec3(.32,.42,.09), smoothstep(.3,.8,t1.r)), moss);
      } else if (kind == 2.) {
        vec2 b = abs(Nw.y) > .7 ? q.xz : vec2(abs(Nw.x) > abs(Nw.z) ? q.z : q.x, q.y);
        if (uRing > 0. && abs(Nw.y) < .7) b = vec2(atan(vHdW.z, vHdW.x)*30.*uSc, q.y);
        b /= uBrick.xy;
        float row = floor(b.y); b.x += mod(row,2.)*.5 + hdHash(vec2(row,3.))*.3;
        vec2 id = floor(b), fr = fract(b);
        vec2 e = min(fr, 1.-fr)*uBrick.xy; float ed = min(e.x,e.y);
        float aa = max(fwidth(ed), 1e-4);
        float h = hdHash(id+7.);
        alb *= .9 + .2*h;
        alb *= 1. + (1.-smoothstep(.03,.12,ed))*.08;
        seam = (1.-smoothstep(.025-aa*.5, .025+aa, ed)) * (1.-smoothstep(.05,.25,aa));
        alb *= 1.-seam*.4;
      } else if (kind == 0.) {
        alb *= 1. + vS.y*.15;
      } else if (kind == 5.) {
        alb *= .8 + .4*t2.b;
        alb = mix(alb*vec3(.7,.8,.9), alb*vec3(1.15,1.1,.85), smoothstep(-.4,.9,Nw.y));
      }
      diffuseColor.rgb = alb;
    `,
    outc: /* glsl */`
      vec4 fld = rkField(vHdW);
      float sunK = rkSun(vHdW, fld);
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 fire = rkFire(vHdW, fld);
      outgoingLight = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*sunK + diffuseColor.rgb*fire*(.75+.25*Nw.y);
      if (kind == 3.) {
        vec3 H = normalize(Vw + uSunDir);
        float s = pow(max(dot(Nw,H),0.), 28.);
        float fr = 1.-max(dot(Nw,Vw),0.);
        outgoingLight = outgoingLight*.85 + diffuseColor.rgb*(.18 + .25*smoothstep(-.2,.8,Nw.y)) + (diffuseColor.rgb*.6+.4)*smoothstep(.3,.6,s)*.6*max(sunK,.3) + diffuseColor.rgb*fr*fr*.4;
      } else if (kind == 4.) {
        float c = max(dot(Nw,Vw),0.);
        outgoingLight = diffuseColor.rgb*(1.6+1.4*c*c)*(.9+.1*sin(uTime*6.+vHdW.x*2.+vHdW.z)) * (1.+uExcite*.6);
      } else if (kind == 7.) {
        float c = max(dot(Nw,Vw),0.);
        float pulse = .85+.15*sin(uTime*1.3+vHdW.x*.3+vHdW.z*.2);
        outgoingLight = outgoingLight*.5 + diffuseColor.rgb*(.55+.9*c*c + vS.y*.8)*pulse*(1.+uExcite*.8);
      }
      outgoingLight = rkHaze(outgoingLight, vHdW);
    `,
  });
}

export function addMesh(parent, K, mat, cast = false, receive = true) {
  if (!K.n) return null;
  const m = new THREE.Mesh(K.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
}

// ---------------------------------------------------------------- sculpted rock
/**
 * Loft an irregular chamfered outline through rings [{y, s, x, z, k, tilt}].
 * Faces stay broad and planar; chamfers blend normals so edges read soft.
 * o.round blends face normals toward the radial direction.
 */
export function loft(K, outline, rings, o = {}) {
  const n = outline.length, ch = o.chamfer ?? 0.16, round = o.round ?? 0.15, R = o.R || K.R;
  // chamfered outline: for each corner two points
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = outline[(i + n - 1) % n], b = outline[i], c = outline[(i + 1) % n];
    pts.push([lerp(b[0], a[0], ch), lerp(b[1], a[1], ch)], [lerp(b[0], c[0], ch), lerp(b[1], c[1], ch)]);
  }
  const m = pts.length;
  const P = rings.map((r) => pts.map((p, i) => {
    const s = r.s * (r.j ? r.j[i >> 1] : 1);
    const x = p[0] * s * (r.sx ?? 1), z = p[1] * s * (r.sz ?? 1);
    return [x + (r.x || 0), r.y + x * (r.tx || 0) + z * (r.tz || 0), z + (r.z || 0)];
  }));
  const tint = Array.from({ length: n }, () => 1 + (R() - 0.5) * (o.vary ?? 0.12));
  const fn = (a, b, c) => { // outward normal for quad
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l];
  };
  const bands = [];
  for (let r = 0; r < rings.length - 1; r++) {
    const row = [];
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, A = P[r][i], B = P[r][j], Cc = P[r + 1][j], D = P[r + 1][i];
      let N = fn(A, Cc, B); const N2 = fn(A, D, Cc); N = [N[0] + N2[0], N[1] + N2[1], N[2] + N2[2]];
      const mx = (A[0] + Cc[0]) / 2 - ((rings[r].x || 0) + (rings[r + 1].x || 0)) / 2, mz = (A[2] + Cc[2]) / 2 - ((rings[r].z || 0) + (rings[r + 1].z || 0)) / 2;
      if (N[0] * mx + N[2] * mz < 0) N = [-N[0], -N[1], -N[2]];
      const l = Math.hypot(...N) || 1; row.push([N[0] / l, N[1] / l, N[2] / l]);
    }
    bands.push(row);
  }
  const crease = o.crease ?? 0.72;
  const blend = (a, b) => (b && a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > crease ? [a[0] + b[0], a[1] + b[1], a[2] + b[2]] : a);
  const prevSway = K.sway;
  for (let r = 0; r < bands.length; r++) {
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, isCh = i % 2 === 0;
      const at = (k, top) => blend(bands[r][k], bands[top ? r + 1 : r - 1]?.[k]);
      const ids = [];
      for (const [vi, top] of [[i, 0], [j, 0], [j, 1], [i, 1]]) {
        const rr = r + top, p = P[rr][vi];
        let N = isCh ? at(vi === i ? (i + m - 1) % m : j, top) : at(i, top);
        const l = Math.hypot(...N) || 1;
        const rx = p[0] - (rings[rr].x || 0), rz = p[2] - (rings[rr].z || 0), rl = Math.hypot(rx, rz) || 1;
        const ry = o.cy !== undefined ? (p[1] - o.cy) / rl : 0;
        N = [N[0] / l + (rx / rl) * round, N[1] / l + ry * round, N[2] / l + (rz / rl) * round];
        K.sway = isCh ? 1 : (rings[rr].e || 0);
        ids.push(K.v(p[0], p[1], p[2], N[0], N[1], N[2], 0, 0, (rings[rr].k ?? 1) * tint[i >> 1]));
      }
      K.quad(...ids);
    }
  }
  if (o.cap !== false) {
    const top = P[P.length - 1], r = rings[rings.length - 1];
    const c = [0, 0, 0]; for (const p of top) { c[0] += p[0] / m; c[1] += p[1] / m; c[2] += p[2] / m; }
    c[1] += o.dome || 0;
    const N = [-(r.tx || 0), 1, -(r.tz || 0)];
    K.sway = 0; const ci = K.v(c[0], c[1], c[2], ...N, 0, 0, r.k ?? 1);
    K.sway = 0.6;
    const ids = top.map((p) => K.v(p[0], p[1], p[2], N[0] + (p[0] - c[0]) * 0.15 / (r.s || 1), 1, N[2] + (p[2] - c[2]) * 0.15 / (r.s || 1), 0, 0, r.k ?? 1));
    for (let i = 0; i < m; i++) K.otri(ci, ids[i], ids[(i + 1) % m]);
  }
  K.sway = prevSway;
}

export function outline(R, n = 6, jit = 0.22) {
  const a0 = R() * 6.283;
  return Array.from({ length: n }, (_, i) => { const a = a0 + ((i + (R() - 0.5) * 0.45) / n) * 6.2832, r = 1 + (R() - 0.5) * 2 * jit; return [Math.cos(a) * r, Math.sin(a) * r]; });
}

/** Chunky boulder of radius r and height h standing at (x,y,z). */
export function boulder(K, x, y, z, r, h = r * 1.3, col = C.rock, o = {}) {
  const R = K.R, n = o.n || 6 + ((R() * 2) | 0);
  surf(K, K.vary(col, 0.07, 0.04), KIND.rock);
  const ol = outline(R, n, 0.18), j = () => ol.map(() => 0.86 + R() * 0.26);
  const ox = (R() - 0.5) * r * 0.3, oz = (R() - 0.5) * r * 0.3, tx = (R() - 0.5) * 0.3, tz = (R() - 0.5) * 0.3;
  K.push(x, y, z, R() * 6.28, (R() - 0.5) * 0.12, (R() - 0.5) * 0.12, [1, 1, o.flat ?? 0.8 + R() * 0.3]);
  const j1 = j(), j2 = j();
  loft(K, ol, [
    { y: -h * 0.15, s: r * 0.82, k: 0.55, j: j1 },
    { y: h * 0.3, s: r, k: 0.85, j: j1 },
    { y: h * 0.68, s: r * 0.9, x: ox * 0.5, z: oz * 0.5, k: 1, j: j2, tx: tx * 0.5, tz: tz * 0.5 },
    { y: h * 0.9, s: r * 0.66, x: ox, z: oz, k: 1.05, j: j2, tx, tz, e: 0.3 },
    { y: h, s: r * 0.46, x: ox, z: oz, k: 1.08, j: j2, tx, tz },
  ], { round: 0.35, cy: h * 0.4, chamfer: 0.2, crease: 0.6, dome: h * 0.04 });
  K.pop();
}

/** Tall stratified crag: a stack of leaning, ledged columns. */
export function crag(K, x, y, z, r, h, col = C.rock, o = {}) {
  const R = K.R, n = o.n || 6;
  surf(K, K.vary(col, 0.08, 0.05), KIND.rock);
  const ol = outline(R, n, 0.25);
  const tiers = o.tiers ?? clamp(Math.round(h / (r * 1.6)), 1, 5);
  const lean = o.lean ?? 0.12, lx = (o.lx ?? (R() - 0.5)) * lean * h, lz = (o.lz ?? (R() - 0.5)) * lean * h;
  const taper = o.taper ?? 0.35;
  const rings = [];
  let jj = ol.map(() => 0.9 + R() * 0.2);
  const k0 = o.k0 ?? 0.6;
  for (let t = 0; t < tiers; t++) {
    const a = t / tiers, b = (t + 1) / tiers;
    const sa = r * (1 - taper * a) * (t ? 0.97 : 1.12), sb = r * (1 - taper * b) * (t === tiers - 1 ? 1 : 1.06);
    const ka = lerp(k0, 1.05, a), kb = lerp(k0, 1.05, b);
    const tx = (R() - 0.5) * 0.25, tz = (R() - 0.5) * 0.25;
    const bev = Math.min((h / tiers) * 0.12, r * 0.12);
    const at = (u, s, k, e = 0, dy = 0) => rings.push({ y: u * h + dy, s, x: lx * u, z: lz * u, k, j: jj, tx: u > 0 ? tx : 0, tz: u > 0 ? tz : 0, e });
    at(a, sa, ka * (t ? 0.85 : 1));
    at(lerp(a, b, 0.55), lerp(sa, sb, 0.5) * 1.03, lerp(ka, kb, 0.55));
    at(b, sb, kb, 0.2, -bev);
    at(b, sb * (t === tiers - 1 ? (o.top ?? 0.82) : 0.9), kb * 1.05, 0.5);
    if (t < tiers - 1) jj = jj.map((v) => v * (0.93 + R() * 0.12));
  }
  K.push(x, y, z, o.ry ?? R() * 6.28, 0, 0, [o.sx ?? 1, 1, o.sz ?? 1]);
  loft(K, ol, rings, { round: 0.22, chamfer: 0.14, crease: 0.75, dome: r * 0.06, vary: 0.16 });
  K.pop();
}

/** Pointed spire. */
export function spire(K, x, y, z, r, h, col = C.rock, o = {}) {
  const R = K.R, ol = outline(R, o.n || 5, 0.2);
  surf(K, K.vary(col, 0.08), o.kind ?? KIND.rock);
  const lx = (R() - 0.5) * h * 0.15, lz = (R() - 0.5) * h * 0.15;
  K.push(x, y, z, R() * 6, o.rx || 0, o.rz || 0);
  loft(K, ol, [
    { y: -r * 0.3, s: r, k: 0.6 }, { y: h * 0.35, s: r * 0.82, x: lx * 0.3, z: lz * 0.3, k: 0.9 },
    { y: h * 0.4, s: r * 0.7, x: lx * 0.4, z: lz * 0.4, k: 0.95 }, { y: h * 0.75, s: r * 0.45, x: lx * 0.7, z: lz * 0.7, k: 1.05 },
    { y: h, s: r * 0.08, x: lx, z: lz, k: 1.1 },
  ], { round: 0.2, chamfer: 0.15 });
  K.pop();
}

export function crystals(K, x, y, z, s, col = 0xffb347, n = 5) {
  const R = K.R;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + R(), d = i ? s * 0.35 : 0, h = s * (i ? 0.6 + R() * 0.6 : 1.5), r = h * 0.2;
    surf(K, K.vary(col, 0.15), KIND.crystal);
    K.push(x + Math.cos(a) * d, y - r * 0.5, z + Math.sin(a) * d, -a, 0, i ? -0.35 - R() * 0.35 : 0.08);
    const ol = Array.from({ length: 6 }, (_, k) => [Math.cos(k * 1.0472) , Math.sin(k * 1.0472)]);
    loft(K, ol, [{ y: 0, s: r * 0.8, k: 0.5 }, { y: h * 0.7, s: r, k: 1 }, { y: h, s: r * 0.05, k: 1.3 }], { round: 0, chamfer: 0.08 });
    K.pop();
  }
}

// ---------------------------------------------------------------- carved pieces
const oct = (r, rot = Math.PI / 8) => Array.from({ length: 8 }, (_, i) => [Math.cos(rot + i * Math.PI / 4) * r, Math.sin(rot + i * Math.PI / 4) * r]);

/** The Boulder Badge: a faceted octagon in the XY plane facing +Z. */
export function emblem(K, x, y, z, r, { face = C.stoneLight, rim = C.gold, kind = KIND.cut } = {}) {
  K.push(x, y, z);
  surf(K, rim, KIND.metal); K.extrude(oct(r * 1.14), -r * 0.1, r * 0.12, { b: r * 0.05, back: false, smooth: 1.1 });
  surf(K, face, kind);
  const O = oct(r), I = oct(r * 0.56);
  for (let i = 0; i < 8; i++) {
    const a = O[i], b = O[(i + 1) % 8], c = I[(i + 1) % 8], d = I[i];
    const mx = (a[0] + b[0]) / 2 / r, my = (a[1] + b[1]) / 2 / r;
    K.face([[a[0], a[1], r * 0.12], [b[0], b[1], r * 0.12], [c[0], c[1], r * 0.34], [d[0], d[1], r * 0.34]], [mx * 0.6, my * 0.6, 0.8], 0.78 + 0.3 * (my * 0.8 - mx * 0.4));
  }
  K.face(I.map((p) => [p[0], p[1], r * 0.34]), [0, 0, 1], 1.05);
  K.pop();
}

/** Square carved pillar with plinth, shaft and capital. */
export function pillar(K, x, y, z, w, h, { col = C.stone, trim = C.stoneLight, base = C.slate, ry = 0, gold = true } = {}) {
  K.push(x, y, z, ry);
  const b = w * 0.06;
  surf(K, base); K.box(0, w * 0.25, 0, w * 1.4, w * 0.5, w * 1.4, { b, ao: 0.3, skip: 'y' });
  surf(K, trim); K.box(0, w * 0.62, 0, w * 1.2, w * 0.26, w * 1.2, { b, skip: 'y' });
  const y0 = w * 0.75, y1 = h - w * 0.7, drums = Math.max(1, Math.round((y1 - y0) / (w * 1.8)));
  for (let i = 0; i < drums; i++) {
    const dh = (y1 - y0) / drums;
    surf(K, K.vary(col, 0.05)); K.box(0, y0 + dh * (i + 0.5), 0, w, dh, w, { b, ao: i ? 0.05 : 0.2, skip: 'yY' });
  }
  if (gold) { surf(K, C.gold, KIND.metal); K.box(0, y1 - w * 0.12, 0, w * 1.08, w * 0.14, w * 1.08, { b: b * 0.5 }); K.box(0, y0 + w * 0.12, 0, w * 1.08, w * 0.14, w * 1.08, { b: b * 0.5 }); }
  surf(K, trim); K.box(0, y1 + w * 0.15, 0, w * 1.22, w * 0.3, w * 1.22, { b });
  surf(K, base); K.box(0, y1 + w * 0.5, 0, w * 1.45, w * 0.4, w * 1.45, { b });
  K.pop();
}

/** Brazier: stone pedestal and bronze bowl. Returns the flame anchor. */
export function brazier(K, x, y, z, s = 1, h = 1.3) {
  K.push(x, y, z, 0.39, 0, 0, s);
  const n = 8;
  surf(K, C.slate); K.lathe(0, 0, 0, [[0.55, 0, 0.7], [0.55, 0.18], [0.48, 0.24], [0.36, 0.26]], n, { crease: 0.9 });
  surf(K, C.stone); K.lathe(0, 0, 0, [[0.34, 0.25, 0.8], [0.26, h * 0.5], [0.3, h - 0.1], [0.38, h - 0.05], [0.38, h]], n, { crease: 0.9 });
  surf(K, C.gold, KIND.metal); K.lathe(0, 0, 0, [[0.3, h * 0.55], [0.33, h * 0.55 + 0.03], [0.33, h * 0.55 + 0.1], [0.3, h * 0.55 + 0.13]], n);
  surf(K, C.iron, KIND.metal);
  const sg = seg(14, 10);
  K.lathe(0, h, 0, [[0.2, -0.02, 0.7], [0.42, 0.06], [0.6, 0.2], [0.68, 0.36], [0.6, 0.38], [0.5, 0.26, 0.6]], sg);
  surf(K, C.gold, KIND.metal); K.lathe(0, h, 0, [[0.66, 0.3], [0.72, 0.33], [0.72, 0.4], [0.64, 0.41]], sg);
  for (let i = 0; i < 6; i++) { const a = i * 1.0472; K.rod([Math.cos(a) * 0.66, h + 0.36, Math.sin(a) * 0.66], [Math.cos(a) * 0.74, h + 0.62, Math.sin(a) * 0.74], 0.05, 0.015, 5); }
  surf(K, C.ember, KIND.glow); K.lathe(0, h, 0, [[0.56, 0.28, 0.6], [0.35, 0.4, 0.9], [0, 0.44, 1]], sg);
  K.pop();
  return { x, y: y + (h + 0.36) * s, z, s };
}

/** Ring of voussoirs around an arch opening in XY. */
export function archRing(K, x, y, z, r, th, depth, { n = 11, col = C.stone, key = C.stoneLight } = {}) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI + 0.006, a1 = ((i + 1) / n) * Math.PI - 0.006, mid = i === (n >> 1);
    const ro = r + th * (mid ? 1.3 : 1);
    surf(K, mid ? key : K.vary(col, 0.07));
    K.push(x, y, z);
    K.extrude([[Math.cos(a0) * r, Math.sin(a0) * r], [Math.cos(a0) * ro, Math.sin(a0) * ro], [Math.cos(a1) * ro, Math.sin(a1) * ro], [Math.cos(a1) * r, Math.sin(a1) * r]], -depth / 2, depth / 2 + (mid ? th * 0.15 : 0), { b: th * 0.08, smooth: 1.1 });
    K.pop();
  }
}

/** Wall slab in XY with an arched opening. */
export function archWall(K, w, h, ow, oh, z0, z1, b = 0.05) {
  const r = ow / 2, pts = [[-w / 2, 0], [-r, 0]];
  for (let i = 0; i <= 12; i++) { const a = Math.PI - (i / 12) * Math.PI; pts.push([Math.cos(a) * r, oh - r + Math.sin(a) * r]); }
  pts.push([r, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]);
  K.extrude(pts, z0, z1, { b });
}

/** Leafy clump for ledges. */
export function shrub(K, x, y, z, r, col = C.moss) {
  const n = 5;
  for (let i = 0; i < n; i++) {
    surf(K, K.vary(col, 0.12, 0.08), KIND.leaf);
    const a = i * 2.4, d = i ? r * 0.6 : 0, s = r * (i ? 0.55 + K.R() * 0.2 : 0.8);
    K.ball(x + Math.cos(a) * d, y + s * 0.3, z + Math.sin(a) * d, s, s * 0.75, s, 8, 5, { ao: 0.5, wob: 0.15 });
  }
}

export { rng };

/** Emit a grid of points [x,y,z,k] with per-quad normals, smoothed across gentle folds. `inside(p)` gives a point behind the surface. */
export function facets(K, G, inside, fold = 0.8) {
  const nv = G.length - 1, nu = G[0].length - 1, N = [];
  let sign = 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = G[j][i], b = G[j][i + 1], c = G[j + 1][i + 1], d = G[j + 1][i];
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
    let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    const o = inside(a, i, j); sign += n[0] * (a[0] - o[0]) + n[1] * (a[1] - o[1]) + n[2] * (a[2] - o[2]);
    N.push(n);
  }
  if (sign < 0) for (const n of N) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const n = N[j * nu + i], ids = [];
    for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      let x = 0, y = 0, z = 0;
      for (let b = dj - 1; b <= dj; b++) for (let a = di - 1; a <= di; a++) {
        const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nu || jj >= nv) continue;
        const q = N[jj * nu + ii]; if (n[0] * q[0] + n[1] * q[1] + n[2] * q[2] > fold) { x += q[0]; y += q[1]; z += q[2]; }
      }
      const p = G[j + dj][i + di]; ids.push(K.v(p[0], p[1], p[2], x, y, z, 0, 0, p[3] ?? 1));
    }
    K.quad(...ids);
  }
}

/** Sculpted cliff of buttresses. path(u) -> {x,z,nx,nz,h}; n points out of the face. */
export function cliff(K, path, { len = 100, y0 = 0, col = C.rock, col2 = C.rockWarm, depth = 4, lean = 0.08, seed = 1, cap = 10, jag = 0.2 } = {}) {
  const R = rng(seed);
  surf(K, col, KIND.rock);
  for (let u = 0; u < len;) {
    const w = depth * (1.6 + R() * 2.4), a = u / len, b = Math.min(1, (u + w) / len); u += w;
    const o = (R() - 0.4) * depth, tilt = (R() - 0.5) * depth, H = path((a + b) / 2).h * (1 + (R() - 0.5) * jag), k = 0.88 + R() * 0.22, sl = (R() - 0.5) * w * 0.3;
    const m = 4, prof = [[0, 1.2, 0.55], [0.15, 0.5, 0.8]];
    for (const L of [0.38, 0.7]) { const l = L + (R() - 0.5) * 0.14; prof.push([l, 0.2, 1.0], [l + 0.02, -0.5, 1.05], [l + 0.05, -0.55, 0.72]); }
    prof.push([0.96, -0.7, 1.05], [1, -1.3, 1.1], [1.02, -1.3 - cap / depth, 1]);
    const S = [];
    const G = prof.map(([v, po, pk]) => Array.from({ length: m + 3 }, (_, i) => {
      const f = clamp((i - 1) / m, 0, 1), s = path(lerp(a, b, f)), edge = i === 0 || i === m + 2;
      const off = o + tilt * (f - 0.5) + po * depth * (po < -1.5 ? 1 : 0.6) + Math.sin(f * Math.PI) * depth * 0.4 - lean * v * H - (edge ? depth * 3 : 0)
        + (fbm(s.x * 0.12 + v * 2 + seed, s.z * 0.12 + v, 2) - 0.5) * depth;
      return [s.x + s.nx * off, y0 + v * H + (f - 0.5) * sl * v, s.z + s.nz * off, pk * k];
    }));
    for (let i = 0; i < m + 3; i++) S.push(path(lerp(a, b, clamp((i - 1) / m, 0, 1))));
    K.c = mix(col, col2, R());
    facets(K, G, (p, i) => [p[0] - S[i].nx, p[1] - 0.5, p[2] - S[i].nz], 0.75);
  }
}

/** Irregular rock tube along a list of points, for natural arches. */
export function rockTube(K, pts, rad, col = C.rock, { n = 9, flat = 1, seed = 3 } = {}) {
  surf(K, col, KIND.rock);
  const R = rng(seed), cur = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const M = pts.length * 4, fr = cur.computeFrenetFrames(M, false), P = cur.getSpacedPoints(M);
  const jit = Array.from({ length: n }, () => 0.85 + R() * 0.3);
  const G = P.map((c, j) => Array.from({ length: n + 1 }, (_, i) => {
    const a = ((i % n) / n) * 6.2832, t = j / M, r = rad(t) * jit[i % n] * (0.85 + 0.3 * fbm(t * 8 + seed, (i % n) * 0.7, 2));
    const d = fr.normals[j].clone().multiplyScalar(Math.cos(a) * r).addScaledVector(fr.binormals[j], Math.sin(a) * r * flat);
    return [c.x + d.x, c.y + d.y, c.z + d.z, 0.7 + 0.35 * clamp(d.y / r + 0.5, 0, 1)];
  }));
  facets(K, G, (p, i, j) => P[j].toArray(), 0.7);
}
