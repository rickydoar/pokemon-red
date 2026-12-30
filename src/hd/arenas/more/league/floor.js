import * as THREE from 'three';
import { waterMaterial } from '../../../water/material.js';
import { createReflection, reflecting } from '../../../water/reflect.js';
import { detailTextures } from '../../../terrain/bake.js';
import { FIELD_GLSL, SDF, MARBLE, Q, gl } from './mat.js';

// Inlaid courts. Both floors share lighting, polished reflections and the pulse that answers impacts.

const HEAD = FIELD_GLSL + SDF + MARBLE + /* glsl */`
uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn; uniform sampler2D uPaint;
uniform vec4 uPulse; uniform vec2 uAxis; uniform vec4 uPolish; uniform vec3 uGlowC; uniform vec3 uFall;
float fGold = 0., fGlow = 0., fMatte = 0., fH = .5;
// radial slabs: x edge distance, y hash, z parity
vec3 lgSlabs(float r, float turn, float w, float len){
  float ri = floor(r/w), cnt = max(6., floor(6.2832*(ri+.5)*w/len));
  float u = turn*cnt + ri*.5; vec2 f = vec2(fract(u), fract(r/w));
  float ed = min(min(f.x,1.-f.x)*6.2832*r/cnt, min(f.y,1.-f.y)*w);
  float id = mod(floor(u),cnt);
  return vec3(ed, hdHash(vec2(id,ri)), mod(id+ri,2.));
}
float lgSeam(float ed, float aa, float w){ return lgFill(ed-w, aa)*(1.-smoothstep(w*2., w*8., aa)); }
`;

const TAIL = /* glsl */`
  vec4 fld = rkField(vHdW);
  float sk = rkSun(vHdW, fld);
  vec3 up = vec3(0.,1.,0.);
  vec3 fire = rkFire(vHdW, fld);
  vec3 col = alb*(uAmbSky*1.05 + uSunCol*.95*hdShadow*sk + fire + rkExtra(vHdW,up) + wExtra*.8);
  vec3 V = normalize(cameraPosition-vHdW);
  float fres = pow(1.-max(V.y,0.), 3.);
  vec2 wob = (texture2D(uNoise, p*.35).rg-.5)*.006 + (fH-.5)*.003;
  vec3 rc;
  if (uReflOn > .5) {
    vec4 q = uReflMat*vec4(vHdW,1.); vec2 uv = q.xy/max(q.w,1e-4);
    rc = clamp(textureLod(uRefl, clamp(uv+wob, .002, .998), uPolish.z).rgb, 0., 5.)/mix(vec3(1.),vec3(.28,.34,.5),uDim);
  } else rc = uFall*(.6+.8*texture2D(uNoise, p*.05).r) + fire*1.5;
  float pol = (1.-fMatte)*(.7+.3*fH);
  col = mix(col, rc, clamp((uPolish.x + fres*uPolish.y)*pol, 0., uPolish.w));
  col += alb*fGold*(.12 + .5*pow(max(dot(reflect(-V,up),uSunDir),0.),6.));
  float pd = length(vHdW.xz-uPulse.xy), pr = uPulse.z*14.;
  float pulse = exp(-(pd-pr)*(pd-pr)/3.)*uPulse.w*(1.-smoothstep(.5,2.4,uPulse.z));
  col += uGlowC*(fGlow*(.35 + uExcite*1.6 + pulse*3.) + fGold*pulse*.8 + pulse*.06);
  outgoingLight = rkHaze(max(col,0.), vHdW);
`;

