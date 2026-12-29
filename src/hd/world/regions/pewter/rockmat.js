import * as THREE from 'three';
import { toon } from '../../../shared.js';
import { rng, smooth } from '../../../../core.js';
import { sharedCliff } from './env.js';

// Rock shading that follows the palette, strata and fill light of the Mt. Moon cliffs,
// so formations placed on the mountain read as part of it.

export const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const glc = (hex) => `vec3(${lin(hex).map((v) => v.toFixed(4)).join(',')})`;

// Stand-in relief map with the same layout as the shared one: RG tilt, B relief, A fissure.
function localCliff() {
  const N = 256, R = rng(8086), n = N * N;
  const TX = new Float32Array(n), TY = new Float32Array(n), Z = new Float32Array(n).fill(0.2), K = new Float32Array(n).fill(0.6);
  const column = (cx, cy, hw, hh, depth, lean) => {
    const r1 = -0.5 + R() * 0.5, r2 = 0.1 + R() * 0.5, f0 = -0.9 + R() * 0.4, f1 = -0.25 + R() * 0.5, f2 = 0.5 + R() * 0.4;
    const crown = (R() - 0.5) * 0.5, lip = 0.1 + R() * 0.12, taper = 0.2 + R() * 0.5, cut = (R() - 0.5) * 1.2, cutS = (R() - 0.5) * 0.4;
    const ext = Math.ceil(hw * 1.3 + Math.abs(lean) * hh) + 4, ey = Math.ceil(hh * 1.3) + 4;
    for (let y = -ey; y <= ey; y++) {
      const fy = y / hh, shift = lean * y, width = 1 - taper * smooth(0.2, -1, fy) - 0.3 * smooth(0.75, 1.05, fy);
      const foot = smooth(-0.4, -1, fy), rise = 0.8 + 0.2 * smooth(-1, 0.6, fy), sink = smooth(-1, -0.55, fy) * 0.85, row = ((cy + y) & (N - 1)) * N;
      for (let x = -ext; x <= ext; x++) {
        const fx = (x - shift) / hw, top = 1 + crown * fx - 0.3 * Math.abs(fx - r1) - (fx > r2 ? 0.12 : 0), bot = -1 + 0.25 * Math.abs(fx);
        const e = Math.min((width - Math.abs(fx)) * hw, (top - fy) * hh, (fy - bot) * hh) * 2;
        if (e < -7) continue;
        const k = row + ((cx + x) & (N - 1));
        if (e < 0) { const s = 1 - smooth(0, 7, -e); Z[k] *= 1 - s * 0.5; K[k] = Math.max(K[k], s * 0.9); continue; }
        const q = fx / width;
        let tx = f0 + (f1 - f0) * smooth(-0.05, 0.05, q - r1); tx += (f2 - tx) * smooth(-0.05, 0.05, q - r2) + q * 0.15;
        const cr = 1 - smooth(lip * 0.8, lip * 1.05, ((top - fy) * hh * 2) / Math.max(hh * 2, 60));
        let ty = 0.05 + cr * 0.8 - 0.45 * foot; tx *= 1 - 0.5 * cr;
        const d = (fy - cut - cutS * q * 0.5) * hh * 2, crack = 1 - smooth(0.5, 2.5, Math.abs(d));
        ty += d < 0 ? 0.5 * (1 - smooth(0, 7, -d)) : -0.3 * (1 - smooth(0, 6, d));
        tx += Math.sign(q) * (1 - smooth(0, 5, e)) * 0.3;
        const a = Math.min(1, (sink + 0.15 * smooth(0, 3, e)) * 1.15) * smooth(0, 1.5, e);
        TX[k] += (tx - TX[k]) * a; TY[k] += (ty - TY[k]) * a; Z[k] += (depth * (0.85 + 0.15 * (1 - q * q)) * rise - Z[k]) * a; K[k] += (crack * 0.8 - K[k]) * a;
      }
    }
  };
  const list = [];
  for (let i = 0; i < 46; i++) list.push([(R() * N) | 0, (R() * N) | 0, 13 + R() * 17, 35 + R() * 45, 0.45 + R() * 0.55, (R() - 0.5) * 0.25]);
  list.sort((a, b) => a[4] - b[4]);
  for (const c of list) column(...c);
  for (let i = 0; i < 24; i++) column((R() * N) | 0, (R() * N) | 0, 6 + R() * 7, 12 + R() * 15, 0.6 + R() * 0.4, (R() - 0.5) * 0.3);
  const data = new Uint8Array(n * 4), q8 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let k = 0; k < n; k++) { data[k * 4] = q8(TX[k] * 0.5 + 0.5); data[k * 4 + 1] = q8(TY[k] * 0.5 + 0.5); data[k * 4 + 2] = q8(Z[k]); data[k * 4 + 3] = q8(K[k]); }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

