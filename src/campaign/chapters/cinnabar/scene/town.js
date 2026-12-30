// Scenery of Cinnabar Island. See ../../../README.md and ../scene.js.
import { Foam } from '../../../../hd/world/regions/cape/fx.js';
import { makeWorld } from './town-world.js';
import { dressGround } from './town-ground.js';
import { buildVolcano, fallbackLava } from './town-volcano.js';
import { buildSites } from './town-sites.js';
import { buildCoast } from './town-coast.js';
import { buildPlaza, buildGreen } from './town-plaza.js';
import { gym } from './town-gym.js';
import { mansion } from './town-mansion.js';
import { lab } from './town-lab.js';
import { house } from './town-house.js';

const worlds = new WeakMap();

export default {
  buildings: { cin_gym: gym, mansion, cin_lab: lab, cin_house: house },
  build(ctx) {
    const W = makeWorld(ctx);
    worlds.set(ctx.A, W);
    W.foam = new Foam(ctx.WATER_Y);
    buildVolcano(W);
    buildSites(W);
    buildCoast(W);
    buildPlaza(W);
    buildGreen(W);
    W.group.add(W.foam.build());
    W.finish();
  },
  after(ctx) {
    const W = worlds.get(ctx.A);
    if (!dressGround(ctx)) fallbackLava(W);
    if (W.leaves) ctx.A.world?.cull?.add(W.leaves, { far: 260 });
    const prev = ctx.A.arrive;
    ctx.A.arrive = (...a) => { prev?.(...a); W.sync(); };
  },
  events: {
    amber: (arg, ctx) => worlds.get(ctx.A)?.flourish('cin_amber'),
    stake: (i, ctx) => worlds.get(ctx.A)?.flourish('cin_stake' + (Number(i) || 0)),
    unlock: (arg, ctx) => worlds.get(ctx.A)?.flourish('secretkey'),
  },
};
