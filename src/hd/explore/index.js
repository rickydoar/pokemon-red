import * as THREE from 'three';
import { G, flag, setFlag } from '../../state.js';
import { clock, anim, ease, clamp, lerp, smooth, damp, angDiff, rand } from '../../core.js';
import { sfx } from '../../audio.js';
import { banner, uiOpen } from '../../ui.js';
import { ZONE } from '../../map.js';
import { TRAIL_GRASS, trailAt, trailGrass } from '../../explore/trails.js';
import { spotOf } from '../../explore/spots.js';
import { CAVE_PATH, CHAMBERS, mainD } from '../cave/path.js';
import { QUALITY } from '../shared.js';
import { clearance } from '../play/camera.js';
import { cheer, doGesture } from '../play/actors.js';
import { getModel } from './models.js';
import { getBatch } from './batch.js';
import { hash, free, biomeAt, survey, faceOpen, fitCollider } from './site.js';
import { burst, SOUND } from './burst.js';
import { makeItem } from './items.js';
import { pose, startPose, stopPose } from './pose.js';
import { SPOT_PLACES, HIDDEN_TRAILS, seen, deepIn, placeOf } from './progress.js';
import { showSecret, clearSecret, noteFind } from './ui.js';
import { hookGrass, setTrim, TRIM_MAX } from './trim.js';

// Runtime side of exploration: hiding spots, discovery of named places, trail encounters.

const encOf = (g) => { const zn = ZONE[g.t.zone], enc = g.t.enc || zn.enc || ZONE[zn.entry]?.enc; return enc ? { id: zn.id, enc, biome: g.t.biome } : null; };
/** Encounter tables of trail grass, as [{ id, enc, grass }]. */
export const TRAIL_ENC = TRAIL_GRASS.map((g) => ({ ...encOf(g), grass: [[g.x, g.z, g.r]] })).filter((q) => q.enc);
export function trailEnc(x, z) { const g = trailGrass(x, z, 1.4); return g ? encOf(g) : null; }
/** Where roaming wild Pokémon appear in Mt. Moon. */
export const CAVE_ROAM = [...CAVE_PATH.slice(1, 6), CHAMBERS.hollow, CHAMBERS.dig, CHAMBERS.basin];
/** The entrance stretch of Mt. Moon is free of random encounters. */
export const caveWild = (x, z) => z < 32 || mainD(x, z) > 2;

const NEAR = QUALITY.low ? 45 : 60, FAR = NEAR + 8; // build and release distances
const HINT = 13; // hints start inside this range
const quiet = () => clock.skip || G.noRender || G.trailer;
const instant = () => quiet() || G.autoDialog;
const _m = new THREE.Matrix4(), _p = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _s = new THREE.Vector3();

// A tween that can neither throw inside the game loop nor outlive its scene.
function tween(dur, fn, e = ease.io) {
  let dead = false;
  return anim(dur, (k, t) => {
    if (dead) return;
    try { fn(k, t); } catch (err) { dead = true; console.error('explore', err?.stack || err); }
  }, e);
}
const guard = (fn) => { try { fn(); } catch (err) { console.error('explore', err?.stack || err); } };

