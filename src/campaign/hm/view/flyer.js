import * as THREE from 'three';
import { clamp, lerp } from '../../../core.js';
import { makeCreature, loadCreatures, creatureReady } from '../../../models.js';
import { creatureDef } from '../../../hd/creatures/index.js';
import { clip, NEUTRAL } from '../../../hd/creatures/kit/clips.js';
import { flap } from '../../../hd/creatures/families/birds.js';

// Turns any winged creature into a mount: scales it, holds a flying pose and tracks where the rider goes.

// size: model scale in metres per model unit. at: seat (or grip when hanging) in bind-pose model units.
// tilt: extra forward pitch of the whole body in flight. span: half wingspan in model units.
const RIDE = {
  charizard: { size: 3.3, bone: 'chest', at: [0, 0.6, -0.1], tilt: 0.75, span: 0.9, spread: [0.8, 0.45], tail: 0.8, trail: 'ember', cols: [0xffa040, 0xff6020],
    pose: { beat: 1.1, flap: -0.1, fold: 0.02, lean: 0.15, hp: -0.55, upL: 0.3, upR: 0.3, fwL: -0.5, fwR: -0.5, bend: 0.4, bz: 0.4, aux2: 0.9, jaw: 0.9, fzL: -0.06, fzR: -0.06, fyL: 0.03, fyR: 0.03, glow: 0.8, tLift: 0.1, wag: 0.4, mouth: 0.3 },
    hover: { hp: -0.1, lean: -0.1, beat: 1.3, flap: 0.2 } },
  dragonite: { size: 3.2, bone: 'chest', at: [0, 0.62, -0.17], tilt: 0.75, span: 0.6, spread: [0.7, 0.4], wing: 1.5, tail: 0.8, trail: 'mote', cols: [0xffd890, 0xfff4d8],
    pose: { jaw: 1, beat: 1.2, flap: 0.1, lean: 0.2, hp: -0.6, upL: 0.5, upR: 0.5, fwL: -0.6, fwR: -0.6, bend: 0.2, bz: 0.2, happy: 0.6, mouth: 0.4, tLift: 0.2, wag: 0.5 },
    hover: { hp: -0.1, lean: -0.05 } },
  aerodactyl: { size: 3.5, bone: 'chest', at: [0, 0.53, -0.12], tilt: 0.4, span: 0.8, spread: [0.3, 0.3], trail: 'mote', cols: [0xc8a8f0, 0xe8e0ff],
    pose: { lean: 0.35, hp: -0.3, beat: 0.3, flap: 0.1, jaw: -0.4, mouth: 0.2, tLift: 0.3, wag: 0.4, aux2: -0.3 },
    hover: { lean: 0, hp: 0, beat: 0.8, aux2: 0 } },
  pidgeot: { hang: true, size: 2.5, span: 1.3, cols: [0xc89868, 0xf4e0b8, 0xe8503a, 0xf0c050], pitch: 0.55 },
  pidgeotto: { hang: true, size: 2.6, span: 1.1, cols: [0xc89868, 0xf4e0b8, 0xe8604a], pitch: 0.4 },
  fearow: { hang: true, size: 2.6, span: 1.3, cols: [0xb08868, 0xf0dcc0, 0xd84838], pitch: 0.3, aux: 0.8 },
  golbat: { hang: true, size: 2.3, bone: 'hips', at: [0, 0.1, 0.02], span: 1.0, trail: 'mote', cols: [0xa888e8, 0x70a0f0], pitch: 0.2 },
  zubat: { hang: true, size: 2.6, bone: 'hips', at: [0, 0.2, 0], span: 1.0, trail: 'mote', cols: [0x7090e8, 0xa888e8], pitch: 0.2 },
  articuno: { hang: true, size: 3.0, span: 0.8, tilt: 0.3, cols: [0x8ac8f8, 0xe0f4ff], pose: { beat: 0.6, lean: 0.3, hp: -0.2 } },
  zapdos: { hang: true, size: 3.0, span: 0.85, tilt: 0.3, cols: [0xffd840, 0x403830], pose: { beat: 0.6, lean: 0.3, hp: -0.2 } },
  moltres: { hang: true, size: 3.0, span: 0.85, tilt: 0.3, trail: 'ember', cols: [0xffa030, 0xff5020], pose: { beat: 0.6, lean: 0.3, hp: -0.2 } },
};