function court(F, key, body, geo, o) {
  const refl = o.reflect ? createReflection(0, () => true, Q >= 1) : null;
  const u = {
    ...F, uPaint: { value: detailTextures().paint }, uPulse: { value: new THREE.Vector4(0, 0, 9, 0) },
    uAxis: { value: new THREE.Vector2(Math.cos(o.axis || 0), Math.sin(o.axis || 0)) },
    uPolish: { value: new THREE.Vector4(...o.polish) }, uGlowC: { value: new THREE.Vector3(...o.glow) }, uFall: { value: new THREE.Vector3(...o.fall) },
    ...(refl ? refl.uniforms : { uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } }),
  };
  const mat = waterMaterial({ key, uniforms: u, fhead: HEAD, outc: `
    vec2 w0 = vHdW.xz;
    // hall frame: x across, y toward the landmark
    vec2 p = vec2(w0.x*uAxis.x - w0.y*uAxis.y, -(w0.x*uAxis.y + w0.y*uAxis.x));
    float r = length(p), aa = max(length(fwidth(p))*.7, .003);
    float ang = atan(p.x, p.y+1e-5), turn = ang/6.2832+.5;
    ${body}
    ${TAIL}` });
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.name = key; mesh.userData.noReflect = true;
  if (refl) mesh.onBeforeRender = () => { if (!reflecting()) refl.attach(mesh); };
  return {
    mesh, refl,
    pulse(x, z, s = 1) { if (u.uPulse.value.z > 0.4) u.uPulse.value.set(x, z, 0, Math.min(1.2, s)); },
    update(dt) { u.uPulse.value.z = Math.min(9, u.uPulse.value.z + dt); },
  };
}

