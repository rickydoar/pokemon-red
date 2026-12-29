import * as THREE from 'three';
import { toon, U, GLSL } from '../../shared.js';
import { surfaceArray, canvasTexture } from '../../town/tex.js';
import { Kit, FX } from '../../town/kit.js';

// Surface effects beyond the town kit's set. All share one material so a building stays one draw call.
export const CFX = {
  ...FX,
  enamel: 7, // glazed paint with a soft sheen
  water: 8, // animated pool surface, uv in meters
  dome: 9, // reflective tinted glazing
  room: 10, // softly lit interior backdrop, uv 0..1
  lamp: 11, // gentle emissive
  fall: 12, // falling water, uv.y in meters upward
  fire: 13, // flickering flame, uv.y 0..1 up the flame
  pulse: 14, // breathing emissive
};

const WIND = /* glsl */`
if (aS.y > 0.) {
  vec3 wp = (modelMatrix * vec4(transformed, 1.)).xyz;
  float g = hdGust(wp.xz);
  float ph = aS.w * 6.283 + wp.x * .7 + wp.z * .5;
  float fl = sin(uTime * 3.1 + ph) * .5 + sin(uTime * 5.3 + ph * 1.7 + wp.y * 3.) * .25;
  float amp = aS.y * (.35 + g * .9);
  vec2 d = uWind.xy;
  vec3 off = vec3(d.x, 0., d.y) * amp * (.55 + fl * .6 + g * .5);
  off.xz += vec2(-d.y, d.x) * amp * .35 * sin(uTime * 4.1 + ph + wp.y * 4.);
  off.y = amp * (.18 + .15 * fl);
  transformed += off;
}
if (aS.z > 12.5 && aS.z < 13.5) {
  float f = uv.y * uv.y;
  transformed.x += sin(uTime * 9. + transformed.z * 4.) * .09 * f;
  transformed.z += cos(uTime * 7.3 + transformed.x * 4.) * .09 * f;
  transformed.y += sin(uTime * 11. + transformed.x * 5.) * .12 * f;
}`;

// Rigid motion: aPiv = pivot + speed, aAx = axis + swing amplitude (0 spins, < 0 spins with a pause each half turn).
const RIGID_HEAD = 'attribute vec4 aPiv; attribute vec4 aAx;';
const RIGID_FN = /* glsl */`
vec3 cvRot(vec3 v, vec3 a, float t){ float c = cos(t), s = sin(t); return v*c + cross(a,v)*s + a*dot(a,v)*(1.-c); }
float cvAng(){ float ph = aPiv.x*.37 + aPiv.z*.21; if (aAx.w < 0.) { float q = uTime*aPiv.w*.25 + fract(ph); return 3.14159*(floor(q) + smoothstep(.55, 1., fract(q))); } return aAx.w > 0. ? aAx.w*(sin(uTime*aPiv.w+ph)*.75 + sin(uTime*aPiv.w*2.3+ph*1.7)*.25) : uTime*aPiv.w + ph; }`;
const RIGID = 'transformed = aPiv.xyz + cvRot(transformed - aPiv.xyz, aAx.xyz, cvAng());';

// Cloth: aS.y = ripple amplitude in meters, aS.w = phase, aS.z = distance along the cloth in meters.
const WAVE = /* glsl */`
float cvPh = aS.w * 6.283 + uTime * 5.2 - aS.z * 3.4;
float cvG = .6 + .6 * hdGust(transformed.xz);
float cvW = sin(cvPh) * .75 + sin(cvPh * 1.9 + transformed.y * 2.5) * .25;
transformed += normal * cvW * aS.y * cvG;
transformed.y += sin(cvPh * .7) * aS.y * .25;`;

const FRAG = /* glsl */`
  float fx = floor(vS.z + .5);
  vec3 alb = diffuseColor.rgb;
  vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
  float macro = texture2D(uNoise, vHdW.xz * .045 + vHdW.y * .03).r;
  diffuseColor.rgb *= tx * (.93 + macro * .14);
`;

