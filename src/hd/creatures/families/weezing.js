// Shared helpers for Koffing, Weezing, Grimer and Muk: gas-vented bodies, drifting smog,
// hand-drawn faces, gooey sludge rigs and their clips.
import * as THREE from 'three';
import { shader, QUALITY } from '../../shared.js';
import { rng } from '../../../core.js';
import { mon, channels, f, v3, V, arr, aim, eyeRig, Spring, Inertia, Arm, spinAbout, clamp, lerp, smooth, damp, TAU, envelope } from './pikachu.js';

export { mon, V, aim, clamp, smooth, TAU, envelope };
const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------- GLSL ----------
export const HEAD = /* glsl */`
float wSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
float wBox(vec2 p, vec2 b, float r){ vec2 d = abs(p)-b+r; return length(max(d,0.))+min(max(d.x,d.y),0.)-r; }
// Round-tipped fang hanging from the origin toward -y.
float wFang(vec2 p, float w, float l){ return cTri(p, vec2(-w, w*.6), vec2(w, w*.6), vec2(0., -l+w*.2)) - w*.2; }
// One cartoon bone with knobbed ends.
float wBone(vec2 p, float L, float w){
  p = abs(p);
  float d = wBox(p, vec2(L, w), w*.5);
  d = cSmin(d, length(p-vec2(L, w*.85))-w*1.25, w*.7);
  return d;
}
// Skull and crossbones in a unit box about 2 wide.
float wJolly(vec2 p){
  vec2 s = p-vec2(0.,.4);
  float outer = cSmin(cEll(s, vec2(.55,.37)), wBox(s-vec2(0.,-.3), vec2(.25,.13), .06), .08);
  for (int i=-1;i<=1;i++) outer = cSmin(outer, length(s-vec2(float(i)*.17,-.42))-.09, .03);
  float skull = max(outer, -cEll(s-vec2(0.,.01), vec2(.29,.16)));
  vec2 b = p-vec2(0.,-.45);
  float bones = min(wBone(cRot(.42)*b, .8, .1), wBone(cRot(-.42)*b, .8, .1));
  return min(skull, max(bones, .08-outer));
}
float wEll3(vec3 p, vec3 r){ float k0 = length(p/r), k1 = length(p/(r*r)); return k1<1e-5 ? -min(r.x,min(r.y,r.z)) : k0*(k0-1.)/k1; }
float wCone3(vec3 p, vec3 a, vec3 b, float r0, float r1){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r0,r1,h); }
`;

/** A face frame on a ball: local +Z looks along (yaw, pitch). */
export function ballFrame(c, r, yaw = 0, pitch = 0, roll = 0) {
  const N = V(aim(yaw, pitch)), R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize(), U = new THREE.Vector3().crossVectors(N, R);
  if (roll) { R.applyAxisAngle(N, roll); U.applyAxisAngle(N, roll); }
  const dir = (x, y) => arr(N.clone().multiplyScalar(Math.cos(x) * Math.cos(y)).addScaledVector(R, Math.sin(x) * Math.cos(y)).addScaledVector(U, Math.sin(y)));
  return {
    c, r, dir, at: (x, y, k = 1) => add(c, dir(x, y), r * k),
    // Declares `vec2 fc` in units of the radius (arc length) and `float fz`.
    glsl: `vec3 fd_ = p - ${v3(c)}; float fr_ = length(fd_); fd_ /= fr_;
      float fz = dot(fd_, ${v3(N)}); vec2 fc = vec2(atan(dot(fd_, ${v3(R)}), fz+1e-5), asin(clamp(dot(fd_, ${v3(U)}),-1.,1.)));`,
  };
}

/** Stubby crater vent on a ball. */
export function vent(S, c, r, d, s = 1, o = {}) {
  d = norm(d);
  const w = r * 0.21 * s, h = r * (o.h ?? 0.07) * s;
  S.limb(add(c, d, r - w), add(c, d, r + h), w * 1.3, w * 0.95, { k: r * 0.12 });
  // blunt the tip and sink a shallow crater into it
  const tip = add(c, d, r + h + w * 0.62);
  S.carve(() => S.ball(add(tip, d, w * 1.5), [w * 1.8, w * 1.8, w * 1.5], { dir: d }), w * 0.5);
  S.carve(() => S.ball(add(tip, d, w * 0.2), [w * 0.5, w * 0.5, w * 0.48], { dir: d }), w * 0.2);
  return { at: add(tip, d, -w * 0.2), r: w * 0.5 };
}

/** Darken the inside of each crater. */
export function craterGLSL(list) {
  return list.map((v) => `{ float cd_ = length(p-${v3(v.at)})/${f(v.r)}; col *= mix(vec3(.72,.66,.8), vec3(1.), smoothstep(.6,1.2,cd_)); }`).join('\n');
}

/**
 * White eye with a pinprick pupil. Needs vec2 e, vec2 er, float shape, float sd (+1 on the +x eye).
 * o: { pupil:[x,y] in er units, pr, line, angryK, exprR, after }
 */
export function dotEye({ pupil = [0, 0], pr, line, lineTop = line * 1.6, angryK = 0.8, exprR, closeAt = -0.3, lookK = 0.18, after = '', pre = '', squash = 1.15 }) {
  return eyeRig({
    line, lineTop, angryK, exprR, closeAt, lookK: 0, after, pre, ink: 'uLine*.6',
    inner: `
      ec = mix(uWhite, uWhite*vec3(.74,.72,.88), smoothstep(-er.y*.55, 0., max(e.y-top, e.y<0.?-1.:shape*.8))*.55);
      vec2 pp = e - er*${v2(pupil[0], pupil[1])} - vec2(uEye2.x*sd, uEye2.y)*er*${f(lookK)} + vec2(0., -angry*er.y*.35);
      pp += vec2(sin(uFace.w*47.), cos(uFace.w*41.))*${f(pr * 0.35)}*uFx.x;
      float pr_ = ${f(pr)}*(1.-uEye2.z*.25);
      float pw_ = clamp(length(fwidth(e))*.6, 1e-5, pr_*.8);
      pr_ = max(pr_, pw_*1.2);
      ec = mix(ec, vec3(.02,.012,.03), 1.-smoothstep(pr_-pw_, pr_+pw_, length(pp*vec2(1., ${f(1 / squash)}))));`,
  });
}

