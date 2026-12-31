import * as THREE from 'three';
import { toon } from '../../../hd/shared.js';
import { rng, clamp, lerp, smooth } from '../../../core.js';
import { detailTextures } from '../../../hd/terrain/bake.js';
import { LIGHT_GLSL } from '../../../hd/cave/light.js';
import { caveTextures } from '../../../hd/cave/tex.js';
import { propMat, crystalMat, CUT_GLSL } from '../../../hd/cave/mats.js';

// Surfaces of the campaign caves, grown out of the Mt. Moon shaders. Rock between the camera and
// the player is pressed down toward the floor in the vertex stage, so the shell never opens a hole.

export const LOW_GLSL = /* glsl */`
uniform sampler2D uCfT; uniform vec4 uCfX;
uniform vec4 uLowP; // player x, floor y, z, strength
uniform vec4 uLowC; // direction to camera xz, horizontal distance, camera height above floor
uniform vec4 uLowK; // knee, slope cap, half width, mode (1 = press down, 0 = off)
vec4 cfAt(vec2 xz){ return textureLod(uCfT, (xz-uCfX.xy)*uCfX.zw, 0.); }
// Height above the player's floor that rock at xz may keep.
float lowCap(vec2 xz){
  vec2 r = xz-uLowP.xz; float t = dot(r,uLowC.xy); float s = abs(r.x*uLowC.y-r.y*uLowC.x);
  float dist = max(uLowC.z, 1.);
  float sight = uLowC.w/dist; // rise of the line from the player's feet to the eye
  float steep = smoothstep(.55, 1.3, sight);
  float knee = clamp(sight*.9, .3, uLowK.x);
  // a low plinth in the foreground, always under that line
  float cap = knee + max(t-2.,0.)*mix(min(sight*.45, uLowK.y), uLowK.y*1.5, steep);
  float o = max(s-(uLowK.z + max(t,0.)*.5),0.);
  cap += o*o*.12;
  // steep views leave the rock beside and behind the player standing
  float bk = max(mix(.5, 3.2, steep)-t + min(s,8.)*.25*steep, 0.);
  cap += bk*bk*mix(.8,1.1,steep) + bk*mix(.5,1.2,steep);
  cap = min(cap, .5 + max(t,0.)*sight*.85 + max(s-1.8,0.)*2.5 + max(-t,0.)*6.);
  vec2 c = uLowP.xz+uLowC.xy*uLowC.z; float dc = length(xz-c);
  return min(cap, max(uLowC.w-1.6, .3) + max(dc-2.,0.)*1.2);
}
// Presses rock down under the cap. k is how much height is left (1 = untouched).
// The squeeze is linear above a low foot, so tall triangles stay flush with the rock around them.
float lowY(vec3 p, out float k){
  k = 1.;
  if (uLowP.w <= 0. || uLowK.w < .5) return p.y;
  vec4 f = cfAt(p.xz);
  float h = p.y-f.r;
  if (h <= 0.) return p.y;
  float cap = max(lowCap(p.xz) + uLowP.y - f.r, .3);
  float top = max(f.g, 3.) + 1.;
  if (cap >= top) return p.y;
  k = cap/top;
  float a = min(.3, cap*.5);
  if (h <= a) return p.y;
  return f.r + a + (h-a)*(cap-a)/(top-a);
}
`;

/** lowCap() on the CPU. */
export function lowCap(x, z, P, C, K) {
  const rx = x - P.x, rz = z - P.z, t = rx * C.x + rz * C.y, s = Math.abs(rx * C.y - rz * C.x);
  const sight = C.w / Math.max(C.z, 1), steep = smooth(0.55, 1.3, sight), knee = clamp(sight * 0.9, 0.3, K.x);
  let cap = knee + Math.max(t - 2, 0) * lerp(Math.min(sight * 0.45, K.y), K.y * 1.5, steep);
  const o = Math.max(s - (K.z + Math.max(t, 0) * 0.5), 0); cap += o * o * 0.12;
  const bk = Math.max(lerp(0.5, 3.2, steep) - t + Math.min(s, 8) * 0.25 * steep, 0);
  cap += bk * bk * lerp(0.8, 1.1, steep) + bk * lerp(0.5, 1.2, steep);
  cap = Math.min(cap, 0.5 + Math.max(t, 0) * sight * 0.85 + Math.max(s - 1.8, 0) * 2.5 + Math.max(-t, 0) * 6);
  const dc = Math.hypot(x - P.x - C.x * C.z, z - P.z - C.y * C.z);
  return Math.min(cap, Math.max(C.w - 1.6, 0.3) + Math.max(dc - 2, 0) * 1.2);
}

const VHEAD = LOW_GLSL + 'varying vec3 vO; varying float vK;';

