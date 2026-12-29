import * as THREE from 'three';
import { lerp, smooth } from '../../../core.js';
import { toon } from '../../shared.js';
import { surface, V, UP, TAU, lin, mixc, mulc } from './kit.js';

// Bioluminescent flora. aW: x glow, y style (>0 spots, -1 gills, -2 ribs), z phase, w sway. uv: around, along.
export function glowMaterial() {
  return toon({
    vertexColors: true, key: 'wild-glow', ramp: 0, soft: 0.3, rim: 0.18, trans: 0.3, amb: 1.2, side: THREE.DoubleSide, keepNormal: true,
    vhead: 'attribute vec4 aW; varying vec4 vW; varying vec2 vU; varying vec3 vN;',
    vert: 'vW=aW; vU=uv; vN=normal; float ph=aW.z*6.283; transformed.xz += vec2(sin(uTime*1.3+ph), cos(uTime*1.1+ph*1.7))*aW.w;',
    fhead: 'varying vec4 vW; varying vec2 vU; varying vec3 vN;',
    frag: `
      float spot = 0.;
      if (vW.y > .01) {
        float row = floor(vU.y*3.5), cnt = 11.-row*3.;
        vec2 g = vec2(vU.x*cnt + row*.37, vU.y*3.5);
        vec2 id = vec2(mod(floor(g.x), cnt), row);
        float h = hdHash(id+floor(vW.z*50.));
        vec2 o = fract(g)-.5 + (vec2(h, fract(h*7.3))-.5)*.3;
        float rr = .1+.12*fract(h*3.1);
        spot = (1.-smoothstep(rr-.05,rr,length(o)))*step(.35,h)*vW.y;
      }
      vec3 base = diffuseColor.rgb;
      diffuseColor.rgb = mix(base, vec3(.85,1.,1.), spot*.6)*.75;`,
    outc: `
      float pulse = .85+.15*sin(uTime*1.4 + vW.z*6.283);
      vec3 Vd = normalize(cameraPosition-vHdW);
      float fr = 1.-abs(dot(normalize(vN),Vd));
      float pat = 1.;
      if (vW.y < -1.5) pat = .7+.5*smoothstep(.3,.9,abs(fract(vU.x*10.)-.5)*2.);
      else if (vW.y < -.5) pat = .6+.6*smoothstep(.2,.8,abs(fract(vU.x*40.)-.5)*2.);
      outgoingLight += base*vW.x*pulse*pat*(.8+.5*fr*fr) + mix(base,vec3(1.),.45)*spot*1.1*pulse;`,
  });
}

// Cap profiles: t 0 rim .. 1 apex -> [radius, height] in cap radii.
const CAPS = {
  dome: (t) => { const a = t * 1.5708; return [Math.cos(a), 0.62 * Math.sin(a) ** 0.9]; },
  bell: (t) => { const a = t * 1.5708; return [Math.max(Math.cos(a), 0) ** 1.3 * (1 + 0.18 * (1 - t) ** 3), 1.05 * t ** 0.85]; },
  flat: (t) => { const a = t * 1.5708; return [Math.max(Math.cos(a), 0) ** 0.8, 0.42 * Math.sin(a) + 0.1 * smooth(0.6, 1, t)]; },
};