// ---------- smog ----------
const GAS_VS = /* glsl */`
attribute vec2 aC; attribute vec4 aA; attribute vec4 aS; // aA: angle, reach, size, depth. aS: seed, kind, phase, speed
uniform vec4 uG;   // time, burst, amount, spread
uniform vec4 uO;   // centre, body radius
uniform vec3 uLag; uniform vec2 uAsp; uniform float uFloor;
varying vec2 vQ; varying vec4 vI; varying vec3 vW; varying vec2 vL;
void main(){
  float S = length(modelMatrix[0].xyz), t = uG.x, burst = uG.y;
  vec3 o = (modelMatrix*vec4(uO.xyz,1.)).xyz;
  vec3 toCam = normalize(cameraPosition-o);
  vec3 rt = normalize(cross(vec3(0.,1.,0.), toCam)+vec3(1e-4,0.,0.));
  vec3 up = cross(toCam, rt);
  float R = uO.w*S, sz = aA.z*R, reach = aA.y, a = aA.x, alpha = 1., life = 0.;
  if (aS.y < .5) { // lingering cloud
    a += sin(t*.5+aS.x*20.)*.06;
    reach += sin(t*.8+aS.z*9.)*.04 + burst*.28;
    sz *= (.92+.08*sin(t*1.7+aS.x*30.)) * (1.+burst*.45);
    life = .5;
  } else if (aS.y < 1.5) { // puffs seeping from the vents
    life = fract(t*aS.w*(1.+burst) + aS.z);
    reach = mix(.85, aA.y+burst*.4, 1.-(1.-life)*(1.-life));
    sz *= smoothstep(0.,.3,life)*(1.-smoothstep(.65,1.,life)*.6)*(1.+burst*.6);
    alpha = 1.-smoothstep(.6,1.,life);
  } else { // burst only
    life = fract(t*aS.w*2.2 + aS.z);
    reach = mix(.8, aA.y, 1.-(1.-life)*(1.-life));
    sz *= smoothstep(0.,.25,life)*clamp(burst,0.,1.2);
    alpha = (1.-smoothstep(.55,1.,life))*clamp(burst*1.5,0.,1.);
  }
  reach *= uG.w; sz *= smoothstep(0.,1.,uG.z);
  vec2 d = vec2(cos(a), sin(a));
  vec3 c = o + (rt*d.x*uAsp.x + up*d.y*uAsp.y)*reach*R - toCam*aA.w*R;
  c.y += (aS.y > .5 ? life*.25*R : 0.);
  c += uLag*S*(.6+aS.x*.8);
  c.y = max(c.y, (modelMatrix*vec4(0., -uFloor, 0., 1.)).y + sz*.9);
  vec4 mv = viewMatrix*vec4(c,1.);
  mv.xy += aC*sz*1.25;
  vQ = aC*1.25; vI = vec4(aS.x, alpha*clamp(uG.z*1.5,0.,1.), life, aS.y); vW = c;
  vec3 L = mat3(viewMatrix)*uSunDir; vL = normalize(L.xy+vec2(0.,.6));
  gl_Position = projectionMatrix*mv;
}`;
const GAS_FS = /* glsl */`
uniform vec4 uG; uniform vec3 uC0, uC1, uC2; uniform vec4 uFl;
varying vec2 vQ; varying vec4 vI; varying vec3 vW; varying vec2 vL;
float sm(float a, float b, float k){ float h = max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float cloud(vec2 p, float s, float t){
  float d = length(p)-.6;
  for (int i=0;i<9;i++){
    float fi = float(i), h = hdHash(vec2(fi*3.1, s*71.));
    float a = fi*.6981 + s*6.28 + (h-.5)*.4;
    float r = .24+.13*h + .025*sin(t*1.6+fi*2.+s*9.);
    d = sm(d, length(p-vec2(cos(a),sin(a))*(.52+.1*hdHash(vec2(s*13.,fi))))-r, .14);
  }
  return d;
}
void main(){
  if (vI.y < .01) discard;
  float s = vI.x, t = uG.x;
  vec2 p = vQ;
  float d = cloud(p, s, t);
  float aa = max(fwidth(d), .012);
  float a = 1.-smoothstep(-aa-.06, aa+.05, d);
  if (a < .01) discard;
  // lit cap: the same cloud shifted toward the light
  float sh = cloud((p - vL*.22)*1.15, s, t);
  float lit = 1.-smoothstep(-.2,.2,sh);
  float n = texture2D(uNoise, p*.35+s*7.+vec2(t*.02,0.)).r;
  vec3 c = mix(uC1, uC0, clamp(lit+(n-.5)*.5, 0., 1.));
  c = mix(c, uC0*1.12, (1.-smoothstep(-.3,0.,cloud((p-vL*.38)*1.7, s, t)))*.5);
  c = mix(c, uC2, smoothstep(-.14-aa, -.02, d)*.5);
  vec3 amb = uAmbSky*.9 + uSunCol*.75 + uCharFill;
  c *= clamp(amb, vec3(.55), vec3(1.15));
  c += uFl.rgb*uFl.a;
  gl_FragColor = vec4(hdFog(c, vW), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  a *= vI.y*.9;
  gl_FragColor = vec4(gl_FragColor.rgb*a, a);
}`;

/**
 * Drifting smog around a body. clouds: [[angleDeg, reach, size, depth], ...] in body radii,
 * laid out around the silhouette as the camera sees it.
 */
