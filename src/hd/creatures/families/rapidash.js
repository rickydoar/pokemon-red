// Shared helpers for Ponyta, Rapidash, Exeggcute and Exeggutor: living fire, a horse rig,
// egg-shaped heads with their own faces, and the creature wrapper that ties them together.
import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { shader, QUALITY } from '../../shared.js';
import { clamp, lerp, smooth, damp, rng } from '../../../core.js';
import { V, arr, f, v2, v3, curve, keys, faceFrame, Surfaces, frames, chainW, Spring, Motion, turn, rot, rootXf, Limb, ground, pivotAbout, action, stance } from './oddish.js';

export { clip, clamp, smooth, V, arr, f, v2, v3, curve, frames, chainW, Spring, turn, rot, Limb, ground, pivotAbout, action, stance };

export const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);

// ---------- wrapper ----------
function merge(geo, X) {
  const n0 = geo.attributes.position.count;
  const cat = (name, add, size, norm) => {
    const a = geo.attributes[name].array, b = new a.constructor(a.length + add.length); b.set(a); b.set(add, a.length);
    geo.setAttribute(name, new THREE.BufferAttribute(b, size, norm));
  };
  cat('position', X.pos, 3); cat('normal', X.nor, 3); cat('aAux', X.aux, 4, true); cat('aP0', X.p0, 4, true); cat('aP1', X.p1, 4, true);
  cat('skinIndex', X.si, 4); cat('skinWeight', X.sw, 4, true);
  const i0 = geo.index.array, idx = new Uint16Array(i0.length + X.idx.length); idx.set(i0);
  for (let i = 0; i < X.idx.length; i++) idx[i0.length + i] = X.idx[i] + n0;
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingBox(); geo.computeBoundingSphere(); geo.userData.merged = true;
}

/**
 * creature() with custom surfaces, a per-instance rig and optional living fire.
 * def.surfaces(X, S), def.rig(ctx) -> { pose(ctx), post(ctx) }, def.fire = { plumes, pal, shinyPal, embers, glows }.
 * def.iris / def.shinyIris color custom eyes.
 * def.code(S) -> { head, frag, face } builds GLSL once the sculpt exists.
 */
export function mon(def) {
  let code = null, fireGeo = null;
  const get = () => (code ||= def.code(m.sculpt()));
  const kdef = {
    ...def,
    attach(ctx) {
      const geo = ctx.mesh.geometry;
      if (def.surfaces) {
        if (!geo.userData.merged) { const X = new Surfaces(m.sculpt()); def.surfaces(X, m.sculpt()); merge(geo, X); }
        ctx.mesh.boundingBox.copy(geo.boundingBox); ctx.mesh.boundingSphere.copy(geo.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.6;
      }
      const E = { ...def.iris, ...(ctx.shiny ? def.shinyIris : null) }, u = ctx.u;
      if (E.color !== undefined) { u.uIris.value.set(E.color); u.uIris2.value.set(E.color2 ?? E.color); u.uIris3.value.set(E.color3 ?? E.color); }
      if (ctx.shiny && def.shinyGlow) u.uGlowC.value.set(def.shinyGlow);
      ctx.motion = new Motion();
      ctx.rig = def.rig ? def.rig(ctx) : {};
      let fire = null;
      if (def.fire) { fireGeo ||= buildFire(def.fire, m.sculpt()); fire = makeFire(ctx, def.fire, fireGeo); }
      return {
        update(dt, c) { c.rig.post?.(c); fire?.update(dt, c); },
        dispose() { fire?.dispose(); },
      };
    },
    anim: { ...def.anim, pose: (ctx) => { ctx.vel = ctx.motion.step(ctx.o, ctx.dt); ctx.rig.pose?.(ctx); } },
  };
  Object.defineProperties(kdef, {
    glslHead: { get: () => get().head || '' },
    glsl: { get: () => get().frag || '' },
    glslFace: { get: () => get().face || '' },
  });
  const m = creature(kdef);
  return m;
}

// ---------- living fire ----------
// Every plume is a spine skinned to the body. The vertex shader unfolds each spine into a
// camera-facing strip, sends waves down it and drags it behind motion; the fragment shader
// cuts licking tongues out of the strip and paints cel bands of heat. At rest the strip lies
// in the plume's own plane, so bounds and substitute materials still see the flames.

export const FIRE = [[1.05, 0.07, 0.01], [1.35, 0.27, 0.01], [1.6, 0.72, 0.03], [1.9, 1.3, 0.25]];
export const FIRE_BLUE = [[0.03, 0.1, 0.85], [0.06, 0.32, 1.3], [0.18, 0.75, 1.6], [0.6, 1.35, 1.9]];
export const FIRE_SILVER = [[0.13, 0.13, 0.2], [0.3, 0.3, 0.4], [0.62, 0.62, 0.76], [1.15, 1.15, 1.35]];

/**
 * Plume: { pts, r: radii per point, w: bone | (t) => [[bone, w]..], licks, lickLen, lickDir, spread, heat, amp, rough, grow }
 * `licks` side tongues branch off the main body toward `lickDir`.
 */
function buildFire(F, S) {
  const pos = [], nor = [], cen = [], root = [], tan = [], dat = [], dat2 = [], dat3 = [], si = [], sw = [], idx = [];
  const R = rng(F.seed || 5), anchors = [];
  const bi = (n) => S.idx(n);
  const weights = (w, t) => (typeof w === 'string' ? [[w, 1]] : w(t));
  const tongue = (c, rad, o) => {
    const len = c.getLength(), nv = clamp(Math.round(len / 0.025), 6, 18);
    const Fr = frames(c, nv, [1, 0.01, 0.02]);
    const base = pos.length / 3, seed = R() * 10, r0 = o.root || Fr[0].C;
    let rmax = 0; for (let j = 0; j <= 10; j++) rmax = Math.max(rmax, rad(j / 10));
    // the strip runs past both ends: a round cap at the root, room for wisps past the tip
    const pre = Math.min(0.5, (rad(0) * 1.1) / len), ext = 0.25;
    for (let j = 0; j <= nv; j++) {
      const t = j === 0 ? -pre : ((j - 1) / (nv - 1)) * (1 + ext), tc = clamp(t, 0, 1);
      const C = c.getPointAt(tc), T = c.getTangentAt(clamp(tc, 0.001, 0.999));
      if (t !== tc) C.addScaledVector(T, (t - tc) * len);
      const Sd = Fr[Math.round(tc * nv)].S;
      const r = t >= 1 ? 0 : Math.max(0, rad(tc));
      const ws = weights(o.w, tc).filter((x) => x[1] > 0.001).slice(0, 2), tot = ws.reduce((s, x) => s + x[1], 0);
      const g = o.g0 + (o.g1 - o.g0) * tc;
      for (const u of [-1, 0, 1]) {
        const rr = t < 0 ? 0 : r; pos.push(C.x + Sd.x * u * rr, C.y + Sd.y * u * rr, C.z + Sd.z * u * rr); nor.push(1, 0, 0);
        cen.push(C.x, C.y, C.z); root.push(r0.x, r0.y, r0.z); tan.push(T.x, T.y, T.z);
        dat.push(t, seed, (o.flow || 0) + t * len, u);
        dat2.push(r, rmax, o.heat || 0, g);
        dat3.push(o.amp ?? 1, o.rough ?? 1, o.grow ?? 1, len);
        si.push(bi(ws[0][0]), ws[1] ? bi(ws[1][0]) : 0, 0, 0); sw.push(ws[0][1] / tot, ws[1] ? ws[1][1] / tot : 0, 0, 0);
      }
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < 2; i++) { const a = base + j * 3 + i, b = a + 1, c2 = a + 4, d = a + 3; idx.push(a, b, c2, a, c2, d); }
  };

  for (const P of F.plumes) {
    const c = curve(P.pts), len = c.getLength(), r0 = P.root ? V(P.root) : c.getPointAt(0);
    const rad = (t) => Math.max(0, keys(P.r, t));
    const g0 = P.g0 || 0;
    tongue(c, rad, { ...P, g0, g1: 1, root: r0 });
    const n = P.licks || 0;
    for (let i = 0; i < n; i++) {
      const t = lerp(P.lickFrom ?? 0.15, P.lickTo ?? 0.8, (i + 0.3 + R() * 0.4) / n);
      const C = c.getPointAt(t), T = c.getTangentAt(t), r = rad(t);
      const side = (i % 2 ? 1 : -1) * (P.spread ?? 0.5) * (0.6 + R() * 0.6);
      const D = V(P.lickAlt && i % 3 === 2 ? P.lickAlt : P.lickDir || [0, 1, -0.4]).add(new THREE.Vector3(side, (R() - 0.5) * 0.3, (R() - 0.5) * 0.3)).normalize();
      const L = (P.lickLen || 0.1) * (0.75 + R() * 0.5) * (1 - t * 0.3);
      const a = C.clone().addScaledVector(D, r * 0.2);
      const b = a.clone().addScaledVector(D, L * 0.5 + r * 0.4).addScaledVector(T, L * 0.3);
      const e = b.clone().addScaledVector(D, L * 0.3).addScaledVector(T, L * (P.lickFollow ?? 0.5)).add(new THREE.Vector3(0, L * 0.2, 0));
      const lr = Math.min(r * 0.8, L * 0.36) * (P.lickW || 1);
      const g = g0 + (1 - g0) * t;
      tongue(curve([a, b, e]), (u) => lr * Math.pow(1 - u, 0.8) * (0.8 + 0.4 * Math.sin(Math.min(1, u * 2) * 1.6)), {
        w: () => weights(P.w, t), heat: (P.heat || 0) - 0.1 - t * 0.3, amp: (P.amp ?? 1) * 1.2, rough: 0.8,
        g0: g, g1: Math.min(1.1, g + 0.25), root: r0, flow: t * len, grow: P.grow,
      });
    }
    if (P.ember !== false) anchors.push({ p: c.getPointAt(0.6), w: weights(P.w, 0.6)[0][0] });
  }
  const geo = new THREE.BufferGeometry();
  const A = (n, a, s) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
  A('position', pos, 3); A('normal', nor, 3); A('aC', cen, 3); A('aRoot', root, 3); A('aTan', tan, 3); A('aF', dat, 4); A('aG', dat2, 4); A('aH', dat3, 4); A('skinWeight', sw, 4);
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setIndex(idx); geo.computeBoundingBox(); geo.computeBoundingSphere();

  // embers and glow share one transparent mesh
  const ep = [], ec = [], es = [], esi = [], esw = [], ei = [];
  const quad = (p, bone, s) => {
    const b = ep.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ep.push(p.x, p.y, p.z); ec.push(x, y); es.push(...s); esi.push(bi(bone), 0, 0, 0); esw.push(1, 0, 0, 0); }
    ei.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  for (const [p, bone, size] of F.glows || []) quad(V(p), bone, [size, R(), 0, -1]);
  const ne = Math.round((F.embers || 24) * clamp(QUALITY.k, 0.5, 1.2));
  for (let i = 0; i < ne && anchors.length; i++) { const a = anchors[i % anchors.length]; quad(a.p, a.w, [R(), R(), R(), i / ne]); }
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3));
  eg.setAttribute('aCorner', new THREE.Float32BufferAttribute(ec, 2));
  eg.setAttribute('aSeed', new THREE.Float32BufferAttribute(es, 4));
  eg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(esi, 4));
  eg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(esw, 4));
  eg.setIndex(ei); eg.boundingBox = geo.boundingBox.clone(); eg.boundingSphere = geo.boundingSphere.clone();
  return { geo, eg };
}

