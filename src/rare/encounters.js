// Where and how often super rare Pokémon appear. Pure logic, usable in Node.
import { DEX, MOVES, makeMon, mkMove } from '../data.js';
import { ZONE } from '../map.js';
import { TRAILS } from '../explore/trails.js';
import { isRare } from './data.js';

/** Chance per wild encounter. */
export const ODDS = { rare: 1 / 512, safari: 1 / 128, mew: 1 / 2048 };
/** Levels above the top of the zone's range. */
export const LEVEL_BONUS = [1, 2];
export const MAX_LEVEL = 100;
/** Chance that a wild Dratini past an evolution level appears evolved. */
export const EVOLVED_CHANCE = 0.6;

// Weighted pools. An empty pool leaves only Mew.
const HABITATS = {
  meadow: { chansey: 3, tauros: 3, dratini: 1 },
  forest: { scyther: 1 },
  water: { dratini: 3, chansey: 1 },
  safari: { chansey: 1, scyther: 1, tauros: 1, dratini: 1 },
  cave: {}, mountain: {}, volcano: {}, indoor: {},
};

// The zones of the first chapter.
const ZONES = {
  pallet: { dratini: 1, chansey: 1 },
  route1: { chansey: 2, tauros: 1 },
  viridian: { chansey: 1, tauros: 1 },
  route22: { tauros: 1 },
  route2: { chansey: 1, scyther: 1 },
  forest: { scyther: 1 },
  pewter: { tauros: 1 },
  route3: { tauros: 1 },
  moonfoot: {},
  cave: {},
  route4: { tauros: 2, chansey: 1 },
  cerulean: { dratini: 1, chansey: 1 },
  route24: { dratini: 1 },
  route25: { dratini: 2, chansey: 1 },
};
// Side trails whose surroundings differ from their zone.
const TRAIL_POOLS = {
  pallet_lake: { dratini: 1, chansey: 1 },
  pallet_cove: { dratini: 1 },
  pallet_grove: { scyther: 1 },
  viridian_lake: { dratini: 2, chansey: 1 },
  viridian_hollow: { chansey: 1, scyther: 1 },
  f_falls: { dratini: 1, scyther: 1 },
  pewter_ridge: {},
  pewter_dig: {},
  pewter_lake: { dratini: 1, chansey: 1 },
  c_garden: { chansey: 2, dratini: 1 },
  c_orchard: { scyther: 1 },
  c_shore: { dratini: 1 },
  r25_loop: { tauros: 1, chansey: 1 },
  r25_north: { scyther: 1 },
};
const trailOf = new Map(TRAILS.filter((t) => t.enc).map((t) => [t.enc, t]));

// Battle backdrops, for zones that name no habitat.
const BIOMES = [
  [/safari|savanna/, 'safari'],
  [/indoor|inside|interior|tower|mansion|building|factory|powerplant|power_plant|office|hideout|gym|grave|haunt|ghost|room|house|ship|dojo|electric|psychic|league|champion/, 'indoor'],
  [/volcan|lava|magma|fire|ember/, 'volcano'],
  [/cave|cavern|tunnel|underground|dungeon|^ice/, 'cave'],
  [/mountain|rock|earth|cliff|peak|canyon|summit|desert|snow/, 'mountain'],
  [/water|river|sea|ocean|lake|pond|beach|coast|shore|swamp|marsh|surf/, 'water'],
  [/forest|wood|jungle|grove/, 'forest'],
];
export const habitatOfBiome = (biome) => BIOMES.find(([re]) => re.test(String(biome || '').toLowerCase()))?.[1] || 'meadow';

const own = (o, k) => (k != null && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);

/** The habitat class of a zone-like object. */
export function habitatOf(z) {
  const base = own(ZONE, z.id);
  const h = String(z.habitat || base?.habitat || '').toLowerCase();
  if (own(HABITATS, h)) return h;
  if (/safari/i.test(z.id || '')) return 'safari';
  return habitatOfBiome(z.biome || base?.biome || own(ZONE, base?.entry)?.biome);
}

/** Weighted pool of local rare species for a zone-like object { id, enc, biome, habitat }. */
export function poolOf(z) {
  const t = trailOf.get(z.enc);
  if (t && own(TRAIL_POOLS, t.id)) return TRAIL_POOLS[t.id];
  if (!z.habitat && own(ZONES, z.id)) return ZONES[z.id];
  return HABITATS[habitatOf(z)];
}
// Every part of a safari reserve keeps the better odds, its waters included.
const inSafari = (z) => habitatOf(z) === 'safari' || /safari/i.test(`${z.id || ''} ${z.area || ''} ${z.name || ''}`) || reserveZones().has(z.id);
export const oddsOf = (z) => (inSafari(z) ? ODDS.safari : ODDS.rare);

const topOf = (z) => Math.max(1, ...(z.enc || []).map((e) => +e[2] || +e[1] || 1));
/** [lowest, highest] level of a rare Pokémon in this zone. */
export const levelsOf = (z) => LEVEL_BONUS.map((b) => Math.min(MAX_LEVEL, topOf(z) + b));

