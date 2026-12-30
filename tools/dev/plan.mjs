// Script for shot.mjs: BOX=x0,z0,x1,z1 [SCALE=5] node tools/dev/shot.mjs plan /tmp/out tools/dev/plan.mjs
import fs from 'node:fs';
export default async ({ eval: ev, out }) => {
  const box = (process.env.BOX || '-160,-390,400,220').split(',').map(Number), s = +(process.env.SCALE || (process.env.BOX ? 5 : 2));
  const u = await ev(([b, k]) => window.draw(b, k), [box, s]);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + '/plan.png', Buffer.from(u.split(',')[1], 'base64'));
};
