// The look of each added floor: shell colours, light and the finishes of its rooms.

const L = (fl, wall = 'some', face, o = {}) => ({ fl, wall, h: 2.8, face, ...o });

function theme(o) {
  const { base, edge, face, looks, ...rest } = o;
  return {
    tall: 4.8, heldPower: 1.45, heldKey: 0xf0ecff, rug: edge, line: rest.glow, sun: 0xfff0d8, haze: 0.3, lit: 0.1,
    coreGlow: rest.calm, pot: rest.ink,
    ...rest,
    looks: {
      foyer: L([2, 1.5, 0.14, base, edge], 'some', face),
      corridor: { fl: [0, 1, 0.1, base, edge] },
      ...looks,
    },
  };
}

export const THEMES = {
  silph_2f: theme({
    ink: 0x6a1e24, accent: 0xe0483c, glow: '#ffb070', base: '#f2e6d8', edge: '#c8483c', face: 0xfaf0e4,
    core: 0xb09a90, coreTop: 0x7a5450, trim: 0xd8483c, dado: 0xe8c8b0, calm: 0xffa060, coreKinds: ['garden', 'sky', 'pillar', 'garden'], leaf: ['warm', 'autumn'], air: 0xe8d0c0, key: 0xfff0e0,
    looks: {
      showroom: L([2, 2, 0.18, '#f4ece0', '#c83a34'], 'some', 0xfbf2e6),
      sales: L([4, 1, 0, '#d8a888', '#a85a48'], 'win', 0xf6e8dc),
      stock: L([0, 2, 0.04, '#b8aca0', '#8a6a50'], 'solid', 0xd8ccbc),
    },
  }),
  silph_3f: theme({
    ink: 0x4a2a70, accent: 0xc050c0, glow: '#ff90e0', base: '#f4eef6', edge: '#a060c8', face: 0xfaf4fa,
    core: 0xa89ab8, coreTop: 0x6a5888, trim: 0xb050c0, dado: 0xdcc8ec, calm: 0xe080ff, coreKinds: ['sky', 'garden', 'pool', 'grid'], leaf: ['blossom', 'green'], air: 0xd8c8ec, key: 0xfff4fa,
    looks: {
      studio: L([3, 0.45, 0.08, '#e0c4a0', '#a060c8'], 'win', 0xfffaf4),
      models: L([1, 1, 0.1, '#f0e8f8', '#40b0a0'], 'some', 0xf4eefa),
      photo: L([6, 1, 0, '#8a80a0', '#5a5070'], 'solid', 0xc8c0d8),
    },
  }),
  silph_4f: theme({
    ink: 0x1c3c78, accent: 0x2f80e0, glow: '#ffd860', base: '#e8eef4', edge: '#2f70c8', face: 0xf0f6fc,
    core: 0x90a4b8, coreTop: 0x4a6a90, trim: 0x2f80e0, dado: 0xb8d0ec, calm: 0x60c0ff, coreKinds: ['garden', 'garden', 'sky', 'vent'], leaf: ['green', 'fern'], air: 0xb8d8f0, key: 0xfff8ec,
    looks: {
      court: L([3, 0.3, 0.14, '#d8a868', '#2f6ab0'], 'some', 0xf4f8fc, { tidy: true }),
      supply: L([8, 1.5, 0.12, '#eef2e8', '#48a070'], 'some', 0xf6faf4, { tidy: true }),
      lockers: L([1, 0.75, 0.1, '#d8e4f0', '#3a78d8'], 'solid', 0xdce8f4),
    },
  }),
  silph_5f: theme({
    ink: 0x3a2c20, accent: 0xe88020, glow: '#ffb040', base: '#d8d4cc', edge: '#d88020', face: 0xece6dc,
    core: 0x9a948c, coreTop: 0x5e5650, trim: 0xe88020, dado: 0xd0c4b0, calm: 0xffb050, coreKinds: ['duct', 'vent', 'duct', 'grid'], leaf: ['autumn', 'green'], air: 0xd8ccbc, key: 0xfff0dc,
    looks: {
      works: L([7, 2, 0.08, '#a8a8a8', '#e88020'], 'some', 0xdcd6cc, { tech: true }),
      test: L([5, 1, 0.12, '#6a6480', '#c080ff'], 'solid', 0xa8a0c0, { tech: true }),
    },
  }),
  silph_6f: theme({
    ink: 0x0e2a30, accent: 0x20a880, glow: '#40f0b0', base: '#a8bcc0', edge: '#208a78', face: 0xc8d8dc,
    core: 0x607078, coreTop: 0x2c3c44, trim: 0x20a880, dado: 0x90a8b0, calm: 0x40f0b0, coreKinds: ['grid', 'grid', 'vent', 'duct'], leaf: ['cool'], air: 0x98b8c4, key: 0xe8fff8, heldKey: 0xd8e8ff,
    looks: {
      core: L([5, 1, 0.12, '#3e4e5a', '#30c8a0'], 'solid', 0x56687a, { tech: true }),
      ops: L([5, 1, 0.1, '#56687a', '#30a0c8'], 'some', 0x8aa0b0, { tech: true }),
      tapes: L([0, 1, 0.06, '#8a9488', '#4a6a60'], 'solid', 0xb8c0b0, { tech: true }),
    },
  }),
  silph_8f: theme({
    ink: 0x1e3a30, accent: 0x3a8a60, glow: '#f0c870', base: '#e4dccc', edge: '#2f5a48', face: 0xeee6d6,
    core: 0x9a9488, coreTop: 0x4e5a50, trim: 0x2f6a50, dado: 0xb8a888, calm: 0xffc870, coreKinds: ['garden', 'pool', 'pillar'], leaf: ['ginkgo', 'green'], air: 0xd8d0c8, key: 0xffe8c8, lit: 0.2,
    looks: {
      promenade: L([2, 1.5, 0.18, '#e8e0d0', '#2f5a48'], 'solid', 0xece2d0, { tidy: true, h: 3.1 }),
      suite: L([3, 0.35, 0.1, '#8a5a40', '#4a2c22'], 'win', 0xe8dcc8),
      library: L([3, 0.4, 0.08, '#a87850', '#5a3a2c'], 'solid', 0xd8c8b0),
    },
  }),
  silph_9f: theme({
    ink: 0x2a4a3a, accent: 0x58a868, glow: '#ffe090', base: '#ece4d4', edge: '#5a9a68', face: 0xf6f0e4,
    core: 0xa0a890, coreTop: 0x5a7058, trim: 0x4a9a60, dado: 0xc8d8b8, calm: 0xa0f090, coreKinds: ['garden', 'pool', 'garden'], leaf: ['blossom', 'fern', 'warm'], air: 0xe8d8c8, key: 0xffe8cc, lit: 0.2,
    looks: {
      garden: L([3, 0.5, 0.06, '#c8a078', '#5a8a58'], 'pano', 0xf4eee0, { tidy: true }),
      nap: L([6, 1, 0, '#8a84b8', '#5a5490'], 'solid', 0xc8c4e4, { tidy: true }),
      games: L([6, 1, 0, '#2e2a50', '#c050c0'], 'solid', 0x6a6090, { tech: true }),
    },
  }),
  silph_10f: theme({
    ink: 0x22262e, accent: 0xd89a20, glow: '#ffc040', base: '#b8bcc4', edge: '#c89020', face: 0xc8ccd4,
    core: 0x7a7e88, coreTop: 0x3c404c, trim: 0xc89020, dado: 0x9aa0ac, calm: 0xffc050, coreKinds: ['vent', 'grid', 'pillar', 'duct'], leaf: ['cool'], air: 0xc8c0c8, key: 0xfff0e0, lit: 0.25,
    looks: {
      checkpoint: L([0, 1.5, 0.1, '#a0a6b2', '#c89020'], 'solid', 0xb4bac6),
      command: L([5, 1, 0.1, '#4a5468', '#e0a030'], 'solid', 0x707a90, { tech: true }),
      armoury: L([7, 1.5, 0.08, '#7a808c', '#c89020'], 'solid', 0x8a909c, { tech: true }),
    },
  }),
};
