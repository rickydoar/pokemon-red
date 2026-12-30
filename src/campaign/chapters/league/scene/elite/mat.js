import * as THREE from 'three';
import { clamp } from '../../../../../core.js';
import { toon } from '../../../../../hd/shared.js';
import { detailTextures } from '../../../../../hd/terrain/bake.js';
import { makeField } from '../../../../../hd/arenas/rock/stone.js';

// Shared surfaces of the League halls. Kinds 0-7 match the rock kit, so its boulders and crags work here.

export const M = { cut: 0, rock: 1, brick: 2, metal: 3, glow: 4, flow: 5, plain: 6, crystal: 7, ice: 8, wood: 9, cloth: 10, gloss: 11, marble: 12, chase: 13, scale: 14, snow: 15, rope: 16, lamp: 17, glass: 18 };

export const col3 = (c, k = 1) => (Array.isArray(c) ? new THREE.Color().setRGB(c[0] * k, c[1] * k, c[2] * k) : new THREE.Color(c).multiplyScalar(k));
export const gl = (c, k = 1) => { const v = col3(c, k); return `vec3(${v.r.toFixed(4)},${v.g.toFixed(4)},${v.b.toFixed(4)})`; };
export const f = (v) => (Number.isInteger(v) ? v.toFixed(1) : (+v).toFixed(4));

const MAXL = 4;

/** Per-hall uniforms shared by every surface and effect. */
export function hallUniforms(o = {}) {
  const u = (v) => ({ value: v });
  return {
    ...makeField({ haze: [0, 0, 0, 0] }),
    uGlow: u(1), uOpen: u(0), uChase: u(0),
    uRipple: u(new THREE.Vector4(0, 0, 0, 0)), uRippleC: u(col3(o.wave ?? 0xffffff, 1.6)),
    uBake: u(null), uBakeH: u(null), uBakeK: u(new THREE.Vector4(1 / 64, o.lightH ?? 4, 1, o.flicker ?? 0.1)),
    uLP: u(Array.from({ length: MAXL }, () => new THREE.Vector4(0, -100, 0, 1))),
    uLC: u(Array.from({ length: MAXL }, () => new THREE.Color(0, 0, 0))),
    // depth haze: y where it starts, y where it is full, strength
    uDeep: u(new THREE.Vector4(...(o.deep || [-50, -60, 0]), 0)), uDeepC: u(col3(o.deepC ?? 0x000000)),
    // height darkening: y0, y1, k0, k1
    uLift: u(new THREE.Vector4(...(o.lift || [0, 20, 1, 1]))),
    uHazeK: u(new THREE.Vector4(...(o.haze || [30, 0.01, 0]))), uHazeCol: u(col3(o.hazeC ?? 0x808090)),
    uRimC: u(col3(o.rim ?? 0x000000, o.rimK ?? 1)),
    uFlowA: u(col3(o.flow?.[0] ?? [0.9, 0.12, 0.02])), uFlowB: u(col3(o.flow?.[1] ?? [3.0, 1.2, 0.25])),
    uGlassA: u(col3(o.glass?.[0] ?? 0x6a4ad0)), uGlassB: u(col3(o.glass?.[1] ?? 0xc070e0)),
  };
}

