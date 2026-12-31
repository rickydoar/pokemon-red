import * as THREE from 'three';
import { GEO } from '../../geo.js';
import { V, TAU, seg, ease, lerp, rand } from '../../stage.js';
import { CARD_VS, camBack } from '../mind/core.js';
import { place } from '../mind/cards.js';
import { defMat as defDrake, fx } from '../later/drake/core.js';
import { radOf } from '../mind/common.js';

// Materials shared by the signature moves. Custom ones use the same pooled layout:
//   defMat('sig-<name>', vs, fs, opts) and fx(S, 'sig-<name>', geo, { pal, a, b, c, life, fn }).
// Shaders get uEro (erosion, opacity, time, glow), uA/uB/uC, uC0..uC3, uTex, vUv/vN/vW/vO, project(w) and outc(c, a, glow).
export { fx, CARD_VS };
export const defMat = (kind, vs, fs, o, extra) => defDrake(kind, 'uniform sampler2D uTex;\n' + vs, fs, o, extra);

const cache = {};
export const once = (k, f) => (cache[k] ||= f());
/** Grid surface. fn(u, v) -> [x, y, z]. */
export function grid(nu, nv, fn = (u, v) => [u, v, 0]) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...fn(u, v)); uv.push(u, v); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
export const MESH_VS = /* glsl */`
void main(){ vUv=uv; vO=position; vN=normalize(mat3(modelMatrix)*normal); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=project(vW); }`;

// ---------- full-screen overlay ----------
// uA: kind, strength, center xy (ndc). uB: aspect, angle, density, inner radius.
const SCREEN_VS = /* glsl */`void main(){ vUv=uv; vO=position; vN=vec3(0.,0.,1.); vW=vec3(0.); gl_Position=vec4(position.xy,0.,1.); }`;
const SCREEN_FS = /* glsl */`
void main(){
  vec2 ndc = vUv*2.-1.; float asp = uB.x; int kind = int(uA.x+.5); float s = uA.y; float T = uEro.z; float I = uEro.w;
  vec2 p = (ndc-uA.zw)*vec2(asp,1.); float r = length(p);
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  if (kind==0) { // radial focus lines
    float u = atan(p.y,p.x+1e-6)/TAU+.5; float n = uB.z; float fr = floor(T*16.);
    for (int j=0;j<2;j++){
      float fj = float(j); float q = u*n*(1.-fj*.45)+fj*.37; float i = floor(q); float f = abs(fract(q)-.5)*2.;
      float h = hsh(i*1.31+fr*7.13+fj*31.); float h2 = hsh(i*2.17+fr*3.7+fj*5.);
      float st = uB.w*(.75+.9*h)+fj*.15;
      float w = clamp((r-st)*1.4,0.,1.)*(.12+.3*h2)*step(.5,h2)*(1.-fj*.3);
      float m = fill(f-w)*step(.01,w);
      if (m>a) { a = m; c = j==0 ? mix(uC2,uC3,h) : uC1; }
    }
    g = uC1*a*I*.3; a *= .7;
  } else if (kind==1) { // streaks rushing along an axis
    vec2 q = rot(-uB.y)*(ndc*vec2(asp,1.));
    float lane = q.y*uB.z*.12; float i = floor(lane); float f = abs(fract(lane)-.5)*2.;
    float h = hsh(i*1.7); float x = q.x*.35 - T*(2.5+h*3.) + h*10.;
    float cell = floor(x); float l = fract(x); float on = step(.7, hsh(cell+i*13.1));
    float w = sin(PI*l)*(.1+.3*hsh(cell*3.+i));
    float edge = smoothstep(uB.w*.6, uB.w*1.5+.2, abs(q.y));
    a = fill(f-w)*on*edge*.6; c = mix(uC1,uC3,h); g = c*a*I*.4;
  } else if (kind==2) { // colored vignette with drifting turbulence
    vec2 q = ndc*vec2(1.,1.); float e = length(q*vec2(.92,1.));
    float n = texture2D(uTex, ndc*vec2(asp,1.)*.35+vec2(T*.12,-T*.2)).r;
    float m = smoothstep(uB.w, 1.45, e+(n-.5)*.35);
    c = mix(uC1,uC0,smoothstep(.2,.9,m)); a = m*.85; g = uC1*smoothstep(.0,.3,m)*(1.-smoothstep(.3,.8,m))*I*.35;
  } else { // two-tone impact frame: inked burst around the center
    float u = atan(p.y,p.x+1e-6)/TAU+.5; float q = u*uB.z*.3; float i = floor(q); float f = abs(fract(q)-.5)*2.;
    float L = .35+1.3*hsh(i+uB.y); float spike = fill(r-L*(1.-f*.85));
    float core = fill(r-.4);
    float ink = max(spike, core);
    if (uB.w>.5) ink = 1.-ink;
    c = mix(uC0*.25, uC3, ink); a = .92;
  }
  gl_FragColor = outc(c, a*s*uEro.y, g*s*uEro.y);
}`;
defMat('sig-screen', SCREEN_VS, SCREEN_FS, { depthTest: false });

