import * as THREE from 'three';
import { V, TAU, seg, ease, rand, lerp } from '../../stage.js';
import { defMat, fx, once, grid, CARD_VS } from './mats.js';
import { defGrab, grabFx } from './extremespeed-grab.js';

// ---------- stopped time ----------
// uA: spread radius, strength, center xy. uB: keep-color center xy, radius, amount. uC: invert, shear, dim, surge.
defGrab('sig-extremespeed-still', /* glsl */`
void main(){
  float asp = uGrab.z; vec2 ndc = vUv*2.-1.;
  vec2 p = (ndc-uA.zw)*vec2(asp,1.); float r = length(p);
  float front = uA.x-r;
  float m = smoothstep(0.,.06,front)*uA.y;
  float rim = exp(-abs(front)*28.)*step(.001,uA.x)*uA.y;
  float rim2 = exp(-abs(front-.12)*40.)*.5*step(.001,uA.x)*uA.y;
  if (uGrab.w<.5) { gl_FragColor = outc(vec3(.12,.13,.16), m*.6, uC2*rim*.8); return; }
  vec2 uv = vUv;
  // the wavefront bends the picture
  uv -= (p/(r+1e-4))/vec2(asp,1.)*.03*exp(-abs(front)*10.)*uA.y;
  // frozen slices of the frame slip sideways as the cuts land
  if (uC.y>0.) {
    vec2 q = rot(.5)*p; float band = floor(q.y*5.);
    uv += vec2(cos(.5),sin(.5))*(hsh(band+3.)-.5)*.05*uC.y;
  }
  vec3 c = grab(uv);
  float l = lum(c);
  // hard silver grade: crushed shadows, cool highlights
  float g = pow(l/(1.+l), .75);
  g = smoothstep(.04,.8,g);
  g = g*g*(3.-2.*g)*.7+g*.3;
  vec3 mono = mix(vec3(.02,.022,.032), vec3(1.05,1.1,1.2), g*g*.6+g*.4)*mix(1.,.55,uC.z);
  mono = mix(mono, mono*mix(vec3(1.),uC1*2.+.4,.25), uC.w);
  // faint ink contours
  vec2 o = uGrab.xy*1.5;
  float e = abs(lum(grab(uv+vec2(o.x,0.)))-l)+abs(lum(grab(uv+vec2(0.,o.y)))-l);
  mono *= 1.-clamp(e/(l+.08)*1.5,0.,.6)*.6;
  mono = mix(mono, vec3(.5,.52,.58)*(1.-g)+vec3(.01), uC.x);
  vec2 k = (ndc-uB.xy)*vec2(asp,1.);
  float green = smoothstep(.0,.08,(c.g-max(c.r,c.b))/(l+.05));
  float keep = (1.-smoothstep(uB.z*.6,uB.z,length(k*vec2(.85,1.))))*uB.w*(1.-green);
  vec3 outc3 = mix(c, mono, m*(1.-keep));
  vec3 glow = uC2*rim*1.2 + uC1*rim2;
  gl_FragColor = vec4(outc3+glow, 1.);
}`);

const _v = V(), _w = V();
function toNdc(S, p, out) { out.copy(p).project(S.cam); out.x = Math.max(-1.2, Math.min(1.2, out.x)); out.y = Math.max(-1.2, Math.min(1.2, out.y)); return out; }

/** Drains the color from the world. Drive st.{r, k, at, keep, keepAt, keepR, inv, shear, dim}. */
export function still(S, pal, surge) {
  const st = { r: 0, k: 1, at: V(), keep: 0, keepAt: V(), keepR: 2, inv: 0, shear: 0, dim: 0.3 };
  const f = grabFx(S, 'sig-extremespeed-still', { pal, life: 10, order: 6, fn: (f) => {
    toNdc(S, st.at, _v); f.A.set(st.r, st.k, _v.x, _v.y);
    toNdc(S, st.keepAt, _w);
    const d = Math.max(1, S.cam.position.distanceTo(st.keepAt)), hh = Math.tan((S.cam.fov * Math.PI) / 360) * d;
    f.B.set(_w.x, _w.y, st.keepR / hh, st.keep);
    f.C.set(st.inv, st.shear, st.dim, surge ? 1 : 0);
    f.mesh.visible = st.k > 0.001 && st.r > 0.001;
  } });
  f.st = st; return f;
}

