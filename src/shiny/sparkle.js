import * as THREE from 'three';
import { shader, QUALITY } from '../hd/shared.js';

// Sparkles for shiny Pokémon. A whole cluster is one draw call and moves entirely on the GPU,
// so it costs nothing per frame and stays smooth on distant, slowly animated creatures.

export const SPARK = { glint: 0, star: 1, ring: 2, glow: 3, rays: 4 };
export const TINTS = [0xffd23a, 0xfff0a0, 0xff8ad0, 0x7ad8ff, 0xffd23a, 0xa8f0a0, 0xc8a0ff];

const VS = /* glsl */`
attribute vec4 aFrom;  // xyz start, w size
attribute vec4 aTo;    // xyz end, w shape
attribute vec4 aT;     // start time, life, loop period (0 = once), spin
attribute vec4 aC;     // rgb, w seed
uniform vec4 uSp;      // clock, use shared clock, minimum size per unit of distance, pull toward camera
uniform vec4 uSp2;     // swirl around the vertical axis, glow, opacity, unused
varying vec2 vQ; varying vec3 vC; varying vec4 vK;
float h1(float n){ return fract(sin(n*91.345)*47453.5453); }
void main(){
  float now = mix(uSp.x, uTime, uSp.y) - aT.x;
  float cyc = 0., t = now;
  if (aT.z > 0.) { cyc = floor(now/aT.z); t = now - cyc*aT.z; }
  float k = t/aT.y;
  vQ = position.xy; vC = aC.rgb; vK = vec4(k, aTo.w, aC.w, 0.);
  if (k < 0. || k > 1.) { gl_Position = vec4(2.,2.,2.,1.); return; }
  float e = 1.-(1.-k)*(1.-k)*(1.-k);
  vec3 p = mix(aFrom.xyz, aTo.xyz, e);
  float ang = uSp2.x*e + (aT.z > 0. ? h1(cyc+aC.w*17.)*6.2832 : 0.);
  float ca = cos(ang), sa = sin(ang); p.xz = vec2(p.x*ca-p.z*sa, p.x*sa+p.z*ca);
  vec4 mv = modelViewMatrix*vec4(p,1.);
  float sc = length(modelMatrix[0].xyz), d = max(-mv.z, .1);
  mv.xyz -= normalize(mv.xyz)*min(uSp.w*sc, d*.5);
  float sh = aTo.w, s = max(aFrom.w*sc, uSp.z*d*step(.001,aFrom.w));
  float a = 1.;
  if (sh < 1.5) {
    // pop open with a little overshoot, twinkle, then close
    float o = clamp(k/.22,0.,1.)-1.; float pop = 1.+2.7*o*o*o+1.7*o*o;
    s *= max(pop,0.)*(1.-smoothstep(.55,1.,k))*(.9+.1*sin(t*22.+aC.w*40.));
    a = 1.-smoothstep(.75,1.,k);
  } else if (sh < 2.5) { s *= mix(.5,1.,e); a = (1.-k)*(1.-k*.5); }
  else { s *= mix(.7,1.,e); a = smoothstep(0.,.15,k)*(1.-smoothstep(.35,1.,k)); }
  float r = aC.w*.8-.4 + aT.w*t;
  float c = cos(r), sn = sin(r);
  mv.xy += vec2(vQ.x*c-vQ.y*sn, vQ.x*sn+vQ.y*c)*s;
  vK.w = a*uSp2.z;
  gl_Position = projectionMatrix*mv;
}`;