/** Wraps a toon material's compile hook. */
function patch(m, key, fn, uniforms) {
  Object.assign(m.userData.u, uniforms);
  const prev = m.onBeforeCompile, ck = m.customProgramCacheKey() + '|' + key;
  m.customProgramCacheKey = () => ck;
  m.onBeforeCompile = (s, r) => { prev.call(m, s, r); fn(s); };
  return m;
}

/** Tileable fracture map: R distance to an open crack, G cell tone, B distance to any cell edge, A fine cracks. */
let crackTex;
function cracks() {
  if (crackTex) return crackTex;
  const N = 512, R = rng(4242), data = new Uint8Array(N * N * 4);
  const layer = (C, keep, out) => {
    const S = Array.from({ length: C * C }, () => [0.1 + R() * 0.8, 0.1 + R() * 0.8, R()]);
    const open = Uint8Array.from({ length: 4096 }, () => (R() < keep ? 1 : 0));
    const near = new Float32Array(27);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / N) * C, v = (y / N) * C, gx = Math.floor(u), gy = Math.floor(v);
      let d1 = 1e9, ax = 0, ay = 0, id = 0;
      let n = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const c = (((gy + j) % C) + C) % C * C + ((((gx + i) % C) + C) % C), dx = gx + i + S[c][0] - u, dy = gy + j + S[c][1] - v, d = dx * dx + dy * dy;
        near[n++] = dx; near[n++] = dy; near[n++] = c; if (d < d1) { d1 = d; ax = dx; ay = dy; id = c; }
      }
      let e = 9, eo = 9;
      for (let m = 0; m < 27; m += 3) {
        const c = near[m + 2]; if (c === id) continue;
        const ex = near[m] - ax, ey = near[m + 1] - ay, l = Math.hypot(ex, ey), d = ((ax + near[m]) * 0.5 * ex + (ay + near[m + 1]) * 0.5 * ey) / l;
        if (d < e) e = d;
        if (open[(Math.min(id, c) * 131 + Math.max(id, c) * 7) % open.length] && d < eo) eo = d;
      }
      out((y * N + x) * 4, eo, e, S[id][2]);
    }
  };
  const q = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  layer(6, 0.55, (o, eo, e, t) => { data[o] = q(eo * 4); data[o + 1] = q(t); data[o + 2] = q(e * 4); });
  layer(11, 0.4, (o, eo) => { data[o + 3] = q(eo * 3); });
  const t = (crackTex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType));
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

const col = (c) => new THREE.Color().setRGB(c[0], c[1], c[2]);

const HEAD = LIGHT_GLSL + LOW_GLSL + CUT_GLSL + /* glsl */`
uniform sampler2D uPaint; uniform sampler2D uRock; uniform sampler2D uFloor; uniform sampler2D uCrack;
uniform vec3 uSec; uniform vec3 uPath; uniform vec3 uDust; uniform vec3 uVein; uniform vec3 uBg; uniform vec4 uLook; uniform vec4 uFade;
uniform vec4 uCvRing;
varying vec3 vN; varying vec4 vD; varying vec3 vO; varying float vK;
vec3 cN; float cVein; float cCaus; float cWet; float cGlint; float cOcc; float cSnow; float cGloss; float cDeep; float cGlow;
vec3 cHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec4 cPebble(vec2 p, float dens, float rmax, float aa){
  vec2 c = floor(p); vec3 h = cHash(c);
  if (h.z > dens) return vec4(0.);
  float r = rmax*(.45+.55*fract(h.x*5.13+h.z*3.7));
  vec2 o = fract(p) - (.5 + (h.xy-.5)*(1.-2.6*rmax));
  float an = h.y*6.283 + h.z*20.; vec2 ax = vec2(cos(an),sin(an));
  vec2 q = vec2(dot(o,ax), dot(o,vec2(-ax.y,ax.x))*1.3);
  float d = length(q)/r;
  vec2 os = o - vec2(-.3,-.35)*r; vec2 qs = vec2(dot(os,ax), dot(os,vec2(-ax.y,ax.x))*1.3);
  float sh = 1.-smoothstep(.8,1.4,length(qs)/r);
  float m = 1.-smoothstep(1.-aa/r, 1.+aa/r, d);
  return vec4(m, sh, fract(h.x*7.31+h.y*3.1), dot(o/r, vec2(.6,.7))*.6 + (1.-d)*.5);
}
`;

const PRE = /* glsl */`
  vec3 P = vO; vec3 N0 = normalize(vN+vec3(0.,1e-5,0.));
  vec3 dPx = dFdx(P), dPy = dFdy(P);
  float px = max(length(dPx), length(dPy));
  float dist = length(vHdW-cameraPosition);
  float near = 1.-smoothstep(18., 40., dist);
  float fl = clamp(vD.y,0.,1.);
  vec4 CF = cfAt(P.xz);
  float hgt = P.y-CF.r;
  CV_DISSOLVE(vHdW, max(fl, 1.-smoothstep(.15,.6,hgt)))
  cN = N0; cVein = 0.; cCaus = 0.; cWet = 0.; cGlint = 0.; cOcc = 1.; cSnow = 0.; cGloss = 0.; cDeep = 0.; cGlow = 0.;
  vec3 base = diffuseColor.rgb, col = base;
  float top = smoothstep(.6,.85,N0.y);
  vec3 V0 = normalize(cameraPosition-vHdW);
`;

