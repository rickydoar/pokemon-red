// Additional nature kinds for the wider world, merged into KINDS in ./index.js.
// Each entry has the same shape as those in KINDS.
export const EXTRA_KINDS = {};
// Stand-ins used until a kind exists: [kind, tint].
export const FALLBACK = {
  autumn: ['tree', 0xffa040], maple: ['tree', 0xff6040], ginkgo: ['tree', 0xffd040], autumnbush: ['bush', 0xffa040],
  ancient: ['tree', 0xa0c0a0], canopy: ['tree', 0x90b090], willow: ['tree', 0xc0e0a0], birch: ['tree', 0xffffff],
  mushroom: ['rock', 0xff8060], log: ['rock', 0x8a6040], stump: ['rock', 0x8a6040],
  spire: ['boulder', 0xffffff], cliff: ['boulder', 0xffffff], pebbles: ['rock', 0xffffff],
};
