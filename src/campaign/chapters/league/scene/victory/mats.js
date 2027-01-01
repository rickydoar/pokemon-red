import * as THREE from 'three';
import { smooth } from '../../../../../core.js';
import { toon } from '../../../../../hd/shared.js';
import { detailTextures } from '../../../../../hd/terrain/bake.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { LIGHT_GLSL } from '../../../../../hd/cave/light.js';
import { caveTextures } from '../../../../../hd/cave/tex.js';
import { glc } from '../../../../../hd/cave/mats.js';
import { KIND } from '../../../../../hd/arenas/rock/geo.js';

// Surfaces of Victory Road. Everything is lit by the baked light volume of the Mt. Moon caves,
// plus a few moving lights for switches, barriers and Moltres.

/** Extra surface kinds on top of the rock kit's. */
export const K2 = { ...KIND, chan: 8, glyph: 9, soft: 10, cloth: 11 };
export const CHANNELS = 8, DYN = 4;
export const COOLED = 7; // channel that rises to 1 once Moltres has left its roost

export function sharedUniforms() {
  return {
    uCvCut: { value: new THREE.Vector4(0, 0, 0, -1) }, uCvCutR: { value: 1 }, uCvFollow: { value: new THREE.Vector4(0, 3.5, 0, 11) },
    uCvFollowC: { value: new THREE.Color(0.16, 0.14, 0.14) }, uCvKey: { value: 0.62 }, uCvGem: { value: 1 },
    // camera-side lowering: target xz, unit direction toward the camera
    uVrCam: { value: new THREE.Vector4(0, 0, 0, 1) }, uVrCut: { value: 1 },
    uVrCh: { value: new Array(CHANNELS).fill(0) },
    uVrLP: { value: Array.from({ length: DYN }, () => new THREE.Vector4(0, -50, 0, 1)) },
    uVrLC: { value: Array.from({ length: DYN }, () => new THREE.Color(0, 0, 0)) },
    uVrHeat: { value: 0 }, uVrEmber: { value: new THREE.Vector3() },
  };
}

// Scenery between the camera and the player gets out of the way, whichever way the camera faces.
// a.xy anchors a whole piece. a.z: 0 walls sink to a curb, 1 overhead spans dissolve,
// 2 fixed, 3 tall props dissolve when they hide the player.
export const LOWER_GLSL = /* glsl */`
uniform vec4 uVrCam; uniform float uVrCut;
float vrNear(vec2 a){
  vec2 r = a - uVrCam.xy;
  float s = dot(r, uVrCam.zw), l = abs(r.x*uVrCam.w - r.y*uVrCam.z);
  float k = smoothstep(-3., 2.5, s - l*.1);
  return k*(1. - smoothstep(12., 20., l - max(s,0.)*.4))*uVrCut;
}
float vrLower(vec3 a){ return a.z > .5 ? 0. : vrNear(a.xy); }
// share of a piece that stays visible
float vrKeep(vec3 a){
  if (uVrCut <= 0. || a.z < .5 || (a.z > 1.5 && a.z < 2.5)) return 1.;
  vec2 r = a.xy - uVrCam.xy;
  float s = dot(r, uVrCam.zw), l = abs(r.x*uVrCam.w - r.y*uVrCam.z);
  if (a.z < 1.5) return 1. - (1.-smoothstep(3., 4.5, l))*(1.-smoothstep(-2., -.5, -s))*(1.-smoothstep(11.,12.5,s))*uVrCut;
  float hide = smoothstep(1., 2.2, s)*(1.-smoothstep(1.6+s*.1, 2.8+s*.1, l))*(1.-smoothstep(9.,10.5,s));
  return 1. - hide*.75*uVrCut;
}
vec3 vrSink(vec3 p, float k){
  const float base = .6;
  if (p.y > base) p.y = base + (p.y-base)*mix(1., .12, k);
  return p;
}
`;
/** The same lowering as vrNear, for objects the shaders do not move. */
export function lowerAt(W, x, z) {
  const c = W.U.uVrCam.value, rx = x - c.x, rz = z - c.y, s = rx * c.z + rz * c.w, l = Math.abs(rx * c.w - rz * c.z);
  return smooth(-3, 2.5, s - l * 0.1) * (1 - smooth(12, 20, l - Math.max(s, 0) * 0.4)) * W.U.uVrCut.value;
}
const FADE_GLSL = '#define VR_FADE if (vKeep < .99 && vKeep <= hdIGN(gl_FragCoord.xy)*.98+.01) discard;';

const LIT_GLSL = LIGHT_GLSL + /* glsl */`
uniform vec4 uVrLP[${DYN}]; uniform vec3 uVrLC[${DYN}]; uniform float uVrCh[${CHANNELS}]; uniform float uVrHeat; uniform vec3 uVrEmber;
vec3 vrLight(vec3 p, vec3 n){
  vec3 o = cvBaked(p, n);
  // firelight breathes
  float warm = clamp((o.r-o.b)*2., 0., 1.);
  o *= 1. + warm*.08*sin(uTime*8.3+p.x*.6)*sin(uTime*5.1+p.z*.7);
  float near = 1.-smoothstep(uVrEmber.z, uVrEmber.z+14., distance(p.xz, uVrEmber.xy));
  o += (o*.45 + vec3(.1,.025,.005))*uVrHeat*near;
  o *= 1. - uVrCh[7]*near*warm*.35;
  for (int i = 0; i < ${DYN}; i++) {
    vec3 v = uVrLP[i].xyz-p; float d = length(v);
    float f = clamp(1.-d/uVrLP[i].w, 0., 1.);
    o += uVrLC[i]*f*f*(.35+.65*smoothstep(-.3,.6,dot(n,v/max(d,1e-3))));
  }
  return o;
}
float vrCh(float c){ return uVrCh[int(clamp(floor(c+.5),0.,${(CHANNELS - 1).toFixed(1)}))]; }
// 1 while Moltres roosts, falling toward 0 near the roost once it has gone
float vrLit(vec3 p){ return 1. - uVrCh[7]*(1.-smoothstep(uVrEmber.z, uVrEmber.z+14., distance(p.xz, uVrEmber.xy))); }
vec3 vrHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
`;