// uLook: x strata, y stone cover, z texture scale, w facet strength
const ROCK = /* glsl */`{
${PRE}
  if (fl < .99) {
    float form = clamp(vD.x,0.,1.);
    vec3 an = abs(N0); vec2 bw = pow(an.xz+1e-3, vec2(5.)); bw /= bw.x+bw.y;
    vec2 S = vec2(1./13., 1./15.)*mix(1.,1.6,form)/uLook.z;
    vec4 rx = textureGrad(uRock, P.zy*S, dPx.zy*S, dPy.zy*S);
    vec4 rz = textureGrad(uRock, P.xy*S+.37, dPx.xy*S, dPy.xy*S);
    vec4 r = rx*bw.x + rz*bw.y;
    vec2 t2 = (r.rg*2.-1.)*1.25;
    vec3 tilt = vec3(0., t2.y, t2.x)*bw.x + vec3(t2.x, t2.y, 0.)*bw.y;
    float macro = textureLod(uNoise, (P.xz+P.y*.4)/46., 0.).r;
    float macro2 = textureLod(uNoise, (P.zx+P.y*.7)/17., 0.).g;
    float side = (1.-top)*mix(1.,.35,form)*uLook.w;
    float sy = (P.y + P.x*.1 - P.z*.06 + macro*4.)*.55/uLook.z;
    float layer = floor(sy), f = fract(sy);
    vec3 lh = cHash(vec2(layer, 3.7));
    vec3 rc = base*mix(vec3(.9,.93,1.08), vec3(1.1,1.,.95), smoothstep(.15,.85,lh.y*.55+macro*.45));
    float strat = (.25+.75*lh.x)*(1.-top)*mix(1.,.35,form)*smoothstep(.25,.6,macro2+(uLook.x-1.)*.3)*min(uLook.x,1.3);
    tilt.y += (smoothstep(.88,.98,f)*.45 - (1.-smoothstep(0.,.12,f))*.4)*strat;
    rc *= mix(1., .86+.24*smoothstep(0.,.9,f), strat);
    float fs = t2.x*.7 + t2.y;
    float fstep = smoothstep(-.5,-.25,fs)*.5 + smoothstep(.1,.35,fs)*.5;
    rc *= mix(vec3(1.), mix(vec3(.8,.8,.92), vec3(1.1,1.07,1.03), fstep), side*.8);
    rc *= mix(1., .8+.4*r.b, side);
    rc = mix(rc, rc*vec3(.6,.6,.78), clamp(r.a*.7*side,0.,1.));
    cOcc = 1.-r.a*.3*side;
    vec2 guv = vec2(P.x+P.z, P.y)/vec2(5.,11.);
    float gr = texture2D(uPaint, guv).r;
    rc *= 1.+(gr-.5)*.12;
    vec3 tn = tilt*.6*side;
    if (top > .01) {
      // weathered crowns: broad chiseled planes and settled dust
      const mat2 TR = mat2(.8,.6,-.6,.8);
      vec2 tu = TR*P.xz/16.;
      vec4 F = textureGrad(uRock, tu, TR*dPx.xz/16., TR*dPy.xz/16.);
      vec4 g2 = textureGrad(uPaint, P.xz/7., dPx.xz/7., dPy.xz/7.);
      float tk = top*(1.-form*.6);
      vec2 ft = (F.rg*2.-1.)*1.2;
      float st = smoothstep(-.4,.4,ft.x+ft.y*.6);
      vec3 tc = rc*mix(.86,1.08,st)*(.9+.2*F.b)*(1.+(g2.r-.5)*.16);
      tc = mix(tc, tc*vec3(.66,.66,.78), clamp(F.a*.6,0.,1.));
      float dust = smoothstep(.5,.72,g2.g*.55+macro2*.55);
      tc = mix(tc, uDust*dot(base,vec3(.333))/max(dot(uDust,vec3(.333)),.01)*1.1, dust*.4);
      rc = mix(rc, tc, tk);
      tn += vec3(ft.x,0.,ft.y)*.45*tk;
    }
    if (vD.z > .01) {
      float br = textureLod(uNoise, (P.xz+P.y*.8)/7., 0.).g;
      cVein = smoothstep(.3,.8,r.a)*smoothstep(.55,.75,br)*vD.z*(1.-fl);
    }
    cN = normalize(N0 + tn*(1.-fl));
    col = rc;
  }
  if (fl > .01) {
    vec2 xz = P.xz;
    vec4 p1 = textureGrad(uPaint, xz/5., dPx.xz/5., dPy.xz/5.);
    vec4 p2 = textureGrad(uPaint, xz/17.+.3, dPx.xz/17., dPy.xz/17.);
    float big = textureLod(uNoise, xz/40., 0.).r;
    float pe = vD.x+((p1.g-.5)*.25+(p2.g-.5)*.3)*smoothstep(0.,.3,vD.x);
    float path = smoothstep(.3,.75,pe);
    const float FS = 1./12.;
    vec4 F = textureGrad(uFloor, xz*FS, dPx.xz*FS, dPy.xz*FS);
    float cover = smoothstep(.42,.62, big*.65+p2.g*.35 + (F.b-.5)*.2 + uLook.y);
    float aa = clamp(px*.8,.01,.2);
    float jw = .02+.05*p1.g;
    float joint = (1.-smoothstep(jw, jw+.05+aa, F.a))*smoothstep(.3,.55,p2.a*.5+p1.g*.5+.12);
    float rim = smoothstep(.05,.5,F.a);
    vec3 soil = base*vec3(.88,.85,.9)*(.9+.2*p2.g)*(1.+(p1.a-.5)*.16);
    vec3 stone = base*(.96+.18*F.b)*mix(vec3(.97,.98,1.04), vec3(1.04,1.,.97), F.b);
    stone *= (1.+(p1.r-.5)*.12) * mix(.92,1.03,rim);
    stone = mix(stone, soil*.7, joint*.8);
    vec3 fc = mix(soil, stone, cover);
    float fringe = smoothstep(.05,.35,pe)*(1.-path);
    vec3 pc = uPath*(.93+.12*p2.g)*(1.+(p1.a-.5)*.1+(p1.r-.5)*.06);
    pc *= mix(vec3(1.), base/max(dot(base,vec3(.333)),.01), .2);
    pc *= mix(vec3(.92), vec3(1.02), smoothstep(.5,1.,pe));
    fc *= 1.-fringe*.12;
    fc = mix(fc, mix(fc,pc,.75), path*.8);
    vec2 ft = (F.rg*2.-1.)*cover*(1.-path)*.7;
    if (uCvRing.z > 0.) {
      vec2 o = xz-uCvRing.xy; float rr = length(o);
      if (rr < uCvRing.z+1.) {
        float ang = atan(o.y,o.x+1e-5)/6.2832+.5;
        float band = floor(rr/1.5), bf = fract(rr/1.5);
        float nseg = 6.+band*6.; float sa = ang*nseg+band*.37; float sf = fract(sa);
        float e = min(min(bf,1.-bf)*1.5, min(sf,1.-sf)*6.2832*rr/nseg);
        float inside = 1.-smoothstep(uCvRing.z-.05,uCvRing.z+.05,rr+(p1.g-.5)*.3);
        vec3 hh = cHash(vec2(floor(sa),band));
        vec3 sc = uPath*(.86+.14*hh.x)*mix(.9,1.03,smoothstep(0.,.25,e))*(1.+(p1.r-.5)*.1);
        sc = mix(sc*.7, sc, smoothstep(.01,.035+px,e));
        fc = mix(fc, sc, inside); ft *= 1.-inside;
        float ringL = 1.-smoothstep(.02,.045+px,abs(rr-uCvRing.w));
        float ring2 = 1.-smoothstep(.015,.04+px,abs(rr-uCvRing.w-.45));
        vec2 tq = vec2((fract(ang*16.)-.5)*6.2832*rr/16., rr-uCvRing.w-.23); float tick = 1.-smoothstep(.08,.12,abs(tq.x)*.6+abs(tq.y));
        cGlow = max(max(ringL,ring2*.5), tick*.7)*inside;
      }
    }
    if (near > 0.) {
      float dens = mix(.2,.05,path)+fringe*.3;
      vec4 pb = cPebble(xz*1.9+3.1, dens, .16, px*1.9);
      fc *= 1.-pb.y*.3*near;
      fc = mix(fc, mix(fc, uDust, .35)*(.8+.45*pb.z)*(.85+.3*pb.w), pb.x*near);
      vec4 pb2 = cPebble(xz*5.3+7.7, dens*1.2, .18, px*5.3);
      fc *= 1.+(pb2.x*(pb2.z-.3)*.5-pb2.y*.1)*near;
      vec2 g = xz*9.; vec3 h = cHash(floor(g));
      cGlint = step(.975,h.z)*(1.-smoothstep(.05,.2,length(fract(g)-.5)))*(.5+.5*sin(uTime*2.+h.x*40.))*near*(1.-path*.7);
    }
    cWet = clamp(vD.w*1.6+(p1.g-.5)*.5*step(.01,vD.w),0.,1.)*fl;
    cWet = smoothstep(.3,.6,cWet);
    fc *= mix(vec3(1.), vec3(.62,.66,.8), cWet);
    col = mix(col, fc, fl);
    cN = normalize(mix(cN, normalize(N0+vec3(ft.x,0.,ft.y)*.45+vec3(p1.g-.5,0.,p1.a-.5)*.12), fl));
  }
  if (vD.w > .01 && fl < .5) {
    vec2 cp = vec2(P.x*.8+P.z*.6, P.y*.8+P.z*.3-P.x*.3);
    cp += .25*vec2(sin(cp.y*1.3+uTime*.8), cos(cp.x*1.1+uTime*.7));
    float c1 = texture2D(uPaint, cp/5.+uTime*vec2(.02,.03)).b;
    float c2 = texture2D(uPaint, mat2(.8,.6,-.6,.8)*cp/6.3-uTime*vec2(.025,.015)).b;
    cCaus = smoothstep(.25,1.,c1*c2*2.4)*vD.w;
  }
  diffuseColor.rgb = col;
}`;

