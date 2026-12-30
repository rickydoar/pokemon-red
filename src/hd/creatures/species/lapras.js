// Lapras: a gentle plesiosaur with a knobbed shell, curled ears and a long cream-throated neck.
import * as THREE from 'three';
import { make, channels, makeFx, Lag, Chain, poseTail, keepAbove, euler, burst, clamp, lerp, smooth, add, sub, mul, mix, norm, cross, dot, ramp, sweep, stations, lathe, curlEar, grid, curve, A, V, f5, g2, g3, decal, surf, TAU, chainSkin, PART } from '../families/lapras.js';

const NECK = [[0, 0.16, 0.08], [0, 0.25, 0.2], [0, 0.37, 0.255], [0, 0.5, 0.255], [0, 0.63, 0.235], [0, 0.75, 0.25]];
const neckR = ramp([[0, 0.16], [0.2, 0.13], [0.4, 0.098], [0.6, 0.078], [0.8, 0.07], [1, 0.072]]);
const NC = curve(NECK), NN = 5;
const neckAt = (t) => A(NC.getPointAt(t));
const NS = Array.from({ length: 61 }, (_, i) => neckAt(i / 60));
const NK = Array.from({ length: NN }, (_, i) => 'nk' + i);
const HC = [0, 0.815, 0.28], HS = 1.18;
const H = (x, y, z) => [HC[0] + x * HS, HC[1] + y * HS, HC[2] + z * HS];
const HR = (x, y, z) => [x * HS, y * HS, z * HS];

// shell
const SC = [0, 0.2, -0.1], SR = [0.275, 0.26, 0.31];
const rimY = (a) => {
  const c = Math.cos(a); // 1 front, -1 back
  return 0.165 + 0.14 * smooth(0.3, 1, c) + 0.035 * smooth(0.4, 1, -c) + 0.018 * Math.cos(a * 7);
};
const shellPt = (a, v) => {
  // v 0 apex .. 1 rim
  const end = Math.acos(clamp((rimY(a) - SC[1]) / SR[1], -0.95, 0.95)), th = v * end;
  const s = Math.sin(th), flare = 1 + 0.035 * Math.cos(a * 7) * v ** 3;
  return [SC[0] + Math.sin(a) * s * SR[0] * flare, SC[1] + SR[1] * Math.cos(th), SC[2] + Math.cos(a) * s * SR[2] * flare];
};
const shellN = (a, v) => {
  const e = 0.01, p = shellPt(a, v), n = cross(sub(shellPt(a, v + e), shellPt(a, v - e)), sub(shellPt(a + e, v), shellPt(a - e, v)));
  return dot(n, sub(p, SC)) < 0 ? mul(n, -1) : n;
};

// flippers
const FIN = { root: [0.13, 0.13, 0.1], yaw: 0.95, len: 0.47, w: 0.1, th: 0.042, sweep: 0.16, roll: 0.2 };
const RFIN = { root: [0.13, 0.11, -0.25], yaw: 2.2, len: 0.35, w: 0.082, th: 0.034, sweep: 0.08, roll: 0.2 };
const finPath = (f) => {
  const d = [Math.sin(f.yaw), 0, Math.cos(f.yaw)], back = [Math.cos(f.yaw), 0, -Math.sin(f.yaw)];
  return [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const p = add(add(f.root, d, f.len * t), back, f.len * f.sweep * t * t);
    p[1] = lerp(f.root[1], 0.035, smooth(0.1, 1, t)) + 0.025 * Math.sin(t * Math.PI);
    return p;
  });
};
const F = {};
const EAR = { at: H(0.098, 0.07, -0.055), n: [0.8, 0.12, 0.6], r: 0.064 * HS };

