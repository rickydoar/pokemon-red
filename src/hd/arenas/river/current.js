import * as THREE from 'three';
import { clamp, smooth } from '../../../core.js';
import { FIELD_GLSL } from '../../field.js';
import { waterMaterial } from '../../water/material.js';
import { strokeTex, foamTex } from '../../water/textures.js';
import { WATER_Y, RIVER, wx, wz, waterUV, toU, toV } from './layout.js';

// Visible current laid over the shared water surface, whose own flow fades out in a channel this
// wide: drifting streaks, flecks of foam and wakes trailing from piers and boulders.

const MAX_WAKES = 10;
const PTS = RIVER.map((p) => ({ x: wx(p.u, p.v), z: wz(p.u, p.v), w: p.w, s: 0 }));
for (let i = 1; i < PTS.length; i++) PTS[i].s = PTS[i - 1].s + Math.hypot(PTS[i].x - PTS[i - 1].x, PTS[i].z - PTS[i - 1].z);
export const RIVER_LEN = PTS[PTS.length - 1].s;

/** Nearest point on the centre line: distance along, signed offset across, direction. */
function riverAt(x, z) {
  let best = 1e9, bi = 0, bt = 0;
  for (let i = 0; i < PTS.length - 1; i++) {
    const A = PTS[i], B = PTS[i + 1], ex = B.x - A.x, ez = B.z - A.z, l2 = ex * ex + ez * ez;
    const t = clamp(((x - A.x) * ex + (z - A.z) * ez) / l2, 0, 1);
    const qx = x - A.x - ex * t, qz = z - A.z - ez * t, d = qx * qx + qz * qz;
    if (d < best) { best = d; bi = i; bt = t; }
  }
  const A = PTS[bi], B = PTS[bi + 1], l = B.s - A.s, dx = (B.x - A.x) / l, dz = (B.z - A.z) / l;
  return { s: A.s + bt * l, c: -(x - A.x) * dz + (z - A.z) * dx, dx, dz, w: A.w + (B.w - A.w) * bt };
}

/** Point at distance s along the river and offset c across it. */
export function riverPoint(s, c = 0) {
  let i = 0; while (i < PTS.length - 2 && PTS[i + 1].s < s) i++;
  const A = PTS[i], B = PTS[i + 1], l = B.s - A.s, t = (s - A.s) / l, dx = (B.x - A.x) / l, dz = (B.z - A.z) / l;
  return { x: A.x + (B.x - A.x) * t - dz * c, z: A.z + (B.z - A.z) * t + dx * c, dx, dz, w: A.w + (B.w - A.w) * t };
}

