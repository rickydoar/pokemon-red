import * as THREE from 'three';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { FIELD_GLSL } from '../../../../../hd/field.js';
import { rng } from '../../../../../core.js';

// Life in the canyon air: raptors circling on the thermals and dust drifting on the wind.

/** birds: [[x, y, z, radius], ...] */
export function makeRaptors(birds) {
  const R = rng(61), P = [], B = [], S = [];
  // one wing pair and a tail, in bird space (x across, z forward)
  const tri = [[0, 0.5, 0, 0], [0.25, 0.3, 0.1, 0], [0, -0.4, 0, 0],
    [0.15, 0.35, 0, 0], [0.9, 0.4, 0.5, 0], [0.8, -0.25, 0.5, 0], [0.15, 0.35, 0, 0], [0.8, -0.25, 0.5, 0], [0.1, -0.3, 0, 0],
    [0.9, 0.4, 0.5, 0], [1.7, 0.1, 1, 0], [0.8, -0.25, 0.5, 0], [1.7, 0.1, 1, 0], [1.5, -0.3, 0.95, 0], [0.8, -0.25, 0.5, 0],
    [0, -0.3, 0, 0], [0.3, -0.9, 0, 0], [0, -0.95, 0, 0]];
  for (const [x, y, z, r] of birds) {
    const seed = [R() * 6.28, (0.12 + R() * 0.08) * (R() < 0.5 ? 1 : -1), 0.9 + R() * 0.5, R() * 10];
    for (const sd of [1, -1]) for (const [a, b, w] of tri) { P.push(a * sd, w, b); B.push(x, y, z, r); S.push(...seed); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4));
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 aB; attribute vec4 aS; varying vec3 vW; varying float vK;
      void main(){
        float a = aS.x + uTime*aS.y, dir = sign(aS.y);
        vec3 c = aB.xyz + vec3(cos(a)*aB.w, sin(uTime*.3+aS.w)*2.5, sin(a)*aB.w);
        vec2 f = vec2(-sin(a), cos(a))*dir, rt = vec2(-f.y, f.x);
        float flap = smoothstep(.6, .9, sin(uTime*.5+aS.w)) ;
        float lift = position.y*(.25 + sin(uTime*7.+aS.w)*.7*flap);
        float bank = -position.x*.3*dir;
        vec3 l = vec3(position.x, lift+bank, position.z)*aS.z;
        vec3 w = c + vec3(rt.x*l.x + f.x*l.z, l.y, rt.y*l.x + f.y*l.z);
        vW = w; vK = position.y;
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; varying float vK;
      void main(){ vec3 c = mix(vec3(.32,.2,.12), vec3(.14,.09,.07), vK)*(uAmbSky + uSunCol*.5); gl_FragColor = vec4(hdDim(hdFog(c, vW)), 1.); }`,
  }));
  m.frustumCulled = false; m.name = 'r9-raptors'; m.userData.noReflect = true;
  return m;
}

/** Sunlit dust motes and low gusts of grit around the camera. */
export function makeDust(F) {
  const n = Math.round(160 * QUALITY.k), R = rng(17), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => R()), 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, shader({
    uniforms: F.uniforms, transparent: true, depthWrite: false,
    vertexShader: FIELD_GLSL + /* glsl */`
      attribute vec4 aA; varying vec2 vQ; varying float vA; varying vec3 vW;
      void main(){
        float S = 40.;
        vec3 fw = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
        vec2 ctr = cameraPosition.xz + fw.xz*14.;
        float gust = step(.85, aA.w);
        vec2 p = aA.xy*S*3. + uWind.xy*uTime*(1.2+aA.z*1.5+gust*2.);
        p = ctr + mod(p-ctr+S*.5, S)-S*.5;
        float gy = fieldH(p);
        float h = mix(.3+aA.z*aA.z*5., .5, gust) + sin(uTime+aA.x*40.)*.2;
        vec3 w = vec3(p.x, gy+h, p.y);
        vec4 bio = fieldC(p);
        float edge = 1.-smoothstep(S*.3, S*.5, length(p-ctr));
        vA = edge*smoothstep(.3,.7,bio.b)*step(uWaterY+.3, gy)*smoothstep(1.5,4.,distance(w,cameraPosition))*mix(.8, .10*hdGust(p), gust);
        vec4 mv = viewMatrix*vec4(w,1.);
        mv.xy += position.xy*mix(vec2(.035+aA.w*.03), vec2(3.,.9), gust);
        vQ = position.xy; vW = w;
        gl_Position = projectionMatrix*mv;
        if (vA < .005) gl_Position = vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying float vA; varying vec3 vW;
      void main(){ float a = max(1.-length(vQ),0.); gl_FragColor = vec4(hdDim(hdFog(vec3(1.,.82,.6)*(uAmbSky*.6+uSunCol*.9), vW)), a*a*vA); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5; m.name = 'r9-dust'; m.userData.noReflect = true;
  return m;
}
