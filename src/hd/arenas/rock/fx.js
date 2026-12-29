import * as THREE from 'three';
import { rng } from '../../../core.js';
import { shader, QUALITY } from '../../shared.js';

// Fire, embers, light shafts and drifting motes. Each effect is one draw call.

function quads(list, per, fill, sizes) {
  const n = list.length * per, pos = new Float32Array(n * 12), idx = new Uint32Array(n * 6);
  const A = Object.fromEntries(Object.entries(sizes).map(([k, s]) => [k, new Float32Array(n * 4 * s)]));
  const corner = new Float32Array(n * 8);
  let q = 0;
  list.forEach((it, i) => {
    for (let j = 0; j < per; j++, q++) {
      const d = fill(it, i, j);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c, k) => {
        const v = q * 4 + k; pos.set(d.p, v * 3); corner.set(c, v * 2);
        for (const a in sizes) A[a].set(d[a], v * sizes[a]);
      });
      idx.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aQ', new THREE.BufferAttribute(corner, 2));
  for (const a in sizes) g.setAttribute(a, new THREE.BufferAttribute(A[a], sizes[a]));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
function fxMesh(g, m, order = 6) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; }
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

/** Stylized flames. list: [{x,y,z,s}] where s is roughly the bowl radius. */
export function makeFlames(list, F) {
  const R = rng(77);
  const g = quads(list, 2, (f, i, j) => ({ p: [f.x, f.y, f.z], aD: [f.s, R() * 10, j, f.s * (f.tall ?? 1)] }), { aD: 4 });
  const m = shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uExcite: F.uExcite },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD; uniform float uExcite; varying vec2 vQ; varying vec2 vD; varying vec3 vW;
      void main(){
        vec3 toC = cameraPosition - position; vec3 rt = normalize(vec3(toC.z, 0., -toC.x) + vec3(1e-5,0.,0.));
        vec3 fw = normalize(vec3(toC.x, 0., toC.z) + vec3(0.,0.,1e-5));
        float L = aD.z, s = aD.x*(1.-L*.25);
        float w = s*1.05, h = aD.w*(2.3-L*.8)*(1.+uExcite*.5);
        vQ = vec2(aQ.x, aQ.y*.5+.5); vD = aD.yz;
        vec3 c = position + rt*aQ.x*w + fw*(.15+.2*L)*s + vec3(0., vQ.y*h - .06*s, 0.);
        c.xz += uWind.xy*vQ.y*vQ.y*.3*s*uWind.z;
        vW = c; gl_Position = projectionMatrix*viewMatrix*vec4(c,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec2 vD; varying vec3 vW;
      float tongue(vec2 p, float o, float w, float h, float sd){
        float y = clamp(p.y/h, 0., 1.);
        float sway = (sin(uTime*6.+sd*7.-y*6.)*.16 + sin(uTime*3.7+sd*2.-y*3.)*.1)*y;
        float x = p.x - o*(1.-y*.5) - sway;
        float prof = w*pow(max(1.-y,0.),.7)*(.75+.35*smoothstep(0.,.3,y));
        return (prof - abs(x))*3. - step(1.,y);
      }
      void main(){
        float t = uTime, sd = vD.x, y = vQ.y;
        float n1 = texture2D(uNoise, vec2(vQ.x*.2+sd, y*.3 - t*.55)).r;
        float n2 = texture2D(uNoise, vec2(vQ.x*.45+sd*1.7, y*.55 - t*.95)).g;
        vec2 p = vec2(vQ.x + (n1-.5)*.6*y, y);
        float f = tongue(p, 0., .5, .95, sd);
        f = max(f, tongue(p, .36, .3, .6+.12*sin(t*6.1+sd*3.), sd+1.));
        f = max(f, tongue(p, -.36, .3, .55+.12*sin(t*5.7+sd*5.), sd+2.));
        f -= (n2-.4)*1.8*smoothstep(.2,.8,y);
        f -= smoothstep(.85,1.,abs(vQ.x));
        float a = smoothstep(.0,.08,f)*smoothstep(0.,.06,y);
        if (a < .01) discard;
        float heat = f*.9 - y*1.1 + vD.y*.25;
        vec3 c = vec3(1.15,.13,.01);
        c = mix(c, vec3(1.7,.5,.02), smoothstep(.2,.3,heat));
        c = mix(c, vec3(2.3,1.35,.25), smoothstep(.6,.72,heat));
        float dist = length(vW-cameraPosition);
        float fog = 1.-exp(-dist*uFogDensity*.5);
        a *= smoothstep(2.5,5.,dist);
        c = hdDim(c)*(1.-fog*.6);
        gl_FragColor = vec4(c*a, a);
      }`,
  });
  return fxMesh(g, m, 6);
}

/** Soft additive halos. list: [{x,y,z,r,c:[r,g,b]}] */
export function makeHalos(list, F) {
  const g = quads(list, 1, (h, i) => ({ p: [h.x, h.y, h.z], aD: [h.r, i * 1.7, h.push ?? 0.5], aC: h.c }), { aD: 3, aC: 3 });
  const m = shader({
    ...ADD, uniforms: { uExcite: F.uExcite },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec3 aD; attribute vec3 aC; uniform float uExcite; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec4 mv = viewMatrix*vec4(position,1.);
        float d = length(mv.xyz);
        mv.xyz -= mv.xyz/max(d,1e-3)*min(aD.z, d*.5);
        mv.xy += aQ*aD.x;
        vQ = aQ; vC = aC*(.9+.1*sin(uTime*7.+aD.y))*(1.+uExcite*.6)*(1.-uDim*.7)*smoothstep(1.,4.,d);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*r*r*r, 1.); }`,
  });
  return fxMesh(g, m, 7);
}

