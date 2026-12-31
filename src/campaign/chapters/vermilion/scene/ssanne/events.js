import { G } from '../../../../../state.js';
import { particles, beam, wave, setA } from '../../../../../hd/rooms/civic/fx.js';
import { AT } from '../../layout/ssanne.js';
import { F } from './kit.js';

// Flourishes around the seasick captain: 'rub' while his back is rubbed, 'cured' when he recovers.

export function captainEvents(B) {
  const [cx, cz] = AT.captain;
  const place = (m, y = 0) => { m.position.set(cx, y, cz); setA(m, 0); return B.add(m); };
  const hearts = place(particles({ n: 14, box: [0.8, 1.6, 0.8], size: 0.28, col: 0xff6a98, k: 1.1, speed: 0.8, shape: 2, swirl: 3, solid: true, seed: 4 }), 0.9);
  const puffs = place(particles({ n: 16, box: [0.6, 1.2, 0.6], size: 0.35, col: 0xffe0c0, k: 0.6, speed: 1.2, shape: 0, swirl: 5, seed: 5 }), 0.8);
  const sparks = place(particles({ n: 50, box: [1.6, 3.2, 1.6], size: 0.4, col: 0xffd060, k: 3, speed: 0.6, shape: 1, swirl: 4, seed: 6 }));
  const column = place(beam(0.9, 1.3, 4.5, 0xffd890));
  const ring = place(wave(0xffe0a0), 0.08);
  const ring2 = place(wave(0x90e0ff), 0.08);

  // queasy swirl over his head until he is well
  let cured = false, rub = 0, joy = 0;
  B.mover(cx, 2.0, cz, (k) => {
    k.mat(0x70c040, 'plain', F.lamp);
    k.tube(Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = t * 14, r = 0.06 + t * 0.36; return [Math.cos(a) * r, t * 0.14, Math.sin(a) * r]; }), 0.05, 5);
    for (let i = 0; i < 3; i++) k.ball(Math.cos(i * 2.1) * 0.6, 0.05, Math.sin(i * 2.1) * 0.6, 0.08, 0.08, 0.08, 6, 4);
  }, (m, t) => { m.visible = !cured && !G.S?.flags?.cut && !!G.npcs?.some((n) => n.h && Math.abs(n.x - cx) < 1.5 && Math.abs(n.z - cz) < 1.5); m.rotation.y = -t * 3; m.position.y = 2.0 + Math.sin(t * 2) * 0.06; m.scale.setScalar(1 - Math.min(0.6, rub * 0.3)); });
  // a crown of stars that bursts outward on recovery
  const stars = B.mover(cx, 1.2, cz, (k) => {
    const pts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.1 : 0.24; return [Math.cos(a) * r, Math.sin(a) * r]; });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.mat([0xffc030, 0xff7090, 0x60c8ff, 0x90e070][i % 4], 'plain', F.lamp);
      k.push(Math.cos(a) * 1.3, (i % 3) * 0.35, Math.sin(a) * 1.3, 0, -0.6); k.extrude(pts, -0.03, 0.03, { b: 0 }); k.pop();
    }
  }, (m) => {
    const t = 3.2 - joy; m.visible = joy > 0;
    if (!m.visible) return;
    const s = Math.min(1, t * 3) * (1 + t * 0.5) * Math.min(1, joy * 1.5);
    m.scale.setScalar(Math.max(0.01, s)); m.position.y = 1.0 + t * 0.6; m.rotation.y = t * 1.5;
  });
  stars.visible = false;
  B.spin = 0;

  const env = (t, len, fade = 0.8) => Math.max(0, Math.min(1, (len - t) * 5, t / fade));
  B.anim((dt) => {
    // the rub lasts while the scene that started it is still playing
    if (rub > 0) rub = G.busy && rub < 1.4 ? 1.4 : Math.max(0, rub - dt);
    if (joy > 0) { joy = Math.max(0, joy - dt); B.spin += dt * 9 * Math.min(1, joy); }
    const r = env(rub, 2.2), j = env(joy, 3.2, 1.2), age = 3.2 - joy;
    setA(hearts, r); setA(puffs, r * 0.8);
    setA(sparks, j); setA(column, j * 1.1);
    for (const [m, d] of [[ring, 0], [ring2, 0.35]]) { const k = (age - d) / 1.2; const on = joy > 0 && k > 0 && k < 1; setA(m, on ? (1 - k) * 2 : 0); if (on) m.scale.setScalar(0.5 + k * 4); }
    B.U2.uEvent.value = j;
  });

  return {
    arrive() { cured = !!G.S?.flags?.cut; rub = joy = 0; },
    on(name) {
      if (name === 'rub') rub = 2.2;
      else if (name === 'cured') { cured = true; rub = 0; joy = 3.2; }
    },
  };
}