function makeGas({ c, r, clouds, puffs = 3, bursts = 6, pal, asp = [1, 1], seed = 5, floor = 0 }) {
  const R = rng(seed), C = [], A = [], Sd = [], idx = []; let n = 0;
  const card = (a, kind, ph, sp) => {
    const s = R();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { C.push(x, y); A.push(...a); Sd.push(s, kind, ph, sp); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
  };
  const k = Math.min(1, QUALITY.k);
  for (let i = 0; i < Math.ceil(bursts * k); i++) card([lerp(-0.35, Math.PI + 0.35, (i + R() * 0.7) / bursts), 1.5 + R() * 0.5, 0.2 + R() * 0.12, 0.3 + R() * 0.3], 2, R(), 0.5 + R() * 0.3);
  for (const [deg, reach, size, depth = 0.3] of [...clouds].sort((x, y) => (y[3] ?? 0.3) - (x[3] ?? 0.3))) card([(deg * Math.PI) / 180, reach, size, depth], 0, R(), 1);
  for (let i = 0; i < Math.ceil(puffs * k); i++) card([(0.1 + 0.8 * ((i + R() * 0.6) / puffs)) * Math.PI, 1.45 + R() * 0.3, 0.1 + R() * 0.06, 0.2], 1, i / puffs + R() * 0.2, 0.22 + R() * 0.1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 2));
  g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(Sd, 4));
  g.setIndex(idx);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.01);
  const u = { uG: { value: new THREE.Vector4(0, 0, 1, 1) }, uO: { value: new THREE.Vector4(c[0], c[1], c[2], r) }, uLag: { value: new THREE.Vector3() }, uAsp: { value: new THREE.Vector2(...asp) }, uFloor: { value: floor },
    uC0: { value: new THREE.Color(pal[0]) }, uC1: { value: new THREE.Color(pal[1]) }, uC2: { value: new THREE.Color(pal[2]) }, uFl: { value: new THREE.Vector4() } };
  const mat = shader({ uniforms: u, vertexShader: GAS_VS, fragmentShader: GAS_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 6;
  // Room the lingering clouds take from any side, for measuring the outline (see ../shape.js).
  const rim = [], at = new THREE.Vector3();
  for (const [deg, reach, size] of clouds) {
    const a = (deg * Math.PI) / 180, x = Math.abs(Math.cos(a)) * asp[0] * reach + size * 0.8, y = Math.sin(a) * asp[1] * reach;
    for (let i = 0; i < 8; i++) for (const e of [-0.8, 0.8]) rim.push([Math.cos(i * 0.785) * x, y + e * size, Math.sin(i * 0.785) * x]);
  }
  mesh.userData.reach = (add) => { const O = u.uO.value; for (const [x, y, z] of rim) add(at.set(O.x + x * O.w, Math.max(-floor, O.y + y * O.w), O.z + z * O.w)); };
  const col = new THREE.Color();
  return {
    mesh, u,
    flash(cc, v) { col.set(cc); u.uFl.value.set(col.r, col.g, col.b, Math.min(v, 1)); mat.visible = v <= 1.5; },
    dispose() { g.dispose(); mat.dispose(); },
  };
}
const GAS = [0xe6e0a4, 0xb4ac6c, 0x7a7448];
const GAS_SHINY = [0xd08cc0, 0xa05c98, 0x6a3468];

// ---------- clips ----------
/** Pair a clip with its wind-up-free twin. */
function pair(K, dur, fastDur, t0, wind, post) {
  return {
    full: K.clip(dur, [[0, {}], [t0, wind, 'out'], ...post, [1, {}]]),
    fast: K.clip(fastDur, [[0, wind], ...post.map(([t, p, e]) => [((t - t0) / (1 - t0)) * 0.95, p, e]), [1, {}]]),
  };
}

// ---------- hovering gas bags ----------
export const GK = channels(['swell', 'gas', 'alt', 'altY', 'jit']);

export function gasAnim(o = {}) {
  const K = GK, { clip, gen } = K, k = o.k ?? 1;
  const crouch = { y: -0.08, sq: 0.12, lean: 0.2, swell: -0.5, gas: -0.4 };
  const roar = { y: 0.08, lean: -0.25, swell: 1, gas: 1, mouth: 1.1, angry: 0.8, shake: 0.5, alt: 1 };
  const wind = { z: -0.14 * k, y: 0.05, lean: -0.35, sq: 0.1, swell: 0.3, twist: -0.5, angry: 1, mouth: 0.2, alt: -1 };
  const ram = { z: 0.3 * k, y: -0.03, lean: 0.28, sq: -0.1, twist: 0.4, angry: 1, mouth: 1, gas: 0.6, alt: 1 };
  const thud = { ...ram, z: 0.26 * k, sq: 0.16, lean: 0.22, mouth: 0.6, gas: 0.8 };
  const inhale = { z: -0.1 * k, y: 0.04, lean: -0.35, swell: 1.3, gas: -0.6, angry: 0.8, mouth: 0.1, glow: 0.3, alt: -1 };
  const blow = { z: 0.08 * k, lean: 0.15, swell: -0.5, sq: -0.05, gas: 1.2, angry: 1, mouth: 1.2, shake: 0.6, glow: 0.4, alt: 1 };
  const blow2 = { ...blow, z: 0.05 * k, swell: -0.3, shake: 0.35, gas: 1 };
  const hit = { z: -0.14, y: 0.03, lean: -0.4, roll: 0.25, sq: 0.12, hurt: 1, mouth: 0.8, gas: 0.8, alt: -1 };
  const ko = { down: 1, lean: -0.5, roll: o.koRoll ?? 0.6, spin: 0.25, swell: -1, sq: 0.16, blink: 1, mouth: 0.4, altY: -1 };
  const brace = { y: -0.06, z: -0.05, lean: 0.15, sq: 0.1, swell: 0.8, angry: 1, blink: 0.15, mouth: -1, gas: -0.3, alt: -0.5 };
  const joy = { happy: 1, mouth: 0.9, blush: 1, gas: 0.5 };
  const air = { ...joy, y: 0.2, sq: -0.1, lean: -0.15, swell: 0.4, altY: 1 };
  const dip = { ...joy, y: -0.06, sq: 0.14, mouth: 0.6, altY: -0.6 };
  const A = pair(K, 0.75, 0.55, 0.3, wind, [[0.45, ram, 'snap'], [0.55, thud, 'out'], [0.7, { ...thud, sq: 0.02, z: 0.2 * k }]]);
  const B = pair(K, 1.0, 0.8, 0.28, inhale, [[0.4, blow, 'snap'], [0.78, blow2]]);
  const clips = {
    intro: clip(1.3, [[0, { ...crouch, sq: 0.2, swell: -1, blink: 1, spin: -1.2 }], [0.3, { y: 0.16, sq: -0.1, spin: 0, swell: 0.3, wide: 0.6, mouth: 0.6, gas: 0.6 }, 'out'],
      [0.42, { ...crouch, angry: 0.6 }, 'in'], [0.58, roar, 'back'], [0.82, { ...roar, shake: 0.3, swell: 0.7 }], [1, {}]]),
    attack: A.full, shoot: B.full,
    charge: clip(1.1, [[0, {}], [0.25, { ...crouch, swell: 0.4, angry: 1, blink: 0.3, glow: 0.4, shake: 0.4, mouth: -1 }, 'out'],
      [0.85, { y: 0.08, lean: -0.15, swell: 1.8, angry: 1, wide: 0.6, mouth: -1, glow: 1, shake: 1.1, gas: 0.7, jit: 1, alt: 0.6 }], [1, { swell: 0.6, glow: 0.3 }]]),
    hit: clip(0.6, [[0, { ...hit, z: -0.04, sq: 0.22, swell: -0.6 }], [0.2, { ...hit, sq: -0.08 }, 'snap'], [0.55, { z: -0.04, lean: 0.12, roll: -0.1, sq: 0.06, angry: 0.7, blink: 0.3 }], [1, {}]], { scaled: true }),
    faint: clip(1.2, [[0, hit], [0.2, { ...hit, z: -0.08, roll: -0.3, sq: 0, gas: 1.2 }, 'out'], [0.42, { y: 0.02, roll: 0.3, lean: -0.1, blink: 0.6, mouth: 0.5, swell: -0.6, gas: 1, jit: 1 }],
      [0.74, { ...ko, sq: 0.26 }, 'in'], [0.85, { ...ko, y: 0.06, sq: 0.05 }, 'out'], [1, ko, 'in']], { hold: true }),
    guard: clip(0.9, [[0, {}], [0.2, { ...brace, sq: 0.16, glow: 0.3 }, 'back'], [0.78, { ...brace, shake: 0.2 }], [1, {}]]),
    happy: clip(1.4, [[0, {}], [0.1, dip, 'out'], [0.28, { ...air, roll: 0.2 }, 'out'], [0.44, dip, 'in'], [0.62, { ...air, roll: -0.2 }, 'out'], [0.78, dip, 'in'], [1, {}]]),
    taunt: gen(1.4, 28, (t) => { const e = envelope(t, 0.15, 0.85), s = Math.sin(t * TAU * 4); return { y: (0.05 + s * 0.03) * e, lean: -0.25 * e, roll: Math.sin(t * TAU * 2) * 0.15 * e, mouth: (0.6 + 0.4 * s) * e, angry: 0.5 * e, swell: (0.4 + 0.3 * s) * e, gas: 0.6 * e, alt: s * e }; }),
  };
  const fidgets = [
    // a sudden vent of gas
    clip(2.2, [[0, {}], [0.35, { swell: 1.2, blink: 0.4, mouth: -1, lean: -0.1, shake: 0.2 }], [0.45, { swell: -0.5, gas: 1.2, wide: 1, mouth: 0.7, y: 0.08, roll: 0.15, alt: 1 }, 'snap'], [0.7, { swell: -0.2, gas: 0.5, mouth: 0.3, roll: 0.08 }], [1, {}]]),
    clip(3, [[0, {}], [0.2, { spin: 0.7, roll: 0.1, alt: 1 }], [0.42, { spin: 0.7, roll: 0.1, alt: 1 }], [0.62, { spin: -0.6, roll: -0.1, alt: -1 }], [0.82, { spin: -0.6, roll: -0.1, alt: -1, mouth: 0.4 }], [1, {}]]),
    // a wheezy chuckle
    gen(2.4, 36, (t) => { const e = envelope(t, 0.15, 0.8), s = Math.sin(t * TAU * 6); return { y: s * 0.025 * e, lean: -0.18 * e, happy: e, mouth: (0.5 + 0.35 * s) * e, swell: s * 0.3 * e, gas: 0.3 * e, altY: s * e }; }),
    ...(o.fidgets || []),
  ];
  return {
    plan: 'float', fall: 'custom', squash: 1, clips, fast: { attack: A.fast, shoot: B.fast }, fidgets,
    battle: K.battle({ lean: 0.08, angry: 0.45, gas: 0.15 }),
    windup: K.windup({ ...wind, z: -0.1 * k }), strike: K.strike({ ...ram, z: 0.2 * k }),
  };
}

/** cfg: { cy, hover, gas, twistK, extra(c, st) } */
export function gasRig(ctx, cfg) {
  const { B, o, pivot, u } = ctx, g = (n) => GK.get(o, n);
  const gas = makeGas({ ...cfg.gas, floor: cfg.hover, pal: ctx.shiny ? GAS_SHINY : GAS });
  B.root.add(gas.mesh);
  if (ctx.shiny) { u.uAO.value.set(0x88b8c0); u.uLine.value.set(0x123a3a); u.uGlowC.value.set(0x80ffe0); }
  const st = { swell: new Spring(140, 9, 2.5), lx: new Spring(60, 7, 1), ly: new Spring(60, 7, 1), lz: new Spring(60, 7, 1), alt: new Spring(110, 8, 2), altY: new Spring(110, 8, 2),
    inertia: new Inertia(), burst: 0, amt: 1, dn: 0, live: 1, act: 0 };
  return {
    pose(c) {
      const { t, dt, mv, bat } = c;
      const dn = (st.dn = clamp(o.down)), live = (st.live = 1 - dn);
      st.act = damp(st.act, c.clip ? 1 : 0, 8, dt);
      const calm = live * (1 - st.act * 0.6);
      const bob = (Math.sin(t * 2.1) * 0.035 + Math.sin(t * 3.3 + 1) * 0.008) * calm - Math.abs(Math.sin(t * 4)) * 0.02 * bat * calm;
      const sh = o.shake * 0.008;
      const y = cfg.hover * (1 - dn) + o.y + bob;
      const tilt = o.lean + o.tilt * 0.5 + o.hp * 0.5 + Math.sin(t * 1.3) * 0.03 * calm;
      const roll = o.roll + o.side * 0.5 + o.hr * 0.8 + Math.sin(t * 1.1 + 2) * 0.04 * calm;
      spinAbout(pivot, cfg.cy, o.x + Math.sin(t * 71) * sh, y + Math.sin(t * 83) * sh * 0.6, o.z + o.hz, tilt, o.spin + o.twist * (cfg.twistK ?? 0.6) + o.hyaw * 0.7, roll);

      const v = st.inertia.step(o, dt);
      if (dt > 0) { st.lx.v -= v.x * dt * 8; st.ly.v -= v.y * dt * 8; st.lz.v -= v.z * dt * 8; }
      st.lx.step(0, dt); st.ly.step(0, dt); st.lz.step(0, dt);
      const breath = Math.sin(t * 2.1 - 0.8) * 0.12 * live;
      const sw = st.swell.step(g('swell') + o.puff + breath, dt);
      st.alt.step(g('alt'), dt); st.altY.step(g('altY'), dt);
      B.hips.position.copy(B.hips.userData.rest); B.hips.rotation.set(0, 0, 0);
      const s = 1 + sw * (sw > 0 ? 0.11 : 0.08);
      B.hips.scale.setScalar(s);
      cfg.extra?.(c, st);

      st.burst = damp(st.burst, Math.max(0, g('gas')), 10, dt);
      const want = (1 - smooth(0.1, 0.8, dn)) * (1 + Math.min(0, g('gas')) * 0.6);
      st.amt = dt > 0 ? damp(st.amt, want, 8, dt) : want;
      gas.u.uG.value.set(t, st.burst, st.amt, s);
      gas.u.uLag.value.set(st.lx.x * 0.12, st.ly.x * 0.12, st.lz.x * 0.15 - mv * 0.12);
      u.uFx.value.set(clamp(g('jit')), st.burst, o.mouth, st.chat || 0);
    },
    flash: (cc, v) => gas.flash(cc, v),
    dispose: () => gas.dispose(),
  };
}

// ---------- sludge ----------
/** Allocation-light distance to a set of baked primitives. */
export function field(prims) {
  const L = prims.map((P) => {
    const [ax, ay, az] = P.a, [bx, by, bz] = P.b;
    const c = P.type === 1 ? [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2] : P.a;
    const br = P.type === 1 ? Math.hypot(bx - ax, by - ay, bz - az) / 2 + Math.max(P.r[0], P.r[1]) : Math.hypot(...P.r) + (P.type === 4 ? P.r[0] : 0);
    return { ...P, c, br };
  });
  const one = (P, x, y, z) => {
    const wx = x - P.a[0], wy = y - P.a[1], wz = z - P.a[2], r = P.r;
    if (P.type === 1) {
      let qx = wx, qy = wy, qz = wz;
      if (P.flat !== 1) { const u = P.up, h = (qx * u[0] + qy * u[1] + qz * u[2]) * (1 / P.flat - 1); qx += u[0] * h; qy += u[1] * h; qz += u[2] * h; }
      const bx = P.b[0] - P.a[0], by = P.b[1] - P.a[1], bz = P.b[2] - P.a[2];
      const t = clamp((qx * bx + qy * by + qz * bz) / Math.max(bx * bx + by * by + bz * bz, 1e-9));
      return (Math.hypot(qx - bx * t, qy - by * t, qz - bz * t) - lerp(r[0], r[1], t)) * Math.min(1, P.flat);
    }
    const lx = wx * P.ax[0] + wy * P.ax[1] + wz * P.ax[2], ly = wx * P.ay[0] + wy * P.ay[1] + wz * P.ay[2], lz = wx * P.az[0] + wy * P.az[1] + wz * P.az[2];
    if (P.type === 4) return Math.hypot(Math.hypot(lx, lz) - r[0], ly) - r[1];
    if (P.type === 2) { const ex = Math.abs(lx) - r[0] + P.round, ey = Math.abs(ly) - r[1] + P.round, ez = Math.abs(lz) - r[2] + P.round; return Math.hypot(Math.max(ex, 0), Math.max(ey, 0), Math.max(ez, 0)) + Math.min(Math.max(ex, ey, ez), 0) - P.round; }
    if (P.type === 3) return ly;
    const k0 = Math.hypot(lx / r[0], ly / r[1], lz / r[2]), k1 = Math.hypot(lx / (r[0] * r[0]), ly / (r[1] * r[1]), lz / (r[2] * r[2]));
    return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
  };
  return (x, y, z) => {
    let d = 1e3;
    for (const P of L) {
      if (Math.hypot(x - P.c[0], y - P.c[1], z - P.c[2]) - P.br > d) continue;
      d = Math.min(d, one(P, x, y, z));
    }
    return d;
  };
}
/** Run fn and return the additive primitives it created. */
export function collect(S, fn) { const n = S.prims.length; fn(); return S.prims.slice(n).filter((p) => p.op === 0); }

/** First surface point hit by a ray cast inward from outside. */
export function hit(S, from, dir) {
  const d = norm(dir); let t = 0;
  for (let i = 0; i < 300; i++) { const s = S.dist(add(from, d, t), 0); if (s < 1e-4) break; t += Math.max(s * 0.8, 0.0005); }
  const at = add(from, d, t);
  return { at, n: S.normal(at) };
}

/**
 * Mouth cavity built from ellipsoids and capsules, carved from the sculpt and mirrored in GLSL.
 * shapes: [{ c, r } | { a, b, r0, r1 }]
 */
export function cavity(shapes, k = 0.02) {
  const g = shapes.map((s, i) => {
    const e = s.c ? `wEll3(p-${v3(s.c)}, ${v3(s.r)})` : `wCone3(p, ${v3(s.a)}, ${v3(s.b)}, ${f(s.r0)}, ${f(s.r1)})`;
    return i ? `d = cSmin(d, ${e}, .03);` : `d = ${e};`;
  }).join('\n');
  const prims = [];
  return {
    glsl: `float wCav(vec3 p){ float d; ${g} return d; }`,
    carve(S) {
      const n = S.prims.length;
      S.carve(() => { for (const s of shapes) s.c ? S.ball(s.c, s.r) : S.limb(s.a, s.b, s.r0, s.r1); }, k);
      prims.push(...S.prims.slice(n)); this.dist = field(prims);
    },
  };
}

/** Wavy sludge bands. */
export const SLUDGE = /* glsl */`
// Tapered wavy strokes stacked along h (in band units); a is the angle around the form.
float wBands(float h, float a, float w, float seed, float n){
  float d = 1.;
  for (int k=-1;k<=1;k++){
    float i = floor(h)+float(k);
    float r1 = hdHash(vec2(i+20., seed)), r2 = hdHash(vec2(seed+3., i*1.7+20.));
    float c = i + .5 + (r1-.5)*.3 + sin(a*2.+r1*6.28)*.12;
    float env = sin(a*n + r2*6.28)*.5+.5;
    env = smoothstep(.1,.75,env);
    float ww = w*(.7+.6*r2)*env;
    d = min(d, abs(h-c)-ww + (1.-step(.02,env))*.5);
  }
  return d;
}
float wWave(float a, float y, float s){
  return sin(a*2.+s+y*2.)*.22 + sin(a*4.-s*2.+y*4.)*.1;
}
`;

export const SLUDGE_LOOK = {
  base: { c: 0xa992c8, c2: 0x9278b6, lo: 0, hi: 0.9, spec: 0.06 },
  colors: { band: { c: 0x8066a6, c2: 0x72589e, lo: 0, hi: 0.9 }, arm: 0xa992c8 },
  shiny: { base: { c: 0x90c890, c2: 0x74b07e }, band: { c: 0x5e9a6c, c2: 0x528a62 }, arm: 0x90c890 },
  line: 0x2c1a40, ao: 0x9c84bc, glow: 0xc890ff,
  shade: { rim: 0.5, soft: 0.22, ramp: -0.08, spec: 0.03, gloss: 20 },
};

/** A wavy roll of sludge around the vertical axis. */
export function fold(S, { y, rx, rz = rx, th, x = 0, z = 0, ph = 0, amp = 0.02, from = 0, to = TAU, tilt = 0, k = 0.05, n = 14 }) {
  const pts = [], R = [];
  const full = to - from > 6.2;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = lerp(from, to, t);
    pts.push([x + Math.sin(a) * rx, y + Math.sin(a * 3 + ph) * amp + Math.cos(a) * tilt, z + Math.cos(a) * rz]);
    R.push(th * (1 + 0.12 * Math.sin(a * 4 + ph)) * (full ? 1 : 0.45 + 0.55 * Math.sin(Math.PI * t)));
  }
  S.tube(pts, R, { k, inner: th * 0.4, sub: 2 });
}

