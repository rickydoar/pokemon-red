// Generic creature baker. Reads a shape list written by tools/bake/kit.mjs.
//   kit mesh <scene> <out>            dense surface-nets mesh per shell
//   kit attr <scene> <in> <out>       normals, AO, skin weights and paint distances
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <vector>
#include <algorithm>
using namespace std;

struct V { float x = 0, y = 0, z = 0; V() {} V(float a, float b, float c) : x(a), y(b), z(c) {} };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline V operator/(V a, V b) { return {a.x / b.x, a.y / b.y, a.z / b.z}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline V nrm(V a) { float l = len(a); return l > 1e-9f ? a * (1 / l) : V(0, 1, 0); }
static inline float cl(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static inline float smin(float a, float b, float k) { if (k <= 1e-6f) return min(a, b); float h = max(k - fabsf(a - b), 0.f) / k; return min(a, b) - h * h * k * .25f; }
static inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }

static float hash3(int x, int y, int z) { uint32_t h = x * 374761393u + y * 668265263u + z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; return ((h ^ (h >> 16)) & 0xffff) / 65535.f; }
static float vnoise(V p) {
  int x = floorf(p.x), y = floorf(p.y), z = floorf(p.z); float u = p.x - x, v = p.y - y, w = p.z - z;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  auto L = [](float a, float b, float t) { return a + (b - a) * t; };
  return L(L(L(hash3(x, y, z), hash3(x + 1, y, z), u), L(hash3(x, y + 1, z), hash3(x + 1, y + 1, z), u), v), L(L(hash3(x, y, z + 1), hash3(x + 1, y, z + 1), u), L(hash3(x, y + 1, z + 1), hash3(x + 1, y + 1, z + 1), u), v), w);
}

enum { ELL, CONE, BOX, PLANE, TORUS };
struct Prim {
  int type, op, shell, bone, bone2, layer, mask, grp; // op: 0 add, 1 sub, 2 intersect, 3 paint, 4 unpaint
  float k, round, nAmp, nFreq, flat;
  V a, b, r, ax, ay, az, up; // frame axes in world space
  V bc; float br;
};

static float ell(V q, V r) { V s = q / r; float k0 = len(s), k1 = len(s / r); return k1 < 1e-6f ? -min(r.x, min(r.y, r.z)) : k0 * (k0 - 1) / k1; }
static float cone(V p, V a, V b, float ra, float rb) {
  V ba = b - a; float l2 = dot(ba, ba); if (l2 < 1e-10f) return len(p - a) - max(ra, rb);
  float rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  if (a2 <= 1e-8f) return ra > rb ? len(p - a) - ra : len(p - b) - rb;
  V pa = p - a; float y = dot(pa, ba), z = y - l2; V xv = pa * l2 - ba * y; float x2 = dot(xv, xv);
  float y2 = y * y * l2, z2 = z * z * l2, k = (rr < 0 ? -1.f : 1.f) * rr * rr * x2;
  if ((z < 0 ? -1.f : 1.f) * a2 * z2 > k) return sqrtf(x2 + z2) * il2 - rb;
  if ((y < 0 ? -1.f : 1.f) * a2 * y2 < k) return sqrtf(x2 + y2) * il2 - ra;
  return (sqrtf(x2 * a2 * il2) + y * rr) * il2 - ra;
}
static float evalP(const Prim &P, V p) {
  float d;
  if (P.type == CONE) {
    if (P.flat != 1) { V q = p - P.a; float h = dot(q, P.up); d = cone(p + P.up * (h * (1 / P.flat - 1)), P.a, P.b, P.r.x, P.r.y) * min(1.f, P.flat); }
    else d = cone(p, P.a, P.b, P.r.x, P.r.y);
  } else {
    V w = p - P.a, q(dot(w, P.ax), dot(w, P.ay), dot(w, P.az));
    if (P.type == ELL) d = ell(q, P.r);
    else if (P.type == BOX) { V e(fabsf(q.x) - P.r.x + P.round, fabsf(q.y) - P.r.y + P.round, fabsf(q.z) - P.r.z + P.round); d = len(V(max(e.x, 0.f), max(e.y, 0.f), max(e.z, 0.f))) + min(max(e.x, max(e.y, e.z)), 0.f) - P.round; }
    else if (P.type == TORUS) d = sqrtf((sqrtf(q.x * q.x + q.z * q.z) - P.r.x) * (sqrtf(q.x * q.x + q.z * q.z) - P.r.x) + q.y * q.y) - P.r.y;
    else d = q.y; // plane: negative below
  }
  if (P.nAmp > 0) d += (vnoise(p * P.nFreq) - .5f) * 2 * P.nAmp + (vnoise(p * (P.nFreq * 2.3f) + V(7, 3, 1)) - .5f) * P.nAmp;
  return d;
}

struct Shell { float h, floorY; vector<int> prims; };
vector<Prim> prims; vector<Shell> shells; vector<int> parent; vector<vector<int>> rel;
float skinSoft, aoReach, paintRange; int nLayers;

static float sdf(const Shell &S, V p) {
  float d = 1e3f;
  for (int i : S.prims) {
    const Prim &P = prims[i];
    if (P.op == 0 && P.type != PLANE) { float bd = len(p - P.bc) - P.br; if (bd > d + P.k) continue; }
    float e = evalP(P, p);
    if (P.op == 0) d = smin(d, e, P.k); else if (P.op == 1) d = smax(d, -e, P.k); else if (P.op == 2) d = smax(d, e, P.k);
  }
  if (S.floorY > -1e2f) d = smax(d, S.floorY - p.y, 0.01f);
  return d;
}
static float sdfAll(V p) { float d = 1e3f; for (auto &S : shells) d = min(d, sdf(S, p)); return d; }
static V grad(const Shell &S, V p, float e) { return nrm(V(sdf(S, p + V(e, 0, 0)) - sdf(S, p - V(e, 0, 0)), sdf(S, p + V(0, e, 0)) - sdf(S, p - V(0, e, 0)), sdf(S, p + V(0, 0, e)) - sdf(S, p - V(0, 0, e)))); }

template <class T> T rd(FILE *f) { T v; if (fread(&v, sizeof(T), 1, f) != 1) { fprintf(stderr, "short read\n"); exit(1); } return v; }
template <class T> void wv(FILE *f, const vector<T> &v) { fwrite(v.data(), sizeof(T), v.size(), f); }
template <class T> void wr(FILE *f, T v) { fwrite(&v, sizeof(T), 1, f); }

static void load(const char *fn) {
  FILE *f = fopen(fn, "rb");
  int ns = rd<int>(f), np = rd<int>(f), nb = rd<int>(f); nLayers = rd<int>(f);
  skinSoft = rd<float>(f); aoReach = rd<float>(f); paintRange = rd<float>(f);
  shells.resize(ns); for (auto &S : shells) { S.h = rd<float>(f); S.floorY = rd<float>(f); }
  parent.resize(nb); for (int &q : parent) q = rd<int>(f);
  prims.resize(np);
  for (int i = 0; i < np; i++) {
    Prim &P = prims[i];
    P.type = rd<int>(f); P.op = rd<int>(f); P.shell = rd<int>(f); P.bone = rd<int>(f); P.bone2 = rd<int>(f); P.layer = rd<int>(f); P.mask = rd<int>(f); P.grp = rd<int>(f);
    P.k = rd<float>(f); P.round = rd<float>(f); P.nAmp = rd<float>(f); P.nFreq = rd<float>(f); P.flat = rd<float>(f);
    P.a = rd<V>(f); P.b = rd<V>(f); P.r = rd<V>(f); P.ax = rd<V>(f); P.ay = rd<V>(f); P.az = rd<V>(f); P.up = rd<V>(f);
    if (P.type == CONE) { P.bc = (P.a + P.b) * .5f; P.br = len(P.b - P.a) * .5f + max(P.r.x, P.r.y) * max(1.f, P.flat); }
    else if (P.type == TORUS) { P.bc = P.a; P.br = P.r.x + P.r.y; }
    else { P.bc = P.a; P.br = len(P.r); }
    P.br += P.nAmp * 1.5f;
    if (P.op < 3) shells[P.shell].prims.push_back(i);
  }
  fclose(f);
  // bones may share weight only with near relatives, which keeps limbs from sticking together
  rel.assign(nb, vector<int>(nb, 0));
  auto anc = [&](int a, int b) { for (int d = 0; a >= 0 && d <= 3; d++, a = parent[a]) if (a == b) return d; return 99; };
  for (int i = 0; i < nb; i++) for (int j = 0; j < nb; j++) rel[i][j] = (anc(i, j) <= 2 || anc(j, i) <= 2) ? 1 : 0;
}

static void meshShell(const Shell &S, FILE *out) {
  V lo(1e9, 1e9, 1e9), hi(-1e9, -1e9, -1e9);
  for (int i : S.prims) { const Prim &P = prims[i]; if (P.op) continue; float r = P.br + P.k * .5f + S.h * 3; lo = V(min(lo.x, P.bc.x - r), min(lo.y, P.bc.y - r), min(lo.z, P.bc.z - r)); hi = V(max(hi.x, P.bc.x + r), max(hi.y, P.bc.y + r), max(hi.z, P.bc.z + r)); }
  if (S.floorY > -1e2f) lo.y = max(lo.y, S.floorY - S.h * 3);
  float h = S.h; int nx = (hi.x - lo.x) / h + 2, ny = (hi.y - lo.y) / h + 2, nz = (hi.z - lo.z) / h + 2;
  vector<float> g((size_t)nx * ny * nz);
  auto I = [&](int x, int y, int z) { return ((size_t)z * ny + y) * nx + x; };
  auto Pt = [&](int x, int y, int z) { return lo + V(x * h, y * h, z * h); };
  const int B = 8;
#pragma omp parallel for schedule(dynamic)
  for (int bz = 0; bz < nz; bz += B) for (int by = 0; by < ny; by += B) for (int bx = 0; bx < nx; bx += B) {
    float c = sdf(S, Pt(bx + B / 2, by + B / 2, bz + B / 2)); bool far = fabsf(c) > h * B * 2.f;
    for (int z = bz; z < min(nz, bz + B); z++) for (int y = by; y < min(ny, by + B); y++) for (int x = bx; x < min(nx, bx + B); x++) g[I(x, y, z)] = far ? c : sdf(S, Pt(x, y, z));
  }
  vector<int> cell(g.size(), -1); vector<V> vs; vector<uint32_t> is;
  for (int z = 0; z < nz - 1; z++) for (int y = 0; y < ny - 1; y++) for (int x = 0; x < nx - 1; x++) {
    float c[8]; int mask = 0;
    for (int i = 0; i < 8; i++) { c[i] = g[I(x + (i & 1), y + ((i >> 1) & 1), z + ((i >> 2) & 1))]; if (c[i] < 0) mask |= 1 << i; }
    if (!mask || mask == 255) continue;
    V acc; int n = 0;
    for (int i = 0; i < 8; i++) for (int a = 1; a < 8; a <<= 1) if (!(i & a)) { int j = i | a; if ((c[i] < 0) == (c[j] < 0)) continue; float t = c[i] / (c[i] - c[j]); V A(i & 1, (i >> 1) & 1, (i >> 2) & 1), Bv(j & 1, (j >> 1) & 1, (j >> 2) & 1); acc = acc + A + (Bv - A) * t; n++; }
    cell[I(x, y, z)] = vs.size(); vs.push_back(Pt(x, y, z) + acc * (h / n));
  }
  auto quad = [&](int a, int b, int c, int d, bool fl) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) swap(b, d); for (int v : {a, b, c, a, c, d}) is.push_back(v); };
  for (int z = 1; z < nz - 1; z++) for (int y = 1; y < ny - 1; y++) for (int x = 1; x < nx - 1; x++) {
    bool s = g[I(x, y, z)] < 0;
    if (s != (g[I(x + 1, y, z)] < 0)) quad(cell[I(x, y - 1, z - 1)], cell[I(x, y, z - 1)], cell[I(x, y, z)], cell[I(x, y - 1, z)], !s);
    if (s != (g[I(x, y + 1, z)] < 0)) quad(cell[I(x - 1, y, z - 1)], cell[I(x - 1, y, z)], cell[I(x, y, z)], cell[I(x, y, z - 1)], !s);
    if (s != (g[I(x, y, z + 1)] < 0)) quad(cell[I(x - 1, y - 1, z)], cell[I(x, y - 1, z)], cell[I(x, y, z)], cell[I(x - 1, y, z)], !s);
  }
