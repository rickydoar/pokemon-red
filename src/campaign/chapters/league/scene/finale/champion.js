import * as THREE from 'three';
import { lerp, smooth, ease, clamp, clock, damp } from '../../../../../core.js';
import { G } from '../../../../../state.js';
import { BADGES } from '../../../../../data.js';
import { shader } from '../../../../../hd/shared.js';
import { makeCrowd } from '../../../../../hd/arenas/rock/crowd.js';
import { text } from '../../../../../hd/rooms/civic/paint.js';
import { FONT } from '../../../../../hd/rooms/civic/kit.js';
import { hall, pulse } from '../elite/hall.js';
import { M, PI, TAU, SIDES, seg, count, Q, rim, makeDeck, hallField, gem, pillar, brazier, star, loft, ngon } from '../elite/kit.js';
import { gl, f, setLight } from '../elite/mat.js';
import { SP, dome, sigil, runeCircle, setA, ADD } from '../elite/fx.js';
import { crown, ballMark, starMark, laurel } from '../elite/emblems.js';
import { IVORY, IVORY2, ROYAL, ROYAL2, GOLD, GOLD2, RED, WARM, greatWing, crown3d, trophy, standard, urn, fameMachine, island, peak, pokeball } from './regalia.js';
import { fireworks, confetti, searchlights, fountains } from './celebrate.js';

// The Champion's hall: a marble summit above the clouds, crowned in gold.

const CLOUD = -16;
const SUN = new THREE.Vector3(0, 0.07, -1).normalize();

