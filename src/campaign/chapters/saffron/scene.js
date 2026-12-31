import floorScenes from './floors/scene.js';
import city from './scene/city.js';
import silph from './scene/silph.js';
import gym from './scene/gym.js';
import dojo from './scene/dojo.js';
import { buildings } from './scene/landmarks.js';
import { vista } from './scene/vista.js';

const town = city.k_saffron;
const saffron = {
  ...town, buildings,
  after(ctx) {
    town.after?.(ctx);
    const A = ctx.A, v = vista(A), on = A.onEvent;
    A.onEvent = (name, arg) => { if (name === 'vista') return arg ? v.start(arg) : v.stop(); on?.(name, arg); };
  },
};

export default { ...city, ...silph, ...floorScenes, ...gym, ...dojo, k_saffron: saffron };
