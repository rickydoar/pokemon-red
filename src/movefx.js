import * as THREE from 'three';
import { anim, wait, ease, rand, lerp, clock } from './core.js';
import { V3, rv, addMat } from './fx.js';
import { typeColor } from './data.js';
import { sfx } from './audio.js';
import { vegLib } from './env.js';
import { flashScreen } from './ui.js';
import { playHDMove } from './hd/vfx/index.js';
import { RARE_FX } from './rare/look.js';

// Per-type look: secondary colour, particle style and sound.
const T = {
  normal: { c2: 0xffffff, snd: 'whoosh' }, fire: { c2: 0xffd040, c3: 0xc02008, style: 'fire', snd: 'fire' },
  water: { c2: 0xa8e4ff, style: 'water', snd: 'water' }, electric: { c2: 0xfff6b0, style: 'zap', snd: 'electric' },
  grass: { c2: 0xc8f060, style: 'leaf', snd: 'grass' }, fighting: { c2: 0xffb060, style: 'hit', snd: 'whoosh' },
  poison: { c2: 0x60e080, style: 'gas', snd: 'water' }, ground: { c2: 0x8a6a40, style: 'earth', snd: 'rock' },
  flying: { c2: 0xffffff, style: 'air', snd: 'whoosh' }, psychic: { c2: 0xa060ff, style: 'psy', snd: 'psychic' },
  bug: { c2: 0xe8ff80, style: 'leaf', snd: 'grass' }, rock: { c2: 0x8a7a60, style: 'rock', snd: 'rock' },
  dark: { c2: 0x6a30c0, c: 0x8a40ff, style: 'dark', snd: 'whoosh' }, steel: { c2: 0xffffff, style: 'spark', snd: 'whoosh' },
  fairy: { c2: 0xffffff, style: 'star', snd: 'psychic' },
  ...RARE_FX,
};
T.ice ||= { c2: 0xffffff, style: 'star', snd: 'psychic' }; T.ghost ||= { c2: 0x402080, c: 0x9a70ff, style: 'dark', snd: 'psychic' }; T.dragon ||= { c2: 0x60d8ff, style: 'psy', snd: 'psychic' };
export function look(type) { const t = T[type] || T.normal; return { ...t, c: t.c || typeColor(type) }; }

