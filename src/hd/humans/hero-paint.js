import * as THREE from 'three';

// Painted garments for the later-campaign heroes. They extend the shared character shader
// only on the heroes that use them, under a surface kind of their own.
export const HK = 15;

// Each entry is GLSL run for one pattern. In scope:
//   alb, c2 (secondary colour), uHA..uHD (per-hero palette), uHSkin
//   st (angle, height) on bodies and limbs, a = |angle|, x = a*0.13, sx = signed x, y, f = hem, g = vExt.w
//   fr = 1 on the front half, bx = distance from the back centre
const PATS = {
  // ---------- shared ----------
  // Trousers with a side stripe in c2.
  trim: `
    alb = mix(alb, c2, aa(abs(a-1.57)*.06-.008));
    if (f > .05) alb = mix(alb, alb*.88, aa(y-(f+.02)));`,
  // Cloth wraps spiralling up a limb.
  wraps: `
    float s = fract(y*26.+st.x/6.2832*2.);
    alb = mix(alb, c2, aa(s-.5));
    alb *= .82+.18*smoothstep(0.,.25,fract(s*2.));`,
  // Netting over skin.
  mesh: `
    vec2 m = vec2(st.x*1.6, y*28.);
    vec2 d = abs(fract(vec2(m.x+m.y, m.x-m.y))-.5);
    float n = aa(.36-max(d.x,d.y));
    alb = mix(uHSkin*.85, c2, n);`,
  // Plain cloth with a hem band (g = width) and a thin second line.
  band: `
    float w = g > 0. ? g : .03;
    alb = mix(alb, c2, aa(y-(f+w)));
    alb = mix(alb, uHA, aa(abs(y-(f+w+.012))-.005));`,
  // Flat panel: st in 0..1 across and down, border in c2.
  panel: `
    float e = min(min(st.x,1.-st.x)*.8, (1.-st.y)*1.6);
    alb = mix(alb, c2, aa(e-.07));
    alb = mix(alb, uHA, aa(abs(e-.1)-.012));`,
  // Cape: st.x -1..1 across, st.y 0..1 down.
  cape: `
    float e = min((1.-abs(st.x))*.55, (1.-st.y)*(g > 0. ? g : .9));
    alb = mix(alb, c2, aa(e-.018));
    alb *= .93+.07*sin(st.x*18.85);`,
  // Gold cuff rings for uniforms.
  cuffs: `
    float r = y-f;
    float m = aa(abs(mod(r-.012,.026)-.013)-.007)*step(r,.09);
    alb = mix(alb, c2, m); gSpec = m*1.6;`,
  // Suit sleeve with buttons at the cuff.
  suitSleeve: `
    alb = mix(alb, c2, aa(y-(f+.014)));
    float b = length(vec2((st.x-1.9)*.045, (fract((y-f)*55.)-.5)/55.));
    alb = mix(alb, uHA, aa(b-.005)*step(f+.02,y)*step(y,f+.075));`,
  // Pressed trousers.
  slacks: `
    if (f > .05) { alb = mix(alb, alb*1.14, aa(abs(st.x)*.06-.003)*.7); alb = mix(alb, alb*.85, aa(y-(f+.02))); alb *= 1.-.12*aa(abs(y-.43-.012*st.x)-.003)*step(a,.7); }
    else alb = mix(alb, alb*.7, aa(x-.003)*step(.73,y)*fr);`,
  // Striped necktie: st.x across -1..1, st.y down in metres.
  tie: `alb = mix(alb, c2, aa(abs(fract(st.y*28.+st.x*.35)-.5)-.16));`,
  // Boot shaft with a pointed cuff and front lacing or piping.
  boot: `
    float top = f-.035-.03*(1.-min(a,1.));
    alb = mix(alb, c2, aa(top-y));
    alb = mix(alb, uHA, aa(abs(y-top)-.004));
    alb = mix(alb, alb*.75, aa(abs(a-1.57)*.05-.002));
    gSpec = .5;`,

  // ---------- Surge ----------
  tank: `
    float neck = 1.21 - .2*exp(-sq((a-1.57)/.5)) - .1*exp(-sq(a/.5)) - .09*exp(-sq((a-3.1416)/.5));
    float sk = aa(neck-y);
    alb = mix(alb, c2, aa(abs(y-neck+.007)-.007));
    vec2 bp = vec2(sx, y-1.0)/.05;
    alb = mix(alb, uHA, aa(hBolt(bp))*fr);
    alb *= 1.-.14*aa(abs(y-.93+.01*sin(st.x*3.))-.003)*step(.5,a)*step(a,1.3);
    alb = mix(alb, uHSkin, sk);
    if (sk > .5) kind = 1;`,
  camo: `
    vec2 p = vec2(st.x*.075, y);
    alb = hCamo(p, alb, c2, uHB);
    if (f > .05) {
      vec2 pq = vec2((st.x-1.4)*.075, y-.56);
      float pd = sdBox(pq, vec2(.04,.05), .006);
      alb = mix(alb, alb*.82, aa(pd));
      alb = mix(alb, uHC, aa(sdBox(pq-vec2(0.,.036), vec2(.042,.015), .004)));
      alb = mix(alb, alb*.45, aa(abs(pd)-.002));
      alb *= 1.-.18*aa(abs(y-.42-.012*st.x)-.003)*step(a,.8);
    } else alb = mix(alb, alb*.6, aa(x-.003)*step(.73,y)*fr);`,

  // ---------- Erika ----------
  kimono: `
    alb = hBlossom(vec2(st.x*.1273, y), alb, uHB, uHC);
    // crossed collar: left over right
    float l1 = sx - (y-1.0)*.62, l2 = -sx - (y-1.0)*.62, op = min(l1,l2);
    alb = mix(alb, mix(vec3(.95,.93,.9), uHSkin, aa(.034-op)), aa(-op)*fr);
    alb = mix(alb, c2, aa(abs(l2)-.016)*fr*step(l1,0.));
    alb = mix(alb, c2*.6, aa(abs(l1+.017)-.002)*fr);
    alb = mix(alb, c2, aa(abs(l1)-.016)*fr);
    alb = mix(alb, c2, aa(1.175-y)*(1.-fr));`,
  kimonoSleeve: `
    alb = hBlossom(vec2(st.x*.1273, y), alb, uHB, uHC);
    alb = mix(alb, c2, aa(y-(f+.028)));
    alb = mix(alb, uHA, aa(abs(y-(f+.04))-.005));`,
  hakama: `
    float pl = fract(st.x/6.2832*14.);
    alb *= mix(.8, 1.04, smoothstep(0.,.35,pl));
    alb = mix(alb, alb*.6, aa(pl-.04)*.6);
    float h = y-f;
    alb = mix(alb, c2, aa(h-.035));
    alb = mix(alb, uHA, aa(abs(h-.05)-.006));
    vec2 fp = vec2((fract(st.x/6.2832*14.)-.5)*.11, h-.1);
    alb = mix(alb, c2, aa(hFlower(fp, .026)));
    alb = mix(alb, uHA, aa(length(fp)-.008));`,
  obi: `
    vec2 p = vec2(st.x*.1273, y)*30.;
    vec2 d = abs(fract(vec2(p.x+p.y,p.x-p.y))-.5);
    alb = mix(alb, c2, aa(abs(max(d.x,d.y)-.3)-.07)*.8);
    alb = mix(alb, c2, aa(abs(y-f)-.012));`,

  // ---------- Koga ----------
  gi: `
    float l1 = sx - (y-1.0)*.7, l2 = -sx - (y-1.0)*.7;
    float open = -min(l1,l2);
    vec2 m = vec2(sx, y)*34.;
    vec2 d = abs(fract(vec2(m.x+m.y, m.x-m.y))-.5);
    vec3 net = mix(uHSkin*.8, uHC, aa(.33-max(d.x,d.y)));
    alb = mix(alb, net, aa(open+.012)*fr);
    alb = mix(alb, c2, aa(abs(l2)-.012)*fr*step(l1,0.));
    alb = mix(alb, alb*.5, aa(abs(l1+.014)-.003)*fr);
    alb = mix(alb, c2, aa(abs(l1)-.012)*fr);
    alb = mix(alb, c2, aa(y-(f+.022)));
    alb = mix(alb, c2, aa(abs(a-1.57)*.13-.004)*.7);
    vec2 bp = vec2(bx, y-1.04);
    alb = mix(alb, c2, aa(hShuriken(bp/.05))*(1.-fr)*.9);`,
  ninjaLeg: `
    if (f > .05) {
      alb = mix(alb, c2, aa(abs(st.x-1.57)*.07-.006));
      alb *= 1.-.2*aa(abs(y-.5-.02*sin(st.x*2.))-.004);
    }`,

  // ---------- Sabrina ----------
  psychic: `
    // dark side panels sweeping in to the waist, gold piping, high collar
    float side = .075 + .5*max(y-1.0,0.)*.6 + max(.9-y,0.)*.5;
    float sd = side-x;
    alb = mix(alb, c2, aa(sd));
    alb = mix(alb, uHA, aa(abs(sd)-.005));
    float vee = (y-1.1) - x*.9;
    alb = mix(alb, c2, aa(-vee)*fr);
    alb = mix(alb, uHA, aa(abs(vee)-.005)*fr);
    alb = mix(alb, uHA, aa(abs(y-.9+x*.35)-.012));
    alb = mix(alb, c2, aa(abs(y-.9+x*.35)-.006));
    alb = mix(alb, uHA, aa(abs(length(vec2(sx,y-1.06))-.016)-.004)*fr);
    alb = mix(alb, uHB, aa(length(vec2(sx,y-1.06))-.011)*fr);
    alb = mix(alb, c2, aa(1.1+bx*.5-y)*(1.-fr));
    gSpec = .25;`,
  psychicSleeve: `
    float r = y-f;
    alb = mix(alb, c2, aa(r-.09-.03*(1.-min(a/1.5,1.))));
    alb = mix(alb, uHA, aa(abs(r-.09-.03*(1.-min(a/1.5,1.)))-.006));
    alb = mix(alb, uHA, aa(abs(r-.02)-.006));
    gSpec = .25;`,
  psychicLeg: `
    if (f > .05) alb = mix(alb, c2, aa(abs(st.x-1.57)*.06-.006));`,

  // ---------- Blaine ----------
  vest: `
    // sweater vest over a shirt
    float v = (y-1.06)*.55 - x;
    float shirtM = aa(-v)*fr;
    vec2 p = vec2(sx, y)*16.;
    vec2 d = abs(fract(vec2(p.x+p.y,p.x-p.y))-.5);
    alb = mix(alb, uHB, aa(max(d.x,d.y)-.22)*.55);
    alb = mix(alb, uHA, aa(abs(v+.008)-.008)*fr);
    alb = mix(alb, uHA, aa(y-(f+.025)));
    alb = mix(alb, c2, shirtM);`,
  labcoat: `
    float e = g*.13;
    alb = mix(alb, c2, aa(abs(e-.012)-.0015)*.7);
    vec2 pq = vec2(e-.07, y-.76);
    alb = mix(alb, c2, aa(abs(sdBox(pq, vec2(.035,.04), .005))-.0018));
    alb = mix(alb, c2, aa(abs(y-.9)-.002)*step(2.,a));
    alb = mix(alb, c2, aa(bx-.002)*step(y,.75));
    alb = mix(alb, c2, aa(length(vec2(e-.02, .9))-.007));
    alb = mix(alb, c2, aa(length(vec2(e-.02, .8))-.007));`,

  // ---------- Giovanni / president ----------
  suit: `
    float e = g*.13;
    alb *= .96+.04*aa(abs(fract(st.x*9.)-.5)-.06);
    alb = mix(alb, c2, aa(e-.005));
    // flap pockets
    vec2 pq = vec2(e-.065, y-(f+.1));
    alb = mix(alb, alb*.78, aa(sdBox(pq, vec2(.036,.011), .003)));
    alb = mix(alb, alb*.55, aa(abs(sdBox(pq, vec2(.036,.011), .003))-.0015)*.8);
    alb = mix(alb, uHA, aa(length(vec2(e-.016, .93))-.008));
    alb = mix(alb, uHA, aa(length(vec2(e-.016, .86))-.008));
    alb = mix(alb, alb*.7, aa(abs(a-1.57)*.13-.0015)*.7);
    alb = mix(alb, alb*.7, aa(bx-.0018)*step(y,.8));
    alb = mix(alb, alb*.8, aa(y-(f+.015)));`,
  boss: `
    float e = g*.13;
    alb = mix(alb, c2, aa(e-.006));
    vec2 pq = vec2(e-.065, y-(f+.1));
    alb = mix(alb, c2, aa(sdBox(pq, vec2(.036,.01), .003)));
    alb = mix(alb, uHA, aa(length(vec2(e-.018, .92))-.009));
    alb = mix(alb, uHA, aa(length(vec2(e-.018, .85))-.009));
    alb = mix(alb, alb*.7, aa(abs(a-1.57)*.13-.0015)*.7);
    alb = mix(alb, c2, aa(y-(f+.018)));`,
  waistcoat: `
    float v = (y-1.07)*.5 - x;
    alb *= .95+.05*aa(abs(fract(st.x*8.)-.5)-.08);
    alb = mix(alb, c2, aa(-v)*fr);
    alb = mix(alb, alb*.6, aa(abs(v)-.002)*fr);
    alb = mix(alb, uHA, aa(length(vec2(x,(fract(y*20.)-.5)/20.))-.006)*fr*step(y,1.06));
    alb = mix(alb, alb*.6, aa(x-.0015)*fr*step(y,1.07));
    // watch chain
    float ch = abs(y-(.97 - .02*sin(clamp(sx/.07,0.,1.)*3.14)))-.003;
    alb = mix(alb, uHA, aa(ch)*step(0.,sx)*step(sx,.07));`,

  // ---------- Lorelei ----------
  frost: `
    // sleeveless fitted top
    float arm = 1.22 - .16*exp(-sq((a-1.57)/.42));
    float sk = aa(arm-y);
    float v = (y-1.13)*.7 - x;
    alb = mix(alb, c2, aa(abs(v+.008)-.008)*fr);
    alb = mix(alb, c2, aa(abs(y-arm+.006)-.006));
    alb = mix(alb, uHB, aa(abs(a-1.57)*.13-.014)*step(y,1.06));
    alb = mix(alb, c2, aa(abs(y-.95)-.011));
    alb = mix(alb, uHA, aa(sdBox(vec2(x,y-.95), vec2(.018,.016), .003))*fr);
    alb = mix(alb, c2, aa(length(vec2(x,(fract(y*22.)-.5)/22.))-.004)*fr*step(.98,y)*step(y,1.1));
    float nk = aa(-v)*fr;
    alb = mix(alb, uHSkin, max(sk,nk));
    if (max(sk,nk) > .5) kind = 1;`,
  pencil: `
    float h = y-f;
    alb = mix(alb, c2, aa(h-.02));
    alb = mix(alb, uHA, aa(abs(h-.032)-.004));
    alb = mix(alb, alb*.6, aa(abs(sx-.06)-.002)*fr*step(h,.12));
    alb = mix(alb, alb*.65, aa(abs(a-1.57)*.13-.002));
    alb = mix(alb, uHB, aa(hFlake(vec2(sx+.07, h-.1)/.035))*fr);`,

  // ---------- Bruno ----------
  brawn: `
    vec2 q = vec2(x,y);
    float sh = 0.;
    // pectorals
    float pc = length((q-vec2(.068,1.1))*vec2(1.,1.35))-.068;
    sh = max(sh, aaw(abs(pc)-.003,.004)*step(y,1.085)*.9);
    sh = max(sh, .35*aaw(abs(pc+.012)-.008,.008)*step(y,1.07));
    // sternum and abs
    sh = max(sh, aaw(sdSeg(q,vec2(0.,.9),vec2(0.,1.1))-.002,.004)*.8);
    for (int i=0;i<3;i++){ float yy = 1.005-float(i)*.038; sh = max(sh, aaw(sdSeg(q,vec2(.01,yy),vec2(.04,yy+.006))-.002,.004)*.7); }
    sh = max(sh, aaw(sdSeg(q,vec2(.058,.91),vec2(.062,1.02))-.002,.005)*.5);
    sh = max(sh, aaw(sdSeg(q,vec2(.02,1.155),vec2(.09,1.165))-.0015,.004)*.5);
    // back
    vec2 bq = vec2(bx,y);
    float bk = aaw(sdSeg(bq,vec2(0.,.92),vec2(0.,1.15))-.003,.006)*.8;
    bk = max(bk, aaw(sdSeg(bq,vec2(.04,1.12),vec2(.06,1.04))-.003,.006)*.6);
    bk = max(bk, aaw(sdSeg(bq,vec2(.06,1.04),vec2(.11,1.08))-.003,.006)*.5);
    alb *= mix(vec3(1.), vec3(.78,.62,.6), mix(bk,sh,fr));
    kind = 1;`,
  giPants: `
    if (f > .05) {
      alb *= 1.-.16*aa(abs(y-.47-.03*st.x)-.004)*step(a,1.2);
      alb *= 1.-.14*aa(abs(y-.6+.03*st.x)-.004)*step(a,1.);
      alb *= 1.-.14*aa(abs(y-(f+.06)-.015*sin(st.x*3.))-.004);
      alb = mix(alb, c2, aa(y-(f+.025)));
      alb = mix(alb, c2, aa(abs(st.x-1.57)*.08-.005));
    }`,

  // ---------- Agatha ----------
  dress: `
    alb = mix(alb, c2, aa(1.15+.02*abs(sin(st.x*10.))-y));
    alb = mix(alb, uHA, aa(length(vec2(x,(fract(y*20.)-.5)/20.))-.005)*fr*step(y,1.13));
    alb = mix(alb, alb*.75, aa(abs(a-1.57)*.13-.002));`,
  dressSkirt: `
    float h = y-f;
    alb *= .9+.1*sin(st.x*12.);
    float sc = .05+.018*abs(sin(st.x*12.));
    alb = mix(alb, c2, aa(h-sc));
    alb = mix(alb, uHA, aa(abs(h-sc-.014)-.005));
    vec2 dp = vec2((fract(st.x/6.2832*24.)-.5)*.06, h-.025);
    alb = mix(alb, alb*.7, aa(length(dp)-.007));`,
  apron: `
    float e = min(min(st.x,1.-st.x), (1.-st.y)*1.2);
    float sc = .1+.04*abs(sin((st.x+st.y)*30.));
    alb = mix(alb, c2, aa(e-sc));
    alb = mix(alb, alb*.8, aa(abs(e-sc-.03)-.008));
    alb *= .95+.05*sin(st.x*25.);`,

  // ---------- Lance ----------
  dragon: `
    // high-collared jumpsuit with swept orange panels
    float sw = (y-1.0) - x*.6;
    alb = mix(alb, uHB, aa(sw));
    alb = mix(alb, c2, aa(abs(sw)-.016));
    alb = mix(alb, uHA, aa(abs(sw+.03)-.004));
    alb = mix(alb, c2, aa(abs(a-1.57)*.13-.012)*step(sw,0.));
    alb = mix(alb, uHA, aa(x-.003)*fr*step(sw,-.03));
    alb = mix(alb, c2, aa(1.165-y));`,
  dragonSleeve: `
    float r = y-f;
    alb = mix(alb, c2, aa(r-.05-.03*(1.-min(a,1.5)/1.5)));
    alb = mix(alb, uHA, aa(abs(r-.065-.03*(1.-min(a,1.5)/1.5))-.005));
    alb = mix(alb, c2, aa(abs(st.x-1.57)*.05-.008));`,
  dragonLeg: `
    float d = abs((f > .05 ? st.x : a)-1.57)*.065;
    alb = mix(alb, c2, aa(d-.012));
    alb = mix(alb, uHA, aa(abs(d-.02)-.003));`,
  dragonCape: `
    float e = min((1.-abs(st.x))*.6, (1.-st.y)*1.);
    alb = mix(alb, c2, aa(e-.02));
    alb = mix(alb, c2, aa(abs(e-.036)-.004));
    vec2 p = vec2(st.x*.36, (.45-st.y)*.95)/.12;
    float r = length(p);
    alb = mix(alb, c2, aa(abs(r-.9)-.07));
    alb = mix(alb, c2, aa(hClaw(p)));`,

  // ---------- Fuji ----------
  robe: `
    float l1 = sx - (y-1.02)*.6, l2 = -sx - (y-1.02)*.6;
    alb = mix(alb, uHB, aa(-min(l1,l2))*fr);
    alb = mix(alb, c2, aa(abs(l2)-.016)*fr*step(l1,0.));
    alb = mix(alb, alb*.6, aa(abs(l1+.018)-.002)*fr);
    alb = mix(alb, c2, aa(abs(l1)-.016)*fr);
    alb = mix(alb, c2, aa(1.175-y)*(1.-fr));`,
  haori: `
    float e = g*.13;
    alb = mix(alb, c2, aa(e-.028));
    alb = mix(alb, alb*.6, aa(abs(e-.028)-.002));
    float wv = f+.06+.01*sin(st.x*16.);
    alb = mix(alb, c2, aa(y-wv));
    alb = mix(alb, uHA, aa(abs(y-wv-.014)-.004));
    vec2 bp = vec2(bx, y-1.04);
    float r = length(bp);
    alb = mix(alb, uHA, aa(abs(r-.05)-.006));
    alb = mix(alb, uHA, aa(hFlower(bp, .036)));
    vec2 cp = vec2(e-.07, y-1.08);
    alb = mix(alb, uHA, aa(abs(length(cp)-.018)-.004));
    alb = mix(alb, uHA, aa(length(cp)-.007));`,
  robeSkirt: `
    float h = y-f;
    alb *= .92+.08*sin(st.x*10.);
    alb = mix(alb, c2, aa(h-.025));
    alb = mix(alb, alb*.7, aa(abs(sx+.04)-.003)*fr);`,

  // ---------- Captain ----------
  naval: `
    // double-breasted jacket with a white shirt vee
    float v = (y-1.06)*.55 - x;
    alb = mix(alb, c2, aa(-v)*fr);
    alb = mix(alb, uHA, aa(abs(v+.006)-.005)*fr);
    alb = mix(alb, alb*.6, aa(abs(sx+.05)-.002)*fr*step(y,1.0));
    float b = length(vec2(x-.045,(fract((y-.02)*14.)-.5)/14.));
    float bm = aa(b-.009)*fr*step(y,1.04)*step(.8,y);
    alb = mix(alb, uHA, bm); gSpec = bm*1.6;
    alb = mix(alb, uHA, aa(sdSeg(vec2(x,y), vec2(.07,.83), vec2(.13,.84))-.005)*fr);
    alb = mix(alb, uHA, aa(y-(f+.015)));
    alb = mix(alb, alb*.65, aa(bx-.002)*step(y,.85));`,

  // ---------- Safari warden ----------
  safari: `
    float v = (y-1.12)*.6 - x;
    float nk = aa(-v)*fr;
    alb = mix(alb, alb*.75, aa(abs(x-.012)-.0018)*fr*step(y,1.12));
    alb = mix(alb, c2, aa(length(vec2(x,(fract(y*16.)-.5)/16.))-.005)*fr*step(y,1.12));
    vec2 pq = vec2(x-.07, y-1.04);
    float pd = sdBox(pq, vec2(.032,.034), .005);
    alb = mix(alb, alb*.9, aa(pd)*fr);
    alb = mix(alb, alb*.55, aa(abs(pd)-.0018)*fr);
    alb = mix(alb, alb*.6, aa(abs(pq.x)-.0015)*step(pd,0.)*fr);
    alb = mix(alb, c2, aa(sdBox(pq-vec2(0.,.028), vec2(.035,.012), .003))*fr);
    alb = mix(alb, uHA, aa(length(pq-vec2(0.,.024))-.005)*fr);
    alb = mix(alb, c2, aa(1.11+.01*cos(a*3.)-y)*(1.-fr));
    alb = mix(alb, uHSkin, nk);
    if (nk > .5) kind = 1;`,
  safariShorts: `
    if (f > .05) {
      vec2 pq = vec2((st.x-1.4)*.08, y-.62);
      float pd = sdBox(pq, vec2(.036,.04), .006);
      alb = mix(alb, alb*.88, aa(pd));
      alb = mix(alb, c2, aa(sdBox(pq-vec2(0.,.03), vec2(.038,.012), .004)));
      alb = mix(alb, alb*.5, aa(abs(pd)-.002));
      alb = mix(alb, alb*.8, aa(y-(f+.025)));
    } else alb = mix(alb, alb*.65, aa(x-.003)*step(.73,y)*fr);`,

  // ---------- emblems, st in -1..1 ----------
  eBolt: `alb = mix(alb, c2, aa(hBolt(st*.95))); gSpec = 1.6;`,
  eAnchor: `alb = mix(alb, c2, aa(hAnchor(st))); gSpec = 1.6;`,
  eFlake: `alb = mix(alb, c2, aa(hFlake(st*1.1))); gSpec = 1.;`,
  eFlower: `alb = mix(alb, c2, aa(hFlower(st,.8))); alb = mix(alb, uHC, aa(length(st)-.22));`,
  eShuriken: `alb = mix(alb, c2, aa(hShuriken(st))); alb = mix(alb, vec3(.05), aa(length(st)-.15)); gSpec = 1.6;`,
  eLens: `
    alb = mix(alb, c2, smoothstep(.5,-1.,st.y));
    alb = mix(alb, vec3(1.), aa(abs(st.x+st.y*.7-.3)-.1)*.75);
    alb = mix(alb, vec3(1.), aa(abs(st.x+st.y*.7+.05)-.04)*.6);
    gSpec = 1.;`,
  ePaw: `
    float d = sdEll(st-vec2(0.,-.25), vec2(.36,.28));
    d = min(d, length(vec2(abs(st.x)-.2, st.y-.32))-.15);
    d = min(d, length(vec2(abs(st.x)-.5, st.y-.08))-.14);
    alb = mix(alb, c2, aa(d));`,
  eGem: `
    vec2 q = abs(st); float d = q.x+q.y*.8;
    alb = mix(alb, c2, aa(d-.6)); alb *= mix(1.2,.8,step(0.,st.x+st.y*.5)); gSpec = 1.; gEmit = .25*aa(d-.6);`,
  eMaster: `
    float r = length(st);
    alb = mix(vec3(.92), alb, aa(-st.y));
    alb = mix(alb, c2, aa(length(vec2(abs(st.x)-.55, st.y-.45))-.25));
    alb = mix(alb, vec3(.04), aa(min(abs(st.y)-.08, abs(r-.28)-.07)));
    alb = mix(alb, vec3(.95), aa(r-.22)); gSpec = 1.;`,
  eSafari: `
    float r = length(st);
    alb = mix(hCamo(st*.12, alb, c2, uHB), vec3(.92), aa(st.y));
    alb = mix(alb, vec3(.04), aa(min(abs(st.y)-.08, abs(r-.28)-.07)));
    alb = mix(alb, vec3(.95), aa(r-.22)); gSpec = 1.;`,
  eMedals: `
    float i = floor((st.x+1.)*2.);
    vec3 m = i < .5 ? vec3(.8,.1,.1) : i < 1.5 ? vec3(.1,.3,.8) : i < 2.5 ? vec3(.9,.7,.1) : vec3(.1,.6,.3);
    alb = mix(m, vec3(.95), aa(abs(fract((st.x+1.)*2.)-.5)-.1));`,
};

