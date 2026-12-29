import * as THREE from 'three';
import { clamp, damp, lerp, smooth, ease } from '../../../core.js';
import { QUALITY } from '../../shared.js';
import { Sculpt } from './sculpt.js';
import { makeSkin, makeOutline } from './skin.js';
import { NEUTRAL, CH, CLIPS, FAST, FIDGETS, BATTLE, WINDUP, STRIKE, sample, expand } from './clips.js';

function parse(buf) {
  const hl = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const n = meta.nv; let o = 4 + hl;
  const take = (T, len) => { const a = new T(buf, o, len); o += len * T.BYTES_PER_ELEMENT; return a; };
  const P = take(Int16Array, n * 3 + (n & 1)), N = take(Int8Array, n * 4), A = take(Uint8Array, n * 4), SI = take(Uint8Array, n * 4), SW = take(Uint8Array, n * 4), C = take(Uint8Array, n * meta.nl), I = take(Uint16Array, meta.ni);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), p0 = new Uint8Array(n * 4).fill(255), p1 = new Uint8Array(n * 4).fill(255);
  for (let i = 0; i < n * 3; i++) pos[i] = (P[i] / 32767) * meta.q;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) nor[i * 3 + k] = N[i * 4 + k] / 127;
    for (let k = 0; k < meta.nl; k++) (k < 4 ? p0 : p1)[i * 4 + (k & 3)] = C[i * meta.nl + k];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aAux', new THREE.BufferAttribute(A, 4, true)); geo.setAttribute('aP0', new THREE.BufferAttribute(p0, 4, true)); geo.setAttribute('aP1', new THREE.BufferAttribute(p1, 4, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4, true));
  geo.setIndex(new THREE.BufferAttribute(I, 1)); geo.computeBoundingBox(); geo.computeBoundingSphere();
  return { meta, geo };
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _g = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _hq = new THREE.Quaternion(), _m = new THREE.Matrix4(), _col = new THREE.Color();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
function frameQ(out, dir, pole) { Y.copy(dir).normalize(); X.crossVectors(Y, pole); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, Y); return out.setFromRotationMatrix(_m.makeBasis(X, Y, Z)); }
class Spring { constructor(k = 120, c = 11) { this.x = 0; this.v = 0; this.k = k; this.c = c; } step(t, dt) { const n = Math.ceil(dt / 0.016), h = dt / Math.max(n, 1); for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

// Transform of `bone` relative to `top`.
function relTo(bone, top, pos, q) {
  pos.set(0, 0, 0); q.identity();
  for (let b = bone; b && b !== top; b = b.parent) { pos.applyQuaternion(b.quaternion).add(b.position); q.premultiply(b.quaternion); }
}
function solveLeg(L, top, target) {
  const { up, lo, ft, l1, l2 } = L;
  relTo(up.parent, top, _g, _hq);
  const H = _a.copy(up.position).applyQuaternion(_hq).add(_g), D = _b.subVectors(target, H); let d = D.length();
  if (d < 1e-5) return; D.divideScalar(d); d = clamp(d, Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.999);
  const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
  const P = _c.copy(L.pole).addScaledVector(D, -L.pole.dot(D)).normalize();
  const K = _d.copy(H).addScaledVector(D, al).addScaledVector(P, hg), A = _e.copy(H).addScaledVector(D, d);
  frameQ(_q, _g.subVectors(K, H), L.pole).multiply(L.i1);
  up.quaternion.copy(_q2.copy(_hq).invert()).multiply(_q);
  frameQ(_q3, _g.subVectors(A, K), L.pole).multiply(L.i2);
  lo.quaternion.copy(_q2.copy(_q).invert()).multiply(_q3);
  ft.quaternion.copy(_q3).invert();
}

/** Define a kit creature. Returns the module object the registry expects. */
export function creature(def) {
  let S = null, asset = null, pending = null;
  const sculpt = () => { if (!S) { S = new Sculpt(def); def.build(S); } return S; };
  const load = () => (pending ||= fetch(import.meta.env.BASE_URL + `hd/creatures/${def.id}.bin`)
    .then((r) => { if (!r.ok) throw new Error(def.id + ' asset ' + r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); })
    .then((b) => { sculpt(); asset = parse(b); prep(def); })
    .catch((e) => { pending = null; throw e; }));
  return { def, sculpt, preload: load, make: (shiny) => (asset ? make(def, S, asset, shiny) : null) };
}
function prep(def) {
  if (def._p) return; const A = def.anim || {};
  def._p = { clips: { ...CLIPS, ...(A.clips || {}) }, fast: { ...FAST, ...(A.fast || {}) }, fidgets: A.fidgets || FIDGETS, idle: expand(A.idle || {}), battle: { ...BATTLE, ...expand(A.battle || {}) }, windup: { ...WINDUP, ...expand(A.windup || {}) }, strike: { ...STRIKE, ...expand(A.strike || {}) } };
  for (const k in A.clips || {}) if (FAST[k] && !A.fast?.[k]) delete def._p.fast[k];
}

let count = 0;
function make(def, S, { meta, geo }, shiny) {
  const A = def.anim || {}, R = def._p, size = def.size || 1, amp = A.amp ?? 1, plan = A.plan || 'biped';
  const obj = new THREE.Group(), body = new THREE.Group(), pivot = new THREE.Group(); obj.name = def.id; obj.add(body); body.add(pivot); pivot.rotation.order = 'YXZ';
  const bones = [], B = {};
  for (const [n, par, p] of meta.bones) {
    const b = new THREE.Bone(); b.name = n; b.userData.bind = new THREE.Vector3(...p);
    if (par >= 0) { bones[par].add(b); b.position.copy(b.userData.bind).sub(bones[par].userData.bind); } else b.position.copy(b.userData.bind);
    b.userData.rest = b.position.clone(); b.rotation.order = 'YXZ'; bones.push(b); B[n] = b;
  }
  bones[0].updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones), mat = makeSkin(def, S, meta.nl, shiny), u = mat.userData.u;
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.add(bones[0]); mesh.bind(skel, new THREE.Matrix4()); mesh.castShadow = true;
  mesh.boundingBox = geo.boundingBox.clone(); mesh.boundingSphere = geo.boundingSphere.clone(); mesh.boundingSphere.radius *= 1.6; pivot.add(mesh);
  let line = null;
  if (!QUALITY.low && def.outline !== false) { line = new THREE.SkinnedMesh(geo, makeOutline(def, shiny)); line.bind(skel, mesh.bindMatrix); line.boundingBox = mesh.boundingBox; line.boundingSphere = mesh.boundingSphere; line.raycast = () => {}; pivot.add(line); }

