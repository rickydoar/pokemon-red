import { G } from '../../../../state.js';
import { F, has } from '../layout/plan.js';
import { AT, GYM } from '../layout/gym.js';
import { goal, act } from './util.js';

// Sabrina's Gym.

export function gymGoal() {
  const inside = G.mode === 'play' && G.area?.id === 'saff_gym';
  const side = has(F.master) ? '' : 'Optional: the Fighting Dojo next door';
  if (inside && GYM.roomAt(G.player.x, G.player.z).id !== 'sanctum') return goal('Find the way through the warp tiles', 'saff_gym', AT.sabrina, { side });
  return goal('Defeat Sabrina', 'saff_gym', AT.sabrina, { side });
}

export default function gymStory(api) {
  const { say } = api;
  const t = (id, name, look, at, team, pre, post, after, o = {}) => api.trainer('saff_gym', id, name, look, at, team, pre, post, after, { sight: 4.5, turn: false, ...o });

  api.talker('saff_gym', 'saff_guide', 'Gym Guide', 'guide', AT.guide, () => (has('sabrina')
    ? 'Champion in the making! That new tile by the entrance goes straight to Sabrina now.'
    : ['Yo, future champ! Welcome to the strangest Gym in Kanto.', 'Each island floats on its own. Step on a glowing tile and you\'ll land somewhere else. Pick wrong and you\'ll be seeing me again.', 'Here\'s a tip: start with the tile on the left. And Sabrina\'s Psychic types hate Bug, Ghost and Dark moves.']));

  api.once('saff_gym', F.gymIntro, [0, 36], 6, async () => {
    api.sfx('psychic'); api.event('voice');
    await say('???', 'I foresaw your arrival, {name}.', 'Cross the stars between us. If your mind is clear, the way will open.');
  }, () => !has('sabrina'));

  t('saff_p1', 'Psychic Ione', 'psychic', AT.t1, [['kadabra', 37], ['slowbro', 37]], 'I knew you would step on that tile. I also know how this ends.', 'That was… not the ending I saw.', 'The tile to the north leads onward. I think. My visions are a bit fuzzy today.');
  t('saff_p2', 'Channeler Wren', 'channeler', AT.t4, [['haunter', 37], ['hypno', 38]], 'The spirits whisper that you are lost. Let me guide you… into defeat!', 'The spirits have gone very quiet.', 'The comet points east. Follow its tail.');
  t('saff_p3', 'Psychic Cassius', 'psychic2', AT.t2, [['mrmime', 38], ['exeggutor', 38]], 'Every possible future runs through this chamber. In most of them, I win.', 'Ah. One of the other futures.', 'Sabrina sees further than any of us. She has been waiting for you since morning.', { heal: 1 });
  t('saff_p4', 'Channeler Morrow', 'channeler2', AT.t3, [['jynx', 38], ['kadabra', 38], ['haunter', 39]], 'Beyond this star lies the sanctum. Beyond me lies nothing!', 'Beyond me lies… the sanctum, apparently.', 'Go on. She already knows you\'re coming.');

  api.talker('saff_gym', 'saff_lost', 'Dizzy Trainer', 'kid4', AT.lost, ['I\'ve been bouncing between these tiles for two days. I think that mirror just winked at me.', 'If you find the sleepy little island past the comet, look closely. One of its tiles is barely there.']);

  api.leader({
    area: 'saff_gym', id: 'sabrina', name: 'Sabrina', at: AT.sabrina, biome: 'psychic', badge: 'marsh', tm: 'tm_psychic', smart: 0.75,
    team: [
      ['kadabra', 38, ['psychic', 'shadowball', 'dazzlinggleam', 'recover']],
      ['mrmime', 38, ['psychic', 'dazzlinggleam', 'thunderbolt', 'thunderwave']],
      ['venomoth', 39, ['bugbuzz', 'psychic', 'sludgebomb', 'sleeppowder']],
      ['alakazam', 41, ['psychic', 'shadowball', 'aurasphere', 'dazzlinggleam']],
    ],
    before: async () => { api.event('awaken'); api.sfx('psychic'); },
    intro: ['I have watched this moment many times. In some visions you win. In most, you do not.', 'Since childhood I have bent spoons, moved stones and heard thoughts before they were spoken. I dislike fighting. But I will not hold back.', 'Show me which future is yours.'],
    win: ['So this is the future that was hidden from me.', 'Your bond with your Pokémon is something no vision can measure. Take the Marsh Badge.'],
    get after() { return [has('blaine') ? 'The fire on the southern island has already bowed to you. Your road leads on.' : 'The sea to the south is restless. I see fire on an island, and an old man with many questions.', 'Go well, {name}. For once, I look forward to being surprised.']; },
    then: async () => {
      act(api, 'sabrina', 'nod'); api.event('calm');
      await say('Sabrina', 'That TM holds Psychic, the purest form of my power.', 'I have opened a tile on the west side of this sanctum. It will carry you back to the entrance.');
    },
  });
}
