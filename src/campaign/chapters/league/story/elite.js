import { DEX } from '../../../../data.js';
import { ELITE } from '../layout/elite.js';
import { stage, guard, mon, dist } from './kit.js';
import { rivalTeam } from './rival.js';

// `soft` scales the damage a member deals (0.85 by default). The first two hit harder so the climb to Lance is even.
const FOUR = {
  lorelei: {
    name: 'Lorelei', soft: 1,
    team: () => [mon('dewgong', 50, 'icebeam surf bodyslam aquajet'), mon('cloyster', 50, 'icebeam hydropump aurorabeam poisonjab'), mon('slowbro', 51, 'psychic surf icebeam amnesia'), mon('jynx', 51, 'icebeam psychic shadowball aurasphere'), mon('lapras', 52, 'icebeam hydropump thunderbolt bodyslam')],
    intro: ['Mind your footing. The floor in here has claimed more challengers than my team has.', 'I am Lorelei, first of the Elite Four. Ice rewards patience, and I have all winter.', 'Come. Let us see how long your resolve stays warm.'],
    win: ['A thaw, in my own hall. How unexpected.', 'Walk on, challenger. The cold was only the welcome.'],
    after: 'Keep that fire burning. Bruno is next, and he does not hold back.',
  },
  bruno: {
    name: 'Bruno', soft: 1,
    team: () => [mon('onix', 51, 'earthquake stoneedge ironhead crunch'), mon('primeape', 52, 'crosschop stoneedge earthquake icepunch'), mon('hitmonchan', 52, 'crosschop firepunch icepunch thunderpunch'), mon('hitmonlee', 52, 'highjumpkick stoneedge earthquake poisonjab'), mon('machamp', 54, 'crosschop stoneedge earthquake icepunch')],
    intro: ['Stop there. Breathe. Feel the stone under your feet.', 'I am Bruno. Every boulder in this hall, my partners and I carried up the mountain ourselves.', 'Now show me what you carried up here! Hah!'],
    win: ['Ha! Knocked flat on my own floor!', 'Strength met strength, and yours held. The next hall is yours to enter.'],
    after: 'I will return to the mountains and train twice as hard.',
  },
  agatha: {
    name: 'Agatha', heal: 1,
    team: () => [mon('gengar', 54, 'shadowball sludgebomb hypnosis thunderbolt'), mon('golbat', 54, 'airslash poisonjab crunch confuseray'), mon('haunter', 54, 'shadowball sludgebomb darkpulse hypnosis'), mon('arbok', 55, 'poisonjab earthquake crunch ironhead'), mon('gengar', 56, 'shadowball sludgebomb psychic thunderbolt')],
    intro: ['Hee hee. Don\'t jump at shadows, child. Jump at what casts them.', 'I am Agatha. Samuel Oak and I traded blows long before you were born, back when he cared more for winning than for notebooks.', 'Let\'s find out whether his favorite student has any bite.'],
    win: ['Well, well. My ghosts are sulking.', 'Perhaps the old man hasn\'t lost his eye after all. Catch your breath, then off with you.'],
    after: 'Tell Oak an old rival says hello. Or don\'t. He\'ll know.',
  },
  lance: {
    name: 'Lance', heal: 1,
    team: (api) => [mon('gyarados', 55, 'waterfall crunch icebeam earthquake'), mon(api.or('dragonair', 'kingler'), 55, api.or('dragonair', '') ? 'dragonpulse thunderwave surf icebeam' : 'crabhammer xscissor rockslide icebeam'), mon('aerodactyl', 56, 'stoneedge crunch dragonclaw aerialace'), mon('charizard', 56, 'flamethrower dragonclaw airslash earthquake'), mon(api.or('dragonite', 'gyarados'), 58, api.or('dragonite', '') ? 'dragonclaw hurricane firepunch hyperbeam' : 'waterfall hurricane crunch hyperbeam')],
    intro: ['So you are {name}. Word of you crossed this chasm long before you did.', 'I am Lance, last of the Elite Four. My partners carry the blood and fury of dragons.', 'Three halls brought you here. This one decides whether you go any further!'],
    win: ['Magnificent. Even my dragons bow their heads.', 'I would crown you here and now, but the throne was claimed only this morning by a trainer who swept past all four of us.', 'I believe you know the new Champion. It is {rival}.'],
    after: 'The Champion waits beyond that door. Give it everything.',
  },
};

