import { G } from '../../../../state.js';
import { legendGone } from '../../../legends/state.js';
import { isLit } from '../../../hm/common.js';

// Story flags of the Lavender chapter and the scene events that go with them.
// Scenes read state through these helpers every frame or in A.arrive, because areas are cached
// and the same Area can be shown for a different save. A.onEvent(name, arg) is for one-shot flourishes.

export const F = {
  // main steps
  lavender: 'lavender', ghost: 'ghost', flute: 'flute',
  // chapter flags
  mouth: 'lav_mouth', // reached the Rock Tunnel mouth on Route 10
  asked: 'lav_asked', // a hiker has spoken about light
  lantern: 'lav_lantern', // borrowed a hiker's lantern in an older save
  rival: 'lav_rival', // beat the rival in the tower
  revealed: 'lav_revealed', // the Silph Scope unmasked the ghost
  marowak: 'lav_marowak', // Marowak's spirit is at peace
  zapdos: 'lav_zapdos', // Zapdos has been faced and is gone
  quest: 'lav_quest', // took on the lantern keeper's request
  questDone: 'lav_quest_done',
  lamp: (i) => 'lav_lamp' + i, // memorial lantern i relit
};

const has = (k) => !!G.S?.flags?.[k];
const holds = (k) => !!G.S?.bag?.[k];

/** 'flash' once the player has used Flash on this visit, else 'dark'. */
export const tunnelLight = () => (holds('hm_flash') && isLit('rocktunnel') ? 'flash' : 'dark');
/** 'ghost', 'marowak' or 'gone'. */
export const ghostState = () => (has(F.marowak) || has(F.flute) ? 'gone' : has(F.revealed) ? 'marowak' : 'ghost');
export const lampLit = (i) => has(F.lamp(i)) || has(F.questDone);
export const zapdosHere = () => !legendGone('zapdos');
export const rescued = () => has(F.flute);
export const player = () => G.player;

// Scene events sent with api.event(name, arg):
//   rocktunnel  'light' (mode)        the light changed; mode as tunnelLight()
//   k_route9    'zapdos'              Zapdos cries out before battle
//               'zapdos_gone'         Zapdos leaves
//   k_lavender  'lamp' (i)            memorial lantern i was lit
//               'lamps_done'          all three burn again
//   tower2      'heal'                the healing circle restores the team
//   tower3      'haunt'               the ghost drives the player back
//               'reveal'              the scope unmasks the ghost
//               'calm'                Marowak's spirit departs
