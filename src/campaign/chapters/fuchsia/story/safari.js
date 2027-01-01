import D from '../layout/safari.js';
import { F, flag, has, goal, side } from '../common.js';

const A = 'k_safari', at = D.at;
const gotTeeth = () => has('goldteeth') || flag('strength');
// the Rhyhorn standing over the Gold Teeth
const GUARD = [104, -27.5, 0];

export const goals = {
  surf() {
    if (!gotTeeth()) return goal(A, flag(BULL) ? at.teeth : GUARD, "Find the Warden's Gold Teeth in the Safari Zone", { side: side() });
    return goal(A, at.keeper, 'Find the Secret House in the Safari Zone', { side: side() });
  },
};

const BALLS = 'fuch_safballs', BULL = 'fuch_teethbull';

export function story(api) {
  const { say, G, DEX } = api;
  const finish = () => { if (gotTeeth() && has('hm_surf') && !flag('surf')) api.mark('surf'); };
  const balls = () => G.S.flags[BALLS] || 0;
  const setBalls = (n) => { G.S.flags[BALLS] = Math.max(0, n); G.dirty = true; };

  const welcome = async () => {
    await say('Ranger Bako', [
      'Welcome to the Safari Zone! Four ranges, one big lake, and more rare Pokémon than anywhere else in Kanto.',
      'Today is an open day, so admission is free and you may battle as usual. Here is a starter kit on the house.',
    ]);
    api.mark(F.safari);
    await api.item('greatball', 10);
    setBalls(15);
    await say('Ranger Bako', [
      'I have added fifteen Safari Balls and a pouch of bait. Save those for the skittish ones grazing out in the open.',
      'Bait calms them down. A tossed pebble makes them angry, and easier to catch, but they may bolt.',
      'Oh, and if you are headed deep inside: the warden lost his teeth up on the ridge in the northeast. Follow the trail east.',
      'Watch yourself up there. A big old Rhyhorn has claimed that ridge and charges anyone who comes near.',
    ]);
  };
  api.onEnter(A, () => { finish(); if (!flag(F.safari)) return welcome; });

  api.npc(A, 'fuch_ranger', 'Ranger Bako', 'warden', at.ranger, { talk: async () => {
    if (!flag(F.safari)) return welcome();
    if (balls() < 5) { await say('Ranger Bako', 'Running low on Safari Balls? Take a fresh handful.'); setBalls(15); api.sfx('item'); api.toast('Safari Balls restocked to 15'); return; }
    await say('Ranger Bako', !gotTeeth() ? 'The warden was last seen picnicking on Sunbaked Ridge, past the eastern range. Check up there for his teeth.'
      : !has('hm_surf') ? 'They say whoever reaches the Secret House, at the far western edge, wins a prize. Go on through the northern range.'
      : `You have ${balls()} Safari Balls left. Happy hunting!`);
  } });

  const bull = async () => {
    api.cry(DEX.rhyhorn.no); api.live(BULL)?.c?.play?.('attack'); api.sfx('rock');
    await say('', 'Something golden glints in the dust. Before you can reach it, a huge Rhyhorn plants itself in your way and paws the ground!');
    if (!api.auto && !(await api.ask('', 'Face the Rhyhorn guarding the Gold Teeth?'))) return;
    const r = await api.wild('rhyhorn', 34, { biome: 'savanna', mon: { iv: 28 } });
    if (r === 'run') return say('', 'The Rhyhorn snorts and settles back over the glinting teeth.');
    if (r !== true && r !== 'caught') return;
    api.mark(BULL);
    await say('', r === 'caught' ? 'With its guardian caught, the way to the Gold Teeth is clear.' : 'The Rhyhorn shakes its head and lumbers off down the ridge. The way to the Gold Teeth is clear.');
  };
  const guarding = () => !gotTeeth() && !flag(BULL);
  api.mon(A, BULL, 'rhyhorn', GUARD, { name: 'Rhyhorn', r: 4, scale: 1.9, solid: 1.3, when: guarding, talk: bull });
  api.once(A, BULL + '_met', GUARD, 7, bull, guarding);

  api.pickup(A, F.teeth, at.teeth, 'goldteeth', 1, {
    label: 'Pick up the glinting thing', r: 3,
    when: () => !gotTeeth() && flag(BULL),
    then: async () => { await say('', 'A set of golden dentures, grinning up from the dust. These must belong to the Safari warden.'); api.mark(F.teeth); finish(); },
  });

  api.npc(A, 'fuch_keeper', 'Hermit Osei', 'gentleman', at.keeper, { r: 3.2, talk: async () => {
    if (has('hm_surf')) { finish(); return say('Hermit Osei', 'The lake in the middle of the reserve hides a little island. Try your new skill there.'); }
    await say('Hermit Osei', [
      'At last! A visitor! Do you know how long I have been sitting at the end of this reserve waiting for someone to find me?',
      'Neither do I. I stopped counting when the Rhyhorn ate my calendar.',
      'The management promised a prize to anyone who made it this far, and I intend to keep that promise.',
    ]);
    await api.item('hm_surf');
    finish();
    await say('Hermit Osei', 'That is Surf. Teach it to one of your Pokémon from your bag, then walk up to open water and it will carry you across. The sea south of Fuchsia is yours now.');
  } });

  // ---- skittish Pokémon: a light Safari game ----
  const lure = (id, species, lv, pos, intro) => {
    const key = 'fuch_lure_' + id, name = DEX[species].name;
    api.mon(A, key, species, pos, { r: 3.6, label: 'Approach ' + name, when: () => !flag(key), talk: async () => {
      api.cry(DEX[species].no);
      await say('', intro);
      if (!balls()) setBalls(5);
      let calm = 0, angry = 0;
      for (let turn = 0; turn < 12; turn++) {
        const mood = angry > 0 ? `${name} is fuming!` : calm > 0 ? `${name} is happily munching.` : `${name} watches you warily.`;
        const c = api.auto ? 'battle' : await api.choose('', `${mood} (${balls()} Safari Balls)`, [
          { label: 'Safari Ball', value: 'ball' }, { label: 'Bait', value: 'bait' }, { label: 'Pebble', value: 'rock' }, { label: 'Battle', value: 'battle' }, { label: 'Leave', value: 'leave' },
        ], { back: 'leave' });
        if (c === 'leave' || !c) return;
        if (c === 'battle') {
          const r = await api.wild(species, lv, { biome: 'savanna' });
          if (r === true || r === 'caught') api.mark(key);
          return;
        }
        const n = api.live(key);
        if (c === 'ball') {
          if (!balls()) { await say('', 'You are out of Safari Balls. Ranger Bako at the gate has more.'); continue; }
          setBalls(balls() - 1);
          const odds = (angry > 0 ? 0.55 : calm > 0 ? 0.4 : 0.3) + turn * 0.04;
          api.sfx('whoosh');
          const hit = Math.random() < odds, shakes = hit ? 3 : 1 + Math.floor(Math.random() * 2);
          for (let i = 0; i < shakes; i++) { await api.wait(0.45); api.sfx('shake'); }
          await api.wait(0.4);
          if (hit) { api.mark(key); await say('', `Gotcha! ${name} was caught!`); G.S.stats.caught++; await api.giveMon(species, lv, { iv: undefined, shiny: false }); return; }
          api.sfx('pop'); n?.c?.play?.('hit');
          await say('', shakes > 1 ? `So close! ${name} burst out of the ball.` : `${name} broke free right away.`);
        } else if (c === 'bait') {
          calm = 3; angry = 0; api.sfx('pop'); n?.c?.play?.('happy');
          await say('', `You toss out some bait. ${name} trots over to sniff it.`);
        } else {
          angry = 3; calm = 0; api.sfx('rock'); n?.c?.play?.('attack');
          await say('', `You lob a pebble. ${name} stamps and snorts at you!`);
        }
        const flee = angry > 0 ? 0.28 : calm > 0 ? 0.04 : 0.14;
        calm--; angry--;
        if (Math.random() < flee) { await say('', `${name} bolts into the tall grass! It will probably wander back later.`); return; }
      }
      await say('', `${name} loses interest and wanders off for a while.`);
    } });
  };
  lure('e', 'kangaskhan', 32, at.lure1, `A ${DEX['kangaskhan'].name} is grazing among the red rocks. One wrong step and it will charge or flee.`);
  lure('n', 'tangela', 31, at.lure2, `A shy ${DEX['tangela'].name} peeks out of the high grass.`);
  lure('w', 'exeggutor', 33, at.lure3, `A ${DEX['exeggutor'].name} stands perfectly still at the edge of the marsh.`);

  // ---- rest houses ----
  const rest = (id, who, look, pos, line) => api.talker(A, id, who, look, pos, line);
  rest('fuch_rest1', 'Ranger Imani', 'scout', at.restC, 'The sun out here is no joke. The eastern range is that way, all red rock and Rhyhorn.');
  rest('fuch_rest2', 'Picnicker Lou', 'lass3', at.restE, 'I saw an old man laughing so hard up on the ridge to the northeast that something shiny flew out of his mouth.');
  rest('fuch_rest3', 'Researcher Pell', 'researcher', at.restN, 'I have counted four hundred Exeggcute today. Or the same six, many times. The Secret House? Keep going west.');

  api.talker(A, 'fuch_scout', 'Tamer Rook', 'tamer', at.scout, ['Kangaskhan mothers are fiercely protective. Admire the little one in the pouch from a polite distance.', 'A very polite distance.']);
  api.talker(A, 'fuch_watcher', 'Bird Watcher Fen', 'birdkeeper', at.watcher, 'North of the high grass there is a gap in the brush. I followed a strange cry through it once and found trees older than the city.');

  api.sign(A, 'fuch_s_c', at.signC, 'SAFARI ZONE', 'Center Area. East to the red rocks, west to the marsh. Please do not feed the Rhyhorn. They will feed themselves.', at.signC[2]);
  api.sign(A, 'fuch_s_e', at.signE, 'EAST AREA', 'Area 1: Red Rock Rise. North to the high grass. Ridge trail to the northeast.', at.signE[2]);
  api.sign(A, 'fuch_s_n', at.signN, 'NORTH AREA', 'Area 2: High Grass. The Secret House lies to the west. Find it and claim your prize!', at.signN[2]);
  api.sign(A, 'fuch_s_w', at.signW, 'WEST AREA', 'Area 3: Marsh and Thicket. You are close now. South leads back to the gate.', at.signW[2]);
}
