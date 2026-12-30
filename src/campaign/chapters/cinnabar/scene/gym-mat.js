import * as THREE from 'three';
import { toon, shader, QUALITY } from '../../../../hd/shared.js';
import { detailTextures } from '../../../../hd/terrain/bake.js';
import { FIELD_GLSL, LAVA_GLSL, sceneryMat } from '../../../../hd/arenas/more/magma/mat.js';
import { BADGE_GLSL } from '../../../../hd/arenas/more/magma/kit.js';
import { GYM } from '../layout/gym.js';
import { rooms, route, medals, deck, LAVA_Y, WX, NZ, SZ, BRIDGE } from './gym-plan.js';

// Materials of the forge hall: basalt paving, molten rock and the quiz screens.

const NQ = GYM.quiz.length;

/** Live state shared by every material in the hall. */
export function hallState() {
  return {
    // per quiz: x solved 0..1, y green flash, z red flash, w alarm phase
    uQuiz: { value: GYM.quiz.map(() => new THREE.Vector4()) },
    uFlashP: { value: new THREE.Vector4(0, 0, 0, 12) },
    uFlashC: { value: new THREE.Vector3() },
    uWon: { value: 0 },
    uSurge: { value: 0 },
  };
}

const STATE_GLSL = /* glsl */`
uniform vec4 uQuiz[${NQ}]; uniform vec4 uFlashP; uniform vec3 uFlashC; uniform float uWon; uniform float uSurge;
vec3 cinFlash(vec3 w){ vec3 d = w - uFlashP.xyz; float f = max(1. - length(d)/uFlashP.w, 0.); return uFlashC*f*f; }
`;

/** The volcano arena's stone, warmed from below by the lava and lit by quiz flashes. */
export function forgeMat(F, S, o = {}) {
  const m = sceneryMat(F, { brick: [1.2, 0.6], scale: 1, rockScale: 9, under: [LAVA_Y, 1.3, 1.1], veins: 0.5, ...o });
  Object.assign(m.userData.u, S);
  const prev = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'hd|cin-forge';
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.fragmentShader = sh.fragmentShader
      .replace('varying vec4 vS;', STATE_GLSL + 'varying vec4 vS;')
      .replace('outgoingLight = rkHaze(outgoingLight, vHdW);', 'outgoingLight += (diffuseColor.rgb + .1)*cinFlash(vHdW);\noutgoingLight = rkHaze(outgoingLight, vHdW);');
  };
  return m;
}

const SHAPES = BADGE_GLSL + /* glsl */`
float band(float d, float w, float aa){ return 1.-smoothstep(w-aa, w+aa, abs(d)); }
float fill(float d, float aa){ return 1.-smoothstep(-aa, aa, d); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-4),0.,1.); return length(pa-ba*h); }
float sdRect(vec2 p, vec2 c, vec2 h){ vec2 q=abs(p-c)-h; return length(max(q,0.))+min(max(q.x,q.y),0.); }
// hexagonal cells: xy local offset, zw cell id
vec4 hexCell(vec2 p){
  const vec2 s = vec2(1., 1.7320508);
  vec4 hc = floor(vec4(p, p-vec2(.5,1.))/s.xyxy)+.5;
  vec4 h = vec4(p-hc.xy*s, p-(hc.zw+.5)*s);
  return dot(h.xy,h.xy) < dot(h.zw,h.zw) ? vec4(h.xy, hc.xy) : vec4(h.zw, hc.zw+9.43);
}
float hexD(vec2 p){ p=abs(p); return max(dot(p, vec2(.5,.8660254)), p.x); }
float flameD(vec2 p){ return mgFlame(p); }
float coreD(vec2 p){ return mgTongue((p-vec2(0.,-.5))*2.1, .62, 1.5, .25)/2.1; }
`;

const f1 = (v) => v.toFixed(3);

