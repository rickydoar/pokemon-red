import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { GEO } from '../../geo.js';
import { FLIB } from '../later/frost/core.js';
import { place } from '../mind/cards.js';
import { defMat, fx, once, CARD_VS, depthBehind } from './mats.js';
import { V, UP, TAU, seg, ease, rand, clamp, cnt, lod, rich } from './common.js';

// Bespoke set pieces for the signature Blizzard: polar sky, snowflake sigil, cyclone, driven snow,
// a pre-fractured glacier and frost creeping over the lens.

const attr = (g, k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
const geo = (spec, idx) => { const g = new THREE.BufferGeometry(); for (const k in spec) attr(g, k, spec[k][0], spec[k][1]); if (idx) g.setIndex(idx); return g; };

// ---------- polar night under the northern lights ----------
// uA: aurora strength, wind phase, whiteout, surge. uB: flash, floor.
// pal: zenith, horizon, aurora low, aurora high.
const SKY_VS = /* glsl */`void main(){ vUv=uv; vO=position; vN=normal; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=project(vW); }`;
const SKY_FS = FLIB + /* glsl */`
float ridge(float x, float s){
  float i = floor(x), f = fract(x); float h0 = hsh(i+s), h1 = hsh(i+1.+s);
  float pk = .3+.4*hsh(i*3.1+s), top = .45+.55*hsh(i*7.7+s);
  float a = .25*h0, b = .25*h1;
  return f<pk ? mix(a,top,f/pk) : mix(top,b,(f-pk)/(1.-pk));
}
void main(){
  vec3 d = normalize(vW-cameraPosition); float h = d.y; float T = uEro.z;
  float az = atan(d.z,d.x)/TAU+.5;
  vec3 c = mix(uC1, uC0, smoothstep(-.02,.5,h));
  vec3 g = vec3(0.);
  // stars
  vec2 sp = vec2(az*160., h*50.); vec2 cell = floor(sp); float hs = hdHash(cell);
  vec2 so = fract(sp)-.5-(vec2(hdHash(cell+3.1),hdHash(cell+7.3))-.5)*.6;
  g += vec3(.7,.85,1.)*step(.93,hs)*(1.-smoothstep(.04,.16,length(so)))*(.6+.4*sin(T*5.+hs*90.))*smoothstep(.08,.3,h)*.8;
  // aurora curtains, each a folded ribbon with fine vertical rays
  for (int i=0;i<3;i++){
    float fi = float(i);
    if (i==2 && uA.w<.5) break;
    float x = az*(2.+fi)+fi*.37;
    float fold = texture2D(uTex, vec2(x*.5+T*.012, .2+fi*.3)).r-.5;
    float base = .1+fi*.09 + sin(az*TAU*(2.+fi)+fi*2.+T*.3)*.05 + fold*.16;
    float y = h-base;
    float ray = texture2D(uTex, vec2(x*5.+fold*.8+T*.03, .4+fi*.2)).b;
    float ray2 = texture2D(uTex, vec2(x*11.-T*.05, .7)).b;
    float len = .16+.22*ray;
    float cur = smoothstep(-.01,.012,y)*(1.-smoothstep(0.,len,y));
    float edge = exp(-abs(y-.01)*90.)*smoothstep(-.01,.0,y);
    float patchy = smoothstep(.3,.65,texture2D(uTex, vec2(x*.7+T*.02, .55+fi*.17)).r+.05);
    vec3 col = mix(uC2, uC3, smoothstep(.0,len*.9,y));
    if (uA.w>.5) col = mix(col, aur(az*2.+fi*.3+y*1.5+T*.08), .65);
    float k = cur*(.35+.9*ray*(.5+ray2))*patchy;
    g += col*(k*.6+edge*.35*patchy)*uA.x;
    c = mix(c, col*.5, clamp(k*.5*uA.x,0.,.6));
  }
  // two ranges of distant ice peaks
  for (int i=0;i<2;i++){
    float fi = float(i); float n = i==0?34.:22.;
    float x = az*n+fi*5.; float r = ridge(x, fi*17.)*(i==0?.2:.13)-.03;
    float m = 1.-aa(r, h);
    float f = fract(x); float pk = .3+.4*hsh(floor(x)*3.1+fi*17.);
    float side = step(pk+(r-h)*1.5, f);
    vec3 rock = mix(uC0, uC1, i==0?.75:.45)*(1.15-side*.45);
    rock = mix(rock, mix(uC1,uC2,.5)*1.6, (1.-smoothstep(0.,.035,r-h))*(1.-side*.7)*.7);
    c = mix(c, rock, m); g *= 1.-m*.85;
  }
  // wind-driven snow haze
  vec2 wq = vec2(az*4.-uA.y*.25, h*2.2+az*2.);
  float w1 = texture2D(uTex, vec2(wq.y*1.5, wq.x*.5)).b;
  float w2 = texture2D(uTex, vec2(wq.x, wq.y*.6)).r;
  float haze = uA.z*smoothstep(.45,.85,w1*.55+w2*.6)*(1.-smoothstep(.1,.7,h));
  c = mix(c, mix(uC1*1.8, vec3(.6,.8,1.), .35), haze*.6);
  g += vec3(.5,.75,1.)*uB.x*(.3+.7*(1.-smoothstep(0.,.6,h)));
  float a = smoothstep(-.1,.03,h+(w2-.5)*.06);
  a = max(a, uB.y);
  gl_FragColor = outc(c, a*.95*uEro.y, g*uEro.y*smoothstep(-.08,.05,h));
}`;
defMat('sig-blizzard-sky', SKY_VS, SKY_FS, { side: THREE.BackSide });

/** Polar sky. Drive f.st: { wind, haze, flash, out }. */
export function polarSky(C, pal, surge) {
  const S = C.S, st = { wind: 1, haze: 0.3, flash: 0, out: 0, aur: 1 };
  const f = fx(S, 'sig-blizzard-sky', GEO.sphere(), { pal, life: 8, order: 1, side: THREE.BackSide, a: [0, 0, 0, surge ? 1 : 0], b: [0, S.indoor ? 0.6 : 0.25, 0, 0], fn: (f, k, dt) => {
    f.mesh.position.copy(S.cam.position); f.mesh.scale.setScalar(40); f.pull = depthBehind(C, 9);
    f.op = seg(f.t, 0, 0.35) * (1 - st.out);
    f.A.x = st.aur * ease.out(seg(f.t, 0.05, 0.7)); f.A.y += dt * st.wind; f.A.z = st.haze;
    f.B.x = st.flash; st.flash *= Math.exp(-7 * dt);
  } });
  f.st = st; return f;
}

// ---------- great snowflake sigil ----------
// uA: growth, spin, flash, surge. uB.x: burst.
const SIGIL_FS = FLIB + /* glsl */`
float blade(vec2 p, vec2 a, vec2 b, float w){
  vec2 d = b-a; float L = max(length(d),1e-4); d/=L; vec2 q = vec2(dot(p-a,d)/L, dot(p-a,vec2(-d.y,d.x)));
  float hw = w*(q.x<.25 ? mix(.55,1.,q.x/.25) : (1.-q.x)/.75);
  return max(abs(q.y)-hw, max(-q.x,q.x-1.)*L);
}
float hexd(vec2 p, float r){ vec2 q = hex6(rot(.5236)*p); return q.x-r; }
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float T = uEro.z; float I = uEro.w;
  float k = uA.x;
  vec2 pr = rot(uA.y)*p;
  // on release the six arms fly apart
  float an = atan(pr.y,pr.x+1e-6); float sec = TAU/6.; float arm = floor((an+sec*.5)/sec);
  vec2 ad = vec2(cos(arm*sec), sin(arm*sec));
  vec2 q = hex6(pr-ad*uB.x*.5);
  float g1 = clamp(k*1.6,0.,1.), g2 = clamp(k*2.-.5,0.,1.), g3 = clamp(k*2.5-1.3,0.,1.);
  vec2 b60 = vec2(.5,.866);
  float d = blade(q, vec2(.08,0.), vec2(.1+.86*g1,0.), .05);
  float inner = blade(q, vec2(.16,0.), vec2(.1+.7*g1,0.), .016);
  // branches with twigs
  for (int i=0;i<3;i++){
    float fi = float(i); float x = .27+fi*.2; float L = (.3-fi*.075)*g2;
    vec2 a = vec2(x,0.);
    d = min(d, blade(q, a, a+b60*L+1e-3, .034-fi*.006));
    vec2 m = a+b60*L*.45;
    d = min(d, blade(q, m, m+vec2(L*.45,0.)+1e-3, .016));
    vec2 m2 = a+b60*L*.6;
    d = min(d, blade(q, m2, m2+vec2(-.5,.866)*L*.3+1e-3, .013));
  }
  // hexagonal plates
  float hx = q.x+q.y*.57735;
  d = min(d, abs(hx-.2)-.018*g1);
  d = min(d, max(abs(hx-.56)-.01, (.5-g2)*1.));
  float plate = hx-.12*g1;
  // floating diamonds between the arms
  vec2 q2 = hex6(rot(.5236)*pr);
  float dia = blade(q2, vec2(.42,0.), vec2(.43+.26*g3,0.), .045);
  d = min(d, dia);
  d = min(d, plate);
  float body = fill(d);
  float rim = body*(1.-fill(d+.012));
  // counter-rotating outer seal
  vec2 so = rot(-uA.y*1.7+.3)*p; float sa = atan(so.y,so.x+1e-6)/TAU+.5;
  float seg12 = fract(sa*12.);
  float seal = fill(abs(r-.93)-.008)*step(.18,seg12)*step(seg12,.82);
  seal += fill(abs(hexd(so,.7))-.006);
  vec2 tq = hex6(so); float tick = fract(sa*48.);
  seal += fill(abs(r-.885)-.012)*step(tick,.25);
  seal = clamp(seal,0.,1.)*g3*(1.-uB.x);
  if (uA.w>.5) {
    vec2 q3 = hex6(rot(.5236-uA.y*2.5)*p);
    float d3 = blade(q3, vec2(.3,0.), vec2(.31+.6*g3,0.), .03);
    d3 = min(d3, blade(q3, vec2(.6,0.), vec2(.6,.0)+b60*.18*g3+1e-3, .02));
    seal = max(seal, fill(d3)*(1.-uB.x));
  }
  // faceted shading: each half of an arm catches the light differently
  float half_ = step(0., mod(an+sec*.5, sec)-sec*.5);
  float sweep = exp(-abs(r-fract(T*.9)*1.3)*9.);
  vec3 c = mix(uC1, uC2, half_*.6+.1);
  c = mix(c, uC0, fill(inner)*.55);
  c = mix(c, uC3, rim*.9);
  c = mix(c, mix(uC2,uC3,.5), seal*(1.-body));
  if (uA.w>.5) c = mix(c, mix(aur(r*.8+T*.2), vec3(1.), .35), seal*(1.-body)*.8);
  c = mix(c, uC3, uA.z);
  float disc = (1.-smoothstep(.1,.95,r))*.4*g1*(1.-uB.x);
  float halo = exp(-max(d,0.)*16.)*(1.-body);
  float edge = 1.-smoothstep(.94,1.,r);
  vec3 g = (uC1*halo*.55 + uC2*body*(.18+sweep*.6) + uC3*rim*.35 + uC1*seal*.6 + uC2*uA.z*body)*I*edge;
  vec3 col = mix(uC0*.6, c, max(body,seal));
  float a = max(max(body*.95, seal*.85), disc);
  gl_FragColor = outc(col, a*uEro.y, g*uEro.y);
}`;
defMat('sig-blizzard-sigil', CARD_VS, SIGIL_FS);

/** Giant snowflake sigil. f.st: { at, r, grow, spin, flash, burst, op }. */
export function sigil(S, at, r, o = {}) {
  const st = { at, r, grow: 0, spin: 1.2, ang: 0.52, flash: 0, burst: 0, op: 1, s: 1 };
  const f = fx(S, 'sig-blizzard-sigil', null, { pal: o.pal, life: 8, order: o.order ?? 6, glow: o.glow ?? 0.9, a: [0, 0, 0, o.surge ? 1 : 0], fn: (f, k, dt) => {
    st.ang += st.spin * dt;
    place(S, f.mesh, st.at, o.face);
    f.mesh.scale.setScalar(Math.max(0.01, st.r * st.s));
    if (o.pull) f.pull = o.pull();
    f.A.x = st.grow; f.A.y = st.ang; f.A.z = st.flash; f.B.x = st.burst; f.op = st.op;
    f.mesh.visible = st.op > 0.01;
  } });
  f.st = st; return f;
}

// ---------- cyclone: a funnel body wrapped in torn bands of snow ----------
// position: along, across, band (-1 for the funnel body). aB: phase, y0, rise, radius. aC: turns, width, speed, seed.
function galeGeo(n) {
  return once('blizzard-gale' + n, () => {
    const R = rng(77), P = [], B = [], Cc = [], idx = []; let v = 0;
    const NU = 48, NV = 16;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { P.push(i / NU, j / NV, -1); B.push(0, 0, 0, 0); Cc.push(0, 0, 0, 0); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, c = a + NU + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
    v = P.length / 3;
    const N = 40;
    for (let i = 0; i < n; i++) {
      const y0 = (i / n) * 0.75 + R() * 0.06, b = [R() * TAU, y0, 0.15 + R() * 0.25, 1.0 + R() * 0.4];
      const thin = i % 3 === 0, c = [0.35 + R() * 0.35, thin ? 0.012 + R() * 0.01 : 0.05 + R() * 0.04, 0.8 + R() * 0.5, R()];
      for (let j = 0; j <= N; j++) for (let s = 0; s < 2; s++) { P.push(j / N, s * 2 - 1, i); B.push(...b); Cc.push(...c); }
      for (let j = 0; j < N; j++) { const a = v + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      v += (N + 1) * 2;
    }
    return geo({ position: [P, 3], aB: [B, 4], aC: [Cc, 4] }, idx);
  });
}
// uA: base radius, top radius, height, phase. uB: reveal, surge, lean x, lean z. uC.x: body on.
const GALE_VS = /* glsl */`
attribute vec4 aB; attribute vec4 aC; varying vec4 vG;
float funnel(float y){ return mix(uA.x, uA.y, pow(clamp(y,0.,1.2),1.5))*mix(.35,1.,uB.x); }
void main(){
  float u = position.x, s = position.y; vec3 p, d; float y;
  if (position.z<0.) {
    y = s; float an = u*6.28318;
    float r = funnel(y)*(1.+.08*sin(an*3.+y*9.-uA.w*1.3))*uC.x;
    d = vec3(cos(an),0.,sin(an)); p = d*r; vO = vec3(1.,0.,0.);
  } else {
    y = aB.y + u*aB.z;
    float an = aB.x + u*aC.x*6.28318 - uA.w*aC.z;
    float r = funnel(y)*aB.w*(1.+.1*sin(u*7.+aC.w*20.+uA.w));
    float w = aC.y*uA.z*pow(max(sin(3.14159*u),0.),.6);
    d = vec3(cos(an),0.,sin(an)); p = d*(r+s*w*.4)+vec3(0.,s*w,0.); vO = vec3(0., aC.w, aC.y);
  }
  vec2 sway = vec2(sin(y*5.+uA.w*.5), cos(y*4.+uA.w*.4))*uA.x*.25*y;
  p += vec3(uB.z*y*y+sway.x, y*uA.z, uB.w*y*y+sway.y);
  vUv = vec2(u,s); vN = d; vG = vec4(u, s, aC.w, y);
  vW = (modelMatrix*vec4(p,1.)).xyz; gl_Position = project(vW);
}`;
const GALE_FS = FLIB + /* glsl */`
varying vec4 vG;
void main(){
  float u = vG.x, s = vG.y, sd = vG.z, y = vG.w; float I = uEro.w;
  vec3 V = snorm(cameraPosition-vW); float facing = dot(vN, V);
  float near = smoothstep(0.,.7,facing);
  float camF = smoothstep(2.,6.,distance(cameraPosition,vW));
  vec3 c; float a; vec3 g;
  if (vO.x>.5) {
    float fr = 1.-abs(facing);
    vec2 q = vec2(u*2.+uA.w*.16+y*1.2, y*1.6);
    vec4 n = texture2D(uTex, vec2(q.y*1.4, q.x*.5));
    vec4 m = texture2D(uTex, vec2(q.x, q.y*.7-uA.w*.1));
    float band = sin((u*3.+y*4.+uA.w*.48)*TAU+m.r*3.)*.5+.5;
    float f = band*.6+(n.b-.5)*1.+(m.r-.5)*.6+fr*.5-.1-uEro.x*1.6-(smoothstep(.6,1.,y))*1.5;
    float cov = aa(0.,f);
    float k = f*.6+band*.35+dot(vN,normalize(vec3(.3,.2,.9)))*.15;
    c = ramp4(k, uC0,uC1,uC2,uC3);
    if (uB.y>.5) c = mix(c, aur(y*.8+u+uA.w*.03), .45*aa(.3,f));
    a = max(cov*.95, .6*(1.-uEro.x)*(1.-smoothstep(.6,1.,y)))*mix(1.,.6,near*(1.-fr));
    a *= smoothstep(0.,.05,y);
    g = c*cov*I*.15;
  } else {
    vec4 n = texture2D(uTex, vec2(s*.18+sd*3., u*.9-uA.w*.35+sd));
    vec4 m = texture2D(uTex, vec2(u*1.3-uA.w*.5, s*.3+sd*7.));
    float f = (1.-abs(s))*1.1 + (n.b-.5)*1.2 + (m.r-.5)*.6 - .35 - uEro.x*1.5;
    float cov = aa(0.,f);
    float thin = step(vO.z,.03);
    c = ramp4(f*.8+s*.4+.25, uC0,uC1,uC2,uC3);
    c = mix(c, uC3, thin*.7);
    if (uB.y>.5 && sd>.5) c = mix(c, aur(sd*2.+u*.3)*.9+uC3*.1, .7);
    // the near wall thins out so the fighter inside stays readable
    a = cov*mix(.9,.55,near)*(1.-smoothstep(.8,1.1,y));
    g = c*cov*I*(.12+thin*.5);
  }
  a *= camF;
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y*a);
}`;
defMat('sig-blizzard-gale', GALE_VS, GALE_FS);

/** Swirling funnel of snow bands. f.st: { at, r0, r1, h, spin, open, ero, op, lean }. */
export function cyclone(S, at, r0, r1, h, o = {}) {
  const st = { at: at.clone(), r0, r1, h, spin: 9, open: 0, ero: 0, op: 1, lean: V() };
  const f = fx(S, 'sig-blizzard-gale', galeGeo(lod(o.n || 20, 10)), { pal: o.pal, life: 8, order: 13, glow: o.glow ?? 0.8, a: [r0, r1, h, rand(0, 6)], b: [0, o.surge ? 1 : 0, 0, 0], c: [o.body === false ? 0 : 1, 0, 0, 0], fn: (f, k, dt) => {
    f.mesh.position.set(st.at.x, 0, st.at.z);
    f.A.x = st.r0; f.A.y = st.r1; f.A.z = st.h; f.A.w += st.spin * dt;
    f.B.x = st.open; f.B.z = st.lean.x; f.B.w = st.lean.z; f.ero = st.ero; f.op = st.op;
    f.mesh.visible = st.op > 0.01 && st.ero < 1;
  } });
  f.st = st; return f;
}

// ---------- driven snow in one draw ----------
function snowGeo(n) {
  return once('blizzard-snow' + n, () => {
    const R = rng(9), P = [], Q = [], idx = [];
    for (let i = 0; i < n; i++) {
      const q = [R(), R(), R(), R()];
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, (i % 8) / 7); Q.push(...q); }
      const a = i * 4; idx.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
    return geo({ position: [P, 3], aQ: [Q, 4] }, idx);
  });
}
// uA: center xyz, travel. uB: wind dir xz, stretch, swirl. uC: field radius, height, size, burst.
const SNOW_VS = /* glsl */`
attribute vec4 aQ; varying vec3 vF;
vec3 snowAt(float t){
  float R = uC.x, H = uC.y;
  vec3 w = vec3(uB.x,0.,uB.y), sd = vec3(-uB.y,0.,uB.x);
  float sp = .7+.6*aQ.w;
  float along = (fract(aQ.x + t*sp*.12)*2.-1.)*R*1.3;
  float y = fract(aQ.z - t*sp*.05)*H;
  vec3 gale = w*along + sd*((aQ.y*2.-1.)*R*.8) + vec3(0.,y,0.);
  float rr = R*(.25+.75*aQ.y);
  float an = aQ.x*6.28318 + t*sp*(1.6-aQ.y*.8);
  float y2 = fract(aQ.z + t*sp*.08)*H;
  rr *= .6+.7*y2/H;
  vec3 sw = vec3(cos(an)*rr, y2, sin(an)*rr);
  return uA.xyz + mix(gale, sw, uB.w)*vec3(1.+uC.w, 1., 1.+uC.w);
}
void main(){
  vec3 p = snowAt(uA.w), p2 = snowAt(uA.w+.03);
  vec4 mv = viewMatrix*vec4(p,1.), mv2 = viewMatrix*vec4(p2,1.);
  vec2 dv = mv2.xy-mv.xy; float L = length(dv); vec2 dir = L>1e-5 ? dv/L : vec2(1.,0.);
  float big = step(.86, position.z);
  float s = uC.z*(.5+aQ.w)*(1.+big*1.3);
  float st = 1.+uB.z*clamp(L*6.,0.,8.)*(1.-big*.8);
  vec2 nrm = vec2(-dir.y, dir.x);
  mv.xy += dir*position.x*s*st + nrm*position.y*s*(1.-.4*min(1.,(st-1.)*.3));
  vF = vec3(big, smoothstep(2.5,7.,-mv.z), aQ.w);
  vUv = position.xy; vO = vec3(0.); vN = vec3(0.,1.,0.); vW = p;
  gl_Position = projectionMatrix*mv;
}`;
const SNOW_FS = FLIB + /* glsl */`
varying vec3 vF;
void main(){
  vec2 p = vUv; float a;
  if (vF.x>.5) { a = fill(flakeD(rot(vF.z*6.)*p, .09)); }
  else { float d = length(p); a = 1.-smoothstep(.35,1.,d); }
  a *= vF.y*uEro.y;
  vec3 c = mix(uC2, uC3, vF.z);
  gl_FragColor = outc(c, a*.9, uC1*a*uEro.w*.4);
}`;
defMat('sig-blizzard-snow', SNOW_VS, SNOW_FS);

/** Field of snow. f.st: { at, wind, speed, stretch, swirl, r, h, op, burst }. */
export function snowfall(S, at, wind, o = {}) {
  const st = { at: at.clone(), wind: wind.clone(), speed: 1, stretch: 0.3, swirl: 0, r: o.r || 10, h: o.h || 9, op: 0, burst: 0, size: o.size || 0.05 };
  const n = Math.round(cnt(o.n || 700) / 50) * 50 || 50;
  const f = fx(S, 'sig-blizzard-snow', snowGeo(n), { pal: o.pal, life: 8, order: 21, glow: 0.8, a: [0, 0, 0, rand(0, 10)], fn: (f, k, dt) => {
    f.A.x = st.at.x; f.A.y = st.at.y; f.A.z = st.at.z; f.A.w += st.speed * dt;
    f.B.set(st.wind.x, st.wind.z, st.stretch, st.swirl); f.C.set(st.r, st.h, st.size, st.burst); f.op = st.op;
  } });
  f.st = st; return f;
}

// ---------- pre-fractured glacier ----------
// Built in meters-like units with +Z toward the lens. Every chunk is a closed solid.
// aE edge distances, aP chunk center + seed, aQ crystal base + delay, aM core flag, height 0..1, face shade.
const hide = (f) => { f.inner = true; return f; };
class Glacier {
  constructor(seed) { this.R = rng(seed); this.P = []; this.N = []; this.E = []; this.A = []; this.Q = []; this.M = []; }
  face(pts, ch, ctr) {
    const inner = pts.inner; const c = V(); pts.forEach((p) => c.add(p)); c.divideScalar(pts.length);
    const n = V();
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); }
    if (n.lengthSq() < 1e-12) return;
    n.normalize(); if (n.dot(c.sub(ctr)) < 0) { pts = [...pts].reverse(); n.negate(); }
    const shade = this.R(), L = pts.length;
    for (let i = 1; i < L - 1; i++) {
      const t = [pts[0], pts[i], pts[i + 1]], real = [true, i === L - 2, i === 1];
      const area = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0])).length();
      const h = [0, 1, 2].map((j) => area / Math.max(1e-6, t[(j + 1) % 3].distanceTo(t[(j + 2) % 3])));
      for (let j = 0; j < 3; j++) {
        const p = t[j];
        this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z);
        for (let e = 0; e < 3; e++) this.E.push(real[e] ? (e === j ? h[e] : 0) : 9);
        this.A.push(ch.c.x, ch.c.y, ch.c.z, ch.s); this.Q.push(ch.b.x, ch.b.y, ch.b.z, ch.d);
        this.M.push(ch.core, clamp(p.y / this.H, 0, 1), shade, inner ? 1 : 0);
      }
    }
  }
  solid(faces, meta) {
    const c = V(); let n = 0; for (const f of faces) for (const p of f) { c.add(p); n++; } c.divideScalar(n);
    const ch = { ...meta, c, s: this.R() };
    for (const f of faces) this.face(f, ch, c);
  }
  // A crystal cut into stacked chunks. prof: [[t, k]].
  crystal(base, dir, len, r, prof, n, meta, o = {}) {
    const R = this.R, q = new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()), tw = R() * TAU;
    const rad = Array.from({ length: n }, () => 0.8 + R() * 0.4), sx = o.sx || 1;
    const rings = prof.map(([t, k], ri) => {
      const put = (x, y, z) => V(x * sx, y, z).applyQuaternion(q).add(base);
      if (k <= 0) return [put(0, t * len, 0)];
      const tilt = ri === 0 ? 0 : (o.tilt ?? 0.5) * r, ta = R() * TAU;
      return rad.map((m, i) => { const a = tw + (i / n) * TAU; return put(Math.cos(a) * r * k * m, t * len + Math.cos(a - ta) * tilt, Math.sin(a) * r * k * m); });
    });
    const m = { b: base, ...meta };
    for (let i = 0; i < rings.length - 1; i++) {
      const A = rings[i], B = rings[i + 1];
      if (o.split && B.length > 1) { // wedges around the axis
        const ca = V(), cb = V(); A.forEach((p) => ca.add(p)); B.forEach((p) => cb.add(p)); ca.divideScalar(n); cb.divideScalar(n);
        for (let j = 0; j < n; j++) { const k = (j + 1) % n; this.solid([[A[j], A[k], B[k], B[j]], ...[[A[j], A[k], ca], [B[j], B[k], cb], [A[j], ca, cb, B[j]], [A[k], ca, cb, B[k]]].map(hide)], m); }
      } else {
        const F = [hide([...A])];
        for (let j = 0; j < n; j++) { const k = (j + 1) % n; F.push(B.length === 1 ? [A[j], A[k], B[0]] : [A[j], A[k], B[k], B[j]]); }
        if (B.length > 1) F.push(hide([...B]));
        this.solid(F, m);
      }
    }
  }
  done() { return geo({ position: [this.P, 3], normal: [this.N, 3], aE: [this.E, 3], aP: [this.A, 4], aQ: [this.Q, 4], aM: [this.M, 4] }); }
}

