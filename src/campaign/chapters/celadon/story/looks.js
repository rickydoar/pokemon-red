import { castNames } from '../../../../hd/humans/cast.js';

// Newer character looks fall back to an older stand-in until their designs are installed.
const STAND_IN = { erika: 'elle', giovanni: 'recruiter', granny: 'mom', gentleman: 'merchant', gambler: 'coach', beauty: 'coral', acetrainer: 'vale', biker: 'cyclist' };
let known = null;

export function look(id) {
  if (typeof id !== 'string') return id;
  const base = id.replace(/\d+$/, '');
  if (!STAND_IN[base]) return id;
  known ||= new Set(castNames());
  return known.has(base) ? id : STAND_IN[base];
}

/** The story api with look names resolved. */
export const withLooks = (api) => Object.assign(Object.create(api), {
  npc: (a, id, n, l, ...r) => api.npc(a, id, n, look(l), ...r),
  talker: (a, id, n, l, ...r) => api.talker(a, id, n, look(l), ...r),
  trainer: (a, id, n, l, ...r) => api.trainer(a, id, n, look(l), ...r),
  leader: (s) => api.leader({ ...s, look: look(s.look || s.id) }),
  boss: (s) => api.boss({ ...s, look: look(s.look) }),
});
