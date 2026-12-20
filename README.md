# AURORA FREIGHT — 15 sorties, 3 storm fronts, 10 refits, 22 contracts

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Sidik9991/makefun-flight-20261220/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Sidik9991/makefun-flight-20261220/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

A twin-prop ski-plane freight career under the aurora, built for the
[make.fun](https://make.fun/c/best-flight-game-20261220-1200) best-flight-game bounty.
You fly mail, medicine, lamp oil and star charts between nine lit snow strips
across three regions — Fjord Coast, Glacier Shelf and Aurora Highlands — while
three named storm fronts (BOREAS VEIL, KATABATIC MAW, WHITEOUT CROWN) push wind,
gusts, snow and airframe icing into every decision.

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

- **WASD / arrows** pitch and roll, **Q/E** rudder, hold the **mouse** to steer
- **Shift / Ctrl** throttle up/down (or number keys 0–9), **B** brake
- **F** flaps, **G** skis, **X** release cargo, **L** floodlights
- **T** refit shop, **P** pause, **M** mute, **R** refly, **Esc** sortie board

## Systems

- **15 sorties, 4 kinds** — thread gate lines, drop cargo on a beacon, hold a
  low survey photo line, or land heavy at a far strip; each with par time,
  pay, gates and a briefing note.
- **Flight with stakes** — throttle discipline, stall, flap/gear drag, fuel
  burn, hull damage, storm icing that raises the stall speed, and an
  S/A/B/C landing rating from sink rate, bank and touchdown speed.
- **3 storm fronts** — named weather with its own wind, gust, visibility and
  icing numbers; the whiteout is flown on instruments and beacon glow.
- **10 refits** — turbocharged twin, scimitar props, powder skis, de-ice
  boots, long-range tanks, belly armor, nav array, floodlights, cargo rack
  and tundra tires; every one changes a real flight number.
- **22 contracts** — gate counts, dead-center threads, S landings, storm
  finishes, fuel feats, region mastery and a full showroom bird.
- **Full instruments** — compass tape, artificial horizon, speed/altitude
  tapes, vertical speed, AGL, G load, fuel/hull/icing bars, route minimap
  with gates and strips, and stall/low-fuel/sink-rate warnings.
- **One deterministic arctic** — a seeded heightfield shared by physics and
  rendering: fjord water with ice floes, pine forest, cabins with lit
  windows, radio masts, crevasse shelf and aurora curtains over it all.
- **Synthesized audio** — twin-prop drone tied to throttle, wind tied to
  speed, gate/drop/landing chimes; no audio files, no network, no libraries.

Career progress (credits, unlocked sorties, refits, contracts, best scores)
persists in `localStorage`. Screenshots are real renders of the game's own
code via deterministic `?shot=cover|storm|drop|approach` scenes.

## Hand-in

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the kit's `buildDossier`, exactly as the
competition requires. Source is split one job per file under `game/src/`:
`config` (career data), `world` (heightfield), `aircraft` (flight model),
`render` (software 3D), `hud` (instruments and screens), `missions`
(objectives and contracts), `input`, `audio`, `rng`, `shots`, `main`.
