import * as THREE from 'three';
import { clamp, damp } from '../../../../core.js';
import { toon, U, POST, QUALITY } from '../../../shared.js';
import { surfaceArray } from '../../../town/tex.js';
import { CKit, Atlas, FONT, rgb, mix, mul, roundRect, archPts, curve, sag } from '../../../rooms/civic/kit.js';

// Shared building blocks for the Vermilion and Celadon gym arenas.
export { CKit as Kit, Atlas, FONT, rgb, mix, mul, roundRect, archPts, curve, sag };

export const PI = Math.PI, TAU = Math.PI * 2;
export const Q = QUALITY.k;
export const seg = (n, min = 6) => Math.max(min, Math.round(n * clamp(0.5 + 0.5 * Q, 0.65, 1.2)));
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const gl = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(4)},${(c.g * k).toFixed(4)},${(c.b * k).toFixed(4)})`; };

// ---------- layout ----------
// Bearings are measured from +X toward +Z. HERO sits behind the foe as the idle camera sees it.
export const HERO = Math.atan2(-0.95, -0.31);
export const P = (a, r, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
/** Yaw that turns local +Z toward the arena center. */
export const face = (a) => Math.atan2(-Math.cos(a), -Math.sin(a));
/** World point of local (x right, y up, z toward center) in the frame at bearing a, radius r. */
export const L = (a, r, x, y, z) => { const c = Math.cos(a), s = Math.sin(a); return [c * (r - z) - s * x, y, s * (r - z) + c * x]; };
export const mount = (K, a, r, y = 0) => K.push(...P(a, r, y), face(a));
export const W = (K, x, y, z) => K.world(x, y, z).toArray();
/** View frame: f runs toward the landmark, s to screen right. */
export const view = (f, y, s) => L(HERO, f, s, y, 0);

// ---------- surfaces ----------
// fx ids shared with the town kit (gloss, glow, cloth, leaf) so its props can be stamped in.
export const M = { matte: 0, gloss: 1, metal: 2, glow: 3, leaf: 5, hazard: 6, panel: 7, coil: 8, chase: 9, ribs: 10, blink: 11, hedge: 12, camo: 13, vent: 14, petal: 15 };
export const set = (K, c, fx = 0, layer = 0, ph = 0) => { K.mat(c, layer, fx); K.phase = ph; return K; };
export const metal = (K, c) => set(K, c, M.metal);
export const gloss = (K, c) => set(K, c, M.gloss);
export const glow = (K, c, k = 1) => set(K, mul(c, k), M.glow);
export const chase = (K, c, k = 1, ph = 0) => set(K, mul(c, k), M.chase, 0, ph);
export const blink = (K, c, ph = 0, k = 1) => set(K, mul(c, k), M.blink, 0, ph);
export const hazard = (K, c = 0xf2b81e, s = 1) => set(K, c, M.hazard, 0, s);

export const starPts = (r, inner = 0.55, n = 8, rot = PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i / (n * 2)) * TAU, q = i % 2 ? r * inner : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
export const ngon = (r, n, rot = 0) => Array.from({ length: n }, (_, i) => [Math.cos(rot + (i / n) * TAU) * r, Math.sin(rot + (i / n) * TAU) * r]);
export const BOLT = [[0.18, 1], [-0.5, -0.08], [-0.06, -0.08], [-0.24, -1], [0.5, 0.22], [0.06, 0.22], [0.42, 1]];
export const boltPts = (s, x = 0, y = 0) => BOLT.map(([a, b]) => [x + a * s, y + b * s]);

/** Ring wall around the origin. prof is listed from the inner foot upward and outward. */
export function ringWall(K, prof, a0, arc, n) { return K.lathe(0, 0, 0, prof.slice().reverse(), n, { a0, arc, crease: 0.7 }); }

export const SDF = /* glsl */`
float vAA(float e, float v, float w){ return smoothstep(e-w, e+w, v); }
float vBand(float r, float a, float b, float w){ return vAA(a,r,w)*(1.-vAA(b,r,w)); }
float vSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
float vBolt(vec2 p){
  vec2 v[7] = vec2[7](${BOLT.map(([a, b]) => `vec2(${a.toFixed(2)},${b.toFixed(2)})`).join(',')});
  float d = dot(p-v[0],p-v[0]), s = 1.;
  for (int i=0,j=6;i<7;j=i,i++){ vec2 e=v[j]-v[i], w=p-v[i]; vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d=min(d,dot(b,b));
    bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s*=-1.; }
  return s*sqrt(d);
}
// n-pointed star with outer radius r and inner radius ri
float vStar(vec2 p, float n, float r, float ri){
  float an = 3.14159/n, a = atan(p.x,p.y); a = abs(mod(a+an, 2.*an)-an);
  vec2 q = length(p)*vec2(sin(a),cos(a)); vec2 A=vec2(0.,r), B=vec2(sin(an),cos(an))*ri;
  vec2 e=B-A; float d=vSeg(q,A,B); return (e.x*(q.y-A.y)-e.y*(q.x-A.x))<0. ? -d : d;
}
`;

// ---------- baked light spill ----------
/** Top-down map of colored light. list: [[x,y,z,r,hex,k]]. Alpha stores the mean height. */
export function bakeSpill(list, half = 48, n = 96) {
  const acc = new Float32Array(n * n * 5), c = new THREE.Color();
  for (const [x, y, z, r, hex, k] of list) {
    c.set(hex);
    const i0 = Math.max(0, Math.floor(((x - r + half) / (2 * half)) * n)), i1 = Math.min(n - 1, Math.ceil(((x + r + half) / (2 * half)) * n));
    const j0 = Math.max(0, Math.floor(((z - r + half) / (2 * half)) * n)), j1 = Math.min(n - 1, Math.ceil(((z + r + half) / (2 * half)) * n));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = ((i + 0.5) / n) * 2 * half - half, pz = ((j + 0.5) / n) * 2 * half - half;
      let f = Math.max(0, 1 - Math.hypot(px - x, pz - z) / r); f = f * f * k;
      const o = (j * n + i) * 5; acc[o] += c.r * f; acc[o + 1] += c.g * f; acc[o + 2] += c.b * f; acc[o + 3] += y * f; acc[o + 4] += f;
    }
  }
  const d = new Uint16Array(n * n * 4), h = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < n * n; i++) { const o = i * 5; d[i * 4] = h(acc[o]); d[i * 4 + 1] = h(acc[o + 1]); d[i * 4 + 2] = h(acc[o + 2]); d[i * 4 + 3] = h(acc[o + 4] > 1e-4 ? acc[o + 3] / acc[o + 4] : 0); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { uSpill: { value: t }, uSpillK: { value: 1 / (2 * half) } };
}
export const SPILL = /* glsl */`
uniform sampler2D uSpill; uniform float uSpillK;
vec3 vSpill(vec3 w){ vec4 s = texture2D(uSpill, w.xz*uSpillK+.5); float dy = (w.y-s.a)/7.; return s.rgb*exp(-dy*dy); }
`;

const SPIN_V = /* glsl */`
attribute vec4 aSpin; attribute vec3 aAxis;
vec3 vRot(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c + cross(k,v)*s + k*dot(k,v)*(1.-c); }
`;

/**
 * One material for all static architecture.
 * o: { excite, spill, amb, rim, shade, env: [low, high] reflection colors for metal, spin, fall: [y0,y1,k] darkening with height }
 */
export function archMat(key, o = {}) {
  const [e0, e1] = o.env || [[0.12, 0.12, 0.16], [0.9, 0.95, 1.05]];
  const fall = o.fall || [100, 200, 1];
  const m = toon({
    vertexColors: true, key: 'volt-' + key + (o.spin ? '-spin' : ''), soft: o.soft ?? 0.16, ramp: 0.02, amb: o.amb ?? 1.1, rim: o.rim ?? 0.12, shade: o.shade ?? 0xe8ecff,
    uniforms: { uSurf: { value: surfaceArray() }, uExcite: o.excite || { value: 0 }, ...(o.spill || {}) },
    vhead: `attribute vec4 aS; varying vec4 vS; varying vec2 vT; varying vec3 vON; ${o.spin ? SPIN_V : ''}`,
    vnorm: o.spin ? 'objectNormal = vRot(objectNormal, aAxis, uTime*aSpin.w);' : '',
    vert: `vS = aS; vT = uv; vON = normal;
    ${o.spin ? 'transformed = aSpin.xyz + vRot(transformed-aSpin.xyz, aAxis, uTime*aSpin.w);' : ''}
    if (aS.y > 0.) {
      float ph = aS.w*6.283 + transformed.x*.5 + transformed.z*.4;
      float fl = sin(uTime*1.9 + ph - transformed.y*1.2)*.6 + sin(uTime*3.3 + ph*1.7 + transformed.y)*.3;
      transformed += vec3(fl, .2*fl, cos(uTime*1.6+ph-transformed.y)*.7)*aS.y;
    }`,
    fhead: `uniform highp sampler2DArray uSurf; uniform float uExcite; varying vec4 vS; varying vec2 vT; varying vec3 vON; ${SDF} ${o.spill ? SPILL : ''}`,
    frag: /* glsl */`
      float fx = floor(vS.z+.5);
      vec3 oN = normalize(vON), oA = abs(oN);
      vec2 sP = oA.y > .7 ? vHdW.xz : vec2(dot(vHdW.xz, normalize(vec2(-oN.z, oN.x)+1e-5)), vHdW.y);
      float sW = max(length(fwidth(sP)), 1e-4);
      float macro = texture2D(uNoise, sP*.05).r;
      vec3 alb = diffuseColor.rgb;
      float sheen = 0.;
      if (fx < 2.5 || fx == 4. || fx == 5.) {
        if (vS.x > .5) alb *= mix(texture(uSurf, vec3(vT, floor(vS.x+.5))).rgb*1.25, vec3(1.), .15);
        alb *= .94+macro*.12;
      } else if (fx == 6.) {
        // hazard stripes
        float sc = max(vS.w, .2)*1.1;
        float u = (sP.x+sP.y)/sc, w = sW/sc;
        float t = abs(fract(u)-.5);
        float s = mix(vAA(.25, t, w), .5, smoothstep(.2,.6,w));
        alb = mix(vec3(.025,.025,.035), alb, s)*(.9+macro*.18);
      } else if (fx == 7.) {
        // riveted plating
        vec2 sz = vec2(2.4,1.6)*max(vS.w, .3);
        vec2 g = sP/sz; g.x += mod(floor(g.y),2.)*.5;
        vec2 id = floor(g), f = fract(g), e = min(f,1.-f)*sz;
        float h = hdHash(mod(id,251.));
        float fade = 1.-smoothstep(.04,.2,sW);
        float seam = 1.-vAA(.018*sz.y, min(e.x,e.y), sW*.8);
        alb *= (1.+(h-.5)*.16*fade)*(.9+macro*.2);
        alb *= 1.-.45*seam*fade;
        alb += alb*.25*(1.-vAA(.03*sz.y, abs((1.-f.y)*sz.y-.05*sz.y), sW))*fade;
        vec2 rv = vec2(fract(sP.x/(sz.x/8.))-.5, 0.);
        float rd = length(vec2(rv.x*sz.x/8., e.y-.09*sz.y));
        alb *= 1.-.3*(1.-vAA(.018*sz.y, rd, sW))*fade*(1.-smoothstep(.02,.06,sW));
        float streak = texture2D(uNoise, vec2(sP.x*.35, sP.y*.04)).g;
        alb *= .9+.16*streak;
      } else if (fx == 8.) {
        // copper windings
        float u = vHdW.y*max(vS.w,.5)*7.;
        float w = fwidth(u);
        float t = abs(fract(u)-.5)*2.;
        float fade = 1.-smoothstep(.3,.9,w);
        alb *= mix(.85, mix(1.15,.45,smoothstep(.45,1.,t)), fade);
        sheen = (1.-smoothstep(.0,.5,t))*fade;
      } else if (fx == 10.) {
        // corrugated sheet
        float u = sP.x*2.2, w = sW*2.2, fade = 1.-smoothstep(.25,.7,w);
        float c = sin(u*6.2832);
        alb *= (1.+.16*c*fade)*(.9+macro*.2);
        alb *= .88+.2*texture2D(uNoise, vec2(sP.x*.3, sP.y*.03)).g;
      } else if (fx == 12.) {
        // clipped hedge core
        vec2 q = sP*1.3;
        float a = texture2D(uNoise, q*.9).b, b = texture2D(uNoise, q*2.1+.3).b, n2 = texture2D(uNoise, q*.23).r;
        float l = a*.55+b*.45;
        alb *= mix(.72,1.18,smoothstep(.25,.75,l))*(.9+.2*n2);
        alb = mix(alb*vec3(.85,.97,1.12), alb*vec3(1.1,1.06,.88), smoothstep(.3,.7,l+oN.y*.2));
      } else if (fx == 13.) {
        vec2 q = sP*.11;
        float a = texture2D(uNoise, q).r, b = texture2D(uNoise, q*1.3+.4).g;
        alb = mix(alb, alb*vec3(.62,.68,.6), vAA(.56,a,.015));
        alb = mix(alb, alb*vec3(1.35,1.22,.95), vAA(.62,b,.015));
      } else if (fx == 14.) {
        float u = sP.y*4., w = sW*4., fade = 1.-smoothstep(.25,.7,w);
        float f = fract(u);
        alb *= mix(.6, mix(.25,1.2,smoothstep(.3,.6,f)), fade);
      }
      diffuseColor.rgb = alb;
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float nv = max(dot(Nw,Vw),0.);
      vec3 base = diffuseColor.rgb;
      if (fx == 3.) {
        outgoingLight = base*(1.3+1.1*nv*nv)*(.95+.05*sin(uTime*3.+vHdW.x*.7+vHdW.z))*(1.+uExcite*.5);
      } else if (fx == 9.) {
        float run = fract(uTime*.8 - vS.w - (vHdW.y*.12 + atan(vHdW.z,vHdW.x)*1.9));
        float k = smoothstep(0.,.08,run)*(1.-smoothstep(.1,.6,run));
        outgoingLight = base*(.55+2.2*k+uExcite*1.6);
      } else if (fx == 11.) {
        float k = smoothstep(.35,.5,fract(uTime*.7+vS.w))*(1.-smoothstep(.8,.95,fract(uTime*.7+vS.w)));
        outgoingLight = base*(.25+2.6*max(k,uExcite*.8));
      } else {
        ${o.spill ? 'vec3 spl = base*vSpill(vHdW)*(1.+uExcite*.8); outgoingLight += spl;' : 'vec3 spl = vec3(0.);'}
        if (fx == 2. || fx == 8.) {
          vec3 R = reflect(-Vw, Nw);
          float env = smoothstep(-.35,.55,R.y)*.7 + .3*smoothstep(.1,.6,sin(R.x*5.+R.y*7.+R.z*3.)*.5+.5);
          vec3 E = mix(${`vec3(${e0.map((v) => v.toFixed(3)).join(',')})`}, ${`vec3(${e1.map((v) => v.toFixed(3)).join(',')})`}, env);
          vec3 mc = base*E*1.5 + E*.04;
          outgoingLight = mix(outgoingLight, mc*(.7+.4*hdLit) + outgoingLight*.3 + spl*.25, .6);
          vec3 H = normalize(Vw+uSunDir);
          outgoingLight += (base+.25)*uSunCol*smoothstep(.9,.95,dot(Nw,H))*.8*hdShadow;
          outgoingLight += base*(1.-nv)*(1.-nv)*.5 + base*sheen*.15;
        } else if (fx == 1.) {
          vec3 H = normalize(Vw+uSunDir);
          outgoingLight += (base*.6+.4)*uSunCol*smoothstep(.92,.96,dot(Nw,H))*.5*hdShadow;
          outgoingLight += (base*.5+.25)*(1.-nv)*(1.-nv)*.35;
        } else if (fx == 5. || fx == 12.) {
          outgoingLight += base*uSunCol*.14*hdShadow*(.5+.5*max(dot(Vw,-uSunDir),0.));
        } else if (fx == 15.) {
          // petals glow softly from within, veined along their length
          float vein = .5+.5*sin(vT.x*44.+sin(vT.y*5.)*.8);
          float edge = smoothstep(.3,.5,abs(vT.x-.5));
          vec3 pc = base*(.88+.12*vein);
          pc = mix(pc, pc*1.2+.04, edge*.5);
          pc *= mix(.7,1.05,smoothstep(0.,.6,vT.y));
          outgoingLight = pc*(uAmbSky*.6 + uSunCol*(.5+.35*hdLit)) + pc*uExcite*.3;
        }
        outgoingLight *= mix(1., ${fall[2].toFixed(3)}, smoothstep(${fall[0].toFixed(1)}, ${fall[1].toFixed(1)}, vHdW.y));
      }
    `,
  });
  return m;
}

export function kitMesh(K, mat, { cast = false, receive = true, name = '' } = {}) {
  const m = new THREE.Mesh(K.geometry(), mat);
  m.castShadow = cast; m.receiveShadow = receive; m.name = name; m.matrixAutoUpdate = false;
  K.release();
  return m;
}

/** Parts that turn forever about an axis, merged into one mesh. */
export class Spinners {
  constructor(seed = 3) { this.K = new CKit(seed); this.parts = []; }
  /** Build in local space with fn(K); the part spins about local +Z at `speed` rad/s. */
  add(pos, ry, rx, speed, fn) {
    const K = this.K, i0 = K.n;
    K.push(pos[0], pos[1], pos[2], ry, rx);
    const ax = new THREE.Vector3(0, 0, 1).transformDirection(K.M);
    fn(K); K.pop();
    this.parts.push([i0, K.n, pos, ax, speed]);
  }
  build(mat, name = 'spinners') {
    const g = this.K.geometry(), n = this.K.n, S = new Float32Array(n * 4), A = new Float32Array(n * 3);
    for (const [i0, i1, p, ax, sp] of this.parts) for (let i = i0; i < i1; i++) { S.set([p[0], p[1], p[2], sp], i * 4); A.set([ax.x, ax.y, ax.z], i * 3); }
    g.setAttribute('aSpin', new THREE.BufferAttribute(S, 4)); g.setAttribute('aAxis', new THREE.BufferAttribute(A, 3));
    const m = new THREE.Mesh(g, mat); m.name = name; m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
  }
}

/** Signage and decals on one canvas atlas. */
export class Decals {
  constructor(w = 2048, h = 1024) { this.A = new Atlas(w, h); this.K = new CKit(1); this.K.mat(0xffffff); }
  add(key, w, h, fn) { return this.A.add(w, h, fn, key); }
  /** Place a decal in the frame of kit K (or world). k scales brightness. */
  put(K, r, x, y, z, w, h, k = 1) { this.K.pushM(K.M); this.K.quadUV(r, x, y, z, w, h, k); this.K.pop(); }
  build(lift = 0.8, name = 'decals') {
    const mat = toon({ map: this.A.texture(), vertexColors: true, key: 'volt-decal', soft: 0.2, uniforms: { uLift: { value: lift } }, fhead: 'uniform float uLift;', outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb*uLift);', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    return kitMesh(this.K, mat, { name, receive: false });
  }
}
export function fitText(g, text, x, y, maxW, size, font = FONT.logo, weight = '') {
  g.font = `${weight} ${size}px ${font}`; const w = g.measureText(text).width;
  if (w > maxW) g.font = `${weight} ${(size * maxW) / w}px ${font}`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y);
}

/** Excitement that rises on A.cheer and big hits, then settles. */
export function excitement(A) {
  const u = { value: 0 }; let ex = 0;
  A.cheer = (v = 1) => { ex = Math.max(ex, Math.min(1.3, v)); };
  A.updaters.push((dt) => {
    dt = dt > 0 ? dt : 0;
    if (U.uWave.value.w > 0 || POST.impact > 0.2) ex = Math.max(ex, 0.7);
    ex = damp(ex, 0, 0.55, dt); u.value = damp(u.value, ex, 5, dt);
  });
  return u;
}
