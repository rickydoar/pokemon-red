import { G } from '../../../../state.js';
import { clamp, damp } from '../../../../core.js';
import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { createBuilder } from './ssanne/kit.js';
import { openness } from './ssanne/plan.js';
import { createSea } from './ssanne/sea.js';
import { hull, floors, partitions, infill } from './ssanne/shell.js';
import { lobby, hall, CABINS, galley, hold, lounge } from './ssanne/rooms.js';
import { PIER, gangway, promenade, sunDeck, bridge, SUPER, seascape } from './ssanne/decks.js';
import { captainEvents } from './ssanne/events.js';

// The S.S. Anne: a cutaway liner afloat on open sea.

const ROOMS = { lobby, hall, galley, hold, lounge, bridge, ...CABINS };

export default {
  shell: false, doors: false,
  build({ A, D, part }) {
    const B = createBuilder(A);
    B.chunk(() => { hull(B); floors(B); infill(B); });
    // each room is merged into one mesh
    for (const id in ROOMS) B.chunk(() => { partitions(B, id); ROOMS[id](B); });
    B.chunk(() => gangway(B));
    B.chunk(() => promenade(B, true));
    B.chunk(() => promenade(B, false));
    B.chunk(() => sunDeck(B));
    for (const make of SUPER) B.chunk(() => make(B));
    seascape(B);
    B.add(createSea((x, z) => Math.max(PIER.x0 - x, x - PIER.x1, PIER.z0 - z)));

    const ev = captainEvents(B);
    A.onEvent = (name) => ev.on(name);

    // daylight brightens on open deck
    const inside = makeEnv({ ...A.light.env }), outside = makeEnv({ ...D.env, ...D.look?.deck });
    let open = 0;
    const light = (k) => { open = k; mixEnv(A.light.env, inside, outside, k); };
    const keepView = () => {
      // dungeons leave the orbit free; this cutaway is built to be seen from the south
      const c = G.cam, lim = A.cam; if (!c || !lim || G.area !== A) return;
      c.yaw = clamp(Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)), -lim.maxYaw, lim.maxYaw);
      if (lim.minPitch) c.pitch = Math.max(c.pitch, lim.minPitch);
    };
    A.arrive = () => { ev.arrive(); if (G.cam) G.cam.yaw = 0; if (G.player) light(openness(G.player.x, G.player.z)); };
    B.anim((dt) => {
      if (G.area !== A || !G.player) return;
      keepView();
      const want = openness(G.player.x, G.player.z);
      if (Math.abs(want - open) > 1e-3) light(damp(open, want, 2.5, dt));
    });
    part(B.finish());
  },
};
