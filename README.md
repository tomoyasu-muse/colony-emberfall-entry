# Emberfall Colony

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
[![game](https://img.shields.io/badge/game-colony%20sim-green)](https://github.com/tomoyasu-muse/colony-emberfall-entry)
[![license](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)

An original colony sim game built for the [make.fun best colony sim game bounty](https://make.fun/bounty/best-colony-sim-game-20261203-0200).

Found a settlement in the emberwood valley. Raise houses, lumber camps, quarries,
farms, workshops, wells and markets on a top-down grid; named settlers — Mira,
Bram, Sora, Tove, Ash, Nia and the travellers who walk in — walk to their work,
chop, mine, farm and carry goods back to the Town Hall stockpile. Wood, stone,
food and gold are counted in the top bar, the build menu stays open over the map,
and days and seasons roll on with a day clock and pause / 1x / 2x / 3x controls.

Food is the pull against everything else: every settler eats at dawn, farms
yield double in summer and half in winter, and a hungry settler leaves after two
hungry dawns. Workshops turn wood and stone into gold, markets sell food for
gold, and houses raise the population cap so new settlers can arrive. Survive
30 days and the season ends with your score.

## Play

Serve it locally and open it in a desktop browser:

```sh
node serve.ts
# open http://localhost:8080
```

- Click a build card (or press 1–7), then click a clear tile to raise a building.
  A settler walks over and hammers it up; while it rises it produces nothing.
- Click a settler to see their name, job and state. Click a building to inspect it.
- Space starts / pauses, F cycles speed, P pauses, M mutes, R restarts, Esc cancels.
- The game is static files under `game/` with no network request and no library;
  sound is synthesised WebAudio.

## Screenshots

`shots.json` lists the four deterministic scenes (`?shot=` with seed 1):
`1-play.jpg` is the cover — a busy Day 12 Summer settlement with the build menu
open, resources counted and named settlers at work.
