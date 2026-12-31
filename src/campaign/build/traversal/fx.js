import * as THREE from 'three';
import { G } from '../../../state.js';
import { clock, rand, pick, anim, ease } from '../../../core.js';
import { shader } from '../../../hd/shared.js';
import { PlayFX } from '../../../hd/play/fx.js';
import { count } from './kit.js';

// Particles and short-lived effects for traversal. One pool per scene, stepped by the area's updaters.

export const quiet = () => !!(clock.skip || G.noRender);
const pools = new WeakMap();

/** The effect pool of an area: { fx, add(obj, fn(dt) -> alive) }. */
export function stage(A) {
  let S = pools.get(A);
  if (S) return S;
  const fx = new PlayFX(), live = [];
  fx.attach(A.scene); fx.mesh.name = 'traversal-fx';
  S = {
    fx,
    add(obj, fn) { A.scene.add(obj); live.push({ obj, fn }); return obj; },
  };
  A.updaters.push((dt) => {
    fx.update(dt);
    for (let i = live.length - 1; i >= 0; i--) if (!live[i].fn(dt)) { live[i].obj.removeFromParent(); live.splice(i, 1); }
  });
  pools.set(A, S);
  return S;
}
export const fxOf = (A) => (quiet() ? null : stage(A).fx);

const ADD = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const PREMULT = ADD;

