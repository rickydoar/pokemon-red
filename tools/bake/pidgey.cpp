// Offline baker for the Pidgey creature. Run: node tools/bake/pidgey.mjs
#include "pidgey_sdf.h"
#include <sstream>
#include <map>

// ---------- part ids (mirrored in src/hd/creatures/pidgey/material.js) ----------
enum Part { BODY = 0, BEAK = 1, MOUTH = 2, FOOT = 3, CLAW = 4, BIB = 5, CREST_B = 6, CREST_C = 7, TAIL = 8, FLIGHT = 9, COVERT = 10, ARM = 11 };

struct Vtx {
  V p, n, mp, mn; // mp/mn: morph deltas
  float d[4] = {0, 1, 0, 0}; // part, ao, u, v
  float e[4] = {0, 0, 0, 0}; // seed, side, extra, extra
  int bi[4] = {0, 0, 0, 0}; float bw[4] = {1, 0, 0, 0};
};
std::vector<Vtx> VS; std::vector<uint32_t> IS;

struct Bone { std::string name; int parent; V p; };
std::vector<Bone> BONES;
int bone(const std::string &n, int parent, V p) { BONES.push_back({n, parent, p}); return BONES.size() - 1; }

void setW(Vtx &v, std::vector<std::pair<int, double>> w) {
  std::sort(w.begin(), w.end(), [](auto &a, auto &b) { return a.second > b.second; });
  if (w.size() > 4) w.resize(4);
  double s = 0; for (auto &x : w) s += x.second;
  for (int i = 0; i < 4; i++) { v.bi[i] = i < (int)w.size() ? w[i].first : 0; v.bw[i] = i < (int)w.size() ? w[i].second / s : 0; }
}
int add(const Vtx &v) { VS.push_back(v); return VS.size() - 1; }
// Adds a triangle, orienting it to agree with its vertex normals.
void tri(int a, int b, int c) {
  V n = cross(VS[b].p - VS[a].p, VS[c].p - VS[a].p);
  if (len(n) < 1e-12) return;
  if (dot(n, VS[a].n + VS[b].n + VS[c].n) < 0) std::swap(b, c);
  IS.push_back(a); IS.push_back(b); IS.push_back(c);
}
void grid(int base, int rows, int cols) {
  for (int i = 0; i < rows - 1; i++) for (int j = 0; j < cols - 1; j++) {
    int a = base + i * cols + j, b = a + 1, c = a + cols, d = c + 1; tri(a, b, d); tri(a, d, c);
  }
}
uint32_t rs = 12345; double rnd() { rs = rs * 1664525u + 1013904223u; return (rs >> 8) / 16777216.0; }

// ---------- sculpt ----------
const V HEAD(0, 0.612, 0.115);
const V HEADR(0.162, 0.138, 0.148);

double sdTorso(V p) {
  V q = rotX(p - V(0, 0.318, -0.035), 0.30);
  double d = sdEll(q, V(), V(0.232, 0.195, 0.265));
  d = smin(d, sdEll(p, V(0, 0.36, 0.09), V(0.205, 0.165, 0.175)), 0.09);   // chest
  d = smin(d, sdEll(p, V(0, 0.265, 0.01), V(0.222, 0.15, 0.215)), 0.08);  // belly
  d = smin(d, sdCone(p, V(0, 0.305, -0.13), V(0, 0.285, -0.30), 0.145, 0.06), 0.09); // rump
  return d;
}
double sdHead(V p) {
  double d = sdEll(p, HEAD, HEADR);
  V m(std::fabs(p.x), p.y, p.z);
  d = smin(d, sdEll(m, HEAD + V(0.05, -0.045, 0.03), V(0.108, 0.092, 0.108)), 0.08); // cheeks
  d = smin(d, sdEll(p, HEAD + V(0, 0.0, 0.06), V(0.112, 0.075, 0.095)), 0.05);    // face
  return d;
}
double sdBody(V p) {
  double d = sdTorso(p);
  d = smin(d, sdCone(p, V(0, 0.42, 0.03), V(0, 0.565, 0.09), 0.15, 0.112), 0.08);
  d = smin(d, sdEll(p, V(0, 0.455, 0.1), V(0.115, 0.1, 0.1)), 0.07); // throat fill
  d = smin(d, sdHead(p), 0.075);
  V m(std::fabs(p.x), p.y, p.z);
  d = smin(d, sdEll(m, V(0.10, 0.165, 0.0), V(0.062, 0.058, 0.066)), 0.05); // thighs
  return d;
}

int bBeak, bRoot, bHips, bChest, bHead, bJaw, bCrest, bCrestS[2], bTail, bTailF[5], bShin[2], bFoot[2], bToe[2];

std::vector<std::pair<int, double>> bodyW(V p) {
  // head influence boundary slopes with the neck
  double hn = (p.y - 0.525) + (p.z - 0.08) * 0.25;
  double wh = sstep(-0.06, 0.05, hn);
  double wc = sstep(0.27, 0.45, p.y + p.z * 0.2) * (1 - wh);
  double wt = sstep(-0.2, -0.33, p.z) * 0.6 * (1 - wh);
  double wb = std::max(0.0, 1 - wh - wc - wt);
  return {{bHips, wb + 1e-4}, {bChest, wc}, {bHead, wh}, {bTail, wt}};
}

// ---------- generic swept tube ----------
// path(t), radius(t) -> (rx, ry). up is a reference direction.
struct TubeOpt { int ns = 8, nr = 8; Part part = FOOT; V up = V(0, 1, 0); double seed = 0; };
void tube(std::function<V(double)> path, std::function<std::array<double, 2>(double)> rad, TubeOpt o,
          std::function<void(Vtx &, double, double)> mod) {
  int base = VS.size();
  V prevN = o.up;
  for (int i = 0; i <= o.ns; i++) {
    double t = (double)i / o.ns, e = 0.01;
    V c = path(t), T = norm(path(std::min(1.0, t + e)) - path(std::max(0.0, t - e)));
    V N = norm(prevN - T * dot(prevN, T)); prevN = N; V B = cross(T, N);
    auto r = rad(t), r2 = rad(std::min(1.0, t + e)), r1 = rad(std::max(0.0, t - e));
    double seg = len(path(std::min(1.0, t + e)) - path(std::max(0.0, t - e)));
    double slope = ((r2[0] + r2[1]) - (r1[0] + r1[1])) * 0.5 / std::max(seg, 1e-6);
    for (int j = 0; j <= o.nr; j++) {
      double a = 2 * PI * j / o.nr, ca = cos(a), sa = sin(a);
      Vtx v; v.p = c + B * (ca * r[0]) + N * (sa * r[1]);
      V n = norm(B * (ca / std::max(r[0], 1e-4)) + N * (sa / std::max(r[1], 1e-4)));
      v.n = norm(n - T * clampd(slope, -3, 3));
      v.d[0] = o.part; v.d[2] = t; v.d[3] = sa; v.e[0] = o.seed;
      mod(v, t, a); add(v);
    }
  }
  grid(base, o.ns + 1, o.nr + 1);
}

