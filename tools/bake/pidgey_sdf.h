// Small SDF, surface-nets and quadric-decimation toolkit for the Pidgey baker.
#pragma once
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <array>
#include <string>
#include <algorithm>
#include <functional>
#include <unordered_map>
#include <queue>
#include <cstdint>

const double PI = 3.14159265358979;
struct V {
  double x = 0, y = 0, z = 0;
  V() {}
  V(double a, double b, double c) : x(a), y(b), z(c) {}
  V operator+(V o) const { return {x + o.x, y + o.y, z + o.z}; }
  V operator-(V o) const { return {x - o.x, y - o.y, z - o.z}; }
  V operator*(double s) const { return {x * s, y * s, z * s}; }
  V operator/(double s) const { return {x / s, y / s, z / s}; }
  V operator*(V o) const { return {x * o.x, y * o.y, z * o.z}; }
  V operator-() const { return {-x, -y, -z}; }
  V &operator+=(V o) { x += o.x; y += o.y; z += o.z; return *this; }
  double operator[](int i) const { return i == 0 ? x : i == 1 ? y : z; }
};
inline double dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline double len(V a) { return std::sqrt(dot(a, a)); }
inline V norm(V a) { double l = len(a); return l > 1e-12 ? a / l : V(0, 1, 0); }
inline double clampd(double v, double a, double b) { return v < a ? a : v > b ? b : v; }
inline double sat(double v) { return clampd(v, 0, 1); }
inline double mixd(double a, double b, double t) { return a + (b - a) * t; }
inline V mixv(V a, V b, double t) { return a + (b - a) * t; }
inline double sstep(double a, double b, double v) { double t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); }
inline V rotX(V p, double a) { double c = cos(a), s = sin(a); return {p.x, c * p.y - s * p.z, s * p.y + c * p.z}; }
inline V bez(V a, V b, V c, double t) { return mixv(mixv(a, b, t), mixv(b, c, t), t); }
inline V bez3(V a, V b, V c, V d, double t) { return mixv(bez(a, b, c, t), bez(b, c, d, t), t); }