const FIRE_U = /* glsl */`
uniform vec4 uF;     // time, size, flare, flow phase
uniform vec3 uBend;  // world-space lag per unit of model scale
uniform vec4 uFlash;
uniform vec3 uC0, uC1, uC2, uC3;
`;
const FIRE_OUT = /* glsl */`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

const fireVS = FIRE_U + /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec3 aC; attribute vec3 aRoot; attribute vec3 aTan; attribute vec4 aF; attribute vec4 aG; attribute vec4 aH;
varying vec4 vF; varying vec4 vG; varying vec3 vW; varying vec2 vH; varying vec3 vP;
void main(){
  #include <skinbase_vertex>
  mat4 sk = bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY) * bindMatrix;
  float t = aF.x, sd = aF.y, fl = aF.z, u = aF.w, g = aG.w;
  float tm = uF.w, flare = min(uF.z, 1.5), amp = aH.x * (1. + flare * .35), len = aH.w;
  float tc = min(t, 1.);
  vec3 T = normalize(aTan);
  vec3 S1 = normalize(cross(T, vec3(.31, .17, .93)));
  vec3 S2 = cross(T, S1);
  float k = tc * tc * .6 + tc * .4;
  float sw = min(len, .4) * .09 * amp * k;
  vec3 sway = (S1 * (sin(fl * 14. - tm * 8. + sd * 6.) * .7 + sin(fl * 25. - tm * 13. + sd * 3.1) * .3) + S2 * sin(fl * 12. - tm * 7. + sd * 4.3) * .8) * sw;
  float size = uF.y;
  float grow = mix(1., size * (1. + flare * .14), aH.z);
  float flick = 1. + .07 * amp * sin(tm * (4. + fract(sd * 1.7) * 3.) + sd * 9.);
  vec3 rel = (aC - aRoot) * mix(1., grow * flick, smoothstep(0., .5, g));
  vec3 C = (sk * vec4(aRoot + rel + sway, 1.)).xyz;
  vec4 w = modelMatrix * vec4(C, 1.);
  float sc = length(modelMatrix[1].xyz);
  w.xyz += uBend * sc * g * g * (.4 + .6 * aH.z);
  vec3 Tw = normalize(mat3(modelMatrix) * (mat3(sk) * T));
  vec3 Vd = normalize(cameraPosition - w.xyz);
  vec3 side = cross(Tw, Vd);
  float sl = length(side);
  // keep +u on the upper side so the hot edge stays on top
  vec3 ref = normalize(mat3(modelMatrix) * vec3(0., .8, .6));
  vec3 fb = normalize(cross(Vd, vec3(0., 1., 0.)) + vec3(1e-4, 0., 0.));
  side = normalize(side + fb * .08 * (1. - sl));
  float up = dot(side, ref);
  float rs = mix(1., (.6 + .4 * size) * (1. + flare * .15), aH.z);
  float r = aG.x * rs, rm = aG.y * rs;
  float half_ = r * 1.45 + rm * .6;
  w.xyz += side * u * half_ * sc;
  // bulge toward the camera so the strip sits in front of what it grows from
  w.xyz += Vd * (rm * .5 * smoothstep(-.1, .35, t) + (1. - abs(u)) * rm * .4) * sc;
  vP = aC + (inverse(mat3(modelMatrix)) * side) * u * half_;
  vF = vec4(t, sd, fl, u * half_);
  vG = vec4(r, rm, aG.z, up);
  vH = vec2(aH.y, len);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const fireFS = FIRE_U + /* glsl */`
