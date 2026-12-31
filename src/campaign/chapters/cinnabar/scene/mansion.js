import * as THREE from 'three';
import { createManor } from './manor-kit.js';
import { shutter, statues, diaries, drive } from './manor-play.js';
import { HOUSE, buildHouse } from './manor-house.js';
import { WING, buildWing } from './manor-wing.js';

// Scenery of the Pokémon Mansion: the burnt main house and the sealed research wing.

export function floor(fl, look, build, o) {
  let R = null;
  return {
    shell: false, doors: false,
    build(ctx) {
      const built = (R = createManor(ctx, fl, look));
      ctx.A.onRelease = () => { if (R === built) R = null; };
      build(R);
      for (const d of R.plan.doors) if (d.kind) shutter(R, d, !!o.lab);
      statues(R, o.statues, o.stone);
      diaries(R, !!o.lab);
      drive(R, o.drive?.(R) || {});
      R.finish();
    },
    model: () => new THREE.Group(),
    events: { switch: (on) => R?.events.switch(on), release: () => R?.events.release() },
  };
}

export default {
  mansion1: floor('mansion1', HOUSE, buildHouse, {
    statues: ['horn', 'fox', 'hound', 'horn'],
    stone: { col: 0xc0b6aa, base: 0x8a8088 },
    drive(R) {
      const d = R.plan.doors.find((q) => q.secret); if (!d) return {};
      const v = R.plan.rooms[d.to], x = R.plan.rooms[d.from][0];
      return { secret: { x, z: d.z, rect: [v[0] - 2, v[1] - 2, x - 0.9, v[3] + 2], seen: 'xd_cin_vault' } };
    },
  }),
  mansion2: floor('mansion2', WING, buildWing, {
    lab: true, statues: ['psy', 'cat', 'psy', 'cat', 'horn'],
    stone: { col: 0xa8b0c4, base: 0x5a6078, trim: 0x9aa4b8, lab: true },
  }),
};
