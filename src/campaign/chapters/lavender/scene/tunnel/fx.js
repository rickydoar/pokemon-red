import * as THREE from 'three';
import { shader } from '../../../../../hd/shared.js';
import { detailTextures } from '../../../../../hd/terrain/bake.js';
import { rgb } from '../../../../../hd/town/kit.js';
import { Mesh3 } from '../../../../../hd/cave/geo.js';
import * as cave from '../../../../../hd/cave/fx.js';
import { COMMON, CUT, LIGHT } from './mats.js';

// Halos, glints, falling drips, pool water and the daylight beyond each mouth.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const FOGK = 'float rtFog(vec3 w){ return exp(-max(length(w-cameraPosition)-8.,0.)*uFogDensity*1.2); }';

function quads(list, fill, per = 1) {
  const n = list.length * per, P = new Float32Array(n * 12), C = new Float32Array(n * 12), D = new Float32Array(n * 16), E = new Float32Array(n * 16), I = new Uint32Array(n * 6);
  const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < n; i++) {
    const { p, c, d, e = [0, 0, 0, 0] } = fill(list[Math.floor(i / per)], i % per, i);
    for (let k = 0; k < 4; k++) { const o = i * 4 + k; P.set(p, o * 3); C.set(c, o * 3); D.set([K[k][0], K[k][1], d[0], d[1]], o * 4); E.set(e, o * 4); }
    I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(D, 4)); g.setAttribute('aE', new THREE.BufferAttribute(E, 4)); g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
const fxMesh = (g, m, order = 10) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };

function halos(U, list) {
  const g = quads(list, (h, _, i) => ({ p: [h.x, h.y, h.z], c: rgb(h.col).map((v) => v * h.k), d: [h.r, i * 1.618], e: [h.flicker || 0, h.cut ? h.cut[0] : 0, h.cut ? h.cut[1] : 0, h.cut ? h.cut[2] : 0] }));
  return fxMesh(g, shader({
    uniforms: U, vertexColors: true, ...ADD,
    vertexShader: COMMON + CUT + FOGK + /* glsl */`
      uniform vec4 uRtK; attribute vec4 aD; attribute vec4 aE; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec3 p = position; float vis = 1.;
        if (aE.w > .5) { float c = rtPropCut(vec4(aE.yzw,0.), p); if (aE.w < 1.5) p.y = rtLower(p.y, c); else if (aE.w < 2.5) p.y = .4+(p.y-.4)*mix(1.,.25,c); else vis = 1.-c; }
        vec4 mv = viewMatrix*vec4(p,1.); float d = -mv.z;
        mv.z += min(aD.z*.4, max(d-1.,0.)*.5);
        mv.xy += aD.xy*aD.z;
        float f = mix(.9+.1*sin(uTime*1.3+aD.w), .88+.12*sin(uTime*9.+aD.w*7.)*sin(uTime*5.3+aD.w), aE.x);
        vC = color*f*rtFog(p)*smoothstep(1.,4.,d)*vis*uRtK.z;
        vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float a = max(1.-length(vQ),0.); a = a*a*(.6+.4*a); gl_FragColor = vec4(hdDim(vC*a),1.); }`,
  }), 12);
}

