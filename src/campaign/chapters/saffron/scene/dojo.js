import * as THREE from 'three';
import { G } from '../../../../state.js';
import { clamp, damp } from '../../../../core.js';
import { AT } from '../layout/dojo.js';
import { F, has } from '../layout/plan.js';
import { reserve } from './common.js';
import { createDojo, HALL, HP, C } from './dojo/kit.js';
import { buildHall, onSide, bayZ } from './dojo/hall.js';
import { buildShrine, prizeSpot } from './dojo/shrine.js';
import * as art from './dojo/art.js';
import * as P from './dojo/props.js';

// The Fighting Dojo: an old timber training hall in late afternoon light.

const SCROLLS = [
  ['s1', art.scroll(['kokoro'], '#4a5a48')], ['s2', art.inkScroll('peak', '#3e4a66')], ['s3', art.scroll(['shinobu', 'wa'], '#6a4a3a')],
  ['s4', art.inkScroll('enso', '#5a4a3a')], ['s5', art.inkScroll('bamboo', '#44584e')], ['s6', art.scroll(['ten', 'hi'], '#5a3a4a')],
  ['s7', art.scroll(['yama'], '#7a5a34')], ['s8', art.scroll(['shu', 'michi'], '#3e4a66')],
];
const scroll = (D, i, x, y = 2.3, w = 0.8, h = 1.7) => P.kakejiku(D, SCROLLS[i][0], SCROLLS[i][1], x, y, 0.02, w, h);

function dress(D) {
  const { K } = D;
  // place against a side wall: `off` from the wall, `along` from the bay center (world +z), turned toward the entrance
  const side = (s, i, along, off, w, d, fn, turn = 0, o) => D.put(s * (HALL.X - off), bayZ(i) + along, -s * (HP - turn), w, d, fn, o);
  const round = (s, i, along, off, r, fn, turn = 0.5) => D.round(s * (HALL.X - off), bayZ(i) + along, r, fn, { ry: -s * (HP - turn) });

  // ---- west wall, north to south
  onSide(D, -1, bayZ(0), () => { P.framed(D, 'old', art.oldSign, 0, 2.35, 0.02, 2.6, 0.95, { px: 512, rz: 0.06, f: 0.07 }); });
  D.put(-8.8, -11.3, HP, 1.3, 0.7, () => P.weightPile(D));
  D.round(-8.95, -14.05, 0.4, () => P.zabuton(K, 5), { ry: 0.3 });
  D.round(-6.25, -14.1, 0.4, () => P.waterTub(D));

  round(-1, 1, -0.6, 1.5, 0.5, () => P.dummy(D, 1.2), 0.8);
  round(-1, 1, 1.2, 1.3, 0.5, () => P.dummy(D, 1.15), 0.6);
  round(-1, 2, 1.75, 0.75, 0.4, () => P.bambooPot(D, 2.8));
  side(-1, 3, 0, 0.75, 2.8, 0.6, () => P.weaponRack(D, 2.8));
  round(-1, 4, -1.75, 0.75, 0.4, () => P.basket(K, 0, 0));
  side(-1, 4, 1.3, 0.7, 1.4, 0.5, () => { P.bench(D, 1.4); P.towel(K, -0.3, 0.5, 0); P.foldedGi(K, 0.35, 0.5, 0, 2, 0.2); });
  side(-1, 5, -0.5, 1.0, 1.2, 0.6, () => P.boards(D), 0.3);
  round(-1, 5, 1.5, 0.8, 0.35, () => P.makiwara(D), 0.4);
  side(-1, 6, 0.2, 0.6, 2.4, 0.5, () => P.getabako(D, 2.4));
  D.at(-8.9, 1.26, bayZ(6) - 0.5, 0, () => P.bonsai(K, 0, 0, 0, 1.1));

  // ---- east wall, north to south
  onSide(D, 1, bayZ(0), () => { scroll(D, 1, -0.9); scroll(D, 0, 0.2); scroll(D, 4, 1.3); });
  round(1, 0, 0.2, 1.5, 0.85, () => P.taiko(D, 0.75), 0.75);
  D.round(6.4, -14.0, 0.45, () => P.smallTaiko(D, 0.36));

  onSide(D, 1, bayZ(1), () => { P.framed(D, 'ph1', art.photo(7), -0.9, 2.7, 0.02, 1.1, 0.72); P.framed(D, 'ph2', art.photo(5), 0.5, 2.72, 0.02, 0.9, 0.62, { rz: -0.05 }); P.framed(D, 'ph3', art.photo(9), 1.45, 2.68, 0.02, 0.6, 0.75); });
  side(1, 1, 0.3, 0.65, 2.4, 0.6, () => P.trophyCase(D, 2.4));
  round(1, 1, -1.55, 0.8, 0.45, () => P.armor(D), 0.5);

  onSide(D, 1, bayZ(2), () => { P.framed(D, 'roster', art.roster, -0.5, 2.35, 0.02, 2.3, 1.3, { px: 512 }); scroll(D, 3, 1.3, 2.3, 0.75, 1.6); });
  side(1, 2, 0, 0.7, 2.2, 0.65, () => P.weightRack(D, 2.2));

  side(1, 3, 0, 1.3, 3.4, 0.9, () => P.bagFrame(D, 2), 0, { blob: 0 });
  for (const d of [-0.75, 0.75]) D.blobs.add(HALL.X - 1.3, bayZ(3) + d, 0.3, 0.3, 0, 0.3, 0.012);

  onSide(D, 1, bayZ(4), () => { P.swordWall(D, -0.7, 2.3, 0.02); scroll(D, 2, 1.1); });
  round(1, 4, -0.8, 1.2, 0.45, () => P.strawMan(D), 0.5);
  round(1, 4, 0.9, 1.2, 0.45, () => P.dummy(D, 1.2), 0.6);

  onSide(D, 1, bayZ(5), () => { P.framed(D, 'precepts', art.precepts, 0, 2.3, 0.02, 1.45, 1.45, { px: 384 }); scroll(D, 6, -1.35, 2.3, 0.65, 1.55); scroll(D, 7, 1.35, 2.3, 0.65, 1.55); });
  side(1, 5, -0.7, 1.1, 1.3, 1.0, () => P.chikaraishi(D), 0.3);
  side(1, 5, 1.0, 0.9, 0.9, 1.7, () => P.rolledMats(D), HP);

  onSide(D, 1, bayZ(6), () => P.beltRail(D, 0, 2.3, 0.02, 2.4));
  side(1, 6, -0.3, 0.65, 2.4, 0.55, () => { P.bench(D, 2.4); P.foldedGi(K, -0.7, 0.5, 0, 3); P.gloves(K, 0.1, 0.5, 0); P.towel(K, 0.75, 0.5, 0, 0xd8c8a8); });
  D.round(8.8, 13.75, 0.38, () => P.basket(K, 0, 0));

  // tea corner by the entrance, where the master takes his evening noodles
  D.put(-6.2, 12.3, 0.5, 1.4, 0.9, () => P.teaCorner(D));
  D.round(-4.6, 13.3, 0.25, () => P.andon(D, 1.0, { light: 4.5 }));
  D.round(5.6, 12.6, 0.5, () => P.smallTaiko(D, 0.42), { ry: -0.4 });
  D.round(7.0, 12.9, 0.65, () => P.taiko(D, 0.55), { ry: -0.6 });
  D.round(4.5, 13.4, 0.25, () => P.andon(D, 1.0, { light: 4.5 }));

  // ---- banners on brackets, angled toward the door
  const kinds = ['red', 'indigo', 'ochre', 'black', 'green'];
  for (const s of [-1, 1]) for (let i = 1; i < HALL.bays.length - 1; i++) {
    const z = HALL.bays[i], x = s * (HALL.X - 1.05);
    if ((i + (s > 0 ? 1 : 0)) % 2 === 0 && i > 1) {
      D.O.mat(C.beamD, 'wood'); D.O.rod([s * (HALL.X - 0.2), 5.5, z], [x - s * 0.1, 5.5, z + 0.2], 0.05, 0.05, 6);
      D.at(x, 0, z + 0.2, -s * 0.75, () => P.banner(D, kinds[(i + (s > 0 ? 2 : 0)) % 5], 0, 5.25, 0, 1.0, 2.4, { hang: 0.25, kit: D.O, fade: true }));
    } else {
      K.mat(C.beamD, 'wood'); K.rod([s * (HALL.X - 0.2), 4.7, z], [s * (HALL.X - 1.0), 4.7, z], 0.04, 0.04, 5);
      P.chochin(D, s * (HALL.X - 0.95), 3.95, z, 1.05, i % 3 ? 0xffa860 : 0xff7a50, { cord: 0.4, kit: K });
      if (s > 0) D.lamp(s * (HALL.X - 1.6), 3.6, z, 0xffa050, 7, 0.75);
    }
  }
}

