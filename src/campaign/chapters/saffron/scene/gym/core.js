import * as THREE from 'three';
import { clamp, rng } from '../../../../../core.js';
import { toon, shader, QUALITY } from '../../../../../hd/shared.js';
import { CKit, rgb, mix, mul, curve, seg, PI, TAU } from '../../../../../hd/rooms/civic/kit.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { Mesh3 } from '../../../../../hd/cave/geo.js';
import { crystal, cluster } from '../../../../../hd/cave/forms.js';
import { glc } from '../../../../../hd/cave/mats.js';
import { GYM } from '../../layout/gym.js';

// Shared palette, state, geometry builder and surface material of Saffron Gym.

export { rgb, mix, mul, curve, seg, PI, TAU, glc, clamp };
export const Q = QUALITY.k;
export const count = (n, min = 1) => Math.max(min, Math.round(n * clamp(Q, 0.45, 1.3)));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

export const C = {
  gold: 0xe0a848, goldL: 0xf8d080, goldD: 0xa87030,
  ink: 0x2a2458, indigo: 0x3c3480, violet: 0x6a50b8, lilac: 0xb4a4e8, pearl: 0xe4dcfa, silver: 0xc8d0f0,
  rock: 0x5a4c8c, rockD: 0x3a3268,
  magenta: 0xff3cc8, pink: 0xff78d8, cyan: 0x30d8ff, azure: 0x4a80ff, purple: 0xa45cff, teal: 0x30f0c8, amber: 0xffb040,
};

/** Per-sigil look: floor tones, glow colors and the underside. */
export const THEMES = {
  gate: { base: '#4a3f96', base2: '#5a4cae', deep: '#2a2466', pale: '#a898e8', glow: C.magenta, glow2: C.cyan, stone: 0x8c7cd0, under: 'rock' },
  moon: { base: '#3a4a98', base2: '#4658aa', deep: '#1e2862', pale: '#a8c0f4', glow: 0x58c8ff, glow2: 0xa8b8ff, stone: 0x8c9ce0, under: 'crystal' },
  comet: { base: '#2c4a8c', base2: '#36589c', deep: '#182a60', pale: '#90d0f0', glow: C.cyan, glow2: C.azure, stone: 0x7898d8, under: 'rock' },
  eye: { base: '#5a3488', base2: '#6a3e98', deep: '#321a5c', pale: '#e0a0e8', glow: C.magenta, glow2: C.purple, stone: 0xa07cc8, under: 'crystal' },
  star: { base: '#33388a', base2: '#3e449c', deep: '#1c1e58', pale: '#b0b4f4', glow: 0x70b0ff, glow2: C.amber, stone: 0x8488d8, under: 'rock' },
  mirror: { base: '#4c5aa4', base2: '#5c6ab4', deep: '#2a306e', pale: '#c0d8ff', glow: 0x80e8ff, glow2: 0xd090ff, stone: 0xa0a8e0, under: 'crystal' },
  dream: { base: '#6a4aa0', base2: '#7a58b0', deep: '#3e2a74', pale: '#f0b8f0', glow: C.pink, glow2: 0xb090ff, stone: 0xc0a0e0, under: 'cloud' },
  secret: { base: '#24405e', base2: '#2c4c6c', deep: '#12223c', pale: '#80c8c8', glow: C.teal, glow2: C.purple, stone: 0x5c7c9c, under: 'crystal' },
  sun: { base: '#46348e', base2: '#54409e', deep: '#261a5e', pale: '#c8a8f0', glow: C.magenta, glow2: C.cyan, stone: 0x9c88d8, under: 'crystal' },
};
export const themeOf = (o) => THEMES[o.sigil] || THEMES.gate;
/** How far the visible platform reaches past the walkable disc. */
export const lipOf = (o) => (o.sigil === 'sun' ? 1.0 : o.rad < 6 ? 0.7 : 0.9);

/** World point on an island: `deg` clockwise from north, `out` metres beyond the walkable rim. */
export const rim = (o, deg, out = 0) => { const a = (deg * PI) / 180, r = o.rad + out; return [o.x + Math.sin(a) * r, o.z - Math.cos(a) * r]; };
/** Yaw that turns local +Z from that rim point toward the island centre. */
export const inward = (deg) => (-deg * PI) / 180;

// ---------------------------------------------------------------- shared state
export function makeState() {
  const s = GYM.rooms.sanctum;
  return {
    uMood: { value: new THREE.Vector4(0, 0, 0, 0) }, // x awaken, y calm, z voice flash, w sanctum clock
    uPulseW: { value: new THREE.Vector4(s.x, s.z, -100, 0) }, // centre xz, radius, strength
    uLand: { value: new THREE.Vector4(0, 0, 0, 0) }, // landing xz, radius, strength
    uEye: { value: new THREE.Vector4(0, 1, 0, 0) }, // player target, w cutaway
    uSanct: { value: new THREE.Vector3(s.x, s.z, s.rad) },
  };
}