// Core of radius 1 and height `asp`; spires rise to `tall` behind it.
function glacierGeo(asp, tall, surge, full) {
  return once(`blizzard-glacier${asp}_${tall}_${surge}_${full}`, () => {
    const G = new Glacier(surge ? 404 : 202), R = G.R; G.H = tall;
    const core = { core: 1, d: 0 };
    const ch = asp * 1.3;
    G.crystal(V(0, -0.05, 0), UP, ch, 1, [[0, 1.15], [0.3, 1.12], [0.58, 1.02], [0.78, 0.72], [1, 0]], full ? 7 : 6, core, { split: true, tilt: 0.25 });
    const SP = full ? [[0, 0.9], [0.2, 1], [0.4, 0.92], [0.6, 0.75], [1, 0]] : [[0, 0.9], [0.3, 1], [0.6, 0.78], [1, 0]];
    const spire = (a, dist, len, r, lean, d) => {
      // a = 0 is straight behind the core
      const out = V(Math.sin(a), 0, -Math.cos(a)), base = out.clone().multiplyScalar(dist).setY(-0.15);
      G.crystal(base, out.clone().multiplyScalar(lean).add(UP).normalize(), len, r, SP, full ? 6 : 5, { core: 0, d });
    };
    const w = 0.42 + tall * 0.05;
    spire(0.1, 1.3, tall, w * 1.15, 0.1, 0.03);
    spire(-0.7, 1.25, tall * 0.82, w, 0.32, 0.06);
    spire(0.9, 1.25, tall * 0.74, w * 0.95, 0.4, 0.08);
    spire(-1.45, 1.2, tall * 0.55, w * 0.8, 0.65, 0.11);
    spire(1.6, 1.2, tall * 0.5, w * 0.75, 0.7, 0.13);
    const n = (full ? 10 : 5) + (surge ? 4 : 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 0.4, front = Math.max(0, -Math.cos(a));
      const len = lerpN(tall * 0.4, asp * 0.4, front) * (0.7 + R() * 0.5);
      spire(a, 1.1 + R() * 0.5, len, 0.22 + R() * 0.16, 0.5 + R() * 0.6, 0.1 + R() * 0.12);
    }
    if (surge) for (let i = 0; i < 7; i++) { const a = -1.9 + (i / 6) * 3.8; spire(a + (R() - 0.5) * 0.2, 2.1 + R() * 0.4, tall * (0.6 + 0.4 * Math.cos(a * 0.7)) * (0.85 + R() * 0.3), w * 0.8, 0.4, 0.16 + R() * 0.1); }
    return G.done();
  });
}
const lerpN = (a, b, t) => a + (b - a) * t;

