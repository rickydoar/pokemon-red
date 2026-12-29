import * as THREE from 'three';
import { toon, QUALITY } from '../../shared.js';
import { rng } from '../../../core.js';
import { Kit, rgb } from '../../town/kit.js';

// Instanced chibi spectators animated entirely in the vertex shader.
// part ids: 0 shirt, 1 skin, 2 hair, 3 L arm, 4 R arm, 5 eyes, 6 hat, 7 pom L, 8 pom R, 9 glow stick, 10 legs
const SH = [0.2, 0.78];

function figure(lo) {
  const K = new Kit(3), s = 6, r = lo ? 4 : 5;
  const part = (id) => { K.mat(0xffffff); K.layer = id; };
  part(10); K.cyl(0, 0, 0, 0.17, 0.2, 0.4, 5, { top: false, k0: 0.6 });
  part(0); K.lathe(0, 0.36, 0, [[0.22, 0, 0.8], [0.23, 0.2], [0.18, 0.42], [0.08, 0.5]], s);
  part(1); K.ball(0, 1.06, 0.01, 0.25, 0.24, 0.23, 7, r, { ao: 0.1 });
  part(2); K.push(0, 1.1, -0.03, 0, -0.45); K.lathe(0, 0, 0, [[0.27, -0.06, 0.8], [0.275, 0.06], [0.2, 0.19], [0, 0.26, 1.15]], 7); K.pop();
  if (!lo) {
    part(5); for (const x of [-0.085, 0.085]) K.face([[x - 0.028, 1.0, 0.235], [x + 0.028, 1.0, 0.235], [x + 0.028, 1.085, 0.24], [x - 0.028, 1.085, 0.24]], [0, 0, 1]);
  }
  part(6); K.lathe(0, 1.17, 0, [[0.27, 0], [0.24, 0.1], [0.13, 0.2], [0, 0.22]], s); K.ball(0, 1.18, 0.25, 0.17, 0.025, 0.14, 6, 2, { ao: 0 });
  for (const [id, sg] of [[3, -1], [4, 1]]) {
    part(id); K.rod([sg * SH[0], SH[1], 0], [sg * (SH[0] + 0.04), SH[1] - 0.36, 0], 0.07, 0.06, 5);
    K.ball(sg * (SH[0] + 0.04), SH[1] - 0.4, 0, 0.08, 0.08, 0.08, 4, 2, { ao: 0 });
    part(id + 4); K.ball(sg * (SH[0] + 0.04), SH[1] - 0.5, 0, 0.15, 0.15, 0.15, 5, 3, { ao: 0.3, wob: 0.25 });
  }
  part(9); K.rod([SH[0] + 0.04, SH[1] - 0.4, 0], [SH[0] + 0.04, SH[1] - 0.85, 0], 0.035, 0.035, 4);
  return K.geometry();
}

// Each stand section leans toward its own team colors so the crowd reads in broad masses.
const TEAMS = [[0x3f86d8, 0xeef0f0, 0x2c5aa8], [0xf0b84a, 0xf4ece0, 0xe8844a], [0x3cb4b8, 0xe8f2f0, 0x2a8a9a], [0xec6f78, 0xf6e8e8, 0xc84a68], [0x5aa0e8, 0x8ad0f0, 0x34589e], [0x8a78d8, 0xece8f6, 0x5aa0e8]];
const SHIRTS = [0xe8736a, 0xf0c060, 0x4a88c8, 0x5aa88a, 0xe89ab4, 0xe8e4dc, 0x3c5c98];
const SKIN = [0xffdcc0, 0xf2c29c, 0xd9a074, 0xa86e4a, 0xffe4cc];
const HAIR = [0x3a2a28, 0x6a4030, 0x2a2c3a, 0x3a2a28, 0x6a4030, 0xe0b060, 0xc8703a, 0x8a5a3a];
const ACC = [0xffd23a, 0xff5a7a, 0x40d8ff, 0xffffff, 0x7ae070, 0xff8a3a];

