import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { Kit } from '../../../../../hd/town/kit.js';
import { mesh, clothMat } from '../../../../../hd/town/mat.js';
import { gulls, beacon, wake } from '../../../../../hd/world/regions/cape/fx.js';
import { sailboat, trawler, buoy } from '../../../../../hd/world/regions/cape/boats.js';
import { buildLand as outerLand } from '../../../../../hd/world/env/land-mesh.js';
import { road, spineX, LIGHT, REST, BLUFF, TOP_Y, vn, fb } from '../../layout/cycling.js';
import { COL, Q, LOW, TAU, count, clamp, lerp, smooth } from './kit.js';
import { lighthouse, turbine } from './props.js';

// Sea cliffs, stacks, vegetation and the life out on the water.

const steep = (B, x, z) => Math.hypot(B.h(x + 1.5, z) - B.h(x - 1.5, z), B.h(x, z + 1.5) - B.h(x, z - 1.5)) / 3;
const seaward = (x, z) => z > -100 && x < spineX(z);

/** Walks west from x0 until the ground drops into the sea. */
function shoreAt(B, x0, z) {
  for (let x = x0; x > B.F.x0 + 2; x -= 1) if (B.h(x, z) < B.wy) return x;
  return null;
}

export function buildCliffs(B) {
  const R = rng(404), { wy } = B;
  // buttresses and fallen blocks along the foot of the cliffs
  for (let z = -175; z < 120; z += 5 + R() * 5) {
    const sx = shoreAt(B, Math.min(spineX(z), -20) - 8, z); if (sx === null) continue;
    let top = 0; for (let d = 4; d <= 16; d += 3) top = Math.max(top, B.h(sx + d, z));
    if (top < 5) { if (R() < 0.5) B.add('rock', sx + 2, z, 1 + R()); continue; }
    const s = clamp((top * (0.3 + R() * 0.4)) / 6, 0.7, 2.2), r = 2.2 * s;
    B.add('cliff', sx + r * 0.5, z, s, { y: wy - 1.2, r: Math.PI / 2 + (R() - 0.5) * 0.6 });
    B.foam.ellipse(sx + r * 0.4, z, r * 1.1, 4 * s, 2.4, 0, 1);
    if (R() < 0.7) { const q = 0.9 + R() * 1.3, x = sx - 2 - R() * 4, zz = z + (R() - 0.5) * 5; B.add('boulder', x, zz, q * 0.7, { y: wy - 0.6 }); B.foam.ellipse(x, zz, q, q, 1.4, 0, 0.9); }
    // ledges breaking up the upper face
    if (top > 12 && R() < 0.6) {
      let x = sx; while (x < sx + 16 && B.h(x, z) < top * 0.5) x += 0.5;
      const k = clamp((top * 0.55) / 6, 0.8, 2.4);
      if (B.edge(x, z) > 3 + 2.5 * k) B.add('cliff', x + 1, z + 2, k, { y: top - 6 * k + 0.6, r: Math.PI / 2 + (R() - 0.5) * 0.5 });
    }
  }
  // sea stacks: [x, z, r, h, tree]
  const stacks = [[-92, -62, 6, 16, 'pine'], [-78, -40, 3.5, 11], [-70, 4, 7, 12, 'pine'], [-56, -16, 3, 8], [-86, 22, 4, 10], [-110, 58, 6, 11, 'tree'], [-96, 76, 3, 7], [-128, -100, 8, 22, 'pine'], [-160, -24, 9, 18, 'pine'], [-90, 120, 5, 9], [-200, 90, 12, 20, 'pine']];
  for (const [x, z, r, h, tree] of stacks) {
    if (B.F.contains(x, z) && B.h(x, z) > wy) continue;
    const s = (h + 2) / 5.8, a = R() * TAU, v = Math.floor(R() * 3);
    if (tree) {
      B.add('cliff', x, z, s, { y: wy - 2, r: a, variant: v });
      // crown the tallest mass of each cliff model
      const [ox, oz] = [[-0.5, -0.2], [-1.2, 0], [1.0, -0.2]][v], co = Math.cos(a), si = Math.sin(a);
      const tx = x + (ox * co + oz * si) * s, tz = z + (-ox * si + oz * co) * s;
      B.add(tree, tx, tz, 0.8 + s * 0.12, { y: wy - 2 + 5.6 * s });
      B.add('bush', tx + s * 0.9, tz + s * 0.3, 1.6, { y: wy - 2 + 5.5 * s });
      B.foam.ellipse(x, z, 4.4 * s, 2.8 * s, 3 + s, a, 1.1);
    } else {
      const k = (h + 1.5) / 7.7;
      B.add('spire', x, z, k, { y: wy - 1.5, r: a, variant: v % 2 });
      B.foam.ellipse(x, z, 2.4 * k, 2.4 * k, 2.5, 0, 1.1);
    }
    for (let i = 0; i < (LOW ? 1 : 3); i++) { const b = R() * TAU, q = 1 + R() * 1.5, d = (tree ? 4.6 * s : 3 * r * 0.6) + 2; B.add('boulder', x + Math.cos(b) * d, z + Math.sin(b) * d, q * 0.8, { y: wy - 0.8 }); }
  }
  // outcrops on the eastern hillside
  for (let i = 0; i < count(260, 0.6); i++) {
    const x = -40 + R() * 190, z = -200 + R() * 320, e = B.ctx.edge(x, z);
    if (e < 7 || e > 70 || seaward(x, z) || !B.free(x, z, 4)) continue;
    if (steep(B, x, z) < 0.55 && R() > 0.12) continue;
    const g = B.h(x, z), s = 0.8 + R() * 0.8;
    B.add(R() < 0.6 ? 'cliff' : 'boulder', x, z, s, { y: g - 0.8 * s, space: 4.5 });
  }
}

