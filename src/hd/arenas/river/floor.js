import * as THREE from 'three';
import { toon } from '../../shared.js';
import { GROUND_GLSL, glc } from '../../terrain/ground.js';
import { GROUND_LIGHT } from '../../terrain/material.js';
import { detailTextures } from '../../terrain/bake.js';
import { PLAZA_R, YAW, COURT } from './layout.js';

// The plaza floor is painted entirely in the shader so the ground stays exactly at y=0.

const f = (v) => v.toFixed(4);
const CS = f(Math.cos(YAW)), SN = f(Math.sin(YAW));

const HEAD = GROUND_GLSL + /* glsl */`
uniform sampler2D uPaint;
float rGold = 0., rGoldT = 0., rSheen = 0.;
vec3 rN = vec3(0., 1., 0.);
float rAA;
vec2 rSun;

vec3 rHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float rFill(float d){ return 1. - smoothstep(-rAA, rAA, d); }
float rLine(float d, float w){ float ww = max(w, rAA * .8); return (1. - smoothstep(ww - rAA, ww + rAA, abs(d))) * min(1., w / ww * 1.25); }
float rSmax(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * k * .25; }

// Gilded inlay centred on d = 0. Remembers the cross-section for shading.
void rInlay(float d, float w, float k){
  float m = rLine(d, w) * k;
  if (m > rGold) { rGold = m; rGoldT = clamp(d / max(w, rAA), -1., 1.); }
}

// Mirrors lawnUV() in layout.js.
float rLawn(vec2 q, float r){
  const float k = ${f(COURT.round)};
  return rSmax(rSmax(${f(COURT.r + 0.7)} - r, ${f(COURT.walk + 0.7)} - abs(q.x), k), r - ${f(COURT.rim)}, k);
}

struct Slab { float e; vec2 g; vec3 id; vec2 o; };

// Rounded rectangle of half size h. Returns inward distance and outward direction.
Slab rBox(vec2 o, vec2 h, vec3 id, vec2 ax, vec2 ay, float rnd){
  Slab s; s.id = id; s.o = o / h;
  vec2 d = abs(o) - h + rnd;
  vec2 sg = vec2(o.x < 0. ? -1. : 1., o.y < 0. ? -1. : 1.);
  vec2 g;
  if (d.x > 0. && d.y > 0.) { float l = length(d); s.e = rnd - l; g = d / max(l, 1e-4); }
  else if (d.x > d.y) { s.e = rnd - d.x; g = vec2(1., 0.); }
  else { s.e = rnd - d.y; g = vec2(0., 1.); }
  g *= sg;
  s.g = ax * g.x + ay * g.y;
  return s;
}

// Concentric courses with uneven slab lengths.
Slab rRing(vec2 p, float r, float a, float r0, float cw, float len, float seed){
  float row = floor((r - r0) / cw), rc = r0 + (row + .5) * cw;
  float n = max(6., floor(6.28318 * rc / len)), arc = 6.28318 * rc / n;
  float s = (a / 6.28318 + .5) * n + hdHash(vec2(row, seed));
  // shift each joint so slabs differ in length
  float k = floor(s);
  float j0 = k + (hdHash(vec2(mod(k, n), row + seed)) - .5) * .5;
  float j1 = k + 1. + (hdHash(vec2(mod(k + 1., n), row + seed)) - .5) * .5;
  if (s < j0) { k -= 1.; j1 = j0; j0 = k + (hdHash(vec2(mod(k, n), row + seed)) - .5) * .5; }
  else if (s > j1) { k += 1.; j0 = j1; j1 = k + 1. + (hdHash(vec2(mod(k + 1., n), row + seed)) - .5) * .5; }
  vec3 id = rHash(vec2(mod(k, n) + 1., row * 7. + seed));
  vec2 rad = p / max(r, 1e-3), tn = vec2(-rad.y, rad.x);
  vec2 o = vec2((s - (j0 + j1) * .5) * arc, r - rc);
  return rBox(o, vec2((j1 - j0) * .5 * arc, cw * .5), id, tn, rad, .07 + .08 * id.z);
}

// Running bond along the promenade, in view-frame coordinates.
Slab rBond(vec2 q, vec2 sz, float seed){
  float row = floor(q.y / sz.y);
  float x = q.x / sz.x + hdHash(vec2(row, seed)) * 3.;
  vec3 id = rHash(vec2(floor(x), row + seed));
  vec2 o = (vec2(fract(x), fract(q.y / sz.y)) - .5) * sz;
  return rBox(o, sz * .5, id, vec2(${CS}, -${SN}), vec2(-${SN}, -${CS}), .08 + .07 * id.z);
}

// Five-petal blossom, signed distance in meters.
float rBloom(vec2 p, float R){
  float a = atan(p.y, p.x + 1e-5), r = length(p) / R;
  float k = abs(fract(a / 6.28318 * 5. + .5) - .5) * 2.;
  float edge = mix(1., .4, smoothstep(.3, 1., k)) - .17 * (1. - smoothstep(0., .2, k));
  return (r - edge) * R;
}

// One fallen petal per cell: x mask, y shadow, z tone.
vec3 rPetal(vec2 p, float dens){
  vec2 c = floor(p); vec3 h = rHash(c);
  if (h.z > dens) return vec3(0.);
  vec2 o = fract(p) - .5 - (h.xy - .5) * .36;
  float an = h.x * 40. + h.y * 17.; mat2 m = mat2(cos(an), sin(an), -sin(an), cos(an));
  float sz = .2 + .08 * fract(h.z * 31.);
  vec2 q = m * o / sz;
  q.y *= 1.45 + .4 * q.x;
  float d = length(q) + .35 * (1. - smoothstep(0., .3, abs(q.y))) * step(.5, q.x);
  vec2 qs = m * (o + rSun * .07) / sz; qs.y *= 1.5;
  return vec3(1. - smoothstep(.85, 1.05, d), 1. - smoothstep(.8, 1.3, length(qs)), fract(h.y * 13.));
}
`;

