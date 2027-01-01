import { SITES } from './layout.js';
import { HMS, has, owns, live, isLit } from './common.js';
import { LINES } from './dungeons.js';
import { watersStory } from './waters-story.js';
import { MORE, addMore, withHints } from './hints.js';
import { canPush } from './lifter.js';
import { gateStory } from './gate.js';
import { mayUse, ready, remedy } from './known.js';
import { flashStory } from './earn/flash.js';

// People and interaction points of the HM challenges. Runs in Node too, so it only talks through `api`.

/** True when the player holds an HM and a party member knows its move. Otherwise says what is missing. */
export async function ensure(api, hm, { look = '', who = '' } = {}) {
  if (hm === 'strength') return canPush(api, { look, who });
  return (await obtain(api, hm, { look, who })) && mayUse(api, hm, who);
}

/** True when the player holds the HM. No HM is handed out here: each comes only from its one giver. */
export async function obtain(api, hm, { look = '', who = '' } = {}) {
  if (owns(hm)) return true;
  const H = HMS[hm];
  await api.say(who, [look, `You would need ${H.name} for this. ${H.hint}`].filter(Boolean));
  return false;
}

const act = (kind, ...a) => live.act?.(kind, ...a);

// Rock Tunnel's hikers point travellers without Flash toward Oak's aide, and help those who hold it.
const ASKED = 'lav_asked';
const isGuide = (area, id) => !!SITES[area]?.dark?.guides && /hiker/.test(id);

async function offer(api, area, who) {
  api.setFlag(ASKED);
  if (owns('flash')) {
    if (!ready('flash')) return api.say(who, `That HM won't light a thing from inside your bag. ${remedy('flash', area)}`);
    await api.say(who, 'Got a Pokémon that knows Flash? Go on and use it. This dark eats lanterns for breakfast.');
    return act('flash');
  }
  await api.say(who, [has('lav_lantern') ? 'That old lantern of mine won\'t cut it any more. The dark in here has teeth now.' : 'Lanterns don\'t last ten steps in there. Only Flash will get you through, and I\'ve none to spare.', HMS.flash.hint]);
  await api.say(who, 'Diglett\'s Cave opens at the east end of Route 11, just outside Vermilion City. Bring a Pokémon that knows Cut for the tree in front of the gatehouse.');
}

/**
 * Wraps a chapter so that the hikers in dark caves follow these rules. People beside
 * dungeon challenges get lines that fit them.
 */
export function adopt(ch) {
  if (!ch.story || !Object.keys(ch.areas || {}).some((a) => SITES[a])) return ch.goals ? { ...ch, goals: withHints(ch.goals) } : ch;
  return { ...ch, goals: withHints(ch.goals), story(api) {
    const w = Object.create(api);
    w.pickup = (area, id, at, ...r) => api.pickup(area, id, SITES[area]?.locks.find((L) => L.moved?.[id])?.moved[id] || at, ...r);
    w.talker = (area, id, name, look, at, lines, o) => {
      const n = api.talker(area, id, name, look, at, LINES[id] ? () => LINES[id](api) : lines, o);
      if (n && MORE[id]) n.talk = addMore(api, id, name, n.talk);
      return n;
    };
    w.spot = (area, id, label, at, talk, o) => api.spot(area, id, label, at, addMore(api, id, '', LINES[id] ? () => api.say('', LINES[id](api)) : talk), o);
    w.sign = (area, id, at, title, text, yaw) => {
      const n = api.sign(area, id, at, title, text, yaw);
      if (n && MORE[id]) n.talk = addMore(api, id, '', n.talk);
      return n;
    };
    w.trainer = (area, id, name, ...r) => {
      const n = api.trainer(area, id, name, ...r);
      if (n && MORE[id]) n.talk = addMore(api, id, name, n.talk, () => has('t_' + id));
      return n;
    };
    w.npc = (area, id, name, look, at, o = {}) => {
      if (!isGuide(area, id) || !o.talk) return api.npc(area, id, name, look, at, MORE[id] ? { ...o, talk: addMore(api, id, name, o.talk) } : o);
      const own = o.talk, group = SITES[area].dark.group;
      return api.npc(area, id, name, look, at, { ...o, talk: () => (isLit(group) ? addMore(api, id, name, own)() : offer(api, area, name)) });
    };
    w.hikerAdvice = (who) => offer(api, api.G.area?.id, who);
    ch.story(w);
  } };
}

export function story(api) {
  watersStory(api);
  gateStory(api);
  flashStory(api);
  for (const S of Object.values(SITES)) {
    const A = S.area;
    for (const g of S.gaps) {
      for (const [k, at] of [['a', g.a], ['b', g.b]]) api.spot(A, `hmc_${g.id}_${k}`, 'Fly across', at, () => act('fly', g.id, k), { r: 3.6 });
      guide(api, A, g, 'fly');
    }
    for (const P of S.puzzles) {
      api.spot(A, `hmc_${P.id}_lever`, 'Reset boulders', P.lever, () => act('reset', P.id), { r: 2.6, when: () => !P.done() });
      guide(api, A, P, 'strength');
    }
    for (const L of S.locks) {
      if (L.kind !== 'switch') continue;
      L.at.forEach((at, i) => api.spot(A, `hmc_${L.id}_${i}`, 'Press hidden switch', at, () => act('switch', L.id, i), { r: 2.6, when: () => !L.done() && !has(`${L.flag}_${i}`) && isLit(L.group) }));
    }
    if (S.cache) {
      const c = S.cache;
      api.npc(A, `hmc_${A}_cache`, c.name, c.look, [...c.at, -Math.PI / 2], { talk: async () => {
        if (!owns('flash')) return obtain(api, 'flash', { who: c.name, look: 'You came down here without a light? My lantern gave up an hour ago.' });
        if (!ready('flash')) return api.say(c.name, `Teach Flash to one of your Pokémon and the old stepping stones across the chasm will light up. ${remedy('flash', A)}`);
        await api.say(c.name, c.line || 'Use Flash and the old stepping stones across the chasm light up. Further in, I swear there are switches hidden in the rock.');
      } });
    }
  }
}

function guide(api, A, o, hm) {
  const g = o.guide; if (!g) return;
  const to = o.a || o.entry;
  const talk = async () => {
    if (hm === 'strength') { if (!(await canPush(api, { who: g.name, look: owns(hm) ? '' : g.lines[0] }))) return; }
    else if (!owns(hm)) return obtain(api, hm, { who: g.name, look: g.lines[0] });
    if (!ready(hm)) return api.say(g.name, [has(o.flag) ? '' : g.lines[0], `You'll need a Pokémon that knows ${HMS[hm].name} to get across. ${remedy(hm, A)}`].filter(Boolean));
    if (has(o.flag)) return api.say(g.name, hm === 'fly' ? 'What a flight! The perch works from either side whenever you need it.' : 'Neatly done. Those boulders won\'t be going anywhere now.');
    await api.say(g.name, g.lines);
  };
  api.npc(A, `hmc_${o.id}_guide`, g.name, g.look, [g.at[0], g.at[1], Math.atan2(to[0] - g.at[0], to[1] - g.at[1])], { talk });
  // on the main path the guide speaks up once
  if (o.main) api.once(A, `hmc_${o.id}_met`, g.at, 8, talk, () => !has(o.flag) && !api.auto);
}
