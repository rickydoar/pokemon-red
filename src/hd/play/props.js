import * as THREE from 'three';
import { toon, shader } from '../shared.js';
import { clamp, damp, rand, ease } from '../../core.js';
import { Parts, tube, propMesh, glow, beam, seg, TAU } from './kit.js';
import { makeHDBall } from './ball.js';
import { RARE_ITEMS, pickupModel, itemMesh } from '../../campaign/ui/models.js';

// Overworld props: pickups, fossils, the objective beacon and emote bubbles.

const RARE = new Set(['rarecandy', 'nugget', 'revive', 'waterstone', ...RARE_ITEMS]);

// ---------- pickups ----------
export function makePickup(item, x, y, z) {
  const own = pickupModel(item), rare = RARE.has(item), col = own ? own.col : rare ? 0xffc040 : 0x7fd8ff;
  const obj = new THREE.Group(), body = new THREE.Group(); obj.position.set(x, y, z); obj.add(body);
  const ball = own ? own.obj : makeHDBall(rare ? 'treasure' : 'pokeball', 0.24); body.add(ball);
  ball.traverse((o) => { o.castShadow = false; o.userData.noReflect = true; }); // the blob shadow grounds it
  const halo = glow('halo', col, 0.95, { power: 1.3, a: 0.55 }); body.add(halo);
  const sigil = glow('sigil', col, 0.85, { flat: true, power: 1.2, a: 0.7 }); sigil.position.y = 0.06;
  const shade = glow('shadow', 0x101830, 0.42, { flat: true, power: 1, a: 0.35 }); shade.position.y = 0.05;
  const glint = glow('glint', col, 0.4, { power: 2.5, a: 0 }); glint.position.set(0.14, 0.2, 0);
  const shaft = beam(col, { power: 1.2, a: 0.5 }); shaft.scale.set(0.28, 2.6, 0.28);
  body.add(glint); obj.add(shade, sigil, shaft);
  const ph = rand(0, 6);
  let near = 0, moteT = 0, gone = -1;
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  const P = {
    obj, col,
    update(dt, t, d, fx) {
      near = damp(near, d < 3.2 ? 1 : 0, 6, dt);
      const h = 0.72 + Math.sin(t * 2.2 + ph) * 0.09 + near * 0.12;
      body.position.y = h;
      // an occasional eager wobble
      const cyc = (t + ph) % 3.2, wob = cyc < 0.7 ? Math.sin(cyc * 18) * Math.sin((cyc / 0.7) * Math.PI) * 0.3 : 0;
      ball.rotation.set(0.12, t * (1.1) + ph + near * 1.5, wob + Math.sin(t * 9) * 0.08 * near);
      ball.scale.setScalar(1 + near * 0.12);
      halo.a = 0.45 + 0.12 * Math.sin(t * 3 + ph) + near * 0.3;
      sigil.a = 0.6 + near * 0.4; shade.scale.setScalar(0.5 - (h - 0.7) * 0.6);
      shaft.a = clamp((d - 6) / 10, 0, 1) * 0.7; shaft.visible = shaft.a > 0.01;
      const g = ((t + ph * 1.7) % 2.4) / 0.5; glint.visible = g < 1; if (g < 1) { glint.a = Math.sin(g * Math.PI); glint.scale.setScalar(0.2 + 0.3 * glint.a); }
      if (fx && d < 30 && (moteT -= dt) < 0) {
        moteT = 0.35; const a = rand(0, TAU);
        fx.spawn('mote', x + Math.cos(a) * 0.5, y + 0.1, z + Math.sin(a) * 0.5, { vy: rand(0.6, 1.1), c: col, I: 2.2, s: 0.07, s1: 0.02, life: 1.3, fin: 0.3 });
      }
    },
    /** Send the pickup flying into the player's hands; fly() returns false once finished. */
    collect(target, fx) {
      gone = 0; from.copy(body.position); to.copy(target).sub(obj.position);
      sigil.visible = shade.visible = shaft.visible = glint.visible = false;
      fx.sparkle(x, y + from.y, z, col, 12, 3); fx.ring(x, y, z, col, 1.6);
    },
    fly(dt, fx) {
      gone += dt / 0.42; const k = Math.min(1, gone), e = ease.in(k) * 0.6 + k * 0.4;
      body.position.lerpVectors(from, to, e); body.position.y += Math.sin(k * Math.PI) * 0.7;
      ball.rotation.y += dt * 18; body.scale.setScalar(Math.max(0.01, 1 - ease.in(k) * 0.9));
      fx.spawn('mote', x + body.position.x, y + body.position.y, z + body.position.z, { c: col, I: 2, s: 0.16, s1: 0, life: 0.3, fin: 0 });
      if (k < 1) return true;
      const w = to.clone().add(obj.position); fx.sparkle(w.x, w.y, w.z, col, 10, 2.2, { s: 0.8 }); fx.flash(w.x, w.y, w.z, col, 0.8);
      obj.removeFromParent(); return false;
    },
  };
  P.update(0, 0, 99, null);
  return P;
}

