import { AREA_INFO, LINKS, STEPS } from './world.js';
import { G } from '../state.js';

// Placeholder layouts so the whole campaign connects before a chapter is filled in.

const DIRS = [[0, 1, Math.PI], [0, -1, 0], [1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2], [0.7, 0.7, -2.36], [-0.7, 0.7, 2.36], [0.7, -0.7, -0.78], [-0.7, -0.7, 0.78]];

export function stubChapter(ch) {
  const areas = {};
  for (const a of Object.values(AREA_INFO)) {
    if (a.chapter !== ch || a.kind === 'center' || a.kind === 'mart') continue;
    const links = LINKS.filter((l) => l.a === a.id || l.b === a.id).sort((p, q) => (q.b === a.id) - (p.b === a.id));
    const exits = {}, R = a.kind === 'room' ? 8 : 18;
    links.forEach((l, i) => { const [dx, dz, yaw] = DIRS[i]; exits[l.id] = { at: [dx * (R - 1), dz * (R - 1)], yaw }; });
    areas[a.id] = a.kind === 'land' ? { ground: [{ disc: [0, 0, R + 2] }], exits, terrain: { margin: 30 } } : { ground: [{ rect: [0, 0, R, R] }], exits };
  }
  const goals = {}, steps = STEPS.filter((s) => s.chapter === ch), home = Object.keys(areas)[0];
  steps.forEach((s, i) => { goals[s.flag] = { area: home, x: -6 + i * 2.5, z: 0 }; });
  const story = (api) => steps.forEach((s, i) => api.spot(home, 'stub_' + s.flag, s.t, [-6 + i * 2.5, 0], async () => {
    for (const it of s.items || []) api.give(it);
    if (s.badge) G.S.badges.push(s.badge);
    api.mark(s.flag); api.toast(s.t + ': done');
    if (s.flag === 'champion') await api.ending();
  }, { when: () => STEPS.find((q) => !api.flag(q.flag)) === s }));
  return { areas, goals, story };
}
