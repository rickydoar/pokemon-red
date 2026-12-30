import { LAB } from '../layout/lab.js';

// Cinnabar Lab: revives fossils and Old Amber.

const A = 'cin_lab';
const FOSSILS = [
  ['helix', 'omanyte', 30], ['dome', 'kabuto', 30], ['amber', 'aerodactyl', 35],
];
const MOVES = { aerodactyl: ['rockslide', 'wingattack', 'crunch', 'agility'] };

export function story(api) {
  const { say, flag, ITEMS, DEX } = api;
  const who = 'Dr. Sorel';

  const revive = async () => {
    const mine = FOSSILS.filter(([f]) => api.count(f));
    if (!mine.length) {
      api.mark('cin_amber_hint');
      const done = FOSSILS.some(([f]) => flag('cin_rev_' + f));
      await say(who, done ? 'How are our ancient guests settling in? Feed them well. They have a few million years of appetite.' : 'Welcome to the Cinnabar Lab! That chamber behind me coaxes living Pokémon out of fossils. Helix, Dome, even amber.');
      if (!flag('cin_amber')) await say(who, 'Speaking of amber, our scouts spotted a piece glowing in the Petrified Grove. Follow the Ash Walk behind the old mansion and take the fork north.');
      if (!flag('cin_nils_done')) await say(who, 'And a collector named Nils has been camped near the Pokémon Center, boasting about a fossil from Mt. Moon.');
      return;
    }
    await say(who, mine.length > 1 ? 'Oh my. You brought me a whole prehistoric collection!' : `Is that ${mine[0][0] === 'amber' ? 'Old Amber' : 'a ' + ITEMS[mine[0][0]].name}? Genuine, too! My hands are shaking.`);
    const pick = mine.length === 1
      ? (await api.ask(who, `Shall I revive the ${ITEMS[mine[0][0]].name}?`)) && mine[0]
      : await api.choose(who, 'Which one shall I revive?', [...mine.map((f) => ({ label: ITEMS[f[0]].name, value: f })), { label: 'Not now', value: null }], { back: null });
    if (!pick) return say(who, 'It has waited this long. It can wait a little longer.');
    const [f, id, lv] = pick;
    await say(who, 'Stand back, please. Further. Perfect.');
    api.give(f, -1); api.setFlag('cin_rev_' + f); if (f !== 'amber') api.setFlag('revived');
    api.sfx('surge'); api.event('revive', id); await api.wait(1.6); api.G.warpFlash('#ffe8b0'); await api.wait(0.5);
    api.cry(DEX[id].no);
    await say('', `Light swirls through the chamber, and ${DEX[id].name} stirs awake for the first time in ages!`);
    await api.giveMon(id, lv, { iv: 26, ...(MOVES[id] && { moves: MOVES[id] }) });
    api.mark('cin_rev_' + f);
    await say(who, id === 'aerodactyl' ? 'Magnificent! Terrifying, but magnificent. Please walk it outside.' : 'Look at it go! It remembers the sea already.');
  };

  api.npc(A, 'cin_sorel', who, 'researcher', LAB.doctor, { r: 3.2, talk: revive });
  api.spot(A, 'cin_chamber', 'Inspect revival chamber', LAB.chamber, revive, { r: 3.4 });

  api.spot(A, 'cin_display', 'Inspect fossil display', LAB.display, () => say('', 'Casts of a Helix Fossil and a Dome Fossil rest on velvet. The card reads: "Omanyte and Kabuto swam these seas before the volcano was born."'), { r: 3 });
  api.spot(A, 'cin_board', 'Read research board', LAB.board, () => say('', 'Notes cover the board. "Eevee + Fire Stone = Flareon. Eevee + Water Stone = Vaporeon. Eevee + Thunder Stone = Jolteon."', 'Underneath, someone has added: "Stop testing this on the office Eevee."'), { r: 3 });
  api.spot(A, 'cin_photo', 'Look at photograph', LAB.photo, () => say('', 'A faded photograph of the lab\'s founder shaking hands with a younger Blaine. On the back: "To the friend who kept my secrets. Burn this."'), { r: 3 });

  api.npc(A, 'cin_trader', 'Breeder Lune', 'beauty2', LAB.trader, { talk: async () => {
    if (flag('cin_eevee')) return say('Breeder Lune', 'Fire, Water or Thunder. Whichever stone you choose, Eevee will be wonderful.');
    await say('Breeder Lune', 'We study how Eevee adapts to its surroundings. This little one keeps sneaking out to watch trainers go by.');
    if (!await api.ask('Breeder Lune', 'Would you raise this Eevee?')) return say('Breeder Lune', 'It will be waiting. Probably by the door.');
    api.mark('cin_eevee'); await api.giveMon('eevee', 30);
  } });
  api.talker(A, 'cin_student', 'Student Ravi', 'nerd2', LAB.student, ['I\'m cramming for Blaine\'s quiz. Did you know Electric moves hit Gyarados four times as hard?', 'And Ground beats Fire, while Fire barely warms up a Rock and Water type like Kabuto. Write that down. I did. Twice.']);
  api.talker(A, 'cin_aide', 'Aide Moss', 'aide', LAB.aide, () => (flag('cin_articuno') ? 'Seismic readings from the Seafoam Islands went quiet. You wouldn\'t know anything about that?' : 'Our instruments keep picking up a cold spot deep in the Seafoam Islands, east of here. Something powerful lives down there.'));
  api.mon(A, 'cin_labmon', 'eevee', LAB.pet, { when: () => !flag('cin_eevee'), talk: async () => { api.cry(DEX.eevee.no); await say('', 'Eevee sniffs your bag hopefully.'); } });
}