/** Bake colored light pools [{x,y,z,r,c,i}] into a top-down field. */
export function bakeLights(U, lights, half = 32) {
  const N = 128, acc = new Float32Array(N * N * 5), data = new Uint8Array(N * N * 4), hd = new Uint8Array(N * N * 4);
  const cell = (half * 2) / N;
  for (const L of lights) {
    const c = col3(L.c ?? 0xffa050, L.i ?? 1), r = L.r;
    const i0 = Math.max(0, Math.floor((L.x - r + half) / cell)), i1 = Math.min(N - 1, Math.ceil((L.x + r + half) / cell));
    const j0 = Math.max(0, Math.floor((L.z - r + half) / cell)), j1 = Math.min(N - 1, Math.ceil((L.z + r + half) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * cell - half - L.x, dz = (j + 0.5) * cell - half - L.z, d2 = (dx * dx + dz * dz) / (r * r);
      if (d2 >= 1) continue;
      const v = (1 - d2) ** 2, o = (j * N + i) * 5, w = v * (c.r + c.g + c.b + 1e-3);
      acc[o] += c.r * v; acc[o + 1] += c.g * v; acc[o + 2] += c.b * v; acc[o + 3] += (L.y ?? 1.5) * w; acc[o + 4] += w;
    }
  }
  for (let i = 0; i < N * N; i++) {
    for (let k = 0; k < 3; k++) data[i * 4 + k] = clamp(acc[i * 5 + k] / 2, 0, 1) * 255;
    data[i * 4 + 3] = 255;
    hd[i * 4] = clamp(((acc[i * 5 + 4] ? acc[i * 5 + 3] / acc[i * 5 + 4] : 0) + 16) / 48, 0, 1) * 255; hd[i * 4 + 3] = 255;
  }
  const tex = (d) => { const t = new THREE.DataTexture(d, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  U.uBake.value = tex(data); U.uBakeH.value = tex(hd); U.uBakeK.value.x = 0.5 / half;
}

export function setLight(U, i, x, y, z, r, c, k = 1) {
  U.uLP.value[i].set(x, y, z, r);
  if (c !== undefined) U.uLC.value[i].copy(col3(c, k));
}

export const LIGHT_GLSL = /* glsl */`
uniform float uGlow, uOpen, uChase, uExcite;
uniform vec4 uRipple; uniform vec3 uRippleC;
uniform sampler2D uBake, uBakeH; uniform vec4 uBakeK;
uniform vec4 uLP[${MAXL}]; uniform vec3 uLC[${MAXL}];
uniform vec4 uDeep; uniform vec3 uDeepC; uniform vec4 uLift;
uniform vec4 uHazeK; uniform vec3 uHazeCol; uniform vec3 uRimC;
vec3 hlLight(vec3 w, vec3 n){
  vec2 uv = w.xz*uBakeK.x + .5;
  vec3 b = textureLod(uBake, uv, 0.).rgb*2.;
  float dy = (w.y - (textureLod(uBakeH, uv, 0.).r*48.-16.))/uBakeK.y;
  float fl = 1. + uBakeK.w*sin(uTime*8. + w.x*.6 + w.z*.4)*sin(uTime*5.1 + w.z*.8);
  vec3 acc = b*exp(-dy*dy)*fl*uBakeK.z*(.8+.2*n.y);
  for (int i = 0; i < ${MAXL}; i++) {
    vec3 d = uLP[i].xyz - w; float l = length(d) + 1e-3;
    float a = clamp(1. - l/uLP[i].w, 0., 1.);
    acc += uLC[i]*(a*a*clamp(dot(n, d/l)*.6+.4, 0., 1.));
  }
  if (uRipple.w > 0.) { float r = length(w.xz-uRipple.xy)-uRipple.z; acc += uRippleC*exp(-r*r*.5)*uRipple.w*(1.-smoothstep(6.,16.,w.y)); }
  return acc;
}
vec3 hlAir(vec3 c, vec3 w){
  c *= mix(uLift.z, uLift.w, smoothstep(uLift.x, uLift.y, w.y));
  float d = length(w-cameraPosition);
  c = mix(c, uHazeCol, min((1.-exp(-max(d-uHazeK.x,0.)*uHazeK.y)), uHazeK.z));
  return mix(c, uDeepC, smoothstep(0., 1., (w.y-uDeep.x)/(uDeep.y-uDeep.x))*uDeep.z);
}
`;

export const SDF_GLSL = /* glsl */`
float band(float d, float w, float aa){ return 1.-smoothstep(w-aa, w+aa, abs(d)); }
float fill(float d, float aa){ return 1.-smoothstep(-aa, aa, d); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c,s,-s,c); }
float segd(vec2 p, vec2 a, vec2 b){ vec2 pa = p-a, ba = b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
float boxd(vec2 p, vec2 b){ vec2 d = abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float polyd(vec2 p, float n, float r0){ float a = atan(p.y,p.x)+r0, s = 6.2832/n; return cos(floor(.5+a/s)*s-a)*length(p); }
vec2 fold(vec2 p, float n){ float s = 6.2832/n, a = mod(atan(p.y,p.x)+s*.5, s)-s*.5; return vec2(cos(a), abs(sin(a)))*length(p); }
vec2 slabs(vec2 p, vec2 sz){
  p /= sz; float r = floor(p.y); p.x += hdHash(vec2(r,1.7))*3.;
  vec2 id = floor(p), fr = fract(p); vec2 e = min(fr,1.-fr)*sz; return vec2(min(e.x,e.y), hdHash(id+3.1));
}
vec2 rings(vec2 q, float w, float len){
  float r = length(q), ri = floor(r/w), cnt = max(6., floor(6.2832*(ri+.5)*w/len));
  float u = (atan(q.y,q.x)/6.2832+.5)*cnt + ri*.37, cu = fract(u), cr = fract(r/w);
  return vec2(min(min(cu,1.-cu)*6.2832*r/cnt, min(cr,1.-cr)*w), hdHash(vec2(mod(floor(u),cnt), ri)));
}
vec3 slabbed(vec3 c, float ed, float aa, float w){
  float fade = 1.-smoothstep(w*1.5, w*6., aa);
  c *= 1.+.12*(1.-smoothstep(w, w*4., ed))*fade;
  return c*(1.-.5*(1.-smoothstep(w-aa*.5, w+aa, ed))*fade);
}
// voronoi: x = distance to edge, y = cell hash
vec2 voro(vec2 p){
  vec2 i = floor(p), fr = fract(p); float d1 = 8., d2 = 8.; vec2 best = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)); vec2 o = vec2(hdHash(i+g), hdHash(i+g+17.3));
    float d = length(g+o*.8+.1-fr);
    if (d < d1) { d2 = d1; d1 = d; best = i+g; } else if (d < d2) d2 = d;
  }
  return vec2(d2-d1, hdHash(best+5.1));
}
`;

/** The one material every solid in a hall shares. */
export function hallMat(U, { brick = [1.4, 0.7], strata = 0.6, rockScale = 14, cap = null, capK = 0.5, shade = 0xd8dcf6, amb = 1.1, rim = 0.12, soft = 0.16, iceGlow = 0.5 } = {}) {
  const T = detailTextures();
  return toon({
    vertexColors: true, key: 'lg-hall1', ramp: 0.04, soft, rim, shade, amb,
    uniforms: { ...U, uBrick: { value: new THREE.Vector4(brick[0], brick[1], strata, 1 / rockScale) }, uCap: { value: new THREE.Vector4(...(cap ? col3(cap).toArray() : [0, 0, 0]), cap ? capK : -9) }, uIce: { value: iceGlow }, uRock: { value: T.rock }, uPaint: { value: T.paint } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec3 vNw; varying vec2 vT;',
    vert: 'vS = aS; vT = uv; vNw = normalize(mat3(modelMatrix)*objectNormal);',
    fhead: LIGHT_GLSL + SDF_GLSL + `uniform vec4 uBrick; uniform vec4 uCap; uniform float uIce; uniform sampler2D uRock, uPaint; uniform vec3 uFlowA, uFlowB, uGlassA, uGlassB;
      varying vec4 vS; varying vec3 vNw; varying vec2 vT;`,
    frag: /* glsl */`
      float kind = floor(vS.x+.5);
      vec3 Nw = normalize(vNw), tN = Nw;
      float px = max(length(dFdx(vHdW)), length(dFdy(vHdW)));
      vec3 an = abs(Nw);
      vec2 uvw = an.y > .75 ? vHdW.xz : an.x > an.z ? vHdW.zy : vHdW.xy;
      vec4 t1 = texture2D(uNoise, uvw*.08 + vS.w);
      vec4 pt = textureGrad(uPaint, uvw*.18 + vS.w, vec2(px,0.)*.18, vec2(0.,px)*.18);
      vec3 alb = diffuseColor.rgb;
      float det = vS.z;
      if (kind < 2.5 || kind == 12.) {
        alb *= (.92 + .16*t1.r)*(.93 + .14*pt.r);
        alb *= mix(vec3(.9,.91,1.06), vec3(1.06,1.02,.96), smoothstep(-.3,.8,Nw.y));
        alb *= 1. + vS.y*.2;
      }
      if (kind == 1.) {
        float top = smoothstep(.6,.8,an.y);
        float head = atan(Nw.z, Nw.x+1e-6)/.7853982, k0 = floor(head), kb = smoothstep(.4,.6,head-k0+(t1.g-.5)*.3);
        vec3 tilt = vec3(0.); vec2 t2 = vec2(0.); float val = 0., crack = 0., ws = 0.;
        for (int i = 0; i < 3; i++) {
          float wi = i == 0 ? (1.-kb)*(1.-top) : i == 1 ? kb*(1.-top) : top;
          if (wi < .01) continue;
          float kk = mod(k0+float(i), 4.), a = kk*.7853982; vec2 ax = vec2(-sin(a), cos(a));
          vec2 uv = i < 2 ? vec2(dot(vHdW.xz,ax), vHdW.y)+kk*7.3 : vHdW.xz;
          vec4 r = textureGrad(uRock, uv*uBrick.w, vec2(px,0.)*uBrick.w, vec2(0.,px)*uBrick.w);
          vec2 tl = r.rg*2.-1.;
          tilt += (i < 2 ? vec3(ax.x*tl.x, tl.y, ax.y*tl.x) : vec3(tl.x,0.,tl.y))*wi;
          t2 += tl*wi; val += r.b*wi; crack += r.a*wi; ws += wi;
        }
        ws = 1./max(ws,1e-3); tilt *= ws; t2 *= ws; val *= ws; crack *= ws;
        float sy = vHdW.y*.45 + textureLod(uNoise, vHdW.xz/70., 0.).r*.9 + (val-.5)*.12;
        float layer = floor(sy), fr = fract(sy), lh = hdHash(vec2(layer,3.7)), lh2 = hdHash(vec2(layer,9.1));
        float strat = uBrick.z*(1.-top)*(.35+.65*lh)*(.4+.6*det);
        vec3 rc = alb*mix(vec3(.93,.95,1.06), vec3(1.08,1.,.9), smoothstep(.2,.8,lh2)*uBrick.z);
        rc *= mix(1., .86+.24*fr, strat);
        rc *= mix(1., .78+.44*val, det);
        rc = mix(rc, rc*vec3(.6,.56,.68), clamp(crack*.7*det + (1.-smoothstep(0., .03+px*.45, min(fr,1.-fr)))*strat*.5, 0., 1.));
        float fs = t2.x*.8 + t2.y*.9, fstep = smoothstep(-.45,-.2,fs)*.5 + smoothstep(.1,.35,fs)*.5;
        rc *= mix(vec3(1.), mix(vec3(.74,.73,.86), vec3(1.12,1.08,1.02), mix(fstep, clamp(fs+.5,0.,1.), .35)), det);
        tN = normalize(Nw + tilt*.6*max(det,.3));
        alb = rc;
      } else if (kind == 2.) {
        vec2 b = (an.y > .7 ? vHdW.xz : vec2(an.x > an.z ? vHdW.z : vHdW.x, vHdW.y))/uBrick.xy;
        float row = floor(b.y); b.x += mod(row,2.)*.5 + hdHash(vec2(row,3.))*.3;
        vec2 id = floor(b), fr = fract(b), e = min(fr, 1.-fr)*uBrick.xy; float ed = min(e.x,e.y);
        float aa = max(px, 1e-4), fade = 1.-smoothstep(.08,.3,aa);
        alb *= .88 + .24*hdHash(id+7.);
        alb *= 1. + (1.-smoothstep(.03,.14,ed))*.1*fade;
        alb *= 1.-.42*(1.-smoothstep(.03-aa*.5, .03+aa, ed))*fade;
      } else if (kind == 9.) {
        // grain runs along u
        vec2 g = vT*vec2(.12, 2.2) + vS.w*3.;
        float n = texture2D(uNoise, g).r, n2 = texture2D(uNoise, g*vec2(2.,3.)).a;
        alb *= .82 + .3*smoothstep(.3,.7,n) + .1*(n2-.5);
      } else if (kind == 10.) {
        alb *= .9 + .12*sin(vT.x*14. + vS.w*6.) + .06*pt.a;
      } else if (kind == 12.) {
        float v = texture2D(uNoise, uvw*.11 + t1.g*.3).r;
        alb = mix(alb, alb*vec3(.78,.8,.9), (1.-smoothstep(0.,.03,abs(v-.5)))*.7);
      } else if (kind == 14.) {
        vec2 s = vT*vec2(2.,2.4); float row = floor(s.y); s.x += mod(row,2.)*.5;
        vec2 fr = fract(s)-vec2(.5,0.);
        float d = length(fr*vec2(1.,.9));
        float fade = 1.-smoothstep(.04,.12,px);
        alb *= mix(1., .8+.35*smoothstep(.1,.7,d) - .2*smoothstep(.62,.7,d), fade*.7);
      } else if (kind == 15.) {
        alb *= .96 + .08*t1.r;
        alb = mix(alb, alb*vec3(.8,.88,1.08), (1.-smoothstep(-.2,.5,Nw.y)));
      } else if (kind == 16.) {
        float s = fract((vT.x + vT.y)*7.);
        alb *= .7 + .45*sin(s*3.1416);
      }
      if (uCap.w > -5. && (kind < 2.5 || kind == 8.)) {
        float mv = (Nw.y-.8)*5. + (t1.g-.5)*1.6 + (uCap.w-.5)*3.;
        alb = mix(alb, uCap.rgb*(.9+.2*pt.r), smoothstep(0.,.15,mv));
      }
      diffuseColor.rgb = alb;
    `,
    fnorm: 'normal = normalize((viewMatrix*vec4(tN,0.)).xyz);',
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 extra = hlLight(vHdW, tN);
      vec3 A = diffuseColor.rgb;
      outgoingLight = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse + A*extra;
      float ndv = max(dot(Nw,Vw),0.), fres = 1.-ndv;
      vec3 H = normalize(Vw + uSunDir);
      float nh = max(dot(Nw,H),0.);
      outgoingLight += uRimC*smoothstep(.55,.9,fres)*(.4+.6*smoothstep(-.5,.5,Nw.y));
      if (kind == 3.) {
        vec3 R = reflect(-Vw, Nw);
        float env = smoothstep(-.4,.7,R.y + .18*sin(vHdW.y*2.1+vHdW.x*1.3+R.x*3.));
        float bandm = smoothstep(.0,.08,R.y-.05)*(1.-smoothstep(.2,.35,R.y));
        vec3 m = A*mix(vec3(.42,.3,.3), vec3(1.25,1.15,1.), env)*(uAmbSky*1.1+.35) + A*bandm*.35;
        outgoingLight = mix(outgoingLight, m + A*extra*.8, .55) + (A*.6+.4)*smoothstep(.3,.6,pow(nh,28.))*.7*hdShadow + A*fres*fres*.4;
      } else if (kind == 4.) {
        outgoingLight = A*(1.5+1.1*ndv*ndv)*(.93+.07*sin(uTime*4.+vHdW.x*2.+vHdW.z))*(1.+uExcite*.6);
      } else if (kind == 5.) {
        vec2 lp = (vHdW.xz + vHdW.y*.8)*.3;
        float a = texture2D(uNoise, lp + vec2(0., uTime*.06)).b, b = texture2D(uNoise, lp*1.7 - uTime*.05).r;
        outgoingLight = mix(uFlowA, uFlowB, smoothstep(.3,.8,a*.6+b*.6))*(.85+.15*sin(uTime*2.+b*6.))*(1.+uExcite*.5);
      } else if (kind == 7.) {
        float pulse = .85+.15*sin(uTime*1.3+vHdW.x*.3+vHdW.z*.2);
        outgoingLight = outgoingLight*.4 + A*(.5+1.1*ndv*ndv + vS.y*.9)*pulse*uGlow*(1.+uExcite*.8);
      } else if (kind == 8.) {
        // glacial ice: deep core, bright rims, streaks and inner cracks
        vec2 ip = vec2(uvw.x*.35 + uvw.y*.12, uvw.y*.07) + vS.w;
        float st = texture2D(uNoise, ip).r, st2 = texture2D(uNoise, ip*vec2(2.3,1.5)+Vw.xz*.15).g;
        float streak = smoothstep(.62,.66,st)*.5 + smoothstep(.7,.72,st2)*.4;
        vec3 core = A*A*vec3(.5,.85,1.3)*(uIce + .6*smoothstep(.4,.8,st2))*uGlow*(1.+uExcite*.7);
        vec3 R = reflect(-Vw, Nw);
        vec3 sky = mix(uAmbGround*.5, uAmbSky*1.5, smoothstep(-.2,.8,R.y));
        float facet = .75+.5*fract(sin(dot(floor(Nw*6.),vec3(12.9,78.2,37.7)))*437.5);
        outgoingLight = outgoingLight*.7*facet + core + sky*pow(fres,3.)*.8 + mix(A,vec3(1.),.5)*streak*.22 + vec3(.7,.9,1.)*(vS.y*.3 + smoothstep(.4,.6,pow(nh,40.))*.6);
      } else if (kind == 10.) {
        outgoingLight += A*uAmbSky*fres*.35;
      } else if (kind == 11. || kind == 12.) {
        float g = kind == 11. ? 1. : .4;
        outgoingLight += (A*.5+.5)*smoothstep(.35,.6,pow(nh,50.))*.5*g*hdShadow + uAmbSky*fres*fres*.5*g;
      } else if (kind == 13.) {
        // running lights: det is the phase along the run
        float w = fract(uTime*.35 - det);
        float run = smoothstep(0.,.1,w)*(1.-smoothstep(.1,.6,w));
        float lit = mix(.55, 1.6, max(run*.8, uChase));
        outgoingLight = A*lit*uGlow*(1.+uExcite*.8);
      } else if (kind == 15.) {
        float sp = step(.985, hdHash(floor(vHdW.xz*40.)+floor(Vw.xz*6.)));
        outgoingLight += A*uAmbSky*.12 + sp*.8*hdLit;
      } else if (kind == 17.) {
        outgoingLight = A*(1.2+.6*ndv)*(1.+uExcite*.4);
      } else if (kind == 18.) {
        // stained glass in the pane's uv
        vec2 g = rot(.7854)*vT*2.2; vec2 id = floor(g), fr = fract(g);
        float h = hdHash(id+vS.w*10.);
        vec3 c = mix(uGlassA, uGlassB, step(.55,h))*A;
        c *= .7+.6*h + .25*sin(uTime*.8+h*20.);
        float e = min(min(fr.x,1.-fr.x), min(fr.y,1.-fr.y));
        outgoingLight = mix(c*(1.+uExcite*.6)*uGlow, vec3(.02,.02,.04), (1.-smoothstep(.04,.09,e))*.85);
      }
      outgoingLight = hlAir(outgoingLight, vHdW);
    `,
  });
}

/**
 * Procedural floor. `body` sets `c` (albedo), `glow` (emissive) and `sheen`.
 * In scope: p (xz), aa, d (distance inside the deck edge), n1, p1, p2.
 */
export function floorMat(U, key, body, { head = '', uniforms = {}, amb = 1.1, shade = 0xd8dcf6, out = '' } = {}) {
  const T = detailTextures();
  return toon({
    key: 'lg-floor-' + key, soft: 0.3, amb, shade,
    uniforms: { ...U, uPaint: { value: T.paint }, uRock: { value: T.rock }, ...uniforms },
    fhead: LIGHT_GLSL + SDF_GLSL + `uniform sampler2D uPaint, uRock, uDeck; uniform vec4 uDeckK;
      float deckD(vec2 p){ return texture2D(uDeck, (p-uDeckK.xy)*uDeckK.zw).r; }\n` + head,
    frag: /* glsl */`
      vec2 p = vHdW.xz; float aa = max(length(fwidth(p))*.7, .003);
      float d = deckD(p);
      vec4 n1 = texture2D(uNoise, p*.06), p1 = texture2D(uPaint, p*.13), p2 = texture2D(uPaint, p*.37+.3);
      vec3 c = vec3(.5), glow = vec3(0.); float sheen = .5;
      ${body}
      diffuseColor.rgb = c;`,
    outc: /* glsl */`
      vec3 extra = hlLight(vHdW, vec3(0.,1.,0.));
      outgoingLight = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse + diffuseColor.rgb*extra;
      vec3 Vw = normalize(cameraPosition-vHdW);
      float fr = pow(1.-max(Vw.y,0.), 4.);
      outgoingLight += sheen*fr*(uAmbSky*.3 + extra*.5);
      ${out}
      outgoingLight = hlAir(outgoingLight + glow, vHdW);`,
  });
}

/** Painted decals and signs. */
export function artMat(U, map, { lift = 0.8, cut = 0 } = {}) {
  return toon({
    map, key: 'lg-art', vertexColors: true, soft: 0.3, amb: 1.2, alphaTest: cut, side: THREE.DoubleSide,
    uniforms: { ...U, uArt: { value: lift } },
    fhead: LIGHT_GLSL + 'uniform float uArt;',
    outc: 'outgoingLight = hlAir(max(outgoingLight + diffuseColor.rgb*hlLight(vHdW, vec3(0.,0.,1.)), diffuseColor.rgb*uArt*(1.+uExcite*.3)), vHdW);',
  });
}