// ---------- feathers ----------
struct Frame { V o, x, y, z; }; // z along, y normal, x across
Frame frame(V o, V dir, V up) { Frame f; f.o = o; f.z = norm(dir); f.x = norm(cross(up, f.z)); f.y = cross(f.z, f.x); return f; }
V toW(const Frame &f, V l) { return f.o + f.x * l.x + f.y * l.y + f.z * l.z; }
V dirW(const Frame &f, V l) { return f.x * l.x + f.y * l.y + f.z * l.z; }
V toL(const Frame &f, V w) { V d = w - f.o; return {dot(d, f.x), dot(d, f.y), dot(d, f.z)}; }
V dirL(const Frame &f, V d) { return {dot(d, f.x), dot(d, f.y), dot(d, f.z)}; }

struct Sample { V p, n; };
// placer(along 0..1, across in meters) -> surface point and normal
typedef std::function<Sample(double s, double c)> Placer;

struct Feather {
  int ns = 7, nc = 4; Part part = FLIGHT; double thick = 0.006; double seed = 0; double side = 0;
  std::function<double(double)> width; // half width in placer units
  double asym = 0; // shifts the shaft
  double ridge = 0.25; // how much normals tilt across
  double ao0 = 0.6, aoEnd = 0.5;
  bool twoSided = true;
  double extra = 0;
  std::function<void(Vtx &, double, double)> mod;
};

// Builds a feather. If `alt` is given, stores the morph from `pl` to `alt` (already in bind space).
void feather(const Feather &F, Placer pl, Placer alt = nullptr) {
  std::vector<double> ss;
  for (int i = 0; i <= F.ns; i++) { double t = (double)i / F.ns; ss.push_back(1 - std::pow(1 - t, 1.25)); }
  auto eval = [&](Placer &P, double s, double c, int face, V &pos, V &nrm) {
    double w = std::max(F.width(s), 0.0004);
    double cc = c * w * (c > 0 ? 1 + F.asym : 1 - F.asym);
    Sample a = P(s, cc);
    Sample b = P(s, cc + 0.004), b0 = P(s, cc - 0.004);
    V across = norm(b.p - b0.p);
    double prof = std::sqrt(std::max(0.0, 1 - c * c)) * (1 - 0.7 * s * s) * (s > 0.999 ? 0 : 1);
    double th = F.twoSided ? F.thick * prof : 0;
    pos = a.p + a.n * (th * face);
    nrm = norm(a.n * face + across * (c * F.ridge));
  };
  int faces = F.twoSided ? 2 : 1;
  for (int f = 0; f < faces; f++) {
    int face = f ? -1 : 1, base = VS.size();
    for (int i = 0; i <= F.ns; i++) for (int j = 0; j <= F.nc; j++) {
      double s = ss[i], c = -1 + 2.0 * j / F.nc;
      Vtx v; eval(pl, s, c, face, v.p, v.n);
      if (alt) { V p2, n2; eval(alt, s, c, face, p2, n2); v.mp = p2 - v.p; v.mn = n2 - v.n; }
      v.d[0] = F.part; v.d[1] = mixd(F.ao0, 1, sstep(0, F.aoEnd, s)); v.d[2] = s; v.d[3] = c;
      v.e[0] = F.seed; v.e[1] = face; v.e[2] = F.extra; v.e[3] = F.side;
      if (F.mod) F.mod(v, s, c);
      add(v);
    }
    grid(base, F.ns + 1, F.nc + 1);
  }
}
// width profiles
auto lance(double W, double root = 0.5, double tipStart = 0.55, double sharp = 1.0) {
  return [=](double s) {
    double a = mixd(root, 1, sstep(0, 0.35, s));
    double t = sat((s - tipStart) / (1 - tipStart));
    double b = std::pow(std::max(0.0, 1 - std::pow(t, 2.2 - sharp * 0.8)), 0.55 + sharp * 0.45);
    return W * a * b;
  };
}
// straight/curved placer in a frame
Placer planar(Frame f, double L, double bend = 0, double sweep = 0, double cup = 0, double twist = 0) {
  return [=](double s, double c) {
    double y = bend * L * s * s - cup * c * c / std::max(L, 0.05) * 4;
    double x = sweep * L * s * s;
    double tw = twist * s;
    V across(cos(tw), sin(tw), 0), up(-sin(tw), cos(tw), 0);
    V l = V(x, bend * L * s * s, s * L) + across * c + up * (y - bend * L * s * s);
    V n = norm(up + V(0, 0, -2 * bend * s) + across * (cup * 8 * c / std::max(L, 0.05) * 0.5));
    return Sample{toW(f, l), dirW(f, n)};
  };
}

// ---------- wings ----------
struct WBone { int b; Frame F, S; double lag; int side; };
std::vector<WBone> WB;
Frame CARR_F, CARR_S;
const V SHOULDER(0.16, 0.44, 0.03);