/** Polished marble court of the Elite Four hall. */
export function leagueFloor(F, axis) {
  return court(F, 'lg-floor', /* glsl */`
    vec3 ivory = ${gl(0xa8a0a8)}, pearl = ${gl(0x948c9c)}, lav = ${gl(0x6a64a0)}, lapis = ${gl(0x2c2c78)}, deep = ${gl(0x1c1a4c)}, gold = ${gl(0xd8a040)}, indigo = ${gl(0x3c30a0)};
    vec2 mb = lgMarble(p*.8, 0.);
    vec3 alb;
    float R0 = 14.;
    if (r < R0) {
      vec3 s = lgSlabs(r, turn, 2.6, 3.4); fH = s.y;
      alb = mix(ivory, pearl, s.z*.6 + s.y*.3);
      // sixteen-point compass rose
      float k = turn*16.; float ca = (fract(k+.5)-.5)*6.2832/16.;
      float id = mod(floor(k+.5),4.);
      float len = id < .5 ? 11.6 : id == 2. ? 9.6 : 7.4;
      float wid = (id < .5 ? 1.25 : id == 2. ? 1.0 : .7)*(1.-clamp((r-3.)/(len-3.),0.,1.));
      float lat = abs(sin(ca))*r;
      float pt = lgFill(lat-wid, aa)*step(r,len);
      alb = mix(alb, mix(lav, lav*.75, step(0.,ca)), pt*.6);
      fGold = max(fGold, lgBand(lat-wid,.03,aa)*step(r,len)*.8);
      alb *= 1.-.25*lgSeam(s.x,aa,.018)*(1.-pt);
      // inner ring with the four stars
      float ring = lgBand(r-8.6,.42,aa);
      alb = mix(alb, lapis, ring*.9);
      fGold = max(fGold*(1.-ring), lgBand(abs(r-8.6)-.42,.045,aa));
      float tk = (fract(turn*48.)-.5)*6.2832*8.6/48.;
      float dots = lgFill(abs(tk)+abs(r-8.6)-.16, aa);
      fGold = max(fGold, dots*.9); fGlow += dots*(.5+.5*sin(ang*4.-uTime*1.5));
      // outer frieze
      float fz = lgBand(r-13.1,.8,aa);
      alb = mix(alb, deep, fz);
      float zz = (fract(turn*56.)-.5)*6.2832*13.1/56.;
      vec2 zc = vec2(zz, r-13.1);
      float dia = abs(zc.x)+abs(zc.y);
      fGold = max(fGold*(1.-fz), max(lgBand(abs(r-13.1)-.74,.06,aa), max(lgBand(dia-.45,.04,aa), lgFill(dia-.16,aa))*fz));
      fGlow += lgFill(dia-.16,aa)*fz*(.5+.5*sin(ang*8.+uTime*2.));
      // medallion
      float M = 3.3, md = lgFill(r-M, aa);
      vec3 mc = mix(indigo, deep, smoothstep(.5,M,r));
      float rays = abs(fract(turn*24.)-.5)*2.;
      mc = mix(mc, lav*.8, lgFill(rays-(1.-r/M)*1.1, aa*4./max(r,.5))*.5);
      alb = mix(alb, mc, md); fMatte *= 1.-md;
      float cr = lgCrest(p/2.9, aa/2.9);
      fGold = max(fGold*(1.-md), max(cr, max(lgBand(r-M,.12,aa), lgBand(r-M+.3,.03,aa))));
      fGlow += lgBand(r-M-.3,.05,aa);
      // four emblems on the diagonals
      vec2 dq = lgRot(p, .7854); vec2 e = abs(dq); vec2 ec = (e.x > e.y ? vec2(e.x-11., e.y) : vec2(e.y-11., e.x));
      float er = length(ec), em = lgFill(er-1.05, aa);
      alb = mix(alb, lapis, em);
      fGold = max(fGold*(1.-em), max(lgBand(er-1.05,.07,aa), lgFill(lgStar(ec,.8,.3),aa)));
      fGlow += lgFill(lgStar(ec,.8,.3),aa)*.6;
    } else {
      // chequered marble beyond the court
      vec2 g = lgRot(p,.7854)/3.2, f = fract(g), id = floor(g);
      fH = hdHash(mod(id,197.));
      float chk = mod(id.x+id.y,2.);
      alb = mix(${gl(0x44427a)}, ${gl(0x36346a)}, chk)*(.92+.16*fH);
      vec2 e = min(f,1.-f)*3.2;
      alb *= 1.-.3*lgSeam(min(e.x,e.y),aa,.025);
      vec2 cc = (fract(g+.5)-.5)*3.2;
      fGold = lgFill(abs(cc.x)+abs(cc.y)-.22, aa)*.7;
      fGold = max(fGold, lgBand(r-R0-.25,.1,aa));
      // processional carpet along the hall
      float ax = abs(p.x), run = lgFill(ax-3., aa);
      vec3 rc0 = indigo*(.92+.12*texture2D(uPaint,p*.5).r);
      vec2 m = vec2(p.x, mod(p.y,4.)-2.);
      float orn = max(lgBand(ax-2.6,.1,aa), lgBand(ax-2.3,.03,aa));
      orn = max(orn, max(lgBand(abs(m.x)+abs(m.y)-1.2,.06,aa), lgFill(lgStar(m,.8,.3),aa)));
      alb = mix(alb, rc0, run); fGold = mix(fGold, orn*.85, run); fMatte = run*(1.-orn);
      fGlow += lgFill(lgStar(m,.8,.3),aa)*run*(.4+.6*sin(abs(p.y)*.4-uTime*2.));
    }
    alb *= (.93+.14*mb.x);
    alb = mix(alb, alb*vec3(.8,.8,.95), mb.y*.5*(1.-fMatte));
    alb = mix(alb, gold, clamp(fGold,0.,1.));
  `, new THREE.CircleGeometry(80, 64).rotateX(-Math.PI / 2), { reflect: true, axis, polish: [0.08, 0.5, 1.8, 0.45], glow: [0.45, 0.4, 1.4], fall: [0.12, 0.12, 0.3] });
}