export function floorMat(F, S) {
  const T = detailTextures();
  const v4 = (a) => ({ value: a.map((q) => new THREE.Vector4(...q)) });
  const R = rooms.slice(0, NQ);
  const [dx, dz, dr] = GYM.dais;
  const A = rooms[NQ];
  return toon({
    key: 'cin-gym-floor', soft: 0.3, amb: 1.1, shade: 0xd8dcf6,
    uniforms: {
      ...F, ...S, uPaint: { value: T.paint },
      uRoom: v4(R.map((r) => [r.cx, r.cz, r.hw, r.hd])),
      uMed: { value: medals.map((m) => new THREE.Vector2(...m)) },
      uRoute: v4(GYM.quiz.map((q, i) => [route[i][0], route[i][1], q.machine[0], q.machine[1]])),
    },
    fhead: FIELD_GLSL + STATE_GLSL + SHAPES + `uniform sampler2D uPaint; uniform vec4 uRoom[${NQ}]; uniform vec4 uRoute[${NQ}]; uniform vec2 uMed[${NQ}];
      vec3 plating(vec2 b, float n, float m, float aa, inout vec3 g){
        vec2 f = fract(b*vec2(2.,3.));
        float grate = step(.25,f.x)*step(.3,f.y)*step(abs(b.x),1.5);
        vec3 c = mix(vec3(.1,.095,.12)*(.9+.4*n), vec3(.03,.02,.03), grate);
        c = mix(c, vec3(.6,.35,.1), band(abs(b.x)-1.65,.05,aa));
        c = mix(c, vec3(.7,.4,.05), step(.5,fract((b.x+b.y)*1.5))*band(abs(b.x)-1.9,.14,aa));
        g = vec3(1.9,.5,.07)*.3*grate*(.6+.4*m);
        return c;
      }`,
    frag: /* glsl */`
      vec2 p = vHdW.xz; float aa = max(length(fwidth(p))*.7, .003);
      vec4 n1 = texture2D(uNoise, p*.07), p1 = texture2D(uPaint, p*.16), p2 = texture2D(uPaint, p*.45+.3);
      vec3 dark = vec3(.045,.04,.065), mid = vec3(.105,.095,.13), lite = vec3(.17,.15,.185), gold = vec3(.85,.5,.14), red = vec3(.42,.045,.035), iron = vec3(.09,.085,.11);
      vec3 ember = vec3(1.9,.5,.07), green = vec3(.25,1.6,.45), alarm = vec3(2.2,.12,.06);

      // hexagonal basalt setts
      vec4 hx = hexCell(p/.95);
      float h = hdHash(mod(hx.zw, 97.)+3.1);
      float ed = (.5-hexD(hx.xy))*.95;
      float fade = 1.-smoothstep(.05,.16,aa);
      vec3 c = mix(mid, lite, h*.85)*(.85+.3*n1.r)*(.92+.16*p1.r);
      c *= 1.+.22*(1.-smoothstep(.03,.12,ed))*fade;
      float seam = (1.-smoothstep(.018-aa*.5, .03+aa, ed))*fade;
      c *= 1.-.6*seam;
      vec3 glowC = vec3(0.);
      float sheen = .5+.5*h;

      vec2 mc = vec2(0.); int ri = -1; vec4 rm = vec4(0.), rt = vec4(0.), qs = vec4(0.);
      for (int i = 0; i < ${NQ}; i++) if (abs(p.y-uRoom[i].y) < uRoom[i].w+1.) { ri = i; rm = uRoom[i]; rt = uRoute[i]; qs = uQuiz[i]; mc = uMed[i]; }

      if (ri >= 0) {
        vec2 q = p-rm.xy;
        float edge = -sdRect(q, vec2(0.), rm.zw-vec2(0.,.2));
        float heat = float(ri)/${f1(NQ - 1)};
        // cracks near the rim smoulder, hotter in every chamber further north
        float crack = smoothstep(2.6+heat*2., .8, edge)*smoothstep(.42,.62,n1.g+heat*.12);
        glowC += ember*seam*crack*(.4+.25*sin(uTime*1.7+p.x*.8+p.y*.6));

        // processional inlay from the way in to the way out
        float zIn = rm.y+rm.w+1., zOut = rm.y-rm.w-1.;
        vec2 k0 = vec2(rt.x, mc.y), k1 = vec2(rt.y, mc.y);
        float path = min(min(sdSeg(p, vec2(rt.x,zIn), k0), sdSeg(p, k0, k1)), sdSeg(p, k1, vec2(rt.y,zOut)));
        float onPath = fill(path-1.25, aa);
        vec2 sl = p/vec2(1.2,.8); sl.x += mod(floor(sl.y),2.)*.5; vec2 sf = fract(sl); vec2 se = min(sf,1.-sf)*vec2(1.2,.8);
        float sh = hdHash(mod(floor(sl),89.)+1.3);
        vec3 pc = mix(vec3(.19,.135,.135), vec3(.25,.175,.16), sh)*(.9+.2*p1.r);
        pc *= 1.-.45*(1.-smoothstep(.015,.035+aa,min(se.x,se.y)))*fade;
        // chevrons pointing onward
        bool across = abs(p.y-mc.y) < 1.3 && p.x > min(rt.x,rt.y) && p.x < max(rt.x,rt.y) && abs(p.x-(p.y>mc.y?rt.x:rt.y)) > .9;
        vec2 cq = across ? vec2(p.y-mc.y, -p.x*sign(rt.y-rt.x)) : vec2(p.x-(p.y>mc.y?rt.x:rt.y), p.y);
        float along = fract((cq.y - abs(cq.x)*.8)/1.6);
        float chev = band(along-.5,.07,aa)*fill(abs(cq.x)-.7,aa);
        pc = mix(pc, gold*.6, chev*.7);
        c = mix(c, pc, onPath);
        c = mix(c, dark, band(path-1.32,.1,aa));
        c = mix(c, gold, band(path-1.25,.035,aa));
        glowC *= 1.-onPath;
        glowC += ember*chev*(.12+.25*smoothstep(.6,1.,sin(p.y*.9+uTime*3.)));

        // medallion
        vec2 m = p-mc; float r = length(m); float ang = atan(m.y,m.x); float turn = ang/6.2832+.5;
        float MR = 2.4;
        if (r < MR+.4) {
          vec3 mcol = dark*1.3;
          float cnt = 16.; float u = turn*cnt; float cu = fract(u);
          float ring = fill(abs(r-1.95)-.42, aa);
          vec3 rc = mix(red*.6, red*.9, mod(floor(u),2.))*(.9+.2*p2.a);
          rc *= 1.-.5*(1.-smoothstep(0.,.04,min(cu,1.-cu)*r*6.28/cnt));
          mcol = mix(mcol, rc, ring);
          mcol = mix(mcol, gold, band(r-MR,.07,aa)+band(r-1.5,.05,aa));
          // one pip per chamber climbed
          float pips = 0.;
          for (int k = 0; k < ${NQ}; k++) {
            float pa = 1.5708+(float(k)-1.5)*.42;
            vec2 pp = m-vec2(cos(pa),sin(pa))*1.95;
            float pd = abs(pp.x)+abs(pp.y);
            float lit = step(float(k), float(ri));
            mcol = mix(mcol, mix(dark, gold, lit), fill(pd-.24,aa));
            pips += fill(pd-.13,aa)*lit;
          }
          vec2 fp = vec2(m.x, -m.y)/1.15 + vec2(0.,.08);
          float fd = flameD(fp)*1.15, fd2 = coreD(fp)*1.15;
          mcol = mix(mcol, gold, fill(fd-.07,aa));
          mcol = mix(mcol, vec3(.75,.16,.04), fill(fd,aa));
          mcol = mix(mcol, vec3(.95,.5,.1), fill(fd2,aa));
          float inside = fill(r-MR, aa);
          c = mix(c, dark, band(r-MR-.12,.1,aa));
          c = mix(c, mcol, inside);
          glowC *= 1.-inside;
          vec3 st = mix(ember, green*.7, qs.x);
          glowC += st*(band(r-1.5,.03,aa)*.5 + pips*.6 + fill(fd2,aa)*.25*(.7+.3*sin(uTime*2.5)));
          sheen = mix(sheen, 1.2, inside);
        }

        // rim frieze
        float fr = fill(edge-.95, aa);
        float open = max(fill(abs(p.x-rt.y)-${f1(BRIDGE)}, aa)*step(q.y,0.), fill(abs(p.x-rt.x)-${f1(BRIDGE)}, aa)*step(0.,q.y));
        fr *= 1.-open;
        vec3 fc = dark*1.4*(.9+.2*p1.r);
        float alongE = abs(q.x)/rm.z > abs(q.y)/rm.w ? p.y : p.x;
        float zz = abs(fract(alongE/1.2)-.5)*2.;
        fc = mix(fc, vec3(.4,.14,.06), band(edge-.62-(zz-.5)*.3,.04,aa));
        c = mix(c, fc, fr);
        c = mix(c, gold, band(edge-.95,.04,aa)*(1.-open));
        glowC = mix(glowC, ember*band(edge-.4,.035,aa)*(.5+.3*sin(alongE*.8-uTime*2.)), fr);

        // conduit from the quiz machine to its door
        vec2 a0 = rt.zw, a1 = vec2(rt.z, rm.y-rm.w+1.35), a2 = vec2(rt.y + sign(rt.z-rt.y)*1.7, a1.y), a3 = vec2(a2.x, zOut+1.);
        float cd = min(min(sdSeg(p,a0,a1), sdSeg(p,a1,a2)), sdSeg(p,a2,a3));
        float run = length(p-a0);
        c = mix(c, dark, fill(cd-.16,aa));
        c = mix(c, gold*.8, band(cd-.16,.025,aa));
        float pulse = .5+.5*sin(run*4.-uTime*6.);
        vec3 cc = mix(ember*.35, green*(.6+.6*pulse), qs.x) + alarm*qs.z*1.5;
        glowC = mix(glowC, cc, fill(cd-.07,aa));
        // standing mark before the machine
        vec2 sm = p-(rt.zw+vec2(0.,1.35)); float sr = length(sm);
        c = mix(c, dark*1.5, fill(sr-.62,aa));
        c = mix(c, gold, band(sr-.62,.04,aa));
        glowC += mix(vec3(1.4,.7,.15)*(.35+.25*sin(uTime*3.)), green*.6, qs.x)*band(sr-.45,.05,aa) + alarm*qs.z*fill(sr-.6,aa)*.5;

        // bridge plating
        float bx = p.x-(q.y<0.?rt.y:rt.x);
        if (abs(q.y) > rm.w-.15 && abs(bx) < ${f1(BRIDGE + 0.6)} && !(ri == 0 && q.y > 0.)) { c = plating(vec2(bx,p.y), p2.r, n1.r, aa, glowC); }
        else if (ri == 0 && q.y > rm.w-.15) { c = mix(dark*1.6, red*(.9+.15*p2.a), fill(abs(bx)-1.3,aa)); c = mix(c, gold, band(abs(bx)-1.15,.05,aa)); glowC = vec3(0.); }
        // answer flash sweeping the chamber
        float wave = exp(-abs(run-(1.-qs.y)*14.)*1.2)*qs.y, bare = step(.05, edge)*(1.-onPath)*step(MR+.2, r);
        glowC += green*(wave*(.25+seam*bare) + qs.y*(seam*bare*.35+band(edge-.95,.06,aa)*1.2));
        glowC += alarm*qs.z*(seam*bare*.4*(.5+.5*step(.5,fract(uTime*3.)))+band(edge-.95,.08,aa)*1.6);
      } else {
        // Blaine's arena
        vec2 q = p-vec2(${f1(dx)}, ${f1(dz)}); float r = length(q); float ang = atan(q.y,q.x); float turn = ang/6.2832+.5;
        float edge = -sdRect(p, vec2(${f1(A.cx)},${f1(A.cz)}), vec2(${f1(A.hw)},${f1(A.hd)}));
        float DR = ${f1(dr)};
        vec3 fire = mix(ember, vec3(2.,1.1,.25), uWon);
        float boost = 1.+uSurge*.6+uExcite*.3;
        glowC += ember*seam*smoothstep(4.,.5,edge)*smoothstep(.3,.55,n1.g)*.7;
        // radial fissures feeding the dais
        float sp = abs(fract(turn*12.+.5)-.5)*6.2832/12.*r;
        float outside = step(DR, r);
        float aisle = fill(abs(q.x)-1.6, aa)*step(0.,q.y)*outside;
        c = mix(c, dark, band(sp,.28,aa)*outside);
        glowC += fire*band(sp,.07,aa)*outside*(.5+.5*sin(r*1.3+uTime*3.))*boost*(1.-aisle);
        // red runner to the dais
        vec3 rc = red*(.9+.15*p2.a);
        rc = mix(rc, gold, band(abs(q.x)-1.35,.06,aa));
        vec2 dm = vec2(q.x, mod(q.y,2.2)-1.1); float dia = abs(dm.x)+abs(dm.y);
        rc = mix(rc, gold*.9, band(dia-.55,.05,aa)+fill(dia-.22,aa)*.8);
        c = mix(c, rc, aisle);
        sheen *= 1.-aisle;
        if (q.y > 0.) { c = mix(c, dark, band(abs(q.x)-1.7,.1,aa)*outside); }
        // rim
        float keep = (1.-fill(abs(q.x)-1.8,aa)*step(0.,q.y))*max(step(8.4,abs(p.x)),step(${f1(A.z0 + 1.3)},p.y));
        c = mix(c, dark*1.4, fill(edge-1., aa)*keep);
        c = mix(c, gold, band(edge-1.,.05,aa)*keep);
        if (r < DR+.6) {
          c = mix(c, dark, band(r-DR-.25,.25,aa));
          glowC = mix(glowC, fire*band(r-DR-.25,.09,aa)*(.7+.3*sin(ang*8.-uTime*2.))*boost, fill(r-DR-.5,aa));
          float inside = fill(r-DR, aa);
          float cnt = r > 3.4 ? 32. : 16.;
          float u = turn*cnt + (r > 3.4 ? .5 : 0.); float cu = fract(u);
          float rw = r > 3.4 ? abs(r-4.2)-.8 : abs(r-2.7)-.7;
          float e2 = min(min(cu,1.-cu)*6.2832*r/cnt, -rw);
          float hh = hdHash(vec2(mod(floor(u),cnt), floor(r/3.4)));
          vec3 dc = mix(vec3(.16,.13,.17), vec3(.26,.2,.22), mod(floor(u),2.)*.6+hh*.4)*(.9+.2*p1.r);
          dc *= 1.-.5*(1.-smoothstep(.02,.04+aa,e2))*fade;
          // sunburst
          float ray = abs(fract(turn*16.)-.5)*2.;
          float rl = mix(4.3, 3.5, mod(floor(turn*16.),2.));
          float rw2 = (1.-clamp((r-2.)/(rl-2.),0.,1.))*.7;
          float burst = fill((ray-rw2)*r*.2, aa)*step(2.,r)*step(r,rl);
          dc = mix(dc, mix(red*1.2, vec3(.6,.2,.05), step(0.,fract(turn*16.)-.5)), burst*.9);
          dc = mix(dc, dark*1.2, band(r-4.65,.3,aa));
          float tk = (fract(turn*48.)-.5)*6.2832/48.*r;
          float rune = fill(abs(tk)+abs(r-4.65)*.9-.17, aa);
          dc = mix(dc, gold, rune + band(r-DR+.06,.08,aa) + band(r-4.33,.04,aa));
          // core
          dc = mix(dc, dark*1.3, fill(r-2.05,aa));
          dc = mix(dc, gold, band(r-2.05,.08,aa)+band(r-1.8,.03,aa));
          vec2 fp = vec2(q.x,-q.y)/1.5+vec2(0.,.08);
          float fd = flameD(fp)*1.5, fd2 = coreD(fp)*1.5;
          dc = mix(dc, gold, fill(fd-.08,aa));
          dc = mix(dc, vec3(.8,.14,.04), fill(fd,aa));
          dc = mix(dc, vec3(1.,.55,.12), fill(fd2,aa));
          c = mix(c, dc, inside);
          glowC += inside*fire*(rune*(.35+.35*sin(ang*3.+uTime*2.))+fill(fd2,aa)*.35+band(r-2.05,.03,aa)*.4)*boost;
          sheen = mix(sheen, 1.3, inside);
        }
        if (p.y > ${f1(A.z1 - 0.15)}) c = plating(p-vec2(${f1(GYM.quiz[NQ - 1].door[0])},0.), p2.r, n1.r, aa, glowC);
      }
      // the way out fades into shadow
      float south = smoothstep(${f1(rooms[0].z1 + 1)}, ${f1(rooms[0].z1 + 9)}, p.y);
      c *= 1.-.8*south; glowC *= 1.-south;
      diffuseColor.rgb = c;
    `,
    outc: /* glsl */`
      vec4 fld = rkField(vHdW); float sk = rkSun(vHdW,fld);
      vec3 fireL = rkFire(vHdW,fld);
      outgoingLight = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*sk + diffuseColor.rgb*(fireL+rkExtra(vHdW,vec3(0.,1.,0.)));
      vec3 Vw = normalize(cameraPosition-vHdW);
      float fres = pow(1.-max(Vw.y,0.), 4.);
      outgoingLight += sheen*fres*(uAmbSky*.25 + fireL*.5);
      outgoingLight += glowC + (diffuseColor.rgb+.1)*cinFlash(vHdW);
      outgoingLight = rkHaze(outgoingLight, vHdW);
    `,
  });
}

