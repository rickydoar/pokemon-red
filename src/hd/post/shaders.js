export const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }';

const COMMON = /* glsl */`
varying vec2 vUv;
float luma(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
// Scrub NaN/Inf and clamp fireflies.
vec3 safe(vec3 c){ if (any(isnan(c))) return vec3(0.); return clamp(c, 0., 64.); }
`;
const DEPTH = /* glsl */`
uniform highp sampler2D tDepth; uniform vec4 uProj; // x: near, y: far, z: tan(fovx/2), w: tan(fovy/2)
float linZ(float d){ float n=uProj.x, f=uProj.y; return n*f/(f - d*(f-n)); }
float zAt(vec2 uv){ return linZ(textureLod(tDepth, uv, 0.).x); }
vec3 vpos(vec2 uv, float z){ return vec3((uv*2.-1.)*uProj.zw*z, -z); }
`;

// Half resolution ambient occlusion. Output: r = visibility, g = linear depth.
export const AO = COMMON + DEPTH + /* glsl */`
uniform vec2 uTexel; uniform vec2 uAO; // x radius (m), y fade distance
void main(){
  float z = zAt(vUv);
  if (z > uAO.y) { gl_FragColor = vec4(1., min(z, 60000.), 0., 1.); return; }
  vec3 P = vpos(vUv, z);
  // normal from the flatter neighbour on each axis, over a wide baseline to ignore blades of grass
  vec2 e = uTexel*3.;
  float zl = zAt(vUv-vec2(e.x,0.)), zr = zAt(vUv+vec2(e.x,0.)), zd = zAt(vUv-vec2(0.,e.y)), zu = zAt(vUv+vec2(0.,e.y));
  vec3 dx = abs(zl-z) < abs(zr-z) ? P-vpos(vUv-vec2(e.x,0.),zl) : vpos(vUv+vec2(e.x,0.),zr)-P;
  vec3 dy = abs(zd-z) < abs(zu-z) ? P-vpos(vUv-vec2(0.,e.y),zd) : vpos(vUv+vec2(0.,e.y),zu)-P;
  vec3 N = cross(dx,dy); float nl = length(N); N = nl > 1e-8 ? N/nl : vec3(0.,0.,1.);
  float R = uAO.x*clamp(z*.12+.6, .7, 2.2);
  vec2 ruv = min(R/(z*uProj.zw)*.5, vec2(.12));
  float rot = ign(gl_FragCoord.xy)*6.2832;
  float occ = 0.;
  for (int i=0;i<SAMPLES;i++){
    float f = (float(i)+.5)/float(SAMPLES);
    float a = rot + float(i)*2.39996;
    vec2 o = vec2(cos(a),sin(a))*mix(.15,1.,f);
    vec2 uv = vUv + o*ruv;
    vec3 v = vpos(uv, zAt(uv)) - P;
    float d2 = dot(v,v), d = sqrt(d2)+1e-5;
    float c = dot(v,N)/d;
    float fall = 1.-smoothstep(R*.5, R*1.6, d);
    occ += max(c-.25,0.)*fall;
  }
  occ /= float(SAMPLES);
  float vis = clamp(1.-occ*1.9, 0., 1.);
  vis = mix(vis, 1., smoothstep(uAO.y*.5, uAO.y, z));
  gl_FragColor = vec4(vis, z, 0., 1.);
}`;

export const AO_BLUR = COMMON + /* glsl */`
uniform sampler2D tSrc; uniform vec2 uDir;
void main(){
  vec2 c = texture2D(tSrc,vUv).rg; float s = c.r, w = 1.;
  for (int i=1;i<=4;i++) for (int k=-1;k<=1;k+=2){
    vec2 t = texture2D(tSrc, vUv+uDir*float(i*k)).rg;
    float wt = exp(-float(i*i)*.12)*(1.-smoothstep(.02,.08,abs(t.g-c.g)/c.g));
    s += t.r*wt; w += wt;
  }
  gl_FragColor = vec4(s/w, c.g, 0., 1.);
}`;

