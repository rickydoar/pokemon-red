// Bespoke pieces for Fire Blast: the 大 glyph, the miniature sun and its corona, swarms of flame
// tongues, the comet trail and the firestorm funnel.
import * as THREE from 'three';
import { GEO } from '../../geo.js';
import { V, seg, ease, rand } from '../../stage.js';
import { place } from '../mind/cards.js';
import { defMat, fx, once, grid, CARD_VS, MESH_VS } from './mats.js';

const FIRE = /* glsl */`
vec3 fbRamp(float k){
  vec3 c = mix(uC0*.45, uC0, aa(-.1,k));
  c = mix(c,uC1,aa(.2,k)); c = mix(c,uC2,aa(.52,k)); return mix(c,uC3,aa(.85,k));
}
`;
// Keeps a piece where it is on screen but tests depth `m` meters further back, so it
// stands behind a fighter of any size.
const PUSH = /* glsl */`
vec4 behindBy(vec3 w, float m){
  vec4 mv = viewMatrix*vec4(w,1.);
  if (m>0. && mv.z<-.1) mv.xyz *= (-mv.z+m)/(-mv.z);
  return projectionMatrix*mv;
}
`;
const HASH = /* glsl */`
float fbH(float n){ return fract(sin(n*78.233+3.71)*43758.5453); }
vec3 fbH3(float n){ return vec3(fbH(n), fbH(n+13.7), fbH(n+29.3)); }
`;

// ---------- the glyph 大 ----------
// Skeleton shared by the shader and the spawn points: [x0,y0, cx,cy, x1,y1].
export const DAI = {
  o: [0, 0.24],
  arms: [
    [0, 0.24, 0.03, 0.6, 0.02, 0.9],
    [0, 0.24, -0.42, 0.22, -0.84, 0.2],
    [0, 0.24, 0.42, 0.26, 0.84, 0.3],
    [0, 0.24, -0.04, -0.52, -0.86, -0.88],
    [0.04, 0.2, 0.3, -0.5, 0.92, -0.84],
  ],
};
/** Point on arm i at t, in glyph units. */
export function daiAt(i, t) {
  const [ax, ay, cx, cy, bx, by] = DAI.arms[i], s = 1 - t;
  return [s * s * ax + 2 * s * t * cx + t * t * bx, s * s * ay + 2 * s * t * cy + t * t * by];
}
const v2 = (x, y) => `vec2(${x.toFixed(3)},${y.toFixed(3)})`;
const arm = (i) => { const a = DAI.arms[i]; return `${v2(a[0], a[1])},${v2(a[2], a[3])},${v2(a[4], a[5])}`; };

