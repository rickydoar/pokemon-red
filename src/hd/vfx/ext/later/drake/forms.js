import * as THREE from 'three';
import { GEO } from '../../../geo.js';
import { V, TAU, seg, ease, rand } from '../../../stage.js';
import { defMat, fx } from './core.js';

const cache = {};
const once = (k, f) => (cache[k] ||= f());
function grid(nu, nv, fn = (u, v) => [u, v, 0]) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...fn(u, v)); uv.push(u, v); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}

// ---------- beams ----------
// uA: tail, head, radius, length. uB: style, end flare, pulse, start radius. uC: lumpiness, flow speed, cone exponent.
export const BM = { hyper: 0, steel: 1, sheath: 2, flame: 3, gloom: 4, elem: 5 };
const BEAM_VS = /* glsl */`
uniform sampler2D uTex;
void main(){
  float t = mix(uA.x, uA.y, uv.y); float an = uv.x*6.28318; float T = uEro.z; float L = t*uA.w;
  float r = uA.z*mix(uB.w, 1., uC.z>0. ? pow(t, uC.z) : smoothstep(0., min(.5, 2.5/uA.w), t));
  r *= 1.+uB.y*smoothstep(.55,1.,t);
  r *= 1.+uB.z*sin(L*1.8-T*28.);
  if (uC.x>0.) r *= 1.+(textureLod(uTex, vec2(uv.x, L*.1-T*1.5), 1.5).r-.5)*uC.x;
  r *= smoothstep(0.,.05,uv.y)*.75+.25;
  float cap = clamp((1.-uv.y)/(uC.z>0. ? .2 : .06),0.,1.); r *= mix(.35,1.,sqrt(cap));
  vec3 d = vec3(cos(an), sin(an), 0.);
  vUv = vec2(uv.x, L); vO = vec3(uv.y, t, 0.);
  vW = (modelMatrix*vec4(d*r+vec3(0.,0.,L),1.)).xyz; vN = mat3(modelMatrix)*d;
  gl_Position = project(vW);
}`;
const BEAM_FS = /* glsl */`
void main(){
  int st = int(uB.x+.5); float T = uEro.z*uC.y; float I = uEro.w;
  vec3 V = snorm(cameraPosition-vW); float ndv = abs(dot(snorm(vN),V));
  float L = vUv.y;
  vec4 n = texture2D(uTex, vec2(vUv.x*2., L*.07-T*3.));
  vec4 m = texture2D(uTex, vec2(vUv.x*3.+L*.04, L*.12-T*4.5));
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  if (st==0) { // overwhelming torrent
    float f = ndv*1.1+(n.b-.5)*.5+(m.r-.5)*.3-.15-uEro.x;
    a = aa(0.,f);
    float surge = pow(fract(L*.22-T*4.+ndv*.25), 3.);
    float k = f*.95+surge*.2+(m.b-.5)*.3;
    c = ramp4(k, uC0, uC1, uC2, uC3);
    g = c*a*I*(.2+.35*ndv+surge*.25);
  } else if (st==1) { // hard, clean lance of light
    float f = ndv-.08-uEro.x+(n.b-.5)*.12;
    a = aa(0.,f);
    float lane = aa(.62, texture2D(uTex, vec2(vUv.x*3., L*.03-T*2.)).b);
    float tick = aa(.86, fract(L*.5-T*7.));
    c = mix(uC0, uC1, aa(.2,f)); c = mix(c, uC2, aa(.55,f+lane*.2)); c = mix(c, uC3, aa(.78,f+tick*.2+lane*.1));
    g = (uC1*.2+uC3*aa(.8,f)*.35+uC2*tick*.25)*a*I;
  } else if (st==2) { // loose spiral sheath
    float s = fract(vUv.x*3.+L*.22-T*3.5);
    float f = (.5-abs(s-.5))*1.6+(n.b-.5)*.9-.25-uEro.x;
    a = aa(0.,f)*smoothstep(0.,.3,ndv);
    c = mix(uC1,uC2,aa(.25,f)); g = c*a*I*.5; a *= .75;
  } else if (st==3) { // roaring flame
    vec4 q = texture2D(uTex, vec2(vUv.x*2.+n.r*.2, L*.13-T*3.2));
    float f = ndv*.9+(q.r-.5)*1.1+(m.b-.5)*.5-.1-uEro.x-vO.y*.15;
    f -= smoothstep(.7,1.,vO.x)*1.3 - (q.b-.5)*.6*smoothstep(.6,1.,vO.x);
    a = aa(0.,f);
    float k = f*1.15+(m.r-.5)*.5-vO.y*.25+.15;
    c = mix(uC0,uC1,aa(.12,k)); c = mix(c,uC2,aa(.42,k)); c = mix(c,uC3,aa(.8,k));
    g = c*a*I*(.15+.5*smoothstep(.4,1.,k)); a *= .95;
  } else if (st==4) { // smoky dark core
    float f = ndv+(n.r-.5)*.9+(m.b-.5)*.4-.3-uEro.x;
    a = aa(0.,f);
    float rim = 1.-aa(.14,f);
    c = mix(uC0,uC1,(1.-aa(.4,f))*.7); c = mix(c,uC2,rim);
    g = uC2*rim*a*I*.8; a *= .92;
  } else { // elemental stream
    float f = ndv+(n.b-.5)*.5-.15-uEro.x;
    a = aa(0.,f);
    float band = aa(.65, fract(L*.6-T*6.+ndv*.4));
    c = ramp4(f*.9+band*.15, uC0, uC1, uC2, uC3);
    g = c*a*I*(.15+.25*ndv); a *= .95;
  }
  float o = uEro.y*smoothstep(0.,.03,vO.x);
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('beam', BEAM_VS, BEAM_FS);

const _v = V();
// Sustained beam from src to b (points or getters) that runs its own envelope.
export function stream(S, style, src, b, r, dur, o = {}) {
  const travel = o.travel ?? 0.15, out = o.out ?? 0.3, total = dur + out, get = typeof src === 'function' ? src : () => src;
  return fx(S, 'beam', once('beam', () => grid(24, 64)), { pal: o.pal, life: total, delay: o.delay, order: o.order ?? 12, glow: o.glow ?? 0.9, op: o.op,
    a: [0, 0.01, r, 1], b: [style, o.flare ?? 0.3, o.pulse ?? 0.08, o.r0 ?? 0.5], c: [o.lump || 0, o.speed || 1, o.cone || 0, 0], fn: (f) => {
      const t = f.t - (o.delay || 0), a = get(), e = typeof b === 'function' ? b() : b;
      f.mesh.position.copy(a); f.mesh.lookAt(_v.copy(e)); f.A.w = Math.max(0.2, a.distanceTo(e));
      const t0 = ease.in(seg(t, dur - 0.05, total)), t1 = ease.out(seg(t, 0, travel * 1.25));
      f.A.x = Math.min(t0, 0.99); f.A.y = Math.max(t1, f.A.x + 0.01);
      f.A.z = r * (1 + (o.kick ?? 0.6) * Math.exp(-t * 9) + Math.sin(t * 45) * 0.05) * (1 - 0.7 * seg(t, dur - 0.1, total));
      f.ero = (o.ero || 0) + seg(t, dur, total) * 0.7;
    } });
}

// ---------- twister funnel ----------
// uA: base radius, top radius, height, sway. uB: lean x, lean z, spin, layer.
const FUN_VS = /* glsl */`
void main(){
  float v = uv.y, an = uv.x*6.28318, T = uEro.z;
  float r = mix(uA.x, uA.y, pow(v, 1.5)) + uA.x*.5*(1.-smoothstep(0.,.15,v));
  r *= 1.+.08*sin(v*14.-T*9.+an*2.);
  vec2 c = vec2(sin(v*4.-T*5.), cos(v*3.3-T*4.))*uA.w*v + uB.xy*v*v;
  vec3 d = vec3(cos(an), 0., sin(an));
  vUv = uv; vO = vec3(v,0.,0.);
  vW = (modelMatrix*vec4(d*r+vec3(c.x, v*uA.z, c.y),1.)).xyz; vN = mat3(modelMatrix)*normalize(d-vec3(0.,.4,0.));
  gl_Position = project(vW);
}`;
const FUN_FS = /* glsl */`
void main(){
  float T = uEro.z, I = uEro.w, v = vUv.y;
  vec3 V = snorm(cameraPosition-vW); float ndv = abs(dot(snorm(vN),V)); float fr = 1.-ndv;
  float u = vUv.x + v*.9 - T*uB.z;
  // streaks run around the funnel
  vec4 n = texture2D(uTex, vec2(v*1.6+uB.w, u*1.));
  vec4 m = texture2D(uTex, vec2(u*2., v*.8-T*.6+uB.w));
  float band = sin((v*5.+vUv.x*2.-T*uB.z*2.)*TAU)*.5+.5;
  float f = (n.b-.5)*1.3+(m.r-.5)*.7+(band-.5)*.5+fr*.45+.22-uEro.x;
  f -= smoothstep(.7,1.,v)*1.1; f -= (1.-smoothstep(0.,.08,v))*.6;
  float cov = aa(0.,f);
  float k = f*1.3+fr*.3;
  vec3 c = mix(uC0,uC1,aa(.2,k)); c = mix(c,uC2,aa(.75,k)); c = mix(c,uC3,aa(1.2,k));
  float back = gl_FrontFacing ? .55 : 1.;
  float a = cov*(.55+.4*fr+.1*band)*back*uB.w;
  float haze = (.18+.25*fr)*(1.-smoothstep(.6,1.,v))*smoothstep(0.,.1,v)*(1.-clamp(uEro.x,0.,1.));
  c = mix(uC1, c, cov);
  gl_FragColor = outc(c, max(a,haze)*uEro.y, (c*cov*(.1+.3*fr)*back)*I*uEro.y);
}`;
defMat('funnel', FUN_VS, FUN_FS);
export const funnel = (S, o = {}) => fx(S, 'funnel', once('funnel', () => grid(40, 32)), { order: 12, glow: 0.9, ...o });

// ---------- serpent body ----------
// A tube rebuilt on the CPU each frame along path(u, out). uv.y = 0 tail .. 1 neck.
const SER_VS = /* glsl */`void main(){ vUv=uv; vO=position; vN=normal; vW=position; gl_Position=project(position); }`;
const SER_FS = /* glsl */`
void main(){
  float T = uEro.z, I = uEro.w, v = vUv.y;
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN);
  float ndv = abs(dot(N,V)), fr = 1.-ndv;
  float L = v*uA.x;
  // overlapping scales
  vec2 s = vec2(vUv.x*10., L*3.2); s.x += mod(floor(s.y),2.)*.5;
  vec2 q = fract(s)-vec2(.5,0.);
  float sc = length(q*vec2(1.,.8));
  float scale = aa(.5, sc)*(1.-aa(.62,sc));
  float n = texture2D(uTex, vec2(vUv.x*2., L*.12-T*1.5)).r;
  float belly = aa(.75, cos((vUv.x-.75)*TAU));
  float plate = aa(.8, fract(L*2.5));
  float pulse = pow(fract(L*.25-T*2.5),4.);
  vec3 c = mix(uC0, uC1, aa(.25, ndv*.6+(n-.5)*.8+.2));
  c = mix(c, uC2, scale*.55*(1.-belly));
  c = mix(c, mix(uB.rgb, uC1, plate*.6), belly*.7);
  float rim = aa(.62, fr+(n-.5)*.2);
  c = mix(c, uC2, rim*.9); c = mix(c, uB.rgb, pulse*.4);
  float a = .78+rim*.2;
  vec3 g = (uC2*rim*.8 + uC1*.25 + uB.rgb*(pulse*.6+belly*.2) + uC2*scale*.2)*I;
  float keep = 1.;
  float tail = v*5.-.3+(n-.5)*1.5;
  float f = min(tail, n*.8+.15-uEro.x*1.05+.2*step(uEro.x,0.));
  keep = aa(0.,f);
  g += uB.rgb*(1.-smoothstep(0.,.12,f))*keep;
  gl_FragColor = outc(c, a*keep*uEro.y, g*keep*uEro.y);
}`;
defMat('serpent', SER_VS, SER_FS, { side: THREE.FrontSide, depthWrite: true });

const SEG = 56, RING = 12, tubes = [];
function takeTube() {
  let g = tubes.pop();
  if (!g) { g = grid(RING, SEG); g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage); }
  return g;
}
const _p = V(), _q = V(), _t = V(), _x = V(), _y = V(), _c = new THREE.Color();
/**
 * Serpent whose neck is at path(head) and tail at path(head-len). drive(f, k) sets f.head.
 */
export function serpent(S, path, o = {}) {
  const g = takeTube(), P = g.attributes.position.array, Nn = g.attributes.normal.array;
  const len = o.len || 0.6, R = o.r || 0.4;
  const f = fx(S, 'serpent', g, { order: 14, glow: 1, ...o, a: [o.meters || 6, 0, 0, 0], fn: null });
  _c.set(o.acc ?? 0x50f0c8); f.B.set(_c.r, _c.g, _c.b, 0);
  const kill = f.kill.bind(f); f.kill = () => { if (!f.dead) { kill(); tubes.push(g); } };
  f.head = 0; f.girth = 1;
  f.fn = (f, k, dt) => {
    o.fn?.(f, k, dt);
    let i3 = 0;
    for (let j = 0; j <= SEG; j++) {
      const v = j / SEG, u = f.head - len * (1 - v), uc = Math.min(1, Math.max(0, u));
      path(uc, _p); path(Math.min(1, uc + 0.01), _q); _t.subVectors(_q, _p);
      if (uc > 0.99) { path(uc - 0.01, _q); _t.subVectors(_p, _q); }
      _t.normalize(); _x.crossVectors(Math.abs(_t.y) > 0.95 ? _y.set(1, 0, 0) : _y.set(0, 1, 0), _t).normalize(); _y.crossVectors(_t, _x);
      const r = u < 0 || u > 1.001 ? 0 : R * f.girth * Math.pow(Math.min(1, v * 1.25), 0.7) * (1 + 0.08 * Math.sin(v * 20 - f.t * 20));
      for (let i = 0; i <= RING; i++, i3 += 3) {
        const an = (i / RING) * TAU, cs = Math.cos(an), sn = Math.sin(an);
        const nx = _x.x * cs + _y.x * sn, ny = _x.y * cs + _y.y * sn, nz = _x.z * cs + _y.z * sn;
        P[i3] = _p.x + nx * r; P[i3 + 1] = _p.y + ny * r; P[i3 + 2] = _p.z + nz * r;
        Nn[i3] = nx; Nn[i3 + 1] = ny; Nn[i3 + 2] = nz;
      }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  };
  f.fn(f, 0, 0); return f;
}

// ---------- solids: gloom hoops, blast domes, crystals, barriers ----------
// uA: mode, p1, p2, p3
export const M = { hoop: 0, dome: 1, gem: 2, ward: 3, plate: 4 };
const SOL_VS = /* glsl */`
void main(){
  vec3 p = position; vUv = uv; vO = position; int m = int(uA.x+.5); float T = uEro.z;
  if (m==0) p.xy *= 1.+sin(uv.y*6.28318*5.+T*14.)*uA.y;
  if (m==1) p += normal*sin(p.x*5.+T*12.)*sin(p.z*5.-T*10.)*sin(p.y*4.+T*8.)*uA.y;
  vW = (modelMatrix*vec4(p,1.)).xyz; vN = mat3(modelMatrix)*normal; gl_Position = project(vW);
}`;
const SOL_FS = /* glsl */`
void main(){
  int m = int(uA.x+.5); float T = uEro.z, I = uEro.w;
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN); if (dot(N,V)<0.) N = -N;
  float ndv = clamp(dot(N,V),0.,1.), fr = 1.-ndv;
  vec3 vn = (viewMatrix*vec4(N,0.)).xyz; float lit = dot(vn, normalize(vec3(-.45,.7,.55)));
  vec3 c = uC1; float a = 1.; vec3 g = vec3(0.);
  float n = texture2D(uTex, vO.xy*.55+vO.z*.37+vUv*.5).r;
  if (uEro.x>0.) { float f = n*.8+.15-uEro.x*1.05; if (f<0.) discard; g += uC2*(1.-smoothstep(0.,.12,f))*1.4; }
  if (m==0) { // hoop of condensed shadow
    float w = texture2D(uTex, vec2(vUv.y*3.-T*1.5, vUv.x)).r;
    float rim = aa(.55, fr+(w-.5)*.5);
    float vein = aa(.8, sin(vUv.y*TAU*4.+vUv.x*TAU-T*16.)*.5+.5+(w-.5)*.6);
    c = mix(uC0, uC1, aa(.3, fr+(w-.5)*.4)*.8); c = mix(c, uC2, max(rim, vein*.7));
    g += uC2*(rim*1.+vein*.6)*I;
  } else if (m==1) { // blast dome. uA.z clearing of the centre
    vec4 q = texture2D(uTex, vUv*vec2(3.,1.5)+vec2(T*.2,-T*.8));
    float k = ndv*.9+(q.r-.5)*.8+(q.b-.5)*.4-uA.z*.5;
    c = ramp4(k, uC0, uC1, uC2, uC3);
    float rim = smoothstep(.5,.9,fr+(q.r-.5)*.3);
    float wisp = aa(.62, q.b*.6+q.r*.5);
    c = mix(c, uC2, rim*uA.z*.8);
    a = mix(.92, rim*.75+wisp*.35*fr+.04, uA.z);
    g += c*I*(.2+.35*ndv*(1.-uA.z)+rim*.5);
  } else if (m==2) { // crystal
    c = mix(uC0,uC1,aa(-.1,lit)); c = mix(c,uC2,aa(.5,lit)); c = mix(c,uC3,aa(.85,lit));
    float tip = smoothstep(.3,1.,vO.y);
    c = mix(c, uC3, tip*.4+aa(.7,fr)*.5);
    float sw = aa(0., .08-abs(vO.y+vO.x-fract(T*1.2)*2.5+.5));
    c = mix(c,uC3,sw*.7); a = .93; g += c*I*(.2+.4*sw+.2*tip);
  } else if (m==3) { // calm warding bubble. uA.z sweep height
    vec2 hp = vUv*vec2(16., 8.); vec2 rr = vec2(1.,1.732), hh = rr*.5;
    vec2 ha = mod(hp,rr)-hh, hb = mod(hp-hh,rr)-hh, gv = dot(ha,ha)<dot(hb,hb)?ha:hb, ag = abs(gv);
    float hx = max(dot(ag,vec2(.5,.866)), ag.x), line = aa(.46,hx);
    float sweep = exp(-abs(vO.y-uA.z)*4.);
    float rim = smoothstep(.45,.9,fr);
    c = mix(uC1,uC2,rim); c = mix(c,uC3,clamp(line*.5+sweep*.4,0.,1.));
    a = .05+rim*.5+line*(.04+rim*.3+sweep*.4)+sweep*.1;
    g += uC2*(rim*.6+line*(.2+sweep*.8)+sweep*.2)*I;
  } else { // brushed steel plate
    float e = vn.y+vn.x*.4;
    c = mix(uC0,uC1,aa(-.4,e)); c = mix(c,uC2,aa(.05,e)); c = mix(c,uC3,aa(.5,e));
    float sw = aa(0., .15-abs(vO.y*.8+vO.x-sin(T*6.)*1.2));
    c = mix(c,uC3,max(sw,aa(.75,fr))*.8); g += uC2*I*(.15+sw*.6+uA.y);
  }
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('solid', SOL_VS, SOL_FS, { depthWrite: true, side: THREE.FrontSide });
defMat('glass', SOL_VS, SOL_FS, { side: THREE.FrontSide });

