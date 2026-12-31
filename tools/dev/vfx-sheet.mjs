// Contact sheets and cost report for move effects.
// usage: M=hydropump,fireblast V=p,e,ps,es node tools/dev/shot.mjs 'vfx&arena&a=blastoise&d=charizard' /tmp/vfx tools/dev/vfx-sheet.mjs --w 480 --h 270
// V picks variants: p (player), e (foe), with an s suffix for Surge and an m suffix for a miss.
// N frames per sheet (default 12), SPAN seconds covered (default: measured length). DRY=1 skips pictures.
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';

export default async ({ eval: ev, out }) => {
  const moves = (process.env.M || 'hydropump').split(','), vars = (process.env.V || 'p').split(',');
  const N = +(process.env.N || 12), dry = !!process.env.DRY;
  await ev(async () => {
    const { runMove } = await import('/src/hd/vfx/run.js');
    const errs = (window.errs = []);
    const ce = console.error; console.error = (...a) => { errs.push(a.map((x) => x?.stack || String(x)).join(' ')); ce(...a); };
    window.go = (id, v) => {
      lab.clear(); lab.POST.reset(); lab.B.shot('idle', lab.B.P, lab.B.E);
      const a = v[0] === 'e' ? lab.B.E : lab.B.P, d = lab.B.other(a), miss = v.includes('m');
      lab.done = false; lab.hits = 0; lab.hitT = -1; lab.t0 = lab.clock.t;
      runMove(lab.B, a, d, lab.MOVES[id], v.includes('s'), () => { lab.hits++; lab.hitT = lab.clock.t - lab.t0; if (!miss && lab.S.cur) lab.S.cur.landed = true; d.c.wobble = 1; }, { missed: miss })
        .then(() => { lab.done = true; lab.dur = lab.clock.t - lab.t0; });
    };
    window.cost = () => {
      let calls = 0, tris = 0;
      lab.S.root.traverseVisible((o) => {
        if (!o.isMesh || !o.geometry) return;
        const g = o.geometry, n = Math.min(g.index ? g.index.count : g.attributes.position?.count || 0, g.drawRange.count);
        const inst = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? Math.min(g.instanceCount, 1e5) : 1;
        if (!n || !inst) return; calls++; tris += (n / 3) * inst;
      });
      return [calls, tris];
    };
  });
  for (const id of moves) for (const v of vars) {
    const r = await ev(async ([id, v]) => {
      window.go(id, v); let calls = 0, tris = 0, cpu = 0, n = 0;
      while (!lab.done && n < 300) {
        const t = performance.now(); await lab.step(1 / 30); cpu += performance.now() - t; n++;
        const [c, tr] = window.cost(); calls = Math.max(calls, c); tris = Math.max(tris, tr);
      }
      const res = { done: lab.done, dur: +(lab.dur || 0).toFixed(2), hit: +lab.hitT.toFixed(2), hits: lab.hits, calls, ktris: Math.round(tris / 1000), ms: +(cpu / Math.max(1, n)).toFixed(1) };
      await lab.step(6);
      res.left = lab.S.list.filter((f) => !f.dead && f.life < 1e8).length;
      res.errs = window.errs.splice(0).slice(0, 3);
      return res;
    }, [id, v]);
    console.log(id, v, JSON.stringify(r));
    if (dry) continue;
    const span = +(process.env.SPAN || r.dur || 3), dir = path.join(out, `${id}-${v}`); fs.mkdirSync(dir, { recursive: true });
    await ev(([id, v]) => window.go(id, v), [id, v]);
    for (let i = 0; i < N; i++) {
      const b64 = await ev(async (dt) => { await lab.step(dt); lab.draw(); return lab.renderer.domElement.toDataURL('image/jpeg', 0.85).split(',')[1]; }, span / N);
      fs.writeFileSync(path.join(dir, `${String(i).padStart(2, '0')}.jpg`), Buffer.from(b64, 'base64'));
    }
    const file = path.join(out, `${id}-${v}.jpg`);
    spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', path.join(dir, '%02d.jpg'), '-vf', `tile=4x${Math.ceil(N / 4)}:padding=2`, '-frames:v', '1', '-q:v', '3', file]);
    console.log(file);
  }
};
