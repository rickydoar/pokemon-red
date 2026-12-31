import { build1F } from './scene/f1.js';
import { build3F } from './scene/f3.js';
import { build4F } from './scene/f4.js';
import { build6F } from './scene/f6.js';

// Scenery of the added floors of Pokémon Tower, keyed by area id. Each builds its own shell with ../../../scene/tower/.
const floor = (build) => ({ shell: false, doors: false, build });

export default { tower_1f: floor(build1F), tower_3f: floor(build3F), tower_4f: floor(build4F), tower_6f: floor(build6F) };