const COC = /* glsl */`
uniform vec3 uDof; // x focus, y strength, z max radius in half-res pixels
// signed circle of confusion in -1..1, negative in front of the focus plane
float coc(float z){
  float f = uDof.x;
  float r = (z-f)/max(z,1e-3);
  float dead = .12 + .5/max(f,2.);
  float m = max(abs(r)-min(dead,.3),0.);
  m = r > 0. ? m*1.5 : m*.9;
  return sign(r)*min(m*uDof.y, 1.);
}`;

export const DOF_PRE = COMMON + DEPTH + COC + /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel;
void main(){
  vec3 c = vec3(0.); float cc = 0., ws = 0.;
  for (int i=0;i<4;i++){
    vec2 o = vec2(float(i&1), float(i>>1))-.5;
    vec2 uv = vUv+o*uTexel;
    vec3 s = min(safe(texture2D(tSrc,uv).rgb), 16.);
    float k = coc(zAt(uv));
    float w = 1./(1.+luma(s)*.15);
    c += s*w; ws += w;
    cc = abs(k) > abs(cc) ? k : cc;
  }
  gl_FragColor = vec4(c/ws, cc);
}`;

// Dilates the foreground CoC at low resolution.
export const DOF_TILE = COMMON + /* glsl */`
uniform sampler2D tSrc; uniform vec2 uStep;
void main(){
  float m = 0.;
  for (int j=-2;j<=2;j++) for (int i=-2;i<=2;i++) m = max(m, -texture2D(tSrc, vUv+vec2(float(i),float(j))*uStep).a);
  gl_FragColor = vec4(m,0.,0.,1.);
}`;

export const DOF_GATHER = COMMON + COC + /* glsl */`
uniform sampler2D tSrc; uniform sampler2D tTile; uniform vec2 uTexel;
void main(){
  vec4 C = texture2D(tSrc, vUv);
  float nearC = texture2D(tTile, vUv).r;
  float R = max(abs(C.a), nearC)*uDof.z;
  if (R < .5) { gl_FragColor = vec4(C.rgb, 0.); return; }
  float rot = ign(gl_FragCoord.xy)*6.2832;
  vec3 bg = C.rgb; float bw = 1.;
  vec3 fg = vec3(0.); float fw = 0.;
  float cR = max(C.a,0.)*uDof.z;
  for (int i=0;i<SAMPLES;i++){
    float f = (float(i)+.5)/float(SAMPLES);
    float r = sqrt(f)*R, a = rot+float(i)*2.39996;
    vec4 S = textureLod(tSrc, vUv+vec2(cos(a),sin(a))*r*uTexel, 0.);
    float sR = abs(S.a)*uDof.z;
    float boost = 1.+min(max(luma(S.rgb)-.8,0.),4.)*.6; // let highlights bloom into discs
    if (S.a < 0.) {
      float w = clamp(sR-r+1.,0.,1.);
      // energy: a sample spreads over its own disc
      float e = w*(R*R)/max(sR*sR,1.);
      fg += S.rgb*e*boost; fw += e*boost;
      if (C.a < 0.) { bg += S.rgb*w; bw += w; }
    } else {
      float lim = (S.a > C.a && C.a >= 0.) ? cR : sR; // background never bleeds over sharper foreground
      float w = clamp(lim-r+1.,0.,1.)*boost;
      bg += S.rgb*w; bw += w;
    }
  }
  bg /= bw;
  float fa = clamp(fw/float(SAMPLES)*(C.a<0.?1.6:1.3),0.,1.);
  vec3 col = fw > 0. ? mix(bg, fg/fw, fa) : bg;
  float alpha = max(smoothstep(.3,1.8,cR), fa*smoothstep(.3,1.5,R));
  if (C.a < 0.) alpha = max(alpha, smoothstep(.3,1.8,-C.a*uDof.z));
  gl_FragColor = vec4(col, alpha);
}`;

export const DOF_FILL = COMMON + /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel;
void main(){
  vec4 s = texture2D(tSrc,vUv+uTexel*vec2(-.6,-.6))+texture2D(tSrc,vUv+uTexel*vec2(.6,-.6))+texture2D(tSrc,vUv+uTexel*vec2(-.6,.6))+texture2D(tSrc,vUv+uTexel*vec2(.6,.6));
  gl_FragColor = s*.25;
}`;