/** A mushroom rooted at `p`, leaning along `lean`. Returns the cap center. */
export function mushroom(G, R, p, { h = 1, r = 0.5, col = 0x30e0d0, col2 = 0x2a70d0, glow = 1, lean = V(), cap = 'dome', seg = 14, spots = 1, sway = 0.02, skirt = false } = {}) {
  const ph = R(), c1 = lin(col), c2 = lin(col2), stem = mixc(lin(0xdcecf0), c1, 0.2), prof = CAPS[cap];
  const top = p.clone().add(V(lean.x, h, lean.z));
  const ax = V(lean.x * 0.9, h, lean.z * 0.9).normalize();
  const u1 = V(1, 0, 0.01).cross(ax).normalize(), u2 = ax.clone().cross(u1);
  const sw = (t) => sway * t * t;
  const sr = Math.max(r * 0.15, h * 0.045), bend = V(-lean.z, 0, lean.x).multiplyScalar((R() - 0.5) * 0.6);
  const spine = (t) => p.clone().add(V(lean.x * t * t, h * t - 0.12 * (1 - t) * h, lean.z * t * t)).addScaledVector(bend, Math.sin(t * 3.14));
  const hi = seg > 16;
  surface(G, Math.max(6, seg >> 1), hi ? 8 : 4, (u, v) => { const a = u * TAU, rr = sr * (1 + 0.7 * smooth(0.35, 0, v) - 0.2 * v); return spine(v).add(V(Math.cos(a) * rr, 0, Math.sin(a) * rr)); },
    (q, n, u, v) => [mixc(mulc(stem, lerp(0.45, 1, smooth(0, 0.6, v))), c1, v * v * 0.5), [glow * 0.28 * v * v * v + 0.04, 0, ph, sw(v)], [u, v]], { wrap: true, inside: (u, v) => spine(v) });
  const ring = (u, rr, y) => { const a = u * TAU, k = rr / r, wob = 1 + 0.05 * Math.sin(a * 5 + ph * 9) * k; return top.clone().addScaledVector(u1, Math.cos(a) * rr * wob).addScaledVector(u2, Math.sin(a) * rr * wob).addScaledVector(ax, y + Math.sin(a * 4 + ph * 5) * r * 0.035 * k); };
  const capH = prof(1)[1] * r, under = top.clone().addScaledVector(ax, -r * 0.5);
  // gills, rolled lip, then the dome
  surface(G, seg, 2, (u, v) => ring(u, lerp(sr * 0.8, r * prof(0)[0] * 0.97, v), lerp(Math.min(capH * 0.25, r * 0.08), -r * 0.05, v)),
    (q, n, u, v) => [mixc(c1, [1, 1, 1], 0.2), [glow * lerp(1.1, 1.5, v), -1, ph, sw(1)], [u, v]], { wrap: true, inside: top.clone().addScaledVector(ax, r * 2) });
  surface(G, seg, hi ? 10 : 5, (u, v) => { const t = Math.max(0, (v - 0.1) / 0.9), [pr, py] = prof(t); const lip = v < 0.1 ? 0.97 : 1; return ring(u, Math.max(pr * r * lip, 0.002), py * r - (v < 0.1 ? r * 0.05 : 0)); },
    (q, n, u, v) => [mixc(c1, c2, smooth(0.05, 0.7, v)), [glow * lerp(1.25, 0.4, smooth(0, 0.6, v)), spots * smooth(0.12, 0.25, v), ph, sw(1)], [u, v]], { wrap: true, inside: under });
  if (skirt) {
    const c = spine(0.72);
    surface(G, 14, 2, (u, v) => { const a = u * TAU, rr = sr * lerp(2.1, 0.9, v) * (1 + 0.1 * Math.sin(a * 7)); return c.clone().add(V(Math.cos(a) * rr, -sr * 1.3 * (1 - v), Math.sin(a) * rr)); },
      (q, n, u, v) => [mixc(c1, stem, v), [glow * lerp(0.7, 0.2, v), 0, ph, sw(0.72)], [u, v]], { wrap: true, inside: c });
  }
  return top.clone().addScaledVector(ax, capH * 0.4);
}

/** Shelf fungus on a trunk, facing `dir`. */
export function shelf(G, R, p, dir, r, col, glow = 0.9) {
  const ph = R(), c = lin(col), dark = mulc(c, 0.35), side = dir.clone().cross(UP).normalize();
  const pt = (u, v, under) => { const a = (u - 0.5) * 3.1, rr = r * v * (1 + 0.1 * Math.sin(a * 5 + ph * 8)); return p.clone().addScaledVector(dir, Math.cos(a) * rr - r * 0.3).addScaledVector(side, Math.sin(a) * rr * 1.25).add(V(0, (under ? -r * 0.45 * (1 - v) : r * 0.55 * (1 - v * v)) - r * 0.35 * v * v, 0)); };
  surface(G, 12, 4, (u, v) => pt(u, Math.max(v, 0.02), false), (q, n, u, v) => [mixc(dark, c, smooth(0.4, 1, v)), [glow * lerp(0.15, 0.9, v ** 2), 0, ph, 0], [u, v]], { inside: p.clone().add(V(0, -r, 0)) });
  surface(G, 12, 2, (u, v) => pt(u, Math.max(v, 0.02), true), (q, n, u, v) => [c, [glow * 1.1, -1, ph, 0], [u * 0.5, v]], { inside: p.clone().add(V(0, r, 0)) });
}

