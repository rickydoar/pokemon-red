import * as THREE from 'three';
import { rng } from '../../../core.js';
import { QUALITY, shader } from '../../shared.js';

// Slanted beams of sunlight under a canopy. Each beam is a camera-facing ribbon along the sun
// direction and anchored in the world.

const VERT = /* glsl */`
attribute vec4 aB; // xyz foot, w radius
attribute vec2 aS; // seed, kind (0 beam, 1 pool)
uniform float uLen;
varying vec2 vUv; varying vec3 vW; varying vec3 vI;
void main(){
  vec3 foot = aB.xyz; float r = aB.w;
  vec3 w;
  float face = 1.;
  {
    vec3 ax = uSunDir;
    vec3 c = foot + ax*(position.y*uLen);
    vec3 toC = cameraPosition - c;
    vec3 side = normalize(cross(ax, toC)+1e-5);
    face = 1.-abs(dot(ax, normalize(toC)));
    w = c + side*position.x*r*mix(1., .7, position.y);
  }
  vUv = position.xy; vW = w; vI = vec3(aS.x, aS.y, face);
  gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const FRAG = /* glsl */`
uniform float uAmt; uniform vec3 uCol;
varying vec2 vUv; varying vec3 vW; varying vec3 vI;
void main(){
  float d = length(vW-cameraPosition);
  float fade = smoothstep(3., 12., d)*(1.-smoothstep(55., 85., d));
  float breathe = .65 + .35*sin(uTime*.5 + vI.x*40.);
  float a;
  {
    float x = abs(vUv.x);
    float core = 1.-smoothstep(.0, 1., x); core = core*core*(3.-2.*core);
    float streak = textureLod(uNoise, vec2(vUv.x*.12 + vI.x*7., vUv.y*.05 + uTime*.01), 0.).a;
    float along = smoothstep(0., .15, vUv.y)*(1.-smoothstep(.3, .9, vUv.y));
    a = core*(.7+.6*streak)*along*smoothstep(.1,.5,vI.z);
  }
  a *= fade*breathe*uAmt*(1.-uDim);
  gl_FragColor = vec4(uCol*a, 1.);
}`;

/**
 * spots: [[x, y, z, radius], ...]. Returns { object, set(amount), update(camera) }.
 */
export function createShafts(spots, { color = [0.12, 0.115, 0.065], length = 26 } = {}) {
  const R = rng(311), n = spots.length;
  const pos = [], B = [], S = [], idx = [];
  for (const [x, y, z, r] of spots) {
    const seed = R();
    for (const kind of [0]) {
      const o = pos.length / 3;
      for (const [u, v] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { pos.push(u, v, 0); B.push(x, y, z, r); S.push(seed, kind); }
      idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  const u = { uAmt: { value: 0 }, uLen: { value: length }, uCol: { value: new THREE.Color(...color) } };
  const mesh = new THREE.Mesh(g, shader({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  mesh.name = 'sun-shafts'; mesh.frustumCulled = false; mesh.userData.noReflect = true; mesh.visible = false; mesh.renderOrder = 5;
  return { object: mesh, count: n, set(a) { u.uAmt.value = a; mesh.visible = a > 0.01 && n > 0; } };
}

/** Scatters beam feet over the forested part of a field. */
export function forestSpots(F, box, accept = () => true) {
  const R = rng(77), out = [], [x0, z0, x1, z1] = box, cell = 13 / Math.sqrt(Math.min(1.2, QUALITY.k + 0.2));
  for (let z = z0; z < z1; z += cell) for (let x = x0; x < x1; x += cell) {
    const px = x + R() * cell, pz = z + R() * cell, r = 1.8 + R() * 2.2, keep = R();
    if (keep > 0.45 || F.mask('forest', px, pz) < 0.6 || !accept(px, pz)) continue;
    const y = Math.max(F.height(px, pz), F.waterY);
    out.push([px, y - 0.5, pz, r]);
    if (R() < 0.4) out.push([px + (R() - 0.5) * 6, y - 0.5, pz + (R() - 0.5) * 6, r * 0.5]);
  }
  return out;
}
