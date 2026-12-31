import * as THREE from 'three';
import { smooth, clamp } from '../../../../../core.js';
import { toon } from '../../../../../hd/shared.js';
import { shapeSet, curve } from '../../../../geo.js';
import { INDIGO, BADGE_LIST, QK } from './kit.js';

// Dressed marble paving laid over the table. One shader draws the avenue, the plaza mosaic,
// the forecourt and the garden walks, so every court meets its neighbour cleanly.

const glc = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(3)},${(c.g * k).toFixed(3)},${(c.b * k).toFixed(3)})`; };
const f = (v) => v.toFixed(3);

/** Plan of the paved courts, derived from the layout. */
export function pavePlan(D) {
  const [px, pz, pr] = INDIGO.plaza, L = INDIGO.league, front = L.z + L.d / 2;
  const gate = Object.values(D.portals).find((p) => !p.door) || { x: 0, z: 69 };
  const look = D.trails.find((t) => t.kind === 'spur'), walk = D.trails.find((t) => t.kind === 'loop');
  const le = look ? look.pts[look.pts.length - 1] : [-50, 12, 6];
  const plan = {
    plaza: [px, pz, pr + 2.5],
    avenue: 11.2, south: gate.z + 3.6,
    court: [gate.x, gate.z - 15, 9.6],
    fore: [L.x, front + 6, 27, 7.5],
    cross: [px, INDIGO.center.z + 0.5, 28, 4.6],
    look: [le[0], le[1], (le[2] || 6) + 0.6],
    ponds: INDIGO.ponds,
    walks: [],
  };
  const shapes = [
    { disc: plan.plaza },
    { rect: [px, (plan.south + front) / 2, plan.avenue, (plan.south - front) / 2 + 1] },
    { disc: plan.court },
    { rect: [...plan.fore, 0, 3] },
    { rect: [...plan.cross, 0, 2] },
    { disc: [INDIGO.stall.x - 1, INDIGO.stall.z, 6.5] },
    { disc: plan.look },
    ...plan.ponds.map(([x, z, rx, rz]) => ({ oval: [x, z, rx + 3.2, rz + 3.2] })),
  ];
  plan.stall = [INDIGO.stall.x - 1, INDIGO.stall.z, 6.5];
  const formal = shapeSet(shapes, 20);
  plan.formal = (x, z) => formal.d(x, z, 20);
  // garden walks
  for (const [x, z] of plan.ponds) {
    const s = Math.sign(x) || 1;
    plan.walks.push({ pts: [[px + s * 10, z + 0.5], [x - s * 8, z]], w: 1.9 });
    plan.walks.push({ pts: [[x - s * 3, z - 6], [x - s * 7, z - 13], [px + s * 14, pz + 14]], w: 1.6 });
  }
  if (walk) plan.walks.push({ pts: [[6, walk.raw[0][1] + 1], ...walk.raw.map((p) => [p[0], p[1]]), [INDIGO.stall.x - 4, INDIGO.stall.z - 5]], w: 1.5 });
  if (look) plan.walks.push({ pts: [[look.raw[0][0] + 5, look.raw[0][1] + 1.5], ...look.raw.map((p) => [p[0], p[1]])], w: 1.5 });
  for (const w of plan.walks) w.line = curve(w.pts, w.w);
  const walks = shapeSet(plan.walks.map((w) => ({ path: w.line, w: w.w, sharp: true })), 10);
  plan.walk = (x, z) => walks.d(x, z, 10);
  plan.d = (x, z) => Math.min(plan.formal(x, z), plan.walk(x, z));
  return plan;
}

function material(plan) {
  const [px, pz, pr] = plan.plaza, [cx, cz, cr] = plan.court, [lx, lz, lr] = plan.look;
  const front = INDIGO.league.z + INDIGO.league.d / 2;
  const rows = [...new Set(INDIGO.plinths.map((p) => p[1]))];
  const plx = Math.abs(INDIGO.plinths[0][0]);
  const gems = BADGE_LIST.map((b) => glc(b.col, 0.8));
  const pond = plan.ponds.map(([x, z, rx, rz]) => `vec4(${f(x)},${f(z)},${f(rx)},${f(rz)})`).join(',');
  return toon({
    key: 'indigo-paving', soft: 0.22, ramp: 0.0, amb: 1.1, shade: 0xf0ecff,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vhead: 'attribute vec4 aW; varying vec4 vW;', vert: 'vW = aW;',
    fhead: /* glsl */`
      varying vec4 vW;
      float aa;
      float fill(float d){ return 1.-smoothstep(-aa, aa, d); }
      float band(float d, float w){ return fill(abs(d)-w); }
      float sdBox(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
      float sdOval(vec2 p, vec2 r){ float k = length(p/r); return (k-1.)*length(p)/max(k,1e-3); }
      // x: hash, y: distance to the joint
      vec2 slabs(vec2 q, vec2 sz){
        vec2 g = q/sz; g.x += mod(floor(g.y),2.)*.5;
        vec2 id = floor(g), e = (.5-abs(fract(g)-.5))*sz;
        return vec2(hdHash(id+7.1), min(e.x,e.y));
      }
      vec2 radial(float r, float a, float cw, float len){
        float row = floor(r/cw), n = max(6., floor(6.2832*(row+.5)*cw/len));
        float g = (a/6.2832+.5)*n + mod(row,2.)*.5;
        return vec2(hdHash(vec2(mod(floor(g),n), row)+3.3), min((.5-abs(fract(g)-.5))*6.2832*r/n, (.5-abs(fract(r/cw)-.5))*cw));
      }
      // compass star: x coverage distance, y half
      vec2 star(float r, float a, float n, float R, float w){
        float k = a/6.2832*n, t = (fract(k+.5)-.5)*6.2832/n;
        float u = r*cos(t), v = abs(r*sin(t));
        return vec2((v - w*(1.-u/R))*.9, step(0.,t));
      }
      vec3 gemCol(float i){ ${gems.map((g, i) => `if (i < ${i}.5) return ${g};`).join(' ')} return ${gems[0]}; }
    `,
    frag: /* glsl */`
      vec2 p = vHdW.xz;
      aa = clamp(length(fwidth(p))*.7, .004, .25);
      vec4 nz = texture2D(uNoise, p*.06), nf = texture2D(uNoise, p*.31);
      vec3 ivory = ${glc(0xe4d8c4)}, warm = ${glc(0xcbbba6)}, pale = ${glc(0xf0e8da)}, grey = ${glc(0xa8a2b0)};
      vec3 ind = ${glc(0x5e5a9c)}, ind2 = ${glc(0x9690c0)}, deep = ${glc(0x4a4684)}, gld = ${glc(0xd4aa5c)}, lav = ${glc(0xc4bcd4)};
      vec3 col; float joint = 0., inlay = 0., shine = 0.;
      #define INL(m, cc) { float mm = (m); col = mix(col, cc, mm); inlay = max(inlay, mm); }
      #define GLD(m) { float mm = (m); col = mix(col, gld, mm); inlay = max(inlay, mm); shine = max(shine, mm); }

      vec2 q = p - vec2(${f(px)}, ${f(pz)});
      float r = length(q), a = atan(q.x, -q.y+1e-5);
      float dPlaza = r - ${f(pr)};
      float dAve = max(abs(q.x) - ${f(plan.avenue)}, max(p.y - ${f(plan.south)}, ${f(front - 2)} - p.y));
      vec2 cq = p - vec2(${f(cx)}, ${f(cz)}); float cR = length(cq), dCourt = cR - ${f(cr)};
      vec2 fq = p - vec2(${f(plan.fore[0])}, ${f(plan.fore[1])}); float dFore = sdBox(fq, vec2(${f(plan.fore[2])}, ${f(plan.fore[3])}), 3.);
      vec2 xq = p - vec2(${f(plan.cross[0])}, ${f(plan.cross[1])}); float dCross = sdBox(xq, vec2(${f(plan.cross[2])}, ${f(plan.cross[3])}), 2.);
      float dStall = length(p - vec2(${f(plan.stall[0])}, ${f(plan.stall[1])})) - ${f(plan.stall[2])};
      vec2 lq = p - vec2(${f(lx)}, ${f(lz)}); float lR = length(lq), dLook = lR - ${f(lr)};
      vec4 ponds[2] = vec4[2](${pond});
      float dPond = 1e3; vec2 pq = vec2(0.); vec2 pr2 = vec2(1.);
      for (int i=0;i<2;i++){ vec2 o = p-ponds[i].xy; float d = sdOval(o, ponds[i].zw+3.2); if (d<dPond){ dPond=d; pq=o; pr2=ponds[i].zw; } }
      float sd = min(min(min(dPlaza,dAve),min(dCourt,dFore)), min(min(dCross,dStall),min(dLook,dPond)));

      if (vW.w > .5) {
        // garden walk of irregular flags
        if (sd < -.05) discard;
        vec2 w = vW.xy + (nf.rg-.5)*.12;
        vec2 s = slabs(w, vec2(.75,.62));
        float edge = vW.z - abs(vW.y);
        if (edge < 0. || (edge < .3 && s.x < .35)) discard;
        col = mix(${glc(0xd2c4ae)}, ${glc(0xb4a898)}, s.x);
        joint = s.y;
        col = mix(col, ${glc(0x8a8a70)}, smoothstep(.5,.0,edge)*.25);
      } else {
        if (sd > 0.) discard;
        vec2 s;
        if (dPlaza < 0.) s = radial(r, a, 1.0, 1.5);
        else if (dLook < 0.) s = radial(lR, atan(lq.y,lq.x), .8, 1.2);
        else if (dAve < 0. || dFore < 0.) s = slabs(p, vec2(1.6,1.0));
        else if (dPond < 0.) s = radial(length(pq*vec2(1.,pr2.x/pr2.y)), atan(pq.y,pq.x), .8, 1.2);
        else s = slabs(p.yx, vec2(1.4,.9));
        col = mix(ivory, warm, s.x*.8);
        col = mix(col, pale, step(.86, fract(s.x*7.31))*.7);
        joint = s.y;

        // outer kerb and an indigo border
        float inner = -sd;
        INL(fill(abs(inner-1.0)-.16)*.8, ind);
        GLD(band(inner-1.26,.04));
        col = mix(col, grey*(.9+.15*s.x), fill(inner-.6));

        if (dPlaza < 0.) {
          // ---- plaza mosaic ----
          float R = ${f(pr)};
          // outer ring of chevrons
          float ring = band(r-(R-3.2), .55);
          float ch = abs(fract(a/6.2832*96.)-.5)*1.1 + abs(r-(R-3.2));
          INL(ring, mix(ind, mix(pale,lav,.5), smoothstep(.42,.46,ch)));
          GLD(band(r-(R-2.55),.05)); GLD(band(r-(R-3.85),.05));
          // spokes
          float sp = (fract(a/6.2832*16.+.5)-.5)*6.2832/16.*r;
          INL(fill(abs(sp)-.1)*step(11.,r)*step(r,R-4.)*.45, ind2);
          // eight badge roundels
          float gi = floor(a/6.2832*8.+.5), ga = gi/8.*6.2832;
          vec2 gc = vec2(sin(ga), -cos(ga))*13.2;
          float gd = length(q-gc);
          INL(fill(gd-1.05)*.9, deep);
          INL(fill(gd-.72)*.85, gemCol(mod(gi+8.,8.)));
          { vec2 gq = q-gc; vec2 gs = star(gd, atan(gq.x,gq.y), 4., .6, .2); INL(fill(gs.x)*.7, pale); }
          GLD(band(gd-1.05,.07));
          GLD(band(r-13.2,.04)*step(1.1,gd));
          // great star
          { vec2 ms = radial(r, a, .7, .9); INL(fill(r-10.6), mix(deep, ind, ms.x*.7)); }
          GLD(band(r-10.6,.16)); GLD(band(r-10.1,.05));
          vec2 s2 = star(r, a+.3927, 8., 7.6, 1.5);
          INL(fill(s2.x), mix(ind, ind2, s2.y));
          vec2 s1 = star(r, a, 8., 9.8, 1.9);
          INL(fill(s1.x), mix(pale, gld*1.05, s1.y));
          // ball emblem
          INL(fill(r-3.6), ${glc(0x2a2a40)});
          GLD(band(r-3.6,.14));
          float half_ = fill(r-3.2)*step(.22, abs(q.y));
          INL(half_, q.y < 0. ? ${glc(0xc8483e)} : pale);
          INL(fill(r-1.25), ${glc(0x2a2a40)});
          GLD(band(r-1.25,.08));
          INL(fill(r-.8), pale);
        } else if (dLook < 0.) {
          float la = atan(lq.x, -lq.y);
          INL(fill(lR-3.6)*.9, ind); GLD(band(lR-3.6,.1));
          vec2 s1 = star(lR, la, 8., 3.4, .7); vec2 s2 = star(lR, la+.3927, 8., 2.3, .5);
          INL(fill(s2.x), ind2); INL(fill(s1.x), mix(pale, gld, s1.y));
        } else if (dAve < 0. || dFore < 0.) {
          float ax = abs(q.x);
          if (dFore < 0. && ax > ${f(plan.avenue)}) {
            // forecourt lattice
            vec2 g = abs(fract(vec2(p.x+p.y, p.x-p.y)/5.)-.5);
            INL(fill((.5-max(g.x,g.y))*3.5-.12)*.55, ind2);
          }
          // processional runner
          float on = step(p.y, ${f(cz)});
          float run = fill(ax-2.7)*on;
          vec2 rs = slabs(vec2(p.x, p.y), vec2(1.35,.9));
          INL(run*.9, mix(deep, ind, .3+rs.x*.6));
          inlay = run*.45;
          GLD(band(ax-2.8,.08)*on); GLD(band(ax-2.4,.035)*run);
          INL(band(ax-3.3,.28)*.7, grey);
          if (on < .5) { INL(band(ax-2.6,.25)*.8, ind); GLD(band(ax-2.2,.05)); }
          INL(band(ax-6.6,.12)*.5, ind2);
          // chevrons pointing north
          float cv = fract((p.y - ax*.7)/3.5)-.5;
          INL(fill(abs(cv)*3.5-.12)*step(ax,2.)*run*.4, ind2);
          // cross bands and medallions between each pair of plinths
          ${rows.map((z, i) => `{
            float dz = p.y - ${f(z)};
            INL(band(dz,.22)*step(3.6,ax)*step(ax,${f(plx)})*.75, ind);
            GLD(band(abs(dz)-.32,.035)*step(3.6,ax)*step(ax,${f(plx)}));
            vec2 m = vec2(q.x, dz); float mr = length(m);
            INL(fill(mr-1.8), deep); GLD(band(mr-1.8,.08));
            vec2 st = star(mr, atan(m.x,m.y), 8., 1.65, .42);
            INL(fill(st.x), mix(pale, gld, st.y));
            float pd = length(vec2(ax-${f(plx)}, dz));
            INL(band(pd-2.3,.16)*.7, q.x < 0. ? ${gems[i * 2] || gems[0]} : ${gems[i * 2 + 1] || gems[0]});
            GLD(band(pd-2.6,.05));
          }`).join('\n')}
          // arrival court
          if (dCourt < 0.) {
            INL(fill(cR-3.8), ind); GLD(band(cR-3.8,.1));
            float ca = atan(cq.x, -cq.y);
            vec2 s2 = star(cR, ca+.3927, 8., 2.8, .6), s1 = star(cR, ca, 8., 3.6, .75);
            INL(fill(s2.x), ind2); INL(fill(s1.x), mix(pale, gld, s1.y));
            INL(fill(cR-1.), ind); GLD(band(cR-1.,.08));
            INL(band(cR-6.6,.2)*.75*step(3.6,ax), ind);
          }
          // fan before the doors
          vec2 dq = p - vec2(${f(px)}, ${f(front)}); float dr = length(dq);
          if (dr < 9.5) {
            vec2 st = star(dr, atan(dq.x,dq.y), 16., 9., 1.1);
            INL(fill(dr-9.3)*.9, mix(deep,ind,.5));
            INL(fill(st.x), mix(ind2, pale, st.y));
            GLD(band(dr-9.3,.12));
            INL(fill(dr-4.5), ind); GLD(band(dr-4.5,.1));
          }
        } else if (dCross < 0. || dStall < 0.) {
          if (dStall > 1. || dCross < 0. && abs(xq.x) < 19.) { INL(band(xq.y,.3)*.75, ind); GLD(band(abs(xq.y)-.42,.04)); }
        } else if (dPond < 0.) {
          float e = sdOval(pq, pr2);
          INL(band(e-1.3,.14)*.7, ind2);
        }
      }
      col *= .9 + .16*nz.r + .06*(nf.a-.5);
      float fade = 1.-smoothstep(.05,.2,aa)*.8;
      float grout = (1.-smoothstep(.01,.035+aa,joint))*fade*(1.-inlay*.85);
      col *= mix(1., .93+.07*smoothstep(.02,.14,joint), (1.-inlay)*fade);
      col = mix(col, col*vec3(.62,.58,.62), grout*.75);
      diffuseColor.rgb = col;
    `,
    outc: /* glsl */`
      if (shine > 0.) { vec3 V = normalize(cameraPosition-vHdW); float s = pow(max(dot(reflect(-V,vec3(0,1,0)),uSunDir),0.),8.); outgoingLight += gld*(.12+s*.8)*shine*hdShadow; }
    `,
  });
}

export function buildPaving(S, plan) {
  const { F } = S, pos = [], nor = [], att = [], idx = [];
  const vert = (x, z, lift, a) => {
    const e = 0.75, nx = F.height(x - e, z) - F.height(x + e, z), nz = F.height(x, z - e) - F.height(x, z + e), l = Math.hypot(nx, 2 * e, nz);
    pos.push(x, F.height(x, z) + lift, z); nor.push(nx / l, (2 * e) / l, nz / l); att.push(...a);
    return pos.length / 3 - 1;
  };
  // formal courts on a grid, keeping only cells that touch them
  const st = QK < 0.6 ? 2 : 1, x0 = -60, z0 = -46, nx = Math.round(112 / st), nz = Math.round(124 / st), ids = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  const id = (i, j) => { const k = j * (nx + 1) + i; if (ids[k] < 0) ids[k] = vert(x0 + i * st, z0 + j * st, 0.03, [0, 0, 0, 0]); return ids[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + 0.5) * st, z = z0 + (j + 0.5) * st;
    if (plan.formal(x, z) > st * 0.8) continue;
    const a = id(i, j), b = id(i + 1, j), c2 = id(i, j + 1), d = id(i + 1, j + 1);
    idx.push(a, c2, b, b, c2, d);
  }
  // walks
  for (const w of plan.walks) {
    const L = w.line; let s = 0, prev = null;
    const pts = [];
    for (let i = 0; i < L.length - 1; i++) { const n = Math.max(1, Math.ceil(Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]) / 1.2)); for (let k = 0; k < n; k++) pts.push([L[i][0] + ((L[i + 1][0] - L[i][0]) * k) / n, L[i][1] + ((L[i + 1][1] - L[i][1]) * k) / n]); }
    pts.push(L[L.length - 1]);
    pts.forEach((p, i) => {
      const A = pts[Math.max(0, i - 1)], B = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, tx = (B[0] - A[0]) / l, tz = (B[1] - A[1]) / l;
      if (i) s += Math.hypot(p[0] - A[0], p[1] - A[1]);
      const row = [-1, -0.5, 0, 0.5, 1].map((u) => { const o = u * (w.w + 0.1); return vert(p[0] - tz * o, p[1] + tx * o, 0.022, [s, o, w.w, 1]); });
      if (prev) for (let k = 0; k < 4; k++) idx.push(prev[k], prev[k + 1], row[k], prev[k + 1], row[k + 1], row[k]);
      prev = row;
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aW', new THREE.Float32BufferAttribute(att, 4));
  g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, material(plan)); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'indigo-paving'; m.userData.noReflect = true;
  S.root.add(m);

  // clear grass beneath and mark the map
  S.paint([x0, z0, x0 + 112, z0 + 124], (x, z, k) => {
    const d = plan.d(x, z); if (d > 1.5) return;
    F.B[k] = Math.min(F.B[k], Math.round(255 * smooth(-0.2, 1.0, d)));
    if (F.C) F.C[k + 3] = Math.max(F.C[k + 3], Math.round(255 * clamp(smooth(0.3, -0.8, d), 0, 1)));
  });
}
