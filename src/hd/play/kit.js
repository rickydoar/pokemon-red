import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, shader, QUALITY } from '../shared.js';

// Geometry and material helpers shared by the overworld props.

export const TAU = Math.PI * 2;
export const seg = (n, min = 6) => Math.max(min, Math.round(n * Math.min(1.2, Math.max(0.6, QUALITY.k))));
export const count = (n, min = 1) => Math.max(min, Math.round(n * QUALITY.k));

const _c = new THREE.Color(), _c2 = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Collects colored parts into one vertex-colored geometry. */
export class Parts {
  constructor() { this.list = []; }
  /** o: { p:[x,y,z], r:[x,y,z], s: n|[x,y,z], glow: 0..1, grad: [color, y0, y1], paint(x,y,z,color) } */
  add(geo, color, o = {}) {
    const g = geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    const s = o.s ?? 1, sc = Array.isArray(s) ? s : [s, s, s];
    _m.compose(_p.set(...(o.p || [0, 0, 0])), _q.setFromEuler(_e.set(...(o.r || [0, 0, 0]))), _s.set(...sc));
    g.applyMatrix4(_m);
    const P = g.attributes.position, n = P.count, col = new Float32Array(n * 3), gl = new Float32Array(n);
    _c.set(color); if (o.grad) _c2.set(o.grad[0]);
    const t = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      t.copy(_c);
      if (o.grad) t.lerp(_c2, THREE.MathUtils.clamp((y - o.grad[1]) / (o.grad[2] - o.grad[1]), 0, 1));
      if (o.paint) o.paint(x, y, z, t);
      col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; gl[i] = o.glow || 0;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1));
    g.clearGroups();
    this.list.push(g);
    return this;
  }
  build() { const g = mergeGeometries(this.list); g.computeBoundingSphere(); return g; }
}