export const STATE_GLSL = /* glsl */`
uniform vec4 uMood; uniform vec4 uPulseW; uniform vec4 uLand; uniform vec4 uEye; uniform vec3 uSanct;
float gWave(vec2 p){
  if (uPulseW.w <= 0.) return 0.;
  float d = length(p - uPulseW.xy) - uPulseW.z;
  float a = exp(-d*d*.05) + .7*exp(-(d+8.)*(d+8.)*.1) + .45*exp(-(d+15.)*(d+15.)*.15);
  return a*uPulseW.w;
}
float gLand(vec2 p){
  if (uLand.w <= 0.) return 0.;
  float d = length(p - uLand.xy) - uLand.z;
  return exp(-d*d*1.2)*uLand.w;
}
// Pieces hovering just south of the sanctum sink away while the player stands there.
float gSink(){ return smoothstep(uSanct.y + uSanct.z + 8., uSanct.y + uSanct.z + 2., uEye.z); }
float gSanct(vec2 p){ return 1. - smoothstep(uSanct.z+4., uSanct.z+14., length(p-uSanct.xy)); }
// Scenery between the camera and the player dissolves.
float gCut(vec3 w){
  if (uEye.w <= 0. || w.y < .6) return 1.;
  // only things well in front of the player, or right at the lens
  float ahead = length(w.xz - uEye.xz);
  vec3 ax = uEye.xyz - cameraPosition; float L = length(ax); ax /= max(L, 1e-3);
  vec3 r = w - cameraPosition; float t = dot(r, ax);
  if (t > L - 1.2) return 1.;
  vec3 e = r - ax*t; e.y *= .75;
  float rad = mix(3.2, 1.7, clamp(t/L, 0., 1.));
  float k = smoothstep(rad*.7, rad*1.5, length(e));
  k = mix(k, 1., smoothstep(L-5., L-3., t));
  k = max(k, 1. - smoothstep(3., 5., ahead));
  k = min(k, smoothstep(1.5, 4., length(r)));
  return mix(1., k, uEye.w);
}
vec3 gHaze(vec3 c, vec3 w){
  float d = length(w - cameraPosition);
  float f = smoothstep(30., 170., d)*.8;
  float deep = smoothstep(-4., -30., w.y)*.8;
  vec3 h = mix(${glc(0x1c1450)}, ${glc(0x3a1460)}, uMood.x);
  h = mix(h, ${glc(0x1c2a70)}, uMood.y*.6);
  return mix(c, h, max(f, deep));
}
`;

// ---------------------------------------------------------------- builder
export const S = { stone: 0, marble: 1, gold: 2, glow: 3, cloth: 4, gem: 5, rock: 6, rune: 7, mirror: 8, cloud: 9, moon: 10, orb: 11, silver: 12 };

const tmpM = new Mesh3(2048);

/** CKit with per-piece motion baked into extra attributes, so every moving prop shares one draw call. */
export class GKit extends CKit {
  constructor(seed = 1) { super(seed); this.moves = []; }
  stone(c) { return this.m(c, S.stone, 'stone'); }
  marble(c) { return this.m(c, S.marble, 'plain'); }
  gold(c = C.gold) { return this.m(c, S.gold, 'plain'); }
  silver(c = C.silver) { return this.m(c, S.silver, 'plain'); }
  glow(c, k = 1.6) { return this.m(mul(c, k), S.glow); }
  rune(c, k = 1.6) { return this.m(mul(c, k), S.rune); }
  cloth(c) { return this.m(c, S.cloth, 'cloth'); }
  rock(c) { return this.m(c, S.rock, 'stone'); }
  cloud(c) { return this.m(c, S.cloud); }

  /**
   * Animate everything built in fn around `p` (local coords).
   * o: axis, spin (rad/s), swing (rad, oscillates instead), bob, phase, lift (rise when awakened),
   *    sanct (follows the sanctum clock), look (turns toward the player), drift (slow wander), sink (drops out of the sanctum's sightline)
   */
  move(p, o, fn) {
    const v0 = this.n;
    const w = this.world(p[0], p[1], p[2]);
    const ax = V(...(o.axis || [0, 1, 0])).transformDirection(this.M);
    const mode = o.look ? 3 : o.swing ? 1 : 0;
    const rec = { v0, v1: 0, a: [w.x, w.y, w.z, o.spin ?? 0.3], b: [ax.x, ax.y, ax.z, o.bob ?? 0], c: [o.phase ?? this.R() * TAU, mode + (o.sanct ? 8 : 0) + (o.sink ? 16 : 0), o.lift ?? 0, o.swing ?? o.drift ?? 0] };
    this.moves.push(rec); fn(); rec.v1 = this.n;
    return this;
  }

  /** Copy cave-style crystals into this kit. */
  gems(fn) {
    tmpM.n = 0; tmpM.ni = 0; fn(tmpM, this.R);
    const M = tmpM, base = this.n, keep = [this.layer, this.fx, this.c, this.sway, this.phase, this.k];
    this.layer = 0; this.fx = S.gem; this.sway = 0; this.k = 1;
    for (let i = 0; i < M.n; i++) {
      const a = i * 3, b = i * 4;
      this.c = [M.C[a], M.C[a + 1], M.C[a + 2]]; this.phase = M.D[b + 3]; this.sway = M.D[b + 2] % 1;
      this.rawUV(this.v(M.P[a], M.P[a + 1], M.P[a + 2], M.N[a], M.N[a + 1], M.N[a + 2]), M.D[b + 1], M.D[b]);
    }
    for (let i = 0; i < M.ni; i += 3) this.tri(base + M.I[i], base + M.I[i + 1], base + M.I[i + 2]);
    [this.layer, this.fx, this.c, this.sway, this.phase, this.k] = keep;
    return this;
  }
  gem(p, dir, len, rad, col, both = false) { return this.gems((M, R) => crystal(M, R, V(...p), V(...dir), len, rad, col, R() * 0.99, { both })); }
  cluster(p, dir, size, col, n = 6, alt) { return this.gems((M, R) => cluster(M, R, V(...p), V(...dir), size, col, n, alt)); }