const def = {
  id: 'lapras', size: 2.6, height: 1.0, radius: 0.5, center: 0.48,
  res: 0.005, tris: 7500, floor: 0.005, blend: 0.05, skinSoft: 0.03, aoReach: 0.12,
  base: { c: 0x5ab6f0, c2: 0x48a2e4, lo: 0.05, hi: 0.7 },
  colors: {
    cream: { c: 0xfff0c4, c2: 0xf2dca8, lo: 0.0, hi: 0.6 },
    spot: 0x3878c4,
    shell: { c: 0xb6acb6, c2: 0x9c92a2, lo: 0.15, hi: 0.5 },
    rim: 0xccc4cc,
  },
  shiny: { base: { c: 0xc884ec, c2: 0xb068dc }, spot: 0x9448b8, shell: { c: 0xa0c8c8, c2: 0x80acb0 }, rim: 0xbcdcde },
  shinyEyes: { color: 0x5a3a6a, color2: 0x9a70b0, color3: 0x24142e },
  line: 0x1e3458, ao: 0x98a8d8, shinyAO: 0xb0a0d8, shinyLine: 0x3a2458, glow: 0x90e8ff,
  mouthBone: 'skull', mouthAt: H(0, -0.06, 0.19),
  build(S) {
    S.bone('pelvis', 'root', [0, 0.16, -0.08]);
    S.ball([0, 0.14, -0.09], [0.24, 0.135, 0.29]);
    S.ball([0, 0.22, -0.1], [0.2, 0.14, 0.23], { k: 0.05 });
    S.ball([0, 0.16, 0.1], [0.18, 0.14, 0.17], { k: 0.08 });
    // tail
    S.bone('tl0', 'pelvis', [0, 0.13, -0.3]); S.bone('tl1', 'tl0', [0, 0.1, -0.43]);
    S.limb([0, 0.13, -0.3], [0, 0.1, -0.43], 0.13, 0.075, { bone: 'tl0', k: 0.08, flat: 0.8 });
    S.limb([0, 0.1, -0.43], [0, 0.06, -0.56], 0.075, 0.015, { bone: 'tl1', k: 0.02, flat: 0.8 });
    // neck
    for (let i = 0; i < NN; i++) S.bone(NK[i], i ? NK[i - 1] : 'pelvis', neckAt(i / NN));
    const K = 20;
    for (let i = 0; i < K; i++) S.limb(neckAt(i / K), neckAt((i + 1) / K), neckR(i / K), neckR((i + 1) / K), { bone: NK[Math.min(NN - 1, Math.floor((i / K) * NN))], k: i ? 0.004 : 0.08 });
    S.bone('skull', NK[NN - 1], H(0, -0.06, -0.02));
    S.ball(H(0, 0.012, -0.005), HR(0.112, 0.106, 0.118), { k: 0.06 });
    S.limb(H(0, 0.0, 0.03), H(0, -0.036, 0.135), 0.096 * HS, 0.056 * HS, { k: 0.07, flat: 0.9 });
    S.ball(H(0, -0.04, 0.14), HR(0.06, 0.045, 0.048), { k: 0.035 });
    S.limb(H(0, -0.05, 0.0), H(0, -0.058, 0.12), 0.07 * HS, 0.038 * HS, { k: 0.035 });
    S.both(() => S.ball(H(0.05, -0.03, 0.0), HR(0.062, 0.062, 0.08), { k: 0.04 }));
    // horn
    S.limb(H(0, 0.075, 0.065), H(0, 0.128, 0.105), 0.03 * HS, 0.014 * HS, { k: 0.03 });
    F.eye = surf(S, H(0, 0.0, 0.03), [0.72, 0.14, 0.68]);
    F.nose = surf(S, H(0, -0.035, 0.13), [0.42, 0.15, 1]);
    S.both(() => {
      S.bone('earL', 'skull', H(0.07, 0.05, -0.04));
      for (const [n, f] of [['fa', FIN], ['fb', RFIN]]) {
        const P = finPath(f);
        S.bone(n + '0L', 'pelvis', P[0]); S.bone(n + '1L', n + '0L', P[1]); S.bone(n + '2L', n + '1L', P[2]);
      }
    });
    S.eyes({ at: [0, -9, 0], n: [0, 0, 1], depth: 0.01, color: 0x4a3028, color2: 0x8a6048, color3: 0x1a1010 });
    S.mouth({ at: def.mouthAt, none: true, inside: 0xa83a48, tongue: 0xf08a90 });
    def.glsl = glsl(); def.glslFace = face();
  },
  edit(v) {
    const [x, y, z] = v.p;
    if (v.bone.startsWith('nk') || (v.bone === 'skull' && y < HC[1] - 0.04)) {
      let best = 1e9, bt = 0;
      for (let i = 0; i <= 60; i++) { const p = NS[i], d = Math.hypot(x - p[0], y - p[1], z - p[2]); if (d < best) { best = d; bt = i / 60; } }
      if (v.bone !== 'skull' || (bt < 0.98 && z < HC[2] + 0.03)) {
        if (bt > 0.75) { const k = smooth(0.82, 1, bt); v.skin = k > 0 ? [[NK[NN - 1], 1 - k], ['skull', k]] : chainSkin(['pelvis', ...NK], bt * NN + 1); }
        else v.skin = chainSkin(['pelvis', ...NK], bt * NN + 1);
      }
    }
    // shade under the shell rim
    const a = Math.atan2(x - SC[0], z - SC[2]), rr = Math.hypot((x - SC[0]) / SR[0], (z - SC[2]) / SR[2]), dy = rimY(a) - y;
    if (rr < 1.3 && dy > -0.05 && dy < 0.08) v.ao *= lerp(0.72, 1, smooth(0, 0.08, dy));
  },
  soften: { iters: 6, amount: 0.5 },
  mesh(M) {
    const NU = 56, sh = { id: PART.shell, skin: 'pelvis' };
    grid(M, NU, 11, (u, v) => ({ p: shellPt(u * TAU, v), x: [v, 0, 0], ao: lerp(1, 0.85, smooth(0.8, 1, v)) }), (p) => sub(p, SC), { wrap: true, base: sh });
    // rolled rim
    M.grid(NU, 8, (u, v) => {
      const a = u * TAU, p = shellPt(a, 1), out = norm([Math.sin(a) / SR[0], 0, Math.cos(a) / SR[2]]), b = v * TAU, r = 0.025;
      return { p: add(add(p, out, 0.002 + Math.cos(b) * r), [0, 1, 0], Math.sin(b) * r), x: [1, 1, Math.sin(b)] };
    }, { wrap: true, base: sh });
    grid(M, NU, 1, (u, v) => { const p = shellPt(u * TAU, 1); return { p: mix(p, [SC[0], p[1] - 0.01, SC[2]], v * 0.3), x: [1, 1, -1], ao: 0.6 }; }, () => [0, -1, 0], { wrap: true, base: sh });
    // blunt knobs with flared roots
    const knob = (a, v, r, h) => {
      const p = shellPt(a, v), n = v === 0 ? [0, 1, 0] : norm(mix(shellN(a, v), [0, 1, 0], 0.12));
      const prof = [[2.2, -0.45], [1.85, -0.1], [1.5, 0.1], [1.25, 0.3], [1.08, 0.52], [0.95, 0.74], [0.84, 0.9], [0.64, 1.0], [0.35, 1.05], [0, 1.06]].map(([k, t]) => [k * r, t * h]);
      lathe(M, p, n, prof, 12, (t) => ({ x: [t, 2, 0], ao: lerp(0.8, 1, smooth(0, 0.4, t)) }), sh);
    };
    knob(0, 0, 0.034, 0.08);
    for (let i = 0; i < 4; i++) knob(Math.PI / 4 + (i * TAU) / 4, 0.37, 0.03, 0.058);
    for (let i = 0; i < 7; i++) knob((i * TAU) / 7, 0.7, 0.029, 0.05);

    M.both(() => {
      curlEar(M, EAR.at, EAR.n, EAR.r, { id: PART.ear, skin: 'earL', thick: 0.55, nu: 22, nv: 10 });
      for (const [n, f] of [['fa', FIN], ['fb', RFIN]]) {
        const st = stations(finPath(f), 16, [0, 1, 0]);
        // roll the blade so its leading edge rides higher
        const lead = f.yaw < 1.57 ? 1 : -1;
        for (const S of st) {
          const fwd = dot(S.S, [0, 0, 1]) > 0 ? 1 : -1, ang = f.roll * fwd * smooth(0, 0.5, S.t) * (lead > 0 ? 1 : 0.6);
          const q = new THREE.Quaternion().setFromAxisAngle(V(S.T), ang);
          S.S = A(V(S.S).applyQuaternion(q)); S.N = A(V(S.N).applyQuaternion(q)); S.fwd = fwd;
        }
        const wid = ramp([[0, 0.6], [0.2, 0.78], [0.45, 1], [0.68, 0.86], [0.86, 0.52], [1, 0.06]]);
        const names = ['pelvis', n + '0L', n + '1L', n + '2L'];
        sweep(M, st, 14, (_, t, j, ca, sa) => {
          if (j === 16) return [0, 0];
          const w = f.w * wid(t), th = f.th * lerp(1.25, 0.3, t) * (t > 0.85 ? lerp(1, 0.3, (t - 0.85) / 0.15) : 1);
          const c = ca * st[j].fwd; // +1 leading edge
          return [ca * w * (c > 0 ? 0.85 : 1.15), sa * th * (sa > 0 ? 1.2 : 0.75) * (1 + 0.25 * c)];
        }, (t) => ({ skin: chainSkin(names, t * 4 + 0.6), ao: lerp(0.75, 1, smooth(0.05, 0.3, t)) }), { id: PART.extra });
      }
    });
  },
};

