import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader, QUALITY } from '../../../shared.js';
import { makeFlames, makeHalos, makeSparks, makeShafts, makeMist } from '../../rock/fx.js';
import { LAVA_GLSL } from './mat.js';

// GPU-animated atmosphere. Every effect here is a single draw call.

export { makeFlames, makeHalos, makeSparks, makeShafts, makeMist };
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, forceSinglePass: true };
const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, forceSinglePass: true };

function quads(n, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k]), 4));
  g.instanceCount = n; return g;
}
function fxMesh(g, m, order = 6) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.userData.noReflect = true; return o; }
const v3 = (c) => ({ value: new THREE.Vector3(...c) });
const per = (n) => Math.max(1, Math.round(n * QUALITY.k));

/** Billowing plumes. list: [{x,y,z,s,rise,n,drift,a}] */
export function makeSmoke(list, { dark = [0.08, 0.06, 0.08], lit = [0.9, 0.3, 0.08], speed = 0.08, alpha = 0.5 } = {}) {
  const R = rng(31), A = [], B = [], C = [];
  for (const p of list) {
    const n = per(p.n ?? 8);
    for (let i = 0; i < n; i++) {
      A.push(p.x, p.y, p.z, p.s); B.push((i + R() * 0.6) / n, p.rise ?? 10, R() * 6.28, 0.8 + R() * 0.4);
      C.push((R() - 0.5) * (p.spread ?? p.s), (R() - 0.5) * (p.spread ?? p.s), p.drift ?? 3, p.a ?? 1);
    }
  }
  return fxMesh(quads(A.length / 4, { aP: A, aB: B, aC: C }), shader({
    ...PREMUL, uniforms: { uDark: v3(dark), uLit: v3(lit), uK: { value: new THREE.Vector2(speed, alpha) } },
    vertexShader: /* glsl */`
      attribute vec4 aP; attribute vec4 aB; attribute vec4 aC; uniform vec2 uK; varying vec2 vQ; varying vec3 vI; varying vec3 vW; varying vec2 vR;
      void main(){
        float k = fract(uTime*uK.x*aB.w+aB.x);
        vec3 c = aP.xyz+vec3(aC.x,0.,aC.y)*(1.+k);
        c.y += k*aB.y; c.xz += uWind.xy*k*k*aC.z+vec2(sin(k*4.+aB.z),cos(k*3.+aB.z))*aP.w*.4*k;
        float s = aP.w*(.55+1.3*k);
        float a = aB.z+k*1.5; mat2 m = mat2(cos(a),sin(a),-sin(a),cos(a));
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*s;
        vQ = position.xy; vI = vec3(k, aB.z, smoothstep(0.,.15,k)*(1.-smoothstep(.45,1.,k))*aC.w*smoothstep(3.,10.,-mv.z));
        vW = c; vR = m*position.xy;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uDark; uniform vec3 uLit; uniform vec2 uK; varying vec2 vQ; varying vec3 vI; varying vec3 vW; varying vec2 vR;
      void main(){
        float r = length(vQ);
        float n = texture2D(uNoise, vR*.35+vI.y).r, n2 = texture2D(uNoise, vR*.8+vI.y*1.7).g;
        float d = 1.-r+(n-.5)*.7+(n2-.5)*.25;
        float a = smoothstep(.05,.6,d)*vI.z*uK.y*smoothstep(1.,.8,r);
        if (a < .003) discard;
        float under = clamp((1.-vI.x*2.2)*(.6-vQ.y*.5)+(n-.5)*.4, 0., 1.);
        vec3 c = mix(uDark*(.8+.5*n), uLit, smoothstep(.1,.8,under));
        gl_FragColor = vec4(hdDim(c)*a, a);
      }`,
  }), 5);
}

