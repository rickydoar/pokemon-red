import { AT as SHIP } from '../layout/ssanne.js';
import { AT as GYM } from '../layout/gym.js';

export default {
  cut: () => ({ t: 'Board the S.S. Anne', area: 'ssanne', x: SHIP.captain[0], z: SHIP.captain[1] }),
  surge: () => ({ t: 'Defeat Lt. Surge', area: 'verm_gym', x: GYM.surge[0], z: GYM.surge[1] }),
};