/** Planar decal frame at a surface hit. */
export function decalAt(h, front = 0.3, src = 'p') {
  const N = V(h.n).lerp(new THREE.Vector3(0, 0, 1), front).normalize();
  const R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize(), U = new THREE.Vector3().crossVectors(N, R);
  return `vec3 ed_ = ${src}-${v3(h.at)}; vec2 e = vec2(dot(ed_, ${v3(R)}), dot(ed_, ${v3(U)})); float eD = dot(ed_, ${v3(N)});`;
}

/**
 * Gooey arm fused to the body. pts: [shoulder, elbow, wrist, palm]. Builds bones sh/el/wr + side.
 * o: { r: radii, fingers: [[spread, len, lift]], fr, palm, up, rolls, root, k }
 */
export function gooArm(S, side, parent, pts, o) {
  const [sh, el, wr, pa] = pts, names = ['sh' + side, 'el' + side, 'wr' + side];
  S.bone(names[0], parent, sh); S.bone(names[1], names[0], el); S.bone(names[2], names[1], wr);
  const D = V(pa).sub(V(wr)).normalize();
  let U = V(o.up || [0, 1, 0]); const X = new THREE.Vector3().crossVectors(U, D).normalize(); U = new THREE.Vector3().crossVectors(D, X);
  const H = (a, b = 0, c = 0) => arr(V(pa).addScaledVector(D, a).addScaledVector(X, b).addScaledVector(U, c));
  const prims = collect(S, () => S.with({ group: 'arm' + side }, () => {
    const r = o.r;
    S.limb(add(sh, norm([sh[0] - el[0], sh[1] - el[1], sh[2] - el[2]]), o.root ?? 0.08), sh, r[0] * 1.1, r[0], { bone: names[0], k: o.k ?? 0.08 });
    S.tube([sh, mix3(sh, el, 0.5), el, mix3(el, wr, 0.5), wr], [r[0], r[1], r[1] * 0.95, r[2], r[2] * 0.95], { bones: [names[0], names[0], names[1], names[1]], k: 0.05, inner: 0.03 });
    // soft rolls along the arm
    for (const t of o.rolls || []) {
      const p = t < 0.5 ? mix3(sh, el, t * 2) : mix3(el, wr, t * 2 - 1), d = t < 0.5 ? norm(add(el, sh, -1)) : norm(add(wr, el, -1));
      const rr = lerp(r[0], r[2], t) * 1.12;
      S.ball(p, [rr, rr, rr * 0.55], { dir: d, k: 0.035, bone: names[t < 0.5 ? 0 : 1] });
    }
    S.with({ bone: names[2] }, () => {
      S.limb(wr, pa, r[2] * 0.95, r[3], { k: 0.04 });
      S.ball(pa, [o.palm[0], o.palm[1], o.palm[2]], { dir: arr(D), up: arr(U), k: 0.04 });
      for (const [sp, len, lift = 0, th = 1] of o.fingers) {
        const a = H(o.palm[2] * 0.3, sp * 0.6, 0), b = H(o.palm[2] * 0.5 + len * 0.55, sp * 1.05, lift * 0.3), c = H(o.palm[2] * 0.5 + len, sp * 1.35, lift);
        S.tube([a, b, c], [o.fr * 1.15 * th, o.fr * th, o.fr * 0.95 * th], { k: 0.03, inner: 0.015 });
      }
    });
  }));
  const len = [0]; for (let i = 1; i < 4; i++) len.push(len[i - 1] + V(pts[i]).distanceTo(V(pts[i - 1])));
  return { side, names, parent, pts, len, dist: field(prims) };
}

