// shots.js: deterministic screenshot presets (?shot=cover|tools|map|win|title).
// Each preset stages a real frame of the running game from the seed:
// mid-run charting, tools in action, the chart view, the graded finish.

'use strict';

function chartAlongPath(state, path, uptoFrac, extraCells) {
  const upto = Math.max(1, Math.floor(path.length * uptoFrac));
  for (let i = 0; i < upto; i++) {
    inkCellsAround(state, path[i].x, path[i].y);
  }
  if (extraCells) {
    for (const c of extraCells) inkCellsAround(state, c.x, c.y);
  }
  return path[Math.min(upto - 1, path.length - 1)];
}

function stagePlayerOnPath(state, path, frac) {
  const i = Math.min(path.length - 1, Math.max(0, Math.floor(path.length * frac)));
  const spot = path[i];
  const p = state.player;
  p.cx = spot.x; p.cy = spot.y; p.tx = spot.x; p.ty = spot.y;
  p.px = spot.x; p.py = spot.y;
  p.moving = false;
  p.thread = path.slice(Math.max(0, i - 40), i + 1).map(c => ({ x: c.x, y: c.y }));
  p.steps = Math.round(i * 1.6) + 18;
  return spot;
}

function stageWardensNear(state, cells) {
  state.wardens.forEach((w, i) => {
    const spot = cells[i % cells.length];
    if (!spot) return;
    w.cx = spot.x; w.cy = spot.y; w.tx = spot.x; w.ty = spot.y;
    w.px = spot.x; w.py = spot.y;
    w.moving = false;
    w.mode = i === 0 ? 'chase' : 'patrol';
  });
}