const _v = V();
const at = (p) => (typeof p === 'function' ? p() : p);
const KINDS = { focus: 0, streak: 1, edge: 2, ink: 3 };
/**
 * Full-screen layer. kind: 'focus' (radial lines around o.at), 'streak' (lines along o.dir, a world vector),
 * 'edge' (turbulent vignette) or 'ink' (two-tone impact burst). o.level(t, k) overrides the envelope.
 */
export function screen(S, kind, life, o = {}) {
  const id = KINDS[kind], inn = o.inn ?? (id === 3 ? 0.001 : 0.08), out = o.out ?? Math.min(0.3, life * 0.5);
  const inner = o.inner ?? (id === 0 ? 0.95 : id === 1 ? 0.5 : id === 2 ? 0.6 : o.invert ? 1 : 0);
  return fx(S, 'sig-screen', null, { pal: o.pal, life, delay: o.delay, depthTest: false, order: o.order ?? 40, glow: o.glow ?? 0.6,
    a: [id, 0, 0, 0], b: [1.78, id === 3 ? rand(0, 50) : 0, o.n || 140, inner], fn: (f, k) => {
      const cam = S.cam, t = f.t - (o.delay || 0);
      f.B.x = cam.aspect || 1.78;
      f.A.y = (o.op ?? 1) * (o.level ? o.level(t, k) : Math.min(1, t / inn) * (1 - seg(t, life - out, life)));
      if (o.at) { _v.copy(at(o.at)).project(cam); if (_v.z < 1) { f.A.z = Math.max(-0.8, Math.min(0.8, _v.x)); f.A.w = Math.max(-0.8, Math.min(0.8, _v.y)); } }
      if (o.dir) { _v.copy(o.dir).transformDirection(cam.matrixWorldInverse); f.B.y = Math.atan2(_v.y, _v.x); }
    } });
}