const evolve = (id, lv, rnd) => {
  for (let e = DEX[id].evo; e && typeof e[0] === 'number' && lv >= e[0] && rnd() < EVOLVED_CHANCE; e = DEX[id].evo) id = e[1];
  return id;
};
/** Every local rare species that can turn up in this zone. */
export function speciesIn(z) {
  if (!z?.enc?.length) return [];
  const top = levelsOf(z)[1], out = [];
  for (let id of Object.keys(poolOf(z))) {
    out.push(id);
    for (let e = DEX[id].evo; e && typeof e[0] === 'number' && top >= e[0]; e = DEX[id].evo) out.push((id = e[1]));
  }
  return out;
}

function choose(pool, rnd) {
  const list = Object.entries(pool); let r = rnd() * list.reduce((s, [, w]) => s + w, 0);
  for (const [id, w] of list) if ((r -= w) < 0) return id;
  return list[list.length - 1]?.[0];
}

// A wild rare never knocks itself out with recoil.
function tame(m) {
  const safe = (id) => !MOVES[id].recoil;
  if (m.moves.every((x) => safe(x.id))) return m;
  const spare = DEX[m.id].learn.filter(([l, id]) => l <= m.lv && safe(id) && MOVES[id].pow && !m.moves.some((x) => x.id === id)).map(([, id]) => id).reverse();
  m.moves = m.moves.map((x) => (safe(x.id) ? x : spare.length ? mkMove(spare.shift()) : null)).filter(Boolean);
  return m;
}

export function makeRare(id, z, o = {}, rnd = Math.random) {
  const [lo, hi] = levelsOf(z);
  const lv = o.lv || lo + Math.floor(rnd() * (hi - lo + 1));
  const m = makeMon(o.exact ? id : evolve(id, lv, rnd), lv, { shiny: o.shiny, moves: o.moves });
  return o.moves ? m : tame(m);
}

// Debug override, set only through the ?debug hook.
let forced = null;
export function forceRare(id, o = {}) { forced = id ? { id, ...o } : null; }

// Rares that were rolled for the overworld but never met come back on the next roll in that zone.
const kept = new Map();
export const keyOf = (z) => `${z.id}:${habitatOf(z)}`;
export const keepRare = (key, m) => { if (!kept.has(key)) kept.set(key, m); };
export const clearKept = () => kept.clear();

// Roaming Pokémon spawn several times per wild battle and again on every visit to an area. A
// beacon would make each rare among them a find, so roamers share one roll per stretch of travel,
// roughly the distance between two wild battles.
export const ROAM_ROLL_DISTANCE = 120;
const ROAM_BANK = 2;
let bank = 0, last = null;
export function roamTravel(area, x, z) {
  if (last && last.area === area) {
    const d = Math.hypot(x - last.x, z - last.z);
    if (d < 250) bank = Math.min(ROAM_BANK, bank + d / ROAM_ROLL_DISTANCE); // longer jumps are warps
  }
  last = { area, x, z };
}
export const resetTravel = () => { bank = 0; last = null; };

const lucky = new WeakMap();
/** Settles a fresh roll that is about to roam. Returns `m`, or the ordinary roll it replaced. */
export function settleRoamer(m) {
  const common = lucky.get(m); if (!common) return m;
  lucky.delete(m);
  if (bank < 1) return common;
  bank -= 1; return m;
}

/** Wraps the result of a wild roll. */
export function rareRoll(z, m, rnd = Math.random) {
  if (!z?.enc?.length || !m) return m;
  if (forced) {
    const f = forced; if (!f.always) forced = null;
    const id = isRare(f.id) ? f.id : choose(poolOf(z), rnd) || 'mew';
    return makeRare(id, z, { ...f, exact: isRare(f.id) }, rnd);
  }
  if (isRare(m.id)) return tame(m); // listed in the zone's own table
  if (kept.size && kept.has(keyOf(z))) { const k = kept.get(keyOf(z)); kept.delete(keyOf(z)); return k; }
  const r = rnd();
  const id = r < ODDS.mew ? 'mew' : r < ODDS.mew + oddsOf(z) ? choose(poolOf(z), rnd) : null;
  if (!id) return m;
  const rare = makeRare(id, z, {}, rnd); lucky.set(rare, m);
  return rare;
}

// Areas of a later campaign, when present: [{ zoneList, patches: [{ table }], surfTable }].
let later = () => [];
export const setLaterAreas = (fn) => { later = fn; };
const tablesOf = (D) => [...(D.zoneList || []), ...(D.patches || []).map((p) => p.table), D.surfTable].filter((t) => t?.enc?.length);
let reserves = null, reservesOf = null;
function reserveZones() {
  const A = later(); if (!A) return new Set();
  if (A !== reservesOf) {
    reservesOf = A; reserves = new Set();
    for (const D of Object.values(A)) if (D.habitat === 'safari' || /safari/i.test(D.id || '')) for (const z of D.zoneList || []) reserves.add(z.id);
  }
  return reserves;
}
/** Encounter tables outside the first chapter's map. */
export const laterSources = () => Object.values(later() || {}).flatMap(tablesOf);

/** Encounter sources inside a zone: the zone itself and its side trails. */
export function sourcesIn(zn) {
  const out = zn.enc?.length ? [zn] : [];
  const D = zn.area && later()?.[zn.area];
  if (D) return [...new Map(tablesOf(D).filter((t) => t.id === zn.id).map((t) => [t.enc, t])).values()];
  for (const t of TRAILS) if (t.zone === zn.id && t.grass?.length) {
    const enc = t.enc || zn.enc || ZONE[zn.entry]?.enc;
    if (enc) out.push({ id: zn.id, enc, biome: t.biome, trail: t });
  }
  return out;
}
