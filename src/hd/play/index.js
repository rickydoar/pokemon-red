import * as THREE from 'three';
import { G } from '../../state.js';
import { clock, rand, damp, angDiff } from '../../core.js';
import { sfx } from '../../audio.js';
import { inGrass } from '../../world.js';
import { POST } from '../shared.js';
import * as SL from '../layout.js';
import * as WG from '../world/geo.js';
import { PlayFX } from './fx.js';
import { Emotes, makePickup, makeFossil, makeBeacon } from './props.js';
import { CameraRig } from './camera.js';
import { initNpc, updateNpc, speak, doGesture, pat, applyPat, headY, initFollower, updateFollower, cheer } from './actors.js';
import { wipeIn, wipeOut, clearWipe, isRareWipe } from './wipe.js';
import { describe, showReward, hideReward } from './celebrate.js';
import { Jump, JUMP } from './controls.js';

export { initNpc, initFollower, cheer };

// Glue between the game loop in main.js and the exploration polish in this folder.

const quiet = () => clock.skip || G.noRender || G.trailer;
const _v = new THREE.Vector3();

const LEAVES = { green: [0xb4dc5a, 0xd8ec78, 0x8ccc48], forest: [0x7cc060, 0xa8d870, 0x5aa860], autumn: [0xe8862c, 0xf2b83a, 0xc8502a] };

const grassy = (A, x, z) => (A.id === 'world' ? inGrass(x, z) : !!A.field && A.field.mask('tall', x, z) > 0.5);
function surface(A, x, z) {
  if (A.camp && A.cave && !A.camp.cave) return null;
  if (A.cave) return { dust: 0xa8a0c0, k: 0.8 };
  if (A.indoor) return null;
  const south = !A.field && z > 52 && Math.abs(x) < 108, F = A.field || (south ? A.slice?.F : A.world?.F);
  if (!F) return { dust: 0xe0c8a0, k: 1 };
  if (A.field && F.height(x, z) < F.waterY) return null;
  if (!A.field && (south ? SL.onBridge(x, z) || SL.onDock(x, z) : WG.onNugget(x, z))) return { dust: 0xe8dcc8, k: 0.35 };
  const aut = F.mask('autumn', x, z), fo = F.mask('forest', x, z);
  const leaves = aut > 0.5 ? LEAVES.autumn : fo > 0.5 ? LEAVES.forest : LEAVES.green;
  if (F.mask('pave', x, z) > 0.5) return { dust: 0xe4e0d8, k: 0.4, leaves };
  if (F.mask('sand', x, z) > 0.5) return { dust: 0xf4e2b8, k: 1.1, leaves };
  if (F.mask('path', x, z) > 0.4) return { dust: aut > 0.5 ? 0xe8c49a : 0xecd6b0, k: 1, leaves };
  if (F.mask('rock', x, z) > 0.5) return { dust: 0xcfc8c0, k: 0.7, leaves };
  return { dust: 0xd8dcb0, k: 0.45, leaves, turf: true };
}