function build(ctx) {
  const { A } = ctx;
  reserve(ctx, AT);
  const D = createDojo(ctx);
  buildHall(D);
  buildShrine(D);
  prizeSpot(D, 'lee'); prizeSpot(D, 'chan');
  dress(D);

  // The prize mats light up once the master yields and until a pupil is chosen.
  const ready = () => (has(F.master) && !has(F.prize) ? 1 : 0);
  const set = (v) => { D.U2.uEvent.value = v; D.U2.uPrize.value.set(0.15 + v, 0.15 + v); };
  set(ready());
  A.arrive = () => set(ready());
  D.anim((dt, t, cam) => {
    set(damp(D.U2.uEvent.value, ready(), 2.5, dt));
    if (G.area !== A || !G.cam || !cam) return;
    D.U2.uFocus.value.copy(G.freeCam ? G.cam.look : keepInside(cam));
  });
  ctx.part(D.finish());
  A.wide = false;
  A.cam = { pitch: 0.34, dist: 11.5, minPitch: 0.24, maxYaw: 0.4, maxDist: 14 };
}

const look = new THREE.Vector3(), dir = new THREE.Vector3();
/** Swing the camera back inside the side walls, which it would otherwise orbit through. */
function keepInside(cam) {
  const lim = HALL.X - 2.2, C = G.cam, p = cam.position;
  const reach = Math.max(1, C.dist * Math.cos(C.pitch));
  const room = (s) => Math.asin(clamp((lim - s * C.look.x) / reach, -1, 1));
  C.yaw = clamp(C.yaw, -room(-1), room(1));
  // the point the camera is aimed at, near the height the rig frames
  cam.getWorldDirection(dir);
  look.copy(p).addScaledVector(dir, dir.y < -0.05 ? (p.y - 1.2) / -dir.y : C.cur);
  if (Math.abs(p.x) <= lim) return look;
  const r = Math.hypot(p.x - look.x, p.z - look.z), nx = clamp(clamp(p.x, -lim, lim) - look.x, -r * 0.8, r * 0.8);
  p.x = look.x + nx; p.z = look.z + Math.sqrt(r * r - nx * nx);
  cam.lookAt(look); cam.updateMatrixWorld();
  return look;
}

export default { dojo: { shell: false, doors: false, build } };