const FADE = /* glsl */`
  {
    // rock far from any floor sinks into the dark
    vec4 F2 = cfAt(vO.xz);
    float fd = smoothstep(uFade.x, uFade.y, F2.b);
    o = mix(o, uBg, fd*uFade.z);
  }
`;

const ROCK_OUT = /* glsl */`{
  vec3 alb = diffuseColor.rgb;
  vec3 B = cvBaked(vO, cN)*cOcc;
  vec3 V = normalize(cameraPosition-vHdW);
  float fl = clamp(vD.y,0.,1.);
  float sh = mix(1., .5+.5*hdShadow, fl*.85);
  vec3 albB = mix(alb, vec3(dot(alb,vec3(.333))), .35);
  vec3 o = outgoingLight*uCvKey + albB*B*sh;
  float fr = 1.-max(dot(cN,V),0.);
  o += (B*.8+uAmbSky*.25)*smoothstep(.55,.95,fr)*.22*(1.-fl);
  o += (B*1.5+uVein*.25)*cVein*1.6;
  o += (B*.4+vec3(.03,.1,.15))*cCaus*.7;
  o += (B+uAmbSky*.3)*cWet*fr*fr*.6;
  o += (B+vec3(.25,.3,.5))*cGlint*2.5;
  o += uVein*1.3*cGlow*(.6+.3*sin(uTime*1.5-length(vO.xz-uCvRing.xy)*1.5));
  float pk = 1.-smoothstep(.15,.55,vK);
  if (pk > 0.) {
    // pressed rock settles into a calm, darker plinth
    vec4 sp = texture2D(uPaint, vHdW.xz/8.);
    vec4 sr = texture2D(uRock, vHdW.xz/14.);
    vec3 sa = uSec*(.82+.3*sr.b)*(.93+.14*sp.r);
    vec3 sec = sa*(uAmbSky*1.3+uSunCol*.4)*uCvKey*1.05 + sa*B*.5;
    o = mix(o, sec, pk*.7);
  }
  ${FADE}
  outgoingLight = o;
}`;

