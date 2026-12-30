import * as THREE from 'three';
import { rng, clamp, lerp } from '../../../../core.js';
import { toon, U, GLSL, QUALITY } from '../../../shared.js';
import { LeafGeo } from '../../../nature/geo.js';
import { tileUV } from '../../../nature/atlas.js';
import { atlasTexture } from '../../../nature/mips.js';
import { rgb } from '../../../town/kit.js';

// Garden foliage: one painted atlas and one merged mesh for leaves, clipped hedges and flowers.
// Atlas channels: R value, G foliage mask (drawn green), B center mask (drawn gold), A coverage.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2, dirA = (a, y = 0) => V(Math.cos(a), y, Math.sin(a));
const QK = clamp(QUALITY.k, 0.5, 1.2);

export const T = { leaf: 0, dense: 1, box: 2, sprig: 3, rose: 4, daisy: 5, hydra: 6, tulip: 7, spike: 8, wisteria: 9, frond: 10, broad: 11, vine: 12, bloom: 13, grass: 14, mixed: 15 };

const col = (r, g = 0, b = 0) => `rgb(${[r, g, b].map((v) => Math.round(clamp(v, 0, 1) * 255)).join(',')})`;
function leafShape(c, x, y, a, len, wid, val, g = 1) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0);
  c.bezierCurveTo(len * 0.2, -wid * 1.25, len * 0.7, -wid * 0.95, len, 0); c.bezierCurveTo(len * 0.7, wid * 0.95, len * 0.2, wid * 1.25, 0, 0);
  const gr = c.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, col(val - 0.18, g)); gr.addColorStop(0.6, col(val, g)); gr.addColorStop(1, col(val + 0.1, g));
  c.fillStyle = gr; c.fill(); c.clip(); c.fillStyle = col(val - 0.1, g); c.globalAlpha = 0.5; c.fillRect(0, 0, len, wid * 2); c.restore();
}
function leaves(c, R, { n, len, wid, fill, rad = 120, lobes = 0.12 }) {
  const ph = R() * 6, env = (a) => 1 - lobes + lobes * Math.sin(a * 3 + ph);
  c.fillStyle = col(0.3, 1); c.beginPath();
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU, r = rad * fill * env(a); c.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } c.fill();
  for (let i = 0; i < n; i++) {
    const t = i / n, a = i * 2.4 + R() * 0.5, l = len * (0.75 + R() * 0.5);
    const d = Math.max(0, Math.min(rad * env(a) * (1 - t * 0.55) * (0.85 + R() * 0.2), 122) - l);
    leafShape(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (R() - 0.5) * 1.1, l, wid * (0.8 + R() * 0.4), 0.38 + t * 0.35 + (R() - 0.5) * 0.2);
  }
}
function petals(c, x, y, r, n, rot, val, { wid = 0.6, eye = 0.25, sq = 1, point = false } = {}) {
  c.save(); c.translate(x, y); c.scale(1, sq); c.rotate(rot);
  for (let i = 0; i < n; i++) {
    c.rotate(TAU / n); c.beginPath(); c.moveTo(0, 0);
    if (point) { c.quadraticCurveTo(r * 0.5, -r * wid, r, 0); c.quadraticCurveTo(r * 0.5, r * wid, 0, 0); }
    else { c.bezierCurveTo(r * 0.2, -r * wid, r * 1.15, -r * wid, r, 0); c.bezierCurveTo(r * 1.15, r * wid, r * 0.2, r * wid, 0, 0); }
    const gr = c.createLinearGradient(0, 0, r, 0); gr.addColorStop(0, col(val - 0.25)); gr.addColorStop(0.55, col(val)); gr.addColorStop(1, col(val + 0.15));
    c.fillStyle = gr; c.fill();
  }
  if (eye) { c.fillStyle = col(val, 0, 1); c.beginPath(); c.arc(0, 0, r * eye, 0, 7); c.fill(); c.fillStyle = col(val - 0.3, 0, 1); c.beginPath(); c.arc(r * 0.05, r * 0.06, r * eye * 0.55, 0, 7); c.fill(); }
  c.restore();
}
function rose(c, x, y, r, rot, val) {
  c.save(); c.translate(x, y); c.rotate(rot);
  for (let l = 0; l < 4; l++) {
    const rr = r * (1 - l * 0.23), n = 5 - (l > 1 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      c.rotate(TAU / n + 0.3);
      c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(rr * 0.3, -rr * 0.95, rr * 1.2, -rr * 0.7, rr, 0); c.bezierCurveTo(rr * 1.2, rr * 0.7, rr * 0.3, rr * 0.95, 0, 0);
      const gr = c.createLinearGradient(0, 0, rr, 0); gr.addColorStop(0.2, col(val - 0.35 - l * 0.03)); gr.addColorStop(0.85, col(val + 0.12 - l * 0.05));
      c.fillStyle = gr; c.fill(); c.strokeStyle = col(val - 0.35); c.lineWidth = r * 0.04; c.stroke();
    }
  }
  c.restore();
}
const ring = (n, rad, R, f) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + R() * 0.4, d = rad * Math.sqrt(1 - (i + 0.5) / n); f(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, i / n, a); } };
function stem(c, x0, y0, x1, y1, w = 5, bend = 0) { c.strokeStyle = col(0.4, 1); c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + bend, (y0 + y1) / 2, x1, y1); c.stroke(); }
function blades(c, R, n, h0, h1, w = 12) {
  for (let i = 0; i < n; i++) {
    const x = 70 + R() * 116, h = h0 + R() * (h1 - h0), lean = (x - 128) * 0.9 + (R() - 0.5) * 30;
    const gr = c.createLinearGradient(0, 256, 0, 256 - h); gr.addColorStop(0, col(0.25, 1)); gr.addColorStop(1, col(0.75, 1));
    c.fillStyle = gr; c.beginPath(); c.moveTo(x - w, 256); c.quadraticCurveTo(x - w * 0.6 + lean * 0.3, 256 - h * 0.6, x + lean, 256 - h); c.quadraticCurveTo(x + w * 0.6 + lean * 0.3, 256 - h * 0.6, x + w, 256); c.fill();
  }
}

