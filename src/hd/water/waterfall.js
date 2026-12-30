import { waterStyle } from './style.js';
import * as THREE from 'three';
import { QUALITY, U, shader } from '../shared.js';
import { rng, clamp, smooth, lerp, noise } from '../../core.js';
import { fallsShape } from './falls-shape.js';
import { strokeTex, foamTex } from './textures.js';
import { waterMaterial, col } from './material.js';
import { KNOBS } from '../gfx/knobs.js';

// Local frame: +Z is downstream, +X runs across the lip, Y is world height.

function ribbon(rows, cols, fn) {
  const pos = [], uv = [], info = [], idx = [];
  const o = { x: 0, y: 0, z: 0, u: 0, v: 0, a: 0, b: 0, c: 0, d: 0 };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    fn(i / cols, j / rows, o);
    pos.push(o.x, o.y, o.z); uv.push(o.u, o.v); info.push(o.a, o.b, o.c, o.d);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  return { pos, uv, info, idx };
}
function merge(parts) {
  const pos = [], uv = [], info = [], idx = [];
  for (const p of parts) { const o = pos.length / 3; for (const v of p.pos) pos.push(v); for (const v of p.uv) uv.push(v); for (const v of p.info) info.push(v); for (const v of p.idx) idx.push(v + o); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

const SHEET_HEAD = /* glsl */`
uniform float uT; uniform sampler2D uStrokeTex; uniform sampler2D uFoamTex;
uniform vec4 uShape; // width, height, scale, feed length
uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uLight;
varying vec2 vW; varying vec4 vI;
`;
// vW: x = meters across, y = travel time coordinate (seconds-ish)
// vI: x = -1..1 across this ribbon, y = drop fraction (<0 on the feeder), z = seed, w = kind

const SHEET_VERT = /* glsl */`
vW = aUv; vI = aInfo;
{
  float fall = clamp(aInfo.y, 0., 1.);
  float wob = sin(aUv.y*4. - uT*4. + aInfo.z*20. + aUv.x*.5)*.6;
  if (aInfo.w < 2.5) transformed.z += wob*.12*uShape.z*smoothstep(0.,.3,fall);
}
`;

const LIGHTING = /* glsl */`
float sh = mix(.45,1.,hdShadow);
vec3 lit = uAmbSky*1.0 + uSunCol*.68*sh + wExtra*.6;
vec3 foamL = uAmbSky*1.0 + uSunCol*(.8*mix(.4,1.,hdShadow)) + wExtra*.6;
`;

const BODY = /* glsl */`
${LIGHTING}
float fall = vI.y; float f = clamp(fall,0.,1.);
float e = abs(vI.x);
float X = vW.x/uShape.z, Y = vW.y;
vec4 colm = texture2D(uStrokeTex, vec2(X/9., Y*.12 - uT*.05));
float sway = (colm.a-.5)*.06 + sin(Y*2.2+X*.8)*.006;
vec4 s1 = texture2D(uStrokeTex, vec2(X/9.+sway, Y*.62 - uT*.62));
vec4 s2 = texture2D(uStrokeTex, vec2(X/6.5+.41-sway, Y*.75 - uT*.9));
vec4 s3 = texture2D(uStrokeTex, vec2(X/10.+.2, Y*.36 - uT*.33));
float onFall = smoothstep(-.03,.05,fall);

// feeder
float feedLine = smoothstep(.35,.6,s2.g)*.5 + smoothstep(.4,.7,s1.b)*.5;
vec3 cFeed = mix(uMid, uDeep, smoothstep(.9,.2,e)*.7)*lit;
cFeed = mix(cFeed, uLight*lit, s1.r*.35);
cFeed = mix(cFeed, foamL, feedLine*.45);
cFeed = mix(cFeed, foamL, smoothstep(.84,.96,e+(s3.a-.5)*.2)*.5);

// falling body: glassy blue at the top turning milky toward the base
float grad = smoothstep(.1,1.,f);
vec3 c = mix(uDeep, uMid, clamp(.2 + (colm.a-.5)*1.3 + grad*.6, 0., 1.));
c = mix(c, uLight, clamp(smoothstep(.3,.9,s1.r)*.55 + grad*.2, 0., 1.));
// broad streams across the width give the sheet volume
float stream = sin(X*1.9 + colm.a*2.5 + 1.3)*.5+.5;
c *= lit*mix(1.05,.8,smoothstep(.55,1.,e))*mix(.86,1.06,stream);
float w1 = smoothstep(.4,.62, s1.g*(.7+grad*.5+stream*.15));
float w2 = smoothstep(.5,.72, s2.g*(.6+grad*.6));
float w3 = smoothstep(.4,.7, s2.b);
float white = max(max(w1*.92, w2*.6), w3*.6);
white = max(white, smoothstep(.6,.85, s3.a*.45 + grad*.45 + s3.r*.2)*.75);
float lb = (fall-.016)/.016;
float lipBand = exp(-lb*lb)*(.35+.65*smoothstep(.3,.7,colm.a));
c = mix(c, foamL, clamp(white,0.,1.));
c = mix(c, foamL*1.1, lipBand*.7);
vec3 outc = mix(cFeed, c, onFall);
outc = mix(outc, foamL, smoothstep(.8,1.02,f+(colm.a-.5)*.3+s1.g*.08));

float edgeN = (colm.a-.5)*.12 + (1.-s1.r)*.05*f;
float a = 1.-smoothstep(.92,.99, e + edgeN*onFall);
a *= mix(smoothstep(-1.,-.5,fall - e*e*.3)*.92, .98, onFall);
if (a < .02) discard;
outgoingLight = outc; diffuseColor.a = a;
`;

const VEIL = /* glsl */`
${LIGHTING}
float f = clamp(vI.y,0.,1.);
float e = abs(vI.x), seed = vI.z, kind = vI.w;
float X = vW.x/uShape.z + seed*31., Y = vW.y;
float sp = .55 + seed*.3;
vec4 s1 = texture2D(uStrokeTex, vec2(X/7., Y*.45 - uT*sp));
vec4 s2 = texture2D(uStrokeTex, vec2(X/5.+.5, Y*.6 - uT*sp*1.35));
float a; vec3 c;
if (kind < .5) {
  float m = smoothstep(.3,.8,s1.r);
  float m2 = smoothstep(.45,.7,s2.g);
  a = (m*.15 + m2*.45)*smoothstep(1.,.6,e)*(.4+.6*f);
  c = mix(uLight*lit*1.1, foamL*1.05, m2);
} else if (kind < 1.5) {
  float shape = 1.-e*e;
  float v = s1.r*.6 + s2.g*.5 + s1.a*.3;
  float m = v*shape + shape*.25;
  a = smoothstep(.42,.6,m)*.75;
  c = mix(uLight*lit*1.15, foamL*1.06, smoothstep(.6,.85,m+f*.15));
} else if (kind > 2.5) {
  // splash tongues leaping up from the plunge
  float h = vI.y;
  vec4 q1 = texture2D(uStrokeTex, vec2(X/6., h*.45 - uT*.55));
  vec4 q2 = texture2D(uFoamTex, vec2(X/5., h*.5 - uT*.45));
  float m = (1.-h)*1.05 + (q1.r*.5+q1.g*.5+q2.b*.5)*.8 - .5;
  a = smoothstep(.4,.62,m)*smoothstep(1.,.75,e)*.85;
  c = mix(foamL*vec3(.78,.9,1.), foamL*1.05, smoothstep(.1,.6,h+q2.r*.3));
  if (a < .01) discard;
  outgoingLight = c; diffuseColor.a = a;
} else {
  a = smoothstep(1.,.9,e)*.95;
  c = mix(uDeep, uMid, s1.r*.8+f*.3)*lit*.8;
  c = mix(c, foamL*.85, max(smoothstep(.7,1.,f)*.6, s2.g*.3));
}
if (kind < 2.5) {
a *= smoothstep(.0,.1,vI.y);
if (kind > .5 && kind < 1.5) a *= smoothstep(.03+seed*.2, .18+seed*.2, vI.y);
if (a < .01) discard;
outgoingLight = c; diffuseColor.a = a;
}
`;

function instanced(base, n, fill) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  const A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) fill(i, A.subarray(i * 4, i * 4 + 4), B.subarray(i * 4, i * 4 + 4));
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4));
  g.instanceCount = n;
  return g;
}
let quad;
const getQuad = () => (quad ||= new THREE.PlaneGeometry(2, 2));

