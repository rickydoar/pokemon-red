import * as THREE from 'three';
import { anim, wait, ease, clamp, lerp, rand } from '../../core.js';
import { U, POST, QUALITY } from '../shared.js';
import { getMat, freeMat, GRADE } from './mats.js';
import { GEO } from './geo.js';
import { Particles, SH } from './particles.js';
import { contain } from '../battle/framing.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);
export const TAU = Math.PI * 2;
export const cnt = (n) => Math.max(1, Math.round(n * QUALITY.k));
export const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
export const rdir = (s = 1) => { const z = rand(-1, 1), a = rand(0, TAU), r = Math.sqrt(1 - z * z); return V(r * Math.cos(a) * s, z * s, r * Math.sin(a) * s); };
export { anim, wait, ease, clamp, lerp, rand, SH };

// Palettes: deep, body, light, core
export const PAL = {
  water: [0x0a3aa8, 0x1580f0, 0x4ccfff, 0xf0faff],
  surgewater: [0x08288c, 0x1068f0, 0x38d4ff, 0xf0fcff],
  fire: [0xc01c0c, 0xff5e0c, 0xffa51c, 0xfff0b0],
  hit: [0xe8501a, 0xff9a2a, 0xffd060, 0xfff8e0],
  claw: [0xd8402a, 0xff8a50, 0xffd0a0, 0xffffff],
  wind: [0x2a9ab0, 0x6fd8d0, 0xc8f8ee, 0xffffff],
  quick: [0x3a58f0, 0x6c9cff, 0xb8d4ff, 0xffffff],
  wing: [0x4a70e8, 0x86b4ff, 0xcfe4ff, 0xffffff],
  gold: [0xe07a10, 0xffb52e, 0xffe27a, 0xfffbe8],
  ball: [0x3a8cff, 0x8fd0ff, 0xd8f2ff, 0xffffff],
  red: [0xa01020, 0xff3a3a, 0xff9a80, 0xfff0e8],
  guard: [0x1a6ad0, 0x48b8ff, 0xa8ecff, 0xffffff],
  down: [0x2a2aa0, 0x5a6cff, 0xa0b4ff, 0xeef2ff],
  roar: [0xd8501a, 0xff9a40, 0xffd890, 0xffffff],
  sand: [0xb07a3a, 0xe0b46a, 0xf6dca0, 0xfff4dc],
  cute: [0xe0508a, 0xff90c0, 0xffd0e4, 0xffffff],
};
export function palOf(hex) {
  const c = new THREE.Color(hex), hsl = {}; c.getHSL(hsl);
  const mk = (l, s = 1) => new THREE.Color().setHSL(hsl.h, Math.min(1, Math.max(0.6, hsl.s) * s), l).getHex();
  return [mk(0.38), mk(0.55), mk(0.75), mk(0.94)];
}

const DEF = {
  water: { flow: [1, 0.16, 0.05, -1.6], mask: [0, 0.15, 0, 0.25], ext: [0, 0.86, 0, 0], glow: 0.25 },
  wave: { flow: [0.16, 0.12, 0.02, -0.7], mask: [0, 0, 0, 0.2], ext: [0, 0.93, 1, 1], glow: 0.2 },
  fire: { flow: [1, 0.22, 0.1, -2.6], mask: [0, 0.1, 0.5, 0], ext: [0.1, 0.5, 0, 0], glow: 0.9 },
  energy: { flow: [0.6, 0.12, 0, -1.5], mask: [1, 0.5, 0.15, 0.7], ext: [0, 0.8, 0, 0], glow: 0.8 },
  bubble: { flow: [1, 1, 0, 0], mask: [0, 0, 0, 0], ext: [0, 0, 0, 0], glow: 0.3 },
  card: { flow: [1, 1, 0, 0], mask: [0, 0, 0, 0], ext: [0.3, 0.85, 0, 0], glow: 0.8 },
};