// Smoothed flank surface the folded wing rests on. Sampled from the torso and blurred so
// feathers glide over it and converge toward the tail.
struct Flank {
  static const int N = 96; double z0 = -0.6, y0 = 0.0, h = 0.01; std::vector<double> g;
  Flank() : g(N * N) {
    for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) {
      double z = z0 + i * h, y = y0 + j * h, x = 0;
      if (sdTorso(V(0, y, z)) < 0) x = rayOut(sdTorso, V(0, y, z), V(1, 0, 0)).x;
      // a keel that carries the wing tips in toward the tail root
      double kz = (z + 0.12) / 0.36, ky = (y - (0.33 + (z + 0.05) * 0.35)) / 0.2;
      double keel = 0.17 * std::sqrt(std::max(0.0, 1 - kz * kz - ky * ky));
      g[j * N + i] = std::max(x, keel);
    }
    for (int it = 0; it < 14; it++) {
      auto o = g;
      for (int j = 1; j < N - 1; j++) for (int i = 1; i < N - 1; i++) {
        double s = 0; for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) s += g[(j + b) * N + i + a];
        o[j * N + i] = s / 9;
      }
      g = o;
    }
  }
  double at(double z, double y) const {
    double fz = clampd((z - z0) / h, 0, N - 1.001), fy = clampd((y - y0) / h, 0, N - 1.001);
    int i = fz, j = fy; double u = fz - i, v = fy - j;
    return mixd(mixd(g[j * N + i], g[j * N + i + 1], u), mixd(g[(j + 1) * N + i], g[(j + 1) * N + i + 1], u), v);
  }
};
double flankX(double z, double y) { static Flank F; return F.at(z, y); }
V flankN(double z, double y) {
  double e = 0.03;
  double dxz = (flankX(z + e, y) - flankX(z - e, y)) / (2 * e), dxy = (flankX(z, y + e) - flankX(z, y - e)) / (2 * e);
  return norm(V(1, -clampd(dxy, -1.8, 1.8), -clampd(dxz, -1.8, 1.8)));
}
// Folded chart: a along the wing axis from the shoulder, b across (+ toward the back).
const double FO_Z = 0.10, FO_Y = 0.44;
const double FA_Z = -0.83, FA_Y = -0.558;
Sample foldChart(double a, double b, double off) {
  double bz = FA_Y, by = -FA_Z;
  // compress across so the chart behaves like arc length over the curved flank
  double R = 0.24, bb = R * sin(clampd(b / R, -1.4, 1.4));
  double z = FO_Z + FA_Z * a + bz * bb, y = FO_Y + FA_Y * a + by * bb;
  V n = flankN(z, y);
  // shared dome so every folded layer follows one plump mantle
  auto dome = [](double a, double b) { double u = (a - 0.13) / 0.24, v = b / 0.17; return 0.03 * std::max(0.0, 1 - u * u - v * v); };
  double d0 = dome(a, b), e = 0.01;
  V A(0, FA_Y, FA_Z), B(0, by, bz);
  double ga = (dome(a + e, b) - dome(a - e, b)) / (2 * e), gb = (dome(a, b + e) - dome(a, b - e)) / (2 * e);
  V p = V(flankX(z, y), y, z) + n * (off + d0);
  return {p, norm(n - A * (ga * 1.5) - B * (gb * 1.5))};
}
Placer folded(double a0, double b0, double ang, double L, double off0, double off1, double tilt = 0, double cup = 0, double ws = 1) {
  return [=](double s, double c) {
    c *= ws;
    double ca = cos(ang), sa = sin(ang);
    double a = a0 + ca * s * L - sa * c, b = b0 + sa * s * L + ca * c;
    return foldChart(a, b, mixd(off0, off1, s) + tilt * c - cup * c * c * 10);
  };
}

// Spread chart: u out along span, w back along chord, h up.
Sample spreadChart(double u, double w, double h) {
  double ph = clampd(w / 0.32, -0.3, 1.3) * PI;
  double camber = 0.028 * sin(ph);
  double pa = sat(u / 0.65) * PI * 0.8;
  double arch = 0.035 * sin(pa);
  V p = SHOULDER + V(u, h + camber + arch, -w);
  V n = norm(V(-0.035 * PI * 0.8 / 0.65 * cos(pa), 1, 0.028 * PI / 0.32 * cos(ph)));
  return {p, n};
}
// ang 0 = straight back (+w), PI/2 = straight out (+u). +c points inward/forward.
Placer spread(double u0, double w0, double ang, double L, double h0, double h1, double tilt = 0, double cup = 0, double ws = 1) {
  return [=](double s, double c) {
    c *= ws;
    double du = sin(ang), dw = cos(ang);
    double u = u0 + du * s * L - dw * c, w = w0 + dw * s * L + du * c;
    return spreadChart(u, w, mixd(h0, h1, s) + tilt * c - cup * c * c * 10);
  };
}
Frame frameOf(Placer &P) {
  Sample a = P(0, 0), b = P(1, 0), m = P(0.5, 0);
  return frame(a.p, b.p - a.p, m.n);
}
Placer rebased(Placer P, Frame from, Frame to) {
  return [=](double s, double c) { Sample r = P(s, c); return Sample{toW(to, toL(from, r.p)), dirW(to, dirL(from, r.n))}; };
}
Placer mirrored(Placer P) { return [=](double s, double c) { Sample r = P(s, c); r.p.x = -r.p.x; r.n.x = -r.n.x; return r; }; }
Frame mirrorF(Frame f) { return frame(V(-f.o.x, f.o.y, f.o.z), V(-f.z.x, f.z.y, f.z.z), V(-f.y.x, f.y.y, f.y.z)); }

int wingCount = 0;
void wingFeather(Feather F, Placer fo, Placer sp, double lag) {
  Frame A = frameOf(fo), B = frameOf(sp);
  int id = wingCount++;
  for (int sd = 0; sd < 2; sd++) {
    Frame a = sd ? mirrorF(A) : A, b = sd ? mirrorF(B) : B;
    int bi = bone("w" + std::to_string(sd) + "_" + std::to_string(id), bChest, a.o);
    WB.push_back({bi, a, b, lag, sd});
    Placer f2 = sd ? mirrored(fo) : fo, s2 = sd ? mirrored(sp) : sp;
    F.mod = [bi](Vtx &v, double, double) { v.bi[0] = bi; };
    F.side = sd ? -1 : 1;
    feather(F, f2, rebased(s2, b, a));
  }
}

