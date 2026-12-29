import * as THREE from 'three';
import { clamp } from '../../core.js';
import { shader, QUALITY } from '../shared.js';
import { detailTextures } from '../terrain/bake.js';
import { rgb } from '../town/kit.js';
import { LIGHT_GLSL } from './light.js';
import { glc, CUT_GLSL } from './mats.js';
import { Mesh3 } from './geo.js';

// Water, light shafts, halos, motes and mist.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const FOGK = 'float cvFogK(vec3 w){ return exp(-length(w-cameraPosition)*uFogDensity*1.1); }';

function quads(list, fill) {
  // list of billboards: 4 verts each
  const n = list.length, P = new Float32Array(n * 12), C = new Float32Array(n * 12), D = new Float32Array(n * 16), E = new Float32Array(n * 16), I = new Uint32Array(n * 6);
  const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  list.forEach((it, i) => {
    const { p, c, d, e = [0, 0, 0, 0] } = fill(it, i);
    for (let k = 0; k < 4; k++) { const o = i * 4 + k; P.set(p, o * 3); C.set(c, o * 3); D.set([K[k][0], K[k][1], d[0], d[1]], o * 4); E.set(e, o * 4); }
    I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(D, 4)); g.setAttribute('aE', new THREE.BufferAttribute(E, 4)); g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
function fxMesh(g, m, order = 10) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; }

/** Soft additive halos: [{x,y,z,r,col,k,flicker}] */
export function halos(U, list) {
  const g = quads(list, (h, i) => ({ p: [h.x, h.y, h.z], c: rgb(h.col).map((v) => v * h.k), d: [h.r, i * 1.618], e: [h.flicker || 0, h.blink ?? -1, 0, 0] }));
  return fxMesh(g, shader({
    uniforms: U, vertexColors: true, ...ADD,
    vertexShader: CUT_GLSL + FOGK + /* glsl */`
      attribute vec4 aD; attribute vec4 aE; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec4 mv = viewMatrix*vec4(position,1.);
        float d = -mv.z;
        mv.z += min(aD.z*.5, max(d-1.,0.)*.5); // pull toward the eye so rock does not slice the glow
        mv.xy += aD.xy*aD.z;
        float f = mix(.9+.1*sin(uTime*1.3+aD.w), .9+.1*sin(uTime*9.+aD.w*7.)*sin(uTime*5.3+aD.w), aE.x);
        if (aE.y >= 0.) f = .1+.9*smoothstep(.35,.6,.5+.5*sin(uTime*3.2+aE.y*6.283));
        vC = color*f*cvFogK(position)*smoothstep(1.,4.,d)*cvCut(position);
        vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vC;
      void main(){ float r = length(vQ); float a = max(1.-r,0.); a = a*a*(.6+.4*a); gl_FragColor = vec4(hdDim(vC*a),1.); }`,
  }), 12);
}

/** Floating motes: [{x,y,z,col,s,rise}] */
export function motes(U, list, R) {
  const g = quads(list, (m) => ({ p: [m.x, m.y, m.z], c: rgb(m.col).map((v) => v * (m.k ?? 2.5)), d: [m.s, R()], e: [m.rise ?? 1.5, m.drift ?? 0.6, 0.5 + R(), R()] }));
  return fxMesh(g, shader({
    uniforms: U, vertexColors: true, ...ADD,
    vertexShader: FOGK + /* glsl */`
      attribute vec4 aD; attribute vec4 aE; varying vec2 vQ; varying vec3 vC; varying float vStar;
      void main(){
        float ph = aD.w*6.283, sp = aE.z;
        float life = fract(uTime*.045*sp + aE.w);
        vec3 p = position;
        p.y += (life-.5)*aE.x*2.;
        p.x += sin(uTime*.4*sp+ph)*aE.y + sin(uTime*.9+ph*3.)*.12;
        p.z += cos(uTime*.33*sp+ph*1.7)*aE.y;
        vec4 mv = viewMatrix*vec4(p,1.);
        float d = max(-mv.z, .1);
        // keep distant motes at least a pixel or so wide
        float s = max(aD.z, d*.0022);
        float tw = .55+.45*sin(uTime*(1.5+sp*2.)+ph*5.);
        float a = smoothstep(0.,.2,life)*(1.-smoothstep(.75,1.,life))*smoothstep(1.2,3.5,d);
        vStar = step(.82, aE.w*7.-floor(aE.w*7.));
        vC = color*a*tw*cvFogK(p)*(aD.z/s);
        mv.xy += aD.xy*s*mix(1.,2.2,vStar);
        vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vC; varying float vStar;
      void main(){
        float r = length(vQ);
        float a = smoothstep(1.,0.,r); a *= a;
        if (vStar > .5) { vec2 q = abs(vQ); a = max(1.-r*2.2,0.) + max(1.-q.x*9.-q.y,0.)*.8 + max(1.-q.y*9.-q.x,0.)*.8; a *= step(r,1.); }
        gl_FragColor = vec4(hdDim(vC*a),1.);
      }`,
  }), 13);
}

/** Low drifting mist cards: [{x,y,z,r,col,k}] */
export function mist(U, list, R) {
  const g = quads(list, (m) => ({ p: [m.x, m.y, m.z], c: rgb(m.col).map((v) => v * m.k), d: [m.r, R() * 10] }));
  return fxMesh(g, shader({
    uniforms: U, vertexColors: true, ...ADD,
    vertexShader: FOGK + /* glsl */`
      attribute vec4 aD; varying vec2 vQ; varying vec3 vC; varying float vS;
      void main(){
        vec3 p = position + vec3(sin(uTime*.1+aD.w)*1.2, 0., cos(uTime*.08+aD.w)*.8);
        vec4 mv = viewMatrix*vec4(p,1.); float d = -mv.z;
        mv.xy += aD.xy*vec2(aD.z, aD.z*.38);
        vC = color*smoothstep(3.,10.,d)*cvFogK(p); vQ = aD.xy; vS = aD.w;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vC; varying float vS;
      void main(){
        float r = length(vQ); float a = max(1.-r,0.);
        float n = texture2D(uNoise, vQ*vec2(.35,.18)+vS+vec2(uTime*.012,0.)).r;
        gl_FragColor = vec4(hdDim(vC*a*a*smoothstep(.2,.8,n)*1.6),1.);
      }`,
  }), 11);
}

/** Volumetric-looking beams: [{a:[x,y,z] source, b:[x,y,z] end, r0, r1, col, k}] */
export function beams(U, list) {
  const M = new Mesh3(1024), sides = 20, rows = 6;
  list.forEach((B, bi) => {
    const a = new THREE.Vector3(...B.a), b = new THREE.Vector3(...B.b), Y = b.clone().sub(a).normalize();
    const X = new THREE.Vector3().crossVectors(Math.abs(Y.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), Y).normalize(), Z = new THREE.Vector3().crossVectors(X, Y);
    const c = rgb(B.col);
    for (const [layer, sc, kk] of [[0, 1, 1], [1, 0.62, 0.8]]) {
      const v0 = M.n;
      for (let j = 0; j <= rows; j++) {
        const t = j / rows, r = (B.r0 + (B.r1 - B.r0) * t) * sc;
        for (let i = 0; i <= sides; i++) {
          const an = (i / sides) * Math.PI * 2, n = X.clone().multiplyScalar(Math.cos(an)).addScaledVector(Z, Math.sin(an));
          const p = a.clone().lerp(b, t).addScaledVector(n, r);
          M.v(p.x, p.y, p.z, n.x, n.y, n.z, c, B.k * kk, i / sides, t, bi * 0.37 + layer * 0.5, B.fade ?? 0.25);
        }
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const q = v0 + j * (sides + 1) + i; M.quad(q, q + 1, q + sides + 2, q + sides + 1); }
    }
  });
  const m = new THREE.Mesh(M.geometry(), shader({
    uniforms: U, vertexColors: true, ...ADD, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vD;
      void main(){ vW = position; vN = normal; vC = color; vD = aD; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: FOGK + /* glsl */`
      varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vD;
      void main(){
        vec3 toC = cameraPosition-vW; float d = length(toC); vec3 V = toC/max(d,1e-3);
        float f = abs(dot(normalize(vN),V)); f = f*f*f;
        float an = vD.x*6.2832; vec2 ring = vec2(cos(an),sin(an))*.35;
        float s1 = texture2D(uNoise, ring+vD.z+vec2(uTime*.006, vD.y*.05)).r;
        float s2 = texture2D(uNoise, ring*2.3+vD.z*2.-vec2(0.,uTime*.01)).g;
        float streak = .35+1.1*smoothstep(.3,.8,s1*.65+s2*.35);
        float dust = .8+.4*texture2D(uNoise, vW.xy*.08+vec2(uTime*.01,-uTime*.015)).a;
        float along = smoothstep(0.,.12,vD.y)*(1.-smoothstep(1.-vD.w,1.,vD.y))*mix(1.25,.6,vD.y);
        float k = f*streak*dust*along*smoothstep(1.5,7.,d)*mix(.5,1.,cvFogK(vW));
        gl_FragColor = vec4(hdDim(vC*k),1.);
      }`,
  }));
  m.renderOrder = 11; return m;
}

/**
 * Underground water over a rectangle. depth(x,z) > 0 under water.
 * refl: lights to mirror on the surface.
 */
export function water(U, { x0, z0, w, d, s = 0.75, y }, depth, refl, tint = 0x2ad0e0) {
  const M = new Mesh3(2048), nx = Math.ceil(w / s), nz = Math.ceil(d / s), map = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  const D = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) D[j * (nx + 1) + i] = depth(x0 + i * s, z0 + j * s);
  const vid = (i, j) => { const k = j * (nx + 1) + i; if (map[k] < 0) map[k] = M.v(x0 + i * s, y, z0 + j * s, 0, 1, 0, [1, 1, 1], 1, D[k]); return map[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i;
    if (Math.max(D[k], D[k + 1], D[k + nx + 1], D[k + nx + 2]) <= 0) continue;
    const a = vid(i, j), b = vid(i + 1, j), c = vid(i + 1, j + 1), e = vid(i, j + 1); M.tri(a, c, b); M.tri(a, e, c);
  }
  const NR = 8, rp = [], rc = [];
  for (let i = 0; i < NR; i++) { const L = refl[i]; rp.push(L ? new THREE.Vector4(L.x, L.y, L.z, L.size || 1) : new THREE.Vector4(0, -999, 0, 1)); rc.push(L ? new THREE.Color(L.col).multiplyScalar(L.k ?? 1) : new THREE.Color(0, 0, 0)); }
  const ripples = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0));
  const mat = shader({
    uniforms: { ...U, uPaint: { value: detailTextures().paint }, uRP: { value: rp }, uRC: { value: rc }, uRip: { value: ripples }, uTint: { value: new THREE.Color(tint) } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec3 vW; varying float vDep; void main(){ vW = position; vDep = aD.x; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: LIGHT_GLSL + /* glsl */`
      uniform sampler2D uPaint; uniform vec4 uRP[${NR}]; uniform vec3 uRC[${NR}]; uniform vec4 uRip[4]; uniform vec3 uTint;
      varying vec3 vW; varying float vDep;
      void main(){
        vec2 p = vW.xz; float dep = max(vDep,0.);
        vec3 toC = cameraPosition-vW; float dist = length(toC); vec3 V = toC/max(dist,1e-3);
        vec4 a = texture2D(uNoise, p*.09+uTime*vec2(.012,.008));
        vec4 b = texture2D(uNoise, p*.16-uTime*vec2(.01,.014)+.5);
        vec2 g = (a.rg-.5)+(b.gr-.5)*.7;
        float ring = 0.;
        // ambient drips
        vec2 cell = floor(p/5.); float h = hdHash(cell+3.1);
        float tt = uTime*.35+h*7.; float cyc = floor(tt), ph = fract(tt);
        vec2 ctr = (cell+.3+.4*vec2(hdHash(cell+cyc), hdHash(cell.yx+cyc*1.7)))*5.;
        vec2 o = p-ctr; float rr = length(o);
        float dr = (sin((rr-ph*1.4)*14.)*.5+.5)*(1.-smoothstep(0.,.35,abs(rr-ph*1.4)))*(1.-ph)*step(.45,h);
        ring += smoothstep(.4,.9,dr)*.6; g += o/max(rr,.01)*dr*.8;
        for (int i = 0; i < 4; i++) {
          vec4 R = uRip[i]; float age = uTime-R.z; if (age < 0. || age > 4.) continue;
          vec2 q = p-R.xy; float l = length(q); float front = age*5.;
          float w = (1.-smoothstep(0.,1.6,abs(l-front)))*(1.-age/4.)*R.w;
          float wv = sin((l-front)*5.);
          g += q/max(l,.01)*wv*w*1.5; ring += smoothstep(.5,1.,wv)*w;
        }
        vec3 N = normalize(vec3(g.x*.09, 1., g.y*.09));
        float fres = .04+.96*pow(1.-max(dot(N,V),0.),4.);
        vec3 irr = cvIrr(vW+vec3(0.,.8,0.));
        // body
        vec3 shallow = uTint*.55, deep = mix(uTint*vec3(.1,.25,.6), ${glc(0x0a1a50)}, .5);
        float dk = smoothstep(0.,2.2,dep);
        vec3 body = mix(shallow, deep, dk)*(.55+irr*.5);
        // caustics on the bed
        vec2 cp = p - V.xz*dep*.6;
        float c1 = texture2D(uPaint, cp/4.5+uTime*vec2(.02,.015)).b, c2 = texture2D(uPaint, mat2(.8,.6,-.6,.8)*cp/5.7-uTime*vec2(.018,.02)).b;
        float cs = smoothstep(.35,1.,max(min(c1,c2)*1.7,(c1+c2)*.5));
        body += uTint*cs*(.55*(1.-dk*.7))*(.6+irr*.6);
        // reflections of nearby glows, stretched toward the viewer
        vec3 Rf = reflect(-V, N); vec3 refl = vec3(0.);
        for (int i = 0; i < ${NR}; i++) {
          vec3 L = uRP[i].xyz-vW; float l = length(L); L /= max(l,1e-3);
          vec2 hz = normalize(L.xz+1e-4), rz = normalize(Rf.xz+1e-4);
          float side = abs(hz.x*rz.y-hz.y*rz.x)*step(0.,dot(hz,rz)) + step(dot(hz,rz),0.);
          float vert = abs(L.y-Rf.y);
          float wdt = .05*uRP[i].w*(6./(l+4.))+.012;
          float s = (1.-smoothstep(0.,wdt*1.6,side))*(1.-smoothstep(.05,.5,vert));
          refl += uRC[i]*s*s*(1.-smoothstep(15.,45.,l));
        }
        vec3 sky = mix(${glc(0x1a2050)}, irr*.6+${glc(0x101838)}, .6);
        vec3 c = mix(body, sky, fres*.6) + refl*(.5+fres);
        // sparkles
        float sp = texture2D(uNoise, p*vec2(.5,1.3)+uTime*vec2(.02,.03)).a*texture2D(uNoise, p*vec2(.7,1.1)-uTime*.025).a;
        c += (irr+uTint*.4)*smoothstep(.5,.62,sp)*.9;
        // shoreline
        float sh = dep+(a.r-.5)*.12;
        float foam = 1.-smoothstep(.03,.09,sh);
        float lap = (1.-smoothstep(0.,.025,abs(fract(sh*3.-uTime*.25)-.5)*.3))*(1.-smoothstep(.1,.4,sh))*smoothstep(.35,.6,b.g);
        c += vec3(.55,.85,1.)*(foam*.45+lap*.35+ring*.35)*(.6+irr*.5);
        float alpha = mix(.55,.93,dk); alpha = max(alpha, foam*.8)*smoothstep(0.,.04,vDep);
        gl_FragColor = vec4(hdDim(hdFog(c,vW)), clamp(alpha,0.,1.));
      }`,
  });
  const mesh = new THREE.Mesh(M.geometry(), mat); mesh.renderOrder = 2;
  let ri = 0;
  return { mesh, ripple(x, z, s = 1, t) { ripples[ri++ % 4].set(x, z, t, clamp(s, 0.2, 1.5)); } };
}

/** A falling ribbon of water from top to bottom, facing dir (x,z). */
export function waterfall(U, x, top, z, bottom, width, dx, dz, col = 0x60d8ff) {
  const M = new Mesh3(256), nu = 8, nv = 16, c = rgb(col), sx = -dz, sz = dx;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, out = Math.sqrt(v) * 1.3 + Math.sin(u * Math.PI) * 0.25, wd = width * (0.8 + v * 0.4);
    M.v(x + sx * (u - 0.5) * wd + dx * out, top + (bottom - top) * v * v * 0.3 + (bottom - top) * v * 0.7, z + sz * (u - 0.5) * wd + dz * out, dx, 0, dz, c, 1, u, v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; M.quad(q, q + 1, q + nu + 2, q + nu + 1); }
  const m = new THREE.Mesh(M.geometry(), shader({
    uniforms: { ...U, uH: { value: top - bottom } }, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec3 vW; varying vec3 vC; varying vec2 vQ; void main(){ vW=position; vC=color; vQ=aD.xy; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: CUT_GLSL + /* glsl */`
      uniform float uH; varying vec3 vW; varying vec3 vC; varying vec2 vQ;
      void main(){
        float y = vQ.y*uH;
        float s1 = texture2D(uNoise, vec2(vQ.x*.9, y*.05-uTime*.35)).r;
        float s2 = texture2D(uNoise, vec2(vQ.x*2.1+.3, y*.09-uTime*.6)).g;
        float s = s1*.6+s2*.4;
        float edge = abs(vQ.x-.5)*2.+(s1-.5)*.5;
        float a = (1.-smoothstep(.6,1.,edge))*smoothstep(0.,.06,vQ.y);
        float hi = smoothstep(.52,.62,s);
        float foot = smoothstep(.8,1.,vQ.y+(s2-.5)*.2);
        vec3 c = mix(vC*.45, mix(vC,vec3(1.),.6)*1.5, max(hi,foot*.8));
        gl_FragColor = vec4(hdDim(hdFog(c,vW)), a*mix(.55,.9,hi)*cvCut(vW));
      }`,
  }));
  m.renderOrder = 3; return m;
}

/** Glowing opening: a disc of sky or daylight. kind 0 = moonlit night sky, 1 = daylight. */
export function opening(U, geo, kind, col) {
  return new THREE.Mesh(geo, shader({
    uniforms: { ...U, uCol: { value: new THREE.Color(col) }, uKind: { value: kind } }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv*2.-1.; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uKind; varying vec2 vQ; varying vec3 vW;
      void main(){
        float r = length(vQ); vec3 c;
        if (uKind < .5) {
          c = mix(uCol*2.4, uCol*.9, smoothstep(.1,1.,r));
          float m = 1.-smoothstep(.3,.34,length(vQ-vec2(.1,.05)));
          float cr = texture2D(uNoise, vQ*.8).r;
          c = mix(c, vec3(3.2,3.3,3.6)*(.85+.2*cr), m);
        } else {
          float n = texture2D(uNoise, vQ*.4+uTime*.01).r;
          c = mix(uCol*3., uCol*1.6, smoothstep(.2,1.3,length(vQ*vec2(.8,1.)-vec2(0.,-.2))))*(.92+.16*n);
          c = mix(c, c*vec3(.75,1.,.6), smoothstep(-.3,-1.,vQ.y+(n-.5)*.4)*.6);
        }
        gl_FragColor = vec4(hdDim(mix(c, hdFog(c,vW), .5)),1.);
      }`,
  }));
}

export const count = (n) => Math.max(1, Math.round(n * QUALITY.k));
