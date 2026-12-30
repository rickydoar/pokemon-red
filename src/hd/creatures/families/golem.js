import * as THREE from 'three';
import { creature } from '../kit/index.js';
import { clamp, lerp, smooth } from '../../../core.js';
import { V, A3, f, v3, ROCK_HEAD, rockEyes, stoneSkin, clipSet, animator, Spring, hull, lowY, skinMat, aim, ik2 } from './onix.js';

// Shared rig for Geodude's evolutions, Graveler and Golem. Both are sculpted offline by
// tools/bake/golem.mjs and reuse the stone shading, angular eyes and clip player of the Onix family.

const FLOOR = 0.004;

/** Hand frame: L runs out of the wrist, P is the palm normal, T points to the thumb. */
export function handFrame(el, wr, palm, k = 1, dir) {
  const L = (dir ? V(dir) : V(wr).sub(V(el))).normalize();
  const P = V(palm); P.addScaledVector(L, -P.dot(L)).normalize();
  const T = new THREE.Vector3().crossVectors(L, P).normalize();
  return { L: A3(L), P: A3(P), T: A3(T), k };
}

/** Angular rock eye with a dark slit pupil over the colored iris. */
export function slitEyes(o) {
  const N = V(o.n).normalize(), R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize(), U = new THREE.Vector3().crossVectors(N, R);
  const [px, py] = o.pupil, [rx, ry] = o.pr;
  return rockEyes({ ...o, glint: 0 }) + /* glsl */`if (gEye > 0.) {
  vec3 ed = q - ${v3(o.at)}; vec2 e = vec2(dot(ed, ${v3(R)}), dot(ed, ${v3(U)}))/${f(o.s)};
  vec2 ip = e - vec2(${f(px)},${f(py)}) - vec2(uEye2.x*side*.2, uEye2.y*.1 - uEye.y*.04);
  col = mix(col, vec3(.02,.01,.015), cFill(cEll(ip, vec2(${f(rx * 0.3)},${f(ry * 0.8)}))*${f(o.s)})*gEye);
  float gl = cFill(length(vec2(ip.x*side, ip.y) - vec2(${f(rx * 0.45)},${f(ry * 0.25)}))-${f(rx * 0.22)})*gEye;
  col = mix(col, vec3(1.), gl); gGlint = gl*.6;
}`;
}

// ---------- animation ----------
const CH = ['dx', 'dy', 'dz', 'hop', 'pitch', 'yaw', 'roll', 'look', 'hp', 'hyaw', 'hr', 'tuck', 'jaw',
  'lx', 'ly', 'lz', 'rx', 'ry', 'rz', 'ltw', 'rtw', 'lreach', 'rreach', 'lel', 'rel', 'lbend', 'rbend',
  'ax', 'ay', 'az', 'lfy', 'lfz', 'rfy', 'rfz', 'fx', 'flex', 'brow'];
const ALIAS = { hx: ['lx', 'rx'], hy: ['ly', 'ry'], hz: ['lz', 'rz'], tw: ['ltw', 'rtw'], reach: ['lreach', 'rreach'], el: ['lel', 'rel'], bend: ['lbend', 'rbend'], fy: ['lfy', 'rfy'], fz: ['lfz', 'rfz'] };

