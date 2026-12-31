import * as THREE from 'three';
import { rng, lerp } from '../../../../../core.js';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { rgb } from '../../../../../hd/town/kit.js';
import { Mesh3 } from '../../../../../hd/cave/geo.js';
import { caveTextures } from '../../../../../hd/cave/tex.js';
import { LOWER_GLSL, CHANNELS } from './mats.js';

// Fire, glows, embers, lava and banners. Each effect is one draw call for the whole cave.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
const PRE = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const count = (n) => Math.max(1, Math.round(n * QUALITY.k));

const HEAD = LOWER_GLSL + /* glsl */`
uniform float uVrCh[${CHANNELS}]; uniform float uVrHeat;
attribute vec2 aQ; attribute vec4 aD; attribute vec4 aE;
// aE.xyz anchor, aE.w: -1 always on, 0..7 channel, 20 flares with Moltres, 21 also goes out when it leaves
float fxOn(){ return aE.w < -.5 ? 1. : aE.w > 20.5 ? 1.-uVrCh[7] : aE.w > 10. ? 1. : clamp(uVrCh[int(aE.w+.5)]*1.5, 0., 1.); }
float fxHeat(){ return aE.w > 10. ? uVrHeat : 0.; }
float fxFog(vec3 w){ return exp(-length(w-cameraPosition)*uFogDensity*.8); }
`;

