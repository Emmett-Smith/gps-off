// Loads the maps and missions for Node.
const fs = require("fs"), path = require("path"), { Rock } = require("./web/nav.js"), R = f => path.join(__dirname, "data", "raw", f);
const bin = (f, T) => { const b = fs.readFileSync(f); return new T(b.buffer, b.byteOffset, b.length / T.BYTES_PER_ELEMENT); };
exports.maps = (res = 60) => {
  const dem = res === 30 ? new Rock.Grid(bin(R("dem30.i16"), Int16Array), 4600, 3600, 30) : new Rock.Grid(bin(R("dem60.i16"), Int16Array), 2300, 1800, 60, 1, 15);
  const mag = new Rock.Grid(bin(R("oldmap.i16"), Int16Array), 552, 432, 250, .25), slope = exports.slope(dem);
  return { dem, mag, slope, rough: Rock.roughness(mag, 4) };
};
// The modern map a given flight may use: built without that flight's own readings.
exports.modern = (maps, flight) => { const mag = new Rock.Grid(bin(R(`new/${flight}.i16`), Int16Array), 1380, 1080, 100, .25); return { ...maps, mag, rough: Rock.roughness(mag, 5) }; };
exports.slope = d => { const o = new Float32Array(d.nx * d.ny), a = d.data, n = d.nx; for (let j = 1; j < d.ny - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; o[k] = 100 * Math.hypot(a[k + 1] - a[k - 1], a[k + n] - a[k - n]) / (2 * d.d); } return new Rock.Grid(o, d.nx, d.ny, d.d, 1, d.off); };
exports.meta = JSON.parse(fs.readFileSync(path.join(__dirname, "data", "missions.json")));
const F = bin(path.join(__dirname, "data", "missions.f32"), Float32Array);
exports.mission = i => { const m = exports.meta.missions[i], o = { n: m.n, id: i, ...m }; ["t", "x", "y", "z", "laser", "raw", "comp", "base"].forEach((k, c) => { const v = o[k] = new Float64Array(m.n); for (let r = 0; r < m.n; r++) v[r] = F[m.off + r * 8 + c] + (c > 4 ? 49000 : 0); }); return o; };
