// No idea where it is: guesses start spread over the whole 15,000 square km map. How long until it knows?
const { Rock } = require("./web/nav.js"), L = require("./load.js"), { fly } = require("./fly.js"); const [, , ids, uses, kind = "old", N = 40000, grade = "drone", seeds = 1, optS = "{}"] = process.argv;
const base = L.maps(60), U = { mag: { mag: true }, laser: { laser: true }, both: { mag: true, laser: true } };
for (const i of ids.split(",").map(Number)) for (let s = 0; s < seeds; s++) { const m = L.mission(i), cut = Math.min(m.n, 3600); m.n = cut; const t = Date.now(), r = fly(kind === "new" ? L.modern(base, m.flight) : base, L.meta.igrf, m, { grade, use: U[uses], lost: true, seed: 50 + i + 1000 * s, opt: { ...(kind === "new" ? Rock.MODERN : {}), N: +N, few: 2000, ...JSON.parse(optS) } });
  // found: from here on, its own stated doubt stays small; right if the truth agrees
  let k = r.sd.length - 1; while (k > 0 && r.sd[k] < 1500) k--; let q = r.err.length - 1; while (q > 0 && r.err[q] < 1000) q--;
  console.log(JSON.stringify({ i, uses, kind, sureMin: k > r.sd.length - 5 ? null : +(m.t[k + 1] / 60).toFixed(1), rightMin: q > r.err.length - 5 ? null : +(m.t[q + 1] / 60).toFixed(1), endErr: Math.round(r.err.at(-1)), sd: Math.round(r.sd.at(-1)), ms: Date.now() - t })); }
