// Music and sound effects for the later campaign. src/audio.js forwards to this module.
// All melodies are original.
import { SONGS } from './audio/songs.js';
import { compile } from './audio/score.js';
import { INST, hz, sample, zoneOf, rng } from './audio/synth.js';
export { makeSfx as campaignSfx } from './audio/sfx.js';

const AHEAD = 0.3, FADE = 0.35;
const compiled = {};
const score = (name, pass) => (compiled[name + pass] ||= compile(SONGS[name], pass));

export const hasCampaignMusic = (name) => typeof name === 'string' && Object.hasOwn(SONGS, name);

const gain = (ctx, v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
function panned(ctx, pan, to) {
  if (!pan || !ctx.createStereoPanner) return to;
  const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(to); return p;
}

// Reverb from one generated mono impulse response, cached per context and length.
const impulses = new WeakMap();
function room(ctx, out, { len = 1.6, tone = 3000 }) {
  let c = impulses.get(ctx); if (!c) impulses.set(ctx, (c = {}));
  if (!c[len]) {
    const sr = ctx.sampleRate, n = Math.floor(sr * len), r = rng(99); c[len] = ctx.createBuffer(1, n, sr);
    const d = c[len].getChannelData(0), pre = Math.floor(sr * 0.015); let lp = 0;
    for (let i = pre; i < n; i++) { const u = i / n; lp += (0.6 - 0.5 * u) * (r() * 2 - 1 - lp); d[i] = lp * Math.exp(-6.5 * u) * Math.min(1, (i - pre) / (sr * 0.02)); }
  }
  const cv = ctx.createConvolver(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), wet = gain(ctx, 1.8, out);
  cv.buffer = c[len]; hp.type = 'highpass'; hp.frequency.value = 250; lp.type = 'lowpass'; lp.frequency.value = tone;
  hp.connect(cv); cv.connect(lp); lp.connect(wet);
  return { inp: hp, nodes: [hp, cv, lp, wet] };
}
function echo(ctx, out, time, fb = 0.35) {
  const inp = gain(ctx, 1), d = ctx.createDelay(2), lp = ctx.createBiquadFilter(), back = gain(ctx, fb);
  d.delayTime.value = Math.min(1.9, time); lp.type = 'lowpass'; lp.frequency.value = 2200;
  inp.connect(d); d.connect(lp); lp.connect(back); back.connect(d); lp.connect(panned(ctx, 0.35, out));
  return { inp, nodes: [inp, d, lp, back] };
}

function startTrack(ctx, bus, name) {
  const S = SONGS[name], now = ctx.currentTime;
  const out = gain(ctx, S.gain, bus);
  const nodes = [out], chans = {}, kits = {};
  const rv = room(ctx, out, S.room); nodes.push(...rv.nodes);
  const ec = S.echo ? echo(ctx, out, (S.echo.beats * 60) / S.bpm, S.echo.fb) : null; if (ec) nodes.push(...ec.nodes);
  for (const [k, P] of Object.entries(S.parts)) {
    const g = gain(ctx, P.vol, panned(ctx, P.pan, out)); nodes.push(g);
    if (P.rev) g.connect(gain(ctx, P.rev, rv.inp));
    if (ec && P.echo) g.connect(gain(ctx, P.echo, ec.inp));
    chans[k] = { g, P, I: INST[P.inst] };
  }
  for (const [k, v] of Object.entries(S.kit || {})) {
    const [vol, pan = 0, rev = 0] = Array.isArray(v) ? v : [v];
    const g = gain(ctx, vol, panned(ctx, pan, out)); nodes.push(g);
    if (rev) g.connect(gain(ctx, rev, rv.inp));
    kits[k] = { 1: g };
  }
  // Samples to render, in order of first use. They are prepared a few per tick to avoid a hitch.
  const warm = new Map();
  for (const pass of [0, 1]) for (const e of score(name, pass).events) {
    const n = e.drum || S.parts[e.part].inst, z = e.drum ? undefined : zoneOf(n, e.n), k = n + z;
    if (!warm.has(k)) warm.set(k, [n, z]);
  }
  return { name, S, ctx, out, nodes, chans, kits, live: new Set(), t0: now + 0.06, i: 0, pass: 0, warm: [...warm.values()], r: rng(17) };
}

function track(T, src, end) {
  T.live.add(src); src.onended = () => { T.live.delete(src); src.disconnect(); };
  src.stop(end);
}

function play(T, e, t) {
  const { ctx } = T;
  if (e.drum) {
    const kit = T.kits[e.drum];
    const s = ctx.createBufferSource(); s.buffer = sample(ctx, e.drum).buf;
    s.connect((kit[e.v] ||= gain(ctx, e.v, kit[1])));
    s.start(t); track(T, s, t + s.buffer.duration + 0.02);
    return;
  }
  const { g: dest, P, I } = T.chans[e.part], smp = sample(ctx, P.inst, zoneOf(P.inst, e.n));
  const s = ctx.createBufferSource(), g = ctx.createGain(), rate = hz(e.n) / smp.f0, v = e.v * (0.94 + 0.12 * T.r());
  s.buffer = smp.buf; s.playbackRate.setValueAtTime(rate, t);
  let end;
  if (I.held) {
    s.loop = true; s.loopStart = smp.ls; s.loopEnd = smp.le;
    if (I.glide && e.from !== undefined && e.from !== e.n && Math.abs(e.from - e.n) < 10) { s.playbackRate.setValueAtTime(hz(e.from) / smp.f0, t); s.playbackRate.exponentialRampToValueAtTime(rate, t + I.glide); }
    const att = Math.min(P.att ?? I.att, e.d * 0.6), rel = P.rel ?? I.rel, off = t + Math.max(e.d, att);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + att);
    // some leads settle a little after the attack
    let hold = v;
    if (I.sus) { const k = Math.min(1, (off - t - att) / 0.4); hold = v * (1 - (1 - I.sus) * k); if (k > 0) g.gain.linearRampToValueAtTime(hold, t + att + 0.4 * k); }
    g.gain.setValueAtTime(hold, off); g.gain.setTargetAtTime(0, off, rel / 3.5);
    end = off + rel * 1.4;
    // start each voice at its own point in the loop so chords don't phase together
    s.start(t, smp.ls ? 0 : T.r() * (smp.le - 0.01));
  } else {
    const full = smp.buf.duration / rate, rel = P.rel ?? I.rel;
    g.gain.setValueAtTime(v, t); end = t + full;
    if (rel && e.d + rel * 1.4 < full) { g.gain.setValueAtTime(v, t + e.d); g.gain.setTargetAtTime(0, t + e.d, rel / 3.5); end = t + e.d + rel * 1.4; }
    s.start(t);
  }
  s.connect(g); g.connect(dest); track(T, s, end + 0.01);
}