let atlas;
function gardenAtlas() {
  if (atlas) return atlas;
  const PX = 256, N = PX * 4, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d', { willReadFrequently: true }), R = rng(808);
  const D = {
    leaf: () => leaves(c, R, { n: 30, len: 70, wid: 23, fill: 0.5 }),
    dense: () => leaves(c, R, { n: 44, len: 60, wid: 22, fill: 0.78, lobes: 0.08 }),
    box: () => leaves(c, R, { n: 110, len: 34, wid: 14, fill: 0.72, lobes: 0.06 }),
    sprig: () => { for (let k = 0; k < 3; k++) { const a0 = k * 2.1; for (let i = 0; i < 6; i++) leafShape(c, 128 + Math.cos(a0) * 42, 128 + Math.sin(a0) * 42, i * 1.05 + R(), 58, 17, 0.5 + R() * 0.2); } },
    rose: () => { leaves(c, R, { n: 18, len: 50, wid: 18, fill: 0.4, rad: 118 }); ring(7, 78, R, (x, y, t) => rose(c, x, y, 34 + R() * 8, R() * 6, 0.55 + t * 0.2)); },
    daisy: () => { leaves(c, R, { n: 14, len: 50, wid: 14, fill: 0.3, rad: 112 }); ring(9, 84, R, (x, y, t) => petals(c, x, y, 30 + R() * 8, 10, R() * 6, 0.6 + t * 0.2, { wid: 0.28, eye: 0.3, sq: 0.8 + R() * 0.2, point: true })); },
    hydra: () => { c.fillStyle = col(0.3); c.beginPath(); c.arc(128, 128, 88, 0, 7); c.fill(); ring(46, 100, R, (x, y, t) => petals(c, x, y, 24 + R() * 6, 4, R() * 6, 0.42 + t * 0.3 + (R() - 0.5) * 0.2, { wid: 0.75, eye: 0.1 })); },
    tulip: () => {
      const heads = [[60, 90], [196, 100], [100, 50], [160, 60], [128, 110], [80, 140], [178, 145]];
      for (const [x, y] of heads) stem(c, 128 + (x - 128) * 0.5, 256, x, y + 10, 6);
      blades(c, R, 9, 90, 170, 13);
      for (const [x, y] of heads) {
        c.save(); c.translate(x, y); c.rotate((x - 128) * 0.004);
        for (const [o, v] of [[-0.45, 0.5], [0.45, 0.55], [0, 0.72]]) {
          c.save(); c.translate(0, 22); c.rotate(o); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-26, -8, -20, -40, 0, -54); c.bezierCurveTo(20, -40, 26, -8, 0, 0);
          const gr = c.createLinearGradient(0, 0, 0, -54); gr.addColorStop(0, col(v - 0.25)); gr.addColorStop(1, col(v + 0.15)); c.fillStyle = gr; c.fill(); c.restore();
        }
        c.restore();
      }
    },
    spike: () => {
      const sp = [[70, 70], [186, 80], [128, 20], [100, 100], [160, 110]];
      for (const [x, y] of sp) stem(c, 128 + (x - 128) * 0.6, 256, x, y, 5);
      blades(c, R, 10, 60, 120, 10);
      for (const [x, y] of sp) for (let i = 0; i < 16; i++) {
        const t = i / 16, yy = y + 120 - t * 120, xx = lerp(128 + (x - 128) * 0.8, x, t), w = 17 * (1 - t * 0.7);
        for (const s of [-1, 1]) { c.fillStyle = col(0.45 + t * 0.3 + R() * 0.15); c.beginPath(); c.ellipse(xx + s * w * 0.55, yy + s * 3, w * 0.75, 8, s * 0.5, 0, 7); c.fill(); }
      }
    },
    wisteria: () => {
      for (let k = 0; k < 8; k++) leafShape(c, 30 + k * 28, 14, 1.2 + R() * 0.8, 50, 14, 0.45 + R() * 0.2);
      for (const [x, len] of [[50, 150], [206, 160], [92, 210], [166, 200], [128, 245]]) {
        for (let i = 0; i < 40; i++) {
          const t = 1 - i / 40, y = 16 + t * (len - 20), w = 26 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.85)) * (1 - t * 0.5) + 3;
          petals(c, x + (R() - 0.5) * w * 1.6, y, 13 * (1 - t * 0.5), 4, R() * 6, 0.45 + t * 0.35 + R() * 0.1, { wid: 0.8, eye: 0 });
        }
      }
    },
    frond: () => {
      stem(c, 128, 256, 128, 12, 6);
      for (let i = 0; i < 16; i++) { const t = i / 16, len = 118 * Math.sin(Math.PI * (0.15 + t * 0.82)) + 10; for (const s of [-1, 1]) leafShape(c, 128, 240 - t * 220, -Math.PI / 2 + s * (1.2 - t * 0.6), len, 9, 0.45 + t * 0.3 + (R() - 0.5) * 0.1); }
    },
    broad: () => {
      stem(c, 128, 256, 128, 200, 8);
      c.beginPath(); c.moveTo(128, 215); c.bezierCurveTo(10, 250, 10, 90, 128, 8); c.bezierCurveTo(246, 90, 246, 250, 128, 215);
      const gr = c.createLinearGradient(0, 230, 0, 10); gr.addColorStop(0, col(0.35, 1)); gr.addColorStop(1, col(0.75, 1)); c.fillStyle = gr; c.fill();
      c.save(); c.clip(); c.fillStyle = 'rgba(40,255,0,.25)'; c.fillRect(128, 0, 128, 256);
      c.strokeStyle = col(0.85, 1); c.lineWidth = 4; c.beginPath(); c.moveTo(128, 220); c.lineTo(128, 20); c.stroke(); c.lineWidth = 2.5;
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const y = 200 - i * 28; c.beginPath(); c.moveTo(128, y); c.quadraticCurveTo(128 + s * 40, y - 10, 128 + s * 80, y - 50); c.stroke(); }
      c.restore();
    },
    vine: () => {
      for (let s = 0; s < 7; s++) {
        const x0 = 30 + s * 32, len = 110 + R() * 130 - Math.abs(s - 3) * 15;
        for (let y = 0; y < len; y += 12) { const x = x0 + Math.sin(y * 0.04 + s) * 7, k = 1 - (y / len) * 0.5; stem(c, x, y, x, y + 12, 3); leafShape(c, x, y, Math.PI / 2 + ((y / 12) % 2 ? 0.8 : -0.8), 28 * k + 8, 11 * k + 2, 0.4 + (y / len) * 0.3 + R() * 0.1); }
      }
    },
    bloom: () => { petals(c, 128, 128, 118, 6, 0.3, 0.6, { wid: 0.62, eye: 0, point: true }); petals(c, 128, 128, 84, 6, 0.82, 0.75, { wid: 0.6, eye: 0.32, point: true }); },
    grass: () => blades(c, R, 16, 110, 240, 9),
    mixed: () => { leaves(c, R, { n: 16, len: 46, wid: 16, fill: 0.45, rad: 116 }); ring(16, 92, R, (x, y, t) => petals(c, x, y, 22 + R() * 7, 5, R() * 6, 0.5 + t * 0.25 + R() * 0.1, { wid: 0.7, eye: 0.24 })); },
  };
  for (const [k, i] of Object.entries(T)) { c.save(); c.translate((i % 4) * PX, ((i / 4) | 0) * PX); c.beginPath(); c.rect(4, 4, PX - 8, PX - 8); c.clip(); D[k](); c.restore(); }
  return (atlas = atlasTexture(cv, c, N));
}

