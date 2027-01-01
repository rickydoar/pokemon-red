import * as THREE from 'three';
import { G } from '../../../state.js';
import { anim, ease, clamp, lerp, smooth, damp, angDiff, clock } from '../../../core.js';
import { sfx } from '../../../audio.js';
import { createMount, WATERLINE } from './mount.js';
import { rider, holdPose, dropPose, DROP } from './rider.js';
import { fxOf, quiet } from './fx.js';

// Getting on and off the water, and carrying the rider.

const _s = new THREE.Vector3();
const waterY = (A) => (A.field?.waterY ?? A.hmWaterY ?? -0.9) - WATERLINE;
const open = (A, x, z, r = 0.45) => !A.blocked(x, z, r);

/** Where the mount would surface when boarding from (x, z) toward (dx, dz), or null. */
function launchSpot(A, x, z, dx, dz, reach = 1.2) {
  let hit = -1;
  for (let d = 0.4; d <= reach + 1e-3; d += 0.4) {
    const px = x + dx * d, pz = z + dz * d;
    if (A.land(px, pz)) { if (!open(A, px, pz, 0.3)) return null; continue; }
    if (A.onWater(px, pz)) { hit = d; break; }
    // a sliver between shore and surf may be crossed
    if (d > reach - 0.4 && !A.onWater(x + dx * (d + 0.8), z + dz * (d + 0.8))) return null;
  }
  if (hit < 0) { const d = reach + 0.8; if (!A.land(x + dx * reach, z + dz * reach) && A.onWater(x + dx * d, z + dz * d)) hit = d; else return null; }
  let best = null;
  for (let d = hit; d <= hit + 2.6; d += 0.3) {
    const px = x + dx * d, pz = z + dz * d;
    if (!A.onWater(px, pz) || !open(A, px, pz)) break;
    best = { x: px, z: pz, dx, dz, d };
    if (d - hit >= 2.0 && A.camp.deckSet.d(px, pz) > 1.6) break;
  }
  return best;
}

/** Dry ground to hop onto from (x, z) toward (dx, dz), or null. */
function landingSpot(A, x, z, dx, dz, reach = 1.6) {
  let edge = -1, first = null;
  const dry = (A.field?.waterY ?? -1e9) + 0.25;
  for (let d = 0; d <= reach + 5; d += 0.3) {
    const px = x + dx * d, pz = z + dz * d;
    if (!open(A, px, pz, 0.4)) break;
    if (edge < 0) { if (A.land(px, pz)) edge = d; else if (d > reach || !A.onWater(px, pz)) return null; else continue; }
    if (!A.land(px, pz) || d > edge + 4.5) break;
    if (A.ashore(px, pz) && d >= edge + 0.5 && open(A, px, pz, 0.5)) {
      const s = { x: px, z: pz, dx, dz, d };
      if (A.ground(px, pz) > dry) return s;
      first ||= s;
    }
  }
  return first;
}

function around(fn, A, x, z, yaw, reach, spread = [0, 0.4, -0.4, 0.8, -0.8]) {
  for (const a of spread) { const s = fn(A, x, z, Math.sin(yaw + a), Math.cos(yaw + a), reach); if (s) return s; }
  return null;
}