function stopTrack(T) {
  const now = T.ctx.currentTime, g = T.out.gain;
  g.setValueAtTime(T.S.gain, now); g.linearRampToValueAtTime(0, now + FADE);
  for (const s of T.live) { try { s.stop(now + FADE + 0.02); } catch { /* already stopped */ } }
  T.dead = now + FADE + 0.1;
}

let cur = null; const dying = [];
// Called from the scheduler in src/audio.js with the requested track name.
export function campaignTick(name, ctx, bus) {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (cur && cur.ctx !== ctx) { cur = null; dying.length = 0; }
  if (cur && cur.name !== name) { stopTrack(cur); dying.push(cur); cur = null; }
  while (dying.length && dying[0].dead < now) { const T = dying.shift(); for (const n of T.nodes) n.disconnect(); T.live.clear(); }
  if (!cur) { if (!hasCampaignMusic(name)) return; cur = startTrack(ctx, bus, name); }
  const T = cur; let sc = score(name, T.pass % 2);
  const until = performance.now() + 3;
  while (T.warm.length && performance.now() < until) sample(ctx, ...T.warm.shift());
  // After a stall (background tab), resume where we were instead of firing a burst.
  const nextAt = T.t0 + (T.i < sc.events.length ? sc.events[T.i].t : sc.len);
  if (nextAt < now - 0.25) T.t0 = now + 0.05 - (nextAt - T.t0);
  for (;;) {
    if (T.i >= sc.events.length) {
      if (T.t0 + sc.len > now + AHEAD) break;
      T.t0 += sc.len; T.i = 0; T.pass++; sc = score(name, T.pass % 2);
    }
    const e = sc.events[T.i]; if (T.t0 + e.t > now + AHEAD) break;
    play(T, e, Math.max(now, T.t0 + e.t)); T.i++;
  }
}
