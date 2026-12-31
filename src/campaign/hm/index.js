import { outdoor } from './sites.js';
import { installAll } from './dungeons.js';
import { installWaters } from './waters.js';
import { finish } from './layout.js';
import { story, adopt } from './story.js';

// HM challenges: Strength puzzles, dark caves for Flash, gaps crossed with Fly and open water for Surf.
// chapters/index.js installs this module, which joins the chapter list. See README.md.

export default {
  areas: {},
  /** Changes the raw area definitions in place and joins the list of chapters. */
  install(DEFS, chapters) {
    outdoor(DEFS);
    installAll(DEFS);
    installWaters(DEFS);
    finish(DEFS);
    chapters.forEach((c, i) => { chapters[i] = adopt(c); });
    chapters.push(this);
  },
  goals: {},
  story,
};
