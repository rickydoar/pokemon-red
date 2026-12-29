// Presentation pacing across a campaign. Memory here lasts for the session only and never touches save data.

const seen = { wild: 0, trainer: 0, arenas: new Set(), owner: null };

const TIERS = {
  // Boss and gym fights, and anything scripted for capture, keep the full treatment.
  boss: { intro: 3.0, introFrom: 0, faceOff: 'full', msg: 1, fx: 1, cam: 1, fade: 1, showThrow: true, showSwitch: false },
  // First sight of an arena or a new species.
  fresh: { intro: 2.6, introFrom: 0, faceOff: 'full', msg: 0.9, fx: 0.95, cam: 0.95, fade: 1, showThrow: true, showSwitch: false },
  normal: { intro: 1.5, introFrom: 0.35, faceOff: 'short', msg: 0.82, fx: 0.88, cam: 0.85, fade: 0.85, showThrow: true, showSwitch: false },
  // Routine wild encounters.
  brisk: { intro: 0.9, introFrom: 0.6, faceOff: 'none', msg: 0.7, fx: 0.75, cam: 0.75, fade: 0.7, showThrow: false, showSwitch: false },
};

export function paceFor(B, G, leader) {
  if (seen.owner !== G.S) { seen.owner = G.S; seen.wild = seen.trainer = 0; seen.arenas.clear(); }
  const biome = B.arena?.biome || B.biome || 'meadow', newArena = !seen.arenas.has(biome);
  const foe = B.foes?.[0], known = foe ? G.S?.dex?.[foe.id] : 0;
  let tier;
  if (B.scripted || G.trailer || G.showcase) tier = 'boss';
  else if (leader || B.trainer?.boss) tier = 'boss';
  else if (B.trainer) tier = newArena && seen.trainer === 0 ? 'fresh' : 'normal';
  else if (foe?.shiny) tier = 'fresh';
  else if (seen.wild === 0) tier = (G.S?.stats?.wins || 0) > 3 && known ? 'normal' : 'fresh';
  else if (newArena) tier = 'fresh';
  else tier = known ? 'brisk' : 'normal';
  seen.arenas.add(biome); seen[B.trainer ? 'trainer' : 'wild']++;
  if (B.paceTier && TIERS[B.paceTier]) tier = B.paceTier;
  const p = { tier, ...TIERS[tier] };
  if (leader) p.intro = 2.6;
  // Wild fights never need the full stand-off twice.
  if (!B.trainer && tier === 'fresh' && !foe?.shiny) p.faceOff = 'short';
  if (!B.trainer && tier === 'normal') { p.showThrow = false; p.faceOff = 'none'; }
  return p;
}
