import route5 from './scene/route5.js';
import vermilion from './scene/vermilion.js';
import ssanne from './scene/ssanne.js';
import gym from './scene/gym.js';
import fanclub from './scene/fanclub.js';
import diglett from './scene/diglett.js';
import { prepare } from './scene/common.js';

const wrap = (s) => ({
  ...s,
  reserve(ctx) { prepare.reserve(ctx); s.reserve?.(ctx); },
  build(ctx) { prepare.build(ctx); s.build?.(ctx); },
  after(ctx) { s.after?.(ctx); prepare.after(ctx); },
});

export default { k_route5: wrap(route5), k_vermilion: wrap(vermilion), ssanne: wrap(ssanne), verm_gym: wrap(gym), fanclub: wrap(fanclub), diglett: wrap(diglett) };
