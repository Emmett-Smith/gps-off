// Learn how wrong the old map and the laser are, from the practice flights only (flights 1 to 10).
const { Rock } = require("./web/nav.js"), L = require("./load.js"), maps = L.maps(60), w = L.meta.igrf;
const RC = +process.argv[2] || 4; maps.rough = Rock.roughness(maps.mag, RC);
const dev = L.meta.missions.map((m, i) => i).filter(i => L.meta.missions[i].flight <= 10).map(L.mission);
const rows = dev.map(m => { const e = [], s = [], d = [], t = []; for (let k = 0; k < m.n; k++) { e.push(m.raw[k] - Rock.mainField(w, m.x[k], m.y[k], m.z[k]) - maps.mag.at(m.x[k], m.y[k])); s.push(maps.rough.at(m.x[k], m.y[k])); d.push(k ? Math.hypot(m.x[k] - m.x[k - 1], m.y[k] - m.y[k - 1]) : 0); t.push(k ? m.t[k] - m.t[k - 1] : 0); } return { e, s, d, t }; });
function nll(p) {
  const [white, slow, base, K, len, off] = p, tau = 20000; let tot = 0, n = 0; if (white < 1 || slow < 1 || base < 1 || K < 0 || len < 50) return 1e9;
  for (const r of rows) {
    let m0 = 0, m1 = 0, A = slow * slow, B = 0, C = base ** 2 + (K * r.s[0]) ** 2;
    for (let k = 0; k < r.e.length; k++) {
      const a = Math.exp(-r.d[k] / len), s2 = base ** 2 + (K * r.s[k]) ** 2, as = Math.exp(-r.t[k] / tau);
      m1 *= a; m0 *= as; B *= a * as; C = C * a * a + s2 * (1 - a * a); A = A * as * as + slow * slow * (1 - as * as);
      const e = r.e[k] - off - m0 - m1, c0 = A + B, c1 = B + C, V = c0 + c1 + white * white; tot += .5 * (e * e / V + Math.log(V)); n++;
      m0 += c0 / V * e; m1 += c1 / V * e; A -= c0 * c0 / V; C -= c1 * c1 / V; B -= c0 * c1 / V;
    }
  }
  return tot / n;
}
// Nelder-Mead on log-ish scales
function fit(p0) { const n = p0.length; let S = [p0, ...p0.map((v, i) => p0.map((u, j) => i === j ? u * 1.3 : u))].map(p => [nll(p), p]);
  for (let it = 0; it < 220; it++) { S.sort((a, b) => a[0] - b[0]); const c = p0.map((_, j) => S.slice(0, n).reduce((s, q) => s + q[1][j], 0) / n), W = S[n], mv = f => { const p = c.map((v, j) => v + f * (W[1][j] - v)); return [nll(p), p]; };
    let r = mv(-1); if (r[0] < S[0][0]) { const x = mv(-2); if (x[0] < r[0]) r = x; } else if (r[0] >= S[n - 1][0]) { r = mv(.5); if (r[0] >= W[0]) { S = S.map((q, i) => i ? (p => [nll(p), p])(q[1].map((v, j) => (v + S[0][1][j]) / 2)) : q); continue; } } S[n] = r; }
  return S.sort((a, b) => a[0] - b[0])[0]; }
const b = fit([6, 60, 20, .7, 1500, -60]); console.log("magnetic: white slow base K len offset", b[1].map(v => +v.toFixed(2)), "nll", b[0].toFixed(3));
for (const res of [60, 30]) { const mp = res === 60 ? maps : L.maps(30), z = [], out = []; let tot = 0;
  const bins = [[], [], [], []];
  for (const m of dev) for (let k = 0; k < m.n; k++) { if (!(m.laser[k] > 20)) { tot++; continue; } const e = m.z[k] - m.laser[k] - mp.dem.at(m.x[k], m.y[k]), s = mp.slope.at(m.x[k], m.y[k]); tot++; bins[s < 10 ? 0 : s < 30 ? 1 : s < 60 ? 2 : 3].push(e); }
  console.log("laser", res + "m map; no reading", (1 - bins.flat().length / tot).toFixed(2)); bins.forEach((q, i) => { q.sort((a, b) => a - b); const f = p => q[(p * q.length) | 0]; console.log("  slope bin", i, "n", q.length, "5/25/50/75/95%", [.05, .25, .5, .75, .95].map(p => f(p).toFixed(1)).join(" ")); }); }
