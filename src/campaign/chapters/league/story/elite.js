import { DEX } from '../../../../data.js';
import { ELITE } from '../layout/elite.js';
import { stage, guard, mon, dist } from './kit.js';
import { rivalTeam } from './rival.js';

const FOUR = {
  lorelei: {
    name: 'Lorelei',
    team: () => [mon('dewgong', 50, 'icebeam surf bodyslam aquajet'), mon('cloyster', 50, 'icebeam hydropump aurorabeam poisonjab'), mon('slowbro', 51, 'psychic surf icebeam amnesia'), mon('jynx', 51, 'icebeam psychic shadowball aurasphere'), mon('lapras', 52, 'icebeam hydropump thunderbolt bodyslam')],
    intro: ['Welcome to the Pokémon League. I am Lorelei of the Elite Four.', 'No one commands the cold like I do. Your Pokémon will be frozen solid before they land a blow.', 'Shall we begin?'],
    win: ['You melted right through my defenses. You are better than I expected.', 'Go on. You have only tasted the first chill of the League.'],
    after: 'Keep that fire burning. Bruno is next, and he does not hold back.',
  },
  bruno: {
    name: 'Bruno',
    team: () => [mon('onix', 51, 'earthquake stoneedge ironhead crunch'), mon('hitmonchan', 52, 'crosschop firepunch icepunch thunderpunch'), mon('hitmonlee', 52, 'highjumpkick stoneedge earthquake poisonjab'), mon('machamp', 54, 'crosschop stoneedge earthquake icepunch')],
    intro: ['I am Bruno of the Elite Four!', 'Through rigorous training, people and Pokémon grow stronger without limit. We have lived that truth every day.', 'Hoo hah! Come and test yourself against our power!'],
    win: ['Why? How could I lose?', 'My training was not in vain, but yours ran deeper. Go face your next opponent!'],
    after: 'I will return to the mountains and train twice as hard.',
  },
  agatha: {
    name: 'Agatha', heal: 1,
    team: () => [mon('gengar', 54, 'shadowball sludgebomb hypnosis thunderbolt'), mon('golbat', 54, 'airslash poisonjab crunch confuseray'), mon('haunter', 54, 'shadowball sludgebomb darkpulse hypnosis'), mon('arbok', 55, 'poisonjab earthquake crunch ironhead'), mon('gengar', 56, 'shadowball sludgebomb psychic thunderbolt')],
    intro: ['I am Agatha of the Elite Four. So you\'re the child Oak has pinned his hopes on.', 'That old duff was once tough and handsome. Now he just fiddles with his Pokédex. Pokémon are for battling!', 'Let me show you how a real trainer fights.'],
    win: ['Oh ho! You win, child.', 'I see now what the old duff sees in you. Rest a moment, then run along.'],
    after: 'Tell Oak an old rival says hello. Or don\'t. He\'ll know.',
  },
  lance: {
    name: 'Lance', heal: 1,
    team: (api) => [mon('gyarados', 55, 'waterfall crunch icebeam earthquake'), mon(api.or('dragonair', 'kingler'), 55, api.or('dragonair', '') ? 'dragonpulse thunderwave surf icebeam' : 'crabhammer xscissor rockslide icebeam'), mon('aerodactyl', 56, 'stoneedge crunch dragonclaw aerialace'), mon('charizard', 56, 'flamethrower dragonclaw airslash earthquake'), mon(api.or('dragonite', 'gyarados'), 58, api.or('dragonite', '') ? 'dragonclaw hurricane firepunch hyperbeam' : 'waterfall hurricane crunch hyperbeam')],
    intro: ['I\'ve heard about you, {name}. I lead the Elite Four. You can call me Lance, the dragon trainer.', 'Dragons are mythical Pokémon. Hard to catch, harder to raise, and their power is unmatched.', 'Are you ready to lose? Your League challenge ends with me!'],
    win: ['It\'s over… I can hardly believe my dragons lost to you.', 'But there is one more challenge. Another trainer swept through here before you, and now holds the title of Champion.', 'That trainer is {rival}.'],
    after: 'The Champion waits beyond that door. Give it everything.',
  },
};

