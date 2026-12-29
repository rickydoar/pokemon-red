import { creature } from '/src/hd/creatures/kit/index.js';
export default creature({
  id: 'zz_test', base: { c: 0xffd23a, c2: 0xf5b82a }, colors: { red: 0xf04a3a, brown: 0x8a5a30, dark: 0x2a2430 },
  floor: 0,
  build(S) {
    S.bone('hips', 'root', [0, 0.2, 0]); S.ball([0, 0.3, 0], [0.2, 0.22, 0.18]);
    S.bone('chest', 'hips', [0, 0.38, 0]); S.ball([0, 0.45, 0], [0.16, 0.15, 0.15], { k: 0.08 });
    S.bone('head', 'chest', [0, 0.55, 0]); S.ball([0, 0.7, 0.02], [0.25, 0.2, 0.21], { k: 0.06 });
    S.both(() => {
      S.ball([0.1, 0.65, 0.05], [0.15, 0.13, 0.15]);
      const ear = S.chain('ear', 'head', [[0.12, 0.82, 0], [0.22, 0.98, 0], [0.3, 1.12, 0]], [0.06, 0.06, 0.015], { kind: 'ear', sided: true, flat: 0.6, up: [0, 0, 1], k: 0.03 });
      S.paint('dark', () => S.ball([0.3, 1.12, 0], 0.1));
      S.paint('red', () => S.ball(S.surf([0, 0.64, 0.02], [0.75, 0, 0.65]), 0.05));
      S.with({ group: 'limb' }, () => {
        S.bone('armL', 'chest', [0.13, 0.46, 0.03]); S.bone('foreL', 'armL', [0.19, 0.38, 0.06]);
        S.limb([0.13, 0.46, 0.03], [0.19, 0.38, 0.06], 0.05, 0.045, { bone: 'armL', k: 0.02 }); S.limb([0.19, 0.38, 0.06], [0.22, 0.31, 0.1], 0.045, 0.04, { bone: 'foreL', k: 0.02 });
        S.bone('legL', 'hips', [0.1, 0.2, 0]); S.bone('shinL', 'legL', [0.12, 0.12, 0.04]); S.bone('footL', 'shinL', [0.12, 0.05, 0]);
        S.limb([0.1, 0.2, 0], [0.12, 0.12, 0.04], 0.08, 0.065, { bone: 'legL' }); S.limb([0.12, 0.12, 0.04], [0.12, 0.05, 0], 0.065, 0.05, { bone: 'shinL' }); S.ball([0.12, 0.04, 0.05], [0.06, 0.045, 0.1], { bone: 'footL', k: 0.02 });
      });
    });
    S.chain('tail', 'hips', [[0, 0.22, -0.12], [0, 0.3, -0.3], [0, 0.45, -0.4]], [0.04, 0.04, 0.05], { color: 'brown' });
    S.leaf([0, 0.45, -0.4], [0, 0.7, -0.5], { width: 0.18, normal: [1, 0, 0], color: 'base', color2: 'red', tip: 0.3 });
    S.eyes({ from: [0, 0.72, 0.02], dir: [0.45, 0, 1], w: 0.04, h: 0.045, style: 'bead', color: 0x201818 });
    S.mouth({ from: [0, 0.64, 0.02], w: 0.04, cat: 0.012 });
  },
});