/** Arc length of the closest point on an arm. */
function along(A, p) {
  let best = 1e9, s = 0;
  for (let i = 0; i < 3; i++) {
    const a = A.pts[i], b = A.pts[i + 1], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz;
    let t = ((p.x - a[0]) * bx + (p.y - a[1]) * by + (p.z - a[2]) * bz) / l2; t = clamp(t, i ? 0 : -1, i < 2 ? 1 : 3);
    const d = Math.hypot(p.x - a[0] - bx * t, p.y - a[1] - by * t, p.z - a[2] - bz * t);
    if (d < best) { best = d; s = A.len[i] + t * Math.sqrt(l2); }
  }
  return s;
}
export const armGLSL = (A, name, src = 'p') => {
  const seg = (i) => `{ vec3 a=${v3(A.pts[i])}, b=${v3(add(A.pts[i + 1], A.pts[i], -1))}; float t=clamp(dot(${src}-a,b)/dot(b,b), 0., ${i < 2 ? '1.' : '3.'}); float d=length(${src}-a-b*t); if (d<bd_){ bd_=d; ${name}=${f(A.len[i])}+t*length(b); } }`;
  return `float ${name}=0.; { float bd_=1e3; ${seg(0)}${seg(1)}${seg(2)} }`;
};

/**
 * Smooth skin for a sludge body. cfg: { body: field, chain: [base, mid, top], y: [[a,b],[c,d]],
 * jaw(p) -> 0..1, arms }
 */