function neckGLSL() {
  // neck center z and radius by height
  const pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10, p = neckAt(t); pts.push([p[1], p[2], neckR(t)]); }
  let body = `vec2 r = ${g2(pts[0][1], pts[0][2])};\n`;
  for (let i = 1; i < pts.length; i++) body += `r = mix(r, ${g2(pts[i][1], pts[i][2])}, clamp((y-${f5(pts[i - 1][0])})/${f5(pts[i][0] - pts[i - 1][0])},0.,1.));\n`;
  return `vec2 neckAt(float y){ ${body} return r; }\n`;
}

function glsl() {
  // spots on the neck by height and angle from the front
  const onNeck = (y, a, r) => {
    let i = 0; while (i < 59 && NS[i][1] < y) i++;
    const R = neckR(i / 60); return [[Math.sin(a) * R, y, NS[i][2] + Math.cos(a) * R], r];
  };
  const spots = [
    onNeck(0.66, 1.9, [0.02, 0.024, 0.014]), onNeck(0.615, 1.6, [0.015, 0.011, 0.01]),
    onNeck(0.36, 1.05, [0.025, 0.034, 0.022]), onNeck(0.3, 1.2, [0.02, 0.013, 0.012]),
    [[0.235, 0.115, -0.07], [0.05, 0.022, 0.036]], [[0.235, 0.1, -0.005], [0.05, 0.011, 0.013]],
  ];
  return /* glsl */`
  vec3 skin = rPal(0, p.y), cream = rPal(1, p.y);
  float id = floor(vX.w+.5);
  gSpec = .04;
  vec3 hl = (p - ${g3(HC)})/${f5(HS)};
  float ma = atan(abs(hl.x)*1.5, hl.z-.02+1e-6);
  float mt = clamp(ma/1.7, 0., 1.2);
  float my = -.06 + .014*mt*mt + .024*smoothstep(.6,1.,mt);
  if (id < .5) {
    col = skin;
    // cream throat, belly and chin
    vec2 nk = neckAt(p.y);
    float na = atan(q.x, p.z-nk.x+1e-6);
    float throat = (na - mix(.75, .62, smoothstep(.25,.6,p.y)))*nk.y;
    throat = max(throat, p.y-${f5(HC[1] - 0.09)});
    throat = max(throat, (hl.y-my)*${f5(HS)});
    float belly = p.y - (.06 + .06*smoothstep(-.05,.25,p.z));
    float d = cSmin(throat, belly, .06);
    // the chin narrows back into the throat below the corner of the mouth
    float lim = 1.74 - .95*smoothstep(.012,.1,my-hl.y);
    float chin = max(rSmax(hl.y-my, (ma-lim)*.07, .01), -.16-hl.y)*${f5(HS)};
    d = cSmin(d, chin, .02);
    col = mix(col, cream, lFill(d));
    float sp = 9.;
    ${spots.map(([c, r]) => `sp = min(sp, rEll3(q-${g3(c)}, ${g3(r)}));`).join('\n    ')}
    col = mix(col, uPal[2], lFill(max(sp, .01-d))*.9);
  } else if (id < 4.5) {
    col = skin;
    vec2 e = vX.xy*vec2(-1.,1.); float front = smoothstep(.1,.4,vX.z);
    float g = lCurl(e, 1.3, .14, .7, -2.4);
    col = mix(col, col*vec3(.85,.9,1.), (1.-smoothstep(.1,.6,length(e-vec2(.06,.04))))*front*.6);
    col = mix(col, uLine*1.4, lFill((g-.04)*.06)*front*.7);
  } else if (id < 7.5) {
    col = rPal(3, p.y); gSpec = 0.;
    col *= .95+.08*texture2D(uNoise, p.xz*1.7+p.y*.9).r;
    if (vX.y > 1.5) col = mix(col, uPal[4], smoothstep(.5,1.,vX.x)*.6);
    else if (vX.y > .5) col = mix(uPal[4]*.9, uPal[4], smoothstep(-.6,.6,vX.z));
  } else {
    col = mix(skin, cream, lFill((vX.z+.3)*.03));
  }`;
}