  const hips = B.hips || bones[1] || bones[0];
  const spine = ['spine', 'chest', 'neck'].map((n) => B[n]).filter(Boolean), head = B.head, jaw = B.jaw;
  const legs = [], arms = [], wings = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) {
    for (const [pre, hind] of [['', false], ['hind', true]]) {
      const nm = (n) => B[(pre ? pre + n[0].toUpperCase() + n.slice(1) : n) + s], up = nm('leg'), lo = nm('shin'), ft = nm('foot');
      if (!up) continue;
      const L = { up, lo, ft, s, sg, hind };
      if (lo && ft) {
        const h = up.userData.bind, k = lo.userData.bind, a = ft.userData.bind;
        const mid = h.clone().lerp(a, 0.5), bendDir = k.clone().sub(mid);
        L.pole = (A.pole ? new THREE.Vector3(...(hind && A.hindPole ? A.hindPole : A.pole)).setX((hind && A.hindPole ? A.hindPole : A.pole)[0] * sg) : bendDir.length() > 0.004 ? bendDir : new THREE.Vector3(0, 0, hind ? -1 : 1)).normalize();
        Object.assign(L, { l1: h.distanceTo(k), l2: k.distanceTo(a), i1: frameQ(new THREE.Quaternion(), _a.subVectors(k, h), L.pole).invert(), i2: frameQ(new THREE.Quaternion(), _a.subVectors(a, k), L.pole).invert() });
      }
      legs.push(L);
    }
    if (B['arm' + s]) arms.push({ up: B['arm' + s], lo: B['fore' + s], hand: B['hand' + s], s, sg });
    if (B['wing' + s]) wings.push({ up: B['wing' + s], lo: B['wingTip' + s], s, sg });
  }
  const chains = Object.values(S.chains).map((c, i) => ({ ...c, b: c.bones.map((n) => B[n]), sg: c.tip[0] < -0.01 ? -1 : 1, i, sy: new Spring(110 * c.stiff, 8), sp: new Spring(110 * c.stiff, 8) }));

