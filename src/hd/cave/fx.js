import * as THREE from 'three';
import { clamp, lerp } from '../../core.js';
import { createReflection } from '../water/reflect.js';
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
function fxMesh(g, m, order = 10) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; if (order > 12) o.userData.noReflect = true; return o; }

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
    for (const [layer, sc, kk] of [[0, 1.1, 0.8], [1, 0.6, 1]]) {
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
        float f = abs(dot(normalize(vN+1e-5),V)); f = f*f*(.5+.5*f);
        float an = vD.x*6.2832; vec2 ring = vec2(cos(an),sin(an))*.35;
        float s1 = texture2D(uNoise, ring+vD.z+vec2(uTime*.006, vD.y*.05)).r;
        float s2 = texture2D(uNoise, ring*2.3+vD.z*2.-vec2(0.,uTime*.01)).g;
        float streak = .3+1.3*smoothstep(.35,.75,s1*.6+s2*.4);
        float dust = .8+.4*texture2D(uNoise, vW.xy*.08+vec2(uTime*.01,-uTime*.015)).a;
        float along = smoothstep(0.,.12,vD.y)*(1.-smoothstep(1.-vD.w,1.,vD.y))*mix(1.3,.7,vD.y);
        float k = f*streak*dust*along*smoothstep(1.5,7.,d)*mix(.5,1.,cvFogK(vW));
        gl_FragColor = vec4(hdDim(vC*k),1.);
      }`,
  }));
  m.renderOrder = 11; return m;
}

/**
 * Underground water over one or more rectangles. depth(x,z) > 0 under water.
 * refl: lights mirrored on the surface when planar reflections are off.
 */
export function water(U, rects, y, depth, refl, tintAt) {
  const M = new Mesh3(2048), spheres = [];
  for (const { x0, z0, w, d, s = 0.75 } of rects) {
    const nx = Math.ceil(w / s), nz = Math.ceil(d / s), map = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
    const D = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) D[j * (nx + 1) + i] = depth(x0 + i * s, z0 + j * s);
    const vid = (i, j) => { const k = j * (nx + 1) + i; if (map[k] < 0) { const x = x0 + i * s, z = z0 + j * s; map[k] = M.v(x, y, z, 0, 1, 0, rgb(tintAt(x, z)), 1, D[k]); } return map[k]; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * (nx + 1) + i;
      if (Math.max(D[k], D[k + 1], D[k + nx + 1], D[k + nx + 2]) <= 0) continue;
      const a = vid(i, j), b = vid(i + 1, j), c = vid(i + 1, j + 1), e = vid(i, j + 1); M.tri(a, c, b); M.tri(a, e, c);
    }
    spheres.push(new THREE.Sphere(new THREE.Vector3(x0 + w / 2, y, z0 + d / 2), Math.hypot(w, d) / 2));
  }
  const NR = 10, rp = [], rc = [];
  for (let i = 0; i < NR; i++) { const L = refl[i]; rp.push(L ? new THREE.Vector4(L.x, L.y, L.z, L.size || 1) : new THREE.Vector4(0, -999, 0, 1)); rc.push(L ? new THREE.Color(L.col).multiplyScalar(L.k ?? 1) : new THREE.Color(0, 0, 0)); }
  const ripples = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0));
  const mirror = QUALITY.low ? null : createReflection(y, (fr, pos) => spheres.some((s) => pos.distanceTo(s.center) < s.radius + 28 && fr.intersectsSphere(s)));
  const mu = mirror ? mirror.uniforms : { uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
  const mat = shader({
    uniforms: { ...U, ...mu, uPaint: { value: detailTextures().paint }, uRP: { value: rp }, uRC: { value: rc }, uRip: { value: ripples } },
    vertexColors: true, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec3 vW; varying float vDep; varying vec3 vT; void main(){ vW = position; vDep = aD.x; vT = color; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: LIGHT_GLSL + /* glsl */`
      uniform sampler2D uPaint; uniform vec4 uRP[${NR}]; uniform vec3 uRC[${NR}]; uniform vec4 uRip[4];
      uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn;
      varying vec3 vW; varying float vDep; varying vec3 vT;
      void main(){
        vec2 p = vW.xz; float dep = max(vDep,0.); vec3 tint = vT;
        vec3 toC = cameraPosition-vW; float dist = length(toC); vec3 V = toC/max(dist,1e-3);
        vec4 a = texture2D(uNoise, p*.07+uTime*vec2(.01,.007));
        vec4 b = texture2D(uNoise, p*.15-uTime*vec2(.009,.012)+.5);
        vec2 g = (a.rg-.5)+(b.gr-.5)*.6;
        float ring = 0.;
        vec2 cell = floor(p/6.); float h = hdHash(cell+3.1);
        float tt = uTime*.3+h*7.; float cyc = floor(tt), ph = fract(tt);
        vec2 ctr = (cell+.3+.4*vec2(hdHash(cell+cyc), hdHash(cell.yx+cyc*1.7)))*6.;
        vec2 o = p-ctr; float rr = length(o);
        float dr = (sin((rr-ph*1.6)*12.)*.5+.5)*(1.-smoothstep(0.,.4,abs(rr-ph*1.6)))*(1.-ph)*step(.4,h);
        ring += smoothstep(.5,.95,dr)*.5; g += o/max(rr,.01)*dr*.8;
        for (int i = 0; i < 4; i++) {
          vec4 R = uRip[i]; float age = uTime-R.z; if (age < 0. || age > 4.) continue;
          vec2 q = p-R.xy; float l = length(q); float front = age*6.;
          float w = (1.-smoothstep(0.,2.,abs(l-front)))*(1.-age/4.)*R.w;
          float wv = sin((l-front)*4.);
          g += q/max(l,.01)*wv*w*1.5; ring += smoothstep(.5,1.,wv)*w;
        }
        vec3 N = normalize(vec3(g.x*.06, 1., g.y*.06));
        float ndv = max(dot(N,V),0.);
        float fres = .08+.92*pow(1.-ndv,3.5);
        vec3 irr = cvIrr(vW+vec3(0.,.8,0.));
        vec3 shallow = tint*.5, deep = mix(tint*vec3(.08,.18,.5), ${glc(0x081440)}, .55);
        float dk = smoothstep(0.,2.,dep);
        vec3 body = mix(shallow, deep, dk)*(.6+min(irr,vec3(1.5))*.35);
        vec2 cp = p - V.xz*min(dep,2.)*.5;
        float c1 = texture2D(uPaint, cp/5.+uTime*vec2(.018,.012)).b, c2 = texture2D(uPaint, mat2(.8,.6,-.6,.8)*cp/6.3-uTime*vec2(.016,.018)).b;
        float cs = smoothstep(.3,1.1,c1*c2*2.+(c1+c2)*.3);
        body += tint*cs*(.5*(1.-dk*.75));
        // faint glow from the depths
        body += tint*.12*smoothstep(.4,.8,a.g)*dk;
        vec3 refl;
        if (uReflOn > .5) {
          vec4 rc = uReflMat*vec4(vW,1.);
          vec2 uv = rc.xy/max(rc.w,1e-4) + g*vec2(.014,.03);
          refl = textureLod(uRefl, clamp(uv,.002,.998), 1.5).rgb*.5 + textureLod(uRefl, clamp(uv+vec2(0.,.012),.002,.998), 2.).rgb*.25 + textureLod(uRefl, clamp(uv-vec2(0.,.012),.002,.998), 2.).rgb*.25;
          refl = refl/(1.+max(refl.r,max(refl.g,refl.b))*.25);
        } else {
          vec3 Rf = reflect(-V, N); refl = ${glc(0x141a44)} + irr*.3;
          for (int i = 0; i < ${NR}; i++) {
            vec3 L = uRP[i].xyz-vW; float l = length(L); L /= max(l,1e-3);
            vec2 hz = normalize(L.xz+1e-4), rz = normalize(Rf.xz+1e-4);
            float side = dot(hz,rz) > 0. ? abs(hz.x*rz.y-hz.y*rz.x) : 1.;
            float wdt = .05*uRP[i].w*(6./(l+4.))+.012;
            float s = (1.-smoothstep(0.,wdt*1.6,side))*(1.-smoothstep(.05,.5,abs(L.y-Rf.y)));
            refl += uRC[i]*s*s*(1.-smoothstep(15.,50.,l));
          }
        }
        float rk = clamp(fres*.8+.3, 0., .92)*smoothstep(0.,.4,dep);
        vec3 c = mix(body, refl*mix(vec3(1.),tint*1.5,.15), rk) + body*.25*rk;
        float sp = texture2D(uNoise, p*vec2(.45,1.2)+uTime*vec2(.02,.03)).a*texture2D(uNoise, p*vec2(.6,1.)-uTime*.022).a;
        c += (min(irr,vec3(1.5))+tint*.5)*smoothstep(.52,.64,sp)*1.2;
        float sh = dep+(a.r-.5)*.1;
        float foam = 1.-smoothstep(.02,.07,sh);
        float lap = (1.-smoothstep(0.,.06,abs(fract(sh*2.5-uTime*.2)-.5)))*(1.-smoothstep(.1,.45,sh))*smoothstep(.35,.6,b.g);
        c += mix(tint,vec3(1.),.6)*(foam*.4+lap*.3+ring*.35)*(.6+min(irr,vec3(1.))*.5);
        float alpha = max(mix(.6,.95,dk), max(foam*.8, rk))*smoothstep(0.,.04,vDep);
        gl_FragColor = vec4(hdDim(hdFog(c,vW)), clamp(alpha,0.,1.));
      }`,
  });
  const mesh = new THREE.Mesh(M.geometry(), mat); mesh.renderOrder = 2;
  let ri = 0;
  return {
    mesh,
    attach() { mirror?.attach(mesh); },
    setReflections(on) { if (mirror) mirror.enabled = !!on; },
    ripple(x, z, s = 1, t) { ripples[ri++ % 4].set(x, z, t, clamp(s, 0.2, 1.5)); },
  };
}

/** A falling ribbon of water, facing dir (dx,dz). */
export function waterfall(U, x, top, z, bottom, width, dx, dz, col = 0x60d8ff, reach = 1.4) {
  const M = new Mesh3(512), nu = 10, nv = 18, c = rgb(col), sx = -dz, sz = dx;
  for (const [layer, wk, off] of [[0, 1, 0], [1, 0.8, 0.25]]) {
    const v0 = M.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, out = Math.sqrt(v) * reach + Math.sin(u * Math.PI) * width * 0.08 + off * width * 0.3, wd = width * wk * (0.85 + v * 0.35);
      M.v(x + sx * (u - 0.5) * wd + dx * out, lerp(top, bottom, v), z + sz * (u - 0.5) * wd + dz * out, dx, 0, dz, c, 1, u, v, layer);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = v0 + j * (nu + 1) + i; M.quad(q, q + 1, q + nu + 2, q + nu + 1); }
  }
  const m = new THREE.Mesh(M.geometry(), shader({
    uniforms: { ...U, uH: { value: new THREE.Vector2(top - bottom, width) } }, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec4 aD; varying vec3 vW; varying vec3 vC; varying vec3 vQ; void main(){ vW=position; vC=color; vQ=aD.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: CUT_GLSL + /* glsl */`
      uniform vec2 uH; varying vec3 vW; varying vec3 vC; varying vec3 vQ;
      void main(){
        float y = vQ.y*uH.x, xx = vQ.x*uH.y*.25+vQ.z*.37;
        float s1 = texture2D(uNoise, vec2(xx*.8, y*.035-uTime*.3)).r;
        float s2 = texture2D(uNoise, vec2(xx*2.+.3, y*.07-uTime*.55)).g;
        float s = s1*.55+s2*.45;
        float edge = abs(vQ.x-.5)*2.+(s1-.5)*.6;
        float a = (1.-smoothstep(.65,1.,edge))*smoothstep(0.,.05,vQ.y);
        float hi = smoothstep(.5,.6,s), hi2 = smoothstep(.62,.7,s);
        float foot = smoothstep(.82,1.,vQ.y+(s2-.5)*.25);
        float lip = 1.-smoothstep(0.,.12,vQ.y+(s1-.5)*.1);
        vec3 c = mix(vC*.5, mix(vC,vec3(1.),.45)*1.3, hi);
        c = mix(c, vec3(1.6,1.8,2.), max(max(hi2*.7,foot*.85),lip*.5));
        float al = vQ.z > .5 ? hi*.6 : mix(.7,.95,hi);
        gl_FragColor = vec4(hdDim(hdFog(c,vW)), a*al*cvCut(vW));
      }`,
  }));
  m.renderOrder = 3; return m;
}

/** Glowing opening. kind 0 = moon in a night sky, 1 = sunlit vista beyond a tunnel mouth. */
export function opening(U, geo, kind, col) {
  return new THREE.Mesh(geo, shader({
    uniforms: { ...U, uCol: { value: new THREE.Color(col) }, uKind: { value: kind } }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv*2.-1.; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uKind; varying vec2 vQ; varying vec3 vW;
      void main(){
        float r = length(vQ); vec3 c;
        if (uKind < .5) {
          c = mix(uCol*2.2, uCol*.7, smoothstep(.1,1.,r));
          vec2 mq = vQ-vec2(.08,.04);
          float m = 1.-smoothstep(.36,.39,length(mq));
          float cr = texture2D(uNoise, vQ*.7).r*.6+texture2D(uNoise, vQ*1.9).b*.4;
          c = mix(c, vec3(3.,3.1,3.4)*(.75+.4*cr), m);
        } else {
          // parallax so the view sits beyond the mouth
          vec3 V = normalize(vW-cameraPosition);
          vec2 q = vQ*.6 + vec2(V.x*sign(V.z+1e-4), V.y)*.5;
          float n = texture2D(uNoise, q*.5).r;
          vec3 sky = mix(${glc(0xfff0d0, 2.6)}, ${glc(0x9cd0ff, 2.2)}, smoothstep(-.1,.6,q.y));
          float cl = smoothstep(.55,.7,texture2D(uNoise, q*vec2(.4,1.)+vec2(uTime*.005,0.)).g)*smoothstep(0.,.3,q.y);
          sky = mix(sky, vec3(3.), cl*.6);
          float h1 = -.05+.12*sin(q.x*4.+1.)+.1*n;
          float h2 = -.2+.08*sin(q.x*6.+3.)+.12*texture2D(uNoise, vec2(q.x*1.5,.3)).r;
          c = sky;
          c = mix(c, ${glc(0x9ab8d8, 1.9)}, 1.-smoothstep(h1-.01,h1+.01,q.y));
          c = mix(c, ${glc(0x8ab070, 1.7)}, 1.-smoothstep(h2-.01,h2+.01,q.y));
          c = mix(c, uCol*2.2, .4+.45*smoothstep(.1,.8,r));
        }
        gl_FragColor = vec4(hdDim(mix(c, hdFog(c,vW), .4)),1.);
      }`,
  }));
}

