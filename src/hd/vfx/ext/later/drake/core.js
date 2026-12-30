import * as THREE from 'three';
import { PREMUL, shader } from '../../../mats.js';
import { vfxTex } from '../../../tex.js';
import { GEO } from '../../../geo.js';
import { rand } from '../../../stage.js';
import { LIB, HEAD, PULL, layer } from '../../mind/core.js';

// Palettes: deep, body, light, core.
export const DP = {
  drake: [0x2a1688, 0x6a48ff, 0x8fb4ff, 0xf2f6ff],
  jade: [0x0c5a78, 0x18b8b0, 0x7cf8d0, 0xf0fff8],
  ember: [0x3a0c8c, 0x8a3cff, 0x30d8c8, 0xe8fff4], // violet flame with a jade heart
  violet: [0x240c70, 0x5c34f0, 0xa888ff, 0xf4eeff],
  psy: [0x7a1088, 0xf03cb0, 0xffa0dc, 0xfff0fa],
  psy2: [0x3c1a9c, 0x9450ff, 0xd0b0ff, 0xfaf4ff],
  trance: [0x3a1a80, 0x9a58f0, 0xffb0f0, 0xffffff],
  coin: [0xa85a10, 0xf0a820, 0xffe070, 0xfffff0],
  blank: [0x5a48b8, 0xa898ff, 0xe4dcff, 0xffffff],
  aura: [0x0c2c9c, 0x1c78ff, 0x70d0ff, 0xf4fcff],
  dark: [0x0c0614, 0x3a1458, 0xd0307c, 0xffb0d8],
  hex: [0x500c48, 0xc02878, 0xff78b8, 0xffe8f4],
  steel: [0x24346a, 0x5c84c8, 0xb4d4ff, 0xffffff],
  gleam: [0xd02a90, 0xff68c0, 0xffc0e8, 0xffffff],
  fire: [0xc01c0c, 0xff5e0c, 0xffa51c, 0xfff0b0],
  ice: [0x1c68c8, 0x50c0f8, 0xb8f0ff, 0xffffff],
  volt: [0xf09000, 0xffcc00, 0xfff070, 0xffffff],
  hyper: [0xd8280c, 0xff7a14, 0xffd040, 0xfffff0],
  hyper2: [0xa01848, 0xff4a50, 0xffb060, 0xfff8e0],
};

export const GL = LIB + /* glsl */`
vec3 rainbow(float t){ vec3 c = .5+.5*cos(TAU*(t+vec3(0.,.33,.67))); return c*c*.85+.15; }
float sdTri(vec2 p, float r){
  const float k = 1.7320508; p.x = abs(p.x)-r; p.y = p.y+r/k;
  if (p.x+k*p.y>0.) p = vec2(p.x-k*p.y, -k*p.x-p.y)/2.;
  p.x -= clamp(p.x, -2.*r, 0.); return -length(p)*sign(p.y);
}
float sdHex(vec2 p, float r){
  const vec3 k = vec3(-.866025404,.5,.577350269); p = abs(p); p -= 2.*min(dot(k.xy,p),0.)*k.xy;
  p -= vec2(clamp(p.x,-k.z*r,k.z*r), r); return length(p)*sign(p.y);
}
// Four-point sparkle field, >0 inside.
float sparkle(vec2 p, float e){ vec2 q = abs(p)+.0005; return 1.-(pow(q.x,e)+pow(q.y,e)); }
`;

const v4 = () => ({ value: new THREE.Vector4() });
const col = () => ({ value: new THREE.Color() });
const DEFS = {}, pools = {};
// Same uniform layout as the mind pack, plus optional shared textures.
export function defMat(kind, vs, fs, o = {}, extra) { DEFS[kind] = { vs, fs, o, extra }; }
function getMat(kind) {
  const m = pools[kind]?.pop(); if (m) return m;
  const { vs, fs, o, extra } = DEFS[kind];
  const mat = shader({ ...PREMUL, side: THREE.DoubleSide, ...o, vertexShader: HEAD + PULL + vs, fragmentShader: HEAD + GL + fs,
    uniforms: { uTex: { value: vfxTex() }, uPull: { value: 0 }, uEro: v4(), uA: v4(), uB: v4(), uC: v4(), uC0: col(), uC1: col(), uC2: col(), uC3: col(), ...extra?.() } });
  mat.userData.kind = kind; mat.name = 'drake-' + kind; mat.userData.side = mat.side;
  return mat;
}

class DFx {
  constructor(S, kind, geo, o) {
    this.mat = getMat(kind); this.u = this.mat.uniforms;
    this.mesh = new THREE.Mesh(geo || GEO.quad(), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = layer(o.order ?? 12); this.mesh.userData.noReflect = true;
    this.u.uEro.value.set(o.ero || 0, o.op ?? 1, rand(0, 5), o.glow ?? 0.8);
    this.u.uA.value.set(...(o.a || [0, 0, 0, 0])); this.u.uB.value.set(...(o.b || [0, 0, 0, 0])); this.u.uC.value.set(...(o.c || [0, 0, 0, 0]));
    this.pal(o.pal || DP.drake);
    this.u.uPull.value = o.pull || 0;
    this.mat.depthTest = o.depthTest ?? true; this.mat.side = o.side ?? this.mat.userData.side;
    this.t = 0; this.life = o.life ?? 1; this.fn = o.fn; this.dead = false; this.speed = 1;
    S.root.add(this.mesh); S.list.push(this);
  }
  pal(p) { this.u.uC0.value.set(p[0]); this.u.uC1.value.set(p[1]); this.u.uC2.value.set(p[2]); this.u.uC3.value.set(p[3]); return this; }
  get A() { return this.u.uA.value; } get B() { return this.u.uB.value; } get C() { return this.u.uC.value; }
  set ero(v) { this.u.uEro.value.x = v; } get ero() { return this.u.uEro.value.x; }
  set op(v) { this.u.uEro.value.y = v; } get op() { return this.u.uEro.value.y; }
  set glow(v) { this.u.uEro.value.w = v; }
  set pull(v) { this.u.uPull.value = v; }
  kill() { if (this.dead) return; this.dead = true; this.mesh.removeFromParent(); (pools[this.mat.userData.kind] ||= []).push(this.mat); }
}
export function fx(S, kind, geo, o = {}) {
  const f = new DFx(S, kind, geo, o);
  if (o.delay) {
    const fn = o.fn, d = o.delay, L = f.life; f.life = L + d;
    f.fn = (f, k, dt) => { const on = f.t >= d; f.mesh.visible = on; if (on) fn?.(f, Math.min(1, (f.t - d) / L), dt); };
  }
  f.fn?.(f, 0, 0); return f;
}
