// results.json -> the "How well it works" page
const fs = require("fs"), r = JSON.parse(fs.readFileSync("results.json")), T = r.track, L = r.lost, d = m => m < 995 ? Math.round(m) + " m" : (m / 1000).toFixed(1) + " km", rows = [["Motion sensor alone", "none"], ["Magnetism, map from 1952–86", "mag-old"], ["Magnetism, map from 2023", "mag-new"], ["Laser and terrain", "laser"], ["Laser, terrain and magnetism (2023)", "both-new"]], pc = v => Math.round(100 * v) + "%";
const w = v => Math.max(1, 100 * Math.log10(v / 10) / 3).toFixed(0), names = { laser: "Laser and terrain", "both-old": "Laser, terrain and magnetism (1952–86)", "mag-new": "Magnetism alone, map from 2023" };
fs.writeFileSync("web/results.js", "window.RESULTS_HTML=" + JSON.stringify(`
<h2>Off by about ${d(T["drone laser"].median)}, with GPS hidden for up to 2.9 hours</h2>
<p>The navigator was tuned on 22 stretches of flying and then scored once on 63 others. Each got two runs. The table shows the typical error once ten minutes had passed.</p>
<div class="wide"><table><tr><th>What it uses</th><th>Cheap motion sensor</th><th>Range</th><th>Airliner-grade sensor</th></tr>${rows.map(([n, k]) => { const a = T["drone " + k], b = T["airliner " + k]; return `<tr><td>${n}<i class="bar ${k === "none" ? "z" : ""}" style="width:${w(a.median)}%"></i></td><td><b>${d(a.median)}</b></td><td>${d(a.range[0])} to ${d(a.range[1])}</td><td>${d(b.median)}</td></tr>`; }).join("")}</table></div>
<p>Bars are on a log scale: each third is ten times larger. Ranges are 95%, from resampling whole flights.</p>
${L.laser ? `<h3>Starting with no idea where it is</h3>
<p>Guesses start spread over 15,000 square kilometers. Found means under 1 km off, and staying there to the end of the hour.</p>
<div class="wide"><table><tr><th>What it uses</th><th>Found</th><th>Within 5 minutes</th><th>Sure but wrong</th></tr>${["laser", "both-old", "mag-new"].map(k => `<tr><td>${names[k]}</td><td><b>${L[k].found} of ${L[k].runs}</b></td><td>${L[k].within5}</td><td>${L[k].sureWrong}</td></tr>`).join("")}</table></div>` : ""}
<h3>What it can’t do</h3>
<ul>
<li>When the laser works, magnetism adds nothing. It earns its place when the laser fails. On one stretch of flight 15 the laser was silent 97% of the time: laser alone was off by 0.9 and 1.3 km in two runs, and adding the 2023 map cut that to 250 and 340 m.</li>
<li>It was more than 5 km off for most of the flight in 2 of the 378 runs that had both a laser and a cheap motion sensor.</li>
<li>These are steep mountains. Over flat land the laser would have little to go on.</li>
</ul>
<h3>Is it really reading the ground?</h3>
<p>I flipped the maps east to west and ran it again. It did worse than having no map: ${d(T["drone flip-laser"].median)} off with the laser, ${d(T["drone flip-mag-new"].median)} with magnetism.</p>
<h3>What’s real and what’s simulated</h3>
<p>The path, laser, magnetometer and GPS are recordings from a US Geological Survey helicopter, September and October 2023. The survey had no public motion sensor or barometer data, so those two are simulated by adding drift to the real path. Turns between survey lines weren’t recorded either; the simulated sensor carries it across.</p>
<p>The old map was stitched from flights made between 1952 and 1986. The 2023 map is made from the same survey, leaving out every reading from the flight being tested.</p>
<h3>How it works</h3>
<p>Each pink dot is a guess at the position. All of them move the way the motion sensor says. For each one, the program asks: if the helicopter were here, what would the laser and magnetometer read? Guesses that match the real readings are copied. The rest disappear. Each dot also carries small Kalman filters that work out the sensor’s own errors.</p>
<p><a href="https://github.com/Emmett-Smith/gps-off">Code, data sources and test plan</a></p>`) + ";");
