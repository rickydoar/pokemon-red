import { G } from '../../state.js';
import { has, owns, isLit, flagOf } from './common.js';
import { gateHint, gateGoal, GATE_LINES } from './gate.js';
import { lacking } from './known.js';
import { AREA_INFO } from '../world.js';

// Written directions toward the required challenges. Players have no arrow to follow, so the
// objective's second line and the people and signs nearby say where to go. Safe in Node.

const here = () => G.area?.id;
const done = (id) => has(flagOf(id));
const gorge = () => !done('rift') && !done('marshgate');
const seal = () => !done('tunnelseal');
const mainland = () => AREA_INFO[here()]?.chapter !== 'cinnabar';

/** A line under the objective while a required challenge stands ahead in this area. The objective itself is kept. */
/** What the player still has to teach before an older obstacle on the way. Shown ahead of the chapter's own line. */
const TEACH = {
  surge: () => !has('b_verm_tree') && here() !== 'verm_gym' && lacking('cut', 'k_vermilion'),
  erika: () => !has('b_cel_cut') && lacking('cut', 'cel_gym'),
  secretkey: () => (mainland() || (here() === 'k_sea' && !G.campaign?.surfing)) && lacking('surf', here()),
};

const UNDER = {
  lavender: () => here() === 'rocktunnel' && seal() && (isLit('rocktunnel') ? 'Find the hidden switches near the miners\' gate in the west passage' : lacking('flash', here()) || 'Use Flash to light Rock Tunnel'),
  surf: () => (here() === 'k_safari' && gorge() && (G.S.bag.goldteeth ? lacking('fly', here()) || 'Fly across Riven Gorge, north of the eastern range' : 'Take the east track to Sunbaked Ridge')) || gateHint('surf'),
  strength: () => gateHint('strength'),
  koga: () => gateHint('koga'),
  secretkey: () => here() === 'k_sea' && !done('riptide') && 'Surf south, then west past Seafoam to Cinnabar',
  lorelei: () => gateHint('lorelei') || (here() === 'victoryroad_2f' && !done('lg_fl_vr2hall') ? 'Solve the boulder trial in the hall to the north'
    : here() === 'victoryroad_3f' && !done('lg_fl_vr3hall') ? 'Solve the boulder trial in the hall to the northwest' : ''),
  after: () => here() === 'ceruleancave_2f' && !done('lg_fl_cclake') && (lacking('surf', here()) || 'Surf north across the Sunken Lake'),
};

/** Wraps the goals of a chapter so that they carry these lines. */
export function withHints(goals = {}) {
  const out = { ...goals };
  for (const k of new Set([...Object.keys(UNDER), ...Object.keys(TEACH)])) {
    const g = goals[k]; if (!g) continue;
    out[k] = () => {
      const own = typeof g === 'function' ? g() : g, o = gateGoal(k, own);
      if (o !== own) return o;
      if (!o || o.free || !G.S) return o;
      const t = TEACH[k]?.(); if (t) return { ...o, side: o.side ? `${t} · ${o.side}` : t };
      const h = UNDER[k]?.(); return h ? { ...o, side: h } : o;
    };
  }
  return out;
}