inline double smin(double a, double b, double k) { double h = std::max(k - std::fabs(a - b), 0.0) / k; return std::min(a, b) - h * h * k * 0.25; }
inline double sdEll(V p, V c, V r) {
  V q = p - c; V a(q.x / r.x, q.y / r.y, q.z / r.z); V b(a.x / r.x, a.y / r.y, a.z / r.z);
  double k0 = len(a), k1 = len(b); return k1 < 1e-9 ? -std::min(r.x, std::min(r.y, r.z)) : k0 * (k0 - 1) / k1;
}
inline double sdCone(V p, V a, V b, double r1, double r2) {
  V ba = b - a; double l2 = dot(ba, ba), rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  V pa = p - a; double y = dot(pa, ba), z = y - l2; V xv = pa * l2 - ba * y; double x2 = dot(xv, xv);
  double y2 = y * y * l2, z2 = z * z * l2, k = (rr > 0 ? 1 : rr < 0 ? -1 : 0) * rr * rr * x2;
  auto sg = [](double v) { return v > 0 ? 1.0 : v < 0 ? -1.0 : 0.0; };
  if (sg(z) * a2 * z2 > k) return std::sqrt(x2 + z2) * il2 - r2;
  if (sg(y) * a2 * y2 < k) return std::sqrt(x2 + y2) * il2 - r1;
  return (std::sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

typedef std::function<double(V)> SDF;
inline V sdfNormal(const SDF &f, V p, double e = 0.0015) {
  return norm({f(p + V(e, 0, 0)) - f(p - V(e, 0, 0)), f(p + V(0, e, 0)) - f(p - V(0, e, 0)), f(p + V(0, 0, e)) - f(p - V(0, 0, e))});
}
inline V project(const SDF &f, V p, double off = 0, int it = 6) {
  for (int i = 0; i < it; i++) { double d = f(p) - off; if (std::fabs(d) < 1e-6) break; p = p - sdfNormal(f, p) * d; }
  return p;
}
// March from an interior point outward to the surface.
inline V rayOut(const SDF &f, V o, V d, double off = 0) {
  d = norm(d); double t = 0;
  for (int i = 0; i < 200; i++) { double s = f(o + d * t) - off; if (s > -1e-5) break; t += std::max(-s * 0.8, 0.0005); }
  return o + d * t;
}

struct Tri { int a, b, c; };
struct RawMesh { std::vector<V> p; std::vector<Tri> t; };

inline RawMesh surfaceNets(const SDF &f, V lo, V hi, double h) {
  int nx = (int)ceil((hi.x - lo.x) / h) + 1, ny = (int)ceil((hi.y - lo.y) / h) + 1, nz = (int)ceil((hi.z - lo.z) / h) + 1;
  std::vector<float> g(nx * ny * nz); std::vector<int> id(nx * ny * nz, -1);
  auto I = [&](int i, int j, int k) { return (k * ny + j) * nx + i; };
  auto P = [&](int i, int j, int k) { return lo + V(i * h, j * h, k * h); };
#pragma omp parallel for
  for (int k = 0; k < nz; k++) for (int j = 0; j < ny; j++) for (int i = 0; i < nx; i++) g[I(i, j, k)] = f(P(i, j, k));
  RawMesh m;
  for (int k = 0; k < nz - 1; k++) for (int j = 0; j < ny - 1; j++) for (int i = 0; i < nx - 1; i++) {
    double c[8]; int mask = 0;
    for (int q = 0; q < 8; q++) { c[q] = g[I(i + (q & 1), j + ((q >> 1) & 1), k + ((q >> 2) & 1))]; if (c[q] < 0) mask |= 1 << q; }
    if (mask == 0 || mask == 255) continue;
    V acc; int n = 0;
    for (int a = 0; a < 8; a++) for (int b = 1; b < 8; b <<= 1) if (!(a & b)) {
      int d = a | b; if ((c[a] < 0) == (c[d] < 0)) continue;
      double t = c[a] / (c[a] - c[d]);
      acc += mixv(V(a & 1, (a >> 1) & 1, (a >> 2) & 1), V(d & 1, (d >> 1) & 1, (d >> 2) & 1), t); n++;
    }
    id[I(i, j, k)] = m.p.size(); m.p.push_back(P(i, j, k) + acc * (h / n));
  }
  auto quad = [&](int a, int b, int c, int d, bool flip) {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) std::swap(b, d);
    if (len(m.p[a] - m.p[c]) < len(m.p[b] - m.p[d])) { m.t.push_back({a, b, c}); m.t.push_back({a, c, d}); }
    else { m.t.push_back({a, b, d}); m.t.push_back({b, c, d}); }
  };
  for (int k = 1; k < nz - 1; k++) for (int j = 1; j < ny - 1; j++) for (int i = 1; i < nx - 1; i++) {
    bool s = g[I(i, j, k)] < 0;
    if (s != (g[I(i + 1, j, k)] < 0)) quad(id[I(i, j - 1, k - 1)], id[I(i, j, k - 1)], id[I(i, j, k)], id[I(i, j - 1, k)], !s);
    if (s != (g[I(i, j + 1, k)] < 0)) quad(id[I(i - 1, j, k - 1)], id[I(i - 1, j, k)], id[I(i, j, k)], id[I(i, j, k - 1)], !s);
    if (s != (g[I(i, j, k + 1)] < 0)) quad(id[I(i - 1, j - 1, k)], id[I(i, j - 1, k)], id[I(i, j, k)], id[I(i - 1, j, k)], !s);
  }
  for (auto &p : m.p) p = project(f, p);
  return m;
}

// Quadric edge-collapse decimation. `weight` scales importance per location.
inline void decimate(RawMesh &m, int target, const SDF &f, std::function<double(V)> weight) {
  struct Q { double a[10] = {0}; void add(const Q &o) { for (int i = 0; i < 10; i++) a[i] += o.a[i]; }
    void plane(V n, double d, double w) { double v[10] = {n.x * n.x, n.x * n.y, n.x * n.z, n.x * d, n.y * n.y, n.y * n.z, n.y * d, n.z * n.z, n.z * d, d * d}; for (int i = 0; i < 10; i++) a[i] += v[i] * w; }
    double err(V p) const { return a[0] * p.x * p.x + 2 * a[1] * p.x * p.y + 2 * a[2] * p.x * p.z + 2 * a[3] * p.x + a[4] * p.y * p.y + 2 * a[5] * p.y * p.z + 2 * a[6] * p.y + a[7] * p.z * p.z + 2 * a[8] * p.z + a[9]; } };
  int nv = m.p.size();
  std::vector<Q> q(nv); std::vector<std::vector<int>> vt(nv); std::vector<char> alive(m.t.size(), 1); std::vector<int> ver(nv, 0);
  std::vector<double> w(nv);
  for (int i = 0; i < nv; i++) w[i] = weight(m.p[i]);
  for (size_t i = 0; i < m.t.size(); i++) {
    Tri t = m.t[i]; V n = cross(m.p[t.b] - m.p[t.a], m.p[t.c] - m.p[t.a]); double ar = len(n); n = norm(n);
    for (int v : {t.a, t.b, t.c}) { vt[v].push_back(i); q[v].plane(n, -dot(n, m.p[v]), ar * 1e4); }
  }
  struct E { double c; int a, b, va, vb; V p; bool operator<(const E &o) const { return c > o.c; } };
  std::priority_queue<E> pq;
  auto push = [&](int a, int b) {
    Q s = q[a]; s.add(q[b]);
    V mid = project(f, (m.p[a] + m.p[b]) * 0.5, 0, 3);
    double l = len(m.p[a] - m.p[b]);
    double c = (std::max(0.0, s.err(mid)) + 2e-3 * l * l * 10) * (w[a] + w[b]) * 0.5;
    pq.push({c, a, b, ver[a], ver[b], mid});
  };
  for (auto &t : m.t) { int v[3] = {t.a, t.b, t.c}; for (int i = 0; i < 3; i++) if (v[i] < v[(i + 1) % 3]) push(v[i], v[(i + 1) % 3]); }
  int count = m.t.size();
  auto has = [&](const Tri &t, int v) { return t.a == v || t.b == v || t.c == v; };
  auto nbrs = [&](int v) { std::vector<int> r; for (int ti : vt[v]) if (alive[ti]) for (int u : {m.t[ti].a, m.t[ti].b, m.t[ti].c}) if (u != v) r.push_back(u); std::sort(r.begin(), r.end()); r.erase(std::unique(r.begin(), r.end()), r.end()); return r; };
  while (count > target && !pq.empty()) {
    E e = pq.top(); pq.pop();
    if (e.va != ver[e.a] || e.vb != ver[e.b]) continue;
    auto na = nbrs(e.a), nb = nbrs(e.b); int shared = 0;
    for (int u : na) if (std::binary_search(nb.begin(), nb.end(), u)) shared++;
    if (shared != 2) continue;
    bool ok = true;
    for (int s = 0; s < 2 && ok; s++) { int v = s ? e.b : e.a, o = s ? e.a : e.b;
      for (int ti : vt[v]) { if (!alive[ti] || has(m.t[ti], o)) continue; Tri t = m.t[ti];
        V A = m.p[t.a], B = m.p[t.b], C = m.p[t.c]; V n0 = norm(cross(B - A, C - A));
        if (t.a == v) A = e.p; if (t.b == v) B = e.p; if (t.c == v) C = e.p;
        V cr = cross(B - A, C - A); double ar = len(cr);
        double per = dot(B - A, B - A) + dot(C - B, C - B) + dot(A - C, A - C);
        if (dot(n0, norm(cr)) < 0.6 || 3.46 * ar / per < 0.25) { ok = false; break; } } }
    if (!ok) continue;
    m.p[e.a] = e.p; q[e.a].add(q[e.b]);
    std::vector<int> keep;
    for (int ti : vt[e.a]) { if (!alive[ti]) continue; if (has(m.t[ti], e.b)) { alive[ti] = 0; count--; } else keep.push_back(ti); }
    for (int ti : vt[e.b]) { if (!alive[ti]) continue; Tri &t = m.t[ti]; if (t.a == e.b) t.a = e.a; if (t.b == e.b) t.b = e.a; if (t.c == e.b) t.c = e.a; keep.push_back(ti); }
    vt[e.a] = keep; vt[e.b].clear(); ver[e.a]++; ver[e.b] = -1000000;
    for (int u : nbrs(e.a)) push(e.a, u);
  }
  std::vector<int> remap(nv, -1); RawMesh o;
  for (size_t i = 0; i < m.t.size(); i++) if (alive[i]) {
    int v[3] = {m.t[i].a, m.t[i].b, m.t[i].c};
    for (int &x : v) { if (remap[x] < 0) { remap[x] = o.p.size(); o.p.push_back(m.p[x]); } x = remap[x]; }
    o.t.push_back({v[0], v[1], v[2]});
  }
  m = o;
}

inline double bakeAO(const SDF &f, V p, V n, double reach = 0.12) {
  V t = norm(cross(n, std::fabs(n.y) < 0.9 ? V(0, 1, 0) : V(1, 0, 0))), b = cross(n, t);
  double occ = 0, tot = 0; const int N = 24;
  for (int i = 0; i < N; i++) {
    double u = (i + 0.5) / N, r = std::sqrt(u) * 0.95, a = i * 2.39996;
    V d = norm(t * (r * cos(a)) + b * (r * sin(a)) + n * std::sqrt(1 - r * r));
    double s = 0.004, vis = 1;
    for (int k = 0; k < 20 && s < reach; k++) {
      double h = f(p + n * 0.003 + d * s);
      if (h < 0.0005) { vis = std::min(vis, 0.6 * s / reach); break; }
      vis = std::min(vis, 4 * h / s + 0.3 * s / reach); s += std::max(h, 0.003);
    }
    occ += vis; tot += 1;
  }
  return occ / tot;
}