/** Rising embers above each flame, plus optional ambient motes in a box. */
export function makeSparks(list, { per = 10, rise = 4, col = [3, 1.1, 0.25], size = 0.05, speed = 0.45, spread = 0.5, drift = 0 } = {}) {
  const R = rng(list.length * 31 + per);
  per = Math.max(1, Math.round(per * QUALITY.k));
  const g = quads(list, per, (f) => { const s = f.s ?? 1; return { p: [f.x + (R() - 0.5) * spread * s, f.y, f.z + (R() - 0.5) * spread * s], aD: [R(), 0.6 + R() * 0.8, s, R() * 6.28] }; }, { aD: 4 });
  const m = shader({
    ...ADD, uniforms: { uP: { value: new THREE.Vector4(rise, size, speed, drift) }, uC: { value: new THREE.Vector3(...col) } },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD; uniform vec4 uP; varying vec2 vQ; varying float vA;
      void main(){
        float k = fract(uTime*uP.z*aD.y + aD.x);
        vec3 c = position; float s = aD.z;
        c.y += k*uP.x*s;
        c.x += sin(k*6.+aD.w)*.35*s*k + uWind.x*k*k*uP.w;
        c.z += cos(k*5.+aD.w*1.3)*.35*s*k + uWind.y*k*k*uP.w;
        vec4 mv = viewMatrix*vec4(c,1.);
        float d = -mv.z;
        float r = uP.y*s*aD.y*(1.-k*.6);
        float rr = max(r, d*.0016);
        mv.xy += aQ*rr*vec2(1., 1.3);
        vQ = aQ; vA = smoothstep(0.,.1,k)*(1.-smoothstep(.5,1.,k))*(r/rr)*(.6+.4*sin(uTime*13.+aD.w*9.))*smoothstep(.5,2.5,d);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `uniform vec3 uC; varying vec2 vQ; varying float vA; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(uC*vA*r*r, 1.); }`,
  });
  return fxMesh(g, m, 8);
}

/** Light shafts: axial billboards from `a` (source) to `b`. list: [{a,b,w0,w1,i}] */
export function makeShafts(list, col = [1, 0.8, 0.55], gain = 1) {
  const R = rng(5);
  const g = quads(list, 1, (s) => ({ p: s.a, aB: [...s.b, s.i ?? 1], aD: [s.w0, s.w1, R() * 10, 0] }), { aB: 4, aD: 4 });
  const m = shader({
    ...ADD, uniforms: { uC: { value: new THREE.Vector3(...col).multiplyScalar(gain) } },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aB; attribute vec4 aD; varying vec2 vQ; varying vec3 vW; varying vec2 vI;
      void main(){
        float t = aQ.y*.5+.5;
        vec3 ax = normalize(aB.xyz-position), c = mix(position, aB.xyz, t);
        vec3 toC = normalize(cameraPosition-c);
        vec3 sd = cross(ax,toC); sd /= max(length(sd),1e-4);
        vW = c + sd*aQ.x*mix(aD.x,aD.y,t);
        vQ = vec2(aQ.x,t); vI = vec2(aB.w*(1.-smoothstep(.8,.98,abs(dot(ax,toC)))), aD.z);
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uC; varying vec2 vQ; varying vec3 vW; varying vec2 vI;
      void main(){
        float e = max(1.-abs(vQ.x),0.); e = smoothstep(0.,.8,e);
        float st = texture2D(uNoise, vec2(vQ.x*.3+vI.y+uTime*.003, vI.y*.3)).r;
        float st2 = texture2D(uNoise, vec2(vQ.x*1.1+vI.y, uTime*.008)).g;
        float dust = texture2D(uNoise, vec2(vQ.x*.2+vI.y, vQ.y*.8-uTime*.02)).g;
        float along = smoothstep(0.,.3,vQ.y)*(1.-smoothstep(.9,1.,vQ.y))*mix(1.,.7,vQ.y);
        float near = smoothstep(2.,9.,length(vW-cameraPosition))*smoothstep(-.3,1.2,vW.y);
        float a = e*along*(.25+1.3*smoothstep(.3,.8,st)+.4*st2*st2)*(.8+.4*dust)*vI.x*near*(1.-uDim);
        gl_FragColor = vec4(uC*a, 1.);
      }`,
  });
  return fxMesh(g, m, 9);
}

/** Soft drifting mist banks. list: [{x,y,z,w,h,a}] */
export function makeMist(list, col = [0.5, 0.45, 0.6]) {
  const R = rng(21);
  const g = quads(list, 1, (m) => ({ p: [m.x, m.y, m.z], aD: [m.w, m.h, m.a ?? 0.3, R() * 10] }), { aD: 4 });
  const m = shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Vector3(...col) } },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD; varying vec2 vQ; varying vec2 vI; varying vec3 vW;
      void main(){
        vec3 toC = cameraPosition - position; vec3 rt = normalize(vec3(toC.z, 0., -toC.x) + vec3(1e-5,0.,0.));
        vW = position + rt*aQ.x*aD.x + vec3(0., aQ.y*aD.y, 0.); vQ = aQ; vI = aD.zw;
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uC; varying vec2 vQ; varying vec2 vI; varying vec3 vW;
      void main(){
        float r = max(1.-length(vQ),0.);
        float n = texture2D(uNoise, vQ*vec2(.5,.25)+vec2(vI.y+uTime*.01, vI.y)).r;
        float a = r*r*smoothstep(.2,.8,n+.2)*vI.x*smoothstep(4.,16.,length(vW-cameraPosition));
        gl_FragColor = vec4(hdDim(uC), a);
      }`,
  });
  return fxMesh(g, m, 5);
}

/** Drifting leaves tumbling through a box around the origin. */
export function makeLeaves(n, { box = 60, top = 24, cols = [[0.8, 0.25, 0.05], [0.9, 0.5, 0.06], [0.7, 0.12, 0.05]] } = {}) {
  const R = rng(404), list = Array.from({ length: Math.round(n * QUALITY.k) }, () => 0);
  const g = quads(list, 1, () => ({ p: [(R() - 0.5) * box, R() * top, (R() - 0.5) * box], aD: [R(), 0.6 + R() * 0.8, 0.08 + R() * 0.06, R() * 6.28], aC: cols[Math.floor(R() * cols.length)] }), { aD: 4, aC: 3 });
  const m = shader({
    side: THREE.DoubleSide, uniforms: { uBox: { value: new THREE.Vector2(box, top) } },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD; attribute vec3 aC; uniform vec2 uBox; varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      void main(){
        float t = uTime*aD.y;
        vec3 c = position;
        c.xz = mod(c.xz + uWind.xy*t*2.5 + uBox.x*.5, uBox.x) - uBox.x*.5;
        c.y = mod(c.y - t*1.1, uBox.y);
        c.x += sin(t*1.3+aD.w)*.8; c.z += cos(t*1.1+aD.w)*.8; c.y += sin(t*2.+aD.w)*.3;
        float a = t*3.+aD.w, b = t*2.1+aD.x*9.;
        vec3 o = vec3(aQ.x*aD.z, aQ.y*aD.z*1.5, 0.);
        o.yz = mat2(cos(a),sin(a),-sin(a),cos(a))*o.yz; o.xz = mat2(cos(b),sin(b),-sin(b),cos(b))*o.xz;
        float edge = smoothstep(0.,2.,c.y)*smoothstep(uBox.x*.5,uBox.x*.4,max(abs(c.x),abs(c.z)))*smoothstep(4.,8.,length(c-cameraPosition))*smoothstep(8.,14.,length(c.xz));
        vW = c + o*edge; vQ = aQ;
        vC = aC*(uAmbSky*1.3 + uSunCol*(.5+.5*sin(a)));
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying vec3 vW; void main(){ if (abs(vQ.x) > (1.-vQ.y*vQ.y)) discard; gl_FragColor = vec4(hdDim(hdFog(vC,vW)),1.); }`,
  });
  return fxMesh(g, m, 0);
}