// ---------- fossils ----------
const fossilGeo = {};
// Sweep a ring along a planar spiral in XY so the cross-section stays upright.
function coil(path, rad, n, sides, depth = 0.85) {
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y, nx, ny] = path(t), r = rad(t);
    for (let j = 0; j < sides; j++) { const a = (j / sides) * TAU, c = Math.cos(a) * r; pos.push(x + nx * c, y + ny * c, Math.sin(a) * r * depth); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); idx.push(a, a + sides, b, b, a + sides, b + sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function helixGeo() {
  const B = new Parts(), turns = 2.7, gr = 2.5; // radius grows 2.5x per turn
  const R = (t) => 0.3 * Math.pow(gr, (t - 1) * turns);
  const path = (off = 0) => (t) => { const a = t * turns * TAU + 2.2, r = R(t) * (1 + off); return [Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a)]; };
  const ribs = 40, rib = (t) => Math.pow(0.5 + 0.5 * Math.cos(t * ribs * TAU), 2);
  const g = coil(path(), (t) => R(t) * 0.5 * (0.93 + 0.14 * rib(t)), seg(240, 160), seg(16, 10), 0.8);
  let i = 0; const n = seg(240, 160), sides = seg(16, 10), dark = new THREE.Color(0xa87848);
  B.add(g, 0xf6e2b4, { paint: (x, y, z, c) => { const t = Math.floor(i / sides) / n, a = ((i % sides) / sides) * TAU; i++; c.lerp(dark, (1 - rib(t)) * 0.55 + Math.max(0, -Math.cos(a)) * 0.4); } });
  // luminous groove between whorls
  for (const s of [1, -1]) {
    const sm = coil((t) => path(-0.42)(0.15 + t * 0.85), (t) => 0.006 + R(0.15 + t * 0.85) * 0.07, seg(100, 60), 6, 1);
    const P = sm.attributes.position;
    for (let k = 0; k < P.count; k++) P.setZ(k, P.getZ(k) + s * R(0.15 + (Math.floor(k / 6) / seg(100, 60)) * 0.85) * 0.2);
    B.add(sm, 0xffb040, { glow: 1.3 });
  }
  const [ex, ey, nx, ny] = path()(1), dir = new THREE.Vector3(-ny, nx, 0);
  const lip = new THREE.TorusGeometry(0.15, 0.028, 8, 24).scale(1, 0.8, 1); lip.lookAt(dir); lip.translate(ex, ey, 0); B.add(lip, 0xe8c890);
  const mouth = new THREE.CircleGeometry(0.15, 20).scale(1, 0.8, 1); mouth.lookAt(dir); mouth.translate(ex, ey, 0); B.add(mouth, 0x7a5030);
  B.add(new THREE.SphereGeometry(0.05, 10, 8), 0xe0c090);
  return B.build().translate(0.04, 0.02, 0);
}
function domeGeo() {
  const B = new Parts();
  // horseshoe carapace with swept-back horns
  const g = new THREE.SphereGeometry(1, seg(56, 32), seg(20, 12), 0, TAU, 0, Math.PI / 2), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ax = Math.abs(x);
    const keel = Math.exp(-x * x * 60) * 0.07, ridge = Math.exp(-((ax - 0.45) ** 2) * 90) * 0.05;
    const flare = 1 + Math.max(0, 0.25 - y) * 0.8;
    let zz = z * 0.42;
    if (z < 0) zz = z * (0.22 + 0.42 * ax * ax); // concave rear, long horns
    P.setXYZ(i, x * 0.46 * flare, y * 0.27 + (keel + ridge) * y, zz * flare + 0.05);
  }
  g.computeVertexNormals();
  B.add(g, 0x8a4c28, { grad: [0xe6b06a, 0, 0.3], paint: (x, y, z, c) => { if (y < 0.035) c.set(0x6a3a22); } });
  B.add(new THREE.SphereGeometry(1, 24, 10), 0x3e281e, { p: [0, 0.0, 0.12], s: [0.4, 0.07, 0.3] });
  // segmented abdomen and tail spike
  for (let i = 0; i < 4; i++) B.add(new THREE.SphereGeometry(1, 16, 8), i % 2 ? 0xb87840 : 0xc88a4c, { p: [0, 0.06 - i * 0.012, -0.17 - i * 0.075], s: [0.22 - i * 0.04, 0.1 - i * 0.015, 0.07] });
  B.add(tube([[0, 0.03, -0.4], [0, 0.03, -0.55], [0, 0.06, -0.7]], (t) => 0.035 * (1 - t) + 0.002, 8, 8), 0xd8a060);
  for (const s of [-1, 1]) {
    B.add(new THREE.SphereGeometry(1, 12, 8), 0x4a2a18, { p: [s * 0.21, 0.235, 0.14], s: [0.045, 0.04, 0.08] });
    B.add(new THREE.SphereGeometry(1, 10, 8), 0xffa050, { p: [s * 0.225, 0.25, 0.15], s: [0.03, 0.028, 0.055], glow: 1.4 });
  }
  // luminous band along the front rim
  const rim = []; for (let i = 0; i <= 24; i++) { const a = -0.3 + (i / 24) * (Math.PI + 0.6), x = Math.cos(a), z = Math.sin(a); rim.push([x * 0.5, 0.05, (z < 0 ? z * (0.22 + 0.42 * x * x) : z * 0.42) * 1.08 + 0.05]); }
  B.add(tube(rim, (t) => 0.004 + 0.014 * Math.sin(t * Math.PI), 48, 6), 0xffa040, { glow: 1.3 });
  return B.build().translate(0, -0.1, 0.08);
}
export function makeFossil(id, x, y, z) {
  const own = id !== 'helix' && id !== 'dome' && itemMesh(id), helix = id === 'helix', col = own ? 0xffb840 : helix ? 0xffd070 : 0xffa060;
  const geo = (fossilGeo[id] ||= own ? own.geometry : helix ? helixGeo() : domeGeo());
  const obj = new THREE.Group(), body = new THREE.Group(); obj.position.set(x, y, z); obj.add(body);
  const m = propMesh(geo); body.add(m);
  if (own) m.scale.setScalar(2.2);
  else if (!helix) { m.rotation.order = 'YXZ'; m.rotation.x = 0.75; m.scale.setScalar(0.95); } else m.scale.setScalar(1.25);
  const halo = glow('halo', col, 1.3, { power: 1.2, a: 0.5 }); body.add(halo);
  const glint = glow('glint', col, 0.35, { power: 2.5 }); glint.position.set(0.25, 0.3, 0.2); body.add(glint);
  const orbit = new THREE.Group(); body.add(orbit);
  const shards = (fossilGeo.shards ||= (() => { const B = new Parts(); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; B.add(new THREE.OctahedronGeometry(0.03), 0xffd890, { p: [Math.cos(a) * 0.62, Math.sin(i * 2.4) * 0.25, Math.sin(a) * 0.62], s: [1, 1.8, 1], glow: 1.5 }); } return B.build(); })());
  orbit.add(propMesh(shards, { shadow: false, line: false }));
  const ph = helix ? 0 : 2; let near = 0, moteT = 0;
  return {
    obj, col,
    update(dt, t, d, fx) {
      near = damp(near, d < 3.6 ? 1 : 0, 5, dt);
      body.position.y = 0.62 + Math.sin(t * 1.8 + ph) * 0.06 + near * 0.08;
      m.rotation.y = Math.sin(t * 0.7 + ph) * 0.7 + (helix ? 0.25 : -0.25);
      body.scale.setScalar(1 + near * 0.1);
      orbit.rotation.y = t * 0.9 + ph; orbit.rotation.z = 0.25;
      halo.a = 0.4 + 0.1 * Math.sin(t * 2.5 + ph) + near * 0.35;
      const g = ((t + ph) % 3) / 0.6; glint.visible = g < 1; if (g < 1) glint.a = Math.sin(g * Math.PI);
      if (fx && d < 25 && (moteT -= dt) < 0) { moteT = 0.4; const a = rand(0, TAU); fx.spawn('mote', x + Math.cos(a) * 0.5, y + 0.3, z + Math.sin(a) * 0.5, { vy: 0.6, c: col, I: 2, s: 0.06, s1: 0.01, life: 1.6, fin: 0.3 }); }
    },
    hide(fx) { fx.sparkle(x, y + body.position.y, z, col, 16, 3); fx.flash(x, y + body.position.y, z, col, 1.4, 0.5); body.visible = false; },
  };
}

