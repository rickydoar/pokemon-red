import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { makeFlames, makeHalos, makeSparks, makeShafts } from '../../rock/fx.js';
import { count, Q } from './mat.js';

// GPU-animated effects for the League arenas. Each is a single draw call.

export { makeHalos, makeSparks, makeShafts };
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true };

function quads(n, sizes, fill) {
  const pos = new Float32Array(n * 12), corner = new Float32Array(n * 8), idx = new Uint32Array(n * 6);
  const A = Object.fromEntries(Object.entries(sizes).map(([k, s]) => [k, new Float32Array(n * 4 * s)]));
  for (let q = 0; q < n; q++) {
    const d = fill(q);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c, k) => {
      const v = q * 4 + k; pos.set(d.p, v * 3); corner.set(c, v * 2);
      for (const a in sizes) A[a].set(d[a], v * sizes[a]);
    });
    idx.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aQ', new THREE.BufferAttribute(corner, 2));
  for (const a in sizes) g.setAttribute(a, new THREE.BufferAttribute(A[a], sizes[a]));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
export function fxMesh(g, m, order = 6, name = 'fx') { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; o.userData.noReflect = true; return o; }
const v3 = (c) => `vec3(${c.map((v) => v.toFixed(3)).join(',')})`;

/** The shared stylized flame, optionally recoloured: [outer, mid, core]. */
export function flames(list, F, pal) {
  const m = makeFlames(list, F);
  if (pal) m.material.fragmentShader = m.material.fragmentShader
    .replace('vec3(1.15,.13,.01)', v3(pal[0])).replace('vec3(1.7,.5,.02)', v3(pal[1])).replace('vec3(2.3,1.35,.25)', v3(pal[2]));
  m.material.forceSinglePass = true; m.name = 'flames';
  return m;
}
export const quiet = (m, name = 'fx') => { m.userData.noReflect = true; m.name = name; m.material.forceSinglePass = true; return m; };

/** Collects fires, their light and their glow while an arena is laid out. */
export class Fires {
  constructor(o = {}) { this.list = []; this.lights = []; this.halos = []; this.o = o; }
  add(f, glowK = 1) {
    this.list.push(f);
    this.lights.push({ x: f.x, y: f.y + 0.3 * f.s, z: f.z, r: (this.o.reach || 6) * f.s, i: (this.o.power || 0.9) * glowK });
    const c = this.o.halo || [0.35, 0.14, 0.03];
    this.halos.push({ x: f.x, y: f.y + 1.0 * f.s, z: f.z, r: 2.8 * f.s, c: c.map((v) => v * glowK), push: 1.2 * f.s });
    return f;
  }
  build(S, F) {
    if (!this.list.length) return;
    S.add(flames(this.list, F, this.o.pal));
    S.add(quiet(makeSparks(this.list, { per: this.o.per || 8, rise: 5, size: 0.06, drift: 1.5, col: this.o.spark || [3, 1.1, 0.25] }), 'sparks'));
  }
}

