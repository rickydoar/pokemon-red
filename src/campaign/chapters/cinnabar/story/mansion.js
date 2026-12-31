import { G } from '../../../../state.js';
import { FLOORS, MANOR, SW, switched, released, roomAt, nextStatue, syncDoors } from '../layout/mansion.js';
import { goal, here, hooks } from '../util.js';
import { sideHint } from './town.js';

// The Pokémon Mansion: statue switches, the founder's diary and the Secret Key.

export const goals = {
  secretkey() {
    const fl = here(), side = sideHint();
    if (!FLOORS[fl]) return goal(fl === 'k_cinnabar' || fl?.startsWith('cin_') || fl?.startsWith('mansion') ? 'Search the Pokémon Mansion for the Gym key' : 'Cross the sea to Cinnabar Island', 'mansion2', MANOR.key, { side });
    const F = FLOORS[fl], st = nextStatue(fl, roomAt(fl, G.player.x, G.player.z), F.exit);
    if (st) return goal('Find a statue switch to shift the doors', fl, st, { side });
    if (F.hint) return goal(F.hint, 'mansion2', MANOR.key, { side });
    if (fl === 'mansion1') return goal('Find the stairs up to the guest wing', 'mansion2', MANOR.key, { side });
    return goal('Take the Secret Key', 'mansion2', MANOR.key, { side });
  },
};

const DIARY = [
  ['A soot-stained diary lies open. "March 3. The expedition came home from the southern jungle today. In a clearing where no bird sang, we glimpsed something small and pink."', '"It watched us without fear, as if it already knew our names. We have called it Mew."'],
  ['"April 19. Mew is gone again, but it left a single eyelash on my sleeve. Under the lens, its cells hold the pattern of every Pokémon I have ever studied."', '"The sponsors arrived within the week. They want more than a discovery. They want a weapon."'],
  ['"June 8. Against my better judgment, we began. If Mew carries the seed of all life, perhaps we can grow a second one. The team has started calling the project Mewtwo."', '"I tell myself this is science. I have stopped sleeping."'],
  ['"August 30. Mewtwo opened its eyes today. Every gauge in the wing burst at once. It looked straight through the glass and I heard its voice inside my own head."', '"It asked one thing: why?"'],
  ['"October 12. We fitted restraints to calm it. Mewtwo grows stronger and angrier by the day. Mew was gentle because it was free. We have taught this one only cages."', '"I have written to the sponsors to end the project. They sent guards instead."'],
  ['The last page is scorched and hurried. "November 2. The tank is cracking. I dismissed the staff an hour ago. Whatever happens tonight is my doing."', '"If anyone reads this: Mewtwo fled north, toward the deep cave near Cerulean. Do not follow unless you are ready. And if you ever meet Mew, let it be."'],
];