// uA: growth, heat pulse, card extent, layer (0 body, 1 echo). uB: seed, flame reach, weight, depth push.
const DAI_FS = FIRE + /* glsl */`
vec2 bz(vec2 a, vec2 c, vec2 b, float t){ float s=1.-t; return s*s*a+2.*s*t*c+t*t*b; }
// Brush width along each stroke.
float bw(int i, float t){
  if (i==0) return .1+.035*smoothstep(.7,1.,t);
  if (i==1) return .075+.02*smoothstep(.8,1.,t);
  if (i==2) return .075+.035*smoothstep(.72,.95,t);
  if (i==3) return mix(.105,.012,pow(t,1.8));
  return mix(.055,.135,smoothstep(.05,.9,t));
}
// Returns (signed distance, along 0..1, across 0..1).
vec3 stroke(vec2 p, int i, vec2 a, vec2 c, vec2 b, float g, float wt){
  vec3 best = vec3(9.,0.,0.);
  vec2 prev = a;
  for (int j=1;j<=8;j++){
    float t1 = float(j)/8.*g, t0 = float(j-1)/8.*g;
    vec2 q = bz(a,c,b,t1);
    vec2 pa = p-prev, ba = q-prev;
    float L = max(length(ba),1e-4); vec2 T = ba/L;
    float h = clamp(dot(pa,T)/L,0.,1.);
    float t = mix(t0,t1,h);
    float w = bw(i,t)*wt;
    if (g<.999) w *= mix(1.,.4,smoothstep(g-.3,g,t));
    float l = length(pa-ba*h), d = l-w;
    if (j==8 && g>.99 && i!=3) {
      // chiselled brush ends
      vec2 r = p-q; float al = dot(r,T), ac = dot(r,vec2(-T.y,T.x));
      if (al>-w) {
        // up points to the upper side of the stroke (or its right for the head)
        vec2 nrm = vec2(-T.y,T.x); float up = (i==0 ? (nrm.x<0.?-ac:ac) : (nrm.y<0.?-ac:ac));
        float cap = i==4 ? al-w*.3-up*.7 : i==0 ? al-w*.6+up*.3 : i==1 ? al-w*.6-up*.3 : al-w*.6+up*.4;
        float side = abs(ac)-w;
        d = al>0. ? max(max(side,cap), l-w*1.25) : max(d,cap);
      }
    }
    if (d<best.x) best = vec3(d, t, l/max(w,.01));
    prev = q;
  }
  return best;
}
vec3 pick(vec3 r, vec3 s, float k){ return vec3(smin(r.x,s.x,k), s.x<r.x ? s.yz : r.yz); }
vec3 dai(vec2 p, float g, float wt){
  vec3 r = stroke(p,0,${arm(0)},g,wt);
  r = pick(r, stroke(p,1,${arm(1)},g,wt), .03);
  r = pick(r, stroke(p,2,${arm(2)},g,wt), .03);
  r = pick(r, stroke(p,3,${arm(3)},g,wt), .04);
  return pick(r, stroke(p,4,${arm(4)},g,wt), .04);
}
void main(){
  vec2 e = vUv*2.-1., p = e*uA.z;
  float T = uEro.z, I = uEro.w, g = max(uA.x,.04), ero = uEro.x, wt = uB.z;
  float box = 1.-smoothstep(.85,1.,max(abs(e.x),abs(e.y)));
  vec4 n = texture2D(uTex, p*vec2(.55,.4)+vec2(uB.x,-T*1.1));
  vec4 m = texture2D(uTex, p*vec2(1.1,.7)+vec2(uB.x+.37,-T*1.9));
  vec2 q = p+(vec2(n.r,m.r)-.5)*(.018+ero*.5);
  vec3 D = dai(q,g,wt);
  float d = D.x;
  if (uA.w>.5) { // echo: an outline of the glyph thrown outward
    float o = fill(abs(d)-.018*(1.-ero)-.004);
    gl_FragColor = outc(uC2, o*(1.-ero)*uEro.y*box, uC1*o*I*.6*(1.-ero)*uEro.y*box); return;
  }
  // flames stream up off the strokes and outward from the heart
  vec2 outw = normalize(p-vec2(0.,.24)+1e-4);
  vec4 s1 = texture2D(uTex, vec2(p.x*.9+uB.x+(n.r-.5)*.15, p.y*.35-T*1.5));
  float tongue = s1.b*.7+m.b*.3;
  float reach = uB.y*(.15+1.6*smoothstep(.35,.85,tongue))*(1.-.5*smoothstep(.5,.9,p.y));
  vec2 sway = vec2((n.r-.5)*.16, 0.);
  float f1 = dai(q-vec2(0.,reach)-sway, g, wt*.85).x;
  float f2 = dai(q-outw*reach*.8-vec2(0.,reach*.3)+sway, g, wt*.75).x;
  float lick = min(min(f1,f2), d-.05)+(m.r-.5)*.07;
  float burn = ero*1.4-(n.r*.6+m.r*.4);
  float cut = ero>0. ? aa(0.,.3-burn) : 1.;
  float body = fill(d)*cut;
  float ink = fill(d-.022)*cut;
  float fl = fill(lick)*cut;
  float depth = clamp(-d/.1,0.,1.3);
  float flow = texture2D(uTex, vec2(D.z*.3+uB.x+step(0.,p.x)*.37, D.y*.8-T*1.8)).b;
  float k = depth*1.0-.1+(flow-.5)*.55+(m.r-.5)*.2+uA.y*.3-ero*.6;
  vec3 c = mix(uC0, uC1, aa(.14,k)); c = mix(c,uC2,aa(.48,k));
  float hot = aa(.8,k); c = mix(c,uC3,hot);
  float fk = -lick*9.+(tongue-.5)*.8;
  vec3 fc = mix(uC0*.75, uC1, aa(.25,fk)); fc = mix(fc, uC2, aa(.75,fk));
  vec3 col = mix(fc, uC0*.3, ink);
  col = mix(col, c, body);
  float a = max(ink, fl*.96);
  float halo = exp(-max(d,0.)*6.)*(1.-ero);
  vec3 gl = (c*body*(.1+.4*smoothstep(.4,1.,k)) + fc*fl*.3*(1.-ink) + uC1*halo*.4*(1.-a))*I;
  gl_FragColor = outc(col, a*uEro.y*box, gl*uEro.y*box);
}`;
defMat('sig-fireblast-dai', PUSH + CARD_VS.replace('project(vW)', 'behindBy(vW,uB.w)'), DAI_FS);