  let t = (count++ * 1.618) % 10 + Math.random() * 3, gait = 0, mv = 0, bat = 0, lng = 0, lookY = 0, lookP = 0, started = false;
  let blinkT = 1 + Math.random() * 3, blinkP = -1, glanceT = 2, glance = 0, glanceC = 0, cur = null, fade = 1, fadeDur = 0.1, fidT = 5 + Math.random() * 6, lastCharge = -9, wagPh = 0, flapPh = Math.random() * 6;
  const P = { ...NEUTRAL }, C = { ...NEUTRAL }, from = { ...NEUTRAL }, o = { ...NEUTRAL }, prev = new THREE.Vector3(), headS = new Spring(150, 11);
  const add = (src, w) => { if (w > 0) for (const k in src) P[k] += (src[k] - NEUTRAL[k]) * w; };
  const snap = (d) => { Object.assign(from, o); fade = 0; fadeDur = d; };
  const box = geo.boundingBox, H = def.height || box.max.y, hover = def.hover || 0;
  const mouthBone = B[def.mouthBone] || head || hips, mouthAt = new THREE.Vector3(...(def.mouthAt || S.face.mouth?.at || [0, H * 0.6, box.max.z])).sub(mouthBone.userData.bind);
  const fall = A.fall || (plan === 'biped' ? 'back' : plan === 'flyer' || plan === 'float' ? 'drop' : 'slump');
  const ctx = { B, bones, o, u, t: 0, dt: 0, mv: 0, bat: 0, gait: 0, clip: null, k: 0, shiny, mesh, pivot };
  const extra = def.attach ? def.attach(ctx) : null;
  const tgt = new THREE.Vector3();

  function apply(dt) {
    const sh = o.shake * 0.006, dn = clamp(o.down, 0, 1.1);
    for (const b of bones) { b.position.copy(b.userData.rest); b.rotation.set(0, 0, 0); b.scale.set(1, 1, 1); }
    let y = o.y * amp + hover * (1 - dn), z = o.z * amp, tilt = o.tilt, roll = o.roll;
    if (fall === 'back') { tilt -= dn * 1.35; y += dn * (A.fallY ?? 0.12); z += dn * 0.3; }
    else if (fall === 'front') { tilt += dn * 1.35; y += dn * (A.fallY ?? 0.12); z -= dn * 0.3; }
    else if (fall === 'side') { roll += dn * 1.3; y += dn * (A.fallY ?? 0.15); }
    else if (fall === 'drop') { roll += dn * (A.fallRoll ?? 0.5); tilt += dn * 0.2; y += dn * (A.fallY ?? 0); }
    pivot.position.set(o.x * amp + Math.sin(t * 71) * sh, y + Math.sin(t * 83) * sh * 0.5, z);
    pivot.rotation.set(tilt, o.spin, roll);
    const sq = clamp(o.sq, -0.3, 0.35) * (A.squash ?? 0.8); pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);