#pragma omp parallel for
  for (size_t i = 0; i < vs.size(); i++) for (int it = 0; it < 3; it++) { float d = sdf(S, vs[i]); if (fabsf(d) < h * .01f) break; vs[i] = vs[i] - grad(S, vs[i], h * .5f) * cl(d, -h, h); }
  wr<uint32_t>(out, vs.size()); wr<uint32_t>(out, is.size()); wv(out, vs); wv(out, is);
}

static float ao(V p, V n) {
  V t = nrm(cross(n, fabsf(n.y) < .9f ? V(0, 1, 0) : V(1, 0, 0))), b = cross(n, t); float occ = 0; const int N = 16;
  for (int i = 0; i < N; i++) {
    float u = (i + .5f) / N, r = sqrtf(u) * .95f, a = i * 2.39996f; V d = nrm(t * (r * cosf(a)) + b * (r * sinf(a)) + n * sqrtf(1 - r * r));
    float s = aoReach * .04f, vis = 1;
    for (int k = 0; k < 16 && s < aoReach; k++) { float h = sdfAll(p + n * (aoReach * .03f) + d * s); if (h < aoReach * .005f) { vis = min(vis, .6f * s / aoReach); break; } vis = min(vis, 4 * h / s + .3f * s / aoReach); s += max(h, aoReach * .03f); }
    occ += vis;
  }
  return occ / N;
}