const EXT = 1.7;
/** The burning glyph, `R` meters to a glyph unit, always facing the lens. st: { at, s, g, pulse, ero, op }. */
export function glyph(S, R, st, pal, o = {}) {
  return fx(S, 'sig-fireblast-dai', null, { pal, life: o.life || 6, order: o.order ?? 12, glow: o.glow ?? 1, depthTest: o.depthTest ?? true,
    a: [0, 0, EXT, o.echo ? 1 : 0], b: [rand(0, 5), o.reach ?? 0.16, o.weight ?? 1, o.behind || 0], fn: (f, k) => {
      o.tick?.(st, f.t, k);
      place(S, f.mesh, st.at, 'cam', st.roll || 0); f.mesh.scale.setScalar(Math.max(0.01, R * EXT * st.s));
      f.A.x = st.g; f.A.y = st.pulse || 0; f.ero = st.ero || 0; f.op = st.op ?? 1;
    } });
}
export function glyphEcho(S, at, R, pal, o = {}) {
  const st = { at, s: 1, g: 1, ero: 0 };
  return glyph(S, R, st, pal, { echo: true, life: o.life || 0.5, order: 11, weight: o.weight, behind: o.behind, tick: (s, t, k) => { s.s = 1 + (o.grow || 0.45) * ease.out(k); s.ero = k; } });
}

// ---------- the sun ----------
const SUN_FS = FIRE + /* glsl */`
void main(){
  float T = uEro.z, I = uEro.w;
  vec3 N = snorm(vN), V = snorm(cameraPosition-vW); float ndv = max(dot(N,V),0.);
  vec2 q = vec2(vUv.x*3.+T*.25, vUv.y*1.5);
  vec4 n = texture2D(uTex, q+vec2(0.,T*.1));
  vec4 m = texture2D(uTex, q*2.+(n.r-.5)*.25-vec2(T*.3,0.));
  float gran = m.a*.7+n.a*.5;
  float k = .25+ndv*.6+(gran-.45)*.7+(n.r-.5)*.5+uA.x*.3;
  float spot = aa(.78, n.r*.6+m.r*.5);
  k -= spot*.45;
  vec3 c = fbRamp(k);
  float limb = aa(.72,1.-ndv);
  c = mix(c,uC2,limb*.8);
  gl_FragColor = outc(c, uEro.y, (c*(.2+.5*smoothstep(.5,1.1,k))+uC2*limb*.5)*I*uEro.y);
}`;
defMat('sig-fireblast-sun', MESH_VS, SUN_FS, { depthWrite: true, side: THREE.FrontSide });