export function createExplore({ play, P, camera, follower = () => null }) {
  const spots = new Set();
  let inside = null, insideA = null, insideS = null, act = null, budget = 0, fresh = 0, sniffT = 4, hintGap = 0, lastX = 0, lastZ = 0, pend = null, trimT = 0, trimList = [];
  const live = (d) => G.npcs.find((n) => n.d === d);

  // ---------- placement ----------
  function site(s) {
    if (s.sited) return s;
    const { n, A } = s, f = n.find, run = survey(A, n.x, n.z);
    s.yaw = f.yaw ?? faceOpen(run, s.seed);
    n.yaw = s.yaw;
    const others = [];
    for (const o of spots) if (o !== s && o.A === A && Math.abs(o.n.x - n.x) < 5 && Math.abs(o.n.z - n.z) < 5) others.push({ x: o.n.x, z: o.n.z, solid: o.sited ? o.n.solid : o.want });
    for (const o of G.npcs) if (o !== n && o.solid && o.prop !== 'find' && Math.abs(o.x - n.x) < 5 && Math.abs(o.z - n.z) < 5) others.push(o);
    n.solid = fitCollider(A, n.x, n.z, s.want, others);
    s.sited = true;
    return s;
  }

  function build(s, fade) {
    if (s.slot >= 0) return true;
    const B = getBatch(), i = B.slots.take();
    if (i < 0) return false;
    site(s);
    const { n, A } = s;
    B.attach(A.scene, !!A.cave && !A.camp);
    const M = (s.model = getModel(n.find.hide, biomeAt(A, n.x, n.z, n.find.biome), s.seed < 0.5 ? 0 : 1));
    // settle onto uneven ground
    const r = Math.min(0.7, M.r * 0.7) * s.s, g0 = A.ground(n.x, n.z);
    const hx0 = A.ground(n.x - r, n.z), hx1 = A.ground(n.x + r, n.z), hz0 = A.ground(n.x, n.z - r), hz1 = A.ground(n.x, n.z + r);
    const lo = Math.min(g0, hx0, hx1, hz0, hz1);
    s.y = M.flat ? g0 : Math.max(g0 - 0.25, lerp(g0, lo, 0.6));
    const tilt = M.flat ? 1 : M.tall ? 0 : 0.5;
    s.tilt = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(clamp(((hx0 - hx1) / (2 * r)) * tilt, -0.35, 0.35), 1, clamp(((hz0 - hz1) / (2 * r)) * tilt, -0.35, 0.35)).normalize());
    s.base = new THREE.Matrix4().compose(_v.set(n.x, s.y, n.z), _q.setFromAxisAngle(_s.set(0, 1, 0), s.yaw).premultiply(s.tilt), _s.setScalar(s.s));
    s.slot = i; s.fade = fade ? 0 : 1;
    s.open = s.done ? M.rest : 0;
    const mc = M.B.mossC;
    B.slots.set(i, 6, n.x, s.y, n.z, s.s);
    B.slots.set(i, 9, mc[0], mc[1], mc[2], M.B.cave ? 0.25 : 1);
    B.slots.set(i, 10, M.glint[0], M.glint[1], M.glint[2], 0.5);
    B.add(s); write(s);
    return true;
  }
  function release(s) {
    if (s.slot < 0) return;
    const B = getBatch(); B.remove(s); B.slots.give(s.slot); s.slot = -1; s.model = null; s.hint = null; s.glint = s.rustle = s.shake = s.rattle = s.glow = 0; dirty = true;
  }
  function write(s) {
    if (s.slot < 0) return;
    const S = getBatch().slots, M = s.model, i = s.slot, t = clock.t + s.seed * 10;
    const k = s.shake * M.shake, sq = s.squash;
    _e.set(Math.sin(t * 31) * k, 0, Math.cos(t * 27) * k);
    const f = Math.max(0.001, s.fade < 1 ? ease.out(s.fade) : 1);
    _m.compose(_v.set(0, 0, 0), _q.setFromEuler(_e), _s.set(f * (1 + sq * 0.5), f * (1 - sq), f * (1 + sq * 0.5))).premultiply(s.base);
    S.mat(i, 0, _m);
    if (M.move) S.mat(i, 3, M.move(_p, s.open + s.rattle).premultiply(_m)); else S.mat(i, 3, _m);
    S.set(i, 7, s.rustle, s.glow, s.spread, s.seed);
    S.set(i, 8, M.cut, M.push, M.sh, s.glint);
    S.set(i, 11, 1, 1, 1, f);
    dirty = true;
  }
  let dirty = false;
  const world = (s, p, out = new THREE.Vector3()) => out.set(p[0], p[1], p[2]).applyMatrix4(s.base);
  function settle(s) {
    s.shake = s.squash = s.rustle = s.glow = s.spread = s.glint = s.rattle = 0; s.hint = null;
    s.open = s.done && s.model ? s.model.rest : 0; write(s);
  }

  // ---------- hints ----------
  function hint(s, d) {
    const M = s.model, leafy = M.fx === 'leaf' || M.fx === 'petal';
    s.hints++;
    const kind = leafy && s.hints % 2 === 1 ? 'rustle' : 'glint';
    s.hint = { kind, t: 0, dur: kind === 'glint' ? 0.9 : 0.8 };
    if (kind === 'glint') {
      // on the side facing the camera, so it reads from any approach
      const a = Math.atan2(camera.position.x - s.n.x, camera.position.z - s.n.z) - s.yaw + rand(-0.6, 0.6);
      const fixed = M.front || M.kind === 'stump' || M.kind === 'crate';
      const r = Math.hypot(M.glint[0], M.glint[2]) * (M.tall ? 0.9 : 0.85);
      const g = fixed ? M.glint : [Math.sin(a) * r, M.glint[1] + rand(-0.1, 0.1), Math.cos(a) * r];
      getBatch().slots.set(s.slot, 10, g[0], g[1], g[2], clamp(0.28 + d * 0.018, 0.32, 0.5));
    } else {
      const p = world(s, [0, M.tall ? 2.8 : M.h * 0.7, 0]);
      burst(play.fx, s, p.x, p.y, p.z, M.tall ? 3 : 2, 0.55);
      if (d < 7) sfx('rustle');
    }
    hintGap = 1.2;
  }
  function stepHint(s, dt) {
    const h = s.hint; h.t += dt; const k = h.t / h.dur;
    if (k >= 1) { s.hint = null; s.glint = s.rustle = s.shake = s.rattle = s.glow = 0; write(s); return; }
    const e = Math.sin(k * Math.PI);
    if (h.kind === 'glint') {
      s.glint = e * e * (k < 0.6 ? 1 : 0.8) + (k > 0.55 ? 0.35 * Math.sin(((k - 0.55) / 0.45) * Math.PI) : 0);
      if (s.model.fx === 'spark' || s.model.fx === 'spore') s.glow = e * 0.35;
      if (s.model.act === 'lift' && s.hints % 2 === 0) s.rattle = Math.max(0, Math.sin(k * 18)) * 0.05 * e;
    } else { s.rustle = e * 0.9; s.shake = e * 0.35; }
    write(s);
  }

  // The partner notices the nearest unsearched spot.
  function sniff(dt) {
    const f = follower();
    if (!f || G.busy || uiOpen()) return;
    if (f.act === 'xsniff') {
      const s = f.xspot;
      if (!s || s.done || s.slot < 0 || f.xT > 7) { f.act = null; f.goal = null; f.xspot = null; return; }
      f.xT += dt;
      if (!f.goal) {
        f.face = Math.atan2(s.n.x - f.x, s.n.z - f.z); f.watch = s.n;
        if (!f.xArrived) { f.xArrived = true; f.xT = Math.max(f.xT, 4.5); if (!s.hint) hint(s, 5); }
      }
      return;
    }
    if ((sniffT -= dt) > 0) return;
    let best = null, bd = 11;
    for (const s of spots) { if (s.done || s.slot < 0 || s.sniffed) continue; const d = Math.hypot(s.n.x - P.x, s.n.z - P.z); if (d < bd) { bd = d; best = s; } }
    if (!best) { sniffT = 0.5; return; }
    const moving = Math.hypot(P.vx, P.vz) > 0.5, top = f.tall + 0.25;
    if (moving) {
      // passing by: a quick hop and a question mark
      if (bd < 8 && !best.noticed) { best.noticed = true; if (!f.c.float && f.hop <= 0) { f.hop = 1; f.hopH = 0.25; } play.emotes.show(f.c.obj, 'what', top, 1.3, 0.7); sniffT = 6; }
      return;
    }
    if (f.idle < 0.8) return;
    best.sniffed = true; sniffT = 10;
    Object.assign(f, { act: 'xsniff', actT: 0, xT: 0, xspot: best, xArrived: false, next: 8, goal: null, watch: best.n, face: Math.atan2(best.n.x - f.x, best.n.z - f.z) });
    if (!f.c.float) { f.hop = 1; f.hopH = 0.28; }
    play.emotes.show(f.c.obj, 'what', top, 1.6, 0.8);
    // trot part of the way over, staying close to the player
    const A = G.area, gap = Math.max(1.1, best.model.r * best.s + f.r * 0.6), a = Math.atan2(f.x - best.n.x, f.z - best.n.z);
    let gx = best.n.x + Math.sin(a) * gap, gz = best.n.z + Math.cos(a) * gap;
    const far = Math.hypot(gx - P.x, gz - P.z), lim = 3.4 + f.r;
    if (far > lim) { gx = P.x + ((gx - P.x) / far) * lim; gz = P.z + ((gz - P.z) / far) * lim; }
    // keep out of the line between the camera and the player
    const cy = G.cam?.yaw ?? 0, rx = Math.cos(cy), rz = -Math.sin(cy), lat = (gx - P.x) * rx + (gz - P.z) * rz, side = 1 + f.r;
    if (Math.abs(lat) < side) { const k = ((lat || f.side || 1) < 0 ? -side : side) - lat; gx += rx * k; gz += rz * k; }
    if (bd > 2.5 && Math.hypot(gx - f.x, gz - f.z) > 0.8 && free(A, gx, gz, 0.4)) f.goal = { x: gx, z: gz };
    else { f.xArrived = true; f.xT = 4.5; }
  }

  // ---------- staging ----------
  function standAt(s) {
    const { n, A, model: M } = s, want = Math.max(M.stand * s.s, n.solid ? n.solid + 0.42 : 0.6);
    const from = Math.atan2(P.x - n.x, P.z - n.z);
    let pref = from;
    if (M.front) pref = s.yaw + Math.atan2(M.front[0], M.front[1]);
    else if (M.move && M.act !== 'dig') { const off = angDiff(s.yaw, from); pref = s.yaw + clamp(off, -0.7, 0.7); }
    for (const a of [pref, pref + 0.4, pref - 0.4, from, from + 0.6, from - 0.6, from + 1.2, from - 1.2]) {
      const x = n.x + Math.sin(a) * want, z = n.z + Math.cos(a) * want;
      if (free(A, x, z, 0.35) && Math.abs(A.ground(x, z) - A.ground(P.x, P.z)) < 1.2) return { x, z };
    }
    return { x: P.x, z: P.z };
  }
  function frame(s, at) {
    const { n, A, model: M } = s, rig = play.rig;
    n.low = 1; play.ctx.partner = n;
    document.getElementById('banner')?.replaceChildren(); clearSecret();
    const sep = Math.hypot(n.x - at.x, n.z - at.z);
    if (sep < 0.3 || (A.indoor && !(A.cave && A.caveD && A.cam && A.cam.pitch < 0.5))) { rig.converse(A, n, true); return; }
    const gy = A.ground(at.x, at.z), axis = Math.atan2(n.x - at.x, n.z - at.z);
    const tall = !!M.tall, mid = new THREE.Vector3(lerp(at.x, n.x, 0.5), lerp(gy, s.y, 0.5) + (tall ? 1.25 : 0.6), lerp(at.z, n.z, 0.5));
    const dist = ((tall ? 8.4 : 5.1) + Math.max(0, M.r - 0.8) * (tall ? 0 : 1)) * (camera.aspect < 1 ? 1.35 : 1), eye = mid.clone().setY(gy + 1.3);
    let best = null;
    for (const pitch of tall ? [0.12, 0.25] : [0.26, 0.42]) for (const off of [1.35, -1.35, 1.7, -1.7, 1.0, -1.0, 2.1, -2.1, 0.6, -0.6]) {
      const a = axis + Math.PI + off, cp = Math.cos(pitch), ux = Math.sin(a) * cp, uz = Math.cos(a) * cp;
      const room = clearance(A, eye, ux, Math.sin(pitch), uz, dist, 0);
      let score = room * 2 - Math.abs(angDiff(rig.yaw, a)) * 0.6 - Math.abs(Math.abs(off) - 1.35) * 2.5 - pitch * 3;
      if (!A.cave) for (const k of [0.5, 0.8, 1]) if (A.blocked(mid.x + ux * dist * k, mid.z + uz * dist * k, 0.5)) score -= 1.5;
      for (const o of spots) if (o !== s && o.model?.tall && Math.hypot(o.n.x - (mid.x + ux * dist * 0.7), o.n.z - (mid.z + uz * dist * 0.7)) < 2.5) score -= 3;
      if (!best || score > best.score) best = { score, yaw: a, pitch, dist: Math.max(3, room) };
    }
    rig.setShot({ n, mid, yaw: best.yaw, pitch: best.pitch, dist: best.dist, fov: 44, dof: 0.3, drift: 0.04 });
  }
  function debris(s, n, power) {
    const M = s.model, p = world(s, M.tall ? [M.out[0] * 0.5, M.out[1], 0] : [M.out[0] * 0.6, Math.max(0.25, M.out[1]), M.out[2] * 0.6]);
    burst(play.fx, s, p.x, p.y, p.z, n, power);
  }
  function finish(a) {
    if (!a || a.over) return;
    a.over = true; if (act === a) act = null;
    guard(() => stopPose(P.h));
    guard(() => a.item?.dispose());
    guard(() => settle(a.s));
    // outside a script nothing else hands the camera back
    if (!G.busy && play.ctx.partner === a.s.n) guard(() => play.disengage());
  }

  async function search(d) {
    const n = live(d), s = n?.spot; if (!s) return;
    finish(act);
    if (instant() || Math.hypot(n.x - P.x, n.z - P.z) > 8) return;
    let a = null;
    try {
      if (!build(s, false)) return;
      s.fade = 1; settle(s);
      a = act = { s, item: null, over: false, t: 0 };
      const M = s.model, at = standAt(s), x0 = P.x, z0 = P.z, len = Math.hypot(at.x - x0, at.z - z0);
      frame(s, at);
      if (len > 0.12) {
        if (len > 0.5) P.yaw = Math.atan2(at.x - x0, at.z - z0);
        await tween(clamp(len / 4, 0.15, 0.55), (k) => { if (a.over) return; P.x = lerp(x0, at.x, k); P.z = lerp(z0, at.z, k); }, ease.io);
        if (a.over) return;
      }
      P.yaw = Math.atan2(n.x - P.x, n.z - P.z);
      if (M.front) { const m = world(s, M.out); P.yaw = Math.atan2(m.x - P.x, m.z - P.z); }
      startPose(P.h, M.act, M.hand * s.s);
      const snd = SOUND[M.fx] || 'rustle', beats = M.act === 'dig' ? 3 : 2;
      let beat = 0;
      const T = 1.15;
      await tween(T, (k) => {
        if (a.over) return;
        const work = smooth(0.12, 0.25, k) * (1 - smooth(0.8, 1, k) * 0.7);
        pose.t = k * T; pose.work = work;
        if (beat < beats && k > 0.2 + beat * (0.55 / beats)) { beat++; sfx(snd); debris(s, M.tall ? 10 : 7, 0.8); }
        s.shake = work; s.rustle = work * 1.3; s.spread = M.spread * 0.6 * smooth(0.2, 0.7, k);
        s.squash = M.flat || M.tall ? 0 : Math.sin(k * 30) * 0.025 * work;
        if (M.move) {
          if (M.act === 'dig') s.open = smooth(0.2, 1, k) * 0.8;
          else { s.rattle = Math.max(0, Math.sin(k * 34)) * 0.07 * work; s.open = 0.12 * smooth(0.5, 1, k); }
          pose.lift = s.open;
        }
        s.glow = 0.5 * smooth(0.5, 1, k);
        write(s);
      }, ease.lin);
      a.idle = true;
    } catch (err) { console.error('explore', err?.stack || err); finish(a); }
  }

  async function reveal(d) {
    const n = live(d), s = n?.spot;
    if (n) n.off = true;
    if (!s) return;
    s.done = true;
    let a = act?.s === s ? act : null;
    try {
      if (instant() || s.slot < 0 || Math.hypot(n.x - P.x, n.z - P.z) > 8) return;
      if (!a) { finish(act); a = act = { s, item: null, over: false, t: 0 }; frame(s, P); startPose(P.h, s.model.act, s.model.hand * s.s); }
      a.idle = false; s.rattle = 0; s.hint = null; s.glint = 0;
      const M = s.model, fx = play.fx, o0 = s.open, t0 = pose.t;
      // pop the lid
      if (M.move && M.act !== 'dig') {
        sfx(M.act === 'lift' ? 'door' : 'weak');
        await tween(0.22, (k, t) => { if (a.over) return; s.open = lerp(o0, 1, k); pose.lift = t; pose.work = 1 - t; pose.t = t0 + t * 0.22; s.shake = 1 - t; write(s); }, ease.back);
        if (a.over) return;
      }
      const it = (a.item = makeItem(n.find.item)), from = world(s, M.out);
      s.A.scene.add(it.obj); it.obj.position.copy(from); it.obj.scale.setScalar(0.01);
      const gy = s.A.ground(P.x, P.z), ux = Math.sin(P.yaw), uz = Math.cos(P.yaw);
      const hands = new THREE.Vector3(P.x + ux * 0.45, gy + 1.2, P.z + uz * 0.45);
      const hover = M.tall ? new THREE.Vector3(P.x + ux * 0.25, gy + 2.15, P.z + uz * 0.25) : new THREE.Vector3(lerp(from.x, n.x, M.front ? -0.2 : 0.3), Math.min(gy + 2.1, Math.max(from.y + 0.8, s.y + Math.min(M.h * s.s, 1.4) + 0.5, gy + 1.5)), lerp(from.z, n.z, M.front ? -0.2 : 0.3));
      if (M.tall) from.set(hover.x + ux * 0.3, Math.max(hover.y + 0.6, from.y), hover.z + uz * 0.3);
      sfx('pop'); debris(s, M.tall ? 22 : 16, 1.15);
      if (M.fx === 'dust' || M.fx === 'dirt') fx.dustRing(n.x, s.y, n.z, M.B.dust, 8, 2.6);
      fx.flash(from.x, from.y, from.z, 0xffe8a0, 1.1, 0.35); fx.sparkle(from.x, from.y, from.z, 0xffd870, 12, 3);
      const f = follower();
      if (f) play.emotes.show(f.c.obj, 'note', f.tall + 0.15, 1.2, 0.9);
      const face = Math.atan2(camera.position.x - hover.x, camera.position.z - hover.z);
      let trailT = 0;
      const trail = (dt) => { if ((trailT -= dt) > 0) return; trailT = 0.04; const p = it.obj.position; fx.spawn('spark', p.x + rand(-0.15, 0.15), p.y + rand(-0.15, 0.15), p.z + rand(-0.15, 0.15), { vy: rand(-0.2, 0.4), c: rand() < 0.5 ? 0xffe08a : it.col, I: 2, s: rand(0.08, 0.15), s1: 0.01, life: rand(0.35, 0.6), fin: 0.05 }); };
      let last = 0;
      // up and out
      const T1 = 0.5;
      await tween(T1, (k) => {
        if (a.over) return;
        const e = M.tall ? k * k : ease.out(k);
        it.obj.position.lerpVectors(from, hover, e); if (!M.tall) it.obj.position.y += Math.sin(k * Math.PI) * 0.35;
        it.obj.scale.setScalar(Math.max(0.01, ease.back(Math.min(1, k * 1.6)) * 1.15));
        it.body.rotation.y = face + (1 - ease.out(k)) * Math.PI * 3;
        trail((k - last) * T1); last = k;
        pose.t += 0.016; pose.work = 0; pose.take = smooth(0.1, 1, k) * 0.6;
        s.shake = 1 - k; s.rustle = 1.4 * (1 - k); s.spread = M.spread * (0.6 + 0.4 * Math.sin(k * Math.PI)) * (1 - k * 0.5); s.squash = M.flat || M.tall ? 0 : -0.08 * Math.sin(k * 12) * (1 - k);
        s.glow = 0.8 * (1 - k); if (M.act === 'dig') s.open = lerp(o0, 1, k);
        write(s);
      }, ease.lin);
      if (a.over) return;
      fx.sparkle(hover.x, hover.y, hover.z, 0xfff0b0, 8, 1.8, { s: 0.8 });
      const sp1 = s.spread, o1 = s.open;
      // hang for a beat
      await tween(0.4, (k) => {
        if (a.over) return;
        it.obj.position.y = hover.y + Math.sin(k * Math.PI * 2) * 0.06; it.body.rotation.y = face + Math.sin(k * Math.PI * 2) * 0.5;
        pose.take = 0.6 + 0.4 * k; s.spread = sp1 * (1 - k); write(s);
      }, ease.lin);
      if (a.over) return;
      sfx('whoosh'); last = 0;
      const T2 = 0.38, p0 = it.obj.position.clone();
      await tween(T2, (k) => {
        if (a.over) return;
        const e = k * k * (1.6 - 0.6 * k);
        it.obj.position.lerpVectors(p0, hands, e); it.obj.position.y += Math.sin(k * Math.PI) * 0.45;
        it.obj.scale.setScalar(Math.max(0.01, 1.15 * (1 - 0.85 * smooth(0.6, 1, k))));
        it.body.rotation.y = face + e * Math.PI * 2; it.halo.a = 0.7 * (1 - k * 0.6);
        trail((k - last) * T2); last = k;
        if (M.move) { s.open = lerp(o1, M.rest, ease.io(k)); write(s); }
      }, ease.lin);
      if (a.over) return;
      fx.sparkle(hands.x, hands.y, hands.z, it.col, 10, 2.2, { s: 0.8 }); fx.flash(hands.x, hands.y, hands.z, 0xfff0c0, 0.8, 0.3);
      it.dispose(); a.item = null;
      stopPose(P.h); doGesture(P.h, 'fistpump', 1.0);
      if (f && follower() === f) cheer(f, true);
      pend = 0.2;
      await tween(0.25, () => {});
    } catch (err) { console.error('explore', err?.stack || err); } finally {
      if (a) finish(a); else guard(() => settle(s));
    }
  }

  // ---------- discovery ----------
  const placeAt = (A, hidden) => {
    for (const p of SPOT_PLACES) if (p.at && !p.pts && p.area === A.id && (p.kind === 'hidden') === hidden && Math.hypot(p.at[0] - P.x, p.at[1] - P.z) < (p.r || 5) + (p === inside ? 1 : 0)) return p;
    return null;
  };
  function placeHere(A) {
    // a secret tucked inside an ordinary trail still counts
    const nook = placeAt(A, true); if (nook) return nook;
    if (A.id === 'world') {
      // a secret counts once the player has really gone in
      for (const t of HIDDEN_TRAILS) if (!seen(t) && deepIn(t, P.x, P.z)) return t;
      const h = trailAt(P.x, P.z), t = placeOf(h.t);
      if (t?.name && h.d < (t === inside ? 1.5 : 0) && (t.kind !== 'hidden' || seen(t))) return t;
    }
    return placeAt(A, false);
  }
  function discover() {
    const A = G.area;
    if (insideA !== A || insideS !== G.S) { inside = null; insideA = A; insideS = G.S; }
    if (G.showcase || G.busy || !G.S || (A.id !== 'world' && !A.cave && !A.camp)) return;
    const here = placeHere(A);
    if (here === inside) return;
    inside = here; const hud = document.querySelector('.zone');
    if (!here) { if (hud) hud.textContent = G.zone?.hud || G.zone?.name || ''; return; }
    const first = !seen(here); setFlag('xd_' + here.id);
    if (hud && here.name) hud.textContent = G.area?.camp?.floor ? `${G.area.camp.floor.floor} · ${here.name}` : here.name;
    if (first && here.kind === 'hidden') {
      G.dirty = true;
      showSecret(here);
      if (!quiet()) {
        sfx('level');
        const y = A.ground(P.x, P.z);
        play.fx.ring(P.x, y, P.z, 0x7ff0d0, 3.2, 0.9); play.fx.rise(P.x, y, P.z, 0x7ff0d0, 1.3, 14); play.fx.sparkle(P.x, y + 1.6, P.z, 0xa8ffe8, 12, 3);
        const f = follower(); if (f) cheer(f, true);
      }
    } else if (here.name) banner(here.name, here.sub || '');
  }

  function trim() {
    trimList.length = 0;
    if ((G.area?.id === 'world' || G.area?.field) && spots.size) {
      hookGrass(G.area.scene);
      for (const s of spots) {
        const M = s.model; if (!M || s.A !== G.area) continue;
        const d = Math.hypot(s.n.x - P.x, s.n.z - P.z); if (d > 40) continue;
        const t = (s.trim ||= { x: s.n.x, z: s.n.z });
        t.d = d; t.r = (M.tall ? 0.8 : M.r + 0.45) * s.s;
        // plants keep a little cover; hard and low props sit in the open
        t.keep = M.fx === 'leaf' || M.fx === 'petal' ? 0.5 : 0.2;
        trimList.push(t);
      }
      if (trimList.length > TRIM_MAX) trimList.sort((a, b) => a.d - b.d);
    }
    setTrim(trimList);
  }

  const api = {
    /** Registers a hiding spot. Its model is built when the player comes near. */
    make(n, A) {
      const def = spotOf(n.find.hide), k = clamp(+n.find.s || 1, 0.7, 1.3);
      const s = { n, A, s: k, seed: hash(String(n.id)), want: def.solid * k, slot: -1, model: null, done: flag(n.id), fade: 1, open: 0, shake: 0, squash: 0, rustle: 0, glow: 0, spread: 0, glint: 0, rattle: 0, hint: null, hints: 0, next: rand(0.4, 1.6) };
      n.spot = s; n.solid = 0; n.off = s.done;
      if ((A.id === 'world' || A.field) && !G.noRender) guard(() => hookGrass(A.scene));
      spots.add(s); fresh = 2;
    },
    update(n, dt, d) {
      const s = n.spot; if (!s) return;
      if (s.slot < 0) {
        if (d > NEAR || G.noRender || clock.skip) return;
        // everything at once right after arriving, one a frame while walking
        if (fresh <= 0 && d > 20 && budget <= 0) return;
        budget--;
        try { build(s, fresh <= 0 && d > 20); } catch (err) { console.error('explore', n.id, err?.stack || err); release(s); spots.delete(s); n.spot = null; return; }
        if (s.slot < 0) return;
      }
      if (s.fade < 1) { s.fade = Math.min(1, s.fade + dt * 2.5); write(s); }
      if (act?.s === s || s.done) return;
      if (s.hint) { stepHint(s, dt); return; }
      if (d > HINT || quiet() || G.busy) return;
      s.next -= dt * (d < 6 ? 1.5 : 1);
      if (s.next <= 0 && hintGap <= 0) { hint(s, d); s.next = rand(3.2, 5.5); }
    },
    drop(n) {
      const s = n.spot; if (!s) return;
      if (act?.s === s) finish(act);
      release(s); spots.delete(s); n.spot = null;
    },
    search, reveal,
    tick(dt) {
      budget = 1; hintGap -= dt;
      if (Math.hypot(P.x - lastX, P.z - lastZ) > 25) fresh = 2;
      lastX = P.x; lastZ = P.z;
      if (fresh > 0) fresh--;
      for (const s of spots) {
        if (s.slot >= 0 && act?.s !== s && Math.hypot(s.n.x - P.x, s.n.z - P.z) > FAR) release(s);
        else if (!s.sited && Math.abs(s.n.x - P.x) < 12 && Math.abs(s.n.z - P.z) < 12) site(s);
      }
      if (act) {
        const a = act, s = a.s; a.t += dt;
        if (a.idle && s.slot >= 0) {
          // keep at it gently while the line is on screen
          pose.t += dt; pose.work = 0.3; s.rustle = damp(s.rustle, 0.35, 4, dt); s.shake = damp(s.shake, 0.15, 4, dt); s.squash = 0; s.rattle = 0; write(s);
        }
        if (a.t > 120 || (a.t > 0.5 && !G.busy && a.scripted)) finish(a);
        if (G.busy) a.scripted = true;
      }
      if (pend != null && !G.busy && (pend -= dt) <= 0) { pend = null; noteFind(); }
      if (spots.size && !quiet()) guard(() => sniff(dt));
      if ((trimT -= dt) <= 0 || dirty) { trimT = 0.5; guard(trim); }
      if (dirty) { dirty = false; getBatch().flush(); }
      discover();
    },
    /** For debugging and tests. */
    get stats() { return { registered: spots.size, ...getBatch().stats }; },
    hint(id) { for (const s of spots) if (s.n.id === id && s.slot >= 0) hint(s, 5); },
  };
  return api;
}
