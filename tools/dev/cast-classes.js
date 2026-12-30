// Preview trainer classes: ?s=cast-classes[&looks=sailor,sailor2][&yaw=0.3][&gap=1]
// lab.show(names, { yaw, gap, zoom, y }) lines up looks. lab.pose(name, t) freezes an animation.
// lab.sheet(groups, cols, opts) renders one labelled cell per group and returns a JPEG data URL.
// opts also takes walk (speed) or pose and t.
// lab.check(names) builds every look and reports triangle counts and invalid geometry.
import { makeHDHuman } from '/src/hd/humans.js';
import { castLook } from '/src/hd/humans/cast.js';
import { buildGeometry } from '/src/hd/humans/index.js';
import { CLASS_NAMES } from '/src/hd/humans/cast-classes.js';

export default async (lab) => {
  const { THREE, q } = lab;
  lab.sky(); lab.ground(0x7d9a50);
  let cast = [];
  const settle = (sec) => { for (let t = 0; t < sec; t += 1 / 30) for (const h of cast) h.update(1 / 30); };
  lab.names = CLASS_NAMES;
  lab.show = (names, { yaw = 0.35, gap = 1.1, zoom = 1, y = 0.98, turn = 0.25 } = {}) => {
    for (const h of cast) h.dispose();
    cast = lab.cast = names.map((n, i) => {
      const h = makeHDHuman(n);
      if (!h || !h.look.cast) throw new Error('look failed to build: ' + n);
      h.auto = false; h.blink = 0;
      h.obj.position.x = (i - (names.length - 1) / 2) * gap;
      h.obj.rotation.y = turn;
      h.lookAt = new THREE.Vector3(h.obj.position.x + Math.sin(turn) * 5, h.height * 0.86, Math.cos(turn) * 5);
      lab.scene.add(h.obj);
      return h;
    });
    const fov = 24, half = Math.tan((fov * Math.PI) / 360);
    const d = Math.max(1.2 / half, (names.length * gap * 0.5 + 0.1) / (half * lab.camera.aspect)) / zoom;
    lab.look([Math.sin(yaw) * d, y + d * 0.08, Math.cos(yaw) * d], [0, y, 0], fov);
    settle(0.6);
  };
  lab.pose = (name, t = 0.6) => { for (const h of cast) h.play(name); settle(t); };
  lab.walk = (speed = 1.5, t = 0.8) => { for (const h of cast) h.speed = speed; settle(t); };
  lab.sheet = async (groups, cols = 6, o = {}) => {
    const W = innerWidth, H = innerHeight, rows = Math.ceil(groups.length / cols);
    const cv = document.createElement('canvas'); cv.width = W * cols; cv.height = H * rows;
    const g = cv.getContext('2d');
    for (const [i, names] of groups.entries()) {
      lab.show(names, o);
      if (o.walk) lab.walk(o.walk, 0.9);
      if (o.pose) lab.pose(o.pose, o.t ?? 0.6);
      await lab.step(0.05); lab.draw(); lab.draw();
      const x = (i % cols) * W, y = Math.floor(i / cols) * H;
      g.drawImage(lab.renderer.domElement, x, y, W, H);
      const fs = Math.round(H * 0.05);
      g.fillStyle = 'rgba(20,24,40,.62)'; g.fillRect(x, y + H - fs * 1.6, W, fs * 1.6);
      g.fillStyle = '#fff'; g.font = `600 ${fs}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(names.join('  ·  '), x + W / 2, y + H - fs * 0.78);
      g.strokeStyle = 'rgba(20,24,40,.8)'; g.lineWidth = 2; g.strokeRect(x, y, W, H);
    }
    return cv.toDataURL('image/jpeg', 0.9);
  };
  lab.check = (names = CLASS_NAMES) => names.map((n) => {
    const out = { n };
    for (const [k, d] of [['hi', 0.75], ['lo', 0.525]]) {
      const t0 = performance.now(), geo = buildGeometry(castLook(n), d);
      out[k] = geo.index.count / 3; if (k === 'hi') out.ms = Math.round(performance.now() - t0);
      for (const a in geo.attributes) if (!geo.attributes[a].array.every(Number.isFinite)) out.bad = a;
      if (geo.boundingBox.max.y > 2.3 || geo.boundingBox.min.y < -0.2) out.bounds = geo.boundingBox.min.y.toFixed(2) + '..' + geo.boundingBox.max.y.toFixed(2);
    }
    return out;
  });
  lab.show((q.get('looks') || 'sailor,sailor2').split(','), { yaw: +(q.get('yaw') ?? 0.35), gap: +(q.get('gap') ?? 1.1) });
};