/** Championship court: a grand inlaid pitch set in pale stone. */
export function championFloor(F, axis, wall) {
  return court(F, 'ch-floor', /* glsl */`
    vec4 n1 = texture2D(uNoise, p*.03), pt = texture2D(uPaint, p*.11);
        vec3 stone = ${gl(0xb09a84)}, stone2 = ${gl(0xa08c7c)}, navy = ${gl(0x2c3068)}, red = ${gl(0xa83a44)}, blue = ${gl(0x3a58a8)}, gold = ${gl(0xd8a048)}, white = ${gl(0xe8dcd0)};
    vec3 s = lgSlabs(r, turn, 3., 4.); fH = s.y;
    vec3 alb = mix(stone, stone2, s.y*.8)*(.92+.16*n1.r)*(.95+.1*pt.r);
    alb *= 1.-.25*lgSeam(s.x,aa,.025);
    float sp = abs(fract(turn*24.+.5)-.5)*2.;
    float ray = lgFill(sp-(r-6.)/9.*.7, aa*.3)*step(r,15.3);
    alb = mix(alb, ${gl(0x8a6a5a)}, ray*.55);

    // the pitch, aligned with the fighters: challenger's red half against the champion's blue
    vec2 q = w0; vec2 aq = abs(q);
    float pitch = lgBox(q, vec2(6.5,11.))-.8;
    float inP = lgFill(pitch, aa);
    vec3 side = q.y < 0. ? blue : red;
    vec4 pt2 = texture2D(uPaint, q*.45);
    float stripe = lgFill(abs(fract(q.y/4.4)-.5)-.25, aa/4.4);
    vec3 turf = mix(${gl(0x56804c)}, ${gl(0x608a54)}, stripe)*(.9+.2*pt2.r)*(.93+.14*n1.g);
    // team colours bleed in from each end
    turf = mix(turf, mix(navy, side, .75), .85*lgFill(length(vec2(q.x, aq.y-11.3))-3.4, aa));
    float apron = lgFill(pitch-1.2, aa)*(1.-inP);
    alb = mix(alb, navy, apron);
    float along = aq.x > 7.3 ? q.y : q.x;
    float tick = lgFill(abs(fract(along*.6)-.5)*1.67+abs(pitch-.65)*1.5-.36, aa);
    fGold = max(lgBand(pitch-1.2,.08,aa), tick*apron*.8);
    fGlow += lgBand(pitch-.14,.05,aa)*(.5+.5*sin((q.x+q.y)*.8-uTime*3.));
    alb = mix(alb, turf, inP);
    float lines = lgBand(pitch+.5,.08,aa);
    lines = max(lines, lgBand(q.y,.07,aa)*inP);
    lines = max(lines, lgBand(r-3.6,.08,aa));
    lines = max(lines, lgBand(length(vec2(q.x, aq.y-11.3))-3.4,.06,aa)*inP);
    fMatte = inP;
    // centre medallion
    float md = lgFill(r-3.5, aa);
    vec3 b = lgBall(vec2(q.x, -q.y), 2.4, aa);
    vec3 mc = mix(navy, mix(white*.8, red*1.1, step(q.y,0.)), b.x*(1.-b.y));
    mc = mix(mc, white*.85, b.z);
    alb = mix(alb, mc, md); fMatte *= 1.-md;
    fGold = max(fGold, max(lgBand(r-3.05,.1,aa), lgBand(r-2.7,.03,aa)));
    alb = mix(alb, white, lines*.7);

    // championship ring
    float ring = lgBand(r-16.4,1.1,aa);
    alb = mix(alb, navy, ring);
    float zz = (fract(turn*40.)-.5)*6.2832*16.4/40.;
    vec2 zc = vec2(zz, r-16.4);
    float stt = lgFill(lgStarN(zc,.7,5.,.45),aa);
    fGold = max(fGold, max(lgBand(abs(r-16.4)-1.05,.1,aa), stt));
    fGlow += stt*(.4+.6*sin(ang*10.-uTime*2.5));
    if (r > 17.5) {
      alb *= .85;
      float lane = lgBand(r-22.,.6,aa);
      alb = mix(alb, navy*.9, lane);
      float ch = (fract(turn*90.)-.5)*1.53;
      fGlow += lgBand(ch + abs(r-22.)*.8,.09,aa)*lane*(.3+.7*smoothstep(.3,1.,sin(ang*6.-uTime*3.)));
      fGold = max(fGold, lgBand(abs(r-22.)-.6,.05,aa));
      alb *= mix(1., .6, smoothstep(${(wall - 4).toFixed(1)}, ${wall.toFixed(1)}, r));
    }
    alb = mix(alb, gold, clamp(fGold,0.,1.));
  `, new THREE.CircleGeometry(wall + 30, 64).rotateX(-Math.PI / 2), { reflect: false, axis, polish: [0, 0.2, 2, 0.15], glow: [1.3, 0.75, 0.25], fall: [0.5, 0.3, 0.35] });
}