export function sludgeSkin(sk, cfg) {
  const P1 = sk.geo.attributes.aP0, [b0, b1, b2] = cfg.chain;
  sk.each((p, w, i) => {
    const db = cfg.body(p.x, p.y, p.z);
    let arm = null, da = 1e3;
    for (const A of cfg.arms) { const d = A.dist(p.x, p.y, p.z); if (d < da) { da = d; arm = A; } }
    const k1 = smooth(cfg.y[0][0], cfg.y[0][1], p.y), k2 = smooth(cfg.y[1][0], cfg.y[1][1], p.y);
    let W = { [b0]: 1 - k1, [b1]: k1 * (1 - k2), [b2]: k2 };
    const jw = cfg.jaw ? cfg.jaw(p) : 0;
    if (jw > 0) { W.maw = jw; for (const k of cfg.chain) W[k] *= 1 - jw; }
    let aw = 0;
    if (arm) {
      const diff = db - da;
      aw = smooth(-0.02, cfg.armSoft ?? 0.07, diff);
      // clear the parent's siblings away before the arm takes over
      const clear = smooth(-0.12, -0.02, diff);
      if (clear > 0) {
        let moved = 0;
        for (const k in W) if (k !== arm.parent) { moved += W[k] * clear; W[k] *= 1 - clear; }
        W[arm.parent] = (W[arm.parent] || 0) + moved;
      }
      if (aw > 0) {
        for (const k in W) W[k] *= 1 - aw;
        const s = along(arm, p), soft = cfg.joint ?? 0.07;
        const e = smooth(arm.len[1] - soft, arm.len[1] + soft, s), h = smooth(arm.len[2] - soft * 0.7, arm.len[2] + soft * 0.7, s);
        W[arm.names[0]] = aw * (1 - e); W[arm.names[1]] = aw * e * (1 - h); W[arm.names[2]] = aw * h;
      }
      P1.setY(i, clamp(0.5 - diff / 0.3));
    }
    return Object.entries(W);
  });
  sk.blur(cfg.blur ?? 3);
  // enforce one ancestor chain per vertex
  const bones = sk.S.bones, isAnc = (a, b) => { for (let q = b; q >= 0; q = bones[q].parent) if (q === a) return true; return false; };
  sk.each((p, w) => {
    const L = [...w].filter((x) => x[1] > 0.004).sort((a, b) => b[1] - a[1]);
    let leaf = L[0][0];
    for (const [b] of L) if (isAnc(leaf, b)) leaf = b;
    const out = new Map();
    for (const [b, x] of L) { let q = b; while (!isAnc(q, leaf)) q = bones[q].parent; out.set(q, (out.get(q) || 0) + x); }
    return [...out];
  });
}