// A plump closed lobe: the shoulder / leading-edge mass of the wing.
// center(s, c) gives the mid surface; c in [-1,1]; halfT(s) thickness.
typedef std::function<Sample(double, double)> Lobe;
void wingLobe(Lobe fo, Lobe sp, std::function<double(double, double)> tF, std::function<double(double, double)> tS, double lag, double under) {
  Placer pf = [=](double s, double c) { return fo(s, c); }, ps = [=](double s, double c) { return sp(s, c); };
  Frame A = frameOf(pf), B = frameOf(ps);
  int id = wingCount++;
  const int NS = 14, NC = 16;
  for (int sd = 0; sd < 2; sd++) {
    Frame a = sd ? mirrorF(A) : A, b = sd ? mirrorF(B) : B;
    int bi = bone("w" + std::to_string(sd) + "_" + std::to_string(id), bChest, a.o);
    WB.push_back({bi, a, b, lag, sd});
    // Build positions on a closed ring around the cross-section, then derive normals.
    auto build = [&](Lobe &L, std::function<double(double, double)> &T, std::vector<V> &P, std::vector<V> &N) {
      P.assign((NS + 1) * (NC + 1), V()); N = P;
      for (int i = 0; i <= NS; i++) {
        double s = 0.5 - 0.5 * cos(PI * i / NS);
        for (int j = 0; j <= NC; j++) {
          double th = 2 * PI * j / NC, c = cos(th), h = sin(th);
          Sample m = L(s, c);
          P[i * (NC + 1) + j] = m.p + m.n * (h * T(s, h));
        }
      }
      for (int i = 0; i <= NS; i++) for (int j = 0; j <= NC; j++) {
        int jj = j % NC, j0 = (jj + NC - 1) % NC, j1 = (jj + 1) % NC, i0 = std::max(0, i - 1), i1 = std::min(NS, i + 1);
        auto at = [&](int i, int j) { return P[i * (NC + 1) + j]; };
        V n = norm(cross(at(i, j1) - at(i, j0), at(i1, jj) - at(i0, jj)));
        double s = 0.5 - 0.5 * cos(PI * clampd(i, 1, NS - 1) / NS);
        V ctr = L(s, 0).p;
        if (i == 0 || i == NS) n = norm(at(i, jj) - ctr);
        else if (dot(n, at(i, jj) - ctr) < 0) n = -n;
        if (i > 0 && i < NS) { double hh = sin(2 * PI * jj / NC); V cn = L(s, cos(2 * PI * jj / NC)).n * (hh > 0 ? 1 : -1); n = norm(mixv(n, cn, 0.75 * sstep(0.0, 0.7, std::fabs(hh)))); }
        N[i * (NC + 1) + j] = n;
      }
      if (sd) for (size_t k = 0; k < P.size(); k++) { P[k].x = -P[k].x; N[k].x = -N[k].x; }
    };
    std::vector<V> P0, N0, P1, N1; build(fo, tF, P0, N0); build(sp, tS, P1, N1);
    int base = VS.size();
    for (int i = 0; i <= NS; i++) for (int j = 0; j <= NC; j++) {
      int k = i * (NC + 1) + j; double th = 2 * PI * j / NC;
      Vtx v; v.p = P0[k]; v.n = N0[k];
      v.mp = toW(a, toL(b, P1[k])) - v.p; v.mn = dirW(a, dirL(b, N1[k])) - v.n;
      v.d[0] = ARM; v.d[1] = mixd(0.8, 1, sstep(-0.8, 0.3, sin(th))); v.d[2] = 0.5 - 0.5 * cos(PI * i / NS); v.d[3] = cos(th);
      v.e[1] = sin(th); v.e[2] = under; v.e[3] = sd ? -1 : 1; v.bi[0] = bi; add(v);
    }
    grid(base, NS + 1, NC + 1);
  }
}

double lead(double u) { return -0.07 * sin(sat((u + 0.02) / 0.55) * PI * 0.85); }

// Rounded-point feather outline.
auto plume(double W, double root, double tipStart, double point) {
  return [=](double s) {
    double a = mixd(root, 1, std::sin(sat(s / 0.4) * PI / 2));
    double t = sat((s - tipStart) / (1 - tipStart));
    double round = std::sqrt(std::max(0.0, 1 - t * t));
    double sharp = std::max(0.0, 1 - t * t) ;
    return W * a * mixd(round, sharp * (1 - 0.25 * t), point);
  };
}