function face() {
  const n = norm(mix(F.eye.n, [0.5, 0.05, 1], 0.25));
  return /* glsl */`
  if (hl.z > -.08 && hl.y < .03 && hl.y > -.14) {
    // mouth
    float s = hl.y-my, t = ma/1.7;
    float op = uFace.x;
    float prof = sqrt(max(1.-t*t*1.7,0.));
    float lo = -.036*op*prof, hi = .006*op*prof;
    float inD = max(max(lo-s, s-hi), (t-.77)*.1);
    float ok = smoothstep(.02,.15,op);
    float lineD = max(abs(s)-.0028*(1.-.5*smoothstep(.7,1.,t)), (t-1.)*.1);
    col = mix(col, uLine, max(lFill(lineD), lFill(inD-.0025)*ok)*.9);
    float v = clamp((s-lo)/max(hi-lo,1e-4),0.,1.);
    vec3 inner = mix(uMouth*1.4, uMouth*.6, v);
    inner = mix(inner, uTongue, lFill((length(vec2(t*1.4, (v+.1)*1.3))-.7)*.03));
    float inM = lFill(inD)*ok; col = mix(col, inner, inM); gIn = inM;
    // nostril
    vec3 nd = q-${g3(F.nose.p)};
    col = mix(col, uLine, lFill(cEll(vec2(nd.x*.8-nd.z*.6, nd.y), vec2(.006,.0035)))*step(length(nd),.02)*.8);
  }
  {
  ${decal('e', F.eye.p, n)}
  vec2 er = vec2(.04,.031); const float S = .031;
  if (abs(ed) < .06 && length(e) < .1) {
    float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w;
    float bl = 1.-smoothstep(0., S*.9, length((e-vec2(er.x*.5,-er.y*1.25))*vec2(.7,1.4))); col = mix(col, vec3(1.,.3,.35), bl*.4*uFace.y);
    e = cRot(.12)*e; er *= 1.+uEye2.z*.08;
    // almond: narrow toward the snout, full at the back
    vec2 ee = e - vec2(.004,0.); float fr = clamp(-ee.x/er.x,0.,1.2);
    ee.y = (ee.y + fr*er.y*.25)*(1.+.55*fr);
    float shape = rSmax(cEll(ee, er*vec2(1.08,1.05)), -e.y-er.y*.7+e.x*.08, .008);
    float ux = clamp(e.x/er.x,-1.2,1.2), bow = max(1.-ux*ux,0.), ob = 1.-blink, cy = -er.y*.3;
    float top = mix(er.y*1.2, cy, blink) - angry*er.y*(.45-.45*ux)*ob + bow*er.y*mix(.15,-.12,blink);
    float bot = mix(-er.y*1.2, cy, blink) + bow*er.y*mix(-.15,-.12,blink) + happy*.4*er.y*ob;
    float ap = max(shape, max(e.y-top, bot-e.y));
    float emote = smoothstep(.35,.6,max(happy,hurt)), vis = (1.-emote)*(1.-smoothstep(.88,1.,blink));
    float ins = lFill(ap)*vis;
    vec3 ec = mix(uWhite, uWhite*vec3(.7,.72,.86), smoothstep(-S*.5,-S*.05,max(e.y-top, e.y<0.?-1.:shape))*.5);
    vec2 ip = e - er*vec2(.28,-.02) - vec2(uEye2.x*side, uEye2.y)*er*.12;
    vec2 ir = vec2(.021,.03);
    float idd = cEll(ip, ir), gy = ip.y/ir.y;
    vec3 ic = mix(uIris2, uIris, smoothstep(-.9,-.1,gy)); ic = mix(ic, uIris3, smoothstep(0.,.8,gy));
    ec = mix(ec, ic, lFill(idd));
    ec = mix(ec, vec3(.01,.008,.01), lFill(cEll(ip-vec2(0.,.002), ir*vec2(.55,.65))));
    vec2 gp = vec2(ip.x*side, ip.y);
    float gl = max(lFill(cEll(gp-vec2(.006,.009-angry*.004), vec2(.0055,.0085))), lFill(length(gp+vec2(.007,.012))-.0025));
    ec = mix(ec, vec3(1.), gl); gGlint = gl*ins;
    float ow = mix(.0018,.0065,smoothstep(-er.y*.6,er.y*.6,e.y));
    float outline = lFill(max(shape-ow, max(e.y-top-.0065, bot-e.y-.002)))*vis;
    float closed = lFill(max(abs(e.y-(cy-bow*er.y*.12))-S*.1*(.35+.65*bow), abs(e.x)-er.x))*smoothstep(.8,.95,blink)*(1.-emote);
    col = mix(col, uLine*.4, max(outline,closed));
    col = mix(col, ec, ins); gEye = ins;
    col = mix(col, uLine*.4, lFill(lHappy(e, S*.85, S*.13))*smoothstep(.35,.6,happy)*(1.-smoothstep(.35,.6,hurt)));
    col = mix(col, uLine*.4, lFill(lHurt(e, S*.85, S*.14))*smoothstep(.35,.6,hurt));
    // brow
    vec2 b = e - vec2(.004, er.y*1.35 - angry*.006);
    b = cRot(-angry*.4)*b;
    float bd = abs(b.y + 9.*b.x*b.x) - .0018*(1.-smoothstep(.01,.03,abs(b.x)));
    col = mix(col, uLine, lFill(max(bd, abs(b.x)-.03))*.6);
  }
  }`;
}