varying vec4 vF; varying vec4 vG; varying vec3 vW; varying vec2 vH; varying vec3 vP;
float band(float x, float e){ float w = clamp(fwidth(x), .002, .1); return smoothstep(e - w, e + w, x); }
float nz(vec2 p){ return texture2D(uNoise, p).r; }
// A row of tongues leaning downstream: 0..1 height of the lick at this point.
float teeth(float s, float x, float sd){
  float q = s - x * .9;
  float i = floor(q), f = fract(q);
  float h = .45 + .55 * hdHash(vec2(i, sd));
  // long ramp up, sharp fall: the tip points downstream
  float prof = f < .8 ? pow(f / .8, 1.6) : 1. - (f - .8) / .2;
  return prof * h;
}
void main(){
  float t = vF.x, sd = vF.y, s = vF.z, x = vF.w;
  float r = vG.x, rm = max(vG.y, 1e-4), tm = uF.w, rough = vH.x;
  float up = clamp(vG.w * 3., -1., 1.);
  float X = x / rm;                       // across, in plume radii
  float freq = 1. / max(rm * 2.4, .06);
  float flow = s * freq - tm * 1.8;
  float n1 = nz(vec2(X * .08 + sd * .37, s * freq * .12 - tm * .25));
  float n2 = texture2D(uNoise, vec2(X * .1 - sd * .21, s * freq * .2 - tm * .45)).g;
  float wob = (sin(s * freq * 2. - tm * 6. + sd * 5.) * .16 + (n1 - .5) * .6) * smoothstep(0., .6, t) * rough;
  float Xw = X - wob;
  float sgn = Xw < 0. ? -1. : 1.;
  float ax = abs(Xw);
  float R = r / rm;
  float on = smoothstep(.05, .3, t) * (1. - smoothstep(.8, 1., t));
  float th = teeth(flow * .7 + sgn * .37, ax, floor(sd * 10.) + sgn);
  float th2 = teeth(flow * 1.3 + sgn * .71 + 3., ax * 1.2, floor(sd * 10.) + sgn + 7.);
  float lick = (th * .5 + th2 * .18) * rough * on * (.4 + .6 * R);
  float body = R * (.85 + (n2 - .5) * .35 * rough * on) + lick;
  // detached wisps past the tip
  float wt = clamp((t - .85) / .4, 0., 1.);
  float wisp = (nz(vec2(Xw * .25 + sd, s * freq * .3 - tm * .8)) - .6) * 2.5 * sin(wt * 3.14159) - ax * .6 - .1;
  float d = t < 1. ? body - ax : -1.;
  if (t < 0.) d = body - length(vec2(ax, t * vH.y / rm));
  if (rough > .5) d = max(d, wisp);
  if (d < 0.) discard;

  // heat: hottest inside and near the root, with the upper edge running hotter.
  // Part of the pattern is shared in model space so overlapping tongues read as one fire.
  float inner = clamp((R * 1.05 + lick * .4 - ax) / max(R, .3), 0., 1.2);
  vec2 sp = vec2(vP.z + vP.x * .7, vP.y);
  float shared_ = nz(vec2(sp.x * 1.6 + tm * .25, sp.y * 1.3 - tm * .45)) - .5;
  float streak = nz(vec2(Xw * .16 + sd * .53 + 4., s * freq * .14 - tm * .4)) - .5;
  float st2 = teeth(flow * .6 + sgn * .2 + 11., ax * .8, floor(sd * 10.) + 3.);
  float heat = inner * .55 + (1. - clamp(t, 0., 1.)) * .45 + vG.z + streak * .35 + shared_ * .45 + (st2 - .3) * .22 + Xw * up * .28 + min(uF.z, 1.) * .03;
  heat -= (1. - smoothstep(0., .08, d)) * .12;
  vec3 c = uC0;
  c = mix(c, uC1, band(heat, .36));
  c = mix(c, uC2, band(heat, .62));
  c = mix(c, uC3, band(heat, 1.0));
  c *= (.94 + .06 * sin(uF.x * 11. + sd * 3.)) * (1. + min(uF.z, 1.) * .08) * mix(.65, 1., clamp(uF.y, 0., 1.));
  c += uFlash.rgb * uFlash.a * .5;
  gl_FragColor = vec4(hdFog(c, vW), 1.);
  ${FIRE_OUT}
}`;

const emberVS = FIRE_U + /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec2 aCorner; attribute vec4 aSeed;
varying vec2 vQ; varying float vL; varying float vA; varying vec3 vW;
void main(){
  #include <skinbase_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.);
  float sc = length(modelMatrix[1].xyz), flare = min(uF.z, 1.5);
  vQ = aCorner;
  if (aSeed.w < 0.) {
    vL = -1.; vA = (.16 + flare * .12) * clamp(uF.y, 0., 1.2) * (.88 + .12 * sin(uF.x * 9. + aSeed.y * 20.));
    w.xyz += uBend * sc * .3;
    vec4 mv = viewMatrix * w; mv.xy += aCorner * aSeed.x * sc * (1. + flare * .3) * (.6 + .4 * uF.y); mv.z -= .08 * sc;
    vW = w.xyz; gl_Position = projectionMatrix * mv; return;
  }
  float ph = uF.x * (.6 + aSeed.x * .7) + aSeed.y * 7.;
  float l = fract(ph), cyc = floor(ph), ang = aSeed.z * 6.283 + cyc * 2.4;
  vec3 o = vec3(cos(ang) * .05 * (.4 + l), l * (.16 + .16 * aSeed.z), sin(ang) * .05 * (.4 + l) - l * .08);
  o.x += sin(l * 9. + aSeed.y * 20.) * .02 * l;
  w.xyz += (o + uBend * (.6 + l * 1.6)) * sc;
  float on = step(aSeed.w, .45 + flare * .55);
  float sz = (.004 + .004 * aSeed.x) * sin(l * 3.14159) * sc * on * (1. + flare * .5) * clamp(uF.y, 0., 1.);
  vec4 mv = viewMatrix * w; mv.xy += aCorner * vec2(sz, sz * 1.4);
  vL = l; vA = 1.; vW = w.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const emberFS = FIRE_U + /* glsl */`
