// Glowing solid shapes for the rare moves: a dragon's head, a great claw and a sword.
// Geometry and materials are built once and shared.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PREMUL, COMMON, shader } from '../hd/vfx/mats.js';
import { vfxTex } from '../hd/vfx/tex.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cache = {}, pools = {};

// A tapered tube through points. `hot` brightens the part (eyes, edges, fangs).
function tube(pts, rad, { n = 16, sides = 10, flat = 1, hot = 0, up = null } = {}) {
  const cu = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), fr = cu.computeFrenetFrames(n, false), pos = [], uv = [], idx = [], h = [];
  const R = typeof rad === 'function' ? rad : (t) => rad[0] + (rad[1] - rad[0]) * t;
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = cu.getPointAt(t), r = Math.max(0.002, R(t));
    let N = fr.normals[i], B = fr.binormals[i];
    if (up) { const T = cu.getTangentAt(t); N = V(...up).cross(T).normalize(); B = T.clone().cross(N).normalize(); }
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2, p = c.clone().addScaledVector(N, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r * flat);
      pos.push(p.x, p.y, p.z); uv.push(j / sides, t); h.push(typeof hot === 'function' ? hot(t, a) : hot);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aHot', new THREE.Float32BufferAttribute(h, 1));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const both = (f) => [f(1), f(-1)];
const merge = (l) => mergeGeometries(l.flat(3));

// Faces +Z, about 2 units long.
function dragonUpper() {
  return merge([
    tube([[0, 0.05, -0.9], [0, 0.15, -0.3], [0, 0.12, 0.3], [0, 0.05, 0.9], [0, 0.08, 1.25]], (t) => (t < 0.3 ? 0.25 + t * 0.9 : 0.52 - (t - 0.3) * 0.45) * (t > 0.93 ? (1 - t) / 0.07 * 0.8 + 0.2 : 1), { flat: 0.62, up: [0, 1, 0], n: 24, sides: 14 }),
    both((s) => [
      tube([[s * 0.25, 0.35, -0.2], [s * 0.5, 0.75, -0.8], [s * 0.55, 0.95, -1.6]], [0.14, 0.005], { hot: (t) => t * 0.8 }),
      tube([[s * 0.4, 0.1, -0.3], [s * 0.8, 0.2, -0.8], [s * 1.0, 0.35, -1.4]], [0.12, 0.005], { hot: (t) => t * 0.6 }),
      tube([[s * 0.15, 0.3, 0.55], [s * 0.38, 0.42, 0.15], [s * 0.45, 0.45, -0.3]], [0.06, 0.12]),
      tube([[s * 0.33, 0.24, 0.42], [s * 0.43, 0.28, 0.22], [s * 0.47, 0.34, 0.0]], (t) => 0.07 * Math.sin(Math.PI * t) + 0.01, { hot: 2 }),
      tube([[s * 0.2, -0.08, 1.05], [s * 0.2, -0.4, 1.0]], [0.06, 0.005], { hot: 1, n: 4, sides: 6 }),
      tube([[s * 0.27, -0.1, 0.7], [s * 0.27, -0.3, 0.68]], [0.05, 0.005], { hot: 1, n: 4, sides: 6 }),
      tube([[s * 0.2, 0.05, 1.0], [s * 0.7, 0.0, 0.6], [s * 1.0, -0.2, -0.4], [s * 1.1, 0.1, -1.5]], [0.04, 0.005], { hot: 0.7, n: 20, sides: 5 }),
    ]),
    tube([[0, 0.2, 0.95], [0, 0.45, 0.8]], [0.07, 0.005], { n: 4, sides: 6, hot: 0.5 }),
  ]);
}
function dragonJaw() {
  return merge([
    tube([[0, 0, -0.4], [0, -0.05, 0.4], [0, -0.02, 1.1]], (t) => 0.36 - t * 0.22, { flat: 0.4, up: [0, 1, 0], n: 14 }),
    both((s) => tube([[s * 0.16, 0.02, 0.95], [s * 0.16, 0.25, 0.95]], [0.05, 0.005], { hot: 1, n: 4, sides: 6 })),
  ]);
}
// A talon hanging from the origin toward -Y, curving toward +Z.
function talon() {
  return merge([
    tube([[0, 0.6, -0.3], [0, 0.1, 0.15], [0, -0.5, 0.2], [0, -1.1, -0.25]], (t) => 0.2 * (1 - t) ** 0.8 + 0.005, { flat: 1.5, up: [0, 0, 1], n: 20, hot: (t) => t * 1.1 }),
    tube([[0, 1.4, -0.8], [0, 0.9, -0.5], [0, 0.55, -0.28]], [0.12, 0.2], { n: 8 }),
  ]);
}
// A sword along +Y, grip at the origin.
function sword() {
  return merge([
    tube([[0, 0.15, 0], [0, 1.3, 0], [0, 1.6, 0]], (t) => (t < 0.8 ? 0.11 : 0.11 * (1 - t) * 5 + 0.003), { flat: 0.25, up: [0, 0, 1], sides: 4, n: 12, hot: (t, a) => 0.4 + Math.abs(Math.cos(a)) * 0.7 }),
    tube([[-0.32, 0.2, 0], [0, 0.12, 0], [0.32, 0.2, 0]], (t) => 0.03 + 0.04 * Math.sin(Math.PI * t), { n: 10, sides: 6 }),
    tube([[0, -0.25, 0], [0, 0.12, 0]], [0.04, 0.04], { n: 3, sides: 6 }),
    tube([[0, -0.36, 0], [0, -0.22, 0]], (t) => 0.08 * Math.sin(Math.PI * t) + 0.01, { n: 6, sides: 8, hot: 0.8 }),
  ]);
}
const SHAPES = { dragonUpper, dragonJaw, talon, sword };

