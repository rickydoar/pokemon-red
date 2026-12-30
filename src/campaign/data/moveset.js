// Picks a sensible default moveset for higher-level Pokémon. No imports: data.js passes its tables in.

/** Levels up to here keep the first chapter's rule of the four most recent moves. */
export const PICK_ABOVE = 20;

/** How much an attack is worth to this species, in effective power. */
export function attackValue(d, mv) {
  if (!mv.pow) return 0;
  if (mv.half) return 45;
  const [, atk, , spa] = d.base, stat = mv.cat === 'p' ? atk : spa;
  let v = mv.pow * (mv.always ? 1.03 : mv.acc / 100) * ((2 * stat + 20) / (2 * Math.max(atk, spa) + 20));
  if (d.types.includes(mv.type)) v *= 1.5;
  if (mv.pp <= 5) v *= 0.95;
  if (mv.recoil) v *= 0.85;
  if (mv.drain) v *= 1.15;
  if (mv.crit) v *= 1.05;
  if (mv.pri) v *= 1.15;
  if (mv.flinch && mv.ch) v *= 1 + mv.flinch * 0.2;
  if (mv.st || mv.conf || mv.stat) v *= 1 + (mv.ch || 0) * (mv.st === 'par' ? 0.3 : 0.15);
  return v;
}

/** How much a status move is worth to this species, on the same scale. */
export function statusValue(d, mv) {
  if (mv.heal) return 80;
  if (mv.st) return ({ slp: 78, par: 68, brn: 58, psn: 52 }[mv.st] || 50) * (0.5 + mv.acc / 200);
  if (mv.conf) return 50 * (0.5 + mv.acc / 200);
  if (!mv.stat) return 0;
  const [k, n] = mv.stat, [, atk, , spa, , spe] = d.base;
  if (Math.abs(n) < 2) return 25;
  if (!mv.self) return 40;
  if (k === 'atk' || k === 'spa') return 70 * ((k === 'atk' ? atk : spa) / Math.max(atk, spa)) ** 2;
  return k === 'spe' && spe < 100 ? 50 : 42;
}

/**
 * Up to four moves from `list` (oldest first): the best attack of each of the species' own types,
 * then coverage of other types and at most one worthwhile status move. Returned oldest first.
 */
export function pickMoves(d, list, MOVES) {
  const val = (id) => attackValue(d, MOVES[id]), sval = (id) => statusValue(d, MOVES[id]);
  const attacks = list.filter((id) => MOVES[id].pow).sort((a, b) => val(b) - val(a));
  const out = [];
  for (const t of d.types) { const a = attacks.find((id) => MOVES[id].type === t); if (a) out.push(a); }
  if (!out.length && attacks.length) out.push(attacks[0]);
  const top = out.length ? Math.max(...out.map(val)) : 60;
  const status = list.filter((id) => !MOVES[id].pow).sort((a, b) => sval(b) - sval(a));
  // A second attack of a covered type is worth less, unless the first runs out of PP quickly.
  const gain = (id) => {
    const mv = MOVES[id], same = out.find((o) => MOVES[o].type === mv.type);
    if (!same) return val(id) * (val(id) < top * 0.4 ? 0.6 : 1);
    return val(id) * (MOVES[same].pp <= 5 && mv.pp >= 10 ? 0.6 : mv.pri && !MOVES[same].pri ? 0.7 : 0.45);
  };
  let used = false;
  while (out.length < 4) {
    const a = attacks.filter((id) => !out.includes(id)).sort((p, q) => gain(q) - gain(p))[0];
    const s = used ? null : status[0];
    const sv = s ? sval(s) * Math.min(1.15, Math.max(0.7, top / 130)) : 0;
    if (s && (!a || sv > gain(a))) { out.push(s); used = true; }
    else if (a) out.push(a);
    else { const rest = status.find((id) => !out.includes(id)); if (!rest) break; out.push(rest); }
  }
  return list.filter((id) => out.includes(id));
}