export function createSurf({ play, P, C, setSurf, isOn }) {
  let mount = null, refusedAt = null, hop = null, leaving = 0, push = 0, cool = 0, zoom = 0, probe = 0, spot = null, yaw = 0, glide = 0, lastX = 0, lastZ = 0, asked = false, shown = false;
  const get = () => (mount ||= createMount());

  const float = (A, x, z) => waterY(A) + mount.swell(x, z);
  function put(A, x, z, ry) { mount.obj.position.set(x, float(A, x, z), z); mount.obj.rotation.y = ry; }

  function show(A, x, z, ry) {
    get(); mount.sunk = false; put(A, x, z, ry); mount.attach(A); put(A, x, z, ry); mount.obj.visible = true; mount.rise = 1; leaving = 0; yaw = ry; glide = 0; lastX = x; lastZ = z;
  }
  function hide() { if (mount) mount.obj.visible = false; leaving = 0; hop = null; dropPose(P.h); P.h.obj.rotation.set(0, P.h.obj.rotation.y, 0, 'XYZ'); }

  const S = {
    enter(A) {
      refusedAt = null; hide(); shown = false; document.body.removeAttribute('data-surfing'); push = 0; cool = 0; spot = null; zoom = 0;
      if (A.camp && A.onWater(P.x, P.z)) { setSurf(true); show(A, P.x, P.z, P.yaw); rider.sit = 1; }
    },

    /** Interaction offered at the water's edge. */
    target(A, consider, can, start) {
      if (!A.camp || A.camp.surfSet.empty || hop) return;
      if (clock.t >= probe || clock.t < probe - 1) {
        probe = clock.t + 0.12;
        spot = isOn() ? around(landingSpot, A, P.x, P.z, P.yaw, 3, [0, 0.5, -0.5]) : can() ? around(launchSpot, A, P.x, P.z, P.yaw, 2.4) : null;
        if (spot) spot.on = isOn();
      }
      if (!spot || spot.on !== isOn()) return;
      const t = spot.on ? (S.off ||= { label: 'Go ashore', surf: true, camp: () => { const s = spot; if (s && isOn()) return S.land(G.area, s); } })
        : (S.on ||= { label: 'Surf', surf: true, camp: () => { const s = spot; if (s && !isOn()) return start(s, false); } });
      consider(t, spot, 8, spot.on ? 3 : 1.5);
    },

    /** Per-frame checks while the player may move. Returns true when a transition began. */
    move(A, mx, mz, dt, can, start, script) {
      cool -= dt;
      if (A.camp.surfSet.empty || hop) return false;
      const moving = !!(mx || mz);
      if (isOn()) {
        if (A.ashore(P.x, P.z)) { S.drop(A); return false; }
        if (!moving) return false;
        // hop off as the bow meets the shore
        const s = G.steer ? (A.land(P.x, P.z) ? landingSpot(A, P.x, P.z, mx, mz, 0.6) : null) : cool <= 0 || A.land(P.x, P.z) ? landingSpot(A, P.x, P.z, mx, mz, 1.5) : null;
        if (s && (A.land(P.x, P.z) || A.land(s.x + mx * 1.5, s.z + mz * 1.5) || !A.camp.deckSet.empty)) {
          if (quiet()) { P.x = s.x; P.z = s.z; S.drop(A); return false; }
          script(() => S.land(A, s)); return true;
        }
        return false;
      }
      if (!moving || !can()) { push = 0; return false; }
      // after a refusal, leaning on the same stretch of shore stays quiet
      if (refusedAt && Math.hypot(P.x - refusedAt.x, P.z - refusedAt.z) < 6) { push = 0; return false; }
      refusedAt = null;
      const auto = G.steer || G.autoDialog;
      const x = P.x + mx * 1.2, z = P.z + mz * 1.2;
      if (A.land(x, z) || cool > 0) { push = Math.max(0, push - dt * 2); return false; }
      const s = launchSpot(A, P.x, P.z, mx, mz, auto ? 1.6 : 1.2) || (A.onWater(x, z) ? { x, z, dx: mx, dz: mz, d: 1.2 } : null);
      if (!s) { push = 0; return false; }
      // a deliberate push, so brushing along a beach does not launch
      if (!auto && (push += dt) < (asked ? 0.6 : 0.4)) return false;
      push = 0; cool = 1.5;
      const ask = !auto && !asked;
      script(() => start(s, ask));
      return true;
    },
    declined() { cool = 4; },
    refused() { cool = 4; refusedAt = { x: P.x, z: P.z }; },

    /** Boards the mount at spot s. */
    async board(A, s) {
      asked = true; spot = null;
      const ry = Math.atan2(s.dx, s.dz), x0 = P.x, z0 = P.z, y0 = A.ground(x0, z0);
      P.yaw = ry;
      if (quiet()) { sfx('splash'); setSurf(true); show(A, s.x, s.z, ry); P.x = s.x; P.z = s.z; rider.sit = 1; return; }
      show(A, s.x, s.z, ry); mount.rise = 0;
      hop = { x: x0, y: y0, z: z0 };
      P.h.play?.('command', { dur: 0.5 });
      sfx('splash'); mount.splash(1.1);
      const fx = fxOf(A); fx?.flash(s.x, waterY(A) + 1, s.z, 0xc8ecff, 2.2, 0.4);
      await anim(0.38, (k) => { mount.rise = k; }, ease.out);
      rider.sit = 0; rider.air = 1; holdPose(P.h, 0); P.h.play?.('ready', { loop: true });
      sfx('jump');
      const h = 0.9 + Math.max(0, y0 - waterY(A)) * 0.3;
      await anim(0.42, (k) => {
        mount.seatAt(_s);
        hop.x = lerp(x0, _s.x, k); hop.z = lerp(z0, _s.z, k); hop.y = lerp(y0, _s.y - DROP, k) + Math.sin(k * Math.PI) * h;
        P.x = hop.x; P.z = hop.z; rider.sit = smooth(0.35, 0.95, k);
      }, ease.lin);
      P.x = s.x; P.z = s.z; hop = null; rider.sit = 1; rider.air = 0; lastX = s.x; lastZ = s.z;
      setSurf(true); mount.kick(2.2); mount.splash(0.6); cool = 0.6;
      glide = 0;
    },

    /** Hops from the mount onto spot s. */
    async land(A, s) {
      spot = null;
      const ry = Math.atan2(s.dx, s.dz), x0 = P.x, z0 = P.z, y1 = A.ground(s.x, s.z);
      P.yaw = ry;
      if (quiet() || !mount) { P.x = s.x; P.z = s.z; S.drop(A); return; }
      mount.seatAt(_s); const y0 = _s.y - DROP;
      hop = { x: x0, y: y0, z: z0 }; rider.air = 1; mount.kick(1.2);
      setSurf(false); sfx('jump');
      await anim(0.42, (k) => {
        hop.x = lerp(x0, s.x, k); hop.z = lerp(z0, s.z, k); hop.y = lerp(y0, y1, k) + Math.sin(k * Math.PI) * 0.9;
        P.x = hop.x; P.z = hop.z; rider.sit = 1 - smooth(0, 0.5, k);
      }, ease.lin);
      P.x = s.x; P.z = s.z; hop = null; dropPose(P.h); P.h.obj.rotation.set(0, ry, 0, 'XYZ');
      sfx('land'); cool = 1.2; leaving = 0.001;
      play.jump.phase = 'land'; play.jump.t = 0; play.jump.pose.run = 0.5; play.jump.onLand?.(0.5);
      S.recall = true;
    },
    /** Ends surfing on the spot. */
    drop(A) {
      setSurf(false); sfx('land'); cool = 1; spot = null;
      dropPose(P.h); P.h.obj.rotation.set(0, P.h.obj.rotation.y, 0, 'XYZ');
      if (mount) { if (quiet()) mount.obj.visible = false; else leaving = 0.001; }
      S.recall = true;
    },

    /** Softer acceleration on the water. */
    speed() { return 1.25 * lerp(0.55, 1, glide); },

    pose(A, dt, fol) {
      const on = isOn();
      if (on !== shown) { shown = on; document.body.toggleAttribute('data-surfing', on); }
      // ease the camera out over the water
      const want = on && !A.indoor ? 1 : 0, z1 = damp(zoom, want, 2.2, dt);
      if (Math.abs(z1 - zoom) > 1e-4) { C.dist += (z1 - zoom) * 1.8; C.pitch = clamp(C.pitch + (z1 - zoom) * 0.07, 0.08, 1.2); zoom = z1; }
      if (on) play.rig.lift = Math.max(play.rig.lift, 1.2 * zoom);

      if (fol) {
        const hideF = on || !!hop;
        if (hideF) { fol.c.obj.visible = false; fol.x = P.x; fol.z = P.z; fol.vx = fol.vz = 0; fol.goal = fol.act = null; fol.next = 3; fol.idle = 0; }
        else {
          if (S.recall || !fol.c.obj.visible) {
            S.recall = false;
            for (const a of [1.6, -1.6, 2.4, -2.4, 0.8, -0.8, 0]) {
              const r = 1.2 + fol.r, x = P.x + Math.sin(P.yaw + a) * r, z = P.z + Math.cos(P.yaw + a) * r;
              if (A.land(x, z) && open(A, x, z, 0.4)) { fol.x = x; fol.z = z; break; }
            }
            fol.yaw = P.yaw; fol.hop = 1; fol.hopH = 0.4;
            fxOf(A)?.sparkle(fol.x, A.ground(fol.x, fol.z) + 0.6, fol.z, 0xffffff, 8, 2);
          }
          fol.c.obj.visible = true;
        }
      }
      if (!on && !hop && !leaving) {
        // moved onto water by a script
        if (!G.busy && A.onWater(P.x, P.z)) { setSurf(true); show(A, P.x, P.z, P.yaw); rider.sit = 1; }
        return;
      }
      if (!mount) return;
      if (leaving) {
        leaving += dt;
        if (leaving > 0.25) { if (!mount.sunk) { mount.sunk = true; mount.splash(0.7); } mount.rise = Math.max(0, 1 - (leaving - 0.25) / 0.6); }
        mount.update(dt, 0, A);
        if (mount.rise <= 0) { mount.obj.visible = false; leaving = 0; mount.sunk = false; }
        return;
      }
      const o = P.h.obj;
      if (hop) {
        mount.update(dt, 0, A);
        o.position.set(hop.x, hop.y, hop.z);
        if (rider.air > 0) holdPose(P.h, dt);
        return;
      }
      const moved = dt > 0 ? Math.hypot(P.x - lastX, P.z - lastZ) / dt : 0;
      const sp = Math.min(Math.max(Math.hypot(P.vx, P.vz), G.busy ? moved : 0), 16);
      lastX = P.x; lastZ = P.z;
      glide = sp > 0.5 || Math.hypot(P.vx, P.vz) > 0.3 ? Math.min(1, glide + dt * 1.6) : Math.max(0, glide - dt * 2);
      yaw += angDiff(yaw, P.yaw) * (1 - Math.exp(-7 * dt));
      put(A, P.x, P.z, yaw);
      mount.update(dt, sp, A);
      mount.seatAt(_s);
      o.position.set(_s.x, _s.y - DROP, _s.z);
      const r = mount.creature.hull.rotation;
      o.rotation.set(r.x, yaw, r.z, 'YXZ');
      rider.sit = 1; rider.air = 0; rider.go = mount.go; rider.lean = mount.lean; rider.dip = clamp(-mount.dip * 3, 0, 1);
      holdPose(P.h, dt);
    },
  };
  return S;
}