const hoopGeo = (th) => once('hoop' + th, () => grid(10, 48, (u, v) => { const a = v * TAU, b = u * TAU, r = 1 + Math.cos(b) * th; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * th]; }));
function faceted(tris) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(2), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(tris.length * 6), 2)); g.computeVertexNormals(); return g;
}
// Hexagonal crystal from y=-0.3 to y=1.
export const crystalGeo = () => once('crystal', () => {
  const t = [], P = (i, y, r) => { const a = (i / 6) * TAU; return [Math.cos(a) * r, y, -Math.sin(a) * r]; };
  for (let i = 0; i < 6; i++) {
    const a = P(i, 0, 0.26), b = P(i + 1, 0, 0.26), c = P(i, 0.62, 0.22), d = P(i + 1, 0.62, 0.22);
    t.push([a, b, c], [b, d, c], [c, d, [0, 1, 0]], [b, a, [0, -0.3, 0]]);
  }
  return faceted(t);
});
// Bevelled kite plate in XY.
export const plateGeo = () => once('plate', () => {
  const t = [], O = [[0, 1], [-0.45, 0.2], [-0.3, -0.6], [0, -1], [0.3, -0.6], [0.45, 0.2]];
  for (let i = 0; i < 6; i++) {
    const a = O[i], b = O[(i + 1) % 6], A = [a[0], a[1], 0], B = [b[0], b[1], 0], A2 = [a[0] * 0.7, a[1] * 0.75, 0.14], B2 = [b[0] * 0.7, b[1] * 0.75, 0.14];
    t.push([A, B, A2], [B, B2, A2], [A2, B2, [0, 0.1, 0.24]], [B, A, [0, 0, -0.12]]);
  }
  return faceted(t);
});
const solid = (S, kind, mode, geo, o) => fx(S, kind, geo, { ...o, a: [mode, o.x || 0, o.y || 0, o.z || 0] });
export const gloomHoop = (S, o = {}) => solid(S, 'solid', M.hoop, hoopGeo(o.th || 0.16), { order: 15, glow: 1.1, x: 0.04, ...o });
export const crystal = (S, o = {}) => solid(S, 'solid', M.gem, crystalGeo(), { order: 11, ...o });
export const plate = (S, o = {}) => solid(S, 'solid', M.plate, plateGeo(), { order: 11, ...o });
export const ward = (S, o = {}) => solid(S, 'glass', M.ward, GEO.sphere(), { order: 14, glow: 1, ...o });