/** Standard performance timeline over a species' key poses. */
export function rockClips(K) {
  return clipSet(CH, ALIAS, (clip) => {
    const follow = { ...K.strike, ...(K.follow || {}) }, settle = { ...K.blast, shake: 0, ...(K.settle || {}) };
    return {
      idle: K.idle || {}, battle: K.battle, windup: K.wind, strike: K.strike,
      clips: {
        intro: clip(1.4, [[0, { ...K.crouch, hop: 0.3, blink: 1 }], [0.15, { ...K.crouch, angry: 0.6, shake: 1 }, 'in2'], [0.24, { ...K.crouch, angry: 0.8, shake: 0.3 }],
          [0.42, { ...K.roar, hop: 0.06 }, 'out'], [0.52, { ...K.roar, shake: 1 }, 'in2'], [0.8, { ...K.roar, shake: 0.3 }], [1, {}]]),
        attack: clip(0.8, [[0, {}], [0.26, K.wind, 'out'], [0.3, K.wind], [0.5, K.strike, 'swing'], [0.7, follow, 'out'], [1, {}]]),
        shoot: clip(1.0, [[0, {}], [0.3, K.inhale, 'out'], [0.35, K.inhale], [0.5, K.blast, 'swing'], [0.75, settle, 'out'], [1, {}]]),
        charge: clip(1.1, [[0, {}], [0.25, K.strain, 'out'], [0.82, { ...K.strain, mouth: 0.45, glow: 1, shake: 1.2, flex: 1.3, sheen: 1 }, 'lin'], [1, { sheen: 1 }]]),
        hit: clip(0.65, [[0, { ...K.hit, dz: (K.hit.dz || 0) * 0.5 }], [0.18, K.hit, 'out'], [0.55, K.recover], [1, {}]], { scaled: true }),
        faint: clip(1.2, [[0, K.hit], [0.2, { ...K.hit, hurt: 0.7 }, 'out'], [0.42, K.stagger], [0.7, K.ko, 'in'], [0.82, { ...K.ko, hop: 0.06 }, 'out'], [0.93, K.ko, 'in2'], [1, K.ko]], { hold: true }),
        guard: clip(1.0, [[0, {}], [0.12, { dy: 0.02, pitch: -0.08, hx: 0.05, angry: 0.6 }, 'out'], [0.26, { ...K.block, shake: 0.9 }, 'back'], [0.3, { ...K.block, shake: 0.5, sheen: 0.02 }], [0.7, { ...K.block, sheen: 1 }, 'lin'], [0.8, { ...K.block, sheen: 1 }], [1, { sheen: 1 }]]),
        happy: clip(1.4, [[0, {}], [0.12, K.dip, 'out'], [0.3, { ...K.cheer, roll: 0.12 }, 'out'], [0.46, K.dip, 'in2'], [0.64, { ...K.cheer, roll: -0.12 }, 'out'], [0.8, K.dip, 'in2'], [1, {}]]),
        hop: clip(0.55, [[0, {}], [0.25, { dy: -0.05 }, 'out'], [0.55, { hop: 0.12, pitch: -0.08, wide: 1, brow: -1, hy: 0.06 }, 'out'], [0.8, { dy: -0.04 }, 'in2'], [1, {}]]),
        look: clip(1.4, [[0, {}], [0.25, { yaw: 0.3, hyaw: 0.4, look: 0.1, pitch: 0.08, wide: 0.7, brow: -0.8 }], [0.65, { yaw: -0.3, hyaw: -0.4, look: -0.1, pitch: 0.08, wide: 0.7, brow: -0.8 }], [1, {}]]),
        taunt: clip(1.2, [[0, {}], [0.2, K.tauntA, 'back'], [0.38, { ...K.tauntA, flex: 1.3 }], [0.56, K.tauntB, 'back'], [0.78, { ...K.tauntB, flex: 1.3 }], [1, {}]]),
      },
      fast: {
        attack: clip(0.6, [[0, K.wind], [0.1, K.wind], [0.36, K.strike, 'swing'], [0.65, follow, 'out'], [1, {}]]),
        shoot: clip(0.8, [[0, K.inhale], [0.22, K.blast, 'swing'], [0.7, settle, 'out'], [1, {}]]),
      },
      fidgets: [
        clip(2.8, [[0, {}], [0.2, { yaw: 0.4, look: 0.2, hyaw: 0.5, roll: 0.06, brow: -0.4 }], [0.45, { yaw: 0.4, look: 0.2, hyaw: 0.5, roll: 0.06, brow: -0.4 }], [0.68, { yaw: -0.35, look: -0.2, hyaw: -0.5, roll: -0.06 }], [0.85, { yaw: -0.35, look: -0.2, hyaw: -0.5 }], [1, {}]]),
        clip(2.6, [[0, {}], [0.3, { ...K.stretch, blink: 1, mouth: 0.9, brow: -1 }], [0.65, { ...K.stretch, blink: 1, mouth: 0.7, shake: 0.3, brow: -1 }], [1, {}]]),
        ...(K.fidgets || []).map(([d, keys]) => clip(d, [[0, {}], ...keys, [1, {}]])),
      ],
    };
  });
}

// ---------- rig ----------
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qi = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _e = new THREE.Vector3(), _w = new THREE.Vector3(), _pole = new THREE.Vector3(), _sh = new THREE.Vector3(), _m = new THREE.Matrix4();
const _eu = new THREE.Euler(0, 0, 0, 'YXZ');