function quads(list, per, fill) {
  const n = list.length * per, P = new Float32Array(n * 12), Q = new Float32Array(n * 8), D = new Float32Array(n * 16), E = new Float32Array(n * 16), C = new Float32Array(n * 12), I = new Uint32Array(n * 6);
  let q = 0;
  list.forEach((it, i) => {
    const a = it.a || [it.x, it.z, 0];
    for (let j = 0; j < per; j++, q++) {
      const { p = [it.x, it.y, it.z], d, c = [1, 1, 1] } = fill(it, i, j);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((k, m) => {
        const v = q * 4 + m; P.set(p, v * 3); Q.set(k, v * 2); D.set(d, v * 4); E.set([a[0], a[1], a[2], it.ch ?? -1], v * 4); C.set(c, v * 3);
      });
      I.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [k, arr, s] of [['position', P, 3], ['aQ', Q, 2], ['aD', D, 4], ['aE', E, 4], ['color', C, 3]]) g.setAttribute(k, new THREE.BufferAttribute(arr, s));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
const fxMesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };

/** Stylized flames. [{x,y,z,s,tall,col}] where s is about the radius of the bowl. */
export function flames(U, list) {
  const R = rng(77);
  const g = quads(list, 2, (f, i, j) => ({ d: [f.s, R() * 10, j, f.tall ?? 1], c: f.col ? rgb(f.col) : [0, 0, 0] }));
  return fxMesh(g, shader({
    ...PRE, uniforms: U, vertexColors: true,
    vertexShader: HEAD + /* glsl */`
      varying vec2 vQ; varying vec2 vD; varying vec3 vW; varying vec3 vC;
      void main(){
        float k = vrLower(aE.xyz), on = fxOn()*step(.5, vrKeep(aE.xyz));
        vec3 o = vrSink(position, k);
        vec3 toC = cameraPosition - o; vec3 rt = normalize(vec3(toC.z, 0., -toC.x) + vec3(1e-5,0.,0.));
        vec3 fw = normalize(vec3(toC.x, 0., toC.z) + vec3(0.,0.,1e-5));
        float L = aD.z, s = aD.x*(1.-L*.25)*on*(1.-k*.45)*(1.+fxHeat()*.7);
        float h = s*aD.w*(2.3-L*.8);
        vQ = vec2(aQ.x, aQ.y*.5+.5); vD = aD.yz; vC = color;
        // lean back a little so the high camera still sees a full flame
        vec3 c = o + rt*aQ.x*s*1.05 + fw*(.15+.2*L-vQ.y*.5)*s + vec3(0., vQ.y*h - .06*s, 0.);
        vW = c; gl_Position = projectionMatrix*viewMatrix*vec4(c,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec2 vD; varying vec3 vW; varying vec3 vC;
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
        vec3 c0 = vec3(1.15,.13,.01), c1 = vec3(1.7,.5,.02), c2 = vec3(2.3,1.35,.25);
        if (vC.r+vC.g+vC.b > 0.) { c0 = vC*vC*1.3; c1 = vC*1.6; c2 = mix(vC,vec3(1.),.6)*2.2; }
        vec3 c = mix(c0, c1, smoothstep(.2,.3,heat));
        c = mix(c, c2, smoothstep(.6,.72,heat));
        float dist = length(vW-cameraPosition);
        a *= smoothstep(2.5,5.,dist);
        c = hdDim(c)*(1.-(1.-exp(-dist*uFogDensity*.5))*.6);
        gl_FragColor = vec4(c*a, a);
      }`,
  }), 6);
}

/** Soft glows. [{x,y,z,r,col,k,flicker}] */
export function halos(U, list) {
  const g = quads(list, 1, (h, i) => ({ d: [h.r, i * 1.618, h.flicker || 0, 0], c: rgb(h.col).map((v) => v * h.k) }));
  return fxMesh(g, shader({
    ...ADD, uniforms: U, vertexColors: true,
    vertexShader: HEAD + /* glsl */`
      varying vec2 vQ; varying vec3 vC;
      void main(){
        float k = vrLower(aE.xyz);
        vec3 o = vrSink(position, k);
        vec4 mv = viewMatrix*vec4(o,1.); float d = -mv.z;
        mv.z += min(aD.x*.5, max(d-1.,0.)*.5);
        mv.xy += aQ*aD.x*(1.+fxHeat()*.4);
        float f = mix(.9+.1*sin(uTime*1.3+aD.y), .88+.12*sin(uTime*9.+aD.y*7.)*sin(uTime*5.3+aD.y), aD.z);
        vC = color*f*fxFog(o)*smoothstep(1.,4.,d)*fxOn()*vrKeep(aE.xyz)*(1.-k*.5)*(1.+fxHeat()*.6);
        vQ = aQ; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float a = max(1.-length(vQ),0.); a = a*a*(.6+.4*a); gl_FragColor = vec4(hdDim(vC*a),1.); }',
  }), 12);
}

/** Rising sparks and drifting motes. [{x,y,z,n,spread,rise,speed,size,col,k,sway}] */
export function sparks(U, list) {
  const R = rng(31), flat = [];
  for (const e of list) for (let i = 0, n = count(e.n ?? 8); i < n; i++) flat.push(e);
  const g = quads(flat, 1, (e) => {
    const a = R() * 6.283, d = Math.sqrt(R()) * (e.spread ?? 0.4);
    return { p: [e.x + Math.cos(a) * d, e.y + (e.h ? R() * e.h : 0), e.z + Math.sin(a) * d], d: [R(), (e.speed ?? 0.4) * (0.6 + R() * 0.8), (e.size ?? 0.06) * (0.6 + R() * 0.8), (e.rise ?? 3) * (0.6 + R() * 0.8)], c: rgb(e.col ?? 0xff8a30).map((v) => v * (e.k ?? 3)) };
  });
  return fxMesh(g, shader({
    ...ADD, uniforms: U, vertexColors: true,
    vertexShader: HEAD + /* glsl */`
      varying vec2 vQ; varying vec3 vC;
      void main(){
        float k = fract(uTime*aD.y + aD.x), ph = aD.x*61.;
        float low = vrLower(aE.xyz);
        vec3 c = vrSink(position, low);
        float rise = aD.w*(1.+fxHeat()*.8);
        c.y += k*rise;
        c.x += sin(k*6.+ph)*.4*k*min(rise*.4,1.5); c.z += cos(k*5.+ph*1.3)*.4*k*min(rise*.4,1.5);
        vec4 mv = viewMatrix*vec4(c,1.); float d = max(-mv.z,.1);
        float r = aD.z*(1.-k*.5)*(1.+fxHeat()*.6), rr = max(r, d*.0022);
        mv.xy += aQ*rr*vec2(1.,1.25);
        float a = smoothstep(0.,.12,k)*(1.-smoothstep(.5,1.,k))*(r/rr)*(.65+.35*sin(uTime*11.+ph*9.))*smoothstep(1.,3.,d);
        vC = color*a*fxOn()*vrKeep(aE.xyz)*fxFog(c)*(1.+fxHeat());
        vQ = aQ; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(hdDim(vC*r*r*1.4),1.); }',
  }), 13);
}

/** Lava surface over a grid. depth(x,z) > 0 where lava lies. Falls are added with fall(). */
export class Lava {
  constructor() { this.M = new Mesh3(4096); }
  pool({ x0, z0, w, d, s = 0.6 }, y, depth) {
    const M = this.M, nx = Math.ceil(w / s), nz = Math.ceil(d / s), W = nx + 1, map = new Int32Array(W * (nz + 1)).fill(-1), D = new Float32Array(W * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) D[j * W + i] = depth(x0 + i * s, z0 + j * s);
    const vid = (i, j) => { const k = j * W + i; if (map[k] < 0) { const x = x0 + i * s, z = z0 + j * s; map[k] = M.v(x, y, z, 0, 1, 0, [1, 1, 1], 1, D[k], x, z, 0); } return map[k]; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * W + i;
      if (Math.max(D[k], D[k + 1], D[k + W], D[k + W + 1]) <= -0.3) continue;
      const a = vid(i, j), b = vid(i + 1, j), c = vid(i + 1, j + 1), e = vid(i, j + 1); M.tri(a, c, b); M.tri(a, e, c);
    }
  }
  /** A falling ribbon facing (dx,dz). */
  fall(x, top, z, bottom, width, dx, dz, reach = 1.2) {
    const M = this.M, nu = 8, nv = 14, v0 = M.n, sx = -dz, sz = dx;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, out = Math.sqrt(v) * reach + Math.sin(u * Math.PI) * width * 0.12, wd = width * (0.8 + v * 0.5);
      M.v(x + sx * (u - 0.5) * wd + dx * out, lerp(top, bottom, v), z + sz * (u - 0.5) * wd + dz * out, dx, 0, dz, [1, 1, 1], 1, (1 - Math.abs(u - 0.5) * 2) * 1.5, u * width, v * (top - bottom), 1);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = v0 + j * (nu + 1) + i; M.quad(q, q + 1, q + nu + 2, q + nu + 1); }
  }
  build(U) {
    const m = new THREE.Mesh(this.M.geometry(), shader({
      uniforms: { ...U, uFloor: { value: caveTextures().floor } }, side: THREE.DoubleSide,
      vertexShader: LOWER_GLSL + /* glsl */`attribute vec4 aD; varying vec4 vD; varying vec3 vW;
        void main(){ vD = aD; vec3 p = position; if (aD.w > .5) p = vrSink(p, vrLower(vec3(p.xz,0.))); vW = p; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uFloor; uniform float uVrHeat; varying vec4 vD; varying vec3 vW;
        void main(){
          float fall = vD.w, dep = vD.x;
          vec2 p = vD.yz;
          vec2 fl = fall > .5 ? vec2(0., -uTime*1.6) : vec2(uTime*.18, uTime*.11);
          vec2 q = fall > .5 ? vec2(p.x*1.4, p.y*.35)+fl : p+fl;
          float n1 = texture2D(uNoise, q*.07).r, n2 = texture2D(uNoise, q*.19+vec2(uTime*.01,-uTime*.013)).g;
          vec4 F = texture2D(uFloor, (q + (n1-.5)*1.5)/7.);
          float shore = smoothstep(0., 2.2, dep+(n2-.5)*.8);
          float crust = smoothstep(.06, .22, F.a)*smoothstep(.42,.55,n1*.7+F.b*.4-.05)*shore*(1.-fall)*(1.-uVrHeat*.6);
          float hot = clamp(.3 + (n2-.5)*1.3 + (1.-shore)*.3 + fall*.1 + uVrHeat*.2, 0., 1.);
          vec3 c = mix(vec3(.85,.1,.02), vec3(1.7,.42,.04), smoothstep(.2,.45,hot));
          c = mix(c, vec3(2.4,1.15,.2), smoothstep(.66,.82,hot));
          c *= .9+.1*sin(uTime*1.8+n1*10.);
          vec3 rock = vec3(.09,.035,.03)*(.6+F.b) + vec3(.5,.08,.01)*(1.-smoothstep(.1,.6,F.a));
          c = mix(c, rock, crust);
          if (fall > .5 && dep+(n2-.5)*.5 < .12) discard;
          gl_FragColor = vec4(hdDim(mix(c, hdFog(c,vW), .5)), 1.);
        }`,
    }));
    return m;
  }
}

/** Hanging League banners, merged into one mesh. */
export class Banners {
  constructor() { this.P = []; this.N = []; this.T = []; this.B = []; this.A = []; this.C = []; this.I = []; this.R = rng(12); }
  /** Hangs from top centre (x,y,z), facing ry. style 0 sun crest, 1 chevrons, 2 tattered. */
  add(x, y, z, ry, w, h, col, style = 0, anchor) {
    const nu = 6, nv = 10, base = this.P.length / 3, c = Math.cos(ry), s = Math.sin(ry), ph = this.R() * 6.28, k = rgb(col), a = anchor || [x, z, 0];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, lx = (u - 0.5) * w;
      this.P.push(x + lx * c, y - v * h, z - lx * s); this.N.push(s, 0, c); this.T.push(u, v);
      this.B.push(ph, style, h / w, h * 0.06); this.A.push(...a); this.C.push(...k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = base + j * (nu + 1) + i; this.I.push(q, q + nu + 1, q + nu + 2, q, q + nu + 2, q + 1); }
  }
  build(mat) {
    const g = new THREE.BufferGeometry();
    for (const [k, arr, s] of [['position', this.P, 3], ['normal', this.N, 3], ['uv', this.T, 2], ['aB', this.B, 4], ['aA', this.A, 3], ['color', this.C, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(arr, s));
    g.setIndex(this.I); g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }
}

/** Daylight seen through a cave mouth. uv runs 0..1 across the opening. */
export function daylight(geo, warm = 0) {
  return new THREE.Mesh(geo, shader({
    uniforms: { uWarm: { value: warm } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vQ; varying vec3 vW; void main(){ vQ = uv; vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: /* glsl */`
      uniform float uWarm; varying vec2 vQ; varying vec3 vW;
      void main(){
        vec3 V = normalize(vW-cameraPosition);
        vec2 q = vec2(vQ.x*2.-1. + V.x*sign(V.z+1e-4)*.5, vQ.y);
        float n = texture2D(uNoise, vec2(q.x*.6,.2)).r;
        vec3 sky = mix(vec3(1.25,1.1,.9), mix(vec3(.35,.7,1.25), vec3(1.3,.85,.5), uWarm), smoothstep(.4,.95,q.y));
        float cl = smoothstep(.55,.7,texture2D(uNoise, q*vec2(.5,1.2)+vec2(uTime*.006,0.)).g)*smoothstep(.45,.6,q.y);
        vec3 c = mix(sky, vec3(1.35,1.3,1.25), cl*.6);
        float h1 = .5+.08*sin(q.x*3.+1.)+.08*n, h2 = .36+.05*sin(q.x*5.+3.)+.1*texture2D(uNoise, vec2(q.x*1.4,.7)).r;
        c = mix(c, mix(vec3(.45,.6,.9), vec3(1.2,.85,.7), uWarm), 1.-smoothstep(h1,h1+.015,q.y));
        c = mix(c, mix(vec3(.25,.5,.25)*(.85+.3*n), vec3(.95,.65,.5), uWarm), 1.-smoothstep(h2,h2+.015,q.y));
        float road = 1.-smoothstep(.0,.05,abs(q.x)-(h2-q.y)*1.3);
        c = mix(c, vec3(.95,.8,.6), road*step(q.y,h2)*.85);
        float glow = 1.-smoothstep(0.,1.1,length(vec2(vQ.x*2.-1., (vQ.y-.5)*1.6)));
        c = mix(c, vec3(1.5,1.3,1.), .12+.25*glow+uWarm*.2);
        c = mix(vec3(.55,.45,.35), c, smoothstep(.03,.2,vQ.y+uWarm));
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  }));
}
