// Shared skeleton layout. All rest rotations are identity; positions are in bind space (metres, +Z forward, +X = character left).
export const D = {
  hipY: 0.80, thighY: 0.755, kneeY: 0.425, ankleY: 0.085, legX: 0.078,
  spineY: 0.90, chestY: 1.01, neckY: 1.175, headY: 1.255,
  shX: 0.142, shY: 1.135, elbowY: 0.915, wristY: 0.715, knuckleY: 0.645,
  headC: [0, 1.405, 0.005],
};

const list = [];
const add = (n, p, x, y, z) => list.push({ n, p, pos: [x, y, z] });
add('root', null, 0, 0, 0);
add('hips', 'root', 0, D.hipY, 0);
add('spine', 'hips', 0, D.spineY, 0);
add('chest', 'spine', 0, D.chestY, 0);
add('neck', 'chest', 0, D.neckY, -0.005);
add('head', 'neck', 0, D.headY, 0);
add('hairB', 'head', 0, 1.43, -0.10);
add('hairT', 'head', 0, 1.50, -0.02);
add('hairF', 'head', 0, 1.50, 0.10);
add('hairL', 'head', 0.11, 1.44, -0.01);
add('hairR', 'head', -0.11, 1.44, -0.01);
add('hairX', 'head', 0, 1.40, -0.12);
add('pack', 'chest', 0, 1.13, -0.10);
add('charm', 'pack', 0.128, 1.025, -0.20);
for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
  add('clav' + k, 'chest', s * 0.04, D.shY, 0);
  add('arm' + k, 'clav' + k, s * D.shX, D.shY, 0);
  add('fore' + k, 'arm' + k, s * D.shX, D.elbowY, 0);
  add('hand' + k, 'fore' + k, s * D.shX, D.wristY, 0);
  add('fing' + k, 'hand' + k, s * D.shX, D.knuckleY, -0.01);
  add('idx' + k, 'hand' + k, s * D.shX, D.knuckleY, 0.025);
  add('thumb' + k, 'hand' + k, s * (D.shX - 0.008), D.wristY - 0.022, 0.03);
  add('thigh' + k, 'hips', s * D.legX, D.thighY, 0);
  add('shin' + k, 'thigh' + k, s * D.legX, D.kneeY, 0);
  add('foot' + k, 'shin' + k, s * D.legX, D.ankleY, 0);
  add('toe' + k, 'foot' + k, s * D.legX, 0.03, 0.10);
}
add('hemF', 'hips', 0, 0.86, 0.06);
add('hemB', 'hips', 0, 0.86, -0.06);
add('hemL', 'hips', 0.10, 0.86, 0);
add('hemR', 'hips', -0.10, 0.86, 0);
// Held prop in the left fist. Authored upright (+Y) about this grip point.
add('prop', 'handL', D.shX - 0.022, 0.655, 0.004);

export const BONES = list;
export const B = Object.fromEntries(list.map((b, i) => [b.n, i]));
export const MIR = {};
for (const b of list) if (b.n.endsWith('L') && B[b.n.slice(0, -1) + 'R'] !== undefined) { const r = B[b.n.slice(0, -1) + 'R']; MIR[B[b.n]] = r; MIR[r] = B[b.n]; }

// Proportion pass: authored coordinates -> final bind coordinates.
// Legs are shortened slightly and the head group is enlarged about the neck.
export const LEG_K = 0.93, HEAD_K = 1.1;
const Y0 = 0.16, Y1 = 0.74, DROP = (Y1 - Y0) * (1 - LEG_K);
export const mapY = (y) => (y <= Y0 ? y : y >= Y1 ? y - DROP : Y0 + (y - Y0) * LEG_K);
export const HEAD_PIV = [0, 1.27, 0.0];
const HEADSET = new Set(['head', 'hairB', 'hairT', 'hairF', 'hairL', 'hairR', 'hairX'].map((n) => B[n]));
export const isHeadBone = (i) => HEADSET.has(i);
export const mapP = (p, hk = 0) => {
  const s = 1 + (HEAD_K - 1) * hk;
  return [HEAD_PIV[0] + (p[0] - HEAD_PIV[0]) * s, mapY(HEAD_PIV[1] + (p[1] - HEAD_PIV[1]) * s) - 0.018 * hk, HEAD_PIV[2] + (p[2] - HEAD_PIV[2]) * s];
};
for (const b of list) { b.src = b.pos; b.pos = mapP(b.pos, HEADSET.has(B[b.n]) ? 1 : 0); }