// ---------- storm backdrop ----------
// uA: style, spin, glow strength, horizon. uB: light direction, intensity. uC: flash.
const SKY_VS = /* glsl */`void main(){ vUv=uv; vO=position; vN=normal; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=project(vW); }`;
const SKY_FS = /* glsl */`
void main(){
  vec3 d = normalize(vW-cameraPosition); float h = d.y; float T = uEro.z; int st = int(uA.x+.5);
  float az = atan(d.z,d.x)/TAU;
  // clouds on a ceiling plane, swirling about the zenith
  vec2 q = d.xz/(max(h,0.)+.18);
  float rr = length(q);
  q = rot(uA.y*T*.15 + uA.y*1.2/(rr+.6))*q;
  vec4 n = texture2D(uTex, q*.16+vec2(T*.02,0.));
  vec4 m = texture2D(uTex, q*.37+vec2(-T*.03,T*.02)+(n.r-.5)*.2);
  float cl = n.r*.65+m.r*.35;
  vec3 c = mix(uC1, uC0, smoothstep(-.05,.6,h));
  float lit = max(dot(d, normalize(uB.xyz+vec3(0.,1e-4,0.))),0.);
  vec3 g = uC2*pow(lit,6.)*.45*uB.w + uC3*pow(lit,30.)*.35*uB.w;
  float body = aa(.5, cl), rim = aa(.46, cl)-body;
  c = mix(c, uC0*.55, body*.7*smoothstep(0.,.25,h));
  c = mix(c, mix(uC1,uC2,.5+lit*.5), rim*.55*smoothstep(0.,.2,h));
  g += uC2*rim*(.15+pow(lit,4.)*.8)*uA.z;
  if (st==1) { // rays fanning from the light
    vec3 L = normalize(uB.xyz); vec3 X = normalize(cross(L, vec3(0.,1.,.01))); vec3 Y = cross(X,L);
    float an = atan(dot(d,Y),dot(d,X))/TAU;
    float ray = texture2D(uTex, vec2(an*3.+T*.01, .3)).b;
    g += uC2*smoothstep(.5,.8,ray)*pow(lit,2.5)*.5*uA.z;
  } else if (st==2) { // aurora curtains
    float w = sin(az*TAU*3.+T*.6+n.r*4.)*.08;
    float band = smoothstep(.0,.05,h-.18-w)*(1.-smoothstep(.05,.4,h-.18-w));
    float cur = texture2D(uTex, vec2(az*6.+T*.02, .5)).b;
    g += mix(uC2, vec3(.4,1.,.8), .5+.5*sin(az*TAU*2.+T))*band*cur*.6*uA.z;
  } else if (st==3) { // embers and heat rising off the horizon
    float up = texture2D(uTex, vec2(az*5., h*.8-T*.25)).b;
    g += uC2*smoothstep(.55,.85,up)*(1.-smoothstep(0.,.5,h))*.6*uA.z;
  }
  g += mix(uC2,uC3,.5)*uC.x*(.25+rim+body*.4);
  c += uC2*uC.x*.3;
  float a = uEro.w*smoothstep(-.12, uA.w, h+(n.r-.5)*.12);
  a = max(a, uEro.w*uC.y);
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y*smoothstep(-.1,.1,h));
}`;
defMat('sig-sky', SKY_VS, SKY_FS, { side: THREE.BackSide });

const _fw = V(), _q = V();
/** View depth just behind both fighters, for backdrops that must clear the scenery. */
export function depthBehind(C, extra = 3) {
  const S = C.S; camBack(S, _fw).negate(); let d = 0;
  for (const s of [C.A, C.D]) if (s.c.obj.visible) d = Math.max(d, _q.subVectors(s.c.obj.position, S.cam.position).dot(_fw) + radOf(s));
  return Math.max(4, d + extra);
}
/**
 * Dramatic sky that follows camera cuts. pal: zenith, horizon, glow, core.
 * o.style: 'storm' | 'rays' | 'aurora' | 'heat'. o.src: direction of the glow. Set f.C.x (0..1) to flash it.
 */
export function sky(C, life, pal, o = {}) {
  const S = C.S, st = { storm: 0, rays: 1, aurora: 2, heat: 3 }[o.style || 'storm'], src = (o.src || V(-1, 0.3, 0)).clone().normalize();
  const shut = S.indoor;
  return fx(S, 'sig-sky', GEO.sphere(), { pal, life, order: 1, glow: o.alpha ?? 0.85, side: THREE.BackSide,
    a: [st, o.spin ?? 1, o.glow ?? 1, o.horizon ?? 0.12], b: [src.x, src.y, src.z, o.srcI ?? 0.8], c: [0, o.floor ?? (shut ? 0.55 : 0), 0, 0], fn: (f, k, dt) => {
      f.mesh.position.copy(S.cam.position); f.mesh.scale.setScalar(40); f.pull = depthBehind(C, o.gap ?? 4);
      f.op = Math.min(1, f.t / (o.inn || 0.35)) * (1 - seg(f.t, life - (o.out || 0.5), life));
      f.C.x *= Math.exp(-8 * dt);
    } });
}

