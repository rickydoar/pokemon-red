// Which species can be taught each HM. No imports: src/compat.js calls in.
// Lists follow FireRed/LeafGreen, with Fly for Zubat and Golbat from later games. A species listed
// here passes the move down its evolution line. Surf and Strength already live in the species tables.

export const HM_MOVES = ['cut', 'fly', 'surf', 'strength', 'flash'];

const LEARNERS = {
  cut: 'bulbasaur charmander beedrill rattata sandshrew nidoran oddish paras diglett meowth bellsprout tentacool farfetchd kingler '
    + 'rhydon tangela kangaskhan scyther kabuto dragonite mew missingno',
  fly: 'charizard pidgey spearow zubat farfetchd aerodactyl articuno zapdos moltres dragonite mew missingno',
  flash: 'bulbasaur butterfree pikachu raichu clefairy jigglypuff oddish paras venomoth meowth abra bellsprout slowpoke magnemite '
    + 'voltorb exeggcute drowzee koffing chansey staryu mrmime jynx jolteon zapdos mewtwo mew missingno',
};

/** `next(id)` lists the species `id` evolves into. */
export function addHMCompat(POOL, next) {
  for (const [move, list] of Object.entries(LEARNERS)) {
    const todo = list.split(' ');
    while (todo.length) {
      const id = todo.pop();
      if (!POOL[id]) continue;
      POOL[id].add(move);
      todo.push(...next(id));
    }
  }
}
