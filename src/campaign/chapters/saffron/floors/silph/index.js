import { DUNGEONS, FLOORS } from '../../../../dungeons/floors.js';
import { arrival, mend } from '../../../../dungeons/kit.js';
import { F, has, freed } from '../../layout/plan.js';
import { AT1, AT2, AT3 } from '../../layout/silph.js';
import { AREAS } from './floors.js';
import { ID, autoDoor } from './plan.js';

// Added floors of Silph Co. Pure data and story, usable in Node. See README.md.
export const areas = AREAS;
export { AREAS };

const NOTE = { silph_9f: ' (Pokémon care)' };

/** The building directory, top floor first, three floors to a line. */
export function directory() {
  const l = [...DUNGEONS.silph.floors].reverse().map((f) => `${f.floor} ${f.title}${freed() ? '' : NOTE[f.id] || ''}`), out = [];
  for (let i = 0; i < l.length; i += 3) out.push(l.slice(i, i + 3).join(' · '));
  out[0] = 'SILPH CO. DIRECTORY. ' + out[0];
  return out;
}

const STOPS = { silph1: AT1.lift, silph2: AT2.lift, silph3: AT3.lift, ...Object.fromEntries(Object.entries(AREAS).map(([id, D]) => [id, D.at.lift])) };
const BANKS = [['2F – 5F', 2, 5], ['6F – 10F', 6, 10]];

/** The staff lift. Its eleven stops are split into banks so the menu fits on any screen. */
function staffLift(api) {
  const all = DUNGEONS.silph.floors.filter((f) => STOPS[f.id]);
  const opt = (f) => ({ label: f.sub, value: f.id });
  for (const here of all) api.spot(here.id, ID('lift_' + here.level), 'Use the lift', STOPS[here.id], async () => {
    if (!freed()) return api.say('', 'The lift is locked down. A red light reads "SECURITY HOLD".', 'It won\'t run again until Team Rocket is gone.');
    const others = all.filter((f) => f !== here);
    for (;;) {
      const top = others.filter((f) => f.level === 1), end = others.filter((f) => f.level === 11);
      const pick = await api.choose('', `Lift · ${here.sub}. Which floor?`, [
        ...top.map(opt), ...BANKS.map(([label], i) => ({ label, value: i })), ...end.map(opt), { label: 'Stay here', value: null },
      ], { back: null });
      if (pick === null || pick === undefined) return;
      let to = pick;
      if (typeof pick === 'number') {
        const [label, a, b] = BANKS[pick];
        to = await api.choose('', `${label}. Which floor?`, [...others.filter((f) => f.level >= a && f.level <= b).map(opt), { label: 'Back', value: null }], { back: null });
        if (!to) { if (api.auto) return; continue; }
      }
      api.sfx('select');
      await api.warp(to, ...arrival(api, to));
      return;
    }
  });
}