const _q = new THREE.Quaternion(), AZ = new THREE.Vector3(0, 0, 1), AX = new THREE.Vector3(1, 0, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4();

export async function loadFlyer(id) {
  if (creatureReady(id)) return;
  // never hold the script hostage to a stalled download
  let timer;
  await Promise.race([loadCreatures([id]).catch(() => {}), new Promise((r) => { timer = setTimeout(r, 4000); })]);
  clearTimeout(timer);
}

function guess(c, B, box) {
  const s = c.scale || 1, H = box ? box.max.y : c.height / s;
  const span = box ? Math.max(box.max.x, 0.5) : c.radius / s;
  if (c._dbg?.rig || (B.footL && B.shL) || (c.float && !B.chest)) return { hang: true, guess: true, size: clamp(s, 2.6, 3.2), span: Math.max(span, 0.9), cols: [0xf4f0e8, 0xc8b8a0], pitch: 0.4, tilt: c._dbg ? 0 : 0.3, at: [0, (box?.min.y ?? 0) + 0.02, B.hips?.userData.bind?.z ?? 0], bone: 'hips' };
  const ch = (B.chest || B.spine || B.hips)?.userData.bind;
  return { size: clamp(s, 3.3, 3.8), span, tilt: 0.6, bone: B.chest ? 'chest' : B.spine ? 'spine' : 'hips', at: ch ? [0, ch.y + 0.08, ch.z - 0.12] : [0, H * 0.6, -0.1], trail: 'mote', cols: [0xffffff, 0xc8e8ff],
    pose: { beat: 1, lean: 0.2, hp: -0.4, fzL: -0.05, fzR: -0.05, fyL: 0.04, fyR: 0.04, tLift: 0.2 } };
}

/** Builds the mount. `root` sits at the rider's anchor; steer with state { go, beat, cry }. */
export function createFlyer(id, shiny) {
  const c = makeCreature(id, shiny), def = creatureDef(id);
  const B = {}; let mesh = null;
  c.obj.traverse((o) => { if (o.isBone) B[o.name] = o; if (o.isSkinnedMesh && !mesh) mesh = o; if (o.isMesh) o.frustumCulled = false; });
  const box = mesh?.geometry.boundingBox;
  const R = (c.hd && RIDE[id]) || guess(c, B, box);
  const size = R.size, st = { go: 1, beat: 1, cry: 0 };

  // ---- pose ----
  const bird = c._dbg?.rig;
  let held = null;
  if (bird?.apply) {
    c._dbg.calm?.(); c.move = 1; c.battle = !def?.move;
    const apply = bird.apply, feathered = !!bird.A?.wings?.length, S = c._dbg.S;
    let ph = Math.random();
    bird.apply = (P, t) => {
      P.x = 0; P.z = 0; P.roll = 0; P.yaw = 0; P.hyaw *= 0.3; P.anger = Math.min(P.anger, 0.3);
      P.jaw = Math.max(feathered ? 0 : P.jaw * 0.7, st.cry);
      if (feathered) {
        const f = flap(P, ph, lerp(0.35, 1, st.beat), lerp(0.35, 0.2, st.go));
        Object.assign(P, { open: 1, air: 1, squash: 0, y: 0.3 - f * 0.02 * st.beat, tfan: 0.8, tpitch: -0.15, crest: -0.3 + st.cry });
        P.twist += lerp(0.7, 0, st.go);
        P.pitch = lerp(-0.05, R.pitch ?? 0.4, st.go); P.hpitch = -P.pitch * 0.85;
        // talons reach down to carry the rider
        Object.assign(P, { fy: 0.0, fz: lerp(0.04, 0.14, st.go), fpitch: 0.3, curl: 0.8, fx: 0.01, fkick: 0 });
        if (R.aux !== undefined) P.aux = R.aux * st.go;
      } else {
        P.pitch = lerp(0, R.pitch ?? 0.2, st.go); P.y *= 0.6; P.fpitch = 0.1; P.fx = -0.04;
      }
      apply(P, t);
    };
    st.tick = (dt) => { ph += dt * lerp(1.3, 2.4, st.beat) * Math.min(1.2, (S?.T?.rate || 3) / 2.8); };
  } else if (def?._p?.clips && c.play && R.pose) {
    const p = { ...NEUTRAL, ...R.pose };
    held = clip(20, [[0, p], [1, p]], { hold: true });
    def._p.clips.hmFly = held;
    c.play('hmFly', { dur: 20 });
    st.tick = () => {
      for (const k of held.keys) {
        Object.assign(k.p, p);
        if (R.hover) for (const ch in R.hover) k.p[ch] = lerp(R.hover[ch], p[ch], st.go);
        k.p.beat = R.spread ? 0.15 : k.p.beat * lerp(0.4, 1, st.beat);
        k.p.mouth = Math.max(k.p.mouth, st.cry);
      }
    };
  } else { c.move = 1; st.tick = () => { c.move = lerp(0.3, 1, st.go); }; }

  // ---- hierarchy: root (anchor, yaw) > bank (pitch, roll) > body (tilt) > creature ----
  const root = new THREE.Group(), bank = new THREE.Group(), body = new THREE.Group();
  root.name = 'hm-flyer'; root.add(bank); bank.add(body); body.add(c.obj);
  bank.rotation.order = 'YXZ';
  c.obj.scale.setScalar(size); c.obj.position.set(0, 0, 0); c.obj.rotation.set(0, 0, 0);

  const pair = [B.footL, B.footR].filter(Boolean);
  const feet = R.hang && (!R.at || R.guess) && pair.length === 2 ? pair : [];
  const bone = B[R.bone] || B.hips || null;
  const local = bone && R.at ? new THREE.Vector3(...R.at).sub(bone.userData.bind || _a.set(0, 0, 0)) : null;
  const anchor = (out) => {
    // in body space
    body.updateMatrixWorld(true); _m.copy(body.matrixWorld).invert();
    if (feet.length === 2) { feet[0].getWorldPosition(out); feet[1].getWorldPosition(_b); out.add(_b).multiplyScalar(0.5); }
    else if (bone && local) out.copy(local).applyMatrix4(bone.matrixWorld);
    else if (bone) { bone.getWorldPosition(out); return out.applyMatrix4(_m).add(_b.set(0, (R.hang ? -0.25 : 0.15) * size, 0)); }
    else return out.set(0, (R.hang ? 0.1 : 0.6) * c.height * (size / (c.scale || 1)), 0);
    return out.applyMatrix4(_m);
  };

  // wings authored upright behind the back are laid out sideways for level flight
  const arms = R.spread ? [[B.wArmL, 1], [B.wArmR, -1]].filter(([b]) => b) : [];
  let beatPh = 0;
  const step = (dt) => {
    st.tick(dt); c.update(dt);
    if (!arms.length) return;
    beatPh += dt * lerp(5, 9, st.beat);
    const flapA = Math.sin(beatPh + 0.35 * Math.sin(beatPh)) * R.spread[1] * st.beat;
    for (const [b, sg] of arms) {
      _q.setFromAxisAngle(AZ, -sg * (R.spread[0] * lerp(0.5, 1, st.go) - flapA));
      b.quaternion.premultiply(_q);
      if (R.wing) b.scale.setScalar(R.wing);
    }
    // keep the tail trailing behind
    if (R.tail && B.tail0) B.tail0.quaternion.premultiply(_q.setFromAxisAngle(AX, -R.tilt * R.tail * lerp(0.25, 1, st.go)));
  };
  for (let i = 0; i < 6; i++) step(0.05);
  const off = anchor(new THREE.Vector3());
  body.position.copy(off).negate();

  const F = {
    root, bank, c, st, hang: !!R.hang, span: R.span * size, trail: R.trail || 'feather', cols: R.cols,
    update(dt) {
      step(dt);
      body.rotation.x = (R.tilt || 0) * lerp(0.25, 1, st.go);
      // follow the body's drift slowly so wingbeats still bob the rider a little
      anchor(_a); off.lerp(_a, 1 - Math.exp(-(dt > 0 ? 10 : 1000) * dt));
      _b.copy(off).applyEuler(body.rotation);
      body.position.copy(_b).negate();
    },
    /** World position of a wingtip. */
    tip(s, out) { bank.updateMatrixWorld(true); return bank.localToWorld(out.set(s * F.span * 0.85, R.hang ? 0.25 * size : 0.1 * size, -0.1 * size)); },
    dispose() { root.removeFromParent(); c.dispose(); },
  };
  F.update(0);
  return F;
}
