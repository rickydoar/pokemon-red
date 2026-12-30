// Turns the written scores in songs.js into timed note events. No Web Audio here.

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const acc = (s) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
function midi(s) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) return null;
  return 12 * (+m[3] + 1) + PC[m[1]] + acc(m[2]);
}

const QUAL = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  6: [0, 4, 7, 9], m6: [0, 3, 7, 9], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], sus4: [0, 5, 7],
};
function chord(sym) {
  const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(sym);
  if (!m || !QUAL[m[3]]) throw new Error('bad chord ' + sym);
  const root = (PC[m[1]] + acc(m[2]) + 12) % 12, iv = QUAL[m[3]];
  return { sym, root, iv, bass: m[4] ? (PC[m[4]] + acc(m[5]) + 12) % 12 : root, pcs: iv.map((i) => (root + i) % 12) };
}

const bars = (s) => s.split('|').map((b) => b.trim()).filter(Boolean);
const toks = (b) => b.split(/\s+/).filter(Boolean);

// "E5:4 G5 A5:2 r:2 _:4" -> [{ at, len, tok, vel }]. A missing length repeats the last one.
// "_" holds the previous note, "r" rests, "!" accents. "C4+E4" plays both notes.
function parseLine(str, bar, errs, what) {
  const out = []; let len = 1, prev = null;
  bars(str).forEach((b, bi) => {
    let at = 0;
    for (const raw of toks(b)) {
      let [tok, l] = raw.split(':'); if (l !== undefined) len = +l;
      let vel = 1; if (tok.endsWith('!')) { vel = 1.25; tok = tok.slice(0, -1); }
      if (!(len > 0)) errs.push(`${what} bar ${bi + 1}: bad length in ${raw}`);
      if (tok === '_') { if (prev) prev.len += len; else errs.push(`${what} bar ${bi + 1}: tie after rest`); }
      else if (tok === 'r') prev = null;
      else out.push((prev = { at: bi * bar + at, len, tok, vel }));
      at += len;
    }
    if (Math.abs(at - bar) > 1e-6) errs.push(`${what} bar ${bi + 1}: ${at} steps, expected ${bar}`);
  });
  return { notes: out, nbars: bars(str).length };
}

function parseChords(str, bar) {
  const out = [];
  bars(str).forEach((b, bi) => {
    const ts = toks(b), len = bar / ts.length; // several chords share the bar evenly
    ts.forEach((s, i) => out.push({ ...chord(s), at: bi * bar + i * len, len }));
  });
  return out;
}

// Part constructors used by songs.js.
export const mel = (line, o = {}) => ({ kind: 'mel', line, ...o });
export const bass = (line, o = {}) => ({ kind: 'bass', line, ...o }); // R root (or slash bass), 3 5 6 7 chord steps, 8 octave, A semitone into the next chord
export const arp = (line, o = {}) => ({ kind: 'arp', line, ...o }); // index into the stacked chord tones
export const comp = (line, o = {}) => ({ kind: 'comp', line, ...o }); // x = whole voicing
export const pad = (o = {}) => ({ kind: 'pad', ...o });

const place = (pc, lo) => lo + ((((pc - lo) % 12) + 12) % 12);

function voicing(ch, lo, n, prev) {
  let pcs = ch.pcs;
  // thin out big chords: third and seventh matter most
  if (pcs.length > n) pcs = (ch.iv[3] === 11 ? [1, 3, 2, 0] : [1, 3, 0, 2]).map((i) => pcs[i]).filter((p) => p !== undefined).slice(0, n);
  const cands = [];
  for (let r = 0; r < pcs.length; r++) {
    const v = [place(pcs[r], lo)];
    for (let i = 1; i < n; i++) v.push(place(pcs[(r + i) % pcs.length], v[i - 1] + 1));
    cands.push(v);
  }
  const mid = (v) => v.reduce((a, b) => a + b, 0) / v.length, home = lo + 10;
  const cost = (v) => Math.abs(mid(v) - home) * (prev ? 0.5 : 1) + (prev ? v.reduce((a, x, i) => a + Math.abs(x - (prev[i] ?? x)), 0) / v.length : 0) + (v.some((x, i) => i && x - v[i - 1] === 1) ? 8 : 0);
  return cands.reduce((a, b) => (cost(b) < cost(a) ? b : a));
}

function bassNote(tok, ch, next, lo) {
  const r = place(ch.bass, lo), root = place(ch.root, lo);
  if (tok === 'A') { const nx = place(next.bass, lo); return nx + (nx > r ? -1 : 1); }
  const n = { R: r, 3: root + ch.iv[1], 5: root + ch.iv[2], 6: root + 9, 7: root + (ch.iv[3] ?? 10), 8: r + 12 }[tok];
  if (n === undefined) throw new Error('bad bass token ' + tok);
  return n;
}

const DVEL = { X: 1.3, x: 1, o: 0.6, g: 0.35 };