// Distance limits are applied from the scene's render hook, since some callers stop updating
// a waterfall once the viewer is far away.
const FAR = 320; // the reach the overworld gives its own cascades
const watchers = new WeakMap();
function watch(group, cull) {
  let s = group; while (s.parent) s = s.parent;
  if (!s.isScene) return false;
  let list = watchers.get(s);
  if (!list) {
    watchers.set(s, (list = []));
    const prev = s.onBeforeRender;
    s.onBeforeRender = function (r, sc, camera, ...rest) {
      if (camera?.isPerspectiveCamera && !camera.userData.waterReflection) for (const f of list) f(camera.position);
      prev.call(this, r, sc, camera, ...rest);
    };
  }
  list.push(cull);
  return true;
}

export function createFalls(spec, opts) {
  const group = new THREE.Group(); group.name = 'waterfall';
  if (!spec || !Number.isFinite(spec.x) || !Number.isFinite(spec.z)) return { object: group, update() {} };
  const S = fallsShape(spec);
  const { width: W, scale: sc, level, lip, bottom } = S;
  const hw = W / 2, drop = level - bottom;
  const R = rng(Math.floor(Math.abs(spec.x * 73 + spec.z * 151)) + 7);
  group.position.set(S.x, 0, S.z); group.rotation.y = Math.atan2(S.dx, S.dz);
  const ground = (a, x) => S.ground(a, -x);

  // Keep every sheet clear of the rock.
  const clear = new Float32Array(33);
  for (let i = 0; i <= 32; i++) {
    const d = (i / 32) * drop, y = level - d; let a = lip;
    for (let x = -hw * 0.8; x <= hw * 0.81; x += hw / 5) { let t = lip; while (t < 6 && ground(t, x) > y - 0.25) t += 0.1; a = Math.max(a, t); }
    clear[i] = Math.max(i ? clear[i - 1] : -9, d < 0.3 ? lip - 1 : a + 0.35);
  }
  const clearAt = (d) => { const f = clamp(d / drop, 0, 1) * 32, i = Math.min(31, Math.floor(f)); return lerp(clear[i], clear[i + 1], f - i); };
  const path = (d) => Math.max(S.along(d), clearAt(d));

  const feed = 11 * Math.min(1.2, sc);
  // travel coordinate: grows slower than distance as the water accelerates
  const travel = (d) => Math.sqrt(Math.max(0, d) / sc + 0.35) * 0.95 - Math.sqrt(0.35) * 0.95;
  const feedY = (a) => Math.max(level, Math.min(level + 1.5, ground(a, 0) + 0.26));
  const lobe = (x) => (noise(x * 0.4 + 3.1, 1.7) - 0.5) * 1.0;

  // Generic sheet following the fall; withFeed prepends the feeder.
  function sheet({ c = 0, half = hw, off = 0, back = 0, withFeed = false, seed = 0, kind = 0, spread = 0.08, curl = 0.8, start = 0, bow = 0.35 }) {
    const nf = withFeed ? 12 : 0, nd = Math.round(40 * clamp(QUALITY.k, 0.6, 1.2));
    const cols = Math.max(4, Math.round(half * 5));
    return ribbon(nf + nd, cols, (u, v, o) => {
      const j = Math.round(v * (nf + nd)), s = u * 2 - 1;
      let a, y, d, t, fr;
      if (j < nf) {
        const k = j / nf; a = lerp(lip - feed, lip, k); y = feedY(a); d = 0; t = (a - lip) / (4.5 * sc); fr = k - 1;
        const widen = 1 + 0.16 * (1 - smooth(0.75, 1, k));
        o.x = c + s * half * widen; o.y = y; o.z = a;
      } else {
        const k = (j - nf) / nd; d = lerp(start, drop + 0.6, Math.pow(k, 1.7)); fr = d / drop;
        a = path(d); y = level - d; t = travel(d);
        const grow = smooth(0, 0.25, fr);
        a += (off + bow * (1 - s * s) * sc) * smooth(0, 0.12, fr) - back * smooth(0.02, 0.3, fr);
        a += lobe(c + s * half) * sc * grow - curl * sc * Math.pow(Math.abs(s), 3) * grow;
        if (back) a = Math.max(a, clearAt(d) - 0.2);
        o.x = c * (1 + spread * fr) + s * half * (1 + spread * fr); o.y = y; o.z = a;
      }
      o.u = o.x; o.v = t; o.a = s; o.b = fr; o.c = seed; o.d = kind;
    });
  }

  const uT = { value: U.uTime.value };
  const U0 = {
    uT, uStrokeTex: { value: strokeTex() }, uFoamTex: { value: foamTex() },
    uShape: { value: new THREE.Vector4(W, drop, sc, feed) },
    uDeep: { value: col(0x1a6fbf) }, uMid: { value: col(0x3aaee0) }, uLight: { value: col(0x9fe0f5) },
  };
  const sty = waterStyle({ palette: opts?.palette ?? spec.palette });
  if (sty?.custom) {
    U0.uDeep.value = sty.deep.clone().lerp(sty.mid, 0.2);
    U0.uMid.value = sty.mid.clone().lerp(sty.shallow, 0.6);
    U0.uLight.value = sty.clear.clone().lerp(col(0xffffff), 0.3);
  }
  const vhead = SHEET_HEAD + 'attribute vec2 aUv; attribute vec4 aInfo;';
  const add = (geo, mat, order, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; m.receiveShadow = shadow; group.add(m); return m; };

  const veilMat = waterMaterial({ key: 'falls-veil', uniforms: U0, vhead, fhead: SHEET_HEAD, vert: SHEET_VERT, outc: VEIL, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  veilMat.forceSinglePass = true;
  const bodyMat = waterMaterial({ key: 'falls-body', uniforms: U0, vhead, fhead: SHEET_HEAD, vert: SHEET_VERT, outc: BODY, transparent: true, depthWrite: true, side: THREE.DoubleSide });
  bodyMat.forceSinglePass = true;

  // a closed-ish volume: rear face plus the body whose edges wrap back to meet it
  const rear = sheet({ half: hw * 0.86, back: 0.6 * sc, kind: 2, seed: 0.3, curl: 0, bow: 0 });
  const body = merge([sheet({ withFeed: true, curl: 0.55 })]);
  const front = [sheet({ half: hw * 0.92, off: 0.25 * sc, kind: 0, seed: 0.6, curl: 0.4 })];
  const nStr = Math.round(clamp(W * 0.9, 4, 12) * clamp(QUALITY.k, 0.5, 1.2));
  for (let i = 0; i < nStr; i++) {
    const c = lerp(-hw * 0.72, hw * 0.72, (i + R()) / nStr);
    front.push({ off: (0.35 + R() * 0.6) * sc, c, half: (0.5 + R() * 0.7) * sc, kind: 1, seed: R(), curl: 0.25, bow: 0.15, spread: 0.08 });
  }
  const strands = front.slice(1).sort((a, b) => a.off - b.off).map(sheet);

  const land = path(drop);
  // splash skirts in front of and behind the plunge line
  const skirt = (z0, lean, hgt, seed, wid) => ribbon(8, Math.round(W * 3), (u, v, o) => {
    const s = u * 2 - 1, x = s * wid;
    const env = 1 - 0.6 * s * s;
    o.x = x * (1 + v * 0.06); o.y = bottom - 0.3 + v * hgt * env; o.z = z0 + lean * v * v - 0.8 * sc * s * s;
    o.u = x; o.v = v; o.a = s; o.b = v; o.c = seed; o.d = 3;
  });
  // Veil layers on each side of the body share one mesh; triangle order keeps their layering.
  add(merge([rear, skirt(land - 0.3, -0.4 * sc, 3.6 * sc, 0.2, hw * 1.15)]), veilMat, 1);
  add(body, bodyMat, 2);
  add(merge([front[0], ...strands, skirt(land + 0.5 * sc, 0.9 * sc, 3.0 * sc, 0.5, hw * 1.2), skirt(land + 1.3 * sc, 1.2 * sc, 1.8 * sc, 0.8, hw * 1.25)]), veilMat, 3);
  const bounds = new THREE.Sphere(new THREE.Vector3(0, bottom + drop * 0.4, land), Math.max(W, drop) * 1.2);

  // ---------- billowing foam puffs ----------
  const nB = Math.round(clamp(W * 5, 20, 64) * clamp(QUALITY.k, 0.5, 1.2));
  const puffs = [];
  for (let i = 0; i < nB; i++) {
    const x = ((i + R()) / nB * 2 - 1) * hw * 1.15, edge = 1 - (x / (hw * 1.35)) ** 2;
    const layer = R();
    const z = land + (layer * 2.6 - 0.4) * sc;
    const r = (0.8 + R() * 0.8) * sc * (0.65 + 0.45 * edge) * (1.2 - layer * 0.4);
    puffs.push([[x, bottom + (0.3 + R() * 1.3 * (1 - layer * 0.8) * edge) * sc, z, r], [R(), 0.35 + R() * 0.3, (R() - 0.5) * 1.2 * sc, (0.8 + R() * 1.4) * sc]]);
  }
  puffs.sort((a, b) => a[0][2] - b[0][2]);
  const bg = instanced(getQuad(), nB, (i, A, B) => { A.set(puffs[i][0]); B.set(puffs[i][1]); });
  bg.boundingSphere = bounds;
  const puffMat = shader({
    uniforms: { uT, uFoamTex: U0.uFoamTex, uBase: { value: bottom } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT; attribute vec4 iA; attribute vec4 iB; varying vec2 vQ; varying vec2 vS; varying vec3 vP; varying vec2 vM; varying vec3 vL;
    void main(){
      float k = fract(uT*iB.y + iB.x);
      vec3 c = iA.xyz + vec3(iB.z*k, sin(k*3.14159)*.6*iA.w - .2*iA.w, k*iB.w);
      float r = iA.w*(.55+.6*sqrt(k));
      float an = iB.x*6.28 + k*1.5; vQ = mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy; vS = position.xy;
      vec4 w = modelMatrix*vec4(c,1.);
      vec3 right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
      w.xyz += (right*position.x + up*position.y)*r;
      vP = w.xyz; vM = vec2(k, iB.x); vL = mat3(viewMatrix)*uSunDir;
      gl_Position = projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader: `uniform float uT; uniform float uBase; uniform sampler2D uFoamTex; varying vec2 vQ; varying vec2 vS; varying vec3 vP; varying vec2 vM; varying vec3 vL;
    void main(){
      float r = length(vS);
      vec4 n = texture2D(uFoamTex, vQ*.22+vM.y*5.);
      float k = vM.x;
      float dens = (1.-r*r)*1.1 + (n.b-.5)*1.3 - k*.5;
      float a = smoothstep(.15,.38,dens)*smoothstep(0.,.15,k)*(1.-smoothstep(.6,1.,k));
      a *= smoothstep(uBase-.3, uBase+.5, vP.y)*smoothstep(1.,.85,r);
      if (a < .01) discard;
      vec3 N = normalize(vec3(vS + vec2(0.,(n.b-.5)*.9), sqrt(max(1.-r*r,0.))+.2));
      float l = smoothstep(-.1,.55, dot(N, normalize(vL*.6+vec3(0.,.8,.2))));
      l *= mix(.55,1.,smoothstep(uBase, uBase+2.2, vP.y));
      vec3 shade = uAmbSky*1.1 + uSunCol*.1 + vec3(.0,.08,.13);
      vec3 c = mix(shade, uAmbSky + uSunCol*.85, l);
      gl_FragColor = vec4(hdFog(hdDim(c),vP), a*.85);
    }`,
  });
  const blobs = add(bg, puffMat, 5, false);

  // ---------- mist ----------
  const nM = Math.round(clamp(W * 3.2, 14, 44) * clamp(QUALITY.k, 0.5, 1.3));
  const mg = instanced(getQuad(), nM, (i, A, B) => {
    const x = (R() * 2 - 1) * hw * 1.3;
    const high = i % 4 === 0;
    A.set([x, bottom + (high ? 2 + R() * 3 : 0.6 + R() * 1.2) * sc, land + (0.3 + R() * 2.5) * sc, (high ? 2.6 + R() * 1.5 : 1.6 + R() * 1.6) * sc]);
    B.set([R(), 0.12 + R() * 0.12, (high ? 4 : 1.5 + R() * 2.5) * sc, high ? 0.16 : 0.3]);
  });
  mg.boundingSphere = bounds;
  const mistMat = shader({
    uniforms: { uT, uFoamTex: U0.uFoamTex, uBase: { value: bottom } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT; attribute vec4 iA; attribute vec4 iB; varying vec2 vQ; varying vec3 vP; varying vec3 vM;
    void main(){
      float k = fract(uT*iB.y + iB.x);
      vec3 c = iA.xyz + vec3(iA.x*.25*k, iB.z*k, k*3.);
      float r = iA.w*(.6+.8*k);
      float an = iB.x*6.28+uT*.15; vec2 q = mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy;
      vec4 w = modelMatrix*vec4(c,1.);
      vec3 right = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
      w.xyz += (right*position.x + up*position.y)*r;
      vQ = q; vP = w.xyz; vM = vec3(sin(k*3.14159)*iB.w, iB.x, position.y);
      gl_Position = projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader: `uniform float uT; uniform float uBase; uniform sampler2D uFoamTex; varying vec2 vQ; varying vec3 vP; varying vec3 vM;
    void main(){
      float r = length(vQ);
      float n = texture2D(uFoamTex, vQ*.3+vM.y*7.+uT*.01).b;
      float a = smoothstep(1.,.1,r+(n-.5)*.5)*vM.x;
      a *= smoothstep(uBase-.2, uBase+1.2, vP.y);
      vec3 V = cameraPosition-vP; float d = length(V);
      a *= smoothstep(1.,6.,d);
      float s = pow(max(dot(-V/max(d,1e-3),uSunDir),0.),4.);
      vec3 c = uAmbSky*1.1 + uSunCol*(.55+.2*vM.z+.6*s);
      gl_FragColor = vec4(hdFog(hdDim(c),vP), a);
    }`,
  });
  add(mg, mistMat, 6, false);

  // ---------- spray droplets ----------
  const nD = Math.round(clamp(W * 14, 40, 180) * QUALITY.k);
  const dg = instanced(getQuad(), nD, (i, A, B) => {
    const side = i % 14 === 0;
    if (side) { // flung off the edges of the sheet
      const d = drop * (0.1 + R() * 0.6), sx = R() < 0.5 ? -1 : 1;
      A.set([sx * hw * (0.95 + R() * 0.1), level - d, path(d) + 0.2, 0.035 + R() * 0.04]);
      B.set([sx * (0.4 + R() * 1.2), -1 - R() * 2, 0.5 + R() * 1.5, R()]);
    } else {
      A.set([(R() * 2 - 1) * hw * 1.1, bottom + 0.4 * sc, land + R() * 1.2 * sc, 0.03 + R() * 0.045]);
      B.set([(R() - 0.5) * 4, (3 + R() * 4.5) * Math.sqrt(sc), (0.5 + R() * 4) * Math.sqrt(sc), R()]);
    }
  });
  dg.boundingSphere = bounds;
  const dropMat = shader({
    uniforms: { uT, uBase: { value: bottom } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT; uniform float uBase; attribute vec4 iA; attribute vec4 iB; varying vec2 vQ; varying vec3 vP; varying float vA;
    void main(){
      float life = 1.1 + fract(iB.w*7.3)*.7;
      float k = fract(uT/life + iB.w); float t = k*life;
      vec3 g = vec3(0.,-9.8,0.);
      vec3 c = iA.xyz + iB.xyz*t + .5*g*t*t;
      vec3 vel = iB.xyz + g*t;
      vec4 w = modelMatrix*vec4(c,1.);
      vec3 wv = mat3(modelMatrix)*vel;
      vec3 V = cameraPosition-w.xyz; float d = length(V); V/=max(d,1e-3);
      vec3 ax = normalize(wv+vec3(0.,1e-3,0.));
      vec3 sd = cross(ax,V); sd /= max(length(sd),1e-3);
      float r = max(iA.w, d*.0016);
      w.xyz += sd*position.x*r + ax*position.y*(r+length(wv)*.012);
      vQ = position.xy; vP = w.xyz;
      vA = smoothstep(0.,.1,k)*(1.-smoothstep(.7,1.,k))*smoothstep(uBase,uBase+.3,c.y)*min(1., iA.w/r*1.5);
      gl_Position = projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vP; varying float vA;
    void main(){ float a = smoothstep(1.,.4,length(vQ))*vA; vec3 c = uAmbSky*1.1 + uSunCol*1.1; gl_FragColor = vec4(hdFog(hdDim(c),vP), a*.75); }`,
  });
  const drops = add(dg, dropMat, 7, false);

  // ---------- rainbow ----------
  const rr = Math.max(hw * 1.25, 4 * sc);
  const bowMat = shader({
    uniforms: { uT, uC: { value: new THREE.Vector4(hw * 0.25, bottom + 0.5, land + 4 * sc, rr) }, uBase: { value: bottom } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform vec4 uC; varying vec2 vQ; varying vec3 vP;
    void main(){
      vec4 c = modelMatrix*vec4(uC.xyz,1.);
      vec3 V = cameraPosition-c.xyz; V.y=0.; V/=max(length(V),1e-3);
      vec3 right = vec3(V.z,0.,-V.x);
      vQ = vec2(position.x, position.y*.5+.5);
      c.xyz += right*vQ.x*uC.w + vec3(0.,vQ.y*uC.w,0.);
      vP = c.xyz; gl_Position = projectionMatrix*viewMatrix*c;
    }`,
    fragmentShader: `uniform float uT; uniform float uBase; varying vec2 vQ; varying vec3 vP;
    void main(){
      float r = length(vQ);
      float b = (r-.74)/.2; // 0 violet .. 1 red
      float m = smoothstep(0.,.25,b)*(1.-smoothstep(.75,1.,b));
      vec3 c = clamp(abs(mod(clamp(1.-b,0.,1.)*.78*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
      c = c*c;
      float fade = smoothstep(.05,.5,vQ.y)*(.65+.35*sin(vQ.x*3.+uT*.4));
      fade *= mix(1.,.45,smoothstep(-.6,.8,vQ.x));
      float d = length(cameraPosition-vP);
      float fog = exp(-d*uFogDensity*1.1);
      gl_FragColor = vec4(hdDim(c*.16*m*fade*fog*smoothstep(4.,12.,d)), 1.);
    }`,
  });
  // the bow turns about its center to face the viewer
  const q = getQuad(), bowGeo = new THREE.BufferGeometry();
  bowGeo.index = q.index; bowGeo.setAttribute('position', q.attributes.position);
  bowGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(hw * 0.25, bottom + 0.5 + rr / 2, land + 4 * sc), rr * 1.2);
  const bow = add(bowGeo, bowMat, 8, false);
  bow.userData.noReflect = true;

  const center = new THREE.Vector3(S.x, bottom + drop / 2, S.z);
  const cull = (p) => {
    const d = p.distanceTo(center), near = Math.hypot(p.x - S.x, p.z - S.z) < FAR * Math.max(1, KNOBS.dist);
    for (const m of group.children) m.visible = near;
    bow.visible = d < 200; blobs.visible = d < 300; drops.visible = d < 120;
  };
  let watched = false;
  const hook = () => { if (!watched) watched = watch(group, cull); };
  group.addEventListener('added', hook);
  return {
    object: group,
    update(dt = 0, t, camera) {
      uT.value = Number.isFinite(t) ? t : uT.value + (dt > 0 ? dt : 0);
      hook();
      if (camera?.position) cull(camera.position);
    },
  };
}