const OUT = /* glsl */`
  vec3 Vw = normalize(cameraPosition - vHdW);
  vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
  if (fx == 1. || fx == 7.) {
    vec3 H = normalize(Vw + uSunDir);
    float fr = 1. - max(dot(Nw, Vw), 0.);
    if (fx == 1.) {
      float s = pow(max(dot(Nw, H), 0.), 36.);
      outgoingLight += (diffuseColor.rgb * .7 + .3) * smoothstep(.3, .6, s) * .55 * hdShadow + diffuseColor.rgb * fr * fr * .35;
    } else {
      float s = pow(max(dot(Nw, H), 0.), 18.);
      vec3 R = reflect(-Vw, Nw);
      outgoingLight += (diffuseColor.rgb * .6 + .25) * smoothstep(.25, .75, s) * .32 * hdShadow;
      outgoingLight = mix(outgoingLight, outgoingLight + uSkyHorizon * .35, fr * fr * smoothstep(-.3, .4, R.y) * .6);
    }
  } else if (fx == 2. || fx == 6.) {
    vec2 q = vT;
    float fr = 1. - max(dot(Nw, Vw), 0.);
    vec3 sky = mix(vec3(.07, .13, .26), vec3(.30, .52, .78), smoothstep(-.1, 1.1, q.y));
    sky = mix(sky, uSkyHorizon * .8, fr * .5);
    float dgl = q.x * .8 + q.y + (Vw.x + Vw.z) * .25 + floor(vHdW.x * .2 + vHdW.z * .2) * .37;
    float gl = smoothstep(.0, .03, fract(dgl * .9) - .5) * (1. - smoothstep(.62, .65, fract(dgl * .9))) + smoothstep(.70, .72, fract(dgl * .9)) * (1. - smoothstep(.75, .77, fract(dgl * .9)));
    vec3 gcol = sky * (.75 + .4 * hdLit) + gl * vec3(.10, .13, .16) * smoothstep(.1, .6, q.y);
    if (fx == 6.) {
      vec2 c = (q - vec2(.5, .42)) * vec2(1.3, 1.1);
      float w = 1. - smoothstep(.05, .75, length(c));
      vec3 warm = mix(vec3(.55, .26, .10), vec3(1.75, 1.15, .5), w);
      gcol = mix(warm, gcol, .12 + fr * .3) + gl * .12;
    }
    outgoingLight = gcol * mix(vec3(1.), diffuseColor.rgb, .35);
  } else if (fx == 3.) {
    float c = max(dot(Nw, Vw), 0.);
    outgoingLight = diffuseColor.rgb * (1.5 + 1.6 * c * c) * (.95 + .05 * sin(uTime * 7. + vHdW.x * 3.));
  } else if (fx == 5.) {
    outgoingLight += diffuseColor.rgb * uSunCol * .12 * hdShadow * max(dot(Vw, -uSunDir) * .5 + .5, 0.);
  } else if (fx == 8.) {
    vec2 p = vHdW.xz;
    float a = texture2D(uNoise, p * .22 + vec2(uTime * .03, uTime * .02)).b;
    float b = texture2D(uNoise, p * .29 - vec2(uTime * .025, -uTime * .035)).b;
    float caus = smoothstep(.55, .95, 1. - min(a, b) * 1.6);
    float n = texture2D(uNoise, p * .08 + uTime * .015).r;
    float fr = pow(1. - max(dot(Nw, Vw), 0.), 3.);
    vec3 c = alb * (.75 + .35 * n) * (.8 + .35 * hdLit) + caus * vec3(.35, .5, .5);
    outgoingLight = mix(c, uSkyHorizon * .95, fr * .55);
  } else if (fx == 9.) {
    vec3 R = reflect(-Vw, Nw);
    float fr = pow(1. - max(dot(Nw, Vw), 0.), 2.);
    vec3 sky = mix(alb * .55, uSkyHorizon, smoothstep(-.2, .6, R.y) * .45);
    float cl = smoothstep(.55, .75, texture2D(uNoise, R.xz / (abs(R.y) + .4) * .15 + vHdW.xz * .01).r);
    vec3 c = mix(alb * (.7 + .5 * hdLit), sky, .35 + fr * .5) + cl * .12;
    float s = pow(max(dot(R, uSunDir), 0.), 60.);
    outgoingLight = c + uSunCol * smoothstep(.3, .6, s) * .9 * hdShadow;
  } else if (fx == 10.) {
    vec2 c = (vT - vec2(.5, .6)) * vec2(1., 1.2);
    float w = 1. - smoothstep(.1, .9, length(c));
    outgoingLight = alb * (.62 + .55 * w);
  } else if (fx == 11.) {
    outgoingLight = alb * 1.55 + outgoingLight * .25;
  } else if (fx == 12.) {
    vec2 p = vT * vec2(1.6, .35) + vec2(0., uTime * .9);
    float a = texture2D(uNoise, p).r, b = texture2D(uNoise, p * vec2(2.1, 1.3) + vec2(.3, uTime * .5)).a;
    float st = smoothstep(.5, .75, a * .7 + b * .45);
    outgoingLight = mix(alb * (.85 + .3 * hdLit), vec3(1.15, 1.25, 1.3), st * .8);
  } else if (fx == 13.) {
    float n = texture2D(uNoise, vec2(vHdW.x * .8 + vHdW.z * .6, vHdW.y * .7 - uTime * 1.6)).r;
    float h = clamp(vT.y + (n - .5) * .6, 0., 1.);
    outgoingLight = mix(vec3(3.2, 2.0, .6), vec3(2.2, .55, .12), smoothstep(.1, .8, h));
  } else if (fx == 14.) {
    float c = max(dot(Nw, Vw), 0.);
    outgoingLight = alb * (1.3 + 1.1 * c * c) * (.85 + .25 * sin(uTime * 2.4 + vS.w * 6.283));
  }
`;

