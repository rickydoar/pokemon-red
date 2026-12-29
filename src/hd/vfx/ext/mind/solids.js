import * as THREE from 'three';
import { GEO } from '../../geo.js';
import { V, seg, ease } from '../../stage.js';
import { defMat, spawn } from './core.js';

// uA: mode, p1, p2, p3
export const M = { gem: 0, moon: 1, shell: 2, hoop: 3, orb: 6, column: 7, petal: 8 };

const VS = /* glsl */`
void main(){
  vec3 p = position; vUv = uv; vO = position;
  int m = int(uA.x+.5); float T = uEro.z;
  if (m==2) {
    float w = sin(p.x*4.+T*10.)*sin(p.y*4.-T*8.)+sin(p.z*5.+T*12.)*.6;
    p += normal*w*uA.y;
  } else if (m==3) {
    p.xy *= 1.+sin(uv.y*6.28318*uA.z+T*12.)*uA.y;
  } else if (m==8) { // lotus petals unfold: uA.y 0 closed .. 1 open
    float an = atan(p.z, p.x+1e-6); float rr = length(p.xz);
    float o = uA.y; float v = uv.y;
    float r2 = mix(rr*.35 + .25*sin(v*3.14159), rr, o);
    p = vec3(cos(an)*r2, p.y*mix(1.25,1.,o), sin(an)*r2);
    // petals facing the camera lie flatter so the fighter inside stays visible
    vec3 ctr = modelMatrix[3].xyz; vec2 toC = normalize(cameraPosition.xz-ctr.xz+1e-4);
    vec2 wd = normalize((mat3(modelMatrix)*vec3(cos(an),0.,sin(an))).xz+1e-4);
    float near = smoothstep(.1,.9,dot(wd,toC))*uA.z;
    p.y *= 1.-near*.6; vO = vec3(near, 0., 0.);
  }
  vW = (modelMatrix*vec4(p,1.)).xyz; vN = mat3(modelMatrix)*normal;
  gl_Position = project(vW);
}`;
const FS = /* glsl */`
void main(){
  int m = int(uA.x+.5); float T = uEro.z; float I = uEro.w;
  vec3 V = snorm(cameraPosition-vW); vec3 N = snorm(vN);
  if (dot(N,V)<0.) N = -N;
  float ndv = clamp(dot(N,V),0.,1.); float fr = 1.-ndv;
  vec3 vn = (viewMatrix*vec4(N,0.)).xyz;
  float lit = dot(vn,normalize(vec3(-.45,.7,.55)));
  vec3 c = uC1; float a = 1.; vec3 g = vec3(0.);
  if (uEro.x>0.) {
    float n = texture2D(uTex, vO.xy*.55+vO.z*.37).r;
    float f = n*.8+.15-uEro.x*1.05;
    if (f<0.) discard;
    g += uC2*(1.-smoothstep(0.,.1,f))*1.4;
  }
  if (m==0) { // faceted candy gem
    c = mix(uC0, uC1, aa(-.05,lit)); c = mix(c, uC2, aa(.55,lit)); c = mix(c, uC3, aa(.88,lit));
    float sweep = aa(0., .1-abs(vO.x+vO.y*.6-sin(T*5.)*1.4));
    c = mix(c, uC3, sweep*.6);
    g += c*I*(.2+.35*sweep);
  } else if (m==1) { // full moon, painted in view space so it always shows its face
    vec2 q = vn.xy;
    float n = texture2D(uTex, q*.32+vec2(.21+T*.004,.4)).r;
    float n2 = texture2D(uTex, q*.7+vec2(.6,.1)).r;
    float maria = smoothstep(.52,.6,n+(n2-.5)*.25);
    float cr = 0.;
    for (int i=0;i<6;i++){ float fi=float(i); vec2 o=(vec2(hsh(fi*3.7+1.),hsh(fi*5.3+2.))-.5)*1.2; float rr=.06+.09*hsh(fi+9.); float d=length(q-o)-rr; cr = max(cr, fill(d)*(.5+.5*fill(-(d+.03)))); }
    float l = dot(vn, normalize(vec3(-.5,.45,.74)));
    c = mix(uC3, uC2, maria*.65);
    c = mix(c, mix(uC2,uC1,.3), cr*.5);
    float shade = 1.-smoothstep(.05,.45,l);
    c = mix(c, mix(uC1,uC2,.3), shade*.8);
    c = mix(c, uC3*1.2, smoothstep(.62,.92,fr)*.7);
    g += (uC2*.1 + uC3*smoothstep(.55,.95,fr)*.6)*I;
  } else if (m==2) { // psychic shell
    float n = texture2D(uTex, vUv*vec2(2.,1.)+vec2(T*.3,T*.2)).r;
    float band = aa(.8, sin(vO.y*8.-T*12.+n*5.));
    float rim = smoothstep(.45,.8,fr+(n-.5)*.25);
    c = mix(uC1, uC2, max(rim,band*.5)); c = mix(c,uC3,aa(.82,fr)*.7);
    a = .06 + fr*fr*.5 + rim*.3 + band*.18*(.3+fr);
    g += uC1*(rim*.7+band*.3)*I;
  } else if (m==3) { // hoop. uB.x hue
    vec3 base = uB.x>0. ? spec(uB.x) : uC1;
    float dash = .7+.3*sin(vUv.y*TAU*3.-T*10.);
    c = mix(base, uC3, aa(.6,ndv)*.6);
    g += base*I*.7*dash; a = .95;
  } else if (m==6) { // swirling energy orb
    vec4 n = texture2D(uTex, vUv*vec2(2.,1.)+vec2(T*.8,-T*.5));
    vec4 n2 = texture2D(uTex, vUv+vec2(-T*.5,T*.3)+(n.r-.5)*.2);
    float k = ndv*1.05 + (n.r-.5)*.6 + (n2.b-.5)*.4;
    c = ramp4(k, uC0, uC1, uC2, uC3);
    c = mix(c, uC2, aa(.8,fr));
    g += c*I*(.2+.45*ndv);
  } else if (m==7) { // light column
    float n = texture2D(uTex, vec2(vUv.x*2., vUv.y*.35-T*.7)).b;
    float fade = smoothstep(0.,.06,vUv.y)*(1.-smoothstep(.25,1.,vUv.y));
    float s = ndv*ndv; float st = smoothstep(.55,.75,n);
    c = mix(uC1,uC3,st*.6); a = (s*.18+st*.16)*fade*s;
    g += uC2*(s*.3+st*.35)*fade*s*I;
  } else if (m==8) { // luminous petal. uv.x across, uv.y root->tip
    float x = abs(vUv.x*2.-1.);
    float hem = aa(.78, x);
    float vein = aa(0., .06-x)*(1.-vUv.y);
    c = mix(uC1, uC2, smoothstep(.15,.9,vUv.y));
    c = mix(c, uC3, max(hem,vein*.5)*.75);
    c *= gl_FrontFacing ? 1. : .85;
    float vis = smoothstep(0.,.2,vUv.y)*(1.-vO.x*.5);
    a = (.2 + .3*vUv.y + hem*.4)*vis;
    g += c*I*(.12+hem*.55+vein*.2)*vis;
  }
  float o = uEro.y;
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('solid', VS, FS, { depthWrite: true, side: THREE.FrontSide });
defMat('glass', VS, FS, { depthWrite: false, side: THREE.FrontSide });

// ---------- volumetric beam ----------
// uA: tail, head, radius, length. uB: style (0 prism, 1 palette), flare at the end, pulse, 0.
const BEAM_VS = /* glsl */`
void main(){
  float t = mix(uA.x, uA.y, uv.y); float an = uv.x*6.28318; float T = uEro.z;
  float r = uA.z*(.55+.45*smoothstep(0.,.15,t));
  r *= 1.+uB.y*smoothstep(.6,1.,t);
  r *= 1.+uB.z*sin(t*uA.w*2.2-T*30.);
  r *= smoothstep(0.,.04,uv.y)*.7+.3; r *= 1.-.6*smoothstep(.96,1.,uv.y);
  vec3 d = vec3(cos(an), sin(an), 0.);
  vec3 p = d*r + vec3(0.,0.,t*uA.w);
  vUv = vec2(uv.x, t*uA.w); vO = vec3(uv.y, t, 0.);
  vW = (modelMatrix*vec4(p,1.)).xyz; vN = mat3(modelMatrix)*d;
  gl_Position = project(vW);
}`;
const BEAM_FS = /* glsl */`
void main(){
  float T = uEro.z; float I = uEro.w;
  vec3 V = snorm(cameraPosition-vW); float ndv = abs(dot(snorm(vN),V));
  vec4 n = texture2D(uTex, vec2(vUv.x*2.+vUv.y*.05, vUv.y*.08-T*2.5));
  float f = ndv + (n.b-.5)*.45 - .12 - uEro.x;
  float cov = aa(0., f);
  float rings = fract(vUv.y*.45 - T*5. + ndv*.35);
  float band = aa(.7, rings);
  vec3 base = uB.x<.5 ? spec(vUv.y*.11 - T*1.8 + ndv*.2 + vUv.x) : uC1;
  vec3 lite = uB.x<.5 ? mix(base, vec3(1.), .35) : uC2;
  vec3 c = mix(base*.8, base, aa(.15,f));
  c = mix(c, lite, aa(.55, f+band*.2));
  c = mix(c, vec3(1.), aa(.9, f+band*.1)*.8);
  float o = uEro.y*smoothstep(0.,.03,vO.x);
  gl_FragColor = outc(c, cov*.95*o, c*cov*I*(.25+.3*ndv)*o);
}`;
defMat('beam', BEAM_VS, BEAM_FS, { side: THREE.FrontSide });

// ---------- sky backdrop dome ----------
// uA: least coverage at the horizon, star amount, coverage below the horizon, view elevation over which it fades in. uB.xyz: direction of a glow source, w strength.
const SKY_VS = /* glsl */`
void main(){ vO = position; vUv = uv; vN = normal; vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = project(vW); }`;
const SKY_FS = /* glsl */`
void main(){
  vec3 d = normalize(vO); float T = uEro.z; float h = d.y;
  vec2 q = vec2(atan(d.z,d.x+1e-6)/TAU, h);
  float n = texture2D(uTex, vec2(q.x*3.+T*.01, h*1.5)).r;
  vec3 c = mix(uC2, uC1, smoothstep(0.,.25,h+(n-.5)*.1));
  c = mix(c, uC0, smoothstep(.15,.7,h));
  float a = uEro.w*mix(uA.z, 1., smoothstep(-.1,.12,h+(n-.5)*.08));
  vec3 vd = normalize(vW-cameraPosition);
  if (uA.w>0.) a *= max(uA.x, smoothstep(-.04, uA.w, vd.y+(n-.5)*uA.w*.5));
  vec3 g = vec3(0.);
  float src = max(dot(vd, normalize(uB.xyz+vec3(0.,1e-4,0.))),0.);
  g += uC2*pow(src,8.)*.5*uB.w + uC3*pow(src,40.)*.4*uB.w;
  if (uA.y>0.) {
    vec2 sp = vec2(q.x*160., h*50.); vec2 id = floor(sp); vec2 f = fract(sp)-.5;
    float hs = hdHash(id);
    vec2 o = (vec2(hdHash(id+3.1), hdHash(id+7.7))-.5)*.6;
    float st = step(.86,hs)*(1.-smoothstep(.0,.12+(hs-.86),length(f-o)));
    st *= .6+.4*sin(T*5.+hs*90.);
    g += mix(uC3,uC2,hdHash(id+1.))*st*1.6*uA.y*smoothstep(.05,.3,h);
    float neb = texture2D(uTex, vec2(q.x*2., h*1.2+.3)).r;
    g += uC1*smoothstep(.55,.9,neb)*.25*uA.y;
  }
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('sky', SKY_VS, SKY_FS, { side: THREE.BackSide });

const cache = {};
const once = (k, f) => (cache[k] ||= f());
const TAU = Math.PI * 2;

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
  const pos = []; const P = (i, r, z) => { const a = Math.PI / 2 + (i / 10) * TAU, rr = (i % 2 ? 0.5 : 1) * r; return [Math.cos(a) * rr, Math.sin(a) * rr, z]; };
  for (const s of [1, -1]) for (let i = 0; i < 10; i++) {
    const tri = (a, b, c) => (s > 0 ? pos.push(...a, ...b, ...c) : pos.push(...a, ...c, ...b));
    const C = [0, 0, 0.42 * s], a = P(i, 0.78, 0.16 * s), b = P(i + 1, 0.78, 0.16 * s), a2 = P(i, 1, 0), b2 = P(i + 1, 1, 0);
    tri(C, a, b); tri(a, a2, b2); tri(a, b2, b);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.computeVertexNormals(); return g;
});