// Spawn n type-flavoured particles at p.
export function motif(fx, type, p, n = 4, sp = 4, s = 1) {
  const L = look(type);
  if (clock.skip) return;
  // continuous emitters call with small counts every frame: throttle them to a frame-rate independent budget
  if (n < 12) { fx.budget = Math.min(30, (fx.budget || 0) + Math.max(0, clock.t - (fx.bt || 0)) * 110); fx.bt = clock.t; n = Math.min(n, Math.floor(fx.budget)); fx.budget -= n; } else n = Math.min(n, 50);
  for (let i = 0; i < n; i++) {
    const q = p.clone().add(rv(0.5 * s * rand())), v = rv(sp * rand(0.4, 1));
    switch (L.style) {
      case 'fire': v.y = Math.abs(v.y) + 2; for (let j = 0; j < 2; j++) fx.fire.spawn(q, v, { c: j ? 0xff8a20 : L.c2, c2: L.c3, I: 2.6, a: 1, size: rand(0.9, 1.6) * s, size1: 0.4, life: rand(0.4, 0.8), drag: 3 }); fx.glow.spawn(q, v, { c: 0xffa040, I: 6, size: 0.18, life: 0.9, drag: 1, g: -2 }); if (i % 4 === 0) fx.puff(q, 0x2a2420, { a: 0.35, size: 0.8 * s, v: V3(0, 2.5, 0), life: 1.3 }); break;
      case 'water': v.y += 3; fx.glow.spawn(q, v, { c: i % 3 ? 0x5ab0ff : 0xffffff, I: 1.6, size: rand(0.2, 0.4) * s, size1: 0.1, life: rand(0.5, 0.9), g: 14, drag: 0.5 }); if (i % 5 === 0) fx.puff(q, 0xcfeaff, { a: 0.3, size: s }); break;
      case 'leaf': fx.leaf.spawn(q, v, { c: type === 'bug' ? 0xc8e040 : i % 2 ? 0x58c040 : 0x90e050, I: 1.6, size: rand(0.3, 0.5) * Math.min(s, 1.4), size1: 0.25, life: rand(0.6, 1.1), drag: 2.5, g: 2 }); break;
      case 'gas': fx.puff(q, i % 2 ? 0xa040d0 : 0x7020a0, { v, a: 0.55, size: s, size1: 2.4 * s, drag: 3, life: 1.1 }); fx.glow.spawn(q, V3(rand(-1, 1), rand(1, 3), rand(-1, 1)), { c: L.c, I: 3, size: 0.3 * s, size1: 0.6 * s, life: 0.8 }); break;
      case 'earth': case 'rock': if (i % 3 === 0) fx.puff(q, L.c2, { v, a: 0.6, size: s, size1: 2.6 * s, drag: 3 }); fx.smoke.spawn(q, v.setY(Math.abs(v.y) + 3), { c: 0x6a5a48, I: 1, size: 0.5, size1: 0.4, life: 0.7, g: 18 }); break;
      case 'dark': fx.puff(q, 0x1a0a2a, { v, a: 0.7, size: 1.1 * s, size1: 2.2 * s, drag: 3, life: 0.8 }); fx.glow.spawn(q, v, { c: L.c, I: 4, size: 0.4 * s, life: 0.6, drag: 3 }); break;
      case 'star': fx.star.spawn(q, v, { c: i % 2 ? L.c : 0xffffff, I: 5, size: rand(0.5, 1) * s, life: rand(0.6, 1.1), drag: 2.5 }); break;
      case 'spark': fx.glow.spawn(q, v.multiplyScalar(2), { c: 0xffe0a0, c2: L.c, I: 7, size: 0.14, life: 0.5, g: 16, drag: 1 }); break;
      case 'air': fx.glow.spawn(q, v, { c: L.c2, I: 2, size: 0.3 * s, life: 0.6, drag: 2 }); if (i % 4 === 0) fx.leaf.spawn(q, v, { c: 0xf4ecd8, I: 1.3, size: 0.4, size1: 0.4, life: 1, drag: 2, g: 1.5 }); break;
      case 'psy': fx.glow.spawn(q, v, { c: L.c, c2: L.c2, I: 4, size: 0.5 * s, life: 0.7, drag: 3 }); break;
      default: fx.glow.spawn(q, v.multiplyScalar(1.6), { c: L.c2, c2: L.c, I: 5, size: rand(0.2, 0.4) * s, life: rand(0.25, 0.55), drag: 4, g: L.style === 'zap' ? 0 : 6 });
    }
  }
  if (L.style === 'zap' && n >= 12) for (let i = 0; i < 4; i++) fx.bolt(p, p.clone().add(rv(2.5 * s)), L.c, 0.3, 0.6);
  if (L.style === 'psy' && n >= 12) fx.ring(p, L.c2, 3.5 * s, 0.5);
}

const center = (o) => o.c.obj.position.clone().add(V3(0, o.cy, 0));
const rockM = {};
function chunk(fx, pos, vel, s, color = 0x8a7a68, life = 1.2) {
  const m = new THREE.Mesh(vegLib().rock, (rockM[color] ||= new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }))); m.position.copy(pos); m.scale.setScalar(s); m.castShadow = true;
  return fx.add(m, life, (q, k, dt) => { vel.y -= 20 * dt; q.position.addScaledVector(vel, dt); if (q.position.y < s * 0.3) { q.position.y = s * 0.3; vel.multiplyScalar(0.5); vel.y *= -0.5; } q.rotation.x += dt * 6; q.rotation.z += dt * 4; if (k > 0.7) q.scale.setScalar(s * (1 - k) / 0.3 + 0.001); }, false);
}