export function install(api) {
  const { G, say, flag, mark } = api, K = stage(api);
  const lost = () => api.toast('Your victories in the League still stand.');
  const greeted = new Set();

  for (const [id, F] of Object.entries(FOUR)) {
    const R = ELITE[id], tr = { smart: 0.8, elite: id, ...(F.soft && { soft: F.soft }) };
    const n = guard(api.boss({
      area: R.area, id, name: F.name, title: 'Elite Four ' + F.name, look: id, at: R.boss, team: F.team(api), biome: R.biome,
      intro: F.intro, win: F.win, after: F.after, heal: F.heal, tr,
      then: async () => { K.wide(); await K.fx('defeat', null, 2.5); api.sfx('door'); api.toast(F.heal ? 'Your team was patched up. The way ahead is open.' : 'The way ahead is open.'); },
    }), { lost: () => { greeted.delete(id); lost(); } });
    const fight = n.talk;
    n.talk = async () => {
      if (!flag(id)) { if (!greeted.has(id)) { greeted.add(id); await K.fx('intro', null, 2.5); } return fight(); }
      if (!flag('champion') || api.auto) return fight();
      if (!await api.ask(F.name, 'Back for another match, Champion?')) return say(F.name, F.after);
      const team = F.team(api).map(([s, lv, mv]) => [s, lv + 8, mv]);
      if (await api.fight({ team, biome: R.biome, trainer: { name: 'Elite Four ' + F.name, look: id, boss: true, surge: true, prize: 8000, ...tr } }) === true) { api.heal(); await say(F.name, 'Still the Champion. Well fought!'); }
    };
    api.trigger(R.area, (q) => !flag(id) && dist(q, R.boss) < 5 && (async () => { K.look(id); await n.talk(); }));
  }

  // ---------- the Champion ----------
  const R = ELITE.champion, C = R.area;
  let oakHere = false;

  async function finale() {
    K.wide();
    await K.fx('defeat', null, 2.5);
    K.act('lg_champ', 'defeat');
    await say('{rival}', 'No way. No way! I had an answer for everything you could throw at me!', 'I held the title for one morning. One! What do you have that I don\'t?');
    K.act('lg_champ', 'stop');

    // Professor Oak hurries in
    const p = G.player, c = api.live('lg_champ');
    K.wide();
    oakHere = true; G.refreshNpcs();
    K.put('lg_oak', R.oakFrom[0], Math.min(R.oakFrom[1], p.z + 10), Math.PI);
    api.event('oak');
    p.yaw = 0.3;
    await K.walk('lg_oak', [[R.oak[0] * 0.6, p.z + 4], [R.oak[0], R.oak[1]]], 6);
    K.face('lg_oak'); K.look('lg_oak'); if (c) K.face('lg_champ', api.live('lg_oak') || p);
    K.act('lg_oak', 'clap');
    await say('Professor Oak', 'I caught the final exchange from the doorway. Splendid, {name}! Kanto has a new Champion!',
      'It seems only yesterday you walked out of my lab with ' + (DEX[G.S.starter]?.name || 'your first partner') + ' at your heels.');
    const oak = api.live('lg_oak'); if (oak && c) K.face('lg_oak', c);
    await say('Professor Oak', '{rival}, chin up. Reaching this hall at all is remarkable.',
      'But you raced ahead so fast that you stopped listening to your team. A partner follows further for trust than for orders.');
    K.act('lg_champ', 'sad');
    await say('{rival}', '…Yeah. Maybe you\'re right, Gramps.');
    K.face('lg_oak');
    await say('Professor Oak', 'Now then, {name}. The Hall of Fame is waiting to meet you and the friends who brought you here.');

    K.act('lg_champ', 'stop');
    K.wide();
    p.yaw = 0; K.face('lg_oak', { x: R.oak[0], z: R.oak[1] + 5 }); K.face('lg_champ', { x: R.boss[0], z: 0 });
    p.h.play?.('cheer', { dur: 2.6 }); K.act('lg_oak', 'clap');
    api.sfx('badge');
    await K.fx('crown', null, 5);
    await api.ending();
    api.setFlag('lg_crowning', 0); api.setFlag('lg_crowned');
    oakHere = false;
    api.heal();
    G.S.respawn = 'home';
    await api.warp('home');
    G.dirty = true;
    await say('Mom', '{name}! Welcome home! I watched the whole match on television.', 'My own child, Champion of Kanto. Your Pokémon must be exhausted. Sit down, all of you. I made your favorite.');
    await say('', 'Later, a letter arrives from Professor Oak: "The guard outside Cerulean Cave has been told to let the Champion pass. Be careful in there."');
  }

  async function duel() {
    if (flag('champion')) {
      if (flag('lg_crowning')) return finale();
      if (api.auto || !await api.ask('{rival}', 'Champion. I\'ve been training nonstop. Up for a rematch?')) return say('{rival}', 'Don\'t get comfortable. I\'m coming for that title.');
      if (await api.rival(rivalTeam(api, 68), { biome: 'champion', tr: { champion: true, music: 'champion', smart: 0.85 } }) === true) { api.heal(); await say('{rival}', 'Again?! …Okay. Good match. Seriously.'); }
      return;
    }
    await K.step(R.mark[0], R.mark[1], 4);
    K.look('lg_champ'); K.face('lg_champ');
    await K.fx('intro', null, 3);
    await say('{rival}', 'Hey, {name}. Enjoying the view? It\'s mine now.', 'You took the scenic route through Team Rocket. I took the direct one, straight through the Elite Four.');
    K.act('lg_champ', 'laugh');
    await say('{rival}', 'Champion {rival}. Has a nice ring to it, right? Get used to hearing it!');
    K.act('lg_champ', 'point');
    if (await api.rival(rivalTeam(api, 60), { biome: 'champion', tr: { champion: true, music: 'champion', smart: 0.85, prize: 12000 } }) !== true) { lost(); return; }
    api.setFlag('lg_crowning'); mark('champion');
    await finale();
  }

  api.npc(C, 'lg_champ', '{rival}', 'blue', R.boss, { r: 3.6, talk: duel });
  api.npc(C, 'lg_oak', 'Professor Oak', 'oak', R.oak, { when: () => oakHere, talk: () => say('Professor Oak', 'Well done, Champion.') });
  api.trigger(C, (q) => ((!flag('champion') && dist(q, R.boss) < 7) || flag('lg_crowning')) && duel);
  api.onEnter(C, () => { oakHere = false; });
  const record = () => { const l = G.S.hallOfFame; return Array.isArray(l) ? l.at(-1) : null; };
  api.spot(C, 'lg_fame', 'View Hall of Fame', [R.fame[0], R.fame[1] + 1.5], () => {
    const r = record();
    return say('', `Hall of Fame, victory No. ${r.n}: Champion ${r.name}.`, r.team.map((m) => `${m.name || DEX[m.id]?.name || m.id} (Lv ${m.lv})`).join(', ') + '.');
  }, { r: 3, when: () => !!record()?.team });
}
