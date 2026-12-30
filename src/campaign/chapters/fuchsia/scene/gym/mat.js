import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { Kit } from '../../../../../hd/town/kit.js';
import { Atlas } from '../../../../../hd/rooms/cozy/art.js';

// Surfaces of Koga's dojo. Moonlight comes from the scene sun; lantern light is baked into a
// map over the floor plan, so every lamp in the hall can pool light without extra lights.

// fx codes in the Kit. 0..5 match the town kit.
export const X = { matte: 0, gloss: 1, glow: 3, cloth: 4, leaf: 5, lamp: 6, metal: 7, floor: 8, paper: 9, tatami: 10, ember: 11, water: 12, gravel: 13, rune: 14, paint: 15 };

export const BOX = [-16, -24, 32, 48]; // x0, z0, w, d of the baked light map

const LIGHT = /* glsl */`
uniform sampler2D uLampMap; uniform vec4 uLampBox; uniform vec4 uReveal; uniform vec3 uMoon;
// Moonlight falling through lattice skylights, projected along the sun.
float djMoon(vec3 p){
  vec2 q = p.xz - uSunDir.xz / uSunDir.y * p.y;
  float m = 0.;
  for (int i = 0; i < 4; i++) {
    vec4 w = i == 0 ? vec4(0., -11.8, 4.2, 2.6) : i == 1 ? vec4(-3.5, -1.5, 3.2, 2.4) : i == 2 ? vec4(3.5, 6., 3.2, 2.4) : vec4(0., 14., 2.6, 1.8);
    vec2 d = q - w.xy; d.x += d.y * .35;
    vec2 e = abs(d) - w.zw;
    float box = 1. - smoothstep(-.12, .12, max(e.x, e.y));
    if (box <= 0.) continue;
    vec2 g = abs(fract(d / vec2(1.05, .8)) - .5);
    float bar = i == 0 ? 1. : smoothstep(.015, .06, min(g.x, g.y));
    m = max(m, box * mix(.25, 1., bar));
  }
  float lf = texture2D(uNoise, q * .12 + vec2(sin(uTime * .4) * .004, 0.)).r;
  return m * (.85 + .2 * smoothstep(.35, .65, lf));
}
vec3 djLamps(vec3 p, vec3 N){
  vec2 uv = (p.xz + N.xz * .6 - uLampBox.xy) / uLampBox.zw;
  vec4 L = texture2D(uLampMap, uv);
  float h = L.a * 8.;
  float fall = 1. - smoothstep(.5, 4.5, abs(p.y - h));
  float fl = 1. + .05 * sin(uTime * 5.3 + p.x * 1.3) * sin(uTime * 3.1 + p.z);
  vec3 c = L.rgb * L.rgb * 3. * fall * fl * (.75 + .25 * N.y);
  // the incense burner
  vec3 d = vec3(uReveal.x, 1.4, uReveal.y) - p; float l = length(d);
  float k = 1. - smoothstep(0., 6., l);
  c += vec3(.8, .3, 1.4) * k * k * (.1 + uReveal.z * .6) * clamp(dot(N, d / l) * .6 + .5, 0., 1.);
  // ring of light spreading from the burner when it is lit
  float r = length(p.xz - uReveal.xy);
  c += vec3(1., .45, 1.6) * exp(-abs(r - uReveal.w) * 1.2) * step(.01, uReveal.w) * (1. - smoothstep(10., 26., uReveal.w)) * 1.1;
  return c;
}
`;

const SWAY = /* glsl */`
if (aS.y > 0.) {
  float ph = aS.w * 6.283 + transformed.x * .7 + transformed.z * .5;
  transformed += vec3(sin(uTime * 1.3 + ph + transformed.y * 1.5) * .6, 0., sin(uTime * 1.7 + ph * 1.3 + transformed.y * 2.2) * .8 + .3) * aS.y;
}`;

export function dojoUniforms(incense) {
  return {
    uLampMap: { value: null }, uLampBox: { value: new THREE.Vector4(...BOX) },
    uReveal: { value: new THREE.Vector4(incense[0], incense[1], 0, 0) }, // x, z, lit 0..1, ring radius
    uMoon: { value: new THREE.Vector3(0.5, 0.55, 1.0) },
    uRoute: { value: null },
  };
}

