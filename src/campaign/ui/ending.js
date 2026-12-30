import { G } from '../../state.js';
import { say } from '../../ui.js';

export async function playEnding() {
  G.S.hallOfFame = G.S.party.map((m) => ({ id: m.id, lv: m.lv }));
  await say('', `Congratulations, ${G.S.name}! You are the Champion of Kanto.`);
}