function limb(ctx, H, names, s, sg, axis, palm) {
  const [up, lo, end] = names.map((n) => ctx.B[n + s]);
  const h = up.userData.bind, e = lo.userData.bind, w = end.userData.bind;
  const d = w.clone().sub(h).normalize(), pole = e.clone().sub(h); pole.addScaledVector(d, -pole.dot(d)).normalize();
  return { s: s.toLowerCase(), sg, up, lo, end, pole, l1: h.distanceTo(e), l2: e.distanceTo(w),
    axis: axis ? new THREE.Vector3(axis[0] * sg, axis[1], axis[2]) : w.clone().sub(e).normalize(),
    i1: aim(new THREE.Quaternion(), e.clone().sub(h), pole).invert(), i2: aim(new THREE.Quaternion(), w.clone().sub(e), pole).invert(),
    flexAx: palm ? new THREE.Vector3(axis[0] * sg, axis[1], axis[2]).cross(new THREE.Vector3(palm[0] * sg, palm[1], palm[2])).normalize() : null,
    hull: H[ctx.bones.indexOf(end)] || [], hull2: H[ctx.bones.indexOf(lo)] || [], tgt: new THREE.Vector3() };
}

/** Solves a two-bone limb in the parent's bind space. Leaves the lower bone's rotation in _q2. */
function solve(a, sh, tw = 0, bend = 0) {
  a.up.position.copy(a.up.userData.rest).add(_a.subVectors(sh, a.up.userData.bind));
  ik2(sh, a.tgt, a.l1, a.l2, _pole, _e, _w);
  _b.subVectors(_w, sh).normalize();
  _pole.addScaledVector(_b, -_pole.dot(_b)).normalize();
  aim(_q, _b.subVectors(_e, sh), _pole).multiply(a.i1); a.up.quaternion.copy(_q);
  aim(_q2, _b.subVectors(_w, _e), _pole).multiply(a.i2);
  // share the twist between forearm and hand so the wrist does not pinch
  _q2.multiply(_q3.setFromAxisAngle(a.axis, tw * 0.45));
  a.lo.quaternion.copy(_q).invert().multiply(_q2);
  a.end.quaternion.setFromAxisAngle(a.axis, tw * 0.55);
  // bend tips the hand toward its palm
  if (bend && a.flexAx) a.end.quaternion.multiply(_q3.setFromAxisAngle(a.flexAx, bend));
}

function outside(p, C, R, pad) {
  const x = (p.x - C.x) / (R.x + pad), y = (p.y - C.y) / (R.y + pad), z = (p.z - C.z) / (R.z + pad), r = Math.hypot(x, y, z);
  if (r >= 1 || r < 1e-4) return false;
  p.set(C.x + (x / r) * (R.x + pad), C.y + (y / r) * (R.y + pad), C.z + (z / r) * (R.z + pad));
  return true;
}

/**
 * Wraps a kit definition with the shared walker rig.
 * cfg: { set, skin, body: { c, r }, arm: { rest, axis, pole, reach, pad, grip, gap }, arm2, gait, head, face(ctx, st, rig) }
 */