// ---------------------------------------------------------------- animation
// nk: neck curl forward. up/fw: front flippers. rup: rear flippers. rear: lift the chest.
const K = channels({ nk: 'aux', frost: 'aux2', sing: 'fold', rup: 'flap', rear: 'beat', tuck: 'jaw' });
const C = K.clip;
const crouch = { nk: 0.5, hp: 0.3, sq: 0.08, up: -0.1 };
const wind = { z: -0.05, nk: -0.6, hp: 0.1, rear: 0.5, up: 0.7, fw: -0.3, angry: 0.8, mouth: 0.4, sq: 0.04 };
const strike = { z: 0.12, nk: 0.7, hp: -0.3, rear: 0.1, up: 0.2, fw: 0.5, angry: 1, mouth: 0.8, sq: -0.05, rup: 0.3 };
const inhale = { z: -0.03, nk: -0.6, hp: -0.2, rear: 0.35, up: 0.5, angry: 0.6, mouth: 0.3, frost: 0.6, glow: 0.4, puff: 1 };
const exhale = { z: 0.04, nk: 0.55, hp: -0.4, rear: 0.1, up: 0.3, fw: -0.4, angry: 1, mouth: 1.1, frost: 1, glow: 0.5, shake: 0.4 };
const hitP = { z: -0.06, nk: -0.6, hp: -0.3, hr: 0.25, side: 0.1, sq: 0.08, hurt: 1, mouth: 0.7, up: 0.6, rup: 0.4 };
const cheer = { y: 0.06, nk: -0.3, hp: -0.3, rear: 0.4, up: 0.9, rup: 0.5, happy: 1, mouth: 0.9, blush: 1, sing: 1, wag: 1.5 };
const land = { sq: 0.08, nk: 0.1, up: 0.1, happy: 1, mouth: 0.5, blush: 1, sing: 1, wag: 1.5 };
const ko = { down: 1, blink: 1, mouth: 0.2 };
const brace = { tuck: 1, nk: 0.1, hp: 0.3, sq: 0.08, up: 0.8, fw: 0.55, blink: 0.6, angry: 0.6 };
const focus = { nk: -0.35, hp: -0.35, rear: 0.3, up: 0.6, rup: 0.3, angry: 0.8, mouth: 0.5, frost: 1, glow: 1, shake: 0.6, puff: 1 };
const call = { nk: -0.4, hp: -0.3, rear: 0.6, up: 0.9, fw: 0.2, rup: 0.3, mouth: 1, angry: 0.5, frost: 0.8, glow: 0.4, wag: 1 };
const atk = K.act(0.8, 0.6, wind, strike, { ...strike, z: 0.1, nk: 0.6, mouth: 0.4 });
const sht = K.act(1.0, 0.8, inhale, exhale, { ...exhale, shake: 0.25 }, [0.28, 0.4, 0.78], [0.15, 0.7]);

