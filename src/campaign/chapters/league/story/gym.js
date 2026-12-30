import { GYM } from '../layout/gym.js';
import { stage, guard, mon, dist } from './kit.js';

const A = 'vir_gym', P = GYM.spots;

export function install(api) {
  const { G, say, flag, mark } = api, K = stage(api);

  // ---------- arrow floor ----------
  const live = (a) => !flag(a.stage) && (a.bonus || !flag('giovanni'));
  let misses = 0;

  async function ride(a) {
    const p = G.player, gate = a.opens && GYM.gates.find((g) => g.flag === a.opens);
    api.sfx('whoosh'); api.event('ride', a.id);
    let spin = 0;
    const turn = (dt) => { spin += dt * 16; p.h.obj.rotation.y = spin; };
    const area = G.area; area.updaters.push(turn);
    try {
      for (let i = 0; i < a.path.length; i++) {
        const [x, z] = a.path[i], x0 = p.x, z0 = p.z, d = Math.hypot(x - x0, z - z0);
        p.yaw = Math.atan2(x - x0, z - z0);
        await api.anim(Math.max(0.12, d / 13), (k) => { p.x = x0 + (x - x0) * k; p.z = z0 + (z - z0) * k; }, api.ease.lin);
        if (gate && i === a.press) {
          api.sfx('rock'); await K.fx('switch', gate.flag, 1.5);
          await K.open(K.block(A, gate.id), gate.flag);
        }
      }
    } finally { area.updaters.splice(area.updaters.indexOf(turn), 1); }
    api.sfx('land');
    if (gate) {
      if (!flag(gate.flag)) mark(gate.flag);
      misses = 0;
      api.toast(a.bonus ? 'A hidden door grinds open!' : 'Click! The stone gate sinks into the floor.');
    } else if (++misses === 2) {
      api.toast(flag('lg_arrow1') ? 'Hint: the right arrow is the one farthest west.' : 'Hint: try the westernmost arrow.');
    }
  }
  for (const a of GYM.arrows) api.trigger(A, (q) => live(a) && dist(q, a.at) < 0.9 && (() => ride(a)));

  // ---------- foyer ----------
  api.talker(A, 'lg_guide', 'Gym Guide', 'guide', P.guide, () => (flag('giovanni')
    ? ['Eight badges! I always knew you had it in you, champ in the making.', 'The League gate waits at the west end of Route 22. Go show them!']
    : ['Whoa, future champ! The Viridian Gym is finally open, and nobody in town has ever seen the leader\'s face.',
      'His team lives in the dirt. Water, Grass and Ice moves will shake them up. Electric moves won\'t do a thing.',
      'See those arrow tiles? In each hall only one carries you over the switch. Between you and me, the boss always favored the west side.']));
  const statue = async () => say('', flag('giovanni')
    ? `Viridian Gym. Leader: Giovanni. Winning trainers: ${G.S.rival}, ${G.S.name}.`
    : `Viridian Gym. The leader's name has been chiselled off. Below it, freshly carved: "${G.S.rival}".`);
  api.spot(A, 'lg_statue1', 'Read statue', P.statueL, statue);
  api.spot(A, 'lg_statue2', 'Read statue', P.statueR, statue);

  // ---------- trainers ----------
  const o = { biome: 'earth', sight: 5 };
  K.trainer(A, 'lg_g1', 'Tamer Cole', 'tamer', P.t1, [['sandslash', 43], ['arbok', 43]],
    'Lost already? Good. The floor sorts out the tourists.', 'My whip hand is shaking!', 'The arrow right in front of the gate? Too easy. The boss hates easy.', o);
  K.trainer(A, 'lg_g2', 'Black Belt Kenji', 'blackbelt', P.t2, [['machoke', 43], ['primeape', 44]],
    'Hiyah! I train by punching the walls. The walls are winning, but only just!', 'I yield!', 'My dojo closed years ago. This was the only Gym that would take me.', { ...o, heal: 1 });
  K.trainer(A, 'lg_g3', 'Ace Trainer Vera', 'acetrainer', P.t3, [['nidorina', 43], ['marowak', 44], ['rhyhorn', 44]],
    'You found the way through. Now find a way past me.', 'Flawless. I have nothing to add.', 'There is one arrow in this hall that leads somewhere the boss never mentions. Look to the southwest.', o);
  K.trainer(A, 'lg_g4', 'Ace Trainer Dax', 'cooltrainer', P.t4, [['dugtrio', 44], ['golem', 45]],
    'Last door. Last guard. Turn around while your shoes are clean.', 'Guess my shoes are the dirty ones.', 'Whatever you think of him, he is the strongest trainer I have ever served.', { ...o, heal: 1 });

  api.spot(A, 'lg_ledger', 'Read ledger', P.ledger, () => say('',
    'A ledger bound in black leather. Shipments from Celadon, payments from Saffron, a lab on Cinnabar.',
    'Every page is signed with the same initial: G.'));

  // ---------- Giovanni ----------
  api.mon(A, 'lg_persian', 'persian', P.persian, { when: () => !flag('lg_disband'), talk: () => { api.cry(api.DEX.persian.no); return say('', 'Persian regards you with total indifference.'); } });

  let revealed = false;
  const reveal = async () => {
    if (revealed || flag('giovanni')) return;
    revealed = true;
    await K.fx('reveal', null, 2.5);
    await say('???', 'So. You have come all this way, back to where your journey began.');
    K.face('giovanni'); await api.wait(0.4);
    G.warpFlash('#ff6040'); api.sfx('bighit');
    await say('', 'The lights rise on a man in a dark suit. The eighth Gym Leader is Giovanni, the boss of Team Rocket!');
  };

  const leader = api.leader({
    area: A, id: 'giovanni', name: 'Giovanni', at: P.giovanni, biome: 'earth', badge: 'earth', tm: 'tm_earthquake', smart: 0.75,
    team: [
      mon('rhyhorn', 45, 'earthquake rockslide megahorn takedown'),
      mon('dugtrio', 45, 'earthquake slash rockslide aerialace'),
      mon('nidoqueen', 46, 'earthpower sludgebomb icebeam bodyslam'),
      mon('nidoking', 46, 'earthquake poisonjab megahorn thunderpunch'),
      mon('rhydon', 48, 'earthquake stoneedge megahorn crunch'),
    ],
    when: () => !flag('lg_disband'),
    before: reveal,
    intro: [
      'Surprised? The eighth Gym of Kanto has been mine for years. A respectable front opens many doors.',
      'You broke my hold on Celadon. You threw me out of Silph Co. I came home to rebuild, and here you are again.',
      'This time I fight as a Gym Leader. Witness the power that splits the earth!',
    ],
    win: [
      'Impossible. Beaten in my own Gym, by a child from Pallet Town.',
      '…No. A true battle leaves no room for excuses. Take the Earth Badge. You have earned it.',
      'And this. Earthquake, the technique I perfected. Use it better than I did.',
    ],
    after: 'Go. The League is waiting.',
    then: disband,
  });
  guard(leader, {
    dress: (f) => ({ ...f, trainer: { ...f.trainer, leader: { name: 'Giovanni', gym: 'Viridian City Gym', title: 'The Self-Proclaimed Strongest Trainer', type: 'ground', greet: 'command', rally: 'angry', concede: 'shake' } } }),
    lost: () => { revealed = false; },
  });

  async function disband() {
    if (flag('lg_disband')) return;
    K.act('giovanni', 'shake');
    await say('Giovanni', 'I cannot face my followers like this. An empire that falls to one trainer was never an empire at all.');
    await K.fx('disband', null, 3);
    await say('Giovanni', 'As of this moment, Team Rocket is disbanded. Forever.', 'I will start over and study what I failed to understand. Farewell, {name}.');
    await api.fade(1, '#000', 500);
    for (const g of GYM.gates) if (!g.side) api.setFlag(g.flag);
    mark('lg_disband');
    await api.fade(0, '#000', 500);
    await say('', 'When the dust settles, Giovanni is gone.', 'All eight badges gleam in your case. The Pokémon League gate lies west of Viridian, past Route 22.');
  }

  api.trigger(A, (q) => !revealed && !flag('giovanni') && dist(q, P.giovanni) < 8 && (async () => { K.look('giovanni'); await reveal(); }));
  // a save made between the badge and the farewell
  api.trigger(A, () => flag('giovanni') && !flag('lg_disband') && disband);

  api.spot(A, 'lg_desk', 'Search desk', P.desk, () => say('', 'Giovanni\'s desk is bare except for a single note: "The ground remembers every step. Walk carefully, Champion."'), { when: () => flag('lg_disband'), r: 3.5 });
}