varying vec2 vQ; varying float vL; varying float vA; varying vec3 vW;
void main(){
  float r = length(vQ); if (r > 1.) discard;
  vec3 c;
  if (vL < 0.) { float k = 1. - r; c = uC1 * k * k * k * vA; }
  else c = mix(uC2 * 1.5, uC0 * 1.4, vL) * (1. - smoothstep(.3, 1., r));
  gl_FragColor = vec4(c, 0.);
}`;

function makeFire(ctx, F, G) {
  const pal = (ctx.shiny && F.shinyPal) || F.pal || FIRE;
  const C = (c) => ({ value: new THREE.Color().setRGB(c[0], c[1], c[2]) });
  const u = { uF: { value: new THREE.Vector4(0, 1, 0, 0) }, uBend: { value: new THREE.Vector3() }, uFlash: ctx.u.uFlash, uC0: C(pal[0]), uC1: C(pal[1]), uC2: C(pal[2]), uC3: C(pal[3]) };
  const mat = shader({ uniforms: u, vertexShader: fireVS, fragmentShader: fireFS, side: THREE.DoubleSide });
  const emat = shader({ uniforms: u, vertexShader: emberVS, fragmentShader: emberFS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const add = (g, m) => {
    const s = new THREE.SkinnedMesh(g, m); s.bind(ctx.mesh.skeleton, ctx.mesh.bindMatrix);
    s.boundingBox = g.boundingBox.clone(); s.boundingSphere = g.boundingSphere.clone(); s.boundingSphere.radius *= 1.8;
    s.raycast = () => {}; ctx.pivot.add(s); return s;
  };
  add(G.geo, mat); const embers = add(G.eg, emat);
  embers.renderOrder = 6; embers.frustumCulled = false;
  const anchor = ctx.B.chest || ctx.bones[1];
  const prev = new THREE.Vector3(), w = new THREE.Vector3(), vel = new THREE.Vector3(), d = new THREE.Vector3(), tg = new THREE.Vector3(), bv = new THREE.Vector3(), back = new THREE.Vector3();
  const flare = new Spring(90, 10, 2);
  let have = false, life = 1, flow = Math.random() * 10;
  return {
    update(dt, c) {
      const o = c.o, obj = c.c.obj;
      anchor.updateWorldMatrix(true, false);
      w.setFromMatrixPosition(anchor.matrixWorld);
      const sc = Math.max(obj.matrixWorld.getMaxScaleOnAxis(), 1e-3);
      const dn = clamp(o.down, 0, 1);
      const want = Math.max(0, o.aux2 + o.glow * 0.8 + c.bat * 0.12 + c.mv * 0.15) * (1 - dn);
      if (dt > 0) {
        if (have) {
          d.subVectors(w, prev);
          if (d.length() > 2.5 * sc) { d.set(0, 0, 0); vel.set(0, 0, 0); }
          vel.lerp(d.divideScalar(dt), 1 - Math.exp(-12 * dt));
        }
        prev.copy(w); have = true;
        tg.copy(vel).multiplyScalar(-0.05 / sc); tg.y *= 0.5;
        back.set(0, 0, -1).transformDirection(obj.matrixWorld);
        tg.addScaledVector(back, c.mv * 0.07 + 0.012);
        tg.clampLength(0, 0.16);
        const n = Math.ceil(dt / 0.012), h = dt / n, B = u.uBend.value;
        for (let i = 0; i < n; i++) { bv.addScaledVector(d.subVectors(tg, B), 80 * h).multiplyScalar(Math.exp(-7 * h)); B.addScaledVector(bv, h); }
        life = damp(life, 1 - dn * 0.45 - o.hurt * 0.15, 6, dt);
        flare.step(want, dt);
        flow += dt * (0.8 + Math.max(0, flare.x) * 0.7 + c.mv * 0.4) * (1 - dn * 0.6);
      } else if (!have) { life = 1 - dn * 0.45; flare.x = want; }
      const fl = Math.max(0, flare.x);
      u.uF.value.set(c.t, life * (1 + Math.sin(c.t * 7.3) * 0.025 + Math.sin(c.t * 12.1) * 0.015), fl, flow);
    },
    dispose() { mat.dispose(); emat.dispose(); },
  };
}

// ---------- horse parts ----------
/** Hoof: a flared, slightly forward-leaning cap under the fetlock. */
export function hoof(X, at, r, h, bone) {
  const nu = 16, rows = [[0, 0], [0.8, 0], [0.97, 0.02], [1, 0.1], [0.97, 0.3], [0.9, 0.6], [0.84, 0.85], [0.8, 1], [0.6, 1.08], [0, 1.1]];
  X.grid(nu, rows.length - 1, (u, v, i, j) => {
    const [k, y] = rows[j], a = u * Math.PI * 2;
    const lean = (1 - Math.min(1, y)) * r * 0.28;
    const p = new THREE.Vector3(at[0] + Math.cos(a) * r * k * 0.95, y * h, at[2] - Math.sin(a) * r * k * 1.12 + lean);
    return { p, w: [[bone, 1]], tag: 0.25, d: [0, Math.min(1, y), 1, 1], ao: 0.75 + 0.25 * Math.min(1, y * 2) };
  }, { wrap: true });
}

/** Pointed, cupped ear. d: across, along, front. */
export function ear(X, a, b, { width, depth = 0.5, face, bend = [0, 0, 0], bone, parent = 'head', sharp = 1 }) {
  const A = V(a), B = V(b), M = A.clone().lerp(B, 0.5).add(V(bend));
  const c = new THREE.QuadraticBezierCurve3(A, M, B), nv = 12, nu = 14;
  const F = frames(c, nv, face);
  X.grid(nu, nv, (u, v, i, j) => {
    const { C, S, N } = F[j], an = u * Math.PI * 2, cu = Math.cos(an), sv = Math.sin(an);
    const prof = Math.max(0.02, Math.pow(Math.sin(Math.PI * (0.18 + 0.82 * Math.pow(v, 0.85))), sharp));
    const w = width * prof, th = w * depth;
    // the front is dished in
    const y = (sv > 0 ? th * 0.55 : th) * sv;
    const p = C.clone().addScaledVector(S, cu * w).addScaledVector(N, y);
    const k = smooth(0, 0.25, v);
    return { p, w: [[bone, k + 0.001], [parent, 1 - k]], tag: 0.5, d: [cu * 0.5 + 0.5, v, sv > 0.01 ? 1 : sv < -0.01 ? 0 : 0.5, 1], ao: 0.7 + 0.3 * smooth(0, 0.4, v) };
  }, { wrap: true });
}

/** Shared shading for hooves (uPal 1) and ears (inner uPal 2). */
export const HORSE_PARTS = /* glsl */`
  if (vAux.z > .1 && vAux.z < .37) {
    col = mix(uPal2[1], uPal[1], smoothstep(0., .9, vP0.y)); gSpec = .25;
  } else if (vAux.z > .37 && vAux.z < .62) {
    float eu = abs(vP0.x * 2. - 1.), ev = vP0.y, es = vP0.z * 2. - 1.;
    float iw = .66 * sin(3.14159 * clamp((ev - .08) / .8, 0., 1.) * .85 + .3);
    float inner = cFill(max(eu - iw, max(.1 - ev, ev - .86)) * .04) * step(.5, vP0.z);
    col = mix(col, mix(uPal2[2], uPal[2], smoothstep(.1, .8, ev)), inner);
  }`;

/** Eye and muzzle shading for the horses. E: { at, n, w, h, tilt, kind } M: { at, c, n } */
export function horseFace(E, M) {
  const Fr = faceFrame(E.n), s = Math.min(E.w, E.h);
  const eye = E.kind === 'fierce' ? /* glsl */`
      vec2 ee = e / er;
      // narrow wedge, pointed at the front
      float topE = mix(-.1, .75, smoothstep(-1.1, .5, ee.x)) - max(ee.x - .5, 0.) * 1.3;
      float botE = mix(-.1, -.75, smoothstep(-1.1, .3, ee.x)) + max(ee.x - .4, 0.) * 1.1;
      topE += wide * .4 - ang * (.35 - .3 * ee.x);
      float shape = max(max(ee.y - topE, botE - ee.y) * er.y, (abs(ee.x) - 1.05) * er.x);
      float top = mix(1.3, -.2, blink) * er.y;
      float ap = max(shape, e.y - top);
      vec2 ip = e - vec2(-.1 * er.x + uEye2.x * side * .12 * er.x, uEye2.y * .1 * er.y - .05 * er.y);
      vec2 ir = vec2(er.y * .85, er.y * 1.05);
      float id = cEll(ip, ir), gy = ip.y / ir.y;
      vec3 ic = mix(uIris2, uIris, smoothstep(-.8, -.1, gy)); ic = mix(ic, uIris3, smoothstep(.0, .8, gy));
      vec3 ec = mix(uWhite, ic, cFill(id));
      ec = mix(ec, uIris3 * .3, cFill(cEll(ip, ir * vec2(.38, .6) * uEye2.w)));
      float gl = cFill(length(vec2(ip.x * side, ip.y) - ir * vec2(.3, .3)) - ir.x * .3);
      float lw = mix(.1, .26, smoothstep(-.3, .5, ee.y)) * S;
      float lash = min(cSeg(e, vec2(-1.15, -.12) * er, vec2(.1, .62 - ang * .3 + wide * .4) * er) - S * .13, cSeg(e, vec2(.1, .62 - ang * .3 + wide * .4) * er, vec2(1.25, .75) * er) - S * .17);
      ` : /* glsl */`
      vec2 ee = e / er;
      // almond with a lifted outer corner
      vec2 q2 = ee; q2.y -= .18 * q2.x;
      float pinch = 1. - .28 * smoothstep(.0, 1., abs(q2.x));
      float shape = cEll(vec2(q2.x, q2.y / pinch) * er, er);
      float top = mix(er.y * 1.3, -er.y * .3, blink) - ang * (er.y * .75 - er.y * .6 * ee.x) * (1. - blink);
      float ap = max(shape, e.y - top);
      vec2 ip = e - vec2(-.08 * er.x + uEye2.x * side * .06 * er.x, uEye2.y * .08 * er.y);
      vec2 ir = er * vec2(1.05, 1.3);
      float id = cEll(ip, ir), gy = ip.y / ir.y;
      vec3 ic = mix(uIris2, uIris, smoothstep(-.9, -.2, gy)); ic = mix(ic, uIris3, smoothstep(-.1, .7, gy));
      vec3 ec = mix(uWhite, ic, cFill(id));
      float gl = max(cFill(cEll(vec2(ip.x * side, ip.y) - ir * vec2(.3, .36 - ang * .25), ir * vec2(.27, .3))), cFill(length(vec2(ip.x * side, ip.y) - ir * vec2(-.3, -.45)) - ir.y * .13));
      float lw = mix(.05, .2, smoothstep(-.4, .6, ee.y)) * S;
      float lash = cSeg(e, vec2(.7, .45) * er, vec2(1.22, .62) * er) - S * .1;
      `;
  return /* glsl */`{
    vec3 ed = q - ${v3(E.at)}; vec2 e = cRot(${f(E.tilt || 0)}) * vec2(dot(ed, ${v3(Fr.R)}), dot(ed, ${v3(Fr.U)}));
    const float S = ${f(s)};
    if (abs(dot(ed, ${v3(Fr.N)})) < ${f(E.w * 1.3)} && length(e) < ${f(E.w * 2.6)}) {
      float blink = uEye.x, ang = uEye.y, hap = step(.5, uEye.z), hurt = step(.5, uEye.w), wide = uEye2.z;
      vec2 er = ${v2(E.w, E.h)} * (1. + wide * .12);
      float bl = 1. - smoothstep(0., S * 1.1, length((e - vec2(.1, -1.7) * er) * vec2(.7, 1.3)));
      col = mix(col, vec3(1., .3, .25), bl * .4 * uFace.y);
      ${eye}
      float vis = (1. - max(hap, hurt)) * (1. - smoothstep(.85, 1., blink));
      ec = mix(ec, vec3(1.), gl);
      float inside = cFill(ap) * vis;
      col = mix(col, uLine * .5, cFill(min(ap - lw, lash)) * vis);
      col = mix(col, ec, inside); gEye = inside; gGlint = gl * inside;
      float ux = e.x / er.x, bow = max(1. - ux * ux, 0.);
      col = mix(col, uLine * .5, cFill(max(abs(e.y - (-.2 - .35 * bow) * er.y) - S * .14 * (.4 + .6 * bow), abs(e.x) - er.x)) * smoothstep(.8, .95, blink) * (1. - max(hap, hurt)));
      col = mix(col, uLine * .5, cFill(max(abs(e.y - (-.4 + .9 * bow) * max(er.y, er.x * .6)) - S * .17, abs(e.x) - er.x * .9)) * hap * (1. - hurt));
      float R = er.x * .75;
      float hd = min(cSeg(e, vec2(R, R * .7), vec2(-R * .8, 0.)), cSeg(e, vec2(R, -R * .7), vec2(-R * .8, 0.))) - S * .16;
      col = mix(col, uLine * .5, cFill(hd) * hurt);
    }
  }
  { // nostril
    vec3 nd = q - ${v3(M.nose)};
    vec2 nq = cRot(.5) * vec2(nd.z * .8 - nd.x * .6, nd.y);
    col = mix(col, uLine, cFill(cEll(nq, ${v2(M.nr * 0.55, M.nr)})) * step(length(nd), ${f(M.nr * 3)}) * .85);
  }
  { // mouth wrapped around the muzzle
    vec3 md = p - ${v3(M.c)};
    md.yz = cRot(${f(M.pitch || 0)}) * md.yz;
    float ang2 = atan(md.x, md.z + 1e-6);
    vec2 m = vec2(ang2 * ${f(M.r)}, md.y);
    float W = ${f(M.w)}, O = ${f(M.open)};
    if (md.z > ${f(-M.r * 0.3)} && abs(m.x) < W * 1.2 && abs(m.y) < O * 1.6 && length(md) < ${f(M.r * 2.2)}) {
      float t = abs(m.x) / W, op = max(uFace.x, ${f(M.rest || 0)});
      float cv = ${f(M.smile || 0)} * (1. - uEye.y * 1.2 + uEye.z) * t * t;
      float s = m.y - cv, prof = sqrt(max(1. - t * t, 0.));
      float lo = -O * op * prof, hi = O * op * .15 * prof;
      float inD = max(max(lo - s, s - hi), (t - 1.) * W);
      float ok = smoothstep(.03, .15, op), lw = ${f(M.line || 0.0022)};
      float v = clamp((s - lo) / max(hi - lo, 1e-4), 0., 1.);
      vec3 inner = mix(uMouth * 1.4, uMouth * .6, v);
      inner = mix(inner, uTongue, cFill((length(vec2(m.x / W * 1.2, (v + .05) * 1.4)) - .7) * .02));
      ${M.teeth ? `inner = mix(inner, vec3(.95, .93, .88), cFill((${f(1 - M.teeth)} - v) * .02));` : ''}
      float ln = cFill(max(abs(s) - lw * (1. - .6 * smoothstep(.6, 1., t)), (t - 1.) * W));
      col = mix(col, uLine, max(ln * ${f(M.show ?? 0.8)}, cFill(inD - lw) * ok));
      float inM = cFill(inD) * ok; col = mix(col, inner, inM); gIn = inM;
    }
  }`;
}

// ---------- horse rig ----------
// Bones: hips > chest > neck0 > neck1 > head, earL/R, tail0.., fUp/fLo/fHoof and hUp/hLo/hHoof.
// aux: rear up. aux2: flame flare. up: fold a front leg up. fw: reach it forward.
// beat: paw the air. jaw: tuck all legs.

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

/** A bind-space point carried by bone b, in root space. */
function carry(b, p, out) { rootXf(b, out, _q2); return out.add(_c.copy(p).sub(b.userData.bind).applyQuaternion(_q2)); }

export function horseRig(ctx, G) {
  const { B } = ctx;
  const legs = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    legs.push({ s, sg, hind: false, L: new Limb(B['fUp' + s], B['fLo' + s], B['fHoof' + s], [0, 0, 1]), par: B.chest });
    legs.push({ s, sg, hind: true, L: new Limb(B['hUp' + s], B['hLo' + s], B['hHoof' + s], [0, 0, -1]), par: B.hips });
  }
  const tails = []; for (let i = 0; B['tail' + i]; i++) tails.push({ b: B['tail' + i], sx: new Spring(70 - i * 10, 7, 0.6), sy: new Spring(70 - i * 10, 7, 0.6) });
  const earS = new Spring(160, 10, 0.6), neckS = new Spring(120, 11, 0.4);
  const tgt = new THREE.Vector3(), air = new THREE.Vector3(), hip = B.hips.userData.bind, back = V(G.pivot || [0, hip.y, hip.z - 0.1]);
  const k = G.k || 1, legLen = G.leg, mid = new THREE.Vector3(0, hip.y * 0.8, 0);
  let wag = 0, flick = 0, flickT = 2, flickS = 1, side = 0;
  ctx.mesh.userData.mirrored = true;
  return {
    pose({ o, t, dt, mv, bat, gait, vel, pivot }) {
      const dn = clamp(o.down, 0, 1), live = 1 - dn;
      const s = Math.sin(gait), co = Math.cos(gait);
      // fainting: the knees buckle, then the body topples onto its side
      const buckle = smooth(0, 0.4, dn) * (1 - smooth(0.5, 1, dn) * 0.6), topple = smooth(0.25, 1, dn);
      pivot.position.set(o.x + Math.sin(t * 71) * o.shake * 0.004 - topple * 0.12, Math.max(0, o.y) * k + Math.abs(co) * 0.018 * mv * k, o.z * k);
      // Battle cameras stay on the +X side, so each fighter angles away from it to show its flank.
      if (!side && ctx.c?.battle) side = Math.cos(ctx.c.obj.rotation.y) < 0 ? 1 : -1;
      const stance = (G.turn ?? 0.4) * side * bat * (1 - mv) * (1 - smooth(0.04, 0.14, o.hz) * 0.6);
      pivot.rotation.set(o.tilt, o.spin + stance, o.roll + topple * 1.42);
      const sq = clamp(o.sq, -0.2, 0.25) * 0.35; pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      if (topple > 0) pivotAbout(ctx, mid);

      const rear = clamp(o.aux, -0.3, 1.3);
      const pitch = -rear * (G.rear ?? 0.55) + o.lean * 0.12 + Math.sin(gait) * 0.03 * mv + dn * 0.05;
      const h = B.hips;
      // pitch about the haunches
      _a.copy(hip).sub(back).applyAxisAngle(AX, pitch).add(back);
      h.position.set(_a.x + o.hx, _a.y + o.hy * k * 0.35 - 0.006 * mv - buckle * legLen * 0.3, _a.z + o.hz * k - rear * 0.03);
      rot(h, pitch, o.twist * 0.3 + s * 0.04 * mv, o.side * 0.4 + co * 0.025 * mv);
      rot(B.chest, o.lean * 0.08, o.twist * 0.25 - s * 0.05 * mv, o.side * 0.3);
      B.chest.scale.setScalar(1 + o.puff * 0.03);

      neckS.v -= (vel.y + vel.z * 0.5) * dt * 6; const ns = neckS.step(0, dt);
      const nod = Math.sin(gait * 2 + 0.5) * 0.05 * mv;
      const nl = o.lean * 0.9 + rear * 0.3 + dn * 0.45 + mv * 0.12 + nod;
      const yaw = clamp(o.hyaw, -1, 1) * 0.8 * live + topple * 0.3 - stance * 0.6 * live;
      rot(B.neck0, nl * 0.5 + o.hp * 0.2 + ns * 0.5, yaw * 0.35 + o.twist * 0.2, o.hr * 0.2);
      rot(B.neck1, nl * 0.4 + o.hp * 0.25 + ns * 0.5, yaw * 0.35, o.hr * 0.3);
      rot(B.head, o.hp * 0.7 - nl * 0.55 + rear * 0.05, yaw * 0.4, o.hr * 0.6 + dn * 0.2);
      B.head.scale.setScalar(1 / (1 + o.puff * 0.03));

      // ears
      flickT -= dt; if (flickT < 0) { flickT = 2 + Math.random() * 4; flick = 1; flickS = Math.random() < 0.5 ? 1 : -1; }
      flick = Math.max(0, flick - dt * 3);
      earS.v -= vel.y * dt * 10; const es = earS.step(0, dt);
      for (const [n, sg] of [['L', 1], ['R', -1]]) {
        const fl = sg === flickS ? Math.sin(flick * 12) * flick * 0.35 * live : 0;
        const e = o.ear - o.angry * 0.3 - dn * 0.6;
        rot(B['ear' + n], -e * 0.45 + es - mv * 0.15, sg * (fl + Math.sin(t * 0.7 + sg) * 0.08), -sg * (0.05 - e * 0.25) + fl * 0.5);
      }

      // tail
      wag += dt * (2.4 + o.wag * 6 + mv * 5);
      tails.forEach((T, i) => {
        T.sx.v -= vel.x * dt * 8; T.sy.v -= (vel.y - vel.z * 0.5) * dt * 8;
        const lx = T.sx.step(0, dt), ly = T.sy.step(0, dt), w = Math.sin(wag - i * 0.9);
        rot(T.b, (o.tLift * 0.3 + ly * 0.6 - dn * 0.15 - rear * 0.15 + Math.sin(t * 1.7 - i) * 0.04 * live) * (i ? 0.8 : 1), w * (0.1 + 0.18 * o.wag + 0.08 * mv) * live + lx * 0.8, 0);
      });

      if (B.mane0) {
        const T = tails[1] || tails[0];
        rot(B.mane0, -(nl * 0.9 + o.hp * 0.45) * 0.8 - pitch * 0.7 + T.sy.x * 0.5 + Math.sin(t * 2.1) * 0.04, Math.sin(wag) * 0.08 * (1 + o.wag) + T.sx.x * 0.6, 0);
        rot(B.mane1, Math.sin(t * 2.1 - 1) * 0.07 + T.sy.x * 0.5, Math.sin(wag - 1) * 0.12 * (1 + o.wag) + T.sx.x * 0.6, 0);
      }

      // legs
      const airK = smooth(0.15, 0.6, rear);
      for (const g of legs) {
        const { L, sg, hind, s: n } = g;
        const ph = (hind ? -1 : 1) * sg, st = s * ph, up = Math.max(0, co * ph);
        tgt.copy(L.rest);
        let curl = 0, free = 0;
        const stride = (G.stride || 0.09) * mv;
        tgt.z += st * stride + o.hz * k * (hind ? 0.85 : 1); tgt.y += up * (G.lift || 0.07) * mv; tgt.x += sg * o.fx;
        curl += up * mv * (hind ? 0.5 : 0.8);
        if (!hind) {
          const lift = clamp(o['up' + n], 0, 1.5), fw = o['fw' + n];
          tgt.z += o['fz' + n] * k * 0.6; tgt.y += Math.max(0, o['fy' + n]) * k;
          curl += Math.max(0, o['fy' + n]) * 5;
          free = Math.max(airK, smooth(0, 0.5, lift), clamp(o.jaw, 0, 1));
          if (free > 0) {
            const paw = Math.sin(t * 14 + sg * 1.6) * o.beat;
            const lf = Math.max(lift, airK * 0.8);
            air.copy(L.rest);
            air.y += legLen * (0.42 * lf + 0.3 * o.jaw) + paw * legLen * 0.1;
            air.z += legLen * (0.12 * lf + 0.45 * fw) + paw * legLen * 0.15 - o.jaw * 0.02;
            carry(g.par, _b.copy(air), air);
            tgt.lerp(air, free);
            curl = lerp(curl, 1.1 * lf - fw * 0.5 + o.jaw * 0.8, free);
          }
        } else {
          tgt.z += o.bz * k * 0.6 + rear * 0.03; tgt.y += Math.max(0, o.by) * k;
          curl += Math.max(0, o.by) * 4;
          if (o.jaw > 0) { air.copy(L.rest); air.y += legLen * 0.3; air.z -= legLen * 0.3; carry(g.par, _b.copy(air), air); tgt.lerp(air, clamp(o.jaw, 0, 1)); curl += o.jaw * 0.6; }
        }
        if (topple > 0) {
          _b.copy(L.rest);
          _b.z += legLen * (hind ? -0.12 : 0.18) + sg * 0.04; _b.y += legLen * (sg > 0 ? 0.12 : 0.2); _b.x -= 0.03;
          tgt.lerp(_b, topple); curl = lerp(curl, 0.5, topple);
        }
        tgt.y = Math.max(tgt.y, L.rest.y);
        _q.setFromAxisAngle(AX, curl);
        L.solve(tgt, _q);
      }
    },
    post({ o }) { if (o.down > 0.01) ground(ctx, smooth(0.4, 1, o.down), 0.012); },
  };
}

/** The shared set of horse actions. o.charge: head-down horn charge instead of a stomp. */
export function horseAnim(G, o = {}) {
  const wind = o.charge
    ? { hz: -0.07, hy: -0.03, aux: 0.25, lean: -0.1, hp: 0.1, angry: 1, ear: -0.6, aux2: 0.5, upL: 0.6 }
    : { hz: -0.05, hy: -0.02, aux: 0.85, lean: -0.1, hp: -0.1, angry: 1, mouth: 0.6, ear: -0.4, aux2: 0.5, up: 0.9, fw: 0.3 };
  const strike = o.charge
    ? { hz: 0.16, hy: -0.04, lean: 0.45, hp: 0.45, angry: 1, mouth: 0.3, ear: -1, aux2: 1.2, fzL: 0.1, fyL: 0.05, fzR: -0.04, bz: -0.06, tLift: 0.4 }
    : { hz: 0.12, hy: -0.04, aux: -0.1, lean: 0.3, hp: 0.15, angry: 1, mouth: 1, ear: -0.8, aux2: 1.2, fz: 0.1, tLift: 0.4, sq: 0.1 };
  const hold = { ...strike, hz: strike.hz * 0.85, mouth: 0.4, aux2: 0.7, fyL: 0 };
  const inhale = { hz: -0.05, hy: -0.02, aux: 0.3, lean: -0.3, hp: -0.35, angry: 0.8, mouth: 0.2, puff: 1, glow: 0.4, aux2: 0.6, ear: -0.3, upL: 0.4 };
  const exhale = { hz: 0.07, hy: -0.035, lean: 0.35, hp: -0.3, angry: 1, mouth: 1.2, glow: 0.5, aux2: 1.3, ear: -0.9, shake: 0.5, fzL: 0.07, fzR: -0.03, tLift: 0.5 };
  const atk = action(0.8, 0.55, wind, strike, hold, [0.32, 0.48, 0.72]);
  const sht = action(1.0, 0.8, inhale, exhale, { ...exhale, hz: 0.05, shake: 0.3, aux2: 1 }, [0.28, 0.4, 0.78]);
  const hit = { z: -0.07, hz: -0.04, aux: 0.3, lean: -0.3, hp: -0.35, hr: 0.25, hyaw: 0.3, hurt: 1, mouth: 0.8, ear: -1, upL: 0.5, tLift: -0.3 };
  const rear = { aux: 1, hy: -0.02, lean: -0.15, hp: -0.3, mouth: 1, angry: 0.7, up: 1, fw: 0.2, beat: 1, aux2: 1.2, tLift: 0.5, wag: 1, ear: 0.3 };
  const land = { hy: -0.04, sq: 0.12, lean: 0.15, hp: 0.1, aux2: 0.5 };
  const cheer = { y: 0.1, aux: 0.55, hp: -0.3, happy: 1, mouth: 0.9, blush: 1, up: 0.8, wag: 1.5, tLift: 0.6, ear: 0.6, aux2: 0.8 };
  const hop = { y: 0.13, aux: -0.15, jaw: 0.7, hp: -0.2, happy: 1, mouth: 0.9, blush: 1, wag: 1.5, tLift: 0.8, ear: 0.6, aux2: 0.8 };
  const rest = { ...land, happy: 1, mouth: 0.5, blush: 1, wag: 1.2 };
  const guard = { hz: -0.03, hy: -0.05, lean: 0.3, hp: 0.4, hyaw: -0.35, twist: -0.3, angry: 0.9, blink: 0.3, ear: -0.8, fx: 0.02, fzL: 0.05, fzR: -0.03, aux2: 0.3 };
  const charge = { hy: -0.05, lean: 0.3, hp: 0.3, angry: 1, glow: 0.5, shake: 0.4, ear: -0.8, aux2: 0.8, fx: 0.02, tLift: 0.5 };
  const ko = { down: 1, blink: 1, mouth: 0.3, hp: 0.2, ear: -0.8 };
  const clips = {
    intro: clip(1.5, [[0, { ...land, blink: 1, hy: -0.06 }], [0.12, { ...land, angry: 0.5 }], [0.35, rear, 'out'], [0.65, { ...rear, hp: -0.4, hr: 0.15 }], [0.82, { ...land, angry: 0.8 }, 'in'], [1, {}]]),
    attack: atk.slow, shoot: sht.slow,
    charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, hy: -0.06, glow: 1, shake: 1, mouth: 0.5, aux2: 1.5, tLift: 0.8 }], [1, {}]]),
    hit: clip(0.6, [[0, { ...hit, sq: 0.15 }], [0.2, hit, 'out'], [0.55, { hz: -0.01, lean: 0.1, hp: 0.1, angry: 0.7, blink: 0.4 }], [1, {}]], { scaled: true }),
    faint: clip(1.3, [[0, hit], [0.22, { ...hit, hurt: 0.6, blink: 0.5, aux: 0.15 }, 'out'], [0.45, { down: 0.35, blink: 0.8, hp: 0.3, side: 0.2, mouth: 0.3 }], [0.78, ko, 'in'], [0.88, { ...ko, down: 0.95 }, 'out'], [1, ko]], { hold: true }),
    guard: clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]),
    happy: clip(1.5, [[0, {}], [0.12, rest, 'out'], [0.3, cheer, 'out'], [0.46, rest, 'in'], [0.64, hop, 'out'], [0.8, rest, 'in'], [1, {}]]),
    taunt: clip(1.3, [[0, {}], [0.2, { upL: 0.8, fwL: 0.5, hp: -0.3, angry: 0.5, mouth: 0.5, wag: 1, aux2: 0.6 }, 'back'], [0.4, { upL: 0.3, fwL: -0.3, hp: 0.15, angry: 0.6, wag: 1, aux2: 0.6 }], [0.6, { upL: 0.8, fwL: 0.5, hp: -0.3, hr: 0.2, angry: 0.6, mouth: 0.6, wag: 1, aux2: 0.8 }], [0.8, { hp: 0.1, angry: 0.6 }], [1, {}]]),
  };
  const fidgets = [
    clip(2.6, [[0, {}], [0.2, { hyaw: 0.8, hr: 0.1, ear: 0.4 }], [0.45, { hyaw: 0.8, hr: 0.1 }], [0.65, { hyaw: -0.7, hr: -0.1 }], [0.85, { hyaw: -0.7 }], [1, {}]]),
    // shake the mane
    clip(1.4, [[0, {}], [0.15, { hr: 0.5, hyaw: 0.3, blink: 1, ear: -0.5, aux2: 0.6, wag: 1 }], [0.3, { hr: -0.5, hyaw: -0.3, blink: 1, ear: -0.5, aux2: 0.6, wag: 1 }], [0.45, { hr: 0.45, hyaw: 0.25, blink: 1, aux2: 0.5, wag: 1 }], [0.6, { hr: -0.35, hyaw: -0.2, blink: 1, aux2: 0.4 }], [0.8, { hp: -0.15 }], [1, {}]]),
    // paw the ground
    clip(1.8, [[0, {}], [0.2, { upR: 0.6, fwR: 0.4, hp: 0.25 }], [0.35, { upR: 0.15, fwR: -0.3, hp: 0.3 }], [0.5, { upR: 0.6, fwR: 0.4, hp: 0.25 }], [0.65, { upR: 0.15, fwR: -0.3, hp: 0.3 }], [0.82, { hp: -0.2, mouth: 0.4, aux2: 0.4 }], [1, {}]]),
    // lower the head to sniff the grass
    clip(2.8, [[0, {}], [0.25, { lean: 0.7, hp: 0.3, hy: -0.02, wag: 0.6 }], [0.45, { lean: 0.72, hp: 0.4, hyaw: 0.2, hy: -0.02, wag: 0.6 }], [0.7, { lean: 0.7, hp: 0.3, hyaw: -0.2, hy: -0.02, wag: 0.6 }], [1, {}]]),
  ];
  return {
    plan: 'custom', fall: 'none', cadence: G.cadence || 11, energy: 0.6, stride: 0, lift: 0,
    battle: stance({ hy: -0.012, lean: 0.06, hp: 0.02, angry: 0.35, fzL: 0.04, fzR: -0.03, wag: 0.3, ...(o.battle || {}) }),
    windup: stance(wind), strike: stance(strike),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  };
}

/** Run fn with every sculpted point scaled by k about `c`. */
export function scaled(S, c, k) {
  const P = (p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k, c[2] + (p[2] - c[2]) * k];
  return {
    P,
    ball: (p, r, o) => S.ball(P(p), typeof r === 'number' ? r * k : r.map((x) => x * k), o),
    limb: (a, b, r0, r1, o) => S.limb(P(a), P(b), r0 * k, r1 * k, o),
  };
}

// ---------- egg heads ----------
/** An egg-shaped head. Local +Z is the face. taper > 0 narrows the top. */
export function eggHead(o) {
  const c = V(o.c), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.pitch || 0, o.yaw || 0, o.roll || 0, 'YXZ'));
  const [rx, ry, rz] = o.r, taper = o.taper ?? 0.12;
  const X = AX.clone().applyQuaternion(q), Y = AY.clone().applyQuaternion(q), Z = AZ.clone().applyQuaternion(q);
  const local = (d) => { const k = 1 - taper * d.y; return new THREE.Vector3(d.x * rx * k, d.y * ry, d.z * rz * k); };
  const world = (l) => l.clone().applyQuaternion(q).add(c);
  return { ...o, c, q, X, Y, Z, rx, ry, rz, taper, local, world };
}

/** Mesh an egg head. o.cut(a) -> highest latitude kept (for a broken top). */
export function eggMesh(X, E, { nu = 32, nv = 22, cut, ao, tag = 0.25 } = {}) {
  const pt = (u, v, inset = 1) => {
    const a = u * Math.PI * 2 - Math.PI, top = cut ? cut(a) : Math.PI / 2, b = lerp(-Math.PI / 2, top, v);
    const d = new THREE.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
    return { a, b, d, l: E.local(d).multiplyScalar(inset) };
  };
  const nrm = (u, v) => {
    const e = 0.004, p = pt(u, v).l;
    if (v <= 0) return new THREE.Vector3(0, -1, 0);
    if (v >= 1 && !cut) return new THREE.Vector3(0, 1, 0);
    const du = pt(u + e, v).l.sub(pt(u - e, v).l), dv = pt(u, Math.min(1, v + e)).l.sub(pt(u, Math.max(0, v - e)).l);
    const n = du.cross(dv); return n.lengthSq() < 1e-14 ? p.normalize() : n.normalize();
  };
  X.grid(nu, nv, (u, v) => {
    const { l, d } = pt(u, v), p = E.world(l);
    return { p, n: nrm(u, v).applyQuaternion(E.q), w: [[E.bone, 1]], tag, tag2: E.i / 8, ao: ao ? ao(p, d) : 1 };
  }, { wrap: true });
  if (cut) {
    const th = 0.9;
    // broken rim and the inside of the shell
    X.grid(nu, 1, (u, v) => { const { l } = pt(u, 1, v ? th : 1); return { p: E.world(l), w: [[E.bone, 1]], tag: 0.5, d: [1, 1, 1, 1] }; }, { wrap: true });
    X.grid(nu, 8, (u, v) => { const { l } = pt(u, 1 - v * 0.6, th); return { p: E.world(l), n: nrm(u, 1 - v * 0.6).negate().applyQuaternion(E.q), w: [[E.bone, 1]], tag: 0.5, d: [0, 0, 0, 0], ao: 0.6 }; }, { wrap: true, flip: true });
  }
}

export const eggLocal = (E) => `eggL(p - ${v3(E.c)}, ${v3(E.X)}, ${v3(E.Y)}, ${v3(E.Z)})`;

/** Face drawing shared by the eggs and coconuts. Coordinates are in head radii. */
export const EGG_GLSL = /* glsl */`
vec3 eggL(vec3 d, vec3 X, vec3 Y, vec3 Z){ return vec3(dot(d, X), dot(d, Y), dot(d, Z)); }
// Face plane: x wraps around the head so features near the sides keep their width.
vec2 eggUV(vec3 l, vec3 r){ vec3 n = l / r; return vec2(atan(n.x, n.z + 1e-5), n.y); }
float eggFill(float d){ float w = clamp(fwidth(d), 1e-4, .05) * .8; return 1. - smoothstep(-w, w, d); }
float eggStroke(vec2 p, vec2 a, vec2 b, float w0, float w1){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - mix(w0, w1, h); }

