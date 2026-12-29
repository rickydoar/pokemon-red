import * as THREE from 'three';
import { shader, QUALITY } from '../../../shared.js';
import { rng } from '../../../../core.js';
import { waterMaterial, col } from '../../../water/material.js';
import { waveTex, strokeTex, foamTex } from '../../../water/textures.js';

// Cerulean's own water: canal and basin surfaces, falling sheets, fountain jets and spray.
// Everything of one kind is merged into a single draw call.

const QK = Math.max(0.5, Math.min(1.3, QUALITY.k));
let mats;

const SURF_HEAD = /* glsl */`
uniform sampler2D uCWave; uniform sampler2D uStroke; uniform sampler2D uFoam;
uniform vec3 uShallow; uniform vec3 uMid; uniform vec3 uDeep;
varying vec4 vF; varying vec4 vD; varying vec4 vE;
float cAA(float e, float w, float v){ return smoothstep(e-w, e+w, v); }
`;

const SURF = /* glsl */`
vec3 P = vHdW; vec2 p = P.xz;
vec3 toC = cameraPosition - P; float dist = length(toC); vec3 V = toC/max(dist, 1e-4);
float px = max(length(fwidth(p)), 1e-4);
float nearK = 1. - smoothstep(.03, .25, px);
float edge = vF.z, depth = clamp(vF.w, 0., 1.);
vec2 fd = vD.xy; float sp = vD.z;
vec2 fc = vec2(-fd.y, fd.x);
vec2 q = vF.xy; // across, along
float t = uTime;

vec4 mac = texture2D(uNoise, p/23.);
vec4 A = texture2D(uCWave, vec2(q.x/4.2, (q.y - t*sp)/5.5) + vec2(t*.01, 0.));
vec4 B = texture2D(uCWave, vec2((q.x + 3.1)/2.6 - t*.015, (q.y - t*sp*1.4)/3.1));
vec2 s = (A.rg*2.-1.)*.8 + (B.rg*2.-1.)*.55;
float amp = (.07 + .05*min(sp, 1.5)) * mix(.5, 1., nearK);
vec2 slope = (fc*s.x + fd*s.y)*amp;

// rings spreading from falling water
float ringD = vE.y, ringK = vE.z;
float ph = ringD*7. - t*4.2 + mac.r*3.;
float ring = sin(ph);
slope += normalize(vE.w > 0. ? (p - vec2(292., -207.)) + 1e-3 : fd + 1e-3) * cos(ph) * .16 * ringK;
vec3 N = normalize(vec3(-slope.x, 1., -slope.y));

float sh = hdShadow;
vec3 lit = uAmbSky*.95 + uSunCol*(.62*mix(.35, 1., sh));
vec3 foamL = uAmbSky + uSunCol*(.8*mix(.35, 1., sh));

// body colour with a suggestion of the tiled bed
float dd = clamp(depth + (mac.g-.5)*.25, 0., 1.);
vec3 c = mix(uShallow, uMid, smoothstep(0., .5, dd));
c = mix(c, uDeep, smoothstep(.4, 1., dd));
vec2 bed = p - V.xz/max(V.y, .35)*(.25 + dd*.5) + slope*.8;
vec2 tile = abs(fract(bed*1.6)-.5);
float grout = smoothstep(.44, .49, max(tile.x, tile.y))*nearK*(1.-dd*.7);
c *= 1. - grout*.1;
float c1 = texture2D(uFoam, bed/3.2 + vec2(t*.02, t*.012)).a;
float c2 = texture2D(uFoam, bed/4.1 - vec2(t*.015, -t*.02)).a;
float caus = smoothstep(.25, .8, min(c1, c2)*1.6 + c1*.25);
c = c*lit + uShallow*uSunCol*caus*.32*sh*(1.-dd*.6)*nearK;

// sky reflection
vec3 R = reflect(-V, N); R.y = abs(R.y);
float fr = .04 + .96*pow(1. - max(dot(N, V), 0.), 5.);
vec3 sky = hdSky(normalize(R));
sky = mix(sky, vec3(.95, .62, .78)*(uAmbSky + uSunCol*.6), smoothstep(.35, .05, R.y)*.35*vD.w); // blossoms on the bank
c = mix(c, sky, clamp(fr*.7, 0., .55));

// painted glints
float glint = cAA(.8, .025 + px*.5, A.a*.55 + B.b*.55 + (1.-fr)*.05);
c = mix(c, foamL*vec3(.85, .97, 1.), glint*.4*nearK);
c *= .94 + .12*smoothstep(.3, .7, A.b);
float spc = pow(max(dot(R, uSunDir), 0.), 220.);
c += uSunCol*smoothstep(.3, .6, spc)*1.6*sh;

// current streaks
float flowK = smoothstep(.3, 1.2, sp);
vec4 st = texture2D(uStroke, vec2(q.x/3.5 + (mac.r-.5)*.05, (q.y - t*sp*1.15)/7.));
vec4 st2 = texture2D(uStroke, vec2(q.x/5. + .4, (q.y - t*sp)/12.));
c = mix(c, uShallow*lit*1.15, st2.r*.3*flowK);
c = mix(c, foamL, smoothstep(.45, .75, st.b)*smoothstep(.35, .65, st2.a)*.55*flowK*nearK);

// foam along walls and under falls
vec4 fz = texture2D(uFoam, vec2(q.x/2.6, (q.y - t*sp*.9)/3.4) + t*.01);
float lace = fz.r*.65 + fz.g*.35;
float cov = (1. - smoothstep(0., .22 + .08*sin(t*1.3 + q.y), edge))*.55 + vE.x;
float foam = cAA(1. - cov, .04 + px*.6, lace)*smoothstep(.02, .12, cov);
c = mix(c, uShallow*lit*1.25, clamp(vE.x, 0., 1.)*.45);
float rl = cAA(.9, .06, ring)*ringK*smoothstep(.35, .6, fz.b + .15);
c = mix(c, foamL, clamp(max(foam*.9, rl*.45), 0., 1.));

// drifting cherry petals
if (vD.w > .01 && nearK > 0.) {
  vec2 pq = vec2(q.x, q.y - t*max(sp, .15)*.8)*2.2;
  vec2 id = floor(pq); float h = hdHash(id + 17.);
  vec2 o = fract(pq) - .5 - (vec2(hdHash(id+3.), hdHash(id+9.))-.5)*.5;
  float an = h*40. + t*.3; o = mat2(cos(an), sin(an), -sin(an), cos(an))*o;
  float drift = smoothstep(.45, .7, texture2D(uNoise, vec2(q.x/9., (q.y - t*sp)/14.)).g) + (1.-smoothstep(.1, .7, edge))*.6;
  float on = step(h, vD.w*drift*.4);
  float pet = (1. - smoothstep(.07, .1, length(o*vec2(1., 1.6))))*on;
  c = mix(c, mix(vec3(1., .55, .7), vec3(1., .8, .86), fract(h*13.))*(uAmbSky*.8 + uSunCol*(.7*mix(.3, 1., sh))), pet*nearK);
}
outgoingLight = max(c, vec3(0.));
`;

