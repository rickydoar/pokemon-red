// Painted patterns for the trainer classes in cast-classes.js.
// They use their own surface kind, kept negative so it stays clear of the kinds in geo.js.
// material.js reads `int(vSurf.z + .5)`, which truncates toward zero, so -4 arrives as -3.
export const PAINT = -4;

export const PAT = {
  // garments, painted in (angle, height)
  gi: 1, kimono: 2, suit: 3, biker: 4, hivis: 5, ace: 6, dress: 7, robe: 8, swim: 9, tunic: 10, tux: 11, lab: 12, shirt: 13,
  // all-over prints, painted in metres
  diamond: 20, floral: 22, pin: 23, tiger: 24, dots: 25, stars: 26, check: 27, pleat: 28, wrap: 29, hoops: 30,
  // flat emblems in -1..1
  card: 40, bolt: 41, anchor: 42, coin: 44, spade: 45, wing: 47, moon: 48,
};
// Painted over the face. The colour rides in aCol2.
export const FACE = { mask: 1, lips: 2, paint: 3 };

export const CLASS_GLSL = /* glsl */`
if (kind == -3) {
  float sa = mod(st.x + 3.14159, 6.28319) - 3.14159;
  float a = abs(sa), y = st.y, x = a*.13, sx = sa*.13, f = vExt.z, g = vExt.w;
  float fr = step(a, 1.5);
  vec2 p = vec2(x, y), sp = vec2(sx, y);
  if (pat < 1.5) { // crossed gi lapels over a bare V
    float v = (y-1.05)*.45;
    float sk = aa(max(x-v, 1.05-y))*fr;
    float l1 = sdSeg(sp, vec2(-.075,1.2), vec2(.0,1.05));
    l1 = min(l1, sdSeg(sp, vec2(.0,1.05), vec2(.09,.9)));
    float l2 = sdSeg(sp, vec2(.075,1.2), vec2(.0,1.05));
    float lap = min(l1, l2)-.016;
    alb = mix(alb, alb*.72, aa(abs(lap)-.002)*fr);
    alb = mix(alb, alb*.9, aa(lap)*fr);
    alb = mix(alb, alb*.8, aa(abs(y-1.16)-.012)*(1.-fr));
    alb = mix(alb, uAcc, aa(abs(length(vec2(sx-.085,y-1.09))-.017)-.005));
    alb = mix(alb, uAcc, aa(length(vec2(sx-.085,y-1.09))-.007));
    alb = mix(alb, vCol2, sk);
    if (sk > .5) kind = 1;
  } else if (pat < 2.5) { // kimono with a layered collar
    float v = (y-1.12)*.55;
    float sk = aa(max(x-v, 1.12-y))*fr;
    float l1 = min(sdSeg(sp, vec2(-.06,1.21), vec2(.0,1.12)), sdSeg(sp, vec2(.0,1.12), vec2(.1,.96)));
    float l2 = sdSeg(sp, vec2(.06,1.21), vec2(.0,1.12));
    float lap = min(l1, l2);
    vec2 cell = vec2(sx, y)*16.; cell.x += .5*mod(floor(cell.y),2.);
    vec2 c = fract(cell)-.5; float an = atan(c.y,c.x);
    alb = mix(alb, uAcc, aa(length(c)-(.2+.1*cos(an*5.)))*.06*.55*g);
    alb = mix(alb, alb*.7, aa(abs(lap-.024)-.002)*fr);
    alb = mix(alb, uAcc, aa(lap-.022)*fr);
    alb = mix(alb, vec3(.92), aa(lap-.008)*fr);
    alb = mix(alb, uAcc, aa(abs(y-1.165)-.016)*(1.-fr));
    alb = mix(alb, vCol2, sk);
    if (sk > .5) kind = 1;
  } else if (pat < 3.5) { // closed suit jacket with a shirt V
    float v = (y-1.0)*.36;
    float inV = max(x-v, 1.0-y);
    alb = mix(alb, alb*1.25+.02, aa(abs(fract(sx*40.)-.5)-.04)*g*.5);
    float lap = max(max(-inV, inV-.034), 1.0-y);
    lap = max(lap, -max(abs(y-1.13)-.004, .018-inV));
    alb = mix(alb, alb*.78, aa(lap)*fr);
    alb = mix(alb, alb*.5, aa(abs(lap)-.0015)*fr);
    alb = mix(alb, vCol2, aa(inV)*fr);
    alb = mix(alb, alb*.55, aa(x-.0015)*fr*step(y,1.0));
    alb = mix(alb, uAcc, aa(length(vec2(x-.012,y-.975))-.007)*fr);
    alb = mix(alb, uAcc, aa(length(vec2(x-.012,y-.925))-.007)*fr);
    alb = mix(alb, alb*.6, aa(sdBox(p-vec2(.085,.9), vec2(.03,.006), .002))*fr);
    alb = mix(alb, vCol2, aa(max(abs(sx-.085)-.016, abs(y-1.085)-.008+.006*abs(sin(sx*200.)))));
    alb = mix(alb, alb*.7, aa(abs((3.1416-a)*.13)-.0015)*step(y,.95));
  } else if (pat < 4.5) { // biker jacket: slanted zip and studs
    float z = sdSeg(sp, vec2(.04,1.17), vec2(-.03,f));
    alb = mix(alb, vCol2, aa(max(x-(y-1.07)*.45, 1.07-y))*fr);
    alb = mix(alb, vec3(.7,.72,.78), aa(z-.003)*fr*step(y,1.08));
    alb = mix(alb, vec3(.7,.72,.78), aa(sdSeg(sp, vec2(-.1,1.06), vec2(-.05,1.08))-.0025));
    alb = mix(alb, alb*.6, aa(abs(y-(f+.035))-.002));
    alb = mix(alb, vec3(.75,.77,.82), aa(length(vec2((fract(sx*30.)-.5)/30., y-1.12))-.004)*step(.09,x)*step(a,1.2));
    vec2 bp = vec2((3.1416-a)*.13, y-1.04);
    alb = mix(alb, uAcc, aa(abs(length(bp)-.06)-.007));
    alb = mix(alb, uAcc, aa(star5(vec2(bp.x,bp.y),.04)));
    gSpec = .7;
  } else if (pat < 5.5) { // coverall with reflective bands
    alb = mix(alb, vCol2, aa(abs(y-.95)-.014));
    alb = mix(alb, vCol2, aa(max(abs(x-.07)-.012, .95-y)));
    alb = mix(alb, alb*.6, aa(x-.003)*fr);
    alb = mix(alb, alb*.6, aa(abs(sdBox(vec2(sx+.1,y-1.06), vec2(.02,.022), .004))-.0018));
    alb = mix(alb, alb*.75, aa(abs(y-.9)-.012));
    vec2 bp = vec2((3.1416-a)*.13, y-1.05);
    float bolt = min(sdSeg(bp, vec2(.012,.04), vec2(-.014,0.)), min(sdSeg(bp, vec2(-.014,0.), vec2(.014,0.)), sdSeg(bp, vec2(.014,0.), vec2(-.012,-.04))))-.008;
    alb = mix(alb, uAcc, aa(bolt));
  } else if (pat < 6.5) { // ace jacket: chevrons and a contrast yoke
    float yk = 1.1 - x*.45;
    alb = mix(alb, vCol2, aa(yk-y));
    alb = mix(alb, uAcc, aa(abs(y-yk+.012)-.006));
    alb = mix(alb, vCol2, aa(abs(a-1.57)*.13-.022));
    alb = mix(alb, uAcc, aa(abs(y-.97+x*.6)-.007)*fr*step(.03,x));
    alb = mix(alb, vec3(.85), aa(x-.0035)*fr);
    alb = mix(alb, vCol2, aa(y-(f+.03)));
    alb = mix(alb, uAcc, aa(star5(vec2((3.1416-a)*.13, y-1.0),.045)));
  } else if (pat < 7.5) { // sleeveless dress bodice
    float neck = mix(1.1, 1.07, smoothstep(1.,2.2,a)) - .06*exp(-sq((a-1.57)/.4)) + .012*cos(a*5.);
    float strap = abs(x-.062)-.016;
    float sk = aa(max(neck-y, -strap));
    vec2 cell = vec2(sx, y)*18.; cell.x += .5*mod(floor(cell.y),2.);
    alb = mix(alb, uAcc, aa((length(fract(cell)-.5)-.13)/18.)*g);
    alb = mix(alb, uAcc, aa(abs(y-neck+.008)-.008));
    alb = mix(alb, alb*.8, aa(abs(x-.05+.1*(y-1.))-.0015)*step(y,1.05)*fr);
    alb = mix(alb, vCol2, sk);
    if (sk > .5) kind = 1;
  } else if (pat < 8.5) { // mystic tunic with an eye sigil
    vec2 e = vec2(sx, y-1.05);
    float eye = max(length(e-vec2(0.,-.04))-.06, length(e-vec2(0.,.04))-.06);
    alb = mix(alb, vCol2, aa(abs(eye)-.004)*fr);
    alb = mix(alb, uAcc, aa(length(e)-.014)*fr);
    alb = mix(alb, vCol2, aa(abs(y-(1.15-x*.5))-.006)*fr);
    alb = mix(alb, vCol2, aa(abs(y-(f+.02))-.008));
    alb = mix(alb, vCol2, aa(abs(x-.1)-.004)*fr*step(y,1.08));
    alb = mix(alb, vCol2, aa(abs(length(vec2((3.1416-a)*.13,y-1.04))-.05)-.005));
  } else if (pat < 9.5) { // racer swimsuit with a wave print
    float neck = mix(1.12, 1.04, smoothstep(1.,2.2,a)) - .08*exp(-sq((a-1.57)/.4)) - .02*exp(-sq(a/.3));
    float strap = abs(x-.058)-.02;
    float sk = aa(max(neck-y, -strap));
    float wv = .97 + .018*sin(sa*3.) + sx*.3;
    alb = mix(alb, uAcc, aa(abs(y-wv)-.022));
    alb = mix(alb, vec3(.95), aa(abs(y-wv-.034)-.005));
    alb = mix(alb, uAcc, aa(abs(a-1.57)*.13-.018));
    alb = mix(alb, uAcc, aa(abs(y-neck+.007)-.007));
    alb = mix(alb, vCol2, sk);
    if (sk > .5) kind = 1; else gSpec = .4;
  } else if (pat < 10.5) { // one-shoulder pelt over bare skin
    float edge = (y-1.03) - sx*1.25 + .012*sin(sa*14.);
    float sk = aa(-edge);
    alb = mix(alb, uAcc, aa(.5-sin(y*70.+sin(sx*30.)*1.6+sx*12.))*.9);
    alb = mix(alb, alb*.7, aa(abs(edge+.01)-.008));
    alb = mix(alb, vCol2, sk);
    if (sk > .5) kind = 1;
  } else if (pat < 11.5) { // ringmaster coat: frogging and a double row of buttons
    float row = (fract(y*16.)-.5)/16.;
    float on = step(.9,y)*step(y,1.14)*fr;
    alb = mix(alb, vCol2, aa(max(abs(row)-.004, x-.06))*on);
    alb = mix(alb, vCol2, aa(length(vec2(x-.06,row))-.01)*on);
    alb = mix(alb, vCol2*.7, aa(x-.004)*fr);
    alb = mix(alb, vCol2, aa(abs(y-(f+.02))-.008));
    alb = mix(alb, vCol2, aa(abs(y-1.0+x*.4)-.006)*(1.-fr));
  } else if (pat < 12.5) { // lab coat (open shell) with a coloured hem and a back mark
    float e = g*.13;
    alb = mix(alb, vCol2, aa(e-.008));
    alb = mix(alb, vCol2, aa(y-(f+.03)));
    alb = mix(alb, alb*.7, aa(abs(sdBox(vec2(e-.07,y-.78), vec2(.035,.04), .005))-.002));
    vec2 rp = vec2((sa > 0. ? sa-3.14159 : sa+3.14159)*.13, y-1.04)/.06;
    alb = mix(alb, uAcc, aa(sdR(rp))*step(1.8,a));
  } else if (pat < 13.5) { // open-collar resort shirt with blossoms
    vec2 cell = vec2(sx, y)*11.; cell.x += .5*mod(floor(cell.y),2.);
    vec2 c = fract(cell)-.5; float an = atan(c.y,c.x);
    alb = mix(alb, vCol2, aa((length(c)-(.24+.1*cos(an*5.)))/11.));
    alb = mix(alb, uAcc, aa((length(c)-.09)/11.));
    alb = mix(alb, alb*.7, aa(abs(x-.01)-.0015)*fr*step(y,1.1));
    alb = mix(alb, alb*.85, aa(y-(f+.02)));
  } else if (pat < 39.5) {
    vec2 m = st;
    if (pat < 20.5) { // harlequin
      vec2 d = vec2(m.x*14.+m.y*9., m.x*14.-m.y*9.);
      vec2 c = fract(d)-.5;
      float chk = mod(floor(d.x)+floor(d.y), 2.);
      alb = mix(alb, vCol2, chk);
      alb = mix(alb, uAcc, aa((abs(c.x)+abs(c.y)-.28)*.07)*chk);
    } else if (pat < 22.5) { // blossoms
      vec2 cell = m*12.; cell.x += .5*mod(floor(cell.y),2.);
      vec2 id = floor(cell), c = fract(cell)-.5; float an = atan(c.y,c.x);
      float on = step(.3, fract(sin(dot(id, vec2(12.9,78.2)))*437.5));
      alb = mix(alb, vCol2, aa((length(c)-(.2+.09*cos(an*5.)))/12.)*on);
      alb = mix(alb, uAcc, aa((length(c)-.07)/12.)*on);
    } else if (pat < 23.5) { // pinstripe
      alb = mix(alb, vCol2, aa((abs(fract(m.x*36.)-.5)-.07)/36.)*.8);
    } else if (pat < 24.5) { // tiger
      float s = sin(m.y*70.+sin(m.x*30.)*1.6+m.x*12.);
      alb = mix(alb, vCol2, aa(.55-s)*.9);
    } else if (pat < 25.5) { // polka dots
      vec2 cell = m*20.; cell.x += .5*mod(floor(cell.y),2.);
      alb = mix(alb, vCol2, aa((length(fract(cell)-.5)-.14)/20.));
    } else if (pat < 26.5) { // scattered stars
      vec2 cell = m*10.; cell.x += .5*mod(floor(cell.y),2.);
      vec2 c = (fract(cell)-.5)/10.;
      alb = mix(alb, vCol2, aa(star5(c,.018)));
    } else if (pat < 27.5) { // tartan
      float cx = step(.55,fract(m.x*14.)), cy = step(.55,fract(m.y*14.));
      alb = mix(alb, vCol2, (cx+cy)*.4);
      alb = mix(alb, alb*1.3+.03, aa((abs(fract(m.x*14.)-.25)-.04)/14.)*.6);
    } else if (pat < 28.5) { // pressed pleats with a hem band
      float pl = fract(m.x*22.);
      alb *= mix(.78, 1.05, pl);
      alb = mix(alb, vCol2, aa(m.y-(f+.035)));
    } else if (pat < 29.5) { // bandages
      float s = fract(m.y*40.+m.x*6.);
      alb *= mix(.75, 1., smoothstep(0.,.25,s));
    } else { // broad hoops
      alb = mix(alb, vCol2, aa((abs(fract(m.y*11.)-.5)-.25)/11.));
    }
  } else {
    vec2 e = st; float d;
    vec2 h = vec2(abs(e.x), e.y);
    if (pat < 40.5) { // playing card
      vec2 c = e*1.5; c.x = abs(c.x);
      d = min(length(c-vec2(.28,.2))-.34, max(c.x-(c.y+.65)*.75, c.y-.2))/1.5;
      d = min(d, length(abs(e)-vec2(.62,.68))-.1);
      alb = mix(alb, vec3(.6), aa(abs(sdBox(e, vec2(.86,.9), .1))-.03)*.6);
    } else if (pat < 41.5) {
      d = min(sdSeg(e, vec2(.2,.65), vec2(-.25,0.)), min(sdSeg(e, vec2(-.25,0.), vec2(.25,0.)), sdSeg(e, vec2(.25,0.), vec2(-.2,-.65))))-.13;
    } else if (pat < 42.5) {
      d = min(sdSeg(e, vec2(0.,-.6), vec2(0.,.4))-.09, abs(length(e-vec2(0.,.52))-.14)-.06);
      d = min(d, sdSeg(e, vec2(-.3,.22), vec2(.3,.22))-.07);
      d = min(d, max(abs(length(e-vec2(0.,-.05))-.55)-.08, e.y+.15));
    } else if (pat < 44.5) {
      d = min(abs(length(e)-.72)-.07, sdBox(e, vec2(.2), .02)); gSpec = 2.;
    } else if (pat < 45.5) {
      d = min(length(h-vec2(.3,-.1))-.34, max(h.x-(.75-e.y)*.78, -.1-e.y));
      d = min(d, max(h.x-(-e.y-.2)*.5, max(e.y+.2, -.75-e.y)));
    } else if (pat < 47.5) {
      d = min(sdSeg(h, vec2(.1,-.3), vec2(.7,.45)), min(sdSeg(h, vec2(.1,-.35), vec2(.7,.05)), sdSeg(h, vec2(.1,-.4), vec2(.55,-.3))))-.09;
    } else {
      d = max(length(e)-.65, -(length(e-vec2(.3,.15))-.55)); gEmit = .3*aa(d);
    }
    alb = mix(alb, vCol2, aa(d));
  }
}
if (kind == 2 && pat > .5) {
  vec2 q = vec2(abs(st.x), st.y);
  float front = smoothstep(-.02,.04,vExt.w);
  if (pat < 1.5) { // domino mask
    vec2 e = q - uEye.zw;
    float band = sdEll(e-vec2(.004,.0), vec2(uEye.x*1.9, uEye.y*1.6));
    band = min(band, sdBox(q-vec2(0.,uEye.w+.006), vec2(uEye.z,.009), .004));
    band = min(band, max(abs(e.y-.006-max(e.x,0.)*.25)-.016, -e.x));
    float hole = sdEll(e, vec2(uEye.x*1.02, uEye.y*.95));
    float mk = aa(max(band, -hole))*front;
    alb = mix(alb, vCol2, mk);
  } else if (pat < 2.5) { // lipstick
    vec2 m = st - vec2(0., uMouth.x);
    float mx = m.x/uMouth.y;
    float cv = (uMouth.z+uFace3.x)*mx*mx + uMouth.w*mx;
    float lp = sdEll(vec2(m.x, m.y-cv), vec2(uMouth.y*.95, .0042));
    alb = mix(alb, vCol2, aa(lp)*.75*front*(1.-smoothstep(.02,.2,uFace.y)));
  } else { // cheek stripes
    vec2 c = q - vec2(uEye.z+.01, uEye.w-.036);
    float d = min(sdSeg(c, vec2(-.012,.004), vec2(.012,.008)), sdSeg(c, vec2(-.01,-.006), vec2(.01,-.002)))-.0028;
    alb = mix(alb, vCol2, aa(d)*front);
  }
}
`;