// ---------- objective beacon ----------
export function makeBeacon() {
  const obj = new THREE.Group(), gem = new THREE.Group(); obj.name = 'beacon'; obj.add(gem);
  // cut crystal: flat facets are intended here
  const cg = new THREE.OctahedronGeometry(0.32, 0).scale(1, 1.5, 1);
  const gemMat = toon({ color: 0xffb020, character: true, key: 'play-gem',
    outc: `{ vec3 V = normalize(vViewPosition); float f = dot(normal, normalize(vec3(.4,.7,.5)));
      float sweep = smoothstep(.08,0.,abs(vHdL.y+vHdL.x*.5-(fract(uTime*.5)*1.6-.8)));
      outgoingLight = mix(vec3(.8,.2,.01), vec3(1.9,.95,.1), smoothstep(-.5,.8,f)) + sweep*.8;
      outgoingLight += vec3(1.,.8,.4)*smoothstep(.6,.95,1.-max(dot(normal,V),0.))*.3; }` });
  const core = new THREE.Mesh(cg, gemMat); gem.add(core);
  const edge = new THREE.Mesh(cg, toon({ color: 0x6a2a08, character: true, side: THREE.BackSide, key: 'play-gemline', outc: 'outgoingLight = vec3(.32,.1,.01);' })); edge.scale.setScalar(1.12); core.add(edge);
  // gilded frame
  const B = new Parts();
  B.add(new THREE.TorusGeometry(0.5, 0.025, 6, 48, TAU * 0.82), 0xffe0a0, { glow: 0.7 });
  B.add(new THREE.OctahedronGeometry(0.07), 0xfff0c0, { p: [0.5, 0, 0], glow: 1.2 });
  const frame = propMesh(B.build(), { shadow: false, line: false }); gem.add(frame);
  const C = new Parts();
  // downward chevron
  const ch = new THREE.Shape(); ch.moveTo(-0.22, 0.08); ch.lineTo(0, -0.06); ch.lineTo(0.22, 0.08); ch.lineTo(0.22, -0.02); ch.lineTo(0, -0.17); ch.lineTo(-0.22, -0.02); ch.closePath();
  C.add(new THREE.ExtrudeGeometry(ch, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }).translate(0, 0, -0.025), 0xffc840, { glow: 0.8 });
  const chev = propMesh(C.build(), { shadow: false }); chev.position.y = -0.62; gem.add(chev);
  const halo = glow('halo', 0xffa030, 1.2, { power: 1.1, a: 0.6 }); gem.add(halo);
  const shaft = beam(0xffa020, { power: 1.2, cover: 0.55 }); obj.add(shaft);
  const inner = beam(0xffc850, { power: 1.3 }); obj.add(inner);
  const sigil = glow('sigil', 0xffc050, 1.5, { flat: true, power: 1.3 }); sigil.position.y = 0.1; obj.add(sigil);
  let vis = 0, moteT = 0;
  return {
    obj,
    snap() { vis = 0; },
    update(dt, t, on, d, cam, indoor, fx) {
      vis = damp(vis, on ? 1 : 0, 5, dt);
      obj.visible = vis > 0.02; if (!obj.visible) return;
      const far = indoor ? 0 : clamp((d - 15) / 120, 0, 1);
      const s = (indoor ? 0.7 : 1.25 + far * 3.2) * (0.6 + 0.4 * vis);
      gem.scale.setScalar(s);
      gem.position.y = (indoor ? 2.5 : 3.1 + far * 9) + Math.sin(t * 2.4) * 0.14 * s;
      core.rotation.y = t * 1.6;
      frame.rotation.set(0.5 + Math.sin(t) * 0.2, -t * 1.1, 0);
      chev.rotation.y = Math.atan2(cam.position.x - obj.position.x, cam.position.z - obj.position.z);
      chev.position.y = -0.72 - Math.abs(Math.sin(t * 3)) * 0.08;
      halo.a = 0.4 * vis;
      const H = indoor ? 3 : 22 + far * 40, W = indoor ? 0.35 : 0.55 + far * 1.8;
      shaft.scale.set(W, H, W); inner.scale.set(W * 0.3, H * 0.8, W * 0.3);
      shaft.position.y = inner.position.y = indoor ? 0 : gem.position.y;
      const k = indoor ? 0.25 : clamp((d - 8) / 30, 0.2, 1);
      shaft.a = (0.6 + far * 0.5) * vis * k; inner.a = (0.3 + far * 0.3) * vis * k;
      sigil.a = 0.8 * vis; sigil.scale.setScalar(indoor ? 0.9 : 1.5);
      if (fx && d < 40 && (moteT -= dt) < 0) { moteT = 0.18; const a = rand(0, TAU), r = rand(0.2, 0.9); fx.spawn('mote', obj.position.x + Math.cos(a) * r, obj.position.y + 0.2, obj.position.z + Math.sin(a) * r, { vy: rand(1.2, 2.4), c: 0xffc860, I: 2.2, s: 0.08, s1: 0.02, life: 1.8, fin: 0.2 }); }
    },
  };
}