function applyShotPreset(state, shot) {
  if (!shot) return false;
  state.shotMode = true;

  if (shot === 'title') {
    state.mode = 'title';
    return true;
  }

  if (shot === 'cover' || shot === 'play') {
    // Mid-run on survey 4: half the maze inked teal, thread home visible,
    // EXIT gold at the far corner, a warden chasing, timer + steps live.
    startSurvey(state, 4);
    const s = state.survey;
    const path = s.solution;
    chartAlongPath(state, path, 0.8);
    // Chart side branches so the fill looks explored, not a line.
    for (let round = 0; round < 2; round++) {
      const branches = s.maze.cells.filter(c =>
        isCharted(state, c.x, c.y) && DIRS.filter(d => !c.walls[d.name]).length >= 3);
      branches.slice(0, 10).forEach(c => {
        const nb = openNeighbours(s.maze, c.x, c.y);
        nb.forEach(n => inkCellsAround(state, n.x, n.y));
      });
    }
    const spot = stagePlayerOnPath(state, path, 0.55);
    state.player.steps = 142;
    state.player.checkpoint = { x: path[Math.floor(path.length * 0.3)].x, y: path[Math.floor(path.length * 0.3)].y };
    state.player.daylight = 63;
    state.timeSec = 83.4;
    state.penaltySec = 0;
    state.score = 4200;
    const playerIdx = Math.floor(path.length * 0.55);
    const chasingWarden = path[Math.max(0, playerIdx - 4)];
    stageWardensNear(state, [chasingWarden, path[Math.floor(path.length * 0.85)]]);
    state.survey.pins = [
      { x: path[Math.floor(path.length * 0.2)].x, y: path[Math.floor(path.length * 0.2)].y, n: 1 },
      { x: spot.x, y: spot.y, n: 2 },
    ];
    showBanner(state, 'WARDEN! A touch costs +10s and 15 daylight', 'bad', 99);
    state.mode = 'play';
    return true;
  }

  if (shot === 'tools') {
    // Survey 7 key gate: key held, compass route burning magenta to the
    // EXIT, thread + pins down, warden on the chase.
    startSurvey(state, 7);
    const s = state.survey;
    const keyPath = bfsPath(s.maze, s.start.x, s.start.y, s.key.x, s.key.y) || s.solution;
    chartAlongPath(state, keyPath, 1.0);
    s.key.taken = true;
    state.player.hasKey = true;
    chartAlongPath(state, s.solution, 0.5);
    const spot = stagePlayerOnPath(state, s.solution, 0.32);
    const playerIdx = Math.floor(s.solution.length * 0.32);
    state.player.thread = s.solution.slice(Math.max(0, playerIdx - 38), playerIdx + 1).map(c => ({ x: c.x, y: c.y }));
    state.player.steps = 168;
    state.player.daylight = 54;
    state.timeSec = 141.2;
    state.penaltySec = 25;
    state.score = 9100;
    const route = compassRouteFor(state);
    state.compassRoute = route.path;
    state.compassTarget = route.target;
    state.compassShowT = 99;
    state.compassCooldownT = 0;
    const chasingWarden = s.solution[Math.min(s.solution.length - 1, playerIdx + 4)];
    stageWardensNear(state, [chasingWarden, keyPath[Math.floor(keyPath.length * 0.55)], s.solution[Math.floor(s.solution.length * 0.82)]]);
    state.survey.pins = [
      { x: s.key.x, y: s.key.y, n: 1 },
      { x: spot.x, y: spot.y, n: 2 },
      { x: s.solution[Math.floor(s.solution.length * 0.16)].x, y: s.solution[Math.floor(s.solution.length * 0.16)].y, n: 3 },
    ];
    showBanner(state, 'COMPASS ROUTE to EXIT (+15s) · KEY HELD', 'gold', 99);
    state.mode = 'play';
    return true;
  }

  if (shot === 'map') {
    // The survey-chart view at 78% with six surveys banked.
    startSurvey(state, 7);
    const s = state.survey;
    chartAlongPath(state, s.solution, 0.92);
    const keyPath = bfsPath(s.maze, s.start.x, s.start.y, s.key.x, s.key.y) || [];
    chartAlongPath(state, keyPath, 1.0);
    for (let round = 0; round < 3; round++) {
      const branches = s.maze.cells.filter(c =>
        isCharted(state, c.x, c.y) && DIRS.filter(d => !c.walls[d.name]).length >= 3);
      branches.forEach(c => {
        openNeighbours(s.maze, c.x, c.y).forEach(n => inkCellsAround(state, n.x, n.y));
      });
    }
    stagePlayerOnPath(state, s.solution, 0.7);
    state.player.hasKey = true;
    if (s.key) s.key.taken = true;
    state.timeSec = 118.6;
    state.score = 9800;
    state.results = [
      { survey: 1, timeSec: 41, parSec: 55, steps: 38, chartedPct: 71, daylightLeft: 58, score: 1850 },
      { survey: 2, timeSec: 63, parSec: 78, steps: 57, chartedPct: 66, daylightLeft: 44, score: 1920 },
      { survey: 3, timeSec: 96, parSec: 104, steps: 88, chartedPct: 74, daylightLeft: 39, score: 2210 },
      { survey: 4, timeSec: 88, parSec: 112, steps: 81, chartedPct: 69, daylightLeft: 47, score: 2380 },
      { survey: 5, timeSec: 121, parSec: 128, steps: 109, chartedPct: 72, daylightLeft: 33, score: 2540 },
      { survey: 6, timeSec: 109, parSec: 141, steps: 97, chartedPct: 64, daylightLeft: 41, score: 2690 },
    ];
    state.mode = 'map';
    return true;
  }

  if (shot === 'win') {
    startSurvey(state, 8);
    const s = state.survey;
    s.maze.cells.forEach(c => state.survey.charted.add(c.x + ',' + c.y));
    if (s.key) s.key.taken = true;
    state.player.hasKey = true;
    stagePlayerOnPath(state, s.solution, 0.98);
    state.player.daylight = 37;
    state.results = [
      { survey: 1, timeSec: 38, parSec: 55, steps: 35, chartedPct: 74, daylightLeft: 62, score: 2010 },
      { survey: 2, timeSec: 59, parSec: 78, steps: 54, chartedPct: 69, daylightLeft: 51, score: 2080 },
      { survey: 3, timeSec: 91, parSec: 104, steps: 84, chartedPct: 77, daylightLeft: 44, score: 2360 },
      { survey: 4, timeSec: 84, parSec: 112, steps: 79, chartedPct: 72, daylightLeft: 55, score: 2520 },
      { survey: 5, timeSec: 114, parSec: 128, steps: 102, chartedPct: 75, daylightLeft: 41, score: 2690 },
      { survey: 6, timeSec: 103, parSec: 141, steps: 93, chartedPct: 68, daylightLeft: 49, score: 2840 },
      { survey: 7, timeSec: 129, parSec: 152, steps: 118, chartedPct: 71, daylightLeft: 38, score: 3010 },
      { survey: 8, timeSec: 142, parSec: 171, steps: 126, chartedPct: 79, daylightLeft: 37, score: 3280 },
    ];
    state.score = state.results.reduce((a, r) => a + r.score, 0);
    state.totalTimeSec = state.results.reduce((a, r) => a + r.timeSec, 0);
    state.totalSteps = state.results.reduce((a, r) => a + r.steps, 0);
    state.mode = 'win';
    return true;
  }

  return false;
}
