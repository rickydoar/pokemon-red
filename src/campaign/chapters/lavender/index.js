import { floorAreas, floorStory } from './floors/index.js';
import { dress } from './layout/util.js';
import route from './layout/route.js';
import tunnel from './layout/tunnel.js';
import town from './layout/town.js';
import fuji from './layout/fuji.js';
import { tower1, tower2, tower3 } from './layout/tower.js';
import routeLook from './look/route.js';
import tunnelLook from './look/tunnel.js';
import townLook from './look/town.js';
import fujiLook from './look/fuji.js';
import towerLook from './look/tower.js';
import { goals, story } from './story/index.js';

// Lavender chapter: Route 9 and 10, the Power Plant, Rock Tunnel, Lavender Town and Pokémon Tower.

export default {
  areas: {
    ...floorAreas,
    k_route9: dress(route, routeLook),
    rocktunnel: dress(tunnel, tunnelLook),
    k_lavender: dress(town, townLook),
    fuji_house: dress(fuji, fujiLook),
    tower1: dress(tower1, towerLook.tower1),
    tower2: dress(tower2, towerLook.tower2),
    tower3: dress(tower3, towerLook.tower3),
    '@rt_center': { name: 'Rock Tunnel Center', guest: ['Weary Hiker', 'hiker2', ['I walked into Rock Tunnel without a light and spent an hour apologizing to a stalagmite.', 'They say Professor Oak\'s aide gives Flash to anyone with 10 species in their Pokédex. His gatehouse is through Diglett\'s Cave, on Route 2 East.']] },
    '@lav_center': { guest: ['Mourner', 'granny', 'I come every spring to visit my old Growlithe. This year the tower feels colder than I remember.'] },
  },
  goals, story(api) { story(api); floorStory(api); },
};
