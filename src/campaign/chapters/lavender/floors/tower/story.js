import { shortcut, mend } from '../../../../dungeons/kit.js';
import { F } from '../../layout/flags.js';
import { hasScope, critter } from '../../story/common.js';
import { F1, F3, F4, F6, stairOpen, calm } from './plan.js';

// People, trainers and inspectable details of the added tower floors.

/** Picks a line for how far the tower's story has come. */
const mood = (before, seen, peace) => () => (calm() ? peace : stairOpen() ? seen : before);
const OPTIONAL = { sight: 5.5, turn: false, biome: 'tower' };

export function floorStory(api) {
  // Older saves that are past the ghost always carry its flag, which opens the keepers' stair.
  mend(api, 'tower', (f) => {
    if (f[F.ghost] || !(f[F.revealed] || f[F.marowak] || f[F.flute])) return false;
    f[F.ghost] = 1; return true;
  });
  entrance(api); candles(api); rows(api); gallery(api);
}

function gate(api, area, id, at, to, where) {
  shortcut(api, area, id, at, to, {
    label: `Take the keepers' stair to ${where}`, r: 3, needs: stairOpen,
    ask: `The keepers' stair winds straight to ${where}. Take it?`,
    shut: ['An iron gate bars a narrow stair. A card reads "Keepers only. Sealed while the spirits stir."', 'Whoever climbed far enough to meet that spirit might find the seal loosened.'],
  });
}

function entrance(api) {
  const { say, talker } = api, A = 'tower_1f', P = F1.spots;
  talker(A, 'lav_fl_t_desk', 'Receptionist', 'clerk2', P.reception, () => {
    if (calm()) return ['Welcome back! The whole tower feels lighter today.', 'The keepers\' stair in the east waiting room will carry you up to 6F whenever you like.'];
    if (stairOpen()) return [hasScope() ? 'Is that a Silph Scope? Then you may finally reach Mr. Fuji.' : 'You saw the ghost on 7F? Oh, you poor thing.', 'That spirit loosened the seal on the keepers\' stair in the east waiting room. It leads straight up to 6F.'];
    return ['Welcome to Pokémon Tower. We have seven floors of memorials.', 'Please be careful above 2F. Wild spirits drift between the graves, and our channelers haven\'t been themselves.', 'It\'s a long climb. Bring plenty of Potions, and look for the warded circle on 5F if your team needs rest.'];
  }, { r: 3.8 });
  api.spot(A, 'lav_fl_t_board', 'Read directory', P.board, () => say('', ['"POKÉMON TOWER. 1F Entrance Hall. 2F Mourners\' Hall. 3F Hall of Candles. 4F Whispering Rows."', '"5F Warded Circle. 6F Restless Gallery. 7F Summit Shrine. Please speak softly."']));
  talker(A, 'lav_fl_t_m1', 'Mourner', 'oldman', P.m1, mood(
    'My Growlithe won\'t climb a single step today. He\'s never been afraid of anything, except the vacuum.',
    'Still growling at the ceiling, old boy? I know. I know.',
    'Look at that tail go. I think he can tell the tower is at peace.'));
  critter(api, A, 'lav_fl_t_growl', 'growlithe', P.mon, mood('Growlithe presses close to its trainer and whimpers at the stairs.', 'Growlithe sniffs the air and gives a low, uneasy whine.', 'Growlithe wags its tail and licks your hand.'), { mood: calm });
  talker(A, 'lav_fl_t_m2', 'Mourner', 'beauty', P.m2, 'I brought white chrysanthemums for my Pidgeotto. She used to steal them from the neighbors, so it seemed right.');
  api.spot(A, 'lav_fl_t_altar', 'Read the guest book', P.altar, () => say('', ['Pages of thanks, apologies and small jokes left for old friends.', 'The newest entry, in a shaky hand: "For Cubone\'s mother. I am going up to sit with her. — Fuji"']));
  talker(A, 'lav_fl_t_m3', 'Mourner', 'gentleman', P.m3, mood(
    'That gate leads to the keepers\' stair. They sealed it when the trouble started upstairs.',
    'The keepers\' gate swung open by itself a while ago. I\'m staying right here on this bench, thank you.',
    'I\'ll take the long way up today. My knees complain, but the walk gives me time to remember.'));
  gate(api, A, 'lav_fl_t_gate1', P.gate, 'tower_6f', '6F');
}