export const P = Object.fromEntries(Object.keys(PATS).map((k, i) => [k, i + 2]));

const HEAD = /* glsl */`
uniform vec3 uHA; uniform vec3 uHB; uniform vec3 uHC; uniform vec3 uHD; uniform vec3 uHSkin;
uniform vec4 uHFace; // lipstick, eyeshadow, forehead lines, gold tooth
uniform vec3 uHLip; uniform vec3 uHShadow;
float hN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hdHash(i),hdHash(i+vec2(1,0)),f.x), mix(hdHash(i+vec2(0,1)),hdHash(i+vec2(1,1)),f.x), f.y); }
vec3 hCamo(vec2 p, vec3 a, vec3 b, vec3 c){
  float n1 = hN(p*13.)*.7+hN(p*31.)*.3, n2 = hN(p*15.+7.3)*.7+hN(p*33.+3.1)*.3;
  a = mix(a, b, aa(.56-n1)); return mix(a, c, aa(.6-n2)); }
float hTri(vec2 p, vec2 a, vec2 b, vec2 c){
  vec2 e0=b-a,e1=c-b,e2=a-c, v0=p-a,v1=p-b,v2=p-c;
  vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.), q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.), q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.);
  float s=sign(e0.x*e2.y-e0.y*e2.x);
  vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x)));
  return -sqrt(d.x)*sign(d.y); }
float hBolt(vec2 p){ return min(hTri(p, vec2(.35,1.), vec2(-.55,-.15), vec2(.2,-.05)), hTri(p, vec2(-.2,.1), vec2(.55,.15), vec2(-.35,-1.))); }
float hFlower(vec2 p, float r){ float an = atan(p.y,p.x); return length(p) - r*(.72+.28*abs(cos(an*2.5))); }
vec3 hBlossom(vec2 p, vec3 a, vec3 b, vec3 c){
  vec2 g = p/.125; vec2 i = floor(g); float h = hdHash(i+3.);
  vec2 o = (fract(g)-.5-(vec2(h,hdHash(i+9.))-.5)*.3)*.125;
  o = rot(h*6.)*o;
  float r = .02+.012*h;
  float lf = sdEll(rot(.8)*(o-vec2(r*.9,-r*.5)), vec2(r*.7,r*.3));
  a = mix(a, vec3(.1,.32,.1), aa(lf)*.85);
  a = mix(a, b, aa(hFlower(o,r)));
  return mix(a, c, aa(length(o)-r*.3)); }
float hShuriken(vec2 p){ p = rot(.4)*p; vec2 q = abs(p); return min(q.x*3.2+q.y, q.y*3.2+q.x)-.95; }
float hFlake(vec2 p){ float an = atan(p.y,p.x); an = mod(an,1.0472)-.5236; vec2 q = length(p)*vec2(cos(an),abs(sin(an)));
  return min(sdSeg(q,vec2(0.),vec2(.9,0.)), sdSeg(q,vec2(.5,0.),vec2(.72,.22)))-.07; }
float hAnchor(vec2 p){ vec2 q = vec2(abs(p.x),p.y);
  float d = sdSeg(q,vec2(0.,-.7),vec2(0.,.5))-.09;
  d = min(d, abs(length(q-vec2(0.,.62))-.15)-.06);
  d = min(d, sdSeg(q,vec2(0.,.28),vec2(.32,.28))-.07);
  d = min(d, max(abs(length(q-vec2(0.,-.1))-.6)-.08, q.y+.15));
  return min(d, hTri(q, vec2(.45,-.2), vec2(.8,-.2), vec2(.62,.05))); }
float hClaw(vec2 p){ p = rot(-.5)*p; float d = 1.;
  for (int i=-1;i<2;i++){ vec2 q = p-vec2(float(i)*.36,0.); q.x -= .25*q.y*q.y; d = min(d, max(abs(q.x)-.11*(1.-q.y*q.y*2.2), abs(q.y)-.65)); }
  return d; }
vec3 hFace(vec3 c, vec3 l){
  float front = smoothstep(.03,.07,l.z); if (front <= 0.) return c;
  float w = max(length(fwidth(l.xy))*.6, .00025);
  vec2 q = vec2(abs(l.x), l.y); vec3 o = c;
  if (uHFace.y > 0.) { vec2 e = rot(uEye2.x)*(q-uEye.zw); float s = sdEll(e-vec2(uEye.x*.25, uEye.y*.75), vec2(uEye.x*1.05, uEye.y*.75));
    o = mix(o, o*uHShadow*1.6, aaw(s,.006)*uHFace.y*(1.-gFlat)*step(uEye.y*.2,e.y)); }
  if (uHFace.z > 0.) { float d = min(abs(l.y-.012-.003*cos(q.x*60.)), abs(l.y-.026-.003*cos(q.x*60.)))-.0007;
    o = mix(o, o*vec3(.72,.48,.45), aaw(max(d,q.x-.035),w*1.5)*uHFace.z); }
  vec2 m = l.xy - vec2(0., uMouth.x); float mw = uMouth.y, mx = m.x/mw;
  float curve = (uMouth.z+uFace3.x)*(mx*mx) + uMouth.w*mx;
  if (uHFace.x > 0. && uFace.y <= .02) {
    float lip = sdEll(vec2(m.x, m.y-curve+.0022), vec2(mw*.75, .0032));
    o = mix(o, uHLip, aaw(lip,w*1.5)*uHFace.x*step(m.y-curve,-.0012)); }
  if (uHFace.w > 0. && uFace.y > .02) {
    float mw2 = mw*(.8+.3*uFace.y), mt = .004 + curve*.6 + max(-uFace3.x,0.)*-.6;
    float t = sdBox(vec2(m.x-mw2*.3, m.y-mt+.004), vec2(.004,.004), .0005);
    o = mix(o, vec3(1.,.72,.12), aaw(t,w)); }
  return mix(c, o, front); }
`;

