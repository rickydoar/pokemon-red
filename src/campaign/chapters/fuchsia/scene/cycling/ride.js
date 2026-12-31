import * as THREE from 'three';
import { G } from '../../../../../state.js';
import { clamp, damp, smooth, angDiff, rng } from '../../../../../core.js';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { Kit } from '../../../../../hd/town/kit.js';
import { mesh } from '../../../../../hd/town/mat.js';
import { civicMat } from '../../../../../hd/world/civic/mat.js';
import { riding } from '../../story/cycling.js';
import { BIKE, bikeWheel, bikeFrame, crank } from './bikes.js';

// The player's bicycle on the fast stretch of Cycling Road, with a seated pose and speed streaks.
// Self-contained: drop the installRide() call to remove it.

const part = (fn) => { const K = new Kit(21); fn(K); const m = mesh(K, civicMat()); K.release(); return m; };

// ---------------------------------------------------------------- seated pose
const V = () => new THREE.Vector3(), Qt = () => new THREE.Quaternion();
const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _x = V(), _y = V(), _z = V(), _d = V(), _p = V(), _k = V(), _u = V(), _f = V(), _j = V(), _t = V(), _s = V();
const qHip = Qt(), qCh = Qt(), q1 = Qt(), q2 = Qt(), q3 = Qt(), qi = Qt();
const Y = new THREE.Vector3(0, 1, 0);
const eul = (q, x, y = 0, z = 0) => q.setFromEuler(_e.set(x, y, z, 'YXZ'));