const FALL_HEAD = /* glsl */`
uniform sampler2D uStroke; uniform sampler2D uFoam;
uniform vec3 uMid; uniform vec3 uLight; uniform vec3 uDeep;
varying vec4 vF; varying vec4 vD;
`;
// vF: across (m), travel, -1..1 across, 0..1 along
// vD: kind (0 sheet, 1 jet, 2 curtain), seed, pulse phase, pulse amount
const FALL_VERT = /* glsl */`
vF = aF; vD = aD;
if (aD.w > 0.) {
  float k = sin(uTime*1.1 - aD.z)*.5 + .5;
  float k2 = sin(uTime*.37 + aD.z*.5)*.5 + .5;
  float lift = (smoothstep(0., 1., k)*.7 + k2*.3 - .5)*aD.w;
  transformed += aO.xyz*lift;
  transformed += aO.xyz*.03*sin(uTime*9. + aF.y*8. + aD.y*20.);
}
`;
const FALL = /* glsl */`
float sh = mix(.5, 1., hdShadow);
vec3 lit = uAmbSky + uSunCol*.7*sh;
vec3 foamL = uAmbSky*1.05 + uSunCol*.85*sh;
float kind = vD.x, seed = vD.y, f = vF.w, e = abs(vF.z);
float X = vF.x + seed*13., Y = vF.y;
vec4 s1 = texture2D(uStroke, vec2(X/3.2, Y*.8 - uTime*1.1));
vec4 s2 = texture2D(uStroke, vec2(X/2.3 + .37, Y*1.1 - uTime*1.6));
vec4 s3 = texture2D(uStroke, vec2(X/4., Y*.3 - uTime*.35));
vec3 c; float a;
if (kind < .5) {
  float g = smoothstep(0., 1., f);
  c = mix(uDeep, uMid, clamp(.45 + (s3.a-.5)*1.2 + g*.4, 0., 1.));
  c = mix(c, uLight, smoothstep(.3, .9, s1.r)*.6)*lit;
  float w = max(smoothstep(.4, .62, s1.g*(.75 + g*.5)), smoothstep(.45, .7, s2.b)*.7);
  w = max(w, smoothstep(.55, .85, s3.a*.4 + g*.55 + s1.r*.2)*.85);
  w = max(w, (1. - smoothstep(0., .08, f))*.6);
  c = mix(c, foamL, clamp(w, 0., 1.));
  a = (1. - smoothstep(.86, 1., e + (s3.a-.5)*.15))*.96;
} else if (kind < 1.5) {
  vec3 V = normalize(cameraPosition - vHdW);
  vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
  float core = abs(dot(Nw, V));
  float n = s1.r*.5 + s2.g*.6 + s3.a*.4;
  float body = core*.8 + n*.6 - f*.35;
  a = smoothstep(.2, .7, body)*mix(.8, .6, f);
  c = mix(mix(uMid, uLight, .6)*lit*1.1, foamL*1.05, smoothstep(.6, 1.1, body + f*.4));
  c += uSunCol*.3*smoothstep(.75, 1., core)*smoothstep(.5, .8, s2.b);
} else {
  // thin overflow curtain
  float n = s1.r*.55 + s2.g*.6 + s3.a*.5;
  float strands = smoothstep(.5, .75, n + .1);
  a = mix(.16, .7, strands)*(1. - smoothstep(.7, 1., e));
  a *= smoothstep(0., .06, f);
  c = mix(mix(uMid, uLight, .55)*lit, foamL*1.05, clamp(strands*.6 + f*.35, 0., 1.));
}
if (a < .02) discard;
outgoingLight = c; diffuseColor.a = a;
`;