/** seats: [[x,y,z,yaw,team]] facing local +Z. */
export function createCrowd(seats, excite, scale = 1.25) {
  const R = rng(77), pick = (a) => rgb(a[Math.floor(R() * a.length)]);
  const lo = QUALITY.k < 1;
  const mat = toon({
    vertexColors: true, key: 'aqua-crowd', soft: 0.2, rim: 0.2, amb: 0.95,
    uniforms: { uExcite: excite },
    vhead: `attribute vec4 aS; attribute vec4 iA; attribute vec3 iShirt; attribute vec3 iSkin; attribute vec3 iHair; attribute vec3 iAcc; uniform float uExcite; varying float vGlow;`,
    vert: /* glsl */`
    {
      float id = aS.x, seed = iA.x, ang = iA.y, mode = iA.z;
      // waves of cheering roll around the bowl
      float wave = sin(ang*3. - uTime*1.1 + seed)*.5+.5;
      float wave2 = sin(ang*2. + uTime*.43)*.5+.5;
      float ex = clamp(smoothstep(.55,1.,wave*.8+wave2*.4+(seed-.5)*.45) + uExcite*(.6+.6*seed), 0., 1.);
      float beat = uTime*(7.+seed*3.) + seed*40.;
      float hop = abs(sin(beat*.5));
      vec3 p = transformed;
      vec3 col = iShirt; vGlow = 0.;
      bool pom = mode > .5 && mode < 1.5, stick = mode > 1.5 && mode < 2.5, hat = mode > 2.5;
      if (id == 1.) col = iSkin; else if (id == 2.) col = iHair; else if (id == 5.) col = vec3(.03,.02,.03);
      else if (id == 6.) { col = iAcc; if (!hat) p = vec3(0.,1.1,0.); }
      else if (id == 10.) col = vec3(.12,.16,.3);
      if ((id == 3. || id == 4. || (id >= 7. && id <= 9.))) {
        float sg = (id == 3. || id == 7.) ? -1. : 1.;
        if (id >= 7. && id <= 8.) { col = iAcc; if (!pom) p = vec3(sg*${SH[0]}, ${SH[1]}, 0.); }
        if (id == 9.) { col = iAcc; vGlow = 1.; if (!stick) p = vec3(sg*${SH[0]}, ${SH[1]}, 0.); }
        if (id <= 4.) col = mix(iShirt, iSkin, step(p.y, ${SH[1] - 0.3}));
        float up = max(ex, (pom||stick) ? .55 : 0.);
        if (stick && sg < 0.) up = ex;
        float a = mix(.18, 2.55 + .35*sin(beat + sg), up);
        if (stick) a = 2.3 + .5*sin(uTime*3. + ang*8.);
        vec2 q = p.xy - vec2(sg*${SH[0]}, ${SH[1]});
        float c = cos(a*sg), s = sin(a*sg);
        p.xy = vec2(q.x*c - q.y*s, q.x*s + q.y*c) + vec2(sg*${SH[0]}, ${SH[1]});
        p.z += .08*up;
      }
      if (id == 1. || id == 2. || id == 5. || id == 6.) p.x += sin(beat*.5)*.03*(.4+ex);
      float sq = 1. + (hop-.5)*.08*ex;
      p.y *= sq;
      p.y += hop*.28*ex + .02*sin(uTime*2.+seed*20.);
      p.x += sin(uTime*1.5+seed*30.)*.03*p.y;
      transformed = p;
      vColor.rgb *= col;
    }`,
    fhead: 'varying float vGlow;',
    outc: 'if (vGlow > .5) outgoingLight = diffuseColor.rgb*3.;',
  });
  const base = figure(lo);
  const root = new THREE.Group(); root.name = 'aqua-crowd'; root.userData.noReflect = true;
  // split into sectors so off-screen stands are culled
  const NS = 8, buckets = Array.from({ length: NS }, () => []);
  for (const s of seats) buckets[Math.floor(((Math.atan2(s[2], s[0]) / 6.2832 + 1) % 1) * NS) % NS].push(s);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Sc = new THREE.Vector3();
  for (const b of buckets) {
    if (!b.length) continue;
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color', 'aS']) g.setAttribute(k, base.attributes[k]);
    g.setIndex(base.index);
    const n = b.length, A = new Float32Array(n * 4), cols = [0, 1, 2, 3].map(() => new Float32Array(n * 3));
    const mesh = new THREE.InstancedMesh(g, mat, n);
    b.forEach((s, i) => {
      const k = scale * (0.88 + R() * 0.24);
      mesh.setMatrixAt(i, m4.compose(P.set(s[0], s[1], s[2]), q.setFromAxisAngle(up, s[3] + (R() - 0.5) * 0.5), Sc.set(k, k, k)));
      const r = R(); A.set([R(), Math.atan2(s[2], s[0]), r < 0.12 ? 1 : r < 0.24 ? 2 : r < 0.42 ? 3 : 0, 0], i * 4);
      const team = TEAMS[(s[4] || 0) % TEAMS.length];
      [R() < 0.72 ? team : SHIRTS, SKIN, HAIR, R() < 0.5 ? team : ACC].forEach((pal, j) => cols[j].set(pick(pal), i * 3));
    });
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4));
    ['iShirt', 'iSkin', 'iHair', 'iAcc'].forEach((k, j) => g.setAttribute(k, new THREE.InstancedBufferAttribute(cols[j], 3)));
    mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 1;
    mesh.receiveShadow = false; mesh.castShadow = false;
    root.add(mesh);
  }
  return root;
}