function bead(G, c, r, len, col, glow, ph, sway, sides = 6) {
  surface(G, sides, 4, (u, v) => { const a = u * TAU, t = 0.04 + v * 0.92, rr = r * Math.sin(Math.PI * t) * (1.2 - 0.5 * t); return c.clone().add(V(Math.cos(a) * rr, (v - 0.5) * len, Math.sin(a) * rr)); },
    (q, n, u, v) => [col, [glow * lerp(1.2, 0.7, v), 0, ph, sway], [u, v]], { wrap: true, inside: c });
}
function thread(G, pts, w, col, ph, sway, glow = 0.2) {
  for (const s of [V(w, 0, 0), V(0, 0, w)]) {
    let prev = -1;
    pts.forEach((q, k) => { const t = k / (pts.length - 1), a = [glow * t, 0, ph, sway * t]; const i = G.v(q.clone().sub(s), UP, 0, 0, col, a); G.v(q.clone().add(s), UP, 0, 0, col, a); if (prev >= 0) G.i.push(prev, prev + 1, i + 1, prev, i + 1, i); prev = i; });
  }
}

/** A lantern blossom hanging from a short vine. Returns its center. */
export function lanternBud(G, R, top, len, r, col, glow = 1.7) {
  const ph = R(), c = lin(col), sway = Math.min(0.2, len * 0.08), stem = [0.07, 0.16, 0.08];
  const end = top.clone().add(V(0, -len, 0));
  thread(G, [top, top.clone().lerp(end, 0.5).add(V(0.06, 0, 0)), end], 0.018, mulc(stem, 0.6), ph, sway, 0.15);
  const ctr = end.clone().add(V(0, -r * 1.2, 0));
  surface(G, 10, 6, (u, v) => { const a = u * TAU, t = 0.03 + v * 0.94, rr = r * Math.sin(Math.PI * t ** 0.8) * (1 + 0.08 * Math.cos(a * 5)); return end.clone().add(V(Math.cos(a) * rr, -r * 2.5 * (1 - v), Math.sin(a) * rr)); },
    (q, n, u, v) => [c, [glow * lerp(1.25, 0.6, v), -2, ph, sway], [u, v]], { wrap: true, inside: ctr });
  surface(G, 10, 2, (u, v) => { const a = u * TAU, rr = r * lerp(0.85, 0.1, v) * (1 + 0.2 * Math.cos(a * 5) * (1 - v)); return end.clone().add(V(Math.cos(a) * rr, -r * 0.7 * (1 - v), Math.sin(a) * rr)); },
    () => [stem, [0.1, 0, ph, sway], [0, 0]], { wrap: true, inside: ctr });
  return ctr;
}

/** Small glowing bud on a curved stalk. */
export function bulb(G, R, p, h, col, glow = 1.6) {
  const ph = R(), c = lin(col), a0 = R() * TAU, off = V(Math.cos(a0), 0, Math.sin(a0)).multiplyScalar(h * 0.4);
  const at = (t) => p.clone().addScaledVector(off, t * t).add(V(0, h * Math.sin(t * 1.9) - 0.05, 0));
  thread(G, [0, 0.35, 0.7, 1].map(at), 0.014, [0.08, 0.24, 0.12], ph, 0.05, 0.2);
  const e = at(1), r = 0.045 + h * 0.05;
  bead(G, e.clone().add(V(0, -r, 0)), r, r * 2.8, c, glow, ph, 0.05);
  return e;
}
