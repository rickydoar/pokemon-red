import { AT1, AT2, AT3 } from '../layout/silph.js';
import { reserve } from './common.js';
import { buildFloorScene } from './silph/index.js';

// The floors of Silph Co., all generated from their plans by the same builder.
// The builder reads each floor's number and neighbours from the dungeon table.
export const floorScene = (AT, o = {}) => ({
  shell: false, doors: false,
  build(ctx) { reserve(ctx, AT); buildFloorScene(ctx, { AT, ...o }); },
});

export default { silph1: floorScene(AT1), silph2: floorScene(AT2), silph3: floorScene(AT3) };