void buildWings() {
  { Sample a = foldChart(0.04, 0, 0.02), b = foldChart(0.3, 0, 0.02);
    CARR_F = frame(a.p, b.p - a.p, a.n);
    Sample c = spreadChart(0.04, 0.06, 0), d = spreadChart(0.3, 0.06, 0);
    CARR_S = frame(c.p, d.p - c.p, V(0, 1, 0)); }
  // In both charts +c is the side given by cross(normal, dir), so handedness is preserved.

  const int NP = 6;
  for (int i = 0; i < NP; i++) {
    double k = (double)i / (NP - 1);
    Feather F; F.part = FLIGHT; F.ns = 9; F.nc = 4; F.thick = 0.0025; F.seed = rnd(); F.asym = 0.15; F.extra = k * 0.8;
    F.width = plume(0.047, 0.6, 0.62, 0.6); F.ao0 = 0.8; F.aoEnd = 0.5; F.ridge = 0.12;
    double u0 = mixd(0.32, 0.19, k), w0 = lead(u0) + 0.04;
    double ang = mixd(1.32, 0.5, k), L = mixd(0.27, 0.29, k) + 0.035 * sin(k * PI);
    double h = -0.01 + i * 0.0035;
    Placer sp = spread(u0, w0, ang, L, h, h - 0.008, -0.03, 0.1);
    double o = 0.004 + i * 0.0035;
    Placer fo = folded(0.14, mixd(-0.07, 0.0, k), mixd(0.2, 0.02, k), mixd(0.36, 0.325, k), o - 0.012, o + 0.008, -0.03, 0.1, 0.95);
    wingFeather(F, fo, sp, 1 - k * 0.4);
  }
  const int NS = 5;
  for (int i = 0; i < NS; i++) {
    double k = (double)i / (NS - 1);
    Feather F; F.part = FLIGHT; F.ns = 8; F.nc = 4; F.thick = 0.0025; F.seed = rnd(); F.asym = 0.1; F.extra = 1;
    F.width = plume(0.056, 0.7, 0.64, 0.5); F.ao0 = 0.8; F.aoEnd = 0.55; F.ridge = 0.12;
    double u0 = mixd(0.16, -0.01, k), w0 = lead(std::max(u0, 0.)) + 0.04;
    double h = 0.011 + i * 0.003;
    Placer sp = spread(u0, w0, mixd(0.36, -0.25, k), mixd(0.29, 0.23, k * k), h, h - 0.008, -0.03, 0.1);
    double o = 0.025 + i * 0.0028;
    Placer fo = folded(0.15 - 0.03 * k, mixd(0.015, 0.085, k), mixd(0.0, -0.3, k), mixd(0.315, 0.23, k), o - 0.014, o + 0.004 - 0.016 * k, -0.03, 0.1, 0.85);
    wingFeather(F, fo, sp, 0.5 - k * 0.4);
  }
  // greater coverts: the scalloped brown fringe
  const int NC = 7;
  for (int i = 0; i < NC; i++) {
    double k = (double)i / (NC - 1);
    Feather F; F.part = COVERT; F.ns = 8; F.nc = 4; F.thick = 0.003; F.seed = rnd(); F.ridge = 0.12;
    F.width = plume(0.054, 0.8, 0.55, 0.75); F.ao0 = 0.95; F.aoEnd = 0.5;
    double u0 = mixd(0.31, -0.01, k), w0 = lead(std::max(u0, 0.)) + 0.025;
    double h = 0.028 + i * 0.0025;
    Placer sp = spread(u0, w0, mixd(1.12, -0.12, std::pow(k, 0.8)), mixd(0.2, 0.18, k) + (i % 2) * 0.014, h, h, -0.025, 0.1);
    double o = 0.03 + 0.014 * sstep(0, 0.6, k) + i * 0.0012;
    double jag = (i % 2 ? 0.022 : -0.01);
    Placer fo = folded(0.06, mixd(-0.085, 0.1, k), mixd(0.2, -0.26, k), 0.185 + 0.06 * sin(PI * (0.12 + 0.75 * k)) + jag, o - 0.012, o + 0.008 - 0.012 * k, -0.02, 0.05, 0.85);
    wingFeather(F, fo, sp, 0.8 - k * 0.7);
  }
  const int NM = 5;
  for (int i = 0; i < NM; i++) {
    double k = (double)i / (NM - 1);
    Feather F; F.part = COVERT; F.ns = 7; F.nc = 4; F.thick = 0.003; F.seed = rnd(); F.ridge = 0.1; F.extra = 1;
    F.width = plume(0.058, 0.7, 0.55, 0.55); F.ao0 = 1; F.aoEnd = 0.4;
    double u0 = mixd(0.27, -0.01, k), w0 = lead(std::max(u0, 0.)) + 0.02;
    double h = 0.047 + i * 0.002;
    Placer sp = spread(u0, w0, mixd(1.05, 0.0, k), 0.125, h - 0.014, h, -0.02, 0.1);
    double o = 0.05 + i * 0.0012;
    Placer fo = folded(0.02, mixd(-0.06, 0.075, k), mixd(0.18, -0.2, k), 0.175 + 0.035 * sin(PI * k), o - 0.01, o + 0.004 - 0.012 * std::fabs(k - 0.5) * 2, -0.015, 0.05, 0.85);
    wingFeather(F, fo, sp, 0.6 - k * 0.5);
  }
  // shoulder / arm lobe
  auto prof = [](double s) { return std::pow(std::max(0.0, sin(PI * std::pow(sat(s), 0.7))), 0.55); };
  auto taper = [](double s) { return 1 - 0.8 * sstep(0.35, 0.9, s); };
  Lobe sp = [=](double s, double c) {
    double u = mixd(-0.12, 0.38, s);
    double hw = 0.075 * prof(s) * mixd(1.25, 0.6, s) + 0.002;
    return spreadChart(u, lead(std::max(u, 0.0)) + 0.055 - c * hw, 0.014);
  };
  Lobe fo = [=](double s, double c) {
    double a = mixd(-0.06, 0.24, s);
    double hw = 0.118 * prof(s) + 0.002;
    return foldChart(a, c * hw, 0.012 - 0.03 * c * c * c * c);
  };
  wingLobe(fo, sp, [=](double s, double h) { return (h > 0 ? 0.04 * taper(s) : 0.07) * prof(s) + 0.001; },
           [=](double s, double h) { return 0.036 * prof(s) * mixd(1.2, 0.6, s) + 0.001; }, 0.3, 0);
}

// ---------- main ----------
std::string fj(double v) { char b[32]; snprintf(b, 32, "%.5f", v); return b; }
std::string vj(V v) { return "[" + fj(v.x) + "," + fj(v.y) + "," + fj(v.z) + "]"; }
std::string frj(const Frame &f) { return "[" + vj(f.o) + "," + vj(f.x) + "," + vj(f.y) + "," + vj(f.z) + "]"; }

const V BEAK0 = HEAD + V(0, -0.02, 0.128);
void buildBeak() {
  V B0 = BEAK0;
  const int ns = 14, nr = 20;
  V U0 = B0 + V(0, 0.0, -0.05), U1 = B0 + V(0, 0.006, 0.07), U2 = B0 + V(0, -0.022, 0.12);
  V D0 = B0 + V(0, -0.003, -0.05), D1 = B0 + V(0, -0.002, 0.055), D2 = B0 + V(0, -0.012, 0.104);
  auto wU = [](double t) { double r = std::max(0.0, 1 - t); return 0.068 * std::pow(r, 0.68) * (1 + 0.22 * sin(t * PI)); };
  auto wD = [](double t) { double r = std::max(0.0, 1 - t); return 0.06 * std::pow(r, 0.7) * (1 + 0.22 * sin(t * PI)); };
  auto mandible = [&](bool up) {
    V c0 = up ? U0 : D0, c1 = up ? U1 : D1, c2 = up ? U2 : D2;
    auto P = [&](double t, double a) {
      V c = bez(c0, c1, c2, t);
      V T = norm(bez(c0, c1, c2, std::min(1., t + .02)) - bez(c0, c1, c2, std::max(0., t - .02)));
      V N = norm(cross(T, V(1, 0, 0)));
      double ca = cos(a), sa = sin(a), r = std::max(0.0, 1 - t);
      if (up) {
        double w = wU(t) + 0.001, h = 0.058 * std::pow(r, 0.6) + 0.001;
        double y = sa > 0 ? h * std::pow(sa, 0.9) : sa * 0.006 * r;
        return c + V(ca * w * (sa > 0 ? 1 - 0.2 * sa : 1), 0, 0) + N * y;
      }
      double w = wD(t) + 0.001, h = 0.034 * std::pow(r, 0.65) + 0.001;
      return c + V(ca * w, 0, 0) + N * (sa < 0 ? h * sa : sa * 0.005 * r);
    };
    int base = VS.size();
    for (int i = 0; i <= ns; i++) {
      double t = 1 - std::pow(1 - (double)i / ns, 1.35);
      for (int j = 0; j <= nr; j++) {
        double a = 2 * PI * j / nr, sa = sin(a);
        Vtx v; v.p = P(t, a);
        double t0 = clampd(t, 0.02, 0.96);
        V n = norm(cross(P(t0, a + 0.05) - P(t0, a - 0.05), P(t0 + 0.02, a) - P(t0 - 0.02, a)));
        V out = P(t0, a) - bez(c0, c1, c2, t0) - V(0, up ? 0.004 : -0.004, 0);
        if (dot(n, out) < 0) n = -n;
        v.n = n; v.d[0] = BEAK; v.bi[0] = up ? bBeak : bJaw;
        v.d[1] = mixd(0.85, 1, sstep(0.2, 0.5, t)); v.d[2] = t; v.d[3] = up ? sa : -sa; v.e[0] = up ? 0 : 1; v.e[2] = cos(a);
        add(v);
      }
    }
    grid(base, ns + 1, nr + 1);
  };
  mandible(true); mandible(false);
  // gape membrane tucked into the corners of the mouth
  const int R = 4, C = 16; int base = VS.size();
  for (int i = 0; i <= R; i++) for (int j = 0; j <= C; j++) {
    double t = (double)i / R, q = mixd(-1, 1, (double)j / C), aq = std::fabs(q);
    double along = mixd(0.56, 0.36, aq * aq);
    double x = q / std::max(aq, 1e-6) * sin(aq * PI / 2) * 0.8;
    V a = bez(U0, U1, U2, along) + V(x * wU(along), 0.003, 0);
    V b = bez(D0, D1, D2, along) + V(x * wD(along), -0.003, 0);
    Vtx v; v.p = mixv(a, b, t) - V(0, 0, 0.012 * sin(t * PI));
    v.n = norm(V(x, 0, 1));
    v.d[0] = MOUTH; v.d[2] = t; v.d[3] = 1 - aq; v.d[1] = 1;
    setW(v, {{bBeak, 1 - t + 1e-3}, {bJaw, t + 1e-3}});
    add(v);
  }
  grid(base, R + 1, C + 1);
}