export const SK = channels(['gape', 'reach', 'melt', 'stretch', 'jit', 'swell']);

export function sludgeAnim(o = {}) {
  const K = SK, { clip, gen } = K, k = o.k ?? 1;
  const crouch = { sq: 0.16, lean: 0.15, up: -0.3, fw: 0.2, gape: -0.5 };
  const roar = { sq: -0.1, stretch: 0.6, lean: -0.2, up: 0.6, fw: -0.5, gape: 1, angry: 0.8, shake: 0.5, swell: 0.5 };
  const wind = { hz: -0.12 * k, lean: -0.3, twist: -0.5, sq: 0.1, upR: 0.8, fwR: -0.7, upL: 0.5, fwL: -0.3, angry: 1, gape: 0.4 };
  const slam = { hz: 0.22 * k, lean: 0.32, hp: -0.25, twist: 0.4, sq: -0.08, reach: 1, upR: 0.15, fwR: 0.6, upL: 0.2, fwL: 0.4, angry: 1, gape: 1 };
  const slam2 = { ...slam, hz: 0.2 * k, sq: 0.12, lean: 0.34, up: -0.05, gape: 0.5, reach: 0.7 };
  const inhale = { hz: -0.08 * k, lean: -0.35, stretch: 0.4, swell: 1, up: 0.4, fw: -0.5, angry: 0.8, gape: -0.6, glow: 0.3 };
  const spit = { hz: 0.12 * k, lean: 0.28, hp: -0.3, swell: -0.4, reach: 0.4, up: 0.1, fw: -0.7, angry: 1, gape: 1.3, shake: 0.6, glow: 0.4 };
  const spit2 = { ...spit, hz: 0.09 * k, shake: 0.35, gape: 1.1 };
  const hit = { hz: -0.12, lean: -0.4, side: 0.25, hr: 0.3, sq: 0.1, up: 0.5, fw: -0.2, hurt: 1, gape: 0.8 };
  const ko = { down: 1, melt: 1, lean: 0.1, side: 0.15, hr: 0.3, up: -0.1, fw: -0.5, blink: 1, gape: -0.3 };
  const brace = { sq: 0.18, hz: -0.04, lean: 0.15, hp: 0.1, up: 0.25, fw: 0.6, bend: 0.6, angry: 1, blink: 0.3, gape: -1 };
  const joy = { happy: 1, gape: 0.7, blush: 1 };
  const air = { ...joy, sq: -0.14, stretch: 0.8, y: 0.06, lean: -0.12, up: 0.85, fw: -0.6 };
  const dip = { ...joy, sq: 0.18, up: 0.3, fw: 0.2, gape: 0.3 };
  const A = pair(K, 0.75, 0.55, 0.3, { ...wind, ...o.wind }, [[0.46, { ...slam, ...o.slam }, 'snap'], [0.58, { ...slam2, ...o.slam2 }, 'out'], [0.72, { ...slam2, ...o.slam2, sq: 0.05 }]]);
  const B = pair(K, 1.0, 0.8, 0.28, inhale, [[0.4, spit, 'snap'], [0.78, spit2]]);
  const clips = {
    intro: clip(1.3, [[0, { melt: 0.8, blink: 1, up: -0.5, gape: -1 }], [0.12, { melt: 0.7, up: -0.4, gape: -0.8 }], [0.32, { sq: -0.15, stretch: 0.8, up: 0.6, fw: -0.4, wide: 0.8, gape: 0.8 }, 'out'],
      [0.44, { ...crouch, angry: 0.6 }, 'in'], [0.6, roar, 'back'], [0.82, { ...roar, shake: 0.3 }], [1, {}]]),
    attack: A.full, shoot: B.full,
    charge: clip(1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, shake: 0.4, fw: 0.6, bend: 0.6 }, 'out'],
      [0.85, { stretch: 0.7, swell: 1.3, lean: -0.15, up: 0.7, fw: -0.4, angry: 1, gape: 1, glow: 1, shake: 1, jit: 1 }], [1, { swell: 0.4, glow: 0.3 }]]),
    hit: clip(0.6, [[0, { ...hit, hz: -0.04, sq: 0.24 }], [0.2, { ...hit, sq: -0.08 }, 'snap'], [0.55, { hz: -0.03, lean: 0.15, side: -0.1, sq: 0.08, angry: 0.7, blink: 0.3 }], [1, {}]], { scaled: true }),
    faint: clip(1.3, [[0, hit], [0.2, { ...hit, side: -0.25, hr: -0.3, sq: 0 }, 'out'], [0.4, { side: 0.2, hr: 0.3, blink: 0.6, gape: 0.4, up: -0.3, melt: 0.15 }],
      [0.8, { ...ko, melt: 1.1 }, 'io'], [1, ko]], { hold: true }),
    guard: clip(0.9, [[0, {}], [0.2, { ...brace, ...o.brace, glow: 0.3 }, 'back'], [0.78, { ...brace, ...o.brace, shake: 0.2 }], [1, {}]]),
    happy: clip(1.4, [[0, {}], [0.1, dip, 'out'], [0.28, { ...air, side: 0.2, hr: 0.2 }, 'out'], [0.44, dip, 'in'], [0.62, { ...air, side: -0.2, hr: -0.2 }, 'out'], [0.78, dip, 'in'], [1, {}]]),
    taunt: gen(1.4, 28, (t) => { const e = envelope(t, 0.15, 0.85), s = Math.sin(t * TAU * 3); return { side: s * 0.25 * e, hr: -s * 0.2 * e, lean: -0.15 * e, upL: (0.6 + s * 0.4) * e, upR: (0.6 - s * 0.4) * e, gape: (0.6 + 0.3 * s) * e, angry: 0.5 * e, sq: s * 0.05 * e }; }),
  };
  const fidgets = [
    gen(2.8, 36, (t) => { const e = envelope(t, 0.2, 0.8), s = Math.sin(t * TAU * 2); return { side: s * 0.3 * e, hr: s * 0.25 * e, upL: s * 0.4 * e, upR: -s * 0.4 * e, sq: 0.05 * Math.cos(t * TAU * 4) * e }; }),
    // big yawn
    clip(2.8, [[0, {}], [0.3, { stretch: 0.6, lean: -0.25, up: 0.7, fw: -0.5, gape: 1.3, blink: 1 }], [0.65, { stretch: 0.7, lean: -0.28, up: 0.8, fw: -0.5, gape: 1.3, blink: 1, shake: 0.2 }], [0.85, { sq: 0.1, gape: -0.5 }], [1, {}]]),
    // slump into a puddle and rise again
    clip(3.2, [[0, {}], [0.3, { melt: 0.6, blink: 0.5, up: -0.5, gape: -0.6 }], [0.6, { melt: 0.65, blink: 1, up: -0.5, gape: -0.6 }], [0.75, { stretch: 0.5, sq: -0.1, wide: 1, up: 0.5, gape: 0.6 }, 'out'], [1, {}]]),
  ];
  return {
    plan: 'serpent', fall: 'custom', squash: 1, cadence: o.cadence ?? 6, clips, fast: { attack: A.fast, shoot: B.fast }, fidgets,
    battle: K.battle({ lean: 0.1, angry: 0.4, up: 0.15, fw: 0.15, gape: 0.15 }),
    windup: K.windup({ ...wind, ...o.wind }), strike: K.strike({ ...slam, ...o.slam, hz: 0.15 * k }),
  };
}