// A pooled effect mesh with friendly setters.
class Fx {
  constructor(stage, kind, geo, o) {
    this.st = stage; this.mat = getMat(kind); this.u = this.mat.uniforms; this.kind = kind;
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = o.order ?? 10;
    const d = DEF[kind], u = this.u;
    u.uWin.value.set(0, 1, o.mode || 0, rand(0, 10));
    const r = o.r ?? 0.3; u.uRad.value.set(o.r0 ?? r, o.r1 ?? r, o.bulge || 0, o.curve || 1);
    u.uCap.value.set(o.taper || 0, o.cap || 0, o.round ?? 1, o.twist || 0);
    u.uHel.value.set(...(o.hel || [0, 0, 0, 0]));
    u.uWob.value.set(...(o.wob || [0, 1, 8, 0]));
    u.uLobe.value.set(...(o.lobe || [0, 0, 0, 0]));
    u.uRef.value.set(0, 1, 0, o.cup || 0);
    u.uFlow.value.set(...(o.flow || d.flow));
    u.uMask.value.set(...(o.mask || d.mask));
    u.uExt.value.set(...(o.ext || d.ext));
    u.uEro.value.set(o.ero || 0, o.op ?? 1, rand(0, 5), o.glow ?? d.glow);
    u.uK.value = 0; u.uKind.value = o.k || 0;
    const pal = o.pal || (kind === 'fire' ? PAL.fire : PAL.water);
    u.uC0.value.set(pal[0]); u.uC1.value.set(pal[1]); u.uC2.value.set(pal[2]); u.uC3.value.set(pal[3]);
    this.mat.depthTest = o.depthTest ?? true;
    this.t = 0; this.life = o.life ?? 1; this.fn = o.fn; this.dead = false; this.speed = 1;
    stage.root.add(this.mesh); stage.list.push(this);
    if (o.mode) this.path(o.a, o.b, o.c1, o.c2);
  }
  path(a, b, c1, c2) {
    const u = this.u; u.uP0.value.copy(a); u.uP3.value.copy(b);
    if (c1 && !c2) { u.uP1.value.lerpVectors(a, c1, 2 / 3); u.uP2.value.lerpVectors(b, c1, 2 / 3); }
    else if (c1) { u.uP1.value.copy(c1); u.uP2.value.copy(c2); }
    else { u.uP1.value.lerpVectors(a, b, 1 / 3); u.uP2.value.lerpVectors(a, b, 2 / 3); }
    const d = _d.subVectors(b, a); const L = d.length();
    u.uLen.value = Math.max(0.1, c1 ? (a.distanceTo(u.uP1.value) + u.uP1.value.distanceTo(u.uP2.value) + u.uP2.value.distanceTo(b)) : L);
    if (!this.refLock) { if (Math.abs(d.y) > L * 0.9) u.uRef.value.set(1, 0, 0, u.uRef.value.w); else u.uRef.value.set(0, 1, 0, u.uRef.value.w); }
    return this;
  }
  at(t, out = V()) { const u = this.u, s = 1 - t; return out.set(0, 0, 0).addScaledVector(u.uP0.value, s * s * s).addScaledVector(u.uP1.value, 3 * s * s * t).addScaledVector(u.uP2.value, 3 * s * t * t).addScaledVector(u.uP3.value, t * t * t); }
  win(a, b) { this.u.uWin.value.x = a; this.u.uWin.value.y = Math.max(b, a + 0.001); this.mesh.visible = b - a > 0.004; return this; }
  set ero(v) { this.u.uEro.value.x = v; } get ero() { return this.u.uEro.value.x; }
  set op(v) { this.u.uEro.value.y = v; } get op() { return this.u.uEro.value.y; }
  set k(v) { this.u.uK.value = v; }
  set glow(v) { this.u.uEro.value.w = v; }
  rad(r0, r1 = r0) { this.u.uRad.value.x = r0; this.u.uRad.value.y = r1; return this; }
  kill() { if (this.dead) return; this.dead = true; this.mesh.removeFromParent(); freeMat(this.mat); }
}
const _d = V();

// Any other object living on the stage for a while. fn(f, k, dt); end(f) runs once on removal.
class Prop {
  constructor(stage, obj, o) {
    this.st = stage; this.mesh = obj; this.t = 0; this.life = o.life ?? 1; this.fn = o.fn; this.end = o.end; this.dead = false; this.speed = 1;
    this.u = { uEro: { value: { z: 0 } } };
    stage.root.add(obj); stage.list.push(this);
  }
  kill() { if (this.dead) return; this.dead = true; this.mesh.removeFromParent(); try { this.end?.(this); } catch (e) { console.error(e); } }
}

export const CARD = { ring: 0, star: 1, flare: 2, glow: 3, sigil: 4, puddle: 5, scorch: 6, crack: 7, chevron: 9, patch: 10, caustic: 11, arc: 12 };

// How effects adapt to each arena's light. body: contrast on pale backdrops. calm: glow restraint in the dark.
// veil: backdrop dimming held while an effect plays. dimK: scale on requested dimming.
const LOOKS = {
  water: { body: 1, veil: 0.38 },
  cave: { calm: 0.2, dimK: 0.65 },
};