/** Embers or dust swirling through a cylinder around the arena. */
export function makeEmbers(n, { r0 = 6, r1 = 40, y0 = 0, rise = 14, size = 0.07, speed = 0.1, swirl = 0.05, hot = [3.2, 1.5, 0.35], cool = [1.6, 0.25, 0.03], excite = { value: 0 }, stretch = 1.6 } = {}) {
  const R = rng(n + 17), A = [], B = []; n = per(n);
  for (let i = 0; i < n; i++) { A.push(R() * 6.283, Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0)), y0 + R() * 2, R()); B.push(0.6 + R() * 0.9, 0.5 + R(), R() * 6.28, R()); }
  return fxMesh(quads(n, { aP: A, aB: B }), shader({
    ...ADD, uniforms: { uE: { value: new THREE.Vector4(rise, size, speed, swirl) }, uHot: v3(hot), uCool: v3(cool), uExcite: excite, uSt: { value: stretch } },
    vertexShader: /* glsl */`
      attribute vec4 aP; attribute vec4 aB; uniform vec4 uE; uniform float uExcite; uniform float uSt; uniform vec3 uHot; uniform vec3 uCool; varying vec2 vQ; varying vec3 vC;
      void main(){
        float k = fract(uTime*uE.z*aB.x+aP.w);
        float a = aP.x+uTime*uE.w*(.6+aB.w*.8)+sin(k*5.+aB.z)*.03;
        vec3 c = vec3(cos(a)*aP.y, aP.z+k*uE.x, sin(a)*aP.y);
        c.x += sin(k*9.+aB.z)*.8; c.z += cos(k*7.+aB.z*1.3)*.8;
        vec4 mv = viewMatrix*vec4(c,1.); float d = -mv.z;
        float r = uE.y*aB.y*(1.-k*.5), rr = max(r, d*.0017);
        mv.xy += position.xy*rr*vec2(1.,uSt);
        float al = smoothstep(0.,.08,k)*(1.-smoothstep(.55,1.,k))*(r/rr)*(.65+.35*sin(uTime*11.+aB.z*9.))*smoothstep(1.5,5.,d);
        vC = mix(uHot,uCool,smoothstep(.1,.8,k))*al*(1.+uExcite*.8)*(1.-uDim*.7); vQ = position.xy;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*min(r*r*1.8,1.5),1.); }',
  }), 8);
}

/** Molten blobs flung up on ballistic arcs in periodic bursts. list: [{x,y,z,h,spread,n,s,rate}] */
export function makeSpouts(list, excite) {
  const R = rng(404), A = [], B = [], C = [];
  list.forEach((p, j) => {
    const n = per(p.n ?? 24), ph = R();
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, sp = (p.spread ?? 2) * Math.sqrt(R());
      A.push(p.x, p.y, p.z, (p.s ?? 0.2) * 0.6 * (0.4 + R()));
      B.push(Math.cos(a) * sp, (p.h ?? 5) * (0.5 + R() * 0.6), Math.sin(a) * sp, R() * 0.25);
      C.push(ph + j * 0.13, p.rate ?? 0.22, p.always ? 1 : 0, R());
    }
  });
  return fxMesh(quads(A.length / 4, { aP: A, aB: B, aC: C }), shader({
    side: THREE.DoubleSide, uniforms: { uExcite: excite },
    vertexShader: /* glsl */`
      attribute vec4 aP; attribute vec4 aB; attribute vec4 aC; uniform float uExcite; varying vec2 vQ; varying float vK; varying vec3 vW;
      void main(){
        float cyc = fract(uTime*aC.y+aC.x);
        float k = aC.z > .5 ? fract(uTime*aC.y*2.+aC.w) : clamp((cyc-aB.w*.8)/.4, 0., 1.);
        float live = step(.001,k)*step(k,.999);
        float h = aB.y*(1.+uExcite*.5);
        vec3 c = aP.xyz+vec3(aB.x*k, 4.*h*k*(1.-k), aB.z*k);
        vec3 vel = vec3(aB.x, 4.*h*(1.-2.*k), aB.z);
        vec4 mv = viewMatrix*vec4(c,1.);
        vec2 dv = (viewMatrix*vec4(vel,0.)).xy; float sp = length(dv); dv /= max(sp,1e-3);
        float s = aP.w*live*(1.-k*.4);
        mv.xy += dv*position.y*s*(1.2+min(sp*.06,1.6))+vec2(-dv.y,dv.x)*position.x*s;
        vQ = position.xy; vK = k; vW = c;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: LAVA_GLSL + `varying vec2 vQ; varying float vK; varying vec3 vW;
      void main(){ float r = length(vQ); if (r > 1.) discard; gl_FragColor = vec4(hdDim(mgHeat(.95-vK*.6-r*.4)),1.); }`,
  }), 4);
}

