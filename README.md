# Hammerlight Curling Club

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/melatim80186/makefun-best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/melatim80186/makefun-best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

An original aurora-lake curling game in the browser: a painterly 2.5D sheet
seen from above, lantern-lit boards, a bundled-up crowd, and a rival skip who
reads the house before every throw. Built for the make.fun
"best curling game" bounty. No network, no external assets — every stone,
brush stroke, snowflake and sound is drawn or synthesised in code.

## What's in the game (counted)

- **4 ends** (plus an extra end if tied), **8 stones per team per end**,
  alternating throws, hammer to the team that did not score.
- **4 shot types** that play differently: draw, guard, freeze, take-out/peel —
  chosen by weight, spin and aim, and labelled on screen as played.
- **Real stone physics**: ice friction, spin curl that grows as the stone
  slows, elastic stone-on-stone collisions, hog-line pulls, out-of-sheet
  removal, and a protected free-guard zone early in the end.
- **Active sweeping**: fast mouse wiggles or held Space cut friction, straighten
  the curl and visibly bend the line home, brush trail and ice spray included.
- **Aim preview** simulated with the same physics model: dotted curl line plus
  a dashed rest ring where the stone will stop.
- **A planning rival skip**: draw to the button, freeze, guard when ahead,
  take out your shot stone — searching aim/weight/spin with the real physics
  before throwing, at 3 difficulties (Club / Skip / Champion).
- **Full scoreboard**: match score, end, hammer, stones left, counting stones,
  per-end table, end and match result cards.
- **WebAudio sound bank**: ice hiss, granite clack, sweep brush, crowd cheer —
  zero audio files.

## How to play

Open `game/index.html` in desktop Chrome (any static server works too).

- **Mouse** — aim the dotted curl line
- **W / S** or **↑ / ↓** — set the weight (guard light, draw medium, take-out heavy)
- **A / D** — spin; the stone curls sideways, more as it slows
- **Space / click** — release the stone from the hack
- **Sweep** — wiggle the mouse fast or hold Space while your stone slides
- **H** help · **P** pause · **1/2/3** difficulty · **M** mute · **R** restart

Only the team with the closest stone scores, one point per stone beating the
rival's best. Last stone of the end is the hammer — use it well.

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — sheet geometry, teams, physics constants
- `game/src/physics.js` — friction, curl, sweeping, collisions, scoring
- `game/src/ai.js` — rival skip shot planning
- `game/src/render.js` — painterly rink, house, brush trails, scoreboard
- `game/src/input.js` — mouse + keyboard controls
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/main.js` — match flow: ends, hammer, rules, results
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes dossier)
- `screenshots/` — 4 renders of the game itself

## License

MIT — see `LICENSE`.
