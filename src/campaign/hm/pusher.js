import * as THREE from 'three';
import { G } from '../../state.js';
import { DEX } from '../../data.js';
import { anim, ease, lerp, clamp, damp, angDiff, wait, rand } from '../../core.js';
import { cry, sfx } from '../../audio.js';
import { makeCreature, makeBall, loadCreatures, creatureReady } from '../../models.js';
import { posedShape } from '../../hd/creatures/shape.js';
import { clearance } from '../../hd/play/camera.js';
import { fxOf, quiet } from '../build/traversal/fx.js';
import { lifter } from './lifter.js';

// The Pokémon that pushes boulders for the trainer. The follower walks over when it is the one;
// anyone else is thrown out in a Poké Ball and recalled afterwards.

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const RED = 0xff4030;

async function load(id) {
  if (creatureReady(id)) return;
  let timer;
  await Promise.race([loadCreatures([id]).catch(() => {}), new Promise((r) => { timer = setTimeout(r, 4000); })]);
  clearTimeout(timer);
}

/** Front reach and footprint of a creature at scale s. */
function measure(c, id, s) {
  const b = posedShape(c, id)?.box;
  if (!b) return { front: c.radius * (s / (c.scale || 1)) * 0.8, span: c.radius * 2 * (s / (c.scale || 1)), tall: c.height * (s / (c.scale || 1)) };
  // long tails and wide wings count for less than the body
  return { front: Math.max(0.2, b.max.z * s), span: Math.max(Math.min(b.max.x - b.min.x, b.max.z - b.min.z), Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * 0.7) * s, tall: b.max.y * s };
}

let ball = null, beam = null;
const getBall = () => (ball ||= makeBall('pokeball', 0.2));
function getBeam() {
  if (beam) return beam;
  const g = new THREE.CylinderGeometry(0.03, 0.5, 1, 12, 1, true); g.translate(0, -0.5, 0);
  beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.renderOrder = 5; beam.userData.noReflect = true;
  return beam;
}