export function story(api) {
  const { say, flag } = api;
  const apply = () => { syncDoors(); G.campaign?.sync(); G.refreshNpcs?.(); };

  hooks.manorDoor = async (api, b) => {
    await say('', `This ${b.door === 'b' ? 'orange' : 'blue'} shutter only rises while the statues' eyes glow ${b.door === 'b' ? 'orange' : 'blue'}. A statue switch nearby must control it.`);
    return false;
  };

  for (const [fl, F] of Object.entries(FLOORS)) {
    api.onEnter(fl, () => { apply(); });
    for (const [room, at] of Object.entries(F.statues)) {
      api.spot(fl, F.tag ? `cin_fl_m_st${F.tag}_${room}` : `cin_st_${fl}_${room}`, 'Inspect statue', at, async () => {
        if (released()) return say('', 'The statue\'s eyes are dark. Every shutter in the mansion stands open now.');
        if (!flag('cin_statue_seen')) { api.setFlag('cin_statue_seen'); await say('', 'A stone statue of a Pokémon guards this room. Its eyes glow faintly, and there is a worn switch hidden in its base.'); }
        if (!api.auto && !await api.ask('', 'Press the hidden switch?')) return;
        api.sfx('push'); api.setFlag(SW, switched() ? 0 : 1); G.dirty = true; apply(); api.event('switch', switched());
        await api.wait(0.5);
        await say('', switched() ? 'Click! The statue\'s eyes blaze orange. Orange shutters rise across the mansion as the blue ones slam down.' : 'Click! The statue\'s eyes cool to blue. Blue shutters rise as the orange ones slam down.');
      }, { r: 2.8 });
    }
  }

  MANOR.diaries.forEach(([fl, x, z], i) => api.spot(fl, 'cin_diary' + i, 'Read diary', [x, z], async () => {
    await say('', ...DIARY[i]);
    if (flag('cin_diary' + i)) return;
    api.mark('cin_diary' + i);
    const n = MANOR.diaries.filter((_, k) => flag('cin_diary' + k)).length;
    if (n === MANOR.diaries.length) {
      await say('', 'You have read every surviving page. Tucked inside the cover of this one is a brittle envelope marked "For whoever finishes my account."');
      await api.item('maxrevive', 2);
    } else api.toast(`Diary pages read: ${n}/${MANOR.diaries.length}`);
  }, { r: 2.8 }));

  api.once('mansion1', 'cin_manor_in', [0, 20], 6, () => say('', 'Ash drifts through the broken roof. Deep inside the house, old machinery is still humming.'), () => !flag('secretkey'));

  api.npc('mansion1', 'cin_survivor', 'Researcher Imre', 'researcher2', MANOR.survivor, { talk: async () => {
    if (flag('secretkey')) return say('Researcher Imre', 'You found the key and opened the whole place up? Remarkable. I\'ll be right behind you. Eventually.');
    await say('Researcher Imre', 'Careful in here! I came to salvage the old research notes, but this house is a puzzle box.', 'The statues have switches in them. Press one and half the shutters open while the other half slam shut. Every wing has at least one statue, so you can always switch back.', 'Blaine dropped his spare key somewhere in the secret laboratory under the house. The only way down is a hidden stairwell in the attic, so start with the stairs in the northwest corner. Here, take these. You look braver than I feel.');
    if (!flag('cin_imre')) { api.mark('cin_imre'); await api.item('hyperpotion', 2); }
  } });

  const T = MANOR.trainers, o = { biome: 'mansion', sight: 6, turn: false, smart: 0.55 };
  api.trainer('mansion1', 'cin_m1', 'Burglar Rook', 'burglar', T.t1, [['growlithe', 40], ['charmeleon', 40]], 'Hands off! I\'m looting this dining room.', 'Fine, keep the candlesticks. They\'re melted anyway.', 'The good stuff is deeper in. Past too many doors for my taste.', o);
  api.trainer('mansion1', 'cin_m2', 'Scientist Voss', 'researcher', T.t2, [['magneton', 40], ['weezing', 41]], 'Stop right there. This wing is restricted to my research team.', 'Your data is… persuasive.', 'Those diaries tell a story the sponsors paid to bury.', { ...o, must: 7, heal: 1 });
  api.trainer('mansion2', 'cin_m3', 'Scientist Hale', 'researcher2', T.t3, [['electrode', 41], ['muk', 41]], 'An intruder in the archive? I\'ll have to erase you from the record.', 'Consider the record amended.', 'Read the diaries if you like. I wish I hadn\'t.', o);
  api.trainer('mansion2', 'cin_m4', 'Burglar Sly', 'burglar2', T.t4, [['ninetales', 42], ['raticate', 41], ['ponyta', 41]], 'Looking for a key? I saw it first. Finders keepers!', 'Okay! Okay. It\'s all yours.', 'That broken tank gives me the creeps. Take the key and let\'s both get out.', { ...o, must: 7, heal: 1 });

  // required fights catch anyone crossing their room
  const guard = (fl, id, room) => api.trigger(fl, (p) => {
    const [x0, z0, x1, z1] = FLOORS[fl].rooms[room];
    return !flag('t_' + id) && p.x > x0 + 3 && p.x < x1 - 3 && p.z > z0 && p.z < z1 && (() => G.engage(id));
  });
  guard('mansion1', 'cin_m2', 'gallery'); guard('mansion2', 'cin_m4', 'core');

  api.mon('mansion1', 'cin_vaultmon', 'ninetales', MANOR.mon, { talk: async () => {
    api.cry(api.DEX.ninetales.no);
    await say('', 'An old Ninetales keeps watch over the founder\'s keepsakes. It studies you for a long moment, then lowers its head.');
  } });

  api.pickup('mansion2', 'cin_key', MANOR.key, 'secretkey', 1, { label: 'Take the Secret Key', r: 2.8, when: () => !flag('secretkey'), then: async () => {
    api.mark('secretkey'); apply(); api.event('release'); api.sfx('bighit');
    await say('', 'A brass tag on the key reads "Cinnabar Gym". As you lift it, the old machinery winds down and every shutter in the mansion rolls open.', 'A service lift hums to life on the south side of the chamber. It should lead straight back to the foyer.');
  } });
}