// Per-head expression, offset so the heads never blink or glance in lockstep.
vec4 eggMood(float i){
  float t = uFace.w + i * 1.37;
  float ph = fract(t / (3.1 + i * .37));
  float bl = smoothstep(0., .02, ph) * (1. - smoothstep(.03, .055, ph));
  return vec4(max(uEye.x, bl), uEye.y, step(.5, uEye.z), step(.5, uEye.w));
}
vec2 eggLook(float i){
  float t = uFace.w * .6 + i * 2.3, k = floor(t), fr = smoothstep(0., .12, fract(t));
  vec2 a = vec2(hdHash(vec2(k, i)), hdHash(vec2(k, i + 9.))) - .5, b = vec2(hdHash(vec2(k + 1., i)), hdHash(vec2(k + 1., i + 9.))) - .5;
  return mix(a, b, fr) * .9 + uEye2.xy * .6;
}

// One eye. e: offset from the eye center with +x outward. sz: half size.
// lid: (height, slope) of the upper lid; slope > 0 drops the inner corner. low: lower lid.
// pup: pupil offset (outward, up).
void eggEye(inout vec3 col, vec2 e, float sd, vec2 sz, vec2 lid, float low, vec2 pup, float pr, vec4 M, vec2 look, float lw){
  if (length(e / sz) > 2.2) return;
  float blink = M.x, ang = M.y, hap = M.z * (1. - M.w), hurt = M.w, wide = uEye2.z;
  sz *= 1. + wide * .15;
  vec2 n = e / sz;
  float lidY = mix(lid.x, .9, wide * .8) - ang * .25, slope = lid.y + ang * .3;
  lidY = mix(lidY, -.55, blink);
  float lowY = mix(low, -.55, blink) + ang * .08;
  float shape = cEll(e, sz);
  float top = (n.y - (lidY + slope * n.x * (1. - blink))) * sz.y;
  float bot = ((lowY + .15 * n.x * n.x * (1. - blink)) - n.y) * sz.y;
  float ap = max(shape, max(top, bot));
  float vis = (1. - max(hap, hurt)) * (1. - smoothstep(.8, .95, blink));
  vec2 pc = (pup + vec2(look.x * sd, look.y) * vec2(.3, .18)) * sz;
  pc.y = min(pc.y, (lidY - .3) * sz.y);
  vec3 ec = mix(uWhite, uWhite * vec3(.78, .78, .88), smoothstep(-sz.y * .5, 0., top) * .5);
  ec = mix(ec, vec3(.01, .01, .015), eggFill(cEll(e - pc, vec2(pr, pr * 1.35) * (1. - wide * .2))));
  float inside = eggFill(ap) * vis;
  float ol = eggFill(max(shape - lw, max(top - lw * 1.5, bot - lw))) * vis;
  col = mix(col, uLine, ol);
  col = mix(col, ec, inside);
  gEye = max(gEye, inside); gSpec *= 1. - max(inside, ol);
  float ux = clamp(n.x, -1.2, 1.2), bow = max(1. - ux * ux, 0.);
  float shut = eggFill(max(abs(e.y - (-.45 - .2 * bow) * sz.y) - lw * 1.1, abs(e.x) - sz.x * .9)) * smoothstep(.75, .9, blink) * (1. - max(hap, hurt));
  float joy = eggFill(max(abs(e.y - (-.5 + 1.1 * bow) * sz.y) - lw * 1.4, abs(e.x) - sz.x * .85)) * hap;
  float R = sz.x * .7;
  float hd = min(cSeg(e, vec2(R, R * .7), vec2(-R, 0.)), cSeg(e, vec2(R, -R * .7), vec2(-R, 0.))) - lw * 1.4;
  col = mix(col, uLine, max(max(shut, joy), eggFill(hd) * hurt));
}