/** Twinkling points of mineral and lichen that trace the way in the dark. */
function glints(U, list, R) {
  const g = quads(list, (h) => ({ p: [h.x, h.y, h.z], c: rgb(h.col).map((v) => v * h.k), d: [h.s, R()] }));
  return fxMesh(g, shader({
    uniforms: U, vertexColors: true, ...ADD,
    vertexShader: COMMON + /* glsl */`
      uniform vec4 uRtK; attribute vec4 aD; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec4 mv = viewMatrix*vec4(position,1.); float d = max(-mv.z,.1);
        float s = max(aD.z, d*.008);
        float tw = .5+.5*sin(uTime*(.8+aD.w)+aD.w*40.);
        float wave = .65+.35*sin(uTime*1.2-(position.x+position.z)*.25);
        float far = length(position.xz-uRtFocus.xz);
        float k = max(uRtK.y-.55,0.)*(.5+.5*tw*tw)*wave*smoothstep(3.,7.,far)*(1.-smoothstep(28.,42.,far));
        vC = color*k; mv.xy += aD.xy*s*2.; vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`varying vec2 vQ; varying vec3 vC;
      void main(){ float r = length(vQ); vec2 q = abs(vQ);
        float a = max(1.-r*2.5,0.)*1.2 + max(1.-q.x*10.-q.y,0.)*.6 + max(1.-q.y*10.-q.x,0.)*.6 + max(1.-r,0.)*max(1.-r,0.)*.35;
        gl_FragColor = vec4(hdDim(vC*a*step(r,1.)),1.); }`,
  }), 13);
}

/** Drops that fall from the unseen roof and ring out where they land. */
function drips(U, list, R) {
  const seeds = list.map((d) => [d.period ?? 1.6 + R() * 2.4, R()]);
  const g = quads(list, (d, part, i) => {
    const [per, ph] = seeds[Math.floor(i / 2)];
    return { p: [d.x, d.y, d.z], c: rgb(d.col ?? 0xa8d8f0).map((v) => v * (d.k ?? 1)), d: [d.top - d.y, d.r ?? 0.7], e: [per, ph, part, 0] };
  }, 2);
  return fxMesh(g, shader({
    uniforms: U, vertexColors: true, ...ADD, side: THREE.DoubleSide,
    vertexShader: COMMON + LIGHT + FOGK + /* glsl */`
      attribute vec4 aD; attribute vec4 aE; varying vec2 vQ; varying vec3 vC; varying vec2 vS;
      void main(){
        float H = aD.z, per = aE.x, fall = sqrt(2.*H/9.8);
        float t = fract(uTime/per + aE.y)*per;
        vec3 L = rtLight(position+vec3(0.,.5,0.), vec3(0.,1.,0.), 1.);
        vec3 c = color*(.14+min(L,vec3(1.))*.3)*rtFog(position);
        vQ = aD.xy;
        if (aE.z < .5) {
          float u = clamp(t/fall,0.,1.);
          vec3 p = position + vec3(0., H*(1.-u*u), 0.);
          vec4 mv = viewMatrix*vec4(p,1.);
          float len = .06+.5*u;
          mv.xy += vec2(aD.x*max(.022,-mv.z*.0016), aD.y*len);
          vC = c*1.6*step(t,fall)*smoothstep(0.,.25,u); vS = vec2(0.);
          gl_Position = projectionMatrix*mv;
        } else {
          float age = clamp((t-fall)/min(1.4, per-fall+.001),0.,1.);
          vec3 p = position + vec3(aD.x*aD.w, .03, aD.y*aD.w);
          vC = c*(1.-age)*step(fall,t); vS = vec2(1., age);
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
        }
      }`,
    fragmentShader: /* glsl */`varying vec2 vQ; varying vec3 vC; varying vec2 vS;
      void main(){
        float r = length(vQ), a;
        if (vS.x < .5) a = max(1.-r,0.)*(.6-.4*vQ.y);
        else { float R = .1+.85*(1.-(1.-vS.y)*(1.-vS.y));
          a = (1.-smoothstep(0.,.09,abs(r-R)))*.7 + (1.-smoothstep(0.,.08,abs(r-R*.6)))*.3 + (1.-smoothstep(0.,.2,r))*(1.-smoothstep(0.,.15,vS.y))*1.5; }
        gl_FragColor = vec4(hdDim(vC*a),1.);
      }`,
  }), 11);
}

/** Still cave water over a rectangle. depth(x,z) > 0 under the surface. */
export function water(U, { x0, z0, w, d, s = 0.5 }, y, depth, tint) {
  const M = new Mesh3(2048), nx = Math.ceil(w / s), nz = Math.ceil(d / s), map = new Int32Array((nx + 1) * (nz + 1)).fill(-1), D = new Float32Array(map.length), c = rgb(tint);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) D[j * (nx + 1) + i] = depth(x0 + i * s, z0 + j * s);
  const vid = (i, j) => { const k = j * (nx + 1) + i; if (map[k] < 0) map[k] = M.v(x0 + i * s, y, z0 + j * s, 0, 1, 0, c, 1, D[k]); return map[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i; if (Math.max(D[k], D[k + 1], D[k + nx + 1], D[k + nx + 2]) <= 0) continue;
    const a = vid(i, j), b = vid(i + 1, j), e = vid(i + 1, j + 1), f = vid(i, j + 1); M.tri(a, e, b); M.tri(a, f, e);
  }
  const m = new THREE.Mesh(M.geometry(), shader({
    uniforms: { ...U, uPaint: { value: detailTextures().paint } }, vertexColors: true, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 aD; varying vec3 vW; varying float vDep; varying vec3 vT; void main(){ vW=position; vDep=aD.x; vT=color; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: COMMON + LIGHT + /* glsl */`
      uniform sampler2D uPaint; varying vec3 vW; varying float vDep; varying vec3 vT;
      void main(){
        vec2 p = vW.xz; float dep = max(vDep,0.);
        vec3 V = normalize(cameraPosition-vW);
        vec4 a = texture2D(uNoise, p*.07+uTime*vec2(.008,.006)), b = texture2D(uNoise, p*.16-uTime*vec2(.007,.01)+.5);
        vec2 g = (a.rg-.5)+(b.gr-.5)*.6;
        vec3 N = normalize(vec3(g.x*.08,1.,g.y*.08));
        float fres = .1+.9*pow(1.-max(dot(N,V),0.),4.);
        vec3 L = rtLight(vW, vec3(0.,1.,0.), 1.);
        float dk = smoothstep(0.,1.4,dep);
        vec3 body = mix(vT*.55, vT*vec3(.1,.2,.3), dk)*(.25+min(L,vec3(1.4))*.7);
        vec2 cp = p-V.xz*min(dep,1.5)*.5;
        float c1 = texture2D(uPaint, cp/4.+uTime*vec2(.012,.01)).b, c2 = texture2D(uPaint, mat2(.8,.6,-.6,.8)*cp/5.3-uTime*vec2(.012,.014)).b;
        body += vT*smoothstep(.3,1.1,c1*c2*2.+(c1+c2)*.3)*(.35*(1.-dk*.7))*(.4+min(L.g,1.)*.6);
        vec3 refl = (L*.25+vT*.06);
        vec3 o = mix(body, refl+body*.4, fres*.7);
        float sp = texture2D(uNoise, p*vec2(.5,1.1)+uTime*.02).a*texture2D(uNoise, p*vec2(.6,1.)-uTime*.02).a;
        o += (min(L,vec3(1.2))+vT*.3)*smoothstep(.5,.62,sp)*.8;
        float sh = dep+(a.r-.5)*.08;
        float foam = 1.-smoothstep(.02,.06,sh);
        float lap = (1.-smoothstep(0.,.07,abs(fract(sh*3.-uTime*.15)-.5)))*(1.-smoothstep(.1,.4,sh))*smoothstep(.35,.6,b.g);
        o += mix(vT,vec3(1.),.6)*(foam*.22*(.4+.6*smoothstep(.3,.6,b.r))+lap*.2)*(.35+min(L,vec3(1.))*.6);
        gl_FragColor = vec4(hdDim(hdFog(o,vW)), clamp(mix(.55,.93,dk)+foam*.3,0.,1.)*smoothstep(0.,.04,vDep));
      }`,
  }));
  m.renderOrder = 2; return m;
}

/**
 * The bright world seen through a cave mouth. A curved sheet rises out of the floor and leans back,
 * so the view reads from above. Built in local space facing +Z.
 */
export function mouth(U, { w = 4, h = 6, sky, glow, hill, near, dusk = 0 }) {
  const M = new Mesh3(512), nu = 18, nv = 14;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = (i / nu) * 2 - 1, v = j / nv;
    // sweep from the floor up into a backward-leaning wall
    const a = v * 1.25, y = 0.02 + (1 - Math.cos(a)) * h * 1.1 + v * h * 0.25, zz = 2.5 - Math.sin(a) * 5.5 - (1 - u * u) * 1.2 * v;
    M.v(u * w * (1 + v * 0.15), y, zz, 0, 0, 1, [1, 1, 1], 1, u, v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; M.quad(q, q + 1, q + nu + 2, q + nu + 1); }
  const m = new THREE.Mesh(M.geometry(), shader({
    uniforms: { ...U, uSky: { value: new THREE.Color(sky) }, uGlow: { value: new THREE.Color(glow) }, uHill: { value: new THREE.Color(hill) }, uNear: { value: new THREE.Color(near) }, uDusk: { value: dusk } },
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: COMMON + CUT + /* glsl */`attribute vec4 aD; varying vec2 vQ; varying vec3 vW;
      void main(){ vQ=aD.xy; vec3 c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; float k=rtCut(c.xz);
        vW=(modelMatrix*vec4(position,1.)).xyz; vW.y = rtLower(vW.y, k); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSky; uniform vec3 uGlow; uniform vec3 uHill; uniform vec3 uNear; uniform float uDusk; varying vec2 vQ; varying vec3 vW;
      void main(){
        vec2 q = vec2(vQ.x, (vQ.y-.2)/.8);
        float n = texture2D(uNoise, vec2(q.x*.4,.3)).r;
        vec3 c = mix(uGlow*2.2, uSky*1.8, smoothstep(.4,1.,q.y));
        float cl = smoothstep(.55,.72,texture2D(uNoise, q*vec2(.5,.8)+vec2(uTime*.006,0.)).g)*smoothstep(.55,.75,q.y);
        c = mix(c, uGlow*2.6, cl*.5);
        float h1 = .5+.1*sin(q.x*3.+1.)+.12*n;
        float h2 = .34+.05*sin(q.x*5.+3.)+.1*texture2D(uNoise, vec2(q.x*1.3,.7)).r;
        c = mix(c, uHill*1.6, 1.-smoothstep(h1-.015,h1+.015,q.y));
        if (uDusk > .5) { // a far tower
          vec2 t = vec2(q.x-.3, q.y-.4); float tw = .08-t.y*.08+step(.75,fract(t.y*10.))*.035;
          c = mix(c, uHill*1.05, step(abs(t.x),tw)*step(0.,t.y)*step(t.y,.45));
        } else { // pines on the near hill
          float tx = fract(q.x*5.)-.5, id = floor(q.x*5.);
          float th = .12+.12*hdHash(vec2(id,3.));
          float tree = step(abs(tx), (h2+th-q.y)*.9)*step(h2-.05,q.y)*step(.35,hdHash(vec2(id,7.)));
          c = mix(c, uNear*1.2, tree);
        }
        c = mix(c, uNear*1.4, 1.-smoothstep(h2-.015,h2+.015,q.y));
        float road = (1.-smoothstep(0.,.06,abs(q.x+.12*sin(q.y*7.))-(h2-q.y)*.9))*step(q.y,h2);
        c = mix(c, uGlow*1.3, road*.45);
        float edge = length(vec2(q.x, max(q.y-.2,0.)*1.15));
        c = mix(c, uGlow*2., .15+.75*smoothstep(.5,1.,edge));
        c = mix(c, uGlow*1.6, 1.-smoothstep(-.1,.25,q.y));
        float a = (1.-smoothstep(.7,1.,abs(vQ.x)))*(1.-smoothstep(.75,1.05,edge))*smoothstep(0.,.3,vQ.y);
        gl_FragColor = vec4(hdDim(mix(c, hdFog(c,vW), .3)), a);
      }`,
  }));
  m.renderOrder = 5; return m;
}

/** Daylight lying on the floor inside a mouth. Local +Z points into the cave. */
export function spill(U, w, len, col, k = 0.5) {
  const g = new THREE.PlaneGeometry(w * 2, len).rotateX(-Math.PI / 2).translate(0, 0.04, len / 2);
  const m = new THREE.Mesh(g, shader({
    uniforms: { ...U, uCol: { value: new THREE.Color(col).multiplyScalar(k) } }, ...ADD,
    vertexShader: 'varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: /* glsl */`uniform vec3 uCol; uniform vec4 uRtK; varying vec2 vQ; varying vec3 vW;
      void main(){ float t = clamp(1.-vQ.y,0.,1.); float x = abs(vQ.x-.5)*2.;
        float n = texture2D(uNoise, vec2(vQ.x*.8, t*.1+uTime*.01)).r;
        float a = (1.-smoothstep(.35+t*.2, .7+t*.3, x+(n-.5)*.3))*pow(1.-t,1.6)*smoothstep(0.,.08,t);
        gl_FragColor = vec4(hdDim(uCol*a*(.7+.6*n)*mix(.5,1.,clamp(uRtK.x,0.,1.))),1.); }`,
  }));
  m.renderOrder = 4; return m;
}

export function assemble(C, U) {
  const S = C.S;
  if (C.beamL.length) S.add(cave.beams(U, C.beamL));
  if (C.haloL.length) S.add(halos(U, C.haloL));
  if (C.glintL.length) S.add(glints(U, C.glintL, C.R));
  if (C.dripL.length) S.add(drips(U, C.dripL, C.R));
  if (C.moteL.length) S.add(cave.motes(U, C.moteL, C.R));
  if (C.mistL.length) S.add(cave.mist(U, C.mistL, C.R));
}

/** A thin fall of water down a wall, facing (dx, dz). Lowers with the rock behind it. */
export function trickle(U, x, top, z, bottom, width, dx, dz, col) {
  const M = new Mesh3(128), nu = 4, nv = 10, c = rgb(col), sx = -dz, sz = dx;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, out = Math.sqrt(v) * 1.1, w = width * (0.7 + v * 0.6);
    M.v(x + sx * (u - 0.5) * w + dx * out, top + (bottom - top) * v, z + sz * (u - 0.5) * w + dz * out, dx, 0, dz, c, 1, u, v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; M.quad(q, q + 1, q + nu + 2, q + nu + 1); }
  const m = new THREE.Mesh(M.geometry(), shader({
    uniforms: U, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: COMMON + CUT + 'attribute vec4 aD; varying vec3 vW; varying vec3 vC; varying vec2 vQ; varying float vK; void main(){ vW=position; vK=rtCut(position.xz); vW.y=rtLower(vW.y,vK); vC=color; vQ=aD.xy; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: COMMON + LIGHT + /* glsl */`varying vec3 vW; varying vec3 vC; varying vec2 vQ; varying float vK;
      void main(){
        float s = texture2D(uNoise, vec2(vQ.x*.5, vQ.y*.25-uTime*.5)).r*.6+texture2D(uNoise, vec2(vQ.x*1.3+.3, vQ.y*.4-uTime*.8)).g*.4;
        float edge = abs(vQ.x-.5)*2.+(s-.5)*.7;
        float a = (1.-smoothstep(.5,1.,edge))*smoothstep(0.,.1,vQ.y)*(1.-vK);
        vec3 L = .35+min(rtLight(vW, vec3(0.,1.,0.), 1.), vec3(1.3));
        vec3 c = mix(vC*.6, mix(vC,vec3(1.),.6)*1.2, smoothstep(.45,.65,s)+smoothstep(.85,1.,vQ.y)*.6)*L;
        gl_FragColor = vec4(hdDim(hdFog(c,vW)), a*.75);
      }`,
  }));
  m.renderOrder = 3; return m;
}
