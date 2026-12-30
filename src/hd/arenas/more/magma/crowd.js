import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { FIELD_GLSL } from './mat.js';
import { Kit, rgb } from './kit.js';

// Instanced spectators with their own palettes, animated on the GPU.
// part: 0 body, 1 head, 2 hair, 3/4 arms, 5 light stick, 6 cap

const SKIN = [0xf6d2b4, 0xe8b48e, 0xc98c64, 0x9a6444];
const HAIR = [0x2e2428, 0x5a3a2a, 0x8a5a34, 0xd8a850, 0x3a3448];

function figure() {
  const K = new Kit(5), part = (i) => { K.layer = i; K.c = [1, 1, 1]; };
  part(0); K.lathe(0, 0, 0, [[0.2, 0, 0.55], [0.24, 0.3, 0.85], [0.25, 0.55], [0.18, 0.68], [0.08, 0.74]], 6);
  part(1); K.ball(0, 0.95, 0, 0.22, 0.22, 0.21, 7, 5, { ao: 0.1 });
  part(2); K.push(0, 0.99, -0.04, 0, -0.5); K.lathe(0, 0, 0, [[0.24, -0.08], [0.245, 0.05], [0.17, 0.17], [0, 0.23]], 7); K.pop();
  part(6); K.lathe(0, 1.04, 0, [[0.25, 0], [0.23, 0.1], [0.12, 0.18], [0, 0.2]], 6); K.face([[-0.17, 1.05, 0.18], [0.17, 1.05, 0.18], [0.12, 1.03, 0.38], [-0.12, 1.03, 0.38]], [0, 1, 0]);
  for (const s of [-1, 1]) { part(s < 0 ? 3 : 4); K.rod([s * 0.26, 0.62, 0], [s * 0.27, 0.2, 0], 0.065, 0.06, 4); }
  part(5); K.rod([0.27, 0.22, 0], [0.27, -0.2, 0], 0.04, 0.04, 4);
  return K.geometry();
}

/** seats: [[x,y,z,yaw,team]]. teams: arrays of shirt colors. */
export function makeCrowd(seats, F, { teams, sticks = [0xffb040], caps = 0.3, stick = 0.2, gain = 1, scale = 1.35, calm = 0 }) {
  const R = rng(123), pick = (a) => rgb(a[Math.floor(R() * a.length)]);
  const mat = shader({
    side: THREE.DoubleSide, uniforms: { ...F, uGain: { value: new THREE.Vector3(gain, scale, calm) } },
    vertexShader: FIELD_GLSL + /* glsl */`
      attribute vec4 aS; attribute vec3 color; attribute vec4 aP; attribute vec4 aR; attribute vec3 aC0; attribute vec3 aC1; attribute vec3 aC2; attribute vec3 aC3;
      uniform vec3 uGain; varying vec3 vC; varying vec3 vW;
      vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }
      void main(){
        vec3 p = position, n = normal; float k = floor(aS.x+.5), seed = aR.x, t = uTime;
        float ang = atan(aP.z,aP.x);
        float wave = smoothstep(.7,1.,sin(ang*2.-t*1.1));
        float mood = .5+.5*sin(t*.8+seed*40.);
        float ex = clamp((aR.y*.5+wave*.7+smoothstep(.6,1.,mood)*.4)*(1.-uGain.z)+uExcite, 0., 1.3);
        float rate = 6.+fract(seed*7.)*3., hop = abs(sin(t*rate*.5+seed*30.));
        vec3 col = aC0; bool stick = aR.w > .5;
        if (k == 1.) col = aC1; if (k == 2.) col = aC2;
        if (k == 6.) { col = aC0*.8; if (aR.z < .5) p = vec3(0.,.95,0.); }
        if (k >= 3. && k <= 5.) {
          float sd = k == 3. ? -1. : 1., up = smoothstep(.35,.7,ex+(sd > 0. ? .1 : -.05));
          if (stick && sd > 0.) up = 1.;
          float a = mix(.15, 2.6+.4*sin(t*rate*(stick ? .6 : 1.)+seed*20.+sd), up);
          if (k == 5.) { if (!stick) p = vec3(.26,.6,0.); } else if (position.y < .3) col = aC1;
          vec2 piv = vec2(sd*.22,.62); p.xy = piv+rot(p.xy-piv,a*sd); n.xy = rot(n.xy,a*sd);
        }
        float jump = hop*.24*smoothstep(.3,1.,ex);
        p.y = p.y*(1.+.2*jump)+jump+.02*sin(t*2.+seed*50.);
        p.x += sin(t*1.7+seed*20.)*.05*p.y;
        p *= .9+fract(seed*13.)*.22;
        float c = cos(aP.w), s = sin(aP.w);
        vec3 w = aP.xyz+vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z)*uGain.y;
        vec3 nw = normalize(vec3(c*n.x+s*n.z, n.y, -s*n.x+c*n.z));
        vec4 f = rkField(w);
        float lit = smoothstep(-.1,.3,dot(nw,uSunDir))*max(rkSun(w,f),.3);
        vC = col*color*(hdAmbient(nw)*1.2+uSunCol*lit*.8+rkFire(w,f)+rkExtra(w,nw))*uGain.x;
        if (k == 5.) vC = aC3*2.6*(1.+uExcite*.5);
        vW = w; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: FIELD_GLSL + 'varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(rkHaze(vC,vW),vW)),1.); }',
  });
  const base = figure(), root = new THREE.Group(), buckets = Array.from({ length: 8 }, () => []);
  root.name = 'mg-crowd';
  for (const s of seats) buckets[Math.floor(((Math.atan2(s[2], s[0]) / 6.2832 + 1) % 1) * 8) % 8].push(s);
  for (const b of buckets) {
    if (!b.length) continue;
    const g = new THREE.InstancedBufferGeometry();
    for (const k of ['position', 'normal', 'color', 'aS']) g.setAttribute(k, base.attributes[k]);
    g.setIndex(base.index);
    const n = b.length, P = new Float32Array(n * 4), Rr = new Float32Array(n * 4), C = [0, 1, 2, 3].map(() => new Float32Array(n * 3)), box = new THREE.Box3();
    b.forEach((s, i) => {
      P.set([s[0], s[1], s[2], s[3] + (R() - 0.5) * 0.5], i * 4); Rr.set([R(), R(), R() < caps ? 1 : 0, R() < stick ? 1 : 0], i * 4);
      [teams[(s[4] || 0) % teams.length], SKIN, HAIR, sticks].forEach((pal, j) => C[j].set(pick(pal), i * 3));
      box.expandByPoint(new THREE.Vector3(s[0], s[1] + 1, s[2]));
    });
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(Rr, 4));
    C.forEach((c, j) => g.setAttribute('aC' + j, new THREE.InstancedBufferAttribute(c, 3)));
    g.instanceCount = n; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 2.5;
    root.add(new THREE.Mesh(g, mat));
  }
  return root;
}