/** The molten lake under the decks. `hot` lists [x, z, r] churning spots, `rocks` lists [x, z, r] obstacles. */
export function lavaLake(F, S, hot, rocks) {
  const x0 = -WX - 1, z0 = NZ - 1, w = WX * 2 + 2, d = SZ - NZ + 2, nx = 128, nz = 256;
  const data = new Uint8Array(nx * nz * 4);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + ((i + 0.5) / nx) * w, z = z0 + ((j + 0.5) / nz) * d;
    let e = Math.min(deck(x, z) - 0.15, WX - Math.abs(x), z - NZ), hh = 0;
    for (const [a, b, r] of rocks) e = Math.min(e, Math.hypot(x - a, z - b) - r);
    for (const [a, b, r] of hot) hh = Math.max(hh, 1 - Math.hypot(x - a, z - b) / r);
    const o = (j * nx + i) * 4;
    data[o] = Math.max(0, Math.min(1, e / 4)) * 255; data[o + 1] = Math.max(0, hh) * 255; data[o + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, nx, nz); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const uPulse = { value: new THREE.Vector4(0, 0, 9, 0) };
  const m = shader({
    uniforms: { uMap: { value: tex }, uPaint: { value: detailTextures().paint }, uRect: { value: new THREE.Vector4(x0, z0, 1 / w, 1 / d) }, uExcite: F.uExcite, uFlashP: S.uFlashP, uFlashC: S.uFlashC, uHazeC: F.uHazeC, uPulse },
    defines: QUALITY.low ? { LOWQ: 1 } : {},
    vertexShader: `varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: LAVA_GLSL + /* glsl */`
      uniform sampler2D uMap; uniform sampler2D uPaint; uniform vec4 uRect; uniform float uExcite; uniform vec4 uFlashP; uniform vec3 uFlashC; uniform vec3 uHazeC; uniform vec4 uPulse;
      varying vec3 vW;
      float flow(vec2 p){
        vec2 w = texture2D(uNoise, p*.05).rg-.5;
        vec2 q = p+w*2.4;
        float big = texture2D(uNoise, q*.06).r;
        float mid = texture2D(uNoise, q*.17+3.1).g;
        float cr = texture2D(uPaint, q*.12).b;
        #ifdef LOWQ
        float cr2 = 0.;
        #else
        float cr2 = texture2D(uPaint, q*.3+.4).b;
        #endif
        float open = smoothstep(.42,.62,big*.75+mid*.35);
        return .2+open*.48+(mid-.5)*.3+smoothstep(.35,.95,cr)*.5*(1.-open*.5)+smoothstep(.6,1.,cr2)*.18;
      }
      void main(){
        vec2 p = vW.xz; vec2 M = texture2D(uMap, (p-uRect.xy)*uRect.zw).rg;
        float sd = M.r*4., churn = M.g;
        // cross channels run outward, the side rivers run south
        float side = smoothstep(9., 12., abs(p.x));
        vec2 dir = mix(vec2(sign(p.x+.01)*1.6, 0.), vec2(0., 2.2), side);
        float ph = fract(uTime*.12), ph2 = fract(uTime*.12+.5), wgt = abs(ph*2.-1.);
        #ifdef LOWQ
        float f = flow(p-vec2(0.,uTime*.2));
        #else
        float f = mix(flow(p-dir*ph), flow(p-dir*ph2+17.), wgt);
        #endif
        float n = texture2D(uNoise, p*.3+uTime*.03).g;
        float edge = 1.-smoothstep(0., .9, sd+(n-.5)*.8);
        float lap = .5+.5*sin(sd*7.-uTime*1.8+n*4.);
        float h = f*.92+edge*(.36+.14*lap)+churn*(.4+.3*n);
        float pr = length(p-uPulse.xy)-uPulse.z*12.;
        h += exp(-pr*pr*.3)*uPulse.w*(1.-smoothstep(0.,2.5,uPulse.z))*.6+uExcite*.12;
        float hs = mix(h, floor(h*6.+.5)/6., .45);
        vec3 c = mgHeat(hs);
        float crust = 1.-smoothstep(.22,.34,h);
        vec3 rock = vec3(.07,.045,.06)*(.7+.6*n)+vec3(.12,.015,0.)*smoothstep(.1,.3,h);
        c = mix(c, rock, crust*.85)*.85;
        vec3 fd = vW-uFlashP.xyz; float ff = max(1.-length(fd)/uFlashP.w,0.);
        c += uFlashC*ff*ff*.3;
        float dist = length(vW-cameraPosition);
        c = mix(c, uHazeC*1.4, min(1.-exp(-max(dist-20.,0.)*.03), .5));
        c *= 1.-.85*smoothstep(${f1(rooms[0].z1 + 3)}, ${f1(SZ - 3)}, p.y);
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  });
  const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, LAVA_Y, z0 + d / 2);
  return { mesh: new THREE.Mesh(g, m), pulse: (x, z, k = 1) => uPulse.value.set(x, z, 0, k), update: (dt) => { uPulse.value.z = Math.min(9, uPulse.value.z + dt); } };
}

