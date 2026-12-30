import { ROUTE } from '../layout/route.js';
import { PLANT } from '../layout/plant.js';
import { TUNNEL } from '../layout/tunnel.js';
import { TOWN } from '../layout/town.js';
import { FUJI } from '../layout/fuji.js';
import { T1, T2, T3 } from '../layout/tower.js';
import { ghostState } from '../layout/flags.js';

// Stand-in cast until the story lands.
export const goals = { lavender: { area: 'k_route9', x: 22, z: 52 }, ghost: { area: 'tower3', x: 0, z: 6 }, flute: { area: 'tower3', x: 0, z: -32 } };
export function story(api) {
  const cast = (area, spots, look, skip = []) => { for (const [k, p] of Object.entries(spots)) if (p.length === 3 && !skip.includes(k)) api.talker(area, 'tmp_' + area + k, k, look, p, k); };
  cast('k_route9', ROUTE.spots, 'hiker');
  cast('rocktunnel', TUNNEL.spots, 'hiker', ['onix']);
  cast('k_lavender', TOWN.spots, 'oldman');
  cast('fuji_house', FUJI.spots, 'oldman', ['cubone', 'psyduck', 'nidoran']);
  cast('tower1', T1.spots, 'channeler', ['rival']);
  cast('tower2', T2.spots, 'channeler', ['haunter']);
  cast('tower3', T3.spots, 'rocket', ['marowak', 'fuji']);
  api.talker('tower1', 'tmp_rival', 'Rival', 'blue', T1.spots.rival, '...');
  api.talker('tower3', 'tmp_fuji', 'Fuji', 'fuji', T3.spots.fuji, '...');
  const mon = (a, id, sp, p, o) => api.mon(a, id, sp, p, { talk: () => {}, ...o });
  mon('k_route9', 'tmp_z', 'zapdos', PLANT.spots.zapdos, { scale: 1.6 });
  mon('rocktunnel', 'tmp_o', 'onix', TUNNEL.spots.onix);
  mon('tower2', 'tmp_h', 'haunter', T2.spots.haunter);
  mon('tower3', 'tmp_m', 'marowak', T3.spots.marowak, { when: () => ghostState() === 'marowak', solid: 0 });
  for (const k of ['cubone', 'psyduck', 'nidoran']) mon('fuji_house', 'tmp_' + k, k, FUJI.spots[k]);
}
