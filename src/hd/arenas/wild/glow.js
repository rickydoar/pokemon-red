import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core.js';
import { toon } from '../../shared.js';
import { SolidGeo, surface, V, UP, TAU, lin, mixc, mulc } from './kit.js';

// Bioluminescent flora. aW: x glow, y spots, z phase, w sway. uv: around, along the cap.
export function glowMaterial() {
  return toon({
    vertexColors: true, key: 'wild-glow', ramp: 0, soft: 0.3, rim: 0.2, trans: 0.3, amb: 1.2, side: THREE.DoubleSide,
    vhead: 'attribute vec4 aW; varying vec4 vW; varying vec2 vU; varying vec3 vN;',
    vert: `vW=aW; vU=uv; vN=normal; float ph=aW.z*6.283; transformed.xz += vec2(sin(uTime*1.3+ph), cos(uTime*1.1+ph*1.7))*aW.w;`,
    fhead: 'varying vec4 vW; varying vec2 vU; varying vec3 vN;',
    frag: `
      float spot = 0.;
      if (vW.y > .01) {
        vec2 g = vec2(vU.x*9., vU.y*4.); g.x += mod(floor(g.y),2.)*.5;
        vec2 id = floor(g); id.x = mod(id.x, 9.);
        float h = hdHash(id+floor(vW.z*50.));
        vec2 o = fract(g)-.5 + (vec2(h, fract(h*7.3))-.5)*.3;
        spot = (1.-smoothstep(.16,.22,length(o)/(.6+h*.7)))*step(.3,h)*vW.y;
      }
      vec3 base = diffuseColor.rgb;
      diffuseColor.rgb = mix(base, vec3(.8,1.,1.), spot*.6)*.8;`,
    outc: `
      float pulse = .82+.18*sin(uTime*1.4 + vW.z*6.283);
      vec3 Vd = normalize(cameraPosition-vHdW);
      float fr = 1.-abs(dot(normalize(vN),Vd));
      float gill = vW.y < -.5 ? .65+.5*smoothstep(.2,.8,abs(fract(vU.x*36.)-.5)*2.) : 1.;
      outgoingLight += base*vW.x*pulse*gill*(.8+.6*fr*fr) + mix(base,vec3(1.),.5)*spot*1.6*pulse;`,
  });
}

/** A mushroom rooted at `p`, leaning along `lean`. Returns the cap center. */
export function mushroom(G, R, p, { h = 1, r = 0.5, col = 0x30e0d0, col2 = 0x2a70d0, glow = 1.2, lean = V(), bell = 0.6, seg = 14, spots = 1, sway = 0.02 } = {}) {
  const ph = R(), c1 = lin(col), c2 = lin(col2), stem = mixc(lin(0xd8e8e0), c1, 0.25);
  const top = p.clone().add(V(lean.x, h, lean.z));
  const ax = V(lean.x * 0.8, h, lean.z * 0.8).normalize();
  const u1 = V(1, 0, 0.01).cross(ax).normalize(), u2 = ax.clone().cross(u1);
  const sw = (t) => sway * t * t;
  const sr = Math.max(r * 0.16, h * 0.05);
  const spine = (t) => p.clone().add(V(lean.x * t * t * 1.0 + lean.x * 0.3 * Math.sin(t * 3.14), h * t - 0.15 * (1 - t) * h, lean.z * t * t + lean.z * 0.3 * Math.sin(t * 3.14)));
  const ss = Math.max(6, seg >> 1);
  surface(G, ss, 5, (u, v) => { const a = u * TAU, rr = sr * (1 + 0.6 * smooth(0.4, 0, v) - 0.2 * v); return spine(v).add(V(Math.cos(a) * rr, 0, Math.sin(a) * rr)); },
    (q, n, u, v) => [mulc(stem, lerp(0.5, 1, v)), [glow * 0.35 * v * v + 0.04, 0, ph, sw(v)], [u, v]], { wrap: true });
  const capH = r * bell;
  const ring = (u, rr, y) => { const a = u * TAU, wob = 1 + 0.05 * Math.sin(a * 5 + ph * 9); return top.clone().addScaledVector(u1, Math.cos(a) * rr * wob).addScaledVector(u2, Math.sin(a) * rr * wob).addScaledVector(ax, y + Math.sin(a * 4 + ph * 5) * r * 0.03 * (rr / r)); };
  // dome from rim to apex
  const rows = seg > 16 ? 9 : 5;
  surface(G, seg, rows, (u, v) => { const a = v * 1.5708; const rr = r * Math.pow(Math.max(Math.cos(a), 0), 0.85 + bell * 0.3); return ring(u, Math.max(rr, 0.001), capH * Math.sin(a) - r * 0.06 * (1 - smooth(0, 0.2, v))); },
    (q, n, u, v) => [mixc(c1, c2, smooth(0.1, 0.9, v)), [glow * lerp(1.3, 0.45, smooth(0, 0.8, v)), spots * smooth(0.05, 0.2, v), ph, sw(1)], [u, v]], { wrap: true, flip: true });
  // gills
  surface(G, seg, 2, (u, v) => ring(u, lerp(sr * 0.8, r, v), lerp(capH * 0.3, -r * 0.06, v)),
    (q, n, u, v) => [mixc(c1, [1, 1, 1], 0.25), [glow * 1.5, -1, ph, sw(1)], [u, v]], { wrap: true, flip: true });
  return top.clone().addScaledVector(ax, capH * 0.4);
}

