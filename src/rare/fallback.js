// Simple stand-ins shown only when a rare Pokémon's sculpted model is unavailable.

const serpent = (c, len, r) => (k) => {
  for (let i = 0; i < 14; i++) { const t = i / 13, s = r * (1 - t * 0.6), up = Math.max(0, 1 - t * 2.5); k.s(c, Math.sin(t * 7) * 0.25 * t, s + up * len * 0.5, 0.2 - t * len, s); }
  const h = [0, r + len * 0.5 + 0.05, 0.28, r * 1.3, r * 1.1, r * 1.5];
  k.s(c, ...h); k.eyes(h, 0.7, 0.25, r * 0.3, 0x402060);
  k.both((sd) => k.spike(0xffffff, sd * r, h[1] + 0.05, 0.2, sd * 0.2, 0.15, -0.05, 0.06));
};
const biped = (c, belly, w, h, extra) => (k) => {
  k.s(c, 0, h * 0.42, 0, w, h * 0.36, w * 0.85);
  if (belly) k.s(belly, 0, h * 0.38, w * 0.35, w * 0.75, h * 0.27, w * 0.6);
  const hd = [0, h * 0.86, 0.04, w * 0.7, w * 0.62, w * 0.65];
  k.s(c, ...hd); k.eyes(hd, 0.5, 0.1, w * 0.16, 0x203050);
  k.both((sd) => { k.s(c, sd * w * 0.55, 0.1, 0.05, w * 0.35, 0.12, w * 0.5); k.s(c, sd * w, h * 0.5, 0.08, w * 0.25, w * 0.4, w * 0.25); });
  extra?.(k, hd);
};

export function addRareFallbacks(B, SIZE) {
  Object.assign(B, {
    mew: (k) => { k.float = 0.4; biped(0xffb8d8, 0, 0.16, 0.6, (k, h) => { k.both((sd) => k.spike(0xffb8d8, sd * 0.08, h[1] + 0.06, 0, sd * 0.06, 0.1, 0, 0.05)); k.tube(0xffb8d8, [[0, 0.15, -0.1], [0.2, 0.05, -0.4], [0.3, 0.4, -0.5]], 0.02, 0.02); k.s(0xffb8d8, 0.3, 0.44, -0.5, 0.05, 0.07, 0.05); })(k); },
    dratini: serpent(0x90b8f0, 1.2, 0.13),
    dragonair: serpent(0x6a98e8, 1.5, 0.14),
    dragonite: biped(0xf0a848, 0xf8e8b8, 0.42, 1.1, (k, h) => { k.tube(0xf0a848, [[0, 0.25, -0.3], [0, 0.15, -0.7], [0.1, 0.1, -1]], 0.18, 0.04); k.both((sd) => k.s(0x40a8a0, sd * 0.5, 0.85, -0.3, 0.3, 0.18, 0.03)); }),
    chansey: (k) => { const h = [0, 0.5, 0, 0.4, 0.45, 0.36]; k.s(0xf8b0c0, ...h); k.eyes(h, 0.4, 0.3, 0.04, 0x111111); k.s(0xe088a0, 0, 0.3, 0.28, 0.2, 0.14, 0.12); k.s(0xffffff, 0, 0.4, 0.33, 0.1, 0.12, 0.1); k.both((sd) => k.s(0xe088a0, sd * 0.18, 0.06, 0.05, 0.1, 0.07, 0.13)); },
    scyther: biped(0x78b848, 0xe8e0b0, 0.22, 1.0, (k) => k.both((sd) => { k.spike(0xf0f0e8, sd * 0.3, 0.55, 0.15, sd * 0.1, -0.2, 0.4, 0.06); k.s(0xf0f0e0, sd * 0.3, 0.75, -0.2, 0.25, 0.1, 0.02); })),
    tauros: (k) => {
      const c = 0xc08848; k.s(c, 0, 0.6, 0, 0.3, 0.28, 0.5); k.s(0x7a5a40, 0, 0.68, 0.35, 0.34, 0.34, 0.25);
      const h = [0, 0.72, 0.62, 0.18, 0.2, 0.22]; k.s(c, ...h); k.eyes(h, 0.7, 0.2, 0.04);
      k.both((sd) => { k.spike(0xd8d8d0, sd * 0.14, 0.86, 0.58, sd * 0.2, 0.15, 0.05, 0.05); for (const z of [-0.3, 0.3]) k.s(c, sd * 0.18, 0.22, z, 0.08, 0.24, 0.08); });
      for (const x of [-0.1, 0, 0.1]) k.tube(c, [[0, 0.7, -0.45], [x, 1.0, -0.65], [x * 2, 1.1, -0.8]], 0.02, 0.03);
    },
  });
  Object.assign(SIZE, { mew: 1.2, dragonair: 1.4, dragonite: 1.7, chansey: 1.2, scyther: 1.5, tauros: 1.4 });
}
