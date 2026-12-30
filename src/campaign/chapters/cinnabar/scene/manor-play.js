import * as THREE from 'three';
import { G } from '../../../../state.js';
import { POST } from '../../../../hd/shared.js';
import { damp, clamp, ease } from '../../../../core.js';
import { MANOR, switched, released, doorOpen } from '../layout/mansion.js';
import { has } from '../util.js';
import { F, mul, PI, HP, seg } from './manor-kit.js';
import { DOOR_COL, SHUTTER_H } from './manor-mat.js';
import { PAINT } from './manor-art.js';
import { statue } from './manor-statue.js';
import { C, candle, f, sci } from './manor-props.js';
import { passage } from './manor-shell.js';

// Shutters, switch statues, diaries and the per-frame state that drives them.

const center = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];

/** One colour-coded shutter with its posts and threshold markings. */
export function shutter(R, d, lab) {
  const { K, DK } = R, A = d.kind === 'a', glow = A ? F.doorA : F.doorB, paint = A ? F.paintA : F.paintB;
  const ry = d.axis === 'x' ? HP : 0, H = SHUTTER_H, hw = d.hw;
  const [x0, z0, x1, z1] = passage(R, d), half = (d.axis === 'x' ? x1 - x0 : z1 - z0) / 2;
  const frame = lab ? 0x3a4050 : 0x4a3a36, metal = lab ? 0x8a94a8 : 0x6a6470;
  R.tag([d.x, d.z, 0, 5]);
  R.at(d.x, 0, d.z, ry, () => {
    // posts
    for (const s of [-1, 1]) {
      const x = s * (hw + 0.12);
      K.s(frame, lab ? 'plain' : 'stone', lab ? F.metal : 0); K.box(x, (H + 0.5) / 2, 0, 0.5, H + 0.5, 0.8, { b: 0.05, ao: 0.3 });
      K.box(x, 0.2, 0, 0.66, 0.4, 1.0, { b: 0.05 });
      K.s([1, 1, 1], 'plain', paint); K.box(x, H + 0.55, 0, 0.7, 0.3, 1.0, { b: 0.06 });
      K.box(x, 1.0, 0, 0.56, 0.5, 0.86, { b: 0.03 });
      K.lit([1, 1, 1], 1, glow);
      for (const z of [-1, 1]) K.box(x, 1.95, z * 0.41, 0.14, 1.1, 0.04, { b: 0 });
      K.ball(x, H + 0.9, 0, 0.24, 0.24, 0.24, seg(12), 8, { ao: 0 });
      R.glow(x, H + 0.9, 0, 0xffffff, 1.3, 0.55, 0.05, A ? 2 : 3);
    }
    // threshold
    K.s(0x3a3640, 'stone'); K.flat(-hw, -half, hw, half, 0.015);
    K.lit([0.4, 0.4, 0.4], 1, glow);
    for (const z of [-1, 1]) {
      K.flat(-hw + 0.1, z * (half - 0.05), hw - 0.1, z * (half + 0.12), 0.03);
      for (let i = 0; i < 2; i++) for (const s of [-1, 1]) {
        const cz = z * (half + 0.7 + i * 0.55), y = 0.035;
        K.face([[0, y, cz - z * 0.3], [s * 0.8, y, cz + z * 0.15], [s * 0.8, y, cz + z * 0.35], [0, y, cz - z * 0.1]], [0, 1, 0]);
      }
    }
    R.light(0, 0, DOOR_COL[d.kind], 0.5, 5, true);
    R.glow(0, 0.6, 0, 0xffffff, 2.6, 0.18, 0.05, A ? 2 : 3);

    // the shutter itself, in two halves
    DK.tag([d.x, d.z, A ? -1 : -2, d.axis === 'x' ? -200 : -100]);
    for (const s of [-1, 1]) {
      const w = hw, cx = (s * w) / 2, n = 7, sh = H / n;
      for (let i = 0; i < n; i++) {
        const y = (i + 0.5) * sh;
        if (lab) {
          DK.s(i % 2 ? metal : mul(metal, 0.8), 'plain', F.metal); DK.box(cx, y, 0, w - 0.01, sh - 0.03, 0.26, { b: 0.04 });
          if (i === 1 || i === 5) { DK.s([1, 1, 1], 'plain', paint); DK.box(cx, y, 0, w - 0.01, sh * 0.8, 0.3, { b: 0.03 }); }
        } else {
          DK.s([i % 2 ? 0.75 : 0.95, 1, 1], 'plain', paint); DK.box(cx, y, 0, w - 0.01, sh - 0.04, 0.2, { b: 0.05 });
        }
      }
      DK.s(lab ? 0x2a2e3a : C.iron, 'plain', F.metal);
      DK.box(cx, 0.1, 0, w - 0.01, 0.2, 0.34, { b: 0.03 }); DK.box(cx, H - 0.1, 0, w - 0.01, 0.2, 0.34, { b: 0.03 });
      DK.box(s * 0.08, H / 2, 0, 0.14, H, 0.32, { b: 0.02 });
      if (!lab) for (const x of [0.7, 1.4]) DK.box(s * x, H / 2, 0, 0.1, H, 0.28, { b: 0.02 });
      // emblem: a diamond for `a`, a chevron for `b`, so the kinds differ by shape as well
      DK.s(0x1e1c24, 'plain', F.metal); DK.box(cx, 1.45, 0, 0.9, 0.9, 0.36, { b: 0.08 });
      DK.lit([1, 1, 1], 1, glow);
      if (A) DK.rbox(cx, 1.45, 0, 0.42, 0.42, 0.42, 0, 0, PI / 4, { b: 0.03 });
      else for (const o of [-0.13, 0.13]) for (const q of [-1, 1]) DK.rbox(cx + q * 0.13, 1.45 + o, 0, 0.36, 0.11, 0.42, 0, 0, -q * 0.6, { b: 0.02 });
    }
  });
  R.tag();
}