/** Hanging threads of glowworm light: [{x,y,z,len,col}] */
export function threads(U, list, R) {
  const M = new Mesh3(list.length * 4 + 4);
  for (const t of list) {
    const c = rgb(t.col), s = R(), w = 0.025;
    for (const [ox, oz] of [[w, 0], [0, w]]) {
      const a = M.v(t.x - ox, t.y, t.z - oz, 0, 0, 1, c, 1, -1, 0, s, t.len), b = M.v(t.x + ox, t.y, t.z + oz, 0, 0, 1, c, 1, 1, 0, s, t.len);
      const d = M.v(t.x + ox, t.y - t.len, t.z + oz, 0, 0, 1, c, 1, 1, 1, s, t.len), e = M.v(t.x - ox, t.y - t.len, t.z - oz, 0, 0, 1, c, 1, -1, 1, s, t.len);
      M.quad(a, b, d, e);
    }
  }
  const m = new THREE.Mesh(M.geometry(), shader({
    uniforms: U, vertexColors: true, ...ADD, side: THREE.DoubleSide,
    vertexShader: CUT_GLSL + FOGK + /* glsl */`attribute vec4 aD; varying vec3 vC; varying vec4 vD;
      void main(){ vec3 p = position; p.x += sin(uTime*.7+aD.z*20.)*.08*aD.y; p.z += cos(uTime*.6+aD.z*13.)*.08*aD.y;
        vC = color*cvFogK(p)*cvCut(p)*(.7+.3*sin(uTime*1.2+aD.z*40.)); vD = aD; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: /* glsl */`varying vec3 vC; varying vec4 vD;
      void main(){ float bead = smoothstep(.55,.9,fract(vD.y*vD.w*4.+vD.z*7.)); float k = (.25+bead*1.6)*smoothstep(0.,.3,vD.y)*(.4+vD.y);
        k += smoothstep(.93,1.,vD.y)*3.; gl_FragColor = vec4(hdDim(vC*k*(1.-abs(vD.x)*.6)),1.); }`,
  }));
  m.renderOrder = 12; return m;
}

export const count = (n) => Math.max(1, Math.round(n * QUALITY.k));

/** Night sky seen through a breach in the cavern wall: moon, stars and drifting cloud. */
export function nightSky(U, radius, moon = [0.05, 0.12, 0.25]) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 48), shader({
    uniforms: { ...U, uMoon: { value: new THREE.Vector3(...moon) } }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`varying vec2 vQ; varying vec3 vW; void main(){ vQ=uv*2.-1.; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uMoon; varying vec2 vQ; varying vec3 vW;
      void main(){
        vec2 q = vQ;
        vec3 c = mix(${glc(0x7a78d8, 1.0)}, ${glc(0x0c1440, 1.2)}, smoothstep(uMoon.y-.35,uMoon.y+.4,q.y));
        vec2 mq = (q-uMoon.xy)*(.25/uMoon.z); float md = length(mq);
        c += vec3(.3,.42,1.)*exp(-md*2.6)*.8 + vec3(.5,.6,1.)*exp(-md*8.)*.6;
        vec2 g = q*70.; vec2 id = floor(g); float h = hdHash(id);
        vec2 o = fract(g)-.5-(vec2(hdHash(id+1.3),hdHash(id+7.1))-.5)*.6;
        c += vec3(.8,.9,1.)*step(.8,h)*(1.-smoothstep(0.,.12,length(o)))*(1.5+sin(uTime*2.+h*50.))*smoothstep(.3,.5,md);
        float disc = 1.-smoothstep(.25,.258,md);
        float mar = texture2D(uNoise, mq*1.6+.3).r, mar2 = texture2D(uNoise, mq*4.).b;
        vec3 moon = vec3(2.1,2.2,2.6)*mix(.72,1.05,smoothstep(.35,.65,mar))*(.94+.1*mar2);
        moon *= .8+.25*smoothstep(.3,-.1,length(mq-vec2(-.06,.06)));
        c = mix(c, moon, disc);
        float cl = texture2D(uNoise, q*vec2(.9,2.6)+vec2(uTime*.004,0.)).g*.7+texture2D(uNoise, q*vec2(2.,5.)+vec2(uTime*.006,.3)).r*.3;
        float cm = smoothstep(.5,.72,cl)*smoothstep(uMoon.y+.25,uMoon.y-.2,q.y)*.75;
        c = mix(c, mix(${glc(0x3a4a98)}, vec3(1.,1.1,1.6), exp(-md*2.5)), cm);
        // distant ridge
        float ridge = uMoon.y-.24+.03*sin(q.x*11.+1.)+.12*texture2D(uNoise, vec2(q.x*2.2,.2)).r;
        c = mix(c, ${glc(0x46509a)}, 1.-smoothstep(ridge-.004,ridge+.004,q.y));
        float ridge2 = uMoon.y-.34+.04*sin(q.x*13.+3.)+.08*texture2D(uNoise, vec2(q.x*1.7,.7)).g;
        c = mix(c, ${glc(0x262c68)}, 1.-smoothstep(ridge2-.004,ridge2+.004,q.y));
        gl_FragColor = vec4(hdDim(mix(c, hdFog(c,vW), .25)),1.);
      }`,
  }));
  return m;
}