/** Extra lines for people, signs and beaten trainers. Each returns text or nothing. */
export const MORE = {
  // Rock Tunnel
  lav_hiker: () => seal() && 'Follow the tunnel east and around to the deep hall. An old miners\' gate shuts the west passage there, and its switches only show in the light.',
  lav_t6: () => seal() && 'Mind the old miners\' gate past the deep hall, off to the west. It only opens for someone who can see its switches.',
  lav_t8: () => seal() && 'I tried the miners\' gate in the west passage. Locked tight. I think its switches are hidden around the deep hall.',
  // Safari Zone
  fuch_ranger: () => gorge() && 'One more thing: the west track is shut. Take the east track and follow it north to Riven Gorge. The bridge is gone, so you\'ll need a Pokémon that knows Fly to cross. Teach it to one of the Fearow in the eastern range.',
  fuch_s_c: () => gorge() && 'A fresh notice is pinned below: "West track closed. For the Secret House, go east and north, then Fly across Riven Gorge. Teach Fly to a bird Pokémon first."',
  fuch_s_e: () => gorge() && 'Someone has chalked underneath: "Riven Gorge ahead. Bridge out. Teach Fly to a Pokémon. Fearow nest nearby."',
  fuch_rest1: () => gorge() && 'If you\'re after the Secret House, go that way too. The west track is closed, and only Fly gets you over Riven Gorge up north.',
  fuch_rest2: () => gorge() && 'The trail north ends at Riven Gorge now. I watched a trainer fly right over it this morning.',
  // Sea route
  cin_sign19: () => 'A newer plank adds: "Open water all around. Side channels lead east past the beacon and south under the stone arch."',
  cin_lifeguard: () => 'The sea is calm today, so roam wherever you like. Coach Tavi runs a race out east, past the striped beacon.',
  cin_s2: () => 'My coach is on Sunwake Key, east of here beyond the beacon rock. Try beating her time through the hoops.',
  cin_s3: () => !done('riptide') && 'Cinnabar is due west, but the channel south under the stone arch is the prettier ride.',
  cin_s4: () => !done('riptide') && 'Fairwind Strait is right there to the west. Swim any line you please and you\'ll reach Cinnabar.',
  cin_climber: () => !done('riptide') && 'Bound for Cinnabar? Keep west across Fairwind Strait. The water is wide open.',
  cin_raftmedic: () => !done('w_cargo') && 'A skipper on Pearlhook Cay, south through the stone arch, lost her cargo in last night\'s squall. Keep an eye out for floating crates.',
  cin_birder: () => !has('xd_hmc_w_rime') && 'I\'ve watched Seel slip away north, behind the sandbar past these peaks. There must be something out there.',
  fuch_guard: () => owns('surf') && (lacking('surf') ? 'Holding the HM won\'t keep you dry. Teach Surf to one of your Pokémon first.' : 'Have a paddle around the bay first. There\'s a sandbar off to the southeast, and someone always loses a beach ball out there.'),
  fuch_r3: () => owns('surf') && 'Hop off this pier and surf south. A net mender keeps a little islet out that way.',
  fuch_keeper: () => owns('surf') && (lacking('surf') ? 'Golduck in the marsh just east of here take to Surf nicely, if none of yours can learn it.' : 'You can reach the lake from the north shore now, just south of the high grass.'),
  lg_gatekeeper: () => has('lg_rival23') && 'Most challengers march straight over the bridge. The lake off to the southeast has a quiet cove worth a look.',
  // Victory Road
  lg_sapper: () => owns('strength') && !gateHint('lorelei') && !done('lg_fl_vr2hall') && 'Upstairs the builders got clever. No grooves up there, just a grid of stone. Think before each push, and use the lever if you get stuck.',
  lg_fl_cairn: () => !done('lg_fl_vr2hall') && 'Lower down: "In the hall, set each boulder on a plate and the gate will open."',
  lg_fl_keeper: () => !done('lg_fl_vr3hall') && 'That hall holds the last boulder trial. Three boulders, three plates, and then the gate opens.',
  // Seafoam
  cin_fl_s_angler: () => !done('cin_fl_s_site3') && 'That chamber has a slick floor. Push a boulder onto it and the boulder keeps sliding until something stops it.',
};

for (const [id, line] of Object.entries(GATE_LINES)) {
  const own = MORE[id];
  MORE[id] = own ? () => [own(), line()].filter(Boolean).flat() : line;
}

/** Adds the extra line of `id` to what `talk` says. */
export function addMore(api, id, who, talk, when) {
  const more = MORE[id]; if (!more || !talk) return talk;
  return async (...a) => {
    const ready = !when || when();
    const r = await talk(...a);
    const line = ready && more();
    if (line?.length) await api.say(who, line);
    return r;
  };
}
