import * as THREE from 'three';
import { G } from '../../../../../state.js';
import { clamp, smooth, damp, clock, rng } from '../../../../../core.js';
import { seg, PI } from '../../../../../hd/rooms/civic/kit.js';
import { beam, wave, setA } from '../../../../../hd/rooms/civic/fx.js';
import { CANS, BARRIER } from '../../layout/gym.js';
import { GKit, M, C, canMat, live, chan } from './mat.js';
import { bolt } from './props.js';
import { field, sparks } from './fx.js';

// The fifteen cans, the two lock lamps and the electric barrier.
// Channels: 1 first lamp, 2 second lamp, 3 barrier power, 4 conduit to lamp 1, 5 conduit to lamp 2.

export const CH = { lamp1: 1, lamp2: 2, power: 3, line1: 4, line2: 5, pass: 6 };
const CAN_H = 1.05;
const LIT = 0x60f0a0, ZAP = 0xff5a30, FIELD_COL = 0xffc23a;

export const isOpen = () => !!(G.S?.flags?.b_verm_barrier || G.S?.flags?.surge);

function canBody() {
  const K = new GKit(3), N = seg(36, 18), ribs = 12, rows = [[0.36, 0.0, 0.6], [0.37, 0.06, 0.75], [0.375, 0.14], [0.4, 0.5], [0.425, 0.9], [0.43, 0.98]];
  const tin = 0x8794a8;
  K.s(tin, M.metal);
  // corrugated wall
  const base = K.n, per = N / ribs;
  rows.forEach(([r, y, k = 1], i) => {
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * PI * 2, w = Math.cos(a * ribs), amp = i > 1 && i < 5 ? 0.018 : 0, rr = r + w * amp, tw = -Math.sin(a * ribs) * (amp ? 0.5 : 0);
      const c = Math.cos(a), s = Math.sin(a);
      K.v(c * rr, y, s * rr, c - s * tw, -0.05, s + c * tw, j / per, y, k * (amp ? 0.8 + w * 0.25 : 1));
    }
  });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < N; j++) { const a = base + i * (N + 1) + j; K.quad(a, a + 1, a + N + 2, a + N + 1); }
  const R = seg(24, 14);
  K.s(0x4e5a70, M.metal);
  for (const [y, r] of [[0.16, 0.385], [0.86, 0.43]]) K.lathe(0, y, 0, [[r - 0.01, -0.04, 0.7], [r + 0.025, -0.02], [r + 0.025, 0.02], [r - 0.005, 0.04, 0.8]], R);
  K.lathe(0, 0, 0, [[0.385, 0, 0.6], [0.39, 0.07], [0.36, 0.09]], R);
  K.s(0xa0acc0, M.metal); K.lathe(0, 0.97, 0, [[0.43, 0], [0.465, 0.02], [0.465, 0.07], [0.42, 0.08], [0.41, 0.0, 0.5]], R);
  // inside
  K.s(0x3a404c, M.matte); K.lathe(0, 0.7, 0, [[0.42, 0.3, 0.6], [0.39, 0, 0.3], [0, 0, 0.3]], R);
  // rubbish
  const junk = [[0.12, 0.1, 0xe8e0cc], [-0.15, 0.05, 0xc8b088], [0.0, -0.16, 0x8aa0c0], [-0.05, 0.2, 0xd8d0c0], [0.2, -0.1, 0x9ab070]];
  for (const [x, z, c] of junk) { K.s(c, M.matte); K.ball(x, 0.8, z, 0.13, 0.1, 0.12, 6, 4, { wob: 0.3 }); }
  // the hidden switch, glowing when found
  K.s(0x404858, M.chan); K.lathe(0, 0.74, 0, [[0.395, 0], [0, 0.02]], R); K.box(0, 0.9, 0, 0.16, 0.2, 0.16, { b: 0.03 });
  K.s(0x3c4658, M.chan); K.lathe(0, 0.6, 0, [[0.418, 0], [0.43, 0.03], [0.437, 0.13], [0.428, 0.16]], R);
  K.lathe(0, 0.955, 0, [[0.44, 0], [0.47, 0.0], [0.47, 0.015]], R);
  // handles
  K.s(0x6a7488, M.metal);
  for (const s of [-1, 1]) K.tube([[s * 0.42, 0.8, -0.1], [s * 0.52, 0.8, -0.09], [s * 0.53, 0.76, 0], [s * 0.52, 0.8, 0.09], [s * 0.42, 0.8, 0.1]], 0.022, 5);
  // stencil plate
  K.s(C.yellow, M.paint); K.push(0, 0.4, 0.405, 0, 0.06); K.disc(0, 0, 0, 0.16, 0.02, 14, { b: 0.005 });
  K.s(C.ink, M.matte); bolt(K, 0, 0, 0.02, 0.13, 0.01, { b: 0 }); K.pop();
  return K.geometry();
}
function canLid() {
  const K = new GKit(4), R = seg(24, 14);
  K.s(0x8e9aae, M.metal);
  K.lathe(0, 0, 0, [[0, 0.02, 0.5], [0.47, 0, 0.6], [0.49, 0.01], [0.49, 0.06], [0.45, 0.08], [0.4, 0.1], [0.36, 0.1, 0.8], [0.34, 0.13], [0.24, 0.15], [0.21, 0.15, 0.8], [0.19, 0.18], [0, 0.2]], R);
  K.s(0x6a7488, M.metal); K.tube([[-0.12, 0.18, 0], [-0.1, 0.27, 0], [0.1, 0.27, 0], [0.12, 0.18, 0]], 0.025, 6);
  K.s(0x3c4658, M.chan); K.lathe(0, 0.098, 0, [[0.4, 0], [0.365, 0.012]], R);
  return K.geometry();
}