// Corona with looping prominences. The disc fills r = .36.
const CORONA_FS = FIRE + /* glsl */`
void main(){
  vec2 p = vUv*2.-1.; float r = length(p), an = atan(p.y,p.x+1e-5), u = an/TAU;
  float T = uEro.z, I = uEro.w, R = .36;
  float h = (r-R)/(1.-R);
  vec4 n = textureLod(uTex, vec2(u*3.+T*.05, h*.5-T*.9), 0.);
  vec4 m = textureLod(uTex, vec2(u*5.-T*.08, h*.8-T*1.4), 0.);
  float f = (1.-h*2.6)+(n.b-.5)*1.3+(m.r-.5)*.7+(n.r-.5)*.6-.25-uEro.x;
  // prominences: arcs rooted on the limb
  float pr = 9.;
  for (int i=0;i<5;i++){
    float fi = float(i);
    float a0 = fi*1.2566+hsh(fi+uA.y)*.8+T*.3;
    vec2 dir = vec2(cos(a0),sin(a0));
    vec2 l = vec2(dot(p,vec2(-dir.y,dir.x)), dot(p,dir)-R*.95);
    float s = (.07+.07*hsh(fi*3.1+uA.y))*(.75+.25*sin(T*5.+fi*2.));
    float e = abs(length(l*vec2(1.,.75))-s)-.016*(1.-clamp(l.y/(s*1.4),0.,1.)*.6);
    pr = min(pr, max(e,-l.y));
  }
  pr += (m.r-.5)*.03;
  float prom = fill(pr)*(1.-uEro.x);
  float cov = aa(0.,f)*step(R*.9,r);
  vec3 c = fbRamp(f*.9-.05);
  c = mix(c, mix(uC2,uC1,aa(-.008,pr)), prom*(1.-cov*.5));
  float a = max(cov*.95, prom);
  float rays = smoothstep(.5,.9,n.b)*exp(-max(h,0.)*4.);
  vec3 g = (c*a*.3 + uC1*(exp(-max(r-R,0.)*7.)*.5+rays*.35))*I*(1.-smoothstep(.75,1.,r))*(1.-uEro.x);
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('sig-fireblast-corona', CARD_VS, CORONA_FS);

/** Miniature sun. st: { at, r, heat }. */
export function sun(S, st, pal, o = {}) {
  const seed = rand(0, 9);
  const body = fx(S, 'sig-fireblast-sun', GEO.sphere(), { pal, life: 8, order: 9, glow: 1, side: THREE.FrontSide, fn: (f) => {
    f.mesh.visible = st.r > 0.01; f.mesh.position.copy(st.at); f.mesh.scale.setScalar(Math.max(0.01, st.r * (1 + Math.sin(f.t * 30) * 0.025)));
    f.mesh.rotation.set(0.4, f.t * 2.5, 0); f.A.x = st.heat || 0;
  } });
  const cor = fx(S, 'sig-fireblast-corona', null, { pal: o.pal2 || pal, life: 8, order: 11, glow: 1, a: [0, seed, 0, 0], fn: (f) => {
    f.mesh.visible = st.r > 0.01; place(S, f.mesh, st.at); f.mesh.scale.setScalar(Math.max(0.01, (st.r / 0.36) * 1.02));
  } });
  return [body, cor];
}

// ---------- swarms of flame tongues ----------
function swarm(n) {
  return once(`fb-swarm${n}`, () => {
    const pos = [], nrm = [], uv = [], idx = [], nv = 6;
    for (let s = 0; s < n; s++) {
      const o = pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= 1; i++) { pos.push(0, 0, 0); nrm.push(s, n, (s * 0.618034) % 1); uv.push(i, j / nv); }
      for (let j = 0; j < nv; j++) { const a = o + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  });
}
// uA: mode, radius, height, size. uB: time, growth, gather (0..1) or spin, arc centre. uC: target (local), arc width.
// mode 0: a ring of fire whose tongues are drawn up into uC.xyz as uB.z rises.
// mode 1: a wall of fire racing outward over the ground.
// mode 2: tongues riding the five arms of the glyph (mesh faces the lens, uA.y = glyph scale).
const SWARM_VS = HASH + PUSH + /* glsl */`
vec2 sbz(vec2 a, vec2 c, vec2 b, float t){ float s=1.-t; return s*s*a+2.*s*t*c+t*t*b; }
vec2 sArm(int i, float t){
  if (i==0) return sbz(${arm(0)},t); if (i==1) return sbz(${arm(1)},t); if (i==2) return sbz(${arm(2)},t);
  if (i==3) return sbz(${arm(3)},t); return sbz(${arm(4)},t);
}
void main(){
  float id = normal.x; vec3 h = fbH3(id*1.31+.7), h2 = fbH3(id*2.17+5.);
  float t = uB.x, v = uv.y;
  float ph = fract(t*(1.3+h.x*.9)+h.y);
  float life = sin(ph*3.14159);
  vec3 c, dir = vec3(0.,1.,0.); float len = uA.w*(.7+.7*h.z), wid = len*.42;
  if (uA.x<.5) {
    float an = uB.w+(h2.x-.5)*uC.w;
    float R = uA.y*(.75+.5*h2.y);
    vec3 root = vec3(cos(an)*R, 0., sin(an)*R);
    float gk = clamp(uB.z*1.6-h2.z*.6,0.,1.);
    float e = fract(t*(1.1+h.x*.6)+h.y);
    // standing flames lift off and spiral into the target
    vec3 mid = root*1.1+vec3(0.,uA.z*(.8+.6*h.z),0.);
    float sw = e*2.5;
    vec3 m2 = vec3(mid.x*cos(sw)-mid.z*sin(sw), mid.y, mid.x*sin(sw)+mid.z*cos(sw));
    float ee = e*.85; float e2 = ee+.08;
    vec3 fly = mix(mix(root,m2,ee), mix(m2,uC.xyz,ee), ee);
    vec3 fly2 = mix(mix(root,m2,e2), mix(m2,uC.xyz,e2), e2);
    vec3 stand = root+vec3(0.,ph*uA.z*.35,0.);
    c = mix(stand, fly, gk);
    vec3 lean = normalize(vec3(-root.x, R*1.5, -root.z));
    dir = normalize(mix(lean, normalize(fly2-fly+vec3(0.,1e-3,0.)), gk));
    life = mix(life, sin(e*3.14159), gk);
    len *= uA.z*.5*mix(1.,.75,gk); wid = len*mix(.3,.16,gk);
    float g = clamp(uB.y*1.5-h2.z*.5,0.,1.); len *= g; wid *= g;
  } else if (uA.x<1.5) { // a wall of fire racing outward over the ground
    float k = uB.y;
    float an = uB.w+(h2.x-.5)*uC.w+t*uB.z;
    float R = uA.y*(.25+.75*k)*(.85+.3*h2.y);
    vec3 o = vec3(cos(an),0.,sin(an));
    c = o*R+vec3(0.,ph*uA.z*.3,0.);
    dir = normalize(vec3(0.,1.,0.)+o*.45+vec3(-o.z,0.,o.x)*.5);
    len *= uA.z*.5; wid = len*.32;
  } else {
    int i = int(mod(id,5.));
    float s = .3+.7*h2.x;
    vec2 a = sArm(i, min(s,uB.y));
    vec2 o = normalize(a-vec2(0.,.24)+vec2(1e-3));
    c = vec3(a*uA.y+(o*.5+vec2(0.,1.))*ph*len*.5, (h2.z-.5)*.6);
    dir = normalize(vec3(o*.6+vec2((h.z-.5)*.5,1.),0.));
    len *= step(s*.8,uB.y); wid = len*.4;
  }
  len *= .35+.65*life; wid *= .3+.7*life;
  vec3 w = (modelMatrix*vec4(c,1.)).xyz;
  vec3 D = normalize(mat3(modelMatrix)*dir);
  vec3 side = cross(D, cameraPosition-w); side = length(side)>1e-4 ? normalize(side) : vec3(1.,0.,0.);
  float bend = sin(v*3.+t*9.+id)*.18*v*len;
  w += D*(v-.15)*len + side*((uv.x*2.-1.)*wid+bend);
  vUv = uv; vO = vec3(h.x*7.+h2.y*3., life, h2.z); vN = D; vW = w;
  gl_Position = behindBy(w, uA.x>1.5 ? uC.x : 0.);
}`;
const SWARM_FS = FIRE + /* glsl */`
void main(){
  float T = uEro.z, x = vUv.x*2.-1., v = vUv.y;
  vec4 n = texture2D(uTex, vec2(vUv.x*.35+vO.x, v*.45-T*1.6+vO.x));
  vec4 m = texture2D(uTex, vec2(vUv.x*.6+vO.z*5., v*.8-T*2.3));
  float xx = x+(n.r-.5)*.9*v;
  float prof = .85*sqrt(smoothstep(0.,.3,v))*pow(max(1.-v,0.),.8);
  float f = (prof-abs(xx))*1.4+(n.b-.5)*1.1*(.3+v)+(m.r-.5)*.4-.08-uEro.x*1.2-smoothstep(.85,1.,v);
  f -= smoothstep(.8,1.,abs(x));
  float cov = aa(0.,f);
  float k = f*1.15-v*.5+(m.b-.5)*.3;
  vec3 c = fbRamp(k);
  gl_FragColor = outc(c, cov*.95*uEro.y, c*cov*uEro.w*(.12+.4*smoothstep(.5,1.,k))*uEro.y);
}`;
defMat('sig-fireblast-swarm', SWARM_VS, SWARM_FS);

/** A swarm of flame tongues in one draw. fn(f, k) drives uA/uB/uC. */
export function flames(S, mode, n, p, o = {}) {
  return fx(S, 'sig-fireblast-swarm', swarm(n), { pal: o.pal, life: o.life || 2, order: o.order ?? 13, glow: o.glow ?? 1,
    a: [mode, o.r || 2, o.h || 3, o.s || 1], b: [0, 0, o.spin || 0, o.arc ?? 0], c: [0, 0, 0, o.width ?? Math.PI * 2], fn: (f, k) => {
      f.mesh.position.copy(p); f.B.x = f.t; o.fn?.(f, k);
    } });
}

// ---------- flowing fire: comet trail and firestorm funnel ----------
// uA: mode (0 comet, 1 funnel, 2 sweep), radius, length, top radius. uB: spin, flow, density, head. uC: phase, turns, width, depth push.
const FLOW_VS = PUSH + /* glsl */`
void main(){
  float v = uv.y, an = uv.x*6.28318, T = uEro.z;
  vec3 p, d;
  float n = textureLod(uTex, vec2(uv.x*2., v*.8-T*1.5), 1.5).r-.5;
  if (uA.x<.5) { // comet along -z from the head at the origin
    float z = v*uA.z;
    float r = uA.y*pow(max(1.-v,0.),.7)*(.85+.3*sin(min(v*4.,1.)*1.57));
    r *= 1.+n*.8*v;
    d = vec3(cos(an),sin(an),0.);
    p = d*r+vec3(sin(v*7.-T*20.),cos(v*6.-T*17.),0.)*uA.y*.25*v+vec3(0.,0.,-z);
  } else if (uA.x>1.5) { // a sweep of flame winding upward
    float s = v*uB.w;
    float a2 = uC.x+s*uC.y*6.28318+T*uB.x*4.;
    float r = mix(uA.y,uA.w,pow(s,1.2))*(1.+n*.15);
    d = vec3(cos(a2),0.,sin(a2));
    float wdt = uC.z*sin(3.14159*pow(v,.7))*(.8+.6*s);
    p = d*(r+(uv.x-.5)*wdt*.5)+vec3(0.,s*uA.z+(uv.x-.5)*wdt,0.);
  } else {
    float y = v*uA.z*uB.w;
    float tw = sin(an*3.-v*13.8+T*uB.x*7.5);
    float r = mix(uA.y,uA.w,pow(v,1.5))*(1.+n*.25+tw*.1);
    r *= 1.+.6*exp(-v*9.);
    d = vec3(cos(an),0.,sin(an));
    vec2 sway = vec2(sin(v*4.+T*5.),cos(v*3.+T*4.))*uA.y*.35*v;
    p = d*r+vec3(sway.x,y,sway.y);
  }
  vUv = uv; vO = p; vN = normalize(mat3(modelMatrix)*d);
  vW = (modelMatrix*vec4(p,1.)).xyz; gl_Position = behindBy(vW, uC.w);
}`;
const FLOW_FS = FIRE + /* glsl */`
void main(){
  float T = uEro.z, I = uEro.w, v = vUv.y;
  float ndv = abs(dot(snorm(vN), snorm(cameraPosition-vW)));
  vec2 q = vec2(vUv.x*3.+v*uB.x-T*uB.x*.8, v*1.2-T*uB.y);
  vec4 n = texture2D(uTex, q); vec4 m = texture2D(uTex, q*vec2(2.,1.5)+vec2(.3,-T*uB.y*.6)+(n.r-.5)*.2);
  float nz = n.b*.5+n.r*.25+m.r*.25;
  float f, k, a = .95;
  if (uA.x<.5) {
    f = ndv*.7+(1.-v)*.9+(nz-.5)*1.4-.5-uEro.x;
    k = f*1.0-v*.4;
  } else if (uA.x>1.5) {
    float x = vUv.x*2.-1.;
    vec4 w = texture2D(uTex, vec2(vUv.x*.5+uC.x, v*1.5-T*2.));
    vec4 w2 = texture2D(uTex, vec2(vUv.x*.9+uC.x*.3, v*2.5-T*3.));
    // solid on the lower edge, torn into tongues on the upper
    vec4 w3 = texture2D(uTex, vec2(v*3.-T*1.5+uC.x, vUv.x*.4-T*1.2));
    f = (.55-x)*.9+(w3.b-.5)*1.6*vUv.x+(w.b-.5)*.6+(w2.r-.5)*.4-.3-uEro.x*1.3;
    f -= (1.-smoothstep(0.,.2,vUv.x+(w2.r-.5)*.2))*1.2+smoothstep(.8,1.,vUv.x);
    k = min(f,1.)*.7+.1-x*.2+(w2.b-.5)*.4;
  } else {
    // long helical bands of flame
    float ph = vUv.x*3.-v*2.2+T*uB.x*1.2;
    // streaks run along the bands
    vec4 w = texture2D(uTex, vec2(vUv.x*2.+T*.5, v*1.5-T*1.2));
    vec4 w2 = texture2D(uTex, vec2(vUv.x*3.-v*2.+T*uB.x, vUv.x*2.-T*.8+v));
    float band = sin(ph*6.28318+(w2.r-.5)*1.5)*.5+.5;
    float st = w2.b*.6+nz*.4;
    f = uB.z+(st-.5)*1.1+(band-.5)*.8-v*.35-uEro.x*1.6-(1.-ndv)*.6;
    f -= smoothstep(.55,1.,v)*1.4;
    k = (f-uB.z)*.8+.42-v*.3+(band-.5)*.5+(w2.b-.5)*.5+(ndv-.5)*.4;
  }
  float cov = aa(0.,f);
  vec3 c = fbRamp(k);
  gl_FragColor = outc(c, cov*a*uEro.y, c*cov*I*(.1+.45*smoothstep(.45,1.,k))*uEro.y);
}`;
defMat('sig-fireblast-flow', FLOW_VS, FLOW_FS);

const _t = V();
/** Comet trail streaming behind st.at, opposite to dir. */
export function comet(S, st, dir, len, life, pal) {
  return fx(S, 'sig-fireblast-flow', once('fb-flow', () => grid(32, 32)), { pal, life, order: 12, glow: 1, a: [0, 1, 1, 1], b: [0.6, 3, 0, 1], fn: (f) => {
    f.mesh.position.copy(st.at); f.mesh.lookAt(_t.copy(st.at).add(dir));
    f.A.y = Math.max(0.05, st.r * 1.15); f.A.z = Math.max(0.1, Math.min(len, 0.5 + f.t * 40));
  } });
}
/** Whirling funnel of fire. o.half: 'far' or 'near' draws one half only. */
export function fireFunnel(S, p, r, r1, h, life, pal, o = {}) {
  return fx(S, 'sig-fireblast-flow', once('fb-funnel', () => grid(48, 40)), { pal, life, delay: o.delay, order: o.order ?? 12, glow: o.glow ?? 1, side: o.half === 'far' ? THREE.FrontSide : o.half === 'near' ? THREE.BackSide : THREE.DoubleSide, // wound inward
    a: [1, r, h, r1], b: [o.spin ?? 1.2, o.flow ?? 1.8, o.density ?? 0.45, 0.01], c: [0, 0, 0, o.behind || 0], fn: (f, k) => {
      const t = f.t - (o.delay || 0), e = ease.out(seg(t, 0, 0.3));
      f.mesh.position.set(p.x, 0, p.z); f.B.w = Math.max(0.01, e);
      const s = 0.5 + 0.5 * e + 0.2 * k; f.A.y = r * s; f.A.w = r1 * s;
      f.ero = seg(k, o.fade ?? 0.5, 1);
    } });
}

/** A broad sweep of flame winding up around p. */
export function fireSweep(S, p, r, r1, h, life, pal, o = {}) {
  return fx(S, 'sig-fireblast-flow', once('fb-sweep', () => grid(4, 64)), { pal, life, delay: o.delay, order: o.order ?? 13, glow: 1,
    a: [2, r, h, r1], b: [o.spin ?? 1.5, 1, 0, 0.01], c: [o.phase || 0, o.turns ?? 1, o.w ?? 2, 0], fn: (f, k) => {
      const t = f.t - (o.delay || 0);
      f.mesh.position.set(p.x, 0.3, p.z); f.B.w = Math.max(0.01, ease.out(seg(t, 0, 0.45)));
      f.ero = seg(k, 0.45, 1);
    } });
}

export function warmFireblast(S) {
  for (const k of ['dai', 'sun', 'corona', 'swarm', 'flow']) fx(S, `sig-fireblast-${k}`, null);
}