// uA: time since eruption, crack, time since shatter (<0 intact), flash. uB: scale, burst power, surge, core alpha.
const ICE_VS = /* glsl */`
attribute vec3 aE; attribute vec4 aP; attribute vec4 aQ; attribute vec4 aM;
varying vec3 vE; varying vec4 vM; varying vec3 vL;
vec3 rotA(vec3 v, vec3 ax, float a){ float c=cos(a), s=sin(a); return v*c+cross(ax,v)*s+ax*dot(ax,v)*(1.-c); }
void main(){
  float t = uA.x+.03-aQ.w*.6; float g = clamp(t/.16,0.,1.);
  float e = 1.-(1.-g)*(1.-g)*(1.-g); e += sin(g*3.14159)*.12;
  vec3 p = aQ.xyz + (position-aQ.xyz)*vec3(mix(.5,1.,e), max(e,0.), mix(.5,1.,e))*step(.0001,g);
  if (aM.w>.5 && uA.z<0.) p = aP.xyz; // fracture faces stay hidden until it breaks
  vec3 n = normal; float sd = aP.w;
  vec3 h3 = fract(sin(vec3(sd*91.7, sd*47.3, sd*13.1))*43758.5);
  float st = uB.x;
  vec3 w;
  if (uA.z>=0.) {
    float s = uA.z;
    vec3 c = aP.xyz;
    vec3 out_ = normalize(vec3(c.x*1.3, (c.y-.6)*.5+.35, c.z*.5-.25)+ (h3-.5)*1.3 + vec3(0.,.001,0.));
    float sp = (3.5+6.5*h3.x)*uB.y/st;
    // explosive start that eases off, then gravity takes over
    float trav = (1.-exp(-s*2.6))*.8 + s*.3;
    vec3 off = out_*sp*trav; off.y += (2.5*s - 9.*s*s)/st;
    float shrink = (1.-.2*smoothstep(0.,.4,s))*(1.-smoothstep(.45+h3.y*.3, 1.05+h3.y*.3, s));
    vec3 ax = normalize(h3-.5+vec3(.01,.02,.03));
    float an = s*(4.+8.*h3.z);
    vec3 rel = rotA(position-c, ax, an)*shrink;
    n = rotA(normal, ax, an);
    vec3 cc = c+off; cc.y = max(cc.y, .1);
    p = cc+rel;
  } else {
    p += (h3-.5)*.03*uA.y*uA.y*sin(uEro.z*90.+sd*50.);
  }
  w = (modelMatrix*vec4(p,1.)).xyz;
  vE = aE*st; vM = vec4(aM.xyz, sd); vL = position; vO = position; vUv = vec2(0.);
  vN = normalize(mat3(modelMatrix)*n); vW = w;
  gl_Position = project(w);
}`;
const ICE_FS = FLIB + /* glsl */`
varying vec3 vE; varying vec4 vM; varying vec3 vL;
void main(){
  float T = uEro.z, I = uEro.w, core = vM.x, h = vM.y, sh = vM.z, sd = vM.w;
  bool broken = uA.z>=0.;
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN);
  vec3 vn = snorm((viewMatrix*vec4(N,0.)).xyz);
  float ndv = clamp(dot(N,V),0.,1.), fr = 1.-ndv;
  float lit = dot(vn, normalize(vec3(-.55,.7,.45)))+(sh-.5)*.4;
  float ed = min(vE.x,min(vE.y,vE.z));
  float ew = .018*clamp(distance(cameraPosition,vW)*.08,.7,2.);
  float edge = 1.-aa(ew, ed);
  vec2 inner = vL.xy*.35+vL.z*.2+vn.xy*.25+sh*3.;
  vec4 iz = texture2D(uTex, inner);
  float k = lit*.65+.15+h*.4+(iz.r-.5)*.25;
  vec3 c = mix(uC0, uC1, aa(.32,k));
  c = mix(c, mix(uC1,uC2,.6), aa(.62,k));
  c = mix(c, uC2, aa(.88,k));
  c = mix(c, uC3, aa(1.12,k));
  float streak = fract((vL.x*.7+vL.y*.5+vL.z*.3)*.9+sh);
  float sheen = (aa(0.,.06-abs(streak-.3))+aa(0.,.02-abs(streak-.45)))*step(.4,sh);
  float vein = aa(.7, iz.g*.8+iz.r*.3);
  c = mix(c, uC2, vein*.3); c = mix(c, uC3, clamp(sheen,0.,1.)*.4);
  vec3 g = uC1*.04 + uC2*(sheen*.1+vein*.05);
  if (uB.z>.5) { // aurora light caught inside the ice
    vec3 au = aur(vL.y*.18+vL.x*.1+T*.15+iz.r*.3);
    float band = smoothstep(.4,.7,texture2D(uTex, vec2(vL.x*.4+vL.z*.3+vn.x*.2, vL.y*.15-T*.1)).b);
    c = mix(c, au, band*.45); g += au*band*.35;
  }
  // slow glint sweeping up the glacier
  float sweep = aa(0., .12-abs(fract((vL.y+vL.x*.6)*.25-T*.8)-.5)*2.);
  c = mix(c, uC3, sweep*.3); g += uC2*sweep*.25;
  // cracks race out from the heart
  float cr = 0.;
  if (uA.y>0. && !broken) {
    vec4 cz = texture2D(uTex, vL.xy*.32+vL.z*.21);
    float reach = length(vL-vec3(0.,.7,.6))/3.;
    float on = step(reach+cz.r*.25, uA.y*1.3);
    cr = max(aa(.86-uA.y*.14, cz.g), (1.-aa(ew*1.8, ed))*step(sd, uA.y*1.2))*on;
    c = mix(c, uC3, cr); g += mix(uC2,uC3,.5)*cr*1.1;
  }
  float seam = broken ? 1. : (core>.5 ? .35 : .6);
  c = mix(c, mix(uC2,uC3,.7), edge*seam*.9);
  g += uC2*edge*.25*seam;
  float fl = clamp(uA.w,0.,1.);
  c = mix(c, uC3, fl); g += uC3*fl*.4;
  float a = .97;
  if (core>.5 && !broken) {
    float rim = smoothstep(.3,.9,fr);
    float frost = (1.-smoothstep(0.,.5,vL.y+(iz.r-.5)*.6))*.5 + smoothstep(.6,1.,sh)*.15;
    a = clamp(uB.w*(.6+.8*sh) + rim*.45 + frost + edge*.3 + sheen*.25 + cr*.8 + fl*.5 + vein*.1, 0., 1.);
    c = mix(c, uC2, rim*.5);
  }
  if (broken) g += uC2*(1.-smoothstep(0.,.5,uA.z))*.5;
  gl_FragColor = outc(c, a*uEro.y, g*I*uEro.y);
}`;
defMat('sig-blizzard-ice', ICE_VS, ICE_FS, { depthWrite: true, side: THREE.FrontSide });

