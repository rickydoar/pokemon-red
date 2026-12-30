// Adaptive resolution. Lowers the render scale in small steps while frames run long and
// raises it again once there is headroom. Pure logic: feed it frame times, read `scale`.

const STEP = 0.05, WINDOW = 1;

/**
 * floor: lowest scale. refl: whether one rung of the ladder may switch water reflections off.
 * onChange(state) runs whenever the rung changes.
 */
export function createAdaptive({ floor = 0.65, onChange } = {}) {
  const A = { scale: 1, reflOff: false, rung: 0, cap: 0, canDropRefl: false };
  let rungs = [], buf = [], acc = 0, settle = 3, slow = 0, fast = 0, patience = 6, sinceUp = 1e9;
  let probe = null, hold = 0, holdFor = 60, calm = 0;

  function ladder() {
    const n = Math.max(0, Math.round((1 - floor) / STEP));
    rungs = [{ scale: 1, reflOff: false }];
    for (let i = 1; i <= n; i++) {
      const scale = +(1 - i * STEP).toFixed(2);
      rungs.push({ scale, reflOff: rungs[rungs.length - 1].reflOff });
      // Reflections are the costliest single effect; give them up before the picture gets soft.
      if (i === 3 && A.canDropRefl) rungs.push({ scale, reflOff: true });
    }
  }
  ladder();

  function go(r) {
    r = Math.max(0, Math.min(rungs.length - 1, r));
    slow = fast = 0; settle = 1;
    if (r === A.rung) return;
    A.rung = r; Object.assign(A, rungs[r]); onChange?.(A);
  }

  function judge(ms) {
    const budget = 1000 / Math.min(A.cap || 60, 60);
    const slowAt = Math.max(budget * 1.3, 27), fastAt = Math.max(budget * 1.12, 19);
    sinceUp += WINDOW; if (hold > 0) hold -= WINDOW;
    if (++calm > 60) { calm = 0; patience = Math.max(6, patience / 2); }
    if (ms > slowAt) { slow++; fast = 0; } else { slow = 0; fast = ms < fastAt ? fast + WINDOW : 0; }

    if (probe && A.rung - probe.rung >= 4 && slow > 0) {
      // Several steps bought nothing: the limit is the CPU or a capped display, so give the pixels back.
      const gain = 1 - ms / probe.ms, back = probe.rung;
      probe = null;
      if (gain < 0.1) { hold = holdFor; holdFor = Math.min(600, holdFor * 2); go(back); return; }
    }
    if (slow >= 2 && hold <= 0 && A.rung < rungs.length - 1) {
      if (sinceUp < 10) { patience = Math.min(48, patience * 2); calm = 0; }
      sinceUp = 1e9;
      probe ||= { rung: A.rung, ms };
      go(A.rung + (ms > slowAt * 1.8 ? 2 : 1));
      return;
    }
    if (!slow) probe = null;
    // Once one step up has held, the next ones follow sooner.
    if (A.rung > 0 && fast >= (sinceUp < 20 ? Math.min(patience, 4) : patience) * (A.reflOff && rungs[A.rung - 1].reflOff === false ? 2 : 1)) { sinceUp = 0; go(A.rung - 1); }
  }

  return Object.assign(A, {
    /** raw: seconds since the previous frame. */
    tick(raw) {
      if (!(raw > 0)) return;
      if (raw > 0.5) { buf.length = 0; acc = 0; return; } // tab switch or loading
      if (settle > 0) { settle -= raw; return; }
      buf.push(raw * 1000); acc += raw;
      if (acc < WINDOW || buf.length < 4) return;
      buf.sort((a, b) => a - b);
      // Mean without the worst tenth: ignores hitches but still sees alternating 16/33 ms frames.
      const n = Math.max(1, Math.floor(buf.length * 0.9)); let ms = 0;
      for (let i = 0; i < n; i++) ms += buf[i];
      ms /= n;
      buf.length = 0; acc = 0;
      judge(ms);
    },
    /** Ignore the next moments, for example after entering a new scene. */
    pause(sec = 2) { settle = Math.max(settle, sec); buf.length = 0; acc = 0; slow = 0; probe = null; },
    reset({ floor: f = floor, cap = A.cap, canDropRefl = A.canDropRefl } = {}) {
      floor = f; A.cap = cap; A.canDropRefl = canDropRefl; ladder();
      A.rung = 0; A.scale = 1; A.reflOff = false; slow = fast = hold = calm = 0; holdFor = 60; patience = 6; sinceUp = 1e9; probe = null; settle = 3; buf.length = 0; acc = 0;
    },
  });
}