export function buildSeamarks(B) {
  B.chunk((C) => {
    const y = B.low(LIGHT.x, LIGHT.z, 3);
    const lamp = C.put(LIGHT.x, LIGHT.z, 0, (P) => lighthouse(P.K, 17), y);
    const bc = beacon(lamp); B.root.add(bc.object); B.anim((dt, t) => bc.update(t));
    B.take(LIGHT.x, LIGHT.z, 8);
    // turbines on the ridge catch the sea breeze
    for (const [x, z, h] of [[40, -40, 18], [62, 10, 20], [30, 52, 16], [-40, -150, 18]]) {
      if (B.edge(x, z) < 15) continue;
      C.put(x, z, -1.9, (P) => turbine(P, h, h * 0.36), B.low(x, z, 1));
      B.take(x, z, 6);
    }
  });

  // boats
  const cruise = (cx, cz, rx, rz, speed, ph, fn, s) => {
    const K = new Kit(ph * 100 + 7); fn(K, K);
    const g = new THREE.Group(), hull = mesh(K, clothMat(), { cast: false }); K.release();
    hull.rotation.order = 'YXZ'; g.add(hull, wake(14, 1.3)); g.scale.setScalar(s); g.userData.noReflect = true;
    const dir = Math.sign(speed), om = speed / ((rx + rz) / 2);
    B.root.add(g);
    B.anim((dt, t, cam) => {
      const a = ph + t * om; g.position.set(cx + Math.cos(a) * rx, B.wy + 0.12, cz + Math.sin(a) * rz);
      g.rotation.y = Math.atan2(-Math.sin(a) * rx * dir, Math.cos(a) * rz * dir);
      hull.position.y = Math.sin(t * 0.9 + ph) * 0.08; hull.rotation.z = 0.07 * dir + Math.sin(t + ph) * 0.03;
      if (cam) g.visible = cam.position.distanceTo(g.position) < 520;
    });
  };
  cruise(-170, 20, 22, 70, 3.2, 0.4, (K, W) => sailboat(K, W, COL.red, COL.navy), 1.5);
  cruise(-230, -60, 30, 60, -2.6, 2.5, (K, W) => sailboat(K, W, COL.yellow, COL.teal), 1.8);
  cruise(-140, 150, 50, 18, 2.4, 4, (K) => trawler(K, COL.blue), 1.5);
  if (!LOW) cruise(-300, 120, 40, 50, 3, 1.2, (K, W) => sailboat(K, W, COL.teal, COL.red), 2.2);
  B.chunk((C) => { for (const [x, z] of [[-60, 24], [-100, -30], [-100, 95], [-125, -75]]) if (B.h(x, z) < B.wy - 1) C.put(x, z, 0, (P) => { P.K.push(0, 0, 0, 0, 0, 0, 1.6); buoy(P.K); P.K.pop(); }, B.wy); }, { cast: false });

  B.root.add(gulls([[BLUFF.x - 10, BLUFF.y + 9, BLUFF.z, 12, 7], [-80, 30, -60, 16, 5], [-62, 20, 0, 14, 5], [LIGHT.x, TOP_Y + 26, LIGHT.z, 16, 4], [-40, 12, 125, 16, 4]]));
  const house = B.D.buildings[0];
  if (house) B.root.add(flock([[house.x + 4, TOP_Y + 13, house.z + 3, 7, 7, 0xffffff], [house.x - 3, TOP_Y + 9, house.z + 8, 5, 4, 0x8ab8f0], [26, 10, 112, 9, 5, 0xc8945a]]));
}

