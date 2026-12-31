import * as THREE from 'three';
import { QUALITY } from '../../../../hd/shared.js';
import { makeShafts } from '../../../../hd/arenas/rock/fx.js';
import { gymUniforms, gymMat, decalMat, floorMat, live, C } from './gym/mat.js';
import { buildHall, rotor } from './gym/hall.js';
import { deckTextures, DECK, ARENA } from './gym/paint.js';
import { createPuzzle } from './gym/puzzle.js';

// Vermilion Gym: Lt. Surge's power station. Colliders for the cans come from common.js.

export default {
  shell: false,
  doors: false,
  build({ A, D, part }) {
    const root = new THREE.Group(); root.name = 'verm-gym';
    const h = buildHall();
    const u = gymUniforms(h.lights), mat = gymMat(u);
    const add = (geo, m, cast, recv = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = recv; o.matrixAutoUpdate = false; root.add(o); return o; };
    add(h.K.geometry(), mat, true); add(h.S.geometry(), mat, false);
    add(h.T.geometry(), decalMat(u, h.A.texture()), false);
    h.K.release(); h.S.release(); h.T.release();

    const { map, mask } = deckTextures(QUALITY.low ? 24 : 40);
    const d = DECK.z1 - DECK.z0;
    add(new THREE.PlaneGeometry(DECK.hw * 2, d).rotateX(-Math.PI / 2).translate(0, 0, DECK.z0 + d / 2), floorMat(u, map, mask), false);

    const rotors = h.spinners.map((s, i) => {
      const o = new THREE.Mesh(rotor(s.r, s.big), mat); o.position.set(...s.p); o.rotation.order = 'YXZ'; o.rotation.y = s.ry; o.receiveShadow = true; root.add(o);
      return { o, v: s.big ? 0.25 : 7 + i };
    });
    root.add(h.arcs.build(u), h.glows.build(u), h.banners.build(u));
    const scr = h.screens.build({ uEvent: { value: 0 }, uPhase: { value: 0 } }); if (scr) root.add(scr);
    const shafts = [{ a: [2, 16, ARENA.z + 2], b: [0, -0.5, ARENA.z], w0: 2.2, w1: 4.2, i: 1 }];
    if (!QUALITY.low) for (const z of [4, 12]) shafts.push({ a: [-9, 14, z - 3], b: [-1, -0.5, z + 1], w0: 1.4, w1: 3, i: 0.7 });
    root.add(makeShafts(shafts, [1, 0.9, 0.7], 0.22));

    for (const c of h.cols) c[0] === 'r' ? A.rect(c[1], c[2], c[3], c[4]) : A.circ(c[1], c[2], c[3]);

    const puzzle = createPuzzle(A, D, u, root, h.lampAt);
    const big = h.coils.slice(2).filter((_, i) => i % 2 === 0);
    part({
      object: root,
      update(dt, t) {
        dt = dt || 0; t = t || 0;
        puzzle.update(dt, t);
        const ex = puzzle.state.excite;
        for (const r of rotors) r.o.rotation.z -= dt * r.v * (1 + ex * 3);
        if (scr) { scr.material.uniforms.uEvent.value = ex; scr.material.uniforms.uPhase.value = puzzle.state.phase; }
        big.forEach((p, i) => live(u, 4 + i, p[0] * 0.85, p[1] - 1, p[2] + 1.5, 11, C.spark, 0.7 + 0.5 * Math.abs(Math.sin(t * 23 + i * 2) * Math.sin(t * 7.3 + i))));
      },
    });
  },
};