    const k = A.reach ?? 1, slump = fall === 'slump' ? dn : 0;
    hips.position.x += o.hx * k; hips.position.y += o.hy * k - slump * (A.slump ?? 0.08); hips.position.z += o.hz * k;
    const bodyLean = spine.length ? 0.3 : 0.8;
    hips.rotation.set(o.lean * bodyLean * amp, o.twist * 0.3, o.side * 0.4 + slump * 0.15);
    for (const b of spine) { b.rotation.x += (o.lean * 0.8 * amp) / spine.length; b.rotation.y += (o.twist * 0.7) / spine.length; b.rotation.z += (o.side * 0.6) / spine.length; }
    if (o.puff) (B.chest || hips).scale.setScalar(1 + o.puff * 0.06);
    if (head && head !== hips) { const hk = A.headAmp ?? 1; head.rotation.set(o.hp * hk + headS.x, o.hyaw * hk, o.hr * hk); if (o.puff && B.chest) head.scale.setScalar(1 / (1 + o.puff * 0.06)); }
    else if (!head) { hips.rotation.y += o.hyaw * 0.5; hips.rotation.x += o.hp * 0.4; hips.rotation.z += o.hr * 0.5; }
    if (jaw) jaw.rotation.x = clamp(o.mouth + o.jaw, 0, 1.3) * (A.jaw ?? 0.45);