// Two rings of cupped lotus petals around the origin, radius ~1.
export const lotusGeo = () => once('lotus', () => {
  const list = [];
  [[10, 1.0, 0.45, 0.24, 0], [8, 0.8, 0.85, 0.21, 0.4]].forEach(([n, R, H, W, ph]) => {
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU + ph, ca = Math.cos(an), sa = Math.sin(an);
      list.push(grid(6, 12, (u, v) => {
        const s = u * 2 - 1, w = W * Math.pow(Math.sin(Math.PI * Math.min(0.999, v * 0.9 + 0.08)), 0.75);
        const rr = 0.4 + (R - 0.4) * Math.pow(v, 0.8) - s * s * 0.06 * Math.sin(Math.PI * v);
        const y = H * Math.pow(v, 1.6) + s * s * 0.08 * Math.sin(Math.PI * v);
        return [ca * rr - sa * s * w, y, sa * rr + ca * s * w];
      }));
    }
  });
  return merge(list);
});
// Lighter hoop than the shared torus: these rings are thin and often drawn in numbers.
const hoopGeo = (th) => once('hoop' + th, () => grid(6, 56, (u, v) => { const a = v * TAU, b = u * TAU, r = 1 + Math.cos(b) * th; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * th]; }));
const beamGeo = () => once('beam', () => grid(24, 48, (u, v) => [u, v, 0]));
const domeGeo = () => once('dome', () => new THREE.SphereGeometry(1, 32, 16));

