import { buildLevels, supported } from './lodbuild.js';

self.onmessage = async ({ data }) => {
  if (!supported()) { self.postMessage({ off: true }); return; }
  try {
    const r = await buildLevels(data.input);
    self.postMessage({ r }, [...r.view, ...r.shade].map((l) => l.index.buffer));
  } catch { self.postMessage({ r: null }); }
};