/**
 * Colossal glacier around `at`, its spires behind the core as seen from the camera.
 * r, h: radius and height of the space inside. Returns f with st { crack, flash, shatter() } and top height.
 */
export function glacier(S, at, r, h, o = {}) {
  const asp = clamp(Math.round((h / r) * 4) / 4, 1, 2.75);
  const tall = clamp(Math.round(((o.top || r * 4) / r) * 2) / 2, asp + 1.5, 6.5);
  const st = { crack: 0, flash: 0.35, broken: -1, shatter() { st.broken = 0; st.flash = 0.7; } };
  const toCam = V().subVectors(S.cam.position, at);
  const yaw = Math.atan2(toCam.x, toCam.z);
  const f = fx(S, 'sig-blizzard-ice', glacierGeo(asp, tall, !!o.surge, rich()), { pal: o.pal, life: 6, order: 11, glow: 0.9, side: THREE.FrontSide,
    a: [0, 0, -1, 0], b: [r, o.power || 1, o.surge ? 1 : 0, o.alpha ?? 0.3], fn: (f, k, dt) => {
      f.mesh.position.set(at.x, 0, at.z); f.mesh.rotation.y = yaw; f.mesh.scale.setScalar(r);
      if (st.broken >= 0) { st.broken += dt; if (st.broken > 1.4) f.kill(); }
      st.flash *= Math.exp(-9 * dt);
      if (!f.dead) f.A.set(f.t, st.crack, st.broken, st.flash);
    } });
  f.st = st; f.top = tall * r; return f;
}