export function install(api) {
  const { G, say, flag, mark } = api, K = stage(api);
  const lost = () => api.toast('Your victories in the League still stand.');
  const greeted = new Set();

  for (const [id, F] of Object.entries(FOUR)) {
    const R = ELITE[id], tr = { smart: 0.8, elite: true };
    const n = guard(api.boss({
      area: R.area, id, name: F.name, title: 'Elite Four ' + F.name, look: id, at: R.boss, team: F.team(api), biome: R.biome,
      intro: F.intro, win: F.win, after: F.after, heal: F.heal, tr,
      then: async () => { await K.fx('defeat', null, 2.5); api.sfx('door'); api.toast(F.heal ? 'Your team was patched up. The way ahead is open.' : 'The way ahead is open.'); },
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
    await K.fx('defeat', null, 2.5);
    K.act('lg_champ', 'defeat');
    await say('{rival}', 'No! This can\'t be happening! I picked the perfect team!', 'I\'m the Champion… I was the Champion. How did I lose to you?');
    K.act('lg_champ', 'stop');

    // Professor Oak hurries in
    const p = G.player, c = api.live('lg_champ');
    oakHere = true; G.refreshNpcs();
    const ox = Math.min(p.x + 2.4, 6), oz = p.z - 0.6;
    K.put('lg_oak', R.oakFrom[0], Math.min(R.oakFrom[1], p.z + 12), Math.PI);
    api.event('oak');
    await say('Professor Oak', '{name}!');
    await K.walk('lg_oak', [[ox, oz]], 6);
    K.face('lg_oak'); K.look('lg_oak'); if (c) K.face('lg_champ', api.live('lg_oak') || p);
    K.act('lg_oak', 'clap');
    await say('Professor Oak', 'So you won! Congratulations, {name}. You are the new Champion of the Pokémon League!',
      'You have grown so much since you left Pallet Town with ' + (DEX[G.S.starter]?.name || 'your first partner') + '.');
    const oak = api.live('lg_oak'); if (oak && c) K.face('lg_oak', c);
    await say('Professor Oak', '{rival}. I came as soon as I heard you had beaten the Elite Four. By the time I got here, you had already lost.',
      'Do you understand why? You forgot to treat your Pokémon with trust and care. Without them, you will never become a Champion again.');
    K.act('lg_champ', 'sad');
    await say('{rival}', '…Yeah. Maybe you\'re right, Gramps.');
    K.face('lg_oak');
    await say('Professor Oak', '{name}, you understand that this victory belongs to your Pokémon as much as to you. Come with me.');

    K.act('lg_champ', 'stop');
    await K.fx('crown', null, 5);
    api.sfx('badge');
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
    await say('{rival}', 'Hey, {name}! I was hoping you\'d make it.', 'While you were busy with Team Rocket, I tore through the Elite Four. I\'m the Pokémon League Champion!');
    K.act('lg_champ', 'laugh');
    await say('{rival}', 'Do you know what that means? I\'ll tell you. I am the most powerful trainer in the world!');
    K.act('lg_champ', 'point');
    if (await api.rival(rivalTeam(api, 60), { biome: 'champion', tr: { champion: true, music: 'champion', smart: 0.85, prize: 12000 } }) !== true) { lost(); return; }
    api.setFlag('lg_crowning'); mark('champion');
    await finale();
  }

  api.npc(C, 'lg_champ', '{rival}', 'blue', R.boss, { r: 3.6, talk: duel });
  api.npc(C, 'lg_oak', 'Professor Oak', 'oak', R.oak, { when: () => oakHere, talk: () => say('Professor Oak', 'Well done, Champion.') });
  api.trigger(C, (q) => ((!flag('champion') && dist(q, R.boss) < 7) || flag('lg_crowning')) && duel);
  api.onEnter(C, () => { oakHere = false; });
}