// ---------- ice ----------
// vD on ice: x = snow cover on the floor / form on walls, y = floor-ness, z = extra snow on walls (or clear ice when < 0), w = wet
const ICE = /* glsl */`{
${PRE}
  float lum = dot(base, vec3(.333));
  if (fl < .99) {
    float form = clamp(vD.x,0.,1.);
    vec3 an = abs(N0); vec2 bw = pow(an.xz+1e-3, vec2(4.)); bw /= bw.x+bw.y;
    vec2 S = vec2(1./11., 1./16.)*mix(1.,1.7,form);
    vec4 rx = textureGrad(uRock, P.zy*S, dPx.zy*S, dPy.zy*S);
    vec4 rz = textureGrad(uRock, P.xy*S+.37, dPx.xy*S, dPy.xy*S);
    vec4 r = rx*bw.x + rz*bw.y;
    vec2 t2 = (r.rg*2.-1.)*1.1;
    vec3 tilt = vec3(0., t2.y, t2.x)*bw.x + vec3(t2.x, t2.y, 0.)*bw.y;
    float side = 1.-top;
    // look into the ice: layers shift with the view
    vec3 Q = P - V0*1.4, Q2 = P - V0*3.;
    vec2 u1 = vec2(Q.x+Q.z, Q.y), u2 = vec2(Q2.x-Q2.z, Q2.y);
    float inner = textureLod(uNoise, u1*vec2(.09,.035), 0.).r;
    float inner2 = textureLod(uNoise, u2*vec2(.05,.02)+.4, 0.).g;
    float flow = textureLod(uNoise, vec2((P.x+P.z*.8)*.16, P.y*.025), 0.).a;
    float fs = t2.x*.7 + t2.y;
    float fstep = smoothstep(-.5,-.2,fs)*.5 + smoothstep(.1,.35,fs)*.5;
    vec3 deep = base*vec3(.08,.24,.7), mid = base*vec3(.45,.85,1.15), pale = mix(base, vec3(.7,.93,1.), .55);
    float g = clamp(.12 + fstep*.4*side + (inner-.5)*.8 + (inner2-.5)*.4 + smoothstep(0.,6.,hgt)*.22 + (r.b-.5)*.5, 0., 1.);
    vec3 ic = mix(deep, mid, smoothstep(.05,.6,g));
    ic = mix(ic, pale, smoothstep(.62,1.,g)*.75);
    // frozen flow lines and internal fractures
    float streak = smoothstep(.6,.68,flow)*(1.-smoothstep(.7,.82,flow));
    ic = mix(ic, pale, streak*.3*side);
    float frac = textureLod(uCrack, vec2(Q.x*.8+Q.z*.6, Q.y*.6)/9., 1.).a;
    float fr2 = (1.-smoothstep(.02,.12,frac))*smoothstep(.45,.65,inner2);
    ic += pale*fr2*.25;
    ic = mix(ic, pale*1.1, clamp(r.a,0.,1.)*.45*side);
    float gl = fract((P.x+P.z)*.11 + P.y*.16 + dot(V0.xz, N0.zx)*.6);
    float sheen = (smoothstep(0.,.02,gl)*(1.-smoothstep(.08,.11,gl)) + smoothstep(.15,.16,gl)*(1.-smoothstep(.18,.2,gl))*.7)*step(.45,inner);
    cGloss = (1.-fl)*(.4+sheen*.8);
    cDeep = (1.-g)*(1.-fl);
    // snow settles on crowns and ledges, hanging over the lip in scallops
    vec4 sn = textureGrad(uPaint, P.xz/8., dPx.xz/8., dPy.xz/8.);
    float drip = textureLod(uNoise, P.xz*.12, 0.).g;
    // only the crowns carry a full cap; lower ledges get a dusting
    float crown = smoothstep(1., 3.5, hgt);
    float snow = smoothstep(.74,.84, N0.y + (sn.g-.5)*.08 + (drip-.5)*.16 - (1.-crown)*.15 + vD.z);
    vec3 sc = uDust*(.95+.06*sn.r)*mix(.88,1.,smoothstep(.1,.5,lum));
    col = mix(ic, sc, snow);
    cSnow = snow; cGloss *= 1.-snow; cDeep *= 1.-snow;
    cN = normalize(N0 + tilt*.55*side*(1.-snow*.85) + vec3(sn.g-.5,0.,sn.a-.5)*.3*snow);
  }
  if (fl > .01) {
    vec2 xz = P.xz;
    vec4 p1 = textureGrad(uPaint, xz/6., dPx.xz/6., dPy.xz/6.);
    vec4 p2 = textureGrad(uPaint, xz/19.+.3, dPx.xz/19., dPy.xz/19.);
    float big = textureLod(uNoise, xz/37., 0.).r;
    vec2 par = V0.xz/max(V0.y,.35);
    // depth under the surface
    vec2 d1 = xz-par*.5, d2 = xz-par*1.6;
    float n1 = textureLod(uNoise, d1/9., 0.).g, n2 = textureLod(uNoise, d2/21.+.5, 0.).r;
    mat2 rot = mat2(.8,.6,-.6,.8);
    const float KS = 1./26.;
    vec2 jit = (textureLod(uNoise, xz*.3, 1.).rg-.5)*.1 + (textureLod(uNoise, xz*.05, 0.).gr-.5)*1.2;
    vec2 ku = (xz+jit)*KS;
    vec4 K1 = textureGrad(uCrack, ku, dPx.xz*KS, dPy.xz*KS);
    float body = clamp(n2*.8+n1*.35+(K1.g-.5)*.14-.1, 0., 1.);
    vec3 deep = base*vec3(.14,.32,.72), lite = mix(base, vec3(.8,.94,1.), .55);
    vec3 fc = mix(deep, base*.8, smoothstep(.15,.7,body));
    fc = mix(fc, lite, smoothstep(.7,1.,body)*.5);
    float aa = px*1.2;
    float zone = smoothstep(.3,.55,textureLod(uNoise, xz/31.+.7, 0.).g);
    float crack = (1.-smoothstep(.01,.025+aa,K1.r))*zone;
    float halo = (1.-smoothstep(0.,.3,K1.r))*zone;
    vec2 ku2 = rot*(d1+jit)*KS*1.3+.37;
    float under = 1.-smoothstep(.02,.12+aa,textureGrad(uCrack, ku2, dPx.xz*KS, dPy.xz*KS).a);
    // fracture planes sinking into the ice
    float sink = 0.;
    for (int i = 1; i <= 4; i++) { float fi = float(i); sink += (1.-smoothstep(0.,.08,textureLod(uCrack, ku-par*fi*.09*KS, 1.).r))*(1.-fi*.2); }
    fc = mix(fc, lite, clamp(halo*halo*.3 + under*.22*zone + sink*.22*zone, 0., .7));
    fc = mix(fc, vec3(.92,.98,1.), crack*.8);
    vec4 bb = cPebble(d1*3.1, .1*smoothstep(.45,.65,n1), .12, px*3.1);
    fc += lite*bb.x*.2*near;
    // frost and drifts
    // vD.x carries how far the drift reaches in from the edge
    float reachS = vD.x*3.;
    float edgeN = (p1.g-.5)*.35 + (p2.g-.5)*1.1 + (big-.5)*.6;
    float se = (reachS + edgeN*min(1.,reachS*1.5) + CF.b)*1.4 + .5;
    float patchN = textureLod(uNoise, xz/23.+.21, 0.).r*.75 + p2.g*.25;
    se = max(se, (patchN-.7)*9. + .5 - (1.-min(uLook.w,1.))*2. - step(.05,vD.w)*2.);
    se -= (1.-smoothstep(0.,.08,vD.x))*3.;
    float snow = smoothstep(.46,.56,se);
    float frost = smoothstep(.0,.5,se)*(1.-snow);
    // skate-like scratches
    vec2 sq = rot*xz;
    float scr = textureGrad(uPaint, sq*vec2(.08,.9), dPx.xz*.5, dPy.xz*.5).r;
    fc = mix(fc, lite, smoothstep(.66,.78,scr)*.1*near);
    fc = mix(fc, uDust*.9, frost*(.15+.3*p1.a));
    float rip = sin(dot(xz,vec2(.8,.6))*3.+p2.g*9.)*.5+.5;
    vec3 sc = uDust*(.95+.06*p1.r)*(.97+.04*rip);
    sc *= mix(vec3(.8,.88,1.04), vec3(1.), smoothstep(.5,1.3,se));
    fc = mix(fc, sc, snow);
    cWet = smoothstep(.3,.7,vD.w)*fl;
    fc = mix(fc, deep*.8, cWet*.5);
    col = mix(col, fc, fl);
    cSnow = mix(cSnow, snow, fl);
    cGloss = mix(cGloss, (1.-snow)*(1.-frost*.6), fl);
    cDeep = mix(cDeep, (1.-body)*(1.-snow), fl);
    vec2 ft = vec2(K1.g-.5, fract(K1.g*7.)-.5)*.06;
    cN = normalize(mix(cN, normalize(N0+vec3(ft.x,0.,ft.y)*(1.-snow)+vec3(p1.g-.5,0.,p2.g-.5)*.3*snow), fl));
    if (near > 0.) {
      vec2 g = xz*7.; vec3 h = cHash(floor(g));
      cGlint = step(.97,h.z)*(1.-smoothstep(.05,.22,length(fract(g)-.5)))*(.5+.5*sin(uTime*2.5+h.x*40.+V0.x*6.))*near*snow;
    }
  }
  diffuseColor.rgb = col;
}`;