// Mouth. m: offset from center. w half width, smile (+ up), open rest opening, skew tilts it.
void eggMouth(inout vec3 col, vec2 m, float w, float smile, float open, float skew, float teeth, vec4 M, float lw, float depth){
  if (abs(m.x) > w * 1.6 || abs(m.y) > depth * 2. + w) return;
  float hap = M.z, hurt = M.w;
  float op = max(max(open * (1. - M.x * .6), uFace.x), max(hap * .55, hurt * .6));
  smile = mix(smile - M.y * .25, .6, hap); smile = mix(smile, -.5, hurt);
  m.y -= skew * m.x * (1. - hap);
  float W = w * (1. + .15 * op);
  float t = m.x / W, at = abs(t);
  float cv = smile * W * .45 * (t * t - .3);
  float s = m.y - cv;
  float prof = sqrt(max(1. - t * t, 0.));
  float H = depth * op;
  float hi = H * mix(.45, .12, clamp(smile + .3, 0., 1.)) * prof, lo = hi - H * pow(prof, .8);
  float inD = max(max(lo - s, s - hi), (at - 1.) * W);
  float ok = smoothstep(.03, .15, op);
  float v = clamp((s - lo) / max(hi - lo, 1e-4), 0., 1.);
  vec3 inner = mix(uMouth * 1.3, uMouth * .65, smoothstep(.2, 1., v));
  inner = mix(inner, uTongue, eggFill((length(vec2(t * 1.15, (v + .1) * 1.5)) - .75) * .2));
  if (teeth > 0.) {
    float fx = abs(at - .6);
    float fang = max(fx * 1.8 - (v - .55) * .8, .55 - v) * .2;
    inner = mix(inner, vec3(.97, .95, .9), eggFill(fang) * teeth);
  }
  float ln = eggFill(max(abs(s) - lw * (1. - .5 * smoothstep(.6, 1., at)), (at - 1.) * W));
  float ol = max(ln, eggFill(inD - lw) * ok);
  col = mix(col, uLine, ol);
  float inM = eggFill(inD) * ok;
  col = mix(col, inner, inM); gIn = max(gIn, inM); gSpec *= 1. - max(inM, ol);
}
`;

/** GLSL distance to a tapering, jagged crack in face coordinates. */
export function crack(pts, w = 0.018) {
  const n = pts.length - 1;
  return pts.slice(1).map((b, i) => {
    const a = pts[i], k0 = 1 - (i / n) * 0.7, k1 = 1 - ((i + 1) / n) * 0.7;
    return `eggStroke(uv, ${v2(a[0], a[1])}, ${v2(b[0], b[1])}, ${f(w * k0)}, ${f(w * k1)})`;
  }).reduce((acc, s) => (acc ? `min(${acc}, ${s})` : s), '');
}
