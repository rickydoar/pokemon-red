import { SITES } from './layout.js';
import { HMS, has, owns, earned, live, isLit } from './common.js';
import { LINES } from './dungeons.js';
import { watersStory } from './waters-story.js';
import { MORE, addMore, withHints } from './hints.js';
import { canPush } from './lifter.js';
import { gateStory } from './gate.js';
import { mayUse, ready, remedy } from './known.js';

// People and interaction points of the HM challenges. Runs in Node too, so it only talks through `api`.

/**
 * Makes sure the player holds an HM. One the story already handed over, or any HM a required
 * obstacle asks for, is replaced on the spot. Returns false when it is simply too early.
 * Strength is the exception: only the Safari warden gives it. Either way a party member must know the move.
 */
export async function ensure(api, hm, { need = false, look = '', who = '' } = {}) {
  if (hm === 'strength') return canPush(api, { look, who });
  return (await obtain(api, hm, { need, look, who })) && mayUse(api, hm, who);
}

/** Makes sure the player holds the HM, whether or not anyone knows its move. */
export async function obtain(api, hm, { need = false, look = '', who = '' } = {}) {
  if (owns(hm)) return true;
  const H = HMS[hm];
  if (need || earned(hm) || hm === 'flash') {
    if (look) await api.say('', look);
    if (who) await api.say(who, `No ${H.name}? That won't do. Here, I always carry a spare.`);
    else await api.say('', hm === 'flash' && !has('hmc_flashgiven') ? 'A supply tin left by earlier explorers sits nearby. Inside, wrapped in oilcloth, is a disc.' : `Tucked away close by is a travellers' cache with a spare copy of ${H.name}.`);
    if (hm === 'flash') api.setFlag('hmc_flashgiven');
    await api.item(H.item);
    api.G.dirty = true;
    return true;
  }
  await api.say('', [look, `You would need ${H.name} for this. ${H.hint}`].filter(Boolean));
  return false;
}

const act = (kind, ...a) => live.act?.(kind, ...a);

// Rock Tunnel's hikers used to offer a lantern and light the cave by themselves. Their offers now hand
// over Flash, which the player uses. The chapter's own script stays untouched.
const ASKED = 'lav_asked';
const isGuide = (area, id) => !!SITES[area]?.dark?.guides && /hiker/.test(id);

async function offer(api, area, who) {
  const group = SITES[area].dark.group;
  api.setFlag(ASKED);
  if (owns('flash')) {
    if (!ready('flash')) return api.say(who, `That HM won't light a thing from inside your bag. ${remedy('flash', area)}`);
    await api.say(who, 'Got a Pokémon that knows Flash? Go on and use it. This dark eats lanterns for breakfast.');
    return act('flash');
  }
  await api.say(who, has('lav_lantern') ? 'That old lantern of mine won\'t cut it any more. The dark in here has teeth now.' : 'Lanterns don\'t last ten steps in there. You\'ll want something stronger.');
  await api.say(who, GIFT);
  await api.item('hm_flash'); api.G.dirty = true;
  await afterGift(api, area, who);
  await api.say(who, TIP);
}

const GIFT = 'Take this. Teach Flash to one of your Pokémon from your bag, and it can light up any cave.';
/** Lights the cave when someone knows Flash, else says how to get there. */
async function afterGift(api, area, who) {
  if (ready('flash')) await act('flash');
  else await api.say(who, remedy('flash', area));
}
const TIP = 'Some things down here only show themselves in the light. If a gate bars your way, look around nearby for its hidden switches.';

/**
 * Wraps a chapter so that its light-givers in dark caves follow these rules. Their greetings keep
 * their own words; the choice of a lantern inside them is answered with Flash. People beside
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
    let gift = 0;
    const inCave = () => !!SITES[api.G.area?.id]?.dark?.guides;
    w.toast = (t, ...r) => (/^Flash lights up/.test(t) ? undefined : api.toast(t, ...r));
    w.choose = (who, q, opts, o) => {
      if (!opts?.some?.((c) => c.value === 'flash') || !opts.some((c) => c.value === 'no')) return api.choose(who, q, opts, o);
      gift = 1; return Promise.resolve('flash');
    };
    w.say = (who, line, ...r) => {
      if (gift === 1 && who) return api.say(who, GIFT);
      if (gift === 2) { gift = 0; if (!who && /floods/.test(line)) return api.say('', TIP); }
      return api.say(who, line, ...r);
    };
    w.item = async (id, ...r) => {
      await api.item(id, ...r);
      if (id === 'hm_flash' && (gift || inCave())) { gift = 2; api.G.dirty = true; await afterGift(api, api.G.area?.id, ''); }
    };
    w.npc = (area, id, name, look, at, o = {}) => {
      if (!isGuide(area, id) || !o.talk) return api.npc(area, id, name, look, at, MORE[id] ? { ...o, talk: addMore(api, id, name, o.talk) } : o);
      const own = o.talk, group = SITES[area].dark.group;
      return api.npc(area, id, name, look, at, { ...o, talk: () => (owns('flash') && isLit(group) ? addMore(api, id, name, own)() : offer(api, area, name)) });
    };
    ch.story(w);
  } };
}

export function story(api) {
  watersStory(api);
  gateStory(api);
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
        if (!owns('flash')) { await api.say(c.name, 'You came down here without a light? My lantern gave up an hour ago.'); await obtain(api, 'flash', { who: c.name }); }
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
    else if (!owns(hm)) { await obtain(api, hm, { need: !!o.main, who: g.name, look: o.main || earned(hm) ? '' : `${g.name}|${g.lines[0]}` }); if (!owns(hm)) return; }
    if (!ready(hm)) return api.say(g.name, [has(o.flag) ? '' : g.lines[0], `You'll need a Pokémon that knows ${HMS[hm].name} to get across. ${remedy(hm, A)}`].filter(Boolean));
    if (has(o.flag)) return api.say(g.name, hm === 'fly' ? 'What a flight! The perch works from either side whenever you need it.' : 'Neatly done. Those boulders won\'t be going anywhere now.');
    await api.say(g.name, g.lines);
  };
  api.npc(A, `hmc_${o.id}_guide`, g.name, g.look, [g.at[0], g.at[1], Math.atan2(to[0] - g.at[0], to[1] - g.at[1])], { talk });
  // on the main path the guide speaks up once
  if (o.main) api.once(A, `hmc_${o.id}_met`, g.at, 8, talk, () => !has(o.flag) && !api.auto);
}