export class Stage {
  constructor(B) {
    this.B = B; this.root = new THREE.Group(); this.root.name = 'hd-vfx'; B.scene.add(this.root);
    this.list = []; this.tasks = []; this.P = new Particles(this.root);
    this.dim = 0; this.dimT = 0; this.dimK = 6; this.wave = null; this.time = 0; this.vig0 = POST.vignette; this.vigT = this.vig0; this.ownVig = false;
    this.indoor = !!(B.arena?.gym || B.arena?.biome === 'cave' || B.arena?.enclosed);
    this.look = (B.arena?.hd && (LOOKS[B.arena.biome] || B.arena.vfxLook)) || {}; this.veil = 0; this.busy = 0; this.linger = 0;
    this.dustC = new THREE.Color(B.arena?.dust ?? 0xb8a888).lerp(new THREE.Color(0xf0e2c8), this.indoor ? 0.3 : 0.7).getHex();
  }
  get cam() { return this.B.camera; }

  // ---- spawning ----
  tube(kind, o) { return this._go(new Fx(this, kind, o.lo ? GEO.tubeLo() : GEO.tube(), { mode: 1, ...o })); }
  band(kind, o) { return this._go(new Fx(this, kind, GEO.band(), { mode: o.face === false ? 2 : 3, ...o })); }
  shape(kind, geo, o) { return this._go(new Fx(this, kind, geo, { mode: 0, ...o })); }
  card(k, o) { return this._go(new Fx(this, 'card', GEO.quad(), { k, ...o })); }
  prop(obj, o = {}) { return this._go(new Prop(this, obj, o)); }
  _go(f) { f.fn?.(f, 0, 0); return f; }
  // Run fn(k, dt, t) for dur seconds without blocking.
  task(dur, fn, end) { const t = { t: 0, dur, fn, end }; this.tasks.push(t); fn?.(0, 0, 0); return t; }
  after(s, fn) { return this.task(s, null, fn); }
  // Emit n per second for dur.
  emit(dur, rate, fn) { let acc = 0; return this.task(dur, (k, dt, t) => { acc += rate * QUALITY.k * dt; while (acc >= 1) { acc--; fn(k, t); } }); }

  // ---- global state ----
  setDim(v, k = 6) { this.dimT = v; this.dimK = k; }
  // Hold the arena's backdrop veil while `p` runs.
  during(p) {
    if (!this.look.veil || !p?.finally) return p;
    this.busy++; return p.finally(() => { this.busy = Math.max(0, this.busy - 1); });
  }
  setVig(v) { this.vigT = v; this.ownVig = true; }
  grassWave(p, r = 10, dur = 0.9) { this.wave = { x: p.x, z: p.z, r, dur, t: 0 }; }
  ripple(p, s = 1) {
    const w = this.B.arena?.water; if (!w?.ripple) return;
    try {
      w.ripple(p.x, p.z, s);
      // carry the disturbance out to the lake shore behind the arena
      const wd = this.B.arena.waterDist; if (wd && this.B.arena.waterCarry !== false) { let z = p.z; for (let i = 0; i < 30 && wd(p.x - 4, z) > -3; i++) z -= 1.5; w.ripple(p.x - 4, z, s); }
    } catch (e) { /* optional hook */ }
  }
  screen(p) { const v = p.clone().project(this.cam); return [clamp(v.x * 0.5 + 0.5, 0.1, 0.9), clamp(v.y * 0.5 + 0.5, 0.1, 0.9)]; }
  post({ ab = 0, blur = 0, impact = 0, flash = 0, col = 0xffffff, wet = 0, shock = 0, at } = {}) {
    POST.aberration = Math.max(POST.aberration, Math.min(1, ab) * 0.7); POST.radialBlur = Math.max(POST.radialBlur, Math.min(1, blur) * 0.7); POST.impact = Math.max(POST.impact, Math.min(1, impact));
    if (flash > POST.flash) { POST.flash = flash; POST.flashColor.set(col); }
    POST.wet = Math.max(POST.wet, Math.min(1, wet) * 0.6);
    if (at) { const [x, y] = this.screen(at); if (shock) POST.shockwave(Math.min(1, shock) * 0.8, x, y); else POST.center.set(x, y); }
  }
  shake(v) { this.B.shake?.(v); }
  light(p, c, i) { if (this.B.arena?.fxLight) this.B.light?.(p, c, i); }