export function createPusher(K) {
  const pl = K.P;
  let cur = null; // the Pokémon out right now
  const S = { get cur() { return cur; }, who: () => lifter() };

  const hand = (out) => {
    if (pl.h?.hand) { pl.h.hand(out); if (Number.isFinite(out.x + out.y + out.z)) return out; }
    return out.set(pl.x, G.area.ground(pl.x, pl.z) + 1.3, pl.z);
  };
  const face = (x, z) => { if (Math.hypot(x - pl.x, z - pl.z) > 0.2) pl.yaw = Math.atan2(x - pl.x, z - pl.z); };
  const floor = (o) => (o.ground ? o.ground(o.x, o.z) : o.A.ground(o.x, o.z));
  const play = (o, n, opt) => { try { return o.c.play?.(n, opt) || 0; } catch { return 0; } };

  function pose(o, dt) {
    const c = o.c;
    c.move = damp(c.move || 0, o.go, 12, dt);
    c.lunge = damp(c.lunge || 0, o.lean, 14, dt);
    c.update(dt);
    const k = o.k, s = o.s * Math.max(0.001, k);
    c.obj.position.set(o.x, floor(o) + o.lift, o.z);
    c.obj.rotation.set(o.lean * 0.16 + o.rock, o.yaw, 0, 'YXZ');
    c.obj.scale.setScalar(s);
    if (o.fol) { o.fol.x = o.x; o.fol.z = o.z; o.fol.yaw = o.yaw; }
  }

  /** Takes over the follower's frame while it works. */
  S.drive = (f, dt) => {
    if (!cur || cur.fol !== f) return false;
    if (cur.A !== G.area) { cur = null; return false; }
    S.tick(dt);
    return true;
  };
  S.tick = (dt) => {
    const o = cur; if (!o) return;
    if (o.A !== G.area) { S.drop(); return; }
    if (o.idle && !o.busy) o.idle(o, dt);
    pose(o, dt);
  };

  function drop(o) {
    if (!o) return;
    o.gone = true;
    if (o.fol) {
      o.c.flash?.(0xffffff, 0); o.c.lunge = 0; o.c.obj.scale.setScalar(o.fol.base); o.c.obj.rotation.set(0, o.yaw, 0);
      Object.assign(o.fol, { x: o.x, z: o.z, yaw: o.yaw, vx: 0, vz: 0, sp: 0, goal: null, act: null, next: 3, hop: 0 });
    } else o.c.dispose();
  }
  /** Frames trainer and helper from the side. Returns a function that lets go. */
  S.frame = (x, z, y, extra = 0, lift = 0, fixed) => {
    const rig = K.play.rig, A = G.area;
    if (!rig || G.freeCam || (A.indoor && !A.cave)) return () => {};
    const prev = rig.shot, now = prev ? prev.yaw : K.C.yaw;
    const hold = (shot) => { rig.setShot(shot); return (S.unframe = () => { S.unframe = null; if (rig.shot !== shot) return; if (prev && !prev.n) rig.setShot(prev); else rig.release(); }); };
    if (fixed) return hold({ mid: new THREE.Vector3(fixed.at[0], y + 1.4, fixed.at[1]), yaw: fixed.yaw, pitch: fixed.pitch, dist: fixed.dist * (innerWidth < innerHeight ? 1.7 : 1), fov: 46, dof: 0, drift: 0 });
    const sep = Math.hypot(x - pl.x, z - pl.z), axis = Math.atan2(x - pl.x, z - pl.z);
    const mid = new THREE.Vector3((x + pl.x) / 2, y + 1, (z + pl.z) / 2);
    const low = A.cave && A.caveD && A.cam && A.cam.pitch < 0.5, high = A.cave && !low;
    const pitch = low ? 0.3 : (high ? 0.62 : 0.42) + lift, tall = innerWidth < innerHeight;
    const dist = clamp(6.5 + sep * 0.9 + extra, 7, 13) * (tall ? 1.5 : 1);
    let best = null;
    for (const off of [1.1, -1.1, 0.7, -0.7, 1.5, -1.5, 2, -2]) {
      const yaw = axis + Math.PI + off, cp = Math.cos(pitch);
      const free = clearance(A, mid, Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp, dist, 0);
      let score = free * 2 - Math.abs(angDiff(now, yaw));
      // keep boulders and walls out of the line of sight
      for (const [px, pz] of [[pl.x, pl.z], [x, z]]) for (let d = 1; d <= 5; d += 0.5) if (A.blocked(px + Math.sin(yaw) * d, pz + Math.cos(yaw) * d, 0.2)) score -= 1.5;
      if (!best || score > best.score) best = { score, yaw, dist: Math.max(4, free) };
    }
    return hold({ mid, yaw: best.yaw, pitch, dist: best.dist, fov: 46, dof: 0, drift: 0 });
  };

  /** Removes the helper at once. */
  S.drop = () => { S.unframe?.(); const o = cur; cur = null; drop(o); ball?.removeFromParent(); beam?.removeFromParent(); };

  function announce(L, move = 'Strength', mute) {
    cry(DEX[L.id].no);
    if (!G.autoDialog && !mute) K.api.toast(`${L.name} used ${move}!`);
  }

  /** Walks the trainer out of the way. */
  S.step = async (x, z, dur = 0.3) => {
    const x0 = pl.x, z0 = pl.z;
    if (Math.hypot(x - x0, z - z0) < 0.05) return;
    await anim(dur, (t) => { pl.x = lerp(x0, x, t); pl.z = lerp(z0, z, t); pl.vx = pl.vz = 0; });
  };

  /**
   * Brings out the helper at (x, z). o: { who, move, max: largest footprint, big, ground(x, z), fast, route(from, to) }.
   * Returns the helper, or null when animations are skipped.
   */
  S.call = async (x, z, o = {}) => {
    const L = o.who || lifter(), move = o.move || 'Strength';
    if (!L) return null;
    if (cur && !cur.gone && !cur.leaving && cur.A === G.area) return cur;
    if (cur) S.drop();
    if (quiet()) { announce(L, move, o.mute); return null; }
    const A = G.area, f = K.fol, max = o.max || 2.2;
    const own = !(f && L.mon && f.m === L.mon && f.c.obj.parent);
    if (own) await load(L.id);
    if (G.area !== A) return null;
    const c = own ? makeCreature(L.id, L.shiny) : f.c;
    let s = own ? c.obj.scale.x * (o.big ? Math.min(1.5, 2.1 / c.height) : Math.min(1.15, 1.8 / c.height)) : f.base;
    let m = measure(c, L.id, s);
    if (m.span > max) { s *= max / m.span; m = measure(c, L.id, s); }
    const top = o.big ? 2.4 : 2.1; if (m.tall > top) { s *= top / m.tall; m = measure(c, L.id, s); }
    const h = (cur = { L, A, c, s, fol: own ? null : f, front: clamp(m.front, 0.35, max * 0.5), r: clamp(m.span / 2, 0.4, max / 2), tall: m.tall,
      x, z, yaw: Math.atan2(pl.x - x, pl.z - z), k: 1, lift: 0, go: 0, lean: 0, rock: 0, busy: true, ground: o.ground, route: o.route, idle: null, gone: false });
    if (!own) {
      h.x = f.x; h.z = f.z; h.yaw = f.yaw;
      if ('lookAt' in c) c.lookAt = null;
      c.stop?.(); c.obj.visible = true;
      face(h.x, h.z);
      cry(DEX[L.id].no);
      if (!o.stay) await S.go(h, x, z, o.fast ? 0.5 : 1);
      else { play(h, 'happy', { dur: 0.6 }); await wait(o.fast ? 0.1 : 0.35); }
    } else {
      h.k = 0; c.obj.visible = false; A.scene.add(c.obj);
      const done = o.frame && !o.fast ? S.frame(x, z, floor(h), 0, 0.15) : null;
      if (done) await wait(0.35);
      await toss(h, o.fast ? 0.6 : 1);
      if (done) { await wait(0.45); done(); }
    }
    if (!G.autoDialog && !o.mute) K.api.toast(`${L.name} used ${move}!`);
    h.busy = false;
    return h.gone ? null : h;
  };

  async function toss(h, sp) {
    const A = h.A, b = getBall(), fx = fxOf(A), y = floor(h);
    face(h.x, h.z);
    const dur = (+pl.h?.play?.('throw', { dur: 0.8 * sp }) || 0.8 * sp);
    if (b.userData.top) b.userData.top.rotation.x = 0;
    b.scale.setScalar(0.7); hand(b.position); A.scene.add(b);
    await anim(dur * 0.5, () => { hand(b.position); }, ease.lin);
    const from = hand(new THREE.Vector3()), to = new THREE.Vector3(h.x, y + 0.9, h.z), d = from.distanceTo(to);
    sfx('whoosh');
    await anim(clamp(0.3 + d * 0.05, 0.35, 0.6) * sp, (t) => {
      b.position.lerpVectors(from, to, t); b.position.y += Math.sin(t * Math.PI) * (0.8 + d * 0.12);
      b.rotation.x = t * 12; b.scale.setScalar(lerp(0.7, 1.3, t));
      if (fx && Math.random() < 0.5) fx.spawn('mote', b.position.x, b.position.y, b.position.z, { c: 0xffd0c0, I: 1.4, s: 0.14, s1: 0.02, life: 0.3 });
    }, ease.lin);
    b.rotation.set(0, Math.atan2(pl.x - h.x, pl.z - h.z), 0);
    sfx('pop');
    if (fx) { fx.flash(to.x, to.y, to.z, 0xffffff, 2.6, 0.4); fx.sparkle(to.x, to.y, to.z, 0xfff0e0, 22, 4); fx.ring(h.x, y + 0.05, h.z, 0xffe0d0, 1.2 + h.r, 0.5); }
    anim(0.25, (t) => { if (b.userData.top) b.userData.top.rotation.x = -1.1 * Math.min(1, t * 3); b.scale.setScalar(1.3 * (1 - t * t) + 0.01); }, ease.lin).then(() => b.removeFromParent());
    if (h.gone) return;
    h.c.obj.visible = true; h.c.flash?.(0xffffff, 2);
    cry(DEX[h.L.id].no);
    play(h, 'intro', { dur: 0.7 * sp });
    await anim(0.45 * sp, (t) => { h.k = Math.max(0.05, ease.back(t)); h.lift = (1 - t) * 0.6; h.c.flash?.(0xffffff, 2 * (1 - t)); }, ease.lin);
    h.k = 1; h.lift = 0; h.c.flash?.(0xffffff, 0);
  }

  /** Sends the helper back, or lets the follower go. */
  S.release = async (h = cur, fast = false) => {
    if (!h || h.gone || h.leaving) return;
    h.leaving = true; h.busy = true; h.gen = (h.gen || 0) + 1; h.lift = 0; h.idle = null; h.go = h.lean = h.rock = 0;
    if (h.fol) { if (cur === h) cur = null; drop(h); return; }
    if (quiet() || h.A !== G.area) { if (cur === h) cur = null; drop(h); return; }
    const bm = getBeam(), fx = fxOf(h.A), y = floor(h) + h.tall * 0.5;
    face(h.x, h.z);
    pl.h?.play?.('point', { dur: 0.7 });
    sfx('back');
    h.A.scene.add(bm);
    const sp = fast ? 0.6 : 1;
    await anim(0.45 * sp, (t) => {
      hand(_a); _b.set(h.x, y, h.z);
      const len = _a.distanceTo(_b);
      bm.position.copy(_a); bm.quaternion.setFromUnitVectors(UP, _b.sub(_a).normalize().negate());
      const w = (0.5 + h.r) * (1 - t * 0.8);
      bm.scale.set(w, len, w); bm.material.opacity = 0.55 * Math.sin(Math.min(1, t * 1.1) * Math.PI) + 0.1;
      h.c.flash?.(RED, Math.min(2, t * 4));
      h.k = Math.max(0.02, 1 - ease.in(t)); h.lift = t * h.tall * 0.4;
    }, ease.lin);
    if (!cur || cur === h) bm.removeFromParent();
    if (fx) fx.sparkle(_a.x, _a.y, _a.z, 0xff8060, 8, 1.5);
    sfx('pop');
    if (cur === h) cur = null;
    drop(h);
  };

  /** Moves the helper to (x, z), hopping over anything in the way. */
  S.go = async (h, x, z, sp = 1, yaw) => {
    if (!h || h.gone) return;
    const gen = (h.gen = (h.gen || 0) + 1);
    const pts = h.route?.([h.x, h.z], [x, z]) || null, path = [[h.x, h.z], ...(pts || []), [x, z]];
    let len = 0; const seg = [];
    for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); seg.push(l); len += l; }
    if (len > 0.15) {
      const hop = !pts && len > 1.5 && blocked(h.A, h.x, h.z, x, z);
      h.go = 1;
      await anim(clamp(len / 11, 0.18, 0.75) * sp, (t) => {
        if (h.gen !== gen) return;
        let d = t * len, i = 0;
        while (i < seg.length - 1 && d > seg[i]) d -= seg[i++];
        const [ax, az] = path[i], [bx, bz] = path[i + 1], u = seg[i] ? Math.min(1, d / seg[i]) : 1;
        h.x = lerp(ax, bx, u); h.z = lerp(az, bz, u);
        if (seg[i] > 0.05) h.yaw += angDiff(h.yaw, Math.atan2(bx - ax, bz - az)) * 0.35;
        h.lift = hop ? Math.sin(t * Math.PI) * 1.6 : 0;
      }, ease.lin);
      if (h.gen !== gen) return;
      h.go = 0; h.lift = 0;
    }
    h.x = x; h.z = z;
    if (yaw !== undefined) { const y0 = h.yaw, d = angDiff(y0, yaw); if (Math.abs(d) > 0.1) await anim(0.1 * sp, (t) => { if (h.gen === gen) h.yaw = y0 + d * t; }); if (h.gen === gen) h.yaw = yaw; }
  };

  /** Braces against the boulder. */
  S.brace = async (h, sp = 1) => {
    if (!h || h.gone) return;
    h.lean = -0.6; await wait(0.12 * sp);
    h.lean = 1; h.go = 0.8;
    play(h, 'attack', { dur: 0.5 * sp, windup: false });
  };
  S.relax = (h) => { if (h) { h.lean = 0; h.go = 0; h.rock = 0; } };
  S.cheer = (h) => { if (h && !h.gone) play(h, 'happy', { dur: 0.8 }); };

  /** Per-frame trailing behind the trainer between pushes. */
  S.trail = (h, dt, ok) => {
    const dx = pl.x - h.x, dz = pl.z - h.z, d = Math.hypot(dx, dz), keep = 1.1 + h.r;
    if (d > keep + 0.6) h.follow = true;
    if (h.follow && d > keep) {
      const st = Math.min(d - keep, (4 + d) * dt), nx = h.x + (dx / d) * st, nz = h.z + (dz / d) * st;
      if (!ok || ok(nx, nz) || d > 5) { h.x = nx; h.z = nz; h.go = 1; } else h.go = 0;
      h.yaw += angDiff(h.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 10);
    } else { h.follow = false; h.go = 0; }
  };

  /**
   * One push of a boulder outside the boards. `at` is where it rests, `dir` the unit direction,
   * `r` its radius, `track()` its current [x, z], and `run()` plays its movement.
   */
  S.once = async ({ at, dir, r, track, run, reach = 6, stand: wait0, shot }) => {
    const L = lifter(); if (!L) return;
    if (quiet()) { announce(L); return run(); }
    const A = G.area, [ux, uz] = dir, yaw = Math.atan2(ux, uz);
    const open = (x, z) => A.inside(x, z) && !A.blocked(x, z, 0.3);
    const behind = (gap) => [at[0] - ux * gap, at[1] - uz * gap];
    let spot = behind(r + 0.7);
    for (let g = r + 0.7; g > r * 0.6 && !A.inside(...spot); g -= 0.2) spot = behind(g);
    // the trainer makes room off to one side
    const side = (pl.x - at[0]) * -uz + (pl.z - at[1]) * ux >= 0 ? 1 : -1;
    let stand = wait0 || null;
    const room = A.indoor && !A.cave;
    for (const [back, off] of [...(room ? [[1.2, 1.1], [1.2, -1.1]] : []), [1.6, 1.5], [1.6, -1.5], [2.2, 0.9], [2.2, -0.9], [2.4, 0], [0.8, 2], [0.8, -2]]) {
      if (stand) break;
      const q = [spot[0] - ux * back - uz * off * side, spot[1] - uz * back + ux * off * side];
      if (open(...q)) { stand = q; break; }
    }
    if (stand) await S.step(...stand, 0.3);
    const done = S.frame(at[0] + ux * 1.5, at[1] + uz * 1.5, A.ground(...at), 2 + r, 0, shot);
    const h = await S.call(...spot, shot ? { max: 3, big: true } : { max: 2.4 });
    if (!h) { done(); return run(); }
    h.busy = true;
    try {
      const gap = r + h.front;
      let [x, z] = behind(gap);
      if (!A.inside(x, z)) [x, z] = spot;
      await S.go(h, x, z, 0.8, yaw);
      face(at[0], at[1]);
      await S.brace(h);
      const g0 = (at[0] - x) * ux + (at[1] - z) * uz;
      let on = true, far = 0;
      const follow = () => {
        if (!on || h.gone) return;
        const p = track(); if (!p) return;
        far = clamp((p[0] - at[0]) * ux + (p[1] - at[1]) * uz, 0, reach);
        const nx = at[0] + ux * (far - g0), nz = at[1] + uz * (far - g0);
        if (A.inside(nx, nz) || far < 0.5) { h.x = nx; h.z = nz; }
        h.rock = Math.sin(far * 5) * 0.05 + rand(-0.01, 0.01);
      };
      A.updaters.push(follow);
      try { await run(); } finally { follow(); on = false; const i = A.updaters.indexOf(follow); if (i >= 0) A.updaters.splice(i, 1); }
      S.relax(h);
      await wait(0.15);
    } finally { await S.release(h); done(); }
  };

  /**
   * Brings out `who` to perform another HM beside the trainer. `at` is what it acts on, if anything;
   * `run(h)` plays the effect. `tell()` replaces the usual announcement.
   */
  S.perform = async (who, move, { at, run, tell }) => {
    const A = G.area;
    if (quiet() || !A.camp) { cry(DEX[who.id].no); if (tell) await tell(); else if (!G.autoDialog) K.api.toast(`${who.name} used ${move}!`); return run(null); }
    const open = (x, z) => A.inside(x, z) && !A.blocked(x, z, 0.35);
    const yaw0 = at ? Math.atan2(at[0] - pl.x, at[1] - pl.z) : pl.yaw;
    const d = at ? Math.hypot(at[0] - pl.x, at[1] - pl.z) : 2.4;
    // keep clear of the follower when someone else comes out
    const f = K.fol && K.fol.m !== who.mon ? K.fol : null;
    const free = (x, z) => open(x, z) && (!f || Math.hypot(x - f.x, z - f.z) > f.r + 1.1);
    const spots = [[0.7, 0.6], [-0.7, 0.6], [0, 0.5], [1.2, 0.6], [-1.2, 0.6], [1.6, 0.7], [-1.6, 0.7], [2.4, 0.7], [-2.4, 0.7]]
      .map(([off, k]) => { const r = clamp(d * k, 1.3, 2.2); return [pl.x + Math.sin(yaw0 + off) * r, pl.z + Math.cos(yaw0 + off) * r]; });
    let spot = spots.find((q) => free(...q)) || spots.find((q) => open(...q));
    spot ||= [pl.x + Math.sin(yaw0 + 1.5) * 1.1, pl.z + Math.cos(yaw0 + 1.5) * 1.1];
    const h = await S.call(...spot, { who, move, mute: !!tell, max: 1.8, fast: true, stay: !at });
    if (!h) { if (tell) await tell(); return run(null); }
    h.busy = true;
    try {
      if (at) { await S.go(h, h.x, h.z, 0.8, Math.atan2(at[0] - h.x, at[1] - h.z)); face(at[0], at[1]); } else pl.yaw = yaw0;
      if (tell) await tell();
      if (at) await S.brace(h, 0.8); else play(h, 'attack', { dur: 0.6, windup: false });
      await run(h);
      S.relax(h);
      await wait(0.2);
    } finally { await S.release(h, true); }
  };
  return S;
}

function blocked(A, ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
  for (let i = 1; i < n; i++) { const x = lerp(ax, bx, i / n), z = lerp(az, bz, i / n); if (!A.inside(x, z) || A.blocked(x, z, 0.2)) return true; }
  return false;
}
