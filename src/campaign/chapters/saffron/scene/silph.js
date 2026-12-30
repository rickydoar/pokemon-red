import { AT1, AT2, AT3 } from '../layout/silph.js';
import { reserve } from './common.js';
import { buildFloorScene } from './silph/index.js';

// The three floors of Silph Co., all generated from their plans by the same builder.
const order = ['silph1', 'silph2', 'silph3'];
const floor = (level, AT) => ({
  shell: false, doors: false,
  build(ctx) { reserve(ctx, AT); buildFloorScene(ctx, { level, AT, order }); },
});

export default { silph1: floor(0, AT1), silph2: floor(1, AT2), silph3: floor(2, AT3) };
