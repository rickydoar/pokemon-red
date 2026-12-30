import * as THREE from 'three';
import { clamp, damp } from '../../../../core.js';
import { toon, QUALITY, U, POST } from '../../../shared.js';
import { Kit, FX, rgb, mix, mul, roundRect, archPts, sag, curve } from '../../../town/kit.js';
import { surfaceArray, canvasTexture } from '../../../town/tex.js';

// Shared building kit for the ship deck and the hideout.
export { Kit, FX, rgb, mix, mul, roundRect, archPts, sag, curve };

export const TAU = Math.PI * 2, HP = Math.PI / 2;
export const Q = QUALITY.k;
export const seg = (n, min = 6) => Math.max(min, Math.round(n * Math.min(1.2, 0.5 + Q * 0.5)));
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));
export const gl = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`; };
export const f3 = (v) => v.toFixed(3);

// Surface patterns past the town texture layers, and extra finishes past the town FX ids.
export const PAT = { panel: 16, hazard: 17, rib: 18, grate: 19, emblem: 20, screen: 21, stripes: 23, concrete: 24, chevron: 25, hull: 26, leds: 27 };
export const FIN = { brass: 7, chrome: 8, pulse: 9, blink: 10, chase: 11, soft: 12, neon: 13, beacon: 14, glass: 15, tank: 16 };

/** Set color, pattern and finish. Patterns above 15 use meter UVs. */
export function S(K, c, pat = 0, fx = 0) {
  if (typeof pat === 'number' && pat >= 16) { K.mat(c, 0, fx); K.layer = pat; K.us = 1; K.uo = K.vo = 0; }
  else K.mat(c, pat, fx);
  return K;
}
export const paint = (K, c) => S(K, c, 0, FX.gloss);
export const matte = (K, c) => S(K, c, 0, 0);
export const brass = (K, c = 0xe8b04a) => S(K, c, 0, FIN.brass);
export const chrome = (K, c = 0xb8c0d0) => S(K, c, 0, FIN.chrome);
export const glow = (K, c, k = 1) => { S(K, c, 0, FX.glow); K.k = k; return K; };
export const fin = (K, c, fx, k = 1, phase = 0) => { S(K, c, 0, fx); K.k = k; K.phase = phase; return K; };

// ---------------------------------------------------------------- frame
/** A local frame whose forward axis points `a` radians left of -Z. s > 0 is screen right. */
export function frame(a) {
  const fx = -Math.sin(a), fz = -Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a);
  const F = {
    a, fx, fz, rx, rz, ry: a,
    x: (s, f) => rx * s + fx * f,
    z: (s, f) => rz * s + fz * f,
    w: (s, y, f) => [rx * s + fx * f, y, rz * s + fz * f],
    local: (x, z) => [x * rx + z * rz, x * fx + z * fz],
    // kit frame: +X to the right, +Z back toward the viewer
    push: (K, s = 0, y = 0, f = 0) => K.push(F.x(s, f), y, F.z(s, f), a),
    glsl: `vec2 toF(vec2 p){ return vec2(dot(p,vec2(${rx.toFixed(5)},${rz.toFixed(5)})), dot(p,vec2(${fx.toFixed(5)},${fz.toFixed(5)}))); }`,
  };
  return F;
}

// ---------------------------------------------------------------- the R emblem
const SLANT = 0.14;
const slant = (pts) => pts.map(([x, y]) => [x + y * SLANT - 0.01, y]);

/** Outline and counter of the emblem, one unit tall and centered. */
export function emblemShape(n = 10) {
  const cx = 0.08, cy = 0.2, r = 0.3;
  const lx = (y) => 0.29 - 0.24 * ((y + 0.5) / 0.45), hw = 0.13;
  // where the leg's outer edge meets the bowl
  let y = -0.1; while (Math.hypot(lx(y) + hw - cx, y - cy) > r) y += 0.002;
  const a0 = Math.atan2(y - cy, lx(y) + hw - cx);
  const out = [[-0.38, -0.5], [-0.14, -0.5], [-0.14, -0.1], [lx(-0.1) - hw, -0.1], [lx(-0.5) - hw, -0.5], [lx(-0.5) + hw, -0.5]];
  for (let i = 0; i <= n; i++) { const t = a0 + (i / n) * (HP - a0); out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
  out.push([-0.38, 0.5]);
  const hole = [[-0.14, 0.09]];
  for (let i = 0; i <= n; i++) { const t = -HP + (i / n) * Math.PI; hole.push([0.06 + Math.cos(t) * 0.11, 0.2 + Math.sin(t) * 0.11]); }
  hole.push([-0.14, 0.31]);
  return { out: slant(out), hole: slant(hole) };
}

export const EMBLEM_GLSL = /* glsl */`
float dkBox(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
float dkSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
// signed distance to the R emblem, one unit tall
float dkR(vec2 p){
  p.x += .01 - p.y*${SLANT.toFixed(3)};
  float stem = dkBox(p-vec2(-.26,0.), vec2(.12,.5));
  float bowl = min(dkBox(p-vec2(-.15,.2), vec2(.23,.3)), length(p-vec2(.08,.2))-.3);
  float hole = min(dkBox(p-vec2(-.04,.2), vec2(.1,.11)), length(p-vec2(.06,.2))-.11);
  float t = (p.y+.5)/.45;
  float lx = mix(.29,.05,t);
  float leg = max(abs(p.x-lx)*.88-.114, max(-.5-p.y, p.y));
  return max(min(min(stem,bowl),leg), -hole);
}
float dkAA(float e, float v, float w){ return smoothstep(e-w, e+w, v); }
float dkBand(float r, float a, float b, float w){ return dkAA(a,r,w)*(1.-dkAA(b,r,w)); }
`;

/** Extrude an outline with holes along Z, with a bevel on the front. */
export function extrudeH(K, out, holes, z0, z1, b = 0) {
  const fix = (pts, cw) => { const P = pts.map((p) => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(P) !== cw) P.reverse(); return P; };
  const loops = [fix(out, false), ...holes.map((h) => fix(h, true))];
  const norms = loops.map((P) => P.map((p, i) => {
    const n = P.length, a = P[(i + n - 1) % n], c = P[(i + 1) % n];
    const e0 = new THREE.Vector2(p.y - a.y, a.x - p.x).normalize(), e1 = new THREE.Vector2(c.y - p.y, p.x - c.x).normalize();
    const m = e0.clone().add(e1).normalize(); return { e1, m, k: 1 / Math.max(0.5, m.dot(e1)) };
  }));
  const inner = loops.map((P, l) => P.map((p, i) => p.clone().addScaledVector(norms[l][i].m, -b * norms[l][i].k)));
  const flat = inner.flat(), tris = THREE.ShapeUtils.triangulateShape(inner[0], inner.slice(1));
  const front = flat.map((p) => K.v(p.x, p.y, z1, 0, 0, 1, p.x, p.y));
  for (const t of tris) K.otri(front[t[0]], front[t[1]], front[t[2]]);
  let off = 0;
  loops.forEach((P, l) => {
    const N = norms[l], n = P.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, e = N[i].e1, na = N[i].m.dot(e) > 0.9 ? N[i].m : e, nb = N[j].m.dot(e) > 0.9 ? N[j].m : e;
      const zf = z1 - b;
      const a = K.v(P[i].x, P[i].y, z0, na.x, na.y, 0, 0, 0, 0.8), c = K.v(P[j].x, P[j].y, z0, nb.x, nb.y, 0, 0, 0, 0.8);
      const d = K.v(P[j].x, P[j].y, zf, nb.x, nb.y, 0, 0, 0, 0.95), f = K.v(P[i].x, P[i].y, zf, na.x, na.y, 0, 0, 0, 0.95);
      K.quad(a, c, d, f);
      if (b > 0) K.quad(f, d, front[off + j], front[off + i]);
    }
    off += n;
  });
  return K;
}

/** Offset a closed outline outward by d. */
function inflate(pts, d) {
  const P = pts.map((p) => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(P)) P.reverse();
  const n = P.length;
  return P.map((p, i) => {
    const a = P[(i + n - 1) % n], c = P[(i + 1) % n];
    const e0 = new THREE.Vector2(p.y - a.y, a.x - p.x).normalize(), e1 = new THREE.Vector2(c.y - p.y, p.x - c.x).normalize(), m = e0.clone().add(e1).normalize();
    const k = d / Math.max(0.6, m.dot(e1)); return [p.x + m.x * k, p.y + m.y * k];
  });
}

/** Solid R, h tall. `grow` fattens the outline (in letter heights) for keylines. */
export function emblem3d(K, x, y, z, h, d, b = 0.02, grow = 0) {
  let { out, hole } = emblemShape(seg(14, 8));
  if (grow) { out = inflate(out, grow); hole = inflate(hole, -grow); }
  K.push(x, y, z, 0, 0, 0, h); extrudeH(K, out, [hole], 0, d / h, b); K.pop();
}

/** Flat quad in XY facing +Z whose UVs run -0.5..0.5 (for decals) or 0..1. */
export function card(K, x, y, z, w, h, centered = true) {
  const o = centered ? 0.5 : 0;
  const a = K.rawUV(K.v(x - w / 2, y - h / 2, z, 0, 0, 1), -o, -o), b = K.rawUV(K.v(x + w / 2, y - h / 2, z, 0, 0, 1), 1 - o, -o);
  const c = K.rawUV(K.v(x + w / 2, y + h / 2, z, 0, 0, 1), 1 - o, 1 - o), d = K.rawUV(K.v(x - w / 2, y + h / 2, z, 0, 0, 1), -o, 1 - o);
  K.quad(a, b, c, d); return K;
}
/** Painted R decal on a transparent-cut quad. */
export function emblemCard(K, x, y, z, h, c = 0xe0283a, fx = 0) { S(K, c, PAT.emblem, fx); return card(K, x, y, z, h * 1.1, h * 1.1); }

/** Prism standing on y0: outline [[x,z]] extruded upward. */
export function prism(K, pts, y0, y1, o = {}) {
  // extrude works in XY along Z; map (x, y, z) -> (x, z, -y)
  K.push(0, 0, 0, 0, -HP);
  K.extrude(pts.map(([x, z]) => [x, -z]), y0, y1, { back: false, ...o });
  K.pop(); return K;
}

/** Horizontal ring. */
export function hoop(K, x, y, z, R, r, n = 16, rs = 5) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, n, rs); K.pop(); return K; }

/** Disc facing +Z. */
export function disc(K, x, y, z, r, d = 0.05, n = 16, b = 0.01) { K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r, r, d, n, { b }); K.pop(); return K; }

// ---------------------------------------------------------------- baked light
/**
 * Colored light pools baked into a top-down map. lights: [{x,y,z,r,c,i}].
 * spot: [inner, outer, floor] dims the key light away from the court.
 */
export function lightField(lights = [], { half = 56, spot = [10, 30, 1], top = [12, 26, 1], gain = 1, spread = 7 } = {}) {
  const N = 128, data = new Uint16Array(N * N * 4), acc = new Float32Array(N * N * 5);
  for (const L of lights) {
    const c = rgb(L.c), k = (L.i ?? 1) * gain, r = L.r;
    const i0 = Math.max(0, Math.floor(((L.x - r) / half * 0.5 + 0.5) * N)), i1 = Math.min(N - 1, Math.ceil(((L.x + r) / half * 0.5 + 0.5) * N));
    const j0 = Math.max(0, Math.floor(((L.z - r) / half * 0.5 + 0.5) * N)), j1 = Math.min(N - 1, Math.ceil(((L.z + r) / half * 0.5 + 0.5) * N));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = ((i + 0.5) / N * 2 - 1) * half, z = ((j + 0.5) / N * 2 - 1) * half, d2 = ((x - L.x) ** 2 + (z - L.z) ** 2) / (r * r);
      if (d2 >= 1) continue;
      const v = (1 - d2) ** 2 * k, o = (j * N + i) * 5;
      acc[o] += c[0] * v; acc[o + 1] += c[1] * v; acc[o + 2] += c[2] * v; acc[o + 3] += L.y * v * v; acc[o + 4] += v * v;
    }
  }
  const h = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < N * N; i++) {
    const o = i * 5;
    data[i * 4] = h(acc[o]); data[i * 4 + 1] = h(acc[o + 1]); data[i * 4 + 2] = h(acc[o + 2]); data[i * 4 + 3] = h(acc[o + 4] > 0 ? acc[o + 3] / acc[o + 4] : 0);
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return {
    uDkL: { value: t }, uDkK: { value: new THREE.Vector2(0.5 / half, spread) },
    uDkSpot: { value: new THREE.Vector3(...spot) }, uDkTop: { value: new THREE.Vector3(...top) },
    uExcite: { value: 0 },
  };
}

export const LIGHT_GLSL = /* glsl */`
uniform sampler2D uDkL; uniform vec2 uDkK; uniform vec3 uDkSpot; uniform vec3 uDkTop; uniform float uExcite;
vec3 dkLight(vec3 w){
  vec4 f = textureLod(uDkL, w.xz*uDkK.x+.5, 0.);
  float dy = (w.y-f.a)/uDkK.y;
  return f.rgb*exp(-dy*dy)*(1.+uExcite*.5);
}
float dkKey(vec3 w){ return mix(1., uDkSpot.z, smoothstep(uDkSpot.x, uDkSpot.y, length(w.xz)))*mix(1., uDkTop.z, smoothstep(uDkTop.x, uDkTop.y, w.y)); }
// shared timing for warning beacons
float dkBeacon(float ph){ return uTime*3.2 + ph*6.2832; }
`;

// ---------------------------------------------------------------- material
/**
 * One material for all built geometry of an arena.
 * o.field: lightField() for enclosed scenes. o.env: [low, high] reflection tints.
 */
export function deckMat(key, o = {}) {
  const F = o.field;
  const env0 = o.env?.[0] ?? [0.05, 0.12, 0.25], env1 = o.env?.[1] ?? [0.55, 0.75, 1.0];
  const v3 = (a) => `vec3(${a.map(f3).join(',')})`;
  return toon({
    vertexColors: true, key: 'deck-' + key, soft: o.soft ?? 0.16, ramp: 0.02, amb: o.amb ?? 1.1, rim: o.rim ?? 0.12, shade: o.shade ?? 0xe8ecff,
    uniforms: { uSurf: { value: surfaceArray() }, ...(F || { uExcite: o.excite || { value: 0 } }) },
    vhead: 'attribute vec4 aS; varying vec4 vDk; varying vec2 vDkT; varying vec3 vDkN;',
    vert: /* glsl */`
      vDk = aS; vDkT = uv;
      vDkN = mat3(modelMatrix)*objectNormal;
      #ifdef USE_INSTANCING
      vDkN = mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal;
      #endif
      if (aS.y > 0.) {
        float ph = aS.w*6.283 + transformed.x*.6 + transformed.z*.45;
        float fl = sin(uTime*2.6 + ph - transformed.y*1.2)*.6 + sin(uTime*4.3 + ph*1.7 + transformed.y)*.3;
        transformed += vec3(uWind.x*(.6+fl*.6), .2*fl, uWind.y*(.6+fl*.6) + cos(uTime*2.1+ph)*.4)*aS.y*min(uWind.z,1.3);
      }`,
    fhead: /* glsl */`
      uniform highp sampler2DArray uSurf; varying vec4 vDk; varying vec2 vDkT; varying vec3 vDkN;
      ${EMBLEM_GLSL}
      ${F ? LIGHT_GLSL : 'uniform float uExcite; float dkBeacon(float ph){ return uTime*3.2 + ph*6.2832; }'}
      vec3 dkEmit = vec3(0.);
      const vec3 DK_E0 = ${v3(env0)}; const vec3 DK_E1 = ${v3(env1)};
    `,
    frag: /* glsl */`
      float pat = floor(vDk.x+.5);
      vec3 dN = normalize(vDkN); vec3 dA = abs(dN);
      vec2 wP = dA.y > .7 ? vHdW.xz : vec2(dot(vHdW.xz, normalize(vec2(-dN.z, dN.x)+1e-5)), vHdW.y);
      vec2 tP = vDkT;
      float aa = max(length(fwidth(tP))*.75, 1e-4), wa = max(length(fwidth(wP))*.75, 1e-4);
      vec3 alb = diffuseColor.rgb;
      float macro = texture2D(uNoise, wP*.05).r;
      if (pat < 15.5) {
        alb *= texture(uSurf, vec3(tP, pat)).rgb*1.25*(.94+macro*.12);
      } else if (pat == 16.) { // riveted steel panels
        vec2 sz = vec2(3., 2.); vec2 g = wP/sz; g.x += mod(floor(g.y),2.)*.5;
        vec2 id = floor(g), f = fract(g); float h = hdHash(mod(id,251.));
        vec2 e = min(f,1.-f)*sz; float ed = min(e.x,e.y);
        float fade = 1.-smoothstep(.08,.4,wa);
        alb *= 1.+(h-.5)*.22*fade;
        alb *= .9+.2*texture2D(uNoise, vec2(wP.x*.4, wP.y*.05)+h).g;
        alb *= mix(1., .55, (1.-dkAA(.025, ed, wa))*fade);
        alb *= 1.+.18*dkBand(ed,.04,.09,wa)*fade;
        vec2 rv = (fract(wP/.5)-.5)*.5;
        float rivet = (1.-dkAA(.035, length(rv), wa))*step(ed,.2)*step(.1,ed)*(1.-smoothstep(.02,.06,wa));
        alb *= 1.-rivet*.35;
      } else if (pat == 17.) { // hazard stripes
        float s = (wP.x+wP.y)*1.4; float f = abs(fract(s)-.5);
        float m = mix(dkAA(.25,f,wa*1.4), .5, smoothstep(.15,.5,wa));
        alb = mix(vec3(.025,.025,.035), alb, m)*(.9+.2*macro);
      } else if (pat == 18.) { // corrugated sheet
        float f = fract(wP.x*2.5); float fade = 1.-smoothstep(.06,.25,wa);
        float r = smoothstep(.1,.3,f)*(1.-smoothstep(.55,.75,f));
        alb *= mix(1., .72+.4*r, fade)*(.9+.2*texture2D(uNoise, vec2(wP.x*.3,wP.y*.04)).r);
      } else if (pat == 19.) { // louvres
        float f = fract(wP.y*4.); float fade = 1.-smoothstep(.04,.16,wa);
        alb *= mix(.7, mix(.3,1.15,smoothstep(.3,.5,f)), fade);
      } else if (pat == 20.) { // emblem decal
        float d = dkR(tP*1.1);
        if (d > 0.) discard;
      } else if (pat == 21.) { // monitor
        vec2 q = tP; float sd = vDk.w*37.;
        vec3 c = alb*.12;
        vec2 gq = abs(fract(q*vec2(12.,8.))-.5);
        c += alb*.10*step(.46,max(gq.x,gq.y));
        float kind = mod(floor(sd),3.);
        if (kind < .5) {
          float b = floor(q.x*10.); float hb = .2+.6*hdHash(vec2(b,sd))*(.75+.25*sin(uTime*1.5+b*2.+sd));
          c += alb*step(q.y,hb)*step(.15,fract(q.x*10.))*step(fract(q.x*10.),.85)*(.5+.6*q.y);
        } else if (kind < 1.5) {
          float y = .5+.25*sin(q.x*9.+uTime*2.+sd)*sin(q.x*3.1-uTime*.7+sd);
          c += alb*(1.-smoothstep(.01,.04,abs(q.y-y)))*1.6 + alb*.25*step(q.y,y)*q.y;
        } else {
          vec2 r = (q-.5)*vec2(1.6,1.); float l = length(r), an = atan(r.y,r.x);
          float sw = fract((an-uTime*1.8+sd)/6.2832);
          c += alb*(pow(sw,4.)*.9*step(l,.42) + (1.-smoothstep(.005,.02,abs(fract(l*7.)-.5)-.44))*step(l,.43)*.6);
        }
        c *= .85+.15*sin(q.y*120.);
        dkEmit = c*1.5; alb = vec3(0.);
      } else if (pat == 23.) { // awning stripes
        float f = abs(fract(tP.x*1.6)-.5);
        alb = mix(vec3(.92,.9,.84), alb, dkAA(.25,f,aa*1.6));
      } else if (pat == 24.) { // poured concrete
        vec2 sz = vec2(4.,3.); vec2 g = wP/sz; vec2 f = fract(g); vec2 e = min(f,1.-f)*sz;
        float n = texture2D(uNoise, wP*.11).r, n2 = texture2D(uNoise, vec2(wP.x*.5,wP.y*.06)).g;
        alb *= (.82+.3*n)*(.9+.2*n2)*(1.-.3*(1.-dkAA(.03,min(e.x,e.y),wa)));
      } else if (pat == 25.) { // running chevrons
        float s = fract(tP.x*1.2 + abs(fract(tP.y)-.5)*.9 - uTime*1.2);
        dkEmit = alb*(.15+1.8*dkAA(.55,s,.04)); alb = vec3(.02);
      } else if (pat == 26.) { // hull plating
        vec2 sz = vec2(5.,1.6); vec2 g = wP/sz; g.x += mod(floor(g.y),2.)*.5; vec2 f = fract(g); vec2 e = min(f,1.-f)*sz;
        float fade = 1.-smoothstep(.05,.3,wa);
        alb *= 1.-.12*(1.-dkAA(.02,min(e.x,e.y),wa))*fade + (hdHash(mod(floor(g),211.))-.5)*.05;
      } else if (pat == 27.) { // server rack lights
        vec2 g = wP*vec2(7.,9.); vec2 id = floor(g), f = fract(g);
        float h = hdHash(mod(id,251.));
        float on = step(.55,h)*step(.35,fract(h*13.+uTime*(.3+h)));
        float dot_ = step(.25,f.x)*step(f.x,.75)*step(.3,f.y)*step(f.y,.7);
        vec3 lc = h > .9 ? vec3(1.,.7,.2) : h > .8 ? vec3(.3,1.,.6) : vec3(1.,.15,.15);
        dkEmit = mix(lc*on*dot_*2.2, vec3(.25,.05,.05), smoothstep(.04,.12,wa));
        alb *= .8+.3*step(.15,f.y);
      }
      diffuseColor.rgb = alb;
    `,
    outc: /* glsl */`
      float fx = floor(vDk.z+.5);
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float nv = max(dot(Nw,Vw),0.);
      vec3 Rw = reflect(-Vw, Nw);
      vec3 base = diffuseColor.rgb;
      float ph = vDk.w;
      ${F ? `vec3 dkL = dkLight(vHdW);
      outgoingLight = outgoingLight*dkKey(vHdW) + base*dkL*(.75+.25*Nw.y);` : 'vec3 dkL = vec3(0.);'}
      if (fx == 1.) {
        vec3 H = normalize(Vw+uSunDir);
        outgoingLight += uSunCol*smoothstep(.955,.975,dot(Nw,H))*.3*hdShadow;
        float fr = (1.-nv)*(1.-nv);
        outgoingLight += mix(DK_E0, DK_E1, smoothstep(-.2,.5,Rw.y))*fr*.28 + dkL*fr*.3;
      } else if (fx == 15.) {
        float g = clamp(Rw.y*.8+.45, 0., 1.);
        vec3 c = mix(DK_E0, DK_E1, g*g);
        float st = fract((wP.x + wP.y*1.4)*.21 + (Vw.x+Vw.z)*.3);
        c += (step(.5,st)*step(st,.62) + step(.68,st)*step(st,.72))*vec3(.10,.13,.17);
        outgoingLight = c*mix(vec3(1.), base*1.6, .4)*(.8+.3*hdLit);
      } else if (fx == 6.) {
        float st = fract((wP.x + wP.y*1.4)*.21 + (Vw.x+Vw.z)*.3);
        outgoingLight = base*(.75+.5*nv) + step(.5,st)*step(st,.6)*.1;
      } else if (fx == 3.) {
        outgoingLight = base*(1.3+1.2*nv*nv)*(1.+uExcite*.6);
      } else if (fx == 5.) {
        outgoingLight += base*uSunCol*.14*hdShadow;
      } else if (fx == 7. || fx == 8.) {
        float env = smoothstep(-.35,.6,Rw.y)*.6 + .4*smoothstep(.25,.5,sin(Rw.x*5.+Rw.y*8.+Rw.z*3.)*.5+.5);
        vec3 m = fx == 7. ? mix(vec3(.40,.19,.05), vec3(1.3,.88,.34), env) : mix(base*.25, base*1.5+.1, env);
        outgoingLight = mix(outgoingLight, m*(${F ? '.55' : '.6+.45*hdShadow'}) + dkL*base, .65);
        outgoingLight += uSunCol*smoothstep(.95,.98,dot(Rw,uSunDir))*.7*hdShadow;
      } else if (fx == 9.) {
        float p = .5+.5*sin(uTime*3.4+ph*6.283);
        outgoingLight = base*(.5+1.9*p*p+uExcite*1.5);
      } else if (fx == 10.) {
        float p = step(.5, fract(uTime*.9+ph));
        outgoingLight = base*(.25+2.4*p);
      } else if (fx == 11.) {
        float p = fract(ph - uTime*.8);
        outgoingLight = base*(.3+2.4*smoothstep(.55,1.,p)+uExcite);
      } else if (fx == 12.) {
        outgoingLight = base*(1.+uExcite*.4);
      } else if (fx == 13.) {
        float sh = smoothstep(.0,.08, abs(fract((vHdW.x+vHdW.y)*.06 - uTime*.12)-.5));
        outgoingLight = base*(1.1+.9*nv+.12*sin(uTime*2.)+uExcite*.8) + (1.-sh)*vec3(.6,.3,.25);
      } else if (fx == 14.) {
        float a = dkBeacon(ph);
        float k = abs(dot(normalize(Nw.xz+1e-4), vec2(cos(a),sin(a))));
        outgoingLight = base*(.6+3.5*pow(k,6.)+uExcite);
      } else if (fx == 16.) {
        float n = texture2D(uNoise, vec2(wP.x*.25, wP.y*.12-uTime*.05)+ph).r;
        vec2 bq = vec2(wP.x*2.2, wP.y*1.2-uTime*(.8+ph*.3));
        vec2 bid = floor(bq); vec2 bf = fract(bq)-.5; float bh = hdHash(mod(bid,97.)+ph*9.);
        float bub = (1.-smoothstep(.06,.12,length((bf-vec2((bh-.5)*.5,0.))*vec2(1.,1.8))))*step(.6,bh);
        outgoingLight = base*(.35+.9*nv*nv)*(.75+.5*n) + base*(1.-nv)*.5 + bub*base*1.5;
      }
      outgoingLight += dkEmit*(1.+uExcite*.5);
    `,
  });
}

export function mesh(K, mat, { cast = true, receive = true, name = 'deck-kit', still = true } = {}) {
  const m = new THREE.Mesh(K.geometry(), mat);
  m.castShadow = cast; m.receiveShadow = receive; m.name = name;
  if (still) m.matrixAutoUpdate = false;
  K.release();
  return m;
}

/** Instanced copies of one kit model. list: [{x,y,z,ry,s,c}] */
export function instances(K, mat, list, { cast = true, receive = true, name = 'deck-inst' } = {}) {
  const m = new THREE.InstancedMesh(K.geometry(), mat, list.length);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  list.forEach((it, i) => {
    const k = it.s ?? 1;
    if (Array.isArray(k)) s.set(...k); else s.setScalar(k);
    m.setMatrixAt(i, M.compose(p.set(it.x, it.y ?? 0, it.z), q.setFromAxisAngle(up, it.ry || 0), s));
    if (it.c !== undefined) m.setColorAt(i, c.set(it.c));
  });
  m.computeBoundingSphere(); m.castShadow = cast; m.receiveShadow = receive; m.name = name;
  return m;
}

// ---------------------------------------------------------------- signs
let fonts;
function loadFonts() {
  if (fonts) return fonts;
  if (typeof document === 'undefined' || !document.fonts || !window.FontFace) return (fonts = Promise.resolve());
  const list = [['Deck Logo', 'lilita-one-latin-400-normal', '400', 'normal'], ['Deck Punch', 'barlow-condensed-latin-800-italic', '800', 'italic'], ['Deck Serif', 'cormorant-garamond-latin-wght-normal', '300 700', 'normal']];
  fonts = Promise.all(list.map(([fam, file, weight, style]) => { const f = new FontFace(fam, `url(${import.meta.env.BASE_URL}hd/fonts/${file}.woff2) format('woff2')`, { weight, style }); document.fonts.add(f); return f.load().catch(() => null); }));
  fonts.then(() => { fonts.done = true; });
  return fonts;
}
export const FONT = { logo: '"Deck Logo","Arial Rounded MT Bold","Trebuchet MS",sans-serif', punch: '"Deck Punch","Arial Narrow","DejaVu Sans Condensed",sans-serif', serif: '"Deck Serif",Georgia,"DejaVu Serif",serif' };

/** Fit text inside maxW. */
export function text(g, str, x, y, size, maxW, { font = FONT.logo, fill = '#fff', stroke, lw = 0, style = '', spacing = 0 } = {}) {
  const set = (s) => { g.font = `${style} ${s}px ${font}`; if ('letterSpacing' in g) g.letterSpacing = `${spacing * s}px`; };
  set(size); const w = g.measureText(str).width; if (w > maxW) set(size * maxW / w);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.strokeText(str, x, y); }
  g.fillStyle = fill; g.fillText(str, x, y);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
}

/** A small atlas of painted signs, all drawn in one call. */
export class Signs {
  constructor(W = 1024, H = 1024) {
    loadFonts();
    this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.g = this.c.getContext('2d');
    this.W = W; this.H = H; this.y = 0; this.items = []; this.K = new Kit(5);
  }
  add(w, h, fn) {
    const y = this.y + 4; this.y += h + 8;
    const it = { y, w, h, fn }; this.items.push(it); this.draw(it);
    return [2 / this.W, 1 - (y + h - 2) / this.H, (w - 2) / this.W, 1 - (y + 2) / this.H];
  }
  draw({ y, w, h, fn }) { const g = this.g; g.save(); g.beginPath(); g.rect(0, y, w, h); g.clip(); g.translate(0, y); g.clearRect(0, 0, w, h); fn(g, w, h); g.restore(); }
  /** Place a sign in the frame of kit K. k scales its brightness. */
  put(K, r, x, y, z, w, h, k = 1) {
    const T = this.K; T.M.copy(K.M); T.NM.copy(K.NM); T.k = k;
    const [u0, v0, u1, v1] = r;
    const a = T.rawUV(T.v(x - w / 2, y - h / 2, z, 0, 0, 1), u0, v0), b = T.rawUV(T.v(x + w / 2, y - h / 2, z, 0, 0, 1), u1, v0);
    const c = T.rawUV(T.v(x + w / 2, y + h / 2, z, 0, 0, 1), u1, v1), d = T.rawUV(T.v(x - w / 2, y + h / 2, z, 0, 0, 1), u0, v1);
    T.quad(a, b, c, d);
  }
  build(lift = 0.8) {
    const t = canvasTexture(this.c); t.anisotropy = 4;
    if (!fonts.done) fonts.then(() => { for (const it of this.items) this.draw(it); t.needsUpdate = true; });
    const mat = toon({ map: t, vertexColors: true, key: 'deck-sign' + lift, alphaTest: 0.4, soft: 0.2, outc: `outgoingLight = max(outgoingLight, diffuseColor.rgb*${f3(lift)});` });
    return mesh(this.K, mat, { cast: false, receive: false, name: 'deck-signs' });
  }
}

/** Excitement that rises on big hits and cheers, then settles. */
export function excitement(A, u) {
  let ex = 0;
  A.cheer = (v = 1) => { ex = Math.max(ex, clamp(v, 0, 1.5)); };
  return (dt) => {
    if (U.uWave.value.w > 0 || POST.impact > 0.2 || U.uDim.value > 0.45) ex = Math.max(ex, 0.7);
    ex = damp(ex, 0, 0.55, dt);
    u.value = damp(u.value, Math.min(1, ex), 5, dt);
  };
}
