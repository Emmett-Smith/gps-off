// Flies one mission through the navigator and scores it against the recorded GPS.
const { Rock } = require("./web/nav.js");
exports.fly = (maps, w, m, { grade = "drone", seed = 1, use = { mag: true, laser: true }, opt = {}, every = 1, lost = false, field = "raw", stride = 1 } = {}) => {
  const mo = Rock.motion(m, grade, seed), nav = new Rock.Navigator(maps, w, grade, { seed: seed + 1000, ...opt }), r = Rock.rng(seed + 5000);
  let dx = m.x[0] + 30 * r.n(), dy = m.y[0] + 30 * r.n(); lost ? nav.startLost((maps.mag.nx - 1) * 250, (maps.mag.ny - 1) * 250) : nav.start(dx, dy, 30);
  const err = [], dr = [], nees = [], sd = [];
  for (let k = 1; k < m.n; k++) {
    let ux = mo.ux[k], uy = mo.uy[k], f = m[field][k], k0 = k - 1, c = 1;                   // stride > 1 joins rows, for speed when the laser is off
    while (c < stride && k + 1 < m.n && m.t[k + 1] - m.t[k] < 1.5) { k++; c++; ux += mo.ux[k]; uy += mo.uy[k]; f += m[field][k]; }
    nav.step(m.t[k] - m.t[k0], ux, uy, mo.baro[k], m.laser[k], f / c, use); dx += ux; dy += uy;
    if (m.t[k] > (lost ? 0 : 600)) { err.push(Math.hypot(nav.ex - m.x[k], nav.ey - m.y[k])); dr.push(Math.hypot(dx - m.x[k], dy - m.y[k])); nees.push(nav.nees(m.x[k], m.y[k])); sd.push(nav.sd); }
  }
  return { err, dr, nees, sd, nav };
};
exports.pct = (a, p) => { const b = Float64Array.from(a).sort(); return b[Math.min(b.length - 1, (p * b.length) | 0)]; };
