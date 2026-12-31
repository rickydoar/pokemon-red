import * as THREE from 'three';
import { clamp, angDiff, smooth } from '../../../../core.js';
import { G } from '../../../../state.js';
import { QUALITY } from '../../../../hd/shared.js';
import * as FX from '../../../../hd/cave/fx.js';
import { AT } from '../layout/diglett.js';
import { colliders, exitFrame, floorY, HOLLOW } from './diglett/plan.js';
import { veiled } from './diglett/mat.js';
import { Shell } from './diglett/shell.js';
import { Burrow } from './diglett/kit.js';
import { dress } from './diglett/dress.js';
import { rubble } from './diglett/works.js';
import { glints, trickles, flashBurst } from './diglett/fx.js';

// Diglett's Cave: a warm earthen burrow seen from above.

const cleared = () => !!G.S?.flags.surge;

/** The scenery is built for a camera looking north, as the layout's maxYaw asks. */
function holdCamera(A, arrive) {
  const C = G.cam, cam = A.cam;
  if (!C || G.area !== A || cam?.maxYaw === undefined) return;
  C.yaw = arrive ? 0 : clamp(angDiff(0, C.yaw), -cam.maxYaw, cam.maxYaw);
  if (cam.minPitch !== undefined && C.pitch < cam.minPitch) C.pitch = cam.minPitch;
}

export default {
  shell: false,
  doors: false,
  build(ctx) {
    const { A, D } = ctx;
    A.ground = floorY;
    for (const c of colliders(D)) { if (Array.isArray(c)) A.circ(c[0], c[1], c[2]); else A.rect(c.x, c.z, c.hw, c.hd, c.ry); }

    let sync = () => {}, flash = () => Promise.resolve(), reset = () => {};
    if (!G.noRender) ({ sync, flash, reset } = scenery(ctx));

    A.arrive = () => { holdCamera(A, true); reset(); sync(); };
    A.updaters.push(() => { holdCamera(A, false); sync(); });
    A.onEvent = (name) => (name === 'flash' ? flash() : undefined);
    sync();
  },
};

function scenery(ctx) {
  const { A, D } = ctx;
  const exits = Object.values(D.portals).map(exitFrame);
  const shell = new Shell(D, exits), C = new Burrow(A, shell);
  C.bake.occlude = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.5); let deep = 0;
    for (let i = 1; i < n; i++) { const t = i / n, e = shell.edge(ax + (bx - ax) * t, az + (bz - az) * t); if (e > 3 && L * (1 - t) > 3) deep = Math.max(deep, e); }
    return 1 - clamp((deep - 3) / 3, 0, 1);
  };
  const { gate } = dress(C, D, exits);
  const heap = gate && rubble(C, gate.E);
  shell.build(C.earth, QUALITY.low ? 0.6 : QUALITY.k < 1 ? 0.5 : 0.4);

  const [ax, az, yaw] = AT.aide;
  const burst = flashBurst(C.U, new THREE.Vector3(ax + Math.sin(yaw) * 0.8, 2.2, az + Math.cos(yaw) * 0.8));
  let open = null, shown = null;
  ctx.part(C.finish(() => {
    if (C.glintL.length) C.S.add(veiled(glints(C.U, C.glintL)));
    if (C.fallL.length) C.S.add(trickles(C.U, C.fallL));
    C.S.add(burst.object);
    if (gate) {
      heap.userData.earth.material = C.mats.earth; heap.userData.props.material = C.mats.prop;
      const b = heap.userData.beacon; heap.add(FX.halos(C.U, [{ x: b.x, y: b.y, z: b.z, r: 0.9, col: 0xff7020, k: 0.5, blink: 0.3 }]));
      open = new THREE.Group(); open.add(gate.door, FX.beams(C.U, gate.beams), FX.halos(C.U, gate.halos));
      C.S.add(heap, open);
    }
  }));
  // toon() ignores this fill; it keeps standard-material props from going black
  A.scene.add(new THREE.HemisphereLight(0xffe0c0, 0x705040, 1.4));

  const cut = C.U.uCvCut.value, fol = C.U.uCvFollow.value, veil = C.U.uVeil;
  const hidden = () => (G.freeCam ? 0 : smooth(13, 17, Math.hypot(G.player.x - HOLLOW[0], G.player.z - HOLLOW[1])));
  C.U.uCvFollowC.value.setRGB(0.2, 0.16, 0.12);
  C.ups.push((dt) => {
    burst.update(dt);
    if (G.area !== A || !G.player) { cut.w = -1; return; }
    C.focus = G.player;
    veil.value += (hidden() - veil.value) * Math.min(1, dt * 3);
    fol.set(G.player.x, 4, G.player.z + 1, 10);
    const L = G.cam?.look;
    if (G.freeCam || !L) cut.w = -1; else cut.set(L.x, L.y, L.z, 1);
  });

  return {
    sync() {
      const now = cleared();
      if (now === shown) return;
      shown = now; C.U.uGate.value = now ? 1 : 0;
      if (gate) { heap.visible = !now; open.visible = now; }
    },
    flash: () => burst.play(),
    reset: () => { burst.stop(); if (G.player) veil.value = hidden(); },
  };
}