export const BLOOM_PRE = COMMON + /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform vec3 uThr; // threshold, knee, exposure
vec3 tap(vec2 o){ return safe(texture2D(tSrc, vUv+o*uTexel).rgb)*uThr.z; }
void main(){
  vec3 a = tap(vec2(-1.,-1.)), b = tap(vec2(1.,-1.)), c = tap(vec2(-1.,1.)), d = tap(vec2(1.,1.));
  // Karis average suppresses sparkle
  vec4 w = 1./(1.+vec4(luma(a),luma(b),luma(c),luma(d))*.25);
  vec3 col = (a*w.x+b*w.y+c*w.z+d*w.w)/(w.x+w.y+w.z+w.w);
  float br = max(col.r,max(col.g,col.b));
  float soft = clamp(br-uThr.x+uThr.y, 0., 2.*uThr.y); soft = soft*soft/(4.*uThr.y+1e-4);
  col *= max(soft, br-uThr.x)/max(br,1e-4);
  gl_FragColor = vec4(min(col, 24.), 1.);
}`;

export const BLOOM_DOWN = COMMON + /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel;
vec3 t(float x,float y){ return texture2D(tSrc, vUv+vec2(x,y)*uTexel).rgb; }
void main(){
#ifdef CHEAP
  vec3 c = t(0.,0.)*.5 + (t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.125;
#else
  vec3 c = t(0.,0.)*.125;
  c += (t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.))*.125;
  c += (t(-2.,0.)+t(2.,0.)+t(0.,-2.)+t(0.,2.))*.0625;
  c += (t(-2.,-2.)+t(2.,-2.)+t(-2.,2.)+t(2.,2.))*.03125;
#endif
  gl_FragColor = vec4(c,1.);
}`;

export const BLOOM_UP = COMMON + /* glsl */`
uniform sampler2D tSrc; uniform sampler2D tBase; uniform vec2 uTexel; uniform float uMix;
vec3 t(float x,float y){ return texture2D(tSrc, vUv+vec2(x,y)*uTexel).rgb; }
void main(){
  vec3 c = t(0.,0.)*4. + (t(-1.,0.)+t(1.,0.)+t(0.,-1.)+t(0.,1.))*2. + t(-1.,-1.)+t(1.,-1.)+t(-1.,1.)+t(1.,1.);
  gl_FragColor = vec4(mix(texture2D(tBase,vUv).rgb, c/16., uMix), 1.);
}`;

export const SHAFT_MASK = COMMON + DEPTH + /* glsl */`
uniform sampler2D tSrc; uniform vec3 uSun; // xy uv, z aspect
void main(){
  float z = zAt(vUv);
  float open = smoothstep(250., 900., z);
  vec2 d = (vUv-uSun.xy)*vec2(uSun.z,1.);
  float fall = exp(-dot(d,d)*7.);
  vec3 c = min(safe(texture2D(tSrc,vUv).rgb), 3.); c *= smoothstep(.3,1.2,luma(c))*1.3+.2;
  gl_FragColor = vec4(c*open*fall, 1.);
}`;

export const SHAFT_BLUR = COMMON + /* glsl */`
uniform sampler2D tSrc; uniform vec3 uSun; uniform float uLen;
void main(){
  vec2 st = (uSun.xy-vUv)*uLen/float(SAMPLES);
  vec2 uv = vUv + st*ign(gl_FragCoord.xy);
  vec3 acc = vec3(0.); float w = 1., ws = 0.;
  for (int i=0;i<SAMPLES;i++){ acc += texture2D(tSrc,uv).rgb*w; ws += w; w *= .96; uv += st; }
  gl_FragColor = vec4(acc/ws,1.);
}`;