def.glslHead = neckGLSL();
def.anim = {
  plan: 'serpent', fall: 'custom', squash: 0.6, energy: 0.6, breath: 2,
  battle: K.full({ nk: 0.12, hp: -0.05, up: 0.15, angry: 0.35, wag: 0.3 }),
  windup: K.full(wind), strike: K.full(strike),
  clips: {
    intro: C(1.4, [[0, { ...crouch, sq: 0.14, blink: 1 }], [0.18, crouch], [0.42, { ...call, shake: 0.4 }, 'back'], [0.78, { ...call, shake: 0.2, up: 0.7 }], [1, {}]]),
    attack: atk.slow, shoot: sht.slow,
    charge: C(1.1, [[0, {}], [0.25, { ...focus, glow: 0.4, frost: 0.5, nk: 0.2, hp: 0.1, blink: 0.5 }, 'out'], [0.85, focus], [1, {}]]),
    hit: C(0.6, [[0, { ...hitP, sq: 0.12 }], [0.2, hitP, 'out'], [0.55, { nk: 0.2, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]], { scaled: true }),
    faint: C(1.3, [[0, hitP], [0.25, { ...hitP, hurt: 0.5, blink: 0.5, up: 0.3 }, 'out'], [0.45, { down: 0.3, blink: 0.8, nk: 0.2 }], [0.78, ko, 'in'], [0.88, { ...ko, sq: 0.05 }, 'out'], [1, ko]], { hold: true }),
    guard: C(0.9, [[0, {}], [0.2, { ...brace, glow: 0.3 }, 'back'], [0.75, brace], [1, {}]]),
    happy: C(1.6, [[0, {}], [0.12, land, 'out'], [0.3, { ...cheer, hr: 0.2 }, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: -0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]),
    taunt: C(1.8, [[0, {}], [0.25, { nk: -0.3, hp: -0.35, hr: 0.2, sing: 1, mouth: 0.6, happy: 1, up: 0.4 }], [0.75, { nk: -0.3, hp: -0.35, hr: -0.2, sing: 1, mouth: 0.6, happy: 1, up: 0.5 }], [1, {}]]),
  },
  fast: { attack: atk.fast, shoot: sht.fast },
  fidgets: [
    C(3.4, [[0, {}], [0.2, { nk: -0.25, hp: -0.35, hr: 0.15, sing: 1, mouth: 0.6, blink: 1 }], [0.5, { nk: -0.3, hp: -0.4, hr: -0.15, sing: 1, mouth: 0.7, blink: 1 }], [0.8, { nk: -0.2, hp: -0.3, hr: 0.1, sing: 1, mouth: 0.5, blink: 1 }], [1, {}]]),
    C(3.0, [[0, {}], [0.2, { hyaw: 0.8, hr: 0.1 }], [0.45, { hyaw: 0.8, hr: 0.1 }], [0.65, { hyaw: -0.7, hr: -0.1 }], [0.85, { hyaw: -0.7 }], [1, {}]]),
    C(2.4, [[0, {}], [0.25, { upL: 0.8, hr: 0.25, happy: 1, mouth: 0.4 }], [0.4, { upL: 0.4, hr: 0.25, happy: 1, mouth: 0.4 }], [0.55, { upL: 0.8, hr: 0.25, happy: 1, mouth: 0.4 }], [0.7, { upL: 0.4, hr: 0.2, happy: 1 }], [1, {}]]),
  ],
};

def.fx = (ctx) => [
  makeFx('frost', ctx.B.pelvis, [0, 0.25, 0.1], { R: 0.42, size: 0.06, c0: [0.5, 1.2, 1.8], c1: [0.8, 0.9, 2.0], n: 16 }),
  makeFx('frost', ctx.B.skull, [0, 0.05, 0.15], { R: 0.12, size: 0.06, c0: [0.5, 1.2, 1.8], c1: [0.8, 0.9, 2.0], n: 6 }),
];
def.post = (ctx, r, dt) => {
  const o = ctx.o, fr = K.get(o, 'frost');
  ctx.fx[0].set(ctx.t, fr, 0, dt);
  ctx.fx[1].set(ctx.t, fr * 0.6, K.get(o, 'sing'), dt);
};

const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
def.setup = (r) => {
  r.tail = new Chain(r, ['tl0', 'tl1'], [0, 0.06, -0.56]);
  r.core = [r.B.pelvis];
  r.lag = new Lag(50, 7); r.ph = 0; r.gait = 0;
  r.fins = [];
  for (const [s, sg] of [['L', 1], ['R', -1]]) for (const [n, f, rear] of [['fa', FIN, false], ['fb', RFIN, true]]) {
    const P = finPath(f), d = V(sub(P[4], P[0])); d.x *= sg; d.y = 0; d.normalize();
    const lift = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize();
    r.fins.push({ s, sg, rear, lift, b: [0, 1, 2].map((i) => r.B[n + i + s]) });
  }
};
const UP = new THREE.Vector3(0, 1, 0), PIV = new THREE.Vector3(0, 0.05, -0.3);
def.pose = (r, ctx, o) => {
  const B = r.B, t = ctx.t, dt = ctx.dt, mv = ctx.mv, dn = clamp(o.down, 0, 1), live = 1 - dn;
  const nk = K.get(o, 'nk') + o.lean, rear = K.get(o, 'rear') * live, tuck = K.get(o, 'tuck'), rup = K.get(o, 'rup');
  r.ph += dt * (1.6 + o.wag * 3 + mv * 4); r.gait += dt * 7 * (mv > 0.01 ? 1 : 0);
  const gs = Math.sin(r.gait);
  const L = r.lag.step(o.hx + o.side * 0.3 + o.hyaw * 0.05, o.y - o.sq * 0.3 + rear * 0.1, o.z + o.hz + nk * 0.15, dt, 10);
  const P = B.pelvis;
  P.position.x += o.hx; P.position.z += o.hz; P.position.y += Math.max(0, o.hy) + (0.012 + 0.012 * Math.cos(r.gait)) * mv;
  euler(P.quaternion, -rear * 0.4 + o.tilt, o.twist * 0.5, (o.side + gs * 0.03 * mv) * live + dn * 0.12);
  // rear up about the tail end
  _a.subVectors(PIV, P.userData.bind); _b.copy(_a).applyQuaternion(P.quaternion); P.position.add(_a.sub(_b));
  r.fk(P);
  P.scale.setScalar(1 + o.puff * 0.03);

  // neck
  const yaw = clamp(o.hyaw, -1.1, 1.1) * live;
  for (let i = 0; i < NN; i++) {
    const f = i / (NN - 1);
    // positive curl bows the base forward and brings the top back level
    let pitch = nk * lerp(0.3, -0.1, f) + tuck * [-0.35, 0.05, 0.4, 0.4, 0.2][i] + Math.sin(t * 1.4 - i * 0.6) * 0.012 + L.z * 0.12 + (i === 0 ? rear * 0.3 + 0.08 * mv : 0);
    pitch *= live;
    pitch += dn * [0.45, 0.5, 0.45, 0.25, 0.0][i];
    const y = yaw * 0.14 + (Math.sin(t * 0.9 - i * 0.5) * 0.015 + o.twist * 0.1) * live + (i === 0 ? dn * 0.55 : 0);
    const roll = (o.side * 0.3 + L.x * 0.12) * live + (i > 0 ? dn * -0.08 : 0);
    r.rot(B[NK[i]], pitch, y, roll);
  }
  r.rot(B.skull, (o.hp + L.y * 0.3 - tuck * 0.55) * live - dn * 1.6, yaw * 0.35 + dn * 0.2, o.hr * live + dn * 0.35);
  for (const [s, sg] of [['L', 1], ['R', -1]]) r.rot(B['ear' + s], 0, 0, sg * (L.y * 0.3 + burst(t, 5, 0.3, sg) * 0.1));

  for (const Fn of r.fins) {
    const wave = Math.sin(r.ph - (Fn.rear ? 1.2 : 0));
    const g = Math.sin(r.gait + (Fn.rear ? Math.PI : 0) + (Fn.sg > 0 ? 0 : Math.PI));
    let up = Fn.rear ? rup + wave * 0.05 * (0.5 + o.wag) : o['up' + Fn.s] + wave * 0.06 * (0.5 + o.wag) + rear * 0.3;
    let fw = Fn.rear ? 0 : o['fw' + Fn.s];
    up = up * live + Math.max(0, g) * 0.35 * mv + 0.05 * dn;
    fw = fw * live + Math.cos(r.gait + (Fn.rear ? Math.PI : 0) + (Fn.sg > 0 ? 0 : Math.PI)) * 0.35 * mv;
    up = Math.max(up, -0.05);
    const sw = -Fn.sg * fw * 0.6;
    Fn.b[0].quaternion.setFromAxisAngle(Fn.lift, up * 0.6).premultiply(_q.setFromAxisAngle(UP, sw));
    const lagw = Math.sin(r.ph - 0.8) * 0.08 * (0.4 + o.wag) * live;
    Fn.b[1].quaternion.setFromAxisAngle(Fn.lift, up * 0.25 + lagw + 0.03);
    Fn.b[2].quaternion.setFromAxisAngle(Fn.lift, up * 0.15 + lagw * 1.5 + 0.03);
  }
  keepAbove(r, P, r.core, -0.005 - Math.max(0, o.y));
  poseTail(r.tail, P.userData.wq, (i, f, b) => {
    b.yaw = Math.sin(r.ph - i) * (0.08 + 0.15 * o.wag + 0.1 * mv) * live + o.tCurl * 0.3;
    b.pitch = rear * 0.2;
  }, (i) => [0, 0.06, 0.02][i]);
};

export default make(def);
