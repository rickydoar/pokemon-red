import { AREA_INFO, LINKS, LINK } from './world.js';
import { shapeSet, curve } from './geo.js';
import { DEFS } from './chapters/index.js';
import { labelFloor, labelStairs } from './dungeons/kit.js';

// Normalizes the area definitions of every chapter. Pure data, usable in Node. See README.md.

export const AREAS = {};
export const ZONES = {};
const KIND_SIZE = { center: [10, 8, 0xd8402e, 'POKÉMON CENTER'], mart: [8, 7, 0x2a78c8, 'POKÉ MART'], gym: [14, 11, 0x8a7048, 'GYM'], house: [9, 7, 0xb8402e, null] };

const norm = (list, f) => (list || []).map(f);
// Species of the separate rare-Pokémon set appear only through that set's own rolls.
const RARE = new Set(['mew', 'dratini', 'dragonair', 'dragonite', 'chansey', 'scyther', 'tauros']);
const common = (t) => (t && t.some((e) => RARE.has(e[0])) ? t.filter((e) => !RARE.has(e[0])) : t);
const trailShape = (t) => ({ path: t.pts, w: t.w, sharp: t.sharp, trail: t });

export function define(id, raw) {
  const info = AREA_INFO[id];
  if (!info) throw new Error('campaign: unknown area ' + id);
  const D = { ...info, ...raw, id, chapter: info.chapter, kind: info.kind, name: raw.name || info.name };
  D.land = D.kind === 'land';
  D.enc = common(D.enc); D.surfEnc = common(D.surfEnc);
  D.trails = norm(D.trails, (t) => ({ w: 3.2, kind: 'spur', ...t, area: id, raw: t.pts, pts: t.sharp ? t.pts : curve(t.pts, t.w ?? 3.2), sharp: true, enc: common(t.enc), path: t.path ?? (t.kind === 'hidden' ? 0 : 1.1) }));
  let ground = D.ground || [];
  if (D.size && !ground.length) ground = [{ rect: [0, 0, D.size[0] / 2, D.size[1] / 2] }];
  const all = [...ground, ...D.trails.map(trailShape)];
  D.walk = shapeSet(all);
  D.open = shapeSet(all.filter((s) => s.trail?.kind !== 'hidden'));
  D.main = shapeSet(ground);
  D.trailSet = shapeSet(D.trails.map(trailShape), 12);
  D.waterSet = shapeSet(D.water || [], 40);
  D.surfSet = shapeSet(D.surf || [], 20);
  D.deckSet = shapeSet(D.decks || [], 6);
  D.roadSet = shapeSet((D.roads || []).map((r) => (Array.isArray(r) ? { path: r, w: 2 } : r.path ? { w: 2, ...r } : r)).concat(D.trails.filter((t) => t.path).map((t) => ({ path: t.pts.map(([x, z]) => [x, z]), w: t.path, sharp: true }))), 10);
  const b = [...D.walk.box];
  if (!D.surfSet.empty) { const s = D.surfSet.box; b[0] = Math.min(b[0], s[0]); b[1] = Math.min(b[1], s[1]); b[2] = Math.max(b[2], s[2]); b[3] = Math.max(b[3], s[3]); }
  D.box = b;

  D.buildings = norm(D.buildings, (q) => {
    const k = KIND_SIZE[q.kind] || KIND_SIZE.house, o = { w: k[0], d: k[1], roof: k[2], label: k[3], ry: 0, ...q };
    o.fx = Math.sin(o.ry); o.fz = Math.cos(o.ry);
    o.door = { x: o.x + o.fx * (o.d / 2 + 1.2), z: o.z + o.fz * (o.d / 2 + 1.2) };
    return o;
  });

  // portals
  D.portals = {};
  const add = (link, p) => {
    const L = LINK[link];
    if (!L || (L.a !== id && L.b !== id)) throw new Error(`campaign: ${id} has no link ${link}`);
    const yaw = p.yaw ?? 0, back = p.back ?? 3;
    D.portals[link] = { link, area: id, to: L.a === id ? L.b : L.a, r: 2.2, ...p, x: p.at[0], z: p.at[1], yaw, spawn: p.spawn ? { x: p.spawn[0], z: p.spawn[1] } : { x: p.at[0] + Math.sin(yaw) * back, z: p.at[1] + Math.cos(yaw) * back } };
  };
  for (const q of D.buildings) if (q.to) add(q.to, { at: [q.door.x, q.door.z], yaw: q.ry, back: 1.4, r: 1.3, reach: 2.6, door: q, label: 'Enter ' + (q.name || AREA_INFO[LINK[q.to]?.b === id ? LINK[q.to].a : LINK[q.to]?.b]?.name || q.to), ...(D.exits?.[q.to] || {}) });
  for (const [link, p] of Object.entries(D.exits || {})) if (!D.portals[link]) add(link, p);
  if (D.size) {
    const home = LINKS.find((l) => l.b === id && !D.portals[l.id]);
    if (home) add(home.id, { at: [0, D.size[1] / 2 - 0.6], yaw: Math.PI, back: 1.6, r: 1.2, reach: 1.8, label: 'Leave' });
  }
  const first = Object.values(D.portals)[0];
  D.start = D.spawn ? { x: D.spawn[0], z: D.spawn[1] } : first ? first.spawn : { x: 0, z: 0 };
  D.yaw = D.spawn?.[2] ?? (D.spawn || !first ? Math.PI : first.yaw);

  // zones
  D.zoneList = (D.zones || [{ id: D.zone || id }]).map((z) => {
    const o = { name: D.name, sub: D.sub || '', biome: D.biome, enc: D.enc, habitat: D.habitat || (D.land ? 'meadow' : D.cave ? 'cave' : 'indoor'), music: D.music, ...z, area: id };
    o.enc = common(o.enc);
    o.set = z.ground ? shapeSet(z.ground) : z.path ? shapeSet([{ path: z.path, w: z.w ?? 10 }]) : z.at ? shapeSet([{ disc: [z.at[0], z.at[1], z.r ?? 20] }]) : null;
    ZONES[o.id] = o; return o;
  });
  D.zoneAt = (x, z) => {
    if (D.zoneList.length === 1) return D.zoneList[0];
    let best = 1e9, hit = D.zoneList[0];
    for (const q of D.zoneList) { if (!q.set) continue; const d = q.set.d(x, z, 1e4); if (d < best) { best = d; hit = q; } }
    return hit;
  };

  // grass
  D.patches = [];
  const patch = ([x, z, r], src) => {
    const zn = (src.zone && ZONES[src.zone]) || D.zoneAt(x, z), enc = src.enc || zn.enc;
    D.patches.push({ x, z, r, table: enc ? { id: zn.id, name: zn.name, enc, biome: src.biome || zn.biome, habitat: src.habitat || zn.habitat } : null });
  };
  for (const g of D.grass || []) patch(g, {});
  for (const z of D.zoneList) for (const g of z.grass || []) patch(g, { zone: z.id });
  for (const t of D.trails) for (const g of t.grass || []) patch(g, t);
  D.surfTable = D.surfEnc ? { id: D.zoneList[0].id, name: D.name, enc: D.surfEnc, biome: D.surfBiome || 'sea', habitat: 'water' } : null;

  D.blocks = norm(D.blocks, (k) => ({ r: 1.6, ...k, area: id, x: k.at[0], z: k.at[1], key: 'b_' + k.id }));
  D.finds = norm(D.finds, (f) => ({ ...f, area: id, zone: f.zone || D.zoneAt(f.at[0], f.at[1]).id }));
  D.folk = norm(D.folk, (f) => ({ ...f, area: id }));
  D.places = [
    ...norm(D.places, (p) => ({ ...p, area: id, zone: p.zone || D.zoneAt(p.at[0], p.at[1]).id })),
    ...D.trails.filter((t) => t.name || t.kind === 'hidden').map((t) => {
      let e = t.pts[t.pts.length - 1];
      for (const p of t.pts) if ((p[2] ?? t.w) > (e[2] ?? t.w) + 0.5) e = p;
      if (t.kind === 'loop' && e === t.pts[t.pts.length - 1]) e = t.pts[t.pts.length >> 1];
      const [x, z] = t.goal || e;
      return { id: t.id, at: [x, z], r: t.goalR || Math.max(4, (e[2] ?? t.w) + 0.5), name: t.name, sub: t.sub, kind: t.kind, area: id, zone: t.zone || D.zoneAt(x, z).id, line: t.pts };
    }),
  ];
  D.spots = [...D.folk, ...D.finds, ...D.blocks].map((o) => [o.at[0], o.at[1], o.clear ?? 2.2]);
  for (const p of Object.values(D.portals)) D.spots.push([p.x, p.z, 3], [p.spawn.x, p.spawn.z, 2.5]);
  AREAS[id] = D;
  return D;
}

for (const [id, raw] of Object.entries(DEFS)) if (id[0] !== '@') define(id, labelFloor(id, raw));
labelStairs(AREAS);

// Pokémon Centers and Marts reuse the standard rooms.
for (const info of Object.values(AREA_INFO)) {
  if (AREAS[info.id] || (info.kind !== 'center' && info.kind !== 'mart')) continue;
  const extra = DEFS['@' + info.id] || {};
  define(info.id, { size: info.kind === 'center' ? [16, 12] : [14, 11], standard: info.kind, ...extra });
}
