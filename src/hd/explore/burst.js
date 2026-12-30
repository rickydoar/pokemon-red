import { rand, pick } from '../../core.js';
import { count } from '../play/kit.js';

// Debris thrown off by a hiding spot: leaves, petals, dust, chips, soil, sparks and spores.

export const SOUND = { leaf: 'rustle', petal: 'rustle', dust: 'weak', chip: 'weak', dirt: 'land', spark: 'buff', spore: 'pop' };

/** Throws `n` particles of the spot's kind around (x, y, z). `power` scales their speed. */
export function burst(fx, s, x, y, z, n, power = 1, spread) {
  const M = s.model, B = M.B, floor = s.y + 0.04, R = spread ?? (M.fxR || M.r * 0.7) * s.s, I = B.cave ? 1.8 : 1.15;
  n = count(n, 1);
  for (let i = 0; i < n; i++) {
    const a = rand(0, 6.283), c = Math.cos(a), d = Math.sin(a), r = R * Math.sqrt(rand(0.1, 1)), px = x + c * r, pz = z + d * r, py = y + rand(-0.15, 0.15);
    const sp = rand(0.8, 2) * power;
    switch (M.fx) {
      case 'leaf': case 'petal': {
        const petal = M.fx === 'petal';
        fx.spawn('leaf', px, py, pz, { vx: c * sp, vy: (M.tall ? rand(0, 1.2) : rand(1.8, 3.8)) * power, vz: d * sp, g: M.tall ? 2.2 : 5, drag: 2.4, flut: 1.4,
          c: pick(M.fxC || (petal ? B.petals : B.leaf)), I: I + 0.15, s: petal ? rand(0.07, 0.11) : rand(0.1, 0.16), life: M.tall ? rand(1.6, 2.4) : rand(0.9, 1.5), spin: rand(-7, 7), fout: 0.3, floor });
        break;
      }
      case 'chip':
        if (i % 3 === 2) { puff(fx, px, py, pz, c, d, B.dust, power); break; }
        fx.spawn('confetti', px, py, pz, { vx: c * sp, vy: rand(2, 3.6) * power, vz: d * sp, g: 11, drag: 0.8, c: i % 2 ? B.wood : B.bark, I: 1.2, s: rand(0.05, 0.09), life: rand(0.6, 0.9), spin: rand(-12, 12), fout: 0.3, fin: 0, floor });
        break;
      case 'dirt':
        if (i % 3 === 2) { puff(fx, px, py, pz, c, d, B.dust, power); break; }
        fx.spawn('confetti', px, py, pz, { vx: c * sp * 1.1, vy: rand(2.5, 4.5) * power, vz: d * sp * 1.1, g: 12, drag: 0.6, c: pick(B.soil), I: 1.3, s: rand(0.07, 0.12), life: rand(0.6, 0.9), spin: rand(-10, 10), fout: 0.3, fin: 0, floor });
        break;
      case 'spark':
        fx.spawn('spark', px, py + rand(0, 0.4), pz, { vx: c * sp, vy: rand(0.5, 2.5) * power, vz: d * sp, drag: 3, g: 1, c: pick(M.fxC), I: 2.2, s: rand(0.1, 0.2), s1: 0.02, life: rand(0.5, 1), spin: rand(-3, 3), fin: 0.02 });
        break;
      case 'spore':
        if (i % 4 === 3) { puff(fx, px, py, pz, c, d, M.fxC[0], power * 0.7, 0.3); break; }
        fx.spawn('mote', px, py, pz, { vx: c * sp * 0.7, vy: rand(0.2, 1.2) * power, vz: d * sp * 0.7, drag: 1.8, g: M.tall ? 0.6 : -0.2, flut: 0.8, c: pick(M.fxC), I: 1.8, s: rand(0.05, 0.11), s1: 0.03, life: rand(1, 1.8), fin: 0.1, fout: 0.5 });
        break;
      default:
        if (i % 2 === 0) puff(fx, px, py, pz, c, d, B.dust, power);
        else fx.spawn('confetti', px, py, pz, { vx: c * sp, vy: rand(1.5, 3) * power, vz: d * sp, g: 11, c: B.rock, s: rand(0.04, 0.07), life: 0.6, spin: rand(-10, 10), fout: 0.3, fin: 0, floor });
    }
  }
}
function puff(fx, x, y, z, c, d, col, power, a = 0.5) {
  fx.spawn('dust', x, y, z, { vx: c * 1.6 * power, vy: rand(0.3, 1) * power, vz: d * 1.6 * power, drag: 3.5, c: col, s: 0.14, s1: rand(0.32, 0.48), a, life: rand(0.5, 0.85), fout: 0.6 });
}
