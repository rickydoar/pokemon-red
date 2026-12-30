// What each kind of hiding spot is called and how it reads. Pure data; the visuals live in src/hd/explore/.
// label: interaction prompt. line: said before the item appears. solid: collider radius. r: reach.
export const SPOTS = {
  bush: { label: 'Search bush', line: 'You rustle through the leaves…', solid: 0.6, r: 2.4 },
  tree: { label: 'Shake tree', line: 'You give the trunk a good shake…', solid: 0.5, r: 2.6 },
  rock: { label: 'Check rock', line: 'You peek behind the rock…', solid: 0.6, r: 2.4 },
  flowers: { label: 'Search flowers', line: 'Something glints among the petals…', solid: 0, r: 2.2 },
  stump: { label: 'Check stump', line: 'You reach into the hollow stump…', solid: 0.5, r: 2.3 },
  log: { label: 'Check log', line: 'You peer inside the hollow log…', solid: 0.7, r: 2.6 },
  grass: { label: 'Search grass', line: 'You part the tall grass…', solid: 0, r: 2.2 },
  crate: { label: 'Open crate', line: 'You pry the lid off the crate…', solid: 0.6, r: 2.4 },
  crystal: { label: 'Check crystal', line: 'Something is wedged between the crystals…', solid: 0.6, r: 2.4 },
  mushroom: { label: 'Check mushrooms', line: 'You lift the broadest mushroom cap…', solid: 0.4, r: 2.3 },
  shell: { label: 'Check shell', line: 'You turn over the big shell…', solid: 0.3, r: 2.2 },
};
export const spotOf = (k) => SPOTS[k] || SPOTS.bush;