export const COMPOSITE = COMMON + DEPTH + /* glsl */`
vec3 oetf(vec3 c){ return mix(pow(c,vec3(.41666))*1.055-.055, c*12.92, vec3(lessThanEqual(c,vec3(.0031308)))); }
uniform sampler2D tSrc, tAO, tDof, tBloom, tShaft;
uniform vec2 uRes;
uniform vec4 uAmt;   // ao, bloom, shafts, outdoor grade
uniform vec4 uFx;    // aberration, radial blur, impact, flash
uniform vec4 uFx2;   // wet, shock t, shock strength, time
uniform vec4 uMisc;  // vignette, exposure
uniform vec2 uCenter;
uniform vec3 uTint, uFlash, uSunCol;

// Khronos PBR Neutral, identical to three's NeutralToneMapping
vec3 neutral(vec3 c){
  float x = min(c.r,min(c.g,c.b)); c -= x < .08 ? x-6.25*x*x : .04;
  float peak = max(c.r,max(c.g,c.b)); const float st = .76, d = .24;
  if (peak < st) return c;
  float np = 1.-d*d/(peak+d-st); c *= np/peak;
  return mix(c, vec3(np), 1.-1./(.15*(peak-np)+1.));
}
vec3 sceneAt(vec2 uv){
  vec3 c = safe(textureLod(tSrc,uv,0.).rgb);
#ifdef USE_DOF
  vec4 b = textureLod(tDof,uv,0.); c = mix(c,b.rgb,b.a);
#endif
  return c;
}
vec3 h3(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }

// Lens droplets. xy: refraction offset, z: mask, w: shading (highlight > 0, rim < 0).
vec4 drops(vec2 p, float scale, float wet, float t, float slide, float density){
  float sy = mix(1.,3.,slide);
  vec2 g = vec2(p.x*scale, p.y*scale/sy);
  float colId = floor(g.x);
  vec3 rc = h3(vec2(colId,scale));
  g.y += rc.x*7. + slide*t*(.12+.15*rc.y);
  vec2 id = floor(g), f = fract(g)-.5;
  vec3 r = h3(id+scale*3.1);
  float k = r.z/density;
  if (k >= 1.) return vec4(0.);
  float life = smoothstep(k*.8, k*.8+.2, wet);
  if (life <= 0.) return vec4(0.);
  float rad = (.13+.17*fract(r.x*7.7+r.y*3.3))*(.55+.45*life);
  vec2 c = vec2((r.x-.5)*(.9-rad*2.2), slide > 0. ? -.3 : (r.y-.5)*(.9-rad*2.4));
  c.x += slide*.03*sin(g.y*9.+r.y*6.);
  vec2 d = (f-c)*vec2(1.,sy);
  vec2 q = d/rad; q.x *= 1.+clamp(q.y,-1.,1.)*.18;
  float l = length(q);
  float m = (1.-smoothstep(.75,1.,l))*life;
  float trail = 0.;
  if (slide > 0.) trail = (1.-smoothstep(rad*.15,rad*.45,abs(d.x)))*step(0.,d.y)*(1.-smoothstep(.3,2.2,d.y))*life*.45;
  float hi = (1.-smoothstep(.05,.3,length(q-vec2(-.35,.4))));
  float rim = smoothstep(.55,.95,l)*(.4+.6*clamp(q.y*.5+.5,0.,1.));
  float caust = (1.-smoothstep(0.,.5,length(q-vec2(.2,-.55))))*.5;
  vec2 o = -d/scale*m*2.4 + vec2(-d.x/scale*trail,0.);
  return vec4(o, max(m,trail), (hi*1.2+caust-rim*.8)*m);
}

void main(){
  vec2 uv = vUv;
  float asp = uRes.x/uRes.y;
  vec2 A = vec2(asp,1.);
  float ab = uFx.x;
  float dropM = 0., dropH = 0., ring = 0.;
#ifdef USE_FX
  if (uFx2.z > 0.) {
    vec2 d = (uv-uCenter)*A; float l = length(d)+1e-5;
    float t = uFx2.y, rad = .05+ (1.-(1.-t)*(1.-t))*1.1, w = .05+.08*t;
    float x = (l-rad)/w;
    ring = exp(-x*x*2.)*(1.-t)*uFx2.z;
    uv -= d/l/A*(x*ring)*.06;
    ab += ring*.8;
  }
  if (uFx2.x > 0.) {
    vec2 p = uv*A;
    // keep the middle of the frame clearer
    float edge = mix(.6,1.2,smoothstep(.15,.7,length((uv-.5)*vec2(1.2,1.))));
    float wet = uFx2.x*edge;
    vec4 a = drops(p, 8., wet, uFx2.w, 1., .8);
    vec4 b = drops(p+3.7, 11., wet, uFx2.w, 0., .55);
    vec4 c = drops(p+9.1, 22., wet*.8, uFx2.w, 0., .3);
    vec2 o = a.xy+b.xy+c.xy;
    uv += o/A;
    dropM = max(a.z,max(b.z,c.z*.7)); dropH = a.w+b.w+c.w*.5;
  }
  uv = clamp(uv, .001, .999);
#endif
  vec3 c = sceneAt(uv);
#ifdef USE_FX
  if (uFx.y > .001) {
    vec2 dir = (uCenter-uv)*uFx.y*.12;
    float j = ign(gl_FragCoord.xy);
    vec3 acc = c; 
    for (int i=1;i<10;i++) acc += sceneAt(uv+dir*((float(i)+j)/10.));
    c = acc/10.;
  }
  if (ab > .001) {
    vec2 o = (uv-mix(vec2(.5),uCenter,.5))*ab*.018;
    vec3 s1 = sceneAt(uv+o), s2 = sceneAt(uv-o), s3 = sceneAt(uv+o*.5), s4 = sceneAt(uv-o*.5);
    c = vec3(mix(s1.r,s3.r,.4), c.g*.6+(s3.g+s4.g)*.2, mix(s2.b,s4.b,.4));
  }
#endif
  float outdoor = uAmt.w;
#ifdef USE_AO
  {
    vec2 ao = textureLod(tAO,uv,0.).rg;
    float z = zAt(uv);
    float occ = (1.-ao.r)*(1.-smoothstep(.05,.2,abs(ao.g-z)/z));
    // spare foliage and sunlit areas
    float green = clamp((c.g-max(c.r,c.b))/max(c.g,1e-3)*2.5,0.,1.);
    float L = luma(c);
    occ *= uAmt.x*mix(1., .35, green*outdoor)*mix(1.,.55,smoothstep(.35,1.1,L));
#ifdef USE_DOF
    occ *= 1.-textureLod(tDof,uv,0.).a;
#endif
    c *= mix(vec3(1.), mix(vec3(.30,.30,.32), vec3(.32,.36,.55), outdoor), occ);
  }
#endif
  c *= uMisc.y*1.06; // offsets the average loss from vignette and occlusion
  c += textureLod(tBloom,uv,0.).rgb*uAmt.y;
#ifdef USE_SHAFTS
  c += textureLod(tShaft,uv,0.).rgb*uSunCol*uAmt.z;
#endif
  c *= uTint;
#ifdef USE_FX
  c = mix(c, c*1.06+vec3(.008,.012,.016), dropM*.6);
  c *= 1.+min(dropH,0.)*.45; c += max(dropH,0.)*.4;
  c += ring*.06;
#endif
  // gentle split tone before the curve: cool shadows, warm highlights
  float L0 = luma(c);
  c *= mix(vec3(1.), mix(vec3(.97,.99,1.04), vec3(1.03,1.005,.975), smoothstep(.08,.9,L0)), outdoor);

  // vignette in linear light
  vec2 vq = (vUv-.5)*vec2(mix(1.,asp,.5),1.);
  float vg = smoothstep(.4,1.1,length(vq)*1.15);
  c *= max(1.-clamp(uMisc.x,0.,1.5)*vg*.85, 0.);
  c = max(c,0.);

  c = neutral(c);
  c = oetf(clamp(c,0.,1.));

  // display-space grade: mild S curve and vibrance
  float g = mix(.35,1.,outdoor);
  vec3 sc = c*c*(3.-2.*c);
  c = mix(c, sc, .16*g);
  float l1 = luma(c), sat = max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
  c = clamp(mix(vec3(l1), c, 1.+.12*g*(1.-sat)), 0., 1.);

#ifdef USE_FX
  c = mix(c, oetf(clamp(uFlash,0.,1.)), clamp(uFx.w,0.,1.));
  if (uFx.z > .001) {
    float k = uFx.z;
    vec2 d = (vUv-uCenter)*A; float ang = atan(d.y,d.x+1e-5)*30., r = length(d);
    float ln = h3(vec2(floor(ang), floor(uFx2.w*20.))).x;
    float lines = step(.8,ln)*smoothstep(.3+.3*fract(ln*13.),.9,r)*smoothstep(.1,.5,1.-abs(fract(ang)-.5)*2.);
    // threshold against the frame's average brightness so dimmed scenes still split cleanly
    float avg = 0.;
    for (int i=0;i<9;i++) avg += min(luma(safe(textureLod(tSrc, vec2(float(i%3),float(i/3))*.33+.17, 0.).rgb)), 2.);
    float thr = max(avg/9.*.9, .01);
    float v = smoothstep(thr*.92,thr*1.08,luma(safe(textureLod(tSrc,uv,0.).rgb)));
    bool inv = k > .45; // the strongest hits invert
    v = inv ? max(1.-v, lines) : min(v, 1.-lines);
    vec3 paper = mix(vec3(1.), oetf(clamp(uFlash,0.,1.)), .5);
    vec3 ink = mix(vec3(.03,.03,.08)+paper*.04, paper, v);
    c = mix(c, ink, inv ? .95 : clamp(k*2.,0.,.8));
  }
#endif
  c += (ign(gl_FragCoord.xy)-.5)/255.;
  gl_FragColor = vec4(c, luma(c));
}`;

