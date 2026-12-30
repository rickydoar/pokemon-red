import { buildTower1 } from './tower/floor1.js';
import { buildTower2 } from './tower/floor2.js';
import { buildTower3 } from './tower/floor3.js';

// Scenery of the three floors of Pokémon Tower. Each floor builds its own shell, stairs and doors.
const floor = (build) => ({ shell: false, doors: false, build });

export default { tower1: floor(buildTower1), tower2: floor(buildTower2), tower3: floor(buildTower3) };