    const ak = A.armAmp ?? 1;
    for (const a of arms) {
      const up = o['up' + a.s] * ak, fw = o['fw' + a.s] * ak;
      a.up.rotation.order = 'ZXY'; a.up.rotation.set(-fw, 0, a.sg * up);
      if (a.lo) { a.lo.rotation.order = 'YXZ'; a.lo.rotation.set(-o.bend * 0.6 * ak, -a.sg * o.bend * 0.6 * ak, 0); }
    }
    const fl = Math.sin(flapPh) * ((A.flap ?? 0.5) * (0.25 + 0.75 * Math.max(hover ? 1 : 0, mv, o.beat))) * (1 - dn);
    for (const w of wings) {
      const r = o.flap + fl; w.up.rotation.order = 'YZX'; w.up.rotation.set(0, w.sg * o.fold * 0.9, w.sg * r);
      if (w.lo) { w.lo.rotation.order = 'YZX'; w.lo.rotation.set(0, w.sg * o.fold * 0.8, w.sg * (Math.sin(flapPh - 0.9) * (A.flap ?? 0.5) * 0.5 * (hover || mv > 0.1 || o.beat > 0.1 ? 1 : 0.2) * (1 - dn))); }
    }
    for (const c of chains) {
      const n = c.b.length;
      for (let i = 0; i < n; i++) {
        const f = (i + 1) / n, a = c.amp, b = c.b[i], w = Math.sin(wagPh - i * 0.7 + c.phase);
        if (c.kind === 'tail') { b.rotation.set((o.tLift * 0.5 * a) / Math.sqrt(n) + c.sp.x / n + Math.sin(wagPh * 0.5 - i * 0.6) * 0.03 * a, ((o.tCurl * 0.9 + w * (0.12 + 0.3 * o.wag) * (0.5 + f)) * a * 2) / Math.max(n, 2) * 0.8 + c.sy.x / n, 0); }
        else if (c.kind === 'ear') { b.rotation.set((-o.ear * 0.6 * a) / n + c.sp.x, 0, (c.sg * (o.ear * 0.3 - 0.1) * a) / n + c.sy.x + Math.sin(t * 2 + c.i) * 0.02); }
        else if (c.kind === 'neck') { b.rotation.set((o.lean * 0.8 + o.hp * 0.5 + dn * (A.neckDrop ?? 0.8)) * a / n, (o.hyaw * 0.8 + o.twist * 0.5 + Math.sin(t * 1.3 - i * 0.5) * 0.15) * a / n, (o.side * a) / n); }
        else if (c.kind === 'spine') { b.rotation.set(((o.lean * 0.6 + o.hp * 0.3) * a) / n + Math.sin(gait - i) * 0.06 * mv, (Math.sin(wagPh - i * 0.8) * (0.15 + 0.5 * mv + 0.3 * o.wag) * a * 2) / n + (o.twist * a) / n, 0); }
        else if (c.kind === 'tentacle') { b.rotation.set(Math.sin(t * 3 + c.i * 1.7 - i) * 0.18 * a + (o.aux * 0.4) / n, 0, Math.cos(t * 2.6 + c.i * 1.3 - i) * 0.18 * a); }
        else if (c.kind === 'dangle') { b.rotation.set(c.sp.x * a + Math.sin(t * 2.2 + c.i - i * 0.7) * 0.05 * a + (o.aux * 0.3) / n, c.sy.x * a, Math.cos(t * 1.9 + c.i) * 0.04 * a); }
      }
    }
    if (A.pose) A.pose(ctx);
    for (const L of legs) {
      const fz = (L.hind ? o.bz : o['fz' + L.s]) * k + (L.hind ? ctx['gz' + L.s + 'h'] || 0 : 0), fy = (L.hind ? o.by + (ctx['gy' + L.s + 'h'] || 0) : o['fy' + L.s]) * k;
      if (L.i1) { tgt.copy(L.ft.userData.bind); tgt.x += L.sg * o.fx * k; tgt.y += Math.max(fy, -0.02); tgt.z += fz; solveLeg(L, bones[0], tgt); }
      else { L.up.rotation.x += -fz * 4; L.up.position.y += fy * 0.5; }
    }
    let bl = blinkP >= 0 ? Math.sin(Math.min(1, blinkP) * Math.PI) : 0;
    u.uEye.value.set(clamp(Math.max(o.blink, bl), 0, 1), clamp(o.angry, 0, 1), clamp(o.happy, 0, 1), clamp(o.hurt, 0, 1));
    u.uEye2.value.set(clamp(lookY * 2 + glanceC, -1, 1), clamp(-lookP * 2, -1, 1), clamp(o.wide, 0, 1), 1 - clamp(o.angry, 0, 1) * 0.12);
    u.uFace.value.set(clamp(o.mouth, 0, 1.3), clamp(o.blush, 0, 1), Math.max(0, o.glow), t);
    extra?.update?.(dt, ctx);
  }

  function update(dt) {
    dt = clamp(dt || 0, 0, 0.1); t += dt;
    c.wobble = Math.max(0, (c.wobble || 0) - dt * 2);
    mv = damp(mv, clamp(c.move || 0, 0, 1), 10, dt);
    bat = started ? damp(bat, c.battle ? 1 : 0, 6, dt) : c.battle ? 1 : 0; if (dt > 0) started = true;
    lng = damp(lng, clamp(c.lunge || 0, -1, 1.4), 18, dt);
    Object.assign(P, NEUTRAL); add(R.idle, 1); add(R.battle, bat * (A.battleAmp ?? 1));
    ctx.gzLh = ctx.gzRh = ctx.gyLh = ctx.gyRh = 0;
    gait += dt * (A.cadence || 11) * (mv > 0.01 ? 0.6 + 0.4 * mv : 0);
    const idle = 1 - mv, br = Math.sin(t * (A.breath || 3)), en = A.energy ?? 1;
    P.hy += br * 0.006 * idle * en - Math.abs(Math.sin(t * 5)) * 0.015 * bat * idle * en; P.sq += br * 0.012 * en; P.lean += br * 0.02;
    P.upL += br * 0.05; P.upR += Math.sin(t * 3 + 0.6) * 0.05; P.hp += Math.sin(t * 1.7) * 0.03; P.hr += Math.sin(t * 1.1) * 0.04;
    if (hover) { P.y += Math.sin(t * (A.bobRate || 2.4)) * (A.bob ?? 0.05); P.roll += Math.sin(t * 1.3) * 0.03; }
    if (A.turn) P.spin += A.turn * bat;
    glanceT -= dt; if (glanceT < 0) { glanceT = 1.5 + Math.random() * 3; glance = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 1.2; }
    glanceC = damp(glanceC, glance * idle * (1 - bat * 0.7), 5, dt); if (!c.lookAt) P.hyaw += glanceC * 0.5;
    if (mv > 0.001) {
      const s = Math.sin(gait), co = Math.cos(gait), m = mv, st = A.stride ?? 0.1, lift = A.lift ?? 0.06;
      if (plan === 'hopper') { const h = Math.abs(s); P.y += h * (A.hop ?? 0.14) * m; P.sq += (0.12 - h * 0.22) * m; P.lean += 0.2 * m; P.upL += h * 0.5 * m; P.upR += h * 0.5 * m; P.ear -= h * 0.5 * m; }
      else if (plan === 'flyer' || plan === 'float' || plan === 'serpent') { P.lean += (plan === 'serpent' ? 0.1 : 0.3) * m; P.tilt += plan === 'serpent' ? 0 : 0.15 * m; P.beat += m; }
      else {
        P.fzL += s * st * m; P.fzR -= s * st * m; P.fyL += Math.max(0, co) * lift * m; P.fyR += Math.max(0, -co) * lift * m;
        ctx.gzLh = -s * st * m; ctx.gzRh = s * st * m; ctx.gyLh = Math.max(0, -co) * lift * m; ctx.gyRh = Math.max(0, co) * lift * m;
        P.hy += (-0.02 + Math.abs(co) * 0.03) * m; P.lean += (plan === 'quad' ? 0.08 : 0.25) * m; P.hp -= 0.15 * m;
        P.twist += s * 0.25 * m; P.side += co * (A.waddle ?? 0.07) * m; P.fwL -= s * 0.7 * m; P.fwR += s * 0.7 * m; P.bend += 0.4 * m;
      }
      P.wag += 0.6 * m; P.mouth += 0.2 * m; P.tLift += 0.1 * m;
    }
    const cw = cur && !cur.fid ? 1 : 0;
    if (!cur && !c.battle && mv < 0.05 && R.fidgets.length && (fidT -= dt) < 0) { const cl = R.fidgets[Math.floor(Math.random() * R.fidgets.length)]; cur = { name: 'fidget', clip: cl, t: 0, dur: cl.dur, amp: 1, fid: true }; fidT = 6 + Math.random() * 7; }
    else if (cur?.fid && (c.battle || mv > 0.3 || c.wobble > 0.1)) { snap(0.2); cur = null; }
    if (lng < 0) add(R.windup, -lng * (1 - cw * 0.7)); else add(R.strike, Math.min(lng, 1.2) * 0.85 * (1 - cw * 0.7));
    if (c.wobble > 0 && !(cur && (cur.name === 'hit' || cur.name === 'faint'))) { const w = c.wobble; P.roll += Math.sin(t * 38) * 0.06 * w; P.lean -= 0.15 * w; P.hurt = Math.max(P.hurt, w > 0.4 ? 1 : 0); P.mouth += 0.4 * w; }
    let act = 0;
    if (cur) {
      cur.t += dt / cur.dur; const k = Math.min(1, cur.t); sample(cur.clip, k, C);
      act = cur.clip.hold ? 1 : (cur.snap ? 1 : smooth(0, 0.08, k)) * (1 - smooth(0.85, 1, k));
      const w = act * cur.amp; for (const ch of CH) P[ch] = lerp(P[ch], C[ch] + (R.idle[ch] || 0) * (ch === 'spin' ? 1 : 0.6), w);
      if (hover) P.y += Math.sin(t * 2.4) * 0.03 * w;
      if (cur.amp < 1) P.hurt = Math.max(P.hurt, C.hurt * act);
      if (cur.t >= 1 && !cur.clip.hold) { if (cur.name === 'charge') lastCharge = t; cur = null; }
    }
    let ly = 0, lp = 0;
    if (c.lookAt && Number.isFinite(c.lookAt.x)) { _a.copy(c.lookAt); obj.worldToLocal(_a); _a.y -= H * 0.7; const d = Math.hypot(_a.x, _a.z); if (d > 1e-3) { ly = clamp(Math.atan2(_a.x, _a.z), -1.1, 1.1); lp = clamp(-Math.atan2(_a.y, d), -0.5, 0.5); } }
    lookY = damp(lookY, ly, 8, dt); lookP = damp(lookP, lp, 8, dt);
    const lw = cur?.clip.hold ? 0 : 1 - act * 0.6; P.hyaw += lookY * 0.75 * lw; P.twist += lookY * 0.25 * lw; P.hp += lookP * lw;
    if (fade < 1) { fade = Math.min(1, fade + dt / fadeDur); const w = ease.io(fade); for (const ch of CH) o[ch] = lerp(from[ch], P[ch], w); } else Object.assign(o, P);
    blinkT -= dt; if (blinkT < 0 && blinkP < 0) { blinkP = 0; blinkT = Math.random() < 0.2 ? 0.3 : 2 + Math.random() * 3.5; }
    if (blinkP >= 0) { blinkP += dt / 0.16; if (blinkP >= 1) blinkP = -1; }
    wagPh += dt * ((A.wagRate || 3) + o.wag * 4 + mv * 5); flapPh += dt * (A.flapRate || 9) * (1 + o.beat * 0.4);
    _a.set(o.hx + o.twist * 0.15 + o.x + o.spin * 0.2, o.y + o.hy - o.sq * 0.3, o.z + o.hz + o.lean * 0.1);
    if (dt > 0) {
      _b.subVectors(_a, prev).divideScalar(dt).clampLength(0, 4);
      headS.v += (_b.y * 0.5 - _b.z * 0.4) * dt * 10;
      for (const ch of chains) { ch.sy.v -= _b.x * dt * 14; ch.sp.v -= (_b.y + _b.z * 0.6) * dt * 14; }
    }
    prev.copy(_a); headS.x = clamp(headS.step(0, dt), -0.25, 0.25);
    for (const ch of chains) { ch.sy.x = clamp(ch.sy.step(0, dt), -0.6, 0.6); ch.sp.x = clamp(ch.sp.step(0, dt), -0.6, 0.6); }
    Object.assign(ctx, { t, dt, mv, bat, gait, clip: cur?.name || null, k: cur ? Math.min(1, cur.t) : 0 });
    apply(dt);
  }

  obj.scale.setScalar(size);
  const rad = def.radius || Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.5;
  const c = {
    obj, body, height: (H + hover) * size, radius: rad * size, float: !!hover, move: 0, lunge: 0, wobble: 0, scale: size,
    center: ((def.center ?? (box.min.y + box.max.y) / 2) + hover) * size, zoff: ((box.min.z + box.max.z) / 2) * size,
    hd: true, battle: false, lookAt: null, update,
    play(name, opts) {
      let cl = Object.prototype.hasOwnProperty.call(R.clips, name) ? R.clips[name] : null;
      if (!cl || (cur?.name === 'faint' && name === 'hit')) return 0;
      opts = opts || {};
      const dur = opts.dur > 0 && Number.isFinite(+opts.dur) ? clamp(+opts.dur, 0.05, 20) : cl.dur;
      const a = cl.scaled ? lerp(0.55, 1.15, clamp(Number.isFinite(opts.power) ? opts.power : 0.6, 0, 1)) : 1;
      const primed = cur?.name === 'charge' || t - lastCharge < 0.6 || c.lunge < -0.2 || lng < -0.2;
      const fast = !!R.fast[name] && (opts.windup === undefined ? primed : !opts.windup); if (fast) cl = R.fast[name];
      const sn = fast || name === 'hit' || name === 'intro'; snap(name === 'intro' ? 0.001 : sn ? 0.05 : 0.1);
      cur = { name, clip: cl, t: 0, dur, amp: a, snap: sn };
      if (name === 'intro') { fade = 1; update(0); }
      return dur;
    },
    mouth(target = new THREE.Vector3()) { obj.updateMatrixWorld(true); return target.copy(mouthAt).applyMatrix4(mouthBone.matrixWorld); },
    flash(col = 0xffffff, v = 0) { const a = v > 0 ? v : 0; if (a > 0) { _col.set(col); u.uFlash.value.set(_col.r, _col.g, _col.b, a); } else u.uFlash.value.w = 0; if (line) line.visible = a <= 1.5; extra?.flash?.(col, a); },
    dispose() { obj.removeFromParent(); mat.dispose(); skel.dispose(); extra?.dispose?.(); },
  };
  ctx.c = c; update(0);
  return c;
}
