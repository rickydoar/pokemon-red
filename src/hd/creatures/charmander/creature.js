import * as THREE from 'three';
import { clamp, damp, lerp, smooth, ease } from '../../../core.js';
import { loadAsset, getAsset } from './asset.js';
import { QUALITY } from '../../shared.js';
import { makeSkin, makeOutline } from './skin.js';
import { buildRig, solveLeg, poseArm } from './rig.js';
import { makeFlame } from './flame.js';
import { NEUTRAL, CH, CLIPS, FAST, FIDGETS, BATTLE, WINDUP, STRIKE, sample } from './clips.js';

export async function preload() { await loadAsset(); }

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3();
let count = 0;
// tail resting on the ground when flopped onto its belly
const DOWN_Y = [0.1, 0.15, 0.2, 0.2, 0.2, 0.15, 0.1], DOWN_P = [-0.78, -0.55, -0.25, -0.2, -0.3, -0.3, -0.2];

class Spring {
  constructor(k = 120, c = 12) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(target, dt) {
    const n = Math.ceil(dt / 0.012), h = dt / Math.max(n, 1);
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
}

export function make(shiny) {
  const A = getAsset();
  if (!A) { loadAsset(); return null; }
  const { meta, geo } = A;
  const obj = new THREE.Group(), body = new THREE.Group(); obj.name = 'charmander'; obj.add(body);
  const pivot = new THREE.Group(); pivot.rotation.order = 'YXZ'; body.add(pivot);

  const mat = makeSkin(meta, shiny), u = mat.userData.u;
  const rig = buildRig(meta), B = rig.B;
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(B.root); mesh.bind(rig.skeleton, new THREE.Matrix4());
  mesh.castShadow = true;
  mesh.boundingBox = geo.boundingBox.clone();
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, -0.1), 1.3);
  pivot.add(mesh);
  let line = null, lineMat = null;
  if (!QUALITY.low) {
    lineMat = makeOutline(meta, shiny, mat);
    line = new THREE.SkinnedMesh(geo, lineMat); line.bind(rig.skeleton, mesh.bindMatrix);
    line.boundingBox = mesh.boundingBox; line.boundingSphere = mesh.boundingSphere; line.raycast = () => {};
    pivot.add(line);
  }

  const flame = makeFlame(shiny);
  const tip = meta.tail[meta.tail.length - 1], last = rig.tail[rig.tail.length - 1];
  flame.group.position.set(tip[0], tip[1], tip[2]).sub(last.userData.bind);
  last.add(flame.group);

  const seed = (count++ * 1.618) % 10;
  let t = seed + Math.random() * 3, gait = 0, mv = 0, bat = 0, lng = 0, lookY = 0, lookP = 0;
  let blinkT = 1 + Math.random() * 3, blinkP = -1, glanceT = 2, glance = 0, glanceC = 0;
  let cur = null, fade = 1, fadeDur = 0.12, fidT = 5 + Math.random() * 6, lastCharge = -9, started = false;
  const P = { ...NEUTRAL }, C = { ...NEUTRAL }, from = { ...NEUTRAL }, out = { ...NEUTRAL };
  const tailY = rig.tail.map((_, i) => new Spring(150 - i * 14, 9 - i * 0.6));
  const tailP = rig.tail.map((_, i) => new Spring(140 - i * 12, 9 - i * 0.6));
  const headS = new Spring(160, 11), headR = new Spring(140, 10), armS = new Spring(150, 10), flareS = new Spring(60, 9);
  const prevPos = new THREE.Vector3(), vel = new THREE.Vector3(), bend = new THREE.Vector3(), bendV = new THREE.Vector3(), prevHip = new THREE.Vector3();
  let havePrev = false, prevYaw = 0, wagPh = 0;

  const mouthLocal = new THREE.Vector3(...meta.mouthP).sub(B.head.userData.bind); mouthLocal.z += 0.03; mouthLocal.y -= 0.02;

  function snapshot(d) { Object.assign(from, out); fade = 0; fadeDur = d; }
  function addPose(src, w) { if (w <= 0) return; for (const k of CH) P[k] += (src[k] - NEUTRAL[k]) * w; }

  function apply(dt) {
    const o = out;
    const sh = o.shake * 0.006;
    pivot.position.set(Math.sin(t * 71) * sh, o.y + Math.sin(t * 83) * sh * 0.5, o.z);
    pivot.rotation.x = o.tilt;
    const sq = clamp(o.sq, -0.25, 0.3) * 0.75;
    pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);

    B.hips.position.copy(B.hips.userData.rest); B.hips.position.x += o.hx; B.hips.position.y += o.hy; B.hips.position.z += o.hz;
    B.hips.rotation.set(0, o.yaw, o.roll);
    const lean = o.lean < 0 ? o.lean * 0.6 : o.lean * 0.85, hp = o.hp < 0 ? o.hp * lerp(0.7, 1, clamp(o.down, 0, 1)) : o.hp * 0.85;
    B.spine.rotation.set(lean * 0.5, o.twist * 0.4, o.side * 0.5);
    B.chest.rotation.set(lean * 0.5, o.twist * 0.4, o.side * 0.5);
    const hs = headS.x, hr = headR.x;
    B.neck.rotation.set(hp * 0.4 + hs * 0.3, o.hyaw * 0.4, o.hr * 0.35);
    B.head.rotation.set(hp * 0.6 + hs * 0.7 - clamp(o.mouth, 0, 1.2) * 0.06, o.hyaw * 0.6, o.hr * 0.65 + hr);
    const mo = clamp(o.mouth, 0, 1.2);
    B.jaw.rotation.x = mo * 0.33;

    for (let i = 0; i < 2; i++) {
      const S = rig.sides[i], s = i ? 'R' : 'L';
      const el = clamp(o['el' + s] + armS.x, -1.3, 0.55), az = Math.min(o['az' + s], 1.35 + Math.max(0, el + 0.6) * 0.6);
      // raised arms stay out to the side so they clear the head
      const bd = Math.min(o['bd' + s], (az > 1 ? 1.25 : 0.95) - el);
      poseArm(S.arm, S.sg, el, az, bd, o['cu' + s]);
      _t.copy(S.leg.rest); _t.x += S.sg * o['fx' + s]; _t.y += o['fy' + s]; _t.z += o['fz' + s];
      _q.setFromEuler(_e.set(o['fp' + s], o.yaw * 0.5, 0));
      solveLeg(S.leg, B.hips, _t, _q);
    }

    // tail
    const n = rig.tail.length;
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1);
      const base = i === 0 ? 0.28 : 0.07; // rest sweep to one side
      const wag = Math.sin(wagPh - i * 0.7) * (0.07 + 0.08 * o.tWag) * (0.5 + f) * (1 - o.tStiff * 0.7);
      const dn = clamp(o.down, 0, 1);
      const ty = lerp(base + o.tCurl * 0.16 + wag - (i === 0 ? o.yaw * 0.6 : 0), DOWN_Y[i], dn);
      // positive x rotation lifts a backward-pointing tail
      const tp = lerp(o.tLift * (i < 3 ? 0.16 : 0.1) + Math.sin(wagPh * 0.5 - i * 0.6) * 0.025, DOWN_P[i], dn);
      const b = rig.tail[i];
      if (dt > 0) { tailY[i].step(ty, dt); tailP[i].step(tp, dt); }
      b.rotation.set(clamp(tailP[i].x, -0.8, 0.8), clamp(tailY[i].x, -1.0, 1.0), 0);
    }

    // face
    let bl = 0;
    if (blinkP >= 0) bl = Math.sin(Math.min(1, blinkP) * Math.PI);
    u.uEye.value.set(clamp(Math.max(o.blink, bl), 0, 1), clamp(o.angry, 0, 1), clamp(o.happy, 0, 1), clamp(o.hurt, 0, 1));
    u.uEye2.value.set(clamp(lookY * 2 + glanceC, -1, 1), clamp(-lookP * 2, -1, 1), clamp(o.wide, 0, 1), 1 - clamp(o.angry, 0, 1) * 0.12 + o.wide * -0.15);
    u.uFace.value.set(mo, clamp(o.blush, 0, 1), clamp(o.fire, 0, 1), Math.max(0, o.heat));
  }

  function update(dt) {
    dt = clamp(dt || 0, 0, 0.1);
    t += dt;
    c.wobble = Math.max(0, (c.wobble || 0) - dt * 2);
    mv = damp(mv, clamp(c.move || 0, 0, 1), 10, dt);
    bat = started ? damp(bat, c.battle ? 1 : 0, 6, dt) : (c.battle ? 1 : 0);
    if (dt > 0) started = true;
    lng = damp(lng, clamp(c.lunge || 0, -1, 1.4), 18, dt);

    // world motion
    obj.updateWorldMatrix(true, false);
    obj.matrixWorld.decompose(_w, _q, _s);
    const scale = Math.max(_s.x, 1e-3);
    const yawW = Math.atan2(2 * (_q.x * _q.z + _q.w * _q.y), 1 - 2 * (_q.x * _q.x + _q.y * _q.y));

    // ---- base layer ----
    Object.assign(P, NEUTRAL);
    addPose(BATTLE, bat);
    const speed = vel.length() / scale;
    gait += dt * (mv > 0.01 ? lerp(9, 15, clamp(speed / 6, 0, 1)) * (0.6 + 0.4 * mv) : 0);
    const idle = 1 - mv;
    const br = Math.sin(t * 3.2), bounce = Math.abs(Math.sin(t * 5.5));
    P.hy += -0.012 + br * 0.006 * idle - bounce * 0.018 * bat * idle;
    P.sq += br * 0.012;
    P.lean += br * 0.02;
    P.elL += br * 0.05; P.elR += Math.sin(t * 3.2 + 0.6) * 0.05;
    P.hp += Math.sin(t * 1.7) * 0.03; P.hr += Math.sin(t * 1.1) * 0.04;
    glanceT -= dt;
    if (glanceT < 0) { glanceT = 1.5 + Math.random() * 3; glance = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 1.2; }
    glanceC = damp(glanceC, glance * idle * (1 - bat * 0.7), 5, dt);
    if (!c.lookAt) P.hyaw += glanceC * 0.6;

    if (mv > 0.001) {
      const s = Math.sin(gait), co = Math.cos(gait), m = mv;
      P.fzL += s * 0.11 * m; P.fzR -= s * 0.11 * m;
      P.fyL += Math.max(0, co) * 0.07 * m; P.fyR += Math.max(0, -co) * 0.07 * m;
      P.fpL += (-co * 0.3 + 0.1) * m; P.fpR += (co * 0.3 + 0.1) * m;
      P.hy += (-0.03 + Math.abs(co) * 0.035) * m;
      P.hx += -co * 0.012 * m;
      P.lean += 0.28 * m; P.hp -= 0.22 * m;
      P.yaw += -s * 0.15 * m; P.twist += s * 0.3 * m; P.roll += co * 0.07 * m;
      P.azL -= s * 0.8 * m; P.azR += s * 0.8 * m; P.bdL += 0.4 * m; P.bdR += 0.4 * m; P.elL += 0.15 * m; P.elR += 0.15 * m;
      P.tLift += 0.15 * m; P.tWag += 0.6 * m; P.mouth += 0.25 * m;
    }
    const clipW = cur && !cur.fid ? 1 : 0;
    if (!cur && !c.battle && mv < 0.05 && (fidT -= dt) < 0) {
      const clip = FIDGETS[Math.floor(Math.random() * FIDGETS.length)];
      cur = { name: 'fidget', clip, t: 0, dur: clip.dur, amp: 1, fid: true }; fidT = 6 + Math.random() * 7;
    } else if (cur?.fid && (c.battle || mv > 0.3 || c.wobble > 0.1)) { snapshot(0.2); cur = null; }
    if (lng < 0) addPose(WINDUP, -lng * (1 - clipW * 0.7)); else addPose(STRIKE, Math.min(lng, 1.2) * 0.85 * (1 - clipW * 0.7));
    if (c.wobble > 0 && !(cur && (cur.name === 'hit' || cur.name === 'faint'))) {
      const w = c.wobble; P.roll += Math.sin(t * 38) * 0.08 * w; P.lean -= 0.15 * w; P.hp -= 0.15 * w; P.hurt = Math.max(P.hurt, w > 0.4 ? 1 : 0); P.mouth += 0.4 * w;
    }

    // ---- one-shot ----
    let active = 0;
    if (cur) {
      cur.t += dt / cur.dur;
      const k = Math.min(1, cur.t);
      sample(cur.clip, k, C);
      active = cur.clip.hold ? 1 : (cur.snap ? 1 : smooth(0, 0.08, k)) * (1 - smooth(0.85, 1, k));
      const w = active * cur.amp;
      for (const ch of CH) P[ch] = lerp(P[ch], C[ch], w);
      if (cur.amp < 1) P.hurt = Math.max(P.hurt, C.hurt * active);
      if (cur.t >= 1 && !cur.clip.hold) { if (cur.name === 'charge') lastCharge = t; cur = null; }
    }

    // ---- look at ----
    let ly = 0, lp = 0;
    if (c.lookAt && Number.isFinite(c.lookAt.x)) {
      _v.copy(c.lookAt); obj.worldToLocal(_v); _v.y -= 0.78;
      const d = Math.hypot(_v.x, _v.z);
      if (d > 1e-3) { ly = clamp(Math.atan2(_v.x, _v.z), -1.1, 1.1); lp = clamp(-Math.atan2(_v.y, d), -0.5, 0.5); }
    }
    lookY = damp(lookY, ly, 8, dt); lookP = damp(lookP, lp, 8, dt);
    const lw = 1 - active * 0.6 - (cur?.clip.hold ? 0.4 : 0);
    P.hyaw += lookY * 0.75 * lw; P.twist += lookY * 0.25 * lw; P.hp += lookP * lw;

    // ---- crossfade ----
    if (fade < 1) { fade = Math.min(1, fade + dt / fadeDur); const w = ease.io(fade); for (const ch of CH) out[ch] = lerp(from[ch], P[ch], w); }
    else Object.assign(out, P);

    // blink
    blinkT -= dt;
    if (blinkT < 0 && blinkP < 0) { blinkP = 0; blinkT = Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 3.5; }
    if (blinkP >= 0) { blinkP += dt / 0.16; if (blinkP >= 1) blinkP = -1; }

    wagPh += dt * (3 + out.tWag * 4 + mv * 5);

    // secondary motion from hip/body movement
    _v.set(out.hx + out.yaw * 0.2 + out.twist * 0.1, out.y + out.hy - out.lean * 0.1, out.z + out.hz + out.lean * 0.1);
    if (dt > 0) {
      _t.subVectors(_v, prevHip).divideScalar(dt).clampLength(0, 4);
      headS.v += (_t.y * 0.6 - _t.z * 0.5) * dt * 12; armS.v -= _t.y * dt * 25; headR.v += _t.x * dt * 10;
      for (let i = 0; i < tailY.length; i++) { tailY[i].v -= _t.x * dt * (6 + i * 2); tailP[i].v -= _t.y * dt * (4 + i); }
    }
    prevHip.copy(_v);
    headS.step(0, dt); headR.step(0, dt); armS.step(0, dt);
    headS.x = clamp(headS.x, -0.3, 0.3); headR.x = clamp(headR.x, -0.3, 0.3); armS.x = clamp(armS.x, -0.5, 0.5);

    apply(dt);

    // ---- flame ----
    obj.updateMatrixWorld(true);
    flame.group.getWorldPosition(_w);
    if (dt > 0) {
      if (havePrev) {
        _v.subVectors(_w, prevPos);
        if (_v.length() > 3 * scale) { _v.set(0, 0, 0); vel.set(0, 0, 0); }
        _v.divideScalar(dt);
        vel.lerp(_v, 1 - Math.exp(-14 * dt));
        let dyaw = yawW - prevYaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
        const yr = clamp(dyaw / dt, -10, 10);
        for (let i = 0; i < tailY.length; i++) tailY[i].v -= yr * dt * 3;
      }
      prevPos.copy(_w); prevYaw = yawW; havePrev = true;
      _t.copy(vel).multiplyScalar(-0.16 / Math.sqrt(scale)); _t.y *= 0.4; _t.clampLength(0, 0.75);
      _t.x += 0.08; _t.z += 0.06;
      const n = Math.ceil(dt / 0.012), h = dt / n;
      for (let i = 0; i < n; i++) { bendV.addScaledVector(_v.subVectors(_t, bend), 90 * h).multiplyScalar(Math.exp(-7 * h)); bend.addScaledVector(bendV, h); }
    }
    const fl = Math.max(0, flareS.step(Math.max(0, out.flare), dt));
    const flick = 1 + Math.sin(t * 13) * 0.03 + Math.sin(t * 7.3) * 0.04;
    const size = Math.max(0.05, out.flame) * (1 + fl * 0.4) * flick;
    flame.u.uF.value.set(t, size, fl, 1);
    flame.u.uBend.value.copy(bend);
    u.uFire.value.set(_w.x, _w.y + 0.08 * scale * size, _w.z, (0.9 + fl * 0.4) * Math.min(1.3, out.flame) * (1 + Math.sin(t * 17) * 0.08));
    u.uGlowR.value = 0.13 * scale * (0.7 + 0.3 * size) * (1 + fl * 0.35);
  }

  const c = {
    obj, body, height: 1.0, radius: 0.42, float: false, move: 0, lunge: 0, wobble: 0,
    scale: 1, center: 0.5, zoff: (geo.boundingBox.min.z + geo.boundingBox.max.z) / 2,
    hd: true, battle: false, lookAt: null,
    update,
    play(name, opts) {
      let clip = Object.prototype.hasOwnProperty.call(CLIPS, name) ? CLIPS[name] : null;
      if (!clip || (cur?.name === 'faint' && name === 'hit')) return 0;
      opts = opts || {};
      const dur = opts.dur > 0 && Number.isFinite(+opts.dur) ? clamp(+opts.dur, 0.05, 20) : clip.dur;
      const amp = clip.scaled ? lerp(0.55, 1.15, clamp(Number.isFinite(opts.power) ? opts.power : 0.6, 0, 1)) : 1;
      const primed = cur?.name === 'charge' || t - lastCharge < 0.6 || c.lunge < -0.2 || lng < -0.2;
      const fast = !!FAST[name] && (opts.windup === undefined ? primed : !opts.windup);
      if (fast) clip = FAST[name];
      const snap = fast || name === 'hit' || name === 'intro';
      snapshot(name === 'intro' ? 0.001 : snap ? 0.05 : 0.1);
      cur = { name, clip, t: 0, dur, amp, snap };
      if (name === 'intro') { fade = 1; update(0); }
      return dur;
    },
    mouth(target = new THREE.Vector3()) { obj.updateMatrixWorld(true); return target.copy(mouthLocal).applyMatrix4(B.head.matrixWorld); },
    flash(col = 0xffffff, v = 0) {
      const a = v > 0 ? v : 0;
      if (a > 0) { _c.set(col); u.uFlash.value.set(_c.r, _c.g, _c.b, a); } else u.uFlash.value.w = 0;
      flame.u.uFlash.value.copy(u.uFlash.value);
      if (line) line.visible = a <= 1.5;
    },
    dispose() { obj.removeFromParent(); mat.dispose(); lineMat?.dispose(); flame.dispose(); rig.skeleton.dispose(); },
  };
  // settle springs
  Object.assign(out, NEUTRAL);
  for (let i = 0; i < rig.tail.length; i++) tailY[i].x = i === 0 ? 0.28 : 0.07;
  update(0);
  return c;
}
const _c = new THREE.Color();