/** Firework shells bursting over the stadium. sites: [[x,y,z,r]]. */
export function fireworks(sites, F, cols) {
  const R = rng(808), per = count(70, 30), trail = Q < 0.6 ? 2 : 3;
  const shells = sites.map((s, i) => ({ s, ph: i / sites.length + R() * 0.05, per: 5.5 + (i % 3) * 0.9, c: cols[i % cols.length], c2: cols[(i + 2) % cols.length], kind: i % 3 }));
  const g = quads(shells.length * per * trail, { aD: 4, aE: 4, aC: 3 }, (q) => {
    const sh = shells[Math.floor(q / (per * trail))], j = Math.floor(q / trail) % per, t = q % trail;
    const y = 1 - (2 * (j + 0.5)) / per, rr = Math.sqrt(1 - y * y), a = j * 2.39996;
    let d = [Math.cos(a) * rr, y, Math.sin(a) * rr];
    if (sh.kind === 2) { const b = (j / per) * 6.283; d = [Math.cos(b) * 0.8, Math.sin(b), Math.cos(b) * 0.6]; }
    const sp = sh.kind === 1 && j % 3 === 0 ? 0.55 : 0.92 + ((j * 0.618) % 1) * 0.12;
    return { p: sh.s.slice(0, 3), aD: [...d.map((v) => v * sp * sh.s[3]), t], aE: [sh.ph, sh.per, (j * 0.37) % 1, Math.floor(q / (per * trail))], aC: sh.kind === 1 && j % 3 === 0 ? sh.c2 : sh.c };
  });
  const m = shader({
    ...ADD, uniforms: { uExcite: F.uExcite },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD; attribute vec4 aE; attribute vec3 aC; uniform float uExcite; varying vec2 vQ; varying vec3 vC;
      void main(){
        float cyc = uTime/aE.y + aE.x*3.;
        float k = fract(cyc)*aE.y/2.6;
        float gen = floor(cyc);
        float on = step(hdHash(vec2(gen, aE.w)), .7 + uExcite*.5);
        vec3 jit = (vec3(hdHash(vec2(gen,aE.w+3.)), hdHash(vec2(gen,aE.w+7.)), hdHash(vec2(gen,aE.w+11.)))-.5)*vec3(30.,10.,30.);
        float t = max(k - aD.w*.035, 0.);
        float e = 1.-exp(-t*4.5);
        float rad = length(aD.xyz);
        vec3 c = position + jit + aD.xyz*e; c.y -= t*t*rad*.35;
        vec4 mv = viewMatrix*vec4(c,1.);
        float sz = rad*.045*(1.-aD.w*.25)*(1.-k*.5);
        mv.xy += aQ*max(sz, -mv.z*.0022);
        float tw = k > .5 ? .5+.5*sin(uTime*30.+aE.z*90.) : 1.;
        float a = on*step(k,1.)*(1.-smoothstep(.45,1.,k))*(1.-aD.w*.3)*tw;
        vC = mix(vec3(1.5,1.3,1.), aC*2.6, smoothstep(0.,.25,k))*a*(1.-uDim*.6);
        vQ = aQ;
        gl_Position = a > .001 ? projectionMatrix*mv : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*r*r*1.5, 1.); }',
  });
  return fxMesh(g, m, 8, 'fireworks');
}

/** Sweeping searchlight beams. list: [{p, dir, len, w, c, sweep}] */
export function searchlights(list, F) {
  const R = rng(55);
  const g = quads(list.length, { aD: 4, aE: 4, aC: 3 }, (i) => { const s = list[i]; return { p: s.p, aD: [...s.dir, s.len], aE: [s.w, R() * 6.28, s.sweep ?? 0.35, 0.3 + R() * 0.3], aC: s.c }; });
  const m = shader({
    ...ADD, uniforms: { uExcite: F.uExcite },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD; attribute vec4 aE; attribute vec3 aC; uniform float uExcite; varying vec2 vQ; varying vec3 vC;
      void main(){
        float t = aQ.y*.5+.5, ph = uTime*aE.w + aE.y;
        vec3 ax = normalize(aD.xyz + vec3(sin(ph), 0., cos(ph*.8))*aE.z);
        vec3 c = position + ax*aD.w*t;
        vec3 toC = normalize(cameraPosition-c);
        vec3 sd = normalize(cross(ax,toC)+1e-5);
        vQ = vec2(aQ.x,t); vC = aC*(1.+uExcite)*(1.-uDim);
        gl_Position = projectionMatrix*viewMatrix*vec4(c + sd*aQ.x*mix(aE.x*.12, aE.x, t),1.);
      }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float e = max(1.-abs(vQ.x),0.); float a = e*e*(1.-vQ.y)*(1.-vQ.y)*smoothstep(0.,.04,vQ.y); gl_FragColor = vec4(vC*a,1.); }',
  });
  return fxMesh(g, m, 9, 'searchlights');
}

