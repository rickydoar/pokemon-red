import D from '../layout/warden.js';
import safari from '../layout/safari.js';
import { F, flag, has, goal, side } from '../common.js';

const A = 'warden_house', at = D.at;

export const goals = {
  strength: () => (has('goldteeth') || flag(F.teeth) ? goal(A, at.warden, "Return the Warden's Gold Teeth", { side: side() })
    : goal('k_safari', flag('fuch_teethbull') ? safari.at.teeth : [104, -27.5], "Find the Warden's Gold Teeth in the Safari Zone", { side: 'Take the east track to Sunbaked Ridge' })),
};

export function story(api) {
  const { say } = api;
  const W = 'Warden Baoba';
  api.npc(A, 'fuch_warden', W, 'safariman', at.warden, { r: 3.2, talk: async () => {
    if (flag('strength')) {
      if (!has('hm_strength')) await api.item('hm_strength');
      return say(W, flag('b_fuch_warden_rock') ? 'Ha! You shifted my boulder. I have been meaning to tidy that storeroom since spring.' : 'Try out that Strength on the boulder by my storeroom. Whatever is in there is yours. I forgot what it was years ago.');
    }
    // the teeth, or proof they were found, in case they went missing from the bag
    if (!has('goldteeth') && !flag(F.teeth)) {
      return say(W, ['Hif fuff hefifoo!', 'Hah heef... mah teef! Fafari! Norf eaft!', '|He points at his empty gums, then north toward the Safari Zone, then rather urgently to the east.']);
    }
    await say(W, 'Iff... iff fah...?', '|You hold out the Gold Teeth. The warden pops them in with a satisfied click.');
    if (has('goldteeth')) api.give('goldteeth', -1);
    api.sfx('pop');
    await say(W, ['Ahh! Consonants! How I missed you.', 'Thank you, youngster. I laughed at a Rhyhorn sneezing and out they flew. Then the brute sat on them and would not budge.', 'Nobody could understand a word I said. My assistant brought me a sandwich, a ladder and a live Magikarp.', 'Let me repay you properly.']);
    if (!has('hm_strength')) await api.item('hm_strength');
    api.mark('strength');
    await say(W, 'Teach Strength to one of your Pokémon from your bag and it can shove aside the heaviest boulders. There is one blocking my storeroom if you would like to practice.');
  } });

  api.talker(A, 'fuch_aide', 'Assistant Juno', 'researcher2', at.aide, () => flag('strength')
    ? ['I can understand him again. Honestly, I got more done when I could not.']
    : ['The warden lost his Gold Teeth somewhere in the Safari Zone. I think he said the ridge in the northeast.', 'Or "porridge in the yeast". It has been a long week.']);
  api.mon(A, 'fuch_wpet', 'slowpoke', at.pet, { talk: async () => { api.cry(api.DEX.slowpoke.no); await say('', 'The warden\'s Slowpoke stares at you. Some time later, it blinks.'); } });
  api.spot(A, 'fuch_display', 'Look at the display', at.display, () => say('', 'Shelves of Safari curiosities: a shed Arbok skin, a cracked Exeggcute shell and a jar labelled "Do not open. Again."'), { r: 2.4 });
}
