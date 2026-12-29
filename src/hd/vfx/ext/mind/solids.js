import * as THREE from 'three';
import { GEO } from '../../geo.js';
import { defMat, spawn } from './core.js';

// uA: mode, p1, p2, p3
export const M = { gem: 0, moon: 1, shell: 2, hoop: 3, fang: 4, gum: 5, orb: 6, column: 7 };

const VS = /* glsl */`
void main(){
  vec3 p = position; vUv = uv; vO = position;
  int m = int(uA.x+.5); float T = uEro.z;
  if (m==2) { // wobbling shell
    float w = sin(p.x*4.+T*11.)*sin(p.y*4.-T*9.)+sin(p.z*5.+T*13.)*.6;
    p += normal*w*uA.y;
  } else if (m==3) { // hoop: modulate around the ring
    float an = uv.y*6.28318;
    float w = uA.w>0. ? (abs(fract(uv.y*uA.z)-.5)*2.-.5)*2. : sin(an*uA.z+T*12.);
    p.xy *= 1.+w*uA.y;
  }
  vW = (modelMatrix*vec4(p,1.)).xyz; vN = mat3(modelMatrix)*normal;
  gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const FS = /* glsl */`
void main(){
  int m = int(uA.x+.5); float T = uEro.z; float I = uEro.w;
  vec3 V = snorm(cameraPosition-vW); vec3 N = snorm(vN);
  if (dot(N,V)<0.) N = -N;
  float ndv = clamp(dot(N,V),0.,1.); float fr = 1.-ndv;
  vec3 vn = (viewMatrix*vec4(N,0.)).xyz;
  vec3 L = normalize(vec3(-.45,.7,.55));
  float lit = dot(vn,L);
  vec3 c = uC1; float a = 1.; vec3 g = vec3(0.);
  if (uEro.x>0.) {
    float n = texture2D(uTex, vO.xy*.6+vO.z*.37).r;
    float f = n*.8+.15-uEro.x*1.05;
    if (f<0.) discard;
    g += uC2*(1.-smoothstep(0.,.08,f))*1.5;
  }
  if (m==0) { // faceted candy gem
    c = mix(uC0, uC1, aa(-.1,lit)); c = mix(c, uC2, aa(.55,lit)); c = mix(c, uC3, aa(.86,lit));
    float sweep = aa(.0, .08-abs(vO.x+vO.y*.6-sin(T*5.)*1.4));
    c = mix(c, uC3, sweep*.6);
    g += c*I*(.25+.3*sweep);
  } else if (m==1) { // moon
    vec3 o = normalize(vO);
    vec2 q = vec2(atan(o.z,o.x+1e-6)/TAU, acos(clamp(o.y,-1.,1.))/PI);
    vec4 n = texture2D(uTex, q*vec2(2.,1.));
    vec4 n2 = texture2D(uTex, q*vec2(3.,1.5)+.3);
    float maria = aa(.56, n.r);
    float crater = aa(.62, n2.a)*(1.-aa(.8,n2.a));
    float l = dot(vn, normalize(vec3(-.5,.45,.75)));
    c = mix(uC3, uC2, maria*.75);
    c = mix(c, uC2*.85, crater*.5);
    c = mix(c, mix(uC1,uC2,.4), 1.-smoothstep(.0,.25,l));
    c = mix(c, uC3*1.2, smoothstep(.55,.85,fr));
    c *= 1.15;
    g += (uC2*.25 + uC3*smoothstep(.5,.9,fr)*.8)*I + uC3*uA.y;
  } else if (m==2) { // psychic shell with travelling bands
    float n = texture2D(uTex, vUv*vec2(2.,1.)+vec2(T*.3,T*.2)).r;
    float band = sin(vO.y*9.-T*14.+n*4.);
    float b = aa(.75, band);
    float rim = aa(.6, fr+(n-.5)*.3);
    c = mix(uC1, uC2, max(rim,b*.6)); c = mix(c,uC3,aa(.85,fr)*.7);
    a = .1 + fr*fr*.45 + rim*.35 + b*.25;
    g += uC1*(rim*.7+b*.4+fr*.3)*I;
  } else if (m==3) { // hoop. uB.x hue (>0 prism)
    vec3 base = uB.x>0. ? prism(uB.x) : uC1;
    float dash = .75+.25*sin(vUv.y*TAU*3.-T*10.);
    c = mix(base, uC3, aa(.55,ndv)*.7);
    g += base*I*.7*dash; a = .95;
  } else if (m==4) { // fang: uv.y 0 root -> 1 tip
    c = mix(uC1, uC2, aa(.12, vUv.y+(lit*.15)));
    c = mix(c, uC3, aa(.35, vUv.y*.6+lit*.6));
    c = mix(c, uC0, aa(.72,fr)*.8);
    g += uC2*I*.25*vUv.y;
  } else if (m==5) { // spectral gum
    float n = texture2D(uTex, vec2(vUv.x*2., vUv.y*.5-T*.8)).r;
    c = mix(uC0, uC1, aa(.5, n+fr*.4)); c = mix(c, uC2, aa(.7, fr+(n-.5)*.4));
    g += uC1*(.2+fr*.8)*I; a = .95;
  } else if (m==6) { // swirling energy orb
    vec4 n = texture2D(uTex, vUv*vec2(2.,1.)+vec2(T*.8,-T*.5));
    vec4 n2 = texture2D(uTex, vUv*vec2(1.,1.)+vec2(-T*.5,T*.3)+(n.r-.5)*.2);
    float k = ndv*1.05 + (n.r-.5)*.6 + (n2.b-.5)*.4;
    c = ramp4(k, uC0, uC1, uC2, uC3);
    c = mix(c, uC2, aa(.78,fr));
    g += c*I*(.2+.5*ndv);
  } else { // light column
    float n = texture2D(uTex, vec2(vUv.x*2., vUv.y*.4-T*.8)).b;
    float fade = smoothstep(0.,.05,vUv.y)*(1.-smoothstep(.3,1.,vUv.y));
    float s = ndv*ndv;
    float st = aa(.6,n);
    c = mix(uC1,uC3,st*.6); a = (s*.25+st*.2)*fade*s;
    g += uC2*(s*.35+st*.35)*fade*s*I;
  }
  float o = uEro.y;
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('solid', VS, FS, { depthWrite: true, side: THREE.FrontSide });
defMat('glass', VS, FS, { depthWrite: false, side: THREE.FrontSide });

const cache = {};
const once = (k, f) => (cache[k] ||= f());

function grid(nu, nv, fn, flip = false) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...fn(u, v)); uv.push(u, v); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
function merge(list) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  for (const g of list) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (const i of g.index.array) idx.push(i + off); off += g.attributes.position.count; g.dispose(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

// Chunky bevelled five-point star in XY.
export const starGeo = () => once('star', () => {
  const pos = []; const P = (i, r, z) => { const a = Math.PI / 2 + (i / 10) * Math.PI * 2, rr = (i % 2 ? 0.5 : 1) * r; return [Math.cos(a) * rr, Math.sin(a) * rr, z]; };
  for (const s of [1, -1]) for (let i = 0; i < 10; i++) {
    const tri = (a, b, c) => (s > 0 ? pos.push(...a, ...b, ...c) : pos.push(...a, ...c, ...b));
    const C = [0, 0, 0.42 * s], a = P(i, 0.78, 0.16 * s), b = P(i + 1, 0.78, 0.16 * s), a2 = P(i, 1, 0), b2 = P(i + 1, 1, 0);
    tri(C, a, b); tri(a, a2, b2); tri(a, b2, b);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.computeVertexNormals(); return g;
});

// Upper jaw in XY, teeth pointing down toward y=0, bowed toward +Z.
const jawY = (x) => 0.42 - 0.3 * x * x;
const jawZ = (x) => 0.35 * (1 - x * x);
export const gumGeo = () => once('gum', () => grid(12, 32, (u, v) => {
  const x = (v * 2 - 1) * 1.12, th = 0.15 * Math.pow(Math.max(0, Math.sin(Math.PI * v)), 0.6) + 0.002, a = u * Math.PI * 2;
  return [x, jawY(x) + 0.06 + Math.cos(a) * th, jawZ(x) + Math.sin(a) * th * 1.2];
}, false));
export const teethGeo = (lower = false) => once('teeth' + lower, () => {
  const spec = lower ? [[0.13, 0.3, 0.12], [0.4, 0.36, 0.13], [0.68, 0.52, 0.14], [0.92, 0.26, 0.1]] : [[0.14, 0.34, 0.13], [0.46, 0.72, 0.17], [0.78, 0.36, 0.12]];
  const list = [];
  for (const [x0, L, w] of spec) for (const s of [-1, 1]) {
    const x = x0 * s, y = jawY(x) + 0.05, z = jawZ(x);
    list.push(grid(12, 10, (u, v) => {
      const a = u * Math.PI * 2, r = w * Math.pow(1 - v, 0.75) + 0.002;
      const bend = -s * v * v * L * 0.22;
      return [x + bend + Math.cos(a) * r, y - v * L, z + Math.sin(a) * r * 0.8 + v * 0.05];
    }));
  }
  return merge(list);
});

export const solid = (S, mode, geo, o = {}) => spawn(S, mode === M.shell || mode === M.column || mode === M.hoop ? 'glass' : 'solid', geo, { ...o, a: [mode, o.x || 0, o.y || 0, o.z || 0] });
export const hoop = (S, o = {}) => solid(S, M.hoop, GEO.torus(o.th || 0.05), { order: 15, side: THREE.DoubleSide, ...o, b: [o.hue || 0, 0, 0, 0] });
export const shell = (S, o = {}) => solid(S, M.shell, GEO.sphere(), { order: 14, x: 0.05, ...o });
export const orb = (S, o = {}) => solid(S, M.orb, GEO.sphere(), o);
export const column = (S, o = {}) => solid(S, M.column, GEO.cyl(o.top || 1), { order: 9, side: THREE.DoubleSide, ...o });
