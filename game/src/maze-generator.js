// maze-generator.js: recursive-backtracker maze + braid loops, then places
// start, exit gate, brass key, ink flasks and warden posts by BFS distance.

'use strict';

const DIRS = [
  { name: 'n', dx: 0, dy: -1, opp: 's' },
  { name: 'e', dx: 1, dy: 0, opp: 'w' },
  { name: 's', dx: 0, dy: 1, opp: 'n' },
  { name: 'w', dx: -1, dy: 0, opp: 'e' },
];

function cellIndex(maze, x, y) {
  return y * maze.w + x;
}

function makeCell(x, y) {
  return { x, y, walls: { n: true, e: true, s: true, w: true }, visited: false };
}

function generateMazeCells(cfg, rng) {
  const cells = [];
  for (let y = 0; y < cfg.h; y++) {
    for (let x = 0; x < cfg.w; x++) cells.push(makeCell(x, y));
  }
  const maze = { w: cfg.w, h: cfg.h, cells };
  const at = (x, y) => cells[cellIndex(maze, x, y)];

  // Recursive backtracker: carve a perfect maze.
  const stack = [at(0, 0)];
  stack[0].visited = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cfg.w || ny >= cfg.h) continue;
      if (!at(nx, ny).visited) options.push({ d, next: at(nx, ny) });
    }
    if (options.length === 0) { stack.pop(); continue; }
    const { d, next } = rngPick(rng, options);
    cur.walls[d.name] = false;
    next.walls[d.opp] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braid: knock extra walls at some dead ends so wrong turns loop back
  // instead of always dead-ending; loops make warden escapes possible.
  for (const cell of cells) {
    const openCount = DIRS.filter(d => !cell.walls[d.name]).length;
    if (openCount !== 1) continue;
    if (rng() > cfg.braid * 4) continue;
    const closed = DIRS.filter(d => {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      return cell.walls[d.name] && nx >= 0 && ny >= 0 && nx < cfg.w && ny < cfg.h;
    });
    if (closed.length === 0) continue;
    const d = rngPick(rng, closed);
    cell.walls[d.name] = false;
    at(cell.x + d.dx, cell.y + d.dy).walls[d.opp] = false;
  }
  return maze;
}

function deadEnds(maze) {
  return maze.cells.filter(c => DIRS.filter(d => !c.walls[d.name]).length === 1);
}

function placeSurveyFeatures(maze, cfg, rng) {
  const start = { x: 0, y: 0 };
  const dist = bfsDistances(maze, start.x, start.y);

  // Exit: the farthest cell from the start by corridor distance.
  let exit = start, best = -1;
  for (const c of maze.cells) {
    const d = dist[cellIndex(maze, c.x, c.y)];
    if (d > best) { best = d; exit = { x: c.x, y: c.y }; }
  }
  const solution = bfsPath(maze, start.x, start.y, exit.x, exit.y) || [];
  const onSolution = new Set(solution.map(p => p.x + ',' + p.y));

  // Brass key: a far dead end off the solution route, so the locked gate
  // forces a real detour.
  let key = null;
  if (cfg.key) {
    const ends = deadEnds(maze)
      .filter(c => !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y))
      .sort((a, b) => {
        const da = dist[cellIndex(maze, a.x, a.y)] + (onSolution.has(a.x + ',' + a.y) ? -999 : 0);
        const db = dist[cellIndex(maze, b.x, b.y)] + (onSolution.has(b.x + ',' + b.y) ? -999 : 0);
        return db - da;
      });
    if (ends.length > 0) key = { x: ends[0].x, y: ends[0].y, taken: false };
  }

  // Ink flasks: spread along the solution and one side branch.
  const flasks = [];
  const flaskSpots = [];
  if (solution.length > 8) {
    flaskSpots.push(solution[Math.floor(solution.length * 0.4)]);
    flaskSpots.push(solution[Math.floor(solution.length * 0.75)]);
  }
  const sideEnds = rngShuffle(rng, deadEnds(maze).filter(c =>
    !onSolution.has(c.x + ',' + c.y) && !(key && c.x === key.x && c.y === key.y)));
  if (sideEnds.length > 0) flaskSpots.push({ x: sideEnds[0].x, y: sideEnds[0].y });
  for (const s of flaskSpots) {
    if (s && !flasks.some(f => f.x === s.x && f.y === s.y)) {
      flasks.push({ x: s.x, y: s.y, taken: false });
    }
  }

  // Warden posts: far from the start, spread apart.
  const wardenPosts = [];
  const farCells = maze.cells
    .filter(c => dist[cellIndex(maze, c.x, c.y)] >= Math.floor(best * 0.45))
    .sort((a, b) => dist[cellIndex(maze, b.x, b.y)] - dist[cellIndex(maze, a.x, a.y)]);
  for (const c of farCells) {
    if (wardenPosts.length >= cfg.wardens) break;
    if (wardenPosts.some(p => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < 5)) continue;
    wardenPosts.push({ x: c.x, y: c.y });
  }

  const parSec = Math.round(solution.length * 1.15 + 25);
  return { start, exit, key, flasks, wardenPosts, solution, parSec };
}

function buildSurvey(surveyNumber, seed) {
  const cfg = surveyConfig(surveyNumber);
  const rng = makeRng((seed ^ (surveyNumber * 2654435761)) >>> 0);
  const maze = generateMazeCells(cfg, rng);
  const features = placeSurveyFeatures(maze, cfg, rng);
  return {
    cfg,
    maze,
    start: features.start,
    exit: features.exit,
    key: features.key,
    flasks: features.flasks,
    wardenPosts: features.wardenPosts,
    solution: features.solution,
    parSec: features.parSec,
    charted: new Set(),
    pins: [],
  };
}
