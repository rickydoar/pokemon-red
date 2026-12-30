import D from '../layout/city.js';
import { F, flag, has } from '../common.js';

const A = 'k_fuchsia', at = D.at;

const PLAQUES = {
  kangaskhan: 'Kangaskhan. The young ride in their mother\'s pouch for three years. Please do not ask to hold the baby.',
  slowpoke: 'Slowpoke. Friendly and very slow. If you call its name, allow five seconds for a reply.',
  voltorb: 'Voltorb. Looks exactly like a Poké Ball. This is why the gift shop no longer stocks them.',
  chansey: 'Chansey. Rare and gentle. Catching one is said to bring good luck.',
  exeggcute: 'Exeggcute. Six eggs, one mind. Staff are still unsure how many tickets to charge.',
};

export function story(api) {
  const { say, DEX } = api;
  const sign = (id, title, text) => api.sign(A, 'fuch_' + id, at[id], title, text, at[id][2]);

  sign('signE', 'FUCHSIA CITY', 'Fuchsia City, where the wild things are neighbors. Safari Zone to the north.');
  sign('signW', 'FUCHSIA CITY', 'Fuchsia City. Home of Gym Leader Koga, who may or may not be behind you.');
  sign('signCity', 'CITY SQUARE', 'North: Safari Zone. South: Fuchsia Beach. Southwest: Fuchsia Gym. Northeast: the Warden\'s House.');

  for (const p of D.plan.PENS) {
    const name = DEX[p.mon].name, o = { r: 4.2, solid: 0 };
    if (p.id === 'slowpoke') o.when = () => flag(F.questDone);
    api.mon(A, 'fuch_pen_' + p.id, p.mon, at[p.id], { ...o, label: 'Greet ' + name, talk: async () => {
      api.cry(DEX[p.mon].no); api.live('fuch_pen_' + p.id)?.c?.play?.('happy');
      await say('', { kangaskhan: 'The baby Kangaskhan waves from its mother\'s pouch.', slowpoke: 'Slowpoke gazes at you. Five seconds later, it looks delighted.', voltorb: 'Voltorb vibrates ominously. You take a step back.' }[p.id] || `${name} seems pleased to have a visitor.`);
    } });
    api.spot(A, 'fuch_plq_' + p.id, 'Read plaque', at['plaque_' + p.id], () => say('', PLAQUES[p.mon] + (p.id === 'slowpoke' && !flag(F.questDone) ? ' The pen is empty.' : '')), { r: 2.2 });
  }

  // ---- side quest: the wandering Slowpoke ----
  const K = 'Keeper Odile';
  api.npc(A, 'fuch_odile', K, 'gardener', at.keeper, { talk: async () => {
    if (flag(F.questDone)) return say(K, 'Mochi is back in the pond and has not moved since. I have never been prouder.');
    if (flag(F.questFound)) {
      await say(K, 'You found Mochi? On the beach? That is the farthest any Slowpoke in this city has ever walked!');
      await say('', 'Right on cue, Mochi ambles back into the pen.');
      api.mark(F.questDone);
      await say(K, 'One of our Exeggcute has been itching to see the world. Six heads, one opinion: they want to go with you.');
      await api.giveMon('exeggcute', 30);
      return;
    }
    if (flag(F.quest)) return say(K, 'Any sign of Mochi? Something that slow cannot have gone far. Try the beach, south of the square.');
    await say(K, 'Oh dear, oh dear. Mochi, our Slowpoke, has wandered out of the pen again.');
    if (!await api.ask(K, 'Would you keep an eye out? I suspect the beach, south through the gate.')) return say(K, 'No rush. Mochi certainly is not in one.');
    api.mark(F.quest);
    await say(K, 'Thank you! Just tell Mochi it is dinner time. It takes a moment to sink in.');
  } });
  api.mon(A, 'fuch_mochi', 'slowpoke', at.lost, { name: 'Mochi', label: 'Check on Slowpoke', when: () => !flag(F.questFound), talk: async () => {
    api.cry(DEX.slowpoke.no);
    if (!flag(F.quest)) return say('', 'A Slowpoke with a little pink tag is staring out to sea. It looks like it belongs somewhere.');
    await say('', 'You tell Mochi it is dinner time.');
    await api.wait(1.5);
    api.live('fuch_mochi')?.c?.play?.('happy');
    await say('', '...Mochi perks up and begins the long walk home.');
    api.mark(F.questFound);
  } });

  api.talker(A, 'fuch_gate', 'Gate Ranger Sol', 'tamer2', at.ranger, () => has('hm_surf') ? 'You found the Secret House? Hardly anyone makes it that far!' : 'The Safari Zone is through this gate. Entry is free today! They say a prize waits in the house at its farthest corner.');
  api.talker(A, 'fuch_kid', 'Little Pim', 'kid3', at.kid, 'When I grow up I want to ride in a Kangaskhan pouch. Mum says I am too big already.');
  api.talker(A, 'fuch_elder', 'Grandpa Ishi', 'oldman', at.elder, () => flag('strength') ? 'I hear the warden has his teeth back. Now he will not stop talking.' : 'The Safari warden lives in the lodge to the northeast. Lately all he says is "huff heff".');
  api.talker(A, 'fuch_ninja', 'Apprentice Rin', 'blackbelt2', at.ninja, () => flag('koga') ? 'You beat Master Koga? Teach me how you walk so loudly and still win.' : 'Master Koga\'s gym is full of walls you cannot see. I have the bruises to prove it.');
  api.talker(A, 'fuch_gossip', 'Chatty Mae', 'beauty2', at.gossip, 'Did you know the whole city was painted pink by accident? The painters ran out of red. We kept it.');
  api.npc(A, 'fuch_angler2', 'Fishing Brother', 'angler', at.angler, { talk: async () => {
    if (flag('fuch_angler2')) return say('Fishing Brother', 'If my brother on Route 12 says my knots are sloppy, tell him his hat is sloppier.');
    await say('Fishing Brother', 'A fellow lover of the sea! Or a passer-by. Either way, have these.');
    api.mark('fuch_angler2');
    await api.item('hyperpotion', 3);
  } });
  api.talker(A, 'fuch_swim', 'Swimmer Nalu', 'swimmerf', at.swimmer, 'The water south of here runs all the way past the Seafoam Islands to Cinnabar. Bring something that can handle the cold.');
  api.talker(A, 'fuch_bkid', 'Sandy', 'kid5', at.beachkid, () => flag(F.questFound) ? 'I buried treasure at the other end of the beach. Then I forgot where. X marks nothing.' : 'There is a Slowpoke down the beach. I raced it. I won. It did not notice.');
  api.talker(A, 'fuch_guard', 'Lifeguard Reef', 'swimmer', at.lifeguard, () => has('hm_surf') ? 'Got Surf? Then the Sea Route is open. Straight out from here!' : 'No swimming out to Route 19 without Surf. The currents are fierce.');
}
