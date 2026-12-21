![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)
![rank](https://make.fun/badge/best-flight-game-20261220-1200/Llyu-milu/skyfall-ace-aurora-run/rank.svg)
![reward](https://make.fun/badge/best-flight-game-20261220-1200/Llyu-milu/skyfall-ace-aurora-run/reward.svg)

Entered in the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).

# SKYFALL ACE — Aurora Run

A chase-view pseudo-3D flight game over the Aurora Valley. Thread glowing
aurora rings, splash rogue drones, or grease a landing on runway 09 — with a
full HUD (altitude, speed, heading, fuel, damage), throttle discipline, and
three distinct sorties. No build step, no assets, no network: open
`game/index.html` in any modern browser and fly.

![Ring Run](screenshots/1-cover.jpg)

## Sorties

- **RING RUN** — thread all 12 aurora rings against the clock. Chain clean
  passes to build your combo; clip a ring and you take damage, miss one and
  the combo dies.
- **INTERCEPT** — splash 8 rogue drones over the valley. They weave, so lead
  them in the gunsight and watch your fuel; bonus rings top the tanks up.
- **FINAL APPROACH** — fly the approach gates, slow below 190 kt, and touch
  down on the runway 09 centreline. Gentle hands win.

Every sortie ends with a debrief and an S/A/B/C/D grade.

![Intercept](screenshots/2-intercept.jpg)
![Final Approach](screenshots/3-approach.jpg)

## How to fly

- **Bank:** `←` `→` or `A` / `D` · **Climb & dive:** `↑` `↓`
- **Throttle:** `W` / `S` · **Afterburner:** hold `SHIFT` (burns fuel fast)
- **Fire:** `SPACE` · **Pause:** `P` · **Restart:** `R` · **Mute:** `M`
- **Mouse / touch:** hold and drag to steer. Pick a sortie with `1` `2` `3`
  or click a mission card.

Flying rewards discipline: climbing bleeds speed, slow flight stalls, the
burner drinks fuel, damage caps your top speed, and an empty tank turns the
jet into a glider. The HUD keeps altitude (ft), speed (kt), heading, fuel,
damage, throttle and vertical speed in view at all times, with low-fuel,
stall and pull-up warnings when things get interesting.

![Menu](screenshots/4-menu.jpg)

## What's in the valley

- Pseudo-3D terrain in one style: gradient sky, sun and drifting clouds,
  snow-capped ranges, patchwork fields, a winding river, towns, tree lines —
  and runway 09 with markings, edge lights and approach lights.
- A chase-view jet with swept wings, lit cockpit instruments, twin
  afterburner flames, nav lights and a ground shadow that tracks your height.
- Fully synthesized WebAudio: engine note that follows the throttle, cannon,
  ring chimes, explosions and alarms. Zero audio files.

## Running it

- **Play:** serve the folder with any static server (or open
  `game/index.html` in a browser) — fully offline, 16:9 stage.
- **Dossier:** `node main.ts` (Node.js 22+, standard library only) copies
  `game/` and `screenshots/` to the output directory and writes
  `dossier.json` with the vendored make.fun library
  (`MAKEFUN_OUTPUT_DIR` overrides `/output` locally).

## Tech notes

- Plain ES modules under `game/src/`, one job each: `main.js` (loop,
  physics, screens), `terrain.js` (projection, sky, terrain, runway, rings),
  `aircraft.js` (jet and drones), `hud.js` (instruments), `missions.js`
  (sorties and grading), `input.js` (keyboard/mouse/touch), `audio.js`
  (synthesized sound), `config.js` (constants and math).
- Canvas 2D, all art drawn in code; zero dependencies, fonts, images or
  network calls. All artwork, names and code are original.

## License

MIT — see [LICENSE](LICENSE).
