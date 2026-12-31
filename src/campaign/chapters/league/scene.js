import floorScenes from './floors/scene.js';
import gym from './scene/gym.js';
import route23 from './scene/route23.js';
import victory from './scene/victory.js';
import indigo from './scene/indigo.js';
import elite from './scene/elite.js';
import finale from './scene/finale.js';
import cerulean from './scene/cerulean.js';
import { withPennants } from './scene/pennants.js';

// Scenery of the League chapter, keyed by area id.
export default withPennants(Object.assign({}, gym, route23, victory, indigo, elite, finale, cerulean, floorScenes));
