import * as THREE from 'three';
import { fbm, smooth, lerp } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { SITES } from '../../layout/route12.js';
import { TAU, count } from './ctx.js';

// Woods and undergrowth around the routes, each stretch with its own mix.

function mixAt(x, z) {
  const g = Math.hypot(x - SITES.grove[0], z - SITES.grove[1]);
  if (g < 34 && z < 80) return { d: 1.3, trees: ['canopy', 'tree', 'tree', 'birch', 'blossom'], bush: 'fern', fl: [3, 4, 7] };
  if (z < -100) return { d: 1.0, trees: ['willow', 'pine', 'tree', 'willow', 'pine'], bush: 'bush', fl: [4, 4, 0, 3] };
  if (z < 44) return { d: 0.9, trees: ['tree', 'pine', 'willow', 'tree', 'birch'], bush: 'bush', fl: [0, 1, 3] };
  if (x > -6) return { d: 0.75, trees: ['tree', 'tree', 'birch', 'ginkgo', 'willow'], bush: 'bush', fl: [0, 1, 5, 6] };
  if (x > -48 || (z > 112 && x > -70)) return { d: 0.16, trees: ['tree', 'ginkgo', 'tree'], bush: 'bush', fl: [1, 0, 6, 5] };
  return { d: 0.8, trees: ['blossom', 'tree', 'blossom', 'birch', 'tree'], bush: 'bush', fl: [2, 7, 2, 0] };
}

export function buildWoods(B) {
  const { ctx, F, def: D } = B, [x0, z0, x1, z1] = ctx.box, area = (x1 - x0) * (z1 - z0), R = B.roll;
  const road = (x, z) => (z < -120 && Math.abs(x - 70) < 11) || (x < -118 && Math.abs(z - 100) < 11);
  const islet = (x, z) => D.plan.ISLETS.some((I) => Math.hypot((x - I[0]) / I[2], (z - I[1]) / I[3]) < 1.3);
  // keep the views toward the mills and across the pasture open
  const vista = (x, z) => Math.hypot(x + 12, z - 96) < 24;

  for (let i = 0; i < (area / 14) * 1.1; i++) {
    const x = B.rnd(x0, x1), z = B.rnd(z0, z1), e = ctx.edge(x, z), r = R(), s = B.rnd(0.9, 1.5);
    if (e < 4 || e > 80 || ctx.water(x, z) < 5 || road(x, z) || islet(x, z) || vista(x, z)) continue;
    const M = mixAt(x, z), clump = fbm(x * 0.04, z * 0.04, 3);
    if (r > M.d * (e > 10 ? smooth(0.3, 0.5, clump) : 0.8)) continue;
    if (F.mask('rock', x, z) > 0.5 || !B.free(x, z, 2.5)) continue;
    let k = B.pick(M.trees);
    if (k === 'canopy' && e < 7) k = 'tree';
    B.plant(k, x, z, s, { space: 2.4 });
  }
  for (let i = 0; i < count((area / 16)); i++) {
    const x = B.rnd(x0, x1), z = B.rnd(z0, z1), e = ctx.edge(x, z);
    if (ctx.water(x, z) < 3 || e > 30 || islet(x, z) || F.mask('grass', x, z) < 0.6) continue;
    const M = mixAt(x, z), r = R(), tint = M.fl[Math.floor(fbm(x * 0.06, z * 0.06 + 9, 2) * 12) % M.fl.length];
    if (e > 1.5 && e < 9) {
      if (!B.free(x, z, 0.8)) continue;
      if (r < 0.4 * Math.max(0.4, M.d)) B.plant(M.bush, x, z, B.rnd(0.8, 1.5), { space: 1 });
      else if (r < 0.47) B.plant('rock', x, z, B.rnd(0.7, 1.3), { space: 1 });
      else if (r < 0.8) B.plant('flowers', x, z, B.rnd(0.9, 1.4), { tint, space: 0.6 });
    } else if (e >= 9) {
      if (M.d < 0.5 ? r < 0.35 && fbm(x * 0.08, z * 0.08, 2) > 0.5 : r < 0.06) { if (B.free(x, z, 0.8)) B.plant(M.d < 0.5 ? 'flowers' : r < 0.02 ? 'log' : 'bush', x, z, B.rnd(1, 1.6), M.d < 0.5 ? { tint, space: 0.8 } : { space: 1.5 }); }
    } else if (e < -0.5 && F.mask('tall', x, z) < 0.05 && ctx.road(x, z) > 0.8 && fbm(x * 0.12 + 40, z * 0.12, 3) > 0.5 && B.free(x, z, 0.6) && B.clear(x, z, 2)) {
      B.plant('flowers', x, z, B.rnd(0.8, 1.2), { tint, space: 0.6 });
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = B.rnd(x0, x1), z = B.rnd(z0, z1), e = ctx.edge(x, z);
    if (e > 8 && e < 45 && ctx.water(x, z) > 6 && !road(x, z) && B.free(x, z, 3)) B.plant('boulder', x, z, B.rnd(0.8, 1.8), { space: 3 });
  }
  // blossom avenue beyond the west gate, pines beyond the north gate
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const x = -132 - i * 9, z = 100 + Math.sin((x + 122) * 0.07) * smooth(-124, -150, x) * 5 + s * 8;
    B.plant('blossom', x, z, 1.1, { space: 3 });
    const zz = -136 - i * 9, xx = 70 + Math.sin((zz + 124) * 0.06) * smooth(-126, -150, zz) * 5 + s * 8;
    B.plant(i % 2 ? 'pine' : 'willow', xx, zz, 1.1, { space: 3 });
  }
}

