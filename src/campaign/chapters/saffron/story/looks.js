import { castLook } from '../../../../hd/humans/cast.js';

// Stand-ins for character looks that are not installed yet. The real id wins whenever it exists.
const STAND_IN = {
  sabrina: 'coral', giovanni: 'recruiter', president: 'oldman', gentleman: 'merchant', engineer: 'mason', beauty: 'elle',
  channeler: 'lass2', blackbelt: 'coach', psychic: 'nerd', cooltrainer: 'guard', juggler: 'kid5', researcher: 'aide', granny: 'mom',
};
const known = {};
export function look(id) {
  if (!id || id === 'blue' || id === 'red') return id;
  if (!(id in known)) {
    let ok = false; try { ok = !!castLook(id); } catch { ok = false; }
    known[id] = ok ? id : STAND_IN[id.replace(/\d+$/, '')] || 'guide';
  }
  return known[id];
}

/** The story api with looks resolved. */
export function withLooks(api) {
  const a = Object.create(api);
  a.npc = (ar, id, n, l, ...r) => api.npc(ar, id, n, look(l), ...r);
  a.talker = (ar, id, n, l, ...r) => api.talker(ar, id, n, look(l), ...r);
  a.trainer = (ar, id, n, l, ...r) => api.trainer(ar, id, n, look(l), ...r);
  a.grunt = (ar, id, at, t, pre, post, o = {}) => api.grunt(ar, id, at, t, pre, post, o.look ? { ...o, look: look(o.look) } : o);
  a.leader = (s) => api.leader({ ...s, look: look(s.look || s.id) });
  a.boss = (s) => api.boss({ ...s, look: look(s.look) });
  return a;
}