export default hall('champion', {
  seed: 77, fire: 'gold', half: 48, eager: true,
  light: { wave: 0xffc860, lightH: 5, flicker: 0.05, haze: [60, 0.004, 0.55], hazeC: 0xb07ab0, deep: [-5, -20, 0.6], deepC: 0xc890c0, rim: 0xffc890, rimK: 0.12 },
  mat: { shade: 0xd8d0ff, brick: [1.6, 0.8] },
  mist: 0xf0c0d8, mistOpts: { gain: 0.6, drift: 2 }, shaft: [0xffd8a0, 0.2], art: { lift: 1.0 },
  cloth: { paint: (g, i, R) => [crown, ballMark, (g2, r) => { laurel(g2, r * 0.85); starMark(g2, r * 0.5); }, (g2, r) => starMark(g2, r, 8, 0.4)][i](g, R), trim: 0xf4c050, ink: 0xfff0c0, tail: 0, lift: 0.15 },
}, (H) => {
  const { K, W, L, D, bx, bz } = H;
  const cw = L.ground[0].w, [cx, cz, cr] = L.ground[1].disc, [mx, mz] = L.mark, [fx, fz] = L.fame;
  const badges = BADGES.slice(0, 8).map((b) => new THREE.Color(b[2]).getHex());
  const deck = makeDeck(hallField(D, L, { k: 2, grow: 0.4, south: cw + 0.4, run: 30 }), [-15, cz - cr - 3, 15, L.entry[1] + 32]);
  const midz = (bz + mz) / 2;

  // ---------- sky and sea of clouds
  const skyU = { uGlory: { value: 0 } };
  H.add(dome(H.U, /* glsl */`
    float h = D.y;
    vec3 low = ${gl(0xffa878)}, mid = ${gl(0xc85a98)}, high = ${gl(0x4a3aa8)}, top = ${gl(0x141450)};
    c = mix(low, mid, smoothstep(-.02,.06,h)); c = mix(c, high, smoothstep(.04,.16,h)); c = mix(c, top, smoothstep(.14,.5,h));
    c = mix(c, c*vec3(.25,.25,.55), uGlory*.85*smoothstep(-.08,.06,h));
    c += vec3(1.,.95,.9)*(stars(D, 70.)+stars(D, 130.)*.6)*smoothstep(.1,.3,h)*1.4;
    vec3 S = vec3(${SUN.toArray().map(f).join(',')});
    float sd = max(dot(D,S),0.);
    vec2 sq = vec2(D.x-S.x, D.y-S.y);
    float an = atan(sq.y,sq.x);
    float rays = texture2D(uNoise, vec2(an*1.2+uTime*.004, .3)).r*texture2D(uNoise, vec2(an*2.7-uTime*.006,.7)).g;
    c += vec3(1.,.6,.35)*(pow(sd,16.)*.35 + pow(sd,120.)*1.0 + smoothstep(.9993,.9996,sd)*3.)*(1.-uGlory*.6);
    c += vec3(1.,.7,.5)*smoothstep(.12,.45,rays)*pow(sd,6.)*(.45-uGlory*.3+uExcite*.1);
    // high clouds
    vec2 uv = D.xz/(max(h,0.)+.12);
    float cl = texture2D(uNoise, uv*vec2(.12,.3)+vec2(uTime*.002,0.)).r*.7+texture2D(uNoise, uv*.5).g*.3;
    float cov = smoothstep(.52,.7,cl)*smoothstep(.01,.06,h)*(1.-smoothstep(.25,.5,h));
    vec3 cc = mix(${gl(0x6a4aa0)}, ${gl(0xffa888)}, clamp(pow(sd,6.)*.9+smoothstep(.6,.8,cl)*.3,0.,1.));
    c = mix(c, cc*(1.-uGlory*.5), cov*.7);
    c = mix(c, ${gl(0xd898b8)}, 1.-smoothstep(-.08,.0,h));`, { uniforms: skyU, head: 'uniform float uGlory;' }));

  const sea = new THREE.Mesh(new THREE.CircleGeometry(900, 48).rotateX(-PI / 2).translate(0, CLOUD, 0), shader({
    uniforms: skyU,
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uGlory; varying vec3 vW;
      float cl(vec2 p){ return texture2D(uNoise,p).r*.55+texture2D(uNoise,p*2.7+.3).g*.3+texture2D(uNoise,p*1.9).b*.25; }
      void main(){
        vec2 p = vW.xz*.006+vec2(uTime*.002,0.);
        float a = cl(p), b = cl(p+vec2(.0,-.012));
        float lit = clamp(.5+(a-b)*9.,0.,1.);
        vec3 c = mix(${gl(0x5a50a8)}, ${gl(0xb880c0)}, smoothstep(.3,.6,a));
        c = mix(c, ${gl(0xffc8a8)}, lit*smoothstep(.4,.65,a));
        vec3 V = vW-cameraPosition; float d = length(V);
        float s = pow(max(dot(normalize(V.xz), vec2(0.,-1.)),0.),8.);
        c += vec3(.5,.3,.15)*s*smoothstep(40.,200.,d)*(1.-uGlory*.5);
        gl_FragColor = vec4(mix(c, ${gl(0xd898b8)}, smoothstep(80.,500.,d)),1.); }`,
  }));
  H.add(sea);
  // billows around the summit
  const puff = (x, y, z, r) => {
    for (let i = 0; i < 6; i++) { const a = i * 2.4, d = i ? r * 0.8 : 0, s = r * (i ? H.rnd(0.5, 0.75) : 1); W.s(0xf0d8ec, M.snow); W.ball(x + Math.cos(a) * d * 1.3, y + (i ? -r * 0.2 : 0), z + Math.sin(a) * d * 0.7, s * 1.2, s * 0.75, s, seg(12, 8), 7, { ao: 0.45, wob: 0.1 }); }
  };
  for (let i = 0; i < count(26, 12); i++) { const a = (i / count(26, 12)) * TAU, d = H.rnd(26, 70); puff(Math.cos(a) * d, CLOUD + H.rnd(0, 4), Math.sin(a) * d - 10, H.rnd(6, 12)); }
  for (let i = 0; i < 16; i++) { const a = lerp(-1.5, 1.5, i / 15) + H.rnd(-0.05, 0.05), d = H.rnd(170, 260); peak(W, Math.sin(a) * d, CLOUD - 5, -Math.cos(a) * d, H.rnd(30, 50), H.rnd(35, 75), i + 3, i % 2 ? 0x6a5aa0 : 0x7a64a8); }
  for (const [x, y, z, r] of [[-48, 2, -50, 7], [52, 8, -62, 9], [-85, 14, -110, 12], [90, 0, -30, 8], [-70, -4, -10, 6], [30, 20, -130, 10]]) island(W, x, y, z, r, x * 7 + z);

  // ---------- arena floor
  const bcol = badges.map((c) => gl(c));
  H.floor(deck, /* glsl */`
    vec2 q = p-vec2(${f(cx)},${f(cz)}); float r = length(q), an = atan(q.y,q.x);
    vec3 ivory = ${gl(0xd8ccbc)}, ivory2 = ${gl(0xbfb2a8)}, royal = ${gl(0x2c2a80)}, royal2 = ${gl(0x4a46b8)}, gold = ${gl(0xe8ac40)}, red = ${gl(0xb82038)}, white = ${gl(0xfaf4ea)};
    vec2 g = rot(.7854)*p/1.5; vec2 id = floor(g), gf = fract(g);
    float ge = min(min(gf.x,1.-gf.x),min(gf.y,1.-gf.y))*1.5;
    c = mix(ivory, ivory2, mod(id.x+id.y,2.)*.7+hdHash(id)*.3);
    c = mix(c, c*.85, (1.-smoothstep(0.,.02,abs(n1.g-.5)))*.6);
    c *= .96+.08*p1.r; c = mix(c, c*.8, 1.-smoothstep(.01,.025+aa,ge));
    float ln = 0.;
    // royal carpet
    float ax = abs(p.x), run = fill(ax-1.9, aa);
    vec3 rc = red*(.92+.12*p2.a);
    rc = mix(rc, gold, band(ax-1.7,.07,aa)); rc = mix(rc, gold, band(ax-1.5,.025,aa));
    vec2 m = vec2(p.x, mod(p.y,3.)-1.5);
    float dm = abs(m.x)+abs(m.y);
    vec2 sm8 = fold(m, 8.);
    float stm = fill(sm8.y-(.6-sm8.x)*.3, aa);
    rc = mix(rc, gold, max(stm, band(dm-.95,.04,aa)));
    c = mix(c, rc, run); ln += stm*run*.5;
    // the great court
    float R0 = ${f(cr - 0.2)};
    float court = fill(r-R0, aa);
    vec2 rs = rings(q, 1.5, 2.);
    vec3 cc = mix(ivory, ivory2, rs.y*.8)*(.96+.08*p1.r);
    cc = mix(cc, cc*.82, 1.-smoothstep(.01,.03+aa,rs.x));
    // sunburst inlay
    vec2 f16 = fold(q, 24.);
    float rw = (R0-2.0-f16.x)*.09;
    float ray = fill(f16.y-rw, aa)*step(4.,f16.x);
    cc = mix(cc, mix(royal2, royal, smoothstep(5.,9.,r)), ray*.8);
    cc = mix(cc, gold, band(f16.y-rw,.03,aa)*step(f16.x,R0-2.0)*step(4.,f16.x));
    // outer frieze
    float fz_ = R0-1.1;
    cc = mix(cc, royal, band(r-fz_,.75,aa));
    cc = mix(cc, gold, band(abs(r-fz_)-.75,.08,aa)); cc = mix(cc, gold, band(abs(r-fz_)-.58,.025,aa));
    float tu = an/6.2832*64.; vec2 tq = vec2((fract(tu)-.5)*6.2832*fz_/64., r-fz_);
    float rune = fill(abs(tq.x)+abs(tq.y)-.3, aa);
    cc = mix(cc, gold, rune);
    float cl = rune*(.3+.7*smoothstep(.3,1.,sin(an*4.-uTime*2.)));
    // eight badge medallions
    for (int i = 0; i < 8; i++) {
      float ba = (float(i)+.5)/8.*6.2832; vec2 bq = q-vec2(cos(ba),sin(ba))*${f(cr - 3.5)};
      float bd = length(bq);
      if (bd < 1.) {
        vec3 bc = BC[i];
        cc = mix(cc, royal, fill(bd-.8,aa)); cc = mix(cc, gold, band(bd-.8,.07,aa));
        float pd = polyd(bq, 8., .39);
        float gm = fill(pd-.5, aa);
        float facet = .7+.4*step(0., dot(bq, vec2(-.6,-.8)));
        cc = mix(cc, mix(bc*facet, bc*1.15+.08, fill(pd-.28,aa)), gm);
        cl = max(cl, gm*.4);
      }
    }
    // central crest: a great ball split between the two duelists
    vec2 e = p-vec2(${f(cx)},${f(midz)}); float er = length(e);
    float med = fill(er-4.3, aa);
    vec3 mc = mix(royal2, royal*.8, smoothstep(0.,4.3,er));
    float stars_ = step(.985, hdHash(floor(e*6.)))*(1.-smoothstep(.1,.3,length(fract(e*6.)-.5)));
    mc += stars_*.5;
    vec2 ef = fold(e, 12.);
    mc = mix(mc, gold, fill(ef.y-(4.0-ef.x)*.22, aa)*step(3.,ef.x));
    float ball = fill(er-3.0, aa);
    vec3 bcol = e.y < 0. ? red : white*.92;
    bcol *= .9+.15*smoothstep(3.,0.,length(e-vec2(-1.,-1.)));
    bcol = mix(bcol, royal*.6, band(e.y,.16,aa));
    bcol = mix(bcol, gold, band(abs(e.y)-.2,.03,aa));
    bcol = mix(bcol, royal*.6, fill(er-.95,aa)); bcol = mix(bcol, gold, band(er-.8,.06,aa)); bcol = mix(bcol, white, fill(er-.55,aa));
    mc = mix(mc, bcol, ball); mc = mix(mc, gold, band(er-3.05,.12,aa));
    cc = mix(cc, mc, med); cc = mix(cc, gold, band(er-4.35,.12,aa)); cc = mix(cc, gold, band(er-4.65,.04,aa));
    cl = mix(cl, band(er-4.65,.05,aa)+band(er-3.3,.03,aa)+stars_, fill(er-4.7,aa));
    // duel marks
    for (int i = 0; i < 2; i++) {
      vec2 dq = p-(i == 0 ? vec2(${f(bx)},${f(bz)}) : vec2(${f(mx)},${f(mz)}));
      float dd = length(dq);
      cc = mix(cc, gold, band(dd-.75,.05,aa)*.9);
      cl = max(cl, band(dd-.75,.05,aa));
    }
    c = mix(c, cc, court); ln = mix(ln, cl, court);
    c = mix(c, ivory, fill(d-.6,aa)); c = mix(c, gold, band(d-.62,.06,aa)); c = mix(c, royal, band(d-.32,.1,aa));
    sheen = 1.2*(1.-run*(1.-court));
    glow = ${gl(0xffc050)}*ln*(.12+uExcite*.6+uGlory*.35+uChase*.25);
  `, { head: `uniform float uGlory; const vec3 BC[8] = vec3[8](${bcol.join(',')});`, uniforms: skyU });
  for (const l of deck.loops) {
    W.s(IVORY2, M.marble); rim(W, deck.f, l, [[-6, CLOUD - 2, 0.6], [-3, -7, 0.7], [-0.6, -2.4, 0.8], [0.3, -1.3, 0.9], [0.3, -0.4]]);
    W.s(ROYAL, M.gloss); rim(W, deck.f, l, [[0.32, -1.2], [0.32, -0.55]]);
    W.gold(GOLD); rim(W, deck.f, l, [[0.36, -1.35], [0.36, -1.2], [0.3, -1.18]]); rim(W, deck.f, l, [[0.36, -0.56], [0.36, -0.42]]);
    W.s(IVORY, M.marble); rim(W, deck.f, l, [[0.3, -0.42, 0.85], [0.42, -0.3], [0.42, -0.05], [0.36, 0.01], [-0.02, 0.01]]);
  }
  // rocky underside
  W.in(cx, -2, cz, 0, () => { W.s(0x8a7898, M.rock, 1); loft(W, ngon(12), [{ y: -30, s: 3, k: 0.6 }, { y: -14, s: 7, k: 0.7 }, { y: -5, s: 10, k: 0.85 }, { y: -1, s: 10.5 }], { cap: false }); });

  // ---------- balustrade
  const rail = deck.along(0.8, 0.1);
  const railed = (e) => !(Math.abs(e.x) < 4.2 && e.z < cz);
  rail.forEach((e, i) => {
    const n = rail[(i + 1) % rail.length];
    if (!railed(e)) return;
    K.s(IVORY, M.marble); K.lathe(e.x, 0.1, e.z, [[0.13, 0], [0.08, 0.12], [0.13, 0.3], [0.07, 0.55], [0.12, 0.65]], 6, { crease: -1 });
    if (railed(n)) { K.gold(GOLD); K.beam([e.x, 0.82, e.z], [n.x, 0.82, n.z], 0.28, 0.12, { ext: 0.08, b: 0 }); K.s(IVORY2, M.marble); K.beam([e.x, 0.06, e.z], [n.x, 0.06, n.z], 0.4, 0.14, { ext: 0.08, b: 0 }); }
    if (i % 6 === 0) { K.in(e.x, 0, e.z, e.ry, () => { K.s(IVORY, M.marble); K.blk(0, 0, 0, 0.5, 1.0, 0.5, { b: 0.04 }); K.gold(GOLD); K.ball(0, 1.15, 0, 0.18, 0.18, 0.18, 8, 6); }); }
  });

  // ---------- processional way
  const wayEnd = cz + cr;
  for (let z = L.entry[1] + 12, i = 0; z > wayEnd + 1; z -= 4.5, i++) for (const s of SIDES) {
    const x = s * (cw + 1.5);
    W.s(IVORY2, M.marble); W.prism(x, -4, z, 0.4, 1.1, 4, 8); W.gold(GOLD); W.prism(x, -0.25, z, 1.15, 1.15, 0.25, 8);
    if (i % 2) urn(K, x, 0, z, 1.25, i % 3);
    else {
      const p = standard(K, x, 0, z, 2.2, 1.0);
      H.halo(...p, 2.0, WARM, 0.4); H.light(p[0], p[1], p[2], 6, 0xffc070, 0.35);
    }
  }
  // banner masts standing off in the clouds, clear of the view
  for (const s of SIDES) for (let i = 0; i < 3; i++) {
    const x = s * (12 + i * 2), z = wayEnd + 8 + i * 8;
    W.s(IVORY2, M.marble); W.prism(x, CLOUD, z, 1.6, 0.9, -CLOUD + 0.5, 8, { k0: 0.6 }); W.gold(GOLD); W.prism(x, 0.3, z, 1.05, 1.05, 0.3, 8);
    K.gold(GOLD); K.cyl(x, 0.5, z, 0.14, 0.09, 6.5, 8); K.ball(x, 7.1, z, 0.25);
    H.cloth.flag(x, 6.7, z, s > 0 ? 0 : PI, 3.0, 1.8, [RED, ROYAL2, 0xd89030][i], i, 1);
  }

  // ---------- grandstands on both flanks
  const seats = [];
  const R1 = cr + 9;
  for (const s of SIDES) {
    const a0 = s > 0 ? -0.75 : PI - 0.15, a1 = s > 0 ? 0.15 : PI + 0.75;
    const rows = 5, Y0 = -1.2, at = (a, r) => [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
    const arc = { a0, arc: a1 - a0 }, n = seg(28, 16);
    W.s(IVORY2, M.marble); W.lathe(cx, 0, cz, [[R1, 1.2 + Y0], [R1, -0.5 + Y0], [R1 + 0.5, -3 + Y0, 0.8], [R1 + 3, CLOUD - 2, 0.6]], n, arc);
    W.s(ROYAL, M.gloss); W.lathe(cx, 0, cz, [[R1 - 0.03, 1.0 + Y0], [R1 - 0.03, -0.2 + Y0]], n, arc);
    W.gold(GOLD); W.lathe(cx, 0, cz, [[R1 + 0.4, 1.4 + Y0], [R1 - 0.1, 1.4 + Y0], [R1 - 0.1, 1.2 + Y0]], n, arc);
    for (let j = 0; j < rows; j++) {
      const r = R1 + 0.4 + j * 1.3, y = 1.0 + Y0 + j * 0.85;
      W.s(j % 2 ? IVORY : IVORY2, M.marble); W.lathe(cx, 0, cz, [[r + 1.3, y], [r, y], [r, y - 0.9]], n, { ...arc, crease: 0.5 });
      W.s(j % 2 ? RED : ROYAL2, M.cloth); W.lathe(cx, 0, cz, [[r + 1.2, y + 0.02], [r + 0.5, y + 0.02]], n, arc);
      const cnt = Math.floor(((a1 - a0) * r) / 1.05);
      for (let i = 0; i < cnt; i++) {
        if (i % 9 === 4 || H.R() > 0.82 * Math.min(1, 0.4 + Q * 0.6)) continue;
        const a = lerp(a0 + 0.03, a1 - 0.03, (i + 0.5) / cnt), [x, z] = at(a, r + 0.8);
        seats.push({ x, y, z, ry: Math.atan2(cx - x, cz - z), lo: j > 2 || Q < 0.6, team: s > 0 ? 1 : 0 });
      }
    }
    const rb = R1 + 0.4 + rows * 1.3, yb = 1.0 + Y0 + rows * 0.85;
    W.s(IVORY, M.marble); W.lathe(cx, 0, cz, [[rb + 0.8, -4], [rb + 0.8, yb + 1.2], [rb, yb + 1.2], [rb, yb - 1]], n, arc);
    W.gold(GOLD); W.lathe(cx, 0, cz, [[rb + 0.9, yb + 1.4], [rb - 0.1, yb + 1.4], [rb - 0.1, yb + 1.1]], n, arc);
    // end caps
    for (const a of [a0, a1]) {
      const [x, z] = at(a, R1 + 4.5);
      W.in(x, 0, z, -a, () => {
        W.s(IVORY2, M.marble); W.extrude([[-4.6, -1 + Y0], [-1.5, CLOUD], [3.5, CLOUD], [3.5, yb + 1.3], [2.6, yb + 1.3], [-4.2, 1.4 + Y0], [-4.6, 1.4 + Y0]], -0.3, 0.3, { b: 0.05 });
        W.s(ROYAL, M.gloss); W.extrude([[-4.0, -0.6 + Y0], [3.0, -0.6 + Y0], [3.0, yb + 0.6], [2.6, yb + 0.6], [-4.0, 0.8 + Y0]], -0.34, 0.34, { b: 0 });
        W.gold(GOLD); W.beam([-4.4, 1.45 + Y0, 0], [2.6, yb + 1.35, 0], 0.8, 0.2);
        for (let i = 0; i < 3; i++) W.in(-1.5 + i * 1.9, 0.4 + Y0 + i * 0.9, 0, 0, () => W.extrude(star(0.5 + i * 0.1), -0.42, 0.42, { b: 0.02 }));
      });
    }
    // front panels and flag masts
    const np = 6;
    for (let i = 0; i <= np; i++) {
      const a = lerp(a0, a1, i / np), [x, z] = at(a, R1 - 0.05);
      if (i < np) { const am = a + (a1 - a0) / np / 2, [px, pz] = at(am, R1 - 0.08); W.in(px, 0.4 + Y0, pz, Math.atan2(cx - px, cz - pz), () => { W.gold(GOLD); W.in(0, 0, 0, 0, () => W.extrude(star(0.42, 0.45), 0, 0.08, { b: 0.02 })); }); }
      W.gold(GOLD); W.box(x, 0.4 + Y0, z, 0.2, 1.4, 0.2, { b: 0 });
      if (i % 2 === 0) {
        const [qx, qz] = at(a, rb + 0.4);
        W.gold(GOLD); W.cyl(qx, yb + 1, qz, 0.14, 0.09, 5, 8); W.ball(qx, yb + 6.1, qz, 0.25);
        H.cloth.flag(qx, yb + 5.8, qz, s > 0 ? 0.3 : PI - 0.3, 3.2, 1.9, [RED, ROYAL2, 0xe8a030][(i / 2) % 3], (i / 2) % 4, 1);
      }
    }
  }
  H.add(makeCrowd(seats, H.U, 1.05));

  // ---------- the triumphal backdrop
  const GZ = cz - cr - 20; // plane of the great arch
  // bridge from the court to the terrace
  W.s(IVORY2, M.marble); W.blk(0, -3, (cz - cr + GZ) / 2, 7, 2.98, Math.abs(GZ - (cz - cr)) + 2, { b: 0.05 });
  W.s(RED, M.cloth); W.blk(0, -0.02, (cz - cr + GZ) / 2, 4, 0.03, Math.abs(GZ - (cz - cr)) + 2, { b: 0 });
  for (let i = 0; i < 6; i++) {
    const front = GZ + 6.2 - i * 0.6, top = (i + 1) * 0.3;
    W.s(i % 2 ? IVORY2 : IVORY, M.marble); W.blk(0, -3, front - 3, 14, top + 3, 6, { b: 0.03 });
    W.s(RED, M.cloth); W.blk(0, top, front - 0.3, 5, 0.02, 0.62, { b: 0 }); W.box(0, top - 0.15, front + 0.012, 5, 0.3, 0.02, { b: 0 });
  }
  const TY = 1.8;
  W.s(RED, M.cloth); W.blk(0, TY, GZ - 3, 5, 0.02, 10, { b: 0 });
  W.s(IVORY2, M.marble); W.blk(0, CLOUD - 2, GZ - 3.5, 34, -CLOUD + 2 + TY, 12, { b: 0.1, ao: 0.3 });
  W.gold(GOLD); W.blk(0, TY - 0.4, GZ + 2.5, 34.3, 0.4, 0.4, { b: 0.05 });
  W.s(ROYAL, M.gloss); W.blk(0, TY - 1.8, GZ + 2.5, 34.1, 1.2, 0.2, { b: 0 });

  // pylons
  const PX = 12.5, PH = 7.5;
  for (const s of SIDES) {
    K.in(s * PX, TY, GZ, 0, () => {
      K.s(IVORY2, M.marble); K.blk(0, 0, 0, 4.4, 1.2, 4.4, { b: 0.1, ao: 0.3 });
      K.s(IVORY, M.marble); K.blk(0, 1.2, 0, 3.4, PH - 1.2, 3.4, { b: 0.1, ao: 0.2 });
      K.s(ROYAL, M.gloss); K.box(0, 1.2 + (PH - 1.2) / 2, 1.71, 2.2, PH - 3, 0.06, { b: 0 });
      K.gold(GOLD); for (const y of [1.2, PH - 0.6, PH]) K.blk(0, y, 0, y === PH ? 4.6 : 3.8, y === PH ? 0.7 : 0.4, y === PH ? 4.6 : 3.8, { b: 0.08 });
      for (const e of SIDES) for (const d of SIDES) { K.s(IVORY, M.marble); K.cyl(e * 1.75, 1.2, d * 1.75, 0.35, 0.3, PH - 1.2, 10, { top: false }); K.gold(GOLD); K.cyl(e * 1.75, 1.2, d * 1.75, 0.45, 0.42, 0.5, 10); K.cyl(e * 1.75, PH - 0.6, d * 1.75, 0.36, 0.48, 0.6, 10); }
    });
    H.fire(brazier(K, s * PX, TY + PH + 0.7, GZ, 1.9, 0.5, { col: IVORY, trim: GOLD, bowl: GOLD2 }), { pal: 'gold', light: 0, tall: 1.3, embers: 14 });
    H.cloth.hang(s * PX, TY + PH - 1.0, GZ + 2.3, 0, 2.2, 5.2, s > 0 ? ROYAL2 : RED, s > 0 ? 0 : 1, 0.4);
    K.gold(GOLD); K.rod([s * PX - 1.5, TY + PH - 0.95, GZ + 2.3], [s * PX + 1.5, TY + PH - 0.95, GZ + 2.3], 0.09);
    // trophy on a plinth before each pylon
    K.in(s * 4.6, TY, GZ + 1.2, 0, () => { K.s(ROYAL, M.gloss); K.prism(0, 0, 0, 0.9, 0.8, 1.6, 8); K.gold(GOLD); K.prism(0, 1.6, 0, 1.0, 1.0, 0.2, 8); K.in(0, 1.8, 0, 0, () => trophy(K, 1.3)); });
  }
  // the arch of eight badges
  const AY = TY + 3.2, AR = 7.0;
  K.in(0, AY, GZ - 0.5, 0, () => {
    const ring = (r0, r1, d, a0 = -0.25, a1 = PI + 0.25, n = 40) => { const o = [], i2 = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); o.push([Math.cos(a) * r1, Math.sin(a) * r1]); i2.unshift([Math.cos(a) * r0, Math.sin(a) * r0]); } K.extrude([...o, ...i2], -d, d, { b: 0.08 }); };
    K.s(IVORY, M.marble); ring(AR - 0.2, AR + 1.3, 0.5);
    K.s(ROYAL, M.gloss); ring(AR + 0.05, AR + 1.05, 0.56);
    K.gold(GOLD); K.tube(Array.from({ length: 41 }, (_, i) => { const a = lerp(-0.25, PI + 0.25, i / 40); return [Math.cos(a) * (AR - 0.25), Math.sin(a) * (AR - 0.25), 0.3]; }), 0.22, 8);
    K.tube(Array.from({ length: 41 }, (_, i) => { const a = lerp(-0.25, PI + 0.25, i / 40); return [Math.cos(a) * (AR + 1.35), Math.sin(a) * (AR + 1.35), 0.3]; }), 0.22, 8);
    badges.forEach((c, i) => {
      const a = lerp(PI - 0.12, 0.12, i < 4 ? i / 8.4 : 1 - (7 - i) / 8.4), x = Math.cos(a) * (AR + 0.55), y = Math.sin(a) * (AR + 0.55);
      K.gold(GOLD); K.disc(x, y, 0.5, 0.62, 0.2, 20); K.s(c, M.crystal); gem(K, x, y, 0.7, 0.48, 8, 0.35);
      H.halo(x, AY + y, GZ + 0.6, 1.3, c, 0.5);
    });
    for (let i = 0; i < 25; i++) { const a = lerp(0, PI, i / 24); K.chase(WARM, i / 24, 1.3); K.ball(Math.cos(a) * (AR - 0.6), Math.sin(a) * (AR - 0.6), 0.3, 0.13, 0.13, 0.13, 6, 4); }
    K.gold(GOLD); K.in(0, AR + 1.3, 0, 0, () => crown3d(K, 1.5));
  });
  for (const s of SIDES) pillar(K, s * (AR + 0.4), TY, GZ - 0.5, 0.7, AY - TY - 1.4, { col: IVORY, trim: GOLD, base: IVORY2 });

  // radiant halo behind the arch, turning slowly
  const halo = H.part((P) => {
    for (let i = 0; i < 32; i++) P.in(0, 0, 0, 0, () => { P.gold(i % 2 ? GOLD2 : GOLD); P.extrude([[-0.45, 9.6], [0.45, 9.6], [0, i % 2 ? 11 : 13]], -0.1, 0.1, { b: 0.03 }); }, 1, 0, (i / 32) * TAU);
    P.gold(GOLD); P.torus(0, 0, 0, 9.5, 0.18, 64, 6);
    P.glow(0xffc060, 0.8); P.torus(0, 0, 0, 9.1, 0.08, 64, 4);
    for (let i = 0; i < 16; i++) P.in(0, 0, 0, 0, () => { P.gold(GOLD); P.extrude([[-0.2, 2.6], [0.2, 2.6], [0, i % 2 ? 4.2 : 5.8]], -0.08, 0.08, { b: 0.02 }); }, 1, 0, (i / 16) * TAU);
    P.torus(0, 0, 0, 2.5, 0.15, 40, 6); P.glow(0xffd890, 1.1); P.ball(0, 0, 0, 1.9, 1.9, 0.6, 24, 12);
  }, 0, AY + 1.5, GZ - 3, { cast: false });
  const sunburst = H.add(new THREE.Mesh(new THREE.PlaneGeometry(60, 60), shader({
    ...ADD, uniforms: { ...skyU, uExcite: H.U.uExcite },
    vertexShader: 'varying vec2 vQ; void main(){ vQ = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uGlory, uExcite; varying vec2 vQ; void main(){
      float r = length(vQ), an = atan(vQ.y,vQ.x);
      float ray = pow(.5+.5*sin(an*18.+uTime*.1),3.)*.6 + pow(.5+.5*sin(an*29.-uTime*.07),4.)*.4;
      float fall = pow(max(1.-r,0.),2.2);
      vec3 c = vec3(1.,.7,.38)*(fall*(.15+ray*.8))*(.4-uGlory*.2+uExcite*.15) + vec3(1.,.8,.5)*pow(max(1.-r*3.5,0.),2.)*.6;
      gl_FragColor = vec4(c,1.); }`,
  })), 0, AY, GZ - 5);
  sunburst.renderOrder = 3;

  // colossal wings
  const wings = SIDES.map((s) => { const w = H.part((P) => greatWing(P, 1.7, s), s * (PX + 1.2), TY + 3.2, GZ - 1.2, { cast: false }); w.rotation.y = s * 0.25; return w; });

  // urns and lamps along the bridge
  for (const s of SIDES) for (let z = GZ + 7.5; z < cz - cr - 1; z += 4) { const p = standard(K, s * 3.1, 0, z, 2.4, 1); H.halo(...p, 2, WARM, 0.4); }

  // braziers around the court
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + PI / 12, x = cx + Math.cos(a) * (cr + 1.6), z = cz + Math.sin(a) * (cr + 1.6);
    if (Math.abs(x - cx) < 5.5) continue;
    W.s(IVORY2, M.marble); W.prism(x, -4, z, 0.5, 1.2, 4, 8); W.gold(GOLD); W.prism(x, -0.25, z, 1.25, 1.25, 0.25, 8);
    if (i % 2) H.fire(brazier(K, x, 0, z, 0.95, 1.3, { col: IVORY, trim: GOLD, bowl: GOLD2 }), { pal: 'gold', light: 0.35 });
    else { urn(K, x, 0, z, 1.3, i % 3); }
  }

  // ---------- Hall of Fame machine
  let sockets;
  const MZ = fz - 0.6;
  K.in(fx, 0, MZ, 0, () => { sockets = fameMachine(K); });
  H.A.rect(fx, MZ - 1.1, 2.7, 2.1);
  const plaque = H.paint(768, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a3498'); gr.addColorStop(1, '#1e1a58'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f0b848'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
    text(g, 'HALL OF FAME', w / 2, h / 2 + 4, 78, '#ffe08a', { font: FONT.logo, max: w - 80, spacing: 0.06, shadow: '#120e30' });
  });
  K.gold(GOLD); K.box(fx, 4.35, MZ - 0.35, 3.9, 0.78, 0.2, { b: 0.05 });
  H.art.quadUV(plaque, fx, 4.35, MZ - 0.24, 3.7, 0.62, 1.2);
  const screen = H.paint(512, 320, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6); gr.addColorStop(0, '#5a7aff'); gr.addColorStop(1, '#1a1860'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,200,255,.25)'; g.lineWidth = 2; for (let y = 0; y < h; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.save(); g.translate(w / 2, h / 2); g.fillStyle = g.strokeStyle = '#ffd860'; laurel(g, 120); crown(g, 70); g.restore();
  });
  K.gold(GOLD); K.box(fx, 2.95, MZ - 0.42, 2.3, 1.5, 0.3, { b: 0.06 });
  H.art.quadUV(screen, fx, 2.95, MZ - 0.26, 2.1, 1.3, 1.3);
  const balls = H.part((P) => sockets.forEach(([x, y, z]) => pokeball(P, x, y, z, 0.19)), fx, 0, MZ, { cast: false });
  const orbY = 6.0, orbZ = MZ - 1.5;
  const orb = H.part((P) => { P.s(0xffd070, M.crystal); P.ball(0, 0, 0, 0.55, 0.55, 0.55, 20, 14); }, fx, orbY, orbZ, { cast: false });
  const gyro = [0, 1].map((i) => H.part((P) => { P.gold(GOLD); P.torus(0, 0, 0, 0.85 + i * 0.25, 0.05, 40, 6); }, fx, orbY, orbZ, { cast: false }));
  H.halo(fx, orbY, orbZ, 3, 0xffc060, 0.6); H.halo(fx, 3, MZ, 2.5, 0x6080ff, 0.3);
  H.light(fx, 3, MZ + 1.5, 7, 0xffc880, 0.5);
  H.sp.many(SP.orbit, 14, [fx, orbY, orbZ], 0xffe090, 0.14, { k: 2.5, a: 1.5, b: 1.5 });
  const fameBeam = H.pillarOfLight(1.3, 40, 0xffc860, 0.9); fameBeam.position.set(fx, orbY - 0.5, orbZ);

  // ---------- atmosphere
  H.sp.box(SP.glint, 70, [-16, 0.5, -20, 16, 9, 18], 0xffe0a0, 0.16, { k: 2 });
  H.sp.box(SP.rise, 80, [-14, 0, -18, 14, 1, 16], 0xffd080, 0.06, { k: 2.2, a: 8 });
  for (let i = 0; i < count(14, 6); i++) { const s = i % 2 ? 1 : -1; H.mists.push({ x: s * H.rnd(14, 40), y: CLOUD + 5 + H.rnd(0, 4), z: H.rnd(-40, 30), w: H.rnd(10, 18), a: 0.5, flat: true }); }
  const lights = [];
  for (let i = 0; i < 8; i++) { const s = i < 4 ? -1 : 1, j = i % 4; lights.push({ x: s * (16 + j * 6), y: 0, z: GZ - 8 + j * 4, lean: s * (0.15 + j * 0.12), c: [0xffe0a0, 0xff90c0, 0x90c0ff, 0xfff0e0][j], ph: i * 1.3 }); }
  const beams = H.add(searchlights(lights, { len: 70, w: 5, gain: 0.16 }));

  // ---------- celebration
  const shells = [];
  const cols = [0xffc040, 0xff4a7a, 0x50c8ff, 0x70f090, 0xc070ff, 0xff8a40];
  // laid out around the challenger so that the bursts land inside the frame of the follow camera
  const spots = [[-0.55, 0.5], [0.5, 0.7], [-0.25, 0.9], [0.75, 0.3], [-0.8, 0.8], [0.3, 0.4], [0.65, 1], [-0.4, 0.2], [0.1, 0.75], [-0.7, 0.45], [0.45, 0.15], [-0.1, 0.55]];
  for (let i = 0; i < 26; i++) {
    const t = i < 16 ? 0.35 + i * 0.15 : 3 + (i - 16) * 0.4, [u, v] = spots[i % 12], d = H.rnd(26, 34);
    shells.push({ x: (u + H.rnd(-0.08, 0.08)) * d * 0.68, y: d * lerp(0.02, 0.15, v), z: -d, t: t + H.rnd(0, 0.08), r: H.rnd(3.2, 4.6), c: cols[i % 6], c2: i % 3 ? 0xfff0c0 : cols[(i + 2) % 6], kind: i % 4, rise: 10 });
  }
  for (const s of SIDES) shells.push({ x: s * 13, y: 3.6, z: -30, t: 2.2, r: 5.5, c: 0xffc040, c2: 0xffffff, kind: 3, rise: 10 });
  const fw = H.add(fireworks(shells, { per: 90, size: 0.11 }));
  const cannons = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, x = cx + Math.cos(a) * (cr - 0.5), z = cz + Math.sin(a) * (cr - 0.5); cannons.push({ x, y: 0.5, z, dx: -Math.cos(a) * 0.4, dz: -Math.sin(a) * 0.4, t: (i % 3) * 0.25 }); }
  const conf = H.add(confetti(cannons, { per: 130, rain: 450, box: [cx, cz - 1, 12, 11], life: 8 }));
  conf.visible = false;
  const jets = [];
  for (let i = 0; i < 12; i++) { const a = PI + (i / 11) * PI, x = cx + Math.cos(a) * (cr + 0.6), z = cz + Math.sin(a) * (cr + 0.6); if (Math.abs(x) > 4) jets.push([x, 0.8, z]); }
  for (const s of SIDES) for (let i = 0; i < 2; i++) jets.push([s * (8.5 + i * 7), TY, GZ + 2.3]);
  const fount = H.add(fountains(jets, { h: 4, per: 90 }));
  // the crown of light that descends over the challenger
  const tiara = H.part((P) => crown3d(P, 1.0), mx, 6, mz, { cast: false }); tiara.visible = false;
  const glory = H.pillarOfLight(1.4, 30, 0xffd070, 0.35);
  const crest = H.add(sigil((g, R) => runeCircle(g, R, 16, (g2, r) => { laurel(g2, r * 0.85); crown(g2, r * 0.55); }), 0xffc050, 1.6), cx, 0.06, midz);
  crest.rotation.x = -PI / 2; crest.visible = false;
  const ring = H.ring(0xffc050, 0.55), ring2 = H.ring(0xfff0d0, 0.35), ring3 = H.ring(0x8090ff, 0.8);
  const shower = H.burst({ n: 220, col: [0xffc040, 0xffffff, 0xff80a0, 0x80c0ff], r: 9, up: 8, grav: 7, size: 0.13, mode: 1, stretch: 2.5 });
  const nova = H.burst({ n: 140, col: 0xffc050, col2: 0xffffff, r: 12, up: 1.5, size: 0.12, mode: 3, stretch: 3 });
  const motes = H.burst({ n: 80, col: 0xffe0a0, col2: 0xffffff, r: 3, up: 4, size: 0.1, mode: 1, seed: 9 });

  let T = -1, spin = 0, flap = 0, cheer = 0, glowK = 0, party = 0;
  const who = () => (G.player && G.area === H.A ? [G.player.x, G.player.z] : [mx, mz]);
  let at = [mx, mz];
  const celebrate = (t) => {
    const on = t >= 0 && t < 9;
    fw.visible = on; conf.visible = on && t < 8;
    fw.material.uniforms.uT.value = t; conf.material.uniforms.uT.value = t;
    party = on ? smooth(0, 0.4, t) * (1 - smooth(4, 8, t)) : 0;
    fount.visible = party > 0.01; fount.material.uniforms.uG.value = party;
    const c = on ? smooth(0.1, 1.3, t) : 0, out = on ? 1 - smooth(2.9, 3.7, t) : 0;
    tiara.visible = on && out > 0.01 && t > 0.1;
    tiara.position.set(at[0], lerp(10, 2.4, ease.out(c)) + (1 - out) * 1.5, at[1]); tiara.scale.setScalar(Math.max(0.01, lerp(1.4, 0.5, c) * out)); tiara.rotation.y = t * 2.5;
    glory.position.set(at[0], 0, at[1]); setA(glory, on ? pulse(clamp(t / 3.4, 0, 1), 0.15, 0.6) * 0.7 : 0);
    crest.visible = on && party > 0.01; crest.material.uniforms.uA.value = party * 0.2; crest.scale.setScalar(lerp(2, 7, ease.out(clamp(t / 1.2, 0, 1))));
    shower.set(on ? (t - 1.2) / 1.8 : 1, at[0], 0.5, at[1]);
    if (on) { H.ripple(ring, t / 1.2, at[0], at[1], 16); H.ripple(ring2, (t - 1.2) / 1.2, at[0], at[1], 18); H.sweep((t - 1.2) / 1.5, at[0], at[1], 30, 0.35); }
    setLight(H.U, 1, at[0], 4, at[1], 14, 0xffc870, party * 0.2);
  };
  H.pose((k) => { balls.visible = k > 0.5; });
  let eye = null;
  const aim = () => {
    if (!eye || G.area !== H.A) { fw.position.set(at[0], 4.3, at[1] + 12); fw.rotation.y = 0; return; }
    const e = eye.getWorldDirection(new THREE.Vector3());
    fw.position.set(eye.position.x, clamp(eye.position.y, 1, 30) + clamp(e.y + 0.2, -0.3, 0.5) * 30, eye.position.z); fw.rotation.y = Math.atan2(-e.x, -e.z);
  };
  H.tick((dt, t, cam) => {
    eye = cam || eye;
    if (T >= 0 && !H.st.holding) { T += dt; celebrate(T); if (T > 9) { T = -1; celebrate(-1); H.U.uChase.value = 0; } }
    const ex = Math.max(H.st.excite, party);
    glowK = damp(glowK, party, 4, dt);
    skyU.uGlory.value = glowK; H.A.light.env.sunPower = H.envBase.sunPower * (1 - glowK * 0.3);
    cheer = damp(cheer, ex, 5, dt);
    H.U.uExcite.value = Math.max(H.st.excite, party * 0.25);
    if (T >= 0) H.U.uChase.value = party;
    spin += dt * (1 + cheer * 4); flap += dt * (0.8 + cheer * 2);
    halo.rotation.z = spin * 0.05;
    wings.forEach((w, i) => { w.rotation.z = SIDES[i] * (Math.sin(flap) * 0.03 + cheer * 0.1); });
    gyro[0].rotation.set(spin * 0.9, spin * 0.5, 0); gyro[1].rotation.set(-spin * 0.6, 0.5, spin * 0.7);
    orb.position.y = orbY + Math.sin(t * 1.5) * 0.08; orb.scale.setScalar(1 + cheer * 0.3 + Math.sin(t * 3) * 0.03);
    setA(fameBeam, Math.max(H.st.open * 0.3, party * 0.6, H.st.excite * 0.4 * H.st.open));
    const bu = beams.material.uniforms; bu.uPh.value += dt * (0.6 + cheer * 2.5); bu.uG.value = 0.1 + cheer * 0.1 + H.st.open * 0.03;
  });
  H.reset = () => { H.A.light.env.sunPower = H.envBase.sunPower; T = -1; H.st.holding = false; celebrate(-1); glowK = cheer = 0; for (const b of [shower, nova, motes]) b.set(1); for (const r of [ring, ring2, ring3]) setA(r, 0); };

  H.on('intro', 1.4, (k) => {
    H.excite(pulse(k, 0.3, 0.7)); H.U.uChase.value = pulse(k, 0.2, 0.7);
    nova.set((k - 0.2) / 0.8, bx, 0.1, bz); H.ripple(ring3, (k - 0.15) / 0.8, bx, bz, 16); H.ripple(ring, (k - 0.3) / 0.7, bx, bz, 12); H.sweep((k - 0.15) / 0.85, bx, bz, 24, 0.5);
  });
  H.on('defeat', 1.4, (k) => {
    H.excite(pulse(k, 0.2, 0.6));
    motes.set(k, bx, 0, bz); H.ripple(ring, k / 0.8, bx, bz, 16); H.ripple(ring2, (k - 0.2) / 0.8, bx, bz, 12); H.sweep(k, bx, bz, 24, 0.5);
    H.unseal(k, 0.3, 1);
  });
  // Oak arrives: the running lights chase up the processional way
  H.on('oak', 1.2, (k) => {
    H.U.uChase.value = pulse(k, 0.3, 0.6);
    H.sweep(k, L.oakFrom[0], L.oakFrom[1], Math.hypot(L.oak[0] - L.oakFrom[0], L.oak[1] - L.oakFrom[1]) + 4, 0.7);
    motes.set((k - 0.4) / 0.6, L.oak[0], 0, L.oak[1]);
  });
  H.on('crown', 3, (k) => { T = k * 3; celebrate(T); },
    () => { at = who(); aim(); H.st.holding = true; },
    () => { H.st.holding = false; if (clock.skip || G.noRender) { T = -1; celebrate(-1); H.U.uChase.value = 0; } });
});