// ---------- emotes ----------
const texCache = {};
function emoteTex(kind) {
  if (texCache[kind]) return texCache[kind];
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.lineJoin = g.lineCap = 'round';
  const bubble = (fill, edge) => {
    g.beginPath(); g.moveTo(128, 22); g.bezierCurveTo(200, 22, 226, 52, 226, 108); g.bezierCurveTo(226, 164, 196, 190, 150, 192); g.lineTo(122, 236); g.lineTo(112, 192); g.bezierCurveTo(60, 190, 30, 164, 30, 108); g.bezierCurveTo(30, 52, 56, 22, 128, 22); g.closePath();
    g.lineWidth = 22; g.strokeStyle = '#16203a'; g.stroke(); g.lineWidth = 10; g.strokeStyle = edge; g.stroke(); g.fillStyle = fill; g.fill();
  };
  if (kind === 'alert') {
    // jagged burst behind a bold mark
    g.beginPath(); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, r = i % 2 ? 78 : 118 - (i % 4) * 6; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.closePath();
    g.lineWidth = 12; g.strokeStyle = '#3a0c14'; g.stroke();
    const gr = g.createRadialGradient(128, 110, 10, 128, 128, 115); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.6, '#ffd04a'); gr.addColorStop(1, '#ff9a2a'); g.fillStyle = gr; g.fill();
    g.save(); g.translate(128, 128); g.rotate(0.12);
    const mark = () => { g.beginPath(); g.moveTo(-26, -92); g.quadraticCurveTo(0, -104, 26, -92); g.lineTo(13, 30); g.quadraticCurveTo(0, 38, -13, 30); g.closePath(); g.moveTo(22, 70); g.arc(0, 70, 22, 0, TAU); };
    mark(); g.lineWidth = 26; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 13; g.strokeStyle = '#3a0c14'; g.stroke();
    const rg = g.createLinearGradient(0, -100, 0, 90); rg.addColorStop(0, '#ff6a4a'); rg.addColorStop(1, '#d81e2c'); g.fillStyle = rg; g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-9, -62, 5, 20, 0.08, 0, TAU); g.fill();
    g.restore();
  } else if (kind === 'talk') {
    bubble('#fbf6ea', '#f6cf72'); g.fillStyle = '#16203a'; for (const x of [84, 128, 172]) { g.beginPath(); g.arc(x, 108, 15, 0, TAU); g.fill(); }
  } else if (kind === 'heart') {
    bubble('#fbf6ea', '#ffb0c4'); g.fillStyle = '#ff4f7e'; g.beginPath(); g.moveTo(128, 158); g.bezierCurveTo(40, 100, 80, 40, 128, 82); g.bezierCurveTo(176, 40, 216, 100, 128, 158); g.fill();
  } else if (kind === 'note') {
    bubble('#fbf6ea', '#f6cf72'); g.fillStyle = g.strokeStyle = '#e08a1e'; g.beginPath(); g.ellipse(112, 142, 24, 18, -0.3, 0, TAU); g.fill(); g.lineWidth = 13; g.beginPath(); g.moveTo(132, 138); g.lineTo(132, 60); g.quadraticCurveTo(160, 70, 170, 98); g.stroke();
  } else if (kind === 'zzz') {
    g.font = 'italic 800 120px "HD Punch", sans-serif'; g.textAlign = 'center'; g.lineWidth = 16; g.strokeStyle = '#16203a'; g.fillStyle = '#cfe4ff';
    for (const [x, y, s] of [[100, 190, 1], [180, 100, 0.65]]) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeText('Z', 0, 0); g.fillText('Z', 0, 0); g.restore(); }
  } else if (kind === 'sweat') {
    g.beginPath(); g.moveTo(128, 40); g.bezierCurveTo(160, 100, 190, 130, 190, 165); g.arc(128, 165, 62, 0, Math.PI); g.bezierCurveTo(66, 130, 96, 100, 128, 40);
    g.lineWidth = 14; g.strokeStyle = '#16203a'; g.stroke(); g.fillStyle = '#7cc8ff'; g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(104, 165, 10, 20, 0.2, 0, TAU); g.fill();
  } else if (kind === 'what') {
    bubble('#fbf6ea', '#f6cf72'); g.font = '130px "HD Logo", sans-serif'; g.textAlign = 'center'; g.fillStyle = '#3b82e0'; g.fillText('?', 128, 154);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (texCache[kind] = t);
}
const emoteGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
function emoteMesh(kind) {
  const mat = shader({
    uniforms: { tMap: { value: emoteTex(kind) }, uE: { value: new THREE.Vector4(1, 1, 0, 1) } },
    vertexShader: `varying vec2 vUv; uniform vec4 uE;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.);
        float s = clamp(-mv.z*.11, .6, 2.2);
        vec2 q = position.xy*uE.xy*s; float c = cos(uE.z), n = sin(uE.z);
        mv.xy += vec2(c*q.x-n*q.y, n*q.x+c*q.y); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tMap; uniform vec4 uE;
      void main(){ vec4 t = texture2D(tMap, vUv); if (t.a*uE.w < .01) discard; gl_FragColor = vec4(t.rgb*1.15, t.a*uE.w); }`,
    transparent: true, depthTest: false, depthWrite: false,
  });
  const m = new THREE.Mesh(emoteGeo, mat); m.frustumCulled = false; m.renderOrder = 20; m.userData.noReflect = true; return m;
}