// ---------- web of cuts ----------
// aS: start, birth. aE: end, width. aK: seed, bend, accent, weight.
// uA: clock, detonation age (<0 before), tension, fade. uB: center, push. uC: width scale, surge.
const CUT_VS = /* glsl */`
attribute vec4 aS; attribute vec4 aE; attribute vec4 aK;
varying vec4 vK; varying vec4 vS;
void main(){
  float age = uA.x-aS.w, det = uA.y;
  vec3 a = aS.xyz, b = aE.xyz;
  vec3 mid = (a+b)*.5, T = normalize(b-a);
  float grow = det>0. ? 1.+.45*(1.-exp(-det*14.)) : 1.;
  vec3 off = mid-uB.xyz; off -= T*dot(off,T);
  vec3 push = off*(det>0. ? uB.w*(1.-exp(-det*7.)) : 0.);
  a = mid+(a-mid)*grow+push; b = mid+(b-mid)*grow+push;
  float u = uv.x;
  vec3 c = mix(a,b,u);
  vec3 V = normalize(cameraPosition-c);
  vec3 X = cross(T,V); X = length(X)>1e-4 ? normalize(X) : vec3(0.,1.,0.);
  float prof = sin(3.14159*u);
  c += X*aK.y*prof;
  float fresh = exp(-max(age,0.)*9.);
  float w = aE.w*uC.x*(.4+1.1*fresh+uA.z*.1*sin(uA.x*90.+aK.x*40.));
  if (det>0.) w = aE.w*uC.x*(2.6*exp(-det*4.5)+.5)*(1.+.3*aK.w);
  float H = w*3.2+.05;
  vUv = vec2(u, uv.y*2.-1.); vK = aK; vS = vec4(age, w/H, fresh, length(b-a)/H);
  vW = c + X*vUv.y*H; vN = V; vO = c;
  gl_Position = age<0. ? vec4(2.,2.,2.,1.) : project(vW);
}`;
const CUT_FS = /* glsl */`
varying vec4 vK; varying vec4 vS;
void main(){
  float u = vUv.x, age = vS.x, det = uA.y, I = uEro.w;
  float head = clamp(age/.06,0.,1.);
  if (u>head) discard;
  float t = u*2.-1.;
  float prof = pow(max(0.,1.-t*t), .8);
  float n = texture2D(uTex, vec2(u*vS.w*.04+vK.x*7., vK.x*3.+uEro.z*.4)).r;
  float w = vS.y*prof*(.8+.4*n);
  float y = abs(vUv.y);
  vec3 body = vK.z>.5 ? uC0 : uC1, lite = vK.z>.5 ? mix(uC0,uC3,.45) : uC2;
  float cov = aa(0., w-y);
  float core = aa(0., w*.32-y);
  vec3 c = mix(body, lite, aa(0., w*.75-y));
  c = mix(c, uC3, core);
  float halo = exp(-max(y-w,0.)/(w*1.2+.06))*(1.-smoothstep(.6,1.,y))*prof;
  float a = cov*.95;
  vec3 g = body*halo*(.45+vS.z*.7)*I + lite*core*.25*I;
  // the racing tip
  float tip = exp(-abs(u-head)*vS.w*.5)*step(head,.999);
  g += uC3*tip*exp(-y*3.)*2.;
  if (det>0.) {
    // each cut tears open into a rift, then burns away from the edges
    float tear = texture2D(uTex, vec2(u*vS.w*.05+vK.x, vUv.y*.3+det*.8+vK.x)).b;
    float open = smoothstep(.0,.08,det);
    float rift = aa(0., w*.55-y+(n-.5)*w*.5)*open;
    c = mix(body*.8, body, aa(0., w*.9-y));
    float lip = aa(0., w*.78-y)*(1.-rift);
    c = mix(c, mix(lite,uC3,.5), lip*open);
    c = mix(c, mix(vec3(.01,.01,.03), body*.25, n), rift);
    float burn = aa(0., tear*.8+prof*.6-.25-uA.w*1.3);
    a *= burn; g = (body*halo*.7 + lite*lip*.5 + body*cov*.2)*I*burn*(1.-rift);
  } else {
    g += body*halo*uA.z*.5;
  }
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('sig-extremespeed-cut', CUT_VS, CUT_FS);

function cutGeo(cuts) {
  const N = 12, pos = [], uv = [], s = [], e = [], k = [], idx = [];
  cuts.forEach((c, i) => {
    for (let j = 0; j <= N; j++) for (let q = 0; q < 2; q++) {
      pos.push(0, 0, 0); uv.push(j / N, q); s.push(c.a.x, c.a.y, c.a.z, c.t); e.push(c.b.x, c.b.y, c.b.z, c.w); k.push(Math.random(), c.bend || 0, c.acc ? 1 : 0, c.heavy || 0);
      if (j < N && !q) { const o = i * (N + 1) * 2 + j * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(e, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 4));
  g.setIndex(idx); return g;
}

/** A batch of cuts [{a, b, t, w, bend, acc, heavy}]. st.det >= 0 once they go off. */
export function web(S, cuts, center, pal, o = {}) {
  const g = cutGeo(cuts), st = { det: -1, tension: 0, fade: 0 };
  const f = fx(S, 'sig-extremespeed-cut', g, { pal, life: o.life || 6, order: o.order ?? 26, depthTest: o.depthTest ?? false, glow: o.glow ?? 1,
    a: [0, -1, 0, 0], b: [center.x, center.y, center.z, o.push ?? 1.5], c: [1, 0, 0, 0], fn: (f, k, dt) => {
      if (st.det >= 0) { st.det += dt; st.fade = seg(st.det, 0.25, o.burn || 0.75); if (st.det > (o.burn || 0.75)) f.kill(); }
      f.A.set(f.t, st.det, st.tension, st.fade);
    } });
  const kill = f.kill.bind(f); f.kill = () => { if (f.dead) return; kill(); g.dispose(); };
  f.st = st; return f;
}

// ---------- stopped clock ----------
// uA: reveal, hand angle, shatter, ticks.
defMat('sig-extremespeed-dial', CARD_VS, /* glsl */`
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float I = uEro.w;
  float an = atan(p.x,p.y); float u = fract(an/TAU);
  float rev = step(u, uA.x*1.01);
  float sh = uA.z;
  // twelve sectors fly apart when it breaks
  float sec = floor(u*12.);
  vec2 dir = vec2(sin((sec+.5)/12.*TAU), cos((sec+.5)/12.*TAU));
  vec2 q = p - dir*sh*(.25+.3*hsh(sec));
  float rq = length(q); float uq = fract(atan(q.x,q.y)/TAU);
  float same = step(abs(floor(uq*12.)-sec),.5);
  float m = fill(abs(rq-.8)-.012)+fill(abs(rq-.76)-.004)+fill(abs(rq-.5)-.006)+fill(abs(rq-.12)-.008);
  float tk = uq*60.; float big = step(mod(floor(tk+.5),5.),.5);
  float d = abs(fract(tk+.5)-.5)/60.*TAU*rq;
  m += fill(d-mix(.004,.014,big))*step(mix(.7,.6,big),rq)*step(rq,.75);
  // roman-like marks
  float mk = (fract(uq*12.)-.5)*TAU/12.*rq;
  m += fill(sdBox(vec2(abs(mk)-.018, rq-.56), vec2(.006,.025)))*step(.4,hsh(floor(uq*12.)+2.));
  m += fill(sdBox(vec2(mk, rq-.56), vec2(.007,.03)))*step(hsh(floor(uq*12.)+2.),.4);
  float gear = uq*24.; m += fill(abs(rq-.36)-.02)*step(.5,fract(gear+uA.y*.2));
  float arc = fract(uq*3.-uA.y*.1); m += fill(abs(rq-.86)-.012*sin(PI*arc));
  m = clamp(m,0.,1.)*rev*mix(1.,same,step(.001,sh));
  // hands
  vec2 h1 = rot(uA.y)*p, h2 = rot(uA.y*.08+2.)*p;
  float hands = max(fill(sdSeg(h1, vec2(0.,-.12), vec2(0.,.68))-mix(.018,.003,clamp(h1.y/.68,0.,1.))), fill(sdSeg(h2, vec2(0.,-.08), vec2(0.,.45))-.022));
  hands = max(hands, fill(r-.04))*(1.-step(.001,sh))*step(.5,uA.x);
  float disc = (1.-smoothstep(.7,.82,r))*.45*rev*(1.-sh);
  float all = max(m,hands);
  vec3 c = mix(uC0*.3, mix(uC2,uC3,hands), all);
  float a = max(all*.9, disc);
  vec3 g = uC1*all*.7*I + uC2*hands*.6*I + uC1*exp(-abs(r-.8)*12.)*.25*rev*(1.-sh)*I;
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`);
export function dial(S, pal, life, fn) { return fx(S, 'sig-extremespeed-dial', null, { pal, life, order: 11, glow: 1, fn }); }

// ---------- vapor cone of a sonic boom, opening toward -Z ----------
// uA: radius, length, age, seed.
const CONE_VS = /* glsl */`
void main(){
  float an = uv.x*6.28318, v = uv.y;
  float r = uA.x*(.45+.55*pow(v,.7));
  vec3 d = vec3(cos(an),sin(an),0.);
  vUv = uv; vO = position; vN = normalize(mat3(modelMatrix)*(d+vec3(0.,0.,.5)));
  vW = (modelMatrix*vec4(d*r+vec3(0.,0.,-v*uA.y),1.)).xyz; gl_Position = project(vW);
}`;
defMat('sig-extremespeed-cone', CONE_VS, /* glsl */`
void main(){
  float v = vUv.y, k = uA.z, I = uEro.w;
  vec3 V = snorm(cameraPosition-vW); float fr = 1.-abs(dot(snorm(vN),V));
  vec4 n = texture2D(uTex, vec2(vUv.x*4.+uA.w, v*.5-k*1.5));
  float f = (1.-v)*1.1 + (n.b-.5)*1.1 + fr*.4 - .35 - k*1.1;
  float cov = aa(0.,f)*smoothstep(.05,.2,v);
  float lip = aa(0., .06-abs(v-.15))*(1.-k);
  vec3 c = mix(uC1, uC2, aa(.2,f)); c = mix(c, uC3, max(lip, aa(.55,f)));
  float a = max(cov*.7, lip*.9);
  gl_FragColor = outc(c, a*uEro.y, (uC1*cov*.4+uC2*lip*.8)*I*uEro.y);
}`);
export function cone(S, p, dir, r, len, o = {}) {
  const life = o.life || 0.45;
  return fx(S, 'sig-extremespeed-cone', once('xs-cone', () => grid(40, 12)), { pal: o.pal, life, delay: o.delay, order: 15, glow: 1, a: [r, len, 0, rand(0, 5)], fn: (f, k) => {
    f.mesh.position.copy(p).addScaledVector(dir, len * 0.5 + k * 1.5); f.mesh.lookAt(_v.copy(f.mesh.position).add(dir));
    const e = ease.out(k); f.A.x = r * lerp(0.4, 1.3, e); f.A.y = len * lerp(0.6, 1.2, e); f.A.z = k * 0.85;
  } });
}

// ---------- detonation: a cage of light blades bursting outward ----------
// uA: age, count, seed, surge.
defMat('sig-extremespeed-burst', CARD_VS, /* glsl */`
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float k = uA.x, I = uEro.w;
  float u = atan(p.y,p.x+1e-6)/TAU+.5;
  float m = 0., core = 0.; vec3 c = uC1;
  for (int j=0;j<2;j++){
    float fj = float(j); float N = uA.y*(1.+fj*.7);
    float s = u*N+fj*.37; float i = mod(floor(s),N); float f = abs(fract(s)-.5)*2.;
    float h = hsh(i*1.7+uA.z+fj*11.);
    float L = (.45+.55*h)*(1.-fj*.35);
    float r0 = .08+(.15+.5*h)*k*1.3 + fj*.08;
    float t = clamp((r-r0)/max(L-r0,.01),0.,1.);
    float w = (.4-fj*.15)*sin(PI*pow(t,.6))*(1.-k*.7);
    float in_ = step(r0,r)*step(r,L);
    float b = fill(f-w)*in_*step(.02,w);
    float cc = fill(f-w*.3)*in_*step(.02,w);
    if (b>m) { m = b; c = fj>.5 ? uC0 : uC1; }
    core = max(core, cc);
  }
  c = mix(c, mix(uC2,uC3,.5), core);
  float glow = exp(-r*4.)*(1.-k)*(1.-smoothstep(.6,1.,r));
  gl_FragColor = outc(c, m*.95*uEro.y, (c*m*.35+uC1*glow*.5)*I*uEro.y);
}`);
export function burst(S, p, r, o = {}) {
  const roll = rand(0, TAU);
  return fx(S, 'sig-extremespeed-burst', null, { pal: o.pal, life: o.life || 0.55, delay: o.delay, order: 27, depthTest: false, glow: 1, a: [0, o.n || 11, rand(0, 30), o.surge ? 1 : 0], fn: (f, k) => {
    f.mesh.position.copy(p); f.mesh.quaternion.copy(S.cam.quaternion); f.mesh.rotateZ(roll);
    f.mesh.scale.setScalar(r * lerp(0.6, 1.1, ease.out(seg(k, 0, 0.5)))); f.A.x = k; f.op = 1 - seg(k, 0.75, 1);
  } });
}

export function warmFx(S) {
  for (const k of ['still', 'dial', 'cone', 'burst']) fx(S, 'sig-extremespeed-' + k, null);
  web(S, [{ a: V(), b: V(0, 1, 0), t: 0, w: 0.1 }], V(), [0, 0, 0, 0], { life: 1 });
}