const FRAG = /* glsl */`
{
  vec2 p = vHdW.xz; float r = length(p), a = atan(p.y, p.x + 1e-5);
  vec2 dpx = dFdx(p), dpy = dFdy(p);
  float px = max(length(dpx), length(dpy));
  rAA = max(sqrt(length(dpx) * length(dpy)) * .9 + px * .15, .002);
  float near = 1. - smoothstep(.04, .22, px);
  rSun = normalize(uSunDir.xz + 1e-4);
  vec2 q = vec2(p.x * ${CS} - p.y * ${SN}, -p.x * ${SN} - p.y * ${CS});

  #define RP(s, o) textureGrad(uPaint, p / (s) + (o), dpx / (s), dpy / (s))
  vec4 p1 = RP(6., vec2(0.)), p2 = RP(19., vec2(.31, .57)), p3 = RP(2.3, vec2(.6, .1));
  vec4 n1 = texture2D(uNoise, p / 23.), n2 = texture2D(uNoise, p / 5.3 + .3);

  vec3 stoneA = ${glc(0xc4b092)}, stoneB = ${glc(0xdac8a8)}, stoneC = ${glc(0xb4aa9e)}, ivory = ${glc(0xe6d6b8)};
  vec3 jade = ${glc(0x5f8f92)}, jadeD = ${glc(0x4a7684)}, rose = ${glc(0xd9a0a0)};
  vec3 jointC = ${glc(0x93816f)};

  const float R0 = 2.9, R1 = ${f(COURT.r - 1.1)}, R2 = ${f(COURT.r)};
  float lawn = rLawn(q, r);
  // slightly wandering joints
  vec2 w = p + (n2.rg - .5) * .07;
  float rw = length(w);
  vec3 c; Slab s; s.e = 1.; s.g = vec2(0.); s.id = vec3(.5); s.o = vec2(0.);
  float slab = 1.;

  if (r < R0) {
    // medallion: a blossom set in jade
    slab = 0.;
    c = mix(jadeD, jade, smoothstep(.5, 2.8, r) * .7 + (p2.g - .5) * .6);
    float qa = atan(q.y, q.x + 1e-5);
    float rays = abs(fract(qa / 6.28318 * 20.) - .5) * .314 * r;
    c = mix(c, jade * 1.25, rLine(rays, .012) * .35);
    float b = rBloom(q, 2.4);
    c *= 1. - .18 * (1. - smoothstep(0., .18, b));
    float k = abs(fract(qa / 6.28318 * 5. + .5) - .5) * 2.;
    vec3 pc = mix(rose, ${glc(0xeed8cc)}, smoothstep(.4, 1.9, r + (p1.g - .5) * .5));
    pc *= .95 + .08 * smoothstep(0., .6, k);
    float vein = rLine(k * .628 * r, .012) * step(.9, r) * step(r, 1.7);
    pc = mix(pc, rose, vein * .6);
    c = mix(c, pc, rFill(b));
    rInlay(b, .035, 1.);
    rInlay(r - (R0 - .1), .07, 1.);
    float st = length(vec2((fract(qa / 6.28318 * 10.) - .5) * .628 * r, r - .78));
    rGold = max(rGold, max(rFill(r - .3), rFill(st - .065)));
    rSheen = .7;
  } else if (r < R1) {
    s = rRing(w, rw, a, R0, (R1 - R0) / 4., 1.75, 3.);
    c = mix(stoneA, stoneB, s.id.x);
    c = mix(c, stoneC, smoothstep(.65, 1., s.id.y) * .6);
    // a quiet halo of pointed petals inlaid around the medallion
    float qa = atan(q.y, q.x + 1e-5);
    float t = clamp((r - R0) / 1.3, 0., 1.);
    float fk = abs(fract(qa / 6.28318 * 10. + .5) - .5) * 2.;
    float wid = .62 * pow(max(0., 1. - t), .8) * (.75 + .5 * smoothstep(0., .3, t));
    float lot = max((fk - wid) * (.314 * r), r - R0 - 1.3);
    float inl = rFill(lot);
    c = mix(c, mix(mix(jade, stoneB, .35), mix(jade, ivory, .7), t), inl * .85);
    rInlay(lot, .022, .85 * step(R0 + .05, r));
    slab = 1. - inl;
  } else if (r < R2) {
    // border of overlapping waves
    slab = 0.;
    float y = r - R1, n = 36., cw = 6.28318 * (R1 + .55) / n;
    float cx = (fract(a / 6.28318 * n) - .5) * cw, cx2 = (fract(a / 6.28318 * n + .5) - .5) * cw;
    float s1 = length(vec2(cx, y - .05)), s2 = length(vec2(cx2, y - .48));
    float front = rFill(s1 - .66);
    float sc = mix(s2, s1, front);
    float rings = max(rLine(sc - .64, .025), max(rLine(sc - .43, .02), rLine(sc - .22, .02)));
    c = mix(jade, stoneC, .2 + (p2.g - .5) * .4);
    c = mix(c, mix(c, ivory, .3), front);
    c = mix(c, ivory, rings * .5);
    c = mix(mix(jadeD, stoneC, .25), c, step(.13, y) * step(y, .97));
    rInlay(abs(y - .55) - .46, .045, 1.);
    rSheen = .5;
  } else {
    float walk = abs(q.x) - ${f(COURT.walk)};
    if (walk < 0.) {
      s = rBond(q + (n2.rg - .5) * .05, vec2(1.8, 1.2), 11.);
      c = mix(stoneB, ivory, s.id.x * .8);
      // a jade runner down the middle
      float run = abs(q.x) - .9;
      float ri = rFill(run);
      c = mix(c, mix(jade, stoneB, .5 + (s.id.y - .5) * .2), ri * .8);
      rInlay(run, .03, .9);
      rInlay(walk + .18, .035, 1.);
    } else {
      s = rRing(w, rw, a, R2, 1.1, 1.8, 17.);
      c = mix(stoneA, stoneC, .2 + s.id.x * .5) * (.97 + .08 * s.id.y);
    }
    // curb around each lawn
    if (lawn < .55) {
      // curb stones run along whichever edge is nearest
      bool along = abs(q.x) < ${f(COURT.walk + 1.6)} && r < 13.8;
      float u = along ? q.y / 1.3 : a / 6.28318 * 56.;
      float seg = fract(u);
      s.e = min(min(.55 - lawn, lawn + .1), min(seg, 1. - seg) * 1.3);
      s.g = vec2(0.);
      s.id = rHash(vec2(floor(u), 5.)); s.o = vec2(0.);
      c = mix(stoneB, ivory, .4 + s.id.x * .6);
      slab = 1.;
      rGold = 0.;
    }
  }

  // ---- painted stone
  float e = s.e + (p3.a - .5) * .025;
  float mot = smoothstep(.4, .52, p1.g * .6 + p2.a * .4);
  c *= mix(vec3(.95, .94, .95), vec3(1.03, 1.02, 1.), mot);
  c *= 1. + (p1.r - .5) * .1 + (p3.a - .5) * .06 * near + (p2.g - .5) * .1;
  // broad wear: the middle of the court is paler
  c *= mix(vec3(1.04, 1.03, 1.01), vec3(.95, .95, .98), smoothstep(3., 14., r + (n1.r - .5) * 6.));
  float bev = (1. - smoothstep(.0, .13, e)) * slab * near;
  float lit = dot(s.g, rSun);
  c *= 1. + (dot(s.o, vec2(.6, .5)) * (s.id.z - .5)) * .08 * slab;
  c = mix(c, c * (lit > 0. ? vec3(1.14, 1.12, 1.08) : vec3(.84, .83, .9)), bev * abs(lit));
  float jw = .01 + .01 * p2.a;
  float joint = (1. - smoothstep(jw, jw + .02 + rAA, e)) * slab * mix(.45, 1., near);
  float mossK = (1. - smoothstep(.6, 2.6, lawn)) * smoothstep(.45, .65, n2.g * .6 + p2.g * .5);
  float moss = mossK * slab * (1. - smoothstep(.01, .03 + p3.a * .1, e));
  c = mix(c, jointC, joint * (.4 + .25 * p2.a));
  c = mix(c, mix(${glc(0x5c8a3a)}, ${glc(0x8aac48)}, p3.a), moss * .75);
  vec2 tl = s.g * bev * .35;
  rN = normalize(vec3(tl.x, 1., tl.y));

  // ---- gold
  vec3 gold = mix(${glc(0xc98a2c)}, ${glc(0xf2c458)}, smoothstep(-.8, .6, rGoldT + (p2.g - .5)));
  c = mix(c, gold, rGold * .95);

  // ---- lawn
  float lg = lawn + (p1.a - .5) * .25 + (p3.a - .5) * .12;
  float lm = 1. - smoothstep(-rAA, rAA, lg);
  c *= mix(vec3(.82, .82, .86), vec3(1.), smoothstep(0., .12, lg));
  vec3 base = groundColor(p, 0.);
  vec3 gc = mix(base, groundCanopy(base, 0.), .45) * (1. + ((p1.r - .5) + (p2.r - .5) * .8) * .26);
  gc *= mix(.8, 1., smoothstep(0., -.5, lg));
  c = mix(c, gc, lm);
  rGold *= 1. - lm; rSheen *= 1. - lm;

  // ---- fallen petals, gathered in drifts
  float drift = smoothstep(.5, .72, n1.g * .55 + n2.r * .25 + p2.g * .3) * smoothstep(3., 8., r);
  drift = max(drift, (1. - smoothstep(0., 1.2, abs(lawn - .4))) * smoothstep(.4, .6, n2.g) * .8);
  float dens = .015 + drift * .45;
  c = mix(c, ${glc(0xe0b0b4)}, drift * .12 * (1. - lm));
  if (near > 0.) {
    vec3 a1 = rPetal(p * 3.6, dens), a2 = rPetal(mat2(.8, .6, -.6, .8) * p * 4.3 + 9., dens * .8);
    vec3 pt = a1.x > a2.x ? a1 : a2;
    c *= 1. - max(a1.y, a2.y) * .2 * near;
    c = mix(c, mix(${glc(0xf0a0b8)}, ${glc(0xffdbe4)}, pt.z), pt.x * near * .92);
    rGold *= 1. - pt.x;
  }
  diffuseColor.rgb = c;
}
`;

const OUT = /* glsl */`
{
  vec3 Vw = normalize(cameraPosition - vHdW);
  vec3 Rf = reflect(-Vw, rN);
  float s = pow(max(dot(Rf, uSunDir), 0.), 8.);
  float fr = pow(1. - max(Vw.y, 0.), 4.);
  float glint = smoothstep(.55, .7, texture2D(uNoise, vHdW.xz / 9. + Vw.xz * .3).g);
  outgoingLight += rGold * vec3(1., .74, .32) * (.1 + s * .7 + glint * .18) * mix(.35, 1., hdShadow);
  outgoingLight += uSkyHorizon * fr * (.02 + rSheen * .07);
}
`;

export function plazaFloor(G) {
  const mat = toon({
    ...GROUND_LIGHT, key: 'riverarena-floor',
    uniforms: { ...G.uniforms, uPaint: { value: detailTextures().paint } },
    fhead: HEAD, frag: FRAG,
    fnorm: 'normal = normalize((viewMatrix * vec4(rN, 0.)).xyz);',
    outc: OUT,
  });
  const g = new THREE.CircleGeometry(PLAZA_R, 128).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'river-plaza'; m.userData.noReflect = true; m.matrixAutoUpdate = false;
  return m;
}
