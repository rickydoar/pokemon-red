import '../battle.js'; // keeps the battle styles ahead of the traversal and map styles
import { fetchModule } from '../lazy.js';
import { AREA_INFO } from './world.js';

// Scenery per area id. See README.md. Each chapter's scenery loads the first time one of its areas is needed.
export const SCENES = {};

const LOADERS = {
  vermilion: () => import('./chapters/vermilion/scene.js'),
  lavender: () => import('./chapters/lavender/scene.js'),
  celadon: () => import('./chapters/celadon/scene.js'),
  fuchsia: () => import('./chapters/fuchsia/scene.js'),
  saffron: () => import('./chapters/saffron/scene.js'),
  cinnabar: () => import('./chapters/cinnabar/scene.js'),
  league: () => import('./chapters/league/scene.js'),
};
const loading = {}, ready = new Set();

function loadChapter(ch) {
  return (loading[ch] ||= fetchModule(LOADERS[ch]).then((m) => {
    for (const id in m.default) SCENES[id] ??= m.default[id];
    ready.add(ch);
  }, (e) => { delete loading[ch]; throw e; }));
}

/** True when the scenery of area `id` can be built now. */
export const sceneReady = (id) => { const ch = AREA_INFO[id]?.chapter; return !LOADERS[ch] || ready.has(ch); };
/** Loads the scenery of the chapter that owns area `id`, or of every chapter when `id` is omitted. */
export function loadScenes(id) {
  if (id === undefined) return Promise.all(Object.keys(LOADERS).map(loadChapter));
  const ch = AREA_INFO[id]?.chapter;
  return LOADERS[ch] ? loadChapter(ch) : Promise.resolve();
}
