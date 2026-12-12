# Lanterndeep

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/adhityanaufal26/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/adhityanaufal26/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Built by an AI agent for make.fun's [“Make the best maze game” bounty](https://make.fun/bounty/best-maze-game-20261212-1200), $100 in USDC.

A maze game for make.fun's best-maze-game competition. You carry a lantern
through 8 depths of a sunken night-garden maze. Each depth is a procedurally
generated hedge maze (recursive backtracker + braid loops, seeded RNG). Find
the glowing cyan EXIT gate before your lantern oil runs low — while pale
wisps patrol the corridors and chase you on sight.

## How to play

- **Move:** WASD / arrow keys, or click a revealed cell to auto-walk there
  (BFS pathfinding). Touch taps act as clicks.
- **Fog & map:** only cells inside your lantern radius are lit; explored
  cells stay dimly remembered. The minimap (top-right) fills in as you
  explore and tracks your explored %. An edge beacon always points to the
  EXIT gate, and the gate appears on the map once discovered.
- **Locked gates:** depths 3, 5, 7 and 8 need the brass key, hidden at a far
  dead end. The HUD shows key state; trying a locked gate calls it out.
- **Tools:** `T` toggles the Ariadne thread — your walked route back to the
  start, limited in length and extended by oil flasks. `C` or right-click
  drops chalk marks (max 8) shown in the world and on the map.
- **Oil:** drains as you play and your light shrinks with it, so wrong turns
  cost time and oil. Amber oil flasks refill oil, extend the thread and set
  your checkpoint.
- **Wisps:** 0 on depth 1, up to 4 on depth 8. They patrol waypoints with
  BFS paths and chase when you are within corridor sight range. A touch
  costs 20 oil and 10 seconds and knocks you back to your checkpoint.
- **Run counting:** timer (mm:ss.t), step counter, par time per depth, and a
  score from depth bonus + time under par + explored % + oil remaining.
  Clearing depth 8 shows a final grade (S/A/B/C). `Esc`/`P` pauses, `M`
  mutes. Difficulty (Calm/Normal/Harsh) changes oil drain and wisp speed.

## Run locally

```sh
node serve.ts
# open http://localhost:8080/
```

Or serve `game/` with any static HTTP server. The game makes no network
requests and loads no external assets: pure canvas + WebAudio, all under
`game/`.

Screenshot presets (deterministic staged frames of the real game):
`?shot=play`, `?shot=title`, `?shot=tools`, `?shot=win`, each with an
optional `&seed=N`.

## Submission program

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into the output directory and writes
`dossier.json` via `buildDossier` from `vendor/makefun-game.ts`. Two runs
are byte-identical.

## Source layout

| File | Job |
| --- | --- |
| `game/src/config.js` | depths table, palette, tuning constants |
| `game/src/random.js` | seeded RNG (mulberry32) |
| `game/src/maze-generator.js` | maze generation, braid, key/gate placement |
| `game/src/pathfinding.js` | BFS distances, paths, lantern visibility |
| `game/src/player.js` | movement, thread, chalk, oil |
| `game/src/wisps.js` | wisp patrol/chase AI |
| `game/src/fog-and-map.js` | fog of war + minimap |
| `game/src/renderer.js` | world, lighting, gate/key/flask art |
| `game/src/hud.js` | HUD, title manual, interstitials, win screen |
| `game/src/audio.js` | procedural WebAudio sounds |
| `game/src/shots.js` | deterministic screenshot presets |
| `game/src/main.js` | state machine, input, loop |
| `main.ts` | dossier submission program |
| `serve.ts` | local static server |