/** wakes: [{ x, z, r, len }] obstacles standing in the current. */
export function buildCurrent(F, wakes) {
  // coarse grid over the water carrying river coordinates
  const cs = 3, x0 = F.x0, z0 = F.z0, nx = Math.ceil(F.w / cs), nz = Math.ceil(F.d / cs);
  const pos = [], nor = [], fl = [], idx = [], map = new Map();
  const vert = (i, j) => {
    const k = j * (nx + 1) + i; let id = map.get(k);
    if (id !== undefined) return id;
    id = pos.length / 3; map.set(k, id);
    const x = x0 + i * cs, z = z0 + j * cs, R = riverAt(x, z), wd = waterUV(toU(x, z), toV(x, z));
    const strength = smooth(R.w * 1.5, R.w * 0.6, Math.abs(R.c)) * smooth(4, 16, R.s) * smooth(0.5, -4, wd);
    pos.push(x, WATER_Y + 0.03, z); nor.push(0, 1, 0); fl.push(R.s, R.c, strength, -wd);
    return id;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (F.height(x0 + (i + 0.5) * cs, z0 + (j + 0.5) * cs) > WATER_Y + 0.2) continue;
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(fl, 4));
  g.setIndex(idx); g.computeBoundingSphere();

  const W = Array.from({ length: MAX_WAKES }, (_, i) => {
    const w = wakes[i]; if (!w) return new THREE.Vector4(0, 0, 0, 0);
    const R = riverAt(w.x, w.z); return new THREE.Vector4(R.s, R.c, w.r, w.len);
  });
  const mat = waterMaterial({
    premult: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, key: 'riverarena-current',
    uniforms: { ...F.uniforms, uStroke: { value: strokeTex() }, uFoam: { value: foamTex() }, uWakes: { value: W } },
    vhead: 'attribute vec4 aF; varying vec4 vF;', vert: 'vF = aF;',
    fhead: FIELD_GLSL + `varying vec4 vF; uniform sampler2D uStroke; uniform sampler2D uFoam; uniform vec4 uWakes[${MAX_WAKES}];
      float lace(float n, float cov, float aa){ float t = mix(1. + aa, -aa, clamp(cov, 0., 1.)); return smoothstep(t - aa, t + aa, n); }`,
    outc: /* glsl */`
      vec2 p = vHdW.xz; float s = vF.x, c = vF.y, k = vF.z;
      float px = max(length(fwidth(p)), 1e-3);
      float dist = length(cameraPosition - vHdW);
      float depth = uWaterY - fieldH(p);
      float sp = 2.6;
      float bend = (texture2D(uNoise, vec2(c / 40., s / 90.)).r - .5) * 5. + (texture2D(uNoise, vec2(c / 14., s / 30.)).g - .5) * 1.6;
      vec2 q = vec2(c + bend, s);
      vec4 A = texture2D(uStroke, vec2(q.x / 12., (q.y - uTime * sp) / 14.));
      vec4 B = texture2D(uStroke, vec2(q.x / 17. + .37, (q.y - uTime * sp * .8) / 44.));
      vec4 Fm = texture2D(uFoam, vec2(q.x / 7., (q.y - uTime * sp) / 13.));
      float gate = smoothstep(.5, .75, B.a) * smoothstep(.35, .6, texture2D(uNoise, vec2(q.x / 30., (q.y - uTime * sp) / 50.)).g);
      float near = 1. - smoothstep(70., 150., dist);
      float lines = smoothstep(.3, .9, A.b) * gate;
      float broad = smoothstep(.3, .8, B.r) * .5 + smoothstep(.4, .8, A.g) * .3;
      float aa = clamp(px * 1.5, .04, .3);
      float fleck = lace(Fm.g * .5 + Fm.r * .5, .07 * gate + .1 * (1. - smoothstep(1., 3., vF.w)), aa) * .55;

      // wakes behind obstacles
      float wake = 0., collar = 0.;
      for (int i = 0; i < ${MAX_WAKES}; i++) {
        vec4 w = uWakes[i]; if (w.z <= 0.) continue;
        float ds = s - w.x, dc = abs(c - w.y);
        if (ds < -w.z - 2. || ds > w.w || dc > w.z + 6.) continue;
        float d = length(vec2(ds, dc)) - w.z;
        collar = max(collar, (1. - smoothstep(0., .8, d + (Fm.b - .5) * .8)) * smoothstep(-1.2, -.2, d));
        float t = clamp(ds / w.w, 0., 1.);
        float spread = w.z * .8 + ds * .22;
        float arms = 1. - smoothstep(0., .5 + t * 1.2, abs(dc - spread));
        float core = (1. - smoothstep(spread * .3, spread, dc)) * .3;
        wake = max(wake, max(arms, core) * step(0., ds) * (1. - t) * (1. - t));
      }
      float foam = max(fleck * k, lace(Fm.r * .6 + Fm.g * .4, wake * .38 + collar * .4, aa) * .8);
      foam *= smoothstep(0., .3, depth) * mix(.5, 1., near);

      vec3 light = uAmbSky * 1.05 + uSunCol * (.8 * hdShadow);
      vec3 foamC = light * vec3(.95, 1., 1.);
      vec3 lineC = mix(vec3(.25, .75, .8), uSkyHorizon, .5) * light;
      float la = (lines * .3 + broad * .12) * k * mix(.45, 1., near) * smoothstep(.1, .8, depth);
      float al = foam + la * (1. - foam);
      if (al < .004) discard;
      outgoingLight = foamC * foam + lineC * la * (1. - foam);
      diffuseColor.a = al;
    `,
  });
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true; m.renderOrder = 0; m.name = 'river-current'; m.userData.noReflect = true; m.matrixAutoUpdate = false;
  return m;
}