export function createPlay({ camera, C, P, hud, chase, follower }) {
  const fx = new PlayFX(), emotes = new Emotes(), beacon = makeBeacon(), rig = new CameraRig(camera, C, P);
  const look = new THREE.Vector3(), foot = new THREE.Vector3();
  let staged = null, flying = [], stepD = 0, side = 0, wasFast = 0, inG = false, rustle = 0, reward = null, rewardSeen = false, pending = null, walk = null, faceYaw = 0, still = true;

  const ctx = {
    fx, emotes, rig, chase, partner: null,
    step(f, sp) { if (quiet() || f.c.float) return; const s = surface(G.area, f.x, f.z); if (!s) return; const y = G.area.ground(f.x, f.z);
      if (grassy(G.area, f.x, f.z)) fx.leaves(f.x, y, f.z, f.vx, f.vz, s.leaves || LEAVES.green, 2, 0.7);
      else if (sp > 7 && s.k > 0.6) fx.dust(f.x, y, f.z, f.vx, f.vz, s.dust, 0.4); },
    land(f) { if (quiet()) return; const s = surface(G.area, f.x, f.z); if (s && s.k > 0.6) fx.dustRing(f.x, G.area.ground(f.x, f.z), f.z, s.dust, 5, 1.4); },
  };

  const screen = (x, y, z) => { _v.set(x, y, z).project(camera); return _v.z > 1 ? [0.5, 0.5] : [_v.x * 0.5 + 0.5, 0.5 - _v.y * 0.5]; };
  const here = () => screen(P.x, P.h.obj.position.y + 1, P.z);

  const puff = (n, sp, leaves) => {
    if (quiet() || !G.area) return;
    const s = surface(G.area, P.x, P.z) || { dust: 0xf2ece2, k: 0.2 };
    const y = G.area.ground(P.x, P.z);
    if (grassy(G.area, P.x, P.z)) { fx.leaves(P.x, y, P.z, P.vx, P.vz, s.leaves || LEAVES.green, leaves, 1.2); rustle = 1; sfx('rustle'); return; }
    fx.dustRing(P.x, y, P.z, s.dust, Math.round(n * (0.5 + 0.5 * s.k)), sp);
    if (s.turf) fx.leaves(P.x, y - 0.5, P.z, P.vx * 0.5, P.vz * 0.5, s.leaves, 2, 0.6);
  };
  const jump = new Jump(P, {
    onTakeoff(run) { if (!quiet()) sfx('jump'); puff(run > 0.5 ? 4 : 5, 1.8, 6); },
    onLand(run) {
      if (!quiet()) sfx('land'); puff(run > 0.5 ? 6 : 8, 2.6, 12); stepD = 0;
      const f = follower(); if (f && !G.busy && !quiet() && rand() < 0.35) f.echo = 0.15;
    },
  });

  function endReward() {
    if (!reward) return; if (reward.big) fx.fadeOut(); reward = null; rewardSeen = false; ctx.cheer = false; hideReward();
    if (ctx.partner && !ctx.partner.gone) rig.converse(G.area, ctx.partner); else rig.release();
  }

  const api = {
    fx, emotes, beacon, rig, ctx, jump,

    enter(A) {
      for (const p of flying) p.obj.removeFromParent(); flying = [];
      fx.attach(A.scene); emotes.attach(A.scene); A.scene.add(beacon.obj); beacon.snap();
      jump.reset(); ctx.partner = null; walk = null; wasFast = 0; inG = false; faceYaw = P.yaw; P.h.lookAt = null; P.h.patT = 0;
      hud.classList.remove('talking');
    },
    leave() { jump.reset(); for (const p of flying) p.obj.removeFromParent(); flying = []; fx.clear(); fx.mesh.removeFromParent(); emotes.clear(); beacon.obj.removeFromParent(); rig.reset(); hideReward(true); reward = null; ctx.cheer = false; ctx.partner = null; hud.classList.remove('talking'); },

    // ----- props -----
    prop(n, A, item) {
      const y = A.ground(n.x, n.z);
      n.fx = n.prop === 'item' ? makePickup(item, n.x, y, n.z) : makeFossil(n.id, n.x, y + 0.8, n.z);
      n.obj = n.fx.obj;
    },
    /** Returns true when the prop keeps its object for an exit animation. */
    dropProp(n, taken) {
      if (!n.fx || !taken || quiet() || n.prop !== 'item') return false;
      n.fx.collect(_v.set(P.x, P.h.obj.position.y + 1.1, P.z), fx); flying.push(n.fx); return true;
    },

    // ----- per frame -----
    update(dt, moving) {
      const A = G.area, t = clock.t, y = P.h.obj.position.y;
      // scripted walking through doorways
      if (walk) {
        walk.t += dt; const k = Math.min(1, walk.t / walk.dur), e = walk.out ? 1 - (1 - k) ** 2 : k;
        P.x = walk.x0 + (walk.x1 - walk.x0) * e; P.z = walk.z0 + (walk.z1 - walk.z0) * e;
        P.h.obj.position.set(P.x, A.ground(P.x, P.z), P.z);
        P.h.speed = walk.out ? 4 * (1 - k) + 0.5 : 4;
        if (k >= 1) { walk = null; P.h.speed = 0; }
      }
      // the body eases into sudden turns made by scripts
      faceYaw = G.busy ? faceYaw + angDiff(faceYaw, P.yaw) * (1 - Math.exp(-12 * dt)) : P.yaw;
      P.h.obj.rotation.y = faceYaw;

      P.h.obj.position.y = y + jump.y; rig.lift = jump.y / JUMP.height;
      if (!quiet() && !jump.airborne && !G.campaign?.surfing) { // no footsteps in the air or on the water
        const s = moving > 0.5 || wasFast > 0 ? surface(A, P.x, P.z) : null;
        const grass = grassy(A, P.x, P.z);
        if (grass && !inG && moving > 2) { fx.leaves(P.x, y, P.z, P.vx, P.vz, s?.leaves || LEAVES.green, 12, 1.25); rustle = 1; sfx('rustle'); }
        inG = grass;
        if (moving > 0.5) {
          stepD += moving * dt;
          const stride = moving > 8 ? 2.3 : moving > 4 ? 1.6 : 1.0;
          if (stepD > stride) {
            stepD = 0; side ^= 1;
            const b = P.h.bones?.[side ? 'footL' : 'footR'];
            const f = b ? b.getWorldPosition(foot) : foot.set(P.x, y, P.z);
            if (grass) { sfx('rustle'); fx.leaves(P.x, y, P.z, P.vx, P.vz, s?.leaves || LEAVES.green, moving > 8 ? 7 : 4, moving > 8 ? 1.15 : 0.85); rustle = 1; }
            else {
              sfx('step');
              if (s && (moving > 8 || (s.k >= 1 && side))) fx.dust(f.x, y, f.z, P.vx, P.vz, s.dust, (moving > 8 ? 1 : 0.35) * s.k);
              if (s?.turf && moving > 8 && rand() < 0.6) fx.leaves(f.x, y - 0.4, f.z, P.vx * 0.5, P.vz * 0.5, s.leaves, 1, 0.6);
            }
          }
          if (moving > 8.5) { wasFast = 0.5; if (still && s && !grass) fx.dustRing(P.x, y, P.z, s.dust, 5, 1.6); still = false; }
        } else { still = true; if (wasFast > 0 && s && !grass && !G.busy) fx.dustRing(P.x, y, P.z, s.dust, 6, 1.8); wasFast = 0; }
        wasFast -= dt;
      }
      rustle = damp(rustle, 0, 5, dt);

      // the player glances at whoever is nearby
      const tgt = ctx.partner || (!G.busy && moving < 1 ? G.target : null);
      if (tgt && (tgt.h || tgt.c) && !reward) { look.set(tgt.x, A.ground(tgt.x, tgt.z) + (tgt.h ? headY(tgt.h) : (tgt.tall || Math.min(1.4, tgt.c.height)) + (tgt.prop === 'starter' ? 1 : 0)), tgt.z); P.h.lookAt = look; }
      else P.h.lookAt = null;

      if (flying.length) flying = flying.filter((p) => p.fly(dt, fx));
      const talking = !!ctx.partner || !!reward;
      if (talking !== api.talking) { api.talking = talking; hud.classList.toggle('talking', talking); }
    },
    afterPlayer(dt) { applyPat(P.h, dt); },
    pushRadius: () => 1.1 + rustle * 0.35,
    npc(n, dt, d) {
      if (n.h) updateNpc(n, dt, d, ctx);
      else if (n.fx) n.fx.update(dt, clock.t, d, quiet() ? null : fx);
      if (n.c) {
        if ('lookAt' in n.c) { if (d < 5) { (n.lookV ||= new THREE.Vector3()).set(P.x, P.h.obj.position.y + 1.3, P.z); n.c.lookAt = n.lookV; } else n.c.lookAt = null; }
        if (n.prop === 'mon' && !n.still) { const want = d < 5 ? Math.atan2(P.x - n.x, P.z - n.z) : n.d.yaw; n.obj.rotation.y += angDiff(n.obj.rotation.y, want) * (1 - Math.exp(-5 * dt)); }
        if (n.prop === 'starter' && G.target === n && !n.greeted) { n.greeted = true; n.c.play?.('happy'); }
        if (G.target !== n && d > 4) n.greeted = false;
      }
    },
    follow(f, dt) { updateFollower(f, dt, ctx); },
    late(dt, snap) {
      rig.update(G.area, dt, snap);
      const wp = G.wp, A = G.area;
      if (wp) beacon.obj.position.set(wp.x, A.ground(wp.x, wp.z), wp.z);
      const d = wp ? Math.hypot(wp.x - P.x, wp.z - P.z) : 0;
      beacon.update(dt, clock.t, !!wp && !G.busy && d > 4 && !G.trailer, d, camera, A.indoor, quiet() ? null : fx);
      fx.update(dt); emotes.update(dt);
    },

    // ----- conversation -----
    engage(n) {
      if (!n || quiet()) return;
      if (!(n.h || n.c || n.prop === 'fossil')) return;
      if (ctx.partner === n) { if (rig.shot?.n !== n) rig.converse(G.area, n); return; }
      ctx.partner = n; n.low = n.h ? 0 : 1; if (n.ai) n.ai.lines = 0;
      document.getElementById('banner')?.replaceChildren();
      rig.converse(G.area, n);
    },
    disengage() { endReward(); staged = null; ctx.partner = null; rig.release(); },
    line(who, text) {
      if (reward) { if (rewardSeen) endReward(); else { rewardSeen = true; return; } }
      if (!G.area || G.battle || quiet() || !G.busy || G.view?.scene !== G.area.scene) return;
      if (!who) return;
      let n = ctx.partner && ctx.partner.name === who && !ctx.partner.gone ? ctx.partner : null;
      if (!n) {
        let bd = 14;
        for (const q of G.npcs) if (q.name === who && (q.h || q.c)) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (d < bd) { bd = d; n = q; } }
      }
      if (!n) return;
      if (n !== ctx.partner) { api.engage(n); if (Math.hypot(n.x - P.x, n.z - P.z) > 0.3) P.yaw = Math.atan2(n.x - P.x, n.z - P.z); }
      speak(n, text);
      if (n.c) n.c.play?.('taunt') || (n.c.wobble = 0.4);
      if (rand() < 0.3 && !P.h.playing) doGesture(P.h, 'nod');
    },
    alert(n) {
      if (quiet()) return;
      emotes.show(n.obj, 'alert', headY(n.h) + 0.35, 0.95);
      if (!n.ai) initNpc(n); if (!doGesture(n.h, 'surprise', 0.7)) n.ai.hop = 1;
      const [x, y] = screen(n.x, n.obj.position.y + 1.5, n.z);
      POST.shockwave(0.3, x, 1 - y);
      ctx.partner = n; n.low = 0; n.ai.lines = 0;
      if (Math.hypot(n.x - P.x, n.z - P.z) < 4) rig.converse(G.area, n);
    },
    arrived(n) { if (ctx.partner === n) rig.converse(G.area, n, true); },
    pet(f) {
      api.engage(f); P.yaw = Math.atan2(f.x - P.x, f.z - P.z);
      pat(P.h);
      cheer(f, true);
      const p = f.c.obj.position; fx.hearts(p.x, p.y + f.tall, p.z, 5);
    },

    // ----- rewards -----
    async reward(kind, id, n = 1) {
      if (G.autoDialog || quiet() || !G.area) return;
      const r = describe(kind, id, n);
      // the battle already staged this badge, so the hand-over needs no second announcement
      if (kind === 'badge' && staged === id) {
        staged = null; endReward(); const f = follower();
        if (ctx.partner?.h) doGesture(ctx.partner.h, 'give');
        doGesture(P.h, 'fistpump'); if (f) cheer(f, true);
        fx.confetti(P.x, P.h.obj.position.y + 1.5, P.z, [0xff5a4a, 0xffd04a, 0x5ab0ff, 0x6ae08a, 0xffffff], 30);
        return true;
      }
      endReward(); reward = r; rewardSeen = false; showReward(r);
      const y = P.h.obj.position.y, f = follower();
      if (ctx.partner?.prop === 'fossil' && ctx.partner.id === id) ctx.partner.fx.hide(fx);
      if (r.big) {
        rig.hero(G.area); ctx.cheer = true;
        P.yaw = rig.shot.yaw + 0.3;
        doGesture(P.h, 'cheer', kind === 'badge' ? 2.4 : 1.5);
        fx.ring(P.x, y, P.z, r.col, 3, 0.8); fx.rise(P.x, y, P.z, r.col, 0.9, 16); fx.sparkle(P.x, y + 1.8, P.z, r.col, 18, 3.5);
        if (kind === 'badge') { fx.confetti(P.x, y + 1.5, P.z, [0xff5a4a, 0xffd04a, 0x5ab0ff, 0x6ae08a, 0xffffff], 60); POST.flash = 0.2; POST.flashColor.set(1, 1, 1); }
        if (f) cheer(f, true);
      } else {
        fx.sparkle(P.x, y + 1.6, P.z, r.col, 8, 2, { s: 0.8 });
        if (ctx.partner?.h) doGesture(ctx.partner.h, 'give');
      }
    },

    // ----- transitions -----
    async doorOut(to) {
      if (quiet()) { jump.reset(); return false; }
      jump.cancel(); // drop to the ground while the wipe closes
      const A = G.area, style = to === 'cave' ? 'cave' : to === 'world' && A.cave ? 'outside' : G.campaign?.AREAS[to]?.cave ? 'cave' : G.campaign?.AREAS[to]?.land || (to === 'world' && A.camp) ? 'outside' : 'door';
      rig.release(); rig.pushT = 0.5; rig.roll = 0;
      if (api.walkDir) { const [dx, dz] = api.walkDir; P.yaw = Math.atan2(dx, dz); walk = { x0: P.x, z0: P.z, x1: P.x + dx * 0.9, z1: P.z + dz * 0.9, t: 0, dur: 0.36 }; }
      api.walkDir = null;
      await wipeIn(style, ...here());
      walk = null; return true;
    },
    async doorIn(step) {
      const A = G.area;
      if (step) {
        // arrive a short stride behind the spawn point and walk onto it
        const dx = Math.sin(P.yaw), dz = Math.cos(P.yaw), x0 = P.x - dx * 0.9, z0 = P.z - dz * 0.9;
        if (A.inside(x0, z0) && !A.blocked(x0, z0, 0.4)) { walk = { x0, z0, x1: P.x, z1: P.z, t: 0, dur: 0.45, out: true }; P.x = x0; P.z = z0; }
      }
      rig.push = 0.45; rig.pushT = 0;
      await wipeOut(...here());
      if (walk) { P.x = walk.x1; P.z = walk.z1; walk = null; P.h.speed = 0; }
    },
    beforeBattle(trainer) { if (quiet()) jump.reset(); else jump.cancel(); staged = null; pending = { style: trainer ? (trainer.boss ? 'boss' : 'trainer') : 'wild', stage: 0 }; },
    afterBattle(won) {
      staged = won ? pending?.badge : null;
      if (won && ctx.partner?.ai) ctx.partner.ai.lost = true;
      pending = null; clearWipe(); rig.push = rig.pushT = 0; rig.roll = 0;
      if (ctx.partner && !ctx.partner.gone) { const n = ctx.partner; ctx.partner = null; api.engage(n); }
      if (won && !quiet()) { const f = follower(); if (f) cheer(f, true); }
    },
    /** Takes over the fades battle.js requests. Returns a promise or null. */
    fade(to) {
      if (!pending) return null;
      if (quiet()) { if (pending.stage === 1 || pending.stage === 3) clearWipe(); pending = null; rig.push = rig.pushT = 0; rig.roll = 0; return null; }
      if (pending.stage === 0 && to === 1 && G.battle) {
        pending.stage = 1; rig.pushT = 1;
        const lead = G.battle.leader; if (lead) { pending.style = 'boss'; pending.badge = lead.badge; } else if (isRareWipe(G.battle)) pending.style = 'rare';
        pending.pace = G.battle.pace?.fade || 1; rig.roll = pending.style === 'wild' ? 0.25 : 0;
        const n = ctx.partner, [x, y] = n ? screen(n.x, G.area.ground(n.x, n.z) + 1.2, n.z) : here();
        POST.flashColor.set(1, 1, 1); POST.flash = 0.35; POST.shockwave(0.8, x, 1 - y);
        return wipeIn(pending.style, x, y, (k) => { POST.radialBlur = 0.2 + k * 0.5; POST.aberration = k * 0.35; }, pending.pace);
      }
      if (pending.stage === 1 && to === 0) { pending.stage = 2; rig.push = rig.pushT = 0; rig.roll = 0; return wipeOut(0.5, 0.5); }
      if (pending.stage === 2 && to === 1) { pending.stage = 3; return wipeIn('door'); }
      if (pending.stage === 3 && to === 0) { pending.stage = 4; rig.push = 0.5; return wipeOut(...here()); }
      return null;
    },
    ownsFlash: () => !!pending && pending.stage === 0 && !quiet(),
  };
  return api;
}
