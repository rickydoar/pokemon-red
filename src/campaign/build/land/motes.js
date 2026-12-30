import * as THREE from 'three';
import { rng } from '../../../core.js';
import { shader, QUALITY } from '../../../hd/shared.js';
import { FIELD_GLSL } from '../../../hd/field.js';

// Drifting lights around the camera: will-o'-wisps, embers and sunlit dust. One draw call.

const KINDS = {
  wisp: { n: 46, a: [0.75, 0.55, 1.6], b: [0.45, 1.1, 1.5], size: 0.22, rise: 0.6, speed: 0.5, high: 2.6, blink: 1 },
  embers: { n: 90, a: [2.2, 0.7, 0.15], b: [2.0, 1.2, 0.3], size: 0.06, rise: 6, speed: 1.6, high: 1, blink: 0.3 },
  dust: { n: 70, a: [0.5, 0.4, 0.22], b: [0.6, 0.5, 0.3], size: 0.05, rise: 0.8, speed: 1.4, high: 3, blink: 0.4 },
};

export function createMotes(F, kind, density = 1) {
  const K = typeof kind === 'object' ? { ...KINDS.wisp, ...kind } : KINDS[kind];
  if (!K) return null;
  const n = Math.max(1, Math.round(K.n * QUALITY.k * density)), R = rng(321);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, R), 4)); g.instanceCount = n;
  const uC = { value: new THREE.Vector3() }, f = (v) => v.toFixed(3);
  const m = new THREE.Mesh(g, shader({
    uniforms: { ...F.uniforms, uC, uA: { value: new THREE.Vector3(...K.a) }, uB: { value: new THREE.Vector3(...K.b) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: FIELD_GLSL + `attribute vec4 aS; uniform vec3 uC; uniform vec3 uA; uniform vec3 uB; varying vec2 vUv; varying vec3 vCol;
      void main(){
        vUv = position.xy;
        float t = uTime*${f(K.speed)}, ph = aS.w*50.;
        float life = fract(aS.z*7. + t*.06*(.6+aS.x*.8));
        vec2 w = aS.xy*400. + uWind.xy*t*.5 + vec2(sin(t*.5+ph), cos(t*.4+ph*1.3))*1.5;
        vec2 xz = uC.xz + mod(w - uC.xz + 22., 44.) - 22.;
        float vis = (1.-smoothstep(14., 22., length(xz-uC.xz)))*smoothstep(0.,.15,life)*(1.-smoothstep(.7,1.,life));
        vec3 p = vec3(xz.x, max(fieldH(xz), uWaterY) + .4 + aS.z*${f(K.high)} + life*${f(K.rise)} + sin(t+ph)*.25, xz.y);
        vec4 mv = viewMatrix*vec4(p,1.); float d = length(mv.xyz);
        float bl = mix(1., .35+.65*smoothstep(-.3,.6,sin(uTime*1.3+ph*3.)), ${f(K.blink)});
        vCol = mix(uA, uB, fract(aS.w*7.3))*vis*bl*smoothstep(1.,3.,d)*(1.-uDim);
        mv.xy += position.xy*max(${f(K.size)}*(.6+aS.y*.8), d*.004);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: 'varying vec2 vUv; varying vec3 vCol; void main(){ float r = length(vUv); float h = max(1.-r,0.); gl_FragColor = vec4(vCol*((1.-smoothstep(.05,.3,r))*1.4 + h*h*h*.5), 1.); }',
  }));
  m.name = 'land-fireflies'; m.frustumCulled = false; m.renderOrder = 6; m.userData.noReflect = true;
  const fwd = new THREE.Vector3();
  return { object: m, update(dt, t, cam) { if (!cam) return; cam.getWorldDirection(fwd); uC.value.set(cam.position.x + fwd.x * 10, 0, cam.position.z + fwd.z * 10); } };
}

/** A slow plume of smoke above the distant volcano. */
export function createPlume(cone, baseY) {
  const n = 14, R = rng(8), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 === 0 ? i / 4 / n : R())), 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, shader({
    uniforms: { uO: { value: new THREE.Vector3(cone.x, baseY, cone.z) } }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aS; uniform vec3 uO; varying vec2 vUv; varying vec3 vS;
      void main(){ vUv = position.xy; float t = fract(aS.x + uTime*.012);
        vec3 p = uO + vec3(uWind.x*t*t*260. + (aS.y-.5)*30., t*260., uWind.y*t*t*260. + (aS.z-.5)*30.);
        vec4 mv = viewMatrix*vec4(p,1.); mv.xy += position.xy*(30.+t*90.); vS = vec3(t, aS.w, 0.); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vS;
      void main(){ float n = texture2D(uNoise, vUv*.25+vS.y).r; float r = length(vUv)+ (n-.5)*.6;
        float a = (1.-smoothstep(.45,.8,r))*smoothstep(0.,.1,vS.x)*(1.-smoothstep(.5,1.,vS.x))*.75;
        vec3 c = mix(vec3(.22,.2,.24), vec3(.62,.56,.56), smoothstep(-.5,.6,vUv.y+vUv.x*.4+(n-.5)));
        c += vec3(.8,.25,.05)*(1.-smoothstep(0.,.25,vS.x))*(1.-smoothstep(-.8,.2,vUv.y));
        gl_FragColor = vec4(hdDim(mix(c, uFogCol, .35)), a); }`,
  }));
  m.name = 'land-plume'; m.frustumCulled = false; m.renderOrder = 960; m.userData.noReflect = true;
  return m;
}
