import * as THREE from 'three';
import { anim, ease, clock, clamp, smooth, damp, rng } from '../../../../../core.js';
import { G } from '../../../../../state.js';
import { POST } from '../../../../../hd/shared.js';
import { makeEnv, mixEnv } from '../../../../../hd/light.js';
import { Atlas } from '../../../../../hd/rooms/civic/kit.js';
import { ELITE } from '../../layout/elite.js';
import { has } from '../../shared.js';
import { HK, count } from './kit.js';
import { hallUniforms, bakeLights, hallMat, floorMat, artMat, col3, setLight } from './mat.js';
import { Sprites, SP, Cloth, flames, mist, makeShafts, burst, portal, spill, wave, beam, setA, FIRE } from './fx.js';

// Common frame of a League hall: merged geometry, light, effects, the sealed door and the story events.

export const pulse = (k, a = 0.2, b = 0.6) => smooth(0, a, k) * (1 - smooth(b, 1, k));
const FIRE_LIGHT = { fire: 0xff8a3a, ghost: 0x9a60ff, wisp: 0x40e0c8, gold: 0xffc050, crimson: 0xff5030, frost: 0x60b0ff };

export class Hall {
  constructor(ctx, id, o) {
    this.A = ctx.A; this.D = ctx.D; this.id = id; this.L = ELITE[id]; this.o = o;
    this.S = ctx.A.scene; this.R = rng(o.seed || 11);
    this.U = hallUniforms(o.light);
    this.mat = hallMat(this.U, o.mat);
    this.K = new HK(o.seed || 11); // casts shadows
    this.W = new HK((o.seed || 11) + 1); // shell, no shadows
    this.art = new HK(3); this.atlas = null;
    this.sp = new Sprites(o.seed || 5); this.cloth = new Cloth();
    this.fires = []; this.lights = []; this.mists = []; this.shafts = []; this.ticks = []; this.events = {}; this.poses = [];
    this.st = { open: 0, excite: 0, won: false, busy: 0 };
    [this.bx, this.bz] = this.L.boss;
    for (const [x, z, r] of this.D.keep || []) ctx.take(x, z, r);
    this.env0 = makeEnv(this.A.light.env);
    this.env1 = o.after ? makeEnv({ ...this.D.env, ...o.after }) : null;
    this.envBase = { ...this.env0, sunColor: this.env0.sunColor.clone() };
  }
  rnd(a = 0, b = 1) { return a + (b - a) * this.R(); }
  pick(a) { return a[Math.floor(this.R() * a.length)]; }
  /** Distance outside the walkable floor. */
  edge(x, z) { return this.D.walk.d(x, z, 40); }
  add(o, x, y, z) { if (!o) return o; if (x !== undefined) o.position.set(x, y, z); this.S.add(o); return o; }
  tick(fn) { this.ticks.push(fn); return fn; }
  /** fn(k) poses everything that changes when the hall is won, k in 0..1. */
  pose(fn) { this.poses.push(fn); return fn; }
  setOpen(k) { this.st.open = k; this.U.uOpen.value = k; for (const p of this.poses) p(k); if (this.env1) { mixEnv(this.envBase, this.env0, this.env1, k); mixEnv(this.A.light.env, this.env0, this.env1, k); } }

  /** A separate moving piece. */
  part(fn, x = 0, y = 0, z = 0, { cast = true, parent = this.S } = {}) {
    const K = new HK(this.ticks.length + 17); fn(K);
    const m = new THREE.Mesh(K.geometry(), this.mat); m.castShadow = cast; m.receiveShadow = true;
    m.position.set(x, y, z); parent.add(m); return m;
  }
  floor(deck, body, o = {}) {
    const g = o.geo || deck.geo(0);
    const m = new THREE.Mesh(g, floorMat(this.U, this.id + (o.key || ''), body, { ...o, uniforms: { ...deck.uniforms, ...o.uniforms } }));
    m.receiveShadow = true; return this.add(m);
  }
  /** Painted rectangle in the hall atlas. */
  paint(w, h, fn, key) { this.atlas ||= new Atlas(1024, 1024); return this.atlas.add(w, h, fn, key); }

  light(x, y, z, r, c, i = 1) { this.lights.push({ x, y, z, r, c, i }); }
  halo(x, y, z, r, c, k = 0.4, o = {}) { this.sp.add(SP.halo, [x, y, z], c, r, { k, a: o.push ?? r * 0.3, grp: o.grp ?? 1 }); }
  /** Flame with its halo, embers and baked light. */
  fire(f, o = {}) {
    const pal = o.pal || this.o.fire || 'fire', c = FIRE_LIGHT[pal], s = f.s;
    this.fires.push({ ...f, pal, ...o });
    if (o.light !== 0) this.light(f.x, f.y, f.z, (o.r || 6) * Math.max(0.6, s), c, o.light ?? 0.7);
    this.halo(f.x, f.y + 0.9 * s, f.z, 2.6 * s, c, o.halo ?? 0.45, { push: s });
    if (o.embers !== 0) this.sp.many(SP.rise, o.embers || 7, [f.x, f.y + 0.5 * s, f.z], c, 0.05 * Math.max(0.7, s), { k: 3, a: 3.5 * s, b: 0.5 * s });
    return f;
  }
  shaft(x, z, w, i = 1, len = 18, dir = this.A.light.env.sunDir) { this.shafts.push({ a: [x + dir.x * len, dir.y * len, z + dir.z * len], b: [x, -0.3, z], w0: w * 0.6, w1: w, i }); }