export function story(api) {
  const { say } = api;
  const held = () => !freed();
  const on = (n) => {
    const id = `silph_${n}f`, D = AREAS[id];
    return {
      id, D,
      grunt: (team, pre, post, o = {}) => api.grunt(id, D.key('grunt'), D.at.grunt, team, pre, post, { sight: 5.5, turn: false, ...o, when: held }),
      sci: (name, look, team, pre, post, after, o = {}) => api.trainer(id, D.key('sci'), name, look, D.at.sci, team, pre, post, after, { sight: 5.5, turn: false, ...o }),
      staff: (k, name, look, before, after) => api.talker(id, D.key(k), name, look, D.at[k], () => (freed() ? after : before)),
      look: (label, before, after = before) => api.spot(id, D.key('look'), label, D.at.look, () => say('', freed() ? after : before)),
    };
  };

  staffLift(api);
  // Anyone standing above a main-path door has passed it, so the way back down stays open.
  const GATES = [['saff_door1', 1], ['saff_door4', 7], ...Object.entries(AREAS).filter(([, D]) => D.plan.mainDoor).map(([id, D]) => [D.plan.mainDoor.id, FLOORS[id].level])];
  mend(api, 'silph', (flags, bag, id) => {
    let fixed = false;
    for (const [door, lv] of GATES) if (FLOORS[id].level > lv && !flags['b_' + door] && !flags.silph) { flags['b_' + door] = 1; fixed = true; }
    return fixed;
  });
  for (const [id, D] of Object.entries(AREAS)) if (D.plan.mainDoor) autoDoor(api, id, D.plan.mainDoor);

  const f2 = on(2);
  f2.staff('clerk', 'Showroom Host', 'clerk2',
    ['Welcome to the Silph showroom. Please admire the merchandise and ignore the armed customers.', 'The stairs to 3F are through the sales office to the east.'],
    'Our showroom is open again! The giant Poké Ball is for display only. People keep asking.');
  f2.look('Admire the display', 'A Poké Ball the size of a car. The plaque reads "THE FIRST SILPH BALL". Someone has stuck a Rocket sticker on the stand.', 'A Poké Ball the size of a car. The plaque reads "THE FIRST SILPH BALL". The sticker is gone and the stand gleams.');

  const f3 = on(3);
  f3.staff('artist', 'Designer', 'lass2',
    ['They ordered a redesign of every Poké Ball. All black, with a big red R. I told them it lacked warmth.', 'The way up is past the model shop. Take the warp pad on the north side.'],
    'I\'m designing a celebratory Poké Ball. It has confetti inside. Legal has concerns.');
  f3.look('Study the sketches', 'Dozens of sketches for next year\'s Poké Ball. One is square. Someone has written "WHY?" underneath.');
  f3.grunt([['raticate', 34], ['golbat', 34]], 'Hold still! I\'m taking my official portrait for the wanted posters.', 'You ruined my good side!');

  const f4 = on(4);
  f4.staff('coach', 'Coach Bram', 'coach',
    ['We test new gear on this court. Team Rocket tested it on us.', 'They missed the equipment store to the west. Help yourself to whatever is left.'],
    'The court is ours again. First lesson tomorrow: how to throw a Poké Ball without hitting the sprinklers.');
  f4.look('Read the scoreboard', 'SCOREBOARD. Silph Staff 0, Team Rocket 12. Underneath, in chalk: "They cheated."', 'SCOREBOARD. Silph Staff 1, Team Rocket 0. The winning point is credited to {name}.');

  const f5 = on(5);
  f5.staff('tech', 'Technician', 'engineer2',
    ['Every prototype on this line was meant for trainers. Now they\'re being crated up for Team Rocket.', 'The stairs up are in the test chamber, behind the Card Key shutter to the east. That warp pad in the corner only goes to storage.'],
    'Production is back on. We found forty Poké Balls with an R painted on. They\'re going in the recycling.');
  f5.sci('Researcher Quill', 'researcher', [['magnemite', 34], ['magneton', 35]], 'These rejects are mine now! A ball that explodes is still a kind of success.', 'Another failed experiment.', 'I\'m working on a ball that opens politely. Progress is slow.');

  const f6 = on(6);
  f6.staff('admin', 'Systems Admin', 'nerd',
    ['They tried to hack the mainframe. The password was "password". I\'m not proud.', 'The operations room is on its own network. And its own warp pad, over in the northwest corner.'],
    'I changed every password in the building. Then I forgot them. So, back to normal.');
  f6.look('Check the core', 'The storage core hums. A progress bar reads "COPYING ALL DATA… 3%". The admin has been quietly unplugging it.', 'The storage core hums contentedly. Every trainer\'s records are safe.');
  f6.sci('Researcher Byte', 'researcher2', [['voltorb', 35], ['electrode', 35]], 'I\'m archiving your defeat. It won\'t take much disk space.', 'Error 404: victory not found.', 'I restored the backups. Nobody will ever know about my browsing history.');

  const f8 = on(8);
  f8.staff('manager', 'Floor Manager', 'gentleman2',
    ['Their boss went up to 11F an hour ago. He didn\'t even knock.', 'If your team is tired, Ms. Aoki on 9F, just above us, knows how to look after Pokémon.'],
    'I\'ve scheduled a meeting to discuss the meeting about the incident. Attendance is mandatory.');
  f8.look('Read the honour roll', 'EMPLOYEE OF THE MONTH. Every portrait has been replaced with the same scowling Rocket grunt.', 'EMPLOYEE OF THE MONTH. The newest frame holds a hastily drawn picture of {name}.');
  f8.grunt([['machoke', 35], ['persian', 36]], 'Look at this office! Leather chair, corner view. I\'m management now.', 'I\'ve been downsized…', { look: 'rocket2' });

  const f9 = on(9);
  // The one free heal in the tower. As in the original game, it ends once Giovanni is beaten.
  api.npc(f9.id, f9.D.key('heal'), 'Ms. Aoki', 'clerk2', f9.D.at.heal, { r: 3, talk: async () => {
    if (freed() || has(F.giovanni)) return say('Ms. Aoki', 'Thank you for everything you did for us. The nap room is finally quiet again.');
    await say('Ms. Aoki', 'You look exhausted. This is where the staff come to nap. Let me take care of your Pokémon.');
    api.event('heal'); api.G.warpFlash('#fff6e0'); api.heal();
    await say('Ms. Aoki', 'There, your team is fully healed. Don\'t give up now!');
  } });
  f9.staff('barista', 'Barista', 'merchant',
    ['I\'ve been hiding behind the espresso machine. It hisses louder than they shout.', 'Ms. Aoki is hiding in the nap room to the west. She\'ll heal your team before you take the stairs on the north side of the garden.'],
    'One victory latte, on the house! I drew a little Poké Ball in the foam.');

  const f10 = on(10);
  f10.staff('guard', 'Security Guard', 'guard',
    ['They took my badge, my keys and my lunch. Mostly I miss the lunch.', 'Past the Card Key shutter to the north is the command room, and the last flight of stairs to 11F.'],
    'Back on duty. I\'m checking every ID twice now. Except yours. You\'re fine.');
  f10.grunt([['arbok', 36], ['weezing', 37]], 'Checkpoint! Nobody reaches the boss without going through me.', 'The boss is going to hear about this. From you, apparently.', { must: 7 });
  f10.look('Check the monitors', 'Every camera in the tower feeds this table. On the 11F feed, a man in a dark suit paces the boardroom.', 'Every camera in the tower feeds this table. On 2F, someone is dancing in the showroom.');
}