void buildFeet() {
  for (int sd = 0; sd < 2; sd++) {
    double sx = sd ? -1 : 1;
    V hip = BONES[bShin[sd]].p, ank = BONES[bFoot[sd]].p;
    TubeOpt o; o.part = FOOT; o.ns = 6; o.nr = 10; o.up = V(0, 0, 1);
    tube([&](double t) { return mixv(hip + V(0, 0.04, 0), ank - V(0, 0.005, 0), t); },
         [](double t) { double r = mixd(0.03, 0.024, t) + 0.006 * sstep(0.7, 1, t); return std::array<double, 2>{r, r}; }, o,
         [&](Vtx &v, double t, double) { setW(v, {{bShin[sd], 1 - sstep(0.8, 1, t) + 1e-3}, {bFoot[sd], sstep(0.8, 1, t)}}); v.d[1] = mixd(0.5, 1, sstep(0.3, 0.8, t)); v.e[2] = 1; });
    TubeOpt pd; pd.ns = 6; pd.nr = 10;
    tube([&](double t) { return ank + V(0, -0.006, mixd(-0.036, 0.04, t)); },
         [](double t) { double r = std::sqrt(std::max(0.02, 1 - std::pow(2 * t - 1, 2))); return std::array<double, 2>{0.036 * r, 0.026 * r}; }, pd,
         [&](Vtx &v, double, double) { v.bi[0] = bFoot[sd]; });
    struct Toe { double ang, L; bool front; };
    for (Toe toe : {Toe{-0.34, 0.12, true}, Toe{0.42, 0.12, true}, Toe{PI - 0.2, 0.07, false}}) {
      V d(sin(toe.ang) * sx, 0, cos(toe.ang));
      V a = ank + V(0, -0.006, 0), e = ank + d * toe.L; e.y = 0.021;
      V m = mixv(a, e, 0.5) + V(0, 0.008, 0);
      TubeOpt to; to.ns = 10; to.nr = 10;
      auto w = [&](Vtx &v, double t) { if (toe.front) setW(v, {{bFoot[sd], 1 - sstep(0.1, 0.45, t) + 1e-3}, {bToe[sd], sstep(0.1, 0.45, t)}}); else v.bi[0] = bFoot[sd]; };
      tube([&](double t) { return bez(a, m, e, t); },
           [](double t) { double r = mixd(0.026, 0.021, t) * (1 + 0.06 * sin(t * 16)); if (t > 0.86) r *= std::sqrt(std::max(0.05, 1 - std::pow((t - 0.86) / 0.14, 2))); return std::array<double, 2>{r * 1.08, r * 0.95}; }, to,
           [&](Vtx &v, double t, double) { w(v, t); v.e[2] = 0; });
      TubeOpt co; co.part = CLAW; co.ns = 7; co.nr = 8;
      double cl = toe.front ? 0.055 : 0.038;
      V c0 = e - d * 0.014 + V(0, 0.003, 0), c1 = e + d * (cl * 0.65) + V(0, 0.016, 0), c2 = e + d * cl; c2.y = 0.002;
      tube([&](double t) { return bez(c0, c1, c2, t); },
           [](double t) { double r = 0.017 * std::pow(1 - t, 0.75) + 0.0008; return std::array<double, 2>{r, r * 1.2}; }, co,
           [&](Vtx &v, double, double) { v.bi[0] = toe.front ? bToe[sd] : bFoot[sd]; });
    }
  }
}

// Hanging tuft that follows the chest and then falls a little away from it.
Placer hanging(double az, double y0, double y1, double lift, double drift = 0) {
  return [=](double s, double c) {
    double y = mixd(y0, y1, s), a = az + drift * s;
    V d(sin(a), 0, cos(a)), side(cos(a), 0, -sin(a));
    auto surf = [&](double yy) { V o(0, yy, 0.02); return len(rayOut(sdBody, o, d) - o); };
    double r = surf(y), rmax = std::max(r, surf(mixd(y0, y1, 0.45)) - 0.03 * s);
    double rr = mixd(r, std::max(r, rmax), 0.55 * sstep(0.3, 1, s));
    V base = V(0, y, 0.02) + d * r;
    V n = sdfNormal(sdBody, base, 0.008);
    V p = project(sdBody, base + side * c, 0, 3);
    V n2 = sdfNormal(sdBody, p, 0.008);
    double off = mixd(-0.014, lift, sstep(0.0, 0.75, s)) + (rr - r);
    return Sample{p + n2 * off, norm(mixv(n2, n, 0.3) + V(0, 0.25 * s, 0))};
  };
}