const _v = new THREE.Vector3();
/** cfg: { arms, gape: [close, open], leanK, armK, reach, melt: [xz, y] } */
export function sludgeRig(ctx, cfg) {
  const { B, o, pivot, u } = ctx, g = (n) => SK.get(o, n);
  if (ctx.shiny) { u.uAO.value.set(0x90b8a0); u.uLine.value.set(0x16301e); u.uGlowC.value.set(0x90ff90); u.uMouth.value.set(0x1e2a24); u.uTongue.value.set(0xa8c4b4); }
  const arms = cfg.arms.map((A) => ({ A, rig: new Arm(B[A.names[0]], B[A.names[1]], A.pts[2], B[A.names[2]]), d: V(A.pts[2]).sub(V(A.pts[0])).normalize(), k: A.k ?? 1 }));
  const st = { lx: new Spring(70, 6, 1), lz: new Spring(70, 6, 1), ly: new Spring(90, 6, 1), jaw: new Spring(160, 12, 2), inertia: new Inertia(), act: 0 };
  const lk = cfg.leanK ?? 1, ak = cfg.armK ?? 1;
  return {
    pose(c) {
      const { t, dt, mv, gait } = c;
      const live = 1 - clamp(o.down);
      st.act = damp(st.act, c.clip ? 1 : 0, 8, dt);
      const v = st.inertia.step(o, dt);
      if (dt > 0) { st.lx.v -= v.x * dt * 10; st.ly.v -= v.y * dt * 10; st.lz.v -= v.z * dt * 10; }
      const lx = st.lx.step(0, dt), ly = st.ly.step(0, dt), lz = st.lz.step(0, dt);

      // inchworm crawl
      const gs = Math.sin(gait) * mv, gc = Math.cos(gait) * mv;
      const melt = clamp(g('melt'), 0, 1.2), sw = g('swell') + o.puff * 0.5, str = g('stretch');
      const sq = clamp(o.sq, -0.3, 0.35) + gs * 0.06;
      const [mx, my] = cfg.melt || [1.25, 0.55];
      const sxz = (1 + sq * 0.6 + sw * 0.08 - str * 0.05) * lerp(1, mx, melt), sy = (1 - sq + str * 0.1) * lerp(1, my, melt);
      pivot.scale.set(sxz, sy, sxz * (1 - gs * 0.06));
      const sh = o.shake * 0.007;
      pivot.position.set(o.x + o.hx + Math.sin(t * 71) * sh, Math.max(0, o.y), o.z + o.hz * 0.7);
      pivot.rotation.set(0, o.spin, 0);

      const idle = live * (1 - st.act * 0.5);
      const sway = Math.sin(t * 1.6) * 0.05 * idle, nod = Math.sin(t * 2.2 + 1) * 0.03 * idle;
      const lean = (o.lean + gc * 0.1) * lk, side = o.side * lk + sway + gs * 0.06;
      B.hips.position.copy(B.hips.userData.rest); B.hips.rotation.set(0, o.twist * 0.15, 0);
      B.mid.position.z += o.hz * 0.35 + gc * 0.02;
      B.mid.position.y += str * 0.04 + ly * 0.02;
      B.mid.rotation.set(lean * 0.4 + lz * 0.08, o.twist * 0.4, side * 0.4 + lx * 0.08);
      B.top.position.y += str * 0.04;
      B.top.position.z += o.hz * 0.2;
      B.top.rotation.set(lean * 0.6 + o.hp * 0.6 + nod + lz * 0.2, o.twist * 0.3 + o.hyaw * 0.6, side * 0.5 + o.hr * 0.7 + lx * 0.2);

      const gp = st.jaw.step(g('gape') + o.mouth * 0.6 + Math.sin(t * 2.2) * 0.08 * live, dt);
      const [gc0, go0] = cfg.gape;
      B.maw.rotation.x = gp > 0 ? gp * go0 : Math.max(gp, -1.1) * gc0;

      for (const { A, rig, d, k } of arms) {
        const s = A.side, sg = rig.sg, ph = t * 2 + (sg > 0 ? 0 : 1.7);
        let el = (o['up' + s] * 0.8 + Math.sin(ph) * 0.07 * idle + ly * 0.4 + gs * sg * 0.15) * ak * k;
        const az = (o['fw' + s] * 0.8 + Math.sin(ph * 0.7) * 0.05 * idle - lz * 0.4 + gc * sg * 0.25) * ak * k;
        el = Math.max(el, -(A.drop ?? 0.25) * (1 - clamp(melt))) + Math.max(0, lean) * 0.6 + Math.max(0, side * -rig.sg) * 0.5;
        rig.pose(el, az, o.bend * 0.6 * k + Math.sin(ph - 1) * 0.06 * idle, 0, ly * 0.5 + Math.sin(ph - 2) * 0.1 * idle);
        const r = g('reach') * (cfg.reach ?? 0.08) * k;
        _v.copy(d).applyQuaternion(rig.up.quaternion);
        rig.up.position.addScaledVector(_v, r * 0.5);
        rig.lo.position.multiplyScalar(1 + r);
        rig.hand.position.multiplyScalar(1 + r);
      }
      u.uFx.value.set(clamp(g('jit')), 0, 0, 0);
    },
  };
}