const FS = /* glsl */`
uniform vec4 uSp2;
varying vec2 vQ; varying vec3 vC; varying vec4 vK;
float fill(float d){ float w = clamp(fwidth(d), .004, .12); return 1.-smoothstep(-w, w, d); }
// Four-pointed sparkle with concave sides.
float glint(vec2 q, float r, float pinch){ q = abs(q)/r; return (pow(q.x+1e-4, pinch)+pow(q.y+1e-4, pinch)-1.)*.5*r; }
float star5(vec2 p, float r, float rf){
  const vec2 k1 = vec2(.809017,-.587785); const vec2 k2 = vec2(-.809017,-.587785);
  p.x = abs(p.x); p -= 2.*max(dot(k1,p),0.)*k1; p -= 2.*max(dot(k2,p),0.)*k2;
  p.x = abs(p.x); p.y -= r; vec2 ba = rf*vec2(-k1.y,k1.x)-vec2(0,1); float h = clamp(dot(p,ba)/dot(ba,ba),0.,r);
  return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);
}
vec3 prism(float x){ return .55+.45*cos(6.2832*(x+vec3(0.,.33,.67))); }
void main(){
  vec2 q = vQ; float r = length(q), k = vK.x, sh = vK.y, seed = vK.z;
  float edge = 1.-smoothstep(.55,1.,r);
  vec3 c = vC, g = vec3(0.); float a = 0.;
  // a deeper rim of the same hue keeps sparkles readable against bright sky and grass
  vec3 rim = vC*vC*vec3(.85,.62,.7);
  if (sh < 1.5) {
    float d;
    if (sh < .5) { vec2 w = vec2(q.x*1.25, q.y); d = min(glint(w,.92,.55), glint(vec2(q.x+q.y,q.x-q.y)*.7071,.5,.6)); }
    else d = star5(q,.6,.5)-.05;
    float body = fill(d), line = fill(d-.07);
    float core = sh < .5 ? fill(glint(vec2(q.x*1.25,q.y),.6,.6)) : fill(d+.13);
    c = mix(rim, mix(vC, vec3(1.), core*.85), body);
    a = line;
    g = vC*(exp(-r*4.5)*.9 + body*.25)*edge;
  } else if (sh < 2.5) {
    float w = mix(.05,.012,k), d = abs(r-.8)-w;
    float an = atan(q.y,q.x+1e-6)/6.2832;
    vec3 hue = mix(vC, prism(an+seed+k*.3), .55);
    a = fill(d)*.9; c = mix(hue, vec3(1.), fill(d+w*.5)*.7);
    g = hue*exp(-max(d,0.)*22.)*.6*(1.-smoothstep(.9,1.,r));
  } else if (sh < 3.5) {
    g = vC*exp(-r*r*5.)*.8*edge;
  } else {
    float an = atan(q.y,q.x+1e-6);
    float ray = smoothstep(.2,1.,sin(an*12.+seed*9.)*.6+sin(an*7.-seed*5.+k*2.)*.4);
    vec3 hue = mix(vC, prism(an/6.2832+seed), .45);
    g = hue*(ray*.75+.12)*pow(max(0.,1.-r),1.3)*smoothstep(.05,.3,r);
  }
  a *= vK.w; g *= vK.w*uSp2.y;
  gl_FragColor = vec4(c*a + g, a);
}`;