// ---------- slash ----------
let slashGeo;
function arcGeo() {
  if (slashGeo) return slashGeo;
  const pos = [], uv = [], idx = [], n = 32;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (t - 0.5) * 2.5, w = Math.sin(t * Math.PI) ** 0.8 * 0.22;
    for (const v of [0, 1]) { const r = 1 - v * w; pos.push(Math.sin(a) * r, Math.cos(a) * r - 0.75, 0); uv.push(t, v); }
    if (i) { const b = i * 2; idx.push(b - 2, b - 1, b, b - 1, b + 1, b); }
  }
  slashGeo = new THREE.BufferGeometry();
  slashGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); slashGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); slashGeo.setIndex(idx);
  return slashGeo;
}
/** A crescent cut facing the camera. */
export function slash(A, x, y, z, roll = 0, size = 1.6, col = 0xc8ffd8, delay = 0) {
  if (quiet()) return;
  const mat = shader({ ...ADD, uniforms: { uK: { value: 0 }, uC: { value: new THREE.Color(col) } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vU; uniform float uK; uniform vec3 uC;
      void main(){ float head = uK*2.2; float d = head - vU.x; if (d < 0.) discard;
        float tail = smoothstep(1.1, 0., d); float edge = smoothstep(1., .1, vU.y);
        float a = tail*edge*(1.-smoothstep(.6,1.,uK));
        vec3 c = mix(uC*1.8, vec3(3.), smoothstep(.45,.05,vU.y));
        gl_FragColor = vec4(c*a, a*.35); }` });
  const m = new THREE.Mesh(arcGeo(), mat); m.renderOrder = 7; m.userData.noReflect = true; m.visible = false;
  m.position.set(x, y, z); m.scale.setScalar(size);
  if (G.camera) { m.quaternion.copy(G.camera.quaternion); m.position.addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(m.quaternion), 0.9); }
  m.rotateZ(roll);
  let t = -delay;
  stage(A).add(m, (dt) => { t += dt; m.visible = t > 0; mat.uniforms.uK.value = Math.max(0, t / 0.32); if (t > 0.32) { mat.dispose(); return false; } return true; });
}

// ---------- recipes ----------
export function leafBurst(fx, x, y, z, floor, cols, n = 30, sp = 3) {
  for (let i = 0, N = count(n, 8); i < N; i++) {
    const a = rand(0, 6.283), v = rand(0.4, 1) * sp;
    fx.spawn('leaf', x + Math.cos(a) * 0.5, y + rand(-0.5, 0.6), z + Math.sin(a) * 0.5, { vx: Math.cos(a) * v, vy: rand(1, 4), vz: Math.sin(a) * v, g: 4.5, drag: 2.6, flut: 1.6, c: pick(cols), I: 1.2, s: rand(0.1, 0.18), life: rand(1.1, 1.9), spin: rand(-8, 8), fout: 0.3, fin: 0, floor: floor + 0.05 });
  }
}
export function chips(fx, x, y, z, floor, cols, n = 14, sp = 3, s = 0.08) {
  for (let i = 0, N = count(n, 5); i < N; i++) {
    const a = rand(0, 6.283), v = rand(0.4, 1) * sp;
    fx.spawn('confetti', x, y, z, { vx: Math.cos(a) * v, vy: rand(2, 5), vz: Math.sin(a) * v, g: 13, drag: 0.6, c: pick(cols), I: 1.1, s: s * rand(0.7, 1.4), life: rand(0.6, 1), spin: rand(-12, 12), fout: 0.3, fin: 0, floor: floor + 0.04 });
  }
}
export function puffs(fx, x, y, z, col, n = 8, r = 1, s = 0.6, a = 0.6) {
  for (let i = 0, N = count(n, 3); i < N; i++) {
    const q = (i / N) * 6.283 + rand(0.5), c = Math.cos(q), d = Math.sin(q);
    fx.spawn('dust', x + c * r * 0.6, y + rand(0.1, 0.4), z + d * r * 0.6, { vx: c * rand(1.2, 2.4) * r, vy: rand(0.3, 1.1), vz: d * rand(1.2, 2.4) * r, drag: 3.2, c: col, s: s * 0.4, s1: s * rand(0.8, 1.3), a, life: rand(0.6, 1.0), fout: 0.6 });
  }
}
/** Water thrown up in a crown. */
export function splash(fx, x, y, z, power = 1, r = 0.8) {
  for (let i = 0, N = count(26 * power, 8); i < N; i++) {
    const a = rand(0, 6.283), c = Math.cos(a), d = Math.sin(a), v = rand(1, 2.6) * power;
    fx.spawn('dust', x + c * r, y + 0.1, z + d * r, { vx: c * v, vy: rand(2.5, 5.5) * (0.6 + 0.4 * power), vz: d * v, g: 13, drag: 0.4, c: i % 3 ? 0xe8f8ff : 0xa8e0ff, I: 1.15, s: rand(0.07, 0.15) * (0.7 + 0.3 * power), s1: 0.05, a: 0.95, life: rand(0.5, 0.85), fin: 0, fout: 0.3 });
  }
  for (let i = 0, N = count(10 * power, 4); i < N; i++) {
    const a = (i / N) * 6.283, c = Math.cos(a), d = Math.sin(a);
    fx.spawn('dust', x + c * r, y + 0.15, z + d * r, { vx: c * 1.8 * power, vy: rand(0.6, 1.6), vz: d * 1.8 * power, drag: 3, g: 1.5, c: 0xf4fcff, I: 1.1, s: 0.25, s1: 0.6 * (0.6 + 0.4 * power), a: 0.8, life: rand(0.45, 0.7), fout: 0.6 });
  }
  fx.spawn('ring', x, y + 0.1, z, { c: 0xc8f0ff, I: 0.9, s: r, s1: r + 2.4 * power, life: 0.8, fin: 0, fout: 0.8 });
  fx.spawn('ring', x, y + 0.1, z, { c: 0xc8f0ff, I: 0.6, s: r * 0.8, s1: r + 1.8 * power, life: 0.9, delay: 0.15, fin: 0, fout: 0.8 });
}

/** Runs fn(k) over dur seconds without blocking; events fire once when their time passes. */
export function timeline(dur, fn, events = []) {
  const left = events.slice();
  return anim(dur, (k) => {
    const t = k * dur;
    while (left.length && left[0][0] <= t) { const e = left.shift(); if (!quiet()) e[1](); }
    fn(t, k);
  }, ease.lin);
}