/** CRT faces of the quiz machines. quads: [{ i, c: [x,y,z], w, h, tilt }] */
export function screens(S, list) {
  const P = [], T = [], I = [];
  list.forEach(({ i, c, w, h, tilt }, k) => {
    const cs = Math.cos(tilt), sn = Math.sin(tilt);
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(c[0] + u * w / 2, c[1] + v * h / 2 * cs, c[2] - v * h / 2 * sn); T.push(u, v, i, w / h); }
    I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 4)); g.setIndex(I);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const cx = cv.getContext('2d');
  cx.fillStyle = '#000'; cx.fillRect(0, 0, 512, 256); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.font = '900 92px "Courier New", "DejaVu Sans Mono", monospace';
  cx.fillText('CLEARED', 256, 68, 480); cx.fillText('WRONG!', 256, 196, 480);
  const words = new THREE.CanvasTexture(cv);
  const m = shader({
    uniforms: { uQuiz: S.uQuiz, uWords: { value: words } },
    vertexShader: `attribute vec4 aT; varying vec4 vT; void main(){ vT = aT; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform vec4 uQuiz[${NQ}]; uniform sampler2D uWords; varying vec4 vT;
      float sg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
      float qm(vec2 p){
        vec2 c = vec2(0.,.26); vec2 q = p-c; float a = atan(q.y,q.x);
        float arc = (a > -1.25 || a < -2.9) ? abs(length(q)-.3) : min(length(q-vec2(cos(-1.25),sin(-1.25))*.3), length(q-vec2(cos(-2.9),sin(-2.9))*.3));
        float stem = sg(p, c+vec2(cos(-1.25),sin(-1.25))*.3, vec2(0.,-.2));
        return min(min(arc, stem)-.1, length(p-vec2(0.,-.52))-.12);
      }
      void main(){
        int i = int(vT.z+.5); vec4 s = uQuiz[0];
        for (int k = 1; k < ${NQ}; k++) if (k == i) s = uQuiz[k];
        vec2 uv = vT.xy; vec2 p = uv*vec2(vT.w,1.);
        p *= 1.+dot(uv,uv)*.06;
        float t = uTime+vT.z*1.7;
        float wrong = step(.02, s.z);
        vec3 col = mix(vec3(1.,.55,.12), vec3(.2,1.,.4), step(.5,s.x));
        col = mix(col, vec3(1.,.12,.08), wrong);
        float done = max(wrong, step(.5,s.x));
        vec2 g = p*1.05 + vec2(wrong*sin(t*60.)*.04*s.z, sin(t*2.5)*.04);
        if (done > .5) g = (g-vec2(0.,.3))*1.7;
        float d;
        if (wrong > .5) d = min(sg(g,vec2(-.4,-.4),vec2(.4,.4)), sg(g,vec2(-.4,.4),vec2(.4,-.4)))-.11;
        else if (s.x > .5) d = min(sg(g,vec2(-.42,0.),vec2(-.12,-.32)), sg(g,vec2(-.12,-.32),vec2(.45,.36)))-.11;
        else d = qm(g*.9)/.9;
        d /= mix(1.,1.7,done);
        float glyph = 1.-smoothstep(0.,.03,d);
        float halo = exp(-max(d,0.)*7.);
        vec2 tw = vec2(p.x/2.3+.5, (p.y+.5)/.6+.5);
        float word = texture2D(uWords, vec2(tw.x, clamp(tw.y,0.,1.)*.5+(1.-wrong)*.5)).r*step(abs(tw.x-.5),.5)*step(abs(tw.y-.5),.5)*done;
        glyph = max(glyph, word*(.7+.3*step(.3,fract(t*1.5))));
        // side readouts
        float side = step(.72, abs(p.x))*step(abs(p.x),1.15)*(1.-done);
        float row = floor(p.y*7.);
        float bars = side*step(.4,fract(p.y*7.))*step(fract(abs(p.x)*2.3+hdHash(vec2(row,floor(t*2.)))), .6)*step(abs(p.y),.7);
        vec3 c = col*.07 + col*bars*.35;
        c += col*halo*.35 + mix(col, vec3(1.), .35)*glyph*1.5;
        c += col*(s.y*.4 + s.z*(.15+.2*step(.5,fract(t*5.))));
        c *= .82+.18*sin(uv.y*90.);
        c += col*.08*smoothstep(.9,1.,sin(uv.y*3.-t*2.));
        c *= 1.-.5*pow(max(abs(uv.x),abs(uv.y)),6.);
        c += .05*step(abs(uv.x+uv.y*.7+.5),.12);
        gl_FragColor = vec4(hdDim(c*1.15), 1.);
      }`,
  });
  return new THREE.Mesh(g, m);
}