/** Bakes lamps [{x,y,z,r,c:[r,g,b]}] into the light map. */
export function bakeLamps(U2, lamps) {
  const [x0, z0, w, d] = BOX, S = 4, nx = w * S, nz = d * S;
  const acc = new Float32Array(nx * nz * 5);
  for (const L of lamps) {
    const i0 = Math.max(0, Math.floor((L.x - L.r - x0) * S)), i1 = Math.min(nx - 1, Math.ceil((L.x + L.r - x0) * S));
    const j0 = Math.max(0, Math.floor((L.z - L.r - z0) * S)), j1 = Math.min(nz - 1, Math.ceil((L.z + L.r - z0) * S));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const q = Math.hypot(x0 + (i + 0.5) / S - L.x, z0 + (j + 0.5) / S - L.z) / L.r;
      if (q >= 1) continue;
      const f = (1 - q) * (1 - q) * (1 + q), o = (j * nx + i) * 5, wt = f * (L.c[0] + L.c[1] + L.c[2]);
      acc[o] += L.c[0] * f; acc[o + 1] += L.c[1] * f; acc[o + 2] += L.c[2] * f; acc[o + 3] += L.y * wt; acc[o + 4] += wt;
    }
  }
  const data = new Uint8Array(nx * nz * 4);
  for (let k = 0; k < nx * nz; k++) {
    for (let c = 0; c < 3; c++) data[k * 4 + c] = Math.min(255, Math.sqrt(acc[k * 5 + c] / 3) * 255);
    data[k * 4 + 3] = acc[k * 5 + 4] > 0 ? Math.min(255, (acc[k * 5 + 3] / acc[k * 5 + 4] / 8) * 255) : 60;
  }
  const t = new THREE.DataTexture(data, nx, nz); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  U2.uLampMap.value = t;
}

/** Soft mask of the way through the maze, for the faint wear on the mats. */
export function bakeRoute(U2, pts) {
  const [x0, z0, w, d] = BOX, S = 2, nx = w * S, nz = d * S, data = new Uint8Array(nx * nz * 4);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + 0.5) / S, z = z0 + (j + 0.5) / S; let best = 9;
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, az] = pts[k], [bx, bz] = pts[k + 1], dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
    data[(j * nx + i) * 4] = Math.max(0, 1 - best / 1.6) * 255;
  }
  const t = new THREE.DataTexture(data, nx, nz); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  U2.uRoute.value = t;
}

