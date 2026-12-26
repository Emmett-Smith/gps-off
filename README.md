# GPS off

A real helicopter flew over Colorado's San Juan Mountains in the fall of 2023. This hides its GPS and finds it again from the ground below, using the shape of the mountains and the magnetism of the rock. It runs live in your browser, in 3D.

**[Open it](https://emmett-smith.github.io/gps-off/web/)**, or download and open [web/index.html](web/index.html). No install, works offline.

![60,000 guesses, 50 seconds in](screenshots/searching.png)

It starts with no idea where the helicopter is. Every pink dot is a guess. As readings come in, wrong guesses die off.

Things to try: turn off the laser, switch to the 2023 magnetic map, show the ground as magnetism, or pick flight 15, where the laser really broke.

![Following the helicopter, 41 m off](screenshots/found.png)

## Result

Tuned on 22 stretches of flying, then scored once on 63 others from later flights. Two runs each. Typical position error, ten minutes in and later:

| What it uses | Cheap motion sensor | 95% range | Airliner-grade sensor |
| --- | ---: | ---: | ---: |
| Motion sensor alone | **7.1 km** | 6.5 km to 7.7 km | 1.8 km |
| Magnetism, map from 1952–86 | **1.8 km** | 1.6 km to 2.1 km | 732 m |
| Magnetism, map from 2023 | **306 m** | 287 m to 331 m | 141 m |
| Laser and terrain | **37 m** | 34 m to 56 m | 24 m |
| Laser, terrain and magnetism (1952–86) | **37 m** | 34 m to 63 m | 24 m |
| Laser, terrain and magnetism (2023) | **37 m** | 34 m to 56 m | 23 m |

Starting lost, anywhere in 15,000 square kilometers, with the cheap motion sensor. Found means under 1 km off and staying there to the end of the hour:

| What it uses | Found | Within 5 minutes | Sure but wrong |
| --- | ---: | ---: | ---: |
| Laser and terrain | **122 of 126** | 87 | 0 |
| Laser, terrain and magnetism (1952–86) | **123 of 126** | 97 | 1 |
| Magnetism alone, map from 2023 | **98 of 126** | 1 | 9 |

- **When the laser works, magnetism adds nothing.** It matters when the laser fails. On one stretch of flight 15 the laser was silent 97% of the time. Laser alone was off by 0.9 and 1.3 km in two runs. Adding the 2023 magnetic map cut that to 250 and 340 m. When the laser still answers now and then, the gain is small: 91 m to 86 m on the 20 stretches where it was silent more than half the time.
- **It is reading the ground.** With the maps flipped east to west it does worse than with no map: 12 km off with the laser, 8 km with magnetism.
- **It knows how unsure it is.** With the cheap sensor, the real position was inside its stated 95% region 93 to 95% of the time. With the airliner-grade sensor it is overconfident, at 81 to 87%.
- **It can still get lost.** In 2 of the 378 tracking runs with a laser and a cheap sensor, it was more than 5 km off for most of the flight.

![The same mountains, colored by magnetism](screenshots/magnetism.png)

## What is real and what is simulated

| | |
| --- | --- |
| Flight path, laser height, magnetometer, GPS | Real, recorded by the survey helicopter |
| Terrain | Real, US Geological Survey elevation |
| Old magnetic map | Real, stitched by the USGS from flights made between 1952 and 1986 |
| 2023 magnetic map | Real, from the same survey, leaving out every reading of the flight being tested |
| Motion sensor and barometer | **Simulated**: the real path plus drift. The survey did not publish either one |
| Turns between survey lines | Not recorded. The simulated motion sensor carries it across |

The cheap motion sensor gets its speed wrong by about 3 m/s in each direction, wandering over 15 minutes. The airliner-grade one is wrong by 0.6 m/s.

## How it works

1. **Guess.** Up to 60,000 candidate positions (a particle filter), all moved by the motion sensor.
2. **Check the laser.** Height above sea level minus laser range gives the height of the ground. Compare it with the elevation map at each guess. Treetops and bad echoes are part of the model.
3. **Check the magnetometer.** Subtract Earth's main field, then compare with the magnetic map. The code learned how wrong each map is from the practice flights, and trusts it less when readings keep surprising it.
4. **Keep the good guesses.** Copy the ones that fit, drop the ones that do not.
5. **Learn the sensors' errors.** Each guess carries small Kalman filters for speed error, barometer error and magnetic offset. That is why 3,000 guesses are enough to track with.

The old map was drawn from higher, sparser flights, so it is a blurred view. The code sharpens it with standard potential-field math, set on practice flights only.

## Limits

- Steep mountains suit the laser. Flat land would not.
- A helicopter 100 m up sees far more magnetic detail than a plane at 10 km would.
- The company that ran the survey leveled its magnetic data using all flights together, so a trace of each tested flight may remain in its 2023 map.
- Before the final test I had seen how closely each flight's magnetometer followed the maps, and how often its laser worked. No navigation was run on those flights. The [test plan](PROTOCOL.md) says exactly what was seen.
- The 2023 map has fine detail only where the survey flew, which may help the "magnetism alone" search know roughly where to look.
- Lines in the survey sit about 200 m apart, so a stretch covers the same few kilometers many times.

## Run it

```bash
node --test tests/test.js     # 10 tests, 3 seconds
```

The page needs nothing else. To rebuild everything:

1. Download the flight-line CSV (2.4 GB) from [USGS ScienceBase](https://www.sciencebase.gov/catalog/item/6644d49bd34e1955f5a429b1) into `data/raw/mag.csv`. It asks you to tick a box first.
2. Get the [Colorado magnetic map](https://pubs.usgs.gov/of/2000/ofr-00-0042/data/) (unzip into `data/raw/oldmap`) and the six USGS 1 arc-second elevation tiles named in `data/dem.py`.
3. In `data/`: `flights.py`, `missions.py`, `dem.py`, `oldmap.py`, `pack.py`, `newmap.py`. Python with numpy, scipy, pandas, tifffile and imagecodecs.
4. `node final.js track 0 1` and `node final.js lost 0 1` into `runs/`, then `summary.js` and `build_results.js`.

Flight data: U.S. Geological Survey, 2024, [Airborne Magnetic and Radiometric Survey, Colorado Mineral Belt, Southwest Block, 2023](https://doi.org/10.5066/P1F3EHPN), public domain. Old map: Oshetski and Kucks, [USGS Open-File Report 00-42](https://doi.org/10.3133/ofr0042). Imagery: USGS National Map. Drawing: [three.js](https://threejs.org) (MIT). Typeface: B612 (OFL), made for cockpit screens. Built with AI assistance.