const tex = () => { const T = detailTextures(), C = caveTextures(); return { uPaint: { value: T.paint }, uRock: { value: T.rock }, uFloor: { value: C.floor } }; };

/** Stone, rock and metal built with the rock kit. `moving` keeps the texture on the object and never lowers it. */
export function stoneMat(U, moving = false) {
  return toon({
    vertexColors: true, key: 'vr-stone' + (moving ? 'm' : ''), ramp: 0.04, soft: 0.18, rim: 0.1, shade: 0xdcdcf8, amb: 1.1,
    uniforms: { ...U, ...tex() },
    vhead: (moving ? '' : LOWER_GLSL + 'attribute vec3 aA; varying float vKeep;') + 'attribute vec4 aS; varying vec4 vS; varying vec3 vNw; varying vec3 vP; varying vec2 vT;',
    vert: `vS = aS; vT = uv; vNw = normalize(mat3(modelMatrix)*objectNormal); vP = transformed;
      ${moving ? '' : 'vKeep = max(vrKeep(aA), 1.-smoothstep(.3,.6,transformed.y)); transformed = vrSink(transformed, vrLower(aA));'}`,
    fhead: LIT_GLSL + (moving ? '#define VR_FADE\n' : 'varying float vKeep;\n' + FADE_GLSL + '\n') + 'uniform sampler2D uRock; uniform sampler2D uPaint; uniform sampler2D uFloor; varying vec4 vS; varying vec3 vNw; varying vec3 vP; varying vec2 vT;',
    frag: /* glsl */`
      VR_FADE
      float kind = floor(vS.x+.5);
      vec3 Nw = normalize(vNw+vec3(0.,1e-5,0.)), tN = Nw;
      vec3 q = vP;
      vec3 dPx = dFdx(q), dPy = dFdy(q);
      float px = max(length(dPx), length(dPy));
      vec2 uvw = abs(Nw.y) > .75 ? q.xz : abs(Nw.x) > abs(Nw.z) ? q.zy : q.xy;
      vec4 t1 = textureLod(uNoise, uvw*.08 + vS.w, 0.);
      vec4 pt = textureGrad(uPaint, uvw*.2 + vS.w, vec2(px,0.)*.2, vec2(0.,px)*.2);
      vec3 alb = diffuseColor.rgb;
      float crackG = 0.;
      if (kind < 2.5) {
        alb *= .9 + .2*t1.r;
        alb *= .92 + .16*pt.r;
        alb *= mix(vec3(.9,.91,1.06), vec3(1.06,1.02,.96), smoothstep(-.3,.8,Nw.y));
        alb *= 1. + vS.y*.22;
      }
      if (kind == 1.) {
        float top = smoothstep(.6,.8,abs(Nw.y));
        float head = atan(Nw.z, Nw.x+1e-6)/.7853982, k0 = floor(head), kf = head-k0;
        float kb = smoothstep(.4,.6,kf+(t1.g-.5)*.3);
        const float S = 1./11.;
        vec3 tilt = vec3(0.); vec2 t2 = vec2(0.); float val = 0., crack = 0.;
        for (int i = 0; i < 3; i++) {
          float wi = i == 0 ? (1.-kb)*(1.-top) : i == 1 ? kb*(1.-top) : top;
          if (wi < .01) continue;
          float kk = mod(k0+float(i), 4.), an = kk*.7853982; vec2 ax = vec2(-sin(an), cos(an));
          vec2 uv = i < 2 ? vec2(dot(q.xz,ax), q.y)+kk*7.3 : q.xz;
          vec4 r = textureGrad(uRock, uv*S, vec2(px,0.)*S, vec2(0.,px)*S);
          vec2 tl = r.rg*2.-1.;
          tilt += (i < 2 ? vec3(ax.x*tl.x, tl.y, ax.y*tl.x) : vec3(tl.x,0.,tl.y))*wi;
          t2 += tl*wi; val += r.b*wi; crack += r.a*wi;
        }
        float det = min(vS.z, 1.), hot = max(vS.z-1., 0.);
        float warp = textureLod(uNoise, q.xz/60., 0.).r;
        float sy = q.y*.55 + warp*1.2 + dot(q.xz, vec2(.03,.02)) + (val-.5)*.15;
        float layer = floor(sy), f = fract(sy), lh = hdHash(vec2(layer,3.7)), lh2 = hdHash(vec2(layer,9.1));
        float strat = (1.-top)*(.35+.65*lh)*(.4+.6*det);
        vec3 rc = alb*mix(vec3(.92,.95,1.07), vec3(1.09,1.,.9), smoothstep(.2,.8,lh2));
        rc *= mix(1., .86+.24*f, strat);
        tilt.y += (smoothstep(.86,.96,f)*.6 - (1.-smoothstep(0.,.12,f))*.5)*strat;
        rc *= mix(1., .8+.4*val, det);
        float seam = (1.-smoothstep(0., .03+px*.5, min(f,1.-f)))*strat;
        rc = mix(rc, rc*vec3(.6,.56,.68), clamp(crack*.7*det + seam*.45, 0., 1.));
        float fs = t2.x*.8 + t2.y*.9;
        float fstep = smoothstep(-.45,-.2,fs)*.5 + smoothstep(.1,.35,fs)*.5;
        rc *= mix(vec3(1.), mix(vec3(.74,.73,.86), vec3(1.12,1.08,1.02), mix(fstep, clamp(fs+.5,0.,1.), .35)), det);
        tN = normalize(Nw + tilt*.55*max(det,.3));
        if (hot > 0.) crackG = hot*clamp(smoothstep(.25,.7,crack)*smoothstep(.4,.65,t1.g) + (1.-smoothstep(-.6,.5,q.y+t1.r*.6))*.8*(1.-top*.8), 0., 1.5);
        alb = rc;
      } else if (kind == 2.) {
        vec2 B = vec2(1.3,.62);
        vec2 b = abs(Nw.y) > .7 ? q.xz : vec2(dot(q.xz, normalize(vec2(-Nw.z, Nw.x)+1e-5)), q.y);
        b /= B;
        float row = floor(b.y); b.x += mod(row,2.)*.5 + hdHash(vec2(row,3.))*.3;
        vec2 id = floor(b), fr = fract(b);
        vec2 e = min(fr, 1.-fr)*B; float ed = min(e.x,e.y);
        float aa = max(px, 1e-4), fade = 1.-smoothstep(.08,.3,aa);
        alb *= .86 + .26*hdHash(id+7.);
        alb *= 1. + (1.-smoothstep(.03,.12,ed))*.12*fade;
        alb *= 1.-.45*(1.-smoothstep(.025-aa*.5, .03+aa, ed))*fade;
      } else if (kind == 9.) {
        // rows of carved marks
        vec2 g = vT*vec2(5.,4.2);
        float row = floor(g.y); g.x += hdHash(vec2(row,1.))*3.;
        vec2 id = floor(g), f = fract(g)-.5;
        vec3 h = vrHash(id+vS.w*17.);
        float m = 0.;
        float st = abs(f.x+(h.x-.5)*.4);
        m = max(m, 1.-smoothstep(.05,.1,st));
        if (h.y > .4) m = max(m, 1.-smoothstep(.05,.1,abs(f.y-(h.z-.5)*.4)));
        if (h.z > .55) m = max(m, 1.-smoothstep(.05,.1,abs(f.x-f.y*(h.x > .5 ? 1. : -1.))));
        m *= step(abs(f.x),.32)*step(abs(f.y),.3)*step(.12,h.x);
        m *= 1.-smoothstep(.05,.15,px);
        alb *= 1.-.5*m;
        crackG = m*vS.z;
      } else if (kind == 11.) {
        alb *= .94+.08*sin(vT.x*40.)*sin(vT.y*40.);
      }
      diffuseColor.rgb = alb;
    `,
    fnorm: 'normal = normalize((viewMatrix*vec4(tN,0.)).xyz);',
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 B = vrLight(vHdW, tN);
      vec3 A = diffuseColor.rgb;
      float ndv = max(dot(Nw,Vw),0.), fr = 1.-ndv;
      vec3 o = outgoingLight*uCvKey + mix(A, vec3(dot(A,vec3(.333))), .25)*B;
      o += (B*.7+uAmbSky*.2)*smoothstep(.6,.95,fr)*.18;
      if (kind == 1.) o += mix(vec3(1.4,.25,.03), vec3(2.6,1.,.15), clamp(crackG-.5,0.,1.))*crackG*(.85+.15*sin(uTime*2.+t1.r*9.))*(1.+uVrHeat*.5);
      else if (kind == 3.) {
        vec3 H = normalize(Vw + uSunDir);
        float s = pow(max(dot(Nw,H),0.), 28.);
        float sheen = smoothstep(-.3,.9,Nw.y + .3*sin(vP.y*1.7+vP.x));
        o = o*.8 + A*(.16 + .3*sheen) + (A*.6+.4)*smoothstep(.3,.6,s)*.5 + A*fr*fr*.4;
      } else if (kind == 4.) o = A*(1.6+1.2*ndv*ndv)*(.92+.08*sin(uTime*5.+vHdW.x*2.+vHdW.z));
      else if (kind == 5.) {
        vec2 lp = (vP.xz + vP.y*.8)*.35;
        float a = texture2D(uNoise, lp + vec2(0., uTime*.05)).b, b = texture2D(uNoise, lp*1.7 - uTime*.04).r;
        o = mix(vec3(.9,.12,.02), vec3(3.2,1.3,.25), smoothstep(.3,.8,a*.6+b*.6))*(.85+.15*sin(uTime*2.+b*6.))*(1.+uVrHeat*.6);
      } else if (kind == 7.) o = o*.4 + A*(.45+1.*ndv*ndv + vS.y*.8)*(.85+.15*sin(uTime*1.3+vHdW.x*.3+vHdW.z*.2));
      else if (kind == 8.) {
        float c = vrCh(vS.z), on = smoothstep(vS.w, vS.w+.08, c*1.1);
        float flow = .8+.2*sin(vS.w*18.-uTime*5.);
        o = mix(o*.55 + A*.05, A*2.3*flow, on);
      } else if (kind == 9.) o += vec3(1.6,1.05,.4)*crackG*(.7+.3*sin(uTime*1.4+vT.y*2.+vS.w*6.));
      else if (kind == 10.) o = A*(.75+.8*ndv)*(.85+.15*sin(uTime*1.6+vS.w*6.283));
      if (kind == 4. || kind == 5. || kind == 10.) o *= mix(.12, 1., vrLit(vHdW));
      outgoingLight = o;
    `,
  });
}

/** Props built with the town kit. */
export function propMat(U) {
  return toon({
    vertexColors: true, key: 'vr-prop', soft: 0.18, ramp: 0.02, amb: 1.15, rim: 0.12,
    uniforms: { ...U, uSurf: { value: surfaceArray() } },
    vhead: LOWER_GLSL + 'attribute vec4 aS; attribute vec3 aA; varying vec4 vS; varying vec2 vT; varying float vKeep;',
    vert: /* glsl */`vS = aS; vT = uv;
      if (aS.y > 0.) { float ph = aS.w*6.283 + transformed.y*2.2; transformed.x += sin(uTime*1.7+ph)*aS.y; transformed.z += cos(uTime*1.3+ph*1.3)*aS.y*.8; }
      vKeep = max(vrKeep(aA), 1.-smoothstep(.3,.6,transformed.y));
      transformed = vrSink(transformed, vrLower(aA));`,
    fhead: LIT_GLSL + 'uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT; varying float vKeep;\n' + FADE_GLSL + '\n',
    frag: 'VR_FADE\n diffuseColor.rgb *= texture(uSurf, vec3(vT, floor(vS.x+.5))).rgb*1.25;',
    outc: /* glsl */`
      float fx = floor(vS.z+.5);
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 A = diffuseColor.rgb; float ndv = max(dot(Nw,Vw),0.);
      if (fx == 3.) outgoingLight = A*(1.8+2.*ndv*ndv)*(.93+.07*sin(uTime*9.+vHdW.x*3.)*sin(uTime*5.3+vHdW.z));
      else if (fx == 7.) outgoingLight = A*(.35+3.4*smoothstep(.35,.6,.5+.5*sin(uTime*3.2+vS.w*6.283)));
      else if (fx == 9.) outgoingLight = A*(.7+.9*ndv)*(.85+.15*sin(uTime*1.6+vS.w*6.283));
      else {
        vec3 B = vrLight(vHdW, Nw);
        outgoingLight = outgoingLight*uCvKey*1.1 + A*B;
        if (fx == 1.) {
          vec3 H = normalize(Vw+uSunDir); float s = pow(max(dot(Nw,H),0.), 30.); float fr = 1.-ndv;
          outgoingLight += (A*.6+.25)*smoothstep(.3,.6,s)*.35*hdShadow + (B*.5+.08)*(A+.2)*fr*fr*.6;
        }
      }`,
  });
}

const v4s = (list, n) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(list[i] || [0, 0, 0, 0])));

/**
 * The cave floor. aD: x distance to the edge of the floor, y distance to the edge of the paved road,
 * z heat, w distance to the middle of a side trail.
 * plazas: [{x,z,rx,rz,style,ch}]  style 0 radial slabs, 1 slabs with an emblem, 2 echo rings, 3 scorched roost,
 * 4 square slabs, 5 an emblem without a border.
 * grooves: [{a,c,kind,ch,r,hint}]  kind 0 true, 1 decoy, 2 plain.  lines: [{a,c,ch,t0,t1}] conduits that fill with light.
 */
export function floorMat(U, { plazas, grooves, lines }) {
  const NP = Math.max(1, plazas.length), NG = Math.max(1, grooves.length), NL = Math.max(1, lines.length);
  return toon({
    vertexColors: true, key: `vr-floor${NP}-${NG}-${NL}`, ramp: 0, soft: 0.3, shade: 0xe4e0ff,
    uniforms: {
      ...U, ...tex(),
      uPz: { value: v4s(plazas.map((p) => [p.x, p.z, p.rx, p.rz ?? p.rx]), NP) },
      uPzS: { value: v4s(plazas.map((p) => [p.style, p.ch ?? -1, p.wear ?? 0.3, p.glow ?? 0]), NP) },
      uGr: { value: v4s(grooves.map((g) => [...g.a, ...g.c]), NG) },
      uGrS: { value: v4s(grooves.map((g) => [g.kind, g.ch ?? -1, g.r ?? 1.45, g.hint ?? 0]), NG) },
      uLn: { value: v4s(lines.map((l) => [...l.a, ...l.c]), NL) },
      uLnS: { value: v4s(lines.map((l) => [l.ch, l.t0, l.t1, 1]), NL) },
    },
    vhead: 'attribute vec4 aD; varying vec4 vD;',
    vert: 'vD = aD;',
    fhead: LIT_GLSL + /* glsl */`
      uniform sampler2D uPaint; uniform sampler2D uFloor; varying vec4 vD;
      uniform vec4 uPz[${NP}]; uniform vec4 uPzS[${NP}]; uniform vec4 uGr[${NG}]; uniform vec4 uGrS[${NG}]; uniform vec4 uLn[${NL}]; uniform vec4 uLnS[${NL}];
      vec3 cE; vec2 cT;
      float segT(vec2 p, vec2 a, vec2 b){ vec2 d = b-a; return clamp(dot(p-a,d)/max(dot(d,d),1e-4),0.,1.); }
      float octD(vec2 p){ p = abs(p); return max(max(p.x,p.y),(p.x+p.y)*.7071); }
      // x: distance to the joint, yz: per-slab random
      vec3 slabs(vec2 p, vec2 B){
        vec2 b = p/B; float row = floor(b.y); b.x += mod(row,2.)*.5 + hdHash(vec2(row,5.))*.25;
        vec2 f = fract(b), e = min(f,1.-f)*B; return vec3(min(e.x,e.y), hdHash(floor(b)+3.1), hdHash(floor(b)+8.7));
      }
      vec3 rings(vec2 o, float w){
        float rr = length(o), ang = atan(o.y,o.x+1e-5)/6.2832+.5;
        float band = floor(rr/w), bf = fract(rr/w), n = 6.+band*6., sa = ang*n+band*.37, sf = fract(sa);
        float e = min(min(bf,1.-bf)*w, min(sf,1.-sf)*6.2832*max(rr,.3)/n);
        return vec3(e, hdHash(vec2(floor(sa),band)), hdHash(vec2(floor(sa)+4.,band)));
      }
      float grooveD(vec2 p, vec4 g, vec4 s){
        float t = segT(p,g.xy,g.zw);
        float d = length(p-mix(g.xy,g.zw,t)) - .78;
        d = min(d, length(p-g.xy)-1.2);
        if (s.x < 1.5) d = min(d, octD(p-g.zw)-s.z);
        else d = min(d, length(p-g.zw)-1.5);
        return d;
      }
    `,
    frag: /* glsl */`{
      vec2 xz = vHdW.xz;
      vec2 dPx = dFdx(xz), dPy = dFdy(xz);
      float px = max(length(dPx), length(dPy)), aa = clamp(px, .008, .2);
      vec4 p1 = textureGrad(uPaint, xz/5., dPx/5., dPy/5.);
      vec4 p2 = textureGrad(uPaint, xz/17.+.3, dPx/17., dPy/17.);
      float big = textureLod(uNoise, xz/40., 0.).r;
      float edge = vD.x, road = vD.y, heat = vD.z, lane = vD.w;
      vec3 base = diffuseColor.rgb;
      cE = vec3(0.); cT = vec2(0.);
      const float FS = 1./11.;
      vec4 F = textureGrad(uFloor, xz*FS, dPx*FS, dPy*FS);
      // bare cave floor with patches of old flagstone
      vec3 soil = base*vec3(.9,.88,.92)*(.88+.24*p2.g)*(1.+(p1.a-.5)*.18);
      float cover = smoothstep(.45,.6, big*.6+p2.g*.4+(F.b-.5)*.2);
      float joint = 1.-smoothstep(.03, .1+aa, F.a);
      vec3 flag = base*(.95+.2*F.b)*(1.+(p1.r-.5)*.12)*mix(.9,1.04,smoothstep(.05,.5,F.a));
      flag = mix(flag, soil*.62, joint*.75);
      vec3 c = mix(soil, flag, cover*(1.-heat));
      cT = (F.rg*2.-1.)*cover*.5;
      // trodden side trails
      float tr = 1.-smoothstep(.2, 1.3, lane+(p1.g-.5)*.8+(p2.g-.5)*.8);
      c = mix(c, base*vec3(1.12,1.08,1.02)*(.95+.1*p2.g)*(1.+(p1.a-.5)*.1), tr*.7);
      // grit
      vec2 gq = xz*2.3; vec3 gh = vrHash(floor(gq));
      vec2 go = fract(gq)-.5-(gh.xy-.5)*.5; float gr = .07+.1*fract(gh.z*7.);
      float gd = length(go*vec2(1.,1.3))/gr, grit = step(gh.z, .16+.25*smoothstep(-2.5,0.,edge));
      c *= 1.-grit*(1.-smoothstep(.8,1.5,length((go+vec2(.05,-.06))/gr)))*.25;
      c = mix(c, c*(.85+.5*fract(gh.x*9.))*(1.+go.y*4.), grit*(1.-smoothstep(.85,1.1,gd)));

      vec3 pave = ${glc(0xa89c90)};
      vec3 deepPave = ${glc(0x9c9aac)};
      pave = mix(pave, deepPave, smoothstep(10., -50., xz.y));
      vec3 gold = ${glc(0xc89a50)};
      vec3 indigo = ${glc(0x5c5a78)};
      // the old League road
      float rd = road + (p2.g-.5)*.5;
      vec3 S = slabs(xz, vec2(1.15,.8));
      float wear = smoothstep(.55,.75, p2.g*.6+big*.5+(S.z-.5)*.35 - smoothstep(-.2,-1.2,rd)*.25);
      float onRoad = (1.-smoothstep(-.05,.05,rd))*(1.-wear*.85);
      vec3 rc = pave*(.86+.22*S.y)*(1.+(p1.r-.5)*.12)*mix(.9,1.03,smoothstep(0.,.2,S.x));
      rc = mix(rc*.55, rc, smoothstep(.015,.045+aa,S.x));
      float curb = smoothstep(-.36,-.32,rd);
      rc = mix(rc, mix(indigo, pave*.55, .55)*(1.+S.y*.2), curb*.85);
      rc = mix(rc, gold*.9, (1.-smoothstep(.025,.045+aa,abs(rd+.42)))*.6);
      c = mix(c, rc, onRoad*(1.-heat));
      cT *= 1.-onRoad;

      // volcanic ground
      if (heat > .01) {
        vec4 G = textureGrad(uFloor, xz/13.+.5, dPx/13., dPy/13.);
        float cr = 1.-smoothstep(.0, .06+aa*.4+uVrHeat*.03, G.a);
        float open = smoothstep(.62,.8, p2.g*.55+big*.45+smoothstep(-4.5,-.5,edge)*.35-.12+uVrHeat*.15);
        vec3 bas = base*(.8+.4*G.b)*(1.+(p1.r-.5)*.15)*mix(.7,1.08,smoothstep(0.,.4,G.a));
        c = mix(c, bas, heat);
        float glow = cr*open*heat;
        float halo = (1.-smoothstep(0.,.5,G.a))*open*heat;
        cE += (mix(vec3(1.5,.28,.03), vec3(2.6,1.,.18), cr*cr)*glow + vec3(.35,.06,.01)*halo)*(.8+.2*sin(uTime*1.7+G.b*12.))*(1.+uVrHeat*.5)*mix(.4, 1., vrLit(vec3(xz.x, 0., xz.y)));
        cT = mix(cT, (G.rg*2.-1.)*.7, heat);
      }

      // halls and plazas
      for (int i = 0; i < ${NP}; i++) {
        vec4 Z = uPz[i], Q = uPzS[i];
        if (Z.z <= 0.) continue;
        vec2 o = xz-Z.xy; vec2 e2 = o/Z.zw; float k = length(e2);
        if (k > 1.15) continue;
        float ed = (k-1.)*min(Z.z,Z.w); // metres outside the rim
        float rr = length(o), ang = atan(o.y,o.x+1e-5);
        float inside = 1.-smoothstep(-.04,.04+aa, ed);
        if (Q.x < 1.5 || Q.x > 3.5) {
          float solo = step(4.5, Q.x);
          vec3 R = Q.x > 3.5 && solo < .5 ? slabs(o+vec2(.6,.4), vec2(1.6,1.1)) : rings(o, 1.3);
          float lost = smoothstep(.62,.8, p2.g*.7+big*.4+(R.z-.5)*.4+Q.z*.5-.25);
          vec3 pc = pave*(.84+.24*R.y)*(1.+(p1.r-.5)*.12)*mix(.9,1.03,smoothstep(0.,.25,R.x));
          pc = mix(pc*.55, pc, smoothstep(.015,.05+aa,R.x));
          // inlaid border
          float band = smoothstep(-.95,-.9,ed)*(1.-smoothstep(-.4,-.35,ed))*(1.-solo);
          vec2 tq = vec2((fract(ang/6.2832*floor(Z.z*6.))-.5), (ed+.65)/.55);
          float dia = 1.-smoothstep(.26,.32,abs(tq.x)+abs(tq.y));
          vec3 bc = mix(mix(indigo,pave*.6,.35)*(.85+.25*p1.r), gold*.8, dia*.6);
          pc = mix(pc, bc, band);
          float gl = max(1.-smoothstep(.03,.05+aa,abs(ed+1.0)), 1.-smoothstep(.03,.05+aa,abs(ed+.3)))*(1.-solo);
          pc = mix(pc, gold*.85, gl*.8);
          float lit = Q.y >= 0. ? vrCh(Q.y) : 0.;
          cE += vec3(1.1,.7,.25)*max(gl, dia*band*.5)*lit*inside*(.7+.3*sin(ang*6.-uTime*3.));
          if ((Q.x > .5 && Q.x < 1.5) || solo > .5) {
            // winged sun of the League
            float R0 = min(Z.z,Z.w)*.5;
            float disc = 1.-smoothstep(R0-.03,R0+.03,rr);
            float r1 = 1.-smoothstep(.06,.09+aa,abs(rr-R0));
            float r2 = 1.-smoothstep(.04,.07+aa,abs(rr-R0*.78));
            float sa = fract(ang/6.2832*16.)-.5;
            float ray = (1.-smoothstep(.0,.04, abs(sa)*6.2832*rr/16. - (R0*1.35-rr)*.12))*step(R0*1.1,rr);
            vec2 sp = abs(o)/(R0*.62);
            float star = 1.-smoothstep(.95,1.,sqrt(sp.x)+sqrt(sp.y));
            float core = 1.-smoothstep(.02,.05,abs(rr-R0*.3));
            pc = mix(pc, mix(indigo, pc*.7, .3)*.95, disc*.8);
            float m = max(max(r1,r2), max(ray*.7, max(star,core)));
            pc = mix(pc, gold, m*.85);
            cE += vec3(1.2,.8,.3)*m*(Q.w+lit*.6)*(.75+.25*sin(uTime*1.5-rr*2.));
          }
          float keep = inside*(1.-lost*(1.-band*.3))*mix(1., 1.-smoothstep(.7,.78,k), solo);
          c = mix(c, pc, keep); cT *= 1.-keep;
        } else if (Q.x < 2.5) {
          // rings worn by echoes
          float w = fract(rr/1.1 - .0);
          float ring = 1.-smoothstep(.04,.1+aa,abs(w-.5)*1.1);
          float fade = (1.-smoothstep(.3,1.,k))*smoothstep(.25,.6,p2.g+.2);
          c = mix(c, c*.7, ring*fade*.8);
          float pulse = fract(uTime*.22+Z.x*.1)*Z.z*1.2;
          float pw = (1.-smoothstep(0.,.5,abs(rr-pulse))) + (1.-smoothstep(0.,.4,abs(rr-pulse+1.3)))*.6;
          cE += vec3(.12,.6,.7)*(pw*.25 + ring*pw*1.3)*fade*(1.-pulse/(Z.z*1.2));
        } else {
          // scorched ground under Moltres
          float w = rr + (p1.g-.5)*.4;
          float burn = 1.-smoothstep(Z.z*.3, Z.z, w);
          c = mix(c, c*.6, burn*.7);
          float sa = ang/6.2832*12.;
          float spoke = (1.-smoothstep(.03,.12,abs(fract(sa+(p1.r-.5)*.3)-.5)*6.2832*rr/12.))*smoothstep(.8,1.6,rr)*(1.-smoothstep(Z.z*.5,Z.z,rr));
          float ring = 1.-smoothstep(.05,.12,abs(w-Z.z*.55));
          float m = max(spoke, ring);
          cE += mix(vec3(1.6,.35,.04), vec3(2.6,1.1,.2), .5+.5*sin(uTime*2.-rr*2.))*m*(.6+.4*sin(uTime*1.3))*(1.+uVrHeat*.6)*(1.-uVrCh[7]);
        }
      }

      // conduits from the switches to the barriers
      for (int i = 0; i < ${NL}; i++) {
        vec4 L = uLn[i], Q = uLnS[i];
        if (Q.w <= 0.) continue;
        float t = segT(xz, L.xy, L.zw); float d = length(xz-mix(L.xy,L.zw,t));
        if (d > .6) continue;
        float along = mix(Q.y,Q.z,t), ch = vrCh(Q.x);
        float on = smoothstep(along, along+.05, ch*1.06);
        float core = 1.-smoothstep(.05,.07+aa,d), bed = 1.-smoothstep(.12,.15+aa,d);
        c = mix(c, c*.7, bed);
        c = mix(c, mix(mix(c, gold*.6, .45), gold, on), core);
        float flow = .75+.25*sin(along*40.-uTime*6.);
        cE += vec3(2.2,1.35,.4)*on*flow*(core + (1.-smoothstep(.05,.6,d))*.18);
      }

      // boulder grooves
      float gd2 = 1e3;
      for (int i = 0; i < ${NG}; i++) {
        vec4 G = uGr[i];
        if (abs(xz.x-G.x) > 9. || abs(xz.y-G.y) > 9.) continue;
        if (G.x == G.z && G.y == G.w) continue;
        gd2 = min(gd2, grooveD(xz, G, uGrS[i]));
      }
      if (gd2 < 1.6) {
        vec3 V = normalize(cameraPosition-vHdW);
        vec2 par = -V.xz/max(V.y,.35)*.3;
        float back = 1e3; vec3 glow = vec3(0.), haloG = vec3(0.); float mark = 0., worn = 0., hint = 0.;
        for (int i = 0; i < ${NG}; i++) {
          vec4 G = uGr[i], Q = uGrS[i];
          if (abs(xz.x-G.x) > 9. || abs(xz.y-G.y) > 9.) continue;
          if (G.x == G.z && G.y == G.w) continue;
          back = min(back, grooveD(xz+par, G, Q));
          vec2 ax = normalize(G.zw-G.xy); vec2 r = xz-G.xy; float L = length(G.zw-G.xy);
          float u = dot(r,ax), v = dot(r, vec2(-ax.y,ax.x));
          float de = octD(xz-G.zw);
          float on = Q.y >= 0. ? vrCh(Q.y) : 0.;
          if (Q.x < 1.5) {
            // chevrons cut into the bed
            float cu = fract((u - abs(v)*.8)/.9);
            float chev = (1.-smoothstep(.14,.2,cu))*step(abs(v),.45)*step(1.2,u)*step(u, L-Q.z-.1);
            float ring = 1.-smoothstep(.05,.08+aa,abs(de-(Q.z-.22)));
            float ring2 = 1.-smoothstep(.03,.06+aa,abs(de-(Q.z-.45)));
            mark = max(mark, max(chev*.8, max(ring, ring2*.7)));
            if (Q.x > .5) worn = max(worn, smoothstep(L-2.2, L, u));
            float run = smoothstep(u/L-.1, u/L, on*1.3);
            float rails = (1.-smoothstep(.03,.06+aa,abs(abs(v)-.6)))*step(0.,u)*step(u,L-Q.z);
            glow += vec3(2.6,1.6,.5)*max(max(chev, rails*.7), max(ring*1.3,ring2))*run*(.8+.2*sin(u*3.-uTime*5.));
            float aura = smoothstep(.6,1.,on);
            float od = de-Q.z;
            float outer = 1.-smoothstep(.05,.09+aa,abs(od-.62));
            float ang2 = atan(xz.y-G.w, xz.x-G.z+1e-5);
            float ticks = step(.5,fract(ang2/6.2832*16.+uTime*.1))*(1.-smoothstep(.08,.12,abs(od-.9)));
            haloG += vec3(2.,1.2,.35)*aura*(max(outer,ticks*.7) + (1.-smoothstep(0.,1.4,od))*step(0.,od)*.25);
            hint = max(hint, Q.w*max(ring, chev*.5)*(1.-on));
          }
        }
        float brk = worn*smoothstep(.35,.6,p1.g+.15*p1.r);
        mark *= 1.-brk*.6;
        float inG = 1.-smoothstep(-aa,aa,gd2);
        float wall = smoothstep(-aa,aa,back);
        float lip = (1.-smoothstep(.3,.34+aa,gd2))*(1.-inG);
        vec3 lipC = pave*1.2*(.92+.16*p1.r)*mix(1.2,.92,smoothstep(0.,.32,gd2));
        lipC *= 1.-.4*(1.-smoothstep(.0,.04+aa,abs(gd2-.34)));
        vec3 bed = ${glc(0x6a5e66)}*(.85+.3*p1.a)*mix(.65,1.,smoothstep(0.,-.45,gd2));
        bed = mix(bed, mix(gold, pave, .35)*.85, mark*.8);
        bed = mix(bed, soil*.75, worn*.5);
        vec3 wallC = pave*.8*mix(.7,1.,smoothstep(-.3,0.,gd2));
        c = mix(c, lipC, lip*(1.-brk*.4));
        c *= 1.-.25*(1.-smoothstep(.3,.7,gd2))*(1.-lip)*(1.-inG);
        c = mix(c, mix(bed, wallC, wall), inG);
        cT *= 1.-max(inG,lip);
        cE = cE*(1.-inG) + (glow + vec3(1.2,.75,.3)*hint*(.3+.2*sin(uTime*2.2)))*inG*(1.-wall) + haloG*(1.-inG);
      }
      diffuseColor.rgb = c;
    }`,
    fnorm: 'normal = normalize((viewMatrix*vec4(normalize(vec3(cT.x*.5,1.,cT.y*.5)),0.)).xyz);',
    outc: /* glsl */`{
      vec3 A = diffuseColor.rgb;
      vec3 B = vrLight(vHdW, vec3(0.,1.,0.));
      outgoingLight = outgoingLight*uCvKey + mix(A, vec3(dot(A,vec3(.333))), .3)*B*(.55+.45*hdShadow) + cE;
    }`,
  });
}

export function bannerMat(U) {
  const wave = 'float wv = uv.y*uv.y*.8+uv.y*.2; float ph = uTime*2. + aB.x - uv.y*4.5 + uv.x*1.3; float gust = .6+.4*sin(uTime*.7+aB.x*2.);';
  return toon({
    vertexColors: true, key: 'vr-cloth', side: THREE.DoubleSide, soft: 0.3, trans: 0.4, amb: 1.15, uniforms: { ...U },
    vhead: LOWER_GLSL + 'attribute vec4 aB; attribute vec3 aA; varying vec4 vB; varying vec2 vUv; varying vec3 vNw; varying float vKeep;',
    vert: `vB = aB; vUv = uv; vNw = normal; { ${wave}
      float amp = aB.w*wv*gust;
      transformed += normal*amp*(sin(ph)*.8 + .5 + sin(ph*2.3+uv.x*3.)*.25);
      transformed += vec3(normal.z,0.,-normal.x)*amp*.35*sin(ph*.6); }
      vKeep = min(vrKeep(aA), 1.-smoothstep(.1,.5,vrLower(aA)));
      transformed = vrSink(transformed, vrLower(aA));`,
    fhead: LIT_GLSL + 'varying vec4 vB; varying vec2 vUv; varying vec3 vNw; varying float vKeep;\n' + FADE_GLSL + '\n',
    frag: /* glsl */`
      VR_FADE
      vec2 u = vUv; float asp = vB.z, x = abs(u.x-.5)*2., st = vB.y;
      float cut = st > .5 && st < 1.5 ? .86+.14*x : 1.-.13*x;
      if (st > 1.5) cut = .8 + .2*hdHash(vec2(floor(u.x*7.), floor(vB.x*10.))) - .1*x;
      float edge = (cut-u.y)*asp*2.;
      if (edge < 0.) discard;
      vec3 gold = vec3(.85,.52,.14), cream = vec3(.92,.82,.62);
      vec3 c = diffuseColor.rgb*(.9+.14*sin(u.x*16.+vB.x+u.y*2.))*(1.08-u.y*.3);
      float aa = max(fwidth(u.x)*2., .004);
      float d = min(1.-x, edge);
      float trim = smoothstep(.1-aa,.1+aa,d)*(1.-smoothstep(.19-aa,.19+aa,d));
      trim = max(trim, 1.-smoothstep(.12-aa,.12+aa,u.y*asp*2.));
      vec2 p = vec2((u.x-.5)*2., (u.y-.38)*asp*2.);
      if (st > .5 && st < 1.5) {
        float ch = fract((u.y*asp - x*.35)*1.6);
        c = mix(c, cream*.9, smoothstep(0.,.03,ch)*(1.-smoothstep(.3,.33,ch))*step(x,.62)*step(.15,u.y)*step(.3,edge));
      } else {
        float r = length(p), an = atan(p.y,p.x+1e-5);
        float ring = smoothstep(.46+aa,.46-aa,r)*smoothstep(.36-aa,.36+aa,r);
        float ray = step(abs(fract(an/6.2832*12.)-.5)*2., (0.72-r)/.22)*step(.5,r);
        vec2 q = abs(p)/.3; float star = step(sqrt(q.x)+sqrt(q.y), 1.);
        c = mix(c, gold, max(ring,ray)); c = mix(c, cream, star);
        float bar = (1.-smoothstep(.05-aa,.05+aa,abs(p.y-1.05)))*step(x,.45) + (1.-smoothstep(.05-aa,.05+aa,abs(p.y-1.3)))*step(x,.28);
        c = mix(c, gold, clamp(bar,0.,1.));
      }
      c = mix(c, gold, trim*(st > 1.5 ? .6 : 1.));
      if (st > 1.5) c *= .75+.3*texture2D(uNoise, u*vec2(.6,1.2)+vB.x).r;
      diffuseColor.rgb = c;`,
    outc: 'outgoingLight = outgoingLight*uCvKey*1.2 + diffuseColor.rgb*(vrLight(vHdW, normalize(vNw))*.9 + .06);',
  });
}