export function statues(R, kinds, o) {
  let i = 0;
  R.statues = [];
  for (const [room, [x, z]] of Object.entries(R.plan.statues)) {
    const [cx, cz] = center(R.plan.rooms[room]);
    // face the room, leaning toward the default camera
    const ry = Math.atan2(cx - x, Math.max(2, cz - z) + 3);
    R.round(x, z, 0.8, () => statue(R, kinds[i++ % kinds.length], o), { ry, solid: false, age: 0 });
    R.statues.push([x, z]);
  }
}

/** Open diary with a soft beacon while unread. */
function diary(R, i, y, z = 0.05, tilt = 0.25) {
  const K = R.K;
  R.at(0, y, z, 0, () => {
    K.s(0x7a2a2a, 'cloth'); K.box(0, 0.02, 0, 1.16, 0.05, 0.8, { b: 0.015 });
    K.s(C.gold, 'plain', F.metal); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.54, 0.03, b * 0.36, 0.1, 0.06, 0.1, { b: 0 });
    K.s(0xe8dcc0); K.box(0, 0.07, 0, 1.06, 0.07, 0.72, { b: 0.01 });
    R.cloth('diary', PAINT.diary, 1.45, 10, 1, (u, v) => [(u - 0.5) * 1.04, 0.11 + Math.sin(Math.abs(u - 0.5) * 2 * PI * 0.8) * 0.05, (0.5 - v) * 0.7], { mode: 1, k: 0.85, px: 256 });
    K.s(0xc83a3a, 'cloth'); K.box(0.08, 0.12, 0.3, 0.06, 0.01, 0.5, { b: 0 });
  }, tilt);
  R.glow(0, y + 0.3, z, 0xffe0a0, 1.2, 0.25, 0.1, 6 + i);
  R.fx(3, 10, 0, y + 0.2, z, 0xffe8b0, 0.09, { a: 1.6, b: 0.5, k: 2.2, grp: 6 + i });
  R.light(0, 0.4, 0xffd8a0, 1.1, 4.5);
}