export const FXAA = COMMON + /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel;
void main(){
  vec4 M = texture2D(tSrc,vUv);
  float nw = texture2D(tSrc,vUv+vec2(-1.,-1.)*uTexel).a, ne = texture2D(tSrc,vUv+vec2(1.,-1.)*uTexel).a;
  float sw = texture2D(tSrc,vUv+vec2(-1.,1.)*uTexel).a, se = texture2D(tSrc,vUv+vec2(1.,1.)*uTexel).a;
  float lo = min(M.a,min(min(nw,ne),min(sw,se))), hi = max(M.a,max(max(nw,ne),max(sw,se)));
  if (hi-lo < max(.04,hi*.12)) { gl_FragColor = vec4(M.rgb,1.); return; }
  vec2 dir = vec2(-((nw+ne)-(sw+se)), (nw+sw)-(ne+se));
  float red = max((nw+ne+sw+se)*.03125, 1./128.);
  dir = clamp(dir/(min(abs(dir.x),abs(dir.y))+red), -8., 8.)*uTexel;
  vec3 a = .5*(texture2D(tSrc,vUv-dir/6.).rgb+texture2D(tSrc,vUv+dir/6.).rgb);
  vec4 b = texture2D(tSrc,vUv-dir*.5)*.25+texture2D(tSrc,vUv+dir*.5)*.25;
  vec3 bb = a*.5+b.rgb; float lb = luma(a)*.5+b.a;
  gl_FragColor = vec4((lb<lo||lb>hi)?a:bb,1.);
}`;
