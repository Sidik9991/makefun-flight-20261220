# HEAVYWING: she rolls toward her fuller wing tank, and the engine drinks from the side you choose · 1,584 sorties · 12 mission kinds · 6 aircraft · 84 refits · 42 faults

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Sidik9991/makefun-flight-20261220/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Sidik9991/makefun-flight-20261220/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

One causal rule runs the whole game: **she rolls toward her fuller wing
tank, and the engine drinks from the side you choose.** Two transparent
amber tip tanks sit at the wingtips where you can see them. Every minute of
throttle empties only the feed tank, so the trim drifts as you fly; feed
the heavy side to burn her level, dump a wing (hold Z/C) to snap the roll
the other way, run a feed tank dry and the engine starves with fuel still
aboard until you switch the valve. Total tank weight raises the stall and
dulls the climb, and landing on a heavy wing drops that wing into the
strip — fuel is ballast you fly, not a gauge you glance at.

Built for the [make.fun](https://make.fun/c/best-flight-game-20261220-1200)
best-flight-game bounty, over a last-light coast of teal sea, salt pans,
terracotta teeth and cinder ash: 12 lit strips in 3 regions (Ember Coast,
Salt Flats, Cinder Highlands) under 3 named weather fronts (TRADEWIND
SHEAR, SALT HAZE, CINDER SQUALL).

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

- **WASD / arrows** pitch and roll, hold the **mouse** to steer, **,/.** rudder
- **Q / E** feed from the LEFT / RIGHT wing tank — the core decision
- **Hold Z / C** dump the left / right tank overboard, **V** crossfeed pump
- **Shift / Ctrl** throttle up/down (or number keys 0–9), **B** brake
- **F** flaps, **G** gear, **X** release cargo, **P** pause, **M** mute
- Board: **↑↓** choose, **PgUp/PgDn** jump, **Enter** fly, **A** hangar, **T** refits

## Systems

- **1,584 sorties** — every one of 12 strips to every other strip in every
  mission kind (12 × 11 × 12), each seeded with its own gate line, par, pay,
  weather front and often a named fault. The contract board scrolls the lot.
- **12 mission kinds**, each with its own win condition around the tank
  rule: gate line, cargo drop, survey line, far strip, **balance run**
  (gates with tanks within 18), **heavy landing** (touch down at 65%+),
  **dry landing** (22% or less), **fire douse** (dump 30+ over the fire
  line), endurance burn budget, low slalom, climb gate, and **snap turn**
  (dump 20+ from one wing mid-run).
- **6 aircraft** — Moth Trainer, Heron Twin, Albatross Longwing, Kestrel
  Snap, Pelican Hauler, Cinderwing — with different tank capacity per wing,
  span, thrust, stall and livery, so the heavy-wing trim bites differently
  in each. Bought in the hangar with sortie pay.
- **84 refits** — 12 systems (engine, prop, crossfeed pump, feed valve, tip
  tank stretch, armor, nav, lights, cargo rack, brakes, flap kit, dump vent
  bore) × 7 sequential tiers, every tier a real numeric change.
- **42 faults** — 14 types × 3 severities: leaking tanks that vent in a
  visible spray, sticky feed valves, weak crossfeed pumps, gauges that lie
  high, rough props, asymmetric flaps, bent rudder trim, gear drag, hot
  engines, slow dump vents, compass drift and clogged grit filters. Each
  one changes the flying, and the briefing names it.
- **36 contracts** — balanced landings, heavy/dry/douse/snap hands, fault
  riding, starved saves, the full 84-refit catalogue, all 12 kinds, and more.
- **Instruments that tell the tank story** — two big amber level columns
  with the feed side lit, a trim needle leaning to the heavy wing, compass
  tape, artificial horizon, speed/altitude tapes, route minimap, and
  starved/heavy-wing/stall warnings. The wingtip tanks themselves show true
  levels, slosh, bubbles, a glowing feed hose and dump/leak spray.
- **One deterministic coast** — a seeded heightfield shared by physics and
  rendering; synthesized audio (engine sputters when starved, dump hiss)
  with no audio files, no network, no libraries.

Career progress (credits, cleared sorties, aircraft, refits, contracts,
best scores) persists in `localStorage`. Screenshots are real renders of
the game's own code via deterministic `?shot=cover|douse|leak|approach`
scenes, each posing the tank rule mid-flight.

## Hand-in

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the kit's `buildDossier`, exactly as the
competition requires. Source is split one job per file under `game/src/`:
`config` (generated career data), `world` (heightfield), `aircraft` (the
tank flight model), `render` (software 3D + glass tanks), `hud`
(instruments and screens), `missions` (objectives and contracts), `input`,
`audio`, `rng`, `shots`, `main`.
