import { has } from '../shared.js';

// Side quest: Old Tam's three lost pennants, scattered on the way to the League.

export const PENNANTS = [
  { key: 'lg_pennant1', area: 'k_route23', at: [-30, 0], col: 0xd84a3a, where: 'along Juniper Bend', line: 'A faded red pennant is snagged on a juniper branch.' },
  { key: 'lg_pennant2', area: 'k_route23', at: [-47, -46], col: 0x3a78d8, where: 'at Last Camp', line: 'A faded blue pennant is pinned under a cold campfire stone.' },
  { key: 'lg_pennant3', area: 'victoryroad', at: [22.5, 46], col: 0xe8b83a, where: 'in the Echo Gallery of Victory Road', line: 'A faded gold pennant hangs from a crack in the rock.' },
];
export const found = () => PENNANTS.filter((p) => has(p.key)).length;

/** Side objective text, or ''. */
export function questSide() {
  if (!has('lg_tam') || has('lg_tamdone')) return '';
  return found() < 3 ? `Old Tam's pennants: ${found()}/3` : 'Bring the pennants to Old Tam on Indigo Plateau';
}

export function pennant(api, i) {
  const p = PENNANTS[i], at = p.at;
  api.spot(p.area, p.key, 'Take pennant', at, async () => {
    await api.say('', p.line);
    api.sfx('item'); api.mark(p.key);
    await api.say('', `You picked up an old team pennant embroidered with the letter T. (${found()}/3)`);
  }, { when: () => !has(p.key), r: 3 });
}

export async function tam(api, top) {
  const { say, mark } = api, n = found(), who = 'Old Tam';
  if (has('lg_tamdone')) return say(who, top ? 'Three pennants flying together again. My old friends would have liked you.' : 'Go on ahead. I\'ll be right behind you. Slowly.');
  if (!has('lg_tam')) {
    mark('lg_tam');
    await say(who, 'Forty years ago, three friends and I set out for the League. We each carried a pennant.',
      'We turned back one by one, and I lost all three pennants on the way down. I\'m too creaky to search now.');
    if (!n) await say(who, 'If you pass Juniper Bend, Last Camp or the Echo Gallery in Victory Road, keep an eye out. I\'ll meet you up on the plateau.');
  }
  if (n === 3 && top) {
    await say(who, 'Red, blue and gold… You found every one of them!', 'Hollis, Mae and I swore we\'d see the League together. In a way, now we have.');
    await say(who, 'Take this. I carried it for forty years waiting for a trainer worthy of it.');
    mark('lg_tamdone');
    await api.item('tm_brickbreak'); await api.item('maxrevive', 3);
    return say(who, 'Now go and win the thing. For all four of us.');
  }
  if (n === 3) return say(who, 'All three! Hold on to them. I want to raise them where they belong, up on Indigo Plateau.');
  const left = PENNANTS.filter((p) => !has(p.key)).map((p) => p.where);
  const list = left.length > 1 ? left.slice(0, -1).join(', ') + ' and ' + left[left.length - 1] : left[0];
  await say(who, `${n ? `${n} already! ` : ''}Look ${list}.`);
}
