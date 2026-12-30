import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { FIELD_GLSL } from './kit.js';

// Merged, GPU-animated effects. Each kind is one draw call.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true };
const PREMUL = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

function quads(list, sizes, fill) {
  const n = list.length, pos = new Float32Array(n * 12), q = new Float32Array(n * 8), idx = new Uint32Array(n * 6);
  const A = Object.fromEntries(Object.entries(sizes).map(([k, s]) => [k, new Float32Array(n * 4 * s)]));
  list.forEach((it, i) => {
    const d = fill(it, i);
    for (let k = 0; k < 4; k++) {
      const v = i * 4 + k; pos.set(d.p, v * 3); q[v * 2] = k === 1 || k === 2 ? 1 : -1; q[v * 2 + 1] = k > 1 ? 1 : -1;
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
function mesh(g, m, order, name, reflect = false) {
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = 'spire-' + name;
  if (!reflect) o.userData.noReflect = true;
  return o;
}

/** Soft glows. mode: 0 steady, 1 flicker, 2 slow blink, 3 breathe. */
export function halos(list, U0) {
  const R = rng(3);
  const g = quads(list, { aD: 4, aC: 3 }, (h) => ({ p: [h.x, h.y, h.z], aD: [h.r, h.ph ?? R() * 20, h.push ?? h.r * 0.3, h.mode ?? 0], aC: h.c }));
  return mesh(g, shader({
    ...ADD, uniforms: { uExcite: U0.uExcite },
    vertexShader: `attribute vec2 aQ; attribute vec4 aD; attribute vec3 aC; uniform float uExcite; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec4 mv = viewMatrix*vec4(position,1.); float d = length(mv.xyz);
        mv.xyz -= mv.xyz/max(d,1e-3)*min(aD.z, d*.5);
        mv.xy += aQ*max(aD.x, d*.006);
        float k = 1.;
        if (aD.w > 2.5) k = .75+.25*sin(uTime*1.4+aD.y);
        else if (aD.w > 1.5) k = smoothstep(.55,.7,fract(uTime*.6+aD.y))*(1.-smoothstep(.85,1.,fract(uTime*.6+aD.y)))*1.5+.1;
        else if (aD.w > .5) k = .85+.15*sin(uTime*9.+aD.y)*sin(uTime*5.3+aD.y*2.);
        vQ = aQ; vC = aC*k*(1.+uExcite*.6)*(1.-uDim*.7)*smoothstep(1.,4.,d);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*(r*r*r + r*r*.15), 1.); }`,
  }), 7, 'halos', true);
}

/** Candle and spirit flames. s is the flame height. wild > 0 makes a many-tongued fire. */
export function flames(list, U0) {
  const R = rng(8);
  const g = quads(list, { aD: 4, aC: 3 }, (f) => ({ p: [f.x, f.y, f.z], aD: [f.s, R() * 20, f.wild ?? 0, f.k ?? 1], aC: f.c }));
  return mesh(g, shader({
    ...PREMUL, uniforms: { uExcite: U0.uExcite },
    vertexShader: `attribute vec2 aQ; attribute vec4 aD; attribute vec3 aC; uniform float uExcite; varying vec2 vQ; varying vec4 vD; varying vec3 vC;
      void main(){
        vec3 toC = cameraPosition-position; float d = length(toC);
        vec3 rt = normalize(vec3(toC.z,0.,-toC.x)+vec3(1e-5,0.,0.));
        float h = aD.x*(1.+uExcite*.5)*(1.+.08*sin(uTime*11.+aD.y));
        float w = max(h*mix(.32,.5,aD.z), d*.004);
        vQ = vec2(aQ.x, aQ.y*.5+.5);
        vec3 c = position + rt*aQ.x*w + vec3(0., vQ.y*h*1.15, 0.);
        c += normalize(toC)*h*.15;
        vD = vec4(aD.y, aD.z, aD.w*smoothstep(1.,3.,d), 0.); vC = aC;
        gl_Position = projectionMatrix*viewMatrix*vec4(c,1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vD; varying vec3 vC;
      float tongue(vec2 p, float o, float w, float h, float sd, float sw){
        float y = clamp(p.y/h,0.,1.);
        float x = p.x - o*(1.-y*.6) - (sin(uTime*7.+sd-y*4.)*.18+sin(uTime*4.3+sd*2.-y*2.)*.12)*y*sw;
        float prof = w*pow(max(1.-y,0.),.8)*sqrt(smoothstep(-.05,.28,y));
        return (prof-abs(x))*3. - step(1.,y);
      }
      void main(){
        float sd = vD.x, wild = vD.y, y = vQ.y;
        float n = texture2D(uNoise, vec2(vQ.x*.25+sd, y*.4-uTime*.8)).r;
        vec2 p = vec2(vQ.x+(n-.5)*.7*y*wild, y);
        float f = tongue(p, 0., mix(.62,.5,wild), .92, sd, mix(.6,1.4,wild));
        if (wild > 0.) {
          f = max(f, tongue(p, .42, .32, .6+.15*sin(uTime*6.+sd), sd+1., 1.4));
          f = max(f, tongue(p, -.42, .32, .55+.15*sin(uTime*5.3+sd*3.), sd+2., 1.4));
          f -= (texture2D(uNoise, vec2(vQ.x*.5+sd, y*.6-uTime*1.1)).g-.4)*1.6*smoothstep(.25,.85,y);
        }
        float a = smoothstep(0.,.25,f)*(1.-smoothstep(.85,1.,abs(vQ.x)));
        if (a < .01) discard;
        float heat = f*.8 - y*.9;
        vec3 c = mix(vC*vC*1.5, vC*2.2, smoothstep(.15,.3,heat));
        c = mix(c, mix(vC, vec3(1.), mix(.6,.4,wild))*2.8, smoothstep(.75,.9,heat));
        c = hdDim(c)*vD.z;
        gl_FragColor = vec4(c*a, a*.8);
      }`,
  }), 6, 'flames', true);
}

/** Volumetric-looking shafts from a to b. */
export function shafts(list, U0) {
  const R = rng(5);
  const g = quads(list, { aB: 3, aD: 3, aC: 3 }, (s) => ({ p: s.a, aB: s.b, aD: [s.w0, s.w1, R() * 10], aC: s.c }));
  return mesh(g, shader({
    ...ADD, uniforms: { uExcite: U0.uExcite },
    vertexShader: `attribute vec2 aQ; attribute vec3 aB; attribute vec3 aD; attribute vec3 aC; uniform float uExcite; varying vec2 vQ; varying vec3 vW; varying vec3 vC; varying float vS;
      void main(){
        float t = aQ.y*.5+.5; vec3 ax = normalize(aB-position), c = mix(position,aB,t), toC = normalize(cameraPosition-c);
        vec3 sd = cross(ax,toC); sd /= max(length(sd),1e-4);
        vW = c + sd*aQ.x*mix(aD.x,aD.y,t); vQ = vec2(aQ.x,t); vS = aD.z;
        vC = aC*(1.-smoothstep(.85,.99,abs(dot(ax,toC))))*(1.+uExcite*.4);
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vW; varying vec3 vC; varying float vS;
      void main(){
        float e = smoothstep(0.,.7,1.-abs(vQ.x));
        float st = texture2D(uNoise, vec2(vQ.x*.35+vS+uTime*.004, vS*.3)).r;
        float st2 = texture2D(uNoise, vec2(vQ.x*1.2+vS, uTime*.01)).g;
        float dust = texture2D(uNoise, vec2(vQ.x*.25+vS, vQ.y*.9-uTime*.025)).g;
        float along = smoothstep(0.,.12,vQ.y)*(1.-smoothstep(.75,1.,vQ.y))*mix(1.,.55,vQ.y);
        float near = smoothstep(2.,10.,length(vW-cameraPosition))*smoothstep(-.2,1.5,vW.y);
        gl_FragColor = vec4(vC*e*along*(.35+1.1*smoothstep(.3,.8,st)+.4*st2*st2)*(.75+.5*dust)*near*(1.-uDim), 1.);
      }`,
  }), 8, 'shafts');
}

/** Drifting motes. rise: travel height, drift: sideways wander, sp: cycles per second. */
export function motes(list, U0) {
  const R = rng(17);
  const g = quads(list, { aD: 4, aE: 3, aC: 3 }, (m) => ({ p: [m.x, m.y, m.z], aD: [m.s, R(), (m.sp ?? 0.1) * (0.6 + R() * 0.8), R() * 30], aE: [m.rise ?? 4, m.drift ?? 0.6, m.stretch ?? 1], aC: m.c }));
  return mesh(g, shader({
    ...ADD, uniforms: { uExcite: U0.uExcite },
    vertexShader: `attribute vec2 aQ; attribute vec4 aD; attribute vec3 aE; attribute vec3 aC; uniform float uExcite; varying vec2 vQ; varying vec3 vC;
      void main(){
        float t = fract(uTime*aD.z+aD.y);
        vec3 p = position + vec3(sin(t*6.+aD.w)*aE.y, t*aE.x, cos(t*5.+aD.w*1.3)*aE.y);
        vec4 mv = viewMatrix*vec4(p,1.); float d = length(mv.xyz);
        float s = max(aD.x, d*.0035);
        mv.xy += aQ*vec2(s, s*aE.z);
        float tw = .65+.35*sin(uTime*3.+aD.w*5.);
        vQ = aQ; vC = aC*sin(t*3.1416)*tw*smoothstep(1.5,5.,d)*(1.-uDim*.6)*(1.+uExcite);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*(r*r*.6+smoothstep(.55,.8,r)), 1.); }`,
  }), 8, 'motes');
}

/**
 * Low mist: cards that circle the arena. list [{a, r, y, w, h, k, sp}] in world polar coords.
 * Lit by the arena's light field.
 */
export function mist(list, U0, col) {
  const R = rng(23);
  const g = quads(list, { aD: 4, aE: 3 }, (m) => ({ p: [m.a, m.y, m.r], aD: [m.w, m.h, m.k, R() * 10], aE: [m.sp ?? 0.02, m.y, 0] }));
  return mesh(g, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { ...U0, uC: { value: new THREE.Color().setRGB(...col) } },
    vertexShader: `${FIELD_GLSL} uniform vec3 uC; attribute vec2 aQ; attribute vec4 aD; attribute vec3 aE; varying vec2 vQ; varying vec4 vC; varying float vS; varying vec3 vW;
      void main(){
        float an = position.x + uTime*aE.x;
        vec3 c = vec3(cos(an)*position.z, position.y + .15*sin(uTime*.4+aD.w), sin(an)*position.z);
        vec3 toC = cameraPosition-c; float d = length(toC);
        vec3 rt = normalize(vec3(toC.z,0.,-toC.x)+vec3(1e-5,0.,0.));
        vW = c + rt*aQ.x*aD.x + vec3(0., aQ.y*aD.y, 0.);
        vec3 L = spLocal(vW+vec3(0.,.5,0.)) + spBeam(vW, vec3(0.,1.,0.))*.6;
        vC = vec4(uC + L*.35, aD.z*smoothstep(5.,14.,d)*(1.+uExcite*.3));
        vQ = aQ; vS = aD.w;
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vS; varying vec3 vW;
      void main(){
        vec2 q = vQ*vec2(1.,1.);
        float m = max(1.-length(q),0.); m = m*m*(3.-2.*m);
        float n = texture2D(uNoise, vec2(vQ.x*.45+vS+uTime*.018, vQ.y*.22+vS)).r*.65 + texture2D(uNoise, vec2(vQ.x*1.-uTime*.03+vS, vQ.y*.45+vS*2.)).g*.35;
        float a = m*smoothstep(.25,.75,n+.1)*vC.a*smoothstep(0.,.7,vW.y);
        gl_FragColor = vec4(hdDim(vC.rgb), clamp(a,0.,.85));
      }`,
  }), 5, 'mist');
}

/** Horizontal sheets of creeping fog. mask is GLSL returning 0..1 from r and p. */
export function fogSheets(R0, heights, U0, col, k, mask) {
  const geos = heights.map((h, i) => {
    const g = new THREE.CircleGeometry(R0, 48).rotateX(-Math.PI / 2).translate(0, h, 0);
    g.setAttribute('aL', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count).fill(i), 1));
    return g;
  });
  const g = new THREE.BufferGeometry(), P = [], L = [], I = []; let o = 0;
  for (const s of geos) { P.push(...s.attributes.position.array); L.push(...s.attributes.aL.array); for (const i of s.index.array) I.push(i + o); o += s.attributes.position.count; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(L, 1)); g.setIndex(I);
  return mesh(g, shader({
    transparent: true, depthWrite: false, uniforms: { ...U0, uC: { value: new THREE.Color().setRGB(...col) }, uK: { value: k } },
    vertexShader: 'attribute float aL; varying vec3 vW; varying float vL; void main(){ vW = position; vL = aL; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `${FIELD_GLSL} uniform vec3 uC; uniform float uK; varying vec3 vW; varying float vL;
      void main(){
        vec2 p = vW.xz; float r = length(p);
        vec2 dir = vec2(.9,.45)*(1.+vL*.4);
        float n1 = texture2D(uNoise, (p-dir*uTime*.9)/26.+vL*.37).r;
        float n2 = texture2D(uNoise, (p-dir.yx*uTime*1.3)/11.+vL*.71).g;
        float n = smoothstep(.38+vL*.06,.8,n1*.7+n2*.4);
        vec3 toC = cameraPosition-vW; float d = length(toC);
        float graze = mix(1., .55, smoothstep(.05,.5,toC.y/d));
        float a = n*uK*(${mask})*graze*smoothstep(3.,10.,d)*(1.-vL*.25);
        vec3 c = uC + (spLocal(vW)+spBeam(vW,vec3(0.,1.,0.)))*.4;
        gl_FragColor = vec4(hdDim(c), clamp(a,0.,.8));
      }`,
  }), 4, 'fog');
}