// ---------- large set-piece cards ----------
// uA: kind, progress, p1, p2. uB: extra.
export const SK = { vortex: 0, shock: 1, seal: 2, nova: 3, fissure: 4, halo: 5 };
const CARD_FS = /* glsl */`
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float an = atan(p.y,p.x+1e-6); float u = an/TAU+.5;
  int kind = int(uA.x+.5); float k = uA.y; float T = uEro.z; float I = uEro.w;
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  if (kind==0) { // maelstrom. z arms, w spin
    float sw = an + log(r+.05)*3.*sign(uA.w) - T*uA.w;
    vec2 q = vec2(sw/TAU, r*.6+T*.5);
    vec4 n = texture2D(uTex, vec2(q.y, q.x*2.));
    float arms = sin(sw*uA.z + n.r*3.)*.5+.5;
    float f = arms*.5 + (n.b-.5)*1.1 + (n.r-.5)*.6 - .32 - uEro.x;
    float mask = (1.-smoothstep(.6,1.,r+(n.r-.5)*.3))*smoothstep(.05,.3,r);
    float cov = aa(0., f);
    c = ramp4(f*1.3+(1.-r)*.25, uC0,uC1,uC2,uC3);
    a = max(cov*.75, .4*(1.-uEro.x))*mask; c = mix(uC0*.6, c, cov);
    g = c*cov*mask*I*.2;
  } else if (kind==1) { // heavy shockwave with a torn wake
    float n = texture2D(uTex, vec2(u*3.+uA.z, r*.5-k*.5)).r;
    float s = texture2D(uTex, vec2(u*4.+uA.z, r*.3-k)).b;
    float R = .9+(n-.5)*.08; float w = uA.w*(1.-k*.6)+.02;
    float d = (R-r)/w;
    float outer = aa(0., R-r);
    float edge = aa(0., .25-d)*outer;
    float wake = clamp(1.-d*.6,0.,1.)*outer;
    float torn = aa(0., wake*.9+(s-.5)*.9-k*.9-.25);
    a = max(edge*.9, torn*.45)*(1.-k*k);
    c = mix(mix(uC1,uC2,wake), uC3, edge);
    g = (uC2*edge*.5+uC1*wake*.25)*I*(1.-k);
  } else if (kind==2) { // grand seal. k reveal, z points, w spin
    float rotA = T*uA.w; vec2 q = rot(rotA)*p; float qa = atan(q.y,q.x+1e-6)/TAU+.5;
    float N = uA.z;
    float m = fill(abs(r-.93)-.014)+fill(abs(r-.86)-.006)+fill(abs(r-.62)-.01)+fill(abs(r-.3)-.008);
    float cell = fract(qa*36.); float id = floor(qa*36.);
    vec2 gq = vec2((cell-.5)*.13, r-.895);
    m += fill(sdBox(gq, vec2(.012+.02*hsh(id), .012)))*step(.3,hsh(id+4.));
    float sec = TAU/N; float la = mod(atan(q.y,q.x)+sec*.5, sec)-sec*.5; vec2 lp = vec2(cos(la),sin(la))*r;
    m += fill(sdSeg(lp, vec2(.62,0.), vec2(.3*cos(sec*.5), .3*sin(sec*.5)))-.01);
    m += fill(sdSeg(lp, vec2(.62,0.), vec2(.3*cos(sec*.5), -.3*sin(sec*.5)))-.01);
    m += fill(abs(length(lp-vec2(.74,0.))-.07)-.01)+fill(length(lp-vec2(.74,0.))-.025);
    float arc = fract((u-T*uA.w*.3)*3.);
    m += fill(abs(r-.98)-.012*sin(PI*arc));
    m = clamp(m,0.,1.);
    float rev = aa(r, k*1.1);
    float disc = (1.-smoothstep(.2,.95,r))*.25;
    c = mix(uC1,uC3,m*.6); a = max(m*.9, disc)*rev; g = (uC1*m + uC1*exp(-abs(r-.93)*14.)*.4*(1.-smoothstep(.97,1.,r)) + uC1*disc)*rev*I;
  } else if (kind==3) { // nova: blinding core with long spikes
    float N = uA.z; float s = u*N; float i = floor(s); float f = abs(fract(s)-.5)*2.;
    float L = .45+.55*hsh(i+uA.w);
    float s2 = u*N*2.3+.5; float i2 = floor(s2); float f2 = abs(fract(s2)-.5)*2.;
    float sh = max(L*(1.-f*1.6), (.3+.4*hsh(i2+uA.w*3.))*(1.-f2*1.8));
    sh = max(sh, .28);
    float hole = k*k*1.05;
    float d = max(r-sh, hole-r);
    a = fill(d);
    float qq = r/max(sh,.01);
    c = mix(uC3,uC2,aa(.4,qq)); c = mix(c,uC1,aa(.72,qq));
    g = c*a*I*.4 + uC1*exp(-r*3.)*(1.-k)*I*.5*(1.-smoothstep(.7,1.,r));
  } else if (kind==4) { // glowing ground rupture. k growth, z seed, w heat
    vec4 n = texture2D(uTex, p*.45+uA.z);
    float N = 11.; float s = u*N+(n.r-.5)*1.6; float i = mod(floor(s),N);
    float d = abs(fract(s)-.5)*r*TAU/N;
    float L = (.55+.45*hsh(i+uA.z*10.))*k;
    float w = .05*clamp(1.-r/max(L,.01),0.,1.)+.004;
    float cr = fill(d-w)*step(r,L);
    float web = aa(.72, n.g)*(1.-smoothstep(.3*k,.75*k+.01,r));
    float m = max(cr, web*.8);
    float scorch = smoothstep(0.,.35,.8*k-r+(n.r-.5)*.5);
    c = mix(vec3(.03,.025,.04), uC2, m*uA.w); a = max(m*.9, scorch*.6)*(1.-uEro.x);
    g = mix(uC1,uC2,m)*m*uA.w*I*1.6*(1.-uEro.x) + uC1*scorch*.25*uA.w*I*(1.-uEro.x);
  } else { // corona halo. z spikes
    float s = texture2D(uTex, vec2(u*uA.z*.1, T*.15)).b;
    float ring = exp(-abs(r-.5)*18.);
    float fl = smoothstep(.45,.5,r)*(1.-smoothstep(.5,.6+s*.4,r));
    a = clamp(ring*.8+fl*.4,0.,1.)*.8; c = mix(uC1,uC3,ring);
    g = (uC2*ring+uC1*fl*.7+uC1*exp(-r*4.)*.4)*I*(1.-smoothstep(.85,1.,r));
  }
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('sig-card', CARD_VS, CARD_FS);
export const scard = (S, kind, o = {}) => fx(S, 'sig-card', null, { ...o, a: [kind, o.k || 0, o.z || 0, o.w || 0] });
const env = (t, life, i = 0.25, o = 0.35) => Math.min(1, t / i) * (1 - seg(t, life - o, life));

/** Swirling maelstrom disc. face defaults to the ground. */
export const maelstrom = (S, p, r, life, o = {}) => scard(S, SK.vortex, { order: 3, glow: 0.8, ...o, life, z: o.arms || 5, w: o.spin ?? 3, fn: (f) => {
  place(S, f.mesh, at(p), o.face || 'ground'); f.mesh.scale.setScalar(r * (0.3 + 0.7 * ease.out(seg(f.t, 0, 0.4))));
  f.op = (o.op ?? 1) * env(f.t, life, 0.2, 0.4); f.ero = seg(f.t, life - 0.4, life) * 0.8;
} });
/** Heavy torn shockwave. */
export const shock = (S, p, r, o = {}) => scard(S, SK.shock, { order: 16, glow: 1, life: 0.6, ...o, z: rand(0, 5), w: o.w || 0.22, fn: (f, k) => {
  place(S, f.mesh, at(p), o.face); f.mesh.scale.setScalar((r / 0.9) * lerp(o.r0 ?? 0.15, 1, (o.ease || ease.out)(k))); f.A.y = k;
} });
export const grandSeal = (S, p, r, life, o = {}) => scard(S, SK.seal, { order: 3, glow: 1, ...o, life, z: o.n || 6, w: o.spin ?? 0.8, fn: (f) => {
  place(S, f.mesh, at(p), o.face || 'ground', o.roll || 0); f.mesh.scale.setScalar(r * (0.7 + 0.3 * ease.out(seg(f.t, 0, 0.35))));
  f.A.y = ease.out(seg(f.t, 0, 0.4)); f.op = (o.op ?? 1) * (1 - seg(f.t, life - 0.35, life));
} });
export function nova(S, p, r, o = {}) {
  const roll = rand(0, TAU);
  return scard(S, SK.nova, { order: 28, depthTest: false, glow: 1, life: 0.4, ...o, z: o.n || 13, w: rand(0, 40), fn: (f, k) => {
    place(S, f.mesh, p, 'cam', roll); f.mesh.scale.setScalar(r * (0.55 + 0.55 * ease.out(seg(k, 0, 0.5)))); f.A.y = k; f.op = 1 - seg(k, 0.7, 1);
  } });
}
/** Glowing rupture across the ground that cools and fades. */
export const rupture = (S, p, r, o = {}) => scard(S, SK.fissure, { order: 2, glow: 1.2, life: 3, ...o, z: rand(0, 5), w: 1, fn: (f, k) => {
  place(S, f.mesh, p, 'ground'); f.mesh.scale.setScalar(r); f.A.y = ease.out(seg(f.t, 0, o.grow || 0.25));
  f.A.w = 1 - seg(f.t, o.hold ?? 0.6, (o.hold ?? 0.6) + 1.2) * 0.9; f.ero = seg(k, 0.7, 1);
} });
export const corona = (S, p, r, life, o = {}) => scard(S, SK.halo, { order: 15, glow: 1, ...o, life, z: o.n || 20, fn: (f) => {
  place(S, f.mesh, at(p), o.face); f.mesh.scale.setScalar(Math.max(0.01, (typeof r === 'function' ? r() : r) * 2)); f.op = (o.op ?? 1) * env(f.t, life, 0.15, 0.3);
} });

// ---------- towering columns and walls ----------
// uA: base radius, top radius, height, flare exponent. uB: style, spin, rise, density. uC: tail, head, lean x, lean z.
export const COL = { energy: 0, fire: 1, water: 2, wind: 3, wall: 4 };
const COL_VS = /* glsl */`
void main(){
  float v = mix(uC.x, uC.y, uv.y), an = uv.x*6.28318, T = uEro.z;
  float r = mix(uA.x, uA.y, pow(v, max(uA.w,.05)));
  float n = textureLod(uTex, vec2(uv.x*2., v*1.2-T*uB.z*.3), 1.5).r-.5;
  r *= 1.+n*.35+.06*sin(v*12.-T*14.);
  vec3 d = vec3(cos(an), 0., sin(an));
  vUv = vec2(uv.x, v); vO = vec3(uv.y, 0., 0.);
  vW = (modelMatrix*vec4(d*r+vec3(uC.z*v*v, v*uA.z, uC.w*v*v),1.)).xyz; vN = normalize(mat3(modelMatrix)*d);
  gl_Position = project(vW);
}`;
const COL_FS = /* glsl */`
void main(){
  float T = uEro.z, I = uEro.w, v = vUv.y, l = vO.x; int st = int(uB.x+.5);
  vec3 V = snorm(cameraPosition-vW); float ndv = abs(dot(snorm(vN),V)); float fr = 1.-ndv;
  vec2 q = vec2(vUv.x*2.+v*uB.y*.5-T*uB.y*.4, v*uA.z*.08-T*uB.z);
  vec4 n = texture2D(uTex, q); vec4 m = texture2D(uTex, q*vec2(1.5,.7)+vec2(.3,-T*uB.z*.4)+(n.r-.5)*.15);
  float nz = n.b*.5+m.r*.3+n.r*.2;
  float ends = (1.-smoothstep(.55,1.,l)) ;
  float f, k; vec3 c; float a; vec3 g;
  if (st==4) { // shock wall rolling over the ground
    f = (1.-l)*1.3 + (nz-.5)*1.2 - .35 - uEro.x*1.2;
    float cov = aa(0.,f); k = f*1.2;
    c = ramp4(k*.8, uC0,uC1,uC2,uC3); a = cov*.6*(.5+.5*fr+.2); g = c*cov*I*.25;
  } else if (st==3) { // wind: thin streaks
    vec4 w = texture2D(uTex, vec2(v*2., vUv.x+v*.8-T*uB.y*.5));
    f = (w.b-.5)*1.6+(m.r-.5)*.6+fr*.5-.05-uEro.x-(1.-ends);
    float cov = aa(0.,f); c = ramp4(f*1.5+.2, uC0,uC1,uC2,uC3);
    a = max(cov*.75, .15*ends*(1.-uEro.x))*(gl_FrontFacing?.6:1.); g = c*cov*I*.3;
  } else {
    float prof = st==1 ? ndv*.9 : st==2 ? .55+ndv*.3 : ndv;
    f = prof*uB.w + (nz-.5)*(st==0?.8:1.2) - .3 - uEro.x*1.3 - (1.-ends)*1.1;
    float cov = aa(0.,f);
    k = f*1.3 + (m.r-.5)*.4 - (st==1? v*.4 : 0.);
    c = ramp4(k, uC0,uC1,uC2,uC3);
    if (st==2) { float foam = aa(.78, m.a*.5+n.b*.5+fr*.35); c = mix(c, uC3, foam*.8); c = mix(c, uC2, aa(.7,m.g)*.4); }
    a = cov*.92; g = c*cov*I*(st==2?.2:.15+smoothstep(.5,1.1,k)*.5);
    g += uC1*smoothstep(-.4,0.,f)*(1.-cov)*.25*I;
  }
  a *= smoothstep(0.,.04,v);
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('sig-col', COL_VS, COL_FS);

/** Tower of energy, fire, water or wind erupting from p. */
export function tower(S, style, p, r, h, life, o = {}) {
  return fx(S, 'sig-col', once('col', () => grid(40, 24)), { pal: o.pal, life, delay: o.delay, order: o.order ?? 13, glow: o.glow ?? 1, op: o.op,
    a: [r, o.r1 ?? r * 0.8, h, o.curve ?? 1], b: [style, o.spin ?? 0.6, o.rise ?? 1.6, o.density ?? 1], c: [0, 0.01, o.lean?.x || 0, o.lean?.z || 0], fn: (f, k) => {
      const t = f.t - (o.delay || 0), e = ease.out(seg(t, 0, o.grow ?? 0.22)), s = (1 + 0.5 * Math.exp(-t * 8)) * (1 - 0.5 * seg(k, 0.6, 1));
      f.mesh.position.copy(at(p)); f.C.y = Math.max(0.01, e); f.A.x = r * s; f.A.y = (o.r1 ?? r * 0.8) * s;
      f.ero = (o.ero || 0) + seg(k, o.fade ?? 0.55, 1);
    } });
}
/** Ring-shaped wall racing outward over the ground. */
export function shockWall(S, p, r, h, o = {}) {
  return fx(S, 'sig-col', once('col', () => grid(40, 24)), { pal: o.pal, life: o.life || 0.7, delay: o.delay, order: o.order ?? 14, glow: o.glow ?? 0.9, op: o.op,
    a: [1, 1, h, 1], b: [COL.wall, 0.2, 0.8, 1], c: [0, 1, 0, 0], fn: (f, k) => {
      const R = r * lerp(o.r0 ?? 0.15, 1, ease.out(k)); f.mesh.position.set(p.x, 0, p.z);
      f.A.set(R, R * (o.flare ?? 1.15), h * (1 - k * 0.6), 1); f.ero = k * 0.9;
    } });
}

export function warmShared(S) { for (const k of ['sig-screen', 'sig-sky', 'sig-card', 'sig-col']) fx(S, k, null); }