// Each move animation calls impact() at the moment of contact.
export async function playMove(B, A, D, mv, surge, impact, outcome) {
  if (!clock.skip && await playHDMove(B, A, D, mv, surge, impact, outcome)) { A.c.obj.position.copy(A.home); A.c.lunge = 0; A.c.move = 0; D.c.obj.position.y = 0; return; }
  const fx = B.fx, L = look(mv.type), type = mv.type, K = (surge ? 1.6 : 1) * (mv.pow >= 80 ? 1.25 : 1);
  const a0 = center(A), d0 = center(D), dir = d0.clone().sub(a0).setY(0).normalize(), side = V3(-dir.z, 0, dir.x);
  const o = A.c.obj, home = o.position.clone(), groundD = d0.clone().setY(0.1), light = (p, c, i) => B.light(p, c, i);
  const cam = B.camera;
  const burstHit = (p = center(D)) => { fx.sprite(p, L.c2, 2.4 * K, 0.2, 2.5, 'star'); fx.burst(p, L.c, 24 * K, 12 * K); motif(fx, type, p, Math.round(24 * K), 8 * K, K); fx.ring(p, L.c, 3 * K, 0.35, cam.position); light(p, L.c, 120 * K); impact(); };
  sfx(L.snd);
  const windup = async (t = 0.3) => { await anim(t, (k) => { o.position.copy(home).addScaledVector(dir, -0.8 * k); A.c.lunge = -k; if (mv.cat === 's') for (let i = 0; i < 3; i++) { const c = a0.clone().addScaledVector(dir, A.r); const off = rv(2 * K); fx.glow.spawn(c.addScaledVector(off, 1), off.multiplyScalar(-4), { c: L.c, I: 4, size: 0.3, size1: 0.1, life: 0.25 }); } }, ease.out); };
  const back = (t = 0.35) => { const from = o.position.clone(); const l0 = A.c.lunge; return anim(t, (k) => { o.position.lerpVectors(from, home, k); A.c.lunge = l0 * (1 - k); A.c.move = (1 - k) * 0.5; }, ease.io); };
  const charge = async (stop = 1, hop = 0.4) => {
    const tgt = home.clone().lerp(D.home, 1).addScaledVector(dir, -(A.r * 0.7 + D.r * 0.7 + stop * 0.3)).add(V3(-A.r * 0.9, 0, 0)); tgt.y = 0;
    const from = o.position.clone(); A.c.move = 1; fx.dust(home, 8, B.arena.dust);
    await anim(mv.pri ? 0.16 : 0.26, (k) => { o.position.lerpVectors(from, tgt, k); o.position.y = Math.sin(k * Math.PI) * hop * (mv.pow >= 80 ? 3 : 1); A.c.lunge = k * 1.4; const c = center(A); fx.glow.spawn(c, rv(1), { c: L.c, I: 2, size: A.h * 0.4, life: 0.15, a: 0.4 }); if (type !== 'normal' || surge) motif(fx, type, c, 3, 3, K); }, ease.in);
    A.c.move = 0;
  };
  const sfxKind = mv.fx;
  // ---------- signature tweaks ----------
  switch (sfxKind) {
    case 'rush': {
      B.shot('chase', A, D); await windup(0.22);
      if (mv.pri) A.c.flash(0xffffff, 1);
      await charge(0.5); A.c.flash();
      B.shot('impact', A, D); burstHit();
      if (mv.id === 'doublekick' || mv.id === 'brickbreak') for (let i = 0; i < 2; i++) { await wait(0.1); fx.sprite(center(D).add(rv(0.8)), 0xffc080, 4, 0.2, 5, 'star'); sfx('hit'); fx.ring(center(D), L.c, 3, 0.3, cam.position); }
      if (type === 'fighting' || mv.pow >= 70) { fx.ring(groundD, L.c, 6 * K, 0.6); fx.dust(groundD, 14, B.arena.dust, 1.5, 1.3); }
      if (mv.id === 'aquajet') fx.ring(groundD, 0x80c8ff, 6, 0.6);
      await wait(0.15); await back(); break;
    }
    case 'slash': {
      let ret = true;
      if (mv.id === 'vinewhip') {
        B.shot('side', A, D); await windup(0.25); ret = false;
        for (const s of [-1, 1]) {
          const mid = a0.clone().lerp(d0, 0.5).addScaledVector(side, s * 3).add(V3(0, 2.5, 0));
          const cu = new THREE.QuadraticBezierCurve3(a0, mid, d0); const g = new THREE.TubeGeometry(cu, 40, 0.12, 6); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3aa040, emissive: 0x2a8020, emissiveIntensity: 1.5 }));
          fx.add(m, 0.8, (q, k) => { const n = Math.min(1, k * 3) * Math.min(1, (1 - k) * 3); g.setDrawRange(0, Math.floor(n * 40) * 36); q.position.y = Math.sin(k * 12 + s) * 0.2; });
        }
        await wait(0.25);
      } else { B.shot('chase', A, D); await windup(0.2); await charge(1.5, 0.8); }
      B.shot('impact', A, D);
      const p = center(D);
      for (let i = -1; i <= 1; i++) fx.slash(p.clone().addScaledVector(side, i * 0.45), mv.type === 'normal' ? 0xfff0e0 : L.c, cam, -0.9, 1.5 * K);
      burstHit();
      if (mv.type !== 'normal') { await wait(0.12); fx.slash(p, L.c2, cam, 0.9 + 3.14, 2 * K); fx.slash(p, L.c, cam, 0.8 + 3.14, 1.6 * K); sfx('grass'); }
      await wait(0.25); await back(ret ? 0.35 : 0.2); break;
    }
    case 'bite': {
      B.shot('chase', A, D); await windup(0.2); await charge(1.5, 0.6); B.shot('impact', A, D);
      const p = center(D).lerp(cam.position, 0.15), g = new THREE.Group(), jaws = [];
      g.position.copy(p); g.lookAt(cam.position); const sz = Math.min(1.5, Math.max(0.8, D.h * 0.4)) * K; g.scale.setScalar(sz);
      for (const s of [1, -1]) {
        const j = new THREE.Group(), arc = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.05, 6, 24, Math.PI), addMat(L.c, 3)); j.add(arc);
        for (let i = 0; i < 7; i++) { const an = 0.3 + (i / 6) * 2.54, t = new THREE.Mesh(new THREE.ConeGeometry(0.14, i === 1 || i === 5 ? 0.9 : 0.5, 4), addMat(0xffffff, 3)); t.position.set(Math.cos(an) * 1.05, Math.sin(an) * 1.05, 0); t.rotation.z = an + Math.PI / 2; j.add(t); }
        j.scale.y = s * 0.8; g.add(j); jaws.push(j);
      }
      fx.add(g, 0.7, (q, k) => { const c = ease.in(Math.min(1, k / 0.4)); jaws[0].position.y = lerp(1.4, 0.05, c); jaws[1].position.y = lerp(-1.4, -0.05, c); q.visible = k < 0.85 || Math.random() > 0.5; g.traverse((x) => x.material && (x.material.opacity = Math.min(1, (1 - k) * 3))); });
      await wait(0.28); burstHit(); await wait(0.3); await back(); break;
    }
    case 'bolt': {
      B.shot('attack', A, D); await windup(0.35); B.shot('side', A, D); A.c.lunge = 1;
      const from = center(A).addScaledVector(dir, A.r);
      if (mv.id === 'moonblast' || surge) {
        const orb = V3().copy(from).add(V3(0, 2.2, 0));
        const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), addMat(L.c, 3, 0.9)); ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), addMat(0xffffff, 4)));
        fx.add(ball, 1.0, (q, k) => { const c = Math.max(0, (k - 0.5) / 0.5); q.scale.setScalar(Math.min(1, k * 2.5) * 1.1 * K); q.position.lerpVectors(orb, d0, c * c); motif(fx, type, q.position, 4, 3, 1.3); light(q.position, L.c, 80); });
        await wait(1.0); fx.pillar(groundD, L.c, 2.5, 0.9); fx.ring(groundD, L.c, 10, 0.8); burstHit();
      } else {
        const n = mv.id === 'sludge' ? 1 : 7, shots = [];
        for (let i = 0; i < n; i++) {
          const off = side.clone().multiplyScalar(rand(-3, 3)).add(V3(0, rand(0.5, 3.5) * (n === 1 ? 1.5 : 1), 0)), cu = new THREE.QuadraticBezierCurve3(from, from.clone().lerp(d0, 0.5).add(off), d0.clone().add(rv(0.4)));
          let mesh = null;
          if (mv.id === 'bubble') mesh = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), new THREE.MeshPhysicalMaterial({ color: 0x80c8ff, emissive: 0x2060c0, emissiveIntensity: 1.5, roughness: 0, transparent: true, opacity: 0.6, iridescence: 1, clearcoat: 1 }));
          else if (mv.id === 'razorleaf') mesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 4).scale(1, 0.12, 0.4), addMat(0x70ff50, 2.5));
          else if (mv.id === 'poisonsting') { mesh = new THREE.Mesh(new THREE.ConeGeometry(0.08, 1, 6).rotateX(Math.PI / 2), addMat(0xe080ff, 4)); }
          else if (mv.id === 'sludge') mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshPhysicalMaterial({ color: 0x8020b0, emissive: 0x500880, emissiveIntensity: 2, clearcoat: 1, roughness: 0.1 }));
          else if (type === 'fire') mesh = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), addMat(0xff8020, 4));
          else if (mv.id === 'swift') mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), addMat(0xffd060, 4));
          shots.push((async () => {
            await wait(i * 0.07 + 0.001);
            if (mesh) fx.add(mesh, 0.45);
            await anim(0.45, (k) => { const p = cu.getPoint(k); if (mesh) { mesh.position.copy(p); if (mv.id === 'poisonsting') mesh.lookAt(cu.getPoint(Math.min(1, k + 0.05))); else { mesh.rotation.y += 0.4; mesh.rotation.x += 0.2; } } if (!clock.skip) fx.glow.spawn(p, rv(0.5), { c: mv.id === 'swift' ? 0xffd060 : L.c, I: 3, size: n === 1 ? 2 : 0.6, life: 0.15 }); motif(fx, type, p, 1, 1.5, 0.8); light(p, L.c, 40); }, ease.lin);
            if (i === 0) { B.shot('impact', A, D); burstHit(); } else { motif(fx, type, d0, 8, 6); fx.sprite(d0.clone().add(rv(0.8)), L.c, 2.5, 0.2); D.c.wobble = 0.8; }
          })());
        }
        await Promise.all(shots);
      }
      await back(0.25); break;
    }
    case 'beam': {
      B.shot('attack', A, D); await windup(0.5); B.shot('side', A, D);
      const from = center(A).addScaledVector(dir, A.r * 0.9), w = (0.18 + mv.pow / 260) * (1 + (K - 1) * 0.5), life = mv.pow >= 80 || surge ? 1.1 : 0.75;
      A.c.lunge = 1.2; fx.beam(from, d0, L.c, life, w); fx.sprite(from, L.c, 2.5 * K, life, 3);
      for (let i = 1; i < 5; i++) { const p = from.clone().lerp(d0, i / 5); setTimeoutFx(fx, i * 0.06, () => fx.ring(p, L.c, 1.8 * K + w * 2, 0.5, d0.clone().addScaledVector(dir, 10))); }
      await wait(0.15); burstHit();
      let t = 0;
      await anim(life - 0.15, (k) => { t += 1; motif(fx, type, from.clone().lerp(d0, rand()), 2, 3, K); motif(fx, type, d0, 2, 9, K); fx.glow.spawn(d0.clone().add(rv(0.5)), rv(10), { c: L.c2, c2: L.c, I: 4, size: 0.3, life: 0.3, drag: 3 }); light(d0, L.c, 100 * K); B.shake(0.12 * K); D.c.wobble = 0.7;  o.position.copy(home).addScaledVector(dir, -0.5 + Math.sin(t) * 0.05); });
      await back(0.25); break;
    }
    case 'zap': {
      B.shot('attack', A, D);
      await anim(0.45, () => { const p = center(A).add(rv(A.r + 0.5)); fx.glow.spawn(p, rv(3), { c: L.c, I: 6, size: 0.25, life: 0.2 }); if (Math.random() < 0.3) fx.bolt(center(A), center(A).add(rv(2.5)), L.c, 0.12, 0.5); A.c.lunge = -0.6; });
      B.shot('side', A, D); A.c.lunge = 1.2; flashScreen('#fff6c0', 0.08);
      const n = mv.pow >= 80 || surge ? 6 : 4;
      for (let i = 0; i < n; i++) {
        if (mv.pow >= 80 || surge || i % 2) fx.bolt(d0.clone().add(V3(rand(-4, 4), 22, rand(-4, 4))), groundD, L.c, 0.25, 0.8 * K);
        else fx.bolt(center(A), center(D).add(rv(0.6)), L.c, 0.25, K);
        if (i === 0) burstHit(); else { fx.ring(groundD, L.c, 4 * K, 0.4); light(d0, L.c, 150); motif(fx, type, d0, 14, 8); D.c.flash(0xffe060, 1.5); }
        await wait(0.07); D.c.flash(); await wait(0.05);
      }
      await back(0.25); break;
    }
    case 'wind': {
      B.shot('attack', A, D); await windup(0.3); B.shot('impact', A, D); A.c.lunge = 0.8;
      const psy = type === 'psychic', h = Math.max(3.5, D.h * 1.8) * K;
      for (let i = 0; i < 6; i++) { const tor = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 48, psy ? 6.28 : 4), addMat(i % 2 ? L.c : L.c2, 3, 0.7)); tor.position.copy(psy ? d0 : groundD);
        fx.add(tor, 1.1, (q, k) => { const ph = (k * 1.5 + i / 6) % 1; if (psy) { q.lookAt(cam.position); q.scale.setScalar((0.4 + ph * 1.8) * K); q.material.opacity = (1 - ph) * (1 - k * k); } else { q.position.y = ph * h; q.rotation.set(Math.PI / 2 + 0.1, 0, k * 20 + i); q.scale.setScalar((1 + ph * 1.8) * Math.max(1, D.r) * (K * 0.9)); q.material.opacity = Math.sin(k * Math.PI) * 0.9; } }); }
      let fired = false;
      await anim(1.0, (k, r) => { if (!fired && r > 0.25) { fired = true; burstHit(); } for (let i = 0; i < 8; i++) { const an = rand(0, 6.28), y = rand(0, h), rr = (1 + (y / h) * 1.6) * Math.max(1, D.r); const p = groundD.clone().add(V3(Math.cos(an) * rr, y, Math.sin(an) * rr)); fx[type === 'fairy' ? 'star' : 'glow'].spawn(p, V3(-Math.sin(an) * 10, 3, Math.cos(an) * 10), { c: i % 2 ? L.c : L.c2, I: 3, size: 0.45 * K, life: 0.3 }); }
        if (fired) { D.c.wobble = 0.6; D.c.obj.position.y = Math.sin(r * Math.PI) * (psy ? 1.5 : 0.5); if (psy) D.c.flash(L.c, Math.sin(r * 30) * 0.5 + 0.5); } light(d0, L.c, 60); });
      D.c.flash(); D.c.obj.position.y = 0; await back(0.2); break;
    }
    case 'drain': {
      B.shot('side', A, D); await windup(0.25); A.c.lunge = 0.6; fx.ring(d0, L.c, 2.5, 0.6, cam.position); burstHit();
      const ps = [];
      for (let i = 0; i < 14; i++) ps.push((async () => { await wait(i * 0.045 + 0.001); const cu = new THREE.QuadraticBezierCurve3(d0.clone().add(rv(0.8)), d0.clone().lerp(home, 0.5).add(V3(rand(-3, 3), rand(2, 5), 0)), home.clone().setY(A.cy)); await anim(0.6, (k) => { const p = cu.getPoint(k); fx.glow.spawn(p, rv(0.3), { c: 0x80ff70, c2: L.c, I: 5, size: 0.7 * K, life: 0.3 }); }, ease.in); })());
      await Promise.all(ps); fx.pillar(home, 0x60ff80, A.r + 0.5, 0.7, 4); motif(fx, 'fairy', center(A), 10, 3); await back(0.2); break;
    }
    case 'rain': {
      B.shot('attack', A, D); await anim(0.3, (k) => { o.position.y = Math.sin(k * Math.PI) * 1.2; }); o.position.y = 0; fx.dust(home, 10, B.arena.dust); B.shot('impact', A, D);
      const n = Math.round((mv.pow >= 75 ? 12 : 7) * K);
      for (let i = 0; i < n; i++) { const p = groundD.clone().add(V3(rand(-1.8, 1.8) * K, 0, rand(-1.8, 1.8))); const s = rand(0.35, 0.8) * K; chunk(fx, p.clone().add(V3(0, 12 + rand(0, 6), 0)).addScaledVector(dir, -2), dir.clone().multiplyScalar(3).setY(-16), s, 0x9a8a78, 1.4); }
      await wait(0.5); burstHit(); fx.dust(groundD, 12, B.arena.dust, 2, 1.2); fx.ring(groundD, 0xc0a070, 6, 0.6);
      if (mv.id === 'rocktomb') for (let i = 0; i < 7; i++) { const an = (i / 7) * 6.28, m = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.6, 5).translate(0, 1.2, 0), new THREE.MeshStandardMaterial({ color: 0x8a7a68, flatShading: true })); m.position.copy(groundD).add(V3(Math.cos(an), 0, Math.sin(an)).multiplyScalar(D.r + 0.8)); m.rotation.set(Math.sin(an) * 0.4, 0, -Math.cos(an) * 0.4); fx.add(m, 1.2, (q, k) => (q.position.y = -2.8 + 2.6 * Math.min(1, k * 6) * Math.min(1, (1 - k) * 4))); }
      await wait(0.5); break;
    }
    case 'quake': {
      B.shot('wide', A, D); await anim(0.45, (k) => { o.position.y = Math.sin(k * Math.PI) * 2.5 * K; }); o.position.y = 0;
      fx.dust(home, 20, B.arena.dust, 2, 1.5); fx.ring(home.clone().setY(0.1), 0xd0a060, 12, 0.8); B.shake(0.7 * K);
      const spikes = 10;
      await anim(0.6, (k) => { B.shake(0.4 * K); fx.dust(home.clone().lerp(groundD, k), 3, B.arena.dust, 2, 1.2); });
      for (let i = 1; i <= spikes; i++) {
        const p = home.clone().lerp(groundD, i / spikes); const m = new THREE.Mesh(new THREE.ConeGeometry(0.6 * K, 2.5 * K, 5).translate(0, 1.1 * K, 0), new THREE.MeshStandardMaterial({ color: 0x7a6448, flatShading: true, roughness: 1 }));
        m.position.copy(p).addScaledVector(side, rand(-1.5, 1.5)); m.rotation.set(rand(-0.4, 0.4), 0, rand(-0.4, 0.4)); m.castShadow = true;
        fx.add(m, 1.4, (q, k) => { const u = Math.max(0, k - i * 0.03); q.position.y = -3 * K + 2.8 * K * Math.min(1, u * 8) * Math.min(1, (1 - k) * 4); });
      }
      await wait(0.35); B.shot('impact', A, D); burstHit(); fx.dust(groundD, 14, B.arena.dust, 3, 1.4); fx.ring(groundD, 0xd0a060, 9, 0.7);
      for (let i = 0; i < 12; i++) chunk(fx, groundD.clone().add(rv(1).setY(0.3)), V3(rand(-6, 6), rand(6, 13), rand(-6, 6)), rand(0.2, 0.5) * K);
      await anim(0.5, (k) => { D.c.obj.position.y = Math.sin(k * Math.PI) * 1.8 * K; B.shake(0.3); }); D.c.obj.position.y = 0; break;
    }
    case 'wave': {
      B.shot('wide', A, D); await windup(0.4);
      const g = new THREE.PlaneGeometry(22, 8, 44, 20), w = new THREE.Group();
      const mat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { t: { value: 0 }, o: { value: 1 } }, vertexShader: 'uniform float t; varying vec2 u; void main(){u=uv; vec3 p=position; float a=uv.y*3.6; p.y=(1.-cos(a))*3.2; p.z=(1.-uv.y)*-6.+sin(a)*1.5-sin(a*1.7)*.0; p.z+=sin(position.x*.8+t*6.)*.3; p.y*=1.-pow(abs(uv.x-.5)*2.,4.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'uniform float t; uniform float o; varying vec2 u; void main(){ float s=.5+.5*sin(u.x*90.+sin(u.y*10.-t*8.)*2.); float f=smoothstep(.65,1.,u.y+s*.12); vec3 c=mix(vec3(.02,.18,.45),vec3(.15,.6,.95),u.y)+f*1.2+s*.08; gl_FragColor=vec4(c,.85*o*smoothstep(0.,.1,u.y));}' });
      const wm = new THREE.Mesh(g, mat); wm.frustumCulled = false; w.add(wm); w.rotation.y = Math.atan2(dir.x, dir.z); w.scale.setScalar(K);
      const s0 = home.clone().addScaledVector(dir, -4), s1 = groundD.clone().addScaledVector(dir, 8);
      fx.add(w, 1.5, (q, k) => { q.position.lerpVectors(s0, s1, k); q.position.y = -0.5; mat.uniforms.t.value = k * 1.5; mat.uniforms.o.value = Math.sin(Math.min(1, k * 1.0 + 0.05) * Math.PI) ** 0.5; for (let i = 0; i < 10; i++) { const p = q.position.clone().addScaledVector(side, rand(-9, 9)).addScaledVector(dir, 1); p.y = rand(3, 6.5) * K; motif(fx, 'water', p, 1, 5, 1.5); } });
      await wait(0.75); B.shot('impact', A, D); burstHit(); motif(fx, 'water', d0, 120, 14, 1.5); fx.ring(groundD, 0x80d0ff, 12, 1); await wait(0.6); await back(0.2); break;
    }
    case 'splash': {
      B.shot('attack', A, D);
      for (let i = 0; i < 3; i++) {
        await anim(0.4, (k) => { o.position.y = home.y + Math.sin(k * Math.PI) * (1.1 - i * 0.3); o.rotation.z = Math.sin(k * Math.PI) * (i % 2 ? -0.8 : 0.8); }, ease.lin);
        sfx('water'); motif(fx, 'water', home.clone().setY(0.3), 16, 5); fx.ring(home.clone().setY(0.1), 0x80d0ff, 2.5, 0.5);
      }
      o.rotation.z = 0; impact(); break;
    }
    case 'buff': {
      B.shot('attack', A, D); sfx('buff'); fx.pillar(home, 0xff8040, A.r + 0.4, 1.1, 6); fx.ring(home.clone().setY(0.1), 0xffa060, 4, 0.7);
      await anim(0.9, (k) => { for (let i = 0; i < 4; i++) { const an = rand(0, 6.28); fx.glow.spawn(home.clone().add(V3(Math.cos(an) * (A.r + 0.3), 0.2, Math.sin(an) * (A.r + 0.3))), V3(0, rand(4, 8), 0), { c: 0xffb060, c2: 0xff3020, I: 4, size: 0.4, life: 0.6 }); } A.c.flash(0xff8040, Math.sin(k * Math.PI) * 0.35); });
      A.c.flash(); impact(); break;
    }
    case 'debuff': {
      B.shot('side', A, D); await windup(0.2); A.c.lunge = 1; sfx('debuff');
      for (let i = 0; i < 4; i++) { const r0 = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 32), addMat(type !== 'normal' ? L.c : 0x8090ff, 3)); r0.position.copy(a0); r0.lookAt(d0.clone().addScaledVector(dir, 20)); fx.add(r0, 0.8, (q, k) => { const u = Math.max(0, k * 1.4 - i * 0.12); q.position.lerpVectors(a0, d0, Math.min(1, u)); q.scale.setScalar(0.3 + u * 1.8); q.material.opacity = u > 0 && u < 1 ? 1 : 0; }); }
      await anim(0.6, (k) => motif(fx, type === 'normal' ? 'fairy' : type, a0.clone().lerp(d0, k), 4, 2));
      B.shot('impact', A, D); impact();
      await anim(0.5, (k) => { D.c.flash(mv.st ? L.c : 0x4060ff, Math.sin(k * Math.PI) * 0.6); for (let i = 0; i < 3; i++) fx.glow.spawn(groundD.clone().add(V3(rand(-1.2, 1.2), D.h + 1, rand(-1.2, 1.2))), V3(0, -5, 0), { c: 0x6080ff, I: 3, size: 0.35, life: 0.5 }); motif(fx, type, d0, 2, 2); });
      D.c.flash(); await back(0.2); break;
    }
    case 'heal': {
      B.shot('attack', A, D); sfx('heal'); fx.pillar(home, 0x60ff90, A.r + 0.4, 1.2, 7); impact();
      await anim(0.9, (k) => { for (let i = 0; i < 2; i++) { const an = k * 12 + i * 3; fx.star.spawn(home.clone().add(V3(Math.cos(an) * (A.r + 0.5), k * A.h * 1.4, Math.sin(an) * (A.r + 0.5))), V3(0, 1, 0), { c: 0x90ffb0, I: 3, size: 0.4, life: 0.6 }); } A.c.flash(0x50ff80, Math.sin(k * Math.PI) * 0.3); });
      A.c.flash(); break;
    }
  }
  o.position.copy(home); A.c.lunge = 0; A.c.move = 0; D.c.obj.position.y = 0;
}
function setTimeoutFx(fx, t, fn) { fx.add(new THREE.Group(), t, (q, k) => { if (k >= 1) fn(); }, false); }