  // ---- camera ----
  camSet(pos, look, fov = 45, cut = true, k = 6) {
    const B = this.B; B.kind = 'custom'; B.drift = null; B.camK = k;
    B.tPos.copy(pos); B.tLook.copy(look); B.tFov = fov;
    if (B.tPos.y < 0.35) B.tPos.y = 0.35;
    if (B.director?.hd) {
      const asp = B.camera.aspect || 1.78;
      if (asp < 1.6) B.tFov = Math.min(80, (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * (1.6 / asp) ** 0.75) * 180) / Math.PI);
      B.tFov = contain(B.arena, B.tPos, B.tLook, B.tFov, 0.8);
      if (cut) B.shift = 0;
    }
    if (cut) { B.shift = 0; B.camPos.copy(B.tPos); B.camLook.copy(B.tLook); B.fov = B.tFov; const c = B.camera; if (c) { c.position.copy(B.camPos); c.lookAt(B.camLook); c.updateMatrixWorld(); } }
  }
  // Drive the camera exactly (for scripted dollies).
  camLock(pos, look, fov) { this.camSet(pos, look, fov, false, 30); const B = this.B; B.camPos.copy(B.tPos); B.camLook.copy(B.tLook); B.fov = B.tFov; }

  update(dt) {
    this.time += dt;
    GRADE.value.set(this.look.body || 0, this.look.calm || 0);
    // Short beats leave effects trailing, so the veil outlasts them a little.
    this.linger = this.busy ? 0.5 : Math.max(0, this.linger - dt);
    const vt = this.linger > 0 ? this.look.veil : 0;
    if (this.dim !== this.dimT || this.dim > 0 || this.veil !== vt || this.veil > 0) {
      this.dim += (this.dimT - this.dim) * (1 - Math.exp(-this.dimK * dt));
      if (Math.abs(this.dim - this.dimT) < 0.004) this.dim = this.dimT;
      this.veil += (vt - this.veil) * (1 - Math.exp(-(vt ? 8 : 4) * dt));
      if (Math.abs(this.veil - vt) < 0.004) this.veil = vt;
      U.uDim.value = Math.max(this.dim * (this.look.dimK ?? 1), this.veil);
    }
    if (this.ownVig) { POST.vignette += (this.vigT - POST.vignette) * (1 - Math.exp(-5 * dt)); if (this.vigT === this.vig0 && Math.abs(POST.vignette - this.vig0) < 0.003) { POST.vignette = this.vig0; this.ownVig = false; } }
    if (this.wave) {
      const w = this.wave; w.t += dt; const k = w.t / w.dur;
      if (k >= 1) { this.wave = null; U.uWave.value.set(0, 0, 0, 0); } else U.uWave.value.set(w.x, 0, w.z, Math.max(0.01, w.r * ease.out(k)));
    }
    const T = this.tasks; this.tasks = [];
    const keep = [];
    for (const t of T) {
      t.t += dt; const k = Math.min(1, t.t / Math.max(t.dur, 1e-4));
      try { t.fn?.(k, dt, t.t); if (k >= 1) t.end?.(); else keep.push(t); } catch (e) { console.error(e); }
    }
    this.tasks = keep.concat(this.tasks);
    const L = this.list; this.list = [];
    const live = [];
    for (const f of L) {
      if (f.dead) continue;
      f.t += dt; f.u.uEro.value.z += dt * f.speed;
      const k = Math.min(1, f.t / f.life);
      try { f.fn?.(f, k, dt); } catch (e) { console.error(e); f.kill(); }
      if (k >= 1) f.kill(); else if (!f.dead) live.push(f);
    }
    this.list = live.concat(this.list);
    this.P.update(dt);
  }
  restore() { this.dim = this.dimT = this.veil = this.linger = 0; U.uDim.value = 0; this.wave = null; U.uWave.value.set(0, 0, 0, 0); if (this.ownVig) { POST.vignette = this.vigT = this.vig0; this.ownVig = false; } }
  dispose() { for (const f of this.list) f.kill(); this.list = []; this.tasks = []; this.P.clear(); this.P.dispose(); this.root.removeFromParent(); this.restore(); }
}

const stages = new WeakMap();
export function stageOf(B) { let s = stages.get(B); if (!s) { s = new Stage(B); stages.set(B, s); GRADE.value.set(s.look.body || 0, s.look.calm || 0); } return s; }
export const peekStage = (B) => stages.get(B);
export function dropStage(B) { const s = stages.get(B); if (s) { s.dispose(); stages.delete(B); GRADE.value.set(0, 0); } }