export function dojoMat(U2) {
  return toon({
    vertexColors: true, key: 'fuch-dojo', soft: 0.2, ramp: 0.02, rim: 0.1, shade: 0xe8e0ff,
    uniforms: { uSurf: { value: surfaceArray() }, ...U2 },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: `vS = aS; vT = uv;\n${SWAY}`,
    fhead: `uniform highp sampler2DArray uSurf; uniform sampler2D uRoute; varying vec4 vS; varying vec2 vT;\n${LIGHT}`,
    frag: /* glsl */`
      float fx = floor(vS.z + .5);
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
      float macro = texture2D(uNoise, vHdW.xz * .07 + vHdW.y * .05).r;
      float wu = vHdW.x + vHdW.z;
      if (fx == 10.) {
        // tatami: vT in metres, x along the mat (0..2), y across (0..1)
        vec2 q = vT;
        float px = fwidth(q.x) * 28.;
        float weave = sin(q.x * 176.) * (1. - smoothstep(.25, .7, px));
        float st = texture2D(uNoise, vec2(q.x * 2.2 + vS.w * 7., q.y * .08 + vS.w)).a;
        float st2 = texture2D(uNoise, vec2(q.x * .5 + vS.w * 3., q.y * .3)).g;
        vec3 c = diffuseColor.rgb * (.9 + .16 * st + .1 * (st2 - .5) + weave * .05);
        float edge = min(q.y, 1. - q.y), end = min(q.x, 2. - q.x);
        float aa = fwidth(q.y) + .004;
        c *= .86 + .14 * smoothstep(.05, .3, edge);
        float heri = 1. - smoothstep(.045 - aa, .045 + aa, edge);
        float dot_ = step(.5, fract(q.x * 6.)) * (1. - smoothstep(.3, .8, fwidth(q.x) * 6.));
        vec3 hc = vec3(.06, .04, .09) * (1. + dot_ * .5) + vec3(.1, .06, .02) * (1. - smoothstep(0., aa + .006, abs(edge - .022))) * .6;
        c = mix(c, hc, heri);
        c *= .55 + .45 * smoothstep(.0, .02 + fwidth(q.x), end);
        float wear = texture2D(uRoute, (vHdW.xz - uLampBox.xy) / uLampBox.zw).r;
        c = mix(c, c * vec3(1.1, 1.06, 1.02), wear * smoothstep(.3, .7, macro) * .8);
        diffuseColor.rgb = c * (.93 + macro * .14);
      } else if (fx == 13.) {
        // raked gravel
        vec2 q = vT;
        float g = sin(q.y * 30. + sin(q.x * 1.3) * .8);
        float fine = texture2D(uNoise, vHdW.xz * 1.7).a;
        diffuseColor.rgb *= (.86 + .12 * g * (1. - smoothstep(.03, .08, fwidth(q.y)))) * (.85 + .3 * fine);
      } else if (fx == 7. || fx == 9. || fx == 6. || fx == 12.) {
        diffuseColor.rgb *= .97 + macro * .06;
      } else diffuseColor.rgb *= tx * (.92 + macro * .16);
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      float nv = max(dot(Nw, Vw), 0.);
      if (fx == 3.) {
        outgoingLight = alb * (1.3 + 1.2 * nv * nv);
      } else if (fx == 6.) {
        // paper lantern: ribs around the body, hot core
        float rib = .82 + .18 * smoothstep(.0, .35, abs(fract(vHdW.y * 11.) - .5) * 2.);
        float fl = 1. + .04 * sin(uTime * 4. + vS.w * 40.) + .02 * sin(uTime * 9.1 + vS.w * 17.);
        outgoingLight = (alb * (.85 + 1.5 * nv * nv) + vec3(.5, .32, .12) * nv * nv * nv) * rib * fl;
      } else if (fx == 9.) {
        // backlit shoji paper with the shadows of bamboo swaying outside
        vec2 q = vec2(wu, vHdW.y);
        float n = texture2D(uNoise, q * .35).a;
        float sw = sin(uTime * .9 + q.x * .7) * .06 + sin(uTime * 1.7 + q.y) * .02;
        float sx = q.x + q.y * .12 + sw * q.y * .4;
        float cell = floor(sx / .9), h = hdHash(vec2(cell, 3.));
        float stalk = (1. - smoothstep(.02, .07, abs(fract(sx / .9) - .3 - h * .4) * .9)) * step(.55, h);
        float lf = texture2D(uNoise, vec2(q.x * .22 + sw * .3, q.y * .3)).r * .6 + texture2D(uNoise, vec2(q.x * .5 - sw * .4, q.y * .7)).b * .4;
        float shade = clamp(stalk * .7 + smoothstep(.55, .75, lf) * smoothstep(1.5, 3.5, q.y) * .8, 0., 1.) * vS.w;
        float g = .65 + .5 * smoothstep(.3, 3.2, q.y);
        outgoingLight = alb * g * (.9 + .2 * n) * mix(vec3(1.), vec3(.45, .42, .62), shade * .8);
      } else if (fx == 11.) {
        float n = texture2D(uNoise, vec2(wu * 1.3, vHdW.y * 1.1 - uTime * .8)).r;
        outgoingLight = alb * (.25 + uReveal.z * (1.6 + 1.6 * n + nv));
      } else if (fx == 14.) {
        float w = .5 + .5 * sin(uTime * 1.6 - length(vHdW.xz - vec2(0., -12.)) * 1.5 + vS.w * 6.);
        outgoingLight = alb * (.9 + .7 * w + uReveal.z * .5);
      } else if (fx == 12.) {
        vec2 q = vHdW.xz;
        float a = texture2D(uNoise, q * .35 + uTime * vec2(.03, .02)).r, b = texture2D(uNoise, q * .6 - uTime * vec2(.025, .035)).g;
        float rp = a * .55 + b * .5;
        vec3 c = alb * (.8 + .8 * a);
        c += djLamps(vHdW, vec3(0., 1., 0.)) * (.05 + smoothstep(.7, .76, rp) * .3);
        c += uMoon * smoothstep(.7, .76, rp) * .18;
        outgoingLight = c;
      } else {
        vec3 L = djLamps(vHdW, Nw);
        float moon = djMoon(vHdW);
        outgoingLight -= reflectedLight.directDiffuse * (1. - moon) * .55;
        outgoingLight += alb * uMoon * moon * .22 * hdShadow * max(Nw.y, .3);
        outgoingLight += alb * L;
        float gl = fx == 1. ? .5 : fx == 7. ? 1. : fx == 8. ? .3 : 0.;
        if (fx == 7.) {
          vec3 R = reflect(-Vw, Nw);
          float env = smoothstep(-.4, .7, R.y) * .7 + smoothstep(.4, .8, sin(R.x * 5. + R.z * 3. + R.y * 3.)) * .35;
          outgoingLight = outgoingLight * (.55 + env * .8) + alb * (.12 + env * .3) + alb * (1. - nv) * (1. - nv) * .35;
        }
        if (gl > 0.) {
          float s = pow(max(dot(Nw, normalize(Vw + uSunDir)), 0.), 30.);
          outgoingLight += (alb * .6 + .4) * uSunCol * smoothstep(.3, .7, s) * gl * .6 * hdShadow;
          if (fx == 8.) outgoingLight += (L * .5 + uMoon * .1) * (.15 + (1. - nv) * (1. - nv)) * (.6 + .8 * (tx.r - .5));
          else outgoingLight += L * gl * .12 * nv;
        }
        if (fx == 5.) outgoingLight += alb * uMoon * .12;
        if (fx == 4.) outgoingLight += alb * (1. - nv) * (1. - nv) * .25;
      }
    `,
  });
}