  /** The lit passage behind the forward door. */
  passage(x, z, pts, col, col2, w = 3.4) {
    this.add(portal(this.U, pts, col, col2), x, 0, z);
    this.add(spill(this.U, w, 7, col, 0.45), x, 0, z + 0.6);
    this.sp.many(SP.rise, 24, [x, 0.2, z + 1.2], col, 0.07, { k: 2.5, a: 4, b: w * 0.45, grp: 3 });
    this.halo(x, 2.4, z + 1, 4.5, col, 0.5, { grp: 3, push: 1 });
    this.pose((k) => setLight(this.U, 0, x, 2.2, z + 2.2, 9, col, 1.3 * k));
  }

  burst(o) { return this.add(burst(o)); }
  ring(col, k = 1.5) { const w = wave(col3(col, k)); setA(w, 0); w.position.y = 0.08; return this.add(w); }
  pillarOfLight(r, h, col, k = 1) { const b = beam(r, r * 0.8, h, col3(col, k)); b.material.forceSinglePass = true; setA(b, 0); return this.add(b); }
  /** Expanding ground ring over k. */
  ripple(w, k, x, z, r, a = 1) { w.position.x = x; w.position.z = z; w.scale.setScalar(0.5 + ease.out(clamp(k, 0, 1)) * r); setA(w, k > 0 && k < 1 ? a * (1 - k) * smooth(0, 0.1, k) : 0); }
  flash(col, a = 0.25) { if (clock.skip || G.noRender) return; POST.flashColor.set(col); POST.flash = Math.max(POST.flash, a); }
  quake(a = 0.5) { if (clock.skip || G.noRender) return; POST.shockwave(a, 0.5, 0.55); }

  /** Register an event. fn(k) runs over dur seconds and is left at k = 1. */
  on(name, dur, fn, before, after) {
    this.events[name] = async (arg) => {
      this.st.busy++;
      try { before?.(arg); await anim(dur, (_, k) => fn(k), ease.lin); after?.(arg); } finally { this.st.busy--; }
    };
  }
  excite(v) { this.st.excite = v; this.U.uExcite.value = v; this.A.light.env.bloom = this.envBase.bloom * (1 + v * 0.5); }
  sweep(k, x, z, r, a = 1) { this.U.uRipple.value.set(x, z, k * r, k > 0 && k < 1 ? a * (1 - k * k) : 0); }

  finish() {
    const { K, W, U, o } = this;
    bakeLights(U, this.lights, o.half || 32);
    const mesh = (kit, mat, cast) => { if (!kit.n) return; const m = new THREE.Mesh(kit.geometry(), mat); m.castShadow = cast; m.receiveShadow = true; kit.release(); this.S.add(m); };
    mesh(K, this.mat, true); mesh(W, this.mat, false);
    if (this.atlas) mesh(this.art, artMat(U, this.atlas.texture(), o.art), false);
    if (this.fires.length) this.flames = this.add(flames(this.fires, U, o.fire));
    this.add(this.sp.build(U));
    if (this.mists.length) this.mist = this.add(mist(this.mists, U, o.mist || 0x8080a0, o.mistOpts));
    if (this.shafts.length) { const [c, g] = o.shaft || [0xffe0b0, 0.3]; this.add(makeShafts(this.shafts, col3(c).toArray(), g)).material.forceSinglePass = true; }
    if (o.cloth) this.add(this.cloth.build(U, o.cloth.paint, o.cloth));

    const st = this.st, A = this.A;
    const snap = () => { st.won = false; this.excite(0); this.sweep(0, 0, 0, 1); U.uChase.value = 0; this.reset?.(); this.setOpen(has(this.id) ? 1 : 0); };
    const defeat = this.events.defeat;
    A.onEvent = (name, arg) => {
      if (name === 'defeat') {
        st.won = true; st.from = st.open;
        return defeat ? defeat(arg) : anim(1.2, (k) => this.setOpen(Math.max(st.from, k)));
      }
      return this.events[name]?.(arg);
    };
    A.arrive = snap;
    snap();
    A.updaters.push((dt, t, cam) => {
      if (!st.busy) {
        const want = has(this.id);
        if (!G.busy) st.won = false;
        const target = want || st.won ? 1 : 0;
        // api.boss() sets the flag before its closing line; hold the seal until `defeat` or the end of the scene
        const near = this.L.exit && G.player && Math.hypot(G.player.x - this.L.exit[0], G.player.z - this.L.exit[1]) < 4;
        if (target && st.open < 1 && (!G.busy || near || st.won || o.eager)) this.setOpen(Math.min(1, st.open + dt / 1.2));
        else if (!target && st.open > 0) this.setOpen(Math.max(0, st.open - dt / 0.6));
      }
      for (const f of this.ticks) f(dt, t, cam);
    });
    return this;
  }
  /** Door progress inside a defeat animation. */
  unseal(k, a = 0.25, b = 0.95) { this.setOpen(Math.max(this.st.from || 0, ease.io(clamp((k - a) / (b - a), 0, 1)))); }
}

/** Scene definition for one hall. */
export const hall = (id, o, build) => ({ shell: false, doors: false, build(ctx) { const H = new Hall(ctx, id, o); build(H); H.finish(); } });

export { damp, count, FIRE };