/** Small birds circling: [[x, y, z, r, n, colour]]. */
function flock(spots) {
  const R = rng(12), P = [];
  for (const s of [-1, 1]) P.push(0, 0, 0.15, s * 0.45, 0, 0.05, 0, 0, -0.12, s * 0.45, 0, 0.05, s * 0.7, 0, -0.15, s * 0.3, 0, -0.08);
  P.push(0, 0.03, 0.3, 0.07, 0, 0, -0.07, 0, 0, 0.07, 0, 0, 0, 0, -0.35, -0.07, 0, 0);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const A = [], S = [], Cc = [];
  for (const [x, y, z, r, n, col] of spots) for (let i = 0; i < count(n); i++) { const k = new THREE.Color(col); A.push(x, y + (R() - 0.5) * 3, z, r * (0.7 + R() * 0.5)); S.push(R() * 1.5 + x, 0.45 + R() * 0.12, R() * 40, 0.8 + R() * 0.4); Cc.push(k.r, k.g, k.b); }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(S), 4));
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(Cc), 3));
  g.instanceCount = A.length / 4;
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; attribute vec3 aC; varying vec3 vC; varying vec3 vW;
    void main(){
      float a = aB.x + uTime*aB.y, s = aB.z;
      vec3 c = aA.xyz + vec3(cos(a)*aA.w, sin(uTime*.8+s)*.8, sin(a)*aA.w);
      vec3 fw = vec3(-sin(a),0.,cos(a)), rt = vec3(fw.z,0.,-fw.x);
      float x = abs(position.x), f = sin(uTime*13.+s)*.8*smoothstep(-.4,.3,sin(uTime*.9+s));
      vec3 l = vec3(sign(position.x)*x*cos(f), x*sin(f), position.z)*aB.w;
      vW = c + rt*l.x + vec3(0,l.y,0) + fw*l.z; vC = aC*(.8+.3*x);
      gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
    }`,
    fragmentShader: 'varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(vC*(uAmbSky*1.2+uSunCol*.8), vW)),1.); }',
  }));
  m.frustumCulled = false; m.userData.noReflect = true;
  return m;
}

export function buildGreenery(B) {
  const R = rng(2024), F = B.F, [x0, z0, x1, z1] = B.ctx.box, pick = (l) => l[Math.floor(R() * l.length)];
  const house = B.D.buildings[0];
  const inLoop = (x, z) => z > -26 && z < 36 && x < 16 && x > spineX(z);
  const nearHouse = (x, z) => house && Math.hypot(x - house.x, z - house.z - 6) < 17;

  // woods on the landward side
  const cell = 6.5 / Math.sqrt(clamp(Q, 0.6, 1.2));
  for (let gz = z0 + 4; gz < z1 - 4; gz += cell) for (let gx = x0 + 4; gx < x1 - 4; gx += cell) {
    const x = gx + R() * cell, z = gz + R() * cell, r = R(), s = 0.9 + R() * 0.6, e = B.ctx.edge(x, z);
    if (e < 3.5 || e > 85 || inLoop(x, z) || nearHouse(x, z)) continue;
    const h = F.height(x, z); if (h < 0.5 && z > 60 && x < -20) continue;
    if (h < B.wy + 0.6 || F.mask('rock', x, z) > 0.4 || F.mask('sand', x, z) > 0.3 || steep(B, x, z) > 0.6) continue;
    const grove = fb(x * 0.035 + 3, z * 0.035);
    let kind;
    if (seaward(x, z)) {
      // the seaward side stays open; a lone pine now and then
      if (r > 0.07 || e < 6 || Math.hypot(x - BLUFF.x, z - BLUFF.z) < 22) continue;
      kind = 'pine';
    } else {
      const dens = e < 10 ? 0.35 : smooth(0.36, 0.55, grove) * 0.85 + 0.08;
      if (r > dens * (z > 108 ? 0.5 : 1)) continue;
      kind = z > 70 ? pick(['tree', 'tree', 'blossom', 'birch', 'tree']) : z > -90 ? pick(['pine', 'pine', 'tree', 'tree', 'birch']) : pick(['tree', 'tree', 'birch', 'pine', 'canopy']);
      if (house && Math.hypot(x - house.x, z - house.z) < 30) kind = pick(['blossom', 'tree', 'birch']);
    }
    if (!B.free(x, z, 2.2)) continue;
    B.add(kind, x, z, kind === 'canopy' ? s * 0.8 : s, { space: 2.4 });
  }
  // a few framing trees around the cottage and the rest stop
  if (house) for (const [dx, dz, k] of [[-13, -6, 'blossom'], [14, -7, 'tree'], [-4, -12, 'canopy'], [8, -13, 'blossom'], [-15, 6, 'birch']]) if (B.free(house.x + dx, house.z + dz, 1.5) && B.edge(house.x + dx, house.z + dz) > 3) B.add(k, house.x + dx, house.z + dz, 1.1, { space: 2.5 });
  for (const [dx, dz] of [[22, -8], [24, 8], [14, -20], [16, 26]]) B.add('tree', REST.x + dx, REST.z + dz, 1.2, { space: 2.5 });

  // shrubs, stones and flowers along the verges
  const n = count(5200, 0.5);
  for (let i = 0; i < n; i++) {
    const x = lerp(x0 + 40, x1 - 40, R()), z = lerp(z0 + 40, z1 - 30, R()), e = B.ctx.edge(x, z), r = R(), s = R();
    if (e > 14 || e < -6) continue;
    const h = F.height(x, z); if (h < B.wy + 0.5 || F.mask('grass', x, z) < 0.6) continue;
    const patch = fb(x * 0.09 + 20, z * 0.09), tint = Math.floor(vn(x * 0.04, z * 0.04 + 9) * 8);
    if (e < -1) { if (patch > 0.58 && F.mask('tall', x, z) < 0.05 && B.free(x, z, 0.5) && B.ctx.road(x, z) > 1.5) B.add('flowers', x, z, 0.8 + s * 0.5, { tint }); continue; }
    if (e < 0.6 || !B.free(x, z, 0.7)) continue;
    const sea = seaward(x, z);
    if (patch > 0.55 || (inLoop(x, z) && r < 0.7) || (sea && r < 0.45)) { B.add('flowers', x, z, 0.9 + s * 0.7, { tint: sea ? [0, 1, 3, 6][tint % 4] : tint, space: 0.5 }); continue; }
    if (e > 9 || r > 0.55) continue;
    if (sea || inLoop(x, z)) B.add(r < 0.3 ? 'bush' : 'rock', x, z, 0.6 + s * 0.5, { space: 1 });
    else B.add(r < 0.36 ? 'bush' : r < 0.46 ? 'rock' : 'fern', x, z, 0.8 + s * 0.7, { space: 1 });
  }
  // drifts of wildflowers in the loop meadow
  for (let i = 0; i < count(160); i++) {
    const x = -12 + R() * 16, z = -14 + R() * 42;
    if (B.ctx.edge(x, z) > 0.5 && B.free(x, z, 0.4)) B.add('flowers', x, z, 1.1 + R() * 0.6, { tint: [1, 0, 2, 3][Math.floor(vn(x * 0.15, z * 0.15) * 4)] });
  }
  for (let i = 0; i < count(60); i++) {
    const f = road.at(R() * road.len, -(10 + R() * 14));
    if (B.ctx.edge(f.x, f.z) > 2 && B.free(f.x, f.z, 1.5) && !inLoop(f.x, f.z)) B.add(pick(['pebbles', 'stump', 'log', 'boulder']), f.x, f.z, 0.6 + R() * 0.5, { space: 1.5 });
  }
}

/** Land beyond the edge of the terrain, and the horizon turned to open over the sea. */
export function buildBackdrop(B) {
  const F = B.F, W = F.waterY, x0 = F.x0, z0 = F.z0, x1 = x0 + F.w, z1 = z0 + F.d;
  const hz = B.A.scene.getObjectByName('horizon');
  if (hz) hz.rotation.y = -Math.PI / 2 + 0.25;
  const near = { x: 0, z: 0, d: 0, h: 0, f: F };
  const nearest = (x, z) => { near.x = clamp(x, x0, x1); near.z = clamp(z, z0, z1); near.d = Math.hypot(x - near.x, z - near.z); near.h = F.height(near.x, near.z); return near; };
  const coast = (x, z) => {
    const wob = (fb(x * 0.008 + 5, z * 0.008) - 0.5) * 120;
    const west = x - (-100 - Math.max(0, z0 - z) * 0.5) + wob * smooth(0, 150, z0 - z);
    const south = 150 + Math.max(0, x + 40) * 0.45 + wob * smooth(0, 150, Math.max(x - x1, z - z1)) - z;
    return Math.min(west, south);
  };
  const height = (x, z, N = nearest(x, z)) => {
    if (N.d <= 0) return N.h;
    const c = coast(x, z), n = fb(x * 0.005 + 3, z * 0.005 + 9);
    const land = Math.max(4, lerp(TOP_Y + 10, 8, smooth(-150, 150, z)) + (n - 0.4) * 60 * smooth(20, 200, N.d)) * lerp(1, 0.4, smooth(350, 700, N.d));
    const tgt = c > 0 ? lerp(W + 0.5, land, smooth(0, 60, c)) : W - Math.min(12, -c * 0.2);
    return lerp(N.h, tgt, smooth(0, N.h < W || tgt < W ? 60 : 140, N.d));
  };
  const L = {
    covered: (x, z) => x > x0 && x < x1 && z > z0 && z < z1, nearest, coast, height,
    biome: (x, z, N, out) => { out[0] = 0.3; out[1] = 0; out[2] = 0; return out; },
    outline: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], box: [x0, z0, x1, z1], slice: [x0, z1, x1, z1],
  };
  B.A.scene.add(outerLand(L, F));
  const R = rng(77), cell = 11 / Math.sqrt(clamp(Q, 0.5, 1.2));
  for (let z = z0 - 110; z < z1 + 90; z += cell) for (let x = x0; x < x1 + 110; x += cell) {
    const px = x + R() * cell, pz = z + R() * cell, r = R();
    if (L.covered(px, pz)) continue;
    const N = nearest(px, pz); if (N.d < 5 || r > 0.7 * (1 - smooth(30, 110, N.d))) continue;
    const h = height(px, pz, N); if (h < 1.5) continue;
    B.add(r < 0.25 ? 'pine' : 'tree', px, pz, 1.2 + R() * 0.7, { y: h - 0.5, variant: Math.floor(r * 97) % 2 });
  }
}