function candles(api) {
  const { say, talker } = api, A = 'tower_3f', P = F3.spots;
  api.spot(A, 'lav_fl_t_ledger', 'Read the ledger', P.altar, () => say('', 'A ledger of every candle lit on this floor, kept by generations of keepers. Beside one name, a note in fresh ink: "Burning since midnight. Nobody lit it."'));
  talker(A, 'lav_fl_t_keeper', 'Channeler Maren', 'channeler2', P.keeper, mood(
    ['Every candle on this floor is written in that ledger.', 'I keep the candles lit. Lately some of them light themselves.'],
    ['You came back down in a hurry.', 'Whatever you met upstairs, it shook wax off every candle on this floor.'],
    'Every flame burns straight and still. For once I get to write "nothing unusual" in the ledger.'));
  api.spot(A, 'lav_fl_t_pyramid', 'Inspect candles', P.pyramid, () => say('', 'Hundreds of candles climb the stone tiers. Each one was lit by someone who remembered.'));
  talker(A, 'lav_fl_t_m4', 'Mourner', 'granny', P.mourner, ['I light one candle for each year my Meowth spent napping on my newspaper. That\'s fourteen candles.', 'Going up, dear? The stairs to 4F are in the northwest corner.']);
  api.trainer(A, 'lav_fl_t_ch1', 'Channeler Ember', 'channeler', P.trainer, [['gastly', 22], ['gastly', 23]],
    'The flames… want… company…', 'Oh! I nearly singed my sleeves.',
    'I came in here to fetch more candles. How long was I staring at that wall?', OPTIONAL);
}

function rows(api) {
  const { say, talker } = api, A = 'tower_4f', P = F4.spots;
  api.spot(A, 'lav_fl_t_whisper', 'Listen closely', P.whisper, () => say('', calm()
    ? 'You hold your breath. Only a soft, contented hush answers.'
    : 'Faint voices slip between the stones. "…up… higher… she is waiting…" A cold draught tugs from the northwest corner.'));
  api.spot(A, 'lav_fl_t_cryptst', 'Read old stone', P.crypt, () => say('', '"The first stone laid in this tower. May every friend who rests here be remembered by name." The names below have worn smooth.'));
  talker(A, 'lav_fl_t_m5', 'Lost Visitor', 'nerd', P.visitor, mood(
    ['I\'ve walked past this same grave four times. Or four graves that look the same. I\'d rather it were the second.', 'Someone told me the stairs to 5F are in the northeast corner. I\'ve been circling toward them ever since.'],
    'Did you hear that wail from upstairs? I\'m going to stand very still until it forgets me.',
    'Found my way at last! It helps when the mist stops rearranging itself.'));
  api.trainer(A, 'lav_fl_t_ch2', 'Channeler Sable', 'channeler2', P.trainer, [['gastly', 23], ['gastly', 24]],
    'Hush… hush… they\'re listening…', 'The whispering stopped. Was that me?',
    'The voices kept asking for a child. I think someone up there has lost one.', OPTIONAL);
}

function gallery(api) {
  const { say, talker } = api, A = 'tower_6f', P = F6.spots;
  gate(api, A, 'lav_fl_t_gate6', P.gate, 'tower_1f', '1F');
  api.spot(A, 'lav_fl_t_seal', 'Inspect sealed tomb', P.seal, () => say('', calm()
    ? 'The old ward on the mausoleum door has gone quiet. The stones that drifted around it have come back down.'
    : ['A great ward seals the mausoleum. Pebbles lift off the floor around it and hang in the air.', 'Something on the floor above is grieving hard enough to shake the stone.']));
  talker(A, 'lav_fl_t_medium', 'Channeler Rue', 'channeler', P.medium, mood(
    ['I\'m myself. Mostly. Don\'t look at me like that.', 'The keepers\' stair by the way up to 7F runs all the way down to 1F, but its seal only yields to someone who has faced the spirit.'],
    ['You faced it! I felt the seal on the keepers\' stair give way.', 'The gate is just east of the stairs to 7F. It will take you straight down to 1F.'],
    'The stones have settled. I\'ll spend the week putting them back where they belong.'));
  api.trainer(A, 'lav_fl_t_ch3', 'Channeler Morrigan', 'channeler2', P.trainer, [['gastly', 25], ['haunter', 26]],
    'Rise… all of you… RISE!', 'Put the rocks down, Morrigan. Put them down.',
    'Those men in black left their gear all over this room. No wonder the spirits are furious.', OPTIONAL);
}