/** Status lamps whose colour follows a quiz: geometry built with a Kit, aS.w = index, aS.z = 1 for alarm beacons. */
export function lampMat(S) {
  return shader({
    uniforms: { uQuiz: S.uQuiz, uWon: S.uWon, uSurge: S.uSurge },
    vertexShader: `attribute vec4 aS; varying vec4 vS; varying vec3 vW; varying vec3 vN; 
      void main(){ vS = aS; vW = position; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform vec4 uQuiz[${NQ}]; uniform float uWon; uniform float uSurge; varying vec4 vS; varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 N = normalize(vN); float nv = max(dot(N, normalize(cameraPosition-vW)),0.);
        int i = int(vS.w+.5); vec3 c;
        if (i >= ${NQ}) {
          c = mix(vec3(1.6,.45,.08), vec3(2.,1.3,.35), uWon)*(.8+.2*sin(uTime*3.+vW.x))*(1.+uSurge);
        } else {
          vec4 s = uQuiz[0]; for (int k = 1; k < ${NQ}; k++) if (k == i) s = uQuiz[k];
          float chase = .65+.35*sin(uTime*4.-vS.y*6.);
          c = mix(vec3(1.5,.55,.1)*chase, vec3(.15,1.2,.35), step(.5,s.x));
          c += vec3(.3,2.,.6)*s.y*1.5;
          bool beacon = vS.z > .5 && vS.z < 1.5;
          if (vS.z > 1.5) c = mix(vec3(1.9,.95,.2)*(.85+.15*sin(uTime*3.)), vec3(.15,1.1,.35), step(.5,s.x)) + vec3(.3,1.5,.5)*s.y;
          if (s.z > .02) {
            float on = beacon ? .4+2.2*pow(.5+.5*cos(atan(N.z,N.x)-s.w),3.) : .5+1.5*step(.5,fract(uTime*5.));
            c = vec3(2.2,.1,.05)*on;
          } else if (beacon) c = mix(vec3(.5,.06,.04), vec3(.15,1.1,.35), step(.5,s.x)) + vec3(.3,2.,.6)*s.y*1.5;
        }
        gl_FragColor = vec4(hdDim(c*(.7+.6*nv*nv)), 1.);
      }`,
  });
}