/** Bubbles that swell and pop on a lava surface. list: [[x,y,z,s]] */
export function makeBubbles(list) {
  const R = rng(55), g0 = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', g0.attributes.position); g.setIndex(g0.index);
  const A = [], B = [];
  for (const [x, y, z, s] of list) { A.push(x, y, z, s); B.push(R(), 0.25 + R() * 0.3, R(), 0); }
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
  g.instanceCount = list.length;
  return fxMesh(g, shader({
    vertexShader: /* glsl */`
      attribute vec4 aP; attribute vec4 aB; varying vec3 vN; varying vec3 vW; varying float vK;
      void main(){
        float k = fract(uTime*aB.y+aB.x), g = smoothstep(0.,.7,k)*(1.-smoothstep(.72,.78,k));
        vec3 p = position*aP.w*g*vec3(1.,.8+.1*sin(uTime*20.),1.);
        vW = aP.xyz+p-vec3(0.,.05,0.); vN = position; vK = k;
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: LAVA_GLSL + `varying vec3 vN; varying vec3 vW; varying float vK;
      void main(){ vec3 V = normalize(cameraPosition-vW); float f = 1.-max(dot(normalize(vN),V),0.);
        float hl = smoothstep(.93,.96,dot(normalize(vN),normalize(vec3(.4,.8,.4))));
        gl_FragColor = vec4(hdDim(mgHeat(.45+f*.5+vK*.2)+hl*.8),1.); }`,
  }), 0);
}

/** Painted sky dome with drifting cloud banks. Colors are linear. */
export function makeDome({ low, mid, high, cloud, cloudLit, glowDir = [0, 0.1, -1], glowCol = [0, 0, 0], cover = 0.5, stars = 0 }) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), shader({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uLow: v3(low), uMid: v3(mid), uHigh: v3(high), uCl: v3(cloud), uClL: v3(cloudLit), uGD: { value: new THREE.Vector3(...glowDir).normalize() }, uGC: v3(glowCol), uCfg: { value: new THREE.Vector2(cover, stars) } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      uniform vec3 uLow; uniform vec3 uMid; uniform vec3 uHigh; uniform vec3 uCl; uniform vec3 uClL; uniform vec3 uGD; uniform vec3 uGC; uniform vec2 uCfg; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD); float h = max(d.y,0.);
        vec3 c = mix(uLow,uMid,smoothstep(0.,.28,h)); c = mix(c,uHigh,smoothstep(.2,.8,h));
        float g = max(dot(d,uGD),0.);
        c += uGC*(pow(g,4.)*.6+pow(g,24.)*.8);
        if (uCfg.y > 0.) {
          vec2 sp = d.xz/(d.y+.4)*90.; vec2 id = floor(sp); float hs = hdHash(id);
          float st = step(.93,hs)*(1.-smoothstep(.05,.2,length(fract(sp)-.5)));
          c += st*uCfg.y*smoothstep(.15,.5,h)*(.6+.4*sin(uTime*2.+hs*90.));
        }
        vec2 uv = d.xz/(h+.12);
        float n = texture2D(uNoise, uv*vec2(.22,.4)+vec2(uTime*.004,0.)).r*.65+texture2D(uNoise, uv*vec2(.6,1.1)+vec2(uTime*.007,.3)).g*.35;
        float cl = smoothstep(1.-uCfg.x-.05, 1.-uCfg.x+.12, n)*smoothstep(.0,.08,h);
        float n2 = texture2D(uNoise, (uv+vec2(0.,.08))*vec2(.22,.4)+vec2(uTime*.004,0.)).r;
        float rimc = clamp((n-n2)*4.+.3-h*1.5,0.,1.);
        vec3 cc = mix(uCl, uClL+uGC*pow(g,3.)*.8, smoothstep(.2,.7,rimc)*(1.-smoothstep(.1,.6,h)*.6));
        c = mix(c,cc,cl*.9);
        gl_FragColor = vec4(hdDim(c),1.);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10; m.name = 'mg-dome';
  return m;
}