/** Orientation taking a limb that hangs down -Y onto `dir`, its +Z toward `bend`. */
function limb(out, dir, bend) {
  _y.copy(dir).negate(); _z.copy(bend).addScaledVector(_y, -bend.dot(_y)).normalize(); _x.crossVectors(_y, _z);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
/** Two-bone solve from joint j to target t. */
function solve(j, t, l1, l2, pole) {
  _d.subVectors(t, j); let d = _d.length(); _d.divideScalar(d || 1); d = clamp(d, 0.1, (l1 + l2) * 0.995);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  _k.copy(_d).multiplyScalar(a).addScaledVector(_p, h);
  _u.copy(_k).normalize(); _f.copy(_d).multiplyScalar(d).sub(_k).normalize();
}
const pole = V(), bend = V(), palm = V(), rest = V();

function seat(h, S) {
  const b = h.bones, k = h.look?.scale || 1;
  const hipPitch = 0.3 + S.fast * 0.15, chPitch = 0.22 + S.fast * 0.15, sway = Math.sin(S.phase) * 0.03 * S.pedal;
  b.root.position.set(0, 0, 0); b.root.quaternion.identity();
  b.hips.position.set(0, (BIKE.seat[1] + 0.1) / k + S.bob, BIKE.seat[2] / k);
  eul(qHip, hipPitch, 0, sway); b.hips.quaternion.copy(qHip);
  eul(b.spine.quaternion, chPitch / 2, 0, -sway); eul(b.chest.quaternion, chPitch / 2, S.turn * 0.15, -sway);
  const look = -(hipPitch + chPitch) * 0.9;
  eul(b.neck.quaternion, look * 0.4, S.turn * 0.15); eul(b.head.quaternion, look * 0.6, S.turn * 0.25, -S.lean * 0.5);
  // chest frame in body space
  _s.copy(b.spine.position).applyQuaternion(qHip).add(b.hips.position);
  qCh.copy(qHip).multiply(b.spine.quaternion);
  _s.add(_t.copy(b.chest.position).applyQuaternion(qCh)); qCh.multiply(b.chest.quaternion);

  let fwd = 0;
  for (const [s, n] of [[1, 'L'], [-1, 'R']]) {
    const th = b['thigh' + n], sh = b['shin' + n], ft = b['foot' + n];
    const a = S.phase + (s > 0 ? 0 : Math.PI), py = BIKE.crank[1] + Math.cos(a) * BIKE.arm, pz = BIKE.crank[2] + Math.sin(a) * BIKE.arm;
    _t.set((s * 0.13) / k, py / k + 0.1, pz / k - 0.07);
    _j.copy(th.position).applyQuaternion(qHip).add(b.hips.position);
    solve(_j, _t, -sh.position.y, -ft.position.y, pole.set(s * 0.25, 0.2, 1));
    limb(q1, _u, _p); limb(q2, _f, _p);
    th.quaternion.copy(qHip).invert().multiply(q1); sh.quaternion.copy(q1).invert().multiply(q2);
    ft.quaternion.copy(q2).invert().multiply(eul(q3, 0.15 + Math.cos(a) * 0.1 * S.pedal));
    b['toe' + n].rotation.set(0, 0, 0);
    const sw = Math.atan2(_u.z, -_u.y); fwd = Math.max(fwd, sw);
    b['hem' + n].rotation.set(-sw * 0.6 - hipPitch, 0, s * 0.05);

    const cl = b['clav' + n], ar = b['arm' + n], fo = b['fore' + n], ha = b['hand' + n];
    cl.quaternion.identity();
    _j.copy(cl.position).add(ar.position).applyQuaternion(qCh).add(_s);
    _t.set((s * BIKE.grip[0]) / k, BIKE.grip[1] / k + 0.05, BIKE.grip[2] / k - 0.05);
    solve(_j, _t, -fo.position.y, -ha.position.y, pole.set(s * 0.8, -0.6, -0.3));
    bend.copy(_p).negate();
    limb(q1, _u, bend); limb(q2, _f, bend);
    ar.quaternion.copy(qi.copy(qCh).invert()).multiply(q1); fo.quaternion.copy(q1).invert().multiply(q2);
    // palms down on the grips
    rest.set(-s, 0, 0).applyQuaternion(q2); palm.set(-s * 0.3, -1, 0).addScaledVector(_f, -(s * -0.3 * _f.x - _f.y)).normalize();
    const tw = clamp(Math.atan2(_x.crossVectors(rest, palm).dot(_y.copy(_f).negate()), rest.dot(palm)), -2, 2);
    fo.quaternion.multiply(q3.setFromAxisAngle(Y, tw / 2)); ha.quaternion.setFromAxisAngle(Y, tw / 2);
    b['fing' + n].rotation.set(0, 0, -s * 1.4); b['idx' + n].rotation.set(0, 0, -s * 1.4);
  }
  b.hemF.rotation.set(-fwd - hipPitch, 0, 0); b.hemB.rotation.set(-hipPitch, 0, 0);
}

// ---------------------------------------------------------------- speed streaks
function streaks() {
  const n = Math.round(26 * clamp(QUALITY.k, 0.5, 1.2)), R = rng(5), seg = 6, P = [], I = [];
  for (let i = 0; i <= seg; i++) { P.push(i / seg, -1, 0, i / seg, 1, 0); if (i) { const k = i * 2; I.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const A = new Float32Array(n * 4); for (let i = 0; i < A.length; i++) A[i] = R();
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
  const u = { uK: { value: 0 }, uRun: { value: 0 } };
  const m = new THREE.Mesh(g, shader({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; uniform float uK, uRun; varying float vA;
    void main(){
      float L = 16., t = fract(aA.x - uRun * (.8 + aA.w * .5) / L);
      float side = aA.y < .5 ? -1. : 1., r = fract(aA.y * 2.);
      float ang = mix(-.25, 1.9, aA.z);
      vec3 c = vec3(side * (1.1 + r * 3.2) * cos(ang * .6), .25 + sin(max(ang, 0.)) * (1. + r * 2.2), mix(-5., L - 5., t));
      float len = (1.2 + aA.w * 2.2) * (.5 + uK * .7);
      c.z += position.x * len;
      vec4 w = modelMatrix * vec4(c, 1.);
      vec3 fw = normalize(mat3(modelMatrix) * vec3(0, 0, 1)), V = normalize(cameraPosition - w.xyz);
      float taper = sin(position.x * 3.1416);
      w.xyz += normalize(cross(V, fw) + 1e-4) * position.y * .022 * taper;
      vA = taper * sin(t * 3.1416) * uK * smoothstep(1., 3., distance(w.xyz, cameraPosition));
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
    fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(vec3(1.15, 1.2, 1.25), vA * .5); }',
  }));
  m.frustumCulled = false; m.renderOrder = 6; m.userData.noReflect = true; m.rotation.order = 'YXZ';
  return { m, u };
}

// ---------------------------------------------------------------- controller
export function installRide(ctx) {
  const { A } = ctx;
  const bike = new THREE.Group(); bike.name = 'player-bike'; bike.rotation.order = 'YXZ'; bike.visible = false;
  const body = new THREE.Group(); bike.add(body);
  body.add(part((K) => bikeFrame(K, 0xe8402e)));
  const wheels = [BIKE.rear, BIKE.front].map((z) => { const w = part((K) => bikeWheel(K)); w.position.set(0, BIKE.r, z); body.add(w); return w; });
  const cr = part(crank); cr.position.set(...BIKE.crank); body.add(cr);
  const fx = streaks(); fx.m.visible = false;
  A.scene.add(bike, fx.m);

  const S = { on: false, show: 0, phase: 0.6, pedal: 0, fast: 0, lean: 0, turn: 0, pitch: 0, bob: 0, yaw: 0, x: 1e9, z: 1e9, wind: 0 };
  ctx.on('ride', (on) => { S.on = !!on; });
  const off = new THREE.Vector3();
  let posed = null;
  const release = () => { if (posed) { posed.bones.root.position.set(0, 0, 0); posed.bones.root.quaternion.identity(); posed = null; } };

  A.updaters.push((dt, t) => {
    const P = G.player, h = P?.h;
    if (!h || G.area !== A) return;
    // the story only reports changes, so catch up after a jump across the map
    if (Math.hypot(P.x - S.x, P.z - S.z) > 6) { S.on = !!riding(P.x, P.z); S.yaw = h.obj.rotation.y; S.show = S.on ? 1 : 0; S.wind = 0; }
    S.x = P.x; S.z = P.z;
    const gesture = h.playing && !['nod', 'shake', 'talk', 'look'].includes(h.playing);
    const want = S.on && G.mode === 'play' && h.obj.visible && h.obj.parent === A.scene && !G.campaign?.surfing && !(G.busy && gesture);
    S.show = want ? Math.min(1, S.show + dt * 5) : 0;
    bike.visible = want;
    if (!want) { fx.m.visible = false; S.wind = 0; release(); return; }

    const sp = Math.hypot(P.vx, P.vz), yaw = h.obj.rotation.y, dx = Math.sin(yaw), dz = Math.cos(yaw);
    const ground = A.ground(P.x, P.z), air = Math.max(0, h.obj.position.y - ground);
    const rate = dt > 0 ? clamp(angDiff(S.yaw, yaw) / dt, -6, 6) : 0; S.yaw = yaw;
    S.turn = damp(S.turn, clamp(rate / 3, -1, 1), 6, dt);
    S.lean = damp(S.lean, -clamp(rate * sp * 0.012, -0.28, 0.28), 7, dt);
    const g = (A.ground(P.x + dx * 0.6, P.z + dz * 0.6) - A.ground(P.x - dx * 0.6, P.z - dz * 0.6)) / 1.2;
    S.pitch = damp(S.pitch, clamp(-Math.atan(g), -0.35, 0.35) - (air > 0.05 ? 0.12 : 0), 12, dt);
    S.fast = damp(S.fast, smooth(6, 16, sp), 4, dt);
    S.pedal = damp(S.pedal, smooth(0.5, 3, sp) * (air > 0.05 ? 0 : 1), 6, dt);
    S.bob = Math.sin(t * 22) * 0.004 * S.fast;
    for (const w of wheels) w.rotation.x += (sp * dt) / BIKE.r;
    S.phase += Math.min(sp * 1.1, 11) * S.pedal * dt;
    // settle with the pedals level when coasting to a halt
    if (S.pedal < 0.3) S.phase = damp(S.phase, Math.round((S.phase - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2, 4, dt); cr.rotation.x = S.phase;

    const pop = S.show < 1 ? 0.4 + 0.6 * (1 - (1 - S.show) ** 3) + Math.sin(S.show * Math.PI) * 0.12 : 1;
    bike.position.set(P.x, ground + air + 0.05, P.z); bike.rotation.set(S.pitch, yaw, S.lean); bike.scale.setScalar(pop);

    // seat the rider; the root bone carries the tilt so the body's own transform stays untouched
    if (h.bones?.hips && h.bones.thighL) {
      seat(h, S);
      const k = h.look?.scale || 1, root = h.bones.root;
      _e.set(S.pitch, 0, S.lean, 'YXZ'); root.quaternion.setFromEuler(_e);
      root.position.copy(off.set(0, 0.05 / k, 0));
      posed = h;
    } else h.obj.position.y += 0.3;

    S.wind = damp(S.wind, smooth(6, 13, sp), 3, dt);
    fx.m.visible = S.wind > 0.02;
    if (fx.m.visible) { fx.u.uK.value = S.wind; fx.u.uRun.value += sp * dt * 1.6; fx.m.position.copy(bike.position); fx.m.rotation.set(S.pitch, yaw, 0); }
  });

  // the animator never resets the root bone, so hand it back when the rider leaves
  {
    const obj = G.player?.h?.obj, gone = () => { bike.visible = false; S.x = 1e9; release(); };
    obj?.addEventListener('removed', gone);
    A.onRelease = () => obj?.removeEventListener('removed', gone);
  }
}
