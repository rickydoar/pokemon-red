import { tunnelScene } from '../../scene/tunnel.js';
import { B1 } from './layout.js';
import { makePlan } from './scene/plan.js';
import { dress } from './scene/dress.js';

// Scenery of the added floors of Rock Tunnel, keyed by area id.
export default { rocktunnel_b1: tunnelScene(makePlan, B1.pillars, dress, 57) };