const ICE_OUT = /* glsl */`{
  vec3 alb = diffuseColor.rgb;
  vec3 B = cvBaked(vO, cN);
  vec3 V = normalize(cameraPosition-vHdW);
  float fl = clamp(vD.y,0.,1.);
  float sh = mix(1., .55+.45*hdShadow, fl*.85);
  vec3 o = outgoingLight*uCvKey*mix(.8,1.2,cSnow) + alb*B*sh*.7;
  // cool shadows in snow
  o = mix(o, o*vec3(.72,.84,1.12), cSnow*(1.-hdShadow)*.8);
  float fr = 1.-max(dot(cN,V),0.);
  // light scattered inside the glacier
  o += vec3(.0,.13,.3)*cDeep*(.6+.4*sin(uTime*.6+vO.x*.2+vO.z*.15))*(1.-fl*.5);
  o += (B*.5+vec3(.2,.55,.9))*smoothstep(.55,.95,fr)*.3*(1.-fl)*(1.-cSnow);
  vec3 R = reflect(-V, cN);
  if (fl > .01 && cGloss > .01) {
    // mirrored glow of the surroundings and broad painted streaks that slide with the view
    vec3 env = cvIrr(vO+vec3(R.x*5., 2.5, R.z*5.));
    vec2 rp = vO.xz*.35 + R.xz*9.;
    vec2 ax = vec2(.6,.8);
    float u = dot(rp,ax), w = dot(rp,vec2(-ax.y,ax.x));
    float st = textureLod(uNoise, vec2(u*.05, w*.012), 0.).r;
    float band = fract(u*.11 + st*.8);
    float streak = smoothstep(.0,.03,band)*(1.-smoothstep(.16,.2,band))*.7 + smoothstep(.26,.28,band)*(1.-smoothstep(.31,.33,band))*.6;
    streak *= smoothstep(.35,.6,textureLod(uNoise, vec2(w*.03, u*.02)+.3, 0.).g);
    float fres = .3+.7*pow(fr,2.);
    vec3 refl = mix(vec3(.02,.08,.22), vec3(.5,.75,1.), streak*.8) + env*.8;
    o = mix(o, o*.72+refl*.7, cGloss*fl*fres);
    vec3 H = normalize(V+uSunDir);
    o += uSunCol*smoothstep(.985,.995,dot(cN,H))*.5*cGloss*fl*hdShadow;
  }
  o += vec3(.5,.75,1.)*max(cGloss-.4,0.)*.35*(1.-fl);
  vec3 H2 = normalize(V+uSunDir);
  o += uSunCol*smoothstep(.93,.97,dot(cN,H2))*.35*(1.-fl)*(1.-cSnow);
  o += vec3(.8,.9,1.)*cGlint*2.2;
  float pk = 1.-smoothstep(.15,.55,vK);
  if (pk > 0.) { float sp = texture2D(uPaint, vHdW.xz/9.).g; o = mix(o, mix(uSec,uDust,.6)*(uAmbSky+uSunCol*.4)*uCvKey*(.8+.15*sp), pk*.8); }
  ${FADE}
  outgoingLight = o;
}`;

