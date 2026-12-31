import { FOAM, dammed } from '../layout/seafoam.js';
import { hooks, S } from '../util.js';
import { legend } from '../../../legends/index.js';

// Seafoam Islands B4F: dam the torrent with boulders and face Articuno.

const A = 'seafoam';
const pushed = (flag) => (flag('b_cin_ice_w') ? 1 : 0) + (flag('b_cin_ice_e') ? 1 : 0);

export function story(api) {
  const { say, flag } = api;

  const calm = async () => {
    api.sfx('bighit'); api.mark('cin_dammed'); api.event('dam', 2); await api.wait(2);
    await say('', 'With both channels plugged, the roar of the torrent dies away. Ice creeps across the still water.');
  };
  hooks.dam = async () => {
    if (dammed()) return calm();
    api.sfx('splash'); api.event('dam', 1);
    await say('', 'The boulder drops into the pit and plugs a channel below. The torrent sounds a little weaker. There must be another pit on the far side.');
  };
  hooks.torrent = async () => {
    if (dammed()) { await calm(); return false; }
    await say('', 'A ferocious current tears through the channel. Even a strong swimmer would be swept away.',
      pushed(flag) ? 'It has slowed since you plugged one channel. Another pit must lie on the other side of this cavern.' : 'Side tunnels run off east and west. Perhaps the water can be dammed from there.');
    return false;
  };
  api.onEnter(A, () => { if (dammed() && !flag('cin_dammed')) api.mark('cin_dammed'); });

  api.sign(A, 'cin_foamsign', FOAM.sign, 'DANGER', '"B4F, the lowest floor. Fierce currents ahead. Push the boulders into the pits to stem the flow. — Seafoam Survey Team"', S);
  api.npc(A, 'cin_glaciologist', 'Glaciologist Edda', 'researcher2', FOAM.guide, { talk: async () => {
    if (flag('cin_articuno')) return say('Glaciologist Edda', 'The frost patterns changed the moment you came back. I have enough readings for a lifetime.');
    await say('Glaciologist Edda', api.held('hm_strength')
      ? 'You know how to shift boulders? Splendid. The old survey team swore that dropping two of them into the right pits would tame the torrent further in.'
      : 'Turn back unless you can move boulders. You\'ll need the Strength technique from the Safari warden in Fuchsia.');
  } });

  const o = { biome: 'ice', sight: 6, turn: false, smart: 0.55 };
  api.trainer(A, 'cin_i1', 'Ace Trainer Sigrid', 'acetrainer', FOAM.trainer1, [['dewgong', 42], ['jynx', 42]], 'Only the toughest trainers brave this cold. Prove you belong.', 'You\'ve got the grit. Keep going.', 'They say Articuno appears to those who never give up.', o);
  api.trainer(A, 'cin_i2', 'Black Belt Tor', 'blackbelt', FOAM.trainer2, [['machoke', 42], ['hitmonlee', 43]], 'I train under freezing waterfalls! Hoo-ah!', 'My spirit is warm. My toes are not.', 'I tried to swim that torrent once. They fished me out near Fuchsia.', o);

  api.mon(A, 'cin_grottomon', 'jynx', FOAM.grottoMon, { talk: async () => {
    api.cry(api.DEX.jynx.no);
    await say('', 'Jynx is practicing a slow dance for an audience of icicles. It does not appreciate the interruption, but carries on.');
  } });

  legend(api, {
    area: A, id: 'articuno', lv: 50, at: FOAM.articuno, moves: 'icebeam blizzard airslash agility', biome: 'ice',
    wake: 'articuno', calm: 'articuno', r: 5, scale: 2, solid: 1.4,
    intro: 'The great bird of ice unfolds its wings, and snow whirls through the cavern.',
    farewell: {
      caught: 'A hush settles over the Seafoam Islands. The long winter here feels a little gentler.',
      beaten: 'Articuno cries out once and vanishes into a storm of glittering snow. Only a single feather remains on the empty roost.',
      fled: 'You retreat through the swirling snow. When it settles, Articuno has flown away for good, leaving one feather behind.',
      lost: 'You wake with frost still clinging to your sleeves. Somehow you know that Articuno has left its roost and will not return.',
    },
  });
}
