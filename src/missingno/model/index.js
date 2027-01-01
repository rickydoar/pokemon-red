import * as THREE from 'three';
import { clamp, damp, lerp, smooth, ease, rng } from '../../core.js';
import { QUALITY } from '../../hd/shared.js';
import { shape, bands, C, H, W, HOVER, ROWS, STEP_H, COL_X, FRONT, SEAM, HEAD_Y, HEAD_ROW, SEAM_ROW } from './shape.js';
import { makeBody, makeLine, makeFringe } from './material.js';
import { atlas } from './tiles.js';
import { CLIPS, FAST, FIDGETS, BATTLE, WINDUP, STRIKE, ZERO, CHANNELS, sampleAll } from './clips.js';

// MissingNo.: a stack of corrupted tiles, each on its own bone so that shadows, framing and
// afterimages all follow the glitches.

const TAU = Math.PI * 2;
const _v = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _col = new THREE.Color();
const FID = Object.keys(FIDGETS);
const depth = new THREE.MeshDepthMaterial(); // also keeps the simplifier in lod.js off the blocks
const q8 = (v) => Math.round(v * 8 / C) * (C / 8); // snap to the pixel grid

function make(shiny) {
  // Drawn before any three.js object, whose ids also consume Math.random.
  const seed = Math.floor(Math.random() * 4294967296), R = rng(seed), rr = (a, b) => a + (b - a) * R();
  const S = shape(), B = S.blocks, n = B.length;

  const obj = new THREE.Group(), body = new THREE.Group(), pivot = new THREE.Group();
  obj.name = 'missingno'; obj.add(body); body.add(pivot); pivot.rotation.order = 'YXZ';
  const { m: mat, u, data, state } = makeBody(shiny);
  const mesh = new THREE.SkinnedMesh(S.geo, mat);
  const root = new THREE.Bone(); root.name = 'root'; mesh.add(root);
  const bones = B.map((b) => { const k = new THREE.Bone(); k.position.set(b.x, b.y, b.z); root.add(k); return k; });
  const head = new THREE.Bone(); head.name = 'head'; head.position.set(COL_X, HEAD_Y, 0); root.add(head);
  const mouthAt = new THREE.Object3D(); mouthAt.position.set(COL_X, SEAM, FRONT + 0.05); root.add(mouthAt);
  root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton([...bones, head], [...bones, head].map((k) => new THREE.Matrix4().makeTranslation(-k.position.x, -k.position.y, -k.position.z)));
  mesh.bind(skel, new THREE.Matrix4()); mesh.castShadow = true; mesh.customDepthMaterial = depth;
  mesh.boundingBox = S.bounds.clone(); mesh.boundingSphere = S.geo.boundingSphere.clone();
  pivot.add(mesh);
  const hullOf = (g, m) => { const h = new THREE.SkinnedMesh(g, m); h.bind(skel, mesh.bindMatrix); h.boundingBox = mesh.boundingBox; h.boundingSphere = mesh.boundingSphere; h.raycast = () => {}; h.userData.noReflect = true; pivot.add(h); return h; };
  const line = QUALITY.low ? null : hullOf(S.line, makeLine(shiny));
  const fringeMat = makeFringe(shiny), fringe = hullOf(S.fringe, fringeMat);

  // Per-block animation state.
  const st = B.map((b) => {
    const upper = b.y > STEP_H;
    const dx = b.x - (upper ? COL_X : 0.05), dy = (b.y - H * 0.45) * 0.8, dz = b.z * 2.5 + rr(-0.2, 0.2), dl = Math.hypot(dx, dy, dz) || 1;
    const mag = rr(0.1, 0.36) * (R() < 0.2 ? 1.6 : 1);
    // Where the block flies in from on intro: out along one axis, like data streaming in.
    const ax = Math.floor(R() * 3), sg = R() < 0.5 ? -1 : 1, far = rr(0.5, 1.0);
    // Resting place in the pile left after fainting.
    const pr = Math.sqrt(R()), pa = R() * TAU;
    return {
      shift: 0, pop: 0, popT: 0, glow: 0, tear: 0, life: 0,
      bx: (dx / dl) * mag + rr(-0.08, 0.08), by: (dy / dl) * mag + rr(-0.04, 0.08), bz: (dz / dl) * mag - 0.06,
      rx: rr(-1, 1), ry: rr(-1, 1), rz: rr(-1, 1),
      order: clamp((b.y / H) * 0.8 + R() * 0.2, 0, 1),
      sx: ax === 0 ? sg * far : rr(-0.15, 0.15), sy: ax === 1 ? far * 0.8 : rr(0, 0.3), sz: ax === 2 ? sg * far * 0.8 : rr(-0.15, 0.15),
      px: 0.08 + Math.cos(pa) * pr * 0.62, pz: Math.sin(pa) * pr * 0.45, py: (1 - pr * pr) * rr(0.1, 0.42) * (0.4 + 0.6 * (b.y / H)),
      gone: b.kind === 'body' ? R() < 0.3 : b.kind !== 'frag' || R() < 0.5,
      lag: R(),
    };
  });
  const tiles = B.filter((b) => b.kind === 'body');
  const frags = B.filter((b) => b.kind === 'frag'), streaks = B.filter((b) => b.kind === 'streak');

  // Live displacement of each band.
  const rows = Array.from({ length: ROWS }, () => ({ x: 0, z: 0, tx: 0, tz: 0, hold: 0 }));
  const rowX = new Float32Array(ROWS), rowY = new Float32Array(ROWS), rowZ = new Float32Array(ROWS), rowA = new Float32Array(ROWS);

  let t = rr(0, 20), clock = 0, mv = 0, bat = 0, lng = 0, lookY = 0, lookP = 0, started = false;
  let cur = null, fade = 1, fadeDur = 0.1, lastCharge = -9, fidT = rr(5, 10);
  let glanceT = 1.5, glance = 0, glanceC = 0;
  let tick = Math.floor(R() * 100), tickT = 0, burstT = rr(0.8, 2), burstOn = 0, shufT = 0.2, scan = -1, scanT = rr(1, 3), orbitA = 0, wavePh = 0, gait = 0;
  let jitX = 0, jitY = 0;
  const P = { ...ZERO }, Cp = { ...ZERO }, from = { ...ZERO }, o = { ...ZERO };
  const add = (src, w) => { if (w > 0) for (const k in src) P[k] += src[k] * w; };
  const snap = (d) => { Object.assign(from, o); fade = 0; fadeDur = d; };
  u.uEye.value.w = rr(0, 10);

  function kick(power) {
    const r0 = Math.floor(R() * ROWS), len = 1 + Math.floor(R() * (power > 0.6 ? 3 : 2)), dir = R() < 0.5 ? -1 : 1;
    const amt = q8(dir * rr(0.04, 0.09) * (0.6 + power)), dz = q8(rr(-0.04, 0.04) * power), hold = rr(0.08, 0.22);
    for (let r = r0; r < Math.min(ROWS, r0 + len); r++) { const w = r === r0 ? 1 : 0.6; Object.assign(rows[r], { tx: amt * w, tz: dz, hold }); }
    for (const b of tiles) if (b.row >= r0 && b.row < r0 + len) st[b.i].tear = Math.max(st[b.i].tear, 0.5 + power * 0.4);
    // Streaks shoot out beside the torn slice.
    const cnt = Math.min(streaks.length, 1 + Math.floor(power * 4 + R() * 2));
    for (let i = 0, k = 0; i < streaks.length && k < cnt; i++) {
      const s = st[streaks[(i + tick) % streaks.length].i]; if (s.life > 0) continue; k++;
      const side = R() < 0.7 ? dir : -dir, edge = side < 0 ? bands[r0].left : W / 2;
      s.life = s.max = rr(0.1, 0.24); s.len = rr(0.4, 1.1) * (0.6 + power * 0.6); s.th = rr(0.6, 1.6);
      s.x = edge + side * rr(-0.12, 0.08); s.y = lerp(bands[r0].y0, bands[Math.min(ROWS - 1, r0 + len - 1)].y1, R()); s.z = rr(-0.2, FRONT + 0.03); s.vx = side * rr(0.3, 1);
    }
  }
  function shuffle(count, power) {
    for (let i = 0; i < count; i++) {
      const s = st[tiles[Math.floor(R() * tiles.length)].i];
      s.shift = R() < 0.4 ? 0 : R() < 0.75 - power * 0.4 ? 1 + Math.floor(R() * 8) : 9 + Math.floor(R() * 6); s.popT = rr(0.02, 0.06) * (0.6 + power); s.glow = Math.max(s.glow, 0.5 + power * 0.3);
    }
  }
  // A few tiles start out of place so no two instances match exactly.
  for (let i = 0; i < 5; i++) st[tiles[Math.floor(R() * tiles.length)].i].shift = 1 + Math.floor(R() * 8);

  function glitches(dt) {
    const g = Math.max(0, o.glitch) * (1 - smooth(0.7, 1, o.fall)), alive = o.fall < 0.6;
    tickT -= dt;
    if (tickT <= 0) {
      tickT = lerp(0.16, 0.07, clamp(g, 0, 1)); tick = (tick + 1) % 997;
      const j = (burstOn > 0 ? 0.012 : 0) + g * 0.014 + o.shake * 0.012;
      jitX = alive ? rr(-1, 1) * j : 0; jitY = alive ? rr(-1, 1) * j * 0.5 : 0;
      if (alive && g > 0.25 && R() < g * 0.8) kick(Math.min(1.3, g));
    }
    if (alive) {
      burstT -= dt * (1 + bat * 0.6 + g);
      if (burstT <= 0) { burstT = rr(1.4, 3.4); burstOn = rr(0.25, 0.45); kick(0.5 + g * 0.5); shuffle(4, 0.5); }
      if (burstOn > 0) { burstOn -= dt; if (R() < dt * 9) kick(0.4 + g * 0.5); }
      shufT -= dt * (1 + g * 5 + bat * 0.5);
      if (shufT <= 0) { shufT = rr(0.25, 0.6); shuffle(1, g); }
      scanT -= dt; if (scanT <= 0 && scan < 0) { scan = 0; scanT = rr(3, 6); }
    }
    if (scan >= 0) { scan += dt * 1.6; if (scan > H + 0.2) scan = -1; }
    for (const r of rows) {
      if ((r.hold -= dt) <= 0 || !alive) r.hold = 0;
      // Kicks land at once and ease back.
      r.x = r.hold > 0 ? r.tx : damp(r.x, 0, 22, dt); r.z = r.hold > 0 ? r.tz : damp(r.z, 0, 22, dt);
    }
    for (const b of tiles) { const s = st[b.i]; s.popT = damp(s.popT, 0, 5, dt); s.pop = damp(s.pop, s.popT, 30, dt); s.glow = damp(s.glow, 0, 6, dt); s.tear = damp(s.tear, 0, 7, dt); }
    for (const b of streaks) { const s = st[b.i]; if (s.life > 0) { s.life -= dt; s.x += s.vx * dt; } }
  }

  const setBone = (i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => {
    const k = bones[i]; k.position.set(x, y, z); k.quaternion.setFromEuler(_e.set(rx, ry, rz)); k.scale.set(Math.max(sx, 1e-3), Math.max(sy, 1e-3), Math.max(sz, 1e-3));
  };

  function apply() {
    const fall = clamp(o.fall, 0, 1), build = clamp(o.build, 0, 1), burst = Math.max(0, o.burst), spread = o.spread;
    const open = clamp(o.mouth, 0, 1.3), live = 1 - smooth(0, 0.3, fall), shield = clamp(o.shield, 0, 1);
    const floorY = -pivot.position.y;
    const gap = spread > 0 ? spread * 0.06 : spread * 0.012;

    for (let r = 0; r < ROWS; r++) {
      const h = bands[r].mid / H, up = smooth(0.3, 1, h), R0 = rows[r];
      const wv = Math.sin(wavePh - r * 0.8) * o.wave * 0.07;
      const trail = -mv * h * 0.06 + Math.sin(gait - r * 0.7) * 0.025 * mv;
      const ripple = o.recoil * Math.max(0, Math.sin(clock * 20 - Math.abs(r - SEAM_ROW + 0.5) * 1.1));
      rowX[r] = (bands[r].off + R0.x) * (1 - shield * 0.7) + wv - o.side * h * 1.4 - o.hr * up * 0.35;
      rowZ[r] = R0.z + o.lean * h * h * 1.1 + o.hp * up * 0.35 + trail - ripple * 0.07;
      rowY[r] = (bands[r].mid - 0.4) * gap * 1.5 + (r >= SEAM_ROW ? open * 0.16 : 0) + Math.sin(t * 2.4 - r * 0.5) * 0.004 + Math.max(0, Math.sin(wavePh * 0.7 - r * 0.6)) * o.wave * 0.02;
      rowA[r] = (o.twist * h * 1.3 + o.hyaw * up * 0.6 + o.twistS * (h - 0.3) * 2.2) * live;
    }

    for (let i = 0; i < n; i++) {
      const b = B[i], s = st[i], r = b.row;
      let x = b.x, y = b.y, z = b.z, rx = 0, ry = 0, rz = 0, sc = 1, kx = 1, ky = 1, kz = 1, glow = s.glow, tear = s.tear;

      if (b.kind === 'streak') {
        if (s.life > 0 && live > 0.5) { const k = Math.sin((s.life / s.max) * Math.PI); setBone(i, s.x, s.y, s.z, 0, 0, 0, s.len * (0.4 + k * 0.6), s.th * k + 0.05, s.th); }
        else setBone(i, COL_X, 0.4, 0, 0, 0, 0, 0.01);
        continue;
      }
      if (b.kind === 'core') {
        // Hidden inside the body until gaps open.
        const show = build > 0.02 || fall > 0.05 ? 0 : 1;
        if (b.seam) { setBone(i, x + rowX[r], y + open * 0.08 + rowY[r - 1], z + rowZ[r], 0, rowA[r], 0, show * (open > 0.05 ? 1 : 0.5), show * (0.3 + open * 1.3), show * (open > 0.05 ? 1 : 0.5)); }
        else { const k = show * smooth(0.05, 0.5, burst + Math.max(0, o.glow - 0.5)); setBone(i, x + rowX[r], y + rowY[r], z + rowZ[r], 0.6, clock * 3, 0.6, k * 1.1); }
        continue;
      }

      const d = b.host ? st[b.host.i] : s;
      if (b.kind === 'frag') {
        const ph = b.n * 1.7;
        x += Math.sin(t * 0.9 + ph) * 0.025; y += Math.sin(t * 1.8 + ph) * 0.035; z += Math.cos(t * 1.1 + ph) * 0.03 - mv * (0.12 + s.lag * 0.25);
        x = 0.1 + (x - 0.1) * (1 + o.reach * 0.35); y = H * 0.5 + (y - H * 0.5) * (1 + o.reach * 0.15); z *= 1 + Math.max(0, o.reach) * 0.8;
        if (o.orbit > 0.001) {
          const a = orbitA + (b.n / frags.length) * TAU, rad = 0.9 + o.reach * 0.15, w = clamp(o.orbit, 0, 1);
          x = lerp(x, 0.1 + Math.cos(a) * rad, w); z = lerp(z, Math.sin(a) * rad * 0.8, w); y = lerp(y, 0.3 + ((b.n * 0.618) % 1) * 1.3, w);
        }
        // Fragments hold square to the grid and click round a quarter turn now and then.
        const turn = t * (0.35 + s.lag * 0.3) + ph, q = (Math.floor(turn) + ease.back(clamp((turn % 1) * 5, 0, 1))) * (TAU / 4);
        ry = q % (TAU / 4); rx = b.n % 3 === 0 ? ry : 0;
        if (shield > 0.001) {
          // Guarding flattens them into a wall of plates.
          const rws = Math.ceil(frags.length / 3), col = b.n % 3, row = Math.floor(b.n / 3), size = (b.surf ? 0.16 : 0.3) / b.sx;
          x = lerp(x, 0.1 + (col - 1) * 0.36, shield); y = lerp(y, 0.85 + (row - (rws - 1) / 2) * 0.36 + (col === 1 ? 0.08 : 0), shield); z = lerp(z, 0.72 - Math.abs(col - 1) * 0.1, shield);
          rx *= 1 - shield; ry = lerp(ry, (1 - col) * 0.3, shield);
          kx = ky = lerp(1, size, shield); kz = lerp(1, 0.05 / b.sz, shield); glow = shield * 0.5;
        }
        x += s.bx * burst * 1.5; y += s.by * burst * 1.5; z += s.bz * burst * 1.5;
        glow = Math.max(glow, o.glow * 0.6);
      } else {
        const hb = b.host || b;
        x += (hb.x - (hb.y > STEP_H ? COL_X : 0.1)) * gap * 0.4; z += b.layer * (gap * 0.3 + d.pop);
        if (b.step) {
          // The lower step swings like a fist.
          const w = 0.55 + 0.45 * clamp(-hb.x / (W / 2), 0, 1);
          z += o.arm * 0.36 * w; y += o.lift * 0.22 * w; x -= Math.max(0, o.lift) * 0.05 * w;
        }
        if (b.kind === 'sliver') x += b.side * (Math.max(0, Math.sin(t * 1.3 + i)) * 0.015 + Math.abs(rows[r].x) * 0.5 + Math.max(0, o.glitch) * 0.05 * (0.5 + 0.5 * Math.sin(tick + i)));
        const a = rowA[r];
        if (a !== 0) { const cx = COL_X * 0.6, dx = x - cx, cs = Math.cos(a), sn = Math.sin(a); x = cx + dx * cs + z * sn; z = z * cs - dx * sn; ry = a; }
        x += rowX[r]; y += rowY[r]; z += rowZ[r];
        if (burst > 0.001) {
          x += d.bx * burst; y += d.by * burst; z += d.bz * burst; rx += d.rx * burst * 0.35; ry += d.ry * burst * 0.45; rz += d.rz * burst * 0.35;
          sc = 1 - Math.min(0.2, burst * 0.15); tear = Math.max(tear, burst * 0.5 * d.lag);
        }
        if (o.glow > 0) glow = Math.max(glow, o.glow * 0.7 * Math.max(0, Math.sin(clock * 8 - hb.y * 5)) ** 3);
        glow = Math.max(glow, d.glow); tear = Math.max(tear, d.tear);
      }

      if (build > 0.001) {
        // Blocks stream in from the bottom up and snap into place.
        const p = clamp((1 - build - d.order * 0.6) / 0.4, 0, 1), m = 1 - ease.out(p), stepped = Math.ceil(m * 10) / 10 * 0.5 + m * 0.5;
        x += d.sx * stepped; y += d.sy * stepped; z += d.sz * stepped;
        ry += (d.ry > 0 ? 1 : -1) * (TAU / 4) * m;
        sc *= lerp(0.6, 1, smooth(0, 0.6, p));
        if (p < 1) { glow = Math.max(glow, 0.8 * Math.sin(p * Math.PI)); tear = Math.max(tear, 0.6 * (1 - p)); }
      }
      if (fall > 0.001) {
        const p = clamp((fall - (1 - d.order) * 0.2 - d.lag * 0.25) / 0.55, 0, 1);
        if (d.gone) {
          // Some blocks dissolve upward, shrinking away in steps.
          x += d.bx * p * 1.2; y += p * (0.25 + d.lag * 0.5); z += d.bz * p;
          ry += d.ry * p * 1.5; sc *= 1 - Math.floor(p * 6) / 6; glow = Math.max(glow, Math.sin(p * Math.PI));
          if (p >= 1) { x = d.px; y = floorY + 0.1; z = d.pz; sc = 0.01; }
        } else {
          // The rest drop into a heap.
          const g = Math.min(1, p / 0.75), e = g * g, hop = p > 0.75 ? Math.sin(((p - 0.75) / 0.25) * Math.PI) * 0.05 : 0, k = lerp(1, 0.85, g);
          const rest = floorY + Math.min(b.sy, b.sz) * 0.42 + d.py;
          x = lerp(x, d.px, ease.out(g)); z = lerp(z, d.pz, ease.out(g)); y = lerp(y, rest, e) + hop;
          rx = lerp(rx, d.rx * 0.45, g); ry = lerp(ry, d.ry * 1.2, g); rz = lerp(rz, d.rz * 0.45, g); sc *= k;
        }
      }
      y = Math.max(y, floorY + b.sy * 0.4 * sc);
      setBone(i, x, y, z, rx, ry, rz, sc * kx, sc * ky, sc * kz);
      data[i * 4] = s.shift; data[i * 4 + 1] = clamp(glow, 0, 1) * 255; data[i * 4 + 2] = clamp(tear, 0, 1) * 255;
    }
    state.needsUpdate = true;
    head.position.set(COL_X + rowX[HEAD_ROW], HEAD_Y + rowY[HEAD_ROW], rowZ[HEAD_ROW]);
    mouthAt.position.set(COL_X + rowX[SEAM_ROW], SEAM + rowY[SEAM_ROW - 1] + open * 0.08, FRONT + 0.05 + rowZ[SEAM_ROW]);
  }

  function update(dt) {
    dt = clamp(dt || 0, 0, 0.1); t += dt; clock += dt;
    c.wobble = Math.max(0, (c.wobble || 0) - dt * 2);
    mv = damp(mv, clamp(c.move || 0, 0, 1), 10, dt);
    bat = started ? damp(bat, c.battle ? 1 : 0, 6, dt) : c.battle ? 1 : 0; if (dt > 0) started = true;
    lng = damp(lng, clamp(c.lunge || 0, -1, 1.4), 18, dt);

    for (const ch of CHANNELS) P[ch] = 0;
    add(BATTLE, bat);
    gait += dt * 9 * mv;
    const bob = Math.sin(t * 2.4) * 0.045;
    P.y += bob + Math.abs(Math.sin(t * 4)) * 0.02 * bat; P.roll += Math.sin(t * 1.3) * 0.02; P.spread += Math.sin(t * 2.4 + 1) * 0.08;
    glanceT -= dt; if (glanceT < 0) { glanceT = rr(1.2, 3.5); glance = R() < 0.4 ? 0 : rr(-0.8, 0.8); }
    glanceC = damp(glanceC, glance * (1 - mv) * (1 - bat * 0.7), 6, dt); if (!c.lookAt) P.hyaw += glanceC * 0.35;
    if (mv > 0.001) { P.tilt += 0.14 * mv; P.lean += 0.12 * mv; P.glitch += 0.2 * mv; P.y += Math.sin(gait) * 0.02 * mv; P.spread += 0.25 * mv; }

    const cw = cur && !cur.fid ? 1 : 0;
    if (!cur && !c.battle && mv < 0.05 && (fidT -= dt) < 0) startFidget(FID[Math.floor(R() * FID.length)]);
    else if (cur?.fid && (c.battle || mv > 0.3 || c.wobble > 0.1)) { snap(0.2); cur = null; }
    if (lng < 0) add(WINDUP, -lng * (1 - cw * 0.7)); else add(STRIKE, Math.min(lng, 1.2) * 0.85 * (1 - cw * 0.7));
    if (c.wobble > 0 && !(cur && (cur.name === 'hit' || cur.name === 'faint'))) {
      const w = Math.min(1.5, c.wobble); P.roll += Math.sin(t * 38) * 0.05 * w; P.lean -= 0.12 * w; P.glitch += 0.8 * w; P.burst += 0.3 * w; P.mouth += 0.3 * w;
    }
    let act = 0;
    if (cur) {
      cur.t += dt / cur.dur; const k = Math.min(1, cur.t); sampleAll(cur.clip, k, Cp);
      act = cur.clip.hold ? 1 : (cur.snap ? 1 : smooth(0, 0.08, k)) * (1 - smooth(0.85, 1, k));
      const w = act * cur.amp; for (const ch of CHANNELS) P[ch] = lerp(P[ch], Cp[ch], w);
      P.y += bob * 0.6 * w * (1 - Cp.fall);
      if (cur.t >= 1 && !cur.clip.hold) { if (cur.name === 'charge') lastCharge = t; cur = null; }
    }
    let ly = 0, lp = 0;
    if (c.lookAt && Number.isFinite(c.lookAt.x)) { _v.copy(c.lookAt); obj.worldToLocal(_v); _v.y -= HEAD_Y + HOVER; const d = Math.hypot(_v.x, _v.z); if (d > 1e-3) { ly = clamp(Math.atan2(_v.x, _v.z), -1.1, 1.1); lp = clamp(-Math.atan2(_v.y, d), -0.5, 0.5); } }
    lookY = damp(lookY, ly, 8, dt); lookP = damp(lookP, lp, 8, dt);
    const lw = cur?.clip.hold ? 0 : 1 - act * 0.6; P.hyaw += lookY * 0.6 * lw; P.hp += lookP * 0.6 * lw;
    if (fade < 1) { fade = Math.min(1, fade + dt / fadeDur); const w = ease.io(fade); for (const ch of CHANNELS) o[ch] = lerp(from[ch], P[ch], w); } else for (const ch of CHANNELS) o[ch] = P[ch];

    orbitA += dt * (2 + o.orbit * 4 + o.glow * 3); wavePh += dt * 11;
    if (dt > 0) glitches(dt);

    const live = 1 - smooth(0, 0.4, o.fall), g = clamp(o.glitch + (burstOn > 0 ? 0.35 : 0), 0, 1.5) * (1 - smooth(0.6, 1, o.fall));
    pivot.position.set(o.x + jitX, HOVER * live + o.y * live + jitY, o.z);
    pivot.rotation.set(o.tilt * live + o.lean * 0.3 * live, o.spin, o.roll * live);
    const sq = clamp(o.sq, -0.3, 0.35) * 0.8 * live; pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    apply();

    u.uFace.value.set(clamp(o.mouth, 0, 1.3), g * 0.6, Math.max(0, o.glow), 0);
    u.uEye.value.x = tick; u.uEye.value.y = scan < 0 ? -9 : scan; u.uEye.value.z = clamp(o.drain, 0, 1);
    fringeMat.uniforms.uSplit.value.set((0.024 + Math.min(g, 1) * 0.035 + o.burst * 0.01) * (1 - smooth(0.5, 1, o.fall) * 0.7), tick, 0.5 + Math.min(0.5, g));
  }

  function startFidget(name) { const cl = FIDGETS[name] || FIDGETS.look; cur = { name: 'fidget', clip: cl, t: 0, dur: cl.dur, amp: 1, fid: true }; fidT = rr(6, 12); }

  const c = {
    obj, body, height: H + HOVER, radius: 0.8, float: true, move: 0, lunge: 0, wobble: 0, scale: 1,
    center: H / 2 + HOVER, zoff: -0.04, hd: true, battle: false, lookAt: null, update,
    play(name, opts) {
      let cl = Object.prototype.hasOwnProperty.call(CLIPS, name) ? CLIPS[name] : null;
      if (!cl || (cur?.name === 'faint' && name === 'hit')) return 0;
      opts = opts || {};
      const dur = opts.dur > 0 && Number.isFinite(+opts.dur) ? clamp(+opts.dur, 0.05, 20) : cl.dur;
      const a = cl.scaled ? lerp(0.55, 1.15, clamp(Number.isFinite(opts.power) ? opts.power : 0.6, 0, 1)) : 1;
      const primed = cur?.name === 'charge' || t - lastCharge < 0.6 || c.lunge < -0.2 || lng < -0.2;
      const fast = !!FAST[name] && (opts.windup === undefined ? primed : !opts.windup); if (fast) cl = FAST[name];
      const sn = fast || name === 'hit' || name === 'intro'; snap(name === 'intro' ? 0.001 : sn ? 0.05 : 0.1);
      cur = { name, clip: cl, t: 0, dur, amp: a, snap: sn };
      if (name === 'hit' || name === 'faint' || name === 'attack') { kick(1); kick(0.8); shuffle(6, 1); }
      if (name === 'intro') { fade = 1; update(0); }
      return dur;
    },
    stop() { if (cur && !cur.clip.hold) { snap(0.2); cur = null; } },
    fidget(name) { if (!cur || cur.fid) { snap(0.15); startFidget(name); } },
    mouth(target = new THREE.Vector3()) { obj.updateMatrixWorld(true); return target.setFromMatrixPosition(mouthAt.matrixWorld); },
    flash(col = 0xffffff, v = 0) {
      const a = v > 0 ? v : 0; if (a > 0) { _col.set(col); u.uFlash.value.set(_col.r, _col.g, _col.b, a); } else u.uFlash.value.w = 0;
      if (line) line.visible = a <= 1.5; fringe.visible = a <= 1.5;
    },
    dispose() { obj.removeFromParent(); mat.dispose(); state.dispose(); fringeMat.dispose(); skel.dispose(); },
  };
  update(0);
  return c;
}

export default {
  def: { id: 'missingno', ownShiny: true },
  preload() { shape(); atlas(false); return Promise.resolve(); },
  make,
};