const mats = {};
function make(key, o = {}) {
  return toon({
    vertexColors: true, key, soft: 0.16, ramp: 0.02, amb: 1.12, rim: 0.12,
    uniforms: { uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: `vS = aS; vT = uv;\n${WIND}`,
    fhead: 'uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;',
    frag: FRAG, outc: OUT, ...o,
  });
}

export const civicMat = () => (mats.main ||= make('civic-main'));
export const rigidMat = () => (mats.rigid ||= make('civic-rigid', {
  vhead: `attribute vec4 aS; varying vec4 vS; varying vec2 vT; ${RIGID_HEAD} ${RIGID_FN}`,
  vnorm: 'objectNormal = cvRot(objectNormal, aAx.xyz, cvAng());',
  vert: `vS = aS; vT = uv; ${RIGID}`,
}));
export const waveMat = () => (mats.wave ||= make('civic-wave', {
  side: THREE.DoubleSide, trans: 0.7, soft: 0.3, amb: 1.2,
  vnorm: 'objectNormal = normalize(objectNormal + vec3(.25, .1, .2) * cos(aS.w * 6.283 + uTime * 5.2 - aS.z * 3.4) * min(1., aS.y * 6.));',
  vert: `vS = vec4(aS.xy, 0., aS.w); vT = uv; ${WAVE}`,
}));

function depthMat(key, head, body) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.customProgramCacheKey = () => key;
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\n${head}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${body}`);
  };
  return d;
}

/** Kit whose parts rotate about pivots in the vertex shader; every moving part of the city shares one mesh. */
export class RigidKit extends Kit {
  constructor() { super(77); this.parts = []; }
  /** Build a part in the frame of `from` at (x,y,z); axis is in that frame. swing > 0 oscillates. */
  part(from, x, y, z, axis, speed, fn, swing = 0, ry = 0) {
    this.M.copy(from.M); this.NM.copy(from.NM);
    this.push(x, y, z, ry);
    const piv = this.world(0, 0, 0), ax = new THREE.Vector3(...axis).transformDirection(this.M), n0 = this.n;
    fn(this);
    this.pop();
    this.parts.push([n0, this.n, [piv.x, piv.y, piv.z, speed], [ax.x, ax.y, ax.z, swing]]);
  }
  build() {
    if (!this.n) return null;
    const g = this.geometry(), P = new Float32Array(this.n * 4), A = new Float32Array(this.n * 4);
    for (const [a, b, p, x] of this.parts) for (let i = a; i < b; i++) { P.set(p, i * 4); A.set(x, i * 4); }
    g.setAttribute('aPiv', new THREE.BufferAttribute(P, 4)); g.setAttribute('aAx', new THREE.BufferAttribute(A, 4));
    g.boundingSphere.radius += 3;
    const m = new THREE.Mesh(g, rigidMat()); m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = (mats.rigidD ||= depthMat('civic-rigid-d', RIGID_HEAD + RIGID_FN, RIGID));
    return m;
  }
}

export function waveMesh(K) {
  if (!K.n) return null;
  const m = new THREE.Mesh(K.geometry(), waveMat()); m.castShadow = m.receiveShadow = true;
  m.geometry.boundingSphere.radius += 1;
  m.customDepthMaterial = (mats.waveD ||= depthMat('civic-wave-d', 'attribute vec4 aS;', WAVE));
  return m;
}

// ---------------- signage ----------------
const FONTS = {
  round: ['Civic Round', 'lilita-one-latin-400-normal', '400', '"Trebuchet MS", "DejaVu Sans", sans-serif'],
  serif: ['Civic Serif', 'cormorant-garamond-latin-wght-normal', '700', '"Georgia", "DejaVu Serif", serif'],
  sans: ['Civic Sans', 'figtree-latin-wght-normal', '800', '"DejaVu Sans", sans-serif'],
};
let fontsReady;
function loadFonts() {
  if (fontsReady) return fontsReady;
  if (typeof FontFace === 'undefined' || !document.fonts) return (fontsReady = Promise.resolve());
  fontsReady = Promise.all(Object.values(FONTS).map(async ([fam, file]) => {
    try { const f = new FontFace(fam, `url(${import.meta.env.BASE_URL}hd/fonts/${file}.woff2)`, { weight: '300 900' }); await f.load(); document.fonts.add(f); } catch { /* keep fallback */ }
  }));
  return fontsReady;
}
const font = (k, px) => { const f = FONTS[k] || FONTS.round; return `${f[2]} ${px}px "${f[0]}", ${f[3]}`; };

function ballIcon(g, x, y, r, top = '#e8402f') {
  g.fillStyle = '#fff8ee'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = top; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill();
  g.strokeStyle = '#2b2f3d'; g.lineWidth = r * 0.18; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r * 0.32, 0, 7); g.fill(); g.stroke();
}

function paint(g, w, h, text, o) {
  const { bg = '#fff6e6', fg = '#d63a2c', edge = null, style = 'round', size = 0.7, track = 0, icon = null, outline = null, shadow = 'rgba(20,20,40,0.25)' } = o;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,20,0.12)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (o.art) { o.art(g, w, h, font); return; }
  const m = h * 0.1;
  if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(3, h * 0.035); g.beginPath(); g.roundRect(m, m, w - 2 * m, h - 2 * m, h * (style === 'serif' ? 0 : 0.12)); g.stroke(); }
  let cx = w / 2, maxW = w - h * 0.6;
  if (icon) { const r = h * 0.28, bx = h * 0.28 + r; ballIcon(g, bx, h / 2, r, icon === true ? undefined : icon); cx = (bx + r + w - h * 0.15) / 2; maxW = w - bx - r - h * 0.5; }
  let fs = h * size;
  const set = () => { g.font = font(style, fs); if ('letterSpacing' in g) g.letterSpacing = `${fs * track}px`; };
  set(); const tw = g.measureText(text).width; if (tw > maxW) { fs *= maxW / tw; set(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const x = cx + (fs * track) / 2, y = h / 2 + fs * 0.05;
  if (shadow) { g.fillStyle = shadow; g.fillText(text, x + fs * 0.03, y + fs * 0.07); }
  if (outline) { g.strokeStyle = outline; g.lineWidth = fs * 0.16; g.strokeText(text, x, y); }
  g.fillStyle = fg; g.fillText(text, x, y);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
}

/** Shelf-packed atlas for every sign, poster and board. */
export class Atlas {
  constructor(W = 2048, H = 2048) {
    this.c = document.createElement('canvas'); this.c.width = this.W = W; this.c.height = this.H = H;
    this.g = this.c.getContext('2d'); this.x = this.y = this.row = 0; this.items = new Map();
  }
  get(text, aspect, o = {}, px = 128) {
    const key = (o.id || text) + aspect.toFixed(2) + (o.bg || '') + (o.fg || '');
    let it = this.items.get(key);
    if (it) return it.uv;
    let h = px, w = Math.round(h * aspect);
    if (w > 1400) { w = 1400; h = Math.round(w / aspect); }
    if (this.x + w + 8 > this.W) { this.x = 0; this.y += this.row + 8; this.row = 0; }
    const x = this.x + 4, y = this.y + 4; this.x += w + 8; this.row = Math.max(this.row, h);
    it = { x, y, w, h, text, o, uv: [(x + 1) / this.W, 1 - (y + h - 1) / this.H, (x + w - 1) / this.W, 1 - (y + 1) / this.H] };
    this.items.set(key, it);
    return it.uv;
  }
  draw() {
    const g = this.g;
    for (const it of this.items.values()) {
      g.fillStyle = it.o.bg || '#fff6e6'; g.fillRect(it.x - 4, it.y - 4, it.w + 8, it.h + 8);
      g.save(); g.beginPath(); g.rect(it.x, it.y, it.w, it.h); g.clip(); g.translate(it.x, it.y); paint(g, it.w, it.h, it.text, it.o); g.restore();
    }
  }
  material() {
    this.draw();
    const t = canvasTexture(this.c);
    loadFonts().then(() => { this.draw(); t.needsUpdate = true; });
    return toon({ map: t, key: 'civic-sign', soft: 0.2, amb: 1.25, outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb * .7);' });
  }
}