const VERT = /* glsl */`
  vO = (modelMatrix*vec4(transformed,1.)).xyz;
  float lk; transformed.y = lowY(vO, lk) - modelMatrix[3].y; vK = lk;
`;

export function caveRockMat(U, L) {
  const T = detailTextures(), C = caveTextures();
  return toon({
    vertexColors: true, key: L.ice ? 'camp-cave-ice' : 'camp-cave-rock', ramp: 0, soft: L.ice ? 0.35 : 0.3, shade: L.ice ? 0xd8e8ff : 0xe8e4ff,
    uniforms: {
      ...U, uPaint: { value: T.paint }, uRock: { value: C.rock }, uFloor: { value: C.floor }, uCrack: { value: L.ice ? cracks() : C.floor },
      uPath: { value: col(L.path) }, uSec: { value: col(L.ice ? L.rock : L.rockTop) }, uDust: { value: col(L.dust) }, uVein: { value: new THREE.Color(L.glowVein) },
      uLook: { value: new THREE.Vector4(L.strata, L.stones, 1, L.ice ? +(L.opt('drifts') ?? 1) : 1 - L.soft * 0.55) },
    },
    vhead: VHEAD + 'attribute vec4 aD; varying vec3 vN; varying vec4 vD;',
    vert: 'vN = normalize(mat3(modelMatrix)*objectNormal); vD = aD;' + VERT,
    fhead: HEAD, frag: L.ice ? ICE : ROCK,
    fnorm: 'normal = normalize((viewMatrix*vec4(normalize(mix(vec3(0.,1.,0.), cN, smoothstep(.1,.6,vK))),0.)).xyz);',
    outc: L.ice ? ICE_OUT : ROCK_OUT,
  });
}

