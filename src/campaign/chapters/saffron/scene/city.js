import { FOUNTAIN, LOTS } from '../layout/city.js';

export default {
  k_saffron: {
    build(ctx) {
      ctx.A.circ(FOUNTAIN.x, FOUNTAIN.z, FOUNTAIN.r);
      ctx.site.chunk(0, 0, 0, 0, ({ K }) => {
        for (const [x0, z0, x1, z1, h] of LOTS) { K.mat(0xc8a860); K.box((x0 + x1) / 2, h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0); }
        K.mat(0x60a0d0); K.cyl(FOUNTAIN.x, 0, FOUNTAIN.z, FOUNTAIN.r, FOUNTAIN.r, 0.8, 20);
      });
    },
  },
};
