// Fly by rock: position from the magnetism and shape of the ground below. Runs in Node and the browser.
(function (root) {
  "use strict";
  // ---- random numbers (seeded, so every run can be repeated)
  function rng(seed) {
    let a = seed >>> 0, spare = null;
    const u = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const n = () => { if (spare !== null) { const s = spare; spare = null; return s; } let x, y, r; do { x = 2 * u() - 1; y = 2 * u() - 1; r = x * x + y * y; } while (r >= 1 || r === 0); const f = Math.sqrt(-2 * Math.log(r) / r); spare = y * f; return x * f; };
    return { u, n };
  }
  // ---- a gridded map: value and slope at any point. Meters from the map's southwest corner.
  class Grid {
    constructor(data, nx, ny, d, scale, off) { Object.assign(this, { data, nx, ny, d, scale: scale || 1, off: off || 0 }); }
    at(x, y) {
      const { nx, ny, data } = this; let u = (x - this.off) / this.d, v = (y - this.off) / this.d;
      u = u < 0 ? 0 : u > nx - 1.001 ? nx - 1.001 : u; v = v < 0 ? 0 : v > ny - 1.001 ? ny - 1.001 : v;
      const i = u | 0, j = v | 0, k = j * nx + i; u -= i; v -= j;
      return ((data[k] * (1 - u) + data[k + 1] * u) * (1 - v) + (data[k + nx] * (1 - u) + data[k + nx + 1] * u) * v) * this.scale;
    }
    inside(x, y) { return x > 0 && y > 0 && x < (this.nx - 1) * this.d && y < (this.ny - 1) * this.d; }
  }
  // Earth's main field over this region (fit to the standard model), which every candidate position subtracts for itself.
  function mainField(w, x, y, z) {
    const a = (x + 204000 - 270000) / 5e4, b = (y + 4120000 - 4175000) / 5e4, c = (z - 3000) / 1e3;
    return w[0] + w[1] * a + w[2] * b + w[3] * c + w[4] * a * a + w[5] * b * b + w[6] * a * b + w[7] * a * c + w[8] * b * c;
  }
  // ---- how roughly the map varies near each point: where it is rough, the old map is less trustworthy
  function roughness(g, cells) {
    const { nx, ny, data, scale } = g, S = new Float64Array((nx + 1) * (ny + 1)), Q = new Float64Array((nx + 1) * (ny + 1)), W = nx + 1;
    for (let j = 0; j < ny; j++) for (let i = 0, s = 0, q = 0; i < nx; i++) { const v = data[j * nx + i] * scale; s += v; q += v * v; S[(j + 1) * W + i + 1] = S[j * W + i + 1] + s; Q[(j + 1) * W + i + 1] = Q[j * W + i + 1] + q; }
    const o = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = Math.max(0, i - cells), b = Math.min(nx, i + cells + 1), c = Math.max(0, j - cells), e = Math.min(ny, j + cells + 1), n = (b - a) * (e - c);
      const box = T => T[e * W + b] - T[c * W + b] - T[e * W + a] + T[c * W + a], m = box(S) / n; o[j * nx + i] = Math.sqrt(Math.max(0, box(Q) / n - m * m));
    }
    return new Grid(o, nx, ny, g.d, 1, g.off);
  }

  // ---- the simulated part: a motion sensor whose speed estimate is wrong by a slowly wandering amount
  const GRADE = { drone: { sd: 3, tau: 900, kick: .3 }, airliner: { sd: .6, tau: 3600, kick: .02 } };
  // Dead reckoning along a real mission. Returns indicated steps ux, uy between rows and barometer height.
  function motion(m, grade, seed) {
    const g = GRADE[grade], r = rng(seed), n = m.n, ux = new Float64Array(n), uy = new Float64Array(n), baro = new Float64Array(n);
    let vx = g.sd * r.n(), vy = g.sd * r.n(), b = 15 * r.n();
    baro[0] = m.z[0] + b;
    for (let k = 1; k < n; k++) {
      const dt = m.t[k] - m.t[k - 1], a = Math.exp(-dt / g.tau), s = g.sd * Math.sqrt(1 - a * a), ab = Math.exp(-dt / 3600);
      ux[k] = m.x[k] - m.x[k - 1] + vx * dt + g.kick * Math.sqrt(dt) * r.n(); uy[k] = m.y[k] - m.y[k - 1] + vy * dt + g.kick * Math.sqrt(dt) * r.n();
      vx = a * vx + s * r.n(); vy = a * vy + s * r.n(); b = ab * b + 15 * Math.sqrt(1 - ab * ab) * r.n();
      baro[k] = m.z[k] + b + .5 * r.n();
    }
    return { ux, uy, baro, grade };
  }

  // ---- the navigator. Thousands of guesses at the position. Each guess also carries small Kalman filters for
  // the things that are simple once the position is known: speed error, barometer error, magnetic offsets.
  const DEF = { N: 3000, few: 3000, cool: .85, searchT: .13, searchM: .4, magWhite: 2, slow: 20, slowTau: 20000, mapBase: 60, mapK: .3, mapL: 700, offset: -75, magT: .4, magEvery: 12, adapt: .25, lasSlope: .15, lasT: .25, resample: .5, jitter: 4 };
  // The modern map is far sharper, so it gets its own settings.
  const MODERN = { mapBase: 10, mapK: .5, mapL: 400, magEvery: 4, offset: 0, slow: 40 };
  class Navigator {
    constructor(maps, igrf, grade, opt) {
      const o = this.o = Object.assign({}, DEF, opt), N = this.N = o.N; this.maps = maps; this.igrf = igrf; this.g = GRADE[grade]; this.r = rng(o.seed || 7);
      for (const k of ["x", "y", "vx", "vy", "bz", "Pz", "m0", "m1", "A", "B", "C", "lw", "w"]) this[k] = new Float64Array(N);
      this.tmp = new Float64Array(N); this.idx = new Int32Array(N); this.ess = N; this.laserUsed = false;
    }
    start(x, y, sd) { for (let i = 0; i < this.N; i++) { this.x[i] = x + sd * this.r.n(); this.y[i] = y + sd * this.r.n(); } this.init(); }
    startLost(W, H, ok) { this.h0 = .5 * Math.sqrt(W * H / this.N); for (let i = 0; i < this.N; i++) { do { this.x[i] = W * this.r.u(); this.y[i] = H * this.r.u(); } while (ok && !ok(this.x[i], this.y[i])); } this.init(); }
    init() {
      const o = this.o; this.Pv = this.g.sd ** 2; this.vx.fill(0); this.vy.fill(0); this.bz.fill(0); this.Pz.fill(225); this.m0.fill(0); this.m1.fill(0);
      this.A.fill(o.slow ** 2); this.B.fill(0); this.C.fill(-1); this.lw.fill(0); this.w.fill(1 / this.N); this.fn = this.fs = this.fx = this.fy = 0; this.scale = 1; this.h = this.h0 || 0; this.summary();
    }
    // One step: slide every guess by the indicated motion, then judge each by what the sensors read.
    step(dt, ux, uy, baro, laser, field, use) {
      const { N, o, g, r, x, y, vx, vy, bz, Pz, m0, m1, A, B, C, lw } = this;
      const Qp = g.kick * g.kick * dt, S = dt * dt * this.Pv + Qp, sS = Math.sqrt(S), K = dt * this.Pv / S;
      const a = Math.exp(-dt / g.tau), qv = g.sd * g.sd * (1 - a * a), ab = Math.exp(-dt / 3600), qb = 225 * (1 - ab * ab), dist = Math.hypot(ux, uy);
      const al = Math.exp(-dist / o.mapL), as = Math.exp(-dt / o.slowTau), qs = o.slow ** 2 * (1 - as * as);
      const useL = use.laser && laser > 20 && laser < 400, gap = dt > (use.gap || 3); this.laserUsed = useL;
      // Average the field over a stretch of path, then compare it with the map at the middle of that stretch.
      let useM = false; if (use.mag) { if (gap) { this.fn = this.fs = this.fx = this.fy = 0; } this.fx -= this.fn * ux; this.fy -= this.fn * uy; this.fs += field; this.fn++; useM = this.fn >= o.magEvery; }
      const fbar = this.fs / this.fn, ox = this.fx / this.fn, oy = this.fy / this.fn; if (useM) this.fn = this.fs = this.fx = this.fy = 0;
      let zz = 0; const lasT = this.N > o.few ? o.searchT : o.lasT; const mag = this.maps.mag, rough = this.maps.rough, dem = this.maps.dem, slope = this.maps.slope;
      // How far to trust the map here. One value for all guesses, or they would drift toward the smooth parts of the map.
      const s2 = (o.mapBase ** 2 + (o.mapK * rough.at(this.ex + ux, this.ey + uy)) ** 2) * this.scale, magT = this.N > o.few && useL ? o.magT * o.searchM : o.magT;
      for (let i = 0; i < N; i++) {
        const nx = sS * r.n(), ny = sS * r.n();              // indicated motion minus believed speed error, plus doubt
        x[i] += ux - vx[i] * dt + nx; y[i] += uy - vy[i] * dt + ny; vx[i] = a * (vx[i] - K * nx); vy[i] = a * (vy[i] - K * ny);
        bz[i] *= ab; Pz[i] = Pz[i] * ab * ab + qb;
        let ll = 0; const X = x[i], Y = y[i];
        if (useL) {                                           // height above sea level minus laser range = ground height
          const e = baro - laser - dem.at(X, Y) - bz[i], sl = slope.at(X, Y), P = Pz[i] + (this.h > 40 ? (sl * this.h / 100) ** 2 : 0);
          const V1 = P + 16 + (o.lasSlope * sl) ** 2, V2 = P + 196 + (o.lasSlope * sl) ** 2;   // bare ground, or treetops
          const e1 = e - 2, e2 = e - 14, p1 = .55 * Math.exp(-.5 * e1 * e1 / V1) / Math.sqrt(6.2832 * V1), p2 = .4 * Math.exp(-.5 * e2 * e2 / V2) / Math.sqrt(6.2832 * V2), p = p1 + p2 + .05 / 400;
          ll += lasT * Math.log(p); const k1 = p1 / p * P / V1, k2 = p2 / p * P / V2; bz[i] += lasT * (k1 * e1 + k2 * e2); Pz[i] *= 1 - lasT * (k1 + k2);
        }
        // magnetic: field = Earth's main field + map + slow offset + local map error + noise
        if (C[i] < 0) C[i] = s2; else { m1[i] *= al; B[i] *= al; C[i] = C[i] * al * al + s2 * (1 - al * al); }
        m0[i] *= as; B[i] *= as; A[i] = A[i] * as * as + qs;
        if (useM) {
          const e = fbar - mainField(this.igrf, X + ox, Y + oy, baro) - mag.at(X + ox, Y + oy) - o.offset - m0[i] - m1[i], c0 = A[i] + B[i], c1 = B[i] + C[i], V = c0 + c1 + o.magWhite ** 2;
          ll -= magT * .5 * (e * e / V + Math.log(V)); zz += this.w[i] * e * e / V; const k0 = c0 / V, k1 = c1 / V;
          m0[i] += k0 * e; m1[i] += k1 * e; A[i] -= k0 * c0; const bn = B[i] - k0 * c1; C[i] -= k1 * c1; B[i] = bn;
        }
        lw[i] += ll;
      }
      this.Pv = (this.Pv - K * dt * this.Pv) * a * a + qv;
      if (useM && o.adapt) this.scale = Math.min(6, Math.max(.15, this.scale * Math.exp(o.adapt * (Math.min(zz, 6) - 1))));   // surprised more often than expected: trust the map less
      this.weigh(); this.summary(); if (this.ess < o.resample * N) this.redraw();
    }
    weigh() { const { N, lw, w } = this; let mx = -Infinity, s = 0, q = 0; for (let i = 0; i < N; i++) if (lw[i] > mx) mx = lw[i]; for (let i = 0; i < N; i++) { lw[i] -= mx; s += w[i] = Math.exp(lw[i]); } for (let i = 0; i < N; i++) { w[i] /= s; q += w[i] * w[i]; } this.ess = 1 / q; }
    summary() {
      const { N, x, y, w } = this; let a = 0, b = 0, p = 0, q = 0, c = 0, z = 0, m = 0;
      for (let i = 0; i < N; i++) { a += w[i] * x[i]; b += w[i] * y[i]; z += w[i] * this.bz[i]; m += w[i] * (this.m0[i] + this.m1[i]); }
      for (let i = 0; i < N; i++) { const u = x[i] - a, v = y[i] - b; p += w[i] * u * u; q += w[i] * v * v; c += w[i] * u * v; }
      this.ex = a; this.ey = b; this.pxx = p; this.pyy = q; this.pxy = c; this.sd = Math.sqrt(p + q); this.ez = z; this.em = m;
    }
    redraw() {                                               // drop poor guesses, copy good ones, spread the copies slightly
      const { w, idx, tmp, o } = this, M = this.N, N = this.N = this.sd < 800 && this.h < 80 && M > o.few ? o.few : M;   // a search needs many guesses, tracking needs few
      let u = this.r.u() / N, c = w[0], j = 0; for (let i = 0; i < N; i++) { while (u > c && j < M - 1) c += w[++j]; idx[i] = j; u += 1 / N; }
      for (const k of ["x", "y", "vx", "vy", "bz", "Pz", "m0", "m1", "A", "B", "C"]) { const v = this[k]; for (let i = 0; i < N; i++) tmp[i] = v[idx[i]]; for (let i = 0; i < N; i++) v[i] = tmp[i]; }
      // Early in a search each guess stands for a patch of ground h wide. Shrink the patches as the search narrows.
      const h = this.h = Math.max(Math.min(60, o.jitter + .06 * Math.min(Math.sqrt(this.pxx), Math.sqrt(this.pyy))), (this.h || 0) * o.cool); for (let i = 0; i < N; i++) { this.x[i] += h * this.r.n(); this.y[i] += h * this.r.n(); } this.lw.fill(0); w.fill(1 / N); this.ess = N;
    }
    // Squared distance of the truth from the estimate, in units of the navigator's own doubt (average 2 if honest)
    nees(X, Y) { const u = X - this.ex, v = Y - this.ey, D = this.pxx * this.pyy - this.pxy ** 2; return (this.pyy * u * u - 2 * this.pxy * u * v + this.pxx * v * v) / D; }
  }
  root.Rock = { rng, Grid, mainField, roughness, motion, Navigator, GRADE, DEF, MODERN };
})(typeof module !== "undefined" ? module.exports : window);
