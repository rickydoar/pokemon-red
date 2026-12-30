import { GYM } from '../layout/gym.js';
import { goal, has, here, hooks, lastGymOpen } from '../util.js';

// Cinnabar Gym: answer a quiz machine to open its door, or beat the trainer who guards it.

const A = 'cin_gym';
const EARLY = 'The last Gym is back in Viridian City, but its leader only faces challengers with seven badges. Go win the rest!';

const QUESTIONS = [
  { q: 'Does a Fire Stone evolve Growlithe into Arcanine?', yes: true, why: 'Growlithe becomes Arcanine with a Fire Stone.' },
  { q: 'Does an Electric move do four times the damage to Gyarados?', yes: true, why: 'Gyarados is Water and Flying, so Electric hits it twice over.' },
  { q: 'Are Ground moves weak against Rapidash?', yes: false, why: 'Ground moves are super effective against Fire types like Rapidash.' },
  { q: 'Is a Fire move super effective against Kabuto?', yes: false, why: 'Kabuto is Rock and Water. Both shrug off fire.' },
];
// [name, look, team, before, after losing]
const FOES = [
  ['Super Nerd Pascal', 'nerd', [['vulpix', 40], ['growlithe', 41]], 'Wrong! My favourite answer. Now for the practical exam.', 'I need to recalculate.'],
  ['Burglar Flint', 'burglar', [['ponyta', 41], ['charmeleon', 41]], 'That buzzer means it\'s my turn. Hand over the prize money!', 'Robbed. I\'ve been robbed.'],
  ['Super Nerd Ohm', 'researcher', [['koffing', 40], ['ninetales', 42]], 'Incorrect! Allow me to demonstrate combustion.', 'Hypothesis disproven.'],
  ['Burglar Cinder', 'burglar2', [['rapidash', 42], ['weezing', 42]], 'Wrong answer, right victim. Let\'s see what you\'ve got.', 'Blaine\'s gonna dock my pay.'],
];
const AFTER = ['I study down here because nobody borrows my notes. Too warm.', 'I only rob people who flunk quizzes. Business is slow.', 'Next time I\'ll bring a Water type. As a control group.', 'Go on through. And don\'t mention the burglar thing to Blaine.'];

export const goals = {
  blaine() {
    const q = GYM.quiz.find((q) => !has(q.flag));
    if (here() !== A) return goal('Challenge Blaine at the Cinnabar Gym', A, q ? q.machine : GYM.blaine);
    if (q) return goal(`Solve Blaine's quiz (${q.i + 1}/${GYM.quiz.length})`, A, q.machine);
    return goal('Defeat Blaine at the Cinnabar Gym', A, GYM.blaine);
  },
};

export function story(api) {
  const { say, flag } = api;
  const open = (q) => { api.sfx('door'); api.mark(q.flag); };

  hooks.gymDoor = async () => {
    await say('', 'A heavy iron door, hot to the touch. The quiz machine beside it controls the lock.');
    return false;
  };

  api.talker(A, 'cin_guide', 'Gym Guide', 'guide', GYM.guide, () => (flag('blaine')
    ? lastGymOpen() ? 'Seven badges! You cooled off the hottest head in Kanto. Only the Viridian Gym is left.' : 'You cooled off the hottest head in Kanto! The Viridian Gym opens once you hold seven badges.'
    : ['Hey, champ in the making! Blaine tests brains before brawn.', 'Answer each quiz machine correctly and its door swings open. Get one wrong and the trainer on duty comes at you. Beat them and the door opens anyway.', 'Bring Water, Ground or Rock moves. And maybe a towel.']));

  GYM.quiz.forEach((q) => {
    const Q = QUESTIONS[q.i], [name, look, team, pre, post] = FOES[q.i];
    const n = api.trainer(A, q.trainer, name, look, q.foe, team, pre, post, AFTER[q.i], {
      sight: 0, turn: false, biome: 'volcano', smart: 0.6, heal: q.i === 1 || q.i === 3,
      then: async () => { if (!flag(q.flag)) { open(q); await say('', 'With a clank, the furnace door grinds open.'); } },
    });
    api.spot(A, 'cin_machine' + (q.i + 1), 'Use quiz machine', q.machine, async () => {
      if (flag(q.flag)) return say('', `The screen blinks "CLEARED". ${Q.why}`);
      api.sfx('select');
      const a = api.auto ? Q.yes : await api.choose(`Quiz ${q.i + 1}`, Q.q, [{ label: 'Yes', value: true }, { label: 'No', value: false }, { label: 'Leave', value: null }], { back: null });
      if (a === null || a === undefined) return;
      if (a === Q.yes) {
        api.sfx('level'); api.event('right', q.i); open(q);
        return say(`Quiz ${q.i + 1}`, `Correct! ${Q.why} The door is open.`);
      }
      api.sfx('debuff'); api.event('wrong', q.i);
      await say(`Quiz ${q.i + 1}`, `BZZT! Wrong! ${Q.why}`);
      if (flag('t_' + q.trainer)) { open(q); return say('', 'Nobody is left to challenge you. The door creaks open anyway.'); }
      await api.G.engage(n.id);
    }, { r: 2.6 });
  });

  api.leader({
    area: A, id: 'blaine', name: 'Blaine', at: GYM.blaine, biome: 'volcano', badge: 'volcano', tm: 'tm_fireblast', gift: [['firestone', 1]], smart: 0.75,
    team: [
      ['growlithe', 42, ['flamethrower', 'crunch', 'takedown', 'agility']],
      ['ponyta', 42, ['flamethrower', 'takedown', 'agility', 'willowisp']],
      ['rapidash', 44, ['flamethrower', 'megahorn', 'takedown', 'agility']],
      ['arcanine', 46, ['fireblast', 'extremespeed', 'crunch', 'flamethrower']],
    ],
    before: async () => { api.event('blaine'); api.sfx('fire'); },
    intro: ['Hah! So somebody finally dug my spare key out of that ruin. I was starting to enjoy the peace and quiet.', 'I\'m Blaine, the red-hot quiz master of Cinnabar! One last question, and this one has no multiple choice.', 'Can your team stand the heat? Let\'s find out!'],
    win: ['Fwoosh… and out I go. You doused me fair and square!', 'That was a battle with real fire in it. Take the Volcano Badge. You\'ve earned every spark.'],
    get after() { return ['Fire Blast burns hotter than anything else I know. Teach it to a partner with some spirit.', lastGymOpen() ? 'The eighth Gym is back in Viridian City. Its leader finally came home. Surf north from this island and you\'ll land right by Pallet Town.' : EARLY]; },
    then: () => say('Blaine', lastGymOpen() ? 'Seven badges now! Word is the Viridian Gym has opened its doors again. Take the pier on the north shore toward Pallet Town.' : EARLY),
  });
}