export function rockWalker(def, cfg) {
  const BC = V(cfg.body.c), BR = V(cfg.body.r);
  const G = { rate: 7, stride: 0.09, lift: 0.06, sway: 0.07, ...cfg.gait };

  function attach(ctx) {
    const { B } = ctx, H = hull(ctx.mesh.geometry);
    stoneSkin(ctx, def.id, cfg.skin);
    const rig = { arms: [], arms2: [], legs: [], lagY: new Spring(60, 7), lagZ: new Spring(60, 7), lagR: new Spring(50, 7), gait: 0,
      body: H[ctx.bones.indexOf(B.hips)], skull: B.skull ? H[ctx.bones.indexOf(B.skull)] : null };
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      rig.arms.push(limb(ctx, H, ['upper', 'lower', 'fist'], s, sg, cfg.arm.axis, cfg.arm.palm));
      if (cfg.arm2) rig.arms2.push(limb(ctx, H, ['upper2', 'lower2', 'fist2'], s, sg, cfg.arm2.axis));
      rig.legs.push(limb(ctx, H, ['thigh', 'calf', 'paw'], s, sg));
    }
    ctx.rig = rig;
    return { update: () => ctx.st.face() };
  }

  function solveArm(a, o, A) {
    const sg = a.sg, el = o[a.s + 'el'], rc = o[a.s + 'reach'];
    _pole.set(A.pole[0] * sg, A.pole[1] + el * 1.1, A.pole[2] - el * 0.4);
    const sh = _sh.copy(a.up.userData.bind); sh.x -= sg * A.reach[0] * rc; sh.y += A.reach[1] * rc; sh.z += A.reach[2] * rc;
    solve(a, sh, o[a.s + 'tw'] * sg, o[a.s + 'bend']);
  }
  const clear = (a, root) => Math.min(lowY(a.hull, skinMat(a.end, root, _m)), lowY(a.hull2, skinMat(a.lo, root, _m)));

  function apply(ctx, st) {
    const { o, t, dt, mv, bat } = st, rig = ctx.rig, { hips, root } = ctx.B, C = hips.userData.bind;
    const dn = clamp(o.down, 0, 1), live = 1 - dn, calm = (1 - st.act * 0.7) * live;
    rig.gait += dt * G.rate * (0.5 + 0.5 * mv) * (mv > 0.01 ? 1 : 0);
    const g = Math.sin(rig.gait), gc = Math.cos(rig.gait);

    // heavy breathing, a fighter's bounce in battle, a waddle on the move
    const br = Math.sin(t * 1.8);
    const bounce = -Math.abs(Math.sin(t * 3.4)) * 0.018 * bat;
    const heave = (Math.abs(gc) - 0.7) * 0.035 * mv;
    const sh = o.shake * 0.008, wob = Math.sin(t * 38) * 0.06 * st.wobble, hop = Math.max(0, o.hop);
    const y = o.dy + (br * 0.008 + bounce) * calm + heave - mv * 0.02 + hop;
    hips.position.set(C.x + o.dx + Math.sin(t * 67) * sh + gc * 0.02 * mv, C.y + y + Math.sin(t * 79) * sh * 0.6, C.z + o.dz);
    const roll = o.roll + wob + gc * G.sway * mv + Math.sin(t * 1.1) * 0.015 * live + Math.sin(t * 1.7) * 0.03 * bat * calm;
    const gaze = cfg.head ? 0.25 : 0.7;
    hips.rotation.set(o.pitch + st.lookP * gaze * 0.7 + mv * 0.1 - st.wobble * 0.12 + br * 0.01 * calm, o.yaw + o.look + st.lookY * gaze + st.glance * gaze * 0.35 + g * 0.12 * mv, roll);

    let lo = lowY(rig.body, skinMat(hips, root, _m));
    const ground = hips.position.y - lo + FLOOR;
    if (dn > 0) hips.position.y = Math.max(ground, lerp(hips.position.y, ground + hop, smooth(0.3, 1, dn)));
    else if (lo < FLOOR) hips.position.y = ground;

    const lagY = rig.lagY.lag(hips.position.y, dt, 0.1, st.fresh), lagZ = rig.lagZ.lag(o.dz, dt, 0.1, st.fresh), lagR = rig.lagR.lag(roll, dt, 0.2, st.fresh);
    _qi.copy(hips.quaternion).invert();

    // head
    if (cfg.head) {
      const sk = ctx.B.skull, tk = clamp(o.tuck, 0, 1);
      sk.rotation.set(o.hp + st.lookP * 0.7 - mv * 0.06 + lagY * 1.5 + br * 0.02 * calm, o.hyaw + st.lookY * 0.7 + st.glance * 0.3 - g * 0.1 * mv, o.hr - roll * 0.4 * live);
      sk.position.z -= tk * cfg.head.tuck; sk.position.y += lagY * 0.2;
      sk.scale.setScalar(1 - tk * 0.12);
      ctx.B.maw.rotation.x = clamp(cfg.head.rest + o.mouth + o.jaw + br * 0.04 * live, 0, 1.3) * cfg.head.gape;
      lo = lowY(rig.skull, skinMat(sk, root, _m));
      if (lo < FLOOR) hips.position.y += FLOOR - lo;
    }

    // legs: feet stay planted, stepping along with a lunge; they leave the ground on a hop or a fall
    const air = smooth(0.2, 0.7, dn);
    for (const l of rig.legs) {
      const sg = l.sg, bind = l.end.userData.bind, ph = g * sg, lift = Math.max(0, gc * sg);
      const fy = Math.max(0, o[l.s + 'fy']) + lift * G.lift * mv;
      _c.set(bind.x + sg * o.fx + o.dx * 0.5, bind.y + fy + hop * 0.8, bind.z + o[l.s + 'fz'] + ph * G.stride * mv + o.dz * 0.55);
      // into the body's bind space
      l.tgt.copy(_c).sub(hips.position).applyQuaternion(_qi).add(C);
      if (air > 0) l.tgt.lerp(_c.set(bind.x + sg * o.fx, bind.y + fy, bind.z + o[l.s + 'fz']), air);
      _pole.copy(l.pole);
      solve(l, _sh.copy(l.up.userData.bind));
      // keep the sole flat while planted
      _q3.setFromEuler(_eu.set(lift * 0.25 * mv + Math.min(0.4, Math.max(0, o[l.s + 'fy']) * 3), hips.rotation.y * 0.5, 0));
      l.end.quaternion.copy(_qi).multiply(_q3).premultiply(_q.copy(_q2).invert());
      if (air > 0) l.end.quaternion.slerp(_q.identity(), air);
      if (air > 0) for (let i = 0; i < 2; i++) {
        lo = clear(l, root); if (lo >= FLOOR) break;
        l.tgt.copy(_w).add(_a.set(0, FLOOR + 0.002 - lo, 0).applyQuaternion(_qi));
        _q3.copy(l.end.quaternion); _pole.copy(l.pole); solve(l, _sh.copy(l.up.userData.bind)); l.end.quaternion.copy(_q3);
      }
    }

    // arms
    const A = cfg.arm;
    for (const a of rig.arms) {
      const sg = a.sg, sw = Math.sin(t * 1.8 - 0.9 + sg * 0.5) * 0.012 * live, swing = g * sg * mv;
      const jab = Math.max(0, Math.sin(t * 3.4 + sg * 1.57)) * 0.025 * bat * calm;
      a.tgt.set(A.rest[0] + o[a.s + 'x'], A.rest[1] + o[a.s + 'y'] + lagY * 0.9 + sw + lagR * sg * 0.4 + Math.max(0, swing) * 0.04, A.rest[2] + o[a.s + 'z'] + lagZ * 0.8 + swing * 0.12 + jab);
      a.tgt.x *= sg;
    }
    const [L, R] = rig.arms; _c.subVectors(L.tgt, R.tgt); const gap = _c.length();
    if (gap < A.gap) { _c.multiplyScalar((A.gap - gap) / 2 / Math.max(gap, 1e-3)); L.tgt.add(_c); R.tgt.sub(_c); }
    const flex = 1 + clamp(o.flex, 0, 1.5) * 0.05;
    for (const a of rig.arms) {
      a.end.scale.setScalar(flex);
      outside(a.tgt, BC, BR, A.pad * 0.7);
      solveArm(a, o, A);
      for (let i = 0; i < 3; i++) {
        _c.copy(a.axis).applyQuaternion(_q2).multiplyScalar(A.grip).add(_w);
        _a.copy(_c); let moved = false;
        if (outside(_c, BC, BR, A.pad)) { a.tgt.copy(_w).add(_c.sub(_a)); moved = true; }
        lo = clear(a, root);
        if (lo < FLOOR) { if (!moved) a.tgt.copy(_w); a.tgt.add(_a.set(0, FLOOR + 0.003 - lo, 0).applyQuaternion(_qi)); moved = true; }
        if (!moved) break;
        solveArm(a, o, A);
      }
    }
    // the second pair of arms echoes the first
    for (const a of rig.arms2) {
      const B2 = cfg.arm2, sg = a.sg, sw = Math.sin(t * 2.3 + sg) * 0.01 * live, swing = -g * sg * mv;
      a.tgt.set((B2.rest[0] + o.ax + o[a.s + 'x'] * 0.08) * sg, B2.rest[1] + o.ay + o[a.s + 'y'] * 0.04 + sw + lagY * 0.3, B2.rest[2] + o.az + Math.max(0, o[a.s + 'z']) * 0.08 + swing * 0.05 + lagZ * 0.5);
      const go = () => { _pole.set(B2.pole[0] * sg, B2.pole[1], B2.pole[2]); solve(a, _sh.copy(a.up.userData.bind)); };
      go();
      for (let i = 0; i < 2; i++) { lo = clear(a, root); if (lo >= FLOOR) break; a.tgt.copy(_w).add(_a.set(0, FLOOR + 0.003 - lo, 0).applyQuaternion(_qi)); go(); }
    }
    cfg.face?.(ctx, st, rig);
  }

  function pose(ctx) {
    if (!ctx.st) ctx.st = animator(ctx, cfg.set, (st) => apply(ctx, st), { eyeY: def.height * 0.6 });
    ctx.st.update(ctx.dt);
  }

  const mod = creature({
    line: 0x33282a, ao: 0x8a8294, glow: 0xffc070,
    shade: { ramp: 0.06, soft: 0.12, rim: 0.4, spec: 0, shade: 0xf2eefa, amb: 1.1 },
    glslHead: ROCK_HEAD, ...def, attach, anim: { plan: 'serpent', fall: 'none', pose },
  });
  // Baked by tools/bake/golem.mjs; hiding `sculpt` keeps the kit's SDF baker from overwriting it.
  const { sculpt, ...rest } = mod;
  return { ...rest, rig: sculpt };
}