const BODY = Object.entries(PATS).map(([k, src]) => `if (hp == ${P[k]}) {${src}\n}`).join(' else ');
const FRAG = /* glsl */`
if (kind == ${HK}) {
  int hp = int(pat+.5); vec3 c2 = vCol2;
  float a = abs(st.x); a = min(a, 6.28319-a);
  float y = st.y, x = a*.13, sx = st.x*.13, f = vExt.z, g = vExt.w, fr = step(a, 1.5708), bx = (3.14159-a)*.13;
  kind = 0;
  ${BODY}
}
`;

const END = 'diffuseColor.rgb = vec3(1.);';
const col = (c) => ({ value: new THREE.Color(c) });

// L.paint: { pal: [a, b, c, d], lip, lipK, shadow, shadowK, lines, tooth }
export function paintHero(m, L) {
  const o = L.paint || {}, pal = o.pal || [];
  const u = m.userData.u;
  ['uHA', 'uHB', 'uHC', 'uHD'].forEach((k, i) => { u[k] = col(pal[i] ?? L.acc ?? 0xffffff); });
  u.uHSkin = col(L.skin); u.uHLip = col(o.lip ?? 0xc04050); u.uHShadow = col(o.shadow ?? 0x8060a0);
  u.uHFace = { value: new THREE.Vector4(o.lip ? o.lipK ?? 0.7 : 0, o.shadow ? o.shadowK ?? 0.5 : 0, o.lines ?? 0, o.tooth ?? 0) };
  const key = m.customProgramCacheKey() + '|heroes', base = m.onBeforeCompile;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.fragmentShader = sh.fragmentShader
      .replace('vec3 face(vec3 skin, vec3 l){', () => HEAD + 'vec3 face(vec3 skin, vec3 l){')
      .replace(END, () => FRAG + 'if (kind == 2) alb = hFace(alb, vec3(st, vExt.w));\n' + END);
  };
}