const GLASS = new Set([M.shell, M.column, M.hoop, M.petal]);
export const solid = (S, mode, geo, o = {}) => spawn(S, GLASS.has(mode) ? 'glass' : 'solid', geo, { ...o, a: [mode, o.x || 0, o.y || 0, o.z || 0] });
export const hoop = (S, o = {}) => solid(S, M.hoop, hoopGeo(o.th || 0.05), { order: 15, side: THREE.DoubleSide, ...o, b: [o.hue || 0, 0, 0, 0] });
export const shell = (S, o = {}) => solid(S, M.shell, GEO.sphere(), { order: 14, x: 0.05, ...o });
export const orb = (S, o = {}) => solid(S, M.orb, GEO.sphere(), o);
export const column = (S, o = {}) => solid(S, M.column, GEO.cyl(o.top || 1), { order: 9, side: THREE.DoubleSide, ...o });

const _v = V();
// Beam mesh from a to b. Caller drives f.A (tail, head, radius).
export function beam(S, o = {}) {
  const f = spawn(S, 'beam', beamGeo(), { order: 12, ...o, a: [0, 0.001, o.r || 0.3, 1], b: [o.style || 0, o.flare ?? 0.4, o.pulse ?? 0.1, 0], fn: null });
  f.span = (a, b) => { f.mesh.position.copy(a); f.mesh.lookAt(_v.copy(b)); f.A.w = Math.max(0.1, a.distanceTo(b)); };
  f.fn = o.fn; f.fn?.(f, 0, 0); return f;
}
export function lightColumn(S, p, r, h, life, o = {}) {
  return column(S, { glow: 1, ...o, life, fn: (f, k) => { f.mesh.position.set(p.x, p.y, p.z); const e = ease.out(seg(k, 0, 0.2)), rr = r * (0.5 + 0.5 * e) * (1 - k * 0.4); f.mesh.scale.set(rr, h * (0.4 + 0.6 * e), rr); f.op = (o.op ?? 1) * (1 - seg(k, 0.45, 1)); } });
}
export function lotus(S, p, r, h, life, o = {}) {
  return solid(S, M.petal, lotusGeo(), { order: 12, side: THREE.DoubleSide, y: 1, ...o, life, fn: (f, k) => {
    f.mesh.position.set(p.x, Math.max(0.05, p.y), p.z); const e = ease.back(seg(k, 0, 0.4));
    f.mesh.scale.set(r, h * (0.3 + 0.7 * ease.out(seg(k, 0, 0.3))), r); f.mesh.rotation.y = f.t * 0.6;
    f.A.y = e; f.op = Math.min(1, k * 8) * (1 - seg(k, 0.65, 1));
  } });
}
// Tinted sky dome around the camera.
export function skyDome(S, life, o = {}) {
  const src = o.src || V(0, 1, 0), shut = !!S.indoor; // enclosed arenas get a heavier veil
  return spawn(S, 'sky', domeGeo(), { order: 1, ...o, life, glow: o.alpha ?? 0.85, a: [shut ? 0.5 : 0, o.stars ?? 0, o.floor ?? 0, (o.fade || 0) * (shut ? 0.7 : 1)], b: [src.x, src.y, src.z, o.srcI ?? 0], fn: (f, k) => {
    f.mesh.position.copy(S.cam.position); f.mesh.scale.setScalar(o.r || 60); f.op = Math.min(1, f.t / (o.inn || 0.4)) * (1 - seg(f.t, life - (o.out || 0.5), life));
  } });
}