// Expanding blast sphere (or ground dome) that clears from the centre and tears apart.
export function blast(S, p, r, o = {}) {
  const dome = !!o.dome;
  return solid(S, 'glass', M.dome, dome ? GEO.dome() : GEO.sphere(), { life: 0.7, order: 19, glow: 1, x: 0.06, ...o, fn: (f, k) => {
    f.mesh.position.copy(p); if (dome) f.mesh.position.y = 0;
    f.mesh.scale.setScalar(r * (0.25 + 0.75 * ease.out(seg(k, 0, 0.55)))); f.mesh.rotation.y = f.t;
    f.A.z = seg(k, 0.05, 0.45) * (o.clear ?? 1); f.ero = seg(k, 0.3, 1); f.op = 1 - seg(k, 0.7, 1);
  } });
}
// Cluster of crystals bursting out of the ground around c, kept low toward the camera.
export function crystalRing(S, c, r, n, h, o = {}) {
  const ca = Math.atan2(S.cam.position.z - c.z, S.cam.position.x - c.x), up = V(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const an = ca + ((i + 0.5) / n) * TAU + rand(-0.2, 0.2), near = Math.max(0, Math.cos(an - ca));
    const out = V(Math.cos(an), 0, Math.sin(an)), s = h * rand(0.7, 1.2) * (1 - near * 0.6), d = r * rand(0.85, 1.2);
    const q = new THREE.Quaternion().setFromUnitVectors(up, up.clone().addScaledVector(out, o.tilt ?? 0.6).normalize());
    crystal(S, { pal: o.pal, life: o.life || 0.9, delay: i * 0.02, glow: o.glow ?? 0.8, fn: (f, k) => {
      f.mesh.position.set(c.x + out.x * d, 0, c.z + out.z * d); f.mesh.quaternion.copy(q);
      const g = Math.max(0.01, ease.back(seg(k, 0, 0.2))); f.mesh.scale.set(s * 1.1, s * g, s * 1.1); f.ero = seg(k, 0.65, 1);
    } });
  }
}