/** Tapered tube along a list of points. radius(t) in 0..1. */
export function tube(pts, radius, n = 48, sides = 10, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))));
  const fr = curve.computeFrenetFrames(n, false), pos = [], idx = [], v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = curve.getPointAt(t), r = Math.max(0.0005, radius(t));
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU;
      v.copy(c).addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r * flat);
      pos.push(v.x, v.y, v.z);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) {
    const a = i * sides + j, b = i * sides + ((j + 1) % sides);
    idx.push(a, b, a + sides, b, b + sides, a + sides);
  }
  // caps
  for (const [i, flip] of [[0, 1], [n, 0]]) {
    const c = curve.getPointAt(i / n), ci = pos.length / 3; pos.push(c.x, c.y, c.z);
    for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); idx.push(...(flip ? [ci, b, a] : [ci, a, b])); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export const lathe = (pts, n = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

/** Smooth lumpy blob with welded normals. */
export function blob(detail = 3, amp = 0.12, seed = 1) {
  const g = new THREE.SphereGeometry(1, 8 * detail, 6 * detail), P = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize();
    const k = 1 + amp * (Math.sin(v.x * 2.6 + seed) * Math.sin(v.y * 3.1 + seed * 2) + 0.6 * Math.sin(v.z * 4.3 + v.x * 2 + seed * 3));
    P.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

let propMat, lineMat;
/** Vertex-colored stylized surface. aGlow adds self-illumination. */
export function propMaterial() {
  return (propMat ||= toon({
    vertexColors: true, character: true, key: 'play-prop', rim: 0.45, spec: 0.18, gloss: 30, soft: 0.16, amb: 1.15,
    vhead: 'attribute float aGlow; varying float vGlow;', vert: 'vGlow = aGlow;',
    fhead: 'varying float vGlow;',
    outc: `{
      vec3 V = normalize(vViewPosition);
      float fr = 1.-max(dot(normal,V),0.);
      outgoingLight = max(outgoingLight, diffuseColor.rgb*.42);
      outgoingLight += diffuseColor.rgb*vGlow*(1.1+.25*sin(uTime*3.+vHdW.y*4.));
      outgoingLight += mix(diffuseColor.rgb, vec3(1.,.9,.7), .5)*smoothstep(.6,.85,fr)*(.12+vGlow*.8);
    }`,
  }));
}
export function lineMaterial() {
  return (lineMat ||= toon({
    vertexColors: true, character: true, side: THREE.BackSide, key: 'play-line',
    vert: `{ vec4 mv = modelViewMatrix*vec4(transformed,1.); float sc = max(length(modelMatrix[0].xyz), 1e-3);
      transformed += normalize(objectNormal)*(clamp(-mv.z*.0022, .004, .03)/sc); }`,
    outc: 'outgoingLight = diffuseColor.rgb*diffuseColor.rgb*.3 + vec3(.02,.015,.03);',
  }));
}
export function propMesh(geo, { shadow = true, line = true } = {}) {
  const m = new THREE.Mesh(geo, propMaterial()); m.castShadow = shadow;
  if (line && !QUALITY.low) { const l = new THREE.Mesh(geo, lineMaterial()); l.userData.noReflect = true; m.add(l); }
  return m;
}

// ---------- glow sprites ----------
const quad = new THREE.PlaneGeometry(2, 2);
const flatQuad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

const GLOW_V = `varying vec2 vUv; varying vec3 vW; uniform float uBill;
void main(){ vUv = uv*2.-1.; vec4 c = modelMatrix*vec4(0.,0.,0.,1.);
  if (uBill > .5) { float s = length(modelMatrix[0].xyz); vec4 mv = viewMatrix*c; mv.xy += position.xy*s; vW = c.xyz; gl_Position = projectionMatrix*mv; }
  else { vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; } }`;
const GLOW_F = `varying vec2 vUv; varying vec3 vW; uniform vec3 uCol; uniform float uA; uniform float uMode; uniform float uPh;
float fogK(){ return exp(-length(vW-cameraPosition)*uFogDensity*.6); }
void main(){
  float r = length(vUv); if (r > 1.) discard;
  float a = 0.; vec3 c = uCol;
  if (uMode < .5) { // soft halo
    a = pow(1.-r, 2.4)*.9 + smoothstep(.5,0.,r)*.15;
  } else if (uMode < 1.5) { // ground sigil with an expanding pulse
    float ang = atan(vUv.y, vUv.x+1e-5);
    float ring = smoothstep(.035,0.,abs(r-.62));
    float dash = smoothstep(.03,0.,abs(r-.74))*step(.35, fract(ang*1.2732+uTime*.12));
    float p = fract(uTime*.55+uPh);
    float wave = smoothstep(.08,0.,abs(r-p*.95))*(1.-p);
    a = ring*.8 + dash*.5 + wave*.7 + pow(1.-r,2.)*.45;
  } else if (uMode < 2.5) { // four-point glint
    vec2 q = abs(vUv);
    float s = max(0., 1.-(sqrt(q.x)+sqrt(q.y)));
    a = smoothstep(0.,.25,s)*1.6 + pow(1.-r,3.)*.6; c = mix(uCol, vec3(1.), smoothstep(.2,.6,s));
  } else if (uMode < 3.5) { // contact shadow
    gl_FragColor = vec4(uCol, smoothstep(1.,.2,r)*uA); return;
  } else { // plain expanding ring
    a = smoothstep(.16,0.,abs(r-.8))*(.4+.6*smoothstep(.64,.9,r));
  }
  gl_FragColor = vec4(hdDim(c), clamp(a*uA*fogK(),0.,4.));
}`;

const MODES = { halo: 0, sigil: 1, glint: 2, shadow: 3, ring: 4 };
/** Additive glow card. `flat` lays it on the ground. Set .a to change strength. */
export function glow(mode, color, size = 1, { flat = false, power = 1.5, a = 1, depthTest = true } = {}) {
  const col = new THREE.Color(color).multiplyScalar(power);
  const shadow = mode === 'shadow';
  const mat = shader({
    uniforms: { uCol: { value: col }, uA: { value: a }, uMode: { value: MODES[mode] }, uPh: { value: Math.random() }, uBill: { value: flat ? 0 : 1 } },
    vertexShader: GLOW_V, fragmentShader: GLOW_F, transparent: true, depthWrite: false, depthTest,
    blending: shadow ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide,
    polygonOffset: flat, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const m = new THREE.Mesh(flat ? flatQuad : quad, mat); m.scale.setScalar(size); m.userData.noReflect = true; m.renderOrder = shadow ? 1 : 5;
  Object.defineProperty(m, 'a', { get: () => mat.uniforms.uA.value, set: (v) => (mat.uniforms.uA.value = v) });
  return m;
}

/** Column of light rising from y = 0 to 1. */
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0);
export function beam(color, { power = 1.4, a = 1, cover = 0 } = {}) {
  const mat = shader({
    uniforms: { uCol: { value: new THREE.Color(color).multiplyScalar(power) }, uA: { value: a }, uCover: { value: cover } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; varying float vF;
      void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
        vec3 n = normalize(mat3(modelMatrix)*normal); vF = abs(dot(n, normalize(cameraPosition-w.xyz)));
        gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vW; varying float vF; uniform vec3 uCol; uniform float uA; uniform float uCover;
      void main(){
        float h = vUv.y;
        float n = texture2D(uNoise, vec2(vUv.x*2., h*.35-uTime*.12)).r;
        float n2 = texture2D(uNoise, vec2(vUv.x*3.+.3, h*.2-uTime*.2)).g;
        float core = pow(max(vF,0.), 2.2);
        float fall = pow(max(1.-h,0.), 1.6)*smoothstep(0.,.04,h);
        float d = length(vW-cameraPosition);
        float a = core*fall*(.45+.9*n*n2*1.6)*uA*exp(-d*uFogDensity*.25)*smoothstep(1.5,6.,d);
        a = clamp(a, 0., 1.5); gl_FragColor = vec4(hdDim(mix(uCol, vec3(1.4,1.3,1.1), core*core*.12))*a, min(a,1.)*uCover);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const m = new THREE.Mesh(beamGeo, mat); m.userData.noReflect = true; m.renderOrder = 4;
  Object.defineProperty(m, 'a', { get: () => mat.uniforms.uA.value, set: (v) => (mat.uniforms.uA.value = v) });
  return m;
}