/** Shelf fungus on a trunk, facing `dir`. */
export function shelf(G, R, p, dir, r, col, glow = 1.1) {
  const ph = R(), c = lin(col), side = dir.clone().cross(UP).normalize();
  const pt = (u, v, under) => { const a = (u - 0.5) * 3.0, rr = r * v * (1 + 0.08 * Math.sin(a * 6 + ph * 8)); return p.clone().addScaledVector(dir, Math.cos(a) * rr - r * 0.15).addScaledVector(side, Math.sin(a) * rr * 1.2).add(V(0, under ? -r * 0.18 * (1 - v) : r * 0.22 * (1 - v * v), 0)); };
  surface(G, 10, 3, (u, v) => pt(u, Math.max(v, 0.02), false), (q, n, u, v) => [mulc(c, lerp(0.5, 1, v)), [glow * lerp(0.3, 1.4, v), 0, ph, 0], [u, v]], { flip: true });
  surface(G, 10, 2, (u, v) => pt(u, Math.max(v, 0.02), true), (q, n, u, v) => [c, [glow * 1.3, -1, ph, 0], [u * 0.5, v]]);
}

/** Hanging lantern pod on a thread. */
export function pod(G, R, top, len, r, col, glow = 2.2) {
  const ph = R(), c = lin(col), end = top.clone().add(V(0, -len, 0)), sway = Math.min(0.5, len * 0.07);
  for (const s of [V(0.012, 0, 0), V(0, 0, 0.012)]) {
    const n = V(0, 0, 1), k = mixc([0.1, 0.2, 0.1], c, 0.3);
    const i = G.v(top.clone().sub(s), n, 0, 0, k, [0.3, 0, ph, 0]); G.v(top.clone().add(s), n, 0, 0, k, [0.3, 0, ph, 0]);
    G.v(end.clone().add(s), n, 0, 0, k, [0.6, 0, ph, sway]); G.v(end.clone().sub(s), n, 0, 0, k, [0.6, 0, ph, sway]);
    G.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  surface(G, 10, 6, (u, v) => { const a = u * TAU, t = 0.02 + v * 0.96, rr = r * Math.sin(Math.PI * t) * (1.25 - 0.6 * t); return end.clone().add(V(Math.cos(a) * rr, -r * 2.6 * (1 - v), Math.sin(a) * rr)); },
    (q, n, u, v) => [c, [glow * lerp(1.3, 0.6, v), 0, ph, sway], [u, v]], { wrap: true });
  return end.add(V(0, -r * 1.4, 0));
}

/** Small glowing bulb on a curved stalk. */
export function bulb(G, R, p, h, col, glow = 2) {
  const ph = R(), c = lin(col), a0 = R() * TAU, off = V(Math.cos(a0), 0, Math.sin(a0)).multiplyScalar(h * 0.35);
  const at = (t) => p.clone().addScaledVector(off, t * t).add(V(0, h * t - 0.05, 0));
  const s = V(-off.z, 0, off.x).normalize().multiplyScalar(0.018);
  let prev = -1;
  for (let k = 0; k <= 3; k++) { const t = k / 3, q = at(t), w = [0.15 * t, 0, ph, 0.06 * t * t]; const i = G.v(q.clone().sub(s), UP, 0, 0, [0.08, 0.25, 0.1], w); G.v(q.clone().add(s), UP, 0, 0, [0.08, 0.25, 0.1], w); if (prev >= 0) G.i.push(prev, prev + 1, i + 1, prev, i + 1, i); prev = i; }
  const e = at(1), r = 0.045 + h * 0.05;
  surface(G, 6, 4, (u, v) => { const a = u * TAU, t = 0.05 + v * 0.9, rr = r * Math.sin(Math.PI * t); return e.clone().add(V(Math.cos(a) * rr, (v - 0.5) * r * 2.6, Math.sin(a) * rr)); }, () => [c, [glow, 0, ph, 0.06], [0, 0]], { wrap: true });
  return e;
}
