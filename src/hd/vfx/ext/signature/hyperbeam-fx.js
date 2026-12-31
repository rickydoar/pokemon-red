// Bespoke pieces for Hyper Beam: the void backdrop, the charge core, torn streams of power,
// levitating boulders, the molten trench, focusing rings, the beam itself and the blast dome.
import * as THREE from 'three';
import { GEO } from '../../geo.js';
import { V, seg, ease, clamp, rand } from '../../stage.js';
import { camLimit, floorAt } from '../../../battle/framing.js';
import { place } from '../mind/cards.js';
import { defMat, fx, once, grid, CARD_VS, depthBehind } from './mats.js';
import { cine, rigOf } from './cam.js';

const HASH = /* glsl */`
float hbH(float n){ return fract(sin(n*91.345+7.13)*47453.5453); }
vec3 hbH3(float n){ return vec3(hbH(n), hbH(n+17.1), hbH(n+41.7)); }
`;
const RAMP = /* glsl */`
vec3 hbRamp(float k){ vec3 c = mix(uC0,uC1,aa(.2,k)); c = mix(c,uC2,aa(.5,k)); return mix(c,uC3,aa(.8,k)); }
`;

// ---------- batching ----------
// Many copies of one grid in a single draw. `normal` carries (index, count, random).
function batch(key, n, nu, nv) {
  return once(`hb-${key}${n}`, () => {
    const pos = [], nrm = [], uv = [], idx = [];
    for (let s = 0; s < n; s++) {
      const o = pos.length / 3, h = ((s * 0.618034 + 0.137) % 1);
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(0, 0, 0); nrm.push(s, n, h); uv.push(i / nu, j / nv); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1; idx.push(a, b, c, b, c + 1, c); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  });
}

// ---------- the void: the world drains to black and is pulled toward the core ----------
// uA: core position, pull. uB: flash, swirl, floor cover, 0.
const VOID_VS = /* glsl */`void main(){ vUv=uv; vO=position; vN=normal; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=project(vW); }`;
const VOID_FS = /* glsl */`
void main(){
  float T = uEro.z;
  vec3 d = normalize(vW-cameraPosition), L = snorm(uA.xyz-cameraPosition);
  vec3 X = snorm(cross(L, vec3(0.,1.,.013))), Y = cross(X,L);
  float cs = clamp(dot(d,L),-1.,1.), an = acos(cs);
  float u = atan(dot(d,Y), dot(d,X)+1e-5)/TAU;
  float sw = u + uB.y*.12/(an+.5);
  vec4 n = textureLod(uTex, vec2(sw*5., an*.5+T*1.3), 0.);
  vec4 m = textureLod(uTex, vec2(sw*9.+.3, an*.9+T*2.1), 0.);
  float streak = smoothstep(.74,.78, n.b*.75+m.r*.35);
  float near = exp(-an*3.);
  float far = smoothstep(.15,.5,an)*(1.-smoothstep(1.2,2.4,an));
  vec3 c = mix(uC0, uC1, exp(-an*2.6));
  float haze = texture2D(uTex, d.xz/(abs(d.y)+.3)*.2+T*.03).r;
  float hz = 1.-smoothstep(0.,.35,abs(d.y));
  c += uC1*smoothstep(.4,.8,haze)*.5*hz;
  c = mix(c, uC1*1.3, streak*far*.6*min(uA.w,1.));
  vec3 g = uC2*streak*far*(.04+.5*near)*uA.w + uC2*near*.3*uA.w;
  float thin = smoothstep(.86,.9, m.b*.8+n.r*.3);
  g += uC3*thin*far*.3*uA.w;
  g += uC2*uB.x*(.08+haze*.3+streak*.3+near*.5);
  float a = uEro.w*mix(uB.z, 1., smoothstep(-.35,-.02,d.y));
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('sig-hyperbeam-void', VOID_VS, VOID_FS, { side: THREE.BackSide });

/** Blackout backdrop. Drive st.pull, st.flash, st.k. */
export function blackout(C, pal, src, st) {
  const S = C.S;
  return fx(S, 'sig-hyperbeam-void', GEO.sphere(), { pal, life: 8, order: 1, glow: 0.97, side: THREE.BackSide, fn: (f, k, dt) => {
    f.mesh.position.copy(S.cam.position); f.mesh.scale.setScalar(40); f.pull = depthBehind(C, 5);
    const p = src(); f.A.set(p.x, p.y, p.z, st.pull); f.B.set(st.flash, st.swirl, 0.9, 0); f.op = st.k;
    st.flash *= Math.exp(-7 * dt);
  } });
}

// ---------- ground: darkness, fissures and the molten trench ----------
// Built in fight space: local z runs along the attack, origin under the attacker.
// uA: fissure growth, trench head (m), trench half width, heat. uB: darkness, trench start, crater growth, crater z.
// uC: light radius, light z, light strength, half width of the sheet.
const GROUND_H = /* glsl */`
float gLip(float x, float z){
  if (uA.z<.01) return 0.;
  float w = uA.z, ax = abs(x);
  float open = smoothstep(uB.y-.5, uB.y+1.5, z)*(1.-smoothstep(uA.y-1.2, uA.y+.3, z))*(1.-smoothstep(uB.w-2., uB.w, z));
  float n = textureLod(uTex, vec2(x*.21, z*.17), 1.).r;
  float q = (ax-w*1.3)/(w*.4);
  return exp(-q*q)*(.2+n*1.1)*w*.4*open*(1.-uEro.x);
}`;
const GROUND_VS = GROUND_H + /* glsl */`
void main(){
  float s = uv.x*2.-1.;
  float x = sign(s)*pow(abs(s),1.7)*uC.w, z = mix(-16., 30., uv.y);
  float h = gLip(x,z), e = .15;
  vN = vec3(gLip(x-e,z)-gLip(x+e,z), 2.*e, gLip(x,z-e)-gLip(x,z+e));
  vUv = uv; vO = vec3(x,h,z);
  vW = (modelMatrix*vec4(x, h+.06, z, 1.)).xyz;
  // Test depth a little above the soil so short grass does not poke through.
  vec3 toC = cameraPosition-vW; float dist = length(toC);
  float lift = min(dist*.5, .22/max(toC.y/dist,.08));
  gl_Position = projectionMatrix*viewMatrix*vec4(vW+toC/dist*min(lift,2.5),1.);
}`;
const GROUND_FS = RAMP + /* glsl */`
// Jagged radial fissures with cross breaks. Returns (crack, scorch).
vec2 gFiss(vec2 p, float R, float g, float seed){
  float r = length(p)/R;
  vec4 n = textureLod(uTex, p*.07+seed, 0.);
  vec4 m = textureLod(uTex, p*.23+seed, 0.);
  float an = atan(p.y,p.x+1e-5)/TAU+.5;
  float N = 8.; float s = an*N+(n.r-.5)*1.1+(m.r-.5)*.3; float i = mod(floor(s),N);
  float d = abs(fract(s)-.5)*r*TAU/N;
  float L = (.55+.5*hsh(i+seed*10.))*g;
  float w = .026*clamp(1.-r/max(L,.01),0.,1.)+.003;
  float cr = (1.-smoothstep(w*.7,w,d))*step(r,L);
  float s2 = an*N*2.+.5+(m.r-.5)*.6+(n.r-.5)*1.6; float d2 = abs(fract(s2)-.5)*r*TAU/(N*2.);
  cr = max(cr, (1.-smoothstep(w*.3,w*.5,d2))*step(r,L*.75)*step(.3,r));
  float web = smoothstep(.7,.76, n.g-r*.5)*(1.-smoothstep(g*.4,g*.6,r));
  float scorch = smoothstep(0.,.3,g*.8-r+(n.r-.5)*.5);
  return vec2(max(cr,web*.8), scorch)*step(.001,g);
}
void main(){
  float T = uEro.z, I = uEro.w, x = vO.x, z = vO.z, heat = uA.w;
  vec2 p = vec2(x,z);
  vec2 f1 = gFiss(p, 7., uA.x, .13);
  vec2 f2 = gFiss(p-vec2(0.,uB.w), 11., uB.z, .61);
  vec4 n = texture2D(uTex, p*.11); vec4 m = texture2D(uTex, p*vec2(.23,.12)+vec2(0.,-T*.25));
  float w = max(uA.z,.1)*(.8+.4*n.r);
  float ax = abs(x+(n.r-.5)*.5*w);
  float open = smoothstep(uB.y-.8, uB.y+1.2, z)*(1.-smoothstep(uA.y-1., uA.y+.4, z+(m.r-.5)*1.5))*(1.-smoothstep(uB.w, uB.w+2., z))*step(.01,uA.z);
  float t = ax/w;
  float lava = aa(0., 1.-t+(m.r-.5)*.4)*open;
  float crust = aa(.62, m.a*.7+n.r*.4+(1.-heat)*.5+t*.2);
  float lk = (1.05-t*.85)*heat+(m.r-.5)*.5-crust*.5;
  float burnt = (1.-smoothstep(1.2,3.,t+(n.r-.5)))*open;
  float side = aa(.72, n.g)*(1.-smoothstep(1.5,3.2,t))*open;
  float cr = length(p-vec2(0.,uB.w))/4.5;
  float pool = aa(0., uB.z*.85-cr+(n.r-.5)*.5)*step(.01,uB.z);
  float pk = (.95-cr*.8)*heat+(m.r-.5)*.5-crust*.5;
  float melt = max(lava, pool);
  float mk = lava>pool ? lk : pk;
  float crack = max(max(f1.x,f2.x), side)*(1.-melt);
  float scorch = max(max(f1.y,f2.y), burnt);
  float edge = (1.-smoothstep(.6,1.,abs(x)/uC.w))*smoothstep(0.,.12,vUv.y)*(1.-smoothstep(.8,1.,vUv.y));
  vec3 c = vec3(.006,.004,.01);
  float a = max(uB.x, scorch*.9);
  float lip = smoothstep(.03,.14,vO.y);
  vec3 N = snorm(vN);
  float inward = -sign(x)*N.x;
  vec3 rock = mix(vec3(.025,.018,.025), vec3(.08,.055,.06), aa(.93,N.y+(n.r-.5)*.1));
  rock = mix(rock, uC0*.8, aa(.25,inward+(m.r-.5)*.3)*heat);
  c = mix(c, rock, lip); a = max(a, lip);
  vec3 mc = mix(vec3(.04,.015,.02), hbRamp(mk), aa(.05,mk));
  c = mix(c, mc, melt);
  c = mix(c, mix(uC0,uC2,heat*.8), crack*min(1.,heat*1.5));
  a = max(a, max(melt,crack));
  vec3 g = mc*melt*smoothstep(.2,1.,mk)*.6*I + uC1*crack*heat*.8*I + uC1*max(burnt*(1.-lip),f2.y*.5)*.12*heat*I;
  float ld = length(p-vec2(0.,uC.y))/max(uC.x,.1);
  g += uC1*exp(-ld*ld*2.5)*uC.z;
  float fade = edge*(1.-uEro.x);
  gl_FragColor = outc(c, a*fade*uEro.y, g*fade*uEro.y);
}`;
defMat('sig-hyperbeam-ground', GROUND_VS, GROUND_FS);

/** One sheet carrying the darkness, the fissures, the trench and the crater. */
export function ground(C, pal, st, life = 6) {
  const f = fx(C.S, 'sig-hyperbeam-ground', once('hb-ground', () => grid(56, 80)), { pal, life, order: 2, glow: 1, fn: (f, k) => {
    if (f.t === 0) { f.mesh.position.set(C.home.x, 0, C.home.z); f.mesh.rotation.y = Math.atan2(C.dir.x, C.dir.z); }
    st.tick?.(f);
    f.A.set(st.fiss, st.head, st.w, st.heat); f.B.set(st.dark, st.start, st.crater, C.dist); f.C.set(st.lr, st.lz, st.li, 20);
    f.ero = seg(k, 0.75, 1);
  } });
  return f;
}

// ---------- the core ----------
// uA: charge, compression, flare length, seed.
const CORE_FS = RAMP + /* glsl */`
void main(){
  vec2 p = vUv*2.-1.; float r = length(p), an = atan(p.y,p.x+1e-5), u = an/TAU+.5;
  float T = uEro.z, I = uEro.w, ch = uA.x, sq = uA.y;
  float R = .2;
  float fr = floor(T*12.);
  float s = u*11.+T*.5; float i = mod(floor(s),11.); float f = abs(fract(s)-.5)*2.;
  float L = (.08+.3*hsh(i+fr*.71))*(.4+ch*.8)*(1.-sq*.6);
  float spike = r-(R+L*pow(1.-f,3.));
  float s2 = u*19.-T*.8; float i2 = mod(floor(s2),19.); float f2 = abs(fract(s2)-.5)*2.;
  float L2 = (.05+.14*hsh(i2+fr*.37+3.))*(.5+ch*.6)*(1.-sq*.6);
  spike = min(spike, r-(R+L2*pow(1.-f2,2.5)));
  float body = fill(spike);
  float ink = fill(spike-.022);
  vec4 n = textureLod(uTex, vec2(u*2.+r*2.-T*.8, r*1.4+T*.8), 0.);
  float sw = sin(an*3.+r*30.-T*16.);
  float k = r<R ? 1.3-(r/R)*.8+(n.r-.5)*.45+sw*.1+sq*.5 : .62-(r-R)*2.4;
  vec3 c = mix(uC0*.2, hbRamp(k), body);
  float a = ink;
  float edge = 1.-smoothstep(.6,1.,r);
  vec3 g = (uC3*smoothstep(.75,1.2,k)*body*.7 + uC2*body*.2 + uC1*exp(-max(r-R,0.)*9.)*.55*edge)*I;
  vec2 q = abs(p)/max(uA.z,.05);
  float fl = (1.-smoothstep(0.,1.,q.x))*exp(-abs(p.y)*90./(1.2-min(q.x,1.))) + exp(-abs(p.x)*110.)*(1.-smoothstep(0.,.55,q.y))*.5;
  g += mix(uC2,uC3,.6)*fl*I;
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('sig-hyperbeam-core', CARD_VS, CORE_FS);

/** Charge core of body radius st.r at src(). */
export function core(S, src, st, pal, o = {}) {
  return fx(S, 'sig-hyperbeam-core', null, { pal, life: o.life || 8, order: o.order ?? 22, glow: o.glow ?? 1, depthTest: o.depthTest ?? true, fn: (f, k) => {
    o.tick?.(st, k, f.t);
    place(S, f.mesh, src()); f.mesh.scale.setScalar(Math.max(0.001, (st.r / 0.2) * (1 + Math.sin(f.t * 47) * 0.04)));
    f.A.set(st.ch ?? 1, st.sq || 0, st.fl ?? 0.8, 0); f.mesh.visible = st.r > 0.01;
  } });
}

// ---------- streams of power torn out of the surroundings ----------
// Mesh sits on the core. uA: reach, drop to ground, width, progress. uB: speed, twist, mode (0 inward, 1 outward burst), window.
const STREAM_VS = HASH + /* glsl */`
vec3 sPath(float t, float id, vec3 h){
  float an = id*2.39996+h.x;
  float up = uB.z>.5 ? h.y*1.6-.3 : (h.y<.6 ? -1. : h.y*1.6-.9);
  float R = uA.x*(.6+.5*h.z);
  vec3 a = vec3(cos(an)*R, up<-.5 ? -uA.y : up*R*.7, sin(an)*R);
  if (uB.z>.5) { a.y = max(a.y, -uA.y*.8); return a*t + vec3(0., sin(t*3.14)*R*.12, 0.); }
  float e = t;
  float ang = an + uB.y*e*e*(1.5+h.x);
  float rr = R*(1.-e);
  float y = mix(a.y, 0., e) + sin(e*3.14159)*R*(up<-.5 ? .35 : .15)*(.5+h.z);
  return vec3(cos(ang)*rr, y, sin(ang)*rr);
}
void main(){
  float id = normal.x; vec3 h = hbH3(id*3.1+normal.z*10.);
  float ph = fract(uA.w*uB.x*(.7+.6*h.x)+h.z);
  float head = uB.z>.5 ? uA.w*(1.+uB.w)*(.8+.4*h.x) : ph*ph*(1.+uB.w);
  float t = clamp(head-uB.w*(1.-uv.y), 0., 1.);
  vec3 c = sPath(t,id,h), c2 = sPath(min(t+.02,1.),id,h)-sPath(max(t-.02,0.),id,h);
  vec3 w = (modelMatrix*vec4(c,1.)).xyz;
  vec3 side = cross(c2, cameraPosition-w); side = length(side)>1e-5 ? normalize(side) : vec3(0.,1.,0.);
  float prof = uB.z>.5 ? sin(uv.y*3.14159) : pow(uv.y,.8)*smoothstep(1.,.85,uv.y);
  w += side*(uv.x*2.-1.)*uA.z*prof*(.6+.8*h.y);
  vUv = uv; vO = vec3(h.x, t, ph); vN = side; vW = w; gl_Position = project(w);
}`;
const STREAM_FS = RAMP + /* glsl */`
void main(){
  float x = abs(vUv.x*2.-1.), l = vUv.y, I = uEro.w;
  float n = texture2D(uTex, vec2(vUv.x*.4+vO.x*7., l*.8-uEro.z*2.)).b;
  float f = (1.-x)*1.2+(n-.5)*.7-.25-uEro.x*1.3;
  float cov = aa(0.,f);
  float k = f*.75+l*.45-.1;
  vec3 c = hbRamp(k);
  gl_FragColor = outc(c, cov*.95*uEro.y, c*cov*I*(.25+.5*smoothstep(.6,1.,k))*uEro.y);
}`;
defMat('sig-hyperbeam-stream', STREAM_VS, STREAM_FS);

/** Streams converging on src() for `life` seconds. */
export function drain(S, src, n, reach, life, pal, o = {}) {
  return fx(S, 'sig-hyperbeam-stream', batch('stream', n, 1, 20), { pal, life, order: 14, glow: 1, a: [reach, 1, o.w || 0.16, 0], b: [o.speed || 1.6, o.twist ?? 1.2, 0, o.win || 0.45], fn: (f, k) => {
    const p = src(); f.mesh.position.copy(p); f.A.y = p.y; f.A.w = f.t;
    f.A.z = (o.w || 0.16) * Math.min(1, f.t * 5); f.ero = seg(k, 0.85, 1);
  } });
}
/** Shards of light hurled outward from p. */
export function shardsOut(S, p, n, reach, life, pal, o = {}) {
  return fx(S, 'sig-hyperbeam-stream', batch('stream', n, 1, 20), { pal, life, order: 18, glow: 1, delay: o.delay, a: [reach, p.y, o.w || 0.2, 0], b: [1, 0, 1, o.win || 0.5], fn: (f, k) => {
    f.mesh.position.copy(p); f.A.w = ease.out(k); f.ero = seg(k, 0.5, 1);
  } });
}

// ---------- boulders ----------
function rocks(n) {
  return once(`hb-rocks${n}`, () => {
    const base = new THREE.IcosahedronGeometry(1, 1), bp = base.attributes.position;
    const pos = [], nrm = [], uv = [], a = V(), b = V(), c = V(), e1 = V(), e2 = V();
    let seed = 7; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let s = 0; s < n; s++) {
      const sx = 0.8 + R() * 0.6, sy = 0.55 + R() * 0.5, sz = 0.8 + R() * 0.5, off = R() * 50, h = R();
      const warp = (i, o) => { o.fromBufferAttribute(bp, i); const k = 0.75 + 0.45 * Math.abs(Math.sin(o.x * 3.1 + o.y * 5.3 + o.z * 7.7 + off)); return o.set(o.x * k * sx, o.y * k * sy, o.z * k * sz); };
      for (let i = 0; i < bp.count; i += 3) {
        warp(i, a); warp(i + 1, b); warp(i + 2, c);
        e1.subVectors(b, a).cross(e2.subVectors(c, a)).normalize();
        for (const q of [a, b, c]) { pos.push(q.x, q.y, q.z); nrm.push(e1.x, e1.y, e1.z); uv.push(s, h); }
      }
    }
    base.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
  });
}
// uA: inner radius, outer radius, height, size. uB: time, mode (0 levitate, 1 blast, 2 trench spray), release time, length.
// uC: light position (world), light strength.
const ROCK_VS = HASH + /* glsl */`
mat3 rRot(vec3 ax, float a){ ax = normalize(ax); float s=sin(a), c=cos(a), o=1.-c;
  return mat3(o*ax.x*ax.x+c, o*ax.x*ax.y+ax.z*s, o*ax.z*ax.x-ax.y*s, o*ax.x*ax.y-ax.z*s, o*ax.y*ax.y+c, o*ax.y*ax.z+ax.x*s, o*ax.z*ax.x+ax.y*s, o*ax.y*ax.z-ax.x*s, o*ax.z*ax.z+c); }
void main(){
  float id = uv.x; vec3 h = hbH3(id*1.7+uv.y*31.); vec3 h2 = hbH3(id*5.3+3.);
  float t = uB.x, an = id*2.39996+h.x*.5;
  float size = uA.w*(.3+1.*h.z*h.z);
  vec3 c; float spin = t*(.6+h2.x*1.5)+id;
  if (uB.y<.5) {
    float R = mix(uA.x,uA.y,h.y);
    float k = clamp((t-h2.y*.45)/.8,0.,1.); k = 1.-(1.-k)*(1.-k);
    // local +z is the attack, uB.w the lens side. Fan around the far flank, clear of the line of fire.
    float ang = 1.75+(fract(id*.618034+h.x*.1)-.5)*2.9+t*.3*(h2.z-.3);
    c = vec3(-uB.w*sin(ang)*R, -.3+k*(uA.z*(.25+.9*h2.x)+.3), cos(ang)*R);
    c += (hbH3(floor(t*30.)+id)-.5)*.06*k;
    size *= smoothstep(0.,.15,k);
    float rt = t-uB.z;
    if (rt>0.) { vec3 o = normalize(vec3(c.x, .3+h.y*.6, c.z)); c += o*rt*(8.+10.*h.x); c.y -= 9.*rt*rt; size *= 1.-smoothstep(.3,.7,rt); spin += rt*10.; }
  } else if (uB.y<1.5) {
    float tt = max(t-h2.y*.12,0.);
    vec3 o = vec3(cos(an),0.,sin(an));
    if (o.x>.3) { o.x *= .45; size *= .6; }
    c = o*(uA.x+tt*uA.y*(.5+.8*h.y)); c.y = .2+tt*uA.z*(.5+.8*h2.x)-11.*tt*tt;
    size *= smoothstep(0.,.05,tt)*(1.-smoothstep(uB.z*.7,uB.z,t))*smoothstep(-.5,.2,c.y); spin = tt*8.+id;
  } else {
    float z = h.x*uB.w; float tt = t-z/uB.w*uB.z; float sd = h.y<.5?-1.:1.;
    float q = max(tt,0.);
    c = vec3(sd*(uA.x+q*uA.y*(.4+.8*h2.z)), .1+q*uA.z*(.5+.8*h2.x)-12.*q*q, z+q*3.);
    if ((mat3(modelMatrix)*vec3(sd,0.,0.)).x>0.) { size *= .55; c.y *= .6; }
    size *= step(0.,tt)*(1.-smoothstep(.6,1.,q))*smoothstep(-.3,.1,c.y); spin = q*10.+id;
  }
  size *= smoothstep(1.5,4.,distance(cameraPosition,(modelMatrix*vec4(c,1.)).xyz));
  mat3 M = rRot(h2-.5+vec3(.01,.02,.03), spin);
  vUv = uv; vO = position+h*3.;
  vN = normalize(mat3(modelMatrix)*(M*normal));
  vW = (modelMatrix*vec4(c+M*position*max(size,0.),1.)).xyz; gl_Position = project(vW);
}`;
const ROCK_FS = /* glsl */`
void main(){
  vec3 N = snorm(vN), V = snorm(cameraPosition-vW), L = snorm(uC.xyz-vW);
  float l = dot(N,L);
  vec3 c = mix(vec3(.04,.032,.05), vec3(.13,.105,.14), aa(.4, N.y+N.x*.3));
  c = mix(c, uC0*.5+vec3(.04,.02,.02), aa(.2,l)*uC.w);
  c = mix(c, uC1*.8, aa(.7,l)*uC.w);
  vec4 n = texture2D(uTex, vO.xy*.22+vO.z*.13);
  float vein = aa(.86, n.g)*uC.w*step(.45,fract(vUv.y*7.));
  c = mix(c, uC2, vein);
  float rim = aa(.7, 1.-abs(dot(N,V)))*clamp(l+.5,0.,1.)*uC.w;
  vec3 g = uC1*(vein*.7+rim*.5)*uEro.w;
  gl_FragColor = outc(c, uEro.y, g*uEro.y);
}`;
defMat('sig-hyperbeam-rock', ROCK_VS, ROCK_FS, { depthWrite: true });

/**
 * A swarm of boulders in one draw. mode 0 levitates around p until f.release(); 1 blasts outward;
 * 2 sprays from both sides of a trench of length o.len along o.dir.
 */
export function boulders(S, p, n, pal, o = {}) {
  const mode = o.mode || 0, life = o.life || 1.4;
  const f = fx(S, 'sig-hyperbeam-rock', rocks(n), { pal, life: mode ? life : 8, order: 6, glow: 1, side: THREE.FrontSide,
    a: [o.r0 ?? 1.5, o.r1 ?? 4, o.h ?? 3, o.s ?? 0.4], b: [0, mode, mode === 0 ? 1e4 : mode === 1 ? life : o.travel || 0.4, o.len || 1], fn: (f) => {
      if (f.t === 0) { f.mesh.position.set(p.x, 0, p.z); if (o.dir) f.mesh.rotation.y = Math.atan2(o.dir.x, o.dir.z); }
      f.B.x = f.t; const L = typeof o.light === 'function' ? o.light() : o.light || p; f.C.set(L.x, L.y, L.z, o.lit ?? 1);
      if (mode === 0) { f.B.w = Math.cos(f.mesh.rotation.y) >= 0 ? 1 : -1; if (f.t > f.B.z + 0.75) f.kill(); }
    } });
  f.release = () => { f.B.z = f.t; };
  return f;
}

// ---------- focusing rings ----------
// Each ring is a heavy collar of three bevelled blades with clamps biting inward.
// uA: first z, spacing, radius, reveal (in rings). uB: unused, time since fire, collapse, spin.
// uC: radius growth per ring, thickness, beam length, travel time.
const RING_VS = /* glsl */`
void main(){
  float id = normal.x;
  float z = uA.x+id*uA.y;
  float rv = clamp(uA.w-id,0.,1.);
  float pop = rv<=0. ? 0. : 1.+(1.-rv)*(1.-rv)*1.2;
  float since = uB.y-(z/max(uC.z,.1))*uC.w;
  float kick = since>0. ? exp(-since*8.) : 0.;
  float R = (uA.z+id*uC.x)*pop*(1.+kick*.35+uB.z*1.5);
  float dirn = mod(id,2.)<.5 ? 1. : -1.;
  float an = uv.x*6.28318 + dirn*(uEro.z*uB.w+max(uB.y,0.)*5.+(1.-rv)*3.)+id*1.3;
  // cross-section: a flattened diamond swept around the axis
  float th = uC.y*step(.001,rv);
  float sec = fract(uv.x*3.);
  float blade = smoothstep(.03,.1,sec)*(1.-smoothstep(.9,.97,sec));
  float clampK = (1.-smoothstep(.04,.08,abs(sec-.5)));
  float cs = uv.y*6.28318;
  float rad = cos(cs), ax = sin(cs);
  float wR = th*(.14+.26*blade)+(rad>0. ? clampK*th*.7 : clampK*th*.25), wZ = th*(.14+.3*blade+clampK*.15);
  float rr = R+rad*wR;
  vec3 p = vec3(cos(an)*rr, sin(an)*rr, z+ax*wZ+kick*.4);
  vUv = vec2(sec, uv.y); vO = vec3(rad, kick, blade+clampK);
  vN = normalize(mat3(modelMatrix)*vec3(cos(an)*rad, sin(an)*rad, ax));
  vW = (modelMatrix*vec4(p,1.)).xyz; gl_Position = project(vW);
}`;
const RING_FS = /* glsl */`
void main(){
  float rad = vO.x, kick = vO.y, I = uEro.w, T = uEro.z;
  float hoop = 1.-step(.3,vO.z);
  float n = texture2D(uTex, vec2(vUv.x*2.,vUv.y)).r;
  if (uB.z>0. && n*.8+.1<uB.z) discard;
  vec3 N = snorm(vN), V = snorm(cameraPosition-vW);
  float inner = aa(.45, -rad);
  float outer = aa(.93, rad);
  float run = (1.-aa(.18,abs(rad+.05)))*step(.25,fract(vUv.x*6.-T*2.));
  vec3 c = mix(vec3(.03,.02,.04)+uC0*.08, uC0*.5+vec3(.05,.04,.05), aa(.35,N.y*.8+dot(N,V)*.3));
  c = mix(c, uC1, inner);
  c = mix(c, uC2, aa(.75,-rad));
  c = mix(c, uC2, max(outer*.8, run));
  c = mix(c, uC2, hoop);
  c = mix(c, uC2, kick*.4);
  vec3 g = (uC1*inner*.5+uC2*(outer+run+hoop)*.5+uC1*kick*.4)*I;
  gl_FragColor = outc(c, uEro.y, g*uEro.y);
}`;
defMat('sig-hyperbeam-ring', RING_VS, RING_FS, { depthWrite: true });

/** A row of focusing rings along a -> b. Drive st.rev, st.fire (seconds since release, <0 before), st.out. */
export function focusRings(S, a, b, n, st, pal, o = {}) {
  return fx(S, 'sig-hyperbeam-ring', batch('ring', n, 120, 6), { pal, life: 8, order: 7, glow: 1, fn: (f) => {
    const A = a(), B = b(), L = A.distanceTo(B);
    f.mesh.position.copy(A); f.mesh.lookAt(B);
    const z0 = L * (o.from ?? 0.16), z1 = L * (o.to ?? 0.78);
    f.A.set(z0, n > 1 ? (z1 - z0) / (n - 1) : 0, st.r, st.rev);
    f.B.set(0, st.fire, st.out, o.spin ?? 1.5);
    f.C.set(o.grow ?? 0.12, o.th ?? 0.7, L, o.travel || 0.4);
  } });
}

// ---------- the beam ----------
// uA: tail, head, radius, length. uB: layer (0 body, 1 sheath, 2 pillar), first ring z (pillar: depth push), ring spacing, ring count.
// uC: flare, surge, muzzle radius, flow.
const BEAM_VS = /* glsl */`
float bProf(float z, float t){
  float r = uA.z*mix(uC.z, 1., smoothstep(0., 2.2, z));
  if (uB.x>1.5) r = uA.z*(1.+.9*exp(-z*.6)+.3*t*t);
  if (uB.w>.5) { // pinched at each ring, swelling between
    float q = (z-uB.y)/max(uB.z,.1);
    float inR = step(-.5,q)*step(q,uB.w-.5);
    float d = abs(fract(q+.5)-.5);
    r *= 1.+inR*(.22*smoothstep(0.,.5,d)-.14);
  }
  r *= 1.+uC.x*smoothstep(.7,1.,t);
  return r;
}
void main(){
  float l = uv.y, t = mix(uA.x,uA.y,l), T = uEro.z, an = uv.x*6.28318, z = t*uA.w;
  float r = bProf(z,t);
  float n = textureLod(uTex, vec2(uv.x*2., z*.07-T*3.), 1.5).r-.5;
  bool sh = uB.x>.5 && uB.x<1.5;
  r *= 1.+n*(sh?.35:.2)+.05*sin(z*2.3-T*50.);
  float cap = clamp((1.-l)*(uA.y-uA.x)*uA.w/(uA.z*1.6+.01),0.,1.);
  if (uA.y<.999) r *= sqrt(max(1.-(1.-cap)*(1.-cap),0.));
  r *= mix(.4,1.,smoothstep(0.,.04,l));
  vec3 d = vec3(cos(an),sin(an),0.);
  vUv = vec2(uv.x,z); vO = vec3(l,t,r);
  vW = (modelMatrix*vec4(d*r+vec3(0.,0.,z),1.)).xyz; vN = normalize(mat3(modelMatrix)*d);
  vec4 mv = viewMatrix*vec4(vW,1.);
  if (uB.x>1.5 && mv.z<-.1) mv.xyz *= (-mv.z+uB.y)/(-mv.z); // pillars stand behind the fighter
  gl_Position = projectionMatrix*mv;
}`;
const BEAM_FS = RAMP + /* glsl */`
void main(){
  float T = uEro.z*uC.w, I = uEro.w, l = vO.x, z = vUv.y;
  vec3 V = snorm(cameraPosition-vW); float ndv = abs(dot(snorm(vN),V));
  float u = vUv.x+z*.025-T*.4;
  vec4 a = texture2D(uTex, vec2(u*3., z*.04-T*3.2));
  vec4 b = texture2D(uTex, vec2(u*5.+.37, z*.07-T*4.6)+(a.r-.5)*.12);
  float n = a.b*.6+b.b*.4;
  float ends = smoothstep(0.,.05,l);
  float tailF = uB.x>1.5 ? (1.-smoothstep(.55,1.,vO.y)) : 1.;
  if (uB.x>.5 && uB.x<1.5) {
    // long torn ribbons of plasma wound around the body
    float s = texture2D(uTex, vec2(vUv.x*4.-z*.05+T*.7, z*.025-T*2.2)).b;
    float f = (s-.5)*2.2+(b.b-.5)*.6-.42-uEro.x*1.3-(1.-ends)-(1.-ndv)*.2;
    float cov = aa(0.,f);
    vec3 c = mix(uC0*.7, uC1, aa(.08,f)); c = mix(c,uC2,aa(.3,f));
    float back = gl_FrontFacing ? .6 : 1.;
    gl_FragColor = outc(c, cov*.9*back*uEro.y, c*cov*I*.3*back*uEro.y); return;
  }
  float f = ndv*1.6+(n-.5)*.7-.16-uEro.x*1.6-(1.-ends)*.8-(1.-tailF)*1.6;
  if (f<0.) discard;
  float dia = abs(fract(z*.22-T*2.5)-.5)*2.;
  float k = pow(ndv,1.8)*1.02-.08+(n-.5)*.6+(a.r-.5)*.2+(.5-dia)*.35*ndv+uC.y*.12;
  vec3 c = mix(uC0*.3, uC0, aa(.1,f));
  c = mix(c, uC1, aa(.22,k)); c = mix(c, uC2, aa(.52,k));
  float hot = aa(.8,k); c = mix(c,uC3,hot);
  float fil = aa(.8, b.b*.75+a.b*.35)*(1.-hot)*aa(.15,k);
  c = mix(c,uC3,fil*.6);
  vec3 g = (uC3*hot*.45+uC2*smoothstep(.45,.9,k)*.25+uC1*.12+uC2*fil*.3)*I;
  gl_FragColor = outc(c, uEro.y, g*uEro.y);
}`;
defMat('sig-hyperbeam-beam', BEAM_VS, BEAM_FS, { depthWrite: true });
defMat('sig-hyperbeam-sheath', BEAM_VS, BEAM_FS);

const _e = V();
/**
 * Beam from src() to dst(). st: { head 0..1, tail 0..1, r (scale), ero, kick }.
 * o.rings: { n, from, to } to pinch the body at the focusing rings.
 */
export function beam(S, src, dst, r, st, pal, o = {}) {
  const layer = o.layer || 0;
  return fx(S, layer === 1 ? 'sig-hyperbeam-sheath' : 'sig-hyperbeam-beam', once('hb-beam', () => grid(32, 64)), { pal, life: o.life || 8, order: o.order ?? (layer === 1 ? 12 : 10), glow: o.glow ?? 1, fn: (f, k) => {
    o.tick?.(st, f.t, k);
    const a = src(), b = dst(), L = Math.max(0.3, a.distanceTo(b));
    f.mesh.position.copy(a);
    if (Math.abs(b.y - a.y) > L * 0.98) f.mesh.rotation.set(-Math.PI / 2, 0, 0); else f.mesh.lookAt(_e.copy(b));
    const tail = Math.min(0.98, st.tail || 0);
    f.A.set(tail, Math.max(tail + 0.01, st.head), r * (st.r ?? 1) * (1 + Math.sin(f.t * 41) * 0.03), L);
    const R = o.rings;
    if (R && R.n > 1) f.B.set(layer, L * R.from, (L * (R.to - R.from)) / (R.n - 1), R.n); else f.B.set(layer, o.behind || 0, 1, 0);
    f.C.set(o.flare ?? 0.3, st.kick || 0, o.r0 ?? 0.35, o.flow ?? 1);
    f.ero = st.ero || 0; f.mesh.visible = st.head > 0.005 && (st.r ?? 1) > 0.01;
  } });
}
/** Pillar driven into the sky. */
export function skyPillar(S, p, r, h, life, pal, o = {}) {
  const a = V(p.x, -0.2, p.z), b = V(p.x, h, p.z), st = { head: 0, tail: 0, r: 1, ero: 0 };
  return beam(S, () => a, () => b, r, st, pal, { layer: 2, life, behind: o.behind, flare: 0.2, flow: 0.7, order: o.order ?? 11, glow: o.glow, tick: (s, t, k) => {
    s.head = ease.out(seg(t, 0, 0.2)); s.r = (1 + 0.8 * Math.exp(-t * 9)) * (1 - 0.85 * ease.in(seg(k, 0.45, 1)));
    s.ero = seg(k, 0.55, 1) * 0.8; s.kick = Math.exp(-t * 6);
  } });
}

// ---------- blast dome ----------
// uA: progress, clearing of the near face, seed, layer.
const DOME_VS = /* glsl */`
void main(){
  float T = uEro.z;
  vec2 q = position.xz*.45+vec2(position.y*.3+uA.z, -T*.25);
  vec4 n = textureLod(uTex, q, 1.);
  vec4 m = textureLod(uTex, q*2.1+.3, 1.);
  float d = 1.+((n.r-.5)*.3+(n.a-.35)*.2+(m.a-.35)*.08)*(uA.w>.5?.3:1.);
  vUv = uv; vO = position; vN = normalize(mat3(modelMatrix)*position);
  vW = (modelMatrix*vec4(position*d,1.)).xyz; gl_Position = project(vW);
}`;
const DOME_FS = RAMP + /* glsl */`
vec4 tri(vec3 p, float T){
  vec3 w = abs(normalize(p)); w = w*w*w; w /= (w.x+w.y+w.z);
  return texture2D(uTex, p.zy+vec2(uA.z,-T))*w.x + texture2D(uTex, p.xz+vec2(uA.z,T*.3))*w.y + texture2D(uTex, p.xy+vec2(uA.z+.5,-T))*w.z;
}
void main(){
  float T = uEro.z, I = uEro.w, k = uA.x;
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN);
  float facing = dot(N,V), ndv = abs(facing), fr = 1.-ndv, h = vO.y;
  vec4 n = tri(vO*.55, T*.35); vec4 m = tri(vO*1.3+.17, T*.6);
  if (uA.w>.5) { // outer pressure shell
    float s = aa(.0, fr-.8+(m.r-.5)*.9+(n.r-.5)*.8);
    float cov = s*(1.-uEro.x)*(1.-h*.6);
    vec3 c = mix(uC1,uC2,aa(.85,fr));
    gl_FragColor = outc(c, cov*.45*uEro.y, c*cov*I*.3*uEro.y); return;
  }
  float nz = (n.r-.5)*1.6+(m.r-.5)*.8;
  float cell = (n.a-.4)*1.8+(m.a-.4)*1.1;
  float f = .75+nz*.6-uEro.x*1.5-h*.3*uEro.x;
  float cov = aa(0.,f);
  bool front = uA.w<-.5 ? false : facing>0.;
  // the near face thins to a veil over the fighter and keeps solid billows low and at the rim
  float o = (ndv-1.1+uA.y)+nz*.6+cell*.3-.5*(1.-smoothstep(.0,.35,h));
  float open = front ? aa(0.,o) : 0.;
  float veil = front ? open*(.18+.3*aa(.3,cell+nz*.5)) : 0.;
  float heat = .5-k*.45 + cell*.7 + nz*.45 + (1.-h)*.35 - uEro.x*.4;
  heat += front ? (fr-.6)*.3 : (ndv-.5)*.3;
  heat -= (1.-smoothstep(0.,.3,f))*.35;
  vec3 c = mix(uC0*.35, uC0, aa(-.05,heat));
  c = mix(c,uC1,aa(.22,heat)); c = mix(c,uC2,aa(.52,heat)); c = mix(c,uC3,aa(.85,heat));
  float a = cov*(1.-open);
  float lipO = front ? (aa(-.06,o)-open)*step(.01,uA.y) : 0.;
  c = mix(c,uC2,lipO*.8);
  vec3 g = c*a*I*(.08+.45*smoothstep(.5,1.,heat)) + uC1*lipO*cov*.3*I + uC1*veil*cov*.5*I;
  gl_FragColor = outc(mix(c,uC1,open), (a*.97+veil*cov*.5)*uEro.y, g*uEro.y);
}`;
defMat('sig-hyperbeam-dome', DOME_VS, DOME_FS);

/** Cataclysmic dome. The far half draws behind the action; the near half burns open over the fighter. */
export function blastDome(S, p, r, life, pal, o = {}) {
  const seed = rand(0, 5);
  const mk = (side, layer, s, order) => fx(S, 'sig-hyperbeam-dome', GEO.dome(), { pal: layer > 0 ? o.pal2 || pal : pal, life: layer > 0 ? life * 0.6 : life, side, order, glow: o.glow ?? 1, a: [0, 0, seed, layer], fn: (f, k) => {
    const e = 1 - (1 - Math.min(1, f.t / (o.grow || 0.45))) ** 4;
    const R = r * s * (0.15 + 0.85 * e + 0.12 * k);
    f.mesh.position.set(p.x, -0.1, p.z); f.mesh.scale.set(R, R * (o.flat ?? 0.85), R);
    f.A.x = k; f.A.y = (o.clear ?? 0.6) * ease.out(seg(f.t, o.hold ?? 0.12, (o.hold ?? 0.12) + 0.45));
    f.ero = layer > 0 ? seg(k, 0.3, 1) : seg(k, 0.45, 1) * 1.1;
  } });
  const out = [mk(THREE.BackSide, -1, 1, 8), mk(THREE.FrontSide, 0, 1, 15)];
  if (o.shell !== false) out.push(mk(THREE.DoubleSide, 1, 1.2, 16));
  return out;
}

export function warmHyperbeam(S) {
  for (const k of ['void', 'ground', 'core', 'stream', 'rock', 'ring', 'beam', 'sheath', 'dome']) fx(S, `sig-hyperbeam-${k}`, null);
}

// ---------- camera dolly ----------
/**
 * A scripted dolly riding on the shared camera rig, so cuts, punches and hand-back still work.
 * path(k, pos, look) fills both points and returns { fov, roll }.
 */
export function dolly(C, dur, path, e = ease.lin) {
  const R = rigOf(C);
  cine(C, { on: 'both', dur, e });
  const sh = R.shot, base = Object.getPrototypeOf(R).solve, A = C.B.arena;
  R.solve = function (s, k) {
    if (s !== sh) return base.call(this, s, k);
    const o = path(k, this.pos, this.look) || {};
    const lim = (camLimit(A) || 26) - 0.4, hr = Math.hypot(this.pos.x, this.pos.z);
    if (hr > lim) { this.pos.x *= lim / hr; this.pos.z *= lim / hr; }
    this.pos.y = clamp(this.pos.y, Math.max(0.5, floorAt(A, this.pos.x, this.pos.z) + 0.5), C.S.indoor ? 9 : 16);
    const asp = C.S.cam.aspect || 1.78; let fov = o.fov || 55;
    if (asp < 1.6) { // keep the width of the shot on tall screens
      fov = Math.min(80, (Math.atan(Math.tan((fov * Math.PI) / 360) * (1.6 / asp) ** 0.7) * 360) / Math.PI);
      this.pos.lerp(this.look, -0.35 * clamp(1.6 - asp, 0, 1));
    }
    this.fov = fov + this.punch; this.roll = (o.roll || 0) * this.side;
  };
  R.solve(sh, 0); R.write(true);
  if (R.cur) { R.cur.pos.copy(R.pos); R.cur.look.copy(R.look); R.cur.fov = R.fov; }
}
