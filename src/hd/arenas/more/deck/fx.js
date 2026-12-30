import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { rgb, count } from './kit.js';

// Ambient effects. Each batch is a single draw call animated on the GPU.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true };
const ALPHA = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true };
const BEACON = 'float dkBeacon(float ph){ return uTime*3.2 + ph*6.2832; }';

function quads(list, sizes, fill) {
  const n = list.length, pos = new Float32Array(n * 12), q = new Float32Array(n * 8), idx = new Uint32Array(n * 6);
  const A = Object.fromEntries(Object.entries(sizes).map(([k, s]) => [k, new Float32Array(n * 4 * s)]));
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  list.forEach((it, i) => {
    const d = fill(it, i);
    for (let k = 0; k < 4; k++) {
      const v = i * 4 + k; pos.set(d.p, v * 3); q.set(C[k], v * 2);
      for (const a in sizes) A[a].set(d[a], v * sizes[a]);
    }
    idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aQ', new THREE.BufferAttribute(q, 2));
  for (const a in sizes) g.setAttribute(a, new THREE.BufferAttribute(A[a], sizes[a]));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
function fxMesh(g, m, order, name, reflect = false) {
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; o.userData.noReflect = !reflect; return o;
}
const scale = (c, k) => rgb(c).map((v) => v * k);

/** Collects glows, beams, smoke and motes while an arena is laid out. */
export class Effects {
  constructor(seed = 7) { this.R = rng(seed); this.halos = []; this.beams = []; this.puffs = []; this.motes = []; }
  /** mode: 0 steady, 1 pulse, 2 blink, 3 rotating beacon, 4 twinkle */
  halo(p, r, c, k = 0.5, { mode = 0, ph = 0, push = r * 0.3 } = {}) { this.halos.push({ p, aD: [r, mode, ph, push], aC: scale(c, k) }); }
  /** Volumetric cone from a to b. */
  beam(a, b, w0, w1, c, k = 0.2) { this.beams.push({ p: a, aB: [...b, 0], aD: [w0, w1, this.R() * 10, 0], aC: scale(c, k) }); }
  /** Pair of beams sweeping around a beacon. */
  sweep(p, len, w, c, k = 0.3, ph = 0, drop = 0.1) { for (const o of [0, Math.PI]) this.beams.push({ p, aB: [len, drop, o, 1], aD: [w * 0.15, w, this.R() * 10, ph], aC: scale(c, k) }); }
  /** Drifting puffs of smoke, steam or spray. */
  smoke(p, { n = 12, vel = [0, 6, 0], r0 = 0.5, r1 = 2.5, life = 5, c = 0xffffff, a = 0.6, jitter = 0.5 } = {}) {
    const m = count(n, 3);
    for (let i = 0; i < m; i++) {
      const j = () => (this.R() - 0.5) * 2 * jitter;
      this.puffs.push({ p: [p[0] + j(), p[1] + j() * 0.3, p[2] + j()], aV: [vel[0] + j() * 2, vel[1] * (0.85 + this.R() * 0.3), vel[2] + j() * 2, 1 / life], aD: [r0, r1 * (0.8 + this.R() * 0.4), i / m + this.R() * 0.03, this.R() * 10], aC: [...rgb(c), a] });
    }
  }
  /** Floating motes. vel is the travel over one life. */
  mote(p, { vel = [0, 4, 0], size = 0.06, life = 6, c = 0xffffff, k = 1.5, sway = 0.5 } = {}) {
    this.motes.push({ p, aV: [...vel, 1 / (life * (0.7 + this.R() * 0.6))], aD: [size * (0.6 + this.R() * 0.8), this.R(), sway, this.R() * 6.28], aC: scale(c, k) });
  }

  build(excite = { value: 0 }, { shade = [0.6, 0.64, 0.8], lit = [1.2, 1.12, 1.02] } = {}) {
    const G = new THREE.Group(); G.name = 'deck-fx'; G.userData.noReflect = true;
    if (this.halos.length) G.add(fxMesh(quads(this.halos, { aD: 4, aC: 3 }, (h) => h), shader({
      ...ADD, uniforms: { uExcite: excite },
      vertexShader: /* glsl */`${BEACON}
        attribute vec2 aQ; attribute vec4 aD; attribute vec3 aC; uniform float uExcite; varying vec2 vQ; varying vec3 vC; varying float vS;
        void main(){
          vec4 mv = viewMatrix*vec4(position,1.); float d = length(mv.xyz);
          float k = .94+.06*sin(uTime*5.+position.x*3.+position.z); float r = aD.x; vS = 0.;
          if (aD.y > 3.5) { k = pow(.5+.5*sin(uTime*(1.5+fract(aD.z*7.)*2.)+aD.z*40.), 6.); vS = 2.; r *= .5+.5*k; }
          else if (aD.y > 2.5) { float a = dkBeacon(aD.z); vec2 V = normalize(cameraPosition.xz-position.xz+1e-4); float f = pow(abs(dot(V, vec2(cos(a),sin(a)))), 8.); k = .35+1.8*f; r *= .8+.6*f; vS = f; }
          else if (aD.y > 1.5) k = .1+1.2*step(.5, fract(uTime*.9+aD.z));
          else if (aD.y > .5) { float p = .5+.5*sin(uTime*3.4+aD.z*6.283); k = .3+1.1*p*p; }
          mv.xyz -= mv.xyz/max(d,1e-3)*min(aD.w, d*.5);
          mv.xy += aQ*r; vQ = aQ;
          vC = aC*k*(1.+uExcite*.7)*(1.-uDim*.7)*smoothstep(1.,4.,d);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vS;
        void main(){ float r = max(1.-length(vQ),0.); float a = r*r*r + r*r*r*r*r*.6;
          a = mix(a, a*.5, step(1.5, vS)); float sv = min(vS,1.);
          a += sv*(max(1.-abs(vQ.y)*10.,0.)*max(1.-abs(vQ.x),0.) + max(1.-abs(vQ.x)*12.,0.)*max(1.-abs(vQ.y)*1.4,0.)*.6);
          gl_FragColor = vec4(vC*a, 1.); }`,
    }), 7, 'deck-halos'));

    if (this.beams.length) G.add(fxMesh(quads(this.beams, { aB: 4, aD: 4, aC: 3 }, (h) => h), shader({
      ...ADD, uniforms: { uExcite: excite },
      vertexShader: /* glsl */`${BEACON}
        attribute vec2 aQ; attribute vec4 aB; attribute vec4 aD; attribute vec3 aC; uniform float uExcite;
        varying vec2 vQ; varying vec3 vW; varying vec3 vC; varying vec2 vI;
        void main(){
          float t = aQ.y*.5+.5; vec3 b = aB.xyz;
          if (aB.w > .5) { float a = dkBeacon(aD.w)+aB.z; b = position + vec3(cos(a), -aB.y, sin(a))*aB.x; }
          vec3 ax = normalize(b-position), c = mix(position, b, t);
          vec3 toC = normalize(cameraPosition-c);
          vec3 sd = cross(ax,toC); sd /= max(length(sd),1e-4);
          vW = c + sd*aQ.x*mix(aD.x,aD.y,t);
          vQ = vec2(aQ.x,t); vC = aC*(1.-smoothstep(.85,.99,abs(dot(ax,toC))))*(1.+uExcite*.6)*(1.-uDim*.8);
          vI = vec2(aD.z, aB.w);
          gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
        }`,
      fragmentShader: /* glsl */`varying vec2 vQ; varying vec3 vW; varying vec3 vC; varying vec2 vI;
        void main(){
          float e = max(1.-abs(vQ.x),0.); e = e*e*(3.-2.*e);
          float st = texture2D(uNoise, vec2(vQ.x*.35+vI.x, vQ.y*.5-uTime*.03)).r;
          float along = smoothstep(0.,.06,vQ.y)*(1.-smoothstep(.55,1.,vQ.y))*mix(1.,.35,vQ.y);
          if (vI.y > .5) along = smoothstep(0.,.05,vQ.y)*pow(1.-vQ.y,1.6);
          float near = smoothstep(2.,8.,length(vW-cameraPosition))*smoothstep(-.2,1.,vW.y);
          gl_FragColor = vec4(vC*e*along*(.6+.8*st)*near, 1.);
        }`,
    }), 6, 'deck-beams'));

    if (this.puffs.length) G.add(fxMesh(quads(this.puffs, { aV: 4, aD: 4, aC: 4 }, (h) => h), shader({
      ...ALPHA, uniforms: { uShade: { value: new THREE.Vector3(...shade) }, uLit: { value: new THREE.Vector3(...lit) }, uExcite: excite },
      vertexShader: /* glsl */`
        attribute vec2 aQ; attribute vec4 aV; attribute vec4 aD; attribute vec4 aC; uniform float uExcite;
        varying vec2 vQ; varying vec2 vN; varying vec4 vC; varying vec3 vW; varying vec2 vK;
        void main(){
          float k = fract(uTime*aV.w + aD.z);
          float e = 1.-(1.-k)*(1.-k);
          vec3 c = position + vec3(aV.x*k, aV.y*mix(k,e,.6), aV.z*k);
          c.x += sin(k*5.+aD.w*3.)*aD.y*.25*k; c.z += cos(k*4.+aD.w*2.)*aD.y*.25*k;
          float r = mix(aD.x, aD.y, sqrt(k))*(1.+uExcite*.25);
          float a = aD.w*6.+k*1.2; mat2 R = mat2(cos(a),sin(a),-sin(a),cos(a));
          vec4 mv = viewMatrix*vec4(c,1.); mv.xy += aQ*r;
          vQ = aQ; vN = R*aQ; vC = aC; vW = c; vK = vec2(k, aD.w);
          vC.a *= smoothstep(0.,.1,k)*(1.-smoothstep(.45,1.,k))*smoothstep(2.,7.,-mv.z);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */`uniform vec3 uShade; uniform vec3 uLit; varying vec2 vQ; varying vec2 vN; varying vec4 vC; varying vec3 vW; varying vec2 vK;
        void main(){
          float r = length(vQ);
          float n = texture2D(uNoise, vN*.2+vK.y).r, n2 = texture2D(uNoise, vN*.45+vK.y*1.7).g;
          float d = r + (n-.5)*.6 + (n2-.5)*.25 + vK.x*.15;
          float a = smoothstep(.9,.5,d)*smoothstep(1.,.8,r)*vC.a;
          if (a < .004) discard;
          float l = smoothstep(-.35,.25, vQ.y + (n-.5)*1.2 - vQ.x*.2);
          gl_FragColor = vec4(hdDim(hdFog(vC.rgb*mix(uShade,uLit,l), vW)), a);
        }`,
    }), 5, 'deck-smoke'));

    if (this.motes.length) G.add(fxMesh(quads(this.motes, { aV: 4, aD: 4, aC: 3 }, (h) => h), shader({
      ...ADD,
      vertexShader: /* glsl */`
        attribute vec2 aQ; attribute vec4 aV; attribute vec4 aD; attribute vec3 aC; varying vec2 vQ; varying vec3 vC;
        void main(){
          float k = fract(uTime*aV.w + aD.y);
          vec3 c = position + aV.xyz*k;
          c += vec3(sin(k*7.+aD.w), sin(k*5.+aD.w*2.)*.4, cos(k*6.+aD.w*1.3))*aD.z;
          vec4 mv = viewMatrix*vec4(c,1.); float d = -mv.z;
          float rr = max(aD.x, d*.0018);
          mv.xy += aQ*rr; vQ = aQ;
          vC = aC*smoothstep(0.,.15,k)*(1.-smoothstep(.6,1.,k))*(aD.x/rr)*(.65+.35*sin(uTime*6.+aD.w*9.))*smoothstep(1.,4.,d)*(1.-uDim*.7);
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*r*r, 1.); }',
    }), 8, 'deck-motes'));
    return G;
  }
}