function material() {
  return shader({ ...PREMUL, side: THREE.DoubleSide,
    uniforms: { uTex: { value: vfxTex() }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uK: { value: new THREE.Vector4() } },
    vertexShader: `attribute float aHot; varying vec3 vN; varying vec3 vW; varying vec3 vL; varying float vH;
      void main(){ vL = position; vH = aHot; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: COMMON + `uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec4 uK; varying vec3 vN; varying vec3 vW; varying vec3 vL; varying float vH;
      void main(){
        float n = texture2D(uTex, vL.zy*vec2(.5,.7)+vec2(uK.y*.9, vL.x*.3)).r;
        float vis = aa(uK.z*1.2-.1, n); if (vis < .01) discard;
        float fr = 1.-abs(dot(snorm(vN), snorm(cameraPosition-vW)));
        float k = fr*.9 + (n-.5)*.5 + vH*.6;
        vec3 c = mix(uC0, uC1, aa(.3, k)); c = mix(c, uC2, aa(.62, k)); c = mix(c, vec3(1.), aa(1.05, k));
        float a = (.72 + fr*.28) * vis * uK.x;
        gl_FragColor = outc(c, a, c*(.25+fr*.6+vH*.5)*uK.w*vis*uK.x);
      }` });
}
function take(shape, pal) {
  const m = pools.m?.pop() || material(), u = m.uniforms;
  u.uC0.value.set(pal[0]); u.uC1.value.set(pal[1]); u.uC2.value.set(pal[2]); u.uK.value.set(1, 0, 0, 1);
  const mesh = new THREE.Mesh((cache[shape] ||= SHAPES[shape]()), m); mesh.frustumCulled = false; mesh.renderOrder = 18;
  return mesh;
}
const give = (mesh) => (pools.m ||= []).push(mesh.material);

/**
 * Spawn a prop. fn(p, k, dt) drives p.obj; set p.a (opacity), p.ero (dissolve), p.glow.
 * For 'dragon', p.jaw opens the mouth in radians.
 */
export function spirit(S, shape, pal, life, fn) {
  const obj = new THREE.Group(), parts = [];
  let jaw = null;
  if (shape === 'dragon') {
    parts.push(take('dragonUpper', pal), take('dragonJaw', pal));
    jaw = new THREE.Group(); jaw.position.set(0, -0.12, -0.3); parts[1].position.set(0, -0.05, 0.3); jaw.add(parts[1]); obj.add(parts[0], jaw);
  } else { parts.push(take(shape, pal)); obj.add(parts[0]); }
  const p = { obj, a: 1, ero: 0, glow: 1, jaw: 0.3, t: 0 };
  const f = S.prop(obj, { life, fn: (f, k, dt) => {
    p.t = f.t; fn?.(p, k, dt); if (jaw) jaw.rotation.x = p.jaw;
    for (const m of parts) m.material.uniforms.uK.value.set(p.a, f.t, p.ero, p.glow);
  }, end: () => parts.forEach(give) });
  p.kill = () => f.kill(); p.fx = f;
  return p;
}

// A straight, lens-shaped cut along Y with the same layout as the kit's claw.
export function cutGeo() {
  if (cache.cut) return cache.cut;
  const pos = [], uv = [], idx = [], nu = 4, nv = 24;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, t = v * 2 - 1, w = 0.1 * Math.max(0, 1 - t * t) ** 1.2;
    pos.push((u * 2 - 1) * w, -t, 0); uv.push(u, v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return (cache.cut = g);
}

// ---------- light sprites ----------
// The shared glyph batch in hd/battle/glyphs.js projects twice and draws off screen, so these
// effects carry their own few sprites.
const KIND = { orb: 0, star: 1, heart: 2, rays: 3, shaft: 4 };
let quad;
function spriteMat(back) {
  return shader({ ...PREMUL, side: THREE.DoubleSide, depthTest: back,
    uniforms: { uTex: { value: vfxTex() }, uC: { value: new THREE.Color() }, uS: { value: new THREE.Vector4() }, uT: { value: new THREE.Vector4() } },
    vertexShader: `uniform vec4 uS; varying vec2 vQ;
      void main(){ vQ = position.xy; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.); vec2 q = position.xy*vec2(uS.y,1.); float c = cos(uS.z), s = sin(uS.z);
        mv.xy += vec2(q.x*c-q.y*s, q.x*s+q.y*c)*uS.x; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: COMMON + `uniform vec3 uC; uniform vec4 uS; uniform vec4 uT; varying vec2 vQ;
      void main(){
        int k = int(uS.w+.5); vec2 q = vQ; float r = length(q), edge = 1.-smoothstep(.7,1.,r), I = uT.y, T = uT.z; vec3 c = uC, g = vec3(0.); float a = 0.;
        if (k==0) { float core = aa(0., .3-r), body = smoothstep(.52,.3,r); a = body*.9; g = (c*exp(-r*3.6)*1.3*edge + c*body*.5)*I; c = mix(c, vec3(1.), core*.85); }
        else if (k==1) { vec2 b = abs(q); float d = (pow(b.x+.001,.55)+pow(b.y+.001,.55)) - .92; a = aa(0.,-d); g = c*(exp(-r*5.)*.8*edge + a*.6)*I; c = mix(c, vec3(1.), smoothstep(0.,.35,-d)); }
        else if (k==2) { vec2 p = q*1.5; p.y += .55; p.x = abs(p.x); float d;
          if (p.y+p.x>1.) d = length(p-vec2(.25,.75))-.3536; else d = sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)), dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);
          d /= 1.5; float fill = aa(0.,-d); a = aa(0.,.08-d); g = c*exp(-max(d,0.)*9.)*.5*edge*I; c = mix(vec3(1.), mix(c, vec3(1.), .3*aa(0., q.y-q.x*.5-.1)), fill); }
        else if (k==3) { float an = atan(q.y,q.x+1e-6)/6.28318+.5; float n = texture2D(uTex, vec2(an*2.+uT.w, .3+T*.03)).b*.6 + texture2D(uTex, vec2(an*3.-uT.w, .7-T*.04)).r*.5;
          float ray = smoothstep(.35,.8, n + (.5+.5*sin(an*6.28318*14.))*.25); g = c*(ray*.8+.15)*pow(max(0.,1.-r),1.6)*smoothstep(0.,.18,r)*I; }
        else { float x = abs(q.x), s = exp(-x*x*5.)*(1.-smoothstep(.6,1.,x)); float n = texture2D(uTex, vec2(q.x*.6+uT.w, q.y*.25-T*.3)).b;
          g = c*s*smoothstep(-1.,-.6,q.y)*(1.-smoothstep(0.,1.,q.y))*(.55+.7*n)*I; }
        gl_FragColor = outc(c, a*uT.x, g*uT.x);
      }` });
}
/** A camera-facing light. fn(it, k, dt) sets it.p, it.size, it.a, it.rot. */
export function sprite(S, kind, p, { c = 0xffffff, s = 1, life = 1, I = 1, sx = 1, delay = 0, fn } = {}) {
  const back = kind === 'rays' || kind === 'shaft', key = back ? 'sb' : 'sf', pool = (pools[key] ||= []);
  const mat = pool.pop() || spriteMat(back), u = mat.uniforms, mesh = new THREE.Mesh((quad ||= new THREE.PlaneGeometry(2, 2)), mat);
  mesh.frustumCulled = false; mesh.renderOrder = back ? 8 : 29; u.uC.value.set(c); u.uT.value.w = Math.random();
  const it = { p: mesh.position.copy(p), size: s, a: 1, rot: 0, sx, t: 0, dead: false };
  S.prop(mesh, { life: life + delay, fn: (f, _, dt) => {
    if (it.dead) return f.kill();
    it.t = f.t - delay; mesh.visible = it.t >= 0; if (it.t < 0) return;
    fn?.(it, Math.min(1, it.t / life), dt); u.uS.value.set(Math.max(0, it.size), it.sx, it.rot, KIND[kind]); u.uT.value.x = it.a; u.uT.value.y = I; u.uT.value.z = it.t;
  }, end: () => pool.push(mat) });
  return it;
}
export const rays = (S, p, r, c, life = 1.2, I = 1) => sprite(S, 'rays', p, { c, life, I, fn: (it, k, dt) => { it.rot += dt * 0.25; it.size = r * (0.7 + 0.3 * (1 - (1 - k) ** 3)); it.a = Math.min(1, k * 6) * (1 - k) ** 1.2; } });
export const shaft = (S, p, h, w, c, life = 1.2, I = 0.8) => sprite(S, 'shaft', V(p.x, h * 0.8, p.z), { c, s: h, life, I, fn: (it, k) => { it.a = Math.min(1, k * 5) * (1 - k * k); it.sx = (w / h) * (1 - k * 0.4); } });
/** A sprite flung outward or drifting up. */
export function mote(S, kind, p, v, o = {}) {
  const from = p.clone(), drag = o.drag || 0;
  return sprite(S, kind, p, { ...o, fn: (it, k) => {
    const d = drag ? (1 - Math.exp(-drag * it.t)) / drag : it.t; it.p.copy(from).addScaledVector(v, d); if (o.sway) it.p.x += Math.sin(it.t * 5) * o.sway * 0.3;
    it.size = o.s * Math.min(1, it.t / 0.15) * (1 - 0.4 * k); it.a = Math.min(1, (1 - k) / 0.35); it.rot = (o.spin || 0) * it.t;
  } });
}
