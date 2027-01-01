// Strength boards in rising order of difficulty. The player enters at the bottom (@) and leaves at the top (X).
// The legend is in sokoban.js. `node tools/dev/hm-challenges-check.mjs` solves every one.

const board = (level, name, rows) => ({ level, name, rows });

export const BOARDS = {
  // one boulder and one turn
  first: board(1, 'First Shove', [
    '###X###',
    '#*....#',
    '#.###.#',
    '#...o.#',
    '#.#...#',
    '#..@..#',
  ]),
  // fill a hole to cross, then set a switch
  bridge: board(2, 'Stone Bridge', [
    '###X###',
    '#....*#',
    '#..o..#',
    '###~###',
    '#.....#',
    '#.o.#.#',
    '#..@..#',
  ]),
  // two boulders in a winding yard
  pair: board(3, 'Twin Weights', [
    '####X###',
    '#*.....#',
    '#.##.#.#',
    '#..o...#',
    '##.o.#.#',
    '#.....*#',
    '#...@..#',
  ]),
  // ice: a pushed boulder keeps sliding
  slide: board(4, 'Glacier Slide', [
    '###X####',
    '#=#====#',
    '#===#=##',
    '#=====*#',
    '#=====##',
    '#.o#...#',
    '#....@.#',
  ]),
  // one boulder makes the crossing for the other
  causeway: board(5, 'Causeway', [
    '###X####',
    '#*.....#',
    '#......#',
    '###~####',
    '#......#',
    '#.o.#o.#',
    '#...@..#',
  ]),
  // three boulders in a tight hall
  trio: board(6, 'Three Trials', [
    '####X####',
    '#*.....*#',
    '#.##.##.#',
    '#..o.o..#',
    '##.#o#..#',
    '#...*...#',
    '#...@...#',
  ]),
};
