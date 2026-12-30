import * as THREE from 'three';
import { shader } from '../../hd/shared.js';

// Camera-facing light for the ceremony and the Hall of Fame: soft rays and glowing wisps.

const quad = new THREE.PlaneGeometry(2, 2);
const VS = `varying vec2 vQ; void main(){ vQ = position.xy; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.);
  float s = length(modelMatrix[0].xyz); mv.xy += position.xy*s; gl_Position = projectionMatrix*mv; }`;
const FS = `uniform vec3 uCol; uniform vec4 uK; varying vec2 vQ;
  void main(){
    float r = length(vQ); if (r > 1.) discard;
    float a;
    if (uK.z < .5) { // rays
      float an = atan(vQ.y, vQ.x+1e-5)+uK.y;
      float s = .5+.5*sin(an*12.); float s2 = .5+.5*sin(an*7.-uK.y*2.3);
      a = (smoothstep(.3,1.,s*s2+.25)*.7+.25)*pow(1.-r,1.8)*smoothstep(0.,.25,r);
    } else { // wisp
      a = exp(-r*4.5)*1.4 + smoothstep(.3,.15,r)*1.2; a *= 1.-smoothstep(.7,1.,r);
    }
    vec3 c = mix(uCol, vec3(1.), uK.z > .5 ? smoothstep(.3,.1,r)*.8 : 0.);
    gl_FragColor = vec4(c*a*uK.x, 1.);
  }`;
const pool = [];
function take(c, mode) {
  const m = pool.pop() || new THREE.Mesh(quad, shader({ uniforms: { uCol: { value: new THREE.Color() }, uK: { value: new THREE.Vector4() } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.material.uniforms.uCol.value.set(c); m.material.uniforms.uK.value.set(0, 0, mode, 0);
  m.frustumCulled = false; m.renderOrder = mode ? 20 : 8;
  return m;
}
function sprite(S, c, mode, life, fn) {
  const m = take(c, mode), K = m.material.uniforms.uK.value;
  return S.prop(m, { life, fn: (f, k, dt) => fn(m, K, k, dt, f.t), end: () => pool.push(m) });
}

/** Slowly turning rays behind `p`. `follow(out)` may move them. */
export function sunburst(S, p, r, c, life = 1.5, I = 0.6, follow) {
  return sprite(S, c, 0, life, (m, K, k, dt, t) => {
    if (follow) follow(m.position); else m.position.copy(p);
    m.scale.setScalar(r * (0.8 + 0.2 * Math.min(1, t * 3)));
    K.y += dt * 0.2; K.x = I * Math.min(1, t * 4) * Math.min(1, (life - t) / Math.min(0.8, life * 0.5));
  });
}
/** A glowing wisp driven by `at(t, out)`. */
export function wisp(S, at, r, c, life = 2, I = 1.2) {
  return sprite(S, c, 1, life, (m, K, k, dt, t) => {
    at(t, m.position); const e = Math.min(1, t * 4, (life - t) * 3);
    m.scale.setScalar(Math.max(0.001, r * e)); K.x = I * e;
  });
}
