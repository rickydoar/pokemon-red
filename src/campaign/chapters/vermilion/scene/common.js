import { expFor, evoFor } from '../../../../data.js';
import { grantExp, evolve } from '../../../../battle.js';
import { G } from '../../../../state.js';
import { live } from '../story/util.js';
import { AT as R5 } from '../layout/route5.js';
import { AT as CITY } from '../layout/vermilion.js';
import { AT as SHIP } from '../layout/ssanne.js';
import { AT as GYM, CANS, CAN_R } from '../layout/gym.js';
import { AT as CLUB, TABLE } from '../layout/fanclub.js';
import { AT as DIG } from '../layout/diglett.js';

// Groundwork shared by every scene of the chapter.

const SPOTS = { k_route5: R5, k_vermilion: CITY, ssanne: SHIP, verm_gym: GYM, fanclub: CLUB, diglett: DIG };

live.grow = async (m) => {
  await grantExp(m, expFor(m.lv + 1) - m.exp, G.tell);
  const e = evoFor(m); if (e) await evolve(m, e);
};

export const prepare = {
  reserve({ D, take }) { for (const [x, z] of Object.values(SPOTS[D.id])) take(x, z, 2.5); },
  build({ A, D, take }) {
    if (!D.land) for (const [x, z] of Object.values(SPOTS[D.id])) take(x, z, 1.2);
    if (D.id === 'verm_gym') for (const [x, z] of CANS) A.circ(x, z, CAN_R);
    if (D.id === 'fanclub') A.rect(TABLE.x, TABLE.z, TABLE.hw, TABLE.hd);
  },
  after({ A, D }) {
    if (!D.blocks.length) return;
    // Navigation bakes colliders once and would keep an opened obstacle shut. Obstacle colliders
    // therefore stay out of its sight and only take effect while something moves.
    const cols = [], sync = () => {
      for (const c of A.cols) if ('off' in c && !cols.includes(c) && D.blocks.some((b) => b.x === c.x && b.z === c.z)) cols.push(c);
      for (const c of cols) { c.shut = !c.off; c.off = true; }
    };
    const key = A.navKey, move = A.move.bind(A);
    let ready = false;
    const init = () => {
      if (ready) return; ready = true;
      const inner = A.syncBlocks; A.syncBlocks = () => { inner(); sync(); }; sync();
    };
    A.navKey = () => { init(); return key(); };
    A.move = (p, dx, dz, r) => {
      init();
      for (const c of cols) c.off = !c.shut;
      try { return move(p, dx, dz, r); } finally { for (const c of cols) c.off = true; }
    };
  },
};