function materials() {
  if (mats) return mats;
  const tex = { uCWave: { value: waveTex() }, uStroke: { value: strokeTex() }, uFoam: { value: foamTex() } };
  const surf = waterMaterial({
    key: 'cerulean-water', side: THREE.DoubleSide,
    uniforms: { ...tex, uShallow: { value: col(0x5fdcd4) }, uMid: { value: col(0x1ea8cc) }, uDeep: { value: col(0x1478bc) } },
    vhead: 'attribute vec4 aF; attribute vec4 aD; attribute vec4 aE; varying vec4 vF; varying vec4 vD; varying vec4 vE;',
    vert: 'vF = aF; vD = aD; vE = aE;', fhead: SURF_HEAD, outc: SURF,
  });
  const fall = waterMaterial({
    key: 'cerulean-fall', side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { ...tex, uDeep: { value: col(0x1f78c4) }, uMid: { value: col(0x40b4e4) }, uLight: { value: col(0xa8e4f8) } },
    vhead: 'attribute vec4 aF; attribute vec4 aD; attribute vec3 aO; varying vec4 vF; varying vec4 vD;',
    vert: FALL_VERT, fhead: FALL_HEAD, outc: FALL,
  });
  fall.forceSinglePass = true;
  const spray = shader({
    transparent: true, depthWrite: false, uniforms: { uFoam: tex.uFoam },
    vertexShader: /* glsl */`
      attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
      varying vec2 vQ; varying vec3 vP; varying vec3 vM;
      void main(){
        float kind = iC.x, seed = iC.y, life = iC.z;
        float k = fract(uTime/life + seed), t = k*life;
        vec3 c, off; float r = iA.w, a;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        if (kind < .5) { // droplet
          c = iA.xyz + iB.xyz*t; c.y -= 4.9*t*t;
          vec3 vel = iB.xyz - vec3(0., 9.8*t, 0.);
          vec3 V = cameraPosition - c; float d = length(V); V /= max(d, 1e-3);
          vec3 ax = normalize(vel + vec3(0., 1e-3, 0.));
          vec3 sd = cross(ax, V); sd /= max(length(sd), 1e-3);
          float rr = max(r, d*.0018);
          off = sd*position.x*rr + ax*position.y*(rr + length(vel)*.01);
          a = smoothstep(0., .08, k)*(1. - smoothstep(.75, 1., k))*step(iB.w, c.y)*min(1., r/rr*1.6)*.85;
        } else { // mist or puff
          c = iA.xyz + iB.xyz*k;
          r *= .6 + .7*k;
          off = (right*position.x + up*position.y)*r;
          float d = length(cameraPosition - c);
          a = sin(k*3.14159)*iC.w*smoothstep(1., 5., d);
        }
        vQ = position.xy; vP = c + off; vM = vec3(a, kind, seed);
        gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uFoam; varying vec2 vQ; varying vec3 vP; varying vec3 vM;
      void main(){
        float r = length(vQ), a; vec3 c;
        if (vM.y < .5) { a = smoothstep(1., .4, r); c = uAmbSky*1.1 + uSunCol*1.15; }
        else {
          float n = texture2D(uFoam, vQ*.25 + vM.z*7. + uTime*.01).b;
          if (vM.y < 1.5) { a = smoothstep(1., .1, r + (n-.5)*.5)*smoothstep(1., .8, r); c = uAmbSky*1.15 + uSunCol*(.6 + .2*vQ.y); }
          else { a = smoothstep(.2, .45, (1. - r*r) + (n-.5)*1.2)*smoothstep(1., .85, r); c = mix(uAmbSky*1.1 + vec3(0., .08, .13), uAmbSky + uSunCol*.85, smoothstep(-.5, .4, vQ.y + n - .5)); }
        }
        a *= vM.x; if (a < .01) discard;
        gl_FragColor = vec4(hdFog(hdDim(c), vP), a);
      }`,
  });
  const koi = shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iA; attribute vec4 iB; varying vec2 vQ; varying vec3 vP; varying float vS;
      void main(){
        float t = uTime*(.25 + iB.w*.15) + iB.w*40.;
        vec2 o = vec2(cos(t)*iB.y, sin(t)*iB.z), d = normalize(vec2(-sin(t)*iB.y, cos(t)*iB.z) + 1e-5);
        float cs = cos(iA.w), sn = sin(iA.w);
        mat2 M = mat2(sn, cs, cs, -sn);
        vec2 f = M*d, sd = vec2(-f.y, f.x);
        float L = .32 + iB.w*.12;
        vec2 q = position.xy;
        float wig = sin(uTime*6. - q.x*4. + iB.w*20.)*.06*(.6 - q.x*.5);
        vec2 w = M*o + f*q.x*L + sd*(q.y*L*.4 + wig);
        vP = vec3(iA.x + w.x, iA.y + .012, iA.z + w.y); vQ = q; vS = iB.w;
        gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vP; varying float vS;
      void main(){
        float x = vQ.x;
        float body = .55*sin(clamp((x + .6)/1.6, 0., 1.)*3.14159);
        float tail = x < -.5 ? (-.5 - x)*1.5 : 0.;
        float fin = .35*smoothstep(.25, 0., abs(x - .3));
        float w = max(max(body, tail), body + fin);
        float a = smoothstep(w, w - .15, abs(vQ.y))*step(.01, w);
        if (a < .05) discard;
        float n = texture2D(uNoise, vQ*.3 + vS*9.).r;
        vec3 c = mix(vec3(1., .95, .9), vS > .7 ? vec3(1., .7, .15) : vec3(1., .3, .1), smoothstep(.45, .55, n + (vS > .7 ? .5 : 0.)));
        c = mix(c, vec3(.1, .5, .7), .3)*(uAmbSky + uSunCol*.6*hdCloud(vP.xz));
        gl_FragColor = vec4(hdFog(hdDim(c), vP), a*.85);
      }`,
  });
  return (mats = { surf, fall, spray, koi });
}

class Buf {
  constructor(attrs) { this.attrs = attrs; this.d = {}; for (const k in attrs) this.d[k] = []; this.i = []; this.n = 0; }
  v(...vals) { let j = 0; for (const k in this.attrs) { const a = vals[j++], o = this.d[k]; for (let m = 0; m < this.attrs[k]; m++) o.push(a[m] || 0); } return this.n++; }
  grid(nu, nv, f) {
    const b = this.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.v(...f(i / nu, j / nv, i, j));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; this.i.push(a, c, a + 1, a + 1, c, c + 1); }
  }
  geo(normals) {
    const g = new THREE.BufferGeometry();
    for (const k in this.attrs) g.setAttribute(k, new THREE.Float32BufferAttribute(this.d[k], this.attrs[k]));
    g.setIndex(this.i);
    if (normals === 'up') { const n = new Float32Array(this.n * 3); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); }
    else g.computeVertexNormals();
    g.computeBoundingSphere(); g.boundingSphere.radius += 2;
    return g;
  }
}

export class Water {
  constructor() {
    this.S = new Buf({ position: 3, aF: 4, aD: 4, aE: 4 });
    this.F = new Buf({ position: 3, aF: 4, aD: 4, aO: 3 });
    this.P = []; this.K = []; this.R = rng(77); this.splashes = [];
  }
  /** Foam and rings around a point on any surface built afterwards. */
  splash(x, z, r, k = 1) { this.splashes.push([x, z, r, k]); }
  fx(x, z, foam = 0) {
    let f = foam, rd = 0, rk = 0;
    for (const [a, b, r, k] of this.splashes) {
      const d = Math.hypot(x - a, z - b); if (d > r * 4) continue;
      f = Math.max(f, k * Math.max(0, 1 - d / r) * 1.1);
      const q = k * Math.max(0, 1 - d / (r * 4)); if (q > rk) { rk = q; rd = d; }
    }
    return [Math.min(f, 1.1), rd, rk, 0];
  }
  /** Ribbon along samples [{x,y,z,nx,nz,w,s}] where w is half width. */
  ribbon(S, { speed = 0.8, petals = 0.6, depth = 0.7, caps = true } = {}) {
    const n = S.length - 1, L = S[n].s, s0 = S[0].s, cols = 8;
    this.S.grid(cols, n, (u, v, i, j) => {
      const p = S[j], o = (u * 2 - 1) * p.w, x = p.x + p.nx * o, z = p.z + p.nz * o;
      let e = p.w - Math.abs(o); if (caps) e = Math.min(e, p.s - s0, L - p.s);
      const dep = depth * Math.min(1, 0.15 + e / Math.min(2.2, p.w));
      return [[x, p.y, z], [o, p.s, e, dep], [p.nz, -p.nx, speed, petals], this.fx(x, z, p.foam || 0)];
    });
  }
  /** Round basin. rad(a) optional outline. ring: [radius, strength] for concentric ripples. */
  disc(x, y, z, r, { r0 = 0, speed = 0.15, petals = 0.5, depth = 0.8, seg = 40, rings = 8, rad = null, ring = null, fountain = 0 } = {}) {
    this.S.grid(seg, rings, (u, v) => {
      const a = u * Math.PI * 2, R = rad ? rad(a) : r, d = r0 + (R - r0) * v, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d;
      const e = r0 > 0 ? Math.min(R - d, d - r0) : R - d;
      let E = this.fx(X, Z);
      if (ring) for (const [rr, k, w] of ring) { const q = Math.abs(d - rr); E[0] = Math.max(E[0], k * Math.max(0, 1 - q / w)); }
      if (ring) { E[1] = d; E[2] = 0.8; E[3] = fountain; }
      return [[X, y, Z], [X, Z, e, depth * Math.min(1, 0.2 + e / 1.8)], [0, 1, speed, petals], E];
    });
  }
  /** Falling sheet. at(u, v) -> [x,y,z]; width in meters. */
  sheet(at, width, len, { kind = 0, nu = 6, nv = 8, closed = false, scale = 1 } = {}) {
    const seed = this.R();
    this.F.grid(nu, nv, (u, v) => [at(u, v), [(u * width) / scale, (Math.sqrt(v * len / scale + 0.3) * 1.2), closed ? 0 : u * 2 - 1, v], [kind, seed, 0, 0], [0, 0, 0]]);
  }
  /** Simple spill from a lip centered at (x,y,z) flowing along (dx,dz). */
  spill(x, y, z, dx, dz, width, drop, reach = 0.4, o = {}) {
    const nx = -dz, nz = dx;
    this.sheet((u, v) => { const s = (u - 0.5) * width * (1 + v * 0.1), out = reach * Math.sqrt(v) + 0.08 * (1 - (u * 2 - 1) ** 2); return [x + nx * s + dx * out, y - drop * v, z + nz * s + dz * out]; }, width, drop, o);
  }
  /** Parabolic jet from a to b rising h above the straight line. */
  jet(a, b, h, r = 0.06, { phase = 0, pulse = 0, n = 14, seg = 6, taper = 1.6 } = {}) {
    const seed = this.R(), C = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 4 * h * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + h;
    let sx = -(b[2] - a[2]), sz = b[0] - a[0]; const sl = Math.hypot(sx, sz); if (sl < 1e-4) { sx = 1; sz = 0; } else { sx /= sl; sz /= sl; }
    this.F.grid(seg, n, (u, v) => {
      const c = C(v), c0 = C(Math.max(0, v - 0.02)), c1 = C(Math.min(1, v + 0.02));
      let tx = c1[0] - c0[0], ty = c1[1] - c0[1], tz = c1[2] - c0[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      const ux = ty * sz, uy = tz * sx - tx * sz, uz = -ty * sx;
      const an = u * Math.PI * 2, rr = r * (1 + (taper - 1) * v), ca = Math.cos(an) * rr, sa = Math.sin(an) * rr;
      return [[c[0] + sx * ca + ux * sa, c[1] + uy * sa, c[2] + sz * ca + uz * sa], [u * 0.9, v * len * 0.5, 0, v], [1, seed, phase, pulse], [0, 4 * v * (1 - v), 0]];
    });
  }
  /** Vertical plume that swells and falls. */
  plume(x, y, z, h, r, { pulse = 0.5, phase = 0 } = {}) {
    const seed = this.R();
    this.F.grid(10, 10, (u, v) => {
      const an = u * Math.PI * 2, rr = r * (1 + v * 1.8) * (v > 0.85 ? Math.sqrt(Math.max(0.02, (1 - v) / 0.15)) : 1);
      return [[x + Math.cos(an) * rr, y + v * h, z + Math.sin(an) * rr], [u * 1.5, -v * h * 0.5, 0, v * 0.8], [1, seed, phase, pulse], [0, v, 0]];
    });
  }
  drops(x, y, z, n, { spread = 0.3, up = 2, out = 1, size = 0.025, floor = y - 0.05, dir = null } = {}) {
    const R = this.R; n = Math.max(1, Math.round(n * QK));
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, d = R() * spread, vy = up * (0.6 + R() * 0.7), vo = out * (0.4 + R() * 0.8);
      let vx = Math.cos(a) * vo, vz = Math.sin(a) * vo; if (dir) { vx = vx * 0.5 + dir[0] * out; vz = vz * 0.5 + dir[1] * out; }
      const life = (vy + Math.sqrt(vy * vy + 19.6 * Math.max(0, y - floor))) / 9.8 + 0.05;
      this.P.push([x + Math.cos(a) * d, y, z + Math.sin(a) * d, size * (0.7 + R() * 0.7), vx, vy, vz, floor, 0, R(), life, 1]);
    }
  }
  mist(x, y, z, n, r, { spread = 1, rise = 1, alpha = 0.2, drift = [0.4, 0.3], puff = false } = {}) {
    const R = this.R; n = Math.max(1, Math.round(n * QK));
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, d = R() * spread;
      this.P.push([x + Math.cos(a) * d, y + R() * r * 0.3, z + Math.sin(a) * d, r * (0.7 + R() * 0.6), drift[0] * (0.5 + R()), rise * (0.6 + R() * 0.8), drift[1] * (0.5 + R()), 0, puff ? 2 : 1, R(), puff ? 1.2 + R() : 3.5 + R() * 2.5, alpha]);
    }
  }
  /** Koi circling an ellipse whose long axis follows yaw. */
  koi(x, y, z, yaw, along, across) { this.K.push([x, y, z, yaw, 0, along, across, this.R()]); }
  build() {
    const M = materials(), g = new THREE.Group(); g.name = 'cerulean-water'; g.userData.noReflect = true;
    if (this.S.n) { const m = new THREE.Mesh(this.S.geo('up'), M.surf); m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m); }
    if (this.F.n) { const m = new THREE.Mesh(this.F.geo(), M.fall); m.receiveShadow = true; m.renderOrder = 3; m.matrixAutoUpdate = false; g.add(m); }
    if (this.P.length) {
      const q = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry(); geo.index = q.index; geo.setAttribute('position', q.attributes.position);
      const n = this.P.length, box = new THREE.Box3(), v = new THREE.Vector3();
      ['iA', 'iB', 'iC'].forEach((k, j) => { const a = new Float32Array(n * 4); this.P.forEach((p, i) => a.set(p.slice(j * 4, j * 4 + 4), i * 4)); geo.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4)); });
      for (const p of this.P) box.expandByPoint(v.set(p[0], p[1], p[2]));
      geo.instanceCount = n; geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); geo.boundingSphere.radius += 6;
      const m = new THREE.Mesh(geo, M.spray); m.renderOrder = 6; m.name = 'cerulean-spray'; g.add(m);
    }
    if (this.K.length) {
      const q = new THREE.PlaneGeometry(2, 2, 6, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = q.index; geo.setAttribute('position', q.attributes.position);
      const n = this.K.length, box = new THREE.Box3(), v = new THREE.Vector3();
      ['iA', 'iB'].forEach((k, j) => { const a = new Float32Array(n * 4); this.K.forEach((p, i) => a.set(p.slice(j * 4, j * 4 + 4), i * 4)); geo.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4)); });
      for (const p of this.K) box.expandByPoint(v.set(p[0], p[1], p[2]));
      geo.instanceCount = n; geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); geo.boundingSphere.radius += 4;
      const m = new THREE.Mesh(geo, M.koi); m.renderOrder = 1; m.name = 'cerulean-koi'; g.add(m);
    }
    if (this.K.length) {
      const q = new THREE.PlaneGeometry(2, 2, 6, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = q.index; geo.setAttribute('position', q.attributes.position);
      const n = this.K.length, box = new THREE.Box3(), v = new THREE.Vector3();
      ['iA', 'iB'].forEach((k, j) => { const a = new Float32Array(n * 4); this.K.forEach((p, i) => a.set(p.slice(j * 4, j * 4 + 4), i * 4)); geo.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4)); });
      for (const p of this.K) box.expandByPoint(v.set(p[0], p[1], p[2]));
      geo.instanceCount = n; geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); geo.boundingSphere.radius += 4;
      const m = new THREE.Mesh(geo, M.koi); m.renderOrder = 1; m.name = 'cerulean-koi'; g.add(m);
    }
    return g;
  }
}
