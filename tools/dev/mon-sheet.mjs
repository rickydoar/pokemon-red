// node tools/dev/shot.mjs 'mon&id=x' /tmp/out tools/dev/mon-sheet.mjs --w 480 --h 480
// Writes views.jpg and clips.jpg contact sheets.
import { execFileSync } from 'child_process';
const sheet = (files, out, cols) => { const a = []; let f = ''; files.forEach((x, i) => { a.push('-i', x); f += `[${i}:v]`; }); const L = files.map((_, i) => `${(i % cols) ? Array(i % cols).fill('w0').join('+') : 0}_${Math.floor(i / cols) ? Array(Math.floor(i / cols)).fill('h0').join('+') : 0}`).join('|'); execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...a, '-filter_complex', `${f}xstack=inputs=${files.length}:layout=${L}`, out]); console.log(out); };
export default async ({ eval: ev, step, shot, out }) => {
  const v = [];
  for (const [i, a] of [0, 0.7, 1.57, 3.14].entries()) { await ev((a) => lab.view(a), a); await step(0.1); v.push(await shot('v' + i)); }
  sheet(v, out + '/views.jpg', 4);
  const c = []; await ev(() => lab.view(0.7, 0.8));
  for (const [n, t] of [['intro', 0.8], ['attack', 0.4], ['shoot', 0.5], ['hit', 0.12], ['happy', 0.42], ['guard', 0.4], ['charge', 0.8], ['faint', 1.2]]) { await ev(([n, t]) => lab.pose(n, t), [n, t]); c.push(await shot(n)); }
  sheet(c, out + '/clips.jpg', 4);
};