// ---------- frost creeping over the lens ----------
// uA: aspect, amount, gust, direction. uB: phase.
const LENS_VS = /* glsl */`void main(){ vUv=uv; vO=position; vN=vec3(0.,0.,1.); vW=vec3(0.); gl_Position=vec4(position.xy,0.,1.); }`;
const LENS_FS = /* glsl */`
void main(){
  vec2 ndc = vUv*2.-1.; vec2 p = ndc*vec2(uA.x,1.);
  vec4 n = texture2D(uTex, p*.45); vec4 m = texture2D(uTex, p*1.1+.3);
  float e = length(ndc*vec2(.95,1.05));
  vec4 m2 = texture2D(uTex, p*2.3+.7);
  float f = e - (1.75-uA.y*.5) + (n.r-.5)*.35 + (m2.g-.3)*.2;
  float body = smoothstep(0.,.35,f);
  float fern = aa(.62, m.g*.6+m2.g*.6)*smoothstep(-.2,.15,f);
  float lip = aa(0.,f)*(1.-aa(.05,f));
  vec3 c = mix(uC1, uC3, clamp(fern+lip*.6+m.r*.3,0.,1.));
  c = mix(c, uC0, smoothstep(.2,.7,f)*.6);
  float a = max(body*.6, max(fern*.35, lip*.35));
  // gusts tearing across the frame edges
  vec2 q = vec2(p.y*1.6+p.x*.25*uA.w, p.x*.18*uA.w-uB.x);
  float w = texture2D(uTex, q).b*.6+texture2D(uTex, q*vec2(.5,2.)+.4).r*.5;
  float gust = smoothstep(.55,.8,w)*uA.z*smoothstep(.35,1.1,e);
  c = mix(c, uC2, gust*(1.-body)); a = max(a, gust*.3);
  gl_FragColor = outc(c, a*uEro.y, uC1*(fern*.2+lip*.3)*uEro.w*uEro.y);
}`;
defMat('sig-blizzard-lens', LENS_VS, LENS_FS, { depthTest: false });

export function frostLens(S, o = {}) {
  const st = { amt: 0, gust: 0, dir: 1 };
  const f = fx(S, 'sig-blizzard-lens', null, { pal: o.pal, life: 8, order: 38, depthTest: false, glow: 0.7, fn: (f, k, dt) => {
    f.A.set(S.cam.aspect || 1.78, st.amt, st.gust, st.dir); f.B.x += dt * 1.6;
  } });
  f.st = st; return f;
}

export function warmBlizzard(S) {
  for (const k of ['sky', 'sigil', 'gale', 'snow', 'ice', 'lens']) fx(S, 'sig-blizzard-' + k, null);
}