// Materials are reused so their compiled program stays warm.
const spare = [];
function takeMat() {
  return spare.pop() || shader({ uniforms: { uSp: { value: new THREE.Vector4() }, uSp2: { value: new THREE.Vector4() } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
}

/**
 * items: [{ from:[x,y,z], to?, size, shape?, at, life, loop?, spin?, color? }]
 * o.shared: run on the game clock. o.min: smallest size as a fraction of view distance.
 * o.pull: shift toward the camera. o.swirl, o.glow, o.alpha, o.depthTest, o.order.
 */
export function sparkles(items, o = {}) {
  const n = items.length, F = new Float32Array(n * 4), T = new Float32Array(n * 4), M = new Float32Array(n * 4), C = new Float32Array(n * 4), col = new THREE.Color();
  items.forEach((it, i) => {
    F.set([...it.from, it.size], i * 4); T.set([...(it.to || it.from), it.shape || 0], i * 4);
    M.set([it.at || 0, it.life || 1, it.loop || 0, it.spin || 0], i * 4);
    col.set(it.color ?? TINTS[i % TINTS.length]); C.set([col.r, col.g, col.b, it.seed ?? Math.random()], i * 4);
  });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  [['aFrom', F], ['aTo', T], ['aT', M], ['aC', C]].forEach(([k, a]) => g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4)));
  g.instanceCount = n;
  const m = takeMat(), u = m.uniforms; m.depthTest = o.depthTest ?? true;
  u.uSp.value.set(0, o.shared ? 1 : 0, o.min || 0, o.pull || 0); u.uSp2.value.set(o.swirl || 0, o.glow ?? 1, o.alpha ?? 1, 0);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'shiny-sparkles'; mesh.frustumCulled = false; mesh.renderOrder = o.order ?? 20; mesh.raycast = () => {}; mesh.userData.noReflect = true;
  mesh.userData.time = (t) => { u.uSp.value.x = t; };
  let gone = false;
  mesh.userData.dispose = () => { if (gone) return; gone = true; mesh.removeFromParent(); g.dispose(); spare.push(m); };
  return mesh;
}

const LOOKS = {
  // Seen from across a field: a bold beacon overhead and a steady shimmer around the body.
  roam: { n: 9, size: 0.32, life: 1, loop: 1.5, min: 0.02, beacon: 0.8, glow: 1.3, alpha: 1 },
  follow: { n: 5, size: 0.22, life: 1, loop: 2.5, min: 0, glow: 0.9, alpha: 0.95 },
  view: { n: 6, size: 0.15, life: 1, loop: 2.4, min: 0, glow: 0.6, alpha: 0.95 },
  battle: { out: 1.1, n: 5, size: 0.13, life: 0.9, loop: 2.6, min: 0, glow: 0.8, alpha: 0.85 },
};

/** A looping shimmer around a body of height `h` and radius `r`, in the units of its parent. */
export function shimmer(kind, h, r, o = {}) {
  const L = LOOKS[kind], lo = o.lo || 0, S = Math.max(h - lo, r * 1.5, o.least || 0.3), R = Math.min(Math.max(r, S * 0.3), S * 0.8), items = [];
  const n = Math.max(3, Math.round(L.n * Math.min(1, 0.5 + QUALITY.k * 0.5)));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832, y = lo + (h - lo) * (0.25 + 0.75 * ((i * 0.618) % 1)), d = R * ((L.out || 0.85) + 0.3 * ((i * 0.37) % 1));
    const from = [Math.cos(a) * d, y, Math.sin(a) * d];
    items.push({ from, to: [from[0] * 1.1, y + S * 0.12, from[2] * 1.1], size: S * L.size * (0.7 + 0.5 * ((i * 0.71) % 1)), at: (i / n) * L.loop, life: L.life, loop: L.loop, spin: 0.6, color: kind === 'roam' ? TINTS[i % TINTS.length] : TINTS[[0, 1, 0, 3, 1, 2][i % 6]] });
  }
  if (L.beacon) {
    const top = [0, h + S * 0.7, 0];
    items.unshift({ from: top, size: S * 1.5, shape: SPARK.glow, at: 0, life: 1.4, loop: 1.6, color: 0xffc840, seed: 0.5 });
    items.push({ from: top, size: S * 1.2, shape: SPARK.ring, at: 0.05, life: 0.9, loop: 1.6, color: 0xffd860, seed: 0.5 });
    items.push({ from: top, size: S * L.beacon, at: 0, life: 1.3, loop: 1.6, spin: 0.6, color: 0xffd040, seed: 0.5 });
    // a second glint fills the gap, so something is always lit
    items.push({ from: [0, h + S * 0.55, 0], size: S * 0.55, at: 1.0, life: 0.8, loop: 1.6, spin: -0.8, color: 0xfff0a0, seed: 0.3 });
  }
  return sparkles(items, { shared: true, min: L.min, pull: R * 0.8, glow: L.glow, alpha: L.alpha, ...o });
}

/** Hangs a shimmer on a creature and removes it with the creature. */
export function adorn(c, kind) {
  if (!c?.obj || c.obj.getObjectByName('shiny-sparkles')) return c;
  const k = c.scale || 1, h = c.height / k, r = c.radius / k, lo = c.float ? Math.max(0, (c.center * 2 - c.height) / k) : 0;
  // Small bodies still carry a readable shimmer.
  const m = shimmer(kind, h, r, { lo, least: (kind === 'roam' ? 1.1 : 0.8) / (c.obj.scale.x || 1) });
  c.obj.add(m);
  const dispose = c.dispose; c.dispose = function (...a) { m.userData.dispose(); return dispose.apply(this, a); };
  return c;
}