export function cavePropMat(U) {
  return patch(propMat(U), 'camp-low', (s) => {
    s.vertexShader = s.vertexShader.replace('attribute vec4 aS;', VHEAD + 'attribute vec4 aS;').replace('vS = aS; vT = uv;', 'vS = aS; vT = uv;' + VERT);
    s.fragmentShader = s.fragmentShader.replace('uniform highp sampler2DArray uSurf;', 'varying vec3 vO; varying float vK; uniform highp sampler2DArray uSurf;')
      .replace('cvBaked(vHdW, Nw)', 'cvBaked(vO, Nw)').replace('1.-smoothstep(.12,.4,vHdW.y)', '1.-smoothstep(.12,.4,vO.y-uCvFollow.y+3.5)');
  }, U);
}

export function caveGemMat(U) {
  const m = crystalMat(U);
  m.vertexShader = m.vertexShader.replace('attribute vec4 aD;', LOW_GLSL + 'attribute vec4 aD;')
    .replace('vW = (modelMatrix*vec4(p,1.)).xyz; vN = normal; vC = color; vD = aD; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);',
      'vW = (modelMatrix*vec4(p,1.)).xyz; vN = normal; vC = color; vD = aD; float lk; vec3 q = vW; q.y = lowY(vW, lk); vC *= mix(.45,1.,lk); gl_Position = projectionMatrix*viewMatrix*vec4(q,1.);');
  return m;
}

/** Lets Mt. Moon halos follow the pressed-down rock. */
export function lowerHalos(mesh) {
  const m = mesh.material;
  m.vertexShader = m.vertexShader.replace('attribute vec4 aD;', LOW_GLSL + 'attribute vec4 aD;')
    .replace('vec4 mv = viewMatrix*vec4(position,1.);', 'float lk; vec3 hp = position; hp.y = lowY(hp, lk); vec4 mv = viewMatrix*vec4(hp,1.);')
    .replace('*cvCut(position);', '*cvCut(position)*mix(.15,1.,lk);');
  return mesh;
}
