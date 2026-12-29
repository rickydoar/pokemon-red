import * as THREE from 'three';
import { shader } from '../../shared.js';

// Backdrop seen through the breaches of the mountain: a blazing gradient around `dir`.
export function makeGlowSky(dir, { low = [0.2, 0.16, 0.25], high = [0.5, 0.6, 0.9], glow = [3, 2, 1.1] } = {}) {
  const v = (a) => ({ value: new THREE.Vector3(...a) });
  const m = shader({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uDir: { value: dir.clone().normalize() }, uLo: v(low), uHi: v(high), uGl: v(glow) },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
    fragmentShader: /* glsl */`
      uniform vec3 uDir, uLo, uHi, uGl; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD);
        float s = max(dot(d,uDir),0.);
        vec3 c = mix(uLo, uHi, smoothstep(-.05,.6,d.y));
        float cl = texture2D(uNoise, vec2(atan(d.z,d.x)*.6+uTime*.003, d.y*1.5)).r;
        c *= .85+.3*cl;
        c += uGl*(pow(s,6.)*.25 + pow(s,40.)*.8);
        gl_FragColor = vec4(hdDim(c),1.);
      }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}
