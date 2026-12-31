import route5 from './layout/route5.js';
import vermilion from './layout/vermilion.js';
import ssanne from './layout/ssanne.js';
import gym from './layout/gym.js';
import fanclub from './layout/fanclub.js';
import diglett from './layout/diglett.js';
import route5Look from './look/route5.js';
import vermilionLook from './look/vermilion.js';
import ssanneLook from './look/ssanne.js';
import gymLook from './look/gym.js';
import fanclubLook from './look/fanclub.js';
import diglettLook from './look/diglett.js';
import route5Story, { shareTea } from './story/route5.js';
import vermilionStory, { board } from './story/vermilion.js';
import ssanneStory from './story/ssanne.js';
import gymStory from './story/gym.js';
import fanclubStory from './story/fanclub.js';
import diglettStory from './story/diglett.js';
import goals from './story/goals.js';

// Chapter: Route 5 to Vermilion City, the S.S. Anne and Lt. Surge.

const merge = (a, b) => {
  const o = { ...a, ...b };
  for (const k of ['terrain', 'env', 'shell', 'cam', 'look']) if (a[k] && b[k]) o[k] = { ...a[k], ...b[k] };
  return o;
};

let story = null;
vermilion.exits.harbor.before = () => board(story);
route5.exits.saffron_n.before = () => shareTea(story);

export default {
  areas: {
    k_route5: merge(route5, route5Look),
    k_vermilion: merge(vermilion, vermilionLook),
    ssanne: merge(ssanne, ssanneLook),
    verm_gym: merge(gym, gymLook),
    fanclub: merge(fanclub, fanclubLook),
    diglett: merge(diglett, diglettLook),
    '@verm_center': { guest: ['Dockhand Pell', 'sailor', ['Heading for the gym? Diglett from the cave east of town shrug off every spark Lt. Surge throws.', 'Ground types can\'t be shocked. I learned that the expensive way.']] },
  },
  goals,
  story(api) {
    story = api;
    for (const f of [route5Story, vermilionStory, ssanneStory, gymStory, fanclubStory, diglettStory]) f(api);
  },
};