void buildBib() {
  int N = 9;
  for (int i = 0; i < N; i++) {
    double k = (i - (N - 1) / 2.0) / ((N - 1) / 2.0);
    double az = k * 1.0;
    double y1 = 0.225 + 0.075 * k * k + (i % 2 ? 0.018 : -0.004) + (rnd() - 0.5) * 0.016;
    Feather F; F.part = BIB; F.ns = 9; F.nc = 4; F.thick = 0.008; F.seed = rnd(); F.ridge = 0.4;
    F.width = plume(0.043, 1.0, 0.45, 0.55);
    F.mod = [](Vtx &v, double s, double) { setW(v, bodyW(v.p)); v.d[1] = v.e[1] < 0 ? 0.6 : 1; };
    feather(F, hanging(az, 0.42, y1, (0.02 + (i % 2) * 0.007) * (1 - 0.5 * k * k)));
  }
}

// A solid tapered lock swept along a cubic curve, with a lens-shaped section.
void lock(V a, V b, V c, V e, V up0, V up1, double W, double flat, Part part, int bi, double peak = 0.45) {
  auto path = [=](double t) { return bez3(a, b, c, e, t); };
  const int ns = 14, nr = 12; int base = VS.size(); double seed = rnd();
  auto wid = [&](double t) {
    double g = mixd(0.5, 1, sin(sat(t / peak) * PI / 2));
    double u = sat((t - peak) / (1 - peak));
    return W * g * std::pow(std::max(0.0, 1 - u * u * 0.6 - u * 0.4), 0.9) + 0.0005;
  };
  for (int i = 0; i <= ns; i++) {
    double t = (double)i / ns;
    V p = path(t), T = norm(path(std::min(1., t + .01)) - path(std::max(0., t - .01)));
    V up = mixv(up0, up1, t), X = norm(cross(up, T)), N = cross(T, X);
    double w = wid(t), seg = len(path(std::min(1., t + .02)) - path(std::max(0., t - .02)));
    double sl = (wid(std::min(1., t + .02)) - wid(std::max(0., t - .02))) / seg;
    for (int j = 0; j <= nr; j++) {
      double an = 2 * PI * j / nr, ca = cos(an), sa = sin(an);
      double th = sa > 0 ? flat : flat * 0.7;
      Vtx v; v.p = p + X * (ca * w) + N * (sa * w * th);
      v.n = norm(norm(X * (ca * th) + N * sa) - T * clampd(sl * (std::fabs(ca) + std::fabs(sa) * th), -1.5, 1.5));
      v.d[0] = part; v.d[1] = mixd(0.8, 1, sstep(0, 0.4, t)) * mixd(0.8, 1, sstep(-0.6, 0.2, sa)); v.d[2] = t; v.d[3] = ca; v.e[0] = seed; v.e[1] = sa;
      double k = sstep(0.15, 0.75, t); setW(v, {{bHead, 1 - k + 1e-3}, {bi, k}});
      add(v);
    }
  }
  grid(base, ns + 1, nr + 1);
}

void buildCrest() {
  auto H = [](double x, double y, double z) { return HEAD + V(x, y, z); };
  // brown central crest: a broad swept cap with three trailing points
  lock(H(0, 0.03, 0.135), H(0, 0.13, 0.19), H(0, 0.215, 0.10), H(0, 0.238, -0.04), V(0, 0.6, 1), V(0, 1, 0.2), 0.07, 0.5, CREST_B, bCrest);
  lock(H(0, 0.05, 0.12), H(0, 0.15, 0.15), H(0, 0.20, 0.02), H(0, 0.195, -0.15), V(0, 0.7, 1), V(0, 1, 0), 0.078, 0.5, CREST_B, bCrest);
  lock(H(0, 0.07, 0.09), H(0, 0.15, 0.08), H(0, 0.165, -0.06), H(0, 0.14, -0.215), V(0, 1, 0.5), V(0, 1, 0), 0.075, 0.5, CREST_B, bCrest);
  for (int sd = 0; sd < 2; sd++) {
    double sx = sd ? -1 : 1; auto M = [&](double x, double y, double z) { return HEAD + V(x * sx, y, z); };
    lock(M(0.01, 0.04, 0.13), M(0.04, 0.13, 0.17), M(0.07, 0.19, 0.06), M(0.085, 0.2, -0.10), V(0.5 * sx, 0.7, 1), V(0.7 * sx, 1, 0), 0.052, 0.5, CREST_B, bCrest);
    // cream brow tufts sweeping back over the eyes
    lock(M(0.012, 0.03, 0.14), M(0.09, 0.085, 0.175), M(0.175, 0.11, 0.06), M(0.225, 0.105, -0.14), V(0.5 * sx, 0.5, 1), V(1 * sx, 0.7, 0), 0.044, 0.42, CREST_C, bCrestS[sd], 0.5);
    lock(M(0.015, 0.04, 0.135), M(0.085, 0.115, 0.17), M(0.155, 0.145, 0.06), M(0.195, 0.155, -0.11), V(0.5 * sx, 0.7, 1), V(0.9 * sx, 1, 0), 0.038, 0.42, CREST_C, bCrestS[sd], 0.5);
  }
}

void buildTail() {
  V base = BONES[bTail].p;
  for (int i = 0; i < 5; i++) {
    double k = (i - 2) / 2.0;
    V dir = norm(V(k * 0.40, 0.22 - std::fabs(k) * 0.08, -1));
    Frame f = frame(base + V(k * 0.02, -std::fabs(k) * 0.012, 0.02), dir, V(k * 0.35, 1, 0));
    Feather F; F.part = TAIL; F.ns = 8; F.nc = 4; F.thick = 0.008; F.seed = rnd(); F.ridge = 0.3; F.ao0 = 0.6; F.aoEnd = 0.4;
    F.width = [](double s) { double w = mixd(0.03, 0.064, sstep(0, 0.7, s)); double t = sat((s - 0.8) / 0.2); return w * std::sqrt(std::max(0.0, 1 - t * t * t)); };
    int bi = bTailF[i];
    F.mod = [bi](Vtx &v, double s, double) { setW(v, {{bTail, 1 - sstep(0, 0.3, s) + 1e-3}, {bi, sstep(0, 0.3, s)}}); };
    feather(F, planar(f, 0.30 - std::fabs(k) * 0.035, -0.06, 0, 0.3));
  }
}