  /** Flat-shaded triangle with outward normal away from `c`. */
  facet(a, b, c, ctr, k = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nx * (a[0] + b[0] + c[0] - 3 * ctr[0]) + ny * (a[1] + b[1] + c[1] - 3 * ctr[1]) + nz * (a[2] + b[2] + c[2] - 3 * ctr[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const id = [a, b, c].map((p) => this.v(p[0], p[1], p[2], nx, ny, nz, p[0] + p[2], p[1], k));
    this.otri(id[0], id[1], id[2]);
  }
  /** Faceted star or bipyramid in XY. */
  star(n, r0, r1, d, rot = PI / 2, alt) {
    const P = (i) => { const a = rot + (i / (n * 2)) * TAU, r = i % 2 ? r1 : (alt && i % 4 ? r0 * alt : r0); return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
    for (let i = 0; i < n * 2; i++) for (const s of [1, -1]) this.facet(P(i), P(i + 1), [0, 0, d * s], [0, 0, 0], i % 2 ? 0.85 : 1.1);
    return this;
  }
  /** Faceted spindle along Y. */
  spindle(x, y, z, r, up, down, n = 6, mid = 0) {
    const P = (i, h) => { const a = (i / n) * TAU; return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]; }, c = [x, y, z];
    for (let i = 0; i < n; i++) {
      const k = 0.85 + 0.25 * ((i * 0.618) % 1);
      this.facet(P(i, mid), P(i + 1, mid), [x, y + up, z], c, k);
      this.facet(P(i, -mid), P(i + 1, -mid), [x, y - down, z], c, k * 0.9);
      if (mid) { this.facet(P(i, -mid), P(i + 1, -mid), P(i + 1, mid), c, k); this.facet(P(i, -mid), P(i + 1, mid), P(i, mid), c, k); }
    }
    return this;
  }
  /** Lumpy faceted rock. */
  lump(x, y, z, rx, ry, rz, n = 7, m = 4) {
    const rows = [];
    for (let j = 0; j <= m; j++) {
      const t = (j / m) * PI, row = [];
      for (let i = 0; i < n; i++) { const a = ((i + (j % 2) * 0.5) / n) * TAU, w = 0.78 + this.R() * 0.4; row.push(j === 0 || j === m ? [x, y + Math.cos(t) * ry, z] : [x + Math.cos(a) * Math.sin(t) * rx * w, y + Math.cos(t) * ry * (0.9 + this.R() * 0.2), z + Math.sin(a) * Math.sin(t) * rz * w]); }
      rows.push(row);
    }
    const c = [x, y, z];
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const a = rows[j][i], b = rows[j][(i + 1) % n], d = rows[j + 1][i], e = rows[j + 1][(i + 1) % n], k = 0.8 + this.R() * 0.35;
      if (j > 0) this.facet(a, b, d, c, k);
      if (j < m - 1) this.facet(b, e, d, c, k * 0.95);
    }
    return this;
  }
  /** Band around Y with a rectangular section. */
  band(x, y, z, r, w, h, n = 48, o = {}) {
    const b = Math.min(w, h) * 0.3, r0 = r - w / 2, r1 = r + w / 2, y0 = -h / 2, y1 = h / 2;
    return this.lathe(x, y, z, [[r0 + b, y0], [r1 - b, y0], [r1, y0 + b], [r1, y1 - b], [r1 - b, y1], [r0 + b, y1], [r0, y1 - b], [r0, y0 + b], [r0 + b, y0]], n, { crease: 0.5, ...o });
  }
  /** Upright band in XY. */
  hoop(r, w, h, n = 48, o) { this.push(0, 0, 0, 0, PI / 2); this.band(0, 0, 0, r, w, h, n, o); return this.pop(); }

  geometry() {
    const g = super.geometry();
    const A = new Float32Array(this.n * 4), B = new Float32Array(this.n * 4), D = new Float32Array(this.n * 4);
    for (let i = 0; i < this.n; i++) B[i * 4 + 1] = 1;
    // inner moves were pushed later and win
    for (const m of this.moves) for (let i = m.v0; i < m.v1; i++) { A.set(m.a, i * 4); B.set(m.b, i * 4); D.set(m.c, i * 4); }
    g.setAttribute('aPiv', new THREE.BufferAttribute(A, 4)); g.setAttribute('aAx', new THREE.BufferAttribute(B, 4)); g.setAttribute('aMo', new THREE.BufferAttribute(D, 4));
    if (g.boundingSphere) g.boundingSphere.radius += 4;
    return g;
  }
}

export function gymMat(u, { moving = false, cut = true } = {}) {
  return toon({
    vertexColors: true, key: `saff-gym-${moving ? 'm' : 's'}${cut ? 'c' : ''}`, soft: 0.18, ramp: 0.0, amb: 1.1, rim: 0.18, shade: 0xe8e0ff,
    uniforms: { ...u, uSurf: { value: surfaceArray() } },
    vhead: /* glsl */`attribute vec4 aS; varying vec4 vS; varying vec2 vT;
      ${moving ? `attribute vec4 aPiv; attribute vec4 aAx; attribute vec4 aMo; uniform vec4 uMood; uniform vec4 uEye;
      vec3 gRot(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v*c + cross(k, v)*s + k*dot(k, v)*(1.-c); }
      float gAng(){
        float mode = mod(aMo.y, 8.); float clk = mod(aMo.y, 16.) > 7. ? uMood.w : uTime;
        if (mode > 2.5) { vec2 d = uEye.xz - aPiv.xz; return clamp(atan(d.x, d.y), -aPiv.w, aPiv.w); }
        if (mode > .5) return sin(clk*aPiv.w + aMo.x)*aMo.w;
        return clk*aPiv.w;
      }` : ''}`,
    vnorm: moving ? 'objectNormal = gRot(objectNormal, aAx.xyz, gAng());' : '',
    vert: /* glsl */`vS = aS; vT = uv;
      if (aS.z == 4. && aS.y > 0.) { float ph = aS.w*6.283 + position.x*.8; transformed.z += aS.y*sin(uTime*1.6 + ph + position.y*1.4); transformed.x += aS.y*.5*sin(uTime*1.1 + ph*1.3); }
      ${moving ? `transformed = aPiv.xyz + gRot(transformed - aPiv.xyz, aAx.xyz, gAng());
        transformed.y += aAx.w*sin(uTime*.9 + aMo.x*1.7) + aMo.z*uMood.x;
        if (aMo.y > 15.) { float sk = smoothstep(${(GYM.rooms.sanctum.z + GYM.rooms.sanctum.rad + 8).toFixed(1)}, ${(GYM.rooms.sanctum.z + GYM.rooms.sanctum.rad + 2).toFixed(1)}, uEye.z); transformed = aPiv.xyz + (transformed - aPiv.xyz)*(1. - sk*.6) - vec3(0., sk*12., 0.); }
        if (mod(aMo.y, 8.) < .5 && aMo.w > 0.) { transformed.x += aMo.w*sin(uTime*.13 + aMo.x*3.1); transformed.z += aMo.w*cos(uTime*.11 + aMo.x*2.3); }` : ''}`,
    fhead: `uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT; ${STATE_GLSL}`,
    frag: /* glsl */`
      ${cut ? '{ float ck = gCut(vHdW); if (ck < 1. && ck <= hdIGN(gl_FragCoord.xy)*.98+.01) discard; }' : ''}
      float fx = floor(vS.z + .5);
      float n1 = texture2D(uNoise, vHdW.xz*.07 + vHdW.y*.05).r;
      if (fx == 0. || fx == 4. || fx == 6.) diffuseColor.rgb *= texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb*1.25*(.92 + n1*.16);
      if (fx == 1.) {
        float n = texture2D(uNoise, vHdW.xy*.17 + vHdW.z*.13).g;
        diffuseColor.rgb *= 1. - .14*(1. - smoothstep(0., .06, abs(sin((vHdW.x + vHdW.y*1.3 + vHdW.z)*1.8 + n*8.))));
      }
      if (fx == 10.) {
        vec4 mn = texture2D(uNoise, vHdL.xy*.23 + vHdL.z*.17);
        diffuseColor.rgb *= mix(.78, 1.05, smoothstep(.35, .6, mn.r)) * (1. - .15*smoothstep(.6, .8, mn.b));
      }
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float nv = max(dot(Nw, Vw), 0.), fr = 1. - nv;
      vec3 alb = diffuseColor.rgb;
      float sn = gSanct(vHdW.xz), wake = uMood.x*sn, wave = gWave(vHdW.xz) + gLand(vHdW.xz)*.6;
      vec3 psy = mix(${glc(C.magenta)}, ${glc(C.cyan)}, .5 + .5*sin(vHdW.x*.15 + vHdW.z*.1 + uTime*.3));
      // light from the void below and a coloured edge
      float under = smoothstep(.2, -.8, Nw.y);
      outgoingLight += alb*(${glc(0x8a50ff)}*under*.45 + psy*smoothstep(.6, .95, fr)*.22);
      outgoingLight += (alb + .06)*${glc(C.pink)}*wave*.7;
      float boost = 1. + wake*.4 + wave*1.2;
      if (fx == 1.) {
        vec3 H = normalize(Vw + uSunDir);
        outgoingLight += (alb*.5 + .5)*smoothstep(.35, .6, pow(max(dot(Nw, H), 0.), 40.))*.25*hdShadow + (alb*.5 + .3)*fr*fr*.25;
      } else if (fx == 2. || fx == 12.) {
        vec3 R = reflect(-Vw, Nw);
        float band = smoothstep(-.3, .6, R.y);
        float streak = smoothstep(.7, .95, sin(R.x*5. + R.z*4. + R.y*3. + vHdW.y*.7));
        vec3 H = normalize(Vw + uSunDir);
        float s = smoothstep(.4, .7, pow(max(dot(Nw, H), 0.), 20.));
        vec3 lo = fx == 2. ? vec3(.36, .2, .16) : vec3(.25, .25, .5);
        vec3 m = mix(alb*lo, alb*1.05, band*.6 + hdLit*.3);
        outgoingLight = m*(.7 + .35*hdShadow) + alb*streak*.3 + (alb*.6 + .4)*s*.7*hdShadow + alb*fr*fr*.3 + alb*wave*.6;
        outgoingLight += alb*wake*.25;
      } else if (fx == 3.) {
        outgoingLight = alb*(.85 + .4*nv)*(.93 + .07*sin(uTime*2. + vHdW.x*.7 + vHdW.z))*boost;
      } else if (fx == 4.) {
        outgoingLight += alb*fr*fr*.4;
      } else if (fx == 5.) {
        float h = vT.y, uu = vT.x, bev = step(1.5, vS.w), f = fract(vS.w), seed = vS.y;
        vec3 sat = alb*alb*1.5, deep = sat*.3 + vec3(.02, .01, .07), mid = mix(alb, sat, .6)*1.05, hot = mix(alb, vec3(1.), .22)*1.8;
        vec3 R = refract(-Vw, Nw, .7);
        float q1 = texture2D(uNoise, (vHdW + R*.9).xy*.25 + vHdW.z*.17 + seed).r;
        float key = dot(Nw, normalize(vec3(.55, .35, .75)));
        float g = clamp(h*.55 + (smoothstep(-.7, .9, key)*.75 + f*.35)*.55 + (q1 - .5)*.3 - .1, 0., 1.3);
        vec3 c = mix(deep, mid, smoothstep(.1, .68, g));
        c = mix(c, hot, smoothstep(.8, 1.25, g + (1. - abs(uu))*.1));
        float gl = fract(h*1.1 + uu*.22 + f*7. + dot(Vw.xz, Nw.zx)*.5);
        c += mix(alb, vec3(1.), .5)*smoothstep(0., .02, gl)*(1. - smoothstep(.1, .13, gl))*.35*step(.5, f)*(1. - bev);
        c = mix(c, mix(mid, hot, .3 + .4*h), max(bev*.6, smoothstep(.88, 1., abs(uu))*.45));
        c += mid*smoothstep(.8, 1., sin(h*4. - uTime*1.2 + seed*6.283)*.5 + .5)*.35;
        outgoingLight = c*(.9 + .1*sin(uTime*1.4 + seed*6.283))*(1. + wake*.35 + wave*1.);
      } else if (fx == 6.) {
        float v = texture2D(uNoise, vHdW.xy*.11 + vHdW.z*.09).g;
        float vein = (1. - smoothstep(0., .025, abs(v - .5)))*smoothstep(-1., -4., vHdW.y)*smoothstep(.4, .6, n1);
        outgoingLight += alb*${glc(0x7040e0)}*.2 + psy*vein*(.6 + wave*2.);
      } else if (fx == 7.) {
        float run = smoothstep(.55, 1., sin(vHdW.y*1.3 - (vHdW.x + vHdW.z)*.35 - uTime*2.2 - uMood.w*2.*sn)*.5 + .5);
        outgoingLight = alb*(.6 + run*.9)*boost;
      } else if (fx == 8.) {
        vec3 R = reflect(-Vw, Nw);
        vec2 q = R.xy*1.2 + vHdW.xy*.12;
        float n = texture2D(uNoise, q*.6 + uTime*.01).r, n2 = texture2D(uNoise, q*1.3 - uTime*.015).g;
        vec3 c = mix(${glc(0x1c2468)}, ${glc(0x7a58d8)}, smoothstep(.3, .75, n));
        c = mix(c, ${glc(0x50c8ff)}, smoothstep(.55, .8, n2)*.6);
        vec2 sg = q*40.; float st = step(.93, hdHash(floor(sg)))*(1. - smoothstep(0., .3, length(fract(sg) - .5)));
        float gl = fract((vHdW.x + vHdW.z)*.35 + vHdW.y*.3 + Vw.x*.8);
        float sheen = smoothstep(.5, .52, gl)*(1. - smoothstep(.6, .62, gl)) + smoothstep(.67, .68, gl)*(1. - smoothstep(.71, .72, gl))*.7;
        outgoingLight = c*alb*1.4 + st*1.5 + sheen*vec3(.35, .45, .6) + alb*fr*.3 + ${glc(C.pink)}*wave;
      } else if (fx == 9.) {
        float l = smoothstep(-.6, .8, Nw.y + (n1 - .5)*.6);
        outgoingLight = mix(alb*vec3(.36, .26, .7), alb*.95, l) + ${glc(C.pink)}*fr*fr*.25 + alb*wave*.5;
      } else if (fx == 10.) {
        float l = smoothstep(-.5, .7, dot(Nw, normalize(vec3(-.5, .5, .7))));
        outgoingLight = mix(alb*vec3(.35, .38, .8), alb*1.15, l) + vec3(.5, .7, 1.2)*fr*fr*.6 + alb*wave*.6;
      } else if (fx == 11.) {
        float sw = texture2D(uNoise, vec2(vT.x*.4 + uTime*.03 + vT.y*.2, vT.y*.3 - uTime*.04)).r;
        float sw2 = texture2D(uNoise, vec2(vT.x*.7 - uTime*.05, vT.y*.5 + sw*.3)).g;
        vec3 c = mix(alb*.35, alb*1.3, smoothstep(.3, .7, sw*.6 + sw2*.4));
        c += mix(alb, vec3(1.), .5)*pow(nv, 4.)*.9 + mix(alb, vec3(1.), .3)*smoothstep(.5, 1., fr)*1.2;
        outgoingLight = c*(1. + wake*.7 + wave);
      }
      if (uMood.y > 0. && (fx == 3. || fx == 7. || fx == 11. || fx == 5.)) {
        float lum = dot(outgoingLight, vec3(.3, .5, .2));
        outgoingLight = mix(outgoingLight, lum*vec3(.6, 1.15, 1.6), uMood.y*sn*.7);
      }
      outgoingLight = gHaze(outgoingLight, vHdW);
    `,
  });
}

export function solid(kit, mat, cast = false, receive = true) {
  const m = new THREE.Mesh(kit.geometry(), mat); m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false;
  kit.release(); return m;
}

// ---------------------------------------------------------------- effect geometry
/** Collects additive sprites and ribbons for the whole gym. */
export class Glow {
  constructor(seed = 5) { this.list = []; this.R = rng(seed); this.rib = new Mesh3(4096); this.ribT = []; }
  /** kind 0 halo, 1 mote, 2 sparkle, 3 mist, 4 bubble, 5 orbiting mote, 6 floor pool, 7 rising swirl */
  add(kind, x, y, z, r, col, k, e = [0, 0, 0], f = [0, 0, 0, 0]) { this.list.push({ p: [x, y, z], c: mul(col, k), d: [r, kind], e: [...e, this.R()], f }); }
  halo(x, y, z, r, col, k = 0.4, o = {}) { this.add(0, x, y, z, r, col, k, [o.bob || 0, o.phase || 0, o.pull ?? 0.4], [o.sanct ? 1 : 0, o.lift || 0, o.wake || 0, o.sink ? 2 : o.gate || 0]); }
  pool(x, y, z, r, col, k = 0.3, o = {}) { this.add(6, x, y, z, r, col, k, [0, 0, 0], [o.sanct ? 1 : 0, 0, o.wake || 0, o.gate || 0]); }
  mote(x, y, z, r, col, k = 2, o = {}) { this.add(o.star ? 2 : 1, x, y, z, r, col, k, [o.rise ?? 1.5, o.drift ?? 0.5, o.speed ?? 1], [o.sanct ? 1 : 0, 0, o.wake || 0, o.gate || 0]); }
  mist(x, y, z, r, col, k = 0.1, o = {}) { this.add(3, x, y, z, r, col, k, [o.flat ?? 0.4, 0, 0], [o.sanct ? 1 : 0, 0, 0, 0]); }
  bubble(x, y, z, r, col, k = 1) { this.add(4, x, y, z, r, col, k, [2, 0.5, 1]); }
  orbit(x, y, z, rad, r, col, k = 2, o = {}) { this.add(5, x, y, z, r, col, k, [rad, o.speed ?? 0.4, o.tilt ?? 0], [o.sanct ? 1 : 0, o.h ?? 0.5, o.wake || 0, o.gate || 0]); }
  swirl(x, y, z, rad, h, r, col, k = 2, o = {}) { this.add(7, x, y, z, r, col, k, [rad, h, o.speed ?? 0.3], [o.sanct ? 1 : 0, 0, o.wake || 0, o.gate || 0]); }

