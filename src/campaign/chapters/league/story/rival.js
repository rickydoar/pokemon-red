import { mon } from './kit.js';

// The rival's late teams. Coverage fills in around whichever starter the rival took.

const SETS = {
  pidgeot: 'hurricane aerialace takedown agility',
  rhydon: 'earthquake stoneedge megahorn crunch',
  alakazam: 'psychic shadowball aurasphere recover',
  gyarados: 'waterfall crunch icebeam earthquake',
  exeggutor: 'gigadrain psychic sludgebomb hypnosis',
  arcanine: 'flamethrower extremespeed crunch playrough',
  charizard: 'flamethrower airslash dragonclaw earthquake',
  blastoise: 'surf icebeam flashcannon earthquake',
  venusaur: 'gigadrain sludgebomb earthpower sleeppowder',
};
const COVER = {
  charmander: ['gyarados', 'exeggutor'],
  squirtle: ['exeggutor', 'arcanine'],
  bulbasaur: ['arcanine', 'gyarados'],
};

/** Six Pokémon ending with the rival's starter at level `ace`. */
export function rivalTeam(api, ace) {
  const [a, b] = api.rivalPick(COVER), top = api.rivalMon(2);
  return [['pidgeot', ace - 4], ['rhydon', ace - 4], [a, ace - 3], [b, ace - 2], ['alakazam', ace - 2], [top, ace]].map(([id, lv]) => mon(id, lv, SETS[id]));
}