/** Painted surfaces: banners, scrolls, screens and the sign. aS.z: 0 lit, 1 self-lit. */
export function paintMat(U2, map) {
  return toon({
    map, vertexColors: true, key: 'fuch-dojo-paint', soft: 0.3, ramp: -0.1, trans: 0.3, shade: 0xe8e0ff,
    uniforms: { ...U2 },
    vhead: 'attribute vec4 aS; varying vec4 vS;',
    vert: `vS = aS;\n${SWAY}`,
    fhead: `varying vec4 vS;\n${LIGHT}`,
    outc: /* glsl */`
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      if (vS.z > .5) outgoingLight = diffuseColor.rgb * (1. + .25 * uReveal.z);
      else outgoingLight += diffuseColor.rgb * (djLamps(vHdW, Nw) * .8 + uMoon * .12);
    `,
  });
}

export function kitMesh(K, mat, cast = true) {
  const m = new THREE.Mesh(K.geometry(), mat);
  m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false;
  return m;
}

/** Painted quads sharing one atlas. Works in the frame of `host`. */
export class Paint {
  constructor(host) { this.K = new Kit(9); this.atlas = new Atlas(2048); this.host = host; }
  sync() { this.K.M.copy(this.host.M); this.K.NM.copy(this.host.NM); }
  /** Grid in the host frame. f(u, v) -> [x, y, z, k?, sway?], v = 0 at the bottom. */
  grid(key, paint, aspect, nu, nv, f, o = {}) {
    const [u0, v0, u1, v1] = this.atlas.tile(key, aspect, paint, o.px ?? 256), K = this.K;
    this.sync(); K.mat(o.tint ?? 0xffffff, 'plain', o.glow ? 1 : 0); K.k = o.k ?? 1; K.phase = K.R();
    const b = K.n, sw = [];
    K.grid(nu, nv, (u, v) => { const p = f(u, v); sw.push(p[4] || 0); return p; }, { two: !!o.two, su: 1, sv: 1, n: o.n });
    K.uo = K.vo = 0;
    for (let i = b; i < K.n; i++) {
      const j = (i - b) % ((nu + 1) * (nv + 1)), u = (j % (nu + 1)) / nu, v = Math.floor(j / (nu + 1)) / nv;
      K.rawUV(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0)); K.S[i * 4 + 1] = sw[j];
    }
  }
  /** Upright quad facing +Z, centred at (x, y, z). */
  quad(key, paint, x, y, z, w, h, o = {}) { this.grid(key, paint, w / h, 1, 1, (u, v) => [x + (u - 0.5) * w, y + (v - 0.5) * h, z], o); }
  /** Flat quad, top of the image toward -Z. */
  flat(key, paint, x, y, z, w, d, o = {}) { this.grid(key, paint, w / d, 1, 1, (u, v) => [x + (u - 0.5) * w, y, z + (0.5 - v) * d], o); }
  /** Disc in XY (or flat). */
  disc(key, paint, x, y, z, r, o = {}) {
    const [u0, v0, u1, v1] = this.atlas.tile(key, 1, paint, o.px ?? 512), K = this.K;
    this.sync(); K.mat(o.tint ?? 0xffffff, 'plain', o.glow ? 1 : 0); K.k = o.k ?? 1;
    const P = (a, b) => {
      const i = o.flat ? K.v(x + a * r, y, z - b * r, 0, 1, 0) : K.v(x + a * r, y + b * r, z, 0, 0, 1);
      return K.rawUV(i, u0 + (a * 0.5 + 0.5) * (u1 - u0), v0 + (b * 0.5 + 0.5) * (v1 - v0));
    };
    const c = P(0, 0), n = 48; let prev = P(1, 0);
    for (let i = 1; i <= n; i++) { const a = (i / n) * Math.PI * 2, cur = P(Math.cos(a), Math.sin(a)); K.otri(c, prev, cur); prev = cur; }
  }
  /** Hanging banner; (x, y, z) is its top centre. */
  banner(key, paint, x, y, z, w, h, o = {}) {
    const amp = o.amp ?? 0.12, tail = o.tail ?? 0.25;
    this.grid(key, paint, w / h, 6, 12, (u, v) => {
      const f = 1 - v, notch = (1 - Math.abs(u - 0.5) * 2) * w * tail * Math.max(0, (f - 0.75) / 0.25);
      return [x + (u - 0.5) * w, y - f * h + notch, z + Math.sin(u * 9) * 0.02 * f, 1 - f * 0.15, amp * f * f + amp * 0.3 * f];
    }, { two: true, px: 384, n: (p, n) => [n[0] * 0.8, 0.6, n[2] * 0.8], ...o });
  }
  build(U2) { return kitMesh(this.K, paintMat(U2, this.atlas.texture()), false); }
}