function instanced(geo, mat) {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(CANS.length * 4), 4); a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aI', a);
  const m = new THREE.InstancedMesh(geo, mat, CANS.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return m;
}

export function createPuzzle(A, D, u, root, lampAt) {
  // The stock block view vanishes the moment the block opens, so the barrier is drawn here.
  for (const b of D.blocks) if (b.id === 'verm_barrier') b.model = () => new THREE.Group();

  const mat = canMat(u), body = instanced(canBody(), mat), lid = instanced(canLid(), mat);
  root.add(body, lid);
  const R = rng(15);
  const cans = CANS.map(([x, z]) => ({ x, z, ry: (R() - 0.5) * 0.9, t: 9, lift: 0, lit: 0, on: 0, zap: 0, col: new THREE.Color(LIT) }));

  const fz = field(BARRIER.hw * 2, 3.0); fz.position.set(0, 0, BARRIER.z); fz.material.uniforms.uC.value.set(FIELD_COL); root.add(fz);
  const sp = sparks(110), sp2 = sparks(70); root.add(sp.object, sp2.object);
  const cols = [0, 1].map(() => { const b = beam(0.42, 0.6, 3.2, LIT); setA(b, 0); root.add(b); return b; });
  const ring = wave(LIT); setA(ring, 0); root.add(ring);
  const lampGlow = lampAt.map((p) => { const w = wave(LIT, true); w.rotation.x = PI / 2 - 0.45; w.position.set(p[0], p[1] + 0.2, p[2] + 0.6); w.scale.setScalar(1.6); setA(w, 0); root.add(w); return w; });

  const S = { lamps: [0, 0], glow: [0, 0], open: false, seen: false, k: 1, t: 9, alarm: 0, excite: 0, hit: 0, ringT: 9, found: [], phase: 0 };

  const snap = () => {
    const o = isOpen();
    Object.assign(S, { open: o, seen: o, k: o ? 0 : 1, t: 9, alarm: 0, excite: 0, hit: 0, ringT: 9, found: [] });
    S.lamps = [o ? 1 : 0, o ? 1 : 0]; S.glow = [...S.lamps];
    for (const c of cans) Object.assign(c, { t: 9, lift: 0, lit: 0, on: 0, zap: 0 });
    sp.object.visible = sp2.object.visible = false;
    update(0, clock.t);
  };
  const powerDown = () => {
    if (S.open) return;
    S.open = true; S.t = 0; S.lamps = [1, 1]; S.excite = 1; S.hit = 1;
    if (clock.skip) { S.k = 0; S.t = 9; S.excite = S.hit = 0; S.glow = [1, 1]; }
  };
  const find = (i) => {
    const c = cans[i]; if (!c) return;
    c.on = 1; c.zap = 0; c.col.set(LIT); c.t = Math.min(c.t, 0.05);
    if (!S.found.includes(i)) S.found.push(i);
    const b = cols[Math.min(1, S.found.indexOf(i))]; b.position.set(c.x, 0.9, c.z);
    pulse(c, LIT); sp.fire(c.x, 1.1, c.z, 0x80ffb0);
  };
  const pulse = (c, col) => { ring.position.set(c.x, 0.05, c.z); ring.material.uniforms.uCol.value.set(col); S.ringT = 0; };

  A.arrive = snap;
  A.onEvent = (name, arg) => {
    const i = Number(arg?.i ?? arg?.index ?? arg), c = Number.isInteger(i) ? cans[i] : undefined;
    if (name === 'search') { if (c) c.t = 0; }
    else if (name === 'lock1') { if (S.open) return; S.lamps = [1, 0]; S.found = []; for (const q of cans) q.on = 0; find(i); S.excite = 0.5; S.hit = 0.6; }
    else if (name === 'reset') {
      if (S.open) return;
      S.lamps = [0, 0]; S.found = []; S.alarm = 1; S.hit = 1;
      for (const q of cans) { if (q.on) q.t = 0.1; q.on = 0; }
      if (c) { c.t = 0; c.zap = 1; c.col.set(ZAP); pulse(c, ZAP); sp.fire(c.x, 1.1, c.z, 0xffa040); }
      sp2.fire(lampAt[0][0], lampAt[0][1], lampAt[0][2] + 0.3, 0xffc060);
    } else if (name === 'open') {
      // the story may set the flag before or after this event
      if (c && !c.on) find(i);
      powerDown();
      if (isOpen()) S.seen = true;
    }
  };

  const m4 = new THREE.Matrix4(), l4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let dirty = true;

  function update(dt, t) {
    // follow the save
    const saved = isOpen();
    if (saved && !S.open) { S.seen = true; powerDown(); }
    else if (saved) S.seen = true;
    else if (S.open && S.seen) return snap();

    S.t += dt; S.ringT += dt;
    if (S.open) {
      // a beat with both lamps lit, a stutter, then the field collapses
      const k = S.t - 0.7;
      S.k = k < 0 ? 1 : k < 0.5 ? (Math.sin(k * 60) > 0 ? 0.85 : 0.35) : clamp(1 - (k - 0.5) / 0.7, 0, 1);
      if (k >= 0.5 && k - dt < 0.5) sp2.fire(0, 1.5, BARRIER.z, 0xffd060, [6, 2.5, 0.3]);
      if (S.t > 3) S.k = 0;
    }
    S.alarm = Math.max(0, S.alarm - dt * 0.8); S.excite = Math.max(0, S.excite - dt * 0.45); S.hit = Math.max(0, S.hit - dt * 1.5);
    S.phase += dt * (1 + S.excite * 3);
    u.uPow.value.set(S.excite, S.phase, S.alarm * (0.5 + 0.5 * Math.sin(t * 22)) * 0.6, S.open ? 0.25 : 0);

    fz.visible = S.k > 0.001; fz.material.uniforms.uK.value = S.k; fz.material.uniforms.uHit.value = S.hit;
    fz.material.uniforms.uC.value.set(FIELD_COL).lerp(_red, S.alarm);
    chan(u, CH.power, 0xffffff, S.k > 0.3 ? 1 : 0);
    chan(u, CH.pass, LIT, (1 - S.k) * 1.2);
    for (let j = 0; j < 2; j++) {
      S.glow[j] = dt ? damp(S.glow[j], S.lamps[j], 10, dt) : S.lamps[j];
      const g = S.glow[j], flick = S.alarm > 0 && Math.sin(t * 40 + j) > 0 ? S.alarm : 0;
      const idle = 0.05 + 0.02 * Math.sin(t * 3 + j * 1.5);
      const v = u.uCh.value[CH.lamp1 + j];
      v.set(1.6 * idle * (1 - g) + 0.25 * g * 2.4 + flick * 2, 0.05 * idle * (1 - g) + 1.0 * g * 2.4 + flick * 0.3, 0.0 + 0.45 * g * 2.4);
      chan(u, CH.line1 + j, LIT, g * 1.3 + 0.04);
      lampGlow[j].material.uniforms.uCol.value.setRGB(1 - g * 0.7, 0.15 + g * 0.85, 0.08 + g * 0.4);
      setA(lampGlow[j], g * 0.7 + flick * 0.5);
    }
    const fl = 0.8 + 0.2 * Math.sin(t * 31) * Math.sin(t * 17);
    live(u, 0, 0, 1.6, BARRIER.z + 0.6, 9, S.alarm > 0.1 ? ZAP : FIELD_COL, S.k * 1.5 * fl + S.hit);

    // cans
    const any = dirty || dt === 0;
    cans.forEach((c, i) => {
      const moving = c.t < 1.6 || Math.abs(c.lit - c.on) > 0.002 || c.zap > 0 || c.on;
      if (!moving && !any) return;
      c.t += dt; c.zap = Math.max(0, c.zap - dt * 0.9);
      c.lit = dt ? damp(c.lit, c.on, 8, dt) : c.on; if (Math.abs(c.lit - c.on) < 0.003) c.lit = c.on;
      const a = clamp(1 - c.t / 0.9, 0, 1), sh = a * a;
      // lid pops up and clatters back; a found switch props it open
      const hop = c.t < 0.7 ? Math.sin((c.t / 0.7) * PI) * 0.75 : c.t < 1.0 ? Math.sin(((c.t - 0.7) / 0.3) * PI) * 0.12 : 0;
      e.set(Math.sin(c.t * 38) * 0.07 * sh, c.ry, Math.sin(c.t * 45 + 1) * 0.09 * sh); q.setFromEuler(e);
      p.set(c.x + Math.sin(c.t * 50) * 0.03 * sh, Math.abs(Math.sin(c.t * 20)) * 0.05 * sh, c.z);
      m4.compose(p, q, one); body.setMatrixAt(i, m4);
      const rest = c.lit;
      e.set(-0.7 * rest + Math.sin(c.t * 14) * 0.5 * sh, c.t < 1 ? c.t * 5 * (1 - c.t) * 2 : 0, 0.12 * rest + Math.cos(c.t * 11) * 0.3 * sh); q.setFromEuler(e);
      p.set(0.1 * rest, CAN_H + hop + 0.22 * rest, -0.3 * rest);
      l4.compose(p, q, one).premultiply(m4); lid.setMatrixAt(i, l4);
      const k = Math.max(c.lit * (1.3 + 0.3 * Math.sin(t * 5)), c.zap * (Math.sin(t * 50) > -0.3 ? 2.2 : 0.6));
      for (const m of [body, lid]) m.geometry.attributes.aI.setXYZW(i, c.col.r, c.col.g, c.col.b, k);
      c.dirty = true;
    });
    if (any || cans.some((c) => c.dirty)) {
      for (const m of [body, lid]) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aI.needsUpdate = true; }
      for (const c of cans) c.dirty = false;
      dirty = false;
    }
    cols.forEach((b, j) => { const c = cans[S.found[j]]; setA(b, c ? c.lit * (0.55 + 0.15 * Math.sin(t * 4 + j)) : 0); if (c) live(u, 1 + j, c.x, 1.6, c.z, 4.5, LIT, c.lit * 1.4); else live(u, 1 + j, 0, -50, 0, 1, 0, 0); });
    const zc = cans.find((c) => c.zap > 0);
    if (zc) live(u, 3, zc.x, 1.5, zc.z, 6, ZAP, zc.zap * 2.5); else live(u, 3, 0, -50, 0, 1, 0, 0);
    const rk = clamp(S.ringT / 0.8, 0, 1); ring.scale.setScalar(0.6 + rk * 2.6); setA(ring, (1 - rk) * 1.5 * smooth(0, 0.05, S.ringT + 0.01));
    sp.update(dt); sp2.update(dt);
  }
  snap();
  return { update, state: S };
}
const _red = new THREE.Color(ZAP);