/** Confetti drifting down in a ring around the court. */
export function confetti(n, cols, { r0 = 12, r1 = 34, top = 26, size = 0.13 } = {}, F) {
  const R = rng(404);
  const g = quads(count(n, 20), { aD: 4, aC: 3 }, () => {
    const a = R() * 6.283, r = r0 + (r1 - r0) * Math.sqrt(R());
    return { p: [Math.cos(a) * r, R() * top, Math.sin(a) * r], aD: [R(), 0.6 + R() * 0.8, size * (0.7 + R() * 0.6), R() * 6.28], aC: cols[Math.floor(R() * cols.length)] };
  });
  const m = shader({
    side: THREE.DoubleSide, uniforms: { uTop: { value: top }, uExcite: F.uExcite },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD; attribute vec3 aC; uniform float uTop; uniform float uExcite; varying vec3 vC; varying vec3 vW;
      void main(){
        float t = uTime*aD.y;
        vec3 c = position;
        c.y = mod(c.y - t*1.3, uTop);
        c.x += sin(t*.9+aD.w)*1.4; c.z += cos(t*.7+aD.w*1.3)*1.4;
        float a = t*4.+aD.w, b = t*2.6+aD.x*9.;
        float show = max(step(aD.x,.45), smoothstep(aD.x-.4, aD.x-.2, uExcite));
        float edge = smoothstep(0.,1.5,c.y)*smoothstep(uTop,uTop-3.,c.y)*smoothstep(4.,8.,length(c-cameraPosition))*show;
        vec3 o = vec3(aQ.x*aD.z, aQ.y*aD.z*.6, 0.)*edge;
        o.yz = mat2(cos(a),sin(a),-sin(a),cos(a))*o.yz; o.xz = mat2(cos(b),sin(b),-sin(b),cos(b))*o.xz;
        float gl = pow(max(sin(a*1.3+b),0.),12.);
        vW = c+o; vC = aC*(uAmbSky*1.4 + uSunCol*(.5+.5*sin(a))) + aC*gl*2.5;
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: 'varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(vC,vW)),1.); }',
  });
  return fxMesh(g, m, 0, 'confetti');
}

/** Camera flashes and twinkles. list of [x,y,z]. */
export function twinkles(list, F, { col = [2.5, 2.5, 3], size = 0.5, rate = 0.25, duty = 0.04 } = {}) {
  const R = rng(list.length + 9);
  const g = quads(list.length, { aD: 4 }, (i) => ({ p: list[i].slice(0, 3), aD: [R(), rate * (0.6 + R() * 0.8), size * (list[i][3] || 1), R()] }));
  const m = shader({
    ...ADD, uniforms: { uC: { value: new THREE.Vector3(...col) }, uDuty: { value: duty }, uExcite: F.uExcite },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD; uniform float uDuty; uniform float uExcite; varying vec2 vQ; varying float vA;
      void main(){
        float k = fract(uTime*aD.y + aD.x)/ (uDuty*(1.+uExcite*2.));
        vA = k < 1. ? sin(k*3.14159) : 0.;
        vec4 mv = viewMatrix*vec4(position,1.);
        mv.xy += aQ*max(aD.z, -mv.z*.006)*vA; vQ = aQ;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `uniform vec3 uC; varying vec2 vQ; varying float vA; void main(){
      vec2 p = abs(vQ); float r = length(vQ);
      float s = max(max(1.-p.x*8.-p.y, 0.), max(1.-p.y*8.-p.x, 0.)) + pow(max(1.-r,0.),3.);
      gl_FragColor = vec4(uC*s*vA*(1.-uDim*.7),1.); }`,
  });
  return fxMesh(g, m, 8, 'twinkles');
}

/** Glowing gateways and stained glass, merged. */
export class Glass {
  constructor() { this.P = []; this.T = []; this.G = []; this.C = []; this.I = []; }
  /** kind 0: arched stained window, 1: rose, 2: portal of light. */
  grid(nu, nv, kind, gain, aspect, col, f) {
    const b = this.P.length / 3, c = new THREE.Color(col), seed = (b * 0.618) % 7;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [p, u, v] = f(i / nu, j / nv);
      this.P.push(...p); this.T.push(u, v); this.G.push(kind, gain, aspect, seed); this.C.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; this.I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
  }
  /** Arched pane in kit K's current frame, base at (x,y,z). */
  arch(K, x, y, z, w, h, kind = 0, gain = 1, col = 0x6a60ff) {
    const r = w / 2;
    this.grid(6, 16, kind, gain, h / w, col, (u, v) => {
      const yy = v * h, hw = yy > h - r ? Math.sqrt(Math.max(0, r * r - (yy - (h - r)) ** 2)) : r;
      const xx = (u * 2 - 1) * hw;
      return [K.world(x + xx, y + yy, z).toArray(), xx / w, yy / w];
    });
  }
  rose(K, x, y, z, r, gain = 1, col = 0x6a60ff) {
    this.grid(32, 3, 1, gain, 1, col, (u, v) => { const a = u * Math.PI * 2, px = Math.cos(a) * v, py = Math.sin(a) * v; return [K.world(x + px * r, y + py * r, z).toArray(), px, py]; });
  }
  build(F) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(this.T, 2));
    g.setAttribute('aG', new THREE.Float32BufferAttribute(this.G, 4)); g.setAttribute('aC', new THREE.Float32BufferAttribute(this.C, 3));
    g.setIndex(this.I); g.computeBoundingSphere();
    const m = shader({
      side: THREE.DoubleSide, uniforms: { uExcite: F.uExcite },
      vertexShader: 'attribute vec2 aU; attribute vec4 aG; attribute vec3 aC; varying vec2 vU; varying vec4 vG; varying vec3 vC; varying vec3 vW; void main(){ vU=aU; vG=aG; vC=aC; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: /* glsl */`
        uniform float uExcite; varying vec2 vU; varying vec4 vG; varying vec3 vC; varying vec3 vW;
        float st4(vec2 p, float r){ p=abs(p)/r; return (pow(p.x,.6)+pow(p.y,.6)); }
        void main(){
          float kind = floor(vG.x+.5), asp = vG.z, sd = vG.w;
          vec3 gold = vec3(1.,.62,.18), c;
          float shimmer = .85+.3*texture2D(uNoise, vU*.4+vec2(sd, uTime*.02)).r;
          if (kind < .5) {
            vec2 q = vec2(vU.x, vU.y)*vec2(5.,3.5);
            vec2 d = vec2(q.x+q.y, q.x-q.y), id = floor(d), f = fract(d);
            float h = hdHash(id+floor(sd*10.));
            float w = fwidth(d.x)+.01;
            float lead = 1.-smoothstep(.04,.04+w*1.5,min(min(f.x,1.-f.x),min(f.y,1.-f.y)));
            lead *= 1.-smoothstep(.2,.6,w);
            float t = vU.y/asp;
            c = mix(vC*1.3, vC*.45, t)*(.65+.7*h);
            c = mix(c, vec3(.9,.3,.8)*(.7+.5*h), step(.86,h)*.7);
            // border and central medallion
            float hw = vU.y > asp-.5 ? sqrt(max(.25-(vU.y-asp+.5)*(vU.y-asp+.5),0.)) : .5;
            float ed = min(hw-abs(vU.x), vU.y);
            c = mix(c, gold*(.6+.4*h), step(ed,.06));
            vec2 m = vU-vec2(0., asp-.5); float mr = length(m);
            if (mr < .3) { float s = st4(m,.27); c = s < 1. ? gold*1.5 : vC*1.6; lead *= step(1.,s); }
            lead = max(lead, 1.-smoothstep(.01,.02,abs(mr-.3)));
            lead = max(lead, 1.-smoothstep(.008,.016,abs(ed-.06)));
            vec2 m2 = vec2(vU.x, mod(vU.y,.8)-.4);
            if (vU.y < asp-.9) c = mix(c, gold*1.3, step(st4(m2,.16),1.));
            c = mix(c*shimmer, vec3(.05,.04,.1), lead*.85);
          } else if (kind < 1.5) {
            float r = length(vU), an = atan(vU.y,vU.x)/6.2832+.5;
            float ring = floor(r*4.), n = 8.+ring*4.;
            vec2 g = vec2(an*n+ring*.5, r*4.), f = fract(g);
            float hh = hdHash(vec2(mod(floor(g.x),n),ring)), alt = mod(floor(g.x),2.);
            vec3 pal = ring < 1. ? gold : ring < 2. ? (alt<.5 ? vC*1.4 : vec3(.3,.6,1.)) : ring < 3. ? (alt<.5 ? vC : gold*.9) : (alt<.5 ? vec3(.7,.25,.9) : vC*.9);
            c = pal*(.6+.7*(1.-abs(f.y-.5)*2.))*(.85+.25*sin(uTime*.8+hh*20.+an*12.));
            c += vec3(1.,.85,.6)*pow(max(0.,1.-r),2.)*.7;
            float w = fwidth(r)*4.+.01;
            float lead = max(1.-smoothstep(.04,.04+w*2.,(.5-abs(f.x-.5))*max(r,.2)*2.5), 1.-smoothstep(.03,.03+w,min(f.y,1.-f.y)));
            lead = max(lead,(1.-smoothstep(.03,.06+w,abs(length((f-.5)*vec2(1.3,1.))-.3)))*.6);
            c = mix(c, vec3(.12,.08,.06), lead*.85);
          } else {
            vec2 p = vec2(vU.x*2., (vU.y/asp-.35)*asp*1.4);
            float r = length(p*vec2(1.,.8)), an = atan(p.y,p.x);
            float rays = texture2D(uNoise, vec2(an*.8, uTime*.03+sd)).r;
            float rays2 = texture2D(uNoise, vec2(an*2.1+3., -uTime*.05)).g;
            float core = exp(-r*1.6);
            c = vC*(.35+.9*core) + mix(vC, vec3(1.,.9,.75), .6)*(core*1.6 + smoothstep(.45,.8,rays*.6+rays2*.5)*.6*exp(-r*.9));
            c *= 1.+uExcite*.5;
          }
          gl_FragColor = vec4(hdDim(hdFog(c*vG.y, vW)),1.);
        }`,
    });
    const o = new THREE.Mesh(g, m); o.name = 'glass'; return o;
  }
}