export function diaries(R, lab) {
  MANOR.diaries.forEach(([fl, x, z], i) => {
    if (fl !== R.fl) return;
    const room = Object.values(R.plan.rooms).find((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
    const south = room && z > (room[1] + room[3]) / 2, ry = south ? PI : 0, K = R.K;
    R.put(x, z, ry, 2, 1.2, () => {
      const kind = i % 3;
      if (!lab) {
        if (kind === 2) { // lectern flanked by low stands
          K.s(C.woodD, 'wood'); K.lathe(0, 0, 0, [[0.5, 0], [0.48, 0.1], [0.2, 0.2], [0.13, 0.5], [0.18, 0.7], [0.14, 1.0], [0.3, 1.1]], 10);
          K.rbox(0, 1.15, 0, 1.4, 0.08, 1.0, 0.3); K.box(0, 1.06, 0.5, 1.4, 0.12, 0.06);
          K.s(C.gold, 'plain', F.metal); K.ring(0, 0.7, 0, 0.19, 0.03, 12, 4);
          for (const s of [-1, 1]) { K.s(C.woodD, 'wood'); K.lathe(s * 0.8, 0, -0.1, [[0.2, 0], [0.06, 0.15], [0.05, 0.8], [0.2, 0.9], [0, 0.92]], 8); candle(R, s * 0.8, 0.92, -0.1, 0.25); }
          diary(R, i, 1.2, 0.02, 0.3);
        } else {
          if (kind === 0) f.table(K, 2.1, 1.25, 0.95, C.woodL); else sci.desk(K, 2.1, 1.25, 0.95, C.wood, C.woodD);
          K.s(kind === 0 ? 0x6a8a70 : 0x3a5a48, 'cloth'); K.box(0, 0.96, 0, 1.5, 0.02, 1.0, { b: 0 });
          candle(R, -0.82, 0.95, -0.35, 0.3); candle(R, -0.85, 0.95, 0.1, 0.18);
          f.bookStack(K, 0.82, 0.95, -0.3, 3, undefined, 0.9);
          K.s(0x2a3040, 'plain', F.gloss); K.cyl(0.82, 0.95, 0.25, 0.08, 0.07, 0.12, 8);
          K.s(0xf0ece0); K.rod([0.82, 1.0, 0.25], [0.95, 1.4, 0.15], 0.01, 0.05, 4);
          diary(R, i, 1.05, 0.08, 0.18);
        }
      } else {
        const body = 0x6a7488;
        if (kind === 1) {
          K.s(0x3a4050, 'plain', F.metal); K.box(0, 0.08, 0, 1.2, 0.16, 0.9, { b: 0.04 }); K.box(0, 0.6, -0.1, 0.4, 1.0, 0.4, { b: 0.04 });
          K.s(body, 'plain', F.metal); K.rbox(0, 1.15, 0, 1.5, 0.1, 1.05, 0.3);
          K.lit(0x50e0d0, 0.8); K.box(0, 0.6, 0.11, 0.1, 0.7, 0.03, { b: 0 });
          for (const s of [-1, 1]) { K.s(0x3a4050, 'plain', F.metal); K.box(s * 0.8, 0.35, 0, 0.4, 0.7, 0.7, { b: 0.04 }); f.paperStack(K, s * 0.8, 0.7, 0, 4); }
          diary(R, i, 1.22, 0.03, 0.3);
        } else {
          K.s(body, 'plain', F.metal); K.box(0, 0.92, 0, 2.1, 0.08, 1.25, { b: 0.03 });
          K.s(0x4a5264, 'plain', F.metal); for (const s of [-1, 1]) K.box(s * 0.75, 0.45, 0, 0.55, 0.9, 1.1, { b: 0.03, ao: 0.3 });
          K.box(0, 0.55, -0.5, 1.2, 0.7, 0.05, { b: 0 });
          K.s(0xa8b0c0, 'plain', F.metal); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) K.box(s * 0.75, 0.2 + j * 0.27, 0.56, 0.25, 0.04, 0.04, { b: 0 });
          K.s(0x2a2e3a, 'plain', F.metal); K.cyl(-0.85, 0.96, -0.4, 0.12, 0.1, 0.05, 8); K.tube([[-0.85, 1, -0.4], [-0.85, 1.6, -0.4], [-0.6, 1.75, -0.2]], 0.025, 5);
          K.lit(0xfff0d0, 1.2); K.ball(-0.58, 1.7, -0.18, 0.12, 0.06, 0.12);
          f.paperStack(K, 0.83, 0.96, -0.3, 4);
          diary(R, i, 1.06, 0.1, 0.18);
        }
      }
    }, { solid: false, age: 0.1, soot: 0.1 });
  });
}

// ---------------------------------------------------------------- runtime
const _d = new THREE.Vector3();
const DIM = new THREE.Color(DOOR_COL.a).multiplyScalar(0.75), BLAZE = new THREE.Color(DOOR_COL.b).multiplyScalar(1.5), DARK = new THREE.Color(0, 0, 0);
const eyeTarget = () => (released() ? DARK : switched() ? BLAZE : DIM);
const toward = (v, t, step) => (v < t ? Math.min(t, v + step) : Math.max(t, v - step));

/** Call before R.finish(). o.secret: { x, z, rect, seen } for the hidden vault. */
export function drive(R, o = {}) {
  for (let i = 0; i < 36; i++) R.motes.add(3, [0, 0, 0], 0xffffff, 0.1 + R.R() * 0.08, { grp: 4, k: 1.6 });
  const st = { a: 0, b: 0, s: 0, rel: 0, rev: 0, wave: 0, pulse: 0, save: null, fresh: true, found: false };
  const burst = (x, y, z, col, k) => { st.wave = 0.001; R.u.uMnFx.value.set(x, y, z, 0.001); R.u.uMnFxC.value.set(col).multiplyScalar(k); st.pulse = 1; };
  R.events = {
    switch(on) {
      const P = G.player; let best = [P.x, P.z], bd = 1e9;
      for (const s of R.statues) { const d = Math.hypot(s[0] - P.x, s[1] - P.z); if (d < bd) { bd = d; best = s; } }
      burst(best[0], 2.2, best[1], (on ?? switched()) ? DOOR_COL.b : DOOR_COL.a, 1.6);
    },
    release() { burst(G.player.x, 1.2, G.player.z, 0xffd890, 3); POST.flash = Math.max(POST.flash, 0.25); POST.flashColor.set(0xffe0b0); },
  };
  R.A.arrive = () => { st.fresh = true; st.found = false; st.wave = 0; st.pulse = 0; };
  R.later((u) => {
    if (o.secret) u.uMnHide.value.set(...o.secret.rect); else u.uMnHide.value.set(1e4, 1e4, 1e4, 1e4);
    u.uMnView.value.z = o.low ?? 0.75; u.uMnView.value.w = R.H;
  });
  R.anim((dt, t, cam) => {
    const u = R.u, A = R.A, P = G.player;
    if (!u || !P) return;
    const snap = st.fresh || st.save !== G.S;
    st.fresh = false; st.save = G.S;
    const ta = doorOpen('a') ? 1 : 0, tb = doorOpen('b') ? 1 : 0, tr = released() ? 1 : 0;
    st.a = snap ? ta : toward(st.a, ta, dt * 1.1); st.b = snap ? tb : toward(st.b, tb, dt * 1.1); st.rel = snap ? tr : toward(st.rel, tr, dt * 0.8);
    if (snap) u.uMnEye.value.copy(eyeTarget()); else u.uMnEye.value.lerp(eyeTarget(), 1 - Math.exp(-8 * dt));
    if (o.secret) {
      const S = o.secret, d = Math.hypot(P.x - S.x, P.z - S.z), inside = P.x < S.x - 0.5;
      if (inside || has(S.seen)) st.found = true;
      const ts = st.found || d < 4.2 ? 1 : 0.06, tv = st.found ? 1 : d < 4.2 ? 0.35 : 0;
      st.s = snap ? ts : toward(st.s, ts, dt * 1.6); st.rev = snap ? tv : damp(st.rev, tv, 3, dt);
      u.uMnReveal.value = st.rev;
      // whoever waits inside stays out of sight until the vault is found
      if (st.rev < 0.5 && G.area === A) for (const n of G.npcs) if (n.obj && n.x < S.rect[2] && n.z > S.rect[1] && n.z < S.rect[3]) n.obj.visible = false;
    }
    u.uMnDoor.value.set(ease.io(st.a), ease.io(st.b), ease.io(st.s), st.rel);
    if (st.wave > 0) { st.wave += dt; if (st.wave > 1.8) st.wave = 0; }
    u.uMnFx.value.w = st.wave;
    st.pulse = Math.max(0, st.pulse - dt * 0.8); u.uEvent.value = st.pulse; u.uPhase.value = t;
    for (let i = 0; i < 6; i++) u.uMnRead.value[i] = has('cin_diary' + i) ? 0 : 1;

    // cutaway follows the live camera
    u.uMnFocus.value.set(P.x, 1, P.z, G.freeCam ? 0 : 1);
    if (G.area === A && G.cam && !G.freeCam) {
      G.cam.pitch = clamp(G.cam.pitch, A.cam.minPitch ?? 0.6, 1.2);
      if (G.cam.dist < 8) G.cam.dist = 8;
    }
    if (cam) {
      cam.getWorldDirection(_d);
      const l = Math.hypot(_d.x, _d.z);
      if (l > 1e-3) { u.uMnView.value.x = -_d.x / l; u.uMnView.value.y = -_d.z / l; }
    }
  });
}