const VERT = /* glsl */`
attribute vec4 aQ; attribute vec4 aD; attribute vec4 aC;
uniform float uExcite;
vec3 gLeaf(out vec3 off){
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float ph = aQ.z*40.;
  float fl = sin(uTime*1.8 + ph)*.05;
  vec2 q = mat2(cos(fl), sin(fl), -sin(fl), cos(fl))*aQ.xy;
  off = R*q.x + Up*q.y;
  float s = position.x*.35 + position.z*.3;
  float gust = .6 + .4*sin(uTime*.7 - s*.5) + uExcite*1.5;
  vec3 sw = vec3(sin(uTime*1.3+s) + .35*sin(uTime*2.9+ph), .25*sin(uTime*1.7+ph), .7*cos(uTime*1.1+s*1.3))*aQ.w*gust;
  return position + off + sw;
}`;

function floraMat(excite) {
  const m = toon({
    map: gardenAtlas(), side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: QUALITY.k >= 1, keepNormal: true, key: 'volt-flora',
    uniforms: { uExcite: excite },
    vhead: VERT + 'varying vec4 vD; varying vec3 vC; varying vec3 vN;',
    vert: `vec3 gOff; vec3 gW = gLeaf(gOff); float ol = length(gOff);
      vN = normalize(normal + gOff/max(ol,1e-4)*aD.w*step(1e-5,ol)); vD = aD; vC = aC.rgb;`,
    fhead: 'varying vec4 vD; varying vec3 vC; varying vec3 vN; uniform float uExcite;',
    frag: `
      vec4 tx = diffuseColor; vec3 N = normalize(vN); vec3 Vd = normalize(cameraPosition-vHdW);
      float nl = dot(N,uSunDir), lv = tx.r-.55;
      float isLeaf = step(.5, tx.g), isEye = step(.5, tx.b);
      // aD.z > .5 marks flower cards, whose green parts take the shared foliage ramp
      vec3 c0, c1, c2, c3;
      if (vD.z > .5 && isLeaf < .5) {
        vec3 b = mix(vC, vec3(1.,.62,.08), isEye);
        c0 = b*vec3(.55,.42,.68); c1 = b*vec3(.82,.74,.9); c2 = b; c3 = mix(b*1.08, vec3(1.,.97,.9), .18);
      } else {
        vec3 b = vD.z > .5 ? vec3(.16,.36,.07) : vC;
        c0 = b*vec3(.22,.42,.62); c1 = b*vec3(.5,.68,.72); c2 = b; c3 = b*vec3(1.9,1.6,1.0)+vec3(.03,.03,0.);
      }
      float g = clamp(nl*.5+.5 + vD.y + lv*(vD.z>.5&&isLeaf<.5?.9:.6), 0., 1.2)*mix(.5,1.,vD.x);
      vec3 alb = mix(mix(mix(c0,c1,smoothstep(.12,.42,g)),c2,smoothstep(.36,.66,g)),c3,smoothstep(.68,1.1,g));
      diffuseColor.rgb = alb;`,
    fnorm: 'normal = normalize((viewMatrix*vec4(N,0.)).xyz);',
    outc: `#if NUM_SUN_LIGHTS > 0
    { float sh = mix(1., hdShadow, .55); float lit = smoothstep(.3,.72,g)*sh; vec3 amb = hdAmbient(N);
      float fl = vD.z > .5 ? 1.-isLeaf : 0.;
      vec3 dark = mix(c0,c1,smoothstep(.05,.6,g+lv*.3))*amb*vec3(1.25,1.3,1.45)*mix(.8,1.1,vD.x);
      dark = mix(dark, c1*(amb*1.05+.12), fl*.6);
      vec3 colr = mix(dark, alb*(amb*.5 + uSunCol*mix(1.,.85,fl)), lit);
      float back = max(dot(Vd,-uSunDir),0.), fr = 1.-max(dot(N,Vd),0.);
      colr += mix(c2,c3,.7)*uSunCol*(pow(back,3.)*.8)*(.2+fr*fr)*vD.x*mix(.5,1.,hdShadow);
      colr += alb*uSunCol*smoothstep(.6,1.,fr)*smoothstep(-.1,.6,nl)*.15*sh;
      colr += c2*fl*uExcite*.25;
      outgoingLight = colr; }
    #endif`,
  });
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.vertexShader = s.vertexShader
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*vec4(gW,1.); gl_Position = projectionMatrix*mvPosition;')
      .replace(/\{ vec4 hw = vec4\(transformed,1\.\);[\s\S]*?vHdW = \(modelMatrix\*hw\)\.xyz; \}/, 'vHdW = gW;')
      .replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = vec4(position + (normal*.6 + uSunDir*.8)*1.2, 1.);\n#endif');
  };
  const d = new THREE.MeshDepthMaterial();
  d.customProgramCacheKey = () => 'volt-florad';
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uExcite: excite });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\n${VERT}`).replace('#include <project_vertex>', 'vec3 gOff; vec4 mvPosition = viewMatrix*vec4(gLeaf(gOff),1.); gl_Position = projectionMatrix*mvPosition;');
  };
  m.shadowSide = THREE.DoubleSide;
  return { m, d };
}

export const GREEN = { leaf: 0x4f8c38, deep: 0x35704a, fresh: 0x6aa03c, teal: 0x2f7a64, box: 0x4a8a3e, boxL: 0x6aa040 };
const fib = (i, n, j) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + j; return V(Math.cos(a) * r, y, Math.sin(a) * r); };

/** Collects foliage in world space. Pass a kit to `host` to author in that kit's current frame. */
export class Garden {
  constructor(seed = 1) { this.G = new LeafGeo(); this.R = rng(seed); this.K = null; }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }
  w(x, y, z) { return this.K ? this.K.world(x, y, z) : V(x, y, z); }
  wn(x, y, z) { const n = V(x, y, z); return (this.K ? n.applyMatrix3(this.K.NM) : n).normalize(); }
  use(c, flower = false) { this.G.col = rgb(c); this.G.pal = flower ? 1 : 0; return this; }

  card(p, n, size, tile, { sw = 0.05, ao = 1, bias = 0, bend = 0.5, rot = this.R() * TAU, aspect = 1 } = {}) {
    this.G.card(p, n, size, rot, tile, { ph: this.R(), sw, ao, bias, bend, aspect, flip: this.R() < 0.5 });
  }
  /** Upright card rooted at p. */
  stand(p, n, h, tile, { sw = 0.08, ao = 1, bias = 0.1, aspect = 1 } = {}) {
    const G = this.G, b = G.count, ph = this.R(), f = this.R() < 0.5 ? -1 : 1;
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const [u, v] = tileUV(tile, f * x * 0.5 + 0.5, y); G.v(p, n, u, v, x * h * 0.5 * aspect, y * h, ph, sw * y, ao * (0.7 + 0.3 * y), bias, 0.15); }
    G.quad(b, b + 1, b + 2, b + 3);
  }
  /** Hanging card with its top at p. */
  hang(p, n, h, tile, { sw = 0.15, ao = 1, bias = 0.1, aspect = 1 } = {}) {
    const G = this.G, b = G.count, ph = this.R(), f = this.R() < 0.5 ? -1 : 1;
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const [u, v] = tileUV(tile, f * x * 0.5 + 0.5, y); G.v(p, n, u, v, x * h * 0.5 * aspect, (y - 1) * h, ph, sw * (1 - y), ao, bias, 0.15); }
    G.quad(b, b + 1, b + 2, b + 3);
  }
  bloom(p, n, size, c, tile = T.mixed, o = {}) { this.use(c, true); this.card(p, n, size, tile, { sw: 0.06, bias: 0.15, bend: 0.25, ...o }); }

  /** Rounded mass of leaves. */
  clump(x, y, z, rx, ry = rx * 0.85, rz = rx, { c = GREEN.leaf, size, dens = 1, sw = 0.06, bias = 0.03, minY = -0.7, flowers, nf = 6, fs, tile = T.mixed, tiles = [T.leaf, T.dense] } = {}) {
    const C = this.w(x, y, z), E = V(rx, ry, rz), avg = (rx + ry + rz) / 3, cs = (size || clamp(avg * 0.9, 0.35, 2.6)) / Math.sqrt(QK);
    const n = Math.max(7, Math.round(((avg * avg * 26) / (cs * cs)) * dens)), j = this.R() * 6;
    this.use(c);
    for (let i = 0; i < n; i++) {
      const d = fib(i, n, j); d.x += this.r(-0.15, 0.15); d.y += this.r(-0.15, 0.15); d.z += this.r(-0.15, 0.15); d.normalize();
      if (d.y < minY) continue;
      this.card(C.clone().addScaledVector(d.clone().multiply(E), this.r(0.65, 0.9)), d.clone().setY(d.y + 0.15).normalize(), cs * this.r(0.8, 1.2), tiles[i % tiles.length], { sw, ao: 0.65 + 0.35 * (d.y * 0.5 + 0.5), bias: bias + d.y * 0.08, bend: 0.55 });
    }
    for (let i = 0; i < 4; i++) { const d = fib(i, 4, j + 1); this.card(C.clone().addScaledVector(d.clone().multiply(E), 0.3), d, Math.min(rx, ry * 1.2, rz) * 1.5, T.dense, { sw, ao: 0.6, bias: bias - 0.12, bend: 0.7 }); }
    if (flowers) for (let i = 0; i < Math.ceil(nf * QK); i++) {
      const a = i * 2.4 + this.R(), el = this.r(-0.1, 1.3), d = dirA(a).multiplyScalar(Math.cos(el)).setY(Math.sin(el));
      this.bloom(C.clone().addScaledVector(d.clone().multiply(E), 1.0), d.clone().setY(d.y + 0.4).normalize(), (fs || avg * 0.6) * this.r(0.8, 1.2), flowers[i % flowers.length], tile, { sw });
    }
  }
  shrub(x, y, z, r, o = {}) {
    const n = o.n ?? 3, a0 = this.R() * 6;
    this.clump(x, y + r * 0.55, z, r * 0.75, r * 0.65, r * 0.75, o);
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU, s = r * this.r(0.45, 0.6); this.clump(x + Math.cos(a) * r * 0.55, y + r * 0.3, z + Math.sin(a) * r * 0.55, s, s * 0.85, s, { ...o, nf: Math.ceil((o.nf ?? 6) * 0.5) }); }
  }
  /** Fuzz of small leaves over a clipped solid. at(i) -> [x,y,z,nx,ny,nz] in host space. */
  fuzz(n, at, size = 0.5, c = GREEN.box) {
    this.use(c);
    for (let i = 0, k = Math.ceil(n * QK); i < k; i++) {
      const [x, y, z, nx, ny, nz] = at(i, k), N = this.wn(nx, ny, nz);
      this.card(this.w(x, y, z), N, size * this.r(0.8, 1.2), T.box, { sw: 0.01, ao: 0.8 + 0.2 * (ny * 0.5 + 0.5), bias: 0.02, bend: 0.3 });
    }
  }
  frond(x, y, z, a, len, wid, lift, droop, { tile = T.frond, sw = 0.12, segs = 5, bias = 0 } = {}) {
    const d = dirA(a), s = dirA(a + 1.5708), p = V(x, y, z), rows = [];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, el = lift - t * droop;
      const nn = d.clone().multiplyScalar(Math.sin(el) * 0.8).setY(Math.cos(el) + 0.7);
      const c = this.w(p.x, p.y, p.z), e = this.w(p.x + s.x * wid, p.y, p.z + s.z * wid).sub(c);
      rows.push({ c, s: e, n: this.wn(nn.x, nn.y, nn.z), t, sw: t * sw, ao: lerp(0.55, 1, Math.min(1, t * 1.6)), bias: bias + t * 0.18 - 0.06 });
      p.addScaledVector(d, (Math.cos(el) * len) / segs); p.y += (Math.sin(el) * len) / segs;
    }
    this.G.strip(rows, tile, this.R());
  }
  fern(x, y, z, s = 1, c = GREEN.fresh, n = 11) {
    this.use(c); n = Math.ceil(n * QK);
    for (let i = 0; i < n; i++) { const inner = i >= n * 0.65, len = (inner ? 0.85 : 1.05) * s * this.r(0.85, 1.15); this.frond(x, y, z, i * 2.4 + this.R() * 0.4, len, len * 0.3, inner ? 1.4 : this.r(1.0, 1.2), inner ? 1.0 : 1.6); }
  }
  broadleaf(x, y, z, s = 1, c = GREEN.teal, n = 10) {
    n = Math.ceil(n * QK);
    for (let i = 0; i < n; i++) { const t = i / n, len = (0.8 + t * 0.5) * s * this.r(0.9, 1.1); this.use(i % 3 ? c : GREEN.leaf); this.frond(x, y, z, i * 2.4, len, len * 0.42, 0.9 + t * 0.55, 1.5 - t * 0.8, { tile: T.broad, bias: t * 0.1 }); }
  }
  /** Crown of palm fronds. */
  crown(x, y, z, len, c = GREEN.leaf, n = 12) {
    this.use(c); n = Math.ceil(n * Math.max(0.75, QK));
    for (let i = 0; i < n; i++) { const up = i % 3 === 0, l = len * this.r(0.85, 1.1); this.frond(x, y, z, (i / n) * TAU + this.r(0, 0.3), l, l * 0.3, up ? 1.1 : 0.6, up ? 1.5 : 1.7, { sw: len * 0.06, segs: 6, bias: up ? 0.1 : 0 }); }
  }

  build(excite, { cast = false, name = 'flora' } = {}) {
    const { m, d } = (this.mats ||= floraMat(excite));
    const me = new THREE.Mesh(this.G.build(), m); me.customDepthMaterial = d; me.castShadow = cast; me.receiveShadow = true; me.name = name; me.matrixAutoUpdate = false;
    return me;
  }
}
