// Runs the navigator live on a real flight and draws what it knows.
(function () {
  "use strict";
  const $ = s => document.querySelector(s), S = Scene3, A = window.App = {}, Q = new URLSearchParams(location.search), SHOT = Q.has("shot");
  const script = f => new Promise((ok, no) => { const s = document.createElement("script"); s.src = f; s.onload = ok; s.onerror = no; document.head.append(s); });
  const bytes = k => Uint8Array.from(atob(PACK[k]), c => c.charCodeAt(0));
  const gunzip = async k => { const b = await new Response(new Blob([bytes(k)]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); delete PACK[k]; return new Uint8Array(b); };
  const grid = (u, nx, ny) => { const n = nx * ny, o = new Int16Array(n); for (let k = 0; k < n; k++) { const z = u[k] | (u[k + n] << 8), r = (z >>> 1) ^ -(z & 1), i = k % nx, j = k >= nx; o[k] = r + (i && j ? o[k - 1] + o[k - nx] - o[k - nx - 1] : i ? o[k - 1] : j ? o[k - nx] : 0); } return o; };
  const slopeOf = d => { const o = new Float32Array(d.nx * d.ny), a = d.data, n = d.nx; for (let j = 1; j < d.ny - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i; o[k] = 100 * Math.hypot(a[k + 1] - a[k - 1], a[k + n] - a[k - n]) / 120; } return new Rock.Grid(o, d.nx, d.ny, 60, 1, 15); };
  const dist = m => m < 995 ? `${Math.max(1, Math.round(m))} m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0)} km`;
  const st = A.st = { speed: 10, playing: true, use: { laser: true, mag: true }, map: "old", k: 0, frac: 0, hist: [], seed: 1 };
  let old, maps, meta, m, mo, nav, modern = {}, drx, dry, nT = 0, nG = 0, nD = 0, lastT = 0, found = false;
  const TOWNS = [["Durango", 37.2753, -107.8801], ["Silverton", 37.8119, -107.6645], ["Ouray", 38.0228, -107.6714], ["Telluride", 37.9375, -107.8123], ["Lake City", 38.03, -107.3153], ["Creede", 37.8492, -106.9264], ["Vallecito Lake", 37.4, -107.565]].map(([n, a, o]) => { const p = a * Math.PI / 180, l = (o + 105) * Math.PI / 180, N = 6378137 / Math.sqrt(1 - .00669438 * Math.sin(p) ** 2), t = Math.tan(p) ** 2, q = l * Math.cos(p), M = 6378137 * (.998324298 * p - .00251882792 * Math.sin(2 * p) + 2.64354e-6 * Math.sin(4 * p)); return [n, .9996 * N * (q + (1 - t) * q ** 3 / 6) + 296000, .9996 * (M + N * Math.tan(p) * (q * q / 2 + (5 - t) * q ** 4 / 24)) - 4120000]; });

  async function boot() {
    const bar = w => { $("#load b").style.width = w + "%"; }; bar(8);
    await Promise.all([script("ground.js").then(() => bar(45)), script("photo.js").then(() => bar(70))]);
    meta = JSON.parse(new TextDecoder().decode(await gunzip("meta"))); const dem = new Rock.Grid(grid(await gunzip("dem"), 2300, 1800), 2300, 1800, 60, 1, 15), mag = new Rock.Grid(grid(await gunzip("old"), 552, 432), 552, 432, 250, .25); bar(85);
    for (const q of meta.missions) { const u = new Int32Array((await gunzip("m" + q.id)).buffer), n = q.n, col = c => { const o = new Float64Array(n); let s = 0; for (let i = 0; i < n; i++) o[i] = s += u[c * n + i]; return o; }; q.t = col(0); q.x = col(1); q.y = col(2); q.z = col(3).map(v => v / 10); q.laser = col(4).map(v => v / 10); q.raw = col(5).map(v => v / 10 + 49000); q.bad = q.laser.filter(v => v < 20).length / n; }
    maps = old = { dem, mag, slope: slopeOf(dem), rough: Rock.roughness(mag, 4) };
    const photo = new Image(); photo.src = "data:image/jpeg;base64," + PACK.photo; await photo.decode(); delete PACK.photo; S.init($("#view"), { dem, old: mag, photo }); bar(100);
    const sel = $("#flight"), NOTE = { 60: "Flight 22, typical", 51: "Flight 19, over the peaks", 35: "Flight 15, laser broke" }; meta.missions.forEach((q, i) => sel.add(new Option(NOTE[q.id] || `Flight ${q.flight}, ${q.min} min`, i)));
    TOWNS.forEach(t => { const e = document.createElement("div"); e.className = "town"; e.textContent = t[0]; $("#labels").append(e); t.el = e; }); for (const [k, c, t] of [["t", "t", "Real position"], ["g", "g", "Navigator’s guess"], ["n", "n", "Motion sensor alone"]]) { const e = document.createElement("div"); e.className = c; e.textContent = t; $("#labels").append(e); lab[k] = e; }
    ui(); pickFlight(0); begin(Q.get("start") !== "known"); $("#load").classList.add("gone"); if (!SHOT) requestAnimationFrame(frame); A.ready = true;
  }
  const lab = {};
  function pickFlight(i) { m = A.m = meta.missions[i]; $("#lnote").textContent = m.bad > .5 ? `it really broke on this flight: silent ${Math.round(m.bad * 100)}% of the time` : "reads the shape of the ground"; if (st.map === "new") setMap("new"); }
  const OPT = () => st.map === "new" ? Rock.MODERN : {};
  async function setMap(k) {
    st.map = k; document.querySelectorAll("#map button").forEach(b => b.classList.toggle("on", b.dataset.v === k));
    if (k === "new" && !modern[m.flight]) { const f = m.flight; await script(`modern${f}.js`); const g = new Rock.Grid(grid(await gunzip("new" + f), 1380, 1080), 1380, 1080, 100, 2); modern[f] = { ...old, mag: g, rough: Rock.roughness(g, 5) }; }
    if (st.map !== k) return; maps = k === "new" ? modern[m.flight] : old; S.magMap(maps.mag); if (nav) { nav.maps = maps; Object.assign(nav.o, Rock.DEF, OPT(), { N: nav.o.N, few: nav.o.few, seed: nav.o.seed }); }
  } A.setMap = setMap;
  function begin(lost) {
    st.seed++; st.k = st.k0 || 0; st.k0 = 0; st.frac = 0; st.hist = []; nT = nG = nD = 0; found = !lost; st.lost = lost; st.t0 = m.t[st.k];
    mo = Rock.motion(m, "drone", 40 + st.seed); drx = m.x[st.k]; dry = m.y[st.k];
    nav = A.nav = new Rock.Navigator(maps, meta.igrf, "drone", { ...OPT(), N: lost ? 60000 : 3000, few: 3000, seed: 900 + st.seed });
    lost ? nav.startLost(137750, 107750) : nav.start(m.x[st.k], m.y[st.k], 30); S.touched = S.zoomed = false; const c = S.cam;
    if (lost) { c.dist = innerWidth < innerHeight ? 225 : 158; c.tx = 69000; c.ty = 50000; c.tz = 2500; c.pitch = .92; c.yaw = .28; } else { c.dist = 16; c.tx = m.x[st.k]; c.ty = m.y[st.k]; c.pitch = .5; }
    st.view = lost ? 1 : 0; draw(0); hud();
  } A.begin = begin; A.at = k => { st.k0 = k; };
  function step() {
    const k = st.k + 1; if (k >= m.n) { st.playing = false; $("#play").textContent = "Again"; return false; }
    const dt = m.t[k] - m.t[k - 1]; nav.step(dt, mo.ux[k], mo.uy[k], mo.baro[k], m.laser[k], m.raw[k], st.use); drx += mo.ux[k]; dry += mo.uy[k]; st.k = k;
    const x = nav.ex, y = nav.ey, c = m.raw[k] - Rock.mainField(meta.igrf, m.x[k], m.y[k], m.z[k]) - nav.o.offset, r = S.trail.real, g = S.trail.guess, d = S.trail.none, put = (T, i, X, Y, Z, C) => { T.p.set([X, Y, Z], i * 3); T.c.set(C, i * 3); };
    put(r, nT++, m.x[k], m.y[k], m.z[k], S.ramp(c)); if (nav.sd < 3000) put(g, nG++, x, y, -9, [.76, .09, .48]); put(d, nD++, drx, dry, -9, [.14, .34, .65]);
    st.hist.push({ t: m.t[k], hg: m.laser[k] > 20 ? mo.baro[k] - m.laser[k] : NaN, hm: nav.sd < 1000 ? maps.dem.at(x, y) + nav.ez + 6 : NaN, f: c, fm: nav.sd < 1000 ? maps.mag.at(x, y) + nav.em : NaN }); if (st.hist.length > 260) st.hist.shift();
    if (!found && nav.N < 60000 && nav.sd < 1000) { found = true; st.foundAt = m.t[k] - st.t0; } return true;
  }
  A.steps = n => { while (n-- && step()); draw(0); hud(); };
  A.tick = dt => { st.frac += dt * st.speed; while (st.frac >= 1) { st.frac--; if (!step()) break; } draw(dt); hud(); };   // fixed-rate playback for recording
  function frame(now) {
    const dt = Math.min(.1, (now - lastT) / 1000 || .016); lastT = now; if (document.hidden) return requestAnimationFrame(frame);
    if (st.playing) { st.frac += dt * st.speed; const T = performance.now(); while (st.frac >= 1 && performance.now() - T < 24) { st.frac--; if (!step()) break; } if (st.frac > 1) st.frac = 1; }
    draw(dt); if ((st.f = (st.f || 0) + 1) % 4 === 0) hud(); requestAnimationFrame(frame);
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  function draw(dt) {
    const k = st.k, q = Math.min(m.n - 1, k + 1), f = m.t[q] - m.t[k] < 3 ? st.frac : 0, x = lerp(m.x[k], m.x[q], f), y = lerp(m.y[k], m.y[q], f), z = lerp(m.z[k], m.z[q], f), a = Math.max(0, k - 3), b = Math.min(m.n - 1, k + 3);
    let h = m.t[b] - m.t[a] < 9 ? Math.atan2(m.x[b] - m.x[a], m.y[b] - m.y[a]) : st.head || 0; const dh = Math.atan2(Math.sin(h - (st.head ?? h)), Math.cos(h - (st.head ?? h))); st.head = (st.head ?? h) + dh * (dt ? Math.min(1, dt * 5) : 1);
    const known = nav.sd < 3000, c = S.cam, e = dt ? 1 - Math.exp(-dt * 1.6) : 0; st.view = known ? Math.max(0, st.view - dt * .35) : Math.min(1, st.view + dt * .5); if (!dt && known) st.view = 0;
    const v = st.view * st.view * (3 - 2 * st.view), tx = lerp(x, 69000, v), ty = lerp(y, 50000, v), E = dt ? e * 2.2 > 1 ? 1 : e * 2.2 : 1; c.tx += (tx - c.tx) * E; c.ty += (ty - c.ty) * E; c.tz += (lerp(maps.dem.at(x, y) + 200, 2500, v) - c.tz) * E;
    if (!S.zoomed) { const off = known ? Math.hypot(nav.ex - x, nav.ey - y) : 0, want = lerp(Math.max(13, Math.min(90, off * .0042)), innerWidth < innerHeight ? 225 : 158, v); c.dist += (want - c.dist) * (dt ? e * .8 : 1); }
    if (!S.touched) { c.pitch += (lerp(.52, .92, v) - c.pitch) * (dt ? e * .7 : 1); c.yaw += dt * .018; }
    const cl = S.cloud, N = nav.N, col = [1, .13, .62]; for (let i = 0; i < N; i++) { cl.p[i * 3] = nav.x[i]; cl.p[i * 3 + 1] = nav.y[i]; cl.p[i * 3 + 2] = -9; } if (st.colored !== 1) { for (let i = 0; i < 60000; i++) cl.c.set(col, i * 3); st.colored = 1; } S.setDots(cl, N);
    S.setDots(S.trail.real, nT); S.setDots(S.trail.guess, nG); S.setDots(S.trail.none, st.showDr === false ? 0 : nD);
    let nr = 0; if (known) { const t = (nav.pxx + nav.pyy) / 2, d = Math.hypot((nav.pxx - nav.pyy) / 2, nav.pxy), r1 = Math.sqrt(5.99 * (t + d)), r2 = Math.sqrt(5.99 * Math.max(1, t - d)), an = .5 * Math.atan2(2 * nav.pxy, nav.pxx - nav.pyy); for (let i = 0; i < 160; i++) { const w = i / 160 * 6.2832, u = r1 * Math.cos(w), s = r2 * Math.sin(w); S.ring.p.set([nav.ex + u * Math.cos(an) - s * Math.sin(an), nav.ey + u * Math.sin(an) + s * Math.cos(an), -9], i * 3); S.ring.c.set([1, 1, 1], i * 3); } nr = 160; } S.setDots(S.ring, nr);
    S.heli(x, y, z, st.head, 0, st.use.laser && m.laser[k] > 20 && f < .999, SHOT ? 1 : performance.now() / 1000);
    const wide = innerWidth > 720; S.shiftX = wide ? -innerWidth * .05 * (1 - v) : 0; S.shift = wide ? innerHeight * .03 : innerHeight * .08; S.render();
    const put = (el, p, dx, dy) => { if (!p || p[0] < -80 || p[0] > innerWidth + 40 || p[1] < 0 || p[1] > innerHeight) { el.style.display = "none"; return; } el.style.display = ""; el.style.transform = `translate(${p[0] + dx}px,${p[1] + dy}px)`; };
    const gp = S.project(x, y, z), eg = S.project(nav.ex, nav.ey, maps.dem.at(nav.ex, nav.ey) + 40), dp = S.project(drx, dry, maps.dem.at(drx, dry) + 40); put(lab.t, gp, 22, -30); const near = gp && eg && Math.hypot(gp[0] - eg[0], gp[1] - eg[1]) < 26; put(lab.g, known ? eg : null, near ? 22 : 12, near ? 12 : 8); put(lab.n, Math.hypot(drx - x, dry - y) > 250 ? dp : null, 12, -10);
    TOWNS.forEach(t => put(t.el, S.project(t[1], t[2], maps.dem.at(t[1], t[2])), -14, -8));
  }
  function hud() {
    const k = st.k, known = nav.sd < 3000, er = Math.hypot(nav.ex - m.x[k], nav.ey - m.y[k]); $("#k1").textContent = known ? "Navigator is off by" : "Navigator has"; $("#off").textContent = known ? dist(er) : "no idea yet";
    $("#claim").textContent = known ? `says it’s within ${dist(2.45 * Math.sqrt(Math.max(nav.pxx, nav.pyy)))}` : `${nav.N.toLocaleString("en-US")} guesses still open`; $("#lost").textContent = dist(Math.hypot(drx - m.x[k], dry - m.y[k]));
    const s = m.t[k] - st.t0, mm = Math.floor(s / 60); $("#clock").textContent = `${mm} min ${String(Math.floor(s % 60)).padStart(2, "0")} s in the air${st.lost && found && st.foundAt ? `, found after ${(st.foundAt / 60).toFixed(1)} min` : ""}`;
    strip($("#c1"), "hg", "hm", known, 60, v => Math.round(v).toLocaleString("en-US") + " m"); strip($("#c2"), "f", "fm", known, 60, v => Math.round(v).toLocaleString("en-US") + " nT");
  }
  function strip(cv, a, b, known, minR, fmt) {
    const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(2, devicePixelRatio); if (!w) return; if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    const g = cv.getContext("2d"), H = st.hist; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); if (H.length < 2) return; let lo = 1e9, hi = -1e9; for (const p of H) for (const k of known ? [a, b] : [a]) if (p[k] === p[k]) { lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]); } if (hi < lo) { g.fillStyle = "#4b5d74"; g.font = "12px B612"; g.fillText("No laser reading", 60, h / 2 + 4); return; }
    const mid = (lo + hi) / 2, R = Math.max(minR, hi - lo) / 2 * 1.12, X = i => 62 + (w - 66) * (i + 260 - H.length) / 259, Y = v => h / 2 + 2 - (v - mid) / R * (h / 2 - 8); g.font = "11px B612M"; g.fillStyle = "#4b5d74"; g.textAlign = "right"; g.fillText(fmt(mid + R * .85), 56, Y(mid + R * .85) + 4); g.fillText(fmt(mid - R * .85), 56, Y(mid - R * .85) + 4); g.textAlign = "left";
    g.strokeStyle = "#ccd7dc"; g.lineWidth = 1; for (const q of [.85, -.85]) { g.beginPath(); g.moveTo(62, Y(mid + R * q)); g.lineTo(w, Y(mid + R * q)); g.stroke(); }
    for (const [k, c, lw] of [[a, "#14233b", 2], ...(known ? [[b, "#c2187a", 1.8]] : [])]) { g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = "round"; g.beginPath(); let on = false; H.forEach((p, i) => { if (p[k] !== p[k] || (i && p.t - H[i - 1].t > 3)) { on = false; if (p[k] !== p[k]) return; } on ? g.lineTo(X(i), Y(p[k])) : g.moveTo(X(i), Y(p[k])); on = true; }); g.stroke(); }
  }
  function ui() {
    const seg = (id, f) => $(id).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; document.querySelectorAll(id + " button").forEach(x => x.classList.toggle("on", x === b)); f(b.dataset.v); });
    const play = v => { st.playing = v; $("#play").textContent = v ? "Pause" : "Play"; }; $("#lose").onclick = () => { st.k0 = st.k < m.n - 900 ? st.k : 0; begin(true); play(true); }; $("#play").onclick = () => { if (st.k >= m.n - 1) begin(true); play(!st.playing); };
    seg("#speed", v => { st.speed = +v; }); seg("#map", setMap); let anim; seg("#skin", v => { cancelAnimationFrame(anim); const to = +v, go = () => { const a = S.magNow(), n = Math.abs(to - a) < .02 ? to : a + (to - a) * .12; S.magOn(n); if (n !== to) anim = requestAnimationFrame(go); }; SHOT ? S.magOn(to) : go(); });
    $("#useL").onchange = e => { st.use.laser = e.target.checked; }; $("#useM").onchange = e => { st.use.mag = e.target.checked; }; $("#flight").onchange = e => { pickFlight(+e.target.value); begin(true); play(true); };
    const D = $("#results"); $("#res").innerHTML = window.RESULTS_HTML || ""; $("#why").onclick = () => { D.showModal(); D.scrollTop = 0; }; $("#close").onclick = () => D.close(); D.addEventListener("click", e => { if (e.target === D) D.close(); });
    addEventListener("keydown", e => { if (e.code === "Space" && !/BUTTON|SELECT|INPUT/.test(document.activeElement.tagName) && !D.open) { e.preventDefault(); play(!st.playing); } });
  }
  boot().catch(e => { $("#load p").textContent = "This browser could not open the 3D view."; console.error(e); });
})();
