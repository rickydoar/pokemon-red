import * as THREE from 'three';
import { Kit } from '../../../../hd/town/kit.js';
import { shader } from '../../../../hd/shared.js';

// Effects the shared civic material cannot draw: see-through conservatory glass and chasing lights.
// Each is one extra mesh per building.

const VERT = `attribute vec4 aX; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec2 vU; varying vec4 vX;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; vU = uv; vX = aX; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HEAD = 'varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec2 vU; varying vec4 vX;';

let glassM, lightM;
// aX.x: base opacity, aX.y: per-pane variation, aX.z: 1 for stained glass
function glassMat() {
  return (glassM ||= shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, vertexShader: VERT,
    fragmentShader: `${HEAD}
void main(){
  vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN);
  bool back = dot(N, V) < 0.; if (back) N = -N;
  float fr = pow(1. - max(dot(N, V), 0.), 2.5);
  vec3 R = reflect(-V, N);
  vec3 sky = hdSky(vec3(R.x, abs(R.y) * .8 + .1, R.z));
  float cl = smoothstep(.5, .8, texture2D(uNoise, R.xz / (abs(R.y) + .5) * .2 + vW.xz * .01).r);
  sky = mix(sky, vec3(1.05), cl * .5);
  float d = fract((vW.x + vW.z) * .16 + vW.y * .22 + (V.x + V.z) * .35);
  float gl = smoothstep(.50, .52, d) * (1. - smoothstep(.60, .62, d)) + smoothstep(.67, .68, d) * (1. - smoothstep(.71, .72, d));
  float spec = smoothstep(.3, .6, pow(max(dot(R, uSunDir), 0.), 80.));
  float dist = smoothstep(40., 140., length(cameraPosition - vW));
  vec3 col = mix(vC, sky, .3 + fr * .55) + gl * .4 + uSunCol * spec * 1.5;
  float a = vX.x + (vX.y - .5) * .08 + fr * .5 + gl * .12 + spec * .6 + dist * .2;
  if (back) { col = mix(vec3(.32, .55, .42), sky, .35); a = .35; }
  if (vX.z > .5) { col = vC * (1.0 + .3 * vX.y) + gl * .15; a = back ? .35 : .62; }
  gl_FragColor = vec4(hdDim(hdFog(col, vW)), clamp(a, 0., .92));
}`,
  }));
}

// aX.x: position along the run (in bulbs), aX.y: mode, aX.z: speed, aX.w: phase
// modes: 0 chase, 1 steady neon, 2 blink, 3 pulse, 4 running rainbow
function lightMat() {
  return (lightM ||= shader({
    vertexColors: true, vertexShader: VERT,
    fragmentShader: `${HEAD}
void main(){
  vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN);
  float f = max(dot(N, V), 0.), m = floor(vX.y + .5), t = uTime * vX.z + vX.w;
  vec3 col = vC; float on = 1.;
  if (m < .5) { float k = fract((vX.x - floor(t)) / 3.); on = k < .3 ? 1. : k < .6 ? .35 : .12; }
  else if (m < 1.5) { on = .9 + .1 * sin(t * 3.) ; float fl = step(.985, fract(sin(floor(uTime * 9.) + vX.w * 7.) * 437.5)); on *= 1. - fl * .35; }
  else if (m < 2.5) on = mix(.15, 1., step(.5, fract(t + vX.x * .5)));
  else if (m < 3.5) on = .55 + .45 * sin(t - vX.x * .5);
  else { vec3 h = clamp(abs(mod((vX.x * .04 - t) * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); col = mix(vC, h * h + .05, .75); }
  float core = m < .5 || (m > 1.5 && m < 2.5) ? f * f : smoothstep(.1, .9, f);
  vec3 lit = col * (1.5 + 1.6 * core) + vec3(1., .95, .85) * core * core * (m < .5 ? .9 : .35);
  vec3 off = col * (.28 + .25 * max(dot(N, uSunDir), 0.));
  gl_FragColor = vec4(hdDim(hdFog(mix(off, lit, on), vW)), 1.);
}`,
  }));
}

export const LIGHT = { chase: 0, neon: 1, blink: 2, pulse: 3, rainbow: 4 };

/** A side kit in the frame of the building. */
export class FxKit extends Kit {
  constructor(C) { super(31); this.site = C; this.M.copy(C.K.M); this.NM.copy(C.K.NM); this.x = [0, 0, 0, 0]; }
  v(...a) { const i = super.v(...a); this.S.set(this.x, i * 4); return i; }
  /** Runs fn in the current frame of the main kit. */
  here(fn) { const M = this.M.clone(); this.M.copy(this.site.K.M); this.NM.copy(this.site.K.NM); fn(this); this.M = M; this.NM.getNormalMatrix(this.M); }
  set(col, a = 0, b = 0, cc = 0, d = 0) { this.mat(col); this.uo = this.vo = 0; this.us = 1; this.x = [a, b, cc, d]; return this; }
  finish(kind) {
    if (!this.n) return null;
    const g = this.geometry();
    // renamed so the civic builder does not adopt it as a building chunk
    g.setAttribute('aX', g.attributes.aS); g.deleteAttribute('aS');
    const m = new THREE.Mesh(g, kind === 'glass' ? glassMat() : lightMat());
    m.name = 'cel-' + kind; m.matrixAutoUpdate = false;
    if (kind === 'glass') m.renderOrder = 2;
    this.site.add(m); this.release();
    return m;
  }
}