/** Short-lived bubbles anchored above actors. */
export class Emotes {
  constructor() { this.list = []; this.scene = null; }
  attach(scene) { this.clear(); this.scene = scene; }
  clear() { for (const e of this.list) this.drop(e); this.list = []; }
  drop(e) { e.m.removeFromParent(); e.m.material.dispose(); }
  show(anchor, kind, h = 1.9, dur = 1.6, size = 1) {
    if (!this.scene || !anchor) return;
    const old = this.list.findIndex((e) => e.anchor === anchor); if (old >= 0) this.drop(this.list.splice(old, 1)[0]);
    const m = emoteMesh(kind); this.scene.add(m);
    const e = { anchor, kind, h, dur, size, t: 0, m }; this.list.push(e); this.pose(e); return e;
  }
  pose(e) {
    const t = e.t, u = e.m.material.uniforms.uE.value, out = clamp((e.dur - t) / 0.2, 0, 1);
    let sx, sy, rot = 0, lift = 0;
    if (e.kind === 'alert') {
      const k = ease.back(clamp(t / 0.22, 0, 1)), w = Math.exp(-t * 7) * Math.sin(t * 32);
      sx = k * (1 + w * 0.18); sy = k * (1 - w * 0.18); rot = w * 0.25; lift = Math.sin(clamp(t / 0.25, 0, 1) * Math.PI) * 0.25; e.size = 1.35;
    } else {
      const k = ease.back(clamp(t / 0.3, 0, 1)); sx = sy = k * 0.8; rot = Math.sin(t * 4) * 0.06; lift = Math.sin(t * 3) * 0.04;
    }
    u.set(sx * e.size * out, sy * e.size * out, rot, out);
    e.m.position.copy(e.anchor.position); e.m.position.y += e.h + lift;
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i]; e.t += dt;
      if (e.t >= e.dur || !e.anchor.parent) { this.drop(e); this.list.splice(i, 1); continue; }
      this.pose(e);
    }
  }
}
