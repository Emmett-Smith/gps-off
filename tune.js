// Random search over the magnetic settings, practice flights only. node tune.js <worker> <count>
const { Rock } = require("./web/nav.js"), L = require("./load.js"), { fly, pct } = require("./fly.js"), maps = L.maps(60), R = Rock.rng(100 + +process.argv[2]);
const dev = L.meta.missions.map((m, i) => i).filter(i => L.meta.missions[i].flight <= 10).map(L.mission), pick = a => a[(R.u() * a.length) | 0], rough = {}; for (const c of [2, 4, 8]) rough[c] = Rock.roughness(maps.mag, c);
const kind = process.argv[4] || "old", T0 = Date.now();
for (let q = 0; q < +process.argv[3] && Date.now() - T0 < 80000; q++) {
  const o = kind === "old" ? { N: 600, magEvery: pick([3, 5, 8]), mapBase: pick([40, 60, 80]), mapK: pick([.15, .3, .5]), mapL: pick([700, 1000, 1500]), slow: pick([20, 40]), offset: pick([-75, -60]), adapt: pick([.15, .25, .4]), magT: pick([.4, .6]) }
    : { N: 600, magEvery: pick([1, 2, 3]), mapBase: pick([3, 6, 10]), mapK: pick([.1, .2, .35, .5]), mapL: pick([200, 400, 800]), slow: pick([20, 40]), offset: 0, adapt: pick([.1, .25]), magT: pick([.4, .7, 1]) };
  const e = [], cv = []; for (const m of dev) { const mp = kind === "old" ? maps : L.modern(maps, m.flight), r = fly(mp, L.meta.igrf, m, { use: { mag: true, gap: 6 }, opt: o, seed: 1 + m.id, stride: kind === "old" ? 4 : 2 }); for (let k = 0; k < r.err.length; k += 8) e.push(r.err[k]); cv.push(r.nees.filter(v => v < 5.99).length / r.nees.length); }
  const s = e.reduce((a, b) => a + Math.log(b + 20), 0) / e.length; console.log([Math.exp(s).toFixed(0), pct(e, .5).toFixed(0), pct(e, .9).toFixed(0), (cv.reduce((a, b) => a + b) / cv.length).toFixed(2), JSON.stringify(o)].join("\t"));
}