let mat;
// Vertex color tints the stone (relative to 0xaea294).
// aR: x ambient occlusion, y turf, z edge light, w scale (0 = boulder, 1 = mountain). Negative w darkens tunnel interiors.
export function rockMat() {
  return (mat ||= toon({
    vertexColors: true, key: 'pewter-rock3', ramp: 0.0, soft: 0.3, shade: 0xf4f0ff,
    uniforms: { uPCliff: { value: sharedCliff() || localCliff() } },
    vhead: 'attribute vec4 aR; varying vec4 vR; varying vec3 vRN;',
    vert: 'vR = aR; vRN = normalize(mat3(modelMatrix) * objectNormal);',
    fhead: /* glsl */`
      uniform sampler2D uPCliff; varying vec4 vR; varying vec3 vRN;
      vec3 rN; vec3 rFill; float rShade; float rW;
      vec3 rHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
      struct RCliff { vec3 tilt; vec2 t2; float z; float crack; };
      RCliff rCliff(vec3 P, vec2 w, vec3 dx, vec3 dy, vec2 s, vec2 off){
        RCliff c; c.tilt = vec3(0.); c.t2 = vec2(0.); c.z = 0.; c.crack = 0.;
        if (w.x > .03) { vec4 a = textureGrad(uPCliff, P.zy/s+off, dx.zy/s, dy.zy/s); vec2 t = a.rg*2.-1.; c.tilt += vec3(0., t.y, t.x)*w.x; c.t2 += t*w.x; c.z += a.b*w.x; c.crack += a.a*w.x; }
        if (w.y > .03) { vec4 a = textureGrad(uPCliff, P.xy/s+off+.37, dx.xy/s, dy.xy/s); vec2 t = a.rg*2.-1.; c.tilt += vec3(t.x, t.y, 0.)*w.y; c.t2 += t*w.y; c.z += a.b*w.y; c.crack += a.a*w.y; }
        return c;
      }
      vec4 rNoise(vec3 P, vec2 w, vec2 s, float lod){
        vec4 a = vec4(0.);
        if (w.x > .03) a += textureLod(uNoise, P.zy/s, lod)*w.x;
        if (w.y > .03) a += textureLod(uNoise, P.xy/s+.41, lod)*w.y;
        return a;
      }
      float rFissure(vec2 uv, float cell, float px){
        float c = floor(uv.x/cell); vec3 h = rHash(vec2(c, 5.1));
        float len = cell*2.6, sv = uv.y/len + h.x*7., si = floor(sv), sf = fract(sv);
        vec3 g = rHash(vec2(c, si+17.));
        if (g.x < .45) return 0.;
        float k = sv*5., ki = floor(k);
        float j0 = rHash(vec2(c*3.1, ki)).x, j1 = rHash(vec2(c*3.1, ki+1.)).x;
        float x = (c+.3+.4*g.y)*cell + (mix(j0,j1,fract(k))-.5)*cell*.14 + (sf-.5)*(g.z-.5)*cell*.3;
        float wd = cell*.018*sin(sf*3.14159)*(.6+.8*g.z);
        return (1.-smoothstep(wd, wd+max(px,.03), abs(uv.x-x)))*min(1., wd*2./max(px,1e-3)+.3);
      }`,
    frag: /* glsl */`
      {
        vec3 P = vHdW; vec2 xz = P.xz; vec3 Nm = normalize(vRN);
        vec3 dPx = dFdx(P), dPy = dFdy(P);
        float px = max(length(dPx), length(dPy));
        float big = max(vR.w, 0.), inner = clamp(-vR.w, 0., 1.);
        vec3 tint = diffuseColor.rgb / ${glc(0xaea294)};
        float sc = mix(.45, 1., big);
        float curv = (vR.x - .75)*1.6 + vR.z*.4;
        float topK = smoothstep(.72, .9, Nm.y);
        vec2 bw = pow(abs(Nm.xz)+1e-3, vec2(4.)); bw /= bw.x+bw.y;
        bw = smoothstep(.08, .92, bw); bw /= bw.x+bw.y;
        vec3 Wp = P + vec3(0., (textureLod(uNoise, xz/120., 0.).g-.5)*6., 0.);
        float fine = 1.-smoothstep(.12, .5, px);
        float close = 1.-smoothstep(.04, .14, px);
        float nlod = max(log2(px*256./30.), 0.);
        RCliff huge = rCliff(Wp, bw, dPx, dPy, vec2(230.,190.)*sc, vec2(.45,.8));
        RCliff mid1 = rCliff(Wp, bw, dPx, dPy, vec2(96.,88.)*sc, vec2(.1,.3));
        RCliff mid = rCliff(Wp, bw, dPx, dPy, vec2(36.,33.)*sc, vec2(.6,.1));
        vec3 tilt = huge.tilt*.4 + mid1.tilt*.55 + mid.tilt*.35*mix(.5,1.,fine);
        vec2 t2 = huge.t2*.45 + mid1.t2*.65 + mid.t2*.4;
        float z = huge.z*.3 + mid1.z*.45 + mid.z*.25;
        float crack = max(mid1.crack*.6, mid.crack*.55*fine);
        if (close > 0.) {
          RCliff sm2 = rCliff(Wp, bw, dPx, dPy, vec2(17.,16.)*mix(.7,1.,big), vec2(.27,.63));
          tilt += sm2.tilt*.18*close; t2 += sm2.t2*.2*close; crack = max(crack, sm2.crack*.35*close);
        }
        vec2 fuv2 = bw.x > .5 ? P.zy : P.xy;
        float fis = max(rFissure(fuv2, 11.*sc, px), rFissure(fuv2+7.3, 4.5*sc, px)*.6*fine)*(1.-topK)*smoothstep(.6,.9,max(bw.x,bw.y));
        vec4 n1 = rNoise(P, bw, vec2(34.)*sc, nlod);
        vec4 n2 = rNoise(P+11., bw, vec2(9.)*sc, nlod+2.);
        // tops take their breakup from the ground plane
        vec4 n3 = textureLod(uNoise, xz/(14.*sc), nlod+1.);
        n2 = mix(n2, n3, topK);

        float warp = textureLod(uNoise, xz/160., 0.).r;
        float sy = P.y*.15/mix(.5,1.,big) + dot(xz, vec2(.008,-.006)) + warp*1.4 + (huge.z-.5)*.4 + (mid1.z-.5)*.45 + (mid.z-.5)*.12 + (n1.r-.5)*.15;
        sy += .3*sin(sy*1.7) + .12*sin(sy*4.1);
        float layer = floor(sy), f = fract(sy);
        vec3 lh = rHash(vec2(layer, 8.3)), lh2 = rHash(vec2(layer+1., 8.3));
        vec3 slate = ${glc(0x98979c)}, mauve = ${glc(0xa89e9c)}, warm = ${glc(0xbcaa94)}, pale = ${glc(0xccc6c0)};
        vec3 c0 = mix(mix(slate, mauve, smoothstep(.2,.6,lh.x)), warm, smoothstep(.55,.85,lh.y)*.7);
        vec3 c1 = mix(mix(slate, mauve, smoothstep(.2,.6,lh2.x)), warm, smoothstep(.55,.85,lh2.y)*.7);
        c0 = mix(c0, pale, step(.82,lh.z)*.45); c1 = mix(c1, pale, step(.82,lh2.z)*.45);
        vec3 rc = mix(mix(c0, c1, smoothstep(.8,1.,f)), ${glc(0xa49e9e)}, .25);
        float brk = smoothstep(.3,.55,textureLod(uNoise, vec2((P.x+P.z*.7)/45., layer*.173), 0.).g);
        float bedN = 3.+floor(lh.x*4.);
        float bed = fract(sy*bedN + lh.y*9. + (n2.r-.5)*.25);
        float bedK = (.4+.6*brk)*(1.-topK)*(1.-smoothstep(.08,.35,px));
        rc *= 1. + (smoothstep(.0,.8,bed)-.5)*.1*bedK*step(.25,lh.y);
        float on = step(.35,lh.z)*(1.-topK)*(.2+.8*brk);
        float ledge = smoothstep(.86,.97,f)*on;
        float under = (1.-smoothstep(0.,.14,f))*step(.35,rHash(vec2(layer-1., 8.3)).z)*(1.-topK)*(.2+.8*brk);
        tilt.y += ledge*.45 - under*.3; t2.y += ledge*.35 - under*.25;
        rc *= 1. + ledge*.08 - under*.16;
        float alt = smoothstep(10., 110., P.y);
        rc = mix(rc*vec3(1.06,.98,.92), rc*vec3(.96,1.,1.1)+.03, alt);

        float occ = clamp(.55 + (z-.5)*1.1 + curv*.7, 0., 1.);
        rc *= mix(vec3(.68,.68,.78), vec3(1.1,1.07,1.03), smoothstep(.1,.9,occ));
        rc = mix(rc, rc*vec3(.58,.56,.66), clamp(crack*.7 + fis*.75, 0., 1.));
        float form = dot(normalize(Nm+tilt*.8), normalize(vec3(-.5,.75,.45)));
        float fs2 = t2.x*.7 + t2.y*.9;
        float paint = smoothstep(-.5,-.25,fs2)*.5 + smoothstep(.1,.35,fs2)*.5;
        paint = mix(paint, smoothstep(-.6,.7,fs2), .4);
        rc *= mix(vec3(.76,.77,.86), vec3(1.14,1.1,1.05), paint);
        rc *= .95 + .1*n2.g;
        rc *= 1. + vR.z*.1;
        float lich = smoothstep(.62,.72, n2.b*.45 + n1.g*.6 + (n2.a-.5)*.1)*(1.-topK)*smoothstep(.35,.7,z)*fine;
        rc = mix(rc, mix(${glc(0xa4b494)}, ${glc(0xc8ae84)}, smoothstep(.4,.6,n1.r))*(.8+.3*paint), lich*.4);
        float streak = rNoise(P, bw, vec2(14.,90.)*sc, nlod).a;
        rc *= 1. - .12*smoothstep(.55,.8,streak)*(1.-topK);
        rc *= tint;

        // turf on ledges and crowns, with drips hanging over the lip
        float turfOn = smoothstep(.05, .2, vR.y);
        float mossy = (Nm.y-.7)*4. + (vR.y-.5)*2.4 + max(t2.y,0.)*.6 + (n1.r-.5)*1.2 + (n3.g-.5)*1.2 + (n2.a-.5)*.4;
        float mm = smoothstep(.0, .15+px, mossy)*turfOn*(1.-inner);
        rc *= 1.-.2*smoothstep(-.5, 0., mossy)*(1.-mm)*turfOn;
        float gk = clamp(.45+t2.y*.6+paint*.3+(n3.r-.5)*.8+(n2.g-.5)*.4, 0., 1.);
        vec3 gc = mix(${glc(0x4a6e40)}, ${glc(0x8aa84c)}, gk);
        // golden toward the autumn hills, greener on the mountain
        float gold = (1.-smoothstep(115., 150., P.x))*.5 + .45;
        gc = mix(gc, mix(${glc(0x8a7a38)}, ${glc(0xc0a84c)}, gk), gold*smoothstep(.25,.6,n3.g*.5+n1.g*.5+.15));
        rc = mix(rc, gc, mm*.92);

        // pale moonstone on the highest summits
        float snow = smoothstep(0., .1, (P.y - 160.)*.05 + (Nm.y - .5)*1.6 + (n1.g-.5)*1.3 + (z-.5)*1.5) * step(.5, big);
        rc = mix(rc, mix(${glc(0xc4cce2)}, ${glc(0xf0eeec)}, paint), snow);

        diffuseColor.rgb = rc * mix(.6, 1., vR.x);
        rN = normalize(mix(Nm + tilt*.7*(1.-topK*.7) + vec3(0.,.2,0.), Nm+vec3(0.,.5,0.), mm*.6));
        vec3 fillC = mix(uAmbSky, vec3(dot(uAmbSky,vec3(.333))), .7)*vec3(1.05,1.,.95);
        rFill = diffuseColor.rgb*fillC*(.14 + smoothstep(-.1,.9,form)*.6 + smoothstep(.2,.9,curv)*.15)*(1.-inner);
        rShade = mix(.7,1.,smoothstep(.1,.7,occ));
        rW = 1.-inner;
      }`,
    fnorm: 'normal = normalize((viewMatrix*vec4(rN, 0.)).xyz);',
    outc: /* glsl */`
      outgoingLight -= reflectedLight.directDiffuse*(1.-rShade);
      outgoingLight += rFill*(1.-hdLit*.8);
      outgoingLight = mix(outgoingLight, mix(vec3(dot(outgoingLight,vec3(.3,.55,.15))), outgoingLight, .55)*vec3(1.04,1.02,.98), (1.-hdLit)*.9);
      outgoingLight *= mix(.7, 1., vR.x) * (1. - (1.-rW)*.85);`,
  }));
}