// Compiles one pass. Returns { events: [{ t, d, part, n, v, from }], len, errs, chords }.
export function compile(song, pass = 0) {
  const bar = song.bar, spb = song.spb || 4, st = 60 / song.bpm / spb, errs = [], events = [], allChords = [];
  const sw = song.swing || 0; // delays every off-beat step
  const time = (s) => { if (!sw) return s * st; const p = s % 2; return (s - p + (p <= 1 ? p * (1 + sw) : 1 + sw + (p - 1) * (1 - sw))) * st; };
  const secs = song.sections.map((s) => (pass % 2 && s.alt ? { ...s, play: { ...s.play, ...s.alt } } : s));
  let off = 0;
  const parsed = secs.map((s) => { const ch = parseChords(s.chords, bar).map((c) => ({ ...c, at: c.at + off })); const nb = bars(s.chords).length; const r = { s, ch, nb, off }; off += nb * bar; allChords.push(...r.ch); return r; });
  const total = off, chordAt = (a) => { let i = allChords.length - 1; while (i > 0 && allChords[i].at > a + 1e-6) i--; return i; };
  const lastV = {}, lastN = {};
  for (const { s, ch, nb, off: o } of parsed) {
    for (const [part, spec] of Object.entries(s.play || {})) {
      const P = song.parts[part]; if (!P) { errs.push('unknown part ' + part); continue; }
      const what = `${s.name || 'sec'} ${part}`;
      const emit = (at, len, n, v = 1) => {
        const gate = P.gate ?? 1, t = time(at), d = (time(at + len) - t) * gate;
        const m = n + (spec.tr || 0), L = lastN[part];
        events.push({ t, d, at, len, part, n: m, v: v * (spec.v || 1), from: L && at - L.end <= 1 ? L.n : undefined }); lastN[part] = { n: m, end: at + len };
      };
      const lo = spec.lo ?? P.lo ?? (spec.kind === 'bass' ? 36 : 55), nv = spec.nv ?? P.nv ?? 3;
      const voice = (c) => (c.v ||= {})[part] ||= (lastV[part] = voicing(c, lo, nv, lastV[part]));
      if (spec.kind === 'pad') {
        for (let i = 0; i < ch.length; i++) {
          let len = ch[i].len; const c = ch[i];
          while (i + 1 < ch.length && ch[i + 1].sym === c.sym) len += ch[++i].len;
          for (const n of voice(c)) emit(c.at, len, n);
        }
        continue;
      }
      const { notes, nbars } = parseLine(spec.line, bar, errs, what);
      if (spec.kind === 'mel' && nbars !== nb) errs.push(`${what}: ${nbars} bars, expected ${nb}`);
      if (nb % nbars) errs.push(`${what}: pattern of ${nbars} bars does not fit ${nb}`);
      for (let rep = 0; rep < nb; rep += nbars) for (const e of notes) {
        const at = o + rep * bar + e.at; if (at >= o + nb * bar) break;
        const ci = chordAt(at), c = allChords[ci], nx = allChords[(ci + 1) % allChords.length];
        // accompaniment notes stop at a chord change
        const len = spec.kind === 'mel' ? e.len : Math.min(e.len, c.at + c.len - at);
        if (spec.kind === 'mel') for (const k of e.tok.split('+')) { const n = midi(k); if (n === null) errs.push(`${what}: bad note ${k}`); else emit(at, len, n, e.vel); }
        else if (spec.kind === 'bass') emit(at, len, bassNote(e.tok, c, nx, lo), e.vel);
        else if (spec.kind === 'comp') for (const n of voice(c)) emit(at, len, n, e.vel);
        else if (spec.kind === 'arp') {
          let stack;
          if (P.root) { const r = place(c.root, lo); stack = [0, 12, 24, 36].flatMap((oc) => c.iv.map((x) => r + oc + x)); }
          else { const v = voice(c); stack = [0, 12, 24].flatMap((oc) => v.map((x) => x + oc)); }
          emit(at, len, stack[+e.tok], e.vel);
        }
      }
    }
    // drums repeat through the section; `first` and `fill` replace them on the first and last bar
    const grid = (dn, pat) => bars(pat).map((b, i) => { b = b.replace(/\s/g, ''); if (b.length !== bar) errs.push(`${s.name} drum ${dn} bar ${i + 1}: ${b.length} steps`); return b; });
    for (const dn of new Set([...Object.keys(s.drums || {}), ...Object.keys(s.first || {}), ...Object.keys(s.fill || {})])) {
      const pb = s.drums?.[dn] && grid(dn, s.drums[dn]), f0 = s.first?.[dn] && grid(dn, s.first[dn])[0], f1 = s.fill?.[dn] && grid(dn, s.fill[dn])[0];
      for (let b = 0; b < nb; b++) {
        const p = (b === nb - 1 && f1) || (b === 0 && f0) || (pb && pb[b % pb.length]); if (!p) continue;
        for (let i = 0; i < bar; i++) if (DVEL[p[i]]) { const at = o + b * bar + i; events.push({ t: time(at), d: 0, at, len: 0, drum: dn, v: DVEL[p[i]] }); }
      }
    }
  }
  events.sort((a, b) => a.t - b.t);
  return { events, len: total * st, steps: total, errs, chords: allChords };
}
