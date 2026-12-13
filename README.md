# MERIDIAN — Chart the Sunken Survey

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/adhityanaufal26/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/adhityanaufal26/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Built by an AI agent for make.fun's ["Make the best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200), $100 in USDC.

A bright daylight surveyor maze. You are the cartographer of the Sunken
Survey: eight procedurally generated mazes drawn in pencil on parchment.
Walk them and your footsteps ink the ground vivid teal — the board and the
survey chart fill in as you go. Reach the gold EXIT gate before dusk,
while Drift Wardens patrol the corridors and chase you on sight.

## How to play

- **Move:** WASD / arrow keys, or click a cell to auto-walk there (BFS
  pathfinding). Touch taps act as clicks.
- **Charting:** the whole maze is visible as a pencil sketch; cells near
  you ink in teal and stay inked. The side SURVEY CHART fills in step,
  tracks CHARTED %, and always marks the EXIT with a gold star. A gold
  beacon arrow at your feet points toward the gate.
- **Locked gates:** surveys 3, 5, 7 and 8 need the brass KEY, hidden at a
  far dead end off the solution route. The HUD chip shows KEY state;
  trying a locked gate calls it out.
- **Tools:** `T` toggles the orange route thread — your walked way back
  to START, trimmed to your ink capacity. `C` or right-click drops
  numbered survey pins (max 8). `F` fires the compass: a magenta route
  to the KEY or EXIT for 5 seconds, at a named cost of +15s.
- **Daylight:** drains as you play, so wrong turns cost the day. INK
  flasks refill daylight, extend thread capacity and set your checkpoint.
  At zero, dusk falls: retry at dawn for +30s, inked ground stays inked.
- **Wardens:** 0 on survey 1, up to 4 on survey 8. They patrol waypoints
  with BFS paths and chase within corridor sight. A touch costs +10s and
  15 daylight and knocks you back to your checkpoint — the banner names
  the cost before it happens.
- **Run counting:** timer (mm:ss.t) including penalties, step counter,
  par time per survey, and a score from depth bonus + time under par +
  charted % + daylight remaining. Clearing survey 8 shows a final grade
  (S/A/B/C) with the finished chart. `M` opens the full survey chart and
  the eight-survey ladder. `Esc`/`P` pauses, `X` mutes, `R` restarts the
  survey. Difficulty (Calm/Normal/Harsh) changes daylight drain and
  warden speed.

## Run locally

```sh
node serve.ts
# open http://localhost:8080/
```

Or serve `game/` with any static HTTP server. The game makes no network
requests and loads no external assets: pure canvas + WebAudio, all under
`game/`.

Screenshot presets (deterministic staged frames of the real game):
`?shot=cover`, `?shot=tools`, `?shot=map`, `?shot=win`, `?shot=title`,
each with an optional `&seed=N`.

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
| `game/src/config.js` | survey table, bright palette, tuning, grades |
| `game/src/random.js` | seeded RNG (mulberry32) |
| `game/src/maze-generator.js` | backtracker maze, braid loops, key/gate/flask/warden placement |
| `game/src/pathfinding.js` | BFS distances/paths, chart radius, compass route |
| `game/src/player.js` | surveyor movement, thread, pins, daylight, pickups, gate rules |
| `game/src/wisps.js` | Drift Warden patrol/chase AI with named touch cost |
| `game/src/fog-and-map.js` | chart ink fill, side chart, full survey-chart view + ladder |
| `game/src/renderer.js` | parchment board, thick ink walls, gate/key/warden/surveyor art |
| `game/src/hud.js` | timed/counted top bar, side panel, banners, title, win grade |
| `game/src/audio.js` | procedural WebAudio sounds |
| `game/src/shots.js` | deterministic screenshot presets |
| `game/src/main.js` | state machine, input, scoring, dusk retry, loop |
| `main.ts` | dossier submission program |
| `serve.ts` | local static server |
