# Test plan, fixed before the final flights (Dec 26, 2026)

The survey flew on 31 numbered flights. Everything was tuned on flights 1 to 10 (22 missions, September 13 to 23, 2023). Flights 11 to 29 (63 missions, September 24 to October 14) are scored once with nothing changed afterward. Flights 30 and 31 have no stretch longer than 45 minutes.

What was seen before the final test: for all flights, how closely the raw magnetometer follows the old map, how often the laser gave a reading, and how closely the modern map matches each flight. No navigation run used a flight after number 10.

**Mission.** A stretch of at least 45 minutes with no break over 4 minutes. Truth is the recorded GPS position. Turns between survey lines were not recorded, so the simulated motion sensor alone covers them.

**Simulated parts.** Motion sensor and barometer only. Drone grade: speed wrong by about 3 m/s in each direction, wandering over 15 minutes. Airliner grade: 0.6 m/s, wandering over an hour. Barometer off by about 15 m, wandering over an hour.

**Test 1, keep track.** Start within about 30 m. Two motion-sensor seeds per mission, both grades, 2,000 guesses. Compare: no help; magnetism with the 1952-1986 map; magnetism with a modern map made without that flight; laser and terrain; both together with each map. Score position error once a second from minute 10 on. Each mission counts equally.

**Test 2, find itself.** Start anywhere on the 137 by 108 km map. First hour of each mission, two seeds, drone grade, 60,000 guesses. Found means the error drops under 1 km and stays there to the end of the hour. Sure but wrong means over 1 km off while claiming under 500 m.

**Checks.** The same runs with the maps flipped east to west, which should do no better than no help. Contractor-cleaned magnetometer against the raw one. How often the truth falls inside the navigator's own 95% region.

Ranges are 95% bootstrap ranges over flights.
