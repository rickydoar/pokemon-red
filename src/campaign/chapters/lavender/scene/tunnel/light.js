import * as THREE from 'three';
import { lerp, smooth, damp } from '../../../../../core.js';
import { G } from '../../../../../state.js';
import { makeEnv, mixEnv } from '../../../../../hd/light.js';
import { POST } from '../../../../../hd/shared.js';
import { tunnelLight, player } from '../../layout/flags.js';

// The three ways Rock Tunnel can be lit, and the change from one to another.

const V3 = (a = [0, 0, 0]) => ({ value: new THREE.Vector3(...a) });
const V4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) });
const NUM = ['reach', 'core', 'lamps', 'glow', 'halo', 'lamp'], COL = ['key', 'sky', 'ground', 'pool'];

export function lightUniforms(dir) {
  return {
    uRtFocus: V4(), uRtView: V4(0, -1, 10, 1), uRtKey: V3(), uRtSky: V3(), uRtGnd: V3(), uRtKey0: V3(), uRtSky0: V3(), uRtGnd0: V3(),
    uRtPool: V4(0, 2, 0, 8), uRtPoolC: V4(), uRtK: V4(1, 1, 1, 1), uRtWave: V4(), uRtWaveC: V3(), uRtDir: { value: dir.clone().normalize() },
  };
}

export function createLighting(A, D, U) {
  const look = D.look, modes = {};
  for (const [k, m] of Object.entries(look.modes)) modes[k] = { ...m, env: makeEnv({ ...D.env, cloudShadow: 0, wind: 0.15, shafts: 0, ...m.env }) };
  const copy = (m) => { const o = { env: makeEnv() }; mixEnv(o.env, m.env, m.env, 0); for (const k of NUM) o[k] = m[k]; for (const k of COL) o[k] = [...m[k]]; return o; };
  const blend = (o, a, b, t) => { mixEnv(o.env, a.env, b.env, t); for (const k of NUM) o[k] = lerp(a[k], b[k], t); for (const k of COL) for (let i = 0; i < 3; i++) o[k][i] = lerp(a[k][i], b[k][i], t); return o; };

  // one real light so characters and pickups near the player pick up the lantern
  const lamp = new THREE.PointLight(0xffa860, 0, 13, 1.2); A.scene.add(lamp);

  let mode = tunnelLight(), from = null, t = 1, dur = look.fade, pending = 0, wave = false, kick = 0, shown = false, burst = 0;
  const cur = copy(modes[mode]), at = new THREE.Vector3(); let placed = false;

  const apply = (time) => {
    mixEnv(A.light.env, cur.env, cur.env, 0);
    A.scene.background.copy(cur.env.fog);
    const flick = mode === 'lantern' ? 1 + Math.sin(time * 7.3) * 0.025 + Math.sin(time * 12.1 + 1) * 0.02 + Math.sin(time * 2.3) * 0.02 : 1;
    const src = wave ? modes[mode] : cur;
    U.uRtKey.value.fromArray(src.key); U.uRtSky.value.fromArray(src.sky); U.uRtGnd.value.fromArray(src.ground);
    const grow = 1 + kick * 0.25;
    U.uRtPool.value.set(at.x, 2.2, at.z, cur.reach * grow);
    U.uRtPoolC.value.set(cur.pool[0] * (1 + kick * 0.5), cur.pool[1] * (1 + kick * 0.5), cur.pool[2] * (1 + kick * 0.5), cur.core);
    U.uRtK.value.set(cur.lamps, cur.glow, cur.halo, flick);
    lamp.intensity = cur.lamp * flick; lamp.position.set(at.x, 3.2, at.z);
  };
  const follow = (dt, snap) => {
    const p = player(); if (!p) return;
    if (snap || !placed || Math.hypot(p.x - at.x, p.z - at.z) > 8) { at.set(p.x, 0, p.z); placed = true; }
    else { at.x = damp(at.x, p.x, 14, dt); at.z = damp(at.z, p.z, 14, dt); }
  };
  const settle = () => { t = 1; wave = false; kick = 0; burst = 0; U.uRtWave.value.set(0, 0, 0, 0); blend(cur, modes[mode], modes[mode], 1); };

  const snap = () => { mode = tunnelLight(); pending = 0; settle(); follow(0, true); apply(0); };

  const flourish = () => {
    shown = true;
    if (mode === 'dark') return;
    kick = 1; burst = 1;
    if (mode === 'flash') { U.uRtWaveC.value.set(1.2, 1.1, 0.85); POST.flashColor.setRGB(1, 0.97, 0.88); POST.flash = Math.max(POST.flash, 0.25); }
    else { U.uRtWaveC.value.set(0.8, 0.42, 0.14); POST.flashColor.setRGB(1, 0.7, 0.4); POST.flash = Math.max(POST.flash, 0.1); }
  };
  const start = (next) => {
    from = copy(cur); mode = next; t = 0; shown = false; kick = 0; burst = 0;
    wave = next !== 'dark'; dur = look.fade * (next === 'flash' ? 1.4 : 1);
    if (wave) { U.uRtKey0.value.fromArray(from.key); U.uRtSky0.value.fromArray(from.sky); U.uRtGnd0.value.fromArray(from.ground); }
    if (next === 'flash' || pending > 0) flourish();
    pending = 0;
  };

  snap();
  return {
    arrive: snap,
    /** The 'light' event adds the flourish. The state decides the mode, even when it lands a moment later. */
    event() {
      follow(0, false);
      const now = tunnelLight();
      if (now !== mode) { pending = 1; start(now); }
      else if (t < 1) { if (!shown) flourish(); }
      else pending = 1;
    },
    update(dt, time) {
      if (G.area !== A) return;
      const now = tunnelLight();
      if (now !== mode) start(now);
      pending = Math.max(0, pending - dt);
      follow(dt, false);
      if (t < 1) {
        t = Math.min(1, t + dt / dur);
        const e = smooth(0, 1, t);
        blend(cur, from, modes[mode], e);
        // a lantern catches with a stutter before it settles
        if (mode === 'lantern' && t < 0.4) { const s = 0.75 + 0.25 * Math.sin(t * 60); for (let i = 0; i < 3; i++) cur.pool[i] *= s; }
        const R = 1 + (mode === 'flash' ? 70 : 40) * t * (0.6 + 0.4 * t);
        if (wave) U.uRtWave.value.set(at.x, at.z, R, burst * (1 - smooth(0.5, 1, t)));
        else U.uRtWave.value.set(0, 0, 0, 0);
        kick = Math.max(0, kick - dt / dur);
        if (t >= 1) settle();
      }
      apply(time);
    },
  };
}