// Output per vertex: n(3f) ao(1f) si(4b) sw(4b) paint(nLayers f) grp(1i)
static void attrs(const char *in, const char *outp) {
  FILE *f = fopen(in, "rb"), *o = fopen(outp, "wb"); int nb = parent.size();
  for (size_t s = 0; s < shells.size(); s++) {
    const Shell &S = shells[s]; uint32_t nv = rd<uint32_t>(f); vector<V> vs(nv); if (fread(vs.data(), 12, nv, f) != nv) exit(1);
    int stride = 4 * 4 + 8 + nLayers * 4 + 4; vector<uint8_t> buf((size_t)nv * stride);
#pragma omp parallel for schedule(dynamic, 64)
    for (uint32_t i = 0; i < nv; i++) {
      V p = vs[i]; V n = grad(S, p, max(S.h * .6f, .0015f));
      vector<float> bd(nb, 1e3f), ld(nLayers + 1, 1e3f), gd(32, 1e3f);
      for (int pi : S.prims) {
        const Prim &P = prims[pi]; if (P.op) continue; float e = evalP(P, p);
        if (P.bone2 >= 0 && P.type == CONE) { V ba = P.b - P.a; float t = cl(dot(p - P.a, ba) / max(dot(ba, ba), 1e-9f), 0, 1); bd[P.bone] = min(bd[P.bone], e + (t - .5f) * skinSoft * 2); bd[P.bone2] = min(bd[P.bone2], e + (.5f - t) * skinSoft * 2); }
        else bd[P.bone] = min(bd[P.bone], e);
        int L = P.layer + 1; ld[L] = min(ld[L], e); gd[P.grp & 31] = min(gd[P.grp & 31], e);
      }
      int best = 0; for (int b = 1; b < nb; b++) if (bd[b] < bd[best]) best = b;
      vector<pair<float, int>> w; for (int b = 0; b < nb; b++) if (rel[best][b] && bd[b] < 1e2f) { float x = expf(-(bd[b] - bd[best]) / skinSoft); if (x > .02f) w.push_back({x, b}); }
      sort(w.rbegin(), w.rend()); if (w.size() > 4) w.resize(4); float tot = 0; for (auto &q : w) tot += q.first;
      // membership distance per layer: own shapes versus all others
      vector<float> pd(nLayers, 1e3f);
      for (int L = 0; L < nLayers; L++) { if (ld[L + 1] > 1e2f) continue; float other = 1e3f; for (int M = 0; M <= nLayers; M++) if (M != L + 1) other = min(other, ld[M]); pd[L] = (ld[L + 1] - min(other, 1.f)) * .5f; }
      auto grpD = [&](int mask) { if (!mask) return -1e3f; float in = 1e3f, out = 1e3f; for (int gI = 0; gI < 32; gI++) { if (mask >> gI & 1) in = min(in, gd[gI]); else out = min(out, gd[gI]); } return (min(in, 1.f) - min(out, 1.f)) * .5f; };
      for (const Prim &P : prims) {
        if (P.op < 3 || (P.shell >= 0 && P.shell != (int)s)) continue;
        float e = evalP(P, p);
        if (P.op == 3) { if (P.mask) e = max(e, grpD(P.mask)); pd[P.layer] = smin(pd[P.layer], e, P.k); }
        else if (P.op == 4) pd[P.layer] = smax(pd[P.layer], -e, P.k);
        else if (P.op == 5) pd[P.layer] = smax(pd[P.layer], e, P.k);
      }
      int g0 = 0; for (int gI = 1; gI < 32; gI++) if (gd[gI] < gd[g0]) g0 = gI;
      uint8_t *q = &buf[(size_t)i * stride]; float *fl = (float *)q; fl[0] = n.x; fl[1] = n.y; fl[2] = n.z; fl[3] = ao(p, n);
      int acc = 0; for (int k = 0; k < 4; k++) { q[16 + k] = k < (int)w.size() ? w[k].second : 0; int v = k < (int)w.size() ? (int)lroundf(w[k].first / tot * 255) : 0; q[20 + k] = v; acc += v; }
      q[20] = cl(q[20] + 255 - acc, 0, 255);
      float *pf = (float *)(q + 24); for (int L = 0; L < nLayers; L++) pf[L] = cl(pd[L], -paintRange, paintRange);
      *(int *)(q + 24 + nLayers * 4) = g0;
    }
    wv(o, buf);
  }
  fclose(f); fclose(o);
}

int main(int argc, char **argv) {
  load(argv[2]);
  if (argv[1][0] == 'm') { FILE *o = fopen(argv[3], "wb"); for (auto &S : shells) meshShell(S, o); fclose(o); }
  else attrs(argv[3], argv[4]);
  return 0;
}