  /**
   * A ribbon of energy along points. kind 0 flowing stream, 1 comet tail, 2 curtain/column, 3 steady line.
   * `side` fixes the ribbon plane; otherwise it faces the camera.
   */
  ribbon(pts, width, col, k = 1, o = {}) {
    const M = this.rib, n = pts.length, c0 = rgb(col), c1 = rgb(o.col2 ?? col), seed = this.R();
    let len = 0; const base = M.n;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), p = V(...pts[i]), a = V(...pts[Math.max(0, i - 1)]), b = V(...pts[Math.min(n - 1, i + 1)]);
      if (i) len += p.distanceTo(a);
      const T = b.sub(a).normalize(), w = typeof width === 'function' ? width(t) : width, c = mix(c0, c1, t).map((v) => v * k);
      for (const s of [-1, 1]) {
        let q = p, N = T;
        if (o.side) { const sd = typeof o.side === 'function' ? V(...o.side(t, p)) : V(...o.side); q = p.clone().addScaledVector(sd, w * s); N = V(0, 0, 0); }
        M.v(q.x, q.y, q.z, N.x, N.y, N.z, c, 1, s, t, len, o.side ? 0 : w);
        this.ribT.push(o.kind || 0, seed, o.speed ?? 1, (o.sanct ? 1 : 0) + (o.wake ? 2 : 0) + (o.gate ? 4 : 0) + (o.loop ? 8 : 0));
      }
      if (i) { const j = base + i * 2; M.tri(j - 2, j - 1, j + 1); M.tri(j - 2, j + 1, j); }
    }
  }

  build(u) {
    const out = [];
    const n = this.list.length, P = new Float32Array(n * 12), Cc = new Float32Array(n * 12), D = new Float32Array(n * 16), E = new Float32Array(n * 16), F = new Float32Array(n * 16), I = new Uint32Array(n * 6);
    const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    this.list.forEach((it, i) => {
      for (let k = 0; k < 4; k++) { const o = i * 4 + k; P.set(it.p, o * 3); Cc.set(it.c, o * 3); D.set([K[k][0], K[k][1], it.d[0], it.d[1]], o * 4); E.set(it.e, o * 4); F.set(it.f, o * 4); }
      I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
    g.setAttribute('aD', new THREE.BufferAttribute(D, 4)); g.setAttribute('aE', new THREE.BufferAttribute(E, 4)); g.setAttribute('aF', new THREE.BufferAttribute(F, 4));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    const sp = new THREE.Mesh(g, shader({
      uniforms: u, vertexColors: true, ...ADD,
      vertexShader: STATE_GLSL + /* glsl */`
        uniform float uGate;
        attribute vec4 aD; attribute vec4 aE; attribute vec4 aF; varying vec2 vQ; varying vec3 vC; varying vec2 vK;
        void main(){
          float kind = aD.w, s = aE.w, ph = s*6.283, r = aD.z, a = 1.;
          vec3 p = position; vec2 sc = vec2(1.);
          float clk = aF.x > .5 ? uMood.w : uTime;
          if (kind < .5) { p.y += aE.x*sin(uTime*.9 + aE.y*1.7) + aF.y*uMood.x; a = .9 + .1*sin(uTime*1.3 + ph); }
          else if (kind < 2.5 || (kind > 3.5 && kind < 4.5)) {
            float sp = aE.z*(.6 + fract(s*7.3)*.8), life = fract(uTime*.06*sp + fract(s*13.7));
            p.y += (life - .5)*aE.x*2.; p.x += sin(uTime*.4*sp + ph)*aE.y; p.z += cos(uTime*.33*sp + ph*1.7)*aE.y;
            a = smoothstep(0., .2, life)*(1. - smoothstep(.75, 1., life));
            if (kind < 2.5) a *= .55 + .45*sin(uTime*(1.5 + sp*2.) + ph*5.);
          } else if (kind < 3.5) { p.x += sin(uTime*.1 + ph)*1.5; p.z += cos(uTime*.08 + ph)*1.; sc.y = aE.x; }
          else if (kind > 4.5 && kind < 5.5) {
            float an = ph + clk*aE.y*(.7 + fract(s*5.1)*.6), rr = aE.x*(.8 + fract(s*3.7)*.4);
            vec3 o = vec3(cos(an)*rr, (fract(s*9.1) - .5)*aF.y*2. + sin(uTime + ph)*.15, sin(an)*rr);
            float ct = cos(aE.z), st = sin(aE.z); o.yz = mat2(ct, st, -st, ct)*o.yz; p += o;
            a = .6 + .4*sin(uTime*2. + ph*7.);
          } else if (kind > 6.5) {
            float life = fract(clk*aE.z*(.7 + fract(s*4.3)*.6) + fract(s*11.3));
            float an = ph + life*4., rr = aE.x*(.5 + fract(s*3.1)*.5)*(1. - life*.4);
            p += vec3(cos(an)*rr, life*aE.y, sin(an)*rr);
            a = smoothstep(0., .15, life)*(1. - smoothstep(.6, 1., life));
          }
          float wave = gWave(p.xz);
          a *= 1. + wave*1.5 + aF.x*uMood.x*.4;
          a *= mix(1., uMood.x, aF.z);
          if (aF.w > 1.5) a *= 1. - gSink(); else if (aF.w > .5) a *= uGate;
          vec4 mv = viewMatrix*vec4(p, 1.); float d = max(-mv.z, .1);
          if (kind > 5.5 && kind < 6.5) mv = viewMatrix*vec4(p + vec3(aD.x, 0., -aD.y)*r, 1.);
          else {
            if (kind < .5) mv.z += min(r*aE.z, d*.4);
            float rr = r;
            if ((kind > .5 && kind < 2.5) || kind > 4.5) { rr = max(r, d*.0018); a *= r/rr; }
            if (kind > 1.5 && kind < 2.5) rr *= 2.;
            a *= kind > 2.5 && kind < 3.5 ? smoothstep(4., 14., d) : smoothstep(1.5, 5., d);
            mv.xy += aD.xy*rr*sc;
          }
          vC = color*a; vQ = aD.xy; vK = vec2(kind, s*10.);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec3 vC; varying vec2 vK;
        void main(){
          float r = length(vQ), k = floor(vK.x + .5), a = max(1. - r, 0.);
          if (r >= 1.) discard;
          if (k == 2.) { vec2 q = abs(vQ); a = max(1. - r*2.4, 0.) + (max(1. - q.x*10. - q.y, 0.) + max(1. - q.y*10. - q.x, 0.))*.9; }
          else if (k == 3.) { float n = texture2D(uNoise, vQ*vec2(.4, .22) + vK.y + vec2(uTime*.01, 0.)).r; a = a*a*smoothstep(.25, .8, n)*1.8; }
          else if (k == 4.) { a = smoothstep(.55, .92, r)*(1. - smoothstep(.92, 1., r))*.8 + (1. - smoothstep(.08, .2, length(vQ - vec2(-.35, .4)))) + .08*step(r, .95); }
          else a = a*a*(.6 + .4*a);
          gl_FragColor = vec4(hdDim(vC*a), 1.);
        }`,
    }));
    sp.frustumCulled = false; sp.renderOrder = 12; out.push(sp);

    if (this.rib.n) {
      const rg = this.rib.geometry(); rg.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(this.ribT), 4));
      const rb = new THREE.Mesh(rg, shader({
        uniforms: u, vertexColors: true, ...ADD, side: THREE.DoubleSide,
        vertexShader: STATE_GLSL + /* glsl */`
          uniform float uGate;
          attribute vec4 aD; attribute vec4 aT; varying vec4 vD; varying vec4 vT; varying vec3 vC; varying vec3 vW;
          void main(){
            vec3 p = position;
            float fl = aT.w, sanct = mod(fl, 2.), wake = mod(floor(fl/2.), 2.), gate = mod(floor(fl/4.), 2.);
            if (aT.x < .5) p.y += sin(aD.z*.15 + uTime*.5 + aT.y*6.)*.5*min(aD.w, 1.5);
            if (aD.w > 0.) { vec3 sd = normalize(cross(normal, cameraPosition - p) + 1e-5); p += sd*aD.x*aD.w; }
            float d = length(p - cameraPosition);
            float a = smoothstep(3., 12., d)*(1. + gWave(p.xz)*2. + sanct*uMood.x*.5)*mix(1., uMood.x, wake);
            if (gate > .5) a *= uGate;
            vC = color*a; vD = aD; vT = aT; vW = p;
            gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.);
          }`,
        fragmentShader: /* glsl */`
          uniform vec4 uMood;
          varying vec4 vD; varying vec4 vT; varying vec3 vC; varying vec3 vW;
          void main(){
            float x = clamp(vD.x, -1., 1.), t = clamp(vD.y, 0., 1.), L = vD.z, kind = floor(vT.x + .5), seed = vT.y;
            float sanct = mod(vT.w, 2.), loop = step(7.5, vT.w);
            float clk = (sanct > .5 ? uMood.w : uTime)*vT.z;
            float ends = loop > .5 ? 1. : smoothstep(0., .15, t)*(1. - smoothstep(.8, 1., t));
            float edge = max(1. - abs(x), 0.), a;
            vec3 c = vC;
            if (kind < .5) {
              float n = texture2D(uNoise, vec2(L*.03 - clk*.05, x*.25 + seed)).r;
              float n2 = texture2D(uNoise, vec2(L*.06 - clk*.09, x*.6 + seed*3.)).g;
              float wob = (n - .5)*.8;
              float c1 = (x + wob*.6)*5., c2 = (x - wob + (n2 - .5))*9.;
              float core = exp(-c1*c1);
              float fil = exp(-c2*c2)*.6;
              float pulse = smoothstep(.6, 1., sin(L*.25 - clk*1.5 + seed*6.)*.5 + .5);
              a = (edge*edge*(.25 + n*.5) + (core + fil)*(.35 + pulse*.9)*smoothstep(.25, .7, n2 + .15))*ends*smoothstep(0., .2, edge);
              c = mix(c, c + vec3(dot(c, vec3(.33)))*.6, core*pulse);
            } else if (kind < 1.5) {
              float n = texture2D(uNoise, vec2(x*1.4 + seed, t*.5 - clk*.25)).r;
              float n2 = texture2D(uNoise, vec2(x*3. + seed*2., t*.8 - clk*.4)).a;
              a = pow(edge, 1.5)*(1. - t)*(.5 + n*.9 + n2*.4)*1.6 + pow(edge, 6.)*(1. - t)*1.2;
              a *= smoothstep(0., .04, t);
              c = mix(c + vec3(.6)*(1. - t)*edge, c, smoothstep(0., .4, t));
            } else if (kind < 2.5) {
              float h = x*.5 + .5;
              float n = texture2D(uNoise, vec2(L*.12 + seed, h*.25 - clk*.12)).r;
              float n2 = texture2D(uNoise, vec2(L*.3 + seed, h*.4 - clk*.2)).g;
              a = (1. - h)*(1. - h)*smoothstep(0., .06, h)*(.25 + smoothstep(.35, .8, n*.6 + n2*.4)*1.3)*ends;
            } else if (kind < 3.5) {
              a = (edge*edge*.5 + smoothstep(.6, 1., edge))*ends*(.75 + .25*sin(L*1.5 - clk*2.));
            } else {
              // aurora curtain: x across the height
              float h = x*.5 + .5;
              float n = texture2D(uNoise, vec2(L*.02 + clk*.01, seed)).r;
              float rays = texture2D(uNoise, vec2(L*.15 - clk*.02, seed + h*.05)).g;
              a = smoothstep(0., .2, h)*pow(1. - h, 1.6)*(.3 + n)*(.4 + rays*1.2)*ends*1.5;
              c = mix(c, c.bgr*vec3(.8, .6, 1.2) + c*.3, h);
            }
            gl_FragColor = vec4(hdDim(c*a), 1.);
          }`,
      }));
      rb.frustumCulled = false; rb.renderOrder = 11; out.push(rb);
    }
    return out;
  }
}

/** Points along an arc in a horizontal plane. */
export const arc = (x, y, z, r, a0, a1, n = 32, f) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + (a1 - a0) * t; return f ? f(t, a) : [x + Math.cos(a) * r, y, z + Math.sin(a) * r]; });
