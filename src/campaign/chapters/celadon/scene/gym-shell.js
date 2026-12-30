import * as THREE from 'three';
import { shader } from '../../../../hd/shared.js';
import { Buf, PREMUL } from '../../../../hd/arenas/water/fx.js';
import { Q, cnt, seg, C, S, BLOOMS, GU, TILE, TAU, HP, iron, gold, stoneM, arc, scroll, curve, pot, chochin } from './gym-kit.js';
import { HX, HZ, WALL } from './gym-plan.js';

// The Victorian conservatory: brick dwarf walls, cast-iron columns, arched glazing and the
// springing of a curved roof, with a garden beyond the glass.

const KNEE = 0.85, EAVE = 4.6, REACH = 2.0, LIFT = 1.7;
const GX = HX + WALL + 0.2, GZ = HZ + WALL + 0.2;
// quarter-ellipse roof springing: t 0..1 -> [inward, up]
const eave = (t) => { const a = t * 1.25; return [REACH * (1 - Math.cos(a)) / (1 - Math.cos(1.25)), LIFT * Math.sin(a) / Math.sin(1.25)]; };

function glassMesh(B) {
  const m = new THREE.Mesh(B.geo(), shader({
    ...PREMUL, side: THREE.DoubleSide, uniforms: { ...GU },
    vertexShader: `attribute vec2 aUv; attribute vec4 aG; varying vec2 vU; varying vec4 vG; varying vec3 vW; varying vec3 vN; attribute vec3 aN;
      void main(){ vU = aUv; vG = aG; vN = aN; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `uniform float uWon; uniform float uBurst; varying vec2 vU; varying vec4 vG; varying vec3 vW; varying vec3 vN;
      vec3 hue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
      void main(){
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
        float fr = pow(1. - abs(dot(N, V)), 2.5);
        vec3 lit = uAmbSky + uSunCol * .7;
        if (vG.w > 1.5) {
          // stained-glass rainbow fanlight, vU in -1..1
          float r = length(vU), an = atan(vU.y, vU.x) / 3.1416;
          float b = (r - .3) / .7, bi = floor(clamp(b, 0., .999) * 7.);
          float segs = 12., sa = fract(an * segs), sb = fract(b * 7.);
          vec3 c = hue((6. - bi) / 7. * .82); c = c * c * .85 + .08;
          if (b < 0.) { float k = floor(an * 8.); c = mix(vec3(1., .8, .35), vec3(1., .95, .75), mod(k, 2.)); sb = fract(r / .3 * 2.); }
          float h = hdHash(vec2(floor(an * segs), bi));
          float w = .5 + .5 * sin(uTime * 1.3 - an * 6. - b * 3.);
          c *= (.85 + .3 * h) * (1. + .12 * w + uWon * .3 * w + uBurst * (.5 + w));
          float lead = max(1. - smoothstep(.03, .08, min(sa, 1. - sa) * r * 2.), 1. - smoothstep(.04, .12, min(sb, 1. - sb)));
          c = mix(c, vec3(.12, .1, .08), lead * .85);
          gl_FragColor = vec4(hdDim(c), 1.); return;
        }
        vec2 g = vU * vG.xy, id = floor(g), f = fract(g);
        float h = hdHash(mod(id, 97.) + 3.);
        vec3 R = reflect(-V, N);
        vec3 sky = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 1.2, 0., 1.));
        float cl = smoothstep(.5, .75, texture2D(uNoise, R.xz / (abs(R.y) + .5) * .2 + vW.xz * .02 + h * .05).r);
        float dgl = fract(vU.x * .23 + vU.y * .3 + V.x * .4 + h * .15);
        float glint = smoothstep(.5, .52, dgl) * (1. - smoothstep(.6, .62, dgl)) + smoothstep(.66, .67, dgl) * (1. - smoothstep(.69, .7, dgl));
        float a = .07 + .07 * h + fr * .25 + cl * .06 + glint * .14;
        vec3 c = mix(vec3(.55, .85, .85), sky, .5 + fr * .4) * (.8 + .3 * h) + cl * .25 + glint * .5;
        c *= mix(vec3(1.), lit, .5) * 1.15;
        if (vG.w > .5) {
          // border of tinted panes
          float k = mod(id.x + id.y, 4.);
          vec3 t = k < 1. ? vec3(1., .7, .25) : k < 2. ? vec3(.35, .8, .5) : k < 3. ? vec3(1., .5, .6) : vec3(.45, .65, 1.);
          c = t * 1.1; a = .5;
        }
        a *= vG.z;
        vec2 fw = fwidth(g), e = min(f, 1. - f) / vG.xy;
        float bw = .018;
        float bar = max(1. - smoothstep(bw, bw + fw.x / vG.x * 1.5, e.x), 1. - smoothstep(bw, bw + fw.y / vG.y * 1.5, e.y));
        vec3 bc = vec3(.8, .8, .72) * lit * vG.z;
        gl_FragColor = vec4(hdDim(mix(c * a, bc, bar)), mix(a, vG.z, bar));
      }`,
  }));
  m.renderOrder = 2; m.name = 'gym-glass'; m.userData.noReflect = true;
  return m;
}

function column(K, x, h = EAVE) {
  stoneM(K, C.stone); K.box(x, KNEE / 2, 0.05, 0.62, KNEE + 0.3, 0.62, { b: 0.04, ao: 0.3 });
  stoneM(K, C.cream); K.box(x, KNEE + 0.2, 0.05, 0.72, 0.12, 0.72, { b: 0.03 });
  iron(K);
  K.lathe(x, KNEE + 0.26, 0.12, [[0.24, 0, 0.8], [0.24, 0.1], [0.17, 0.18], [0.19, 0.26], [0.13, 0.36], [0.11, 1.2], [0.15, 1.26], [0.11, 1.32], [0.1, h - KNEE - 0.75], [0.15, h - KNEE - 0.68], [0.12, h - KNEE - 0.6], [0.24, h - KNEE - 0.36], [0.26, h - KNEE - 0.26]], seg(12, 8));
  K.box(x, h - 0.02, 0.12, 0.56, 0.1, 0.56, { b: 0.02 });
  gold(K); K.cyl(x, KNEE + 1.47, 0.12, 0.16, 0.16, 0.08, 10, { b: 0 }); K.cyl(x, h - 0.47, 0.12, 0.165, 0.165, 0.08, 10, { b: 0 });
}

/** One glazed wall in local space: runs along X, faces +Z. */
function wall(G, B, cx, cz, ry, len, bays, { center = false, roof = true } = {}) {
  const K = G.W, L = G.L, bw = len / bays;
  const c = Math.cos(ry), s = Math.sin(ry), W = (x, y, z) => [cx + c * x + s * z, y, cz - s * x + c * z];
  const pane = (x0, y0, x1, y1, nx, ny, kind = 0, z = 0) => B.grid(1, 1, (u, v) => {
    const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v;
    return { position: W(x, y, z), aUv: [x - x0, y - y0], aG: [nx / (x1 - x0), ny / (y1 - y0), 1, kind], aN: [s, 0, c] };
  });
  K.push(cx, 0, cz, ry);
  // dwarf wall
  K.mat(C.brick, 'masonry'); K.box(0, KNEE / 2 - 0.15, 0, len + 0.4, KNEE + 0.3, 0.4, { b: 0, ao: 0.35 });
  stoneM(K, C.cream); K.box(0, KNEE + 0.06, 0.02, len + 0.5, 0.14, 0.56, { b: 0.04 });
  stoneM(K, C.stoneDark); K.box(0, 0.06, 0.02, len + 0.4, 0.2, 0.48, { b: 0.03 });
  // entablature
  iron(K); K.box(0, EAVE + 0.15, 0.08, len + 0.4, 0.3, 0.4, { b: 0.04 });
  iron(K, C.ivory); K.box(0, EAVE + 0.36, 0.08, len + 0.5, 0.12, 0.56, { b: 0.03 });
  gold(K); K.box(0, EAVE + 0.15, 0.29, len, 0.06, 0.03, { b: 0 });

  const spring = 3.0;
  for (let i = 0; i <= bays; i++) {
    const x = -len / 2 + i * bw;
    column(K, x);
    // finial and cresting
    iron(K); K.lathe(x, EAVE + 0.4, 0, [[0.16, 0], [0.16, 0.15], [0.08, 0.25], [0.06, 0.6]], 8);
    gold(K); K.lathe(x, EAVE + 1.0, 0, [[0.05, 0], [0.13, 0.12], [0.05, 0.26], [0, 0.6]], 8);
    if (i < bays && Q >= 0.6) {
      iron(K); K.rod([x, EAVE + 0.75, -0.05], [x + bw, EAVE + 0.75, -0.05], 0.025, 0.025, 4, { top: false });
      const n = Math.round(bw / 0.6);
      for (let k = 1; k < n; k++) { const px = x + (k / n) * bw; K.torus(px, EAVE + 0.6, -0.05, 0.13, 0.02, 8, 3); K.rod([px, EAVE + 0.75, -0.05], [px, EAVE + 0.98, -0.05], 0.03, 0.005, 4); }
    }
    if (roof && i > 0 && i < bays && !(center && Math.abs(x) < 5)) {
      // roof rib springing inward, braced by a scrolled bracket
      const rib = []; for (let k = 0; k <= 10; k++) { const [d, u] = eave(k / 10); rib.push([x, EAVE + 0.3 + u, d]); }
      iron(K); K.sweep(rib, [[-0.05, -0.08], [0.05, -0.08], [0.05, 0.08], [-0.05, 0.08]]);
      K.push(x, 0, 0.12, -HP);
      iron(K, C.ivory);
      K.tube(curve([[0, EAVE - 1.1, 0], [0.25, EAVE - 0.3, 0], [0.8, EAVE + 0.5, 0], [1.2, EAVE + 1.3, 0]], 10), 0.035, 5);
      scroll(K, 0.36, EAVE + 0.72, 0, 0.2, 1, 3.5, 0.022);
      scroll(K, 0.2, EAVE - 0.55, 0, 0.14, -1, 2.5, 0.02);
      K.pop();
      // hanging basket or lantern under alternate ribs
      const [d, u] = eave(0.55), hy = EAVE + 0.3 + u - 0.1;
      if (i % 3 === 0) {
        iron(K, C.ironDark);
        K.rod([x, hy, d], [x, hy - 0.9, d], 0.015, 0.015, 3, { top: false });
        for (let k = 0; k < 3; k++) K.rod([x, hy - 0.9, d], [x + Math.cos(k * 2.1) * 0.3, hy - 1.4, d + Math.sin(k * 2.1) * 0.3], 0.012, 0.012, 3, { top: false });
        K.mat(0x8a6444, 'rope'); K.lathe(x, hy - 1.7, d, [[0, 0], [0.2, 0.06], [0.32, 0.2], [0.34, 0.32]], 10);
        const p = W(x, hy - 1.38, d), pal = [BLOOMS.rose, BLOOMS.violet, BLOOMS.sun, BLOOMS.blush][(i / 3) % 4];
        L.clump(p[0], p[1] + 0.08, p[2], 0.42, 0.3, 0.42, { size: 0.36, flowers: pal, nf: 8, fs: 0.3, sw: 0.03 });
        for (let k = 0; k < 4; k++) {
          const a = k * 1.57 + i;
          for (let m = 0; m < 4; m++) { L.use('green').card(p[0] + Math.cos(a) * 0.38, p[1] - 0.1 - m * 0.17, p[2] + Math.sin(a) * 0.38, Math.cos(a), 0.4, Math.sin(a), 0.26 - m * 0.04, TILE.sprig, 0.9, 0.05, 0.03); }
        }
      } else if (i % 3 === 1 && i % 2) {
        iron(K, C.ironDark); K.rod([x, hy, d], [x, hy - 0.8, d], 0.015, 0.015, 3, { top: false });
        chochin(K, x, hy - 1.1, d, 1.2, 0xffc080);
      }
    }
  }

  for (let i = 0; i < bays; i++) {
    const x = -len / 2 + (i + 0.5) * bw, w = bw - 0.5, y0 = KNEE + 0.13, mid = center && Math.abs(x) < 0.1;
    const rise = Math.min(w / 2, EAVE - spring - 0.15);
    // glazing
    const cols = Math.max(3, Math.round(w / 0.62));
    pane(x - bw / 2, y0, x + bw / 2, spring, Math.round(bw / 0.62), 3);
    if (mid) {
      B.grid(24, 2, (u, v) => { const a = u * Math.PI, px = Math.cos(a) * v, py = Math.sin(a) * v; return { position: W(x + (px * w) / 2, spring + py * rise, 0.02), aUv: [px, py], aG: [1, 1, 1, 2], aN: [s, 0, c] }; });
      pane(x - bw / 2, spring, x + bw / 2, EAVE, 8, 2, 0, -0.03);
    } else pane(x - bw / 2, spring, x + bw / 2, EAVE, Math.round(bw / 0.62), 2);
    // tinted transom strip
    pane(x - w / 2, spring - 0.3, x + w / 2, spring, cols * 2, 1, 1, 0.03);
    iron(K, C.ivory);
    K.box(x, spring, 0.04, bw, 0.1, 0.12, { b: 0.02 });
    K.box(x, spring - 0.32, 0.04, w, 0.06, 0.08, { b: 0 });
    for (let k = 1; k < 3; k++) K.box(x - w / 2 + (k * w) / 3, (y0 + spring) / 2, 0.03, 0.07, spring - y0, 0.08, { b: 0 });
    // arched head with radiating bars and spandrel rings
    iron(K); K.tube(arc(x, spring, 0.06, w / 2, rise, 0, Math.PI, 16), 0.06, 6);
    for (const sd of [-1, 1]) K.box(x + (sd * w) / 2, (y0 + spring) / 2, 0.06, 0.1, spring - y0, 0.1, { b: 0 });
    if (!mid) {
      iron(K, C.ivory);
      K.tube(arc(x, spring, 0.05, w * 0.18, rise * 0.36, 0, Math.PI, 8), 0.03, 4);
      for (let k = 1; k < 6; k++) { const a = (k / 6) * Math.PI; K.rod([x + Math.cos(a) * w * 0.18, spring + Math.sin(a) * rise * 0.36, 0.05], [x + Math.cos(a) * w / 2, spring + Math.sin(a) * rise, 0.05], 0.022, 0.022, 4, { top: false }); }
    }
    iron(K);
    for (const sd of [-1, 1]) {
      const r = Math.min(0.3, (EAVE - spring) * 0.2);
      K.torus(x + sd * (w / 2 - r * 0.9), EAVE - r * 1.1, 0.06, r, 0.03, 12, 4);
      if (Q >= 0.6) scroll(K, x + sd * (w / 2 - r * 2.6), EAVE - 0.16, 0.06, 0.13, sd, sd > 0 ? 0 : Math.PI, 0.02);
    }
    gold(K); K.box(x, spring + rise, 0.08, 0.2, 0.28, 0.16, { b: 0.04 });
    // recessed panel in the brickwork
    stoneM(K, C.cream); K.box(x, 0.5, 0.21, w - 0.8, 0.05, 0.04, { b: 0 });

    // roof glazing and glazing bars
    if (roof && !(center && Math.abs(x) < 5)) {
      const lim = (t) => { const [d] = eave(t); return [Math.max(x - bw / 2, -len / 2 + d), Math.min(x + bw / 2, len / 2 - d)]; };
      B.grid(1, 6, (u, v) => {
        const [d, up] = eave(v), [a, b] = lim(v), px = a + (b - a) * u, [d2, u2] = eave(Math.min(1, v + 0.05)), [d1, u1] = eave(Math.max(0, v - 0.05));
        const nz = u2 - u1, ny = -(d2 - d1);
        return { position: W(px, EAVE + 0.35 + up, d), aUv: [px - x + bw / 2, v * 3.4], aG: [1 / 0.9, 1 / 1.15, 0.8 - v * 0.7, 0], aN: [s * nz, ny, c * nz] };
      });
      iron(K, C.ivory);
      for (let k = 1; k < 3; k++) {
        const px = x - bw / 2 + (k * bw) / 3;
        if (Math.abs(px) > len / 2 - REACH) continue;
        const pts = []; for (let m = 0; m <= 6; m++) { const [d, up] = eave(m / 6); pts.push([px, EAVE + 0.33 + up, d]); }
        K.tube(pts, 0.03, 4);
      }
    }
    // ivy climbing some columns
    if (!mid && (i * 7 + bays) % 3 === 0) {
      const px = x - bw / 2 + 0.1;
      for (let k = 0; k < cnt(14, 7); k++) {
        const t = k / cnt(14, 7), p = W(px + Math.sin(t * 8) * 0.2 + t * t * 0.8, 0.9 + t * 3.4, 0.32);
        L.use(k % 2 ? 'green' : 'cool').card(p[0], p[1], p[2], s, 0.4, c, 0.55 - t * 0.2, TILE.leaf2, 0.9, 0.05, 0.015);
        if (k % 3 === 1) L.bloom(p[0] + s * 0.1, p[1], p[2] + c * 0.1, s, 0.3, c, 0.34, BLOOMS.violet[k % 2]);
      }
    }
  }
  if (roof) {
    // purlins
    iron(K);
    for (const t of [0.5, 1]) {
      const [d, up] = eave(t), end = len / 2 - d;
      if (center) for (const sd of [-1, 1]) { const a = bw * 1.5; K.box((sd * (a + end)) / 2, EAVE + 0.3 + up, d, end - a, 0.08, 0.08, { b: 0 }); }
      else K.box(0, EAVE + 0.3 + up, d, end * 2, 0.08, 0.08, { b: 0 });
    }
  }
  K.pop();
}

/** The gabled centrepiece over Erika's bower. */
function gable(G, B) {
  const K = G.W, w = 4.2, y0 = EAVE + 0.4, h = 3.2, z = -GZ;
  const prof = (u) => { const t = Math.abs(u); return h * Math.pow(1 - t, 1.3) * (0.75 + 0.25 * Math.cos(t * 3)); };
  B.grid(20, 1, (u, v) => { const e = u * 2 - 1, y = prof(e) * v; return { position: [e * w, y0 + y, z], aUv: [e * w, y], aG: [1.4, 1.2, 1, 0], aN: [0, 0, 1] }; });
  iron(K);
  const pts = []; for (let i = 0; i <= 24; i++) { const e = (i / 24) * 2 - 1; pts.push([e * w, y0 + prof(e), z]); }
  K.tube(pts, 0.12, 6);
  gold(K); K.lathe(0, y0 + h, z, [[0.2, 0], [0.25, 0.2], [0.1, 0.4], [0.18, 0.6], [0, 1.4]], 10);
  // rose window
  const r = 1.05, cy = y0 + 1.25;
  B.grid(32, 2, (u, v) => { const a = u * TAU, px = Math.cos(a) * v, py = Math.sin(a) * v; return { position: [px * r, cy + py * r, z + 0.05], aUv: [px, Math.abs(py)], aG: [1, 1, 1, 2], aN: [0, 0, 1] }; });
  gold(K); K.torus(0, cy, z + 0.08, r, 0.08, 32, 6);
}

/** Low south wall and the entrance, cut down so the camera sees in. */
function south(G, B, door) {
  const K = G.W, z = GZ, gap = 1.7, h = 0.55;
  for (const sd of [-1, 1]) {
    const len = GX - gap, cx = sd * (gap + len / 2);
    K.mat(C.brick, 'masonry'); K.box(cx, h / 2 - 0.1, z, len, h + 0.2, 0.4, { b: 0, ao: 0.3 });
    stoneM(K, C.cream); K.box(cx, h + 0.06, z, len + 0.1, 0.12, 0.56, { b: 0.03 });
    // stubs of the cut-away ironwork
    const n = 4;
    for (let i = 0; i <= n; i++) {
      const x = sd * (gap + (i / n) * len), tall = i === 0 ? 1.5 : 1.0;
      stoneM(K, C.stone); K.box(x, 0.35, z, 0.6, 0.9, 0.6, { b: 0.04, ao: 0.3 });
      stoneM(K, C.cream); K.box(x, 0.85, z, 0.7, 0.12, 0.7, { b: 0.03 });
      if (i === 0) {
        iron(K); K.lathe(x, 0.9, z, [[0.2, 0], [0.2, 0.08], [0.12, 0.16], [0.1, tall - 0.9 + 0.3], [0.16, tall - 0.55]], 10);
        K.mat(C.glow, 'plain', S.glow); K.ball(x, tall + 0.55, z, 0.2, 0.22, 0.2, 12, 8);
        gold(K); K.lathe(x, tall + 0.72, z, [[0.12, 0], [0.05, 0.1], [0, 0.25]], 8);
      } else if (i < n) pot({ ...G, K: G.K }, x, 0.91, z, 0.9, i % 2 ? 'rose' : 'flower', i % 2 ? BLOOMS.rose : BLOOMS.sun, 0xe8e0d0);
    }
    // a low run of glazing with a rail
    B.grid(1, 1, (u, v) => ({ position: [cx - len / 2 + u * len, h + 0.12 + v * 0.35, z], aUv: [u * len, v * 0.35], aG: [1.6, 1 / 0.35, 1, 0], aN: [0, 0, 1] }));
    iron(K); K.box(cx, h + 0.5, z, len, 0.07, 0.1, { b: 0.02 });
    // doors folded open outward
    K.push(sd * (gap - 0.25), 0, z + 0.35, sd * 2.6);
    const dw = 1.4, o = -sd * dw / 2;
    iron(K);
    K.box(o, 0.4, 0, dw, 0.8, 0.08, { b: 0.02 });
    for (const e of [-1, 1]) K.box(o + e * (dw / 2 - 0.05), 1.2, 0, 0.1, 2.4, 0.1, { b: 0.02 });
    K.box(o, 2.4, 0, dw, 0.12, 0.1, { b: 0.02 }); K.box(o, 1.6, 0, dw, 0.05, 0.06, { b: 0 }); K.box(o, 1.6, 0, 0.05, 1.6, 0.06, { b: 0 });
    gold(K); K.ball(o - sd * 0.5, 1.1, 0.08, 0.05, 0.05, 0.05, 6, 4);
    const q = [[o - dw / 2, 0.8], [o + dw / 2, 0.8], [o + dw / 2, 2.4], [o - dw / 2, 2.4]].map(([a, b]) => K.world(a, b, 0).toArray());
    const ids = q.map((p, k) => B.v({ position: p, aUv: [k === 1 || k === 2 ? dw : 0, k > 1 ? 1.6 : 0], aG: [2 / dw, 2 / 1.6, 1, 0], aN: [1, 0, 0] }));
    B.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
    K.pop();
  }
  // threshold and doormat
  const F = G.F;
  stoneM(F, C.cream); F.box(0, -0.06, z + 0.3, gap * 2, 0.16, 1.4, { b: 0.03 });
  stoneM(F, C.stone); F.box(0, -0.1, z + 1.3, gap * 2 + 0.8, 0.12, 0.7, { b: 0.03 });
  const mz = door.z - 0.15;
  F.mat(0x2f6a58, 'cloth'); F.box(door.x, 0.02, mz, 2.6, 0.04, 1.2, { b: 0.01 });
  F.mat(0xe0b868, 'cloth');
  for (const e of [-1, 1]) { F.box(door.x, 0.045, mz + e * 0.48, 2.4, 0.01, 0.06, { b: 0 }); F.box(door.x + e * 1.17, 0.045, mz, 0.06, 0.01, 1.0, { b: 0 }); }
  // chevrons pointing out
  for (const o of [-0.6, 0, 0.6]) for (const e of [-1, 1]) F.rbox(door.x + o + e * 0.1, 0.046, mz, 0.3, 0.01, 0.08, 0, e * 0.7, 0, { b: 0 });
}

function outside(G) {
  const { rnd, R } = G;
  const kinds = ['tree', 'blossom', 'tree', 'maple', 'tree', 'blossom'];
  let i = 0;
  const tree = (x, z, s) => { const k = kinds[i++ % kinds.length]; G.plant(k, x + rnd(-1, 1), -0.12, z + rnd(-1, 1), s * rnd(0.85, 1.1), k === 'tree' ? i % 2 : 0); };
  for (let z = -24; z <= 26; z += 7.5) for (const sd of [-1, 1]) { tree(sd * 22, z + (sd > 0 ? 3 : 0), 0.95); if (Q > 1.1) tree(sd * 30, z + 2, 1.2); }
  for (let x = -16; x <= 16; x += 6.4) { tree(x, -29 - (Math.abs(x) < 5 ? 3 : 0), 1.05); if (Q >= 0.6 && i % 2) tree(x + 3, -37, 1.3); }
  for (const sd of [-1, 1]) tree(sd * 24, 32, 1);
  // shrubs and flowers along the foot of the walls
  const step = 2.2 / Math.max(0.6, Q);
  const edge = (x, z, k) => {
    if (k % 3 === 0) G.plant('bush', x, -0.12, z, rnd(0.7, 1.0), k % 2);
    else G.plant('flowers', x, -0.12, z, 1.1, undefined, [2, 1, 4, 0, 5][Math.floor(k / 4) % 5]);
  };
  let k = 0;
  for (let z = -HZ; z < HZ; z += step) for (const sd of [-1, 1]) edge(sd * (GX + 0.75), z + rnd(-0.3, 0.3), k++);
  for (let x = -HX; x < HX; x += step) { edge(x, -GZ - 0.75, k++); if (Math.abs(x) > 4) edge(x, GZ + 0.8, k++); }
  // clipped outer hedge
  for (let z = -26; z < 28; z += 3.2 / Math.max(0.6, Q)) for (const sd of [-1, 1]) if (R() < 0.8) G.plant('bush', sd * 19.2, -0.12, z, rnd(0.9, 1.3), 1);
}

export function buildShell(G, door) {
  const B = new Buf({ position: 3, aUv: 2, aG: 4, aN: 3 });
  wall(G, B, 0, -GZ, 0, GX * 2, 7, { center: true });
  wall(G, B, -GX, 0, HP, GZ * 2, 11);
  wall(G, B, GX, 0, -HP, GZ * 2, 11);
  gable(G, B);
  south(G, B, door);
  outside(G);
  return glassMesh(B);
}
