// usage: node tools/dev/exp-check.mjs
// Checks EXP gain for every pairing of foe and member level: a higher-level foe never gives less,
// and a trainer's foe gives 1.5x what the same wild foe gives.
import { DEX, MAX_LEVEL, TRAINER_EXP, expGain } from '../../src/data.js';

const fails = [];
const fail = (t) => fails.push(t);
const byExp = Object.values(DEX).sort((a, b) => a.exp - b.exp);
for (const d of byExp) if (!(d.exp > 0)) fail(`${d.id} has no base EXP`);

for (const { id } of [byExp[0], byExp[byExp.length >> 1], byExp[byExp.length - 1]]) {
  for (const active of [true, false]) {
    for (let me = 2; me <= MAX_LEVEL; me++) {
      let prev = [0, 0];
      for (let lv = 2; lv <= MAX_LEVEL; lv++) {
        const wild = expGain({ id, lv }, { lv: me }, false, active), tr = expGain({ id, lv }, { lv: me }, true, active);
        const at = `${id} Lv ${lv} -> member Lv ${me}${active ? '' : ' (shared)'}`;
        if (wild < prev[0] || tr < prev[1]) fail(`${at}: less than the level below (${prev} -> ${[wild, tr]})`);
        if (tr <= wild || Math.abs(tr - wild * TRAINER_EXP) > 1.5) fail(`${at}: trainer ${tr}, wild ${wild}`);
        prev = [wild, tr];
      }
    }
  }
}
if (fails.length) { console.error(fails.slice(0, 20).join('\n') + `\n${fails.length} EXP checks failed`); process.exit(1); }
console.log(`EXP checks passed: gain never drops with foe level, and trainer battles give ${TRAINER_EXP}x.`);
