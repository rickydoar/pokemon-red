import * as THREE from 'three';
import { rng } from '../../../core.js';
import { loadAsset, getAsset } from './asset.js';
import { makeMaterial } from './material.js';
import { makeRig, POSE, KEYS } from './rig.js';
import { ACTIONS, IDLES, sm, bump, flap } from './anims.js';

export async function preload() { await loadAsset(); }

let count = 0;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const _v = new THREE.Vector3(), _inv = new THREE.Matrix4();
const IDLE_BAG = ['peck', 'peck', 'ruffle', 'preen', 'stretch', 'hop', 'peck'];

// Critically-underdamped spring for secondary motion.
class Spring {
  constructor(k = 120, c = 9) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(target, dt) {
    const n = Math.ceil(dt / 0.017);
    for (let i = 0; i < n; i++) { const h = dt / n; this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
}

export function make(shiny) {
  const A = getAsset();
  if (!A) { loadAsset(); return null; }
  const R = rng(977 + 131 * count++);
  const obj = new THREE.Group(), body = new THREE.Group(); obj.name = 'pidgey'; obj.add(body);
  const mat = makeMaterial(!!shiny, A.head), rig = makeRig(A, mat);
  body.add(rig.mesh);
  const mouthL = A.head.clone().add(new THREE.Vector3(0, -0.03, 0.25)).sub(A.bones[A.index.head].p);

  const P = { ...POSE }, Q = { ...POSE }, M = { ...POSE }, from = { ...POSE };
  let t = R() * 20, mv = 0, bt = 0, lg = 0, hopPh = 0, flapPh = 0, hopN = 0;
  let act = null, idle = null, blend = 0;
  let look = { y: 0, p: 0, r: 0 }, lookT = { y: 0, p: 0, r: 0 }, lookIn = 0.6 + R(), idleIn = 2 + R() * 4, blinkIn = 1 + R() * 3, blinkT = 1;
  let flickIn = 2 + R() * 3, flick = 1, burstIn = 2 + R() * 3, burst = 9;
  const sCrest = new Spring(160, 8), sTail = new Spring(110, 8), sTailY = new Spring(90, 8);
  let prevY = 0, prevPitch = 0, prevYaw = 0, fresh = true;

  const c = {
    obj, body, hd: true, height: 0.85, radius: 0.4, float: false, move: 0, lunge: 0, wobble: 0,
    scale: 1, center: 0.42, zoff: 0, battle: false, lookAt: null,
    update(dt) {
      dt = Math.min(Math.max(dt || 0, 0), 0.1);
      t += dt;
      c.wobble = Math.max(0, (c.wobble || 0) - dt * 2);
      const mT = Math.min(1, Math.max(0, +c.move || 0)), bT = c.battle ? 1 : 0;
      mv = fresh ? mT : damp(mv, mT, 10, dt); bt = fresh ? bT : damp(bt, bT, 6, dt);
      if (dt > 0) fresh = false;
      lg = damp(lg, act ? 0 : +c.lunge || 0, 18, dt);
      Object.assign(P, POSE);

      // ---- idle gaze: quick snaps between held poses
      if ((lookIn -= dt) < 0) {
        lookIn = 0.5 + R() * 1.8;
        const calm = R() < 0.3;
        lookT.y = calm ? 0 : (R() * 2 - 1) * 0.9; lookT.p = calm ? 0 : (R() * 2 - 1) * 0.18; lookT.r = R() < 0.55 ? (R() < 0.5 ? -1 : 1) * (0.15 + R() * 0.25) : 0;
      }
      let ty = lookT.y * (1 - 0.75 * bt), tp = lookT.p * (1 - 0.7 * bt), trr = lookT.r * (1 - 0.6 * bt);
      if (c.lookAt) {
        obj.updateWorldMatrix(true, false);
        _v.copy(c.lookAt).applyMatrix4(_inv.copy(obj.matrixWorld).invert());
        _v.y -= 0.62; _v.z -= 0.1;
        const d = Math.hypot(_v.x, _v.z);
        if (d > 1e-3) { ty = Math.max(-1.3, Math.min(1.3, Math.atan2(_v.x, _v.z))); tp = Math.max(-0.5, Math.min(0.5, -Math.atan2(_v.y, d))); trr *= 0.5; }
      }
      ty *= 1 - mv * 0.7; trr *= 1 - mv;
      look.y = damp(look.y, ty, 22, dt); look.p = damp(look.p, tp, 22, dt); look.r = damp(look.r, trr, 20, dt);

      // ---- breathing
      const br = Math.sin(t * 3.2);
      P.squash = br * 0.012; P.fluff = 0.15 + br * 0.12; P.hpitch = look.p - br * 0.015; P.hyaw = look.y * 0.8; P.cyaw = look.y * 0.2; P.hroll = look.r;
      P.gx = Math.max(-1, Math.min(1, (ty - look.y) * 2)) * 0.5;
      P.crest = 0.1 * Math.sin(t * 1.7); P.tpitch = 0.03 * br;
      if ((flickIn -= dt) < 0) { flickIn = 2.5 + R() * 4; flick = 0; }
      flick = Math.min(1, flick + dt * 2.5);
      P.tpitch += 0.35 * bump(0, 0.5, flick) + 0.15 * bump(0.45, 0.9, flick); P.tyaw = 0.2 * Math.sin(flick * 12) * (1 - flick);

      // ---- blinking
      if ((blinkIn -= dt) < 0) { blinkIn = R() < 0.2 ? 0.3 : 1.8 + R() * 3; blinkT = 0; }
      blinkT = Math.min(1, blinkT + dt / 0.16);
      P.blink = sm(0, 0.6, bump(0, 1, blinkT));

      // ---- ambient behaviours
      const free = mv < 0.2 && bt < 0.2 && !act;
      if (free && !idle && (idleIn -= dt) < 0) { const n = IDLE_BAG[Math.floor(R() * IDLE_BAG.length)]; idle = { ...IDLES[n], n, t: 0, w: 1, o: { side: R() < 0.5 ? -1 : 1 } }; }
      if (idle) {
        idle.t += dt; if (!free) idle.w = Math.max(0, idle.w - dt * 5);
        const k = idle.t / idle.dur;
        if (k >= 1 || idle.w <= 0) { idle = null; idleIn = 3 + R() * 5; }
        else {
          Object.assign(Q, P); Q.hyaw *= 1 - sm(0, 0.2, k) * (1 - sm(0.8, 1, k)); Q.hroll *= 1 - sm(0, 0.2, k) * (1 - sm(0.8, 1, k));
          idle.fn(Q, k, t, idle.o);
          for (const key of KEYS) P[key] += (Q[key] - P[key]) * idle.w;
        }
      }

      // ---- battle stance: alert on the ground with wings half raised, breaking into hovering flutters
      flapPh += dt * (4.6 + 2 * mv);
      if (bt > 0.001) {
        if ((burstIn -= dt) < 0) { burstIn = 4 + R() * 4; burst = 0; }
        burst += dt;
        Object.assign(Q, P);
        const bob = Math.sin(t * 5), slow = Math.sin(t * 1.6);
        Q.open = 0.8 + 0.03 * slow; Q.lift = 0.45 + 0.1 * bob; Q.sweep = -0.35; Q.twist = -0.75; Q.drag = -0.12 * Math.cos(t * 5);
        Q.y = -0.025 + 0.01 * bob; Q.squash = 0.03 - 0.015 * bob; Q.pitch = 0.16; Q.hpitch -= 0.14; Q.roll = 0.03 * slow;
        Q.anger = 0.7; Q.tfan = 0.7; Q.tpitch = 0.2 + 0.05 * bob; Q.crest = 0.45; Q.fluff = 0.4;
        const up = sm(0, 0.3, burst) * (1 - sm(1.5, 1.9, burst));
        if (up > 0) {
          const f = flap(Q, flapPh, 0.9, 0.3);
          Q.lift = 0.45 + (Q.lift - 0.45) * up; Q.twist = -0.75 + (Q.twist + 0.2 + 0.75) * up; Q.sweep = -0.35 + (Q.sweep + 0.35) * up;
          Q.open += 0.2 * up; Q.y += (0.2 - f * 0.015) * up; Q.air = sm(0, 0.3, up); Q.fy = 0.025; Q.fz = 0; Q.fpitch = 0.55 * up; Q.curl = 0.55 * up;
          Q.pitch -= 0.15 * up; Q.squash *= 1 - up;
          Q.jaw = 0.7 * bump(0.4, 1.0, burst) * (0.65 + 0.35 * Math.sin(burst * 30));
        }
        for (const key of KEYS) P[key] += (Q[key] - P[key]) * bt;
      }

      // ---- locomotion: hops, every third one a fluttering bound
      if (mv > 0.001) {
        const prev = hopPh; hopPh += dt * 3.6;
        if (Math.floor(prev) !== Math.floor(hopPh)) hopN++;
        const ph = hopPh % 1, big = hopN % 3 === 2 ? 1 : 0;
        const a = bump(0.18, 0.92, ph), crouch = bump(0, 0.3, ph) + bump(0.85, 1.15, ph) ;
        Object.assign(Q, P);
        Q.y = (0.09 + 0.07 * big) * a - 0.025 * crouch; Q.squash = 0.09 * crouch - 0.05 * a;
        Q.air = sm(0, 0.25, a); Q.fz = -0.05 * Math.sin(ph * Math.PI * 2) * a + 0.02; Q.fy = 0.02 * a; Q.fpitch = 0.6 * a; Q.curl = 0.6 * a;
        Q.pitch = 0.28 + 0.08 * crouch - 0.08 * a; Q.hpitch = -0.22; Q.hz = 0.015 * Math.sin(ph * Math.PI * 2);
        Q.open = big ? 0.75 * sm(0, 0.6, a) : 0.22 * a; flap(Q, flapPh * 1.2, 0.9, 0.35);
        Q.tpitch = 0.15 + 0.15 * a; Q.tfan = 0.3 + 0.5 * big;
        if (bt > 0) { // in battle, travel on the wing
          const G = Object.assign(M, P); flap(G, flapPh, 1, 0.3); G.open = 1; G.y = 0.16; G.air = 1; G.fy = 0.03; G.fz = -0.08; G.fpitch = 1; G.curl = 0.8;
          G.pitch = 0.5; G.hpitch = -0.4; G.squash = 0; G.sweep -= 0.2;
          for (const key of KEYS) Q[key] += (G[key] - Q[key]) * bt;
        }
        for (const key of KEYS) P[key] += (Q[key] - P[key]) * mv;
      }

      // ---- legacy lunge / wobble
      if (Math.abs(lg) > 0.001) {
        const f = Math.max(0, lg), b = Math.max(0, -lg);
        P.pitch += 0.4 * f - 0.3 * b; P.z += 0.1 * f - 0.05 * b; P.hpitch -= 0.2 * f + 0.2 * b; P.hz += 0.03 * f;
        P.open = Math.max(P.open, Math.min(1, 0.6 * f + 0.6 * b)); P.lift += 0.4 * b; P.sweep -= 0.4 * f; P.jaw = Math.max(P.jaw, 0.6 * b); P.anger = Math.max(P.anger, 0.8 * Math.min(1, Math.abs(lg) * 2));
      }
      if (c.wobble > 0 && act?.n !== 'hit') { P.roll += Math.sin(t * 40) * 0.15 * c.wobble; P.pitch -= 0.15 * c.wobble; P.ruffle = c.wobble; }

      // ---- one-shot
      if (act) {
        act.t += dt;
        const k = Math.min(1, act.t / act.dur);
        Object.assign(Q, P);
        Q.hyaw *= c.lookAt ? 0.6 : 0.2; Q.hroll = 0; Q.cyaw = 0; Q.blink = 0; Q.drag = 0; Q.asym = 0; Q.cpitch = 0; Q.hz = 0;
        if (act.n !== 'hit') { Q.air = 0; Q.fpitch = 0; Q.curl = 0; Q.fy = 0; Q.fz = 0; Q.x = 0; Q.roll = 0; Q.jaw = 0; Q.fluff = 0.15; }
        const skip = act.o.windup === false ? act.def.skip || 0 : 0;
        act.def.fn(Q, skip + (1 - skip) * k, act.t, act.o);
        const w = sm(0, act.def.in ?? 0.1, k) * (act.def.hold ? 1 : 1 - sm(0.82, 1, k));
        for (const key of KEYS) P[key] += (Q[key] - P[key]) * w;
        if (k >= 1 && !act.def.hold) act = null;
      }
      if (blend > 0) { blend = Math.max(0, blend - dt * 8); for (const key of KEYS) P[key] += (from[key] - P[key]) * blend; }

      // ---- secondary motion
      if (dt > 0) {
        const vy = (P.y - prevY) / dt, vp = (P.pitch + P.hpitch - prevPitch) / dt, vyaw = (P.hyaw + P.yaw - prevYaw) / dt;
        const cl = (x) => Math.max(-1, Math.min(1, x));
        sCrest.step(cl(-vy * 0.5 + vp * 0.08), dt); sTail.step(cl(-vy * 0.35 + vp * 0.06), dt); sTailY.step(cl(-vyaw * 0.05), dt);
      }
      prevY = P.y; prevPitch = P.pitch + P.hpitch; prevYaw = P.hyaw + P.yaw;
      const out = Object.assign(Q, P);
      out.crest += sCrest.x; out.tpitch += sTail.x; out.tyaw += sTailY.x;
      rig.apply(out, t);
    },
    play(name, opts = {}) {
      const def = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null;
      if (!def) return 0;
      opts = opts || {};
      if (act?.n === 'faint' && name === 'hit') return 0;
      if (act) { Object.assign(from, P); blend = 1; }
      const dur = opts.dur > 0 ? opts.dur : def.dur;
      act = { n: name, def, t: 0, dur, o: opts };
      return dur;
    },
    stop() { if (act) { Object.assign(from, P); blend = 1; act = null; } },
    mouth(target = new THREE.Vector3()) { rig.B.head.updateWorldMatrix(true, false); return target.copy(mouthL).applyMatrix4(rig.B.head.matrixWorld); },
    flash(col = 0xffffff, v = 0) { if (v > 0) { mat.emissive.set(col); mat.emissiveIntensity = v; } else { mat.emissive.setRGB(0, 0, 0); mat.emissiveIntensity = 1; } },
    dispose() { obj.removeFromParent(); mat.dispose(); rig.skel.dispose(); },
  };
  c.update(0);
  // debug hook for the lab
  Object.defineProperty(c, '_dbg', { value: { rig, P, idle(n) { idle = n ? { ...IDLES[n], n, t: 0, w: 1, o: { side: 1 } } : null; idleIn = 1e9; }, calm() { idleIn = 1e9; blinkIn = 1e9; flickIn = 1e9; burstIn = 1e9; lookIn = 1e9; look = { y: 0, p: 0, r: 0 }; lookT = { y: 0, p: 0, r: 0 }; idle = null; }, stop() { act = null; blend = 0; }, burst() { burst = 0; } } });
  return c;
}