/** Rolling wooded land beyond the edges of the terrain, falling away into the eastern sea. */
export function farLand(F) {
  const S = 160, rows = [0, 8, 20, 36, 56, 80, 110, 150, 200, 260, 340, 440, 560, 700], pos = [], idx = [];
  const cx = F.x0 + F.w / 2, cz = F.z0 + F.d / 2;
  for (let i = 0; i <= S; i++) {
    const a = ((i % S) / S) * TAU, dx = Math.cos(a), dz = Math.sin(a);
    const t = Math.min(F.w / 2 / Math.max(Math.abs(dx), 1e-6), F.d / 2 / Math.max(Math.abs(dz), 1e-6)) - 1.5;
    const h0 = F.height(cx + dx * t, cz + dz * t), dry = smooth(F.waterY - 1, F.waterY + 1.5, h0);
    rows.forEach((r, j) => {
      const x = cx + dx * (t + r), z = cz + dz * (t + r);
      const hills = 6 + fbm(x * 0.006 + 3, z * 0.006, 3) * 40 * smooth(0, 300, r) + 4;
      const coast = smooth(140, 70, x + Math.max(0, z - 150) * 0.25 + (fbm(z * 0.012, 7, 3) - 0.5) * 260);
      const h = lerp(-12, hills, Math.min(lerp(dry, 1, smooth(60, 250, r)), coast));
      pos.push(x, j ? lerp(h0 - 0.5, h, smooth(0, 70, r)) : h0 - 0.6, z);
    });
  }
  const n = rows.length;
  for (let i = 0; i < S; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vW; varying vec3 vN; void main(){
      vec4 a = texture2D(uNoise, vW.xz/380.), b = texture2D(uNoise, vW.xz/90.);
      vec2 cu = vW.xz/50., sd = normalize(uSunDir.xz+1e-4)*.04;
      float c0 = texture2D(uNoise, cu).b, c1 = texture2D(uNoise, cu+sd).b;
      vec3 N = normalize(vN); if (N.y < 0.) N = -N;
      float wood = smoothstep(.35,.55,a.r);
      vec3 alb = mix(vec3(.16,.32,.06), vec3(.07,.20,.07), wood) * (.85 + b.g*.3);
      alb = mix(vec3(.6,.5,.32), alb, smoothstep(.2, 2.5, vW.y + b.r));
      float l = clamp(dot(N,uSunDir)*.9 + (c0-c1)*1.5*wood + .1, 0., 1.);
      vec3 c = alb * (uAmbSky*1.1 + uSunCol*smoothstep(.1,.7,l)*1.1);
      gl_FragColor = vec4(hdDim(hdFog(c, vW)), 1.); }`,
  }));
  m.name = 'far-land'; m.userData.noReflect = true; m.userData.keep = true;
  return m;
}