int main(int argc, char **argv) {
  bRoot = bone("root", -1, V());
  bHips = bone("hips", bRoot, V(0, 0.30, -0.02));
  bChest = bone("chest", bHips, V(0, 0.40, 0.02));
  bHead = bone("head", bChest, V(0, 0.54, 0.085));
  bJaw = bone("jaw", bHead, BEAK0 + V(0, -0.004, 0.0));
  bBeak = bone("beak", bHead, BEAK0 + V(0, 0.0, -0.01));
  bCrest = bone("crest", bHead, HEAD + V(0, 0.09, 0.08));
  for (int s = 0; s < 2; s++) bCrestS[s] = bone(s ? "crestR" : "crestL", bHead, HEAD + V(s ? -0.06 : 0.06, 0.07, 0.09));
  bTail = bone("tail", bHips, V(0, 0.29, -0.28));
  for (int i = 0; i < 5; i++) bTailF[i] = bone("tail" + std::to_string(i), bTail, V(0, 0.29, -0.28));
  for (int s = 0; s < 2; s++) {
    double x = s ? -0.10 : 0.10; std::string n = s ? "R" : "L";
    bShin[s] = bone("shin" + n, bRoot, V(x, 0.16, 0.0));
    bFoot[s] = bone("foot" + n, bRoot, V(x, 0.036, 0.01));
    bToe[s] = bone("toe" + n, bFoot[s], V(x, 0.026, 0.04));
  }

  RawMesh m = surfaceNets(sdBody, V(-0.32, 0.06, -0.44), V(0.32, 0.82, 0.36), 0.008);
  fprintf(stderr, "raw %zu\n", m.t.size());
  decimate(m, 5200, sdBody, [](V p) { return p.y > 0.5 ? 1.6 : 1.0; });
  fprintf(stderr, "body %zu\n", m.t.size());
  std::vector<Vtx> bv(m.p.size());
#pragma omp parallel for
  for (size_t i = 0; i < m.p.size(); i++) {
    Vtx v; v.p = m.p[i]; v.n = sdfNormal(sdBody, v.p, 0.004); v.d[0] = BODY;
    v.d[1] = bakeAO(sdBody, v.p, v.n, 0.14);
    auto w = bodyW(v.p);
    // chin skin follows the lower mandible a little
    double chin = (1 - sstep(0.02, 0.09, len(v.p - (BEAK0 + V(0, -0.035, 0.02))))) * sstep(0.0, -0.02, v.p.y - BEAK0.y) * 0.6;
    if (chin > 0.01) { for (auto &x : w) x.second *= 1 - chin; w.push_back({bJaw, chin}); }
    setW(v, w); bv[i] = v;
  }
  for (auto &v : bv) add(v);
  for (auto &t : m.t) tri(t.a, t.b, t.c);

  buildBeak(); buildFeet(); buildBib(); buildCrest(); buildTail(); buildWings();
  fprintf(stderr, "total verts %zu tris %zu bones %zu\n", VS.size(), IS.size() / 3, BONES.size());

  // binary: header json length + json + arrays
  std::ostringstream j;
  j << "{\"nv\":" << VS.size() << ",\"ni\":" << IS.size() << ",\"head\":" << vj(HEAD) << ",\"bones\":[";
  for (size_t i = 0; i < BONES.size(); i++) j << (i ? "," : "") << "[\"" << BONES[i].name << "\"," << BONES[i].parent << "," << vj(BONES[i].p) << "]";
  j << "],\"carrier\":[" << frj(CARR_F) << "," << frj(CARR_S) << "," << frj(mirrorF(CARR_F)) << "," << frj(mirrorF(CARR_S)) << "],\"wing\":[";
  for (size_t i = 0; i < WB.size(); i++) j << (i ? "," : "") << "[" << WB[i].b << "," << WB[i].side << "," << fj(WB[i].lag) << "," << frj(WB[i].F) << "," << frj(WB[i].S) << "]";
  j << "]}";
  std::string js = j.str(); while (js.size() % 4) js += ' ';
  FILE *f = fopen(argv[1], "wb");
  uint32_t hl = js.size(); fwrite(&hl, 4, 1, f); fwrite(js.data(), 1, hl, f);
  auto q16 = [&](double v, double sc) { int16_t x = (int16_t)std::lround(clampd(v / sc, -1, 1) * 32767); fwrite(&x, 2, 1, f); };
  auto q8 = [&](double v) { int8_t x = (int8_t)std::lround(clampd(v, -1, 1) * 127); fwrite(&x, 1, 1, f); };
  auto u8 = [&](double v) { uint8_t x = (uint8_t)std::lround(sat(v) * 255); fwrite(&x, 1, 1, f); };
  for (auto &v : VS) { q16(v.p.x, 1); q16(v.p.y, 1); q16(v.p.z, 1); q16(0, 1); }
  for (auto &v : VS) { q16(v.mp.x, 1); q16(v.mp.y, 1); q16(v.mp.z, 1); q16(0, 1); }
  for (auto &v : VS) { q8(v.n.x); q8(v.n.y); q8(v.n.z); q8(0); }
  for (auto &v : VS) { q8(v.mn.x / 2); q8(v.mn.y / 2); q8(v.mn.z / 2); q8(0); }
  for (auto &v : VS) { uint8_t p = v.d[0]; fwrite(&p, 1, 1, f); u8(v.d[1]); u8(v.d[2]); u8(v.d[3] * 0.5 + 0.5); }
  for (auto &v : VS) { u8(v.e[0]); u8(v.e[1] * 0.5 + 0.5); u8(v.e[2] * 0.5 + 0.5); u8(v.e[3] * 0.5 + 0.5); }
  for (auto &v : VS) for (int i = 0; i < 4; i++) { uint8_t b = v.bi[i]; fwrite(&b, 1, 1, f); }
  for (auto &v : VS) { int s = 0; uint8_t w[4]; for (int i = 1; i < 4; i++) { w[i] = std::lround(v.bw[i] * 255); s += w[i]; } w[0] = 255 - s; fwrite(w, 1, 4, f); }
  for (auto i : IS) { uint16_t x = i; fwrite(&x, 2, 1, f); }
  fclose(f);
}
